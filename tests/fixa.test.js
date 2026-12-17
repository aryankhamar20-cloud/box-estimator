#!/usr/bin/env node
/* Fix-A tests: sales logic fixes of Wave 4 (docs/QA_FINDINGS.md QA 1, QA 2 and QA 4 items).
   Plain Node, no dependencies:   node tests/fixa.test.js

   Same approach as tests/company-access.test.js: the real scripts (safe, templates-safe, store-utils, validate, totals,
   sales-utils, app, storage, masters, pricelist, customers, shell) are loaded into ONE vm context with a small stub browser;
   the real functions run. Print popups are captured through a stubbed window.open, CSV downloads through downloadCSV,
   timers (with their delays) through setTimeout.

   Covered: clone / edit GST rate rules (Q1-6), rate clearing, qty clamps, discount type switch, unpriced warning (Q1-8),
   purchase received decimals (Q1-10), wizard autosave hook (Q1-11), partial print label (Q1-12), command palette and global search
   by role (Q2-H2, Q2-L5, Q2-L7), restoreInvoice mismatch (Q2-H5), quote counter rule (Q2-M3), activity log (Q2-M6), PO partial /
   quote-changed badge (Q2-L1, Q2-L12), markup basis (Q2-L3), purchase CSV rounding (Q2-L8), createdBy rules (Q2-L9), draft key per user
   (Q2-L10), quote CSV columns (Q2-L13), print documents (Q4-13), toasts (Q4-17), theme-color (Q4-25). */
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
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'not equal') + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b)); }

/* ── stub browser ─────────────────────────────────────────────────── */
function makeEnv() {
  var reg = {}, timers = [], tmap = {}, tid = 0, store = {}, opened = [], csv = [], cleared = [];
  var metas = [];
  function makeEl(id) {
    var attrs = {}, listeners = {}, classes = {}, kids = {};
    var el = {
      id: id || '', value: '', checked: false, className: '', title: '', step: '',
      style: { cssText: '', setProperty: function () {}, removeProperty: function () {} },
      dataset: {}, children: [], childNodes: [], firstChild: null, parentNode: null, listeners: listeners, classes: classes,
      classList: { add: function (c) { classes[c] = 1; }, remove: function (c) { delete classes[c]; }, toggle: function () {}, contains: function (c) { return !!classes[c]; } },
      setAttribute: function (k, v) { attrs[k] = String(v); }, getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
      removeAttribute: function (k) { delete attrs[k]; },
      appendChild: function (c) { c.parentNode = el; el.children.push(c); return c; },
      removeChild: function (c) { var i = el.children.indexOf(c); if (i >= 0) el.children.splice(i, 1); return c; },
      insertBefore: function (c) { return c; },
      addEventListener: function (n, f) { (listeners[n] = listeners[n] || []).push(f); }, removeEventListener: function () {},
      querySelector: function (sel) { if (!kids[sel]) { kids[sel] = makeEl(null); kids[sel].parentNode = el; } return kids[sel]; },
      querySelectorAll: function () { return []; },
      closest: function () { return null; }, contains: function () { return false; }, matches: function () { return false; },
      focus: function () {}, blur: function () {}, select: function () {}, click: function () {}
    };
    var html = '', text = '';
    Object.defineProperty(el, 'textContent', { get: function () { return text; }, set: function (v) { text = v == null ? '' : String(v); el.children = []; }, enumerable: true });
    Object.defineProperty(el, 'innerHTML', { get: function () { return html; }, set: function (v) { html = v == null ? '' : String(v); }, enumerable: true });
    return el;
  }
  function reserve(ids) { ids.forEach(function (i) { if (!reg[i]) reg[i] = makeEl(i); }); }
  var doc = {
    readyState: 'loading', title: '',
    body: makeEl('body'), documentElement: makeEl('html'), head: makeEl('head'), activeElement: null,
    getElementById: function (i) { return reg[i] || null; },
    createElement: function (tag) { var e = makeEl(null); e.tagName = String(tag).toUpperCase(); return e; },
    createTextNode: function (s) { return { textContent: s }; },
    querySelector: function () { return null; },
    querySelectorAll: function (sel) { return /theme-color/.test(sel) ? metas : []; },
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
    setTimeout: function (fn, ms) { var e = { fn: fn, ms: ms, cleared: false }; timers.push(e); tmap[++tid] = e; return tid; },
    clearTimeout: function (id) { if (tmap[id]) tmap[id].cleared = true; },
    setInterval: function () { return 1; }, clearInterval: function () {},
    requestAnimationFrame: function (f) { var e = { fn: f, ms: 0, cleared: false }; timers.push(e); tmap[++tid] = e; return tid; },
    askConfirm: function (m, o, y, n) { if (typeof o === 'function') { n = y; y = o; } if (y) y(); }, askPrompt: function (m, d, o, v) { if (typeof o === 'function') v = o; if (v) v(''); },
    getComputedStyle: function () { return { display: 'block' }; },
    Image: function () { return {}; }, FileReader: function () { return {}; },
    URL: { createObjectURL: function () { return 'blob:x'; }, revokeObjectURL: function () {} },
    Blob: function () {}, HTMLElement: function () {}, MutationObserver: undefined,
    open: function () { return { closed: false, document: { write: function (h) { opened.push(String(h)); }, close: function () {} } }; }
  };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
  var ctx = vm.createContext(sandbox);
  ['safe.js', 'templates-safe.js', 'store-utils.js', 'validate.js', 'totals.js', 'sales-utils.js', 'search-match.js', 'app.js',
   'storage.js', 'masters.js', 'pricelist.js', 'customers.js', 'shell.js'].forEach(function (f) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f });
  });
  reserve(['mo', 'mo-h', 'mo-b', 'mo-f', 'mo-ok', 'cnt', 'user-menu', 'toast-container', 'breadcrumb', 'cmd-results', 'osearchResults', 'osearch-filters',
           'tbt', 'tbs', 'tbar-acts', 'tbar-wrap', 'app', 'auth-screen']);
  var E = {
    ctx: ctx, reg: reg, store: store, opened: opened, csv: csv, timers: timers, metas: metas, makeEl: makeEl,
    run: function (code) { return vm.runInContext(code, ctx); },
    flush: function () { var n = 0; while (timers.length && n++ < 80) { var f = timers.shift(); if (f.cleared) continue; try { f.fn(); } catch (e) { /* UI timers need a real DOM */ } } },
    field: function (id, value) { reserve([id]); reg[id].value = value; return reg[id]; }
  };
  /* record toasts (message, type), CSV rows, and neutralise navigation / persistence */
  E.run('var __realToast = toast, __toasts = [], __csv = []; toast = function (m, a, b) { __toasts.push({ m: String(m), t: typeof a === "string" ? a : (b || "success") }); };' +
        'downloadCSV = function (name, rows) { __csv.push({ name: name, rows: rows }); };' +
        'go = function (p) { PAGE = p; }; persistDB = function () { return true; };');
  return E;
}
function toasts(E) { return E.run('__toasts.map(function (x) { return x.m; })'); }
function lastToast(E) { var a = E.run("__toasts.slice()"); return a.length ? a[a.length - 1].m : null; }
function clearToasts(E) { E.run('__toasts.length = 0'); }

var USERS = '[{id:"ua",name:"Asha Admin",role:"admin",companyIds:["c1"]},{id:"um",name:"Mani Manager",role:"manager",companyIds:["c1"]},' +
            '{id:"uu",name:"Uma User",role:"user",companyIds:["c1"]},{id:"uv",name:"Vik User",role:"user",companyIds:["c1"]}]';
