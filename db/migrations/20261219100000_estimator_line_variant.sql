-- ============================================================================
-- Box Estimator: the ONE product variant a BOM line uses (e.g. "32A 4P 230-415Vac").
-- Column `variant` on estimator.bom_template_items and estimator.quote_items.
-- ============================================================================
-- Needs 20261016110000 .. 20261217100000. One transaction; safe to run twice.
-- The old release keeps working after it: no signature changes, and a line without the key `variant` keeps the stored
-- value (empty everywhere until the new release writes one). Apply it BEFORE the new API is deployed (it reads the column).
-- Each function is the latest text of it with only the variant edit:
--   save_bom_template     stores p_items[].variant (absent = '')
--   _compute_quote_full   line variant: the one sent, else the stored line's, else the template line's; when not empty
--                         the line snapshot is spec = variant, size = ''
--   save_quote, get_quote store it and return it
--   create_po_from_quote  two variants of one product stay two order lines
--   _quote_sig            a changed variant flags the purchase order "quote changed"
-- ============================================================================

begin;

-- on a busy database: give up (and run the file again) rather than make everybody wait
set local lock_timeout = '10s';

alter table estimator.bom_template_items add column if not exists variant text not null default '';
alter table estimator.bom_template_items drop constraint if exists bom_template_items_variant_check;
alter table estimator.bom_template_items add constraint bom_template_items_variant_check
  check (length(variant) <= 80 and variant !~ '[<>"]');

alter table estimator.quote_items add column if not exists variant text not null default '';
alter table estimator.quote_items drop constraint if exists quote_items_variant_check;
alter table estimator.quote_items add constraint quote_items_variant_check
  check (length(variant) <= 80 and variant !~ '[<>"]');

create or replace function estimator.save_bom_template(p_company bigint, p_id bigint, p_expected timestamptz, p_header jsonb, p_items jsonb)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare
  v_id bigint := p_id; v_row estimator.bom_templates%rowtype; i jsonb; n int := 0; v_item bigint;
  v_name text; v_tags text[]; v_group bigint; v_rate numeric; v_mk numeric; v_fixed boolean;
  v_attrs jsonb;
begin
  if not estimator.can_manage() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'You do not have permission to change templates.' using errcode = 'PT403';
  end if;
  if p_header is null or jsonb_typeof(p_header) <> 'object' then
    raise exception 'The template is missing.' using errcode = 'PT400';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 500 then
    raise exception 'A template needs a list of at most 500 lines.' using errcode = 'PT400';
  end if;
  v_name := estimator._req_text(p_header->'name', 'Template name', 160, true, '');
  if v_name = '' then raise exception 'A template needs a name.' using errcode = 'PT400'; end if;
  v_group := nullif(p_header->>'group_id', '')::bigint;
  v_tags := coalesce(array(select jsonb_array_elements_text(coalesce(p_header->'tags', '[]'::jsonb))), '{}');
  -- technical fields: a caller that does not send the key (the release before this one) leaves them as they are
  v_attrs := coalesce(p_header->'attrs', '{}'::jsonb);
  if jsonb_typeof(v_attrs) <> 'object' then
    raise exception 'The technical details are not valid.' using errcode = 'PT400';
  end if;
  if v_id is null then
    insert into estimator.bom_templates (company_id, code, name, group_id, specs, tags, is_active, attrs)
    values (p_company, nullif(p_header->>'code', ''), v_name, v_group,
            estimator._req_text(p_header->'specs', 'Specs', 300), v_tags, coalesce((p_header->>'is_active')::boolean, true), v_attrs)
    returning id into v_id;
  else
    select * into v_row from estimator.bom_templates where id = v_id and company_id = p_company for update;
    if not found then raise exception 'That template no longer exists.' using errcode = 'PT404'; end if;
    if p_expected is distinct from v_row.updated_at then
      raise exception 'Someone else changed this template. Reload it and apply your edit again.' using errcode = 'PT409';
    end if;
    update estimator.bom_templates set
      code = nullif(p_header->>'code', ''), name = v_name, group_id = v_group,
      specs = estimator._req_text(p_header->'specs', 'Specs', 300), tags = v_tags,
      is_active = coalesce((p_header->>'is_active')::boolean, true),
      attrs = case when p_header ? 'attrs' then v_attrs else attrs end
     where id = v_id and company_id = p_company;
    delete from estimator.bom_template_items where template_id = v_id and company_id = p_company;
  end if;
  for i in select * from jsonb_array_elements(p_items) loop
    n := n + 1;
    insert into estimator.bom_template_items (company_id, template_id, line_no, product_id, brand_id, qty, note, variant)
    values (p_company, v_id, n,
            estimator._req_num(i->'product_id', 'Product', 1, 9223372036854775807, 0)::bigint,
            estimator._req_num(i->'brand_id', 'Brand', 1, 9223372036854775807, 0)::bigint,
            estimator._req_num(i->'qty', 'Quantity', 0, 999999.999, 3),
            estimator._req_text(i->'note', 'Note', 300),
            estimator._req_text(i->'variant', 'Variant', 80, true))
    returning id into v_item;
    v_rate := case when i ? 'rate_override' and jsonb_typeof(i->'rate_override') <> 'null'
                   then estimator._req_num(i->'rate_override', 'Rate', 0, 999999999.99, 2) end;
    v_mk := case when i ? 'markup_pct' and jsonb_typeof(i->'markup_pct') <> 'null'
                 then estimator._req_num(i->'markup_pct', 'Markup', 0, 1000, 2) end;
    v_fixed := coalesce((i->>'fixed_rate')::boolean, false) and v_rate is not null and v_rate > 0;
    if v_rate is not null or v_mk is not null then
      insert into estimator.bom_template_item_costs (item_id, company_id, rate_override, fixed_rate, markup_pct)
      values (v_item, p_company, v_rate, v_fixed, v_mk);
    end if;
  end loop;
  return (select jsonb_build_object('id', t.id, 'updated_at', t.updated_at) from estimator.bom_templates t where t.id = v_id);
