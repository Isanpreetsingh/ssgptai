-- Create shared_conversations table
CREATE TABLE public.shared_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  share_id TEXT UNIQUE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  messages JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  expires_at TIMESTAMPTZ,
  view_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true
);

-- Indexes for fast lookups
CREATE INDEX idx_shared_conversations_share_id ON public.shared_conversations(share_id);
CREATE INDEX idx_shared_conversations_user_id ON public.shared_conversations(user_id);

-- Enable RLS
ALTER TABLE public.shared_conversations ENABLE ROW LEVEL SECURITY;

-- Public can view active shares (read-only)
CREATE POLICY "Anyone can view active shared conversations"
ON public.shared_conversations
FOR SELECT
USING (is_active = true);

-- Authenticated users can insert their own shares
CREATE POLICY "Users can create their own shares"
ON public.shared_conversations
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Users can update their own shares
CREATE POLICY "Users can update their own shares"
ON public.shared_conversations
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

-- Users can delete their own shares
CREATE POLICY "Users can delete their own shares"
ON public.shared_conversations
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Function to increment view count
CREATE OR REPLACE FUNCTION public.increment_share_view_count(p_share_id TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.shared_conversations
  SET view_count = view_count + 1
  WHERE share_id = p_share_id AND is_active = true;
END;
$$;