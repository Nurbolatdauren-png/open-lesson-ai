-- OPEN LESSON AI Production preflight.
-- Read-only: every statement is SELECT-only. Does not connect to a database;
-- run manually in the intended Supabase project's SQL Editor.
-- Missing relations appear as absent rows/false flags rather than being created.

-- PGRST205 focus: a missing public.profiles relation or required API column
-- can explain the error. This checks PostgreSQL's catalog, not PostgREST's
-- in-memory schema cache or the project's exposed-schema configuration.
with required(column_name) as (
  values
    ('id'), ('full_name'), ('avatar_path'), ('role'), ('locale'), ('theme'),
    ('notification_preferences'), ('created_at'), ('updated_at'), ('last_activity_at')
)
select pg_catalog.to_regclass('public.profiles') as profiles_relation,
       count(c.column_name) = (select count(*) from required) as all_profile_columns_present,
       coalesce(
         pg_catalog.array_agg(r.column_name order by r.column_name)
           filter (where c.column_name is null),
         array[]::text[]
       ) as missing_profile_columns
from required r
left join information_schema.columns c
  on c.table_schema = 'public'
 and c.table_name = 'profiles'
 and c.column_name = r.column_name;

-- 1. Relation existence, including migration history and Supabase Storage.
with expected(rel) as (
  values
    ('public.ai_conversations'),
    ('public.ai_messages'),
    ('public.ai_usage_logs'),
    ('public.generated_assets'),
    ('public.profiles'),
    ('public.user_documents'),
    ('public.activity_logs'),
    ('public.platform_settings'),
    ('public.notifications'),
    ('public.support_conversations'),
    ('public.support_messages'),
    ('public.quiz_sessions'),
    ('public.quiz_participants'),
    ('public.quiz_answers'),
    ('auth.users'),
    ('storage.objects'),
    ('storage.buckets'),
    ('supabase_migrations.schema_migrations'),
    ('public.schema_migrations')
)
select rel, pg_catalog.to_regclass(rel) is not null as is_present
from expected
order by rel;

-- 2. Actual columns and types. Compare the four pre-existing AI tables with
-- migrations only for separately authorized AI work. This profile repair must
-- not apply 00000/0100 or change the existing AI tables.
select table_schema, table_name, ordinal_position, column_name, data_type,
       udt_name, is_nullable, column_default, is_identity
from information_schema.columns
where table_schema in ('public', 'storage', 'auth')
  and table_name in (
    'ai_conversations', 'ai_messages', 'ai_usage_logs', 'generated_assets',
    'profiles', 'user_documents', 'activity_logs', 'platform_settings',
    'notifications', 'support_conversations', 'support_messages',
    'quiz_sessions', 'quiz_participants', 'quiz_answers', 'objects', 'buckets',
    'users'
  )
order by table_schema, table_name, ordinal_position;

-- 3. Primary/unique/foreign/check constraints for application tables.
select n.nspname as schema_name, c.relname as table_name,
       con.conname as constraint_name, con.contype as constraint_type,
       pg_catalog.pg_get_constraintdef(con.oid, true) as definition,
       con.convalidated as is_validated
from pg_catalog.pg_constraint con
join pg_catalog.pg_class c on c.oid = con.conrelid
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where (n.nspname = 'public' and c.relname in (
         'ai_conversations', 'ai_messages', 'ai_usage_logs', 'generated_assets',
         'profiles', 'user_documents', 'activity_logs', 'platform_settings',
         'notifications', 'support_conversations', 'support_messages',
         'quiz_sessions', 'quiz_participants', 'quiz_answers'
       ))
   or (n.nspname = 'storage' and c.relname = 'objects')
order by schema_name, table_name, constraint_name;

-- 4. Indexes, including unique indexes needed by ON CONFLICT and profile IDs.
select schemaname, tablename, indexname, indexdef
from pg_catalog.pg_indexes
where (schemaname = 'public' and tablename in (
         'ai_conversations', 'ai_messages', 'ai_usage_logs', 'generated_assets',
         'profiles', 'user_documents', 'activity_logs', 'platform_settings',
         'notifications', 'support_conversations', 'support_messages',
         'quiz_sessions', 'quiz_participants', 'quiz_answers'
       ))
   or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, indexname;

