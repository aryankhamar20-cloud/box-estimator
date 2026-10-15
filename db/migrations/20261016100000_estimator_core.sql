-- ============================================================================
-- Box Estimator, Phase 3, migration 1 of 7: schema, users, companies,
-- settings, numbering, audit log, sign-in throttle.
-- ============================================================================
-- Run in the Supabase SQL editor as the project owner, in filename order, after
-- a backup. One transaction: it either completes or changes nothing. Safe to
-- run twice. Touches ONLY schema `estimator` (nothing in `public`, `auth` or
-- `storage` is changed; `auth.users` is only referenced).
--
-- Decisions (docs/phase3/DESIGN.md):
--   E1  Own schema `estimator` inside the MySolar 360 Supabase project.
--       The owner adds it to Settings > API > "Exposed schemas" (see
--       docs/PHASE3_OWNER_STEPS.md); the PHP API then sends Accept-Profile /
--       Content-Profile: estimator.
--   E2  Own profiles / companies / user_companies. Roles: admin, manager, user.
--       A person with no row in estimator.profiles has NO access here, even
--       with a valid 360 login (auth_role() is NULL, every policy refuses).
--   E7  Cost is seen by admin + manager only (can_see_cost()).
--   E9  Audit trail: append-only; DB triggers stamp who/when on every row and
--       write a row-level diff for header tables; the functions add business
--       events; the API adds the rest.
--   E10 Nothing with history is deleted: void_at / is_active instead.
--
-- House rules followed: numeric money, company_id on every business table,
-- security definer helpers with a pinned search_path, RLS in the same file as
-- the table, idempotent, no demo data.
-- ============================================================================

begin;

create schema if not exists estimator;
revoke all on schema estimator from public, anon;
grant usage on schema estimator to authenticated, service_role;

-- Supabase only auto-grants on `public`. Everything in this schema is granted
-- explicitly, table by table. (Function EXECUTE for PUBLIC is PostgreSQL's own
-- default and cannot be removed per schema, so every function below revokes it.)
alter default privileges in schema estimator revoke all on tables    from public, anon, authenticated;
alter default privileges in schema estimator revoke all on functions from public, anon, authenticated;
alter default privileges in schema estimator revoke all on sequences from public, anon, authenticated;

-- ── 1. Logins of this app ───────────────────────────────────────────────────

create table if not exists estimator.profiles (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null default '' check (length(email) <= 254),
  full_name  text not null default '' check (length(full_name) <= 120 and full_name !~ '[<>"]'),
  role       text not null default 'user' check (role in ('admin', 'manager', 'user')),
  is_active  boolean not null default true,
  must_change_password boolean not null default false,   -- set when an admin gave a temporary password; cleared after the person changed it
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);
comment on table estimator.profiles is
  'Role of each login in Box Estimator. Created by an admin, never by sign-up. Deactivate, never delete (E10).';

-- ── 2. Role helpers (security definer: they read profiles inside policies) ──

create or replace function estimator.auth_role()
returns text
language sql stable security definer
set search_path = estimator, pg_temp
as $$
  select p.role from estimator.profiles p where p.user_id = auth.uid() and p.is_active limit 1;
$$;

create or replace function estimator.is_active_user() returns boolean
language sql stable security definer set search_path = estimator, pg_temp
as $$ select estimator.auth_role() is not null; $$;

create or replace function estimator.is_admin() returns boolean
language sql stable security definer set search_path = estimator, pg_temp
as $$ select coalesce(estimator.auth_role() = 'admin', false); $$;

-- May change shared business data, change quote status, invoice, pay, order.
create or replace function estimator.can_manage() returns boolean
language sql stable security definer set search_path = estimator, pg_temp
as $$ select coalesce(estimator.auth_role() in ('admin', 'manager'), false); $$;

-- May see cost price, markup and margin (D-COST). Kept separate from
-- can_manage() so the two can diverge later without touching every policy.
create or replace function estimator.can_see_cost() returns boolean
language sql stable security definer set search_path = estimator, pg_temp
as $$ select coalesce(estimator.auth_role() in ('admin', 'manager'), false); $$;

revoke all on function estimator.auth_role(), estimator.is_active_user(), estimator.is_admin(),
  estimator.can_manage(), estimator.can_see_cost() from public, anon;
grant execute on function estimator.auth_role(), estimator.is_active_user(), estimator.is_admin(),
  estimator.can_manage(), estimator.can_see_cost() to authenticated, service_role;

-- ── 3. Small pure helpers (dates in IST, input parsing) ─────────────────────

create or replace function estimator.ist_date(p_ts timestamptz)
returns date language sql immutable
as $$ select (p_ts at time zone 'Asia/Kolkata')::date $$;

create or replace function estimator.today_ist()
returns date language sql stable
as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- Indian financial year of a date: 2026-04-01 .. 2027-03-31 -> '2026-27'.
create or replace function estimator.fy_of(p_date date)
returns text language sql immutable
as $$
  select case when extract(month from p_date) >= 4
              then extract(year from p_date)::int::text || '-' || lpad(((extract(year from p_date)::int + 1) % 100)::text, 2, '0')
              else (extract(year from p_date)::int - 1)::text || '-' || lpad((extract(year from p_date)::int % 100)::text, 2, '0')
         end;
$$;

