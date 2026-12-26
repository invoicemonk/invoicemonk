import { captureException } from './sentry.ts'
import { isEmailProviderOutage } from './invoice-chaser.ts'

// deno-lint-ignore no-explicit-any
type AdminClient = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: any; error: any }> }

/**
 * When Brevo rejects our key or is down, tell platform admins (in-app
 * ADMIN_EMAIL_FAILURE notification, at most one every 6 hours) and Sentry,
 * so an outage like 6 Oct – 26 Dec 2026 cannot go unnoticed again.
 * Returns true when the failure counts as an outage.
 */
export async function reportEmailFailure(
  adminClient: AdminClient,
  source: string,
  status: number,
  detail: string | null,
): Promise<boolean> {
  if (!isEmailProviderOutage(status)) return false

  captureException(new Error(`Email provider failure in ${source}: HTTP ${status}`), {
    function_name: source,
    provider: 'brevo',
    status,
    detail: detail?.slice(0, 300) ?? null,
  })

  try {
    const { error } = await adminClient.rpc('notify_admin_email_failure', {
      _source: source,
      _status: status,
      _detail: detail?.slice(0, 300) ?? null,
    })
    if (error) console.error('notify_admin_email_failure failed:', error)
  } catch (err) {
    console.error('notify_admin_email_failure threw:', err)
  }
  return true
}