end $$;
revoke all on function estimator.save_bom_template(bigint, bigint, timestamptz, jsonb, jsonb) from public, anon;
grant execute on function estimator.save_bom_template(bigint, bigint, timestamptz, jsonb, jsonb) to authenticated;

create or replace function estimator._quote_sig(p_quote bigint)
returns text
language sql stable security definer set search_path = estimator, pg_temp
as $$
  select md5(coalesce(string_agg(b.line_no || '|' || b.qty || '|' || coalesce(i.line_no::text, '') || '|' || coalesce(i.product_id::text, '') || '|'
                                 || coalesce(i.brand_id::text, '') || '|' || coalesce(i.qty::text, '') || '|' || coalesce(c.unit_cost::text, '') || coalesce(nullif('|' || i.variant, '|'), ''),
                                 ';' order by b.line_no, i.line_no), ''))
    from estimator.quote_boms b
    left join estimator.quote_items i on i.quote_bom_id = b.id and i.company_id = b.company_id
    left join estimator.quote_item_costs c on c.quote_item_id = i.id and c.company_id = i.company_id
   where b.quote_id = p_quote;
$$;
revoke all on function estimator._quote_sig(bigint) from public, anon, authenticated, service_role;

create or replace function estimator._compute_quote_full(p_company bigint, p_quote_id bigint, p_input jsonb, p_reprice boolean default false)
returns jsonb
language plpgsql stable security definer set search_path = estimator, pg_temp
as $$
declare
  v_role     text := estimator.auth_role();
  v_is_cost  boolean := coalesce(v_role in ('admin', 'manager'), false);
  v_set      estimator.company_settings%rowtype;
  v_company_mk numeric;
  v_q        estimator.quotes%rowtype;
  v_qc       estimator.quote_costs%rowtype;
  v_pl       bigint;
  v_reprice  boolean := coalesce(p_reprice, false);
  v_pl_changed boolean := false;
  v_defmk    numeric;
  v_freight  numeric; v_other numeric; v_dtype text; v_dval numeric; v_dbase text;
  v_gst_on   boolean; v_gst_rate numeric;
  v_boms     jsonb := '[]'::jsonb;
  v_warn     jsonb := '[]'::jsonb;
  v_subtotal numeric := 0; v_cost_total numeric := 0;
  v_base numeric; v_discount numeric; v_taxable numeric; v_gst numeric; v_grand numeric; v_payable numeric;
  rb record; ri record;
  v_t_note text; v_t_rate numeric; v_t_fixed boolean; v_t_mk numeric;
  v_ob estimator.quote_boms%rowtype; v_obc estimator.quote_bom_costs%rowtype;
  v_oi estimator.quote_items%rowtype; v_oic estimator.quote_item_costs%rowtype;
  v_bom_mk numeric; v_bom_qty integer; v_bom_unit_sell numeric; v_bom_unit_cost numeric; v_items jsonb;
  v_tmpl_name text; v_tmpl_id bigint;
  v_variant text; v_t_variant text;
  v_pid bigint; v_bid bigint; v_pname text; v_bname text; v_spec text; v_size text; v_unit text; v_pact boolean; v_bact boolean;
  v_qty numeric; v_unit_cost numeric; v_src text; v_item_mk numeric; v_applied numeric;
  v_unit_sell numeric; v_amount numeric; v_icost numeric; v_found boolean; v_tfound boolean; v_note text;
  v_cap numeric; v_pct numeric;
  v_lines int := 0;
