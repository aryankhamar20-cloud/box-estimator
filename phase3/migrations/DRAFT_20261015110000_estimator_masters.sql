-- ============================================================================
-- DRAFT -- Box Estimator, Phase 3, migration 2 of 7: masters.   NOT APPLIED.
-- units, product categories, BOM groups, brands, products, price matrix,
-- BOM templates (+ items, + cost side), pricelists (+ prices, + assignment),
-- sell_prices() and delete helpers.
-- ============================================================================
-- Needs 100000 (helpers, _std_rls, _stamp_and_audit).
--
-- Cost privacy (E7, D-COST). Cost price lives in tables only admin/manager can
-- read: prices, pricelist_prices, bom_template_item_costs. Role `user` gets
-- sell rates through sell_prices() (cost x (1 + default markup)), never cost.
--
-- Same-company guarantee: every parent has unique (id, company_id) and every
-- child references (parent_id, company_id). A row of company A can never
-- point at a brand, product or customer of company B, whatever the API sends.
--
-- Delete rules (E10): masters used by a quote cannot be deleted (foreign key
-- ... NO ACTION), they are deactivated (is_active=false) instead. Unused ones
-- can be deleted through delete_brand()/delete_product(), which also clear the
-- price rows of that brand/product (fixes the prototype's prefix-delete bug, D5).
-- ============================================================================

-- ── Lists ───────────────────────────────────────────────────────────────────

create table if not exists estimator.units (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  name text not null check (length(btrim(name)) between 1 and 20 and name !~ '[<>"]'),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  unique (id, company_id)
);
create unique index if not exists est_units_name_key on estimator.units (company_id, lower(btrim(name)));

create table if not exists estimator.product_categories (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  name text not null check (length(btrim(name)) between 1 and 80 and name !~ '[<>"]'),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  unique (id, company_id)
);
create unique index if not exists est_product_categories_name_key on estimator.product_categories (company_id, lower(btrim(name)));

create table if not exists estimator.bom_groups (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  name text not null check (length(btrim(name)) between 1 and 80 and name !~ '[<>"]'),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  unique (id, company_id)
);
create unique index if not exists est_bom_groups_name_key on estimator.bom_groups (company_id, lower(btrim(name)));

-- ── Brands and products ─────────────────────────────────────────────────────

create table if not exists estimator.brands (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  code text check (code is null or code ~ '^[A-Za-z0-9_.-]{1,60}$'),   -- the prototype's slug id (thelex, lt ...), kept for import mapping
  name text not null check (length(btrim(name)) between 1 and 120 and name !~ '[<>"]'),
  category text not null default '' check (length(category) <= 40),      -- Primary / Import / Indian / Own / Generic / Other
  note text not null default '' check (length(note) <= 300),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  unique (id, company_id)
);
create unique index if not exists est_brands_name_key on estimator.brands (company_id, lower(btrim(name)));
create unique index if not exists est_brands_code_key on estimator.brands (company_id, code) where code is not null;

create table if not exists estimator.products (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  code text check (code is null or code ~ '^[A-Za-z0-9_.-]{1,60}$'),
  name text not null check (length(btrim(name)) between 1 and 160 and name !~ '[<>"]'),
  category_id bigint,
  spec text not null default '' check (length(spec) <= 300),
  size text not null default '' check (length(size) <= 100),              -- e.g. 2.5 sqmm, 63A (AUDIT section 6: no unit/size field)
  unit_id bigint,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  unique (id, company_id),
  foreign key (category_id, company_id) references estimator.product_categories (id, company_id),
  foreign key (unit_id, company_id) references estimator.units (id, company_id)
);
create unique index if not exists est_products_name_key on estimator.products (company_id, lower(btrim(name)), lower(btrim(size)));
create unique index if not exists est_products_code_key on estimator.products (company_id, code) where code is not null;
create index if not exists est_products_category_idx on estimator.products (company_id, category_id);

-- ── Price matrix (cost price per brand x product) ───────────────────────────
-- Replaces DB.prices {"brandid_productid": number}. A missing row = no price
-- (the quote screen warns, AUDIT M-zero-rate); 0 is allowed but also warned.

create table if not exists estimator.prices (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  brand_id bigint not null,
  product_id bigint not null,
  unit_cost numeric(14,2) not null check (unit_cost >= 0 and unit_cost < 1000000000),
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  foreign key (brand_id, company_id) references estimator.brands (id, company_id),
  foreign key (product_id, company_id) references estimator.products (id, company_id),
  unique (company_id, brand_id, product_id)
);
create index if not exists est_prices_product_idx on estimator.prices (company_id, product_id);

-- ── BOM templates ───────────────────────────────────────────────────────────

create table if not exists estimator.bom_templates (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  code text check (code is null or code ~ '^[A-Za-z0-9_.-]{1,60}$'),
  name text not null check (length(btrim(name)) between 1 and 160 and name !~ '[<>"]'),
  group_id bigint,
  specs text not null default '' check (length(specs) <= 300),
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  is_active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  unique (id, company_id),
  foreign key (group_id, company_id) references estimator.bom_groups (id, company_id)
);
create unique index if not exists est_bom_templates_name_key on estimator.bom_templates (company_id, lower(btrim(name)));
create unique index if not exists est_bom_templates_code_key on estimator.bom_templates (company_id, code) where code is not null;

create table if not exists estimator.bom_template_items (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  template_id bigint not null,
  line_no smallint not null check (line_no between 1 and 500),
  product_id bigint not null,
  brand_id bigint not null,
  qty numeric(12,3) not null check (qty >= 0 and qty < 1000000),         -- fractional allowed (cable metres), AUDIT M-qty
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  unique (id, company_id),
  unique (template_id, line_no),
  foreign key (template_id, company_id) references estimator.bom_templates (id, company_id) on delete cascade,
  foreign key (product_id, company_id) references estimator.products (id, company_id),
  foreign key (brand_id, company_id) references estimator.brands (id, company_id)
);

-- Optional cost override of a template line (the prototype's item.rate). Cost
-- side: invisible to role user.
create table if not exists estimator.bom_template_item_costs (
  item_id bigint primary key,
  company_id bigint not null references estimator.companies(id),
  rate_override numeric(14,2) not null check (rate_override >= 0),
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  foreign key (item_id, company_id) references estimator.bom_template_items (id, company_id) on delete cascade
);

-- ── Pricelists (customer / segment specific cost prices) ────────────────────

create table if not exists estimator.pricelists (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  name text not null check (length(btrim(name)) between 1 and 160 and name !~ '[<>"]'),
  kind text not null default 'Standard' check (length(kind) <= 40),       -- Standard, Wholesale, Retail, Distributor ...
  category_id bigint,
  brand_id bigint,
  valid_from date,
  valid_to date,
  notes text not null default '' check (length(notes) <= 600),
  is_active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  check (valid_to is null or valid_from is null or valid_to >= valid_from),
  unique (id, company_id),
  foreign key (category_id, company_id) references estimator.product_categories (id, company_id),
  foreign key (brand_id, company_id) references estimator.brands (id, company_id)
);
create unique index if not exists est_pricelists_name_key on estimator.pricelists (company_id, lower(btrim(name)));

create table if not exists estimator.pricelist_prices (
  pricelist_id bigint not null,
  brand_id bigint not null,
  product_id bigint not null,
  company_id bigint not null references estimator.companies(id),
  unit_cost numeric(14,2) not null check (unit_cost >= 0 and unit_cost < 1000000000),
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  primary key (pricelist_id, brand_id, product_id),
  foreign key (pricelist_id, company_id) references estimator.pricelists (id, company_id) on delete cascade,
  foreign key (brand_id, company_id) references estimator.brands (id, company_id),
  foreign key (product_id, company_id) references estimator.products (id, company_id)
);

-- Assignment: a pricelist may serve many customers, a customer has at most one.
-- (customers table comes in 120000, so its foreign key is added there.)
create table if not exists estimator.pricelist_assignments (
  company_id bigint not null references estimator.companies(id),
  pricelist_id bigint not null,
  customer_id bigint not null,
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  primary key (company_id, customer_id),
  foreign key (pricelist_id, company_id) references estimator.pricelists (id, company_id) on delete cascade
);

-- ── RLS, stamps, audit ──────────────────────────────────────────────────────
-- Read: every active member of the company. Write: manager/admin of an active company.
-- Cost-side tables: read AND write only for can_see_cost().

do $$
declare
  t text;
  r_member constant text := 'estimator.is_active_user() and company_id = any ((select estimator.my_company_ids()))';
  w_manage constant text := 'estimator.can_manage() and company_id = any ((select estimator.my_writable_company_ids()))';
  r_cost   constant text := 'estimator.can_see_cost() and company_id = any ((select estimator.my_company_ids()))';
  w_cost   constant text := 'estimator.can_see_cost() and estimator.can_manage() and company_id = any ((select estimator.my_writable_company_ids()))';
begin
  foreach t in array array['units', 'product_categories', 'bom_groups', 'brands', 'products',
                           'bom_templates', 'bom_template_items', 'pricelists', 'pricelist_assignments'] loop
    perform estimator._std_rls(t, r_member, w_manage, true);
    perform estimator._stamp_and_audit(t, t in ('brands', 'products', 'bom_templates', 'pricelists', 'pricelist_assignments'));
  end loop;
  foreach t in array array['prices', 'pricelist_prices', 'bom_template_item_costs'] loop
    perform estimator._std_rls(t, r_cost, w_cost, true);
    perform estimator._stamp_and_audit(t, t = 'prices');
  end loop;
end $$;

grant select, insert, update, delete on
  estimator.units, estimator.product_categories, estimator.bom_groups, estimator.brands, estimator.products,
  estimator.prices, estimator.bom_templates, estimator.bom_template_items, estimator.bom_template_item_costs,
  estimator.pricelists, estimator.pricelist_prices, estimator.pricelist_assignments
  to authenticated;
-- (company_id, created_*, updated_* are owned by the stamp trigger: a client value is overwritten or refused.)

-- ── Sell prices for role `user` (and everyone) ──────────────────────────────
-- sell = round(cost x (1 + default markup / 100), 2); pricelist price wins over
-- the matrix when the pricelist has that brand+product. SECURITY DEFINER with
-- its own gate, because the caller may not read the cost tables (precedent:
-- 360's customer_margin_pct() and company_benchmarks()). Returns no cost.
create or replace function estimator.sell_prices(p_company bigint, p_pricelist bigint default null)
returns table (brand_id bigint, product_id bigint, sell_rate numeric)
language sql stable security definer set search_path = estimator, pg_temp
as $$
  with mk as (select coalesce((select c.default_markup_pct from estimator.company_cost_settings c where c.company_id = p_company), 20) as pct),
  allowed as (select 1 where estimator.is_active_user() and p_company = any (estimator.my_company_ids())),
  base as (
    select p.brand_id, p.product_id, p.unit_cost
      from estimator.prices p where p.company_id = p_company
  ),
  ovr as (
    select pp.brand_id, pp.product_id, pp.unit_cost
      from estimator.pricelist_prices pp
     where pp.company_id = p_company and p_pricelist is not null and pp.pricelist_id = p_pricelist
  ),
  merged as (
    select o.brand_id, o.product_id, o.unit_cost from ovr o
    union all
    select b.brand_id, b.product_id, b.unit_cost from base b
     where not exists (select 1 from ovr o where o.brand_id = b.brand_id and o.product_id = b.product_id)
  )
  select m.brand_id, m.product_id, round(m.unit_cost * (1 + (select pct from mk) / 100), 2)
    from merged m where exists (select 1 from allowed);
$$;
revoke all on function estimator.sell_prices(bigint, bigint) from public, anon;
grant execute on function estimator.sell_prices(bigint, bigint) to authenticated;

-- ── Usage + safe delete ─────────────────────────────────────────────────────
-- quote_items/po_items arrive in later files; the functions look the tables up
-- by name at run time, so this file can be applied first.

create or replace function estimator.master_usage(p_kind text, p_id bigint)
returns jsonb
language plpgsql stable security invoker set search_path = estimator, pg_temp
as $$
declare v_quotes bigint := 0; v_templates bigint := 0; v_prices bigint := 0; v_other bigint := 0;
begin
  if p_kind = 'brand' then
    if to_regclass('estimator.quote_items') is not null then
      execute 'select count(distinct quote_id) from estimator.quote_items where brand_id = $1' into v_quotes using p_id;
    end if;
    select count(*) into v_templates from estimator.bom_template_items where brand_id = p_id;
    select count(*) into v_prices from estimator.prices where brand_id = p_id;
  elsif p_kind = 'product' then
    if to_regclass('estimator.quote_items') is not null then
      execute 'select count(distinct quote_id) from estimator.quote_items where product_id = $1' into v_quotes using p_id;
    end if;
    select count(*) into v_templates from estimator.bom_template_items where product_id = p_id;
    select count(*) into v_prices from estimator.prices where product_id = p_id;
  elsif p_kind = 'unit' then
    select count(*) into v_other from estimator.products where unit_id = p_id;
  elsif p_kind = 'category' then
    select count(*) into v_other from estimator.products where category_id = p_id;
  elsif p_kind = 'bom_group' then
    select count(*) into v_other from estimator.bom_templates where group_id = p_id;
  else
    raise exception 'Unknown kind.' using errcode = '22023';
  end if;
  return jsonb_build_object('quotes', v_quotes, 'templates', v_templates, 'prices', v_prices, 'other', v_other);
end $$;
revoke all on function estimator.master_usage(text, bigint) from public, anon;
grant execute on function estimator.master_usage(text, bigint) to authenticated;

-- Deletes an UNUSED brand/product together with its price rows. Used by a
-- quote or a template line -> 'PT409' (the API turns it into HTTP 409 and the
-- screen says "deactivate it instead"). Security invoker: the caller's RLS
-- decides, so a user (no write right) deletes nothing.
create or replace function estimator.delete_master(p_company bigint, p_kind text, p_id bigint)
returns void
language plpgsql volatile security invoker set search_path = estimator, pg_temp
as $$
declare u jsonb;
begin
  u := estimator.master_usage(p_kind, p_id);
  if (u->>'quotes')::bigint > 0 or (u->>'templates')::bigint > 0 or (u->>'other')::bigint > 0 then
    raise exception 'It is used in % quote(s), % template line(s) and % other record(s). Deactivate it instead of deleting it.',
      u->>'quotes', u->>'templates', u->>'other' using errcode = 'PT409';
  end if;
  if p_kind = 'brand' then
    delete from estimator.pricelist_prices where company_id = p_company and brand_id = p_id;
    delete from estimator.prices where company_id = p_company and brand_id = p_id;
    delete from estimator.brands where company_id = p_company and id = p_id;
  elsif p_kind = 'product' then
    delete from estimator.pricelist_prices where company_id = p_company and product_id = p_id;
    delete from estimator.prices where company_id = p_company and product_id = p_id;
    delete from estimator.products where company_id = p_company and id = p_id;
  elsif p_kind = 'unit' then delete from estimator.units where company_id = p_company and id = p_id;
  elsif p_kind = 'category' then delete from estimator.product_categories where company_id = p_company and id = p_id;
  elsif p_kind = 'bom_group' then delete from estimator.bom_groups where company_id = p_company and id = p_id;
  end if;
  if not found then
    raise exception 'That record no longer exists.' using errcode = 'PT404';
  end if;
end $$;
revoke all on function estimator.delete_master(bigint, text, bigint) from public, anon;
grant execute on function estimator.delete_master(bigint, text, bigint) to authenticated;

-- ── BOM template save (header + lines + cost side, one transaction) ─────────
-- Optimistic lock: p_expected must equal the header's updated_at (E4).
-- p_items: [{"product_id":1,"brand_id":2,"qty":"4","rate_override":null}, ...]
-- Security invoker: manager/admin only by RLS.
create or replace function estimator.save_bom_template(p_company bigint, p_id bigint, p_expected timestamptz, p_header jsonb, p_items jsonb)
returns jsonb
language plpgsql volatile security invoker set search_path = estimator, pg_temp
as $$
declare v_id bigint := p_id; v_row estimator.bom_templates%rowtype; i jsonb; n int := 0; v_item bigint;
begin
  if not estimator.can_manage() or p_company <> all (estimator.my_writable_company_ids()) then
    raise exception 'You do not have permission to change templates.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 500 then
    raise exception 'A template needs a list of at most 500 lines.' using errcode = '22023';
  end if;
  if v_id is null then
    insert into estimator.bom_templates (company_id, code, name, group_id, specs, tags, is_active)
    values (p_company, nullif(p_header->>'code', ''), p_header->>'name', nullif(p_header->>'group_id', '')::bigint,
            coalesce(p_header->>'specs', ''), coalesce(array(select jsonb_array_elements_text(coalesce(p_header->'tags', '[]'::jsonb))), '{}'),
            coalesce((p_header->>'is_active')::boolean, true))
    returning id into v_id;
  else
    select * into v_row from estimator.bom_templates where id = v_id and company_id = p_company for update;
    if not found then raise exception 'That template no longer exists.' using errcode = 'PT404'; end if;
    if p_expected is distinct from v_row.updated_at then
      raise exception 'Someone else changed this template. Reload it and apply your edit again.' using errcode = 'PT409';
    end if;
    update estimator.bom_templates set
      code = nullif(p_header->>'code', ''), name = p_header->>'name',
      group_id = nullif(p_header->>'group_id', '')::bigint, specs = coalesce(p_header->>'specs', ''),
      tags = coalesce(array(select jsonb_array_elements_text(coalesce(p_header->'tags', '[]'::jsonb))), '{}'),
      is_active = coalesce((p_header->>'is_active')::boolean, true)
     where id = v_id and company_id = p_company;
    delete from estimator.bom_template_items where template_id = v_id and company_id = p_company;
  end if;
  for i in select * from jsonb_array_elements(p_items) loop
    n := n + 1;
    insert into estimator.bom_template_items (company_id, template_id, line_no, product_id, brand_id, qty)
    values (p_company, v_id, n, (i->>'product_id')::bigint, (i->>'brand_id')::bigint, (i->>'qty')::numeric)
    returning id into v_item;
    if nullif(i->>'rate_override', '') is not null then
      insert into estimator.bom_template_item_costs (item_id, company_id, rate_override)
      values (v_item, p_company, (i->>'rate_override')::numeric);
    end if;
  end loop;
  return (select jsonb_build_object('id', t.id, 'updated_at', t.updated_at) from estimator.bom_templates t where t.id = v_id);
end $$;
revoke all on function estimator.save_bom_template(bigint, bigint, timestamptz, jsonb, jsonb) from public, anon;
grant execute on function estimator.save_bom_template(bigint, bigint, timestamptz, jsonb, jsonb) to authenticated;

notify pgrst, 'reload schema';
