/**
 * Late-invoice chaser: pure planning and rendering logic.
 *
 * No Deno or Supabase imports, so the same code runs in the
 * send-due-date-reminders edge function, the Settings page and vitest.
 *
 * Rules:
 * - Steps escalate in order (friendly → firm → final). Each step is sent at
 *   most once per invoice, never before its days-overdue threshold.
 * - Nothing is sent when the invoice is paid, voided, credited or has no
 *   balance left, when reminders are paused, or when any reminder (of any
 *   kind) already went out that day.
 * - Automatic chaser emails are at least CHASER_MIN_GAP_DAYS apart, so an
 *   invoice that is already very late is not chased on consecutive days.
 */

export type ChaserTone = 'friendly' | 'firm' | 'final';

export interface ChaserStep {
  days_overdue: number;
  tone: ChaserTone;
  subject: string;
  body: string;
}

export const CHASER_TONES: ChaserTone[] = ['friendly', 'firm', 'final'];
export const CHASER_MIN_GAP_DAYS = 3;
export const MAX_CHASER_STEPS = 6;
export const MAX_DAYS_OVERDUE = 365;
export const MAX_SUBJECT_LENGTH = 200;
export const MAX_BODY_LENGTH = 3000;

/** Invoice statuses that can still be chased. */
export const REMINDABLE_STATUSES = ['issued', 'sent', 'viewed'] as const;

export const CHASER_PLACEHOLDERS = [
  'client_name',
  'invoice_number',
  'amount_due',
  'due_date',
  'days_overdue',
  'business_name',
] as const;

export type ChaserPlaceholder = typeof CHASER_PLACEHOLDERS[number];
export type ChaserVars = Record<ChaserPlaceholder, string>;

export const DEFAULT_CHASER_STEPS: ChaserStep[] = [
  {
    days_overdue: 1,
    tone: 'friendly',
    subject: 'Friendly reminder: invoice {invoice_number} is now due',
    body:
      'Hi {client_name},\n\n' +
      'Just a quick reminder that invoice {invoice_number} for {amount_due} was due on {due_date}. ' +
      "If you've already paid, thank you, and please ignore this email.\n\n" +
      'Thanks,\n{business_name}',
  },
  {
    days_overdue: 7,
    tone: 'firm',
    subject: 'Invoice {invoice_number} is {days_overdue} days overdue',
    body:
      'Hi {client_name},\n\n' +
      'Invoice {invoice_number} for {amount_due} is now {days_overdue} days past its due date of {due_date}. ' +
      'Please arrange payment as soon as possible, or reply to let us know when we can expect it.\n\n' +
      'Regards,\n{business_name}',
  },
  {
    days_overdue: 14,
    tone: 'final',
    subject: 'Final notice: invoice {invoice_number} is overdue',
    body:
      'Hi {client_name},\n\n' +
      'This is our final reminder about invoice {invoice_number} for {amount_due}, which was due on {due_date} ' +
      'and is now {days_overdue} days overdue. Please pay it now. If there is a problem with this invoice, ' +
      'reply to this email so we can sort it out.\n\n' +
      '{business_name}',
  },
];

/** Default tone for a step added at a given days-overdue value. */
export function defaultToneForDays(daysOverdue: number): ChaserTone {
  if (daysOverdue >= 14) return 'final';
  if (daysOverdue >= 7) return 'firm';
  return 'friendly';
}

export function defaultStepForTone(tone: ChaserTone): ChaserStep {
  return { ...(DEFAULT_CHASER_STEPS.find((s) => s.tone === tone) ?? DEFAULT_CHASER_STEPS[0]) };
}

/**
 * Validate stored steps. Invalid input falls back to the defaults so a bad
 * row never stops reminders. Steps are sorted by days overdue and duplicate
 * days are dropped (first one wins).
 */
