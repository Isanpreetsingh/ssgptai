
DROP POLICY "Insert referrals" ON public.user_referrals;
CREATE POLICY "Authenticated insert referrals" ON public.user_referrals
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = referrer_user_id OR referred_user_id = auth.uid());