-- 5. RLS state. RLS policies are OR-combined when permissive; inspect all
-- policies, not just names expected by the migrations.
select n.nspname as schema_name, c.relname as table_name,
       c.relrowsecurity as rls_enabled, c.relforcerowsecurity as force_rls
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r', 'p')
  and (
    (n.nspname = 'public' and c.relname in (
      'ai_conversations', 'ai_messages', 'ai_usage_logs', 'generated_assets',
      'profiles', 'user_documents', 'activity_logs', 'platform_settings',
      'notifications', 'support_conversations', 'support_messages',
      'quiz_sessions', 'quiz_participants', 'quiz_answers'
    ))
    or (n.nspname = 'storage' and c.relname in ('objects', 'buckets'))
  )
order by schema_name, table_name;

select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_catalog.pg_policies
where (schemaname = 'public' and tablename in (
         'ai_conversations', 'ai_messages', 'ai_usage_logs', 'generated_assets',
         'profiles', 'user_documents', 'activity_logs', 'platform_settings',
         'notifications', 'support_conversations', 'support_messages',
         'quiz_sessions', 'quiz_participants', 'quiz_answers'
       ))
   or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, policyname;

-- 6. Table and column grants. Pay particular attention to profiles.role,
-- profile timestamps, AI tables, and storage.objects.
select grantee, table_schema, table_name, privilege_type, is_grantable
from information_schema.table_privileges
where table_schema in ('public', 'storage')
  and table_name in (
    'ai_conversations', 'ai_messages', 'ai_usage_logs', 'generated_assets',
    'profiles', 'user_documents', 'activity_logs', 'platform_settings',
    'notifications', 'support_conversations', 'support_messages',
    'quiz_sessions', 'quiz_participants', 'quiz_answers', 'objects', 'buckets'
  )
order by table_schema, table_name, grantee, privilege_type;

select grantee, table_schema, table_name, column_name, privilege_type, is_grantable
from information_schema.column_privileges
where table_schema = 'public'
  and table_name = 'profiles'
order by grantee, column_name, privilege_type;

-- 7. Auth/profile triggers. Look for unexpected additional auth.users triggers,
-- especially any other trigger that can change profiles.role.
select n.nspname as table_schema, c.relname as table_name, t.tgname as trigger_name,
       pg_catalog.pg_get_triggerdef(t.oid, true) as trigger_definition,
       pn.nspname as function_schema, p.proname as function_name,
       p.prosecdef as function_is_security_definer, p.proconfig as function_settings,
       pg_catalog.pg_get_functiondef(p.oid) as function_definition
from pg_catalog.pg_trigger t
join pg_catalog.pg_class c on c.oid = t.tgrelid
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
join pg_catalog.pg_proc p on p.oid = t.tgfoid
join pg_catalog.pg_namespace pn on pn.oid = p.pronamespace
where not t.tgisinternal
  and ((n.nspname = 'auth' and c.relname = 'users')
       or (n.nspname = 'public' and c.relname = 'profiles'))
order by table_schema, table_name, trigger_name;

-- 8. Relevant public functions, ownership, SECURITY DEFINER, fixed settings,
-- and effective EXECUTE access.
select p.oid::pg_catalog.regprocedure::text as function_signature,
       pg_catalog.pg_get_userbyid(p.proowner) as function_owner,
       p.prosecdef as security_definer,
       p.proconfig as function_settings,
       p.proacl as raw_acl,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute,
       has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role_can_execute
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'sync_profile_from_auth_user', 'ensure_own_profile',
    'assign_initial_super_admin', 'is_platform_admin',
    'is_platform_super_admin', 'notify_platform_admins',
    'notify_support_admins', 'touch_profile_activity',
    'record_ai_usage', 'validate_quiz_participant_insert',
    'validate_quiz_answer_insert'
  )
order by function_signature;

-- 9. Migration-history relation presence and available columns.
-- This does not assume the history table exists or has a particular shape.
select pg_catalog.to_regclass('supabase_migrations.schema_migrations')
         as supabase_cli_history_relation,
       pg_catalog.to_regclass('public.schema_migrations')
         as public_history_relation;

select table_schema, table_name, ordinal_position, column_name, data_type
from information_schema.columns
where (table_schema = 'supabase_migrations' and table_name = 'schema_migrations')
   or (table_schema = 'public' and table_name = 'schema_migrations')
order by table_schema, table_name, ordinal_position;

-- If a history relation exists and the preceding query confirms these columns,
-- inspect it separately with:
-- select version, name from supabase_migrations.schema_migrations order by version;

-- 10. Storage bucket metadata, without assuming the Storage schema is installed.
select table_schema, table_name
from information_schema.tables
where (table_schema = 'storage' and table_name in ('objects', 'buckets'))
order by table_name;

-- Run only if storage.buckets exists:
-- select id, name, public, file_size_limit, allowed_mime_types
-- from storage.buckets order by id;
