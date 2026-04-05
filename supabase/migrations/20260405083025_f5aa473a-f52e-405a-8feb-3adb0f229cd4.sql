
-- Fix admin_approve_payment to detect plan by amount
CREATE OR REPLACE FUNCTION public.admin_approve_payment(p_submission_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid;
  v_amount numeric;
  v_plan text;
  v_user_name text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT user_id, amount INTO v_user_id, v_amount
  FROM public.payment_submissions
  WHERE id = p_submission_id AND status = 'pending';

  IF NOT FOUND THEN
    RETURN json_build_object('error', 'Submission not found or already processed');
  END IF;

  v_plan := CASE
    WHEN v_amount = 1199 THEN 'aeterna'
    ELSE 'pro'
  END;

  UPDATE public.payment_submissions SET status = 'approved', updated_at = now() WHERE id = p_submission_id;

  UPDATE public.user_subscriptions
  SET plan = v_plan,
      daily_video_count = 0,
      daily_video_reset_at = now(),
      daily_image_count = 0,
      daily_image_reset_at = now(),
      message_count = 0,
      period_start = now(),
      period_end = now() + interval '1 month',
      updated_at = now()
  WHERE user_id = v_user_id;

  SELECT full_name INTO v_user_name FROM public.profiles WHERE user_id = v_user_id;

  RETURN json_build_object('success', true, 'user_id', v_user_id, 'plan', v_plan, 'user_name', COALESCE(v_user_name, 'Unknown'));
END;
$$;

-- Fix admin_approve_topup to detect credit amount from payment amount
CREATE OR REPLACE FUNCTION public.admin_approve_topup(p_submission_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid;
  v_amount numeric;
  v_credits integer;
  v_user_name text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT user_id, amount INTO v_user_id, v_amount
  FROM public.payment_submissions
  WHERE id = p_submission_id AND status = 'pending';

  IF NOT FOUND THEN
    RETURN json_build_object('error', 'Submission not found or already processed');
  END IF;

  v_credits := CASE
    WHEN v_amount = 149 THEN 2
    WHEN v_amount = 299 THEN 5
    ELSE 5
  END;

  UPDATE public.payment_submissions SET status = 'approved', updated_at = now() WHERE id = p_submission_id;

  UPDATE public.user_subscriptions
  SET video_credits = video_credits + v_credits, updated_at = now()
  WHERE user_id = v_user_id;

  SELECT full_name INTO v_user_name FROM public.profiles WHERE user_id = v_user_id;

  RETURN json_build_object('success', true, 'user_id', v_user_id, 'credits_added', v_credits, 'user_name', COALESCE(v_user_name, 'Unknown'));
END;
$$;

-- Update Aeterna daily limit to 20 (safety buffer, UI shows infinity)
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
  v_daily_limit integer;
BEGIN
  SELECT plan, daily_video_count, daily_video_reset_at, video_credits
  INTO v_plan, v_daily_count, v_reset_at, v_extra_credits
  FROM public.user_subscriptions
  WHERE user_id = p_user_id;

  IF NOT FOUND THEN
    RETURN json_build_object('allowed', false, 'reason', 'no_subscription', 'daily_count', 0, 'daily_limit', 0, 'extra_credits', 0);
  END IF;

  IF now() >= v_reset_at + interval '24 hours' THEN
    UPDATE public.user_subscriptions
    SET daily_video_count = 0, daily_video_reset_at = now()
    WHERE user_id = p_user_id;
    v_daily_count := 0;
    v_reset_at := now();
  END IF;

  v_daily_limit := CASE
    WHEN v_plan = 'aeterna' THEN 20
    WHEN v_plan = 'pro' THEN 2
    ELSE 0
  END;

  IF (v_plan = 'pro' OR v_plan = 'aeterna') AND v_daily_count < v_daily_limit THEN
    UPDATE public.user_subscriptions
    SET daily_video_count = daily_video_count + 1
    WHERE user_id = p_user_id;
    RETURN json_build_object('allowed', true, 'source', 'daily', 'daily_count', v_daily_count + 1, 'daily_limit', v_daily_limit, 'extra_credits', v_extra_credits, 'reset_at', v_reset_at + interval '24 hours');
  END IF;

  IF v_extra_credits > 0 THEN
    UPDATE public.user_subscriptions
    SET video_credits = video_credits - 1
    WHERE user_id = p_user_id;
    RETURN json_build_object('allowed', true, 'source', 'credits', 'daily_count', v_daily_count, 'daily_limit', v_daily_limit, 'extra_credits', v_extra_credits - 1, 'reset_at', v_reset_at + interval '24 hours');
  END IF;

  RETURN json_build_object('allowed', false, 'reason', 'no_credits', 'daily_count', v_daily_count, 'daily_limit', v_daily_limit, 'extra_credits', 0, 'reset_at', v_reset_at + interval '24 hours', 'plan', v_plan);
END;
$$;
