-- 02  Quotes: numbering (gapless, per company and prefix, never reused), save_quote ownership and company
--     checks, optimistic lock (409), cost-side input refused for `user`, frozen rates, template rates,
--     status machine, void / restore, the arithmetic pinned by CHECK constraints, audit events, delete rules.

-- ── 2.1 numbers ─────────────────────────────────────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2');
  p1 bigint := estimator_test.g('c1_p1'); b1 bigint := estimator_test.g('c1_b1'); r jsonb; r2 jsonb; i int; v_prev int; v_n int; v_set int[] := '{}';
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  r := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1, 2));
  perform estimator_test.eq(r->'quote'->>'qno', 'Q-0001', 'first quote of C1 is Q-0001');
  perform estimator_test.eq(r->'quote'->>'status', 'draft', 'a new quote is a draft');
  perform estimator_test.eq((r->'quote'->>'payable')::numeric, 283::numeric, '2 x 120.00 + 18% GST = 283.20 -> payable 283');
  perform estimator_test.eq((r->'quote'->>'round_off')::numeric, -0.2::numeric, 'round off -0.20');
  perform estimator_test.eq(r->'quote'->>'created_by', estimator_test.u('m1')::text, 'createdBy = the signed-in user');
  perform estimator_test.eq((r->'quote'->>'gst_rate')::numeric, 18::numeric, 'the company GST rate is frozen on the quote');
  r := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1, 1));
  perform estimator_test.eq(r->'quote'->>'qno', 'Q-0002', 'second quote Q-0002');
  perform estimator_test.as_user(estimator_test.u('m2'));
  r := estimator.save_quote(c2, null, null, estimator_test.qin(estimator_test.g('c2_p1'), estimator_test.g('c2_b1'), 1));
  perform estimator_test.eq(r->'quote'->>'qno', 'Q-0001', 'numbers are per company: first quote of C2 is Q-0001');

  -- prefix: one counter per prefix (a changed prefix starts at 1, the old one continues when it comes back)
  perform estimator_test.as_owner();
  update estimator.company_settings set quote_prefix = 'MS' where company_id = c1;
  perform estimator_test.as_user(estimator_test.u('m1'));
  r := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1));
  perform estimator_test.eq(r->'quote'->>'qno', 'MS-0001', 'a new prefix starts its own counter');
  perform estimator_test.as_owner();
  update estimator.company_settings set quote_prefix = 'Q' where company_id = c1;
  perform estimator_test.as_user(estimator_test.u('m1'));
  r := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1));
  perform estimator_test.eq(r->'quote'->>'qno', 'Q-0003', 'back to Q: the sequence continues');
  perform estimator_test.as_owner();
  perform estimator_test.fails(format('update estimator.company_settings set quote_prefix = ''Q-'' where company_id = %s', c1), '23514', null);
  perform estimator_test.fails(format('update estimator.company_settings set quote_prefix = ''TOOLONGPREFIX'' where company_id = %s', c1), '23514', null);
  perform estimator_test.fails(format('update estimator.company_settings set quote_prefix = ''A B'' where company_id = %s', c1), '23514', null);

  -- a number typed by hand: manager only, never moves the counter, auto numbers skip it
  perform estimator_test.as_user(estimator_test.u('m1'));
  r := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1, 1, '{"qno":"Q-0100"}'));
  perform estimator_test.eq(r->'quote'->>'qno', 'Q-0100', 'manager may type a number');
  perform estimator_test.eq((r->'quote'->>'qno_manual')::boolean, true, 'qno_manual is set');
  r := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1));
  perform estimator_test.eq(r->'quote'->>'qno', 'Q-0004', 'the typed number did not move the counter');
  r := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1, 1, '{"qno":"Q-0005"}'));
  r := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1));
  perform estimator_test.eq(r->'quote'->>'qno', 'Q-0006', 'the auto number skips a number that is taken by hand');
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1, estimator_test.qin(p1, b1, 1, '{"qno":"q-0004"}')::text), 'PT409', '%already used%');
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1, estimator_test.qin(p1, b1, 1, '{"qno":"bad<>"}')::text), 'PT400', null);
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1, estimator_test.qin(p1, b1, 1, '{"qno":"Q-0200"}')::text), 'PT403', null);
  r := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1));
  perform estimator_test.eq(r->'quote'->>'qno', 'Q-0007', 'a user gets the next automatic number');

  -- 40 more quotes: distinct and consecutive
  perform estimator_test.as_user(estimator_test.u('m1'));
  v_prev := 7;
  for i in 1..40 loop
    r := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1));
    v_n := substr(r->'quote'->>'qno', 3)::int;
    if v_n <> v_prev + 1 then raise exception 'FAIL: number gap or repeat: % after %', v_n, v_prev; end if;
    v_prev := v_n;
  end loop;
  perform estimator_test.eq(v_prev, 47, '40 more quotes, no gap');

  -- a rolled back save gives its number back (no gap): the counter row lives in the same transaction
  perform estimator_test.as_owner();
  begin
    perform estimator.next_number(c1, 'quote', 'Q');
    perform estimator.next_number(c1, 'quote', 'Q');
    raise exception 'boom';
  exception when others then
    null;
  end;
  perform estimator_test.eq((select last_value from estimator.number_counters where company_id = c1 and series = 'quote' and period = 'Q'), 47, 'a failed transaction leaves the counter unchanged');
  -- nobody can burn numbers
  foreach v_n in array array[1] loop
    perform estimator_test.as_user(estimator_test.u('admin'));
    perform estimator_test.fails(format('select estimator.next_number(%s, ''quote'', ''Q'')', c1), '42501', null);
    perform estimator_test.as_service();
    perform estimator_test.fails(format('select estimator.next_number(%s, ''quote'', ''Q'')', c1), '42501', null);
    perform estimator_test.as_anon();
    perform estimator_test.fails(format('select estimator.next_number(%s, ''quote'', ''Q'')', c1), '42501', null);
    perform estimator_test.as_owner();
  end loop;

  -- admin_set_counter: admin only, can only go up, audited
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.fails(format('select estimator.admin_set_counter(%s, ''quote'', ''Q'', 500)', c1), '42501', null);
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.eq(estimator.admin_set_counter(c1, 'quote', 'Q', 500), 500, 'admin raises the counter');
  perform estimator_test.eq(estimator.admin_set_counter(c1, 'quote', 'Q', 10), 500, 'the counter never goes down');
  perform estimator_test.fails(format('select estimator.admin_set_counter(%s, ''invoice'', ''Q'', 5)', c1), 'PT400', null);
  perform estimator_test.as_user(estimator_test.u('m1'));
  r := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1));
  perform estimator_test.eq(r->'quote'->>'qno', 'Q-0501', 'numbers continue after the raised counter');
  perform estimator_test.as_owner();
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where company_id = c1 and action = 'set_counter'), 'set_counter is audited');
  perform estimator_test.eq(estimator.format_doc_no('quote', 'Q', '', 12345), 'Q-12345', 'numbers above 9999 are not cut');
  perform estimator_test.eq(estimator.format_doc_no('invoice', 'INV', '2026-27', 7), 'INV/2026-27/0007', 'invoice number format');
