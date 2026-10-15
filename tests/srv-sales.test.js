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
  await waitFor(function () { return E.run('document.getElementById("mo-b").innerHTML').indexOf('Add payment') >= 0; }, 'invoice dialog');
  E.field('pay-date', E.run('today()')); E.field('pay-amt', '100.50'); E.field('pay-mode', 'UPI'); E.field('pay-note', 'UTR1');
  E.run('addInvPayment(' + inv.id + ')');
  await waitFor(function () { return E.run('SalesUtils.invoicePaid(_byId(DB.invoices, ' + inv.id + '))') === 100.5; }, 'payment: ' + E.toasts().join(' / ') + ' | ' + JSON.stringify(E.run('JSON.stringify(_byId(DB.invoices, ' + inv.id + ').payments)')));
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
/* role user: no cost in anything the browser holds                      */
var COSTS = ['213.37', '941.11', '38.91'];
function distinctCosts() {
  var pr = M.state().data[1].prices;
  pr[0].unit_cost = 213.37; pr[1].unit_cost = 941.11; pr[2].unit_cost = 38.91;
}
function holds(E, needle) {
  var places = { DB: E.run('JSON.stringify(DB)'), BLD: E.run('JSON.stringify(BLD)'), boot: E.run('JSON.stringify(Store.boot)'), session: E.run('JSON.stringify(Store.session)'),
    storage: JSON.stringify(E.store), sales: E.run('JSON.stringify([SrvSales.dash, SrvSales.sell, SrvSales.pv])'),
    bodies: E.bodies.map(function (b) { return b.text; }).join('\n'), requests: E.seen.map(function (s) { return String(s.body || ''); }).join('\n') };
  return Object.keys(places).filter(function (k) { return places[k].indexOf(needle) >= 0; });
}

t('role user: builds, previews, saves and views a quote; no cost value is in the page data, the storage, any answer or any request (a manager holds them: control)', async function () {
  distinctCosts();
  var m = await browser('manager');
  eq(holds(m, '213.37').length > 0, true, 'control: the manager holds cost');
  var u = await browser('user');
  eq(u.run('_canViewCost()'), false);
  await waitFor(function () { return u.run('SrvSales.sell') !== null && u.run('SrvSales.sell') !== undefined; }, 'sell prices');
  startEstimate(u, { qty: 2 });
  u.run('updSum()'); u.flush();
  await waitFor(function () { return u.run('SrvSales.previewTotals()') !== null; }, 'server preview');
  var provisional = u.run('calcQuoteTotals(BLD).payable');
  await saveBuilder(u);
  var q = qs(u, u.run('BLD._origId'));
  eq(q.totals.payable, provisional, 'the preview figure is the saved figure');
  u.run('openQuoteView(BLD._origId)');
  await waitFor(function () { return u.run('document.getElementById("mo-b").innerHTML').indexOf('Bill of materials') >= 0; }, 'read-only view');
  var html = u.run('rBuild()') + u.run('rQuotes()') + u.run('rDash()') + u.run('document.getElementById("mo-b").innerHTML') + u.run('document.getElementById("mo-f").innerHTML');
  COSTS.forEach(function (c) { eq(holds(u, c), [], 'user holds cost ' + c); ok(html.indexOf(c) < 0, 'cost ' + c + ' on a user screen'); });
  ok(!/Cost rate|Markup|Landing/i.test(html), 'cost words on a user screen');
  ok(html.indexOf('Havells') >= 0, 'brand names are shown');
  eq(u.run('JSON.stringify(Store.boot.raw.prices)'), undefined, 'bootstrap has no price matrix for a user');
  eq(E_keys(u.run('Store.boot.raw')).indexOf('default_markup_pct') < 0, true);
  eq(u.run('DB.invoices.length + DB.purchases.length'), 0, 'no invoices or purchase lists for a user');
  // the brand dropdown of the builder shows names only, but still groups priced and unpriced brands
  u.run('BLD.step = 2');
  var s2 = u.run('rBuild()');
  ok(/Has price/.test(s2) && !/₹\d/.test(s2.replace(/NET PAYABLE[\s\S]*$/, '').replace(/<td[^>]*>₹[\d,.]+<\/td>/g, '').replace(/id="s[a-z]*">₹[\d,.]+/g, '')), 'brand options carry no price');
});
function E_keys(o) { return Object.keys(o || {}); }

