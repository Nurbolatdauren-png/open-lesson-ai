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
    update public.profiles set id = user_id where id is null;
    if exists (
      select 1 from public.profiles
      where user_id is not null and id is distinct from user_id
    ) then
      raise exception 'profiles.id conflicts with legacy profiles.user_id values. Resolve the mapping before applying this migration.';
    end if;
  end if;

  if exists (select 1 from public.profiles where id is null) then
    raise exception 'Cannot add ensure_own_profile: profiles still contains rows with NULL id after legacy backfill.';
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
