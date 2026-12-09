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
var OK_ATTR = /^(class|style|id|value|placeholder|title|type|checked|selected|disabled|colspan|rowspan|label|inputmode|autocomplete|spellcheck|required|maxlength|rows|for|accept|min|max|step|name|width|height|viewbox|fill|stroke|stroke-width|stroke-linecap|stroke-linejoin|d|x|y|cx|cy|r|rx|ry|points|role|tabindex|aria-[a-z-]+|data-[a-z0-9-]+|onclick|onchange|oninput|onfocus|onblur|onpaste|onkeydown|scope|focusable)$/;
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
      if (!OK_ATTR.test(a.name) && !(a.name === 'href' && e.tag === 'a' && /^#[a-z-]+$/.test(a.value))) assert.fail(label + ': unexpected attribute "' + a.name + '" on <' + e.tag + '> (attribute breakout?): ' + a.value.slice(0, 120));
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
  sb.confirm = function (m) { confirms.push(String(m)); return true; };       // (tests set this to answer the question; the app asks through askConfirm, which reads it)
  sb.askConfirm = function (m, o, y, n) { if (typeof o === 'function') { n = y; y = o; } if (sb.confirm(m)) { if (y) y(); } else if (n) n(); };
  sb.prompt = function () { return null; };
  /* js/dialogs.js needs a real DOM: the callbacks follow the stubbed confirm() / prompt() */
  sb.askPrompt = function (m, d, o, v, c) { if (typeof o === 'function') { c = v; v = o; } var r = sb.prompt(m, d); if (r === null || r === undefined) { if (c) c(); } else if (v) v(String(r)); };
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
    grabLine(app, 'const _DEV_HOST'), grabFn(app, '_devHook'), grabFn(app, '_numOk'), grabLine(app, 'const esc '), grabLine(app, 'const fmt '), 'var fmtm = function (n) { return Number(n).toFixed(2); };', grabLine(app, 'const fd '),
    grabLine(app, 'const gP '), grabLine(app, 'const gB '), grabLine(app, 'const gPr '), grabLine(app, 'const gBom '), grabLine(app, 'const aB '),
    grabLine(app, 'var _lhOpen'), grabFn(app, 'lhTools'), grabFn(app, 'lhDrop'), grabFn(app, 'lhFilterLabel'), grabFn(app, 'lhFilter'), grabFn(app, 'lhWarn'), grabFn(app, 'catTag'), grabFn(app, 'tmplRate'), grabFn(app, 'tmplSource'), grabFn(app, 'tmplCost'), grabFn(app, 'tmplItemFromQuoteItem'), grabFn(app, 'coGstRate'), grabBlock(app, 'var ML = {', '\n};'),
    grabFn(app, '_ensureCounters'), grabLine(app, 'function _quotePrefix'), grabFn(app, '_normaliseSalesData'),
    grabFn(app, '_ckey'), grabLine(app, 'var DEFAULT_PRODUCT_CATS'),
    grabLine(app, 'let PAGE = ').replace(/^let /, 'var '),
    grabLine(app, 'const today ')
  ].join('\n'), 'app-extract');
  run([
    "var DB = { brands: [], products: [], boms: [], prices: {}, quotes: [], customers: [], purchases: [], pricelists: [], activity: [], counters: { quote: 0 }, cats: [] };",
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
    "var BLD = {}; function _serverMode() { return false; }"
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
    reset: function () { run("DB.brands=[];DB.products=[];DB.boms=[];DB.prices={};DB.quotes=[];DB.customers=[];DB.purchases=[];DB.pricelists=[];DB.activity=[];DB.counters={quote:0};DB.units=['Nos'];DB.product_cats=[];DB.bomGroups=['DCDB'];"); Object.keys(store).forEach(function (k) { delete store[k]; }); run("_loadedKey = null; _loadedStamp = null; _clearTabStale();"); toasts.length = 0; downloads.length = 0; confirms.length = 0; opened.length = 0; sb.__quotaFail = false; }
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
  env.run('plnSave(' + JSON.stringify([{ cat: P3, name: P2, spec: P4, unit: P6, bid: env.db().brands[0].id, code: P2, price: '12.5' }]) + ')');
  var db = env.db();
  assert.strictEqual(db.brands[0].n, P1); assert.strictEqual(db.brands[0].note, P2); assert.ok(U.isSafeId(db.brands[0].id), db.brands[0].id);
  assert.ok(db.product_cats.indexOf(P3) >= 0); assert.ok(db.units.indexOf(P6) >= 0);
  assert.strictEqual(db.products[0].n, P2); assert.ok(U.isSafeId(db.products[0].id));
  assert.ok(env.toasts.some(function (m) { return m.indexOf(P1) >= 0; }), 'toast shows the name (as text)');
  ['rMasters()'].forEach(function () { ['brands', 'cats', 'products', 'units'].forEach(function (tab) { env.run("mTab='" + tab + "'"); assertInert('after create ' + tab, env.run('rMasters()')); }); });
});
t('save customer with hostile fields: stored literally, valid id, screens inert', function () {
  env.reset(); env.run("openAddCustomer()");
  setVals(env, { 'c-name': P1, 'c-firm': P2, 'c-phone': '9876543210', 'c-email': P4, 'c-city': P5, 'c-addr': P6, 'c-notes': P1, 'c-tags': P2 + ',' + P3 });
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
    quotes: [], purchases: [], pricelists: [], bomGroups: ['DCDB'], product_cats: ['AC'], units: ['Nos']
  };
}
function backupOf(db, extra) { return Object.assign({ app: 'box-estimator', format: 2, db: db }, extra || {}); }
function importText(env, text) { env.run('processImportText(' + JSON.stringify(text) + ', "x.json")'); }
function canon(v) { if (Array.isArray(v)) return v.map(canon); if (v && typeof v === 'object') { var o = {}; Object.keys(v).sort().forEach(function (k) { o[k] = canon(v[k]); }); return o; } return v; }
function snapshot(env) { return JSON.stringify(canon(JSON.parse(JSON.stringify(env.run('(function(){ var o = {}; Object.keys(DB).forEach(function (k) { if (k !== "activity") o[k] = DB[k]; }); return o; })()'))))); }

