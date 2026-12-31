ALTER TABLE public.employees
DROP CONSTRAINT IF EXISTS employees_email_key;

CREATE UNIQUE INDEX IF NOT EXISTS employees_seed_email_key
ON public.employees (email)
WHERE demo_session_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS employees_demo_session_email_key
ON public.employees (demo_session_id, email)
WHERE demo_session_id IS NOT NULL;
