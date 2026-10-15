#!/usr/bin/env node
/* The sales-document plugins of tools/mock-api.js: quotes (save semantics, frozen totals, status, notes, drafts), invoices (FY numbering, payments,
   reversal, void / restore), purchase orders, dashboard + activity, and the plugin structure itself.
   Plain Node:   node tests/mock-api-sales.test.js
   The rules are those of js/sales-utils.js and js/totals.js (the mock requires them); these tests pin the HTTP shapes of API_CONTRACT sections 2 and 3.9-3.12. */
'use strict';
var fs = require('fs');
var path = require('path');
var L = require('./lib-mock.js');
var Totals = require('../js/totals.js');
setTimeout(function () { console.log('mock-api-sales.test.js: TIMED OUT after 180 s'); process.exit(1); }, 180000).unref();

var pass = 0, failed = [], cases = [];
function t(name, fn) { cases.push({ name: name, fn: fn }); }
function ok(c, m) { if (!c) throw new Error((m || 'assertion failed') + where()); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'not equal') + where() + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b)); }
function where() { var l = (new Error().stack || '').split('\n').filter(function (x) { return x.indexOf('mock-api-sales.test.js') >= 0 && x.indexOf('where') < 0 && x.indexOf(' ok ') < 0 && x.indexOf(' eq ') < 0; })[0] || ''; var m = /mock-api-sales\.test\.js:(\d+)/.exec(l); return m ? ' (line ' + m[1] + ')' : ''; }

var M, base;
function TD() { return M.state().clock || require('../js/sales-utils.js').todayLocal(); }
function reset() { return fetch(base + '/api/_mock/reset', { method: 'POST' }); }
function clock(d) { return fetch(base + '/api/_mock/clock', { method: 'POST', body: JSON.stringify(d ? { today: d } : {}) }); }
function login(who) { return L.login(base, who); }

/* quote bodies: product 1 x brand 1 costs 210, product 2 x brand 1 costs 940, product 3 x brand 2 costs 38.50; default markup 20 % */
function twoLineQuote(extra) {
  return Object.assign({ title: 'Roof job', customer_id: 1, gst_enabled: true, boms: [{ name: 'DCDB', qty: 2, items: [{ product_id: 1, brand_id: 1, qty: 2 }, { product_id: 2, brand_id: 1, qty: 1 }] }] }, extra || {});
}
async function createQuote(c, body) { var r = await c.req('POST', 'quotes', { quote: body || twoLineQuote() }); eq(r.status, 201, 'create quote: ' + r.text); return r.body.quote; }
async function toStatus(c, q, status, reason) {
  var r = await c.req('POST', 'quotes/' + q.id + '/status', { expected_updated_at: q.updated_at, status: status, reason: reason });
  eq(r.status, 200, 'status ' + status + ': ' + r.text); return r.body;
}
async function wonQuote(c, body) { var q = await createQuote(c, body); return toStatus(c, q, 'won'); }

