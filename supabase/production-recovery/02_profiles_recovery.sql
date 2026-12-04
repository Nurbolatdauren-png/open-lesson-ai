-- =============================================================================
-- 02_profiles_recovery.sql — Безопасное создание и восстановление profiles
-- =============================================================================
-- НАЗНАЧЕНИЕ:
--   1. Строгий Guard: проверяет совместимость схемы и целостность данных.
--   2. Создаёт public.profiles (если таблицы нет) без дублирования ключей и ограничений.
--   3. Бэкфиллит профили для всех auth.users с ролью 'teacher' без холостых UPDATE.
--   4. Настраивает RLS: проверяет открытые политики и сохраняет ограниченные/административные.
--   5. Настраивает права: отзывает запись на role, id и аудит-поля у authenticated.
--   6. Создаёт функции с SECURITY DEFINER, SET search_path = '' и строгой изоляцией.
--   7. Защищает регистрацию Supabase Auth (корректные права на триггерную функцию).
--   8. Перезагружает кеш PostgREST для немедленного устранения PGRST205.
--
-- ЗАВИСИМОСТИ: auth.users (Supabase Auth)
-- НЕ ЗАТРАГИВАЕТ: AI-таблицы, Storage bucket 'generated-images', сторонние роли.
-- ИДЕМПОТЕНТНОСТЬ: повторный запуск не меняет имеющиеся роли/поля и не удаляет
--   неизвестные политики/ограничения; несовместимые структуры останавливают транзакцию.
-- =============================================================================

BEGIN;

-- ── 1. Строгий Guard: проверка зависимостей и структуры ───────────────────────
DO $$
DECLARE
  id_type       text;
  auth_id_type  text;
  role_type     text;
  invalid_roles text;
  orphan_count  integer;
  dup_count     integer;
  null_id_count integer;
BEGIN
  -- 1.1. Проверка наличия таблицы auth.users
  IF to_regclass('auth.users') IS NULL THEN
    RAISE EXCEPTION 'CRITICAL: auth.users table is missing. Cannot proceed.'
      USING errcode = '42P01';
  END IF;

  SELECT c.data_type INTO auth_id_type
  FROM information_schema.columns c
  WHERE c.table_schema = 'auth'
    AND c.table_name = 'users'
    AND c.column_name = 'id';
  IF auth_id_type IS DISTINCT FROM 'uuid' THEN
    RAISE EXCEPTION 'CRITICAL: auth.users.id has type "%", expected uuid.',
      auth_id_type
      USING errcode = '42804';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'anon')
     OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'authenticated')
     OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'service_role')
     OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'postgres') THEN
    RAISE EXCEPTION 'CRITICAL: Required Supabase roles (anon, authenticated, service_role, postgres) are missing.'
      USING errcode = '42704';
  END IF;

  -- 1.2. Если public.profiles уже существует — проверяем её на несовместимости
  IF to_regclass('public.profiles') IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_class c
      WHERE c.oid = to_regclass('public.profiles')
        AND c.relkind IN ('r', 'p')
    ) THEN
      RAISE EXCEPTION 'CRITICAL: public.profiles exists but is not a table.'
        USING errcode = '42809';
    END IF;

    -- Проверка наличия и типа столбца id
    SELECT data_type INTO id_type
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'id';

    IF id_type IS NULL THEN
      RAISE EXCEPTION 'CRITICAL: public.profiles exists but has no "id" column!'
        USING errcode = '42703';
    ELSIF id_type <> 'uuid' THEN
      RAISE EXCEPTION 'CRITICAL: public.profiles.id has type "%", expected "uuid". Manual resolution required.', id_type
        USING errcode = '42804';
    END IF;

    -- Проверка на наличие NULL в поле id
    SELECT count(*) INTO null_id_count
    FROM public.profiles
    WHERE id IS NULL;

    IF null_id_count > 0 THEN
      RAISE EXCEPTION 'CRITICAL: public.profiles contains % NULL id rows. Resolve data before recovery.', null_id_count
        USING errcode = '23502';
    END IF;

    -- Проверка типа столбца role (если он есть)
    SELECT data_type INTO role_type
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'role';

    IF role_type IS NULL THEN
      RAISE EXCEPTION 'CRITICAL: Existing public.profiles has no role column. Map legacy role data manually before recovery.'
        USING errcode = '42703';
    ELSIF role_type <> 'text' THEN
      RAISE EXCEPTION 'CRITICAL: public.profiles.role has type "%", expected "text". Manual resolution required.', role_type
        USING errcode = '42804';
    END IF;

    -- Проверка значений role на допустимость
    IF role_type IS NOT NULL THEN
      SELECT pg_catalog.string_agg(DISTINCT coalesce(role::text, '<NULL>'), ', ')
      INTO invalid_roles
      FROM public.profiles
      WHERE role IS NULL OR role::text NOT IN ('super_admin', 'admin', 'teacher');

      IF invalid_roles IS NOT NULL THEN
        RAISE EXCEPTION 'CRITICAL: public.profiles contains invalid roles: (%). Expected super_admin, admin, teacher.', invalid_roles
          USING errcode = '23514';
      END IF;
    END IF;

    -- Проверка на дубликаты id
    SELECT count(*) INTO dup_count
    FROM (
      SELECT id FROM public.profiles GROUP BY id HAVING count(*) > 1
    ) dups;

    IF dup_count > 0 THEN
      RAISE EXCEPTION 'CRITICAL: public.profiles contains % duplicate id rows!', dup_count
        USING errcode = '23505';
    END IF;

    -- Проверка на строки без пары в auth.users
    SELECT count(*) INTO orphan_count
    FROM public.profiles p
    LEFT JOIN auth.users u ON u.id = p.id
    WHERE u.id IS NULL;

    IF orphan_count > 0 THEN
      RAISE EXCEPTION 'CRITICAL: public.profiles contains % orphan rows without matching auth.users records!', orphan_count
        USING errcode = '23503';
    END IF;

    RAISE NOTICE 'Guard: public.profiles exists and its structure is compatible.';
  ELSE
    RAISE NOTICE 'Guard: public.profiles does not exist yet. Proceeding with fresh creation.';
  END IF;
END;
$$;

-- ── 2. Создание таблицы profiles (если отсутствует) ──────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
  id                       uuid        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name                text        NOT NULL DEFAULT '',
  avatar_path              text,
  role                     text        NOT NULL DEFAULT 'teacher',
  locale                   text        NOT NULL DEFAULT 'kk',
  theme                    text        NOT NULL DEFAULT 'light',
  notification_preferences jsonb       NOT NULL DEFAULT '{"new_messages":true,"admin_replies":true,"system":true}'::jsonb,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  last_activity_at         timestamptz
);

-- ── 3. Добавление недостающих столбцов (для ранее созданной неполной таблицы) ─
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name text NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_path text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'teacher';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS locale text NOT NULL DEFAULT 'kk';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS theme text NOT NULL DEFAULT 'light';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS notification_preferences jsonb
  NOT NULL DEFAULT '{"new_messages":true,"admin_replies":true,"system":true}'::jsonb;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_activity_at timestamptz;