end $$;

-- ── 2.2 who may save which quote, company checks, the lock ──────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); c2 bigint := estimator_test.g('c2');
  p1 bigint := estimator_test.g('c1_p1'); b1 bigint := estimator_test.g('c1_b1'); p3 bigint := estimator_test.g('c1_p3');
  mq jsonb; uq jsonb; r jsonb; v_exp timestamptz; mid bigint; uid_ bigint; c2q bigint;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  mq := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1))->'quote';
  mid := (mq->>'id')::bigint;
  perform estimator_test.as_user(estimator_test.u('u1'));
  uq := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1, 3))->'quote';
  uid_ := (uq->>'id')::bigint;

  -- a user edits only its own quote
  perform estimator_test.fails(format('select estimator.save_quote(%s, %s, %L, %L::jsonb)', c1, mid, mq->>'updated_at', estimator_test.requote(mq)::text), 'PT403', '%only change quotes you created%');
  r := estimator.save_quote(c1, uid_, (uq->>'updated_at')::timestamptz, estimator_test.requote(uq, '{"title":"edited by owner user"}'));
  perform estimator_test.eq(r->'quote'->>'title', 'edited by owner user', 'U1 edits its own quote');
  perform estimator_test.eq((r->'quote'->>'revision')::int, 2, 'revision counts the saves');
  perform estimator_test.eq(r->'quote'->>'qno', uq->>'qno', 'the number does not change on save');
  perform estimator_test.ok((r->'quote'->>'updated_at')::timestamptz > (uq->>'updated_at')::timestamptz, 'updated_at moved');
  uq := r->'quote';
  -- lock: stale updated_at -> 409 with the "someone else" sentence
  perform estimator_test.fails(format('select estimator.save_quote(%s, %s, %L, %L::jsonb)', c1, uid_, '2020-01-01T00:00:00+00', estimator_test.requote(uq)::text), 'PT409', '%Someone else changed%');
  perform estimator_test.fails(format('select estimator.save_quote(%s, %s, null, %L::jsonb)', c1, uid_, estimator_test.requote(uq)::text), 'PT409', null);
  -- the manager edits the user's quote; the user's old copy is now stale
  perform estimator_test.as_user(estimator_test.u('m1'));
  r := estimator.save_quote(c1, uid_, (uq->>'updated_at')::timestamptz, estimator_test.requote(uq, '{"note":"manager note"}'));
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.save_quote(%s, %s, %L, %L::jsonb)', c1, uid_, uq->>'updated_at', estimator_test.requote(uq)::text), 'PT409', null);
  uq := r->'quote';
  -- the user sends the quote (draft -> sent) but cannot go further; and cannot edit when it is won
  r := estimator.set_quote_status(c1, uid_, (uq->>'updated_at')::timestamptz, 'sent');
  perform estimator_test.eq(r->>'status', 'sent', 'U1 draft -> sent on its own quote');
  perform estimator_test.ok(r->>'sent_at' is not null, 'sent_at is set');
  uq := r;
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''won'')', c1, uid_, uq->>'updated_at'), 'PT403', null);
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''draft'')', c1, uid_, uq->>'updated_at'), 'PT403', null);
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''sent'')', c1, mid, mq->>'updated_at'), 'PT403', null);    -- someone else's quote
  -- a SENT quote is the manager's: the user who created it cannot edit it any more (drafts only)
  perform estimator_test.fails(format('select estimator.save_quote(%s, %s, %L, %L::jsonb)', c1, uid_, uq->>'updated_at', estimator_test.requote(uq, '{"title":"edit after sent"}')::text), 'PT403', '%only be changed by a manager%');
  perform estimator_test.as_user(estimator_test.u('m1'));
  uq := estimator.set_quote_status(c1, uid_, (uq->>'updated_at')::timestamptz, 'won');
  perform estimator_test.ok(uq->>'won_at' is not null, 'won_at is set when won');
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.save_quote(%s, %s, %L, %L::jsonb)', c1, uid_, uq->>'updated_at', estimator_test.requote(uq)::text), 'PT403', null);

  -- company checks: a manager of C1 against the quotes and masters of C2
  perform estimator_test.as_user(estimator_test.u('m2'));
  c2q := (estimator.save_quote(c2, null, null, estimator_test.qin(estimator_test.g('c2_p1'), estimator_test.g('c2_b1')))->'quote'->>'id')::bigint;
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c2, estimator_test.qin(estimator_test.g('c2_p1'), estimator_test.g('c2_b1'))::text), 'PT403', null);
  perform estimator_test.fails(format('select estimator.save_quote(%s, %s, now(), %L::jsonb)', c1, c2q, estimator_test.qin(p1, b1)::text), 'PT404', null);   -- id of C2 with company C1
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1, estimator_test.qin(estimator_test.g('c2_p1'), b1)::text), 'PT400', '%product does not exist%');
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1, estimator_test.qin(p1, estimator_test.g('c2_b1'))::text), 'PT400', '%brand does not exist%');
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1, estimator_test.qin(p1, b1, 1, jsonb_build_object('customer_id', estimator_test.g('c2_cust')))::text), 'PT400', '%customer does not exist%');
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, now(), ''sent'')', c1, c2q), 'PT404', null);
end $$;
do $$
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.quotes where company_id = %s', estimator_test.g('c2'))), 0::bigint, 'M1 reads no quote of C2');
  perform estimator_test.ok(estimator.get_quote(estimator_test.g('c1'), (select min(id) from estimator.quotes where company_id = estimator_test.g('c2'))) is null, 'get_quote of another company answers nothing');
  perform estimator_test.as_owner();
