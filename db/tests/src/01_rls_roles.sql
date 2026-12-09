-- 01  Who may touch what: RLS isolation between companies, the role matrix
--     (admin / manager / user / no-access login / anon), cost tables invisible to `user`,
--     the function grant matrix, no DELETE where history lives, files (storage policies).

-- ── 1.1 anon and PUBLIC: nothing at all; every table has RLS; the grant matrix of functions ──
do $$
declare r record; v_bad text := '';
  -- functions an API user (role authenticated) may call. Everything else in schema estimator must be closed.
  v_open text[] := array['auth_role','is_active_user','is_admin','can_manage','can_see_cost','my_company_ids','my_writable_company_ids',
     'people','set_user_companies','create_company','admin_set_counter','ist_date','today_ist','fy_of','format_doc_no',
     'sell_prices','save_price_cells','save_product_rows','set_pricelist_customers','master_usage','delete_master','save_bom_template','save_kit',
     'compute_quote','get_quote','save_quote','set_quote_status','restore_quote',
     'get_invoice','create_invoice_from_quote','update_invoice','record_payment','void_payment','void_invoice','restore_invoice',
     'get_purchase_order','create_po_from_quote','void_purchase_order','po_mark_reviewed','dashboard','file_company','file_customer',
     'set_must_change_password','clear_must_change_password'];
begin
  perform estimator_test.as_owner();
  perform estimator_test.ok(not has_schema_privilege('anon', 'estimator', 'usage'), 'anon has no USAGE on schema estimator');
  perform estimator_test.ok(not has_schema_privilege('public', 'estimator', 'usage'), 'PUBLIC has no USAGE on schema estimator');
  for r in select c.oid, c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'estimator' and c.relkind in ('r', 'v') loop
    if has_table_privilege('anon', r.oid, 'select') or has_table_privilege('anon', r.oid, 'insert') then
      v_bad := v_bad || ' anon:' || r.relname;
    end if;
  end loop;
  perform estimator_test.ok(v_bad = '', 'anon has no privilege on any table or view:' || v_bad);
  v_bad := '';
  for r in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'estimator' and c.relkind = 'r' and not c.relrowsecurity loop
    v_bad := v_bad || ' ' || r.relname;
  end loop;
  perform estimator_test.ok(v_bad = '', 'row level security is ON for every table; missing:' || v_bad);
  v_bad := '';
  -- every table with company_id has policies (RLS on and zero policies = nobody, only allowed for the 3 internal tables)
  for r in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'estimator' and c.relkind = 'r'
              and not exists (select 1 from pg_policy p where p.polrelid = c.oid)
              and c.relname not in ('number_counters', 'login_attempts') loop
    v_bad := v_bad || ' ' || r.relname;
  end loop;
  perform estimator_test.ok(v_bad = '', 'every table except number_counters / login_attempts has policies; missing:' || v_bad);
  v_bad := '';
  for r in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'estimator' loop
    if has_function_privilege('anon', r.oid, 'execute') then v_bad := v_bad || ' anon:' || r.proname; end if;
    if has_function_privilege('authenticated', r.oid, 'execute') <> (r.proname = any (v_open)) then
      v_bad := v_bad || ' authenticated:' || r.proname;
    end if;
    if has_function_privilege('service_role', r.oid, 'execute') and not (r.proname = any (v_open) or r.proname like 'login_throttle_%') then
      v_bad := v_bad || ' service_role:' || r.proname;
    end if;
  end loop;
  perform estimator_test.ok(v_bad = '', 'function grant matrix (anon never; authenticated only the API list; service_role only throttle):' || v_bad);
end $$;

-- ── 1.2 no DELETE (or any write) where history lives ─────────────────────────
do $$
declare t text; v_bad text := '';
begin
  foreach t in array array['quotes', 'quote_boms', 'quote_items', 'quote_costs', 'quote_bom_costs', 'quote_item_costs', 'invoices',
                           'invoice_payments', 'customers', 'customer_documents', 'profiles', 'companies', 'audit_log', 'purchase_orders',
                           'po_items', 'company_settings', 'company_cost_settings'] loop
    if has_table_privilege('authenticated', 'estimator.' || t, 'delete') then v_bad := v_bad || ' delete:' || t; end if;
    if has_table_privilege('authenticated', 'estimator.' || t, 'truncate') then v_bad := v_bad || ' truncate:' || t; end if;
  end loop;
  foreach t in array array['quotes', 'quote_boms', 'quote_items', 'quote_costs', 'quote_bom_costs', 'quote_item_costs', 'invoices', 'invoice_payments'] loop
    if has_table_privilege('authenticated', 'estimator.' || t, 'insert') or has_table_privilege('authenticated', 'estimator.' || t, 'update') then
      v_bad := v_bad || ' write:' || t;
    end if;
  end loop;
  perform estimator_test.ok(v_bad = '', 'no delete / truncate on history tables, no direct write on quotes and invoices:' || v_bad);
  perform estimator_test.ok(not has_table_privilege('authenticated', 'estimator.number_counters', 'select')
                            and not has_table_privilege('authenticated', 'estimator.login_attempts', 'select'), 'counters and login attempts are closed');
