-- 07  Model-wise prices: save_product_rows() (main price + further part codes per brand), models are
--     deactivated and never deleted, cost data only, and an unused brand / product can still be deleted.

-- ── 7.1 save, change, deactivate, reactivate ─────────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); b1 bigint := estimator_test.g('c1_b1'); b2 bigint := estimator_test.g('c1_b2'); p bigint;
  v jsonb; v_models text; v_main text;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  insert into estimator.products (company_id, name) values (c1, 'Model product') returning id into p;
  v_models := format('select coalesce(string_agg(brand_id || '':'' || part_code || ''='' || unit_cost || case when is_active then '''' else ''(off)'' end, '' '' order by id), '''') from estimator.price_models where product_id = %s', p);
  v_main := format('select coalesce(string_agg(brand_id || '':'' || part_code || ''='' || unit_cost, '' '' order by brand_id), '''') from estimator.prices where product_id = %s', p);

  v := estimator.save_product_rows(c1, p, format('[{"brand_id":%1$s,"part_code":" MAIN ","unit_cost":"10"},{"brand_id":%2$s,"unit_cost":5},{"brand_id":%1$s,"part_code":"A","unit_cost":"11"},{"brand_id":%1$s,"part_code":"B","unit_cost":"12.50"}]', b1, b2)::jsonb);
  perform estimator_test.eq(v::text, '{"saved": 2, "models": 2, "cleared": 0}', 'two main prices and two models');
  perform estimator_test.eq(estimator_test.val(v_main), format('%s:MAIN=10.00 %s:=5.00', b1, b2), 'the first row of a brand is its main price, the code is trimmed');
  perform estimator_test.eq(estimator_test.val(v_models), format('%1$s:A=11.00 %1$s:B=12.50', b1), 'the further rows are models');

  -- B is not sent: off, not deleted. b2 is not in the list: untouched
  perform estimator.save_product_rows(c1, p, format('[{"brand_id":%1$s,"part_code":"MAIN","unit_cost":"10"},{"brand_id":%1$s,"part_code":"a","unit_cost":"13"}]', b1)::jsonb);
  perform estimator_test.eq(estimator_test.val(v_models), format('%1$s:a=13.00 %1$s:B=12.50(off)', b1), 'changed in place (any letter case), the other one is off');
  perform estimator_test.eq(estimator_test.val(v_main), format('%s:MAIN=10.00 %s:=5.00', b1, b2), 'the brand that was not sent keeps its price');
  perform estimator.save_product_rows(c1, p, format('[{"brand_id":%1$s,"part_code":"MAIN","unit_cost":"10"},{"brand_id":%1$s,"part_code":"B","unit_cost":"14"}]', b1)::jsonb);
  perform estimator_test.eq(estimator_test.val(v_models), format('%1$s:a=13.00(off) %1$s:B=14.00', b1), 'sent again: active again, same row');

  -- refused, and nothing of the list is kept
  perform estimator_test.fails(format('select estimator.save_product_rows(%s, %s, %L)', c1, p, format('[{"brand_id":%1$s,"part_code":"X","unit_cost":"1"},{"brand_id":%1$s,"part_code":"x","unit_cost":"2"}]', b1)), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_product_rows(%s, %s, %L)', c1, p, format('[{"brand_id":%1$s,"part_code":"X","unit_cost":"1"},{"brand_id":%1$s,"part_code":"Y","unit_cost":"2"},{"brand_id":%1$s,"part_code":"y","unit_cost":"3"}]', b1)), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_product_rows(%s, %s, %L)', c1, p, format('[{"brand_id":%1$s,"unit_cost":"1"},{"brand_id":%1$s,"unit_cost":"2"}]', b1)), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_product_rows(%s, %s, %L)', c1, p, format('[{"brand_id":%1$s,"unit_cost":"1"},{"brand_id":%1$s,"part_code":"Z","unit_cost":null}]', b1)), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_product_rows(%s, %s, %L)', c1, p, format('[{"brand_id":%1$s,"unit_cost":null},{"brand_id":%1$s,"part_code":"Z","unit_cost":"2"}]', b1)), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_product_rows(%s, %s, %L)', c1, p, format('[{"brand_id":%s,"part_code":"<x>","unit_cost":"1"}]', b1)), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_product_rows(%s, %s, %L)', c1, p, format('[{"brand_id":%s,"part_code":"%s","unit_cost":"1"}]', b1, repeat('x', 81))), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_product_rows(%s, %s, %L)', c1, p, format('[{"brand_id":%s,"unit_cost":"-1"}]', b1)), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_product_rows(%s, %s, %L)', c1, p, format('[{"brand_id":%s,"unit_cost":"1"}]', estimator_test.g('c2_b1'))), 'PT409', null);
  perform estimator_test.fails(format('select estimator.save_product_rows(%s, %s, ''[]'')', c1, estimator_test.g('c2_p3')), 'PT404', null);
  perform estimator_test.fails(format('select estimator.save_product_rows(%s, %s, ''{}'')', c1, p), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_product_rows(%s, %s, %L)', c1, p, (select jsonb_agg(jsonb_build_object('brand_id', b1, 'part_code', g::text, 'unit_cost', 1)) from generate_series(1, 201) g)::text), 'PT400', null);
  perform estimator_test.eq(estimator_test.val(v_models), format('%1$s:a=13.00(off) %1$s:B=14.00', b1), 'a refused list changes nothing');
  perform estimator_test.eq(estimator_test.val(v_main), format('%s:MAIN=10.00 %s:=5.00', b1, b2), 'also not the main price');

  -- API users never write the table directly
  perform estimator_test.fails(format('insert into estimator.price_models (company_id, brand_id, product_id, part_code, unit_cost) values (%s, %s, %s, ''Q'', 1)', c1, b1, p), '42501', null);
  perform estimator_test.fails(format('delete from estimator.price_models where product_id = %s', p), '42501', null);

  -- a main price without cost: removed, the models of that brand are off
  v := estimator.save_product_rows(c1, p, format('[{"brand_id":%s,"unit_cost":null}]', b1)::jsonb);
  perform estimator_test.eq(v::text, '{"saved": 0, "models": 0, "cleared": 1}', 'cleared');
  perform estimator_test.eq(estimator_test.val(v_main), format('%s:=5.00', b2), 'main price of b1 gone');
  perform estimator_test.eq(estimator_test.val(v_models), format('%1$s:a=13.00(off) %1$s:B=14.00(off)', b1), 'no model was deleted');

  -- the user and the other company
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.price_models where product_id = %s', p)), 0::bigint, 'role user reads no model');
  perform estimator_test.fails(format('select estimator.save_product_rows(%s, %s, ''[]'')', c1, p), 'PT403', null);
  perform estimator_test.as_user(estimator_test.u('m2'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.price_models where company_id = %s', c1)), 0::bigint, 'M2 reads no model of C1');
  perform estimator_test.fails(format('select estimator.save_product_rows(%s, %s, ''[]'')', c1, p), 'PT403', null);

  -- an unused product with prices and models can still be deleted
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator.delete_master(c1, 'product', p);
  perform estimator_test.as_owner();
  perform estimator_test.eq((select count(*) from estimator.price_models where product_id = p), 0::bigint, 'its models went with it');
end $$;

-- ── 7.2 the same for an unused brand that only has a model left ───────────────
do $$
declare c1 bigint := estimator_test.g('c1'); p bigint; b bigint;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  insert into estimator.products (company_id, name) values (c1, 'Model product 2') returning id into p;
  insert into estimator.brands (company_id, name) values (c1, 'Model brand') returning id into b;
  perform estimator.save_product_rows(c1, p, format('[{"brand_id":%1$s,"unit_cost":"1"},{"brand_id":%1$s,"part_code":"M","unit_cost":"2"}]', b)::jsonb);
  perform estimator.delete_master(c1, 'brand', b);
  perform estimator_test.as_owner();
  perform estimator_test.eq((select count(*) from estimator.price_models where brand_id = b), 0::bigint, 'deleting the brand removes its models');
end $$;
