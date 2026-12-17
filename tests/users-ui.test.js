#!/usr/bin/env node
/* Users and Companies in server mode (P3B-Users): the mock API's rules (real HTTP) and the screens in js/session.js + js/app.js (real scripts in a vm
   context with a small stub browser, real fetch against tools/mock-api.js).
   Plain Node:   node tests/users-ui.test.js
   Covered
     API rules   admin only (manager / user / anonymous refused), create (validation, hostile names, duplicates, exists_in_auth then link_existing),
                 last active admin (409), nobody changes their own role or deactivates themself (400), deactivate blocks login and ends the session,
                 reset password flow, company membership scoping (user sees only theirs, admin sees all, switch to a foreign company 403),
                 company create / rename / duplicate / archive / restore (member list kept) / last active company, a company in use by nobody left
     Screens     page + menus per role, the user table (status, last sign-in, hostile text), add dialog (generated password, shown once, copy,
                 removed from the page when the dialog closes, never in logs / storage), link existing login, edit role + companies (locks for self and
                 the only admin), server sentences shown inline, deactivate / reactivate, reset password, companies page (add, rename, archive,
                 restore, archive the open company), switcher per role with the role badge, stale tab (409 company changed), no-company sign-in,
                 "No account yet?" note, server down, local mode unchanged */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var nodeCrypto = require('crypto');
var L = require('./lib-mock.js');
var ROOT = path.join(__dirname, '..');

setTimeout(function () { console.log('users-ui.test.js: TIMED OUT after 180 s (a hung request?)'); process.exit(1); }, 180000).unref();
var pass = 0, failed = [], cases = [];
function t(name, fn) { cases.push({ name: name, fn: fn }); }
function where() { var l = (new Error().stack || '').split('\n').filter(function (x) { return x.indexOf('users-ui.test.js') >= 0 && x.indexOf('where') < 0 && x.indexOf(' ok ') < 0 && x.indexOf(' eq ') < 0; })[0] || ''; var m = /users-ui\.test\.js:(\d+)/.exec(l); return m ? ' (line ' + m[1] + ')' : ''; }
function ok(c, m) { if (!c) throw new Error((m || 'assertion failed') + where()); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'not equal') + where() + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b)); }
var realSetTimeout = setTimeout, realClearTimeout = clearTimeout;
function waitFor(cond, what, ms) {
  var t0 = Date.now();
  return new Promise(function (res, rej) {
    (function tick() {
      var v; try { v = cond(); } catch (e) { v = false; }
      if (v) return res(v);
      if (Date.now() - t0 > (ms || 4000)) return rej(new Error('timed out waiting for ' + what));
      realSetTimeout(tick, 15);
    })();
  });
}
function quiet(ms) { return new Promise(function (r) { realSetTimeout(r, ms || 60); }); }

var base, MOCK;
function api(who) { return L.login(base, who); }
function mockPost(p, body) { return fetch(base + '/api/_mock/' + p, { method: 'POST', body: JSON.stringify(body || {}) }); }
function userRow(email) { return MOCK.state().users.filter(function (u) { return u.email === email; })[0]; }
function newClient(email, pw) { var c = L.makeClient(base); return c.loginWith(email, pw).then(function (r) { c.last = r; return c; }); }

/* ── stub browser (same idea as tests/login-ui.test.js; the stub also reads checked / value / disabled / selected from the markup) ── */
function decodeAttr(v) { return String(v).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
function makeEnv() {
  var reg = {}, timers = [], store = {}, logs = [];
  function makeEl(id, tag) {
    var attrs = {};
    var el = {
      id: id || '', value: '', checked: false, disabled: false, className: '', title: '', type: '', tagName: String(tag || 'div').toUpperCase(),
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
    var html = '', text = '';
    Object.defineProperty(el, 'textContent', { get: function () { return text; }, set: function (v) { text = v == null ? '' : String(v); if (text === '') html = ''; }, enumerable: true });   /* like a DOM: textContent = '' removes the children */
    Object.defineProperty(el, 'innerHTML', {
      get: function () { return html; },
      set: function (v) {
        html = v == null ? '' : String(v);
        var re = /<([a-z0-9]+)\b[^>]*?\sid="([^"]+)"[^>]*>/gi, m;      /* ids written by a renderer become elements, fresh like a real re-render */
        while ((m = re.exec(html))) {
          var e = makeEl(m[2], m[1]); reg[m[2]] = e;
          if (/\shidden(\s|>|=|\/)/.test(m[0])) e.setAttribute('hidden', '');
          if (/\schecked(\s|>|=|\/)/.test(m[0])) e.checked = true;
          if (/\sdisabled(\s|>|=|\/)/.test(m[0])) e.disabled = true;
          var ty = /\stype="([^"]+)"/.exec(m[0]); if (ty) e.type = ty[1];
          var vv = /\svalue="([^"]*)"/.exec(m[0]); if (vv) e.value = decodeAttr(vv[1]);
          var ds = /\sstyle="([^"]*)"/.exec(m[0]); if (ds && /display:\s*none/.test(ds[1])) e.style.display = 'none';
        }
        var sr = /<select\b[^>]*\sid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/gi, sm;
        while ((sm = sr.exec(html))) {
          var sel = /<option\b[^>]*value="([^"]*)"[^>]*\sselected/i.exec(sm[2]) || /<option\b[^>]*value="([^"]*)"/i.exec(sm[2]);
          if (sel && reg[sm[1]]) reg[sm[1]].value = decodeAttr(sel[1]);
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
  var clip = [];
  var sandbox = {
    console: { log: function (x) { logs.push(String(x)); }, warn: function (x) { logs.push(String(x)); }, error: function (x) { logs.push(String(x)); }, info: function (x) { logs.push(String(x)); } },
    document: doc,
    localStorage: {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; },
      key: function (i) { return Object.keys(store)[i] || null; }, get length() { return Object.keys(store).length; }
    },
    location: { hostname: 'example.test', href: 'http://example.test/', search: '', hash: '', reload: function () { sandbox.__reloads++; } },
    navigator: { userAgent: 'node', clipboard: { writeText: function (s) { clip.push(s); return Promise.resolve(); } } },
    setTimeout: function (fn) { timers.push(fn); return timers.length; }, clearTimeout: function () {},
    setInterval: function () { return 1; }, clearInterval: function () {},
    requestAnimationFrame: function (f) { timers.push(f); return 1; },
    getComputedStyle: function () { return { display: 'block' }; },
    Image: function () { return {}; }, FileReader: function () { return {}; },
    URL: { createObjectURL: function () { return 'blob:x'; }, revokeObjectURL: function () {} },
    Blob: function () {}, HTMLElement: function () {}, MutationObserver: undefined, open: null,
    crypto: nodeCrypto.webcrypto,
    __storeAutoInit: false, __reloads: 0, __confirms: [], __answer: true, addEventListener: function () {}, removeEventListener: function () {}
  };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
  sandbox.askConfirm = function (m, o, y, n) { if (typeof o === 'function') { n = y; y = o; } sandbox.__confirms.push(String(m)); if (sandbox.__answer) { if (y) y(); } else if (n) n(); };
  sandbox.askPrompt = function (m, d, o, v) { if (typeof o === 'function') v = o; if (v) v(''); };
  var ctx = vm.createContext(sandbox);
  ['safe.js', 'dialogs.js', 'templates-safe.js', 'store-utils.js', 'validate.js', 'totals.js', 'sales-utils.js', 'store.js', 'search-match.js', 'app.js',
   'storage.js', 'masters.js', 'pricelist.js', 'customers.js', 'session.js', 'shell.js'].forEach(function (f) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f });
  });
  sandbox.askConfirm = function (m, o, y, n) { if (typeof o === 'function') { n = y; y = o; } sandbox.__confirms.push(String(m)); if (sandbox.__answer) { if (y) y(); } else if (n) n(); };   /* dialogs.js defined the real one: the test answers instead */
  reserve(['mo', 'mo-h', 'mo-b', 'mo-f', 'mo-ok', 'cnt', 'user-menu', 'co-dd', 'toast-container', 'breadcrumb', 'recent-dd',
           'tbt', 'tbs', 'tbar-acts', 'tbar-wrap', 'hd-company-name', 'hd-user-name', 'hd-user-role', 'hd-user-avatar', 'app']);
  var jf = L.jarFetch(), seen = [];
  sandbox.__fetch = function (u, i) { seen.push({ url: u, method: i && i.method, headers: i && i.headers, body: i && i.body }); return jf(u, i); };
  sandbox.__st = realSetTimeout; sandbox.__ct = realClearTimeout; sandbox.__AC = AbortController;
  var E = {
    ctx: ctx, reg: reg, store: store, doc: doc, seen: seen, jar: jf, logs: logs, clip: clip,
    run: function (code) { return vm.runInContext(code, ctx); },
    field: function (id, value) { reserve([id]); reg[id].value = value; },
    tick: function (id, on) { reserve([id]); reg[id].checked = on !== false; },
    html: function (id) { return reg[id] ? reg[id].innerHTML : ''; },
    text: function (id) { return reg[id] ? reg[id].textContent : ''; },
    toasts: function () { return E.run('__toasts.slice()'); },
    dlg: function () { return E.html('mo-b'); },
    everything: function () { return Object.keys(reg).map(function (k) { return k + '|' + reg[k].value + '|' + reg[k].textContent + '|' + reg[k].innerHTML; }).join('\n') + '\n' + Object.keys(store).map(function (k) { return k + '=' + store[k]; }).join('\n') + '\n' + logs.join('\n'); },
    server: function (apiBase) {
      sandbox.__base = apiBase || (base + '/api');
      E.run('Store.reset(); Store.init({ mode: "server", apiBase: __base, fetch: __fetch, setTimeout: __st, clearTimeout: __ct, AbortController: __AC, retryDelay: 0 }); Store.hubSettle();');
    }
  };
  /* pages re-render in the stub the way go() does in the browser; every dialog and toast is recorded */
  E.run('var __toasts = [], __pages = []; toast = function (m) { __toasts.push(String(m)); };'
    + ' go = function (p) { PAGE = p; __pages.push(p); if (p === "users") document.getElementById("cnt").innerHTML = rManageUsers(); if (p === "companies") document.getElementById("cnt").innerHTML = rManageCompanies(); };'
    + ' checkDraftRestore = checkDraftRestore;');
  return E;
}
function serverEnv() { var E = makeEnv(); E.server(); E.run('wireServerSession()'); return E; }
function signInWith(E, email, password) {
  E.run('showLoginScreen()');
  E.field('sl-email', email); E.field('sl-pass', password);
  E.run('doServerLogin()');
  return waitFor(function () { return E.run('CURRENT_USER') !== null; }, 'login of ' + email);
}
function signIn(E, who) { return signInWith(E, L.ACCOUNTS[who].email, L.ACCOUNTS[who].password); }
function openUsers(E) { E.run('go("users")'); return waitFor(function () { return /manager@mock\.test/.test(E.html('srv-users')); }, 'user list'); }
function openCompanies(E) { E.run('go("companies")'); return waitFor(function () { return /company-card/.test(E.html('srv-companies')); }, 'company list'); }
function settle(E, cond, what) { return waitFor(cond, what); }

