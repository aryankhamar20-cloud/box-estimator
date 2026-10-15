-- ============================================================================
-- Box Estimator - END-TO-END TEST SUPPORT (tools/e2e-real). Applied ONCE by the owner, like a migration.
-- ============================================================================
-- Why this file exists: the application has no way to create a company that is flagged is_test (create_company() makes a
-- real one, and no API role may write the column), and no admin exists yet for the test run to sign in with. Phase 3 rule 4
-- says tests on the live project use ONLY is_test companies and fake logins. These four functions are the narrow, guarded
-- door for exactly that, and nothing else:
--
--   estimator.e2e_make_company(name)        a company flagged is_test = true; the name MUST look like  e2e-<hex>-<letters>
--   estimator.e2e_make_admin(user, email, company)   the profile (role admin) of a fake login whose email is
--                                           e2e-<hex>-<name>@e2e.invalid and which already exists in Supabase Auth
--   estimator.e2e_inventory(prefix)         read-only list of what carries the prefix (companies, profiles, auth logins)
--   estimator.e2e_cleanup(prefix)           removes every is_test company named <prefix>% with ALL its data, the profiles and
--                                           the sign-in throttle rows of the fake logins <prefix>%@e2e.invalid. Audit rows: only
--                                           those of the removed test companies go (the log stays append-only; the company-less
--                                           sign-in events of the fake logins stay). Real companies and real logins are never matched.
--
-- Safety: callable ONLY by role service_role (the key stays in the developer's gitignored estimator-config.php and the
-- harness keeps it in memory); revoked from public, anon and authenticated, so no browser, no signed-in person and no
-- API route can reach them. Each function checks its arguments against the fixed name patterns above and refuses anything
-- else. Additive: schema estimator only, nothing of MySolar 360 (public, auth) is changed. Safe to run twice.
-- Roll back with  tools/e2e-real/sql/e2e_support_rollback.sql  (drops these four functions, nothing else).
-- Nothing here is needed by the application itself.
-- ============================================================================

begin;

-- ── name patterns (the only things these functions will ever act on) ──
create or replace function estimator._e2e_prefix_ok(p text)
returns boolean language sql immutable
as $$ select coalesce(p ~ '^e2e-([0-9a-f]{6,12})?$', false) $$;

create or replace function estimator._e2e_email_like(p_prefix text)
returns text language sql immutable
as $$ select p_prefix || '%@e2e.invalid' $$;

revoke all on function estimator._e2e_prefix_ok(text), estimator._e2e_email_like(text) from public, anon, authenticated;
grant execute on function estimator._e2e_prefix_ok(text), estimator._e2e_email_like(text) to service_role;

-- ── 1. a test company ──
create or replace function estimator.e2e_make_company(p_name text)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare v_id bigint;
begin
  if p_name is null or p_name !~ '^e2e-[0-9a-f]{6,12}-[A-Za-z0-9]{1,20}$' then
    raise exception 'e2e_make_company: the name must look like e2e-<6 to 12 hex digits>-<letters or digits>' using errcode = 'PT400';
  end if;
  insert into estimator.companies (name, is_test) values (p_name, true) returning id into v_id;
  insert into estimator.company_settings (company_id, legal_name) values (v_id, p_name);
  insert into estimator.company_cost_settings (company_id) values (v_id);
  return jsonb_build_object('id', v_id, 'name', p_name, 'is_test', true);
end $$;

-- ── 2. the first administrator of the test run (a fake login that already exists in Auth) ──
create or replace function estimator.e2e_make_admin(p_user uuid, p_email text, p_company bigint)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if v_email !~ '^e2e-[0-9a-f]{6,12}-[a-z0-9]{1,20}@e2e\.invalid$' then
    raise exception 'e2e_make_admin: the email must look like e2e-<hex>-<name>@e2e.invalid' using errcode = 'PT400';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_user and lower(u.email) = v_email) then
    raise exception 'e2e_make_admin: no Auth login with that id and email' using errcode = 'PT404';
  end if;
  if not exists (select 1 from estimator.companies c where c.id = p_company and c.is_test and c.name like 'e2e-%') then
    raise exception 'e2e_make_admin: the company is not a test company' using errcode = 'PT403';
  end if;
  insert into estimator.profiles (user_id, email, full_name, role, is_active)
  values (p_user, v_email, 'E2E admin', 'admin', true)
  on conflict (user_id) do nothing;
  insert into estimator.user_companies (user_id, company_id) values (p_user, p_company) on conflict do nothing;
  return jsonb_build_object('user_id', p_user, 'email', v_email, 'role', 'admin');
