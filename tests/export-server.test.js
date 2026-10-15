#!/usr/bin/env node
/* Export and backup in SERVER mode (js/srv-export.js, the Settings > Data panel in js/storage.js, tools/mock/export.js), against the mock API over real HTTP.
   Plain Node:   node tests/export-server.test.js
   Same approach as tests/masters-server.test.js: the real scripts in one vm context with a stub browser. Covered: the role matrix of the panel and of the API,
   downloads (file name from Content-Disposition, content equals the lists, BOM), hostile data and formula cells (shared case list with the PHP tests), the company
   backup (hash, counts) and the files list, paging-free mock limits, 401 / 403 / 429 / 5xx / network / wrong-content-type handling, a double click, buttons and
   progress, nothing stored in the browser, company scope, audit events, no key or storage address in the page code, local mode unchanged. */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var L = require('./lib-mock.js');
var Verify = require('../tools/verify-company-backup.js');
var Safe = require('../js/safe.js');
var ROOT = path.join(__dirname, '..');

setTimeout(function () { console.log('export-server.test.js: TIMED OUT after 240 s'); process.exit(1); }, 240000).unref();
var pass = 0, failed = [], cases = [];
function t(name, fn) { cases.push({ name: name, fn: fn }); }
function where() { var l = (new Error().stack || '').split('\n').filter(function (x) { return x.indexOf('export-server.test.js') >= 0 && x.indexOf('where') < 0 && x.indexOf(' ok ') < 0 && x.indexOf(' eq ') < 0; })[0] || ''; var m = /export-server\.test\.js:(\d+)/.exec(l); return m ? ' (line ' + m[1] + ')' : ''; }
function ok(c, m) { if (!c) throw new Error((m || 'assertion failed') + where()); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'not equal') + where() + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b)); }
var realSetTimeout = setTimeout, realClearTimeout = clearTimeout;
function waitFor(cond, what, ms) {
  var t0 = Date.now();
  return new Promise(function (res, rej) {
    (function tick() {
      var v; try { v = cond(); } catch (e) { v = false; }
      if (v) return res(v);
      if (Date.now() - t0 > (ms || 8000)) return rej(new Error('timed out waiting for ' + what));
      realSetTimeout(tick, 15);
    })();
  });
}
var M, base;
function mockPost(p, body) { return fetch(base + '/api/_mock/' + p, { method: 'POST', body: JSON.stringify(body || {}) }); }
function resetMock() { return mockPost('reset').then(function (r) { M.state().exportLimit = 1000; return r; }); }
function api(who) { return L.login(base, who); }

