import { describe, expect, it } from 'vitest';
import {
  CHASER_MIN_GAP_DAYS,
  DEFAULT_CHASER_STEPS,
  amountDue,
  bankDetailsFromSnapshot,
  canPayOnline,
  daysBetween,
  fillTemplate,
  formatDueDate,
  isEmailProviderOutage,
  isOwnerAlertDue,
  normalizeChaserSteps,
  planChaserStep,
  renderReminderEmail,
  type ChaserInvoice,
  type ChaserVars,
  type ReminderRecord,
} from '../../supabase/functions/_shared/invoice-chaser';

const DUE = '2026-12-01';

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

interface SimOptions {
  invoice?: Partial<ChaserInvoice>;
  days?: number;
  /** Mutate the invoice or history on a given day before the run. */
  onDay?: (day: number, invoice: ChaserInvoice, history: ReminderRecord[]) => void;
  paused?: (day: number) => boolean;
}

/** Run the daily job from the due date for `days` days; returns what went out. */
function simulate({ invoice: patch, days = 30, onDay, paused }: SimOptions = {}) {
  const invoice: ChaserInvoice = { status: 'sent', due_date: DUE, total_amount: 1000, amount_paid: 0, ...patch };
  const history: ReminderRecord[] = [];
  const sent: { day: number; tone: string; stepIndex: number }[] = [];
  for (let day = 0; day <= days; day++) {
    const asOf = addDays(DUE, day);
    onDay?.(day, invoice, history);
    const plan = planChaserStep({ invoice, steps: DEFAULT_CHASER_STEPS, history, asOf, paused: paused?.(day) ?? false });
    if (plan.action === 'send') {
      sent.push({ day, tone: plan.step.tone, stepIndex: plan.stepIndex });
      history.push({ kind: 'chaser', status: 'sent', step_index: plan.stepIndex, created_at: `${asOf}T08:05:00Z` });
    }
  }
  return sent;
}

describe('late-invoice chaser schedule (simulated dates)', () => {
  it('sends friendly, firm and final notices on days 1, 7 and 14, then stops', () => {
    expect(simulate()).toEqual([
      { day: 1, tone: 'friendly', stepIndex: 0 },
      { day: 7, tone: 'firm', stepIndex: 1 },
      { day: 14, tone: 'final', stepIndex: 2 },
    ]);
  });

  it('stops immediately when the invoice is paid', () => {
    const sent = simulate({
      onDay: (day, invoice) => { if (day === 10) { invoice.status = 'paid'; invoice.amount_paid = 1000; } },
    });
    expect(sent.map((s) => s.day)).toEqual([1, 7]);
  });

  it('stops when the balance is fully paid even before the status changes', () => {
    const sent = simulate({ onDay: (day, invoice) => { if (day === 5) invoice.amount_paid = 1000; } });
    expect(sent.map((s) => s.day)).toEqual([1]);
  });

  it.each(['voided', 'credited', 'draft'])('never chases a %s invoice', (status) => {
    expect(simulate({ invoice: { status } })).toEqual([]);
  });

  it('keeps chasing a partly paid invoice', () => {
    expect(simulate({ invoice: { amount_paid: 400 } }).length).toBe(3);
  });

  it('sends nothing while paused and resumes with the next step', () => {
    const sent = simulate({ paused: (day) => day >= 3 && day <= 9 });
    expect(sent).toEqual([
      { day: 1, tone: 'friendly', stepIndex: 0 },
      { day: 10, tone: 'firm', stepIndex: 1 },
      { day: 14, tone: 'final', stepIndex: 2 },
    ]);
  });

  it('never sends twice in a day, counting manual and plain reminders', () => {
    const sent = simulate({
      onDay: (day, _invoice, history) => {
        if (day === 7) history.push({ kind: 'manual', status: 'sent', step_index: null, created_at: `${addDays(DUE, 7)}T07:00:00Z` });
      },
    });
    expect(sent.map((s) => s.day)).toEqual([1, 8, 14]);
  });

  it('does not retry on the same day after a failed attempt, but does the next day', () => {
    const sent = simulate({
      onDay: (day, _invoice, history) => {
        if (day === 1) history.push({ kind: 'chaser', status: 'failed', step_index: 0, created_at: `${addDays(DUE, 1)}T08:05:00Z` });
      },
    });
    expect(sent[0]).toEqual({ day: 2, tone: 'friendly', stepIndex: 0 });
  });

  it('starts with the friendly step for an invoice that is already very late, spacing later steps', () => {
    const invoice: ChaserInvoice = { status: 'sent', due_date: DUE, total_amount: 500, amount_paid: 0 };
    const history: ReminderRecord[] = [];
    const sentDays: number[] = [];
    for (let day = 40; day <= 60; day++) {
      const asOf = addDays(DUE, day);
      const plan = planChaserStep({ invoice, steps: DEFAULT_CHASER_STEPS, history, asOf, paused: false });
      if (plan.action === 'send') {
        sentDays.push(day);
        history.push({ kind: 'chaser', status: 'sent', step_index: plan.stepIndex, created_at: `${asOf}T08:05:00Z` });
      }
    }
    expect(sentDays).toEqual([40, 40 + CHASER_MIN_GAP_DAYS, 40 + 2 * CHASER_MIN_GAP_DAYS]);
  });

  it('explains why nothing is sent', () => {
    const base = { steps: DEFAULT_CHASER_STEPS, history: [], paused: false };
    const invoice: ChaserInvoice = { status: 'sent', due_date: DUE, total_amount: 100 };
    expect(planChaserStep({ ...base, invoice, asOf: DUE })).toMatchObject({ action: 'skip', reason: 'not_overdue' });
    expect(planChaserStep({ ...base, invoice: { ...invoice, due_date: null }, asOf: DUE })).toMatchObject({ reason: 'not_overdue' });
    expect(planChaserStep({ ...base, invoice, asOf: addDays(DUE, 2), paused: true })).toMatchObject({ reason: 'paused' });
    expect(planChaserStep({ ...base, invoice, steps: [], asOf: addDays(DUE, 2) })).toMatchObject({ reason: 'no_steps' });
  });
});

