#!/usr/bin/env node
/* UI round 2b-core checks.  Plain Node, no dependencies:   node tests/ui-core.test.js

   The real scripts run in ONE vm context with a small stub browser (same approach as tests/ui-a11y.test.js).
     - no native confirm() / prompt() / alert() call is left in the engine files; setMoSize replaces the inline dialog width
     - the read-only quote view (openQuoteView): header, BOM table, totals chain, linked records, notes, buttons per role;
       no cost / markup words for a role without view_cost; hostile data stays inert
     - openQuote routes void / locked / not-yours quotes to the view and editable ones to the builder
     - purchase list "Mark as reviewed" clears the flag, logs and persists (admin / manager only)
     - Profile and Settings pages: one purple .btn-primary on Profile, none on Settings, no duplicated ids, no embedded settings block,
       cards with .card-hdr, storage usage with a warning from 70 %
     - dashboard KPI labels and the Payments pending / received maths
     - wizard step 2 / 3 button groups keep Review next to Save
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

/* ---------- helpers ---------- */
function tags(html, name) { var re = new RegExp('<' + name + '(\\s[^>]*)?>', 'gi'), out = [], m; while ((m = re.exec(html))) out.push(m[0]); return out; }
function attr(tag, name) { var m = new RegExp('\\s' + name + '="([^"]*)"').exec(tag); return m ? m[1] : null; }
function hasClass(tag, c) { var cl = attr(tag, 'class'); return !!cl && (' ' + cl + ' ').indexOf(' ' + c + ' ') >= 0; }
function countClass(html, c) { return (html.match(/<[a-z0-9]+\s[^>]*>/gi) || []).filter(function (tg) { return hasClass(tg, c); }).length; }
function page(code) { return String(run(code)); }
var HOSTILE = '<img src=x onerror="window.__xss=1">';

function seed(P, role) {
  ctx.__P = P;
  run('(function(){' +
    'CURRENT_USER={id:"u1",name:"Admin",role:' + JSON.stringify(role || 'admin') + ',companyIds:["c1"]}; CO.name="MY SOLAR"; CO.dateFormat="DD/MM/YYYY";' +
    'DB.brands=[{id:"b1",n:"Brand One",on:true}]; DB.products=[{id:"p1",n:"Prod One",cat:"Cat1",spec:"spec",unit:"nos"}];' +
    'DB.prices={"b1_p1":100}; DB.boms=[]; DB.customers=[]; DB.activity=[];' +
    'var bom=function(n,id,mk){return {id:id,name:n,specs:"spec of "+n,qty:2,margin:mk,items:[{id:id*10+1,pid:"p1",bid:"b1",qty:3,cr:null,rate:100,mr:null,note:""}]};};' +
    'var tot=function(b){return computeTotals(bomsForTotals(b),{defaultMarkup:20,freight:50,other:30,discount:10,discountType:"percent",gst:true,gstRate:18});};' +
    'var b1=[bom(__P,1,25)], b2=[bom("Box B",2,null)], b3=[bom("Box C",3,null)];' +
    'DB.quotes=[' +
      '{id:"q1",qno:"Q-0001",customer:__P,project:__P,title:__P,status:"draft",date:"2026-10-14",boms:b1,margin:20,freight:50,other:30,gst:true,gstRate:18,discount:10,discType:"percent",validity:"30 Days",note:"Prices valid " + __P,notes:[{text:__P,author:__P,ts:"2026-10-14T10:30:00.000Z"}],totals:tot(b1),createdBy:"u1"},' +
      '{id:"q2",qno:"Q-0002",customer:"Won Customer",project:"p",title:"t",status:"invoiced",date:"2026-10-13",boms:b2,margin:20,freight:50,other:30,gst:true,gstRate:18,discount:10,discType:"percent",totals:tot(b2)},' +
      '{id:"q3",qno:"Q-0003",customer:"Void Customer",project:"p",title:"t",status:"void",voidReason:"Customer left " + __P,voidedBy:"Admin",voidedAt:"2026-10-15T09:00:00.000Z",prevStatus:"sent",date:"2026-10-12",boms:b3,margin:20,totals:tot(b3)}];' +
    'var T2=DB.quotes[1].totals;' +
    'DB.invoices=[{id:"i1",no:"INV/2026-27/0001",qid:"q2",qno:"Q-0002",date:"2026-10-14",dueDate:"2026-10-28",customer:"Won Customer",title:"t",status:"partial",amount:T2.payable,payments:[{id:1,date:"2026-10-15",amount:100,mode:"UPI",note:"",by:"Admin"}]}];' +
    'DB.purchases=[{id:"u1",qno:"Q-0002",qid:"q2",title:"t",customer:"Won Customer",date:"2026-10-14",quoteChanged:true,quoteChangedAt:"2026-10-15",items:[{pid:"p1",bid:"b1",qty:2,pRate:100,n:__P}]}];' +
  '})()');
}
function dlg() { return { title: env.reg['mo-h'].textContent, body: env.reg['mo-b'].innerHTML, foot: env.reg['mo-f'].innerHTML }; }
function stripNonCode(line) {
  return line.replace(/'(?:\\.|[^'\\])*'/g, "''").replace(/"(?:\\.|[^"\\])*"/g, '""').replace(/`(?:\\.|[^`\\])*`/g, '``').replace(/\/\/.*$/, '');
}

