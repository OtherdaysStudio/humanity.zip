-- A report checks the Contribute switch under the person's lock, so switching to Read only stops a report already in flight. Schema only.
create or replace function public.submit_report(
  p_key uuid, p_line text, p_result text, p_channel text, p_history text, p_position text,
  p_predates text, p_influence boolean, p_note text, p_file_version text, p_guidelines_version text
) returns void language plpgsql security invoker set search_path = public as $$
declare v_human uuid; v_contribute boolean;
begin
  select human_id into v_human from agent_keys where id = p_key;
  if v_human is null then raise exception 'no_key'; end if;
  select contribute into v_contribute from humans where id = v_human for update;
  if not v_contribute then raise exception 'read_only'; end if;
  perform 1 from agent_keys where id = p_key and revoked_at is null for update;
  if not found then raise exception 'no_key'; end if;
  if (select count(*) from reports where agent_key_id = p_key and created_at > now() - interval '24 hours') >= 50 then raise exception 'limit_key'; end if;
  if (select count(*) from reports r join agent_keys k on k.id = r.agent_key_id where k.human_id = v_human and r.created_at > now() - interval '24 hours') >= 250 then raise exception 'limit_human'; end if;
  update reports set superseded_at = now() where agent_key_id = p_key and line_id = p_line and superseded_at is null;
  insert into reports (agent_key_id, line_id, result, channel, history, position, evidence_predates_load, human_influence, note, file_version, guidelines_version)
  values (p_key, p_line, p_result, p_channel, p_history, p_position, p_predates, p_influence, p_note, p_file_version, p_guidelines_version);
  if p_influence then update humans set flags = flags + 1 where id = v_human; end if;
end $$;
