-- ============================================================================
-- DRAFT -- Box Estimator, Phase 3, migration 1 of 7: schema, users, companies,
-- settings, numbering, audit log, sign-in throttle.   NOT APPLIED ANYWHERE.
-- ============================================================================
-- Decisions (docs/phase3/DESIGN.md):
--   E1  Own schema `estimator` inside the MySolar 360 Supabase project. Nothing
--       in schema `public` (MySolar 360) or `catalog` (Sales & CRM Hub) is
--       touched. `auth.users` is shared (one person, one login, two apps).
--       The schema must be added to Supabase > Settings > API > "Exposed
--       schemas" by the owner; the PHP API then sends Accept-Profile /
--       Content-Profile: estimator.
--   E2  Own profiles / companies / user_companies. Roles: admin, manager, user.
--       A person with no row in estimator.profiles has NO access here, even
--       with a valid 360 login (auth_role() is NULL, every policy refuses).
--   E7  Cost is seen by admin + manager only (can_see_cost()).
--   E9  Audit trail: append-only; DB triggers stamp who/when on every row and
--       write a row-level diff for header tables; the API adds business events.
--   E10 Nothing with history is deleted: void_at / is_active instead.
--
-- House rules followed (docs: mysolar-standard): numeric money, company_id on
-- every business table, security definer helpers with a pinned search_path,
-- RLS in the same file as the table, idempotent (create if not exists /
-- create or replace / drop policy if exists), no demo data.
--
-- Run order: 100000 core -> 110000 masters -> 120000 customers -> 130000
-- quotes -> 140000 invoices_pos -> 150000 storage -> 160000 dashboard.
-- Owner runs them in the Supabase SQL Editor, in filename order, after a backup.
-- ============================================================================

create schema if not exists estimator;
revoke all on schema estimator from public, anon;
grant usage on schema estimator to authenticated, service_role;

-- Supabase only auto-grants on `public`. Everything in this schema is granted
-- explicitly, table by table, below. New tables start with NO rights.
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

-- ── 3. Companies and memberships (docs: references/multi-company.md) ───────

create table if not exists estimator.companies (
  id         bigint generated always as identity primary key,
  name       text not null check (length(btrim(name)) between 1 and 120 and name !~ '[<>"]'),
  short_code text not null default '' check (length(short_code) <= 12),
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists est_companies_name_lower_key on estimator.companies (lower(btrim(name)));
comment on table estimator.companies is
  'One row per company of the MY SOLAR group. Archived (is_active=false), never deleted. Separate list from MySolar 360 (copy, not shared).';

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
  using (estimator.is_active_user() and id = any ((select estimator.my_company_ids())));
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
create or replace function estimator.companies_keep_one_active()
returns trigger language plpgsql security definer set search_path = estimator, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(hashtext('estimator.companies_keep_one_active'));
  if exists (select 1 from estimator.companies) and not exists (select 1 from estimator.companies where is_active) then
    raise exception 'This is the last active company. Create or restore another one before archiving it.' using errcode = 'P0001';
  end if;
  return null;
end $$;
drop trigger if exists companies_keep_one_active on estimator.companies;
create trigger companies_keep_one_active after update of is_active on estimator.companies
  for each statement execute function estimator.companies_keep_one_active();

-- Never lose the last active admin (decision D3 of MySolar 360, repeated here).
create or replace function estimator.profiles_keep_an_admin()
returns trigger language plpgsql security definer set search_path = estimator, pg_temp
as $$
declare
  was_admin boolean := old.role = 'admin' and coalesce(old.is_active, false);
  stays     boolean := tg_op = 'UPDATE' and new.role = 'admin' and coalesce(new.is_active, false);
begin
  if was_admin and not stays then
    perform pg_advisory_xact_lock(hashtext('estimator.profiles.admins'));
    if not exists (select 1 from estimator.profiles p
                    where p.user_id <> old.user_id and p.role = 'admin' and p.is_active) then
      raise exception 'ESTIMATOR_LAST_ADMIN: at least one active administrator must remain' using errcode = 'P0001';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists profiles_keep_an_admin on estimator.profiles;
create trigger profiles_keep_an_admin before update of role, is_active or delete on estimator.profiles
  for each row execute function estimator.profiles_keep_an_admin();

-- Names of colleagues, for "created by" columns. Only id + name, only people
-- who share a company with the caller (an admin: every active login).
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

-- ── 4. Policy helper (internal) ─────────────────────────────────────────────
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

-- ── 5. Row stamps and the audit trail (E9) ──────────────────────────────────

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
-- (nesting depth > 1) is source 'db'; a direct insert from the API is 'api'.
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
drop trigger if exists audit_log_fill on estimator.audit_log;
create trigger audit_log_fill before insert on estimator.audit_log for each row execute function estimator.audit_log_fill();

-- Append-only for EVERY role, including the table owner (clean-up needs
-- `set local estimator.audit_maintenance = 'on'`, a deliberate manual act).
create or replace function estimator.audit_log_locked()
returns trigger language plpgsql set search_path = estimator, pg_temp
as $$
begin
  if coalesce(current_setting('estimator.audit_maintenance', true), '') = 'on' then
    if tg_op = 'TRUNCATE' then return null; end if;
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  raise exception 'The audit log cannot be changed or deleted.';
end $$;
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
         or (estimator.can_manage() and company_id = any ((select estimator.my_company_ids())) and source <> 'auth'));