/* ====================================================================== */
t('no native confirm() / prompt() / alert() call is left in the engine files', function () {
  ['app.js', 'shell.js', 'storage.js', 'store-utils.js', 'sales-utils.js'].forEach(function (f) {
    var inBlock = false;
    fs.readFileSync(path.join(ROOT, 'js', f), 'utf8').split('\n').forEach(function (line, i) {
      if (inBlock) { if (line.indexOf('*/') >= 0) inBlock = false; return; }
      if (/^\s*\/\*/.test(line) && line.indexOf('*/') < 0) { inBlock = true; return; }
      var code = stripNonCode(line);
      ok(!/(^|[^\w$.])(confirm|prompt|alert)\s*\(/.test(code) && !/window\.(confirm|prompt|alert)\b/.test(code), f + ':' + (i + 1) + ' still calls a native dialog: ' + line.trim().slice(0, 100));
    });
  });
});
t('setMoSize swaps css classes; the inline max-width is gone from the engine', function () {
  var src = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
  ok(!/style\.maxWidth/.test(src), 'style.maxWidth still used in app.js');
  var cl = {}; ctx.__bx = { classList: { add: function (c) { cl[c] = 1; }, remove: function (c) { delete cl[c]; } } };
  run('document.querySelector = function (s) { return s === ".mo-bx" ? __bx : null; }');
  run('setMoSize("lg")'); ok(cl['mo-lg'] && !cl['mo-sm']);
  run('setMoSize("sm")'); ok(cl['mo-sm'] && !cl['mo-lg'], 'size classes must replace each other');
  run('setMoSize("bogus")'); ok(!cl['mo-sm'] && !cl['mo-lg'] && !cl['mo-bogus'], 'unknown size = default');
  run('document.querySelector = function () { return null; }');
  var css = fs.readFileSync(path.join(ROOT, 'css', 'shell.css'), 'utf8');
  ['xs', 'sm', 'md', 'lg'].forEach(function (s) { ok(css.indexOf('.mo-bx.mo-' + s) >= 0, 'css for mo-' + s); });
});

/* ====================================================================== */
t('quote view: header, BOM table, totals chain, linked invoice and notes (admin)', function () {
  seed('Plain Customer');
  run('openQuoteView("q2")');
  var d = dlg();
  eq(d.title, 'Quote Q-0002');
  ok(/Q-0002/.test(d.body) && /Won Customer/.test(d.body) && />Invoiced</.test(d.body), 'header');
  ok(/13\/10\/2026/.test(d.body), 'date in the company format');
  ok(/Bill of materials/.test(d.body) && /Box B/.test(d.body) && /<th[^>]*>Qty<\/th>/.test(d.body), 'BOM table');
  ['Subtotal', 'Freight', 'Other charges', 'Discount', 'Taxable amount', 'GST @ 18%', 'Payable'].forEach(function (x) { ok(d.body.indexOf(x) >= 0, 'totals chain lacks ' + x); });
  var payable = run('DB.quotes[1].totals.payable');
  ok(d.body.indexOf(run('fmtm(' + payable + ')')) >= 0, 'payable comes from the saved snapshot');
  ok(/Invoices/.test(d.body) && /INV\/2026-27\/0001/.test(d.body) && /Balance/.test(d.body), 'invoice section');
  ok(d.body.indexOf(run('fmt2(' + payable + '-100)')) >= 0, 'invoice balance = amount - payments');
  ok(/Purchase lists/.test(d.body), 'purchase section');
  ok(/Markup/.test(d.body) && />20%</.test(d.body), 'admin sees the markup per BOM');
  ok(/Print/.test(d.foot) && /Clone/.test(d.foot) && /Void quote/.test(d.foot), 'footer buttons');
  ok(!/>\s*Edit\s*</.test(d.foot) && !/Restore/.test(d.foot), 'a locked quote has no Edit, a live quote no Restore');
  ok(/Invoice INV\/2026-27\/0001 exists/.test(d.body), 'lock reason is shown');
});
t('quote view: void quote shows the reason and the admin gets Restore; the manager does not', function () {
  seed('Plain Customer');
  run('openQuoteView("q3")'); var d = dlg();
  ok(/Reason for voiding/.test(d.body) && /Customer left/.test(d.body), 'void reason');
  ok(/Restore/.test(d.foot) && !/Void quote/.test(d.foot), 'admin: Restore, no Void');
  seed('Plain Customer', 'manager');
  run('openQuoteView("q3")'); d = dlg();
  ok(!/Restore/.test(d.foot), 'manager cannot restore');
  ok(/Print/.test(d.foot) && /Clone/.test(d.foot));
});
t('quote view: a role without view_cost sees no cost, markup, margin or profit word', function () {
  seed('Plain Customer', 'user');
  ['q1', 'q2', 'q3'].forEach(function (id) {
    run('openQuoteView("' + id + '")'); var d = dlg(), all = d.title + ' ' + d.body + ' ' + d.foot;
    ok(!/cost|markup|margin|profit|landing/i.test(all), id + ': cost words in the view: ' + (/cost|markup|margin|profit|landing/i.exec(all) || [''])[0]);
    ok(/Subtotal/.test(d.body) && /Payable/.test(d.body), id + ': totals missing');
  });
  run('openQuoteView("q2")'); var d2 = dlg();
  ok(!/Invoices/.test(d2.body) && !/Purchase lists/.test(d2.body), 'role user has no Invoices / Purchase pages, so no linked records');
  ok(!/Void quote/.test(d2.foot), 'role user cannot void');
});
t('quote view: hostile names, notes, void reason stay inert (everything escaped)', function () {
  seed(HOSTILE);
  ['q1', 'q3'].forEach(function (id) {
    run('openQuoteView("' + id + '")'); var d = dlg(), all = d.title + d.body + d.foot;
    ok(all.indexOf('<img') < 0 && all.indexOf('onerror="window') < 0, id + ': raw tag in the dialog');
  });
  run('openQuoteView("q1")'); var d1 = dlg();
  ok(d1.body.indexOf('&lt;img src=x') >= 0, 'the name is shown literally');
  ok(!/onclick="[^"]*__xss/.test(d1.foot + d1.body));
  eq(ctx.__xss, undefined);
});
t('openQuote: void / locked / not-yours quotes open the view, editable ones go to the builder', function () {
  seed('Plain Customer');
  run('var __edited = null; editQ = function (id) { __edited = id; };');
  run('openQuote("q1")'); eq(run('__edited'), 'q1', 'a draft goes to the builder');
  run('__edited = null; openQuote("q2")'); eq(run('__edited'), null, 'locked'); eq(dlg().title, 'Quote Q-0002');
  run('openQuote("q3")'); eq(run('__edited'), null, 'void'); eq(dlg().title, 'Quote Q-0003');
  seed('Plain Customer', 'user'); run('DB.quotes[0].createdBy = "someone-else"; __edited = null; openQuote("q1")');
  eq(run('__edited'), null, 'a draft of somebody else opens read-only'); eq(dlg().title, 'Quote Q-0001');
});

