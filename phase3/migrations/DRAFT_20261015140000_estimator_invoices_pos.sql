-- ============================================================================
-- DRAFT -- Box Estimator, Phase 3, migration 5 of 7: invoices, payments and
-- purchase orders.   NOT APPLIED ANYWHERE.
-- ============================================================================
-- Decisions:
--   E6  Invoice numbers INV/2026-27/0001 (company prefix, Indian financial year
--       1 April - 31 March, resets each year). The number is allocated in the
--       same transaction that inserts the invoice (create_invoice_from_quote),
--       so a failed save leaves no gap; a voided invoice KEEPS its number and
--       row (D-DEL), so numbers are never reused. Unique (company, fy, seq)
--       and (company, invoice_no) back this in the table itself.
--   E11 Invoices and payments are written only by the functions below
--       (create / update / record payment / void payment / void invoice). No
--       direct INSERT/UPDATE/DELETE grant exists.
--   E7  Role `user` has no access to invoices, payments or purchase orders
--       (least privilege; owner question Q6). A purchase order carries the
--       purchase (cost) rate, so it is cost-side as a whole.
--   The invoice copies the quote's totals snapshot (quotes.payable etc.). It
--   never recomputes money: the amount on the invoice is the amount the
--   customer was quoted.
--   Invoice status is NOT stored: v_invoices derives unpaid / partial / paid /
--   void from the payments, and is_overdue from the due date and today (IST),
--   as js/sales-utils.js does.
-- ============================================================================

-- ── Invoices ────────────────────────────────────────────────────────────────

create table if not exists estimator.invoices (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  quote_id bigint not null,
  qno text not null check (length(qno) <= 40),                              -- snapshot of the quote number
  invoice_no text not null check (length(invoice_no) between 8 and 40),
  fy text not null check (fy ~ '^\d{4}-\d{2}$'),
  seq integer not null check (seq >= 1),
  invoice_date date not null,
  due_date date not null,
  customer_id bigint,
  customer_name text not null default '' check (length(customer_name) <= 200),
  customer_snapshot jsonb not null default '{}'::jsonb,
  title text not null default '' check (length(title) <= 200),
  -- copied from the quote, never recomputed
  subtotal numeric(14,2) not null, freight numeric(14,2) not null, other_charges numeric(14,2) not null,
  discount_amount numeric(14,2) not null, taxable numeric(14,2) not null,
  gst_rate numeric(5,2) not null, gst_amount numeric(14,2) not null,
  grand_total numeric(14,2) not null, round_off numeric(14,2) not null,
  amount numeric(14,2) not null check (amount >= 0),                          -- = the quote's payable
  note text not null default '' check (length(note) <= 600),
  void_at timestamptz, void_reason text check (void_reason is null or length(void_reason) <= 300),
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  unique (company_id, invoice_no),
  unique (company_id, fy, seq),
  unique (id, company_id),
  foreign key (quote_id, company_id) references estimator.quotes (id, company_id),
  foreign key (customer_id, company_id) references estimator.customers (id, company_id),
  check (fy = estimator.fy_of(invoice_date)),
  check (due_date >= invoice_date),
  check ((void_at is null) = (void_reason is null))
);
-- one LIVE invoice per quote (a voided one may be replaced)
create unique index if not exists est_invoices_live_quote_key on estimator.invoices (quote_id) where void_at is null;
create index if not exists est_invoices_company_date_idx on estimator.invoices (company_id, invoice_date desc, id desc);
create index if not exists est_invoices_customer_idx on estimator.invoices (company_id, customer_id);

create table if not exists estimator.invoice_payments (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  invoice_id bigint not null,
  paid_on date not null,
  amount numeric(14,2) not null check (amount > 0),
  mode text not null default 'Other' check (mode in ('Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card', 'Other')),
  reference text not null default '' check (length(reference) <= 80),
  note text not null default '' check (length(note) <= 300),
  void_at timestamptz, void_reason text check (void_reason is null or length(void_reason) <= 300),
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  check ((void_at is null) = (void_reason is null)),
  unique (id, company_id),
  foreign key (invoice_id, company_id) references estimator.invoices (id, company_id)
);
create index if not exists est_invoice_payments_invoice_idx on estimator.invoice_payments (company_id, invoice_id) where void_at is null;

