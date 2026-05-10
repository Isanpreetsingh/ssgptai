CREATE OR REPLACE FUNCTION public.admin_list_conversations(p_limit integer DEFAULT 100)
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE result JSON;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT json_agg(row_to_json(c))
  FROM (
    SELECT
      uc.id,
      uc.conversation_id,
      uc.user_id,
      uc.title,
      uc.last_message,
      uc.created_at,
      uc.updated_at,
      0 AS message_count,
      p.full_name AS user_name,
      p.email AS user_email
    FROM public.user_conversations uc
    LEFT JOIN public.profiles p ON p.user_id = uc.user_id
    ORDER BY uc.updated_at DESC
    LIMIT p_limit
  ) c INTO result;

  RETURN COALESCE(result, '[]'::json);
END;
$function$;

CREATE INDEX IF NOT EXISTS idx_user_conversations_updated_at ON public.user_conversations (updated_at DESC);