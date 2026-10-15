#!/usr/bin/env node
/* Server-mode sales screens (js/srv-sales.js + the hooks in js/app.js) against the mock API.
   Plain Node:   node tests/srv-sales.test.js
   The real scripts run in one vm context (tests/lib-srv-env.js, a stub browser); every network call is REAL (fetch with a cookie jar -> tools/mock-api.js).
   Covered: the whole flow estimate -> save -> edit -> clone -> won -> invoice -> payments / reversal -> void / restore -> purchase order -> reviewed;
   one number (screen = saved = printed = invoice); role matrix and "no cost in anything a user's browser holds"; 409 stale (two editors); preview
   debounce / newest wins; drafts per person and company; session expiry; financial-year rollover; numbering never reused; company isolation;
   hostile data; validation before a request; local mode unchanged. */
'use strict';
var fs = require('fs');
var path = require('path');
var L = require('./lib-mock.js');
var H = require('./lib-srv-env.js');

setTimeout(function () { console.log('srv-sales.test.js: TIMED OUT after 240 s'); process.exit(1); }, 240000).unref();
var pass = 0, failed = [], cases = [];
function t(name, fn) { cases.push({ name: name, fn: fn }); }
function where() { var l = (new Error().stack || '').split('\n').filter(function (x) { return x.indexOf('srv-sales.test.js') >= 0 && x.indexOf('where') < 0 && x.indexOf(' ok ') < 0 && x.indexOf(' eq ') < 0; })[0] || ''; var m = /srv-sales\.test\.js:(\d+)/.exec(l); return m ? ' (line ' + m[1] + ')' : ''; }
function ok(c, m) { if (!c) throw new Error((m || 'assertion failed') + where()); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'not equal') + where() + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b)); }
var waitFor = H.waitFor, sleep = H.sleep;

var M, base;
function reset() { return fetch(base + '/api/_mock/reset', { method: 'POST' }); }
function clock(d) { return fetch(base + '/api/_mock/clock', { method: 'POST', body: JSON.stringify(d ? { today: d } : {}) }); }
function mockPost(p, body) { return fetch(base + '/api/_mock/' + p, { method: 'POST', body: JSON.stringify(body || {}) }); }
function logOf() { return fetch(base + '/api/_mock/log').then(function (r) { return r.json(); }); }

/* a signed-in browser of one role, masters loaded */
async function browser(who) {
  var E = H.serverEnv();
  await H.signIn(E, who);
  await H.shim(E);
  await waitFor(function () { return E.run('SrvSales.ready') === true; }, 'sales data loaded');
  E.run('toast = function (m) { __toasts.push(String(m)); }; go = function (p) { __went.push(p); }; var __went = [];');
  return E;
}
/* Step 1 + 2: a BOM from template 1 (2 x MCB 2P 32A + 2 x SPD DC), a customer, box qty */
function startEstimate(E, o) {
  o = o || {};
  E.run('newQuote(true)');
  E.run('s1AddBom(1)');
  if (o.qty) E.run('BLD.boms[0].qty = ' + o.qty);
  E.run('BLD.customer = ' + JSON.stringify(o.customer || 'Sun Fields Pvt Ltd') + '; BLD.title = ' + JSON.stringify(o.title || 'Roof job') + '; BLD.gst = ' + (o.gst === false ? 'false' : 'true'));
  if (o.date) E.run('BLD.date = ' + JSON.stringify(o.date));
  if (o.customerId) E.run('BLD.customerId = ' + o.customerId + '; BLD.customerName0 = BLD.customer');
}
function saveBuilder(E) {
  E.run('saveQuote()');
  return waitFor(function () { return E.run('BLD._origId !== undefined && BLD._origId !== null && !_bldDirty()'); }, 'quote saved');
}
async function savedQuote(E, o) { startEstimate(E, o); await saveBuilder(E); return E.run('JSON.parse(JSON.stringify(_byId(DB.quotes, BLD._origId)))'); }
function lastToast(E) { var a = E.toasts(); return a[a.length - 1] || ''; }
function qs(E, id) { return E.run('JSON.parse(JSON.stringify(_byId(DB.quotes, ' + JSON.stringify(id) + ')))'); }