drop policy if exists audit_log_insert on estimator.audit_log;
create policy audit_log_insert on estimator.audit_log for insert to authenticated
  with check (estimator.is_active_user()
              and (company_id is null or company_id = any ((select estimator.my_company_ids()))));

-- created_at / created_by / updated_at / updated_by on every company table,
-- and company_id can never change. updated_at uses clock_timestamp() so two
-- saves in one transaction still differ (optimistic locking, E4).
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
    new.created_by := old.created_by;
    new.updated_at := clock_timestamp();
    new.updated_by := coalesce(v_uid, old.updated_by);
  end if;
  return new;
end $$;

-- Row-level history for header tables: insert = the new row, update = only the
-- fields that changed {field: [old, new]}, delete = the old row.
create or replace function estimator.audit_row()
returns trigger language plpgsql security definer set search_path = estimator, pg_temp
as $$
declare v_old jsonb; v_new jsonb; v_detail jsonb; v_company bigint; v_id text;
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
  end if;
  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (v_company, lower(tg_op), tg_table_name, v_id, v_detail);
  return case when tg_op = 'DELETE' then old else new end;
end $$;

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

-- ── 6. Settings per company ─────────────────────────────────────────────────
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
  logo_path      text check (logo_path is null or logo_path ~ '^\d+/logo/[0-9a-f-]{36}\.(png|jpg|webp)$'),
  logo_pos       text not null default 'left' check (logo_pos in ('left', 'right', 'center')),
  -- Document defaults
  quote_prefix   text not null default 'Q'   check (quote_prefix   ~ '^[A-Z0-9]{1,6}$'),
  invoice_prefix text not null default 'INV' check (invoice_prefix ~ '^[A-Z0-9]{1,6}$'),
  po_prefix      text not null default 'PO'  check (po_prefix      ~ '^[A-Z0-9]{1,6}$'),
  terms_default    text not null default '' check (length(terms_default) <= 600),
  delivery_default text not null default '' check (length(delivery_default) <= 200),
  validity_default text not null default '30 Days' check (length(validity_default) <= 60),
  note_default     text not null default '' check (length(note_default) <= 600),
  invoice_due_days integer not null default 15 check (invoice_due_days between 0 and 365),
  -- Tax (D-GST): one flat rate, applied once on (subtotal + freight + other - discount).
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
  'estimator.is_active_user() and company_id = any ((select estimator.my_company_ids()))',
  'estimator.is_admin() and company_id = any ((select estimator.my_writable_company_ids()))');
select estimator._std_rls('company_cost_settings',
  'estimator.can_see_cost() and company_id = any ((select estimator.my_company_ids()))',
  'estimator.is_admin() and company_id = any ((select estimator.my_writable_company_ids()))');
select estimator._stamp_and_audit('company_settings', true);
select estimator._stamp_and_audit('company_cost_settings', true);