end $$;

-- ── 3. what carries the prefix (read only) ──
create or replace function estimator.e2e_inventory(p_prefix text)
returns jsonb
language plpgsql stable security definer set search_path = estimator, pg_temp
as $$
begin
  if not estimator._e2e_prefix_ok(p_prefix) then
    raise exception 'e2e_inventory: the prefix must be e2e- or e2e-<6 to 12 hex digits>' using errcode = 'PT400';
  end if;
  return jsonb_build_object(
    'companies', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'is_test', c.is_test, 'is_active', c.is_active) order by c.id)
                             from estimator.companies c where c.name like p_prefix || '%'), '[]'::jsonb),
    'profiles',  coalesce((select jsonb_agg(jsonb_build_object('user_id', p.user_id, 'email', p.email, 'role', p.role, 'is_active', p.is_active) order by p.created_at, p.user_id)
                             from estimator.profiles p where lower(p.email) like estimator._e2e_email_like(p_prefix)), '[]'::jsonb),
    'auth_users', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email) order by u.created_at, u.id)
                              from auth.users u where lower(u.email) like estimator._e2e_email_like(p_prefix)), '[]'::jsonb),
    -- business rows these fake logins wrote in a company that is not a flagged test company: must be 0 (the sandbox tripwire)
    'foreign_audit_rows', (select count(*) from estimator.audit_log a
                            where a.actor in (select u.id from auth.users u where lower(u.email) like estimator._e2e_email_like(p_prefix))
                              and a.company_id is not null and a.entity not in ('session', 'auth')
                              and a.company_id not in (select c.id from estimator.companies c where c.is_test and c.name like p_prefix || '%')),
    -- sign-in / sign-out events of the fake ADMINISTRATORS: an administrator opens every company and the API starts the session in
    -- the first one, so the sign-in is recorded under that (possibly real) company. Append-only, harmless; counted for the report.
    'foreign_session_events', (select count(*) from estimator.audit_log a
                                where a.actor in (select u.id from auth.users u where lower(u.email) like estimator._e2e_email_like(p_prefix))
                                  and a.company_id is not null and a.entity in ('session', 'auth')
                                  and a.company_id not in (select c.id from estimator.companies c where c.is_test and c.name like p_prefix || '%')));
end $$;

-- ── 4. remove it all (data of the test companies, their fake profiles, their audit rows) ──
-- The Auth logins themselves are deleted by the harness through the Auth admin API afterwards (a SQL delete in auth is not ours to do).
-- Storage files are deleted by the harness through the Storage API BEFORE this runs (rows in storage.objects must not be deleted by SQL).
create or replace function estimator.e2e_cleanup(p_prefix text)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare
  c record;
  v_users uuid[]; v_companies bigint[]; v_unflagged jsonb; v_profiles int := 0; v_comp int := 0; v_foreign bigint;
  v_real_admin boolean;
