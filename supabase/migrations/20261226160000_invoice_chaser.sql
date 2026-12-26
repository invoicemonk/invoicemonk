-- =====================================================================
-- Late-invoice chaser (26 Dec 2026)
--
-- * invoice_chaser_settings: per-business escalating reminder steps
--   (friendly -> firm -> final). Opt-in: no row, or enabled = false,
--   means the business keeps the plain overdue reminders it has today.
-- * reminder_pauses: per-invoice or per-client "pause reminders" switch.
--   Pauses every automatic reminder; manual "Send reminder" still works.
-- * invoice_reminders: one row per reminder email attempt (automatic or
--   manual). Drives the reminder timeline on the invoice page. Inserting
--   a 'sent' row bumps invoices.reminder_count / last_reminder_sent_at and
--   logs to audit_logs and lifecycle_events (via log_product_event).
-- * tier_limits 'invoice_chaser_enabled': all paid plans (decided with the
--   owner on 26 Dec 2026); free/legacy 'starter' keeps plain reminders.
-- * notify_admin_email_failure(): ADMIN_EMAIL_FAILURE alert for platform
--   admins when Brevo rejects the key or is down (max one per 6 hours).
-- * Re-schedules the daily reminder cron job so it sends x-cron-secret,
--   which send-due-date-reminders requires.
--
-- Apply in the Supabase SQL editor (pushes do not apply migrations).
-- =====================================================================

-- 1. Audit event types ------------------------------------------------
ALTER TYPE public.audit_event_type ADD VALUE IF NOT EXISTS 'INVOICE_REMINDER_SENT';
ALTER TYPE public.audit_event_type ADD VALUE IF NOT EXISTS 'REMINDERS_PAUSED';
ALTER TYPE public.audit_event_type ADD VALUE IF NOT EXISTS 'REMINDERS_RESUMED';

-- Helper: can this user change reminder settings for the business?
CREATE OR REPLACE FUNCTION public.can_manage_business_reminders(_user_id uuid, _business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.business_members
    WHERE user_id = _user_id
      AND business_id = _business_id
      AND role IN ('owner', 'admin', 'member')
  )
$$;

