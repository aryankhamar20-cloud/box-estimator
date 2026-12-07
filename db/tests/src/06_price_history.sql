-- 06  Price Manager: every price change is logged (old -> new, who, when), the history is cost data
--     (admin / manager of the company only), append only, survives the delete of a brand / product,
--     and the "frequent price" tick of a product.

-- ── 6.1 the fixture prices were logged as "added", without a person ──────────
do $$
declare c1 bigint := estimator_test.g('c1'); r record;
begin
  perform estimator_test.as_owner();
  perform estimator_test.eq((select count(*) from estimator.price_history where company_id = c1), 3::bigint, 'one history row per new price');
  select * into r from estimator.price_history
   where company_id = c1 and brand_id = estimator_test.g('c1_b1') and product_id = estimator_test.g('c1_p1');
  perform estimator_test.ok(r.old_cost is null and r.new_cost = 100, 'a new price: old is null');
  perform estimator_test.eq(r.brand_name || '/' || r.product_name || '/' || r.unit, 'Brand One/Product One/Nos', 'names and unit are copied');
  perform estimator_test.ok(r.changed_by is null and r.changed_by_name is null, 'no signed-in person: nobody');
  perform estimator_test.eq(r.changed_on, estimator.ist_date(r.changed_at), 'the day is the Indian day');
end $$;

-- ── 6.2 four changes in one day: the 4th applies, all four stay ──────────────
do $$
declare c1 bigint := estimator_test.g('c1'); b bigint := estimator_test.g('c1_b1'); p bigint := estimator_test.g('c1_p1');
  v text; n bigint; v_where text;
