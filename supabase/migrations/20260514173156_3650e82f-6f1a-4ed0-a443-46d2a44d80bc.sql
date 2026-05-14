CREATE OR REPLACE FUNCTION public.admin_get_user_stats()
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  result JSON;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT json_build_object(
    'total_users', (SELECT COUNT(*) FROM public.profiles),
    'total_conversations', (SELECT COUNT(*) FROM public.user_conversations),
    'total_messages', 0,
    'active_today', (SELECT COUNT(DISTINCT user_id) FROM public.user_conversations WHERE updated_at >= CURRENT_DATE),
    'recent_signups', (
      SELECT COALESCE(json_agg(row_to_json(p)), '[]'::json)
      FROM (SELECT full_name, email, created_at FROM public.profiles ORDER BY created_at DESC LIMIT 10) p
    ),
    'conversations_by_day', (
      SELECT COALESCE(json_agg(row_to_json(d)), '[]'::json)
      FROM (
        SELECT DATE(created_at) as date, COUNT(*) as count
        FROM public.user_conversations
        WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
        GROUP BY DATE(created_at)
        ORDER BY date DESC
      ) d
    )
  ) INTO result;

  RETURN result;
END;
$function$;