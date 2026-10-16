-- 05  Company isolation, attacked from the INSIDE: a login that opens TWO companies (manager "MM" of C1 + C2) passes its own company in p_company
--     and an id that belongs to the OTHER one. RLS cannot help here (MM may read both companies), so the only guard is "company_id = p_company"
--     in the functions and the composite foreign keys (x_id, company_id) in the tables.
--     Also: p_company = NULL, an archived company, a membership removed in the middle, a brand-new company (empty, own counters, own prefix),
--     and the three views.

-- text twin of estimator_test.g() for values that are not numbers (updated_at stamps)
create function estimator_test.gt(p_name text) returns text language sql stable as
$$ select current_setting('est_test.' || p_name) $$;

-- helper for this file only: a won quote of company p_company made by p_user
create function estimator_test.won_quote5(p_company bigint, p_user text, p_c text) returns jsonb language plpgsql as $$
declare q jsonb;
begin
  perform estimator_test.as_user(estimator_test.u(p_user));
  q := estimator.save_quote(p_company, null, null,
        estimator_test.qin(estimator_test.g(p_c || '_p1'), estimator_test.g(p_c || '_b1'), 4))->'quote';
  return estimator.set_quote_status(p_company, (q->>'id')::bigint, (q->>'updated_at')::timestamptz, 'won');
end $$;

-- ── 5.1 fixture: MM opens C1 + C2; groups, templates, pricelists, a won quote with invoice + payment and a PO in C2 ──
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2'); c bigint; k int := 0; g bigint; pl bigint; t jsonb; q jsonb; inv jsonb; q3 jsonb; po jsonb;
begin
  perform estimator_test.mk_user('mm', 'manager', c1);
  insert into estimator.user_companies (user_id, company_id) values (estimator_test.u('mm'), c2);
  foreach c in array array[c1, c2] loop
    k := k + 1;
    insert into estimator.bom_groups (company_id, name) values (c, 'Group ' || k) returning id into g;
    perform estimator_test.put('c' || k || '_grp', g::text);
    insert into estimator.pricelists (company_id, name) values (c, 'List ' || k) returning id into pl;
    perform estimator_test.put('c' || k || '_pl', pl::text);
    -- a pricelist price that exists only in this company and is recognisable: cost 77 (sell 92.40 at the default markup of 20)
    insert into estimator.pricelist_prices (company_id, pricelist_id, brand_id, product_id, unit_cost)
    values (c, pl, estimator_test.g('c' || k || '_b2'), estimator_test.g('c' || k || '_p10'), 77);
  end loop;
  -- a template in each company, made by that company's manager
  perform estimator_test.as_user(estimator_test.u('m1'));
  t := estimator.save_bom_template(c1, null, null, jsonb_build_object('name', 'Tmpl 1', 'group_id', estimator_test.g('c1_grp')),
        jsonb_build_array(jsonb_build_object('product_id', estimator_test.g('c1_p1'), 'brand_id', estimator_test.g('c1_b1'), 'qty', 2)));
  perform estimator_test.put('c1_tmpl', t->>'id'); perform estimator_test.put('c1_tmpl_v', t->>'updated_at');
  perform estimator_test.as_user(estimator_test.u('m2'));
  t := estimator.save_bom_template(c2, null, null, jsonb_build_object('name', 'Tmpl 2', 'group_id', estimator_test.g('c2_grp')),
        jsonb_build_array(jsonb_build_object('product_id', estimator_test.g('c2_p1'), 'brand_id', estimator_test.g('c2_b1'), 'qty', 2)));
  perform estimator_test.put('c2_tmpl', t->>'id'); perform estimator_test.put('c2_tmpl_v', t->>'updated_at');
  -- C2: a won quote with an invoice and a payment; another quote with a purchase order
  q := estimator_test.won_quote5(c2, 'm2', 'c2');
  perform estimator_test.put('c2_q', q->>'id'); perform estimator_test.put('c2_qv', q->>'updated_at');
  inv := estimator.create_invoice_from_quote(c2, (q->>'id')::bigint, (q->>'updated_at')::timestamptz);
  perform estimator_test.put('c2_inv', inv->>'id'); perform estimator_test.put('c2_inv_v', inv->>'updated_at');
  inv := estimator.record_payment(c2, (inv->>'id')::bigint, estimator.today_ist(), 100, 'Cash');
  perform estimator_test.put('c2_pay', inv->'payments'->0->>'id'); perform estimator_test.put('c2_inv_v', inv->>'updated_at');
  q3 := estimator.save_quote(c2, null, null, estimator_test.qin(estimator_test.g('c2_p1'), estimator_test.g('c2_b1'), 3))->'quote';
  perform estimator_test.put('c2_q3', q3->>'id'); perform estimator_test.put('c2_q3v', q3->>'updated_at');
  po := estimator.create_po_from_quote(c2, (q3->>'id')::bigint);
  perform estimator_test.put('c2_po', po->>'id'); perform estimator_test.put('c2_po_v', po->>'updated_at');
  -- C2 also has a plain draft quote of a second kind, so counts differ from C1
  -- C1: one won quote with an invoice (first invoice of the financial year in C1)
  q := estimator_test.won_quote5(c1, 'm1', 'c1');
  perform estimator_test.put('c1_q', q->>'id');
  inv := estimator.create_invoice_from_quote(c1, (q->>'id')::bigint, (q->>'updated_at')::timestamptz);
  perform estimator_test.put('c1_inv', inv->>'id');
  perform estimator_test.eq(inv->>'invoice_no', 'INV/' || estimator.fy_of(estimator.today_ist()) || '/0001', 'C1 first invoice');
  perform estimator_test.as_owner();
