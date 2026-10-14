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
t('garbage payments are ignored', function () {
  var i = { amount: 100, payments: [{ amount: 'x' }, { amount: -5 }, null, { amount: 25 }] };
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
  eq(o.status, 'partial'); eq(o.dueDate, '2026-10-16');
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

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
