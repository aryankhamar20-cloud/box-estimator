-- ============================================================================
-- Box Estimator, Phase 3, migration 4 of 7: quotes.
-- quotes, quote_boms, quote_items, the cost side (quote_costs, quote_bom_costs,
-- quote_item_costs), quote_notes, quote_drafts, the pricing engine
-- (_compute_quote_full / compute_quote), save_quote, get_quote,
-- set_quote_status, restore_quote.
-- ============================================================================
-- One transaction; safe to run twice.
-- Decisions (docs/phase3/DESIGN.md):
--   E5  All quote money is computed HERE, in SQL, from the stored cost prices.
--       The browser's js/totals.js only previews; the server result wins and
--       is returned to the screen. Reason: role `user` may not read cost, so
--       PHP (which acts with the user's token) cannot compute the sell price
--       itself, and a second copy of the rules in PHP would be one more thing
--       to drift. Rules mirror js/totals.js (A-Money):
--         unit_sell = round(unit_cost x (100 + markup) / 100, 2)   half away from zero
--         line      = round(unit_sell x qty, 2)
--         box price = sum of its lines;  BOM amount = box price x BOM qty
--         subtotal  = sum of BOM amounts
--         discount  = percent or amount, on subtotal (or subtotal+freight+other),
--                     never more than its base
--         taxable   = max(0, subtotal + freight + other - discount)
--         gst       = round(taxable x gst_rate/100, 2), ONCE, if enabled (rate 0 is valid)
--         grand     = taxable + gst;  payable = round(grand, 0);  round_off = payable - grand
--       numeric arithmetic is exact; round() on numeric is half-away-from-zero.
--       Difference to js/totals.js by design: the server REFUSES (PT400) what the
--       browser clamps silently (negative freight / quantity / discount, more
--       decimals than the column holds); the API never coerces.
--   E11 quotes and everything under them are written ONLY by save_quote() /
--       set_quote_status() / restore_quote(): no INSERT/UPDATE/DELETE grant
--       exists on those tables for any API role. CHECK constraints below also pin
--       the arithmetic (taxable, gst, grand, payable, round_off, line amounts).
--   E4  Optimistic locking: save_quote/set_quote_status take the updated_at
--       the client last saw; a different value -> SQLSTATE PT409.
--   E6  The quote number is allocated inside save_quote (first save), in the
--       same transaction as the insert: no gaps, never reused, void keeps it.
--       One counter per prefix (the prototype's counters.quoteBy). A number
--       typed by hand (manager/admin only, qno_manual) never moves the counter.
--   E7  Cost lives in quote_costs / quote_bom_costs / quote_item_costs, whose
--       RLS says can_see_cost(). get_quote() adds a "cost" part only for them.
--
-- Prototype behaviour carried over (js/app.js): createdBy (created_by), savedAt
-- (saved_at: content stamp, invoices remember it), pricesAt (priced_at), wonAt
-- (won_at), prevStatus + void reason + restore (prev_status, restore_quote), a
-- template line's FIXED rate / markup / note applied to lines taken from it.
--
-- SQLSTATEs PT400/PT403/PT404/PT409 make PostgREST answer with that HTTP status;
-- the PHP layer shows the message text to the user (plain English).
-- Rates are FROZEN at save (AUDIT M4): an untouched line keeps its stored cost
-- and markup when the quote is saved again; a manager re-prices on purpose with
-- p_reprice = true (or by changing the pricelist).
-- ============================================================================

begin;

-- ── Tables ──────────────────────────────────────────────────────────────────

create table if not exists estimator.quotes (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  qno text not null check (length(qno) between 1 and 40),
  qno_manual boolean not null default false,                               -- number typed by hand (prototype qnoManual)
  revision integer not null default 1 check (revision >= 1),
  status text not null default 'draft' check (status in ('draft', 'sent', 'won', 'lost', 'invoiced', 'void')),
  prev_status text check (prev_status is null or prev_status in ('draft', 'sent', 'won', 'lost', 'invoiced')),   -- what a restore puts back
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
  gst_rate    numeric(5,2) not null default 18 check (gst_rate between 0 and 100),   -- frozen from company_settings at first save; 0 is valid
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
  saved_at  timestamptz not null default now(),                            -- last time the CONTENT was saved (prototype savedAt); a status change does not move it
  priced_at timestamptz not null default now(),                            -- when the rates were last taken from the price lists (prototype pricesAt)
  sent_at timestamptz, won_at timestamptz, lost_at timestamptz,
  lost_reason text check (lost_reason is null or length(lost_reason) <= 300),
  void_at timestamptz, void_reason text check (void_reason is null or length(void_reason) <= 300),
  restored_at timestamptz, restored_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  unique (company_id, qno),
  unique (id, company_id),
  foreign key (customer_id, company_id) references estimator.customers (id, company_id),
  foreign key (pricelist_id, company_id) references estimator.pricelists (id, company_id),
  -- the arithmetic is pinned in the table itself
  check (discount_type = 'amount' or discount_value <= 100),
  check (discount_amount <= case when discount_base = 'gross' then subtotal + freight + other_charges else subtotal end),
  check (taxable = greatest(0, subtotal + freight + other_charges - discount_amount)),
  check (gst_amount = case when gst_enabled then round(taxable * gst_rate / 100, 2) else 0 end),
  check (grand_total = taxable + gst_amount),
  check (payable = round(grand_total, 0) and round_off = payable - grand_total),
  check ((status = 'void') = (void_at is not null)),
  check (void_at is null or void_reason is not null)
);
-- 'Q-0001' and 'q-0001' are the same number
create unique index if not exists est_quotes_qno_ci_key on estimator.quotes (company_id, lower(qno));
create index if not exists est_quotes_company_date_idx on estimator.quotes (company_id, quote_date desc, id desc);
create index if not exists est_quotes_company_status_idx on estimator.quotes (company_id, status);
create index if not exists est_quotes_customer_idx on estimator.quotes (company_id, customer_id);
create index if not exists est_quotes_pricelist_idx on estimator.quotes (company_id, pricelist_id) where pricelist_id is not null;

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
  rate_source text not null check (rate_source in ('matrix', 'pricelist', 'manual', 'template', 'missing')),
  foreign key (quote_item_id, company_id) references estimator.quote_items (id, company_id) on delete cascade
);

create table if not exists estimator.quote_notes (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  quote_id bigint not null,
  note text not null check (length(btrim(note)) between 1 and 2000),
  author_name text not null default '' check (length(author_name) <= 120),    -- name at the time (the prototype showed the author)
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
  r_member constant text := 'estimator.is_active_user() and company_id in (select unnest(estimator.my_company_ids()))';
  r_cost   constant text := 'estimator.can_see_cost() and company_id in (select unnest(estimator.my_company_ids()))';
begin
  -- read-only for every API role: all writes go through the functions below
  foreach t in array array['quotes', 'quote_boms', 'quote_items'] loop
    perform estimator._std_rls(t, r_member, null);
  end loop;
  foreach t in array array['quote_costs', 'quote_bom_costs', 'quote_item_costs'] loop
    perform estimator._std_rls(t, r_cost, null);
  end loop;
  perform estimator._std_rls('quote_notes', r_member,
    'estimator.is_active_user() and company_id in (select unnest(estimator.my_writable_company_ids()))', false);
  perform estimator._std_rls('quote_drafts',
    r_member || ' and user_id = auth.uid()',
    'estimator.is_active_user() and user_id = auth.uid() and company_id in (select unnest(estimator.my_writable_company_ids()))', true);
end $$;
-- notes: a note is never edited; it can be voided by a manager or by its writer
drop policy if exists quote_notes_update on estimator.quote_notes;
create policy quote_notes_update on estimator.quote_notes for update to authenticated
  using (company_id in (select unnest(estimator.my_writable_company_ids())) and (estimator.can_manage() or created_by = auth.uid()))
  with check (company_id in (select unnest(estimator.my_writable_company_ids())) and (estimator.can_manage() or created_by = auth.uid()));

select estimator._stamp_and_audit('quotes', true);
select estimator._stamp_and_audit('quote_notes', true);
select estimator._stamp_and_audit('quote_drafts', false);
drop trigger if exists quote_notes_void on estimator.quote_notes;
create trigger quote_notes_void before update on estimator.quote_notes
  for each row execute function estimator.void_stamp();

grant select on estimator.quotes, estimator.quote_boms, estimator.quote_items,
                estimator.quote_costs, estimator.quote_bom_costs, estimator.quote_item_costs to authenticated;
grant select, insert on estimator.quote_notes to authenticated;
grant update (void_at) on estimator.quote_notes to authenticated;
grant select, insert, update, delete on estimator.quote_drafts to authenticated;

-- ── v_customers: the customers list with two read-only counters ─────────────
-- customers.* plus quote_count (non-void quotes of that customer in the same company) and doc_count (non-void
-- documents). security_invoker: the caller's RLS on customers / quotes / customer_documents applies exactly as on the
-- tables, so a user sees the rows and the counts of the own companies only. SELECT only: the API reads the list and
-- one customer from this view and writes to the table `customers`. (It lives in this file because it needs
-- the quotes table; the customers migration comes first.)
create or replace view estimator.v_customers with (security_invoker = on) as
select c.*,
       (select count(*) from estimator.quotes q
         where q.company_id = c.company_id and q.customer_id = c.id and q.status <> 'void')::integer as quote_count,
       (select count(*) from estimator.customer_documents d
         where d.company_id = c.company_id and d.customer_id = c.id and d.void_at is null)::integer as doc_count
  from estimator.customers c;
grant select on estimator.v_customers to authenticated;

-- ── Signature of a quote's order content (for the "quote changed" flag on purchase orders) ──
-- Same idea as SalesUtils.quoteItemsSig: BOM quantities, product, brand, quantity and frozen cost per line.
create or replace function estimator._quote_sig(p_quote bigint)
returns text
language sql stable security definer set search_path = estimator, pg_temp
as $$
  select md5(coalesce(string_agg(b.line_no || '|' || b.qty || '|' || coalesce(i.line_no::text, '') || '|' || coalesce(i.product_id::text, '') || '|'
                                 || coalesce(i.brand_id::text, '') || '|' || coalesce(i.qty::text, '') || '|' || coalesce(c.unit_cost::text, ''),
                                 ';' order by b.line_no, i.line_no), ''))
    from estimator.quote_boms b
    left join estimator.quote_items i on i.quote_bom_id = b.id and i.company_id = b.company_id
    left join estimator.quote_item_costs c on c.quote_item_id = i.id and c.company_id = i.company_id
   where b.quote_id = p_quote;
$$;
revoke all on function estimator._quote_sig(bigint) from public, anon, authenticated, service_role;

-- ── The pricing engine ──────────────────────────────────────────────────────
-- p_input (see docs/phase3/API_CONTRACT.md "quotes"):
-- { title, customer_id|null, customer_name, project, site, quote_date, terms, delivery,
--   validity, note, pricelist_id, freight, other_charges, discount_type, discount_value,
--   discount_base, gst_enabled, default_markup_pct (cost roles),
--   boms:[{id?, name, template_id, qty, specs, markup_pct?, items:[
--          {id?, product_id, brand_id, qty, note, markup_pct?, unit_cost_override?}]}] }
-- Returns the full priced structure INCLUDING the cost side (key "cost" on
-- header / boms / items). Internal: never granted. compute_quote() strips it.
--
-- Cost of a NEW line (or every line when re-pricing), first match wins:
--   1. unit_cost_override typed by a manager/admin                       -> 'manual'
--   2. the frozen cost of the same line (unless re-pricing)              -> keeps its source
--   3. a FIXED rate on the matching line of the BOM's template           -> 'template'
--   4. the price of the quote's pricelist                                -> 'pricelist'
--   5. the price matrix                                                  -> 'matrix'
--   6. a non-fixed rate on the template line (matrix has no price yet)   -> 'template'
--   7. nothing: priced at 0 with a warning                               -> 'missing'
-- Markup of a line: its own, else its BOM's, else the quote default. A new line taken from a
-- template starts with the template line's markup and note (when the request says nothing).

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
      v_oi := null; v_oic := null; v_found := false; v_tfound := false; v_t_note := null; v_t_rate := null; v_t_fixed := false; v_t_mk := null;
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
        select ti.note, tc.rate_override, coalesce(tc.fixed_rate, false), tc.markup_pct
          into v_t_note, v_t_rate, v_t_fixed, v_t_mk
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
      v_applied := coalesce(v_item_mk, v_bom_mk, v_defmk);
      v_unit_sell := round(v_unit_cost * (100 + v_applied) / 100, 2);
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
        'note', v_note,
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

-- Public preview: same numbers, cost side removed unless the caller may see it.
create or replace function estimator.compute_quote(p_company bigint, p_quote_id bigint, p_input jsonb, p_reprice boolean default false)
returns jsonb
language plpgsql stable security definer set search_path = estimator, pg_temp
as $$
declare v jsonb; b jsonb; i jsonb; v_b2 jsonb := '[]'::jsonb; v_i2 jsonb;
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
-- Editable while draft or sent (a user: only their own quotes while they are DRAFTS - a sent quote is the manager's);
-- a manager/admin can also edit a won or lost quote that has no invoice (the
-- purchase orders made from it are then flagged "quote changed").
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

-- ── set_quote_status ────────────────────────────────────────────────────────
-- draft / sent / won / lost : any of these to any other (as the prototype's status list)
-- invoiced                  : set only by create_invoice_from_quote, left only by voiding the invoice (or the quote)
-- void                      : from any status except void. Needs a reason (a user: only an own DRAFT). The unpaid live invoice and the live
--                             purchase orders are voided WITH it (marked voided_with_quote, so a restore brings
--                             back exactly those). Refused while the invoice has money received or goods were
--                             received. The number stays used.
-- A user: only draft -> sent, or void of an own DRAFT, on a quote they created; nothing else.
-- Needs the invoices / purchase_orders tables of migration 20261016140000 (plpgsql resolves them at run time).

create or replace function estimator.set_quote_status(p_company bigint, p_quote_id bigint, p_expected timestamptz, p_status text, p_reason text default null)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare
  v_uid uuid := auth.uid(); v_role text := estimator.auth_role();
  v_q estimator.quotes%rowtype; v_ok boolean := false; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_inv record; v_paid numeric; v_voided_inv int := 0; v_voided_po int := 0;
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

  v_ok := case
    when v_q.status in ('draft', 'sent', 'won', 'lost') then p_status <> v_q.status
    when v_q.status = 'invoiced' then p_status = 'void'
    else false end;
  if not v_ok then
    raise exception 'This quote is % and cannot be changed to %.', v_q.status, p_status using errcode = 'PT409';
  end if;
  -- who may: a user only draft -> sent, or void a DRAFT (with a reason), on a quote they created; nothing else
  if v_role = 'user' then
    if not (v_q.status = 'draft' and p_status in ('sent', 'void') and v_q.created_by = v_uid) then
      raise exception 'Only a manager can change the status of this quote.' using errcode = 'PT403';
    end if;
    if p_status = 'void' and exists (select 1 from estimator.purchase_orders o where o.quote_id = p_quote_id and o.company_id = p_company and o.void_at is null) then
      raise exception 'A purchase order was made from this quote. Ask a manager to void it.' using errcode = 'PT403';
    end if;
  end if;

  if p_status = 'void' then
    if v_reason is null then raise exception 'Give a reason for voiding the quote.' using errcode = 'PT400'; end if;
    -- refuse when money or goods came in
    for v_inv in select i.id, i.invoice_no from estimator.invoices i
                  where i.quote_id = p_quote_id and i.company_id = p_company and i.void_at is null loop
      select coalesce(sum(x.amount), 0) into v_paid from estimator.invoice_payments x
       where x.invoice_id = v_inv.id and x.company_id = p_company;
      if v_paid > 0 then
        raise exception 'Invoice % has payments. Reverse the payments and void the invoice first.', v_inv.invoice_no using errcode = 'PT409';
      end if;
    end loop;
    if exists (select 1 from estimator.po_items pi join estimator.purchase_orders o on o.id = pi.po_id and o.company_id = pi.company_id
                where o.quote_id = p_quote_id and o.company_id = p_company and o.void_at is null and pi.received_qty > 0) then
      raise exception 'Goods were already received on a purchase order of this quote, so it cannot be voided.' using errcode = 'PT409';
    end if;
    update estimator.invoices set void_at = now(), void_reason = left('Quote ' || v_q.qno || ' voided: ' || v_reason, 300), voided_with_quote = p_quote_id
     where quote_id = p_quote_id and company_id = p_company and void_at is null;
    get diagnostics v_voided_inv = row_count;
    update estimator.purchase_orders set void_at = now(), void_reason = left('Quote ' || v_q.qno || ' voided: ' || v_reason, 300), voided_with_quote = p_quote_id
     where quote_id = p_quote_id and company_id = p_company and void_at is null;
    get diagnostics v_voided_po = row_count;
  end if;

  update estimator.quotes set
      status = p_status,
      prev_status = case when p_status = 'void' then v_q.status else null end,
      sent_at = case when p_status = 'sent' then now() when p_status = 'draft' then null else sent_at end,
      won_at  = case when p_status = 'won' then coalesce(won_at, now()) when p_status in ('sent', 'draft', 'lost') then null else won_at end,
      lost_at = case when p_status = 'lost' then now() when p_status in ('sent', 'draft', 'won') then null else lost_at end,
      lost_reason = case when p_status = 'lost' then left(v_reason, 300) when p_status in ('sent', 'draft', 'won') then null else lost_reason end,
      void_at = case when p_status = 'void' then now() else null end,
      void_reason = case when p_status = 'void' then left(v_reason, 300) else null end
   where id = p_quote_id and company_id = p_company;

  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (p_company, 'quote_status', 'quote', p_quote_id::text,
          jsonb_build_object('from', v_q.status, 'to', p_status, 'reason', v_reason,
                             'invoices_voided', v_voided_inv, 'purchase_orders_voided', v_voided_po,
                             'qno', v_q.qno, 'customer', v_q.customer_name));
  return estimator.get_quote(p_company, p_quote_id);
end $$;
revoke all on function estimator.set_quote_status(bigint, bigint, timestamptz, text, text) from public, anon;
grant execute on function estimator.set_quote_status(bigint, bigint, timestamptz, text, text) to authenticated;

-- ── restore_quote: administrator brings a void quote back (prototype restoreQuote) ──
-- The quote goes back to the status it had (prev_status), the number is kept, and the
-- invoice / purchase orders that were voided WITH the quote come back too.
create or replace function estimator.restore_quote(p_company bigint, p_quote_id bigint, p_expected timestamptz)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare
  v_q estimator.quotes%rowtype; v_target text; v_inv_id bigint; v_inv_n int := 0; v_po_n int := 0;
begin
  if not estimator.is_admin() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'Only an administrator can restore a voided quote.' using errcode = 'PT403';
  end if;
  select * into v_q from estimator.quotes where id = p_quote_id and company_id = p_company for update;
  if not found then raise exception 'That quote no longer exists.' using errcode = 'PT404'; end if;
  if p_expected is distinct from v_q.updated_at then
    raise exception 'Someone else changed this quote. Reload it and try again.' using errcode = 'PT409';
  end if;
  if v_q.status <> 'void' then
    raise exception 'This quote is not void.' using errcode = 'PT409';
  end if;
  v_target := coalesce(v_q.prev_status, 'draft');
  if v_target = 'invoiced' then
    select i.id into v_inv_id from estimator.invoices i
     where i.quote_id = p_quote_id and i.company_id = p_company and i.voided_with_quote = p_quote_id and i.void_at is not null
     order by i.void_at desc, i.id desc limit 1;
    if v_inv_id is null then
      v_target := 'won';                                   -- its invoice was voided on its own earlier: back to won
    elsif exists (select 1 from estimator.invoices where quote_id = p_quote_id and company_id = p_company and void_at is null) then
      raise exception 'Another live invoice exists for this quote.' using errcode = 'PT409';
    end if;
  end if;
  if v_inv_id is not null then
    update estimator.invoices set void_at = null, void_reason = null, voided_with_quote = null where id = v_inv_id and company_id = p_company;
    v_inv_n := 1;
  end if;
  update estimator.purchase_orders set void_at = null, void_reason = null, voided_with_quote = null
   where quote_id = p_quote_id and company_id = p_company and voided_with_quote = p_quote_id;
  get diagnostics v_po_n = row_count;

  update estimator.quotes set status = v_target, prev_status = null, void_at = null, void_reason = null,
         restored_at = now(), restored_by = auth.uid()
   where id = p_quote_id and company_id = p_company;
  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (p_company, 'restore_quote', 'quote', p_quote_id::text,
          jsonb_build_object('to', v_target, 'was_void_because', v_q.void_reason, 'invoice_restored', v_inv_n, 'purchase_orders_restored', v_po_n,
                             'qno', v_q.qno, 'customer', v_q.customer_name));
  return estimator.get_quote(p_company, p_quote_id);
end $$;
revoke all on function estimator.restore_quote(bigint, bigint, timestamptz) from public, anon;
grant execute on function estimator.restore_quote(bigint, bigint, timestamptz) to authenticated;

revoke all on all tables    in schema estimator from public, anon;
revoke all on all sequences in schema estimator from public, anon;

notify pgrst, 'reload schema';

commit;
