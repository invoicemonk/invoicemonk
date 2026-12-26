import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { getCorsHeaders } from '../_shared/validation.ts'
import { initSentry, captureException } from '../_shared/sentry.ts'
import { sendBrevoEmail } from '../_shared/brevo.ts'
import { reportEmailFailure } from '../_shared/email-alerts.ts'
import { isAuthorizedCronRequest } from '../_shared/cron-auth.ts'
import {
  REMINDABLE_STATUSES,
  amountDue,
  daysBetween,
  escapeHtml,
  formatDueDate,
  formatMoney,
  isOwnerAlertDue,
} from '../_shared/invoice-chaser.ts'
initSentry()

/**
 * Daily (cron, 08:00 UTC): tell business owners about their overdue invoices.
 *
 * Each overdue invoice is alerted once when it becomes overdue and then at
 * most once a week (OWNER_ALERT_REPEAT_DAYS) until it is paid, voided or
 * credited. Each owner gets one email per run listing their due invoices,
 * plus one in-app notification per invoice. Owners who turned off
 * "Overdue Alerts" in Settings get the in-app notification only.
 *
 * Body (optional): { "dry_run": true } reports what would be sent without
 * sending or writing anything.
 */

const FUNCTION_NAME = 'check-overdue-invoices'

interface OverdueInvoice {
  id: string
  invoice_number: string
  user_id: string | null
  business_id: string | null
  due_date: string
  total_amount: number
  amount_paid: number | null
  currency: string
  businesses: { name: string | null } | null
}

function json(body: unknown, status: number, corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}

