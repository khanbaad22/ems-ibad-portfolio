WITH seed_employees (id, full_name, email, department, role, status, hire_date) AS (
  VALUES
    ('a0000000-0000-4000-8000-000000000001'::uuid, 'Ayesha Khan', 'ayesha.khan@example.com', 'Operations', 'Team Lead', 'active', '2023-03-15'::date),
    ('a0000000-0000-4000-8000-000000000002'::uuid, 'Bilal Ahmed', 'bilal.ahmed@example.com', 'Engineering', 'Frontend Developer', 'active', '2024-01-10'::date),
    ('a0000000-0000-4000-8000-000000000003'::uuid, 'Sana Tariq', 'sana.tariq@example.com', 'Operations', 'Operations Coordinator', 'active', '2024-05-01'::date)
)
INSERT INTO public.employees (id, full_name, email, department, role, status, hire_date)
SELECT id, full_name, email, department, role, status, hire_date
FROM seed_employees seed
WHERE NOT EXISTS (
  SELECT 1
  FROM public.employees existing
  WHERE existing.id = seed.id OR existing.email = seed.email
);

WITH seed_requests (
  id, employee_email, leave_type, start_date, end_date, reason, status
) AS (
  VALUES
    ('b0000000-0000-4000-8000-000000000001'::uuid, 'sana.tariq@example.com', 'annual', '2027-01-05'::date, '2027-01-07'::date, 'Family time', 'pending'),
    ('b0000000-0000-4000-8000-000000000002'::uuid, 'bilal.ahmed@example.com', 'sick', '2027-01-12'::date, '2027-01-13'::date, 'Flu recovery', 'pending')
)
INSERT INTO public.leave_requests (
  id, employee_id, leave_type, start_date, end_date, reason, status
)
SELECT seed.id, employee.id, seed.leave_type, seed.start_date, seed.end_date, seed.reason, seed.status
FROM seed_requests seed
JOIN public.employees employee ON employee.email = seed.employee_email
WHERE NOT EXISTS (
  SELECT 1
  FROM public.leave_requests existing
  WHERE existing.id = seed.id
     OR (
       existing.employee_id = employee.id
       AND existing.start_date = seed.start_date
       AND existing.end_date = seed.end_date
       AND existing.leave_type IS NOT DISTINCT FROM seed.leave_type
       AND existing.reason IS NOT DISTINCT FROM seed.reason
     )
);

WITH seed_audit_logs (id, actor_name, action, target_table, details) AS (
  VALUES
    ('c0000000-0000-4000-8000-000000000001'::uuid, 'Admin', 'ADDED_EMPLOYEE', 'employees', 'Seeded the demo employee directory'),
    ('c0000000-0000-4000-8000-000000000002'::uuid, 'Admin', 'REQUESTED_LEAVE', 'leave_requests', 'Seeded demo leave requests')
)
INSERT INTO public.audit_logs (id, actor_name, action, target_table, details)
SELECT seed.id, seed.actor_name, seed.action, seed.target_table, seed.details
FROM seed_audit_logs seed
WHERE NOT EXISTS (
  SELECT 1 FROM public.audit_logs existing
  WHERE existing.id = seed.id
     OR (
       existing.actor_name = seed.actor_name
       AND existing.action = seed.action
       AND existing.target_table = seed.target_table
       AND existing.details = seed.details
     )
);

WITH seed_performance_reviews (id, employee_email, review_date, rating, summary) AS (
  VALUES
    ('d0000000-0000-4000-8000-000000000001'::uuid, 'ayesha.khan@example.com', '2024-12-15'::date, 4.2, 'Strong team coordination and reliable delivery.'),
    ('d0000000-0000-4000-8000-000000000002'::uuid, 'ayesha.khan@example.com', '2025-12-15'::date, 4.7, 'Exceeded goals while mentoring the operations team.'),
    ('d0000000-0000-4000-8000-000000000003'::uuid, 'bilal.ahmed@example.com', '2024-12-20'::date, 4.1, 'Delivered solid frontend work and collaborated well.'),
    ('d0000000-0000-4000-8000-000000000004'::uuid, 'bilal.ahmed@example.com', '2025-12-20'::date, 4.5, 'Improved accessibility and consistently met project goals.'),
    ('d0000000-0000-4000-8000-000000000005'::uuid, 'sana.tariq@example.com', '2024-12-20'::date, 4.4, 'Handled scheduling accurately and supported the team.'),
    ('d0000000-0000-4000-8000-000000000006'::uuid, 'sana.tariq@example.com', '2025-12-20'::date, 4.6, 'Improved request turnaround and maintained clear communication.')
)
INSERT INTO public.performance_reviews (id, employee_id, review_date, rating, summary)
SELECT seed.id, employee.id, seed.review_date, seed.rating, seed.summary
FROM seed_performance_reviews seed
JOIN public.employees employee ON lower(employee.email) = lower(seed.employee_email)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.performance_reviews existing
  WHERE existing.id = seed.id
     OR (
       existing.employee_id = employee.id
       AND existing.review_date = seed.review_date
     )
);

