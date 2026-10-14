-- ============================================================================
-- DRAFT -- Box Estimator, Phase 3, migration 4 of 7: quotes.   NOT APPLIED.
-- quotes, quote_boms, quote_items, the cost side (quote_costs, quote_bom_costs,
-- quote_item_costs), quote_notes, quote_drafts, the pricing engine
-- (_compute_quote_full / compute_quote), save_quote, get_quote,
-- set_quote_status.
-- ============================================================================
-- Decisions (docs/phase3/DESIGN.md):
--   E5  All quote money is computed HERE, in SQL, from the stored cost prices.
--       The browser's js/totals.js only previews; the server result wins and
--       is returned to the screen. Reason: role `user` may not read cost, so
--       PHP (which acts with the user's token) cannot compute the sell price
--       itself, and a second copy of the rules in PHP would be one more thing
--       to drift. Rules mirror js/totals.js (Wave 2, A-Money):
--         unit_sell = round(unit_cost x (1 + markup/100), 2)
--         line      = round(unit_sell x qty, 2)
--         box price = sum of its lines;  BOM amount = box price x BOM qty
--         subtotal  = sum of BOM amounts
--         discount  = percent or amount, on subtotal (or subtotal+freight+other),
--                     never more than its base
--         taxable   = max(0, subtotal + freight + other - discount)
--         gst       = round(taxable x gst_rate/100, 2), ONCE, if enabled
--         grand     = taxable + gst;  payable = round(grand, 0);  round_off = payable - grand
--       PostgreSQL round() on numeric is half-away-from-zero, like js round2.
--   E11 quotes and everything under them are written ONLY by save_quote() /
--       set_quote_status(): no INSERT/UPDATE/DELETE grant exists on those
--       tables for any API role. A tampered request cannot post a total that
--       the rules did not produce (CHECK constraints below also pin the
--       arithmetic: taxable, grand, payable, round_off, line amounts).
--   E4  Optimistic locking: save_quote/set_quote_status take the updated_at
--       the client last saw; a different value -> SQLSTATE PT409.
--   E6  The quote number is allocated inside save_quote (first save), in the
--       same transaction as the insert: no gaps, never reused, void keeps it.
--   E7  Cost lives in quote_costs / quote_bom_costs / quote_item_costs, whose
--       RLS says can_see_cost(). get_quote() adds a "cost" part only for them.
--
-- SQLSTATEs PT400/PT403/PT404/PT409 make PostgREST answer with that HTTP status;
-- the PHP layer shows the message text to the user (plain English).
-- Rates are FROZEN at save (AUDIT M4): an untouched line keeps its stored cost
-- and markup when the quote is saved again; a manager re-prices on purpose with
-- p_reprice = true (or by changing the pricelist).
-- ============================================================================

-- ── Tables ──────────────────────────────────────────────────────────────────

create table if not exists estimator.quotes (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  qno text not null check (length(qno) between 3 and 40),
  revision integer not null default 1 check (revision >= 1),
  status text not null default 'draft' check (status in ('draft', 'sent', 'won', 'lost', 'invoiced', 'void')),
  title text not null default '' check (length(title) <= 200 and title !~ '[<>"]'),
  customer_id bigint,
  customer_name text not null default '' check (length(customer_name) <= 200 and customer_name !~ '[<>"]'),
  customer_snapshot jsonb not null default '{}'::jsonb,                    -- name, firm, gstin, pan, address, city, state, pin, phone, email at the time of saving
  project text not null default '' check (length(project) <= 200 and project !~ '[<>"]'),
  site    text not null default '' check (length(site) <= 200 and site !~ '[<>"]'),
  quote_date date not null default ((now() at time zone 'Asia/Kolkata')::date),
  terms    text not null default '' check (length(terms) <= 600),
  delivery text not null default '' check (length(delivery) <= 200),
  validity text not null default '' check (length(validity) <= 60),
  note     text not null default '' check (length(note) <= 600),
  pricelist_id bigint,
  -- inputs
  freight       numeric(14,2) not null default 0 check (freight >= 0),
  other_charges numeric(14,2) not null default 0 check (other_charges >= 0),
  discount_type  text not null default 'percent' check (discount_type in ('percent', 'amount')),
  discount_value numeric(14,2) not null default 0 check (discount_value >= 0),
  discount_base  text not null default 'subtotal' check (discount_base in ('subtotal', 'gross')),
  gst_enabled boolean not null default true,
  gst_rate    numeric(5,2) not null default 18 check (gst_rate between 0 and 100),   -- frozen from company_settings at first save
  -- totals snapshot (what the customer saw; the invoice copies it)
  subtotal        numeric(14,2) not null default 0 check (subtotal >= 0),
  discount_amount numeric(14,2) not null default 0 check (discount_amount >= 0),
  taxable         numeric(14,2) not null default 0 check (taxable >= 0),
  gst_amount      numeric(14,2) not null default 0 check (gst_amount >= 0),
  grand_total     numeric(14,2) not null default 0 check (grand_total >= 0),
  round_off       numeric(14,2) not null default 0,
  payable         numeric(14,2) not null default 0 check (payable >= 0),
  totals_version  smallint not null default 1,
  -- life cycle
  sent_at timestamptz, won_at timestamptz, lost_at timestamptz,
  lost_reason text check (lost_reason is null or length(lost_reason) <= 300),
  void_at timestamptz, void_reason text check (void_reason is null or length(void_reason) <= 300),
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  unique (company_id, qno),
  unique (id, company_id),
  foreign key (customer_id, company_id) references estimator.customers (id, company_id),
  foreign key (pricelist_id, company_id) references estimator.pricelists (id, company_id),
  -- the arithmetic is pinned in the table itself
  check (discount_type = 'amount' or discount_value <= 100),
  check (taxable = greatest(0, subtotal + freight + other_charges - discount_amount)),
  check (grand_total = taxable + gst_amount),
  check (payable = round(grand_total, 0) and round_off = payable - grand_total),
  check ((status = 'void') = (void_at is not null)),
  check (void_at is null or void_reason is not null)
);
create index if not exists est_quotes_company_date_idx on estimator.quotes (company_id, quote_date desc, id desc);
create index if not exists est_quotes_company_status_idx on estimator.quotes (company_id, status);
create index if not exists est_quotes_customer_idx on estimator.quotes (company_id, customer_id);

create table if not exists estimator.quote_boms (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  quote_id bigint not null,
  line_no smallint not null check (line_no between 1 and 100),
  name text not null default '' check (length(name) <= 160 and name !~ '[<>"]'),
  template_id bigint,
  template_name text not null default '' check (length(template_name) <= 160),
  qty integer not null default 1 check (qty between 1 and 10000),         -- number of boxes
  specs text not null default '' check (length(specs) <= 300),
  unit_sell numeric(14,2) not null default 0 check (unit_sell >= 0),      -- price of ONE box
  amount    numeric(14,2) not null default 0 check (amount = unit_sell * qty),
  unique (id, company_id),
  unique (quote_id, line_no),
  foreign key (quote_id, company_id) references estimator.quotes (id, company_id) on delete cascade,
  foreign key (template_id, company_id) references estimator.bom_templates (id, company_id) on delete set null (template_id)
);

create table if not exists estimator.quote_items (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  quote_id bigint not null,
  quote_bom_id bigint not null,
  line_no smallint not null check (line_no between 1 and 500),
  product_id bigint not null,
  brand_id bigint not null,
  product_name text not null check (length(product_name) <= 160),         -- snapshots: a later rename never changes a saved quote
  brand_name   text not null check (length(brand_name) <= 120),
  spec text not null default '' check (length(spec) <= 300),
  size text not null default '' check (length(size) <= 100),
  unit text not null default '' check (length(unit) <= 20),
  qty numeric(12,3) not null check (qty >= 0 and qty < 1000000),
  unit_sell numeric(14,2) not null check (unit_sell >= 0),
  amount    numeric(14,2) not null check (amount = round(unit_sell * qty, 2)),
  price_missing boolean not null default false,                           -- no price existed when saved (shows a warning, not the cost)
  note text not null default '' check (length(note) <= 300 and note !~ '[<>"]'),
  unique (id, company_id),
  unique (quote_bom_id, line_no),
  foreign key (quote_bom_id, company_id) references estimator.quote_boms (id, company_id) on delete cascade,
  foreign key (quote_id, company_id) references estimator.quotes (id, company_id) on delete cascade,
  foreign key (product_id, company_id) references estimator.products (id, company_id),
  foreign key (brand_id, company_id) references estimator.brands (id, company_id)
);
create index if not exists est_quote_items_quote_idx on estimator.quote_items (company_id, quote_id);
create index if not exists est_quote_items_product_idx on estimator.quote_items (company_id, product_id);
create index if not exists est_quote_items_brand_idx on estimator.quote_items (company_id, brand_id);

-- Cost side (E7): only admin/manager can read these rows.
create table if not exists estimator.quote_costs (
  quote_id bigint primary key,
  company_id bigint not null references estimator.companies(id),
  cost_total numeric(14,2) not null default 0 check (cost_total >= 0),
  default_markup_pct numeric(6,2) not null check (default_markup_pct between 0 and 1000),
  foreign key (quote_id, company_id) references estimator.quotes (id, company_id) on delete cascade
);
create table if not exists estimator.quote_bom_costs (
  quote_bom_id bigint primary key,
  company_id bigint not null references estimator.companies(id),
  markup_pct numeric(6,2) check (markup_pct is null or markup_pct between 0 and 1000),    -- explicit override; null = inherit
  markup_applied numeric(6,2) not null check (markup_applied between 0 and 1000),
  unit_cost numeric(14,2) not null check (unit_cost >= 0),                -- cost of ONE box
  cost numeric(14,2) not null check (cost >= 0),
  foreign key (quote_bom_id, company_id) references estimator.quote_boms (id, company_id) on delete cascade
);
create table if not exists estimator.quote_item_costs (
  quote_item_id bigint primary key,
  company_id bigint not null references estimator.companies(id),
  unit_cost numeric(14,2) not null check (unit_cost >= 0),                -- the frozen rate
  markup_pct numeric(6,2) check (markup_pct is null or markup_pct between 0 and 1000),
  markup_applied numeric(6,2) not null check (markup_applied between 0 and 1000),
  cost numeric(14,2) not null check (cost >= 0),
  rate_source text not null check (rate_source in ('matrix', 'pricelist', 'manual', 'missing')),
  foreign key (quote_item_id, company_id) references estimator.quote_items (id, company_id) on delete cascade
);

create table if not exists estimator.quote_notes (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  quote_id bigint not null,
  note text not null check (length(btrim(note)) between 1 and 2000),
  author_name text not null default '' check (length(author_name) <= 120),    -- name at the time (the prototype showed the company name)
  void_at timestamptz,
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  foreign key (quote_id, company_id) references estimator.quotes (id, company_id)
);
create index if not exists est_quote_notes_quote_idx on estimator.quote_notes (company_id, quote_id, created_at desc) where void_at is null;

-- Wizard auto-save (replaces localStorage ms_c<id>_draft). One row per user per
-- company per "new" or "editing quote N". Private to its owner.
create table if not exists estimator.quote_drafts (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  draft_key text not null check (draft_key ~ '^(new|q[0-9]{1,18})$'),
  payload jsonb not null check (pg_column_size(payload) <= 1048576),
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  unique (company_id, user_id, draft_key)
);

-- ── RLS, stamps, audit, grants ──────────────────────────────────────────────

do $$
declare
  t text;
  r_member constant text := 'estimator.is_active_user() and company_id = any ((select estimator.my_company_ids()))';
  r_cost   constant text := 'estimator.can_see_cost() and company_id = any ((select estimator.my_company_ids()))';
begin
  -- read-only for every API role: all writes go through the functions below
  foreach t in array array['quotes', 'quote_boms', 'quote_items'] loop
    perform estimator._std_rls(t, r_member, null);
  end loop;
  foreach t in array array['quote_costs', 'quote_bom_costs', 'quote_item_costs'] loop
    perform estimator._std_rls(t, r_cost, null);
  end loop;
  perform estimator._std_rls('quote_notes', r_member,
    'estimator.is_active_user() and company_id = any ((select estimator.my_writable_company_ids()))', false);
  perform estimator._std_rls('quote_drafts',
    r_member || ' and user_id = auth.uid()',
    'estimator.is_active_user() and user_id = auth.uid() and company_id = any ((select estimator.my_writable_company_ids()))', true);
end $$;
-- notes: a note is never edited; it can be voided by a manager or by its writer
drop policy if exists quote_notes_update on estimator.quote_notes;
create policy quote_notes_update on estimator.quote_notes for update to authenticated
  using (company_id = any ((select estimator.my_writable_company_ids())) and (estimator.can_manage() or created_by = auth.uid()))
  with check (company_id = any ((select estimator.my_writable_company_ids())) and (estimator.can_manage() or created_by = auth.uid()));

select estimator._stamp_and_audit('quotes', true);
select estimator._stamp_and_audit('quote_notes', true);
select estimator._stamp_and_audit('quote_drafts', false);

grant select on estimator.quotes, estimator.quote_boms, estimator.quote_items,
                estimator.quote_costs, estimator.quote_bom_costs, estimator.quote_item_costs to authenticated;
grant select, insert on estimator.quote_notes to authenticated;
grant update (void_at) on estimator.quote_notes to authenticated;
grant select, insert, update, delete on estimator.quote_drafts to authenticated;

-- ── Number parsing helper (internal) ────────────────────────────────────────
create or replace function estimator._req_num(p_val jsonb, p_label text, p_min numeric, p_max numeric, p_scale integer, p_default numeric default null)
returns numeric
language plpgsql immutable set search_path = estimator, pg_temp
as $$
declare v numeric;
begin
  if p_val is null or jsonb_typeof(p_val) = 'null' then
    if p_default is null then
      raise exception '% is required.', p_label using errcode = 'PT400';
    end if;
    return p_default;
  end if;
  if jsonb_typeof(p_val) not in ('number', 'string') then
    raise exception '% must be a number.', p_label using errcode = 'PT400';
  end if;
  begin
    v := (p_val #>> '{}')::numeric;
  exception when others then
    raise exception '% must be a number.', p_label using errcode = 'PT400';
  end;
  if v::text = 'NaN' then
    raise exception '% must be a number.', p_label using errcode = 'PT400';
  end if;
  if v <> round(v, p_scale) then
    raise exception '% can have at most % decimal places.', p_label, p_scale using errcode = 'PT400';
  end if;
  if v < p_min or v > p_max then
    raise exception '% must be between % and %.', p_label, p_min, p_max using errcode = 'PT400';
  end if;
  return v;
end $$;
revoke all on function estimator._req_num(jsonb, text, numeric, numeric, integer, numeric) from public, anon, authenticated;

-- ── The pricing engine ──────────────────────────────────────────────────────
-- p_input (see docs/phase3/API_CONTRACT.md "quotes"):
-- { title, customer_id|null, customer_name, project, site, quote_date, terms, delivery,
--   validity, note, pricelist_id, freight, other_charges, discount_type, discount_value,
--   discount_base, gst_enabled, default_markup_pct (cost roles),
--   boms:[{id?, name, template_id, qty, specs, markup_pct?, items:[
--          {id?, product_id, brand_id, qty, note, markup_pct?, unit_cost_override?}]}] }
-- Returns the full priced structure INCLUDING the cost side (key "cost" on
-- header / boms / items). Internal: never granted. compute_quote() strips it.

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
  v_defmk    numeric;
  v_freight  numeric; v_other numeric; v_dtype text; v_dval numeric; v_dbase text;
  v_gst_on   boolean; v_gst_rate numeric;
  v_boms     jsonb := '[]'::jsonb;
  v_warn     jsonb := '[]'::jsonb;
  v_subtotal numeric := 0; v_cost_total numeric := 0;
  v_base numeric; v_discount numeric; v_taxable numeric; v_gst numeric; v_grand numeric; v_payable numeric;
  rb record; ri record;
  v_ob estimator.quote_boms%rowtype; v_obc estimator.quote_bom_costs%rowtype;
  v_oi estimator.quote_items%rowtype; v_oic estimator.quote_item_costs%rowtype;
  v_bom_mk numeric; v_bom_qty integer; v_bom_unit_sell numeric; v_bom_unit_cost numeric; v_items jsonb;
  v_tmpl_name text; v_tmpl_id bigint;
  v_pid bigint; v_bid bigint; v_pname text; v_bname text; v_spec text; v_size text; v_unit text; v_pact boolean; v_bact boolean;
  v_qty numeric; v_unit_cost numeric; v_src text; v_item_mk numeric; v_applied numeric;
  v_unit_sell numeric; v_amount numeric; v_icost numeric; v_found boolean;
  v_cap numeric; v_pct numeric;
  v_total_boms int;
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
    v_reprice := true;      -- a different pricelist means different rates (manual overrides still win)
  end if;

  -- quote-level default markup
  if v_is_cost and p_input ? 'default_markup_pct' and jsonb_typeof(p_input->'default_markup_pct') <> 'null' then
    v_defmk := estimator._req_num(p_input->'default_markup_pct', 'Default markup', 0, 1000, 2);
  elsif not v_is_cost and p_input ? 'default_markup_pct' and jsonb_typeof(p_input->'default_markup_pct') <> 'null' then
    raise exception 'You cannot set markup.' using errcode = 'PT403';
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
  v_gst_on := coalesce((p_input->>'gst_enabled')::boolean, v_set.gst_default_on, true);
  if p_quote_id is not null and not v_reprice then
    v_gst_rate := v_q.gst_rate;           -- frozen at first save
  else
    v_gst_rate := coalesce(v_set.gst_rate, 18);
  end if;

  -- BOMs and lines
  v_total_boms := jsonb_array_length(p_input->'boms');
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
      v_oi := null; v_oic := null; v_found := false;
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

      -- explicit item markup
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
      else
        v_item_mk := null;
      end if;

      -- cost: manual > frozen (unless re-pricing) > pricelist > matrix > missing
      v_unit_cost := null; v_src := null;
      if v_is_cost and ri.j ? 'unit_cost_override' and jsonb_typeof(ri.j->'unit_cost_override') <> 'null' then
        v_unit_cost := estimator._req_num(ri.j->'unit_cost_override', 'Cost price', 0, 999999999.99, 2);
        v_src := 'manual';
      elsif v_found and not v_reprice then
        v_unit_cost := v_oic.unit_cost; v_src := v_oic.rate_source;
      else
        if v_pl is not null then
          select pp.unit_cost into v_unit_cost from estimator.pricelist_prices pp
           where pp.pricelist_id = v_pl and pp.company_id = p_company and pp.brand_id = v_bid and pp.product_id = v_pid;
          if found then v_src := 'pricelist'; end if;
        end if;
        if v_unit_cost is null then
          select pr.unit_cost into v_unit_cost from estimator.prices pr
           where pr.company_id = p_company and pr.brand_id = v_bid and pr.product_id = v_pid;
          if found then v_src := 'matrix'; end if;
        end if;
        if v_unit_cost is null then
          v_unit_cost := 0; v_src := 'missing';
        end if;
      end if;
      if v_src = 'missing' or v_unit_cost = 0 then
        v_warn := v_warn || jsonb_build_array(jsonb_build_object(
          'bom', rb.n, 'line', ri.n, 'code', case when v_src = 'missing' then 'no_price' else 'zero_price' end,
          'text', format('No price for %s x %s: this line is %s.', v_bname, v_pname, case when v_src = 'missing' then 'priced at 0' else 'free' end)));
      end if;

      v_applied := coalesce(v_item_mk, v_bom_mk, v_defmk);
      v_unit_sell := round(v_unit_cost * (1 + v_applied / 100), 2);
      v_amount := round(v_unit_sell * v_qty, 2);
      v_icost := round(v_unit_cost * v_qty, 2);
      v_bom_unit_sell := v_bom_unit_sell + v_amount;
      v_bom_unit_cost := v_bom_unit_cost + v_icost;

      v_items := v_items || jsonb_build_array(jsonb_build_object(
        'id', case when v_found then v_oi.id else null end, 'line_no', ri.n,
        'product_id', v_pid, 'brand_id', v_bid, 'product_name', v_pname, 'brand_name', v_bname,
        'spec', v_spec, 'size', v_size, 'unit', v_unit, 'qty', v_qty,
        'unit_sell', v_unit_sell, 'amount', v_amount,
        'price_missing', (v_src = 'missing'),
        'note', left(coalesce(ri.j->>'note', ''), 300),
        'cost', jsonb_build_object('unit_cost', v_unit_cost, 'markup_pct', v_item_mk, 'markup_applied', v_applied,
                                    'cost', v_icost, 'rate_source', v_src)));
    end loop;

    v_subtotal := v_subtotal + v_bom_unit_sell * v_bom_qty;
    v_cost_total := v_cost_total + v_bom_unit_cost * v_bom_qty;
    v_boms := v_boms || jsonb_build_array(jsonb_build_object(
      'id', case when v_ob.id is not null then v_ob.id else null end, 'line_no', rb.n,
      'name', left(coalesce(nullif(btrim(rb.j->>'name'), ''), nullif(v_tmpl_name, ''), 'BOM'), 160),
      'template_id', v_tmpl_id, 'template_name', coalesce(v_tmpl_name, ''),
      'qty', v_bom_qty, 'specs', left(coalesce(rb.j->>'specs', ''), 300),
      'unit_sell', v_bom_unit_sell, 'amount', v_bom_unit_sell * v_bom_qty,
      'items', v_items,
      'cost', jsonb_build_object('markup_pct', v_bom_mk, 'markup_applied', coalesce(v_bom_mk, v_defmk),
                                  'unit_cost', v_bom_unit_cost, 'cost', v_bom_unit_cost * v_bom_qty)));
  end loop;

  -- discount (user cap, E-Q7)
  v_base := case when v_dbase = 'gross' then v_subtotal + v_freight + v_other else v_subtotal end;
  if v_dtype = 'percent' then v_discount := round(v_base * v_dval / 100, 2); else v_discount := round(v_dval, 2); end if;
  v_discount := least(v_discount, v_base);
  if not v_is_cost then
    v_cap := coalesce(v_set.max_discount_pct_user, 0);
    v_pct := case when v_dtype = 'percent' then v_dval when v_base > 0 then v_discount / v_base * 100 when v_dval > 0 then 101 else 0 end;
    if v_pct > v_cap then
      raise exception 'You can give a discount of at most % percent. Ask a manager for more.', v_cap using errcode = 'PT403';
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
      'cost', jsonb_build_object('cost_total', v_cost_total, 'default_markup_pct', v_defmk)),
    'boms', v_boms,
    'warnings', v_warn);
