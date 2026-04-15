
CREATE TABLE public.aeterna_sonic_waitlist (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  requested_prompt text NOT NULL,
  genre text NOT NULL DEFAULT 'ambient',
  mood text NOT NULL DEFAULT 'chill',
  status text NOT NULL DEFAULT 'pending',
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.aeterna_sonic_waitlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert their own waitlist entries"
ON public.aeterna_sonic_waitlist
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own waitlist entries"
ON public.aeterna_sonic_waitlist
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);
