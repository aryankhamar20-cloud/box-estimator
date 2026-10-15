-- Parity: estimator.compute_quote / save_quote must produce EXACTLY the numbers of js/totals.js.
-- The fixtures (@@COUNT@@ of them) are tests/fixtures/totals-fixtures.json, pasted below as one literal by
-- tools/gen-db-tests.js. Each fixture is priced by a manager with the rates typed in (unit_cost_override), the
-- company GST rate set to the fixture's rate, and compared field by field; the quote is then SAVED as well, which makes the
-- CHECK constraints of the table verify the arithmetic a second time.
-- "reject" fixtures are inputs the browser clamps silently; the server must refuse them with PT400.
do $$
declare
  v_fx jsonb := @@FIXTURES@@::jsonb;
  f jsonb; b jsonb; it jsonb; v_boms jsonb; v_items jsonb; v_in jsonb; v_out jsonb; v_e jsonb; v_h jsonb; v_saved jsonb;
  c1 bigint := estimator_test.g('c1'); p1 bigint := estimator_test.g('c1_p1'); b1 bigint := estimator_test.g('c1_b1');
  i int; j int; n_cmp int := 0; n_rej int := 0; n_skip int := 0; v_id text; k text; v_gst numeric;
begin
  perform estimator_test.as_owner();
  perform estimator_test.claims_of(estimator_test.u('m1'));       -- a manager; the functions are security definer and check the claims
  for f in select value from jsonb_array_elements(v_fx) loop
    v_id := f->>'id';
    if f->>'sql' = 'skip' then n_skip := n_skip + 1; continue; end if;
    v_boms := '[]'::jsonb;
    for b in select value from jsonb_array_elements(f->'input'->'boms') loop
      v_items := '[]'::jsonb;
      for it in select value from jsonb_array_elements(b->'items') loop
        v_items := v_items || jsonb_build_array(
          jsonb_build_object('product_id', p1, 'brand_id', b1, 'qty', it->'qty', 'unit_cost_override', it->'rate')
          || case when it ? 'markup' then jsonb_build_object('markup_pct', it->'markup') else '{}'::jsonb end);
      end loop;
      v_boms := v_boms || jsonb_build_array(
        jsonb_build_object('name', 'BOM', 'qty', b->'qty', 'items', v_items)
        || case when b ? 'markup' then jsonb_build_object('markup_pct', b->'markup') else '{}'::jsonb end);
    end loop;
    v_in := jsonb_build_object('title', 'fixture ' || v_id, 'customer_name', 'Parity', 'boms', v_boms,
              'default_markup_pct', f->'input'->'defaultMarkup', 'freight', f->'input'->'freight', 'other_charges', f->'input'->'other',
              'discount_type', f->'input'->'discountType', 'discount_value', f->'input'->'discount', 'discount_base', f->'input'->'discountBase',
              'gst_enabled', f->'input'->'gst');
    v_gst := (f->'input'->>'gstRate')::numeric;
    update estimator.company_settings set gst_rate = v_gst where company_id = c1 and gst_rate <> v_gst;

    if f->>'sql' = 'reject' then
      n_rej := n_rej + 1;
      begin
        perform estimator.compute_quote(c1, null, v_in);
      exception when sqlstate 'PT400' then
        continue;
      end;
      raise exception 'FAIL: % should be refused by the server (%)', v_id, f->>'label';
    end if;

    n_cmp := n_cmp + 1;
    v_out := estimator.compute_quote(c1, null, v_in);
    v_h := v_out->'header'; v_e := f->'expected';
    for k in select unnest(array['subtotal', 'taxable']) loop
      if (v_h->>k)::numeric is distinct from (v_e->>k)::numeric then raise exception 'FAIL: % % server % js % (%)', v_id, k, v_h->>k, v_e->>k, f->>'label'; end if;
    end loop;
    if (v_h->>'other_charges')::numeric is distinct from (v_e->>'other')::numeric or (v_h->>'freight')::numeric is distinct from (v_e->>'freight')::numeric then
      raise exception 'FAIL: % freight / other differ (%)', v_id, f->>'label';
    end if;
    if (v_h->>'discount_amount')::numeric is distinct from (v_e->>'discount')::numeric then raise exception 'FAIL: % discount server % js % (%)', v_id, v_h->>'discount_amount', v_e->>'discount', f->>'label'; end if;
    if (v_h->>'gst_amount')::numeric is distinct from (v_e->>'gst')::numeric then raise exception 'FAIL: % gst server % js % (%)', v_id, v_h->>'gst_amount', v_e->>'gst', f->>'label'; end if;
    if (v_h->>'grand_total')::numeric is distinct from (v_e->>'grand')::numeric then raise exception 'FAIL: % grand server % js % (%)', v_id, v_h->>'grand_total', v_e->>'grand', f->>'label'; end if;
    if (v_h->>'round_off')::numeric is distinct from (v_e->>'roundOff')::numeric then raise exception 'FAIL: % round off server % js % (%)', v_id, v_h->>'round_off', v_e->>'roundOff', f->>'label'; end if;
    if (v_h->>'payable')::numeric is distinct from (v_e->>'payable')::numeric then raise exception 'FAIL: % payable server % js % (%)', v_id, v_h->>'payable', v_e->>'payable', f->>'label'; end if;
    if (v_h->'cost'->>'cost_total')::numeric is distinct from (v_e->>'cost')::numeric then raise exception 'FAIL: % cost total server % js % (%)', v_id, v_h->'cost'->>'cost_total', v_e->>'cost', f->>'label'; end if;
    if jsonb_array_length(v_out->'boms') <> jsonb_array_length(v_e->'lines') then raise exception 'FAIL: % number of BOMs', v_id; end if;
    for i in 0 .. jsonb_array_length(v_e->'lines') - 1 loop
      if (v_out->'boms'->i->>'unit_sell')::numeric is distinct from (v_e->'lines'->i->>'unitSell')::numeric
         or (v_out->'boms'->i->>'amount')::numeric is distinct from (v_e->'lines'->i->>'amount')::numeric
         or (v_out->'boms'->i->>'qty')::numeric is distinct from (v_e->'lines'->i->>'qty')::numeric
         or (v_out->'boms'->i->'cost'->>'cost')::numeric is distinct from (v_e->'lines'->i->>'cost')::numeric then
        raise exception 'FAIL: % BOM % differs: server % js % (%)', v_id, i + 1, v_out->'boms'->i - 'items', v_e->'lines'->i - 'items', f->>'label';
      end if;
      for j in 0 .. jsonb_array_length(v_e->'lines'->i->'items') - 1 loop
        if (v_out->'boms'->i->'items'->j->>'unit_sell')::numeric is distinct from (v_e->'lines'->i->'items'->j->>'unitSell')::numeric
           or (v_out->'boms'->i->'items'->j->>'amount')::numeric is distinct from (v_e->'lines'->i->'items'->j->>'amount')::numeric
           or (v_out->'boms'->i->'items'->j->'cost'->>'cost')::numeric is distinct from (v_e->'lines'->i->'items'->j->>'cost')::numeric then
          raise exception 'FAIL: % BOM % line % differs: server % js % (%)', v_id, i + 1, j + 1, v_out->'boms'->i->'items'->j, v_e->'lines'->i->'items'->j, f->>'label';
        end if;
      end loop;
    end loop;

    -- save it too: the table CHECKs re-verify the arithmetic, and the stored payable is what the invoice will copy
    v_saved := estimator.save_quote(c1, null, null, v_in);
    if (v_saved->'quote'->>'payable')::numeric is distinct from (v_e->>'payable')::numeric
       or (v_saved->'quote'->>'subtotal')::numeric is distinct from (v_e->>'subtotal')::numeric then
      raise exception 'FAIL: % saved quote differs from js (%)', v_id, f->>'label';
    end if;
  end loop;
  perform estimator_test.ok(n_cmp >= 50, 'at least 50 fixtures were compared (' || n_cmp || ')');
  perform estimator_test.ok(n_rej >= 5, 'at least 5 fixtures were refused (' || n_rej || ')');
  raise notice 'parity: % fixtures compared with js/totals.js, % refused as the server must, % js-only skipped', n_cmp, n_rej, n_skip;
end $$;