-- 2. Chaser settings --------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invoice_chaser_settings (
  business_id uuid PRIMARY KEY REFERENCES public.businesses(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  -- NULL means "use the default steps" (see _shared/invoice-chaser.ts).
  steps jsonb CHECK (steps IS NULL OR jsonb_typeof(steps) = 'array'),
  updated_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.invoice_chaser_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members can view chaser settings" ON public.invoice_chaser_settings;
CREATE POLICY "Members can view chaser settings" ON public.invoice_chaser_settings
  FOR SELECT TO authenticated
  USING (public.is_business_member(auth.uid(), business_id));

DROP POLICY IF EXISTS "Members can create chaser settings" ON public.invoice_chaser_settings;
CREATE POLICY "Members can create chaser settings" ON public.invoice_chaser_settings
  FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_business_reminders(auth.uid(), business_id));

DROP POLICY IF EXISTS "Members can update chaser settings" ON public.invoice_chaser_settings;
CREATE POLICY "Members can update chaser settings" ON public.invoice_chaser_settings
  FOR UPDATE TO authenticated
  USING (public.can_manage_business_reminders(auth.uid(), business_id))
  WITH CHECK (public.can_manage_business_reminders(auth.uid(), business_id));

DROP TRIGGER IF EXISTS update_invoice_chaser_settings_updated_at ON public.invoice_chaser_settings;
CREATE TRIGGER update_invoice_chaser_settings_updated_at
  BEFORE UPDATE ON public.invoice_chaser_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Pauses -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reminder_pauses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  invoice_id uuid REFERENCES public.invoices(id) ON DELETE CASCADE,
  client_id uuid REFERENCES public.clients(id) ON DELETE CASCADE,
  paused_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reminder_pauses_one_target CHECK ((invoice_id IS NULL) <> (client_id IS NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS reminder_pauses_invoice_uidx ON public.reminder_pauses (invoice_id) WHERE invoice_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS reminder_pauses_client_uidx ON public.reminder_pauses (client_id) WHERE client_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS reminder_pauses_business_idx ON public.reminder_pauses (business_id);

ALTER TABLE public.reminder_pauses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members can view reminder pauses" ON public.reminder_pauses;
CREATE POLICY "Members can view reminder pauses" ON public.reminder_pauses
  FOR SELECT TO authenticated
  USING (public.is_business_member(auth.uid(), business_id));

DROP POLICY IF EXISTS "Members can pause reminders" ON public.reminder_pauses;
CREATE POLICY "Members can pause reminders" ON public.reminder_pauses
  FOR INSERT TO authenticated
  WITH CHECK (
    public.can_manage_business_reminders(auth.uid(), business_id)
    AND (invoice_id IS NULL OR EXISTS (SELECT 1 FROM public.invoices i WHERE i.id = invoice_id AND i.business_id = reminder_pauses.business_id))
    AND (client_id IS NULL OR EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.business_id = reminder_pauses.business_id))
  );

DROP POLICY IF EXISTS "Members can resume reminders" ON public.reminder_pauses;
CREATE POLICY "Members can resume reminders" ON public.reminder_pauses
  FOR DELETE TO authenticated
  USING (public.can_manage_business_reminders(auth.uid(), business_id));

CREATE OR REPLACE FUNCTION public.trg_reminder_pause_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r public.reminder_pauses%ROWTYPE;
BEGIN
  IF TG_OP = 'DELETE' THEN r := OLD; ELSE r := NEW; END IF;
  PERFORM public.log_audit_event(
    (CASE WHEN TG_OP = 'DELETE' THEN 'REMINDERS_RESUMED' ELSE 'REMINDERS_PAUSED' END)::audit_event_type,
    CASE WHEN r.invoice_id IS NOT NULL THEN 'invoice' ELSE 'client' END,
    COALESCE(r.invoice_id, r.client_id),
    COALESCE(auth.uid(), r.paused_by),
    r.business_id,
    NULL,
    NULL,
    jsonb_build_object('scope', CASE WHEN r.invoice_id IS NOT NULL THEN 'invoice' ELSE 'client' END)
  );
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'reminder pause audit failed: %', SQLERRM;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS reminder_pause_audit ON public.reminder_pauses;
CREATE TRIGGER reminder_pause_audit
  AFTER INSERT OR DELETE ON public.reminder_pauses
  FOR EACH ROW EXECUTE FUNCTION public.trg_reminder_pause_audit();

-- 4. Reminder log -----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invoice_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  business_id uuid REFERENCES public.businesses(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('before_due', 'overdue', 'chaser', 'manual')),
  step_index integer,
  tone text CHECK (tone IS NULL OR tone IN ('friendly', 'firm', 'final')),
  -- Days relative to the due date: negative = before, positive = overdue.
  days_offset integer,
  recipient_email text,
  subject text,
  status text NOT NULL CHECK (status IN ('sent', 'failed')),
  error text,
  provider_status integer,
  provider_message_id text,
  sent_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS invoice_reminders_invoice_idx ON public.invoice_reminders (invoice_id, created_at DESC);
CREATE INDEX IF NOT EXISTS invoice_reminders_business_idx ON public.invoice_reminders (business_id, created_at DESC);

ALTER TABLE public.invoice_reminders ENABLE ROW LEVEL SECURITY;

-- Read-only for members; rows are written by edge functions (service role).
DROP POLICY IF EXISTS "Members can view invoice reminders" ON public.invoice_reminders;
CREATE POLICY "Members can view invoice reminders" ON public.invoice_reminders
  FOR SELECT TO authenticated
  USING (business_id IS NOT NULL AND public.is_business_member(auth.uid(), business_id));

CREATE OR REPLACE FUNCTION public.trg_invoice_reminder_sent()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _actor uuid := NEW.sent_by;
BEGIN
  IF NEW.status <> 'sent' THEN
    RETURN NULL;
  END IF;

  UPDATE public.invoices
  SET reminder_count = COALESCE(reminder_count, 0) + 1,
      last_reminder_sent_at = NEW.created_at
  WHERE id = NEW.invoice_id;

  IF _actor IS NULL AND NEW.business_id IS NOT NULL THEN
    SELECT user_id INTO _actor
    FROM public.business_members
    WHERE business_id = NEW.business_id AND role = 'owner'
    ORDER BY created_at
    LIMIT 1;
  END IF;

  BEGIN
    PERFORM public.log_audit_event(
      'INVOICE_REMINDER_SENT'::audit_event_type,
      'invoice',
      NEW.invoice_id,
      NEW.sent_by,
      NEW.business_id,
      NULL,
      NULL,
      jsonb_build_object(
        'reminder_id', NEW.id,
        'kind', NEW.kind,
        'step_index', NEW.step_index,
        'tone', NEW.tone,
        'days_offset', NEW.days_offset,
        'recipient_email', NEW.recipient_email,
        'automatic', NEW.kind <> 'manual'
      )
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'invoice reminder audit failed: %', SQLERRM;
  END;

  PERFORM public.log_product_event(
    _actor,
    NEW.business_id,
    'payments',
    'invoice_reminder',
    CASE WHEN NEW.kind = 'manual' THEN 'invoice_reminder_sent' ELSE 'invoice_reminder_auto_sent' END,
    'progress',
    jsonb_build_object('invoice_id', NEW.invoice_id, 'kind', NEW.kind, 'tone', NEW.tone, 'step_index', NEW.step_index),
    'trigger'
  );

  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS invoice_reminder_sent ON public.invoice_reminders;
CREATE TRIGGER invoice_reminder_sent
  AFTER INSERT ON public.invoice_reminders
  FOR EACH ROW EXECUTE FUNCTION public.trg_invoice_reminder_sent();

-- 5. Plan gating: all paid plans --------------------------------------
DELETE FROM public.tier_limits WHERE feature = 'invoice_chaser_enabled';
INSERT INTO public.tier_limits (tier, feature, limit_type, limit_value, description) VALUES
  ('starter',      'invoice_chaser_enabled', 'boolean', 0, 'Automatic late-invoice chaser'),
  ('starter_paid', 'invoice_chaser_enabled', 'boolean', 1, 'Automatic late-invoice chaser'),
  ('professional', 'invoice_chaser_enabled', 'boolean', 1, 'Automatic late-invoice chaser'),
  ('business',     'invoice_chaser_enabled', 'boolean', 1, 'Automatic late-invoice chaser');

-- 6. Email outage alert for platform admins ---------------------------
CREATE OR REPLACE FUNCTION public.notify_admin_email_failure(_source text, _status integer, _detail text DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _admin RECORD;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.notifications
    WHERE type = 'ADMIN_EMAIL_FAILURE' AND created_at > now() - interval '6 hours'
  ) THEN
    RETURN false;
  END IF;

  FOR _admin IN SELECT user_id FROM public.get_platform_admin_emails() LOOP
    INSERT INTO public.notifications (user_id, type, title, message, entity_type, entity_id, business_id)
    VALUES (
      _admin.user_id,
      'ADMIN_EMAIL_FAILURE',
      'Emails are failing',
      format('Brevo returned HTTP %s in %s. Client emails may not be going out. Check BREVO_API_KEY and Brevo status. %s',
             _status, left(coalesce(_source, 'unknown'), 80), left(coalesce(_detail, ''), 200)),
      'system',
      NULL,
      NULL  -- Admin-scoped
    );
  END LOOP;
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION public.notify_admin_email_failure(text, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notify_admin_email_failure(text, integer, text) TO service_role;

-- 7. Daily reminder cron job: send x-cron-secret -------------------------
-- send-due-date-reminders rejects calls without x-cron-secret. The job was
-- last defined (20260327131156) with only the anon key. Re-create it with
-- the secret from Vault, keeping the 08:05 UTC schedule. Skipped (with a
-- notice) when Vault has no CRON_SECRET, so a working job is never broken.
DO $$
DECLARE
  v_jobid bigint;
  v_secret text;
BEGIN
  BEGIN
    SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'CRON_SECRET' LIMIT 1;
  EXCEPTION WHEN OTHERS THEN
    v_secret := NULL;
  END;

  IF v_secret IS NULL OR v_secret = '' THEN
    RAISE NOTICE 'CRON_SECRET not found in Vault; send-due-date-reminders-daily left unchanged';
    RETURN;
  END IF;

  SELECT jobid INTO v_jobid FROM cron.job WHERE jobname = 'send-due-date-reminders-daily';
  IF v_jobid IS NOT NULL THEN
    PERFORM cron.unschedule(v_jobid);
  END IF;

  PERFORM cron.schedule(
    'send-due-date-reminders-daily',
    '5 8 * * *',
    format($cron$
      SELECT net.http_post(
        url := 'https://skcxogeaerudoadluexz.supabase.co/functions/v1/send-due-date-reminders',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNrY3hvZ2VhZXJ1ZG9hZGx1ZXh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgyOTkyODcsImV4cCI6MjA4Mzg3NTI4N30._G14u4zLW4sTO0VIIgeNideez3vwBuxKAa_ef4rvImc',
          'x-cron-secret', %L
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 120000
      ) AS request_id;
    $cron$, v_secret)
  );
END $$;