end $$;
revoke all on function estimator._compute_quote_full(bigint, bigint, jsonb, boolean) from public, anon, authenticated, service_role;

-- Public preview: same numbers, cost side removed unless the caller may see it.
create or replace function estimator.compute_quote(p_company bigint, p_quote_id bigint, p_input jsonb, p_reprice boolean default false)
returns jsonb
language plpgsql stable security definer set search_path = estimator, pg_temp
as $$
declare v jsonb; v_boms jsonb; b jsonb; i jsonb; v_b2 jsonb := '[]'::jsonb; v_i2 jsonb;
begin
  v := estimator._compute_quote_full(p_company, p_quote_id, p_input, p_reprice);
  if estimator.can_see_cost() then
    return v;
  end if;
  v := jsonb_set(v, '{header}', (v->'header') - 'cost');
  for b in select * from jsonb_array_elements(v->'boms') loop
    v_i2 := '[]'::jsonb;
    for i in select * from jsonb_array_elements(b->'items') loop
      v_i2 := v_i2 || jsonb_build_array(i - 'cost');
    end loop;
    v_b2 := v_b2 || jsonb_build_array(jsonb_set(b - 'cost', '{items}', v_i2));
  end loop;
  return jsonb_set(v, '{boms}', v_b2);
end $$;
revoke all on function estimator.compute_quote(bigint, bigint, jsonb, boolean) from public, anon;
grant execute on function estimator.compute_quote(bigint, bigint, jsonb, boolean) to authenticated;

