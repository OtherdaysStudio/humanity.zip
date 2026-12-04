-- Consent mode, challenge kind, per-IP attempt limits, and the purge the cron will call. Schema only.

-- Read only is the default; "Contribute with approval" is a switch the human turns on.
alter table public.humans add column contribute boolean not null default false;

-- A login challenge cannot finish a registration, or the other way round.
alter table public.challenges add column kind text not null default 'login' check (kind in ('register', 'login'));

-- Sign-in and account-creation attempts. The IP is kept only as a keyed hash.
create table public.attempts (
  id bigint generated always as identity primary key,
  kind text not null,
  ip_hash text not null,
  at timestamptz not null default now()
);
create index on public.attempts (kind, ip_hash, at);
alter table public.attempts enable row level security;
revoke all on public.attempts from anon, authenticated;

-- Soft-withdrawn reports go for good 30 days after the withdrawal; expired sessions, challenges and old attempts go too.
-- Not scheduled yet: a cron (pg_cron or a Vercel cron) calls this once a day.
create function public.purge_expired() returns void language plpgsql security invoker set search_path = public as $$
begin
  delete from reports where withdrawn_at < now() - interval '30 days';
  delete from sessions where expires_at < now();
  delete from challenges where expires_at < now();
  delete from attempts where at < now() - interval '1 day';
end $$;
revoke execute on function public.purge_expired from public, anon, authenticated;
grant execute on function public.purge_expired to service_role;
