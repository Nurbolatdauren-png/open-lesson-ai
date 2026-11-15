-- =============================================================================
-- 01_preflight.sql — Диагностика текущего состояния Production
-- =============================================================================
-- НАЗНАЧЕНИЕ: Собирает информацию о текущем состоянии БД перед восстановлением.
-- БЕЗОПАСНОСТЬ: Только SELECT-запросы. Ничего не изменяет.
-- ВЫПОЛНЕНИЕ: Скопируйте весь файл в Supabase SQL Editor и запустите.
--             Проверьте каждый результат перед переходом к следующему скрипту.
-- =============================================================================

-- ─── 1. Пользователи в auth.users ────────────────────────────────────────────
SELECT id, email, email_confirmed_at IS NOT NULL AS email_confirmed,
       created_at, last_sign_in_at
FROM auth.users
ORDER BY created_at;

-- ─── 2. Какие public-таблицы уже существуют ──────────────────────────────────
SELECT table_name,
       CASE WHEN table_name IN (
         'profiles','user_documents','support_conversations','support_messages',
         'notifications','activity_logs','platform_settings',
         'quiz_sessions','quiz_participants','quiz_answers'
       ) THEN 'НУЖНА для приложения'
       ELSE 'AI / прочее'
       END AS category,
       'EXISTS' AS status
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- ─── 3. Какие таблицы отсутствуют ────────────────────────────────────────────
SELECT required_table,
       CASE WHEN to_regclass('public.' || required_table) IS NULL
            THEN '❌ ОТСУТСТВУЕТ' ELSE '✅ ЕСТЬ' END AS status
FROM unnest(ARRAY[
  'profiles','user_documents','support_conversations','support_messages',
  'notifications','activity_logs','platform_settings',
  'quiz_sessions','quiz_participants','quiz_answers',
  'ai_conversations','ai_messages','ai_usage_logs','generated_assets'
]) AS required_table
ORDER BY status DESC, required_table;

-- ─── 4. Существующие RLS-статусы ─────────────────────────────────────────────
SELECT c.relname AS table_name,
       c.relrowsecurity AS rls_enabled,
       c.relforcerowsecurity AS rls_forced
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r'
ORDER BY c.relname;

-- ─── 5. Существующие public-функции ──────────────────────────────────────────
SELECT p.proname AS function_name,
       p.prosecdef AS security_definer,
       pg_get_function_arguments(p.oid) AS arguments
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
ORDER BY p.proname;

-- ─── 6. Триггеры на auth.users ───────────────────────────────────────────────
SELECT tgname, tgenabled,
       (SELECT p.proname FROM pg_proc p WHERE p.oid = t.tgfoid) AS trigger_function
FROM pg_trigger t
WHERE t.tgrelid = 'auth.users'::regclass
  AND NOT t.tgisinternal
ORDER BY tgname;

-- ─── 7. Storage buckets ─────────────────────────────────────────────────────
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
ORDER BY id;

-- ─── 8. Политики на storage.objects ──────────────────────────────────────────
SELECT polname, polcmd,
       CASE polpermissive WHEN true THEN 'permissive' ELSE 'restrictive' END AS type
FROM pg_policy
WHERE polrelid = 'storage.objects'::regclass
ORDER BY polname;

-- ─── 9. Существующие данные в AI-таблицах (только количество) ─────────────────
SELECT 'ai_conversations' AS table_name, count(*) AS row_count FROM public.ai_conversations
UNION ALL
SELECT 'ai_messages', count(*) FROM public.ai_messages
UNION ALL
SELECT 'ai_usage_logs', count(*) FROM public.ai_usage_logs
UNION ALL
SELECT 'generated_assets', count(*) FROM public.generated_assets;

-- ─── 10. Проверка наличия таблицы миграций ───────────────────────────────────
SELECT CASE
  WHEN to_regclass('supabase_migrations.schema_migrations') IS NOT NULL THEN 'ЕСТЬ'
  WHEN to_regclass('public.schema_migrations') IS NOT NULL THEN 'ЕСТЬ (public)'
  ELSE '❌ НЕТ'
END AS migration_history_status;

-- ─── 11. Foreign keys на AI-таблицы (чтобы не нарушить при восстановлении) ───
SELECT conname AS constraint_name,
       conrelid::regclass AS source_table,
       confrelid::regclass AS referenced_table
FROM pg_constraint
WHERE contype = 'f'
  AND (conrelid::regclass::text LIKE 'public.ai_%'
       OR conrelid::regclass::text LIKE 'public.generated_%')
ORDER BY conrelid::regclass::text;

-- =============================================================================
-- РЕЗУЛЬТАТ: Проверьте вывод каждого запроса.
-- Прежде чем переходить к 02_profiles_recovery.sql, убедитесь:
--   ✅ auth.users содержит ожидаемых пользователей
--   ✅ public.profiles ОТСУТСТВУЕТ
--   ✅ AI-таблицы СУЩЕСТВУЮТ и содержат данные
--   ✅ Storage bucket 'generated-images' существует
--   ✅ Нет неожиданных триггеров на auth.users
-- =============================================================================
