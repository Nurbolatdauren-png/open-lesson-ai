-- Apply after 20261115020000_platform_workspace.sql.
-- Reconciles the existing profiles table without dropping user data.
begin;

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
commit;
commit;
