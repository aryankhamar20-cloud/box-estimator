#!/usr/bin/env node
/* Security + import/export tests for the Masters / Customers / Price List / Storage layer.
 *   node tests/masters-security.test.js          (plain Node, no dependencies)
 *
 * The REAL js files are loaded into a vm context (safe.js, store-utils.js, validate.js, sales-utils.js, storage.js,
 * masters.js, customers.js, pricelist.js) with a tiny fake DOM and the few js/app.js helpers they need, which are
 * extracted from js/app.js itself so the test follows the real code.
 *
 * "Inert" means, for every piece of HTML the screens produce from hostile data:
 *   - no dangerous tag appeared (script, img, iframe, object, embed, link, meta, base ...),
 *   - no attribute outside a small whitelist appeared (so no attribute breakout such as  " onfocus="...),
 *   - every inline handler, decoded the way the browser decodes it and then EXECUTED against a recording sandbox,
 *     reads only names the app itself defines and never writes window.* (window.__xss stays undefined).
 */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var assert = require('assert');

var ROOT = path.join(__dirname, '..');
function read(p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }

var passed = 0, failed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack || e).toString().split('\n').slice(0, 5).join('\n       ')); }
}

/* ------------------------------------------------------------------ */
/* payloads                                                            */
/* ------------------------------------------------------------------ */
var P1 = '<img src=x onerror="window.__xss=1">';
var P2 = "'); window.__xss=2;('";
var P3 = '"><script>window.__xss=3</script>';
var P4 = '" onfocus="window.__xss=4" autofocus x="';
var P5 = '</textarea></select><svg onload=window.__xss=5>';
var P6 = '`${window.__xss=6}` \\\' \\u0027 &#39; &quot;';
var HID_B = "b'); window.__xss=7;('";          // hostile ids (only possible via tampered storage, never via import)
var HID_P = "p'+window.__xss+'8";
var HID_C = 'c"><img src=x onerror=window.__xss=9>';
var HID_L = "pl');window.__xss=10;('";
var HID_T = "t'+(window.__xss=11)+'";
var PDF = 'data:application/pdf;base64,JVBERi0xLjQK';

/* ------------------------------------------------------------------ */
/* HTML analysis                                                       */
/* ------------------------------------------------------------------ */
function decodeEntities(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, function (m, e) {
    var l = e.toLowerCase();
    if (l === 'amp') return '&'; if (l === 'lt') return '<'; if (l === 'gt') return '>'; if (l === 'quot') return '"'; if (l === 'apos') return "'";
    return String.fromCodePoint(l.charAt(1) === 'x' ? parseInt(l.slice(2), 16) : parseInt(l.slice(1), 10));
  });
}
function parseTags(html) {
  var out = [], re = /<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g, m;
  html = String(html).replace(/<!--[\s\S]*?-->/g, '');
  while ((m = re.exec(html))) {
    var attrs = [], ar = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g, a;
    while ((a = ar.exec(m[2]))) attrs.push({ name: a[1].toLowerCase(), value: decodeEntities(a[2] !== undefined ? a[2] : a[3] !== undefined ? a[3] : a[4] !== undefined ? a[4] : '') });
    out.push({ tag: m[1].toLowerCase(), attrs: attrs });
  }
  return out;
}
var BAD_TAGS = ['script', 'img', 'iframe', 'object', 'embed', 'link', 'meta', 'base', 'frame', 'frameset', 'applet', 'form', 'video', 'audio', 'source', 'math', 'style', 'noscript', 'template', 'details', 'marquee', 'body', 'html', 'head'];
var OK_ATTR = /^(class|style|id|value|placeholder|title|type|checked|selected|disabled|colspan|rowspan|label|inputmode|autocomplete|maxlength|rows|for|accept|min|max|step|name|width|height|viewbox|fill|stroke|stroke-width|stroke-linecap|stroke-linejoin|d|x|y|cx|cy|r|rx|ry|points|role|tabindex|aria-[a-z-]+|data-[a-z0-9-]+|onclick|onchange|oninput|onfocus|onpaste|onkeydown)$/;
var KNOWN = {};
['app.js', 'shell.js', 'storage.js', 'masters.js', 'customers.js', 'pricelist.js', 'store-utils.js', 'sales-utils.js', 'validate.js'].forEach(function (f) {
  var s = read('js/' + f), m, re = /(?:function|var|let|const)\s+([A-Za-z_$][\w$]*)/g;
  while ((m = re.exec(s))) KNOWN[m[1]] = 1;
  re = /window\.([A-Za-z_$][\w$]*)\s*=/g;
  while ((m = re.exec(s))) KNOWN[m[1]] = 1;
});
['event', 'Math', 'String', 'Number', 'parseInt', 'parseFloat', 'Boolean', 'undefined', 'NaN', 'Infinity', 'document', 'Date', 'JSON'].forEach(function (n) { KNOWN[n] = 1; });

function runHandler(code, dataset) {
  var W = {}, touched = [], calls = [];
  var el = { dataset: dataset, value: '', checked: false, select: function () {}, closest: function () { return null; } };
  var EV = { key: '', stopPropagation: function () {}, preventDefault: function () {}, clipboardData: null };
  var proxy = new Proxy({}, {
    has: function (tg, k) { return typeof k === 'string' && k !== '__proxy' && k !== '__el'; },
    get: function (tg, k) {
      if (k === Symbol.unscopables) return undefined;
      if (k === 'window') return W;
      if (k === 'event') return EV;
      if (k === 'document') return { getElementById: function () { return { style: {}, value: '' }; } };
      touched.push(k);
      return function () { calls.push({ name: k, args: [].slice.call(arguments) }); return undefined; };
    },
    set: function (tg, k) { touched.push('SET:' + String(k)); return true; }
  });
  var fn = new Function('__proxy', '__el', 'with (__proxy) { return (function () { ' + code + '\n}).call(__el); }');
  fn(proxy, el);
  return { W: W, touched: touched, calls: calls };
}
function dsOf(attrs) {
  var ds = {};
  attrs.forEach(function (a) { if (a.name.indexOf('data-') === 0) ds[a.name.slice(5).replace(/-([a-z])/g, function (m, c) { return c.toUpperCase(); })] = a.value; });
  return ds;
}
/* Every tag/attribute/handler of the markup must be inert. opts.doc = a complete print document (no on* at all). */
function assertInert(label, html, opts) {
  opts = opts || {};
  var tags = parseTags(html), handlers = 0;
  tags.forEach(function (e) {
    var bad = BAD_TAGS.filter(function (b) { return b === e.tag; });
    if (bad.length && !(opts.doc && /^(html|head|body|meta|style)$/.test(e.tag))) assert.fail(label + ': dangerous tag <' + e.tag + '> in output: ' + String(html).slice(0, 300));
    e.attrs.forEach(function (a) {
      if (opts.doc) { if (/^on/.test(a.name)) assert.fail(label + ': inline handler ' + a.name + ' in print document'); return; }
      if (!OK_ATTR.test(a.name)) assert.fail(label + ': unexpected attribute "' + a.name + '" on <' + e.tag + '> (attribute breakout?): ' + a.value.slice(0, 120));
      if (/^on/.test(a.name)) {
        handlers++;
        var r;
        try { r = runHandler(a.value, dsOf(e.attrs)); }
        catch (err) { assert.fail(label + ': handler does not even parse: ' + a.value.slice(0, 160) + ' -> ' + err.message); }
        assert.strictEqual(r.W.__xss, undefined, label + ': handler wrote window.__xss: ' + a.value);
        assert.deepStrictEqual(Object.keys(r.W), [], label + ': handler wrote to window: ' + a.value);
        r.touched.forEach(function (n) { assert.ok(KNOWN[n] || /^SET:(custSearch|custTypeFilter|bomSearch|_bomTagFilter|custShowArchived)$/.test(n), label + ': handler touches unknown name "' + n + '": ' + a.value.slice(0, 160)); });
      }
    });
  });
  return { tags: tags.length, handlers: handlers };
}

