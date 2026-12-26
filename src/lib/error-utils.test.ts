import { describe, it, expect } from 'vitest';
import { getFunctionErrorMessage, sanitizeErrorMessage } from './error-utils';

describe('sanitizeErrorMessage for server functions', () => {
  it('turns an email provider failure into a plain message', () => {
    const msg = sanitizeErrorMessage(new Error('Failed to send email: API Key is not enabled'));
    expect(msg).toMatch(/couldn't send the email/i);
    expect(msg).not.toMatch(/API Key|Brevo/);
  });

  it('never shows the raw "non-2xx" text', () => {
    const msg = sanitizeErrorMessage(new Error('Edge Function returned a non-2xx status code'));
    expect(msg).not.toMatch(/non-2xx/);
    expect(msg).toMatch(/try again/i);
  });

  it('keeps short, useful validation messages', () => {
    expect(sanitizeErrorMessage(new Error('Invalid recipient email address'))).toBe('Invalid recipient email address');
  });
});

describe('getFunctionErrorMessage', () => {
  it('reads the error from the response body of a failed call', async () => {
    const error = Object.assign(new Error('Edge Function returned a non-2xx status code'), {
      context: new Response(JSON.stringify({ success: false, error: 'Failed to send email: x' }), { status: 500 }),
    });
    expect(await getFunctionErrorMessage(error, null)).toBe('Failed to send email: x');
  });

  it('prefers an error already present in data', async () => {
    expect(await getFunctionErrorMessage(new Error('x'), { error: 'Client has no email' })).toBe('Client has no email');
  });
});
