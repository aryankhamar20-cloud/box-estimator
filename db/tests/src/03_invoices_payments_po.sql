-- 03  Invoices and payments (gapless numbers per financial year, 31 March -> 1 April IST rollover, one live invoice per quote,
--     overpayment refused, reversals, void / restore), purchase orders (consolidation, received goods, "quote changed" flag),
--     voiding a quote with its invoice and purchase order, overdue, dashboard figures.

-- helper for this file only: a won quote of company c with one line (p, b, qty), dated d
create function estimator_test.won_quote(p_company bigint, p_user text, p_qty numeric, p_date date default null, p_extra jsonb default '{}'::jsonb) returns jsonb language plpgsql as $$
declare q jsonb; c text := case when p_company = estimator_test.g('c1') then 'c1' else 'c2' end;
begin
  perform estimator_test.as_user(estimator_test.u(p_user));
  q := estimator.save_quote(p_company, null, null,
        estimator_test.qin(estimator_test.g(c || '_p1'), estimator_test.g(c || '_b1'), p_qty,
          p_extra || case when p_date is null then '{}'::jsonb else jsonb_build_object('quote_date', p_date) end))->'quote';
  return estimator.set_quote_status(p_company, (q->>'id')::bigint, (q->>'updated_at')::timestamptz, 'won');
end $$;

