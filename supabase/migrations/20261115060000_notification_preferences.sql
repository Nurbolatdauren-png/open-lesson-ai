BEGIN;

DO $$
BEGIN
  IF pg_catalog.to_regclass('public.profiles') IS NULL
     OR pg_catalog.to_regclass('public.notifications') IS NULL
     OR pg_catalog.to_regclass('public.support_conversations') IS NULL
     OR pg_catalog.to_regclass('public.support_messages') IS NULL
     OR NOT EXISTS (
       SELECT 1
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'profiles'
         AND column_name = 'notification_preferences'
     )
     OR NOT EXISTS (
       SELECT 1
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'notifications'
         AND column_name IN ('user_id', 'kind', 'title', 'body', 'href', 'metadata')
       GROUP BY table_schema, table_name
       HAVING count(*) = 6
     )
     OR NOT EXISTS (
       SELECT 1
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'support_conversations'
         AND column_name IN ('id', 'user_id', 'subject', 'status')
       GROUP BY table_schema, table_name
       HAVING count(*) = 4
     )
     OR NOT EXISTS (
       SELECT 1
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'support_messages'
         AND column_name IN ('id', 'conversation_id', 'sender_id', 'created_at')
       GROUP BY table_schema, table_name
       HAVING count(*) = 4
     ) THEN
    RAISE EXCEPTION 'Apply the platform/profile migrations and verify their required columns before notification preference migration.';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_platform_notification(
  p_user_id uuid,
  p_kind text,
  p_title text,
  p_body text DEFAULT '',
  p_href text DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  notification_id uuid;
  preferences jsonb;
  disabled boolean;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role'
    AND (auth.uid() IS NULL OR NOT public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Unauthorized' USING errcode = '42501';
  END IF;
  IF p_user_id IS DISTINCT FROM auth.uid() AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Unauthorized' USING errcode = '42501';
  END IF;
  IF char_length(coalesce(p_kind, '')) NOT BETWEEN 1 AND 40
    OR char_length(coalesce(p_title, '')) NOT BETWEEN 1 AND 160
    OR char_length(coalesce(p_body, '')) > 2000
    OR (p_href IS NOT NULL AND (
      char_length(p_href) > 2048
      OR pg_catalog.left(p_href, 1) <> '/'
      OR pg_catalog.left(p_href, 2) = '//'
    ))
    OR jsonb_typeof(coalesce(p_metadata, '{}'::jsonb)) <> 'object' THEN
    RAISE EXCEPTION 'Invalid notification' USING errcode = '22023';
  END IF;

  SELECT p.notification_preferences
  INTO preferences
  FROM public.profiles AS p
  WHERE p.id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Notification recipient profile not found' USING errcode = 'P0002';
  END IF;

  IF p_kind IN ('support_message', 'new_message') THEN
    disabled := preferences -> 'new_messages' = 'false'::jsonb;
  ELSIF p_kind IN ('admin_reply', 'support_closed') THEN
    disabled := preferences -> 'admin_replies' = 'false'::jsonb;
  ELSE
    disabled := preferences -> 'system' = 'false'::jsonb;
  END IF;
  IF coalesce(disabled, false) THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.notifications (user_id, kind, title, body, href, metadata)
  VALUES (
    p_user_id,
    p_kind,
    p_title,
    coalesce(p_body, ''),
    p_href,
    coalesce(p_metadata, '{}'::jsonb)
  )
  RETURNING id INTO notification_id;
  RETURN notification_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_platform_notification(uuid, text, text, text, text, jsonb)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_platform_notification(uuid, text, text, text, text, jsonb)
TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.notify_platform_admins(
  p_kind text,
  p_title text,
  p_body text DEFAULT '',
  p_href text DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  inserted_count integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Administrator role required' USING errcode = '42501';
  END IF;
  IF char_length(coalesce(p_kind, '')) NOT BETWEEN 1 AND 40
    OR char_length(coalesce(p_title, '')) NOT BETWEEN 1 AND 160
    OR char_length(coalesce(p_body, '')) > 2000
    OR jsonb_typeof(coalesce(p_metadata, '{}'::jsonb)) <> 'object' THEN
    RAISE EXCEPTION 'Invalid notification' USING errcode = '22023';
  END IF;

  INSERT INTO public.notifications (user_id, kind, title, body, href, metadata)
  SELECT p.id, p_kind, p_title, coalesce(p_body, ''), p_href, coalesce(p_metadata, '{}'::jsonb)
  FROM public.profiles AS p
  WHERE p.role IN ('admin', 'super_admin')
    AND CASE
      WHEN p_kind IN ('support_message', 'new_message')
        THEN p.notification_preferences -> 'new_messages' IS DISTINCT FROM 'false'::jsonb
      WHEN p_kind IN ('admin_reply', 'support_closed')
        THEN p.notification_preferences -> 'admin_replies' IS DISTINCT FROM 'false'::jsonb
      ELSE p.notification_preferences -> 'system' IS DISTINCT FROM 'false'::jsonb
    END;

  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  RETURN inserted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_platform_admins(text, text, text, text, jsonb)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notify_platform_admins(text, text, text, text, jsonb)
TO authenticated;

CREATE OR REPLACE FUNCTION public.notify_support_admins(
  p_conversation_id uuid,
  p_message_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  actor_id uuid := auth.uid();
  conversation_subject text;
  inserted_count integer;
BEGIN
  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING errcode = '42501';
  END IF;

  SELECT c.subject INTO conversation_subject
  FROM public.support_conversations AS c
  JOIN public.support_messages AS m ON m.conversation_id = c.id
  WHERE c.id = p_conversation_id
    AND c.user_id = actor_id
    AND c.status = 'open'
    AND m.id = p_message_id
    AND m.sender_id = actor_id
    AND m.created_at >= pg_catalog.now() - interval '5 minutes';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Support message unavailable' USING errcode = '42501';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_message_id::text, 0)
  );

  INSERT INTO public.notifications (user_id, kind, title, body, href, metadata)
  SELECT
    p.id,
    'support_message',
    'Қолдау орталығында жаңа хабарлама',
    conversation_subject,
    '/admin?tab=support&conversation=' || p_conversation_id::text,
    pg_catalog.jsonb_build_object(
      'conversationId', p_conversation_id,
      'messageId', p_message_id
    )
  FROM public.profiles AS p
  WHERE p.role IN ('admin', 'super_admin')
    AND p.notification_preferences -> 'new_messages' IS DISTINCT FROM 'false'::jsonb
    AND NOT EXISTS (
      SELECT 1
      FROM public.notifications AS n
      WHERE n.user_id = p.id
        AND n.kind = 'support_message'
        AND n.metadata ->> 'messageId' = p_message_id::text
    );

  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  RETURN inserted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_support_admins(uuid, uuid)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notify_support_admins(uuid, uuid)
TO authenticated;

COMMIT;
