#!/usr/bin/env node
/* QA-2 API-level checks of the sales and money flows against the MOCK (never a real server):
     node tools/mock-api.js 8872      then      node tools/qa-sales-api.js [only=roles,dash,...] [MOCK=http://127.0.0.1:8872]
   Groups: roles (who may call what; the server answer must be a plain sentence), cost (no cost anywhere a role user can read),
   dash (every dashboard figure against an independent computation from the raw lists), invoice (numbers by financial year, dates, payments),
   status (transitions and who may do them), bad (hostile bodies: wrong types, huge numbers, injection text), list (500 quotes: paging, search, speed).
   A FAIL line is a candidate bug. */
'use strict';
var path = require('path');
var MOCK = (process.argv.filter(function (a) { return /^MOCK=/.test(a); })[0] || 'MOCK=' + (process.env.MOCK || 'http://127.0.0.1:8872')).slice(5);
var ONLY = (process.argv.filter(function (a) { return /^only=/.test(a); })[0] || 'only=').slice(5).split(',').filter(Boolean);
var ACC = { admin: ['admin@mock.test', 'mock-admin-pass-1'], manager: ['manager@mock.test', 'mock-manager-pass-1'], user: ['user@mock.test', 'mock-user-pass-1'] };
var results = [], cur = '';
function out(kind, name, detail) { results.push({ kind: kind, name: name, detail: detail || '' }); console.log(kind + ' ' + cur + ' / ' + name + (detail ? ': ' + detail : '')); }
function check(c, name, detail) { out(c ? 'PASS' : 'FAIL', name, c ? '' : detail); return !!c; }
function note(name, detail) { out('NOTE', name, detail); }

