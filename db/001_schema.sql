-- PromanBid schema. Safe to run more than once.
create schema if not exists app_private;
revoke all on schema app_private from public;
grant usage on schema app_private to authenticated, service_role;

create table if not exists workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  plan text not null default 'free' check (plan in ('free','pro','organisation')),
  is_demo boolean not null default false,
  team jsonb not null default '[]',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  role text not null default 'user' check (role in ('viewer','user','admin')),
  display_name text not null default 'Member',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists rfps (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  visitor_id text not null default '',
  title text not null, buyer text, body text not null check (char_length(body) <= 20000),
  content_hash text not null, sample_key text,
  deadline_utc timestamptz, deadline_local text, time_zone text,
  original_deadline_utc timestamptz,
  status text not null default 'new' check (status in ('new','analysing','analysed','drafting','drafted','checking','ready','not_rfp')),
  stage_started_at timestamptz,
  modes jsonb not null default '{}', notes jsonb not null default '{}',
  calls_used int not null default 0,
  baseline_minutes int check (baseline_minutes between 1 and 10000),
  matrix_reviewed_at timestamptz,
  decision text check (decision in ('go','no_go')), decision_reason text, decided_by text, decided_at timestamptz,
  consent_at timestamptz not null default now(),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, visitor_id, content_hash)
);
create index if not exists rfps_list on rfps (workspace_id, created_at desc);
create table if not exists addenda (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  rfp_id uuid not null references rfps(id) on delete cascade,
  number int not null, body text not null check (char_length(body) <= 20000), changes jsonb not null default '[]',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (rfp_id, number)
);
create index if not exists addenda_ws on addenda (workspace_id, rfp_id);
create table if not exists requirements (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  rfp_id uuid not null references rfps(id) on delete cascade,
  ref text not null, position int not null default 0,
  type text not null check (type in ('Mandatory','Scored','Format','Submission')),
  disqualifier boolean not null default false, weight numeric,
  text text not null, source_quote text not null, location text, confidence numeric not null,
  conflicts_with jsonb not null default '[]', verified boolean not null default false,
  source text not null default 'RFP', previous_text text, reviewed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (rfp_id, ref)
);
create index if not exists requirements_ws on requirements (workspace_id, rfp_id, position);
create table if not exists evidence_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  visitor_id text not null default '',
  code text not null, title text not null, kind text not null, body text not null,
  issuer text, expires_on date, clients jsonb not null default '[]',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, visitor_id, code)
);
create index if not exists evidence_ws on evidence_items (workspace_id, code);
create table if not exists memories (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  visitor_id text not null default '',
  requirement_text text not null, answer text not null, evidence_ids jsonb not null default '[]',
  source_title text, source_buyer text, before_text text, prompt_version text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists memories_ws on memories (workspace_id, visitor_id, created_at desc);
create table if not exists answers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  rfp_id uuid not null references rfps(id) on delete cascade,
  requirement_id uuid not null unique references requirements(id) on delete cascade,
  draft text not null, evidence_ids jsonb not null default '[]', gaps jsonb not null default '[]',
  status text not null default 'draft' check (status in ('draft','needs_review','approved','rejected')),
  critic jsonb, edited boolean not null default false, prompt_version text,
  memory_id uuid references memories(id) on delete set null, from_memory boolean not null default false,
  owner text, approved_by text, approved_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists answers_ws on answers (workspace_id, rfp_id);
create table if not exists answer_versions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  answer_id uuid not null references answers(id) on delete cascade,
  author text not null, reason text not null, body text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists answer_versions_ws on answer_versions (workspace_id, answer_id, created_at);
create table if not exists approvals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  rfp_id uuid not null references rfps(id) on delete cascade,
  answer_id uuid references answers(id) on delete cascade,
  decision text not null check (decision in ('approve','edit','reject','go','no_go')),
  actor text not null, note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists approvals_ws on approvals (workspace_id, created_at desc);
create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  rfp_id uuid not null references rfps(id) on delete cascade,
  requirement_id uuid references requirements(id) on delete cascade,
  title text not null, owner text not null, due_at timestamptz, status text not null default 'open' check (status in ('open','done')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists tasks_ws on tasks (workspace_id, rfp_id, status);
create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  answer_id uuid not null references answers(id) on delete cascade,
  author text not null, body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists comments_ws on comments (workspace_id, answer_id, created_at);
create table if not exists kb_documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  title text not null, body text not null, source text not null, language text not null default 'en', version int not null default 1,
  search tsvector generated always as (to_tsvector('english', title || ' ' || body)) stored,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, title)
);
create index if not exists kb_search on kb_documents using gin (search);
create index if not exists kb_ws on kb_documents (workspace_id, title);
create table if not exists ai_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  rfp_id uuid references rfps(id) on delete set null, visitor_id text not null default '',
  agent text not null, prompt_version text not null, provider text, model text,
  input_hash text not null, output jsonb,
  tokens_in int not null default 0, tokens_out int not null default 0, latency_ms int not null default 0,
  cost_usd numeric not null default 0, status text not null, error text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists ai_runs_ws on ai_runs (workspace_id, created_at desc);
