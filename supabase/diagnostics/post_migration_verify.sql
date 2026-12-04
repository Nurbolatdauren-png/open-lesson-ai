-- OPEN LESSON AI post-migration verification.
-- Read-only: every statement is SELECT-only. Run manually after migrations.
-- These checks report actual catalog/data state; they do not create test users
-- or change profiles, roles, policies, grants, or migration history.

-- PGRST205 focus: confirms the PostgreSQL relation and columns exist.
-- It cannot inspect PostgREST's in-memory cache or exposed-schema settings.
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

-- 1. Expected relations should exist after the complete migration sequence.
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
    ('storage.buckets')
)
select rel, pg_catalog.to_regclass(rel) is not null as is_present
from expected
order by rel;

-- 2. Required application columns should all be present.
with required(table_name, column_name) as (
  values
    ('profiles', 'id'), ('profiles', 'full_name'), ('profiles', 'avatar_path'),
    ('profiles', 'role'), ('profiles', 'locale'), ('profiles', 'theme'),
    ('profiles', 'notification_preferences'), ('profiles', 'created_at'),
    ('profiles', 'updated_at'), ('profiles', 'last_activity_at'),
    ('ai_conversations', 'id'), ('ai_conversations', 'teacher_id'),
    ('ai_conversations', 'title'), ('ai_conversations', 'mode'),
    ('ai_conversations', 'context'), ('ai_conversations', 'created_at'),
    ('ai_conversations', 'updated_at'),
    ('ai_messages', 'id'), ('ai_messages', 'conversation_id'),
    ('ai_messages', 'teacher_id'), ('ai_messages', 'role'),
    ('ai_messages', 'content'), ('ai_messages', 'status'),
    ('ai_messages', 'attachments'), ('ai_messages', 'metadata'),
    ('ai_messages', 'created_at'),
    ('ai_usage_logs', 'id'), ('ai_usage_logs', 'teacher_id'),
    ('ai_usage_logs', 'provider'), ('ai_usage_logs', 'model'),
    ('ai_usage_logs', 'operation'), ('ai_usage_logs', 'status'),
    ('ai_usage_logs', 'usage_metadata'), ('ai_usage_logs', 'created_at'),
    ('generated_assets', 'id'), ('generated_assets', 'teacher_id'),
    ('generated_assets', 'asset_type'), ('generated_assets', 'title'),
    ('generated_assets', 'storage_path'), ('generated_assets', 'prompt'),
    ('generated_assets', 'model'), ('generated_assets', 'metadata'),
    ('generated_assets', 'created_at'),
    ('user_documents', 'id'), ('user_documents', 'user_id'),
    ('user_documents', 'title'), ('user_documents', 'document_type'),
    ('user_documents', 'subject'), ('user_documents', 'content'),
    ('user_documents', 'is_favorite'), ('user_documents', 'created_at'),
    ('user_documents', 'updated_at'),
    ('support_conversations', 'id'), ('support_conversations', 'user_id'),
    ('support_conversations', 'subject'), ('support_conversations', 'status'),
    ('support_conversations', 'created_at'), ('support_conversations', 'updated_at'),
    ('support_messages', 'id'), ('support_messages', 'conversation_id'),
    ('support_messages', 'sender_id'), ('support_messages', 'body'),
    ('support_messages', 'read_at'), ('support_messages', 'created_at'),
    ('notifications', 'id'), ('notifications', 'user_id'),
    ('notifications', 'kind'), ('notifications', 'title'),
    ('notifications', 'body'), ('notifications', 'href'),
    ('notifications', 'metadata'), ('notifications', 'read_at'),
    ('notifications', 'created_at'),
    ('activity_logs', 'id'), ('activity_logs', 'actor_id'),
    ('activity_logs', 'action'), ('activity_logs', 'target_user_id'),
    ('activity_logs', 'metadata'), ('activity_logs', 'created_at'),
    ('platform_settings', 'key'), ('platform_settings', 'value'),
    ('platform_settings', 'updated_by'), ('platform_settings', 'updated_at'),
    ('quiz_sessions', 'id'), ('quiz_sessions', 'teacher_id'),
    ('quiz_sessions', 'code'), ('quiz_sessions', 'title'),
    ('quiz_sessions', 'quiz'), ('quiz_sessions', 'status'),
    ('quiz_sessions', 'current_question_index'), ('quiz_sessions', 'created_at'),
    ('quiz_sessions', 'updated_at'),
    ('quiz_participants', 'id'), ('quiz_participants', 'session_id'),
    ('quiz_participants', 'display_name'), ('quiz_participants', 'joined_at'),
    ('quiz_answers', 'id'), ('quiz_answers', 'participant_id'),
    ('quiz_answers', 'question_id'), ('quiz_answers', 'response'),
    ('quiz_answers', 'is_correct'), ('quiz_answers', 'points_awarded'),
    ('quiz_answers', 'answered_at')
),
checked as (
  select r.table_name, r.column_name, c.column_name as present_column
  from required r
  left join information_schema.columns c
    on c.table_schema = 'public'
   and c.table_name = r.table_name
   and c.column_name = r.column_name
)
select table_name,
       count(*) as required_column_count,
       count(present_column) as present_column_count,
       coalesce(
         pg_catalog.array_agg(column_name order by column_name)
           filter (where present_column is null),
         array[]::text[]
       ) as missing_columns