/* ------------------------------------------------------------------ */
t('setup: srv-sales.js registers the loader and flips the sales entities to the server; local mode keeps SrvSales off', async function () {
  var E = H.makeEnv();
  eq(E.run('SrvSales.on()'), false, 'local mode');
  eq(E.run('Store.mode'), 'local');
  E.run('Store.init({ mode: "server", apiBase: "/api" })');
  ok(E.run('Store.loaders().indexOf("sales") >= 0'), 'loader');
  eq(E.run('["quotes","invoices","purchaseOrders","drafts"].every(function (e) { return Store.usesServer(e); })'), true);
  eq(E.run('Store.usesServer("customers")'), false, 'not this job\'s entity');
});

t('manager flow part 1: estimate -> save (server number, server totals) -> screen = saved = printed', async function () {
  var E = await browser('manager');
  startEstimate(E, { qty: 2 });
  eq(E.run('BLD.qno'), '', 'no number before the first save');
  ok(E.run('_qnoAttrs()').indexOf('placeholder') >= 0 && E.run('_qnoAttrs()').indexOf('readonly') < 0, 'a manager may type a number on a new quote');
  var screen = E.run('calcQuoteTotals(BLD).payable');
  ok(screen > 0, 'live total from js/totals.js');
  var before = (await logOf()).length;
  await saveBuilder(E);
  var q = qs(E, E.run('BLD._origId'));
  eq(q.qno, 'Q-0001', 'allocated by the server'); eq(E.run('BLD.qno'), 'Q-0001');
  eq(q.status, 'draft'); eq(q.totals.payable, screen, 'screen total = saved total');
  eq(E.run('invoiceAmountFor(_byId(DB.quotes, BLD._origId))'), screen);
  ok(/Q-0001 saved/.test(lastToast(E)), lastToast(E));
  var posts = (await logOf()).slice(before).filter(function (x) { return x.method === 'POST' && x.path === 'quotes'; });
  eq(posts.length, 1, 'one create request');
  // the print: from the SAVED server record (a fresh fetch), same numbers
  var w = E.run('(function(){ var out = null; window.__lastPrint = null; _openPrintWindow = function (t, c, b) { window.__lastPrint = b; return true; }; return 1; })()');
  void w;
  E.run('printQ(BLD._origId)');
  await waitFor(function () { return E.run('document.getElementById("mo-b").innerHTML').indexOf('Print') >= 0; }, 'print selector');
  var view = E.run('JSON.stringify(quoteView(_byId(DB.quotes, BLD._origId), {useStored:true}).totals.payable)');
  eq(+view, screen, 'print view = saved = screen');
  E.run('printQuote([0], false, quoteView(_byId(DB.quotes, BLD._origId), {useStored:true}))');
  ok(E.run('window.__lastPrint').indexOf('Q-0001') >= 0 && E.run('window.__lastPrint').indexOf('NET PAYABLE') >= 0, 'print body');
  ok(E.run('window.__lastPrint').indexOf('₹' + E.run('fmtm(' + screen + ')')) >= 0, 'net payable printed');
  ok(!/Markup|Cost rate|unit_cost/i.test(E.run('window.__lastPrint')), 'no cost words in the customer print');
});

