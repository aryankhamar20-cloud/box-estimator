#!/usr/bin/env node
/* Tests for js/sales-utils.js  -  plain Node, no dependencies:   node tests/sales.test.js */
'use strict';
var assert = require('assert');
var S = require('../js/sales-utils.js');

var passed = 0, failed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
function eq(a, b, m) { assert.strictEqual(a, b, m); }

console.log('quote numbers');
t('first number is Q-0001', function () { eq(S.nextQuoteNo(0, [], 'Q').no, 'Q-0001'); });
t('counter wins over existing quotes (never reused after delete)', function () {
  eq(S.nextQuoteNo(7, [{ qno: 'Q-0003' }], 'Q').no, 'Q-0008');
});
t('existing quotes win over a stale counter', function () {
  eq(S.nextQuoteNo(2, [{ qno: 'Q-0010' }, { qno: 'Q-0004' }], 'Q').no, 'Q-0011');
});
t('old Q012 style numbers are counted', function () {
  eq(S.nextQuoteNo(0, [{ qno: 'Q012' }], 'Q').no, 'Q-0013');
});
t('other prefixes do not pollute the counter', function () {
  eq(S.nextQuoteNo(0, [{ qno: 'MS-0050' }, { qno: 'Q-0002' }], 'Q').no, 'Q-0003');
});
t('prefix with trailing dash is cleaned', function () { eq(S.formatQuoteNo('MS-', 5), 'MS-0005'); });
t('number part grows past 4 digits', function () { eq(S.formatQuoteNo('Q', 12345), 'Q-12345'); });
t('numeric sort: Q-0002 < Q-0010 < Q-0100', function () {
  var l = ['Q-0100', 'Q-0002', 'Q-0010'].sort(S.compareQuoteNo);
  eq(l.join(','), 'Q-0002,Q-0010,Q-0100');
});
t('numeric sort handles mixed widths (Q9 < Q-0010)', function () {
  eq(['Q-0010', 'Q9'].sort(S.compareQuoteNo).join(','), 'Q9,Q-0010');
});
t('duplicate detection ignores own id (string vs number)', function () {
  var qs = [{ id: 5, qno: 'Q-0001' }, { id: 6, qno: 'Q-0002' }];
  eq(S.findQuoteNoClash(qs, 'Q-0001', '5'), null);
  eq(S.findQuoteNoClash(qs, 'q-0002', 5).id, 6);
  eq(S.findQuoteNoClash(qs, 'Q-0099', undefined), null);
  eq(S.findQuoteNoClash(qs, 'Q-0001', undefined).id, 5);
});

console.log('financial year / invoice numbers');
t('FY: 2026-04-01 is 2026-27', function () { eq(S.financialYear('2026-04-01'), '2026-27'); });
t('FY: 2027-03-31 is still 2026-27', function () { eq(S.financialYear('2027-03-31'), '2026-27'); });
t('FY: 2027-04-01 rolls to 2027-28', function () { eq(S.financialYear('2027-04-01'), '2027-28'); });
t('FY: 31 Mar -> 1 Apr rollover', function () {
  eq(S.financialYear('2026-03-31'), '2025-26');
  eq(S.financialYear('2026-04-01'), '2026-27');
});
t('FY: century edge 2099-04-01 -> 2099-00', function () { eq(S.financialYear('2099-04-01'), '2099-00'); });
t('FY from a Date uses local calendar fields', function () { eq(S.financialYear(new Date(2026, 2, 31, 23, 59)), '2025-26'); });
t('invoice number format', function () { eq(S.formatInvoiceNo('2026-27', 1), 'INV/2026-27/0001'); });
t('first invoice of a FY is 0001', function () { eq(S.nextInvoiceNo({}, '2026-27', []).no, 'INV/2026-27/0001'); });
t('new FY restarts at 0001 even if last FY used 0042', function () {
  var inv = [{ no: 'INV/2026-27/0042' }];
  eq(S.nextInvoiceNo({ '2026-27': 42 }, '2027-28', inv).no, 'INV/2027-28/0001');
});
t('same FY continues; void invoices keep their number', function () {
  var inv = [{ no: 'INV/2026-27/0003', void: true }];
  eq(S.nextInvoiceNo({}, '2026-27', inv).no, 'INV/2026-27/0004');
});
t('counter prevents reuse when the highest invoice record is gone', function () {
  eq(S.nextInvoiceNo({ '2026-27': 9 }, '2026-27', []).no, 'INV/2026-27/0010');
});
t('old INV-26-001 numbers do not break the counter', function () {
  eq(S.nextInvoiceNo({}, '2026-27', [{ no: 'INV-26-001' }]).no, 'INV/2026-27/0001');
});
t('legacy invno field is read for numbering', function () {
  eq(S.nextInvoiceNo({}, '2026-27', [{ invno: 'INV/2026-27/0005' }]).no, 'INV/2026-27/0006');
});

console.log('invoice status / payments');
function inv(amount, pays, extra) { return Object.assign({ amount: amount, payments: (pays || []).map(function (a) { return { amount: a }; }) }, extra || {}); }
t('no payment -> unpaid', function () { eq(S.invoiceStatus(inv(1000, [])), 'unpaid'); });
t('part payment -> partial, balance computed', function () {
  var i = inv(1000, [400]);
  eq(S.invoiceStatus(i), 'partial'); eq(S.invoicePaid(i), 400); eq(S.invoiceBalance(i), 600);
});
t('two payments reach the amount -> paid, balance 0', function () {
  var i = inv(1000, [400, 600]);
  eq(S.invoiceStatus(i), 'paid'); eq(S.invoiceBalance(i), 0);
});
t('rounding: 3 x 33.33 against 99.99 is paid', function () { eq(S.invoiceStatus(inv(99.99, [33.33, 33.33, 33.33])), 'paid'); });
t('over-payment does not give negative balance', function () { eq(S.invoiceBalance(inv(100, [150])), 0); });
t('void flag wins over payments', function () { eq(S.invoiceStatus(inv(1000, [400], { void: true })), 'void'); });
t('garbage payments are ignored (text, null)', function () {
  var i = { amount: 100, payments: [{ amount: 'x' }, null, { amount: 25 }] };
  eq(S.invoicePaid(i), 25);
});