-- Derived status. security_invoker: the caller's RLS on invoices/payments decides the rows.
create or replace view estimator.v_invoices with (security_invoker = on) as
select i.*,
       coalesce(p.paid, 0)::numeric(14,2)                      as paid_amount,
       (i.amount - coalesce(p.paid, 0))::numeric(14,2)         as balance,
       case when i.void_at is not null then 'void'
            when i.amount > 0 and coalesce(p.paid, 0) >= i.amount then 'paid'
            when coalesce(p.paid, 0) > 0 then 'partial'
            else 'unpaid' end                                   as status,
       (i.void_at is null and i.amount - coalesce(p.paid, 0) > 0
        and i.due_date < ((now() at time zone 'Asia/Kolkata')::date)) as is_overdue
  from estimator.invoices i
  left join lateral (select sum(x.amount) as paid from estimator.invoice_payments x
                      where x.invoice_id = i.id and x.company_id = i.company_id and x.void_at is null) p on true;

-- ── Purchase orders (cost side as a whole) ──────────────────────────────────

create table if not exists estimator.purchase_orders (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  quote_id bigint not null,
  qno text not null check (length(qno) <= 40),
  po_no text not null check (length(po_no) between 8 and 40),
  fy text not null check (fy ~ '^\d{4}-\d{2}$'),
  seq integer not null check (seq >= 1),
  po_date date not null,
  status text not null default 'pending' check (status in ('pending', 'ordered', 'received')),
  customer_name text not null default '' check (length(customer_name) <= 200),
  title text not null default '' check (length(title) <= 200),
  note text not null default '' check (length(note) <= 600),
  void_at timestamptz, void_reason text check (void_reason is null or length(void_reason) <= 300),
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  unique (company_id, po_no),
  unique (company_id, fy, seq),
  unique (id, company_id),
  foreign key (quote_id, company_id) references estimator.quotes (id, company_id),
  check (fy = estimator.fy_of(po_date)),
  check ((void_at is null) = (void_reason is null))
);
create unique index if not exists est_po_live_quote_key on estimator.purchase_orders (quote_id) where void_at is null;
create index if not exists est_po_company_date_idx on estimator.purchase_orders (company_id, po_date desc, id desc);

create table if not exists estimator.po_items (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  po_id bigint not null,
  line_no smallint not null check (line_no between 1 and 1000),
  product_id bigint not null,
  brand_id bigint not null,
  product_name text not null check (length(product_name) <= 160),
  brand_name text not null check (length(brand_name) <= 120),
  spec text not null default '' check (length(spec) <= 300),
  size text not null default '' check (length(size) <= 100),
  unit text not null default '' check (length(unit) <= 20),
  qty numeric(12,3) not null check (qty >= 0),                             -- item qty x BOM qty, summed over BOMs (AUDIT PO qty fix)
  unit_cost numeric(14,2) not null check (unit_cost >= 0),                 -- frozen purchase rate from the quote
  received_qty numeric(12,3) not null default 0 check (received_qty >= 0),
  vendor text not null default '' check (length(vendor) <= 160),
  note text not null default '' check (length(note) <= 300),
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  unique (po_id, line_no),
  foreign key (po_id, company_id) references estimator.purchase_orders (id, company_id) on delete cascade,
  foreign key (product_id, company_id) references estimator.products (id, company_id),
  foreign key (brand_id, company_id) references estimator.brands (id, company_id)
);

-- ── RLS, stamps, audit, grants ──────────────────────────────────────────────
do $$
declare
  t text;
  r_manage constant text := 'estimator.can_manage() and company_id = any ((select estimator.my_company_ids()))';
  w_manage constant text := 'estimator.can_manage() and company_id = any ((select estimator.my_writable_company_ids()))';
begin
  foreach t in array array['invoices', 'invoice_payments'] loop
    perform estimator._std_rls(t, r_manage, null);          -- read only; writes via functions
  end loop;
  perform estimator._std_rls('purchase_orders', r_manage, w_manage, false);   -- header: status / note by column grant
  perform estimator._std_rls('po_items', r_manage, w_manage, false);
