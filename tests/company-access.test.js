#!/usr/bin/env node
/* Company access, company edits, login / first-run policy and the Settings page.
   Plain Node, no dependencies:   node tests/company-access.test.js

   Same approach as tests/app-security.test.js: the real scripts are loaded into one vm context with a small stub browser,
   the real functions run, and a "reload" is simulated by re-reading everything from the stub localStorage.

   Covered (docs/REVIEW_MASTERS.md H1, M1, M2, M6, M9 and the CEO decisions 2, 3, 5):
     - which companies a user can list / open / restore from a session (admin: all active; others: companyIds)
     - switchCompany refuses a forbidden company; page filters are reset on a switch
     - adding / editing / archiving / restoring a company is admin-only, inside the functions
     - a company edit survives a reload and a stale profile blob never wins over the company list
     - first run only when ms_users is absent; damaged / emptied / filtered lists show the restore screen
     - _completeLogin sets CURRENT_USER only after the company checks; user dialog validation
     - removed settings are not stored, not applied, not loaded; hostile data stays inert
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
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'not equal') + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b)); }

/* ── stub browser ─────────────────────────────────────────────────── */
function makeEnv() {
  var reg = {}, timers = [], store = {};
  var checked = [];                       // checkbox elements the user dialog should "see" as ticked
  function makeEl(id) {
    var attrs = {};
    var el = {
      id: id || '', textContent: '', value: '', checked: false, className: '', title: '',
      style: { cssText: '', setProperty: function () {}, removeProperty: function () {} },
      dataset: {}, children: [], childNodes: [], firstChild: null, firstElementChild: null, parentNode: null,
      classList: { add: function () {}, remove: function () {}, toggle: function () {}, contains: function () { return false; } },
      setAttribute: function (k, v) { attrs[k] = String(v); }, getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
      removeAttribute: function (k) { delete attrs[k]; },
      appendChild: function (c) { el.children.push(c); return c; }, removeChild: function () {}, insertBefore: function (c) { return c; },
      addEventListener: function () {}, removeEventListener: function () {},
      querySelector: function () { return null; }, querySelectorAll: function () { return []; },
      closest: function () { return null; }, contains: function () { return false; },
      focus: function () {}, blur: function () {}, select: function () {}, click: function () {}
    };
    var html = '';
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
    querySelectorAll: function (sel) { return /checkbox/.test(sel) ? checked : []; },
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
  var ctx = vm.createContext(sandbox);
  ['safe.js', 'templates-safe.js', 'store-utils.js', 'validate.js', 'totals.js', 'sales-utils.js', 'search-match.js', 'app.js',
   'storage.js', 'masters.js', 'pricelist.js', 'customers.js', 'shell.js'].forEach(function (f) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f });
  });
  reserve(['mo', 'mo-h', 'mo-b', 'mo-f', 'mo-ok', 'cnt', 'login-users', 'login-pin-section', 'user-menu', 'co-dd', 'toast-container', 'breadcrumb', 'recent-dd',
           'tbt', 'tbs', 'tbar-acts', 'tbar-wrap', 'hd-company-name', 'hd-user-name', 'hd-user-role', 'hd-user-avatar', 'app', 'auth-screen']);
  var E = {
    ctx: ctx, reg: reg, store: store, doc: doc, checked: checked,
    run: function (code) { return vm.runInContext(code, ctx); },
    flush: function () { var n = 0; while (timers.length && n++ < 50) { var f = timers.shift(); try { f(); } catch (e) { /* UI timers need a real DOM */ } } },
    field: function (id, value) { reserve([id]); reg[id].value = value; },
    tick: function (ids) { checked.length = 0; ids.forEach(function (i) { checked.push({ value: i }); }); }
  };
  // record every toast message instead of drawing it
  E.run('var __toasts = []; toast = function (m) { __toasts.push(String(m)); };');
  return E;
}

var SEED_COMPANIES = '[{id:"c1",name:"Alpha Solar",tagline:"t1",gstin:"G1"},{id:"c2",name:"Beta Power"},{id:"c3",name:"Gamma Old",archived:true},{id:"c4",name:"Delta"}]';
function fresh() {
  var E = makeEnv();
  E.run('COMPANIES=' + SEED_COMPANIES + '; USERS=[{id:"ua",name:"Admin",role:"admin",companyIds:["c1"]},{id:"um",name:"Manager",role:"manager",companyIds:["c1","c2","c3"]},' +
        '{id:"uu",name:"User",role:"user",companyIds:["c2"]},{id:"un",name:"Nobody",role:"user",companyIds:[]},{id:"ux",name:"Odd",role:"Admin ",companyIds:["c4"]}];' +
        'CURRENT_COMPANY_ID="c1"; CURRENT_USER=null; __toasts.length=0;');
  return E;
}
function asUser(E, id) { E.run('CURRENT_USER=USERS.find(function(u){return u.id==="' + id + '";}); __toasts.length=0;'); }
function toasts(E) { return E.run('__toasts.slice()'); }

