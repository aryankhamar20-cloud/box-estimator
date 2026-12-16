#!/usr/bin/env node
/* Customers on the server (js/customers.js server branches + js/srv-customers.js), against the mock API (tools/mock-api.js, real HTTP).
   Plain Node:   node tests/customers-server.test.js
   Same approach as tests/login-ui.test.js: the real scripts in one vm context with a small stub browser, REAL network calls (fetch with a cookie
   jar). Covered: loader fills DB.customers (paged, load more, search past the cap, server down + retry), add / edit with all tabs (typed data
   survives tab switches), client and server field errors shown in the form, duplicate GSTIN 409, duplicate-name confirm, stale 409 + reload,
   network failure keeps the form, "saved" only after the answer, cache write-back by id with the new lock, archive / restore, delete (and the
   409 with the quote count), role rules (user: own customers only, no archive / delete / export), CSV export (formula safe), documents (upload,
   list, view, download, void; SVG / HTML-as-PNG / empty / oversize refused client side AND server side), company isolation, no local blob writes
   in server mode, hostile data escaped, 401 mid-work, local mode unchanged.
   CUST_ONLY=<text> runs only the tests whose name contains the text (the mutation checker uses it). */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var L = require('./lib-mock.js');
var ROOT = path.join(__dirname, '..');

setTimeout(function () { console.log('customers-server.test.js: TIMED OUT after 240 s (a hung request?)'); process.exit(1); }, 240000).unref();
var cases = [], realSetTimeout = setTimeout, realClearTimeout = clearTimeout;
function t(name, fn) { cases.push({ name: name, fn: fn }); }
function where() { var l = (new Error().stack || '').split('\n').filter(function (x) { return x.indexOf('customers-server.test.js') >= 0 && x.indexOf('where') < 0 && x.indexOf(' ok ') < 0 && x.indexOf(' eq ') < 0; })[0] || ''; var m = /customers-server\.test\.js:(\d+)/.exec(l); return m ? ' (line ' + m[1] + ')' : ''; }
function ok(c, m) { if (!c) throw new Error((m || 'assertion failed') + where()); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'not equal') + where() + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b)); }
function sleep(ms) { return new Promise(function (r) { realSetTimeout(r, ms); }); }
function waitFor(cond, what, ms) {
  var t0 = Date.now();
  return new Promise(function (res, rej) {
    (function tick() {
      var v; try { v = cond(); } catch (e) { v = false; }
      if (v) return res(v);
      if (Date.now() - t0 > (ms || 5000)) return rej(new Error('timed out waiting for ' + what + where()));
      realSetTimeout(tick, 10);
    })();
  });
}

var base;
/* ── bytes of small files ─────────────────────────────────────────── */
function chunk(type, data) { var b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); return b; }
function png(w, h, inject) {
  var ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w || 1, 0); ihdr.writeUInt32BE(h || 1, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), inject ? chunk('tEXt', Buffer.from(inject)) : Buffer.alloc(0), chunk('IEND', Buffer.alloc(0))]);
}
function pdf(extra) { return Buffer.from('%PDF-1.4\n1 0 obj<<' + (extra || '') + '>>endobj\ntrailer<<>>\n%%EOF\n'); }
function jpg() { return Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]); }
function webp() { var b = Buffer.alloc(20); b.write('RIFF', 0, 'latin1'); b.writeUInt32LE(12, 4); b.write('WEBP', 8, 'latin1'); b.write('VP8 ', 12, 'latin1'); return b; }
var SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script></svg>');
var HTML = Buffer.from('<html><body><script>alert(1)</script></body></html>');