end $$;
select estimator._stamp_and_audit('invoices', true);
select estimator._stamp_and_audit('invoice_payments', true);
select estimator._stamp_and_audit('purchase_orders', true);
select estimator._stamp_and_audit('po_items', false);

grant select on estimator.invoices, estimator.invoice_payments, estimator.v_invoices to authenticated;
grant select on estimator.purchase_orders, estimator.po_items to authenticated;
-- PO header: only these may be changed directly (optimistic lock = PATCH ... &updated_at=eq.<seen>)
grant update (status, note) on estimator.purchase_orders to authenticated;
grant update (received_qty, vendor, note) on estimator.po_items to authenticated;

-- ── create_invoice_from_quote ───────────────────────────────────────────────
create or replace function estimator.get_invoice(p_company bigint, p_id bigint)
returns jsonb
language sql stable security invoker set search_path = estimator, pg_temp
as $$
  select to_jsonb(v) || jsonb_build_object('payments', coalesce((
           select jsonb_agg(jsonb_build_object('id', p.id, 'paid_on', p.paid_on, 'amount', p.amount, 'mode', p.mode,
                    'reference', p.reference, 'note', p.note, 'void_at', p.void_at, 'void_reason', p.void_reason,
                    'created_at', p.created_at, 'created_by', p.created_by) order by p.paid_on, p.id)
             from estimator.invoice_payments p where p.invoice_id = v.id and p.company_id = v.company_id), '[]'::jsonb))
    from estimator.v_invoices v where v.id = p_id and v.company_id = p_company;
$$;
revoke all on function estimator.get_invoice(bigint, bigint) from public, anon;
grant execute on function estimator.get_invoice(bigint, bigint) to authenticated;

create or replace function estimator.create_invoice_from_quote(p_company bigint, p_quote_id bigint, p_expected_quote timestamptz,
                                                              p_invoice_date date default null, p_due_date date default null, p_note text default '')
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare
  v_q estimator.quotes%rowtype; v_set estimator.company_settings%rowtype;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_date date := coalesce(p_invoice_date, (now() at time zone 'Asia/Kolkata')::date);
  v_due date; v_fy text; v_n integer; v_no text; v_id bigint; v_last record;
begin
  if not estimator.can_manage() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'Only a manager can create invoices.' using errcode = 'PT403';
  end if;
  select * into v_q from estimator.quotes where id = p_quote_id and company_id = p_company for update;
  if not found then raise exception 'That quote no longer exists.' using errcode = 'PT404'; end if;
  if p_expected_quote is distinct from v_q.updated_at then
    raise exception 'Someone else changed this quote. Reload it and try again.' using errcode = 'PT409';
  end if;
  if v_q.status <> 'won' then
    raise exception 'Only a won quote can be invoiced (this one is %).', v_q.status using errcode = 'PT409';
  end if;
  if exists (select 1 from estimator.invoices where quote_id = p_quote_id and company_id = p_company and void_at is null) then
    raise exception 'This quote already has an invoice.' using errcode = 'PT409';
  end if;
  if v_date > v_today then raise exception 'The invoice date cannot be in the future.' using errcode = 'PT400'; end if;
  if v_date < v_q.quote_date then raise exception 'The invoice date cannot be before the quote date.' using errcode = 'PT400'; end if;

  select * into v_set from estimator.company_settings where company_id = p_company;
  v_due := coalesce(p_due_date, v_date + v_set.invoice_due_days);
  if v_due < v_date then raise exception 'The due date cannot be before the invoice date.' using errcode = 'PT400'; end if;
  v_fy := estimator.fy_of(v_date);

  -- numbers run in date order within a financial year (owner question Q9 can relax this)
  select i.invoice_no, i.invoice_date into v_last from estimator.invoices i
   where i.company_id = p_company and i.fy = v_fy order by i.seq desc limit 1;
  if found and v_date < v_last.invoice_date then
    raise exception 'The invoice date cannot be earlier than the previous invoice (% dated %).', v_last.invoice_no, v_last.invoice_date using errcode = 'PT400';
  end if;

  v_n := estimator.next_number(p_company, 'invoice', v_fy);
  v_no := estimator.format_doc_no('invoice', v_set.invoice_prefix, v_fy, v_n);
  insert into estimator.invoices (company_id, quote_id, qno, invoice_no, fy, seq, invoice_date, due_date, customer_id, customer_name,
      customer_snapshot, title, subtotal, freight, other_charges, discount_amount, taxable, gst_rate, gst_amount, grand_total, round_off, amount, note)
  values (p_company, v_q.id, v_q.qno, v_no, v_fy, v_n, v_date, v_due, v_q.customer_id, v_q.customer_name,
      v_q.customer_snapshot, v_q.title, v_q.subtotal, v_q.freight, v_q.other_charges, v_q.discount_amount, v_q.taxable,
      case when v_q.gst_enabled then v_q.gst_rate else 0 end, v_q.gst_amount, v_q.grand_total, v_q.round_off, v_q.payable,
      left(coalesce(p_note, ''), 600))
  returning id into v_id;
  update estimator.quotes set status = 'invoiced' where id = v_q.id and company_id = p_company;
  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (p_company, 'create_invoice', 'invoice', v_id::text, jsonb_build_object('invoice_no', v_no, 'quote', v_q.qno, 'amount', v_q.payable));
  return estimator.get_invoice(p_company, v_id);
