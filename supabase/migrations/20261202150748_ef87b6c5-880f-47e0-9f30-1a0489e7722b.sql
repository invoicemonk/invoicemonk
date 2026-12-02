DROP POLICY IF EXISTS "Authenticated users can create businesses" ON public.businesses;
CREATE POLICY "Authenticated users can create businesses"
ON public.businesses
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() IS NOT NULL
  AND auth.uid() = created_by
  AND (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.has_selected_plan = true
    )
    OR EXISTS (
      SELECT 1
      FROM public.subscriptions s
      WHERE s.user_id = auth.uid()
        AND s.status = 'active'
        AND s.tier::text IN ('starter_paid', 'professional', 'business')
    )
    OR EXISTS (
      SELECT 1
      FROM public.business_members bm
      JOIN public.subscriptions s ON s.business_id = bm.business_id
      WHERE bm.user_id = auth.uid()
        AND bm.accepted_at IS NOT NULL
        AND s.status = 'active'
        AND s.tier::text IN ('starter_paid', 'professional', 'business')
    )
  )
);