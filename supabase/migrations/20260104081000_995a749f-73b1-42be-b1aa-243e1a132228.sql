-- Create a public view that excludes sensitive user_id field
CREATE VIEW public.public_shared_conversations AS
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