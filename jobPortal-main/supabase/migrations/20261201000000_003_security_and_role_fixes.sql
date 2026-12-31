-- Save chosen role on signup (never allow admin from client metadata)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r text := COALESCE(NEW.raw_user_meta_data->>'role','candidate');
BEGIN
  IF r NOT IN ('candidate','company','trainer') THEN r := 'candidate'; END IF;
  INSERT INTO public.profiles (id, name, email, phone, role)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1)),
          NEW.email, NEW.raw_user_meta_data->>'phone', r);
  RETURN NEW;
END $$;

-- Block users from changing their own role / verification
CREATE OR REPLACE FUNCTION public.protect_profile_role() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NEW.role IS DISTINCT FROM OLD.role
     AND NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role='admin') THEN
    NEW.role := OLD.role;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_profile_role ON profiles;
CREATE TRIGGER trg_protect_profile_role BEFORE UPDATE ON profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_profile_role();

-- Restrict skills/courses writes to admin (courses also trainer)
DROP POLICY IF EXISTS "skills_insert_authenticated" ON skills;
DROP POLICY IF EXISTS "skills_update_authenticated" ON skills;
DROP POLICY IF EXISTS "skills_delete_authenticated" ON skills;
CREATE POLICY "skills_admin_write" ON skills FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM profiles WHERE id=auth.uid() AND role='admin'))
WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id=auth.uid() AND role='admin'));

DROP POLICY IF EXISTS "courses_insert_authenticated" ON courses;
DROP POLICY IF EXISTS "courses_update_authenticated" ON courses;
DROP POLICY IF EXISTS "courses_delete_authenticated" ON courses;
CREATE POLICY "courses_staff_write" ON courses FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM profiles WHERE id=auth.uid() AND role IN ('trainer','admin')))
WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id=auth.uid() AND role IN ('trainer','admin')));

-- Server-side admin access (the UI route guard alone is not security)
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin');
$$;

DROP POLICY IF EXISTS "profiles_admin_update" ON profiles;
CREATE POLICY "profiles_admin_update" ON profiles FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "companies_admin_all" ON companies;
CREATE POLICY "companies_admin_all" ON companies FOR ALL TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "jobs_admin_select" ON jobs;
CREATE POLICY "jobs_admin_select" ON jobs FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "applications_admin_select" ON applications;
CREATE POLICY "applications_admin_select" ON applications FOR SELECT TO authenticated USING (public.is_admin());