function digestEmail(name: string | null, rows: { invoice: OverdueInvoice; days: number }[]) {
  const count = rows.length
  const subject = count === 1
    ? `Invoice ${rows[0].invoice.invoice_number} is ${rows[0].days} day${rows[0].days === 1 ? '' : 's'} overdue`
    : `${count} of your invoices are overdue`
  const tableRows = rows.map(({ invoice, days }) => `
        <tr>
          <td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>${escapeHtml(invoice.invoice_number)}</strong><br><span style="color: #888; font-size: 12px;">${escapeHtml(invoice.businesses?.name || '')}</span></td>
          <td style="padding: 8px 0; border-bottom: 1px solid #eee; text-align: right;">${escapeHtml(formatMoney(amountDue(invoice), invoice.currency))}<br><span style="color: #dc2626; font-size: 12px;">${days} day${days === 1 ? '' : 's'} late · due ${escapeHtml(formatDueDate(invoice.due_date))}</span></td>
        </tr>`).join('')

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: #ffffff; padding: 20px 30px; border-radius: 12px 12px 0 0; text-align: center; border-bottom: 1px solid #e5e7eb;">
    <img src="https://app.invoicemonk.com/invoicemonk-logo.png" alt="Invoicemonk" style="height: 36px;" />
  </div>
  <div style="background: #f8f9fa; padding: 30px; border-radius: 0 0 12px 12px;">
    <p>Hi ${escapeHtml(name || 'there')},</p>
    <p>${count === 1 ? 'This invoice is' : 'These invoices are'} past due and still unpaid:</p>
    <table style="width: 100%; background: #fff; padding: 12px 16px; border-radius: 8px; border-left: 4px solid #dc2626;">${tableRows}
    </table>
    <p style="margin-top: 20px;">You can send a reminder from each invoice's page, or switch on the late-invoice chaser in Settings to follow up automatically.</p>
    <div style="text-align: center; margin: 25px 0;">
      <a href="https://app.invoicemonk.com/invoices" style="display: inline-block; background: #1d6b5a; color: white; padding: 12px 30px; border-radius: 8px; text-decoration: none; font-weight: bold;">Review overdue invoices</a>
    </div>
    <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;">
    <p style="color: #888; font-size: 12px; text-align: center;">
      We remind you about each overdue invoice once a week until it's paid. You can turn these emails off under Settings → Notifications → Overdue Alerts.
    </p>
  </div>
</body>
</html>`
  return { subject, html }
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req)
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  if (!(await isAuthorizedCronRequest(req))) {
    return json({ error: 'Unauthorized' }, 401, corsHeaders)
  }

  try {
    let body: { dry_run?: unknown } = {}
    try { body = await req.json() } catch { /* empty body from cron */ }
    const dryRun = body.dry_run === true

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const brevoApiKey = Deno.env.get('BREVO_API_KEY')
    const smtpFrom = Deno.env.get('SMTP_FROM') || 'noreply@invoicemonk.com'
    const today = new Date().toISOString().slice(0, 10)

    const { data: invoiceRows, error: invoicesError } = await admin
      .from('invoices')
      .select('id, invoice_number, user_id, business_id, due_date, total_amount, amount_paid, currency, businesses (name)')
      .in('status', REMINDABLE_STATUSES as unknown as string[])
      .lt('due_date', today)
      .not('due_date', 'is', null)
    if (invoicesError) throw invoicesError

    const overdue = ((invoiceRows ?? []) as unknown as OverdueInvoice[]).filter((i) => amountDue(i) > 0)
    if (overdue.length === 0) {
      return json({ success: true, dry_run: dryRun, overdue_invoices: 0, alerts_due: 0, emails_sent: 0 }, 200, corsHeaders)
    }

    // Last alert per invoice decides whether one is due (first time, or a week since the last).
    const { data: pastAlerts, error: notifError } = await admin
      .from('notifications')
      .select('entity_id, created_at')
      .eq('type', 'INVOICE_OVERDUE')
      .in('entity_id', overdue.map((i) => i.id))
    if (notifError) throw notifError
    const lastAlert = new Map<string, string>()
    for (const n of pastAlerts ?? []) {
      const prev = lastAlert.get(n.entity_id)
      if (!prev || n.created_at > prev) lastAlert.set(n.entity_id, n.created_at)
    }

    // Business invoices have user_id = null: alert the business owner.
    const businessIds = [...new Set(overdue.filter((i) => !i.user_id && i.business_id).map((i) => i.business_id!))]
    const ownerMap = new Map<string, string>()
    if (businessIds.length > 0) {
      const { data: owners } = await admin
        .from('business_members')
        .select('business_id, user_id')
        .in('business_id', businessIds)
        .eq('role', 'owner')
      for (const o of owners ?? []) if (!ownerMap.has(o.business_id)) ownerMap.set(o.business_id, o.user_id)
    }

    const byOwner = new Map<string, { invoice: OverdueInvoice; days: number }[]>()
    for (const invoice of overdue) {
      if (!isOwnerAlertDue(lastAlert.get(invoice.id), today)) continue
      const ownerId = invoice.user_id || (invoice.business_id ? ownerMap.get(invoice.business_id) : undefined)
      if (!ownerId) continue
      const list = byOwner.get(ownerId) ?? []
      list.push({ invoice, days: daysBetween(invoice.due_date, today) })
      byOwner.set(ownerId, list)
    }

    const ownerIds = [...byOwner.keys()]
    const alertsDue = [...byOwner.values()].reduce((n, l) => n + l.length, 0)
    if (ownerIds.length === 0) {
      return json({ success: true, dry_run: dryRun, overdue_invoices: overdue.length, alerts_due: 0, emails_sent: 0 }, 200, corsHeaders)
    }

    const [{ data: prefs }, { data: profiles }] = await Promise.all([
      admin.from('user_preferences').select('user_id, email_overdue_alerts').in('user_id', ownerIds),
      admin.from('profiles').select('id, email, full_name').in('id', ownerIds),
    ])
    const prefMap = new Map((prefs ?? []).map((p) => [p.user_id, p]))
    const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]))

    if (dryRun) {
      return json({
        success: true,
        dry_run: true,
        overdue_invoices: overdue.length,
        alerts_due: alertsDue,
        owners: ownerIds.length,
        emails_planned: ownerIds.filter((id) => prefMap.get(id)?.email_overdue_alerts !== false && profileMap.get(id)?.email).length,
      }, 200, corsHeaders)
    }

    let emailsSent = 0
    let notificationsCreated = 0
    let outage = false

    for (const ownerId of ownerIds) {
      const rows = byOwner.get(ownerId)!
      const { error: insertError } = await admin.from('notifications').insert(rows.map(({ invoice, days }) => ({
        user_id: ownerId,
        business_id: invoice.business_id,
        type: 'INVOICE_OVERDUE',
        title: 'Invoice Overdue',
        message: `Invoice ${invoice.invoice_number} is ${days} day${days === 1 ? '' : 's'} past due (due ${invoice.due_date})`,
        entity_type: 'invoice',
        entity_id: invoice.id,
        is_read: false,
      })))
      if (insertError) {
        console.error(`Notification insert failed for owner ${ownerId}:`, insertError)
        continue
      }
      notificationsCreated += rows.length

      const profile = profileMap.get(ownerId)
      if (outage || !brevoApiKey || prefMap.get(ownerId)?.email_overdue_alerts === false || !profile?.email) continue

      const email = digestEmail(profile.full_name, rows)
      const result = await sendBrevoEmail({
        apiKey: brevoApiKey,
        fromEmail: smtpFrom,
        fromName: 'Invoicemonk',
        toEmail: profile.email,
        subject: email.subject,
        html: email.html,
      })
      if (result.ok) {
        emailsSent++
      } else {
        console.error(`Overdue alert to owner ${ownerId} failed (HTTP ${result.status}): ${result.error}`)
        if (await reportEmailFailure(admin, FUNCTION_NAME, result.status, result.error)) outage = true
      }
    }

    const summary = {
      success: !outage,
      overdue_invoices: overdue.length,
      alerts_due: alertsDue,
      owners: ownerIds.length,
      notifications_created: notificationsCreated,
      emails_sent: emailsSent,
      stopped_on_email_outage: outage,
    }
    console.log(`${FUNCTION_NAME}: ${JSON.stringify(summary)}`)
    return json(summary, outage ? 502 : 200, corsHeaders)
  } catch (error) {
    console.error('Check overdue invoices error:', error)
    captureException(error, { function_name: FUNCTION_NAME })
    return json({ success: false, error: error instanceof Error ? error.message : 'Internal server error' }, 500, corsHeaders)
  }
})
