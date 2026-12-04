-- Recovery: public schema MUST be empty; existing Auth accounts are preserved.
-- Bootstrap-only compatibility fix: pg_options_to_table returns quoted empty search_path as two double quotes.
-- Accept both empty representations; original historical migration is unchanged.
-- UstazLab: initialize a confirmed EMPTY Supabase project only.
-- Prepared for project hdugjphtsfuoavhrudza.
-- No accounts are created and no administrator role is assigned.
-- Original migration files remain unchanged.
BEGIN;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_catalog.pg_tables WHERE schemaname = 'public') THEN
  RAISE EXCEPTION 'STOP: public schema is not empty. Use normal incremental migrations.';
 END IF;
 -- Existing Auth accounts are preserved. The reviewed migrations below backfill
 -- profiles as teacher, ignoring role claims in user-controlled metadata.
 IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class WHERE oid = 'storage.objects'::regclass AND relrowsecurity) THEN
  RAISE EXCEPTION 'STOP: Storage RLS must be enabled.';
 END IF;
END $$;

-- SOURCE: 20260601000000_realtime_quiz.sql
create table if not exists public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[A-F0-9]{10}$'),
  title text not null check (char_length(title) between 1 and 160),
  quiz jsonb not null check (jsonb_typeof(quiz) = 'object'),
  status text not null default 'waiting' check (status in ('waiting', 'active', 'closed')),
  current_question_index integer not null default -1 check (current_question_index >= -1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quiz_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.quiz_sessions(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  joined_at timestamptz not null default now()
);

create table if not exists public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.quiz_participants(id) on delete cascade,
  question_id text not null check (char_length(question_id) between 1 and 80),
  response jsonb not null check (jsonb_typeof(response) = 'array'),
  is_correct boolean not null,
  points_awarded numeric(7, 2) not null default 0 check (points_awarded >= 0),
  answered_at timestamptz not null default now(),
  unique (participant_id, question_id)
);

create index if not exists quiz_sessions_teacher_created_idx
  on public.quiz_sessions (teacher_id, created_at desc);
create index if not exists quiz_participants_session_joined_idx
  on public.quiz_participants (session_id, joined_at);
create index if not exists quiz_answers_participant_idx
  on public.quiz_answers (participant_id);

alter table public.quiz_sessions enable row level security;
alter table public.quiz_participants enable row level security;
alter table public.quiz_answers enable row level security;

revoke all on public.quiz_sessions from anon, authenticated;
revoke all on public.quiz_participants from anon, authenticated;
revoke all on public.quiz_answers from anon, authenticated;

create or replace function public.set_quiz_session_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists quiz_sessions_updated_at on public.quiz_sessions;
create trigger quiz_sessions_updated_at
before update on public.quiz_sessions
for each row execute function public.set_quiz_session_updated_at();

create or replace function public.validate_quiz_participant_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  session_status text;
  participant_count integer;
begin
  select s.status into session_status
  from public.quiz_sessions s
  where s.id = new.session_id
  for update;

  if not found or session_status = 'closed' then
    raise exception 'Session is unavailable' using errcode = '23514';
  end if;

  select count(*) into participant_count
  from public.quiz_participants p
  where p.session_id = new.session_id;

  if participant_count >= 200 then
    raise exception 'Participant limit reached' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.validate_quiz_participant_insert() from public, anon, authenticated;

drop trigger if exists quiz_participants_validate_insert on public.quiz_participants;
create trigger quiz_participants_validate_insert
before insert on public.quiz_participants
for each row execute function public.validate_quiz_participant_insert();

create or replace function public.validate_quiz_answer_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  session_status text;
  question_index integer;
  quiz_payload jsonb;
  participant_session_id uuid;
begin
  select p.session_id into participant_session_id
  from public.quiz_participants p
  where p.id = new.participant_id;
  if not found then
    raise exception 'Participant is unavailable' using errcode = '23514';
  end if;

  select s.status, s.current_question_index, s.quiz
    into session_status, question_index, quiz_payload
  from public.quiz_sessions s
  where s.id = participant_session_id
  for update;

  if session_status is distinct from 'active'
    or question_index is null
    or question_index < 0
    or quiz_payload #>> array['questions', question_index::text, 'id'] is distinct from new.question_id then
    raise exception 'Question is no longer active' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.validate_quiz_answer_insert() from public, anon, authenticated;

drop trigger if exists quiz_answers_validate_insert on public.quiz_answers;
create trigger quiz_answers_validate_insert
before insert on public.quiz_answers
for each row execute function public.validate_quiz_answer_insert();

-- SOURCE: 20261115000000_ai_workspace.sql
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  mode text not null default 'assistant'
    check (mode in ('assistant', 'lesson_plan', 'open_lesson', 'tasks', 'presentation', 'document')),
  context jsonb not null default '{}'::jsonb check (jsonb_typeof(context) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  teacher_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 20000),
  status text not null default 'complete' check (status in ('complete', 'failed')),
  attachments jsonb not null default '[]'::jsonb check (jsonb_typeof(attachments) = 'array'),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);

create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (char_length(provider) between 1 and 40),
  model text not null check (char_length(model) between 1 and 120),
  operation text not null check (char_length(operation) between 1 and 80),
  status text not null check (status in ('started', 'complete', 'failed', 'cancelled')),
  usage_metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(usage_metadata) = 'object'),
  created_at timestamptz not null default now()
);

create index if not exists ai_conversations_teacher_updated_idx
  on public.ai_conversations (teacher_id, updated_at desc);
create index if not exists ai_messages_conversation_created_idx
  on public.ai_messages (conversation_id, created_at);
create index if not exists ai_messages_teacher_created_idx
  on public.ai_messages (teacher_id, created_at desc);
create index if not exists ai_usage_teacher_created_idx
  on public.ai_usage_logs (teacher_id, created_at desc);

create table if not exists public.generated_assets (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  asset_type text not null check (asset_type = 'image'),
  title text not null check (char_length(title) between 1 and 180),
  storage_path text not null unique,
  prompt text not null check (char_length(prompt) between 1 and 3000),
  model text not null check (char_length(model) between 1 and 120),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);

create index if not exists generated_assets_teacher_created_idx
  on public.generated_assets (teacher_id, created_at desc);

alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_usage_logs enable row level security;
alter table public.generated_assets enable row level security;

revoke all on public.ai_conversations, public.ai_messages, public.ai_usage_logs, public.generated_assets from anon;
grant select, insert, update, delete on public.ai_conversations to authenticated;
grant select, insert, update, delete on public.ai_messages to authenticated;
grant select, insert, update on public.ai_usage_logs to authenticated;
grant select, insert on public.generated_assets to authenticated;

drop policy if exists ai_conversations_owner_select on public.ai_conversations;
create policy ai_conversations_owner_select on public.ai_conversations
  for select to authenticated using (teacher_id = (select auth.uid()));
drop policy if exists ai_conversations_owner_insert on public.ai_conversations;
create policy ai_conversations_owner_insert on public.ai_conversations
  for insert to authenticated with check (teacher_id = (select auth.uid()));
drop policy if exists ai_conversations_owner_update on public.ai_conversations;
create policy ai_conversations_owner_update on public.ai_conversations
  for update to authenticated using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()));
drop policy if exists ai_conversations_owner_delete on public.ai_conversations;
create policy ai_conversations_owner_delete on public.ai_conversations
  for delete to authenticated using (teacher_id = (select auth.uid()));

drop policy if exists ai_messages_owner_select on public.ai_messages;
create policy ai_messages_owner_select on public.ai_messages
  for select to authenticated using (
    teacher_id = (select auth.uid())
    and exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id and c.teacher_id = (select auth.uid())
    )
  );
drop policy if exists ai_messages_owner_insert on public.ai_messages;
create policy ai_messages_owner_insert on public.ai_messages
  for insert to authenticated with check (
    teacher_id = (select auth.uid())
    and exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id and c.teacher_id = (select auth.uid())
    )
  );
drop policy if exists ai_messages_owner_update on public.ai_messages;
create policy ai_messages_owner_update on public.ai_messages
  for update to authenticated using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()));
drop policy if exists ai_messages_owner_delete on public.ai_messages;
create policy ai_messages_owner_delete on public.ai_messages
  for delete to authenticated using (teacher_id = (select auth.uid()));

drop policy if exists ai_usage_owner_select on public.ai_usage_logs;
create policy ai_usage_owner_select on public.ai_usage_logs
  for select to authenticated using (teacher_id = (select auth.uid()));
drop policy if exists ai_usage_owner_insert on public.ai_usage_logs;
create policy ai_usage_owner_insert on public.ai_usage_logs
  for insert to authenticated with check (teacher_id = (select auth.uid()));
drop policy if exists ai_usage_owner_update on public.ai_usage_logs;
create policy ai_usage_owner_update on public.ai_usage_logs
  for update to authenticated using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()));

drop policy if exists generated_assets_owner_select on public.generated_assets;
create policy generated_assets_owner_select on public.generated_assets
  for select to authenticated using (teacher_id = (select auth.uid()));
