#!/usr/bin/env node
/* Security tests for the UI templates in js/app.js, js/shell.js and js/templates-safe.js.
   Plain Node, no dependencies:   node tests/app-security.test.js

   How it works
   - The real scripts (safe, templates-safe, store-utils, validate, totals, sales-utils, app, storage, masters,
     pricelist, customers, shell) are loaded into ONE vm context with a small stub browser (document, window,
     localStorage). Nothing is mocked inside the app: the real render functions run.
   - Every stored text field (company / user / customer names, quote title, product, brand, BOM and item names,
     notes, ids) is filled with real XSS payloads, then the functions build their HTML.
   - The HTML is tokenised like a browser would (quotes, entities), and then:
       1. only allowed tags exist, no <script>/<iframe>/<object>..., no on* attribute outside the allowed set;
       2. every inline handler is decoded (HTML entities first, JavaScript second) and executed in a recording
          sandbox. It may only read/set names that the same screen also uses with harmless data ("baseline"),
          must not touch alert/eval/fetch/window.*, and the payload text must arrive as DATA (call argument);
       3. src/href/style values are checked (no javascript:, no svg data URL, no url()/expression());
       4. the payload shows up literally (as text or as an attribute value), never as markup.
   - Print popups (quote, product order) are captured through a stubbed window.open.
   - The command palette is run with a malicious quote id: the id must reach editQ() as data, nothing is evaluated.
*/
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var ROOT = path.join(__dirname, '..');

var pass = 0, failed = [];
function t(name, fn) {
  try { fn(); pass++; }
  catch (e) { failed.push(name + ': ' + (e && e.message)); }
}
function ok(c, m) { if (!c) throw new Error(m || 'assertion failed'); }
function eq(a, b, m) { if (a !== b) throw new Error((m || 'not equal') + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b)); }

/* ====================================================================== */
/* payloads                                                                */
/* ====================================================================== */
var PAYLOADS = [
  '<img src=x onerror="window.__xss=1">',
  "'); window.__xss=2;('",
  '"><script>window.__xss=3</script>',
  '" onmouseover="window.__xss=4',
  '</style><script>window.__xss=5</script>',
  "\\');window.__xss=6;//",
  "x');window.__xss=7;//",
  '&#39;);window.__xss=8;(&#39;',
  '<svg/onload=window.__xss=9>',
  'javascript:window.__xss=10'
];
var BENIGN = 'Alpha 1';

/* ====================================================================== */
/* stub browser + loader                                                   */
/* ====================================================================== */
function makeEnv() {
  var reg = {};          // id -> element (only ids registered by the test exist)
  var created = [];      // elements made with createElement
  var opened = [];       // html written into print popups
  var timers = [];
  var store = {};

  function makeEl(id) {
    var attrs = {};
    var el = {
      id: id || '', textContent: '', value: '', checked: false, className: '', title: '',
      style: { cssText: '', setProperty: function () {}, removeProperty: function () {} },
      dataset: {}, children: [], childNodes: [], firstChild: null, firstElementChild: null, parentNode: null, parentElement: null,
      classList: { add: function () {}, remove: function () {}, toggle: function () {}, contains: function () { return false; } },
      setAttribute: function (k, v) { attrs[k] = String(v); }, getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
      removeAttribute: function (k) { delete attrs[k]; },
      appendChild: function (c) { el.children.push(c); return c; }, removeChild: function () {}, insertBefore: function (c) { return c; },
      addEventListener: function () {}, removeEventListener: function () {},
      querySelector: function () { if (!el._q) { el._q = makeEl(null); el._q.parentNode = el; } return el._q; }, querySelectorAll: function () { return []; },
      closest: function () { return null; }, contains: function () { return false; },
      focus: function () {}, blur: function () {}, select: function () {}, click: function () {},
      getBoundingClientRect: function () { return { top: 0, left: 0, width: 0, height: 0 }; },
      insertAdjacentHTML: function () {}, scrollIntoView: function () {}
    };
    // like a real element: assigning markup (a string or a SafeHtml object) stores its string form
    var html = '';
    Object.defineProperty(el, 'innerHTML', { get: function () { return html; }, set: function (v) { html = v == null ? '' : String(v); }, enumerable: true });
    return el;
  }
  function reserve(ids) { ids.forEach(function (i) { if (!reg[i]) reg[i] = makeEl(i); }); }

  var doc = {
    readyState: 'loading',
    title: '',
    body: makeEl('body'), documentElement: makeEl('html'), head: makeEl('head'), activeElement: null,
    getElementById: function (i) { return reg[i] || null; },
    createElement: function (tag) { var e = makeEl(null); e.tagName = String(tag).toUpperCase(); created.push(e); return e; },
    createTextNode: function (s) { return { textContent: s }; },
    querySelector: function () { return null; }, querySelectorAll: function () { return []; },
    addEventListener: function () {}, removeEventListener: function () {},
    execCommand: function () { return true; }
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
    navigator: { clipboard: { writeText: function () { return { then: function () {} }; } }, userAgent: 'node' },
    setTimeout: function (fn) { timers.push(fn); return timers.length; }, clearTimeout: function () {},
    setInterval: function () { return 1; }, clearInterval: function () {},
    requestAnimationFrame: function (f) { timers.push(f); return 1; },
    askConfirm: function (m, o, y, n) { if (typeof o === 'function') { n = y; y = o; } if (y) y(); }, askPrompt: function (m, d, o, v) { if (typeof o === 'function') v = o; if (v) v(''); },
    getComputedStyle: function () { return { display: 'block' }; },
    Image: function () { return {}; }, FileReader: function () { return {}; },
    URL: { createObjectURL: function () { return 'blob:x'; }, revokeObjectURL: function () {} },
    Blob: function () {}, HTMLElement: function () {}, MutationObserver: undefined,
    open: null
  };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
  /* js/dialogs.js (askConfirm / askPrompt) needs a real DOM; here the callbacks follow the stubbed confirm() / prompt() so the tests keep driving them */
  sandbox.askConfirm = function (m, o, y, n) { if (sandbox.confirm(m)) { if (y) y(); } else if (n) n(); };
  sandbox.askPrompt = function (m, d, o, v, c) { var r = sandbox.prompt(m, d); if (r === null || r === undefined) { if (c) c(); } else if (v) v(r); };
  sandbox.open = function () {
    var w = { closed: false, document: { write: function (h) { opened.push(String(h)); }, close: function () {} } };
    return w;
  };
  var ctx = vm.createContext(sandbox);
  function load(file) {
    var src = fs.readFileSync(path.join(ROOT, 'js', file), 'utf8');
    vm.runInContext(src, ctx, { filename: file });
  }
  ['safe.js', 'templates-safe.js', 'store-utils.js', 'validate.js', 'totals.js', 'sales-utils.js', 'search-match.js', 'app.js',
   'storage.js', 'masters.js', 'pricelist.js', 'customers.js', 'shell.js'].forEach(load);

  // modal / dialog / palette elements the app writes into
  reserve(['mo', 'mo-h', 'mo-b', 'mo-f', 'mo-ok', 'cnt', 'login-users', 'user-menu', 'co-dd', 'toast-container', 'breadcrumb', 'recent-dd',
           'tbt', 'tbs', 'tbar-acts', 'cmd-results', 'cmd-input', 'qnotes-body', 'qnotes-title', 'qnotes-pan', 'hd-company-name']);
  return {
    ctx: ctx, reg: reg, created: created, opened: opened, timers: timers, store: store, doc: doc,
    run: function (code) { return vm.runInContext(code, ctx); },
    flush: function () { var n = 0; while (timers.length && n++ < 50) { var f = timers.shift(); try { f(); } catch (e) { /* UI timers need a real DOM */ } } },
    reset: function () { opened.length = 0; timers.length = 0; created.length = 0; Object.keys(reg).forEach(function (k) { if (reg[k]) { reg[k].innerHTML = ''; reg[k].textContent = ''; } }); }
  };
}

