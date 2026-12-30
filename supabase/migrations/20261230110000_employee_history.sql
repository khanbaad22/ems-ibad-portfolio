CREATE TABLE IF NOT EXISTS public.performance_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  review_date date NOT NULL,
  rating numeric(2, 1) NOT NULL CHECK (rating >= 1 AND rating <= 5),
  summary text NOT NULL CHECK (length(btrim(summary)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.compensation_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  effective_date date NOT NULL,
  annual_salary numeric(12, 2) NOT NULL CHECK (annual_salary >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency ~ '^[A-Z]{3}$'),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS performance_reviews_employee_date_idx
ON public.performance_reviews (employee_id, review_date DESC);

CREATE INDEX IF NOT EXISTS compensation_history_employee_date_idx
ON public.compensation_history (employee_id, effective_date DESC);

ALTER TABLE public.performance_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.compensation_history ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.performance_reviews, public.compensation_history FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.performance_reviews, public.compensation_history
TO authenticated;

DROP POLICY IF EXISTS performance_reviews_admin_all ON public.performance_reviews;
CREATE POLICY performance_reviews_admin_all
ON public.performance_reviews FOR ALL TO authenticated
USING ((SELECT public.current_user_role()) = 'admin')
WITH CHECK ((SELECT public.current_user_role()) = 'admin');

DROP POLICY IF EXISTS compensation_history_admin_all ON public.compensation_history;
CREATE POLICY compensation_history_admin_all
ON public.compensation_history FOR ALL TO authenticated
USING ((SELECT public.current_user_role()) = 'admin')
WITH CHECK ((SELECT public.current_user_role()) = 'admin');