/* ------------------------------------------------------------------ */
/* fake browser + real files                                           */
/* ------------------------------------------------------------------ */
function grabFn(src, name) {
  var i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('js/app.js no longer has function ' + name);
  var j = src.indexOf('{', i), d = 0;
  for (var k = j; k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}') { d--; if (d === 0) return src.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + name);
}
function grabLine(src, start) {
  var i = src.indexOf('\n' + start);
  if (i < 0) throw new Error('js/app.js no longer has a line starting with: ' + start);
  var e = src.indexOf('\n', i + 1);
  return src.slice(i + 1, e);
}
function grabBlock(src, start, end) {
  var i = src.indexOf(start); if (i < 0) throw new Error('missing ' + start);
  var e = src.indexOf(end, i); return src.slice(i, e + end.length);
}

function makeEnv() {
  var registry = {}, timers = [], store = {}, toasts = [], downloads = [], confirms = [], opened = [];
  var quiet = { log: console.log.bind(console), warn: function () {}, error: function () {} };
  var sb = { console: quiet, atob: atob, btoa: btoa, Uint8Array: Uint8Array, Proxy: Proxy };
  function El(id) {
    this.id = id; this.value = ''; this.checked = false; this.textContent = ''; this.innerHTML = ''; this.style = {}; this.dataset = {};
    this._a = {}; this.childNodes = []; this.firstChild = null; this.files = [];
    this.classList = { add: function () {}, remove: function () {}, contains: function () { return false; } };
  }
  El.prototype.setAttribute = function (k, v) { this._a[k] = String(v); };
  El.prototype.getAttribute = function (k) { return this._a[k] === undefined ? null : this._a[k]; };
  El.prototype.removeAttribute = function (k) { delete this._a[k]; };
  El.prototype.closest = function () { return null; };
  El.prototype.querySelector = function () { return null; };
  El.prototype.querySelectorAll = function () { return []; };
  El.prototype.appendChild = function (c) { return c; };
  El.prototype.removeChild = function (c) { return c; };
  El.prototype.cloneNode = function () { return new El(this.id); };
  El.prototype.focus = function () {};
  El.prototype.select = function () {};
  El.prototype.click = function () { if (this.download) downloads.push({ name: this.download, href: this.href }); else if (this.target) opened.push({ href: this.href, rel: this.rel, target: this.target }); };
  function getEl(id) { return registry[id] || (registry[id] = new El(id)); }
  sb.window = sb;
  sb.self = undefined;
  sb.document = {
    getElementById: getEl,
    querySelector: function (s) { return getEl(s); },
    querySelectorAll: function () { return []; },
    createElement: function (tag) { var e = new El('<' + tag + '>'); e.tag = tag; return e; },
    body: new El('body'), documentElement: new El('html'), activeElement: null
  };
  sb.location = { hostname: 'example.test' };
  sb.localStorage = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function (k, v) { if (sb.__quotaFail) { var e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } store[k] = String(v); },
    removeItem: function (k) { delete store[k]; },
    key: function (i) { return Object.keys(store)[i]; },
    get length() { return Object.keys(store).length; }
  };
  sb.Blob = function (parts, o) { this.text = parts.map(function (p) { return typeof p === 'string' ? p : '[binary ' + p.length + ']'; }).join(''); this.type = (o && o.type) || ''; this.parts = parts; };
  var lastBlob = null;
  sb.URL = { createObjectURL: function (b) { lastBlob = b; return 'blob:test/' + (downloads.length + opened.length + 1); }, revokeObjectURL: function () {} };
  sb.setTimeout = function (fn) { timers.push(fn); return timers.length; };
  sb.clearTimeout = function () {};
  sb.setInterval = function () { return 0; };
  sb.clearInterval = function () {};
  sb.confirm = function (m) { confirms.push(String(m)); return true; };
  sb.prompt = function () { return null; };
  sb.alert = function () { throw new Error('alert() called'); };
  sb.FileReader = function () {};
  sb.__toasts = toasts; sb.__store = store;
  vm.createContext(sb);
  function run(code, name) { return vm.runInContext(code, sb, { filename: name || 'x' }); }

  var app = read('js/app.js');
  run(read('js/safe.js'), 'safe.js');
  run(read('js/store-utils.js'), 'store-utils.js');
  run(read('js/validate.js'), 'validate.js');
  run(read('js/totals.js'), 'totals.js');
  run(read('js/sales-utils.js'), 'sales-utils.js');
  run([
    grabLine(app, 'const _DEV_HOST'), grabFn(app, '_numOk'), grabLine(app, 'const esc '), grabLine(app, 'const fmt '), grabLine(app, 'const fd '),
    grabLine(app, 'const gP '), grabLine(app, 'const gB '), grabLine(app, 'const gPr '), grabLine(app, 'const gBom '), grabLine(app, 'const aB '),
    grabFn(app, 'catTag'), grabFn(app, 'tmplRate'), grabFn(app, 'tmplCost'), grabFn(app, 'coGstRate'), grabBlock(app, 'var ML = {', '\n};'),
    grabFn(app, '_ensureCounters'), grabLine(app, 'function _quotePrefix'), grabFn(app, '_normaliseSalesData'),
    grabFn(app, '_ckey'), grabLine(app, 'var DEFAULT_PRODUCT_CATS'),
    grabLine(app, 'let PAGE = ').replace(/^let /, 'var '),
    grabLine(app, 'const today ')
  ].join('\n'), 'app-extract');
  run([
    "var DB = { brands: [], products: [], boms: [], prices: {}, quotes: [], customers: [], invoices: [], purchases: [], pricelists: [], activity: [], counters: { quote: 0, invoice: {} }, cats: [] };",
    "var CO = { name: " + JSON.stringify(P1) + ", address: " + JSON.stringify(P3) + ", quotePrefx: 'Q', csvSep: ',', confirmDelete: true, dateFormat: 'DD/MM/YYYY' };",
    "var COMPANIES = [{ id: 'c1', name: 'Test Co' }], CURRENT_COMPANY_ID = 'c1', CURRENT_USER = { id: 'u1', name: 'Admin', role: 'admin' };",
    "var _uidN = 5000; function uid() { return ++_uidN; } function _seedUid() {} function log(m) { DB.activity.unshift({ msg: String(m), ts: 'now' }); }",
    "function persistCO() { return true; } function _userCan() { return true; }",
    "var __go = [], __dlg = null, _moOk = null;",
    "function go(p) { __go.push(p); }",
    "function openMo(a, b, c, d) { var title = (d !== undefined) ? b : a, body = (d !== undefined) ? c : b, ok = (d !== undefined) ? d : c; __dlg = { title: title, body: body }; document.getElementById('mo-b').innerHTML = body; _moOk = ok || null; }",
    "function closeMo() { __dlg = null; _moOk = null; if (window._moReset) window._moReset(); }",
    "function moOk() { if (_moOk) _moOk(); }",
    "function toast(m) { window.__toasts.push(String(m)); }",
    "function newQuote() { return true; } function newBomEntry(n) { return { name: n, items: [] }; } function loadTmpl() {} function activeBOM() { return { name: 'x', items: [] }; } function effRate() { return 0; }",
    "var BLD = {};"
  ].join('\n'), 'stubs');
  run(read('js/storage.js'), 'storage.js');
  run(read('js/masters.js'), 'masters.js');
  run(read('js/customers.js'), 'customers.js');
  run(read('js/pricelist.js'), 'pricelist.js');

  var env = {
    sb: sb, run: run, getEl: getEl, registry: registry, store: store, toasts: toasts, downloads: downloads, confirms: confirms, opened: opened,
    flush: function () { var n = 0; while (timers.length && n++ < 50) timers.shift()(); },
    dlg: function () { return run('__dlg'); },
    lastBlob: function () { return lastBlob; },
    db: function () { return JSON.parse(JSON.stringify(run('DB'))); },
    /* all markup currently on the fake screen: every element written via innerHTML plus the open dialog */
    screen: function () {
      var parts = [];
      Object.keys(registry).forEach(function (k) { if (registry[k].innerHTML) parts.push(String(registry[k].innerHTML)); });
      var d = env.dlg(); if (d) parts.push(String(d.body));
      return parts.join('\n');
    },
    clearScreen: function () { Object.keys(registry).forEach(function (k) { registry[k].innerHTML = ''; }); },
    reset: function () { run("DB.brands=[];DB.products=[];DB.boms=[];DB.prices={};DB.quotes=[];DB.customers=[];DB.invoices=[];DB.purchases=[];DB.pricelists=[];DB.activity=[];DB.counters={quote:0,invoice:{}};DB.units=['Nos'];DB.product_cats=[];DB.bomGroups=['DCDB'];"); Object.keys(store).forEach(function (k) { delete store[k]; }); run("_loadedKey = null; _loadedStamp = null; _clearTabStale();"); toasts.length = 0; downloads.length = 0; confirms.length = 0; opened.length = 0; sb.__quotaFail = false; }
  };
  return env;
}

