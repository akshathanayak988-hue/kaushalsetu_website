-- Only the project owner (SQL editor / service role, where auth.uid() is NULL) can give or take away the admin role.
-- Before this, any admin could change any person's role. Admins keep their other powers (verify and deactivate normal users).
CREATE OR REPLACE FUNCTION public.protect_profile_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;            -- owner running SQL in the dashboard
  IF public.is_admin() THEN
    IF OLD.role = 'admin' OR NEW.role = 'admin' THEN         -- no admin can promote, demote or lock out another admin
      NEW.role := OLD.role;
      IF OLD.role = 'admin' THEN NEW.is_active := OLD.is_active; NEW.is_verified := OLD.is_verified; NEW.email := OLD.email; END IF;
    END IF;
    RETURN NEW;
  END IF;
  NEW.role := OLD.role; NEW.is_verified := OLD.is_verified; NEW.is_active := OLD.is_active; NEW.email := OLD.email;
  RETURN NEW;
END $$;
