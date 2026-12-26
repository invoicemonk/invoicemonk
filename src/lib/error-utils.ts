/**
 * Sanitize error messages to prevent leaking Supabase internals to users.
 */
export function sanitizeErrorMessage(error: unknown): string {
  if (!error) return 'An unexpected error occurred. Please try again.';
  
  const msg = error instanceof Error
    ? error.message
    : (typeof error === 'object' && error !== null && 'message' in error)
      ? String((error as Record<string, unknown>).message)
      : String(error);
  
  // Strip Supabase-specific patterns
  const patterns: [RegExp, string][] = [
    [/Invoice blocked by compliance checks/i, 'This invoice cannot be issued yet. Please review your business profile and ensure all required fields are complete.'],
    [/function .* does not exist/i, 'A system error occurred. Please contact support.'],
    [/new row violates row-level security policy/i, 'You do not have permission to perform this action.'],
    [/JWT expired/i, 'Your session has expired. Please log in again.'],
    [/invalid input syntax for type uuid/i, 'Invalid record reference. Please refresh and try again.'],
    [/duplicate key value violates unique constraint/i, 'This record already exists.'],
    [/violates foreign key constraint/i, 'This record is referenced by other data and cannot be modified.'],
    [/relation ".*" does not exist/i, 'A system error occurred. Please contact support.'],
    [/Could not find the .* column/i, 'A system error occurred. Please contact support.'],
    [/FetchError|fetch failed|NetworkError/i, 'Network error. Please check your connection and try again.'],
    [/timeout|AbortError/i, 'The request timed out. Please try again.'],
    [/too many connections/i, 'The service is temporarily busy. Please try again in a moment.'],
    [/record ".*" is not assigned yet/i, 'A system error occurred. Please contact support.'],
    [/null value in column ".*" .* violates not-null constraint/i, 'A system error occurred. Please contact support.'],
    [/Failed to send email|Brevo|API Key is not enabled|unrecognised IP/i, "We couldn't send the email right now. Nothing was lost — please try again in a few minutes, or share the invoice link instead. Contact support if it keeps happening."],
    [/Edge Function returned a non-2xx status code|FunctionsHttpError/i, 'Something went wrong on our side. Please try again in a moment, and contact support if it keeps happening.'],
  ];

  for (const [pattern, replacement] of patterns) {
    if (pattern.test(msg)) return replacement;
  }

  // If the message looks safe (no internal details), return as-is
  if (msg.length < 200 && !/supabase|postgres|pg_|auth\.|storage\./i.test(msg)) {
    return msg;
  }

  return 'An unexpected error occurred. Please try again.';
}


/**
 * Pull the real error message out of a supabase.functions.invoke() failure.
 * On a non-2xx response the body is on error.context (a Response), not on data.
 */
export async function getFunctionErrorMessage(error: unknown, data?: unknown): Promise<string> {
  if (data && typeof data === 'object' && 'error' in data && (data as { error?: unknown }).error) {
    return String((data as { error: unknown }).error);
  }
  const context = (error as { context?: unknown } | null)?.context;
  if (context instanceof Response) {
    try {
      const body = await context.clone().json();
      if (body?.error) return String(body.error);
      if (body?.message) return String(body.message);
    } catch {
      /* body was not JSON */
    }
  }
  return error instanceof Error ? error.message : String(error ?? '');
}