/* ====================================================================== */
/* company access (H1 / M2)                                                */
/* ====================================================================== */
t('access matrix: admin = every active company, others = companyIds minus archived, unknown roles are plain users', function () {
  var E = fresh();
  eq(E.run('_allowedCompanyIds(USERS[0])'), ['c1', 'c2', 'c4'], 'admin');
  eq(E.run('_allowedCompanyIds(USERS[1])'), ['c1', 'c2'], 'manager (c3 is archived)');
  eq(E.run('_allowedCompanyIds(USERS[2])'), ['c2'], 'user');
  eq(E.run('_allowedCompanyIds(USERS[3])'), [], 'user without companies');
  eq(E.run('_allowedCompanyIds(USERS[4])'), ['c4'], 'role "Admin " is not admin');
  eq(E.run('_allowedCompanyIds(null)'), [], 'nobody');
  E.run('CURRENT_USER=null'); eq(E.run('_canOpenCompany("c1")'), false);
  asUser(E, 'um'); eq(E.run('_canOpenCompany("c2")'), true); eq(E.run('_canOpenCompany("c4")'), false); eq(E.run('_canOpenCompany("c3")'), false);
});
t('company dropdown lists only the companies the user may open; + Add Company is admin-only', function () {
  var E = fresh();
  asUser(E, 'um');
  var h = E.run('_companyDropdownHTML()');
  ok(h.indexOf('Alpha Solar') >= 0 && h.indexOf('Beta Power') >= 0, 'allowed companies missing');
  ok(h.indexOf('Delta') < 0 && h.indexOf('Gamma') < 0, 'forbidden / archived company listed');
  ok(h.indexOf('openAddCompany') < 0 && h.indexOf('co-dd-add') < 0, 'manager sees + Add Company');
  ok(/class="o_switch_company_item is-current"/.test(h) && h.indexOf('role="menuitemradio"') >= 0, 'final margin (buttons) expected');
  ok(h.indexOf('<div data-cid') < 0, 'old div margin');
  asUser(E, 'ua');
  h = E.run('_companyDropdownHTML()');
  ok(h.indexOf('Delta') >= 0 && h.indexOf('Gamma') < 0, 'admin sees every active company');
  ok(h.indexOf('openAddCompany()') >= 0 && h.indexOf('dropdown-divider') >= 0, 'admin sees + Add Company');
  asUser(E, 'un'); eq(E.run('_companyDropdownHTML()'), '', 'no companies, no entries');
});
t('switchCompany: a forbidden company is refused, an allowed one switches; admin may open any active one', function () {
  var E = fresh();
  E.run('go = function () {}; persistDB = function () { return true; }; restoreDB = function () {}; persistCO = function () { return true; };');
  asUser(E, 'uu');
  E.run('switchCompany("c4")'); eq(E.run('CURRENT_COMPANY_ID'), 'c1', 'user switched to a company outside companyIds');
  ok(toasts(E).some(function (m) { return /do not have access/.test(m); }), 'no explanation: ' + toasts(E));
  E.run('switchCompany("c1")'); eq(E.run('CURRENT_COMPANY_ID'), 'c1');
  E.run('switchCompany("c3")'); eq(E.run('CURRENT_COMPANY_ID'), 'c1', 'archived company');
  asUser(E, 'um'); E.run('switchCompany("c2")'); eq(E.run('CURRENT_COMPANY_ID'), 'c2', 'manager into own company');
  eq(E.store.ms_last_company, 'c2');
  E.run('switchCompany("c4")'); eq(E.run('CURRENT_COMPANY_ID'), 'c2', 'manager into foreign company');
  asUser(E, 'ua'); E.run('switchCompany("c4")'); eq(E.run('CURRENT_COMPANY_ID'), 'c4', 'admin');
  E.run('CURRENT_USER=null'); E.run('switchCompany("c1")'); eq(E.run('CURRENT_COMPANY_ID'), 'c4', 'nobody logged in');
});
t('switchCompany resets list filters and selections (resetPageState)', function () {
  var E = fresh();
  E.run('go = function () {}; persistDB = function () { return true; }; restoreDB = function () {}; persistCO = function () { return true; };');
  asUser(E, 'ua');
  E.run('pmFilter="x"; pmBrand="b"; _plFilter="y"; _plCat="c"; _plBrand="b"; _plPriceMin="1"; _plPriceMax="9"; _plSel=new Set(["a","b"]); custSearch="z"; custShowArchived=true; qSearch="q"; qFilter="won"; qPage=3; brandSearch="s"; prodCatFilter="p"; _bomTagFilter="t"; purSearch="p"; tmplSearch="m"; bomSearch="n"; pmOnlyMissing=true;');
  E.run('switchCompany("c2")');
  eq(E.run('[pmFilter,pmBrand,_plFilter,_plCat,_plBrand,_plPriceMin,_plPriceMax,_plSel.size,custSearch,custShowArchived,qSearch,qFilter,qPage,brandSearch,prodCatFilter,_bomTagFilter,purSearch,tmplSearch,bomSearch,pmOnlyMissing]'),
     ['', '', '', '', '', '', '', 0, '', false, '', 'all', 0, '', '', '', '', '', '', false]);
});
t('session restore: a stored company the user may not open is ignored (session and ms_last_company)', function () {
  var E = fresh();
  E.store.ms_session = JSON.stringify({ uid: 'um', cid: 'c4' });
  E.store.ms_last_company = 'c4';
  E.run('CURRENT_COMPANY_ID="c1"; _loadSession()');
  eq(E.run('CURRENT_USER && CURRENT_USER.id'), 'um'); eq(E.run('CURRENT_COMPANY_ID'), 'c1', 'forbidden session company was used');
  E.store.ms_session = JSON.stringify({ uid: 'um', cid: 'c4' }); E.store.ms_last_company = 'c2';
  E.run('CURRENT_USER=null; CURRENT_COMPANY_ID="c1"; _loadSession()'); eq(E.run('CURRENT_COMPANY_ID'), 'c2', 'falls back to the last used company the user may open');
  E.store.ms_session = JSON.stringify({ uid: 'um', cid: 'c2' }); E.store.ms_last_company = 'c1';
  E.run('CURRENT_USER=null; _loadSession()'); eq(E.run('CURRENT_COMPANY_ID'), 'c2', 'session company wins when allowed');
  // archived company in the session
  E.store.ms_session = JSON.stringify({ uid: 'um', cid: 'c3' }); delete E.store.ms_last_company;
  E.run('CURRENT_USER=null; CURRENT_COMPANY_ID="c3"; _loadSession()'); eq(E.run('CURRENT_COMPANY_ID'), 'c1', 'archived company');
  // a user without any company has no session
  E.store.ms_session = JSON.stringify({ uid: 'un', cid: 'c1' });
  E.run('CURRENT_USER=null; _loadSession()'); eq(E.run('CURRENT_USER'), null);
  // unknown user, garbage session, hostile keys
  E.store.ms_session = JSON.stringify({ uid: 'nobody', cid: 'c1' }); E.run('CURRENT_USER=null; _loadSession()'); eq(E.run('CURRENT_USER'), null);
  E.store.ms_session = '{"uid":"um","__proto__":{"polluted":1}}'; E.run('CURRENT_USER=null; _loadSession()'); eq(({}).polluted, undefined);
  E.store.ms_session = 'not json'; E.run('CURRENT_USER=null; _loadSession()'); eq(E.run('CURRENT_USER'), null);
});
t('_completeLogin: no company = nobody logged in; the last company is used only when allowed; unknown role = user', function () {
  var E = fresh();
  E.run('go = function () {}; restoreDB = function () {}; _resetBuilder = function () {};');
  E.run('_completeLogin(USERS.find(function(u){return u.id==="un";}))');
  eq(E.run('CURRENT_USER'), null, 'CURRENT_USER set although the user has no company');
  ok(toasts(E).some(function (m) { return /No company is assigned/.test(m); }));
  // an earlier user stays logged out too: the failed login must not leave anyone behind
  E.run('CURRENT_USER=null'); E.store.ms_last_company = 'c4';
  E.run('_completeLogin(USERS.find(function(u){return u.id==="um";}))');
  eq(E.run('CURRENT_USER.id'), 'um'); eq(E.run('CURRENT_COMPANY_ID'), 'c1', 'last company c4 is not allowed for the manager');
  E.run('CURRENT_USER=null'); E.store.ms_last_company = 'c2'; E.run('CURRENT_COMPANY_ID="c1"');
  E.run('_completeLogin(USERS.find(function(u){return u.id==="um";}))'); eq(E.run('CURRENT_COMPANY_ID'), 'c1', 'the open company stays when it is allowed');
  E.run('CURRENT_USER=null; CURRENT_COMPANY_ID="c4"');
  E.run('_completeLogin(USERS.find(function(u){return u.id==="uu";}))'); eq(E.run('CURRENT_COMPANY_ID'), 'c2', 'moved to a company the user may open');
  E.run('CURRENT_USER=null');
  E.run('_completeLogin(USERS.find(function(u){return u.id==="ux";}))');
  eq(E.run('CURRENT_USER.role'), 'user', 'role "Admin " must not become admin'); eq(E.run('_userCan("manage_users")'), false);
});

