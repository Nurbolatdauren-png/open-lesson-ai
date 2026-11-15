BEGIN;

CREATE OR REPLACE FUNCTION public.sync_profile_from_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  selected_role text := 'teacher';
  profile_name text;
  insert_columns text := 'id, full_name, role, last_activity_at';
  insert_values text;
  has_legacy_user_id boolean;
  has_legacy_email boolean;
  email_update_clause text := '';
BEGIN
  IF tg_op = 'UPDATE' THEN
    SELECT p.role INTO selected_role
    FROM public.profiles AS p
    WHERE p.id = new.id;
    selected_role := coalesce(selected_role, 'teacher');
  END IF;

  profile_name := coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), '');
  has_legacy_user_id := EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND column_name = 'user_id'
  );
  has_legacy_email := EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND column_name = 'email'
  );

  IF has_legacy_user_id THEN
    insert_columns := insert_columns || ', user_id';
  END IF;
  IF has_legacy_email THEN
    insert_columns := insert_columns || ', email';
    email_update_clause := ', email = excluded.email';
  END IF;

  insert_values := pg_catalog.format(
    '%L, %L, %L, %L',
    new.id,
    profile_name,
    selected_role,
    pg_catalog.now()
  );
  IF has_legacy_user_id THEN
    insert_values := insert_values || pg_catalog.format(', %L', new.id);
  END IF;
  IF has_legacy_email THEN
    insert_values := insert_values || pg_catalog.format(', %L', new.email);
  END IF;

  EXECUTE pg_catalog.format($query$
    INSERT INTO public.profiles (%s)
    VALUES (%s)
    ON CONFLICT (id) DO UPDATE SET
      role = excluded.role,
      full_name = CASE
        WHEN public.profiles.full_name = '' THEN excluded.full_name
        ELSE public.profiles.full_name
      END,
      updated_at = pg_catalog.now()%s
  $query$, insert_columns, insert_values, email_update_clause);

  RETURN new;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_profile_from_auth_user()
FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS sync_profile_after_auth_user_change ON auth.users;
CREATE TRIGGER sync_profile_after_auth_user_change
AFTER INSERT OR UPDATE OF email, email_confirmed_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.sync_profile_from_auth_user();

CREATE OR REPLACE FUNCTION public.ensure_own_profile()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  actor_id uuid := auth.uid();
  actor_email text;
  profile_name text;
  selected_role text := 'teacher';
  insert_columns text := 'id, full_name, role, last_activity_at';
  insert_values text;
  has_legacy_user_id boolean;
  has_legacy_email boolean;
BEGIN
  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING errcode = '42501';
  END IF;

  SELECT u.email,
         coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), '')
  INTO actor_email, profile_name
  FROM auth.users AS u
  WHERE u.id = actor_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Authenticated user record is unavailable' USING errcode = '42501';
  END IF;

  has_legacy_user_id := EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND column_name = 'user_id'
  );
  has_legacy_email := EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND column_name = 'email'
  );

  IF has_legacy_user_id THEN
    insert_columns := insert_columns || ', user_id';
  END IF;
  IF has_legacy_email THEN
    insert_columns := insert_columns || ', email';
  END IF;

  insert_values := pg_catalog.format(
    '%L, %L, %L, %L',
    actor_id,
    profile_name,
    selected_role,
    pg_catalog.now()
  );
  IF has_legacy_user_id THEN
    insert_values := insert_values || pg_catalog.format(', %L', actor_id);
  END IF;
  IF has_legacy_email THEN
    insert_values := insert_values || pg_catalog.format(', %L', actor_email);
  END IF;

  EXECUTE pg_catalog.format(
    'INSERT INTO public.profiles (%s) VALUES (%s) ON CONFLICT (id) DO NOTHING',
    insert_columns,
    insert_values
  );
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_own_profile()
FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ensure_own_profile() TO authenticated;

CREATE OR REPLACE FUNCTION public.assign_initial_super_admin(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  assigned_user_id uuid;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'A user UUID is required' USING errcode = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE role = 'super_admin'
  ) THEN
    RAISE EXCEPTION 'A super_admin is already assigned' USING errcode = '23505';
  END IF;

  UPDATE public.profiles AS p
  SET role = 'super_admin'
  WHERE p.id = p_user_id
    AND p.role IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1
      FROM auth.users AS u
      WHERE u.id = p_user_id
        AND u.email_confirmed_at IS NOT NULL
    )
  RETURNING p.id INTO assigned_user_id;

  IF assigned_user_id IS NULL THEN
    RAISE EXCEPTION 'No confirmed profile matched the supplied UUID' USING errcode = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_initial_super_admin(uuid)
FROM PUBLIC, anon, authenticated, service_role;

COMMIT;