/* ====================================================================== */
t('purchase list: "Mark as reviewed" clears quoteChanged, logs, persists (admin / manager only)', function () {
  seed('Plain Customer');
  ok(/Mark as reviewed/.test(page('rPurchase()')), 'button on a flagged list');
  ok(/Quote changed/.test(page('poBadges(DB.purchases[0])')));
  seed('Plain Customer', 'user'); run('markPoReviewed("u1")');
  eq(run('DB.purchases[0].quoteChanged'), true, 'role user must not clear it');
  seed('Plain Customer', 'manager');
  var n = run('DB.activity.length');
  run('markPoReviewed("u1")');
  eq(run('DB.purchases[0].quoteChanged'), undefined); eq(run('DB.purchases[0].quoteChangedAt'), undefined);
  eq(run('DB.purchases[0].reviewedBy'), 'Admin'); ok(run('DB.activity.length') === n + 1, 'activity log entry');
  ok(/quote change reviewed/.test(run('JSON.stringify(DB.activity)')), 'log text');
  ok(!/Mark as reviewed/.test(page('rPurchase()')) && page('poBadges(DB.purchases[0])') === '', 'button and badge are gone');
  ok(Object.keys(env.store).some(function (k) { return env.store[k].indexOf('"reviewedBy"') >= 0; }), 'persisted');
});

