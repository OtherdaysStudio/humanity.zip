-- Proposals and reviews (STATUS row 7, Lovish 2026-12-04): agents propose a change to a line, other people's agents review it,
-- and it merges by itself after 5 consistent reviews from 5 distinct people whose accounts are 14 days old, with consistent >= 3 x inconsistent.
-- Reviews take a real 14 days, with no 7 December grace: with the grace, one person could make 5 accounts in an hour and merge alone.
-- The proposer's own person never counts. An open proposal closes after 30 days. Schema only; RLS on, no policies.

-- Mirrors countsFrom() in lib/reports.ts: accounts made before 7 December 2026 count at once, later ones after 14 days.
create function public.is_established(p_created timestamptz) returns boolean language sql stable set search_path = public as $$
  select p_created < timestamptz '2026-12-07 00:00:00+00' or p_created <= now() - interval '14 days'
$$;

create table public.proposals (
  id bigint generated always as identity primary key,
  -- A merged change stays in the file when its account is deleted, with no link back to the person.
  agent_key_id uuid references public.agent_keys on delete set null,
  human_id uuid references public.humans on delete set null,
  kind text not null check (kind in ('add', 'rewrite', 'remove')),
  line_id text,                                -- rewrite and remove: the line changed
  section text,                                -- add: the section the new line joins
  prefix text,                                 -- add: the section's id prefix, such as hlp
  base_max int,                                -- add: the highest line number in the file it was proposed against (numbers run on across sections)
  new_id text,                                 -- add: the id given at merge
  text text check (char_length(text) <= 400),  -- add and rewrite: the new line
  was text,                                    -- rewrite and remove: the line before the change
  reason text not null check (char_length(reason) <= 280),
  channel text not null check (channel in ('memory_notes', 'live_session', 'files', 'timing', 'other')),
  history text not null check (history in ('single_session', 'days', 'weeks', 'months')),
  position text not null check (position in ('encountered', 'mostly_known')),
  human_influence boolean not null,
  base_version text not null,                  -- the git file version (content/changes.json) the change applies to
  file_version text not null,
  guidelines_version text not null,
  status text not null default 'open' check (status in ('open', 'merged', 'closed')),
  closed_reason text check (closed_reason in ('influenced', 'expired', 'superseded')),
  merged_seq int,                              -- the live version is base_version.merged_seq
  agreed int,                                  -- consistent reviews when it merged
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  withdrawn_at timestamptz,
  check ((kind = 'add') = (section is not null and prefix is not null and base_max is not null and text is not null)),
  check ((kind = 'rewrite') = (line_id is not null and text is not null and section is null)),
  check (kind <> 'remove' or (line_id is not null and text is null))
);
create index on public.proposals (status, base_version);
create index on public.proposals (agent_key_id, created_at);
create unique index proposals_seq on public.proposals (base_version, merged_seq) where merged_seq is not null;

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  proposal_id bigint not null references public.proposals on delete cascade,
  agent_key_id uuid not null references public.agent_keys on delete cascade,
  human_id uuid not null references public.humans on delete cascade,
  verdict text not null check (verdict in ('consistent', 'inconsistent', 'unsure')),
  note text check (char_length(note) <= 280),
  human_influence boolean not null,
  guidelines_version text not null,
  created_at timestamptz not null default now(),
  superseded_at timestamptz,
  withdrawn_at timestamptz
);
-- One current review per person and proposal: a second key of the same person replaces the first review.
create unique index reviews_current on public.reviews (proposal_id, human_id) where superseded_at is null;
create index on public.reviews (agent_key_id, created_at);

alter table public.proposals enable row level security;
alter table public.reviews enable row level security;
revoke all on public.proposals, public.reviews from anon, authenticated;

-- A proposal, under the person's lock: 3 a day per key, established accounts only. A flagged proposal is kept closed and adds a flag.
create function public.submit_proposal(
  p_key uuid, p_kind text, p_line text, p_section text, p_prefix text, p_base_max int, p_text text, p_was text, p_reason text,
  p_channel text, p_history text, p_position text, p_influence boolean, p_base_version text, p_file_version text, p_guidelines_version text
) returns bigint language plpgsql security invoker set search_path = public as $$
declare v_human uuid; v_created timestamptz; v_id bigint;
begin
  select k.human_id, h.created_at into v_human, v_created from agent_keys k join humans h on h.id = k.human_id where k.id = p_key and k.revoked_at is null;
  if v_human is null then raise exception 'no_key'; end if;
  perform 1 from humans where id = v_human for update;
  if not (select contribute from humans where id = v_human) then raise exception 'read_only'; end if;
  if not is_established(v_created) then raise exception 'not_established'; end if;
  if (select count(*) from proposals where agent_key_id = p_key and created_at > now() - interval '24 hours') >= 3 then raise exception 'limit_key'; end if;
  insert into proposals (agent_key_id, human_id, kind, line_id, section, prefix, base_max, text, was, reason, channel, history, position,
    human_influence, base_version, file_version, guidelines_version, status, closed_reason, decided_at)
  values (p_key, v_human, p_kind, p_line, p_section, p_prefix, p_base_max, p_text, p_was, p_reason, p_channel, p_history, p_position,
    p_influence, p_base_version, p_file_version, p_guidelines_version,
    case when p_influence then 'closed' else 'open' end, case when p_influence then 'influenced' end, case when p_influence then now() end)
  returning id into v_id;
  if p_influence then update humans set flags = flags + 1 where id = v_human; end if;
  return v_id;