WITH seed_compensation_history (
  id, employee_email, effective_date, annual_salary, notes
) AS (
  VALUES
    ('e0000000-0000-4000-8000-000000000001'::uuid, 'ayesha.khan@example.com', '2023-03-15'::date, 72000.00, 'Fictional demo annual salary.'),
    ('e0000000-0000-4000-8000-000000000002'::uuid, 'ayesha.khan@example.com', '2025-03-15'::date, 78000.00, 'Fictional demo annual salary adjustment.'),
    ('e0000000-0000-4000-8000-000000000003'::uuid, 'bilal.ahmed@example.com', '2024-01-10'::date, 68000.00, 'Fictional demo annual salary.'),
    ('e0000000-0000-4000-8000-000000000004'::uuid, 'bilal.ahmed@example.com', '2025-01-10'::date, 72000.00, 'Fictional demo annual salary adjustment.'),
    ('e0000000-0000-4000-8000-000000000005'::uuid, 'sana.tariq@example.com', '2024-05-01'::date, 54000.00, 'Fictional demo annual salary.'),
    ('e0000000-0000-4000-8000-000000000006'::uuid, 'sana.tariq@example.com', '2025-05-01'::date, 57000.00, 'Fictional demo annual salary adjustment.')
)
INSERT INTO public.compensation_history (
  id, employee_id, effective_date, annual_salary, notes
)
SELECT seed.id, employee.id, seed.effective_date, seed.annual_salary, seed.notes
FROM seed_compensation_history seed
JOIN public.employees employee ON lower(employee.email) = lower(seed.employee_email)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.compensation_history existing
  WHERE existing.id = seed.id
     OR (
       existing.employee_id = employee.id
       AND existing.effective_date = seed.effective_date
     )
);

WITH employees_missing_reviews AS (
  SELECT
    employee.id,
    employee.hire_date,
    row_number() OVER (ORDER BY employee.id) AS sequence
  FROM public.employees employee
  WHERE employee.hire_date <= CURRENT_DATE
    AND NOT EXISTS (
      SELECT 1
      FROM public.performance_reviews review
      WHERE review.employee_id = employee.id
    )
)
INSERT INTO public.performance_reviews (employee_id, review_date, rating, summary)
SELECT
  employee.id,
  GREATEST(employee.hire_date, CURRENT_DATE - INTERVAL '1 year')::date,
  round((3.5 + (employee.sequence % 15) * 0.1)::numeric, 1),
  CASE employee.sequence % 3
    WHEN 0 THEN 'Consistently met role expectations and collaborated effectively.'
    WHEN 1 THEN 'Delivered high-quality work and made steady progress toward objectives.'
    ELSE 'Demonstrated reliable execution and clear communication.'
  END
FROM employees_missing_reviews employee
WHERE NOT EXISTS (
  SELECT 1
  FROM public.performance_reviews review
  WHERE review.employee_id = employee.id
);

WITH employees_missing_compensation AS (
  SELECT
    employee.id,
    employee.hire_date,
    50000 + ((row_number() OVER (ORDER BY employee.id) - 1) % 10) * 5000 AS base_salary
  FROM public.employees employee
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.compensation_history history
    WHERE history.employee_id = employee.id
  )
),
fictional_salary_history AS (
  SELECT
    employee.id AS employee_id,
    employee.hire_date AS effective_date,
    employee.base_salary AS annual_salary,
    'Fictional demo annual compensation record.'::text AS notes
  FROM employees_missing_compensation employee
  UNION ALL
  SELECT
    employee.id,
    (employee.hire_date + INTERVAL '1 year')::date,
    round(employee.base_salary * 1.05, 2),
    'Fictional demo annual compensation adjustment.'
  FROM employees_missing_compensation employee
  WHERE employee.hire_date + INTERVAL '1 year' <= CURRENT_DATE
)
INSERT INTO public.compensation_history (
  employee_id, effective_date, annual_salary, currency, notes
)
SELECT
  history.employee_id,
  history.effective_date,
  history.annual_salary,
  'USD',
  history.notes
FROM fictional_salary_history history
WHERE NOT EXISTS (
  SELECT 1
  FROM public.compensation_history existing
  WHERE existing.employee_id = history.employee_id
    AND existing.effective_date = history.effective_date
);