function fresh() {
  var E = makeEnv();
  E.run('COMPANIES=[{id:"c1",name:"Alpha Solar"}]; USERS=' + USERS + '; CURRENT_COMPANY_ID="c1"; CURRENT_USER=USERS[0];' +
        'CO.gstRate=18; CO.quotePrefx="Q"; CO.name="Alpha Solar";' +
        'DB.brands=[{id:"b1",n:"Brand One",on:true},{id:"b2",n:"Brand Two",on:true}];' +
        'DB.products=[{id:"p1",n:"MCB 16A",cat:"AC",unit:"nos",on:true},{id:"p2",n:"Cable 4mm",cat:"Wiring",unit:"m",on:true}];' +
        'DB.prices={b1_p1:100,b1_p2:10};' +
        'DB.boms=[{id:"t1",n:"DCDB 2 in 1 out",cat:"DCDB",items:[{pid:"p1",bid:"b1",qty:2},{pid:"p2",bid:"b1",qty:5}]}];' +
        'DB.quotes=[]; DB.invoices=[]; DB.purchases=[]; DB.customers=[]; DB.activity=[]; DB.counters={quote:0,invoice:{}};' +
        'BLD=_freshBld();');
  return E;
}
function asUser(E, id) { E.run('CURRENT_USER=USERS.find(function (u) { return u.id === "' + id + '"; }); BLD=_freshBld(); _bldMarkClean();'); clearToasts(E); }
/* a simple builder estimate with one BOM of two rows */
function giveBld(E) {
  E.run('BLD.boms=[{id:1,name:"BOM 1",tmplId:null,margin:null,qty:1,specs:"",items:[{id:11,pid:"p1",bid:"b1",qty:2,cr:null,rate:100,mr:null,note:""},{id:12,pid:"p2",bid:"b1",qty:5,cr:null,rate:10,mr:null,note:""}]}]; BLD.activeBom=0; PAGE="build";');
}
function savedQuote(E, extra) {
  E.run('DB.quotes.unshift(Object.assign({id:501,qno:"Q-0001",title:"T",customer:"Cust A",project:"Pr",date:"2026-10-01",status:"draft",gst:true,gstRate:18,margin:20,freight:0,other:0,discount:0,discType:"percent",' +
        'validity:"30 Days",terms:"x",delivery:"y",createdBy:"uu",savedAt:"2026-10-01T10:00:00.000Z",updatedAt:"2026-10-01T10:00:00.000Z",' +
        'boms:[{id:21,name:"BOM 1",qty:1,items:[{id:31,pid:"p1",bid:"b1",qty:2,cr:null,rate:100},{id:32,pid:"p2",bid:"b1",qty:5,cr:null,rate:10}]}]},' + JSON.stringify(extra || {}) + '));' +
        'DB.quotes[0].totals=calcQuoteTotals(DB.quotes[0]); DB.quotes[0].final=DB.quotes[0].totals.payable; DB.quotes[0].cost=DB.quotes[0].totals.cost; DB.quotes[0].sell=DB.quotes[0].totals.subtotal;');
}

/* ====================================================================== */
/* Q1-6 GST rate on clone and edit                                         */
/* ====================================================================== */
t('clone takes the CURRENT company GST rate; the original keeps its own', function () {
  var E = fresh(); savedQuote(E, { gstRate: 18 });
  E.run('CO.gstRate=12;');
  E.run('cloneQuote(501)');
  eq(E.run('BLD.gstRate'), 12); eq(E.run('DB.quotes[0].gstRate'), 18);
  eq(E.run('calcQuoteTotals(BLD).gstRate'), 12);
});
t('editing a saved draft keeps its frozen GST rate and says so; [Use 12%] switches to the company rate', function () {
  var E = fresh(); savedQuote(E, { gstRate: 18 });
  E.run('CO.gstRate=12;');
  E.run('editQ(501)');
  eq(E.run('BLD.gstRate'), 18);
  ok(E.run('gstNoteText()').indexOf('GST 18% (saved). Company rate is now 12%.') >= 0, E.run('gstNoteText()'));
  ok(E.run('gstNoteText()').indexOf('comes from Company Profile') < 0, 'old misleading wording');
  var note = E.field('s3-gst-note', '');
  E.run('_gstRateNote()');
  eq(note.children.length, 1, 'button added'); eq(note.children[0].textContent, 'Use 12%');
  ok((note.children[0].listeners.click || []).length === 1, 'button has a click handler');
  note.children[0].listeners.click[0]();
  eq(E.run('BLD.gstRate'), 12); eq(E.run('bldGstRate()'), 12);
  E.run('_gstRateNote()'); eq(note.children.length, 0, 'no button once the rates match');
  ok(E.run('gstNoteText()').indexOf('GST rate 12%') >= 0);
});
t('an old quote without a stored rate edits at 18 (it always used 18)', function () {
  var E = fresh(); savedQuote(E, {}); E.run('delete DB.quotes[0].gstRate; CO.gstRate=12; editQ(501)');
  eq(E.run('BLD.gstRate'), 18);
});

/* ====================================================================== */
/* Q1-8 rate / qty / discount / quick start                                */
/* ====================================================================== */
t('clearing the rate box resets the row to the Price Matrix price (not 0); a typed rate becomes an override', function () {
  var E = fresh(); giveBld(E);
  var box = E.field('brt11', '77');
  E.run('onRate(11, +"77")');
  eq(E.run('BLD.boms[0].items[0].cr'), 77);
  box.value = '';
  E.run('onRate(11, +"")');                                    // the template passes +value: an empty box arrives as 0
  eq(E.run('BLD.boms[0].items[0].cr'), null); eq(E.run('BLD.boms[0].items[0].rate'), 100); eq(E.run('effRate(BLD.boms[0].items[0])'), 100);
  eq(box.value, 100, 'the box shows the matrix price');
  box.value = '-5'; E.run('onRate(11, -5)');
  eq(E.run('BLD.boms[0].items[0].cr'), null, 'a negative rate is refused, the old rate stays'); eq(box.value, 100, 'and the box shows it again'); ok(/must be 0 or more/.test(lastToast(E)), lastToast(E));
});
t('clearing the rate where the matrix has no price says so', function () {
  var E = fresh(); giveBld(E); E.run('DB.prices={}');
  E.field('brt11', ''); clearToasts(E);
  E.run('onRate(11, 0)');
  eq(E.run('effRate(BLD.boms[0].items[0])'), 0);
  ok(/No Product Manager price/.test(lastToast(E)), lastToast(E));
});
t('qty 0 asks to remove the row (No keeps it), blank keeps the old value, above 1,000,000 is clamped with a toast and shown back', function () {
  var E = fresh(); giveBld(E);
  var qb = E.field('bqt11', '0');
  E.run('window.askConfirm = function (m, o, y, n) { if (typeof o === "function") n = y; if (n) n(); }');   // the user says No
  E.run('onQty(11, "0")');
  eq(E.run('BLD.boms[0].items.length'), 2); eq(qb.value, 2, 'the box goes back to the old quantity');
  E.run('onQty(11, "")'); eq(E.run('BLD.boms[0].items[0].qty'), 2); ok(/Enter a quantity/.test(lastToast(E)));
  clearToasts(E);
  E.run('onQty(11, "2000000")');
  eq(E.run('BLD.boms[0].items[0].qty'), 1000000); eq(qb.value, 1000000); ok(/Maximum quantity is 1,000,000/.test(lastToast(E)), lastToast(E));
  E.run('window.askConfirm = function (m, o, y) { if (typeof o === "function") y = o; if (y) y(); }');   // the user says Yes
  E.run('onQty(11, "0")');
  eq(E.run('BLD.boms[0].items.length'), 1, 'confirmed: the row is gone'); eq(E.run('BLD.boms[0].items[0].id'), 12);
  clearToasts(E); E.run('onQty(12, "-3")'); eq(E.run('BLD.boms[0].items.length'), 1, 'a negative quantity is refused, the row stays'); ok(/cannot be below 0/.test(lastToast(E)), lastToast(E));
  E.run('onQty(12, "0")'); eq(E.run('BLD.boms[0].items.length'), 0, 'zero removes the row (confirmed)');
});
t('item quantity keeps decimals for measured units and whole numbers otherwise', function () {
  var E = fresh(); giveBld(E);
  E.field('bqt11', ''); E.field('bqt12', '');
  E.run('onQty(11, "2.6")'); eq(E.run('BLD.boms[0].items[0].qty'), 3, 'nos: whole');
  E.run('onQty(12, "2.567")'); eq(E.run('BLD.boms[0].items[1].qty'), 2.57, 'm: 2 decimals');
});
t('BOM margin box: 250 is limited to 100 and shown back; box qty above 1,000,000 is limited', function () {
  var E = fresh(); giveBld(E);
  var box = E.makeEl('x'); box.tagName = 'INPUT'; box.value = '250';
  E.run('document.activeElement = null');
  E.ctx.document.activeElement = box;
  E.run('setBomMargin(0, "250")');
  eq(E.run('BLD.boms[0].margin'), 100); eq(box.value, 100); ok(/must be from 0 to 100%/.test(lastToast(E)));
  box.value = '5000000'; E.run('setBomQty(0, 5000000)');
  eq(E.run('BLD.boms[0].qty'), 1000000); eq(box.value, 1000000);
  E.run('setBomMargin(0, "")'); eq(E.run('BLD.boms[0].margin'), null, 'blank = the quote margin again');
});
t('switching the discount type converts the discount instead of resetting it', function () {
  var E = fresh(); giveBld(E);       // BOM subtotal at 20% markup: (2*120)+(5*12)=300
  E.run('BLD.margin=20; BLD.discType="percent"; BLD.discount=10;');
  eq(E.run('calcQuoteTotals(BLD).subtotal'), 300);
  var di = E.field('s3-discount', '10');
  E.run('setDiscType("amount")');
  eq(E.run('BLD.discType'), 'amount'); eq(E.run('BLD.discount'), 30); eq(di.value, 30);
  eq(E.run('calcQuoteTotals(BLD).discount'), 30, 'same money either way');
  E.run('setDiscType("percent")');
  eq(E.run('BLD.discType'), 'percent'); eq(E.run('BLD.discount'), 10);
  E.run('BLD.discount=0; setDiscType("amount")'); eq(E.run('BLD.discount'), 0);
});
t('one brand on a whole box warns how many rows are left unpriced', function () {
  var E = fresh();
  E.run('DB.prices={b1_p1:100,b1_p2:10,b2_p1:50}');      // brand two prices the MCB only; the cable stays unpriced
  E.run('BLD = _freshBld(); BLD.boms = [newBomEntry("BOM 1")]; loadTmpl("t1")');
  clearToasts(E);
  E.field('bb-b', 'b2'); E.run('batchBrand()');
  ok(/1 of 2 rows has no price for Brand Two/.test(lastToast(E)), lastToast(E));
});

