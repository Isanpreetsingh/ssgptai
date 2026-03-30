
-- Create payment_submissions table
CREATE TABLE public.payment_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  screenshot_url text,
  transaction_id text NOT NULL,
  amount numeric NOT NULL DEFAULT 599,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_submissions ENABLE ROW LEVEL SECURITY;

-- Users can view their own submissions
CREATE POLICY "Users can view their own submissions"
ON public.payment_submissions FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Users can insert their own submissions
CREATE POLICY "Users can insert their own submissions"
ON public.payment_submissions FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Admins can view all submissions
CREATE POLICY "Admins can view all submissions"
ON public.payment_submissions FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Admins can update submissions
CREATE POLICY "Admins can update submissions"
ON public.payment_submissions FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Add daily image tracking to user_subscriptions
ALTER TABLE public.user_subscriptions
ADD COLUMN IF NOT EXISTS daily_image_count integer NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS daily_image_reset_at timestamptz NOT NULL DEFAULT now();

-- Function to check and increment daily image count
CREATE OR REPLACE FUNCTION public.check_image_limit(p_user_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

  -- Pro users have unlimited
  IF v_plan = 'pro' THEN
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

  v_limit := 3;

  IF v_count >= v_limit THEN
    RETURN json_build_object('allowed', false, 'count', v_count, 'limit', v_limit, 'plan', v_plan, 'reset_at', v_reset_at + interval '24 hours');
  END IF;

  UPDATE public.user_subscriptions
  SET daily_image_count = daily_image_count + 1
  WHERE user_id = p_user_id;

  RETURN json_build_object('allowed', true, 'count', v_count + 1, 'limit', v_limit, 'plan', v_plan);
END;
$$;

-- Admin function to approve payment and upgrade user
CREATE OR REPLACE FUNCTION public.admin_approve_payment(p_submission_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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

  -- Update submission status
  UPDATE public.payment_submissions SET status = 'approved', updated_at = now() WHERE id = p_submission_id;

  -- Upgrade user to pro
  UPDATE public.user_subscriptions SET plan = 'pro', updated_at = now() WHERE user_id = v_user_id;

  RETURN json_build_object('success', true, 'user_id', v_user_id);
END;
$$;

-- Storage bucket for payment screenshots
INSERT INTO storage.buckets (id, name, public) VALUES ('payment-screenshots', 'payment-screenshots', false)
ON CONFLICT (id) DO NOTHING;

-- Users can upload to their own folder
CREATE POLICY "Users can upload payment screenshots"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'payment-screenshots' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Users can view their own screenshots
CREATE POLICY "Users can view own payment screenshots"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'payment-screenshots' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Admins can view all payment screenshots
CREATE POLICY "Admins can view all payment screenshots"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'payment-screenshots' AND public.has_role(auth.uid(), 'admin'));

-- Trigger for updated_at on payment_submissions
CREATE TRIGGER update_payment_submissions_updated_at
BEFORE UPDATE ON public.payment_submissions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