export function normalizeChaserSteps(raw: unknown): ChaserStep[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_CHASER_STEPS.map((s) => ({ ...s }));
  const seen = new Set<number>();
  const steps: ChaserStep[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const days = Math.round(Number(r.days_overdue));
    if (!Number.isFinite(days) || days < 1 || days > MAX_DAYS_OVERDUE || seen.has(days)) continue;
    const tone = CHASER_TONES.includes(r.tone as ChaserTone) ? (r.tone as ChaserTone) : defaultToneForDays(days);
    const fallback = defaultStepForTone(tone);
    const subject = typeof r.subject === 'string' && r.subject.trim() ? r.subject.trim().slice(0, MAX_SUBJECT_LENGTH) : fallback.subject;
    const body = typeof r.body === 'string' && r.body.trim() ? r.body.trim().slice(0, MAX_BODY_LENGTH) : fallback.body;
    seen.add(days);
    steps.push({ days_overdue: days, tone, subject, body });
  }
  if (steps.length === 0) return DEFAULT_CHASER_STEPS.map((s) => ({ ...s }));
  return steps.sort((a, b) => a.days_overdue - b.days_overdue).slice(0, MAX_CHASER_STEPS);
}

/** Whole days from `from` to `to` (YYYY-MM-DD or ISO timestamps), by UTC calendar date. */
export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

export interface ChaserInvoice {
  status: string;
  due_date: string | null;
  total_amount: number | string;
  amount_paid?: number | string | null;
}

export function amountDue(invoice: Pick<ChaserInvoice, 'total_amount' | 'amount_paid'>): number {
  const due = Number(invoice.total_amount || 0) - Number(invoice.amount_paid || 0);
  return Math.max(0, Math.round(due * 100) / 100);
}

export interface ReminderRecord {
  kind: 'before_due' | 'overdue' | 'chaser' | 'manual' | string;
  status: 'sent' | 'failed' | string;
  step_index: number | null;
  created_at: string;
}

export type ChaserSkipReason =
  | 'not_remindable_status'
  | 'paid'
  | 'not_overdue'
  | 'paused'
  | 'no_steps'
  | 'already_contacted_today'
  | 'too_soon_after_last_chaser'
  | 'all_steps_sent'
  | 'next_step_not_due';

export type ChaserPlan =
  | { action: 'send'; stepIndex: number; step: ChaserStep; daysOverdue: number }
  | { action: 'skip'; reason: ChaserSkipReason; daysOverdue: number | null };

export interface PlanInput {
  invoice: ChaserInvoice;
  steps: ChaserStep[];
  history: ReminderRecord[];
  /** The run date, YYYY-MM-DD (UTC). Passing a different date simulates a run on that day. */
  asOf: string;
  paused: boolean;
}

/** Shared guard for every automatic reminder: status, balance and pause. */
export function automaticReminderBlock(
  invoice: ChaserInvoice,
  paused: boolean,
): Extract<ChaserSkipReason, 'not_remindable_status' | 'paid' | 'paused'> | null {
  if (!(REMINDABLE_STATUSES as readonly string[]).includes(invoice.status)) return 'not_remindable_status';
  if (amountDue(invoice) <= 0) return 'paid';
  if (paused) return 'paused';
  return null;
}

/** True when any reminder was sent, or any attempt made, on the run date. */
export function contactedOn(history: ReminderRecord[], asOf: string): boolean {
  return history.some((h) => daysBetween(h.created_at, asOf) === 0);
}