/* ====================================================================== */
/* add / edit / archive are admin-only (inside the functions)              */
/* ====================================================================== */
t('add / edit / archive / restore company: refused for manager and user, inside the functions', function () {
  ['um', 'uu'].forEach(function (who) {
    var E = fresh();
    E.run('go = function () {}; persistDB = function () { return true; };');
    asUser(E, who);
    var n = E.run('COMPANIES.length');
    E.run('openAddCompany()'); eq(E.run('_moOk'), null, who + ': openAddCompany opened the dialog');
    E.run('openAddCompanyForm()'); eq(E.run('_moOk'), null, who + ': openAddCompanyForm opened the dialog');
    E.run('openEditCompany("c1")'); eq(E.run('_moOk'), null, who + ': openEditCompany opened the dialog');
    eq(E.run('addCompany("X","y")'), null); eq(E.run('COMPANIES.length'), n, who + ': addCompany added');
    E.run('removeCompany("c2")'); eq(E.run('COMPANIES.find(function(c){return c.id==="c2";}).archived'), undefined, who + ': archived');
    E.run('restoreCompany("c3")'); eq(E.run('COMPANIES.find(function(c){return c.id==="c3";}).archived'), true, who + ': restored');
    ok(!/<table|company-card/.test(E.run('rManageCompanies()')), who + ': companies page rendered');
    eq(toasts(E).filter(function (m) { return /Only an admin/.test(m); }).length >= 4, true, who + ': no explanation');
  });
});
t('the save button of an open company dialog re-checks the role (role changed while the dialog was open)', function () {
  var E = fresh();
  E.run('go = function () {}; persistDB = function () { return true; };');
  asUser(E, 'ua');
  E.run('openAddCompany()'); ok(E.run('typeof _moOk') === 'function' && E.run('_moOk') !== null, 'admin: dialog did not open');
  E.field('cof-name', 'Sneaky Co');
  asUser(E, 'um');
  E.run('moOk()');
  eq(E.run('COMPANIES.length'), 4, 'company added by a manager through a stale dialog');
});
t('admin: add company through the dialog, then archive and restore', function () {
  var E = fresh();
  E.run('go = function () {}; persistDB = function () { return true; }; persistCO = function () { return true; }; switchCompany = function () {};');
  asUser(E, 'ua');
  E.run('openAddCompany()');
  ['name:New One', 'tagline:tg', 'address:Road 1', 'phone:123', 'email:a@b.in', 'gstin:24AAAAA0000A1Z5', 'web:x.in', 'qpfx:NQ'].forEach(function (p) { var i = p.indexOf(':'); E.field('cof-' + p.slice(0, i), p.slice(i + 1)); });
  E.run('moOk()');
  eq(E.run('COMPANIES.length'), 5); eq(E.run('COMPANIES[4].name'), 'New One'); eq(E.run('COMPANIES[4].quotePrefx'), 'NQ');
  ok(JSON.parse(E.store.ms_companies).some(function (c) { return c.name === 'New One'; }), 'not saved to storage');
  var id = E.run('COMPANIES[4].id');
  // archive needs the typed name
  E.run('removeCompany("' + id + '")'); E.field('rc-confirm', 'New One'); E.run('moOk()');
  eq(E.run('COMPANIES[4].archived'), true);
  E.run('restoreCompany("' + id + '")'); ok(!E.run('COMPANIES[4].archived'), 'restore failed');
});

/* ====================================================================== */
/* QA 2: role escalation by direct calls (Q2-H1, H3, M2, M5)               */
/* ====================================================================== */
t('Q2-H3: user management is admin-only inside deleteUser / openAddUser / openEditUser / the save handler; a manager cannot make anybody admin', function () {
  ['um', 'uu'].forEach(function (who) {
    var E = fresh();
    E.run('go = function () {}; _saveUsers = function () { return true; };');
    asUser(E, who);
    var n = E.run('USERS.length');
    E.run('deleteUser("un")'); eq(E.run('USERS.length'), n, who + ': deleted a user');
    E.run('deleteUser("ua")'); eq(E.run('USERS.length'), n, who + ': deleted the admin');
    E.run('openAddUser()'); eq(E.run('_moOk'), null, who + ': openAddUser opened the dialog');
    E.run('openEditUser("um")'); eq(E.run('_moOk'), null, who + ': openEditUser opened the dialog');
    E.run('_openUserModal(null)'); eq(E.run('_moOk'), null, who + ': _openUserModal opened the dialog');
    E.run('_openUserModal(USERS.find(function(u){return u.id==="' + who + '";}))'); eq(E.run('_moOk'), null, who + ': edit self opened');
    eq(E.run('USERS.find(function(u){return u.id==="' + who + '";}).role'), who === 'um' ? 'manager' : 'user', who + ': role changed');
    ok(toasts(E).length >= 6, who + ': no explanation');
  });
  // a dialog opened by the admin and saved after the role dropped: refused
  var E = fresh();
  E.run('go = function () {}; _saveUsers = function () { return true; };');
  asUser(E, 'ua'); E.run('openEditUser("um")');
  E.field('u-name', 'Manager'); E.field('u-role', 'admin'); E.field('u-pin', ''); E.field('u-color', '#c8700a'); E.tick(['c1']);
  asUser(E, 'um'); E.run('moOk()');
  eq(E.run('USERS.find(function(u){return u.id==="um";}).role'), 'manager', 'manager promoted himself through a stale dialog');
});
t('Q2-H1: Company Profile page and saveCoProfile are admin-only (edit_profile)', function () {
  var E = fresh();
  E.run('refreshProfileStatus=function(){}; coHeaderPreview=function(){return "";}; PAGE="profile";');
  asUser(E, 'ua'); eq(E.run('_userCan("edit_profile")'), true); ok(E.run('rProfile()').indexOf('co-name') >= 0, 'admin: profile form missing');
  ['um', 'uu'].forEach(function (who) {
    asUser(E, who);
    eq(E.run('_userCan("edit_profile")'), false, who);
    var h = E.run('rProfile()'); ok(h.indexOf('co-name') < 0 && h.indexOf('co-mgnd') < 0 && h.indexOf('co-upi') < 0 && /Admin access required/.test(h), who + ': profile form rendered');
    E.run('CO.name="Hacked"; CO.marginDefault=99; CO.upi="evil@upi"; saveCoProfile();');
    ok(!E.store['ms_c' + E.run('CURRENT_COMPANY_ID') + '_co'], who + ': profile persisted');
    eq(E.run('COMPANIES[0].name'), 'Alpha Solar', who + ': company list changed');
    ok(toasts(E).some(function (m) { return /Only an admin/.test(m); }), who + ': no explanation');
    E.run('CO.name="Alpha Solar"');
  });
});
t('Q2-M5: switching company and logging out close dialogs, notes and overlays', function () {
  var E = fresh();
  E.run('go = function () {}; persistDB = function () { return true; }; restoreDB = function () {}; persistCO = function () { return true; };' +
        'var __closed = []; closeMo = function () { __closed.push("mo"); }; closeNotes = function () { __closed.push("notes"); }; closeCmdPal = function () { __closed.push("pal"); }; closeOdooSearch = function () { __closed.push("search"); };');
  asUser(E, 'um'); E.run('switchCompany("c2")');
  eq(E.run('__closed.slice().sort()'), ['mo', 'notes', 'pal', 'search'], 'switch');
  E.run('__closed.length=0; showLoginScreen = function () {}; userLogout()');
  eq(E.run('__closed.slice().sort()'), ['mo', 'notes', 'pal', 'search'], 'logout');
  // a refused switch leaves the dialog alone
  asUser(E, 'um'); E.run('__closed.length=0; switchCompany("c4")'); eq(E.run('__closed.length'), 0);
});
t('Q2-M2: a company created or edited while it is NOT the open one keeps prefix, website and every field when it is opened', function () {
  var E = fresh();
  E.run('go = function () {}; persistDB = function () { return true; }; restoreDB = function () {}; persistCO = function () { return true; };');
  asUser(E, 'ua');
  E.run('openAddCompany()');
  var v = { name: 'Fresh Co', tagline: 'tg', address: 'A', phone: 'P', email: 'e@x.in', gstin: '24AAAAA0000A1Z5', web: 'fresh.in', qpfx: 'FC' };
  Object.keys(v).forEach(function (k) { E.field('cof-' + k, v[k]); });
  E.run('moOk()');
  var id = E.run('COMPANIES[COMPANIES.length-1].id');
  E.run('switchCompany("' + id + '")');
  eq(E.run('[CO.name,CO.tagline,CO.address,CO.phone,CO.email,CO.gstin,CO.website,CO.quotePrefx]'), [v.name, v.tagline, v.address, v.phone, v.email, v.gstin, v.web, v.qpfx], 'new company');
  // edit c2 while the new company is the open one, then open c2
  E.run('openEditCompany("c2")'); E.field('cof-name', 'Beta Renamed'); E.field('cof-web', 'beta.in'); E.field('cof-qpfx', 'BP');
  ['tagline', 'address', 'phone', 'email', 'gstin'].forEach(function (k) { E.field('cof-' + k, k + '-b'); });
  E.run('moOk()');
  eq(E.run('CO.name'), v.name, 'editing another company changed the open one');
  E.run('switchCompany("c2")');
  eq(E.run('[CO.name,CO.website,CO.quotePrefx,CO.tagline,CO.gstin]'), ['Beta Renamed', 'beta.in', 'BP', 'tagline-b', 'gstin-b']);
  // and back: nothing of c2 leaks
  E.run('switchCompany("c1")'); eq(E.run('[CO.name,CO.website,CO.quotePrefx]'), ['Alpha Solar', '', 'Q']);
});
t('Q2-L11: showGST / roundTotals are dropped from the stored profile on load (the rest is kept)', function () {
  var E = fresh();
  asUser(E, 'ua');
  var key = 'ms_c' + E.run('CURRENT_COMPANY_ID') + '_co';
  E.store[key] = JSON.stringify({ showGST: false, roundTotals: true, uiShape: 'sharp', density: 'compact', gstRate: 7, bank: 'B1' });
  E.run('loadCoFromCompany(CURRENT_COMPANY_ID)');
  var b = JSON.parse(E.store[key]);
  ['showGST', 'roundTotals', 'uiShape', 'density'].forEach(function (k) { ok(!(k in b), k + ' still stored'); });
  eq([b.gstRate, b.bank], [7, 'B1']);
});