function seedHostile(env) {
  env.sb.__seed = {
    units: ['Nos', P1, P2],
    product_cats: [P3, P2],
    bomGroups: ['DCDB', P1, P2],
    brands: [
      { id: 'b1', n: P1, cat: 'Primary', on: 1, note: P3 },
      { id: HID_B, n: P2, cat: P4, on: 1, note: P5 },
      { id: 'b3', n: P6, cat: 'Other', on: 0, note: P1 }
    ],
    products: [
      { id: 'p1', n: P1, cat: P3, spec: P4, size: P5, unit: 'Nos', on: 1 },
      { id: HID_P, n: P2, cat: P2, spec: P6, size: P1, unit: P1, on: 1 }
    ],
    boms: [{ id: 't1', n: P1, cat: P2, specs: P3, tags: [P4, P5], custom: true, items: [{ pid: 'p1', bid: 'b1', qty: 2 }, { pid: HID_P, bid: HID_B, qty: 1, rate: 5 }] },
           { id: HID_T, n: P6, cat: P1, specs: P2, tags: [P1], items: [{ pid: 'p1', bid: HID_B, qty: 1 }] }],
    prices: { 'b1_p1': 100, 'b3_p1': 90 },
    customers: [
      { id: 'c1', name: P1, firm: P2, phone: P3, phone2: P4, email: P5, website: P6, city: P1, state: P2, address: P3, pin: P4, country: P5, notes: P6, type: P1, industry: P2, gstin: P3, gstType: P4, pan: P5, payTerms: P6, creditLimit: P1, rating: P1, priority: P2, source: P3, salesperson: P4, bank: P5, ifsc: P6, bankName: P1, tags: [P1, P2, P3],
        documents: [{ id: 'd1', name: P1, type: P2, added: P3, size: 100, mime: 'application/pdf', data: PDF }, { id: "d'2", name: P3, type: P4, added: '2026-01-01', size: 0, data: null }] },
      { id: HID_C, name: P2, firm: P1, documents: [] }
    ],
    pricelists: [
      { id: 'pl1', name: P1, type: P2, status: P3, notes: P4, validFrom: P5, validTo: P6, created: P1, cat: '', brand: '', prices: { 'b1_p1': 1 }, assignedTo: 'c1' },
      { id: HID_L, name: P2, type: 'Standard', status: 'active', prices: {} }
    ],
    quotes: [{ id: 1, qno: P1, customer: P1, customerId: 'c1', status: 'draft', boms: [], final: 100 }]
  };
  env.sb.__seed.prices['b1_' + HID_P] = 7; env.sb.__seed.prices[HID_B + '_p1'] = 8; env.sb.__seed.prices[HID_B + '_' + HID_P] = 9;
  env.run("(function(){ var s = __seed; Object.keys(s).forEach(function (k) { DB[k] = JSON.parse(JSON.stringify(s[k])); }); CO.name = " + JSON.stringify(P1) + "; })();");
}

/* ------------------------------------------------------------------ */
console.log('record ids and CSV (one implementation)');
var Safe = require('../js/safe.js');
var U = require('../js/store-utils.js');

