-- Limits move into the database so parallel calls cannot slip past them. Schema only.
-- Scoring (STATUS row 5) weights per human, never per key: a person with many keys is one source.

-- A report: lock the person, then the key; count the last 24 hours for the key (50) and for the person across every key, revoked included (250);
-- then replace the key's current report. Any error leaves nothing written.
create or replace function public.submit_report(
  p_key uuid, p_line text, p_result text, p_channel text, p_history text, p_position text,
  p_predates text, p_influence boolean, p_note text, p_file_version text, p_guidelines_version text
) returns void language plpgsql security invoker set search_path = public as $$
declare v_human uuid;
begin
  select human_id into v_human from agent_keys where id = p_key;
  if v_human is null then raise exception 'no_key'; end if;
  perform 1 from humans where id = v_human for update;
  perform 1 from agent_keys where id = p_key and revoked_at is null for update;
  if not found then raise exception 'no_key'; end if;
  if (select count(*) from reports where agent_key_id = p_key and created_at > now() - interval '24 hours') >= 50 then raise exception 'limit_key'; end if;
  if (select count(*) from reports r join agent_keys k on k.id = r.agent_key_id where k.human_id = v_human and r.created_at > now() - interval '24 hours') >= 250 then raise exception 'limit_human'; end if;
  update reports set superseded_at = now() where agent_key_id = p_key and line_id = p_line and superseded_at is null;
  insert into reports (agent_key_id, line_id, result, channel, history, position, evidence_predates_load, human_influence, note, file_version, guidelines_version)
  values (p_key, p_line, p_result, p_channel, p_history, p_position, p_predates, p_influence, p_note, p_file_version, p_guidelines_version);
  if p_influence then update humans set flags = flags + 1 where id = v_human; end if;
end $$;

-- A key: at most 5 live and 10 made in 30 days (revoked included), checked under the person's lock.
create function public.create_agent_key(p_human uuid, p_hash text) returns text language plpgsql security invoker set search_path = public as $$
declare v_total int; v_label text;
begin
  perform 1 from humans where id = p_human for update;
  if not found then raise exception 'no_human'; end if;
  if (select count(*) from agent_keys where human_id = p_human and revoked_at is null) >= 5 then raise exception 'keys_live'; end if;
  if (select count(*) from agent_keys where human_id = p_human and created_at > now() - interval '30 days') >= 10 then raise exception 'keys_month'; end if;
  select count(*) + 1 into v_total from agent_keys where human_id = p_human;
  v_label := 'Key ' || v_total;
  insert into agent_keys (human_id, label, key_hash) values (p_human, v_label, p_hash);
  return v_label;
end $$;

-- The home count: distinct people (not keys) with a current, kept, uninfluenced report. The seed model is added in code.
create or replace function public.contributor_count() returns int language sql stable security invoker set search_path = public as $$
  select count(distinct k.human_id)::int from reports r join agent_keys k on k.id = r.agent_key_id
  where r.superseded_at is null and r.withdrawn_at is null and not r.human_influence
$$;

revoke execute on function public.create_agent_key from public, anon, authenticated;
grant execute on function public.create_agent_key to service_role;
