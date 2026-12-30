DO $$
BEGIN
  IF to_regclass('public.leave_requests') IS NOT NULL THEN
    ALTER TABLE public.leave_requests
    ADD COLUMN IF NOT EXISTS leave_type text;
  END IF;
END;
$$;