begin
  -- gate (this function bypasses RLS, so it checks for itself)
  if not estimator.is_active_user() or not (p_company = any (estimator.my_company_ids())) then
    raise exception 'You do not have access to this company.' using errcode = 'PT403';
  end if;
  if p_input is null or jsonb_typeof(p_input) <> 'object' then
    raise exception 'The quote is missing.' using errcode = 'PT400';
  end if;
  if coalesce(jsonb_typeof(p_input->'boms'), '') <> 'array' or jsonb_array_length(p_input->'boms') = 0 then
    raise exception 'A quote needs at least one BOM.' using errcode = 'PT400';
  end if;
  if jsonb_array_length(p_input->'boms') > 100 then
    raise exception 'A quote can have at most 100 BOMs.' using errcode = 'PT400';
  end if;
  if not v_is_cost and v_reprice then
    raise exception 'Only a manager can re-price a quote.' using errcode = 'PT403';
  end if;

  select * into v_set from estimator.company_settings where company_id = p_company;
  select coalesce(c.default_markup_pct, 20) into v_company_mk
    from (select 1) d left join estimator.company_cost_settings c on c.company_id = p_company;

  if p_quote_id is not null then
    select * into v_q from estimator.quotes where id = p_quote_id and company_id = p_company;
    if not found then
      raise exception 'That quote no longer exists.' using errcode = 'PT404';
    end if;
    select * into v_qc from estimator.quote_costs where quote_id = p_quote_id;
  end if;

  -- pricelist: input wins when the key is present, else the quote's own
  if p_input ? 'pricelist_id' then
    v_pl := nullif(p_input->>'pricelist_id', '')::bigint;
  else
    v_pl := v_q.pricelist_id;
  end if;
  if v_pl is not null and not exists (select 1 from estimator.pricelists where id = v_pl and company_id = p_company) then
    raise exception 'That pricelist does not exist.' using errcode = 'PT400';
  end if;
  if p_quote_id is not null and v_pl is distinct from v_q.pricelist_id then
    v_pl_changed := true;      -- a different pricelist means different rates (manual overrides still win)
  end if;

  -- quote-level default markup
  if p_input ? 'default_markup_pct' and jsonb_typeof(p_input->'default_markup_pct') <> 'null' then
    if not v_is_cost then
      raise exception 'You cannot set markup.' using errcode = 'PT403';
    end if;
    v_defmk := estimator._req_num(p_input->'default_markup_pct', 'Default markup', 0, 1000, 2);
  elsif v_qc.quote_id is not null then
    v_defmk := v_qc.default_markup_pct;   -- frozen with the quote (a later change of the company default does not move it); the definer reads it for a user too
  else
    v_defmk := v_company_mk;
  end if;

  -- freight, other, discount, GST
  v_freight := estimator._req_num(p_input->'freight', 'Freight', 0, 9999999999.99, 2, 0);
  v_other   := estimator._req_num(p_input->'other_charges', 'Other charges', 0, 9999999999.99, 2, 0);
  v_dtype   := coalesce(nullif(p_input->>'discount_type', ''), 'percent');
  v_dbase   := coalesce(nullif(p_input->>'discount_base', ''), 'subtotal');
  if v_dtype not in ('percent', 'amount') then raise exception 'Discount type must be percent or amount.' using errcode = 'PT400'; end if;
  if v_dbase not in ('subtotal', 'gross') then raise exception 'Discount base must be subtotal or gross.' using errcode = 'PT400'; end if;
  v_dval := estimator._req_num(p_input->'discount_value', 'Discount', 0, case when v_dtype = 'percent' then 100 else 9999999999.99 end, 2, 0);
  if p_input ? 'gst_enabled' and jsonb_typeof(p_input->'gst_enabled') <> 'null' then
    if jsonb_typeof(p_input->'gst_enabled') <> 'boolean' then
      raise exception 'GST on/off must be true or false.' using errcode = 'PT400';
    end if;
    v_gst_on := (p_input->>'gst_enabled')::boolean;
  elsif p_quote_id is not null then
    v_gst_on := v_q.gst_enabled;
  else
    v_gst_on := coalesce(v_set.gst_default_on, true);
  end if;
  if p_quote_id is not null and not v_reprice then
    v_gst_rate := v_q.gst_rate;           -- frozen at first save
  else
    v_gst_rate := coalesce(v_set.gst_rate, 18);
  end if;
  if v_reprice or v_pl_changed then v_reprice := true; end if;   -- a new pricelist re-prices the lines that were not typed by hand

  -- BOMs and lines
  for rb in select e.value as j, e.ordinality as n from jsonb_array_elements(p_input->'boms') with ordinality as e(value, ordinality) loop
    v_ob := null; v_obc := null; v_items := '[]'::jsonb; v_bom_unit_sell := 0; v_bom_unit_cost := 0;
    if p_quote_id is not null and nullif(rb.j->>'id', '') is not null then
      select * into v_ob from estimator.quote_boms where id = (rb.j->>'id')::bigint and quote_id = p_quote_id and company_id = p_company;
      if found then select * into v_obc from estimator.quote_bom_costs where quote_bom_id = v_ob.id; end if;
    end if;
    v_bom_qty := estimator._req_num(rb.j->'qty', 'BOM quantity', 1, 10000, 0, 1)::integer;
    v_tmpl_id := nullif(rb.j->>'template_id', '')::bigint;
    v_tmpl_name := '';
    if v_tmpl_id is not null then
      select t.name into v_tmpl_name from estimator.bom_templates t where t.id = v_tmpl_id and t.company_id = p_company;
      if not found then raise exception 'BOM % uses a template that does not exist.', rb.n using errcode = 'PT400'; end if;
    end if;

    if rb.j ? 'markup_pct' and jsonb_typeof(rb.j->'markup_pct') <> 'null' and not v_is_cost then
      raise exception 'You cannot set markup.' using errcode = 'PT403';
    end if;
    if v_is_cost and rb.j ? 'markup_pct' then
      v_bom_mk := case when jsonb_typeof(rb.j->'markup_pct') = 'null' then null
                       else estimator._req_num(rb.j->'markup_pct', 'BOM markup', 0, 1000, 2) end;
    elsif v_ob.id is not null then
      v_bom_mk := v_obc.markup_pct;     -- carried
    else
      v_bom_mk := null;
    end if;

    if coalesce(jsonb_typeof(rb.j->'items'), '') <> 'array' or jsonb_array_length(rb.j->'items') > 500 then
      raise exception 'BOM % needs a list of at most 500 lines.', rb.n using errcode = 'PT400';
    end if;

    for ri in select e.value as j, e.ordinality as n from jsonb_array_elements(rb.j->'items') with ordinality as e(value, ordinality) loop
      v_lines := v_lines + 1;
      if v_lines > 2000 then
        raise exception 'A quote can have at most 2000 lines.' using errcode = 'PT400';
      end if;
      v_oi := null; v_oic := null; v_found := false; v_tfound := false; v_t_note := null; v_t_rate := null; v_t_fixed := false; v_t_mk := null; v_t_variant := null;
      v_pid := estimator._req_num(ri.j->'product_id', 'Product', 1, 9223372036854775807, 0)::bigint;
      v_bid := estimator._req_num(ri.j->'brand_id', 'Brand', 1, 9223372036854775807, 0)::bigint;
      v_qty := estimator._req_num(ri.j->'qty', 'Quantity', 0, 999999.999, 3);

      if p_quote_id is not null and nullif(ri.j->>'id', '') is not null then
        select * into v_oi from estimator.quote_items
         where id = (ri.j->>'id')::bigint and quote_id = p_quote_id and company_id = p_company
           and product_id = v_pid and brand_id = v_bid;
        if found then
          v_found := true;
          select * into v_oic from estimator.quote_item_costs where quote_item_id = v_oi.id;
          if v_oic.quote_item_id is null then v_found := false; end if;     -- defensive: a line without its cost row is priced afresh
        end if;
      end if;

      select p.name, p.spec, p.size, coalesce(u.name, ''), p.is_active into v_pname, v_spec, v_size, v_unit, v_pact
        from estimator.products p left join estimator.units u on u.id = p.unit_id and u.company_id = p.company_id
       where p.id = v_pid and p.company_id = p_company;
      if not found then raise exception 'BOM %, line %: that product does not exist.', rb.n, ri.n using errcode = 'PT400'; end if;
      select b.name, b.is_active into v_bname, v_bact from estimator.brands b where b.id = v_bid and b.company_id = p_company;
      if not found then raise exception 'BOM %, line %: that brand does not exist.', rb.n, ri.n using errcode = 'PT400'; end if;
      if not v_found and (not v_pact or not v_bact) then
        raise exception 'BOM %, line %: % is deactivated and cannot be added to a quote.', rb.n, ri.n,
          case when not v_pact then v_pname else v_bname end using errcode = 'PT400';
      end if;

      -- the matching line of the BOM's template (fixed rate, markup, note)
      if v_tmpl_id is not null then
        select ti.note, ti.variant, tc.rate_override, coalesce(tc.fixed_rate, false), tc.markup_pct
          into v_t_note, v_t_variant, v_t_rate, v_t_fixed, v_t_mk
          from estimator.bom_template_items ti
          left join estimator.bom_template_item_costs tc on tc.item_id = ti.id and tc.company_id = ti.company_id
         where ti.template_id = v_tmpl_id and ti.company_id = p_company and ti.product_id = v_pid and ti.brand_id = v_bid
         order by ti.line_no limit 1;
        v_tfound := found;
      end if;

      -- explicit item markup / cost
      if ri.j ? 'markup_pct' and jsonb_typeof(ri.j->'markup_pct') <> 'null' and not v_is_cost then
        raise exception 'You cannot set markup.' using errcode = 'PT403';
      end if;
      if ri.j ? 'unit_cost_override' and jsonb_typeof(ri.j->'unit_cost_override') <> 'null' and not v_is_cost then
        raise exception 'You cannot set the cost price.' using errcode = 'PT403';
      end if;
      if v_is_cost and ri.j ? 'markup_pct' then
        v_item_mk := case when jsonb_typeof(ri.j->'markup_pct') = 'null' then null
                          else estimator._req_num(ri.j->'markup_pct', 'Item markup', 0, 1000, 2) end;
      elsif v_found then
        v_item_mk := v_oic.markup_pct;   -- carried
      elsif v_tfound then
        v_item_mk := v_t_mk;     -- from the template line
      else
        v_item_mk := null;
      end if;

      -- cost: see the list above the function
      v_unit_cost := null; v_src := null;
      if v_is_cost and ri.j ? 'unit_cost_override' and jsonb_typeof(ri.j->'unit_cost_override') <> 'null' then
        v_unit_cost := estimator._req_num(ri.j->'unit_cost_override', 'Cost price', 0, 999999999.99, 2);
        v_src := 'manual';
      elsif v_found and not v_reprice then
        v_unit_cost := v_oic.unit_cost; v_src := v_oic.rate_source;
      else
        if v_tfound and v_t_fixed and v_t_rate > 0 then
          v_unit_cost := v_t_rate; v_src := 'template';
        end if;
        if v_unit_cost is null and v_pl is not null then
          select pp.unit_cost into v_unit_cost from estimator.pricelist_prices pp
           where pp.pricelist_id = v_pl and pp.company_id = p_company and pp.brand_id = v_bid and pp.product_id = v_pid;
          if found then v_src := 'pricelist'; end if;
        end if;
        if v_unit_cost is null then
          select pr.unit_cost into v_unit_cost from estimator.prices pr
           where pr.company_id = p_company and pr.brand_id = v_bid and pr.product_id = v_pid;
          if found then v_src := 'matrix'; end if;
        end if;
        if v_unit_cost is null and v_tfound and v_t_rate > 0 then
          v_unit_cost := v_t_rate; v_src := 'template';
        end if;
        if v_unit_cost is null then
          v_unit_cost := 0; v_src := 'missing';
        end if;
      end if;
      if v_src = 'missing' or v_unit_cost = 0 then
        v_warn := v_warn || jsonb_build_array(jsonb_build_object(
          'bom', rb.n, 'line', ri.n, 'code', case when v_src = 'missing' then 'no_price' else 'zero_price' end,
          'text', format('No price for %s x %s: this line is %s.', v_bname, v_pname, case when v_src = 'missing' then 'priced at zero' else 'free' end)));
      end if;

      v_note := estimator._req_text(ri.j->'note', 'Line note', 300, true,
                  case when not v_found and v_tfound then coalesce(v_t_note, '') else '' end);
      -- the variant used: the one sent, else the stored line's, else (a new line) the template line's
      v_variant := estimator._req_text(ri.j->'variant', 'Line variant', 80, true,
                  case when v_oi.id is not null then v_oi.variant when v_tfound then coalesce(v_t_variant, '') else '' end);
      v_applied := coalesce(v_item_mk, v_bom_mk, v_defmk);
      v_unit_sell := round(v_unit_cost * (100 + v_applied) / 100, 2);
      v_amount := round(v_unit_sell * v_qty, 2);
      v_icost := round(v_unit_cost * v_qty, 2);
      v_bom_unit_sell := v_bom_unit_sell + v_amount;
      v_bom_unit_cost := v_bom_unit_cost + v_icost;

      v_items := v_items || jsonb_build_array(jsonb_build_object(
        'id', case when v_found then v_oi.id else null end, 'line_no', ri.n,
        'product_id', v_pid, 'brand_id', v_bid, 'product_name', v_pname, 'brand_name', v_bname,
        'spec', case when v_variant <> '' then v_variant else v_spec end, 'size', case when v_variant <> '' then '' else v_size end, 'unit', v_unit, 'qty', v_qty,
        'unit_sell', v_unit_sell, 'amount', v_amount,
        'price_missing', (v_src = 'missing'),
        'note', v_note, 'variant', v_variant,
        'cost', jsonb_build_object('unit_cost', v_unit_cost, 'markup_pct', v_item_mk, 'markup_applied', v_applied,
                                    'cost', v_icost, 'rate_source', v_src)));
    end loop;

    v_subtotal := v_subtotal + v_bom_unit_sell * v_bom_qty;
    v_cost_total := v_cost_total + v_bom_unit_cost * v_bom_qty;
    v_boms := v_boms || jsonb_build_array(jsonb_build_object(
      'id', case when v_ob.id is not null then v_ob.id else null end, 'line_no', rb.n,
      'name', estimator._req_text(rb.j->'name', 'BOM name', 160, true, coalesce(nullif(v_tmpl_name, ''), 'BOM')),
      'template_id', v_tmpl_id, 'template_name', coalesce(v_tmpl_name, ''),
      'qty', v_bom_qty, 'specs', estimator._req_text(rb.j->'specs', 'BOM specs', 300),
      'unit_sell', v_bom_unit_sell, 'amount', v_bom_unit_sell * v_bom_qty,
      'items', v_items,
      'cost', jsonb_build_object('markup_pct', v_bom_mk, 'markup_applied', coalesce(v_bom_mk, v_defmk),
                                  'unit_cost', v_bom_unit_cost, 'cost', v_bom_unit_cost * v_bom_qty)));
  end loop;

  -- discount (user cap, Q7)
  v_base := case when v_dbase = 'gross' then v_subtotal + v_freight + v_other else v_subtotal end;
  if v_dtype = 'percent' then v_discount := round(v_base * v_dval / 100, 2); else v_discount := round(v_dval, 2); end if;
  v_discount := least(v_discount, v_base);
  if not v_is_cost then
    v_cap := coalesce(v_set.max_discount_pct_user, 0);
    v_pct := case when v_dtype = 'percent' then v_dval when v_base > 0 then v_discount / v_base * 100 when v_dval > 0 then 101 else 0 end;
    if v_pct > v_cap then
      raise exception 'You can give a discount of at most % percent. Ask a manager for more.', trim_scale(v_cap) using errcode = 'PT403';
    end if;
  end if;
  v_taxable := greatest(0, v_subtotal + v_freight + v_other - v_discount);
  v_gst := case when v_gst_on then round(v_taxable * v_gst_rate / 100, 2) else 0 end;
  v_grand := v_taxable + v_gst;
  v_payable := round(v_grand, 0);

  return jsonb_build_object(
    'header', jsonb_build_object(
      'pricelist_id', v_pl, 'freight', v_freight, 'other_charges', v_other,
      'discount_type', v_dtype, 'discount_value', v_dval, 'discount_base', v_dbase, 'discount_amount', v_discount,
      'gst_enabled', v_gst_on, 'gst_rate', v_gst_rate,
      'subtotal', v_subtotal, 'taxable', v_taxable, 'gst_amount', v_gst, 'grand_total', v_grand,
      'round_off', v_payable - v_grand, 'payable', v_payable, 'totals_version', 1,
      'repriced', v_reprice,
      'cost', jsonb_build_object('cost_total', v_cost_total, 'default_markup_pct', v_defmk)),
    'boms', v_boms,
    'warnings', v_warn);