-- ── 3.1 create the invoice, numbers, one live invoice, quote locked ─────────
do $$
declare c1 bigint := estimator_test.g('c1'); q jsonb; inv jsonb; q2 jsonb; fy text := estimator.fy_of(estimator.today_ist()); v_qid bigint; v_exp timestamptz;
begin
  q := estimator_test.won_quote(c1, 'm1', 10);      -- 10 x 120 = 1200 + 18% = 1416
  v_qid := (q->>'id')::bigint;
  perform estimator_test.eq((q->>'payable')::numeric, 1416::numeric, 'quote payable 1416');
  perform estimator_test.fails(format('select estimator.create_invoice_from_quote(%s, %s, %L)', c1, v_qid, '2020-01-01T00:00:00+00'), 'PT409', '%Someone else%');
  -- a draft quote cannot be invoiced
  perform estimator_test.as_user(estimator_test.u('m1'));
  q2 := estimator.save_quote(c1, null, null, estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1')))->'quote';
  perform estimator_test.fails(format('select estimator.create_invoice_from_quote(%s, %s, %L)', c1, q2->>'id', q2->>'updated_at'), 'PT409', '%Only a won quote%');
  -- a user cannot invoice
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.create_invoice_from_quote(%s, %s, %L)', c1, v_qid, q->>'updated_at'), 'PT403', null);
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.v_invoices where company_id = %s', c1)), 0::bigint, 'user sees no invoice');
  perform estimator_test.as_user(estimator_test.u('m1'));
  -- dates
  perform estimator_test.fails(format('select estimator.create_invoice_from_quote(%s, %s, %L, %L)', c1, v_qid, q->>'updated_at', (estimator.today_ist() + 1)::text), 'PT400', '%future%');
  perform estimator_test.fails(format('select estimator.create_invoice_from_quote(%s, %s, %L, null, %L)', c1, v_qid, q->>'updated_at', (estimator.today_ist() - 1)::text), 'PT400', '%due date%');
  inv := estimator.create_invoice_from_quote(c1, v_qid, (q->>'updated_at')::timestamptz);
  perform estimator_test.eq(inv->>'invoice_no', 'INV/' || fy || '/0001', 'first invoice of the financial year');
  perform estimator_test.eq(inv->>'fy', fy, 'fy stored');
  perform estimator_test.eq((inv->>'amount')::numeric, 1416::numeric, 'invoice amount = quote payable');
  perform estimator_test.eq(inv->>'status', 'unpaid', 'status derived: unpaid');
  perform estimator_test.eq((inv->>'due_date')::date, estimator.today_ist() + 15, 'due date = invoice date + company invoice_due_days');
  perform estimator_test.eq((inv->>'balance')::numeric, 1416::numeric, 'balance');
  perform estimator_test.eq(estimator.get_quote(c1, v_qid)->>'status', 'invoiced', 'the quote became invoiced');
  perform estimator_test.eq(estimator.get_quote(c1, v_qid)->>'qno', inv->>'qno', 'invoice remembers the quote number');
  perform estimator_test.eq((inv->>'gst_rate')::numeric, 18::numeric, 'GST rate copied');
  perform estimator_test.fails(format('select estimator.create_invoice_from_quote(%s, %s, now())', c1, v_qid), 'PT409', null);
  perform estimator_test.fails(format('select estimator.save_quote(%s, %s, %L, %L::jsonb)', c1, v_qid, (select updated_at from estimator.quotes where id = v_qid), estimator_test.requote(estimator.get_quote(c1, v_qid))::text), 'PT409', '%has an invoice%');
  -- the table allows exactly one live invoice per quote, even for the owner
  perform estimator_test.as_owner();
  perform estimator_test.fails(format('insert into estimator.invoices (company_id, quote_id, qno, invoice_no, fy, seq, invoice_date, due_date, subtotal, freight, other_charges, discount_amount, taxable, gst_rate, gst_amount, grand_total, round_off, amount)
      values (%s, %s, ''x'', ''INV/%s/9999'', %L, 9999, current_date, current_date, 0,0,0,0,0,0,0,0,0, 5)', c1, v_qid, fy, fy), '23505', null);
  -- an invoice whose fy does not match its date, a due date before the invoice date, a zero amount
  perform estimator_test.fails(format('insert into estimator.invoices (company_id, quote_id, qno, invoice_no, fy, seq, invoice_date, due_date, subtotal, freight, other_charges, discount_amount, taxable, gst_rate, gst_amount, grand_total, round_off, amount)
      values (%s, %s, ''x'', ''INV/2020-21/0001'', ''2020-21'', 1, ''2026-04-01'', ''2026-04-02'', 0,0,0,0,0,0,0,0,0, 5)', c1, q2->>'id'), '23514', null);
  perform estimator_test.fails(format('insert into estimator.invoices (company_id, quote_id, qno, invoice_no, fy, seq, invoice_date, due_date, subtotal, freight, other_charges, discount_amount, taxable, gst_rate, gst_amount, grand_total, round_off, amount)
      values (%s, %s, ''x'', ''INV/2026-27/0007'', ''2026-27'', 7, ''2026-04-02'', ''2026-04-01'', 0,0,0,0,0,0,0,0,0, 5)', c1, q2->>'id'), '23514', null);
  perform estimator_test.fails(format('insert into estimator.invoices (company_id, quote_id, qno, invoice_no, fy, seq, invoice_date, due_date, subtotal, freight, other_charges, discount_amount, taxable, gst_rate, gst_amount, grand_total, round_off, amount)
      values (%s, %s, ''x'', ''INV/2026-27/0007'', ''2026-27'', 7, ''2026-04-02'', ''2026-04-03'', 0,0,0,0,0,0,0,0,0, 0)', c1, q2->>'id'), '23514', null);
  perform estimator_test.put('inv1', inv->>'id');
  perform estimator_test.put('q_inv1', v_qid::text);
end $$;

-- ── 3.2 payments: partial, paid, overpay refused, reversal ──────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); inv bigint := estimator_test.g('inv1'); r jsonb; p1 bigint; p2 bigint; today date := estimator.today_ist();
begin
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.record_payment(%s, %s, %L, 100, ''Cash'')', c1, inv, today::text), 'PT403', null);
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.fails(format('select estimator.record_payment(%s, %s, %L, 0, ''Cash'')', c1, inv, today::text), 'PT400', null);
  perform estimator_test.fails(format('select estimator.record_payment(%s, %s, %L, -5, ''Cash'')', c1, inv, today::text), 'PT400', null);
  perform estimator_test.fails(format('select estimator.record_payment(%s, %s, %L, 10.005, ''Cash'')', c1, inv, today::text), 'PT400', null);
  perform estimator_test.fails(format('select estimator.record_payment(%s, %s, %L, 100, ''Barter'')', c1, inv, today::text), 'PT400', '%mode%');
  perform estimator_test.fails(format('select estimator.record_payment(%s, %s, %L, 100, ''Cash'')', c1, inv, (today + 1)::text), 'PT400', '%date%');
  perform estimator_test.fails(format('select estimator.record_payment(%s, %s, %L, 100, ''Cash'')', c1, inv, (today - 1)::text), 'PT400', '%date%');        -- before the invoice date
  perform estimator_test.fails(format('select estimator.record_payment(%s, %s, %L, 1416.01, ''Cash'')', c1, inv, today::text), 'PT409', '%more than the balance%');
  r := estimator.record_payment(c1, inv, today, 500, 'UPI', 'ref-1', 'first');
  perform estimator_test.eq(r->>'status', 'partial', 'status partial after 500');
  perform estimator_test.eq((r->>'paid_amount')::numeric, 500::numeric, 'paid 500');
  perform estimator_test.eq((r->>'balance')::numeric, 916::numeric, 'balance 916');
  p1 := (r->'payments'->0->>'id')::bigint;
  perform estimator_test.fails(format('select estimator.record_payment(%s, %s, %L, 916.01, ''Cash'')', c1, inv, today::text), 'PT409', null);
  r := estimator.record_payment(c1, inv, today, 916, 'Cash');
  perform estimator_test.eq(r->>'status', 'paid', 'status paid at the full amount');
  perform estimator_test.eq((r->>'is_overdue')::boolean, false, 'a paid invoice is never overdue');
  p2 := (r->'payments'->1->>'id')::bigint;
  perform estimator_test.fails(format('select estimator.record_payment(%s, %s, %L, 0.01, ''Cash'')', c1, inv, today::text), 'PT409', null);
  -- an invoice refuses to be voided while money is in
  perform estimator_test.fails(format('select estimator.void_invoice(%s, %s, %L, ''oops'')', c1, inv, (select updated_at from estimator.invoices where id = inv)), 'PT409', '%money received%');
  -- reversal: reason needed, a user cannot, once only, a reversal cannot be reversed
  perform estimator_test.fails(format('select estimator.void_payment(%s, %s, '''')', c1, p1), 'PT400', null);
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.void_payment(%s, %s, ''no'')', c1, p1), 'PT403', null);
  perform estimator_test.as_user(estimator_test.u('m1'));
  r := estimator.void_payment(c1, p1, 'cheque bounced');
  perform estimator_test.eq((r->>'paid_amount')::numeric, 916::numeric, 'after the reversal 916 is paid');
  perform estimator_test.eq(r->>'status', 'partial', 'status goes back to partial');
  perform estimator_test.eq(jsonb_array_length(r->'payments'), 3, 'the payment is not deleted: 2 payments + 1 reversal line');
  perform estimator_test.eq((select count(*) from jsonb_array_elements(r->'payments') x where (x->>'amount')::numeric < 0), 1::bigint, 'one negative line');
  perform estimator_test.eq((select (x->>'reversed')::boolean from jsonb_array_elements(r->'payments') x where (x->>'id')::bigint = p1), true, 'the payment shows as reversed');
  perform estimator_test.eq((select x->>'void_reason' from jsonb_array_elements(r->'payments') x where (x->>'id')::bigint = p1), 'cheque bounced', 'with the reason');
  perform estimator_test.fails(format('select estimator.void_payment(%s, %s, ''again'')', c1, p1), 'PT409', '%already reversed%');
  perform estimator_test.fails(format('select estimator.void_payment(%s, %s, ''x'')', c1, (select id from estimator.invoice_payments where reversal_of = p1)), 'PT409', '%cannot be reversed%');
  -- the table: a reversal needs its target and a note, a payment cannot be negative, nobody edits or deletes a payment
  perform estimator_test.fails(format('update estimator.invoice_payments set amount = 1 where id = %s', p2), '42501', null);
  perform estimator_test.fails(format('delete from estimator.invoice_payments where id = %s', p2), '42501', null);
  perform estimator_test.as_owner();
  perform estimator_test.fails(format('insert into estimator.invoice_payments (company_id, invoice_id, paid_on, amount, mode) values (%s, %s, current_date, -5, ''Cash'')', c1, inv), '23514', null);
  perform estimator_test.fails(format('insert into estimator.invoice_payments (company_id, invoice_id, paid_on, amount, mode, reversal_of, note) values (%s, %s, current_date, -916, ''Cash'', %s, ''second reversal'')', c1, inv, p1), '23505', null);
  -- the invoice 'updated_at' moved with every payment (a stale editor gets a 409)
  perform estimator_test.ok((select updated_at from estimator.invoices where id = inv) > (select created_at from estimator.invoices where id = inv), 'a payment bumps the invoice updated_at');
  -- user cannot see the payments; audit has them
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where action = 'record_payment' and entity_id = inv::text), 'record_payment audited');
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where action = 'void_payment' and entity_id = inv::text and detail->>'reason' = 'cheque bounced'), 'void_payment audited with the reason');
  perform estimator_test.put('pay1', p1::text);
  perform estimator_test.put('pay2', p2::text);
end $$;

-- ── 3.3 void the invoice (needs net 0), number kept, quote back to won, a new number, restore ──
do $$
declare c1 bigint := estimator_test.g('c1'); inv bigint := estimator_test.g('inv1'); qid bigint := estimator_test.g('q_inv1'); r jsonb; q jsonb; inv2 jsonb; fy text := estimator.fy_of(estimator.today_ist());
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator.void_payment(c1, estimator_test.g('pay2'), 'entered twice');
  r := estimator.get_invoice(c1, inv);
  perform estimator_test.eq((r->>'paid_amount')::numeric, 0::numeric, 'all payments reversed: net 0');
  perform estimator_test.fails(format('select estimator.void_invoice(%s, %s, %L, '''')', c1, inv, r->>'updated_at'), 'PT400', null);
  perform estimator_test.fails(format('select estimator.void_invoice(%s, %s, %L, ''x'')', c1, inv, '2020-01-01T00:00:00+00'), 'PT409', '%Someone else%');
  r := estimator.void_invoice(c1, inv, (r->>'updated_at')::timestamptz, 'customer cancelled');
  perform estimator_test.eq(r->>'status', 'void', 'invoice is void');
  perform estimator_test.eq(r->>'invoice_no', 'INV/' || fy || '/0001', 'the number stays on the voided invoice');
  perform estimator_test.eq(estimator.get_quote(c1, qid)->>'status', 'won', 'the quote went back to won');
  perform estimator_test.fails(format('select estimator.record_payment(%s, %s, %L, 1, ''Cash'')', c1, inv, estimator.today_ist()::text), 'PT409', '%void invoice%');
  perform estimator_test.fails(format('select estimator.void_payment(%s, %s, ''x'')', c1, estimator_test.g('pay1')), 'PT409', null);
  perform estimator_test.fails(format('select estimator.update_invoice(%s, %s, %L, current_date, '''')', c1, inv, r->>'updated_at'), 'PT409', '%void invoice%');
  -- a new invoice for the same quote gets the NEXT number
  q := estimator.get_quote(c1, qid);
  inv2 := estimator.create_invoice_from_quote(c1, qid, (q->>'updated_at')::timestamptz);
  perform estimator_test.eq(inv2->>'invoice_no', 'INV/' || fy || '/0002', 'a voided number is never reused');
  -- the old void invoice cannot be restored while another is live; administrator only
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.fails(format('select estimator.restore_invoice(%s, %s, %L)', c1, inv, (select updated_at from estimator.invoices where id = inv)), 'PT403', null);
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.fails(format('select estimator.restore_invoice(%s, %s, %L)', c1, inv, (select updated_at from estimator.invoices where id = inv)), 'PT409', null);
  -- void the second one, restore the first (quote unchanged since): works and the quote is invoiced again
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator.void_invoice(c1, (inv2->>'id')::bigint, (inv2->>'updated_at')::timestamptz, 'test');
  perform estimator_test.as_user(estimator_test.u('admin'));
  r := estimator.restore_invoice(c1, inv, (select updated_at from estimator.invoices where id = inv));
  perform estimator_test.eq(r->>'status', 'unpaid', 'restored invoice is unpaid again');
  perform estimator_test.eq(estimator.get_quote(c1, qid)->>'status', 'invoiced', 'quote invoiced again');
  perform estimator_test.eq(r->>'invoice_no', 'INV/' || fy || '/0001', 'number kept');
  -- void it again, change the quote (a manager edits a won quote), then restore must refuse
  perform estimator_test.as_user(estimator_test.u('m1'));
  r := estimator.void_invoice(c1, inv, (r->>'updated_at')::timestamptz, 'again');
  q := estimator.get_quote(c1, qid);
  q := estimator.save_quote(c1, qid, (q->>'updated_at')::timestamptz, estimator_test.requote(q, '{"freight":50}'))->'quote';
  perform estimator_test.eq(q->>'status', 'won', 'a manager may edit a won quote that has no live invoice');
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.fails(format('select estimator.restore_invoice(%s, %s, %L)', c1, inv, (select updated_at from estimator.invoices where id = inv)), 'PT409', '%quote changed%');
  perform estimator_test.as_owner();
end $$;

-- ── 3.4 financial year rollover (31 March -> 1 April, IST) and date order ───
do $$
declare q1 jsonb; q2 jsonb; q3 jsonb; q4 jsonb; q5 jsonb; i jsonb; c2 bigint := estimator_test.g('c2');
begin
  perform estimator_test.eq(estimator.fy_of('2026-03-31'), '2025-26', '31 March belongs to 2025-26');
  perform estimator_test.eq(estimator.fy_of('2026-04-01'), '2026-27', '1 April starts 2026-27');
  perform estimator_test.eq(estimator.fy_of('2027-03-31'), '2026-27', '31 March 2027 is still 2026-27');
  perform estimator_test.eq(estimator.fy_of('2099-12-31'), '2099-00', 'century edge');
  perform estimator_test.eq(estimator.ist_date('2026-03-31 18:29:59+00'), '2026-03-31'::date, '23:59:59 IST is still 31 March');
  perform estimator_test.eq(estimator.ist_date('2026-03-31 18:30:00+00'), '2026-04-01'::date, '00:00:00 IST is 1 April');
  perform estimator_test.eq(estimator.fy_of(estimator.ist_date('2027-03-31 20:00:00+00')), '2027-28', 'a call at 20:00 UTC on 31 March 2027 (= 01:30 IST on 1 April) lands in 2027-28');

  q1 := estimator_test.won_quote(c2, 'm2', 1, '2026-03-30');
  q2 := estimator_test.won_quote(c2, 'm2', 1, '2026-03-30');
  q3 := estimator_test.won_quote(c2, 'm2', 1, '2026-03-30');
  q4 := estimator_test.won_quote(c2, 'm2', 1, '2026-03-30');
  q5 := estimator_test.won_quote(c2, 'm2', 1, '2026-03-30');
  perform estimator_test.as_user(estimator_test.u('m2'));
  i := estimator.create_invoice_from_quote(c2, (q1->>'id')::bigint, (q1->>'updated_at')::timestamptz, '2026-03-31');
  perform estimator_test.eq(i->>'invoice_no', 'INV/2025-26/0001', '31 March 2026 -> 2025-26 / 0001');
  i := estimator.create_invoice_from_quote(c2, (q2->>'id')::bigint, (q2->>'updated_at')::timestamptz, '2026-04-01');
  perform estimator_test.eq(i->>'invoice_no', 'INV/2026-27/0001', '1 April 2026 -> 2026-27 restarts at 0001');
  i := estimator.create_invoice_from_quote(c2, (q3->>'id')::bigint, (q3->>'updated_at')::timestamptz, '2026-04-01');
  perform estimator_test.eq(i->>'invoice_no', 'INV/2026-27/0002', 'the same date is fine, 0002');
  -- an earlier date than the previous invoice of the same FY is refused; the other FY is separate
  perform estimator_test.fails(format('select estimator.create_invoice_from_quote(%s, %s, %L, ''2026-03-30'')', c2, q4->>'id', q4->>'updated_at'), 'PT400', '%earlier than the previous invoice%');
  i := estimator.create_invoice_from_quote(c2, (q4->>'id')::bigint, (q4->>'updated_at')::timestamptz, '2026-03-31');
  perform estimator_test.eq(i->>'invoice_no', 'INV/2025-26/0002', 'the old FY continues with 0002');
  -- before the quote date
  perform estimator_test.as_owner();
  update estimator.quotes set quote_date = '2026-04-10' where id = (q5->>'id')::bigint;
  perform estimator_test.as_user(estimator_test.u('m2'));
  perform estimator_test.fails(format('select estimator.create_invoice_from_quote(%s, %s, (select updated_at from estimator.quotes where id = %s), ''2026-04-05'')', c2, q5->>'id', q5->>'id'), 'PT400', '%before the quote date%');
  perform estimator_test.as_owner();
  -- numbers are per company: C1 is not affected
  perform estimator_test.eq((select count(*) from estimator.invoices where company_id = estimator_test.g('c2') and fy = '2025-26'), 2::bigint, 'C2 has two invoices in 2025-26');
end $$;

-- ── 3.5 overdue ─────────────────────────────────────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c2'); q jsonb; inv jsonb; v jsonb; today date := estimator.today_ist();
begin
  q := estimator_test.won_quote(c1, 'm2', 1, today - 40);
  perform estimator_test.as_user(estimator_test.u('m2'));
  inv := estimator.create_invoice_from_quote(c1, (q->>'id')::bigint, (q->>'updated_at')::timestamptz, today - 30, today - 10);
  perform estimator_test.eq((inv->>'is_overdue')::boolean, true, 'due 10 days ago and unpaid -> overdue');
  perform estimator_test.eq((inv->>'overdue_days')::int, 10, 'overdue by 10 days');
  perform estimator_test.eq(inv->>'status', 'unpaid', 'overdue is not a status');
  v := estimator.record_payment(c1, (inv->>'id')::bigint, today - 5, 10, 'Cash');
  perform estimator_test.eq((v->>'is_overdue')::boolean, true, 'part paid and past due is overdue');
  v := estimator.update_invoice(c1, (inv->>'id')::bigint, (v->>'updated_at')::timestamptz, today + 1, 'extended');
  perform estimator_test.eq((v->>'is_overdue')::boolean, false, 'a later due date clears overdue');
  perform estimator_test.eq(v->>'note', 'extended', 'note updated');
  perform estimator_test.fails(format('select estimator.update_invoice(%s, %s, %L, %L, '''')', c1, inv->>'id', v->>'updated_at', (today - 40)::text), 'PT400', '%due date%');
  perform estimator_test.fails(format('select estimator.update_invoice(%s, %s, %L, %L, '''')', c1, inv->>'id', inv->>'updated_at', (today + 3)::text), 'PT409', '%Someone else%');
  perform estimator_test.as_owner();
end $$;

-- ── 3.6 purchase orders ─────────────────────────────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); p1 bigint := estimator_test.g('c1_p1'); b1 bigint := estimator_test.g('c1_b1'); p10 bigint := estimator_test.g('c1_p10');
  q jsonb; po jsonb; v_in jsonb; fy text := estimator.fy_of(estimator.today_ist()); v_poid bigint; r jsonb; v_item bigint; v_ts timestamptz;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  v_in := jsonb_build_object('title', 'PO test', 'customer_name', 'C', 'boms', jsonb_build_array(
      jsonb_build_object('name', 'A', 'qty', 2, 'items', jsonb_build_array(jsonb_build_object('product_id', p1, 'brand_id', b1, 'qty', 4), jsonb_build_object('product_id', p10, 'brand_id', b1, 'qty', 1.5))),
      jsonb_build_object('name', 'B', 'qty', 3, 'items', jsonb_build_array(jsonb_build_object('product_id', p1, 'brand_id', b1, 'qty', 1)))));
  q := estimator.save_quote(c1, null, null, v_in)->'quote';
  -- a user: no PO, no PO rows
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.create_po_from_quote(%s, %s)', c1, q->>'id'), 'PT403', null);
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.purchase_orders'), 0::bigint, 'user sees no PO');
  perform estimator_test.as_user(estimator_test.u('m1'));
  po := estimator.create_po_from_quote(c1, (q->>'id')::bigint);        -- from a draft quote is allowed (the prototype asks "are you sure")
  v_poid := (po->>'id')::bigint;
  perform estimator_test.eq(po->>'po_no', 'PO/' || fy || '/0001', 'first PO number');
  perform estimator_test.eq(po->>'status', 'pending', 'pending');
  perform estimator_test.eq(jsonb_array_length(po->'items'), 2, 'lines are consolidated by product + brand + cost');
  perform estimator_test.eq((select (x->>'qty')::numeric from jsonb_array_elements(po->'items') x where (x->>'product_id')::bigint = p1), 11::numeric, 'P1: 4 x 2 + 1 x 3 = 11');
  perform estimator_test.eq((select (x->>'qty')::numeric from jsonb_array_elements(po->'items') x where (x->>'product_id')::bigint = p10), 3::numeric, 'P10: 1.5 x 2 = 3');
  perform estimator_test.eq((select (x->>'unit_cost')::numeric from jsonb_array_elements(po->'items') x where (x->>'product_id')::bigint = p1), 100::numeric, 'frozen purchase rate');
  perform estimator_test.fails(format('select estimator.create_po_from_quote(%s, %s)', c1, q->>'id'), 'PT409', '%already has a purchase order%');
  perform estimator_test.fails(format('select estimator.create_po_from_quote(%s, 999999999)', c1), 'PT404', null);
  -- receiving moves the status
  select (x->>'id')::bigint into v_item from jsonb_array_elements(po->'items') x where (x->>'product_id')::bigint = p1;
  perform estimator_test.eq(estimator_test.affected(format('update estimator.po_items set received_qty = 5, vendor = ''Acme'', po_note = ''hi'' where id = %s', v_item)), 1::bigint, 'M1 receives goods');
  perform estimator_test.eq(estimator.get_purchase_order(c1, v_poid)->>'status', 'partial', 'partly received -> partial');
  perform estimator_test.fails(format('update estimator.po_items set qty = 1 where id = %s', v_item), '42501', null);
  perform estimator_test.fails(format('update estimator.purchase_orders set quote_changed = false where id = %s', v_poid), '42501', null);
  perform estimator_test.fails(format('select estimator.void_purchase_order(%s, %s, %L, ''x'')', c1, v_poid, estimator.get_purchase_order(c1, v_poid)->>'updated_at'), 'PT409', '%received%');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.po_items set received_qty = qty where po_id = %s', v_poid)), 2::bigint, 'receive everything');
  perform estimator_test.eq(estimator.get_purchase_order(c1, v_poid)->>'status', 'complete', 'all received -> complete');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.po_items set received_qty = 0 where po_id = %s', v_poid)), 2::bigint, 'undo the receipt');
  perform estimator_test.eq(estimator.get_purchase_order(c1, v_poid)->>'status', 'pending', 'nothing received -> pending again');
  -- the quote changes after the PO was made: the PO is flagged, "reviewed" clears it
  q := estimator.get_quote(c1, (q->>'id')::bigint);
  q := estimator.save_quote(c1, (q->>'id')::bigint, (q->>'updated_at')::timestamptz, estimator_test.requote(q, '{"title":"title only"}'))->'quote';
  perform estimator_test.eq((estimator.get_purchase_order(c1, v_poid)->>'quote_changed')::boolean, false, 'a change that does not touch the lines does not flag the PO');
  v_in := estimator_test.requote(q);
  v_in := jsonb_set(v_in, '{boms,0,items,0,qty}', '5');
  q := estimator.save_quote(c1, (q->>'id')::bigint, (q->>'updated_at')::timestamptz, v_in)->'quote';
  perform estimator_test.eq((estimator.get_purchase_order(c1, v_poid)->>'quote_changed')::boolean, true, 'a changed quantity flags the PO "quote changed"');
  perform estimator_test.eq((select (x->>'qty')::numeric from jsonb_array_elements(estimator.get_purchase_order(c1, v_poid)->'items') x where (x->>'product_id')::bigint = p1), 11::numeric, 'the PO keeps its own quantities');
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.po_mark_reviewed(%s, %s, now())', c1, v_poid), 'PT403', null);
  perform estimator_test.as_user(estimator_test.u('m1'));
  r := estimator.get_purchase_order(c1, v_poid);
  perform estimator_test.fails(format('select estimator.po_mark_reviewed(%s, %s, %L)', c1, v_poid, '2020-01-01T00:00:00+00'), 'PT409', null);
  r := estimator.po_mark_reviewed(c1, v_poid, (r->>'updated_at')::timestamptz);
  perform estimator_test.eq((r->>'quote_changed')::boolean, false, 'reviewed clears the flag');
  -- cancel, keep the number, a new PO is the next number
  perform estimator_test.fails(format('select estimator.void_purchase_order(%s, %s, %L, '''')', c1, v_poid, r->>'updated_at'), 'PT400', null);
  r := estimator.void_purchase_order(c1, v_poid, (r->>'updated_at')::timestamptz, 'ordered by mistake');
  perform estimator_test.ok(r->>'void_at' is not null and r->>'po_no' = 'PO/' || fy || '/0001', 'PO cancelled, number kept');
  po := estimator.create_po_from_quote(c1, (q->>'id')::bigint);
  perform estimator_test.eq(po->>'po_no', 'PO/' || fy || '/0002', 'the next PO gets the next number');
end $$;

-- ── 3.7 voiding a quote takes its unpaid invoice and its PO with it; paid / received blocks it; restore brings them back ──
do $$
declare c1 bigint := estimator_test.g('c1'); q jsonb; inv jsonb; po jsonb; r jsonb; qid bigint; today date := estimator.today_ist();
begin
  q := estimator_test.won_quote(c1, 'm1', 2);
  qid := (q->>'id')::bigint;
  inv := estimator.create_invoice_from_quote(c1, qid, (q->>'updated_at')::timestamptz);
  po := estimator.create_po_from_quote(c1, qid);
  q := estimator.get_quote(c1, qid);
  -- money in: refused
  perform estimator.record_payment(c1, (inv->>'id')::bigint, today, 10, 'Cash');
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''void'', ''cancel'')', c1, qid, q->>'updated_at'), 'PT409', '%payments%');
  perform estimator.void_payment(c1, (select id from estimator.invoice_payments where invoice_id = (inv->>'id')::bigint and amount > 0), 'back');
  -- goods in: refused
  perform estimator_test.eq(estimator_test.affected(format('update estimator.po_items set received_qty = 1 where po_id = %s', po->>'id')), 1::bigint, 'receive one');
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''void'', ''cancel'')', c1, qid, q->>'updated_at'), 'PT409', '%received%');
  perform estimator_test.eq(estimator_test.affected(format('update estimator.po_items set received_qty = 0 where po_id = %s', po->>'id')), 1::bigint, 'undo');
  q := estimator.get_quote(c1, qid);
  r := estimator.set_quote_status(c1, qid, (q->>'updated_at')::timestamptz, 'void', 'customer withdrew');
  perform estimator_test.eq(r->>'status', 'void', 'quote voided');
  perform estimator_test.eq(r->>'prev_status', 'invoiced', 'it remembers it was invoiced');
  perform estimator_test.ok((select void_at is not null and voided_with_quote = qid from estimator.invoices where id = (inv->>'id')::bigint), 'its unpaid invoice was voided with it');
  perform estimator_test.ok((select void_at is not null and voided_with_quote = qid from estimator.purchase_orders where id = (po->>'id')::bigint), 'its purchase order was voided with it');
  perform estimator_test.eq((select void_reason from estimator.invoices where id = (inv->>'id')::bigint), 'Quote ' || (q->>'qno') || ' voided: customer withdrew', 'the invoice void reason names the quote');
  perform estimator_test.fails(format('select estimator.restore_invoice(%s, %s, now())', c1, inv->>'id'), 'PT403', null);
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.fails(format('select estimator.restore_invoice(%s, %s, %L)', c1, inv->>'id', (select updated_at from estimator.invoices where id = (inv->>'id')::bigint)), 'PT409', '%Restore the quote%');
  r := estimator.restore_quote(c1, qid, (r->>'updated_at')::timestamptz);
  perform estimator_test.eq(r->>'status', 'invoiced', 'restore: back to invoiced');
  perform estimator_test.ok((select void_at is null from estimator.invoices where id = (inv->>'id')::bigint), 'the invoice came back');
  perform estimator_test.ok((select void_at is null from estimator.purchase_orders where id = (po->>'id')::bigint), 'the purchase order came back');
  perform estimator_test.as_owner();
end $$;

-- ── 3.8 dashboard figures equal the lists; role views ───────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); d jsonb; v numeric; n bigint;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  d := estimator.dashboard(c1);
  select coalesce(sum(payable), 0), count(*) into v, n from estimator.quotes where company_id = c1 and status in ('won', 'invoiced');
  perform estimator_test.eq((d->'quotes'->>'won_value')::numeric, v, 'won value = won + invoiced');
  perform estimator_test.eq((d->'quotes'->>'won_count')::bigint, n, 'won count');
  select coalesce(sum(payable), 0), count(*) into v, n from estimator.quotes where company_id = c1 and status in ('draft', 'sent');
  perform estimator_test.eq((d->'quotes'->>'pipeline_value')::numeric, v, 'pipeline = draft + sent');
  perform estimator_test.eq((d->'quotes'->>'open_count')::bigint, n, 'open count');
  select count(*) into n from estimator.quotes where company_id = c1 and status <> 'void';
  perform estimator_test.eq((d->'quotes'->>'total')::bigint, n, 'void quotes are ignored in the total');
  select coalesce(sum(payable), 0) into v from estimator.quotes where company_id = c1 and status in ('won', 'invoiced');
  perform estimator_test.eq((select sum((x->>'value')::numeric) from jsonb_array_elements(d->'quotes'->'won_by_month') x), v, 'won by month adds up to the won value (all won today)');
  perform estimator_test.eq(jsonb_array_length(d->'quotes'->'won_by_month'), 12, '12 months');
  perform estimator_test.eq(d->'quotes'->'won_by_month'->11->>'month', to_char(estimator.today_ist(), 'YYYY-MM'), 'the last month is this month (IST)');
  perform estimator_test.ok(d ? 'avg_markup_pct', 'manager gets the average markup');
  perform estimator_test.eq((d->'invoices'->>'count')::bigint, (select count(*) from estimator.v_invoices where company_id = c1 and status <> 'void'), 'invoice count');
  perform estimator_test.eq((d->'invoices'->>'pending_amount')::numeric, (select coalesce(sum(balance), 0) from estimator.v_invoices where company_id = c1 and status in ('unpaid', 'partial')), 'pending amount');
  perform estimator_test.eq((d->'invoices'->>'overdue_count')::bigint, (select count(*) from estimator.v_invoices where company_id = c1 and is_overdue), 'overdue count');
  perform estimator_test.as_user(estimator_test.u('u1'));
  d := estimator.dashboard(c1);
  perform estimator_test.ok(not (d ? 'avg_markup_pct') and not (d ? 'invoices'), 'a user gets quote figures without markup or invoices');
  perform estimator_test.ok(position('cost' in d::text) = 0, 'no cost word anywhere in the user dashboard');
  perform estimator_test.fails(format('select estimator.dashboard(%s)', estimator_test.g('c2')), 'PT403', null);
  perform estimator_test.as_owner();
  -- an empty company answers zeros, not errors
  insert into estimator.companies (name, is_test) values ('ZZ TEST empty', true);
  insert into estimator.user_companies (user_id, company_id) select estimator_test.u('u1'), id from estimator.companies where name = 'ZZ TEST empty';
  perform estimator_test.as_user(estimator_test.u('u1'));
  d := estimator.dashboard((select id from estimator.companies where name = 'ZZ TEST empty'));
  perform estimator_test.eq((d->'quotes'->>'total')::int, 0, 'empty company: zero quotes');
  perform estimator_test.eq((d->'quotes'->>'win_rate')::int, 0, 'win rate 0, no division error');
  perform estimator_test.as_owner();
end $$;

-- ── 3.9 the audit detail of invoice, payment, PO and restore actions carries the human numbers and the customer ──
do $$
declare c1 bigint := estimator_test.g('c1'); q jsonb; inv jsonb; po jsonb; r jsonb; v_n text; v_no text; pay bigint; today date := estimator.today_ist();
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  q := estimator.save_quote(c1, null, null, estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1'), 3, '{"customer_name":"Audit Buyer"}'))->'quote';
  q := estimator.set_quote_status(c1, (q->>'id')::bigint, (q->>'updated_at')::timestamptz, 'won');
  inv := estimator.create_invoice_from_quote(c1, (q->>'id')::bigint, (q->>'updated_at')::timestamptz);
  r := estimator.record_payment(c1, (inv->>'id')::bigint, today, 50, 'Cash');
  pay := (r->'payments'->0->>'id')::bigint;
  r := estimator.void_payment(c1, pay, 'wrong');
  r := estimator.void_invoice(c1, (inv->>'id')::bigint, (r->>'updated_at')::timestamptz, 'test');
  perform estimator_test.as_user(estimator_test.u('admin'));
  r := estimator.restore_invoice(c1, (inv->>'id')::bigint, (select updated_at from estimator.invoices where id = (inv->>'id')::bigint));
  perform estimator_test.as_user(estimator_test.u('m1'));
  po := estimator.create_po_from_quote(c1, (q->>'id')::bigint);
  po := estimator.po_mark_reviewed(c1, (po->>'id')::bigint, (po->>'updated_at')::timestamptz);
  po := estimator.void_purchase_order(c1, (po->>'id')::bigint, (po->>'updated_at')::timestamptz, 'test');
  perform estimator_test.as_owner();
  v_n := q->>'qno'; v_no := inv->>'invoice_no';
  perform estimator_test.eq((select count(*) from estimator.audit_log where entity = 'invoice' and entity_id = inv->>'id'
      and action in ('create_invoice', 'record_payment', 'void_payment', 'void_invoice', 'restore_invoice')), 5::bigint, 'five invoice events');
  perform estimator_test.ok(not exists (select 1 from estimator.audit_log where entity = 'invoice' and entity_id = inv->>'id'
      and action in ('create_invoice', 'record_payment', 'void_payment', 'void_invoice', 'restore_invoice')
      and not coalesce(detail->>'invoice_no' = v_no and detail->>'qno' = v_n and detail->>'customer' = 'Audit Buyer', false)), 'every invoice / payment / restore event carries invoice_no, qno and the customer');
  perform estimator_test.eq((select count(*) from estimator.audit_log where entity = 'purchase_order' and entity_id = po->>'id' and action in ('create_po', 'po_reviewed', 'void_po')), 3::bigint, 'three PO events');
  perform estimator_test.ok(not exists (select 1 from estimator.audit_log where entity = 'purchase_order' and entity_id = po->>'id' and action in ('create_po', 'po_reviewed', 'void_po')
      and not coalesce(detail->>'po_no' = po->>'po_no' and detail->>'qno' = v_n and detail->>'customer' = 'Audit Buyer', false)), 'every PO event carries po_no, qno and the customer');
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where entity = 'invoices' and entity_id = inv->>'id' and action = 'update'
      and detail->'_ref'->>'invoice_no' = v_no and detail->'_ref'->>'customer' = 'Audit Buyer'), 'the row diff of the invoice carries _ref (invoice_no, customer)');
end $$;
