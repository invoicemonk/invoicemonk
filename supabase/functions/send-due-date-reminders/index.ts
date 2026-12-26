import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { getCorsHeaders, sanitizeHeaderValue } from '../_shared/validation.ts'
import { initSentry, captureException } from '../_shared/sentry.ts'
import { sendBrevoEmail } from '../_shared/brevo.ts'
import { reportEmailFailure } from '../_shared/email-alerts.ts'
import {
  REMINDABLE_STATUSES,
  amountDue,
  automaticReminderBlock,
  bankDetailsFromSnapshot,
  canPayOnline,
  formatDueDate,
  formatMoney,
  normalizeChaserSteps,
  planChaserStep,
  renderReminderEmail,
  type ChaserTone,
  type ChaserVars,
  type ReminderRecord,
} from '../_shared/invoice-chaser.ts'
initSentry()

/**
 * Daily reminder run (cron, 08:05 UTC). Two passes:
 *
 * 1. Late-invoice chaser, for businesses on a paid plan that switched it on
 *    in Settings: escalating friendly → firm → final emails per
 *    invoice_chaser_settings.steps (see _shared/invoice-chaser.ts).
 * 2. Plain reminders from each user's preferences: before the due date for
 *    everyone, and after it for businesses not using the chaser.
 *
 * Every attempt is logged to invoice_reminders (the invoice timeline); a DB
 * trigger then updates the invoice counters, audit log and lifecycle_events.
 * Paused invoices/clients, paid/voided/credited invoices and invoices already
 * contacted that day are skipped. A Brevo auth/5xx error alerts platform
 * admins and stops the run.
 *
 * Body (optional): { "dry_run": true, "as_of": "YYYY-MM-DD" } returns what
 * would be sent on that date without sending or writing anything. as_of is
 * only accepted together with dry_run.
 */

const FUNCTION_NAME = 'send-due-date-reminders'
const APP_URL = 'https://app.invoicemonk.com'

interface UserPreference {
  user_id: string
  email_payment_reminders: boolean
  reminder_days_before: number
  reminder_schedule: number[] | null
  overdue_reminder_enabled: boolean
  overdue_reminder_schedule: number[] | null
  reminder_email_template: string | null
}

interface BusinessRow {
  id: string
  name: string | null
  contact_email: string | null
  online_payments_enabled: boolean | null
  stripe_connect_status: string | null
  paystack_subaccount_status: string | null
}

interface InvoiceRow {
  id: string
  invoice_number: string
  status: string
  due_date: string | null
  total_amount: number
  amount_paid: number | null
  currency: string
  business_id: string | null
  client_id: string | null
  verification_id: string | null
  recipient_snapshot: { email?: string; name?: string } | null
  payment_method_snapshot: unknown
  clients: { id: string; name: string; email: string | null } | null
}

const INVOICE_COLUMNS = `
  id, invoice_number, status, due_date, total_amount, amount_paid, currency,
  business_id, client_id, verification_id, recipient_snapshot, payment_method_snapshot,
  clients (id, name, email)
`
const BUSINESS_COLUMNS = 'id, name, contact_email, online_payments_enabled, stripe_connect_status, paystack_subaccount_status'

interface PlannedSend {
  pass: 'chaser' | 'plain'
  invoice_number: string
  kind: string
  tone: ChaserTone
  days_offset: number
  step_index: number | null
  recipient: string | null
  subject: string
}

class RunState {
  outage = false
  emailsSent = 0
  emailsFailed = 0
  notifications = 0
  planned: PlannedSend[] = []
  skipped: Record<string, number> = {}
  contactedToday = new Set<string>()

  skip(reason: string) {
    this.skipped[reason] = (this.skipped[reason] ?? 0) + 1
  }
}

function json(body: unknown, status: number, corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}

function recipientFor(invoice: InvoiceRow): { email: string | null; name: string } {
  // Prefer the snapshot frozen at issue time; never an ad-hoc address from a manual send.
  return {
    email: invoice.recipient_snapshot?.email || invoice.clients?.email || null,
    name: invoice.recipient_snapshot?.name || invoice.clients?.name || 'Customer',
  }
}

function invoiceUrl(invoice: InvoiceRow): string {
  return invoice.verification_id
    ? `${APP_URL}/invoice/view/${invoice.verification_id}`
    : `${APP_URL}/verify/invoice/${invoice.id}`
}