export function planChaserStep({ invoice, steps, history, asOf, paused }: PlanInput): ChaserPlan {
  const blocked = automaticReminderBlock(invoice, paused);
  if (blocked) return { action: 'skip', reason: blocked, daysOverdue: null };
  if (!invoice.due_date) return { action: 'skip', reason: 'not_overdue', daysOverdue: null };

  const daysOverdue = daysBetween(invoice.due_date, asOf);
  if (daysOverdue < 1) return { action: 'skip', reason: 'not_overdue', daysOverdue };
  if (steps.length === 0) return { action: 'skip', reason: 'no_steps', daysOverdue };
  if (contactedOn(history, asOf)) return { action: 'skip', reason: 'already_contacted_today', daysOverdue };

  const chaserSent = history.filter((h) => h.kind === 'chaser' && h.status === 'sent');
  const sentSteps = new Set(chaserSent.map((h) => h.step_index));
  const nextIndex = steps.findIndex((_, i) => !sentSteps.has(i));
  if (nextIndex === -1) return { action: 'skip', reason: 'all_steps_sent', daysOverdue };

  const step = steps[nextIndex];
  if (daysOverdue < step.days_overdue) return { action: 'skip', reason: 'next_step_not_due', daysOverdue };

  const lastChaser = chaserSent.map((h) => h.created_at).sort().pop();
  if (lastChaser && daysBetween(lastChaser, asOf) < CHASER_MIN_GAP_DAYS) {
    return { action: 'skip', reason: 'too_soon_after_last_chaser', daysOverdue };
  }

  return { action: 'send', stepIndex: nextIndex, step, daysOverdue };
}

/** Replace {placeholder} tokens. Unknown tokens are left as typed. */
export function fillTemplate(template: string, vars: Partial<ChaserVars>): string {
  return template.replace(/\{([a-z_]+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key as ChaserPlaceholder]) : match,
  );
}

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'code' }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
}