end $$;

-- ── 1.3 a login without a profile (X) and a deactivated profile see and write nothing ──
do $$
begin
  perform estimator_test.as_user(estimator_test.u('x'));
  perform estimator_test.eq(estimator.auth_role(), null::text, 'X has no role');
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.companies'), 0::bigint, 'X sees no company');
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.customers'), 0::bigint, 'X sees no customer');
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.profiles'), 0::bigint, 'X sees no profile');
  perform estimator_test.fails(format('insert into estimator.customers (company_id, name) values (%s, ''x'')', estimator_test.g('c1')), '42501', null);
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', estimator_test.g('c1'),
          estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1'))::text), 'PT403', null);
  perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', estimator_test.g('c1'),
          estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1'))::text), 'PT403', null);
  perform estimator_test.as_owner();
  update estimator.profiles set is_active = false where user_id = estimator_test.u('m1');
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.customers'), 0::bigint, 'a deactivated manager sees nothing at once');
  perform estimator_test.fails(format('select estimator.dashboard(%s)', estimator_test.g('c1')), 'PT403', null);
  perform estimator_test.as_owner();
  update estimator.profiles set is_active = true where user_id = estimator_test.u('m1');
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.ok(estimator_test.n('select 1 from estimator.customers') > 0, 'reactivated manager sees customers again');
  perform estimator_test.as_owner();
end $$;

-- ── 1.4 companies and memberships: members read theirs, only admin changes, nobody deletes ──
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2');
begin
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.eq(estimator_test.val(format('select count(*) from estimator.companies where id in (%s,%s)', c1, c2)), '1', 'U1 sees only its own test company');
  perform estimator_test.eq(estimator_test.val('select count(*) from estimator.profiles'), '1', 'U1 sees only its own profile');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.companies set name = ''Hacked'' where id = %s', c1)), 0::bigint, 'U1 cannot rename a company');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.profiles set role = ''admin'' where user_id = %L', estimator_test.u('u1'))), 0::bigint, 'U1 cannot make itself admin');
  perform estimator_test.fails(format('insert into estimator.user_companies (user_id, company_id) values (%L, %s)', estimator_test.u('u1'), c2), '42501', null);
  perform estimator_test.fails(format('select estimator.set_user_companies(%L, array[%s,%s]::bigint[])', estimator_test.u('u1'), c1, c2), 'PT403', null);
  perform estimator_test.fails('select estimator.create_company(''ZZ TEST sneaky'')', '42501', null);
  perform estimator_test.fails(format('select estimator.admin_set_counter(%s, ''quote'', ''Q'', 500)', c1), '42501', null);

  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.eq(estimator_test.val(format('select count(*) from estimator.companies where id in (%s,%s)', c1, c2)), '1', 'M1 sees only C1');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.companies set name = ''Hacked'' where id = %s', c1)), 0::bigint, 'M1 cannot rename a company');
  perform estimator_test.fails('delete from estimator.companies', '42501', null);

  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.eq(estimator_test.val(format('select count(*) from estimator.companies where id in (%s,%s)', c1, c2)), '2', 'the admin opens both test companies');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.companies set short_code = ''ZT'' where id = %s', c1)), 1::bigint, 'the admin may change a company');
  perform estimator_test.fails('delete from estimator.companies', '42501', null);
  perform estimator_test.as_owner();
end $$;