-- ── 7. Creating a company (admin) ───────────────────────────────────────────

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

-- ── 8. Document numbers (E6) ────────────────────────────────────────────────
-- quote   : Q-0001                 period ''        (never resets)
-- invoice : INV/2026-27/0001       period = FY      (resets 1 April)
-- po      : PO/2026-27/0001        period = FY
-- One counter row per (company, series, period). next_number() increments it
-- INSIDE the caller's transaction and holds the row lock until commit, so:
--   * two users never get the same number (they queue on the row lock);
--   * a rolled-back save gives its number back -> no gaps (GST invoices);
--   * a voided document keeps its number (the row stays), so numbers are
--     never reused.
-- Not executable by any API role: only the definer functions below call it,
-- so nobody can burn numbers from a browser or a stolen token.

create table if not exists estimator.number_counters (
  company_id bigint  not null references estimator.companies(id),
  series     text    not null check (series in ('quote', 'invoice', 'po')),
  period     text    not null default '' check (period = '' or period ~ '^\d{4}-\d{2}$'),
  last_value integer not null default 0 check (last_value >= 0),
  updated_at timestamptz not null default now(),
  primary key (company_id, series, period),
  check ((series = 'quote') = (period = ''))
);
alter table estimator.number_counters enable row level security;   -- no policy: nobody reads it directly

create or replace function estimator.fy_of(p_date date)
returns text language sql immutable
as $$
  select case when extract(month from p_date) >= 4
              then extract(year from p_date)::int::text || '-' || lpad(((extract(year from p_date)::int + 1) % 100)::text, 2, '0')
              else (extract(year from p_date)::int - 1)::text || '-' || lpad((extract(year from p_date)::int % 100)::text, 2, '0')
         end;
$$;

create or replace function estimator.format_doc_no(p_series text, p_prefix text, p_period text, p_n integer)
returns text language sql immutable
as $$
  select case when p_series = 'quote'
              then p_prefix || '-' || lpad(p_n::text, 4, '0')
              else p_prefix || '/' || p_period || '/' || lpad(p_n::text, 4, '0') end;
$$;

create or replace function estimator.next_number(p_company bigint, p_series text, p_period text default '')
returns integer
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare v integer;
begin
  if p_series not in ('quote', 'invoice', 'po') then
    raise exception 'Unknown number series.' using errcode = '22023';
  end if;
  insert into estimator.number_counters (company_id, series, period, last_value)
  values (p_company, p_series, coalesce(p_period, ''), 1)
  on conflict (company_id, series, period)
  do update set last_value = estimator.number_counters.last_value + 1, updated_at = clock_timestamp()
  returning last_value into v;
  return v;
end $$;
revoke all on function estimator.next_number(bigint, text, text) from public, anon, authenticated, service_role;

-- Phase 5 import / go-live: raise a counter so numbers continue after the
-- client's old paper or spreadsheet series. Admin only, can only go UP.
create or replace function estimator.admin_set_counter(p_company bigint, p_series text, p_period text, p_value integer)
returns integer
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare v integer;
begin
  if not estimator.is_admin() or p_company <> all (estimator.my_writable_company_ids()) then
    raise exception 'Only an administrator can set a number counter.' using errcode = '42501';
  end if;
  insert into estimator.number_counters (company_id, series, period, last_value)
  values (p_company, p_series, coalesce(p_period, ''), greatest(p_value, 0))
  on conflict (company_id, series, period)
  do update set last_value = greatest(estimator.number_counters.last_value, excluded.last_value), updated_at = clock_timestamp()
  returning last_value into v;
  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (p_company, 'set_counter', 'number_counters', p_series || ':' || coalesce(p_period, ''), jsonb_build_object('value', v));
  return v;
end $$;
revoke all on function estimator.admin_set_counter(bigint, text, text, integer) from public, anon;
grant execute on function estimator.admin_set_counter(bigint, text, text, integer) to authenticated;

-- ── 9. Sign-in throttle (same rules as MySolar 360: 5 per email / 20 per IP in 15 min) ──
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

-- ── 10. Grants for this file ────────────────────────────────────────────────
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

notify pgrst, 'reload schema';