t('malicious ids (every record type) are rejected with a message and nothing changes', function () {
  var bad = ["');alert(1);('", '"><img src=x onerror=1>', 'a b', 'x'.repeat(65), 'a.b', '', '__proto__', 'a/b'];
  ['brands', 'products', 'boms', 'customers', 'quotes', 'purchases', 'pricelists'].forEach(function (coll) {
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
t('an old "invoices" list in a backup is ignored silently (even with hostile ids) and never reaches DB', function () {
  env.reset();
  var db = goodDb(); db.invoices = [{ id: "');alert(1);('", amount: 1 }, { id: 7, no: 'INV/1', qid: 3, amount: 5 }];
  var res = U.validateBackup(JSON.stringify(backupOf(db)));
  assert.ok(res.ok, res.errors.join('|')); assert.strictEqual(res.data.db.invoices, undefined);
  assert.ok(!(res.warnings || []).some(function (w) { return /invoice/i.test(w); }), 'no warning');
  importText(env, JSON.stringify(backupOf(db))); env.run('moOk()');
  assert.strictEqual(env.db().invoices, undefined);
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
  var text = '{"app":"box-estimator","format":2,"db":{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted2":1}},"brands":[{"id":"b1","n":"A","cat":"Primary","on":1,"__proto__":{"polluted3":1}}],"products":[],"boms":[],"prices":{"__proto__":5},"customers":[{"id":1,"name":"R","constructor":{"x":1},"extra":{"__proto__":{"polluted4":1}}}]}}';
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
console.log('backup export / import keeps the Sales trail (purchases, counters); old invoices are ignored');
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
    invoices: [{ id: 20, invno: 'INV/2026-27/0004', qid: 10, amount: 1000, status: 'Paid', paidAmt: 1000, date: '2026-04-10' }],   // an old backup: ignored on import
    purchases: [{ id: 30, qid: 10, qno: 'Q-0007', items: [] }],
    pricelists: [], counters: { quote: 9, invoice: { '2026-27': 4 } },
    bomGroups: ['DCDB'], product_cats: ['AC'], units: ['Nos']
  };
}
function doImport(env, obj) { importText(env, JSON.stringify(obj)); env.run('moOk()'); }

t('export contains purchases and counters (even for an empty company) and no invoices', function () {
  env.reset();
  var b = env.run('buildBackup()');
  assert.ok(Array.isArray(b.db.purchases) && Array.isArray(b.db.quotes)); assert.strictEqual(b.db.invoices, undefined);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(b.db.counters)), { quote: 0 });
  env.reset(); doImport(env, backupOf(salesDb()));
  b = env.run('buildBackup()');
  assert.strictEqual(b.db.invoices, undefined); assert.strictEqual(b.db.purchases.length, 1);
  assert.strictEqual(b.db.counters.quote, 9); assert.strictEqual(b.db.counters.invoice, undefined);
  assert.ok(env.downloads.length >= 1);
});
t('import runs the Sales normaliser: statuses lowercase, invoices and the invoice counter ignored', function () {
  env.reset(); doImport(env, backupOf(salesDb()));
  var d = env.db();
  assert.deepStrictEqual(d.quotes.map(function (q) { return q.status; }), ['won', 'sent', 'draft']);
  assert.strictEqual(d.invoices, undefined);
  assert.strictEqual(d.purchases.length, 1);
  assert.strictEqual(d.counters.quote, 9); assert.strictEqual(d.counters.invoice, undefined);
  var db = salesDb(); db.quotes[0].status = 'Invoiced'; db.quotes[1].status = 'paid';
  env.reset(); doImport(env, backupOf(db));
  assert.deepStrictEqual(env.db().quotes.map(function (q) { return q.status; }), ['won', 'won', 'draft'], 'old invoiced / paid quotes read as won');
});
t('counters per prefix (quote + quoteBy) survive an import; an invoice counter is dropped', function () {
  var db = salesDb(); db.counters = { quote: 9, quoteBy: { Q: 9, MS: 3 }, invoice: { '2026-27': 4 } };
  env.reset(); doImport(env, backupOf(db));
  var c = env.db().counters;
  assert.strictEqual(c.quote, 9); assert.deepStrictEqual(c.quoteBy, { Q: 9, MS: 3 }); assert.strictEqual(c.invoice, undefined);
  db = salesDb(); db.counters = { quote: 2, quoteBy: { Q: 2 }, invoice: { '2026-27': 1 } };
  env.reset(); doImport(env, backupOf(db));
  assert.strictEqual(env.run('SalesUtils.nextQuoteNo(DB.counters.quote, DB.quotes, "Q").no'), 'Q-0010', 'the next quote number never reuses a number in the file');
  db = salesDb(); db.counters = { quote: 50, quoteBy: { Q: 50 }, invoice: { '2026-27': 40, '2025-26': 12 } };
  env.reset(); doImport(env, backupOf(db));
  assert.strictEqual(env.db().counters.quote, 50); assert.strictEqual(env.db().counters.invoice, undefined);
  db = salesDb(); delete db.counters;
  env.reset(); doImport(env, backupOf(db));
  assert.strictEqual(env.db().counters.invoice, undefined);
  assert.strictEqual(env.run('SalesUtils.nextQuoteNo(DB.counters.quote, DB.quotes, "Q").no'), 'Q-0010');
});
t('an old single quote counter is mapped to the BACKUP company prefix (quoteBy), via _ensureCounters', function () {
  var db = salesDb(); db.quotes.forEach(function (q) { q.qno = q.qno.replace('Q-', 'EST-'); }); db.counters = { quote: 9 };
  env.reset(); doImport(env, backupOf(db, { company: { quotePrefx: 'EST' } }));
  var c = env.db().counters;
  assert.deepStrictEqual(c.quoteBy, { EST: 9 }); assert.strictEqual(c.quote, 9);
  assert.strictEqual(env.run('SalesUtils.nextQuoteNo(DB.counters.quote, DB.quotes, "EST").no'), 'EST-0010');
});

t('malformed counters are cleaned (only whole numbers; odd names dropped)', function () {
  var db = salesDb(); db.counters = { quote: '12', invoice: { '2026-27': 'x', '2025-26': 3.5, '2024-25': 7 }, '<img>': 5, nested: { a: 1 }, neg: -3 };
  var res = U.validateBackup(JSON.stringify(backupOf(db)));
  assert.ok(res.ok, res.errors.join('|'));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(res.data.db.counters)), { quote: 12 });
  db.counters = { quote: 1, invoice: 5 };
  res = U.validateBackup(JSON.stringify(backupOf(db)));
  assert.ok(res.ok); assert.deepStrictEqual(JSON.parse(JSON.stringify(res.data.db.counters)), { quote: 1 });
  db.counters = { quote: 4, quoteBy: { Q: 4, MS: '7', '<b>': 1, X: -1, Y: 1.5 }, invoice: {} };
  res = U.validateBackup(JSON.stringify(backupOf(db)));
  assert.ok(res.ok); assert.deepStrictEqual(JSON.parse(JSON.stringify(res.data.db.counters)), { quote: 4, quoteBy: { Q: 4, MS: 7 } });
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
  db.purchases = [{ id: 30, qid: 10, qno: 'Q-0008', items: [] }, { id: 30, qid: 10, qno: 'Q-0007', items: [] }];
  db.pricelists = [{ id: 'pl1', name: 'A', prices: {}, assignedTo: 3 }];
  var res = U.validateBackup(JSON.stringify(backupOf(db)));
  assert.ok(res.ok, res.errors.join('|'));
  var d = res.data.db;
  assert.strictEqual(new Set(d.customers.map(function (c) { return String(c.id); })).size, 2, 'customer ids unique');
  assert.strictEqual(new Set(d.quotes.map(function (c) { return String(c.id); })).size, 3, 'quote ids unique');
  assert.strictEqual(new Set(d.purchases.map(function (c) { return String(c.id); })).size, 2, 'purchase ids unique');
  d.customers.forEach(function (c) { assert.ok(U.isSafeId(c.id)); });
  var qByNo = {}; d.quotes.forEach(function (q) { qByNo[q.qno] = q; });
  var cByName = {}; d.customers.forEach(function (c) { cByName[c.name] = c; });
  assert.strictEqual(String(qByNo['Q-0007'].customerId), String(cByName['Ravi'].id));
  assert.strictEqual(String(qByNo['Q-0008'].customerId), String(cByName['Mohan'].id), 'Mohan quote follows the re-id\'d Mohan');
  assert.strictEqual(String(qByNo['Q-0009'].customerId), String(cByName['Ravi'].id));
  assert.strictEqual(String(d.purchases[0].qid), String(qByNo['Q-0008'].id)); assert.strictEqual(String(d.purchases[1].qid), String(qByNo['Q-0007'].id));
  assert.strictEqual(String(d.pricelists[0].assignedTo), String(d.customers[0].id), 'no hint: stays with the first record');
  assert.ok(res.warnings.some(function (w) { return /re-pointed/.test(w); }));
  // and the same through the real import path
  env.reset(); doImport(env, backupOf(db));
  assert.strictEqual(env.db().quotes.length, 3);
});
t('link fields that are not valid ids are removed (never reach a sink); unknown quote links are warned', function () {
  var db = salesDb(); db.purchases[0].qid = 999; db.quotes[0].customerId = '<img src=x>';
  var res = U.validateBackup(JSON.stringify(backupOf(db)));
  assert.ok(res.ok, res.errors.join('|'));
  assert.strictEqual(res.data.db.quotes[0].customerId, undefined);
  assert.ok(res.warnings.some(function (w) { return /refer to a quote that is not in this file/.test(w); }));
});
t('all-or-nothing: a rejected file changes nothing (data, counters, activity untouched)', function () {
  env.reset(); doImport(env, backupOf(salesDb()));
  var before = snapshot(env), cBefore = JSON.stringify(env.db().counters);
  var bad = salesDb(); bad.purchases.push({ id: "x'y", items: [] });
  importText(env, JSON.stringify(backupOf(bad)));
  assert.strictEqual(snapshot(env), before); assert.strictEqual(JSON.stringify(env.db().counters), cBefore);
  importText(env, '{"app":"other-app","db":{"quotes":[]}}'); assert.strictEqual(snapshot(env), before);
  importText(env, 'not json'); assert.strictEqual(snapshot(env), before);
});
t('rollback: when saving the imported data fails, the previous data AND counters come back exactly', function () {
  env.reset(); doImport(env, backupOf(salesDb()));
  var before = snapshot(env), co = JSON.stringify(env.run('CO'));
  var other = salesDb(); other.counters = { quote: 77 }; other.quotes[0].qno = 'Q-0077'; other.customers = [{ id: 99, name: 'Other' }];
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
  assert.ok(env.toasts.some(function (m) { return /Import failed/.test(m) && /restored/.test(m); }), env.toasts.join('|'));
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
/* ------------------------------------------------------------------ */
console.log('persistence: two tabs, quota failure, quarantine, company isolation');
var APP = read('js/app.js');
var KEY1 = 'ms_cc1_db', KEY2 = 'ms_cc2_db';
function bigDb() { return { brands: [{ id: 'b1', n: 'A', cat: 'Primary', on: 1 }], products: [{ id: 'p1', n: 'MCB', cat: 'AC', unit: 'Nos', on: 1 }] }; }
function seedStore(env, key, obj) { env.sb.__store[key] = typeof obj === 'string' ? obj : JSON.stringify(obj); }
function corruptKeys(env, prefix) { return Object.keys(env.sb.__store).filter(function (k) { return k.indexOf(prefix + '_corrupt_') === 0; }); }

t('two tabs on one company: the stale tab does NOT write, flags itself, and a reload picks up the other tab\'s data', function () {
  env.reset(); seedStore(env, KEY1, Object.assign(bigDb(), { _v: 2, _savedAt: '2026-10-14T09:00:00.000Z', _rev: 'r0' }));
  env.run('restoreDB()'); assert.strictEqual(env.run('isTabStale()'), false);
  env.run("DB.brands[0].n = 'A edited in tab 1'"); assert.strictEqual(env.run('persistDB()'), true);
  var mine = env.sb.__store[KEY1];
  assert.ok(/"_rev":"[^"]+"\s*}\s*$/.test(mine), 'revision is the last field');
  /* tab 2 saves: same company, new revision */
  var other = JSON.parse(mine); other.brands[0].n = 'edited in TAB 2'; other._rev = 'tab2~x'; other._savedAt = '2026-10-14T09:05:00.000Z';
  seedStore(env, KEY1, other); var theirs = env.sb.__store[KEY1];
  env.run("DB.brands[0].n = 'A edited again in tab 1'");
  assert.strictEqual(env.run('persistDB()'), false);
  assert.strictEqual(env.sb.__store[KEY1], theirs, 'the stale tab must not overwrite');
  assert.strictEqual(env.run('isTabStale()'), true);
  assert.strictEqual(env.run('persistDB()'), false); assert.strictEqual(env.sb.__store[KEY1], theirs, 'and it stays blocked');
  assert.strictEqual(env.run('tabConflictNow()'), true);
  env.run('restoreDB()');                                                                    // "Reload"
  assert.strictEqual(env.run('isTabStale()'), false);
  assert.strictEqual(env.db().brands[0].n, 'edited in TAB 2');
  env.run("DB.brands[0].n = 'A, after reload'"); assert.strictEqual(env.run('persistDB()'), true);
  assert.strictEqual(JSON.parse(env.sb.__store[KEY1]).brands[0].n, 'A, after reload');
});
t('two tabs: a blob created or removed by the other tab counts too; an old blob without _rev still compares by _savedAt', function () {
  env.reset(); env.run('restoreDB()');                                                      // nothing stored: loaded = none
  seedStore(env, KEY1, Object.assign(bigDb(), { _v: 2, _savedAt: 'T1', _rev: 'x' }));      // tab 2 created the data
  assert.strictEqual(env.run('persistDB()'), false); assert.strictEqual(env.run('isTabStale()'), true);
  env.reset(); seedStore(env, KEY1, Object.assign(bigDb(), { _v: 2, _savedAt: 'T1' })); env.run('restoreDB()');
  assert.strictEqual(env.run('persistDB()'), true);                                          // legacy stamp T1 matched, then a _rev is written
  delete env.sb.__store[KEY1];                                                               // tab 2 cleared the data
  assert.strictEqual(env.run('persistDB()'), false); assert.strictEqual(env.run('isTabStale()'), true);
});
t('storage event: only this company\'s db key, only a different revision; our own echo and other keys do nothing', function () {
  env.reset(); seedStore(env, KEY1, Object.assign(bigDb(), { _v: 2, _savedAt: 'T0', _rev: 'r0' })); env.run('restoreDB()');
  env.run("_onStorageEvent({ key: 'ms_users', newValue: 'x' })"); env.run("_onStorageEvent({ key: 'ms_cc2_db', newValue: '{\"_rev\":\"zz\"}' })");
  env.run("_onStorageEvent({ key: '" + KEY1 + "', newValue: " + JSON.stringify(env.sb.__store[KEY1]) + " })");       // same revision
  assert.strictEqual(env.run('isTabStale()'), false);
  env.run("_onStorageEvent({ key: '" + KEY1 + "', newValue: " + JSON.stringify(JSON.stringify({ a: 1, _v: 2, _savedAt: 'T9', _rev: 'other' })) + " })");
  assert.strictEqual(env.run('isTabStale()'), true);
  env.run('restoreDB()'); assert.strictEqual(env.run('isTabStale()'), false);
  env.run("_onStorageEvent({ key: null, newValue: null })");                                  // storage cleared elsewhere
  assert.strictEqual(env.run('isTabStale()'), true);
  env.run('restoreDB()');
});
t('quota failure: persistDB says false, keeps the previous blob, and the tab is NOT marked stale; it saves again when space is back', function () {
  env.reset(); seedStore(env, KEY1, Object.assign(bigDb(), { _v: 2, _savedAt: 'T0', _rev: 'r0' })); env.run('restoreDB()');
  var before = env.sb.__store[KEY1];
  env.sb.__quotaFail = true; env.run("DB.brands[0].n = 'will not fit'");
  assert.strictEqual(env.run('persistDB()'), false);
  env.sb.__quotaFail = false;
  assert.strictEqual(env.sb.__store[KEY1], before); assert.strictEqual(env.run('isTabStale()'), false);
  assert.ok(env.toasts.some(function (m) { return /storage is full/i.test(m); }), env.toasts.join('|'));
  assert.strictEqual(env.run('persistDB()'), true); assert.strictEqual(JSON.parse(env.sb.__store[KEY1]).brands[0].n, 'will not fit');
});
t('corrupt blob: reloading three times leaves exactly ONE _corrupt copy, the original is moved, and saving works afterwards', function () {
  env.reset(); seedStore(env, KEY1, '{"brands":[{"id":"b1"'); var raw = env.sb.__store[KEY1];
  assert.strictEqual(env.run('restoreDB()'), false);
  assert.strictEqual(env.sb.__store[KEY1], undefined, 'moved, not copied');
  assert.strictEqual(corruptKeys(env, KEY1).length, 1); assert.strictEqual(env.sb.__store[corruptKeys(env, KEY1)[0]], raw);
  env.run('restoreDB()'); env.run('restoreDB()');
  assert.strictEqual(corruptKeys(env, KEY1).length, 1);
  assert.strictEqual(env.db().brands.length, 0);
  assert.strictEqual(env.run('persistDB()'), true); assert.ok(JSON.parse(env.sb.__store[KEY1]));
  /* the same damage again: the identical copy is reused */
  seedStore(env, KEY1, raw); env.run('restoreDB()'); assert.strictEqual(corruptKeys(env, KEY1).length, 1);
  /* a DIFFERENT damaged blob gets its own copy (also when it happens in the same millisecond) */
  seedStore(env, KEY1, '{"other":'); env.run('restoreDB()'); assert.strictEqual(corruptKeys(env, KEY1).length, 2);
  assert.strictEqual(env.run('isTabStale()'), false);
});
t('corrupt blob: when the copy cannot be written the original stays and saving is disabled for it', function () {
  env.reset(); seedStore(env, KEY1, '{broken'); env.sb.__quotaFail = true;
  assert.strictEqual(env.run('restoreDB()'), false);
  env.sb.__quotaFail = false;
  assert.strictEqual(env.sb.__store[KEY1], '{broken'); assert.strictEqual(corruptKeys(env, KEY1).length, 0);
  assert.strictEqual(env.run('persistDB()'), false); assert.strictEqual(env.sb.__store[KEY1], '{broken');
  assert.strictEqual(env.run('isTabStale()'), false);
  env.run("_storageBlocked = {}");
});
t('stored JSON of the wrong shape ([] / null / a string / a number) is quarantined like damage, not silently overwritten', function () {
  ['[]', 'null', '"text"', '42', '[1,2]'].forEach(function (bad) {
    env.reset(); seedStore(env, KEY1, bad);
    assert.strictEqual(env.run('restoreDB()'), false, bad);
    assert.strictEqual(env.sb.__store[KEY1], undefined, bad); assert.strictEqual(corruptKeys(env, KEY1).length, 1, bad);
    assert.strictEqual(env.sb.__store[corruptKeys(env, KEY1)[0]], bad);
  });
  /* the global user / company lists are never removed (a missing list means "first run"), but no second copy is made either */
  env.reset(); seedStore(env, 'ms_users', '{broken');
  env.run("readJSONKey('ms_users', 'array')"); env.run("readJSONKey('ms_users', 'array')");
  assert.strictEqual(env.sb.__store['ms_users'], '{broken'); assert.strictEqual(corruptKeys(env, 'ms_users').length, 1);
  seedStore(env, 'ms_users', '{}'); env.run("readJSONKey('ms_users', 'array')");
  assert.strictEqual(corruptKeys(env, 'ms_users').length, 2);            // an object where the list belongs: damaged
});
t('company switch: each company has its own blob and its own revision; nothing leaks, a conflict in one does not block the other', function () {
  env.reset();
  seedStore(env, KEY1, Object.assign({ brands: [{ id: 'b1', n: 'Company ONE brand', cat: 'Primary', on: 1 }], products: [] }, { _v: 2, _savedAt: 'T0', _rev: 'a1' }));
  seedStore(env, KEY2, Object.assign({ brands: [{ id: 'b2', n: 'Company TWO brand', cat: 'Primary', on: 1 }], products: [] }, { _v: 2, _savedAt: 'T0', _rev: 'b1' }));
  env.run('restoreDB()'); assert.deepStrictEqual(env.db().brands.map(function (b) { return b.n; }), ['Company ONE brand']);
  env.run("DB.brands[0].n = 'ONE edited'"); assert.strictEqual(env.run('persistDB()'), true);
  env.run("CURRENT_COMPANY_ID = 'c2'"); env.run('restoreDB()');
  assert.deepStrictEqual(env.db().brands.map(function (b) { return b.n; }), ['Company TWO brand']);
  env.run("DB.brands[0].n = 'TWO edited'"); assert.strictEqual(env.run('persistDB()'), true);
  assert.strictEqual(JSON.parse(env.sb.__store[KEY1]).brands[0].n, 'ONE edited'); assert.strictEqual(JSON.parse(env.sb.__store[KEY2]).brands[0].n, 'TWO edited');
  /* tab 2 changes company ONE while this tab works in company TWO: no conflict here */
  var o = JSON.parse(env.sb.__store[KEY1]); o._rev = 'other'; seedStore(env, KEY1, o);
  env.run("_onStorageEvent({ key: '" + KEY1 + "', newValue: " + JSON.stringify(env.sb.__store[KEY1]) + " })");
  assert.strictEqual(env.run('isTabStale()'), false); assert.strictEqual(env.run('persistDB()'), true);
  /* back to company ONE: the stale revision is gone with the reload */
  env.run("CURRENT_COMPANY_ID = 'c1'"); env.run('restoreDB()');
  assert.strictEqual(env.run('isTabStale()'), false); assert.strictEqual(env.db().brands[0].n, 'ONE edited');
  assert.strictEqual(env.run('persistDB()'), true);
  /* a stale tab that switches company is clean in the new company */
  var o2 = JSON.parse(env.sb.__store[KEY1]); o2._rev = 'again'; seedStore(env, KEY1, o2);
  assert.strictEqual(env.run('persistDB()'), false); assert.strictEqual(env.run('isTabStale()'), true);
  env.run("CURRENT_COMPANY_ID = 'c2'"); env.run('restoreDB()');
  assert.strictEqual(env.run('isTabStale()'), false); assert.strictEqual(env.run('persistDB()'), true);
  env.run("CURRENT_COMPANY_ID = 'c1'");
});
t('a product with no category is shown under Uncategorised after load and in the Price Matrix groups', function () {
  env.reset(); seedStore(env, KEY1, Object.assign({ brands: [{ id: 'b1', n: 'A', cat: 'Primary', on: 1 }], products: [{ id: 'p1', n: 'No cat', unit: 'Nos', on: 1 }, { id: 'p2', n: 'Blank cat', cat: '  ', unit: 'Nos', on: 1 }] }, { _v: 2, _savedAt: 'T0' }));
  env.run('restoreDB()');
  var d = env.db();
  assert.deepStrictEqual(d.products.map(function (p) { return p.cat; }), ['Uncategorised', 'Uncategorised']);
  assert.ok(d.product_cats.indexOf('Uncategorised') >= 0);
  env.run("DB.products[0].cat = ''");                                                       // e.g. a record that skipped the migration
  assert.ok(env.run('_catsAll()').indexOf('Uncategorised') >= 0);
  var html = env.run('_pmBodyHtml()'); assert.ok(/No cat/.test(html) && /Uncategorised/i.test(html));
  env.run('addPriceMo()'); assert.ok(/No cat/.test(env.run("document.getElementById('mo-b').innerHTML")), 'Add Price lists the product');
  env.run('closeMo()');
});
t('Price Matrix paste: empty cells leave prices alone, values past the table are counted and reported', function () {
  env.reset(); env.run("DB.brands=[{id:'b1',n:'A',cat:'Primary',on:1},{id:'b2',n:'B',cat:'Primary',on:1}]; DB.products=[{id:'p1',n:'P1',cat:'AC',unit:'Nos',on:1},{id:'p2',n:'P2',cat:'AC',unit:'Nos',on:1}]; DB.prices={b1_p1:10,b2_p1:20,b1_p2:30,b2_p2:40}; DB.product_cats=['AC'];");
  /* fake table: header + 2 product rows, each with a name cell + 2 price inputs */
  var inputs = {};
  function cell(bid, pid) { var inp = { dataset: { b: bid, p: pid }, value: '', closest: function () { return null; } }; inputs[bid + '_' + pid] = inp; return { querySelector: function () { return inp; } }; }
  var rows = [{ cells: [{}, {}, {}] }, { cells: [{ querySelector: function () { return null; } }, cell('b1', 'p1'), cell('b2', 'p1')] }, { cells: [{ querySelector: function () { return null; } }, cell('b1', 'p2'), cell('b2', 'p2')] }];
  var tr = { rowIndex: 1 }, td = { cellIndex: 1 }, tbl = { rows: rows };
  var el = { closest: function (s) { return s === 'table' ? tbl : s === 'tr' ? tr : s === 'td' ? td : null; } };
  var txt = '99\t\n\t88\n77\t66\n55\t44\t33\n';            // r1: 99, (empty) | r2: (empty), 88 | r3: past the last row | r4: past the end too
  env.sb.__pasteText = txt;
  env.run("window.clipboardData = { getData: function () { return window.__pasteText; } }");
  env.sb.__ev = { preventDefault: function () {} }; env.sb.__el = el;
  env.run('pmPaste(__ev, __el)');
  var p = env.db().prices;
  assert.strictEqual(p.b1_p1, 99); assert.strictEqual(p.b2_p1, 20, 'empty pasted cell must not delete a price');
  assert.strictEqual(p.b1_p2, 30, 'empty pasted cell must not delete a price'); assert.strictEqual(p.b2_p2, 88);
  var msg = env.toasts[env.toasts.length - 1];
  assert.ok(/2 empty cells left unchanged/.test(msg), msg); assert.ok(/5 values did not fit/.test(msg) && /NOT pasted/.test(msg), msg);
});

/* ------------------------------------------------------------------ */
console.log('role guards (admin / manager / user)');
function asRole(env, role) {
  env.run(grabFn(APP, '_userCan'));
  env.run('CURRENT_USER = ' + (role ? JSON.stringify({ id: 'u-' + role, name: role, role: role }) : 'null') + ';');
}
function openUp(env) { env.run('function _userCan() { return true; }'); env.run("CURRENT_USER = { id: 'u1', name: 'Admin', role: 'admin' };"); }
function seedMasters(env) {
  env.reset();
  env.run("DB.brands=[{id:'b1',n:'Used brand',cat:'Primary',on:1},{id:'b2',n:'Spare brand',cat:'Primary',on:1}]; DB.products=[{id:'p1',n:'Used prod',cat:'AC',unit:'Nos',on:1},{id:'p2',n:'Spare prod',cat:'Spare cat',unit:'Kg',on:1}];" +
    " DB.boms=[{id:'t1',n:'Tmpl',cat:'DCDB',items:[{pid:'p1',bid:'b1',qty:1}]}]; DB.prices={b1_p1:100,b2_p2:5}; DB.product_cats=['AC','Spare cat','Empty cat']; DB.units=['Nos','Kg','Spare unit']; DB.bomGroups=['DCDB','Spare group'];" +
    " DB.customers=[{id:'c1',name:'Cust One',notes:'n1',phone:'123'}]; DB.pricelists=[{id:'pl1',name:'List',prices:{b1_p1:1},status:'active'}]; DB.quotes=[];");
}
function dbString(env) { return JSON.stringify(canon(env.db())); }
var CALLS = [
  ['setPrice', "setPrice('b1','p1','55')", 'edit'], ['brandEdit', "brandEdit('b1','n','Renamed',{value:''})", 'edit'], ['prodEdit', "prodEdit('p1','n','Renamed',{value:''})", 'edit'],
  ['cloneBom', "cloneBom('t1')", 'edit'], ['plBulkClearPrices', "_plSel = new Set(['p1']); plBulkClearPrices()", 'edit'],
  ['delBrand', "delBrand('b2')", 'delete'], ['delProd', "delProd('p2')", 'delete'], ['delCat', "delCat('Empty cat')", 'delete'], ['delUnit', "delUnit('Spare unit')", 'delete'],
  ['bomGroupDelete', "bomGroupDelete(1)", 'delete'], ['delBomTmpl', "delBomTmpl('t1')", 'delete'], ['deletePricelistTpl', "deletePricelistTpl('pl1')", 'delete'], ['deleteCustomer', "deleteCustomer('c1')", 'delete']
];
t('every mutating Masters / Price List / Customer function checks the role at the top: user cannot edit or delete, manager edits but cannot delete, admin does both', function () {
  CALLS.forEach(function (c) {
    ['user', 'manager', 'admin'].forEach(function (role) {
      seedMasters(env); asRole(env, role);
      var before = dbString(env);
      try { env.run(c[1]); } catch (e) { throw new Error(c[0] + ' as ' + role + ' threw: ' + e.message); }
      var changed = dbString(env) !== before;
      var allowed = role === 'admin' || (role === 'manager' && c[2] === 'edit');
      assert.strictEqual(changed, allowed, c[0] + ' as ' + role + ': ' + (changed ? 'changed data' : 'did not change data'));
      env.run('closeMo()');
    });
  });
  openUp(env);
});
t('dialogs that start an edit (add brand / category / unit / product / BOM template / group / price / pricelist / customer pricelist) do not open for role user', function () {
  ['addBrand()', 'addCat()', 'addUnit()', 'addProduct()', 'openBomBuilder(null)', "openBomBuilder('t1')", 'openBomGroupManager()', 'addPriceMo()', 'savePricelistTpl()', "editPricelistTpl('pl1')", "loadPricelistTpl('pl1')", 'openAddProductMo(null)', "openEditProductPrice('p1')", 'openCustomerPricelist()', 'saveBomAsTemplate()'].forEach(function (call) {
    seedMasters(env); env.run('closeMo()'); asRole(env, 'user');
    try { env.run(call); } catch (e) { throw new Error(call + ' as user threw: ' + e.message); }
    assert.strictEqual(env.dlg(), null, call + ' opened a dialog for role user');
    asRole(env, 'manager'); env.run('closeMo()');
    try { env.run(call); } catch (e) { /* needs more of the app than the harness has (saveBomAsTemplate): the user case above is what matters */ }
  });
  openUp(env);
});
t('exports (masters CSV, price matrix, customers, pricelist, template, bulk) are refused for role user and work for manager / admin; backup export / import is admin only', function () {
  var exps = ["exportMastersCSV('prices')", "exportMastersCSV('brands')", "downloadMastersTemplate('products')", 'exportPriceCSV()', 'exportCustomersCSV()', 'exportPricelistCSV()', "exportTplCSV('pl1')", "_plSel = new Set(['p1']); plBulkExport()"];
  exps.forEach(function (call) {
    ['user', 'manager', 'admin'].forEach(function (role) {
      seedMasters(env); asRole(env, role); var n = env.downloads.length;
      try { env.run(call); } catch (e) { throw new Error(call + ' as ' + role + ': ' + e.message); }
      assert.strictEqual(env.downloads.length > n, role !== 'user', call + ' as ' + role);
    });
  });
  ['user', 'manager', 'admin'].forEach(function (role) {
    seedMasters(env); asRole(env, role); var n = env.downloads.length;
    env.run('exportAllDataJSON()'); assert.strictEqual(env.downloads.length > n, role === 'admin', 'exportAllDataJSON as ' + role);
    var text = JSON.stringify(backupOf(goodDb()));
    var before = dbString(env); env.run('processImportText(' + JSON.stringify(text) + ', "x.json")');
    assert.strictEqual(env.dlg() !== null, role === 'admin', 'import dialog as ' + role); env.run('closeMo()');
    if (role !== 'admin') { env.run('_pendingImport = ' + JSON.stringify(U.validateBackup(text).data)); env.run('_applyImportPending("x.json")'); assert.strictEqual(dbString(env), before, 'applying a backup as ' + role); }
    env.run("importMastersCSV('brands')");
    env.run("_previewMastersCsv('brands', 'name\\nNew brand\\n', 'x.csv')");
    assert.strictEqual(env.dlg() !== null, role !== 'user', 'CSV preview as ' + role); env.run('closeMo()');
    if (role === 'user') { env.run("_mastersCsvPending = { kind: 'brands', next: " + JSON.stringify({ brands: [], products: [], boms: [], prices: {}, product_cats: [], bomGroups: [], units: ['Nos'] }) + " }"); before = dbString(env); env.run('_applyMastersCsv()'); assert.strictEqual(dbString(env), before, 'CSV apply as user'); }
    env.run("downloadSideCopy('ms_cc1_db_corrupt_1')"); env.run("deleteSideCopy('ms_cc1_db_corrupt_1')");
  });
  openUp(env);
});
t('side copies: only listed safety copies can be downloaded or deleted, and only by the admin', function () {
  seedMasters(env); asRole(env, 'admin');
  env.sb.__store['ms_cc1_db_corrupt_5'] = 'x'; env.sb.__store['ms_users'] = '[1]';
  env.run("deleteSideCopy('ms_users')"); assert.strictEqual(env.sb.__store['ms_users'], '[1]', 'an unrelated key must never be deleted');
  asRole(env, 'manager'); env.run("deleteSideCopy('ms_cc1_db_corrupt_5')"); assert.strictEqual(env.sb.__store['ms_cc1_db_corrupt_5'], 'x');
  asRole(env, 'admin'); env.run("deleteSideCopy('ms_cc1_db_corrupt_5')"); assert.strictEqual(env.sb.__store['ms_cc1_db_corrupt_5'], undefined);
  openUp(env);
});
t('role user and customers: may add, may change the notes of an existing customer, nothing else; manager edits; only admin deletes', function () {
  seedMasters(env); asRole(env, 'user');
  env.run('openAddCustomer()'); assert.ok(env.dlg(), 'user can open the add dialog');
  setVals(env, { 'c-name': 'New by user', 'c-notes': 'hello' }); env.run('moOk()');
  assert.deepStrictEqual(env.db().customers.map(function (c) { return c.name; }), ['New by user', 'Cust One']);
  env.run("openEditCustomer('c1')");
  setVals(env, { 'c-name': 'HACKED NAME', 'c-phone': '9999999999', 'c-notes': 'only this may change' }); env.run('moOk()');
  var c1 = env.db().customers.filter(function (c) { return c.id === 'c1'; })[0];
  assert.strictEqual(c1.name, 'Cust One'); assert.strictEqual(c1.phone, '123'); assert.strictEqual(c1.notes, 'only this may change');
  env.run("deleteCustomer('c1')"); assert.strictEqual(env.db().customers.length, 2);
  asRole(env, 'manager'); env.run("openEditCustomer('c1')"); setVals(env, { 'c-name': 'Cust One (manager)', 'c-phone': '5555555555' }); env.run('moOk()');
  c1 = env.db().customers.filter(function (c) { return c.id === 'c1'; })[0]; assert.strictEqual(c1.name, 'Cust One (manager)'); assert.strictEqual(c1.phone, '5555555555');
  env.run("deleteCustomer('c1')"); assert.strictEqual(env.db().customers.length, 2, 'manager cannot delete');
  asRole(env, 'admin'); env.run("deleteCustomer('c1')"); assert.strictEqual(env.db().customers.length, 1);
  openUp(env);
});
t('page matrix: role user has no Price Matrix, Masters, Price List, Purchase or admin pages; manager has everything but the admin pages; admin everything', function () {
  env.run(grabLine(APP, 'var MASTERS_PAGES')); env.run(grabFn(APP, '_pageAllowed'));
  var pages = ['dash', 'build', 'quotes', 'customers', 'profile', 'price', 'masters', 'pricelist', 'purchase', 'users', 'companies', 'settings'];
  var want = {
    user: ['dash', 'build', 'quotes', 'customers', 'profile'],
    manager: ['dash', 'build', 'quotes', 'customers', 'profile', 'price', 'masters', 'pricelist', 'purchase'],
    admin: pages
  };
  Object.keys(want).forEach(function (role) {
    asRole(env, role);
    var got = pages.filter(function (pg) { return env.run('_pageAllowed(' + JSON.stringify(pg) + ')'); });
    assert.deepStrictEqual(got, want[role], role);
  });
  asRole(env, null); assert.strictEqual(env.run("_pageAllowed('price')"), false); assert.strictEqual(env.run("_pageAllowed('masters')"), false);
  asRole(env, 'weird'); assert.strictEqual(env.run("_pageAllowed('masters')"), false);              // unknown role = user
  asRole(env, 'user'); assert.strictEqual(env.run("_userCan('view_cost')"), false); assert.strictEqual(env.run("_userCan('edit_masters')"), false);
  asRole(env, 'manager'); assert.deepStrictEqual(['view_cost', 'edit_masters', 'delete_masters', 'manage_users', 'delete_company'].map(function (a) { return env.run('_userCan(' + JSON.stringify(a) + ')'); }), [true, true, false, false, false]);
  asRole(env, 'admin'); assert.deepStrictEqual(['view_cost', 'edit_masters', 'delete_masters', 'manage_users', 'delete_company'].map(function (a) { return env.run('_userCan(' + JSON.stringify(a) + ')'); }), [true, true, true, true, true]);
  openUp(env);
});

/* ------------------------------------------------------------------ */
console.log('customer <-> quote link through useCustomer and saveQuote');
function sqEnv() {
  env.reset(); openUp(env);
  env.run([
    grabFn(APP, '_eqId'), grabFn(APP, '_byId'), grabFn(APP, 'numOr'), grabFn(APP, '_nowIso'), grabFn(APP, 'zeroRateItems'), grabFn(APP, 'bomsForTotals'), grabFn(APP, 'totalsOpts'),
    grabFn(APP, '_afterQuoteSaved'), grabFn(APP, 'rowEmpty'), grabFn(APP, 'dropEmptyRows'), grabFn(APP, 'unfinishedRow'), grabFn(APP, 'saveQuote'), grabFn(APP, '_saveQuoteStep2'), grabFn(APP, '_saveQuoteFinish'), grabFn(APP, 'editQ'), grabFn(APP, '_openQuoteInBuilder'), grabFn(APP, 'cloneQuote'), grabFn(APP, '_cloneInto'), grabFn(APP, '_canEditQuote'),
    "var _canSalesAdmin = function () { return true; }; function autoQno() { return 'Q-NEXT'; } function autoSaveClear() {} function _bldMarkClean() {} function _updateCounts() {}",
    "function _confirmDiscardBld(w, y) { if (y) y(); return true; } function undoReset() {} function coMarkupDefault() { return 20; } function fmtm(n) { return String(n); } function _quotePrefix() { return 'Q'; }",
    "function newBomEntry(n) { return { name: n, items: [] }; } ",
    "var BLD = { boms: [{ name: 'B', qty: 1, items: [{ pid: 'p1', bid: 'b1', qty: 1, rate: 100 }] }], qno: 'Q-1', date: '2026-10-14', title: 'T', customer: '', margin: 20, freight: 0, other: 0, gst: false, discount: 0, discType: 'percent', _cid: 'c1' };"
  ].join('\n'));
  env.run("window.confirm = function () { return true; }");
}
function sq(customer, id, name0) {
  var o = "BLD.boms[0].items[0].rate = 100; BLD.customer = " + JSON.stringify(customer) + ";";
  o += id === undefined ? " delete BLD.customerId;" : " BLD.customerId = " + JSON.stringify(id) + ";";
  o += name0 === undefined ? " delete BLD.customerName0;" : " BLD.customerName0 = " + JSON.stringify(name0) + ";";
  env.run(o); env.run('saveQuote()');
}
t('saveQuote persists the customer picked with "+ Quote" (useCustomer), keeps it when the customer is renamed, clears it when the name is changed', function () {
  try {
    sqEnv();
    env.run("DB.customers = [{ id: 'c1', name: 'Ravi Patel' }, { id: 'c2', name: 'Sam' }, { id: 'c3', name: 'Dup' }, { id: 'c4', name: 'dup' }]; DB.quotes = [];");
    env.run("function newQuote(f, cb) { BLD = { boms: [], qno: 'Q-2', date: '2026-10-14', title: 'T', customer: '', margin: 20, freight: 0, other: 0, gst: false, discount: 0, discType: 'percent', _cid: 'c1' }; if (cb) cb(); return true; }");
    env.run("useCustomer('c1')");
    assert.strictEqual(env.run('BLD.customerId'), 'c1'); assert.strictEqual(env.run('BLD.customerName0'), 'Ravi Patel');
    env.run("BLD.boms = [{ name: 'B', qty: 1, items: [{ pid: 'p1', bid: 'b1', qty: 1, rate: 100 }] }]; BLD.qno = 'Q-2'; saveQuote()");
    var q = env.db().quotes[0]; assert.strictEqual(q.customerId, 'c1'); assert.strictEqual(q.customer, 'Ravi Patel');
    /* the customer is renamed in the list; the quote is opened and saved again without touching the name */
    env.run("DB.customers[0].name = 'Ravi P. Patel'");
    env.run('editQ(' + JSON.stringify(q.id) + ')');
    assert.strictEqual(env.run('BLD.customerId'), 'c1'); assert.strictEqual(env.run('BLD.customerName0'), 'Ravi Patel');
    env.run('saveQuote()'); assert.strictEqual(env.db().quotes[0].customerId, 'c1', 'rename of the customer must not orphan the quote');
    assert.strictEqual(env.run("SU.customerQuotes(DB, DB.customers[0]).length"), 1);
    /* the user types another name: the link is dropped */
    env.run('editQ(' + JSON.stringify(q.id) + ')'); env.run("BLD.customer = 'Somebody New'"); env.run('saveQuote()');
    assert.strictEqual(env.db().quotes[0].customerId, undefined); assert.strictEqual(env.run('BLD.customerId'), undefined);
    assert.strictEqual(env.run("SU.customerQuotes(DB, DB.customers[0]).length"), 0);
    /* typing another customer's exact (unique) name links to that one */
    env.run('editQ(' + JSON.stringify(q.id) + ')'); env.run("BLD.customer = 'sam'"); env.run('saveQuote()');
    assert.strictEqual(env.db().quotes[0].customerId, 'c2');
  } finally { openUp(env); }
});
t('saveQuote: duplicate customer names are never guessed; a free-typed name stays unlinked; clone carries the link', function () {
  try {
    sqEnv();
    env.run("DB.customers = [{ id: 'c3', name: 'Dup' }, { id: 'c4', name: 'dup' }, { id: 'c5', name: 'constructor' }]; DB.quotes = [];");
    sq('Dup'); assert.strictEqual(env.db().quotes[0].customerId, undefined);
    env.run("BLD._origId = undefined; BLD.qno = 'Q-3'"); sq('Dup', 'c4', 'Dup'); assert.strictEqual(env.db().quotes[0].customerId, 'c4', 'an explicit pick (+ Quote) of one of two duplicates stays');
    env.run("delete BLD._origId; BLD.qno = 'Q-4'"); sq('constructor'); assert.strictEqual(env.db().quotes[0].customerId, 'c5');
    env.run("delete BLD._origId; BLD.qno = 'Q-5'"); sq('Nobody'); assert.strictEqual(env.db().quotes[0].customerId, undefined);
    env.run("function newQuote(f, cb) { BLD = { boms: [], qno: 'Q-9', date: '2026-10-14', title: 'T', customer: '', _cid: 'c1', margin: 20, terms: '', delivery: '', validity: '' }; if (cb) cb(); return true; }");
    var linked = env.db().quotes.filter(function (q) { return q.customerId === 'c4'; })[0];
    env.run('cloneQuote(' + JSON.stringify(linked.id) + ')');
    assert.strictEqual(env.run('BLD.customerId'), 'c4'); assert.strictEqual(env.run('BLD.customerName0'), 'Dup');
  } finally { openUp(env); }
});
t('persistDB links legacy quotes by a UNIQUE name only; customer quote counts (customers page and search) use the link', function () {
  env.reset(); openUp(env);
  env.run("DB.customers = [{ id: 'c1', name: 'Solo' }, { id: 'c2', name: 'Twin' }, { id: 'c3', name: 'twin' }]; DB.quotes = [{ id: 1, customer: 'solo' }, { id: 2, customer: 'Twin' }, { id: 3, customer: 'Twin', customerId: 'c3' }];");
  assert.strictEqual(env.run('persistDB()'), true);
  var qs = env.db().quotes; assert.strictEqual(qs[0].customerId, 'c1'); assert.strictEqual(qs[1].customerId, undefined); assert.strictEqual(qs[2].customerId, 'c3');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(env.run("DB.customers.map(function (c) { return SU.customerQuotes(DB, c).length; })"))), [1, 0, 1]);
  env.run("CURRENT_USER.role = 'admin'");
});