drop policy if exists generated_assets_owner_insert on public.generated_assets;
create policy generated_assets_owner_insert on public.generated_assets
  for insert to authenticated with check (teacher_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'generated-images',
  'generated-images',
  false,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

drop policy if exists generated_images_owner_select on storage.objects;
create policy generated_images_owner_select on storage.objects
  for select to authenticated using (
    bucket_id = 'generated-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
drop policy if exists generated_images_owner_insert on storage.objects;
create policy generated_images_owner_insert on storage.objects
  for insert to authenticated with check (
    bucket_id = 'generated-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
drop policy if exists generated_images_owner_update on storage.objects;
create policy generated_images_owner_update on storage.objects
  for update to authenticated using (
    bucket_id = 'generated-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  ) with check (
    bucket_id = 'generated-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
drop policy if exists generated_images_owner_delete on storage.objects;
create policy generated_images_owner_delete on storage.objects
  for delete to authenticated using (
    bucket_id = 'generated-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create or replace function public.set_ai_conversation_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists ai_conversations_updated_at on public.ai_conversations;
create trigger ai_conversations_updated_at
before update on public.ai_conversations
for each row execute function public.set_ai_conversation_updated_at();

create or replace function public.start_ai_usage(
  p_teacher_id uuid,
  p_provider text,
  p_model text,
  p_operation text,
  p_usage_metadata jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  authenticated_teacher_id uuid := auth.uid();
  recent_count integer;
  usage_id uuid;
begin
  if authenticated_teacher_id is null or p_teacher_id is distinct from authenticated_teacher_id then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(authenticated_teacher_id::text, 0)
  );

  select count(*) into recent_count
  from public.ai_usage_logs
  where teacher_id = authenticated_teacher_id
    and created_at >= pg_catalog.now() - interval '1 minute';

  if recent_count >= 10 then
    raise exception 'AI_RATE_LIMIT' using errcode = 'P0001';
  end if;

  insert into public.ai_usage_logs (
    teacher_id, provider, model, operation, status, usage_metadata
  ) values (
    authenticated_teacher_id, p_provider, p_model, p_operation, 'started',
    coalesce(p_usage_metadata, '{}'::jsonb)
  ) returning id into usage_id;

  return usage_id;
end;
$$;

revoke all on function public.start_ai_usage(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.start_ai_usage(uuid, text, text, text, jsonb) to authenticated;

-- SOURCE: 20261115010000_ai_usage_storage_repair.sql
do $$
begin
  if to_regclass('public.ai_usage_logs') is null then
    raise exception 'Apply 20261115000000_ai_workspace.sql first: public.ai_usage_logs is missing.';
  end if;
  if to_regclass('public.generated_assets') is null then
    raise exception 'Apply 20261115000000_ai_workspace.sql first: public.generated_assets is missing.';
  end if;
end;
$$;

create index if not exists ai_usage_teacher_created_idx
  on public.ai_usage_logs (teacher_id, created_at desc);
create index if not exists generated_assets_teacher_created_idx
  on public.generated_assets (teacher_id, created_at desc);

alter table public.ai_usage_logs enable row level security;
alter table public.generated_assets enable row level security;

revoke all on public.ai_usage_logs, public.generated_assets from anon;
grant select, insert, update on public.ai_usage_logs to authenticated;
grant select, insert on public.generated_assets to authenticated;

drop policy if exists ai_usage_owner_select on public.ai_usage_logs;
create policy ai_usage_owner_select on public.ai_usage_logs
  for select to authenticated using (teacher_id = (select auth.uid()));
drop policy if exists ai_usage_owner_insert on public.ai_usage_logs;
create policy ai_usage_owner_insert on public.ai_usage_logs
  for insert to authenticated with check (teacher_id = (select auth.uid()));
drop policy if exists ai_usage_owner_update on public.ai_usage_logs;
create policy ai_usage_owner_update on public.ai_usage_logs
  for update to authenticated using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()));

drop policy if exists generated_assets_owner_select on public.generated_assets;
create policy generated_assets_owner_select on public.generated_assets
  for select to authenticated using (teacher_id = (select auth.uid()));
drop policy if exists generated_assets_owner_insert on public.generated_assets;
create policy generated_assets_owner_insert on public.generated_assets
  for insert to authenticated with check (
    teacher_id = (select auth.uid())
    and split_part(storage_path, '/', 1) = (select auth.uid()::text)
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'generated-images',
  'generated-images',
  false,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

drop policy if exists generated_images_owner_select on storage.objects;
create policy generated_images_owner_select on storage.objects
  for select to authenticated using (
    bucket_id = 'generated-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
drop policy if exists generated_images_owner_insert on storage.objects;
create policy generated_images_owner_insert on storage.objects
  for insert to authenticated with check (
    bucket_id = 'generated-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
drop policy if exists generated_images_owner_update on storage.objects;
create policy generated_images_owner_update on storage.objects
  for update to authenticated using (
    bucket_id = 'generated-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  ) with check (
    bucket_id = 'generated-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
drop policy if exists generated_images_owner_delete on storage.objects;
create policy generated_images_owner_delete on storage.objects
  for delete to authenticated using (
    bucket_id = 'generated-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create or replace function public.start_ai_usage(
  p_teacher_id uuid,
  p_provider text,
  p_model text,
  p_operation text,
  p_usage_metadata jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  authenticated_teacher_id uuid := auth.uid();
  recent_count integer;
  usage_id uuid;
begin
  if authenticated_teacher_id is null or p_teacher_id is distinct from authenticated_teacher_id then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(authenticated_teacher_id::text, 0)
  );

  select count(*) into recent_count
  from public.ai_usage_logs
  where teacher_id = authenticated_teacher_id
    and created_at >= pg_catalog.now() - interval '1 minute';

  if recent_count >= 10 then
    raise exception 'AI_RATE_LIMIT' using errcode = 'P0001';
  end if;

  insert into public.ai_usage_logs (
    teacher_id, provider, model, operation, status, usage_metadata
  ) values (
    authenticated_teacher_id, p_provider, p_model, p_operation, 'started',
    coalesce(p_usage_metadata, '{}'::jsonb)
  ) returning id into usage_id;

  return usage_id;
end;
$$;

revoke all on function public.start_ai_usage(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.start_ai_usage(uuid, text, text, text, jsonb) to authenticated;

notify pgrst, 'reload schema';

-- SOURCE: 20261115020000_platform_workspace.sql
do $$
begin
  if to_regclass('public.ai_usage_logs') is null then
    raise exception 'Apply 20261115000000_ai_workspace.sql first: public.ai_usage_logs is missing.';
  end if;
  if to_regclass('auth.users') is null then
    raise exception 'Supabase Auth is required: auth.users is missing.';
  end if;
  if to_regclass('storage.objects') is null or to_regclass('storage.buckets') is null then
    raise exception 'Supabase Storage is required: storage.objects and storage.buckets must exist.';
  end if;
  if not exists (
    select 1
    from pg_catalog.pg_class c
    where c.oid = to_regclass('storage.objects')
      and c.relrowsecurity
  ) then
    raise exception 'Supabase Storage RLS must be enabled on storage.objects.';
  end if;
end;
$$;

do $$
declare
  incompatible_columns text;
  unexpected_policies text;
begin
  if to_regclass('public.profiles') is not null then
    select pg_catalog.string_agg(
      pg_catalog.format('%I expected %s, found %s', expected.column_name, expected.udt_name, actual.udt_name),
      ', ' order by expected.column_name
    )
    into incompatible_columns
    from (
      values
        ('id', 'uuid'),
        ('full_name', 'text'),
        ('avatar_path', 'text'),
        ('role', 'text'),
        ('locale', 'text'),
        ('theme', 'text'),
        ('notification_preferences', 'jsonb'),
        ('created_at', 'timestamptz'),
        ('updated_at', 'timestamptz'),
        ('last_activity_at', 'timestamptz'),
        ('user_id', 'uuid'),
        ('email', 'text')
    ) as expected(column_name, udt_name)
    join information_schema.columns actual
      on actual.table_schema = 'public'
     and actual.table_name = 'profiles'
     and actual.column_name = expected.column_name
    where actual.udt_name <> expected.udt_name;

    if incompatible_columns is not null then
      raise exception 'Incompatible existing public.profiles columns: %. Resolve the schema manually before applying this migration.', incompatible_columns;
    end if;
  end if;

  select pg_catalog.string_agg(
    pg_catalog.format('%I.%I (%s)', p.tablename, p.policyname, p.permissive),
    ', ' order by p.tablename, p.policyname
  )
  into unexpected_policies
  from pg_catalog.pg_policies p
  where p.schemaname = 'public'
    and p.tablename in (
      'profiles',
      'user_documents',
      'support_conversations',
      'support_messages',
      'notifications',
      'activity_logs',
      'platform_settings'
    )
    and not exists (
      select 1
      from (
        values
          ('profiles', 'profiles_owner_or_admin_select'),
          ('profiles', 'profiles_owner_select'),
          ('profiles', 'profiles_owner_update'),
          ('profiles', 'profiles_recovery_admin_select'),
          ('user_documents', 'user_documents_owner_all'),
          ('support_conversations', 'support_conversations_member_select'),
          ('support_conversations', 'support_conversations_owner_insert'),
          ('support_conversations', 'support_conversations_admin_update'),
          ('support_messages', 'support_messages_member_select'),
          ('support_messages', 'support_messages_member_insert'),
          ('support_messages', 'support_messages_member_read_update'),
          ('notifications', 'notifications_owner_select'),
          ('notifications', 'notifications_owner_update'),
          ('activity_logs', 'activity_logs_owner_or_admin_select'),
          ('platform_settings', 'platform_settings_authenticated_select'),
          ('platform_settings', 'platform_settings_super_admin_write'),
          ('platform_settings', 'platform_settings_admin_select')
      ) as expected(table_name, policy_name)
      where expected.table_name = p.tablename
        and expected.policy_name = p.policyname
    );

  if unexpected_policies is not null then
    raise exception 'Unexpected existing public-table RLS policies: %. Review them before applying this migration; no unknown policy was removed.', unexpected_policies;
  end if;
end;
$$;

do $$
declare
  policy_row record;
  qual_normalized text;
  check_normalized text;
  helper_is_safe boolean;
begin
  if to_regclass('public.profiles') is null then
    return;
  end if;

  for policy_row in
    select p.polname,
           p.polcmd,
           p.polpermissive,
           p.polroles,
           pg_catalog.pg_get_expr(p.polqual, p.polrelid) as using_expression,
           pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) as check_expression
    from pg_catalog.pg_policy p
    where p.polrelid = 'public.profiles'::regclass
      and p.polname in (
        'profiles_owner_select',
        'profiles_owner_update',
        'profiles_recovery_admin_select',
        'profiles_owner_or_admin_select'
      )
  loop
    if not policy_row.polpermissive
      or policy_row.polroles <> array['authenticated'::regrole::oid] then
      raise exception 'Known profiles policy % has unexpected permissiveness or role targets.', policy_row.polname;
    end if;

    qual_normalized := pg_catalog.lower(coalesce(policy_row.using_expression, ''));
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
      qual_normalized,
      'public[.]profiles_is_platform_admin[(][)]([[:space:]]+as[[:space:]]+[a-z0-9_]+)?',
      'platform_admin',
      'g'
    );
    qual_normalized := pg_catalog.regexp_replace(
      qual_normalized,
      'public[.]is_platform_admin[(][)]([[:space:]]+as[[:space:]]+[a-z0-9_]+)?',
      'platform_admin',
      'g'
    );
    qual_normalized := pg_catalog.regexp_replace(
      qual_normalized,
      '(^|[^a-z0-9_.])profiles_is_platform_admin[(][)]([[:space:]]+as[[:space:]]+[a-z0-9_]+)?',
      '\1platform_admin',
      'g'
    );
    qual_normalized := pg_catalog.regexp_replace(
      qual_normalized,
      '(^|[^a-z0-9_.])is_platform_admin[(][)]([[:space:]]+as[[:space:]]+[a-z0-9_]+)?',
      '\1platform_admin',
      'g'
    );
    qual_normalized := pg_catalog.regexp_replace(
      qual_normalized,
      '(^|[^a-z0-9_])select[[:space:]]+',
      '\1',
      'g'
    );
    qual_normalized := pg_catalog.regexp_replace(
      qual_normalized,
      '[[:space:]()"]',
      '',
      'g'
    );
    qual_normalized := pg_catalog.replace(qual_normalized, '::uuid', '');

    check_normalized := pg_catalog.lower(coalesce(policy_row.check_expression, ''));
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
      check_normalized,
      '[[:space:]()"]',
      '',
      'g'
    );
    check_normalized := pg_catalog.replace(check_normalized, '::uuid', '');

    if policy_row.polname = 'profiles_owner_select'
      and (policy_row.polcmd <> 'r'
        or qual_normalized <> 'id=owner_uid'
        or policy_row.check_expression is not null) then
      raise exception 'profiles_owner_select is not the expected authenticated owner-only SELECT policy.';
    elsif policy_row.polname = 'profiles_owner_update'
      and (policy_row.polcmd <> 'w'
        or qual_normalized <> 'id=owner_uid'
        or check_normalized <> 'id=owner_uid') then
      raise exception 'profiles_owner_update is not the expected authenticated owner-only UPDATE policy.';
    elsif policy_row.polname = 'profiles_recovery_admin_select'
      and (policy_row.polcmd <> 'r'
        or qual_normalized <> 'platform_admin'
        or policy_row.check_expression is not null) then
      raise exception 'profiles_recovery_admin_select does not use the verified admin helper.';
    elsif policy_row.polname = 'profiles_owner_or_admin_select'
      and (policy_row.polcmd <> 'r'
        or qual_normalized <> 'id=owner_uidorplatform_admin'
        or policy_row.check_expression is not null) then
      raise exception 'profiles_owner_or_admin_select has an unexpected predicate.';
    end if;
  end loop;

  if exists (
    select 1
    from pg_catalog.pg_proc p
    where p.oid = pg_catalog.to_regprocedure('public.profiles_is_platform_admin()')
  ) or exists (
    select 1
    from pg_catalog.pg_policy p
    where p.polrelid = 'public.profiles'::regclass
      and p.polname = 'profiles_recovery_admin_select'
  ) then
    select exists (
      select 1
      from pg_catalog.pg_proc p
      join pg_catalog.pg_language l on l.oid = p.prolang
      where p.oid = pg_catalog.to_regprocedure('public.profiles_is_platform_admin()')
        and l.lanname = 'sql'
        and p.prorettype = 'boolean'::regtype
        and p.provolatile = 's'
        and p.prosecdef
        and pg_catalog.pg_get_userbyid(p.proowner) = 'postgres'
        and coalesce((
          select count(*) = 1 and pg_catalog.bool_and(cfg.option_value in ('', '""'))
          from pg_catalog.pg_options_to_table(p.proconfig) cfg
          where cfg.option_name = 'search_path'
        ), false)
        and pg_catalog.lower(pg_catalog.btrim(
          pg_catalog.regexp_replace(p.prosrc, '[[:space:]]+', ' ', 'g')
        )) = 'select exists ( select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in (''admin'', ''super_admin'') );'
        and pg_catalog.has_function_privilege(
          'authenticated', p.oid, 'EXECUTE'
        )
        and not pg_catalog.has_function_privilege(
          'anon', p.oid, 'EXECUTE'
        )
        and not pg_catalog.has_function_privilege(
          'service_role', p.oid, 'EXECUTE'
        )
    ) into helper_is_safe;

    if not helper_is_safe then
      raise exception 'profiles_is_platform_admin() is missing or does not have the expected definition, SECURITY DEFINER settings, search_path, owner, or EXECUTE privileges.';
    end if;
  end if;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  avatar_path text,
  role text not null default 'teacher',
  locale text not null default 'kk',
  theme text not null default 'light',
  notification_preferences jsonb not null default '{"new_messages":true,"admin_replies":true,"system":true}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_activity_at timestamptz
);

alter table public.profiles add column if not exists id uuid;
alter table public.profiles add column if not exists full_name text not null default '';
alter table public.profiles add column if not exists avatar_path text;
alter table public.profiles add column if not exists role text not null default 'teacher';
alter table public.profiles add column if not exists locale text not null default 'kk';
alter table public.profiles add column if not exists theme text not null default 'light';
alter table public.profiles add column if not exists notification_preferences jsonb not null default '{"new_messages":true,"admin_replies":true,"system":true}'::jsonb;
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();
alter table public.profiles add column if not exists last_activity_at timestamptz;

do $$
declare
  unexpected_roles text;
begin
  select pg_catalog.string_agg(
    coalesce(profile_role, '<NULL>'),
    ', ' order by coalesce(profile_role, '<NULL>')
  )
  into unexpected_roles
  from (
    select distinct role::text as profile_role
    from public.profiles
    where role is null
       or role::text not in ('super_admin', 'admin', 'teacher')
  ) invalid_roles;

  if unexpected_roles is not null then
    raise exception 'Unexpected existing profiles.role values: %. Map these roles explicitly before rerunning this migration.', unexpected_roles;
  end if;
end;
$$;

do $$
declare
  role_chk_def text;
  normalized_role_chk text;
  role_chk_type text;
begin
  if exists (
    select 1
    from pg_catalog.pg_constraint c
    where c.conrelid = 'public.profiles'::regclass
      and c.contype = 'c'
      and c.conname <> 'profiles_role_check'
      and pg_catalog.pg_get_constraintdef(c.oid, false) ~* '(^|[^a-z_])role([^a-z_]|$)'
  ) then
    raise exception 'An additional CHECK constraint references profiles.role. Review it manually; no unknown constraint will be removed.';
  end if;

  select c.contype::text, pg_catalog.pg_get_constraintdef(c.oid, false)
  into role_chk_type, role_chk_def
  from pg_catalog.pg_constraint c
  where c.conrelid = 'public.profiles'::regclass
    and c.conname = 'profiles_role_check';

  if role_chk_def is not null then
    if role_chk_type <> 'c' then
      raise exception 'profiles_role_check exists but is not a CHECK constraint.';
    end if;

    normalized_role_chk := pg_catalog.lower(
      pg_catalog.regexp_replace(
        pg_catalog.regexp_replace(role_chk_def, '[[:space:]()]', '', 'g'),
        '::text',
        '',
        'g'
      )
    );
    if normalized_role_chk is distinct from
       'checkrole=anyarray[''super_admin'',''admin'',''teacher'']' then
      raise exception 'Existing profiles_role_check has an incompatible definition: %. Resolve it manually; this migration will not remove it.', role_chk_def;
    end if;
  else
    alter table public.profiles add constraint profiles_role_check
      check (role in ('super_admin', 'admin', 'teacher')) not valid;
  end if;
end;
$$;

alter table public.profiles alter column role set default 'teacher';
alter table public.profiles alter column role set not null;

create or replace function public.profile_set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'Profile ID cannot be changed'
      using errcode = '42501';
  end if;

  if new.role is distinct from old.role
     and auth.role() is distinct from 'service_role'
     and session_user <> 'postgres' then
    raise exception 'Only service_role or postgres may change profile roles'
      using errcode = '42501';
  end if;

  if row(
    new.full_name,
    new.avatar_path,
    new.role,
    new.locale,
    new.theme,
    new.notification_preferences,
    new.created_at,
    new.last_activity_at
  ) is distinct from row(
    old.full_name,
    old.avatar_path,
    old.role,
    old.locale,
    old.theme,
    old.notification_preferences,
    old.created_at,
    old.last_activity_at
  ) then
    new.updated_at := pg_catalog.now();
  end if;

  return new;
end;
$$;

revoke all on function public.profile_set_updated_at() from public, anon, authenticated, service_role;
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.profile_set_updated_at();

create or replace function public.touch_profile_activity()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
begin
  if actor_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  update public.profiles
  set last_activity_at = pg_catalog.now()
  where id = actor_id;
end;
$$;

revoke all on function public.touch_profile_activity() from public, anon, authenticated, service_role;
grant execute on function public.touch_profile_activity() to authenticated;

do $$
declare
  has_legacy_user_id boolean;
  legacy_user_id_mismatch boolean;
  profile_id_attnum smallint;
  auth_id_attnum smallint;
  exact_fk_count integer;
  exact_fk_name text;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'user_id'
  ) into has_legacy_user_id;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles'
      and column_name = 'id' and data_type <> 'uuid'
  ) then
    raise exception 'profiles.id must be uuid; convert it only after planning a safe data-preserving migration.';
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles'
      and column_name = 'user_id' and data_type <> 'uuid'
  ) then
    raise exception 'profiles.user_id must be uuid before it can be copied to profiles.id.';
  end if;

  if has_legacy_user_id then
    execute 'select exists (select 1 from public.profiles where user_id is not null and id is distinct from user_id)'
      into legacy_user_id_mismatch;
    if legacy_user_id_mismatch then
      raise exception 'profiles.id conflicts with legacy profiles.user_id values. Resolve the mapping before applying this migration.';
    end if;
  end if;
  if exists (select 1 from public.profiles where id is null) then
    raise exception 'Cannot secure profiles: existing rows have NULL id values. Resolve them without changing existing profile IDs.';
  end if;

  if exists (
    select id from public.profiles
    group by id
    having count(*) > 1
  ) then
    raise exception 'Cannot secure profiles: duplicate id values exist. Resolve them before rerunning this migration.';
  end if;
  alter table public.profiles alter column id set not null;

  if not exists (
    select 1
    from pg_catalog.pg_index i
    where i.indrelid = 'public.profiles'::regclass
      and i.indisunique
      and i.indisvalid
      and i.indpred is null
      and i.indnkeyatts = 1
      and i.indkey[0] = (
        select a.attnum
        from pg_catalog.pg_attribute a
        where a.attrelid = 'public.profiles'::regclass
          and a.attname = 'id'
          and not a.attisdropped
      )
  ) then
    create unique index if not exists profiles_id_uidx on public.profiles (id);
  end if;

  select a.attnum into profile_id_attnum
  from pg_catalog.pg_attribute a
  where a.attrelid = 'public.profiles'::regclass
    and a.attname = 'id'
    and not a.attisdropped;

  select a.attnum into auth_id_attnum
  from pg_catalog.pg_attribute a
  where a.attrelid = 'auth.users'::regclass
    and a.attname = 'id'
    and not a.attisdropped;

  select count(*) into exact_fk_count
  from pg_catalog.pg_constraint c
  where c.conrelid = 'public.profiles'::regclass
    and c.contype = 'f'
    and c.confrelid = 'auth.users'::regclass
    and c.conkey = array[profile_id_attnum]::smallint[]
    and c.confkey = array[auth_id_attnum]::smallint[]
    and c.confdeltype = 'c';

  if exists (
    select 1
    from pg_catalog.pg_constraint c
    where c.conrelid = 'public.profiles'::regclass
      and c.conname = 'profiles_auth_user_fkey'
      and not (
        c.contype = 'f'
        and c.confrelid = 'auth.users'::regclass
        and c.conkey = array[profile_id_attnum]::smallint[]
        and c.confkey = array[auth_id_attnum]::smallint[]
        and c.confdeltype = 'c'
      )
  ) then
    raise exception 'profiles_auth_user_fkey exists with an incompatible definition.';
  end if;

  if exists (
    select 1
    from pg_catalog.pg_constraint c
    where c.conrelid = 'public.profiles'::regclass
      and c.contype = 'f'
      and profile_id_attnum = any(c.conkey)
      and not (
        c.confrelid = 'auth.users'::regclass
        and c.conkey = array[profile_id_attnum]::smallint[]
        and c.confkey = array[auth_id_attnum]::smallint[]
        and c.confdeltype = 'c'
      )
  ) then
    raise exception 'public.profiles has a conflicting foreign key involving id. Review constraints manually.';
  end if;

  if exact_fk_count > 1 then
    raise exception 'public.profiles has duplicate id-to-auth.users cascading foreign keys.';
  elsif exact_fk_count = 1 then
    select c.conname
    into exact_fk_name
    from pg_catalog.pg_constraint c
    where c.conrelid = 'public.profiles'::regclass
      and c.contype = 'f'
      and c.confrelid = 'auth.users'::regclass
      and c.conkey = array[profile_id_attnum]::smallint[]
      and c.confkey = array[auth_id_attnum]::smallint[]
      and c.confdeltype = 'c';

    if exact_fk_name <> 'profiles_auth_user_fkey' then
      execute pg_catalog.format(
        'alter table public.profiles rename constraint %I to profiles_auth_user_fkey',
        exact_fk_name
      );
    end if;
  end if;

  if exists (
    select 1 from public.profiles p
    left join auth.users u on u.id = p.id
    where u.id is null
  ) then
    raise exception 'profiles contains IDs without matching auth.users rows.';
  end if;
  if not exists (
    select 1 from pg_catalog.pg_constraint
    where conrelid = 'public.profiles'::regclass and conname = 'profiles_role_check'
  ) then
    alter table public.profiles add constraint profiles_role_check
      check (role in ('super_admin', 'admin', 'teacher')) not valid;
  end if;
  if not exists (
    select 1 from pg_catalog.pg_constraint
    where conrelid = 'public.profiles'::regclass and conname = 'profiles_auth_user_fkey'
  ) then
    alter table public.profiles add constraint profiles_auth_user_fkey
      foreign key (id) references auth.users(id) on delete cascade not valid;
  end if;
  alter table public.profiles validate constraint profiles_auth_user_fkey;
end;
$$;

alter table public.profiles validate constraint profiles_role_check;

create table if not exists public.user_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  document_type text not null check (char_length(document_type) between 1 and 40),
  subject text not null default '',
  content jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object'),
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check (char_length(subject) between 1 and 160),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.support_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 10000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create or replace function public.touch_support_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.support_conversations
  set updated_at = now()
  where id = new.conversation_id;
  return new;
end;
$$;

revoke all on function public.touch_support_conversation() from public, anon, authenticated, service_role;

drop trigger if exists support_message_touch_conversation on public.support_messages;
create trigger support_message_touch_conversation
after insert on public.support_messages
for each row execute function public.touch_support_conversation();

create or replace function public.create_support_conversation(
  p_subject text,
  p_body text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  created_conversation_id uuid;
  actor_id uuid := auth.uid();
begin
  if actor_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_subject, ''))) not between 1 and 160
    or char_length(trim(coalesce(p_body, ''))) not between 1 and 10000 then
    raise exception 'Invalid support message' using errcode = '22023';
  end if;

  insert into public.support_conversations (user_id, subject)
  values (actor_id, trim(p_subject))
  returning id into created_conversation_id;

  insert into public.support_messages (conversation_id, sender_id, body)
  values (created_conversation_id, actor_id, trim(p_body));

  return created_conversation_id;