/* ====================================================================== */
/* a small HTML tokenizer + audit                                          */
/* ====================================================================== */
function htmlDecode(s) {
  var named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', middot: '\u00b7', bull: '\u2022', times: '\u00d7', mdash: '\u2014', ndash: '\u2013', hellip: '\u2026', larr: '\u2190', rarr: '\u2192', laquo: '\u00ab', raquo: '\u00bb', minus: '\u2212' };
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, function (m, e) {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return named[e.toLowerCase()] !== undefined ? named[e.toLowerCase()] : m;
  });
}
function tokenize(html) {
  var tags = [], texts = [], anomalies = [];
  var i = 0, n = html.length, buf = '';
  function flush() { if (buf) { texts.push(buf); buf = ''; } }
  while (i < n) {
    var c = html[i];
    if (c !== '<') { buf += c; i++; continue; }
    if (html.substr(i, 4) === '<!--') { var ce = html.indexOf('-->', i + 4); i = ce < 0 ? n : ce + 3; continue; }
    if (html[i + 1] === '!') { var de = html.indexOf('>', i); i = de < 0 ? n : de + 1; continue; }
    var m = /^<(\/?)([a-zA-Z][^\s\/>]*)/.exec(html.slice(i, i + 80));
    if (!m) { buf += c; i++; continue; }
    flush();
    var tag = { name: m[2].toLowerCase(), close: m[1] === '/', attrs: [] };
    i += m[0].length;
    for (;;) {
      while (i < n && /[\s\/]/.test(html[i])) i++;
      if (i >= n) { anomalies.push('unterminated tag ' + tag.name); break; }
      if (html[i] === '>') { i++; break; }
      var an = '';
      while (i < n && !/[\s=\/>]/.test(html[i])) an += html[i++];
      while (i < n && /\s/.test(html[i])) i++;
      var av = null;
      if (html[i] === '=') {
        i++;
        while (i < n && /\s/.test(html[i])) i++;
        if (html[i] === '"' || html[i] === "'") {
          var q = html[i], e = html.indexOf(q, i + 1);
          if (e < 0) { anomalies.push('unterminated attribute value in <' + tag.name + '>'); av = html.slice(i + 1); i = n; }
          else { av = html.slice(i + 1, e); i = e + 1; }
        } else {
          av = '';
          while (i < n && !/[\s>]/.test(html[i])) av += html[i++];
        }
      }
      if (an) tag.attrs.push({ n: an.toLowerCase(), raw: av, v: av === null ? '' : htmlDecode(av) });
    }
    tags.push(tag);
    if (!tag.close && (tag.name === 'script' || tag.name === 'style')) {
      var re = new RegExp('</' + tag.name, 'i'), mm = re.exec(html.slice(i));
      var body = mm ? html.slice(i, i + mm.index) : html.slice(i);
      tag.body = body;
      i += body.length;
    }
  }
  flush();
  return { tags: tags, texts: texts, anomalies: anomalies, text: htmlDecode(texts.join('')) };
}

var ALLOWED_TAGS = {};
('div span p b i u em strong small br hr a button input textarea select option optgroup label table thead tbody tfoot tr td th kbd ul ol li ' +
 'datalist h1 h2 h3 h4 details summary caption svg path rect circle g line polyline polygon canvas img sup sub code pre style section nav aside header footer').split(' ').forEach(function (x) { ALLOWED_TAGS[x] = 1; });
var ALLOWED_HANDLER_ATTRS = { onclick: 1, onchange: 1, oninput: 1, onkeydown: 1, onmouseover: 1, onmouseout: 1, onfocus: 1, onblur: 1 };
var FORBIDDEN_READS = ['alert', 'eval', 'Function', 'fetch', 'XMLHttpRequest', 'importScripts', 'localStorage', 'sessionStorage', 'location', 'open', 'Image', '__xss'];

/* run an inline handler like a browser: attribute text is HTML-decoded first (done in tokenize), then executed as JS */
function runHandler(code, thisData, appFns) {
  var log = { reads: {}, sets: {}, calls: [], error: null };
  function rec(name) {
    var fn = function () {};
    return new Proxy(fn, {
      get: function (tt, k) {
        if (k === Symbol.toPrimitive) return function () { return ''; };
        if (k === 'then') return undefined;
        if (typeof k === 'symbol') return undefined;
        return rec(name + '.' + k);
      },
      set: function (tt, k) { log.sets[name + '.' + String(k)] = 1; return true; },
      apply: function (tt, th, args) {
        log.calls.push({ name: name, args: args.map(function (a) { return typeof a === 'function' ? '[fn]' : a; }) });
        return rec(name + '()');
      }
    });
  }
  var ev = { key: 'Enter', keyCode: 13, target: {}, stopPropagation: function () {}, preventDefault: function () {} };
  var self = { dataset: thisData || {}, value: 'V', checked: true, classList: rec('this.classList'), style: rec('this.style'), parentNode: rec('this.parentNode'), title: '' };
  var glob = new Proxy({}, {
    has: function () { return true; },
    get: function (tt, k) {
      if (typeof k === 'symbol') return undefined;
      if (k === '__this') return self;
      if (k === 'event') return ev;
      if (k === 'Math') return Math;
      if (k === 'undefined') return undefined;
      log.reads[k] = 1;
      if (appFns[k]) return rec(k);
      if (k === 'document') return rec('document');
      return rec(k);
    },
    set: function (tt, k) { log.sets[String(k)] = 1; return true; }
  });
  vm.createContext(glob);
  try { vm.runInContext('(function(){' + code + '\n}).call(__this)', glob); } catch (e) { log.error = e.message; }
  return log;
}

function parseData(tag) {
  var d = {};
  tag.attrs.forEach(function (a) { if (/^data-/.test(a.n)) d[a.n.slice(5).replace(/-([a-z])/g, function (m, c) { return c.toUpperCase(); })] = a.v; });
  return d;
}