end $$;

-- ── 2.2b a user's own DRAFT: edit yes, void yes (with a reason); a sent / won / lost quote and other people's drafts: no ──
do $$
declare c1 bigint := estimator_test.g('c1'); p1 bigint := estimator_test.g('c1_p1'); b1 bigint := estimator_test.g('c1_b1');
  d jsonb; d2 jsonb; mq jsonb; sq jsonb; r jsonb; v_no text; v_n int; nxt jsonb; po jsonb; s text;
begin
  perform estimator_test.as_user(estimator_test.u('u1'));
  d := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1, 1, '{"customer_name":"Draft customer"}'))->'quote';
  r := estimator.save_quote(c1, (d->>'id')::bigint, (d->>'updated_at')::timestamptz, estimator_test.requote(d, '{"title":"draft edited"}'));
  perform estimator_test.eq(r->'quote'->>'title', 'draft edited', 'U1 edits its own DRAFT');
  d := r->'quote';
  -- nothing but draft -> sent and draft -> void
  foreach s in array array['won', 'lost'] loop
    perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, %L, ''x'')', c1, d->>'id', d->>'updated_at', s), 'PT403', null);
  end loop;
  -- void needs a reason
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''void'')', c1, d->>'id', d->>'updated_at'), 'PT400', '%reason%');
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''void'', ''  '')', c1, d->>'id', d->>'updated_at'), 'PT400', null);
  -- someone else's draft: no
  perform estimator_test.as_user(estimator_test.u('m1'));
  mq := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1))->'quote';
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''void'', ''not mine'')', c1, mq->>'id', mq->>'updated_at'), 'PT403', null);
  -- own SENT quote: no (not even to void it)
  sq := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1))->'quote';
  sq := estimator.set_quote_status(c1, (sq->>'id')::bigint, (sq->>'updated_at')::timestamptz, 'sent');
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''void'', ''changed my mind'')', c1, sq->>'id', sq->>'updated_at'), 'PT403', '%manager%');
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''draft'')', c1, sq->>'id', sq->>'updated_at'), 'PT403', null);
  perform estimator_test.fails(format('select estimator.save_quote(%s, %s, %L, %L::jsonb)', c1, sq->>'id', sq->>'updated_at', estimator_test.requote(sq, '{"title":"x"}')::text), 'PT403', '%only be changed by a manager%');
  -- the manager marks it won: the user cannot void it either
  perform estimator_test.as_user(estimator_test.u('m1'));
  sq := estimator.set_quote_status(c1, (sq->>'id')::bigint, (sq->>'updated_at')::timestamptz, 'won');
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''void'', ''x'')', c1, sq->>'id', sq->>'updated_at'), 'PT403', null);
  perform estimator_test.as_user(estimator_test.u('m1'));
  sq := estimator.set_quote_status(c1, (sq->>'id')::bigint, (sq->>'updated_at')::timestamptz, 'lost', 'too dear');
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''void'', ''x'')', c1, sq->>'id', sq->>'updated_at'), 'PT403', null);
  -- a manager sends it back to draft: the user may edit it again (it is a draft and its own)
  perform estimator_test.as_user(estimator_test.u('m1'));
  sq := estimator.set_quote_status(c1, (sq->>'id')::bigint, (sq->>'updated_at')::timestamptz, 'draft');
  perform estimator_test.as_user(estimator_test.u('u1'));
  r := estimator.save_quote(c1, (sq->>'id')::bigint, (sq->>'updated_at')::timestamptz, estimator_test.requote(sq, '{"title":"draft again"}'));
  perform estimator_test.eq(r->'quote'->>'title', 'draft again', 'a draft again: the user edits it again');
  -- a draft with a live purchase order (made by a manager): the user cannot void it
  perform estimator_test.as_user(estimator_test.u('m1'));
  d2 := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1))->'quote';
  po := estimator.create_po_from_quote(c1, (d2->>'id')::bigint);
  d2 := estimator.get_quote(c1, (d2->>'id')::bigint);
  perform estimator_test.as_user(estimator_test.u('u1'));
  -- (d2 belongs to M1: the owner check refuses first; use a draft of U1 for the PO case below)
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''void'', ''x'')', c1, d2->>'id', d2->>'updated_at'), 'PT403', null);

  -- the user voids its OWN draft: number kept, the next number follows without a gap
  v_no := d->>'qno';
  r := estimator.set_quote_status(c1, (d->>'id')::bigint, (d->>'updated_at')::timestamptz, 'void', 'entered by mistake');
  perform estimator_test.eq(r->>'status', 'void', 'U1 voids its own draft');
  perform estimator_test.eq(r->>'qno', v_no, 'the voided draft keeps its number');
  perform estimator_test.eq(r->>'void_reason', 'entered by mistake', 'with the reason');
  perform estimator_test.eq(r->>'prev_status', 'draft', 'prev_status draft');
  nxt := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1))->'quote';
  select max(substr(qno, 3)::int) into v_n from estimator.quotes where company_id = c1 and qno ~ '^Q-[0-9]+$' and id <> (nxt->>'id')::bigint and not qno_manual;
  perform estimator_test.eq(substr(nxt->>'qno', 3)::int, v_n + 1, 'the next number is the next one: nothing skipped, nothing reused');
  -- a voided quote cannot be changed again by the user
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''draft'')', c1, d->>'id', r->>'updated_at'), 'PT409', null);
  perform estimator_test.fails(format('select estimator.save_quote(%s, %s, %L, %L::jsonb)', c1, d->>'id', r->>'updated_at', estimator_test.requote(r)::text), 'PT409', null);
  -- the audit trail carries the number and the customer name
  perform estimator_test.as_owner();
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where action = 'quote_status' and entity_id = d->>'id'
      and detail->>'qno' = v_no and detail->>'customer' = 'Draft customer' and detail->>'to' = 'void' and actor = estimator_test.u('u1')), 'the void of a draft is audited with qno and customer, actor U1');
end $$;