/* ------------------------------------------------------------------ */
console.log('backup import: company profile, other-company backups, safety copy');
function profileBackup(over, co) { return backupOf(goodDb(), Object.assign({ companyId: 'c1', companyName: 'Test Co', company: Object.assign({ name: 'Test Co', quotePrefx: 'Q' }, co || {}) }, over || {})); }
t('an import REPLACES the company profile: fields the backup does not carry are cleared, the defaults come back, appearance settings stay', function () {
  env.reset(); openUp(env);
  env.run("window._CO_DEFAULTS = { name: 'Default Co', quotePrefx: 'Q', gstRate: 18, marginDefault: 20, csvSep: ',' }; var CO_UI_KEYS = ['uiShape', 'logoData'];");
  env.run("CO.gstin = 'OLDGSTIN'; CO.bank = 'OLD BANK'; CO.address = 'Old street'; CO.uiShape = 'round'; CO.csvSep = ';'; CO.gstRate = 5; CO.logoData = 'data:image/png;base64,AAAA';");
  doImport(env, profileBackup({}, { gstRate: 0 }));
  var co = JSON.parse(JSON.stringify(env.run('CO')));
  assert.strictEqual(co.name, 'Test Co'); assert.strictEqual(co.gstRate, 0, 'a GST rate of 0 is kept as 0');
  assert.strictEqual(co.gstin, ''); assert.strictEqual(co.bank, ''); assert.strictEqual(co.address, '', 'old profile fields do not survive');
  assert.strictEqual(co.marginDefault, 20); assert.strictEqual(co.csvSep, ',', 'defaults for what the backup does not say');
  assert.strictEqual(co.uiShape, 'round', 'this browser\'s look is not company data');
  assert.strictEqual(co.logoData, '', 'no logo in the backup = no logo');
  env.run("delete window._CO_DEFAULTS;");
});
t('a backup from ANOTHER company: the dialog shows both companies and asks once more; "no" changes nothing', function () {
  env.reset(); openUp(env); env.run("CO.name = 'Test Co'; CO.gstin = 'KEEP'");
  var text = JSON.stringify(profileBackup({ companyId: 'c9', companyName: 'Other Company Ltd' }, { name: 'Other Company Ltd' }));
  importText(env, text);
  var body = env.dlg().body; assert.ok(/Other Company Ltd/.test(body) && /Test Co/.test(body) && /c9/.test(body) && /different company/.test(body), 'dialog compares the companies');
  var before = snapshot(env), n = env.confirms.length;
  env.sb.confirm = function (m) { env.confirms.push(String(m)); return false; };
  env.run('moOk()');
  assert.strictEqual(env.confirms.length, n + 1); assert.ok(/Other Company Ltd/.test(env.confirms[n]) && /REPLACES/.test(env.confirms[n]));
  assert.strictEqual(snapshot(env), before); assert.strictEqual(env.run('CO.name'), 'Test Co');
  /* same backup, answer yes */
  importText(env, text); env.sb.confirm = function (m) { env.confirms.push(String(m)); return true; }; env.run('moOk()');
  assert.strictEqual(env.run('CO.name'), 'Other Company Ltd'); assert.strictEqual(env.db().brands[0].n, 'Havells');
});
t('a backup of the SAME company needs no extra question', function () {
  env.reset(); openUp(env); env.run("CO.name = 'Test Co'");
  importText(env, JSON.stringify(profileBackup())); var body = env.dlg().body; assert.ok(!/different company/.test(body));
  var n = env.confirms.length; env.run('moOk()'); assert.strictEqual(env.confirms.length, n, 'no confirm()'); assert.strictEqual(env.db().brands.length, 1);
});
t('safety copy: removed after a successful import, kept out of the browser when storage would pass ~45%, and removed after a rollback too', function () {
  var SAFE = 'ms_cc1_backup_pre_import';
  env.reset(); openUp(env); doImport(env, profileBackup());
  assert.strictEqual(env.sb.__store[SAFE], undefined, 'success: no leftover safety copy');
  assert.ok(env.downloads.some(function (d) { return /before-import/.test(d.name); }), 'the download is the real safety copy');
  /* storage nearly full: the copy is skipped, the download stays */
  env.reset(); openUp(env); env.sb.__store['junk'] = 'x'.repeat(1200 * 1024); var nd = env.downloads.length;
  importText(env, JSON.stringify(profileBackup())); env.run('moOk()');
  assert.strictEqual(env.sb.__store[SAFE], undefined); assert.ok(env.downloads.length > nd);
  /* during the import the copy exists when it fits: check by failing the import after the copy was written */
  env.reset(); openUp(env); doImport(env, profileBackup()); env.sb.__store[SAFE] = 'stale copy';
  importText(env, JSON.stringify(profileBackup()));
  env.run('var __n = _normaliseSalesData, __c = 0; _normaliseSalesData = function () { if (++__c === 1) throw new Error("boom"); return __n(); };'); env.run('moOk()'); env.run('_normaliseSalesData = __n;');
  assert.ok(env.toasts.some(function (m) { return /Import failed/.test(m); }));
  assert.strictEqual(env.sb.__store[SAFE], undefined, 'rolled back: the copy equals what is live, it is not kept');
  /* the CSV import goes through the same path */
  env.reset(); openUp(env); env.run("DB.brands=[{id:'b1',n:'A',cat:'Primary',on:1}]; DB.products=[]; DB.product_cats=[]; DB.units=['Nos'];");
  csvPreview(env, 'brands', 'name\nNew brand\n'); env.run('moOk()');
  assert.strictEqual(env.sb.__store[SAFE], undefined); assert.strictEqual(env.db().brands.length, 2);
});