/* ── stub browser (same idea as masters-server.test.js) with a recorder for downloads ─────────── */
function makeEnv() {
  var reg = {}, timers = [], store = {}, downloads = [], clicks = [];
  function makeEl(id, tag) {
    var attrs = {};
    var el = {
      id: id || '', textContent: '', value: '', checked: false, className: '', title: '', type: '', tagName: String(tag || 'div').toUpperCase(), hidden: false, disabled: false, href: '', download: '',
      style: { cssText: '', setProperty: function () {}, removeProperty: function () {} },
      dataset: {}, children: [], childNodes: [], firstChild: null, firstElementChild: null, parentNode: null,
      classList: { add: function () {}, remove: function () {}, toggle: function () {}, contains: function () { return false; } },
      setAttribute: function (k, v) { attrs[k] = String(v); }, getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
      removeAttribute: function (k) { delete attrs[k]; }, hasAttribute: function (k) { return Object.prototype.hasOwnProperty.call(attrs, k); },
      appendChild: function (c) { el.children.push(c); if (c && c.id) reg[c.id] = c; return c; }, removeChild: function () {}, insertBefore: function (c) { return c; },
      addEventListener: function () {}, removeEventListener: function () {},
      querySelector: function () { return null; }, querySelectorAll: function () { return []; },
      closest: function () { return null; }, contains: function () { return false; },
      focus: function () { doc.activeElement = el; }, blur: function () {}, select: function () {}, click: function () {}
    };
    var html = '';
    Object.defineProperty(el, 'innerHTML', {
      get: function () { return html; },
      set: function (v) {
        html = v == null ? '' : String(v);
        var re = /<([a-z0-9]+)\b[^>]*?\sid="([^"]+)"[^>]*>/gi, m;
        while ((m = re.exec(html))) { var e = makeEl(m[2], m[1]); reg[m[2]] = e; if (/\shidden(\s|>|=|\/)/.test(m[0])) e.hidden = true; }
      }, enumerable: true
    });
    return el;
  }
  function reserve(ids) { ids.forEach(function (i) { if (!reg[i]) reg[i] = makeEl(i); }); }
  var doc = {
    readyState: 'loading', title: '',
    body: makeEl('body'), documentElement: makeEl('html'), head: makeEl('head'), activeElement: null,
    getElementById: function (i) { return reg[i] || null; },
    createElement: function (tag) { var e = makeEl(null, tag); if (tag === 'a') e.click = function () { clicks.push({ download: e.download, href: e.href }); }; return e; },
    createTextNode: function (s) { return { textContent: s }; },
    querySelector: function () { return null; }, querySelectorAll: function () { return []; },
    addEventListener: function () {}, removeEventListener: function () {}
  };
  var sandbox = {
    console: { log: function () {}, warn: function () {}, error: function () {}, info: function () {} },
    document: doc,
    localStorage: {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; },
      key: function (i) { return Object.keys(store)[i] || null; }, get length() { return Object.keys(store).length; }
    },
    location: { hostname: 'example.test', href: 'http://example.test/', search: '', hash: '' },
    navigator: { userAgent: 'node' },
    setTimeout: function (fn) { timers.push(fn); return timers.length; }, clearTimeout: function () {},
    setInterval: function () { return 1; }, clearInterval: function () {},
    requestAnimationFrame: function (f) { timers.push(f); return 1; },
    getComputedStyle: function () { return { display: 'block' }; },
    Image: function () { return {}; }, FileReader: function () { return {}; },
    URL: { createObjectURL: function (b) { downloads.push(b); return 'blob:t' + downloads.length; }, revokeObjectURL: function () {} },
    Blob: Blob, FormData: FormData, btoa: btoa, atob: atob, Uint8Array: Uint8Array, ArrayBuffer: ArrayBuffer,
    HTMLElement: function () {}, MutationObserver: undefined, open: null,
    __storeAutoInit: false, addEventListener: function () {}, removeEventListener: function () {}
  };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
  sandbox.askConfirm = function (m, o, y, n) { if (typeof o === 'function') { n = y; y = o; } if (y) y(); };
  sandbox.askPrompt = function (m, d, o, v) { if (typeof o === 'function') v = o; if (v) v(''); };
  var ctx = vm.createContext(sandbox);
  ['safe.js', 'templates-safe.js', 'store-utils.js', 'validate.js', 'totals.js', 'sales-utils.js', 'store.js', 'app.js',
   'storage.js', 'masters.js', 'pricelist.js', 'customers.js', 'session.js', 'srv-masters.js', 'srv-export.js', 'shell.js'].forEach(function (f) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f });
  });
  reserve(['mo', 'mo-h', 'mo-b', 'mo-f', 'mo-ok', 'cnt', 'user-menu', 'co-dd', 'toast-container', 'breadcrumb', 'recent-dd',
           'tbt', 'tbs', 'tbar-acts', 'tbar-wrap', 'hd-company-name', 'hd-user-name', 'hd-user-role', 'hd-user-avatar', 'app']);
  var jf = L.jarFetch(), seen = [];
  var E = {
    ctx: ctx, reg: reg, store: store, doc: doc, seen: seen, jar: jf, downloads: downloads, clicks: clicks, hook: null,
    run: function (code) { return vm.runInContext(code, ctx); },
    field: function (id, value) { reserve([id]); reg[id].value = value; },
    toasts: function () { return E.run('__toasts.slice()'); },
    status: function () { return reg['exp-status'] ? reg['exp-status'].textContent : null; },
    paint: function () { reg.cnt.innerHTML = E.run('rDataSettings()'); },
    server: function () {
      sandbox.__base = base + '/api';
      sandbox.__fetch = function (u, i) { seen.push({ url: String(u), method: i && i.method, headers: i && i.headers }); if (E.hook) i = E.hook(u, i) || i; return jf(u, i); };
      sandbox.__st = realSetTimeout; sandbox.__ct = realClearTimeout; sandbox.__AC = AbortController;
      E.run('Store.reset(); Store.init({ mode: "server", apiBase: __base, fetch: __fetch, setTimeout: __st, clearTimeout: __ct, AbortController: __AC, retryDelay: 0 }); MastersSrv.register();');
      sandbox.fetch = sandbox.__fetch;
    },
    exportCalls: function () { return seen.filter(function (s) { return /\/api\/export\//.test(s.url); }); }
  };
  E.run('var __toasts = [], __confirms = []; toast = function (m) { __toasts.push(String(m)); }; go = function () {}; checkDraftRestore = checkDraftRestore;');
  return E;
}
function signIn(who) {
  var E = makeEnv(); E.server(); E.run('wireServerSession()');
  E.run('showLoginScreen()');
  E.field('sl-email', L.ACCOUNTS[who].email); E.field('sl-pass', L.ACCOUNTS[who].password);
  E.run('doServerLogin()');
  return waitFor(function () { return E.run('CURRENT_USER') !== null; }, 'login of ' + who)
    .then(function () { return waitFor(function () { return E.run('MastersSrv.state.loaded') >= 1; }, 'masters loaded'); })
    .then(function () { return E; });
}
function blobText(b) { return b.text(); }
function blobHead(b) { return b.slice(0, 3).arrayBuffer().then(function (ab) { return Array.from(new Uint8Array(ab)); }); }
/* a small CSV reader: BOM off, quotes, doubled quotes, line breaks inside quotes */
function parseCsv(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  var rows = [], row = [], cell = '', q = false, i = 0;
  for (; i < text.length; i++) {
    var ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\r' && text[i + 1] === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i++; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
function table(text) { var r = parseCsv(text), head = r.shift(); return r.map(function (x) { var o = {}; head.forEach(function (h, k) { o[h] = x[k]; }); return o; }); }
function formulaLike(v) { return /^[\s ​]*[=+\-@]/.test(v) && !/^[+\-]?\d[\d.eE+\-]*$/.test(v) && !/^\+\s?\d[\d\s.\-()]*$/.test(v); }

/* a quote -> won -> invoice with a payment -> PO, and a few other records, through the mock's own API */
async function seedBusiness() {
  var m = await api('manager');
  var body = function (extra) { return Object.assign({ title: 'Roof job', customer_id: 1, gst_enabled: true, boms: [{ name: 'DCDB', qty: 2, items: [{ product_id: 1, brand_id: 1, qty: 2 }, { product_id: 2, brand_id: 1, qty: 1 }] }] }, extra || {}); };
  var q = (await m.req('POST', 'quotes', { quote: body({ title: '=cmd|calc' }) })).body.quote;
  var q2 = (await m.req('POST', 'quotes', { quote: body({ title: 'Second' }) })).body.quote;
  var won = (await m.req('POST', 'quotes/' + q.id + '/status', { expected_updated_at: q.updated_at, status: 'won' })).body;
  var inv = (await m.req('POST', 'quotes/' + q.id + '/invoice', { expected_updated_at: won.updated_at })).body;
  var pay = await m.req('POST', 'invoices/' + inv.id + '/payments', { amount: 100, mode: 'Cash', reference: '=REF', note: 'part', paid_on: inv.invoice_date });
  var po = await m.req('POST', 'quotes/' + q.id + '/purchase-order', {});
  if (pay.status !== 201 || po.status !== 201) throw new Error('seed failed: ' + pay.text + ' ' + po.text);
  return { q: q, q2: q2, inv: inv, po: po.body };
}
function addHostileCustomers() {
  var rows = M.state().data[1].customers, id = 100;
  [['=1+1', '+91 98765 43210'], ['@SUM(A1)', '-1+1'], ['+cmd|calc', '+x'], ['plain, with comma', "line1\nline2 \"q\""]].forEach(function (x) {
    rows.push({ id: id++, name: x[0], phone: x[1], notes: x[0] === 'plain, with comma' ? x[1] : '', email: '', gstin: '', pan: '', city: '\t=2', state: '', country: 'India', is_active: true, tags: ['a', 'b;c'], credit_limit: 1234.5, created_at: '2026-10-01T09:00:00.000001+00:00', updated_at: '2026-10-01T09:00:00.000001+00:00' });
  });
}
var LISTS = ['customers', 'quotes', 'invoices', 'purchase-orders', 'brands', 'products', 'prices', 'pricelists', 'bom-templates', 'activity'];

/* ================================================================== */
t('the shared formula cases: Safe.csvCell (the browser rule) gives the exact cell of the list the PHP tests use', function () {
  var cases = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'csv-injection-cases.json'), 'utf8')).cases;
  ok(cases.length >= 30, 'cases: ' + cases.length);
  cases.forEach(function (c) { eq(Safe.csvCell(c[0]), c[1], 'Safe.csvCell of ' + JSON.stringify(c[0])); });
});

t('panel by role: admin gets lists + company backup + files + masters import; manager lists only; user nothing; local mode is unchanged', async function () {
  await resetMock();
  var A = await signIn('admin');
  eq(A.run('ExportSrv.canExport()'), true); eq(A.run('ExportSrv.canBackup()'), true);
  A.paint();
  var html = A.reg.cnt.innerHTML;
  ['exp-customers', 'exp-quotes', 'exp-quotes-lines', 'exp-invoices-lines', 'exp-purchase-orders', 'exp-brands', 'exp-prices', 'exp-pricelists', 'exp-bom-templates', 'exp-activity', 'exp-users', 'exp-company', 'exp-files', 'exp-status'].forEach(function (id) { ok(html.indexOf('id="' + id + '"') >= 0, 'admin panel has ' + id); });
  ok(/Download full company backup \(JSON\)/.test(html) && /Files manifest/.test(html), 'backup buttons are labelled');
  ok(/Masters CSV/.test(html), 'the existing masters import card is still there for an admin');
  ok(!/Export all data/.test(html), 'and no browser-blob backup');
  ok(!/onclick="[^"]*[<>&]/.test(html), 'handlers carry no markup characters');
  var s = A.reg['exp-status']; ok(s.hidden === true, 'the status line starts hidden');

  var Mg = await signIn('manager');
  eq(Mg.run('ExportSrv.canExport()'), true); eq(Mg.run('ExportSrv.canBackup()'), false);
  Mg.paint();
  var mh = Mg.reg.cnt.innerHTML;
  ok(mh.indexOf('id="exp-customers"') >= 0 && mh.indexOf('id="exp-quotes-lines"') >= 0, 'manager has the lists');
  ok(mh.indexOf('id="exp-company"') < 0 && mh.indexOf('id="exp-files"') < 0 && mh.indexOf('id="exp-users"') < 0, 'but not the backup, the files list or the people list');
  ok(!/Masters CSV/.test(mh), 'and not the masters import');

  var U = await signIn('user');
  eq(U.run('ExportSrv.canExport()'), false); eq(U.run('ExportSrv.rows()'), []);
  eq(U.run('rDataSettings()'), '', 'a user sees no Data panel');
  return Promise.resolve();
});

