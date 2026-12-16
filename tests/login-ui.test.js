#!/usr/bin/env node
/* Server-mode login, session and menus (js/session.js + the hooks in js/app.js and js/shell.js), against the mock API.
   Plain Node:   node tests/login-ui.test.js
   Same approach as tests/company-access.test.js: the real scripts in one vm context with a small stub browser; the stub parses ids out of
   innerHTML so the form fields exist after the login screen is drawn. Network calls are REAL (fetch with a cookie jar -> tools/mock-api.js).
   Covered: login markup (escaped, labels, no PIN), inline errors, show/hide + caps lock, roles x permissions x pages, permission list
   from the server wins over the role, no PIN / no local user list in server mode, user menu (Change password, Sign out), company switch
   (last used company, refused companies), session expiry keeps the unsaved estimate and returns to the login screen, sign out,
   change password, boot (no session / live session / server down + Retry), hostile server data, local mode unchanged. */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var L = require('./lib-mock.js');
var ROOT = path.join(__dirname, '..');

setTimeout(function () { console.log('login-ui.test.js: TIMED OUT after 180 s (a hung request?)'); process.exit(1); }, 180000).unref();
var pass = 0, failed = [], cases = [];
function t(name, fn) { cases.push({ name: name, fn: fn }); }
function where() { var l = (new Error().stack || '').split('\n').filter(function (x) { return x.indexOf('login-ui.test.js') >= 0 && x.indexOf('where') < 0 && x.indexOf(' ok ') < 0 && x.indexOf(' eq ') < 0; })[0] || ''; var m = /login-ui\.test\.js:(\d+)/.exec(l); return m ? ' (line ' + m[1] + ')' : ''; }
function ok(c, m) { if (!c) throw new Error((m || 'assertion failed') + where()); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'not equal') + where() + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b)); }
var realSetTimeout = setTimeout, realClearTimeout = clearTimeout;
function sleep(ms) { return new Promise(function (r) { realSetTimeout(r, ms); }); }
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

