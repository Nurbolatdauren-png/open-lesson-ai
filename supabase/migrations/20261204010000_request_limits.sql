begin;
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
commit;