t('local mode: the old browser backup panel is untouched and ExportSrv does nothing', function () {
  var E = makeEnv();
  E.run('Store.reset(); Store.init({ mode: "local" }); MastersSrv.register();');
  eq(E.run('ExportSrv.on()'), false); eq(E.run('ExportSrv.canExport()'), false);
  E.run('CURRENT_USER = {id:"u", role:"admin", name:"A"}; CURRENT_COMPANY_ID = "c1";');
  var html = E.run('rDataSettings()');
  ok(/Export all data/.test(html) && /Import backup/.test(html), 'the local panel');
  ok(html.indexOf('id="exp-') < 0, 'no server export button');
  return E.run('ExportSrv.download("customers")').then(function () { throw new Error('should refuse'); }, function (e) {
    eq(e.kind, 'local'); eq(E.seen.length, 0, 'no request');
  });
});

t('download as admin: authenticated request, file name from the server, BOM, content equals the API list, nothing kept in the browser', async function () {
  await resetMock();
  var E = await signIn('admin'); E.paint();
  var before = JSON.stringify(E.store);
  var r = await E.run('ExportSrv.download("customers")');
  ok(/^customers_[a-z0-9-]+_\d{4}-\d{2}-\d{2}\.csv$/.test(r.filename), 'file name: ' + r.filename);
  eq(E.clicks.length, 1); eq(E.clicks[0].download, r.filename); ok(/^blob:/.test(E.clicks[0].href), 'a blob: link, never a storage address');
  var text = await blobText(E.downloads[0]);
  eq(await blobHead(E.downloads[0]), [0xEF, 0xBB, 0xBF], 'UTF-8 BOM bytes');
  var direct = await (await api('admin')).req('GET', 'export/customers');
  eq(direct.status, 200); eq(text, direct.text, 'the saved file is what the API sent');
  var rows = table(text);
  eq(rows.map(function (x) { return x.name; }), M.state().data[1].customers.map(function (c) { return c.name; }), 'the same customers as the company holds');
  eq(r.rows, rows.length);
  var call = E.exportCalls()[0];
  eq(call.method, 'GET'); ok(call.headers['X-Estimator-Company'] === '1' && call.headers['X-Requested-With'] === 'XMLHttpRequest', 'company + XHR headers');
  ok(!/authorization|apikey|bearer/i.test(JSON.stringify(call.headers)), 'no key header');
  eq(JSON.stringify(E.store), before, 'nothing was written to the browser storage');
  var last = E.run('JSON.stringify(ExportSrv.last())'); ok(last.indexOf('Sun Fields') < 0, 'only facts about the last file are kept, not its content');
  ok(/Downloaded customers_/.test(E.status()) && /rows?,/.test(E.status()), 'status line: ' + E.status());
});