end $$;
revoke all on function estimator.create_invoice_from_quote(bigint, bigint, timestamptz, date, date, text) from public, anon;
grant execute on function estimator.create_invoice_from_quote(bigint, bigint, timestamptz, date, date, text) to authenticated;

-- ── update_invoice: due date and note only (money never changes) ────────────
create or replace function estimator.update_invoice(p_company bigint, p_id bigint, p_expected timestamptz, p_due_date date, p_note text)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare v estimator.invoices%rowtype;
begin
  if not estimator.can_manage() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'Only a manager can change invoices.' using errcode = 'PT403';
  end if;
  select * into v from estimator.invoices where id = p_id and company_id = p_company for update;
  if not found then raise exception 'That invoice no longer exists.' using errcode = 'PT404'; end if;
  if p_expected is distinct from v.updated_at then
    raise exception 'Someone else changed this invoice. Reload it and try again.' using errcode = 'PT409';
  end if;
  if v.void_at is not null then raise exception 'A void invoice cannot be changed.' using errcode = 'PT409'; end if;
  if p_due_date < v.invoice_date then raise exception 'The due date cannot be before the invoice date.' using errcode = 'PT400'; end if;
  update estimator.invoices set due_date = p_due_date, note = left(coalesce(p_note, ''), 600) where id = p_id and company_id = p_company;
  return estimator.get_invoice(p_company, p_id);
end $$;
revoke all on function estimator.update_invoice(bigint, bigint, timestamptz, date, text) from public, anon;
grant execute on function estimator.update_invoice(bigint, bigint, timestamptz, date, text) to authenticated;

-- ── Payments ────────────────────────────────────────────────────────────────
create or replace function estimator.record_payment(p_company bigint, p_invoice_id bigint, p_paid_on date, p_amount numeric,
                                                   p_mode text, p_reference text default '', p_note text default '')
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare v estimator.invoices%rowtype; v_paid numeric; v_id bigint;
begin
  if not estimator.can_manage() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'Only a manager can record payments.' using errcode = 'PT403';
  end if;
  select * into v from estimator.invoices where id = p_invoice_id and company_id = p_company for update;   -- serialises two people paying the same invoice
  if not found then raise exception 'That invoice no longer exists.' using errcode = 'PT404'; end if;
  if v.void_at is not null then raise exception 'A void invoice cannot take payments.' using errcode = 'PT409'; end if;
  if p_amount is null or p_amount <= 0 or p_amount <> round(p_amount, 2) then
    raise exception 'The payment must be an amount above zero with at most 2 decimals.' using errcode = 'PT400';
  end if;
  if p_paid_on is null or p_paid_on > (now() at time zone 'Asia/Kolkata')::date or p_paid_on < v.invoice_date then
    raise exception 'The payment date must be between the invoice date and today.' using errcode = 'PT400';
  end if;
  select coalesce(sum(x.amount), 0) into v_paid from estimator.invoice_payments x
   where x.invoice_id = p_invoice_id and x.company_id = p_company and x.void_at is null;
  if v_paid + p_amount > v.amount then
    raise exception 'That is more than the balance due (%).', (v.amount - v_paid) using errcode = 'PT409';
  end if;
  insert into estimator.invoice_payments (company_id, invoice_id, paid_on, amount, mode, reference, note)
  values (p_company, p_invoice_id, p_paid_on, p_amount, p_mode, left(coalesce(p_reference, ''), 80), left(coalesce(p_note, ''), 300))
  returning id into v_id;
  update estimator.invoices set updated_at = updated_at where id = p_invoice_id and company_id = p_company;   -- stamp: the invoice changed
  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (p_company, 'record_payment', 'invoice', p_invoice_id::text, jsonb_build_object('payment_id', v_id, 'amount', p_amount, 'mode', p_mode));
  return estimator.get_invoice(p_company, p_invoice_id);
