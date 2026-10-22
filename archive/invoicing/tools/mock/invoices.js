'use strict';
/* invoices plugin (API_CONTRACT 3.10), admin / manager only (role user: 403 everywhere):
 *   GET invoices (status, overdue, customer_id, q, from, to, limit, offset) . GET invoices/{id}
 *   POST quotes/{id}/invoice (a WON quote; FY numbering INV/2026-27/0001, the FY follows the invoice date: 31 Mar -> 1 Apr starts a new series)
 *   PATCH invoices/{id} (due date, note) . POST invoices/{id}/payments . POST payments/{id}/void (the reversal: a payment is never deleted)
 *   POST invoices/{id}/void (refused while live payments exist; the quote goes back to won) . POST invoices/{id}/restore
 * The rules come from js/sales-utils.js (checkPayment, invoiceStatus, isOverdue, nextInvoiceNo, financialYear, restoreInvoiceCheck, quoteChangedSinceInvoice).
 * Frozen at creation: amount = the quote's payable, the totals, the customer snapshot. Invoice dates never go backwards inside a FY and are never in the future.
 * Bucket: invoices (rows with payments[] inside), counters.invoice {fy -> last seq}. Provides: invoiceLocal(inv) = the app's own invoice shape.
 */
module.exports.register = function register(api) {
  var SU = api.lib.SalesUtils;
  var route = api.route, needMgr = api.needMgr, bad = api.bad, field = api.field, notFound = api.notFound, conflict = api.conflict, str = api.str, clone = api.clone;

  api.seedCompany(function (bucket) { bucket.invoices = []; (bucket.counters = bucket.counters || {}).invoice = {}; });

  var MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card', 'Other'];
  function byId(list, id) { return list.filter(function (x) { return String(x.id) === String(id); })[0] || null; }
  /* a payment is never deleted: "void a payment" adds a REVERSAL line (negative amount, reversal_of = the payment, note = the reason) */
  function reversalLine(inv, p) { return inv.payments.filter(function (x) { return x.reversal_of !== null && x.reversal_of !== undefined && String(x.reversal_of) === String(p.id); })[0] || null; }
  function payOut(inv, p) {
    var r = reversalLine(inv, p);
    return { id: p.id, paid_on: p.paid_on, amount: p.amount, mode: p.mode, reference: p.reference, note: p.note, reversal_of: p.reversal_of === undefined ? null : p.reversal_of, reversed: !!r,
      void_at: r ? r.created_at : null, void_reason: r ? r.note : null, created_at: p.created_at, created_by: p.created_by };
  }
  function invoiceLocal(inv) {
    return { id: inv.id, qid: inv.quote_id, no: inv.invoice_no, amount: inv.amount, void: !!inv.void_at, status: inv.void_at ? 'void' : undefined, dueDate: inv.due_date,
      voidReason: inv.void_reason || '', voidedAt: inv.voided_at || '', voidedWithQuote: inv.voided_with_quote === null || inv.voided_with_quote === undefined ? undefined : inv.voided_with_quote,
      quoteSavedAt: inv.quote_saved_at, payments: inv.payments.map(function (p) { return { id: p.id, amount: p.amount, date: p.paid_on, mode: p.mode, note: p.note, reversalOf: p.reversal_of === null ? undefined : p.reversal_of }; }) };
  }
  /* THE INVOICE JSON IS FLAT (db: to_jsonb(v_invoices) + payments[]): money columns copied from the quote at creation, customer_id, seq, quote_saved_at, voided_with_quote,
     and the derived paid_amount, balance, status, is_overdue, overdue_days. No nested totals. */
  function out(inv, withPayments) {
    var l = invoiceLocal(inv), today = api.today(), od = SU.isOverdue(l, today);
    var o = { id: inv.id, quote_id: inv.quote_id, qno: inv.qno, invoice_no: inv.invoice_no, fy: inv.fy, seq: inv.seq, invoice_date: inv.invoice_date, due_date: inv.due_date,
      customer_id: inv.customer_id, customer_name: inv.customer_name, customer_snapshot: clone(inv.customer_snapshot), title: inv.title,
      subtotal: inv.subtotal, freight: inv.freight, other_charges: inv.other_charges, discount_amount: inv.discount_amount, taxable: inv.taxable, gst_rate: inv.gst_rate, gst_amount: inv.gst_amount,
      grand_total: inv.grand_total, round_off: inv.round_off, amount: inv.amount, quote_saved_at: inv.quote_saved_at, note: inv.note,
      void_at: inv.void_at, void_reason: inv.void_reason, voided_with_quote: inv.voided_with_quote === undefined ? null : inv.voided_with_quote,
      created_at: inv.created_at, created_by: inv.created_by, updated_at: inv.updated_at, updated_by: inv.updated_by,
      paid_amount: SU.invoicePaid(l), balance: SU.invoiceBalance(l), status: SU.invoiceStatus(l), is_overdue: od, overdue_days: od ? SU.overdueDays(l, today) : 0 };
    if (withPayments) o.payments = inv.payments.map(function (p) { return payOut(inv, p); });
    return o;
  }
  function mustInv(c, id) { var i = byId(api.list(c, 'invoices'), id); if (!i) throw notFound('No such invoice.'); return i; }
  function qLocal(c, inv) { var q = api.get('findQuote')(c, inv.quote_id); return q ? api.get('quoteLocal')(q) : null; }
  function allLocals(c) { return api.list(c, 'invoices').map(invoiceLocal); }
  function dateOf(v, name) {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || SU.addDays(v, 0) !== v) throw bad(name + ' must be a date (YYYY-MM-DD).', field(name, 'Must be a date.'));
    return v;
  }

  route('GET', 'invoices', function (c) {
    needMgr(c);
    var rows = api.list(c, 'invoices').map(function (i) { return out(i, false); });
    if (c.q.status) {
      if (['unpaid', 'partial', 'paid', 'void'].indexOf(c.q.status) < 0) throw bad('Unknown status: ' + c.q.status);
      rows = rows.filter(function (r) { return r.status === c.q.status; });
    }
    if (c.q.overdue === '1') rows = rows.filter(function (r) { return r.is_overdue; });
    if (c.q.customer_id) rows = rows.filter(function (r) { return String(r.customer_id) === String(c.q.customer_id); });
    if (c.q.q) { var n = String(c.q.q).toLowerCase(); rows = rows.filter(function (r) { return (r.invoice_no + ' ' + r.qno + ' ' + r.customer_name).toLowerCase().indexOf(n) >= 0; }); }
    if (c.q.from) rows = rows.filter(function (r) { return r.invoice_date >= c.q.from; });
    if (c.q.to) rows = rows.filter(function (r) { return r.invoice_date <= c.q.to; });
    rows.reverse();
    var total = rows.length, lim = Math.min(200, Math.max(1, parseInt(c.q.limit, 10) || 50)), off = Math.max(0, parseInt(c.q.offset, 10) || 0);
    return { rows: rows.slice(off, off + lim), total: total };
  });
  route('GET', 'invoices/{id}', function (c, p) { needMgr(c); return out(mustInv(c, p.id), true); });

  route('POST', 'quotes/{id}/invoice', function (c, p) {
    var u = needMgr(c), q = api.get('findQuote')(c, p.id), b = c.body;
    if (!q) throw notFound('That quote no longer exists.');
    api.checkKeys(b, ['expected_updated_at', 'invoice_date', 'due_date', 'note']);
    api.checkLock(q, b);
    var invs = api.list(c, 'invoices'), set = api.data(c).settings;
    /* db create_invoice_from_quote order: stale, live invoice, status won, total > 0, date in the future, before the quote date, due date, previous invoice of the FY */
    if (SU.liveInvoiceOf({ id: q.id }, allLocals(c))) throw conflict('This quote already has an invoice.');
    if (q.status !== 'won') throw conflict('Only a won quote can be invoiced (this one is ' + q.status + ').');
    if (!(q.payable > 0)) throw conflict('The quote total is 0, so there is nothing to invoice.');
    var date = b.invoice_date === undefined || b.invoice_date === null ? api.today() : dateOf(b.invoice_date, 'invoice_date');
    if (date > api.today()) throw bad('The invoice date cannot be in the future.', field('invoice_date', 'Not in the future.'));
    if (date < q.quote_date) throw bad('The invoice date cannot be before the quote date.', field('invoice_date', 'Not before the quote date.'));
    var due = b.due_date === undefined || b.due_date === null ? SU.addDays(date, +set.invoice_due_days) : dateOf(b.due_date, 'due_date');
    if (due < date) throw bad('The due date cannot be before the invoice date.', field('due_date', 'Not before the invoice date.'));
    var fy = SU.financialYear(date);
    var last = invs.filter(function (i) { return i.fy === fy; }).sort(function (x, y) { return y.seq - x.seq; })[0];
    if (last && date < last.invoice_date) throw bad('The invoice date cannot be earlier than the previous invoice (' + last.invoice_no + ' dated ' + last.invoice_date + ').', field('invoice_date', 'Not earlier than ' + last.invoice_date + '.'));
    var counters = api.data(c).counters.invoice;
    var n = SU.nextInvoiceNo(counters, fy, invs.map(function (i) { return { no: i.invoice_no }; }));
    counters[fy] = n.seq;
    var now = api.stampNow();
    var inv = { id: api.nextId(c, 'invoices'), quote_id: q.id, qno: q.qno, invoice_no: n.no, fy: fy, seq: n.seq, invoice_date: date, due_date: due, customer_id: q.customer_id === undefined ? null : q.customer_id,
      customer_name: q.customer_name, customer_snapshot: clone(q.customer_snapshot), title: q.title,
      subtotal: q.subtotal, freight: q.freight, other_charges: q.other_charges, discount_amount: q.discount_amount, taxable: q.taxable, gst_rate: q.gst_enabled ? q.gst_rate : 0, gst_amount: q.gst_amount,
      grand_total: q.grand_total, round_off: q.round_off, amount: q.payable, quote_saved_at: q.saved_at, note: str(b.note, 'note', 600, false).slice(0, 600), payments: [], void_at: null, void_reason: null, voided_with_quote: null,
      created_at: now, created_by: u.id, updated_at: now, updated_by: u.id };
    invs.push(inv);
    q.status = 'invoiced'; q.won_at = q.won_at || (api.today() + 'T' + new Date().toISOString().slice(11, 23) + '000+00:00'); q.updated_at = api.stampNow(); q.updated_by = u.id;
    api.audit(c, 'create_invoice', 'invoice', inv.id, { invoice_no: inv.invoice_no, quote: q.qno, qno: q.qno, customer: q.customer_name, amount: q.payable });
    return { _status: 201, body: out(inv, true) };
  });

  route('PATCH', 'invoices/{id}', function (c, p) {
    var u = needMgr(c), inv = mustInv(c, p.id), b = c.body;
    api.checkKeys(b, ['expected_updated_at', 'due_date', 'note']);
    api.checkLock(inv, b);
    if (inv.void_at) throw conflict('A void invoice cannot be changed.');
    /* db update_invoice(p_due_date, p_note): the due date is REQUIRED; a missing note clears the note */
    var d = b.due_date === undefined || b.due_date === null ? null : dateOf(b.due_date, 'due_date');
    if (d === null || d < inv.invoice_date) throw bad('The due date cannot be before the invoice date.', field('due_date', 'Not before the invoice date.'));
    inv.due_date = d; inv.note = str(b.note, 'note', 600, false).slice(0, 600);
    inv.updated_at = api.stampNow(); inv.updated_by = u.id;
    return out(inv, true);
  });

  route('POST', 'invoices/{id}/payments', function (c, p) {
    var u = needMgr(c), inv = mustInv(c, p.id), b = c.body;
    api.checkKeys(b, ['paid_on', 'amount', 'mode', 'reference', 'note']);
    /* db record_payment order: void invoice (409), amount (400), mode (400, required, no default), date (400, required), lengths (400), more than the balance (409) */
    if (inv.void_at) throw conflict('A void invoice cannot take payments.');
    var amount = typeof b.amount === 'string' && /^\d+(\.\d+)?$/.test(b.amount) ? Number(b.amount) : b.amount;
    if (typeof amount !== 'number' || !isFinite(amount) || amount <= 0 || Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) throw bad('The payment must be an amount above zero with at most 2 decimals.', field('amount', 'Enter an amount above 0.'));
    if (typeof b.mode !== 'string' || MODES.indexOf(b.mode) < 0) throw bad('Choose the payment mode: Cash, UPI, Bank Transfer, Cheque, Card or Other.', field('mode', 'Choose a mode.'));
    var on = b.paid_on === undefined || b.paid_on === null ? null : dateOf(b.paid_on, 'paid_on');
    if (on === null || on > api.today() || on < inv.invoice_date) throw bad('The payment date must be between the invoice date and today.', field('paid_on', 'Between the invoice date and today.'));
    if (String(b.reference || '').length > 80 || String(b.note || '').length > 300) throw bad('The reference or the note is too long.');
    var bal = SU.invoiceBalance(invoiceLocal(inv));
    if (SU.invoicePaid(invoiceLocal(inv)) + amount > inv.amount + 1e-9) throw conflict('That is more than the balance due (' + bal + ').');
    var now = api.stampNow();
    inv.payments.push({ id: api.nextId(c, 'payments'), invoice_id: inv.id, paid_on: on, amount: amount, mode: b.mode, reference: String(b.reference || '').trim(), note: String(b.note || '').trim(),
      reversal_of: null, created_at: now, created_by: u.id });
    inv.updated_at = now; inv.updated_by = u.id;
    api.audit(c, 'record_payment', 'invoice', inv.id, { payment_id: inv.payments[inv.payments.length - 1].id, amount: amount, mode: b.mode, invoice_no: inv.invoice_no, qno: inv.qno, customer: inv.customer_name });
    return { _status: 201, body: out(inv, true) };
  });
  route('POST', 'payments/{id}/void', function (c, p) {
    var u = needMgr(c);
    api.checkKeys(c.body, ['reason']);
    /* db void_payment order: reason (400) BEFORE the lookup (404), then void invoice, reversal, already reversed */
    var reason = typeof c.body.reason === 'string' ? c.body.reason.trim() : '';
    if (!reason) throw bad('Give a reason for reversing the payment.', field('reason', 'Required.'));
    if (reason.length > 300) throw bad('The reason is too long.', field('reason', 'At most 300 characters.'));
    var inv = null, pay = null;
    api.list(c, 'invoices').forEach(function (i) { i.payments.forEach(function (x) { if (String(x.id) === p.id) { inv = i; pay = x; } }); });
    if (!pay) throw notFound('That payment no longer exists.');
    if (inv.void_at) throw conflict('A void invoice cannot be changed.');
    if (pay.reversal_of !== null && pay.reversal_of !== undefined) throw conflict('A reversal cannot be reversed.');
    if (reversalLine(inv, pay)) throw conflict('That payment is already reversed.');
    var rid = api.nextId(c, 'payments');
    inv.payments.push({ id: rid, invoice_id: inv.id, paid_on: api.today(), amount: -pay.amount, mode: pay.mode, reference: pay.reference, note: reason, reversal_of: pay.id, created_at: api.stampNow(), created_by: u.id });
    inv.updated_at = api.stampNow(); inv.updated_by = u.id;
    api.audit(c, 'void_payment', 'invoice', inv.id, { payment_id: pay.id, reversal_id: rid, amount: pay.amount, reason: reason, invoice_no: inv.invoice_no, qno: inv.qno, customer: inv.customer_name });
    return out(inv, true);
  });

  route('POST', 'invoices/{id}/void', function (c, p) {
    var u = needMgr(c), b = c.body;
    api.checkKeys(b, ['expected_updated_at', 'reason']);
    /* db void_invoice order: reason (400), lookup (404), stale (409), already void, money received */
    var reason = typeof b.reason === 'string' ? b.reason.trim() : '';
    if (!reason) throw bad('Give a reason for voiding the invoice.', field('reason', 'Required.'));
    if (reason.length > 300) throw bad('The reason is too long.', field('reason', 'At most 300 characters.'));
    var inv = mustInv(c, p.id);
    api.checkLock(inv, b);
    if (inv.void_at) throw conflict('That invoice is already void.');
    if (SU.invoicePaid(invoiceLocal(inv)) > 0) throw conflict('This invoice has money received (' + SU.invoicePaid(invoiceLocal(inv)) + '). Reverse the payments first.');
    var now = api.stampNow();
    inv.void_at = now; inv.void_reason = reason; inv.updated_at = api.stampNow(); inv.updated_by = u.id;
    var q = api.get('findQuote')(c, inv.quote_id);
    if (q && q.status === 'invoiced') { q.status = 'won'; q.updated_at = api.stampNow(); q.updated_by = u.id; }
    api.audit(c, 'void_invoice', 'invoice', inv.id, { invoice_no: inv.invoice_no, reason: reason, qno: inv.qno, customer: inv.customer_name });
    return out(inv, true);
  });
  route('POST', 'invoices/{id}/restore', function (c, p) {
    var u = api.needAdmin(c), inv = mustInv(c, p.id);
    api.checkKeys(c.body, ['expected_updated_at']);
    api.checkLock(inv, c.body);
    /* db restore_invoice order: not void, voided with the quote, the quote is exactly won, another live invoice, the quote changed since */
    if (!inv.void_at) throw conflict('This invoice is not void.');
    if (inv.voided_with_quote !== null && inv.voided_with_quote !== undefined) throw conflict('This invoice was voided together with its quote. Restore the quote instead.');
    var q = api.get('findQuote')(c, inv.quote_id);
    if (!q || q.status !== 'won') throw conflict('The quote of this invoice is ' + (q ? q.status : 'missing') + ' (it must be won) so the invoice cannot come back.');
    if (api.list(c, 'invoices').some(function (x) { return x.quote_id === inv.quote_id && !x.void_at; })) throw conflict('Another live invoice exists for this quote.');
    if (inv.quote_saved_at !== q.saved_at) throw conflict('The quote changed after this invoice: create a new invoice instead.');
    inv.void_at = null; inv.void_reason = null; inv.updated_at = api.stampNow(); inv.updated_by = u.id;
    q.status = 'invoiced'; q.updated_at = api.stampNow(); q.updated_by = u.id;
    api.audit(c, 'restore_invoice', 'invoice', inv.id, { invoice_no: inv.invoice_no, qno: inv.qno, customer: inv.customer_name });
    return out(inv, true);
  });

  api.provide('invoiceLocal', invoiceLocal);
};