end;
$$;

revoke all on function public.create_support_conversation(text, text) from public, anon, service_role;
grant execute on function public.create_support_conversation(text, text) to authenticated;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (char_length(kind) between 1 and 40),
  title text not null check (char_length(title) between 1 and 160),
  body text not null default '',
  href text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (char_length(action) between 1 and 100),
  target_user_id uuid references auth.users(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);

create table if not exists public.platform_settings (
  key text primary key check (char_length(key) between 1 and 80),
  value jsonb not null default '{}'::jsonb check (jsonb_typeof(value) = 'object'),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists user_documents_owner_updated_idx
  on public.user_documents (user_id, updated_at desc);
create index if not exists user_documents_owner_type_idx
  on public.user_documents (user_id, document_type);
create index if not exists support_conversations_owner_updated_idx
  on public.support_conversations (user_id, updated_at desc);
create index if not exists support_messages_conversation_created_idx
  on public.support_messages (conversation_id, created_at);
create index if not exists notifications_unread_idx
  on public.notifications (user_id, created_at desc) where read_at is null;
create index if not exists activity_logs_created_idx
  on public.activity_logs (created_at desc);

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('super_admin', 'admin')
  );
$$;

create or replace function public.is_platform_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'super_admin'
  );
$$;

revoke all on function public.is_platform_admin() from public, anon, service_role;
revoke all on function public.is_platform_super_admin() from public, anon, service_role;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.is_platform_super_admin() to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_proc p
    join pg_catalog.pg_language l on l.oid = p.prolang
    join pg_catalog.pg_roles owner_role on owner_role.oid = p.proowner
    where p.oid = pg_catalog.to_regprocedure('public.is_platform_admin()')
      and l.lanname = 'sql'
      and p.prorettype = 'boolean'::regtype
      and p.provolatile = 's'
      and p.prosecdef
      and (owner_role.rolsuper or owner_role.rolbypassrls)
      and coalesce((
        select count(*) = 1 and pg_catalog.bool_and(cfg.option_value in ('', '""'))
        from pg_catalog.pg_options_to_table(p.proconfig) cfg
        where cfg.option_name = 'search_path'
      ), false)
      and pg_catalog.lower(pg_catalog.btrim(
        pg_catalog.regexp_replace(p.prosrc, '[[:space:]]+', ' ', 'g')
      )) = 'select exists ( select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in (''super_admin'', ''admin'') );'
      and pg_catalog.has_function_privilege(
        'authenticated', p.oid, 'EXECUTE'
      )
      and not pg_catalog.has_function_privilege(
        'anon', p.oid, 'EXECUTE'
      )
      and not pg_catalog.has_function_privilege(
        'service_role', p.oid, 'EXECUTE'
      )
  ) then
    raise exception 'public.is_platform_admin() is not a verified RLS-safe SECURITY DEFINER helper.';
  end if;