-- Q-0001 / INV/2026-27/0001. Numbers above 9999 simply grow longer (lpad would cut them).
create or replace function estimator.format_doc_no(p_series text, p_prefix text, p_period text, p_n integer)
returns text language sql immutable
as $$
  select case when p_series = 'quote'
              then p_prefix || '-' || case when p_n < 10000 then lpad(p_n::text, 4, '0') else p_n::text end
              else p_prefix || '/' || p_period || '/' || case when p_n < 10000 then lpad(p_n::text, 4, '0') else p_n::text end end;
$$;

-- jsonb value -> numeric with a label, range and scale check. Raises PT400 with a plain sentence.
create or replace function estimator._req_num(p_val jsonb, p_label text, p_min numeric, p_max numeric, p_scale integer, p_default numeric default null)
returns numeric
language plpgsql immutable set search_path = estimator, pg_temp
as $$
declare v numeric;
begin
  if p_val is null or jsonb_typeof(p_val) = 'null' then
    if p_default is null then
      raise exception '% is required.', p_label using errcode = 'PT400';
    end if;
    return p_default;
  end if;
  if jsonb_typeof(p_val) not in ('number', 'string') then
    raise exception '% must be a number.', p_label using errcode = 'PT400';
  end if;
  begin
    v := (p_val #>> '{}')::numeric;
  exception when others then
    raise exception '% must be a number.', p_label using errcode = 'PT400';
  end;
  if v::text = 'NaN' then
    raise exception '% must be a number.', p_label using errcode = 'PT400';
  end if;
  if v <> round(v, p_scale) then
    raise exception '% can have at most % decimal places.', p_label, p_scale using errcode = 'PT400';
  end if;
  if v < p_min or v > p_max then
    raise exception '% must be between % and %.', p_label, p_min, p_max using errcode = 'PT400';
  end if;
  return v;
end $$;

-- jsonb value -> trimmed text with a length limit; optionally refuses < > and ".
create or replace function estimator._req_text(p_val jsonb, p_label text, p_max integer, p_no_angle boolean default false, p_default text default '')
returns text
language plpgsql immutable set search_path = estimator, pg_temp
as $$
declare v text;
begin
  if p_val is null or jsonb_typeof(p_val) = 'null' then
    return p_default;
  end if;
  if jsonb_typeof(p_val) <> 'string' then
    raise exception '% must be text.', p_label using errcode = 'PT400';
  end if;
  v := btrim(p_val #>> '{}');
  if length(v) > p_max then
    raise exception '% can have at most % characters.', p_label, p_max using errcode = 'PT400';
  end if;
  if v ~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]' then
    raise exception '% contains characters that are not allowed.', p_label using errcode = 'PT400';
  end if;
  if p_no_angle and v ~ '[<>"]' then
    raise exception '% cannot contain < > or ".', p_label using errcode = 'PT400';
  end if;
  return v;
end $$;

create or replace function estimator._req_date(p_val jsonb, p_label text, p_default date default null)
returns date
language plpgsql immutable set search_path = estimator, pg_temp
as $$
declare v date; s text;
begin
  if p_val is null or jsonb_typeof(p_val) = 'null' or (jsonb_typeof(p_val) = 'string' and btrim(p_val #>> '{}') = '') then
    if p_default is null then
      raise exception '% is required.', p_label using errcode = 'PT400';
    end if;
    return p_default;
  end if;
  s := p_val #>> '{}';
  if jsonb_typeof(p_val) <> 'string' or s !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception '% must be a date (YYYY-MM-DD).', p_label using errcode = 'PT400';
  end if;
  begin
    v := s::date;
  exception when others then
    raise exception '% is not a real date.', p_label using errcode = 'PT400';
  end;
  return v;
end $$;

revoke all on function estimator.ist_date(timestamptz), estimator.today_ist(), estimator.fy_of(date),
  estimator.format_doc_no(text, text, text, integer),
  estimator._req_num(jsonb, text, numeric, numeric, integer, numeric),
  estimator._req_text(jsonb, text, integer, boolean, text),
  estimator._req_date(jsonb, text, date) from public, anon;
-- the pure date/number helpers are used inside CHECK constraints and policies of the caller
grant execute on function estimator.ist_date(timestamptz), estimator.today_ist(), estimator.fy_of(date),
  estimator.format_doc_no(text, text, text, integer) to authenticated, service_role;

-- ── 4. Companies and memberships ────────────────────────────────────────────

create table if not exists estimator.companies (
  id         bigint generated always as identity primary key,
  name       text not null check (length(btrim(name)) between 1 and 120 and name !~ '[<>"]'),
  short_code text not null default '' check (length(short_code) <= 12),
  is_active  boolean not null default true,
  is_test    boolean not null default false,       -- companies made by the attack tests; never shown as real data
  created_at timestamptz not null default now()
);
create unique index if not exists est_companies_name_lower_key on estimator.companies (lower(btrim(name)));
comment on table estimator.companies is
  'One row per company of the MY SOLAR group. Archived (is_active=false), never deleted. Separate list from MySolar 360 (copy, not shared). is_test = created by db/tests.';

create table if not exists estimator.user_companies (
  user_id    uuid   not null references estimator.profiles(user_id) on delete cascade,
  company_id bigint not null references estimator.companies(id),
  created_at timestamptz not null default now(),
  primary key (user_id, company_id)
);
create index if not exists est_user_companies_company_idx on estimator.user_companies (company_id);

alter table estimator.companies      enable row level security;
alter table estimator.user_companies enable row level security;
alter table estimator.profiles       enable row level security;

create or replace function estimator.my_company_ids()
returns bigint[]
language sql stable security definer
set search_path = estimator, pg_temp
as $$
  select case
    when estimator.auth_role() is null then '{}'::bigint[]
    when estimator.auth_role() = 'admin' then
      coalesce((select array_agg(c.id order by c.id) from estimator.companies c), '{}'::bigint[])
    else
      coalesce((select array_agg(uc.company_id order by uc.company_id)
                  from estimator.user_companies uc where uc.user_id = auth.uid()), '{}'::bigint[])
  end;
$$;

-- Active (not archived) companies only: an archived company is read-only.
create or replace function estimator.my_writable_company_ids()
returns bigint[]
language sql stable security definer
set search_path = estimator, pg_temp
as $$
  select coalesce((select array_agg(c.id order by c.id) from estimator.companies c
                    where c.is_active and c.id = any (estimator.my_company_ids())), '{}'::bigint[]);
$$;

revoke all on function estimator.my_company_ids(), estimator.my_writable_company_ids() from public, anon;
grant execute on function estimator.my_company_ids(), estimator.my_writable_company_ids() to authenticated, service_role;

-- companies: members read theirs (admin: all); only an admin renames/archives. No delete.
drop policy if exists companies_select on estimator.companies;
create policy companies_select on estimator.companies for select to authenticated
  using (estimator.is_active_user() and id in (select unnest(estimator.my_company_ids())));
drop policy if exists companies_update on estimator.companies;
create policy companies_update on estimator.companies for update to authenticated
  using (estimator.is_admin()) with check (estimator.is_admin());
-- (no insert policy: companies are created by create_company() below)

drop policy if exists user_companies_select on estimator.user_companies;
create policy user_companies_select on estimator.user_companies for select to authenticated
  using ((estimator.is_active_user() and user_id = auth.uid()) or estimator.is_admin());
drop policy if exists user_companies_write on estimator.user_companies;
create policy user_companies_write on estimator.user_companies for all to authenticated
  using (estimator.is_admin()) with check (estimator.is_admin());

-- profiles: everyone reads their own row, an admin reads and manages all.
drop policy if exists profiles_select on estimator.profiles;
create policy profiles_select on estimator.profiles for select to authenticated
  using (user_id = auth.uid() or estimator.is_admin());
drop policy if exists profiles_insert on estimator.profiles;
create policy profiles_insert on estimator.profiles for insert to authenticated
  with check (estimator.is_admin());
drop policy if exists profiles_update on estimator.profiles;
create policy profiles_update on estimator.profiles for update to authenticated
  using (estimator.is_admin()) with check (estimator.is_admin());
-- (no delete policy: logins are deactivated, never deleted)

-- The last active company cannot be archived (same rule and lock as MySolar 360).
-- Test companies do not count.
create or replace function estimator.companies_keep_one_active()
returns trigger language plpgsql security definer set search_path = estimator, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(hashtext('estimator.companies_keep_one_active'));
  if exists (select 1 from estimator.companies where not is_test)
     and not exists (select 1 from estimator.companies where is_active and not is_test) then
    raise exception 'This is the last active company. Create or restore another one before archiving it.' using errcode = 'P0001';
  end if;
  return null;
end $$;
revoke all on function estimator.companies_keep_one_active() from public, anon, authenticated;
drop trigger if exists companies_keep_one_active on estimator.companies;
create trigger companies_keep_one_active after update of is_active on estimator.companies
  for each statement execute function estimator.companies_keep_one_active();

-- Never lose the last active admin (decision D3 of MySolar 360, repeated here).
create or replace function estimator.profiles_keep_an_admin()
returns trigger language plpgsql security definer set search_path = estimator, pg_temp
as $$
declare stays boolean := false;
begin
  if not (old.role = 'admin' and coalesce(old.is_active, false)) then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'UPDATE' then
    stays := new.role = 'admin' and coalesce(new.is_active, false);
  end if;
  if not stays then
    perform pg_advisory_xact_lock(hashtext('estimator.profiles.admins'));
    if not exists (select 1 from estimator.profiles p
                    where p.user_id <> old.user_id and p.role = 'admin' and p.is_active) then
      raise exception 'ESTIMATOR_LAST_ADMIN: at least one active administrator must remain' using errcode = 'P0001';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
revoke all on function estimator.profiles_keep_an_admin() from public, anon, authenticated;
drop trigger if exists profiles_keep_an_admin on estimator.profiles;
create trigger profiles_keep_an_admin before update of role, is_active or delete on estimator.profiles
  for each row execute function estimator.profiles_keep_an_admin();

-- Names of colleagues, for "created by" columns. Only id + name, only people
-- who share a company with the caller (an admin: every login).
create or replace function estimator.people()
returns table (user_id uuid, full_name text)
language sql stable security definer set search_path = estimator, pg_temp
as $$
  select p.user_id, case when p.full_name <> '' then p.full_name else p.email end
    from estimator.profiles p
   where estimator.is_active_user()
     and (estimator.is_admin()
          or p.user_id = auth.uid()
          or exists (select 1 from estimator.user_companies uc
                      where uc.user_id = p.user_id and uc.company_id = any (estimator.my_company_ids())));
$$;
revoke all on function estimator.people() from public, anon;
grant execute on function estimator.people() to authenticated;

-- Replace the companies a login may open (admin only; admins open all and need no rows).
create or replace function estimator.set_user_companies(p_user uuid, p_ids bigint[])
returns void
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
begin
  if not estimator.is_admin() then
    raise exception 'Only an administrator can change who opens which company.' using errcode = 'PT403';
  end if;
  if not exists (select 1 from estimator.profiles where user_id = p_user) then
    raise exception 'That login has no Box Estimator access yet.' using errcode = 'PT404';
  end if;
  if exists (select 1 from unnest(coalesce(p_ids, '{}'::bigint[])) x where not exists (select 1 from estimator.companies c where c.id = x)) then
    raise exception 'One of those companies does not exist.' using errcode = 'PT400';
  end if;
  delete from estimator.user_companies where user_id = p_user and company_id <> all (coalesce(p_ids, '{}'::bigint[]));
  insert into estimator.user_companies (user_id, company_id)
  select p_user, x from unnest(coalesce(p_ids, '{}'::bigint[])) x on conflict do nothing;
end $$;
revoke all on function estimator.set_user_companies(uuid, bigint[]) from public, anon;
grant execute on function estimator.set_user_companies(uuid, bigint[]) to authenticated;

-- Forced password change. The flag is read through the normal profiles policy (the owner of the row and admins). It is
-- NOT writable through the table (no column grant): only these two functions change it.
--   set_must_change_password : an admin, for a person who belongs to a company the admin opens (an admin opens all companies;
--                              a target that is an admin needs no membership). Used by the API after "create user with a temporary
--                              password" and "reset password".
--   clear_must_change_password : only for the signed-in person themselves, called by the API after they changed their own password.
create or replace function estimator.set_must_change_password(p_user_id uuid, p_value boolean)
returns void
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare v_p estimator.profiles%rowtype;
begin
  if not estimator.is_admin() then
    raise exception 'Only an administrator can require a password change.' using errcode = 'PT403';
  end if;
  if p_user_id is null or p_value is null then
    raise exception 'Say who and true or false.' using errcode = 'PT400';
  end if;
  select * into v_p from estimator.profiles where user_id = p_user_id;
  if not found then raise exception 'That login has no Box Estimator access.' using errcode = 'PT404'; end if;
  if v_p.role <> 'admin' and not exists (select 1 from estimator.user_companies uc
                                          where uc.user_id = p_user_id and uc.company_id = any (estimator.my_company_ids())) then
    raise exception 'That person is not in any company you open. Give them a company first.' using errcode = 'PT403';
  end if;
  update estimator.profiles set must_change_password = p_value where user_id = p_user_id;
  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (null, 'set_must_change_password', 'profiles', p_user_id::text, jsonb_build_object('value', p_value, 'email', v_p.email, 'name', v_p.full_name));
end $$;
revoke all on function estimator.set_must_change_password(uuid, boolean) from public, anon;
grant execute on function estimator.set_must_change_password(uuid, boolean) to authenticated;

create or replace function estimator.clear_must_change_password()
returns void
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare v_p estimator.profiles%rowtype;
begin
  select * into v_p from estimator.profiles where user_id = auth.uid() and is_active;
  if not found then
    raise exception 'You do not have access to Box Estimator.' using errcode = 'PT403';
  end if;
  if v_p.must_change_password then
    update estimator.profiles set must_change_password = false where user_id = auth.uid();
    insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
    values (null, 'clear_must_change_password', 'profiles', v_p.user_id::text, jsonb_build_object('email', v_p.email, 'name', v_p.full_name));
  end if;
end $$;
revoke all on function estimator.clear_must_change_password() from public, anon;
grant execute on function estimator.clear_must_change_password() to authenticated;

-- ── 5. Policy helper (internal) ─────────────────────────────────────────────
-- One uniform way to write the standard policies, so a reviewer reads the
-- expressions, not 400 lines of boilerplate. Called only from migrations.

create or replace function estimator._std_rls(p_table text, p_select text, p_write text default null, p_delete boolean default false)
returns void language plpgsql
as $$
begin
  execute format('alter table estimator.%I enable row level security', p_table);
  execute format('drop policy if exists %I on estimator.%I', p_table || '_select', p_table);
  execute format('create policy %I on estimator.%I for select to authenticated using (%s)', p_table || '_select', p_table, p_select);
  execute format('drop policy if exists %I on estimator.%I', p_table || '_insert', p_table);
  execute format('drop policy if exists %I on estimator.%I', p_table || '_update', p_table);
  execute format('drop policy if exists %I on estimator.%I', p_table || '_delete', p_table);
  if p_write is not null then
    execute format('create policy %I on estimator.%I for insert to authenticated with check (%s)', p_table || '_insert', p_table, p_write);
    execute format('create policy %I on estimator.%I for update to authenticated using (%s) with check (%s)', p_table || '_update', p_table, p_write, p_write);
    if p_delete then
      execute format('create policy %I on estimator.%I for delete to authenticated using (%s)', p_table || '_delete', p_table, p_write);
    end if;
  end if;
end $$;
revoke all on function estimator._std_rls(text, text, text, boolean) from public, anon, authenticated, service_role;

-- ── 6. Row stamps and the audit trail (E9) ──────────────────────────────────

create table if not exists estimator.audit_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  company_id bigint references estimator.companies(id),
  actor      uuid references auth.users(id) on delete set null,
  username   text not null default '',
  source     text not null default 'api' check (source in ('api', 'db', 'auth')),
  action     text not null check (length(action) between 1 and 80),
  entity     text not null check (length(entity) between 1 and 60),
  entity_id  text not null default '' check (length(entity_id) <= 80),
  detail     jsonb not null default '{}'::jsonb
);
create index if not exists est_audit_company_at_idx on estimator.audit_log (company_id, at desc);
create index if not exists est_audit_entity_idx on estimator.audit_log (entity, entity_id, at desc);
alter table estimator.audit_log drop constraint if exists est_audit_company_required;
alter table estimator.audit_log add constraint est_audit_company_required
  check (company_id is not null or entity in ('auth', 'session', 'profiles', 'user_companies', 'companies'));
alter table estimator.audit_log enable row level security;

-- The database, not the app, decides who and when. A row written by a trigger
-- (nesting depth > 1) is source 'db'; anything else is 'api'.
create or replace function estimator.audit_log_fill()
returns trigger language plpgsql security definer set search_path = estimator, pg_temp
as $$
begin
  new.at := now();
  if auth.uid() is not null then
    new.actor    := auth.uid();
    new.username := coalesce((select case when p.full_name <> '' then p.full_name else p.email end
                                from estimator.profiles p where p.user_id = auth.uid()), '');
    new.source   := case when pg_trigger_depth() > 1 then 'db' else 'api' end;
  end if;   -- no uid: service_role sign-in events keep the username the API gave
  new.detail := coalesce(new.detail, '{}'::jsonb);
  if length(new.detail::text) > 20000 then
    new.detail := jsonb_build_object('truncated', true);
  end if;
  return new;
end $$;
revoke all on function estimator.audit_log_fill() from public, anon, authenticated;
drop trigger if exists audit_log_fill on estimator.audit_log;
create trigger audit_log_fill before insert on estimator.audit_log for each row execute function estimator.audit_log_fill();

-- Append-only for EVERY role, including the table owner (clean-up needs
-- `set local estimator.audit_maintenance = 'on'`, a deliberate manual act).
-- One exception: deleting a login in Supabase Auth sets audit_log.actor to NULL
-- (foreign key action); that single change is allowed so a login can still be removed.
create or replace function estimator.audit_log_locked()
returns trigger language plpgsql set search_path = estimator, pg_temp
as $$
begin
  if coalesce(current_setting('estimator.audit_maintenance', true), '') = 'on' then
    if tg_op = 'TRUNCATE' then return null; end if;
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'UPDATE' then
    if new.actor is null and old.actor is not null and (to_jsonb(new) - 'actor') = (to_jsonb(old) - 'actor') then
      return new;
    end if;
  end if;
  raise exception 'The audit log cannot be changed or deleted.';
end $$;
revoke all on function estimator.audit_log_locked() from public, anon, authenticated;
drop trigger if exists audit_log_no_update on estimator.audit_log;
create trigger audit_log_no_update before update or delete on estimator.audit_log
  for each row execute function estimator.audit_log_locked();
drop trigger if exists audit_log_no_truncate on estimator.audit_log;
create trigger audit_log_no_truncate before truncate on estimator.audit_log
  for each statement execute function estimator.audit_log_locked();

-- Admin reads everything; a manager reads business events of their companies
-- (the "recent activity" feed); a user reads nothing.
drop policy if exists audit_log_select on estimator.audit_log;
create policy audit_log_select on estimator.audit_log for select to authenticated
  using (estimator.is_admin()
         or (estimator.can_manage() and company_id in (select unnest(estimator.my_company_ids())) and source <> 'auth'));
-- A request may add its own events (login, download, export ...) but cannot forge
-- the events the database writes itself (row diffs and the business events of the functions).
drop policy if exists audit_log_insert on estimator.audit_log;
create policy audit_log_insert on estimator.audit_log for insert to authenticated
  with check (estimator.is_active_user()
              and (company_id is null or company_id in (select unnest(estimator.my_company_ids())))
              and action <> all (array['insert', 'update', 'delete', 'create_quote', 'save_quote', 'quote_status',
                                       'restore_quote', 'create_invoice', 'restore_invoice', 'record_payment',
                                       'void_payment', 'void_invoice', 'create_po', 'void_po', 'po_reviewed',
                                       'set_counter', 'set_must_change_password', 'clear_must_change_password']));

-- created_at / created_by / updated_at / updated_by on every company table,
-- and company_id can never change. updated_at uses clock_timestamp() so two
-- saves in one transaction still differ (optimistic locking, E4).
-- A login deleted in Supabase Auth turns created_by / updated_by into NULL by a
-- foreign key action; that must be allowed to pass (a NULL is never "moved").
create or replace function estimator.stamp_row()
returns trigger language plpgsql security definer set search_path = estimator, pg_temp
as $$
declare v_uid uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.created_by := coalesce(v_uid, new.created_by);
    new.updated_at := clock_timestamp();
    new.updated_by := coalesce(v_uid, new.updated_by);
  else
    if new.company_id is distinct from old.company_id then
      raise exception 'A record cannot be moved to another company.' using errcode = '42501';
    end if;
    new.created_at := old.created_at;
    if new.created_by is not null then new.created_by := old.created_by; end if;
    new.updated_at := clock_timestamp();
    new.updated_by := case when v_uid is not null then v_uid else new.updated_by end;
  end if;
  return new;
end $$;
revoke all on function estimator.stamp_row() from public, anon, authenticated;

-- Row-level history for header tables: insert = the new row, update = only the
-- fields that changed {field: [old, new]}, delete = the old row.
create or replace function estimator.audit_row()
returns trigger language plpgsql security definer set search_path = estimator, pg_temp
as $$
declare v_old jsonb; v_new jsonb; v_detail jsonb; v_company bigint; v_id text; v_ref jsonb;
begin
  if tg_op = 'DELETE' then
    v_old := to_jsonb(old); v_detail := v_old;
    v_company := nullif(v_old->>'company_id', '')::bigint; v_id := coalesce(v_old->>'id', v_old->>'user_id', v_old->>'company_id', '');
  elsif tg_op = 'INSERT' then
    v_new := to_jsonb(new); v_detail := v_new;
    v_company := nullif(v_new->>'company_id', '')::bigint; v_id := coalesce(v_new->>'id', v_new->>'user_id', v_new->>'company_id', '');
  else
    v_old := to_jsonb(old); v_new := to_jsonb(new);
    v_company := nullif(v_new->>'company_id', '')::bigint; v_id := coalesce(v_new->>'id', v_new->>'user_id', v_new->>'company_id', '');
    select coalesce(jsonb_object_agg(n.key, jsonb_build_array(o.value, n.value)), '{}'::jsonb) into v_detail
      from jsonb_each(v_new) n join jsonb_each(v_old) o using (key)
     where n.value is distinct from o.value and n.key not in ('updated_at', 'updated_by');
    if v_detail = '{}'::jsonb then return new; end if;   -- nothing but a stamp changed
    -- the human number and the customer name of the document, so the activity feed does not show only #id
    v_ref := jsonb_strip_nulls(jsonb_build_object('qno', v_new->'qno', 'invoice_no', v_new->'invoice_no', 'po_no', v_new->'po_no',
                                                  'customer', v_new->'customer_name'));
    if v_ref <> '{}'::jsonb then v_detail := v_detail || jsonb_build_object('_ref', v_ref); end if;
  end if;
  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (v_company, lower(tg_op), tg_table_name, v_id, v_detail);
  return case when tg_op = 'DELETE' then old else new end;
end $$;
revoke all on function estimator.audit_row() from public, anon, authenticated;

-- A voided row stays void (no un-void by a plain update) and its void time is the database's.
create or replace function estimator.void_stamp()
returns trigger language plpgsql set search_path = estimator, pg_temp
as $$
begin
  if old.void_at is not null then
    if new.void_at is distinct from old.void_at then
      raise exception 'A voided record cannot be restored this way.' using errcode = '42501';
    end if;
  elsif new.void_at is not null then
    new.void_at := now();
  end if;
  return new;
end $$;
revoke all on function estimator.void_stamp() from public, anon, authenticated;

-- Attach stamp and/or audit to a table. Used by every later file.
-- p_stamp = false for the few tables without updated_at/updated_by/company_id.
create or replace function estimator._stamp_and_audit(p_table text, p_audit boolean default true, p_stamp boolean default true)
returns void language plpgsql
as $$
begin
  execute format('drop trigger if exists %I on estimator.%I', p_table || '_stamp', p_table);
  if p_stamp then
    execute format('create trigger %I before insert or update on estimator.%I for each row execute function estimator.stamp_row()', p_table || '_stamp', p_table);
  end if;
  execute format('drop trigger if exists %I on estimator.%I', p_table || '_audit', p_table);
  if p_audit then
    execute format('create trigger %I after insert or update or delete on estimator.%I for each row execute function estimator.audit_row()', p_table || '_audit', p_table);
  end if;
end $$;
revoke all on function estimator._stamp_and_audit(text, boolean, boolean) from public, anon, authenticated, service_role;

select estimator._stamp_and_audit('profiles', true, false);
select estimator._stamp_and_audit('user_companies', true, false);
select estimator._stamp_and_audit('companies', true, false);

-- ── 7. Settings per company ─────────────────────────────────────────────────
-- Replaces the prototype's CO object (localStorage ms_c<id>_co) and the
-- company list entry. UI-only preferences (theme, density, fonts, sidebar,
-- csv separator, toast time ...) are NOT stored here: they stay in the browser.

create table if not exists estimator.company_settings (
  id             bigint generated always as identity primary key,
  company_id     bigint not null unique references estimator.companies(id),
  -- Letterhead (printed on quotes and invoices)
  legal_name     text not null default '' check (length(legal_name) <= 160 and legal_name !~ '[<>"]'),
  tagline        text not null default '' check (length(tagline) <= 200),
  address        text not null default '' check (length(address) <= 400),
  city           text not null default '' check (length(city) <= 80),
  state          text not null default '' check (length(state) <= 60),
  pin            text not null default '' check (length(pin) <= 12),
  phone          text not null default '' check (length(phone) <= 40),
  email          text not null default '' check (length(email) <= 254),
  website        text not null default '' check (length(website) <= 200),
  gstin          text not null default '' check (gstin = '' or gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  pan            text not null default '' check (pan = '' or pan ~ '^[A-Z]{5}[0-9]{4}[A-Z]$'),
  bank_name      text not null default '' check (length(bank_name) <= 120),
  bank_account   text not null default '' check (length(bank_account) <= 40),
  ifsc           text not null default '' check (length(ifsc) <= 20),
  upi            text not null default '' check (length(upi) <= 80),
  logo_path      text check (logo_path is null or (logo_path ~ '^\d+/logo/[0-9a-f-]{36}\.(png|jpg|webp)$'
                                                    and split_part(logo_path, '/', 1) = company_id::text)),
  logo_pos       text not null default 'left' check (logo_pos in ('left', 'right', 'center')),
  -- Document defaults. Prefix: 1-8 letters/digits, hyphen only inside (the quote number is <prefix>-0001).
  quote_prefix   text not null default 'Q'   check (quote_prefix   ~ '^[A-Za-z0-9]([A-Za-z0-9-]{0,6}[A-Za-z0-9])?$'),
  invoice_prefix text not null default 'INV' check (invoice_prefix ~ '^[A-Za-z0-9]([A-Za-z0-9-]{0,6}[A-Za-z0-9])?$'),
  po_prefix      text not null default 'PO'  check (po_prefix      ~ '^[A-Za-z0-9]([A-Za-z0-9-]{0,6}[A-Za-z0-9])?$'),
  terms_default    text not null default '' check (length(terms_default) <= 600),
  delivery_default text not null default '' check (length(delivery_default) <= 200),
  validity_default text not null default '30 Days' check (length(validity_default) <= 60),
  validity_days    integer not null default 30 check (validity_days between 1 and 3650),   -- the "Quote validity (days)" setting
  note_default     text not null default '' check (length(note_default) <= 600),
  invoice_due_days integer not null default 15 check (invoice_due_days between 0 and 365),
  default_discount_pct numeric(5,2) not null default 0 check (default_discount_pct between 0 and 100),   -- pre-filled on a new quote
  -- Tax (D-GST): one flat rate, applied once on (subtotal + freight + other - discount). 0 is a valid rate.
  gst_rate           numeric(5,2) not null default 18 check (gst_rate between 0 and 100),
  gst_default_on     boolean not null default true,
  -- A `user` may give a discount up to this percent (0 = none). Owner decision Q7.
  max_discount_pct_user numeric(5,2) not null default 0 check (max_discount_pct_user between 0 and 100),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
comment on table estimator.company_settings is 'One row per company. Nothing here is cost-sensitive (see company_cost_settings).';

-- Default markup is margin information (D-COST): its own table, admin/manager only.
create table if not exists estimator.company_cost_settings (
  company_id         bigint primary key references estimator.companies(id),
  default_markup_pct numeric(6,2) not null default 20 check (default_markup_pct between 0 and 1000),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
comment on table estimator.company_cost_settings is
  'Default markup on cost (sell = cost x (1 + m/100), D-MARKUP). Hidden from role user.';

-- Admin writes settings; every member of the company reads them.
select estimator._std_rls('company_settings',
  'estimator.is_active_user() and company_id in (select unnest(estimator.my_company_ids()))',
  'estimator.is_admin() and company_id in (select unnest(estimator.my_writable_company_ids()))');
select estimator._std_rls('company_cost_settings',
  'estimator.can_see_cost() and company_id in (select unnest(estimator.my_company_ids()))',
  'estimator.is_admin() and company_id in (select unnest(estimator.my_writable_company_ids()))');
select estimator._stamp_and_audit('company_settings', true);
select estimator._stamp_and_audit('company_cost_settings', true);

-- ── 8. Creating a company (admin) ───────────────────────────────────────────

create or replace function estimator.create_company(p_name text)
returns table (id bigint, name text, is_active boolean, created_at timestamptz)
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
#variable_conflict use_column
declare v_name text := btrim(coalesce(p_name, '')); v_id bigint;
begin
  if not estimator.is_admin() then
    raise exception 'Only an administrator can create a company.' using errcode = '42501';
  end if;
  if v_name = '' or length(v_name) > 120 or v_name ~ '[<>"]' then
    raise exception 'A company needs a name of 1 to 120 characters without < > or ".' using errcode = 'check_violation';
  end if;
  insert into estimator.companies (name) values (v_name) returning companies.id into v_id;
  insert into estimator.company_settings (company_id, legal_name) values (v_id, v_name);
  insert into estimator.company_cost_settings (company_id) values (v_id);
  return query select c.id, c.name, c.is_active, c.created_at from estimator.companies c where c.id = v_id;
end $$;
revoke all on function estimator.create_company(text) from public, anon;
grant execute on function estimator.create_company(text) to authenticated;

-- ── 9. Document numbers (E6) ────────────────────────────────────────────────
-- quote   : Q-0001                 period = upper-case prefix  (never resets; one counter per prefix)
-- invoice : INV/2026-27/0001       period = FY                 (restarts 1 April)
-- po      : PO/2026-27/0001        period = FY
-- One counter row per (company, series, period). next_number() increments it
-- INSIDE the caller's transaction and holds the row lock until commit, so:
--   * two users never get the same number (they queue on the row lock);
--   * a rolled-back save gives its number back -> no gaps (GST invoices);
--   * a voided document keeps its number (the row stays), so numbers are
--     never reused.
-- Not executable by any API role: only the definer functions call it, so
-- nobody can burn numbers from a browser or a stolen token.

create table if not exists estimator.number_counters (
  company_id bigint  not null references estimator.companies(id),
  series     text    not null check (series in ('quote', 'invoice', 'po')),
  period     text    not null,
  last_value integer not null default 0 check (last_value >= 0),
  updated_at timestamptz not null default now(),
  primary key (company_id, series, period),
  check (series <> 'quote' or period ~ '^[A-Z0-9]([A-Z0-9-]{0,6}[A-Z0-9])?$'),
  check (series = 'quote' or period ~ '^\d{4}-\d{2}$')
);
alter table estimator.number_counters enable row level security;   -- no policy: nobody reads it directly

create or replace function estimator.next_number(p_company bigint, p_series text, p_period text default '')
returns integer
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare v integer; v_period text := coalesce(p_period, '');
begin
  if p_series not in ('quote', 'invoice', 'po') then
    raise exception 'Unknown number series.' using errcode = '22023';
  end if;
  if p_series = 'quote' then v_period := upper(v_period); end if;
  insert into estimator.number_counters (company_id, series, period, last_value)
  values (p_company, p_series, v_period, 1)
  on conflict (company_id, series, period)
  do update set last_value = estimator.number_counters.last_value + 1, updated_at = clock_timestamp()
  returning last_value into v;
  return v;
end $$;
revoke all on function estimator.next_number(bigint, text, text) from public, anon, authenticated, service_role;

-- Go-live / import: raise a counter so numbers continue after the client's old
-- paper or spreadsheet series. Admin only, can only go UP. For the quote series
-- p_period is the prefix (e.g. 'Q'); for invoice / po it is the financial year ('2026-27').
create or replace function estimator.admin_set_counter(p_company bigint, p_series text, p_period text, p_value integer)
returns integer
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare v integer; v_period text := coalesce(p_period, '');
begin
  if not estimator.is_admin() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'Only an administrator can set a number counter.' using errcode = '42501';
  end if;
  if p_series not in ('quote', 'invoice', 'po') then
    raise exception 'Unknown number series.' using errcode = 'PT400';
  end if;
  if p_series = 'quote' then v_period := upper(v_period); end if;
  if (p_series = 'quote' and v_period !~ '^[A-Z0-9]([A-Z0-9-]{0,6}[A-Z0-9])?$')
     or (p_series <> 'quote' and v_period !~ '^\d{4}-\d{2}$') then
    raise exception 'That period is not valid for this series (prefix for quotes, financial year like 2026-27 for invoices and purchase orders).' using errcode = 'PT400';
  end if;
  if p_value is null or p_value < 0 or p_value > 9999999 then
    raise exception 'The counter must be between 0 and 9999999.' using errcode = 'PT400';
  end if;
  insert into estimator.number_counters (company_id, series, period, last_value)
  values (p_company, p_series, v_period, p_value)
  on conflict (company_id, series, period)
  do update set last_value = greatest(estimator.number_counters.last_value, excluded.last_value), updated_at = clock_timestamp()
  returning last_value into v;
  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (p_company, 'set_counter', 'number_counters', p_series || ':' || v_period, jsonb_build_object('value', v, 'asked', p_value));
  return v;
end $$;
revoke all on function estimator.admin_set_counter(bigint, text, text, integer) from public, anon;
grant execute on function estimator.admin_set_counter(bigint, text, text, integer) to authenticated;

-- ── 10. Sign-in throttle (same rules as MySolar 360: 5 per email / 20 per IP in 15 min) ──
-- Server-only, reached through two service_role functions, as in 360.

create table if not exists estimator.login_attempts (
  id    bigint generated always as identity primary key,
  email text        not null,
  ip    text        not null,
  at    timestamptz not null default now()
);
create index if not exists est_login_attempts_email_at on estimator.login_attempts (email, at);
create index if not exists est_login_attempts_ip_at    on estimator.login_attempts (ip, at);
alter table estimator.login_attempts enable row level security;   -- no policy, no grant

create or replace function estimator.login_throttle_begin(p_email text, p_ip text)
returns integer
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare
  c_window    constant interval := interval '15 minutes';
  c_max_email constant integer  := 5;
  c_max_ip    constant integer  := 20;
  v_email text := lower(trim(coalesce(p_email, '')));
  v_ip    text := coalesce(p_ip, '');
  v_at    timestamptz;
  v_wait  integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('estimator.login_throttle:email'), hashtext(v_email));
  perform pg_advisory_xact_lock(hashtext('estimator.login_throttle:ip'),    hashtext(v_ip));
  select a.at into v_at from estimator.login_attempts a
   where a.email = v_email and a.at > now() - c_window order by a.at desc offset c_max_email - 1 limit 1;
  if found then v_wait := greatest(v_wait, 1, ceil(extract(epoch from (v_at + c_window - now())))::integer); end if;
  select a.at into v_at from estimator.login_attempts a
   where a.ip = v_ip and a.at > now() - c_window order by a.at desc offset c_max_ip - 1 limit 1;
  if found then v_wait := greatest(v_wait, 1, ceil(extract(epoch from (v_at + c_window - now())))::integer); end if;
  if v_wait = 0 then
    insert into estimator.login_attempts (email, ip) values (v_email, v_ip);
    delete from estimator.login_attempts where at < now() - interval '1 day';
  end if;
  return v_wait;
end $$;

create or replace function estimator.login_throttle_clear(p_email text)
returns void language plpgsql security definer set search_path = estimator, pg_temp
as $$ begin delete from estimator.login_attempts where email = lower(trim(coalesce(p_email, ''))); end $$;

revoke all on function estimator.login_throttle_begin(text, text), estimator.login_throttle_clear(text)
  from public, anon, authenticated;
grant execute on function estimator.login_throttle_begin(text, text), estimator.login_throttle_clear(text) to service_role;

-- ── 11. Grants for this file ────────────────────────────────────────────────
grant select, insert on estimator.profiles to authenticated;
grant update (email, full_name, role, is_active) on estimator.profiles to authenticated;
grant select                  on estimator.companies      to authenticated;
grant update (name, short_code, is_active) on estimator.companies to authenticated;
grant select, insert, update, delete on estimator.user_companies to authenticated;
grant select, insert          on estimator.audit_log      to authenticated;
grant insert                  on estimator.audit_log      to service_role;      -- sign-in events only (Audit::security)
grant select, insert, update  on estimator.company_settings      to authenticated;
grant select, insert, update  on estimator.company_cost_settings to authenticated;
-- number_counters, login_attempts: no grant at all.
-- (identity columns need no separate sequence grant)

-- Nothing in this schema is ever open to anon or PUBLIC.
revoke all on all tables    in schema estimator from public, anon;
revoke all on all sequences in schema estimator from public, anon;

notify pgrst, 'reload schema';

commit;