/* ====================================================================== */
/* Q1-10 purchase received quantity                                        */
/* ====================================================================== */
function poSeed(E, extra) {
  E.run('DB.purchases=[Object.assign({id:701,qid:501,qno:"Q-0001",customer:"Cust A",title:"T",date:"2026-10-02",status:"pending",' +
        'items:[{id:1,pid:"p2",bid:"b1",qty:20,pRate:10,rcvd:0,n:"Cable 4mm"},{id:2,pid:"p1",bid:"b1",qty:20,pRate:100,rcvd:0,n:"MCB 16A"}]},' + JSON.stringify(extra || {}) + ')];');
}
t('received quantity: decimals for metres, whole numbers for nos, never above ordered; the input step follows the unit', function () {
  var E = fresh(); poSeed(E);
  E.run('setPurRcvd(701, 0, "14.5")'); eq(E.run('DB.purchases[0].items[0].rcvd'), 14.5, 'metres keep 14.5');
  clearToasts(E); E.run('setPurRcvd(701, 1, "14.5")'); eq(E.run('DB.purchases[0].items[1].rcvd'), 0, 'nos are whole: 14.5 is refused, not rounded'); ok(/not a whole number.*Nothing was recorded/.test(lastToast(E)), lastToast(E));
  E.run('setPurRcvd(701, 1, "15")'); eq(E.run('DB.purchases[0].items[1].rcvd'), 15, 'a whole number is saved');
  clearToasts(E);
  E.run('setPurRcvd(701, 0, "99")'); eq(E.run('DB.purchases[0].items[0].rcvd'), 14.5, 'refused, nothing changes'); ok(/more than the 20 ordered.*Nothing was recorded/.test(lastToast(E)), lastToast(E));
  E.run('setPurRcvd(701, 0, "-2")'); eq(E.run('DB.purchases[0].items[0].rcvd'), 14.5, 'negative refused, nothing changes');
  E.run('setPurRcvd(701, 0, "0")'); eq(E.run('DB.purchases[0].items[0].rcvd'), 0);
  /* step attributes are set after the page is drawn (no template edit) */
  var a = E.makeEl('r0'); a.dataset = { id: '701', ii: '0' }; var b = E.makeEl('r1'); b.dataset = { id: '701', ii: '1' };
  E.ctx.document.querySelectorAll = function (sel) { return sel === 'input[data-ii]' ? [a, b] : []; };
  E.run('_afterRender("purchase")');
  eq(a.step, '0.01'); eq(b.step, '1');
});

/* ====================================================================== */
/* Q1-11 wizard inputs schedule an autosave                                */
/* ====================================================================== */
t('customer, project, site, quote no., date, title, terms, delivery and validity inputs schedule the autosave; other inputs and pages do not', function () {
  var E = fresh(); giveBld(E);
  ['b-qno', 'b-dt', 'b-ttl', 'b-cust', 'b-proj', 's3-cust', 's3-proj', 's3-site', 's3-terms', 's3-del', 's3-val'].forEach(function (id) {
    E.run('_autoSaveDirty = false;');
    eq(E.run('_wizInputHook({id:' + JSON.stringify(id) + '})'), true, id);
    eq(E.run('_autoSaveDirty'), true, id + ' marks the autosave pending');
  });
  E.run('_autoSaveDirty = false;');
  eq(E.run('_wizInputHook({id:"q-search"})'), false); eq(E.run('_wizInputHook(null)'), false); eq(E.run('_autoSaveDirty'), false);
  E.run('PAGE="quotes"'); eq(E.run('_wizInputHook({id:"b-cust"})'), false, 'not on the wizard page');
  E.run('PAGE="build"; _autoSaveDirty = false; custTyped({value:"New Customer"})'); eq(E.run('_autoSaveDirty'), true, 'the customer picker');
});
t('the autosave really writes the typed fields into the draft slot', function () {
  var E = fresh(); giveBld(E);
  E.run('BLD.customer="Typed Name"; BLD.terms="100% advance";');
  eq(E.run('autoSaveNow()'), true);
  var d = JSON.parse(E.store['ms_cc1_draft_uua']);
  eq(d.bld.customer, 'Typed Name'); eq(d.bld.terms, '100% advance');
});

/* ====================================================================== */
/* Q2-L10 draft key includes the user                                      */
/* ====================================================================== */
t('the draft slot is per user: the next person after a logout does not see the previous estimate', function () {
  var E = fresh(); giveBld(E);
  E.run('BLD.customer="Admin work"; BLD.title="Admin estimate"');
  eq(E.run('autoSaveNow()'), true);
  eq(E.run('_ckey("draft")'), 'ms_cc1_draft_uua');
  asUser(E, 'uu'); eq(E.run('_ckey("draft")'), 'ms_cc1_draft_uuu');
  E.run('_draftChecked=false; checkDraftRestore();');
  eq(E.run('document.getElementById("mo-h") && document.getElementById("mo-h").textContent'), '', 'no "Unsaved draft found" dialog for another user');
  E.run('CURRENT_USER=USERS[0]; BLD=_freshBld(); _bldMarkClean(); _draftChecked=false; checkDraftRestore();');
  ok(E.run('document.getElementById("mo-b").innerHTML').indexOf('Admin work') >= 0, 'the admin gets the draft back');
  eq(E.run('_ckey("quotes")'), 'ms_cc1_quotes', 'other keys are unchanged');
});