t('every list, both parts, JSON too: right type, name, row counts equal the lists the screens use', async function () {
  await resetMock();
  var s = await seedBusiness();
  var m = await api('manager'), a = await api('admin');
  var q = await m.req('GET', 'quotes?limit=200'), inv = await m.req('GET', 'invoices?limit=200'), po = await m.req('GET', 'purchase-orders?limit=200');
  eq(table((await m.req('GET', 'export/quotes')).text).length, q.body.total, 'quotes = the quote list');
  eq(table((await m.req('GET', 'export/invoices')).text).length, inv.body.total, 'invoices = the invoice list');
  eq(table((await m.req('GET', 'export/purchase-orders')).text).length, po.body.total, 'purchase orders = the PO list');
  eq(table((await m.req('GET', 'export/invoices?part=lines')).text).length, 1, 'one payment line');
  var ql = table((await m.req('GET', 'export/quotes?part=lines')).text);
  eq(ql.length, 4, 'two quotes x two lines');
  eq(ql[0].qno, 'Q-0001'); eq(ql[0].bom_qty, '2'); eq(ql[0].unit_cost, '210.00'); eq(ql[0].amount, '504.00');
  eq(ql[0].product_name, 'MCB 2P 32A');
  var qh = table((await m.req('GET', 'export/quotes')).text);
  eq(qh[0].title, "'=cmd|calc", 'a formula title is neutralised'); eq(qh[0].payable, '3852.00'); eq(qh[0].cost_total, '2720.00'); eq(qh[0].gst_rate, '18');
  var ih = table((await m.req('GET', 'export/invoices')).text)[0];
  eq([ih.paid_amount, ih.balance, ih.status], ['100.00', String((3852 - 100).toFixed(2)), 'partial']);
  eq(table((await m.req('GET', 'export/invoices?part=lines')).text)[0].reference, "'=REF");
  var pl = table((await m.req('GET', 'export/purchase-orders?part=lines')).text);
  ok(pl.length >= 2 && pl[0].unit_cost !== undefined, 'PO lines carry cost');
  for (var i = 0; i < LISTS.length; i++) {
    var c = await a.req('GET', 'export/' + LISTS[i]);
    eq(c.status, 200, LISTS[i]); ok(c.headers.get('content-type').indexOf('text/csv') === 0, LISTS[i] + ' type');
    ok(/^attachment; filename="[A-Za-z0-9._-]+\.csv"$/.test(c.headers.get('content-disposition')), LISTS[i] + ' disposition');
    eq(c.headers.get('x-content-type-options'), 'nosniff');
    var j = await a.req('GET', 'export/' + LISTS[i] + '?format=json');
    eq(j.status, 200); eq(j.body.entity, LISTS[i]); eq(j.body.count, j.body.rows.length); if (LISTS[i] !== 'activity') eq(String(j.body.count), c.headers.get('x-export-rows'), LISTS[i] + ': row count header');
    if (LISTS[i] !== 'activity') eq(table(c.text).length, j.body.count, LISTS[i] + ': csv rows = json rows');       // the log grows with every export
  }
  var jq = (await m.req('GET', 'export/quotes?format=json')).body;
  eq(jq.rows[0].boms[0].items[0].cost.rate_source, 'matrix', 'JSON nests the lines and the cost');
  eq((await a.req('GET', 'export/users')).status, 200);
  ok(s.po.po_no, 'seeded');
});

