create table if not exists public.user_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  document_type text not null check (char_length(document_type) between 1 and 40),
  subject text not null default '',
  content jsonb not null default '{}'::jsonb,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_documents enable row level security;

alter table public.user_documents add column if not exists subject text not null default '';
alter table public.user_documents add column if not exists content jsonb not null default '{}'::jsonb;
alter table public.user_documents add column if not exists is_favorite boolean not null default false;
alter table public.user_documents add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'user_documents_content_object_check'
      and conrelid = 'public.user_documents'::regclass
  ) then
    alter table public.user_documents
      add constraint user_documents_content_object_check
      check (jsonb_typeof(content) = 'object');
  end;
end $$;

drop policy if exists user_documents_owner_all on public.user_documents;
create policy user_documents_owner_all on public.user_documents
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.user_documents to authenticated;