-- ── get_quote: one quote, role-aware ────────────────────────────────────────
-- Security INVOKER: the cost part comes from tables whose RLS already hides
-- them from role user, so a user's answer simply has no "cost" keys.

create or replace function estimator.get_quote(p_company bigint, p_id bigint)
returns jsonb
language sql stable security invoker set search_path = estimator, pg_temp
as $$
  select jsonb_build_object(
      'id', q.id, 'qno', q.qno, 'revision', q.revision, 'status', q.status, 'title', q.title,
      'customer_id', q.customer_id, 'customer_name', q.customer_name, 'customer_snapshot', q.customer_snapshot,
      'project', q.project, 'site', q.site, 'quote_date', q.quote_date,
      'terms', q.terms, 'delivery', q.delivery, 'validity', q.validity, 'note', q.note,
      'pricelist_id', q.pricelist_id, 'freight', q.freight, 'other_charges', q.other_charges,
      'discount_type', q.discount_type, 'discount_value', q.discount_value, 'discount_base', q.discount_base,
      'discount_amount', q.discount_amount, 'gst_enabled', q.gst_enabled, 'gst_rate', q.gst_rate,
      'subtotal', q.subtotal, 'taxable', q.taxable, 'gst_amount', q.gst_amount, 'grand_total', q.grand_total,
      'round_off', q.round_off, 'payable', q.payable, 'totals_version', q.totals_version,
      'sent_at', q.sent_at, 'won_at', q.won_at, 'lost_at', q.lost_at, 'lost_reason', q.lost_reason,
      'void_at', q.void_at, 'void_reason', q.void_reason,
      'created_at', q.created_at, 'created_by', q.created_by, 'updated_at', q.updated_at, 'updated_by', q.updated_by,
      'boms', coalesce((
        select jsonb_agg(
                 jsonb_build_object('id', b.id, 'line_no', b.line_no, 'name', b.name, 'template_id', b.template_id,
                   'template_name', b.template_name, 'qty', b.qty, 'specs', b.specs, 'unit_sell', b.unit_sell, 'amount', b.amount,
                   'items', coalesce((
                     select jsonb_agg(
                              jsonb_build_object('id', i.id, 'line_no', i.line_no, 'product_id', i.product_id, 'brand_id', i.brand_id,
                                'product_name', i.product_name, 'brand_name', i.brand_name, 'spec', i.spec, 'size', i.size, 'unit', i.unit,
                                'qty', i.qty, 'unit_sell', i.unit_sell, 'amount', i.amount, 'price_missing', i.price_missing, 'note', i.note)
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

-- ── save_quote: create (p_quote_id null) or replace the content of a quote ──
-- Editable while draft or sent. A user edits only quotes they created.
-- Everything in ONE transaction: number, header, BOMs, lines, cost rows.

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
  v_id bigint; v_qno text; v_n integer;
  v_cust estimator.customers%rowtype; v_cust_id bigint; v_cust_name text; v_snap jsonb;
  v_date date;
  b jsonb; i jsonb; v_bom_id bigint; v_item_id bigint;
  v_old_payable numeric;
begin
  if not estimator.is_active_user() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'You cannot change quotes of this company.' using errcode = 'PT403';
  end if;

  select * into v_set from estimator.company_settings where company_id = p_company;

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
    if v_q.status not in ('draft', 'sent') then
      raise exception 'A % quote cannot be edited. A manager can reopen it first.', v_q.status using errcode = 'PT409';
    end if;
    v_old_payable := v_q.payable;
  end if;

  v_calc := estimator._compute_quote_full(p_company, p_quote_id, p_input, p_reprice);
  v_h := v_calc->'header';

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
    v_cust_name := left(btrim(coalesce(p_input->>'customer_name', '')), 200);
    if v_cust_name ~ '[<>"]' then raise exception 'Customer name cannot contain < > or ".' using errcode = 'PT400'; end if;
    v_snap := jsonb_build_object('name', v_cust_name);
  end if;

  v_date := coalesce(nullif(p_input->>'quote_date', '')::date, (now() at time zone 'Asia/Kolkata')::date);
  if v_date < date '2020-01-01' or v_date > (now() at time zone 'Asia/Kolkata')::date + 366 then
    raise exception 'The quote date looks wrong.' using errcode = 'PT400';
  end if;

  if p_quote_id is null then
    v_n := estimator.next_number(p_company, 'quote', '');
    v_qno := estimator.format_doc_no('quote', v_set.quote_prefix, '', v_n);
    insert into estimator.quotes (company_id, qno, status, title, customer_id, customer_name, customer_snapshot, project, site, quote_date,
        terms, delivery, validity, note, pricelist_id, freight, other_charges, discount_type, discount_value, discount_base,
        gst_enabled, gst_rate, subtotal, discount_amount, taxable, gst_amount, grand_total, round_off, payable, totals_version)
    values (p_company, v_qno, 'draft', left(coalesce(p_input->>'title', ''), 200), v_cust_id, v_cust_name, v_snap,
        left(coalesce(p_input->>'project', ''), 200), left(coalesce(p_input->>'site', ''), 200), v_date,
        left(coalesce(p_input->>'terms', v_set.terms_default), 600), left(coalesce(p_input->>'delivery', v_set.delivery_default), 200),
        left(coalesce(p_input->>'validity', v_set.validity_default), 60), left(coalesce(p_input->>'note', v_set.note_default), 600),
        (v_h->>'pricelist_id')::bigint, (v_h->>'freight')::numeric, (v_h->>'other_charges')::numeric,
        v_h->>'discount_type', (v_h->>'discount_value')::numeric, v_h->>'discount_base',
        (v_h->>'gst_enabled')::boolean, (v_h->>'gst_rate')::numeric,
        (v_h->>'subtotal')::numeric, (v_h->>'discount_amount')::numeric, (v_h->>'taxable')::numeric, (v_h->>'gst_amount')::numeric,
        (v_h->>'grand_total')::numeric, (v_h->>'round_off')::numeric, (v_h->>'payable')::numeric, 1)
    returning id into v_id;
  else
    v_id := p_quote_id;
    update estimator.quotes set
        revision = revision + 1,
        title = left(coalesce(p_input->>'title', title), 200), customer_id = v_cust_id, customer_name = v_cust_name, customer_snapshot = v_snap,
        project = left(coalesce(p_input->>'project', project), 200), site = left(coalesce(p_input->>'site', site), 200), quote_date = v_date,
        terms = left(coalesce(p_input->>'terms', terms), 600), delivery = left(coalesce(p_input->>'delivery', delivery), 200),
        validity = left(coalesce(p_input->>'validity', validity), 60), note = left(coalesce(p_input->>'note', note), 600),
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
              spec, size, unit, qty, unit_sell, amount, price_missing, note)
      values (p_company, v_id, v_bom_id, (i->>'line_no')::smallint, (i->>'product_id')::bigint, (i->>'brand_id')::bigint,
              i->>'product_name', i->>'brand_name', i->>'spec', i->>'size', i->>'unit', (i->>'qty')::numeric,
              (i->>'unit_sell')::numeric, (i->>'amount')::numeric, (i->>'price_missing')::boolean, i->>'note')
      returning id into v_item_id;
      insert into estimator.quote_item_costs (quote_item_id, company_id, unit_cost, markup_pct, markup_applied, cost, rate_source)
      values (v_item_id, p_company, (i->'cost'->>'unit_cost')::numeric, nullif(i->'cost'->>'markup_pct', '')::numeric,
              (i->'cost'->>'markup_applied')::numeric, (i->'cost'->>'cost')::numeric, i->'cost'->>'rate_source');
    end loop;
  end loop;

  -- children changed but the header row was only touched on update; on create it is new. Business event for the trail:
  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (p_company, case when p_quote_id is null then 'create_quote' else 'save_quote' end, 'quote', v_id::text,
          jsonb_build_object('payable_before', v_old_payable, 'payable_after', (v_h->>'payable')::numeric,
                             'boms', jsonb_array_length(v_calc->'boms'), 'reprice', coalesce(p_reprice, false)));

  return jsonb_build_object('quote', estimator.get_quote(p_company, v_id), 'warnings', v_calc->'warnings');
end $$;
revoke all on function estimator.save_quote(bigint, bigint, timestamptz, jsonb, boolean) from public, anon;
grant execute on function estimator.save_quote(bigint, bigint, timestamptz, jsonb, boolean) to authenticated;

-- ── set_quote_status ────────────────────────────────────────────────────────
--   draft  -> sent (user: own quotes; manager any), won, lost, void
--   sent   -> won, lost, draft, void
--   won    -> sent (reopen), void      (void only without a live invoice / purchase order)
--   lost   -> sent (reopen), void
--   invoiced -> nothing here (create_invoice_from_quote moves a quote to invoiced;
--                voiding that invoice moves it back to won)
--   void   -> nothing (final; the number stays used)
-- Needs the invoice and purchase_order tables of migration 140000 (run-time lookup).

create or replace function estimator.set_quote_status(p_company bigint, p_quote_id bigint, p_expected timestamptz, p_status text, p_reason text default null)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare
  v_uid uuid := auth.uid(); v_role text := estimator.auth_role();
  v_q estimator.quotes%rowtype; v_ok boolean := false; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not estimator.is_active_user() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'You cannot change quotes of this company.' using errcode = 'PT403';
  end if;
  if p_status not in ('draft', 'sent', 'won', 'lost', 'void') then
    raise exception 'That status cannot be set here.' using errcode = 'PT400';
  end if;
  select * into v_q from estimator.quotes where id = p_quote_id and company_id = p_company for update;
  if not found then raise exception 'That quote no longer exists.' using errcode = 'PT404'; end if;
  if p_expected is distinct from v_q.updated_at then
    raise exception 'Someone else changed this quote. Reload it and try again.' using errcode = 'PT409';
  end if;

  v_ok := case v_q.status
    when 'draft' then p_status in ('sent', 'won', 'lost', 'void')
    when 'sent'  then p_status in ('won', 'lost', 'draft', 'void')
    when 'won'   then p_status in ('sent', 'void')
    when 'lost'  then p_status in ('sent', 'void')
    else false end;
  if not v_ok then
    raise exception 'This quote is % and cannot be changed to %.', v_q.status, p_status using errcode = 'PT409';
  end if;
  -- who may: a user only draft -> sent on a quote they created
  if v_role = 'user' and not (v_q.status = 'draft' and p_status = 'sent' and v_q.created_by = v_uid) then
    raise exception 'Only a manager can change the status of this quote.' using errcode = 'PT403';
  end if;
  if p_status = 'void' then
    if v_reason is null then raise exception 'Give a reason for voiding the quote.' using errcode = 'PT400'; end if;
    if to_regclass('estimator.invoices') is not null and exists (
         select 1 from estimator.invoices i where i.quote_id = p_quote_id and i.company_id = p_company and i.void_at is null) then
      raise exception 'This quote has an invoice. Void the invoice first.' using errcode = 'PT409';
    end if;
    if to_regclass('estimator.purchase_orders') is not null and exists (
         select 1 from estimator.purchase_orders o where o.quote_id = p_quote_id and o.company_id = p_company and o.void_at is null) then
      raise exception 'This quote has a purchase order. Cancel the purchase order first.' using errcode = 'PT409';
    end if;
  end if;

  update estimator.quotes set
      status = p_status,
      sent_at = case when p_status = 'sent' then now() else sent_at end,
      won_at  = case when p_status = 'won' then now() when p_status in ('sent', 'draft') then null else won_at end,
      lost_at = case when p_status = 'lost' then now() when p_status in ('sent', 'draft') then null else lost_at end,
      lost_reason = case when p_status = 'lost' then left(v_reason, 300) when p_status in ('sent', 'draft') then null else lost_reason end,
      void_at = case when p_status = 'void' then now() else null end,
      void_reason = case when p_status = 'void' then left(v_reason, 300) else null end
   where id = p_quote_id and company_id = p_company;

  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (p_company, 'quote_status', 'quote', p_quote_id::text,
          jsonb_build_object('from', v_q.status, 'to', p_status, 'reason', v_reason));
  return estimator.get_quote(p_company, p_quote_id);
end $$;
revoke all on function estimator.set_quote_status(bigint, bigint, timestamptz, text, text) from public, anon;
grant execute on function estimator.set_quote_status(bigint, bigint, timestamptz, text, text) to authenticated;

notify pgrst, 'reload schema';