from checked
group by table_name
order by table_name;

-- 3. Profile schema and constraints.
select ordinal_position, column_name, data_type, udt_name, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'profiles'
order by ordinal_position;

select con.conname as constraint_name, con.contype as constraint_type,
       pg_catalog.pg_get_constraintdef(con.oid, true) as definition,
       con.convalidated as is_validated
from pg_catalog.pg_constraint con
where con.conrelid = pg_catalog.to_regclass('public.profiles')
order by con.conname;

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

-- 4. Profiles currently present. This reports state only; it does not prove a
-- migration changed or preserved a particular row without a pre-migration snapshot.
select count(*) as profile_count,
       count(*) filter (where id is null) as null_profile_ids,
       count(id) - count(distinct id) as duplicate_id_rows,
       count(*) filter (where role is null) as null_roles,
       count(*) filter (where role::text not in ('teacher', 'admin', 'super_admin')) as unexpected_roles
from public.profiles;

select role::text as role, count(*) as profile_count
from public.profiles
group by role::text
order by role::text nulls first;

select p.id as profile_id, p.role::text as role,
       (u.id is not null) as auth_user_exists,
       (u.email_confirmed_at is not null) as email_confirmed
from public.profiles p
left join auth.users u on u.id = p.id
order by p.id;

select count(*) as auth_users_without_profile
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null;

-- 5. RLS status and complete policy inventory. Review all policies because
-- additional permissive policies can broaden access.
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
    or (n.nspname = 'storage' and c.relname = 'objects')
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

-- 6. Auth trigger inventory and final function bodies. Confirm that there is
-- exactly the intended profile-sync path and no other legacy promotion trigger.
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

-- 7. Expected RPC permissions. ensure_own_profile should be callable by
-- authenticated only; assign_initial_super_admin must not be callable by app roles.
select p.oid::pg_catalog.regprocedure::text as function_signature,
       pg_catalog.pg_get_userbyid(p.proowner) as function_owner,
       (r.rolsuper OR r.rolbypassrls) as owner_can_bypass_rls,
       p.prosecdef as security_definer,
       p.proconfig as function_settings,
       p.proacl as raw_acl,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute,
       has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role_can_execute,
       pg_catalog.pg_get_functiondef(p.oid) as function_definition
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
join pg_catalog.pg_roles r on r.oid = p.proowner
where n.nspname = 'public'
  and p.proname in (
    'profile_set_updated_at', 'sync_profile_from_auth_user', 'ensure_own_profile',
    'set_ai_conversation_updated_at', 'start_ai_usage',
    'assign_initial_super_admin', 'is_platform_admin',
    'is_platform_super_admin', 'notify_platform_admins',
    'notify_support_admins', 'create_platform_notification',
    'touch_profile_activity'
  )
order by function_signature;

-- create_platform_notification should be executable by the server service role
-- and authenticated admins; its body must reject ordinary authenticated users.
-- Inspect the returned function body and ACL together; this catalog query alone
-- does not prove runtime authorization behavior.

