-- Merge admin visibility into the scoped SELECT policy and separate admin writes to avoid permissive-policy overlap.

-- Tax report mappings
DROP POLICY IF EXISTS "Business members can read relevant tax report mappings" ON public.tax_report_mappings;
DROP POLICY IF EXISTS "Platform admins can manage tax report mappings" ON public.tax_report_mappings;
CREATE POLICY "Business members and admins can read tax report mappings"
ON public.tax_report_mappings
FOR SELECT TO authenticated
USING (
  (SELECT auth.uid()) IS NOT NULL
  AND (
    public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role)
    OR EXISTS (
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
  )
);
CREATE POLICY "Platform admins can insert tax report mappings"
ON public.tax_report_mappings
FOR INSERT TO authenticated
WITH CHECK ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));
CREATE POLICY "Platform admins can update tax report mappings"
ON public.tax_report_mappings
FOR UPDATE TO authenticated
USING ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role))
WITH CHECK ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));
CREATE POLICY "Platform admins can delete tax report mappings"
ON public.tax_report_mappings
FOR DELETE TO authenticated
USING ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));

-- Tax schemas
DROP POLICY IF EXISTS "Business members can read jurisdiction tax schemas" ON public.tax_schemas;
DROP POLICY IF EXISTS "Platform admins can manage tax schemas" ON public.tax_schemas;
CREATE POLICY "Business members and admins can read jurisdiction tax schemas"
ON public.tax_schemas
FOR SELECT TO authenticated
USING (
  (SELECT auth.uid()) IS NOT NULL
  AND (
    public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role)
    OR EXISTS (
      SELECT 1
      FROM public.businesses b
      WHERE UPPER(b.jurisdiction) = UPPER(tax_schemas.jurisdiction)
        AND public.is_business_member((SELECT auth.uid()), b.id)
    )
  )
);
CREATE POLICY "Platform admins can insert tax schemas"
ON public.tax_schemas
FOR INSERT TO authenticated
WITH CHECK ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));
CREATE POLICY "Platform admins can update tax schemas"
ON public.tax_schemas
FOR UPDATE TO authenticated
USING ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role))
WITH CHECK ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));
CREATE POLICY "Platform admins can delete tax schemas"
ON public.tax_schemas
FOR DELETE TO authenticated
USING ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));

-- Retention policies
DROP POLICY IF EXISTS "Business members can read relevant retention policies" ON public.retention_policies;
DROP POLICY IF EXISTS "Platform admins can manage retention policies" ON public.retention_policies;
CREATE POLICY "Business members and admins can read retention policies"
ON public.retention_policies
FOR SELECT TO authenticated
USING (
  (SELECT auth.uid()) IS NOT NULL
  AND (
    public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role)
    OR jurisdiction = 'NG'
    OR EXISTS (
      SELECT 1
      FROM public.businesses b
      WHERE UPPER(b.jurisdiction) = UPPER(retention_policies.jurisdiction)
        AND public.is_business_member((SELECT auth.uid()), b.id)
    )
  )
);
CREATE POLICY "Platform admins can insert retention policies"
ON public.retention_policies
FOR INSERT TO authenticated
WITH CHECK ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));
CREATE POLICY "Platform admins can update retention policies"
ON public.retention_policies
FOR UPDATE TO authenticated
USING ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role))
WITH CHECK ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));
CREATE POLICY "Platform admins can delete retention policies"
ON public.retention_policies
FOR DELETE TO authenticated
USING ((SELECT auth.uid()) IS NOT NULL AND public.has_role((SELECT auth.uid()), 'platform_admin'::public.app_role));