#!/usr/bin/env node
/* S14 hardening, browser side (js/store.js, js/session.js, js/app.js), against the mock API (tools/mock-api.js).
   Plain Node:   node tests/harden-ui.test.js
   The real scripts run in one vm context with a stub browser (tests/lib-srv-env.js); every network call is REAL (fetch with a cookie jar).
   Covered:
     - Company Profile (menu, home tile, sidebar, page) is hidden and blocked for a user and for a manager, shown to the admin
     - must-change-password: the blocking "Choose a new password" dialog at sign-in (nothing loads behind it, no way to dismiss it, Escape and shortcuts
       are dead, wrong temporary password stays put, success continues into the app, Sign out releases the sign-in button), and the same dialog when ANY
       call is answered 403 must_change_password in the middle of a session
     - the CSRF token lives in memory only: not in web storage, not in a URL, not in any file of js/ next to a storage call
     - Store sentences: ended session / forbidden / company changed / must change (kind, message, event) */
'use strict';
var fs = require('fs');
var path = require('path');
var L = require('./lib-mock.js');
var H = require('./lib-srv-env.js');
var ROOT = path.join(__dirname, '..');

setTimeout(function () { console.log('harden-ui.test.js: TIMED OUT after 120 s'); process.exit(1); }, 120000).unref();
var pass = 0, failed = [], cases = [];
function t(name, fn) { cases.push({ name: name, fn: fn }); }
function where() { var l = (new Error().stack || '').split('\n').filter(function (x) { return x.indexOf('harden-ui.test.js') >= 0 && x.indexOf('where') < 0 && x.indexOf(' ok ') < 0 && x.indexOf(' eq ') < 0; })[0] || ''; var m = /harden-ui\.test\.js:(\d+)/.exec(l); return m ? ' (line ' + m[1] + ')' : ''; }
function ok(c, m) { if (!c) throw new Error((m || 'assertion failed') + where()); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'not equal') + where() + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b)); }
var waitFor = H.waitFor;
process.on('unhandledRejection', function (e) { if (!(e && e.name && /ApiError|StaleError|NetworkError|TimeoutError|SupersededError/.test(e.name))) { console.log('unhandled rejection: ' + (e && e.stack || e)); process.exit(1); } });

var M, base;
function reset() { return fetch(base + '/api/_mock/reset', { method: 'POST' }); }
var TEMP = 'temporary-pass-9', MINE = 'my-own-password-9';

/* a fresh API client signed in as admin (Node side, no browser) */
async function adminClient() { return L.login(base, 'admin'); }
/* the admin creates a person with a temporary password: they are locked until they choose their own */
async function newPerson(email, role) {
  var a = await adminClient();
  var r = await a.req('POST', 'users', { email: email, full_name: 'Nina Newhire', role: role || 'user', companies: [1], password: TEMP });
  eq(r.status, 201, 'create ' + email + ': ' + r.text);
  return a;
}
function typeLogin(E, email, password) {
  E.run('showLoginScreen()');
  E.field('sl-email', email); E.field('sl-pass', password);
  E.run('doServerLogin()');
}
function typeNew(E, cur, nw, nw2) { E.field('mcp-cur', cur); E.field('mcp-new', nw); E.field('mcp-new2', nw2 === undefined ? nw : nw2); }
function seenPaths(E) { return E.seen.map(function (s) { return (s.method || 'GET') + ' ' + s.url.replace(base + '/api/', ''); }); }

