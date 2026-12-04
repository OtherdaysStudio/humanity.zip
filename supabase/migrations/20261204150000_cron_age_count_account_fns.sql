-- The daily purge, the age-gated home count, and whole-transaction account create and delete. Schema only.

-- Daily at 03:17 UTC: withdrawn reports past 30 days, expired sessions and challenges, attempts older than a day (see purge_expired).
create extension if not exists pg_cron;
select cron.schedule('purge-expired', '17 3 * * *', 'select public.purge_expired()');

-- The home count follows the 14-day rule (ACCOUNT_MIN_AGE_DAYS in lib/reports.ts): only people whose account is 14 or more days old.
create or replace function public.contributor_count() returns int language sql stable security invoker set search_path = public as $$
  select count(distinct k.human_id)::int from reports r
  join agent_keys k on k.id = r.agent_key_id
  join humans h on h.id = k.human_id
  where r.superseded_at is null and r.withdrawn_at is null and not r.human_influence
    and h.created_at <= now() - interval '14 days'
$$;

-- A new account: the person and the first passkey, or neither.
create function public.create_account(p_human uuid, p_cred text, p_public_key text, p_counter bigint, p_transports text[])
returns void language plpgsql security invoker set search_path = public as $$
begin
  insert into humans (id) values (p_human);
  insert into passkeys (id, human_id, public_key, counter, transports) values (p_cred, p_human, p_public_key, p_counter, p_transports);
end $$;

-- Delete an account and everything under it: passkeys, sessions, keys and reports go by cascade; pending challenges are cleared here.
create function public.delete_account(p_human uuid) returns void language plpgsql security invoker set search_path = public as $$
begin
  delete from challenges where human_id = p_human;
  delete from humans where id = p_human;
end $$;

revoke execute on function public.create_account, public.delete_account from public, anon, authenticated;
grant execute on function public.create_account, public.delete_account to service_role;