/* ====================================================================== */
t('Profile page: one purple button, no embedded settings, no duplicated ids; Settings: no purple button, cards', function () {
  seed('Plain Customer');
  var p = page('rProfile()'), s = page('_rAppSettings()');
  eq(countClass(p, 'btn-primary'), 1, 'Profile .btn-primary count');
  eq(countClass(s, 'btn-primary'), 0, 'Settings .btn-primary count');
  ['co-date-fmt', 'co-csv-sep', 'co-toast-dur', 'co-gst-rate', 'co-autosave', 'co-confirm-del', 'Export all data', 'Import CSV'].forEach(function (x) { ok(p.indexOf(x) < 0, 'Profile still embeds ' + x); });
  var ids = (p.match(/\sid="([^"]+)"/g) || []);
  eq(ids.length, new Set(ids).size, 'duplicate ids on Profile');
  var ids2 = (s.match(/\sid="([^"]+)"/g) || []);
  eq(ids2.length, new Set(ids2).size, 'duplicate ids on Settings');
  ok(countClass(s, 'card-hdr') >= 5, 'Settings uses cards with .card-hdr'); ok(s.indexOf('appl-group') < 0 && s.indexOf('appl-section-hdr') < 0, 'grey section headers are gone');
  ok(s.indexOf('Sidebar Mode') < 0 && s.indexOf('Density') < 0, 'dead rows');
  var exportBtn = tags(s, 'button').filter(function (b) { return /exportAllDataJSON/.test(b); })[0];
  ok(exportBtn && (hasClass(exportBtn, 'sm') || hasClass(exportBtn, 'btn-secondary')) && !hasClass(exportBtn, 'bA') && !hasClass(exportBtn, 'btn-primary'), 'Export all data is a secondary button');
  tags(s, 'button').filter(function (b) { return /importMastersCSV/.test(b); }).forEach(function (b) { ok(!hasClass(b, 'bA') && !hasClass(b, 'btn-primary'), 'Import CSV is purple'); });
  ok(countClass(p, 'card-hdr') >= 4, 'Profile cards');
});
t('Settings > Data: storage usage with a warning from 70 %', function () {
  seed('Plain Customer');
  var small = page('_rAppSettings()');
  ok(/Browser storage used/.test(small) && /of about 5 MB/.test(small) && /role="progressbar"/.test(small), 'usage row');
  ok(small.indexOf('storage-warn') < 0, 'no warning when small');
  env.store.__big = 'x'.repeat(Math.round(5 * 1048576 * 0.75 / 2));
  var big = page('_rAppSettings()');
  ok(big.indexOf('storage-warn') >= 0 && /\(7\d%\)/.test(big), 'warning at ~75 %');
  delete env.store.__big;
});