/* ====================================================================== */
/* M1: company edit survives a reload                                      */
/* ====================================================================== */
t('M1: editing the current company persists name, tagline, address, phone, email, gstin, website and prefix across a reload', function () {
  var E = makeEnv();
  E.run('COMPANIES=[]; USERS=[]; CURRENT_COMPANY_ID=""; _loadCompanies();');            // first start: creates c1 from the defaults
  E.run('CURRENT_USER={id:"ua",name:"A",role:"admin",companyIds:["c1"]}; go = function () {}; loadCoFromCompany("c1"); persistCO();');
  var cid = E.run('CURRENT_COMPANY_ID');
  E.run('openEditCompany("' + cid + '")');
  var v = { name: 'Renamed Solar Pvt', tagline: 'New tag', address: '12 New Road', phone: '99999 00000', email: 'new@x.in', gstin: '24AAAAA0000A1Z5', web: 'new.in', qpfx: 'RS' };
  Object.keys(v).forEach(function (k) { E.field('cof-' + k, v[k]); });
  E.run('moOk()');
  eq(E.run('CO.name'), 'Renamed Solar Pvt', 'live CO not updated');
  // ---- reload: everything is re-read from storage; the profile blob on disk is the one persistCO wrote
  E.run('COMPANIES=[]; CO.name="?"; CO.tagline="?"; CO.address="?"; CO.phone="?"; CO.email="?"; CO.gstin="?"; CO.website="?"; CO.quotePrefx="?"; CURRENT_COMPANY_ID="' + cid + '";');
  E.run('_loadCompanies(); loadCoFromCompany(CURRENT_COMPANY_ID);');
  eq(E.run('[CO.name,CO.tagline,CO.address,CO.phone,CO.email,CO.gstin,CO.website,CO.quotePrefx]'),
     [v.name, v.tagline, v.address, v.phone, v.email, v.gstin, v.web, v.qpfx], 'values lost on reload');
  eq(E.run('COMPANIES[0].name'), 'Renamed Solar Pvt');
  var blob = JSON.parse(E.store['ms_c' + cid + '_co']);
  eq(blob.name, 'Renamed Solar Pvt', 'persistCO was not called after the dialog save');
});
t('M1: a stale profile blob never wins over the company list', function () {
  var E = makeEnv();
  E.run('COMPANIES=[{id:"c1",name:"Fresh Name",tagline:"fresh",address:"A1",phone:"P1",email:"e@x.in",gstin:"G1",website:"w.in",quotePrefx:"FQ"}]; CURRENT_COMPANY_ID="c1";');
  E.store['ms_c' + 'c1' + '_co'] = JSON.stringify({ name: 'STALE', tagline: 'old', address: 'old', phone: 'old', email: 'old@x.in', gstin: 'OLD', website: 'old.in', quotePrefx: 'OLD', bankName: 'Kept Bank', bank: 'Kept Acc', termsDefault: 'Kept terms' });
  E.run('loadCoFromCompany("c1")');
  eq(E.run('[CO.name,CO.tagline,CO.address,CO.phone,CO.email,CO.gstin,CO.website,CO.quotePrefx]'), ['Fresh Name', 'fresh', 'A1', 'P1', 'e@x.in', 'G1', 'w.in', 'FQ']);
  eq(E.run('[CO.bankName,CO.bank,CO.termsDefault]'), ['Kept Bank', 'Kept Acc', 'Kept terms'], 'profile-only fields must still come from the blob');
  // an older company record without website / prefix keeps the blob values
  E.run('COMPANIES=[{id:"c1",name:"Only Name"}]; loadCoFromCompany("c1")');
  eq(E.run('[CO.name,CO.website,CO.quotePrefx]'), ['Only Name', 'old.in', 'OLD']);
});
t('M1: saving the Company Profile page keeps the company list in step (website and quote prefix too)', function () {
  var E = makeEnv();
  E.run('COMPANIES=[{id:"c1",name:"A"}]; CURRENT_COMPANY_ID="c1"; CURRENT_USER={id:"u",role:"admin",companyIds:["c1"]}; PAGE="profile"; refreshProfileStatus=function(){}; coHeaderPreview=function(){return "";};');
  E.run('CO.name="Profile Name"; CO.website="p.in"; CO.quotePrefx="PQ"; saveCoProfile();');
  eq(E.run('[COMPANIES[0].name,COMPANIES[0].website,COMPANIES[0].quotePrefx]'), ['Profile Name', 'p.in', 'PQ']);
  E.run('CO.name="x"; CO.website="x"; CO.quotePrefx="x"; loadCoFromCompany("c1")');
  eq(E.run('[CO.name,CO.website,CO.quotePrefx]'), ['Profile Name', 'p.in', 'PQ']);
});