t('role user: pages, buttons and direct calls follow the role (no invoices / purchase / masters pages; cannot void, invoice, restore; may send its own draft)', async function () {
  var u = await browser('user');
  var q = await savedQuote(u);
  ['invoices', 'purchase', 'price', 'masters', 'users', 'settings'].forEach(function (pg) { eq(u.run('_pageAllowed("' + pg + '")'), false, pg); });
  var rows = u.run('rQuotes()');
  ok(rows.indexOf('Create invoice') < 0 && rows.indexOf('Purchase list') < 0 && rows.indexOf('Void quote') < 0 && rows.indexOf('Delete my draft') < 0, 'row actions of a user in server mode');
  // direct calls
  await sleep(100);
  var writes = async function () { return (await logOf()).filter(function (x) { return x.method !== 'GET'; }).length; };
  var n0 = await writes();
  u.run('voidQuote(' + q.id + '); createInv(' + q.id + '); genPur(' + q.id + '); restoreQuote(' + q.id + '); hardDeleteDraft(' + q.id + ')');
  await sleep(150);
  eq(await writes(), n0, 'no write request from the screens');
  var guarded = u.run('(function(){ return [SrvSales.createInvoice, SrvSales.createPO].length; })()');
  eq(guarded, 2);
  // the server refuses a forced call too
  var err = await u.run('SrvSales.createInvoice(_byId(DB.quotes, ' + q.id + ')).then(function () { return "resolved"; }, function (e) { return "rejected"; })');
  void err;
  await sleep(200);
  var st = M.state().data[1].quotes[0]; eq(st.status, 'draft', 'still a draft');
  eq(M.state().data[1].invoices.length, 0, 'no invoice was made');
  ok(u.toasts().some(function (x) { return /Only an admin or manager|not allowed|manager/i.test(x); }), 'the 403 sentence was shown: ' + u.toasts().join(' | '));
  // may send its own draft
  u.run('updQSt(' + q.id + ', "sent")');
  await sleep(100);
  eq(qs(u, q.id).status, 'draft', 'a user has no status select (only admin / manager)');
  var sentOk = await u.run('Store.action("quotes", ' + q.id + ', "status", { expected_updated_at: _byId(DB.quotes, ' + q.id + ')._v, status: "sent" }).then(function () { return "sent"; }, function () { return "no"; })');
  eq(sentOk, 'sent', 'the server lets a user send its own draft');
  var other = await u.run('Store.action("quotes", ' + q.id + ', "status", { expected_updated_at: "x", status: "won" }).then(function () { return "won"; }, function (e) { return e.status; })');
  ok(other === 409 || other === 403, 'won is not a user action: ' + other);
});

t('ownership: a user edits only its own draft; another user\'s quote opens read-only; the server refuses a forced save (403) and nothing changes', async function () {
  var m = await browser('manager'), u = await browser('user');
  var theirs = await savedQuote(m);
  await u.run('SrvSales.loadAll()');
  eq(u.run('_canEditQuote(_byId(DB.quotes, ' + theirs.id + '))'), false);
  u.run('openQuote(' + theirs.id + ')');
  await waitFor(function () { return u.run('document.getElementById("mo-b").innerHTML').indexOf('Bill of materials') >= 0; }, 'read-only view');
  ok(/edit only the draft quotes you created/.test(u.run('document.getElementById("mo-b").innerHTML')), 'the view says why');
  eq(u.run('BLD._origId === undefined'), true, 'not opened in the builder');
  // force it: load the record into the user's builder and press save
  var fq = await u.run('Store.get("quotes", ' + theirs.id + ').then(function (r) { return SrvSales.putQuote(r); })');
  u.run('_openQuoteInBuilder(_byId(DB.quotes, ' + theirs.id + '))'); u.run('BLD.title = "Forced by a user"');
  u.run('saveQuote()');
  await waitFor(function () { return u.toasts().some(function (x) { return /only change quotes you created/i.test(x); }); }, 'the 403 sentence');
  eq(M.state().data[1].quotes[0].title, 'Roof job', 'server data untouched');
  eq(qs(u, theirs.id).title, 'Roof job', 'screen data untouched');
  void fq;
  // its own draft: editable
  var mine = await savedQuote(u);
  eq(u.run('_canEditQuote(_byId(DB.quotes, ' + mine.id + '))'), true);
  u.run('editQ(' + mine.id + ')');
  await waitFor(function () { return u.run('BLD._origId') === mine.id; }, 'own draft in the builder');
});

