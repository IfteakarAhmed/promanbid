-- When a pasted RFP is deleted, the model output kept for caching is erased too. Built-in samples keep their cache.
create or replace function app_private.purge_ai_output() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.sample_key is null then update public.ai_runs set output = null, updated_at = now() where rfp_id = old.id; end if;
  return old;
end $$;
drop trigger if exists rfps_purge on rfps;
create trigger rfps_purge before delete on rfps for each row execute function app_private.purge_ai_output();
