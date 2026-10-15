#!/usr/bin/env node
/* UI / accessibility checks for the templates of UI round 2a (QA 4).  Plain Node, no dependencies:   node tests/ui-a11y.test.js

   The real scripts run in ONE vm context with a small stub browser (same approach as tests/app-security.test.js); the render
   functions build their markup and the checks look at that markup:
     - sortable headers are a button inside the th with aria-sort, every th has a scope, no th[onclick]
     - tab strips have role=tablist / role=tab / aria-selected (one selected), arrow-key helper exists in shell.js
     - KPI / pipeline / chart tiles that have a click handler are keyboard reachable links
     - one purple primary (.bA) per page including the control-panel buttons; no Backup / Restore / CSV on the dashboard
     - long and hostile names: ellipsis class + title attribute, escaped
     - dates follow the company date format (lists, dashboard, dialogs, notes); ISO only in data attributes / inputs
     - no emoji / dingbat glyphs in the templates (print windows excluded: they belong to the print work)
     - palette rows have icons; chart blocks have a data table; the wizard date has a formatted label
     - stylesheet checks: touch-target media query, visible checkbox, 32px delete button, text-safe tokens, contrast ratios
*/
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var ROOT = path.join(__dirname, '..');

var pass = 0, failed = [];
function t(name, fn) { try { fn(); pass++; } catch (e) { failed.push(name + ': ' + (e && e.message)); } }
function ok(c, m) { if (!c) throw new Error(m || 'assertion failed'); }
function eq(a, b, m) { if (a !== b) throw new Error((m || 'not equal') + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b)); }

/* ---------- stub browser + loader (trimmed copy of the harness in app-security.test.js) ---------- */
function makeEnv() {
  var reg = {}, created = [], timers = [], store = {};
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
    var html = '';
    Object.defineProperty(el, 'innerHTML', { get: function () { return html; }, set: function (v) { html = v == null ? '' : String(v); }, enumerable: true });
    return el;
  }
  function reserve(ids) { ids.forEach(function (i) { if (!reg[i]) reg[i] = makeEl(i); }); }
  var doc = {
    readyState: 'loading', title: '', body: makeEl('body'), documentElement: makeEl('html'), head: makeEl('head'), activeElement: null,
    getElementById: function (i) { return reg[i] || null; },
    createElement: function (tag) { var e = makeEl(null); e.tagName = String(tag).toUpperCase(); created.push(e); return e; },
    createTextNode: function (s) { return { textContent: s }; },
    querySelector: function () { return null; }, querySelectorAll: function () { return []; },
    addEventListener: function () {}, removeEventListener: function () {}, execCommand: function () { return true; }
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
    Blob: function () {}, HTMLElement: function () {}, MutationObserver: undefined, open: null
  };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
  /* js/dialogs.js (askConfirm / askPrompt) needs a real DOM; here the callbacks follow the stubbed confirm() / prompt() so the tests keep driving them */
  sandbox.askConfirm = function (m, o, y, n) { if (sandbox.confirm(m)) { if (y) y(); } else if (n) n(); };
  sandbox.askPrompt = function (m, d, o, v, c) { var r = sandbox.prompt(m, d); if (r === null || r === undefined) { if (c) c(); } else if (v) v(r); };
  sandbox.open = function () { return { closed: false, document: { write: function () {}, close: function () {} } }; };
  var ctx = vm.createContext(sandbox);
  ['safe.js', 'templates-safe.js', 'store-utils.js', 'validate.js', 'totals.js', 'sales-utils.js', 'app.js',
   'storage.js', 'masters.js', 'pricelist.js', 'customers.js', 'shell.js'].forEach(function (f) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f });
  });
  reserve(['mo', 'mo-h', 'mo-b', 'mo-f', 'mo-ok', 'cnt', 'login-users', 'user-menu', 'co-dd', 'toast-container', 'breadcrumb', 'recent-dd',
           'tbt', 'tbs', 'tbar-acts', 'tbar-wrap', 'cmd-results', 'cmd-input', 'qnotes-body', 'qnotes-title', 'qnotes-pan', 'hd-company-name']);
  return {
    ctx: ctx, reg: reg, created: created, store: store,
    run: function (code) { return vm.runInContext(code, ctx); },
    flush: function () { var n = 0; while (timers.length && n++ < 50) { var f = timers.shift(); try { f(); } catch (e) { /* UI timers need a real DOM */ } } }
  };
}
var env = makeEnv(), run = env.run, ctx = env.ctx;