end;
$$;

create or replace function public.get_platform_analytics(p_days integer default 7)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  day_count integer := case when p_days = 30 then 30 else 7 end;
  result jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'total_users', (select count(*) from public.profiles),
    'teacher_count', (select count(*) from public.profiles where role = 'teacher'),
    'active_users', (select count(*) from public.profiles where last_activity_at >= now() - interval '7 days'),
    'ai_requests', (select count(*) from public.ai_usage_logs),
    'document_count', (select count(*) from public.user_documents),
    'lesson_plan_count', (select count(*) from public.user_documents where document_type in ('ҚМЖ', 'КМЖ')),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'date', days.day::text,
        'users', coalesce(new_users.amount, 0),
        'requests', coalesce(ai_requests.amount, 0),
        'documents', coalesce(new_documents.amount, 0)
      ) order by days.day), '[]'::jsonb)
      from generate_series(
        current_date - (day_count - 1),
        current_date,
        interval '1 day'
      ) as days(day)
      left join (
        select created_at::date as day, count(*) as amount
        from public.profiles
        where created_at >= current_date - (day_count - 1)
        group by created_at::date
      ) new_users on new_users.day = days.day::date
      left join (
        select created_at::date as day, count(*) as amount
        from public.ai_usage_logs
        where created_at >= current_date - (day_count - 1)
        group by created_at::date
      ) ai_requests on ai_requests.day = days.day::date
      left join (
        select created_at::date as day, count(*) as amount
        from public.user_documents
        where created_at >= current_date - (day_count - 1)
        group by created_at::date
      ) new_documents on new_documents.day = days.day::date
    ),
    'recent_errors', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'operation', error_rows.operation,
        'model', error_rows.model,
        'created_at', error_rows.created_at
      ) order by error_rows.created_at desc), '[]'::jsonb)
      from (
        select operation, model, created_at
        from public.ai_usage_logs
        where status = 'failed'
        order by created_at desc
        limit 10
      ) error_rows
    ),
    'admin_actions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'action', action_rows.action,
        'created_at', action_rows.created_at,
        'actor_id', action_rows.actor_id,
        'target_user_id', action_rows.target_user_id
      ) order by action_rows.created_at desc), '[]'::jsonb)
      from (
        select action, created_at, actor_id, target_user_id
        from public.activity_logs
        order by created_at desc
        limit 10
      ) action_rows
    )
  ) into result;

  return result;
end;
$$;

revoke all on function public.get_platform_analytics(integer) from public, anon, service_role;
grant execute on function public.get_platform_analytics(integer) to authenticated;

