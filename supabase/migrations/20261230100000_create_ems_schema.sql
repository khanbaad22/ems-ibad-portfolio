CREATE TABLE IF NOT EXISTS public.employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  department text NOT NULL,
  role text NOT NULL,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'onboarding', 'on_leave', 'inactive')),
  hire_date date NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS public.leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  leave_type text CHECK (leave_type IN ('annual', 'sick', 'casual')),
  start_date date NOT NULL,
  end_date date NOT NULL,
  reason text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_requests_dates_check CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_name text NOT NULL,
  action text NOT NULL,
  target_table text NOT NULL,
  details text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  employee_id uuid UNIQUE REFERENCES public.employees(id) ON DELETE SET NULL,
  role text NOT NULL DEFAULT 'employee'
    CHECK (role IN ('admin', 'employee')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.leave_requests
ADD COLUMN IF NOT EXISTS leave_type text;

ALTER TABLE public.leave_requests
DROP CONSTRAINT IF EXISTS leave_requests_leave_type_check;

UPDATE public.leave_requests
SET leave_type = CASE leave_type
  WHEN 'vacation' THEN 'annual'
  WHEN 'personal' THEN 'casual'
  ELSE leave_type
END
WHERE leave_type IN ('vacation', 'personal');

ALTER TABLE public.leave_requests
ADD CONSTRAINT leave_requests_leave_type_check
CHECK (leave_type IS NULL OR leave_type IN ('annual', 'sick', 'casual')) NOT VALID;

ALTER TABLE public.audit_logs
ADD COLUMN IF NOT EXISTS target_table text;

UPDATE public.audit_logs
SET target_table = 'unknown'
WHERE target_table IS NULL;

ALTER TABLE public.audit_logs
ALTER COLUMN target_table SET NOT NULL;

CREATE INDEX IF NOT EXISTS leave_requests_employee_id_idx
ON public.leave_requests (employee_id);

CREATE INDEX IF NOT EXISTS leave_requests_status_created_at_idx
ON public.leave_requests (status, created_at DESC);

CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx
ON public.audit_logs (created_at DESC);