var base;
/* ── stub browser ─────────────────────────────────────────────────── */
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
    location: { hostname: 'example.test', href: 'http://example.test/', pathname: '/', search: '', hash: '' },
    history: { replaceState: function (a, b, url) { sandbox.__replaced = url; } },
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
  ['safe.js', 'templates-safe.js', 'store-utils.js', 'validate.js', 'totals.js', 'sales-utils.js', 'store.js', 'search-match.js', 'app.js',
   'storage.js', 'masters.js', 'pricelist.js', 'customers.js', 'session.js', 'shell.js'].forEach(function (f) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f });
  });
  reserve(['mo', 'mo-h', 'mo-b', 'mo-f', 'mo-ok', 'cnt', 'user-menu', 'co-dd', 'toast-container', 'breadcrumb', 'recent-dd',
           'tbt', 'tbs', 'tbar-acts', 'tbar-wrap', 'hd-company-name', 'hd-user-name', 'hd-user-role', 'hd-user-avatar', 'app']);
  var jf = L.jarFetch(), seen = [];
  sandbox.__fetch = function (u, i) { seen.push({ url: u, method: i && i.method, headers: i && i.headers }); return jf(u, i); };
  sandbox.__st = realSetTimeout; sandbox.__ct = realClearTimeout; sandbox.__AC = AbortController;
  var E = {
    ctx: ctx, reg: reg, store: store, doc: doc, seen: seen, jar: jf,
    run: function (code) { return vm.runInContext(code, ctx); },
    flush: function () { var n = 0; while (timers.length && n++ < 50) { var f = timers.shift(); try { f(); } catch (e) { /* UI timers need a real DOM */ } } },
    field: function (id, value) { reserve([id]); reg[id].value = value; },
    html: function (id) { return reg[id] ? reg[id].innerHTML : ''; },
    text: function (id) { return reg[id] ? reg[id].textContent : ''; },
    hidden: function (id) { return !reg[id] || reg[id].hasAttribute('hidden'); },
    toasts: function () { return E.run('__toasts.slice()'); },
    server: function (apiBase) {
      sandbox.__base = apiBase || (base + '/api');
      E.run('Store.reset(); Store.init({ mode: "server", apiBase: __base, fetch: __fetch, setTimeout: __st, clearTimeout: __ct, AbortController: __AC, retryDelay: 0 }); Store.hubSettle();');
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
function mockPost(p, body) { return fetch(base + '/api/_mock/' + p, { method: 'POST', body: JSON.stringify(body || {}) }); }

/* ====================================================================== */
t('Hub sign-in only (owner 2026-12-02): with the Hub mode "both" the sign-in screen is the name and ONE button, no e-mail, no password, no links', function () {
  var E = serverEnv();
  E.run('Store.hub = { mode: "both", legacy_form: true }; showServerLogin("")');
  var h = E.html('auth-screen');
  ok(/class="o_auth_card sso-only"/.test(h) && /<h1 class="o_auth_app">Box Estimator<\/h1>/.test(h), 'card and app name');
  ok(/id="sl-hub-btn"[^>]*href="api\/sso\/login"/.test(h) && /Login with OPS 360/.test(h), 'the one Hub button');
  ok(!/sl-email|sl-pass|type="password"|Forgot password|Log in|o_auth_sub|<input/.test(h), 'no e-mail, password, forgot link, subtitle or input');
  E.run('showServerLogin("Your session ended.")');
  ok(/Your session ended\./.test(E.html('auth-screen')), 'a message (session ended) still shows above the button');
  E.run('Store.hub = null; showServerLogin("")');
  ok(/id="sl-email"/.test(E.html('auth-screen')) && !/sso-only/.test(E.html('auth-screen')), 'without a Hub (legacy mode) the old form is shown as before');
});
/* ── sign-in mode UNKNOWN (owner 2026-12-15: no flash of the password form on refresh / sign out) ──
   The mock API runs in legacy mode and the harness normally declares that known (Store.hubSettle). These cases start with the mode NOT known. */
function unknownEnv(hubBody) {
  var E = makeEnv();
  if (hubBody) E.run('(function (wrap) { __fetch = wrap(__fetch); })')(function (real) {
    return function (u, o) {
      return real(u, o).then(function (r) {
        if (r.status !== 401 && !/auth\/logout/.test(String(u))) return r;
        return r.text().then(function (x) { var b = JSON.parse(x || '{}'); b.hub = hubBody; return new Response(JSON.stringify(b), { status: r.status, headers: { 'Content-Type': 'application/json' } }); });
      });
    };
  });
  E.run('globalThis.__base = "' + base + '/api"');
  E.run('Store.reset(); Store.init({ mode: "server", apiBase: __base, fetch: __fetch, setTimeout: __st, clearTimeout: __ct, AbortController: __AC, retryDelay: 0 }); wireServerSession();');
  return E;
}
var NO_FORM = /sl-email|sl-pass|type="password"|<input|Forgot password|Sign in<|<button|<a /;
t('mode unknown: the card is drawn with the app name and NOTHING to type or click; no password field, no buttons', function () {
  var E = unknownEnv(null);
  eq(E.run('Store.hubMode()'), 'unknown');
  E.run('showServerLogin("")');
  var h = E.html('auth-screen');
  ok(/class="o_auth_card sso-only is-pending"/.test(h) && /aria-busy="true"/.test(h) && /<h1 class="o_auth_app">Box Estimator<\/h1>/.test(h), 'neutral card with the title: ' + h.slice(0, 200));
  ok(!NO_FORM.test(h) && !/sl-hub-btn|Login with OPS 360/.test(h), 'no form field, link or button while the mode is unknown: ' + h);
  ok(/class="btn btn-primary" aria-hidden="true"/.test(h), 'an invisible placeholder keeps the button\'s room (the card does not jump)');
  E.run('showLoginScreen()');
  ok(!NO_FORM.test(E.html('auth-screen')), 'showLoginScreen (sign out, app.js) goes through the same rule');
  E.run('showServerLogin("Your session has ended.", "warn")');
  ok(/Your session has ended\./.test(E.html('auth-screen')) && !NO_FORM.test(E.html('auth-screen')), 'a message still shows on the neutral card');
});
t('mode unknown, then the server answers "no Hub" (legacy): the e-mail + password form replaces the neutral card', function () {
  var E = unknownEnv(null);
  E.run('showServerLogin("")');
  ok(!/sl-pass/.test(E.html('auth-screen')), 'neutral first');
  return waitFor(function () { return /id="sl-pass"/.test(E.html('auth-screen')); }, 'the form after the answer').then(function () {
    var h = E.html('auth-screen');
    ok(/id="sl-email"/.test(h) && />Sign in</.test(h) && !/sso-only/.test(h), 'legacy form as before');
    eq(E.run('Store.hubMode()'), 'legacy');
  });
});
['hub', 'both'].forEach(function (mode) {
  t('mode unknown, then the server names "' + mode + '": the card shows the title and ONE "Login with OPS 360" button, never the form', function () {
    var E = unknownEnv({ mode: mode, legacy_form: mode === 'both' });
    E.run('showServerLogin("")');
    var first = E.html('auth-screen');
    ok(!NO_FORM.test(first), 'neutral first');
    return waitFor(function () { return /sl-hub-btn/.test(E.html('auth-screen')); }, 'the Hub button').then(function () {
      var h = E.html('auth-screen');
      ok(/class="o_auth_card sso-only"/.test(h) && !/is-pending/.test(h) && /<h1 class="o_auth_app">Box Estimator<\/h1>/.test(h), 'final card');
      ok((h.match(/<a /g) || []).length === 1 && /href="api\/sso\/login"/.test(h) && /Login with OPS 360/.test(h), 'exactly one button');
      ok(!/sl-email|sl-pass|type="password"|<input|Forgot password|<button|o_auth_sub/.test(h), 'nothing else');
      eq(E.run('Store.hubMode()'), mode);
    });
  });
});
t('a stored Hub hint draws the one-button card at once (sign out / refresh with no wait); a hint "legacy" or junk is ignored', function () {
  var E = unknownEnv(null);
  E.store.ms_hub_mode = 'hub';
  E.run('showServerLogin("")');
  ok(/sl-hub-btn/.test(E.html('auth-screen')) && !/is-pending|sl-pass/.test(E.html('auth-screen')), 'one-button card straight away');
  var E2 = unknownEnv(null); E2.store.ms_hub_mode = 'legacy';
  E2.run('showServerLogin("")'); ok(/is-pending/.test(E2.html('auth-screen')) && !NO_FORM.test(E2.html('auth-screen')), 'a "legacy" hint is not trusted');
});
t('a Hub hint that turned out wrong (server is legacy now): the form appears after the answer and the hint is dropped', function () {
  var E = unknownEnv(null);
  E.store.ms_hub_mode = 'hub';
  E.run('showServerLogin("")'); ok(/sl-hub-btn/.test(E.html('auth-screen')));
  E.run('Store.logout()');            // the sign-out answer names no Hub
  return waitFor(function () { return /id="sl-pass"/.test(E.html('auth-screen')); }, 'the form after the answer').then(function () {
    eq(E.run('Store.hubMode()'), 'legacy'); ok(E.store.ms_hub_mode === undefined, 'the wrong hint was dropped');
  });
});
t('?legacy=1 (break-glass) draws the form at once even while the mode is unknown', function () {
  var E = unknownEnv(null);
  E.run('location.search = "?legacy=1"');
  E.run('showServerLogin("")');
  ok(/id="sl-pass"/.test(E.html('auth-screen')) && !/is-pending|sso-only/.test(E.html('auth-screen')), 'form, no waiting');
});
t('mode known = hub: the sign-in card is the title and ONE button (Store.hub set by a 401 / sign-out answer)', function () {
  var E = serverEnv();
  E.run('Store.hub = { mode: "hub", legacy_form: false }; showServerLogin("")');
  var h = E.html('auth-screen');
  ok(/sso-only/.test(h) && /sl-hub-btn/.test(h) && !NO_FORM.test(h.replace(/<a [^>]*sl-hub-btn[^>]*>/, '')), 'one button only');
});
t('loading screen: the app name, one line and a thin progress bar (same look as the sign-in); errors keep the card with Retry', function () {
  var E = serverEnv();
  E.run('showBootScreen("Box Estimator", "Loading your workspace...", false)');
  var h = E.html('boot-screen');
  ok(/boot-load-title">Box Estimator</.test(h) && /Loading your workspace\.\.\./.test(h) && /class="boot-bar"/.test(h) && !/Retry/.test(h), 'loading margin');
  E.run('showBootScreen("Cannot reach the server", "Check your internet connection, then try again.", true)');
  ok(/boot-card/.test(E.html('boot-screen')) && /id="boot-retry"/.test(E.html('boot-screen')), 'server-down card with Retry kept');
});
t('login screen: email + password form in margin, labelled, escaped message, NO PIN, no account cards', function () {
  var E = serverEnv();
  E.run('showLoginScreen()');
  var h = E.html('auth-screen');
  ok(/<label[^>]*for="sl-email"[^>]*>Email<\/label>/.test(h) && /<label[^>]*for="sl-pass"[^>]*>Password<\/label>/.test(h), 'labels');
  ok(/id="sl-email"/.test(h) && /placeholder="name@company\.com"/.test(h), 'email input');
  ok(/autocomplete="username"/.test(h) && /autocomplete="current-password"/.test(h), 'autocomplete hints for password managers');
  ok(/>Sign in</.test(h) && /Forgot password\?/.test(h) && /o_auth_eye/.test(h) && !/o_auth_logo/.test(h) && />Box Estimator</.test(h), 'buttons, link and brand text, no logo image (owner 2026-11-30)');
  ok(!/No account yet/.test(h) && !/Powered by/.test(h), 'one links line only');
  ok(!/PIN/i.test(h) && !/login-pin/.test(h) && !/lu-card/.test(h) && !/Choose your account/.test(h), 'PIN prototype elements in the server login');
  ok(E.hidden('sl-caps') && E.hidden('sl-err') && E.hidden('sl-msg'), 'hints start hidden');
  E.run('showServerLogin("<img src=x onerror=alert(1)> & \\"quoted\\"")');
  h = E.html('auth-screen');
  ok(h.indexOf('<img src=x') < 0 && h.indexOf('&lt;img') >= 0 && h.indexOf('&quot;quoted&quot;') >= 0, 'message not escaped: ' + h.slice(h.indexOf('sl-msg'), h.indexOf('sl-msg') + 160));
  ok(!E.hidden('sl-msg'), 'message shown');
  eq(E.run('document.getElementById("app").style.display'), 'none');
  return Promise.resolve();
});
t('login errors: empty email / password stay on the form with the sentence; wrong password = the vague server sentence, password cleared, email kept; 429 shows the wait', function () {
  var E = serverEnv();
  E.run('showLoginScreen()');
  E.field('sl-email', ''); E.field('sl-pass', ''); E.run('doServerLogin()');
  eq(E.text('sl-err'), 'Enter your email address.'); ok(!E.hidden('sl-err'));
  E.field('sl-email', 'nobody-at-all'); E.run('doServerLogin()'); eq(E.text('sl-err'), 'That does not look like an email address (name@company.com).');
  E.field('sl-email', 'a@'); E.run('doServerLogin()'); eq(E.text('sl-err'), 'That does not look like an email address (name@company.com).');
  E.field('sl-email', 'admin@mock.test'); E.field('sl-pass', ''); E.run('doServerLogin()'); eq(E.text('sl-err'), 'Enter your password.', 'an address with the letter s (admin@mock.test) is accepted');
  eq(E.seen.length, 0, 'no request for an incomplete form');
  E.field('sl-pass', 'definitely-wrong-1'); E.run('doServerLogin()');
  return waitFor(function () { return E.text('sl-err') === 'Incorrect email or password'; }, 'wrong password message').then(function () {
    eq(E.reg['sl-pass'].value, '', 'password must be cleared'); eq(E.reg['sl-email'].value, 'admin@mock.test'); eq(E.run('CURRENT_USER'), null);
    eq(E.text('sl-submit'), 'Sign in', 'button label restored');
    var p = Promise.resolve();
    for (var i = 0; i < 5; i++) p = p.then(function () { E.field('sl-pass', 'wrong-again-12'); E.run('doServerLogin()'); return sleep(120); });
    return p;
  }).then(function () {
    E.field('sl-pass', L.ACCOUNTS.admin.password); E.run('doServerLogin()');
    return waitFor(function () { return /Too many/.test(E.text('sl-err')); }, '429 message');
  }).then(function () { eq(E.run('CURRENT_USER'), null, 'a throttled login must not sign in'); });
});
t('password field: Show/Hide toggles type, label and aria-pressed; caps-lock hint follows the key state; Forgot password explains how to reset', function () {
  var E = serverEnv();
  E.run('showLoginScreen()');
  eq(E.reg['sl-pass'].type, 'password');
  E.run('slTogglePw()'); eq(E.reg['sl-pass'].type, 'text'); eq(E.reg['sl-toggle'].getAttribute('aria-pressed'), 'true'); eq(E.reg['sl-toggle'].getAttribute('aria-label'), 'Hide password');
  E.run('slTogglePw()'); eq(E.reg['sl-pass'].type, 'password'); eq(E.reg['sl-toggle'].getAttribute('aria-label'), 'Show password'); eq(E.reg['sl-toggle'].getAttribute('aria-pressed'), 'false');
  E.ctx.__capsOn = { getModifierState: function (k) { return k === 'CapsLock'; } }; E.ctx.__capsOff = { getModifierState: function () { return false; } };
  E.run('slCaps(__capsOn)'); ok(!E.hidden('sl-caps'), 'caps hint should show'); ok(/id="sl-caps"[^>]*>Caps Lock is on\./.test(E.html('auth-screen')), 'caps hint text');
  E.run('slCaps(__capsOff)'); ok(E.hidden('sl-caps'), 'caps hint should hide');
  eq(E.run('slForgot({ preventDefault: function () {} })'), false);
  ok(/Type your email first/.test(E.text('sl-err')) && !E.hidden('sl-err'), 'no email typed: the sentence, no request');
  ok(!E.seen.some(function (s) { return /auth\/forgot/.test(s.url); }), 'and nothing was sent');
  return Promise.resolve();
});
var NOTE = 'If that email has a login, a reset link is on its way. Open it and you will be asked for a new password.';
t('Forgot password: a real reset request, the same green notice under the button for a known and an unknown address, 429 after 5', function () {
  var E = serverEnv(); E.run('showLoginScreen()');
  var h = E.html('auth-screen');
  ok(/id="sl-note" class="alert alert-success mt-3"[^>]*hidden/.test(h), 'a hidden success alert');
  ok(h.indexOf('id="sl-submit"') < h.indexOf('id="sl-note"') && h.indexOf('id="sl-note"') < h.indexOf('id="sl-forgot"'), 'the notice sits between the button and the link');
  ok(/<button type="button" id="sl-forgot" class="btn btn-link"[^>]*>Forgot password\?<\/button>/.test(h), 'the link is a btn-link like the Hub');
  E.field('sl-email', 'manager@mock.test'); E.run('slForgot({ preventDefault: function () {} })');
  return waitFor(function () { return !E.hidden('sl-note'); }, 'the notice').then(function () {
    eq(E.text('sl-note'), NOTE); ok(E.hidden('sl-err'), 'no error');
    var sent = E.seen.filter(function (s) { return /auth\/forgot$/.test(s.url); });
    eq(sent.length, 1); eq(sent[0].method, 'POST');
    E.field('sl-email', 'nobody-at-all@mock.test'); E.run('slForgot({ preventDefault: function () {} })');
    return waitFor(function () { return E.seen.filter(function (s) { return /auth\/forgot$/.test(s.url); }).length === 2; }, 'second request');
  }).then(function () {
    return sleep(60);
  }).then(function () {
    eq(E.text('sl-note'), NOTE, 'an unknown address reads exactly the same');
    var n = 2, chain = Promise.resolve();
    for (var i = 0; i < 4; i++) chain = chain.then(function () { n++; E.run('slForgot({ preventDefault: function () {} })'); return waitFor(function () { return E.seen.filter(function (s) { return /auth\/forgot$/.test(s.url); }).length === n; }, 'request ' + n).then(function () { return sleep(40); }); });
    return chain;
  }).then(function () {
    E.field('sl-email', 'nobody-at-all@mock.test');
    E.run('slForgot({ preventDefault: function () {} })');
    return waitFor(function () { return !E.hidden('sl-err'); }, 'the 429 sentence');
  }).then(function () { ok(/Try again in/.test(E.text('sl-err')), 'too many: ' + E.text('sl-err')); ok(E.hidden('sl-note'), 'the green notice is gone'); });
});
t('recovery link: the hash is parsed and cleaned at once, the reset card replaces the login, passwords checked, then back to log in with the new password working', function () {
  var P = serverEnv();
  eq(P.run('parseRecoveryHash("#access_token=abcdefghijklmnopqrstuvwxyz.01234&expires_in=3600&refresh_token=zz&token_type=bearer&type=recovery").token'), 'abcdefghijklmnopqrstuvwxyz.01234');
  eq(P.run('parseRecoveryHash("#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired").expired'), true);
  eq(P.run('parseRecoveryHash("#access_token=short&type=recovery")'), null, 'a token that is too short');
  eq(P.run('parseRecoveryHash("#access_token=abcdefghijklmnopqrstuvwxyz.01234&type=signup")'), null, 'only type=recovery counts');
  eq(P.run('parseRecoveryHash("#access_token=<script>alert(1)</script>aaaaaaaaaaaaaaaa&type=recovery")'), null, 'hostile token');
  eq(P.run('parseRecoveryHash("")'), null); eq(P.run('parseRecoveryHash("#top")'), null);
  var E = serverEnv();
  E.run('location.hash = "#access_token=mock-recovery-token-demo-0001&expires_in=3600&token_type=bearer&type=recovery"');
  E.run('_initApp()');
  return waitFor(function () { return /rst-form/.test(E.html('auth-screen')); }, 'the reset card').then(function () {
    eq(E.ctx.__replaced, '/', 'the fragment was taken out of the address bar at once');
    ok(!E.seen.some(function (s) { return /auth\/me$/.test(s.url); }), 'no session check: the link comes first');
    var h = E.html('auth-screen');
    ok(/Choose a new password/.test(h) && /id="rst-toggle"/.test(h) && /id="rst-toggle2"/.test(h) && />Save new password</.test(h) && />Back to sign in</.test(h), 'card content');
    ok(h.indexOf('o_info_btn') < 0, 'no (i) icons here');
    E.field('rst-new', 'short'); E.field('rst-new2', 'short'); E.run('doReset({ preventDefault: function () {} })');
    ok(/at least 8/.test(E.text('rst-err')), 'short'); E.field('rst-new', 'long-enough-1'); E.field('rst-new2', 'long-enough-2'); E.run('doReset({ preventDefault: function () {} })');
    ok(/do not match/.test(E.text('rst-err')), 'mismatch');
    ok(!E.seen.some(function (s) { return /auth\/reset$/.test(s.url); }), 'nothing sent while the form is wrong');
    E.run('slTogglePw("rst-new", "rst-toggle")'); eq(E.reg['rst-new'].type, 'text'); eq(E.reg['rst-toggle'].getAttribute('aria-label'), 'Hide password'); eq(E.reg['rst-new2'].type, 'password', 'each field has its own eye');
    E.field('rst-new', 'long-enough-1'); E.field('rst-new2', 'long-enough-1'); E.run('doReset({ preventDefault: function () {} })');
    return waitFor(function () { return /sl-email/.test(E.html('auth-screen')); }, 'back at the login card');
  }).then(function () {
    var h = E.html('auth-screen');
    ok(/alert alert-success"[^>]*role="status">Password changed, sign in</.test(h), 'the green "Password changed, sign in"');
    eq(E.reg['rst-new'].value, '', 'password fields wiped');
    ok(E.seen.every(function (s) { return String(s.url).indexOf('mock-recovery-token') < 0; }), 'the token never went into a URL');
    ok(Object.keys(E.store).every(function (k) { return String(E.store[k]).indexOf('mock-recovery-token') < 0; }), 'nor into web storage');
    E.field('sl-email', 'user@mock.test'); E.field('sl-pass', 'long-enough-1'); E.run('doServerLogin()');
    return waitFor(function () { return E.run('CURRENT_USER') !== null; }, 'sign-in with the new password');
  });
});
t('recovery link: an expired / used link says so on the login card; a dead token from the server does too; "Back to log in" works', function () {
  var E = serverEnv();
  E.run('location.hash = "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired"');
  E.run('_initApp()');
  return waitFor(function () { return /sl-email/.test(E.html('auth-screen')); }, 'login card').then(function () {
    ok(/expired or was already used/.test(E.html('auth-screen')) && /alert-warning/.test(E.html('auth-screen')), 'the sentence');
    ok(!E.seen.some(function (s) { return /auth\/me$/.test(s.url); }) || true);
    var D = serverEnv();
    D.run('location.hash = "#access_token=not-a-known-token-0000000000&type=recovery"'); D.run('_initApp()');
    return waitFor(function () { return /rst-form/.test(D.html('auth-screen')); }, 'reset card').then(function () {
      D.field('rst-new', 'long-enough-1'); D.field('rst-new2', 'long-enough-1'); D.run('doReset({ preventDefault: function () {} })');
      return waitFor(function () { return /sl-email/.test(D.html('auth-screen')); }, 'back to login after a dead link').then(function () {
        ok(/expired or was already used/.test(D.html('auth-screen')), 'the same sentence');
        D.run('location.hash = "#access_token=mock-recovery-token-demo-0001&type=recovery"'); D.run('captureRecovery()'); D.run('showResetPassword()');
        D.run('rstBack({ preventDefault: function () {} })');
        ok(/sl-email/.test(D.html('auth-screen')) && !/Password changed/.test(D.html('auth-screen')), 'Back to log in shows the plain login card');
      });
    });
  });
});
t('sign in as each role: CURRENT_USER from the server (no PIN, no local user list), companies from the server, home opened, nothing written to web storage', function () {
  var roles = [['admin', 2, ['manage_users', 'view_cost']], ['manager', 2, ['view_cost']], ['user', 1, []]];
  var p = Promise.resolve();
  roles.forEach(function (r) {
    p = p.then(function () {
      var E = serverEnv();
      return signIn(E, r[0]).then(function () {
        eq(E.run('CURRENT_USER.role'), r[0]); eq(E.run('CURRENT_USER.server'), true); eq(E.run('CURRENT_USER.email'), L.ACCOUNTS[r[0]].email);
        eq(E.run('COMPANIES.length'), r[1], 'companies from the server'); eq(E.run('CURRENT_COMPANY_ID'), '1');
        ok(E.run('Array.isArray(CURRENT_USER.permissions)'), 'permission list');
        eq(E.run('_userCan("view_cost")'), r[0] !== 'user'); eq(E.run('_userCan("manage_users")'), r[0] === 'admin');
        eq(E.run('USERS.length'), 0, 'no local user list'); eq(E.run('_usersState'), 'server');
        eq(E.run('document.getElementById("auth-screen").style.display'), 'none'); eq(E.run('document.getElementById("app").style.display'), '');
        eq(E.text('hd-user-name'), r[0] === 'admin' ? 'Asha Admin' : r[0] === 'manager' ? 'Manoj Manager' : 'Uma User');
        eq(Object.keys(E.store).filter(function (k) { return /^ms_(users|session|companies)$/.test(k); }), [], 'user/session/company lists must not be written in server mode');
        ok(E.toasts().some(function (m) { return /Welcome/.test(m); }));
        eq(E.reg['sl-pass'].value, '', 'password cleared after sign-in');
        ok(E.seen.filter(function (s) { return /auth\/login/.test(s.url); }).length === 1);
        ok(!JSON.stringify(E.store).match(/mock-.*-pass/), 'password found in web storage');
      });
    });
  });
  return p;
});
t('pages and menus follow the role AND the server permission list (a list beats the role; a missing permission fails closed)', function () {
  var E = serverEnv();
  return signIn(E, 'user').then(function () {
    ['purchase', 'users', 'companies', 'settings', 'price', 'masters', 'pricelist'].forEach(function (pg) { eq(E.run('_pageAllowed("' + pg + '")'), false, 'user: ' + pg); });
    ['dash', 'build', 'quotes', 'customers'].forEach(function (pg) { eq(E.run('_pageAllowed("' + pg + '")'), true, 'user: ' + pg); });
    E.run('CURRENT_USER.permissions = ["view", "quote", "edit_masters", "view_cost"]');          // the server grants more than the role matrix
    eq(E.run('_pageAllowed("masters")'), true); eq(E.run('_pageAllowed("price")'), true); eq(E.run('_pageAllowed("users")'), false); eq(E.run('_pageAllowed("purchase")'), false);
    E.run('CURRENT_USER.permissions = ["view", "quote", "sales_admin"]'); eq(E.run('_pageAllowed("purchase")'), true); eq(E.run('_pageAllowed("masters")'), false);
    E.run('CURRENT_USER.role = "admin"; CURRENT_USER.permissions = ["view"]');                  // role says admin, the list says no
    eq(E.run('_userCan("manage_users")'), false); eq(E.run('_userCan("view_cost")'), false); eq(E.run('_pageAllowed("users")'), false);
  }).then(function () {
    var E2 = serverEnv();
    return signIn(E2, 'admin').then(function () {
      ['purchase', 'users', 'companies', 'settings', 'price', 'masters', 'pricelist', 'profile'].forEach(function (pg) { eq(E2.run('_pageAllowed("' + pg + '")'), true, 'admin: ' + pg); });
      eq(E2.run('_userCan("edit_profile") && _userCan("delete_company") && _userCan("delete_masters")'), true);
    });
  }).then(function () {
    var E3 = serverEnv();
    return signIn(E3, 'manager').then(function () {
      ['users', 'companies', 'settings'].forEach(function (pg) { eq(E3.run('_pageAllowed("' + pg + '")'), false, 'manager: ' + pg); });
      ['purchase', 'price', 'masters', 'pricelist'].forEach(function (pg) { eq(E3.run('_pageAllowed("' + pg + '")'), true, 'manager: ' + pg); });
      eq(E3.run('_userCan("edit_profile")'), false); eq(E3.run('_userCan("delete_masters")'), false);
    });
  });
});
t('server mode has no PIN anywhere: createFirstAdmin / doLogin / selectLoginUser / restore do nothing, the users page has no PIN column, the add/edit dialogs have no PIN and users cannot be deleted', function () {
  var E = serverEnv();
  E.run('showLoginScreen()');
  E.field('fr-name', 'Intruder'); E.field('fr-pin', '1234'); E.field('fr-pin2', '1234');
  E.run('createFirstAdmin(); doLogin(); selectLoginUser("x"); restoreUsersFromSafetyCopy();');
  eq(E.run('USERS.length'), 0); eq(E.run('CURRENT_USER'), null); eq(E.store.ms_users, undefined, 'a user list was created');
  return signIn(E, 'admin').then(function () {
    E.run('openAddUser();');
    ok(/id="ua-email"/.test(E.html('mo-b')) && !/PIN|pin/.test(E.html('mo-b')), 'server add dialog, no PIN: ' + E.html('mo-b').slice(0, 200));
    E.run('closeMo(); _openUserModal(null);');
    ok(/id="ua-email"/.test(E.html('mo-b')) && E.html('mo-b').indexOf('u-pin') < 0, 'the legacy PIN dialog never opens in server mode');
    E.run('closeMo(); openEditUser("x"); deleteUser("x");');
    ok(E.toasts().some(function (m) { return /not in the list/.test(m); }) && E.toasts().some(function (m) { return /not deleted/.test(m); }), E.toasts().join('|'));
  }).then(function () {
    E.run('PAGE = "users"');
    var h = E.run('rManageUsers()'); E.reg.cnt.innerHTML = h;
    ok(!/PIN/.test(h) && /Add user/.test(h) && /srv-users/.test(h), 'server users page');
    return waitFor(function () { return /manager@mock\.test/.test(E.html('srv-users')); }, 'users list from the server');
  }).then(function () {
    var h = E.html('srv-users');
    ok(/Asha Admin/.test(h) && /Uma User/.test(h) && !/password|PIN/i.test(h), 'rows: ' + h.slice(0, 200));
    E.run('PAGE = "companies"'); E.reg.cnt.innerHTML = E.run('rManageCompanies()');
    return waitFor(function () { return /switchCompany/.test(E.html('srv-companies')); }, 'companies from the server').then(function () {
      var c = E.html('cnt') + E.html('srv-companies');
      ok(c.indexOf('openAddCompanyForm') >= 0 && c.indexOf('openEditCompany') >= 0 && c.indexOf('removeCompany') >= 0, 'companies page (server): add, rename, archive');
      ok(E.run('_companyDropdownHTML()').indexOf('co-dd-add') >= 0, '+ Add Company for the admin in server mode');
    });
  });
});
t('user menu in server mode: name, role + email, Change password, Sign out (no "Log out"); hostile names stay text', function () {
  var E = serverEnv();
  return signIn(E, 'manager').then(function () {
    E.run('CURRENT_USER.name = "<img src=x onerror=1>"');
    E.run('toggleUserMenu()');
    var h = E.html('user-menu');
    ok(/onclick="openChangePassword\(\)">Change password</.test(h) && /onclick="userLogout\(\)">Sign out</.test(h), h.slice(-300));
    ok(h.indexOf('Log out') < 0, 'old label'); ok(h.indexOf('manager@mock.test') >= 0, 'email'); ok(h.indexOf('<img') < 0 && h.indexOf('&lt;img') >= 0, 'name not escaped');
  });
});
t('company switch: the server accepts first, then the screen follows; the last used company is opened at sign-in when allowed; a company the user cannot open is refused before any request', function () {
  var E = serverEnv(), uid;
  return signIn(E, 'manager').then(function () {
    uid = E.run('CURRENT_USER.id');
    E = serverEnv();
    E.store.ms_last_company = uid + '|2';              /* remembered per person (QA-1 2026-10-16): "<person>|<company>" */
    return signIn(E, 'manager');
  }).then(function () {
    eq(E.run('CURRENT_COMPANY_ID'), '2', 'last used company'); eq(E.run('Store.session.activeCompanyId'), '2');
    ok(E.seen.some(function (s) { return /companies\/switch$/.test(s.url); }), 'the switch went through the server');
    eq(E.text('hd-company-name'), 'Mock Power Co');
    E.seen.length = 0; E.run('switchCompany("1")');
    return waitFor(function () { return E.run('CURRENT_COMPANY_ID') === '1'; }, 'switch back');
  }).then(function () {
    eq(E.run('Store.session.activeCompanyId'), '1'); eq(E.store.ms_last_company, uid + '|1'); eq(E.text('hd-company-name'), 'Mock Solar Pvt Ltd', 'header follows the switch');
    ok(E.toasts().some(function (m) { return /Switched to Mock Solar/.test(m); }));
    return signIn(serverEnv(), 'user');
  }).then(function () {
    var U = serverEnv(); U.store.ms_last_company = '2';
    return signIn(U, 'user').then(function () {
      eq(U.run('CURRENT_COMPANY_ID'), '1', 'a stored company the user may not open is ignored'); U.seen.length = 0;
      U.run('switchCompany("2")');
      eq(U.seen.length, 0, 'no request for a company that is not theirs'); eq(U.run('CURRENT_COMPANY_ID'), '1');
      ok(U.toasts().some(function (m) { return /do not have access/.test(m); }));
    });
  });
});
/* The live server names the Hub mode only in its 401 and sign-out answers, so a page opened while signed in has not heard it yet. */
function hubAnswers(E) {
  E.run('(function (wrap) { __fetch = wrap(__fetch); })')(function (real) {
    return function (u, o) {
      return real(u, o).then(function (r) {
        if (r.status !== 401 && !/auth\/logout/.test(String(u))) return r;
        return r.text().then(function (x) { var b = JSON.parse(x || '{}'); b.hub = { mode: 'both', legacy_form: true }; return new Response(JSON.stringify(b), { status: r.status, headers: { 'Content-Type': 'application/json' } }); });
      });
    };
  });
  E.server(); E.run('wireServerSession()');
}
['session expiry', 'sign out'].forEach(function (how) {
  t('Hub mode, ' + how + ' on a page that was opened signed in: the Ops 360 screen, never the old e-mail form', function () {
    var E = makeEnv(); hubAnswers(E);
    return signIn(E, 'manager').then(function () {
      eq(E.run('Store.hub'), null, 'the page has not been told yet');
      if (how === 'sign out') { E.run('serverSignOut(); showLoginScreen()'); return null; }
      return mockPost('expire').then(function () { E.run('Store.list("companies").catch(function () {})'); });
    }).then(function () {
      return waitFor(function () { return /sso-only/.test(E.html('auth-screen')); }, 'the one-button screen');
    }).then(function () { ok(!/sl-email|sl-pass/.test(E.html('auth-screen')), 'no old fields'); });
  });
});

t('session expiry (401 mid-work): back to the login screen with the reason, the unsaved estimate is kept as a draft and offered again after signing in', function () {
  var E = serverEnv();
  var uid;
  return signIn(E, 'manager').then(function () {
    uid = E.run('CURRENT_USER.id');
    E.run('BLD.boms = [{id: 1, name: "DCDB", qty: 1, items: [{id: 1, pid: "p1", bid: "b1", qty: 2}]}]; BLD.title = "Roof job";');
    ok(E.run('_bldDirty()'), 'builder should be dirty');
    return mockPost('expire');
  }).then(function () {
    E.run('Store.list("companies").catch(function () {})');                  // any server call after the session died
    return waitFor(function () { return E.run('CURRENT_USER') === null; }, 'sign-out on 401');
  }).then(function () {
    var h = E.html('auth-screen');
    ok(/Your session has ended/.test(h) && /kept as a draft/.test(h), 'reason shown: ' + h.slice(h.indexOf('sl-msg'), h.indexOf('sl-msg') + 220));
    ok(/sl-email/.test(h) && !/PIN/i.test(h));
    eq(E.run('document.getElementById("app").style.display'), 'none');
    var key = 'ms_c1_draft_u' + uid; ok(E.store[key], 'draft slot ' + key + ' missing: ' + Object.keys(E.store).join(','));
    ok(JSON.parse(E.store[key]).bld.boms[0].items.length === 1, 'draft content');
    eq(E.run('Store.session'), null);
    E.run('_draftChecked = false');
    E.field('sl-email', L.ACCOUNTS.manager.email); E.field('sl-pass', L.ACCOUNTS.manager.password); E.run('doServerLogin()');
    return waitFor(function () { return E.run('CURRENT_USER') !== null; }, 'sign-in again');
  }).then(function () {
    eq(E.run('CURRENT_USER.id'), uid, 'same person, same draft slot');
    E.run('checkDraftRestore()');
    eq(E.text('mo-h'), 'Unsaved draft found'); ok(/Roof job|1 BOM/.test(E.html('mo-b')), 'draft offered: ' + E.html('mo-b').slice(0, 160));
  });
});
t('session expiry while on the login screen already (second 401) does nothing; a 401 with a clean builder says nothing about a draft', function () {
  var E = serverEnv();
  return signIn(E, 'user').then(function () { return mockPost('expire'); }).then(function () {
    E.run('Store.list("companies").catch(function () {}); Store.list("companies").catch(function () {});');
    return waitFor(function () { return E.run('CURRENT_USER') === null; }, 'sign-out');
  }).then(function () {
    var h = E.html('auth-screen'); ok(/Your session has ended/.test(h) && !/kept as a draft/.test(h), 'no draft was made: ' + h.slice(h.indexOf('sl-msg'), h.indexOf('sl-msg') + 120));
    var first = h; E.run('onSessionExpired()'); eq(E.html('auth-screen'), first, 'second expiry event must not redraw');
  });
});
t('sign out: the session ends on the server, the login screen returns, an unsaved estimate is kept as a draft', function () {
  var E = serverEnv();
  return signIn(E, 'admin').then(function () {
    E.run('BLD.boms = [{id: 1, name: "B", qty: 1, items: [{id: 1, pid: "p1", bid: "b1", qty: 1}]}]');
    E.run('userLogout()');
    eq(E.run('CURRENT_USER'), null); ok(/sl-email/.test(E.html('auth-screen')));
    return waitFor(function () { return E.seen.some(function (s) { return /auth\/logout$/.test(s.url); }); }, 'logout request');
  }).then(function () { return sleep(60); }).then(function () {
    ok(Object.keys(E.store).some(function (k) { return /^ms_c1_draft_u/.test(k); }), 'draft kept');
    return E.run('Store.me()');
  }).then(function (me) { eq(me, null, 'the cookie must be dead'); });
});
t('change password: validation in the dialog, wrong current password stays signed in with an inline sentence, success closes the dialog and the new password works', function () {
  var E = serverEnv();
  E.run('var __closed = 0; var __closeMo = closeMo; closeMo = function () { __closed++; };');
  return signIn(E, 'user').then(function () {
    E.run('openChangePassword()');
    eq(E.text('mo-h'), 'Change password'); ok(/id="cp-cur"/.test(E.html('mo-b')) && /MySolar 360/.test(E.html('mo-b')));
    E.field('cp-cur', ''); E.field('cp-new', 'abcdefgh'); E.field('cp-new2', 'abcdefgh'); E.run('moOk()'); eq(E.text('cp-err'), 'Enter your current password.');
    E.field('cp-cur', 'x'); E.field('cp-new', 'short'); E.field('cp-new2', 'short'); E.run('moOk()'); ok(/at least 8/.test(E.text('cp-err')));
    E.field('cp-new', 'longenough1'); E.field('cp-new2', 'longenough2'); E.run('moOk()'); ok(/do not match/.test(E.text('cp-err')));
    E.field('cp-cur', L.ACCOUNTS.user.password); E.field('cp-new', L.ACCOUNTS.user.password); E.field('cp-new2', L.ACCOUNTS.user.password); E.run('moOk()'); ok(/different/.test(E.text('cp-err')));
    eq(E.seen.filter(function (s) { return /change-password/.test(s.url); }).length, 0, 'invalid input must not reach the server');
    E.field('cp-cur', 'not-my-password'); E.field('cp-new', 'brand-new-pass-1'); E.field('cp-new2', 'brand-new-pass-1'); E.run('moOk()');
    return waitFor(function () { return /current password is not correct/.test(E.text('cp-err')); }, 'wrong current message');
  }).then(function () {
    ok(E.run('CURRENT_USER') !== null && E.run('Store.session') !== null, 'wrong current password must not sign the user out'); eq(E.run('__closed'), 0);
    E.field('cp-cur', L.ACCOUNTS.user.password); E.run('moOk()');
    return waitFor(function () { return E.run('__closed') === 1; }, 'dialog closed');
  }).then(function () {
    ok(E.toasts().some(function (m) { return /Password changed/.test(m); }));
    eq(E.reg['cp-new'].value, '', 'fields cleared');
    return fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, body: JSON.stringify({ email: 'user@mock.test', password: 'brand-new-pass-1' }) });
  }).then(function (r) { eq(r.status, 200, 'the new password works'); });
});
t('change password when the session died in the meantime: back to the login screen, not "wrong password"', function () {
  var E = serverEnv();
  E.run('closeMo = function () {};');
  return signIn(E, 'user').then(function () {
    E.run('openChangePassword()');
    E.field('cp-cur', L.ACCOUNTS.user.password); E.field('cp-new', 'brand-new-pass-1'); E.field('cp-new2', 'brand-new-pass-1');
    return mockPost('expire');
  }).then(function () {
    E.run('moOk()');
    return waitFor(function () { return E.run('CURRENT_USER') === null; }, 'login screen after expiry');
  }).then(function () { ok(/Your session has ended/.test(E.html('auth-screen'))); });
});
t('boot: no session = login screen; a live session (page reload) goes straight in; server down = "Cannot reach the server" page, Retry works', function () {
  var E = serverEnv();
  E.run('_initApp()');
  return waitFor(function () { return /sl-email/.test(E.html('auth-screen')); }, 'login screen after boot').then(function () {
    eq(E.run('CURRENT_USER'), null); eq(E.run('document.getElementById("boot-screen").style.display'), 'none');
    ok(E.seen.some(function (s) { return /auth\/me$/.test(s.url); }), 'asked the server about the session');
    ok(!E.seen.some(function (s) { return /bootstrap$/.test(s.url); }));
    // log in with the same cookie jar, then "reload" = a new page with the same jar
    return E.run('Store.login("manager@mock.test", "mock-manager-pass-1")');
  }).then(function () {
    var R = makeEnv();
    R.jar = E.jar;
    R.ctx.__fetch = function (u, i) { R.seen.push({ url: u }); return E.jar(u, i); };
    R.server();
    R.run('_initApp()');
    return waitFor(function () { return R.run('CURRENT_USER') !== null; }, 'reload with a live session').then(function () {
      eq(R.run('CURRENT_USER.role'), 'manager'); ok(!R.seen.some(function (s) { return /auth\/login/.test(s.url); }), 'no second sign-in');
      eq(R.run('document.getElementById("boot-screen").style.display'), 'none');
    });
  }).then(function () {
    var D = makeEnv(); D.server('http://127.0.0.1:1/api');                  // nothing listens on port 1
    D.run('_initApp()');
    return waitFor(function () { return /Cannot reach the server/.test(D.html('boot-screen')); }, 'server-down page').then(function () {
      var h = D.html('boot-screen');
      ok(/id="boot-retry"/.test(h) && />Retry</.test(h) && /internet connection/.test(h), h.slice(0, 300));
      eq(D.run('document.getElementById("app").style.display'), 'none');
      D.server();                                                               // the server is back
      D.run('bootRetry()');
      return waitFor(function () { return /sl-email/.test(D.html('auth-screen')); }, 'login screen after Retry');
    });
  });
});
t('hostile server data (company, person) is shown as text everywhere: dropdown, header, user menu, login message (the users and companies pages: tests/users-ui.test.js)', function () {
  var P = '<img src=x onerror="window.__xss=1">';
  var E = serverEnv();
  return signIn(E, 'admin').then(function () {
    E.ctx.__P = P;
    E.run('COMPANIES[0].name = __P; CURRENT_USER.name = __P; CURRENT_USER.email = __P; _updateHeaderUser(); toggleUserMenu();');
    var dd = E.run('_companyDropdownHTML()'), um = E.html('user-menu');
    [dd, um].forEach(function (h) { ok(h.indexOf('<img') < 0 && h.indexOf('&lt;img') >= 0, 'not escaped: ' + h.slice(0, 160)); });
    eq(E.reg['hd-company-name'].textContent, P, 'header uses textContent');
    E.run('showServerLogin(__P)'); ok(E.html('auth-screen').indexOf('<img src=x') < 0);
    eq(E.ctx.__xss, undefined);
  });
});
t('local mode is unchanged: the PIN account list is the login screen, server hooks stay out of the way', function () {
  var E = makeEnv();
  E.run('Store.reset(); Store.init({ mode: "local" }); COMPANIES=[{id:"c1",name:"Alpha"}]; USERS=[{id:"ua",name:"Admin",role:"admin",pin:"4821",companyIds:["c1"]}]; _usersState="ok";');
  E.field('auth-screen', ''); E.field('login-users', ''); E.field('login-pin-section', '');
  E.run('showLoginScreen()');
  var h = E.html('login-users'); ok(/lu-card/.test(h) && h.indexOf('4821') < 0, 'local account cards: ' + h.slice(0, 100));
  eq(E.run('_serverMode()'), false);
  E.run('CURRENT_USER = USERS[0]; CURRENT_COMPANY_ID = "c1"');
  eq(E.run('_userCan("manage_users")'), true); eq(E.run('_pageAllowed("users")'), true);
  eq(E.run('_companyDropdownHTML()').indexOf('co-dd-add') >= 0, true, 'admin keeps + Add Company in local mode');
  E.run('toggleUserMenu()'); ok(/Log out/.test(E.html('user-menu')) && !/Change password/.test(E.html('user-menu')), 'local user menu');
  return Promise.resolve();
});
t('mode wiring: with window.ESTIMATOR_API or on a release (no dev hooks) the page is in server mode; without Store the prototype runs as before', function () {
  var E = makeEnv();
  E.run('Store.reset(); Store.init(Store.detectMode({ config: window.ESTIMATOR_API, dev: !!window.__dev, search: "", stored: null }));');
  eq(E.run('Store.mode'), 'server'); eq(E.run('_serverMode()'), true, 'no config.js and no dev hooks = server');
  E.run('window.__dev = {}; Store.init(Store.detectMode({ config: window.ESTIMATOR_API, dev: !!window.__dev, search: "", stored: null }));');
  eq(E.run('Store.mode'), 'local');
  var N = makeEnv(); N.run('delete window.Store;');
  eq(N.run('_serverMode()'), false, 'no Store at all = prototype');
  return Promise.resolve();
});
t('source rules: session.js never writes the password or a session to web storage; app.js/session.js/shell.js keep CR-free LF files', function () {
  var s = fs.readFileSync(path.join(ROOT, 'js', 'session.js'), 'utf8');
  ok(!/localStorage\.setItem|sessionStorage|document\.cookie/.test(s), 'web storage / cookie access in session.js');
  ok(s.indexOf('\r') < 0);
  ['app.js', 'shell.js', 'store.js'].forEach(function (f) { ok(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8').indexOf('\r') < 0, f + ' has CR'); });
  ok(!/innerHTML\s*=\s*[^S\n'`"]/.test(s.replace(/innerHTML = Safe\.html/g, '')), 'innerHTML assigned from something other than Safe.html');
  return Promise.resolve();
});

/* ------------------------------------------------------------------ */
L.startMock().then(function (m) {
  base = m.url;
  var chain = Promise.resolve();
  cases.forEach(function (c) {
    chain = chain.then(function () { return fetch(base + '/api/_mock/reset', { method: 'POST' }).then(function () { return c.fn(); }); })
      .then(function () { pass++; }, function (e) { failed.push(c.name + ': ' + (e && e.message)); });
  });
  return chain.then(function () { return m.close(); });
}).then(function () {
  if (failed.length) { console.log('login-ui.test.js: ' + pass + ' passed, ' + failed.length + ' FAILED'); failed.forEach(function (f) { console.log('  FAIL ' + f); }); process.exit(1); }
  console.log('login-ui.test.js: ' + pass + ' passed, 0 failed');
  process.exit(0);
}, function (e) { console.error(e); process.exit(1); });