t('id rule: 1-64 of letters, digits, _ and - (CEO decision)', function () {
  ['b1', 'a_b-c', 'Q-0012', '9f86d081-884c-4d65-9c2f-7d9f4a3c1b2e', 'A'.repeat(64), 12, 0].forEach(function (v) { assert.ok(U.isSafeId(v), String(v)); });
  ['', 'A'.repeat(65), 'a b', "a'b", 'a"b', 'a<b', 'a.b', 'a:b', 'a~b', 'a/b', 'a\\b', 'a;b', 'a\nb', '1);alert(1)', -1, 1.5, NaN, null, undefined, {}, [], true].forEach(function (v) { assert.ok(!U.isSafeId(v), JSON.stringify(v)); });
});
t('store-utils CSV is Safe.csv (single neutralisation path)', function () {
  ['=1+1', '+SUM(A1)', '-2+3', '@cmd', '\t=x', ' =x', '＝x', "=HYPERLINK(\"http://evil\",\"x\")"].forEach(function (v) {
    assert.strictEqual(U.csvCell(v), Safe.csvCell(v));
    assert.ok(/^"?'/.test(U.csvCell(v)), 'not neutralised: ' + v);
  });
  assert.strictEqual(U.csvCell(-5), '-5');
  assert.strictEqual(U.csvCell('-5'), '-5');
  assert.strictEqual(U.toCSV([['a', '=b'], ['c', 'd,e']], ';'), Safe.csv([['a', '=b'], ['c', 'd,e']], ';'));
});
t('CSV export then import returns the original text (apostrophe is undone)', function () {
  var rows = U.parseCSV(U.toCSV([['name'], ["=cmd|' /C calc'!A0"], ['+1'], [' =lead'], ['plain, with comma']]));
  assert.deepStrictEqual(rows.map(function (r) { return r[0]; }), ['name', "=cmd|' /C calc'!A0", '+1', ' =lead', 'plain, with comma']);
});
t('checkDataUrl: allow-list + magic bytes, no svg / html / gif', function () {
  var png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==';
  var jpg = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  var webp = 'data:image/webp;base64,UklGRiQAAABXRUJQVlA4';
  assert.ok(U.checkDataUrl(PDF).ok); assert.ok(U.checkDataUrl(png).ok); assert.ok(U.checkDataUrl(jpg).ok); assert.ok(U.checkDataUrl(webp).ok);
  assert.ok(!U.checkDataUrl('data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+').ok);
  assert.ok(!U.checkDataUrl('data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==').ok);
  assert.ok(!U.checkDataUrl('data:image/gif;base64,R0lGODlhAQABAAAAACw=').ok);
  assert.ok(!U.checkDataUrl('data:application/pdf;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==').ok, 'declared pdf but html content');
  assert.ok(!U.checkDataUrl('data:image/png;charset=utf-8;base64,iVBORw0KGgo=').ok);
  assert.ok(!U.checkDataUrl('data:image/png,iVBORw0KGgo=').ok);
  assert.ok(!U.checkDataUrl('javascript:alert(1)').ok);
  assert.ok(!U.checkDataUrl(PDF, null, 10).ok, 'size cap');
  assert.ok(!U.checkDataUrl(png, U.LOGO_MIMES.constructor === Object ? { 'application/pdf': 1 } : null).ok, 'type outside the allowed set');
});

/* ------------------------------------------------------------------ */
console.log('screens with hostile data are inert');
var env = makeEnv();

t('the fake environment loaded the real files', function () {
  assert.strictEqual(typeof env.run('addBrand'), 'function'); assert.strictEqual(typeof env.run('_custBody'), 'function'); assert.strictEqual(typeof env.run('printPricelist'), 'function');
  assert.strictEqual(typeof env.run('_normaliseSalesData'), 'function');
});

function renderAll(env) {
  var shots = {};
  function shot(label, fn) { env.clearScreen(); var r = fn(); shots[label] = (typeof r === 'string' || (r && r.toString !== Object.prototype.toString) ? String(r) : '') + '\n' + env.screen(); }
  shot('price matrix', function () { return env.run('rPrice()'); });
  shot('price matrix: add dialog', function () { env.run('addPriceMo()'); });
  ['brands', 'cats', 'products', 'units', 'boms'].forEach(function (tab) {
    shot('masters ' + tab, function () { env.run("mTab = '" + tab + "'"); return env.run('rMasters()'); });
  });
  shot('masters brands filtered', function () { env.run("mTab='brands'; brandSearch = " + JSON.stringify(P1)); var h = env.run('rMasters()'); env.run("brandSearch=''"); return h; });
  shot('brand rows via filter', function () { env.run("mFilterInput('brand', 'a')"); env.flush(); });
  shot('product rows via filter', function () { env.run("mFilterInput('prod', 'a')"); env.flush(); });
  shot('bom list', function () { return env.run('_bomListHtml() + _bomTagsHtml()'); });
  shot('bom groups', function () { env.run('openBomGroupManager()'); });
  shot('bom builder (edit)', function () { env.run("openBomBuilder('t1')"); });
  shot('bom builder rows', function () { env.run('renderBomBuilder()'); });
  shot('bom builder (hostile id template)', function () { env.run('openBomBuilder(' + JSON.stringify(HID_T) + ')'); });
  shot('blocked dialog', function () { env.run("_blockedDialog('Brand', " + JSON.stringify(P1) + ", { boms: [" + JSON.stringify(P2) + "], quotes: [" + JSON.stringify(P3) + "] }, function () {})"); });
  shot('delete category dialog', function () { env.run("DB.products[0].cat = " + JSON.stringify(P3) + "; delCat(" + JSON.stringify(P3) + ")"); });
  shot('customers', function () { return env.run('rCustomers()'); });
  [0, 1, 2, 3].forEach(function (tab) {
    shot('customer editor tab ' + tab, function () { env.run("openEditCustomer('c1'); _cwTab = " + tab + "; _custRender();"); });
  });
  shot('customer (hostile id) editor', function () { env.run('openEditCustomer(' + JSON.stringify(HID_C) + ')'); });
  shot('customer delete dialog', function () { env.run("deleteCustomer('c1')"); });
  shot('pricelist page', function () { return env.run('rPricelist()'); });
  shot('pricelist refresh (list)', function () { env.run("_plView='list'; _plBrand=''; plRefresh()"); env.flush(); });
  shot('pricelist refresh (brand)', function () { env.run("_plView='list'; _plBrand='b1'; plRefresh()"); env.flush(); });
  shot('pricelist refresh (pivot)', function () { env.run("_plView='pivot'; _plBrand=''; plRefresh()"); env.flush(); });
  shot('pricelist selection bar', function () { env.run("_plView='list'; _plBrand=''; _plSel = new Set(['p1']); plRefresh()"); });
  shot('edit product prices dialog', function () { env.run("openEditProductPrice('p1')"); });
  shot('add/edit product dialog', function () { env.run("openAddProductMo('p1')"); });
  shot('pricelist dialog', function () { env.run("openPricelistTpl('pl1')"); });
  shot('pricelist dialog (hostile id)', function () { env.run('openPricelistTpl(' + JSON.stringify(HID_L) + ')'); });
  shot('pricelist edit dialog', function () { env.run("editPricelistTpl('pl1')"); });
  shot('pricelist apply dialog', function () { env.run("loadPricelistTpl('pl1')"); });
  shot('pricelist save dialog', function () { env.run('savePricelistTpl()'); });
  shot('customer pricelist dialog', function () { env.run("openCustomerPricelist('pl1')"); });
  shot('data settings', function () { env.sb.__store['ms_cc1_x_corrupt_123'] = '{}'; env.sb.__store[P3 + '_corrupt_456'] = '{}'; return env.run('rDataSettings()'); });
  return shots;
}

t('every master / customer / pricelist screen and dialog is inert with hostile names, notes and ids', function () {
  env.reset(); seedHostile(env);
  var shots = renderAll(env), n = 0, h = 0;
  Object.keys(shots).forEach(function (label) { var r = assertInert(label, shots[label]); n += r.tags; h += r.handlers; });
  assert.ok(n > 800 && h > 40, 'screens rendered too little to be a meaningful test: ' + n + ' tags, ' + h + ' handlers');
  assert.strictEqual(env.sb.__xss, undefined);
});
t('names are shown literally (escaped), not dropped', function () {
  env.reset(); seedHostile(env);
  var shots = renderAll(env);
  assert.ok(shots['masters brands'].indexOf(Safe.esc(P1)) >= 0, 'brand name');
  assert.ok(shots['masters products'].indexOf(Safe.esc(P2)) >= 0, 'product name');
  assert.ok(shots['customers'].indexOf(Safe.esc(P1)) >= 0, 'customer name');
  assert.ok(shots['pricelist dialog'].indexOf(Safe.esc(P1)) >= 0 || shots['pricelist dialog'].indexOf(Safe.esc('Pricelist: ' + P1)) >= 0, 'pricelist name');
  assert.ok(shots['bom list'].indexOf(Safe.esc(P1)) >= 0, 'bom name');
});
t('no handler string carries data (ids go through data-* attributes or Safe.call)', function () {
  env.reset(); seedHostile(env);
  var shots = renderAll(env), seen = 0;
  Object.keys(shots).forEach(function (label) {
    parseTags(shots[label]).forEach(function (e) {
      e.attrs.forEach(function (a) {
        if (/^on/.test(a.name)) { seen++; assert.ok(a.value.indexOf('__xss') < 0 && a.value.indexOf('<') < 0 && a.value.indexOf('alert') < 0, label + ': data in handler: ' + a.value.slice(0, 200)); }
      });
    });
  });
  assert.ok(seen > 40);
});

t('print window: every field escaped, own CSP, no inline script or handler', function () {
  env.reset(); seedHostile(env);
  var written = null;
  env.sb.open = function () { return { document: { write: function (h) { written = h; }, close: function () {}, getElementById: function () { return { addEventListener: function () {} }; } }, print: function () {} }; };
  env.run("_plView='list'; _plBrand='b1'; _plCat=" + JSON.stringify(P1) + "; _plFilter=''; _plCat='';");
  env.run('printPricelist()');
  assert.ok(written && written.length > 500, 'nothing was written');
  var r = assertInert('print', written, { doc: true });
  assert.ok(!/<script/i.test(written));
  assert.ok(/Content-Security-Policy/.test(written) && /default-src &#39;none&#39;/.test(written), 'print page must carry its own CSP');
  assert.ok(written.indexOf(Safe.esc(P1)) >= 0 && written.indexOf(Safe.esc(P3)) >= 0, 'company name / address shown literally');
  assert.ok(!/<img/i.test(written) && !/onerror=/i.test(written.replace(/&quot;/g, '"').replace(/onerror=&quot;/g, '')) || written.indexOf('<img') < 0);
  assert.ok(r.tags > 20);
});

/* ------------------------------------------------------------------ */
console.log('creating records from dialogs with hostile text');
function setVals(env, map) { Object.keys(map).forEach(function (k) { env.getEl(k).value = map[k]; }); }
t('add brand / category / unit / product keep the text literally and the ids are valid', function () {
  env.reset(); env.run('DB.product_cats = ["Cat"]; DB.units = ["Nos"];');
  env.run('addBrand()'); setVals(env, { 'nb-name': P1, 'nb-cat': 'Other', 'nb-note': P2 }); env.run('moOk()');
  env.run('addCat()'); setVals(env, { 'nc-name': P3 }); env.run('moOk()');
  env.run('addUnit()'); setVals(env, { 'nu-name': P6 }); env.run('moOk()');
  env.run('addProduct()'); setVals(env, { 'np-name': P2, 'np-cat': P3, 'np-unit': P6, 'np-spec': P4, 'np-size': P5 }); env.run('moOk()');
  var db = env.db();
  assert.strictEqual(db.brands[0].n, P1); assert.strictEqual(db.brands[0].note, P2); assert.ok(U.isSafeId(db.brands[0].id), db.brands[0].id);
  assert.ok(db.product_cats.indexOf(P3) >= 0); assert.ok(db.units.indexOf(P6) >= 0);
  assert.strictEqual(db.products[0].n, P2); assert.ok(U.isSafeId(db.products[0].id));
  assert.ok(env.toasts.some(function (m) { return m.indexOf(P1) >= 0; }), 'toast shows the name (as text)');
  ['rMasters()'].forEach(function () { ['brands', 'cats', 'products', 'units'].forEach(function (tab) { env.run("mTab='" + tab + "'"); assertInert('after create ' + tab, env.run('rMasters()')); }); });
});
t('save customer with hostile fields: stored literally, valid id, screens inert', function () {
  env.reset(); env.run("openAddCustomer()");
  setVals(env, { 'c-name': P1, 'c-firm': P2, 'c-phone': P3, 'c-email': P4, 'c-city': P5, 'c-addr': P6, 'c-notes': P1, 'c-tags': P2 + ',' + P3 });
  env.run('moOk()');
  var c = env.db().customers[0];
  assert.ok(c, 'customer not saved: ' + env.toasts.join('|'));
  assert.strictEqual(c.name, P1); assert.strictEqual(c.firm, P2); assert.ok(U.isSafeId(c.id));
  assertInert('customers after save', env.run('rCustomers()'));
  env.run('openEditCustomer(' + JSON.stringify(c.id) + ')'); assertInert('customer editor after save', env.screen());
});
t('save pricelist with a hostile name; apply/export dialogs inert', function () {
  env.reset(); seedHostile(env);
  env.run('savePricelistTpl()'); setVals(env, { 'spl-name': P3 + ' x', 'spl-type': 'Standard', 'spl-from': '', 'spl-to': '', 'spl-notes': P1 }); env.run('moOk()');
  var pls = env.db().pricelists, pl = pls[pls.length - 1];
  assert.strictEqual(pl.name, P3 + ' x'); assert.ok(U.isSafeId(pl.id));
  env.run('openPricelistTpl(' + JSON.stringify(pl.id) + ')'); assertInert('pricelist dialog (saved)', env.screen());
  env.run('loadPricelistTpl(' + JSON.stringify(pl.id) + ')'); assertInert('apply dialog (saved)', env.screen());
});

/* ------------------------------------------------------------------ */
console.log('customer documents');
function validPng() { return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='; }
t('view opens a Blob with the CHECKED type through a noopener link (never document.write / window.open of data)', function () {
  env.reset(); seedHostile(env);
  env.run("openEditCustomer('c1')"); env.run('custDocView("d1")');
  assert.strictEqual(env.opened.length, 1);
  assert.strictEqual(env.opened[0].target, '_blank'); assert.ok(/noopener/.test(env.opened[0].rel));
  assert.ok(/^blob:/.test(env.opened[0].href));
  assert.strictEqual(env.lastBlob().type, 'application/pdf');
});
t('view and download refuse stored data that is html / svg / mismatched', function () {
  env.reset(); seedHostile(env);
  var bad = ['data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==', 'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+', 'data:application/pdf;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==', 'javascript:alert(1)'];
  bad.forEach(function (d, i) {
    env.run("DB.customers[0].documents[0].data = " + JSON.stringify(d) + "; openEditCustomer('c1')");
    var before = env.opened.length, dl = env.downloads.length;
    env.run('custDocView("d1")'); env.run('custDocDownload("d1")');
    assert.strictEqual(env.opened.length, before, 'opened bad doc #' + i); assert.strictEqual(env.downloads.length, dl, 'downloaded bad doc #' + i);
  });
  assert.ok(env.toasts.some(function (m) { return /not a valid PDF/.test(m); }));
  assert.strictEqual(env.sb.__xss, undefined);
});
t('download uses the checked type for the extension', function () {
  env.reset(); seedHostile(env);
  env.run("DB.customers[0].documents[0].data = " + JSON.stringify(validPng()) + "; DB.customers[0].documents[0].mime = 'text/html'; DB.customers[0].documents[0].name = 'x.pdf'; openEditCustomer('c1')");
  env.run('custDocDownload("d1")');
  assert.strictEqual(env.downloads.length, 1); assert.ok(/\.png$/.test(env.downloads[0].name), env.downloads[0].name);
  assert.strictEqual(env.lastBlob().type, 'image/png');
});

/* ------------------------------------------------------------------ */
console.log('backup import: hostile file');
function goodDb() {
  return {
    brands: [{ id: 'b1', n: 'Havells', cat: 'Primary', on: 1 }],
    products: [{ id: 'p1', n: 'MCB', cat: 'AC', unit: 'Nos', on: 1 }],
    boms: [{ id: 't1', n: 'T', cat: 'DCDB', items: [{ pid: 'p1', bid: 'b1', qty: 2 }] }],
    prices: { b1_p1: 100 },
    customers: [{ id: 1, name: 'Ravi' }],
    quotes: [], invoices: [], purchases: [], pricelists: [], bomGroups: ['DCDB'], product_cats: ['AC'], units: ['Nos']
  };
}
function backupOf(db, extra) { return Object.assign({ app: 'box-estimator', format: 2, db: db }, extra || {}); }
function importText(env, text) { env.run('processImportText(' + JSON.stringify(text) + ', "x.json")'); }
function canon(v) { if (Array.isArray(v)) return v.map(canon); if (v && typeof v === 'object') { var o = {}; Object.keys(v).sort().forEach(function (k) { o[k] = canon(v[k]); }); return o; } return v; }
function snapshot(env) { return JSON.stringify(canon(JSON.parse(JSON.stringify(env.run('(function(){ var o = {}; Object.keys(DB).forEach(function (k) { if (k !== "activity") o[k] = DB[k]; }); return o; })()'))))); }

t('malicious ids (every record type) are rejected with a message and nothing changes', function () {
  var bad = ["');alert(1);('", '"><img src=x onerror=1>', 'a b', 'x'.repeat(65), 'a.b', '', '__proto__', 'a/b'];
  ['brands', 'products', 'boms', 'customers', 'quotes', 'invoices', 'purchases', 'pricelists'].forEach(function (coll) {
    bad.forEach(function (id) {
      env.reset(); seedHostile(env);
      var before = snapshot(env), db = goodDb();
      var rec = { id: id, n: 'N', name: 'N', cat: 'Primary', on: 1, items: [{ pid: 'p1', bid: 'b1', qty: 1 }], prices: {}, qno: 'Q1' };
      db[coll] = (db[coll] || []).concat([rec]);
      var res = U.validateBackup(JSON.stringify(backupOf(db)));
      assert.ok(!res.ok, coll + ' accepted id ' + JSON.stringify(id));
      assert.ok(res.errors.some(function (e) { return e.indexOf(coll + '[') === 0 && /id/.test(e); }), coll + ': ' + res.errors.join('|'));
      importText(env, JSON.stringify(backupOf(db)));
      assert.strictEqual(snapshot(env), before, 'data changed after a blocked import');
      assertInert('import report', env.screen());
    });
  });
});
t('hostile NAMES and notes in a valid backup are stored literally; the confirm dialog and every screen stay inert', function () {
  env.reset();
  var db = goodDb();
  db.brands[0].n = P1; db.brands[0].note = P2; db.products[0].n = P3; db.products[0].spec = P4; db.products[0].size = P5; db.products[0].cat = P6;
  db.boms[0].n = P1; db.boms[0].tags = [P2]; db.boms[0].specs = P3; db.boms[0].cat = P4;
  db.customers[0].name = P5; db.customers[0].notes = P1; db.customers[0].firm = P2;
  db.pricelists = [{ id: 'pl1', name: P3, type: P4, status: 'active', notes: P5, prices: { b1_p1: 5 } }];
  db.product_cats = [P6, P1]; db.units = ['Nos', P2]; db.bomGroups = ['DCDB', P3];
  importText(env, JSON.stringify(backupOf(db, { companyName: P1, company: { name: P2, address: P3, tagline: P4, quotePrefx: 'Q' } })));
  assertInert('import confirm dialog', env.screen());
  env.run('moOk()');                                   // press "Replace all data"
  var d = env.db();
  assert.strictEqual(d.brands[0].n, P1); assert.strictEqual(d.products[0].n, P3); assert.strictEqual(d.customers[0].name, P5); assert.strictEqual(d.pricelists[0].name, P3);
  assert.strictEqual(env.run('CO.name'), P2);
  var shots = renderAll(env);
  Object.keys(shots).forEach(function (label) { assertInert('after import: ' + label, shots[label]); });
  assert.strictEqual(env.sb.__xss, undefined);
});
t('prototype pollution payloads in a backup do nothing', function () {
  env.reset();
  var text = '{"app":"box-estimator","db":{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted2":1}},"brands":[{"id":"b1","n":"A","cat":"Primary","on":1,"__proto__":{"polluted3":1}}],"products":[],"boms":[],"prices":{"__proto__":5},"customers":[{"id":1,"name":"R","constructor":{"x":1},"extra":{"__proto__":{"polluted4":1}}}]}}';
  var res = U.validateBackup(text);
  assert.ok(res.ok, res.errors.join('|'));
  importText(env, text); env.run('moOk()');
  ['polluted', 'polluted2', 'polluted3', 'polluted4'].forEach(function (k) { assert.strictEqual({}[k], undefined, k); assert.strictEqual(env.run('({})["' + k + '"]'), undefined, k); });
  assert.strictEqual(Object.prototype.hasOwnProperty.call(env.db().customers[0], 'constructor'), false);
});
t('html / svg document and logo data are dropped from a backup, real PDF/PNG are kept', function () {
  var db = goodDb();
  db.customers[0].documents = [
    { id: 'a', name: 'ok', type: 'x', data: PDF, mime: 'text/html' },
    { id: 'b', name: 'svg', type: 'x', data: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' },
    { id: 'c', name: 'html', type: 'x', data: 'data:text/html;base64,PGI+eDwvYj4=' },
    { id: 'd', name: 'liar', type: 'x', data: 'data:application/pdf;base64,PGI+eDwvYj4=' },
    { id: 'e', name: 'png', type: 'x', data: validPng() }
  ];
  var res = U.validateBackup(JSON.stringify(backupOf(db, { logo: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' })));
  assert.ok(res.ok, res.errors.join('|'));
  var docs = res.data.db.customers[0].documents;
  assert.strictEqual(docs.filter(function (d) { return d.data; }).length, 2);
  assert.strictEqual(docs[0].mime, 'application/pdf', 'mime comes from the content, not from the file');
  assert.strictEqual(docs[1].data, undefined); assert.strictEqual(docs[2].data, undefined); assert.strictEqual(docs[3].data, undefined);
  assert.strictEqual(res.data.logo, ''); assert.ok(res.warnings.some(function (w) { return /logo/i.test(w); }));
});
t('size caps: oversized document data, oversized total, oversized file', function () {
  var db = goodDb(), big = 'data:application/pdf;base64,JVBERi0x' + 'A'.repeat(U.MAX_DOC_DATA_CHARS);
  db.customers[0].documents = [{ id: 'a', name: 'big', type: 'x', data: big }];
  var res = U.validateBackup(JSON.stringify(backupOf(db)));
  assert.ok(res.ok); assert.strictEqual(res.data.db.customers[0].documents[0].data, undefined);
  var many = []; for (var i = 0; i < 5; i++) many.push({ id: 'd' + i, name: 'm' + i, type: 'x', data: 'data:application/pdf;base64,JVBERi0x' + 'A'.repeat(700 * 1024) });
  db = goodDb(); db.customers[0].documents = many;
  res = U.validateBackup(JSON.stringify(backupOf(db)));
  assert.ok(!res.ok && res.errors.some(function (e) { return /documents/.test(e); }), res.errors.join('|'));
});

/* ------------------------------------------------------------------ */
console.log('masters CSV import: hostile file');
function csvPreview(env, kind, text) { env.run('_previewMastersCsv(' + JSON.stringify(kind) + ', ' + JSON.stringify(text) + ', "x.csv")'); }
t('brands/products CSV with hostile names: literal, formulas neutralised on export, report inert', function () {
  env.reset(); env.run('DB.product_cats = []; DB.units = ["Nos"];');
  var q = function (s) { return '"' + s.replace(/"/g, '""') + '"'; };
  var csv = 'name,category,note,active\r\n' + q(P1) + ',Primary,' + q(P2) + ',1\r\n' + q('=HYPERLINK("http://evil","x")') + ',Other,' + q('+cmd|calc') + ',1\r\n';
  csvPreview(env, 'brands', csv); assertInert('brand csv preview', env.screen());
  env.run('moOk()');
  var brands = env.db().brands;
  assert.strictEqual(brands.length, 2); assert.strictEqual(brands[0].n, P1); assert.strictEqual(brands[1].n, '=HYPERLINK("http://evil","x")');
  brands.forEach(function (b) { assert.ok(U.isSafeId(b.id)); });
  env.downloads.length = 0; env.run("exportMastersCSV('brands')");
  var text = env.lastBlob().text;
  assert.ok(text.indexOf("'=HYPERLINK") >= 0 && text.indexOf("'+cmd") >= 0, 'formulas must be neutralised: ' + text);
  assert.ok(!/(^|\r\n|,)=HYPERLINK/.test(text) && !/(^|\r\n|,)\+cmd/.test(text));
  var pcsv = 'name,category,spec,size,unit,active\r\n' + q(P3) + ',' + q(P4) + ',' + q(P5) + ',' + q(P6) + ',' + q('<b>u</b>') + ',1\r\n';
  csvPreview(env, 'products', pcsv); assertInert('product csv preview', env.screen());
  env.run('moOk()');
  var p = env.db().products[0];
  assert.strictEqual(p.n, P3); assert.strictEqual(p.cat, P4); assert.strictEqual(p.unit, '<b>u</b>');
  ['brands', 'cats', 'products', 'units', 'boms'].forEach(function (tab) { env.run("mTab='" + tab + "'"); assertInert('after csv ' + tab, env.run('rMasters()')); });
  assert.strictEqual(env.sb.__xss, undefined);
});
t('CSV with a hostile id column: rejected row by row with an inert report', function () {
  env.reset();
  [P2, '1);alert(1)', 'a b', 'x'.repeat(65), 'a.b'].forEach(function (id) {
    var q = function (s) { return '"' + s.replace(/"/g, '""') + '"'; };
    csvPreview(env, 'brands', 'id,name,category,note,active\r\n' + q(id) + ',Name,Primary,,1\r\n');
    assert.ok(!U.importBrandsCSV('id,name,category,note,active\r\n' + q(id) + ',Name,Primary,,1\r\n', { brands: [], products: [], boms: [], prices: {} }).next, id);
    assertInert('csv id report', env.screen());
    assert.strictEqual(env.db().brands.length, 0);
  });
});
t('price + BOM CSV with hostile product / brand / template names: reports inert', function () {
  env.reset(); seedHostile(env);
  var q = function (s) { return '"' + s.replace(/"/g, '""') + '"'; };
  csvPreview(env, 'prices', 'product_id,' + q(P1 + ' [nope]') + ',' + q('x [' + P2 + ']') + '\r\n' + q(P3) + ',5,6\r\n' + q('p1') + ',' + q(P4) + ',-\r\n');
  assertInert('price csv report', env.screen());
  csvPreview(env, 'boms', 'template_name,product_id,brand_id,qty\r\n' + q(P1) + ',' + q(P2) + ',' + q(P3) + ',x\r\n');
  assertInert('bom csv report', env.screen());
  csvPreview(env, 'products', 'name,category\r\n' + q(P1) + ',' + q(P2) + '\r\n' + q(P1) + ',' + q(P2) + '\r\n');
  assertInert('product csv duplicate report', env.screen());
});
t('every CSV export of customers / pricelists / masters is formula-safe', function () {
  env.reset(); seedHostile(env);
  env.run("DB.brands[0].n = '=cmd|calc'; DB.products[0].n = '@SUM(1)'; DB.customers[0].name = '-2+3'; DB.customers[0].notes = '+1+cmd'; DB.pricelists[0].name = '=1+1'; DB.boms[0].n = '=bom';");
  var fns = ["exportMastersCSV('brands')", "exportMastersCSV('products')", "exportMastersCSV('prices')", "exportMastersCSV('boms')", 'exportCustomersCSV()', "exportTplCSV('pl1')", 'exportPricelistCSV()', "downloadMastersTemplate('prices')"];
  fns.forEach(function (f) {
    env.run(f);
    var text = env.lastBlob().text.replace(/^﻿/, '');
    text.split(/\r\n/).forEach(function (line) {
      line.split(',').forEach(function (cell) {
        var c = cell.replace(/^"/, '');
        if (/^[=+@]/.test(c) || (/^-/.test(c) && !/^-?\d+(\.\d+)?$/.test(c))) assert.fail(f + ': formula cell not neutralised: ' + cell);
      });
    });
  });
});

/* ------------------------------------------------------------------ */
console.log('backup export / import keeps the Sales trail (invoices, purchases, counters)');
function salesDb() {
  return {
    brands: [{ id: 'b1', n: 'Havells', cat: 'Primary', on: 1 }],
    products: [{ id: 'p1', n: 'MCB', cat: 'AC', unit: 'Nos', on: 1 }],
    boms: [], prices: { b1_p1: 100 },
    customers: [{ id: 3, name: 'Ravi' }, { id: 4, name: 'Mohan' }],
    quotes: [
      { id: 10, qno: 'Q-0007', customer: 'Ravi', customerId: 3, status: 'WON', final: 1000, boms: [] },
      { id: 11, qno: 'Q-0008', customer: 'Mohan', customerId: 4, status: 'Sent', final: 2000, boms: [] },
      { id: 12, qno: 'Q-0009', customer: 'Ravi', customerId: 3, status: 'bogus-status', final: 3000, boms: [] }
    ],
    invoices: [{ id: 20, invno: 'INV/2026-27/0004', qid: 10, amount: 1000, status: 'Paid', paidAmt: 1000, date: '2026-04-10' }],
    purchases: [{ id: 30, qid: 10, qno: 'Q-0007', items: [] }],
    pricelists: [], counters: { quote: 9, invoice: { '2026-27': 4 } },
    bomGroups: ['DCDB'], product_cats: ['AC'], units: ['Nos']
  };
}
function doImport(env, obj) { importText(env, JSON.stringify(obj)); env.run('moOk()'); }

t('export contains invoices, purchases and counters (even for an empty company)', function () {
  env.reset();
  var b = env.run('buildBackup()');
  assert.ok(Array.isArray(b.db.invoices) && Array.isArray(b.db.purchases) && Array.isArray(b.db.quotes));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(b.db.counters)), { quote: 0, invoice: {} });
  env.reset(); doImport(env, backupOf(salesDb()));
  b = env.run('buildBackup()');
  assert.strictEqual(b.db.invoices.length, 1); assert.strictEqual(b.db.purchases.length, 1);
  assert.strictEqual(b.db.counters.quote, 9); assert.strictEqual(b.db.counters.invoice['2026-27'], 4);
  assert.ok(env.downloads.length >= 1);
});
t('import runs the Sales normaliser: statuses lowercase, inv.no, payments array, counters', function () {
  env.reset(); doImport(env, backupOf(salesDb()));
  var d = env.db();
  assert.deepStrictEqual(d.quotes.map(function (q) { return q.status; }), ['won', 'sent', 'draft']);
  assert.strictEqual(d.invoices[0].no, 'INV/2026-27/0004'); assert.strictEqual(d.invoices[0].invno, undefined);
  assert.ok(Array.isArray(d.invoices[0].payments) && d.invoices[0].payments.length === 1 && d.invoices[0].payments[0].amount === 1000);
  assert.strictEqual(d.invoices[0].paidAmt, undefined);
  assert.strictEqual(d.invoices[0].status, 'paid');
  assert.strictEqual(d.purchases.length, 1);
  assert.strictEqual(d.counters.quote, 9); assert.strictEqual(d.counters.invoice['2026-27'], 4);
});
t('counters per prefix (quote + quoteBy) and per financial year survive an import; invoice counters are caught up', function () {
  var db = salesDb(); db.counters = { quote: 9, quoteBy: { Q: 9, MS: 3 }, invoice: { '2026-27': 4 } };
  env.reset(); doImport(env, backupOf(db));
  var c = env.db().counters;
  assert.strictEqual(c.quote, 9); assert.deepStrictEqual(c.quoteBy, { Q: 9, MS: 3 }); assert.strictEqual(c.invoice['2026-27'], 4);
  db = salesDb(); db.counters = { quote: 2, quoteBy: { Q: 2 }, invoice: { '2026-27': 1 } };
  env.reset(); doImport(env, backupOf(db));
  assert.strictEqual(env.db().counters.invoice['2026-27'], 4, 'invoice counter caught up with INV/2026-27/0004');
  assert.strictEqual(env.run('SalesUtils.nextQuoteNo(DB.counters.quote, DB.quotes, "Q").no'), 'Q-0010', 'the next quote number never reuses a number in the file');
  db = salesDb(); db.counters = { quote: 50, quoteBy: { Q: 50 }, invoice: { '2026-27': 40, '2025-26': 12 } };
  env.reset(); doImport(env, backupOf(db));
  assert.strictEqual(env.db().counters.quote, 50); assert.strictEqual(env.db().counters.invoice['2025-26'], 12);
  db = salesDb(); delete db.counters;
  env.reset(); doImport(env, backupOf(db));
  assert.strictEqual(env.db().counters.invoice['2026-27'], 4);
  assert.strictEqual(env.run('SalesUtils.nextQuoteNo(DB.counters.quote, DB.quotes, "Q").no'), 'Q-0010');
});
t('an old single quote counter is mapped to the BACKUP company prefix (quoteBy), via _ensureCounters', function () {
  var db = salesDb(); db.quotes.forEach(function (q) { q.qno = q.qno.replace('Q-', 'EST-'); }); db.counters = { quote: 9, invoice: {} };
  env.reset(); doImport(env, backupOf(db, { company: { quotePrefx: 'EST' } }));
  var c = env.db().counters;
  assert.deepStrictEqual(c.quoteBy, { EST: 9 }); assert.strictEqual(c.quote, 9);
  assert.strictEqual(env.run('SalesUtils.nextQuoteNo(DB.counters.quote, DB.quotes, "EST").no'), 'EST-0010');
});

t('malformed counters are cleaned (only whole numbers; odd names dropped)', function () {
  var db = salesDb(); db.counters = { quote: '12', invoice: { '2026-27': 'x', '2025-26': 3.5, '2024-25': 7 }, '<img>': 5, nested: { a: 1 }, neg: -3 };
  var res = U.validateBackup(JSON.stringify(backupOf(db)));
  assert.ok(res.ok, res.errors.join('|'));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(res.data.db.counters)), { quote: 12, invoice: { '2024-25': 7 } });
  db.counters = { quote: 1, invoice: 5 };
  res = U.validateBackup(JSON.stringify(backupOf(db)));
  assert.ok(res.ok); assert.deepStrictEqual(JSON.parse(JSON.stringify(res.data.db.counters)), { quote: 1 });
  db.counters = { quote: 4, quoteBy: { Q: 4, MS: '7', '<b>': 1, X: -1, Y: 1.5 }, invoice: {} };
  res = U.validateBackup(JSON.stringify(backupOf(db)));
  assert.ok(res.ok); assert.deepStrictEqual(JSON.parse(JSON.stringify(res.data.db.counters)), { quote: 4, quoteBy: { Q: 4, MS: 7 }, invoice: {} });
  db.counters = { quote: 4, quoteBy: 'x' };
  res = U.validateBackup(JSON.stringify(backupOf(db)));
  assert.ok(res.ok); assert.strictEqual(res.data.db.counters.quoteBy, undefined);
});
t('colliding ids are remapped and the links follow (qid, customerId, assignedTo), chosen by quote number / customer name', function () {
  var db = salesDb();
  db.customers = [{ id: 3, name: 'Ravi' }, { id: 3, name: 'Mohan' }];                         // duplicate customer id
  db.quotes = [
    { id: 10, qno: 'Q-0007', customer: 'Ravi', customerId: 3, status: 'won', final: 1, boms: [] },
    { id: 10, qno: 'Q-0008', customer: 'Mohan', customerId: 3, status: 'won', final: 2, boms: [] },   // duplicate quote id
    { id: 12, qno: 'Q-0009', customer: 'Ravi', customerId: 3, status: 'draft', final: 3, boms: [] }
  ];
  db.invoices = [
    { id: 20, no: 'INV/2026-27/0001', qid: 10, qno: 'Q-0007', amount: 1, status: 'unpaid', date: '2026-04-10', payments: [] },
    { id: 20, no: 'INV/2026-27/0002', qid: 10, qno: 'Q-0008', amount: 2, status: 'unpaid', date: '2026-04-11', payments: [] }   // duplicate invoice id, points at the 2nd quote
  ];
  db.purchases = [{ id: 30, qid: 10, qno: 'Q-0008', items: [] }, { id: 30, qid: 10, qno: 'Q-0007', items: [] }];
  db.pricelists = [{ id: 'pl1', name: 'A', prices: {}, assignedTo: 3 }];
  var res = U.validateBackup(JSON.stringify(backupOf(db)));
  assert.ok(res.ok, res.errors.join('|'));
  var d = res.data.db;
  assert.strictEqual(new Set(d.customers.map(function (c) { return String(c.id); })).size, 2, 'customer ids unique');
  assert.strictEqual(new Set(d.quotes.map(function (c) { return String(c.id); })).size, 3, 'quote ids unique');
  assert.strictEqual(new Set(d.invoices.map(function (c) { return String(c.id); })).size, 2, 'invoice ids unique');
  assert.strictEqual(new Set(d.purchases.map(function (c) { return String(c.id); })).size, 2, 'purchase ids unique');
  d.customers.forEach(function (c) { assert.ok(U.isSafeId(c.id)); });
  var qByNo = {}; d.quotes.forEach(function (q) { qByNo[q.qno] = q; });
  var cByName = {}; d.customers.forEach(function (c) { cByName[c.name] = c; });
  assert.strictEqual(String(qByNo['Q-0007'].customerId), String(cByName['Ravi'].id));
  assert.strictEqual(String(qByNo['Q-0008'].customerId), String(cByName['Mohan'].id), 'Mohan quote follows the re-id\'d Mohan');
  assert.strictEqual(String(qByNo['Q-0009'].customerId), String(cByName['Ravi'].id));
  assert.strictEqual(String(d.invoices[0].qid), String(qByNo['Q-0007'].id));
  assert.strictEqual(String(d.invoices[1].qid), String(qByNo['Q-0008'].id), 'second invoice follows the re-id\'d second quote');
  assert.strictEqual(String(d.purchases[0].qid), String(qByNo['Q-0008'].id)); assert.strictEqual(String(d.purchases[1].qid), String(qByNo['Q-0007'].id));
  assert.strictEqual(String(d.pricelists[0].assignedTo), String(d.customers[0].id), 'no hint: stays with the first record');
  assert.ok(res.warnings.some(function (w) { return /re-pointed/.test(w); }));
  // and the same through the real import path
  env.reset(); doImport(env, backupOf(db));
  assert.strictEqual(env.db().quotes.length, 3); assert.strictEqual(env.db().invoices.length, 2);
});
t('link fields that are not valid ids are removed (never reach a sink); unknown quote links are warned', function () {
  var db = salesDb(); db.invoices[0].qid = "');alert(1);('"; db.purchases[0].qid = 999; db.quotes[0].customerId = '<img src=x>';
  var res = U.validateBackup(JSON.stringify(backupOf(db)));
  assert.ok(res.ok, res.errors.join('|'));
  assert.strictEqual(res.data.db.invoices[0].qid, undefined); assert.strictEqual(res.data.db.quotes[0].customerId, undefined);
  assert.ok(res.warnings.some(function (w) { return /refer to a quote that is not in this file/.test(w); }));
});
t('all-or-nothing: a rejected file changes nothing (data, counters, activity untouched)', function () {
  env.reset(); doImport(env, backupOf(salesDb()));
  var before = snapshot(env), cBefore = JSON.stringify(env.db().counters);
  var bad = salesDb(); bad.invoices.push({ id: "x'y", amount: 1 });
  importText(env, JSON.stringify(backupOf(bad)));
  assert.strictEqual(snapshot(env), before); assert.strictEqual(JSON.stringify(env.db().counters), cBefore);
  importText(env, '{"app":"other-app","db":{"quotes":[]}}'); assert.strictEqual(snapshot(env), before);
  importText(env, 'not json'); assert.strictEqual(snapshot(env), before);
});
t('rollback: when saving the imported data fails, the previous data AND counters come back exactly', function () {
  env.reset(); doImport(env, backupOf(salesDb()));
  var before = snapshot(env), co = JSON.stringify(env.run('CO'));
  var other = salesDb(); other.counters = { quote: 77, invoice: { '2026-27': 55 } }; other.quotes[0].qno = 'Q-0077'; other.customers = [{ id: 99, name: 'Other' }];
  importText(env, JSON.stringify(backupOf(other, { company: { name: 'Changed Co' } })));
  env.sb.__quotaFail = true;                                   // localStorage refuses every write
  env.run('moOk()');
  env.sb.__quotaFail = false;
  assert.strictEqual(snapshot(env), before, 'previous data must be restored exactly');
  assert.strictEqual(JSON.stringify(env.run('CO')), co, 'company profile restored');
  assert.ok(env.toasts.some(function (m) { return /Import failed/.test(m) && /restored/.test(m); }), env.toasts.join('|'));
});
t('rollback: when the Sales normaliser throws, the import fails and the previous data comes back', function () {
  env.reset(); doImport(env, backupOf(salesDb()));
  var before = snapshot(env);
  importText(env, JSON.stringify(backupOf(salesDb(), { company: { name: 'X' } })));
  env.run('var __norm = _normaliseSalesData; var __calls = 0; _normaliseSalesData = function () { if (++__calls === 1) throw new Error("boom"); return __norm(); };');
  env.run('moOk()');
  env.run('_normaliseSalesData = __norm;');
  assert.strictEqual(snapshot(env), before);
  assert.ok(env.toasts.some(function (m) { return /Import failed \(boom\)/.test(m); }), env.toasts.join('|'));
});
t('a restore round trip (export -> import into an empty company) keeps everything', function () {
  env.reset(); doImport(env, backupOf(salesDb()));
  var exported = JSON.parse(JSON.stringify(env.run('buildBackup()')));
  var before = snapshot(env);
  env.reset();
  doImport(env, exported);
  assert.strictEqual(snapshot(env), before);
});

/* ------------------------------------------------------------------ */
console.log('storage reads');
t('damaged storage is quarantined; __proto__ keys in stored JSON are ignored', function () {
  env.reset();
  env.sb.__store['ms_cc1_db'] = '{"brands":[{"id":"b1","n":"A","cat":"Primary","on":1}],"products":[],"__proto__":{"polluted":1},"x":{"__proto__":{"polluted5":1}}}';
  env.run('restoreDB()');
  assert.strictEqual({}.polluted, undefined); assert.strictEqual({}.polluted5, undefined);
  assert.strictEqual(env.db().brands.length, 1);
  env.sb.__store['ms_cc1_db'] = '{broken';
  env.run('restoreDB()');
  assert.ok(Object.keys(env.sb.__store).some(function (k) { return /^ms_cc1_db_corrupt_\d+$/.test(k); }));
});

t('validLogoDataUrl (for the logo upload): png/jpeg/webp by content only', function () {
  var f = env.run('validLogoDataUrl');
  assert.ok(f('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==')); assert.ok(f('data:image/jpeg;base64,/9j/4AAQSkZJRg==')); assert.ok(f('data:image/webp;base64,UklGRiQAAABXRUJQVlA4'));
  ['data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', PDF, 'data:image/png;base64,PGI+eDwvYj4=', 'javascript:alert(1)', 'https://x/y.png', '', null, 5].forEach(function (v) { assert.ok(!f(v), String(v)); });
});
console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

