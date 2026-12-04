-- The 14-day rule starts on 7 December 2026 (Lovish, 2026-12-04): accounts made before then count at once.
-- Mirrors AGE_RULE_FROM and countsFrom() in lib/reports.ts.
create or replace function public.contributor_count() returns int language sql stable security invoker set search_path = public as $$
  select count(distinct k.human_id)::int from reports r
  join agent_keys k on k.id = r.agent_key_id
  join humans h on h.id = k.human_id
  where r.superseded_at is null and r.withdrawn_at is null and not r.human_influence
    and (h.created_at < timestamptz '2026-12-07 00:00:00+00' or h.created_at <= now() - interval '14 days')
$$;