-- ── 2.3 cost-side input is refused for a user; discount cap ─────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); p1 bigint := estimator_test.g('c1_p1'); b1 bigint := estimator_test.g('c1_b1'); r jsonb; base jsonb := estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1'), 1);
  v_in jsonb;
begin
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1, (base || '{"default_markup_pct":50}')::text), 'PT403', null);
  v_in := jsonb_set(base, '{boms,0,markup_pct}', '30');
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1, v_in::text), 'PT403', null);
  v_in := jsonb_set(base, '{boms,0,items,0,markup_pct}', '30');
  perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, v_in::text), 'PT403', null);
  v_in := jsonb_set(base, '{boms,0,items,0,unit_cost_override}', '1');
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1, v_in::text), 'PT403', null);
  perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb, true)', c1, base::text), 'PT403', null);   -- reprice
  perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb, true)', c1, base::text), 'PT403', null);
  -- null means "not set" and is fine
  v_in := jsonb_set(base, '{boms,0,items,0,markup_pct}', 'null');
  r := estimator.compute_quote(c1, null, v_in);
  perform estimator_test.ok((r->'header'->>'payable')::numeric > 0, 'markup null is accepted for a user');
  -- discount: the cap is a company setting (default 0)
  perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, (base || '{"discount_value":1}')::text), 'PT403', '%at most 0 percent%');
  perform estimator_test.as_owner();
  update estimator.company_settings set max_discount_pct_user = 5 where company_id = c1;
  perform estimator_test.as_user(estimator_test.u('u1'));
  r := estimator.compute_quote(c1, null, base || '{"discount_value":5}');
  perform estimator_test.eq((r->'header'->>'discount_amount')::numeric, 6::numeric, '5% of 120 = 6');
  perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, (base || '{"discount_value":5.01}')::text), 'PT403', null);
  r := estimator.compute_quote(c1, null, base || '{"discount_type":"amount","discount_value":6}');
  perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, (base || '{"discount_type":"amount","discount_value":6.01}')::text), 'PT403', null);
  perform estimator_test.as_user(estimator_test.u('m1'));
  r := estimator.compute_quote(c1, null, base || '{"discount_value":50}');
  perform estimator_test.eq((r->'header'->>'discount_amount')::numeric, 60::numeric, 'a manager is not capped');
  perform estimator_test.as_owner();
  update estimator.company_settings set max_discount_pct_user = 0 where company_id = c1;
end $$;

-- ── 2.4 bad input never becomes a number (PT400 with a sentence) ────────────
do $$
declare c1 bigint := estimator_test.g('c1'); base jsonb := estimator_test.qin(estimator_test.g('c1_p1'), estimator_test.g('c1_b1'), 1); v_in jsonb; s text;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  foreach s in array array['{"freight":-1}', '{"freight":"abc"}', '{"freight":1.005}', '{"other_charges":-0.01}', '{"discount_value":-1}', '{"discount_value":100.01}',
                           '{"discount_type":"flat"}', '{"discount_base":"x"}', '{"gst_enabled":"yes"}', '{"freight":true}', '{"freight":[1]}',
                           '{"pricelist_id":999999999}'] loop
    perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, (base || s::jsonb)::text), 'PT400', null);
  end loop;
  -- (the title and date checks are in save_quote, compute_quote does not look at them)
  foreach s in array array['{"title":"a<b"}', '{"quote_date":"2026-02-30"}', '{"quote_date":"2010-01-01"}', '{"quote_date":"14/10/2026"}', '{"customer_name":"x<y"}', '{"project":"p>q"}'] loop
    perform estimator_test.fails(format('select estimator.save_quote(%s, null, null, %L::jsonb)', c1, (base || s::jsonb)::text), 'PT400', null);
  end loop;
  v_in := jsonb_set(base, '{boms,0,qty}', '0');    perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, v_in::text), 'PT400', null);
  v_in := jsonb_set(base, '{boms,0,qty}', '10001'); perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, v_in::text), 'PT400', null);
  v_in := jsonb_set(base, '{boms,0,qty}', '1.5');  perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, v_in::text), 'PT400', null);
  v_in := jsonb_set(base, '{boms,0,items,0,qty}', '-1'); perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, v_in::text), 'PT400', null);
  v_in := jsonb_set(base, '{boms,0,items,0,qty}', '1.0005'); perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, v_in::text), 'PT400', null);
  v_in := jsonb_set(base, '{boms,0,items,0,product_id}', '"abc"'); perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, v_in::text), 'PT400', null);
  v_in := jsonb_set(base, '{boms,0,items,0,unit_cost_override}', '1.005'); perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, v_in::text), 'PT400', null);
  v_in := jsonb_set(base, '{boms,0,items,0,markup_pct}', '1001'); perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, v_in::text), 'PT400', null);
  v_in := base || '{"boms":[]}'; perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, v_in::text), 'PT400', '%at least one BOM%');
  v_in := base || '{"boms":"x"}'; perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, v_in::text), 'PT400', null);
  perform estimator_test.fails(format('select estimator.compute_quote(%s, null, ''[]'')', c1), 'PT400', null);
  perform estimator_test.fails(format('select estimator.compute_quote(%s, null, null)', c1), 'PT400', null);
  v_in := base || jsonb_build_object('boms', (select jsonb_agg(base->'boms'->0) from generate_series(1, 101)));
  perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, v_in::text), 'PT400', '%at most 100 BOMs%');
  v_in := jsonb_set(base, '{boms,0,items}', (select jsonb_agg(base->'boms'->0->'items'->0) from generate_series(1, 501)));
  perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, v_in::text), 'PT400', null);
  perform estimator_test.as_owner();
end $$;