end $$;

-- ── 5.2 MM, company = C1, ids of C2: every id-taking function refuses ───────
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2');
  p1 bigint := estimator_test.g('c1_p1'); b1 bigint := estimator_test.g('c1_b1');
  c2q bigint := estimator_test.g('c2_q'); c2inv bigint := estimator_test.g('c2_inv'); c2po bigint := estimator_test.g('c2_po'); c2pay bigint := estimator_test.g('c2_pay');
begin
  perform estimator_test.as_user(estimator_test.u('mm'));
  -- MM really does open both (so the refusals below are about the id, not about membership)
  perform estimator_test.ok(c1 = any (estimator.my_company_ids()) and c2 = any (estimator.my_company_ids()), 'MM opens C1 and C2');
  perform estimator_test.ok(estimator.get_quote(c2, c2q) is not null, 'MM reads the C2 quote with company = C2 (control)');
  -- reads: right id, wrong company -> nothing
  perform estimator_test.ok(estimator.get_quote(c1, c2q) is null, 'get_quote(C1, C2 quote) is null');
  perform estimator_test.ok(estimator.get_invoice(c1, c2inv) is null, 'get_invoice(C1, C2 invoice) is null');
  perform estimator_test.ok(estimator.get_purchase_order(c1, c2po) is null, 'get_purchase_order(C1, C2 PO) is null');
  -- quotes
  perform estimator_test.fails(format('select estimator.save_quote(%s, %s, %L, %L::jsonb)', c1, c2q, estimator_test.gt('c2_qv'), estimator_test.qin(p1, b1)::text), 'PT404', null);
  perform estimator_test.fails(format('select estimator.compute_quote(%s, %s, %L::jsonb)', c1, c2q, estimator_test.qin(p1, b1)::text), 'PT404', null);
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1, estimator_test.qin(p1, b1, 1, jsonb_build_object('pricelist_id', estimator_test.g('c2_pl')))::text), 'PT400', '%pricelist does not exist%');
  perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, estimator_test.qin(p1, b1, 1, jsonb_build_object('pricelist_id', estimator_test.g('c2_pl')))::text), 'PT400', '%pricelist does not exist%');
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1,
      jsonb_set(estimator_test.qin(p1, b1), '{boms,0,template_id}', to_jsonb(estimator_test.g('c2_tmpl')))::text), 'PT400', '%template that does not exist%');
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1, estimator_test.qin(estimator_test.g('c2_p1'), b1)::text), 'PT400', '%product does not exist%');
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1, estimator_test.qin(p1, estimator_test.g('c2_b1'))::text), 'PT400', '%brand does not exist%');
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1, estimator_test.qin(p1, b1, 1, jsonb_build_object('customer_id', estimator_test.g('c2_cust')))::text), 'PT400', '%customer does not exist%');
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''sent'')', c1, c2q, estimator_test.gt('c2_qv')), 'PT404', null);
  -- invoices, payments, purchase orders
  perform estimator_test.fails(format('select estimator.create_invoice_from_quote(%s, %s, now())', c1, c2q), 'PT404', null);
  perform estimator_test.fails(format('select estimator.update_invoice(%s, %s, now(), current_date, ''x'')', c1, c2inv), 'PT404', null);
  perform estimator_test.fails(format('select estimator.void_invoice(%s, %s, now(), ''x'')', c1, c2inv), 'PT404', null);
  perform estimator_test.fails(format('select estimator.record_payment(%s, %s, current_date, 10, ''Cash'')', c1, c2inv), 'PT404', null);
  perform estimator_test.fails(format('select estimator.void_payment(%s, %s, ''x'')', c1, c2pay), 'PT404', null);
  perform estimator_test.fails(format('select estimator.create_po_from_quote(%s, %s)', c1, estimator_test.g('c2_q3')), 'PT404', null);
  perform estimator_test.fails(format('select estimator.void_purchase_order(%s, %s, now(), ''x'')', c1, c2po), 'PT404', null);
  perform estimator_test.fails(format('select estimator.po_mark_reviewed(%s, %s, now())', c1, c2po), 'PT404', null);
  -- the C2 documents are untouched
  perform estimator_test.as_owner();
  perform estimator_test.eq((select count(*) from estimator.invoice_payments where invoice_id = c2inv), 1::bigint, 'C2 invoice still has exactly its one payment');
  perform estimator_test.eq((select status from estimator.quotes where id = c2q), 'invoiced', 'C2 quote unchanged');
  perform estimator_test.eq((select status from estimator.purchase_orders where id = c2po), 'pending', 'C2 purchase order unchanged');