-- 3.1. Проверка типов, NULL и DEFAULT обязательных колонок.
DO $$
DECLARE
  expected_column record;
  actual_type text;
  actual_nullable text;
  actual_default text;
  actual_default_expression text;
  default_literal_parts text[];
  actual_jsonb_default jsonb;
  expected_jsonb_default jsonb := '{"new_messages":true,"admin_replies":true,"system":true}'::jsonb;
  expected_default text;
  has_null boolean;
BEGIN
  FOR expected_column IN
    SELECT * FROM (VALUES
      ('id', 'uuid', true),
      ('full_name', 'text', true),
      ('avatar_path', 'text', false),
      ('role', 'text', true),
      ('locale', 'text', true),
      ('theme', 'text', true),
      ('notification_preferences', 'jsonb', true),
      ('created_at', 'timestamp with time zone', true),
      ('updated_at', 'timestamp with time zone', true),
      ('last_activity_at', 'timestamp with time zone', false)
    ) AS expected(column_name, data_type, is_required)
  LOOP
    SELECT c.data_type, c.is_nullable, c.column_default
    INTO actual_type, actual_nullable, actual_default
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = 'profiles'
      AND c.column_name = expected_column.column_name;

    IF actual_type IS DISTINCT FROM expected_column.data_type THEN
      RAISE EXCEPTION 'CRITICAL: public.profiles.% has type "%", expected "%". Manual resolution required.',
        expected_column.column_name, actual_type, expected_column.data_type
        USING errcode = '42804';
    END IF;

    IF expected_column.is_required THEN
      EXECUTE pg_catalog.format(
        'SELECT EXISTS (SELECT 1 FROM public.profiles WHERE %I IS NULL)',
        expected_column.column_name
      ) INTO has_null;
      IF has_null THEN
        RAISE EXCEPTION 'CRITICAL: public.profiles.% contains NULL values. Resolve data before recovery.',
          expected_column.column_name
          USING errcode = '23502';
      END IF;
      IF actual_nullable = 'YES' THEN
        EXECUTE pg_catalog.format(
          'ALTER TABLE public.profiles ALTER COLUMN %I SET NOT NULL',
          expected_column.column_name
        );
      END IF;
    END IF;

    expected_default := CASE expected_column.column_name
      WHEN 'full_name' THEN pg_catalog.quote_literal('') || '::text'
      WHEN 'role' THEN pg_catalog.quote_literal('teacher') || '::text'
      WHEN 'locale' THEN pg_catalog.quote_literal('kk') || '::text'
      WHEN 'theme' THEN pg_catalog.quote_literal('light') || '::text'
      WHEN 'notification_preferences' THEN
        pg_catalog.quote_literal('{"new_messages":true,"admin_replies":true,"system":true}') || '::jsonb'
      WHEN 'created_at' THEN 'now()'
      WHEN 'updated_at' THEN 'now()'
      ELSE NULL
    END;

    IF expected_default IS NULL THEN
      IF actual_default IS NOT NULL THEN
        RAISE EXCEPTION 'CRITICAL: public.profiles.% has unexpected DEFAULT %. Manual resolution required.',
          expected_column.column_name, actual_default
          USING errcode = '42804';
      END IF;
    ELSIF actual_default IS NULL THEN
      EXECUTE pg_catalog.format(
        'ALTER TABLE public.profiles ALTER COLUMN %I SET DEFAULT %s',
        expected_column.column_name, expected_default
      );
    ELSIF expected_column.column_name = 'notification_preferences' THEN
      SELECT pg_catalog.pg_get_expr(d.adbin, d.adrelid)
      INTO actual_default_expression
      FROM pg_catalog.pg_attrdef d
      JOIN pg_catalog.pg_attribute a
        ON a.attrelid = d.adrelid
       AND a.attnum = d.adnum
      WHERE d.adrelid = 'public.profiles'::regclass
        AND a.attname = expected_column.column_name
        AND NOT a.attisdropped;

      default_literal_parts := pg_catalog.regexp_match(
        actual_default_expression,
        '^[[:space:]]*''(([^'']|'''')*)''[[:space:]]*::[[:space:]]*jsonb[[:space:]]*$'
      );
      IF default_literal_parts IS NULL THEN
        RAISE EXCEPTION 'CRITICAL: public.profiles.notification_preferences DEFAULT is not a safely verifiable JSONB literal: %.',
          actual_default_expression
          USING errcode = '42804';
      END IF;

      actual_jsonb_default := pg_catalog.replace(
        default_literal_parts[1], '''''', ''''
      )::jsonb;
      IF actual_jsonb_default IS DISTINCT FROM expected_jsonb_default THEN
        RAISE EXCEPTION 'CRITICAL: public.profiles.notification_preferences has an incompatible JSONB DEFAULT. Resolve manually.'
          USING errcode = '42804';
      END IF;
    ELSIF pg_catalog.regexp_replace(actual_default, '::(text|jsonb)$', '', 'i')
          IS DISTINCT FROM
          pg_catalog.regexp_replace(expected_default, '::(text|jsonb)$', '', 'i') THEN
      RAISE EXCEPTION 'CRITICAL: public.profiles.% has incompatible DEFAULT %. Expected %.',
        expected_column.column_name, actual_default, expected_default
        USING errcode = '42804';
    END IF;
  END LOOP;
END;
$$;

-- ── 4. Проверка и настройка ограничений (Constraints) ─────────────────────────
-- 4.1. Проверка первичного ключа именно на колонке id
DO $$
DECLARE
  pk_cols text[];
BEGIN
  SELECT array_agg(a.attname::text ORDER BY array_position(c.conkey, a.attnum))
  INTO pk_cols
  FROM pg_constraint c
  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
  WHERE c.conrelid = 'public.profiles'::regclass
    AND c.contype = 'p';

  IF pk_cols IS NOT NULL AND pk_cols <> ARRAY['id'] THEN
    RAISE EXCEPTION 'CRITICAL: public.profiles has unexpected PRIMARY KEY on (%). Expected strictly (id).',
      array_to_string(pk_cols, ', ')
      USING errcode = '42809';
  END IF;

  IF pk_cols IS NULL THEN
    ALTER TABLE public.profiles ALTER COLUMN id SET NOT NULL;
    ALTER TABLE public.profiles ADD PRIMARY KEY (id);
  END IF;
END;
$$;