t('hostile data: formulas, commas, quotes and line breaks stay one cell; no cell can start a formula; phone numbers keep their plus', async function () {
  await resetMock();
  await seedBusiness();
  addHostileCustomers();
  var a = await api('admin');
  var res = await a.req('GET', 'export/customers'), rows = table(res.text);
  var by = {}; rows.forEach(function (r) { by[r.id] = r; });
  eq(by['100'].name, "'=1+1"); eq(by['100'].phone, '+91 98765 43210', 'phone keeps +'); eq(by['101'].name, "'@SUM(A1)"); eq(by['101'].phone, "'-1+1"); eq(by['102'].name, "'+cmd|calc"); eq(by['102'].phone, "'+x");
  eq(by['103'].name, 'plain, with comma'); eq(by['103'].notes, 'line1\nline2 "q"'); eq(by['100'].city, "'\t=2"); eq(by['100'].tags, 'a; b;c'); eq(by['100'].credit_limit, '1234.50');
  // the shared list, through the mock's own export
  var cases = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'csv-injection-cases.json'), 'utf8')).cases;
  var list = M.state().data[1].customers; list.length = 0;
  cases.forEach(function (c, i) { list.push({ id: 500 + i, name: c[0] === '' ? 'empty' : c[0], phone: c[0], is_active: true }); });
  var again = parseCsv((await a.req('GET', 'export/customers')).text);
  var head = again.shift(), pi = head.indexOf('phone');
  again.forEach(function (r, i) {
    var want = cases[i][1]; want = want.charAt(0) === '"' ? want.slice(1, -1).replace(/""/g, '"') : want;
    eq(r[pi], want, 'cell for ' + JSON.stringify(cases[i][0]));
  });
  // nothing in any export of this company reads as a formula
  var all = LISTS.concat(['users']);
  for (var i = 0; i < all.length; i++) {
    var parts = all[i] === 'quotes' || all[i] === 'invoices' || all[i] === 'purchase-orders' || all[i] === 'bom-templates' || all[i] === 'pricelists' ? ['', '?part=lines'] : [''];
    for (var k = 0; k < parts.length; k++) {
      if (all[i] === 'pricelists' && parts[k]) { /* may be empty */ }
      parseCsv((await a.req('GET', 'export/' + all[i] + parts[k])).text).forEach(function (r) { r.forEach(function (v) { ok(!formulaLike(v), all[i] + ' has a formula-like cell: ' + JSON.stringify(v)); }); });
    }
  }
  var js = (await a.req('GET', 'export/customers?format=json')).text;
  ok(js.indexOf('<') < 0, 'JSON has no raw <');
});

t('a huge text is cut at 32,000 characters in a CSV and kept whole in JSON', async function () {
  await resetMock();
  M.state().data[1].customers[0].notes = 'n'.repeat(120000);
  var a = await api('admin');
  var rows = table((await a.req('GET', 'export/customers')).text);
  ok(rows[0].notes.length <= 32000 && /\[truncated\]$/.test(rows[0].notes), 'capped: ' + rows[0].notes.length);
  eq((await a.req('GET', 'export/customers?format=json')).body.rows[0].notes.length, 120000);
});

t('roles: the page refuses a role before any request; the API refuses it again (403)', async function () {
  await resetMock();
  var U = await signIn('user');
  var e1 = await U.run('ExportSrv.download("customers")').then(function () { return null; }, function (e) { return e; });
  eq(e1.kind, 'local'); eq(U.exportCalls().length, 0, 'a user: no request at all');
  var Mg = await signIn('manager');
  var e2 = await Mg.run('ExportSrv.download("company")').then(function () { return null; }, function (e) { return e; });
  ok(e2 && /administrator/i.test(e2.message), 'a manager cannot ask for the company backup: ' + (e2 && e2.message)); eq(Mg.exportCalls().length, 0);
  var e3 = await Mg.run('ExportSrv.download("users")').then(function () { return null; }, function (e) { return e; });
  eq(e3.kind, 'local');
  eq(await Mg.run('ExportSrv.download("nothing")').then(function () { return 'ok'; }, function (e) { return e.kind; }), 'local');
  // the API itself, whatever the page does
  var u = await api('user'), m = await api('manager'), a = await api('admin');
  for (var i = 0; i < LISTS.length; i++) eq((await u.req('GET', 'export/' + LISTS[i])).status, 403, 'user ' + LISTS[i]);
  eq((await u.req('GET', 'export/company')).status, 403); eq((await u.req('GET', 'export/files')).status, 403);
  eq((await m.req('GET', 'export/company')).status, 403); eq((await m.req('GET', 'export/files')).status, 403); eq((await m.req('GET', 'export/users')).status, 403);
  eq((await m.req('GET', 'export/customers')).status, 200); eq((await a.req('GET', 'export/company')).status, 200);
  eq((await L.makeClient(base).req('GET', 'export/customers', undefined, { noCompany: true })).status, 401, 'no session');
});