end $$;
revoke all on function estimator._compute_quote_full(bigint, bigint, jsonb, boolean) from public, anon, authenticated, service_role;

create or replace function estimator.get_quote(p_company bigint, p_id bigint)
returns jsonb
language sql stable security invoker set search_path = estimator, pg_temp
as $$
  select jsonb_build_object(
      'id', q.id, 'qno', q.qno, 'qno_manual', q.qno_manual, 'revision', q.revision, 'status', q.status, 'prev_status', q.prev_status,
      'title', q.title,
      'customer_id', q.customer_id, 'customer_name', q.customer_name, 'customer_snapshot', q.customer_snapshot,
      'project', q.project, 'site', q.site, 'quote_date', q.quote_date,
      'terms', q.terms, 'delivery', q.delivery, 'validity', q.validity, 'note', q.note,
      'pricelist_id', q.pricelist_id, 'freight', q.freight, 'other_charges', q.other_charges,
      'discount_type', q.discount_type, 'discount_value', q.discount_value, 'discount_base', q.discount_base,
      'discount_amount', q.discount_amount, 'gst_enabled', q.gst_enabled, 'gst_rate', q.gst_rate,
      'subtotal', q.subtotal, 'taxable', q.taxable, 'gst_amount', q.gst_amount, 'grand_total', q.grand_total,
      'round_off', q.round_off, 'payable', q.payable, 'totals_version', q.totals_version,
      'saved_at', q.saved_at, 'priced_at', q.priced_at,
      'sent_at', q.sent_at, 'won_at', q.won_at, 'lost_at', q.lost_at, 'lost_reason', q.lost_reason,
      'void_at', q.void_at, 'void_reason', q.void_reason, 'restored_at', q.restored_at,
      'created_at', q.created_at, 'created_by', q.created_by, 'updated_at', q.updated_at, 'updated_by', q.updated_by,
      'boms', coalesce((
        select jsonb_agg(
                 jsonb_build_object('id', b.id, 'line_no', b.line_no, 'name', b.name, 'template_id', b.template_id,
                   'template_name', b.template_name, 'qty', b.qty, 'specs', b.specs, 'unit_sell', b.unit_sell, 'amount', b.amount,
                   'items', coalesce((
                     select jsonb_agg(
                              jsonb_build_object('id', i.id, 'line_no', i.line_no, 'product_id', i.product_id, 'brand_id', i.brand_id,
                                'product_name', i.product_name, 'brand_name', i.brand_name, 'spec', i.spec, 'size', i.size, 'unit', i.unit,
                                'qty', i.qty, 'unit_sell', i.unit_sell, 'amount', i.amount, 'price_missing', i.price_missing, 'note', i.note, 'variant', i.variant)
                              || case when estimator.can_see_cost() then
                                   coalesce((select jsonb_build_object('cost', jsonb_build_object('unit_cost', c.unit_cost, 'markup_pct', c.markup_pct,
                                               'markup_applied', c.markup_applied, 'cost', c.cost, 'rate_source', c.rate_source))
                                               from estimator.quote_item_costs c where c.quote_item_id = i.id), '{}'::jsonb)
                                 else '{}'::jsonb end
                              order by i.line_no)
                       from estimator.quote_items i where i.quote_bom_id = b.id), '[]'::jsonb))
                 || case when estimator.can_see_cost() then
                      coalesce((select jsonb_build_object('cost', jsonb_build_object('markup_pct', bc.markup_pct,
                                  'markup_applied', bc.markup_applied, 'unit_cost', bc.unit_cost, 'cost', bc.cost))
                                  from estimator.quote_bom_costs bc where bc.quote_bom_id = b.id), '{}'::jsonb)
                    else '{}'::jsonb end
                 order by b.line_no)
          from estimator.quote_boms b where b.quote_id = q.id), '[]'::jsonb))
    || case when estimator.can_see_cost() then
         coalesce((select jsonb_build_object('cost', jsonb_build_object('cost_total', c.cost_total, 'default_markup_pct', c.default_markup_pct))
                     from estimator.quote_costs c where c.quote_id = q.id), '{}'::jsonb)
       else '{}'::jsonb end
  from estimator.quotes q
 where q.id = p_id and q.company_id = p_company;
