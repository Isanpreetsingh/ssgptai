
-- Create user_subscriptions table
CREATE TABLE public.user_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  plan text NOT NULL DEFAULT 'free',
  message_count integer NOT NULL DEFAULT 0,
  period_start timestamptz NOT NULL DEFAULT date_trunc('month', now()),
  period_end timestamptz NOT NULL DEFAULT (date_trunc('month', now()) + interval '1 month'),
  stripe_customer_id text,
  stripe_subscription_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;

-- Users can read their own subscription
CREATE POLICY "Users can view their own subscription"
ON public.user_subscriptions
FOR SELECT
USING (auth.uid() = user_id);

-- Trigger to update updated_at
CREATE TRIGGER update_user_subscriptions_updated_at
BEFORE UPDATE ON public.user_subscriptions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-create subscription row when a new profile is created
CREATE OR REPLACE FUNCTION public.handle_new_profile_subscription()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_subscriptions (user_id, plan, message_count, period_start, period_end)
  VALUES (NEW.user_id, 'free', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_profile_created_create_subscription
AFTER INSERT ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_profile_subscription();

-- Increment message count function with lazy monthly reset
CREATE OR REPLACE FUNCTION public.increment_message_count(p_user_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan text;
  v_count integer;
  v_limit integer;
  v_period_end timestamptz;
BEGIN
  SELECT plan, message_count, period_end INTO v_plan, v_count, v_period_end
  FROM public.user_subscriptions
  WHERE user_id = p_user_id;

  IF NOT FOUND THEN
    -- Auto-create for existing users
    INSERT INTO public.user_subscriptions (user_id, plan, message_count, period_start, period_end)
    VALUES (p_user_id, 'free', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month');
    v_plan := 'free';
    v_count := 0;
    v_period_end := date_trunc('month', now()) + interval '1 month';
  END IF;

  -- Lazy monthly reset
  IF now() >= v_period_end THEN
    UPDATE public.user_subscriptions
    SET message_count = 0,
        period_start = date_trunc('month', now()),
        period_end = date_trunc('month', now()) + interval '1 month'
    WHERE user_id = p_user_id;
    v_count := 0;
  END IF;

  -- Determine limit
  v_limit := CASE WHEN v_plan = 'pro' THEN 500 ELSE 50 END;

  -- Check limit
  IF v_count >= v_limit THEN
    RETURN json_build_object('error', 'Message limit reached', 'count', v_count, 'limit', v_limit, 'plan', v_plan);
  END IF;

  -- Increment
  UPDATE public.user_subscriptions
  SET message_count = message_count + 1
  WHERE user_id = p_user_id;

  RETURN json_build_object('count', v_count + 1, 'limit', v_limit, 'plan', v_plan);
END;
$$;
