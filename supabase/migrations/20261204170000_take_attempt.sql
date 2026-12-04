-- Counts and records a sign-in or account-creation attempt in one step, under a lock per (kind, ip_hash), so parallel requests cannot all pass the hourly limit. Returns true when the caller is over the limit; a refused attempt is not written.
create or replace function public.take_attempt(p_kind text, p_ip_hash text, p_max int)
returns boolean language plpgsql security invoker set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_kind || ':' || p_ip_hash, 0));
  if (select count(*) from attempts where kind = p_kind and ip_hash = p_ip_hash and at > now() - interval '1 hour') >= p_max then
    return true;
  end if;
  insert into attempts (kind, ip_hash) values (p_kind, p_ip_hash);
  return false;
end $$;
revoke execute on function public.take_attempt from public, anon, authenticated;
grant execute on function public.take_attempt to service_role;