function varsFor(invoice: InvoiceRow, business: BusinessRow | null, clientName: string, days: number): ChaserVars {
  return {
    client_name: clientName,
    invoice_number: invoice.invoice_number,
    amount_due: formatMoney(amountDue(invoice), invoice.currency),
    due_date: invoice.due_date ? formatDueDate(invoice.due_date) : '',
    days_overdue: String(Math.abs(days)),
    business_name: business?.name || 'Our company',
  }
}

async function loadPauses(admin: SupabaseClient, businessIds: string[]) {
  const invoices = new Set<string>()
  const clients = new Set<string>()
  if (businessIds.length === 0) return { invoices, clients }
  const { data, error } = await admin
    .from('reminder_pauses')
    .select('invoice_id, client_id')
    .in('business_id', businessIds)
  if (error) throw error
  for (const p of data ?? []) {
    if (p.invoice_id) invoices.add(p.invoice_id)
    if (p.client_id) clients.add(p.client_id)
  }
  return { invoices, clients }
}

function isPaused(invoice: InvoiceRow, pauses: { invoices: Set<string>; clients: Set<string> }) {
  return pauses.invoices.has(invoice.id) || (!!invoice.client_id && pauses.clients.has(invoice.client_id))
}

interface DeliverInput {
  admin: SupabaseClient
  state: RunState
  dryRun: boolean
  brevoApiKey: string | undefined
  smtpFrom: string
  invoice: InvoiceRow
  business: BusinessRow | null
  kind: 'before_due' | 'overdue' | 'chaser'
  tone: ChaserTone
  stepIndex: number | null
  daysOffset: number
  subjectTemplate: string
  bodyTemplate: string
  notifyUserIds: string[]
}

/** Render, send, log. Returns true when an email went out (or would, in a dry run). */
async function deliver(input: DeliverInput): Promise<boolean> {
  const { admin, state, dryRun, invoice, business } = input
  const recipient = recipientFor(input.invoice)
  const vars = varsFor(invoice, business, recipient.name, input.daysOffset)
  const email = renderReminderEmail({
    tone: input.tone,
    subjectTemplate: input.subjectTemplate,
    bodyTemplate: input.bodyTemplate,
    vars,
    invoiceUrl: invoiceUrl(invoice),
    payOnline: canPayOnline(business),
    bankDetails: bankDetailsFromSnapshot(invoice.payment_method_snapshot),
  })

  if (!recipient.email) {
    state.skip('no_client_email')
    return false
  }

  if (dryRun) {
    state.planned.push({
      pass: input.kind === 'chaser' ? 'chaser' : 'plain',
      invoice_number: invoice.invoice_number,
      kind: input.kind,
      tone: input.tone,
      days_offset: input.daysOffset,
      step_index: input.stepIndex,
      recipient: recipient.email,
      subject: email.subject,
    })
    state.contactedToday.add(invoice.id)
    return true
  }

  if (!input.brevoApiKey) {
    state.skip('email_not_configured')
    return false
  }

  const businessName = business?.name || 'Invoicemonk'
  const result = await sendBrevoEmail({
    apiKey: input.brevoApiKey,
    fromEmail: input.smtpFrom,
    fromName: sanitizeHeaderValue(businessName),
    toEmail: recipient.email,
    subject: email.subject,
    html: email.html,
    text: email.text,
    replyTo: business?.contact_email || null,
  })

  // Mark as contacted even on failure, so other users' schedules don't retry it in this run.
  state.contactedToday.add(invoice.id)

  const { error: logError } = await admin.from('invoice_reminders').insert({
    invoice_id: invoice.id,
    business_id: invoice.business_id,
    kind: input.kind,
    step_index: input.stepIndex,
    tone: input.kind === 'chaser' ? input.tone : null,
    days_offset: input.daysOffset,
    recipient_email: recipient.email,
    subject: email.subject,
    status: result.ok ? 'sent' : 'failed',
    error: result.ok ? null : result.error,
    provider_status: result.status,
    provider_message_id: result.messageId,
  })
  if (logError) console.error(`Failed to log reminder for ${invoice.invoice_number}:`, logError)

  if (!result.ok) {
    state.emailsFailed++
    console.error(`Reminder for ${invoice.invoice_number} failed (HTTP ${result.status}): ${result.error}`)
    if (await reportEmailFailure(admin, FUNCTION_NAME, result.status, result.error)) state.outage = true
    return false
  }

  state.emailsSent++

  const overdue = input.daysOffset > 0
  const label = input.kind === 'chaser'
    ? ({ friendly: 'Friendly reminder', firm: 'Firm reminder', final: 'Final notice' } as const)[input.tone]
    : overdue ? 'Overdue reminder' : 'Payment reminder'
  const days = Math.abs(input.daysOffset)
  const plural = days === 1 ? '' : 's'
  const title = `${label} sent`
  const message = overdue
    ? `${label} sent to ${recipient.name} for invoice ${invoice.invoice_number} (${days} day${plural} overdue)`
    : `${label} sent to ${recipient.name} for invoice ${invoice.invoice_number} (due in ${days} day${plural})`

  for (const userId of input.notifyUserIds) {
    const { error } = await admin.from('notifications').insert({
      user_id: userId,
      business_id: invoice.business_id,
      type: overdue ? 'INVOICE_OVERDUE_REMINDER' : 'INVOICE_REMINDER_SENT',
      title,
      message,
      entity_type: 'invoice',
      entity_id: invoice.id,
      is_read: false,
    })
    if (error) console.error(`Notification insert failed for ${invoice.invoice_number}:`, error)
    else state.notifications++
  }
  return true
}