-- 4.2. Управление CHECK-ограничением ролей (только собственным profiles_role_check)
DO $$
DECLARE
  role_chk_def text;
  role_chk_validated boolean;
  normalized_role_chk text;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint c
    WHERE c.conrelid = 'public.profiles'::regclass
      AND c.conname = 'profiles_role_check'
      AND c.contype <> 'c'
  ) THEN
    RAISE EXCEPTION 'CRITICAL: profiles_role_check exists but is not a CHECK constraint.'
      USING errcode = '42809';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint c
    WHERE c.conrelid = 'public.profiles'::regclass
      AND c.contype = 'c'
      AND c.conname <> 'profiles_role_check'
      AND pg_catalog.pg_get_constraintdef(c.oid, false) ~* '(^|[^a-z_])role([^a-z_]|$)'
  ) THEN
    RAISE EXCEPTION 'CRITICAL: An additional CHECK constraint references profiles.role. Review it manually; no unknown constraint will be removed.'
      USING errcode = '42809';
  END IF;

  SELECT pg_catalog.pg_get_constraintdef(c.oid, false), c.convalidated
  INTO role_chk_def, role_chk_validated
  FROM pg_catalog.pg_constraint AS c
  WHERE c.conrelid = 'public.profiles'::regclass
    AND c.conname = 'profiles_role_check';

  IF role_chk_def IS NOT NULL THEN
    normalized_role_chk := pg_catalog.lower(
      pg_catalog.regexp_replace(
        pg_catalog.regexp_replace(role_chk_def, '[[:space:]()]', '', 'g'),
        '::text',
        '',
        'g'
      )
    );

    IF normalized_role_chk IS DISTINCT FROM
       'checkrole=anyarray[''super_admin'',''admin'',''teacher'']' THEN
      RAISE EXCEPTION 'CRITICAL: Existing constraint profiles_role_check has incompatible definition: %. Resolve manually.', role_chk_def
        USING errcode = '42809';
    END IF;
    IF NOT role_chk_validated THEN
      ALTER TABLE public.profiles VALIDATE CONSTRAINT profiles_role_check;
    END IF;
  ELSE
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
      CHECK (role IN ('super_admin', 'admin', 'teacher'));
  END IF;
END;
$$;

-- 4.3. Внешний ключ именно profiles.id -> auth.users.id с ON DELETE CASCADE
DO $$
DECLARE
  profile_id_attnum smallint;
  auth_id_attnum smallint;
  exact_fk_count integer;
  incompatible_fk_count integer;
  fk_name text;
  fk_validated boolean;
BEGIN
  SELECT a.attnum INTO profile_id_attnum
  FROM pg_catalog.pg_attribute a
  WHERE a.attrelid = 'public.profiles'::regclass
    AND a.attname = 'id'
    AND NOT a.attisdropped;

  SELECT a.attnum INTO auth_id_attnum
  FROM pg_catalog.pg_attribute a
  WHERE a.attrelid = 'auth.users'::regclass
    AND a.attname = 'id'
    AND NOT a.attisdropped;

  SELECT count(*) INTO exact_fk_count
  FROM pg_catalog.pg_constraint c
  WHERE c.conrelid = 'public.profiles'::regclass
    AND c.contype = 'f'
    AND c.confrelid = 'auth.users'::regclass
    AND c.conkey = ARRAY[profile_id_attnum]::smallint[]
    AND c.confkey = ARRAY[auth_id_attnum]::smallint[]
    AND c.confdeltype = 'c';

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint c
    WHERE c.conrelid = 'public.profiles'::regclass
      AND c.conname = 'profiles_auth_user_fkey'
      AND NOT (
        c.contype = 'f'
        AND c.confrelid = 'auth.users'::regclass
        AND c.conkey = ARRAY[profile_id_attnum]::smallint[]
        AND c.confkey = ARRAY[auth_id_attnum]::smallint[]
        AND c.confdeltype = 'c'
      )
  ) THEN
    RAISE EXCEPTION 'CRITICAL: profiles_auth_user_fkey exists with an incompatible definition.'
      USING errcode = '42809';
  END IF;

  SELECT count(*) INTO incompatible_fk_count
  FROM pg_catalog.pg_constraint c
  WHERE c.conrelid = 'public.profiles'::regclass
    AND c.contype = 'f'
    AND profile_id_attnum = ANY(c.conkey)
    AND NOT (
      c.confrelid = 'auth.users'::regclass
      AND c.conkey = ARRAY[profile_id_attnum]::smallint[]
      AND c.confkey = ARRAY[auth_id_attnum]::smallint[]
      AND c.confdeltype = 'c'
    );

  IF incompatible_fk_count > 0 THEN
    RAISE EXCEPTION 'CRITICAL: public.profiles has a conflicting foreign key involving id. Review constraints manually.'
      USING errcode = '42830';
  END IF;

  IF exact_fk_count > 1 THEN
    RAISE EXCEPTION 'CRITICAL: public.profiles has duplicate profiles.id -> auth.users.id ON DELETE CASCADE foreign keys.'
      USING errcode = '42710';
  ELSIF exact_fk_count = 1 THEN
    SELECT c.conname, c.convalidated
    INTO fk_name, fk_validated
    FROM pg_catalog.pg_constraint c
    WHERE c.conrelid = 'public.profiles'::regclass
      AND c.contype = 'f'
      AND c.confrelid = 'auth.users'::regclass
      AND c.conkey = ARRAY[profile_id_attnum]::smallint[]
      AND c.confkey = ARRAY[auth_id_attnum]::smallint[]
      AND c.confdeltype = 'c';

    IF NOT fk_validated THEN
      EXECUTE pg_catalog.format(
        'ALTER TABLE public.profiles VALIDATE CONSTRAINT %I',
        fk_name
      );
    END IF;
  ELSE
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_auth_user_fkey
      FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END;
$$;

-- ── 6. Триггерная функция обновления updated_at и защиты системных полей ──────
DO $$
BEGIN
  IF to_regprocedure('public.profile_set_updated_at()') IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM pg_catalog.pg_trigger t
       WHERE t.tgfoid = to_regprocedure('public.profile_set_updated_at()')
         AND NOT (
           t.tgrelid = 'public.profiles'::regclass
           AND t.tgname = 'profiles_set_updated_at'
         )
     ) THEN
    RAISE EXCEPTION 'CRITICAL: profile_set_updated_at() is attached to an unexpected trigger. Review it manually.'
      USING errcode = '42710';
  END IF;

  IF to_regprocedure('public.sync_profile_from_auth_user()') IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM pg_catalog.pg_trigger t
       WHERE t.tgfoid = to_regprocedure('public.sync_profile_from_auth_user()')
         AND NOT (
           t.tgrelid = 'auth.users'::regclass
           AND t.tgname = 'sync_profile_after_auth_user_change'
         )
     ) THEN
    RAISE EXCEPTION 'CRITICAL: sync_profile_from_auth_user() is attached to an unexpected trigger. Review it manually.'
      USING errcode = '42710';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    WHERE t.tgrelid = 'public.profiles'::regclass
      AND t.tgname = 'profiles_set_updated_at'
      AND NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_proc p
        WHERE p.oid = t.tgfoid
          AND p.oid = to_regprocedure('public.profile_set_updated_at()')
      )
  ) THEN
    RAISE EXCEPTION 'CRITICAL: profiles_set_updated_at already exists but calls an unexpected function.'
      USING errcode = '42710';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    WHERE t.tgrelid = 'auth.users'::regclass
      AND t.tgname = 'sync_profile_after_auth_user_change'
      AND NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_proc p
        WHERE p.oid = t.tgfoid
          AND p.oid = to_regprocedure('public.sync_profile_from_auth_user()')
      )
  ) THEN
    RAISE EXCEPTION 'CRITICAL: sync_profile_after_auth_user_change already exists but calls an unexpected function.'
      USING errcode = '42710';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.profile_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  -- Запрет смены ID профиля
  IF new.id IS DISTINCT FROM old.id THEN
    RAISE EXCEPTION 'Changing profile ID is not permitted' USING errcode = '42501';
  END IF;

  -- Запрет изменения роли обычным пользователем
  -- current_user нельзя использовать: внутри SECURITY DEFINER он может быть владельцем функции.
  IF new.role IS DISTINCT FROM old.role
     AND coalesce(auth.role(), '') <> 'service_role'
     AND session_user <> 'postgres' THEN
    RAISE EXCEPTION 'Changing profile role is restricted to system administrators' USING errcode = '42501';
  END IF;

  IF ROW(
       new.full_name, new.avatar_path, new.role, new.locale, new.theme,
       new.notification_preferences, new.created_at, new.last_activity_at
     ) IS DISTINCT FROM ROW(
       old.full_name, old.avatar_path, old.role, old.locale, old.theme,
       old.notification_preferences, old.created_at, old.last_activity_at
     ) THEN
    new.updated_at = pg_catalog.now();
  ELSE
    new.updated_at = old.updated_at;
  END IF;

  RETURN new;