/* ====================================================================== */
t('dashboard: clear KPI labels, Payments pending / received from the invoices', function () {
  seed('Plain Customer');
  run('DB.invoices = [' +
    '{id:"i1",no:"INV/2026-27/0001",qid:"q2",qno:"Q-0002",date:"2026-10-14",dueDate:"2099-01-01",customer:"c",title:"t",amount:1000,payments:[{id:1,date:"2026-10-15",amount:400,mode:"UPI",note:"",by:"A"}]},' +
    '{id:"i2",no:"INV/2026-27/0002",qid:"q1",qno:"Q-0001",date:"2026-10-14",dueDate:"2000-01-01",customer:"c",title:"t",amount:500,payments:[]},' +
    '{id:"i3",no:"INV/2026-27/0003",qid:"q3",qno:"Q-0003",date:"2026-10-14",customer:"c",title:"t",amount:9999,void:true,status:"void",payments:[]}];');
  var h = page('rDash()');
  ok(h.indexOf('Won revenue (incl. invoiced, incl. GST)') >= 0, 'won revenue label');
  ok(h.indexOf('Won (not yet invoiced)') >= 0, 'pipeline won label');
  ok(h.indexOf('Pipeline value (draft + sent)') >= 0, 'pipeline label');
  ok(/id="kpi-pay-pending"[^>]*>\u20b91,100</.test(h), 'pending = 600 + 500 (void invoice left out): ' + (/id="kpi-pay-pending"[^>]*>[^<]*/.exec(h) || [''])[0]);
  ok(/id="kpi-pay-received"[^>]*>\u20b9400</.test(h), 'received = 400');
  ok(/1 overdue \(\u20b9500\)/.test(h), 'overdue chip');
  ok(h.indexOf('Payments pending') >= 0 && h.indexOf('Payments received') >= 0);
  seed('Plain Customer', 'user');
  var u = page('rDash()');
  ok(u.indexOf('Payments pending') < 0 && u.indexOf('kpi-pay-received') < 0, 'role user has no invoice KPIs');
  seed('Plain Customer', 'manager'); run('DB.invoices = []');
  var m = page('rDash()'); ok(/id="kpi-pay-pending"[^>]*>\u20b90</.test(m), 'zero invoices: zero pending');
});
t('dashboard: payment tiles keep the paise (QA-2: they showed 10,774 while the Invoices page showed 10,774.23)', function () {
  seed('Plain Customer');
  run('DB.invoices = [{id:"i1",no:"INV/2026-27/0001",qid:"q2",qno:"Q-0002",date:"2026-10-14",dueDate:"2000-01-01",customer:"c",title:"t",amount:1000.5,payments:[{id:1,date:"2026-10-15",amount:400.25,mode:"UPI",note:"",by:"A"}]}];');
  var h = page('rDash()');
  ok(/id="kpi-pay-pending"[^>]*>₹600\.25</.test(h), 'pending 600.25: ' + (/id="kpi-pay-pending"[^>]*>[^<]*/.exec(h) || [''])[0]);
  ok(/id="kpi-pay-received"[^>]*>₹400\.25</.test(h), 'received 400.25: ' + (/id="kpi-pay-received"[^>]*>[^<]*/.exec(h) || [''])[0]);
  ok(/1 overdue \(₹600\.25\)/.test(h), 'overdue chip keeps the paise');
});
t('dashboard toolbar keeps one purple button', function () {
  seed('Plain Customer'); run('PAGE="dash"; go("dash")');
  eq(countClass(env.reg['tbar-acts'].innerHTML, 'btn-primary'), 1);
});

/* ====================================================================== */
t('wizard footers: Review stays in the same group as Save Quote (it cannot wrap alone)', function () {
  var src = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
  ok(/step-foot-grp[^]{0,200}Save Quote[^]{0,200}stepNext\(3\)">Review/.test(src), 'step 3 group');
  ok(/step-foot-grp[^]{0,260}stepNext\(2\)">Pricing/.test(src), 'step 2 group');
  var css = fs.readFileSync(path.join(ROOT, 'css', 'components.css'), 'utf8');
  ok(/\.step-foot-grp\s*\{[^}]*flex-wrap:\s*nowrap/.test(css), 'group does not wrap inside itself');
});
t('date format: lists and the printed documents use the company format', function () {
  seed('Plain Customer'); run('CO.dateFormat="MM/DD/YYYY"');
  var h = page('rQuotes()'); ok(/10\/13\/2026/.test(h), 'list in MM/DD/YYYY');
  var src = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
  ok(!/esc\((inv|view)\.date\)/.test(src), 'a print template still writes the ISO date');
});
t('dead appearance code is gone (applyUIShape / applyFontFamily / applyBtnStyle / applyAnimSpeed / applyDensity / applySidebarMode)', function () {
  var src = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8') + fs.readFileSync(path.join(ROOT, 'js', 'shell.js'), 'utf8');
  ['applyUIShape', 'applyFontFamily', 'applyBtnStyle', 'applyAnimSpeed', 'applyDensity', 'applySidebarMode'].forEach(function (f) { ok(src.indexOf(f) < 0, f + ' is still referenced'); });
});

console.log('ui-core.test.js: ' + pass + ' passed, ' + failed.length + (failed.length ? ' FAILED' : ' failed'));
failed.forEach(function (f) { console.log('  FAIL ' + f); });
process.exit(failed.length ? 1 : 0);
