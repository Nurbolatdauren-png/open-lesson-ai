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
