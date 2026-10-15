'use strict';
/* Shared by tests/srv-sales.test.js: the real scripts (incl. js/srv-sales.js) in one vm context with a small stub browser, talking to the REAL mock API.
 *   var H = require('./lib-srv-env.js'); var E = H.makeEnv(base); E.server(); ... H.signIn(E, 'manager') ... H.shim(E)  (masters from the bootstrap, until the masters job lands) */
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var L = require('./lib-mock.js');
var ROOT = path.join(__dirname, '..');
var realSetTimeout = setTimeout, realClearTimeout = clearTimeout;
function sleep(ms) { return new Promise(function (r) { realSetTimeout(r, ms); }); }
function waitFor(cond, what, ms) {
  var t0 = Date.now();
  return new Promise(function (res, rej) {
    (function tick() {
      var v; try { v = cond(); } catch (e) { v = false; }
      if (v) return res(v);
      if (Date.now() - t0 > (ms || 15000)) return rej(new Error('timed out waiting for ' + what));
      realSetTimeout(tick, 15);
    })();
  });
}
var base;
function makeEnv() {
  var reg = {}, timers = [], store = {};
  function makeEl(id, tag) {
    var attrs = {};
    var el = {
      id: id || '', textContent: '', value: '', checked: false, className: '', title: '', type: '', tagName: String(tag || 'div').toUpperCase(),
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
        var re = /<([a-z0-9]+)\b[^>]*?\sid="([^"]+)"[^>]*>/gi, m;      /* ids written by a renderer become elements, fresh like a real re-render */
        while ((m = re.exec(html))) {
          var e = makeEl(m[2], m[1]); reg[m[2]] = e;
          if (/\shidden(\s|>|=|\/)/.test(m[0])) e.setAttribute('hidden', '');
          var ty = /\stype="([^"]+)"/.exec(m[0]); if (ty) e.type = ty[1];
        }
      }, enumerable: true
    });
    return el;
  }
  function reserve(ids) { ids.forEach(function (i) { if (!reg[i]) reg[i] = makeEl(i); }); }
  var doc = {
    readyState: 'loading', title: '',
    body: makeEl('body'), documentElement: makeEl('html'), head: makeEl('head'), activeElement: null,
    getElementById: function (i) { return reg[i] || null; },
    createElement: function (tag) { return makeEl(null, tag); },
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
    URL: { createObjectURL: function () { return 'blob:x'; }, revokeObjectURL: function () {} },
    Blob: function () {}, HTMLElement: function () {}, MutationObserver: undefined, open: null,
    __storeAutoInit: false, addEventListener: function () {}, removeEventListener: function () {}
  };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
  sandbox.askConfirm = function (m, o, y, n) { if (typeof o === 'function') { n = y; y = o; } if (y) y(); };
  sandbox.askPrompt = function (m, d, o, v) { if (typeof o === 'function') v = o; if (v) v(''); };
  var ctx = vm.createContext(sandbox);
  ['safe.js', 'templates-safe.js', 'store-utils.js', 'validate.js', 'totals.js', 'sales-utils.js', 'store.js', 'app.js',
   'storage.js', 'masters.js', 'pricelist.js', 'customers.js', 'session.js', 'srv-sales.js', 'shell.js'].forEach(function (f) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f });
  });
  reserve(['mo', 'mo-h', 'mo-b', 'mo-f', 'mo-ok', 'cnt', 'user-menu', 'co-dd', 'toast-container', 'breadcrumb', 'recent-dd',
           'tbt', 'tbs', 'tbar-acts', 'tbar-wrap', 'hd-company-name', 'hd-user-name', 'hd-user-role', 'hd-user-avatar', 'app']);
  var jf = L.jarFetch(), seen = [];
  var bodies = [];
  sandbox.__fetch = function (u, i) {
    seen.push({ url: u, method: i && i.method, headers: i && i.headers, body: i && i.body });
    if (E && E.hook) i = E.hook(u, i) || i;                            /* tests: add a delay header etc. */
    return jf(u, i).then(function (res) { var c = res.clone(); c.text().then(function (t) { bodies.push({ url: u, method: i && i.method, text: t }); }); return res; });
  };
  sandbox.__st = realSetTimeout; sandbox.__ct = realClearTimeout; sandbox.__AC = AbortController;
  var E = {
    ctx: ctx, reg: reg, store: store, doc: doc, seen: seen, jar: jf, bodies: bodies, hook: null,
    run: function (code) { return vm.runInContext(code, ctx); },
    flush: function () { var n = 0; while (timers.length && n++ < 50) { var f = timers.shift(); try { f(); } catch (e) { /* UI timers need a real DOM */ } } },
    field: function (id, value) { reserve([id]); reg[id].value = value; },
    html: function (id) { return reg[id] ? reg[id].innerHTML : ''; },
    text: function (id) { return reg[id] ? reg[id].textContent : ''; },
    hidden: function (id) { return !reg[id] || reg[id].hasAttribute('hidden'); },
    toasts: function () { return E.run('__toasts.slice()'); },
    server: function (apiBase) {
      sandbox.__base = apiBase || (base + '/api');
      E.run('Store.reset(); Store.init({ mode: "server", apiBase: __base, fetch: __fetch, setTimeout: __st, clearTimeout: __ct, AbortController: __AC, retryDelay: 0 }); SrvSales.init();');
    }
  };
  E.run('var __toasts = []; toast = function (m) { __toasts.push(String(m)); }; go = function () {}; checkDraftRestore = checkDraftRestore;');
  return E;
}
function serverEnv() { var E = makeEnv(); E.server(); E.run('wireServerSession()'); return E; }
function signIn(E, who) {
  E.run('showLoginScreen()');
  E.field('sl-email', L.ACCOUNTS[who].email); E.field('sl-pass', L.ACCOUNTS[who].password);
  E.run('doServerLogin()');
  return waitFor(function () { return E.run('CURRENT_USER') !== null; }, 'login of ' + who);
}