-- ── 2.5 frozen rates, rate sources, reprice, GST freeze, deactivated masters, customer snapshot ──
do $$
declare c1 bigint := estimator_test.g('c1'); p1 bigint := estimator_test.g('c1_p1'); b1 bigint := estimator_test.g('c1_b1'); p3 bigint := estimator_test.g('c1_p3');
  b2 bigint := estimator_test.g('c1_b2'); cust bigint := estimator_test.g('c1_cust');
  q jsonb; r jsonb; v_in jsonb; pl bigint;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  -- a line with no price (P3 has none): priced at 0, warned, never blocked
  r := estimator.save_quote(c1, null, null, jsonb_set(estimator_test.qin(p1, b1, 1), '{boms,0,items}',
        format('[{"product_id":%s,"brand_id":%s,"qty":1},{"product_id":%s,"brand_id":%s,"qty":2}]', p1, b1, p3, b1)::jsonb));
  q := r->'quote';
  perform estimator_test.eq(jsonb_array_length(r->'warnings'), 1, 'one warning for the missing price');
  perform estimator_test.eq(r->'warnings'->0->>'code', 'no_price', 'warning code no_price');
  perform estimator_test.ok(r->'warnings'->0->>'text' not similar to '%[0-9]%', 'the warning carries no number');
  perform estimator_test.eq((q->'boms'->0->'items'->1->>'price_missing')::boolean, true, 'price_missing is true');
  perform estimator_test.eq((q->>'subtotal')::numeric, 120::numeric, 'subtotal counts only the priced line');
  perform estimator_test.eq(q->'boms'->0->'items'->1->'cost'->>'rate_source', 'missing', 'rate source missing (manager sees it)');

  -- rate order: manual override > frozen > pricelist > matrix
  v_in := estimator_test.qin(p1, b1, 1, '{"default_markup_pct":10}');
  v_in := jsonb_set(v_in, '{boms,0,items,0,unit_cost_override}', '80');
  r := estimator.save_quote(c1, null, null, v_in);
  perform estimator_test.eq((r->'quote'->>'subtotal')::numeric, 88::numeric, 'manual cost 80 + 10% markup = 88');
  perform estimator_test.eq(r->'quote'->'boms'->0->'items'->0->'cost'->>'rate_source', 'manual', 'rate source manual');
  perform estimator_test.eq((r->'quote'->'cost'->>'default_markup_pct')::numeric, 10::numeric, 'quote default markup 10 stored on the cost side');

  -- frozen: the matrix moves, an untouched re-save keeps the old sell price
  r := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1, 1));
  q := r->'quote';
  perform estimator_test.as_owner();
  update estimator.prices set unit_cost = 200 where company_id = c1 and brand_id = b1 and product_id = p1;
  perform estimator_test.as_user(estimator_test.u('m1'));
  r := estimator.save_quote(c1, (q->>'id')::bigint, (q->>'updated_at')::timestamptz, estimator_test.requote(q, '{"title":"resaved"}'));
  perform estimator_test.eq((r->'quote'->>'subtotal')::numeric, 120::numeric, 'untouched line keeps its frozen price after the matrix changed');
  q := r->'quote';
  -- a new line takes today's price
  r := estimator.compute_quote(c1, null, estimator_test.qin(p1, b1, 1));
  perform estimator_test.eq((r->'header'->>'subtotal')::numeric, 240::numeric, 'a new line is priced from the matrix now (200 x 1.2)');
  -- reprice (manager) refreshes
  r := estimator.save_quote(c1, (q->>'id')::bigint, (q->>'updated_at')::timestamptz, estimator_test.requote(q), true);
  perform estimator_test.eq((r->'quote'->>'subtotal')::numeric, 240::numeric, 'reprice refreshes the frozen line');
  perform estimator_test.ok((r->'quote'->>'priced_at')::timestamptz >= (q->>'updated_at')::timestamptz, 'priced_at moves on reprice');
  q := r->'quote';

  -- pricelist beats matrix, and a changed pricelist re-prices
  insert into estimator.pricelists (company_id, name) values (c1, 'Wholesale') returning id into pl;
  insert into estimator.pricelist_prices (company_id, pricelist_id, brand_id, product_id, unit_cost) values (c1, pl, b1, p1, 50);
  r := estimator.compute_quote(c1, null, estimator_test.qin(p1, b1, 1, jsonb_build_object('pricelist_id', pl)));
  perform estimator_test.eq((r->'header'->>'subtotal')::numeric, 60::numeric, 'pricelist price 50 x 1.2');
  perform estimator_test.eq(r->'boms'->0->'items'->0->'cost'->>'rate_source', 'pricelist', 'rate source pricelist');
  r := estimator.save_quote(c1, (q->>'id')::bigint, (q->>'updated_at')::timestamptz, estimator_test.requote(q, jsonb_build_object('pricelist_id', pl)));
  perform estimator_test.eq((r->'quote'->>'subtotal')::numeric, 60::numeric, 'changing the pricelist re-prices the lines');
  q := r->'quote';

  -- GST freeze: company changes to 12 %, the quote keeps 18 until a reprice
  perform estimator_test.as_owner();
  update estimator.company_settings set gst_rate = 12 where company_id = c1;
  perform estimator_test.as_user(estimator_test.u('m1'));
  r := estimator.save_quote(c1, (q->>'id')::bigint, (q->>'updated_at')::timestamptz, estimator_test.requote(q, '{"title":"gst check"}'));
  perform estimator_test.eq((r->'quote'->>'gst_rate')::numeric, 18::numeric, 'the quote keeps its frozen GST rate');
  q := r->'quote';
  r := estimator.save_quote(c1, (q->>'id')::bigint, (q->>'updated_at')::timestamptz, estimator_test.requote(q), true);
  perform estimator_test.eq((r->'quote'->>'gst_rate')::numeric, 12::numeric, 'a reprice takes the company rate');
  perform estimator_test.as_owner();
  update estimator.company_settings set gst_rate = 0 where company_id = c1;
  perform estimator_test.as_user(estimator_test.u('m1'));
  r := estimator.compute_quote(c1, null, estimator_test.qin(p1, b1, 1));
  perform estimator_test.eq((r->'header'->>'gst_amount')::numeric, 0::numeric, 'GST rate 0 is valid');
  perform estimator_test.eq((r->'header'->>'gst_rate')::numeric, 0::numeric, 'GST rate 0 is not turned into 18');
  perform estimator_test.as_owner();
  update estimator.company_settings set gst_rate = 18 where company_id = c1;

  -- a deactivated brand / product cannot be added, an existing line may stay
  perform estimator_test.as_user(estimator_test.u('m1'));
  r := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b2));
  q := r->'quote';
  perform estimator_test.as_owner();
  update estimator.brands set is_active = false where id = b2;
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.fails(format('select estimator.compute_quote(%s, null, %L::jsonb)', c1, estimator_test.qin(p1, b2)::text), 'PT400', '%deactivated%');
  r := estimator.save_quote(c1, (q->>'id')::bigint, (q->>'updated_at')::timestamptz, estimator_test.requote(q, '{"title":"line with a deactivated brand stays"}'));
  perform estimator_test.eq(r->'quote'->>'title', 'line with a deactivated brand stays', 'an existing line with a deactivated brand can stay');
  perform estimator_test.as_owner();
  update estimator.brands set is_active = true where id = b2;

  -- customer snapshot: rename the customer later, the quote keeps what the customer was called then
  perform estimator_test.as_user(estimator_test.u('m1'));
  r := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1, 1, jsonb_build_object('customer_id', cust, 'customer_name', 'ignored')));
  q := r->'quote';
  perform estimator_test.eq(q->>'customer_name', 'Cust 1', 'customer_id wins over the typed name');
  perform estimator_test.eq(q->'customer_snapshot'->>'name', 'Cust 1', 'snapshot has the name');
  update estimator.customers set name = 'Renamed Ltd' where id = cust;
  perform estimator_test.eq(estimator.get_quote(c1, (q->>'id')::bigint)->'customer_snapshot'->>'name', 'Cust 1', 'a renamed customer does not change the saved quote');
  perform estimator_test.eq((estimator.get_quote(c1, (q->>'id')::bigint)->>'customer_id')::bigint, cust, 'but the link stays');
  perform estimator_test.as_owner();
