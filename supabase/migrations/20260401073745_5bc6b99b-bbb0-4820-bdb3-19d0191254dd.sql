
-- Add rank points and leaderboard privacy to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS rank_points integer NOT NULL DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS show_on_leaderboard boolean NOT NULL DEFAULT true;

-- Create referrals table
CREATE TABLE public.user_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id uuid NOT NULL,
  referred_user_id uuid,
  referral_code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  converted_at timestamptz
);

ALTER TABLE public.user_referrals ENABLE ROW LEVEL SECURITY;

-- Users can view their own referrals
CREATE POLICY "Users can view own referrals" ON public.user_referrals
  FOR SELECT TO authenticated USING (auth.uid() = referrer_user_id);

-- Anyone can insert (for tracking signups)
CREATE POLICY "Insert referrals" ON public.user_referrals
  FOR INSERT TO public WITH CHECK (true);

-- Update for conversion
CREATE POLICY "Update own referrals" ON public.user_referrals
  FOR UPDATE TO authenticated USING (auth.uid() = referrer_user_id);

-- Admin function to unfraud a user
CREATE OR REPLACE FUNCTION public.admin_unfraud_user(p_user_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  UPDATE public.payment_submissions
  SET is_fraudulent = false
  WHERE user_id = p_user_id;

  RETURN json_build_object('success', true, 'user_id', p_user_id);
END;
$$;

-- Admin function to get fraud users
CREATE OR REPLACE FUNCTION public.admin_get_fraud_users()
RETURNS json
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE result JSON;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT json_agg(row_to_json(u))
  FROM (
    SELECT DISTINCT ON (ps.user_id) ps.user_id, p.full_name, p.email, ps.created_at, ps.transaction_id
    FROM public.payment_submissions ps
    JOIN public.profiles p ON p.user_id = ps.user_id
    WHERE ps.is_fraudulent = true
    ORDER BY ps.user_id, ps.created_at DESC
  ) u INTO result;

  RETURN COALESCE(result, '[]'::json);
END;
$$;

-- Function to get leaderboard
CREATE OR REPLACE FUNCTION public.get_leaderboard(p_limit integer DEFAULT 50)
RETURNS json
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE result JSON;
BEGIN
  SELECT json_agg(row_to_json(lb))
  FROM (
    SELECT 
      rank_points,
      CASE WHEN show_on_leaderboard THEN full_name ELSE 'Anonymous Creator' END as display_name,
      CASE WHEN show_on_leaderboard THEN avatar_url ELSE null END as avatar_url,
      show_on_leaderboard
    FROM public.profiles
    WHERE rank_points > 0
    ORDER BY rank_points DESC
    LIMIT p_limit
  ) lb INTO result;

  RETURN COALESCE(result, '[]'::json);
END;
$$;

-- Function to add rank points
CREATE OR REPLACE FUNCTION public.add_rank_points(p_user_id uuid, p_points integer)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_new_points integer;
BEGIN
  UPDATE public.profiles
  SET rank_points = rank_points + p_points
  WHERE user_id = p_user_id
  RETURNING rank_points INTO v_new_points;

  RETURN json_build_object('points', v_new_points);
END;
$$;

-- Function to get referral stats
CREATE OR REPLACE FUNCTION public.get_referral_stats(p_user_id uuid)
RETURNS json
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_code text;
  v_count integer;
  v_pro_days integer;
BEGIN
  SELECT referral_code INTO v_code
  FROM public.user_referrals
  WHERE referrer_user_id = p_user_id AND referred_user_id IS NULL
  LIMIT 1;

  IF v_code IS NULL THEN
    v_code := 'SS' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
    INSERT INTO public.user_referrals (referrer_user_id, referral_code)
    VALUES (p_user_id, v_code);
  END IF;

  SELECT COUNT(*) INTO v_count
  FROM public.user_referrals
  WHERE referrer_user_id = p_user_id AND referred_user_id IS NOT NULL;

  v_pro_days := FLOOR(v_count / 3.0)::integer;

  RETURN json_build_object('code', v_code, 'referral_count', v_count, 'pro_days_earned', v_pro_days);
END;
$$;