-- ── 1.5 company isolation on every business table (attack: manager of C1 against C2) ──
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2'); t text; v_bad text := '';
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  foreach t in array array['units', 'product_categories', 'bom_groups', 'brands', 'products', 'prices', 'price_models', 'bom_templates', 'kits', 'pricelists',
                           'customers', 'company_settings', 'company_cost_settings'] loop
    if estimator_test.n(format('select 1 from estimator.%I where company_id = %s', t, c2)) <> 0 then v_bad := v_bad || ' read:' || t; end if;
  end loop;
  perform estimator_test.ok(v_bad = '', 'M1 reads zero rows of C2:' || v_bad);
  perform estimator_test.ok(estimator_test.n(format('select 1 from estimator.prices where company_id = %s', c1)) > 0, 'M1 reads the prices of C1');
  -- writing into C2
  perform estimator_test.fails(format('insert into estimator.brands (company_id, name) values (%s, ''Intruder'')', c2), '42501', null);
  perform estimator_test.fails(format('insert into estimator.customers (company_id, name) values (%s, ''Intruder'')', c2), '42501', null);
  perform estimator_test.fails(format('insert into estimator.prices (company_id, brand_id, product_id, unit_cost) values (%s, %s, %s, 1)', c2, estimator_test.g('c2_b1'), estimator_test.g('c2_p3')), '42501', null);
  perform estimator_test.eq(estimator_test.affected(format('update estimator.brands set name = ''Hacked'' where company_id = %s', c2)), 0::bigint, 'M1 cannot update a brand of C2');
  perform estimator_test.eq(estimator_test.affected(format('delete from estimator.brands where company_id = %s', c2)), 0::bigint, 'M1 cannot delete a brand of C2');
  -- moving a row to C2 (policy with check + stamp trigger)
  perform estimator_test.fails(format('update estimator.brands set company_id = %s where company_id = %s', c2, c1), null, null);
  -- a child pointing at another company's parent (composite foreign key), as the owner
  perform estimator_test.as_owner();
  perform estimator_test.fails(format('insert into estimator.prices (company_id, brand_id, product_id, unit_cost) values (%s, %s, %s, 1)', c1, estimator_test.g('c2_b1'), estimator_test.g('c1_p3')), '23503', null);
  perform estimator_test.fails(format('insert into estimator.products (company_id, name, category_id) values (%s, ''Cross'', %s)', c1, estimator_test.g('c2_cat')), '23503', null);
  perform estimator_test.fails(format('update estimator.brands set company_id = %s where company_id = %s and code = ''b1''', c2, c1), '42501', null);
  -- the same names are fine in both companies, twice in one company is not
  perform estimator_test.fails(format('insert into estimator.brands (company_id, name) values (%s, ''brand one'')', c1), '23505', null);
  -- the other direction: M2 against C1
  perform estimator_test.as_user(estimator_test.u('m2'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.customers where company_id = %s', c1)), 0::bigint, 'M2 reads no customer of C1');
  perform estimator_test.as_owner();
end $$;

-- ── 1.6 masters: write = manager / admin of an active company; user reads only ──
do $$
declare c1 bigint := estimator_test.g('c1'); v_cnt bigint;
begin
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.ok(estimator_test.n('select 1 from estimator.brands') >= 2, 'U1 reads brands');
  perform estimator_test.ok(estimator_test.n('select 1 from estimator.products') >= 3, 'U1 reads products');
  perform estimator_test.fails(format('insert into estimator.brands (company_id, name) values (%s, ''U brand'')', c1), '42501', null);
  perform estimator_test.fails(format('insert into estimator.units (company_id, name) values (%s, ''Kg'')', c1), '42501', null);
  perform estimator_test.eq(estimator_test.affected(format('update estimator.products set name = ''Hacked'' where company_id = %s', c1)), 0::bigint, 'U1 cannot update a product');
  perform estimator_test.eq(estimator_test.affected(format('delete from estimator.products where company_id = %s', c1)), 0::bigint, 'U1 cannot delete a product');
  perform estimator_test.fails(format('select estimator.save_price_cells(%s, null, ''[]'')', c1), 'PT403', null);
  perform estimator_test.fails(format('select estimator.delete_master(%s, ''unit'', %s)', c1, estimator_test.g('c1_unit')), 'PT403', null);

  perform estimator_test.as_user(estimator_test.u('m1'));
  insert into estimator.brands (company_id, name) values (c1, 'M brand');
  perform estimator_test.ok(true, 'M1 adds a brand');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.brands set note = ''n'' where company_id = %s and name = ''M brand''', c1)), 1::bigint, 'M1 edits a brand');

  -- archived company is read-only for everybody, also the admin
  perform estimator_test.as_owner();
  update estimator.companies set is_active = false where id = c1;
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.ok(estimator_test.n('select 1 from estimator.brands') > 0, 'an archived company can still be read');
  perform estimator_test.fails(format('insert into estimator.brands (company_id, name) values (%s, ''Late'')', c1), '42501', null);
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1,
          estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1'))::text), 'PT403', null);
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.fails(format('insert into estimator.customers (company_id, name) values (%s, ''Late'')', c1), '42501', null);
  perform estimator_test.as_owner();
  update estimator.companies set is_active = true where id = c1;
end $$;

-- ── 1.7 cost privacy (E7): the cost tables return ZERO rows to role user, rows to admin / manager ──
do $$
declare c1 bigint := estimator_test.g('c1'); t text; v_bad text := ''; v_q jsonb; v_id bigint; v_exp timestamptz;
begin
  -- make a quote so that the quote cost tables, a pricelist, a template and a PO have rows
  perform estimator_test.claims_of(estimator_test.u('m1'));
  v_q := estimator.save_quote(c1, null, null, estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1'), 2));
  v_id := (v_q->'quote'->>'id')::bigint;
  insert into estimator.pricelists (company_id, name) values (c1, 'PL cost test');
  insert into estimator.pricelist_prices (company_id, pricelist_id, brand_id, product_id, unit_cost)
    select c1, id, estimator_test.g('c1_b1'), estimator_test.g('c1_p1'), 90 from estimator.pricelists where company_id = c1 and name = 'PL cost test';
  perform estimator.save_product_rows(c1, estimator_test.g('c1_p1'), format('[{"brand_id":%1$s,"unit_cost":"100"},{"brand_id":%1$s,"part_code":"M-2","unit_cost":"111"}]', estimator_test.g('c1_b1'))::jsonb);
  perform estimator.save_bom_template(c1, null, null, '{"name":"Tpl cost"}'::jsonb,
     format('[{"product_id":%s,"brand_id":%s,"qty":"2","rate_override":"77","fixed_rate":true}]', estimator_test.g('c1_p1'), estimator_test.g('c1_b1'))::jsonb);
  perform estimator_test.claims_of(null);
  select updated_at into v_exp from estimator.quotes where id = v_id;
  perform estimator_test.claims_of(estimator_test.u('m1'));
  perform estimator.set_quote_status(c1, v_id, v_exp, 'won');
  perform estimator.create_po_from_quote(c1, v_id);
  perform estimator_test.as_owner();

  perform estimator_test.as_user(estimator_test.u('u1'));
  foreach t in array array['prices', 'price_models', 'pricelist_prices', 'bom_template_item_costs', 'quote_costs', 'quote_bom_costs', 'quote_item_costs',
                           'company_cost_settings', 'purchase_orders', 'po_items', 'invoices', 'invoice_payments'] loop
    if estimator_test.n(format('select 1 from estimator.%I where company_id = %s', t, c1)) <> 0 then v_bad := v_bad || ' ' || t; end if;
  end loop;
  perform estimator_test.ok(v_bad = '', 'U1 reads ZERO rows of the cost-side tables:' || v_bad);
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.v_invoices where company_id = %s', c1)), 0::bigint, 'U1 reads no invoice');
  perform estimator_test.fails(format('insert into estimator.prices (company_id, brand_id, product_id, unit_cost) values (%s, %s, %s, 1)', c1, estimator_test.g('c1_b2'), estimator_test.g('c1_p3')), '42501', null);
  perform estimator_test.fails(format('insert into estimator.company_cost_settings (company_id) values (%s)', c1), null, null);

  perform estimator_test.as_user(estimator_test.u('m1'));
  v_bad := '';
  foreach t in array array['prices', 'price_models', 'pricelist_prices', 'bom_template_item_costs', 'quote_costs', 'quote_bom_costs', 'quote_item_costs',
                           'company_cost_settings', 'purchase_orders', 'po_items'] loop
    if estimator_test.n(format('select 1 from estimator.%I where company_id = %s', t, c1)) = 0 then v_bad := v_bad || ' ' || t; end if;
  end loop;
  perform estimator_test.ok(v_bad = '', 'M1 reads the cost-side tables (they do have rows):' || v_bad);

  -- the same quote through the functions: no cost key for the user, all three levels for the manager
  perform estimator_test.as_user(estimator_test.u('u1'));
  v_q := estimator.get_quote(c1, v_id);
  perform estimator_test.ok(v_q is not null and v_q->>'qno' like '%-0001', 'U1 reads the quote (all quotes of the company)');
  perform estimator_test.ok(position('"cost"' in v_q::text) = 0 and position('markup' in v_q::text) = 0 and position('unit_cost' in v_q::text) = 0,
                            'get_quote for U1 has no cost / markup key at any level');
  v_q := estimator.compute_quote(c1, null, estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1'), 2));
  perform estimator_test.ok(position('cost' in v_q::text) = 0 and position('markup' in v_q::text) = 0, 'compute_quote for U1 has no cost / markup');
  perform estimator_test.ok((v_q->'header'->>'payable')::numeric > 0, 'U1 gets a priced preview');
  perform estimator_test.as_user(estimator_test.u('m1'));
  v_q := estimator.get_quote(c1, v_id);
  perform estimator_test.ok(v_q->'cost' is not null and v_q->'boms'->0->'cost' is not null and v_q->'boms'->0->'items'->0->'cost' is not null,
                            'get_quote for M1 has the cost part on quote, BOM and line');
  v_q := estimator.compute_quote(c1, null, estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1'), 2));
  perform estimator_test.ok(v_q->'header'->'cost' is not null, 'compute_quote for M1 has the cost part');

  -- sell prices for the user: cost x 1.2, no cost column
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.eq(estimator_test.val(format('select sell_rate::text from estimator.sell_prices(%s) where brand_id = %s and product_id = %s', c1, estimator_test.g('c1_b1'), estimator_test.g('c1_p1'))), '120.00', 'sell price = cost 100 x 1.20');
  perform estimator_test.eq(estimator_test.val(format('select sell_rate::text from estimator.sell_prices(%s, (select id from estimator.pricelists where company_id = %s and name = ''PL cost test'')) where brand_id = %s and product_id = %s',
        c1, c1, estimator_test.g('c1_b1'), estimator_test.g('c1_p1'))), '108.00', 'the pricelist price (90) wins: 90 x 1.20');
end $$;
do $$
begin
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.eq(estimator_test.n(format('select * from estimator.sell_prices(%s)', estimator_test.g('c2'))), 0::bigint, 'sell_prices of another company is empty');
  perform estimator_test.as_owner();
end $$;

-- ── 1.8 customers: any member adds, a user edits only its own; documents; notes; drafts ──
do $$
declare c1 bigint := estimator_test.g('c1'); v_own bigint; v_q jsonb; v_qid bigint;
begin
  perform estimator_test.as_user(estimator_test.u('u1'));
  insert into estimator.customers (company_id, name) values (c1, 'U1 customer') returning id into v_own;
  perform estimator_test.eq(estimator_test.affected(format('update estimator.customers set phone = ''1'' where id = %s', v_own)), 1::bigint, 'U1 edits its own customer');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.customers set phone = ''1'' where id = %s', estimator_test.g('c1_cust'))), 0::bigint, 'U1 cannot edit the customer M1 created');
  perform estimator_test.fails(format('delete from estimator.customers where id = %s', v_own), '42501', null);
  perform estimator_test.fails(format('insert into estimator.customers (company_id, name, gstin) values (%s, ''Bad'', ''NOTAGSTIN'')', c1), '23514', null);
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.eq(estimator_test.affected(format('update estimator.customers set phone = ''2'' where id = %s', v_own)), 1::bigint, 'M1 edits any customer of its company');
  -- GSTIN unique per company, allowed in the other company
  insert into estimator.customers (company_id, name, gstin) values (c1, 'G1', '24ABCDE1234F1Z5');
  perform estimator_test.fails(format('insert into estimator.customers (company_id, name, gstin) values (%s, ''G2'', ''24ABCDE1234F1Z5'')', c1), '23505', null);
  perform estimator_test.as_user(estimator_test.u('m2'));
  insert into estimator.customers (company_id, name, gstin) values (estimator_test.g('c2'), 'G3', '24ABCDE1234F1Z5');

  -- documents: member inserts, only manager voids, the void is final and its time is the database's
  perform estimator_test.as_owner();
  perform estimator_test.as_user(estimator_test.u('u1'));
  insert into estimator.customer_documents (company_id, customer_id, doc_type, title, storage_path, mime_type, size_bytes, sha256)
  values (c1, v_own, 'PAN Card', 'pan', c1 || '/customers/' || v_own || '/' || gen_random_uuid() || '.pdf', 'application/pdf', 100, repeat('a', 64));
  perform estimator_test.fails(format('insert into estimator.customer_documents (company_id, customer_id, title, storage_path, mime_type, size_bytes, sha256) values (%s, %s, ''x'', ''%s/customers/%s/%s.svg'', ''image/svg+xml'', 1, repeat(''a'',64))', c1, v_own, c1, v_own, gen_random_uuid()), '23514', null);
  perform estimator_test.fails(format('insert into estimator.customer_documents (company_id, customer_id, title, storage_path, mime_type, size_bytes, sha256) values (%s, %s, ''x'', ''%s/customers/%s/%s.pdf'', ''application/pdf'', 1, repeat(''a'',64))', c1, v_own, estimator_test.g('c2'), v_own, gen_random_uuid()), '23514', null);
  perform estimator_test.eq(estimator_test.affected(format('update estimator.customer_documents set void_at = now(), void_reason = ''x'' where company_id = %s', c1)), 0::bigint, 'U1 cannot void a document');
  perform estimator_test.fails(format('update estimator.customer_documents set storage_path = ''x'' where company_id = %s', c1), '42501', null);
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.eq(estimator_test.affected(format('update estimator.customer_documents set void_at = ''2001-01-01'', void_reason = ''wrong file'' where company_id = %s', c1)), 1::bigint, 'M1 voids a document');
  perform estimator_test.ok(estimator_test.val(format('select void_at > now() - interval ''1 minute'' from estimator.customer_documents where company_id = %s', c1)) = 'true', 'the void time is set by the database, not the client');
  perform estimator_test.fails(format('update estimator.customer_documents set void_at = null, void_reason = null where company_id = %s', c1), '42501', null);

  -- notes and drafts
  perform estimator_test.claims_of(estimator_test.u('m1'));
  v_q := estimator.save_quote(c1, null, null, estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1')));
  v_qid := (v_q->'quote'->>'id')::bigint;
  perform estimator_test.claims_of(null);
  perform estimator_test.as_user(estimator_test.u('u1'));
  insert into estimator.quote_notes (company_id, quote_id, note, author_name) values (c1, v_qid, 'note by U1', 'U1');
  perform estimator_test.as_user(estimator_test.u('m1'));
  insert into estimator.quote_notes (company_id, quote_id, note, author_name) values (c1, v_qid, 'note by M1', 'M1');
  perform estimator_test.fails(format('update estimator.quote_notes set note = ''edited'' where quote_id = %s', v_qid), '42501', null);
  perform estimator_test.eq(estimator_test.affected(format('update estimator.quote_notes set void_at = now() where quote_id = %s', v_qid)), 2::bigint, 'a manager voids any note');
  perform estimator_test.as_user(estimator_test.u('u1'));
  insert into estimator.quote_notes (company_id, quote_id, note, author_name) values (c1, v_qid, 'second by U1', 'U1');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.quote_notes set void_at = now() where quote_id = %s and note = ''second by U1''', v_qid)), 1::bigint, 'the writer voids its own note');
  perform estimator_test.as_user(estimator_test.u('m1'));
  insert into estimator.quote_notes (company_id, quote_id, note, author_name) values (c1, v_qid, 'M1 live note', 'M1');
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.eq(estimator_test.affected(format('update estimator.quote_notes set void_at = now() where quote_id = %s and note = ''M1 live note''', v_qid)), 0::bigint, 'a user cannot void another user''s note');

  insert into estimator.quote_drafts (company_id, draft_key, payload) values (c1, 'new', '{"a":1}');
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.quote_drafts'), 0::bigint, 'a draft is private to its owner (M1 sees none of U1)');
  perform estimator_test.fails(format('insert into estimator.quote_drafts (company_id, user_id, draft_key, payload) values (%s, %L, ''q1'', ''{}'')', c1, estimator_test.u('u1')), '42501', null);
  perform estimator_test.as_owner();