create or replace function public.create_platform_notification(
  p_user_id uuid,
  p_kind text,
  p_title text,
  p_body text default '',
  p_href text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  notification_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if p_user_id is distinct from auth.uid() and not public.is_platform_admin() then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if char_length(coalesce(p_kind, '')) not between 1 and 40
    or char_length(coalesce(p_title, '')) not between 1 and 160
    or char_length(coalesce(p_body, '')) > 2000
    or jsonb_typeof(coalesce(p_metadata, '{}'::jsonb)) <> 'object' then
    raise exception 'Invalid notification' using errcode = '22023';
  end if;

  insert into public.notifications (user_id, kind, title, body, href, metadata)
  values (p_user_id, p_kind, p_title, coalesce(p_body, ''), p_href, coalesce(p_metadata, '{}'::jsonb))
  returning id into notification_id;
  return notification_id;
end;
$$;

revoke all on function public.create_platform_notification(uuid, text, text, text, text, jsonb)
  from public, anon, service_role;
grant execute on function public.create_platform_notification(uuid, text, text, text, text, jsonb) to authenticated;

create or replace function public.notify_platform_admins(
  p_kind text,
  p_title text,
  p_body text default '',
  p_href text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  inserted_count integer;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if not public.is_platform_admin() then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;
  if char_length(coalesce(p_kind, '')) not between 1 and 40
    or char_length(coalesce(p_title, '')) not between 1 and 160
    or char_length(coalesce(p_body, '')) > 2000
    or jsonb_typeof(coalesce(p_metadata, '{}'::jsonb)) <> 'object' then
    raise exception 'Invalid notification' using errcode = '22023';
  end if;

  insert into public.notifications (user_id, kind, title, body, href, metadata)
  select p.id, p_kind, p_title, coalesce(p_body, ''), p_href, coalesce(p_metadata, '{}'::jsonb)
  from public.profiles p
  where p.role in ('admin', 'super_admin');
  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

revoke all on function public.notify_platform_admins(text, text, text, text, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.notify_platform_admins(text, text, text, text, jsonb) to authenticated;

create or replace function public.notify_support_admins(
  p_conversation_id uuid,
  p_message_id uuid
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  conversation_subject text;
  inserted_count integer;
begin
  if actor_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select c.subject into conversation_subject
  from public.support_conversations c
  join public.support_messages m on m.conversation_id = c.id
  where c.id = p_conversation_id
    and c.user_id = actor_id
    and c.status = 'open'
    and m.id = p_message_id
    and m.sender_id = actor_id
    and m.created_at >= pg_catalog.now() - interval '5 minutes';

  if not found then
    raise exception 'Support message unavailable' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_message_id::text, 0)
  );

  insert into public.notifications (user_id, kind, title, body, href, metadata)
  select
    p.id,
    'support_message',
    'Қолдау орталығында жаңа хабарлама',
    conversation_subject,
    '/admin?tab=support&conversation=' || p_conversation_id::text,
    pg_catalog.jsonb_build_object(
      'conversationId', p_conversation_id,
      'messageId', p_message_id
    )
  from public.profiles p
  where p.role in ('admin', 'super_admin')
    and not exists (
      select 1
      from public.notifications n
      where n.user_id = p.id
        and n.kind = 'support_message'
        and n.metadata ->> 'messageId' = p_message_id::text
    );

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

revoke all on function public.notify_support_admins(uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.notify_support_admins(uuid, uuid) to authenticated;

create or replace function public.sync_profile_from_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_role text := 'teacher';
  profile_name text;
  insert_columns text := 'id, full_name, role, last_activity_at';
  insert_values text;
  has_legacy_user_id boolean;
  has_legacy_email boolean;
  email_update_clause text := '';
begin
  if tg_op = 'UPDATE' then
    select p.role into selected_role
    from public.profiles p
    where p.id = new.id;
    selected_role := coalesce(selected_role, 'teacher');
  end if;

  profile_name := coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), '');
  has_legacy_user_id := exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'user_id'
  );
  has_legacy_email := exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'email'
  );

  if has_legacy_user_id then
    insert_columns := insert_columns || ', user_id';
  end if;
  if has_legacy_email then
    insert_columns := insert_columns || ', email';
    email_update_clause := ', email = excluded.email';
  end if;

  insert_values := pg_catalog.format('%L, %L, %L, %L', new.id, profile_name, selected_role, pg_catalog.now());
  if has_legacy_user_id then
    insert_values := insert_values || pg_catalog.format(', %L', new.id);
  end if;
  if has_legacy_email then
    insert_values := insert_values || pg_catalog.format(', %L', new.email);
  end if;

  execute pg_catalog.format($query$
    insert into public.profiles (%s)
    values (%s)
    on conflict (id) do update set
      role = excluded.role,
      full_name = case
        when public.profiles.full_name = '' then excluded.full_name
        else public.profiles.full_name
      end,
      updated_at = pg_catalog.now()%s
  $query$, insert_columns, insert_values, email_update_clause);

  return new;
end;
$$;

revoke all on function public.sync_profile_from_auth_user()
  from public, anon, authenticated, service_role;

drop trigger if exists sync_profile_after_auth_user_change on auth.users;
create trigger sync_profile_after_auth_user_change
after insert or update of email, email_confirmed_at on auth.users
for each row execute function public.sync_profile_from_auth_user();

do $$
declare
  insert_columns text := 'id, full_name, role, last_activity_at';
  select_values text := $values$
    u.id,
    coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), ''),
    'teacher',
    pg_catalog.now()
  $values$;
  email_update_clause text := '';
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'user_id'
  ) then
    insert_columns := insert_columns || ', user_id';
    select_values := select_values || ', u.id';
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'email'
  ) then
    insert_columns := insert_columns || ', email';
    select_values := select_values || ', u.email';
    email_update_clause := ', email = excluded.email';
  end if;

  execute pg_catalog.format($query$
    insert into public.profiles (%s)
    select %s from auth.users u
    on conflict (id) do update set
      full_name = case
        when public.profiles.full_name = '' then excluded.full_name
        else public.profiles.full_name
      end,
      updated_at = pg_catalog.now()%s
  $query$, insert_columns, select_values, email_update_clause);
end;
$$;

alter table public.profiles enable row level security;
alter table public.user_documents enable row level security;
alter table public.support_conversations enable row level security;
alter table public.support_messages enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;
alter table public.platform_settings enable row level security;

revoke all on public.profiles, public.user_documents, public.support_conversations,
  public.support_messages, public.notifications, public.activity_logs, public.platform_settings
  from public, anon, authenticated;

do $$
declare
  profile_column record;
begin
  for profile_column in
    select a.attname
    from pg_catalog.pg_attribute a
    where a.attrelid = 'public.profiles'::regclass
      and a.attnum > 0
      and not a.attisdropped
  loop
    execute pg_catalog.format(
      'revoke select (%1$I), insert (%1$I), update (%1$I), references (%1$I) on table public.profiles from public, anon, authenticated',
      profile_column.attname
    );
  end loop;
end;
$$;

grant select on public.profiles to authenticated;
grant update (full_name, avatar_path, locale, theme, notification_preferences)
  on public.profiles to authenticated;
grant select, insert, update, delete on public.user_documents to authenticated;
grant select, insert, update on public.support_conversations to authenticated;
grant select, insert on public.support_messages to authenticated;
grant update (read_at) on public.support_messages to authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant select on public.activity_logs, public.platform_settings to authenticated;
grant insert, update, delete on public.platform_settings to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_policy p
    where p.polrelid = 'public.profiles'::regclass
      and p.polname in ('profiles_owner_select', 'profiles_recovery_admin_select')
    group by p.polrelid
    having count(distinct p.polname) = 2
  ) and not exists (
    select 1
    from pg_catalog.pg_policy p
    where p.polrelid = 'public.profiles'::regclass
      and p.polname = 'profiles_owner_or_admin_select'
  ) then
    if pg_catalog.to_regprocedure('public.profiles_is_platform_admin()') is not null then
      execute 'create policy profiles_owner_or_admin_select on public.profiles
        for select to authenticated using (
          id = (select auth.uid()) or (select public.profiles_is_platform_admin())
        )';
    elsif pg_catalog.to_regprocedure('public.is_platform_admin()') is not null then
      execute 'create policy profiles_owner_or_admin_select on public.profiles
        for select to authenticated using (
          id = (select auth.uid()) or (select public.is_platform_admin())
        )';
    else
      raise exception 'No verified platform-admin function is available for the profiles SELECT policy.';
    end if;
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_policy p
    where p.polrelid = 'public.profiles'::regclass
      and p.polname = 'profiles_owner_update'
  ) then
    create policy profiles_owner_update on public.profiles
      for update to authenticated using (id = (select auth.uid()))
      with check (id = (select auth.uid()));
  end if;
end;
$$;

drop policy if exists user_documents_owner_all on public.user_documents;
create policy user_documents_owner_all on public.user_documents
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists support_conversations_member_select on public.support_conversations;
create policy support_conversations_member_select on public.support_conversations
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_platform_admin()));
drop policy if exists support_conversations_owner_insert on public.support_conversations;
create policy support_conversations_owner_insert on public.support_conversations
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists support_conversations_admin_update on public.support_conversations;
create policy support_conversations_admin_update on public.support_conversations
  for update to authenticated using ((select public.is_platform_admin()))
  with check ((select public.is_platform_admin()));

drop policy if exists support_messages_member_select on public.support_messages;
create policy support_messages_member_select on public.support_messages
  for select to authenticated using (
    exists (
      select 1 from public.support_conversations c
      where c.id = conversation_id
        and (c.user_id = (select auth.uid()) or (select public.is_platform_admin()))
    )
  );
drop policy if exists support_messages_member_insert on public.support_messages;
create policy support_messages_member_insert on public.support_messages
  for insert to authenticated with check (
    sender_id = (select auth.uid())
    and exists (
      select 1 from public.support_conversations c
      where c.id = conversation_id
        and c.status = 'open'
        and (c.user_id = (select auth.uid()) or (select public.is_platform_admin()))
    )
  );
drop policy if exists support_messages_member_read_update on public.support_messages;
create policy support_messages_member_read_update on public.support_messages
  for update to authenticated using (
    exists (
      select 1 from public.support_conversations c
      where c.id = conversation_id
        and (c.user_id = (select auth.uid()) or (select public.is_platform_admin()))
        and sender_id <> (select auth.uid())
    )
  ) with check (
    exists (
      select 1 from public.support_conversations c
      where c.id = conversation_id
        and (c.user_id = (select auth.uid()) or (select public.is_platform_admin()))
        and sender_id <> (select auth.uid())
    )
  );

drop policy if exists notifications_owner_select on public.notifications;
create policy notifications_owner_select on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists notifications_owner_update on public.notifications;
create policy notifications_owner_update on public.notifications
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists activity_logs_owner_or_admin_select on public.activity_logs;
create policy activity_logs_owner_or_admin_select on public.activity_logs
  for select to authenticated using (
    actor_id = (select auth.uid()) or target_user_id = (select auth.uid())
    or (select public.is_platform_admin())
  );

