-- Add is_fraudulent flag to payment_submissions
ALTER TABLE public.payment_submissions ADD COLUMN IF NOT EXISTS is_fraudulent boolean NOT NULL DEFAULT false;

-- Create admin_reject_payment function
CREATE OR REPLACE FUNCTION public.admin_reject_payment(p_submission_id uuid, p_is_fraud boolean DEFAULT false)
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

  UPDATE public.payment_submissions 
  SET status = 'rejected', 
      is_fraudulent = p_is_fraud,
      updated_at = now() 
  WHERE id = p_submission_id;

  IF p_is_fraud THEN
    UPDATE public.payment_submissions
    SET is_fraudulent = true
    WHERE user_id = v_user_id;
  END IF;

  RETURN json_build_object('success', true, 'user_id', v_user_id, 'flagged_fraud', p_is_fraud);
END;
$$;

-- Function to check if user is flagged for fraud
CREATE OR REPLACE FUNCTION public.check_fraud_status(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.payment_submissions
    WHERE user_id = p_user_id AND is_fraudulent = true
  );
$$;