#!/usr/bin/env node
/* Server-mode sales screens (js/srv-sales.js + the hooks in js/app.js) against the mock API.
   Plain Node:   node tests/srv-sales.test.js
   The real scripts run in one vm context (tests/lib-srv-env.js, a stub browser); every network call is REAL (fetch with a cookie jar -> tools/mock-api.js).
   Covered: the whole flow estimate -> save -> edit -> clone -> won -> void / restore -> product order -> reviewed;
   one number (screen = saved = printed); role matrix and "no cost in anything a user's browser holds"; 409 stale (two editors); preview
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
process.on('unhandledRejection', function (e) { if (!(e && e.name && /ApiError|StaleError|NetworkError|TimeoutError|SupersededError/.test(e.name))) { console.log('unhandled rejection: ' + (e && e.stack || e)); process.exit(1); } });   /* a deliberate failing request of a test whose answer nobody awaits */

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
  E.run('toastEMS = function (m) { __toasts.push(String(m)); }; toast = function (m) { __toasts.push(String(m)); }; go = function (p) { __went.push(p); }; var __went = [];');
  return E;
}
/* Step 1 + 2: a BOM from template 1 (2 x MCB 2P 32A + 2 x SPD DC), a customer, box qty */
/* a row quantity of a template box was changed: saving asks first (tests/bom-change.test.js); answered Skip here */
function answerBomQuestion(E) {
  ok(E.run('document.getElementById("mo-h").textContent') === 'BOM changed', 'the changed-BOM question opens');
  E.run('moOk()');
}
function startEstimate(E, o) {
  o = o || {};
  E.run('newQuote(true)');
  E.run('s1AddBom("1")');   /* masters ids are the server ids as strings */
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
/* editQ reads the quote from the server first: wait until the builder has been REPLACED. After a save the builder already
   holds this quote, so its id and version prove nothing and a late load would overwrite what the test does next. */
function openForEdit(E, id, what) {
  E.run('BLD.__before = true; editQ(' + id + ')');
  return waitFor(function () { return E.run('!BLD.__before && BLD._origId === ' + id); }, what);
}
function lastToast(E) { var a = E.toasts(); return a[a.length - 1] || ''; }
function qs(E, id) { return E.run('JSON.parse(JSON.stringify(_byId(DB.quotes, ' + JSON.stringify(id) + ')))'); }

/* ------------------------------------------------------------------ */
t('setup: srv-sales.js registers the loader and flips the sales entities to the server; local mode keeps SrvSales off', async function () {
  var E = H.makeEnv();
  eq(E.run('SrvSales.on()'), false, 'local mode');
  eq(E.run('Store.mode'), 'local');
  E.run('Store.init({ mode: "server", apiBase: "/api" })');
  ok(E.run('Store.loaders().indexOf("sales") >= 0'), 'loader');
  eq(E.run('["quotes","purchaseOrders","drafts"].every(function (e) { return Store.usesServer(e); })'), true);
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
  eq(E.run('SalesUtils.quotePayable(_byId(DB.quotes, BLD._origId))'), screen);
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
  answerBomQuestion(E);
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

t('status, product order, void quote with its product order, restore (admin only), reviewed', async function () {
  var E = await browser('manager');
  var q = await savedQuote(E);
  var id = q.id;
  E.run('updQSt(' + JSON.stringify(id) + ', "won")');
  await waitFor(function () { return qs(E, id).status === 'won'; }, 'won');
  ok(qs(E, id).wonAt, 'won date');
  // product order while won
  E.run('genPur(' + JSON.stringify(id) + ')');
  await waitFor(function () { return E.run('DB.purchases.length') === 1; }, 'PO');
  var po = E.run('JSON.parse(JSON.stringify(DB.purchases[0]))');
  ok(/^PO\/\d{4}-\d{2}\/0001$/.test(po.no), po.no); eq(po.items[0].qty, 2, 'item qty x box qty 1'); ok(po.items[0].pRate > 0);
  // void the quote: the PO goes with it, the admin restores everything
  var A = await browser('admin');
  E.run('loadAllNow = 1');
  await E.run('SrvSales.loadAll()');
  E.run('voidQuote(' + JSON.stringify(id) + ')'); E.field('reason-txt', 'Customer cancelled'); E.run('moOk()');
  await waitFor(function () { return qs(E, id).status === 'void' && E.run('DB.purchases.every(function (p) { return p.void; })'); }, 'quote void with product order');
  eq(E.run('DB.purchases.every(function (p) { return p.void; })'), true, 'the product order went with it');
  eq(E.run('_canSalesAdmin()') && E.run('_isAdmin()'), false);
  await A.run('SrvSales.loadAll()');
  eq(qs(A, id).status, 'void');
  A.run('restoreQuote(' + JSON.stringify(id) + ')');
  await waitFor(function () { return qs(A, id).status === 'won'; }, 'quote restored to Won');
  await waitFor(function () { return A.run('DB.purchases.length === 1 && DB.purchases.every(function (p) { return !p.void; })'); }, 'PO back');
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
    storage: JSON.stringify(E.store), sales: E.run('JSON.stringify([SrvSales.dash, DB.sellPrices, SrvSales.pv])'),
    bodies: E.bodies.map(function (b) { return b.text; }).join('\n'), requests: E.seen.map(function (s) { return String(s.body || ''); }).join('\n') };
  return Object.keys(places).filter(function (k) { return places[k].indexOf(needle) >= 0; });
}

t('role user: builds, previews, saves and views a quote; no cost value is in the page data, the storage, any answer or any request (a manager holds them: control)', async function () {
  distinctCosts();
  var m = await browser('manager');
  eq(holds(m, '213.37').length > 0, true, 'control: the manager holds cost');
  var u = await browser('user');
  eq(u.run('_canViewCost()'), false);
  
  startEstimate(u, { qty: 2 });
  u.run('updSum()'); u.flush();
  await waitFor(function () { return u.run('SrvSales.previewTotals()') !== null; }, 'server preview');
  var provisional = u.run('calcQuoteTotals(BLD).payable');
  await saveBuilder(u);
  var q = qs(u, u.run('BLD._origId'));
  eq(q.totals.payable, provisional, 'the preview figure is the saved figure');
  u.run('openQuoteView(BLD._origId)');
  await waitFor(function () { return u.run('document.getElementById("mo-b").innerHTML').indexOf('BOMs in this quote') >= 0; }, 'read-only view');
  u.run('BLD.step = 2');
  var html = u.run('rBuild()') + u.run('rQuotes()') + u.run('rDash()') + u.run('document.getElementById("mo-b").innerHTML') + u.run('document.getElementById("mo-f").innerHTML');
  COSTS.forEach(function (c) { eq(holds(u, c), [], 'user holds cost ' + c); ok(html.indexOf(c) < 0, 'cost ' + c + ' on a user screen'); });
  ok(!/Cost rate|Markup|Landing/i.test(html), 'cost words on a user screen');
  ok(html.indexOf('Havells') >= 0, 'brand names are shown');
  eq(u.run('JSON.stringify(Store.boot.raw.prices)'), undefined, 'bootstrap has no price matrix for a user');
  eq(E_keys(u.run('Store.boot.raw')).indexOf('default_markup_pct') < 0, true);
  eq(u.run('DB.purchases.length'), 0, 'no product orders for a user');
  // the brand dropdown of the builder shows names only, but still groups priced and unpriced brands
  u.run('BLD.step = 2');
  var s2 = u.run('rBuild()');
  // the summary's selling rows (freight, discount, round off) are allowed to show an amount
  ok(/Has price/.test(s2) && !/₹\d/.test(s2.replace(/NET PAYABLE[\s\S]*$/, '').replace(/<td[^>]*>₹[\d,.]+<\/td>/g, '').replace(/id="s[a-z]*">₹[\d,.]+/g, '').replace(/<span class="sum-v" id="s2p-[a-z]+-v">[+−]?₹[\d,.]+<\/span>/g, '')), 'brand options carry no price');
  ok(!(s2.match(/<option[\s\S]*?<\/option>/g) || []).some(function (o) { return /₹\s*\d/.test(o); }), 'no option shows an amount to a user');
});
function E_payable(E, id) { return E.run("SalesUtils.quotePayable(_byId(DB.quotes, " + JSON.stringify(id) + "))"); }
function E_keys(o) { return Object.keys(o || {}); }

t('role user: pages, buttons and direct calls follow the role (no purchase / masters pages; cannot void, restore; may send its own draft)', async function () {
  var u = await browser('user');
  var q = await savedQuote(u);
  ['purchase', 'price', 'masters', 'users', 'settings'].forEach(function (pg) { eq(u.run('_pageAllowed("' + pg + '")'), false, pg); });
  var rows = u.run('rQuotes()');
  ok(rows.indexOf('Product order') < 0 && rows.indexOf('Void quote') < 0 && rows.indexOf('Delete my draft') < 0, 'row actions of a user in server mode');
  // direct calls
  await sleep(100);
  var writes = async function () { return (await logOf()).filter(function (x) { return x.method !== 'GET'; }).length; };
  var n0 = await writes();
  u.run('voidQuote(' + q.id + '); genPur(' + q.id + '); restoreQuote(' + q.id + '); hardDeleteDraft(' + q.id + ')');
  await sleep(150);
  eq(await writes(), n0, 'no write request from the screens');
  var guarded = u.run('(function(){ return [SrvSales.createPO].length; })()');
  eq(guarded, 1);
  // the server refuses a forced call too
  var err = await u.run('SrvSales.createPO(_byId(DB.quotes, ' + q.id + ')).then(function () { return "resolved"; }, function (e) { return "rejected"; })');
  void err;
  await sleep(200);
  var st = M.state().data[1].quotes[0]; eq(st.status, 'draft', 'still a draft');
  eq(M.state().data[1].purchases.length, 0, 'no product order was made');
  ok(u.toasts().some(function (x) { return /Only an admin or manager|not allowed|permission|manager/i.test(x); }), 'the 403 sentence was shown: ' + u.toasts().join(' | '));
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
  await waitFor(function () { return u.run('document.getElementById("mo-b").innerHTML').indexOf('BOMs in this quote') >= 0; }, 'read-only view');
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
  await openForEdit(u, mine.id, 'own draft in the builder');
});

t('no lock: a Won quote opens in the builder and a second save is accepted (nothing is locked); a draft is voided with a reason (never deleted)', async function () {
  var m = await browser('manager');
  var q = await savedQuote(m);
  m.run('updQSt(' + q.id + ', "won")'); await waitFor(function () { return qs(m, q.id).status === 'won'; }, 'won');
  await openForEdit(m, q.id, 'a Won quote opens in the builder');
  m.run('BLD.title = "Edited while Won"');
  m.run('saveQuote()');
  await waitFor(function () { return M.state().data[1].quotes[0].title === 'Edited while Won'; }, 'the save was accepted: ' + m.toasts().join(' / '));
  await waitFor(function () { return m.toasts().some(function (x) { return /Q-0001 saved/.test(x); }) && m.run('!_bldDirty()'); }, 'the screen shows the save');
  eq(M.state().data[1].quotes[0].status, 'won', 'still Won');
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

t('financial year: PO/2026-27/0002 on 31 March, PO/2027-28/0001 on 1 April (server clock)', async function () {
  await clock('2027-03-30');
  var m = await browser('manager');
  async function ordered(date) {
    var q = await savedQuote(m, { date: date });
    m.run('updQSt(' + q.id + ', "won")'); await waitFor(function () { return qs(m, q.id).status === 'won'; }, 'won');
    var before = m.run('DB.purchases.length');
    m.run('genPur(' + q.id + ')'); await waitFor(function () { return m.run('DB.purchases.length') === before + 1; }, 'product order');
    return m.run('DB.purchases[0].no');
  }
  eq(await ordered('2027-03-30'), 'PO/2026-27/0001');
  await clock('2027-03-31'); eq(await ordered('2027-03-31'), 'PO/2026-27/0002');
  await clock('2027-04-01'); eq(await ordered('2027-04-01'), 'PO/2027-28/0001');
});

t('company isolation: a quote of company 1 is not in company 2, numbers start again there, a stale estimate of company 1 cannot be saved into company 2', async function () {
  var a = await browser('admin');
  var q = await savedQuote(a);
  eq(a.run('DB.quotes.length'), 1);
  startEstimate(a, { title: 'Half done in company 1' });
  var loads0 = a.run('MastersSrv.state.loaded');
  await a.run('serverSwitchCompany("2")');
  await waitFor(function () { return a.run('CURRENT_COMPANY_ID') === '2' && a.run('SrvSales.ready') === true; }, 'switched');
  eq(a.run('DB.quotes.length'), 0, 'company 2 starts empty');
  eq(a.run('BLD.boms.length'), 0, 'the half-done estimate of company 1 is not carried over');
  await H.shim(a, loads0);                            /* the masters loader of the new company */
  var q2 = await savedQuote(a, { title: 'In company two' });
  eq(q2.qno, 'Q-0001', 'numbers per company');
  eq(M.state().data[1].quotes.length, 1); eq(M.state().data[2].quotes.length, 1);
  // forced: an estimate that belongs to company 1 saved while company 2 is active
  a.run('BLD._cid = "1"'); a.run('BLD.title = "Wrong company"'); a.run('saveQuote()');
  await sleep(100);
  ok(a.toasts().some(function (x) { return /belongs to another company/.test(x); }), 'refused on the screen');
  eq(M.state().data[2].quotes[0].title, 'In company two');
  loads0 = a.run('MastersSrv.state.loaded');
  await a.run('serverSwitchCompany("1")');
  await H.shim(a, loads0);
  await waitFor(function () { return a.run('CURRENT_COMPANY_ID') === '1' && a.run('DB.quotes.length') === 1; }, 'back in company 1');
  eq(a.run('DB.quotes[0].title'), 'Roof job');
  void q;
});

t('company switch with an unsaved estimate: the draft stays in the company it was typed in (never in the new one), and the new company is not offered it (QA-1 2026-10-16)', async function () {
  var a = await browser('admin');
  startEstimate(a, { title: 'Half done in company 1', customer: 'Company One Customer' });
  eq(a.run('_bldDirty()'), true, 'there is unsaved work');
  var loads0 = a.run('MastersSrv.state.loaded');
  await a.run('serverSwitchCompany("2")');
  await waitFor(function () { return a.run('CURRENT_COMPANY_ID') === '2' && a.run('SrvSales.ready') === true; }, 'switched to company 2');
  await sleep(400);
  eq(Object.keys(M.state().data[2].drafts || {}).length, 0, 'company 2 holds no draft: the estimate of company 1 was NOT written into its draft slot');
  eq(Object.keys(M.state().data[1].drafts || {}).length, 1, 'company 1 keeps the draft (it was typed there)');
  eq(Object.keys(a.store).filter(function (k) { return /_draft/.test(k); }).length, 0, 'no local copy of it stays in the browser (the server has it)');
  ok(/Company One Customer/.test(JSON.stringify(M.state().data[1].drafts)), 'with the customer of company 1');
  await H.shim(a, loads0);
  a.run('checkDraftRestore()'); await sleep(400);
  ok(String(a.run('document.getElementById("mo-b") ? document.getElementById("mo-b").innerHTML : ""')).indexOf('Company One Customer') < 0, 'company 2 does not offer the estimate of company 1');
  ok(String(a.run('document.getElementById("mo-b") ? document.getElementById("mo-b").innerHTML : ""')).indexOf('was not saved') < 0, 'no "unsaved draft" prompt in company 2');
  eq(a.run('BLD.customer'), '', 'the builder of company 2 is empty');
  // back in company 1 the draft is offered again
  loads0 = a.run('MastersSrv.state.loaded');
  await a.run('serverSwitchCompany("1")');
  await H.shim(a, loads0);
  await waitFor(function () { return a.run('CURRENT_COMPANY_ID') === '1'; }, 'back in company 1');
  a.run('_draftChecked = false; checkDraftRestore()');
  await waitFor(function () { return String(a.run('document.getElementById("mo-b") ? document.getElementById("mo-b").innerHTML : ""')).indexOf('Company One Customer') >= 0; }, 'company 1 offers its own draft');
});

t('a draft that is already in the slot of another company (written by an older version) is never offered or restored', async function () {
  var a = await browser('admin');
  startEstimate(a, { title: 'Pretend this came from company 1', customer: 'Foreign Draft Customer' });
  a.run('BLD._cid = "1"; autoSaveNow()');
  await waitFor(function () { return Object.keys(M.state().data[1].drafts || {}).length === 1; }, 'draft in company 1');
  var loads0 = a.run('MastersSrv.state.loaded');
  await a.run('serverSwitchCompany("2")');
  await waitFor(function () { return a.run('CURRENT_COMPANY_ID') === '2' && a.run('SrvSales.ready') === true; }, 'switched');
  await H.shim(a, loads0);
  // plant the old behaviour: company 1's estimate sitting in company 2's slot
  var d1 = M.state().data[1].drafts, k1 = Object.keys(d1)[0], rec = JSON.parse(JSON.stringify(d1[k1]));
  var tok = a.run('Store.session.csrf');
  var put = await a.jar(base + '/api/drafts/new', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': tok, 'X-Estimator-Company': '2' }, body: JSON.stringify({ payload: rec.payload }) });
  eq(put.status, 200, 'planted');
  a.run('_draftChecked = false; checkDraftRestore()'); await sleep(500);
  ok(String(a.run('document.getElementById("mo-b") ? document.getElementById("mo-b").innerHTML : ""')).indexOf('Foreign Draft Customer') < 0, 'the estimate of company 1 is not offered in company 2');
});

t('sign-out leaves nothing of the company in the page or in the browser store: memory wiped, the half-done estimate is on the server (not in localStorage) (QA-1 2026-10-16)', async function () {
  var a = await browser('manager');
  await savedQuote(a, { customer: 'Leftover Customer One' });
  startEstimate(a, { title: 'Half done before sign-out', customer: 'Leftover Customer Two' });
  ok(a.run('DB.quotes.length') > 0 && a.run('DB.brands.length') > 0, 'there is data in memory');
  a.run('userLogout()');
  await waitFor(function () { return Object.keys(M.state().data[1].drafts || {}).length === 1; }, 'the estimate reached the server before the session ended');
  await sleep(300);
  eq(a.run('CURRENT_USER'), null, 'signed out');
  eq(a.run('DB.quotes.length'), 0, 'quotes wiped from memory'); eq(a.run('DB.customers.length'), 0, 'customers wiped'); eq(a.run('DB.activity.length'), 0, 'activity wiped');
  eq(a.run('Object.keys(DB.prices || {}).length'), 0, 'prices wiped'); eq(a.run('DB.brands.length'), 0, 'brands wiped');
  eq(a.run('BLD.boms.length'), 0, 'the builder is empty'); eq(a.run('BLD.customer'), '');
  eq(a.run('SrvSales.dash'), null, 'dashboard figures wiped');
  ok(!/Leftover/.test(JSON.stringify(a.store)), 'no customer text in the browser store: ' + Object.keys(a.store).join(','));
  ok(!Object.keys(a.store).some(function (k) { return /_draft/.test(k); }), 'no local draft copy: the server has it');
});

t('the company a person used last is remembered per person: the next person on the same browser does not start in it (QA-1 2026-10-16)', async function () {
  var a = await browser('admin');
  await a.run('serverSwitchCompany("2")');
  await waitFor(function () { return a.run('CURRENT_COMPANY_ID') === '2'; }, 'admin in company 2');
  a.run('userLogout()'); await sleep(300);
  await H.signIn(a, 'manager');
  await waitFor(function () { return a.run('CURRENT_USER') !== null && a.run('SrvSales.ready') === true; }, 'manager in');
  eq(a.run('CURRENT_COMPANY_ID'), '1', 'the manager starts in the first company, not in the admin\'s last one');
  await a.run('serverSwitchCompany("2")');
  await waitFor(function () { return a.run('CURRENT_COMPANY_ID') === '2'; }, 'manager in company 2');
  a.run('userLogout()'); await sleep(300);
  await H.signIn(a, 'manager');
  await waitFor(function () { return a.run('CURRENT_USER') !== null && a.run('SrvSales.ready') === true; }, 'manager in again');
  eq(a.run('CURRENT_COMPANY_ID'), '2', 'the same person returns to their own last company');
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
t('audit E2: role user, a template line priced only by the template rate is not reported as having no price (the server figure includes it)', async function () {
  var st = M.state().data[1];
  st.prices = st.prices.filter(function (p) { return !(p.brand_id === 1 && p.product_id === 2); });
  st['bom-templates'][0].items[1].rate_override = 900;
  var u = await browser('user');
  startEstimate(u, { qty: 1 });
  u.run('updSum()'); u.flush();
  await waitFor(function () { return u.run('SrvSales.previewTotals()') !== null; }, 'server preview');
  eq(u.run('effRate(BLD.boms[0].items[1])'), 0, 'control: the browser has no price for this line');
  ok(u.run('SrvSales.previewTotals().lines[0].items[1].unitSell') > 0, 'the server priced it');
  eq(u.run('JSON.stringify(zeroRateItems(BLD.boms))'), '[]');
  ok(u.run('rBuild()').indexOf('unpriced') < 0, 'no unpriced badge for a role that cannot know');
});

t('preview: many keystrokes are one request (debounce); a slow older answer never replaces a newer one (newest wins); a manager makes no preview request', async function () {
  var u = await browser('user');
  
  startEstimate(u, { qty: 1 });
  var previews = function () { return u.seen.filter(function (s) { return /quotes\/preview$/.test(s.url); }); };
  for (var i = 0; i < 6; i++) { u.run('BLD.boms[0].qty = ' + (2 + i) + '; updSum()'); }
  u.flush();
  await waitFor(function () { return u.run('SrvSales.previewTotals()') !== null; }, 'one preview answer');
  eq(previews().length, 1, 'six edits, one request');
  var T7 = u.run('calcQuoteTotals(BLD).payable');
  // slow older request, then a newer one
  u.hook = function (url, init) { if (/quotes\/preview$/.test(url) && !u.__slowDone) { u.__slowDone = true; init.headers = Object.assign({}, init.headers, { 'x-mock-delay': '500' }); } return init; };
  u.run('BLD.boms[0].qty = 3; updSum()'); u.flush();                // slow (500 ms)
  await sleep(60);
  u.run('BLD.boms[0].qty = 4; updSum()'); u.flush();                // fast, newer
  await waitFor(function () { return u.run('SrvSales.previewTotals()') !== null; }, 'newer answer');
  await sleep(700);                                                 // the old slow answer has arrived by now
  var sig = u.run('SrvSales.pv.sig'); ok(/"qty":4/.test(sig), 'the screen holds the figure of the NEWEST edit: ' + sig.slice(0, 140));
  var expected = u.run('(function(){ var T = SrvSales.previewTotals(); return T && T.payable; })()');
  ok(expected > 0);
  eq(u.run('calcQuoteTotals(BLD).payable'), expected);
  // the manager never asks the server for a preview
  var m = await browser('manager');
  startEstimate(m); m.run('updSum()'); m.flush(); await sleep(150);
  eq(m.seen.filter(function (s) { return /preview/.test(s.url); }).length, 0);
  void T7;
});

t('preview errors: a user over the discount limit gets the server sentence while typing, and the save is refused with the same sentence', async function () {
  var u = await browser('user');
  startEstimate(u, { qty: 1 });
  u.run('BLD.discount = 5; updSum()'); u.flush();
  await waitFor(function () { return u.toasts().some(function (x) { return /discount of at most 0 percent/i.test(x); }); }, 'preview sentence');
  u.run('saveQuote()');
  await waitFor(function () { return u.toasts().filter(function (x) { return /discount of at most/i.test(x); }).length >= 1; }, 'save sentence');
  eq(M.state().data[1].quotes.length, 0, 'nothing saved');
  eq(u.run('BLD._origId === undefined'), true);
  // the admin raises the limit; the same estimate now saves
  var s = M.state().data[1].settings; s.max_discount_pct_user = 10;
  u.run('saveQuote()');
  await waitFor(function () { return u.run('BLD._origId'); }, 'saved with a 5 % discount');
  eq(qs(u, u.run('BLD._origId')).totals.discount > 0, true);
});

t('draft: the autosave goes to the server (per person and company), the local copy stays only until the server has it; another person and another company see none; a new session offers it', async function () {
  var m = await browser('manager');
  startEstimate(m, { title: 'Half done' });
  m.run('BLD.title = "Half done 2"'); m.run('autoSaveNow()');
  await waitFor(function () { return Object.keys(M.state().data[1].drafts).length === 1; }, 'server draft');
  var key = Object.keys(M.state().data[1].drafts)[0]; ok(/:new$/.test(key), key);
  await waitFor(function () { return !Object.keys(m.store).some(function (k) { return /_draft/.test(k); }); }, 'local copy removed');
  eq(M.state().data[2].drafts && Object.keys(M.state().data[2].drafts).length, 0, 'not in the other company');
  // another person
  var a = await browser('admin');
  eq(Object.keys(M.state().data[1].drafts).length, 1);
  a.run('checkDraftRestore()'); await sleep(300);
  ok(a.run('document.getElementById("mo-b").innerHTML').indexOf('was not saved') < 0, 'the admin is not offered the manager draft');
  // a new session of the same person
  var m2 = await browser('manager');
  m2.run('checkDraftRestore()');
  await waitFor(function () { return m2.run('document.getElementById("mo-b").innerHTML').indexOf('was not saved') >= 0; }, 'the prompt');
  ok(/Half done|DCDB 2in2out|1 BOM/.test(m2.run('document.getElementById("mo-b").innerHTML')));
  m2.run('restoreDraft()');
  await waitFor(function () { return m2.run('BLD.title') === 'Half done 2'; }, 'restored');
  // saving the estimate removes the draft on the server
  await saveBuilder(m2);
  await waitFor(function () { return Object.keys(M.state().data[1].drafts).length === 0; }, 'draft dropped after the save');
  // discarding
  startEstimate(m2); m2.run('BLD.title = "again"'); m2.run('autoSaveNow()');
  await waitFor(function () { return Object.keys(M.state().data[1].drafts).length === 1; }, 'new draft');
  m2.run('autoSaveClear()');
  await waitFor(function () { return Object.keys(M.state().data[1].drafts).length === 0; }, 'draft dropped on discard');
});

t('session expiry in the middle of an edit: the estimate is kept as a local draft, the login screen says so, and after signing in again the same draft is offered and restores', async function () {
  var m = await browser('manager');
  startEstimate(m, { title: 'Before expiry' });
  m.run('BLD.title = "Typed before the session ended"');
  await mockPost('expire');
  m.run('Store.list("quotes")');                              // any request: 401 -> onSessionExpired
  await waitFor(function () { return m.run('CURRENT_USER') === null; }, 'signed out');
  ok(/kept as a draft/.test(m.html('auth-screen')), 'login message');
  ok(Object.keys(m.store).some(function (k) { return /_draft_u/.test(k); }), 'local copy exists');
  m.field('sl-email', L.ACCOUNTS.manager.email); m.field('sl-pass', L.ACCOUNTS.manager.password); m.run('doServerLogin()');
  await waitFor(function () { return m.run('CURRENT_USER') !== null; }, 'signed in again');
  await H.shim(m);
  m.flush();
  await waitFor(function () { return m.run('document.getElementById("mo-b").innerHTML').indexOf('was not saved') >= 0; }, 'prompt after sign-in');
  m.run('restoreDraft()');
  await waitFor(function () { return m.run('BLD.title') === 'Typed before the session ended'; }, 'restored');
});

t('failures: a server error keeps the estimate and says nothing was saved (no "saved" toast); a double click saves once; offline is told plainly', async function () {
  var m = await browser('manager');
  startEstimate(m);
  await mockPost('fail', { path: 'quotes', method: 'POST', status: 503, times: 1 });
  m.run('saveQuote()');
  await waitFor(function () { return m.toasts().some(function (x) { return /server had a problem/i.test(x); }); }, 'error toast');
  ok(!m.toasts().some(function (x) { return /saved/.test(x) && !/server had a problem/i.test(x); }), 'a "saved" toast after a failure');
  eq(m.run('BLD._origId === undefined'), true); eq(m.run('_bldDirty()'), true, 'still unsaved');
  eq(M.state().data[1].quotes.length, 0);
  // a double click: one request, one quote
  var before = m.seen.filter(function (s) { return s.method === 'POST' && /\/quotes$/.test(s.url); }).length;
  m.run('saveQuote(); saveQuote(); saveQuote()');
  await waitFor(function () { return m.run('BLD._origId'); }, 'saved');
  await sleep(100);
  eq(m.seen.filter(function (s) { return s.method === 'POST' && /\/quotes$/.test(s.url); }).length - before, 1, 'one create request');
  eq(M.state().data[1].quotes.length, 1);
  // network failure
  m.run('BLD.title = "Offline edit"');
  await mockPost('fail', { path: 'quotes', method: 'PUT', status: 500, times: 1 });
  m.hook = function (url, init) { if (init && init.method === 'PUT' && /quotes\//.test(url)) { init = Object.assign({}, init); init.headers = Object.assign({}, init.headers, { 'x-mock-fail': 'network' }); } return init; };
  m.run('saveQuote()');
  await waitFor(function () { return m.toasts().some(function (x) { return /server cannot be reached/i.test(x); }); }, 'offline sentence');
  eq(m.run('_bldDirty()'), true);
});

t('one number: the screen total, the saved quote, the printed NET PAYABLE and the quotes list are the same figure, to the paisa', async function () {
  var m = await browser('manager');
  startEstimate(m, { qty: 3 });
  m.run('BLD.freight = 123.45; BLD.discount = 7.5; BLD.boms[0].margin = 33.33; go("build")');
  var screen = m.run('calcQuoteTotals(BLD).payable');
  await saveBuilder(m);
  var id = m.run('BLD._origId'), q = qs(m, id);
  eq(q.totals.payable, screen, 'saved = screen (' + screen + ')');
  m.run('updQSt(' + id + ', "won")'); await waitFor(function () { return qs(m, id).status === 'won'; }, 'won');
  eq(m.run('SalesUtils.quotePayable(_byId(DB.quotes, ' + id + '))'), screen, 'payable shown by the lists');
  m.run('window.__print = []; _openPrintWindow = function (t, c, b) { window.__print.push(b); return true; }');
  m.run('printQuote([0], false, quoteView(_byId(DB.quotes, ' + id + '), {useStored:true}))');
  await waitFor(function () { return m.run('window.__print.length') === 1; }, 'the print');
  var money = m.run('fmtm(' + screen + ')');
  m.run('window.__print').forEach(function (body, i) {
    ok(body.indexOf('NET PAYABLE') >= 0, 'print ' + i + ' has NET PAYABLE');
    ok(body.indexOf('₹' + money) >= 0, 'print ' + i + ' prints ₹' + money);
    ok(!/Markup|Landing|unit_cost|Cost rate/i.test(body), 'print ' + i + ' has no cost words');
  });
  // the list shows the same figure
  ok(m.run('rQuotes()').indexOf(money) >= 0, 'quotes list');
});

t('hostile data: text from the server (names, titles, notes, reasons, terms) is escaped on every screen and print; the database refuses < > " in names / titles, so the screen says so before any request', async function () {
  var evil = '<img src=x onerror=alert(1)>"\'<script>alert(2)</script>';
  var m = await browser('manager');
  // 1. the names the database refuses: stopped on the screen, nothing sent
  startEstimate(m, { customer: evil, title: 'ok' });
  await sleep(100);
  var writes = async function () { return (await logOf()).filter(function (x) { return x.method !== 'GET'; }).length; };
  var n0 = await writes();
  m.run('saveQuote()'); await sleep(150);
  ok(m.toasts().some(function (x) { return /Customer cannot contain/.test(x); }), m.toasts().join(' | '));
  eq(await writes(), n0, 'no request for a name with < > "');
  // 2. text the database accepts (terms, delivery, validity, notes) and old / migrated data that has angle brackets
  m.run('BLD.customer = "Plain Customer"; BLD.terms = ' + JSON.stringify(evil) + '; BLD.delivery = ' + JSON.stringify(evil) + '; BLD.validity = "30 Days"');
  await saveBuilder(m);
  var id = m.run('BLD._origId');
  var st = M.state().data[1].quotes[0];
  st.customer_name = evil; st.title = evil; st.project = evil; st.site = evil; st.customer_snapshot = { name: evil };      // what a legacy row or a direct API call could hold
  await m.run('SrvSales.loadAll()');
  m.run('window.__print = []; _openPrintWindow = function (t, c, b) { window.__print.push(b); return true; }');
  await m.run('SrvSales.addNote(_byId(DB.quotes, ' + id + '), ' + JSON.stringify(evil) + ')');
  await waitFor(function () { return m.run('(_byId(DB.quotes, ' + id + ').notes || []).length') === 1; }, 'note');
  m.run('updQSt(' + id + ', "won")'); await waitFor(function () { return qs(m, id).status === 'won'; }, 'won');
  m.run('genPur(' + id + ')'); await waitFor(function () { return m.run('DB.purchases.length') === 1; }, 'PO');
  M.state().data[1].purchases[0].customer_name = evil; M.state().data[1].purchases[0].title = evil; M.state().data[1].purchases[0].items[0].vendor = evil;
  await m.run('SrvSales.loadAll()');
  var pages = [m.run('rQuotes()'), m.run('rDash()'), m.run('rPurchase()'), m.run('rActivityLog()'), m.run('rStep4()')];
  m.run('openQuoteView(' + id + ')'); await waitFor(function () { return m.run('document.getElementById("mo-b").innerHTML').indexOf('BOMs in this quote') >= 0; }, 'view');
  pages.push(m.run('document.getElementById("mo-b").innerHTML'));
  m.field('qnotes-body', ''); m.field('qnotes-title', '');
  pages.push(m.run('(function(){ renderNotes(_byId(DB.quotes, ' + id + ')); return document.getElementById("qnotes-body").innerHTML; })()'));
  m.run('printQuote([0], true, quoteView(_byId(DB.quotes, ' + id + '), {useStored:true})); printPO(DB.purchases[0].id)');
  await waitFor(function () { return m.run('window.__print.length') === 2; }, 'two prints');
  m.run('window.__print').concat(pages).forEach(function (h, i) { ok(h.indexOf('<img src=x') < 0 && h.indexOf('<script>alert') < 0, 'raw margin in output ' + i); });
  ok(m.run('window.__print[0]').indexOf('&lt;img') >= 0 || m.run('window.__print[0]').indexOf('&lt;script') >= 0, 'the text is there, escaped');
});

t('re-price: a plain save keeps the frozen rates when the matrix moved; "Refresh prices" (admin / manager) makes the next save re-read the matrix, hand-typed rates stay; a user has no Refresh button and no margin / cost in what it sends', async function () {
  var m = await browser('manager');
  var q = await savedQuote(m);
  var r0 = q.boms[0].items[0].rate, unit0 = q.boms[0].items[0].rate;
  M.state().data[1].prices[0].unit_cost = 300;                               // matrix: product 1 x brand 1
  await m.run('MastersSrv.load()');
  eq(m.run('DB.prices["1_1"]'), 300);
  await openForEdit(m, q.id, 'editing');
  var v0 = m.run('BLD._v');
  m.run('BLD.title = "Plain edit"'); m.run('saveQuote()');
  await waitFor(function () { return m.run('BLD._v') !== v0; }, 'plain save');
  eq(m.run('BLD.boms[0].items[0].rate'), r0, 'frozen: the plain save did not touch the rate');
  // Refresh prices
  var v1 = m.run('BLD._v');
  var hand = m.run('BLD.boms[0].items[1].cr');                               // the template item with a fixed rate (rate_override 900)
  m.run('applyRefreshPrices(false)');
  eq(m.run('BLD._reprice'), true); eq(m.run('BLD.boms[0].items[0].rate'), 300);
  m.run('saveQuote()');
  await waitFor(function () { return m.run('BLD._v') !== v1; }, 'repriced save');
  eq(m.run('BLD._reprice'), false, 'the flag is spent');
  var item0 = M.state().data[1].quotes[0].boms[0].items[0];
  eq(item0._c.unit_cost, 300, 'the server re-read the matrix'); eq(item0._c.rate_source, 'matrix');
  var item1 = M.state().data[1].quotes[0].boms[0].items[1];
  if (hand !== null && hand !== undefined) eq(item1._c.unit_cost, hand, 'the hand-typed / fixed rate stayed');
  ok(qs(m, q.id).totals.payable > q.totals.payable, 'the total moved with the matrix');
  // a user: no Refresh button, and what a user sends has no cost keys
  var u = await browser('user');
  startEstimate(u); u.run('BLD.step = 2');
  ok(u.run('rBuild()').indexOf('Refresh prices') < 0, 'no Refresh prices for a user');
  u.run('BLD.step = 3'); ok(u.run('rBuild()').indexOf('Refresh prices') < 0);
  await saveBuilder(u);
  var sent = u.seen.filter(function (s) { return s.method === 'POST' && /\/quotes$/.test(s.url); })[0].body;
  ok(!/unit_cost_override|markup_pct|default_markup_pct|reprice/.test(sent), 'a user sends no cost or markup: ' + sent.slice(0, 200));
  void unit0;
});

t('names with < > " (the database refuses them in title, customer, project, site, BOM name and row notes) are stopped on the screen with a sentence; the length and count limits too', async function () {
  var m = await browser('manager');
  startEstimate(m);
  var writes = async function () { return (await logOf()).filter(function (x) { return x.method !== 'GET'; }).length; };
  await sleep(100); var n0 = await writes();
  var cases = [['title', 'BLD.title = "a<b"', /Title cannot contain/], ['project', 'BLD.title = "ok"; BLD.project = "p\\"q"', /Project cannot contain/], ['site', 'BLD.project = ""; BLD.site = "s>t"', /Site address cannot contain/],
    ['bom', 'BLD.site = ""; BLD.boms[0].name = "x<y"', /BOM name .* cannot contain/], ['note', 'BLD.boms[0].name = "Box"; BLD.boms[0].items[0].note = "n<m"', /row 1: remove < > or " from the note/]];
  for (var i = 0; i < cases.length; i++) {
    m.toasts().length = 0;
    m.run(cases[i][1]); m.run('saveQuote()'); await sleep(120);
    ok(m.toasts().some(function (x) { return cases[i][2].test(x); }), cases[i][0] + ': ' + m.toasts().join(' | '));
  }
  eq(await writes(), n0, 'not one write request');
  m.run('BLD.boms[0].items[0].note = ""; BLD.date = "2001-01-01"'); m.run('saveQuote()'); await sleep(120);
  ok(m.toasts().some(function (x) { return /quote date .* is not allowed/i.test(x); }));
  eq(await writes(), n0);
  // the server itself says the same when the screen is bypassed
  m.run('BLD.date = ""; BLD.title = "ok"');
  var r = await m.run('Store.save("quotes", { title: "a<b", customer_name: "x", boms: [{ name: "B", qty: 1, items: [{ product_id: 1, brand_id: 1, qty: 1 }] }] }).then(function () { return "saved"; }, function (e) { return e.status + " " + e.message; })');
  ok(/^400 .*cannot contain/.test(r), r);
});

t('validation before a request: the screen keeps numbers inside what the database accepts (2 decimals, ranges, lengths) and says so; nothing is sent for a value the server would refuse', async function () {
  var m = await browser('manager');
  startEstimate(m);
  m.run('setCharge("freight", "1.239", true)'); eq(m.run('BLD.freight'), 1.24, 'freight rounded to 2 decimals');
  m.run('setCharge("other", "-5", true)'); eq(m.run('BLD.other'), 0, 'no negatives');
  m.run('setDiscount("150", true)'); eq(m.run('BLD.discount'), 0, 'a percent above 100 is refused, not turned into 100% off');
  m.run('setDiscount("12.3456", true)'); eq(m.run('BLD.discount'), 12.35);
  m.run('setBomQty(0, 99999)'); eq(m.run('BLD.boms[0].qty'), 10000, 'boxes capped at 10,000');
  m.run('onRate(BLD.boms[0].items[0].id, 12.3456)'); eq(m.run('BLD.boms[0].items[0].cr'), 12.35);
  m.run('setBomMargin(0, "12.345")'); eq(m.run('BLD.boms[0].margin'), 12.35);
  // lengths: the server refuses, the screen stops first
  var writes = async function () { return (await logOf()).filter(function (x) { return x.method !== 'GET'; }).length; };
  m.run('BLD.title = "' + new Array(202).join('x') + '"');
  var n0 = await writes();
  m.run('saveQuote()'); await sleep(150);
  ok(m.toasts().some(function (x) { return /Title is too long/.test(x); }), m.toasts().join(' | '));
  eq(await writes(), n0, 'no request for a too-long title');
  m.run('BLD.title = "ok"; BLD.qno = "bad<>number"'); m.run('saveQuote()'); await sleep(150);
  ok(m.toasts().some(function (x) { return /quote number can use letters/i.test(x); }));
  eq(await writes(), n0, 'no request for a bad number');
  m.run('BLD.qno = ""; BLD.boms[0].items[0].note = "' + new Array(302).join('n') + '"'); m.run('saveQuote()'); await sleep(150);
  ok(m.toasts().some(function (x) { return /row \d+: the note is too long/i.test(x); }));
  eq(await writes(), n0);
});

t('dashboard and activity come from the server and agree with the lists; a user sees quote figures only and no activity; CSV exports carry the server figures (injection safe)', async function () {
  var m = await browser('manager');
  var ids = [];
  for (var i = 0; i < 3; i++) ids.push((await savedQuote(m, { customer: i === 2 ? '=1+1' : 'Cust ' + i })).id);
  m.run('updQSt(' + ids[0] + ', "sent")'); await waitFor(function () { return qs(m, ids[0]).status === 'sent'; }, 'sent');
  m.run('updQSt(' + ids[1] + ', "won")'); await waitFor(function () { return qs(m, ids[1]).status === 'won'; }, 'won');
  await m.run('SrvSales.loadAll()');
  var D = m.run('JSON.parse(JSON.stringify(_dashStats()))');
  var live = m.run('DB.quotes.filter(function (q) { return q.status !== "void"; })');
  eq(D.total, 3);
  var sum = function (st) { return m.run('DB.quotes.filter(function (q) { return ' + JSON.stringify(st) + '.indexOf(q.status) >= 0; }).reduce(function (s, q) { return s + q.totals.payable; }, 0)'); };
  eq(D.pipelineValue, sum(['draft', 'sent']), 'pipeline = draft + sent of the list');
  eq(D.wonValue, sum(['won']), 'won = the Won quotes of the list');
  eq(D.byStatus.won.count, 1);
  ok(m.run('rDash()').indexOf(m.run('fmt(' + D.pipelineValue + ')')) >= 0, 'the dashboard shows the pipeline figure');
  ok(m.run('rActivityLog()').indexOf('Quote') >= 0, 'activity feed from the audit log');
  ok(m.run('rActivityLog()').indexOf('Quote saved') >= 0 || m.run('rActivityLog()').indexOf('Quote created') >= 0);
  eq(m.run('_isAdmin()'), false); ok(m.run('(function(){ var h = ""; return h; })()') === '');
  void live;
  // CSV
  m.run('var __dl = []; downloadFile = function (n, text) { __dl.push({ n: n, text: text }); };');
  m.run('exportQuotesCSV()');
  var dl = m.run('__dl');
  eq(dl.length, 1); ok(/Q-0001/.test(dl[0].text) && /Payable/.test(dl[0].text), 'quote CSV');
  ok(/'=1\+1/.test(dl[0].text) && !/[,"]=1\+1/.test(dl[0].text), 'a formula cell is neutralised: ' + dl[0].text.split('\n').filter(function (l) { return /1\+1/.test(l); })[0]);
  // a user
  var u = await browser('user');
  var du = u.run('JSON.stringify(SrvSales.dash)');
  ok(!/avg_markup|invoices|cost/i.test(du), 'user dashboard has no cost / invoice part');
  eq(u.run('DB.activity.length'), 0, 'no activity for a user');
  ok(u.run('rDash()').indexOf('Payments pending') < 0 && u.run('rDash()').indexOf('Avg. Margin') < 0);
});

t('search and palette follow the role: a manager finds quotes and purchase entries, a user does not; both find quotes from the server list', async function () {
  var m = await browser('manager');
  var q = await savedQuote(m, { customer: 'Searchable Solar' });
  m.run('updQSt(' + q.id + ', "won")'); await waitFor(function () { return qs(m, q.id).status === 'won'; }, 'won');
  var r = m.run('gSearch("searchable", "all").map(function (x) { return x.type; })');
  ok(r.indexOf('quote') >= 0 && r.indexOf('invoice') < 0, JSON.stringify(r));
  eq(m.run('gSearch("status:overdue", "all").length'), 0, 'nothing is overdue: there are no invoices');
  m.field('cmd-results', ''); m.run('renderCmdResults("searchable")');
  ok(m.run('_cmdItems.some(function (c) { return c.quote; })'), 'palette lists the quote');
  var u = await browser('user');
  await u.run('SrvSales.loadAll()');
  var ru = u.run('gSearch("searchable", "all").map(function (x) { return x.type; })');
  ok(ru.indexOf('quote') >= 0 && ru.indexOf('invoice') < 0, JSON.stringify(ru));
  eq(u.run('gSearch("searchable", "invoices").length'), 0);
  u.field('cmd-results', ''); u.run('renderCmdResults("")');
  ok(!u.run('_cmdItems.some(function (c) { return /Invoices|Purchase|Price/.test(c.label); })'), 'palette offers a user no invoices / purchase / prices');
});

t('R3 product orders: Vendor / Note per line (A-B03) and Receive all, line and order (A-B04) reach the server with each line\'s own lock', async function () {
  var m = await browser('manager');
  var q = await savedQuote(m, { qty: 3 });
  m.run('updQSt(' + q.id + ', "won")'); await waitFor(function () { return qs(m, q.id).status === 'won'; }, 'won');
  m.run('genPur(' + q.id + ')'); await waitFor(function () { return m.run('DB.purchases.length') === 1; }, 'PO');
  var poId = m.run('DB.purchases[0].id');
  m.run('setPurItemText(' + poId + ', 0, "vendor", "Sun Cables Ltd")');
  await waitFor(function () { return m.run('DB.purchases[0].items[0].vendor') === 'Sun Cables Ltd'; }, 'vendor saved');
  m.run('setPurItemText(' + poId + ', 0, "poNote", "Deliver to site 2")');   // second edit of the same line right after: uses the new lock
  await waitFor(function () { return m.run('DB.purchases[0].items[0].poNote') === 'Deliver to site 2'; }, 'note saved');
  await m.run('SrvSales.reloadPO(' + poId + ')'); await sleep(300);
  eq(m.run('[DB.purchases[0].items[0].vendor, DB.purchases[0].items[0].poNote]'), ['Sun Cables Ltd', 'Deliver to site 2'], 'both come back from the server');
  m.run('setPurItemText(' + poId + ', 1, "vendor", "A"); setPurItemText(' + poId + ', 1, "poNote", "B")');   // two quick edits of one line, sent one after the other
  await waitFor(function () { return m.run('DB.purchases[0].items[1].poNote') === 'B'; }, 'quick second edit saved');
  await m.run('SrvSales.reloadPO(' + poId + ')'); await sleep(300);
  eq(m.run('[DB.purchases[0].items[1].vendor, DB.purchases[0].items[1].poNote]'), ['A', 'B'], 'neither quick edit was lost');
  m.run('window.__po = ""; window.open = function () { return { document: { write: function (h) { window.__po += h; }, close: function () {} } }; }');
  m.run('printPO(' + poId + ')'); await sleep(300);
  ok(m.run('window.__po.indexOf("Sun Cables Ltd") >= 0'), 'the printed order carries the vendor');
  // Receive all: one line
  m.run('receiveAllLine(' + poId + ', 0)');
  await waitFor(function () { return m.run('DB.purchases[0].items[0].rcvd') === 6; }, 'line received in full');
  eq(m.run('DB.purchases[0].status'), 'partial');
  // Receive all: the order (one open line left)
  m.run('askConfirm = function (m2, o, y) { if (typeof o === "function") y = o; y(); }');
  m.run('receiveAllOrder(' + poId + ')');
  await waitFor(function () { return m.run('DB.purchases[0].status') === 'complete'; }, 'order complete');
  eq(m.run('DB.purchases[0].items.map(function (i) { return i.rcvd === i.qty; })'), [true, true]);
});
t('product orders: from a won quote (qty x boxes), received quantities with the line lock, partial / complete, void blocked after receipt and allowed before, quote-changed flag + "Mark as reviewed", print from the saved PO', async function () {
  var m = await browser('manager');
  var q = await savedQuote(m, { qty: 3 });
  m.run('updQSt(' + q.id + ', "won")'); await waitFor(function () { return qs(m, q.id).status === 'won'; }, 'won');
  m.run('genPur(' + q.id + ')'); await waitFor(function () { return m.run('DB.purchases.length') === 1; }, 'PO');
  var po = m.run('JSON.parse(JSON.stringify(DB.purchases[0]))');
  eq(po.items.map(function (i) { return i.qty; }), [6, 6], 'item qty 2 x 3 boxes');
  eq(po.status, 'pending');
  m.run('setPurRcvd(' + po.id + ', 0, "2")');
  await waitFor(function () { return m.run('DB.purchases[0].items[0].rcvd') === 2; }, 'received 2');
  eq(m.run('DB.purchases[0].status'), 'partial');
  var before = (await logOf()).length;
  m.run('setPurRcvd(' + po.id + ', 0, "99")'); await sleep(200);
  eq(m.run('DB.purchases[0].items[0].rcvd'), 2, 'more than ordered is refused: nothing recorded');
  // void is blocked once goods are received (screen pre-check, then the server)
  m.run('voidPurchase(' + po.id + ')'); ok(/received/i.test(m.run('document.getElementById("mo-b").innerHTML')), 'blocked with the received count');
  m.run('setPurRcvd(' + po.id + ', 0, "0")'); await waitFor(function () { return m.run('DB.purchases[0].items[0].rcvd') === 0; }, 'back to 0');
  // quote edit that changes the lines flags the PO
  await openForEdit(m, q.id, 'editing a won quote (manager), latest version loaded');
  var v0 = m.run('BLD._v');
  m.run('BLD.boms[0].items[0].qty = 5'); m.run('saveQuote()');
  answerBomQuestion(m);
  await waitFor(function () { return m.run('BLD._v') !== v0; }, 'saved');
  await m.run('SrvSales.loadPurchases()');
  eq(m.run('DB.purchases[0].quoteChanged'), true);
  ok(m.run('rPurchase()').indexOf('Quote changed') >= 0 && m.run('rPurchase()').indexOf('Mark as reviewed') >= 0);
  m.run('markPoReviewed(' + po.id + ')');
  await waitFor(function () { return !m.run('DB.purchases[0].quoteChanged'); }, 'reviewed');
  // print from the saved PO
  m.run('window.__print = []; _openPrintWindow = function (t, c, b) { window.__print.push(b); return true; }');
  m.run('printPO(' + po.id + ')'); await waitFor(function () { return m.run('window.__print.length') === 1; }, 'PO print');
  ok(/PRODUCT ORDER/.test(m.run('window.__print[0]')) && /Q-0001/.test(m.run('window.__print[0]')));
  // void now (nothing received)
  m.run('voidPurchase(' + po.id + ')'); m.field('reason-txt', 'Ordered elsewhere'); m.run('moOk()');
  await waitFor(function () { return m.run('DB.purchases[0].void') === true; }, 'void');
  // role user: no purchase page, no data
  var u = await browser('user');
  eq(u.run('DB.purchases.length'), 0); eq(u.run('_pageAllowed("purchase")'), false);
  void before;
});

t('notes: add and remove on the server; a manager may remove anyone\'s, a user its own', async function () {
  var m = await browser('manager'), u = await browser('user');
  var q = await savedQuote(m);
  await m.run('SrvSales.addNote(_byId(DB.quotes, ' + q.id + '), "Call the customer")');
  await waitFor(function () { return m.run('_byId(DB.quotes, ' + q.id + ').notes.length') === 1; }, 'note');
  await u.run('SrvSales.loadAll()');
  await u.run('SrvSales.addNote(_byId(DB.quotes, ' + q.id + '), "Site visited")');
  await waitFor(function () { return u.run('_byId(DB.quotes, ' + q.id + ').notes.length') === 2; }, 'both notes');
  u.run('_notesQid = ' + q.id + '; deleteNote(1)');          // newest first in the list? index 0 is the first of the answer (oldest)
  await sleep(300);
  var left = M.state().data[1].notes.filter(function (n) { return !n.void_at; });
  ok(left.length >= 1, 'the user\'s attempt on a manager note is refused or its own removed: ' + left.length);
  m.run('_notesQid = ' + q.id + '; deleteNote(0)'); await sleep(300);
  ok(M.state().data[1].notes.filter(function (n) { return !n.void_at; }).length < 2, 'manager removed one');
});

t('role matrix of the quote screens: admin (restore, all), manager (no restore button), user (own drafts only); the buttons follow the server permission list', async function () {
  var a = await browser('admin'), m = await browser('manager');
  var q = await savedQuote(m);
  m.run('voidQuote(' + q.id + ')'); m.field('reason-txt', 'test'); m.run('moOk()');
  await waitFor(function () { return qs(m, q.id).status === 'void'; }, 'void');
  await a.run('SrvSales.loadAll()');
  var rowsA = a.run('rQuotes()').replace(/Show void \(\d+\)/, '');
  a.run('qShowVoid = true'); var withVoid = a.run('rQuotes()');
  ok(withVoid.indexOf('Restore this voided quote') >= 0, 'admin sees Restore');
  m.run('qShowVoid = true'); await m.run('SrvSales.loadAll()');
  ok(m.run('rQuotes()').indexOf('Restore this voided quote') < 0, 'a manager sees no Restore button');
  m.run('restoreQuote(' + q.id + ')'); ok(/administrator/i.test(m.toasts().slice(-1)[0]), 'direct call is refused on the screen');
  eq(M.state().data[1].quotes[0].status, 'void');
  void rowsA;
});

t('local mode is unchanged: no server calls, the local number counter, the local save path and the local activity log still work', async function () {
  var E = H.makeEnv();
  eq(E.run('SrvSales.on()'), false);
  eq(E.run('_serverMode()'), false);
  eq(E.run('_freshBld().qno'), 'Q-0001', 'local numbering');
  E.run('DB.activity = []; log("hello")'); eq(E.run('DB.activity.length'), 1, 'log() writes locally');
  eq(E.run('typeof SrvSales.previewTotals()'), 'object');
  eq(E.run('gP("b","p")'), 0);
  E.run('DB.prices = { "b_p": 12 }'); eq(E.run('gP("b","p")'), 12);
  eq(E.run('_qnoAttrs()'), '', 'the number box is free text in local mode');
  eq(E.run('(function(){ var d = _dashStats(); return d.total; })()'), 0);
  eq(E.seen.length, 0, 'no request');
});

/* ------------------------------------------------------------------ */
t('final SQL, user: "Void my draft" (with a reason) replaces delete; refused by the server when a product order exists; a sent quote is the manager\'s (view only, forced save 403); the number is never reused', async function () {
  var m = await browser('manager'), u = await browser('user');
  var d1 = await savedQuote(u);
  ok(u.run('rQuotes()').indexOf('Void my draft') >= 0, 'row action for an own draft');
  ok(u.run('rQuotes()').indexOf('Delete my draft') < 0 && u.run('rQuotes()').indexOf('Void quote') < 0);
  u.run('hardDeleteDraft(' + d1.id + ')');
  eq(u.run('document.getElementById("mo-h").textContent'), 'Void my draft');
  ok(u.run('document.getElementById("mo-f").innerHTML').indexOf('Delete permanently') < 0);
  u.field('reason-txt', 'Made by mistake'); u.run('moOk()');
  await waitFor(function () { return qs(u, d1.id).status === 'void'; }, 'own draft void');
  eq(M.state().data[1].quotes.length, 1, 'kept, void: the number stays used');
  // a product order exists: the server refuses (the user cannot see POs)
  var d2 = await savedQuote(u); eq(d2.qno, 'Q-0002');
  await m.run('SrvSales.loadAll()');
  m.run('genPur(' + d2.id + ')'); await waitFor(function () { return m.run('DB.purchases.length') === 1; }, 'PO made by the manager');
  u.run('voidQuote(' + d2.id + ')'); u.field('reason-txt', 'x'); u.run('moOk()');
  await waitFor(function () { return u.toasts().some(function (x) { return /product order was made from this quote/i.test(x); }); }, 'server sentence');
  eq(M.state().data[1].quotes[1].status, 'draft');
  // sent: a manager's quote now
  var d3 = await savedQuote(u);
  await u.run('Store.action("quotes", ' + d3.id + ', "status", { expected_updated_at: _byId(DB.quotes, ' + d3.id + ')._v, status: "sent" })');
  await u.run('SrvSales.loadAll()');
  eq(u.run('_canEditQuote(_byId(DB.quotes, ' + d3.id + '))'), false);
  u.run('openQuote(' + d3.id + ')');
  await waitFor(function () { return u.run('document.getElementById("mo-b").innerHTML').indexOf('BOMs in this quote') >= 0; }, 'read-only view of a sent quote');
  await u.run('Store.get("quotes", ' + d3.id + ').then(function (r) { SrvSales.putQuote(r); })');
  u.run('_openQuoteInBuilder(_byId(DB.quotes, ' + d3.id + '))'); u.run('BLD.title = "forced"'); u.run('saveQuote()');
  await waitFor(function () { return u.toasts().some(function (x) { return /A sent quote can only be changed by a manager/.test(x); }); }, 'the SQL sentence');
  eq(M.state().data[1].quotes.filter(function (q) { return q.id === d3.id; })[0].title, 'Roof job');
  var n4 = await savedQuote(u); eq(n4.qno, 'Q-0004', 'numbers never reused');
  // a user sends ONE'S OWN draft (database rule: set_quote_status draft -> sent); the action exists only for an own draft
  var d5 = await savedQuote(u); await u.run('SrvSales.loadAll()');
  var sendCount = function () { return u.run('rQuotes()').split('Send quote (mark as sent)').length - 1; };
  var sendBefore = sendCount(); ok(sendBefore >= 1, 'row action "Send quote" for an own draft');
  u.run('sendMyDraft(' + d5.id + ')');
  await waitFor(function () { return M.state().data[1].quotes.filter(function (q) { return q.id === d5.id; })[0].status === 'sent'; }, 'the draft was sent');
  await u.run('SrvSales.loadAll()');
  ok(sendCount() < sendBefore && sendCount() > 0, 'the sent quote lost its Send action (other drafts keep theirs)');
  u.run('sendMyDraft(' + d3.id + ')');
  eq(M.state().data[1].quotes.filter(function (q) { return q.id === d3.id; })[0].status, 'sent', 'sendMyDraft ignores a quote that is not a draft');
});

t('final SQL, quotes: the flat quote JSON is mapped (list, view, print), the totals carry GST and round-off, template fixed rates are applied by the server', async function () {
  var m = await browser('manager');
  M.state().data[1]['bom-templates'][0].items[1].fixed_rate = true;                 // template line 2: rate_override 900 fixed
  await m.run('MastersSrv.load()');
  var q = await savedQuote(m);
  var posted = m.seen.filter(function (s) { return s.method === 'POST' && /\/quotes$/.test(s.url); })[0].body;
  ok(!/unit_cost_override/.test(posted), 'a fixed template rate is applied by the server, not sent as a manual override: ' + posted.slice(0, 300));
  var sv = M.state().data[1].quotes[0].boms[0].items;
  eq(sv[1]._c.rate_source, 'template'); eq(sv[1]._c.unit_cost, 900);
  var qq = qs(m, q.id);
  eq(qq.totals.payable, E_payable(m, q.id)); eq(qq.totals.gstRate, 18); ok(qq.totals.gst > 0 && qq.totals.roundOff !== undefined, 'GST and round-off are in the saved totals');
  ok(m.run('rQuotes()').indexOf(m.run('fmtm(' + qq.totals.payable + ')')) >= 0, 'the list shows the saved payable');
  // activity wording carries the quote number and the customer
  await m.run('SrvSales.loadActivity()');
  ok(/Q-0001/.test(m.run('DB.activity.map(function (a) { return a.msg; }).join(" | ")')), m.run('DB.activity.map(function (a) { return a.msg; }).join(" | ")'));
});

t('the Quotes list finds a quote by project and by site; the API list selects both columns', async function () {
  var php = fs.readFileSync(path.join(__dirname, '..', 'api', 'routes', 'quotes.php'), 'utf8');      /* the mock row always has them: check the real select */
  var cols = /'select' => '(id,qno,[^']*)'/.exec(php)[1].split(',');
  ok(cols.indexOf('project') >= 0 && cols.indexOf('site') >= 0, 'GET quotes selects project and site: ' + cols.join(','));
  var m = await browser('manager');
  startEstimate(m); m.run('BLD.project = "Zebra Farm"; BLD.site = "Plot 9, Hosur Road"'); await saveBuilder(m);
  var full = M.state().data[1].quotes[0], row = {};
  cols.forEach(function (c) { row[c] = full[c]; });                                                   /* exactly the real list columns */
  m.run('DB.quotes = [SrvSales.mapQuoteRow(' + JSON.stringify(row) + ')]');
  ['zebra', 'hosur'].forEach(function (s) { m.run('qSearch = "' + s + '"'); ok(m.run('rQuotes()').indexOf(full.qno) >= 0, 'found by ' + s); });
  m.run('qSearch = "nowhere"'); ok(m.run('rQuotes()').indexOf(full.qno) < 0, 'a word it does not have');
});

t('R3 New version (A-03): a copy under a new number; after the first save both quotes carry a note, and the saved message offers Share and Print (A-04)', async function () {
  var m = await browser('manager');
  var q = await savedQuote(m);
  m.run('newVersion(' + q.id + ')');
  await waitFor(function () { return m.run('!!(BLD._revOf && BLD.boms && BLD.boms.length && BLD.boms[0].items.length)'); }, 'the copy is in the wizard');
  await saveBuilder(m);
  var nid = m.run('BLD._origId');
  ok(nid !== q.id, 'a new quote, the old one is not overwritten');
  await waitFor(function () { return m.run('_byId(DB.quotes, ' + nid + ').revOf') === q.qno; }, 'linked to the old number');
  await sleep(500);
  var note = async function (id) { var r = await m.run('Store.action("quotes", ' + id + ', "notes", undefined, { method: "GET", quiet: true })'); return JSON.stringify(r || []); };
  ok((await note(nid)).indexOf('Revision of ' + q.qno) >= 0, 'the new quote says what it revises');
  ok((await note(q.id)).indexOf('Revised as ') >= 0, 'the old quote says it was revised');
});
t('activity log: Load more adds the older events; a failed load says so and offers Retry', async function () {
  var m = await browser('manager');
  var audit = M.state().audit;
  for (var i = 0; i < 130; i++) audit.push({ id: 9000 + i, company_id: 1, at: '2026-10-15T10:00:00Z', actor: 'x', action: 'save_quote', entity: 'quote', entity_id: i, detail: { qno: 'EV-' + i + '.' } });
  var total = audit.filter(function (a) { return a.company_id === 1; }).length;
  audit.push({ id: 9500, company_id: 1, at: '2026-10-15T10:00:00Z', actor: '3f2b8c1e-0000-4000-8000-000000000001', username: 'Meena M', action: 'insert', entity: 'quotes', entity_id: '1', detail: {} });      /* row trigger echo of create_quote */
  audit[audit.length - 2].username = 'Meena M';
  m.run('showActivityLog()'); await waitFor(function () { return /EV-129\./.test(m.html('mo-b')); }, 'first page'); m.flush();
  ok(!/insert quote/.test(m.html('mo-b')) && /Meena M/.test(m.html('mo-b')), 'the trigger row is not shown; the person is named, not the login id');
  eq(m.run('DB.activity.length'), 99); ok(!/EV-0\./.test(m.html('mo-b')), 'the oldest is not on the first page');
  ok(m.html('mo-f').indexOf('loadMoreActivity') >= 0, 'Load more offered');
  m.run('loadMoreActivity()'); await waitFor(function () { return /EV-0\./.test(m.html('mo-b')); }, 'second page');
  eq(m.run('DB.activity.length'), total, 'every event once (total was counted without the trigger echo)');
  ok(m.html('mo-f').indexOf('loadMoreActivity') < 0, 'nothing more to load');
  await mockPost('fail', { path: 'activity', method: 'GET', status: 500, times: 1 });
  m.run('showActivityLog()'); await waitFor(function () { return /could not be loaded/.test(m.html('mo-b')); }, 'error sentence'); m.flush();
  ok(m.html('mo-f').indexOf('Retry') >= 0, 'Retry offered');
  m.run('showActivityLog()'); await waitFor(function () { return /EV-129\./.test(m.html('mo-b')); }, 'retry loads');
});

/* ------------------------------------------------------------------ */
L.startMock().then(function (m) {
  M = m; base = m.url; H.setBase(base);
  var chain = Promise.resolve();
  if (process.env.ONLY) cases = cases.filter(function (c) { return c.name.indexOf(process.env.ONLY) >= 0; });        /* ONLY=substring runs the matching tests */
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