/* ---------- tiny HTML helpers (regex level is enough: the templates are our own) ---------- */
function tags(html, name) {
  var re = new RegExp('<' + name + '(\\s[^>]*)?>', 'gi'), out = [], m;
  while ((m = re.exec(html))) out.push(m[0]);
  return out;
}
function attr(tag, name) {
  var m = new RegExp('\\s' + name + '="([^"]*)"').exec(tag);
  return m ? m[1] : null;
}
function hasClass(tag, c) { var cl = attr(tag, 'class'); return !!cl && (' ' + cl + ' ').indexOf(' ' + c + ' ') >= 0; }
function countClass(html, c) { return (html.match(/<[a-z0-9]+\s[^>]*>/gi) || []).filter(function (tg) { return hasClass(tg, c); }).length; }
var ESC_EMOJI = /\\u(?:2[67][0-9a-f]{2}|2b[0-9a-f]{2}|d83[c-f][0-9a-f]|d[89ab][0-9a-f]{2})/i;   // the same glyphs written as \uXXXX escapes
var EMOJI = /[\u{1F000}-\u{1FFFF}☀-➿⬀-⯿️]/u;

var LONG = 'Sunrise Industries Private Limited '.repeat(5).trim();      // 179 chars
var HOSTILE = '<img src=x onerror="window.__xss=1">';

function seed(P) {
  ctx.__P = P; ctx.__L = LONG;
  run('(function(){' +
    'CURRENT_USER={id:"u1",name:"Admin",role:"admin",companyIds:["c1"]}; CO.name="MY SOLAR"; CO.dateFormat="MM/DD/YYYY";' +
    'DB.brands=[{id:"b1",n:"Brand One",on:true},{id:"b2",n:"Brand Two",on:true}];' +
    'DB.products=[{id:"p1",n:"Prod One",cat:"Cat1",spec:"spec",unit:"nos"},{id:"p2",n:"Prod Two",cat:"Cat2",spec:"s2"}];' +
    'DB.prices={"b1_p1":100,"b2_p2":50};' +
    'DB.boms=[{id:"t1",n:"Template One",cat:"Cat1",specs:"specs",items:[{pid:"p1",bid:"b1",qty:2},{pid:"p2",bid:"b2",qty:1}]}];' +
    'DB.activity=[{msg:"Quote saved: Q-0001",ts:"14 Oct, 10:00"}];' +
    'DB.customers=[];' +
    'var bom=function(n,id){return {id:id,name:n,tmplId:"t1",specs:"",qty:1,margin:null,items:[{id:id*10+1,pid:"p1",bid:"b1",qty:2,cr:null,rate:100,mr:null,note:""},{id:id*10+2,pid:"p2",bid:"b2",qty:1,cr:null,rate:50,mr:null,note:""}]};};' +
    'BLD={step:2,qno:"Q-0001",date:"2026-10-14",title:"A title",customer:__P,project:"proj",site:"",activeBom:0,margin:20,freight:0,other:0,gst:true,gstRate:18,discount:0,discType:"percent",terms:"t",delivery:"d",validity:"7 days",boms:[bom("Box A",1),bom("Box B",2)]};' +
    'DB.quotes=[' +
      '{id:"q1",qno:"Q-0001",customer:__L,project:__L,title:__L,status:"draft",date:"2026-10-14",boms:BLD.boms,margin:20,gst:true,gstRate:18,freight:0,other:0,discount:0,discType:"percent",validity:"30 days",notes:[{text:"hello",author:"A",ts:"2026-10-14T10:30:00"}]},' +
      '{id:"q2",qno:"Q-0002",customer:__P,project:"p",title:__P,status:"won",date:"2026-10-13",boms:BLD.boms,margin:20,gst:true,gstRate:18,freight:0,other:0,discount:0,discType:"percent"},' +
      '{id:"q3",qno:"Q-0003",customer:"Plain",project:"p",title:"t",status:"void",date:"2026-10-12",boms:BLD.boms,margin:20}];' +
    'DB.invoices=[{id:"i1",no:"INV/2026-27/0001",qid:"q2",qno:"Q-0002",date:"2026-10-14",dueDate:"2026-10-28",customer:__L,title:__L,status:"unpaid",amount:1234.5,payments:[]}];' +
    'DB.purchases=[{id:"u1",qno:"Q-0002",qid:"q2",title:__L,customer:__L,date:"2026-10-14",items:[{pid:"p1",bid:"b1",qty:2,pRate:100,n:__P},{pid:"p2",bid:"b2",qty:1,rate:10}]}];' +
  '})()');
}
function page(code) { return String(run(code)); }
function toolbar(pg) { seed(HOSTILE); run('PAGE="' + pg + '"; go("' + pg + '")'); return env.reg['tbar-acts'].innerHTML; }