begin
  if not estimator._e2e_prefix_ok(p_prefix) then
    raise exception 'e2e_cleanup: the prefix must be e2e- or e2e-<6 to 12 hex digits>' using errcode = 'PT400';
  end if;
  perform set_config('estimator.audit_maintenance', 'on', true);       -- this transaction only: the audit log is otherwise append-only

  select coalesce(array_agg(u.id), '{}') into v_users from auth.users u where lower(u.email) like estimator._e2e_email_like(p_prefix);
  v_users := v_users || coalesce((select array_agg(p.user_id) from estimator.profiles p
                                   where lower(p.email) like estimator._e2e_email_like(p_prefix) and p.user_id <> all (v_users)), '{}');
  select coalesce(array_agg(x.id), '{}') into v_companies from estimator.companies x where x.is_test and x.name like p_prefix || '%';
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name)), '[]'::jsonb) into v_unflagged
    from estimator.companies x where not x.is_test and x.name like p_prefix || '%';      -- looks like ours but is NOT flagged: never touched, reported

  for c in select id from estimator.companies where is_test and name like p_prefix || '%' loop
    delete from estimator.po_items where company_id = c.id;
    delete from estimator.purchase_orders where company_id = c.id;
    delete from estimator.invoice_payments where company_id = c.id;
    delete from estimator.invoices where company_id = c.id;
    delete from estimator.quote_notes where company_id = c.id;
    delete from estimator.quote_drafts where company_id = c.id;
    delete from estimator.quotes where company_id = c.id;           -- BOMs, lines and cost rows go with it (cascade)
    delete from estimator.pricelist_assignments where company_id = c.id;
    delete from estimator.pricelist_prices where company_id = c.id;
    delete from estimator.pricelists where company_id = c.id;
    delete from estimator.bom_templates where company_id = c.id;    -- items and their costs go with it
    delete from estimator.prices where company_id = c.id;
    delete from estimator.customer_documents where company_id = c.id;
    delete from estimator.customers where company_id = c.id;
    delete from estimator.products where company_id = c.id;
    delete from estimator.brands where company_id = c.id;
    delete from estimator.units where company_id = c.id;
    delete from estimator.product_categories where company_id = c.id;
    delete from estimator.bom_groups where company_id = c.id;
    delete from estimator.number_counters where company_id = c.id;
    delete from estimator.user_companies where company_id = c.id;
    delete from estimator.company_cost_settings where company_id = c.id;
    delete from estimator.company_settings where company_id = c.id;
    delete from estimator.audit_log where company_id = c.id;        -- last: the deletes above wrote audit rows themselves
    delete from estimator.companies where id = c.id;
    v_comp := v_comp + 1;
  end loop;

  -- the fake logins: memberships, profiles (the last-administrator guard is only switched off when no OTHER active admin exists)
  delete from estimator.user_companies where user_id = any (v_users);
  select exists (select 1 from estimator.profiles p where p.is_active and p.role = 'admin' and p.user_id <> all (v_users)) into v_real_admin;
  if not v_real_admin then alter table estimator.profiles disable trigger profiles_keep_an_admin; end if;
  delete from estimator.profiles where user_id = any (v_users);
  get diagnostics v_profiles = row_count;
  if not v_real_admin then alter table estimator.profiles enable trigger profiles_keep_an_admin; end if;

  delete from estimator.login_attempts where lower(email) like estimator._e2e_email_like(p_prefix);
  -- The audit log stays append-only: the ONLY audit rows removed above are those of the test companies themselves (a company
  -- cannot be deleted while rows point at it). Sign-in and user-administration events of the fake logins have no company, carry
  -- only e2e-... @e2e.invalid names and are left in place on purpose. Rows an e2e login wrote in a company that is NOT a removed
  -- test company would be evidence that the harness left its sandbox: they are counted here, and the harness fails on a count > 0.
  select count(*) into v_foreign from estimator.audit_log a
   where a.actor = any (v_users) and a.company_id is not null and a.entity not in ('session', 'auth') and a.company_id <> all (v_companies);

  return jsonb_build_object('companies_removed', v_comp, 'profiles_removed', v_profiles,
                            'login_ids', to_jsonb(v_users), 'unflagged_lookalikes', v_unflagged, 'foreign_audit_rows', v_foreign);
end $$;

-- only the service role (the harness) may call them
revoke all on function estimator.e2e_make_company(text), estimator.e2e_make_admin(uuid, text, bigint),
                       estimator.e2e_inventory(text), estimator.e2e_cleanup(text) from public, anon, authenticated;
grant execute on function estimator.e2e_make_company(text), estimator.e2e_make_admin(uuid, text, bigint),
                          estimator.e2e_inventory(text), estimator.e2e_cleanup(text) to service_role;

notify pgrst, 'reload schema';

commit;