/* The masters job loads brands / products / templates / prices into DB.* from the bootstrap. Until it is merged this test-only stand-in does the same job
   (local shapes: brands {id,n,cat,on}, products {id,n,cat,spec,size,unit}, boms {id,n,cat,specs,items}, prices {bid_pid: cost}) so the builder has masters to work with. */
var SHIM_SRC = '(function () {' +
  'var raw = Store.boot.raw, cats = {}, units = {}, groups = {};' +
  '(raw.categories || []).forEach(function (c) { cats[c.id] = c.name; }); (raw.units || []).forEach(function (u) { units[u.id] = u.name; }); (raw.bom_groups || []).forEach(function (g) { groups[g.id] = g.name; });' +
  'DB.brands = raw.brands.map(function (b) { return { id: b.id, n: b.name, cat: b.category || "", on: b.is_active ? 1 : 0, note: b.note || "" }; });' +
  'DB.products = raw.products.map(function (p) { return { id: p.id, n: p.name, cat: cats[p.category_id] || "", spec: p.spec || "", size: p.size || "", unit: units[p.unit_id] || "" }; });' +
  'DB.prices = {}; (raw.prices || []).forEach(function (x) { DB.prices[x.brand_id + "_" + x.product_id] = x.unit_cost; });' +
  'DB.boms = raw.bom_templates.map(function (t) { return { id: t.id, n: t.name, cat: groups[t.group_id] || "", specs: t.specs || "", tags: [], items: t.items.map(function (i) { var o = { pid: i.product_id, bid: i.brand_id, qty: i.qty }; if (i.rate_override) { o.rate = i.rate_override; o.fixedRate = true; } return o; }) }; });' +
  'return Store.list("customers").then(function (r) { DB.customers = r.rows.map(function (c) { return { id: c.id, name: c.name, firm: c.firm || "", city: c.city || "", gstin: c.gstin || "" }; }); });' +
  '})()';
function shim(E) { return E.run(SHIM_SRC); }
module.exports = { shim: shim, SHIM_SRC: SHIM_SRC, makeEnv: makeEnv, serverEnv: serverEnv, signIn: signIn, waitFor: waitFor, sleep: sleep, setBase: function (b) { base = b; } };
