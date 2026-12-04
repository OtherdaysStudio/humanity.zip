-- The privacy policy (Version 2): withdrawn proposals and reviews are deleted 30 days after withdrawal, as reports are. A merged change stays.
create or replace function public.close_expired_proposals() returns void language sql security invoker set search_path = public as $$
  update proposals set status = 'closed', closed_reason = 'expired', decided_at = now()
  where status = 'open' and created_at <= now() - interval '30 days';
  delete from reviews where withdrawn_at <= now() - interval '30 days';
  delete from proposals where status <> 'merged' and withdrawn_at <= now() - interval '30 days';
$$;