/* ------------------------------------------------------------------ */
/* Fix-B: Q3-6 commit(), Q3-11 / Q3-12 backups and damaged data, Q3-13 details */
/* ------------------------------------------------------------------ */
console.log('Q3-6: a refused save (storage full) puts the change back; the dialog stays open');
function stateOf(env) {   // the data without the stamps persistDB writes before it finds out the save failed
  return JSON.stringify(canon(JSON.parse(JSON.stringify(env.run('(function(){ var o = {}; Object.keys(DB).forEach(function (k) { if (k !== "activity") o[k] = DB[k]; }); return o; })()'), function (k, v) { return k === 'updatedAt' ? undefined : v; }))));
}
function setFields(env, map) { Object.keys(map).forEach(function (id) { env.getEl(id).value = map[id]; }); }
function C(n, o) { o.n = n; return o; }
var FAIL_CASES = [
  C('setPrice', { after: "__r = setPrice('b1','p1','55')", verify: '__r === false' }),
  C('pmCellChange', { after: "__el = { dataset: { b: 'b1', p: 'p1' }, value: '77', closest: function () { return null; } }; pmCellChange(__el)", verify: 'String(__el.value) === "100.00"' }),
  C('brandEdit name', { after: "__el = { value: 'Renamed' }; brandEdit('b1', 'n', 'Renamed', __el)", verify: "__el.value === 'Used brand'" }),
  C('brandEdit active box', { after: "__el = { checked: false }; brandEdit('b2', 'on', 0, __el)", verify: '__el.checked === true' }),
  C('addBrand', { call: 'addBrand()', dlg: true, fields: { 'nb-name': 'New brand', 'nb-cat': 'Primary', 'nb-note': '' } }),
  C('addCat', { call: 'addCat()', dlg: true, fields: { 'nc-name': 'New cat' } }),
  C('addUnit', { call: 'addUnit()', dlg: true, fields: { 'nu-name': 'Box' } }),
  C('addProduct', { call: 'openAddProductMo(null)', dlg: true, fields: { 'np-name': 'New product', 'np-cat': 'AC', 'np-unit': 'Nos', 'np-spec': '', 'np-size': '' } }),
  C('catRename', { after: "__el = { dataset: { old: 'Spare cat' }, value: 'Renamed cat' }; catRename(__el)", verify: "__el.value === 'Spare cat'" }),
  C('unitRename', { after: "__el = { dataset: { old: 'Kg' }, value: 'Kilo' }; unitRename(__el)", verify: "__el.value === 'Kg'" }),
  C('prodEdit new category', { after: "__el = { value: 'Brand new cat' }; prodEdit('p2', 'cat', 'Brand new cat', __el)", verify: "__el.value === 'Spare cat'" }),
  C('prodEdit name', { after: "__el = { value: 'Renamed' }; prodEdit('p2', 'n', 'Renamed', __el)", verify: "__el.value === 'Spare prod'" }),
  C('delBrand', { after: "delBrand('b2')" }),
  C('delProd', { after: "delProd('p2')" }),
  C('delCat', { after: "delCat('Empty cat')" }),
  C('delCat with products', { call: "delCat('Spare cat')", dlg: true, fields: { 'dc-target': 'AC' } }),
  C('delUnit', { after: "delUnit('Spare unit')" }),
  C('cloneBom', { after: "cloneBom('t1')" }),
  C('delBomTmpl', { after: "delBomTmpl('t1')" }),
  C('bomGroupAdd', { fields: { 'gg-new': 'New group' }, after: 'bomGroupAdd()' }),
  C('bomGroupRename', { after: "__el = { dataset: { i: '1' }, value: 'Renamed group' }; bomGroupRename(__el)", verify: "__el.value === 'Spare group'" }),
  C('bomGroupDelete', { after: 'bomGroupDelete(1)' }),
  C('saveBomTemplate (edit)', { call: "openBomBuilder('t1')", dlg: true, fields: { 'bb-name': 'Tmpl renamed', 'bb-cat': 'DCDB', 'bb-specs': 's', 'bb-tags': '' } }),
  C('saveBomTemplate (new)', { call: "openBomBuilder(null); tmplChangeProd(0, 'p1'); tmplChangeBrand(0, 'b1')", dlg: true, fields: { 'bb-name': 'Fresh template', 'bb-cat': 'DCDB', 'bb-specs': '', 'bb-tags': '' } }),
  C('saveBomAsTemplate', { pre: "activeBOM = function () { return { name: 'B', specs: '', items: [{ pid: 'p1', bid: 'b1', qty: 1, cr: 9 }] }; }; bomCostOf = function () { return 1; }; fmtm = function (n) { return String(n); };", call: 'saveBomAsTemplate()', dlg: true, fields: { 'st-n': 'From quote', 'st-cat': 'Brand new group', 'st-sp': '' } }),
  C('plCellChange', { pre: "var askConfirm = function (m, o, y) { if (y) y(); };", after: "__el = { dataset: { b: 'b1', p: 'p1' }, value: '12' }; plCellChange(__el)", verify: 'String(__el.value) === "100.00"' }),
  C('plBulkSetPrice', { pre: "_plSel = new Set(['p1', 'p2']); prompt = function () { return '10'; };", after: 'plBulkSetPrice()' }),
  C('plBulkClearPrices', { pre: "_plSel = new Set(['p1']);", after: 'plBulkClearPrices()' }),
  C('openAddProductMo', { call: 'openAddProductMo(null)', dlg: true, fields: { 'np-name': 'Zed product', 'np-newcat': 'Zed category', 'np-cat': '', 'np-spec': '', 'np-size': '', 'np-unit': 'Nos' } }),
  C('savePricelistTpl', { call: 'savePricelistTpl()', dlg: true, fields: { 'spl-name': 'Saved list', 'spl-type': 'Standard', 'spl-from': '', 'spl-to': '', 'spl-notes': '' } }),
  C('editPricelistTpl', { call: "editPricelistTpl('pl1')", dlg: true, fields: { 'epl-name': 'List renamed', 'epl-type': 'Standard', 'epl-status': 'active', 'epl-from': '', 'epl-to': '', 'epl-notes': 'x' } }),
  C('deletePricelistTpl', { after: "deletePricelistTpl('pl1')" }),
  C('loadPricelistTpl', { call: "loadPricelistTpl('pl1')", dlg: true }),
  C('add customer', { call: 'openAddCustomer()', dlg: true, fields: { 'c-name': 'New customer' } }),
  C('edit customer', { call: "openEditCustomer('c1')", dlg: true, fields: { 'c-name': 'Cust renamed' } }),
  C('deleteCustomer', { after: "deleteCustomer('c1')" }),
  C('restore archived customer', { pre: "DB.customers[0].archived = true;", after: "deleteCustomer('c1')" }),
  C('assign pricelist', { call: "openEditCustomer('c1'); custTab(3)", fields: { 'c-pl-assign': 'pl1' }, after: 'custAssignPl()' })
];
t('every mutator: with storage refusing writes nothing changes, the dialog stays open, the user is told; after space is back the same click works', function () {
  FAIL_CASES.forEach(function (c) {
    seedMasters(env); openUp(env); env.run('CO.confirmDelete = false; var __el, __r;');
    if (c.pre) env.run(c.pre);
    var before = stateOf(env);
    env.sb.__quotaFail = true;
    try {
      if (c.call) env.run(c.call);
      if (c.fields) setFields(env, c.fields);
      if (c.dlg) env.run('moOk()');
      if (c.after) env.run(c.after);
    } catch (e) { env.sb.__quotaFail = false; assert.fail(c.n + ': ' + e.message); }
    env.sb.__quotaFail = false;
    assert.strictEqual(stateOf(env), before, c.n + ': data changed although the save was refused');
    if (c.dlg) assert.ok(env.dlg() !== null, c.n + ': the dialog closed although nothing was saved');
    if (c.verify) assert.ok(env.run(c.verify), c.n + ': screen not put back (' + c.verify + ')');
    assert.ok(env.toasts.some(function (m) { return /Not saved|NOT saved/.test(m); }), c.n + ': no message (' + env.toasts.join(' | ') + ')');
    /* storage is back: the same action now works */
    env.toasts.length = 0;
    if (c.dlg) env.run('moOk()'); else if (c.after) env.run(c.after); else env.run(c.call);
    assert.notStrictEqual(stateOf(env), before, c.n + ': second try changed nothing: ' + env.toasts.join(' | '));
    if (c.dlg) assert.strictEqual(env.dlg(), null, c.n + ': dialog still open after a good save');
    env.run('activeBOM = function () { return { name: "x", items: [] }; };');
  });
});
t('"Save again says already exists" cannot happen: after a refused add the name is still free', function () {
  seedMasters(env); openUp(env);
  env.run('addBrand()'); setFields(env, { 'nb-name': 'Zeta', 'nb-cat': 'Primary', 'nb-note': '' });
  env.sb.__quotaFail = true; env.run('moOk()'); env.sb.__quotaFail = false;
  assert.strictEqual(env.db().brands.length, 2);
  env.toasts.length = 0; env.run('moOk()');
  assert.strictEqual(env.db().brands.length, 3); assert.ok(!env.toasts.some(function (m) { return /already exists/.test(m); }), env.toasts.join('|'));
});
t('a refused delete of a brand puts its prices back as well', function () {
  seedMasters(env); openUp(env); env.run('CO.confirmDelete = false;');
  env.run("DB.prices.b2_p1 = 7;");
  var prices = JSON.stringify(canon(env.db().prices));
  env.sb.__quotaFail = true; env.run("delBrand('b2')"); env.sb.__quotaFail = false;
  assert.strictEqual(JSON.stringify(canon(env.db().prices)), prices); assert.strictEqual(env.db().brands.length, 2);
});

