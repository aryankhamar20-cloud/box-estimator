-- 12  Line variant: template line -> quote line default, keep on re-save, spec/size replaced, purchase order lines.

do $$
declare c1 bigint := estimator_test.g('c1'); p3 bigint := estimator_test.g('c1_p3'); b1 bigint := estimator_test.g('c1_b1');
  t bigint; q bigint; r jsonb; v_in jsonb; ln jsonb; po jsonb; v_stamp timestamptz;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  t := ((estimator.save_bom_template(c1, null, null, '{"name":"Variant tpl"}'::jsonb,
          jsonb_build_array(jsonb_build_object('product_id', p3, 'brand_id', b1, 'qty', 1, 'variant', ' 32A 4P '))))->>'id')::bigint;
  perform estimator_test.eq((select variant from estimator.bom_template_items where template_id = t), '32A 4P', 'the template line keeps its variant');
  perform estimator_test.fails(format('select estimator.save_bom_template(%s, null, null, %L::jsonb, %L::jsonb)', c1, '{"name":"Variant bad"}',
    jsonb_build_array(jsonb_build_object('product_id', p3, 'brand_id', b1, 'qty', 1, 'variant', '<b>'))), 'PT400', null);
  perform estimator_test.fails(format('select estimator.save_bom_template(%s, null, null, %L::jsonb, %L::jsonb)', c1, '{"name":"Variant bad"}',
    jsonb_build_array(jsonb_build_object('product_id', p3, 'brand_id', b1, 'qty', 1, 'variant', repeat('v', 81)))), 'PT400', null);

  -- a new quote line without the key takes the template line's variant: spec = variant, size empty
  ln := jsonb_build_object('product_id', p3, 'brand_id', b1, 'qty', 2);
  v_in := jsonb_build_object('customer_name', 'Variant customer', 'boms', jsonb_build_array(jsonb_build_object('name', 'Box', 'template_id', t, 'qty', 1, 'items', jsonb_build_array(ln))));
  r := estimator.compute_quote(c1, null, v_in);
  perform estimator_test.eq(r#>>'{boms,0,items,0,variant}', '32A 4P', 'preview takes the template variant');
  r := (estimator.save_quote(c1, null, null, v_in))->'quote';
  q := (r->>'id')::bigint; v_stamp := (r->>'updated_at')::timestamptz;
  perform estimator_test.eq((r#>'{boms,0,items,0}') #>> '{variant}', '32A 4P', 'saved and returned');
  perform estimator_test.eq(r#>>'{boms,0,items,0,spec}', '32A 4P', 'spec is the variant');
  perform estimator_test.eq(r#>>'{boms,0,items,0,size}', '', 'size is empty');

  -- another variant of the same product is sent, then a save without the key keeps it
  ln := ln || jsonb_build_object('id', (r#>>'{boms,0,items,0,id}')::bigint, 'variant', '63A 2P');
  v_in := jsonb_set(v_in, '{boms,0,items}', jsonb_build_array(ln));
  r := (estimator.save_quote(c1, q, v_stamp, v_in))->'quote';
  v_stamp := (r->>'updated_at')::timestamptz;
  perform estimator_test.eq(r#>>'{boms,0,items,0,variant}', '63A 2P', 'the sent variant wins over the template');
  ln := (ln - 'variant') || jsonb_build_object('id', (r#>>'{boms,0,items,0,id}')::bigint);
  v_in := jsonb_set(v_in, '{boms,0,items}', jsonb_build_array(ln));
  r := (estimator.save_quote(c1, q, v_stamp, v_in))->'quote';
  v_stamp := (r->>'updated_at')::timestamptz;
  perform estimator_test.eq(r#>>'{boms,0,items,0,variant}', '63A 2P', 'absent keeps the stored one');
  perform estimator_test.eq(r#>>'{boms,0,items,0,spec}', '63A 2P', 'and the spec stays');

  -- two variants of one product stay two purchase order lines; changing a variant flags the order
  v_in := jsonb_set(v_in, '{boms,0,items}', jsonb_build_array(ln || jsonb_build_object('id', (r#>>'{boms,0,items,0,id}')::bigint),
            jsonb_build_object('product_id', p3, 'brand_id', b1, 'qty', 1, 'variant', '16A 2P')));
  r := (estimator.save_quote(c1, q, v_stamp, v_in))->'quote';
  v_stamp := (r->>'updated_at')::timestamptz;
  po := estimator.create_po_from_quote(c1, q);
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.po_items where po_id = %s', (po->>'id')::bigint)), 2::bigint, 'one order line per variant');
  perform estimator_test.eq((select string_agg(spec, ',' order by line_no) from estimator.po_items where po_id = (po->>'id')::bigint), '63A 2P,16A 2P', 'the order lines carry them');
  v_in := jsonb_set(v_in, '{boms,0,items}', jsonb_build_array(
            ln || jsonb_build_object('id', (r#>>'{boms,0,items,0,id}')::bigint),
            jsonb_build_object('id', (r#>>'{boms,0,items,1,id}')::bigint, 'product_id', p3, 'brand_id', b1, 'qty', 1, 'variant', '')));
  r := (estimator.save_quote(c1, q, v_stamp, v_in))->'quote';
  perform estimator_test.eq(r#>>'{boms,0,items,1,variant}', '', 'an empty text clears it');
  perform estimator_test.eq(r#>>'{boms,0,items,1,size}', '2.5 sqmm', 'and the product size is back');
  perform estimator_test.eq((select quote_changed from estimator.purchase_orders where id = (po->>'id')::bigint), true, 'the order is flagged');
  perform estimator_test.fails(format('update estimator.quote_items set variant = %L where quote_id = %s', 'a"b', q), null, null);
  perform estimator_test.as_owner();
  perform estimator_test.fails(format('update estimator.quote_items set variant = %L where quote_id = %s', 'a"b', q), '23514', null);
end $$;
