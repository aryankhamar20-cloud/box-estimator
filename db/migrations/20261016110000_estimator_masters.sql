-- ============================================================================
-- Box Estimator, Phase 3, migration 2 of 7: masters.
-- units, product categories, BOM groups, brands, products, price matrix,
-- BOM templates (+ items, + cost side), pricelists (+ prices, + assignment),
-- sell_prices(), bulk price save, delete helpers.
-- ============================================================================
-- Needs 20261016100000 (helpers, _std_rls, _stamp_and_audit). One transaction;
-- safe to run twice.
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
-- can be deleted through delete_master(), which also clears the price rows of
-- that brand/product (fixes the prototype's prefix-delete bug, AUDIT D5).
-- ============================================================================

begin;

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
  is_active boolean not null default true,                               -- the prototype's `on`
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
  size text not null default '' check (length(size) <= 100),              -- e.g. 2.5 sqmm, 63A
  unit_id bigint,
  is_active boolean not null default true,                                -- the prototype's `on`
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
  qty numeric(12,3) not null check (qty >= 0 and qty < 1000000),         -- fractional allowed (cable metres)
  note text not null default '' check (length(note) <= 300),
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  unique (id, company_id),
  unique (template_id, line_no),
  foreign key (template_id, company_id) references estimator.bom_templates (id, company_id) on delete cascade,
  foreign key (product_id, company_id) references estimator.products (id, company_id),
  foreign key (brand_id, company_id) references estimator.brands (id, company_id)
);