end $$;
revoke all on function estimator.record_payment(bigint, bigint, date, numeric, text, text, text) from public, anon;
grant execute on function estimator.record_payment(bigint, bigint, date, numeric, text, text, text) to authenticated;

create or replace function estimator.void_payment(p_company bigint, p_payment_id bigint, p_reason text)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare v estimator.invoice_payments%rowtype; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not estimator.can_manage() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'Only a manager can void payments.' using errcode = 'PT403';
  end if;
  if v_reason is null then raise exception 'Give a reason for voiding the payment.' using errcode = 'PT400'; end if;
  select * into v from estimator.invoice_payments where id = p_payment_id and company_id = p_company for update;
  if not found then raise exception 'That payment no longer exists.' using errcode = 'PT404'; end if;
  if v.void_at is not null then raise exception 'That payment is already void.' using errcode = 'PT409'; end if;
  update estimator.invoice_payments set void_at = now(), void_reason = left(v_reason, 300) where id = p_payment_id and company_id = p_company;
  update estimator.invoices set updated_at = updated_at where id = v.invoice_id and company_id = p_company;
  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (p_company, 'void_payment', 'invoice', v.invoice_id::text, jsonb_build_object('payment_id', v.id, 'amount', v.amount, 'reason', v_reason));
  return estimator.get_invoice(p_company, v.invoice_id);
end $$;
revoke all on function estimator.void_payment(bigint, bigint, text) from public, anon;
grant execute on function estimator.void_payment(bigint, bigint, text) to authenticated;

-- ── Void an invoice (keeps its number) and reopen the quote ─────────────────
create or replace function estimator.void_invoice(p_company bigint, p_id bigint, p_expected timestamptz, p_reason text)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare v estimator.invoices%rowtype; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not estimator.can_manage() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'Only a manager can void invoices.' using errcode = 'PT403';
  end if;
  if v_reason is null then raise exception 'Give a reason for voiding the invoice.' using errcode = 'PT400'; end if;
  select * into v from estimator.invoices where id = p_id and company_id = p_company for update;
  if not found then raise exception 'That invoice no longer exists.' using errcode = 'PT404'; end if;
  if p_expected is distinct from v.updated_at then
    raise exception 'Someone else changed this invoice. Reload it and try again.' using errcode = 'PT409';
  end if;
  if v.void_at is not null then raise exception 'That invoice is already void.' using errcode = 'PT409'; end if;
  if exists (select 1 from estimator.invoice_payments x where x.invoice_id = p_id and x.company_id = p_company and x.void_at is null) then
    raise exception 'This invoice has payments. Void the payments first.' using errcode = 'PT409';
  end if;
  update estimator.invoices set void_at = now(), void_reason = left(v_reason, 300) where id = p_id and company_id = p_company;
  update estimator.quotes set status = 'won' where id = v.quote_id and company_id = p_company and status = 'invoiced';
  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (p_company, 'void_invoice', 'invoice', p_id::text, jsonb_build_object('invoice_no', v.invoice_no, 'reason', v_reason));
  return estimator.get_invoice(p_company, p_id);
end $$;
revoke all on function estimator.void_invoice(bigint, bigint, timestamptz, text) from public, anon;
grant execute on function estimator.void_invoice(bigint, bigint, timestamptz, text) to authenticated;

