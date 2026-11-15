BEGIN;

DO $$
BEGIN
  IF pg_catalog.to_regclass('public.profiles') IS NULL
     OR pg_catalog.to_regclass('public.platform_settings') IS NULL
     OR pg_catalog.to_regclass('public.notifications') IS NULL
     OR pg_catalog.to_regprocedure(
       'public.is_platform_admin()'
     ) IS NULL THEN
    RAISE EXCEPTION
      'Apply the platform, profile, and notification migrations (0200 through 0600) first.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND column_name = 'notification_preferences'
  ) OR (
    SELECT count(*)
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'notifications'
      AND column_name IN ('user_id', 'kind', 'title', 'body', 'href', 'metadata')
  ) <> 6 THEN
    RAISE EXCEPTION
      'Required profile/notification columns are missing. Apply and verify migrations 0200 through 0600 first.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies AS p
    WHERE p.schemaname = 'public'
      AND p.tablename = 'platform_settings'
      AND p.permissive = 'PERMISSIVE'
      AND p.cmd IN ('SELECT', 'ALL')
      AND p.policyname NOT IN (
        'platform_settings_authenticated_select',
        'platform_settings_admin_select'
      )
  ) THEN
    RAISE EXCEPTION
      'Unexpected permissive SELECT/ALL policy on platform_settings. Review it before applying this migration.';
  END IF;
END;
$$;

DROP POLICY IF EXISTS platform_settings_authenticated_select
  ON public.platform_settings;
DROP POLICY IF EXISTS platform_settings_admin_select
  ON public.platform_settings;
CREATE POLICY platform_settings_admin_select
  ON public.platform_settings
  FOR SELECT TO authenticated
  USING ((SELECT public.is_platform_admin()));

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
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    IF auth.uid() IS NULL OR NOT public.is_platform_admin() THEN
      RAISE EXCEPTION 'Unauthorized' USING errcode = '42501';
    END IF;
    IF p_user_id IS DISTINCT FROM auth.uid()
      AND NOT public.is_platform_admin() THEN
      RAISE EXCEPTION 'Unauthorized' USING errcode = '42501';
    END IF;
  END IF;

  IF p_user_id IS NULL
    OR char_length(coalesce(p_kind, '')) NOT BETWEEN 1 AND 40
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

REVOKE ALL ON FUNCTION public.create_platform_notification(
  uuid, text, text, text, text, jsonb
) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_platform_notification(
  uuid, text, text, text, text, jsonb
) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
