UPDATE public.profiles AS profile
SET employee_id = employee.id
FROM auth.users AS auth_user
JOIN public.employees AS employee
  ON lower(employee.email) = lower(auth_user.email)
WHERE profile.user_id = auth_user.id
  AND profile.role = 'employee'
  AND profile.employee_id IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.profiles AS existing
    WHERE existing.employee_id = employee.id
      AND existing.user_id <> profile.user_id
  );

DROP POLICY IF EXISTS performance_reviews_employee_read_self
ON public.performance_reviews;
CREATE POLICY performance_reviews_employee_read_self
ON public.performance_reviews FOR SELECT TO authenticated
USING (
  (SELECT public.current_user_role()) = 'employee'
  AND employee_id = (SELECT public.current_employee_id())
);

DROP POLICY IF EXISTS compensation_history_employee_read_self
ON public.compensation_history;
CREATE POLICY compensation_history_employee_read_self
ON public.compensation_history FOR SELECT TO authenticated
USING (
  (SELECT public.current_user_role()) = 'employee'
  AND employee_id = (SELECT public.current_employee_id())
);

DROP POLICY IF EXISTS audit_logs_employee_read_own_leave
ON public.audit_logs;
CREATE POLICY audit_logs_employee_read_own_leave
ON public.audit_logs FOR SELECT TO authenticated
USING (
  (SELECT public.current_user_role()) = 'employee'
  AND target_table = 'leave_requests'
  AND EXISTS (
    SELECT 1
    FROM public.leave_requests AS request
    WHERE request.id = audit_logs.target_id
      AND request.employee_id = (SELECT public.current_employee_id())
  )
);