end $$;

-- ── 5.3 masters, prices, pricelists, templates: ids of C2 with company = C1 (INVOKER functions have only the company filter to rely on) ──
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2');
  c1pl bigint := estimator_test.g('c1_pl'); c2pl bigint := estimator_test.g('c2_pl'); n_before bigint; r jsonb;
begin
  perform estimator_test.as_user(estimator_test.u('mm'));
  -- set_pricelist_customers (security invoker)
  perform estimator_test.fails(format('select estimator.set_pricelist_customers(%s, %s, array[%s]::bigint[])', c1, c1pl, estimator_test.g('c2_cust')), 'PT400', '%customers does not exist%');
  perform estimator_test.fails(format('select estimator.set_pricelist_customers(%s, %s, array[%s]::bigint[])', c1, c2pl, estimator_test.g('c1_cust')), 'PT404', null);
  r := estimator.set_pricelist_customers(c1, c1pl, array[estimator_test.g('c1_cust')]);
  perform estimator_test.eq(jsonb_array_length(r->'customer_ids'), 1, 'control: assigning an own customer works');
  -- delete_master (security invoker): the id of a C2 master with company = C1
  perform estimator_test.fails(format('select estimator.delete_master(%s, ''brand'', %s)', c1, estimator_test.g('c2_b2')), 'PT404', null);
  perform estimator_test.fails(format('select estimator.delete_master(%s, ''product'', %s)', c1, estimator_test.g('c2_p3')), 'PT404', null);
  perform estimator_test.fails(format('select estimator.delete_master(%s, ''unit'', %s)', c1, estimator_test.g('c2_unit')));      -- refused (409: it is used in C2, or 404)
  perform estimator_test.fails(format('select estimator.delete_master(%s, ''category'', %s)', c1, estimator_test.g('c2_cat')));      -- refused (409: it is used in C2, or 404)
  perform estimator_test.fails(format('select estimator.delete_master(%s, ''bom_group'', %s)', c1, estimator_test.g('c2_grp')));      -- refused (409: it is used in C2, or 404)
  -- save_price_cells (definer)
  perform estimator_test.fails(format('select estimator.save_price_cells(%s, null, %L::jsonb)', c1, jsonb_build_array(jsonb_build_object('brand_id', estimator_test.g('c2_b1'), 'product_id', estimator_test.g('c1_p1'), 'unit_cost', 5))::text), 'PT409', null);
  perform estimator_test.fails(format('select estimator.save_price_cells(%s, null, %L::jsonb)', c1, jsonb_build_array(jsonb_build_object('brand_id', estimator_test.g('c1_b1'), 'product_id', estimator_test.g('c2_p1'), 'unit_cost', 5))::text), 'PT409', null);
  perform estimator_test.fails(format('select estimator.save_price_cells(%s, %s, %L::jsonb)', c1, c2pl, jsonb_build_array(jsonb_build_object('brand_id', estimator_test.g('c1_b1'), 'product_id', estimator_test.g('c1_p1'), 'unit_cost', 5))::text), 'PT404', null);
  -- a cell that would CLEAR a price of C2 through a C1 call
  perform estimator_test.fails(format('select estimator.save_price_cells(%s, null, %L::jsonb)', c1, jsonb_build_array(jsonb_build_object('brand_id', estimator_test.g('c2_b1'), 'product_id', estimator_test.g('c2_p1'), 'unit_cost', null))::text), 'PT409', null);
  -- save_bom_template (definer): a template, a group, a product, a brand of C2
  perform estimator_test.fails(format('select estimator.save_bom_template(%s, %s, %L, %L::jsonb, ''[]''::jsonb)', c1, estimator_test.g('c2_tmpl'), estimator_test.gt('c2_tmpl_v'), '{"name":"Hijack"}'), 'PT404', null);
  perform estimator_test.fails(format('select estimator.save_bom_template(%s, null, null, %L::jsonb, ''[]''::jsonb)', c1, jsonb_build_object('name', 'Wrong group', 'group_id', estimator_test.g('c2_grp'))::text), '23503', null);
  perform estimator_test.fails(format('select estimator.save_bom_template(%s, null, null, ''{"name":"Wrong product"}''::jsonb, %L::jsonb)', c1,
      jsonb_build_array(jsonb_build_object('product_id', estimator_test.g('c2_p1'), 'brand_id', estimator_test.g('c1_b1'), 'qty', 1))::text), '23503', null);
  perform estimator_test.fails(format('select estimator.save_bom_template(%s, null, null, ''{"name":"Wrong brand"}''::jsonb, %L::jsonb)', c1,
      jsonb_build_array(jsonb_build_object('product_id', estimator_test.g('c1_p1'), 'brand_id', estimator_test.g('c2_b1'), 'qty', 1))::text), '23503', null);
  -- sell_prices of C1 with the pricelist of C2 must not carry the C2 price (cost 77 -> sell 92.40)
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.sell_prices(%s, %s) where sell_rate = 92.40', c1, c2pl)), 0::bigint, 'sell_prices(C1, C2 pricelist) shows no C2 price');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.sell_prices(%s, %s)', c1, c2pl)), estimator_test.n(format('select 1 from estimator.sell_prices(%s, null)', c1)), 'and equals the plain C1 matrix');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.sell_prices(%s, %s) where sell_rate = 92.40', c1, c1pl)), 1::bigint, 'control: the C1 pricelist price is there for C1');
  -- master_usage counts only what the caller's companies hold; ids are globally unique, the C2 brand is "used" by nothing in C1
  -- everything of C2 is still there
  perform estimator_test.as_owner();
  perform estimator_test.eq((select count(*) from estimator.brands where company_id = c2), 2::bigint, 'C2 brands intact');
  perform estimator_test.eq((select count(*) from estimator.prices where company_id = c2), 3::bigint, 'C2 prices intact');
  perform estimator_test.eq((select count(*) from estimator.pricelist_assignments where company_id = c2), 0::bigint, 'nothing was assigned in C2');
  perform estimator_test.eq((select count(*) from estimator.bom_templates where company_id = c2), 1::bigint, 'C2 template intact');