/* ====================================================================== */
/* Q1-12 / Q4-13 printing                                                  */
/* ====================================================================== */
function bigQuoteView(E) {
  E.run('BLD.boms=[0,1,2].map(function (i) { return {id:60+i,name:"BOM "+(i+1),qty:1,margin:null,specs:"",items:[{id:70+i,pid:"p1",bid:"b1",qty:1+i,cr:null,rate:100,mr:null,note:""}]}; }); BLD.freight=100; BLD.gst=true; BLD.customer="Cust A";');
}
t('partial print is labelled "Partial quotation: BOM 1 and 3 of 3"; the full print has no label', function () {
  var E = fresh(); bigQuoteView(E);
  E.run('printQuote([0,2], false, quoteView(BLD))');
  var h = E.opened[0];
  ok(h.indexOf('Partial quotation: BOM 1 and 3 of 3') >= 0, 'label missing');
  E.run('printQuote(null, false, quoteView(BLD))');
  ok(E.opened[1].indexOf('Partial quotation') < 0, 'full print is not partial');
  E.run('printQuote([0,1,2], false, quoteView(BLD))');
  ok(E.opened[2].indexOf('Partial quotation') < 0, 'all BOMs selected is the full quotation');
});
t('quote and PO prints: rows, totals and terms never split, header repeats, A4 page, one font stack', function () {
  var E = fresh(); bigQuoteView(E); savedQuote(E, { status: 'won' });
  E.run('printQuote(null, true, quoteView(BLD))');
  poSeed(E); E.run('printPO(701)');
  eq(E.opened.length, 2);
  var font = E.run('PRINT_FONT');
  E.opened.forEach(function (h, i) {
    var what = ['quote', 'product order'][i];
    ok(h.indexOf('break-inside:avoid') >= 0, what + ': break-inside:avoid');
    ok(h.indexOf('thead{display:table-header-group}') >= 0, what + ': repeated header');
    ok(/@page\{size:A4;margin:\d+mm\}/.test(h), what + ': @page A4');
    ok(h.indexOf('font-family:' + font) >= 0, what + ': shared font stack');
    ok(/tr[^{}]*\{break-inside:avoid/.test(h) || /^[^]*tr,\.terms/.test(h), what + ': rows');
    ok(h.indexOf('.terms') >= 0 || what === 'product order', what + ': terms rule');
    ok(h.indexOf('<thead>') >= 0, what + ': has a thead');
  });
  ok(/text-align:right/.test(E.opened[0]), 'Amount column is right aligned');
  ok(/class="[^"]*\btot\b/.test(E.opened[0]) && /class="[^"]*\bnet\b/.test(E.opened[0]), 'totals rows are marked');
});
t('quote print carries no cost or margin words', function () {
  var E = fresh(); bigQuoteView(E); savedQuote(E, { status: 'won' });
  E.run('printQuote(null, true, quoteView(BLD))');
  E.opened.forEach(function (h) {
    var text = h.replace(/<style[^]*?<\/style>/g, '').replace(/<script[^]*?<\/script>/g, '').replace(/<[^>]*>/g, ' ');   // visible text only
    ok(!/\bcost\b|markup|margin|profit/i.test(text), 'cost words in print: ' + (/\bcost\b|markup|margin|profit/i.exec(text) || [])[0]);
  });
});
t('the fallback logo is the company initials mark, never the sun emoji; with a logo there is no mark', function () {
  var E = fresh(); bigQuoteView(E);
  E.run('CO.name="Alpha Solar"; CO.logoData=""');
  E.run('printQuote(null,false,quoteView(BLD))'); var h = E.opened[0];
  ok(/class="co-mark">AS</.test(h), 'initials mark: ' + h.slice(0, 200)); ok(h.indexOf('☀') < 0, 'sun emoji');
  E.run('_logoImg = function () { return "<img src=x alt=L>"; }');
  E.run('printQuote(null,false,quoteView(BLD))'); var h2 = E.opened[1];
  ok(h2.indexOf('class="co-mark"') < 0 && h2.indexOf('<img') >= 0, 'logo shown, no mark');
});

/* ====================================================================== */
/* Q2-H2 / L7 command palette and global search                            */
/* ====================================================================== */
function paletteLabels(E) { return E.run('(function () { renderCmdResults(""); return _cmdItems.map(function (a) { return a.label; }); })()'); }
function paletteAll(E, q) { return E.run('(function () { renderCmdResults(' + JSON.stringify(q) + '); return _cmdItems.map(function (a) { return a.label; }); })()'); }
t('palette: entries carry page / perm and are filtered by role; "Change Theme" is gone', function () {
  var E = fresh();
  ok(E.run('CMD_ACTIONS.every(function (a) { return typeof a.run === "function" && a.fn === undefined; })'), 'entries use run');
  ok(E.run('CMD_ACTIONS.filter(function (a) { return /Theme/i.test(a.label); }).length') === 0, 'Change Theme removed');
  eq(E.run('CMD_ACTIONS.filter(function (a) { return a.label === "Export prices (CSV)"; })[0].perm'), 'view_cost');
  eq(E.run('CMD_ACTIONS.filter(function (a) { return a.label === "Product Orders"; })[0].page'), 'purchase');
  asUser(E, 'uu');
  E.run('PAGE = "build"');                          // Save, Print and Cost breakdown are offered only while a quote is open
  var all = paletteAll(E, '');
  ['Product Orders', 'Price List', 'Masters', 'Company Profile', 'Export prices (CSV)', 'Cost breakdown'].forEach(function (l) {
    ok(paletteAll(E, l.split(' ')[0].toLowerCase()).indexOf(l) < 0, 'role user is offered ' + l);
  });
  ok(all.indexOf('Dashboard') >= 0 && all.indexOf('New Quote') >= 0, 'user keeps the quote entries: ' + all);
  asUser(E, 'um');
  ok(paletteAll(E, 'invoices').indexOf('Invoices') < 0, 'no Invoices entry any more');
  ok(paletteAll(E, 'price').indexOf('Export prices (CSV)') >= 0 && paletteAll(E, 'cost').indexOf('Cost breakdown') >= 0, 'manager has price + cost');
  E.run('PAGE = "dash"');
  ok(paletteAll(E, 'cost').indexOf('Cost breakdown') < 0 && paletteAll(E, 'save').indexOf('Save quote') < 0 && paletteAll(E, 'print').indexOf('Print / PDF') < 0, 'Save, Print and Cost breakdown are not offered when no quote is open');
  E.run('PAGE = "build"');
  ok(paletteAll(E, 'save').indexOf('Save quote') >= 0 && paletteAll(E, 'print').indexOf('Print / PDF') >= 0, 'they are offered while a quote is open');
  ok(paletteAll(E, 'profile').indexOf('Company Profile') < 0, 'manager cannot edit the profile');
  asUser(E, 'ua');
  ok(paletteAll(E, 'profile').indexOf('Company Profile') >= 0, 'admin');
});
t('palette: Enter runs the first result with nothing highlighted; a missing customer is not the text "undefined"; no crash on empty results', function () {
  var E = fresh(); savedQuote(E, { customer: undefined });
  E.run('delete DB.quotes[0].customer;');
  eq(paletteAll(E, 'undefined').filter(function (l) { return /Q-0001/.test(l); }).length, 0, 'matches "undefined"');
  ok(paletteAll(E, 'q-0001').some(function (l) { return /Q-0001/.test(l); }), 'quote found by number');
  E.run('renderCmdResults("dash"); __ran = 0; _cmdItems[0].run = function () { __ran++; }; _cmdOpen = true; _cmdIdx = -1;');
  E.run('cmdPalKey({key:"Enter", preventDefault:function(){}})');
  E.flush();
  eq(E.run('__ran'), 1, 'first result ran');
  E.run('renderCmdResults("zzzzzz"); _cmdOpen = true; _cmdIdx = -1;');
  E.run('cmdPalKey({key:"Enter", preventDefault:function(){}})');          // nothing found: no error
  eq(E.run('_cmdItems.length'), 0);
});
function chips(E) { E.run('_gsQ="a"; gSearchRender()'); return E.reg['osearch-filters'].innerHTML; }
t('global search: chips and results by role (Prices only for view_cost + edit_masters, Products / Brands by page)', function () {
  var E = fresh(); savedQuote(E, {});
  asUser(E, 'uu');
  var c = chips(E);
  ok(c.indexOf('Prices') < 0 && c.indexOf('Invoices') < 0 && c.indexOf('Products') < 0 && c.indexOf('Brands') < 0, 'user chips: ' + c.replace(/<[^>]+>/g, ' '));
  ok(c.indexOf('Quotes') >= 0 && c.indexOf('Customers') >= 0, 'user keeps quotes and customers');
  eq(E.run('gSearch("mcb", "price").length'), 0, 'user gets no price results even when the filter is forced');
  eq(E.run('gSearch("", "invoices").length'), 0, 'no invoices filter exists any more');
  eq(E.run('gSearch("", "all").filter(function (r) { return r.type === "invoice" || r.type === "price"; }).length'), 0);
  asUser(E, 'um');
  c = chips(E); ok(c.indexOf('Prices') >= 0 && c.indexOf('Invoices') < 0 && c.indexOf('Products') >= 0, 'manager chips');
  ok(E.run('gSearch("mcb", "price").length') >= 1, 'manager finds prices');
  E.run('_gsFilter="price"'); asUser(E, 'uu'); E.run('_gsQ="a"; gSearchRender()'); eq(E.run('_gsFilter'), 'all', 'a hidden chip cannot stay selected');
});
t('global search: status: matches quotes only (there are no invoices); customers are counted through customerId', function () {
  var E = fresh(); savedQuote(E, { status: 'won' });
  E.run('DB.customers=[{id:"c9",name:"Cust A"},{id:"c8",name:"Other"}]; DB.quotes[0].customerId="c9"; DB.quotes[0].customer="Renamed on quote";');
  var types = function (q) { return E.run('gSearch(' + JSON.stringify(q) + ', "all").map(function (r) { return r.type; })'); };
  var won = types('status:won'); ok(won.length >= 1 && won.every(function (x) { return x === 'quote'; }), 'status:won returned ' + won);
  eq(E.run('gSearch("status:overdue", "all").length'), 0, 'no invoices to be overdue');
  eq(types('status:paid'), [], 'no invoices to be paid');
  eq(types('status:zzz'), []);
  var cust = E.run('gSearch("cust a", "customers")'); eq(cust.length, 1);
  ok(/1 quote/.test(cust[0].sub), 'count through customerId: ' + cust[0].sub);
  eq(E.run('gSearch("status:won cust", "customers").length'), 0, 'a customer has no status');
});

