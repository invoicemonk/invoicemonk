/**
 * Brevo transactional email sender that reports the HTTP status, so callers
 * can tell a single bad address apart from an outage (disabled key, 5xx).
 */

export interface BrevoSendInput {
  apiKey: string;
  fromEmail: string;
  fromName: string;
  toEmail: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string | null;
}

export interface BrevoSendResult {
  ok: boolean;
  /** HTTP status; 0 when the request never reached Brevo. */
  status: number;
  error: string | null;
  messageId: string | null;
}

export async function sendBrevoEmail(input: BrevoSendInput): Promise<BrevoSendResult> {
  const payload: Record<string, unknown> = {
    sender: { name: input.fromName, email: input.fromEmail },
    to: [{ email: input.toEmail }],
    subject: input.subject,
    htmlContent: input.html,
  };
  if (input.text) payload.textContent = input.text;
  if (input.replyTo) payload.replyTo = { email: input.replyTo };

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'api-key': input.apiKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const bodyText = await response.text();
    if (!response.ok) {
      return { ok: false, status: response.status, error: bodyText.slice(0, 500) || response.statusText, messageId: null };
    }
    let messageId: string | null = null;
    try { messageId = JSON.parse(bodyText)?.messageId ?? null; } catch { /* body is optional */ }
    return { ok: true, status: response.status, error: null, messageId };
  } catch (err) {
    return { ok: false, status: 0, error: err instanceof Error ? err.message : String(err), messageId: null };
  }
}
