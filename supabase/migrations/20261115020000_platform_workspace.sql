do $$
begin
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

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('super_admin', 'admin', 'teacher')) not valid;
alter table public.profiles alter column role set default 'teacher';
alter table public.profiles alter column role set not null;

create or replace function public.profile_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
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

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'user_id'
  ) then
    execute 'update public.profiles set id = user_id where id is null';
  end if;

  if has_legacy_user_id then
    execute 'select exists (select 1 from public.profiles where user_id is not null and id is distinct from user_id)'
      into legacy_user_id_mismatch;
    if legacy_user_id_mismatch then
      raise exception 'profiles.id conflicts with legacy profiles.user_id values. Resolve the mapping before applying this migration.';
    end if;
  end if;
  if exists (select 1 from public.profiles where id is null) then
    raise exception 'Cannot secure profiles: existing rows have no id after legacy user_id backfill.';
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
  if exists (
    select 1 from public.profiles p
    left join auth.users u on u.id = p.id
    where u.id is null
  ) then
    raise exception 'profiles contains IDs without matching auth.users rows.';
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass and conname = 'profiles_role_check'
  ) then
    alter table public.profiles add constraint profiles_role_check
      check (role in ('super_admin', 'admin', 'teacher')) not valid;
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

revoke all on function public.touch_support_conversation() from public, anon, authenticated;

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

revoke all on function public.create_support_conversation(text, text) from public, anon;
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

revoke all on function public.is_platform_admin() from public, anon;
revoke all on function public.is_platform_super_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.is_platform_super_admin() to authenticated;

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

revoke all on function public.get_platform_analytics(integer) from public, anon;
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

revoke all on function public.create_platform_notification(uuid, text, text, text, text, jsonb) from public, anon;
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
  from public, anon, authenticated;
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

revoke all on function public.notify_support_admins(uuid, uuid) from public, anon, authenticated;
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

grant select on public.profiles to authenticated;
revoke update (id, full_name, avatar_path, role, locale, theme, notification_preferences,
  created_at, updated_at, last_activity_at) on public.profiles from public, anon, authenticated;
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

drop policy if exists profiles_owner_or_admin_select on public.profiles;
create policy profiles_owner_or_admin_select on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_platform_admin()));
drop policy if exists profiles_owner_update on public.profiles;
create policy profiles_owner_update on public.profiles
  for update to authenticated using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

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

drop policy if exists platform_settings_authenticated_select on public.platform_settings;
create policy platform_settings_authenticated_select on public.platform_settings
  for select to authenticated using (true);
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