console.log('Q3-12: valid JSON with rubbish entries');
var PAGE_BUILDERS = ['rMBrands()', 'rMProds()', 'rMCats()', 'rMUnits()', 'rMBoms()', 'rPrice()', 'rCustomers()', "plRefresh()", "_plView = 'pivot'; plRefresh()", "_plView = 'list'"];
t('null / number / empty-object entries are dropped, counted, a copy is kept, and every master page renders', function () {
  env.reset(); openUp(env);
  seedStore(env, KEY1, JSON.stringify({
    brands: [null, 5, {}, 'x', [], { id: 'b1', n: 'Good brand', cat: 'Primary', on: 1 }, { id: 'a b', n: 'bad id' }],
    products: [null, { id: 'p1', n: 'Good prod', cat: 'AC', unit: 'Nos', on: 1 }, 7],
    boms: [null, { id: 't1', n: 'T', cat: 'DCDB', items: [null, 3, { pid: 'p1', bid: 'b1', qty: 1 }] }, { id: 't2', n: 'T2', cat: 'DCDB', items: 5 }],
    customers: [null, { id: 'c1', name: 'Cust', documents: [null, 4, { id: 'd1', name: 'doc' }] }], quotes: [null, 1, { id: 5, qno: 'Q-1', boms: [null, { name: 'x', items: [null] }] }],
    purchases: [7], pricelists: [null, { id: 'pl1', name: 'L', prices: {} }], activity: [null, { msg: 'm', ts: 't' }, 3],
    units: ['Nos', null, 4], product_cats: ['AC', null], bomGroups: ['DCDB', {}], prices: { b1_p1: 10 }, _v: 2, _savedAt: 'T0'
  }));
  var ok = env.run('restoreDB()'); assert.strictEqual(ok, true);
  var d = env.db();
  assert.deepStrictEqual(d.brands.map(function (b) { return b.id; }), ['b1']);
  assert.deepStrictEqual(d.products.map(function (b) { return b.id; }), ['p1']);
  assert.deepStrictEqual(d.boms.map(function (b) { return b.id; }), ['t1', 't2']);
  assert.strictEqual(d.boms[0].items.length, 1); assert.deepStrictEqual(d.boms[1].items, []);
  assert.strictEqual(d.customers.length, 1); assert.strictEqual(d.customers[0].documents.length, 1);
  assert.deepStrictEqual(d.units, ['Nos']); assert.ok(d.product_cats.indexOf('AC') >= 0 && d.product_cats.every(function (c) { return typeof c === 'string'; }));
  assert.deepStrictEqual(d.purchases, []);
  var rep = env.run('_lastSanitised');
  assert.ok(rep && rep.dropped >= 12, 'dropped count: ' + JSON.stringify(rep));
  assert.ok(rep.copyKey && /^ms_cc1_db_corrupt_\d+$/.test(rep.copyKey), 'quarantine copy key: ' + rep.copyKey);
  assert.ok(JSON.parse(env.sb.__store[rep.copyKey]).brands.length === 7, 'the copy is the untouched original');
  for (var fi = 0; fi < 40; fi++) env.flush();
  assert.ok(env.toasts.some(function (m) { return /damaged entr/.test(m) && /left out when loading/.test(m); }), env.toasts.join('|'));
  PAGE_BUILDERS.forEach(function (code) { var out = env.run(code); if (typeof out === 'string') assert.ok(out.length > 0, code); });
  assert.ok(env.run('persistDB()'), 'saving works afterwards');
});
t('a clean blob is not touched: no copy, no message', function () {
  env.reset(); openUp(env);
  seedStore(env, KEY1, { brands: [{ id: 'b1', n: 'A', cat: 'Primary', on: 1 }], products: [], _v: 2, _savedAt: 'T0' });
  env.run('_lastSanitised = null; restoreDB()'); for (var fk = 0; fk < 40; fk++) env.flush();
  assert.strictEqual(env.run('_lastSanitised'), null); assert.ok(!Object.keys(env.sb.__store).some(function (k) { return /corrupt/.test(k); }));
});
t('stored customer files that are not PDF / PNG / JPEG / WebP are dropped on load', function () {
  env.reset(); openUp(env);
  seedStore(env, KEY1, { customers: [{ id: 'c1', name: 'C', documents: [{ id: 'd1', name: 'html', data: 'data:text/html;base64,PHNjcmlwdD4=' }, { id: 'd2', name: 'pdf', data: PDF }] }], brands: [], products: [], _v: 2, _savedAt: 'T0' });
  env.run('restoreDB()'); for (var fj = 0; fj < 40; fj++) env.flush();
  var docs = env.db().customers[0].documents;
  assert.ok(!docs[0].data, 'html file kept'); assert.strictEqual(docs[1].data, PDF);
  assert.ok(env.toasts.some(function (m) { return /customer document file was removed/.test(m); }), env.toasts.join('|'));
});