create index if not exists ai_runs_cache on ai_runs (workspace_id, input_hash) where status = 'ok';
-- No foreign key: the audit trail must outlive a deleted workspace.
create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null, seq bigint not null,
  actor text not null, action text not null, target text not null,
  created_at timestamptz not null, prev_hash text not null, hash text not null,
  unique (workspace_id, seq)
);
create table if not exists app_private.usage_counters (
  workspace_id uuid not null references workspaces(id) on delete cascade, month text not null, rfps int not null default 0,
  primary key (workspace_id, month)
);
create table if not exists app_private.rate_limits (key text primary key, window_start timestamptz not null, hits int not null);
alter table app_private.usage_counters enable row level security;
alter table app_private.rate_limits enable row level security;

-- Helpers used by the policies.
create or replace function app_private.my_workspace() returns uuid language sql stable security definer set search_path = '' as
$$ select workspace_id from public.profiles where id = (select auth.uid()) $$;
create or replace function app_private.my_role() returns text language sql stable security definer set search_path = '' as
$$ select role from public.profiles where id = (select auth.uid()) $$;
revoke all on all functions in schema app_private from public;
grant execute on function app_private.my_workspace(), app_private.my_role() to authenticated, service_role;

-- Row Level Security and least-privilege grants.
do $$
declare t text;
begin
  foreach t in array array['workspaces','profiles','rfps','addenda','requirements','evidence_items','memories','answers','answer_versions','approvals','tasks','comments','kb_documents','ai_runs','audit_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('drop policy if exists read_own on public.%I', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    if t not in ('workspaces','profiles') then
      execute format('create policy read_own on public.%I for select to authenticated using (workspace_id = (select app_private.my_workspace()))', t);
    end if;
  end loop;
  foreach t in array array['rfps','addenda','requirements','evidence_items','memories','answers','tasks'] loop
    execute format('drop policy if exists write_own on public.%I', t);
    execute format('drop policy if exists update_own on public.%I', t);
    execute format('drop policy if exists delete_own on public.%I', t);
    execute format('create policy write_own on public.%I for insert to authenticated with check (workspace_id = (select app_private.my_workspace()) and (select app_private.my_role()) in (''user'',''admin''))', t);
    execute format('create policy update_own on public.%I for update to authenticated using (workspace_id = (select app_private.my_workspace()) and (select app_private.my_role()) in (''user'',''admin'')) with check (workspace_id = (select app_private.my_workspace()))', t);
    execute format('create policy delete_own on public.%I for delete to authenticated using (workspace_id = (select app_private.my_workspace()) and (select app_private.my_role()) in (''user'',''admin''))', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
  end loop;
  foreach t in array array['answer_versions','approvals','comments','ai_runs'] loop
    execute format('drop policy if exists write_own on public.%I', t);
    execute format('create policy write_own on public.%I for insert to authenticated with check (workspace_id = (select app_private.my_workspace()) and (select app_private.my_role()) in (''user'',''admin''))', t);
    execute format('grant insert on public.%I to authenticated', t);
  end loop;
end $$;
create policy read_own on workspaces for select to authenticated using (id = (select app_private.my_workspace()));
create policy read_own on profiles for select to authenticated using (workspace_id = (select app_private.my_workspace()));
drop policy if exists admin_write on kb_documents;
create policy admin_write on kb_documents for all to authenticated
  using (workspace_id = (select app_private.my_workspace()) and (select app_private.my_role()) = 'admin')
  with check (workspace_id = (select app_private.my_workspace()) and (select app_private.my_role()) = 'admin');
grant insert, update, delete on kb_documents to authenticated;
revoke update, delete, truncate on audit_logs from service_role;

-- Audit: append only, hash chained, one writer per workspace at a time.
create or replace function app_private.audit_hash(p_ws uuid, p_seq bigint, p_actor text, p_action text, p_target text, p_at timestamptz, p_prev text)
returns text language sql immutable set search_path = '' as
$$ select encode(sha256(convert_to(jsonb_build_array(p_ws, p_seq, p_actor, p_action, p_target, extract(epoch from p_at)::text, p_prev)::text, 'UTF8')), 'hex') $$;
create or replace function public.append_audit(p_ws uuid, p_actor text, p_action text, p_target text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_seq bigint; v_prev text; v_at timestamptz; v_hash text;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_ws::text, 7));
  select seq, hash into v_seq, v_prev from public.audit_logs where workspace_id = p_ws order by seq desc limit 1;
  v_seq := coalesce(v_seq, 0) + 1; v_prev := coalesce(v_prev, repeat('0', 64)); v_at := clock_timestamp();
  v_hash := app_private.audit_hash(p_ws, v_seq, left(p_actor,120), left(p_action,120), left(p_target,300), v_at, v_prev);
  insert into public.audit_logs (workspace_id, seq, actor, action, target, created_at, prev_hash, hash)
  values (p_ws, v_seq, left(p_actor,120), left(p_action,120), left(p_target,300), v_at, v_prev, v_hash);
  return v_hash;
end $$;
revoke all on function public.append_audit(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.append_audit(uuid,text,text,text) to service_role;
create or replace function public.verify_audit(p_ws uuid)
returns table (ok boolean, entries bigint, broken_at bigint) language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(auth.role(), 'postgres') = 'authenticated' and p_ws is distinct from app_private.my_workspace() then raise exception 'not allowed'; end if;
  return query
  with c as (select l.*, lag(l.hash, 1, repeat('0',64)) over (order by l.seq) as want_prev, row_number() over (order by l.seq) as n from public.audit_logs l where l.workspace_id = p_ws),
  b as (select min(c.seq) as s, count(*) filter (where c.prev_hash is distinct from c.want_prev or c.seq <> c.n
        or c.hash is distinct from app_private.audit_hash(c.workspace_id, c.seq, c.actor, c.action, c.target, c.created_at, c.prev_hash)) as bad from c),
  f as (select min(c.seq) as s from c where c.prev_hash is distinct from c.want_prev or c.seq <> c.n
        or c.hash is distinct from app_private.audit_hash(c.workspace_id, c.seq, c.actor, c.action, c.target, c.created_at, c.prev_hash))
  select b.bad = 0, (select count(*) from c), f.s from b, f;
end $$;
revoke all on function public.verify_audit(uuid) from public, anon;
grant execute on function public.verify_audit(uuid) to authenticated, service_role;
create or replace function app_private.block_change() returns trigger language plpgsql set search_path = '' as $$ begin raise exception 'audit_logs is append-only'; end $$;
drop trigger if exists audit_append_only on audit_logs;
create trigger audit_append_only before update or delete on audit_logs for each row execute function app_private.block_change();

-- Plan limit, enforced in the database so no client can skip it. The counter survives deletes.
create or replace function app_private.enforce_plan() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_plan text; v_demo boolean; v_limit int; v_used int;
begin
  select plan, is_demo into v_plan, v_demo from public.workspaces where id = new.workspace_id;
  if v_demo then return new; end if;
  v_limit := case v_plan when 'free' then 2 when 'pro' then 15 else 60 end;
  insert into app_private.usage_counters as u values (new.workspace_id, to_char(now(), 'YYYY-MM'), 1)
  on conflict (workspace_id, month) do update set rfps = u.rfps + 1 returning rfps into v_used;
  if v_used > v_limit then raise exception 'PLAN_LIMIT'; end if;
  return new;
end $$;
drop trigger if exists rfps_plan on rfps;
create trigger rfps_plan before insert on rfps for each row execute function app_private.enforce_plan();

create or replace function public.hit_limit(p_key text, p_max int, p_seconds int) returns boolean language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  insert into app_private.rate_limits as r values (p_key, now(), 1)
  on conflict (key) do update set hits = case when r.window_start < now() - make_interval(secs => p_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_seconds) then now() else r.window_start end
  returning hits into v;
  return v <= p_max;
end $$;
revoke all on function public.hit_limit(text,int,int) from public, anon, authenticated;
grant execute on function public.hit_limit(text,int,int) to service_role;
create or replace function public.spend_today() returns numeric language sql stable security definer set search_path = '' as
$$ select coalesce(sum(cost_usd), 0) from public.ai_runs where created_at >= date_trunc('day', now()) $$;
revoke all on function public.spend_today() from public, anon;
grant execute on function public.spend_today() to authenticated, service_role;

-- First sign-in of a real user creates a private Free workspace. Existing members are left alone.
create or replace function public.ensure_workspace(p_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid; v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 11));
  select workspace_id into v from public.profiles where id = v_uid;
  if v is null then
    insert into public.workspaces (name) values (left(coalesce(nullif(trim(p_name), ''), 'My workspace'), 120)) returning id into v;
    insert into public.profiles (id, workspace_id, role, display_name) values (v_uid, v, 'admin', 'Workspace admin');
  end if;
  return v;
end $$;
revoke all on function public.ensure_workspace(text) from public, anon;
grant execute on function public.ensure_workspace(text) to authenticated;
-- Only an admin of the workspace may erase it. Audit entries stay.
create or replace function public.delete_workspace() returns void language plpgsql security definer set search_path = '' as $$
declare v uuid := app_private.my_workspace();
begin
  if app_private.my_role() is distinct from 'admin' or exists (select 1 from public.workspaces where id = v and is_demo) then raise exception 'not allowed'; end if;
  delete from public.workspaces where id = v;
end $$;
revoke all on function public.delete_workspace() from public, anon;
grant execute on function public.delete_workspace() to authenticated;
create or replace function public.match_kb(p_query text, p_limit int default 4) returns setof public.kb_documents language sql stable security invoker set search_path = '' as $$
  select k.* from public.kb_documents k, to_tsquery('english', p_query) q where k.search @@ q order by ts_rank(k.search, q) desc, k.title limit least(p_limit, 8) $$;
revoke all on function public.match_kb(text,int) from public, anon;
grant execute on function public.match_kb(text,int) to authenticated;
notify pgrst, 'reload schema';