/* R3-W Q2: saving with no customer asks first (Save anyway / Add customer) */
t('Q2: a quote without a customer asks before it is saved; Add customer keeps it unsaved; Save anyway saves it once', function () {
  var E = fresh(); giveBld(E);
  E.run('BLD.customer=""; var __msg="", __no=null, __yes=null; window.askConfirm=function(m,o,y,n){__msg=m;__yes=y;__no=n;};');
  E.run('saveQuote()');
  ok(/no customer/i.test(E.run('__msg')), 'the question is asked');
  eq(E.run('DB.quotes.length'), 0, 'nothing is saved while the question is open');
  E.run('__no()');
  eq(E.run('DB.quotes.length'), 0, 'Add customer does not save');
  eq(E.run('BLD.step'), 1, 'goes to the builder step that has the Customer box');
  E.run('saveQuote(); __yes();');
  eq(E.run('DB.quotes.length'), 1, 'Save anyway saves');
  E.run('__msg=""; BLD.title="again"; saveQuote();');
  eq(E.run('__msg'), '', 'the question is not asked again for the same estimate');
});

/* ====================================================================== */
/* Q2-M3 quote counter                                                     */
/* ====================================================================== */
function build(E, qno) {
  giveBld(E);
  if (qno !== undefined) E.run('BLD.qno=' + JSON.stringify(qno) + ';');
  E.run('saveQuote()');
}
t('a hand-typed number never raises the counter; the next auto number is still the next free one', function () {
  var E = fresh();
  eq(E.run('BLD.qno'), 'Q-0001'); eq(E.run('BLD._autoQno'), 'Q-0001');
  build(E, 'Q-9999');
  eq(E.run('DB.quotes[0].qno'), 'Q-9999'); eq(E.run('DB.quotes[0].qnoManual'), true);
  eq(E.run('SalesUtils.getQuoteCounter(DB.counters, "Q")'), 0, 'counter untouched');
  E.run('BLD=_freshBld()'); eq(E.run('BLD.qno'), 'Q-0001', 'the suggestion does not jump to Q-10000');
  build(E);                                     // keep the suggested number
  eq(E.run('DB.quotes[0].qno'), 'Q-0001'); eq(E.run('DB.quotes[0].qnoManual'), undefined);
  eq(E.run('SalesUtils.getQuoteCounter(DB.counters, "Q")'), 1);
  E.run('BLD=_freshBld()'); eq(E.run('BLD.qno'), 'Q-0002');
});
t('a hand-typed number equal to the NEXT auto number is skipped by the generator (no clash)', function () {
  var E = fresh(); build(E);                                      // Q-0001 auto
  E.run('BLD=_freshBld()'); eq(E.run('BLD.qno'), 'Q-0002');
  build(E, 'Q-0003');                                             // typed ahead by hand
  E.run('BLD=_freshBld()'); eq(E.run('BLD.qno'), 'Q-0002', 'Q-0002 is still free');
  build(E);                                                       // auto Q-0002
  E.run('BLD=_freshBld()'); eq(E.run('BLD.qno'), 'Q-0004', 'Q-0003 is taken by the hand-typed quote');
});
t('editing a saved quote and changing its number to a typed one marks it manual; keeping it does not change anything', function () {
  var E = fresh(); build(E);                                      // Q-0001 auto
  E.run('editQ(DB.quotes[0].id); BLD.qno="Q-0500";'); E.run('saveQuote()');
  eq(E.run('DB.quotes[0].qnoManual'), true); eq(E.run('SalesUtils.getQuoteCounter(DB.counters, "Q")'), 1);
  E.run('editQ(DB.quotes[0].id);'); E.run('saveQuote()');
  eq(E.run('DB.quotes[0].qnoManual'), true, 'unchanged number keeps its flag'); eq(E.run('DB.quotes.length'), 1);
});
t('deleting a draft keeps an AUTO number used, a typed one does not touch the counter', function () {
  var E = fresh(); build(E);
  E.run('hardDeleteDraft(DB.quotes[0].id)'); eq(E.run('DB.quotes.length'), 0);
  E.run('BLD=_freshBld()'); eq(E.run('BLD.qno'), 'Q-0002', 'Q-0001 is not reused');
  build(E, 'Q-7777'); E.run('hardDeleteDraft(DB.quotes[0].id)');
  eq(E.run('SalesUtils.getQuoteCounter(DB.counters, "Q")'), 1);
});