// ---------------------------------------------------------------------------
// Pass 1: late-invoice chaser
// ---------------------------------------------------------------------------
async function runChaser(
  admin: SupabaseClient,
  state: RunState,
  asOf: string,
  dryRun: boolean,
  brevoApiKey: string | undefined,
  smtpFrom: string,
): Promise<Set<string>> {
  const chaserBusinesses = new Set<string>()

  const { data: settings, error } = await admin
    .from('invoice_chaser_settings')
    .select('business_id, steps')
    .eq('enabled', true)
  if (error) throw error

  for (const setting of settings ?? []) {
    if (state.outage) break

    const { data: tier, error: tierError } = await admin.rpc('check_tier_limit_business', {
      _business_id: setting.business_id,
      _feature: 'invoice_chaser_enabled',
    })
    if (tierError || !tier?.allowed) {
      state.skip('chaser_not_on_plan')
      continue
    }
    chaserBusinesses.add(setting.business_id)

    const steps = normalizeChaserSteps(setting.steps)

    const [{ data: business }, { data: invoices, error: invError }, { data: owners }] = await Promise.all([
      admin.from('businesses').select(BUSINESS_COLUMNS).eq('id', setting.business_id).maybeSingle(),
      admin
        .from('invoices')
        .select(INVOICE_COLUMNS)
        .eq('business_id', setting.business_id)
        .in('status', REMINDABLE_STATUSES as unknown as string[])
        .lt('due_date', asOf),
      admin.from('business_members').select('user_id').eq('business_id', setting.business_id).eq('role', 'owner'),
    ])
    if (invError) {
      console.error(`Chaser: invoice query failed for business ${setting.business_id}:`, invError)
      continue
    }
    const rows = (invoices ?? []) as unknown as InvoiceRow[]
    if (rows.length === 0) continue

    const pauses = await loadPauses(admin, [setting.business_id])
    const { data: historyRows, error: historyError } = await admin
      .from('invoice_reminders')
      .select('invoice_id, kind, status, step_index, created_at')
      .in('invoice_id', rows.map((r) => r.id))
    if (historyError) {
      console.error(`Chaser: history query failed for business ${setting.business_id}:`, historyError)
      continue
    }
    const history = new Map<string, ReminderRecord[]>()
    for (const h of historyRows ?? []) {
      const list = history.get(h.invoice_id) ?? []
      list.push(h as ReminderRecord)
      history.set(h.invoice_id, list)
    }

    for (const invoice of rows) {
      if (state.outage) break
      const plan = planChaserStep({
        invoice,
        steps,
        history: history.get(invoice.id) ?? [],
        asOf,
        paused: isPaused(invoice, pauses),
      })
      if (plan.action === 'skip') {
        state.skip(`chaser_${plan.reason}`)
        continue
      }
      if (state.contactedToday.has(invoice.id)) {
        state.skip('chaser_already_contacted_today')
        continue
      }
      await deliver({
        admin, state, dryRun, brevoApiKey, smtpFrom, invoice,
        business: business as BusinessRow | null,
        kind: 'chaser',
        tone: plan.step.tone,
        stepIndex: plan.stepIndex,
        daysOffset: plan.daysOverdue,
        subjectTemplate: plan.step.subject,
        bodyTemplate: plan.step.body,
        notifyUserIds: (owners ?? []).map((o) => o.user_id),
      })
    }
  }

  return chaserBusinesses
}