console.log('due date / overdue');
t('default due date is +15 days', function () { eq(S.defaultDueDate('2026-10-14'), '2026-10-29'); });
t('due date crosses month and year end', function () {
  eq(S.addDays('2026-12-25', 15), '2027-01-09');
  eq(S.addDays('2028-02-20', 15), '2028-03-06');
});
t('not overdue on the due date, overdue the day after', function () {
  var i = inv(1000, [], { dueDate: '2026-10-29' });
  eq(S.isOverdue(i, '2026-10-29'), false);
  eq(S.isOverdue(i, '2026-10-30'), true);
  eq(S.overdueDays(i, '2026-11-02'), 4);
});
t('paid and void invoices are never overdue', function () {
  eq(S.isOverdue(inv(1000, [1000], { dueDate: '2020-01-01' }), '2026-10-30'), false);
  eq(S.isOverdue(inv(1000, [], { dueDate: '2020-01-01', void: true }), '2026-10-30'), false);
});
t('part-paid invoice past due is overdue', function () {
  eq(S.isOverdue(inv(1000, [100], { dueDate: '2026-01-01' }), '2026-10-30'), true);
});
t('no due date is never overdue', function () { eq(S.isOverdue(inv(1000, []), '2026-10-30'), false); });

console.log('migration of old invoices');
t('invno becomes no; paidAmt becomes a payment; overdue status is dropped', function () {
  var o = S.migrateInvoice({ id: 1, invno: 'INV-26-001', amount: 1000, paidAmt: 300, status: 'overdue', date: '2026-10-01' }, '2026-10-14');
  eq(o.no, 'INV-26-001'); eq(o.invno, undefined); eq(o.paidAmt, undefined);
  eq(o.payments.length, 1); eq(o.payments[0].amount, 300);
  eq(o.status, 'partial'); eq(o.dueDate, undefined);   // CEO decision: no due date is invented for old invoices
});
t('old paid status becomes a full payment', function () {
  var o = S.migrateInvoice({ id: 2, no: 'X', amount: 500, status: 'paid', date: '2026-10-01' }, '2026-10-14');
  eq(o.status, 'paid'); eq(S.invoiceBalance(o), 0);
});
t('migration is idempotent', function () {
  var a = S.migrateInvoice({ id: 3, no: 'X', amount: 800, status: 'unpaid', date: '2026-10-01' }, '2026-10-14');
  var snap = JSON.stringify(a);
  eq(JSON.stringify(S.migrateInvoice(a, '2026-10-14')), snap);
});

console.log('statuses');
t('case and old words are normalised', function () {
  eq(S.normStatus('Won'), 'won'); eq(S.normStatus(' SENT '), 'sent');
  eq(S.normStatus('Accepted'), 'won'); eq(S.normStatus('rejected'), 'lost');
  eq(S.normStatus('cancelled'), 'void'); eq(S.normStatus('Voided'), 'void');
  eq(S.normStatus('paid'), 'invoiced');
});
t('unknown / empty -> draft', function () {
  eq(S.normStatus(''), 'draft'); eq(S.normStatus(undefined), 'draft'); eq(S.normStatus('???'), 'draft');
});
t('every canonical status maps to itself', function () {
  S.QUOTE_STATUSES.forEach(function (s) { eq(S.normStatus(s), s); });
});

