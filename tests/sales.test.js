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

console.log('financial year');
t('FY: 2026-04-01 is 2026-27', function () { eq(S.financialYear('2026-04-01'), '2026-27'); });
t('FY: 2027-03-31 is still 2026-27', function () { eq(S.financialYear('2027-03-31'), '2026-27'); });
t('FY: 2027-04-01 rolls to 2027-28', function () { eq(S.financialYear('2027-04-01'), '2027-28'); });
t('FY: 31 Mar -> 1 Apr rollover', function () {
  eq(S.financialYear('2026-03-31'), '2025-26');
  eq(S.financialYear('2026-04-01'), '2026-27');
});
t('FY: century edge 2099-04-01 -> 2099-00', function () { eq(S.financialYear('2099-04-01'), '2099-00'); });
t('FY from a Date uses local calendar fields', function () { eq(S.financialYear(new Date(2026, 2, 31, 23, 59)), '2025-26'); });

t('date helper: addDays crosses month and year end', function () {
  eq(S.addDays('2026-12-25', 15), '2027-01-09');
  eq(S.addDays('2028-02-20', 15), '2028-03-06');
});
console.log('statuses');
t('case and old words are normalised', function () {
  eq(S.normStatus('Won'), 'won'); eq(S.normStatus(' SENT '), 'sent');
  eq(S.normStatus('Accepted'), 'won'); eq(S.normStatus('rejected'), 'lost');
  eq(S.normStatus('cancelled'), 'void'); eq(S.normStatus('Voided'), 'void');
  eq(S.normStatus('paid'), 'won'); eq(S.normStatus('invoiced'), 'won'); eq(S.normStatus('Billed'), 'won');   // no invoicing: old words read as Won
  eq(S.QUOTE_STATUSES.join(','), 'draft,sent,won,lost,void');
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
t('won = won (old invoiced quotes count as won)', function () { eq(D.wonCount, 3); eq(D.wonValue, 7000); eq(D.byStatus.won.count, 3); eq(D.byStatus.invoiced, undefined); });
t('win rate = won over won+lost', function () { eq(D.winRate, 75); });
t('weighted margin over sent+won, skipping lost/void/NaN', function () {
  // cost 1000+1000+2000 = 4000 ; sell 1500+1200+3000 = 5700 -> 42.5 %
  eq(Math.round(D.avgMarkup * 100) / 100, 42.5);
});
t('margin is null when nothing qualifies', function () { eq(S.dashStats([{ status: 'draft', final: 1, cost: 1, sell: 2 }], amt, basis).avgMarkup, null); });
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

console.log('void / restore rules (no invoices)');
var QQ = { id: 7, qno: 'Q-0007', status: 'won' };
t('void quote: ok with an untouched purchase list; the list goes with it', function () {
  var r = S.quoteVoidCheck(QQ, [{ id: 1, qid: 7, items: [{ rcvd: 0 }] }]);
  eq(r.ok, true); eq(r.purchases.length, 1); eq(r.invoices, undefined);
  eq(S.quoteVoidCheck(QQ, []).ok, true); eq(S.quoteVoidCheck(QQ, []).purchases.length, 0);
  eq(S.quoteVoidCheck(QQ).ok, true);
});
t('void quote is blocked when its purchase list has received goods (count reported)', function () {
  var r = S.quoteVoidCheck(QQ, [{ id: 1, qid: 7, items: [{ rcvd: 2 }, { rcvd: 3 }] }]);
  eq(r.ok, false); eq(r.reason, 'received'); eq(r.received, 5);
  eq(S.quoteVoidCheck(QQ, [{ id: 1, qid: 7, void: true, items: [{ rcvd: 9 }] }]).ok, true);   // a void list does not block
  eq(S.quoteVoidCheck(QQ, [{ id: 1, qid: 8, items: [{ rcvd: 9 }] }]).ok, true);               // another quote's list does not block
});
t('void quote: already void / missing', function () {
  eq(S.quoteVoidCheck({ id: 1, status: 'void' }, []).reason, 'already'); eq(S.quoteVoidCheck(null, []).reason, 'missing');
});
t('void purchase list: blocked with received qty > 0, allowed at 0', function () {
  eq(S.canVoidPurchase({ items: [{ rcvd: 0 }, { rcvd: 0 }] }).ok, true);
  var r = S.canVoidPurchase({ items: [{ rcvd: 0 }, { rcvd: 4 }] }); eq(r.ok, false); eq(r.received, 4);
  eq(S.canVoidPurchase({ void: true, items: [] }).ok, false); eq(S.canVoidPurchase(null).ok, false);
  eq(S.purchaseReceived({ items: [{ rcvd: '2' }, { rcvd: -3 }, { rcvd: 'x' }, null] }), 2);
});
t('restore quote: back to prevStatus with the purchase lists voided WITH it ({ok,status,purchases})', function () {
  var q = { id: 7, qno: 'Q-0007', status: 'void', prevStatus: 'won' };
  var purs = [{ id: 1, qid: 7, void: true, voidedWithQuote: 7 }, { id: 2, qid: 7, void: true, voidReason: 'Voided by hand' }];
  var p = S.restoreQuotePlan(q, purs);
  eq(p.ok, true); eq(p.status, 'won'); eq(p.purchases.length, 1); eq(p.purchases[0].id, 1); eq(p.invoice, undefined);
});
t('restore quote: an old prevStatus "invoiced" restores as won', function () {
  eq(S.restoreQuotePlan({ id: 7, qno: 'Q-0007', status: 'void', prevStatus: 'invoiced' }, []).status, 'won');
});
t('restore quote: older records are matched by the void reason text; unknown prevStatus -> draft', function () {
  var q = { id: 7, qno: 'Q-0007', status: 'void', prevStatus: 'won' };
  var p = S.restoreQuotePlan(q, [{ id: 1, qid: 7, void: true, voidReason: 'Quote Q-0007 voided: duplicate' }]);
  eq(p.status, 'won'); eq(p.purchases.length, 1);
  eq(S.restoreQuotePlan({ id: 8, qno: 'Q-8', status: 'void' }, []).status, 'draft');
  eq(S.restoreQuotePlan({ id: 8, qno: 'Q-8', status: 'void', prevStatus: 'void' }, []).status, 'draft');
  eq(S.restoreQuotePlan({ id: 8, qno: 'Q-8', status: 'void' }).purchases.length, 0);
});
t('restore quote: refuses a live quote', function () {
  var p = S.restoreQuotePlan({ id: 1, status: 'won' }, []); eq(p.ok, false); assert.ok(p.error);
});
t('clearVoid: takes the void marks off a purchase list and keeps its status', function () {
  var pur = S.clearVoid({ id: 1, status: 'pending', void: true, voidReason: 'r', voidedAt: 'y', voidedBy: 'z', voidedWithQuote: 7 });
  eq(pur.void, undefined); eq(pur.voidReason, undefined); eq(pur.voidedWithQuote, undefined); eq(pur.status, 'pending');
});
t('invoice helpers are gone for good (invoicing lives elsewhere)', function () {
  ['invoiceStatus', 'invoicePaid', 'invoiceBalance', 'nextInvoiceNo', 'formatInvoiceNo', 'checkPayment', 'buildReversal', 'migrateInvoice',
   'quoteLock', 'isOverdue', 'defaultDueDate', 'restoreInvoiceCheck', 'nextPaymentId'].forEach(function (f) { eq(S[f], undefined, f); });
});

console.log('role matrix');
var ALLP = ['dash', 'build', 'quotes', 'customers', 'purchase', 'price', 'masters', 'pricelist', 'profile', 'users', 'companies', 'settings'];
t('admin opens every page', function () { ALLP.forEach(function (p) { eq(S.roleCanOpenPage('admin', p), true, p); }); });
t('manager: everything except the admin pages', function () {
  ALLP.forEach(function (p) { eq(S.roleCanOpenPage('manager', p), ['users', 'companies', 'settings'].indexOf(p) < 0, p); });
});
t('user: no Purchase, no admin pages; quotes / dashboard / customers / price list stay', function () {
  eq(S.STAFF_PAGES.purchase, 1); eq(Object.keys(S.STAFF_PAGES).join(','), 'purchase');
  eq(S.hiddenPagesForRole('user', ALLP).join(','), 'purchase,users,companies,settings');
  ['dash', 'build', 'quotes', 'customers', 'pricelist'].forEach(function (p) { eq(S.roleCanOpenPage('user', p), true, p); });
});
t('unknown, empty or logged-out role is treated as user (least rights)', function () {
  [undefined, null, '', 'Guest', 'superuser'].forEach(function (r) { eq(S.roleCanOpenPage(r, 'purchase'), false); eq(S.roleCanOpenPage(r, 'quotes'), true); eq(S.normRole(r), 'user'); });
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
  eq(S.canDeleteDraft('user', 'u9', own, false), true); eq(S.canDeleteDraft('user', 'u9', other, false), false);
  eq(S.canDeleteDraft('user', 'u9', own, true), false, 'has a purchase list');
  eq(S.canDeleteDraft('manager', 'm', other, false), true);
  eq(S.canDeleteDraft('manager', 'm', { id: 9, status: 'sent' }, false), false, 'only drafts');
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