console.log('Q3-11: what a backup file must carry, and what it would erase');
function goodDbCounts() { var d = goodDb(); return d; }
t('no app marker, or a marker without a version, is refused with a clear message and nothing changes', function () {
  seedMasters(env); openUp(env);
  var before = snapshot(env);
  importText(env, JSON.stringify({ db: goodDb() })); assert.ok(/does not carry the Box Estimator marker/.test(env.dlg().body), env.dlg().body); env.run('closeMo()');
  importText(env, JSON.stringify({ app: 'box-estimator', db: { quotes: [], customers: [] } })); assert.ok(/no version/.test(env.dlg().body), env.dlg().body); env.run('closeMo()');
  importText(env, JSON.stringify({ app: 'box-estimator', format: 2, db: { quotes: [], customers: [] } }));      // a stub WITH marker and version is a valid file ...
  assert.ok(/imp-risk-ok/.test(env.dlg().body), '... but it would erase masters: the red box is shown');
  assert.strictEqual(snapshot(env), before);
});
t('the dialog shows the count per entity, in the file against now', function () {
  seedMasters(env); openUp(env);
  importText(env, JSON.stringify(backupOf(goodDb())));
  var body = env.dlg().body;
  ['brands', 'products', 'boms', 'prices', 'customers', 'quotes', 'purchases', 'pricelists'].forEach(function (k) { assert.ok(body.indexOf('<td>' + k + '</td>') >= 0, k + ' row missing'); });
  assert.ok(body.indexOf('<td>invoices</td>') < 0, 'no invoices row');
  assert.ok(/<th class="td-r">Now<\/th><th class="td-r">In file<\/th><th class="td-r">Change<\/th>/.test(body));
  env.run('closeMo()');
});
t('a file that would erase more than half of an entity (or all masters) needs the red tick; without it nothing is replaced', function () {
  seedMasters(env); openUp(env);
  var before = snapshot(env);
  importText(env, JSON.stringify(backupOf({ brands: [], products: [], boms: [], prices: {}, quotes: [], customers: [] })));
  var body = env.dlg().body;
  assert.ok(/This file would remove data/.test(body) && /id="imp-risk-ok"/.test(body) && /NO brands, products, boms, prices/.test(body), body);
  env.run('moOk()');                                                   // not ticked
  assert.strictEqual(snapshot(env), before, 'nothing may be replaced without the tick'); assert.ok(env.dlg() !== null, 'dialog stays open');
  assert.ok(env.toasts.some(function (m) { return /Tick the red box/.test(m); }));
  env.getEl('imp-risk-ok').checked = true; env.run('moOk()');
  assert.deepStrictEqual(env.db().brands, []); assert.ok(env.dlg() === null);
});
t('a normal restore of a similar file shows no red box', function () {
  seedMasters(env); openUp(env);
  var cur = env.db();
  importText(env, JSON.stringify(backupOf({ brands: cur.brands, products: cur.products, boms: cur.boms, prices: cur.prices, customers: cur.customers, quotes: [], pricelists: cur.pricelists })));
  assert.ok(!/imp-risk-ok/.test(env.dlg().body), env.dlg().body);
  env.run('closeMo()');
});
t('importRisk: more than 50% fewer records, or none of the masters', function () {
  var r = U.importRisk({ brands: 10, products: 100, quotes: 4, customers: 0 }, { brands: 5, products: 49, quotes: 2, customers: 0 });
  assert.deepStrictEqual(r.shrink.map(function (x) { return x.key; }), ['products']); assert.ok(r.needs);
  assert.ok(!U.importRisk({ brands: 10 }, { brands: 5 }).needs, 'exactly half is allowed');
  assert.deepStrictEqual(U.importRisk({ brands: 2, prices: 5 }, { brands: 2, prices: 0 }).zero, ['prices']);
  assert.ok(!U.importRisk({}, {}).needs);
});

