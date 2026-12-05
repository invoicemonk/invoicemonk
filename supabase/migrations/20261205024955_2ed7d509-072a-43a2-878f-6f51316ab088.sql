-- Restrict platform-wide compliance settings to platform administrators.
DROP POLICY IF EXISTS "Authenticated users can view compliance policy" ON public.compliance_system_policy;
DROP POLICY IF EXISTS "Platform admins can manage compliance policy" ON public.compliance_system_policy;
CREATE POLICY "Platform admins can manage compliance policy"
ON public.compliance_system_policy
FOR ALL TO authenticated
USING ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role))
WITH CHECK ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));

DROP POLICY IF EXISTS "Authenticated users can view compliance rules" ON public.compliance_validation_rules;
DROP POLICY IF EXISTS "Platform admins can manage compliance rules" ON public.compliance_validation_rules;
CREATE POLICY "Platform admins can manage compliance rules"
ON public.compliance_validation_rules
FOR ALL TO authenticated
USING ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role))
WITH CHECK ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));

-- Keep pricing available to the signed-in plan and billing screens, but only expose default rows.
DROP POLICY IF EXISTS "Authenticated users can view pricing regions" ON public.pricing_regions;
CREATE POLICY "Signed-in users can view default pricing"
ON public.pricing_regions
FOR SELECT TO authenticated
USING ((SELECT auth.uid()) IS NOT NULL AND is_default IS TRUE);

-- Tax mappings are shared reference data, but only for a jurisdiction relevant to an accepted business membership.
DROP POLICY IF EXISTS "Anyone authenticated can read tax report mappings" ON public.tax_report_mappings;
DROP POLICY IF EXISTS "Platform admins can manage tax report mappings" ON public.tax_report_mappings;
CREATE POLICY "Business members can read relevant tax report mappings"
ON public.tax_report_mappings
FOR SELECT TO authenticated
USING (
  (SELECT auth.uid()) IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM public.businesses b
    WHERE public.is_business_member((SELECT auth.uid()), b.id)
      AND (
        tax_report_mappings.jurisdiction = 'XX'
        OR UPPER(b.jurisdiction) = tax_report_mappings.jurisdiction
        OR (tax_report_mappings.jurisdiction = 'GB' AND UPPER(b.jurisdiction) = 'UK')
        OR (
          tax_report_mappings.jurisdiction = 'EU'
          AND UPPER(b.jurisdiction) = ANY(ARRAY[
            'AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT',
            'LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE'
          ]::text[])
        )
      )
  )
);
CREATE POLICY "Platform admins can manage tax report mappings"
ON public.tax_report_mappings
FOR ALL TO authenticated
USING ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role))
WITH CHECK ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));

-- Keep active invoice tax schemas readable only for jurisdictions of accepted business memberships.
DROP POLICY IF EXISTS "Authenticated users can view tax schemas" ON public.tax_schemas;
DROP POLICY IF EXISTS "Platform admins can manage tax schemas" ON public.tax_schemas;
CREATE POLICY "Business members can read jurisdiction tax schemas"
ON public.tax_schemas
FOR SELECT TO authenticated
USING (
  (SELECT auth.uid()) IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM public.businesses b
    WHERE UPPER(b.jurisdiction) = UPPER(tax_schemas.jurisdiction)
      AND public.is_business_member((SELECT auth.uid()), b.id)
  )
);
CREATE POLICY "Platform admins can manage tax schemas"
ON public.tax_schemas
FOR ALL TO authenticated
USING ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role))
WITH CHECK ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));

-- Retention guidance is available to accepted business members for their business jurisdictions.
DROP POLICY IF EXISTS "Authenticated users can view retention policies" ON public.retention_policies;
DROP POLICY IF EXISTS "Platform admins can manage retention policies" ON public.retention_policies;
CREATE POLICY "Business members can read relevant retention policies"
ON public.retention_policies
FOR SELECT TO authenticated
USING (
  (SELECT auth.uid()) IS NOT NULL
  AND (
    jurisdiction = 'NG'
    OR EXISTS (
      SELECT 1
      FROM public.businesses b
      WHERE UPPER(b.jurisdiction) = UPPER(retention_policies.jurisdiction)
        AND public.is_business_member((SELECT auth.uid()), b.id)
    )
  )
);
CREATE POLICY "Platform admins can manage retention policies"
ON public.retention_policies
FOR ALL TO authenticated
USING ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role))
WITH CHECK ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));

-- Internal lifecycle and disposable-domain rules are server/admin settings, not user-facing records.
DROP POLICY IF EXISTS "Authenticated read activation rules" ON public.product_activation_rules;
DROP POLICY IF EXISTS "Admins manage activation rules" ON public.product_activation_rules;
CREATE POLICY "Admins manage activation rules"
ON public.product_activation_rules
FOR ALL TO authenticated
USING ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role))
WITH CHECK ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));

DROP POLICY IF EXISTS "Authenticated users can read disposable domains" ON public.disposable_email_domains;
DROP POLICY IF EXISTS "Platform admins can manage disposable domains" ON public.disposable_email_domains;
CREATE POLICY "Platform admins can manage disposable domains"
ON public.disposable_email_domains
FOR ALL TO authenticated
USING ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role))
WITH CHECK ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));

-- Prevent anonymous and unrestricted event injection; retain only known signed-in event submissions.
DROP POLICY IF EXISTS "Anyone can log conversion events" ON public.conversion_events;
REVOKE INSERT ON public.conversion_events FROM PUBLIC, anon, authenticated;
GRANT INSERT ON public.conversion_events TO authenticated, service_role;
CREATE POLICY "Signed-in users can log valid conversion events"
ON public.conversion_events
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT auth.uid()) IS NOT NULL
  AND event_type IN ('impression', 'form_view', 'sticky_dismiss', 'click', 'form_submit', 'exit_intent_submit', 'sticky_click')
  AND (placement IS NULL OR length(placement) <= 256)
  AND (pillar_id IS NULL OR length(pillar_id) <= 256)
  AND (slug IS NULL OR length(slug) <= 256)
  AND (magnet IS NULL OR length(magnet) <= 256)
  AND (cta_variant IS NULL OR length(cta_variant) <= 256)
  AND (session_id IS NULL OR length(session_id) <= 128)
  AND (page_url IS NULL OR length(page_url) <= 2048)
  AND (extra IS NULL OR (jsonb_typeof(extra) = 'object' AND pg_column_size(extra) <= 8192))
);