/* ====================================================================== */
/* Q2-M6 activity log                                                      */
/* ====================================================================== */
t('log entries carry an ISO time and the user name; the log keeps 1000; the dialog shows the year', function () {
  var E = fresh();
  E.run('log("Quote saved: Q-0001")');
  var e = E.run('DB.activity[0]');
  eq(e.by, 'Asha Admin'); ok(/^\d{4}-\d{2}-\d{2}T/.test(e.at), e.at); ok(/\d{4}/.test(e.ts), 'year in the text: ' + e.ts);
  for (var i = 0; i < 1100; i++) E.run('log("entry ' + i + '")');
  eq(E.run('DB.activity.length'), 1000); eq(E.run('DB.activity[0].msg'), 'entry 1099');
  var h = E.run('rActivityLog()');
  ok(h.indexOf('Asha Admin') >= 0 && /20\d\d/.test(h), 'dialog line: user and year');
  E.run('DB.activity=[{msg:"old entry",ts:"14 Oct, 10:00"}]');
  ok(E.run('rActivityLog()').indexOf('14 Oct, 10:00') >= 0, 'older entries keep their text');
});
t('Clear is admin-only (function and button) and leaves one entry about the clearing', function () {
  var E = fresh();
  E.run('log("a"); log("b");');
  asUser(E, 'uu'); E.run('clearActivityLog()');
  eq(E.run('DB.activity.length'), 2); ok(/administrator/.test(lastToast(E)), lastToast(E));
  asUser(E, 'um'); E.run('clearActivityLog()'); eq(E.run('DB.activity.length'), 2, 'manager cannot clear');
  E.run('showActivityLog()'); E.flush(); E.run('openMo = openMo');   // footer is written by a timer
  ok(E.reg['mo-f'].innerHTML.indexOf('clearActivityLog') < 0, 'no Clear button for a manager');
  asUser(E, 'ua'); E.run('showActivityLog()'); E.flush();
  ok(E.reg['mo-f'].innerHTML.indexOf('clearActivityLog') >= 0, 'admin has Clear');
  E.run('clearActivityLog()');
  eq(E.run('DB.activity.length'), 1); ok(/cleared \(2 entries\)/.test(E.run('DB.activity[0].msg')), E.run('DB.activity[0].msg'));
});

/* ====================================================================== */
/* Q2-L1 / L12 product orders                                              */
/* ====================================================================== */
t('a part-received PO shows Partial with items received, not Pending 0%; filter "partial" finds it', function () {
  var E = fresh(); poSeed(E);
  E.run('DB.purchases[0].items[0].rcvd = 10;');             // 10 of 40 units
  var h = E.run('rPurchase()');
  ok(/Partial \(0 of \d+\)/.test(h), 'Partial text missing');
  ok(h.indexOf('Pending') < 0 || h.indexOf('badge-secondary">Pending') < 0, 'still shows Pending');
  eq(E.run('_purStatus(DB.purchases[0])'), 'partial');
  E.run('DB.purchases[0].items.forEach(function (i) { i.rcvd = i.qty; });'); ok(/Complete/.test(E.run('rPurchase()')));
  E.run('DB.purchases[0].items.forEach(function (i) { i.rcvd = 0; });'); ok(/Pending/.test(E.run('rPurchase()')));
});
t('saving a quote with different items flags its PO "Quote changed"; saving only the title does not; a void PO is not flagged', function () {
  var E = fresh(); build(E);
  var qid = E.run('DB.quotes[0].id');
  E.run('DB.purchases=[{id:701,qid:' + qid + ',qno:"Q-0001",customer:"c",items:[{id:1,pid:"p1",bid:"b1",qty:2,pRate:100,rcvd:0}]},' +
        '{id:702,qid:' + qid + ',qno:"Q-0001",customer:"c",void:true,items:[]}];');
  E.run('editQ(' + JSON.stringify(qid) + '); BLD.title="Renamed"; saveQuote();');
  eq(E.run('DB.purchases[0].quoteChanged'), undefined, 'a title change is not a content change');
  E.run('editQ(DB.quotes[0].id); BLD.boms[0].items[0].qty=7; saveQuote();');
  eq(E.run('DB.purchases[0].quoteChanged'), true); eq(E.run('DB.purchases[1].quoteChanged'), undefined);
  ok(E.run('poBadges(DB.purchases[0])').indexOf('Quote changed') >= 0);
  eq(E.run('poBadges(DB.purchases[1])'), ''); eq(E.run('poBadges({})'), ''); eq(E.run('poBadges(null)'), '');
  ok(E.run('rPurchase()').indexOf('Quote changed') >= 0, 'the badge is drawn on the Purchase page');
});

/* ====================================================================== */
/* Q2-L3 markup basis / L8 / L13 CSV                                       */
/* ====================================================================== */
t('average margin uses (subtotal - discount - cost) / cost: freight, other charges and GST are left out', function () {
  var E = fresh();
  var b = E.run('quoteMarkupBasis({totals:{cost:800,subtotal:1100,discount:100,freight:50,other:30,taxable:1080,gst:194,payable:1274}})'); eq(b, { cost: 800, sell: 1000 }, 'taxable (with freight / other) is not used');
  eq(E.run('quoteMarkupBasis({totals:{cost:800,subtotal:1100,discount:100}})'), { cost: 800, sell: 1000 });
  eq(E.run('quoteMarkupBasis({cost:800,sell:1180,freight:50,other:30,discAmt:100})'), { cost: 800, sell: 1000 }, 'old record: sell holds freight and other');
  eq(E.run('quoteMarkupBasis({cost:800,sell:1100,discAmt:100})'), { cost: 800, sell: 1000 });
  E.run('DB.quotes=[{id:1,status:"sent",totals:{cost:800,subtotal:1100,discount:100,taxable:1000,payable:1000}}]');
  eq(E.run('Math.round(SalesUtils.dashStats(DB.quotes, SalesUtils.quotePayable, quoteMarkupBasis).avgMarkup)'), 25);
});
t('purchase CSV total adds each rounded line', function () {
  var E = fresh();
  E.run('DB.purchases=[{id:1,qno:"Q-1",customer:"c",date:"2026-10-01",items:[{qty:1,pRate:0.335},{qty:1,pRate:0.335},{qty:1,pRate:0.335}]}]');
  E.run('exportPurchaseCSV()');
  eq(E.run('__csv[0].rows[1][4]'), 1.02);
  asUser(E, 'uu'); E.run('__csv.length=0; exportPurchaseCSV()'); eq(E.run('__csv.length'), 0, 'role user exports nothing');
});
t('quote CSV: subtotal, freight, other, discount, taxable, GST, round-off and payable are separate columns; a role user gets no cost / margin', function () {
  var E = fresh(); giveBld(E);
  E.run('BLD.freight=50; BLD.other=20; BLD.discount=10; BLD.discType="percent"; BLD.gst=true; saveQuote();');
  E.run('exportQuotesCSV()');
  var head = E.run('__csv[0].rows[0]'), row = E.run('__csv[0].rows[1]');
  eq(head, ['Quote No', 'Customer', 'Project', 'Site', 'Date', 'Status', 'Cost', 'Subtotal', 'Freight', 'Other', 'Discount %', 'Discount', 'Taxable', 'GST %', 'GST', 'Round-off', 'Payable', 'Margin%', 'Saved At', 'BOMs', 'Void reason']);
  var T = E.run('DB.quotes[0].totals');
  var at = function (n) { return row[head.indexOf(n)]; };
  eq(at('Subtotal'), T.subtotal); eq(at('Freight'), 50); eq(at('Other'), 20); eq(at('Discount'), T.discount); eq(at('Taxable'), T.taxable);
  eq(at('GST'), T.gst); eq(at('GST %'), 18); eq(at('Round-off'), T.roundOff); eq(at('Payable'), T.payable);
  eq(Math.round((at('Taxable') + at('GST') + at('Round-off')) * 100) / 100, at('Payable'), 'the columns add up');
  asUser(E, 'uu'); E.run('__csv.length=0; exportQuotesCSV()');
  var h2 = E.run('__csv[0].rows[0]');
  ok(h2.indexOf('Cost') < 0 && h2.indexOf('Margin%') < 0, 'role user header: ' + h2);
  eq(E.run('__csv[0].rows[1].length'), h2.length);
});

