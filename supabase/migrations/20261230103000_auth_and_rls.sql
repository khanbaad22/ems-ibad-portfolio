ALTER TABLE public.audit_logs
ADD COLUMN IF NOT EXISTS target_id uuid;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT profile.role
  FROM public.profiles AS profile
  WHERE profile.user_id = (SELECT auth.uid())
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.current_employee_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT profile.employee_id
  FROM public.profiles AS profile
  WHERE profile.user_id = (SELECT auth.uid())
  LIMIT 1
$$;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_employee_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_employee_id() TO authenticated;

CREATE OR REPLACE FUNCTION public.create_employee_profile_for_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, employee_id, role)
  VALUES (
    NEW.id,
    (
      SELECT employee.id
      FROM public.employees AS employee
      WHERE lower(employee.email) = lower(NEW.email)
      LIMIT 1
    ),
    'employee'
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.create_employee_profile_for_auth_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_employee_profile_for_auth_user() FROM anon, authenticated;

DROP TRIGGER IF EXISTS ems_create_profile_after_auth_signup ON auth.users;
CREATE TRIGGER ems_create_profile_after_auth_signup
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.create_employee_profile_for_auth_user();

INSERT INTO public.profiles (user_id, employee_id, role)
SELECT
  auth_user.id,
  employee.id,
  'employee'
FROM auth.users AS auth_user
LEFT JOIN public.employees AS employee
  ON lower(employee.email) = lower(auth_user.email)
ON CONFLICT (user_id) DO NOTHING;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.profiles, public.employees, public.leave_requests, public.audit_logs FROM anon;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.employees TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.leave_requests TO authenticated;
GRANT SELECT, INSERT ON TABLE public.audit_logs TO authenticated;

DROP POLICY IF EXISTS profiles_read_self_or_admin ON public.profiles;
CREATE POLICY profiles_read_self_or_admin
ON public.profiles FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR (SELECT public.current_user_role()) = 'admin'
);

DROP POLICY IF EXISTS employees_admin_all ON public.employees;
CREATE POLICY employees_admin_all
ON public.employees FOR ALL TO authenticated
USING ((SELECT public.current_user_role()) = 'admin')
WITH CHECK ((SELECT public.current_user_role()) = 'admin');

DROP POLICY IF EXISTS employees_read_self ON public.employees;
CREATE POLICY employees_read_self
ON public.employees FOR SELECT TO authenticated
USING (
  (SELECT public.current_user_role()) = 'employee'
  AND id = (SELECT public.current_employee_id())
);

DROP POLICY IF EXISTS leave_requests_admin_all ON public.leave_requests;
CREATE POLICY leave_requests_admin_all
ON public.leave_requests FOR ALL TO authenticated
USING ((SELECT public.current_user_role()) = 'admin')
WITH CHECK ((SELECT public.current_user_role()) = 'admin');

DROP POLICY IF EXISTS leave_requests_employee_read_self ON public.leave_requests;
CREATE POLICY leave_requests_employee_read_self
ON public.leave_requests FOR SELECT TO authenticated
USING (
  (SELECT public.current_user_role()) = 'employee'
  AND employee_id = (SELECT public.current_employee_id())
);

DROP POLICY IF EXISTS leave_requests_employee_create_self ON public.leave_requests;
CREATE POLICY leave_requests_employee_create_self
ON public.leave_requests FOR INSERT TO authenticated
WITH CHECK (
  (SELECT public.current_user_role()) = 'employee'
  AND employee_id = (SELECT public.current_employee_id())
  AND status = 'pending'
);

DROP POLICY IF EXISTS audit_logs_admin_read ON public.audit_logs;
CREATE POLICY audit_logs_admin_read
ON public.audit_logs FOR SELECT TO authenticated
USING ((SELECT public.current_user_role()) = 'admin');

DROP POLICY IF EXISTS audit_logs_admin_insert ON public.audit_logs;
CREATE POLICY audit_logs_admin_insert
ON public.audit_logs FOR INSERT TO authenticated
WITH CHECK ((SELECT public.current_user_role()) = 'admin');

DROP POLICY IF EXISTS audit_logs_employee_leave_insert ON public.audit_logs;
CREATE POLICY audit_logs_employee_leave_insert
ON public.audit_logs FOR INSERT TO authenticated
WITH CHECK (
  (SELECT public.current_user_role()) = 'employee'
  AND target_table = 'leave_requests'
  AND action = 'REQUESTED_LEAVE'
  AND target_id IS NOT NULL
  AND actor_name = (
    SELECT employee.full_name
    FROM public.employees AS employee
    WHERE employee.id = (SELECT public.current_employee_id())
  )
  AND EXISTS (
    SELECT 1
    FROM public.leave_requests AS request
    WHERE request.id = target_id
      AND request.employee_id = (SELECT public.current_employee_id())
      AND request.status = 'pending'
  )
);