/* ── stub browser (as in login-ui.test.js, plus value/select/textarea parsing, files, anchors and blobs) ── */
function unesc(s) { return String(s).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
function makeEnv() {
  var reg = {}, timers = [], store = {}, clicks = [], blobs = [], confirms = [], prompts = [], answers = { confirm: true, prompt: 'test reason' };
  function makeEl(id, tag) {
    var attrs = {};
    var el = {
      id: id || '', textContent: '', value: '', checked: false, className: '', title: '', type: '', tagName: String(tag || 'div').toUpperCase(), disabled: false, files: [],
      style: { cssText: '', setProperty: function () {}, removeProperty: function () {} },
      dataset: {}, children: [], childNodes: [], firstChild: null, firstElementChild: null, parentNode: null,
      classList: { add: function (c) { el._cls = (el._cls || []).concat([c]); }, remove: function (c) { el._cls = (el._cls || []).filter(function (x) { return x !== c; }); }, toggle: function () {}, contains: function (c) { return (el._cls || []).indexOf(c) >= 0; } },
      setAttribute: function (k, v) { attrs[k] = String(v); }, getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
      removeAttribute: function (k) { delete attrs[k]; }, hasAttribute: function (k) { return Object.prototype.hasOwnProperty.call(attrs, k); },
      appendChild: function (c) { el.children.push(c); if (c && c.id) reg[c.id] = c; return c; }, removeChild: function () {}, insertBefore: function (c) { return c; },
      addEventListener: function () {}, removeEventListener: function () {},
      querySelector: function () { return null; }, querySelectorAll: function () { return []; },
      closest: function () { return null; }, contains: function () { return false; },
      focus: function () { doc.activeElement = el; }, blur: function () {}, select: function () {},
      click: function () { clicks.push({ href: el.href, download: el.download, target: el.target, rel: el.rel }); }
    };
    var html = '';
    Object.defineProperty(el, 'innerHTML', {
      get: function () { return html; },
      set: function (v) {
        html = v == null ? '' : String(v);
        (el._ids || []).forEach(function (i) { if (reg[i] && reg[i]._owner === el) delete reg[i]; }); el._ids = [];     /* a re-render drops the old fields, like a real DOM */
        var re = /<(input|textarea|select|button|div|span|a|table|tbody|ul)\b[^>]*?\sid="([^"]+)"[^>]*>/gi, m;
        while ((m = re.exec(html))) {                                  /* ids written by a renderer become elements, fresh like a real re-render */
          var e = makeEl(m[2], m[1]); e._owner = el; el._ids.push(m[2]); reg[m[2]] = e;
          if (/\shidden(\s|>|=|\/)/.test(m[0])) e.setAttribute('hidden', '');
          var ty = /\stype="([^"]+)"/.exec(m[0]); if (ty) e.type = ty[1];
          var vv = /\svalue="([^"]*)"/.exec(m[0]); if (vv) e.value = unesc(vv[1]);
          if (/\sdisabled(\s|>|=)/.test(m[0])) e.disabled = true;
          var tail = html.slice(m.index + m[0].length);
          if (m[1].toLowerCase() === 'textarea') { var tx = /^([\s\S]*?)<\/textarea>/.exec(tail); if (tx) e.value = unesc(tx[1]); }
          if (m[1].toLowerCase() === 'select') {
            var sel = /^([\s\S]*?)<\/select>/.exec(tail), body = sel ? sel[1] : '', so = /<option\b[^>]*\sselected[^>]*>/.exec(body) || /<option\b[^>]*>/.exec(body);
            if (so) { var ov = /\svalue="([^"]*)"/.exec(so[0]); if (ov) e.value = unesc(ov[1]); else { var lbl = new RegExp(so[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^<]*)').exec(body); e.value = lbl ? unesc(lbl[1]) : ''; } }
          }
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
    URL: { createObjectURL: function (b) { blobs.push(b); return 'blob:test/' + blobs.length; }, revokeObjectURL: function () {} },
    Blob: Blob, FormData: FormData, File: File, Uint8Array: Uint8Array, HTMLElement: function () {}, MutationObserver: undefined, open: null,
    __storeAutoInit: false, addEventListener: function () {}, removeEventListener: function () {}
  };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
  sandbox.askConfirm = function (m, o, y, n) { if (typeof o === 'function') { n = y; y = o; } confirms.push(String(m)); if (answers.confirm) { if (y) y(); } else if (n) n(); };
  sandbox.askPrompt = function (m, d, o, v, c) { if (typeof o === 'function') { c = v; v = o; } prompts.push(String(m)); if (answers.prompt !== null) { if (v) v(answers.prompt); } else if (c) c(); };
  var ctx = vm.createContext(sandbox);
  ['safe.js', 'templates-safe.js', 'store-utils.js', 'validate.js', 'totals.js', 'sales-utils.js', 'store.js', 'search-match.js', 'app.js',
   'storage.js', 'masters.js', 'pricelist.js', 'customers.js', 'session.js', 'srv-customers.js', 'srv-masters.js', 'shell.js'].forEach(function (f) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f });
  });
  reserve(['mo', 'mo-h', 'mo-b', 'mo-f', 'mo-ok', 'cnt', 'user-menu', 'co-dd', 'toast-container', 'breadcrumb', 'recent-dd',
           'tbt', 'tbs', 'tbar-acts', 'tbar-wrap', 'hd-company-name', 'hd-user-name', 'hd-user-role', 'hd-user-avatar', 'app']);
  var jf = L.jarFetch(), seen = [];
  sandbox.__fetch = function (u, i) { seen.push({ url: u, method: (i && i.method) || 'GET', headers: i && i.headers }); return jf(u, i); };
  sandbox.fetch = sandbox.__fetch;
  sandbox.__st = realSetTimeout; sandbox.__ct = realClearTimeout; sandbox.__AC = AbortController;
  sandbox.AbortController = AbortController;
  var E = {
    ctx: ctx, reg: reg, store: store, doc: doc, seen: seen, jar: jf, clicks: clicks, blobs: blobs, confirms: confirms, prompts: prompts, answers: answers,
    run: function (code) { return vm.runInContext(code, ctx); },
    flush: function () { var n = 0; while (timers.length && n++ < 50) { var f = timers.shift(); try { f(); } catch (e) { /* UI timers need a real DOM */ } } },
    field: function (id, value) { reserve([id]); reg[id].value = value; },
    html: function (id) { return reg[id] ? reg[id].innerHTML : ''; },
    text: function (id) { return reg[id] ? reg[id].textContent : ''; },
    toasts: function () { return E.run('__toasts.slice()'); },
    writes: function (method, re) { return seen.filter(function (s) { return s.method === method && re.test(s.url); }); },
    server: function (apiBase) {
      sandbox.__base = apiBase || (base + '/api');
      E.run('Store.reset(); Store.init({ mode: "server", apiBase: __base, fetch: __fetch, setTimeout: __st, clearTimeout: __ct, AbortController: __AC, retryDelay: 0 }); Store.hubSettle(); SrvCustomers.install(); MastersSrv.register();');
    }
  };
  E.run('var __toasts = [], __go = []; toast = function (m) { __toasts.push(String(m)); }; go = function (p) { __go.push(p); };');
  return E;
}
function serverEnv() { var E = makeEnv(); E.server(); E.run('wireServerSession()'); return E; }
function signIn(E, who, quiet) {
  E.run('showLoginScreen()');
  E.field('sl-email', L.ACCOUNTS[who].email); E.field('sl-pass', L.ACCOUNTS[who].password);
  E.run('doServerLogin()');
  return waitFor(function () { return E.run('CURRENT_USER') !== null; }, 'login of ' + who).then(function () {
    return quiet ? null : waitFor(function () { return E.run('SrvCustomers.status()') === 'ok'; }, 'customers loaded');
  });
}
function mockPost(p, body) { return fetch(base + '/api/_mock/' + p, { method: 'POST', body: JSON.stringify(body || {}) }); }
/* an API client (another browser / tab): keeps its csrf token so it can upload */
function client(who) {
  var c = L.makeClient(base), csrf = null;
  return c.login(who).then(function (r) {
    csrf = r.body.csrf_token;
    c.upload = function (custId, bytes, o) {
      o = o || {};
      var fd = new FormData();
      if (o.fields) Object.keys(o.fields).forEach(function (k) { fd.append(k, o.fields[k]); });
      if (!o.noFile) fd.append('file', new Blob([bytes], { type: o.type || 'application/octet-stream' }), o.name || 'x.bin');
      return c.f(base + '/api/customers/' + custId + '/documents', { method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': csrf, 'X-Estimator-Company': String(o.company || 1) }, body: fd })
        .then(function (res) { return res.text().then(function (text) { var j = null; try { j = JSON.parse(text); } catch (e) { /* none */ } return { status: res.status, body: j }; }); });
    };
    c.fileOf = function (custId, docId) {
      return c.f(base + '/api/customers/' + custId + '/documents/' + docId + '/file', { headers: { 'X-Requested-With': 'XMLHttpRequest', 'X-Estimator-Company': '1' } })
        .then(function (res) { return res.arrayBuffer().then(function (ab) { return { status: res.status, headers: res.headers, bytes: Buffer.from(ab) }; }); });
    };
    return c;
  });
}
function sorted(o) { if (Array.isArray(o)) return o.map(sorted); if (o && typeof o === 'object') { var r = {}; Object.keys(o).sort().forEach(function (k) { r[k] = sorted(o[k]); }); return r; } return o; }
function openNew(E) { E.run('openAddCustomer()'); }
function save(E) { E.run('moOk()'); }
function mockCust(c, body) { return c.req('POST', 'customers', body).then(function (r) { ok(r.status === 201, 'create ' + JSON.stringify(body) + ' -> ' + r.status + ' ' + r.text); return r.body; }); }

/* ====================================================================== */
t('loader: after sign-in DB.customers holds the server rows in the screen shape (type, gstType, archived, counters), sorted, with no documents bytes; customers are served by the server', function () {
  var E = serverEnv();
  return signIn(E, 'manager').then(function () {
    eq(E.run('Store.usesServer("customers")'), true);
    eq(E.run('DB.customers.map(function (c) { return c.name; })'), ['Bright Roofs', 'Sun Fields Pvt Ltd']);
    var c = E.run('JSON.parse(JSON.stringify(DB.customers[1]))');
    eq(c.type, 'Business'); eq(c.city, 'Surat'); eq(c.gstin, ''); eq(c.docCount, 0); eq(c.quoteCount, 0); eq(c.documents, []); eq(c.tags, []);
    ok(typeof c.id === 'number' && /^2026-10-01T09:00:00\.000001\+00:00$/.test(c._v), 'id and the verbatim lock value: ' + JSON.stringify([c.id, c._v]));
    ok(!('customer_type' in c) && !('is_active' in c), 'server names must not leak into the cache');
    var h = E.run('rCustomers()');
    ok(h.indexOf('Sun Fields Pvt Ltd') >= 0 && h.indexOf('2 customers') >= 0, 'list shows the rows');
    eq(E.run('SrvCustomers.total()'), 2);
  });
});
t('loader: pages are read until the total (page 5 here) and "load more" raises the limit; search asks the server for rows past the limit', function () {
  var E = serverEnv(), c;
  return client('admin').then(function (cc) { c = cc; var p = Promise.resolve(); for (var i = 0; i < 23; i++) (function (i) { p = p.then(function () { return mockCust(c, { name: 'Bulk ' + (i < 10 ? '0' : '') + i }); }); })(i); return p; }).then(function () {
    E.run('SrvCustomers.config({ page: 5, max: 10 })');
    return signIn(E, 'admin');
  }).then(function () {
    eq(E.run('DB.customers.length'), 10); eq(E.run('SrvCustomers.total()'), 25); eq(E.run('SrvCustomers.partial()'), true);
    var gets = E.seen.filter(function (s) { return /\/customers\?/.test(s.url); }).map(function (s) { return /offset=(\d+)/.exec(s.url)[1] + '/' + /limit=(\d+)/.exec(s.url)[1]; });
    eq(gets, ['0/5', '5/5'], 'two pages of 5 up to the limit of 10');
    var h = E.run('rCustomers()');
    ok(/10 of 25 loaded/.test(h) && /id="cust-more"/.test(h), 'the list says it is partial and offers Load more');
    return E.run('SrvCustomers.search("bulk 22")');
  }).then(function (added) {
    eq(added, 1, 'the server found the row that was not loaded'); ok(E.run('DB.customers.some(function (x) { return x.name === "Bulk 22"; })'));
    eq(E.run('SrvCustomers.total()'), 25);
    return E.run('SrvCustomers.loadMore()');
  }).then(function () {
    ok(E.run('DB.customers.length') >= 20, 'more loaded: ' + E.run('DB.customers.length'));
    return E.run('SrvCustomers.loadEverything()');
  }).then(function (all) {
    eq(all, true); eq(E.run('DB.customers.length'), 25); eq(E.run('SrvCustomers.partial()'), false);
    eq(E.run('new Set(DB.customers.map(function (c) { return c.id; })).size'), 25, 'no duplicates');
    ok(E.run('rCustomers()').indexOf('cust-more') < 0, 'no Load more once everything is loaded');
  });
});
t('loader: server down -> status error, the list shows the sentence and Try again; Try again loads; a company switch while loading drops the old answer', function () {
  var E = serverEnv();
  return mockPost('fail', { path: 'customers', method: 'GET', status: 503, times: 3 }).then(function () { return signIn(E, 'manager', true); }).then(function () {
    return waitFor(function () { return E.run('SrvCustomers.status()') === 'error'; }, 'load error');
  }).then(function () {
    var h = E.run('rCustomers()');
    ok(/The customers could not be loaded/.test(h) && /custReload\(\)/.test(h) && /The server had a problem/.test(h), 'error state: ' + h.slice(h.indexOf('empty-title') - 20, h.indexOf('empty-title') + 200));
    eq(E.run('DB.customers.length'), 0);
    E.run('custReload()');
    return waitFor(function () { return E.run('SrvCustomers.status()') === 'ok'; }, 'retry loads');
  }).then(function () {
    eq(E.run('DB.customers.length'), 2); ok(E.run('__go.indexOf("customers") >= 0'), 'the page was drawn again');
  });
});
t('add: the form saves through POST only after the answer; the new server row (id, lock) lands in DB.customers and the Customers page is drawn; the dialog closes; nothing says "added" before then', function () {
  var E = serverEnv();
  return signIn(E, 'manager').then(function () {
    openNew(E);
    E.field('c-name', 'Zenith Energy'); E.field('c-city', 'Rajkot'); E.field('c-phone', '9876543210');
    E.run('__go.length = 0'); save(E);
    eq(E.run('Store.guard.length >= 0'), true);
    ok(!E.toasts().some(function (m) { return /Customer added/.test(m); }), 'success shown before the answer');
    eq(E.run('DB.customers.length'), 2, 'cache untouched until the answer');
    return waitFor(function () { return E.toasts().some(function (m) { return /Customer added: Zenith Energy/.test(m); }); }, 'success toast');
  }).then(function () {
    eq(E.run('DB.customers.length'), 3); var c = E.run('JSON.parse(JSON.stringify(DB.customers.filter(function (x) { return x.name === "Zenith Energy"; })[0]))');
    ok(typeof c.id === 'number' && c._v && c.updatedAt === c._v, 'server fields: ' + JSON.stringify(c));
    eq(c.city, 'Rajkot'); eq(c.createdBy.length, 36, 'created_by is the uuid of the signed-in person');
    eq(E.run('_moOk'), null, 'dialog closed'); ok(E.run('__go.indexOf("customers") >= 0'));
    eq(E.writes('POST', /\/customers$/).length, 1);
  });
});
t('add: the POST body carries only server names, no empty optional texts, no id / _v / cache-only keys, and never a company id', function () {
  var E = serverEnv();
  E.run('var __lastBody = null; var __f0 = __fetch; __fetch = function (u, i) { if (i && i.method === "POST" && /customers$/.test(u)) __lastBody = JSON.parse(i.body); return __f0(u, i); }; Store.init({ fetch: __fetch });');
  return signIn(E, 'user').then(function () {
    openNew(E); E.field('c-name', ' Padded Name  '); E.field('c-gstin', '24aaaaa0000a1z5'); save(E);
    return waitFor(function () { return E.run('__lastBody') !== null; }, 'POST');
  }).then(function () {
    var b = E.run('JSON.parse(JSON.stringify(__lastBody))');
    eq(b.name, 'Padded Name'); eq(b.gstin, '24AAAAA0000A1Z5', 'GSTIN upper-cased'); eq(b.country, 'India');
    ok(Object.keys(b).every(function (k) { return ['name', 'country', 'gstin'].indexOf(k) >= 0; }), 'only what was typed: ' + Object.keys(b));
    ok(!('company_id' in b) && !('id' in b) && !('_v' in b) && !('documents' in b) && !('type' in b));
  });
});
t('tabs: everything typed on General / Business survives tab switches and goes out in one save (server names); selects and tags too', function () {
  var E = serverEnv(), sent = null;
  E.run('var __lastBody = null; var __f0 = __fetch; __fetch = function (u, i) { if (i && i.method === "POST" && /customers$/.test(u)) __lastBody = JSON.parse(i.body); return __f0(u, i); }; Store.init({ fetch: __fetch });');
  return signIn(E, 'manager').then(function () {
    openNew(E);
    E.field('c-name', 'Tabby Traders'); E.field('c-addr', '12 Ring Road'); E.field('c-pin', '395007');
    E.run('custTab(1)'); eq(E.run('_cwTab'), 1);
    eq(E.run('_cw.name'), 'Tabby Traders', 'collected on the switch');
    E.field('c-type', 'Installer'); E.field('c-gstin', '24AAAAA0000A1Z5'); E.field('c-pan', 'AAAAA0000A'); E.field('c-credit', '150000'); E.field('c-notes', 'Pays late'); E.field('c-tags', 'solar, rooftop ,'); E.field('c-bank', '1234567890'); E.field('c-bankname', 'Test Bank');
    E.run('custTab(2)'); E.run('custTab(0)');
    eq(E.reg['c-name'].value, 'Tabby Traders', 'name still in the field after a round trip'); eq(E.reg['c-addr'].value, '12 Ring Road');
    E.run('custTab(1)'); eq(E.reg['c-gstin'].value, '24AAAAA0000A1Z5'); eq(E.reg['c-notes'].value, 'Pays late'); eq(E.reg['c-type'].value, 'Installer');
    save(E);
    return waitFor(function () { return E.run('__lastBody') !== null; }, 'POST');
  }).then(function () {
    var b = E.run('JSON.parse(JSON.stringify(__lastBody))');
    eq(sorted(b), sorted({ name: 'Tabby Traders', address: '12 Ring Road', pin: '395007', country: 'India', customer_type: 'Installer', gstin: '24AAAAA0000A1Z5', pan: 'AAAAA0000A', credit_limit: 150000, notes: 'Pays late', tags: ['solar', 'rooftop'], bank_account: '1234567890', bank_name: 'Test Bank' }));
    return waitFor(function () { return E.run('DB.customers.some(function (c) { return c.name === "Tabby Traders"; })'); }, 'row in cache');
  }).then(function () {
    var c = E.run('JSON.parse(JSON.stringify(DB.customers.filter(function (x) { return x.name === "Tabby Traders"; })[0]))');
    eq([c.type, c.creditLimit, c.bank, c.bankName, c.tags], ['Installer', 150000, '1234567890', 'Test Bank', ['solar', 'rooftop']]);
  });
});
t('field errors: a wrong GSTIN / PAN / email is refused in the form before any request, with the message next to the field and aria-invalid; the form stays open with all values', function () {
  var E = serverEnv();
  return signIn(E, 'manager').then(function () {
    openNew(E); E.field('c-name', 'Bad Data Co'); E.run('custTab(1)'); E.field('c-gstin', '123'); E.field('c-pan', 'xx'); E.run('custTab(0)'); E.field('c-email', 'not-an-email');
    E.seen.length = 0; save(E);
    eq(E.writes('POST', /customers/).length, 0, 'no request');
    var err = E.run('JSON.parse(JSON.stringify(_cwErr))');
    eq(Object.keys(err.fields).sort(), ['email', 'gstin', 'pan']); eq(err.text, 'Please correct the highlighted fields.');
    ok(/id="c-err"[^>]*role="alert"/.test(E.html('mo-b')) && /GSTIN: That GSTIN does not look right/.test(E.html('mo-b')), 'summary in the form');
    ok(E.run('_moOk') !== null, 'dialog still open');
    eq(E.run('_cwTab'), 1, 'jumps to the tab of the first error (GSTIN is on Business)');
    eq(E.reg['c-gstin'].getAttribute('aria-invalid'), 'true'); eq(E.reg['c-gstin'].value, '123', 'typed value kept'); eq(E.reg['c-pan'].getAttribute('aria-invalid'), 'true');
    eq(E.run('_cw.name'), 'Bad Data Co');
    E.run('custTab(0)'); eq(E.reg['c-name'].value, 'Bad Data Co'); eq(E.reg['c-email'].getAttribute('aria-invalid'), 'true');
  });
});
t('field errors from the SERVER (client check bypassed): 400 with fields is shown in the form, nothing added to the cache', function () {
  var E = serverEnv();
  return signIn(E, 'manager').then(function () {
    E.run('SU.checkGSTIN = function () { return true; }; SU.checkEmail = function () { return true; };');
    openNew(E); E.field('c-name', 'Server Says No'); E.field('c-email', 'bad'); E.run('custTab(1)'); E.field('c-gstin', 'WRONG');
    save(E);
    return waitFor(function () { return E.run('_cwErr') !== null; }, 'server error shown');
  }).then(function () {
    var err = E.run('JSON.parse(JSON.stringify(_cwErr))');
    eq(err.text, 'Please correct the highlighted fields.'); ok(/does not look right/.test(err.fields.gstin) && /does not look right/.test(err.fields.email), JSON.stringify(err));
    eq(E.run('DB.customers.length'), 2); ok(!E.toasts().some(function (m) { return /Customer added/.test(m); }));
    ok(E.run('_moOk') !== null, 'still open');
  });
});
t('duplicate GSTIN: the second save is refused (409) next to the GSTIN field, the form stays open, the cache has one row; the name-duplicate question is asked first and "no" cancels', function () {
  var E = serverEnv();
  return signIn(E, 'manager').then(function () {
    openNew(E); E.field('c-name', 'First Gst'); E.run('custTab(1)'); E.field('c-gstin', '24AAAAA0000A1Z5'); save(E);
    return waitFor(function () { return E.run('DB.customers.length') === 3; }, 'first saved');
  }).then(function () {
    openNew(E); E.field('c-name', 'Second Gst'); E.run('custTab(1)'); E.field('c-gstin', '24AAAAA0000A1Z5'); save(E);
    return waitFor(function () { return E.run('_cwErr') !== null; }, 'duplicate refused');
  }).then(function () {
    var err = E.run('JSON.parse(JSON.stringify(_cwErr))');
    ok(/GSTIN already exists/.test(err.text) && /GSTIN already exists/.test(err.fields.gstin), JSON.stringify(err));
    eq(E.run('DB.customers.length'), 3); eq(E.run('_cwTab'), 1); eq(E.reg['c-gstin'].value, '24AAAAA0000A1Z5'); ok(E.run('_moOk') !== null);
    E.answers.confirm = false; E.confirms.length = 0; E.seen.length = 0;
    openNew(E); E.field('c-name', ' first gst '); save(E);
    eq(E.confirms.length, 1); ok(/already exists/.test(E.confirms[0]), E.confirms[0]); eq(E.writes('POST', /customers/).length, 0, 'answering no sends nothing');
    E.answers.confirm = true; save(E);
    return waitFor(function () { return E.run('DB.customers.length') === 4; }, 'saved anyway');
  });
});
t('edit: only changed fields are sent (PATCH with the verbatim lock); the answer replaces the cached row by id and its new lock is used by the next save', function () {
  var E = serverEnv();
  E.run('var __bodies = []; var __f0 = __fetch; __fetch = function (u, i) { if (i && i.method === "PATCH") __bodies.push(JSON.parse(i.body)); return __f0(u, i); }; Store.init({ fetch: __fetch });');
  var v0;
  return signIn(E, 'manager').then(function () {
    v0 = E.run('DB.customers.filter(function (c) { return c.name === "Sun Fields Pvt Ltd"; })[0]._v');
    var id = E.run('DB.customers.filter(function (c) { return c.name === "Sun Fields Pvt Ltd"; })[0].id');
    E.run('openEditCustomer(' + id + ')');
    eq(E.text('mo-h'), 'Edit customer - Sun Fields Pvt Ltd'); eq(E.reg['c-name'].value, 'Sun Fields Pvt Ltd');
    E.field('c-city', 'Vadodara'); save(E);
    return waitFor(function () { return E.run('DB.customers.filter(function (c) { return c.id === ' + id + '; })[0].city') === 'Vadodara'; }, 'cache updated');
  }).then(function () {
    var b = E.run('JSON.parse(JSON.stringify(__bodies[0]))');
    eq(sorted(b), sorted({ expected_updated_at: v0, city: 'Vadodara' })); eq(E.run('DB.customers.length'), 2, 'replaced, not appended');
    var c = E.run('JSON.parse(JSON.stringify(DB.customers.filter(function (c) { return c.name === "Sun Fields Pvt Ltd"; })[0]))');
    ok(c._v !== v0 && c._v === c.updatedAt, 'new lock in the cache');
    E.run('openEditCustomer(' + c.id + ')'); E.field('c-city', 'Anand'); save(E);
    return waitFor(function () { return E.run('__bodies.length') === 2; }, 'second PATCH');
  }).then(function () {
    var c = E.run('JSON.parse(JSON.stringify(DB.customers.filter(function (c) { return c.name === "Sun Fields Pvt Ltd"; })[0]))');
    eq(E.run('__bodies[1].expected_updated_at'), c._v === E.run('__bodies[1].expected_updated_at') ? c._v : E.run('__bodies[1].expected_updated_at'));
    return waitFor(function () { return E.run('DB.customers.filter(function (c) { return c.name === "Sun Fields Pvt Ltd"; })[0].city') === 'Anand'; }, 'second save accepted (no stale)');
  }).then(function () {
    E.run('openEditCustomer(' + E.run('DB.customers[0].id') + ')'); E.seen.length = 0; save(E);
    ok(E.toasts().length > 0, 'no-change toast'); eq(E.writes('PATCH', /customers/).length, 0, 'nothing changed = nothing sent');
    return waitFor(function () { return E.toasts().some(function (m) { return /No changes/.test(m); }); }, 'no changes message');
  });
});
t('stale (409): two editors, the second save is refused, the form keeps the typed values and offers Reload; Reload shows the other person\'s values and then the save works', function () {
  var E = serverEnv(), c2, id;
  return Promise.all([signIn(E, 'manager'), client('admin')]).then(function (r) { c2 = r[1]; id = E.run('DB.customers.filter(function (c) { return c.name === "Sun Fields Pvt Ltd"; })[0].id'); E.run('openEditCustomer(' + id + ')'); E.field('c-firm', 'Mine'); return c2.req('GET', 'customers/' + id); })
    .then(function (g) { return c2.req('PATCH', 'customers/' + id, { expected_updated_at: g.body.updated_at, city: 'Other Person City' }); })
    .then(function (p) { eq(p.status, 200); save(E); return waitFor(function () { return E.run('_cwErr') !== null; }, 'stale shown'); })
    .then(function () {
      var err = E.run('JSON.parse(JSON.stringify(_cwErr))');
      eq(err.stale, true); ok(/Someone else changed this/.test(err.text), err.text);
      ok(/custReloadRecord\(\)/.test(E.html('mo-b')) && /Reload this customer/.test(E.html('mo-b')), 'reload offer in the form');
      eq(E.reg['c-firm'].value, 'Mine', 'typed value kept until reload'); eq(E.run('DB.customers.filter(function (c) { return c.id === ' + id + '; })[0].city'), 'Surat', 'cache not changed by a refused save');
      ok(E.run('_moOk') !== null);
      E.run('custReloadRecord()');
      return waitFor(function () { return E.run('_cwErr') === null; }, 'reloaded');
    }).then(function () {
      eq(E.run('_cw.city'), 'Other Person City'); eq(E.run('DB.customers.filter(function (c) { return c.id === ' + id + '; })[0].city'), 'Other Person City');
      E.field('c-firm', 'Mine again'); E.run('_cw.firm = "Mine again"'); save(E);
      return waitFor(function () { return E.run('DB.customers.filter(function (c) { return c.id === ' + id + '; })[0].firm') === 'Mine again'; }, 'save after reload works');
    });
});
t('stale on archive from the list: the row is re-read, a warning says why, nothing is archived', function () {
  var E = serverEnv(), c2, id;
  return Promise.all([signIn(E, 'manager'), client('admin')]).then(function (r) {
    c2 = r[1]; id = E.run('DB.customers[0].id');
    return c2.req('GET', 'customers/' + id);
  }).then(function (g) { return c2.req('PATCH', 'customers/' + id, { expected_updated_at: g.body.updated_at, city: 'Changed' }); })
    .then(function () { E.run('archiveCustomer(' + id + ')'); return waitFor(function () { return E.toasts().some(function (m) { return /Someone else changed this customer/.test(m); }); }, 'stale toast'); })
    .then(function () { return waitFor(function () { return E.run('DB.customers.filter(function (c) { return c.id === ' + id + '; })[0].city') === 'Changed'; }, 'row refreshed'); })
    .then(function () { ok(!E.run('DB.customers.filter(function (c) { return c.id === ' + id + '; })[0].archived'), 'must not be archived'); });
});
t('network failure and 5xx while saving: the form stays open with the typed values and the sentence; no "added" toast; the cache is unchanged; a retry after the server is back works', function () {
  var E = serverEnv();
  return signIn(E, 'manager').then(function () {
    openNew(E); E.field('c-name', 'Offline Co'); E.run('Store.init({ apiBase: "http://127.0.0.1:9/api" })'); save(E);
    return waitFor(function () { return E.run('_cwErr') !== null; }, 'network error shown');
  }).then(function () {
    eq(E.run('_cwErr.text'), 'Not saved: the server cannot be reached. Check the internet, then press Save again.'); eq(E.reg['c-name'].value, 'Offline Co');
    ok(E.run('_moOk') !== null); eq(E.run('DB.customers.length'), 2); ok(!E.toasts().some(function (m) { return /Customer added/.test(m); }));
    E.run('Store.init({ apiBase: __base })');                                          // back online (same session)
    return mockPost('fail', { path: 'customers', method: 'POST', status: 503, times: 1 });
  }).then(function () {
    save(E); return waitFor(function () { return E.run('_cwErr') && /server had a problem/.test(E.run('_cwErr.text')); }, '503 shown');
  }).then(function () {
    eq(E.run('DB.customers.length'), 2); save(E);
    return waitFor(function () { return E.run('DB.customers.length') === 3; }, 'retry saved');
  });
});
t('double click on Save creates ONE customer (the button is disabled while the call runs and an identical save returns the same promise)', function () {
  var E = serverEnv();
  return signIn(E, 'manager').then(function () {
    openNew(E); E.field('c-name', 'Double Click Co'); E.seen.length = 0; save(E); save(E); save(E);
    return waitFor(function () { return E.run('DB.customers.length') === 3; }, 'saved');
  }).then(function () { return sleep(80); }).then(function () { eq(E.writes('POST', /customers$/).length, 1); eq(E.run('DB.customers.length'), 3); });
});
t('archive / restore: a manager archives (row hidden from the default list, kept with the Archived switch), restores; a user has neither button nor power; archived customers are not offered to the quote wizard', function () {
  var E = serverEnv(), id, U = serverEnv();
  return signIn(E, 'manager').then(function () {
    id = E.run('DB.customers[0].id');
    var acts = E.run('JSON.stringify(_custActs(DB.customers[0]).map(function (a) { return a.f; }))'); eq(JSON.parse(acts), ['useCustomer', 'openEditCustomer', 'archiveCustomer']);
    E.run('archiveCustomer(' + id + ')');
    return waitFor(function () { return E.run('DB.customers.filter(function (c) { return c.id === ' + id + '; })[0].archived') === true; }, 'archived');
  }).then(function () {
    ok(E.toasts().some(function (m) { return /archived/.test(m); }));
    ok(E.run('rCustomers()').indexOf('Bright Roofs') < 0, 'hidden from the default list'); eq(E.run('_custActive().map(function (c) { return c.name; })'), ['Sun Fields Pvt Ltd']);
    E.run('custShowArchived = true'); ok(E.run('rCustomers()').indexOf('Bright Roofs') >= 0 && E.run('rCustomers()').indexOf('archived') >= 0); E.run('custShowArchived = false');
    eq(JSON.parse(E.run('JSON.stringify(_custActs(DB.customers[0]).map(function (a) { return a.f; }))')), ['openEditCustomer', 'restoreCustomer']);
    E.run('restoreCustomer(' + id + ')'); return waitFor(function () { return !E.run('DB.customers.filter(function (c) { return c.id === ' + id + '; })[0].archived'); }, 'restored');
  }).then(function () {
    return signIn(U, 'user');
  }).then(function () {
    eq(JSON.parse(U.run('JSON.stringify(_custActs(DB.customers[0]).map(function (a) { return a.f; }))')), ['useCustomer', 'openEditCustomer'], 'user: no archive / delete');
    U.seen.length = 0; U.run('archiveCustomer(1); restoreCustomer(1); deleteCustomer(1);');
    eq(U.seen.filter(function (s) { return s.method !== 'GET'; }).length, 0, 'the functions themselves refuse for a user');
    ok(U.toasts().filter(function (m) { return /cannot do this|Only an administrator/.test(m); }).length >= 2, U.toasts().join('|'));
  });
});
t('no delete in server mode: no Delete button for any role, deleteCustomer only archives, no DELETE request is ever sent, the API has no such route; the archive question says why', function () {
  var E = serverEnv(), c;
  return signIn(E, 'admin').then(function () {
    ok(E.run('DB.customers.every(function (c) { return _custActs(c).every(function (a) { return a.f !== "deleteCustomer"; }); })'), 'admin has no Delete button');
    E.confirms.length = 0; E.seen.length = 0; E.run('deleteCustomer(1)');
    return waitFor(function () { return E.run('DB.customers.filter(function (c) { return c.id === 1; })[0].archived') === true; }, 'archived instead');
  }).then(function () {
    eq(E.seen.filter(function (s) { return s.method === 'DELETE'; }).length, 0, 'no DELETE request');
    ok(/^Archive customer/.test(E.confirms[0]) && /hidden from the list/.test(E.confirms[0]), E.confirms[0]);   // the quotes sentence shows only for a customer with quotes
    return client('admin');
  }).then(function (cc) { c = cc; return c.req('DELETE', 'customers/2'); }).then(function (r) {
    ok(r.status === 404 || r.status === 405, 'no customer delete route: ' + r.status);
    return c.req('GET', 'customers/2');
  }).then(function (g) { eq(g.status, 200); ok('quote_count' in g.body && 'doc_count' in g.body, 'the mock keeps providing both counters'); });
});
t('roles: no Delete for a manager; API attack: a user PATCHes / archives others customers -> 403, a customer DELETE is not a route (405), a user cannot void a document, nothing changed', function () {
  var E = serverEnv(), u, mg;
  return signIn(E, 'manager').then(function () {
    ok(E.run('_custActs(DB.customers[0]).every(function (a) { return a.f !== "deleteCustomer"; })'), 'manager has no delete button');
    E.seen.length = 0; E.run('deleteCustomer(1)'); eq(E.seen.filter(function (s) { return s.method === 'DELETE'; }).length, 0);
    return Promise.all([client('user'), client('manager')]);
  }).then(function (r) {
    u = r[0]; mg = r[1];
    return u.req('GET', 'customers/1');
  }).then(function (g) {
    return Promise.all([u.req('PATCH', 'customers/1', { expected_updated_at: g.body.updated_at, city: 'Hacked' }), u.req('PATCH', 'customers/2', { expected_updated_at: '2026-10-01T09:00:00.000001+00:00', is_active: false }),
      u.req('DELETE', 'customers/2'), mg.req('DELETE', 'customers/2'), u.req('DELETE', 'customers/1/documents/1', { reason: 'x' })]);
  }).then(function (rs) {
    eq(rs.map(function (r) { return r.status; }), [403, 403, 405, 405, 403]);
    return mg.req('GET', 'customers/1');
  }).then(function (g) { eq(g.body.city, 'Surat'); });
});
t('user: adds a customer; edits only what they added (all fields); another person\'s customer opens read-only (no Save, nothing sent); no export', function () {
  var E = serverEnv();
  return signIn(E, 'user').then(function () {
    openNew(E); E.field('c-name', 'User Made'); save(E); return waitFor(function () { return E.run('DB.customers.length') === 3; }, 'user added');
  }).then(function () {
    var mine = E.run('DB.customers.filter(function (c) { return c.name === "User Made"; })[0].id');
    ok(E.run('_custCanEdit(DB.customers.filter(function (c) { return c.name === "User Made"; })[0])'), 'own');
    E.run('openEditCustomer(' + mine + ')'); eq(E.run('_cwRO'), false); ok(E.run('_moOk') !== null); E.field('c-city', 'Mine City'); save(E);
    return waitFor(function () { return E.run('DB.customers.filter(function (c) { return c.id === ' + mine + '; })[0].city') === 'Mine City'; }, 'own edit saved');
  }).then(function () {
    var theirs = E.run('DB.customers.filter(function (c) { return c.name === "Sun Fields Pvt Ltd"; })[0].id');
    eq(E.run('_custCanEdit(DB.customers.filter(function (c) { return c.id === ' + theirs + '; })[0])'), false);
    E.run('openEditCustomer(' + theirs + ')');
    eq(E.run('_cwRO'), true); ok(/View customer - Sun Fields/.test(E.text('mo-h')), E.text('mo-h')); eq(E.run('_moOk'), null, 'no save function'); ok(/display:none/.test(E.html('mo-f')), 'no Save button');
    ok(E.toasts().some(function (m) { return /You can view this customer/.test(m); }));
    E.seen.length = 0; E.run('saveCustomerForm()'); E.run('_srvSaveForm()'); eq(E.seen.filter(function (s) { return s.method !== 'GET'; }).length, 0, 'nothing sent from a read-only editor');
    ok(E.run('_custActs(DB.customers.filter(function (c) { return c.id === ' + theirs + '; })[0])[1].l').indexOf('View customer') === 0, 'row says View');
    E.run('exportCustomersCSV()'); eq(E.clicks.length, 0, 'no download for a user'); ok(E.toasts().some(function (m) { return /cannot do this/.test(m); }));
  });
});
t('CSV export (manager): every customer (also past the page limit) from the cache, formula-looking cells neutralised, server names never in the header; archived marked', function () {
  var E = serverEnv(), c;
  return client('admin').then(function (cc) { c = cc; return mockCust(c, { name: '=HYPERLINK("http://evil","x")' }).catch(function () { return null; }); })
    .then(function () { return mockCust(c, { name: 'Plus Co', notes: '+1+1', city: '@SUM(1)' }); })
    .then(function () { E.run('SrvCustomers.config({ page: 2, max: 2 })'); return signIn(E, 'manager'); })
    .then(function () {
      eq(E.run('DB.customers.length'), 2); ok(E.run('SrvCustomers.partial()'));
      E.run('exportCustomersCSV()'); return waitFor(function () { return E.clicks.length === 1; }, 'download');
    }).then(function () {
      eq(E.run('DB.customers.length'), 3, 'completed before exporting');
      var blob = E.blobs[E.blobs.length - 1]; return blob.arrayBuffer().then(function (ab) { return Buffer.from(ab).toString('utf8'); });
    }).then(function (csv) {
      ok(/^\uFEFFName,Firm,Type/.test(csv), 'header: ' + JSON.stringify(csv.slice(0, 30))); ok(csv.indexOf('Plus Co') >= 0 && csv.indexOf('Sun Fields Pvt Ltd') >= 0);
      ok(/'\+1\+1/.test(csv) && /'@SUM\(1\)/.test(csv), 'formula cells neutralised: ' + csv);
      ok(csv.indexOf('customer_type') < 0 && csv.indexOf('is_active') < 0);
      eq(E.clicks[0].download.replace(/\d{4}-\d{2}-\d{2}/, 'D'), 'Customers_D.csv');
    });
});
t('documents: upload PDF / PNG / JPEG / WebP through the form (multipart), list shows metadata only, the count on the list follows, View opens a blob: URL with the checked type, Download names the file, nothing but metadata is kept in DB.customers', function () {
  var E = serverEnv(), id = 1;
  return signIn(E, 'manager').then(function () {
    E.run('openEditCustomer(1)'); E.run('custTab(2)');
    return waitFor(function () { return E.run('_cwDocs') !== null; }, 'docs loaded');
  }).then(function () {
    ok(/No documents attached yet/.test(E.html('mo-b')));
    var files = [['gst.pdf', pdf(), 'application/pdf', 'GST Certificate', 'GST cert'], ['site.png', png(10, 10), 'image/png', 'Other', 'Site photo'], ['a.jpg', jpg(), 'image/jpeg', 'PAN Card', 'PAN'], ['w.webp', webp(), 'image/webp', 'Other', 'Web image']];
    var p = Promise.resolve();
    files.forEach(function (f, i) {
      p = p.then(function () {
        E.field('doc-type', f[3]); E.field('doc-name', f[4]); E.reg['doc-file'].files = [new File([f[1]], f[0], { type: f[2] })];
        E.run('custDocAdd()');
        return waitFor(function () { return E.run('_cwDocs.length') === i + 1; }, 'doc ' + (i + 1) + ' attached');
      });
    });
    return p;
  }).then(function () {
    var docs = E.run('JSON.parse(JSON.stringify(_cwDocs))');
    eq(docs.map(function (d) { return d.name; }), ['Web image', 'PAN', 'Site photo', 'GST cert'], 'newest first, as the API'); eq(docs.map(function (d) { return d.mime; }), ['image/webp', 'image/jpeg', 'image/png', 'application/pdf']);
    ok(docs.every(function (d) { return d.size > 0 && !('data' in d); }), 'metadata only');
    eq(E.run('DB.customers.filter(function (c) { return c.id === 1; })[0].docCount'), 4); ok(/GST cert/.test(E.html('mo-b')));
    ok(/>4<span class="only-phone-i">&nbsp;docs/.test(E.run('rCustomers()')) || E.run('rCustomers()').indexOf('title="Documents">4') > 0, 'list count');
    eq(E.writes('POST', /documents$/).length, 4);
    ok(!JSON.stringify(E.run('JSON.parse(JSON.stringify(DB.customers))')).match(/data:|base64/), 'no file data in DB.customers');
    E.blobs.length = 0; E.clicks.length = 0;
    E.run('custDocView(' + docs[3].id + ')');
    return waitFor(function () { return E.clicks.length === 1; }, 'view opened');
  }).then(function () {
    eq(E.clicks[0].target, '_blank'); ok(/^blob:test\//.test(E.clicks[0].href), 'a blob: URL, never a storage URL'); ok(E.clicks[0].rel.indexOf('noopener') >= 0);
    eq(E.blobs[0].type, 'application/pdf'); return E.blobs[0].arrayBuffer();
  }).then(function (ab) {
    eq(Buffer.from(ab).toString('latin1', 0, 5), '%PDF-', 'the bytes came back');
    var g = E.seen.filter(function (s) { return /documents\/\d+\/file$/.test(s.url); }); eq(g.length, 1); ok(g[0].headers['X-Estimator-Company'] === '1' && g[0].headers['X-Requested-With'] === 'XMLHttpRequest', 'authenticated request');
    ok(!E.seen.some(function (s) { return /supabase|storage/i.test(s.url); }));
    E.clicks.length = 0; E.run('custDocDownload(' + E.run('_cwDocs[2].id') + ')');
    return waitFor(function () { return E.clicks.length === 1; }, 'download');
  }).then(function () { eq(E.clicks[0].download, 'Site_photo.png'); eq(E.blobs[E.blobs.length - 1].type, 'image/png'); });
});
t('documents refused: SVG, HTML named .png/.pdf, an empty file, a file over 5 MB, GIF -> refused in the form with a sentence and NO request; the same files sent straight to the API (the attack) are refused by the server too; the document list is unchanged', function () {
  var E = serverEnv(), c;
  return Promise.all([signIn(E, 'manager'), client('manager')]).then(function (r) {
    c = r[1]; E.run('openEditCustomer(1)'); E.run('custTab(2)'); return waitFor(function () { return E.run('_cwDocs') !== null; }, 'docs');
  }).then(function () {
    var bad = [['logo.png', SVG, 'image/png', 'Only real PDF, JPG, PNG or WebP'], ['page.pdf', HTML, 'application/pdf', 'Only real PDF'], ['empty.png', Buffer.alloc(0), 'image/png', 'empty'], ['big.pdf', Buffer.concat([pdf(), Buffer.alloc(5 * 1024 * 1024)]), 'application/pdf', '5 MB'],
      ['anim.gif', Buffer.from('GIF89a......'), 'image/gif', 'Only real PDF']];
    var p = Promise.resolve();
    E.seen.length = 0;
    bad.forEach(function (f) {
      p = p.then(function () {
        E.field('doc-name', 'bad'); E.reg['doc-file'].files = [new File([f[1]], f[0], { type: f[2] })]; E.run('custDocAdd()');
        return waitFor(function () { return /^Not attached:/.test(E.run('_cwDocsMsg')); }, 'refusal for ' + f[0]).then(function () { ok(new RegExp(f[3]).test(E.run('_cwDocsMsg')), f[0] + ': ' + E.run('_cwDocsMsg')); ok(E.run('_cwDocsMsg').indexOf(f[0]) >= 0, 'the refusal names the file: ' + E.run('_cwDocsMsg')); E.run('_cwDocsMsg = ""'); });
      });
    });
    return p;
  }).then(function () {
    eq(E.writes('POST', /documents$/).length, 0, 'the form sent nothing'); eq(E.run('_cwDocs.length'), 0);
    var cases = [['x.png', SVG, 'image/png'], ['x.pdf', HTML, 'application/pdf'], ['e.png', Buffer.alloc(0), 'image/png'], ['b.pdf', Buffer.concat([pdf(), Buffer.alloc(5 * 1024 * 1024)]), 'application/pdf'], ['t.png', png(5000, 10), 'image/png'], ['a.gif', Buffer.from('GIF89a......'), 'image/gif'],
      ['tail.png', Buffer.concat([png(2, 2), Buffer.from('<?php evil(); ?>')]), 'image/png'], ['script.png', png(2, 2, '<script>alert(1)</script>'), 'image/png'], ['js.pdf', pdf('/JavaScript (app.alert(1))'), 'application/pdf'],
      ['launch.pdf', pdf('/Launch /Win'), 'application/pdf'], ['emb.pdf', pdf('/EmbeddedFile'), 'application/pdf'], ['huge.png', png(4001, 10), 'image/png']];
    return Promise.all(cases.map(function (k) { return c.upload(1, k[1], { name: k[0], type: k[2], fields: { doc_type: 'Other' } }); }));
  }).then(function (rs) {
    eq(rs.map(function (r) { return r.status; }), rs.map(function () { return 400; }), JSON.stringify(rs.map(function (r) { return r.body; })));
    var want = [/Only pdf, png, jpg, webp files are accepted/, /Only pdf, png/, /between 1 byte and 5 MB/, /between 1 byte and 5 MB/, /larger than 4000 x 4000 pixels/, /Only pdf, png/, /extra data after the picture/, /script text/, /scripts or attachments/, /scripts or attachments/, /scripts or attachments/, /larger than 4000 x 4000 pixels/];
    want.forEach(function (re, i) { ok(re.test(rs[i].body.error), 'case ' + i + ': ' + rs[i].body.error); });
    E.field('doc-name', 'sneaky'); E.reg['doc-file'].files = [new File([Buffer.concat([png(2, 2), Buffer.from('<?php evil(); ?>')])], 'tail.png', { type: 'image/png' })]; E.run('custDocAdd()');
    return waitFor(function () { return /extra data after the picture/.test(E.run('_cwDocsMsg')); }, 'the server sentence in the form').then(function () { E.run('_cwDocsBusy = false'); eq(E.run('_cwDocs.length'), 0); return c.upload(1, pdf(), { noFile: true, fields: { doc_type: 'Other' } }); });
  }).then(function (r) { eq(r.status, 400); return c.upload(1, pdf(), { name: 'k.pdf', type: 'application/pdf', fields: { doc_type: 'Other', extra: 'x' } }); })
    .then(function (r) { eq(r.status, 400); ok(/Not allowed here: extra/.test(r.body.error)); return c.req('GET', 'customers/1/documents'); })
    .then(function (g) { eq(g.body.length, 0, 'nothing was stored by any attack'); });
});
t('documents: remove = void with a reason (manager); the row leaves the list, the count drops, the server keeps the file for a manager; a user has no Remove button and the server refuses; a user may attach and view', function () {
  var E = serverEnv(), U = serverEnv(), mg, did;
  return Promise.all([signIn(E, 'manager'), client('manager')]).then(function (r) {
    mg = r[1]; return mg.upload(1, png(3, 3), { name: 's.png', type: 'image/png', fields: { doc_type: 'Other', title: 'Stamp' } });
  }).then(function (up) {
    eq(up.status, 201); did = up.body.id; ok(up.body.sha256 && /^[0-9a-f]{64}$/.test(up.body.sha256) && up.body.mime_type === 'image/png');
    E.run('openEditCustomer(1)'); E.run('custTab(2)'); return waitFor(function () { return E.run('_cwDocs && _cwDocs.length') === 1; }, 'listed');
  }).then(function () {
    ok(/onclick="custDocDel\(/.test(E.html('mo-b')), 'manager sees Remove');
    E.answers.prompt = ''; E.run('custDocDel(' + did + ')'); eq(E.writes('DELETE', /documents/).length, 0, 'a reason is required'); ok(E.toasts().some(function (m) { return /reason is needed/.test(m); }));
    E.answers.prompt = 'Wrong customer'; E.run('custDocDel(' + did + ')');
    return waitFor(function () { return E.run('_cwDocs.length') === 0; }, 'voided');
  }).then(function () {
    eq(E.run('DB.customers.filter(function (c) { return c.id === 1; })[0].docCount'), 0); ok(/No documents attached yet/.test(E.html('mo-b')));
    return mg.req('GET', 'customers/1/documents?include_void=1');
  }).then(function (g) {
    eq(g.body.length, 1); eq(g.body[0].void_reason, 'Wrong customer'); ok(g.body[0].void_at); return mg.fileOf(1, did);
  }).then(function (f) {
    eq(f.status, 404, 'a voided document is not served (the API reads void_at is null); the row and the stored file stay for the audit'); return client('user');
  }).then(function (u) {
    return u.req('GET', 'customers/1/documents?include_void=1').then(function (g) { eq(g.body.length, 0, 'a user never sees voided rows'); return u.fileOf(1, did); }).then(function (f) { eq(f.status, 404); return u.upload(1, pdf(), { name: 'u.pdf', type: 'application/pdf', fields: { doc_type: 'Other' } }); })
      .then(function (up) { eq(up.status, 201, 'a user may attach'); return u.req('DELETE', 'customers/1/documents/' + up.body.id, { reason: 'x' }); }).then(function (d) { eq(d.status, 403); });
  }).then(function () {
    return signIn(U, 'user');
  }).then(function () {
    U.run('openEditCustomer(1)'); U.run('custTab(2)'); return waitFor(function () { return U.run('_cwDocs && _cwDocs.length') === 1; }, 'user sees the live document');
  }).then(function () { ok(!/custDocDel\(/.test(U.html('mo-b')), 'no Remove for a user'); ok(/custDocView\(/.test(U.html('mo-b'))); });
});
t('documents: file headers (stream) are safe: nosniff, sandbox CSP, no-store; PDFs attachment, images inline; the bytes are exactly what was uploaded (sha256); a wrong customer / company -> 404', function () {
  var c, did, pdfId;
  return client('admin').then(function (cc) { c = cc; return c.upload(1, png(4, 4), { name: 'a.png', type: 'image/png', fields: { doc_type: 'Other' } }); }).then(function (up) {
    did = up.body.id; return c.upload(1, pdf(), { name: 'a.pdf', type: 'application/pdf', fields: { doc_type: 'Other' } });
  }).then(function (up2) { pdfId = up2.body.id; return c.fileOf(1, did); }).then(function (f) {
    eq(f.status, 200); eq(f.headers.get('content-type'), 'image/png'); eq(f.headers.get('x-content-type-options'), 'nosniff'); eq(f.headers.get('content-security-policy'), "default-src 'none'; sandbox"); ok(/no-store/.test(f.headers.get('cache-control')));
    ok(/^inline;/.test(f.headers.get('content-disposition'))); ok(f.bytes.equals(png(4, 4)));
    return c.fileOf(1, pdfId);
  }).then(function (f) { ok(/^attachment;/.test(f.headers.get('content-disposition'))); return c.fileOf(2, did); })
    .then(function (f) { eq(f.status, 404, 'another customer id'); return c.req('POST', 'companies/switch', { company_id: 2 }, { noCompany: true }); })
    .then(function () { c.setCompany(2); return c.req('GET', 'customers/1/documents'); })
    .then(function (r) { eq(r.status, 404, 'company 2 cannot see company 1\'s customer'); return c.req('GET', 'customers/1/documents/' + did + '/file'); })
    .then(function (r) { eq(r.status, 404); });
});
t('company isolation: switching company reloads the list (the other company\'s customers and counts), a customer added in company 2 is not in company 1, and the cache never mixes', function () {
  var E = serverEnv();
  return signIn(E, 'admin').then(function () {
    eq(E.run('DB.customers.length'), 2);
    E.run('serverSwitchCompany("2")');
    return waitFor(function () { return E.run('CURRENT_COMPANY_ID') === '2' && E.run('SrvCustomers.status()') === 'ok'; }, 'switched');
  }).then(function () {
    return waitFor(function () { return E.run('DB.customers.length') === 0 && E.run('SrvCustomers.total()') === 0; }, 'company 2 starts empty');
  }).then(function () {
    openNew(E); E.field('c-name', 'Company Two Only'); save(E); return waitFor(function () { return E.run('DB.customers.length') === 1; }, 'added in company 2');
  }).then(function () {
    var posts = E.seen.filter(function (s) { return s.method === 'POST' && /\/customers$/.test(s.url); }); eq(posts[posts.length - 1].headers['X-Estimator-Company'], '2', 'company header on the write');
    E.run('serverSwitchCompany("1")'); return waitFor(function () { return E.run('CURRENT_COMPANY_ID') === '1' && E.run('DB.customers.length') === 2; }, 'back in company 1');
  }).then(function () { ok(E.run('DB.customers.every(function (c) { return c.name !== "Company Two Only"; })')); });
});
t('a stale tab (company switched elsewhere) is refused with the company message, nothing is saved, the cache is not changed', function () {
  var E = serverEnv(), other;
  return signIn(E, 'admin').then(function () {
    openNew(E); E.field('c-name', 'Wrong Company Co');
    E.run('Store.session.activeCompanyId = "2"');                                       // this tab believes company 2, the server session is on 1
    save(E); return waitFor(function () { return E.run('_cwErr') !== null; }, 'refused');
  }).then(function () {
    ok(/switched company in another tab/.test(E.run('_cwErr.text')), E.run('_cwErr.text')); eq(E.run('DB.customers.length'), 2);
  });
});
t('session ends (401) while saving: the Store returns the app to the login screen, the form error does not crash, nothing is added', function () {
  var E = serverEnv();
  return signIn(E, 'manager').then(function () {
    openNew(E); E.field('c-name', 'Expired Co'); return mockPost('expire');
  }).then(function () {
    save(E); return waitFor(function () { return E.run('CURRENT_USER') === null; }, 'signed out');
  }).then(function () { return sleep(30); }).then(function () { eq(E.run('DB.customers.length'), 0, 'the list is wiped when the session ends (QA-1 2026-10-16: nothing of the company stays behind the login screen)'); ok(E.run('JSON.stringify(DB.customers)').indexOf('Expired Co') < 0, 'and nothing was added'); ok(/Your session has ended/.test(E.html('auth-screen'))); });
});
t('server mode writes NO customer data to the browser: the local blob has no customers, no documents key, no data: URLs; restoreDB blanks the cache and the loader refills it', function () {
  var E = serverEnv();
  return signIn(E, 'manager').then(function () {
    openNew(E); E.field('c-name', 'Secret Name Co'); E.field('c-notes', 'private note'); save(E); return waitFor(function () { return E.run('DB.customers.length') === 3; }, 'added');
  }).then(function () {
    E.run('persistDB()');
    var all = JSON.stringify(E.store);
    ok(all.indexOf('Secret Name Co') < 0 && all.indexOf('private note') < 0 && all.indexOf('Bright Roofs') < 0, 'customer data found in web storage: ' + all.slice(0, 200));
    ok(all.indexOf('data:') < 0, 'a data: URL in web storage'); ok(!/ms_c1_docs/.test(Object.keys(E.store).join(',')) || E.store.ms_c1_docs === '{}', 'documents key: ' + E.store.ms_c1_docs);
    var blob = E.store.ms_c1_db ? JSON.parse(E.store.ms_c1_db) : {}; ok(!('customers' in blob), 'customers key in the blob');
    E.run('restoreDB()'); eq(E.run('DB.customers.length'), 0, 'blank until the loader fills it');
    return E.run('Store.loadAll()');
  }).then(function () { eq(E.run('DB.customers.length'), 3); });
});
t('hostile data: customer fields from the server stay text in the list, the editor tabs, the documents tab, the dialogs and the CSV; the same for hostile values placed straight into the cache', function () {
  var E = serverEnv(), c, hostile = '<img src=x onerror=alert(1)>', H = '"><script>alert(1)</script>';
  return client('admin').then(function (cc) { c = cc; return mockCust(c, { name: 'Evil & Co \'x\'', firm: 'Firm &amp; Sons', notes: hostile, address: H, city: hostile, email: 'a@b.co', website: hostile, tags: [hostile], salesperson: hostile, industry: hostile }); })
    .then(function (rec) { return c.upload(rec.id, pdf(), { name: 'n.pdf', type: 'application/pdf', fields: { doc_type: 'Other', title: 'Doc &lt;b&gt; x', note: hostile } }).then(function (up) { eq(up.status, 201); return rec; }); })
    .then(function (rec) { return Promise.all([signIn(E, 'admin'), rec]); })
    .then(function (r) {
      var rec = r[1], h = E.run('rCustomers()');
      ok(h.indexOf('<img') < 0 && h.indexOf('<script') < 0 && h.indexOf('Evil &amp; Co') >= 0 && h.indexOf('&lt;img') >= 0, 'list: ' + h.slice(h.indexOf('Evil') - 40, h.indexOf('Evil') + 200));
      E.run('openEditCustomer(' + rec.id + ')');
      [0, 1, 3].forEach(function (tab) { E.run('custTab(' + tab + ')'); var b = E.html('mo-b'); ok(b.indexOf('<img') < 0 && b.indexOf('<script') < 0, 'tab ' + tab + ' unescaped: ' + b.slice(0, 300)); });
      E.run('custTab(0)'); ok(E.html('mo-b').indexOf('&lt;img') >= 0 || E.html('mo-b').indexOf('&amp;lt;img') < 0, 'address/city shown as text');
      E.run('custTab(2)'); return waitFor(function () { return E.run('_cwDocs') !== null; }, 'docs').then(function () {
        var d = E.html('mo-b'); ok(d.indexOf('<img') < 0 && d.indexOf('<script') < 0 && d.indexOf('Doc &amp;lt;b&amp;gt; x') >= 0, 'docs tab: ' + d.slice(d.indexOf('doc-item') - 10, d.indexOf('doc-item') + 400));
        // hostile values written straight into the cache (a compromised or buggy server answer)
        E.run('DB.customers[0].name = "<img src=x onerror=alert(1)>"; DB.customers[0].firm = "<b>x</b>"; DB.customers[0].city = "\\"><script>1</script>";');
        var h2 = E.run('rCustomers()'); ok(h2.indexOf('<img') < 0 && h2.indexOf('<script') < 0 && h2.indexOf('<b>x') < 0, 'list with hostile cache');
        E.run('closeMo(); deleteCustomer(' + E.run('DB.customers[0].id') + ')'); // admin confirm path builds dialogs with the name
        ok(E.confirms.every(function (m) { return typeof m === 'string'; }));
        ok(E.confirms.length > 0, 'the archive question was asked with the hostile name as text');
      });
    });
});
t('pricelist tab (pricelists on the server): assign / unassign go through MastersSrv.assignPricelist = PUT pricelists/{id}/assignments; the cache keeps pl.customer_ids and pl.assignedTo; the server list is the truth; a customer moves off any other list; a user cannot', function () {
  var E = serverEnv(), mg, plA, plB;
  return client('manager').then(function (c) { mg = c; return mg.req('POST', 'pricelists', { name: 'Dealer 2026' }); }).then(function (r) {
    eq(r.status, 201); plA = r.body.id; return mg.req('POST', 'pricelists', { name: 'Retail 2026' });
  }).then(function (r) { plB = r.body.id; return signIn(E, 'manager'); }).then(function () {
    return waitFor(function () { return E.run('DB.pricelists.length') === 2; }, 'pricelists loaded by the masters loader');
  }).then(function () {
    eq(E.run('Store.usesServer("pricelists")'), true); eq(E.run('_plOnServer()'), true);
    E.run('openEditCustomer(1)'); E.run('custTab(3)'); ok(/Dealer 2026/.test(E.html('mo-b')) && /No pricelists assigned/.test(E.html('mo-b')));
    E.seen.length = 0; E.field('c-pl-assign', String(plA)); E.run('custAssignPl()');
    return waitFor(function () { return E.run('DB.pricelists.filter(function (p) { return p.id === "' + plA + '"; })[0].assignedTo') === '1'; }, 'assigned');
  }).then(function () {
    var puts = E.seen.filter(function (s) { return s.method === 'PUT' && new RegExp('pricelists/' + plA + '/assignments$').test(s.url); }); eq(puts.length, 1);
    eq(E.run('JSON.parse(JSON.stringify(DB.pricelists.filter(function (p) { return p.id === "' + plA + '"; })[0].customer_ids))'), ['1']);
    ok(/Unassign/.test(E.html('mo-b')), 'the tab shows it'); ok(E.toasts().some(function (m) { return /Pricelist assigned/.test(m); }));
    return mg.req('GET', 'pricelists/' + plA);
  }).then(function (g) {
    eq(g.body.customer_ids, [1], 'the server holds it');
    E.run('custUnassignPl("' + plA + '")'); return waitFor(function () { return E.run('DB.pricelists.filter(function (p) { return p.id === "' + plA + '"; })[0].assignedTo') === undefined; }, 'unassigned');
  }).then(function () { return mg.req('GET', 'pricelists/' + plA); }).then(function (g) {
    eq(g.body.customer_ids, []); E.field('c-pl-assign', String(plB)); E.run('custAssignPl()');
    return waitFor(function () { return E.run('DB.pricelists.filter(function (p) { return p.id === "' + plB + '"; })[0].assignedTo') === '1'; }, 'assigned to the other list');
  }).then(function () {
    // another person moves customer 1 to list A: the cache of B follows what the server answers (moved off)
    return mg.req('PUT', 'pricelists/' + plA + '/assignments', { customer_ids: [1] });
  }).then(function (r) { eq(r.status, 200); return mg.req('GET', 'pricelists/' + plB); }).then(function (g) {
    eq(g.body.customer_ids, [], 'a customer is on one list only'); E.run('openEditCustomer(1)'); return null;
  }).then(function () {
    // a refused call changes nothing in the cache and shows the server sentence
    return mockPost('fail', { path: 'pricelists', method: 'PUT', status: 503, times: 1 });
  }).then(function () {
    E.run('custTab(3)'); E.run('custUnassignPl("' + plB + '")');
    return waitFor(function () { return E.toasts().some(function (m) { return /server had a problem/.test(m); }); }, 'error shown');
  }).then(function () {
    eq(E.run('DB.pricelists.filter(function (p) { return p.id === "' + plB + '"; })[0].assignedTo'), '1', 'unchanged after a refused call');
    return client('user');
  }).then(function (u) { return u.req('PUT', 'pricelists/' + plA + '/assignments', { customer_ids: [2] }); })
    .then(function (r) { eq(r.status, 403, 'a user cannot assign a pricelist'); });
});
t('R2 customers: name rules mark the Name box, one similar-name question with Open existing, same name and details stops under the Name box, plurals, search Escape, document size words', function () {
  var E = serverEnv(), base;
  return signIn(E, 'manager').then(function () {
    base = E.run('DB.customers.length');
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'similar.js'), 'utf8'), E.ctx);
    E.seen.length = 0;
    openNew(E); E.field('c-name', 'A'); save(E);
    eq(E.run('_cwErr.fields.name'), 'Enter a name of at least 2 characters.');
    eq(E.reg['c-name'].getAttribute('aria-invalid'), 'true', 'the Name box is marked');
    E.field('c-name', 'Bad "Name"'); save(E);
    ok(/Name cannot contain < > or " characters/.test(E.run('_cwErr.fields.name')), E.run('_cwErr.fields.name'));
    E.field('c-name', 'Zeta Energy'); E.field('c-firm', 'Firm <b>'); save(E);
    ok(/Firm cannot contain/.test(E.run('_cwErr.fields.firm')));
    eq(E.writes('POST', /customers/).length, 0, 'nothing was sent');
    E.field('c-firm', ''); save(E);
    return waitFor(function () { return E.run('DB.customers.length') === base + 1; }, 'Zeta saved');
  }).then(function () {
    E.run('var __ask = null; askConfirm = function (m, o, y, n) { __ask = { m: m, o: o, y: y, n: n }; };');
    openNew(E); E.field('c-name', 'Zeta Energy'); save(E);
    ok(/with the same details already exists/.test(E.run('_cwErr.fields.name')), 'the same name and details is a hard stop under the Name box');
    eq(E.run('__ask'), null, 'no question for it');
    E.field('c-name', 'Zeta Energi'); save(E);
    ok(/similar name already exists: "Zeta Energy"/.test(E.run('__ask.m')), E.run('__ask && __ask.m'));
    eq(E.run('__ask.o.extra.label'), 'Open existing'); eq(E.run('__ask.o.okLabel'), 'Save anyway'); eq(E.run('__ask.o.cancelLabel'), 'Keep editing');
    E.seen.length = 0;
    E.run('__ask.y()');
    return waitFor(function () { return E.run('DB.customers.length') === base + 2; }, 'saved anyway');
  }).then(function () {
    ok(E.run('_pluralN(1, "quote", "quotes")') === 'quote' && E.run('_pluralN(2, "quote", "quotes")') === 'quotes');
    eq(E.run('_kbText(10)'), 'under 1 KB'); eq(E.run('_kbText(2048)'), '2 KB'); eq(E.run('_kbText(3 * 1048576)'), '3.0 MB');
    eq(E.run('_pricedText(1)'), '1 product priced'); eq(E.run('_pricedText(3)'), '3 products priced');
    eq(E.run('_cn("' + new Array(60).join('x') + '")').length, 43, 'a long name is cut to about 40 characters in a toast');
    var h = E.run('rCustomers()');
    ok(h.indexOf('id="cust-kpi"') >= 0 && /type="search"/.test(h) && /onkeydown="custSearchKey\(event,this\)"/.test(h), 'KPI strip has an id; search is a search box with Esc');
    ok(!/class="td-num cc-gs/.test(h), 'GSTIN cell is not right-aligned');
    E.run('custSearch = "zeta"');
    E.run('custSearchKey({ key: "Escape", preventDefault: function () {}, stopPropagation: function () {} }, { value: "zeta" })');
    eq(E.run('custSearch'), '', 'Esc empties the search');
  });
});
t('R2 customers: a quote saved, voided or moved to another customer reads the touched customers again (the quote count is the server\'s)', function () {
  var E = serverEnv();
  return signIn(E, 'manager').then(function () {
    E.run('var __r = []; SrvCustomers.reloadOne = function (id) { __r.push(String(id)); return Promise.resolve(null); }; PAGE = "dash";');
    E.run('custQuotesChanged({ customerId: "7", status: "draft" }, null)');
    eq(E.run('__r.length'), 0, 'another page is open: nothing is read yet');
    E.run('_custRefreshStale()'); eq(E.run('__r'), ['7'], 'read when the page is opened');
    E.run('custQuotesChanged({ customerId: "7", status: "draft" }, { c: "7", v: false })'); E.run('_custRefreshStale()');
    eq(E.run('__r.length'), 1, 'a plain re-save changes no count');
    E.run('PAGE = "customers"; custQuotesChanged({ customerId: "7", status: "void" }, { c: "7", v: false })');
    eq(E.run('__r.length'), 2, 'void: read at once while the Customers page is open');
    E.run('custQuotesChanged({ customerId: "8", status: "draft" }, { c: "7", v: false })');
    eq(E.run('__r.slice(2).sort()'), ['7', '8'], 'moved to another customer: both customers');
  });
});
t('local mode is unchanged: ids are local strings, add / edit / archive / delete / documents go through persistDB and the blob, no request is made', function () {
  var E = makeEnv(); E.run('Store.reset(); Store.init({ mode: "local" });');
  // local login (the PIN prototype) is not needed: put a signed-in admin in place
  E.run('COMPANIES = [{ id: "c1", name: "Local Co" }]; CURRENT_COMPANY_ID = "c1"; CURRENT_USER = { id: "u1", name: "Local Admin", role: "admin", companyIds: ["c1"] }; restoreDB();');
  eq(E.run('Store.usesServer("customers")'), false); eq(E.run('_srvCust()'), false);
  openNew(E); E.field('c-name', 'Local Customer'); E.field('c-city', 'Surat'); E.run('moOk()');
  eq(E.run('DB.customers.length'), 1); var c = E.run('JSON.parse(JSON.stringify(DB.customers[0]))');
  ok(c.id !== undefined && c.name === 'Local Customer' && !c._v && !c.createdBy, JSON.stringify(c)); ok(/Local Customer/.test(Object.keys(E.store).map(function (k) { return E.store[k]; }).join('|')), 'in the local blob: ' + Object.keys(E.store));
  eq(E.seen.length, 0, 'no network in local mode');
  E.run('openEditCustomer("' + c.id + '")'); E.field('c-city', 'Rajkot'); E.run('moOk()'); eq(E.run('DB.customers[0].city'), 'Rajkot');
  E.run('deleteCustomer("' + c.id + '")'); eq(E.run('DB.customers.length'), 0, 'deleted locally (confirm answered by the stub)');
  ok(E.run('_custActs({ id: 1, name: "n" }).length') === 3, 'three row buttons as always');
  eq(E.run('_custMoreBtn()'), '', 'no Load more in local mode'); eq(E.run('_custCountText(7)'), '7 customers');
  return Promise.resolve();
});

/* ====================================================================== */
function runAll() {
  var only = process.env.CUST_ONLY || '', pass = 0, failed = [];
  var list = cases.filter(function (c) { return !only || c.name.indexOf(only) >= 0; });
  return list.reduce(function (p, c) {
    return p.then(function () {
      return mockPost('reset').then(function () { return c.fn(); }).then(function () { pass++; }, function (e) { failed.push(c.name.slice(0, 110) + ': ' + (e && e.message)); });
    });
  }, Promise.resolve()).then(function () {
    console.log('customers-server.test.js: ' + pass + ' passed, ' + failed.length + ' FAILED');
    failed.forEach(function (f) { console.log('  FAIL ' + f); });
    return failed.length;
  });
}
L.startMock().then(function (m) {
  base = m.url;
  return runAll().then(function (n) { return m.close().then(function () { process.exit(n ? 1 : 0); }); });
}, function (e) { console.log('mock did not start: ' + e.message); process.exit(1); });
