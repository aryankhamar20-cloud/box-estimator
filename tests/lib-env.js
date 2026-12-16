'use strict';
/* Shared test/bench harness: the REAL js files in a vm context with a tiny fake browser.
 *   var E = require('./lib-env.js').makeEnv({ root: '<dir with js/>', app: ['effRate', ...] });
 *
 * - storage.js, masters.js, customers.js, pricelist.js, safe.js, store-utils.js, validate.js, totals.js, sales-utils.js are loaded whole.
 * - from js/app.js only the named functions / lines are extracted (so the test follows the real code, and a renamed function fails loudly).
 * - env.sb.__quotaFail = true makes every localStorage write throw QuotaExceededError.
 */
var fs = require('fs');
var path = require('path');
var vm = require('vm');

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

var APP_LINES = ['const _DEV_HOST', 'const esc ', 'const fmt ', 'const fmtm ', 'const fd ', 'const gP ', 'const gB ', 'const gPr ', 'const gBom ', 'const aB ', 'const today '];
var APP_FNS_BASE = ['_numOk', 'catTag', 'coGstRate', 'numOr', 'coMarkupDefault', '_ckey', '_ensureCounters', '_normaliseSalesData', 'tmplRate', 'tmplCost'];

function makeEnv(opts) {
  opts = opts || {};
  var root = opts.root || path.join(__dirname, '..');
  function read(p) { return fs.readFileSync(path.join(root, p), 'utf8'); }
  var registry = {}, timers = [], store = {}, toasts = [], downloads = [], confirms = [], dialogs = [];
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
  El.prototype.click = function () { if (this.download) downloads.push({ name: this.download, href: this.href }); };
  function getEl(id) { return registry[id] || (registry[id] = new El(id)); }
  sb.window = sb; sb.self = undefined;
  sb.document = {
    getElementById: getEl, querySelector: function (s) { return getEl(s); }, querySelectorAll: function () { return []; },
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
  sb.Blob = function (parts, o) { this.parts = parts; this.type = (o && o.type) || ''; };
  sb.URL = { createObjectURL: function () { return 'blob:test/1'; }, revokeObjectURL: function () {} };
  sb.setTimeout = function (fn) { timers.push(fn); return timers.length; };
  sb.clearTimeout = function () {};
  sb.setInterval = function () { return 0; };
  sb.clearInterval = function () {};
  /* the app asks through askConfirm / askPrompt (js/dialogs.js); here they answer at once (opts.confirm: true = yes) */
  sb.askConfirm = function (m, o, y, n) { if (typeof o === 'function') { n = y; y = o; } confirms.push(String(m)); if (opts.confirm === undefined ? true : opts.confirm) { if (y) y(); } else if (n) n(); };
  sb.askPrompt = function (m, d, o, v, c) { if (typeof o === 'function') { c = v; v = o; } if (c) c(); };
  sb.confirm = function () { throw new Error('confirm() called'); };
  sb.prompt = function () { throw new Error('prompt() called'); };
  sb.alert = function () { throw new Error('alert() called'); };
  sb.FileReader = function () {};
  sb.__toasts = toasts;
  vm.createContext(sb);
  function run(code, name) { return vm.runInContext(code, sb, { filename: name || 'x' }); }

  var app = read('js/app.js');
  run(read('js/safe.js'), 'safe.js');
  run(read('js/store-utils.js'), 'store-utils.js');
  run(read('js/validate.js'), 'validate.js');
  run(read('js/totals.js'), 'totals.js');
  run(read('js/sales-utils.js'), 'sales-utils.js');
  run(read('js/search-match.js'), 'search-match.js');
  var fns = APP_FNS_BASE.concat(['lhTools', '_fl', '_fhas', '_ftog', 'lhDrop', 'lhFilterLabel', 'lhFilter', 'lhWarn'], opts.app || []);
  if (app.indexOf('function tmplSource(') >= 0) fns.push('tmplSource');
  var lines = APP_LINES.concat(['var _lhOpen'], opts.lines || []).map(function (l) { return grabLine(app, l); });
  run(lines.concat(fns.map(function (f) { return grabFn(app, f); }),
    [grabLine(app, 'var DEFAULT_PRODUCT_CATS'), grabLine(app, 'function _quotePrefix'), grabBlock(app, 'var ML = {', '\n};'), grabLine(app, 'let PAGE = ').replace(/^let /, 'var ')]).join('\n'), 'app-extract');
  run([
    "var DB = { brands: [], products: [], boms: [], prices: {}, quotes: [], customers: [], invoices: [], purchases: [], pricelists: [], activity: [], counters: { quote: 0, invoice: {} }, cats: [] };",
    "var CO = { name: 'Test Co', address: '', quotePrefx: 'Q', csvSep: ',', confirmDelete: false, dateFormat: 'DD/MM/YYYY' };",
    "var COMPANIES = [{ id: 'c1', name: 'Test Co' }], CURRENT_COMPANY_ID = 'c1', CURRENT_USER = { id: 'u1', name: 'Admin', role: 'admin' };",
    "var _uidN = 5000; function uid() { return ++_uidN; } function _seedUid() {} function log(m) { DB.activity.unshift({ msg: String(m), ts: 'now' }); }",
    "function persistCO() { return true; } function _userCan() { return true; } function _serverMode() { return false; }",
    "var __go = [], __dlg = null, _moOk = null;",
    "function go(p) { __go.push(p); }",
    "function openMo(a, b, c, d) { var title = (d !== undefined) ? b : a, body = (d !== undefined) ? c : b, ok = (d !== undefined) ? d : c; __dlg = { title: title, body: body }; document.getElementById('mo-b').innerHTML = body; _moOk = ok || null; }",
    "function closeMo() { __dlg = null; _moOk = null; if (window._moReset) window._moReset(); }",
    "function moOk() { if (_moOk) _moOk(); }",
    "function toast(m) { window.__toasts.push(String(m)); }",
    "function newQuote() { return true; } function newBomEntry(n) { return { name: n, items: [] }; } function loadTmpl() {} function activeBOM() { return { name: 'x', items: [] }; }",
    "var BLD = {};",
    opts.stubs || ''
  ].join('\n'), 'stubs');
  run(read('js/storage.js'), 'storage.js');
  run(read('js/masters.js'), 'masters.js');
  run(read('js/customers.js'), 'customers.js');
  run(read('js/pricelist.js'), 'pricelist.js');
  if (opts.bulk) run(read('js/bulk.js'), 'bulk.js');           // tests/bulk.test.js: the bulk bar is not part of the other tests' pages
  if (opts.after) run(opts.after, 'after');

  return {
    sb: sb, run: run, getEl: getEl, registry: registry, store: store, toasts: toasts, downloads: downloads, confirms: confirms,
    flush: function () { var n = 0; while (timers.length && n++ < 50) timers.shift()(); },
    dlg: function () { return run('__dlg'); },
    db: function () { return JSON.parse(JSON.stringify(run('DB'))); },
    reset: function () {
      run("DB.brands=[];DB.products=[];DB.boms=[];DB.prices={};DB.quotes=[];DB.customers=[];DB.invoices=[];DB.purchases=[];DB.pricelists=[];DB.activity=[];DB.counters={quote:0,invoice:{}};DB.units=['Nos'];DB.product_cats=[];DB.bomGroups=['DCDB'];");
      Object.keys(store).forEach(function (k) { delete store[k]; });
      run("_loadedKey = null; _loadedStamp = null; _clearTabStale();");
      toasts.length = 0; downloads.length = 0; confirms.length = 0; sb.__quotaFail = false;
    }
  };
}
module.exports = { makeEnv: makeEnv, grabFn: grabFn, grabLine: grabLine, grabBlock: grabBlock };
