-- ============================================================================
-- Box Estimator: model-wise prices. One product can have, for one brand, several
-- prices, each with a "Part code / Model no / Cat no".
-- estimator.prices.part_code, estimator.price_models, save_product_rows().
-- ============================================================================
-- Needs 20261016100000 and 20261016110000. One transaction; safe to run twice.
-- Run it BEFORE the screens that use it are expected to work. The old code keeps
-- working after it: nothing existing is changed except one new column with a default.
--
-- The MAIN price of a brand x product stays in estimator.prices (the pricing
-- functions and the price history do not change). Further models of the same brand
-- are rows of estimator.price_models: cost data, same readers as prices. API users
-- only read it; save_product_rows() is the only writer. A model that is taken off
-- the screen is deactivated, never deleted. Deleting an UNUSED brand / product
-- (delete_master) takes its models with it (foreign key cascade), like its prices.
-- ============================================================================

begin;

-- on a busy database: give up (and run the file again) rather than make everybody wait
set local lock_timeout = '10s';

-- ── Part code of the main price ─────────────────────────────────────────────

alter table estimator.prices add column if not exists part_code text not null default ''
  check (length(part_code) <= 80 and part_code !~ '[<>"]');

-- ── The further models ──────────────────────────────────────────────────────

create table if not exists estimator.price_models (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  brand_id bigint not null,
  product_id bigint not null,
  part_code text not null check (length(part_code) between 1 and 80 and part_code = btrim(part_code) and part_code !~ '[<>"]'),
  unit_cost numeric(14,2) not null check (unit_cost >= 0 and unit_cost < 1000000000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  foreign key (brand_id, company_id) references estimator.brands (id, company_id) on delete cascade,
  foreign key (product_id, company_id) references estimator.products (id, company_id) on delete cascade,
  unique (company_id, brand_id, product_id, part_code)
);
create index if not exists est_price_models_product_idx on estimator.price_models (company_id, product_id);

-- Read: exactly who may read prices. No write policy and no write grant: only the definer function writes.
select estimator._std_rls('price_models', 'estimator.can_see_cost() and company_id in (select unnest(estimator.my_company_ids()))');
select estimator._stamp_and_audit('price_models');
revoke all on estimator.price_models from public, anon, authenticated, service_role;
grant select on estimator.price_models to authenticated;

-- ── Save the price rows of one product ──────────────────────────────────────
-- p_rows: [{"brand_id":1,"part_code":"X","unit_cost":"12.50"|null}, ...] in screen order, <= 200 rows.
-- Per brand the FIRST row is the main price (estimator.prices; unit_cost null removes it), the
-- following rows are models (part code and price required, part code once per brand, any letter case).
-- Models of a brand that is in the list but not sent again are deactivated; a brand that is not in
-- the list is not touched. One transaction: all rows or none. Same gate as save_price_cells().
create or replace function estimator.save_product_rows(p_company bigint, p_product bigint, p_rows jsonb)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare
  r jsonb; v_b bigint; v_cost numeric; v_code text; v_key text;
  v_brands bigint[] := '{}';      -- brands met so far (their first row is done)
  v_unpriced bigint[] := '{}';    -- brands whose first row has no price
  v_codes text[] := '{}';         -- "brand:code" of every row with a code, lower case
  v_models text[] := '{}';        -- "brand:code" of the model rows only
  v_saved int := 0; v_cleared int := 0;
begin
  if not estimator.can_see_cost() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'You do not have permission to change prices.' using errcode = 'PT403';
  end if;
  if coalesce(jsonb_typeof(p_rows), '') <> 'array' then
    raise exception 'Send a list of at most 200 price rows.' using errcode = 'PT400';
  end if;
  if jsonb_array_length(p_rows) > 200 then
    raise exception 'Send a list of at most 200 price rows.' using errcode = 'PT400';
  end if;
  -- the lock makes two saves of the same product take turns
  perform 1 from estimator.products where id = p_product and company_id = p_company for no key update;
  if not found then
    raise exception 'That product does not exist.' using errcode = 'PT404';
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    if jsonb_typeof(r) <> 'object' then
      raise exception 'Each price row needs a brand, a part code and a price.' using errcode = 'PT400';
    end if;
    v_b := estimator._req_num(r->'brand_id', 'Brand', 1, 9223372036854775807, 0)::bigint;
    if not exists (select 1 from estimator.brands where id = v_b and company_id = p_company) then
      raise exception 'A brand in the list does not exist.' using errcode = 'PT409';
    end if;
    if coalesce(jsonb_typeof(r->'part_code'), 'null') not in ('string', 'null') then
      raise exception 'A part code must be text.' using errcode = 'PT400';
    end if;
    v_code := btrim(coalesce(r->>'part_code', ''));
    if length(v_code) > 80 or v_code ~ '[<>"[:cntrl:]]' then
      raise exception 'A part code can have at most 80 characters and no < > or " characters.' using errcode = 'PT400';
    end if;
    v_cost := null;
    if coalesce(jsonb_typeof(r->'unit_cost'), 'null') <> 'null' then
      v_cost := estimator._req_num(r->'unit_cost', 'Cost price', 0, 999999999.99, 2);
    end if;
    v_key := v_b || ':' || lower(v_code);
    if v_code <> '' then
      if v_key = any (v_codes) then
        raise exception 'The same part code appears twice for one brand.' using errcode = 'PT400';
      end if;
      v_codes := v_codes || v_key;
    end if;

    if not (v_b = any (v_brands)) then          -- the main price of this brand
      v_brands := v_brands || v_b;
      if v_cost is null then
        v_unpriced := v_unpriced || v_b;
        delete from estimator.prices where company_id = p_company and brand_id = v_b and product_id = p_product;
        if found then v_cleared := v_cleared + 1; end if;
      else
        insert into estimator.prices (company_id, brand_id, product_id, unit_cost, part_code)
        values (p_company, v_b, p_product, v_cost, v_code)
        on conflict (company_id, brand_id, product_id) do update set unit_cost = excluded.unit_cost, part_code = excluded.part_code
          where (estimator.prices.unit_cost, estimator.prices.part_code) is distinct from (excluded.unit_cost, excluded.part_code);
        v_saved := v_saved + 1;
      end if;
    else                                        -- a further model of the same brand
      if v_b = any (v_unpriced) then
        raise exception 'Give the first row of a brand a price before you add more part codes for it.' using errcode = 'PT400';
      end if;
      if v_code = '' then
        raise exception 'Enter a part code on every extra row of a brand.' using errcode = 'PT400';
      end if;
      if v_cost is null then
        raise exception 'Enter a price on every extra row of a brand.' using errcode = 'PT400';
      end if;
      if exists (select 1 from estimator.price_models m
                  where m.company_id = p_company and m.brand_id = v_b and m.product_id = p_product and lower(m.part_code) = lower(v_code)) then
        update estimator.price_models m set part_code = v_code, unit_cost = v_cost, is_active = true
         where m.company_id = p_company and m.brand_id = v_b and m.product_id = p_product and lower(m.part_code) = lower(v_code)
           and (m.part_code, m.unit_cost, m.is_active) is distinct from (v_code, v_cost, true);
      else
        insert into estimator.price_models (company_id, brand_id, product_id, part_code, unit_cost)
        values (p_company, v_b, p_product, v_code, v_cost);
      end if;
      v_models := v_models || v_key;
    end if;
  end loop;
  update estimator.price_models m set is_active = false
   where m.company_id = p_company and m.product_id = p_product and m.brand_id = any (v_brands) and m.is_active
     and not ((m.brand_id || ':' || lower(m.part_code)) = any (v_models));
  return jsonb_build_object('saved', v_saved, 'cleared', v_cleared, 'models', cardinality(v_models));
end $$;
revoke all on function estimator.save_product_rows(bigint, bigint, jsonb) from public, anon;
grant execute on function estimator.save_product_rows(bigint, bigint, jsonb) to authenticated;

revoke all on all tables    in schema estimator from public, anon;
revoke all on all sequences in schema estimator from public, anon;

notify pgrst, 'reload schema';

commit;