-- The two profile-bootstrap functions must not contain email-based role logic.
-- Inspect the returned definitions above; these flags are a quick text check,
-- not a proof of function behavior.
select p.proname as function_name,
       (pg_catalog.pg_get_functiondef(p.oid) ilike '%super_admin%') as mentions_super_admin,
       (pg_catalog.pg_get_functiondef(p.oid) ilike '%email_confirmed_at%') as mentions_email_confirmation,
       pg_catalog.pg_get_functiondef(p.oid) as function_definition
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('sync_profile_from_auth_user', 'ensure_own_profile')
order by p.proname;

-- 8. Table/column grants. Ensure authenticated users can update only profile
-- settings, not identity, role, or system-maintained timestamps.
select grantee, table_schema, table_name, privilege_type, is_grantable
from information_schema.table_privileges
where table_schema in ('public', 'storage')
  and table_name in (
    'profiles', 'ai_conversations', 'ai_messages', 'ai_usage_logs',
    'generated_assets', 'user_documents', 'activity_logs', 'platform_settings',
    'notifications', 'support_conversations', 'support_messages',
    'quiz_sessions', 'quiz_participants', 'quiz_answers', 'objects'
  )
order by table_schema, table_name, grantee, privilege_type;

select grantee, table_name, column_name, privilege_type, is_grantable
from information_schema.column_privileges
where table_schema = 'public'
  and table_name = 'profiles'
  and column_name in (
    'id', 'role', 'full_name', 'avatar_path', 'locale', 'theme', 'created_at',
    'notification_preferences', 'last_activity_at', 'updated_at'
  )
order by table_name, column_name, grantee, privilege_type;

select has_column_privilege('authenticated', 'public.profiles', 'id', 'UPDATE')
         as authenticated_can_update_id,
       has_table_privilege('authenticated', 'public.profiles', 'UPDATE')
         as authenticated_has_table_update,
       has_table_privilege('service_role', 'public.profiles', 'UPDATE')
         as service_role_has_table_update,
       has_table_privilege('postgres', 'public.profiles', 'UPDATE')
         as postgres_has_table_update,
       has_column_privilege('authenticated', 'public.profiles', 'role', 'UPDATE')
         as authenticated_can_update_role,
       has_column_privilege('authenticated', 'public.profiles', 'created_at', 'UPDATE')
         as authenticated_can_update_created_at,
       has_column_privilege('authenticated', 'public.profiles', 'last_activity_at', 'UPDATE')
         as authenticated_can_update_last_activity_at,
       has_column_privilege('authenticated', 'public.profiles', 'updated_at', 'UPDATE')
         as authenticated_can_update_updated_at,
       has_column_privilege('authenticated', 'public.profiles', 'full_name', 'UPDATE')
         as authenticated_can_update_full_name,
       has_column_privilege('authenticated', 'public.profiles', 'avatar_path', 'UPDATE')
         as authenticated_can_update_avatar_path,
       has_column_privilege('authenticated', 'public.profiles', 'locale', 'UPDATE')
         as authenticated_can_update_locale,
       has_column_privilege('authenticated', 'public.profiles', 'theme', 'UPDATE')
         as authenticated_can_update_theme,
       has_column_privilege('authenticated', 'public.profiles', 'notification_preferences', 'UPDATE')
         as authenticated_can_update_notification_preferences;

select exists (
         select 1
         from pg_catalog.pg_attribute a
         where a.attrelid = 'public.profiles'::regclass
           and a.attnum > 0
           and not a.attisdropped
           and a.attname not in (
             'full_name', 'avatar_path', 'locale', 'theme',
             'notification_preferences'
           )
           and has_column_privilege('authenticated', a.attrelid, a.attname, 'UPDATE')
       ) as authenticated_has_unapproved_profile_update;

-- 9. Storage bucket configuration. Existing objects are not modified by this query.
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id in ('generated-images', 'user-avatars')
order by id;

-- 10. Migration history relation and its columns. If present, inspect its actual
-- column names before querying migration rows.
select pg_catalog.to_regclass('supabase_migrations.schema_migrations')
         as supabase_cli_history_relation,
       pg_catalog.to_regclass('public.schema_migrations')
         as public_history_relation;

select table_schema, table_name, ordinal_position, column_name, data_type
from information_schema.columns
where (table_schema = 'supabase_migrations' and table_name = 'schema_migrations')
   or (table_schema = 'public' and table_name = 'schema_migrations')
order by table_schema, table_name, ordinal_position;

-- If the history relation exists and exposes these columns, inspect it separately:
-- select version, name from supabase_migrations.schema_migrations order by version;