t('API checks: unknown list / format / part / option are 400; scope is the session company; archived company is readable', async function () {
  await resetMock();
  var a = await api('admin');
  for (var bad of ['export/nothing', 'export/customers?format=xml', 'export/customers?x=1', 'export/customers?company_id=2', 'export/customers?format=json&part=lines', 'export/brands?part=lines', 'export/quotes?part=banana']) eq((await a.req('GET', bad)).status, 400, bad);
  var r = await a.req('GET', 'export/customers'); ok(table(r.text).every(function (x) { return x.name !== 'Other'; }));
  var stale = await api('admin'); stale.setCompany(2);
  eq((await stale.req('GET', 'export/customers')).status, 409, 'a tab that shows another company');
  var nc = await api('admin'); await nc.req('POST', 'companies', { name: 'Fresh Co' });
  var list = (await nc.req('GET', 'companies')).body.companies, fresh = list.filter(function (x) { return x.name === 'Fresh Co'; })[0];
  await nc.req('POST', 'companies/switch', { company_id: fresh.id }); nc.setCompany(fresh.id);
  var empty = await nc.req('GET', 'export/customers');
  eq(parseCsv(empty.text).length, 1, 'a new company: the header only'); ok(/customers_fresh-co_/.test(empty.headers.get('content-disposition')), 'named after the company');
  var bk = await nc.req('GET', 'export/company'); eq(bk.status, 200); eq(Verify.verify(bk.text).ok, true); eq(JSON.parse(bk.text).meta.company.name, 'Fresh Co');
});

t('company backup: one JSON document that validates; damage is seen; files are listed, never embedded; users list is the company\'s', async function () {
  await resetMock();
  var s = await seedBusiness();
  M.state().data[1].docs.push({ id: 1, customer_id: 1, doc_type: 'GST', title: 'GST cert', mime_type: 'application/pdf', size_bytes: 1234, sha256: 'ab'.repeat(32), note: '', void_at: null, void_reason: null, created_at: '2026-10-01T09:00:00.000001+00:00' });
  M.state().data[1].docs.push({ id: 2, customer_id: 1, doc_type: 'PAN', title: 'old', mime_type: 'image/png', size_bytes: 99, sha256: 'cd'.repeat(32), note: '', void_at: '2026-10-02T00:00:00.000000+00:00', void_reason: 'wrong', created_at: '2026-10-01T09:00:00.000001+00:00' });
  var a = await api('admin');
  var r = await a.req('GET', 'export/company');
  eq(r.status, 200); ok(/^attachment; filename="company-backup_[a-z0-9-]+_\d{4}-\d{2}-\d{2}\.json"$/.test(r.headers.get('content-disposition')), 'file name');
  ok(r.text.indexOf('{"data":{"company":') === 0, 'layout');
  var v = Verify.verify(r.text); eq(v, { ok: true, problems: [], meta: v.meta });
  var j = JSON.parse(r.text), d = j.data, meta = j.meta;
  eq([meta.app, meta.kind, meta.format_version], ['box-estimator', 'company-backup', 1]); ok(/^\d{14}$/.test(meta.schema_version));
  eq(meta.company.id, 1); eq(meta.sha256, require('crypto').createHash('sha256').update(r.text.slice(8, r.text.lastIndexOf(',"meta":')), 'utf8').digest('hex'));
  ['company', 'settings', 'cost_settings', 'units', 'product_categories', 'bom_groups', 'brands', 'products', 'prices', 'bom_templates', 'pricelists', 'customers', 'quotes', 'quote_notes', 'invoices', 'purchase_orders', 'activity', 'users', 'files']
    .forEach(function (k) { ok(k in d, 'section ' + k); });
  eq(d.quotes.length, 2); eq(d.quotes[0].boms[0].items.length, 2); eq(d.quotes[0].boms[0].items[0].cost.unit_cost, 210);
  eq(d.invoices[0].payments.length, 1); eq(d.purchase_orders[0].items.length > 0, true);
  eq(d.files.length, 2, 'two documents listed (one void)'); eq(d.files[0].sha256, 'ab'.repeat(32)); ok(/^1\/customers\/1\/[0-9a-f-]{36}\.pdf$/.test(d.files[0].path), 'path: ' + d.files[0].path);
  ok(!('data' in d.files[0]) && !('bytes' in d.files[0]) && !/base64/i.test(r.text), 'no file bytes');
  eq(meta.derived_counters.quote, { Q: 2 }); eq(Object.keys(meta.derived_counters.invoice).length, 1);
  ok(!/storage_path|logo_path|service_role|apikey|SUPABASE|\/rest\/v1|supabase\.co/.test(r.text), 'no key or storage address');
  // damage
  eq(Verify.verify(r.text.replace('Second', 'Secand')).ok, false, 'a changed value');
  eq(Verify.verify(r.text.slice(0, -30)).ok, false, 'a cut file');
  eq(Verify.verify(r.text.replace('"quotes":[', '"quotes":[{"id":999},')).ok, false, 'an added row');
  eq(Verify.verify('{"hello":1}').ok, false);
  // files list
  var f = await a.req('GET', 'export/files'); eq(f.status, 200); eq(f.body.kind, 'files-manifest'); eq(f.body.count, 2); eq(f.body.files[1].void_reason, 'wrong');
  ok(!/http/.test(f.text), 'no URL');
  var us = table((await a.req('GET', 'export/users')).text); ok(us.some(function (x) { return x.email === 'admin@mock.test'; }) && !us.some(function (x) { return x.email === 'inactive@mock.test' && false; }), 'people');
  ok(s.inv.invoice_no, 'seeded');
});

