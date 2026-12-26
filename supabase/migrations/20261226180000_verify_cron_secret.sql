-- =====================================================================
-- Cron authentication against Vault (26 Dec 2026)
--
-- pg_cron jobs read CRON_SECRET from Vault at run time and send it in the
-- x-cron-secret header. Edge functions can check it with this function,
-- so the secret never has to be copied into Edge Function secrets by hand.
-- Callable by service_role only.
--
-- Also applied to production on 26 Dec 2026, together with:
--   * vault secret 'CRON_SECRET' (random, generated in the database)
--   * cron job 'send-due-date-reminders-daily' re-created to read it from
--     Vault on every run (see 20261226160000_invoice_chaser.sql section 7
--     for the earlier, format()-based variant).
-- =====================================================================

CREATE OR REPLACE FUNCTION public.verify_cron_secret(_secret text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, vault
AS $$
  SELECT coalesce(length(_secret), 0) >= 32
     AND EXISTS (
       SELECT 1 FROM vault.decrypted_secrets
       WHERE name = 'CRON_SECRET' AND decrypted_secret = _secret
     )
$$;

REVOKE ALL ON FUNCTION public.verify_cron_secret(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_cron_secret(text) TO service_role;