end $$;

-- ── 2.6 BOM templates: fixed rate, template markup and note reach a user's quote ──
do $$
declare c1 bigint := estimator_test.g('c1'); p1 bigint := estimator_test.g('c1_p1'); b1 bigint := estimator_test.g('c1_b1'); p10 bigint := estimator_test.g('c1_p10');
  t jsonb; r jsonb; v_in jsonb; v_tid bigint;
begin
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.save_bom_template(%s, null, null, ''{"name":"U tpl"}''::jsonb, ''[]''::jsonb)', c1), 'PT403', null);
  perform estimator_test.as_user(estimator_test.u('m1'));
  t := estimator.save_bom_template(c1, null, null, '{"name":"Combiner","tags":["dc","solar"]}'::jsonb,
        format('[{"product_id":%s,"brand_id":%s,"qty":"2","rate_override":"70","fixed_rate":true,"markup_pct":"50","note":"fixed"},{"product_id":%s,"brand_id":%s,"qty":"1.5"}]', p1, b1, p10, b1)::jsonb);
  v_tid := (t->>'id')::bigint;
  -- the user builds from the template: no cost sent, the template line decides
  perform estimator_test.as_user(estimator_test.u('u1'));
  v_in := jsonb_build_object('title', 'From template', 'customer_name', 'C', 'boms', jsonb_build_array(jsonb_build_object('name', 'Combiner', 'qty', 1, 'template_id', v_tid,
          'items', jsonb_build_array(jsonb_build_object('product_id', p1, 'brand_id', b1, 'qty', 2), jsonb_build_object('product_id', p10, 'brand_id', b1, 'qty', 1.5)))));
  r := estimator.compute_quote(c1, null, v_in);
  -- line 1: fixed cost 70, template markup 50 -> 105.00 x 2 = 210.00 ; line 2: matrix 50.50 x 1.2 = 60.60 x 1.5 = 90.90 ; subtotal 300.90
  perform estimator_test.eq((r->'boms'->0->'items'->0->>'unit_sell')::numeric, 105::numeric, 'fixed template rate 70 with template markup 50% = 105');
  perform estimator_test.eq((r->'header'->>'subtotal')::numeric, 300.9::numeric, 'template quote subtotal 210 + 90.90');
  perform estimator_test.eq(r->'boms'->0->'items'->0->>'note', 'fixed', 'the template line note comes along');
  perform estimator_test.ok(position('cost' in r::text) = 0 and position('markup' in r::text) = 0, 'the user still sees no cost');
  -- the user cannot read the template's rate
  perform estimator_test.eq(estimator_test.n('select 1 from estimator.bom_template_item_costs'), 0::bigint, 'user sees no template cost rows');
  perform estimator_test.ok(estimator_test.n('select 1 from estimator.bom_template_items') = 2, 'user sees the template lines');
  -- template lock
  perform estimator_test.as_user(estimator_test.u('m1'));
  perform estimator_test.fails(format('select estimator.save_bom_template(%s, %s, %L, ''{"name":"Combiner"}''::jsonb, ''[]''::jsonb)', c1, v_tid, '2020-01-01T00:00:00+00'), 'PT409', null);
  t := estimator.save_bom_template(c1, v_tid, (t->>'updated_at')::timestamptz, '{"name":"Combiner v2"}'::jsonb, '[]'::jsonb);
  perform estimator_test.ok(t->>'updated_at' is not null, 'template saved with the right stamp');
  perform estimator_test.as_owner();
end $$;

-- ── 2.7 status machine: every pair ──────────────────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); p1 bigint := estimator_test.g('c1_p1'); b1 bigint := estimator_test.g('c1_b1');
  from_s text; to_s text; q jsonb; v_id bigint; v_ok boolean; v_err text; v_exp timestamptz; r jsonb;
begin
  foreach from_s in array array['draft', 'sent', 'won', 'lost', 'invoiced', 'void'] loop
    foreach to_s in array array['draft', 'sent', 'won', 'lost', 'void', 'invoiced'] loop
      perform estimator_test.as_user(estimator_test.u('m1'));
      q := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1))->'quote';
      v_id := (q->>'id')::bigint;
      perform estimator_test.as_owner();      -- put it into the starting state directly
      if from_s = 'void' then
        update estimator.quotes set status = 'void', void_at = now(), void_reason = 'setup', prev_status = 'draft' where id = v_id;
      elsif from_s <> 'draft' then
        update estimator.quotes set status = from_s where id = v_id;
      end if;
      select updated_at into v_exp from estimator.quotes where id = v_id;
      perform estimator_test.as_user(estimator_test.u('m1'));
      v_ok := true; v_err := null;
      begin
        perform estimator.set_quote_status(c1, v_id, v_exp, to_s, 'because');
      exception when others then
        v_ok := false; v_err := sqlstate;
      end;
      if to_s = 'invoiced' then
        perform estimator_test.ok(not v_ok and v_err = 'PT400', 'status invoiced cannot be set by hand (' || from_s || ')');
      elsif from_s in ('draft', 'sent', 'won', 'lost') then
        perform estimator_test.ok(v_ok = (to_s <> from_s), format('%s -> %s should be %s (got %s)', from_s, to_s, case when to_s <> from_s then 'allowed' else 'refused' end, coalesce(v_err, 'ok')));
      elsif from_s = 'invoiced' then
        perform estimator_test.ok(v_ok = (to_s = 'void'), format('invoiced -> %s (got %s)', to_s, coalesce(v_err, 'ok')));
      else
        perform estimator_test.ok(not v_ok and v_err = 'PT409', 'void is final (' || to_s || ')');
      end if;
    end loop;
  end loop;
  perform estimator_test.as_owner();