end $$;

-- ── 1.9 files: storage policies (second layer) ──────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2'); v_path1 text; v_path2 text; v_logo text;
begin
  if to_regclass('storage.objects') is null or not exists (select 1 from storage.buckets where id = 'estimator-files') then
    raise notice 'no storage.objects / bucket estimator-files here: file checks skipped';
    return;
  end if;
  perform estimator_test.ok((select not public from storage.buckets where id = 'estimator-files'), 'the bucket estimator-files is private');
  v_path1 := c1 || '/customers/' || estimator_test.g('c1_cust') || '/' || gen_random_uuid() || '.pdf';
  v_path2 := c2 || '/customers/' || estimator_test.g('c2_cust') || '/' || gen_random_uuid() || '.pdf';
  v_logo := c1 || '/logo/' || gen_random_uuid() || '.png';
  perform estimator_test.as_user(estimator_test.u('u1'));
  insert into storage.objects (bucket_id, name) values ('estimator-files', v_path1);
  perform estimator_test.fails(format('insert into storage.objects (bucket_id, name) values (''estimator-files'', %L)', v_path2), '42501', null);
  perform estimator_test.fails(format('insert into storage.objects (bucket_id, name) values (''estimator-files'', %L)', v_logo), '42501', null);
  perform estimator_test.fails(format('insert into storage.objects (bucket_id, name) values (''estimator-files'', %L)', c1 || '/customers/' || estimator_test.g('c1_cust') || '/' || gen_random_uuid() || '.svg'), '42501', null);
  perform estimator_test.fails(format('insert into storage.objects (bucket_id, name) values (''estimator-files'', %L)', c1 || '/customers/' || estimator_test.g('c1_cust') || '/../x.pdf'), '42501', null);
  perform estimator_test.fails(format('insert into storage.objects (bucket_id, name) values (''estimator-files'', %L)', c1 || '/customers/' || estimator_test.g('c2_cust') || '/' || gen_random_uuid() || '.pdf'), '42501', null);   -- a customer of the other company
  perform estimator_test.eq(estimator_test.affected(format('update storage.objects set name = name where name = %L', v_path1)), 0::bigint, 'objects cannot be updated');
  perform estimator_test.eq(estimator_test.affected(format('delete from storage.objects where name = %L', v_path1)), 0::bigint, 'a user cannot delete a file');
  perform estimator_test.as_user(estimator_test.u('admin'));
  -- the company in the path must exist and be active/writable (a path under a company that does not exist, or an archived one)
  perform estimator_test.fails(format('insert into storage.objects (bucket_id, name) values (''estimator-files'', %L)', '999999999/logo/' || gen_random_uuid() || '.png'), '42501', null);
  insert into storage.objects (bucket_id, name) values ('estimator-files', v_logo);
  perform estimator_test.eq(estimator_test.affected(format('delete from storage.objects where name = %L', v_logo)), 1::bigint, 'the admin may delete a logo');
  perform estimator_test.eq(estimator_test.affected(format('delete from storage.objects where name = %L', v_path1)), 0::bigint, 'not even the admin deletes a customer document');
  perform estimator_test.as_owner();
  insert into storage.objects (bucket_id, name) values ('estimator-files', v_path2);
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from storage.objects where bucket_id = ''estimator-files'' and name = %L', v_path2)), 0::bigint, 'U1 cannot read a file of C2');
  perform estimator_test.eq(estimator_test.n(format('select 1 from storage.objects where bucket_id = ''estimator-files'' and name = %L', v_path1)), 1::bigint, 'U1 reads a file of C1');
  perform estimator_test.as_user(estimator_test.u('x'));
  perform estimator_test.eq(estimator_test.n('select 1 from storage.objects where bucket_id = ''estimator-files'''), 0::bigint, 'X reads no file');
  perform estimator_test.as_owner();
