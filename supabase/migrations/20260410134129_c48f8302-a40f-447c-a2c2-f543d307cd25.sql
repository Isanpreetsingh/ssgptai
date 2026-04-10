
-- War Room tables
CREATE TABLE public.war_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code text NOT NULL UNIQUE,
  name text NOT NULL DEFAULT 'War Room',
  owner_id uuid NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  max_participants integer NOT NULL DEFAULT 5,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.war_rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can manage their rooms" ON public.war_rooms
  FOR ALL TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Anyone can view active rooms" ON public.war_rooms
  FOR SELECT TO authenticated
  USING (is_active = true);

CREATE TABLE public.war_room_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.war_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  display_name text NOT NULL DEFAULT 'Anonymous',
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(room_id, user_id)
);

ALTER TABLE public.war_room_participants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view participants in their rooms" ON public.war_room_participants
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.war_room_participants p WHERE p.room_id = war_room_participants.room_id AND p.user_id = auth.uid()));

CREATE POLICY "Users can join rooms" ON public.war_room_participants
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can leave rooms" ON public.war_room_participants
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE TABLE public.war_room_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.war_rooms(id) ON DELETE CASCADE,
  user_id uuid,
  content text NOT NULL,
  display_name text NOT NULL DEFAULT 'SSGPT',
  is_ai boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.war_room_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Participants can read messages" ON public.war_room_messages
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.war_room_participants p WHERE p.room_id = war_room_messages.room_id AND p.user_id = auth.uid()));

CREATE POLICY "Participants can send messages" ON public.war_room_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (SELECT 1 FROM public.war_room_participants p WHERE p.room_id = war_room_messages.room_id AND p.user_id = auth.uid())
  );

-- Allow AI messages (user_id is null, inserted via edge function)
CREATE POLICY "Service can insert AI messages" ON public.war_room_messages
  FOR INSERT TO service_role
  WITH CHECK (is_ai = true);

-- Enable realtime for war room messages
ALTER PUBLICATION supabase_realtime ADD TABLE public.war_room_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.war_room_participants;

-- Daily Hustles table
CREATE TABLE public.daily_hustles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  strategies jsonb NOT NULL DEFAULT '[]'::jsonb,
  generated_at timestamptz NOT NULL DEFAULT now(),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.daily_hustles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own hustles" ON public.daily_hustles
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can mark hustles as read" ON public.daily_hustles
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id);

-- Trigger for war_rooms updated_at
CREATE TRIGGER update_war_rooms_updated_at
  BEFORE UPDATE ON public.war_rooms
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