/* ====================================================================== */
/* API rules                                                              */
/* ====================================================================== */
t('API: users and company management are admin only (manager, user and anonymous refused, with the real sentence); no password ever in a list; the list has the contract fields only', function () {
  var anon = L.makeClient(base);
  return Promise.all([anon.req('GET', 'users', undefined, { noCompany: true }), api('manager'), api('user')]).then(function (rs) {
    eq(rs[0].status, 401);
    return Promise.all([rs[1], rs[2]].map(function (c) {
      return Promise.all([c.req('GET', 'users'), c.req('POST', 'users', { email: 'x@mock.test', role: 'user', companies: [1], password: 'abcdefgh1' }), c.req('PATCH', 'users/' + userRow('user@mock.test').id, { role: 'admin' }),
        c.req('POST', 'users/' + userRow('user@mock.test').id + '/reset-password', { password: 'abcdefgh1' }), c.req('POST', 'companies', { name: 'Evil Co' }), c.req('PATCH', 'companies/1', { is_active: false })]);
    }));
  }).then(function (all) {
    all.forEach(function (rs, who) { rs.forEach(function (r, i) { eq(r.status, 403, (who ? 'user' : 'manager') + ' call #' + i); eq(r.body.error, 'Only an administrator can do that.'); }); });
    eq(userRow('user@mock.test').role, 'user'); eq(MOCK.state().companies.length, 2);
    return api('admin');
  }).then(function (a) { return a.req('GET', 'users'); }).then(function (r) {
    eq(r.status, 200); ok(!/password/i.test(r.text.replace(/must_change_password/g, "")), 'password in the list');
    eq(Object.keys(r.body[0]).sort(), ['companies', 'created_at', 'email', 'full_name', 'id', 'is_active', 'must_change_password', 'role'], 'the real list has no last_sign_in_at (it does say who has not chosen their own password yet)');
  });
});
t('API: sign-in rules - X-Requested-With needed, JSON only (415), email shape, throttle counts attempts and a success clears it, 429 text and Retry-After, shared profile shape', function () {
  var c = L.makeClient(base), plain = function (extra, body, ctype) {
    var h = Object.assign({ 'Accept': 'application/json' }, extra); h['Content-Type'] = ctype || 'application/json';
    return fetch(base + '/api/auth/login', { method: 'POST', headers: h, body: body === undefined ? JSON.stringify(L.ACCOUNTS.admin) : body });
  };
  return plain({}).then(function (r) {
    eq(r.status, 403, 'no X-Requested-With = refused, sign-in included');
    return plain({ 'X-Requested-With': 'XMLHttpRequest' }, 'email=a&password=b', 'application/x-www-form-urlencoded');
  }).then(function (r) {
    eq(r.status, 415);
    return c.req('POST', 'auth/login', { email: 'nope', password: 'x' }, { noCompany: true });
  }).then(function (r) {
    eq(r.status, 400); eq(r.body.fields.email, 'Enter a valid email address');
    return c.req('POST', 'auth/login', { email: 'user@mock.test', password: '' }, { noCompany: true });
  }).then(function (r) {
    eq(r.status, 400); eq(r.body.error, 'Enter your password');
    return c.login('user');
  }).then(function (r) {
    eq(r.status, 200); eq(Object.keys(r.body).sort(), ['active_company_id', 'can_see_cost', 'csrf_token', 'email', 'full_name', 'id', 'must_change_password', 'name', 'permissions', 'role']);
    eq(r.body.permissions, ['view', 'quote']); eq(r.body.name, 'Uma User');
    var bad = function () { return c.req('POST', 'auth/login', { email: 'manager@mock.test', password: 'wrong-wrong-1' }, { noCompany: true }); };
    return bad().then(bad).then(bad).then(bad);                                     // 4 failures
  }).then(function () {
    return c.req('POST', 'auth/login', L.ACCOUNTS.manager, { noCompany: true });  // the 5th attempt is the right one: allowed, and it clears the counter
  }).then(function (r) {
    eq(r.status, 200);
    var bad = function () { return c.req('POST', 'auth/login', { email: 'manager@mock.test', password: 'wrong-wrong-1' }, { noCompany: true }); };
    return bad().then(bad).then(bad).then(bad).then(bad);                           // 5 more failures, still not throttled before the 6th
  }).then(function (r) {
    eq(r.status, 401);
    return c.req('POST', 'auth/login', L.ACCOUNTS.manager, { noCompany: true });
  }).then(function (r) {
    eq(r.status, 429); eq(r.body.error, 'Too many sign-in attempts. Try again in 15 minutes.'); eq(r.headers.get('retry-after'), '900');
  });
});
t('API: create user - validation (fields), hostile names refused, any email that Auth knows asks first (exists_in_auth), link_existing keeps the old password, a person with access answers exists', function () {
  var a;
  return api('admin').then(function (c) {
    a = c;
    return Promise.all([
      a.req('POST', 'users', { email: 'bad', role: 'user', companies: [1], password: 'abcdefgh1' }),
      a.req('POST', 'users', { email: 'n1@mock.test', role: 'boss', companies: [1], password: 'abcdefgh1' }),
      a.req('POST', 'users', { email: 'n1@mock.test', role: 'user', companies: [], password: 'abcdefgh1' }),
      a.req('POST', 'users', { email: 'n1@mock.test', role: 'user', companies: [99], password: 'abcdefgh1' }),
      a.req('POST', 'users', { email: 'n1@mock.test', role: 'user', companies: [1], password: 'short' }),
      a.req('POST', 'users', { email: 'n1@mock.test', role: 'user', companies: [1], password: 'x'.repeat(73) }),
      a.req('POST', 'users', { email: 'n1@mock.test', role: 'user', companies: [1], password: 'abcdefgh1', full_name: '<img src=x onerror=1>' }),
      a.req('POST', 'users', { email: 'n1@mock.test', role: 'user', companies: [1], password: 'abcdefgh1', surprise: 1 })
    ]);
  }).then(function (rs) {
    rs.forEach(function (r, i) { eq(r.status, 400, 'case ' + i + ' ' + r.text); });
    ok(rs[0].body.fields.email && rs[1].body.fields.role && rs[2].body.fields.companies && rs[4].body.fields.password && rs[5].body.fields.password && /cannot contain/.test(rs[6].body.fields.full_name), 'fields');
    ok(/does not exist/.test(rs[3].body.error)); ok(/Not allowed here: surprise/.test(rs[7].body.error));
    eq(MOCK.state().users.length, 4, 'nothing created by a refused call');
    return a.req('POST', 'users', { email: 'N1@Mock.test', role: 'manager', companies: [1, 2], password: 'abcdefgh1', full_name: 'New One' });
  }).then(function (r) {
    eq(r.status, 201); eq(r.body.email, 'n1@mock.test', 'email is lower-cased'); ok(!/password/i.test(r.text.replace(/must_change_password/g, ""))); eq(r.body.companies, [1, 2]);
    return a.req('POST', 'users', { email: 'n1@mock.test', role: 'user', companies: [1], password: 'abcdefgh1' });
  }).then(function (r) {
    eq(r.status, 409); eq(r.body.code, 'exists_in_auth', 'Auth knows the person already');
    return a.req('POST', 'users', { email: 'n1@mock.test', role: 'user', companies: [1], link_existing: true });
  }).then(function (r) {
    eq(r.status, 409); eq(r.body.code, 'exists'); eq(r.body.error, 'That person already has Box Estimator access.');
    return a.req('POST', 'users', { email: 'elsewhere@mock.test', role: 'user', companies: [1], password: 'my-own-typed-pass' });
  }).then(function (r) {
    eq(r.status, 409); eq(r.body.code, 'exists_in_auth', 'the typed password is NOT used for an existing login');
    eq(userRow('elsewhere@mock.test'), undefined, 'nothing created yet');
    return a.req('POST', 'users', { email: 'elsewhere@mock.test', role: 'user', companies: [1], link_existing: true });
  }).then(function (r) {
    eq(r.status, 201);
    return Promise.all([newClient('elsewhere@mock.test', 'mock-elsewhere-pass-1'), newClient('elsewhere@mock.test', 'my-own-typed-pass')]);
  }).then(function (cs) { eq(cs[0].last.status, 200, 'signs in with the existing password'); eq(cs[1].last.status, 401); });
});
t('API: nobody demotes or deactivates themself (400, the real sentence); one admin may change the other; the last-admin trigger rule as a function', function () {
  var a, aid = userRow('admin@mock.test').id, mid = userRow('manager@mock.test').id;
  return api('admin').then(function (c) {
    a = c;
    return Promise.all([a.req('PATCH', 'users/' + aid, { role: 'manager' }), a.req('PATCH', 'users/' + aid, { is_active: false })]);
  }).then(function (rs) {
    eq(rs[0].status, 400); eq(rs[0].body.error, 'You cannot remove your own administrator access.'); eq(rs[1].status, 400);
    eq(userRow('admin@mock.test').role, 'admin'); eq(userRow('admin@mock.test').is_active, true);
    return a.req('PATCH', 'users/' + mid, { role: 'admin' });                     // two admins now
  }).then(function (r) {
    eq(r.status, 200);
    return Promise.all([a.req('PATCH', 'users/' + aid, { role: 'user' }), a.req('PATCH', 'users/' + aid, { is_active: false }), a.req('PATCH', 'users/' + aid, { role: 'admin' })]);
  }).then(function (rs) {
    eq(rs[0].status, 400, 'own role'); eq(rs[1].status, 400, 'self deactivate'); eq(rs[2].status, 200, 'setting your own role to the one you have is no change');
    eq(userRow('admin@mock.test').role, 'admin');
    return a.req('PATCH', 'users/' + mid, { role: 'user' });                      // one admin demotes the other: allowed
  }).then(function (r) {
    eq(r.status, 200);
    return a.req('PATCH', 'users/' + aid, { full_name: 'Asha A. Admin', companies: [1, 2] });   // own name / companies are fine
  }).then(function (r) {
    eq(r.status, 200); eq(userRow('admin@mock.test').full_name, 'Asha A. Admin');
    // the database trigger (profiles_keep_an_admin) as the mock models it: a rule that no single admin's call can reach (the caller is an active admin)
    var lose = require(path.join(ROOT, 'tools', 'mock', 'users.js')).losesLastAdmin;
    var us = [{ id: 'a', role: 'admin', is_active: true }, { id: 'b', role: 'admin', is_active: true }, { id: 'c', role: 'user', is_active: true }];
    eq(lose(us, us[0], 'user', true), false, 'another admin remains'); eq(lose(us, us[0], 'admin', false), false);
    us[1].is_active = false;
    eq(lose(us, us[0], 'user', true), true, 'demoting the only active admin'); eq(lose(us, us[0], 'admin', false), true, 'deactivating the only active admin');
    eq(lose(us, us[0], 'admin', true), false, 'no change'); eq(lose(us, us[2], 'user', false), false, 'not an admin');
  });
});
t('API: patch - validation sentences, an empty body, unknown key/user/company; the profile change stays when the company list is refused (two steps)', function () {
  var uid = userRow('user@mock.test').id, a, ghost = '00000000-0000-4000-8000-000000000000';
  return api('admin').then(function (c) {
    a = c;
    return Promise.all([a.req('PATCH', 'users/' + uid, { role: 'boss' }), a.req('PATCH', 'users/' + uid, {}), a.req('PATCH', 'users/' + uid, { companies: [7] }),
      a.req('PATCH', 'users/' + uid, { is_active: 'no' }), a.req('PATCH', 'users/' + uid, { password: 'x' }), a.req('PATCH', 'users/' + ghost, { role: 'user' }),
      a.req('PATCH', 'users/' + uid, { full_name: 'A"B' }), a.req('PATCH', 'users/' + ghost, { companies: [1] }), a.req('PATCH', 'users/not-an-id', { role: 'user' })]);
  }).then(function (rs) {
    eq(rs.map(function (r) { return r.status; }), [400, 400, 400, 400, 400, 404, 400, 404, 400]);
    eq(rs[0].body.error, 'Role must be one of: admin, manager, user'); eq(rs[1].body.error, 'Nothing to update'); eq(rs[2].body.error, 'One of those companies does not exist.');
    eq(rs[5].body.error, 'No such user'); eq(rs[7].body.error, 'That login has no Box Estimator access yet.');
    eq(userRow('user@mock.test').companies, [1]);
    return a.req('PATCH', 'users/' + uid, { full_name: 'Uma Renamed', companies: [9] });
  }).then(function (r) {
    eq(r.status, 400); eq(userRow('user@mock.test').full_name, 'Uma Renamed', 'step one (profile) was written before step two (companies) failed');
    return a.req('PATCH', 'users/' + uid, { companies: [] });
  }).then(function (r) { eq(r.status, 200, 'the database allows a login with no company'); eq(userRow('user@mock.test').companies, []); });
});
t('API: deactivate blocks sign-in and ends the open session (same vague 401); reactivate restores it; the member list stays', function () {
  var a, u;
  return Promise.all([api('admin'), api('user')]).then(function (cs) {
    a = cs[0]; u = cs[1];
    return u.req('GET', 'bootstrap', undefined, { noCompany: true });
  }).then(function (r) {
    eq(r.status, 200);
    return a.req('PATCH', 'users/' + userRow('user@mock.test').id, { is_active: false });
  }).then(function (r) {
    eq(r.status, 200);
    return Promise.all([u.req('GET', 'customers'), newClient('user@mock.test', L.ACCOUNTS.user.password)]);
  }).then(function (rs) {
    eq(rs[0].status, 401, 'open session ended'); eq(rs[1].last.status, 401); eq(rs[1].last.body.error, 'Incorrect email or password', 'vague answer');
    eq(userRow('user@mock.test').companies, [1]);
    return a.req('PATCH', 'users/' + userRow('user@mock.test').id, { is_active: true });
  }).then(function () { return newClient('user@mock.test', L.ACCOUNTS.user.password); }).then(function (c) { eq(c.last.status, 200); });
});
t('API: reset password - 8 to 72 characters, new password works, old does not, never in a list or the audit rows, unknown user 404', function () {
  var a, uid = userRow('user@mock.test').id;
  return api('admin').then(function (c) {
    a = c;
    return Promise.all([a.req('POST', 'users/' + uid + '/reset-password', { password: 'short' }), a.req('POST', 'users/' + uid + '/reset-password', { password: 'y'.repeat(73) })]);
  }).then(function (rs) {
    eq(rs[0].status, 400); eq(rs[0].body.error, 'The new password must be 8 to 72 characters'); eq(rs[1].status, 400);
    return a.req('POST', 'users/' + uid + '/reset-password', { password: 'Fresh-Temp-Pass-9' });
  }).then(function (r) {
    eq(r.status, 200); ok(!/Fresh-Temp/.test(r.text));
    return Promise.all([newClient('user@mock.test', L.ACCOUNTS.user.password), newClient('user@mock.test', 'Fresh-Temp-Pass-9'), a.req('GET', 'users')]);
  }).then(function (rs) {
    eq(rs[0].last.status, 401); eq(rs[1].last.status, 200); ok(!/Fresh-Temp/.test(rs[2].text));
    ok(!/Fresh-Temp/.test(JSON.stringify(MOCK.state().audit)), 'password in the audit log');
    ok(MOCK.state().audit.some(function (x) { return x.action === 'reset_password'; }), 'reset is audited');
    return a.req('POST', 'users/00000000-0000-4000-8000-000000000000/reset-password', { password: 'Fresh-Temp-Pass-9' });
  }).then(function (r) { eq(r.status, 404); eq(r.body.error, 'No such user'); });
});
t('API: company membership - the shape {active, companies:[{id,name,is_active,archived,role}], can_manage}; user sees only theirs, manager both, admin all; a foreign company 403; data stays per company after a switch', function () {
  var a, u, m;
  return Promise.all([api('admin'), api('user'), api('manager')]).then(function (cs) {
    a = cs[0]; u = cs[1]; m = cs[2];
    return Promise.all([u.req('GET', 'companies'), m.req('GET', 'companies'), a.req('GET', 'companies')]);
  }).then(function (rs) {
    eq(rs[0].body.companies, [{ id: 1, name: 'Mock Solar Pvt Ltd', is_active: true, archived: false, role: 'user' }]);
    eq(rs[1].body.companies.length, 2); eq(rs[2].body.companies.length, 2); eq(rs[2].body.can_manage, true); eq(rs[0].body.can_manage, false);
    eq(rs[2].body.companies[1].role, 'admin'); eq(rs[1].body.companies[1].role, 'manager');
    return u.req('POST', 'companies/switch', { company_id: 2 });
  }).then(function (r) {
    eq(r.status, 403); eq(r.body.error, 'You do not have access to that company.');
    return u.req('GET', 'customers').then(function (c1) { eq(c1.status, 200); });
  }).then(function () {
    return a.req('POST', 'customers', { name: 'Only In One' });
  }).then(function (r) {
    eq(r.status, 201);
    return a.req('GET', 'customers').then(function (list) {
      ok(JSON.stringify(list.body).indexOf('Only In One') >= 0, 'created in company 1');
      return a.req('POST', 'companies/switch', { company_id: 2 });
    });
  }).then(function (r) {
    eq(r.status, 200); eq(r.body.active, 2); a.setCompany(2);
    return a.req('GET', 'customers');
  }).then(function (list) {
    ok(JSON.stringify(list.body).indexOf('Only In One') < 0, 'company 2 must not see the customer of company 1');
    return a.req('GET', 'customers', undefined, { noCompany: true, headers: { 'X-Estimator-Company': '1' } });
  }).then(function (r) { eq(r.status, 409); eq(r.body.code, 'company_changed'); });
});
t('API: companies - create (empty), duplicate / hostile / empty names refused, rename, archive keeps the members, an archived company opens read-only (permissions drop, writes 403), restore, last active company stays', function () {
  var a, u;
  return api('admin').then(function (c) {
    a = c;
    return Promise.all([a.req('POST', 'companies', { name: '  mock power co ' }), a.req('POST', 'companies', { name: 'A<b>' }), a.req('POST', 'companies', { name: '' }), a.req('POST', 'companies', { name: 'X', tagline: 'no' }), a.req('PATCH', 'companies/2', {}), a.req('PATCH', 'companies/2', { name: 'Z', expected_updated_at: 'x' }), a.req('PATCH', 'companies/9', { name: 'Z' })]);
  }).then(function (rs) {
    eq(rs[0].status, 409); eq(rs[0].body.code, 'exists'); eq(rs[0].body.error, 'A company with that name already exists.'); eq(rs[1].status, 400); eq(rs[2].status, 400); eq(rs[3].status, 400);
    eq(rs[4].body.error, 'Nothing to update'); eq(rs[5].status, 400, 'no lock on companies'); eq(rs[6].status, 404); eq(rs[6].body.error, 'No such company');
    return a.req('POST', 'companies', { name: 'Third Co' });
  }).then(function (r) {
    eq(r.status, 201); eq(r.body.created, 3); eq(r.body.companies.length, 3);
    return a.req('PATCH', 'companies/3', { name: 'Mock Solar Pvt Ltd' });
  }).then(function (r) {
    eq(r.status, 409);
    return a.req('PATCH', 'companies/3', { name: 'Third Renamed' });
  }).then(function (r) {
    eq(r.status, 200); eq(r.body.companies.filter(function (c) { return c.id === 3; })[0].name, 'Third Renamed');
    return api('user');
  }).then(function (uc) {
    u = uc;
    return a.req('PATCH', 'companies/1', { is_active: false });
  }).then(function (r) {
    eq(r.status, 200); eq(r.body.companies.filter(function (c) { return c.id === 1; })[0].archived, true);
    eq(userRow('user@mock.test').companies, [1], 'member list kept');
    return Promise.all([u.req('GET', 'auth/me'), u.req('POST', 'customers', { name: 'Nope' }), u.req('GET', 'customers'), api('manager')]);
  }).then(function (rs) {
    eq(rs[0].body.permissions, ['view'], 'an archived company drops quote'); eq(rs[1].status, 403); eq(rs[1].body.error, 'This company is archived. It can be viewed but not changed.'); eq(rs[2].status, 200, 'it can still be read');
    return rs[3].req('POST', 'companies/switch', { company_id: 1 });
  }).then(function (r) {
    eq(r.status, 200, 'an archived company may be opened'); eq(r.body.active, 1);
    return a.req('GET', 'auth/me');
  }).then(function (r) {
    eq(r.body.permissions, ['view', 'view_cost', 'manage_users', 'delete_company'], 'the admin is in the archived company too (their active company)');
    return a.req('PATCH', 'companies/1', { is_active: true });
  }).then(function (r) {
    eq(r.status, 200);
    return Promise.all([u.req('GET', 'auth/me'), a.req('GET', 'auth/me')]);
  }).then(function (rs) {
    eq(rs[0].body.permissions, ['view', 'quote']); eq(rs[1].body.permissions.length, 9, 'restore brings the permissions back');
    return a.req('PATCH', 'companies/2', { is_active: false });
  }).then(function () { return a.req('PATCH', 'companies/3', { is_active: false }); }).then(function () { return a.req('PATCH', 'companies/1', { is_active: false }); }).then(function (r) {
    eq(r.status, 409); eq(r.body.code, 'last_company'); eq(r.body.error, 'This is the last active company. Create or restore another one before archiving it.');
    eq(MOCK.state().companies.filter(function (c) { return c.is_active; }).length, 1);
  });
});
t('API: a login with no company signs in (active_company_id null), bootstrap answers only the five head keys, company routes answer 403 with the real sentence, it can still change its password', function () {
  userRow('user@mock.test').companies = [];
  var c;
  return newClient('user@mock.test', L.ACCOUNTS.user.password).then(function (cc) {
    c = cc; eq(cc.last.status, 200); eq(cc.last.body.active_company_id, null);
    return Promise.all([c.req('GET', 'bootstrap', undefined, { noCompany: true }), c.req('GET', 'customers'), c.req('GET', 'companies')]);
  }).then(function (rs) {
    eq(Object.keys(rs[0].body).sort(), ['active_company_id', 'companies', 'me', 'permissions', 'profile']); eq(rs[0].body.companies.companies, []); eq(rs[0].body.me, rs[0].body.profile);
    eq(rs[1].status, 403); eq(rs[1].body.error, 'You have not been given access to any company yet. Ask an administrator.'); eq(rs[2].status, 200);
    return c.req('POST', 'auth/change-password', { current_password: L.ACCOUNTS.user.password, new_password: 'Another-Pass-77' });
  }).then(function (r) { eq(r.status, 200); });
});