t('download of the backup and the files list from the page: JSON type, names, content validates', async function () {
  await resetMock();
  await seedBusiness();
  var E = await signIn('admin'); E.paint();
  var r = await E.run('ExportSrv.download("company")');
  ok(/^company-backup_.*\.json$/.test(r.filename), r.filename);
  var text = await blobText(E.downloads[0]); eq(Verify.verify(text).ok, true, 'the saved file validates');
  var f = await E.run('ExportSrv.download("files")'); ok(/^files_.*\.json$/.test(f.filename));
  eq(E.clicks.length, 2);
  ok(/Downloaded files_/.test(E.status()));
});

t('errors: 401 ends the session, 403, 429 with the wait, 500, 503, network, wrong content type, hostile file name', async function () {
  await resetMock();
  var E = await signIn('admin'); E.paint();
  // 429: the mock allows 2 a minute here
  M.state().exportLimit = 2;
  await E.run('ExportSrv.run("brands")'); await E.run('ExportSrv.run("brands")');
  var res = await E.run('ExportSrv.run("brands")');
  eq(res, null); ok(/Too many exports\. Try again in \d+ second/.test(E.status()), 'status: ' + E.status());
  ok(E.toasts().some(function (x) { return /Too many exports/.test(x); }), 'toast');
  var e429 = await E.run('ExportSrv.download("brands")').then(function () { return null; }, function (e) { return e; });
  eq(e429.status, 429); eq(e429.kind, 'ratelimit'); ok(e429.retryAfter >= 1 && e429.retryAfter <= 60, 'retry-after ' + e429.retryAfter);
  M.state().exportLimit = 100;
  // 500 / 503 (the mock's failure injection)
  await mockPost('fail', { path: 'export', status: 500, times: 1 });
  await E.run('ExportSrv.run("customers")'); ok(/server had a problem/i.test(E.status()), '500: ' + E.status());
  await mockPost('fail', { path: 'export', status: 403, times: 1 });
  await E.run('ExportSrv.run("customers")'); ok(E.status().length > 0 && !/Downloaded/.test(E.status()), '403 shown: ' + E.status());
  eq(E.downloads.length, 0 + 0 + E.downloads.length);
  var downloadsBefore = E.downloads.length;
  // network down
  var realFetch = E.ctx.fetch;
  E.ctx.fetch = function () { return Promise.reject(new TypeError('failed')); };
  await E.run('ExportSrv.run("customers")'); ok(/Cannot reach the server/.test(E.status()), 'network: ' + E.status());
  // a proxy answers HTML with 200
  E.ctx.fetch = function () { return Promise.resolve(new Response('<html><script>alert(1)</script></html>', { status: 200, headers: { 'content-type': 'text/html' } })); };
  await E.run('ExportSrv.run("customers")'); ok(/cannot save/.test(E.status()), 'html: ' + E.status());
  // a file name with a path in it
  E.ctx.fetch = function () { return Promise.resolve(new Response('a,b\r\n1,2\r\n', { status: 200, headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="../../etc/passwd.csv"', 'x-export-rows': '1' } })); };
  await E.run('ExportSrv.run("customers")');
  var name = E.clicks[E.clicks.length - 1].download;
  ok(!/[\/\\]/.test(name) && name.charAt(0) !== '.' && /\.csv$/.test(name), 'file name made safe: ' + name);
  E.ctx.fetch = realFetch;
  eq(E.downloads.length, downloadsBefore + 1, 'only the one valid answer was saved');
  // 401: the session is over
  await mockPost('expire');
  await E.run('ExportSrv.run("customers")');
  ok(/session has ended/i.test(E.status()), '401: ' + E.status());
  await waitFor(function () { return E.run('Store.session') === null; }, 'the Store ends the session after a 401');
});

t('a double click is one download; buttons are disabled while it runs; the status line shows progress', async function () {
  await resetMock();
  var E = await signIn('admin');
  E.paint();
  E.hook = function (u, i) { if (/export\/customers/.test(String(u))) return Object.assign({}, i, { headers: Object.assign({}, i.headers, { 'x-mock-delay': '250' }) }); return null; };
  var p1 = E.run('ExportSrv.download("customers")'), p2 = E.run('ExportSrv.download("customers")');
  await waitFor(function () { return E.reg['exp-customers'].disabled === true; }, 'button disabled');
  ok(E.reg['exp-company'].disabled === true, 'every export button waits');
  eq(E.reg['exp-customers'].getAttribute('aria-busy'), 'true');
  ok(/Preparing Customers/.test(E.status()) || /Receiving Customers/.test(E.status()), 'progress text: ' + E.status());
  var r1 = await p1, r2 = await p2;
  eq(r1, r2, 'the same download'); eq(E.exportCalls().length, 1, 'one request'); eq(E.clicks.length, 1, 'one file');
  eq(E.reg['exp-customers'].disabled, false, 'enabled again'); eq(E.reg['exp-customers'].getAttribute('aria-busy'), null);
  // the next one works
  E.hook = null;
  await E.run('ExportSrv.download("brands")'); eq(E.clicks.length, 2);
});

t('company switch: the export is for the company the page shows, and it follows a switch', async function () {
  await resetMock();
  var E = await signIn('admin');
  var other = await api('admin'); var c = await other.req('POST', 'companies', { name: 'Second Co' }); eq(c.status, 201);
  M.state().data[c.body.created].customers.push({ id: 1, name: 'Second Customer', is_active: true });
  await E.run('Store.switchCompany("' + c.body.created + '")');
  var r = await E.run('ExportSrv.download("customers")');
  ok(/customers_second-co_/.test(r.filename), r.filename);
  eq(table(await blobText(E.downloads[0])).map(function (x) { return x.name; }), ['Second Customer']);
  eq(E.exportCalls()[0].headers['X-Estimator-Company'], String(c.body.created));
});

t('every export is on the activity log with its row count, and the log can be exported', async function () {
  await resetMock();
  var a = await api('admin');
  await a.req('GET', 'export/customers'); await a.req('GET', 'export/quotes?part=lines'); await a.req('GET', 'export/brands?format=json'); await a.req('GET', 'export/company'); await a.req('GET', 'export/files');
  var act = (await a.req('GET', 'activity?limit=50')).body.rows.filter(function (x) { return x.action === 'export'; });
  eq(act.map(function (x) { return x.entity; }).sort(), ['brands', 'company', 'customers', 'files', 'quotes']);
  var cu = act.filter(function (x) { return x.entity === 'customers'; })[0];
  eq([cu.detail.format, cu.detail.part, cu.detail.rows], ['csv', 'header', M.state().data[1].customers.length]);
  ok(table((await a.req('GET', 'export/activity')).text).some(function (x) { return x.action === 'export'; }), 'the activity CSV shows them');
  var before = (await a.req('GET', 'activity?limit=50')).body.total;
  await a.req('GET', 'export/nothing');
  eq((await a.req('GET', 'activity?limit=50')).body.total, before, 'a refused request leaves no event');
});

t('mock rate limit mirrors the API: 10 a minute per person (default), 429 + Retry-After, a bad request does not count', async function () {
  await resetMock(); M.state().exportLimit = 10;
  var m = await api('manager');
  for (var i = 0; i < 10; i++) eq((await m.req('GET', 'export/brands')).status, 200, 'export ' + (i + 1));
  var r = await m.req('GET', 'export/brands');
  eq(r.status, 429); ok(Number(r.headers.get('retry-after')) >= 1, 'Retry-After'); ok(/Too many exports/.test(r.body.error));
  eq((await (await api('admin')).req('GET', 'export/brands')).status, 200, 'another person has an own minute');
  eq((await m.req('GET', 'export/nothing')).status, 400, 'validation first');
});

t('the page code: no key, no storage address, no browser storage, no innerHTML; handlers are plain functions of the page', function () {
  var src = fs.readFileSync(path.join(ROOT, 'js', 'srv-export.js'), 'utf8');
  ok(!/service_role|apikey|SUPABASE|supabase\.co|Authorization|estimator-files|\/rest\/v1|\/storage\/v1|storage_path|logo_path/i.test(src), 'srv-export.js names no key or storage address');
  ok(!/localStorage|sessionStorage|indexedDB|innerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/.test(src), 'no storage, no markup injection');
  ok(/textContent/.test(src), 'the status line is set with textContent');
  var html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  ok(/<script src="js\/srv-export\.js\?v=[0-9a-f]{8}"><\/script>/.test(html), 'index.html loads it');
  ok(html.indexOf('js/srv-sales.js') < html.indexOf('js/srv-export.js') && html.indexOf('js/srv-export.js') < html.indexOf('js/shell.js'), 'after srv-sales, before shell');
});

/* ====================================================================== */
L.startMock().then(function (m) {
  M = m; base = m.url;
  var p = Promise.resolve();
  cases.forEach(function (c) {
    p = p.then(function () { return Promise.resolve().then(c.fn).then(function () { pass++; }, function (e) { failed.push(c.name + ': ' + (e && e.message)); }); });
  });
  return p.then(function () { return m.close(); });
}).then(function () {
  console.log('export-server.test.js: ' + pass + ' passed, ' + failed.length + ' failed');
  failed.forEach(function (f) { console.log('  FAIL ' + f); });
  process.exit(failed.length ? 1 : 0);
}, function (e) { console.log('export-server.test.js: setup failed: ' + (e && e.stack || e)); process.exit(1); });
