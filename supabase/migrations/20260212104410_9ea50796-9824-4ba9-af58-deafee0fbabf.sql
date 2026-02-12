
-- Create role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

-- Create user_roles table
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

-- Enable RLS
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer function to check roles (avoids RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- RLS: Users can read their own roles
CREATE POLICY "Users can view their own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- RLS: Only admins can manage roles
CREATE POLICY "Admins can manage roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Assign admin role to sanpreetjaanu@gmail.com
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::app_role
FROM auth.users
WHERE email = 'sanpreetjaanu@gmail.com'
ON CONFLICT (user_id, role) DO NOTHING;

-- Create a function for admin to query all conversations (bypasses RLS)
CREATE OR REPLACE FUNCTION public.admin_get_all_conversations()
RETURNS SETOF public.user_conversations
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM public.user_conversations ORDER BY updated_at DESC;
$$;

-- Create a function for admin to get user stats
CREATE OR REPLACE FUNCTION public.admin_get_user_stats()
RETURNS JSON
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result JSON;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  
  SELECT json_build_object(
    'total_users', (SELECT COUNT(*) FROM public.profiles),
    'total_conversations', (SELECT COUNT(*) FROM public.user_conversations),
    'total_messages', (SELECT COALESCE(SUM(jsonb_array_length(messages)), 0) FROM public.user_conversations),
    'active_today', (SELECT COUNT(DISTINCT user_id) FROM public.user_conversations WHERE updated_at >= CURRENT_DATE),
    'recent_signups', (
      SELECT json_agg(row_to_json(p))
      FROM (SELECT full_name, email, created_at FROM public.profiles ORDER BY created_at DESC LIMIT 10) p
    ),
    'conversations_by_day', (
      SELECT json_agg(row_to_json(d))
      FROM (
        SELECT DATE(created_at) as date, COUNT(*) as count
        FROM public.user_conversations
        GROUP BY DATE(created_at)
        ORDER BY date DESC
        LIMIT 30
      ) d
    )
  ) INTO result;
  
  RETURN result;
END;
$$;

-- Create function for admin to get all conversations with user info
CREATE OR REPLACE FUNCTION public.admin_get_conversations_with_users()
RETURNS JSON
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result JSON;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  
  SELECT json_agg(row_to_json(c))
  FROM (
    SELECT 
      uc.id,
      uc.conversation_id,
      uc.title,
      uc.last_message,
      uc.messages,
      uc.created_at,
      uc.updated_at,
      p.full_name as user_name,
      p.email as user_email,
      jsonb_array_length(uc.messages) as message_count
    FROM public.user_conversations uc
    JOIN public.profiles p ON p.user_id = uc.user_id
    ORDER BY uc.updated_at DESC
  ) c INTO result;
  
  RETURN result;
END;
$$;
