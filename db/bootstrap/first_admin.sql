-- ============================================================================
-- Box Estimator - FIRST ADMIN and FIRST COMPANY.            *** A TEMPLATE ***
-- ============================================================================
-- Run ONCE in the Supabase SQL editor, after the 7 migrations, by the owner.
--
-- 1. Replace the two placeholders below (search for the double underscores):
--        __ADMIN_EMAIL__      the e-mail address of an EXISTING Supabase login (Authentication > Users):
--                             the owner's own, the one used for MySolar 360.
--        __COMPANY_NAME__     the name of the first company, e.g.  MY SOLAR
--    Keep the text between the dollar signs; do not add quotes.
-- 2. Run the whole file.
--
-- What it does (everything in one transaction):
--    * finds the login with that e-mail in auth.users - if there is none it STOPS with a clear message
--      and changes nothing (it never creates a login or touches a password);
--    * gives that login the role `admin` in Box Estimator (estimator.profiles);
--    * creates the company if no company of that name exists, with its settings rows (company_settings,
--      company_cost_settings) and the number counters (quotes, and invoices / purchase orders of the
--      current financial year, all starting at 0 so the first number is 0001);
--    * an admin opens every company, so no membership row is needed.
-- Safe to run twice: the second run changes nothing (it reports what already exists).
-- It creates no demo data and is not for test data (use db/tests for that).
-- ============================================================================

begin;

do $bootstrap$
declare
  v_email   text := lower(btrim($v$__ADMIN_EMAIL__$v$));
  v_company text := btrim($v$__COMPANY_NAME__$v$);
  v_uid     uuid;
  v_cid     bigint;
  v_made_profile boolean := false;
  v_made_company boolean := false;
  v_prefix  text;
  v_fy      text := estimator.fy_of(estimator.today_ist());
begin
  if v_email like '%\_\_admin\_email\_\_%' or v_company like '%\_\_COMPANY\_NAME\_\_%' or v_email = '' or v_company = '' then
    raise exception 'Replace __ADMIN_EMAIL__ and __COMPANY_NAME__ in this file first (see the comment at the top).';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'That does not look like an e-mail address: %', v_email;
  end if;
  if length(v_company) > 120 or v_company ~ '[<>"]' then
    raise exception 'The company name must be 1 to 120 characters without < > or ".';
  end if;

  select u.id into v_uid from auth.users u where lower(u.email) = v_email;
  if v_uid is null then
    raise exception 'There is no Supabase login with the e-mail %. Nothing was changed. Create it first (Authentication > Users > Add user), or fix the address, then run this file again.', v_email;
  end if;

  -- the admin profile (role admin, active); an existing profile is raised to admin and re-activated
  if not exists (select 1 from estimator.profiles where user_id = v_uid) then
    insert into estimator.profiles (user_id, email, full_name, role, is_active)
    values (v_uid, v_email, split_part(v_email, '@', 1), 'admin', true);
    v_made_profile := true;
  else
    update estimator.profiles set role = 'admin', is_active = true where user_id = v_uid and (role <> 'admin' or not is_active);
  end if;

  -- the company
  select c.id into v_cid from estimator.companies c where lower(btrim(c.name)) = lower(v_company);
  if v_cid is null then
    insert into estimator.companies (name) values (v_company) returning id into v_cid;
    v_made_company := true;
  end if;
  insert into estimator.company_settings (company_id, legal_name) values (v_cid, v_company) on conflict (company_id) do nothing;
  insert into estimator.company_cost_settings (company_id) values (v_cid) on conflict (company_id) do nothing;

  -- number counters at 0 (the first document gets 0001); existing counters are never lowered or touched
  select upper(quote_prefix) into v_prefix from estimator.company_settings where company_id = v_cid;
  insert into estimator.number_counters (company_id, series, period, last_value) values (v_cid, 'quote', v_prefix, 0) on conflict do nothing;
  insert into estimator.number_counters (company_id, series, period, last_value) values (v_cid, 'invoice', v_fy, 0) on conflict do nothing;
  insert into estimator.number_counters (company_id, series, period, last_value) values (v_cid, 'po', v_fy, 0) on conflict do nothing;

  raise notice 'login % is % in Box Estimator (%); company "%" is id % (%).',
    v_email, 'admin', case when v_made_profile then 'profile created' else 'profile already existed' end,
    v_company, v_cid, case when v_made_company then 'created now' else 'already existed' end;
end
$bootstrap$;

-- what is there now (this is the result you see after running)
select 'admin' as what, p.email as name, p.role as detail, p.is_active::text as active
  from estimator.profiles p where p.role = 'admin'
union all
select 'company', c.name, 'id ' || c.id, c.is_active::text from estimator.companies c where not c.is_test
union all
select 'counter', s.company_id::text || ' ' || s.series, s.period, s.last_value::text from estimator.number_counters s
 order by 1, 2;

commit;