describe('normalizeChaserSteps', () => {
  it('falls back to the defaults for empty or invalid input', () => {
    expect(normalizeChaserSteps(null)).toEqual(DEFAULT_CHASER_STEPS);
    expect(normalizeChaserSteps([])).toEqual(DEFAULT_CHASER_STEPS);
    expect(normalizeChaserSteps([{ days_overdue: 0 }, 'x'])).toEqual(DEFAULT_CHASER_STEPS);
  });

  it('sorts by days, drops duplicate days and fills blanks from the tone default', () => {
    const steps = normalizeChaserSteps([
      { days_overdue: 10, tone: 'final', subject: ' Last call ', body: '' },
      { days_overdue: 3, tone: 'nonsense', subject: 'Hi', body: 'Pay please' },
      { days_overdue: 10, tone: 'friendly', subject: 'dup', body: 'dup' },
    ]);
    expect(steps.map((s) => [s.days_overdue, s.tone, s.subject])).toEqual([
      [3, 'friendly', 'Hi'],
      [10, 'final', 'Last call'],
    ]);
    expect(steps[1].body).toBe(DEFAULT_CHASER_STEPS[2].body);
  });
});

describe('helpers', () => {
  it('counts whole UTC days', () => {
    expect(daysBetween('2026-12-01', '2026-12-08')).toBe(7);
    expect(daysBetween('2026-12-01T23:59:00Z', '2026-12-02')).toBe(1);
    expect(daysBetween('2026-02-27', '2026-03-01')).toBe(2);
  });

  it('computes the balance due', () => {
    expect(amountDue({ total_amount: '1000.50', amount_paid: '400.25' })).toBe(600.25);
    expect(amountDue({ total_amount: 100, amount_paid: 150 })).toBe(0);
  });

  it('only offers pay-now when a provider is active', () => {
    expect(canPayOnline({ online_payments_enabled: true, stripe_connect_status: 'active' })).toBe(true);
    expect(canPayOnline({ online_payments_enabled: true, paystack_subaccount_status: 'active' })).toBe(true);
    expect(canPayOnline({ online_payments_enabled: true, stripe_connect_status: 'pending' })).toBe(false);
    expect(canPayOnline({ online_payments_enabled: false, stripe_connect_status: 'active' })).toBe(false);
    expect(canPayOnline(null)).toBe(false);
  });

  it('reads bank details from the payment method snapshot', () => {
    expect(bankDetailsFromSnapshot({ display_name: 'GTBank', instructions: { account_number: '0123', bank_name: 'GTB', empty: '' } }))
      .toEqual({ title: 'GTBank', rows: [{ label: 'Account Number', value: '0123' }, { label: 'Bank Name', value: 'GTB' }] });
    expect(bankDetailsFromSnapshot('{"instructions":{"iban":"DE00"}}')?.rows).toEqual([{ label: 'Iban', value: 'DE00' }]);
    expect(bankDetailsFromSnapshot(null)).toBeNull();
    expect(bankDetailsFromSnapshot({ instructions: {} })).toBeNull();
  });

  it('fills known placeholders and leaves unknown ones', () => {
    expect(fillTemplate('{client_name} owes {amount_due} {nope}', { client_name: 'Ada', amount_due: 'USD 5.00' }))
      .toBe('Ada owes USD 5.00 {nope}');
  });

  it('formats the due date without timezone drift', () => {
    expect(formatDueDate('2026-12-01')).toBe('December 1, 2026');
  });

  it('treats auth failures and 5xx as an outage, not a bad address', () => {
    expect([401, 403, 500, 503].every(isEmailProviderOutage)).toBe(true);
    expect([400, 404, 429, 0].some(isEmailProviderOutage)).toBe(false);
  });
});