drop policy if exists platform_settings_super_admin_write on public.platform_settings;
create policy platform_settings_super_admin_write on public.platform_settings
  for all to authenticated using ((select public.is_platform_super_admin()))
  with check ((select public.is_platform_super_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'user-avatars',
  'user-avatars',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

drop policy if exists user_avatars_owner_select on storage.objects;
create policy user_avatars_owner_select on storage.objects
  for select to authenticated using (
    bucket_id = 'user-avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
drop policy if exists user_avatars_owner_insert on storage.objects;
create policy user_avatars_owner_insert on storage.objects
  for insert to authenticated with check (
    bucket_id = 'user-avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
drop policy if exists user_avatars_owner_update on storage.objects;
create policy user_avatars_owner_update on storage.objects
  for update to authenticated using (
    bucket_id = 'user-avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  ) with check (
    bucket_id = 'user-avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
drop policy if exists user_avatars_owner_delete on storage.objects;
create policy user_avatars_owner_delete on storage.objects
  for delete to authenticated using (
    bucket_id = 'user-avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists platform_settings_authenticated_select on public.platform_settings;
drop policy if exists platform_settings_admin_select on public.platform_settings;
create policy platform_settings_admin_select on public.platform_settings
  for select to authenticated using ((select public.is_platform_admin()));

drop policy if exists generated_images_private_guard_select on storage.objects;
create policy generated_images_private_guard_select on storage.objects
  as restrictive for select to public using (
    bucket_id <> 'generated-images'
    or (
      bucket_id = 'generated-images'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );
drop policy if exists generated_images_private_guard_insert on storage.objects;
create policy generated_images_private_guard_insert on storage.objects
  as restrictive for insert to public with check (
    bucket_id <> 'generated-images'
    or (
      bucket_id = 'generated-images'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );
drop policy if exists generated_images_private_guard_update on storage.objects;
create policy generated_images_private_guard_update on storage.objects
  as restrictive for update to public
  using (
    bucket_id <> 'generated-images'
    or (
      bucket_id = 'generated-images'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  )
  with check (
    bucket_id <> 'generated-images'
    or (
      bucket_id = 'generated-images'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );
drop policy if exists generated_images_private_guard_delete on storage.objects;
create policy generated_images_private_guard_delete on storage.objects
  as restrictive for delete to public using (
    bucket_id <> 'generated-images'
    or (
      bucket_id = 'generated-images'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );

drop policy if exists user_avatars_private_guard_select on storage.objects;
create policy user_avatars_private_guard_select on storage.objects
  as restrictive for select to public using (
    bucket_id <> 'user-avatars'
    or (
      bucket_id = 'user-avatars'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );
drop policy if exists user_avatars_private_guard_insert on storage.objects;
create policy user_avatars_private_guard_insert on storage.objects
  as restrictive for insert to public with check (
    bucket_id <> 'user-avatars'
    or (
      bucket_id = 'user-avatars'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );
drop policy if exists user_avatars_private_guard_update on storage.objects;
create policy user_avatars_private_guard_update on storage.objects
  as restrictive for update to public
  using (
    bucket_id <> 'user-avatars'
    or (
      bucket_id = 'user-avatars'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  )
  with check (
    bucket_id <> 'user-avatars'
    or (
      bucket_id = 'user-avatars'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );
drop policy if exists user_avatars_private_guard_delete on storage.objects;
create policy user_avatars_private_guard_delete on storage.objects
  as restrictive for delete to public using (
    bucket_id <> 'user-avatars'
    or (
      bucket_id = 'user-avatars'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );

notify pgrst, 'reload schema';

-- SOURCE: 20261115030000_profiles_repair.sql
-- Apply after 20261115020000_platform_workspace.sql.
-- Reconciles the existing profiles table without dropping user data.

do $$
begin
  if to_regclass('public.profiles') is null then
    raise exception 'Apply 20261115020000_platform_workspace.sql first: public.profiles is missing.';
  end if;
  if to_regprocedure('public.is_platform_admin()') is null then
    raise exception 'Apply 20261115020000_platform_workspace.sql first: public.is_platform_admin() is missing.';
  end if;
  if to_regclass('public.support_conversations') is null
    or to_regclass('public.support_messages') is null
    or to_regclass('public.notifications') is null
    or to_regclass('public.platform_settings') is null then
    raise exception 'Apply 20261115020000_platform_workspace.sql first: platform support tables are missing.';
  end if;
  if to_regclass('public.ai_usage_logs') is null then
    raise exception 'Apply 20261115000000_ai_workspace.sql first: public.ai_usage_logs is missing.';
  end if;
  if to_regclass('storage.objects') is null or to_regclass('storage.buckets') is null then
    raise exception 'Supabase Storage is required: storage.objects and storage.buckets must exist.';
  end if;
  if not exists (
    select 1
    from pg_catalog.pg_class c
    where c.oid = to_regclass('storage.objects')
      and c.relrowsecurity
  ) then
    raise exception 'Supabase Storage RLS must be enabled on storage.objects.';
  end if;
end;
$$;

alter table public.profiles add column if not exists id uuid;
alter table public.profiles add column if not exists full_name text not null default '';
alter table public.profiles add column if not exists avatar_path text;
alter table public.profiles add column if not exists role text not null default 'teacher';
alter table public.profiles add column if not exists locale text not null default 'kk';
alter table public.profiles add column if not exists theme text not null default 'light';
alter table public.profiles add column if not exists notification_preferences jsonb
  not null default '{"new_messages":true,"admin_replies":true,"system":true}'::jsonb;
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();
alter table public.profiles add column if not exists last_activity_at timestamptz;

do $$
declare
  unexpected_roles text;
begin
  select pg_catalog.string_agg(
    coalesce(profile_role, '<NULL>'),
    ', ' order by coalesce(profile_role, '<NULL>')
  )
  into unexpected_roles
  from (
    select distinct role::text as profile_role
    from public.profiles
    where role is null
       or role::text not in ('super_admin', 'admin', 'teacher')
  ) invalid_roles;

  if unexpected_roles is not null then
    raise exception 'Unexpected existing profiles.role values: %. Map these roles explicitly before rerunning this migration.', unexpected_roles;
  end if;
end;
$$;

do $$
declare
  has_legacy_user_id boolean;
  legacy_user_id_mismatch boolean;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'user_id'
  ) into has_legacy_user_id;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles'
      and column_name = 'id' and data_type <> 'uuid'
  ) then
    raise exception 'profiles.id must be uuid; convert it only after planning a safe data-preserving migration.';
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles'
      and column_name = 'user_id' and data_type <> 'uuid'
  ) then
    raise exception 'profiles.user_id must be uuid before it can be copied to profiles.id.';
  end if;

  if has_legacy_user_id then
    execute 'select exists (select 1 from public.profiles where user_id is not null and id is distinct from user_id)'
      into legacy_user_id_mismatch;
    if legacy_user_id_mismatch then
      raise exception 'profiles.id conflicts with legacy profiles.user_id values. Resolve the mapping before applying this migration.';
    end if;
  end if;
end;
$$;

do $$
begin
  if exists (select 1 from public.profiles where id is null) then
    raise exception 'Cannot repair profiles: existing rows have NULL id values. Resolve them without changing existing profile IDs.';
  end if;

  if exists (
    select id from public.profiles
    group by id
    having count(*) > 1
  ) then
    raise exception 'Cannot repair profiles: duplicate id values exist. Resolve them before rerunning this migration.';
  end if;
  alter table public.profiles alter column id set not null;

  if not exists (
    select 1
    from pg_catalog.pg_index i
    where i.indrelid = 'public.profiles'::regclass
      and i.indisunique
      and i.indisvalid
      and i.indpred is null
      and i.indnkeyatts = 1
      and i.indkey[0] = (
        select a.attnum
        from pg_catalog.pg_attribute a
        where a.attrelid = 'public.profiles'::regclass
          and a.attname = 'id'
          and not a.attisdropped
      )
  ) then
    create unique index if not exists profiles_id_uidx on public.profiles (id);
  end if;

  if exists (
    select 1 from public.profiles p
    left join auth.users u on u.id = p.id
    where u.id is null
  ) then
    raise exception 'profiles contains IDs without matching auth.users rows.';
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass and conname = 'profiles_auth_user_fkey'
  ) then
    alter table public.profiles add constraint profiles_auth_user_fkey
      foreign key (id) references auth.users(id) on delete cascade not valid;
  end if;
  alter table public.profiles validate constraint profiles_auth_user_fkey;
end;
$$;

alter table public.profiles drop constraint if exists profiles_role_check;

update public.profiles
set full_name = coalesce(full_name, ''),
    locale = coalesce(locale, 'kk'),
    theme = coalesce(theme, 'light'),
    notification_preferences = coalesce(
      notification_preferences,
      '{"new_messages":true,"admin_replies":true,"system":true}'::jsonb
    ),
    created_at = coalesce(created_at, now()),
    updated_at = coalesce(updated_at, now())
where full_name is null
   or role is null
   or locale is null
   or theme is null
   or notification_preferences is null
   or created_at is null
   or updated_at is null;

alter table public.profiles alter column full_name set default '';
alter table public.profiles alter column full_name set not null;
alter table public.profiles alter column role set default 'teacher';
alter table public.profiles alter column role set not null;
alter table public.profiles alter column locale set default 'kk';
alter table public.profiles alter column locale set not null;
alter table public.profiles alter column theme set default 'light';
alter table public.profiles alter column theme set not null;
alter table public.profiles alter column notification_preferences
  set default '{"new_messages":true,"admin_replies":true,"system":true}'::jsonb;
alter table public.profiles alter column notification_preferences set not null;
alter table public.profiles alter column created_at set default now();
alter table public.profiles alter column created_at set not null;
alter table public.profiles alter column updated_at set default now();
alter table public.profiles alter column updated_at set not null;

alter table public.profiles add constraint profiles_role_check
  check (role in ('super_admin', 'admin', 'teacher')) not valid;
alter table public.profiles validate constraint profiles_role_check;

create or replace function public.profile_set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'Profile ID cannot be changed'
      using errcode = '42501';
  end if;

  if new.role is distinct from old.role
     and auth.role() is distinct from 'service_role'
     and session_user <> 'postgres' then
    raise exception 'Only service_role or postgres may change profile roles'
      using errcode = '42501';
  end if;

  if row(
    new.full_name,
    new.avatar_path,
    new.role,
    new.locale,
    new.theme,
    new.notification_preferences,
    new.created_at,
    new.last_activity_at
  ) is distinct from row(
    old.full_name,
    old.avatar_path,
    old.role,
    old.locale,
    old.theme,
    old.notification_preferences,
    old.created_at,
    old.last_activity_at
  ) then
    new.updated_at := pg_catalog.now();
  end if;

  return new;
end;
$$;

revoke all on function public.profile_set_updated_at() from public, anon, authenticated;
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.profile_set_updated_at();

create or replace function public.touch_profile_activity()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
begin
  if actor_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  update public.profiles
  set last_activity_at = pg_catalog.now()
  where id = actor_id;
end;
$$;

revoke all on function public.touch_profile_activity() from public, anon, authenticated;
grant execute on function public.touch_profile_activity() to authenticated;

create or replace function public.sync_profile_from_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_role text := 'teacher';
  profile_name text;
  insert_columns text := 'id, full_name, role, last_activity_at';
  insert_values text;
  has_legacy_user_id boolean;
  has_legacy_email boolean;
  email_update_clause text := '';
begin
  if tg_op = 'UPDATE' then
    select p.role into selected_role
    from public.profiles p
    where p.id = new.id;
    selected_role := coalesce(selected_role, 'teacher');
  end if;

  profile_name := coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), '');
  has_legacy_user_id := exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'user_id'
  );
  has_legacy_email := exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'email'
  );

  if has_legacy_user_id then
    insert_columns := insert_columns || ', user_id';
  end if;
  if has_legacy_email then
    insert_columns := insert_columns || ', email';
    email_update_clause := ', email = excluded.email';
  end if;

  insert_values := pg_catalog.format('%L, %L, %L, %L', new.id, profile_name, selected_role, pg_catalog.now());
  if has_legacy_user_id then
    insert_values := insert_values || pg_catalog.format(', %L', new.id);
  end if;
  if has_legacy_email then
    insert_values := insert_values || pg_catalog.format(', %L', new.email);
  end if;

  execute pg_catalog.format($query$
    insert into public.profiles (%s)
    values (%s)
    on conflict (id) do update set
      role = excluded.role,
      full_name = case
        when public.profiles.full_name = '' then excluded.full_name
        else public.profiles.full_name
      end,
      updated_at = pg_catalog.now()%s
  $query$, insert_columns, insert_values, email_update_clause);

  return new;
end;
$$;

revoke all on function public.sync_profile_from_auth_user() from public, anon, authenticated;
drop trigger if exists sync_profile_after_auth_user_change on auth.users;
create trigger sync_profile_after_auth_user_change
after insert or update of email, email_confirmed_at on auth.users
for each row execute function public.sync_profile_from_auth_user();

do $$
declare
  insert_columns text := 'id, full_name, role, last_activity_at';
  select_values text := $values$
    u.id,
    coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), ''),
    'teacher',
    pg_catalog.now()
  $values$;
  email_update_clause text := '';
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'user_id'
  ) then
    insert_columns := insert_columns || ', user_id';
    select_values := select_values || ', u.id';
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'email'
  ) then
    insert_columns := insert_columns || ', email';
    select_values := select_values || ', u.email';
    email_update_clause := ', email = excluded.email';
  end if;

  execute format($query$
    insert into public.profiles (%s)
    select %s from auth.users u
    on conflict (id) do update set
      full_name = case
        when public.profiles.full_name = '' then excluded.full_name
        else public.profiles.full_name
      end,

      updated_at = pg_catalog.now()%s
  $query$, insert_columns, select_values, email_update_clause);
end;
$$;

alter table public.profiles enable row level security;
revoke all on table public.profiles from public, anon, authenticated;
do $$
declare
  profile_column record;
begin
  for profile_column in
    select a.attname
    from pg_catalog.pg_attribute a
    where a.attrelid = 'public.profiles'::regclass
      and a.attnum > 0
      and not a.attisdropped
  loop
    execute pg_catalog.format(
      'revoke update (%1$I) on table public.profiles from public, anon, authenticated',
      profile_column.attname
    );
  end loop;
end;
$$;
grant select on table public.profiles to authenticated;
grant update (full_name, avatar_path, locale, theme, notification_preferences)
  on table public.profiles to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_policy p
    where p.polrelid = 'public.profiles'::regclass
      and p.polname = 'profiles_owner_or_admin_select'
  ) and not exists (
    select 1
    from pg_catalog.pg_policy p
    where p.polrelid = 'public.profiles'::regclass
      and p.polname in ('profiles_owner_select', 'profiles_recovery_admin_select')
    group by p.polrelid
    having count(distinct p.polname) = 2
  ) then
    create policy profiles_owner_or_admin_select on public.profiles
      for select to authenticated
      using (id = (select auth.uid()) or (select public.is_platform_admin()));
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_policy p
    where p.polrelid = 'public.profiles'::regclass
      and p.polname = 'profiles_owner_update'
  ) then
    create policy profiles_owner_update on public.profiles
      for update to authenticated
      using (id = (select auth.uid()))
      with check (id = (select auth.uid()));
  end if;
end;
$$;

create or replace function public.notify_platform_admins(
  p_kind text,
  p_title text,
  p_body text default '',
  p_href text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  inserted_count integer;
begin
  if auth.uid() is null or not public.is_platform_admin() then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;
  if char_length(coalesce(p_kind, '')) not between 1 and 40
    or char_length(coalesce(p_title, '')) not between 1 and 160
    or char_length(coalesce(p_body, '')) > 2000
    or jsonb_typeof(coalesce(p_metadata, '{}'::jsonb)) <> 'object' then
    raise exception 'Invalid notification' using errcode = '22023';
  end if;

  insert into public.notifications (user_id, kind, title, body, href, metadata)
  select
    p.id,
    p_kind,
    p_title,
    coalesce(p_body, ''),
    p_href,
    coalesce(p_metadata, '{}'::jsonb)
  from public.profiles p
  where p.role in ('admin', 'super_admin');

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

revoke all on function public.notify_platform_admins(text, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.notify_platform_admins(text, text, text, text, jsonb)
  to authenticated;

create or replace function public.notify_support_admins(
  p_conversation_id uuid,
  p_message_id uuid
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  conversation_subject text;
  inserted_count integer;
begin
  if actor_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select c.subject into conversation_subject
  from public.support_conversations c
  join public.support_messages m on m.conversation_id = c.id
  where c.id = p_conversation_id
    and c.user_id = actor_id
    and c.status = 'open'
    and m.id = p_message_id
    and m.sender_id = actor_id
    and m.created_at >= pg_catalog.now() - interval '5 minutes';

  if not found then
    raise exception 'Support message unavailable' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_message_id::text, 0)
  );

  insert into public.notifications (user_id, kind, title, body, href, metadata)
  select
    p.id,
    'support_message',
    'Қолдау орталығында жаңа хабарлама',
    conversation_subject,
    '/admin?tab=support&conversation=' || p_conversation_id::text,
    pg_catalog.jsonb_build_object(
      'conversationId', p_conversation_id,
      'messageId', p_message_id
    )
  from public.profiles p
  where p.role in ('admin', 'super_admin')
    and not exists (
      select 1
      from public.notifications n
      where n.user_id = p.id
        and n.kind = 'support_message'
        and n.metadata ->> 'messageId' = p_message_id::text
    );

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

revoke all on function public.notify_support_admins(uuid, uuid) from public, anon, authenticated;
grant execute on function public.notify_support_admins(uuid, uuid) to authenticated;

drop policy if exists platform_settings_authenticated_select on public.platform_settings;
drop policy if exists platform_settings_admin_select on public.platform_settings;
create policy platform_settings_admin_select on public.platform_settings
  for select to authenticated using ((select public.is_platform_admin()));

drop policy if exists generated_images_private_guard_select on storage.objects;
create policy generated_images_private_guard_select on storage.objects
  as restrictive for select to public using (
    bucket_id <> 'generated-images'
    or (
      bucket_id = 'generated-images'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );
drop policy if exists generated_images_private_guard_insert on storage.objects;
create policy generated_images_private_guard_insert on storage.objects
  as restrictive for insert to public with check (
    bucket_id <> 'generated-images'
    or (
      bucket_id = 'generated-images'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );
drop policy if exists generated_images_private_guard_update on storage.objects;
create policy generated_images_private_guard_update on storage.objects
  as restrictive for update to public
  using (
    bucket_id <> 'generated-images'
    or (
      bucket_id = 'generated-images'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  )
  with check (
    bucket_id <> 'generated-images'
    or (
      bucket_id = 'generated-images'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );
drop policy if exists generated_images_private_guard_delete on storage.objects;
create policy generated_images_private_guard_delete on storage.objects
  as restrictive for delete to public using (
    bucket_id <> 'generated-images'
    or (
      bucket_id = 'generated-images'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );

drop policy if exists user_avatars_private_guard_select on storage.objects;
create policy user_avatars_private_guard_select on storage.objects
  as restrictive for select to public using (
    bucket_id <> 'user-avatars'
    or (
      bucket_id = 'user-avatars'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );
drop policy if exists user_avatars_private_guard_insert on storage.objects;
create policy user_avatars_private_guard_insert on storage.objects
  as restrictive for insert to public with check (
    bucket_id <> 'user-avatars'
    or (
      bucket_id = 'user-avatars'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );
drop policy if exists user_avatars_private_guard_update on storage.objects;
create policy user_avatars_private_guard_update on storage.objects
  as restrictive for update to public
  using (
    bucket_id <> 'user-avatars'
    or (
      bucket_id = 'user-avatars'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  )
  with check (
    bucket_id <> 'user-avatars'
    or (
      bucket_id = 'user-avatars'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );
drop policy if exists user_avatars_private_guard_delete on storage.objects;
create policy user_avatars_private_guard_delete on storage.objects
  as restrictive for delete to public using (
    bucket_id <> 'user-avatars'
    or (
      bucket_id = 'user-avatars'
      and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
  );

notify pgrst, 'reload schema';

-- SOURCE: 20261115040000_ensure_own_profile_rpc.sql
do $$
declare
  id_column_type text;
  user_id_column_type text;
  fk_name text;
  fk_validated boolean;
begin
  if pg_catalog.to_regclass('public.profiles') is null
    or pg_catalog.to_regclass('auth.users') is null then
    raise exception 'Apply the profiles and auth prerequisite migrations before this migration.';
  end if;

  select data_type into id_column_type
  from information_schema.columns
  where table_schema = 'public' and table_name = 'profiles' and column_name = 'id';
  if id_column_type is distinct from 'uuid' then
    raise exception 'profiles.id must exist and have type uuid before this migration.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'role'
  ) then
    raise exception 'Apply the platform profiles migration before this migration.';
  end if;
  if exists (
    select 1 from public.profiles
    where role is null or role::text not in ('super_admin', 'admin', 'teacher')
  ) then
    raise exception 'profiles.role contains NULL or unrecognized values. Inspect roles and map them explicitly before applying this migration.';
  end if;

  select data_type into user_id_column_type
  from information_schema.columns
  where table_schema = 'public' and table_name = 'profiles' and column_name = 'user_id';
  if user_id_column_type is not null and user_id_column_type <> 'uuid' then
    raise exception 'profiles.user_id must be uuid before it can be copied to profiles.id.';
  end if;

  if user_id_column_type is not null then
    if exists (
      select 1 from public.profiles
      where user_id is not null and id is distinct from user_id
    ) then
      raise exception 'profiles.id conflicts with legacy profiles.user_id values. Resolve the mapping before applying this migration.';
    end if;
  end if;

  if exists (select 1 from public.profiles where id is null) then
    raise exception 'Cannot add ensure_own_profile: profiles contains NULL id values. Resolve them without changing existing profile IDs.';
  end if;
  if exists (
    select id
    from public.profiles
    group by id
    having count(*) > 1
  ) then
    raise exception 'Cannot add ensure_own_profile: profiles contains duplicate id values. Resolve them before applying this migration.';
  end if;
  if exists (
    select 1
    from public.profiles p
    left join auth.users u on u.id = p.id
    where u.id is null
  ) then
    raise exception 'Cannot add ensure_own_profile: profiles contains IDs without matching auth.users rows.';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_index i
    where i.indrelid = 'public.profiles'::regclass
      and i.indisunique
      and i.indisvalid
      and i.indpred is null
      and i.indnkeyatts = 1
      and i.indkey[0] = (
        select a.attnum
        from pg_catalog.pg_attribute a
        where a.attrelid = 'public.profiles'::regclass
          and a.attname = 'id'
          and not a.attisdropped
      )
  ) then
    create unique index if not exists profiles_id_uidx on public.profiles (id);
  end if;

  alter table public.profiles alter column id set not null;

  select c.conname, c.convalidated
  into fk_name, fk_validated
  from pg_catalog.pg_constraint c
  where c.conrelid = 'public.profiles'::regclass
    and c.contype = 'f'
    and c.confrelid = 'auth.users'::regclass
    and c.conkey = array[(
      select a.attnum
      from pg_catalog.pg_attribute a
      where a.attrelid = 'public.profiles'::regclass
        and a.attname = 'id'
        and not a.attisdropped
    )]::smallint[]
    and c.confkey = array[(
      select a.attnum
      from pg_catalog.pg_attribute a
      where a.attrelid = 'auth.users'::regclass
        and a.attname = 'id'
        and not a.attisdropped
    )]::smallint[]
  limit 1;

  if fk_name is null then
    alter table public.profiles
      add constraint profiles_ensure_auth_user_fkey
      foreign key (id) references auth.users(id) on delete cascade not valid;
    fk_name := 'profiles_ensure_auth_user_fkey';
    fk_validated := false;
  end if;
  if not fk_validated then
    execute pg_catalog.format(
      'alter table public.profiles validate constraint %I',
      fk_name
    );
  end if;
end;
$$;

create or replace function public.ensure_own_profile()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  actor_email text;
  profile_name text;
  selected_role text := 'teacher';
  insert_columns text := 'id, full_name, role, last_activity_at';
  insert_values text;
  has_legacy_user_id boolean;
  has_legacy_email boolean;
begin
  if actor_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select u.email,
         coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), '')
  into actor_email, profile_name
  from auth.users u
  where u.id = actor_id;

  if not found then
    raise exception 'Authenticated user record is unavailable' using errcode = '42501';
  end if;

  has_legacy_user_id := exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'user_id'
  );
  has_legacy_email := exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'email'
  );

  if has_legacy_user_id then
    insert_columns := insert_columns || ', user_id';
  end if;
  if has_legacy_email then
    insert_columns := insert_columns || ', email';
  end if;

  insert_values := pg_catalog.format(
    '%L, %L, %L, %L',
    actor_id,
    profile_name,
    selected_role,
    pg_catalog.now()
  );
  if has_legacy_user_id then
    insert_values := insert_values || pg_catalog.format(', %L', actor_id);
  end if;
  if has_legacy_email then
    insert_values := insert_values || pg_catalog.format(', %L', actor_email);
  end if;

  execute pg_catalog.format(
    'insert into public.profiles (%s) values (%s) on conflict (id) do nothing',
    insert_columns,
    insert_values
  );
end;
$$;

REVOKE ALL ON FUNCTION public.ensure_own_profile() FROM PUBLIC, anon, authenticated, service_role;
grant execute on function public.ensure_own_profile() to authenticated;

notify pgrst, 'reload schema';

-- SOURCE: 20261115050000_owner_admin_assignment.sql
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

-- SOURCE: 20261115060000_notification_preferences.sql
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

-- Bootstrap compatibility: split the known super-admin ALL policy by command.
-- The runtime SELECT audit can then exclude mutation policies without weakening it.
DROP POLICY IF EXISTS platform_settings_super_admin_write ON public.platform_settings;
CREATE POLICY platform_settings_super_admin_insert ON public.platform_settings FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_platform_super_admin()));
CREATE POLICY platform_settings_super_admin_update ON public.platform_settings FOR UPDATE TO authenticated USING ((SELECT public.is_platform_super_admin())) WITH CHECK ((SELECT public.is_platform_super_admin()));
CREATE POLICY platform_settings_super_admin_delete ON public.platform_settings FOR DELETE TO authenticated USING ((SELECT public.is_platform_super_admin()));

-- SOURCE: 20261115070000_production_runtime_repair.sql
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

-- SOURCE: 20261116000000_profiles_mutation_guard.sql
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

-- SOURCE: 20261204000000_trusted_ai_usage.sql
-- Deploy with the server changes. No rows are removed and RLS remains enabled.

revoke insert, update, delete on public.ai_usage_logs from public, anon, authenticated;
-- Also revoke any legacy column-level mutation grants.
do $$
declare column_name text;
begin
  for column_name in
    select attname from pg_catalog.pg_attribute
    where attrelid = 'public.ai_usage_logs'::regclass and attnum > 0 and not attisdropped
  loop
    execute format('revoke insert (%I), update (%I) on public.ai_usage_logs from public, anon, authenticated', column_name, column_name);
  end loop;
end $$;
grant select on public.ai_usage_logs to authenticated;
grant select, insert, update on public.ai_usage_logs to service_role;
drop policy if exists ai_usage_owner_insert on public.ai_usage_logs;
drop policy if exists ai_usage_owner_update on public.ai_usage_logs;

create or replace function public.start_ai_usage(
  p_teacher_id uuid, p_provider text, p_model text, p_operation text, p_usage_metadata jsonb
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare recent_count integer; usage_id uuid;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if p_teacher_id is null then
    raise exception 'Teacher is required' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_teacher_id::text, 0));
  select count(*) into recent_count from public.ai_usage_logs
    where teacher_id = p_teacher_id and created_at >= pg_catalog.now() - interval '1 minute';
  if recent_count >= 10 then
    raise exception 'AI_RATE_LIMIT' using errcode = 'P0001';
  end if;
  insert into public.ai_usage_logs (teacher_id, provider, model, operation, status, usage_metadata)
    values (p_teacher_id, p_provider, p_model, p_operation, 'started', coalesce(p_usage_metadata, '{}'::jsonb))
    returning id into usage_id;
  return usage_id;
end $$;
revoke all on function public.start_ai_usage(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.start_ai_usage(uuid, text, text, text, jsonb) to service_role;
notify pgrst, 'reload schema';

-- SOURCE: 20261204010000_request_limits.sql
create table if not exists public.request_limit_buckets (
  bucket_key text primary key check (length(bucket_key) = 64),
  window_start timestamptz not null,
  request_count integer not null check (request_count > 0)
);
alter table public.request_limit_buckets enable row level security;
create index if not exists request_limit_buckets_expiry_idx on public.request_limit_buckets(window_start);
revoke all on public.request_limit_buckets from public, anon, authenticated;
grant select, insert, update, delete on public.request_limit_buckets to service_role;

create or replace function public.consume_request_limit(p_key text, p_limit integer)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare current_count integer; current_window timestamptz := pg_catalog.date_trunc('minute', pg_catalog.clock_timestamp());
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if p_limit < 1 or p_limit > 1000 or length(p_key) <> 64 then
    raise exception 'Invalid rate limit' using errcode = '22023';
  end if;
  insert into public.request_limit_buckets as bucket (bucket_key, window_start, request_count)
    values (p_key, current_window, 1)
  on conflict (bucket_key) do update set
    window_start = current_window,
    request_count = case when bucket.window_start = current_window then least(bucket.request_count + 1, 1001) else 1 end
  returning request_count into current_count;
  -- Opportunistic expiry; keys contain HMAC digests, never raw IPs or user IDs.
  delete from public.request_limit_buckets where window_start < current_window - interval '1 day';
  return current_count <= p_limit;
end $$;
revoke all on function public.consume_request_limit(text, integer) from public, anon, authenticated;
grant execute on function public.consume_request_limit(text, integer) to service_role;
notify pgrst, 'reload schema';

-- SOURCE: 20261204020000_document_titles.sql
-- Expand document names to fit subject + topic and copied-document suffixes.
-- No document content, permissions or policies are changed.

DO $$
DECLARE definition text;
BEGIN
  IF pg_catalog.to_regclass('public.user_documents') IS NULL THEN
    RAISE EXCEPTION 'Install the workspace schema before document title repair.';
  END IF;
  SELECT lower(regexp_replace(pg_catalog.pg_get_expr(c.conbin,c.conrelid),'[[:space:]()]','','g'))
    INTO definition FROM pg_catalog.pg_constraint c
    WHERE c.conrelid='public.user_documents'::regclass AND c.conname='user_documents_title_check' AND c.contype='c';
  IF definition IS NULL OR definition NOT IN (
    'char_lengthtitle>=1andchar_lengthtitle<=200',
    'char_lengthtitle>=1andchar_lengthtitle<=500'
  ) THEN
    RAISE EXCEPTION 'Unexpected document title constraint. Review manually.';
  END IF;
END $$;
ALTER TABLE public.user_documents DROP CONSTRAINT user_documents_title_check;
ALTER TABLE public.user_documents ADD CONSTRAINT user_documents_title_check CHECK(char_length(title) BETWEEN 1 AND 500) NOT VALID;
ALTER TABLE public.user_documents VALIDATE CONSTRAINT user_documents_title_check;
NOTIFY pgrst, 'reload schema';

COMMIT;
