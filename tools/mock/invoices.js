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
      voidReason: inv.void_reason || '', voidedAt: inv.voided_at || '', voidedWithQuote: inv.voided_with_quote === undefined ? undefined : inv.voided_with_quote,
      quoteSavedAt: inv.quote_saved_at, totals: inv.totals, payments: inv.payments.map(function (p) { return { id: p.id, amount: p.amount, date: p.paid_on, mode: p.mode, note: p.note, reversalOf: p.reversal_of === null ? undefined : p.reversal_of }; }) };
  }
  function out(inv, withPayments) {
    var l = invoiceLocal(inv);
    var o = { id: inv.id, quote_id: inv.quote_id, qno: inv.qno, invoice_no: inv.invoice_no, fy: inv.fy, invoice_date: inv.invoice_date, due_date: inv.due_date, customer_name: inv.customer_name,
      title: inv.title, amount: inv.amount, note: inv.note, paid_amount: SU.invoicePaid(l), balance: SU.invoiceBalance(l), status: SU.invoiceStatus(l),
      is_overdue: SU.isOverdue(l, api.today()), void_at: inv.void_at, void_reason: inv.void_reason, created_at: inv.created_at, created_by: inv.created_by, updated_at: inv.updated_at };
    if (withPayments) {
      o.customer_snapshot = clone(inv.customer_snapshot); o.totals = clone(inv.totals);
      o.payments = inv.payments.map(function (p) { return payOut(inv, p); });
    }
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
    if (c.q.customer_id) { var qs = api.list(c, 'quotes'); rows = rows.filter(function (r) { var q = byId(qs, r.quote_id); return q && String(q.customer_id) === String(c.q.customer_id); }); }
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
    if (!q) throw notFound('No such quote.');
    api.checkKeys(b, ['expected_updated_at', 'invoice_date', 'due_date', 'note']);
    api.checkLock(q, b);
    var invs = api.list(c, 'invoices'), set = api.data(c).settings;
    if (SU.liveInvoiceOf({ id: q.id }, allLocals(c))) throw conflict('This quote already has an invoice.', 'has_invoice');
    if (q.status !== 'won') throw conflict('Only a won quote can be invoiced (this one is ' + q.status + ').', 'not_won');
    if (!(q.payable > 0)) throw conflict('The quote total is 0, so there is nothing to invoice.', 'zero');
    var date = b.invoice_date === undefined ? api.today() : dateOf(b.invoice_date, 'invoice_date');
    if (date > api.today()) throw bad('The invoice date cannot be in the future.', field('invoice_date', 'Not in the future.'));
    if (date < q.quote_date) throw bad('The invoice date cannot be before the quote date.', field('invoice_date', 'Not before the quote date.'));
    var fy = SU.financialYear(date);
    var later = invs.filter(function (i) { return i.fy === fy && i.invoice_date > date; })[0];
    if (later) throw bad('An invoice dated ' + later.invoice_date + ' already exists in ' + fy + ': invoice dates cannot go backwards.', field('invoice_date', 'Not earlier than ' + later.invoice_date + '.'));
    var due = b.due_date === undefined ? SU.defaultDueDate(date, set.invoice_due_days) : dateOf(b.due_date, 'due_date');
    if (due < date) throw bad('The due date cannot be before the invoice date.', field('due_date', 'Not before the invoice date.'));
    var counters = api.data(c).counters.invoice;
    var n = SU.nextInvoiceNo(counters, fy, invs.map(function (i) { return { no: i.invoice_no }; }));
    counters[fy] = n.seq;
    var now = api.stampNow(), ql = api.get('quoteLocal')(q);
    var inv = { id: api.nextId(c, 'invoices'), quote_id: q.id, qno: q.qno, invoice_no: n.no, fy: fy, seq: n.seq, invoice_date: date, due_date: due, customer_name: q.customer_name, customer_snapshot: clone(q.customer_snapshot),
      title: q.title, amount: SU.quotePayable(ql), totals: ql.totals, note: str(b.note, 'note', 500, false), quote_saved_at: q.saved_at, payments: [], void_at: null, void_reason: null,
      created_at: now, created_by: u.id, updated_at: now, updated_by: u.id };
    invs.push(inv);
    q.status = 'invoiced'; q.updated_at = api.stampNow(); q.updated_by = u.id;
    api.audit(c, 'create_invoice', 'invoice', inv.id, { invoice_no: inv.invoice_no, amount: inv.amount });
    return { _status: 201, body: out(inv, true) };
  });

  route('PATCH', 'invoices/{id}', function (c, p) {
    var u = needMgr(c), inv = mustInv(c, p.id), b = c.body;
    api.checkKeys(b, ['expected_updated_at', 'due_date', 'note']);
    api.checkLock(inv, b);
    if (inv.void_at) throw conflict('A void invoice cannot be changed.', 'void');
    if (b.due_date !== undefined) { var d = dateOf(b.due_date, 'due_date'); if (d < inv.invoice_date) throw bad('The due date cannot be before the invoice date.', field('due_date', 'Not before the invoice date.')); inv.due_date = d; }
    if (b.note !== undefined) inv.note = str(b.note, 'note', 500, false);
    inv.updated_at = api.stampNow(); inv.updated_by = u.id;
    return out(inv, true);
  });

  route('POST', 'invoices/{id}/payments', function (c, p) {
    var u = needMgr(c), inv = mustInv(c, p.id), b = c.body;
    api.checkKeys(b, ['paid_on', 'amount', 'mode', 'reference', 'note']);
    var amount = typeof b.amount === 'string' && /^\d+(\.\d+)?$/.test(b.amount) ? Number(b.amount) : b.amount;
    if (typeof amount !== 'number' || !isFinite(amount) || Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) throw bad('Enter the payment amount (at most 2 decimals).', field('amount', 'Enter an amount.'));
    var chk = SU.checkPayment(invoiceLocal(inv), amount);
    if (inv.void_at) throw conflict('A void invoice cannot take payments.', 'void');
    if (!chk.ok) { if (chk.balance !== undefined) throw conflict('That is more than the balance due (' + chk.balance + ').', 'overpay'); throw bad('The payment must be an amount above zero with at most 2 decimals.', field('amount', 'Enter an amount above 0.')); }
    var on = b.paid_on === undefined ? api.today() : dateOf(b.paid_on, 'paid_on');
    if (on > api.today()) throw bad('The payment date cannot be in the future.', field('paid_on', 'Not in the future.'));
    if (on < inv.invoice_date) throw bad('The payment date cannot be before the invoice date.', field('paid_on', 'Not before the invoice date.'));
    var mode = b.mode === undefined ? 'Other' : b.mode;
    if (MODES.indexOf(mode) < 0) throw bad('Choose a payment mode: ' + MODES.join(', ') + '.', field('mode', 'Choose a mode.'));
    var now = api.stampNow();
    inv.payments.push({ id: api.nextId(c, 'payments'), invoice_id: inv.id, paid_on: on, amount: chk.amount, mode: mode, reference: str(b.reference, 'reference', 80, false), note: str(b.note, 'note', 300, false),
      reversal_of: null, created_at: now, created_by: u.id });
    inv.updated_at = now; inv.updated_by = u.id;
    api.audit(c, 'record_payment', 'invoice', inv.id, { amount: chk.amount, mode: mode });
    return { _status: 201, body: out(inv, true) };
  });
  route('POST', 'payments/{id}/void', function (c, p) {
    var u = needMgr(c);
    api.checkKeys(c.body, ['reason']);
    var inv = null, pay = null;
    api.list(c, 'invoices').forEach(function (i) { i.payments.forEach(function (x) { if (String(x.id) === p.id) { inv = i; pay = x; } }); });
    if (!pay) throw notFound('No such payment.');
    var reason = str(c.body.reason, 'reason', 300, true);
    if (inv.void_at) throw conflict('A void invoice cannot be changed.', 'void');
    if (pay.reversal_of !== null && pay.reversal_of !== undefined) throw conflict('A reversal cannot be reversed.', 'is_reversal');
    if (reversalLine(inv, pay)) throw conflict('That payment is already reversed.', 'already_void');
    var rid = api.nextId(c, 'payments');
    inv.payments.push({ id: rid, invoice_id: inv.id, paid_on: api.today(), amount: -pay.amount, mode: pay.mode, reference: pay.reference, note: reason, reversal_of: pay.id, created_at: api.stampNow(), created_by: u.id });
    inv.updated_at = api.stampNow(); inv.updated_by = u.id;
    api.audit(c, 'void_payment', 'invoice', inv.id, { payment_id: pay.id, reversal_id: rid, amount: pay.amount, reason: reason });
    return out(inv, true);
  });

  route('POST', 'invoices/{id}/void', function (c, p) {
    var u = needMgr(c), inv = mustInv(c, p.id), b = c.body;
    api.checkKeys(b, ['expected_updated_at', 'reason']);
    var reason = str(b.reason, 'reason', 300, true);
    api.checkLock(inv, b);
    if (inv.void_at) throw conflict('This invoice is already void.', 'already_void');
    if (SU.invoicePaid(invoiceLocal(inv)) > 0) throw conflict('This invoice has money received (' + SU.invoicePaid(invoiceLocal(inv)) + '). Reverse the payments first.', 'paid');
    var now = api.stampNow();
    inv.void_at = now; inv.void_reason = reason; inv.voided_at = now; inv.voided_with_quote = null; inv.updated_at = api.stampNow(); inv.updated_by = u.id;
    var q = api.get('findQuote')(c, inv.quote_id);
    if (q && q.status === 'invoiced') { q.status = 'won'; q.updated_at = api.stampNow(); q.updated_by = u.id; }
    api.audit(c, 'void_invoice', 'invoice', inv.id, { invoice_no: inv.invoice_no, reason: reason });
    return out(inv, true);
  });
  route('POST', 'invoices/{id}/restore', function (c, p) {
    var u = api.needAdmin(c), inv = mustInv(c, p.id);
    api.checkKeys(c.body, ['expected_updated_at']);
    api.checkLock(inv, c.body);
    if (!inv.void_at) throw conflict('This invoice is not void.', 'not_void');
    if (inv.voided_with_quote !== null && inv.voided_with_quote !== undefined) throw conflict('This invoice was voided together with its quote. Restore the quote instead.', 'with_quote');
    var chk = SU.restoreInvoiceCheck(invoiceLocal(inv), qLocal(c, inv), allLocals(c));
    if (!chk.ok) throw conflict(chk.error + '.', chk.changed ? 'quote_changed' : 'restore');
    inv.void_at = null; inv.void_reason = null; inv.voided_at = null; inv.voided_with_quote = null; inv.updated_at = api.stampNow(); inv.updated_by = u.id;
    var q = api.get('findQuote')(c, inv.quote_id);
    if (q) { q.status = 'invoiced'; q.updated_at = api.stampNow(); q.updated_by = u.id; }
    api.audit(c, 'restore_invoice', 'invoice', inv.id, { invoice_no: inv.invoice_no });
    return out(inv, true);
  });

  api.provide('invoiceLocal', invoiceLocal);
};