/* ====================================================================== */
/* Q2-L9 createdBy                                                         */
/* ====================================================================== */
t('quotes get createdBy; role user edits and deletes only its own drafts; old quotes without an owner are for admin / manager', function () {
  var E = fresh(); asUser(E, 'uu'); build(E);
  eq(E.run('DB.quotes[0].createdBy'), 'uu');
  var id = E.run('DB.quotes[0].id');
  E.run('editQ(' + id + ')'); eq(E.run('BLD._origId'), id, 'owner edits own draft');
  asUser(E, 'uv'); E.run('editQ(' + id + ')');
  ok(E.run('BLD._origId') === undefined, 'another user must not open it'); ok(/only the draft quotes you created/.test(lastToast(E)), lastToast(E));
  /* direct save from a stale builder is refused as well */
  E.run('BLD._origId=' + id + '; giveTitle = 1; BLD.title="Hijack";'); giveBld(E); E.run('BLD._origId=' + id + ';'); E.run('saveQuote()');
  ok(E.run('DB.quotes[0].title') !== 'Hijack', 'a stale builder cannot overwrite the quote');
  E.run('hardDeleteDraft(' + id + ')'); eq(E.run('DB.quotes.length'), 1, 'not their draft');
  asUser(E, 'uu'); E.run('hardDeleteDraft(' + id + ')'); eq(E.run('DB.quotes.length'), 0, 'own draft deleted');
  /* old quote without owner */
  savedQuote(E, { createdBy: undefined }); E.run('delete DB.quotes[0].createdBy;');
  E.run('editQ(501)'); ok(E.run('BLD._origId') === undefined, 'user cannot open an ownerless quote');
  asUser(E, 'um'); E.run('editQ(501)'); eq(E.run('BLD._origId'), 501);
  /* a sent quote of the user is no longer theirs to edit */
  savedQuote(E, { id: 502, qno: 'Q-0002', status: 'sent', createdBy: 'uu' });
  asUser(E, 'uu'); E.run('editQ(502)'); ok(E.run('BLD._origId') === undefined);
});
t('the delete button is offered to a role user only on its own drafts', function () {
  var E = fresh(); savedQuote(E, { createdBy: 'uu' }); savedQuote(E, { id: 502, qno: 'Q-0002', createdBy: 'uv' });
  asUser(E, 'uu');
  var h = E.run('rQuotes()');
  var rowOf = function (id) { var m = new RegExp('<tr class="hov[^"]*" data-qid="' + id + '"[^]*?</tr>').exec(h); return m ? m[0] : ''; };
  ok(rowOf(501).indexOf('hardDeleteDraft') >= 0, 'own draft has the delete button');
  ok(rowOf(502).indexOf('hardDeleteDraft') < 0, 'someone else\'s draft has none');
});

/* ====================================================================== */
/* Q4-17 toasts, Q4-25 theme-color                                         */
/* ====================================================================== */
function toastEl(E) { var box = E.reg['toast-container']; return box.children[box.children.length - 1]; }
t('toast timing: errors 8 s, success 3.2 s; hover / focus pauses, leaving resumes; the close button closes', function () {
  var E = fresh();
  E.timers.length = 0;
  E.run('__realToast("Saved", "success")');
  var s1 = E.timers.filter(function (x) { return x.ms === 3200; }); eq(s1.length, 1, 'success: 3.2 s');
  E.timers.length = 0;
  E.run('__realToast("Save failed", 3000, "error")');
  eq(E.timers.filter(function (x) { return x.ms === 8000; }).length, 1, 'error: 8 s even when 3 s was asked');
  eq(toastEl(E).getAttribute('role'), 'alert');
  var el = toastEl(E), timer = E.timers.filter(function (x) { return x.ms === 8000; })[0];
  E.timers.length = 0;
  el.listeners.mouseenter[0]();
  eq(timer.cleared, true, 'hover cancels the close timer'); ok(el.classes.paused, 'bar paused');
  el.listeners.mouseleave[0]();
  var resumed = E.timers.filter(function (x) { return x.ms >= 1500 && x.ms <= 8000; });
  eq(resumed.length, 1, 'leaving starts a new timer'); ok(!el.classes.paused);
  el.listeners.focusin[0](); eq(resumed[0].cleared, true, 'focus pauses as well');
  /* closable: click anywhere on the toast (or the x) closes it */
  el.listeners.click[0]({ target: { closest: function () { return null; } } });
  ok(el.classes.out, 'closed by click');
  E.run('__realToast("Warn", "warning")'); eq(toastEl(E).getAttribute('role'), 'status');
  ok(E.timers.some(function (x) { return x.ms === 3200; }), 'warning: 3.2 s');
  var close = toastEl(E).querySelector('.o_notification_content'); ok(close, 'message node');
});
/* ====================================================================== */
/* audit 2026-12-03 behaviour findings                                     */
/* ====================================================================== */
function srvUser(E) {   // server mode, role without cost, the server's preview has arrived
  asUser(E, 'uu'); giveBld(E);
  E.run('BLD.boms[0].items[1].rate=0; var __T={lines:[{items:[{unitSell:120},{unitSell:12}]}]}; var SrvSales={on:function(){return true;},previewTotals:function(){return __T;},schedulePreview:function(){},sellRate:function(){}};');
}
t('E2: a role without cost is not told a line is unpriced when the server figure prices it', function () {
  var E = fresh(); srvUser(E);
  eq(E.run('zeroRateItems(BLD.boms)'), []);
  eq(E.run('_ratesHidden()'), true);
  E.run('__T.lines[0].items[1].unitSell=0'); eq(E.run('zeroRateItems(BLD.boms).length'), 1, 'a real zero is still reported');
});
t('E16: Batch Brand leaves a priced row as it was when the new brand has no price', function () {
  var E = fresh(); giveBld(E); E.run('DB.prices={b1_p1:100,b1_p2:10,b2_p1:50}');
  E.field('bb-b', 'b2'); clearToasts(E); E.run('batchBrand()');
  eq(E.run('BLD.boms[0].items.map(function(i){return [i.bid,i.rate];})'), [['b2', 50], ['b1', 10]]);
  ok(/1 of 2 rows has no price for Brand Two and was left as it was/.test(lastToast(E)), lastToast(E));
});
t('E7: a GST rate above 100 is shown as the 100 that is kept, with a message', function () {
  var E = fresh(); var box = E.field('co-gst-rate', '150'); clearToasts(E);
  E.run('PAGE="x"; syncCOFromForm()');
  eq(E.run('CO.gstRate'), 100); eq(String(box.value), '100'); ok(/cannot be above 100; kept 100/.test(lastToast(E)), lastToast(E));
});
t('E8: leaving Company Profile with unsaved edits says so', function () {
  var E = fresh(); clearToasts(E);
  eq(E.run('_warnUnsavedProfile()'), false);
  E.run('PAGE="profile"; coField({dataset:{k:"name"},value:"Typo Co"})');
  eq(E.run('_warnUnsavedProfile()'), true); ok(/not saved yet/.test(lastToast(E)), lastToast(E));
});
t('E9: Save changes with a chosen but not attached document asks first', function () {
  var E = fresh(); E.run('var __asked=""; window.askConfirm=function(m){__asked=m;}; _cw={id:"x",name:"A"};');
  E.field('doc-file', '').files = [{ name: 'licence.pdf' }];
  E.run('saveCustomerForm()');
  ok(/licence\.pdf.*not attached/.test(E.run('__asked')), E.run('__asked'));
});
t('E13: print does not use the default title as project / site', function () {
  var E = fresh(); savedQuote(E, { title: 'New Estimate', project: '' });
  E.run('_printSelectorOpen = function () {}; _openPrintWindow = function (t, c, b) { __body = b; return true; }; var __body="";');
  E.run('printQuote([0], false, quoteView(DB.quotes[0]))');
  ok(E.run('__body').indexOf('New Estimate') < 0, 'default title printed');
});
t('E15: clearing a price cell says what was removed', function () {
  var E = fresh(); clearToasts(E);
  var el = E.makeEl('c'); el.dataset = { b: 'b1', p: 'p1' }; el.value = ''; E.ctx.__el = el;
  E.run('var askConfirm = function (m, o, y) { if (y) y(); };');                  // removing a price asks first (the same rule in every price box)
  E.run('pmCellChange(__el)');
  ok(/Price removed.*MCB 16A.*100\.00/.test(lastToast(E)), lastToast(E));
});
t('V11: the price list shows paise', function () {
  var E = fresh(); E.run('DB.prices={b1_p1:38.5}');
  var h = E.run('_plListHtml ? _plListHtml(DB.products, "") : ""');
  ok(h.indexOf('38.50') >= 0, h.slice(0, 300));
});
t('V18: a dialog with nothing to save offers Close, not Cancel', function () {
  var E = fresh(); var b = E.makeEl('c'); E.ctx.document.querySelector = function (s) { return s === '#mo-f .btn-secondary' ? b : null; };
  E.run('openMo("Help", "x", null)'); eq(b.textContent, 'Close');
  E.run('openMo("Edit", "x", function(){})'); eq(b.textContent, 'Cancel');
});