END;
$$;

ALTER FUNCTION public.profile_set_updated_at() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.profile_set_updated_at() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;
CREATE TRIGGER profiles_set_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.profile_set_updated_at();

-- ── 7. Функция touch_profile_activity() ───────────────────────────────────────
-- SECURITY DEFINER функция: фиксирует активность строго вызывающего пользователя.
CREATE OR REPLACE FUNCTION public.touch_profile_activity()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  actor_id uuid := auth.uid();
BEGIN
  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING errcode = '42501';
  END IF;

  UPDATE public.profiles
  SET last_activity_at = pg_catalog.now()
  WHERE id = actor_id;
END;
$$;

REVOKE ALL ON FUNCTION public.touch_profile_activity()
  FROM PUBLIC, anon, authenticated, service_role;
ALTER FUNCTION public.touch_profile_activity() OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.touch_profile_activity() TO authenticated;

-- ── 8. Триггерная функция синхронизации профиля при регистрации ───────────────
-- Вызывается Supabase Auth при INSERT/UPDATE на auth.users.
-- Не перезаписывает существующие роли admin/super_admin.
-- Не доверяет raw_user_meta_data.role (предотвращение эскалации привилегий).
CREATE OR REPLACE FUNCTION public.sync_profile_from_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  profile_name  text;
BEGIN
  profile_name := coalesce(
    nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    ''
  );

  INSERT INTO public.profiles (id, full_name, role, last_activity_at)
  VALUES (
    new.id,
    profile_name,
    'teacher',
    pg_catalog.now()
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = excluded.full_name
  WHERE pg_catalog.btrim(public.profiles.full_name) = ''
    AND excluded.full_name <> '';

  RETURN new;
END;
$$;

ALTER FUNCTION public.sync_profile_from_auth_user() OWNER TO postgres;

-- Отзываем права вызова от клиентских ролей (триггер вызывается сервером Auth)
REVOKE ALL ON FUNCTION public.sync_profile_from_auth_user()
  FROM PUBLIC, anon, authenticated, service_role;

-- Гарантируем права на выполнение служебной роли Supabase Auth (если существует в окружении)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
    GRANT EXECUTE ON FUNCTION public.sync_profile_from_auth_user() TO supabase_auth_admin;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS sync_profile_after_auth_user_change ON auth.users;
CREATE TRIGGER sync_profile_after_auth_user_change
AFTER INSERT OR UPDATE OF email, email_confirmed_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.sync_profile_from_auth_user();

-- ── 8.1. Безопасный бэкфилл профилей пользователей ────────────────────────────
-- Существующие роли и заполненные имена не меняются. Заполняется только пустое
-- full_name при наличии нового значения; повторный запуск не делает UPDATE.
-- profile_set_updated_at обновит updated_at только при фактической смене имени.
INSERT INTO public.profiles (id, full_name, role, last_activity_at)
SELECT
  u.id,
  coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), ''),
  'teacher',
  pg_catalog.now()
FROM auth.users u
ON CONFLICT (id) DO UPDATE SET
  full_name = excluded.full_name
WHERE pg_catalog.btrim(public.profiles.full_name) = ''
  AND excluded.full_name <> '';

-- ── 9. RPC ensure_own_profile() ──────────────────────────────────────────────
-- Используется Next.js API (/api/account) при отсутствии профиля.
-- Привязана строго к auth.uid(), роль всегда 'teacher', не перезаписывает существующий профиль.
CREATE OR REPLACE FUNCTION public.ensure_own_profile()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  actor_id     uuid := auth.uid();
  profile_name text;
BEGIN
  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING errcode = '42501';
  END IF;

  SELECT coalesce(nullif(pg_catalog.btrim(u.raw_user_meta_data ->> 'full_name'), ''), '')
  INTO profile_name
  FROM auth.users u
  WHERE u.id = actor_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Authenticated user record is unavailable' USING errcode = '42501';
  END IF;

  INSERT INTO public.profiles (id, full_name, role, last_activity_at)
  VALUES (actor_id, profile_name, 'teacher', pg_catalog.now())
  ON CONFLICT (id) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_own_profile()
  FROM PUBLIC, anon, authenticated, service_role;
ALTER FUNCTION public.ensure_own_profile() OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.ensure_own_profile() TO authenticated;

-- Администраторға профильдерді оқу қажет support API үшін read-only helper.
-- Рөл тағайындамайды және auth metadata қолданбайды.
CREATE OR REPLACE FUNCTION public.profiles_is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role IN ('admin', 'super_admin')
  );
$$;

ALTER FUNCTION public.profiles_is_platform_admin() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.profiles_is_platform_admin()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.profiles_is_platform_admin() TO authenticated;

-- Если более ранняя миграция создала owner-only bootstrap RPC, оставляем его
-- недоступным всем API-ролям; неизвестные функции не затрагиваются.
DO $$
BEGIN
  IF to_regprocedure('public.assign_initial_super_admin(uuid)') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.assign_initial_super_admin(uuid) FROM PUBLIC, anon, authenticated, service_role';
  END IF;
END;
$$;

-- ── 10. Настройка прав (GRANT / REVOKE) ────────────────────────────────────────
-- Отзываем table-level и column-level права только у клиентских ролей.
-- Права иных административных ролей не сбрасываются.
REVOKE ALL PRIVILEGES ON TABLE public.profiles FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  profile_column record;
BEGIN
  FOR profile_column IN
    SELECT a.attname
    FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = 'public.profiles'::regclass
      AND a.attnum > 0
      AND NOT a.attisdropped
  LOOP
    EXECUTE pg_catalog.format(
      'REVOKE ALL PRIVILEGES (%I) ON TABLE public.profiles FROM PUBLIC, anon, authenticated',
      profile_column.attname
    );
  END LOOP;
END;
$$;

-- Разрешаем чтение всей таблицы под защитой RLS
GRANT SELECT ON TABLE public.profiles TO authenticated;

-- Разрешаем обновление ТОЛЬКО пользовательских полей
GRANT UPDATE (full_name, avatar_path, locale, theme, notification_preferences)
  ON TABLE public.profiles TO authenticated;

-- 10.3. service_role получает полный доступ для серверных API
GRANT ALL ON TABLE public.profiles TO service_role;