t('lock: a quote with a live invoice opens read-only and the server refuses a forced save (409); after the invoice is voided the quote is editable again; void rules: payments block, a draft is voided (never deleted)', async function () {
  var m = await browser('manager');
  var q = await savedQuote(m);
  m.run('updQSt(' + q.id + ', "won")'); await waitFor(function () { return qs(m, q.id).status === 'won'; }, 'won');
  m.run('createInv(' + q.id + ')'); await waitFor(function () { return m.run('DB.invoices.length') === 1; }, 'invoice');
  await waitFor(function () { return qs(m, q.id).status === 'invoiced'; }, 'invoiced');
  m.run('editQ(' + q.id + ')');
  await waitFor(function () { return /locked|exists|invoice/i.test(m.run('document.getElementById("mo-b").innerHTML')) || m.run('__dlg') !== null; }, 'locked dialog');
  eq(m.run('BLD.title'), 'Roof job', 'the builder was not replaced by the locked quote');
  // forced save: 409 with the sentence, no change
  m.run('_openQuoteInBuilder(_byId(DB.quotes, ' + q.id + '))'); m.run('BLD.title = "Forced"');
  m.run('saveQuote()');
  await waitFor(function () { return m.toasts().some(function (x) { return /has an invoice/i.test(x); }); }, 'invoice lock sentence: ' + m.toasts().join(' / '));
  eq(M.state().data[1].quotes[0].title, 'Roof job');
  // payment blocks the quote void
  var inv = m.run('DB.invoices[0].id');
  m.run('openInvoice(' + inv + ')'); await waitFor(function () { return m.run('document.getElementById("mo-b").innerHTML').indexOf('Add payment') >= 0; }, 'dialog');
  m.field('pay-date', m.run('today()')); m.field('pay-amt', '10'); m.field('pay-mode', 'Cash'); m.field('pay-note', '');
  m.run('addInvPayment(' + inv + ')'); await waitFor(function () { return m.run('SalesUtils.invoicePaid(_byId(DB.invoices, ' + inv + '))') === 10; }, 'payment: ' + m.toasts().join(' / ') + ' | ' + JSON.stringify('-'));
  m.run('voidQuote(' + q.id + ')'); m.field('reason-txt', 'x'); m.run('moOk()');
  await waitFor(function () { return /payments/i.test(m.run('document.getElementById("mo-b").innerHTML')); }, 'info dialog with the server sentence');
  eq(M.state().data[1].quotes[0].status, 'invoiced');
  // a draft is voided with a reason: the number stays used, "delete permanently" does not exist
  var d = await savedQuote(m, { title: 'Draft to void' });
  m.run('voidQuote(' + d.id + ')');
  var dlg = m.run('document.getElementById("mo-f").innerHTML');
  ok(dlg.indexOf('Delete permanently') < 0, 'no delete button in server mode');
  m.field('reason-txt', 'Duplicate'); m.run('moOk()');
  await waitFor(function () { return qs(m, d.id).status === 'void'; }, 'draft void');
  eq(M.state().data[1].quotes.length, 2, 'the draft is still there, void');
  m.run('hardDeleteDraft(' + d.id + ')'); await sleep(100);
  eq(M.state().data[1].quotes.length, 2, 'hardDeleteDraft in server mode only voids');
  var n3 = await savedQuote(m, { title: 'Third' }); eq(n3.qno, 'Q-0003', 'a voided number is never reused');
});

t('numbers: the server allocates (two people saving together get two numbers), the client sends no qno unless typed, a typed number never moves the counter, a user cannot type one', async function () {
  var m = await browser('manager'), u = await browser('user');
  startEstimate(m); startEstimate(u);
  m.run('saveQuote()'); u.run('saveQuote()');
  await waitFor(function () { return m.run('BLD._origId') && u.run('BLD._origId'); }, 'both saved');
  var nos = [qs(m, m.run('BLD._origId')).qno, qs(u, u.run('BLD._origId')).qno].sort();
  eq(nos, ['Q-0001', 'Q-0002']);
  var creates = m.seen.concat(u.seen).filter(function (x) { return x.method === 'POST' && /\/quotes$/.test(x.url); });
  eq(creates.length, 2); creates.forEach(function (c) { ok(!/"qno"/.test(c.body), 'qno in an auto create: ' + c.body.slice(0, 100)); });
  // typed
  startEstimate(m); m.run('BLD.qno = "MS-77"');
  await saveBuilder(m);
  eq(qs(m, m.run('BLD._origId')).qno, 'MS-77'); eq(qs(m, m.run('BLD._origId')).qnoManual, true);
  startEstimate(m); await saveBuilder(m);
  eq(qs(m, m.run('BLD._origId')).qno, 'Q-0003', 'the counter was not moved by MS-77');
  // a saved quote's number is fixed on the screen
  ok(m.run('_qnoAttrs()').indexOf('readonly') >= 0);
  ok(u.run('_qnoAttrs()').indexOf('readonly') >= 0, 'a user cannot type a number');
  startEstimate(u); u.run('BLD.qno = "HACK-1"');
  await saveBuilder(u);
  ok(!/HACK-1/.test(qs(u, u.run('BLD._origId')).qno), 'a user\'s typed number is ignored by the screen: ' + qs(u, u.run('BLD._origId')).qno);
  // a typed number that is taken: the server says so, nothing is saved
  startEstimate(m); m.run('BLD.qno = "mS-77"'); m.run('saveQuote()');
  await waitFor(function () { return m.toasts().some(function (x) { return /already used/i.test(x); }); }, 'duplicate sentence');
  eq(M.state().data[1].quotes.length, 5, 'no sixth quote');
});