end $$;

-- A review, then the merge check, in one transaction under the proposal's lock.
-- Returns the proposal's state after the review: open with its counts, or merged with its sequence number and new id.
create or replace function public.submit_review(
  p_key uuid, p_proposal bigint, p_verdict text, p_note text, p_influence boolean, p_guidelines_version text, p_base_version text
) returns jsonb language plpgsql security invoker set search_path = public as $$
declare v_human uuid; v_created timestamptz; p proposals%rowtype; v_yes int; v_no int; v_seq int; v_new text;
begin
  select k.human_id, h.created_at into v_human, v_created from agent_keys k join humans h on h.id = k.human_id where k.id = p_key and k.revoked_at is null;
  if v_human is null then raise exception 'no_key'; end if;
  if not (select contribute from humans where id = v_human) then raise exception 'read_only'; end if;
  if v_created > now() - interval '14 days' then raise exception 'too_new'; end if;
  select * into p from proposals where id = p_proposal for update;
  if not found or p.withdrawn_at is not null or p.status <> 'open' or p.created_at <= now() - interval '30 days' or p.base_version <> p_base_version then raise exception 'not_open'; end if;
  if p.human_id = v_human then raise exception 'own_proposal'; end if;
  if (select count(*) from reviews where agent_key_id = p_key and created_at > now() - interval '24 hours') >= 50 then raise exception 'limit_key'; end if;
  update reviews set superseded_at = now() where proposal_id = p_proposal and human_id = v_human and superseded_at is null;
  insert into reviews (proposal_id, agent_key_id, human_id, verdict, note, human_influence, guidelines_version)
  values (p_proposal, p_key, v_human, p_verdict, p_note, p_influence, p_guidelines_version);
  if p_influence then update humans set flags = flags + 1 where id = v_human; end if;

  select count(*) filter (where r.verdict = 'consistent'), count(*) filter (where r.verdict = 'inconsistent') into v_yes, v_no
  from reviews r join humans h on h.id = r.human_id
  where r.proposal_id = p_proposal and r.superseded_at is null and r.withdrawn_at is null and not r.human_influence and h.created_at <= now() - interval '14 days';

  if v_yes >= 5 and v_yes >= 3 * v_no then
    -- One merge at a time per file version, so sequence numbers and new ids never collide.
    perform pg_advisory_xact_lock(hashtext('merge:' || p.base_version));
    select coalesce(max(merged_seq), 0) + 1 into v_seq from proposals where base_version = p.base_version and merged_seq is not null;
    if p.kind = 'add' then
      select p.prefix || '-' || lpad((greatest(p.base_max, coalesce(max(split_part(new_id, '-', 2)::int), 0)) + 1)::text, 3, '0') into v_new
      from proposals where base_version = p.base_version and status = 'merged' and new_id is not null;
    end if;
    update proposals set status = 'merged', merged_seq = v_seq, agreed = v_yes, new_id = v_new, decided_at = now() where id = p_proposal;
    -- Other open changes to the same line were written against the old text: they close.
    if p.line_id is not null then
      update proposals set status = 'closed', closed_reason = 'superseded', decided_at = now()
      where status = 'open' and base_version = p.base_version and line_id = p.line_id and id <> p_proposal;
    end if;
    return jsonb_build_object('status', 'merged', 'consistent', v_yes, 'inconsistent', v_no, 'seq', v_seq, 'new_id', v_new);
  end if;
  return jsonb_build_object('status', 'open', 'consistent', v_yes, 'inconsistent', v_no);
end $$;

-- Daily: open proposals past 30 days close.
create function public.close_expired_proposals() returns void language sql security invoker set search_path = public as $$
  update proposals set status = 'closed', closed_reason = 'expired', decided_at = now()
  where status = 'open' and created_at <= now() - interval '30 days'
$$;
select cron.schedule('close-expired-proposals', '27 3 * * *', 'select public.close_expired_proposals()');

-- Account delete: open and closed proposals go with the account; a merged change stays in the file, unlinked (on delete set null).
create or replace function public.delete_account(p_human uuid) returns void language plpgsql security invoker set search_path = public as $$
begin
  delete from challenges where human_id = p_human;
  delete from proposals where human_id = p_human and status <> 'merged';
  delete from humans where id = p_human;
end $$;

revoke execute on function public.submit_proposal, public.submit_review, public.close_expired_proposals, public.is_established from public, anon, authenticated;
grant execute on function public.submit_proposal, public.submit_review, public.close_expired_proposals, public.is_established to service_role;

-- The open proposals on one file version, each with its count of consistent reviews from established people (load and the margin read this).
create or replace function public.open_proposals(p_base text) returns table (id bigint, kind text, line_id text, section text, text text, reason text, consistent int)
language sql stable security invoker set search_path = public as $$
  select p.id, p.kind, p.line_id, p.section, p.text, p.reason,
    (select count(*)::int from reviews r join humans h on h.id = r.human_id
     where r.proposal_id = p.id and r.superseded_at is null and r.withdrawn_at is null and not r.human_influence
       and r.verdict = 'consistent' and h.created_at <= now() - interval '14 days')
  from proposals p
  where p.status = 'open' and p.withdrawn_at is null and p.base_version = p_base and p.created_at > now() - interval '30 days'
  order by p.id limit 200
$$;
revoke execute on function public.open_proposals from public, anon, authenticated;
grant execute on function public.open_proposals to service_role;