-- 10.4. Проверка эффективных table/column grants и ACL для клиентских ролей.
DO $$
DECLARE
  profile_column record;
BEGIN
  IF NOT pg_catalog.has_table_privilege('authenticated', 'public.profiles', 'SELECT')
     OR pg_catalog.has_table_privilege('authenticated', 'public.profiles', 'INSERT')
     OR pg_catalog.has_table_privilege('authenticated', 'public.profiles', 'UPDATE')
     OR pg_catalog.has_table_privilege('authenticated', 'public.profiles', 'DELETE') THEN
    RAISE EXCEPTION 'CRITICAL: Unexpected effective table-level ACL for authenticated on public.profiles.'
      USING errcode = '42501';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.table_privileges p
    WHERE p.table_schema = 'public'
      AND p.table_name = 'profiles'
      AND p.grantee IN ('PUBLIC', 'anon')
      AND p.privilege_type IN (
        'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'
      )
  ) THEN
    RAISE EXCEPTION 'CRITICAL: PUBLIC or anon retains table-level access to public.profiles.'
      USING errcode = '42501';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.column_privileges p
    WHERE p.table_schema = 'public'
      AND p.table_name = 'profiles'
      AND p.grantee IN ('PUBLIC', 'anon')
      AND p.privilege_type IN ('SELECT', 'INSERT', 'UPDATE', 'REFERENCES')
  ) THEN
    RAISE EXCEPTION 'CRITICAL: PUBLIC or anon retains column-level access to public.profiles.'
      USING errcode = '42501';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.column_privileges p
    WHERE p.table_schema = 'public'
      AND p.table_name = 'profiles'
      AND p.grantee = 'authenticated'
      AND p.privilege_type = 'INSERT'
  ) THEN
    RAISE EXCEPTION 'CRITICAL: authenticated retains column-level INSERT on public.profiles.'
      USING errcode = '42501';
  END IF;

  IF pg_catalog.has_table_privilege('anon', 'public.profiles', 'SELECT')
     OR pg_catalog.has_table_privilege('anon', 'public.profiles', 'INSERT')
     OR pg_catalog.has_table_privilege('anon', 'public.profiles', 'UPDATE')
     OR pg_catalog.has_table_privilege('anon', 'public.profiles', 'DELETE')
     OR pg_catalog.has_table_privilege('anon', 'public.profiles', 'TRUNCATE')
     OR pg_catalog.has_table_privilege('anon', 'public.profiles', 'REFERENCES')
     OR pg_catalog.has_table_privilege('anon', 'public.profiles', 'TRIGGER') THEN
    RAISE EXCEPTION 'CRITICAL: anon retains an effective table privilege on public.profiles.'
      USING errcode = '42501';
  END IF;

  FOR profile_column IN
    SELECT a.attname
    FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = 'public.profiles'::regclass
      AND a.attnum > 0
      AND NOT a.attisdropped
  LOOP
    IF pg_catalog.has_column_privilege(
         'anon', 'public.profiles', profile_column.attname, 'SELECT'
       )
       OR pg_catalog.has_column_privilege(
         'anon', 'public.profiles', profile_column.attname, 'INSERT'
       )
       OR pg_catalog.has_column_privilege(
         'anon', 'public.profiles', profile_column.attname, 'UPDATE'
       ) THEN
      RAISE EXCEPTION 'CRITICAL: anon has unexpected effective privilege on public.profiles.%.',
        profile_column.attname
        USING errcode = '42501';
    END IF;

    IF pg_catalog.has_column_privilege(
         'authenticated', 'public.profiles', profile_column.attname, 'INSERT'
       ) THEN
      RAISE EXCEPTION 'CRITICAL: authenticated has effective INSERT on public.profiles.%.',
        profile_column.attname
        USING errcode = '42501';
    END IF;

    IF profile_column.attname NOT IN (
         'full_name', 'avatar_path', 'locale', 'theme', 'notification_preferences'
       )
       AND pg_catalog.has_column_privilege(
         'authenticated', 'public.profiles', profile_column.attname, 'UPDATE'
       ) THEN
      RAISE EXCEPTION 'CRITICAL: authenticated has effective UPDATE on protected public.profiles.%.',
        profile_column.attname
        USING errcode = '42501';
    END IF;

    IF profile_column.attname IN (
         'full_name', 'avatar_path', 'locale', 'theme', 'notification_preferences'
       )
       AND NOT pg_catalog.has_column_privilege(
         'authenticated', 'public.profiles', profile_column.attname, 'UPDATE'
       ) THEN
      RAISE EXCEPTION 'CRITICAL: authenticated is missing intended UPDATE on public.profiles.%.',
        profile_column.attname
        USING errcode = '42501';
    END IF;
  END LOOP;

  IF NOT pg_catalog.has_table_privilege('authenticated', 'public.profiles', 'SELECT') THEN
    RAISE EXCEPTION 'CRITICAL: authenticated is missing SELECT on public.profiles.'
      USING errcode = '42501';
  END IF;

  IF NOT pg_catalog.has_table_privilege('service_role', 'public.profiles', 'SELECT')
     OR NOT pg_catalog.has_table_privilege('service_role', 'public.profiles', 'INSERT')
     OR NOT pg_catalog.has_table_privilege('service_role', 'public.profiles', 'UPDATE')
     OR NOT pg_catalog.has_table_privilege('service_role', 'public.profiles', 'DELETE') THEN
    RAISE EXCEPTION 'CRITICAL: service_role is missing expected server access to public.profiles.'
      USING errcode = '42501';
  END IF;
END;
$$;

-- ── 11. Row Level Security (RLS) ─────────────────────────────────────────────
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 11.1. Не удаляем чужие политики. Проверяем каждую permissive policy отдельно:
-- непроверяемое выражение может расширить доступ через OR, поэтому recovery
-- останавливается, не меняя неизвестную политику.
DO $$
DECLARE
  policy_row record;
  bad_policy text;
  qual_expression text;
  check_expression text;
  qual_normalized text;
  check_normalized text;
  qual_safe boolean;
  check_safe boolean;
