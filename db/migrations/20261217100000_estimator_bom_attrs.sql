-- ============================================================================
-- Box Estimator: technical fields of a BOM template (docs/BOM_ATTRS_CONTRACT.md).
-- One column estimator.bom_templates.attrs and save_bom_template() writing it.
-- ============================================================================
-- Needs 20261016110000 (bom_templates, save_bom_template). One transaction; safe to run twice.
-- The old release keeps working after it: the signature of save_bom_template() is the same, and a header without the key
-- `attrs` leaves the stored value alone (empty on a new template). The new code works before it (no fields are read; a
-- save that carries fields is refused with a sentence).
-- The database checks only the shape (a small object of text values); the allowed keys and values are checked by the API.
-- ============================================================================

begin;

-- on a busy database: give up (and run the file again) rather than make everybody wait
set local lock_timeout = '10s';

alter table estimator.bom_templates add column if not exists attrs jsonb not null default '{}'::jsonb;

-- strict mode: an array value is not unwrapped into its texts
alter table estimator.bom_templates drop constraint if exists bom_templates_attrs_check;
alter table estimator.bom_templates add constraint bom_templates_attrs_check
  check (jsonb_typeof(attrs) = 'object' and octet_length(attrs::text) <= 1000
         and not jsonb_path_exists(attrs, 'strict $.* ? (@.type() != "string")', '{}'::jsonb, true));

-- as in 20261016110000, plus attrs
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
    insert into estimator.bom_template_items (company_id, template_id, line_no, product_id, brand_id, qty, note)
    values (p_company, v_id, n,
            estimator._req_num(i->'product_id', 'Product', 1, 9223372036854775807, 0)::bigint,
            estimator._req_num(i->'brand_id', 'Brand', 1, 9223372036854775807, 0)::bigint,
            estimator._req_num(i->'qty', 'Quantity', 0, 999999.999, 3),
            estimator._req_text(i->'note', 'Note', 300))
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

notify pgrst, 'reload schema';

commit;