end $$;

-- ── 1.10 v_customers: the customers list with quote_count and doc_count (same RLS as the tables, SELECT only) ──
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2'); cu bigint := estimator_test.g('c1_cust'); cu2 bigint := estimator_test.g('c2_cust');
  q3 jsonb; r record;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator.save_quote(c1, null, null, estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1'), 1, jsonb_build_object('customer_id', cu)));
  perform estimator.save_quote(c1, null, null, estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1'), 1, jsonb_build_object('customer_id', cu)));
  q3 := estimator.save_quote(c1, null, null, estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1'), 1, jsonb_build_object('customer_id', cu)))->'quote';
  perform estimator.set_quote_status(c1, (q3->>'id')::bigint, (q3->>'updated_at')::timestamptz, 'void', 'duplicate');     -- a void quote is not counted
  perform estimator_test.as_user(estimator_test.u('m2'));
  perform estimator.save_quote(c2, null, null, estimator_test.qin(estimator_test.g('c2_p1'), estimator_test.g('c2_b1'), 1, jsonb_build_object('customer_id', cu2)));
  perform estimator_test.as_owner();
  insert into estimator.customer_documents (company_id, customer_id, doc_type, title, storage_path, mime_type, size_bytes, sha256)
  values (c1, cu, 'PAN Card', 'live', c1 || '/customers/' || cu || '/' || gen_random_uuid() || '.pdf', 'application/pdf', 10, repeat('b', 64)),
         (c1, cu, 'GST Certificate', 'also live', c1 || '/customers/' || cu || '/' || gen_random_uuid() || '.pdf', 'application/pdf', 10, repeat('c', 64));
  insert into estimator.customer_documents (company_id, customer_id, doc_type, title, storage_path, mime_type, size_bytes, sha256, void_at, void_reason)
  values (c1, cu, 'Other', 'voided', c1 || '/customers/' || cu || '/' || gen_random_uuid() || '.pdf', 'application/pdf', 10, repeat('d', 64), now(), 'wrong file');
  insert into estimator.customer_documents (company_id, customer_id, doc_type, title, storage_path, mime_type, size_bytes, sha256)
  values (c2, cu2, 'Other', 'other company', c2 || '/customers/' || cu2 || '/' || gen_random_uuid() || '.pdf', 'application/pdf', 10, repeat('e', 64));

  perform estimator_test.as_user(estimator_test.u('u1'));
  select * into r from estimator.v_customers where id = cu;
  perform estimator_test.eq(r.quote_count, 2, 'U1 sees quote_count 2 (3 quotes, one void)');
  perform estimator_test.eq(r.doc_count, 2, 'U1 sees doc_count 2 (3 documents, one void)');
  perform estimator_test.eq(r.name, 'Cust 1', 'the customer columns come with it');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.v_customers where company_id = %s', c2)), 0::bigint, 'U1 sees no customer of C2 in the list');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.v_customers where id = %s', cu2)), 0::bigint, 'nor by id');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.v_customers where company_id = %s', c1)),
                            (select count(*) from estimator.customers where company_id = c1), 'one row per customer of C1 (the counters add no duplicates)');
  perform estimator_test.eq(estimator_test.val(format('select quote_count::text from estimator.v_customers where company_id = %s and id <> %s limit 1', c1, cu)), '0', 'a customer without quotes has 0');
  -- order of the list: name asc, id asc (the API sorts; the view returns every row once)
  perform estimator_test.fails(format('insert into estimator.v_customers (company_id, name) values (%s, ''x'')', c1), '42501', null);
  perform estimator_test.fails(format('update estimator.v_customers set name = ''x'' where id = %s', cu), '42501', null);
  perform estimator_test.fails(format('delete from estimator.v_customers where id = %s', cu), '42501', null);
  -- the columns the document list needs: void_at, void_reason, sha256 are readable by a user
  perform estimator_test.eq(estimator_test.n(format('select void_at, void_reason, sha256, created_at, created_by from estimator.customer_documents where customer_id = %s and void_at is not null and void_reason = ''wrong file'' and sha256 = repeat(''d'', 64)', cu)), 1::bigint, 'U1 reads void_at, void_reason and sha256 of a document');
  -- the manager of C2 sees C2 only, with its own count
  perform estimator_test.as_user(estimator_test.u('m2'));
  perform estimator_test.eq(estimator_test.val(format('select quote_count || ''/'' || doc_count from estimator.v_customers where id = %s', cu2)), '1/1', 'M2 sees 1 quote and 1 document of its customer');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.v_customers where company_id = %s', c1)), 0::bigint, 'M2 sees nothing of C1');
  -- a login without access sees nothing; anon cannot even select
  perform estimator_test.as_user(estimator_test.u('x'));
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.v_customers'), 0::bigint, 'X sees no customer');
  perform estimator_test.as_anon();
  perform estimator_test.fails('select 1 from estimator.v_customers', '42501', null);
  perform estimator_test.as_owner();
  perform estimator_test.ok(not has_table_privilege('authenticated', 'estimator.v_customers', 'insert')
                            and not has_table_privilege('authenticated', 'estimator.v_customers', 'update')
                            and not has_table_privilege('authenticated', 'estimator.v_customers', 'delete')
                            and has_table_privilege('authenticated', 'estimator.v_customers', 'select'), 'v_customers: SELECT only');
  -- nobody deletes a customer, anywhere (archive only: is_active)
  perform estimator_test.ok(not has_table_privilege('authenticated', 'estimator.customers', 'delete'), 'no DELETE on customers for the API roles');
end $$;