describe('renderReminderEmail', () => {
  const vars: ChaserVars = {
    client_name: '<script>alert(1)</script>',
    invoice_number: 'INV-0063',
    amount_due: 'NGN 1,000.00',
    due_date: 'December 1, 2026',
    days_overdue: '7',
    business_name: 'Acme & Sons',
  };
  const base = {
    tone: 'firm' as const,
    subjectTemplate: DEFAULT_CHASER_STEPS[1].subject,
    bodyTemplate: DEFAULT_CHASER_STEPS[1].body,
    vars,
    invoiceUrl: 'https://app.invoicemonk.com/invoice/view/abc',
  };

  it('fills the subject and escapes everything the business or client typed', () => {
    const email = renderReminderEmail({ ...base, payOnline: false, bankDetails: null });
    expect(email.subject).toBe('Invoice INV-0063 is 7 days overdue');
    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&lt;script&gt;');
    expect(email.html).toContain('Acme &amp; Sons');
  });

  it('includes a pay-now button when online payments are connected', () => {
    const email = renderReminderEmail({ ...base, payOnline: true, bankDetails: { title: 'Bank', rows: [{ label: 'Acct', value: '1' }] } });
    expect(email.html).toContain('Pay NGN 1,000.00 now');
    expect(email.html).not.toContain('Acct');
    expect(email.text).toContain('Pay online: https://app.invoicemonk.com/invoice/view/abc');
  });

  it('falls back to bank details plus the invoice link', () => {
    const email = renderReminderEmail({ ...base, payOnline: false, bankDetails: { title: 'GTBank', rows: [{ label: 'Account Number', value: '0123' }] } });
    expect(email.html).not.toContain('Pay NGN');
    expect(email.html).toContain('Account Number');
    expect(email.html).toContain('View invoice');
    expect(email.text).toContain('Reference: INV-0063');
  });

  it('keeps the subject on one line', () => {
    const email = renderReminderEmail({ ...base, subjectTemplate: 'Line one\r\nBcc: x@y.z', payOnline: false, bankDetails: null });
    expect(email.subject).toBe('Line one Bcc: x@y.z');
  });
});

describe('owner overdue alerts', () => {
  it('alerts once when overdue, then weekly, never daily', () => {
    let last: string | null = null;
    const alertDays: number[] = [];
    for (let day = 1; day <= 30; day++) {
      const asOf = addDays(DUE, day);
      if (isOwnerAlertDue(last, asOf)) {
        alertDays.push(day);
        last = `${asOf}T08:00:00Z`;
      }
    }
    expect(alertDays).toEqual([1, 8, 15, 22, 29]);
  });
});