BEGIN
  FOR policy_row IN
    SELECT p.*,
           pg_catalog.pg_get_expr(p.polqual, p.polrelid) AS using_expression,
           pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) AS check_expression
    FROM pg_catalog.pg_policy p
    WHERE p.polrelid = 'public.profiles'::regclass
      AND p.polpermissive
      AND p.polname NOT IN (
        'profiles_owner_select',
        'profiles_owner_update',
        'profiles_recovery_admin_select'
      )
      AND EXISTS (
        SELECT 1
        FROM pg_catalog.unnest(p.polroles) assigned(role_oid)
        WHERE CASE
          WHEN assigned.role_oid = 0 THEN true
          ELSE pg_catalog.pg_has_role('anon', assigned.role_oid, 'MEMBER')
            OR pg_catalog.pg_has_role('authenticated', assigned.role_oid, 'MEMBER')
        END
      )
  LOOP
    qual_expression := policy_row.using_expression;
    check_expression := policy_row.check_expression;

    qual_normalized := pg_catalog.lower(coalesce(qual_expression, ''));
    qual_normalized := pg_catalog.regexp_replace(
      qual_normalized,
      '(^|[^a-z0-9_])select[[:space:]]+auth[.]uid[(][)]([[:space:]]*::[[:space:]]*uuid)?([[:space:]]+as[[:space:]]+uid)?',
      '\1owner_uid',
      'g'
    );
    qual_normalized := pg_catalog.regexp_replace(
      qual_normalized,
      '(^|[^a-z0-9_])auth[.]uid[(][)]([[:space:]]*::[[:space:]]*uuid)?',
      '\1owner_uid',
      'g'
    );
    qual_normalized := pg_catalog.regexp_replace(
      qual_normalized, '[[:space:]()"]', '', 'g'
    );
    qual_normalized := pg_catalog.replace(qual_normalized, '::uuid', '');

    check_normalized := pg_catalog.lower(coalesce(check_expression, ''));
    check_normalized := pg_catalog.regexp_replace(
      check_normalized,
      '(^|[^a-z0-9_])select[[:space:]]+auth[.]uid[(][)]([[:space:]]*::[[:space:]]*uuid)?([[:space:]]+as[[:space:]]+uid)?',
      '\1owner_uid',
      'g'
    );
    check_normalized := pg_catalog.regexp_replace(
      check_normalized,
      '(^|[^a-z0-9_])auth[.]uid[(][)]([[:space:]]*::[[:space:]]*uuid)?',
      '\1owner_uid',
      'g'
    );
    check_normalized := pg_catalog.regexp_replace(
      check_normalized, '[[:space:]()"]', '', 'g'
    );
    check_normalized := pg_catalog.replace(check_normalized, '::uuid', '');

    qual_safe := qual_normalized = 'id=owner_uid';
    check_safe := check_normalized = 'id=owner_uid';

    IF policy_row.polcmd = 'r' THEN
      IF NOT qual_safe THEN
        bad_policy := pg_catalog.format('%I (SELECT, USING %s)',
          policy_row.polname, coalesce(qual_expression, '<unrestricted>'));
      END IF;
    ELSIF policy_row.polcmd = 'a' THEN
      IF NOT check_safe THEN
        bad_policy := pg_catalog.format('%I (INSERT, WITH CHECK %s)',
          policy_row.polname, coalesce(check_expression, '<unrestricted>'));
      END IF;
    ELSIF policy_row.polcmd = 'w' THEN
      IF NOT qual_safe OR NOT coalesce(
        CASE WHEN check_expression IS NULL THEN qual_safe ELSE check_safe END,
        false
      ) THEN
        bad_policy := pg_catalog.format('%I (UPDATE, USING %s, WITH CHECK %s)',
          policy_row.polname, coalesce(qual_expression, '<unrestricted>'),
          coalesce(check_expression, '<inherits USING>'));
      END IF;
    ELSIF policy_row.polcmd = 'd' THEN
      IF NOT qual_safe THEN
        bad_policy := pg_catalog.format('%I (DELETE, USING %s)',
          policy_row.polname, coalesce(qual_expression, '<unrestricted>'));
      END IF;
    ELSIF policy_row.polcmd = '*' THEN
      IF NOT qual_safe OR NOT coalesce(
        CASE WHEN check_expression IS NULL THEN qual_safe ELSE check_safe END,
        false
      ) THEN
        bad_policy := pg_catalog.format('%I (ALL, USING %s, WITH CHECK %s)',
          policy_row.polname, coalesce(qual_expression, '<unrestricted>'),
          coalesce(check_expression, '<inherits USING>'));
      END IF;
    ELSE
      bad_policy := pg_catalog.format('%I (unknown command %s)',
        policy_row.polname, policy_row.polcmd);
    END IF;

    IF bad_policy IS NOT NULL THEN
      RAISE EXCEPTION 'CRITICAL: Cannot statically prove permissive profiles policy is safe: %. It was preserved; review its USING/WITH CHECK expressions and the OR-combined policy set manually.',
        bad_policy
        USING errcode = '42501';
    END IF;
  END LOOP;
END;
$$;

-- 11.2. Управление ТОЛЬКО собственными базовыми политиками (не удаляет чужие или админские)
DROP POLICY IF EXISTS profiles_owner_select ON public.profiles;
DROP POLICY IF EXISTS profiles_owner_update ON public.profiles;
DROP POLICY IF EXISTS profiles_recovery_admin_select ON public.profiles;

-- Чтение: пользователь видит ТОЛЬКО свой профиль
CREATE POLICY profiles_owner_select ON public.profiles
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()));

-- Обновление: пользователь обновляет ТОЛЬКО свой профиль
CREATE POLICY profiles_owner_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

-- Администраторы читают профили для support tools; права записи не расширяются.
CREATE POLICY profiles_recovery_admin_select ON public.profiles
  FOR SELECT TO authenticated
  USING ((SELECT public.profiles_is_platform_admin()));

-- ── 12. Перезагрузка схемы PostgREST ─────────────────────────────────────────
NOTIFY pgrst, 'reload schema';