begin
  v_where := format('company_id = %s and brand_id = %s and product_id = %s', c1, b, p);
  perform estimator_test.as_user(estimator_test.u('m1'));
  foreach v in array array['101', '102', '103', '104'] loop
    perform estimator.save_price_cells(c1, null, format('[{"brand_id":%s,"product_id":%s,"unit_cost":"%s"}]', b, p, v)::jsonb);
  end loop;
  perform estimator_test.eq(estimator_test.val('select unit_cost::text from estimator.prices where ' || v_where), '104.00', 'the latest value wins');
  perform estimator_test.eq(estimator_test.val('select string_agg(coalesce(old_cost::text, ''-'') || ''>'' || new_cost::text, '' '' order by changed_at, id) from estimator.price_history where ' || v_where),
    '->100.00 100.00>101.00 101.00>102.00 102.00>103.00 103.00>104.00', 'all four changes, in order, old to new');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.price_history where %s and changed_by = %L and changed_by_name = ''Test m1''', v_where, estimator_test.u('m1'))), 4::bigint, 'who made them');

  -- nothing changed, nothing logged
  n := estimator_test.n('select 1 from estimator.price_history where ' || v_where);
  perform estimator.save_price_cells(c1, null, format('[{"brand_id":%s,"product_id":%s,"unit_cost":"104"}]', b, p)::jsonb);
  perform estimator_test.affected('update estimator.prices set unit_cost = unit_cost where ' || v_where);
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.price_history where ' || v_where), n, 'the same value again is not a change');

  -- removed, then added again; a plain table write is logged too
  perform estimator.save_price_cells(c1, null, format('[{"brand_id":%s,"product_id":%s,"unit_cost":null}]', b, p)::jsonb);
  perform estimator_test.eq(estimator_test.val('select old_cost::text || ''/'' || coalesce(new_cost::text, ''null'') from estimator.price_history where ' || v_where || ' order by changed_at desc, id desc limit 1'),
    '104.00/null', 'a removed price: new is null');
  perform estimator_test.affected(format('insert into estimator.prices (company_id, brand_id, product_id, unit_cost) values (%s, %s, %s, 100)', c1, b, p));
  perform estimator_test.affected('update estimator.prices set unit_cost = 99.50 where ' || v_where);
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.price_history where ' || v_where), n + 3, 'removal, insert and update by table write');

  -- a price row moved to another product: removed there, added here
  perform estimator_test.affected(format('update estimator.prices set product_id = %s where %s', estimator_test.g('c1_p3'), v_where));
  perform estimator_test.eq(estimator_test.val('select old_cost::text || ''/'' || coalesce(new_cost::text, ''null'') from estimator.price_history where ' || v_where || ' order by changed_at desc, id desc limit 1'),
    '99.50/null', 'moved away: removed from the old cell');
  perform estimator_test.eq(estimator_test.val(format('select coalesce(old_cost::text, ''null'') || ''/'' || new_cost::text from estimator.price_history where company_id = %s and brand_id = %s and product_id = %s', c1, b, estimator_test.g('c1_p3'))),
    'null/99.50', 'moved here: added to the new cell');

  -- a pricelist price is an exception, not the matrix: not logged
  n := estimator_test.n(format('select 1 from estimator.price_history where company_id = %s', c1));
  insert into estimator.pricelists (company_id, name) values (c1, 'PL history test');
  perform estimator.save_price_cells(c1, (select id from estimator.pricelists where company_id = c1 and name = 'PL history test'),
    format('[{"brand_id":%s,"product_id":%s,"unit_cost":"5"}]', b, p)::jsonb);
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.price_history where company_id = %s', c1)), n, 'pricelist prices are not in the history');
  perform estimator_test.as_owner();
end $$;

-- ── 6.3 who may read it: exactly who may read prices ─────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2');
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.ok(estimator_test.n(format('select 1 from estimator.price_history where company_id = %s', c1)) > 0, 'M1 reads the history of C1');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.price_history where company_id = %s', c2)), 0::bigint, 'M1 reads nothing of C2');
  perform estimator_test.as_user(estimator_test.u('m2'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.price_history where company_id = %s', c1)), 0::bigint, 'M2 reads nothing of C1');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.price_history where company_id = %s', c2)), 3::bigint, 'M2 reads the history of C2');
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.ok(estimator_test.n(format('select 1 from estimator.price_history where company_id = %s', c1)) > 0, 'the admin reads it');
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.price_history'), 0::bigint, 'U1 reads ZERO rows of the history');
  perform estimator_test.as_user(estimator_test.u('x'));
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.price_history'), 0::bigint, 'a login without access reads nothing');
  perform estimator_test.as_anon();
  perform estimator_test.fails('select 1 from estimator.price_history', '42501', null);
  perform estimator_test.as_owner();
end $$;

-- ── 6.4 append only ─────────────────────────────────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); v_priv text; v_bad text := '';
begin
  perform estimator_test.as_owner();
  foreach v_priv in array array['insert', 'update', 'delete', 'truncate'] loop
    if has_table_privilege('authenticated', 'estimator.price_history', v_priv) then v_bad := v_bad || ' authenticated:' || v_priv; end if;
    if has_table_privilege('service_role', 'estimator.price_history', v_priv) then v_bad := v_bad || ' service_role:' || v_priv; end if;
  end loop;
  perform estimator_test.ok(v_bad = '', 'no API role writes the history:' || v_bad);
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.fails(format('insert into estimator.price_history (company_id, brand_id, product_id, new_cost) values (%s, 1, 1, 1)', c1), '42501', null);
  perform estimator_test.fails('update estimator.price_history set new_cost = 1', '42501', null);
  perform estimator_test.fails('delete from estimator.price_history', '42501', null);
  perform estimator_test.fails(format('select estimator._price_history_add(%s, 1, 1, null, 1)', c1), '42501', null);
  perform estimator_test.as_owner();
  perform estimator_test.fails(format('update estimator.price_history set new_cost = 1 where company_id = %s', c1), 'P0001', '%price history%');
  perform estimator_test.fails(format('delete from estimator.price_history where company_id = %s', c1), 'P0001', '%price history%');
  perform estimator_test.fails('truncate estimator.price_history', 'P0001', '%price history%');
end $$;

-- ── 6.5 an unused brand / product can still be deleted; its history stays ────
do $$
declare c1 bigint := estimator_test.g('c1'); v_b bigint; v_p bigint;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  insert into estimator.brands (company_id, name) values (c1, 'Gone brand') returning id into v_b;
  insert into estimator.products (company_id, name, unit_id) values (c1, 'Gone product', estimator_test.g('c1_unit')) returning id into v_p;
  perform estimator.save_price_cells(c1, null, format('[{"brand_id":%s,"product_id":%s,"unit_cost":"7"}]', v_b, v_p)::jsonb);
  perform estimator.delete_master(c1, 'product', v_p);
  perform estimator.delete_master(c1, 'brand', v_b);
  perform estimator_test.eq(estimator_test.val(format('select string_agg(brand_name || ''/'' || product_name || ''/'' || unit || ''/'' || coalesce(old_cost::text, ''-'') || ''>'' || coalesce(new_cost::text, ''-''), '' '' order by changed_at, id) from estimator.price_history where company_id = %s and product_id = %s', c1, v_p)),
    'Gone brand/Gone product/Nos/->7.00 Gone brand/Gone product/Nos/7.00>-', 'the history keeps the names after the delete');
  perform estimator_test.as_owner();
end $$;

-- ── 6.6 the "frequent price" tick ───────────────────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); p bigint := estimator_test.g('c1_p1');
begin
  perform estimator_test.as_owner();
  perform estimator_test.eq((select count(*) from estimator.products where company_id = c1 and price_volatile), 0::bigint, 'off by default');
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.eq(estimator_test.affected(format('update estimator.products set price_volatile = true where id = %s', p)), 0::bigint, 'U1 cannot set it');
  perform estimator_test.as_user(estimator_test.u('m2'));
  perform estimator_test.eq(estimator_test.affected(format('update estimator.products set price_volatile = true where id = %s', p)), 0::bigint, 'M2 cannot set it in C1');
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.eq(estimator_test.affected(format('update estimator.products set price_volatile = true where id = %s', p)), 1::bigint, 'M1 sets it');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.audit_log where entity = ''products'' and action = ''update'' and entity_id = ''%s'' and detail ? ''price_volatile''', p)), 1::bigint, 'the tick is in the audit log');
  perform estimator_test.as_owner();
end $$;
