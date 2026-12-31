-- Government schemes are public to read but only admins may change them
DROP POLICY IF EXISTS "schemes_insert_authenticated" ON schemes;
DROP POLICY IF EXISTS "schemes_update_authenticated" ON schemes;
DROP POLICY IF EXISTS "schemes_delete_authenticated" ON schemes;
CREATE POLICY "schemes_admin_write" ON schemes FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
