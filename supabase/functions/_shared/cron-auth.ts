import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

/**
 * True when the request carries a valid x-cron-secret: either the
 * CRON_SECRET Edge Function secret, or the CRON_SECRET stored in Vault
 * (checked with the service-role-only verify_cron_secret RPC). Cron jobs
 * read the Vault copy at run time, so the two never have to be kept in sync
 * by hand.
 */
export async function isAuthorizedCronRequest(req: Request): Promise<boolean> {
  const incoming = req.headers.get('x-cron-secret') ?? ''
  if (incoming.length < 32) return false

  const envSecret = Deno.env.get('CRON_SECRET') ?? ''
  if (envSecret && incoming === envSecret) return true

  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data, error } = await admin.rpc('verify_cron_secret', { _secret: incoming })
    if (error) {
      console.error('verify_cron_secret failed:', error.message)
      return false
    }
    return data === true
  } catch (err) {
    console.error('verify_cron_secret threw:', err)
    return false
  }
}