/* ====================================================================== */
/* Screens                                                                */
/* ====================================================================== */
t('screen: page access per role - admin sees Users and Companies; manager and user are refused (go, menus, functions); login screen says "No account yet?"', function () {
  var E0 = serverEnv();
  E0.run('showLoginScreen()');
  ok(/Forgot password\?/.test(E0.html('auth-screen')) && !/No account yet/.test(E0.html('auth-screen')), 'one links line (LOGIN_SPEC.md)');
  ok(E0.html('auth-screen').indexOf('PIN') < 0);
  return signIn(E0, 'manager').then(function () {
    eq(E0.run('_pageAllowed("users")'), false); eq(E0.run('_pageAllowed("companies")'), false);
    var h = E0.run('rManageUsers()'); ok(/Admin access required/.test(h) && h.indexOf('srv-users') < 0, 'manager sees the refusal');
    E0.run('openAddUser(); openEditUser("x"); serverAddUser(); serverEditUser("x"); serverCompanyModal(null); serverArchiveCompany("2"); serverRestoreCompany("2"); deleteUser("x");');
    eq(E0.dlg(), '', 'no dialog for a manager'); ok(E0.toasts().filter(function (m) { return /Only an admin/.test(m); }).length >= 4, E0.toasts().join('|'));
    ok(!E0.seen.some(function (s) { return /\/users|\/companies$/.test(s.url) && s.method && s.method !== 'GET'; }), 'no write request was sent');
    return signIn(serverEnv(), 'user');
  }).then(function () {
    var U = serverEnv();
    return signIn(U, 'user').then(function () {
      eq(U.run('_pageAllowed("users")'), false); U.run('serverAddUser(); go("users")');
      eq(U.dlg(), ''); ok(!U.seen.some(function (s) { return /\/users/.test(s.url); }), 'a user never even asks for the user list');
      var A = serverEnv();
      return signIn(A, 'admin').then(function () { eq(A.run('_pageAllowed("users")'), true); eq(A.run('_pageAllowed("companies")'), true); });
    });
  });
});
t('screen: users table - role, companies, status (Active / Invited / Deactivated), last sign-in, You marker, no password / PIN; hostile names stay text', function () {
  var P = '<img src=x onerror="window.__xss=1">';
  userRow('user@mock.test').full_name = P; userRow('manager@mock.test').email = 'm"><svg onload=1>@mock.test';
  var E = serverEnv();
  return signIn(E, 'admin').then(function () { E.run('go("users")'); return waitFor(function () { return /Ian Inactive/.test(E.html('srv-users')); }, 'rows'); }).then(function () {
    var h = E.html('srv-users');
    ok(h.indexOf('<img') < 0 && h.indexOf('&lt;img') >= 0, 'name escaped'); ok(h.indexOf('<svg onload') < 0 && h.indexOf('&lt;svg onload') >= 0, 'email escaped');   /* the row buttons carry our own SVG icons */ eq(E.ctx.__xss, undefined);
    ok(/Deactivated/.test(h) && />Active</.test(h) && h.indexOf('Invited') < 0 && h.indexOf('Last sign-in') < 0 && h.indexOf('Never') < 0, 'the real list carries no last sign-in: no column and no guess');
    ok(/>You</.test(h), 'you marker'); ok(/All companies/.test(h), 'admin = all companies');
    ok(!/PIN|password/i.test(h));

    ok(E.text('srv-users-sub').indexOf('4 users') === 0, E.text('srv-users-sub'));
  });
});
t('screen: access managed in MySolar Hub (server field access_managed_in_hub) - the list stays, Add / edit / deactivate / reset are gone, one line says "Managed in MySolar Hub"; without the field nothing changes', function () {
  var E = serverEnv();
  return signIn(E, 'admin').then(function () {
    eq(E.run('Store.session.accessHubOnly'), false, 'the mock server does not send the field: as before');
    eq(E.run('serverUsersPage()').indexOf('openAddUser') >= 0, true, 'Add user offered as before');
    E.run('Store.session.accessHubOnly = true');
    var page = E.run('serverUsersPage()');
    ok(page.indexOf('Managed in MySolar Hub') >= 0, 'the line is shown'); ok(page.indexOf('openAddUser') < 0 && page.indexOf('Add user') < 0, 'no Add user');
    return openUsers(E);
  }).then(function () {
    var h = E.html('srv-users');
    ok(/manager@mock\.test/.test(h), 'search/list rows stay'); ok(h.indexOf('openEditUser') < 0 && h.indexOf('Edit ') < 0 && h.indexOf('role="link"') < 0, 'no edit entry on any row');
    ok(h.indexOf('Actions') < 0 && h.indexOf('td-actions') < 0, 'and no empty Actions column');
    E.run('openEditUser(' + JSON.stringify(userRow('user@mock.test').id) + ')'); E.run('openAddUser()'); E.run('srvResetPassword(' + JSON.stringify(userRow('user@mock.test').id) + ')');
    eq(E.html('user-add-mo') + E.html('user-edit-mo'), '', 'no dialog opens even when the functions are called');
  });
});
t('screen: users table - when the server sends last_sign_in_at the column and the Invited state appear', function () {
  MOCK.state().exposeLastSignIn = true;
  var E = serverEnv();
  return signIn(E, 'admin').then(function () { E.run('go("users")'); return waitFor(function () { return /Ian Inactive/.test(E.html('srv-users')); }, 'rows'); }).then(function () {
    var h = E.html('srv-users');
    ok(/Last sign-in/.test(h) && /Invited/.test(h) && /Never/.test(h) && />Active</.test(h) && /Deactivated/.test(h), h.slice(0, 300));
  });
});
t('screen: add user - generated password, validation, created, shown ONCE with Copy, removed from the page when the dialog closes, never in logs / storage / requests of other users', function () {
  var E = serverEnv(), secret, before;
  return signIn(E, 'admin').then(function () { return openUsers(E); }).then(function () {
    E.run('openAddUser()');
    eq(E.text('mo-h'), 'Add user');
    secret = E.reg['ua-pw'].value; ok(secret.length >= 12 && /^[A-Za-z0-9]+$/.test(secret) && !/[0O1lI]/.test(secret), 'generated: ' + secret.length);
    E.run('srvGenPw("ua-pw")'); ok(E.reg['ua-pw'].value !== secret, 'Generate makes a new one'); secret = E.reg['ua-pw'].value;
    ok(E.html('mo-b').indexOf('PIN') < 0);
    E.run('moOk()');                                                                  // nothing filled in
    ok(!E.reg['ua-err'].hasAttribute('hidden') && /valid email/.test(E.text('ua-err')), 'email required');
    E.field('ua-email', 'newbie@mock.test'); E.run('moOk()'); ok(/name/.test(E.text('ua-err')));
    E.field('ua-name', 'Nina Newbie'); E.field('ua-role', 'manager'); E.tick('ua-co-1', false); E.tick('ua-co-2', false); E.run('moOk()'); ok(/at least one company/.test(E.text('ua-err')));
    E.tick('ua-co-2', true); E.field('ua-pw', 'short'); E.run('moOk()'); ok(/at least 8/.test(E.text('ua-err')));
    eq(E.seen.filter(function (s) { return s.method === 'POST' && /\/users$/.test(s.url); }).length, 0, 'nothing sent while the form is invalid');
    E.field('ua-pw', secret); E.run('moOk()');
    return waitFor(function () { return E.text('srv-secret') === secret; }, 'the one-time password dialog');
  }).then(function () {
    eq(E.text('mo-h'), 'User created'); ok(/Nina Newbie/.test(E.html('mo-b')) && /not saved anywhere/.test(E.html('mo-b')), 'who + the warning');
    var u = userRow('newbie@mock.test'); ok(u && u.role === 'manager' && u.companies.length === 1 && u.companies[0] === 2, JSON.stringify(u));
    ok(E.html('mo-b').indexOf(secret) < 0, 'the password is in the text node only, not in margin');
    E.run('srvCopySecret()'); eq(E.clip, [secret], 'Copy puts it on the clipboard');
    return quiet().then(function () { ok(/Nina Newbie/.test(E.html('srv-users')), 'list refreshed'); });
  }).then(function () {
    E.run('closeMo()');
    eq(E.text('srv-secret'), '', 'secret element cleared'); eq(E.html('mo-b'), '', 'dialog body removed');
    E.run('srvCopySecret()'); eq(E.clip.length, 1, 'nothing left to copy');
    ok(E.everything().indexOf(secret) < 0, 'the password is nowhere in the page, storage or logs');
    ok(!E.seen.some(function (s) { return s.method === 'GET' && s.url.indexOf(secret) >= 0; }), 'never in a URL');
    return newClient('newbie@mock.test', secret);
  }).then(function (c) { eq(c.last.status, 200, 'the person can sign in with it'); eq(c.last.body.role, 'manager'); });
});
t('screen: add user - a dialog closed with Discard also leaves no generated password behind; the legacy PIN dialog never opens', function () {
  var E = serverEnv(), generated;
  return signIn(E, 'admin').then(function () { return openUsers(E); }).then(function () {
    E.run('openAddUser()'); generated = E.reg['ua-pw'].value; ok(generated.length >= 12);
    E.run('closeMo()');
    ok(E.everything().indexOf(generated) < 0, 'generated password left in the hidden dialog');
    E.run('_openUserModal(null)'); ok(E.html('mo-b').indexOf('ua-email') >= 0 && E.html('mo-b').indexOf('u-pin') < 0);
  });
});
t('screen: add user - an email that already has a login (another app) asks first; No = nothing created; Yes = linked, the existing password is kept and no password is shown', function () {
  var E = serverEnv();
  return signIn(E, 'admin').then(function () { return openUsers(E); }).then(function () {
    E.run('openAddUser()'); E.field('ua-email', 'elsewhere@mock.test'); E.field('ua-name', 'Eli Elsewhere');
    E.ctx.__answer = false; E.run('moOk()');
    return waitFor(function () { return E.ctx.__confirms.length === 1; }, 'the question');
  }).then(function () {
    ok(/already has a login for another MY SOLAR app/.test(E.ctx.__confirms[0]) && /current password/.test(E.ctx.__confirms[0]), E.ctx.__confirms[0]);
    return quiet();
  }).then(function () {
    eq(userRow('elsewhere@mock.test'), undefined, 'declined = nothing created'); ok(E.dlg().indexOf('ua-email') >= 0, 'dialog still open');
    E.ctx.__answer = true; E.run('moOk()');
    return waitFor(function () { return !!userRow('elsewhere@mock.test'); }, 'linked');
  }).then(function () {
    return waitFor(function () { return E.toasts().some(function (m) { return /existing password/.test(m); }); }, 'toast');
  }).then(function () {
    eq(E.text('srv-secret'), '', 'no password dialog for a linked login'); eq(E.html('mo-b'), '');
    ok(E.seen.filter(function (s) { return s.method === 'POST' && /\/users$/.test(s.url); }).map(function (s) { return JSON.parse(s.body); }).slice(-1)[0].link_existing === true);
    ok(!('password' in JSON.parse(E.seen.filter(function (s) { return s.method === 'POST' && /\/users$/.test(s.url); }).slice(-1)[0].body)), 'no password sent for a link');
    return newClient('elsewhere@mock.test', 'mock-elsewhere-pass-1');
  }).then(function (c) { eq(c.last.status, 200); });
});
t('screen: add user - the server\'s own sentence is shown (already has access, 422 fields, 503), nothing is lost', function () {
  var E = serverEnv();
  return signIn(E, 'admin').then(function () { return openUsers(E); }).then(function () {
    E.run('openAddUser()'); E.field('ua-email', 'USER@mock.test'); E.field('ua-name', 'Dup'); E.field('ua-pw', 'abcdefgh12'); E.run('moOk()');
    return waitFor(function () { return /is already a user here\. Use Edit\./.test(E.text('ua-err')); }, 'duplicate sentence (the list is checked first, before anything is asked or sent)');
  }).then(function () {
    return mockPost('fail', { path: 'users', status: 503, times: 1, method: 'POST' });
  }).then(function () {
    E.field('ua-email', 'second@mock.test'); E.run('moOk()');
    return waitFor(function () { return /server had a problem/i.test(E.text('ua-err')); }, '503 sentence');
  }).then(function () {
    eq(E.reg['ua-email'].value, 'second@mock.test', 'the form is still filled in'); ok(!userRow('second@mock.test'));
    ok(E.toasts().filter(function (m) { return /server had a problem/i.test(m); }).length === 0, 'inline only, no double toast');
    E.run('moOk()'); return waitFor(function () { return !!userRow('second@mock.test'); }, 'works on retry');
  });
});
t('screen: edit user - role and companies saved; the role is locked for yourself and for the only admin; Deactivate is not offered for yourself', function () {
  var E = serverEnv(), me = userRow('admin@mock.test').id, uid = userRow('user@mock.test').id;
  return signIn(E, 'admin').then(function () { return openUsers(E); }).then(function () {
    E.run('openEditUser("' + me + '")');
    ok(E.reg['ue-role'].disabled, 'own role is locked'); ok(/cannot change your own role/.test(E.dlg()) || /only active administrator/.test(E.dlg()));
    ok(E.dlg().indexOf('ue-deact') < 0 && /This is your account/.test(E.dlg()), 'no deactivate for yourself');
    E.field('ue-role', 'user'); E.field('ue-name', 'Asha A'); E.run('moOk()');                    // a hand-edited DOM: the server refuses
    return waitFor(function () { return !E.reg['ue-err'].hasAttribute('hidden'); }, 'server refusal');
  }).then(function () {
    ok(/cannot remove your own administrator access/.test(E.text('ue-err')), E.text('ue-err'));
    eq(userRow('admin@mock.test').role, 'admin');
    E.run('closeMo(); openEditUser("' + uid + '")');
    ok(!E.reg['ue-role'].disabled, 'role of another person is free'); ok(/ue-deact/.test(E.dlg()) && /Reset password/.test(E.dlg()));
    E.field('ue-role', 'manager'); E.tick('ue-co-2', true); E.run('moOk()');
    return waitFor(function () { return userRow('user@mock.test').role === 'manager'; }, 'saved');
  }).then(function () {
    eq(userRow('user@mock.test').companies, [1, 2]);
    return waitFor(function () { return / saved\.|^User saved\./.test(E.toasts()); }, 'toast');
  }).then(function () {
    var patches = E.seen.filter(function (s) { return s.method === 'PATCH' && /\/users\//.test(s.url); }).map(function (s) { return JSON.parse(s.body); });
    eq(Object.keys(patches[patches.length - 1]).sort(), ['companies', 'role'], 'only what changed is sent');
    E.run('openEditUser("' + uid + '")'); E.run('moOk()');
    ok(E.toasts().indexOf('Nothing changed.') >= 0, 'no request without a change');
    // promoting someone to admin gives access to every company and hides the company ticks
    E.run('openEditUser("' + uid + '")'); E.field('ue-role', 'admin'); E.run('srvRoleChanged("ue")'); eq(E.reg['ue-cos'].style.display, 'none');
    E.run('moOk()'); return waitFor(function () { return userRow('user@mock.test').role === 'admin'; }, 'promoted');
  }).then(function () {
    // the only OTHER admin now exists: the original admin is no longer the sole one, but it is still themself (locked)
    E.run('openEditUser("' + me + '")'); ok(E.reg['ue-role'].disabled);
    E.run('closeMo(); openEditUser("' + uid + '")'); ok(!E.reg['ue-role'].disabled && E.reg['ue-deact'] && !E.reg['ue-deact'].disabled, 'two admins: the other one can be changed / deactivated');
  });
});
t('screen: edit user - when the person changed or vanished meanwhile, the server sentence is shown inline and the list is refreshed', function () {
  var E = serverEnv(), mid = userRow('manager@mock.test').id;
  return signIn(E, 'admin').then(function () { return openUsers(E); }).then(function () {
    E.run('openEditUser("' + mid + '")');
    MOCK.state().companies.pop();                                                     // company 2 was removed meanwhile (the SQL refuses an unknown company)
    E.field('ue-name', 'Manoj M'); E.tick('ue-co-1', false); E.run('moOk()');
    return waitFor(function () { return !E.reg['ue-err'].hasAttribute('hidden'); }, 'sentence');
  }).then(function () {
    ok(/One of those companies does not exist/.test(E.text('ue-err')), E.text('ue-err'));
    return waitFor(function () { return /Manoj M</.test(E.html('srv-users')); }, 'the profile step was written: the list shows the new name');
  }).then(function () {
    MOCK.state().users = MOCK.state().users.filter(function (u) { return u.id !== mid; });
    E.field('ue-name', 'Manoj Again'); E.tick('ue-co-1', true); E.run('moOk()');
    return waitFor(function () { return /No such user/.test(E.text('ue-err')); }, '404 sentence');
  });
});
t('screen: deactivate asks first (says what happens), blocks the person, Reactivate restores; yourself and the only admin cannot be deactivated from the screen', function () {
  var E = serverEnv(), uid = userRow('user@mock.test').id;
  return signIn(E, 'admin').then(function () { return openUsers(E); }).then(function () {
    E.run('openEditUser("' + uid + '")');
    E.ctx.__answer = false; E.run('srvSetActive("' + uid + '", false)');
    ok(/Deactivate Uma User/.test(E.ctx.__confirms[0]) && /quotes and history stay/.test(E.ctx.__confirms[0]) && /MySolar 360 login is not changed/.test(E.ctx.__confirms[0]), E.ctx.__confirms[0]);
    eq(userRow('user@mock.test').is_active, true, 'declined');
    E.ctx.__answer = true; E.run('srvSetActive("' + uid + '", false)');
    return waitFor(function () { return userRow('user@mock.test').is_active === false; }, 'deactivated');
  }).then(function () {
    return waitFor(function () { return /Deactivated/.test(E.html('srv-users')) && / was deactivated\./.test(E.toasts()); }, 'list shows it');
  }).then(function () {
    return newClient('user@mock.test', L.ACCOUNTS.user.password);
  }).then(function (c) {
    eq(c.last.status, 401);
    E.run('openEditUser("' + uid + '")'); ok(/ue-react/.test(E.dlg()) && /cannot sign in/.test(E.dlg()), 'Reactivate offered');
    E.run('srvSetActive("' + uid + '", true)');                                       // no question when reactivating
    return waitFor(function () { return userRow('user@mock.test').is_active === true; }, 'reactivated');
  }).then(function () {
    return newClient('user@mock.test', L.ACCOUNTS.user.password);
  }).then(function (c) {
    eq(c.last.status, 200, 'signs in again');
    E.run('openEditUser("' + userRow('admin@mock.test').id + '")'); ok(E.dlg().indexOf('ue-deact') < 0, 'no Deactivate on your own account');
  });
});
t('screen: reset password - generated, sent once, shown once, removed on close; the person signs in with it; short password refused inline; this screen never offers it for yourself', function () {
  var E = serverEnv(), uid = userRow('user@mock.test').id, secret;
  return signIn(E, 'admin').then(function () { return openUsers(E); }).then(function () {
    E.run('openEditUser("' + uid + '")'); E.run('srvResetPassword("' + uid + '")');
    ok(/ALL MySolar apps/.test(E.dlg()), 'warns that the login is shared');
    secret = E.reg['rp-pw'].value; ok(secret.length >= 12);
    E.field('rp-pw', 'abc'); E.run('moOk()'); ok(/at least 8/.test(E.text('rp-err')));
    E.field('rp-pw', secret); E.run('moOk()');
    return waitFor(function () { return E.text('srv-secret') === secret; }, 'secret dialog');
  }).then(function () {
    eq(userRow('user@mock.test').password, secret);
    E.run('closeMo()'); ok(E.everything().indexOf(secret) < 0, 'the password is gone from the page, storage and logs');
    return Promise.all([newClient('user@mock.test', secret), newClient('user@mock.test', L.ACCOUNTS.user.password)]);
  }).then(function (cs) {
    eq(cs[0].last.status, 200); eq(cs[1].last.status, 401);
    E.run('openEditUser("' + userRow('admin@mock.test').id + '")'); ok(E.dlg().indexOf('srvResetPassword') < 0, 'no reset button on your own row');
  });
});
t('screen: change password dialog - wrong current shown inline, success toast, fields removed when the dialog closes; Sign out is in the menu', function () {
  var E = serverEnv();
  return signIn(E, 'manager').then(function () {
    E.run('openChangePassword()');
    E.field('cp-cur', 'wrong-current-1'); E.field('cp-new', 'Brand-New-Pass-3'); E.field('cp-new2', 'Brand-New-Pass-3'); E.run('moOk()');
    return waitFor(function () { return /current password is not correct/.test(E.text('cp-err')); }, 'wrong current');
  }).then(function () {
    E.run('closeMo()'); ok(E.everything().indexOf('wrong-current-1') < 0 && E.everything().indexOf('Brand-New-Pass-3') < 0, 'typed passwords removed after Discard');
    E.run('openChangePassword()');
    E.field('cp-cur', L.ACCOUNTS.manager.password); E.field('cp-new', 'Brand-New-Pass-3'); E.field('cp-new2', 'Brand-New-Pass-3'); E.run('moOk()');
    return waitFor(function () { return E.toasts().indexOf('Password changed.') >= 0; }, 'changed');
  }).then(function () {
    eq(userRow('manager@mock.test').password, 'Brand-New-Pass-3'); ok(E.everything().indexOf('Brand-New-Pass-3') < 0, 'not in the page / storage / logs');
    E.run('toggleUserMenu()'); ok(/Sign out/.test(E.html('user-menu')) && /Change password/.test(E.html('user-menu')));
    return E.run('Store.switchCompany("2")');                                       // a write with the RENEWED csrf token: the old one would be refused (403)
  }).then(function () { eq(E.run('Store.session.activeCompanyId'), '2'); });
});
t('screen: companies page - list with user counts, add (empty), rename, duplicate name sentence, archive (asks, names the users), restore; hostile names stay text', function () {
  var E = serverEnv();
  return signIn(E, 'admin').then(function () { return openCompanies(E); }).then(function () {
    var h = E.html('srv-companies');
    ok(/Mock Solar Pvt Ltd/.test(h) && /Mock Power Co/.test(h) && /3 users/.test(h) && /2 users/.test(h), h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
    ok(/Current/.test(h), 'current company marked'); ok(/Switch/.test(h));
    ok(/onclick="srvCompanyUsers\(this\.dataset\.cid\)">2 users</.test(h), 'the count is a button');
    E.run('srvCompanyUsers("2")'); ok(/manager@mock\.test/.test(E.dlg()) && /openEditUser/.test(E.dlg()) && !/user@mock\.test/.test(E.dlg()), 'popup lists the users of that company only'); E.run('closeMo()');
    E.run('openAddCompanyForm()'); ok(/starts empty/.test(E.dlg()));
    E.field('cof-name', ''); E.run('moOk()'); ok(/Type the company name/.test(E.text('co-err')));
    E.field('cof-name', 'mock power co'); E.run('moOk()');
    return waitFor(function () { return /already exists/.test(E.text('co-err')); }, '409 sentence');
  }).then(function () {
    E.run('toastEMS = function (m) { __toasts.push(String(m)); }');       // the toast with the Switch now button
    E.field('cof-name', 'Gamma Energy'); E.run('moOk()');
    return waitFor(function () { return MOCK.state().companies.length === 3; }, 'created');
  }).then(function () {
    return waitFor(function () { return /Gamma Energy/.test(E.html('srv-companies')); }, 'listed');
  }).then(function () {
    ok(E.run('_companyDropdownHTML()').indexOf('Gamma Energy') >= 0, 'the switcher follows at once');
    ok(E.toasts().some(function (m) { return /Company created/.test(m); }));
    E.run('openEditCompany("3")'); eq(E.reg['cof-name'].value, 'Gamma Energy'); E.field('cof-name', 'Gamma Renamed'); E.run('moOk()');
    return waitFor(function () { return MOCK.state().companies[2].name === 'Gamma Renamed'; }, 'renamed');
  }).then(function () {
    E.ctx.__answer = false; E.run('removeCompany("2")');
    ok(/Archive "Mock Power Co"/.test(E.ctx.__confirms[0]) && /2 users/.test(E.ctx.__confirms[0]) && /keep access/.test(E.ctx.__confirms[0]), E.ctx.__confirms[0]);
    eq(MOCK.state().companies[1].is_active, true);
    E.ctx.__answer = true; E.run('removeCompany("2")');
    return waitFor(function () { return MOCK.state().companies[1].is_active === false; }, 'archived');
  }).then(function () {
    return waitFor(function () { return /archived/.test(E.html('srv-companies')) && /Restore/.test(E.html('srv-companies')); }, 'archived card');
  }).then(function () {
    eq(userRow('manager@mock.test').companies, [1, 2], 'members kept');
    ok(E.run('_companyDropdownHTML()').indexOf('Mock Power Co') < 0 || E.run('_allowedCompanies().length') === 2, 'archived company leaves the switcher');
    eq(E.run('_allowedCompanies().map(function(c){return c.id;})'), ['1', '3']);
    E.run('restoreCompany("2")');
    return waitFor(function () { return MOCK.state().companies[1].is_active === true; }, 'restored');
  }).then(function () {
    return waitFor(function () { return E.toasts().some(function (m) { return /Company restored\. 2 users have access again/.test(m); }); }, 'restore toast');
  }).then(function () { eq(E.run('_allowedCompanies().length'), 3); });
});
t('screen: companies page - hostile name stays text; archiving the open company moves to another one; the last active company cannot be archived', function () {
  var P = '<img src=x onerror="window.__xss=1">';
  MOCK.state().companies[1].name = P;
  var E = serverEnv();
  return signIn(E, 'admin').then(function () { return openCompanies(E); }).then(function () {
    var h = E.html('srv-companies'); ok(h.indexOf('<img') < 0 && h.indexOf('&lt;img') >= 0, 'escaped'); eq(E.ctx.__xss, undefined);
    ok(E.run('_companyDropdownHTML()').indexOf('<img') < 0);
    E.run('removeCompany("1")');                                                         // the open company
    return waitFor(function () { return E.run('CURRENT_COMPANY_ID') === '2'; }, 'moved to the other company');
  }).then(function () {
    eq(E.run('Store.session.activeCompanyId'), '2'); eq(MOCK.state().companies[0].is_active, false);
    ok(E.seen.some(function (s) { return /companies\/switch$/.test(s.url); }));
    return openCompanies(E);
  }).then(function () {
    E.__n = E.toasts().length; E.run('removeCompany("2")');
    ok(E.toasts().slice(E.__n).some(function (m) { return /last active company/.test(m); }), 'refused at once: ' + E.toasts().join('|'));
    eq(MOCK.state().companies[1].is_active, true);
    ok(E.html('srv-companies').indexOf('removeCompany') < 0, 'no Archive button on the only active company');
  });
});
t('screen: switcher per role - admin sees all companies with the role badge and + Add Company; manager both without Add; user only theirs; switching sends X-Estimator-Company of the new company', function () {
  var A = serverEnv(), M = serverEnv(), U = serverEnv();
  return signIn(A, 'admin').then(function () {
    var h = A.run('_companyDropdownHTML()'); ok(/Mock Solar Pvt Ltd/.test(h) && /Mock Power Co/.test(h) && /co-dd-add/.test(h) && /<span class="co-role">admin<\/span>/.test(h), h);
    return signIn(M, 'manager');
  }).then(function () {
    var h = M.run('_companyDropdownHTML()'); ok(/Mock Power Co/.test(h) && h.indexOf('co-dd-add') < 0 && /<span class="co-role">manager<\/span>/.test(h), h);
    return signIn(U, 'user');
  }).then(function () {
    var h = U.run('_companyDropdownHTML()'); ok(/Mock Solar Pvt Ltd/.test(h) && h.indexOf('Mock Power Co') < 0 && h.indexOf('co-dd-add') < 0 && /<span class="co-role">user<\/span>/.test(h), h);
    U.seen.length = 0; U.run('switchCompany("2")'); eq(U.seen.length, 0, 'a foreign company is refused before any request');
    M.seen.length = 0; M.run('switchCompany("2")');
    return waitFor(function () { return M.run('CURRENT_COMPANY_ID') === '2'; }, 'manager switched');
  }).then(function () {
    M.seen.length = 0; M.run('Store.list("users").catch(function(){})');
    return waitFor(function () { return M.seen.length > 0; }, 'a request');
  }).then(function () {
    eq(M.seen[0].headers['X-Estimator-Company'], '2', 'the header follows the switch');
    // the switch persisted on the server: a fresh read of the session says company 2
    return M.run('Store.me()').then(function () { eq(M.run('Store.session.activeCompanyId') || '2', '2'); });
  });
});
t('screen: switching into a company that was archived meanwhile: the server opens it read-only and the permission list shrinks (quote, masters, profile, sales_admin go)', function () {
  var E = serverEnv();
  return signIn(E, 'manager').then(function () {
    ok(E.run('_userCan("quote") && _userCan("edit_masters") && _userCan("sales_admin")'), 'full permissions first');
    MOCK.state().companies[1].is_active = false;                                     // an admin archived company 2 while this tab was open
    E.run('switchCompany("2")');
    return waitFor(function () { return E.run('CURRENT_COMPANY_ID') === '2'; }, 'switched');
  }).then(function () {
    return waitFor(function () { return !E.run('_userCan("quote")'); }, 'permissions refreshed');
  }).then(function () {
    eq(E.run('CURRENT_USER.permissions.slice()'), ['view', 'view_cost']); eq(E.run('_userCan("edit_masters")'), false); eq(E.run('_userCan("sales_admin")'), false);
    eq(E.run('Store.session.permissions.slice()'), ['view', 'view_cost']);
    E.run('switchCompany("1")');
    return waitFor(function () { return E.run('CURRENT_COMPANY_ID') === '1'; }, 'back');
  }).then(function () { return waitFor(function () { return E.run('_userCan("quote")'); }, 'permissions back'); });
});
t('screen: a user with a role change in the middle of a session sees the new menus after the next sign-in (permissions come from the server)', function () {
  var E = serverEnv();
  return signIn(E, 'manager').then(function () {
    eq(E.run('_userCan("manage_users")'), false);
    MOCK.state().users.filter(function (u) { return u.email === 'manager@mock.test'; })[0].role = 'admin';
    return E.run('Store.bootstrap({quiet:true})');
  }).then(function () { eq(E.run('Store.session.permissions.indexOf("manage_users") >= 0'), true); });
});
t('screen: stale tab - the company was switched in another tab: a clear question (Reload / Stay) instead of silently using the wrong company', function () {
  var E = serverEnv();
  return signIn(E, 'admin').then(function () {
    return E.jar(base + '/api/companies/switch', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': E.run('Store.session.csrf') }, body: JSON.stringify({ company_id: 2 }) });   // "the other tab" shares the cookie
  }).then(function (r) {
    eq(r.status, 200);
    E.ctx.__answer = false; E.ctx.__confirms.length = 0;
    E.run('Store.get("settings").catch(function(){})');
    return waitFor(function () { return E.ctx.__confirms.length === 1; }, 'the question');
  }).then(function () {
    ok(/switched company in another tab or window/.test(E.ctx.__confirms[0]) && /Reload/.test(E.ctx.__confirms[0]), E.ctx.__confirms[0]); eq(E.ctx.__reloads, 0, 'Stay here = no reload');
    E.ctx.__answer = true;
    E.run('Store.get("settings").catch(function(){})');
    return waitFor(function () { return E.ctx.__reloads === 1; }, 'reload');
  });
});
t('screen: sign-in with a correct password but no active company explains it; server down on the users and companies pages shows Try again', function () {
  MOCK.state().companies[0].is_active = false;
  var E = serverEnv();
  E.run('showLoginScreen()'); E.field('sl-email', L.ACCOUNTS.user.email); E.field('sl-pass', L.ACCOUNTS.user.password); E.run('doServerLogin()');
  return waitFor(function () { return /No company is assigned to this user/.test(E.text('sl-err')); }, 'sentence').then(function () {
    eq(E.run('CURRENT_USER'), null);
    return fetch(base + '/api/_mock/reset', { method: 'POST' });
  }).then(function () {
    var A = serverEnv();
    return signIn(A, 'admin').then(function () {
      return mockPost('fail', { path: 'users', status: 503, times: 6, method: 'GET' });
    }).then(function () {
      A.run('go("users")');
      return waitFor(function () { return /could not be loaded/.test(A.html('srv-users')); }, 'users error');
    }).then(function () {
      ok(/srvReloadUsers/.test(A.html('srv-users')), 'Try again');
      ok(/could not be loaded\. [^<]{10,}</.test(A.html('srv-users')), 'says why / what to do: ' + A.html('srv-users'));
      return mockPost('fail', { path: 'companies', status: 503, times: 6, method: 'GET' });
    }).then(function () {
      A.run('go("companies")');
      return waitFor(function () { return /could not be loaded/.test(A.html('srv-companies')); }, 'companies error');
    }).then(function () {
      ok(/could not be loaded\. [^<]{10,}</.test(A.html('srv-companies')), 'says why / what to do: ' + A.html('srv-companies'));
      return fetch(base + '/api/_mock/reset', { method: 'POST' });
    });
  });
});
t('local mode is unchanged: the PIN dialogs, local user list and company archive still work and the server screens stay out of the way', function () {
  var E = makeEnv();
  E.run('Store.reset(); Store.init({ mode: "local" }); COMPANIES=[{id:"c1",name:"Alpha"},{id:"c2",name:"Beta"}]; USERS=[{id:"ua",name:"Admin",role:"admin",pin:"4821",companyIds:["c1","c2"]}]; _usersState="ok"; CURRENT_USER=USERS[0]; CURRENT_COMPANY_ID="c1";');
  eq(E.run('_serverMode()'), false);
  var h = E.run('rManageUsers()'); ok(/PIN Set/.test(h) && /openAddUser/.test(h) && h.indexOf('srv-users') < 0, 'local users page');
  E.run('openAddUser()'); ok(/id="u-pin"/.test(E.dlg()) && E.dlg().indexOf('ua-email') < 0, 'PIN dialog');
  E.run('closeMo(); openEditUser("ua")'); ok(/id="u-name"/.test(E.dlg()));
  E.field('u-name', 'Admin 2'); E.field('u-role', 'admin'); E.field('u-pin', ''); E.tick('x', true);
  var c = E.run('rManageCompanies()'); ok(/openAddCompanyForm/.test(c) && /openEditCompany/.test(c) && /removeCompany/.test(c) && c.indexOf('srv-companies') < 0, 'local companies page');
  E.run('closeMo(); openAddCompanyForm()'); ok(/id="cof-tagline"/.test(E.dlg()), 'local company dialog has the profile fields');
  eq(E.run('_companyDropdownHTML()').indexOf('co-role'), -1, 'no role badge in local mode'); ok(E.run('_companyDropdownHTML()').indexOf('co-dd-add') >= 0);
  E.run('closeMo(); removeCompany("c2")'); ok(/Type the company name/.test(E.dlg()), 'local archive asks for the name');
  E.run('closeMo(); __toasts.length = 0; deleteUser("ua")'); eq(E.run('USERS.length'), 1, 'the last admin is never deleted');
  ok(E.toasts().some(function (m) { return /Cannot delete yourself/.test(m); }), E.toasts().join('|'));
  return Promise.resolve();
});
t('source rules: session.js never writes the password or a session to web storage or the console; no Math.random for passwords; LF files', function () {
  var s = fs.readFileSync(path.join(ROOT, 'js', 'session.js'), 'utf8');
  ok(!/localStorage\.setItem|sessionStorage|document\.cookie/.test(s), 'web storage / cookie');
  ok(!/console\.(log|warn|error|info|debug)/.test(s), 'console output in session.js');
  ok(!/Math\.random/.test(s), 'Math.random in session.js');
  ok(s.indexOf('\r') < 0);
  ['mock/users.js', 'mock/companies.js', 'mock/auth.js'].forEach(function (f) { var m = fs.readFileSync(path.join(ROOT, 'tools', f), 'utf8'); ok(m.indexOf('\r') < 0, f); ok(!/console\.(log|warn|error)/.test(m), f + ' logs'); });
  return Promise.resolve();
});

/* ------------------------------------------------------------------ */
L.startMock().then(function (m) {
  MOCK = m; base = m.url;
  var chain = Promise.resolve();
  cases.forEach(function (c) {
    chain = chain.then(function () { return fetch(base + '/api/_mock/reset', { method: 'POST' }).then(function () { return c.fn(); }); })
      .then(function () { pass++; }, function (e) { failed.push(c.name + ': ' + (e && e.message)); });
  });
  return chain.then(function () { return m.close(); });
}).then(function () {
  if (failed.length) { console.log('users-ui.test.js: ' + pass + ' passed, ' + failed.length + ' FAILED'); failed.forEach(function (f) { console.log('  FAIL ' + f); }); process.exit(1); }
  console.log('users-ui.test.js: ' + pass + ' passed, 0 failed');
  process.exit(0);
}, function (e) { console.error(e); process.exit(1); });
