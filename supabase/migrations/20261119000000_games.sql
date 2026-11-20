begin;

-- Раздел «Ойындар»: сохранённые пользовательские игры.
-- Правильные ответы НЕ хранятся: вычисляются через classifyWord на клиенте.

do $$
begin
  if to_regclass('auth.users') is null then
    raise exception 'Supabase Auth is required: auth.users is missing.';
  end if;
end;
$$;

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  title text not null,
  settings jsonb not null default '{}'::jsonb,
  words jsonb not null default '[]'::jsonb,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

comment on table public.games is 'Сохранённые образовательные игры учителей (раздел Ойындар).';
comment on column public.games.words is 'JSON-массив {word, emoji}. Правильные ответы не хранятся.';

create index if not exists games_owner_id_idx on public.games (owner_id);
create index if not exists games_is_public_idx on public.games (is_public) where is_public = true;
create index if not exists games_created_at_idx on public.games (created_at desc);

alter table public.games enable row level security;

-- Владелец читает свои игры.
drop policy if exists games_select_own on public.games;
create policy games_select_own on public.games
  for select to authenticated
  using (owner_id = auth.uid());

-- Все (включая анонимных) читают публичные игры.
drop policy if exists games_select_public on public.games;
create policy games_select_public on public.games
  for select to anon, authenticated
  using (is_public = true);

-- Владелец создаёт игры только от своего имени.
drop policy if exists games_insert_own on public.games;
create policy games_insert_own on public.games
  for insert to authenticated
  with check (owner_id = auth.uid());

-- Владелец обновляет только свои игры.
drop policy if exists games_update_own on public.games;
create policy games_update_own on public.games
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- Владелец удаляет только свои игры.
drop policy if exists games_delete_own on public.games;
create policy games_delete_own on public.games
  for delete to authenticated
  using (owner_id = auth.uid());

-- Анонимный доступ только на чтение публичных игр.
revoke all on public.games from anon;
grant select on public.games to anon;
grant select, insert, update, delete on public.games to authenticated;

commit;