/* ====================================================================== */
t('quotes list: sortable headers are buttons with aria-sort, every th has a scope, no th[onclick]', function () {
  seed('Customer');
  var h = page('rQuotes()');
  var ths = tags(h, 'th');
  ok(ths.length >= 8, 'headers missing');
  ths.forEach(function (th) { eq(attr(th, 'scope'), 'col', 'th without scope: ' + th); ok(attr(th, 'onclick') === null, 'th with onclick: ' + th); });
  var sortable = ths.filter(function (th) { return attr(th, 'aria-sort') !== null; });
  eq(sortable.length, 4, 'sortable headers');
  sortable.forEach(function (th) { ok(/^(ascending|descending|none)$/.test(attr(th, 'aria-sort'))); });
  eq(tags(h, 'button').filter(function (b) { return hasClass(b, 'th-sort'); }).length, 4, 'sort buttons');
  ok(/<th [^>]*aria-sort="[a-z]+"[^>]*><button type="button" class="th-sort/.test(h), 'button is not inside the th');
  ok(h.indexOf('▲') < 0 && h.indexOf('▼') < 0, 'text sort arrows are still there');
  ok(/class="only-phone q-sort"/.test(h), 'phone sort select missing');
});
t('quotes list: phone card rows, row opens the quote, actions as icons and as a text menu', function () {
  seed('Customer');
  var h = page('rQuotes()');
  ok(/<table class="cards fixed q-table">/.test(h), 'card/fixed table classes missing');
  var rows = tags(h, 'tr').filter(function (tr) { return attr(tr, 'data-qid') !== null; });
  eq(rows.length, 2, 'void quote is hidden by default; draft + won shown');
  rows.forEach(function (tr) { eq(attr(tr, 'tabindex'), '0'); eq(attr(tr, 'role'), 'link'); ok(attr(tr, 'onclick') === null, 'row click is delegated in shell.js'); });
  ['cr-no', 'cr-cu', 'cr-ti', 'cr-dt', 'cr-am', 'cr-st', 'cr-ac'].forEach(function (c) { ok(h.indexOf(c) >= 0, 'cell class ' + c); });
  ok(h.indexOf('<details class="row-menu"') >= 0 && /<summary class="row-more" aria-label="Actions for Q-0001"/.test(h), 'phone actions menu missing');
  ok(/class="menu-item/.test(h), 'menu items missing');
  tags(h, 'button').forEach(function (b) { if (hasClass(b, 'xs')) ok(attr(b, 'aria-label'), 'icon button without a name: ' + b); });
  ok(/shell\.js/.test('shell.js') && /closest\('tr\[data-qid\]'\)/.test(fs.readFileSync(path.join(ROOT, 'js', 'shell.js'), 'utf8')), 'delegated row click missing in shell.js');
});
t('long and hostile names: ellipsis + title tooltip, escaped (quotes, invoices, dashboard, purchase)', function () {
  seed(HOSTILE);
  var q = page('rQuotes()');
  ok(q.indexOf(HOSTILE) < 0 && q.indexOf('<img src=x') < 0, 'raw payload in the quotes page');
  ok(q.indexOf('&lt;img src=x onerror=&quot;window.__xss=1&quot;&gt;') >= 0, 'payload not shown escaped');
  ok(q.indexOf('title="' + LONG + '"') >= 0, 'long customer has no title tooltip');
  ok(/<td class="ell cr-cu">/.test(q) && /class="fw6 ell"/.test(q), 'ellipsis classes missing');
  ok(/<td class="ell cr-ti" title="/.test(q), 'title cell tooltip missing');
  var d = page('rDash()');
  ok(d.indexOf('title="' + LONG + '"') >= 0, 'dashboard recent quotes: no tooltip');
  ok(d.indexOf('<img src=x') < 0, 'raw payload on the dashboard');
  var i = page('rInvoices()');
  ok(i.indexOf('title="' + LONG + '"') >= 0 && /class="ell cr-cu"/.test(i), 'invoices: no tooltip / ellipsis');
  var p = page('rPurchase()');
  ok(p.indexOf('<img src=x') < 0 && /table class="mod-table cards pur-items"/.test(p), 'purchase card rows / escaping');
});
t('dashboard: KPI, pipeline and chart tiles are keyboard links; chart data tables; no purple tint', function () {
  seed('Customer');
  var h = page('rDash()');
  var tiles = (h.match(/<div class="(kpi|pipe|card-link chart-link)[^"]*"[^>]*>/g) || []);
  ok(tiles.length >= 11, 'tiles found: ' + tiles.length);
  tiles.forEach(function (tg) { if (attr(tg, 'onclick') !== null) { eq(attr(tg, 'tabindex'), '0', 'tile not focusable: ' + tg); eq(attr(tg, 'role'), 'link', 'tile role: ' + tg); } });
  ok(h.indexOf('class="kpi hl"') < 0, 'a KPI tile is still tinted (kpi hl)');
  ['pipeline', 'donut', 'monthly'].forEach(function (k) {
    ok(h.indexOf('id="cd-' + k + '"') >= 0 && h.indexOf('aria-controls="cd-' + k + '"') >= 0, 'data table for chart ' + k);
  });
  eq((h.match(/aria-expanded="false" aria-controls/g) || []).length, 3, 'toggle buttons');
  ok(/<canvas[^>]*role="img"[^>]*aria-label="[^"]+"/.test(h), 'canvas without a label');
  ok(h.indexOf('₹') > 0, 'rupee amounts');
});
t('one purple primary (.bA) per page, counting the control-panel buttons; the dashboard has no Backup / Restore / CSV', function () {
  seed('Customer');
  var pages = { dash: 'rDash()', quotes: 'rQuotes()', invoices: 'rInvoices()', purchase: 'rPurchase()' };
  Object.keys(pages).forEach(function (pg) {
    var n = countClass(page(pages[pg]), 'bA') + countClass(toolbar(pg), 'bA');
    ok(n <= 1, pg + ' has ' + n + ' purple buttons');
  });
  var dash = toolbar('dash');
  eq(countClass(dash, 'bA'), 1, 'New Estimate is the one purple button on the dashboard');
  ['Backup', 'Restore', 'CSV', 'exportAllDataJSON', 'importDataJSON', 'exportQuotesCSV'].forEach(function (w) { ok(dash.indexOf(w) < 0, 'dashboard toolbar still has ' + w); });
  ok(page('rDash()').indexOf('Generate BOM') > 0 && !/<button class="bA[^"]*"[^>]*>[^<]*<svg[^>]*>.*Generate BOM/.test(page('rDash()')), '"Generate BOM & Start" must not be purple');
  // wizard: every step
  [1, 2, 3, 4].forEach(function (st) {
    seed('Customer'); run('BLD.step=' + st + '; PAGE="build"');
    var n = countClass(page('rBuild()'), 'bA') + countClass(toolbar('build'), 'bA');
    ok(n <= 1, 'wizard step ' + st + ' has ' + n + ' purple buttons');
  });
});
var clickable = 0;
t('every clickable element is keyboard reachable: a native control, or tabindex=0 with a role (templates of the pages)', function () {
  seed('Customer');
  run('COMPANIES=[{id:\"c1\",name:\"C\"}]; USERS=[{id:\"u1\",name:\"Admin\",role:\"admin\",pin:\"\",companyIds:[\"c1\"]}]; CURRENT_COMPANY_ID=\"c1\";');
  var native = /^(button|a|input|select|textarea|summary|label|option)$/i;
  var htmls = {};
  ['rDash()', 'rQuotes()', 'rInvoices()', 'rPurchase()', 'rManageUsers()', 'rManageCompanies()'].forEach(function (c) { htmls[c] = page(c); });
  [1, 2, 3, 4].forEach(function (st) { run('BLD.step=' + st + '; PAGE=\"build\"'); htmls['rBuild step ' + st] = page('rBuild()'); });
  run('PAGE=\"invoices\"'); htmls.filterMenu = page('rInvoices()');
  Object.keys(htmls).forEach(function (k) {
    (htmls[k].match(/<[a-z0-9]+\s[^>]*\sonclick="[^"]*"[^>]*>/gi) || []).forEach(function (tg) {
      var name = /^<([a-z0-9]+)/i.exec(tg)[1]; clickable++;
      if (native.test(name)) return;
      var oc = attr(tg, 'onclick');
      if (/^event\.stopPropagation\(\)$/.test(oc)) return;                // a cell / group that only keeps the row click away
      ok(attr(tg, 'tabindex') === '0' && attr(tg, 'role'), k + ': clickable <' + name + '> is not keyboard reachable: ' + tg.slice(0, 110));
    });
  });
  ok(clickable >= 8, 'only ' + clickable + ' non-native clickable tags were inspected');
});
t('wizard: step 1 grid classes, tablist for the BOM tabs, labelled fields, date with the company format', function () {
  seed('Customer'); run('BLD.step=1; PAGE="build"');
  var s1 = page('rBuild()');
  ok(s1.indexOf('class="s1-grid"') >= 0 && s1.indexOf('class="s1-side"') >= 0, 'step 1 layout classes (single column on phones)');
  ok(s1.indexOf('grid-template-columns:1fr 300px') < 0, 'inline two-column grid is still there');
  ok(/class="tc-btn-cost sm"/.test(s1), 'cost button class');
  run('BLD.step=2');
  var s2 = page('rBuild()');
  ok(/<div class="bom-tabs" role="tablist"/.test(s2), 'bom tabs have no tablist');
  var tabs = tags(s2, 'button').filter(function (b) { return attr(b, 'role') === 'tab'; });
  eq(tabs.length, 2);
  eq(tabs.filter(function (b) { return attr(b, 'aria-selected') === 'true'; }).length, 1, 'exactly one selected tab');
  tabs.forEach(function (b) { ok(attr(b, 'tabindex') === '0' || attr(b, 'tabindex') === '-1'); });
  ['b-qno', 'b-dt', 'b-ttl', 'b-cust', 'b-proj'].forEach(function (id) { ok(s2.indexOf('<label class="lbl" for="' + id + '">') >= 0, 'label for ' + id); });
  ok(/<input type="date" id="b-dt"[^>]*value="2026-10-14"/.test(s2), 'date input keeps ISO');
  ok(s2.indexOf('id="b-dt-fmt">10/14/2026<') >= 0, 'formatted date label (company format MM/DD/YYYY)');
});
t('dates follow the company date format in lists, dialogs, notes and the share text; data stays ISO', function () {
  seed('Customer');
  var q = page('rQuotes()');
  ok(q.indexOf('>10/14/2026<') >= 0, 'quotes list date'); ok(q.indexOf('>2026-10-14<') < 0, 'ISO date shown in quotes list');
  var i = page('rInvoices()');
  ok(i.indexOf('10/14/2026') >= 0 && i.indexOf('10/28/2026') >= 0, 'invoice date / due date'); ok(!/>2026-10-1\d</.test(i) && !/>2026-10-28</.test(i), 'ISO in invoices list');
  var p = page('rPurchase()'); ok(p.indexOf('10/14/2026') >= 0 && !/ · 2026-10-14/.test(p), 'purchase date');
  var d = page('rDash()'); ok(/Quote Pipeline<\/div>\s*<div class="card-hdr-sub">\d\d\/\d\d\/\d{4}</.test(d), 'dashboard date uses fmtDate');
  eq(page('fmtDateTime("2026-10-14T10:30:00").slice(0,10)'), '10/14/2026', 'notes date');
  run('openInvoice("i1")'); var mo = env.reg['mo-b'].innerHTML;
  ok(mo.indexOf('10/14/2026') >= 0 && mo.indexOf('Invoice date') >= 0, 'invoice dialog date');
  var inp = tags(mo, 'input').filter(function (x) { return attr(x, 'type') === 'date'; })[0];
  ok(inp && attr(inp, 'value') === '2026-10-28', 'due date input keeps ISO');
  var csv = page('(function(){var r=[];return String(DB.quotes[0].date);})()'); eq(csv, '2026-10-14', 'stored date is ISO');
});
t('no emoji or dingbat glyph in the templates (print windows excluded)', function () {
  // static: every function of app.js / shell.js / index.html except the print documents
  var skip = { printPO: 1, _printPODoc: 1, printInv: 1, _printInvDoc: 1, printQuote: 1, printQ: 1, printCss: 1, printCoHeader: 1, printFooter: 1, _openPrintWindow: 1, printWithBOMSelector: 1, _doPrint: 1, cloneQuote: 1 };
  ['app.js', 'shell.js'].forEach(function (f) {
    var lines = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8').split('\n'), fn = '', bad = [];
    lines.forEach(function (l, i) {
      var m = /^\s{0,2}(?:async )?function ([A-Za-z0-9_$]+)/.exec(l); if (m && !/^\s{3,}/.test(l)) fn = m[1];
      if (!skip[fn] && (EMOJI.test(l) || ESC_EMOJI.test(l))) bad.push(f + ':' + (i + 1) + ' (' + fn + ')');
    });
    ok(!bad.length, 'glyphs found: ' + bad.join(', '));
  });
  ok(!EMOJI.test(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')), 'index.html has a glyph');
  // rendered
  seed('Customer');
  ['rDash()', 'rQuotes()', 'rInvoices()', 'rPurchase()', 'rExpiryAlerts()', 'rActivityLog()', 'rManageUsers()'].forEach(function (c) { ok(!EMOJI.test(page(c)), c + ' renders a glyph'); });
  [1, 2, 3, 4].forEach(function (st) { run('BLD.step=' + st); var wh = page('rBuild()'); var gm = EMOJI.exec(wh); ok(!gm, 'wizard step ' + st + ' renders a glyph: ' + (gm ? JSON.stringify(wh.slice(Math.max(0, gm.index - 60), gm.index + 10)) : '')); });
  run('showActivityLog()'); ok(env.reg['mo-h'].textContent === 'Activity Log', 'activity log title: "' + env.reg['mo-h'].textContent + '"');
  ['showHowTo()', 'showKeyboardShortcuts()', 'showQuickRef()'].forEach(function (c) { run(c); ok(!EMOJI.test(env.reg['mo-b'].innerHTML), c + ' renders a glyph'); ok(!/^\s/.test(env.reg['mo-h'].textContent), 'dialog title starts with a blank'); });
  run('renderCmdResults("")'); ok(!EMOJI.test(env.reg['cmd-results'].innerHTML), 'palette renders a glyph');
});
t('command palette rows show an icon (svg), not a letter; every entry has one', function () {
  seed('Customer');
  run('renderCmdResults("")');
  var h = env.reg['cmd-results'].innerHTML;
  var icos = h.match(/<div class="cmd-ico2">[\s\S]*?<\/div>/g) || [];
  ok(icos.length >= 6, 'palette entries: ' + icos.length);
  icos.forEach(function (x) { ok(/<svg/.test(x), 'icon missing: ' + x.slice(0, 60)); ok(!/>[A-Z]<\/div>$/.test(x), 'letter instead of icon'); });
  run('renderCmdResults("q-000")');
  ok(/<div class="cmd-ico2"><svg/.test(env.reg['cmd-results'].innerHTML), 'quote result icon');
});
t('breadcrumbs are hierarchical: Home / Section / Page / Record, the current level is the h1', function () {
  seed('Customer');
  var trail = function (pg) { return JSON.parse(JSON.stringify(run('window._bcTrail("' + pg + '")'))).map(function (x) { return x.label; }).join(' / '); };
  eq(trail('dash'), '', 'dashboard: no breadcrumb');
  eq(trail('quotes'), 'Home / Estimates');
  eq(trail('invoices'), 'Home / Sales');
  eq(trail('purchase'), 'Home', 'a page that is its own menu entry has no section');
  run('PAGE="build"; BLD._origId="q1"');
  eq(trail('build'), 'Home / Estimates / Quotes', 'editing a saved quote: the quote number is the title');
  run('delete BLD._origId');
  eq(trail('build'), 'Home / Estimates');
  var html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  eq((html.match(/<h1[\s>]/g) || []).length, 1, 'one h1 in index.html');
  ok(/<h1 class="tbar-title" id="tbt">/.test(html), 'the page title is the h1');
  ok(html.indexOf('recent-cnt') < 0, 'red counter on "Recently viewed" is still in index.html');
  run('_trackRecent("quotes","Quotes")'); eq(page('document.getElementById("recent-cnt")'), 'null', 'no counter element');
});
t('tab helper: tabsKeyNav sets role=tablist and a roving tabindex; syncTabs exists', function () {
  var attrs = {}, tabAttrs = [{}, {}, {}], sel = 1;
  var tabs = tabAttrs.map(function (a, i) { return { getAttribute: function (k) { return k === 'aria-selected' ? (i === sel ? 'true' : 'false') : (a[k] || null); }, setAttribute: function (k, v) { a[k] = v; } }; });
  var container = { getAttribute: function (k) { return attrs[k] || null; }, setAttribute: function (k, v) { attrs[k] = v; }, querySelectorAll: function () { return tabs; } };
  eq(typeof ctx.tabsKeyNav, 'function'); eq(typeof ctx.syncTabs, 'function');
  ctx.tabsKeyNav(container);
  eq(attrs.role, 'tablist');
  eq(tabAttrs.map(function (a) { return a.tabindex; }).join(','), '-1,0,-1', 'only the selected tab is in the Tab order');
  var src = fs.readFileSync(path.join(ROOT, 'js', 'shell.js'), 'utf8');
  ['ArrowRight', 'ArrowLeft', 'Home', 'End'].forEach(function (k) { ok(src.indexOf("'" + k + "'") >= 0, 'key ' + k); });
});
t('dialogs and overlays: focus goes to the close button of read-only dialogs; Esc returns focus to the opener', function () {
  var app = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8'), shell = fs.readFileSync(path.join(ROOT, 'js', 'shell.js'), 'utf8');
  ok(/#mo \.mo-close'\)/.test(app), 'openMo does not fall back to the close button');
  ok(/wrapOverlay\('openOdooSearch', 'closeOdooSearch', 'osearchOverlay', \{ also: 'osearchPanel' \}\)/.test(shell), 'search opener focus return');
  ok(/oCloseHome\(true\); focusEl\(\$\('o-home-toggle'\)\)/.test(shell), 'home menu Esc focus');
});
t('stylesheets: touch targets, visible checkbox, 32px delete button, tokens, scroll hints, tab fade', function () {
  var css = ['components.css', 'shell.css', 'theme.css', 'overrides.css'].map(function (f) { return fs.readFileSync(path.join(ROOT, 'css', f), 'utf8'); }).join('\n');
  ok(/@media \(pointer: coarse\), \(max-width: 768px\)/.test(css), 'touch target media query');
  ok(/min-height: 40px/.test(css) && /min-width: 40px/.test(css), '40px minimum');
  ok(/#cnt tbody input\[type=checkbox\]/.test(css) && /width: 14px !important/.test(css) && /border-radius: 3\.5px !important/.test(css), 'visible 14px checkbox with radius 3.5');
  ok(/button\.xs\.bR \{ height: 32px; min-width: 32px/.test(css), '32px delete button');
  ok(/button\.xs\.bR\[title="Delete"\]::before/.test(css), 'trash icon');
  ok(/--warn-text:/.test(css) && /--ok-text:/.test(css) && /--star-on:/.test(css), 'text-safe tokens');
  ok(/\.hdr-preview \{ color-scheme: light/.test(css), 'header preview forces a light scheme');
  ok(/no-repeat local/.test(css) && /no-repeat scroll/.test(css), 'scroll hint shadows');
  ok(/animation-timeline: scroll\(self inline\)/.test(css) && /--fade-l/.test(css), 'tab strip edge fade');
  ok(/table\.cards thead \{ display: none; \}/.test(css) && /table\.q-table tr \{ grid-template-columns/.test(css), 'phone card rows');
  ok(/\.s1-grid \{ display: grid/.test(css) && /\.tc-grid \{ grid-template-columns: minmax\(0, 1fr\); \}/.test(css), 'wizard step 1 single column on phones');
  ok(/overflow-wrap: anywhere/.test(css), 'long words wrap inside cards');
});
t('contrast: text-safe tokens reach 4.5:1 on page, card and tinted backgrounds (light and dark)', function () {
  var theme = fs.readFileSync(path.join(ROOT, 'css', 'theme.css'), 'utf8'), comps = fs.readFileSync(path.join(ROOT, 'css', 'components.css'), 'utf8');
  function hex(s) { var m = /#([0-9a-f]{6})/i.exec(s); return m ? [0, 2, 4].map(function (i) { return parseInt(m[1].substr(i, 2), 16); }) : null; }
  function lum(c) { var a = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
  function ratio(f, b) { var l1 = lum(f), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
  function over(f, a, b) { return f.map(function (v, i) { return v * a + b[i] * (1 - a); }); }
  function tok(name, scope) { var cut = theme.indexOf('\n[data-theme="dark"] {'); var blk = scope === 'dark' ? theme.slice(cut) : theme.slice(0, cut); var m = new RegExp(name + ':\\s*(#[0-9a-fA-F]{6})').exec(blk); return m ? hex(m[1]) : null; }
  var light = { page: [248, 249, 250], card: [255, 255, 255] }, dark = { page: hex('#1D1F24'), card: hex('#272A30') };
  ['--warn-text', '--ok-text', '--err-text', '--info-text'].forEach(function (n) {
    var c = tok(n, 'light'); ok(c, n + ' missing'); ok(ratio(c, light.page) >= 4.5 && ratio(c, light.card) >= 4.5, n + ' light ' + ratio(c, light.card).toFixed(2));
    var d = tok(n, 'dark'); ok(d, n + ' dark missing'); ok(ratio(d, dark.page) >= 4.5 && ratio(d, dark.card) >= 4.5, n + ' dark ' + ratio(d, dark.card).toFixed(2));
  });
  // soft red fill (15% red over white) with the text-safe red: the expiry badge
  var errFill = over([239, 68, 68], 0.15, light.card), errText = tok('--err-text', 'light');
  ok(ratio(errText, errFill) >= 4.5, 'expiry badge text on its fill: ' + ratio(errText, errFill).toFixed(2));
  var okFill = over([0, 169, 69], 0.15, light.card), okText = tok('--ok-text', 'light');
  ok(ratio(okText, okFill) >= 4.5, 'total pill: ' + ratio(okText, okFill).toFixed(2));
  var star = /--star-on: (#[0-9a-fA-F]{6})/.exec(comps); ok(star && ratio(hex(star[1]), light.card) >= 4.5, 'star colour (light)');
  var amber = hex('#F59E0B'); ok(ratio(amber, light.card) < 3, 'sanity: the old amber really was low contrast');
  var alertBg = hex('#FCDADA'); ok(ratio(hex('#9F2420'), alertBg) >= 4.5, 'expiry text on the red alert');
});

console.log('\nui-a11y.test.js: ' + pass + ' passed, ' + failed.length + ' failed');
if (failed.length) { failed.forEach(function (f) { console.log('  FAIL ' + f); }); process.exit(1); }
