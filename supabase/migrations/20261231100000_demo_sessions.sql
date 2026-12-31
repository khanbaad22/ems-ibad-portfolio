ALTER TABLE public.employees
ADD COLUMN IF NOT EXISTS demo_session_id text;

ALTER TABLE public.leave_requests
ADD COLUMN IF NOT EXISTS demo_session_id text;

ALTER TABLE public.audit_logs
ADD COLUMN IF NOT EXISTS demo_session_id text;

ALTER TABLE public.employees
DROP CONSTRAINT IF EXISTS employees_email_key;

CREATE UNIQUE INDEX IF NOT EXISTS employees_seed_email_key
ON public.employees (email)
WHERE demo_session_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS employees_demo_session_email_key
ON public.employees (demo_session_id, email)
WHERE demo_session_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS employees_demo_session_id_idx
ON public.employees (demo_session_id);

CREATE INDEX IF NOT EXISTS leave_requests_demo_session_id_idx
ON public.leave_requests (demo_session_id);

CREATE INDEX IF NOT EXISTS audit_logs_demo_session_id_idx
ON public.audit_logs (demo_session_id);