-- Cost side of a template line (invisible to role user): the prototype's item.rate +
-- item.fixedRate + item.mr (item markup).
--   fixed_rate = true  : rate_override is a price somebody typed on purpose; a quote uses it instead of the matrix.
--   fixed_rate = false : rate_override is only a fallback when the matrix has no price for that brand x product.
create table if not exists estimator.bom_template_item_costs (
  item_id bigint primary key,
  company_id bigint not null references estimator.companies(id),
  rate_override numeric(14,2) check (rate_override is null or (rate_override >= 0 and rate_override < 1000000000)),
  fixed_rate boolean not null default false,
  markup_pct numeric(6,2) check (markup_pct is null or markup_pct between 0 and 1000),
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  check (rate_override is not null or markup_pct is not null),
  check (not fixed_rate or rate_override is not null),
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

-- Assignment (the prototype's pricelist.assignedTo): a pricelist may serve many
-- customers, a customer has at most one. The foreign key to customers is added
-- by 20261016120000 (the customers table comes there).
create table if not exists estimator.pricelist_assignments (
  company_id bigint not null references estimator.companies(id),
  pricelist_id bigint not null,
  customer_id bigint not null,
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  primary key (company_id, customer_id),
  foreign key (pricelist_id, company_id) references estimator.pricelists (id, company_id) on delete cascade
);
create index if not exists est_pricelist_assign_list_idx on estimator.pricelist_assignments (company_id, pricelist_id);

-- v_pricelists: the pricelists list with the number of prices in each. price_count is NULL for role user
-- (a count of cost prices is cost information, and the user cannot read the cost rows anyway). security_invoker:
-- the same RLS as the table; SELECT only. pricelists.* already contains created_at.
create or replace view estimator.v_pricelists with (security_invoker = on) as
select p.*,
       case when estimator.can_see_cost()
            then (select count(*) from estimator.pricelist_prices pp where pp.pricelist_id = p.id and pp.company_id = p.company_id)::integer
       end as price_count
  from estimator.pricelists p;

-- ── RLS, stamps, audit ──────────────────────────────────────────────────────
-- Read: every active member of the company. Write: manager/admin of an active company.
-- Cost-side tables: read AND write only for can_see_cost().

do $$
declare
  t text;
  r_member constant text := 'estimator.is_active_user() and company_id in (select unnest(estimator.my_company_ids()))';
  w_manage constant text := 'estimator.can_manage() and company_id in (select unnest(estimator.my_writable_company_ids()))';
  r_cost   constant text := 'estimator.can_see_cost() and company_id in (select unnest(estimator.my_company_ids()))';
  w_cost   constant text := 'estimator.can_see_cost() and estimator.can_manage() and company_id in (select unnest(estimator.my_writable_company_ids()))';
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

grant select on estimator.v_pricelists to authenticated;

-- ── Sell prices for role `user` (and everyone) ──────────────────────────────
-- sell = round(cost x (100 + default markup) / 100, 2); a pricelist price wins
-- over the matrix when the pricelist has that brand+product. SECURITY DEFINER
-- with its own gate, because the caller may not read the cost tables (precedent:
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
  select m.brand_id, m.product_id, round(m.unit_cost * (100 + (select pct from mk)) / 100, 2)
    from merged m where exists (select 1 from allowed);
$$;
revoke all on function estimator.sell_prices(bigint, bigint) from public, anon;
grant execute on function estimator.sell_prices(bigint, bigint) to authenticated;

-- ── Bulk price save (matrix or one pricelist) ───────────────────────────────
-- p_cells: [{"brand_id":1,"product_id":2,"unit_cost":"12.50"}, ... "unit_cost": null clears the cell]
-- One transaction, <= 1000 cells, no duplicate cell. Security definer with its own gate
-- (admin and manager of an active company, like the RLS of prices / pricelist_prices);
-- the old value of every changed matrix cell goes to the audit log through the row trigger.
create or replace function estimator.save_price_cells(p_company bigint, p_pricelist bigint, p_cells jsonb)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare c jsonb; v_b bigint; v_p bigint; v_cost numeric; v_saved int := 0; v_cleared int := 0; v_seen text[] := '{}'; v_key text;
begin
  if not estimator.can_see_cost() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'You do not have permission to change prices.' using errcode = 'PT403';
  end if;
  if jsonb_typeof(p_cells) <> 'array' or jsonb_array_length(p_cells) > 1000 then
    raise exception 'Send a list of at most 1000 price cells.' using errcode = 'PT400';
  end if;
  if p_pricelist is not null and not exists (select 1 from estimator.pricelists where id = p_pricelist and company_id = p_company) then
    raise exception 'That pricelist does not exist.' using errcode = 'PT404';
  end if;
  for c in select * from jsonb_array_elements(p_cells) loop
    v_b := estimator._req_num(c->'brand_id', 'Brand', 1, 9223372036854775807, 0)::bigint;
    v_p := estimator._req_num(c->'product_id', 'Product', 1, 9223372036854775807, 0)::bigint;
    v_key := v_b || ':' || v_p;
    if v_key = any (v_seen) then
      raise exception 'The same brand and product appear twice in the list.' using errcode = 'PT400';
    end if;
    v_seen := v_seen || v_key;
    if not exists (select 1 from estimator.brands where id = v_b and company_id = p_company)
       or not exists (select 1 from estimator.products where id = v_p and company_id = p_company) then
      raise exception 'A brand or product in the list does not exist.' using errcode = 'PT409';
    end if;
    if c->'unit_cost' is null or jsonb_typeof(c->'unit_cost') = 'null' then
      if p_pricelist is null then
        delete from estimator.prices where company_id = p_company and brand_id = v_b and product_id = v_p;
      else
        delete from estimator.pricelist_prices where company_id = p_company and pricelist_id = p_pricelist and brand_id = v_b and product_id = v_p;
      end if;
      if found then v_cleared := v_cleared + 1; end if;
    else
      v_cost := estimator._req_num(c->'unit_cost', 'Cost price', 0, 999999999.99, 2);
      if p_pricelist is null then
        insert into estimator.prices (company_id, brand_id, product_id, unit_cost) values (p_company, v_b, v_p, v_cost)
        on conflict (company_id, brand_id, product_id) do update set unit_cost = excluded.unit_cost
          where estimator.prices.unit_cost is distinct from excluded.unit_cost;
      else
        insert into estimator.pricelist_prices (company_id, pricelist_id, brand_id, product_id, unit_cost)
        values (p_company, p_pricelist, v_b, v_p, v_cost)
        on conflict (pricelist_id, brand_id, product_id) do update set unit_cost = excluded.unit_cost
          where estimator.pricelist_prices.unit_cost is distinct from excluded.unit_cost;
      end if;
      v_saved := v_saved + 1;
    end if;
  end loop;
  return jsonb_build_object('saved', v_saved, 'cleared', v_cleared);
end $$;
revoke all on function estimator.save_price_cells(bigint, bigint, jsonb) from public, anon;
grant execute on function estimator.save_price_cells(bigint, bigint, jsonb) to authenticated;

-- Replace the customers of a pricelist (a customer moves off any other list). Security invoker.
create or replace function estimator.set_pricelist_customers(p_company bigint, p_pricelist bigint, p_customer_ids bigint[])
returns jsonb
language plpgsql volatile security invoker set search_path = estimator, pg_temp
as $$
declare v_ids bigint[] := coalesce(p_customer_ids, '{}'::bigint[]);
begin
  if not estimator.can_manage() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'You do not have permission to change pricelists.' using errcode = 'PT403';
  end if;
  if cardinality(v_ids) > 5000 then
    raise exception 'Too many customers in one call.' using errcode = 'PT400';
  end if;
  if not exists (select 1 from estimator.pricelists where id = p_pricelist and company_id = p_company) then
    raise exception 'That pricelist does not exist.' using errcode = 'PT404';
  end if;
  if exists (select 1 from unnest(v_ids) x where not exists (select 1 from estimator.customers c where c.id = x and c.company_id = p_company)) then
    raise exception 'One of those customers does not exist.' using errcode = 'PT400';
  end if;
  delete from estimator.pricelist_assignments
   where company_id = p_company and pricelist_id = p_pricelist and customer_id <> all (v_ids);
  insert into estimator.pricelist_assignments (company_id, pricelist_id, customer_id)
  select p_company, p_pricelist, x from unnest(v_ids) x
  on conflict (company_id, customer_id) do update set pricelist_id = excluded.pricelist_id
    where estimator.pricelist_assignments.pricelist_id is distinct from excluded.pricelist_id;
  return jsonb_build_object('customer_ids', coalesce((select jsonb_agg(a.customer_id order by a.customer_id)
                              from estimator.pricelist_assignments a where a.company_id = p_company and a.pricelist_id = p_pricelist), '[]'::jsonb));
end $$;
revoke all on function estimator.set_pricelist_customers(bigint, bigint, bigint[]) from public, anon;
grant execute on function estimator.set_pricelist_customers(bigint, bigint, bigint[]) to authenticated;

-- ── Usage + safe delete ─────────────────────────────────────────────────────
-- quote_items / po_items arrive in later files; plpgsql resolves the tables when
-- the function runs, so this file can be applied first.

create or replace function estimator.master_usage(p_kind text, p_id bigint)
returns jsonb
language plpgsql stable security invoker set search_path = estimator, pg_temp
as $$
declare v_quotes bigint := 0; v_templates bigint := 0; v_prices bigint := 0; v_other bigint := 0;
begin
  if p_kind = 'brand' then
    select count(distinct quote_id) into v_quotes from estimator.quote_items where brand_id = p_id;
    select count(*) into v_templates from estimator.bom_template_items where brand_id = p_id;
    select count(*) into v_prices from estimator.prices where brand_id = p_id;
    select count(*) into v_other from estimator.po_items where brand_id = p_id;
    v_other := v_other + (select count(*) from estimator.pricelists where brand_id = p_id);
  elsif p_kind = 'product' then
    select count(distinct quote_id) into v_quotes from estimator.quote_items where product_id = p_id;
    select count(*) into v_templates from estimator.bom_template_items where product_id = p_id;
    select count(*) into v_prices from estimator.prices where product_id = p_id;
    select count(*) into v_other from estimator.po_items where product_id = p_id;
  elsif p_kind = 'unit' then
    select count(*) into v_other from estimator.products where unit_id = p_id;
  elsif p_kind = 'category' then
    select count(*) into v_other from estimator.products where category_id = p_id;
    v_other := v_other + (select count(*) from estimator.pricelists where category_id = p_id);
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
-- quote, a template line or anything else -> 'PT409' (the API turns it into HTTP
-- 409 and the screen says "deactivate it instead"). Security invoker: the
-- caller's RLS decides, so a user (no write right) deletes nothing.
create or replace function estimator.delete_master(p_company bigint, p_kind text, p_id bigint)
returns void
language plpgsql volatile security invoker set search_path = estimator, pg_temp
as $$
declare u jsonb;
begin
  if not estimator.can_manage() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'You do not have permission to delete this.' using errcode = 'PT403';
  end if;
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
-- Optimistic lock: p_expected must equal the header's updated_at (E4); NULL on create.
-- p_items: [{"product_id":1,"brand_id":2,"qty":"4","note":"","rate_override":null,"fixed_rate":false,"markup_pct":null}, ...]
-- Security definer with its own gate (the cost rows are written for admin/manager only,
-- and both roles are exactly the ones that may write templates).
create or replace function estimator.save_bom_template(p_company bigint, p_id bigint, p_expected timestamptz, p_header jsonb, p_items jsonb)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare
  v_id bigint := p_id; v_row estimator.bom_templates%rowtype; i jsonb; n int := 0; v_item bigint;
  v_name text; v_tags text[]; v_group bigint; v_rate numeric; v_mk numeric; v_fixed boolean;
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
  if v_id is null then
    insert into estimator.bom_templates (company_id, code, name, group_id, specs, tags, is_active)
    values (p_company, nullif(p_header->>'code', ''), v_name, v_group,
            estimator._req_text(p_header->'specs', 'Specs', 300), v_tags, coalesce((p_header->>'is_active')::boolean, true))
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
      is_active = coalesce((p_header->>'is_active')::boolean, true)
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

revoke all on all tables    in schema estimator from public, anon;
revoke all on all sequences in schema estimator from public, anon;

notify pgrst, 'reload schema';

commit;