console.log('validity / expiry');
t('validity text -> days', function () {
  eq(S.parseValidityDays('30 Days'), 30); eq(S.parseValidityDays('2 Weeks'), 14);
  eq(S.parseValidityDays('1 Month'), 30); eq(S.parseValidityDays('45'), 45);
  eq(S.parseValidityDays(15), 15); eq(S.parseValidityDays('ASAP'), null); eq(S.parseValidityDays(''), null);
});
t('days left counts calendar days; last valid day is 0', function () {
  eq(S.daysLeft('2026-10-01', '30 Days', '2026-10-14'), 17);
  eq(S.daysLeft('2026-10-01', '30 Days', '2026-10-31'), 0);
  eq(S.daysLeft('2026-10-01', '30 Days', '2026-11-01'), -1);
});
t('expiring soon excludes already expired and far-away quotes', function () {
  eq(S.isExpiringSoon(-1), false); eq(S.isExpiringSoon(0), true);
  eq(S.isExpiringSoon(7), true); eq(S.isExpiringSoon(8), false); eq(S.isExpiringSoon(null), false);
});
t('local date helper is a plain YYYY-MM-DD', function () {
  eq(S.todayLocal(new Date(2026, 9, 14, 0, 30)), '2026-10-14');
  eq(S.todayLocal(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

console.log('dashboard maths');
var amt = function (q) { return q.final; };
var basis = function (q) { return { cost: q.cost, sell: q.sell }; };
var Q = [
  { status: 'draft', final: 1000, cost: 800, sell: 1000 },
  { status: 'Sent', final: 2000, cost: 1000, sell: 1500 },
  { status: 'won', final: 3000, cost: 1000, sell: 1200 },
  { status: 'invoiced', final: 4000, cost: 2000, sell: 3000 },
  { status: 'lost', final: 5000, cost: 100, sell: 900 },
  { status: 'void', final: 9000, cost: 100, sell: 900 },
  { status: 'won', final: NaN, cost: NaN, sell: NaN }
];
var D = S.dashStats(Q, amt, basis);
t('void quotes are left out of everything', function () { eq(D.total, 6); });
t('pipeline = draft + sent only', function () { eq(D.pipelineValue, 3000); eq(D.openCount, 2); });
t('won = won + invoiced', function () { eq(D.wonCount, 3); eq(D.wonValue, 7000); });
t('win rate = won+invoiced over won+invoiced+lost', function () { eq(D.winRate, 75); });
t('weighted markup over sent+won+invoiced, skipping lost/void/NaN', function () {
  // cost 1000+1000+2000 = 4000 ; sell 1500+1200+3000 = 5700 -> 42.5 %
  eq(Math.round(D.avgMarkup * 100) / 100, 42.5);
});
t('markup is null when nothing qualifies', function () { eq(S.dashStats([{ status: 'draft', final: 1, cost: 1, sell: 2 }], amt, basis).avgMarkup, null); });
t('monthly won uses wonAt not save date', function () {
  var m = S.monthlyWon([
    { status: 'won', final: 100, wonAt: '2026-10-02', savedAt: '2026-08-01T00:00:00Z' },
    { status: 'invoiced', final: 50, wonAt: '2026-09-30' },
    { status: 'lost', final: 999, wonAt: '2026-10-02' },
    { status: 'won', final: 7, wonAt: '2025-01-01' }
  ], amt, '2026-10-14', 6);
  eq(m.length, 6); eq(m[5].key, '2026-10'); eq(m[5].value, 100); eq(m[4].value, 50);
  eq(m.reduce(function (s, x) { return s + x.value; }, 0), 150);
});

/* ===================================================================
 * Wave 3 "Sales-fix": ids, counters, clashes, reversals, void / restore, locks, roles, money format
 * =================================================================== */
console.log('\npayment ids / uid seeding');
t('payment ids are unique inside an invoice (max + 1), also with old duplicated ids around', function () {
  var i = { payments: [] };
  var seen = {};
  for (var n = 0; n < 6; n++) { var id = S.nextPaymentId(i); assert.ok(!seen[id], 'repeat ' + id); seen[id] = 1; i.payments.push({ id: id, amount: 1 }); }
  eq(i.payments.length, 6);
  eq(S.nextPaymentId({ payments: [{ id: 'p3012' }, { id: 'p7' }] }), 'p3013');
  eq(S.nextPaymentId({ payments: [{ id: 'p0' }] }), 'p1');            // the migrated "Imported" payment
  eq(S.nextPaymentId({}), 'p1');
});
t('reload simulation: a new payment never reuses an id that was saved before the reload', function () {
  // before reload: invoice id 3001 and two payments made with 'p' + uid()  (uid counter was 3003)
  var db = { invoices: [{ id: 3001, payments: [{ id: 'p3002', amount: 10 }, { id: 'p3003', amount: 20 }] }], quotes: [{ id: 3000 }] };
  // after reload the old code seeded uid from record ids only (3001) -> the next payment 'p3002' repeated
  eq(S.maxNumericId([[{ id: 3001 }], [{ id: 3000 }]]), 3001);
  eq(S.maxNumericId([db.quotes, db.invoices]), 3003);                 // nested payment ids are counted now
  var pid = S.nextPaymentId(db.invoices[0]);
  assert.ok(db.invoices[0].payments.every(function (p) { return p.id !== pid; }));
  eq(pid, 'p3004');
});
t('nested ids: BOM entries, BOM items, purchase items, quote items', function () {
  var quotes = [{ id: 5, boms: [{ id: 4100, items: [{ id: 4500 }, { id: 4210 }] }], items: [{ id: 3999 }] }];
  var purchases = [{ id: 6, items: [{ id: 4800 }] }];
  var boms = [{ id: 'b12', items: [{ id: 4001 }] }];
  eq(S.maxNumericId([quotes, purchases, boms]), 4800);
  eq(S.maxNumericId([]), 0); eq(S.maxNumericId(null), 0);
});
t('uuid / long / negative ids do not inflate the counter', function () {
  eq(S.maxNumericId([[{ id: 'a1b2c3d4-e5f6-7a8b-9c0d-0123456789ab' }, { id: 1700000000000 }, { id: -5 }, { id: 12 }]]), 12);
  eq(S.idNumber('p3012'), 3012); assert.ok(isNaN(S.idNumber('abcd123')));
});

console.log('quote counters (per prefix) and manual numbers');
t('counter is kept per prefix; the old single number moves to the current prefix', function () {
  var c = S.migrateQuoteCounters({ quote: 12, invoice: {} }, 'Q');
  eq(S.getQuoteCounter(c, 'Q'), 12); eq(S.getQuoteCounter(c, 'MS'), 0); eq(c.quote, 12);
  eq(JSON.stringify(S.migrateQuoteCounters(JSON.parse(JSON.stringify(c)), 'Q')), JSON.stringify(c));   // idempotent
  eq(S.nextQuoteNo(S.getQuoteCounter(c, 'MS'), [{ qno: 'Q-0012' }], 'MS').no, 'MS-0001');       // another prefix starts at 1
});
t('prefix change keeps both counters apart', function () {
  var c = S.migrateQuoteCounters({ quote: 5 }, 'Q');
  S.noteQuoteSaved(c, [], 'MS', 'MS-0001', 1);
  eq(S.getQuoteCounter(c, 'MS'), 1); eq(S.getQuoteCounter(c, 'Q'), 5); eq(c.quote, 1);
  eq(S.getQuoteCounter(c, 'ms'), 1);                                 // prefix compared case-insensitively
});
t('saving the next number uses the counter up', function () {
  var c = S.migrateQuoteCounters({}, 'Q'), quotes = [{ id: 1, qno: 'Q-0001' }];
  S.noteQuoteSaved(c, quotes, 'Q', 'Q-0001', 1); eq(S.getQuoteCounter(c, 'Q'), 1);
  quotes.push({ id: 2, qno: 'Q-0002' }); S.noteQuoteSaved(c, quotes, 'Q', 'Q-0002', 2); eq(S.getQuoteCounter(c, 'Q'), 2);
});
t('a mistyped number far ahead does not raise the counter for good', function () {
  var c = S.migrateQuoteCounters({}, 'Q'), quotes = [{ id: 1, qno: 'Q-0001' }, { id: 2, qno: 'Q-0002' }];
  c.quoteBy.Q = 2;
  quotes.push({ id: 3, qno: 'Q-9999' });
  S.noteQuoteSaved(c, quotes, 'Q', 'Q-9999', 3);
  eq(S.getQuoteCounter(c, 'Q'), 2);                                  // counter untouched
  eq(S.nextQuoteNo(2, quotes, 'Q').no, 'Q-10000');                   // the suggestion only moves while that quote exists
  quotes[2].qno = 'Q-0003';                                          // user fixes the typo
  S.noteQuoteSaved(c, quotes, 'Q', 'Q-0003', 3);
  eq(S.getQuoteCounter(c, 'Q'), 3);
  eq(S.nextQuoteNo(3, quotes, 'Q').no, 'Q-0004');
});
t('deleting a draft that took the next number does not give the number back', function () {
  var c = S.migrateQuoteCounters({}, 'Q'); c.quoteBy.Q = 12;
  var quotes = [{ id: 13, qno: 'Q-0013' }];
  S.noteQuoteSaved(c, quotes, 'Q', 'Q-0013', 13);                    // saved: counter 13
  quotes = [];                                                       // hard delete
  eq(S.nextQuoteNo(S.getQuoteCounter(c, 'Q'), quotes, 'Q').no, 'Q-0014');
});
t('a number from another prefix or far ahead never counts', function () {
  var c = S.migrateQuoteCounters({}, 'Q'); c.quoteBy.Q = 3;
  var quotes = [{ id: 1, qno: 'Q-0003' }, { id: 2, qno: 'Q-0010' }];
  S.noteQuoteSaved(c, quotes, 'Q', 'Q-0010', 2); eq(S.getQuoteCounter(c, 'Q'), 3);   // 10 > last(3)+1: ignored
  S.noteQuoteSaved(c, quotes, 'Q', 'ABC-77', 9); eq(S.getQuoteCounter(c, 'Q'), 3);
});

console.log('quote number clashes');
t('Q012 and Q-0012 are the same number; Q-0012 and Q-0013 are not', function () {
  var qs = [{ id: 1, qno: 'Q-0012' }, { id: 2, qno: 'Q-0013' }];
  eq(S.findQuoteNoClash(qs, 'Q012', undefined).id, 1);
  eq(S.findQuoteNoClash(qs, ' q12 ', undefined).id, 1);
  eq(S.findQuoteNoClash(qs, 'Q-12', 2).id, 1);
  eq(S.findQuoteNoClash(qs, 'Q-0012', 1), null);                     // own id
  eq(S.findQuoteNoClash(qs, 'Q-0014', undefined), null);
  eq(S.findQuoteNoClash(qs, '', undefined), null);
});
t('different prefixes with the same digits do not clash; free text compares as text', function () {
  var qs = [{ id: 1, qno: 'Q-0012' }, { id: 2, qno: 'Offer A' }];
  eq(S.findQuoteNoClash(qs, 'MS-0012', undefined), null);
  eq(S.findQuoteNoClash(qs, 'offer a', undefined).id, 2);
  eq(S.qnoKey('Q-0'), S.qnoKey('q0'));
});

console.log('reversal maths and invoice status');
function invP(amount, lines) { return { id: 1, amount: amount, payments: lines }; }
t('a reversal is a negative line; net received drives paid / balance / status', function () {
  var i = invP(1000, [{ id: 'p1', amount: 1000 }]);
  eq(S.invoiceStatus(i), 'paid');
  var r = S.buildReversal(i, 'p1', 'cheque bounced', '2026-10-20', 'Admin');
  eq(r.ok, true); eq(r.entry.amount, -1000); eq(r.entry.reversalOf, 'p1'); eq(r.entry.id, 'p2');
  i.payments.push(r.entry);
  eq(S.invoicePaid(i), 0); eq(S.invoiceBalance(i), 1000); eq(S.invoiceStatus(i), 'unpaid');
  eq(i.payments.length, 2);                                          // nothing was deleted
});
t('reversing one of two payments leaves the invoice partial', function () {
  var i = invP(1000, [{ id: 'p1', amount: 400 }, { id: 'p2', amount: 600 }]);
  i.payments.push(S.buildReversal(i, 'p2', 'entered twice', '2026-10-20', 'A').entry);
  eq(S.invoicePaid(i), 400); eq(S.invoiceBalance(i), 600); eq(S.invoiceStatus(i), 'partial');
});
t('a note is required; a reversal cannot be reversed; no double reversal; void invoices refuse', function () {
  var i = invP(500, [{ id: 'p1', amount: 500 }]);
  eq(S.buildReversal(i, 'p1', '   ', '2026-10-20', 'A').ok, false);
  eq(S.buildReversal(i, 'p9', 'x', '2026-10-20', 'A').ok, false);
  var r = S.buildReversal(i, 'p1', 'x', '2026-10-20', 'A'); i.payments.push(r.entry);
  eq(S.buildReversal(i, 'p1', 'again', '2026-10-20', 'A').ok, false);
  eq(S.buildReversal(i, r.entry.id, 'undo', '2026-10-20', 'A').ok, false);
  eq(S.buildReversal({ void: true, payments: [{ id: 'p1', amount: 5 }] }, 'p1', 'x', '', '').ok, false);
  eq(S.isReversal(r.entry), true); eq(S.isReversal(i.payments[0]), false); eq(S.reversalOf(i, i.payments[0]).id, r.entry.id);
});
t('after a reversal the payment can be entered again, with a fresh id', function () {
  var i = invP(500, [{ id: 'p1', amount: 500 }]);
  i.payments.push(S.buildReversal(i, 'p1', 'bounced', '2026-10-20', 'A').entry);
  var chk = S.checkPayment(i, 500); eq(chk.ok, true);
  var id = S.nextPaymentId(i); i.payments.push({ id: id, amount: 500 });
  eq(id, 'p3'); eq(S.invoiceStatus(i), 'paid'); eq(S.invoicePaid(i), 500);
});
t('payment check: above 0, not above the balance, not on a void invoice', function () {
  var i = invP(1000, [{ id: 'p1', amount: 400 }]);
  eq(S.checkPayment(i, 0).ok, false); eq(S.checkPayment(i, -5).ok, false); eq(S.checkPayment(i, 'abc').ok, false);
  eq(S.checkPayment(i, 600).ok, true); eq(S.checkPayment(i, 600.01).ok, false); eq(S.checkPayment(i, 600.01).balance, 600);
  eq(S.checkPayment({ void: true, amount: 5, payments: [] }, 1).ok, false);
});
t('status with amount 0, over-payment, under-payment and heavy reversal', function () {
  eq(S.invoiceStatus(invP(0, [])), 'unpaid');                        // amount 0 is never "paid" by default
  eq(S.invoiceStatus(invP(0, [{ amount: 50 }])), 'partial');
  eq(S.invoiceStatus(invP(1000, [{ amount: 1000.004 }])), 'paid');
  eq(S.invoiceStatus(invP(1000, [{ amount: 999.99 }])), 'partial');
  eq(S.invoiceBalance(invP(1000, [{ amount: 1200 }])), 0);          // over-payment: balance never negative
  eq(S.invoicePaid(invP(1000, [{ amount: 100 }, { amount: -300 }])), 0);   // net never below 0
  eq(S.invoiceStatus(invP(1000, [{ amount: 1000 }, { amount: -1000 }, { amount: 250.5 }])), 'partial');
  eq(S.invoicePaid(invP(1000, [{ amount: 33.33 }, { amount: 33.33 }, { amount: 33.33 }, { amount: -33.33 }])), 66.66);
});

console.log('overdue with / without a due date');
t('no due date: never overdue, even months after the invoice date (legacy invoices)', function () {
  var o = S.migrateInvoice({ id: 4, no: 'X', amount: 800, status: 'unpaid', date: '2025-01-01' }, '2026-10-30');
  eq(o.dueDate, undefined); eq(S.isOverdue(o, '2026-10-30'), false); eq(S.overdueDays(o, '2026-10-30'), 0);
});
t('real due date + balance > 0 -> overdue; a reversed payment makes it overdue again', function () {
  var i = invP(1000, [{ id: 'p1', amount: 1000 }]); i.dueDate = '2026-10-01';
  eq(S.isOverdue(i, '2026-10-30'), false);                           // paid
  i.payments.push(S.buildReversal(i, 'p1', 'bounced', '2026-10-20', 'A').entry);
  eq(S.isOverdue(i, '2026-10-30'), true); eq(S.overdueDays(i, '2026-10-30'), 29);
});
t('migration keeps a real due date that exists', function () {
  eq(S.migrateInvoice({ id: 5, no: 'X', amount: 10, dueDate: '2026-11-01', date: '2026-10-01', payments: [] }, '2026-10-14').dueDate, '2026-11-01');
});

console.log('void / restore rules');
var QQ = { id: 7, qno: 'Q-0007', status: 'invoiced' };
function mk(over) { return Object.assign({ id: 100, qid: '7', no: 'INV/2026-27/0001', amount: 1000, payments: [] }, over || {}); }
t('void quote: ok with an unpaid invoice and an untouched purchase list; both go with it', function () {
  var r = S.quoteVoidCheck(QQ, [mk()], [{ id: 1, qid: 7, items: [{ rcvd: 0 }] }]);
  eq(r.ok, true); eq(r.invoices.length, 1); eq(r.purchases.length, 1);
});
t('void quote is blocked by a paid or part-paid invoice, but not by a fully reversed one', function () {
  eq(S.quoteVoidCheck(QQ, [mk({ payments: [{ id: 'p1', amount: 10 }] })], []).reason, 'paid');
  var inv = mk({ payments: [{ id: 'p1', amount: 10 }] });
  inv.payments.push(S.buildReversal(inv, 'p1', 'wrong', '2026-10-20', 'A').entry);
  eq(S.quoteVoidCheck(QQ, [inv], []).ok, true);
});
t('void quote is blocked when its purchase list has received goods (count reported)', function () {
  var r = S.quoteVoidCheck(QQ, [], [{ id: 1, qid: 7, items: [{ rcvd: 2 }, { rcvd: 3 }] }]);
  eq(r.ok, false); eq(r.reason, 'received'); eq(r.received, 5);
  eq(S.quoteVoidCheck(QQ, [], [{ id: 1, qid: 7, void: true, items: [{ rcvd: 9 }] }]).ok, true);   // a void list does not block
});
t('void quote: already void / missing', function () {
  eq(S.quoteVoidCheck({ id: 1, status: 'void' }, [], []).reason, 'already'); eq(S.quoteVoidCheck(null, [], []).reason, 'missing');
});
t('void purchase list: blocked with received qty > 0, allowed at 0', function () {
  eq(S.canVoidPurchase({ items: [{ rcvd: 0 }, { rcvd: 0 }] }).ok, true);
  var r = S.canVoidPurchase({ items: [{ rcvd: 0 }, { rcvd: 4 }] }); eq(r.ok, false); eq(r.received, 4);
  eq(S.canVoidPurchase({ void: true, items: [] }).ok, false); eq(S.canVoidPurchase(null).ok, false);
  eq(S.purchaseReceived({ items: [{ rcvd: '2' }, { rcvd: -3 }, { rcvd: 'x' }, null] }), 2);
});
t('restore quote: back to prevStatus with the invoice and purchase lists voided WITH it', function () {
  var q = { id: 7, qno: 'Q-0007', status: 'void', prevStatus: 'invoiced' };
  var invs = [mk({ void: true, voidedWithQuote: 7, voidedAt: '2026-10-10T10:00:00Z' })];
  var purs = [{ id: 1, qid: 7, void: true, voidedWithQuote: 7 }, { id: 2, qid: 7, void: true, voidReason: 'Voided by hand' }];
  var p = S.restoreQuotePlan(q, invs, purs);
  eq(p.ok, true); eq(p.status, 'invoiced'); eq(p.invoice.id, 100); eq(p.purchases.length, 1); eq(p.purchases[0].id, 1);
});
t('restore quote: older records are matched by the void reason text; unknown prevStatus -> draft', function () {
  var q = { id: 7, qno: 'Q-0007', status: 'void', prevStatus: 'won' };
  var p = S.restoreQuotePlan(q, [], [{ id: 1, qid: 7, void: true, voidReason: 'Quote Q-0007 voided: duplicate' }]);
  eq(p.status, 'won'); eq(p.purchases.length, 1);
  eq(S.restoreQuotePlan({ id: 8, qno: 'Q-8', status: 'void' }, [], []).status, 'draft');
  eq(S.restoreQuotePlan({ id: 8, qno: 'Q-8', status: 'void', prevStatus: 'void' }, [], []).status, 'draft');
});
t('restore quote: refuses a live quote; falls back to won when its invoice was voided on its own; refuses a second live invoice', function () {
  eq(S.restoreQuotePlan({ id: 1, status: 'won' }, [], []).ok, false);
  var q = { id: 7, qno: 'Q-0007', status: 'void', prevStatus: 'invoiced' };
  eq(S.restoreQuotePlan(q, [mk({ void: true, voidReason: 'wrong amount' })], []).status, 'won');
  eq(S.restoreQuotePlan(q, [mk(), mk({ id: 101, void: true, voidedWithQuote: 7 })], []).ok, false);
});
t('restore invoice: needs a live quote without another live invoice; number is untouched', function () {
  var inv = mk({ void: true });
  eq(S.restoreInvoiceCheck(inv, { id: 7, status: 'won' }, [inv]).ok, true);
  eq(S.restoreInvoiceCheck(inv, { id: 7, status: 'void' }, [inv]).ok, false);
  eq(S.restoreInvoiceCheck(inv, null, [inv]).ok, false);
  eq(S.restoreInvoiceCheck(mk(), { id: 7, status: 'won' }, []).ok, false);                      // not void
  eq(S.restoreInvoiceCheck(inv, { id: 7, status: 'won' }, [inv, mk({ id: 102, no: 'INV/2026-27/0002' })]).error.indexOf('INV/2026-27/0002') >= 0, true);
});

t('clearVoid: a restored invoice gets its real status back (not stuck on void), marks are gone', function () {
  var inv = mk({ void: true, status: 'void', voidReason: 'x', voidedAt: 'y', voidedBy: 'z', voidedWithQuote: 7, payments: [{ id: 'p1', amount: 400 }] });
  S.clearVoid(inv);
  eq(inv.void, undefined); eq(inv.voidReason, undefined); eq(inv.voidedWithQuote, undefined); eq(inv.status, 'partial'); eq(S.invoiceStatus(inv), 'partial');
  eq(S.clearVoid(mk({ void: true, status: 'void' })).status, 'unpaid');
  var pur = S.clearVoid({ id: 1, status: 'pending', void: true, voidReason: 'r' }); eq(pur.void, undefined); eq(pur.status, 'pending');
});

console.log('quote lock');
t('a live invoice locks the quote; a void invoice does not; message names the invoice', function () {
  var q = { id: 7, qno: 'Q-0007' };
  var l = S.quoteLock(q, [mk()]);
  eq(l.locked, true); assert.ok(l.message.indexOf('INV/2026-27/0001') >= 0 && /void it first/.test(l.message) && /Clone/.test(l.message));
  eq(S.quoteLock(q, [mk({ void: true })]).locked, false);
  eq(S.quoteLock(q, [mk({ qid: 8 })]).locked, false);
  eq(S.quoteLock(q, []).locked, false); eq(S.quoteLock(q, undefined).locked, false);
});
t('a paid invoice lock says so (cannot just be voided)', function () {
  var l = S.quoteLock({ id: 7, qno: 'Q-7' }, [mk({ payments: [{ id: 'p1', amount: 5 }] })]);
  eq(l.locked, true); eq(l.paid, true); assert.ok(/has payments/.test(l.message));
});
t('lock follows the invoice: void it -> editable again', function () {
  var invs = [mk()]; eq(S.quoteLock({ id: 7 }, invs).locked, true);
  invs[0].void = true; eq(S.quoteLock({ id: 7 }, invs).locked, false);
});

console.log('role matrix');
var ALLP = ['dash', 'build', 'quotes', 'customers', 'purchase', 'invoices', 'price', 'masters', 'pricelist', 'profile', 'users', 'companies', 'settings'];
t('admin opens every page', function () { ALLP.forEach(function (p) { eq(S.roleCanOpenPage('admin', p), true, p); }); });
t('manager: everything except the admin pages', function () {
  ALLP.forEach(function (p) { eq(S.roleCanOpenPage('manager', p), ['users', 'companies', 'settings'].indexOf(p) < 0, p); });
});
t('user: no Purchase, no Invoices, no admin pages; quotes / dashboard / customers / price list stay', function () {
  eq(S.hiddenPagesForRole('user', ALLP).join(','), 'purchase,invoices,users,companies,settings');
  ['dash', 'build', 'quotes', 'customers', 'pricelist'].forEach(function (p) { eq(S.roleCanOpenPage('user', p), true, p); });
});
t('unknown, empty or logged-out role is treated as user (least rights)', function () {
  [undefined, null, '', 'Guest', 'superuser'].forEach(function (r) { eq(S.roleCanOpenPage(r, 'invoices'), false); eq(S.roleCanOpenPage(r, 'quotes'), true); eq(S.normRole(r), 'user'); });
  eq(S.normRole(' ADMIN '), 'admin');
});

console.log('2-decimal money');
t('fmtMoney2 gives paise with Indian grouping', function () {
  eq(S.fmtMoney2(0), '0.00'); eq(S.fmtMoney2(5), '5.00'); eq(S.fmtMoney2(999.5), '999.50');
  eq(S.fmtMoney2(1000), '1,000.00'); eq(S.fmtMoney2(123456.789), '1,23,456.79'); eq(S.fmtMoney2(12345678.9), '1,23,45,678.90');
  eq(S.fmtMoney2(1180.5), '1,180.50'); eq(S.fmtMoney2(0.005), '0.01'); eq(S.fmtMoney2(-1500), '-1,500.00');
});
t('fmtMoney2 survives garbage', function () { eq(S.fmtMoney2('x'), '0.00'); eq(S.fmtMoney2(null), '0.00'); eq(S.fmtMoney2(undefined), '0.00'); eq(S.fmtMoney2(Infinity), '0.00'); });

console.log('Fix-A: counter follows only auto numbers (Q2-M3)');
t('a hand-typed number (qnoManual) never raises the counter or the suggestion', function () {
  var quotes = [{ id: 1, qno: 'Q-0001' }, { id: 2, qno: 'Q-9999', qnoManual: true }];
  eq(S.lastQuoteSeq(1, quotes, 'Q'), 1);
  eq(S.nextQuoteNo(1, quotes, 'Q').no, 'Q-0002');
  var c = S.migrateQuoteCounters({}, 'Q'); c.quoteBy.Q = 1;
  S.noteQuoteSaved(c, quotes, 'Q', 'Q-0002', 3, true);              // saved by hand: counter stays
  eq(S.getQuoteCounter(c, 'Q'), 1);
  S.noteQuoteSaved(c, quotes, 'Q', 'Q-0002', 3, false);             // the auto number: counter moves
  eq(S.getQuoteCounter(c, 'Q'), 2);
});
t('the suggestion skips a number a hand-typed quote already uses', function () {
  var quotes = [{ id: 1, qno: 'Q-0001' }, { id: 2, qno: 'Q-0002', qnoManual: true }, { id: 3, qno: 'Q-0003', qnoManual: true }];
  eq(S.nextQuoteNo(1, quotes, 'Q').no, 'Q-0004');
  eq(S.nextQuoteNo(1, quotes, 'Q').seq, 4);
});
t('old quotes without the flag still count (nothing is reused)', function () { eq(S.nextQuoteNo(0, [{ id: 1, qno: 'Q-0010' }], 'Q').no, 'Q-0011'); });

console.log('Fix-A: restore invoice after the quote changed (Q2-H5)');
t('restore refused when the quote total, its saved totals or its save stamp changed after the invoice', function () {
  var q = { id: 7, status: 'won', qno: 'Q-7', savedAt: 'A', totals: { subtotal: 1000, taxable: 1000, gst: 180, payable: 1180, cost: 800 } };
  var inv = { id: 1, no: 'INV/2026-27/0001', qid: 7, void: true, amount: 1180, quoteSavedAt: 'A', totals: JSON.parse(JSON.stringify(q.totals)) };
  eq(S.restoreInvoiceCheck(inv, q, [inv]).ok, true, 'unchanged quote');
  var q2 = JSON.parse(JSON.stringify(q)); q2.totals.payable = 1500; q2.totals.taxable = 1271;
  var r = S.restoreInvoiceCheck(inv, q2, [inv]);
  eq(r.ok, false); eq(r.error, 'Quote changed after this invoice: create a new invoice');
  var q3 = JSON.parse(JSON.stringify(q)); q3.savedAt = 'B';                       // saved again with the same total
  eq(S.restoreInvoiceCheck(inv, q3, [inv]).ok, false, 'save stamp');
  var q4 = JSON.parse(JSON.stringify(q)); q4.status = 'invoiced'; q4.updatedAt = 'later';   // status moves are not content changes
  eq(S.restoreInvoiceCheck(inv, q4, [inv]).ok, true, 'status / updatedAt only');
  var old = { id: 2, qid: 7, void: true, amount: 1180 };                          // legacy invoice: amount only
  eq(S.restoreInvoiceCheck(old, q, [old]).ok, true); eq(S.restoreInvoiceCheck(old, q2, [old]).ok, false);
});

console.log('Fix-A: validity text (Q2-L6)');
t('"31 Dec" is a date, not 31 days; days / weeks / months still work; unknown text = no expiry', function () {
  eq(S.parseValidityDays('31 Dec'), null); eq(S.parseValidityDays('Dec 31'), null);
  eq(S.parseValidityDays('3 weeks'), 21); eq(S.parseValidityDays('2 months'), 60); eq(S.parseValidityDays('10 days'), 10);
  eq(S.parseValidityDays('whenever'), null); eq(S.parseValidityDays('10 foo'), null);
  eq(S.validityEnd('2026-12-20', '31 Dec'), '2026-12-31');
  eq(S.validityEnd('2026-12-20', '5 Jan'), '2027-01-05');                        // no year: next time that date comes
  eq(S.validityEnd('2026-10-01', '15 Nov 2027'), '2027-11-15');
  eq(S.validityEnd('2026-10-01', '31/12/2026'), '2026-12-31'); eq(S.validityEnd('2026-10-01', '2026-12-31'), '2026-12-31');
  eq(S.validityEnd('2026-10-01', '30 Days'), '2026-10-31'); eq(S.validityEnd('2026-10-01', 'ASAP'), '');
  eq(S.validityEnd('2026-10-01', '31 Feb'), '');                                 // not a real date: no expiry
  eq(S.daysLeft('2026-12-20', '31 Dec', '2026-12-25'), 6); eq(S.daysLeft('2026-12-20', 'ASAP', '2026-12-25'), null);
  eq(S.isExpiringSoon(S.daysLeft('2026-12-20', '31 Dec', '2026-12-25'), 7), true);
});

console.log('Fix-A: purchase progress (Q2-L1)');
t('part-received quantity = partial with a percentage; nothing = pending; all = complete', function () {
  var p = { items: [{ qty: 10, rcvd: 4 }, { qty: 10, rcvd: 0 }] };
  var g = S.purchaseProgress(p);
  eq(g.status, 'partial'); eq(g.pct, 20); eq(g.received, 4); eq(g.ordered, 20); eq(g.linesDone, 0);
  eq(S.purchaseProgress({ items: [{ qty: 3, rcvd: 0 }] }).status, 'pending');
  eq(S.purchaseProgress({ items: [{ qty: 3, rcvd: 3 }, { qty: 2.5, rcvd: 9 }] }).status, 'complete');   // over-received is capped
  eq(S.purchaseProgress({ items: [{ qty: 14.5, rcvd: 14.5 }] }).status, 'complete');
  eq(S.purchaseProgress({ items: [] }).status, 'pending');
});
t('a PO is flagged only when the quote content changed (items, brands, quantities, rates)', function () {
  var a = { boms: [{ qty: 1, items: [{ pid: 'p1', bid: 'b1', qty: 2, rate: 50, cr: null }] }] };
  var b = JSON.parse(JSON.stringify(a));
  eq(S.quoteChangedForPO(a, b), false);
  b.title = 'x'; b.customer = 'y'; eq(S.quoteChangedForPO(a, b), false);
  b.boms[0].items[0].qty = 3; eq(S.quoteChangedForPO(a, b), true);
  b = JSON.parse(JSON.stringify(a)); b.boms[0].qty = 2; eq(S.quoteChangedForPO(a, b), true);
});

console.log('Fix-A: who may edit / delete a quote (Q2-L9)');
t('role user edits and deletes only its own drafts; old quotes without owner: admin / manager only', function () {
  var own = { id: 1, status: 'draft', createdBy: 'u9' }, other = { id: 2, status: 'draft', createdBy: 'u1' }, old = { id: 3, status: 'draft' };
  eq(S.canEditQuote('user', 'u9', own), true); eq(S.canEditQuote('user', 'u9', other), false); eq(S.canEditQuote('user', 'u9', old), false);
  eq(S.canEditQuote('user', 'u9', { id: 4, status: 'sent', createdBy: 'u9' }), false, 'only drafts');
  eq(S.canEditQuote('user', 'u9', { id: 5, status: 'void', createdBy: 'u9' }), false);
  ['admin', 'manager'].forEach(function (r) { eq(S.canEditQuote(r, 'x', other), true); eq(S.canEditQuote(r, 'x', old), true); eq(S.canEditQuote(r, 'x', { status: 'void' }), false); });
  eq(S.canEditQuote('user', undefined, own), false); eq(S.canEditQuote(undefined, 'u9', own), true, 'unknown role = user');
  eq(S.canDeleteDraft('user', 'u9', own, false, false), true); eq(S.canDeleteDraft('user', 'u9', other, false, false), false);
  eq(S.canDeleteDraft('user', 'u9', own, true, false), false, 'has an invoice'); eq(S.canDeleteDraft('user', 'u9', own, false, true), false, 'has a purchase list');
  eq(S.canDeleteDraft('manager', 'm', other, false, false), true);
});

console.log('Fix-A: quote CSV money columns (Q2-L13)');
t('subtotal, freight, other, discount, GST, round-off and payable are separate columns', function () {
  eq(S.QUOTE_CSV_MONEY.join('|'), 'Subtotal|Freight|Other|Discount %|Discount|Taxable|GST %|GST|Round-off|Payable');
  var q = { totals: { subtotal: 1000, freight: 50, other: 20, discount: 100, discountPct: 10, taxable: 970, gstEnabled: true, gstRate: 18, gst: 174.6, roundOff: 0.4, payable: 1145 } };
  eq(S.quoteCsvMoney(q, 1145).join('|'), '1000|50|20|10|100|970|18|174.6|0.4|1145');
  eq(S.quoteCsvMoney(q, 1145).length, S.QUOTE_CSV_MONEY.length);
  var legacy = { sell: 1070, freight: 50, other: 20, discAmt: 100, discount: 10, gst: true, gstRate: 18, gstAmt: 174.6, final: 1145 };
  var r = S.quoteCsvMoney(legacy, 1145);
  eq(r[0], 1000); eq(r[5], 970); eq(r[8], 0.4); eq(r.length, 10);
  var nogst = S.quoteCsvMoney({ totals: { subtotal: 100, freight: 0, other: 0, discount: 0, discountPct: 0, taxable: 100, gstEnabled: false, gstRate: 18, gst: 0, roundOff: 0, payable: 100 } }, 100);
  eq(nogst[6], 0); eq(nogst[7], 0);
});

console.log('Fix-A: partial print label (Q1-12)');
t('"Partial quotation: BOM 1 and 3 of 3"; a full print has no label', function () {
  eq(S.partialLabel([0, 2], 3), 'Partial quotation: BOM 1 and 3 of 3');
  eq(S.partialLabel([2, 0], 3), 'Partial quotation: BOM 1 and 3 of 3');
  eq(S.partialLabel([1], 3), 'Partial quotation: BOM 2 of 3');
  eq(S.partialLabel([0, 1, 3], 4), 'Partial quotation: BOM 1, 2 and 4 of 4');
  eq(S.partialLabel([0, 1, 2], 3), ''); eq(S.partialLabel([], 3), ''); eq(S.partialLabel(undefined, 3), '');
});

console.log('Fix-A: activity log format (Q2-M6)');
t('entries carry an ISO time and the user name, show the year, and keep the newest 1000', function () {
  var e = S.logEntry('Saved Q-1', 'Asha', new Date(2026, 9, 15, 14, 5, 0));
  eq(e.msg, 'Saved Q-1'); eq(e.by, 'Asha'); eq(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(e.at), true);
  eq(e.ts, '15 Oct 2026, 14:05'); eq(S.logLine(e), '15 Oct 2026, 14:05 · Asha');
  eq(S.logLine({ msg: 'm', ts: '14 Oct, 10:00' }), '14 Oct, 10:00', 'old entries keep their text');
  eq(S.logLine({ msg: 'm', at: 'garbage', ts: 'T', by: 'B' }), 'T · B'); eq(S.logLine(null), '');
  var list = []; for (var i = 0; i < 1005; i++) S.pushLog(list, { msg: 'm' + i });
  eq(list.length, 1000); eq(list[0].msg, 'm1004'); eq(list[999].msg, 'm5'); eq(S.LOG_MAX, 1000);
});

console.log('Fix-A: toast durations (Q4-17)');
t('errors stay at least 8 s, others 3.2 s, longer requests are kept, never under 1.8 s', function () {
  eq(S.toastMs('error'), 8000); eq(S.toastMs('error', 3000), 8000); eq(S.toastMs('error', 12000), 12000);
  eq(S.toastMs('success'), 3200); eq(S.toastMs('warning'), 3200); eq(S.toastMs('info', 5000), 5000);
  eq(S.toastMs('success', 100), 1800); eq(S.toastMs('success', undefined, 4000), 4000); eq(S.toastMs('success', 0, 0), 3200);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
