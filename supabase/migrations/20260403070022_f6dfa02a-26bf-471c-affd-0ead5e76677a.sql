
-- Add video credit columns to user_subscriptions
ALTER TABLE public.user_subscriptions
  ADD COLUMN IF NOT EXISTS video_credits integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS daily_video_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS daily_video_reset_at timestamptz NOT NULL DEFAULT now();

-- Function to check video generation limit
CREATE OR REPLACE FUNCTION public.check_video_limit(p_user_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_plan text;
  v_daily_count integer;
  v_reset_at timestamptz;
  v_extra_credits integer;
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

  -- Pro users: 2 free videos per 24h
  IF v_plan = 'pro' AND v_daily_count < 2 THEN
    UPDATE public.user_subscriptions
    SET daily_video_count = daily_video_count + 1
    WHERE user_id = p_user_id;
    RETURN json_build_object('allowed', true, 'source', 'daily', 'daily_count', v_daily_count + 1, 'daily_limit', 2, 'extra_credits', v_extra_credits, 'reset_at', v_reset_at + interval '24 hours');
  END IF;

  -- Use extra purchased credits
  IF v_extra_credits > 0 THEN
    UPDATE public.user_subscriptions
    SET video_credits = video_credits - 1
    WHERE user_id = p_user_id;
    RETURN json_build_object('allowed', true, 'source', 'credits', 'daily_count', v_daily_count, 'daily_limit', CASE WHEN v_plan = 'pro' THEN 2 ELSE 0 END, 'extra_credits', v_extra_credits - 1, 'reset_at', v_reset_at + interval '24 hours');
  END IF;

  -- No credits available
  RETURN json_build_object('allowed', false, 'reason', 'no_credits', 'daily_count', v_daily_count, 'daily_limit', CASE WHEN v_plan = 'pro' THEN 2 ELSE 0 END, 'extra_credits', 0, 'reset_at', v_reset_at + interval '24 hours', 'plan', v_plan);
END;
$$;

-- Admin function to approve top-up and add 5 credits
CREATE OR REPLACE FUNCTION public.admin_approve_topup(p_submission_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT user_id INTO v_user_id
  FROM public.payment_submissions
  WHERE id = p_submission_id AND status = 'pending';

  IF NOT FOUND THEN
    RETURN json_build_object('error', 'Submission not found or already processed');
  END IF;

  UPDATE public.payment_submissions SET status = 'approved', updated_at = now() WHERE id = p_submission_id;

  UPDATE public.user_subscriptions
  SET video_credits = video_credits + 5, updated_at = now()
  WHERE user_id = v_user_id;

  RETURN json_build_object('success', true, 'user_id', v_user_id, 'credits_added', 5);
END;
$$;