-- ── Purchase orders ─────────────────────────────────────────────────────────
-- Lines = the quote's lines x BOM quantity, grouped by product + brand + cost.
create or replace function estimator.get_purchase_order(p_company bigint, p_id bigint)
returns jsonb
language sql stable security invoker set search_path = estimator, pg_temp
as $$
  select to_jsonb(o) || jsonb_build_object('items', coalesce((
           select jsonb_agg(to_jsonb(i) - 'company_id' order by i.line_no) from estimator.po_items i
            where i.po_id = o.id and i.company_id = o.company_id), '[]'::jsonb))
    from estimator.purchase_orders o where o.id = p_id and o.company_id = p_company;
$$;
revoke all on function estimator.get_purchase_order(bigint, bigint) from public, anon;
grant execute on function estimator.get_purchase_order(bigint, bigint) to authenticated;

create or replace function estimator.create_po_from_quote(p_company bigint, p_quote_id bigint)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare
  v_q estimator.quotes%rowtype; v_set estimator.company_settings%rowtype;
  v_date date := (now() at time zone 'Asia/Kolkata')::date; v_fy text; v_n integer; v_no text; v_id bigint;
begin
  if not estimator.can_manage() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'Only a manager can create purchase orders.' using errcode = 'PT403';
  end if;
  select * into v_q from estimator.quotes where id = p_quote_id and company_id = p_company for update;
  if not found then raise exception 'That quote no longer exists.' using errcode = 'PT404'; end if;
  if v_q.status not in ('won', 'invoiced') then
    raise exception 'A purchase order is made from a won quote (this one is %).', v_q.status using errcode = 'PT409';
  end if;
  if exists (select 1 from estimator.purchase_orders where quote_id = p_quote_id and company_id = p_company and void_at is null) then
    raise exception 'This quote already has a purchase order.' using errcode = 'PT409';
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
   group by i.product_id, i.brand_id, c.unit_cost;
  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (p_company, 'create_po', 'purchase_order', v_id::text, jsonb_build_object('po_no', v_no, 'quote', v_q.qno));
  return estimator.get_purchase_order(p_company, v_id);
end $$;
revoke all on function estimator.create_po_from_quote(bigint, bigint) from public, anon;
grant execute on function estimator.create_po_from_quote(bigint, bigint) to authenticated;

create or replace function estimator.void_purchase_order(p_company bigint, p_id bigint, p_expected timestamptz, p_reason text)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare v estimator.purchase_orders%rowtype; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not estimator.can_manage() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'Only a manager can cancel purchase orders.' using errcode = 'PT403';
  end if;
  if v_reason is null then raise exception 'Give a reason for cancelling the purchase order.' using errcode = 'PT400'; end if;
  select * into v from estimator.purchase_orders where id = p_id and company_id = p_company for update;
  if not found then raise exception 'That purchase order no longer exists.' using errcode = 'PT404'; end if;
  if p_expected is distinct from v.updated_at then
    raise exception 'Someone else changed this purchase order. Reload it and try again.' using errcode = 'PT409';
  end if;
  if v.void_at is not null then raise exception 'That purchase order is already cancelled.' using errcode = 'PT409'; end if;
  if exists (select 1 from estimator.po_items where po_id = p_id and company_id = p_company and received_qty > 0) then
    raise exception 'Goods were already received on this purchase order, so it cannot be cancelled.' using errcode = 'PT409';
  end if;
  update estimator.purchase_orders set void_at = now(), void_reason = left(v_reason, 300) where id = p_id and company_id = p_company;
  insert into estimator.audit_log (company_id, action, entity, entity_id, detail)
  values (p_company, 'void_po', 'purchase_order', p_id::text, jsonb_build_object('po_no', v.po_no, 'reason', v_reason));
  return estimator.get_purchase_order(p_company, p_id);
end $$;
revoke all on function estimator.void_purchase_order(bigint, bigint, timestamptz, text) from public, anon;
grant execute on function estimator.void_purchase_order(bigint, bigint, timestamptz, text) to authenticated;

notify pgrst, 'reload schema';