/* ====================================================================== */
/* M9: first run only when ms_users is absent                              */
/* ====================================================================== */
function bootLogin(E, rawUsers) {
  if (rawUsers === undefined) delete E.store.ms_users; else E.store.ms_users = rawUsers;
  E.run('COMPANIES=[{id:"c1",name:"Alpha"}]; USERS=[{id:"stale",name:"Stale"}]; _usersState="absent"; __toasts.length=0; _loadUsers();');
  E.reg['login-users'].innerHTML = '';
  E.run('_renderLoginUsers()');
  return E.reg['login-users'].innerHTML;
}
t('M9: ms_users absent = create-administrator form; the PIN policy (4-8 digits, repeat) is enforced', function () {
  var E = makeEnv();
  var h = bootLogin(E, undefined);
  eq(E.run('_usersState'), 'absent'); ok(h.indexOf('fr-pin') >= 0 && h.indexOf('Create administrator') >= 0, 'first-run form missing');
  E.run('go = function () {}; restoreDB = function () {}; _resetBuilder = function () {};');
  E.field('fr-name', 'Owner');
  ['123', '123456789', 'abcd', '12 34', ''].forEach(function (bad) { E.field('fr-pin', bad); E.field('fr-pin2', bad); E.run('createFirstAdmin()'); eq(E.run('USERS.length'), 0, 'PIN ' + JSON.stringify(bad) + ' accepted'); });
  E.field('fr-pin', '4821'); E.field('fr-pin2', '4822'); E.run('createFirstAdmin()'); eq(E.run('USERS.length'), 0, 'different PINs accepted');
  E.field('fr-pin', '4821'); E.field('fr-pin2', '4821'); E.run('createFirstAdmin()');
  eq(E.run('USERS.length'), 1); eq(E.run('USERS[0].role'), 'admin'); eq(E.run('_usersState'), 'ok');
  ok(JSON.parse(E.store.ms_users)[0].name === 'Owner', 'not stored');
  eq(E.run('CURRENT_USER && CURRENT_USER.name'), 'Owner');
  // and the PIN is not drawn on the account list
  E.reg['login-users'].innerHTML = ''; E.run('_renderLoginUsers()'); ok(E.reg['login-users'].innerHTML.indexOf('4821') < 0, 'PIN rendered');
});
[
  ['damaged (truncated JSON)', '[{"id":"u1","name":"Boss","role":"admin","pin":"7777","companyIds":["c1"]},{"id":"u2","na'],
  ['damaged (not JSON)', 'garbage{{'],
  ['not a list', '{"a":1}'],
  ['literal null', 'null'],
  ['emptied list', '[]'],
  ['only unusable entries', '[{"x":1},null,5,{"id":"bad id!","name":"N"}]']
].forEach(function (c) {
  t('M9: ms_users ' + c[0] + ' = "User list could not be read", no create-administrator form, nothing overwritten', function () {
    var E = makeEnv();
    var h = bootLogin(E, c[1]);
    ok(/User list could not be read/.test(h), 'message missing: ' + h.slice(0, 120));
    ok(h.indexOf('fr-pin') < 0 && h.indexOf('fr-name') < 0 && h.indexOf('createFirstAdmin') < 0 && h.indexOf('Create administrator') < 0, 'create-administrator form shown');
    ok(E.run('_usersState') !== 'absent' && E.run('_usersState') !== 'ok');
    eq(E.run('USERS.length'), 0);
    // even a forced call cannot create an administrator
    E.run('go = function () {}; restoreDB = function () {}; _resetBuilder = function () {};');
    E.field('fr-name', 'Intruder'); E.field('fr-pin', '1234'); E.field('fr-pin2', '1234'); E.run('createFirstAdmin()');
    eq(E.run('USERS.length'), 0, 'administrator created from a damaged list'); eq(E.run('CURRENT_USER'), null);
    eq(E.store.ms_users, c[1], 'ms_users was overwritten');
    ok(h.indexOf('7777') < 0, 'PIN rendered');
  });
});
t('M9: truncated list leaves a safety copy and "Restore from safety copy" brings the complete users back (needs an administrator)', function () {
  var E = makeEnv();
  var raw = '[{"id":"u1","name":"Boss","role":"admin","pin":"7777","companyIds":["c1"]},{"id":"u2","name":"Clerk","role":"user","pin":"1111","companyIds":["c1"]},{"id":"u3","na';
  var h = bootLogin(E, raw);
  var copies = Object.keys(E.store).filter(function (k) { return /^ms_users_corrupt_\d+$/.test(k); });
  eq(copies.length, 1, 'quarantine copy'); eq(E.store[copies[0]], raw);
  ok(h.indexOf('Restore from safety copy') >= 0 && h.indexOf('restoreUsersFromSafetyCopy()') >= 0, 'restore action missing');
  E.run('restoreUsersFromSafetyCopy()');
  eq(E.run('USERS.map(function(u){return u.name;})'), ['Boss', 'Clerk'], 'complete users not salvaged');
  eq(E.run('_usersState'), 'ok');
  eq(JSON.parse(E.store.ms_users).length, 2, 'restored list not saved');
  ok(E.reg['login-users'].innerHTML.indexOf('lu-card') >= 0, 'account list not shown after restore');
  // a copy without any administrator is not restored
  var E2 = makeEnv();
  bootLogin(E2, '[{"id":"u2","name":"Clerk","role":"user","companyIds":["c1"]},{"id":"u3","na');
  E2.reg['fr-err'] = null; E2.field('fr-err', '');
  E2.run('restoreUsersFromSafetyCopy()'); eq(E2.run('USERS.length'), 0, 'restored a list without an administrator');
  ok(/No usable administrator/.test(E2.reg['fr-err'].textContent), 'no explanation');
});
t('M9: an emptied list with no safety copy says so and offers no restore button', function () {
  var E = makeEnv();
  var h = bootLogin(E, '[]');
  ok(/No safety copy was found/.test(h) && h.indexOf('Restore from safety copy') < 0, h.slice(0, 200));
});
var DEV_HOOKS = require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'dev-hooks.js'), 'utf8');   // the dev hooks exist on a developer PC only
t('M9: local development: the dev administrator is created only for an absent list (and not with ms_dev_seed_off)', function () {
  var E = makeEnv();
  E.run('location.hostname="localhost"; window.DEV_SEED={};' + DEV_HOOKS);
  bootLogin(E, undefined);
  eq(E.run('USERS.length'), 1); eq(E.run('USERS[0].dev'), true); eq(E.run('_usersState'), 'ok');
  var E2 = makeEnv(); E2.run('location.hostname="localhost"; window.DEV_SEED={};' + DEV_HOOKS); E2.store.ms_dev_seed_off = '1';
  var h2 = bootLogin(E2, undefined);
  eq(E2.run('USERS.length'), 0); ok(h2.indexOf('fr-pin') >= 0, 'first-run form expected with ms_dev_seed_off');
  var E3 = makeEnv(); E3.run('location.hostname="localhost"; window.DEV_SEED={};' + DEV_HOOKS);
  var h3 = bootLogin(E3, 'garbage{{');
  eq(E3.run('USERS.length'), 0, 'dev admin created over a damaged list'); eq(E3.store.ms_users, 'garbage{{'); ok(/User list could not be read/.test(h3));
  var E4 = makeEnv(); E4.run('location.hostname="localhost"; window.DEV_SEED={};' + DEV_HOOKS);
  bootLogin(E4, '[]'); eq(E4.run('USERS.length'), 0, 'dev admin created over an emptied list');
});
t('M9: stored roles are normalised; unknown roles load as "user"', function () {
  var E = makeEnv();
  bootLogin(E, JSON.stringify([{ id: 'u1', name: 'A', role: 'admin' }, { id: 'u2', name: 'B', role: 'Admin' }, { id: 'u3', name: 'C', role: 'constructor' }, { id: 'u4', name: 'D' }]));
  eq(E.run('USERS.map(function(u){return u.role;})'), ['admin', 'user', 'user', 'user']);
});