console.log('Q3-13: CSV phone numbers, pricelist checks, customer delete');
t('customers CSV keeps a leading + in phone numbers, still neutralises formulas', function () {
  seedMasters(env); openUp(env);
  env.run("DB.customers = [{ id: 'c1', name: 'A', phone: '+91 98765 43210', phone2: '+91-22-1234 5678', notes: '=1+1', city: '+SUM(A1)', email: '-2+3' }]");
  env.run('exportCustomersCSV()');
  var text = env.lastBlob().text;
  var rows = U.parseCSV(text), hdr = rows[0], r = rows[1];
  assert.strictEqual(r[hdr.indexOf('Phone')], '+91 98765 43210'); assert.strictEqual(r[hdr.indexOf('Phone2')], '+91-22-1234 5678');
  assert.ok(text.indexOf("'+SUM(A1)") >= 0 && text.indexOf("'=1+1") >= 0 && text.indexOf("'-2+3") >= 0, 'formulas stay neutralised: ' + text);
  assert.ok(text.indexOf("'+91") < 0, 'a phone number must not get an apostrophe');
});
t('pricelist: valid-from after valid-to, an empty price matrix and archived customers are handled', function () {
  seedMasters(env); openUp(env);
  env.run('savePricelistTpl()'); setFields(env, { 'spl-name': 'X', 'spl-type': 'Standard', 'spl-from': '2026-12-01', 'spl-to': '2026-01-01', 'spl-notes': '' }); env.run('moOk()');
  assert.ok(/later than valid to/.test(env.toasts[env.toasts.length - 1]), env.toasts.join('|')); assert.strictEqual(env.db().pricelists.length, 1);
  env.run('DB.prices = {}'); setFields(env, { 'spl-from': '', 'spl-to': '' }); env.run('moOk()');
  assert.ok(/no prices to save/.test(env.toasts[env.toasts.length - 1]), env.toasts.join('|')); assert.strictEqual(env.db().pricelists.length, 1);
  env.run('closeMo()');
  env.run("DB.prices = { b1_p1: 5 }; DB.customers = [{ id: 'c1', name: 'Live one' }, { id: 'c2', name: 'Archived one', archived: true }]");
  env.run('openCustomerPricelist()'); var body = env.dlg().body;
  assert.ok(/Live one/.test(body) && !/Archived one/.test(body), 'archived customer offered');
  env.run('closeMo()');
  env.run('editPricelistTpl("pl1")'); setFields(env, { 'epl-name': 'List', 'epl-type': 'Standard', 'epl-status': 'active', 'epl-from': '2026-05-01', 'epl-to': '2026-04-01', 'epl-notes': '' }); env.run('moOk()');
  assert.ok(/later than valid to/.test(env.toasts[env.toasts.length - 1]));
});
t('deleting a customer clears BLD.customerId when that customer is open in the wizard', function () {
  seedMasters(env); openUp(env); env.run('CO.confirmDelete = false;');
  env.run("BLD = { customerId: 'c1', customerName0: 'Cust One', boms: [] }");
  env.run("deleteCustomer('c1')");
  assert.strictEqual(env.run("BLD.customerId"), undefined); assert.strictEqual(env.db().customers.length, 0);
  env.run("DB.customers = [{ id: 'c9', name: 'Other' }]; BLD = { customerId: 'c1', boms: [] }; deleteCustomer('c9')");
  assert.strictEqual(env.run("BLD.customerId"), 'c1', 'another customer deleted: the link stays');
});