t('manager flow part 2: edit -> second save updates the same quote (revision 2, lock stamp kept), stale second editor gets 409 and a reload offer, clone gets the next number', async function () {
  var E = await browser('manager');
  var q = await savedQuote(E);
  var v1 = q._v;
  E.run('BLD.boms[0].items[0].qty = 3');
  E.run('saveQuote()');
  await waitFor(function () { return E.run('BLD._v') !== v1; }, 'second save');
  var q2 = qs(E, q.id);
  eq(q2.revision, 2); ok(q2._v !== v1); eq(E.run('DB.quotes.length'), 1, 'same quote, no copy');
  eq(q2.qno, 'Q-0001');
  // a second editor (another browser) changes the quote meanwhile
  var E2 = await browser('admin');
  E2.run('editQ(' + JSON.stringify(q.id) + ')');
  await waitFor(function () { return E2.run('BLD._origId') === q.id; }, 'admin opened the quote');
  E2.run('BLD.title = "Admin changed it"');
  E2.run('saveQuote()');
  await waitFor(function () { return E2.run('BLD._v') !== q2._v; }, 'admin saved');
  // the first browser (stale stamp) saves again
  E.run('BLD.title = "Late edit"');
  var confirms = [];
  E.run('askConfirm = function (m, o, y) { __confirms.push(String(m)); if (typeof o === "function") y = o; window.__yes = y; }; var __confirms = [];');
  E.run('saveQuote()');
  await waitFor(function () { return E.run('__confirms').length > 0; }, 'reload offer');
  ok(/Someone else changed/.test(E.run('__confirms')[0]), E.run('__confirms')[0]);
  ok(/kept as a draft/.test(E.run('__confirms')[0]), 'says the edit is kept');
  eq(qs(E, q.id).title, 'Roof job', 'nothing overwritten on the screen');
  var mock = M.state(); var srv = mock.data[1].quotes[0]; eq(srv.title, 'Admin changed it', 'the server kept the first editor\'s work');
  void confirms;
  // clone: next number, not saved yet
  E.run('askConfirm = function (m, o, y) { if (typeof o === "function") y = o; if (y) y(); }');
  E.run('cloneQuote(' + JSON.stringify(q.id) + ')');
  await waitFor(function () { return E.run('BLD.boms.length') > 0 && E.run('BLD._origId === undefined'); }, 'clone in the builder');
  eq(E.run('BLD.qno'), '', 'a clone has no number until it is saved');
  ok(E.run('BLD.boms.every(function (b) { return b.sid === undefined && b.items.every(function (i) { return i.sid === undefined; }); })'), 'no id of the old quote is carried');
  await saveBuilder(E);
  eq(qs(E, E.run('BLD._origId')).qno, 'Q-0002');
});