/* ====================================================================== */
/* user dialog                                                             */
/* ====================================================================== */
t('user dialog: no company ticked = error (never the first company); role must be one of the three; PIN policy kept', function () {
  var E = fresh();
  E.run('go = function () {}; _saveUsers = function () { return true; };');
  asUser(E, 'ua');
  var n = E.run('USERS.length');
  E.run('openAddUser()');
  E.field('u-name', 'New Person'); E.field('u-role', 'user'); E.field('u-pin', '4321'); E.field('u-color', '#c8700a');
  E.tick([]);
  E.run('moOk()'); eq(E.run('USERS.length'), n, 'user added without a company');
  ok(toasts(E).some(function (m) { return /at least one company/.test(m); }), 'no validation message: ' + toasts(E));
  E.tick(['c4']); E.field('u-role', 'superuser'); E.run('moOk()'); eq(E.run('USERS.length'), n, 'bad role accepted');
  E.field('u-role', 'user'); E.field('u-pin', '12'); E.run('moOk()'); eq(E.run('USERS.length'), n, 'short PIN accepted');
  E.field('u-pin', '4321'); E.tick(['c3', 'nope']); E.run('moOk()'); eq(E.run('USERS.length'), n, 'archived / unknown company ids accepted');
  E.tick(['c4', 'nope']); E.run('moOk()');
  eq(E.run('USERS.length'), n + 1); eq(E.run('USERS[USERS.length-1].companyIds'), ['c4'], 'unknown id kept');
  eq(E.run('USERS[USERS.length-1].role'), 'user');
  // a new user starts with the open company ticked only
  E.run('openAddUser()');
  ok(/value="c1"\s+checked/.test(E.reg['mo-b'].innerHTML) && !/value="c2"\s+checked/.test(E.reg['mo-b'].innerHTML), 'new user default companies');
});
t('user dialog: an admin who demotes themselves is moved to a company they may still open', function () {
  var E = fresh();
  E.run('go = function () {}; persistDB = function () { return true; }; restoreDB = function () {}; persistCO = function () { return true; }; _saveUsers = function () { return true; };');
  E.run('USERS.push({id:"ub",name:"Second Admin",role:"admin",companyIds:["c1"]}); CURRENT_COMPANY_ID="c1";');
  asUser(E, 'ua');
  E.run('openEditUser("ua")'); E.field('u-name', 'Admin'); E.field('u-role', 'manager'); E.field('u-pin', ''); E.field('u-color', '#c8700a'); E.tick(['c2']);
  E.run('moOk()');
  eq(E.run('USERS.find(function(u){return u.id==="ua";}).role'), 'manager');
  eq(E.run('CURRENT_COMPANY_ID'), 'c2', 'still in a company the user may no longer open');
});

