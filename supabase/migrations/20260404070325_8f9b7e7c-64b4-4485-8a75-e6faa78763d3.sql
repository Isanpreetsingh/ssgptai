
-- Create user_creations table for My Depot gallery
CREATE TABLE public.user_creations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('image', 'video')),
  url TEXT NOT NULL,
  prompt TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_creations ENABLE ROW LEVEL SECURITY;

-- Users can view their own creations
CREATE POLICY "Users can view their own creations"
  ON public.user_creations FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Users can insert their own creations
CREATE POLICY "Users can insert their own creations"
  ON public.user_creations FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own creations
CREATE POLICY "Users can delete their own creations"
  ON public.user_creations FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Create storage bucket for user creations
INSERT INTO storage.buckets (id, name, public) VALUES ('user-creations', 'user-creations', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for user-creations bucket
CREATE POLICY "Users can upload their own creations"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'user-creations' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Anyone can view creations"
  ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'user-creations');

CREATE POLICY "Users can delete their own creation files"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'user-creations' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Update check_video_limit for Aeterna tier (10/day)
CREATE OR REPLACE FUNCTION public.check_video_limit(p_user_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_plan text;
  v_daily_count integer;
  v_reset_at timestamptz;
  v_extra_credits integer;
  v_daily_limit integer;
BEGIN
  SELECT plan, daily_video_count, daily_video_reset_at, video_credits
  INTO v_plan, v_daily_count, v_reset_at, v_extra_credits
  FROM public.user_subscriptions
  WHERE user_id = p_user_id;

  IF NOT FOUND THEN
    RETURN json_build_object('allowed', false, 'reason', 'no_subscription', 'daily_count', 0, 'daily_limit', 0, 'extra_credits', 0);
  END IF;

  -- Reset daily count if 24h passed
  IF now() >= v_reset_at + interval '24 hours' THEN
    UPDATE public.user_subscriptions
    SET daily_video_count = 0, daily_video_reset_at = now()
    WHERE user_id = p_user_id;
    v_daily_count := 0;
    v_reset_at := now();
  END IF;

  -- Determine daily limit based on plan
  v_daily_limit := CASE
    WHEN v_plan = 'aeterna' THEN 10
    WHEN v_plan = 'pro' THEN 2
    ELSE 0
  END;

  -- Use daily credits if available
  IF (v_plan = 'pro' OR v_plan = 'aeterna') AND v_daily_count < v_daily_limit THEN
    UPDATE public.user_subscriptions
    SET daily_video_count = daily_video_count + 1
    WHERE user_id = p_user_id;
    RETURN json_build_object('allowed', true, 'source', 'daily', 'daily_count', v_daily_count + 1, 'daily_limit', v_daily_limit, 'extra_credits', v_extra_credits, 'reset_at', v_reset_at + interval '24 hours');
  END IF;

  -- Use extra purchased credits
  IF v_extra_credits > 0 THEN
    UPDATE public.user_subscriptions
    SET video_credits = video_credits - 1
    WHERE user_id = p_user_id;
    RETURN json_build_object('allowed', true, 'source', 'credits', 'daily_count', v_daily_count, 'daily_limit', v_daily_limit, 'extra_credits', v_extra_credits - 1, 'reset_at', v_reset_at + interval '24 hours');
  END IF;

  -- No credits available
  RETURN json_build_object('allowed', false, 'reason', 'no_credits', 'daily_count', v_daily_count, 'daily_limit', v_daily_limit, 'extra_credits', 0, 'reset_at', v_reset_at + interval '24 hours', 'plan', v_plan);
END;
$function$;

-- Update check_image_limit for free users (2 per day instead of 3)
CREATE OR REPLACE FUNCTION public.check_image_limit(p_user_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_plan text;
  v_count integer;
  v_reset_at timestamptz;
  v_limit integer;
BEGIN
  SELECT plan, daily_image_count, daily_image_reset_at
  INTO v_plan, v_count, v_reset_at
  FROM public.user_subscriptions
  WHERE user_id = p_user_id;

  IF NOT FOUND THEN
    INSERT INTO public.user_subscriptions (user_id, plan, message_count, daily_image_count, daily_image_reset_at, period_start, period_end)
    VALUES (p_user_id, 'free', 0, 0, now(), date_trunc('month', now()), date_trunc('month', now()) + interval '1 month');
    v_plan := 'free';
    v_count := 0;
    v_reset_at := now();
  END IF;

  -- Pro and Aeterna users have unlimited
  IF v_plan = 'pro' OR v_plan = 'aeterna' THEN
    UPDATE public.user_subscriptions
    SET daily_image_count = daily_image_count + 1
    WHERE user_id = p_user_id;
    RETURN json_build_object('allowed', true, 'count', v_count + 1, 'limit', -1, 'plan', v_plan);
  END IF;

  -- Reset if 24h passed
  IF now() >= v_reset_at + interval '24 hours' THEN
    UPDATE public.user_subscriptions
    SET daily_image_count = 0, daily_image_reset_at = now()
    WHERE user_id = p_user_id;
    v_count := 0;
  END IF;

  v_limit := 2;

  IF v_count >= v_limit THEN
    RETURN json_build_object('allowed', false, 'count', v_count, 'limit', v_limit, 'plan', v_plan, 'reset_at', v_reset_at + interval '24 hours');
  END IF;

  UPDATE public.user_subscriptions
  SET daily_image_count = daily_image_count + 1
  WHERE user_id = p_user_id;

  RETURN json_build_object('allowed', true, 'count', v_count + 1, 'limit', v_limit, 'plan', v_plan);
END;
$function$;