// ---------------------------------------------------------------------------
// Pass 2: plain reminders from user preferences
// ---------------------------------------------------------------------------
function plainTemplates(isOverdue: boolean, days: number, customMessage: string | null) {
  const plural = days === 1 ? '' : 's'
  const custom = customMessage?.trim() ? `\n\n${customMessage.trim()}` : ''
  if (isOverdue) {
    return {
      subject: `Overdue: invoice {invoice_number} was due ${days} day${plural} ago`,
      body:
        `Dear {client_name},\n\nThis is a notice that invoice {invoice_number} for {amount_due} was due on {due_date} and is now ${days} day${plural} overdue.` +
        custom +
        '\n\nPlease arrange payment at your earliest convenience. If you have already paid, please disregard this reminder.\n\n{business_name}',
    }
  }
  return {
    subject: `Reminder: invoice {invoice_number} is due in ${days} day${plural}`,
    body:
      `Dear {client_name},\n\nThis is a friendly reminder that invoice {invoice_number} for {amount_due} is due on {due_date}.` +
      custom +
      '\n\nIf you have already paid, please disregard this reminder.\n\n{business_name}',
  }
}

async function runPlainReminders(
  admin: SupabaseClient,
  state: RunState,
  asOf: string,
  dryRun: boolean,
  brevoApiKey: string | undefined,
  smtpFrom: string,
  chaserBusinesses: Set<string>,
) {
  const { data: userPrefs, error: prefsError } = await admin
    .from('user_preferences')
    .select('user_id, email_payment_reminders, reminder_days_before, reminder_schedule, overdue_reminder_enabled, overdue_reminder_schedule, reminder_email_template')
    .eq('email_payment_reminders', true)
  if (prefsError) throw prefsError

  const businessCache = new Map<string, BusinessRow | null>()
  const pauseCache = new Map<string, { invoices: Set<string>; clients: Set<string> }>()

  for (const pref of (userPrefs ?? []) as UserPreference[]) {
    if (state.outage) break

    const daysToCheck: { daysOffset: number; isOverdue: boolean }[] = []
    const beforeDays = pref.reminder_schedule && pref.reminder_schedule.length > 0
      ? pref.reminder_schedule
      : [pref.reminder_days_before]
    for (const days of beforeDays) daysToCheck.push({ daysOffset: days, isOverdue: false })
    if (pref.overdue_reminder_enabled && pref.overdue_reminder_schedule?.length) {
      for (const days of pref.overdue_reminder_schedule) daysToCheck.push({ daysOffset: -days, isOverdue: true })
    }

    // Business invoices have user_id = null, so resolve the user's businesses.
    const { data: memberships } = await admin
      .from('business_members')
      .select('business_id')
      .eq('user_id', pref.user_id)
    const businessIds = (memberships ?? []).map((m) => m.business_id as string)

    for (const { daysOffset, isOverdue } of daysToCheck) {
      if (state.outage) break
      const target = new Date(`${asOf}T00:00:00Z`)
      target.setUTCDate(target.getUTCDate() + daysOffset)
      const targetDate = target.toISOString().slice(0, 10)

      let query = admin
        .from('invoices')
        .select(INVOICE_COLUMNS)
        .eq('due_date', targetDate)
        .in('status', REMINDABLE_STATUSES as unknown as string[])
      query = businessIds.length > 0
        ? query.or(`user_id.eq.${pref.user_id},business_id.in.(${businessIds.join(',')})`)
        : query.eq('user_id', pref.user_id)

      const { data: invoices, error: invoicesError } = await query
      if (invoicesError) {
        console.error(`Invoice query failed for user ${pref.user_id}:`, invoicesError)
        continue
      }

      for (const invoice of (invoices ?? []) as unknown as InvoiceRow[]) {
        if (state.outage) break
        if (isOverdue && invoice.business_id && chaserBusinesses.has(invoice.business_id)) {
          state.skip('plain_overdue_replaced_by_chaser')
          continue
        }
        if (state.contactedToday.has(invoice.id)) {
          state.skip('plain_already_contacted_today')
          continue
        }

        let business: BusinessRow | null = null
        let pauses = { invoices: new Set<string>(), clients: new Set<string>() }
        if (invoice.business_id) {
          if (!businessCache.has(invoice.business_id)) {
            const { data } = await admin.from('businesses').select(BUSINESS_COLUMNS).eq('id', invoice.business_id).maybeSingle()
            businessCache.set(invoice.business_id, data as BusinessRow | null)
            pauseCache.set(invoice.business_id, await loadPauses(admin, [invoice.business_id]))
          }
          business = businessCache.get(invoice.business_id) ?? null
          pauses = pauseCache.get(invoice.business_id)!
        }

        const blocked = automaticReminderBlock(invoice, isPaused(invoice, pauses))
        if (blocked) {
          state.skip(`plain_${blocked}`)
          continue
        }

        const days = Math.abs(daysOffset)
        const templates = plainTemplates(isOverdue, days, pref.reminder_email_template)
        await deliver({
          admin, state, dryRun, brevoApiKey, smtpFrom, invoice, business,
          kind: isOverdue ? 'overdue' : 'before_due',
          tone: isOverdue ? 'firm' : 'friendly',
          stepIndex: null,
          // Positive = overdue, negative = before the due date.
          daysOffset: isOverdue ? days : -days,
          subjectTemplate: templates.subject,
          bodyTemplate: templates.body,
          notifyUserIds: [pref.user_id],
        })
      }
    }
  }
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req)
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  const cronSecret = Deno.env.get('CRON_SECRET') ?? ''
  const incomingSecret = req.headers.get('x-cron-secret') ?? ''
  if (!cronSecret || incomingSecret !== cronSecret) {
    return json({ error: 'Unauthorized' }, 401, corsHeaders)
  }

  try {
    let body: { dry_run?: unknown; as_of?: unknown } = {}
    try { body = await req.json() } catch { /* empty body from cron */ }
    const dryRun = body.dry_run === true
    const today = new Date().toISOString().slice(0, 10)
    let asOf = today
    if (body.as_of !== undefined) {
      if (!dryRun) return json({ error: 'as_of is only allowed with dry_run' }, 400, corsHeaders)
      if (typeof body.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.as_of) || Number.isNaN(Date.parse(body.as_of))) {
        return json({ error: 'as_of must be YYYY-MM-DD' }, 400, corsHeaders)
      }
      asOf = body.as_of
    }

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const brevoApiKey = Deno.env.get('BREVO_API_KEY')
    const smtpFrom = Deno.env.get('SMTP_FROM') || 'noreply@invoicemonk.com'
    const state = new RunState()

    // Anything already attempted on the run date counts as contacted.
    const nextDay = new Date(`${asOf}T00:00:00Z`)
    nextDay.setUTCDate(nextDay.getUTCDate() + 1)
    const { data: todays, error: todaysError } = await admin
      .from('invoice_reminders')
      .select('invoice_id')
      .gte('created_at', `${asOf}T00:00:00Z`)
      .lt('created_at', nextDay.toISOString())
    if (todaysError) throw todaysError
    for (const r of todays ?? []) state.contactedToday.add(r.invoice_id)

    const chaserBusinesses = await runChaser(admin, state, asOf, dryRun, brevoApiKey, smtpFrom)
    if (!state.outage) {
      await runPlainReminders(admin, state, asOf, dryRun, brevoApiKey, smtpFrom, chaserBusinesses)
    }

    const summary = {
      success: !state.outage,
      as_of: asOf,
      dry_run: dryRun,
      chaser_businesses: chaserBusinesses.size,
      emails_sent: state.emailsSent,
      emails_failed: state.emailsFailed,
      notifications_created: state.notifications,
      stopped_on_email_outage: state.outage,
      skipped: state.skipped,
      ...(dryRun ? { planned: state.planned } : {}),
    }
    console.log(`${FUNCTION_NAME}: ${JSON.stringify({ ...summary, planned: undefined })}`)
    return json(summary, state.outage ? 502 : 200, corsHeaders)
  } catch (error) {
    console.error('Send due date reminders error:', error)
    captureException(error, { function_name: FUNCTION_NAME })
    return json({ success: false, error: error instanceof Error ? error.message : 'Internal server error' }, 500, corsHeaders)
  }
})
