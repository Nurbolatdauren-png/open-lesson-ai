BEGIN;

DO $$
BEGIN
  IF pg_catalog.to_regclass('public.profiles') IS NULL
     OR pg_catalog.to_regprocedure('auth.uid()') IS NULL THEN
    RAISE EXCEPTION
      'The profiles table and Supabase Auth helpers must exist before applying this migration.';
  END IF;

  IF (
    SELECT count(*)
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND column_name IN (
        'id',
        'role',
        'full_name',
        'avatar_path',
        'locale',
        'theme',
        'notification_preferences',
        'created_at',
        'last_activity_at',
        'updated_at'
      )
  ) <> 10 THEN
    RAISE EXCEPTION
      'The profiles table is missing columns required by the mutation guard.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc AS p
    WHERE p.oid = pg_catalog.to_regprocedure('public.profile_set_updated_at()')
      AND NOT p.prosecdef
      AND coalesce(p.proconfig, ARRAY[]::text[]) @> ARRAY['search_path=""']::text[]
  ) THEN
    RAISE EXCEPTION
      'Expected invoker profile_set_updated_at() with an empty search_path; review the live function before repair.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM (VALUES
      ('public.sync_profile_from_auth_user()'::text),
      ('public.touch_profile_activity()'::text)
    ) AS expected(signature)
    WHERE NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_proc AS p
      JOIN pg_catalog.pg_roles AS r ON r.oid = p.proowner
      WHERE p.oid = pg_catalog.to_regprocedure(expected.signature)
        AND p.prosecdef
        AND coalesce(p.proconfig, ARRAY[]::text[]) @> ARRAY['search_path=""']::text[]
        AND (r.rolsuper OR r.rolbypassrls)
    )
  ) THEN
    RAISE EXCEPTION
      'Profile Auth/activity functions must be SECURITY DEFINER with an empty search_path and an RLS-bypassing owner.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger AS t
    WHERE t.tgrelid = 'public.profiles'::regclass
      AND t.tgname = 'profiles_set_updated_at'
      AND NOT t.tgisinternal
      AND t.tgfoid = pg_catalog.to_regprocedure('public.profile_set_updated_at()')
  ) THEN
    RAISE EXCEPTION
      'Expected profiles_set_updated_at trigger is missing or points to a different function.';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.profile_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Profile ID cannot be changed'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     AND auth.role() IS DISTINCT FROM 'service_role'
     AND session_user <> 'postgres' THEN
    RAISE EXCEPTION 'Only service_role or postgres may change profile roles'
      USING ERRCODE = '42501';
  END IF;

  IF ROW(
    NEW.full_name,
    NEW.avatar_path,
    NEW.role,
    NEW.locale,
    NEW.theme,
    NEW.notification_preferences,
    NEW.created_at,
    NEW.last_activity_at
  ) IS DISTINCT FROM ROW(
    OLD.full_name,
    OLD.avatar_path,
    OLD.role,
    OLD.locale,
    OLD.theme,
    OLD.notification_preferences,
    OLD.created_at,
    OLD.last_activity_at
  ) THEN
    NEW.updated_at := pg_catalog.now();
  END IF;

  RETURN NEW;
END;
$$;

REVOKE UPDATE ON TABLE public.profiles
  FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  profile_column record;
BEGIN
  FOR profile_column IN
    SELECT a.attname
    FROM pg_catalog.pg_attribute AS a
    WHERE a.attrelid = 'public.profiles'::regclass
      AND a.attnum > 0
      AND NOT a.attisdropped
  LOOP
    EXECUTE pg_catalog.format(
      'REVOKE UPDATE (%1$I) ON TABLE public.profiles FROM PUBLIC, anon, authenticated',
      profile_column.attname
    );
  END LOOP;
END;
$$;

GRANT UPDATE (full_name, avatar_path, locale, theme, notification_preferences)
  ON TABLE public.profiles TO authenticated;

DO $$
DECLARE
  expected_source CONSTANT text := $expected$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Profile ID cannot be changed'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     AND auth.role() IS DISTINCT FROM 'service_role'
     AND session_user <> 'postgres' THEN
    RAISE EXCEPTION 'Only service_role or postgres may change profile roles'
      USING ERRCODE = '42501';
  END IF;

  IF ROW(
    NEW.full_name,
    NEW.avatar_path,
    NEW.role,
    NEW.locale,
    NEW.theme,
    NEW.notification_preferences,
    NEW.created_at,
    NEW.last_activity_at
  ) IS DISTINCT FROM ROW(
    OLD.full_name,
    OLD.avatar_path,
    OLD.role,
    OLD.locale,
    OLD.theme,
    OLD.notification_preferences,
    OLD.created_at,
    OLD.last_activity_at
  ) THEN
    NEW.updated_at := pg_catalog.now();
  END IF;

  RETURN NEW;
