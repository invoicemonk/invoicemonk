-- Fix: every sign-up has failed since 26 Nov 2026 with
--   "Database error saving new user"
-- Auth log: "Workspace subscription provisioning requires the authenticated creator." (42501)
--
-- Cause: migration 20261126060541 (paid-only signup) added a guard to
-- provision_starter_subscription() requiring auth.uid() = businesses.created_by.
-- During sign-up the default business is created by the
-- on_auth_user_created_default_business trigger inside Supabase Auth's own
-- transaction, where there is no JWT, so auth.uid() is NULL and the guard
-- aborts the whole sign-up.
--
-- Fix: keep the guard for API callers, but trust inserts that come from
-- Supabase Auth itself (session_user = supabase_auth_admin). Requests from the
-- browser/mobile app arrive through PostgREST as session_user = authenticator,
-- so they are still checked exactly as before.
--
-- Paid-only access is unaffected: the default business gets a Starter
-- subscription, which use-signup-plan-access does not treat as paid, and new
-- profiles still start with has_selected_plan = false. When the user pays, the
-- stripe-webhook links the paid subscription to this default business and
-- cancels the Starter one.
--
-- Already applied to production on 26 Dec 2026 via the SQL editor and verified
-- with a live sign-up.

CREATE OR REPLACE FUNCTION public.provision_starter_subscription()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  paid_subscription_id uuid;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role'
    AND session_user <> 'supabase_auth_admin'
    AND (auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM NEW.created_by)
  THEN
    RAISE EXCEPTION 'Workspace subscription provisioning requires the authenticated creator.'
      USING ERRCODE = '42501';
  END IF;

  SELECT s.id
  INTO paid_subscription_id
  FROM public.subscriptions s
  WHERE s.user_id = NEW.created_by
    AND s.business_id IS NULL
    AND s.status = 'active'
    AND s.tier::text IN ('starter_paid', 'professional', 'business')
  ORDER BY s.created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF paid_subscription_id IS NOT NULL THEN
    UPDATE public.subscriptions
    SET business_id = NEW.id,
        updated_at = now()
    WHERE id = paid_subscription_id;
  ELSE
    INSERT INTO public.subscriptions (business_id, user_id, tier, status)
    VALUES (NEW.id, NEW.created_by, 'starter', 'active')
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.provision_starter_subscription() FROM PUBLIC, anon, authenticated;