end $$;

-- ── 5.4 direct table writes of MM (member of both): the composite foreign keys and the move-guard ──
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2');
begin
  perform estimator_test.as_user(estimator_test.u('mm'));
  perform estimator_test.fails(format('insert into estimator.quote_notes (company_id, quote_id, note) values (%s, %s, ''note on a foreign quote'')', c1, estimator_test.g('c2_q')), '23503', null);
  perform estimator_test.fails(format('update estimator.products set category_id = %s where id = %s', estimator_test.g('c2_cat'), estimator_test.g('c1_p1')), '23503', null);
  perform estimator_test.fails(format('update estimator.products set unit_id = %s where id = %s', estimator_test.g('c2_unit'), estimator_test.g('c1_p1')), '23503', null);
  perform estimator_test.fails(format('insert into estimator.pricelist_assignments (company_id, pricelist_id, customer_id) values (%s, %s, %s)', c1, estimator_test.g('c1_pl'), estimator_test.g('c2_cust')), '23503', null);
  delete from estimator.pricelist_assignments where company_id = c1;        -- (the control in 5.3 assigned the C1 customer; the primary key would answer before the foreign key)
  perform estimator_test.fails(format('insert into estimator.pricelist_assignments (company_id, pricelist_id, customer_id) values (%s, %s, %s)', c1, estimator_test.g('c2_pl'), estimator_test.g('c1_cust')), '23503', null);
  perform estimator_test.fails(format('insert into estimator.prices (company_id, brand_id, product_id, unit_cost) values (%s, %s, %s, 1)', c1, estimator_test.g('c2_b2'), estimator_test.g('c1_p3')), '23503', null);
  perform estimator_test.fails(format('insert into estimator.pricelist_prices (company_id, pricelist_id, brand_id, product_id, unit_cost) values (%s, %s, %s, %s, 1)', c1, estimator_test.g('c1_pl'), estimator_test.g('c2_b1'), estimator_test.g('c1_p3')), '23503', null);
  perform estimator_test.fails(format('update estimator.pricelists set brand_id = %s where id = %s', estimator_test.g('c2_b1'), estimator_test.g('c1_pl')), '23503', null);
  perform estimator_test.fails(format('update estimator.pricelists set category_id = %s where id = %s', estimator_test.g('c2_cat'), estimator_test.g('c1_pl')), '23503', null);
  perform estimator_test.fails(format('update estimator.bom_templates set group_id = %s where id = %s', estimator_test.g('c2_grp'), estimator_test.g('c1_tmpl')), '23503', null);
  perform estimator_test.fails(format('insert into estimator.bom_template_items (company_id, template_id, line_no, product_id, brand_id, qty) values (%s, %s, 9, %s, %s, 1)', c1, estimator_test.g('c1_tmpl'), estimator_test.g('c2_p1'), estimator_test.g('c1_b1')), '23503', null);
  perform estimator_test.fails(format('insert into estimator.bom_template_items (company_id, template_id, line_no, product_id, brand_id, qty) values (%s, %s, 9, %s, %s, 1)', c1, estimator_test.g('c2_tmpl'), estimator_test.g('c1_p1'), estimator_test.g('c1_b1')), '23503', null);
  -- moving a row to the other company, although MM may write in both
  perform estimator_test.fails(format('update estimator.brands set company_id = %s where id = %s', c2, estimator_test.g('c1_b2')), '42501', '%another company%');
  perform estimator_test.fails(format('update estimator.customers set company_id = %s where id = %s', c2, estimator_test.g('c1_cust')), '42501', '%another company%');
  perform estimator_test.fails(format('update estimator.pricelists set company_id = %s where id = %s', c2, estimator_test.g('c1_pl')), '42501', '%another company%');
  -- the quote tables have no write grant at all, whatever the company
  perform estimator_test.fails(format('update estimator.quotes set company_id = %s where id = %s', c2, estimator_test.g('c1_q')), '42501', null);
  perform estimator_test.fails(format('insert into estimator.quotes (company_id, qno) values (%s, ''HACK-1'')', c1), '42501', null);
  perform estimator_test.fails(format('update estimator.invoice_payments set amount = 1 where id = %s', estimator_test.g('c2_pay')), '42501', null);
  -- a draft is private to its owner AND to its company: MM's draft of C1 is invisible when looking at C2 and vice versa
  insert into estimator.quote_drafts (company_id, draft_key, payload) values (c1, 'new', '{"marker":"C1 draft"}');
  insert into estimator.quote_drafts (company_id, draft_key, payload) values (c2, 'new', '{"marker":"C2 draft"}');
  perform estimator_test.eq(estimator_test.val(format('select payload->>''marker'' from estimator.quote_drafts where company_id = %s and draft_key = ''new''', c1)), 'C1 draft', 'draft of C1');
  perform estimator_test.eq(estimator_test.val(format('select payload->>''marker'' from estimator.quote_drafts where company_id = %s and draft_key = ''new''', c2)), 'C2 draft', 'draft of C2 is a different row');
  perform estimator_test.fails(format('insert into estimator.quote_drafts (company_id, draft_key, payload) values (%s, ''new'', ''{}'')', c1), '23505', null);
  -- and a manager of another company reads neither
  perform estimator_test.as_user(estimator_test.u('m2'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.quote_drafts where company_id = %s', c1)), 0::bigint, 'M2 sees no draft of C1');
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.quote_drafts'), 0::bigint, 'and none of MM (drafts are private to the owner)');
  perform estimator_test.as_owner();
end $$;

-- ── 5.5 the three views and the activity feed, per company ──────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2');
begin
  perform estimator_test.as_user(estimator_test.u('m1'));      -- opens C1 only: NO filter in these queries on purpose
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.v_customers where company_id <> ' || c1), 0::bigint, 'v_customers: only C1 rows');
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.v_pricelists where company_id <> ' || c1), 0::bigint, 'v_pricelists: only C1 rows');
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.v_invoices where company_id <> ' || c1), 0::bigint, 'v_invoices: only C1 rows');
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.audit_log where company_id is distinct from ' || c1), 0::bigint, 'activity: only C1 events (a manager sees no auth/session event either)');
  perform estimator_test.ok(estimator_test.n('select 1 from estimator.audit_log where company_id = ' || c1) > 0, 'control: C1 has events');
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.companies'), 1::bigint, 'the company list shows C1 only');
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.company_settings'), 1::bigint, 'one settings row');
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.user_companies'), 1::bigint, 'one membership row (their own)');
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.profiles'), 1::bigint, 'one profile (their own)');
  -- MM sees events of both, each tagged with its own company
  perform estimator_test.as_user(estimator_test.u('mm'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.audit_log where company_id = %s and entity = ''quote'' and entity_id = %L', c1, estimator_test.g('c2_q') || '')), 0::bigint, 'an event of a C2 quote is not filed under C1');
  perform estimator_test.ok(estimator_test.n(format('select 1 from estimator.audit_log where company_id = %s and entity = ''quote'' and entity_id = %L', c2, estimator_test.g('c2_q') || '')) > 0, 'it is filed under C2');
  -- the dashboard of C1 does not count the quotes of C2
  perform estimator_test.eq((estimator.dashboard(c1)->'quotes'->>'total')::int, (select count(*)::int from estimator.quotes where company_id = c1 and status <> 'void'), 'dashboard(C1) counts C1 quotes');
  perform estimator_test.eq((estimator.dashboard(c2)->'quotes'->>'total')::int, (select count(*)::int from estimator.quotes where company_id = c2 and status <> 'void'), 'dashboard(C2) counts C2 quotes');
  perform estimator_test.ok((estimator.dashboard(c1)->'quotes'->>'total')::int <> (estimator.dashboard(c2)->'quotes'->>'total')::int, 'the two dashboards differ (C1 has 1 quote, C2 has 2)');
  perform estimator_test.as_owner();
end $$;

-- ── 5.6 p_company = NULL never reads or changes anything ────────────────────
do $$
declare p1 bigint := estimator_test.g('c1_p1'); b1 bigint := estimator_test.g('c1_b1'); r jsonb;
begin
  perform estimator_test.as_user(estimator_test.u('mm'));
  perform estimator_test.fails(format('select estimator.save_quote(null, null, null, %L::jsonb)', estimator_test.qin(p1, b1)::text));
  perform estimator_test.fails(format('select estimator.compute_quote(null, null, %L::jsonb)', estimator_test.qin(p1, b1)::text));
  perform estimator_test.fails(format('select estimator.set_quote_status(null, %s, now(), ''sent'')', estimator_test.g('c1_q')));
  perform estimator_test.fails(format('select estimator.create_invoice_from_quote(null, %s, now())', estimator_test.g('c1_q')));
  perform estimator_test.fails(format('select estimator.record_payment(null, %s, current_date, 1, ''Cash'')', estimator_test.g('c1_inv')));
  perform estimator_test.fails(format('select estimator.void_payment(null, %s, ''x'')', estimator_test.g('c2_pay')));
  perform estimator_test.fails(format('select estimator.create_po_from_quote(null, %s)', estimator_test.g('c1_q')));
  perform estimator_test.fails(format('select estimator.save_price_cells(null, null, %L::jsonb)', jsonb_build_array(jsonb_build_object('brand_id', estimator_test.g('c1_b1'), 'product_id', estimator_test.g('c1_p1'), 'unit_cost', 5))::text));
  perform estimator_test.fails(format('select estimator.set_pricelist_customers(null, %s, array[%s]::bigint[])', estimator_test.g('c1_pl'), estimator_test.g('c1_cust')));
  perform estimator_test.fails(format('select estimator.delete_master(null, ''brand'', %s)', estimator_test.g('c1_b2')));
  perform estimator_test.fails(format('select estimator.save_bom_template(null, null, null, ''{"name":"Null company"}''::jsonb, ''[]''::jsonb)'));
  perform estimator_test.ok(estimator.get_quote(null, estimator_test.g('c1_q')) is null, 'get_quote(NULL) is null');
  perform estimator_test.ok(estimator.get_invoice(null, estimator_test.g('c1_inv')) is null, 'get_invoice(NULL) is null');
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.sell_prices(null, null)'), 0::bigint, 'sell_prices(NULL) is empty');
  r := estimator.dashboard(null);
  perform estimator_test.eq((r->'quotes'->>'total')::int, 0, 'dashboard(NULL) is all zero');
  perform estimator_test.as_owner();
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.fails('select estimator.admin_set_counter(null, ''quote'', ''Q'', 5)');
  perform estimator_test.as_owner();
end $$;

-- ── 5.7 a membership removed in the middle takes effect on the very next call ──
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2');
begin
  delete from estimator.user_companies where user_id = estimator_test.u('mm') and company_id = c2;
  perform estimator_test.as_user(estimator_test.u('mm'));
  perform estimator_test.ok(not (c2 = any (estimator.my_company_ids())), 'MM no longer opens C2');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.quotes where company_id = %s', c2)), 0::bigint, 'no C2 quote is readable');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.customers where company_id = %s', c2)), 0::bigint, 'no C2 customer is readable');
  perform estimator_test.ok(estimator.get_quote(c2, estimator_test.g('c2_q')) is null, 'get_quote(C2) is null');
  perform estimator_test.fails(format('select estimator.dashboard(%s)', c2), 'PT403', null);
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c2, estimator_test.qin(estimator_test.g('c2_p1'), estimator_test.g('c2_b1'))::text), 'PT403', null);
  perform estimator_test.fails(format('select estimator.record_payment(%s, %s, current_date, 10, ''Cash'')', c2, estimator_test.g('c2_inv')), 'PT403', null);
  perform estimator_test.fails(format('select estimator.create_po_from_quote(%s, %s)', c2, estimator_test.g('c2_q3')), 'PT403', null);
  perform estimator_test.fails(format('insert into estimator.brands (company_id, name) values (%s, ''Sneaky'')', c2), '42501', null);
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.sell_prices(%s)', c2)), 0::bigint, 'sell_prices(C2) is empty');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.audit_log where company_id = %s', c2)), 0::bigint, 'no C2 activity');
  -- C1 keeps working
  perform estimator_test.ok(estimator.save_quote(c1, null, null, estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1'))) is not null, 'C1 still works');
  perform estimator_test.as_owner();
  insert into estimator.user_companies (user_id, company_id) values (estimator_test.u('mm'), c2);       -- back, for the next block
end $$;

-- ── 5.8 an ARCHIVED company: everything readable, nothing writable, by every function and table ──
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2'); n int;
begin
  update estimator.companies set is_active = false where id = c2;
  perform estimator_test.as_user(estimator_test.u('mm'));
  -- reads
  perform estimator_test.ok(estimator.get_quote(c2, estimator_test.g('c2_q')) is not null, 'archived: get_quote works');
  perform estimator_test.ok(estimator.get_invoice(c2, estimator_test.g('c2_inv')) is not null, 'archived: get_invoice works');
  perform estimator_test.ok(estimator.dashboard(c2) is not null, 'archived: dashboard works');
  perform estimator_test.ok(estimator_test.n(format('select 1 from estimator.sell_prices(%s)', c2)) > 0, 'archived: sell_prices works');
  perform estimator_test.ok(estimator_test.n(format('select 1 from estimator.customers where company_id = %s', c2)) > 0, 'archived: customers readable');
  perform estimator_test.ok(estimator.compute_quote(c2, null, estimator_test.qin(estimator_test.g('c2_p1'), estimator_test.g('c2_b1'))) is not null, 'archived: a preview works');
  -- writes: functions
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c2, estimator_test.qin(estimator_test.g('c2_p1'), estimator_test.g('c2_b1'))::text), 'PT403', null);
  perform estimator_test.fails(format('select estimator.save_quote(%s, %s, %L, %L::jsonb)', c2, estimator_test.g('c2_q3'), estimator_test.gt('c2_q3v'), estimator_test.qin(estimator_test.g('c2_p1'), estimator_test.g('c2_b1'))::text), 'PT403', null);
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''sent'')', c2, estimator_test.g('c2_q3'), estimator_test.gt('c2_q3v')), 'PT403', null);
  perform estimator_test.fails(format('select estimator.create_invoice_from_quote(%s, %s, now())', c2, estimator_test.g('c2_q3')), 'PT403', null);
  perform estimator_test.fails(format('select estimator.update_invoice(%s, %s, now(), current_date, ''x'')', c2, estimator_test.g('c2_inv')), 'PT403', null);
  perform estimator_test.fails(format('select estimator.record_payment(%s, %s, current_date, 10, ''Cash'')', c2, estimator_test.g('c2_inv')), 'PT403', null);
  perform estimator_test.fails(format('select estimator.void_payment(%s, %s, ''x'')', c2, estimator_test.g('c2_pay')), 'PT403', null);
  perform estimator_test.fails(format('select estimator.void_invoice(%s, %s, now(), ''x'')', c2, estimator_test.g('c2_inv')), 'PT403', null);
  perform estimator_test.fails(format('select estimator.create_po_from_quote(%s, %s)', c2, estimator_test.g('c2_q3')), 'PT403', null);
  perform estimator_test.fails(format('select estimator.void_purchase_order(%s, %s, now(), ''x'')', c2, estimator_test.g('c2_po')), 'PT403', null);
  perform estimator_test.fails(format('select estimator.po_mark_reviewed(%s, %s, now())', c2, estimator_test.g('c2_po')), 'PT403', null);
  perform estimator_test.fails(format('select estimator.save_price_cells(%s, null, %L::jsonb)', c2, jsonb_build_array(jsonb_build_object('brand_id', estimator_test.g('c2_b1'), 'product_id', estimator_test.g('c2_p1'), 'unit_cost', 5))::text), 'PT403', null);
  perform estimator_test.fails(format('select estimator.set_pricelist_customers(%s, %s, array[%s]::bigint[])', c2, estimator_test.g('c2_pl'), estimator_test.g('c2_cust')), 'PT403', null);
  perform estimator_test.fails(format('select estimator.delete_master(%s, ''unit'', %s)', c2, estimator_test.g('c2_unit')), 'PT403', null);
  perform estimator_test.fails(format('select estimator.save_bom_template(%s, null, null, ''{"name":"Late"}''::jsonb, ''[]''::jsonb)', c2), 'PT403', null);
  -- writes: tables (RLS says no; an UPDATE that matches no row changes 0 rows instead of failing)
  perform estimator_test.fails(format('insert into estimator.brands (company_id, name) values (%s, ''Late brand'')', c2), '42501', null);
  perform estimator_test.fails(format('insert into estimator.customers (company_id, name) values (%s, ''Late customer'')', c2), '42501', null);
  perform estimator_test.fails(format('insert into estimator.quote_drafts (company_id, draft_key, payload) values (%s, ''q99'', ''{}'')', c2), '42501', null);
  perform estimator_test.fails(format('insert into estimator.quote_notes (company_id, quote_id, note) values (%s, %s, ''late note'')', c2, estimator_test.g('c2_q3')), '42501', null);
  perform estimator_test.eq(estimator_test.affected(format('update estimator.customers set city = ''Late'' where company_id = %s', c2)), 0::bigint, 'archived: no customer can be updated');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.brands set note = ''Late'' where company_id = %s', c2)), 0::bigint, 'archived: no brand can be updated');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.po_items set vendor = ''Late'' where company_id = %s', c2)), 0::bigint, 'archived: no PO line can be updated');
  perform estimator_test.eq(estimator_test.affected(format('delete from estimator.pricelist_prices where company_id = %s', c2)), 0::bigint, 'archived: no pricelist price can be deleted');
  -- C1 is unaffected
  perform estimator_test.ok(estimator.save_quote(c1, null, null, estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1'))) is not null, 'C1 (active) still writes');
  perform estimator_test.as_owner();
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.fails(format('select estimator.admin_set_counter(%s, ''quote'', ''Q'', 500)', c2), '42501', null);
  perform estimator_test.eq(estimator_test.affected(format('update estimator.company_settings set tagline = ''x'' where company_id = %s', c2)), 0::bigint, 'archived: even the admin cannot edit its settings');
  perform estimator_test.as_owner();
  -- restore: writing works again
  update estimator.companies set is_active = true where id = c2;
  perform estimator_test.as_user(estimator_test.u('mm'));
  perform estimator_test.ok(estimator.save_quote(c2, null, null, estimator_test.qin(estimator_test.g('c2_p1'), estimator_test.g('c2_b1'))) is not null, 'restored: C2 writes again');
  perform estimator_test.as_owner();
end $$;

-- ── 5.9 a NEW company starts EMPTY, with its own counters and prefix, and only an admin (or someone the admin ticks) opens it ──
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2'); c3 bigint; t record; n bigint; q jsonb; q1 jsonb; fy text := estimator.fy_of(estimator.today_ist());
  v_unit bigint; v_cat bigint; v_b bigint; v_p bigint; inv jsonb;
begin
  perform estimator_test.as_user(estimator_test.u('admin'));
  select id into c3 from estimator.create_company('ZZ TEST C3 ' || to_char(clock_timestamp(), 'HH24MISSUS'));
  perform estimator_test.as_owner();
  update estimator.companies set is_test = true where id = c3;
  perform estimator_test.put('c3', c3::text);
  -- not one row of business data (the two settings rows are the only thing it owns)
  for t in select c.table_name from information_schema.columns c join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name
            where c.table_schema = 'estimator' and c.column_name = 'company_id' and tb.table_type = 'BASE TABLE'
              and c.table_name not in ('audit_log', 'company_settings', 'company_cost_settings') order by 1 loop
    execute format('select count(*) from estimator.%I where company_id = $1', t.table_name) into n using c3;
    perform estimator_test.eq(n, 0::bigint, 'new company: ' || t.table_name || ' is empty');
  end loop;
  perform estimator_test.eq((select count(*) from estimator.company_settings where company_id = c3), 1::bigint, 'one settings row');
  perform estimator_test.eq((select count(*) from estimator.company_cost_settings where company_id = c3), 1::bigint, 'one cost settings row');
  perform estimator_test.eq((select quote_prefix from estimator.company_settings where company_id = c3), 'Q', 'default quote prefix');
  perform estimator_test.eq((select count(*) from estimator.number_counters where company_id = c3), 0::bigint, 'no counter yet');
  -- who sees it
  perform estimator_test.as_user(estimator_test.u('mm'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.companies where id = %s', c3)), 0::bigint, 'MM (C1 + C2) does not see the new company');
  perform estimator_test.fails(format('select estimator.dashboard(%s)', c3), 'PT403', null);
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.companies where id = %s', c3)), 1::bigint, 'the admin sees it at once');
  -- the admin ticks it for MM
  perform estimator.set_user_companies(estimator_test.u('mm'), array[c1, c2, c3]);
  perform estimator_test.as_owner();
  -- own prefix, own counter: the first quote is <PREFIX>-0001 although C1 / C2 are far beyond
  update estimator.company_settings set quote_prefix = 'ZED' where company_id = c3;
  perform estimator_test.as_user(estimator_test.u('mm'));
  perform estimator_test.as_owner();
  insert into estimator.units (company_id, name) values (c3, 'Nos') returning id into v_unit;
  insert into estimator.product_categories (company_id, name) values (c3, 'Cat') returning id into v_cat;
  insert into estimator.brands (company_id, name) values (c3, 'B3') returning id into v_b;
  insert into estimator.products (company_id, name, category_id, unit_id) values (c3, 'P3', v_cat, v_unit) returning id into v_p;
  insert into estimator.prices (company_id, brand_id, product_id, unit_cost) values (c3, v_b, v_p, 10);
  perform estimator_test.as_user(estimator_test.u('mm'));
  q := estimator.save_quote(c3, null, null, estimator_test.qin(v_p, v_b))->'quote';
  perform estimator_test.eq(q->>'qno', 'ZED-0001', 'first quote of the new company carries ITS prefix and number 0001');
  q1 := estimator.save_quote(c1, null, null, estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1')))->'quote';
  perform estimator_test.ok(q1->>'qno' ~ '^Q-\d{4}$' and q1->>'qno' <> 'Q-0001', 'C1 keeps its own series (' || (q1->>'qno') || ')');
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c3, estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1'))::text), 'PT400', '%product does not exist%');
  -- invoices restart per company: every company's first invoice is 0001
  q := estimator.set_quote_status(c3, (q->>'id')::bigint, (q->>'updated_at')::timestamptz, 'won');
  inv := estimator.create_invoice_from_quote(c3, (q->>'id')::bigint, (q->>'updated_at')::timestamptz);
  perform estimator_test.eq(inv->>'invoice_no', 'INV/' || fy || '/0001', 'first invoice of the new company is 0001 although C1 and C2 already have one');
  perform estimator_test.eq((select invoice_no from estimator.invoices where id = estimator_test.g('c1_inv')), 'INV/' || fy || '/0001', 'C1 first invoice is 0001 too (independent series)');
  perform estimator_test.eq((select invoice_no from estimator.invoices where id = estimator_test.g('c2_inv')), 'INV/' || fy || '/0001', 'and so is C2');
  perform estimator_test.as_owner();
  perform estimator_test.eq((select count(*) from estimator.number_counters where company_id = c3 and series = 'quote'), 1::bigint, 'the counter rows are the new company''s own');
  perform estimator_test.eq((select last_value from estimator.number_counters where company_id = c3 and series = 'quote' and period = 'ZED'), 1, 'ZED counter at 1');
  perform estimator_test.eq((select count(*) from estimator.number_counters where company_id = c3 and period = 'Q'), 0::bigint, 'no Q counter in the new company');
  perform estimator_test.as_owner();
end $$;