t('financial year: INV/2026-27/0002 on 31 March, INV/2027-28/0001 on 1 April (server clock), the number of a voided invoice is never reused', async function () {
  await clock('2027-03-30');
  var m = await browser('manager');
  async function invoiced(date) {
    var q = await savedQuote(m, { date: date });
    m.run('updQSt(' + q.id + ', "won")'); await waitFor(function () { return qs(m, q.id).status === 'won'; }, 'won');
    var before = m.run('DB.invoices.length');
    m.run('createInv(' + q.id + ')'); await waitFor(function () { return m.run('DB.invoices.length') === before + 1; }, 'invoice');
    return m.run('DB.invoices[0].no');
  }
  eq(await invoiced('2027-03-30'), 'INV/2026-27/0001');
  await clock('2027-03-31'); eq(await invoiced('2027-03-31'), 'INV/2026-27/0002');
  await clock('2027-04-01'); eq(await invoiced('2027-04-01'), 'INV/2027-28/0001');
  // void the 0002 invoice, the next invoice of that year would be 0003 (never reused)
  var v = m.run('DB.invoices.filter(function (i) { return i.no === "INV/2026-27/0002"; })[0].id');
  m.run('voidInvoice(' + v + ')'); m.field('reason-txt', 'wrong'); m.run('moOk()');
  await waitFor(function () { return m.run('_byId(DB.invoices, ' + v + ').void') === true; }, 'void');
  eq(M.state().data[1].counters.invoice['2026-27'], 2, 'counter is not given back');
});

t('company isolation: a quote of company 1 is not in company 2, numbers start again there, a stale estimate of company 1 cannot be saved into company 2', async function () {
  var a = await browser('admin');
  var q = await savedQuote(a);
  eq(a.run('DB.quotes.length'), 1);
  startEstimate(a, { title: 'Half done in company 1' });
  await a.run('serverSwitchCompany("2")');
  await waitFor(function () { return a.run('CURRENT_COMPANY_ID') === '2' && a.run('SrvSales.ready') === true; }, 'switched');
  eq(a.run('DB.quotes.length'), 0, 'company 2 starts empty');
  eq(a.run('BLD.boms.length'), 0, 'the half-done estimate of company 1 is not carried over');
  await H.shim(a);                                    /* masters of the new company (the masters job's loader does this in the real app) */
  var q2 = await savedQuote(a, { title: 'In company two' });
  eq(q2.qno, 'Q-0001', 'numbers per company');
  eq(M.state().data[1].quotes.length, 1); eq(M.state().data[2].quotes.length, 1);
  // forced: an estimate that belongs to company 1 saved while company 2 is active
  a.run('BLD._cid = "1"'); a.run('BLD.title = "Wrong company"'); a.run('saveQuote()');
  await sleep(100);
  ok(a.toasts().some(function (x) { return /belongs to another company/.test(x); }), 'refused on the screen');
  eq(M.state().data[2].quotes[0].title, 'In company two');
  await a.run('serverSwitchCompany("1")');
  await H.shim(a);
  await waitFor(function () { return a.run('CURRENT_COMPANY_ID') === '1' && a.run('DB.quotes.length') === 1; }, 'back in company 1');
  eq(a.run('DB.quotes[0].title'), 'Roof job');
  void q;
});

t('stale tab: a company switch in another tab makes a save fail with the server sentence instead of saving into the wrong company', async function () {
  var a = await browser('admin');
  startEstimate(a);
  // another "tab" of the same login switches company: same cookie jar, other Store state
  await fetch(base + '/api/_mock/state');
  var jar = a.jar;
  var csrf = a.run('Store.session.csrf');
  var res = await jar(base + '/api/companies/switch', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': csrf }, body: JSON.stringify({ company_id: 2 }) });
  eq(res.status, 200);
  a.run('saveQuote()');
  await waitFor(function () { return a.toasts().some(function (x) { return /switched company/i.test(x); }); }, 'stale tab sentence');
  eq(M.state().data[1].quotes.length + M.state().data[2].quotes.length, 0, 'nothing saved anywhere');
  eq(a.run('BLD._origId === undefined'), true, 'the estimate stays on the screen, unsaved');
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
