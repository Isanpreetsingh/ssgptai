-- Drop the existing view and recreate with SECURITY INVOKER
DROP VIEW IF EXISTS public.public_shared_conversations;

CREATE VIEW public.public_shared_conversations 
WITH (security_invoker = true)
AS
SELECT 
  id,
  share_id, 
  title, 
  messages, 
  created_at, 
  expires_at, 
  view_count, 
  is_active
FROM public.shared_conversations
WHERE is_active = true;

-- Grant select access to the view for anonymous users
GRANT SELECT ON public.public_shared_conversations TO anon;
GRANT SELECT ON public.public_shared_conversations TO authenticated;