END;
$expected$;
  actual_source text;
  allowed_update_count integer;
BEGIN
  SELECT p.prosrc
  INTO actual_source
  FROM pg_catalog.pg_proc AS p
  WHERE p.oid = pg_catalog.to_regprocedure('public.profile_set_updated_at()');

  IF actual_source IS NULL
     OR pg_catalog.regexp_replace(pg_catalog.btrim(actual_source), '[[:space:]]+', ' ', 'g')
        IS DISTINCT FROM
        pg_catalog.regexp_replace(pg_catalog.btrim(expected_source), '[[:space:]]+', ' ', 'g') THEN
    RAISE EXCEPTION
      'profile_set_updated_at() body differs from the required immutable-ID, privileged-role, conditional-timestamp implementation.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc AS p
    WHERE p.oid = pg_catalog.to_regprocedure('public.profile_set_updated_at()')
      AND NOT p.prosecdef
      AND coalesce(p.proconfig, ARRAY[]::text[]) @> ARRAY['search_path=""']::text[]
  ) THEN
    RAISE EXCEPTION
      'profile_set_updated_at() must remain SECURITY INVOKER with an empty search_path.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger AS t
    WHERE t.tgrelid = 'public.profiles'::regclass
      AND t.tgname = 'profiles_set_updated_at'
      AND NOT t.tgisinternal
      AND t.tgfoid = pg_catalog.to_regprocedure('public.profile_set_updated_at()')
  ) THEN
    RAISE EXCEPTION
      'profiles_set_updated_at must remain attached to public.profiles.';
  END IF;

  IF has_table_privilege('authenticated', 'public.profiles', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated must not have table-level UPDATE on profiles.';
  END IF;

  SELECT count(*) INTO allowed_update_count
  FROM pg_catalog.pg_attribute AS a
  WHERE a.attrelid = 'public.profiles'::regclass
    AND a.attnum > 0
    AND NOT a.attisdropped
    AND a.attname IN (
      'full_name', 'avatar_path', 'locale', 'theme', 'notification_preferences'
    )
    AND has_column_privilege('authenticated', a.attrelid, a.attname, 'UPDATE');

  IF allowed_update_count <> 5 THEN
    RAISE EXCEPTION
      'authenticated must retain UPDATE on exactly the five approved profile columns.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_attribute AS a
    WHERE a.attrelid = 'public.profiles'::regclass
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND a.attname NOT IN (
        'full_name', 'avatar_path', 'locale', 'theme', 'notification_preferences'
      )
      AND has_column_privilege('authenticated', a.attrelid, a.attname, 'UPDATE')
  ) THEN
    RAISE EXCEPTION
      'authenticated has UPDATE on a profile column outside the approved allowlist.';
  END IF;

  IF has_table_privilege('anon', 'public.profiles', 'UPDATE')
     OR EXISTS (
       SELECT 1
       FROM pg_catalog.pg_attribute AS a
       WHERE a.attrelid = 'public.profiles'::regclass
         AND a.attnum > 0
         AND NOT a.attisdropped
         AND has_column_privilege('anon', a.attrelid, a.attname, 'UPDATE')
     ) THEN
    RAISE EXCEPTION 'anon must not have UPDATE access to profiles.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class AS c
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      coalesce(c.relacl, pg_catalog.acldefault('r', c.relowner))
    ) AS acl
    WHERE c.oid = 'public.profiles'::regclass
      AND acl.grantee = 0
      AND acl.privilege_type = 'UPDATE'
  ) OR EXISTS (
    SELECT 1
    FROM pg_catalog.pg_attribute AS a
    CROSS JOIN LATERAL pg_catalog.aclexplode(a.attacl) AS acl
    WHERE a.attrelid = 'public.profiles'::regclass
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND acl.grantee = 0
      AND acl.privilege_type = 'UPDATE'
  ) THEN
    RAISE EXCEPTION 'PUBLIC must not have table- or column-level UPDATE on profiles.';
  END IF;

  IF NOT has_table_privilege('service_role', 'public.profiles', 'UPDATE') THEN
    RAISE EXCEPTION 'service_role must retain table-level UPDATE on profiles.';
  END IF;

  IF NOT has_table_privilege('postgres', 'public.profiles', 'UPDATE') THEN
    RAISE EXCEPTION 'postgres must retain table-level UPDATE on profiles.';
  END IF;
END;
$$;

COMMIT;
