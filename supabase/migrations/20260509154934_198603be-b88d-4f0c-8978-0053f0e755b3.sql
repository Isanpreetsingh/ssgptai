
-- 1) Restrictive policies on user_roles: only admins can INSERT/UPDATE/DELETE
CREATE POLICY "Only admins can insert roles"
ON public.user_roles AS RESTRICTIVE
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can update roles"
ON public.user_roles AS RESTRICTIVE
FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can delete roles"
ON public.user_roles AS RESTRICTIVE
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- 2) Tighten user-creations bucket: drop public listing, allow owner-only listing.
-- Bucket remains public so direct URLs still work; only enumeration is blocked.
DROP POLICY IF EXISTS "Anyone can view creations" ON storage.objects;

CREATE POLICY "Owners can list their own creations"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'user-creations'
  AND (storage.foldername(name))[1] = (auth.uid())::text
);
