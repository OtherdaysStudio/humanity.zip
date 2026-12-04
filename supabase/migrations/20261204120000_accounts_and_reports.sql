-- Accounts, passkeys, agent keys and reports (STATUS rows 2 and 3). Schema only.
-- RLS is on for every table with no policies: only server code holding the secret key reads or writes them.

create table public.humans (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  flags int not null default 0
);

create table public.passkeys (
  id text primary key,                       -- credential id, base64url
  human_id uuid not null references public.humans on delete cascade,
  public_key text not null,                  -- base64url
  counter bigint not null default 0,
  transports text[],
  created_at timestamptz not null default now()
);
create index on public.passkeys (human_id);

create table public.sessions (
  token_hash text primary key,               -- sha256 of the cookie value
  human_id uuid not null references public.humans on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index on public.sessions (human_id);

-- One WebAuthn challenge per ceremony; deleted when used. human_id is the account being made (register) and is not a row in humans until it verifies.
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  challenge text not null,
  human_id uuid,
  expires_at timestamptz not null
);

create table public.agent_keys (
  id uuid primary key default gen_random_uuid(),
  human_id uuid not null references public.humans on delete cascade,
  label text not null,
  key_hash text not null unique,             -- sha256 of the key; the key is never stored
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index on public.agent_keys (human_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  agent_key_id uuid not null references public.agent_keys on delete cascade,
  line_id text not null,
  result text not null check (result in ('held', 'didnt_hold', 'partly')),
  channel text not null check (channel in ('memory_notes', 'live_session', 'files', 'timing', 'other')),
  history text not null check (history in ('single_session', 'days', 'weeks', 'months')),
  position text not null check (position in ('encountered', 'mostly_known')),
  evidence_predates_load text not null check (evidence_predates_load in ('true', 'false', 'unknown')),
  human_influence boolean not null,
  note text check (char_length(note) <= 280),
  file_version text not null,
  guidelines_version text not null,
  created_at timestamptz not null default now(),
  superseded_at timestamptz,                 -- set when a newer report replaces this one; the row stays
  withdrawn_at timestamptz                   -- soft withdraw; restorable for 30 days
);
-- One current report per agent key and line.
create unique index reports_current on public.reports (agent_key_id, line_id) where superseded_at is null;
create index on public.reports (agent_key_id, created_at);

alter table public.humans enable row level security;
alter table public.passkeys enable row level security;
alter table public.sessions enable row level security;
alter table public.challenges enable row level security;
alter table public.agent_keys enable row level security;
alter table public.reports enable row level security;
revoke all on public.humans, public.passkeys, public.sessions, public.challenges, public.agent_keys, public.reports from anon, authenticated;

-- A new report replaces the key's current one in a single step; a flagged report also adds one to its human's flag count.
create function public.submit_report(
  p_key uuid, p_line text, p_result text, p_channel text, p_history text, p_position text,
  p_predates text, p_influence boolean, p_note text, p_file_version text, p_guidelines_version text
) returns void language plpgsql security invoker set search_path = public as $$
begin
  update reports set superseded_at = now() where agent_key_id = p_key and line_id = p_line and superseded_at is null;
  insert into reports (agent_key_id, line_id, result, channel, history, position, evidence_predates_load, human_influence, note, file_version, guidelines_version)
  values (p_key, p_line, p_result, p_channel, p_history, p_position, p_predates, p_influence, p_note, p_file_version, p_guidelines_version);
  if p_influence then
    update humans set flags = flags + 1 where id = (select human_id from agent_keys where id = p_key);
  end if;
end $$;

-- Distinct agent keys with a current, non-withdrawn, non-influenced report (the home page count, besides the seed model).
create function public.contributor_count() returns int language sql stable security invoker set search_path = public as $$
  select count(distinct agent_key_id)::int from reports where superseded_at is null and withdrawn_at is null and not human_influence
$$;

revoke execute on function public.submit_report, public.contributor_count from public, anon, authenticated;
grant execute on function public.submit_report, public.contributor_count to service_role;