console.log('Q3-13a: Price Matrix shows all categories, paged');
t('the matrix shows all categories 150 rows at a time with a "show more" button; the search looks in all categories', function () {
  env.reset(); openUp(env);
  var prods = [], prices = {};
  for (var i = 0; i < 400; i++) { prods.push({ id: 'p' + i, n: 'Prod ' + i, cat: i < 300 ? 'Big cat' : 'Small cat', unit: 'Nos', on: 1 }); prices['b1_p' + i] = 5; }
  env.sb.__pr = JSON.stringify({ products: prods, prices: prices });
  env.run("var __d = JSON.parse(__pr); DB.brands = [{ id: 'b1', n: 'A', cat: 'Primary', on: 1 }]; DB.products = __d.products; DB.prices = __d.prices; DB.product_cats = ['Big cat', 'Small cat']; pmCat = null; pmFilter = ''; pmBrand = ''; pmLimit = PM_PAGE;");
  var html = env.run('_pmBodyHtml()');
  var rows = (html.match(/<input type="text"/g) || []).length;
  assert.strictEqual(rows, 150, 'first page = 150 rows x 1 brand'); assert.ok(/Show 150 more/.test(html) && /Showing 150 of 400/.test(html));
  var opts = env.run('_pmCatOptions()');      // the category is chosen in Filter (a drop-down with counts)
  assert.ok(/Big cat \(300\)/.test(opts) && /Small cat \(100\)/.test(opts) && /Big cat/.test(html), 'the filter lists every category');
  env.run('pmLimit = 1e9'); assert.ok(/Small cat/.test(env.run('_pmBodyHtml()')), 'every category is shown until one is chosen'); env.run('pmLimit = PM_PAGE');
  env.run('pmMore()'); assert.strictEqual((env.run('_pmBodyHtml()').match(/<input type="text"/g) || []).length, 300);
  env.run("pmCatSet('Small cat')"); assert.strictEqual((env.run('_pmBodyHtml()').match(/<input type="text"/g) || []).length, 100);
  env.run("pmCat = null; pmLimit = PM_PAGE; pmFilter = 'prod 399'"); var s = env.run('_pmBodyHtml()');
  assert.strictEqual((s.match(/<input type="text"/g) || []).length, 1, 'a search without a chosen category looks everywhere'); assert.ok(/Small cat/.test(s));
  env.run("pmFilter = ''; pmCatSet('*')"); assert.strictEqual((env.run('_pmBodyHtml()').match(/<input type="text"/g) || []).length, 150);
  env.run("pmCat = null; pmFilter = ''; pmLimit = PM_PAGE;");
});
t('a price pair used by a template keeps data-used even when it has a price, so clearing the price brings the red outline back', function () {
  seedMasters(env); openUp(env);
  env.run("pmCat = null; pmFilter = ''; pmBrand = ''; pmLimit = PM_PAGE;");
  var html = env.run('_pmBodyHtml()');
  assert.ok(/<td class="pm-cell has" data-used="1">/.test(html), 'priced and used: attribute missing'); // b1_p1 is priced AND used by t1
  var td = { className: '', style: {}, _a: { 'data-used': '1' }, getAttribute: function (k) { return this._a[k] || null; } };
  var inp = { dataset: { b: 'b1', p: 'p1' }, value: '', closest: function () { return td; } };
  env.sb.__inp = inp; env.run("delete DB.prices['b1_p1']; _pmSync(__inp)");
  /* the red outline is pure CSS now (.pm-cell.miss[data-used]): the cell keeps data-used and gets the miss class, no inline style */
  assert.strictEqual(td.className, 'pm-cell miss'); assert.strictEqual(td.getAttribute('data-used'), '1'); assert.strictEqual(td.style.boxShadow, undefined);
  env.run("DB.prices['b1_p1'] = 100; _pmSync(__inp)"); assert.strictEqual(td.className, 'pm-cell has');
});
t('price parser with prefix index = the old scan on every kind of key (underscored ids, orphans, ambiguity)', function () {
  var brands = ['b', 'b_1', 'b_1_x', 'z'], prods = ['p', '1_x_p', 'x_p', 'q_r'];
  var keys = ['b_p', 'b_1_x_p', 'b_1_x_x_p', 'b_1_x_1_x_p', 'b_x_p', 'z_q_r', 'z_q', 'b_', '_b', 'nobrand_p', 'b_1_x_', 'b_1_1_x_p'];
  function old(key) {                                     // the previous implementation, verbatim in behaviour
    var best = null; brands.forEach(function (b) {
      if (key.length <= b.length + 1 || key.indexOf(b + '_') !== 0) return;
      var rest = key.slice(b.length + 1), cand = { bid: b, pid: rest, orphan: prods.indexOf(rest) < 0 };
      if (!best) { best = cand; return; } if (best.orphan && !cand.orphan) { best = cand; return; } if (!best.orphan && cand.orphan) return; if (b.length > best.bid.length) best = cand;
    }); return best;
  }
  var parse = U.makePriceParser(brands, prods);
  keys.forEach(function (k) { assert.deepStrictEqual(parse(k), old(k), k); assert.deepStrictEqual(U.parsePriceKey(k, brands, prods), old(k), k); });
});

console.log('activity log (1000 entries with at / by) and orphaned drafts');
t('the activity log keeps 1000 entries in storage and in a backup, and the backup round trip keeps at / by / ts', function () {
  env.reset(); openUp(env);
  env.run("DB.activity = []; for (var i = 0; i < 1200; i++) DB.activity.push({ msg: 'event ' + i, ts: '15 Oct 2026, 10:00', at: '2026-10-15T10:00:' + String(i % 60).padStart(2, '0') + '.000Z', by: 'Admin' });");
  assert.ok(env.run('persistDB()'));
  var stored = JSON.parse(env.sb.__store[KEY1]);
  assert.strictEqual(stored.activity.length, 1000); assert.strictEqual(stored.activity[0].msg, 'event 0');
  var b = env.run('buildBackup()'); assert.strictEqual(b.db.activity.length, 1000);
  var res = U.validateBackup(JSON.stringify(b)); assert.ok(res.ok, res.errors.join('|'));
  var a = res.data.db.activity; assert.strictEqual(a.length, 1000);
  assert.strictEqual(a[5].at, '2026-10-15T10:00:05.000Z'); assert.strictEqual(a[5].by, 'Admin'); assert.strictEqual(a[5].ts, '15 Oct 2026, 10:00');
  assert.ok(!res.warnings.some(function (w) { return /activity/.test(w); }), 'at / by are known fields: ' + res.warnings.join('|'));
  // lengths are capped
  var long = JSON.parse(JSON.stringify(b)); long.db.activity = [{ msg: 'm', at: 'x'.repeat(100), by: 'y'.repeat(500) }];
  var r2 = U.validateBackup(long); assert.ok(r2.ok); assert.strictEqual(r2.data.db.activity[0].at.length, 40); assert.strictEqual(r2.data.db.activity[0].by.length, 120);
  // full cycle through the import dialog
  env.reset(); openUp(env);
  importText(env, JSON.stringify(b)); env.getEl('imp-risk-ok').checked = true; env.run('moOk()');
  assert.strictEqual(env.db().activity.length >= 1000, true); assert.strictEqual(env.db().activity.filter(function (x) { return x.by === 'Admin'; }).length >= 1000, true);
});
t('restoreDB deletes the old draft key without the user suffix, keeps the per-user ones', function () {
  env.reset(); openUp(env);
  env.sb.__store['ms_cc1_draft'] = '{"bld":{}}'; env.sb.__store['ms_cc1_draft_uu1'] = '{"bld":{}}'; env.sb.__store['ms_cc2_draft'] = '{"bld":{}}';
  env.run('restoreDB()');
  assert.strictEqual(env.sb.__store['ms_cc1_draft'], undefined, 'orphaned draft');
  assert.strictEqual(env.sb.__store['ms_cc1_draft_uu1'], '{"bld":{}}'); assert.strictEqual(env.sb.__store['ms_cc2_draft'], '{"bld":{}}', 'another company is not touched');
});

t('server mode: an entity served by the server is never written to the local blob and is blank after restoreDB (the loaders fill it)', function () {
  env.reset(); openUp(env);
  /* a minimal Store stand-in: server mode, only customers + brands flipped */
  env.run("var Store = { mode: 'server', usesServer: function (e) { return e === 'customers' || e === 'brands'; } };");
  env.run("DB.customers = [{ id: 'c9', name: 'Server Customer' }]; DB.brands = [{ id: 'b9', n: 'Server Brand', on: 1 }]; DB.products = [{ id: 'p9', n: 'Local Product', cat: 'Cat', unit: 'Nos', on: 1 }];");
  assert.strictEqual(env.run('persistDB()'), true);
  var blob = JSON.parse(env.sb.__store[KEY1]);
  assert.strictEqual(blob.customers, undefined, 'customers are not written locally'); assert.strictEqual(blob.brands, undefined, 'brands are not written locally');
  assert.ok(Array.isArray(blob.products) && blob.products.length === 1, 'products stay local until their job flips them');
  /* a stale local copy of a server entity must not show up: restoreDB blanks it */
  blob.customers = [{ id: 'old', name: 'Stale' }]; blob.brands = [{ id: 'bold', n: 'Stale', on: 1 }];
  env.sb.__store[KEY1] = JSON.stringify(blob);
  env.run('restoreDB()');
  assert.deepStrictEqual(JSON.parse(env.run('JSON.stringify(DB.customers)')), []); assert.deepStrictEqual(JSON.parse(env.run('JSON.stringify(DB.brands)')), []);
  assert.strictEqual(env.run('DB.products.length'), 1);
  /* local mode: nothing changes */
  env.run("Store.mode = 'local';");
  env.run("DB.customers = [{ id: 'c1', name: 'Local' }]; persistDB();");
  assert.strictEqual(JSON.parse(env.sb.__store[KEY1]).customers.length, 1, 'local mode writes everything as before');
});

t('server mode: the activity log (a read cache of the server) is never written to the local blob, and an old blob that holds one is blank after restoreDB (QA-1 2026-10-16)', function () {
  env.reset(); openUp(env);
  env.run("var Store = { mode: 'server', usesServer: function (e) { return e === 'activity'; } };");
  env.run("DB.activity = [{ msg: 'Quote created: Q-0002 - ZZC1 Customer - 283.00', at: '2026-10-16T16:36:46Z', by: 'Asha Admin' }];");
  assert.strictEqual(env.run('persistDB()'), true);
  var blob = JSON.parse(env.sb.__store[KEY1]);
  assert.strictEqual(blob.activity, undefined, 'the activity is not written locally (customer names and amounts of the company would stay in the browser)');
  assert.ok(!/ZZC1/.test(env.sb.__store[KEY1]), 'nothing of the company text is in the stored blob');
  /* a blob written by an older version still holds one: it must not show up, not even for a moment */
  blob.activity = [{ msg: 'Quote created: Q-0009 - ZZC1 Customer', at: '2026-10-16T16:36:46Z', by: 'Asha Admin' }];
  env.sb.__store[KEY1] = JSON.stringify(blob);
  env.run('restoreDB()');
  assert.deepStrictEqual(JSON.parse(env.run('JSON.stringify(DB.activity)')), [], 'blank after restoreDB (the loader fills it)');
  assert.ok(!/ZZC1/.test(env.sb.__store[KEY1]) && JSON.parse(env.sb.__store[KEY1]).activity === undefined, 'and the old text is removed from the stored blob');
  /* local mode keeps its own log in the blob, as before */
  env.run("Store.mode = 'local';");
  env.run("DB.activity = [{ msg: 'local entry', at: '2026-10-16T16:36:46Z', by: 'x' }]; persistDB();");
  assert.strictEqual(JSON.parse(env.sb.__store[KEY1]).activity.length, 1, 'local mode writes the log as before');
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