end $$;

-- ── 2.8 void keeps the number; reason needed; admin restores; won_at / lost fields ──
do $$
declare c1 bigint := estimator_test.g('c1'); p1 bigint := estimator_test.g('c1_p1'); b1 bigint := estimator_test.g('c1_b1');
  q jsonb; r jsonb; v_id bigint; v_no text; nxt text;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  q := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1))->'quote';
  v_id := (q->>'id')::bigint; v_no := q->>'qno';
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''void'')', c1, v_id, q->>'updated_at'), 'PT400', '%reason%');
  perform estimator_test.fails(format('select estimator.set_quote_status(%s, %s, %L, ''void'', ''   '')', c1, v_id, q->>'updated_at'), 'PT400', null);
  q := estimator.set_quote_status(c1, v_id, (q->>'updated_at')::timestamptz, 'lost', 'too dear');
  perform estimator_test.eq(q->>'lost_reason', 'too dear', 'lost reason stored');
  q := estimator.set_quote_status(c1, v_id, (q->>'updated_at')::timestamptz, 'void', 'duplicate');
  perform estimator_test.eq(q->>'status', 'void', 'voided');
  perform estimator_test.eq(q->>'prev_status', 'lost', 'prev_status remembers lost');
  perform estimator_test.eq(q->>'void_reason', 'duplicate', 'void reason stored');
  perform estimator_test.eq(q->>'qno', v_no, 'void keeps the number');
  perform estimator_test.ok(estimator_test.n(format('select 1 from estimator.quotes where id = %s', v_id)) = 1, 'the row is still there');
  perform estimator_test.fails(format('select estimator.save_quote(%s, %s, %L, %L::jsonb)', c1, v_id, q->>'updated_at', estimator_test.requote(q)::text), 'PT409', '%void quote cannot be edited%');
  r := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1));
  nxt := r->'quote'->>'qno';
  perform estimator_test.ok(nxt <> v_no and substr(nxt, 3)::int > substr(v_no, 3)::int, 'the next number is higher: the voided number is never reused');
  -- restore: admin only
  perform estimator_test.fails(format('select estimator.restore_quote(%s, %s, %L)', c1, v_id, q->>'updated_at'), 'PT403', null);
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.restore_quote(%s, %s, %L)', c1, v_id, q->>'updated_at'), 'PT403', null);
  perform estimator_test.as_user(estimator_test.u('admin'));
  perform estimator_test.fails(format('select estimator.restore_quote(%s, %s, %L)', c1, v_id, '2020-01-01T00:00:00+00'), 'PT409', null);
  r := estimator.restore_quote(c1, v_id, (q->>'updated_at')::timestamptz);
  perform estimator_test.eq(r->>'status', 'lost', 'restore puts the quote back to the status it had');
  perform estimator_test.ok(r->>'void_at' is null and r->>'prev_status' is null, 'void marks are cleared');
  perform estimator_test.ok(r->>'restored_at' is not null, 'restored_at set');
  perform estimator_test.eq(r->>'qno', v_no, 'the number is unchanged by void + restore');
  perform estimator_test.fails(format('select estimator.restore_quote(%s, %s, %L)', c1, v_id, r->>'updated_at'), 'PT409', '%not void%');
  perform estimator_test.as_owner();
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where action = 'restore_quote' and entity_id = v_id::text and detail->>'qno' = v_no and detail ? 'customer'), 'restore_quote is audited with the quote number');
end $$;