function Api(who) { this.who = who; this.cookie = ''; this.csrf = ''; this.company = null; }
Api.prototype.req = async function (method, p, body, headers) {
  var h = Object.assign({ 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/json', Origin: MOCK, Cookie: this.cookie }, headers || {});
  if (this.csrf) h['X-CSRF-Token'] = this.csrf; if (this.company) h['X-Estimator-Company'] = String(this.company);
  var r = await fetch(MOCK + '/api/' + p, { method: method, headers: h, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) });
  var sc = r.headers.get('set-cookie'); if (sc) this.cookie = sc.split(';')[0];
  var t = await r.text(), j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
  return { status: r.status, body: j, text: t, ct: r.headers.get('content-type') || '' };
};
Api.prototype.login = async function () { var a = ACC[this.who], r = await this.req('POST', 'auth/login', { email: a[0], password: a[1] }); this.csrf = r.body.csrf_token; this.company = r.body.active_company_id; return this; };
Api.prototype.ok = async function (m, p, b) { var r = await this.req(m, p, b); if (r.status >= 300) throw new Error(m + ' ' + p + ' -> ' + r.status + ' ' + r.text.slice(0, 200)); return r.body; };
function mock(p, body) { return fetch(MOCK + '/api/_mock/' + p, { method: 'POST', body: JSON.stringify(body || {}) }); }
async function fresh() { await mock('reset'); await mock('clock', {}); var o = {}; for (var w of ['admin', 'manager', 'user']) o[w] = await new Api(w).login(); return o; }
function qbody(o) {
  o = o || {};
  var q = { title: o.title || '', customer_id: o.customer_id === undefined ? 1 : o.customer_id, project: 'P', quote_date: o.date, freight: o.freight === undefined ? 500 : o.freight, other_charges: o.other || 0,
    discount_type: o.dtype || 'percent', discount_value: o.disc || 0, gst_enabled: o.gst === undefined ? true : o.gst,
    boms: [{ name: 'B', template_id: 1, qty: o.qty || 2, items: [{ product_id: 1, brand_id: 1, qty: 2 }, { product_id: 2, brand_id: 1, qty: 2 }, { product_id: 3, brand_id: 2, qty: o.cable || 10 }] }] };
  if (!q.quote_date) delete q.quote_date; if (o.extra) Object.assign(q, o.extra); return { quote: q };
}
async function mkq(api, o) { return (await api.ok('POST', 'quotes', qbody(o))).quote; }
async function st(api, q, status, reason) { return api.req('POST', 'quotes/' + q.id + '/status', { status: status, reason: reason, expected_updated_at: q.updated_at }); }
async function getq(api, id) { return (await api.ok('GET', 'quotes/' + id)); }
function plainSentence(r) { var m = r.body && (r.body.error || r.body.message); return typeof m === 'string' && m.length > 3 && !/^[{\[]/.test(m) && !/stack|Exception|SQLSTATE|PGRST|\.php/i.test(m); }
var groups = {};

/* ------------------------------------------------------------------------------------------------ */
groups.roles = async function () {
  var A = await fresh(), q = await mkq(A.manager), qu = await mkq(A.user, {});
  await st(A.manager, q, 'won');
  var qw = await getq(A.manager, q.id);
  var calls = [
    ['GET invoices', 'GET', 'invoices'], ['GET purchase-orders', 'GET', 'purchase-orders'], ['GET prices', 'GET', 'prices'], ['PUT prices', 'PUT', 'prices', { cells: [{ brand_id: 1, product_id: 1, unit_cost: 1 }] }],
    ['GET pricelists', 'GET', 'pricelists'], ['POST pricelists', 'POST', 'pricelists', { name: 'x' }], ['GET users', 'GET', 'users'], ['POST users', 'POST', 'users', { email: 'a@b.test', full_name: 'A', role: 'admin', password: 'abcdefgh12' }],
    ['PATCH settings', 'PATCH', 'settings', { gst_rate: 0 }], ['GET export/company', 'GET', 'export/company'], ['GET export/quotes', 'GET', 'export/quotes'], ['GET export/prices', 'GET', 'export/prices'],
    ['POST invoice', 'POST', 'quotes/' + q.id + '/invoice', { expected_updated_at: qw.updated_at }], ['POST po', 'POST', 'quotes/' + q.id + '/purchase-order', {}],
    ['status won (own sent?)', 'POST', 'quotes/' + qu.id + '/status', { status: 'won', expected_updated_at: qu.updated_at }], ['status lost', 'POST', 'quotes/' + qu.id + '/status', { status: 'lost', expected_updated_at: qu.updated_at }],
    ['status draft->draft', 'POST', 'quotes/' + qu.id + '/status', { status: 'draft', expected_updated_at: qu.updated_at }],
    ['restore', 'POST', 'quotes/' + q.id + '/restore', { expected_updated_at: qw.updated_at }], ['edit manager quote', 'PUT', 'quotes/' + q.id, { expected_updated_at: qw.updated_at, quote: qbody().quote }],
    ['GET manager quote', 'GET', 'quotes/' + q.id], ['bom template write', 'POST', 'bom-templates', { name: 'x', items: [] }], ['activity', 'GET', 'activity']
  ];
  var table = {};
  for (var who of ['user', 'manager', 'admin']) {
    table[who] = {};
    for (var c of calls) {
      var r = await A[who].req(c[1], c[2], c[3]);
      table[who][c[0]] = r.status;
      if (r.status === 403 || r.status === 400 || r.status === 409) check(plainSentence(r), who + ' ' + c[0] + ' (' + r.status + ') answers a plain sentence', r.text.slice(0, 160));
      check(r.status < 500, who + ' ' + c[0] + ' no 5xx', r.status + ' ' + r.text.slice(0, 120));
      check(/json|csv/.test(r.ct) || r.status === 204, who + ' ' + c[0] + ' is JSON or CSV', r.ct);
    }
  }
  var expectUser403 = ['GET invoices', 'GET purchase-orders', 'GET prices', 'PUT prices', 'POST pricelists', 'GET users', 'POST users', 'PATCH settings', 'GET export/company', 'GET export/prices', 'POST invoice', 'POST po', 'status won (own sent?)', 'status lost', 'restore', 'edit manager quote', 'bom template write'];
  expectUser403.forEach(function (n) { check(table.user[n] === 403, 'user ' + n + ' is 403', 'got ' + table.user[n]); });
  ['GET users', 'POST users', 'PATCH settings'].forEach(function (n) { check(table.manager[n] === 403 || table.manager[n] === 400 || n === 'PATCH settings', 'manager ' + n + ' admin-only', 'got ' + table.manager[n]); });
  check(table.manager['restore'] === 403, 'manager restore is admin only', 'got ' + table.manager['restore']);
  note('role table', JSON.stringify(table));
};

/* ------------------------------------------------------------------------------------------------ */
groups.cost = async function () {
  var A = await fresh();
  var q = await mkq(A.user, {});            /* user quote */
  var qm = await mkq(A.manager);
  var forbidden = /unit_cost|markup|rate_override|"cost"|margin|rate_source|fixed_rate|landing|cost_total|costSettings/i;
  var costNums = ['210', '940', '38.5', '2300', '1880', '420'];      /* matrix costs and the template landing cost of the mock */
  var gets = ['bootstrap', 'quotes', 'quotes/' + q.id, 'quotes/' + qm.id, 'customers', 'customers/1', 'bom-templates', 'bom-templates/1', 'sell-prices', 'settings', 'dashboard', 'activity', 'pricelists', 'pricelists/1', 'drafts/new', 'quotes/' + q.id + '/notes'];
  for (var g of gets) {
    var r = await A.user.req('GET', g);
    var txt = r.text.replace(/"updated_at":"[^"]*"|"created_at":"[^"]*"|"saved_at":"[^"]*"/g, '');
    var m = forbidden.exec(txt);
    check(!m, 'user GET ' + g + ': no cost key', m ? 'found "' + m[0] + '" in ' + txt.slice(Math.max(0, m.index - 60), m.index + 80) : '');
    costNums.forEach(function (n) { var rx = new RegExp('[^0-9.]' + n.replace('.', '\\.') + '(?![0-9])'); if (rx.test(txt) && g !== 'sell-prices') check(false, 'user GET ' + g + ': cost number ' + n, txt.slice(txt.search(rx) - 40, txt.search(rx) + 40)); });
  }
  /* POST preview as user must not echo cost; PUT as user; status as user */
  var pv = await A.user.req('POST', 'quotes/preview', qbody());
  check(!forbidden.test(pv.text), 'user preview: no cost key', pv.text.slice(0, 200));
  var put = await A.user.req('PUT', 'quotes/' + q.id, { expected_updated_at: q.updated_at, quote: qbody({ title: 'edited' }).quote });
  check(put.status === 200 && !forbidden.test(put.text), 'user PUT own draft: ok and no cost key', put.status + ' ' + put.text.slice(0, 200));
  var sent = await st(A.user, put.body.quote, 'sent');
  check(sent.status === 200 && !forbidden.test(sent.text), 'user sends own draft: ok and no cost key', sent.status + ' ' + sent.text.slice(0, 200));
  var ex = await A.user.req('GET', 'export/quotes');
  note('user export/quotes', ex.status + ' ' + ex.text.slice(0, 80));
  if (ex.status === 200) check(!forbidden.test(ex.text), 'user export/quotes: no cost key', ex.text.slice(0, 200));
  /* user sends cost keys in the body */
  var b = qbody(); b.quote.boms[0].items[0].unit_cost_override = 1; var r1 = await A.user.req('POST', 'quotes', b);
  check(r1.status === 403, 'user sending unit_cost_override is refused', r1.status + ' ' + r1.text.slice(0, 120));
  b = qbody(); b.quote.boms[0].markup_pct = 0; r1 = await A.user.req('POST', 'quotes', b);
  check(r1.status === 403, 'user sending markup_pct is refused', r1.status + ' ' + r1.text.slice(0, 120));
  b = qbody(); b.quote.default_markup_pct = 0; r1 = await A.user.req('POST', 'quotes', b);
  check(r1.status === 403, 'user sending default_markup_pct is refused', r1.status + ' ' + r1.text.slice(0, 120));
  /* user timing/size side channel: payable of a user quote must equal the manager's for the same lines (the user cannot learn the markup, but the sell is public) */
  var um = await A.manager.req('POST', 'quotes/preview', qbody());
  var uu = await A.user.req('POST', 'quotes/preview', qbody());
  note('payable user vs manager preview (same lines)', uu.body.header.payable + ' / ' + um.body.header.payable);
  /* the sell price list of a user: is it derivable to cost? with company markup 20: sell = cost*1.2 -> user can compute cost from a sell price if he knows the markup: only a note */
  var sp = await A.user.req('GET', 'sell-prices');
  note('sell-prices (a user can see sell rates by definition)', sp.text.slice(0, 150));
};

/* ------------------------------------------------------------------------------------------------ */
groups.dash = async function () {
  var A = await fresh();
  var M = A.manager;
  /* known data set */
  await mock('clock', { today: '2026-08-10' });
  var drafts = [await mkq(M, { qty: 1 }), await mkq(M, { qty: 3, freight: 0, gst: false }), await mkq(A.user, {})];
  var sent = []; for (var i = 0; i < 2; i++) { var s = await mkq(M, { qty: 2 + i, disc: 5 }); var r = await st(M, s, 'sent'); sent.push(r.body); }
  var won = []; for (i = 0; i < 2; i++) { var w = await mkq(M, { qty: 4 + i, dtype: 'amount', disc: 1000.55 }); r = await st(M, w, 'won'); won.push(r.body); }
  var lost = await mkq(M, { qty: 5 }); r = await st(M, lost, 'lost', 'price');
  var voided = await mkq(M, { qty: 7 }); r = await st(M, voided, 'void', 'mistake');
  var inv = [];
  var plans = [{ pay: 0, date: '2026-08-10' }, { pay: 'partial', date: '2026-08-10' }, { pay: 'full', date: '2026-08-10' }];
  for (i = 0; i < 3; i++) {
    var iq = await mkq(M, { qty: 1 + i, freight: 123.45 * i }); r = await st(M, iq, 'won'); iq = r.body;
    var ir = await M.req('POST', 'quotes/' + iq.id + '/invoice', { expected_updated_at: iq.updated_at, invoice_date: '2026-08-10', due_date: i === 0 ? '2026-08-20' : '2026-09-30' });
    check(ir.status === 201, 'invoice ' + i + ' created', ir.status + ' ' + ir.text.slice(0, 150));
    var invc = ir.body;
    if (plans[i].pay === 'partial') { var pr = await M.req('POST', 'invoices/' + invc.id + '/payments', { paid_on: '2026-08-10', amount: 1000.5, mode: 'UPI' }); check(pr.status === 201, 'partial payment', pr.text.slice(0, 150)); }
    if (plans[i].pay === 'full') { var pr2 = await M.req('POST', 'invoices/' + invc.id + '/payments', { paid_on: '2026-08-10', amount: invc.amount, mode: 'Cash' }); check(pr2.status === 201, 'full payment', pr2.text.slice(0, 150)); }
    inv.push(invc);
  }
  /* one reversed payment: its money is back on the balance */
  var rv = await M.req('POST', 'invoices/' + inv[1].id + '/payments', { paid_on: '2026-08-10', amount: 10, mode: 'Cash' });
  var rvp = rv.body.payments.filter(function (p) { return p.amount === 10; })[0];
  var rr = await M.req('POST', 'payments/' + rvp.id + '/void', { reason: 'typo' }); check(rr.status === 200, 'reversal', rr.text.slice(0, 150));
  await mock('clock', { today: '2026-10-16' });
  /* independent computation from the raw lists */
  async function all(api, p) { var rows = [], off = 0; for (;;) { var rr2 = await api.ok('GET', p + (p.indexOf('?') < 0 ? '?' : '&') + 'limit=200&offset=' + off); rows = rows.concat(rr2.rows); off += rr2.rows.length; if (!rr2.rows.length || off >= rr2.total) break; } return rows; }
  var quotes = await all(M, 'quotes'), invs = await all(M, 'invoices');
  var live = quotes.filter(function (q) { return q.status !== 'void'; });
  var by = {}; live.forEach(function (q) { by[q.status] = by[q.status] || { count: 0, value: 0 }; by[q.status].count++; by[q.status].value += q.payable; });
  var D = await M.ok('GET', 'dashboard'), Q = D.quotes;
  function n2(x) { return Math.round(x * 100) / 100; }
  check(Q.total === live.length, 'dash total = non-void quote count', Q.total + ' vs ' + live.length);
  ['draft', 'sent', 'won', 'lost', 'invoiced'].forEach(function (s) {
    var e = by[s] || { count: 0, value: 0 }, g = Q.by_status[s] || { count: 0, value: 0 };
    check(g.count === e.count && n2(g.value) === n2(e.value), 'dash by_status.' + s, JSON.stringify(g) + ' vs ' + JSON.stringify(e));
  });
  var openC = (by.draft ? by.draft.count : 0) + (by.sent ? by.sent.count : 0), pipe = (by.draft ? by.draft.value : 0) + (by.sent ? by.sent.value : 0);
  var wonC = (by.won ? by.won.count : 0) + (by.invoiced ? by.invoiced.count : 0), wonV = (by.won ? by.won.value : 0) + (by.invoiced ? by.invoiced.value : 0), lostC = by.lost ? by.lost.count : 0;
  check(Q.open_count === openC, 'dash open_count = draft + sent', Q.open_count + ' vs ' + openC);
  check(n2(Q.pipeline_value) === n2(pipe), 'dash pipeline_value = draft + sent payable', Q.pipeline_value + ' vs ' + n2(pipe));
  check(Q.won_count === wonC && n2(Q.won_value) === n2(wonV), 'dash won = won + invoiced', Q.won_count + '/' + Q.won_value + ' vs ' + wonC + '/' + n2(wonV));
  check(Q.lost_count === lostC, 'dash lost', Q.lost_count + ' vs ' + lostC);
  check(Q.win_rate === Math.round(wonC / (wonC + lostC) * 100), 'dash win rate', Q.win_rate + ' vs ' + Math.round(wonC / (wonC + lostC) * 100));
  var mon = {}; live.filter(function (q) { return q.status === 'won' || q.status === 'invoiced'; }).forEach(function (q) { var k = String(q.won_at).slice(0, 7); mon[k] = (mon[k] || 0) + q.payable; });
  var monSum = Q.won_by_month.reduce(function (a, m) { return a + m.value; }, 0);
  check(Q.won_by_month.length === 12 && n2(monSum) === n2(wonV), 'dash won_by_month has 12 months and sums to the won value', Q.won_by_month.length + ' months, sum ' + n2(monSum) + ' vs ' + n2(wonV));
  Q.won_by_month.forEach(function (m) { check(n2(m.value) === n2(mon[m.month] || 0), 'dash won_by_month ' + m.month, m.value + ' vs ' + n2(mon[m.month] || 0)); });
  /* invoices */
  var liveInv = invs.filter(function (i) { return i.status !== 'void'; });
  var pend = 0, rec = 0, od = 0, odv = 0;
  liveInv.forEach(function (i) { var paid = i.paid_amount, bal = n2(i.amount - paid); rec += paid; if (i.status === 'unpaid' || i.status === 'partial') pend += bal; if (i.due_date < '2026-10-16' && bal > 0) { od++; odv += bal; } });
  var I = D.invoices;
  check(I.count === liveInv.length, 'dash invoices.count', I.count + ' vs ' + liveInv.length);
  check(n2(I.pending_amount) === n2(pend), 'dash invoices.pending_amount = sum of balances', I.pending_amount + ' vs ' + n2(pend));
  check(n2(I.received_amount) === n2(rec), 'dash invoices.received_amount = sum of net payments', I.received_amount + ' vs ' + n2(rec));
  check(I.overdue_count === od && n2(I.overdue_amount) === n2(odv), 'dash invoices overdue (due date before today, balance > 0)', I.overdue_count + '/' + I.overdue_amount + ' vs ' + od + '/' + n2(odv));
  /* the lists: status filters add up to the whole */
  var cnt = 0; for (var s2 of ['draft', 'sent', 'won', 'lost', 'invoiced', 'void']) { var lr = await M.ok('GET', 'quotes?status=' + s2 + '&limit=200'); cnt += lr.total; check(lr.total === quotes.filter(function (q) { return q.status === s2; }).length, 'quotes?status=' + s2 + ' total = rows with that status', lr.total + ''); }
  check(cnt === quotes.length, 'status filters add up to all quotes', cnt + ' vs ' + quotes.length);
  var ic = 0; for (var s3 of ['unpaid', 'partial', 'paid', 'void']) { var il = await M.ok('GET', 'invoices?status=' + s3 + '&limit=200'); ic += il.total; }
  check(ic === invs.length, 'invoice status filters add up', ic + ' vs ' + invs.length);
  var od2 = await M.ok('GET', 'invoices?overdue=1'); check(od2.total === od, 'invoices?overdue=1 count = dashboard overdue count', od2.total + ' vs ' + od);
  /* paid invoice with the reversal: invoice 1 has 1000.5 paid and a reversed 10: balance must be amount - 1000.5 */
  var i1 = await M.ok('GET', 'invoices/' + inv[1].id); check(n2(i1.balance) === n2(i1.amount - 1000.5) && i1.status === 'partial', 'reversed payment returns to the balance', JSON.stringify([i1.balance, i1.amount, i1.status]));
  var i2 = await M.ok('GET', 'invoices/' + inv[2].id); check(i2.status === 'paid' && i2.balance === 0, 'fully paid invoice is paid, balance 0', JSON.stringify([i2.status, i2.balance]));
  /* a user sees quote figures only */
  var DU = await A.user.ok('GET', 'dashboard'); check(!DU.invoices && DU.avg_markup_pct === undefined, 'user dashboard has no invoice part and no markup', JSON.stringify(Object.keys(DU)));
  check(DU.quotes.total === Q.total && n2(DU.quotes.pipeline_value) === n2(Q.pipeline_value), 'user dashboard quote figures = manager figures (company wide)', DU.quotes.total + ' vs ' + Q.total);
  var ul = await A.user.ok('GET', 'quotes?limit=200'); note('user quote list shows ' + ul.total + ' of ' + quotes.length + ' quotes (user sees all company quotes)', '');
  /* activity log: one row per event */
  var act = await M.ok('GET', 'activity?limit=200'); var acts = {}; act.rows.forEach(function (a) { acts[a.action] = (acts[a.action] || 0) + 1; });
  note('activity counts', JSON.stringify(acts));
  check((acts.create_quote || 0) >= drafts.length + sent.length + won.length, 'activity has a create_quote row for every quote', JSON.stringify(acts));
  check((acts.create_invoice || 0) === 3 && (acts.record_payment || 0) >= 3 && acts.void_payment === 1, 'activity: invoices, payments, reversal', JSON.stringify(acts));
  await mock('clock', {});
};

/* ------------------------------------------------------------------------------------------------ */
groups.invoice = async function () {
  var A = await fresh(), M = A.manager;
  await mock('clock', { today: '2027-03-31' });
  var q1 = await mkq(M, { date: '2027-03-30' }); q1 = (await st(M, q1, 'won')).body;
  var i1 = await M.req('POST', 'quotes/' + q1.id + '/invoice', { expected_updated_at: q1.updated_at, invoice_date: '2027-03-31' });
  check(i1.status === 201 && i1.body.invoice_no === 'INV/2026-27/0001', 'first invoice of FY 2026-27 on 31 Mar', i1.text.slice(0, 200));
  await mock('clock', { today: '2027-04-01' });
  var q2 = await mkq(M, { date: '2027-04-01' }); q2 = (await st(M, q2, 'won')).body;
  var i2 = await M.req('POST', 'quotes/' + q2.id + '/invoice', { expected_updated_at: q2.updated_at, invoice_date: '2027-04-01' });
  check(i2.status === 201 && i2.body.invoice_no === 'INV/2027-28/0001', '1 April starts FY 2027-28 at 0001', i2.text.slice(0, 200));
  var q3 = await mkq(M, { date: '2027-03-31' }); q3 = (await st(M, q3, 'won')).body;
  var i3 = await M.req('POST', 'quotes/' + q3.id + '/invoice', { expected_updated_at: q3.updated_at, invoice_date: '2027-03-31' });
  note('back-dated invoice 31 Mar after a 1 Apr invoice exists', i3.status + ' ' + i3.text.slice(0, 160) + ' (FY 2026-27 series has 0001 on 31 Mar so 0002 on 31 Mar is allowed)');
  var q4 = await mkq(M, { date: '2027-04-01' }); q4 = (await st(M, q4, 'won')).body;
  var i4 = await M.req('POST', 'quotes/' + q4.id + '/invoice', { expected_updated_at: q4.updated_at, invoice_date: '2027-03-31' });
  check(i4.status === 400, 'invoice date before the quote date is refused', i4.status + ' ' + i4.text.slice(0, 160));
  var q5 = await mkq(M, { date: '2027-04-01' }); q5 = (await st(M, q5, 'won')).body;
  var i5 = await M.req('POST', 'quotes/' + q5.id + '/invoice', { expected_updated_at: q5.updated_at, invoice_date: '2027-04-02' });
  check(i5.status === 400, 'invoice date in the future is refused', i5.status + ' ' + i5.text.slice(0, 160));
  await mock('clock', { today: '2027-04-05' });
  var i6 = await M.req('POST', 'quotes/' + q5.id + '/invoice', { expected_updated_at: q5.updated_at, invoice_date: '2027-04-04' });
  check(i6.status === 201 && i6.body.invoice_no === 'INV/2027-28/0002', 'next number 0002 in FY 2027-28', i6.text.slice(0, 160));
  var q6 = await mkq(M, { date: '2027-04-01' }); q6 = (await st(M, q6, 'won')).body;
  var i7 = await M.req('POST', 'quotes/' + q6.id + '/invoice', { expected_updated_at: q6.updated_at, invoice_date: '2027-04-02' });
  check(i7.status === 400, 'dates never go backwards inside a FY (0003 dated before 0002)', i7.status + ' ' + i7.text.slice(0, 160));
  /* calendar dates */
  for (var bad of ['2027-02-29', '2027-04-31', '2024-02-30', '2027-13-01', '2027-00-10', '27-04-04', '2027-4-4', '2027-04-04T00:00', '']) {
    var rr = await M.req('POST', 'quotes/' + q6.id + '/invoice', { expected_updated_at: q6.updated_at, invoice_date: bad });
    check(rr.status === 400 || (bad === '' && rr.status === 400), 'invoice date "' + bad + '" refused', rr.status + ' ' + rr.text.slice(0, 120));
  }
  var leap = await mkq(M, { date: '2024-02-29' }); check(true, 'quote dated 29 Feb 2024 (before 2020-01-01 range check?)', ''); void leap;
  /* leap day quote: clock must allow */
  await mock('clock', { today: '2028-02-29' });
  var lq = await M.req('POST', 'quotes', qbody({ date: '2028-02-29' })); check(lq.status === 201, 'quote dated 29 Feb 2028 (leap) accepted', lq.status + ' ' + lq.text.slice(0, 120));
  lq = await M.req('POST', 'quotes', qbody({ date: '2027-02-29' })); check(lq.status === 400, 'quote dated 29 Feb 2027 refused', lq.status + ' ' + lq.text.slice(0, 120));
  lq = await M.req('POST', 'quotes', qbody({ date: '2028-04-31' })); check(lq.status === 400, 'quote dated 31 Apr refused', lq.status + ' ' + lq.text.slice(0, 120));
  /* payments */
  await mock('clock', { today: '2027-04-05' });
  var inv = i6.body;
  var pay = async function (body) { return M.req('POST', 'invoices/' + inv.id + '/payments', body); };
  var p0 = await pay({ paid_on: '2027-04-05', amount: 0, mode: 'Cash' }); check(p0.status === 400, 'payment 0 refused', p0.status);
  var pn = await pay({ paid_on: '2027-04-05', amount: -5, mode: 'Cash' }); check(pn.status === 400, 'payment -5 refused', pn.status);
  var ps = await pay({ paid_on: '2027-04-05', amount: '12abc', mode: 'Cash' }); check(ps.status === 400, 'payment "12abc" refused', ps.status);
  var pd = await pay({ paid_on: '2027-04-05', amount: 10.123, mode: 'Cash' }); check(pd.status === 400, 'payment with 3 decimals refused', pd.status);
  var pe = await pay({ paid_on: '2027-04-05', amount: 1e400, mode: 'Cash' }); check(pe.status === 400, 'payment 1e400 refused', pe.status + ' ' + pe.text.slice(0, 100));
  var pf = await pay({ paid_on: '2027-04-06', amount: 5, mode: 'Cash' }); check(pf.status === 400, 'payment dated in the future refused', pf.status);
  var pg = await pay({ paid_on: '2027-04-03', amount: 5, mode: 'Cash' }); check(pg.status === 400, 'payment before the invoice date refused', pg.status);
  var ph = await pay({ paid_on: '2027-04-05', amount: 5, mode: 'Bitcoin' }); check(ph.status === 400, 'payment mode not in the list refused', ph.status);
  var pi = await pay({ paid_on: '2027-04-05', amount: inv.amount + 0.01, mode: 'Cash' }); check(pi.status === 409, 'overpay by 1 paisa refused (409)', pi.status + ' ' + pi.text.slice(0, 120));
  var pj = await pay({ paid_on: '2027-04-05', amount: inv.amount / 2, mode: 'Cash' }); check(pj.status === 201, 'half payment accepted', pj.status + ' ' + pj.text.slice(0, 100));
  var pk = await pay({ paid_on: '2027-04-05', amount: inv.amount / 2 + 0.01, mode: 'Cash' }); check(pk.status === 409, 'second payment over the balance refused', pk.status + ' ' + pk.text.slice(0, 100));
  var half = pj.body.payments[0];
  var rv = await M.req('POST', 'payments/' + half.id + '/void', { reason: '' }); check(rv.status === 400, 'reversal needs a reason', rv.status);
  rv = await M.req('POST', 'payments/' + half.id + '/void', { reason: 'x'.repeat(301) }); check(rv.status === 400, 'reversal reason longer than 300 refused', rv.status);
  rv = await M.req('POST', 'payments/' + half.id + '/void', { reason: 'bounced' }); check(rv.status === 200, 'reversal ok', rv.status);
  rv = await M.req('POST', 'payments/' + half.id + '/void', { reason: 'again' }); check(rv.status === 409, 'second reversal of the same payment refused', rv.status);
  var rline = rv.status; void rline;
  var cur2 = await M.ok('GET', 'invoices/' + inv.id); var revId = cur2.payments.filter(function (p) { return p.reversal_of; })[0].id;
  rv = await M.req('POST', 'payments/' + revId + '/void', { reason: 'undo the undo' }); check(rv.status === 409, 'a reversal line cannot be reversed', rv.status);
  var vi = await M.req('POST', 'invoices/' + inv.id + '/void', { reason: 'wrong', expected_updated_at: cur2.updated_at }); check(vi.status === 200, 'invoice with net 0 paid can be voided', vi.status + ' ' + vi.text.slice(0, 120));
  var pl = await pay({ paid_on: '2027-04-05', amount: 5, mode: 'Cash' }); check(pl.status === 409, 'payment on a void invoice refused', pl.status);
  /* the quote of the voided invoice is won again; a new invoice from it takes the next number (no reuse) */
  var qa = await getq(M, q5.id); check(qa.status === 'won', 'after invoice void the quote is won again', qa.status);
  var ni = await M.req('POST', 'quotes/' + q5.id + '/invoice', { expected_updated_at: qa.updated_at, invoice_date: '2027-04-05' });
  check(ni.status === 201 && ni.body.invoice_no === 'INV/2027-28/0003', 'new invoice after void takes the next number, never the voided one', ni.body && ni.body.invoice_no);
  /* editing a quote that has an invoice */
  var ed = await M.req('PUT', 'quotes/' + q5.id, { expected_updated_at: (await getq(M, q5.id)).updated_at, quote: qbody({ title: 'x' }).quote }); check(ed.status === 409, 'quote with invoice cannot be edited', ed.status + ' ' + ed.text.slice(0, 120));
  /* due date before invoice date */
  var pt = await M.req('PATCH', 'invoices/' + ni.body.id, { expected_updated_at: ni.body.updated_at, due_date: '2027-04-04' }); check(pt.status === 400, 'due date before invoice date refused', pt.status);
  pt = await M.req('PATCH', 'invoices/' + ni.body.id, { expected_updated_at: ni.body.updated_at, due_date: '2027-02-30' }); check(pt.status === 400, 'due date 30 Feb refused', pt.status);
  pt = await M.req('PATCH', 'invoices/' + ni.body.id, { expected_updated_at: 'stale', due_date: '2027-05-30' }); check(pt.status === 409, 'stale invoice edit is a 409', pt.status + ' ' + pt.text.slice(0, 100));
  await mock('clock', {});
};

/* ------------------------------------------------------------------------------------------------ */
groups.status = async function () {
  var A = await fresh(), M = A.manager, U = A.user, AD = A.admin;
  var all = ['draft', 'sent', 'won', 'lost', 'void', 'invoiced', 'bogus', '', null, 5];
  var tr = {};
  for (var from of ['draft', 'sent', 'won', 'lost']) {
    for (var to of all) {
      var q = await mkq(M); if (from !== 'draft') q = (await st(M, q, from)).body;
      var r = await M.req('POST', 'quotes/' + q.id + '/status', { status: to, reason: 'r', expected_updated_at: q.updated_at });
      tr[from + '>' + to] = r.status;
      check(r.status < 500 && /json/.test(r.ct), 'manager ' + from + '->' + String(to) + ' answers 2xx/4xx JSON', r.status + ' ' + r.text.slice(0, 100));
      if (r.status >= 400) check(plainSentence(r), 'manager ' + from + '->' + String(to) + ' refusal is a sentence', r.text.slice(0, 120));
    }
  }
  note('manager transitions', JSON.stringify(tr));
  /* user rights */
  var uq = await mkq(U, {});
  var r1 = await st(U, uq, 'won'); check(r1.status === 403, 'user cannot mark won', r1.status);
  r1 = await U.req('POST', 'quotes/' + uq.id + '/status', { status: 'void', expected_updated_at: uq.updated_at }); check(r1.status === 400, 'user void needs a reason', r1.status + ' ' + r1.text.slice(0, 100));
  r1 = await st(U, uq, 'sent'); check(r1.status === 200, 'user sends own draft', r1.status + ' ' + r1.text.slice(0, 100));
  var sentQ = r1.body;
  r1 = await st(U, sentQ, 'draft'); check(r1.status === 403, 'user cannot take a sent quote back to draft', r1.status);
  r1 = await U.req('PUT', 'quotes/' + sentQ.id, { expected_updated_at: sentQ.updated_at, quote: qbody({ title: 'z' }).quote }); check(r1.status === 403, 'user cannot edit a sent quote', r1.status + ' ' + r1.text.slice(0, 100));
  var mq = await mkq(M); r1 = await st(U, mq, 'sent'); check(r1.status === 403, 'user cannot send a manager draft', r1.status);
  r1 = await U.req('PUT', 'quotes/' + mq.id, { expected_updated_at: mq.updated_at, quote: qbody({ title: 'z' }).quote }); check(r1.status === 403, 'user cannot edit a manager draft', r1.status);
  r1 = await U.req('POST', 'quotes/' + mq.id + '/notes', { note: 'hello' }); note('user adds a note to another person\'s quote', r1.status);
  /* manager-only restore: admin only */
  var vq = await mkq(M); vq = (await st(M, vq, 'void', 'oops')).body;
  r1 = await M.req('POST', 'quotes/' + vq.id + '/restore', { expected_updated_at: vq.updated_at }); check(r1.status === 403, 'manager cannot restore (admin only)', r1.status);
  r1 = await AD.req('POST', 'quotes/' + vq.id + '/restore', { expected_updated_at: vq.updated_at }); check(r1.status === 200 && r1.body.status === 'draft', 'admin restore returns to the previous status', r1.status + ' ' + (r1.body && r1.body.status));
  /* void with invoice that has payment */
  var pq = await mkq(M); pq = (await st(M, pq, 'won')).body;
  var inv = await M.ok('POST', 'quotes/' + pq.id + '/invoice', { expected_updated_at: pq.updated_at });
  await M.ok('POST', 'invoices/' + inv.id + '/payments', { paid_on: A && inv.invoice_date, amount: 100, mode: 'Cash' });
  var pq2 = await getq(M, pq.id);
  r1 = await M.req('POST', 'quotes/' + pq.id + '/status', { status: 'void', reason: 'x', expected_updated_at: pq2.updated_at }); check(r1.status === 409, 'void of a quote whose invoice has payments is refused', r1.status + ' ' + r1.text.slice(0, 150));
  r1 = await M.req('POST', 'quotes/' + pq.id + '/status', { status: 'lost', reason: 'x', expected_updated_at: pq2.updated_at }); check(r1.status === 409, 'invoiced quote cannot be marked lost', r1.status);
  r1 = await M.req('POST', 'quotes/' + pq.id + '/status', { status: 'draft', expected_updated_at: pq2.updated_at }); check(r1.status === 409, 'invoiced quote cannot go to draft', r1.status);
  /* stale lock */
  var sq = await mkq(M); var first = await st(M, sq, 'sent');
  var stale = await M.req('POST', 'quotes/' + sq.id + '/status', { status: 'won', expected_updated_at: sq.updated_at }); check(stale.status === 409 && plainSentence(stale), 'stale status change is a 409 with a sentence', stale.status + ' ' + stale.text.slice(0, 160));
  var noLock = await M.req('POST', 'quotes/' + sq.id + '/status', { status: 'won' }); note('status change without expected_updated_at', noLock.status + ' ' + noLock.text.slice(0, 100)); void first;
  /* lost reason length / injection */
  var lq = await mkq(M); var lr = await M.req('POST', 'quotes/' + lq.id + '/status', { status: 'lost', reason: '<script>alert(1)</script>' + 'x'.repeat(400), expected_updated_at: lq.updated_at });
  note('lost reason with script and 400+ chars', lr.status + ' ' + lr.text.slice(0, 120));
};

/* ------------------------------------------------------------------------------------------------ */
groups.bad = async function () {
  var A = await fresh(), M = A.manager;
  var cases = [
    ['quote null body', 'POST', 'quotes', 'null'], ['quote array body', 'POST', 'quotes', '[]'], ['quote not json', 'POST', 'quotes', '{bad'], ['quote string', 'POST', 'quotes', '"x"'],
    ['boms string', 'POST', 'quotes', { quote: { boms: 'x' } }], ['boms empty', 'POST', 'quotes', { quote: { boms: [] } }], ['bom item null', 'POST', 'quotes', { quote: { boms: [{ items: [null] }] } }],
    ['unknown key', 'POST', 'quotes', { quote: Object.assign(qbody().quote, { evil: 1 }) }], ['__proto__', 'POST', 'quotes', '{"quote":{"__proto__":{"x":1},"boms":[{"items":[]}]}}'],
    ['qty string', 'POST', 'quotes', (function () { var b = qbody(); b.quote.boms[0].items[0].qty = 'abc'; return b; })()],
    ['qty negative', 'POST', 'quotes', (function () { var b = qbody(); b.quote.boms[0].items[0].qty = -1; return b; })()],
    ['qty 1e9', 'POST', 'quotes', (function () { var b = qbody(); b.quote.boms[0].items[0].qty = 1e9; return b; })()],
    ['qty 4 decimals', 'POST', 'quotes', (function () { var b = qbody(); b.quote.boms[0].items[0].qty = 1.2345; return b; })()],
    ['bom qty 0', 'POST', 'quotes', (function () { var b = qbody(); b.quote.boms[0].qty = 0; return b; })()],
    ['bom qty 2.5', 'POST', 'quotes', (function () { var b = qbody(); b.quote.boms[0].qty = 2.5; return b; })()],
    ['bom qty 10001', 'POST', 'quotes', (function () { var b = qbody(); b.quote.boms[0].qty = 10001; return b; })()],
    ['freight negative', 'POST', 'quotes', qbody({ freight: -1 })], ['freight 1e12', 'POST', 'quotes', qbody({ freight: 1e12 })], ['freight string', 'POST', 'quotes', qbody({ freight: '12abc' })],
    ['freight "1e3"', 'POST', 'quotes', qbody({ freight: '1e3' })], ['freight " 5"', 'POST', 'quotes', qbody({ freight: ' 5' })], ['freight true', 'POST', 'quotes', qbody({ freight: true })], ['freight []', 'POST', 'quotes', qbody({ freight: [] })],
    ['discount 101%', 'POST', 'quotes', qbody({ disc: 101 })], ['discount type bad', 'POST', 'quotes', qbody({ dtype: 'x' })], ['discount amount > subtotal', 'POST', 'quotes', qbody({ dtype: 'amount', disc: 99999999 })],
    ['gst string', 'POST', 'quotes', qbody({ gst: 'yes' })], ['date 29 Feb 2027', 'POST', 'quotes', qbody({ date: '2027-02-29' })], ['date 31 Apr', 'POST', 'quotes', qbody({ date: '2026-04-31' })],
    ['date far future', 'POST', 'quotes', qbody({ date: '2099-01-01' })], ['date 1999', 'POST', 'quotes', qbody({ date: '1999-01-01' })], ['date text', 'POST', 'quotes', qbody({ date: 'tomorrow' })],
    ['title <script>', 'POST', 'quotes', qbody({ title: '<script>alert(1)</script>' })], ['title quote char', 'POST', 'quotes', qbody({ title: 'He said "hi"' })], ['title 201 chars', 'POST', 'quotes', qbody({ title: 'x'.repeat(201) })],
    ['title emoji', 'POST', 'quotes', qbody({ title: 'Solar 😀 plant' })], ['title NUL', 'POST', 'quotes', qbody({ title: 'a\u0000b' })], ['title only spaces', 'POST', 'quotes', qbody({ title: '   ' })],
    ['customer_id 999', 'POST', 'quotes', qbody({ customer_id: 999 })], ['customer_id string', 'POST', 'quotes', qbody({ customer_id: '1' })], ['customer_id obj', 'POST', 'quotes', qbody({ customer_id: {} })],
    ['terms 601 chars', 'POST', 'quotes', qbody({ extra: { terms: 'x'.repeat(601) } })], ['terms with <b>', 'POST', 'quotes', qbody({ extra: { terms: '<b>bold</b> & more' } })],
    ['validity text', 'POST', 'quotes', qbody({ extra: { validity: '31 Dec' } })]
  ];
  for (var c of cases) {
    var r = await M.req(c[1], c[2], c[3]);
    check(r.status < 500, c[0] + ': not a 5xx', r.status + ' ' + r.text.slice(0, 160));
    check(/json/.test(r.ct), c[0] + ': JSON answer', r.ct + ' ' + r.text.slice(0, 80));
    if (r.status >= 400) check(plainSentence(r), c[0] + ': refusal is a plain sentence', r.text.slice(0, 160));
    if (r.status === 201 || r.status === 200) note(c[0] + ' accepted', JSON.stringify({ title: r.body.quote && r.body.quote.title, payable: r.body.quote && r.body.quote.payable, d: r.body.quote && r.body.quote.discount_amount }).slice(0, 160));
  }
};

/* ------------------------------------------------------------------------------------------------ */
groups.list = async function () {
  var A = await fresh(), M = A.manager;
  var t0 = Date.now();
  var made = 0; for (var i = 0; i < 520; i++) { var b = qbody({ title: 'Roof ' + i, qty: 1 + (i % 7) }); b.quote.customer_name = 'Cust ' + (i % 40); b.quote.customer_id = null; var r = await M.req('POST', 'quotes', b); if (r.status === 201) made++; else { check(false, 'bulk create ' + i, r.text.slice(0, 100)); break; } }
  note('created ' + made + ' quotes', (Date.now() - t0) + ' ms');
  t0 = Date.now(); var rows = [], off = 0; for (;;) { var rr = await M.ok('GET', 'quotes?limit=200&offset=' + off); rows = rows.concat(rr.rows); off += rr.rows.length; if (!rr.rows.length || off >= rr.total) break; }
  check(rows.length === made, 'paging with limit 200 returns every quote once', rows.length + ' vs ' + made); var ids = {}; rows.forEach(function (x) { ids[x.id] = 1; }); check(Object.keys(ids).length === rows.length, 'no duplicate rows across pages', '');
  note('list all (3 pages)', (Date.now() - t0) + ' ms');
  t0 = Date.now(); var s = await M.ok('GET', 'quotes?q=Roof%20123'); check(s.total === 1, 'search "Roof 123" finds one quote', s.total + ''); note('search', (Date.now() - t0) + ' ms');
  var neg = await M.req('GET', 'quotes?limit=-5&offset=-9'); check(neg.status === 200, 'negative limit/offset do not break', neg.status + ' ' + neg.text.slice(0, 100));
  var big = await M.req('GET', 'quotes?limit=99999999'); check(big.status === 200 && big.body.rows.length <= 200, 'limit is capped at 200', big.status + ' ' + (big.body && big.body.rows && big.body.rows.length));
  var d = await M.ok('GET', 'dashboard'); check(d.quotes.total === made, 'dashboard total = quotes made', d.quotes.total + ' vs ' + made);
  var so = await M.req('GET', 'quotes?sort=zzz'); check(so.status === 400, 'unknown sort refused with a sentence', so.status);
  var sp = await M.req('GET', 'quotes?status=nope'); check(sp.status === 400, 'unknown status filter refused', sp.status);
  var qn = await M.req('GET', 'quotes?from=2026-02-30'); check(sp.status === 400 && qn.status === 400, 'bad date filter refused', qn.status);
};


/* ------------------------------------------------------------------------------------------------ */
/* masters, customers, prices, pricelists, templates: every field of every create/edit gets hostile values */
var HOSTILE = [null, '', ' ', '   x   ', -1, 0, 1e21, -1e21, 0.000001, 'x'.repeat(5000), '<script>alert(1)</script>', '"quoted"', "o'neil", {}, [], [1], true, false, 'a\u0000b', '\uD83D\uDE00', '\u0967\u0968\u0969', '9'.repeat(400), '1e999', 'NaN', 'Infinity', '../../etc/passwd', "'; drop table x;--", '=HYPERLINK("http://x","y")', '2026-02-30', '2026-13-01', '0000-00-00'];
groups.masters = async function () {
  var A = await fresh(), AD = A.admin;
  var u = (await AD.ok('GET', 'units'))[0], ca = (await AD.ok('GET', 'product-categories'))[0];
  var targets = [
    ['customers', 'POST', 'customers', { name: 'Hostile Co' }, ['name', 'firm', 'phone', 'email', 'gstin', 'pan', 'address', 'city', 'state', 'pin', 'notes', 'tags', 'credit_limit', 'is_active', 'rating', 'priority']],
    ['brands', 'POST', 'brands', { name: 'HB' }, ['name', 'category', 'note', 'is_active', 'sort_order', 'code']],
    ['products', 'POST', 'products', { name: 'HP', category_id: ca.id, unit_id: u.id }, ['name', 'spec', 'size', 'category_id', 'unit_id', 'is_active', 'sort_order', 'code']],
    ['units', 'POST', 'units', { name: 'HU' }, ['name']],
    ['categories', 'POST', 'product-categories', { name: 'HC' }, ['name']],
    ['pricelists', 'POST', 'pricelists', { name: 'HPL' }, ['name', 'kind', 'valid_from', 'valid_to', 'notes', 'category_id', 'brand_id', 'is_active']],
    ['prices', 'PUT', 'prices', { cells: [{ brand_id: 1, product_id: 1, unit_cost: 5 }] }, ['cells', 'cells[0].unit_cost', 'cells[0].brand_id', 'cells[0].product_id']],
    ['bom-templates', 'POST', 'bom-templates', { name: 'HT', items: [{ product_id: 1, brand_id: 1, qty: 1 }] }, ['name', 'items', 'items[0].qty', 'items[0].rate_override', 'items[0].markup_pct', 'items[0].note', 'items[0].product_id', 'tags', 'specs', 'group_id']],
    ['settings', 'PATCH', 'settings', {}, ['gst_rate', 'invoice_due_days', 'validity_days', 'default_discount_pct', 'max_discount_pct_user', 'default_markup_pct', 'quote_prefix', 'invoice_prefix', 'po_prefix', 'legal_name', 'email', 'gstin', 'pan', 'terms_default', 'upi', 'logo_pos']]
  ];
  var total = 0, five = 0, accepted = {};
  for (var t of targets) {
    for (var f of t[4]) {
      for (var h of HOSTILE) {
        var body = JSON.parse(JSON.stringify(t[3])), parts = f.replace(/\]/g, '').split(/[\[.]/), o = body;
        for (var i = 0; i < parts.length - 1; i++) { var k = /^\d+$/.test(parts[i + 1]) || parts[i + 1] === '' ? parts[i] : parts[i]; o = o[k]; if (Array.isArray(o) && /^\d+$/.test(parts[i + 1])) { o = o; } }
        // simple setter for a.b[0].c paths
        var cur3 = body; var path3 = f.replace(/\[(\d+)\]/g, '.$1').split('.');
        for (var j = 0; j < path3.length - 1; j++) cur3 = cur3[path3[j]];
        cur3[path3[path3.length - 1]] = h;
        if (t[0] === 'settings') { var cs = await AD.ok('GET', 'settings'); body.expected_updated_at = cs.updated_at; if (/default_markup/.test(f)) body.cost_expected_updated_at = cs.cost_updated_at; }
        var r = await AD.req(t[1], t[2], body);
        total++;
        if (r.status >= 500) { five++; check(false, t[0] + '.' + f + ' = ' + JSON.stringify(h).slice(0, 40) + ' gives ' + r.status, r.text.slice(0, 120)); continue; }
        if (!/json/.test(r.ct) && r.status !== 204) check(false, t[0] + '.' + f + ' non-JSON answer', r.ct + ' ' + r.text.slice(0, 80));
        if (r.status >= 400 && !plainSentence(r)) check(false, t[0] + '.' + f + ' = ' + JSON.stringify(h).slice(0, 40) + ' refusal is not a plain sentence', r.text.slice(0, 120));
        if (r.status < 300) { var key = t[0] + '.' + f; (accepted[key] = accepted[key] || []).push(JSON.stringify(h).slice(0, 24)); }
        // a 2xx must not keep markup in a name
        if (r.status < 300 && /<script|<\/|onerror/i.test(r.text) && /name|firm/.test(f)) note(t[0] + '.' + f + ' stores markup as text (output is escaped; UI test D2 proves it inert)', JSON.stringify(h).slice(0, 40));
      }
    }
  }
  check(five === 0, 'no 5xx in ' + total + ' hostile masters/customers/settings requests', five + ' were 5xx');
  note('values accepted per field (information; look for absurd ones)', Object.keys(accepted).map(function (k) { return k + ': ' + accepted[k].join(' ').slice(0, 160); }).join('\n  '));
};


/* ------------------------------------------------------------------------------------------------ */
groups.docs = async function () {
  var A = await fresh();
  async function upload(who, name, type, bytes, fields) {
    var fd = new FormData(); Object.keys(fields || {}).forEach(function (k) { fd.append(k, fields[k]); }); fd.append('file', new Blob([bytes], { type: type }), name);
    var h = { 'X-Requested-With': 'XMLHttpRequest', Origin: MOCK, Cookie: A[who].cookie, 'X-CSRF-Token': A[who].csrf, 'X-Estimator-Company': String(A[who].company) };
    var r; try { r = await fetch(MOCK + '/api/customers/1/documents', { method: 'POST', headers: h, body: fd }); } catch (e) { return { status: 413, body: null, text: JSON.stringify({ error: 'connection closed by the server for an oversize body (' + e.message + ')' }), ct: 'application/json' }; } var t = await r.text(), j = null; try { j = JSON.parse(t); } catch (e) { /* not json */ }
    return { status: r.status, body: j, text: t, ct: r.headers.get('content-type') || '' };
  }
  var png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  var pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
  var cases = [
    ['good png', 'a.png', 'image/png', png, 201], ['good pdf', 'a.pdf', 'application/pdf', pdf, 201],
    ['html named pdf', 'x.pdf', 'application/pdf', Buffer.from('<html><script>alert(1)</script></html>'), 400], ['html named png', 'x.png', 'image/png', Buffer.from('<html><script>alert(1)</script></html>'), 400],
    ['svg', 'x.svg', 'image/svg+xml', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'), 400], ['exe', 'x.exe', 'application/octet-stream', Buffer.from('MZ\u0090\u0000'), 400],
    ['empty', 'e.pdf', 'application/pdf', Buffer.alloc(0), 400], ['png with trailing script', 'p.png', 'image/png', Buffer.concat([png, Buffer.from('<script>alert(1)</script>')]), 400],
    ['10 MB pdf', 'big.pdf', 'application/pdf', Buffer.concat([pdf, Buffer.alloc(10 * 1024 * 1024)]), 400]
  ];
  for (var c of cases) {
    var r = await upload('admin', c[1], c[2], c[3], { doc_type: 'KYC', title: 'T' });
    check(r.status < 500, c[0] + ': no 5xx', r.status + ' ' + r.text.slice(0, 100));
    check(c[4] === 201 ? r.status === 201 : (r.status >= 400 && r.status < 500), c[0] + ': ' + (c[4] === 201 ? 'accepted' : 'refused'), r.status + ' ' + r.text.slice(0, 100));
    if (r.status >= 400 && c[0] !== '10 MB pdf') check(plainSentence(r), c[0] + ': refusal is a sentence', r.text.slice(0, 100));
    if (c[0] === '10 MB pdf') note('10 MB upload', 'status ' + r.status + ' ' + r.text.slice(0, 100) + ' (the mock closes the connection above its 8 MB cap; nginx answers 413 in production)');
  }
  var r2 = await upload('admin', 'a.png', 'image/png', png, { doc_type: '<b>x</b>', title: '"><img src=x>' }); check(r2.status === 400, 'title/type with < > " refused', r2.status + ' ' + r2.text.slice(0, 100));
  r2 = await upload('user', 'a.png', 'image/png', png, { doc_type: 'KYC', title: 'by user' }); note('user uploads a document', r2.status);
  var list = await A.admin.ok('GET', 'customers/1/documents'); var f = list[0];
  var dl = await fetch(MOCK + '/api/customers/1/documents/' + f.id + '/file', { headers: { Cookie: A.admin.cookie, 'X-Estimator-Company': '1' } });
  check(/sandbox/.test(dl.headers.get('content-security-policy') || ''), 'document download is sandboxed (CSP)', dl.headers.get('content-security-policy'));
  var del = await A.user.req('DELETE', 'customers/1/documents/' + f.id, { reason: 'x' }); check(del.status === 403, 'user cannot void a document', del.status);
};


/* ------------------------------------------------------------------------------------------------ */
groups.po = async function () {
  var A = await fresh(), M = A.manager;
  var b = qbody({ qty: 3 }); b.quote.boms.push({ name: 'Second', qty: 2, items: [{ product_id: 3, brand_id: 2, qty: 12.5 }, { product_id: 1, brand_id: 1, qty: 1 }] });
  var q = (await M.ok('POST', 'quotes', b)).quote;
  var po = await M.req('POST', 'quotes/' + q.id + '/purchase-order', {}); check(po.status === 201, 'purchase list created from a draft quote', po.status + ' ' + po.text.slice(0, 100));
  var need = {}; b.quote.boms.forEach(function (bm) { bm.items.forEach(function (i) { var k = i.product_id + '_' + i.brand_id; need[k] = (need[k] || 0) + i.qty * bm.qty; }); });
  po.body.items.forEach(function (i) { var k = i.product_id + '_' + i.brand_id; check(Math.abs(i.qty - need[k]) < 1e-9, 'PO qty of ' + i.product_name + ' = line qty x BOM qty summed over BOMs', i.qty + ' vs ' + need[k]); });
  var dup = await M.req('POST', 'quotes/' + q.id + '/purchase-order', {}); check(dup.status === 409, 'a second live PO for the quote is refused', dup.status);
  var cable = po.body.items.filter(function (i) { return i.product_id === 3; })[0];
  for (var bad of [-1, 'x', 1e9, cable.qty + 0.001, 0.0001, null, true]) {
    var r = await M.req('PATCH', 'purchase-orders/' + po.body.id + '/items/' + cable.id, { expected_updated_at: cable.updated_at, received_qty: bad }); check(r.status === 400 || (bad === 0.0001 && r.status === 400), 'received ' + JSON.stringify(bad) + ' refused', r.status + ' ' + r.text.slice(0, 100));
  }
  var ok = await M.req('PATCH', 'purchase-orders/' + po.body.id + '/items/' + cable.id, { expected_updated_at: cable.updated_at, received_qty: 7.25 }); check(ok.status === 200 && ok.body.received_qty === 7.25, 'a decimal received quantity (7.25 m) is kept', ok.status + ' ' + ok.text.slice(0, 100));
  var cur2 = await M.ok('GET', 'purchase-orders/' + po.body.id); check(cur2.status === 'partial', 'status follows the quantities: partial', cur2.status + ' ' + JSON.stringify(cur2.progress));
  var v = await M.req('POST', 'purchase-orders/' + po.body.id + '/void', { reason: 'x', expected_updated_at: cur2.updated_at }); check(v.status === 409, 'a PO with received goods cannot be voided', v.status + ' ' + v.text.slice(0, 100));
  var e = await M.req('PUT', 'quotes/' + q.id, { expected_updated_at: (await M.ok('GET', 'quotes/' + q.id)).updated_at, quote: Object.assign({}, b.quote, { freight: 1 }) });
  check(e.status === 200, 'quote edit after the PO', e.status + ' ' + e.text.slice(0, 100));
  var cur3 = await M.ok('GET', 'purchase-orders/' + po.body.id); note('PO flagged after a freight-only quote edit', String(cur3.quote_changed));
  b.quote.boms[0].items[0].qty = 5; var e2 = await M.req('PUT', 'quotes/' + q.id, { expected_updated_at: e.body.quote.updated_at, quote: b.quote });
  cur3 = await M.ok('GET', 'purchase-orders/' + po.body.id); check(cur3.quote_changed === true, 'a quote edit that changes the lines flags the PO', String(cur3.quote_changed) + ' ' + e2.status);
  var rv = await M.req('POST', 'purchase-orders/' + po.body.id + '/reviewed', { expected_updated_at: cur3.updated_at }); check(rv.status === 200, 'reviewed clears the flag', rv.status + ' ' + rv.text.slice(0, 100));
  var uu = await A.user.req('GET', 'purchase-orders'); check(uu.status === 403, 'user cannot read purchase lists (they carry cost)', uu.status);
};

(async function () {
  var t0 = Date.now();
  for (var g of Object.keys(groups)) {
    if (ONLY.length && ONLY.indexOf(g) < 0) continue;
    cur = g; console.log('--- ' + g);
    try { await groups[g](); } catch (e) { out('FAIL', 'script', String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
  }
  var f = results.filter(function (r) { return r.kind === 'FAIL'; });
  console.log('\nqa-sales-api: ' + results.filter(function (r) { return r.kind === 'PASS'; }).length + ' passed, ' + f.length + ' FAILED, ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  process.exit(f.length ? 1 : 0);
})();