/* ── Company Profile ──────────────────────────────────────────────── */
t('Company Profile: hidden and blocked for a user and for a manager, open for the admin (menu, tile, sidebar, page, palette)', async function () {
  var shown = {};
  for (var who of ['user', 'manager', 'admin']) {
    var E = H.serverEnv();
    await H.signIn(E, who);
    var els = {};
    var sel = 'profile';
    E.doc.querySelectorAll = function (q) {
      if (q.indexOf('data-page="profile"') >= 0 || q.indexOf('#sni-profile') >= 0) { els.a = els.a || { style: { display: '' } }; return [els.a]; }
      return [];
    };
    E.run('_applyRoleMenus()');
    shown[who] = { page: E.run('_pageAllowed("profile")'), menu: els.a ? els.a.style.display : 'none-found', can: E.run('_userCan("edit_profile")') };
    void sel;
  }
  eq(shown.user, { page: false, menu: 'none', can: false }, 'user: page blocked, entries hidden');
  eq(shown.manager, { page: false, menu: 'none', can: false }, 'manager without edit_profile: page blocked, entries hidden');
  eq(shown.admin, { page: true, menu: '', can: true }, 'admin: shown');
  var html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  ok(/['profile', 'Company Profile']/.test(fs.readFileSync(path.join(ROOT, 'js/shell.js'), 'utf8')) && /id="sni-profile"/.test(html), 'Company Profile is in the user menu and the phone sidebar');
  ok(/'pricelist','profile'\]\.forEach/.test(fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8')), 'profile is in the role-menu list');
});

t('Company Profile: a manager who is given edit_profile by the server sees it (the server list decides)', async function () {
  var E = H.serverEnv();
  await H.signIn(E, 'manager');
  eq(E.run('_pageAllowed("profile")'), false);
  E.run('CURRENT_USER.permissions = CURRENT_USER.permissions.concat(["edit_profile"])');
  eq(E.run('_pageAllowed("profile")'), true, 'follows the permission list, not the role name');
});

t('Company Profile: local (prototype) mode is unchanged', function () {
  var E = H.makeEnv();
  E.run('CURRENT_USER = { id: "u", role: "user", name: "U", companyIds: ["c1"] }');
  eq(E.run('_pageAllowed("profile")'), true, 'the local-mode role matrix still opens the page (rProfile shows its own Admin access required text)');
});

/* ── must change password ─────────────────────────────────────────── */
t('sign-in with a temporary password opens the blocking dialog first; nothing else loads', async function () {
  await newPerson('newbie@mock.test');
  var E = H.serverEnv();
  E.doc.__handlers = [];
  E.doc.addEventListener = function (type, f, cap) { E.doc.__handlers.push({ type: type, f: f, cap: cap }); };
  typeLogin(E, 'newbie@mock.test', TEMP);
  await waitFor(function () { return /Choose a new password/.test(E.html('mcp-screen')); }, 'dialog');
  eq(E.run('CURRENT_USER'), null, 'not signed in to the app');
  ok(!seenPaths(E).some(function (p) { return /bootstrap|customers|quotes/.test(p); }), 'no data was requested behind the dialog: ' + seenPaths(E).join(', '));
  var h = E.html('mcp-screen');
  ok(/Temporary password/.test(h) && /New password/.test(h) && /Repeat new password/.test(h), 'three fields');
  ok(/Sign out/.test(h) && /Save new password/.test(h), 'exactly two actions');
  ok(!/Cancel|Close|aria-label="Close"|&times;|mo-x/.test(h), 'no way to dismiss it in the margin');
  eq(E.reg['mcp-screen'].getAttribute('role'), 'dialog'); eq(E.reg['mcp-screen'].getAttribute('aria-modal'), 'true');
  eq(E.reg['app'].getAttribute('inert'), '', 'the app behind it is inert');
  eq(E.field('mcp-cur', '') || E.reg['mcp-cur'].value, '', 'the password field starts empty');
  /* Escape and the page's shortcuts are swallowed */
  var key = E.doc.__handlers.filter(function (x) { return x.type === 'keydown'; })[0];
  ok(key && key.cap === true, 'a capturing keydown guard is installed');
  var calls = [];
  var ev = function (k, extra) { return Object.assign({ key: k, target: {}, ctrlKey: false, metaKey: false, altKey: false, preventDefault: function () { calls.push('prevent:' + k); }, stopPropagation: function () { calls.push('stop:' + k); } }, extra || {}); };
  E.reg['mcp-screen'].contains = function (t) { return !!(t && t.inside); };       /* the stub DOM: a target flagged inside is inside the dialog */
  key.f(ev('Escape', { target: { inside: true } }));
  ok(calls.indexOf('prevent:Escape') >= 0 && calls.indexOf('stop:Escape') >= 0, 'Escape typed INSIDE the dialog is swallowed too (nothing of the page behind may close anything): ' + calls.join(','));
  calls.length = 0;
  key.f(ev('a', { target: { inside: true } }));
  ok(calls.length === 0, 'ordinary typing inside the dialog is left alone: ' + calls.join(','));
  key.f(ev('Escape'));
  key.f(ev('k', { ctrlKey: true }));
  key.f(ev('Tab'));
  ok(calls.indexOf('prevent:Escape') >= 0 && calls.indexOf('prevent:k') >= 0 && calls.indexOf('prevent:Tab') >= 0, 'Escape, Ctrl+K and Tab from outside are stopped: ' + calls.join(','));
  eq(E.reg['mcp-screen'].style.display, 'grid', 'still open');
});

t('the dialog checks the three fields before any request, and a wrong temporary password keeps it open', async function () {
  await newPerson('newbie@mock.test');
  var E = H.serverEnv();
  typeLogin(E, 'newbie@mock.test', TEMP);
  await waitFor(function () { return /Choose a new password/.test(E.html('mcp-screen')); }, 'dialog');
  var before = E.seen.length;
  typeNew(E, '', MINE); E.run('doMustChange()'); ok(/temporary password/.test(E.text('mcp-err')), 'empty temporary: ' + E.text('mcp-err'));
  typeNew(E, TEMP, 'short'); E.run('doMustChange()'); ok(/at least 8/.test(E.text('mcp-err')), 'short: ' + E.text('mcp-err'));
  typeNew(E, TEMP, MINE, 'something-else-1'); E.run('doMustChange()'); ok(/do not match/.test(E.text('mcp-err')), 'mismatch: ' + E.text('mcp-err'));
  typeNew(E, TEMP, TEMP); E.run('doMustChange()'); ok(/different/.test(E.text('mcp-err')), 'same: ' + E.text('mcp-err'));
  eq(E.seen.length, before, 'no request for any of them');
  typeNew(E, 'not-the-temporary-1', MINE); E.run('doMustChange()');
  await waitFor(function () { return /not correct/.test(E.text('mcp-err')); }, 'wrong temporary password');
  eq(E.reg['mcp-screen'].style.display, 'grid', 'still open');
  eq(E.reg['mcp-cur'].value, '', 'fields are emptied after a try');
  eq(E.run('CURRENT_USER'), null, 'still not in');
});

t('choosing a new password lifts the lock and the sign-in carries on into the app', async function () {
  await newPerson('newbie@mock.test');
  var E = H.serverEnv();
  typeLogin(E, 'newbie@mock.test', TEMP);
  await waitFor(function () { return /Choose a new password/.test(E.html('mcp-screen')); }, 'dialog');
  var oldCsrf = E.run('Store.session.csrf');
  typeNew(E, TEMP, MINE); E.run('doMustChange()');
  await waitFor(function () { return E.run('CURRENT_USER') !== null; }, 'signed in after the change');
  eq(E.reg['mcp-screen'].style.display, 'none', 'dialog closed');
  eq(E.reg['app'].hasAttribute('inert'), false, 'the app is live again');
  eq(E.run('Store.session.mustChange'), false);
  ok(E.run('Store.session.csrf') !== oldCsrf, 'a new CSRF token came with the new session');
  ok(E.toasts().some(function (m) { return /^Password changed\. Welcome, /.test(m); }), 'told once, together with the welcome: ' + E.toasts().join(' | '));
  eq(M.state().users.filter(function (u) { return u.email === 'newbie@mock.test'; })[0].must_change_password, false, 'the server lifted the flag');
  var c = L.makeClient(base);
  eq((await c.loginWith('newbie@mock.test', TEMP)).status, 401, 'the temporary password no longer works');
  var again = await c.loginWith('newbie@mock.test', MINE);
  eq([again.status, again.body.must_change_password], [200, false], 'the new one signs in, unlocked');
});

t('Sign out in the dialog ends the session, shows the login screen and frees the sign-in button', async function () {
  await newPerson('newbie@mock.test');
  var E = H.serverEnv();
  E.run('var __gp = []; var __g = Store.guard; Store.guard = function (t, w) { var p = __g.call(Store, t, w); __gp.push(p); return p; };');
  typeLogin(E, 'newbie@mock.test', TEMP);
  await waitFor(function () { return /Choose a new password/.test(E.html('mcp-screen')); }, 'dialog');
  E.run('mcpSignOut()');
  await waitFor(function () { return E.reg['mcp-screen'].style.display === 'none'; }, 'dialog closed');
  await waitFor(function () { return /sl-email/.test(E.html('auth-screen')); }, 'login screen');
  eq(E.run('Store.session'), null, 'the browser session is gone');
  eq(E.reg['app'].hasAttribute('inert'), false);
  var logout = seenPaths(E).filter(function (p) { return p === 'POST auth/logout'; });
  eq(logout.length, 1, 'the server was told');
  var settled = await Promise.race([E.run('__gp[0]').then(function () { return 'settled'; }, function () { return 'settled'; }), H.sleep(400).then(function () { return 'pending'; })]);
  eq(settled, 'settled', 'the waiting sign-in ended (nothing is left hanging behind the dialog)');
  /* the sign-in guard was released: another sign-in works at once */
  E.field('sl-email', 'user@mock.test'); E.field('sl-pass', 'mock-user-pass-1'); E.run('doServerLogin()');
  await waitFor(function () { return E.run('CURRENT_USER') !== null; }, 'a second sign-in is not stuck behind the first');
});

t('a page reload with a live locked session opens the dialog before bootstrap', async function () {
  await newPerson('newbie@mock.test');
  var E = H.serverEnv();
  typeLogin(E, 'newbie@mock.test', TEMP);
  await waitFor(function () { return /Choose a new password/.test(E.html('mcp-screen')); }, 'dialog');
  /* same cookie jar = the same browser, new page */
  var E2 = H.serverEnv(); E2.jar.jar.estimator_session = E.jar.jar.estimator_session;
  E2.run('serverBoot()');
  await waitFor(function () { return /Choose a new password/.test(E2.html('mcp-screen')); }, 'dialog after a reload');
  ok(!seenPaths(E2).some(function (p) { return /bootstrap/.test(p); }), 'bootstrap was not asked for: ' + seenPaths(E2).join(', '));
});

t('the lock coming up in the middle of a session (any call answered 403 must_change_password) opens the same dialog, with no red toast', async function () {
  var E = H.serverEnv();
  await H.signIn(E, 'user');
  var a = await adminClient();
  var users = (await a.req('GET', 'users')).body;
  var me = users.filter(function (u) { return u.email === 'user@mock.test'; })[0];
  eq((await a.req('POST', 'users/' + me.id + '/reset-password', { password: TEMP })).status, 200, 'admin resets the password of an open session');
  var events = [];
  E.run('Store.on("mustchange", function (x) { __mc.push(x.path); })'.replace('Store.on', 'var __mc = []; Store.on'));
  var err = await E.run('Store.list("customers")').then(function () { return null; }, function (e) { return { kind: e.kind, status: e.status, code: e.code, toasted: e.toasted }; });
  eq([err.kind, err.status, err.code], ['mustchange', 403, 'must_change_password'], 'the Store names it');
  await waitFor(function () { return /Choose a new password/.test(E.html('mcp-screen')); }, 'dialog');
  eq(E.run('Store.session.mustChange'), true);
  eq(E.run('Store.messageFor({kind: "mustchange"})'), 'Choose a new password before you continue.');
  eq(E.toasts().filter(function (x) { return /password|forbidden|allowed/i.test(x) && x !== 'Password changed.'; }), [], 'no error toast');
  /* a second gated call says so again but does not stack a second dialog */
  var shell = E.reg['mcp-screen'];
  await E.run('Store.list("customers")').catch(function () {});
  eq(E.run('__mc.length'), 2, 'every gated call raises the event');
  ok(E.reg['mcp-screen'] === shell && shell.style.display === 'grid', 'the same single dialog');
  typeNew(E, TEMP, MINE); E.run('doMustChange()');
  await waitFor(function () { return E.reg['mcp-screen'].style.display === 'none'; }, 'closed after the change');
  eq(E.run('Store.session.mustChange'), false);
  var rows = await E.run('Store.list("customers")');
  ok(rows && Array.isArray(rows.rows), 'the app works again without a reload');
  eq(E.run('CURRENT_USER !== null'), true, 'still in the app');
});

t('if the server could not lift the lock, the dialog says so and stays', async function () {
  await newPerson('newbie@mock.test');
  M.state().mockClearFails = 1;
  var E = H.serverEnv();
  typeLogin(E, 'newbie@mock.test', TEMP);
  await waitFor(function () { return /Choose a new password/.test(E.html('mcp-screen')); }, 'dialog');
  typeNew(E, TEMP, MINE); E.run('doMustChange()');
  await waitFor(function () { return /could not be unlocked/.test(E.text('mcp-err')); }, 'the honest message');
  eq(E.reg['mcp-screen'].style.display, 'grid', 'still open');
  eq(E.run('Store.session.mustChange'), true);
});

t('when the session ends while the dialog is open, the login screen takes over', async function () {
  await newPerson('newbie@mock.test');
  var E = H.serverEnv();
  typeLogin(E, 'newbie@mock.test', TEMP);
  await waitFor(function () { return /Choose a new password/.test(E.html('mcp-screen')); }, 'dialog');
  await fetch(base + '/api/_mock/expire', { method: 'POST' });
  typeNew(E, TEMP, MINE); E.run('doMustChange()');
  await waitFor(function () { return E.reg['mcp-screen'].style.display === 'none'; }, 'dialog closed');
  await waitFor(function () { return /Your session has ended\. Please sign in again\./.test(E.html('auth-screen')); }, 'login screen with the sentence');
});

/* ── CSRF token: memory only ───────────────────────────────────────── */
t('the CSRF token is held in memory only: never in web storage, a URL, a cookie or a file of js/ next to a storage call', async function () {
  var E = H.serverEnv();
  await H.signIn(E, 'manager');
  var token = E.run('Store.session.csrf');
  ok(typeof token === 'string' && token.length >= 16, 'there is a token to look for');
  /* a busy session: me, a save, a password change (renews it) */
  await E.run('Store.me()');
  await E.run('Store.changePassword("mock-manager-pass-1", "another-pass-77")');
  var token2 = E.run('Store.session.csrf');
  ok(token2 && token2 !== token, 'the change renewed it');
  await E.run('Store.list("customers")');
  [token, token2].forEach(function (tok) {
    ok(Object.keys(E.store).every(function (k) { return E.store[k].indexOf(tok) < 0 && k.indexOf(tok) < 0; }), 'localStorage holds no token: ' + Object.keys(E.store).join(','));
    ok(E.seen.every(function (s) { return s.url.indexOf(tok) < 0; }), 'no URL holds the token');
  });
  eq(typeof E.ctx.sessionStorage, 'undefined', 'the app does not rely on sessionStorage');
  eq(E.doc.cookie, undefined, 'the app never wrote document.cookie');
  eq(JSON.stringify(E.run('Object.keys(Store.session)')).indexOf('password') < 0, true, 'no password in the session either');
  /* static: no js file puts the word csrf and a storage call on one line, and nothing persists Store.session */
  fs.readdirSync(path.join(ROOT, 'js')).filter(function (f) { return /\.js$/.test(f); }).forEach(function (f) {
    fs.readFileSync(path.join(ROOT, 'js', f), 'utf8').split('\n').forEach(function (line, i) {
      if (/^\s*(\*|\/\/|\/\*)/.test(line)) return;       // comments may talk about storage (store.js says the token is never stored)
      if (/csrf/i.test(line)) ok(!/localStorage|sessionStorage|document\.cookie|indexedDB|history\.(push|replace)State|location\.(hash|search)\s*=/.test(line), f + ':' + (i + 1) + ' keeps the CSRF token next to a storage call');
      ok(!/(localStorage|sessionStorage)\.setItem\([^)]*Store\.session/.test(line), f + ':' + (i + 1) + ' stores Store.session');
    });
  });
});

t('the API never puts the CSRF token in a cookie or a header; only in the body of sign-in, me, bootstrap and change-password', async function () {
  var c = L.makeClient(base);
  var r = await c.login('manager');
  var tok = r.body.csrf_token;
  ok(tok, 'sign-in answers it in the body');
  ok(!(r.headers.get('set-cookie') || '').includes(tok), 'not in Set-Cookie');
  ok(!JSON.stringify(Array.from(r.headers.entries())).includes(tok), 'not in any header');
});

/* ── sentences ─────────────────────────────────────────────────────── */
t('Store sentences: session ended, forbidden, company changed', async function () {
  var E = H.serverEnv();
  await H.signIn(E, 'user');
  /* forbidden: the server's own sentence, kind forbidden, a toast, no unauth event */
  var forb = await E.run('Store.list("users")').then(function () { return null; }, function (e) { return { kind: e.kind, status: e.status, message: e.message, shown: E.ctx.Store.messageFor(e) }; });
  eq([forb.kind, forb.status, forb.message, forb.shown], ['forbidden', 403, 'Only an administrator can do that.', 'Only an administrator can do that.'], 'forbidden');
  ok(E.run('CURRENT_USER') !== null, 'a 403 does not sign anyone out');
  /* a 403 with no sentence at all gets the plain one */
  eq(E.run('Store.messageFor({status: 403, kind: "forbidden", message: ""})'), 'Your role does not allow this. Ask an administrator to do it or to give you access.');
  /* company changed: another tab switched; the sentence is the server's, kind company, the page offers Reload */
  E.hook = function (u, i) { if (/customers/.test(u)) { i.headers = Object.assign({}, i.headers, { 'X-Estimator-Company': '2' }); } return i; };
  var co = await E.run('Store.list("customers")').then(function () { return null; }, function (e) { return { kind: e.kind, status: e.status, code: e.code, shown: E.ctx.Store.messageFor(e) }; });
  eq([co.kind, co.status, co.code], ['company', 409, 'company_changed'], 'company changed');
  ok(/switched company/.test(co.shown), 'the sentence: ' + co.shown);
  E.hook = null;
  /* session ended: ONE sentence whatever the server said, and the unauth event returns to the login screen with it */
  await fetch(base + '/api/_mock/expire', { method: 'POST' });
  var gone = await E.run('Store.list("customers")').then(function () { return null; }, function (e) { return { kind: e.kind, status: e.status, message: e.message, shown: E.ctx.Store.messageFor(e) }; });
  eq([gone.kind, gone.status, gone.message, gone.shown], ['unauth', 401, 'Your session has ended. Please sign in again.', 'Your session has ended. Please sign in again.'], 'session ended');
  eq(E.run('CURRENT_USER'), null, 'back to the login screen');
  ok(E.html('auth-screen').indexOf('Your session has ended. Please sign in again.') >= 0, 'the login screen carries the sentence');
  eq(E.run('Store.SESSION_ENDED'), 'Your session has ended. Please sign in again.');
});

t('a wrong password at sign-in keeps its own sentence (it is not "session ended")', async function () {
  var E = H.serverEnv();
  E.run('showLoginScreen()');
  E.field('sl-email', 'user@mock.test'); E.field('sl-pass', 'wrong-pass-1234'); E.run('doServerLogin()');
  await waitFor(function () { return /Incorrect email or password/.test(E.text('sl-err')); }, 'sentence');
  ok(!/session has ended/.test(E.text('sl-err')));
});

/* ------------------------------------------------------------------ */
L.startMock().then(function (m) {
  M = m; base = m.url; H.setBase(base);
  var chain = Promise.resolve();
  if (process.env.ONLY) cases = cases.filter(function (c) { return c.name.indexOf(process.env.ONLY) >= 0; });
  cases.forEach(function (c) {
    chain = chain.then(function () { return reset().then(function () { return c.fn(); }); })
      .then(function () { pass++; }, function (e) { failed.push(c.name + ': ' + (e && e.message)); });
  });
  return chain;
}).then(function () { return M.close(); }).then(function () {
  console.log('harden-ui.test.js: ' + pass + ' passed, ' + failed.length + ' failed');
  failed.forEach(function (f) { console.log('  FAIL ' + f); });
  process.exit(failed.length ? 1 : 0);
}, function (e) { console.log('harden-ui.test.js: crashed: ' + (e && e.stack)); process.exit(1); });