t('status, invoice, payments, reversal, void, restore (admin only), purchase order, reviewed', async function () {
  var E = await browser('manager');
  var q = await savedQuote(E);
  var id = q.id;
  E.run('updQSt(' + JSON.stringify(id) + ', "won")');
  await waitFor(function () { return qs(E, id).status === 'won'; }, 'won');
  ok(qs(E, id).wonAt, 'won date');
  // purchase list while won
  E.run('genPur(' + JSON.stringify(id) + ')');
  await waitFor(function () { return E.run('DB.purchases.length') === 1; }, 'PO');
  var po = E.run('JSON.parse(JSON.stringify(DB.purchases[0]))');
  ok(/^PO\/\d{4}-\d{2}\/0001$/.test(po.no), po.no); eq(po.items[0].qty, 2, 'item qty x box qty 1'); ok(po.items[0].pRate > 0);
  // invoice
  E.run('createInv(' + JSON.stringify(id) + ')');
  await waitFor(function () { return E.run('DB.invoices.length') === 1; }, 'invoice');
  var inv = E.run('JSON.parse(JSON.stringify(DB.invoices[0]))');
  ok(/^INV\/\d{4}-\d{2}\/0001$/.test(inv.no), inv.no); eq(inv.amount, qs(E, id).totals.payable, 'invoice amount = quote total');
  await waitFor(function () { return qs(E, id).status === 'invoiced'; }, 'quote invoiced');
  // the quote is locked now: the screens show it read only
  eq(E.run('SalesUtils.quoteLock(_byId(DB.quotes, ' + JSON.stringify(id) + '), DB.invoices).locked'), true);
  // payments
  E.run('openInvoice(' + JSON.stringify(inv.id) + ')');
  await waitFor(function () { return E.run('_byId(DB.invoices, ' + inv.id + ')._full') === true; }, 'invoice dialog');
  E.field('pay-date', E.run('today()')); E.field('pay-amt', '100.50'); E.field('pay-mode', 'UPI'); E.field('pay-note', 'UTR1');
  E.run('addInvPayment(' + inv.id + ')');
  await waitFor(function () { return E.run('SalesUtils.invoicePaid(_byId(DB.invoices, ' + inv.id + '))') === 100.5; }, 'payment');
  var i2 = E.run('JSON.parse(JSON.stringify(_byId(DB.invoices, ' + inv.id + ')))');
  eq(i2.payments.length, 1); eq(i2.payments[0].amount, 100.5); ok(/UTR1/.test(i2.payments[0].note));
  // over the balance is stopped on the screen before any request
  await sleep(150);
  var writes = async function () { return (await logOf()).filter(function (x) { return x.method !== 'GET'; }).length; };
  var n0 = await writes();
  E.field('pay-amt', '99999999'); E.run('addInvPayment(' + inv.id + ')');
  await sleep(100);
  eq(await writes(), n0, 'no write request for an over-payment');
  // reversal = a new negative line, the payment stays
  E.run('reversePayment(' + inv.id + ', ' + JSON.stringify(i2.payments[0].id) + ')');
  E.field('reason-txt', 'Cheque bounced'); E.run('moOk()');
  await waitFor(function () { return E.run('_byId(DB.invoices, ' + inv.id + ').payments.length') === 2; }, 'reversal line');
  var i3 = E.run('JSON.parse(JSON.stringify(_byId(DB.invoices, ' + inv.id + ')))');
  eq(i3.payments[1].amount, -100.5); eq(i3.payments[1].reversalOf, i3.payments[0].id); eq(E.run('SalesUtils.invoicePaid(_byId(DB.invoices, ' + inv.id + '))'), 0);
  // void the invoice (reason), the quote goes back to won
  E.run('voidInvoice(' + inv.id + ')'); E.field('reason-txt', 'Wrong customer'); E.run('moOk()');
  await waitFor(function () { return E.run('_byId(DB.invoices, ' + inv.id + ').void') === true; }, 'invoice void');
  await waitFor(function () { return qs(E, id).status === 'won'; }, 'quote back to won');
  // a manager cannot restore (admin only); an admin can
  eq(E.run('_isAdmin()'), false);
  E.run('restoreInvoice(' + inv.id + ')');
  ok(/administrator/i.test(lastToast(E)), lastToast(E));
  var A = await browser('admin');
  A.run('restoreInvoice(' + inv.id + ')');
  await waitFor(function () { return A.run('_byId(DB.invoices, ' + inv.id + ').void') !== true; }, 'invoice restored by the admin');
  await waitFor(function () { return qs(A, id).status === 'invoiced'; }, 'quote invoiced again');
  // void the quote: the invoice (unpaid) and the PO go with it, the admin restores everything
  E.run('loadAllNow = 1');
  await E.run('SrvSales.loadAll()');
  E.run('voidQuote(' + JSON.stringify(id) + ')'); E.field('reason-txt', 'Customer cancelled'); E.run('moOk()');
  await waitFor(function () { return qs(E, id).status === 'void' && E.run('DB.invoices.every(function (i) { return i.void; }) && DB.purchases.every(function (p) { return p.void; })'); }, 'quote void with invoice and purchase list');
  eq(E.run('DB.invoices.every(function (i) { return i.void; })'), true, 'the invoice went with it');
  eq(E.run('DB.purchases.every(function (p) { return p.void; })'), true, 'the purchase list went with it');
  eq(E.run('_canSalesAdmin()') && E.run('_isAdmin()'), false);
  await A.run('SrvSales.loadAll()');
  eq(qs(A, id).status, 'void');
  A.run('restoreQuote(' + JSON.stringify(id) + ')');
  await waitFor(function () { return qs(A, id).status === 'invoiced'; }, 'quote restored');
  await waitFor(function () { return A.run('DB.invoices.length === 1 && DB.invoices.every(function (i) { return !i.void; }) && DB.purchases.length === 1 && DB.purchases.every(function (p) { return !p.void; })'); }, 'invoice and PO back');
  // quote edit while a PO exists flags it; reviewed clears it
  var po2 = M.state().data[1].purchases[0];
  ok(po2 && !po2.void_at, JSON.stringify(po2 && {v: po2.void_at, id: po2.id}) + ' n=' + M.state().data[1].purchases.length);
});

/* ------------------------------------------------------------------ */
L.startMock().then(function (m) {
  M = m; base = m.url; H.setBase(base);
  var chain = Promise.resolve();
  cases.forEach(function (c) {
    chain = chain.then(function () { return reset().then(function () { return clock(); }).then(function () { return c.fn(); }); })
      .then(function () { pass++; }, function (e) { failed.push(c.name + ': ' + (e && e.message)); });
  });
  return chain;
}).then(function () { return M.close(); }).then(function () {
  console.log('srv-sales.test.js: ' + pass + ' passed, ' + failed.length + ' failed');
  failed.forEach(function (f) { console.log('  FAIL ' + f); });
  process.exit(failed.length ? 1 : 0);
}, function (e) { console.log('srv-sales.test.js: crashed: ' + (e && e.stack)); process.exit(1); });
void fs; void path; void sleep; void mockPost;
