-- Read-only checks for OPEN LESSON AI.
-- Run only in Supabase SQL Editor after confirming the target relation exists.
-- Every statement in this file is SELECT-only and does not change schema or data.

-- 1. Check whether expected application and platform relations exist.
with expected(rel) as (
  values
    ('public.profiles'),
    ('public.user_documents'),
    ('public.activity_logs'),
    ('public.ai_usage_logs'),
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
    ('supabase_migrations.schema_migrations')
)
select rel, pg_catalog.to_regclass(rel) is not null as exists
from expected
order by rel;

-- 2. Inspect columns and nullability for application tables.
select table_schema, table_name, ordinal_position, column_name, data_type,
       udt_name, is_nullable, column_default, is_identity
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'profiles', 'user_documents', 'activity_logs', 'ai_usage_logs',
    'platform_settings', 'notifications', 'support_conversations',
    'support_messages', 'quiz_sessions', 'quiz_participants', 'quiz_answers'
  )
order by table_name, ordinal_position;

-- 3. Inspect primary keys, unique constraints, and foreign keys.
select tc.table_name, tc.constraint_name, tc.constraint_type,
       kcu.column_name, ccu.table_name as referenced_table,
       ccu.column_name as referenced_column
from information_schema.table_constraints tc
left join information_schema.key_column_usage kcu
  on kcu.constraint_schema = tc.constraint_schema
 and kcu.constraint_name = tc.constraint_name
 and kcu.table_name = tc.table_name
left join information_schema.constraint_column_usage ccu
  on ccu.constraint_schema = tc.constraint_schema
 and ccu.constraint_name = tc.constraint_name
where tc.constraint_schema = 'public'
  and tc.table_name in (
    'profiles', 'user_documents', 'activity_logs', 'ai_usage_logs',
    'platform_settings', 'notifications', 'support_conversations',
    'support_messages', 'quiz_sessions', 'quiz_participants', 'quiz_answers'
  )
order by tc.table_name, tc.constraint_type, tc.constraint_name, kcu.ordinal_position;

-- 4. Inspect indexes, including the uniqueness definition for profiles.id.
select schemaname, tablename, indexname, indexdef
from pg_catalog.pg_indexes
where schemaname = 'public'
  and tablename in (
    'profiles', 'user_documents', 'activity_logs', 'ai_usage_logs',
    'platform_settings', 'notifications', 'support_conversations',
    'support_messages', 'quiz_sessions', 'quiz_participants', 'quiz_answers'
  )
order by tablename, indexname;

-- 5. Profile ID quality check. Run only if public.profiles.id exists.
select count(*) filter (where id is null) as null_ids,
       count(*) filter (where id is not null) - count(distinct id) as duplicate_id_rows
from public.profiles;

-- 6. Existing and unexpected profile roles. Run only if public.profiles.role exists.
select role::text as role, count(*) as user_count
from public.profiles
group by role::text
order by role::text nulls first;

-- 7. Check RLS enablement and FORCE RLS for relevant tables.
select n.nspname as schema_name, c.relname as table_name,
       c.relrowsecurity as rls_enabled, c.relforcerowsecurity as force_rls
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where (n.nspname = 'public' and c.relname in (
         'profiles', 'user_documents', 'activity_logs', 'ai_usage_logs',
         'platform_settings', 'notifications', 'support_conversations',
         'support_messages', 'quiz_sessions', 'quiz_participants', 'quiz_answers'
       ))
   or (n.nspname = 'storage' and c.relname = 'objects')
order by schema_name, table_name;

-- 8. Inspect permissive/restrictive policies and their predicates.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_catalog.pg_policies
where (schemaname = 'public' and tablename in (
         'profiles', 'user_documents', 'activity_logs', 'ai_usage_logs',
         'platform_settings', 'notifications', 'support_conversations',
         'support_messages', 'quiz_sessions', 'quiz_participants', 'quiz_answers'
       ))
   or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, policyname;

-- 9. Inspect table-level grants for application and Storage tables.
select grantee, table_schema, table_name, privilege_type, is_grantable
from information_schema.table_privileges
where table_schema in ('public', 'storage')
  and table_name in (
    'profiles', 'user_documents', 'activity_logs', 'ai_usage_logs',
    'platform_settings', 'notifications', 'support_conversations',
    'support_messages', 'quiz_sessions', 'quiz_participants', 'quiz_answers',
    'objects', 'buckets'
  )
order by table_schema, table_name, grantee, privilege_type;

-- 10. Inspect column-level grants, especially role and profile timestamps.
select grantee, table_schema, table_name, column_name, privilege_type, is_grantable
from information_schema.column_privileges
where table_schema = 'public'
  and table_name = 'profiles'
order by grantee, column_name, privilege_type;

-- 11. Inspect Storage bucket visibility and configured upload restrictions.
-- Run only if storage.buckets exists.
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
order by id;

-- 12. Inspect SECURITY DEFINER functions, fixed search_path, and ACLs.
select n.nspname as schema_name,
       p.proname as function_name,
       pg_catalog.pg_get_function_identity_arguments(p.oid) as arguments,
       p.prosecdef as security_definer,
       p.proconfig as function_settings,
       p.proacl as function_acl
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prosecdef
order by p.proname, arguments;

-- 13. Inspect function EXECUTE grants for relevant public RPCs.
select routine_schema, routine_name, specific_name, grantee, privilege_type, is_grantable
from information_schema.routine_privileges
where routine_schema = 'public'
  and routine_name in (
    'ensure_own_profile', 'touch_profile_activity',
    'notify_platform_admins', 'notify_support_admins',
    'create_support_conversation', 'get_platform_analytics'
  )
order by routine_name, specific_name, grantee, privilege_type;

-- 14. Check Supabase migration-history relation presence.
-- If it exists, inspect its columns first, then query version/name as supported.
select pg_catalog.to_regclass('supabase_migrations.schema_migrations')
  as migration_history_relation;

select table_schema, table_name, column_name, data_type
from information_schema.columns
where table_schema = 'supabase_migrations'
  and table_name = 'schema_migrations'
order by ordinal_position;

-- 15. Supabase CLI standard migration history (run only if these columns exist).
select version, name
from supabase_migrations.schema_migrations
order by version;