/* ====================================================================== */
/* settings                                                                */
/* ====================================================================== */
t('removed settings are not stored, not loaded and the stale preference keys are cleaned', function () {
  var E = fresh();
  asUser(E, 'ua');
  E.run('CO.uiShape="sharp"; CO.btnStyle="glass"; CO.density="compact"; CO.showGST=false; CO.roundTotals=true; CO.fontFamily="mono"; persistCO();');
  var blob = JSON.parse(E.store['ms_c' + E.run('CURRENT_COMPANY_ID') + '_co']);
  ['uiShape', 'btnStyle', 'density', 'fontFamily'].forEach(function (k) { ok(!(k in blob), k + ' stored in the company profile'); });
  // an old blob that still carries them: ignored on load
  E.store['ms_c' + E.run('CURRENT_COMPANY_ID') + '_co'] = JSON.stringify({ showGST: false, roundTotals: true, uiShape: 'sharp', density: 'compact', gstRate: 5 });
  E.run('delete CO.showGST; delete CO.roundTotals; delete CO.uiShape; delete CO.density; loadCoFromCompany(CURRENT_COMPANY_ID)');
  eq(E.run('[CO.showGST, CO.roundTotals, CO.uiShape, CO.density]'), [undefined, undefined, undefined, undefined].map(function () { return null; }), 'removed settings were loaded');
  eq(E.run('CO.gstRate'), 5, 'GST rate must still load');
  // old preference keys are removed on start
  E.store.ms_uishape = 'sharp'; E.store.ms_bstyle = 'glass'; E.store.ms_anim = 'off'; E.store.ms_font = 'mono'; E.store.ms_density = 'compact'; E.store.ms_sidebar = 'show';
  E.run('loadUIPrefs()');
  ['ms_uishape', 'ms_bstyle', 'ms_anim', 'ms_font', 'ms_density', 'ms_sidebar'].forEach(function (k) { ok(!(k in E.store), k + ' still stored'); });   // ms_sidebar: the Sidebar Mode setting was dead and is gone
  var src = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
  ['ms_uishape\'', 'applyUIShape', 'applyBtnStyle', 'applyAnimSpeed', 'applyFontFamily', 'applyDensity', 'co-show-gst', 'co-round\''].forEach(function (x) {
    var i = src.indexOf(x); ok(i < 0 || /removeItem|forEach\(function\(k\)/.test(src.slice(i - 120, i + 120)), x + ' still used in app.js');
  });
});
t('settings page: GST rate 0 is shown and kept as 0; typing in it saves the profile', function () {
  var E = fresh();
  asUser(E, 'ua');
  E.run('CO.gstRate=0'); eq(E.run('coGstRate()'), 0);
  ok(/id="co-gst-rate"[^>]*value="0"/.test(E.run('_rAppSettings()')), 'GST rate 0 shown as something else');
  E.run('PAGE="settings"'); E.field('co-gst-rate', '0');
  E.run('syncCOFromForm()'); eq(E.run('CO.gstRate'), 0, '0 turned into a default');
  E.field('co-gst-rate', '12.5'); E.run('syncCOFromForm()'); eq(E.run('CO.gstRate'), 12.5); eq(E.run('coGstRate()'), 12.5);
  E.flush();
  var blob = JSON.parse(E.store['ms_c' + E.run('CURRENT_COMPANY_ID') + '_co']); eq(blob.gstRate, 12.5, 'not saved as you change values');
  E.run('delete CO.gstRate'); eq(E.run('coGstRate()'), 18, 'missing rate falls back to 18');
});

/* ====================================================================== */
/* hostile data stays inert                                                */
/* ====================================================================== */
t('hostile company names / ids: dropdown, login and company dialog write them as text', function () {
  var P = '<img src=x onerror="window.__xss=1">';
  var E = makeEnv(); E.ctx.__P = P;
  E.run('COMPANIES=[{id:"c1",name:__P},{id:"c2",name:"\\" onclick=\\"window.__xss=2"}]; USERS=[{id:"ua",name:__P,role:"admin",companyIds:["c1"]}]; CURRENT_USER=USERS[0]; CURRENT_COMPANY_ID="c1";');
  var h = E.run('_companyDropdownHTML()');
  ok(h.indexOf('<img') < 0 && h.indexOf('&lt;img') >= 0, 'name not escaped');
  ok(!/onclick="window\.__xss/.test(h), 'attribute break-out');
  ok(/onclick="switchCompany\(this\.dataset\.cid\)"/.test(h), 'handler is not the constant one');
  E.run('_usersState="ok"'); E.reg['login-users'].innerHTML = ''; E.run('_renderLoginUsers()');
  var l = E.reg['login-users'].innerHTML; ok(l.indexOf('<img') < 0 && l.indexOf('lu-card') >= 0, 'login cards');
  eq(E.ctx.__xss, undefined);
});

/* ====================================================================== */
/* Fix-B: Q3-12 damaged data, Q3-13e/f profile, logo, company restore       */
/* ====================================================================== */
function profileEnv() {
  var E = makeEnv();
  E.run('COMPANIES=[{id:"c1",name:"A"}]; CURRENT_COMPANY_ID="c1"; CURRENT_USER={id:"u",role:"admin",companyIds:["c1"]}; PAGE="profile"; refreshProfileStatus=function(){}; coHeaderPreview=function(){return "";}; __toasts.length=0;');
  return E;
}
t('Q3-13e: company name is trimmed, 1-80 characters; quote prefix is [A-Za-z0-9-]{1,8}; nothing is saved when one is wrong', function () {
  var E = profileEnv();
  function tryProfile(name, prefix) { E.run('__toasts.length=0; CO.name=' + JSON.stringify(name) + '; CO.quotePrefx=' + JSON.stringify(prefix) + '; CO.gstin=""; saveCoProfile();'); return toasts(E); }
  ok(tryProfile('', 'Q').some(function (m) { return /name is required/.test(m); }), 'empty name');
  ok(tryProfile('     ', 'Q').some(function (m) { return /name is required/.test(m); }), 'blanks only');
  ok(tryProfile('x'.repeat(5000), 'Q').some(function (m) { return /at most 80/.test(m); }), '5,000 characters');
  ok(tryProfile('x'.repeat(81), 'Q').some(function (m) { return /at most 80/.test(m); }), '81 characters');
  ['<b>', '', 'ABCDEFGHI', 'A B', 'Q/1', 'Q"'].forEach(function (p) { ok(tryProfile('Good', p).some(function (m) { return /Quote prefix/.test(m); }), 'prefix ' + JSON.stringify(p)); });
  ok(!E.store.ms_cc1_co, 'nothing may be stored after a refused save');
  var m = tryProfile('  Spaced   Name  ', 'MS-2'); ok(m.some(function (x) { return /Company Profile saved/.test(x); }), m.join('|'));
  eq(E.run('CO.name'), 'Spaced Name'); eq(E.run('CO.quotePrefx'), 'MS-2'); eq(E.run('COMPANIES[0].name'), 'Spaced Name');
  ok(E.store.ms_cc1_co, 'stored');
  tryProfile('x'.repeat(80), 'Q'); eq(E.run('CO.name.length'), 80);
});
t('Q3-13e: a GSTIN that does not look right gets a warning (not a block), a good one none', function () {
  var E = profileEnv();
  E.run('CO.name="Good"; CO.quotePrefx="Q"; CO.gstin="1234"; saveCoProfile();'); E.flush();
  ok(toasts(E).some(function (m) { return /Please check the GSTIN/.test(m); }), toasts(E).join('|'));
  ok(toasts(E).some(function (m) { return /Company Profile saved/.test(m); }), 'saved anyway');
  E.run('__toasts.length=0; CO.gstin="24aaaaa0000a1z5"; saveCoProfile();'); E.flush();
  ok(!toasts(E).some(function (m) { return /GSTIN/.test(m); }), toasts(E).join('|')); eq(E.run('CO.gstin'), '24AAAAA0000A1Z5');
});
t('R2 area-7: Company Profile checks everything in ONE pass, a red line under each bad box, the first bad box gets the cursor; empty boxes are fine', function () {
  var E = profileEnv();
  E.run("var __fx = {}, __foc = [];" +
    "['co-name','co-gst','co-ph','co-em','co-web','co-bank','co-ifsc','co-upi','co-pan','co-pin','co-qpfx','co-maxdisc'].forEach(function (id, i) {" +
    " var kids = [], cl = {}; __fx[id] = { id: id, value: '', _i: i, classList: { add: function (c) { cl[c] = 1; }, remove: function (c) { delete cl[c]; }, contains: function (c) { return !!cl[c]; } }," +
    "  setAttribute: function () {}, removeAttribute: function () {}, addEventListener: function () {}, scrollIntoView: function () {}, focus: function () { __foc.push(id); }," +
    "  parentNode: { appendChild: function (d) { kids.push(d.textContent); __fx[id]._kids = kids; } }, compareDocumentPosition: function (o) { return o._i > this._i ? 4 : 2; } };});" +
    "__fx['co-name'].value = 'Good'; __fx['co-qpfx'].value = 'Q';" +
    "var __gid = document.getElementById; document.getElementById = function (id) { return __fx[id] || __gid.call(document, id); };");
  E.run("__fx['co-ph'].value='abcde'; __fx['co-pin'].value='12ab'; __fx['co-gst'].value='abc123'; __fx['co-em'].value='x'; __fx['co-pan'].value='xx'; __fx['co-ifsc'].value='zz'; __fx['co-upi'].value='nope'; __fx['co-web'].value='not a site'; __fx['co-bank'].value='12';");
  var bad = E.run('coCheckProfile().map(function (b) { return b.el.id; })');
  eq(bad, ['co-gst', 'co-ph', 'co-em', 'co-web', 'co-bank', 'co-ifsc', 'co-upi', 'co-pan', 'co-pin'], 'all nine bad boxes in one pass, in page order');
  E.run('coShowProblems(coCheckProfile())');
  eq(E.run('__foc'), ['co-gst'], 'the first bad box gets the cursor');
  ok(/GSTIN should be 15/.test(E.run("__fx['co-gst']._kids[0]")) && /one @/.test(E.run("__fx['co-upi']._kids[0]")), 'a reason under each box');
  eq(E.run("__fx['co-maxdisc'].classList.contains('is-invalid')"), false, 'an untouched empty Discount limit box is never red');
  E.run("__fx['co-ph'].value='9876543210'; __fx['co-pin'].value='363421'; __fx['co-gst'].value='24AAAAA0000A1Z5'; __fx['co-em'].value='a@b.com'; __fx['co-pan'].value='AAAAA0000A'; __fx['co-ifsc'].value='HDFC0001234'; __fx['co-upi'].value='x@upi'; __fx['co-web'].value='https://www.example.com/a'; __fx['co-bank'].value='1234 5678-9012';");
  eq(E.run('coCheckProfile().length'), 0, 'good values pass (website with scheme and path, account with spaces and hyphens, email with an s)');
  E.run("['co-ph','co-pin','co-gst','co-em','co-pan','co-ifsc','co-upi','co-web','co-bank'].forEach(function (id) { __fx[id].value = ''; });");
  eq(E.run('coCheckProfile().length'), 0, 'every optional box may be empty');
  eq(E.run("__fx['co-name'].value='';coCheckProfile().map(function(b){return b.el.id;})"), ['co-name'], 'the company name is required');
});
t('R2 area-7: Activity log shows the day once as a heading and only the time on each row, status words in Title Case, a plain empty-search sentence', function () {
  var E = profileEnv();
  eq(E.run('_actStatusWords("Q-0007 status draft to void; Lost to won")'), 'Q-0007 status Draft to Void; Lost to Won');
  eq(E.run('_actStatusWords("Settings changed")'), 'Settings changed');
  var w = E.run('_actWhen({ at: "2026-12-09T08:30:00", by: "Asha Admin" }, "")');
  ok(/^\d{2}:\d{2} \u00b7 Asha Admin$/.test(w.rest), w.rest); ok(/09/.test(w.day) && /2026/.test(w.day), w.day);
  var old = E.run('_actWhen({ ts: "09 Dec 2026, 23:12" }, "09 Dec 2026, 23:12")'); eq(old.day, '09 Dec 2026'); eq(old.rest, '23:12');
  E.run('DB.activity = [{ msg: "Settings changed", at: "2026-12-09T08:30:00", by: "A" }, { msg: "Quote Q-1 draft to lost", at: "2026-12-09T09:30:00", by: "A" }]');
  var h = E.run('_actListHtml("")');
  eq((h.match(/fw6 tx-sm mt3 mb2/g) || []).length, 1, 'one day heading for two rows of the same day'); ok(/Draft to Lost/.test(h));
  ok(/No activity matches your search\./.test(E.run('_actListHtml("zzzz")')));
});
function logoEnv() {
  var E = profileEnv();
  E.run("FileReader = function () { var self = this; this.readAsDataURL = function (f) { self.onload({ target: { result: f.__data } }); }; };" +
        "Image = function () { var self = this; Object.defineProperty(this, 'src', { set: function (v) { if (/iVBOR/.test(v)) { self.naturalWidth = self.width = 40; self.naturalHeight = self.height = 20; self.onload(); } else if (/EMPTY/.test(v)) { self.naturalWidth = 0; self.naturalHeight = 0; self.onload(); } else self.onerror(); } }); };" +
        "var __ce = document.createElement; document.createElement = function (t) { var e = __ce.call(document, t); if (t === 'canvas') { e.getContext = function () { return { drawImage: function () {} }; }; e.toDataURL = function () { return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg=='; }; } return e; };");
  return E;
}
t('Q3-13e: a logo is accepted only after it decodes to a real picture with width and height', function () {
  var E = logoEnv();
  function upload(type, data) { E.run('__toasts.length=0; CO.logoData=""; uploadLogo({ files: [{ type: ' + JSON.stringify(type) + ', size: 100, __data: ' + JSON.stringify(data) + ' }] });'); return E.run('CO.logoData'); }
  ok(upload('image/png', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==').indexOf('data:image/png;base64,') === 0, 'a real PNG is accepted (and re-drawn as PNG)');
  eq(upload('image/png', 'data:image/png;base64,SGVsbG8gdGhpcyBpcyBqdXN0IHRleHQ='), '', 'a text file renamed .png');
  ok(toasts(E).some(function (m) { return /could not be read as an image/.test(m); }), toasts(E).join('|'));
  eq(upload('image/png', 'data:image/png;base64,EMPTY'), '', 'decodes but has no width / height');
  ok(toasts(E).some(function (m) { return /no width or height/.test(m); }), toasts(E).join('|'));
  eq(upload('text/plain', 'data:text/plain;base64,SGk='), '', 'not an image type'); ok(toasts(E).some(function (m) { return /image file/.test(m); }));
  eq(upload('image/svg+xml', 'data:image/svg+xml;base64,PHN2Zy8+'), '', 'an svg that does not decode here is refused as well');
});
t('Q3-13e: the profile page hints say what is true (SVG is converted)', function () {
  var E = profileEnv(); var h = E.run('rProfile()');
  ok(/PNG, JPG, WebP; SVG is converted/.test(h), 'upload label'); ok(!/PNG, JPG, SVG/.test(h), 'old text'); ok(/an SVG is converted to PNG/.test(h), 'tip');
});
t('Q3-13f: archiving a company remembers its users; Restore gives them access again', function () {
  var E = fresh();
  E.run('go = function () {}; persistDB = function () { return true; }; persistCO = function () { return true; }; switchCompany = function () {};');
  asUser(E, 'ua');
  E.run('removeCompany("c2")'); E.field('rc-confirm', 'Beta Power'); E.run('moOk()');
  eq(E.run('COMPANIES[1].archived'), true);
  eq(E.run('USERS.filter(function(u){return u.companyIds.indexOf("c2")>=0;}).length'), 0, 'removed from the users');
  eq(E.run('COMPANIES[1].archivedMembers.slice().sort()'), ['um', 'uu']);
  E.run('__toasts.length=0; restoreCompany("c2")');
  eq(E.run('COMPANIES[1].archived'), false); ok(!E.run('("archivedMembers" in COMPANIES[1])'), 'marker cleared');
  eq(E.run('USERS.filter(function(u){return u.companyIds.indexOf("c2")>=0;}).map(function(u){return u.id;}).sort()'), ['um', 'uu']);
  ok(toasts(E).some(function (m) { return /2 users got access again/.test(m); }), toasts(E).join('|'));
  ok(JSON.parse(E.store.ms_users).filter(function (u) { return u.companyIds.indexOf('c2') >= 0; }).length === 2, 'users saved');
  // a deleted user is simply skipped
  E.run('removeCompany("c2")'); E.field('rc-confirm', 'Beta Power'); E.run('moOk()');
  E.run('USERS = USERS.filter(function(u){return u.id !== "uu";}); __toasts.length=0; restoreCompany("c2")');
  eq(E.run('USERS.filter(function(u){return u.companyIds.indexOf("c2")>=0;}).map(function(u){return u.id;})'), ['um']);
});
t('Q3-13f: a "last company" that does not exist any more is forgotten', function () {
  var E = fresh();
  E.store.ms_last_company = 'ghost'; E.run('_loadCompanies()'); ok(E.store.ms_last_company === undefined, 'stale value kept');
  E.store.ms_last_company = 'c2'; E.run('_loadCompanies()'); eq(E.store.ms_last_company, 'c2');
  E.store.ms_last_company = 'c3'; E.run('_loadCompanies()'); ok(E.store.ms_last_company === undefined, 'an archived company is not a valid last company');
});
t('Q3-12: valid JSON with null / number entries loads and EVERY page renders (dashboard, quotes, masters, price, pricelist, customers, purchase)', function () {
  var E = makeEnv();
  E.run('COMPANIES=[{id:"c1",name:"A"}]; CURRENT_COMPANY_ID="c1"; CURRENT_USER={id:"u",role:"admin",companyIds:["c1"]}; go=go; __toasts.length=0;');
  E.store.ms_cc1_db = JSON.stringify({
    brands: [null, 5, {}, { id: 'b1', n: 'Brand', cat: 'Primary', on: 1 }], products: [null, { id: 'p1', n: 'Prod', cat: 'AC', unit: 'Nos', on: 1 }, 'x'],
    boms: [null, { id: 't1', n: 'T', cat: 'DCDB', items: [null, { pid: 'p1', bid: 'b1', qty: 1 }] }],
    customers: [null, { id: 'c1', name: 'Cust' }], quotes: [null, 3, { id: 1, qno: 'Q-1', customer: 'Cust', status: 'draft', boms: [null, { name: 'B', items: [null, { pid: 'p1', bid: 'b1', qty: 1, rate: 5 }] }], final: 10 }],
    purchases: [null], pricelists: [null], activity: [null, 2], prices: { b1_p1: 5 }, _v: 2, _savedAt: 'T0'
  });
  E.run('restoreDB()');
  eq(E.run('DB.brands.length'), 1); eq(E.run('DB.quotes.length'), 1);
  ['dash', 'quotes', 'purchase', 'price', 'masters', 'pricelist', 'customers', 'companies', 'settings'].forEach(function (pg) {
    E.reg.cnt = E.reg.cnt || { innerHTML: '' };
    try { E.run('go(' + JSON.stringify(pg) + ')'); } catch (e) { throw new Error('page ' + pg + ' does not render: ' + e.message); }
  });
  ['brands', 'cats', 'products', 'units', 'boms'].forEach(function (tab) { E.run('mTab = ' + JSON.stringify(tab) + '; rMasters()'); });
});


if (failed.length) {
  console.log('company-access.test.js: ' + pass + ' passed, ' + failed.length + ' FAILED');
  failed.forEach(function (f) { console.log('  FAIL ' + f); });
  process.exit(1);
}
console.log('company-access.test.js: ' + pass + ' passed, 0 failed');
