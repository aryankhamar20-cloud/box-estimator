-- ============================================================================
-- Box Estimator - CLEAN-UP after a test that was run WITHOUT its final rollback (it should never be needed:
-- every test file ends with  rollback;  ).
-- ============================================================================
-- Removes ONLY what db/tests creates: companies flagged is_test = true, the fake logins
-- est-test-*@example.test / *@conc.test, and everything that hangs on them (their audit rows too, with the
-- deliberate audit-maintenance switch). Real companies and real logins are never matched.
-- Run in the SQL editor; read the rows it returns before and after. One transaction.
-- ============================================================================

begin;

select 'before' as step,
       (select count(*) from estimator.companies where is_test) as test_companies,
       (select count(*) from auth.users where email like 'est-test-%@example.test') as test_logins;

set local estimator.audit_maintenance = 'on';

do $$
declare c record; v_users text[]; v_companies text[];
begin
  select coalesce(array_agg(id::text), '{}') into v_users from auth.users where email like 'est-test-%@example.test' or email like '%@conc.test';
  select coalesce(array_agg(id::text), '{}') into v_companies from estimator.companies where is_test;
  for c in select id from estimator.companies where is_test loop
    delete from estimator.po_items where company_id = c.id;
    delete from estimator.purchase_orders where company_id = c.id;
    delete from estimator.invoice_payments where company_id = c.id;
    delete from estimator.invoices where company_id = c.id;
    delete from estimator.quote_notes where company_id = c.id;
    delete from estimator.quote_drafts where company_id = c.id;
    delete from estimator.quotes where company_id = c.id;           -- children go with it (cascade)
    delete from estimator.pricelist_assignments where company_id = c.id;
    delete from estimator.pricelist_prices where company_id = c.id;
    delete from estimator.pricelists where company_id = c.id;
    if to_regclass('estimator.kits') is not null then      -- before the templates: an active kit holds its templates
      delete from estimator.kits where company_id = c.id;
    end if;
    delete from estimator.bom_templates where company_id = c.id;    -- items and their costs go with it
    delete from estimator.prices where company_id = c.id;
    if to_regclass('estimator.price_history') is not null then      -- after prices: that delete is logged too
      delete from estimator.price_history where company_id = c.id;
    end if;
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
    if to_regclass('estimator.spec_config') is not null then
      delete from estimator.spec_config where company_id = c.id;
    end if;
    delete from estimator.audit_log where company_id = c.id;      -- last: the deletes above wrote audit rows themselves
    delete from estimator.companies where id = c.id;
  end loop;
  delete from estimator.audit_log
   where actor in (select id from auth.users where email like 'est-test-%@example.test' or email like '%@conc.test')
      or (entity in ('profiles', 'user_companies', 'companies')
          and entity_id in (select user_id::text from estimator.profiles where email like 'est-test-%@example.test' or email like '%@conc.test'));
  -- the last-administrator guard is switched off for these deletes only (a test admin may be the only admin on an empty database)
  alter table estimator.profiles disable trigger profiles_keep_an_admin;
  delete from estimator.profiles where email like 'est-test-%@example.test' or email like '%@conc.test';
  delete from auth.users where email like 'est-test-%@example.test' or email like '%@conc.test';
  alter table estimator.profiles enable trigger profiles_keep_an_admin;
  -- the audit rows these last deletes wrote about the test logins / test companies themselves
  delete from estimator.audit_log where (entity in ('profiles', 'user_companies') and entity_id = any (v_users)) or (entity = 'companies' and entity_id = any (v_companies));
end $$;

select 'after' as step,
       (select count(*) from estimator.companies where is_test) as test_companies,
       (select count(*) from auth.users where email like 'est-test-%@example.test') as test_logins;

commit;