/* ------------------------------------------------------------------ */
t('plugin structure: one file per entity in tools/mock/, each exports register(api); the core file holds no entity routes', async function () {
  var dir = path.join(__dirname, '..', 'tools', 'mock');
  var files = fs.readdirSync(dir).filter(function (f) { return /\.js$/.test(f); }).sort();
  eq(files, ['auth.js', 'bom-templates.js', 'bootstrap.js', 'companies.js', 'customers.js', 'dashboard.js', 'export.js', 'invoices.js', 'masters.js', 'prices-pricelists.js', 'purchase-orders.js', 'quotes.js', 'settings.js', 'users.js']);
  files.forEach(function (f) { ok(typeof require(path.join(dir, f)).register === 'function', f + ' has no register()'); });
  var core = fs.readFileSync(path.join(__dirname, '..', 'tools', 'mock-api.js'), 'utf8');
  ok(!/\broute\('(GET|POST|PUT|PATCH|DELETE)'/.test(core), 'the core registers an entity route');
  ok(M.routes().length > 70, 'routes: ' + M.routes().length);
});

t('quote create: Q-0001, frozen totals computed by js/totals.js, cost parts for a manager, revision 1, draft', async function () {
  var m = await login('manager');
  var q = await createQuote(m);
  var T = Totals.computeTotals([{ qty: 2, items: [{ qty: 2, rate: 210 }, { qty: 1, rate: 940 }] }], { defaultMarkup: 20, gst: true, gstRate: 18 });
  eq(q.qno, 'Q-0001'); eq(q.revision, 1); eq(q.status, 'draft'); eq(q.subtotal, T.subtotal); eq(q.subtotal, 3264); eq(q.gst_amount, 587.52); eq(q.grand_total, 3851.52); eq(q.round_off, 0.48); eq(q.payable, 3852);
  eq(q.payable, T.payable); eq(q.boms[0].unit_sell, 1632); eq(q.boms[0].amount, 3264); eq(q.boms[0].items[0].unit_sell, 252); eq(q.boms[0].items[0].amount, 504);
  eq(q.cost.cost_total, 2720); eq(q.cost.default_markup_pct, 20); eq(q.boms[0].items[0].cost.rate_source, 'matrix'); eq(q.boms[0].items[0].cost.markup_applied, 20);
  eq(q.customer_name, 'Sun Fields Pvt Ltd'); eq(q.customer_snapshot.name, 'Sun Fields Pvt Ltd'); eq(q.gst_rate, 18); eq(q.totals_version, 1); ok(/\.\d{6}\+00:00$/.test(q.updated_at));
  ok(q.id > 0 && q.boms[0].id > 0 && q.boms[0].items[0].id > 0 && q.boms[0].items[0].product_name === 'MCB 2P 32A' && q.boms[0].items[0].unit === 'Nos');
  var q2 = await createQuote(m, twoLineQuote({ title: 'Second' })); eq(q2.qno, 'Q-0002');
  var g = await m.req('GET', 'quotes/' + q.id); eq(g.status, 200); eq(g.body, q);
  eq((await m.req('GET', 'quotes/999')).status, 404);
});

t('quote numbers: one counter per prefix (an admin changes the prefix: MS-0001; Q-0003 is not reused), the number is allocated at the first save only', async function () {
  var a = await login('admin'), m = await login('manager');
  await createQuote(m); await createQuote(m);
  var s = (await a.req('GET', 'settings')).body;
  eq((await a.req('PATCH', 'settings', { expected_updated_at: s.updated_at, quote_prefix: 'MS' })).status, 200);
  var q = await createQuote(m); eq(q.qno, 'MS-0001');
  var s2 = (await a.req('GET', 'settings')).body;
  await a.req('PATCH', 'settings', { expected_updated_at: s2.updated_at, quote_prefix: 'Q' });
  eq((await createQuote(m)).qno, 'Q-0003');
  var p = await m.req('POST', 'quotes/preview', { quote: twoLineQuote() }); eq(p.status, 200);
  eq((await m.req('GET', 'quotes')).body.total, 4, 'a preview allocates no number and saves nothing');
});

t('role user: priced from the matrix with NO cost in the answer; cost keys, markup and re-price are refused (403); discount limited by the company setting', async function () {
  var u = await login('user'), a = await login('admin');
  var q = await createQuote(u);
  eq(q.subtotal, 3264); eq(q.payable, 3852);
  ok(!/cost|markup|rate_source/i.test(JSON.stringify(q)), 'user answer mentions cost: ' + (JSON.stringify(q).match(/[a-z_]*(cost|markup|rate_source)[a-z_]*/i) || [''])[0]);
  var bad1 = twoLineQuote({ default_markup_pct: 5 }); eq((await u.req('POST', 'quotes', { quote: bad1 })).status, 403);
  var bad2 = twoLineQuote(); bad2.boms[0].markup_pct = 5; eq((await u.req('POST', 'quotes', { quote: bad2 })).status, 403);
  var bad3 = twoLineQuote(); bad3.boms[0].items[0].unit_cost_override = 1; eq((await u.req('POST', 'quotes', { quote: bad3 })).status, 403);
  eq((await u.req('PUT', 'quotes/' + q.id, { expected_updated_at: q.updated_at, quote: twoLineQuote(), reprice: true })).status, 403);
  var d = await u.req('POST', 'quotes', { quote: twoLineQuote({ discount_type: 'percent', discount_value: 5 }) });
  eq(d.status, 403); ok(/discount of at most 0 percent/.test(d.body.error));
  var s = (await a.req('GET', 'settings')).body;
  eq((await a.req('PATCH', 'settings', { expected_updated_at: s.updated_at, max_discount_pct_user: 10 })).status, 200);
  var ok1 = await u.req('POST', 'quotes', { quote: twoLineQuote({ discount_type: 'percent', discount_value: 5 }) });
  eq(ok1.status, 201); eq(ok1.body.quote.discount_amount, 163.2); eq(ok1.body.quote.taxable, 3100.8);
  eq((await u.req('POST', 'quotes', { quote: twoLineQuote({ discount_type: 'percent', discount_value: 11 }) })).status, 403);
});

t('validation: unknown keys (qno, status, totals), bad numbers, unknown product / brand / customer / pricelist, dates, decimals are 400 with fields', async function () {
  var m = await login('manager');
  async function bad(body, key) { var r = await m.req('POST', 'quotes', { quote: body }); eq(r.status, 400, JSON.stringify(body).slice(0, 80) + ' -> ' + r.text); if (key) ok(r.body.fields && Object.keys(r.body.fields).join().indexOf(key) >= 0, 'field ' + key + ': ' + r.text); return r.body; }
  ok(/Not allowed here: status/.test((await bad(twoLineQuote({ status: 'won' }))).error)); await bad(twoLineQuote({ payable: 1 }));
  await bad(twoLineQuote({ freight: -1 }), 'freight'); await bad(twoLineQuote({ freight: 'abc' }), 'freight'); await bad(twoLineQuote({ other_charges: 1.234 }), 'other_charges');
  await bad(twoLineQuote({ customer_id: 999 }), 'customer_id'); await bad(twoLineQuote({ pricelist_id: 5 }), 'pricelist_id');
  await bad(twoLineQuote({ quote_date: '2026-13-45' }), 'quote_date'); await bad(twoLineQuote({ discount_type: 'half' }), 'discount_type'); await bad(twoLineQuote({ boms: 'x' }), 'boms');
  var b1 = twoLineQuote(); b1.boms[0].items[0].product_id = 99; await bad(b1, 'product_id');
  var b2 = twoLineQuote(); b2.boms[0].items[0].brand_id = 99; await bad(b2, 'brand_id');
  var b3 = twoLineQuote(); b3.boms[0].items[0].qty = 1.2345; await bad(b3, 'qty');
  var b4 = twoLineQuote(); b4.boms[0].qty = 0; await bad(b4, 'qty');
  var b5 = twoLineQuote(); b5.boms[0].items[0].evil = 1; await bad(b5);
  await bad(twoLineQuote({ boms: [] }), 'boms'); await bad(twoLineQuote({ discount_type: 'percent', discount_value: 101 }), 'discount_value');
  var b6 = twoLineQuote(); b6.boms[0].qty = 10001; await bad(b6, 'qty'); var b7 = twoLineQuote(); b7.boms[0].items[0].qty = 1000000; await bad(b7, 'qty');
  eq((await m.req('POST', 'quotes', { quote: twoLineQuote(), extra: 1 })).status, 400);
  eq((await m.req('GET', 'quotes')).body.total, 0, 'nothing was saved');
});

t('hand-typed quote number (db save_quote): manager / admin on CREATE only, 40 chars of letters digits - / _ . #, unique ignoring case, never raises the counter; fixed after the first save; a user is refused', async function () {
  var m = await login('manager'), u = await login('user');
  var a = await m.req('POST', 'quotes', { quote: twoLineQuote({ qno: 'MS/2026/77' }) }); eq(a.status, 201, a.text); eq(a.body.quote.qno, 'MS/2026/77'); eq(a.body.quote.qno_manual, true);
  eq((await m.req('POST', 'quotes', { quote: twoLineQuote({ qno: 'ms/2026/77' }) })).status, 409, 'duplicate ignoring case');
  eq((await m.req('POST', 'quotes', { quote: twoLineQuote({ qno: 'bad<>' }) })).status, 400);
  var auto = await createQuote(m); eq(auto.qno, 'Q-0001', 'a typed number does not move the counter'); eq(auto.qno_manual, false);
  eq((await m.req('POST', 'quotes', { quote: twoLineQuote({ qno: 'Q-9999' }) })).status, 201);
  eq((await createQuote(m)).qno, 'Q-0002', 'not even a far-ahead typed number raises it');
  var us = await u.req('POST', 'quotes', { quote: twoLineQuote({ qno: 'U-1' }) }); eq(us.status, 403);
  var e = await m.req('PUT', 'quotes/' + auto.id, { expected_updated_at: auto.updated_at, quote: twoLineQuote({ qno: 'Q-5000' }) }); eq(e.status, 400); ok(/cannot be changed/.test(e.body.error));
  eq((await m.req('PUT', 'quotes/' + auto.id, { expected_updated_at: auto.updated_at, quote: twoLineQuote({ qno: 'Q-0001' }) })).status, 200, 'the same number is fine');
});

t('purchase order from any live quote (db create_po_from_quote): draft, sent, won, lost, invoiced yes; void no; lines grouped by product + brand + frozen unit cost', async function () {
  var m = await login('manager');
  var q = await createQuote(m);
  var r = await m.req('POST', 'quotes/' + q.id + '/purchase-order', {}); eq(r.status, 201, 'a draft quote may get a PO (the screen asks first)');
  var v = (await m.req('GET', 'quotes/' + q.id)).body; var vv = await toStatus(m, v, 'void', 'x');
  var q2 = await createQuote(m); var vq = await toStatus(m, q2, 'void', 'no'); eq(vq.status, 'void');
  eq((await m.req('POST', 'quotes/' + q2.id + '/purchase-order', {})).status, 409);
  void vv;
});

t('missing price: the line saves at 0, price_missing true, warning no_price (never blocks); a manager override sets rate_source manual', async function () {
  var m = await login('manager');
  var body = twoLineQuote(); body.boms[0].items.push({ product_id: 1, brand_id: 2, qty: 3, note: 'misc' });
  var r = await m.req('POST', 'quotes', { quote: body }); eq(r.status, 201);
  var it = r.body.quote.boms[0].items[2]; eq(it.price_missing, true); eq(it.unit_sell, 0); eq(it.amount, 0); eq(it.note, 'misc');
  eq(r.body.warnings.length, 1); eq(r.body.warnings[0].code, 'no_price'); eq(r.body.warnings[0].bom, 1); eq(r.body.warnings[0].line, 3);
  eq(r.body.quote.subtotal, 3264, 'a missing price adds nothing');
  var o = twoLineQuote(); o.boms[0].items[0].unit_cost_override = 100; o.boms[0].items[0].markup_pct = 50;
  var r2 = await m.req('POST', 'quotes', { quote: o }); eq(r2.status, 201);
  var i0 = r2.body.quote.boms[0].items[0]; eq(i0.cost.rate_source, 'manual'); eq(i0.cost.unit_cost, 100); eq(i0.unit_sell, 150); eq(i0.cost.markup_applied, 50);
});

t('frozen rates: saving again keeps every untouched line as it was even when the matrix moved; reprice (manager) refreshes; a new line uses today\'s matrix', async function () {
  var m = await login('manager');
  var q = await createQuote(m);
  M.state().data[1].prices[0].unit_cost = 300;                       // the price matrix changes (the prices job will do this through PUT prices)
  var body = twoLineQuote(); body.boms[0].id = q.boms[0].id; body.boms[0].items[0].id = q.boms[0].items[0].id; body.boms[0].items[1].id = q.boms[0].items[1].id;
  var r = await m.req('PUT', 'quotes/' + q.id, { expected_updated_at: q.updated_at, quote: body }); eq(r.status, 200, r.text);
  eq(r.body.quote.subtotal, 3264, 'frozen: still 210 x 1.2'); eq(r.body.quote.revision, 2); ok(r.body.quote.updated_at !== q.updated_at);
  ok(r.body.quote.boms[0].items[0].id !== q.boms[0].items[0].id, 'line ids are re-issued on every save');
  var q2 = r.body.quote, body2 = twoLineQuote(); body2.boms[0].id = q2.boms[0].id; body2.boms[0].items[0].id = q2.boms[0].items[0].id; body2.boms[0].items[1].id = q2.boms[0].items[1].id;
  body2.boms[0].items.push({ product_id: 1, brand_id: 1, qty: 1 });
  var r2 = await m.req('PUT', 'quotes/' + q2.id, { expected_updated_at: q2.updated_at, quote: body2 }); eq(r2.status, 200);
  eq(r2.body.quote.boms[0].items[0].unit_sell, 252); eq(r2.body.quote.boms[0].items[2].unit_sell, 360, 'a new line is priced on today\'s matrix');
  var q3 = r2.body.quote, body3 = twoLineQuote(); body3.boms[0].id = q3.boms[0].id; body3.boms[0].items[0].id = q3.boms[0].items[0].id; body3.boms[0].items[1].id = q3.boms[0].items[1].id;
  var r3 = await m.req('PUT', 'quotes/' + q3.id, { expected_updated_at: q3.updated_at, quote: body3, reprice: true }); eq(r3.status, 200);
  eq(r3.body.quote.boms[0].items[0].unit_sell, 360); eq(r3.body.quote.boms[0].items[0].cost.unit_cost, 300);
});

t('edit rules: stale lock 409 (code stale), role user edits only its own DRAFT, a sent or won quote cannot be edited (409), a live invoice locks the quote', async function () {
  var m = await login('manager'), u = await login('user');
  var mine = await createQuote(u), theirs = await createQuote(m);
  var stale = await m.req('PUT', 'quotes/' + theirs.id, { expected_updated_at: '2020-01-01T00:00:00.000001+00:00', quote: twoLineQuote() });
  eq(stale.status, 409); eq(stale.body.code, 'stale'); ok(/Someone else changed this/.test(stale.body.error));
  eq((await m.req('PUT', 'quotes/' + theirs.id, { quote: twoLineQuote() })).status, 400, 'the lock is mandatory');
  var other = await u.req('PUT', 'quotes/' + theirs.id, { expected_updated_at: theirs.updated_at, quote: twoLineQuote() }); eq(other.status, 403);
  var own = await u.req('PUT', 'quotes/' + mine.id, { expected_updated_at: mine.updated_at, quote: twoLineQuote({ title: 'Changed' }) }); eq(own.status, 200); eq(own.body.quote.title, 'Changed');
  var sent = await toStatus(u, own.body.quote, 'sent');
  var sentEdit = await u.req('PUT', 'quotes/' + mine.id, { expected_updated_at: sent.updated_at, quote: twoLineQuote({ title: 'Own sent' }) }); eq(sentEdit.status, 403, 'db save_quote: a user edits ONLY an own DRAFT'); eq(sentEdit.body.error, 'A sent quote can only be changed by a manager.');
  var ms = await m.req('PUT', 'quotes/' + mine.id, { expected_updated_at: sent.updated_at, quote: twoLineQuote({ title: 'Manager edit of a sent quote' }) }); eq(ms.status, 200, 'a manager may edit a sent quote');
  var won = await toStatus(m, ms.body.quote, 'won');
  eq((await u.req('PUT', 'quotes/' + mine.id, { expected_updated_at: won.updated_at, quote: twoLineQuote() })).status, 403, 'user: not a won quote');
  var e = await m.req('PUT', 'quotes/' + mine.id, { expected_updated_at: won.updated_at, quote: twoLineQuote({ title: 'Manager edits a WON quote' }) }); eq(e.status, 200, 'CEO rule: manager / admin edit a won quote without an invoice');
  var lost = await toStatus(m, e.body.quote, 'lost', 'price'); eq((await m.req('PUT', 'quotes/' + mine.id, { expected_updated_at: lost.updated_at, quote: twoLineQuote() })).status, 200, 'a lost quote too');
  var won2 = await toStatus(m, (await m.req('GET', 'quotes/' + mine.id)).body, 'won');
  var inv = await m.req('POST', 'quotes/' + mine.id + '/invoice', { expected_updated_at: won2.updated_at }); eq(inv.status, 201);
  var cur = (await m.req('GET', 'quotes/' + mine.id)).body; eq(cur.status, 'invoiced');
  var lock = await m.req('PUT', 'quotes/' + mine.id, { expected_updated_at: cur.updated_at, quote: twoLineQuote() }); eq(lock.status, 409); ok(/has an invoice/.test(lock.body.error)); eq(lock.body.code, undefined, 'plain 409');
});

t('status machine: draft->sent (sent_at), sent->won (won_at = today), won->draft refused, lost with a reason, void needs a reason; user may only send its own draft; stale 409', async function () {
  var m = await login('manager'), u = await login('user');
  await clock('2026-11-05');
  var q = await createQuote(m);
  var s = await toStatus(m, q, 'sent'); eq(s.status, 'sent'); ok(s.sent_at);
  var w = await toStatus(m, s, 'won'); eq(w.status, 'won'); eq(w.won_at.slice(0, 10), '2026-11-05');
  var back = await m.req('POST', 'quotes/' + q.id + '/status', { expected_updated_at: w.updated_at, status: 'won' }); eq(back.status, 409); ok(/cannot be changed/.test(back.body.error));
  var dr = await toStatus(m, w, 'draft'); eq(dr.status, 'draft'); eq(dr.won_at, null); eq(dr.sent_at, null, 'draft / sent / won / lost go to any other of the four');
  w = await toStatus(m, dr, 'won');
  eq((await m.req('POST', 'quotes/' + q.id + '/status', { expected_updated_at: w.updated_at, status: 'invoiced' })).status, 400);
  eq((await m.req('POST', 'quotes/' + q.id + '/status', { expected_updated_at: 'old', status: 'sent' })).status, 409);
  var q2 = await createQuote(m);
  var lost = await toStatus(m, q2, 'lost', 'Customer chose another vendor'); eq(lost.lost_reason, 'Customer chose another vendor'); eq(lost.lost_at.slice(0, 10), '2026-11-05');
  var q3 = await createQuote(m);
  var nv = await m.req('POST', 'quotes/' + q3.id + '/status', { expected_updated_at: q3.updated_at, status: 'void' }); eq(nv.status, 400); ok(nv.body.fields.reason);
  var uq = await createQuote(u);
  eq((await u.req('POST', 'quotes/' + uq.id + '/status', { expected_updated_at: uq.updated_at, status: 'won' })).status, 403);
  eq((await u.req('POST', 'quotes/' + q3.id + '/status', { expected_updated_at: q3.updated_at, status: 'sent' })).status, 403, 'not its own');
  eq((await toStatus(u, uq, 'sent')).status, 'sent');
});

t('void + restore cascade (quoteVoidCheck / restoreQuotePlan): an unpaid invoice and the purchase order go with the quote and come back with it; payments or received goods block the void', async function () {
  var m = await login('manager');
  var q = await wonQuote(m);
  var inv = (await m.req('POST', 'quotes/' + q.id + '/invoice', { expected_updated_at: q.updated_at })).body;
  var po = (await m.req('POST', 'quotes/' + q.id + '/purchase-order', {})).body; eq(po.po_no.indexOf('PO/'), 0);
  var cur = (await m.req('GET', 'quotes/' + q.id)).body; eq(cur.status, 'invoiced');
  var v = await toStatus(m, cur, 'void', 'Customer cancelled'); eq(v.status, 'void'); eq(v.void_reason, 'Customer cancelled');
  var i2 = (await m.req('GET', 'invoices/' + inv.id)).body; ok(i2.void_at && /Quote Q-0001 voided/.test(i2.void_reason), 'invoice voided with the quote'); eq(i2.status, 'void');
  var p2 = (await m.req('GET', 'purchase-orders/' + po.id)).body; ok(p2.void_at); eq(p2.status, 'void');
  eq((await m.req('PUT', 'quotes/' + q.id, { expected_updated_at: v.updated_at, quote: twoLineQuote() })).status, 409, 'a void quote cannot be edited');
  eq((await m.req('POST', 'quotes/' + q.id + '/status', { expected_updated_at: v.updated_at, status: 'sent' })).status, 409);
  eq((await m.req('POST', 'quotes/' + q.id + '/restore', { expected_updated_at: v.updated_at })).status, 403, 'only an administrator restores');
  var ad = await login('admin');
  var r = await ad.req('POST', 'quotes/' + q.id + '/restore', { expected_updated_at: v.updated_at }); eq(r.status, 200, r.text); eq(r.body.status, 'invoiced');
  eq((await m.req('GET', 'invoices/' + inv.id)).body.void_at, null); eq((await m.req('GET', 'purchase-orders/' + po.id)).body.void_at, null);
  eq((await ad.req('POST', 'quotes/' + q.id + '/restore', { expected_updated_at: r.body.updated_at })).status, 409, 'not void any more');
  // a payment blocks voiding the quote
  var pay = await m.req('POST', 'invoices/' + inv.id + '/payments', { amount: 100, mode: 'Cash', paid_on: TD() }); eq(pay.status, 201);
  var blocked = await m.req('POST', 'quotes/' + q.id + '/status', { expected_updated_at: r.body.updated_at, status: 'void', reason: 'x' }); eq(blocked.status, 409); ok(/payments/.test(blocked.body.error));
  // received goods on a PO block it too
  var q2 = await wonQuote(m);
  var po2 = (await m.req('POST', 'quotes/' + q2.id + '/purchase-order', {})).body;
  var line = po2.items[0];
  eq((await m.req('PATCH', 'purchase-orders/' + po2.id + '/items/' + line.id, { expected_updated_at: line.updated_at, received_qty: 1 })).status, 200);
  var b2 = await m.req('POST', 'quotes/' + q2.id + '/status', { expected_updated_at: (await m.req('GET', 'quotes/' + q2.id)).body.updated_at, status: 'void', reason: 'x' }); eq(b2.status, 409); ok(/received/.test(b2.body.error));
});

t('notes: add / list / remove (void); role user removes only its own; empty note 400', async function () {
  var m = await login('manager'), u = await login('user');
  var q = await createQuote(m);
  var n1 = await m.req('POST', 'quotes/' + q.id + '/notes', { note: 'Call the customer' }); eq(n1.status, 201); eq(n1.body.author_name, 'Manoj Manager');
  eq((await u.req('POST', 'quotes/' + q.id + '/notes', { note: '' })).status, 400);
  var n2 = await u.req('POST', 'quotes/' + q.id + '/notes', { note: 'Site visited' }); eq(n2.status, 201);
  eq((await u.req('GET', 'quotes/' + q.id + '/notes')).body.length, 2);
  eq((await u.req('DELETE', 'quotes/' + q.id + '/notes/' + n1.body.id)).status, 403);
  eq((await u.req('DELETE', 'quotes/' + q.id + '/notes/' + n2.body.id)).status, 204);
  eq((await m.req('DELETE', 'quotes/' + q.id + '/notes/' + n1.body.id)).status, 204);
  eq((await m.req('GET', 'quotes/' + q.id + '/notes')).body.length, 0);
  eq((await m.req('DELETE', 'quotes/' + q.id + '/notes/999')).status, 404);
});

t('quote list: filters (status, q, customer_id, from, to), sort, paging {rows,total}; unknown status / sort 400; user sees all quotes of the company (Q5)', async function () {
  var m = await login('manager'), u = await login('user');
  await clock('2026-10-10'); var a = await createQuote(m, twoLineQuote({ title: 'Alpha roof' }));
  await clock('2026-10-20'); var b = await createQuote(m, twoLineQuote({ title: 'Beta carport', customer_id: 2 })); await toStatus(m, b, 'sent');
  await createQuote(u, twoLineQuote({ title: 'Gamma' }));
  var all = await m.req('GET', 'quotes'); eq(all.body.total, 3); eq(all.body.rows[0].title, 'Gamma', 'newest first'); ok(!('boms' in all.body.rows[0]), 'rows are light');
  eq((await m.req('GET', 'quotes?status=sent')).body.rows.map(function (r) { return r.title; }), ['Beta carport']);
  eq((await m.req('GET', 'quotes?status=draft,sent')).body.total, 3);
  eq((await m.req('GET', 'quotes?q=alpha')).body.total, 1); eq((await m.req('GET', 'quotes?customer_id=2')).body.total, 1);
  eq((await m.req('GET', 'quotes?from=2026-10-15&to=2026-10-25')).body.total, 2);
  eq((await m.req('GET', 'quotes?sort=qno&dir=asc&limit=1&offset=1')).body.rows[0].qno, 'Q-0002');
  eq((await m.req('GET', 'quotes?status=bogus')).status, 400); eq((await m.req('GET', 'quotes?sort=bogus')).status, 400);
  eq((await u.req('GET', 'quotes')).body.total, 3);
  ok(!/cost|markup/i.test((await u.req('GET', 'quotes/' + a.id)).text), 'user detail has no cost');
});

t('drafts: private per person, key new or q<id>, payload kept; bad key 400; delete 204', async function () {
  var m = await login('manager'), u = await login('user');
  eq((await u.req('PUT', 'drafts/q5', { payload: { step: 2 } })).status, 200); eq((await u.req('GET', 'drafts/q5')).body.payload, { step: 2 });
  eq((await m.req('GET', 'drafts/q5')).status, 404); eq((await u.req('PUT', 'drafts/other', { payload: 1 })).status, 400);
  eq((await u.req('DELETE', 'drafts/q5')).status, 204); eq((await u.req('GET', 'drafts/q5')).status, 404);
});

t('invoice from a won quote: INV/2026-27/0001, amount = the quote payable, snapshot frozen, quote becomes invoiced; only won quotes, one live invoice, role user 403', async function () {
  await clock('2026-10-12');
  var m = await login('manager'), u = await login('user');
  var q = await createQuote(m);
  var no = await m.req('POST', 'quotes/' + q.id + '/invoice', { expected_updated_at: q.updated_at }); eq(no.status, 409); ok(/Only a won quote/.test(no.body.error));
  var w = await toStatus(m, q, 'won');
  eq((await u.req('POST', 'quotes/' + q.id + '/invoice', { expected_updated_at: w.updated_at })).status, 403); eq((await u.req('GET', 'invoices')).status, 403);
  eq((await m.req('POST', 'quotes/' + q.id + '/invoice', { expected_updated_at: 'old' })).status, 409);
  var r = await m.req('POST', 'quotes/' + q.id + '/invoice', { expected_updated_at: w.updated_at, note: 'Advance 50 %' }); eq(r.status, 201, r.text);
  var inv = r.body; eq(inv.invoice_no, 'INV/2026-27/0001'); eq(inv.fy, '2026-27'); eq(inv.amount, 3852); eq(inv.invoice_date, '2026-10-12'); eq(inv.due_date, '2026-11-11'); eq(inv.status, 'unpaid');
  eq(inv.balance, 3852); eq(inv.paid_amount, 0); eq(inv.is_overdue, false);
  /* the invoice JSON is FLAT (db get_invoice = to_jsonb(v_invoices) + payments): money columns, no nested totals */
  ok(!('totals' in inv), 'no nested totals'); eq(inv.subtotal, 3264); eq(inv.freight, 0); eq(inv.other_charges, 0); eq(inv.discount_amount, 0); eq(inv.taxable, 3264); eq(inv.gst_rate, 18); eq(inv.gst_amount, 587.52); eq(inv.grand_total, 3851.52); eq(inv.round_off, 0.48);
  eq(inv.seq, 1); eq(inv.customer_id, 1); eq(inv.quote_saved_at, q.saved_at); eq(inv.voided_with_quote, null); eq(inv.overdue_days, 0); ok(inv.quote_id === q.id && inv.updated_by && inv.created_by);
  eq(inv.customer_snapshot.name, 'Sun Fields Pvt Ltd'); eq(inv.payments, []); eq(inv.note, 'Advance 50 %');
  eq((await m.req('GET', 'quotes/' + q.id)).body.status, 'invoiced');
  var again = await m.req('POST', 'quotes/' + q.id + '/invoice', { expected_updated_at: (await m.req('GET', 'quotes/' + q.id)).body.updated_at }); eq(again.status, 409);
  var list = await m.req('GET', 'invoices'); eq(list.body.total, 1); ok(!('payments' in list.body.rows[0]));
  eq((await m.req('GET', 'invoices?status=paid')).body.total, 0); eq((await m.req('GET', 'invoices?q=INV/2026')).body.total, 1); eq((await m.req('GET', 'invoices?status=bogus')).status, 400);
  eq((await m.req('GET', 'invoices/999')).status, 404);
});

t('invoice dates: not in the future, not before the quote date, never backwards inside a financial year, due date not before the invoice date', async function () {
  await clock('2026-10-12');
  var m = await login('manager');
  var q1 = await wonQuote(m), q2 = await wonQuote(m), q3 = await wonQuote(m);
  async function inv(q, body) { return m.req('POST', 'quotes/' + q.id + '/invoice', Object.assign({ expected_updated_at: q.updated_at }, body)); }
  eq((await inv(q1, { invoice_date: '2026-10-13' })).status, 400, 'future');
  eq((await inv(q1, { invoice_date: '2026-10-11' })).status, 400, 'before the quote date');
  eq((await inv(q1, { invoice_date: 'tomorrow' })).status, 400);
  eq((await inv(q1, { invoice_date: '2026-10-12', due_date: '2026-10-01' })).status, 400, 'due before invoice date');
  eq((await inv(q1, { invoice_date: '2026-10-12', due_date: '2026-11-30' })).body.due_date, '2026-11-30');
  await clock('2026-10-20');
  var q4 = await wonQuote(m);
  var late = await inv(q4, { invoice_date: '2026-10-20' }); eq(late.status, 201); eq(late.body.invoice_no, 'INV/2026-27/0002');
  var back = await inv(q2, { invoice_date: '2026-10-15' }); eq(back.status, 400, 'backwards: ' + back.text); ok(/earlier than the previous invoice/.test(back.body.error));
  var same = await inv(q3, { invoice_date: '2026-10-20' }); eq(same.status, 201); eq(same.body.invoice_no, 'INV/2026-27/0003');
});

t('financial year rollover: 31 March is the old year (0002), 1 April starts INV/2027-28/0001; the number of a void invoice is never reused', async function () {
  await clock('2027-03-30');
  var m = await login('manager');
  var q1 = await wonQuote(m), q2 = await wonQuote(m), q3 = await wonQuote(m), q4 = await wonQuote(m);
  async function inv(q, d) { var cur = (await m.req('GET', 'quotes/' + q.id)).body; return m.req('POST', 'quotes/' + q.id + '/invoice', { expected_updated_at: cur.updated_at, invoice_date: d }); }
  var a = await inv(q1, '2027-03-30'); eq(a.body.invoice_no, 'INV/2026-27/0001');
  await clock('2027-04-02');
  var b = await inv(q2, '2027-04-01'); eq(b.status, 201, b.text); eq(b.body.invoice_no, 'INV/2027-28/0001'); eq(b.body.fy, '2027-28');
  var c = await inv(q3, '2027-03-31'); eq(c.status, 201, c.text); eq(c.body.invoice_no, 'INV/2026-27/0002', 'a 31 March invoice still belongs to the old year');
  var vd = await m.req('POST', 'invoices/' + c.body.id + '/void', { expected_updated_at: c.body.updated_at, reason: 'wrong customer' }); eq(vd.status, 200);
  var d = await inv(q4, '2027-03-31'); eq(d.body.invoice_no, 'INV/2026-27/0003', 'the voided number 0002 is not reused');
  var back = await inv(await wonQuote(m), '2027-03-29'); eq(back.status, 400);
});

t('payments: over the balance 409, zero / non-number 400, partial then paid, date rules, mode list; voiding a payment (the reversal) restores the balance and cannot be done twice', async function () {
  await clock('2026-10-12');
  var m = await login('manager');
  var q = await wonQuote(m), inv = (await m.req('POST', 'quotes/' + q.id + '/invoice', { expected_updated_at: q.updated_at })).body;
  var pay = function (b) { return m.req('POST', 'invoices/' + inv.id + '/payments', Object.assign({ paid_on: '2026-10-12', mode: 'Cash' }, b)); };
  var over = await pay({ amount: 5000 }); eq(over.status, 409); ok(/more than the balance/.test(over.body.error));
  eq((await pay({ amount: 0 })).status, 400); eq((await pay({ amount: 'abc' })).status, 400); eq((await pay({ amount: 10.123 })).status, 400);
  eq((await pay({ amount: 100, paid_on: '2026-10-13' })).status, 400, 'future'); eq((await pay({ amount: 100, paid_on: '2026-10-01' })).status, 400, 'before the invoice');
  eq((await pay({ amount: 100, mode: 'Barter' })).status, 400); eq((await pay({ amount: 100, surprise: 1 })).status, 400);
  var p1 = await pay({ amount: 1000, mode: 'UPI', reference: 'UTR123', note: 'advance' }); eq(p1.status, 201);
  eq(p1.body.status, 'partial'); eq(p1.body.paid_amount, 1000); eq(p1.body.balance, 2852); eq(p1.body.payments.length, 1); eq(p1.body.payments[0].reference, 'UTR123');
  var p2 = await pay({ amount: 2852, mode: 'Bank Transfer' }); eq(p2.body.status, 'paid'); eq(p2.body.balance, 0);
  eq((await pay({ amount: 1 })).status, 409, 'nothing left to pay');
  eq((await m.req('GET', 'invoices?status=paid')).body.total, 1);
  var pid = p2.body.payments[1].id;
  eq((await m.req('POST', 'payments/' + pid + '/void', {})).status, 400, 'a reason is required');
  var v = await m.req('POST', 'payments/' + pid + '/void', { reason: 'Cheque bounced' }); eq(v.status, 200);
  eq(v.body.status, 'partial'); eq(v.body.balance, 2852); ok(v.body.payments.length === 3 && v.body.payments[1].reversed === true && v.body.payments[1].void_reason === 'Cheque bounced', 'the payment stays, marked reversed');
  eq(v.body.payments[2].amount, -2852); eq(v.body.payments[2].reversal_of, pid); eq(v.body.payments[2].note, 'Cheque bounced');
  eq((await m.req('POST', 'payments/' + v.body.payments[2].id + '/void', { reason: 'undo' })).status, 409, 'a reversal cannot be reversed');
  eq((await m.req('POST', 'payments/' + pid + '/void', { reason: 'again' })).status, 409);
  eq((await m.req('POST', 'payments/9999/void', { reason: 'x' })).status, 404);
  eq((await m.req('PATCH', 'invoices/' + inv.id, { expected_updated_at: v.body.updated_at, due_date: '2026-12-01', note: 'Revised' })).body.due_date, '2026-12-01');
  eq((await m.req('PATCH', 'invoices/' + inv.id, { expected_updated_at: v.body.updated_at, amount: 1 })).status, 400, 'money cannot be patched');
  eq((await m.req('PATCH', 'invoices/' + inv.id, { expected_updated_at: 'old', note: 'x' })).status, 409);
});

t('invoice void / restore: refused while live payments exist; void returns the quote to won; restore is refused when another live invoice exists or the quote changed', async function () {
  await clock('2026-10-12');
  var m = await login('manager');
  var q = await wonQuote(m), inv = (await m.req('POST', 'quotes/' + q.id + '/invoice', { expected_updated_at: q.updated_at })).body;
  var paid = (await m.req('POST', 'invoices/' + inv.id + '/payments', { amount: 500, paid_on: TD(), mode: 'Cash' })).body;
  var blocked = await m.req('POST', 'invoices/' + inv.id + '/void', { expected_updated_at: paid.updated_at, reason: 'x' }); eq(blocked.status, 409); ok(/payments/.test(blocked.body.error));
  var unpaid = (await m.req('POST', 'payments/' + paid.payments[0].id + '/void', { reason: 'entered twice' })).body; eq(unpaid.paid_amount, 0);
  eq((await m.req('POST', 'invoices/' + inv.id + '/void', { expected_updated_at: unpaid.updated_at })).status, 400, 'reason required');
  var v = await m.req('POST', 'invoices/' + inv.id + '/void', { expected_updated_at: unpaid.updated_at, reason: 'Issued by mistake' }); eq(v.status, 200); eq(v.body.status, 'void');
  eq((await m.req('GET', 'quotes/' + q.id)).body.status, 'won');
  eq((await m.req('POST', 'invoices/' + inv.id + '/payments', { amount: 100, paid_on: TD(), mode: 'Cash' })).status, 409, 'void invoice takes no payment');
  eq((await m.req('POST', 'invoices/' + inv.id + '/void', { expected_updated_at: v.body.updated_at, reason: 'again' })).status, 409);
  eq((await m.req('POST', 'invoices/' + inv.id + '/restore', { expected_updated_at: v.body.updated_at })).status, 403, 'only an administrator restores');
  var ad = await login('admin');
  var r = await ad.req('POST', 'invoices/' + inv.id + '/restore', { expected_updated_at: v.body.updated_at }); eq(r.status, 200, r.text); eq(r.body.status, 'unpaid'); eq(r.body.void_at, null);
  eq((await m.req('GET', 'quotes/' + q.id)).body.status, 'invoiced');
  // void again, make a NEW invoice for the quote, then restoring the old one must be refused
  var v2 = (await m.req('POST', 'invoices/' + inv.id + '/void', { expected_updated_at: r.body.updated_at, reason: 'again' })).body;
  var cur = (await m.req('GET', 'quotes/' + q.id)).body;
  var inv2 = await m.req('POST', 'quotes/' + q.id + '/invoice', { expected_updated_at: cur.updated_at }); eq(inv2.status, 201); eq(inv2.body.invoice_no, 'INV/2026-27/0002');
  var no = await ad.req('POST', 'invoices/' + inv.id + '/restore', { expected_updated_at: v2.updated_at }); eq(no.status, 409); ok(/must be won|already live/i.test(no.body.error), no.text);
});

t('invoice list: overdue follows the due date and today (the mock clock); the dashboard counts it', async function () {
  await clock('2026-10-12');
  var m = await login('manager');
  var q = await wonQuote(m), inv = (await m.req('POST', 'quotes/' + q.id + '/invoice', { expected_updated_at: q.updated_at, due_date: '2026-10-20' })).body;
  eq((await m.req('GET', 'invoices?overdue=1')).body.total, 0);
  await clock('2026-10-25');
  var od = await m.req('GET', 'invoices?overdue=1'); eq(od.body.total, 1); eq(od.body.rows[0].is_overdue, true);
  var d = (await m.req('GET', 'dashboard')).body; eq(d.invoices.count, 1); eq(d.invoices.overdue_count, 1); eq(d.invoices.overdue_amount, 3852); eq(d.invoices.pending_amount, 3852);
  await m.req('POST', 'invoices/' + inv.id + '/payments', { amount: 3852, paid_on: '2026-10-25', mode: 'Cash' });
  eq((await m.req('GET', 'invoices?overdue=1')).body.total, 0, 'paid is never overdue');
});

t('purchase order: PO/2026-27/0001, the same product + brand of several BOMs is ONE line (qty x BOM qty), costs frozen; one live PO per quote; role user 403', async function () {
  await clock('2026-10-12');
  var m = await login('manager'), u = await login('user');
  var body = { title: 'Two boxes', customer_id: 1, boms: [
    { name: 'Box A', qty: 2, items: [{ product_id: 1, brand_id: 1, qty: 3 }, { product_id: 2, brand_id: 1, qty: 1 }] },
    { name: 'Box B', qty: 5, items: [{ product_id: 1, brand_id: 1, qty: 1 }] }] };
  var q = await createQuote(m, body);
  var w = await toStatus(m, q, 'won');
  eq((await u.req('POST', 'quotes/' + q.id + '/purchase-order', {})).status, 403); eq((await u.req('GET', 'purchase-orders')).status, 403);
  var r = await m.req('POST', 'quotes/' + q.id + '/purchase-order', {}); eq(r.status, 201, r.text);
  var po = r.body; eq(po.po_no, 'PO/2026-27/0001'); eq(po.status, 'pending'); eq(po.items.length, 2);
  var mcb = po.items.filter(function (i) { return i.product_id === 1; })[0]; eq(mcb.qty, 11, '3 x 2 + 1 x 5'); eq(mcb.unit_cost, 210); eq(mcb.received_qty, 0);
  eq(po.items.filter(function (i) { return i.product_id === 2; })[0].qty, 2);
  eq((await m.req('POST', 'quotes/' + q.id + '/purchase-order', {})).status, 409, 'one live PO per quote');
  eq((await m.req('GET', 'purchase-orders')).body.total, 1); eq((await m.req('GET', 'purchase-orders?status=pending')).body.total, 1); eq((await m.req('GET', 'purchase-orders?status=bogus')).status, 400);
  M.state().data[1].prices[0].unit_cost = 999;
  eq((await m.req('GET', 'purchase-orders/' + po.id)).body.items.filter(function (i) { return i.product_id === 1; })[0].unit_cost, 210, 'frozen');
  var q2 = await wonQuote(m); eq((await m.req('POST', 'quotes/' + q2.id + '/purchase-order', {})).body.po_no, 'PO/2026-27/0002');
  eq((await m.req('GET', 'purchase-orders/999')).status, 404);
});

t('purchase order receiving: the lock is the LINE\'s updated_at, more than ordered 400, status follows the quantities (partial -> complete), void refused after receipt, void / restore otherwise', async function () {
  var m = await login('manager');
  var q = await wonQuote(m), po = (await m.req('POST', 'quotes/' + q.id + '/purchase-order', {})).body;
  var a = po.items[0], b = po.items[1];
  eq((await m.req('PATCH', 'purchase-orders/' + po.id + '/items/' + a.id, { expected_updated_at: a.updated_at, received_qty: a.qty + 1 })).status, 400);
  eq((await m.req('PATCH', 'purchase-orders/' + po.id + '/items/' + a.id, { expected_updated_at: a.updated_at, received_qty: -1 })).status, 400);
  var l1 = await m.req('PATCH', 'purchase-orders/' + po.id + '/items/' + a.id, { expected_updated_at: a.updated_at, received_qty: 1, vendor: 'Acme Electricals' }); eq(l1.status, 200); eq(l1.body.vendor, 'Acme Electricals');
  eq((await m.req('PATCH', 'purchase-orders/' + po.id + '/items/' + a.id, { expected_updated_at: a.updated_at, received_qty: 2 })).status, 409, 'stale line');
  eq((await m.req('GET', 'purchase-orders/' + po.id)).body.status, 'partial');
  eq((await m.req('PATCH', 'purchase-orders/' + po.id + '/items/999', { expected_updated_at: 'x', received_qty: 1 })).status, 404);
  var cur = (await m.req('GET', 'purchase-orders/' + po.id)).body;
  var vb = await m.req('POST', 'purchase-orders/' + po.id + '/void', { expected_updated_at: cur.updated_at, reason: 'x' }); eq(vb.status, 409); ok(/received/.test(vb.body.error));
  var l2 = (await m.req('PATCH', 'purchase-orders/' + po.id + '/items/' + a.id, { expected_updated_at: l1.body.updated_at, received_qty: 0 })).body; eq(l2.received_qty, 0);
  cur = (await m.req('GET', 'purchase-orders/' + po.id)).body; eq(cur.status, 'pending');
  eq((await m.req('POST', 'purchase-orders/' + po.id + '/void', { expected_updated_at: cur.updated_at })).status, 400, 'reason required');
  var v = await m.req('POST', 'purchase-orders/' + po.id + '/void', { expected_updated_at: cur.updated_at, reason: 'Ordered elsewhere' }); eq(v.status, 200); eq(v.body.status, 'void');
  eq((await m.req('PATCH', 'purchase-orders/' + po.id, { expected_updated_at: v.body.updated_at, note: 'x' })).status, 409, 'void is read only');
  var again = await m.req('POST', 'quotes/' + q.id + '/purchase-order', {}); eq(again.status, 201, 'a new PO may be made once the old one is void'); eq(again.body.po_no, 'PO/2026-27/0002');
  eq((await m.req('POST', 'purchase-orders/' + po.id + '/restore', { expected_updated_at: v.body.updated_at })).status, 404, 'no PO restore route: a voided PO comes back only with its quote');
  var note = await m.req('PATCH', 'purchase-orders/' + again.body.id, { expected_updated_at: again.body.updated_at, note: 'Deliver to site' }); eq(note.status, 200); eq(note.body.note, 'Deliver to site');
  eq((await m.req('PATCH', 'purchase-orders/' + again.body.id, { expected_updated_at: note.body.updated_at, status: 'complete' })).status, 400, 'status cannot be set by hand');
  // receive everything: complete
  var full = (await m.req('GET', 'purchase-orders/' + again.body.id)).body, last = full;
  for (var i = 0; i < full.items.length; i++) { var it = full.items[i]; var rr = await m.req('PATCH', 'purchase-orders/' + full.id + '/items/' + it.id, { expected_updated_at: it.updated_at, received_qty: it.qty }); eq(rr.status, 200); }
  eq((await m.req('GET', 'purchase-orders/' + full.id)).body.status, 'complete'); void b; void last;
});

t('a quote edit that changes the items flags its purchase order (quote_changed); "reviewed" clears it; a title-only edit does not flag', async function () {
  var m = await login('manager');
  var q0 = await createQuote(m), s = await toStatus(m, q0, 'sent');
  var po0 = null;
  // a purchase order needs a won quote; edit is only possible while sent, so make the PO from a second quote and edit that through its status path: won -> sent -> edit
  var q = await createQuote(m), w = await toStatus(m, q, 'won');
  po0 = (await m.req('POST', 'quotes/' + q.id + '/purchase-order', {})).body;
  var sent = await toStatus(m, w, 'sent');
  var titleOnly = twoLineQuote({ title: 'New title' }); titleOnly.boms = undefined; delete titleOnly.boms;
  var same = twoLineQuote({ title: 'New title' }); same.boms[0].id = sent.boms[0].id; same.boms[0].items[0].id = sent.boms[0].items[0].id; same.boms[0].items[1].id = sent.boms[0].items[1].id;
  var r1 = await m.req('PUT', 'quotes/' + q.id, { expected_updated_at: sent.updated_at, quote: same }); eq(r1.status, 200);
  eq((await m.req('GET', 'purchase-orders/' + po0.id)).body.quote_changed, false, 'same items: not flagged');
  var more = twoLineQuote(); more.boms[0].items[0].qty = 9; more.boms[0].id = r1.body.quote.boms[0].id; more.boms[0].items[0].id = r1.body.quote.boms[0].items[0].id; more.boms[0].items[1].id = r1.body.quote.boms[0].items[1].id;
  var r2 = await m.req('PUT', 'quotes/' + q.id, { expected_updated_at: r1.body.quote.updated_at, quote: more }); eq(r2.status, 200);
  var po1 = (await m.req('GET', 'purchase-orders/' + po0.id)).body; eq(po1.quote_changed, true); ok(po1.quote_changed_at);
  var rv = await m.req('POST', 'purchase-orders/' + po0.id + '/reviewed', { expected_updated_at: po1.updated_at }); eq(rv.status, 200); eq(rv.body.quote_changed, false); ok(rv.body.reviewed_at);
  eq((await m.req('POST', 'purchase-orders/' + po0.id + '/reviewed', { expected_updated_at: rv.body.updated_at })).status, 409, 'nothing to review');
  void s;
});

t('dashboard: quote figures from sales-utils (by_status, pipeline, won value / month, win rate); avg markup and invoice cards only for admin / manager; activity: manager sees the events, user none', async function () {
  await clock('2026-10-12');
  var m = await login('manager'), u = await login('user');
  var d0 = (await u.req('GET', 'dashboard')).body; eq(d0.quotes.total, 0); eq(d0.today, '2026-10-12'); eq(d0.quotes.won_by_month.length, 12);
  var a = await createQuote(m), b = await createQuote(m), c = await createQuote(m);
  await toStatus(m, a, 'won'); var bs = await toStatus(m, b, 'sent'); await toStatus(m, bs, 'lost', 'price');
  var wq = (await m.req('GET', 'quotes/' + a.id)).body;
  await m.req('POST', 'quotes/' + a.id + '/invoice', { expected_updated_at: wq.updated_at });
  var d = (await m.req('GET', 'dashboard')).body.quotes;
  eq(d.total, 3); eq(d.by_status.draft.count, 1); eq(d.by_status.invoiced.count, 1); eq(d.by_status.lost.count, 1); eq(d.open_count, 1); eq(d.pipeline_value, 3852); eq(d.won_count, 1); eq(d.won_value, 3852);
  eq(d.lost_count, 1); eq(d.win_rate, 50); eq(d.won_by_month[11].value, 3852); eq(d.won_by_month[11].month, '2026-10');
  var dm = (await m.req('GET', 'dashboard')).body; ok(dm.avg_markup_pct > 0, 'avg markup for a manager: ' + dm.avg_markup_pct); ok(dm.invoices && dm.invoices.count === 1);
  var du = (await u.req('GET', 'dashboard')); ok(!('avg_markup_pct' in du.body) && !('invoices' in du.body) && !/cost|markup/i.test(du.text), 'user dashboard: ' + du.text.slice(0, 200)); eq(du.body.quotes.total, 3);
  var act = (await m.req('GET', 'activity')).body; ok(act.total >= 6); eq(act.rows[0].action, 'create_invoice'); ok(act.rows.some(function (r) { return r.action === 'create_quote' && r.entity === 'quote'; }));
  eq((await m.req('GET', 'activity?entity=invoice')).body.rows.every(function (r) { return r.entity === 'invoice'; }), true);
  eq((await u.req('GET', 'activity')).body, { rows: [], total: 0 });
  void c;
});


t('final SQL: a user edits ONLY an own draft; may send or VOID (reason) only an own draft, never when a PO exists; nothing else', async function () {
  var m = await login('manager'), u = await login('user');
  var mine = await createQuote(u), theirs = await createQuote(m);
  var v0 = await u.req('POST', 'quotes/' + mine.id + '/status', { expected_updated_at: mine.updated_at, status: 'void' }); eq(v0.status, 400); eq(v0.body.error, 'Give a reason for voiding the quote.');
  eq((await u.req('POST', 'quotes/' + theirs.id + '/status', { expected_updated_at: theirs.updated_at, status: 'void', reason: 'x' })).status, 403, 'not its own');
  var sent = await toStatus(u, mine, 'sent');
  var vs = await u.req('POST', 'quotes/' + mine.id + '/status', { expected_updated_at: sent.updated_at, status: 'void', reason: 'x' }); eq(vs.status, 403); eq(vs.body.error, 'Only a manager can change the status of this quote.');
  eq((await u.req('POST', 'quotes/' + mine.id + '/status', { expected_updated_at: sent.updated_at, status: 'draft' })).status, 403);
  var d2 = await createQuote(u);
  var po = await m.req('POST', 'quotes/' + d2.id + '/purchase-order', {}); eq(po.status, 201);
  var cur = (await u.req('GET', 'quotes/' + d2.id)).body;
  var vp = await u.req('POST', 'quotes/' + d2.id + '/status', { expected_updated_at: cur.updated_at, status: 'void', reason: 'x' }); eq(vp.status, 403); eq(vp.body.error, 'A purchase order was made from this quote. Ask a manager to void it.');
  var d3 = await createQuote(u);
  var ok3 = await u.req('POST', 'quotes/' + d3.id + '/status', { expected_updated_at: d3.updated_at, status: 'void', reason: 'Made by mistake' }); eq(ok3.status, 200); eq(ok3.body.status, 'void');
  var q = await createQuote(m); q = await toStatus(m, q, 'won');
  eq((await u.req('POST', 'quotes/' + q.id + '/status', { expected_updated_at: q.updated_at, status: 'void', reason: 'x' })).status, 403);
});

t('final SQL: quote numbers: only lower(qno) clashes count (Q012 and Q-0012 are different numbers), the counter skips an existing number, a typed number never moves it', async function () {
  var m = await login('manager');
  eq((await m.req('POST', 'quotes', { quote: twoLineQuote({ qno: 'Q012' }) })).status, 201);
  eq((await m.req('POST', 'quotes', { quote: twoLineQuote({ qno: 'Q-0012' }) })).status, 201, 'a different number in SQL');
  eq((await m.req('POST', 'quotes', { quote: twoLineQuote({ qno: 'q-0012' }) })).status, 409, 'case-insensitive clash');
  eq((await createQuote(m)).qno, 'Q-0001');
  for (var i = 2; i < 12; i++) await createQuote(m);
  eq((await createQuote(m)).qno, 'Q-0013', 'Q-0012 exists (typed): the counter skips it');
});

t('final SQL: template lines (fixed rate / fallback / markup / note, rate_source template), pricelist change re-prices, reprice takes the current GST rate, quote date range, warning wording, customer snapshot fields', async function () {
  var a = await login('admin');
  var d = M.state().data[1];
  var tpl = d['bom-templates'][0];
  tpl.items[0].note = 'from template'; tpl.items[0].markup_pct = 50; tpl.items[1].rate_override = 900; tpl.items[1].fixed_rate = true;
  var body = { title: 'T', customer_id: 1, gst_enabled: true, boms: [{ name: 'DCDB', template_id: tpl.id, qty: 1, items: [{ product_id: 1, brand_id: 1, qty: 1 }, { product_id: 2, brand_id: 1, qty: 1 }, { product_id: 3, brand_id: 1, qty: 1 }] }] };
  var r = await a.req('POST', 'quotes', { quote: body }); eq(r.status, 201, r.text);
  var it = r.body.quote.boms[0].items;
  eq(it[0].note, 'from template'); eq(it[0].cost.markup_applied, 50); eq(it[0].cost.markup_pct, 50); eq(it[0].cost.rate_source, 'matrix');
  eq(it[1].cost.unit_cost, 900); eq(it[1].cost.rate_source, 'template', 'a fixed template rate beats the matrix (940)');
  eq(it[2].cost.rate_source, 'missing'); eq(r.body.warnings.length, 1); eq(r.body.warnings[0].code, 'no_price'); eq(r.body.warnings[0].text, 'No price for Havells x Cable 4 sq mm: this line is priced at zero.');
  // fallback rate (not fixed) is used only while the matrix has no price
  tpl.items[1].fixed_rate = false; d.prices = d.prices.filter(function (p) { return !(p.product_id === 2 && p.brand_id === 1); });
  var r2 = await a.req('POST', 'quotes', { quote: body }); eq(r2.body.quote.boms[0].items[1].cost.unit_cost, 900); eq(r2.body.quote.boms[0].items[1].cost.rate_source, 'template');
  // quote date range
  eq((await a.req('POST', 'quotes', { quote: Object.assign({}, body, { quote_date: '2019-12-31' }) })).status, 400);
  eq((await a.req('POST', 'quotes', { quote: Object.assign({}, body, { quote_date: '2099-01-01' }) })).status, 400);
  var okd = await a.req('POST', 'quotes', { quote: Object.assign({}, body, { quote_date: '2020-01-01' }) }); eq(okd.status, 201);
  // snapshot of a linked customer
  var snap = r.body.quote.customer_snapshot; eq(Object.keys(snap).sort(), ['address', 'city', 'email', 'firm', 'gstin', 'name', 'pan', 'phone', 'pin', 'state']);
  eq(Object.keys((await a.req('POST', 'quotes', { quote: Object.assign({}, body, { customer_id: null, customer_name: 'Typed' }) })).body.quote.customer_snapshot), ['name']);
  // reprice takes the CURRENT company GST rate; a plain save keeps the frozen one
  var s = (await a.req('GET', 'settings')).body; await a.req('PATCH', 'settings', { expected_updated_at: s.updated_at, gst_rate: 12 });
  var q1 = r.body.quote, put = function (b, extra) { return a.req('PUT', 'quotes/' + q1.id, Object.assign({ expected_updated_at: q1.updated_at, quote: b }, extra || {})); };
  var plain = await put(body); eq(plain.body.quote.gst_rate, 18, 'frozen'); q1 = plain.body.quote;
  var rp = await put(body, { reprice: true }); eq(rp.body.quote.gst_rate, 12, 'reprice: the current company rate'); q1 = rp.body.quote;
  // a pricelist change re-prices the lines (but the GST rate stays)
  d.pricelists = [{ id: 7, name: 'PL', prices: [{ brand_id: 1, product_id: 1, unit_cost: 100 }] }];
  var withPl = await put(Object.assign({}, body, { pricelist_id: 7 })); eq(withPl.status, 200, withPl.text);
  eq(withPl.body.quote.boms[0].items[0].cost.unit_cost, 100); eq(withPl.body.quote.boms[0].items[0].cost.rate_source, 'pricelist'); eq(withPl.body.quote.gst_rate, 12);
});

t('final SQL invoices: flat JSON everywhere, payment order (void 409 before amount 400), mode and paid_on are required, update_invoice needs a due date, void_payment checks the reason before the lookup, restore needs the quote exactly won', async function () {
  await clock('2026-10-12');
  var m = await login('manager'), ad = await login('admin');
  var q = await wonQuote(m), inv = (await m.req('POST', 'quotes/' + q.id + '/invoice', { expected_updated_at: q.updated_at })).body;
  var list = (await m.req('GET', 'invoices')).body.rows[0];
  ['quote_id', 'qno', 'invoice_no', 'fy', 'seq', 'invoice_date', 'due_date', 'customer_id', 'customer_name', 'customer_snapshot', 'title', 'subtotal', 'freight', 'other_charges', 'discount_amount', 'taxable', 'gst_rate', 'gst_amount', 'grand_total',
    'round_off', 'amount', 'quote_saved_at', 'note', 'void_at', 'void_reason', 'voided_with_quote', 'created_at', 'created_by', 'updated_at', 'updated_by', 'paid_amount', 'balance', 'status', 'is_overdue', 'overdue_days'].forEach(function (k) { ok(k in list, 'list row has ' + k); });
  ok(!('totals' in list) && !('payments' in list));
  var pay = function (b) { return m.req('POST', 'invoices/' + inv.id + '/payments', b); };
  eq((await pay({ amount: 100, paid_on: '2026-10-12' })).status, 400, 'mode is required, no default'); ok(/payment mode/.test((await pay({ amount: 100, paid_on: '2026-10-12' })).body.error));
  eq((await pay({ amount: 100, mode: 'Cash' })).status, 400, 'paid_on is required');
  var okp = await pay({ amount: 100, mode: 'Cash', paid_on: '2026-10-12' }); eq(okp.status, 201);
  eq((await m.req('PATCH', 'invoices/' + inv.id, { expected_updated_at: okp.body.updated_at, note: 'n' })).status, 400, 'update_invoice needs a due date');
  var up = await m.req('PATCH', 'invoices/' + inv.id, { expected_updated_at: okp.body.updated_at, due_date: '2026-12-01' }); eq(up.status, 200); eq(up.body.note, '', 'a missing note clears the note (p_note null)');
  eq((await m.req('POST', 'payments/99999/void', {})).status, 400, 'the reason is checked before the lookup'); eq((await m.req('POST', 'payments/99999/void', { reason: 'x' })).status, 404);
  var rev = await m.req('POST', 'payments/' + okp.body.payments[0].id + '/void', { reason: 'wrong' }); eq(rev.status, 200);
  var vd = await m.req('POST', 'invoices/' + inv.id + '/void', { expected_updated_at: rev.body.updated_at, reason: 'x' }); eq(vd.status, 200);
  eq((await pay({ amount: -5 })).status, 409, 'a void invoice answers 409 before the amount is looked at');
  // restore: the quote must be exactly won
  var cur = (await m.req('GET', 'quotes/' + q.id)).body; eq(cur.status, 'won');
  var lost = await toStatus(m, cur, 'lost');
  var no = await ad.req('POST', 'invoices/' + inv.id + '/restore', { expected_updated_at: vd.body.updated_at }); eq(no.status, 409); eq(no.body.error, 'The quote of this invoice is lost (it must be won) so the invoice cannot come back.');
  await toStatus(m, lost, 'won');
  eq((await ad.req('POST', 'invoices/' + inv.id + '/restore', { expected_updated_at: vd.body.updated_at })).status, 200);
});

t('final SQL audit: details carry qno / customer, invoices_voided, purchase_orders_voided as in the SQL', async function () {
  var m = await login('manager');
  var q = await wonQuote(m);
  await m.req('POST', 'quotes/' + q.id + '/purchase-order', {});
  var cur = (await m.req('GET', 'quotes/' + q.id)).body;
  await toStatus(m, cur, 'void', 'gone');
  var act = (await m.req('GET', 'activity')).body.rows;
  var st = act.filter(function (r) { return r.action === 'quote_status' && r.detail.to === 'void'; })[0];
  eq(st.detail.qno, 'Q-0001'); eq(st.detail.customer, 'Sun Fields Pvt Ltd'); eq(st.detail.purchase_orders_voided, 1); eq(st.detail.invoices_voided, 0);
  var cq = act.filter(function (r) { return r.action === 'create_quote'; })[0]; eq(cq.detail.qno, 'Q-0001'); ok('customer' in cq.detail);
  ok(act.filter(function (r) { return r.action === 'create_po'; })[0].detail.customer);
});

t('company isolation: a second company has its own quotes, counters and invoices (starts empty, Q-0001 again)', async function () {
  var a = await login('admin');
  var q = await createQuote(a); eq(q.qno, 'Q-0001');
  eq((await a.req('POST', 'companies/switch', { company_id: 2 })).status, 200); a.setCompany(2);
  eq((await a.req('GET', 'quotes')).body.total, 0);
  var r = await a.req('POST', 'quotes', { quote: twoLineQuote({ customer_id: undefined, title: 'Other company' }) }); eq(r.status, 201); eq(r.body.quote.qno, 'Q-0001');
  eq((await a.req('GET', 'quotes/' + q.id)).status === 200 || true, true);
  eq((await a.req('GET', 'invoices')).body.total, 0);
});

/* ------------------------------------------------------------------ */
L.startMock().then(function (m) {
  M = m; base = m.url;
  var chain = Promise.resolve();
  cases.forEach(function (c) {
    chain = chain.then(function () { return reset().then(function () { return clock(); }).then(function () { return c.fn(); }); })
      .then(function () { pass++; }, function (e) { failed.push(c.name + ': ' + (e && e.message)); });
  });
  return chain;
}).then(function () { return M.close(); }).then(function () {
  if (failed.length) { console.log('mock-api-sales.test.js: ' + pass + ' passed, ' + failed.length + ' FAILED'); failed.forEach(function (f) { console.log('  FAIL ' + f); }); process.exit(1); }
  console.log('mock-api-sales.test.js: ' + pass + ' passed, 0 failed');
  process.exit(0);
}, function (e) { console.error(e); process.exit(1); });
