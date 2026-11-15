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