-- ── 13. Итоговая валидация примененных изменений ──────────────────────────────
DO $$
DECLARE
  missing_profile boolean;
  trigger_ok boolean;
  updated_trigger_ok boolean;
  rls_enabled boolean;
  role_check_ok boolean;
  pk_ok boolean;
  fk_ok boolean;
  sync_function_ok boolean;
  ensure_function_ok boolean;
  touch_function_ok boolean;
  admin_helper_ok boolean;
  profile_update_function_ok boolean;
  owner_select_ok boolean;
  owner_update_ok boolean;
  admin_select_ok boolean;
  unexpected_auth_trigger text;
  unexpected_profile_trigger text;
  unexpected_role_rpc text;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.id = u.id
    WHERE p.id IS NULL
  ) INTO missing_profile;

  IF missing_profile THEN
    RAISE EXCEPTION 'CRITICAL: One or more existing auth.users rows have no public.profiles row.'
      USING errcode = '23503';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint c
    WHERE c.conrelid = 'public.profiles'::regclass
      AND c.contype = 'p'
      AND c.conkey = ARRAY[(
        SELECT a.attnum
        FROM pg_catalog.pg_attribute a
        WHERE a.attrelid = 'public.profiles'::regclass
          AND a.attname = 'id'
          AND NOT a.attisdropped
      )]::smallint[]
  ) INTO pk_ok;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint c
    WHERE c.conrelid = 'public.profiles'::regclass
      AND c.contype = 'f'
      AND c.confrelid = 'auth.users'::regclass
      AND c.conkey = ARRAY[(
        SELECT a.attnum
        FROM pg_catalog.pg_attribute a
        WHERE a.attrelid = 'public.profiles'::regclass
          AND a.attname = 'id'
          AND NOT a.attisdropped
      )]::smallint[]
      AND c.confkey = ARRAY[(
        SELECT a.attnum
        FROM pg_catalog.pg_attribute a
        WHERE a.attrelid = 'auth.users'::regclass
          AND a.attname = 'id'
          AND NOT a.attisdropped
      )]::smallint[]
      AND c.confdeltype = 'c'
      AND c.convalidated
  ) INTO fk_ok;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint c
    WHERE c.conrelid = 'public.profiles'::regclass
      AND c.conname = 'profiles_role_check'
      AND c.contype = 'c'
      AND c.convalidated
      AND pg_catalog.lower(
        pg_catalog.regexp_replace(
          pg_catalog.regexp_replace(
            pg_catalog.pg_get_constraintdef(c.oid, false),
            '[[:space:]()]', '', 'g'
          ),
          '::text', '', 'g'
        )
      ) = 'checkrole=anyarray[''super_admin'',''admin'',''teacher'']'
  ) INTO role_check_ok;

  SELECT c.relrowsecurity INTO rls_enabled
  FROM pg_catalog.pg_class c
  WHERE c.oid = 'public.profiles'::regclass;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    WHERE t.tgrelid = 'auth.users'::regclass
      AND t.tgname = 'sync_profile_after_auth_user_change'
      AND NOT t.tgisinternal
      AND t.tgenabled <> 'D'
      AND (t.tgtype & 1) = 1
      AND (t.tgtype & 4) = 4
      AND (t.tgtype & 16) = 16
      AND t.tgfoid = 'public.sync_profile_from_auth_user()'::regprocedure
      AND pg_catalog.pg_get_triggerdef(t.oid, false)
          ILIKE '%UPDATE OF email, email_confirmed_at%'
  ) INTO trigger_ok;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    WHERE t.tgrelid = 'public.profiles'::regclass
      AND t.tgname = 'profiles_set_updated_at'
      AND NOT t.tgisinternal
      AND t.tgenabled <> 'D'
      AND t.tgfoid = 'public.profile_set_updated_at()'::regprocedure
  ) INTO updated_trigger_ok;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    WHERE p.polrelid = 'public.profiles'::regclass
      AND p.polname = 'profiles_owner_select'
      AND p.polcmd = 'r'
      AND p.polpermissive
      AND p.polqual IS NOT NULL
      AND pg_catalog.pg_get_expr(p.polqual, p.polrelid) ILIKE '%auth.uid%'
  ) INTO owner_select_ok;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    WHERE p.polrelid = 'public.profiles'::regclass
      AND p.polname = 'profiles_owner_update'
      AND p.polcmd = 'w'
      AND p.polpermissive
      AND p.polqual IS NOT NULL
      AND p.polwithcheck IS NOT NULL
      AND pg_catalog.pg_get_expr(p.polqual, p.polrelid) ILIKE '%auth.uid%'
      AND pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) ILIKE '%auth.uid%'
  ) INTO owner_update_ok;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policy p
    WHERE p.polrelid = 'public.profiles'::regclass
      AND p.polname = 'profiles_recovery_admin_select'
      AND p.polcmd = 'r'
      AND p.polpermissive
      AND p.polqual IS NOT NULL
      AND pg_catalog.pg_get_expr(p.polqual, p.polrelid)
          ILIKE '%profiles_is_platform_admin%'
  ) INTO admin_select_ok;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.sync_profile_from_auth_user()'::regprocedure
      AND p.prosecdef
      AND pg_catalog.pg_get_userbyid(p.proowner) = 'postgres'
      AND coalesce(array_to_string(p.proconfig, ','), '') LIKE '%search_path=""%'
      AND pg_catalog.pg_get_functiondef(p.oid)
          NOT ILIKE '%raw_user_meta_data ->> ''role''%'
      AND pg_catalog.pg_get_functiondef(p.oid)
          NOT ILIKE '%current_user <> ''postgres''%'
  ) INTO sync_function_ok;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.ensure_own_profile()'::regprocedure
      AND p.prosecdef
      AND pg_catalog.pg_get_userbyid(p.proowner) = 'postgres'
      AND coalesce(array_to_string(p.proconfig, ','), '') LIKE '%search_path=""%'
      AND pg_catalog.pg_get_functiondef(p.oid) ILIKE '%''teacher''%'
  ) INTO ensure_function_ok;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.touch_profile_activity()'::regprocedure
      AND p.prosecdef
      AND pg_catalog.pg_get_userbyid(p.proowner) = 'postgres'
      AND coalesce(array_to_string(p.proconfig, ','), '') LIKE '%search_path=""%'
      AND pg_catalog.pg_get_functiondef(p.oid) ILIKE '%auth.uid()%'
      AND pg_catalog.pg_get_functiondef(p.oid) ILIKE '%where id = actor_id%'
  ) INTO touch_function_ok;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.profiles_is_platform_admin()'::regprocedure
      AND p.prosecdef
      AND pg_catalog.pg_get_userbyid(p.proowner) = 'postgres'
      AND coalesce(array_to_string(p.proconfig, ','), '') LIKE '%search_path=""%'
      AND pg_catalog.lower(pg_catalog.btrim(
        pg_catalog.regexp_replace(p.prosrc, '[[:space:]]+', ' ', 'g')
      )) = 'select exists ( select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in (''admin'', ''super_admin'') );'
  ) INTO admin_helper_ok;

  SELECT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    WHERE p.oid = 'public.profile_set_updated_at()'::regprocedure
      AND NOT p.prosecdef
      AND pg_catalog.pg_get_userbyid(p.proowner) = 'postgres'
      AND coalesce(array_to_string(p.proconfig, ','), '') LIKE '%search_path=""%'
      AND pg_catalog.pg_get_functiondef(p.oid) ILIKE '%session_user <> ''postgres''%'
      AND pg_catalog.pg_get_functiondef(p.oid) ILIKE '%auth.role()%'
  ) INTO profile_update_function_ok;

  IF NOT pg_catalog.has_function_privilege(
       'authenticated', 'public.ensure_own_profile()', 'EXECUTE'
     )
     OR pg_catalog.has_function_privilege(
       'anon', 'public.ensure_own_profile()', 'EXECUTE'
     )
     OR pg_catalog.has_function_privilege(
       'service_role', 'public.ensure_own_profile()', 'EXECUTE'
     )
     OR NOT pg_catalog.has_function_privilege(
       'authenticated', 'public.touch_profile_activity()', 'EXECUTE'
     )
     OR pg_catalog.has_function_privilege(
       'anon', 'public.touch_profile_activity()', 'EXECUTE'
     )
     OR pg_catalog.has_function_privilege(
       'service_role', 'public.touch_profile_activity()', 'EXECUTE'
     )
     OR NOT pg_catalog.has_function_privilege(
       'authenticated', 'public.profiles_is_platform_admin()', 'EXECUTE'
     )
     OR pg_catalog.has_function_privilege(
       'anon', 'public.profiles_is_platform_admin()', 'EXECUTE'
     )
     OR pg_catalog.has_function_privilege(
       'service_role', 'public.profiles_is_platform_admin()', 'EXECUTE'
     )
     OR pg_catalog.has_function_privilege(
       'authenticated', 'public.sync_profile_from_auth_user()', 'EXECUTE'
     )
     OR pg_catalog.has_function_privilege(
       'service_role', 'public.sync_profile_from_auth_user()', 'EXECUTE'
     )
     OR pg_catalog.has_function_privilege(
       'anon', 'public.sync_profile_from_auth_user()', 'EXECUTE'
     )
     OR pg_catalog.has_function_privilege(
       'authenticated', 'public.profile_set_updated_at()', 'EXECUTE'
     )
     OR pg_catalog.has_function_privilege(
       'service_role', 'public.profile_set_updated_at()', 'EXECUTE'
     )
     OR pg_catalog.has_function_privilege(
       'anon', 'public.profile_set_updated_at()', 'EXECUTE'
     ) THEN
    RAISE EXCEPTION 'CRITICAL: Unexpected profile function EXECUTE ACL for anon/authenticated/service_role.'
      USING errcode = '42501';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))
    ) acl
    WHERE p.oid IN (
      'public.profile_set_updated_at()'::regprocedure,
      'public.touch_profile_activity()'::regprocedure,
      'public.sync_profile_from_auth_user()'::regprocedure,
      'public.ensure_own_profile()'::regprocedure,
       'public.profiles_is_platform_admin()'::regprocedure,
       to_regprocedure('public.assign_initial_super_admin(uuid)')::oid
    )
      AND acl.grantee = 0
      AND acl.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'CRITICAL: PUBLIC retains EXECUTE on a profile helper function.'
      USING errcode = '42501';
  END IF;

  IF to_regprocedure('public.assign_initial_super_admin(uuid)') IS NOT NULL
     AND (
       pg_catalog.has_function_privilege(
         'authenticated', 'public.assign_initial_super_admin(uuid)', 'EXECUTE'
       )
       OR pg_catalog.has_function_privilege(
         'anon', 'public.assign_initial_super_admin(uuid)', 'EXECUTE'
       )
     ) THEN
    RAISE EXCEPTION 'CRITICAL: A role-assignment RPC is executable by anon/authenticated.'
      USING errcode = '42501';
  END IF;

  SELECT t.tgname INTO unexpected_auth_trigger
  FROM pg_catalog.pg_trigger t
  JOIN pg_catalog.pg_proc p ON p.oid = t.tgfoid
  WHERE t.tgrelid = 'auth.users'::regclass
    AND NOT t.tgisinternal
    AND t.tgname <> 'sync_profile_after_auth_user_change'
    AND pg_catalog.pg_get_functiondef(p.oid) ~* 'profiles'
    AND pg_catalog.pg_get_functiondef(p.oid) ~* 'role'
  LIMIT 1;

  SELECT t.tgname INTO unexpected_profile_trigger
  FROM pg_catalog.pg_trigger t
  JOIN pg_catalog.pg_proc p ON p.oid = t.tgfoid
  WHERE t.tgrelid = 'public.profiles'::regclass
    AND NOT t.tgisinternal
    AND t.tgname <> 'profiles_set_updated_at'
    AND pg_catalog.pg_get_functiondef(p.oid) ~* 'role'
  LIMIT 1;

  -- Find direct profile/role writes, dynamic-SQL markers, and public routines
  -- that call a detected writer; this is a conservative source-text scan.
  WITH RECURSIVE routines AS (
    SELECT p.oid,
           p.proname,
           n.nspname,
           p.prokind,
           p.prosecdef,
           p.oid::regprocedure::text AS signature,
           pg_catalog.pg_get_functiondef(p.oid) AS definition
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind IN ('f', 'p')
  ),
  dangerous(oid) AS (
    SELECT r.oid
    FROM routines r
    WHERE r.oid NOT IN (
        'public.ensure_own_profile()'::regprocedure,
        'public.sync_profile_from_auth_user()'::regprocedure
      )
      AND r.definition ~* 'profiles'
      AND r.definition ~* 'role'
      AND r.definition ~* '(update|insert|execute|set[[:space:]]+role)'
    UNION
    SELECT caller.oid
    FROM routines caller
    JOIN routines callee
      ON pg_catalog.strpos(
           pg_catalog.lower(caller.definition),
           pg_catalog.lower(callee.nspname || '.' || callee.proname || '(')
         ) > 0
      OR pg_catalog.strpos(
           pg_catalog.lower(caller.definition),
           pg_catalog.lower(callee.proname || '(')
         ) > 0
    JOIN dangerous target ON target.oid = callee.oid
    WHERE caller.oid <> callee.oid
  )
  SELECT r.signature INTO unexpected_role_rpc
  FROM routines r
  JOIN dangerous d ON d.oid = r.oid
  WHERE pg_catalog.has_function_privilege('anon', r.oid, 'EXECUTE')
     OR pg_catalog.has_function_privilege('authenticated', r.oid, 'EXECUTE')
     OR EXISTS (
       SELECT 1
       FROM pg_catalog.pg_trigger t
       WHERE t.tgfoid = r.oid
         AND NOT t.tgisinternal
     )
  LIMIT 1;

  IF NOT pk_ok OR NOT fk_ok OR NOT role_check_ok THEN
    RAISE EXCEPTION 'CRITICAL: Final profiles PK/FK/role CHECK validation failed.'
      USING errcode = '23514';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.profiles p
    LEFT JOIN auth.users u ON u.id = p.id
    WHERE u.id IS NULL
  ) THEN
    RAISE EXCEPTION 'CRITICAL: Orphan profile rows remain after recovery.'
      USING errcode = '23503';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.role IS NULL OR p.role NOT IN ('super_admin', 'admin', 'teacher')
  ) THEN
    RAISE EXCEPTION 'CRITICAL: Invalid profile roles remain after recovery.'
      USING errcode = '23514';
  END IF;
  IF NOT rls_enabled OR NOT (trigger_ok AND updated_trigger_ok) THEN
    RAISE EXCEPTION 'CRITICAL: RLS or expected profile/Auth triggers are missing or disabled.'
      USING errcode = '42501';
  END IF;
  IF NOT (owner_select_ok AND owner_update_ok AND admin_select_ok) THEN
    RAISE EXCEPTION 'CRITICAL: Expected owner SELECT/UPDATE and admin SELECT policies are missing.'
      USING errcode = '42501';
  END IF;
  IF NOT (sync_function_ok AND ensure_function_ok AND touch_function_ok
          AND admin_helper_ok AND profile_update_function_ok) THEN
    RAISE EXCEPTION 'CRITICAL: Profile function owner, SECURITY DEFINER, search_path, or role checks are invalid.'
      USING errcode = '42501';
  END IF;
  IF unexpected_auth_trigger IS NOT NULL THEN
    RAISE EXCEPTION 'CRITICAL: Auth trigger "%" also references profiles and role. Review it manually.',
      unexpected_auth_trigger
      USING errcode = '42501';
  END IF;
  IF unexpected_profile_trigger IS NOT NULL THEN
    RAISE EXCEPTION 'CRITICAL: Profiles trigger "%" references role. Review it manually.',
      unexpected_profile_trigger
      USING errcode = '42501';
  END IF;
  IF unexpected_role_rpc IS NOT NULL THEN
    RAISE EXCEPTION 'CRITICAL: An anon/authenticated RPC or trigger can reach a routine that may write profiles.role directly, through dynamic SQL, or by a call chain: %.',
      unexpected_role_rpc
      USING errcode = '42501';
  END IF;

  RAISE NOTICE 'Profiles recovery validation passed: every existing auth.users row has a profile; PK/FK/check, RLS, triggers, functions, and effective grants validated.';
END;
$$;

COMMIT;
