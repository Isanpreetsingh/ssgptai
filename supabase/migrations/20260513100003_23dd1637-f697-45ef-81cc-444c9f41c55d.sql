CREATE TABLE IF NOT EXISTS public.video_generation_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  prompt text NOT NULL,
  aspect_ratio text NOT NULL DEFAULT '16:9',
  trace_id text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  video_url text,
  error_message text,
  model_used text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  completed_at timestamptz,
  CONSTRAINT video_generation_jobs_status_check CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
  CONSTRAINT video_generation_jobs_aspect_ratio_check CHECK (aspect_ratio IN ('16:9', '9:16'))
);

ALTER TABLE public.video_generation_jobs ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_video_generation_jobs_user_created ON public.video_generation_jobs (user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_video_generation_jobs_trace_id ON public.video_generation_jobs (trace_id);

DROP POLICY IF EXISTS "Users can view their own video jobs" ON public.video_generation_jobs;
CREATE POLICY "Users can view their own video jobs"
ON public.video_generation_jobs
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create their own video jobs" ON public.video_generation_jobs;
CREATE POLICY "Users can create their own video jobs"
ON public.video_generation_jobs
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.update_video_generation_jobs_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_video_generation_jobs_updated_at ON public.video_generation_jobs;
CREATE TRIGGER update_video_generation_jobs_updated_at
BEFORE UPDATE ON public.video_generation_jobs
FOR EACH ROW
EXECUTE FUNCTION public.update_video_generation_jobs_updated_at();