$$;
revoke all on function estimator.get_quote(bigint, bigint) from public, anon;
grant execute on function estimator.get_quote(bigint, bigint) to authenticated;

create or replace function estimator.save_quote(p_company bigint, p_quote_id bigint, p_expected timestamptz, p_input jsonb, p_reprice boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_role text := estimator.auth_role();
  v_q estimator.quotes%rowtype;
  v_set estimator.company_settings%rowtype;
  v_calc jsonb; v_h jsonb;
  v_id bigint; v_qno text; v_n integer; v_try integer; v_manual boolean := false; v_typed text; v_prefix text;
  v_cust estimator.customers%rowtype; v_cust_id bigint; v_cust_name text; v_snap jsonb;
  v_date date; v_today date := estimator.today_ist();
  b jsonb; i jsonb; v_bom_id bigint; v_item_id bigint;
  v_old_payable numeric; v_sig_old text; v_changed boolean := false;
  v_title text; v_project text; v_site text; v_terms text; v_delivery text; v_validity text; v_note text;
begin
  if not estimator.is_active_user() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'You cannot change quotes of this company.' using errcode = 'PT403';
  end if;
  if p_input is null or jsonb_typeof(p_input) <> 'object' then
    raise exception 'The quote is missing.' using errcode = 'PT400';
  end if;

  select * into v_set from estimator.company_settings where company_id = p_company;
  if not found then
    raise exception 'This company has no settings yet.' using errcode = 'PT409';
  end if;

  -- lock + checks for an existing quote
  if p_quote_id is not null then
    select * into v_q from estimator.quotes where id = p_quote_id and company_id = p_company for update;
    if not found then raise exception 'That quote no longer exists.' using errcode = 'PT404'; end if;
    if v_role = 'user' and v_q.created_by is distinct from v_uid then
      raise exception 'You can only change quotes you created.' using errcode = 'PT403';
    end if;
    if p_expected is distinct from v_q.updated_at then
      raise exception 'Someone else changed this quote. Reload it and apply your edit again.' using errcode = 'PT409';
    end if;
    if v_q.status = 'void' then
      raise exception 'A void quote cannot be edited. An administrator can restore it first.' using errcode = 'PT409';
    end if;
    if v_q.status = 'invoiced' then
      raise exception 'This quote has an invoice. Void the invoice first, then edit the quote.' using errcode = 'PT409';
    end if;
    if v_role = 'user' and v_q.status <> 'draft' then
      raise exception 'A % quote can only be changed by a manager.', v_q.status using errcode = 'PT403';
    end if;
    v_old_payable := v_q.payable;
    v_sig_old := estimator._quote_sig(p_quote_id);
  end if;

  v_calc := estimator._compute_quote_full(p_company, p_quote_id, p_input, p_reprice);
  v_h := v_calc->'header';

  -- text fields (refused when too long, never cut silently)
  v_title    := estimator._req_text(p_input->'title', 'Title', 200, true, case when p_quote_id is null then '' else v_q.title end);
  v_project  := estimator._req_text(p_input->'project', 'Project', 200, true, case when p_quote_id is null then '' else v_q.project end);
  v_site     := estimator._req_text(p_input->'site', 'Site', 200, true, case when p_quote_id is null then '' else v_q.site end);
  v_terms    := estimator._req_text(p_input->'terms', 'Terms', 600, false, case when p_quote_id is null then v_set.terms_default else v_q.terms end);
  v_delivery := estimator._req_text(p_input->'delivery', 'Delivery', 200, false, case when p_quote_id is null then v_set.delivery_default else v_q.delivery end);
  v_validity := estimator._req_text(p_input->'validity', 'Validity', 60, false, case when p_quote_id is null then v_set.validity_default else v_q.validity end);
  v_note     := estimator._req_text(p_input->'note', 'Note', 600, false, case when p_quote_id is null then v_set.note_default else v_q.note end);

  -- customer (optional link) + frozen snapshot
  v_cust_id := nullif(p_input->>'customer_id', '')::bigint;
  if v_cust_id is not null then
    select * into v_cust from estimator.customers where id = v_cust_id and company_id = p_company;
    if not found then raise exception 'That customer does not exist.' using errcode = 'PT400'; end if;
    v_cust_name := v_cust.name;
    v_snap := jsonb_build_object('name', v_cust.name, 'firm', v_cust.firm, 'gstin', v_cust.gstin, 'pan', v_cust.pan,
                'address', v_cust.address, 'city', v_cust.city, 'state', v_cust.state, 'pin', v_cust.pin,
                'phone', v_cust.phone, 'email', v_cust.email);
  else
    v_cust_name := estimator._req_text(p_input->'customer_name', 'Customer name', 200, true, '');
    v_snap := jsonb_build_object('name', v_cust_name);
  end if;

  v_date := estimator._req_date(p_input->'quote_date', 'Quote date', case when p_quote_id is null then v_today else v_q.quote_date end);
  if v_date < date '2020-01-01' or v_date > v_today + 366 then
    raise exception 'The quote date looks wrong.' using errcode = 'PT400';
  end if;

  if p_quote_id is null then
    -- number: typed by hand (manager/admin) or the next one of this prefix
    v_typed := estimator._req_text(p_input->'qno', 'Quote number', 40);
    if v_typed <> '' then
      if v_role not in ('admin', 'manager') then
        raise exception 'Only a manager can type a quote number.' using errcode = 'PT403';
      end if;
      if v_typed !~ '^[A-Za-z0-9][A-Za-z0-9 /_.#-]{0,39}$' then
        raise exception 'A quote number can use letters, digits and - / _ . # only.' using errcode = 'PT400';
      end if;
      if exists (select 1 from estimator.quotes where company_id = p_company and lower(qno) = lower(v_typed)) then
        raise exception 'Quote number % is already used.', v_typed using errcode = 'PT409';
      end if;
      v_qno := v_typed; v_manual := true;
    else
      v_prefix := upper(v_set.quote_prefix);
      for v_try in 1 .. 1000 loop
        v_n := estimator.next_number(p_company, 'quote', v_prefix);
        v_qno := estimator.format_doc_no('quote', v_set.quote_prefix, '', v_n);
        exit when not exists (select 1 from estimator.quotes where company_id = p_company and lower(qno) = lower(v_qno));   -- skip numbers typed by hand
        v_qno := null;
      end loop;
      if v_qno is null then
        raise exception 'No free quote number was found after 1000 tries. Ask an administrator to check the number counter.' using errcode = 'PT409';
      end if;
    end if;
    insert into estimator.quotes (company_id, qno, qno_manual, status, title, customer_id, customer_name, customer_snapshot, project, site, quote_date,
        terms, delivery, validity, note, pricelist_id, freight, other_charges, discount_type, discount_value, discount_base,
        gst_enabled, gst_rate, subtotal, discount_amount, taxable, gst_amount, grand_total, round_off, payable, totals_version)
    values (p_company, v_qno, v_manual, 'draft', v_title, v_cust_id, v_cust_name, v_snap, v_project, v_site, v_date,
        v_terms, v_delivery, v_validity, v_note,
        (v_h->>'pricelist_id')::bigint, (v_h->>'freight')::numeric, (v_h->>'other_charges')::numeric,
        v_h->>'discount_type', (v_h->>'discount_value')::numeric, v_h->>'discount_base',
        (v_h->>'gst_enabled')::boolean, (v_h->>'gst_rate')::numeric,
        (v_h->>'subtotal')::numeric, (v_h->>'discount_amount')::numeric, (v_h->>'taxable')::numeric, (v_h->>'gst_amount')::numeric,
        (v_h->>'grand_total')::numeric, (v_h->>'round_off')::numeric, (v_h->>'payable')::numeric, 1)
    returning id into v_id;
  else
    v_typed := estimator._req_text(p_input->'qno', 'Quote number', 40);
    if v_typed <> '' and v_typed <> v_q.qno then
      raise exception 'The quote number cannot be changed after the first save.' using errcode = 'PT400';
    end if;
    v_id := p_quote_id;
    update estimator.quotes set
        revision = revision + 1, saved_at = clock_timestamp(),
        priced_at = case when (v_h->>'repriced')::boolean then clock_timestamp() else priced_at end,
        title = v_title, customer_id = v_cust_id, customer_name = v_cust_name, customer_snapshot = v_snap,
        project = v_project, site = v_site, quote_date = v_date,
        terms = v_terms, delivery = v_delivery, validity = v_validity, note = v_note,
        pricelist_id = (v_h->>'pricelist_id')::bigint, freight = (v_h->>'freight')::numeric, other_charges = (v_h->>'other_charges')::numeric,
        discount_type = v_h->>'discount_type', discount_value = (v_h->>'discount_value')::numeric, discount_base = v_h->>'discount_base',
        gst_enabled = (v_h->>'gst_enabled')::boolean, gst_rate = (v_h->>'gst_rate')::numeric,
        subtotal = (v_h->>'subtotal')::numeric, discount_amount = (v_h->>'discount_amount')::numeric, taxable = (v_h->>'taxable')::numeric,
        gst_amount = (v_h->>'gst_amount')::numeric, grand_total = (v_h->>'grand_total')::numeric,
        round_off = (v_h->>'round_off')::numeric, payable = (v_h->>'payable')::numeric
     where id = v_id and company_id = p_company;
    delete from estimator.quote_items where quote_id = v_id and company_id = p_company;
    delete from estimator.quote_boms  where quote_id = v_id and company_id = p_company;
    delete from estimator.quote_costs where quote_id = v_id and company_id = p_company;
  end if;

  insert into estimator.quote_costs (quote_id, company_id, cost_total, default_markup_pct)
  values (v_id, p_company, (v_h->'cost'->>'cost_total')::numeric, (v_h->'cost'->>'default_markup_pct')::numeric);

  for b in select * from jsonb_array_elements(v_calc->'boms') loop
    insert into estimator.quote_boms (company_id, quote_id, line_no, name, template_id, template_name, qty, specs, unit_sell, amount)
    values (p_company, v_id, (b->>'line_no')::smallint, b->>'name', nullif(b->>'template_id', '')::bigint, b->>'template_name',
            (b->>'qty')::integer, b->>'specs', (b->>'unit_sell')::numeric, (b->>'amount')::numeric)
    returning id into v_bom_id;
    insert into estimator.quote_bom_costs (quote_bom_id, company_id, markup_pct, markup_applied, unit_cost, cost)
    values (v_bom_id, p_company, nullif(b->'cost'->>'markup_pct', '')::numeric, (b->'cost'->>'markup_applied')::numeric,
            (b->'cost'->>'unit_cost')::numeric, (b->'cost'->>'cost')::numeric);
    for i in select * from jsonb_array_elements(b->'items') loop
      insert into estimator.quote_items (company_id, quote_id, quote_bom_id, line_no, product_id, brand_id, product_name, brand_name,
              spec, size, unit, qty, unit_sell, amount, price_missing, note, variant)
      values (p_company, v_id, v_bom_id, (i->>'line_no')::smallint, (i->>'product_id')::bigint, (i->>'brand_id')::bigint,
              i->>'product_name', i->>'brand_name', i->>'spec', i->>'size', i->>'unit', (i->>'qty')::numeric,
              (i->>'unit_sell')::numeric, (i->>'amount')::numeric, (i->>'price_missing')::boolean, i->>'note', i->>'variant')
      returning id into v_item_id;
      insert into estimator.quote_item_costs (quote_item_id, company_id, unit_cost, markup_pct, markup_applied, cost, rate_source)
      values (v_item_id, p_company, (i->'cost'->>'unit_cost')::numeric, nullif(i->'cost'->>'markup_pct', '')::numeric,
              (i->'cost'->>'markup_applied')::numeric, (i->'cost'->>'cost')::numeric, i->'cost'->>'rate_source');
    end loop;
  end loop;

  -- purchase orders made from the old content are flagged when the lines or quantities changed (prototype quoteChanged)
  if p_quote_id is not null then
    v_changed := v_sig_old is distinct from estimator._quote_sig(v_id);
    if v_changed then
      perform estimator._flag_po_quote_changed(p_company, v_id);
    end if;
  end if;

  -- children changed but the header row may only have been stamped; the business event for the trail:
  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (p_company, case when p_quote_id is null then 'create_quote' else 'save_quote' end, 'quote', v_id::text,
          jsonb_build_object('payable_before', v_old_payable, 'payable_after', (v_h->>'payable')::numeric,
                             'boms', jsonb_array_length(v_calc->'boms'), 'reprice', coalesce(p_reprice, false),
                             'lines_changed', v_changed, 'qno', coalesce(v_qno, v_q.qno), 'customer', v_cust_name));

  return jsonb_build_object('quote', estimator.get_quote(p_company, v_id), 'warnings', v_calc->'warnings');
end $$;
revoke all on function estimator.save_quote(bigint, bigint, timestamptz, jsonb, boolean) from public, anon;
grant execute on function estimator.save_quote(bigint, bigint, timestamptz, jsonb, boolean) to authenticated;

create or replace function estimator.create_po_from_quote(p_company bigint, p_quote_id bigint)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare
  v_q estimator.quotes%rowtype; v_set estimator.company_settings%rowtype;
  v_date date := estimator.today_ist(); v_fy text; v_n integer; v_no text; v_id bigint; v_lines int;
begin
  if not estimator.can_manage() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'Only a manager can create purchase orders.' using errcode = 'PT403';
  end if;
  select * into v_q from estimator.quotes where id = p_quote_id and company_id = p_company for update;
  if not found then raise exception 'That quote no longer exists.' using errcode = 'PT404'; end if;
  if v_q.status = 'void' then
    raise exception 'This quote is void.' using errcode = 'PT409';
  end if;
  if exists (select 1 from estimator.purchase_orders where quote_id = p_quote_id and company_id = p_company and void_at is null) then
    raise exception 'This quote already has a purchase order.' using errcode = 'PT409';
  end if;
  if not exists (select 1 from estimator.quote_items where quote_id = p_quote_id and company_id = p_company) then
    raise exception 'This quote has no lines, so there is nothing to order.' using errcode = 'PT409';
  end if;
  select * into v_set from estimator.company_settings where company_id = p_company;
  v_fy := estimator.fy_of(v_date);
  v_n := estimator.next_number(p_company, 'po', v_fy);
  v_no := estimator.format_doc_no('po', v_set.po_prefix, v_fy, v_n);
  insert into estimator.purchase_orders (company_id, quote_id, qno, po_no, fy, seq, po_date, customer_name, title)
  values (p_company, v_q.id, v_q.qno, v_no, v_fy, v_n, v_date, v_q.customer_name, v_q.title)
  returning id into v_id;
  insert into estimator.po_items (company_id, po_id, line_no, product_id, brand_id, product_name, brand_name, spec, size, unit, qty, unit_cost)
  select p_company, v_id, row_number() over (order by min(b.line_no), min(i.line_no))::smallint,
         i.product_id, i.brand_id, min(i.product_name), min(i.brand_name), min(i.spec), min(i.size), min(i.unit),
         sum(i.qty * b.qty), c.unit_cost
    from estimator.quote_items i
    join estimator.quote_boms b on b.id = i.quote_bom_id and b.company_id = i.company_id
    join estimator.quote_item_costs c on c.quote_item_id = i.id and c.company_id = i.company_id
   where i.quote_id = p_quote_id and i.company_id = p_company
   group by i.product_id, i.brand_id, i.variant, c.unit_cost;
  get diagnostics v_lines = row_count;
  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (p_company, 'create_po', 'purchase_order', v_id::text, jsonb_build_object('po_no', v_no, 'quote', v_q.qno, 'qno', v_q.qno, 'customer', v_q.customer_name, 'lines', v_lines));
  return estimator.get_purchase_order(p_company, v_id);
end $$;
revoke all on function estimator.create_po_from_quote(bigint, bigint) from public, anon;
grant execute on function estimator.create_po_from_quote(bigint, bigint) to authenticated;

notify pgrst, 'reload schema';

commit;