export function formatDueDate(dueDate: string): string {
  const d = new Date(`${dueDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dueDate;
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

export interface PaymentBusiness {
  online_payments_enabled?: boolean | null;
  stripe_connect_status?: string | null;
  paystack_subaccount_status?: string | null;
}

/** Same rule create-payment-session applies before it opens a checkout. */
export function canPayOnline(business: PaymentBusiness | null | undefined): boolean {
  if (!business?.online_payments_enabled) return false;
  return business.stripe_connect_status === 'active' || business.paystack_subaccount_status === 'active';
}

export interface BankDetails {
  title: string;
  rows: { label: string; value: string }[];
}

/** Bank details from an invoice's payment_method_snapshot, or null. */
export function bankDetailsFromSnapshot(snapshot: unknown): BankDetails | null {
  let s = snapshot;
  if (typeof s === 'string') {
    try { s = JSON.parse(s); } catch { return null; }
  }
  if (!s || typeof s !== 'object') return null;
  const rec = s as Record<string, unknown>;
  const instructions = rec.instructions && typeof rec.instructions === 'object' ? rec.instructions as Record<string, unknown> : {};
  const rows = Object.entries(instructions)
    .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
    .map(([k, v]) => ({ label: k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()), value: String(v) }));
  if (rows.length === 0) return null;
  return { title: typeof rec.display_name === 'string' && rec.display_name ? rec.display_name : 'Payment details', rows };
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

const TONE_STYLE: Record<ChaserTone, { color: string; heading: string }> = {
  friendly: { color: '#1d6b5a', heading: 'Payment reminder' },
  firm: { color: '#b45309', heading: 'Payment overdue' },
  final: { color: '#b91c1c', heading: 'Final notice' },
};

export interface RenderInput {
  tone: ChaserTone;
  subjectTemplate: string;
  bodyTemplate: string;
  vars: ChaserVars;
  invoiceUrl: string;
  payOnline: boolean;
  bankDetails: BankDetails | null;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

/** Turn a step's templates into the email the client receives. All user text is escaped. */
export function renderReminderEmail(input: RenderInput): RenderedEmail {
  const { tone, vars, invoiceUrl, payOnline, bankDetails } = input;
  const style = TONE_STYLE[tone];
  const subject = fillTemplate(input.subjectTemplate, vars).replace(/[\r\n]+/g, ' ').trim().slice(0, MAX_SUBJECT_LENGTH);
  const body = fillTemplate(input.bodyTemplate, vars);
  const url = escapeHtml(invoiceUrl);

  const paragraphs = body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="margin: 0 0 16px;">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('\n');

  const payBlock = payOnline
    ? `<div style="text-align: center; margin: 28px 0 8px;">
      <a href="${url}" style="display: inline-block; background: #059669; color: #ffffff; padding: 14px 36px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 16px;">Pay ${escapeHtml(vars.amount_due)} now</a>
    </div>
    <p style="text-align: center; color: #6b7280; font-size: 12px; margin: 0 0 16px;">Pay securely online by card or bank transfer</p>`
    : bankDetails
      ? `<div style="background: #ffffff; padding: 16px 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #e5e7eb;">
      <p style="margin: 0 0 8px; font-weight: bold;">${escapeHtml(bankDetails.title)}</p>
      <table style="width: 100%; font-size: 14px;">
        ${bankDetails.rows.map((r) => `<tr><td style="padding: 2px 0; color: #6b7280;">${escapeHtml(r.label)}</td><td style="padding: 2px 0; text-align: right; font-weight: bold;">${escapeHtml(r.value)}</td></tr>`).join('\n        ')}
        <tr><td style="padding: 2px 0; color: #6b7280;">Reference</td><td style="padding: 2px 0; text-align: right; font-weight: bold;">${escapeHtml(vars.invoice_number)}</td></tr>
      </table>
    </div>`
      : '';

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1f2937; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: ${style.color}; color: #ffffff; padding: 20px 30px; border-radius: 12px 12px 0 0;">
    <p style="margin: 0; font-size: 13px; opacity: 0.85;">${escapeHtml(vars.business_name)}</p>
    <h1 style="margin: 4px 0 0; font-size: 22px;">${style.heading}</h1>
  </div>
  <div style="background: #f8f9fa; padding: 30px; border-radius: 0 0 12px 12px;">
    ${paragraphs}
    <div style="background: #ffffff; padding: 16px 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid ${style.color};">
      <table style="width: 100%; font-size: 14px;">
        <tr><td style="padding: 4px 0; color: #6b7280;">Invoice</td><td style="padding: 4px 0; text-align: right; font-weight: bold;">${escapeHtml(vars.invoice_number)}</td></tr>
        <tr><td style="padding: 4px 0; color: #6b7280;">Amount due</td><td style="padding: 4px 0; text-align: right; font-weight: bold; font-size: 18px; color: ${style.color};">${escapeHtml(vars.amount_due)}</td></tr>
        <tr><td style="padding: 4px 0; color: #6b7280;">Due date</td><td style="padding: 4px 0; text-align: right; font-weight: bold;">${escapeHtml(vars.due_date)}</td></tr>
      </table>
    </div>
    ${payBlock}
    <div style="text-align: center; margin: 16px 0 24px;">
      <a href="${url}" style="display: inline-block; color: ${style.color}; padding: 10px 24px; border: 1px solid ${style.color}; border-radius: 8px; text-decoration: none; font-weight: bold;">View invoice</a>
    </div>
    <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
    <p style="color: #9ca3af; font-size: 12px; text-align: center; margin: 0;">
      Sent on behalf of ${escapeHtml(vars.business_name)} via Invoicemonk. Reply to this email to reach ${escapeHtml(vars.business_name)}.
    </p>
  </div>
</body>
</html>`;

  const textParts = [body.trim(), '', `Invoice: ${vars.invoice_number}`, `Amount due: ${vars.amount_due}`, `Due date: ${vars.due_date}`];
  if (payOnline) textParts.push('', `Pay online: ${invoiceUrl}`);
  else {
    if (bankDetails) textParts.push('', bankDetails.title, ...bankDetails.rows.map((r) => `${r.label}: ${r.value}`), `Reference: ${vars.invoice_number}`);
    textParts.push('', `View invoice: ${invoiceUrl}`);
  }

  return { subject, html, text: textParts.join('\n') };
}

/** Owner overdue alerts: once when an invoice becomes overdue, then weekly. */
export const OWNER_ALERT_REPEAT_DAYS = 7;

export function isOwnerAlertDue(lastAlertAt: string | null | undefined, asOf: string): boolean {
  if (!lastAlertAt) return true;
  return daysBetween(lastAlertAt, asOf) >= OWNER_ALERT_REPEAT_DAYS;
}

/** Brevo statuses that mean every email is failing, not just this one. */
export function isEmailProviderOutage(status: number): boolean {
  return status === 401 || status === 403 || status >= 500;
}
