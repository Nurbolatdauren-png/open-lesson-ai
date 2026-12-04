-- Deploy with the server changes. No rows are removed and RLS remains enabled.
begin;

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
commit;