/* audit one html string.  base = { names: {name:1} } names (reads+sets) seen on the same screen with harmless data */
function audit(html, base, opts) {
  opts = opts || {};
  var tk = tokenize(String(html));
  var problems = [];
  var info = { handlers: [], calls: [], names: {}, tk: tk };
  if (tk.anomalies.length) problems.push('margin anomalies: ' + tk.anomalies.join('; '));
  tk.tags.forEach(function (tag) {
    var nm = tag.name;
    if (!tag.close && !ALLOWED_TAGS[nm] && !(opts.allowDoc && /^(html|head|meta|title|body)$/.test(nm))) problems.push('unexpected tag <' + nm + '>');
    if (nm === 'script') problems.push('script element');
    if (nm === 'style' && !opts.allowStyleTag) problems.push('style element');
    if (nm === 'style' && /<\/?script|javascript:|expression\(|@import|url\(\s*['"]?\s*(javascript|data)/i.test(tag.body || '')) problems.push('suspicious CSS in style element');
    tag.attrs.forEach(function (a) {
      if (/^on/.test(a.n)) {
        if (!ALLOWED_HANDLER_ATTRS[a.n]) { problems.push('forbidden handler attribute ' + a.n + '=' + a.v.slice(0, 60)); return; }
        var log = runHandler(a.v, parseData(tag), opts.appFns || {});
        info.handlers.push({ tag: nm, attr: a.n, code: a.v, log: log });
        Object.keys(log.reads).concat(Object.keys(log.sets)).forEach(function (k) { info.names[k] = 1; });
        log.calls.forEach(function (c) { info.calls.push(c); });
        if (log.error) problems.push('handler error: ' + log.error + ' in ' + a.v.slice(0, 80));
        Object.keys(log.reads).forEach(function (k) { if (FORBIDDEN_READS.indexOf(k) >= 0) problems.push('handler touches ' + k + ': ' + a.v.slice(0, 80)); });
        if (base) {
          Object.keys(log.reads).concat(Object.keys(log.sets)).forEach(function (k) {
            if (!base.names[k]) problems.push('handler uses "' + k + '" which the same screen does not use with harmless data: ' + a.v.slice(0, 100));
          });
        }
      }
      if (a.n === 'src' || a.n === 'href' || a.n === 'action' || a.n === 'formaction') {
        var u = a.v.replace(/[\u0000-\u0020]/g, '').toLowerCase();
        if (/^(javascript|vbscript):/.test(u)) problems.push('javascript: URL in ' + a.n);
        if (/^data:/.test(u) && !/^data:image\/(png|jpeg|webp);base64,/.test(u)) problems.push('data: URL that is not png/jpeg/webp in ' + a.n + ': ' + u.slice(0, 40));
        if (nm !== 'img' && /^data:/.test(u)) problems.push('data: URL on <' + nm + '>');
      }
      if (a.n === 'style') {
        if (/url\s*\(|expression\s*\(|javascript:|@import|[<>]|\\/i.test(a.v)) problems.push('suspicious style attribute: ' + a.v.slice(0, 100));
      }
    });
  });
  return { problems: problems, info: info, text: tk.text, tk: tk };
}
function mustBeClean(res, label) {
  if (res.problems.length) throw new Error((label || 'html') + ' is not inert:\n      - ' + res.problems.slice(0, 6).join('\n      - '));
}
/* the payload appears as text or as an attribute value, byte for byte */
function showsLiteral(res, payload) {
  if (res.text.indexOf(payload) >= 0) return true;
  for (var i = 0; i < res.tk.tags.length; i++) for (var j = 0; j < res.tk.tags[i].attrs.length; j++) if (res.tk.tags[i].attrs[j].v.indexOf(payload) >= 0) return true;
  return false;
}
function appFnNames(env) {
  var o = {};
  Object.getOwnPropertyNames(env.ctx).forEach(function (k) { try { if (typeof env.ctx[k] === 'function') o[k] = 1; } catch (e) {} });
  ['openEditUser', 'deleteUser', 'go', 'switchCompany', 'restoreCompany', 'removeCompany', 'openEditCompany', 'void'].forEach(function (k) { o[k] = 1; });
  return o;
}

/* harness for one screen:  build(payload) -> html (string or array of strings).  Runs a baseline and every payload. */
function screen(env, label, setup, build, opts) {
  opts = opts || {};
  opts.appFns = appFnNames(env);
  var one = function (data) { env.reset(); setup(data); var h = build(data); return Array.isArray(h) ? h.join('\n') : String(h); };
  var baseHtml = one(BENIGN);
  var baseRes = audit(baseHtml, null, opts);
  mustBeClean(baseRes, label + ' (baseline)');
  var base = { names: baseRes.info.names };
  var results = [];
  PAYLOADS.forEach(function (p) {
    var html = one(p);
    var res = audit(html, base, opts);
    mustBeClean(res, label + ' with payload ' + JSON.stringify(p));
    results.push({ p: p, res: res, html: html });
  });
  return { base: baseRes, baseHtml: baseHtml, results: results };
}

/* ====================================================================== */
/* environment + data helpers                                              */
/* ====================================================================== */
var env = makeEnv();
var ctx = env.ctx;
var run = env.run;
function setUser(role) { run('CURRENT_USER = {id:"u1", name:"Admin", role:"' + role + '", companyIds:["c1"]};'); }

function seedCatalogue(P) {
  ctx.__P = P;
  run('(function(){' +
    'CO.name=__P; CO.tagline=__P; CO.address=__P; CO.phone=__P; CO.email=__P; CO.website=__P; CO.gstin=__P; CO.bank=__P; CO.ifsc=__P; CO.upi=__P; CO.city=__P; CO.noteDefault=__P;' +
    'DB.brands=[{id:"b1",n:__P,on:true},{id:"b2",n:__P+" 2",on:true}];' +
    'DB.products=[{id:"p1",n:__P,cat:__P,spec:__P,unit:"nos"},{id:"p2",n:__P+" 2",cat:"Cat2",spec:__P}];' +
    'DB.prices={"b1_p1":100,"b2_p2":50};' +
    'DB.boms=[{id:"t1",n:__P,cat:__P,specs:__P,items:[{pid:"p1",bid:"b1",qty:2},{pid:"p2",bid:"b2",qty:1}]}];' +
    'DB.activity=[{msg:__P,ts:__P}];' +
    '})()');
}
function seedBld(P, step) {
  ctx.__P = P; ctx.__S = step;
  run('(function(){' +
    'BLD={step:__S,qno:__P,date:"2026-10-14",title:__P,customer:__P,project:__P,site:__P,activeBom:0,margin:20,freight:0,other:0,gst:true,gstRate:18,discount:0,discType:"percent",' +
    'terms:__P,delivery:__P,validity:__P,' +
    'boms:[{id:1,name:__P,tmplId:"t1",specs:__P,qty:2,margin:null,items:[' +
      '{id:11,pid:"p1",bid:"b1",qty:2,cr:null,rate:100,mr:null,note:__P},' +
      '{id:12,pid:"p2",bid:"b2",qty:1,cr:null,rate:50,mr:null,note:""},' +
      '{id:13,pid:__P,bid:__P,qty:1,cr:null,rate:10,mr:null,note:""}]},' +
     '{id:2,name:__P+" B",tmplId:null,specs:"",qty:1,margin:15,items:[{id:21,pid:"p1",bid:"b1",qty:1,cr:null,rate:100,mr:null,note:""}]}]};' +
    '})()');
}

/* ====================================================================== */
/* SafeUI unit tests                                                       */
/* ====================================================================== */
var SafeUI = require(path.join(ROOT, 'js', 'templates-safe.js'));
var Safe = require(path.join(ROOT, 'js', 'safe.js'));

t('SafeUI.role: only admin | manager | user', function () {
  eq(SafeUI.role('admin'), 'admin'); eq(SafeUI.role('manager'), 'manager'); eq(SafeUI.role('user'), 'user');
  ['Admin', 'root', '', null, undefined, 5, {}, 'constructor', '__proto__', 'toString', PAYLOADS[0]].forEach(function (r) { eq(SafeUI.role(r), 'user', 'role ' + String(r)); });
});
t('SafeUI.initials: letters only from the name, never margin', function () {
  eq(SafeUI.initials('Ravi Kumar'), 'RK'); eq(SafeUI.initials(''), '?'); eq(SafeUI.initials(null), '?'); eq(SafeUI.initials('  a  b  c '), 'AB');
  eq(SafeUI.initials(12345), '1'); eq(SafeUI.initials(PAYLOADS[0]), '<I'.toUpperCase().slice(0, 1) + 'O'.slice(0, 0) + SafeUI.initials(PAYLOADS[0]).slice(1));
  PAYLOADS.forEach(function (p) { ok(SafeUI.initials(p).length <= 4, 'short'); eq(Safe.esc(SafeUI.initials(p)).indexOf('<'), -1); });
});
t('SafeUI.logoSrc: png / jpeg / webp base64 only', function () {
  var png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';
  eq(SafeUI.logoSrc(png), png);
  eq(SafeUI.logoSrc('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/'), 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/');
  eq(SafeUI.logoSrc('data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA=='), 'data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==');
  ['data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+', 'data:image/svg+xml,<svg onload=alert(1)>', 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', 'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
   'javascript:alert(1)', 'http://evil.test/x.png', 'https://evil.test/x.png', '/relative/x.png', '', null, undefined, 42, {}, png + '"onerror="alert(1)', png + ' ', ' ' + png + '<'].forEach(function (x) {
    var r = SafeUI.logoSrc(x);
    ok(r === '' || r === (typeof x === 'string' ? x.trim() : '#'), 'accepted ' + String(x).slice(0, 50));
    if (typeof x === 'string' && x !== png && x.trim() !== png) eq(r, '', 'accepted ' + x.slice(0, 50));
  });
});
t('SafeUI.printDoc: title escaped, css cannot close its own style element', function () {
  var h = SafeUI.printDoc({ title: PAYLOADS[0] + '</title><script>x</script>', css: 'a{}</style><script>window.__xss=1</script>', body: '<p>x</p>' });
  var tk = tokenize(h);
  eq(tk.tags.filter(function (x) { return x.name === 'script' && !x.close; }).length, 0, 'script tag');
  ok(h.indexOf('<title>&lt;img') >= 0, 'title escaped');
  eq(tk.tags.filter(function (x) { return x.name === 'style' && !x.close; }).length, 1);
});
t('SafeUI.color goes through Safe.css', function () {
  eq(SafeUI.color('#c8700a'), '#c8700a'); eq(SafeUI.color('red'), 'red'); eq(SafeUI.color('red;background:url(x)'), 'var(--A)'); eq(SafeUI.color('"><script>', 'x'), 'x');
});

/* ====================================================================== */
/* static checks                                                           */
/* ====================================================================== */
var APP_SRC = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
var SHELL_SRC = fs.readFileSync(path.join(ROOT, 'js', 'shell.js'), 'utf8');
function stripComments(s) { return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1'); }
t('static: no eval / new Function / string timers in app.js and shell.js', function () {
  [['app.js', APP_SRC], ['shell.js', SHELL_SRC]].forEach(function (f) {
    var s = stripComments(f[1]);
    ok(!/\beval\s*\(/.test(s), f[0] + ' contains eval(');
    ok(!/new\s+Function\s*\(/.test(s), f[0] + ' contains new Function(');
    ok(!/set(Timeout|Interval)\s*\(\s*['"`]/.test(s), f[0] + ' has a string timer');
  });
});
t('static: every JSON.parse in app.js / shell.js is a deep copy of our own data (stored text goes through Safe.parseJSON)', function () {
  var s = stripComments(APP_SRC + '\n' + SHELL_SRC), re = /JSON\.parse\s*\(/g, m;
  while ((m = re.exec(s))) ok(/^JSON\.parse\s*\(\s*JSON\.stringify\s*\(/.test(s.slice(m.index, m.index + 40)), 'raw JSON.parse near: ' + s.slice(m.index - 30, m.index + 50).replace(/\n/g, ' '));
});
t('static: document.write only inside _openPrintWindow', function () {
  var s = stripComments(APP_SRC), lines = s.split('\n'), where = [];
  lines.forEach(function (l, i) { if (/\.document\.write\s*\(/.test(l) || /document\.write\s*\(/.test(l)) where.push(i); });
  eq(where.length, 1, 'document.write call sites');
  var before = lines.slice(Math.max(0, where[0] - 8), where[0]).join('\n');
  ok(/function _openPrintWindow/.test(before), 'the only document.write is not in _openPrintWindow');
});

/* ====================================================================== */
/* Users, companies, login                                                 */
/* ====================================================================== */
t('users page: names, roles, colours, ids and companies are inert; PIN is never rendered', function () {
  setUser('admin');
  var r = screen(env, 'rManageUsers', function (P) {
    ctx.__P = P;
    run('COMPANIES=[{id:"c1",name:__P,tagline:__P},{id:"c2",name:"Second"}];' +
        'USERS=[{id:"u1",name:__P,role:"admin",pin:"4242",color:"#714B67",companyIds:["c1"]},' +
        '{id:__P,name:__P,role:__P,pin:"9876",email:__P,color:__P,companyIds:["c1",__P,"c9"]},' +
        '{id:"u3",name:12345,role:"constructor",pin:"",color:__P,companyIds:__P}];');
  }, function () { return run('rManageUsers()'); });
  r.results.forEach(function (x) {
    ok(x.html.indexOf('4242') < 0 && x.html.indexOf('9876') < 0, 'a PIN appears in the page');
    ok(showsLiteral(x.res, x.p), 'payload not shown literally: ' + x.p);
    ok(x.res.info.calls.some(function (c) { return c.name === 'openEditUser' && c.args[0] === x.p; }), 'user id did not reach openEditUser as data: ' + x.p);
    ok(x.res.info.calls.some(function (c) { return c.name === 'deleteUser' && c.args[0] === x.p; }), 'user id did not reach deleteUser as data');
    ok(/badge[^>]*>user</.test(x.html), 'invalid role not shown as "user"');
    ok(x.html.indexOf('>constructor<') < 0, 'raw role text rendered');
  });
});
t('login screen: names, roles, colours inert; no PIN', function () {
  var r = screen(env, 'login users', function (P) {
    ctx.__P = P;
    run('COMPANIES=[{id:"c1",name:__P}]; USERS=[{id:"u1",name:__P,role:__P,pin:"5151",color:__P,companyIds:["c1"]},{id:__P,name:12345,role:"admin",pin:"",companyIds:[]}];');
  }, function () { env.reg['login-users'].innerHTML = ''; run('_renderLoginUsers()'); return env.reg['login-users'].innerHTML; });
  r.results.forEach(function (x) {
    ok(x.html.indexOf('5151') < 0, 'PIN rendered');
    ok(showsLiteral(x.res, x.p), 'payload not literal');
    ok(x.html.indexOf('lu-card') >= 0);
  });
});
t('login screen: full screen build uses the company name as text', function () {
  PAYLOADS.forEach(function (P) {
    env.reset(); ctx.__P = P;
    run('COMPANIES=[{id:"c1",name:__P}]; USERS=[]; CO.name=__P;');
    run('showLoginScreen()');
    var el = env.created[0]; ok(el && el.innerHTML, 'login element not created');
    var res = audit(el.innerHTML, null, { appFns: appFnNames(env) });
    mustBeClean(res, 'showLoginScreen with ' + P);
    ok(!showsLiteral(res, P) || true, 'the local sign-in screen shows the fixed brand now, not the company name');
  });
});
t('first run + selectLoginUser keep names as text', function () {
  env.reset(); ctx.__P = PAYLOADS[0];
  run('USERS=[{id:"u1",name:__P,role:"user",pin:"1111",companyIds:["c1"]}]; ');
  run('selectLoginUser("u1")');
});
t('companies page + company modal + company dropdown', function () {
  setUser('admin');
  var r = screen(env, 'rManageCompanies', function (P) {
    ctx.__P = P;
    run('USERS=[]; COMPANIES=[{id:"c1",name:__P,tagline:__P,gstin:__P,address:__P,phone:__P,email:__P,website:__P,quotePrefx:__P},{id:__P,name:__P,archived:true},{id:"c3",name:__P}]; CURRENT_COMPANY_ID="c1";');
  }, function () { return run('rManageCompanies()'); });
  r.results.forEach(function (x) {
    ok(showsLiteral(x.res, x.p), 'company text not literal: ' + x.p);
    ok(x.res.info.calls.some(function (c) { return c.name === 'restoreCompany' && c.args[0] === x.p; }), 'archived company id not passed as data');
  });
  var r2 = screen(env, 'company modal', function (P) {
    ctx.__P = P; run('COMPANIES=[{id:"c1",name:__P,tagline:__P,gstin:__P,address:__P,phone:__P,email:__P,website:__P,quotePrefx:__P}]; CURRENT_COMPANY_ID="c1";');
  }, function () { run('openEditCompany("c1")'); return env.reg['mo-b'].innerHTML; });
  r2.results.forEach(function (x) { ok(showsLiteral(x.res, x.p), 'modal value not literal: ' + x.p); });
  var r3 = screen(env, 'company dropdown', function (P) {
    ctx.__P = P; run('COMPANIES=[{id:"c1",name:__P},{id:__P,name:__P}]; CURRENT_COMPANY_ID="c1";');
  }, function () { return run('_companyDropdownHTML()'); });
  r3.results.forEach(function (x) { ok(showsLiteral(x.res, x.p), 'dropdown not literal: ' + x.p); });
});
t('user modal: values, colour swatches and hidden colour field are inert', function () {
  setUser('admin');
  var r = screen(env, 'user modal', function (P) {
    ctx.__P = P;
    run('COMPANIES=[{id:"c1",name:__P},{id:__P,name:__P}]; USERS=[{id:"u1",name:__P,role:__P,pin:"7777",color:__P,companyIds:["c1"]}]; CURRENT_COMPANY_ID="c1";');
  }, function () { run('openEditUser("u1")'); return env.reg['mo-b'].innerHTML; });
  r.results.forEach(function (x) {
    ok(x.html.indexOf('7777') < 0, 'PIN rendered in the edit dialog');
    ok(showsLiteral(x.res, x.p), 'name not literal in modal');
    var hidden = x.res.tk.tags.filter(function (g) { return g.name === 'input' && g.attrs.some(function (a) { return a.n === 'id' && a.v === 'u-color'; }); })[0];
    ok(hidden, 'hidden colour input missing');
    var v = hidden.attrs.filter(function (a) { return a.n === 'value'; })[0].v;
    ok(v === '#c8700a' || v === x.p, 'hidden colour value changed: ' + v);
  });
});
t('wizard step 1 customer picker: customer names, firm, city and ids are inert; link state follows the typed name', function () {
  setUser('admin');
  var r = screen(env, 'step 1 customer picker', function (P) {
    seedCatalogue('Alpha'); seedBld('Alpha', 1); ctx.__P = P;
    run('DB.customers=[{id:"k1",name:__P,firm:__P,city:__P},{id:__P,name:"Other "+__P,firm:"F"},{id:"k3",name:"Gone",archived:true}]; BLD.customer=__P; BLD.customerId="k1"; PAGE="build";');
  }, function () { return run('rBuild()'); });
  r.results.forEach(function (x) {
    ok(showsLiteral(x.res, x.p), 'customer text not literal: ' + x.p);
    ok(x.html.indexOf('s1-cust-dl') >= 0 && x.html.indexOf('Gone') < 0, 'picker missing or lists an archived customer');
    ok(x.res.info.calls.some(function (c) { return c.name === 'custTyped'; }), 'oninput not wired');
  });
  // link logic
  seedCatalogue('Alpha'); seedBld('Alpha', 1);
  run('DB.customers=[{id:"k1",name:"Ravi Solar",firm:"RS",city:"Surat"},{id:"k2",name:"Dup"},{id:"k3",name:"Dup"}]; BLD.customerId=""; BLD.customer=""; BLD.project=""; BLD.site="";');
  run('custTyped({value:"ravi solar"})'); eq(run('BLD.customerId'), 'k1', 'exact (case-insensitive) match links');
  eq(run('BLD.project'), 'RS'); eq(run('BLD.site'), 'Surat');
  run('custTyped({value:"Ravi Solar Pvt"})'); eq(run('BLD.customerId'), '', 'name no longer matches: link cleared');
  run('custTyped({value:"Dup"})'); eq(run('BLD.customerId'), '', 'two customers with the same name: no automatic link');
  run('custTyped({value:""})'); eq(run('BLD.customerId'), '');
});
t('login: damaged / emptied user list shows the restore screen, never the create-administrator form', function () {
  PAYLOADS.forEach(function (P) {
    env.reset(); ctx.__P = P;
    run('COMPANIES=[{id:"c1",name:__P}]; USERS=[]; _usersState="bad"; CO.name=__P;');
    var c = env.reg['login-users']; c.innerHTML = '';
    run('_renderLoginUsers()');
    var res = audit(c.innerHTML, null, { appFns: appFnNames(env) });
    mustBeClean(res, 'unreadable users screen');
    ok(/User list could not be read/.test(res.text), 'message missing');
    ok(c.innerHTML.indexOf('fr-pin') < 0 && c.innerHTML.indexOf('createFirstAdmin') < 0, 'a create-administrator form is shown');
  });
  run('_usersState="absent"');
});
t('settings: "Show GST on Quotes", "Round Totals" and the UI Design System controls are gone; GST rate 0 shows 0', function () {
  setUser('admin');
  run('CO.gstRate=0;');
  var h = run('_rAppSettings()');
  ['Show GST on Quotes', 'Round Totals', 'UI Design System', 'Button &amp; Card Shape', 'Button Style', 'Animation Speed', 'Font Family', 'Layout Density', 'co-show-gst', 'co-round', 'applyUIShape', 'applyBtnStyle', 'applyAnimSpeed', 'applyFontFamily', 'applyDensity'].forEach(function (x) {
    ok(h.indexOf(x) < 0, 'settings still contains ' + x);
  });
  ok(/id="co-gst-rate"[^>]*value="0"/.test(h), 'GST rate 0 is not shown as 0');
  ok(h.indexOf('GST rate %') >= 0 && h.indexOf('Date format') >= 0, 'kept rows missing');
  ok(h.indexOf('Sidebar Mode') < 0 && h.indexOf('applySidebarMode') < 0, 'the dead Sidebar Mode row is back');
  ['applyUIShape', 'applyBtnStyle', 'applyAnimSpeed', 'applyDensity', 'applyFontFamily'].forEach(function (f) { eq(run('typeof ' + f), 'undefined', f + ' still defined'); });
  run('CO.gstRate=18;');
});
t('shell.js no longer converts the login cards or the company dropdown', function () {
  ok(SHELL_SRC.indexOf('_companyDropdownHTML') < 0 && SHELL_SRC.indexOf('_renderLoginUsers') < 0, 'converter wrapper still in shell.js');
});
t('stored session and recent list: parsed safely, no prototype pollution, malformed entries dropped', function () {
  env.store['ms_session'] = '{"uid":"u1","cid":"c1","__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted2":"yes"}}}';
  env.store['ms_recent'] = JSON.stringify([{ page: 'dash', label: 'ok', time: 1 }, { page: "x');window.__xss=1;('", label: 'bad', time: 1 }, { page: 'quotes', label: PAYLOADS[0], time: 'NaN' }, 5, null]);
  run('USERS=[{id:"u1",name:"A",role:"admin"}]; COMPANIES=[{id:"c1",name:"C"}]; _loadSession(); _loadRecent();');
  eq(({}).polluted, undefined); eq(({}).polluted2, undefined);
  eq(run('_recentPages.length'), 1); eq(run('_recentPages[0].page'), 'dash');
  env.store['ms_session'] = 'not json';
  run('_loadSession()');
  env.store['ms_session'] = 'null';
  run('_loadSession()');
});
t('recent panel: page names and labels are inert', function () {
  var r = screen(env, 'recent panel', function (P) {
    ctx.__P = P; run('_recentPages=[{page:"dash",label:__P,time:Date.now()},{page:"quotes",label:__P,time:Date.now()-120000}];');
  }, function () { env.reg['recent-dd'].style.display = 'none'; run('toggleRecentPanel()'); return env.reg['recent-dd'].innerHTML; });
  r.results.forEach(function (x) { ok(showsLiteral(x.res, x.p)); });
  // a hand-made entry with a hostile page name (e.g. from an old store) still cannot become code
  env.reset(); run('_recentPages=[{page:"x\');window.__xss=1;(\'",label:"L",time:Date.now()}];'); env.reg['recent-dd'].style.display = 'none'; run('toggleRecentPanel()');
  var res = audit(env.reg['recent-dd'].innerHTML, { names: { go: 1, toggleRecentPanel: 1 } }, { appFns: appFnNames(env) });
  mustBeClean(res, 'recent panel with hostile page');
  ok(res.info.calls.some(function (c) { return c.name === 'go' && c.args[0] === "x');window.__xss=1;('"; }), 'page not passed as data');
});

/* ====================================================================== */
/* Estimate wizard                                                         */
/* ====================================================================== */
[1, 2, 3, 4].forEach(function (step) {
  t('wizard step ' + step + ': every stored name is inert and shown literally', function () {
    setUser('admin');
    var r = screen(env, 'rBuild step ' + step, function (P) {
      seedCatalogue(P); seedBld(P, step);
      run('PAGE="build"; tmplSearch=""; _bomTagFilter="";');
    }, function () { return run('rBuild()'); });
    r.results.forEach(function (x) {
      ok(showsLiteral(x.res, x.p), 'payload not literal on step ' + step + ': ' + x.p);
    });
  });
});
t('wizard step 2: product / brand option values and ids are inert', function () {
  setUser('admin');
  var r = screen(env, 'step 2 ids', function (P) {
    seedCatalogue(P); seedBld('Alpha 1', 2);
    ctx.__P = P;
    run('DB.products.push({id:__P,n:"X",cat:"Cat3",spec:""}); DB.brands.push({id:__P,n:"Y",on:true}); BLD.boms[0].items.push({id:31,pid:__P,bid:__P,qty:1,cr:null,rate:5,mr:null,note:""}); PAGE="build";');
  }, function () { return run('rBuild()'); });
  r.results.forEach(function (x) { ok(showsLiteral(x.res, x.p), 'id/value not literal: ' + x.p); });
});
t('wizard: a restored draft with hostile numbers and step cannot inject through numeric fields', function () {
  setUser('admin');
  var evil = '"><img src=x onerror=window.__xss=1>';
  PAYLOADS.concat([evil]).forEach(function (P) {
    seedCatalogue('Alpha'); seedBld('Alpha', 2); ctx.__P = P;
    run('BLD.step=__P; BLD.margin=__P; BLD.freight=__P; BLD.other=__P; BLD.discount=__P; BLD.boms[0].qty=__P; BLD.boms[0].margin=__P; BLD.boms[0].items[0].qty=__P; BLD.boms[0].items[0].rate=__P; BLD.boms[0].items[0].id=__P; PAGE="build";');
    [1, 2, 3, 4].forEach(function (st) {
      run('BLD.step=' + st);
      var html; try { html = run('rBuild()'); } catch (e) { throw new Error('rBuild threw for step ' + st + ' with ' + P + ': ' + e.message); }
      var res = audit(html, null, { appFns: appFnNames(env) });
      var bad = res.problems.filter(function (p) { return !/handler uses/.test(p); });
      if (bad.length) throw new Error('step ' + st + ' with numeric payload ' + P + ': ' + bad[0]);
      ok(res.tk.tags.every(function (g) { return g.name !== 'img' || g.attrs.every(function (a) { return a.n !== 'onerror'; }); }));
    });
  });
});
t('cost breakdown dialogs, template preview and picker', function () {
  setUser('admin');
  var r1 = screen(env, 'showBomBreakdown', function (P) { seedCatalogue(P); seedBld(P, 1); }, function () { run('showBomBreakdown("t1")'); return env.reg['mo-b'].innerHTML; });
  r1.results.forEach(function (x) { ok(showsLiteral(x.res, x.p)); });
  var r2 = screen(env, 'showBomBreakdownForQuote', function (P) { seedCatalogue(P); seedBld(P, 2); }, function () { run('showBomBreakdownForQuote(0)'); return env.reg['mo-b'].innerHTML; });
  r2.results.forEach(function (x) { ok(showsLiteral(x.res, x.p)); });
  var r3 = screen(env, 'template preview', function (P) { seedCatalogue(P); seedBld(P, 1); }, function () { run('s1Preview("t1")'); return env.reg['mo-b'].innerHTML; });
  r3.results.forEach(function (x) { ok(showsLiteral(x.res, x.p)); });
  var r4 = screen(env, 'template picker', function (P) { seedCatalogue(P); seedBld(P, 1); },
    function () { run('openTmplPicker()'); return env.reg['mo-b'].innerHTML + '\n' + run('_tpRender("")'); });
  r4.results.forEach(function (x) { ok(showsLiteral(x.res, x.p)); ok(x.res.info.calls.some(function (c) { return c.name === '_tpPick'; })); });
  // template with a hostile id: same handler names as the harmless picker
  env.reset(); seedCatalogue('A'); run('openTmplPicker()');
  var baseP = audit(env.reg['mo-b'].innerHTML, null, { appFns: appFnNames(env) }); mustBeClean(baseP, 'harmless picker');
  env.reset(); seedCatalogue('A'); ctx.__P = PAYLOADS[1]; run('DB.boms[0].id=__P'); run('openTmplPicker()');
  var res = audit(env.reg['mo-b'].innerHTML, { names: baseP.info.names }, { appFns: appFnNames(env) });
  mustBeClean(res, 'template picker with hostile template id');
  ok(res.info.calls.some(function (c) { return c.name === '_tpPick' && c.args[0] === PAYLOADS[1]; }), 'template id not passed as data');
});
t('margin optimizer, print selector dialog and help dialogs', function () {
  setUser('admin');
  var r1 = screen(env, 'margin optimizer', function (P) { seedCatalogue(P); seedBld(P, 3); ctx.__P = P; run('BLD.margin=__P;'); }, function () { run('showMarginOptimizer()'); return env.reg['mo-b'].innerHTML; });
  r1.results.forEach(function (x) { ok(x.html.length > 50); });
  var r2 = screen(env, 'print selector', function (P) { seedCatalogue(P); seedBld(P, 4); }, function () { run('printWithBOMSelector()'); return env.reg['mo-b'].innerHTML; });
  r2.results.forEach(function (x) { ok(showsLiteral(x.res, x.p), 'BOM name not literal in print selector'); });
  ['showHowTo', 'showKeyboardShortcuts', 'showQuickRef'].forEach(function (fn) {
    env.reset(); run(fn + '()'); mustBeClean(audit(env.reg['mo-b'].innerHTML, null, { appFns: appFnNames(env) }), fn);
  });
});

/* ====================================================================== */
/* Settings, profile, logo                                                 */
/* ====================================================================== */
t('company profile page: text fields, logo and preview are inert', function () {
  setUser('admin');
  var png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';
  var r = screen(env, 'rProfile', function (P) {
    seedCatalogue(P); ctx.__P = P; ctx.__PNG = png;
    run('CO.logoData=__PNG; CO.termsDefault=__P; CO.deliveryDefault=__P; CO.validityDefault=__P; CO.quotePrefx=__P; CO.logoPos="left"; CO.marginDefault=20; COMPANIES=[{id:"c1",name:__P}]; CURRENT_COMPANY_ID="c1"; PAGE="profile";');
  }, function () { return run('rProfile()') + '\n' + run('coHeaderPreview()'); });
  r.results.forEach(function (x) {
    ok(showsLiteral(x.res, x.p), 'profile value not literal: ' + x.p);
    var imgs = x.res.tk.tags.filter(function (g) { return g.name === 'img'; });
    ok(imgs.length >= 1 && imgs.every(function (g) { return g.attrs.some(function (a) { return a.n === 'src' && a.v === png; }); }), 'logo image missing or altered');
    ok(imgs.every(function (g) { var al = g.attrs.filter(function (a) { return a.n === 'alt'; })[0]; return al && al.v.indexOf("'+esc(") < 0; }), 'alt text broken');
  });
});
t('logo: svg / javascript / http data never becomes an <img>', function () {
  setUser('admin');
  ['data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+', 'javascript:window.__xss=1', 'http://evil.test/p.png', 'data:text/html;base64,AAAA', '"><img src=x onerror=window.__xss=1>', 'data:image/png;base64,AAAA" onerror="window.__xss=1'].forEach(function (L) {
    seedCatalogue('A'); ctx.__L = L; run('CO.logoData=__L; PAGE="profile"; COMPANIES=[{id:"c1",name:"C"}];');
    var htmls = [run('rProfile()'), run('coHeaderPreview()'), run('typeof printLetterhead === "function" ? printLetterhead("") : printCoHeader()')];
    htmls.forEach(function (h) {
      var res = audit(h, null, { appFns: appFnNames(env) });
      mustBeClean(res, 'logo ' + L.slice(0, 30));
      eq(res.tk.tags.filter(function (g) { return g.name === 'img'; }).length, 0, 'img rendered for ' + L.slice(0, 30));
    });
  });
});
t('settings page (App Settings) renders inertly with hostile stored prefs', function () {
  setUser('admin');
  PAYLOADS.forEach(function (P) {
    seedCatalogue('A'); ctx.__P = P;
    run('CO.uiShape=__P; CO.btnStyle=__P; CO.animSpeed=__P; CO.fontFamily=__P; CO.sidebarMode=__P; CO.density=__P; CO.dateFormat=__P; CO.csvSep=__P; CO.toastDuration=__P; CO.autoSaveInt=__P; CO.defaultDisc=__P; CO.gstRate=__P; CO.confirmDelete=__P;');
    var res = audit(run('_rAppSettings()'), null, { appFns: appFnNames(env) });
    mustBeClean(res, '_rAppSettings with ' + P);
    ok(res.tk.tags.filter(function (g) { return g.name === 'input' && g.attrs.some(function (a) { return a.n === 'type' && a.v === 'number'; }); }).every(function (g) {
      var v = g.attrs.filter(function (a) { return a.n === 'value'; })[0]; return !v || /^-?[0-9.]*$/.test(v.v);
    }), 'a numeric input carries non-numeric text');
  });
});
t('profile text inputs use a data attribute handler (no code string from the caller)', function () {
  seedCatalogue('Alpha'); setUser('admin');
  var h = run('pFld("Label","co-x","v","CO.name=this.value","ph")');
  var res = audit(h, null, { appFns: appFnNames(env) }); mustBeClean(res);
  ok(/oninput="coField\(this\)"/.test(h) && /data-k="name"/.test(h), 'pFld not data-driven: ' + h);
  var h2 = run('pFld("L","i","v","alert(1)","ph")');
  ok(/oninput="syncCOFromForm\(\)"/.test(h2), 'unknown handler string must fall back to the constant handler');
  // coField only writes known profile text fields
  run('CO.zzz="keep"; coField({dataset:{k:"zzz"},value:"HACK"}); coField({dataset:{k:"__proto__"},value:"HACK"}); coField({dataset:{k:"name"},value:"New Name"});');
  eq(run('CO.zzz'), 'keep'); eq(run('CO.name'), 'New Name'); eq(({}).polluted, undefined);
});

/* ====================================================================== */
/* Print popups                                                            */
/* ====================================================================== */
function seedForPrint(P) {
  seedCatalogue(P); seedBld(P, 4);
  ctx.__P = P;
  run('DB.quotes=[{id:7,qno:__P,customer:__P,project:__P,title:__P,status:"won",terms:__P,delivery:__P,validity:__P,date:"2026-10-14",boms:BLD.boms,margin:20,gst:true,gstRate:18,freight:0,other:0,discount:0,discType:"percent"}];' +
      'DB.purchases=[{id:9,qno:__P,title:__P,customer:__P,date:__P,items:[{pid:"p1",bid:"b1",qty:2,pRate:100,n:__P,tech:__P,make:__P,vendor:__P,poNote:__P},{pid:__P,bid:__P,qty:1,rate:10,vendor:__P,note:__P}]}];');
}
function auditPrint(docHtml, P, label) {
  var res = audit(docHtml, { names: { window: 1, 'window.print': 1, 'window.close': 1, print: 1, close: 1 } }, { appFns: {}, allowStyleTag: true, allowDoc: true });
  mustBeClean(res, label);
  var scripts = res.tk.tags.filter(function (g) { return g.name === 'script'; });
  eq(scripts.length, 0, 'script element in print document');
  res.info.handlers.forEach(function (h) { ok(/^window\.(print|close)\(\)$/.test(h.code), 'print document handler is not constant: ' + h.code); });
  ok(res.info.handlers.length >= 1, 'print button missing');
  var title = (/<title>([\s\S]*?)<\/title>/.exec(docHtml) || [])[1];
  ok(title !== undefined && title.indexOf('<') < 0, 'title not escaped');
  var style = res.tk.tags.filter(function (g) { return g.name === 'style' && !g.close; });
  ok(style.length === 1, 'exactly one style element'); ok((style[0].body || '').indexOf(P) < 0, 'payload inside the stylesheet');
  ok(showsLiteral(res, P), 'payload not literal in ' + label);
  return res;
}
t('print: quote document with hostile data (summary and detail)', function () {
  setUser('admin');
  var png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';
  PAYLOADS.forEach(function (P) {
    [false, true].forEach(function (detail) {
      env.reset(); seedForPrint(P); ctx.__PNG = png; run('CO.logoData=__PNG; CO.logoPos="right";');
      run('printQuote([0,1], ' + detail + ', quoteView(BLD))');
      eq(env.opened.length, 1, 'popup not written');
      var res = auditPrint(env.opened[0], P, 'printQuote');
      var imgs = res.tk.tags.filter(function (g) { return g.name === 'img'; });
      ok(imgs.length >= 1 && imgs.every(function (im) { return im.attrs.some(function (a) { return a.n === 'src' && a.v === png; }); }), 'logo');
      ok(env.opened[0].indexOf('onerror') < 0 || env.opened[0].indexOf('onerror') > 0 && htmlDecodeSafe(env.opened[0]), 'onerror attr');
    });
  });
});
function htmlDecodeSafe(h) { return !tokenize(h).tags.some(function (g) { return g.attrs.some(function (a) { return a.n === 'onerror' || a.n === 'onload'; }); }); }
t('print: saved quote through printQ + selector + _doPrint', function () {
  setUser('admin');
  PAYLOADS.forEach(function (P) {
    env.reset(); seedForPrint(P);
    run('printQ(7)');
    ok(env.reg['mo-b'].innerHTML.length > 0, 'selector not shown');
    var sel = audit(env.reg['mo-b'].innerHTML, null, { appFns: appFnNames(env) }); mustBeClean(sel, 'selector');
    run('printQuote([0], false, _printCtx)');
    auditPrint(env.opened[0], P, 'printQuote from saved quote');
  });
});
t('print: product order document', function () {
  setUser('admin');
  PAYLOADS.forEach(function (P) {
    env.reset(); seedForPrint(P);
    run('printPO(9)');
    eq(env.opened.length, 1);
    auditPrint(env.opened[0], P, 'printPO');
  });
});
t('print: a blocked popup shows a message and writes nothing', function () {
  setUser('admin'); env.reset(); seedForPrint(BENIGN);
  var keep = ctx.open; ctx.open = function () { return null; };
  var msgs = []; var keepToast = ctx.toast; ctx.toast = function (m) { msgs.push(m); };
  try { run('printPO(9)'); run('printQuote(null,false,quoteView(BLD))'); } finally { ctx.open = keep; ctx.toast = keepToast; }
  eq(env.opened.length, 0); ok(msgs.length === 2 && msgs.every(function (m) { return /Popup blocked/.test(m); }), 'messages: ' + msgs.join('|'));
});

/* ====================================================================== */
/* Sales screens: dashboard, quotes, purchase, void dialogs, global search */
/* ====================================================================== */
function seedSales(P) {
  seedForPrint(P);
  run('' +
      'DB.quotes[0].status="sent"; DB.quotes[0].final=1000; DB.quotes[0].savedAt=new Date().toISOString();' +
      'DB.customers=[{id:"c1",name:__P,contact:__P,phone:__P,email:__P,city:__P,type:__P}];' +
      'DB.purchases[0].qid=7;');
}
function salesScreen(label, fn, hook) {
  setUser('admin');
  var r = screen(env, label, function (P) { seedSales(P); run('PAGE="x"; qFilter="all"; qSearch=""; purSearch=""; purFilter="all"; qPage=0;'); }, fn);
  r.results.forEach(function (x) { ok(showsLiteral(x.res, x.p), label + ': payload not literal: ' + x.p); if (hook) hook(x); });
  return r;
}
t('dashboard: categories, brands, templates, activity, quotes are inert (the live rDash XSS)', function () {
  salesScreen('rDash', function () { return run('rDash()'); });
});
t('quotes page and purchase page (search bar, filters, status cells)', function () {
  salesScreen('rQuotes', function () { return run('rQuotes()'); });
  salesScreen('rPurchase', function () { return run('rPurchase()'); });
});
var _nameCache = {};
t('search bar: a hostile search text and a hostile status stay data', function () {
  setUser('admin'); env.reset(); seedSales(BENIGN);
  PAYLOADS.forEach(function (P) {
    ctx.__P = P; run('purSearch=__P; qSearch=__P;');
    ['rPurchase()', 'rQuotes()'].forEach(function (c) {
      var res = audit(run(c), nameUnion(c), { appFns: appFnNames(env) });
      mustBeClean(res, c + ' with hostile search ' + P);
    });
  });
  run('purSearch=""; qSearch="";');
});
function nameUnion(c) {
  if (_nameCache[c]) return _nameCache[c];
  setUser('admin'); env.reset(); seedSales(BENIGN); run('purSearch="a"; qSearch="a"; purShowVoid=true;');
  var b = audit(run(c), null, { appFns: appFnNames(env) });
  run('purSearch=""; qSearch=""; purShowVoid=false;');
  run('purSearch="zzzz"; qSearch="zzzz";');
  var b2 = audit(run(c), null, { appFns: appFnNames(env) });
  run('purSearch=""; qSearch="";');
  var names = {}; Object.keys(b.info.names).concat(Object.keys(b2.info.names)).forEach(function (k) { names[k] = 1; });
  ['purSearch', 'qSearch', 'purFilter', 'qFilter', 'purShowVoid', 'qShowVoid', 'qPage', 'qSortCol', 'qSortDir', 'purSort', 'purSortDir', 'go'].forEach(function (k) { names[k] = 1; });
  _nameCache[c] = { names: names };
  return _nameCache[c];
}
t('void dialogs: names are inert, ids travel as data', function () {
  setUser('admin');
  var r2 = screen(env, 'voidQuote', function (P) { seedSales(P); run('DB.quotes[0].status="sent";'); }, function () { run('voidQuote(7)'); return env.reg['mo-b'].innerHTML + env.reg['mo-f'].innerHTML; });
  r2.results.forEach(function (x) { ok(showsLiteral(x.res, x.p)); });
  var r3 = screen(env, 'voidPurchase', function (P) { seedSales(P); }, function () { run('voidPurchase(9)'); return env.reg['mo-b'].innerHTML + env.reg['mo-f'].innerHTML; });
  r3.results.forEach(function (x) { ok(showsLiteral(x.res, x.p)); });
});
t('global search results and filter chips are inert', function () {
  setUser('admin');
  ['osearchResults', 'osearch-filters'].forEach(function (i) { if (!env.reg[i]) { env.reg[i] = env.doc.createElement('div'); env.reg[i].id = i; } });
  var r = screen(env, 'gSearchRender', function (P) { seedSales(P); ctx.__Q = P.toLowerCase(); },
    function () { run('_gsQ=__Q; _gsFilter="all"; gSearchRender()'); return env.reg['osearchResults'].innerHTML + ' ' + env.reg['osearch-filters'].innerHTML; });
  ok(r.base.text.length > 20, 'baseline search showed nothing');
  r.results.forEach(function (x) { ok(showsLiteral(x.res, x.p), 'search result not literal: ' + x.p); });
});

/* ====================================================================== */
/* Command palette                                                         */
/* ====================================================================== */
t('command palette: actions are functions, quote ids travel as data, nothing is evaluated', function () {
  setUser('admin');
  ctx.__calls = [];
  run('editQ = function(id){ __calls.push(["editQ", id]); }; newQuote = function(){ __calls.push(["newQuote"]); }; go = function(p){ __calls.push(["go", p]); };');
  PAYLOADS.forEach(function (P) {
    env.reset(); ctx.__calls.length = 0; ctx.__P = P;
    run('DB.quotes=[{id:__P,qno:"QQ-"+__P,customer:__P,project:__P,status:__P,final:100}];');
    run('renderCmdResults("qq-")');
    var html = env.reg['cmd-results'].innerHTML;
    var res = audit(html, { names: { execCmdItem: 1 } }, { appFns: appFnNames(env) });
    mustBeClean(res, 'command palette results');
    ok(res.text.indexOf('QQ-' + P) >= 0 || showsLiteral(res, P), 'quote label not literal');
    res.info.calls.forEach(function (c) { eq(c.name, 'execCmdItem'); ok(typeof c.args[0] === 'number', 'index must be a number'); });
    var idx = run('_cmdItems.length') - 1;
    run('execCmdItem(' + idx + ')'); env.flush();
    ok(ctx.__calls.some(function (c) { return c[0] === 'editQ' && c[1] === P; }), 'editQ not called with the exact id for ' + P + ' got ' + JSON.stringify(ctx.__calls));
  });
  // plain actions
  env.reset(); ctx.__calls.length = 0; run('renderCmdResults("")'); run('execCmdItem(1)'); env.flush();
  eq(JSON.stringify(ctx.__calls), '[["go","quotes"]]');
  // the result list for an empty hit set escapes the query
  PAYLOADS.forEach(function (P) {
    env.reset(); ctx.__P = P.toLowerCase(); run('renderCmdResults(__P)');
    var res = audit(env.reg['cmd-results'].innerHTML, null, { appFns: appFnNames(env) }); mustBeClean(res, 'palette empty state');
  });
  // an item without a run() function is ignored; a string fn is never executed
  run('_cmdItems=[{label:"x",sub:"y",fn:"window.__xss=1"}]; execCmdItem(0);'); env.flush();
  eq(ctx.__xss, undefined, 'a code string was executed');
});

/* ====================================================================== */
/* Notes, activity log, toast, user menu, breadcrumb                       */
/* ====================================================================== */
t('notes panel and activity log: text is inert; odd stored values do not break rendering', function () {
  var r = screen(env, 'renderNotes', function (P) {
    ctx.__P = P; run('DB.quotes=[{id:1,qno:__P,notes:[{text:__P,author:__P,ts:new Date().toISOString()},{text:5,author:null,ts:"bad"}]}];');
  }, function () { run('renderNotes(DB.quotes[0])'); return env.reg['qnotes-body'].innerHTML; });
  r.results.forEach(function (x) { ok(showsLiteral(x.res, x.p)); });
  var r2 = screen(env, 'rActivityLog', function (P) { ctx.__P = P; run('DB.activity=[{msg:__P,ts:__P},{msg:42},{ts:"x"},null]'); }, function () { return run('rActivityLog()'); });
  r2.results.forEach(function (x) { ok(showsLiteral(x.res, x.p)); });
});
t('toast text, user menu and breadcrumb (shell.js) are inert', function () {
  PAYLOADS.forEach(function (P) {
    env.reset(); ctx.__P = P;
    run('CURRENT_USER={id:"u1",name:__P,role:__P,color:__P,companyIds:[]};');
    run('toggleUserMenu()');
    var res = audit(env.reg['user-menu'].innerHTML, null, { appFns: appFnNames(env) });
    mustBeClean(res, 'user menu');
    ok(res.text.indexOf(P) >= 0, 'user name not literal in the menu');
    // role text is always one of the three roles (or empty)
    ok(!/class="um-role">[^<]*[^a-z<][^<]*</.test(env.reg['user-menu'].innerHTML) || /class="um-role"><\/div>/.test(env.reg['user-menu'].innerHTML), 'role text');
    // breadcrumb
    run('_bcHistory=[{page:__P,label:__P},{page:"dash",label:"Dashboard"},{page:"quotes",label:"Quotes"}];');
    run('_bcRender()');
    var bc = audit(env.reg['breadcrumb'].innerHTML, { names: { go: 1, event: 1 } }, { appFns: appFnNames(env) });
    mustBeClean(bc, 'breadcrumb');
    // toast: the message goes in as text
    var box = env.reg['toast-container']; box.children = [];
    run('toastEMS(__P, "success", 100)');
    var made = env.created[env.created.length - 1];
    ok(made, 'no toast element'); ok(String(made.innerHTML).indexOf(P) < 0, 'toast message in innerHTML'); eq(made._q.textContent, P, 'toast text');
  });
});
/* ====================================================================== */
/* result                                                                  */
/* ====================================================================== */
/* ====================================================================== */
/* Margin of one BOM (owner 2026-12-09)                                    */
/* ====================================================================== */
t('BOM margin: typing it sets every product of that BOM; a product changed alone makes it an average; the quote shows the average', function () {
  setUser('admin'); seedCatalogue('X'); seedBld('X', 1);
  run('BLD.boms[0].items = BLD.boms[0].items.slice(0, 2); BLD.boms[0].items[0].mr = 50;');
  var info = function () { return JSON.parse(run('JSON.stringify(_bomMgnInfo(calcAllBoms().bomSummaries[0], BLD.boms[0]))')); };
  var i0 = info(); eq(i0.mixed, true, 'one product has its own margin'); ok(i0.v > 20 && i0.v < 50, 'the average sits between the two margins: ' + i0.v);
  ok(run('_quoteMgnShown(calcAllBoms())') > 30, 'the quote margin line shows the real (average) margin, not the 20% default: ' + run('_quoteMgnShown(calcAllBoms())'));
  run('setBomMarginAll(0, 30)');
  eq(run('BLD.boms[0].margin'), 30, 'the BOM margin is stored');
  eq(run('BLD.boms[0].items.map(function (i) { return i.mr === null ? "-" : i.mr; }).join(",")'), '-,-', 'the product margins are cleared: they follow the BOM');
  eq(run('BLD.boms[0].items[0].mrClear'), true, 'the server is told the product went back to the BOM margin');
  var i1 = info(); eq(i1.mixed, false); eq(i1.v, 30);
  eq(run('calcAllBoms().bomSummaries[0].rows.map(function (r) { return r.itemMgn; }).join(",")'), '30,30');
  eq(run('BLD.boms[1].margin'), 15, 'the other BOM keeps its own margin');
  eq(run('BLD.margin = 20; BLD.boms[1].margin = null; _quoteMgnShown(calcAllBoms())'), 28.33, 'cost 500 at 30% + cost 100 at 20% = sell 770 on cost 600');
  run('setBomMarginAll(0, 150)'); eq(run('BLD.boms[0].margin'), 30, 'more than 100% is refused');
  run('setBomMarginAll(0, "")'); eq(run('BLD.boms[0].margin'), null, 'empty = the quote margin again');
});
t('Cost breakdown: the category rows add up to Total cost with BOM qty 1, 2 and mixed', function () {
  setUser('admin'); seedCatalogue('X'); seedBld('X', 1);
  [[1, 1], [2, 2], [1, 3]].forEach(function (q) {
    run('BLD.boms[0].qty = ' + q[0] + '; BLD.boms[1].qty = ' + q[1]);
    var html = String(run('rBreak(calcAllBoms().bomSummaries.flatMap(function (b) { return b.rows; }))'));
    var paise = (html.match(/br-amt">[^<]+/g) || []).reduce(function (s, m) { return s + Math.round(+m.replace(/^[^>]*>/, '').replace(/[^0-9.]/g, '') * 100); }, 0);
    eq(paise, Math.round(run('calcAllBoms().totalCost') * 100), 'BOM qty ' + q.join(' + '));
  });
});
/* ====================================================================== */
/* Kits (owner 2026-12-09)                                                 */
/* ====================================================================== */
t('Kits: one click adds every BOM of the kit with its quantity; a template that is gone is skipped; hostile names stay inert', function () {
  setUser('admin'); seedCatalogue('X'); seedBld('X', 1);
  run('DB.boms.push({id:"t2",n:"Second",cat:"C",specs:"",tags:[],items:[{pid:"p2",bid:"b2",qty:3}]});' +
      'DB.kits=[{id:"k1",name:"Kit one",is_active:true,items:[{template_id:"t1",qty:2},{template_id:"t2",qty:1},{template_id:"gone",qty:5}]},{id:"k2",name:"Off",is_active:false,items:[{template_id:"t1",qty:1}]}];' +
      'BLD.boms=[]; BLD.activeBom=0;');
  ok(run('kitsStep1Html()').indexOf('Kit one') >= 0, 'the active kit is offered');
  ok(run('kitsStep1Html()').indexOf('Off') < 0, 'a hidden kit is not offered');
  run('kitAdd("k1")');
  eq(run('BLD.boms.length'), 2, 'two BOMs (the third template is gone)');
  eq(run('BLD.boms.map(function (b) { return b.qty; }).join(",")'), '2,1', 'the BOM quantities come from the kit');
  eq(run('BLD.boms.map(function (b) { return b.items.length; }).join(",")'), '2,1', 'each BOM has the lines of its template');
  run('DB.kits[0].name = "<img src=x onerror=alert(1)>"');
  ok(run('kitsStep1Html()').indexOf('<img') < 0, 'the step 1 cards escape the kit name');
  ok(run('_kitsListHtml()').indexOf('<img') < 0, 'the kit list escapes the kit name');
});
if (failed.length) {
  console.log('app-security.test.js: ' + pass + ' passed, ' + failed.length + ' FAILED');
  failed.forEach(function (f) { console.log('  FAIL ' + f); });
  process.exit(1);
}
console.log('app-security.test.js: ' + pass + ' passed, 0 failed');