/* ====================================================================== */
/* hygiene                                                                 */
/* ====================================================================== */
t('R2 product orders: project read from the quote, order kept under a stage list, count words, unpriced print line', function () {
  var E = fresh(); poSeed(E, { title: 'New Quote' });
  E.run('DB.quotes=[{id:501,qno:"Q-0001",project:"Shah Residence",title:"New Quote"}]');
  ok(/Shah Residence/.test(E.run('rPurchase()')), 'the project of the quote is on the row');
  E.run('purFilter="pending"; purSearch=""; setPurRcvd(701, 0, "5")');
  eq(E.run('_purStatus(DB.purchases[0])'), 'partial');
  ok(/pur-card/.test(E.run('rPurchase()')), 'the card stays under Status: Pending after its first received quantity');
  E.run('purFilter="complete"');
  ok(!/pur-card/.test(E.run('rPurchase()')), 'a hand-made change of the status list ends the keeping');
  E.run('purFilter="pending"');
  ok(!/pur-card/.test(E.run('rPurchase()')), 'and it does not come back');
  E.run('purFilter="all"; DB.purchases.push({id:702,qid:501,qno:"Q-0002",customer:"B",title:"x",date:"2026-10-03",status:"pending",void:true,items:[]})');
  ok(/1 product order [(]1 void hidden[)]/.test(E.run('rPurchase()')), 'count says how many void orders are hidden');
  E.run('DB.purchases[0].items[0].pRate=0; printPO(701)');
  var h = E.opened[E.opened.length - 1];
  ok(h.indexOf('Price on request') >= 0 && /1 item has no price: the total is not final/.test(h) && h.indexOf('Shah Residence') >= 0, 'unpriced line, footnote and project on the print');
});
t('R2 product orders: hint above the items, note why the list is narrowed when opened from a quote', function () {
  var E = fresh(); poSeed(E);
  E.run('DB.quotes=[{id:501,qno:"Q-0001",project:"P",title:"T"}]; viewQuotePurchase(501);');
  var h = E.run('rPurchase()');
  ok(/Showing orders for Q-0001/.test(h), 'one-line note');
  ok(/Type the quantity in the Received box; it saves when you leave the box/.test(E.run('_purDlgHtml(DB.purchases[0])')), 'hint above the Items table');
  E.run('purSearch="zzz"');
  ok(!/Showing orders for/.test(E.run('rPurchase()')), 'the note ends when the search is changed by hand');
});
t('R3 product orders: Vendor and Note boxes per line (A-B03), Receive all per line and per order with one confirm (A-B04)', function () {
  var E = fresh(); poSeed(E);
  var h = E.run('rPurchase()') + E.run('_purDlgHtml(DB.purchases[0])');      // the order row and its items window
  ok(/class="pur-row[^>]*data-id="701"/.test(h) && /onclick="purOpenItems\(this.dataset.id\)"/.test(h), 'one row per order, it opens the items');
  ok(/class="pur-vn-in"[^>]*placeholder="Vendor"/.test(h) && /class="pur-vn-in"[^>]*placeholder="Note"/.test(h), 'two boxes on each line');
  ok(/onclick="receiveAllOrder\(this.dataset.id\)"/.test(h) && /onclick="receiveAllLine\(/.test(h), 'Receive all on the row and on the line');
  E.run('setPurItemText(701, 0, "vendor", "  Sun   Cables  Ltd ")');
  eq(E.run('DB.purchases[0].items[0].vendor'), 'Sun Cables Ltd', 'spaces tidied');
  E.run('setPurItemText(701, 0, "poNote", "Deliver to site 2")');
  eq(E.run('DB.purchases[0].items[0].poNote'), 'Deliver to site 2');
  clearToasts(E); E.run('setPurItemText(701, 0, "vendor", "Sun Cables Ltd")'); eq(lastToast(E) || '', '', 'an unchanged box saves nothing and says nothing');
  E.run('setPurItemText(701, 0, "vendor", "' + new Array(170).join('x') + '")'); eq(E.run('DB.purchases[0].items[0].vendor'), 'Sun Cables Ltd', 'longer than 160 refused');
  ok(/value="Sun Cables Ltd"/.test(E.run('_purDlgHtml(DB.purchases[0])')) && /value="Deliver to site 2"/.test(E.run('_purDlgHtml(DB.purchases[0])')), 'the boxes show what was saved');
  E.run('printPO(701)');
  var p = E.opened[E.opened.length - 1];
  ok(p.indexOf('Vendor: Sun Cables Ltd') >= 0 && p.indexOf('Deliver to site 2') >= 0, 'vendor and note print on the product order');
  E.run('setPurItemText(701, 0, "vendor", "<img src=x onerror=alert(1)>")');
  ok((E.run('rPurchase()') + E.run('_purDlgHtml(DB.purchases[0])')).indexOf('<img src=x') < 0, 'vendor text is escaped on the screen');
  /* Receive all: one line */
  E.run('receiveAllLine(701, 1)'); eq(E.run('DB.purchases[0].items[1].rcvd'), 20, 'the line is fully received');
  ok(E.run('_purDlgHtml(DB.purchases[0])').split('class="btn btn-secondary rcvd-all"').length === 2, 'a finished line has no Receive all button');
  /* Receive all: the order, after one confirm */
  E.run('var __ask = ""; window.askConfirm = function (m, o, y) { __ask = m; if (typeof o === "function") y = o; if (y) y(); };');
  E.run('DB.purchases[0].items[0].rcvd = 5; receiveAllOrder(701)');
  ok(/1 open line of Q-0001/.test(E.run('__ask')), E.run('__ask'));
  eq(E.run('DB.purchases[0].items.map(function (i) { return i.rcvd; })'), [20, 20], 'every open line is set to its ordered quantity');
  ok(/Complete/.test(E.run('rPurchase()')), 'the order is Complete');
  clearToasts(E); E.run('__ask=""; receiveAllOrder(701)'); eq(E.run('__ask'), '', 'nothing open: no question'); ok(/already fully received/.test(lastToast(E)), lastToast(E));
  ok(E.run('rPurchase()').indexOf('receiveAllOrder') < 0, 'a complete order has no Receive all button');
  E.run('DB.purchases[0].items[0].rcvd = 0; DB.purchases[0].void = true; DB.purchases[0].voidReason="x"; purShowVoid = true; receiveAllOrder(701)');
  eq(E.run('DB.purchases[0].items[0].rcvd'), 0, 'a void order cannot be received');
  ok(E.run('_purDlgHtml(DB.purchases[0])').indexOf('class="pur-vn-in"') < 0, 'a void order shows plain words, no boxes');
});
t('JS files stay LF (no CR characters)', function () {
  ['app.js', 'sales-utils.js', 'shell.js'].forEach(function (f) {
    var src = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8');
    ok(src.indexOf('\r') < 0, f + ' has CR characters');
  });
});

console.log('fixa.test.js: ' + pass + ' passed, ' + failed.length + ' failed');
failed.forEach(function (f) { console.log('  FAIL ' + f); });
process.exit(failed.length ? 1 : 0);
