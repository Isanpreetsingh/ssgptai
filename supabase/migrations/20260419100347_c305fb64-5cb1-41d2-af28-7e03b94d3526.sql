-- Lightweight admin conversation list (no heavy messages JSON, capped, indexed sort)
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
      COALESCE(jsonb_array_length(uc.messages), 0) AS message_count,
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

-- Fetch a single full conversation on demand
CREATE OR REPLACE FUNCTION public.admin_get_conversation_detail(p_id uuid)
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

  SELECT row_to_json(c) INTO result
  FROM (
    SELECT
      uc.id,
      uc.conversation_id,
      uc.user_id,
      uc.title,
      uc.last_message,
      uc.messages,
      uc.created_at,
      uc.updated_at,
      p.full_name AS user_name,
      p.email AS user_email
    FROM public.user_conversations uc
    LEFT JOIN public.profiles p ON p.user_id = uc.user_id
    WHERE uc.id = p_id
    LIMIT 1
  ) c;

  RETURN result;
END;
$function$;

-- Speed up the ORDER BY updated_at scan
CREATE INDEX IF NOT EXISTS idx_user_conversations_updated_at
  ON public.user_conversations (updated_at DESC);