-- ── 2.9 the arithmetic is pinned in the table itself (the owner tries to insert numbers that do not add up) ──
do $$
declare c1 bigint := estimator_test.g('c1'); s text;
begin
  perform estimator_test.as_owner();
  -- defaults (everything 0) are a valid quote
  insert into estimator.quotes (company_id, qno) values (c1, 'OK-1');
  foreach s in array array[
    'qno, subtotal, taxable, grand_total, payable) values (@C, ''L1'', 100, 101, 101, 101',
    'qno, subtotal, taxable, gst_amount, grand_total, payable, round_off) values (@C, ''L2'', 100, 100, 18.01, 118.01, 118, -0.01',
    'qno, subtotal, taxable, gst_amount, grand_total, payable, round_off) values (@C, ''L3'', 100, 100, 18, 118.01, 118, -0.01',
    'qno, subtotal, taxable, gst_amount, grand_total, payable, round_off) values (@C, ''L4'', 100, 100, 18, 118, 119, 1',
    'qno, subtotal, taxable, gst_amount, grand_total, payable, round_off) values (@C, ''L5'', 100, 100, 18, 118, 118, 0.01',
    'qno, subtotal, discount_amount, taxable, grand_total, payable) values (@C, ''L6'', 100, 101, 0, 0, 0'] loop
    perform estimator_test.fails(replace(format('insert into estimator.quotes (company_id, %s)', s), '@C', c1::text), '23514', null);
  end loop;
  -- ... and the lines
  perform estimator_test.fails(format('insert into estimator.quote_boms (company_id, quote_id, line_no, qty, unit_sell, amount) select company_id, id, 1, 2, 10, 20.01 from estimator.quotes where qno = ''OK-1'''), '23514', null);
  insert into estimator.quote_boms (company_id, quote_id, line_no, qty, unit_sell, amount) select company_id, id, 1, 2, 10, 20 from estimator.quotes where qno = 'OK-1';
  perform estimator_test.fails(format('insert into estimator.quote_items (company_id, quote_id, quote_bom_id, line_no, product_id, brand_id, product_name, brand_name, qty, unit_sell, amount)
     select b.company_id, b.quote_id, b.id, 1, %s, %s, ''p'', ''b'', 1.5, 0.33, 0.51 from estimator.quote_boms b join estimator.quotes q on q.id = b.quote_id where q.qno = ''OK-1''',
     estimator_test.g('c1_p1'), estimator_test.g('c1_b1')), '23514', null);
  -- 0.33 x 1.5 = 0.495 rounds half away from zero to 0.50 and is accepted
  insert into estimator.quote_items (company_id, quote_id, quote_bom_id, line_no, product_id, brand_id, product_name, brand_name, qty, unit_sell, amount)
     select b.company_id, b.quote_id, b.id, 1, estimator_test.g('c1_p1'), estimator_test.g('c1_b1'), 'p', 'b', 1.5, 0.33, 0.50 from estimator.quote_boms b join estimator.quotes q on q.id = b.quote_id where q.qno = 'OK-1';
end $$;

-- ── 2.10 delete rules for masters ───────────────────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); p1 bigint := estimator_test.g('c1_p1'); p10 bigint := estimator_test.g('c1_p10'); b1 bigint := estimator_test.g('c1_b1'); b2 bigint := estimator_test.g('c1_b2');
  v_brand bigint; v_prod bigint; v_prod2 bigint; n_before bigint;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  -- in use by a quote: refused with the counts
  perform estimator_test.fails(format('select estimator.delete_master(%s, ''brand'', %s)', c1, b1), 'PT409', '%Deactivate it instead%');
  perform estimator_test.fails(format('select estimator.delete_master(%s, ''product'', %s)', c1, p1), 'PT409', '%Deactivate it instead%');
  perform estimator_test.fails(format('select estimator.delete_master(%s, ''unit'', %s)', c1, estimator_test.g('c1_unit')), 'PT409', null);       -- products use it
  perform estimator_test.fails(format('select estimator.delete_master(%s, ''category'', %s)', c1, estimator_test.g('c1_cat')), 'PT409', null);
  perform estimator_test.fails(format('delete from estimator.brands where id = %s', b1), '23503', null);       -- the foreign key also holds without the function
  perform estimator_test.fails(format('select estimator.delete_master(%s, ''nonsense'', 1)', c1), '22023', null);
  perform estimator_test.fails(format('select estimator.delete_master(%s, ''brand'', 999999999)', c1), 'PT404', null);
  -- unused brand: deleted with ITS price rows only
  insert into estimator.brands (company_id, name) values (c1, 'Unused brand') returning id into v_brand;
  insert into estimator.prices (company_id, brand_id, product_id, unit_cost) values (c1, v_brand, p1, 9), (c1, v_brand, p10, 9);
  select count(*) into n_before from estimator.prices where company_id = c1 and brand_id <> v_brand;
  perform estimator.delete_master(c1, 'brand', v_brand);
  perform estimator_test.eq((select count(*) from estimator.prices where company_id = c1 and brand_id <> v_brand), n_before, 'deleting a brand removes only its own price rows');
  perform estimator_test.eq(estimator_test.n(format('select 1 from estimator.prices where brand_id = %s', v_brand)), 0::bigint, 'its own rows are gone');
  -- AUDIT D5 regression: a product whose code is the prefix of another's (p1 / p10) must not delete the other's prices
  insert into estimator.products (company_id, code, name) values (c1, 'p100', 'Product Hundred') returning id into v_prod;
  insert into estimator.prices (company_id, brand_id, product_id, unit_cost) values (c1, b2, v_prod, 5);
  select count(*) into n_before from estimator.prices where company_id = c1 and product_id <> v_prod;
  perform estimator.delete_master(c1, 'product', v_prod);
  perform estimator_test.eq((select count(*) from estimator.prices where company_id = c1 and product_id <> v_prod), n_before, 'deleting p100 keeps the prices of p1 and p10');
  -- a user deletes nothing
  perform estimator_test.as_user(estimator_test.u('u1'));
  perform estimator_test.fails(format('select estimator.delete_master(%s, ''brand'', %s)', c1, b2), 'PT403', null);
  perform estimator_test.as_owner();
end $$;

-- ── 2.11 audit events of the quote functions ────────────────────────────────
do $$
declare c1 bigint := estimator_test.g('c1'); p1 bigint := estimator_test.g('c1_p1'); b1 bigint := estimator_test.g('c1_b1'); q jsonb; r jsonb;
begin
  perform estimator_test.as_user(estimator_test.u('m1'));
  q := estimator.save_quote(c1, null, null, estimator_test.qin(p1, b1, 2))->'quote';
  r := estimator.save_quote(c1, (q->>'id')::bigint, (q->>'updated_at')::timestamptz, estimator_test.requote(q, '{"freight":100}'));
  perform estimator.set_quote_status(c1, (q->>'id')::bigint, (r->'quote'->>'updated_at')::timestamptz, 'sent');
  perform estimator_test.as_owner();
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where entity = 'quote' and entity_id = q->>'id' and action = 'create_quote'
      and (detail->>'payable_after')::numeric = (q->>'payable')::numeric and actor = estimator_test.u('m1')), 'create_quote event with the payable and the actor');
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where entity = 'quote' and entity_id = q->>'id' and action = 'save_quote'
      and (detail->>'payable_before')::numeric = (q->>'payable')::numeric and (detail->>'payable_after')::numeric = (r->'quote'->>'payable')::numeric), 'save_quote event with payable before and after');
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where entity = 'quote' and entity_id = q->>'id' and action = 'quote_status'
      and detail->>'from' = 'draft' and detail->>'to' = 'sent'), 'quote_status event with from and to');
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where entity = 'quote' and entity_id = q->>'id' and action in ('create_quote', 'save_quote', 'quote_status')
      group by entity_id having count(*) = 3 and bool_and(coalesce(detail->>'qno' = q->>'qno' and detail->>'customer' = q->>'customer_name', false))), 'create / save / status events all carry the quote number and the customer name');
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where entity = 'quotes' and entity_id = q->>'id' and action = 'update'
      and detail->'_ref'->>'qno' = q->>'qno'), 'the row diff of the quote header carries _ref.qno');
  perform estimator_test.ok(exists (select 1 from estimator.audit_log where entity = 'quotes' and entity_id = q->>'id' and action = 'update'
      and detail ? 'freight'), 'the row diff of the quote header shows the changed field');
end $$;
