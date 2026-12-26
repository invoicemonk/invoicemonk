import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, checkRateLimit, rateLimitResponse, sanitizeHeaderValue } from '../_shared/validation.ts'
import { initSentry, captureException } from '../_shared/sentry.ts'
import { sendBrevoEmail } from '../_shared/brevo.ts'
import { reportEmailFailure } from '../_shared/email-alerts.ts'
import {
  amountDue,
  bankDetailsFromSnapshot,
  canPayOnline,
  formatDueDate,
  formatMoney,
  renderReminderEmail,
} from '../_shared/invoice-chaser.ts'
initSentry()

const MANUAL_SUBJECT = 'Reminder: invoice {invoice_number} is overdue'
const MANUAL_BODY =
  'Dear {client_name},\n\n' +
  'This is a friendly reminder that invoice {invoice_number} for {amount_due}, originally due on {due_date}, remains unpaid.\n\n' +
  'Please arrange payment at your earliest convenience. If you have already made this payment, kindly disregard this reminder.\n\n' +
  '{business_name}'


Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const brevoApiKey = Deno.env.get('BREVO_API_KEY')
    const smtpFrom = Deno.env.get('SMTP_FROM') || 'noreply@invoicemonk.com'

    // Authenticate user
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Not authenticated' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } }
    })
    const token = authHeader.replace('Bearer ', '')
    const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(token)
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: 'Not authenticated' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }
    const userId = claimsData.claims.sub as string

    // Rate limit: max 5 reminders/hour, 50 emails/day per user
    const hourlyAllowed = await checkRateLimit(serviceRoleKey, userId, 'send-invoice-reminder', 3600, 5)
    if (!hourlyAllowed) return rateLimitResponse(corsHeaders)
    const dailyAllowed = await checkRateLimit(serviceRoleKey, userId, 'email-daily', 86400, 50)
    if (!dailyAllowed) return rateLimitResponse(corsHeaders)

    // Parse body
    const { invoice_id } = await req.json()
    if (!invoice_id) {
      return new Response(JSON.stringify({ error: 'Missing invoice_id' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey)

    // Fetch invoice with client
    const { data: invoice, error: invoiceError } = await adminClient
      .from('invoices')
      .select('id, invoice_number, status, due_date, total_amount, amount_paid, currency, business_id, reminder_count, last_reminder_sent_at, client_id, verification_id, recipient_snapshot, payment_method_snapshot, clients(name, email)')
      .eq('id', invoice_id)
      .single()

    if (invoiceError || !invoice) {
      return new Response(JSON.stringify({ error: 'Invoice not found' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    // Validate status
    if (invoice.status !== 'issued' && invoice.status !== 'sent' && invoice.status !== 'viewed') {
      return new Response(JSON.stringify({ error: 'Invoice is not in a remindable status' }), { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    // Validate overdue
    const today = new Date().toISOString().split('T')[0]
    if (!invoice.due_date || invoice.due_date >= today) {
      return new Response(JSON.stringify({ error: 'Invoice is not overdue' }), { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    // FIX: Always use the invoice client's canonical email for reminders.
    // Prefer recipient_snapshot.email (frozen at issue time), fallback to clients.email.
    // NEVER use an ad-hoc email from a previous manual send.
    const client = invoice.clients as unknown as { name?: string; email?: string } | null
    const recipientSnapshot = invoice.recipient_snapshot as { email?: string; name?: string } | null
    const reminderEmail = recipientSnapshot?.email || client?.email
    if (!reminderEmail) {
      return new Response(JSON.stringify({ error: 'Client does not have an email address' }), { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    // Validate business membership
    const { data: membership } = await adminClient
      .from('business_members')
      .select('id')
      .eq('business_id', invoice.business_id)
      .eq('user_id', userId)
      .maybeSingle()

    if (!membership) {
      return new Response(JSON.stringify({ error: 'Not authorized for this business' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    // Validate 24-hour cooldown
    if (invoice.last_reminder_sent_at) {
      const lastSent = new Date(invoice.last_reminder_sent_at).getTime()
      const hoursElapsed = (Date.now() - lastSent) / (1000 * 60 * 60)
      if (hoursElapsed < 24) {
        const remaining = Math.ceil(24 - hoursElapsed)
        return new Response(JSON.stringify({ error: 'Cooldown active', cooldown_remaining_hours: remaining }), { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
      }
    }

    if (amountDue(invoice) <= 0) {
      return new Response(JSON.stringify({ error: 'Invoice has no balance left to pay' }), { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const { data: business } = await adminClient
      .from('businesses')
      .select('name, contact_email, online_payments_enabled, stripe_connect_status, paystack_subaccount_status')
      .eq('id', invoice.business_id)
      .single()

    if (!brevoApiKey) {
      return new Response(JSON.stringify({ error: 'Email service not configured' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const publicInvoiceUrl = invoice.verification_id
      ? `https://app.invoicemonk.com/invoice/view/${invoice.verification_id}`
      : `https://app.invoicemonk.com/verify/invoice/${invoice.id}`
    const daysOverdue = Math.max(1, Math.round((Date.parse(today) - Date.parse(invoice.due_date)) / 86_400_000))
    const email = renderReminderEmail({
      tone: 'friendly',
      subjectTemplate: MANUAL_SUBJECT,
      bodyTemplate: MANUAL_BODY,
      vars: {
        client_name: recipientSnapshot?.name || client?.name || 'Customer',
        invoice_number: invoice.invoice_number,
        amount_due: formatMoney(amountDue(invoice), invoice.currency),
        due_date: formatDueDate(invoice.due_date),
        days_overdue: String(daysOverdue),
        business_name: business?.name || 'Invoicemonk',
      },
      invoiceUrl: publicInvoiceUrl,
      payOnline: canPayOnline(business),
      bankDetails: bankDetailsFromSnapshot(invoice.payment_method_snapshot),
    })

    const result = await sendBrevoEmail({
      apiKey: brevoApiKey,
      fromEmail: smtpFrom,
      fromName: sanitizeHeaderValue(business?.name || 'Invoicemonk'),
      toEmail: reminderEmail,
      subject: email.subject,
      html: email.html,
      text: email.text,
      replyTo: business?.contact_email || null,
    })

    // Log the attempt. A trigger on invoice_reminders bumps reminder_count /
    // last_reminder_sent_at and writes the audit log and lifecycle event.
    const { error: logError } = await adminClient.from('invoice_reminders').insert({
      invoice_id: invoice.id,
      business_id: invoice.business_id,
      kind: 'manual',
      days_offset: daysOverdue,
      recipient_email: reminderEmail,
      subject: email.subject,
      status: result.ok ? 'sent' : 'failed',
      error: result.ok ? null : result.error,
      provider_status: result.status,
      provider_message_id: result.messageId,
      sent_by: userId,
    })
    if (logError) console.error('Failed to log manual reminder:', logError)

    if (!result.ok) {
      console.error(`Manual reminder for ${invoice.invoice_number} failed (HTTP ${result.status}): ${result.error}`)
      await reportEmailFailure(adminClient, 'send-invoice-reminder', result.status, result.error)
      return new Response(JSON.stringify({ error: 'Failed to send reminder email' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const newReminderCount = (invoice.reminder_count || 0) + 1
    console.log(`Manual reminder #${newReminderCount} sent for invoice ${invoice.invoice_number}`)

    return new Response(
      JSON.stringify({ success: true, reminder_count: newReminderCount }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Send invoice reminder error:', error)
    captureException(error, { function_name: 'send-invoice-reminder' })
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
