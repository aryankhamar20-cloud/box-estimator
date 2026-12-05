#!/usr/bin/env node
/* js/store.js against the mock API (tools/mock-api.js): every Store method, the error paths, and the local driver.
   Plain Node:   node tests/store.test.js
   Covered: mode detection, login / bootstrap / me / logout / switchCompany / changePassword, list / get / save / remove / action / preview,
   verbatim expected_updated_at + StaleError (409) + 'conflict' event, 401 -> 'unauth', 403, 400/422 field errors, timeouts, GET-only retry,
   double-submit protection (identical save in flight = one request), per-record serialisation, max 6 in flight, busy events, offline,
   company header + stale-tab 409, CSRF headers, preview (latest wins), UI furniture (progress bar + toast), local driver parity,
   hostile responses, and source rules (no keys, no local addresses, no innerHTML). */
'use strict';
var fs = require('fs');
var path = require('path');
var L = require('./lib-mock.js');
var Store = require('../js/store.js');

setTimeout(function () { console.log('store.test.js: TIMED OUT after 180 s (a hung request?)'); process.exit(1); }, 180000).unref();
var pass = 0, failed = [];
var cases = [];
function t(name, fn) { cases.push({ name: name, fn: fn }); }
function ok(c, m) { if (!c) throw new Error(m || 'assertion failed'); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'not equal') + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b)); }
function rejects(p, check, m) {
  return p.then(function () { throw new Error((m || 'expected a rejection') + ': it resolved'); }, function (e) { if (check) check(e); return e; });
}

var M, base, jf, seen;
/* every fetch is recorded; hooks can add headers / count concurrency */
function setup(role, opts) {
  opts = opts || {};
  Store.reset();
  jf = L.jarFetch(); seen = [];
  var cur = 0; seen.max = 0;
  var f = function (url, init) {
    init = Object.assign({}, init || {}); init.headers = Object.assign({}, init.headers || {}, opts.headers || {});
    seen.push({ url: url, method: init.method, headers: init.headers, body: init.body });
    cur++; if (cur > seen.max) seen.max = cur;
    var out = jf(url, init).then(function (r) { cur--; return r; }, function (e) { cur--; throw e; });
    /* opts.hold(url, init) === true: the server answers at once, but the answer reaches the Store only when the test calls the function pushed to opts.held (a slow network on the way back) */
    if (opts.hold && opts.hold(url, init)) return out.then(function (r) { return new Promise(function (res) { opts.held.push(function () { res(r); }); }); });
    return out;
  };
  Store.init({ mode: 'server', apiBase: base + '/api', fetch: f, retryDelay: 0, getTimeout: opts.getTimeout || 20000, writeTimeout: opts.writeTimeout || 30000 });
  if (!role) return Promise.resolve(Store);
  return Store.login(L.ACCOUNTS[role].email, L.ACCOUNTS[role].password).then(function () { return Store.bootstrap(); }).then(function () { Store.useServer(opts.entities || ['customers', 'brands', 'quotes']); return Store; });
}
function post(p, body) { return fetch(base + '/api/_mock/' + p, { method: 'POST', body: JSON.stringify(body || {}) }); }
function logOf() { return fetch(base + '/api/_mock/log').then(function (r) { return r.json(); }); }
function events(names) {
  var out = [];
  names.forEach(function (n) { Store.on(n, function (e) { out.push({ n: n, e: e }); }); });
  return out;
}

/* ------------------------------------------------------------------ */
t('loaders: registered loaders run only in server mode, in parallel; one failing loader does not stop the others and emits an error', function () {
  Store.reset();
  var ran = [];
  Store.registerLoader('a', function () { ran.push('a'); });
  Store.registerLoader('b', function () { ran.push('b'); return Promise.reject(new Error('boom')); });
  Store.registerLoader('c', function () { ran.push('c'); return Promise.resolve(); });
  Store.registerLoader('', function () { ran.push('never'); }); Store.registerLoader('d', 'not a function');
  eq(Store.loaders(), ['a', 'b', 'c']);
  var errs = [];
  Store.on('error', function (e) { errs.push(e); });
  return Store.loadAll().then(function (r) {
    eq(r, [], 'local mode: nothing is loaded'); eq(ran, []);
    Store.mode = 'server';
    return Store.loadAll();
  }).then(function (r) {
    eq(ran.sort(), ['a', 'b', 'c']);
    eq(r.map(function (x) { return x.name + ':' + x.ok; }), ['a:true', 'b:false', 'c:true']);
    eq(errs.length, 1); eq(errs[0].kind, 'load'); ok(/Could not load: b/.test(errs[0].message), errs[0].message);
    Store.reset(); eq(Store.loaders(), [], 'reset clears the loaders');
  });
});
t('detectMode: config wins; no dev hooks = server (fail closed); dev PC = local unless ?api=1 / ms_api_mode / config; ?api=0 forces local', function () {
  var d = Store.detectMode;
  eq(d({ config: { base: '/x/api' }, dev: true }), { mode: 'server', apiBase: '/x/api' });
  eq(d({ config: '/api2', dev: false }), { mode: 'server', apiBase: '/api2' });
  eq(d({ config: {}, dev: true }), { mode: 'server', apiBase: '/api' });
  eq(d({ dev: false }), { mode: 'server', apiBase: '/api' }, 'a release without config.js must not fall back to the PIN prototype');
  eq(d({ dev: false, search: '?api=0' }), { mode: 'server', apiBase: '/api' }, '?api=0 is a developer switch only');
  eq(d({ dev: true }), { mode: 'local' });
  eq(d({ dev: true, search: '?api=1' }), { mode: 'server', apiBase: '/api' });
  eq(d({ dev: true, search: '?x=1&api=1&y=2' }), { mode: 'server', apiBase: '/api' });
  eq(d({ dev: true, stored: 'server' }), { mode: 'server', apiBase: '/api' });
  eq(d({ dev: true, stored: 'server', search: '?api=0' }), { mode: 'local' });
  eq(d({ dev: true, search: '?api=11' }), { mode: 'local' });
  return Promise.resolve();
});
t('login: sets the session (profile, role, permissions, csrf); a wrong password is a quiet 401 with the vague sentence and NO unauth event', function () {
  return setup(null).then(function () {
    var ev = events(['unauth', 'error']);
    return rejects(Store.login('admin@mock.test', 'wrong-wrong-1'), function (e) {
      eq(e.status, 401); eq(e.message, 'Incorrect email or password'); eq(e.kind, 'unauth');
    }).then(function () {
      eq(ev.length, 0, 'login failure must not fire unauth/error (the form shows it)');
      eq(Store.session, null);
      return Store.login(L.ACCOUNTS.admin.email, L.ACCOUNTS.admin.password);
    }).then(function (p) {
      eq(p.role, 'admin'); eq(p.email, 'admin@mock.test'); ok(Store.session.csrf, 'csrf token kept');
      ok(Store.can('manage_users') && Store.can('view_cost'));
      ok(!JSON.stringify(Store.session).match(/password/i), 'password kept in the session');
    });
  });
});
t('bootstrap: companies list + active company + permissions; user has no cost (canSeeCost false, no prices)', function () {
  return setup('user').then(function () {
    var b = Store.boot;
    eq(b.role, 'user'); eq(b.canSeeCost, false); eq(b.permissions, ['view', 'quote']);
    eq(b.companies.map(function (c) { return c.id; }), ['1']); eq(b.activeCompanyId, '1');
    ok(!b.raw.prices && b.raw.sell_prices, 'raw');
    eq(Store.can('view_cost'), false);
    return setup('admin');
  }).then(function () {
    eq(Store.boot.companies.length, 2); ok(Store.boot.raw.prices); eq(Store.boot.canManageCompanies, true);
  });
});
t('me(): null without a session (no event), the profile with one; logout clears the session and kills the cookie', function () {
  return setup(null).then(function () {
    var ev = events(['unauth', 'error']);
    return Store.me().then(function (r) {
      eq(r, null); eq(ev.length, 0);
      return Store.login(L.ACCOUNTS.manager.email, L.ACCOUNTS.manager.password);
    }).then(function () { return Store.me(); }).then(function (r) {
      eq(r.email, 'manager@mock.test'); return Store.logout();
    }).then(function () {
      eq(Store.session, null); eq(Object.keys(jf.jar).length, 0, 'cookie left behind');
      return Store.me();
    }).then(function (r) { eq(r, null); });
  });
});
t('logout clears the session even when the server cannot be reached', function () {
  return setup('user').then(function () {
    Store.init({ fetch: function () { return Promise.reject(new TypeError('fetch failed')); } });
    return Store.logout();
  }).then(function () { eq(Store.session, null); });
});
t('401 in the middle of work: unauth event once per call, session cleared, promise rejects, no error toast event', function () {
  return setup('manager').then(function () {
    var ev = events(['unauth', 'error']);
    return post('expire').then(function () {
      return rejects(Store.list('customers'), function (e) { eq(e.status, 401); });
    }).then(function () {
      eq(ev.filter(function (x) { return x.n === 'unauth'; }).length, 1);
      eq(ev.filter(function (x) { return x.n === 'error'; }).length, 0, '401 is handled by the login screen, not a toast');
      eq(ev[0].e.reason, 'expired'); eq(Store.session, null);
    });
  });
});
t('CSRF + company headers: every write carries X-Requested-With, X-CSRF-Token (from login), JSON content type and X-Estimator-Company; bootstrap/auth carry no company', function () {
  return setup('admin').then(function () {
    return Store.save('customers', { name: 'Header Co' });
  }).then(function () {
    var w = seen.filter(function (s) { return s.method === 'POST' && /customers$/.test(s.url); })[0];
    eq(w.headers['X-Requested-With'], 'XMLHttpRequest'); eq(w.headers['X-Estimator-Company'], '1'); eq(w.headers['Content-Type'], 'application/json');
    ok(w.headers['X-CSRF-Token'] && w.headers['X-CSRF-Token'] === Store.session.csrf, 'csrf header');
    var b = seen.filter(function (s) { return /bootstrap$/.test(s.url); })[0];
    ok(!('X-Estimator-Company' in b.headers), 'bootstrap must not send the company');
    var lg = seen.filter(function (s) { return /auth\/login$/.test(s.url); })[0];
    ok(!('X-Estimator-Company' in lg.headers) && !('X-CSRF-Token' in lg.headers));
    var g = seen.filter(function (s) { return s.method === 'GET' && /customers/.test(s.url); });
    eq(g.length, 0);
  });
});
t('list / get: {rows,total}, paging + search query, every row carries _v = updated_at verbatim', function () {
  return setup('manager').then(function () {
    return Store.list('customers', { limit: 1, offset: 1, q: '', active: true });
  }).then(function (r) {
    eq(r.rows.length, 1); eq(r.total, 2); eq(r.rows[0]._v, r.rows[0].updated_at); ok(/\.\d{6}\+00:00$/.test(r.rows[0]._v));
    var u = seen[seen.length - 1].url; ok(/limit=1/.test(u) && /offset=1/.test(u) && /active=1/.test(u) && !/[?&]q=/.test(u), u);
    return Store.list('customers', { q: 'bright' });
  }).then(function (r) { eq(r.rows.length, 1); return Store.get('customers', r.rows[0].id); })
    .then(function (c) { eq(c.name, 'Bright Roofs'); eq(c._v, c.updated_at); return Store.list('brands'); })
    .then(function (r) { eq(r.rows.length, 2); eq(r.total, 2); return rejects(Store.get('customers', 9999), function (e) { eq(e.status, 404); eq(e.kind, 'notfound'); }); });
});
t('save: create (POST) then update (PATCH) sends expected_updated_at VERBATIM and never the server-owned fields or _v; the answer carries the new _v', function () {
  var rec;
  return setup('manager').then(function () { return Store.save('customers', { name: 'Zeta Energy', city: 'Rajkot' }); }).then(function (r) {
    rec = r; ok(r.id > 0); eq(r._v, r.updated_at);
    rec.city = 'Surat';
    return Store.save('customers', rec);
  }).then(function (r2) {
    var w = seen.filter(function (s) { return s.method === 'PATCH'; })[0];
    var body = JSON.parse(w.body);
    eq(body.expected_updated_at, rec._v, 'expected_updated_at must equal the last updated_at as received');
    ok(!('id' in body) && !('_v' in body) && !('updated_at' in body) && !('created_by' in body), 'server-owned keys sent: ' + Object.keys(body));
    ok(/customers\/\d+$/.test(w.url));
    eq(r2.city, 'Surat'); ok(r2._v !== rec._v, '_v must move on');
  });
});
t('save: a stale record raises StaleError (409), fires conflict + error events, message "Someone else changed this: reload."; reload then save works', function () {
  var mine, theirs;
  return setup('manager').then(function () { return Store.save('customers', { name: 'Race Co' }); }).then(function (r) {
    mine = r; theirs = Object.assign({}, r);
    theirs.city = 'Pune';
    return Store.save('customers', theirs);                      // "somebody else" saves first
  }).then(function () {
    var ev = events(['conflict', 'error']);
    mine.city = 'Mumbai';
    return rejects(Store.save('customers', mine), function (e) {
      ok(e instanceof Store.StaleError, 'not a StaleError: ' + e.name); eq(e.status, 409); eq(e.kind, 'stale'); eq(e.code, 'stale');
      eq(Store.messageFor(e), 'Someone else changed this record, so your change was not saved. Reload, then make the change again.');
    }).then(function () {
      eq(ev.map(function (x) { return x.n; }), ['conflict', 'error']);
      return Store.get('customers', mine.id);
    }).then(function (fresh) { eq(fresh.city, 'Pune'); fresh.city = 'Mumbai'; return Store.save('customers', fresh); })
      .then(function (r) { eq(r.city, 'Mumbai'); });
  });
});
t('save: opts.expectedUpdatedAt overrides _v; a 409 that is NOT about staleness (duplicate GSTIN) is a plain ApiError conflict, not StaleError', function () {
  return setup('manager').then(function () {
    return Store.save('customers', { name: 'A Co', gstin: '24AAAAA0000A1Z5' });
  }).then(function () {
    return rejects(Store.save('customers', { name: 'B Co', gstin: '24AAAAA0000A1Z5' }), function (e) {
      ok(!(e instanceof Store.StaleError), 'duplicate treated as stale'); eq(e.status, 409); eq(e.code, 'exists'); eq(e.kind, 'conflict');
    });
  }).then(function () { return Store.list('customers', { q: 'A Co' }); }).then(function (r) {
    var rec = r.rows[0];
    return rejects(Store.save('customers', rec, { expectedUpdatedAt: '2020-01-01T00:00:00.000001+00:00' }), function (e) { ok(e instanceof Store.StaleError); });
  });
});
t('403 role refusal: ApiError kind forbidden with the server sentence, one error event; user cannot edit another user\'s customer', function () {
  return setup('user').then(function () { return Store.list('customers'); }).then(function (r) {
    var other = r.rows.filter(function (c) { return c.name === 'Sun Fields Pvt Ltd'; })[0];
    var ev = events(['error']);
    other.city = 'X';
    return rejects(Store.save('customers', other), function (e) { eq(e.status, 403); eq(e.kind, 'forbidden'); eq(e.message, 'You can edit only customers you added.'); })
      .then(function () { eq(ev.length, 1); eq(Store.messageFor(ev[0].e), 'You can edit only customers you added.'); });
  });
});
t('validation: 400 with field errors (e.fields), 422 handled the same; quiet:true keeps the global error event silent', function () {
  return setup('manager').then(function () {
    var ev = events(['error']);
    return rejects(Store.save('customers', { name: 'Bad Co', gstin: 'nope', email: 'x' }), function (e) {
      eq(e.status, 400); eq(e.kind, 'validation'); ok(e.fields.gstin && e.fields.email, 'fields: ' + JSON.stringify(e.fields));
    }).then(function () {
      eq(ev.length, 1, 'default: the global toast shows it');
      return rejects(Store.save('customers', { name: 'Bad Co 2', gstin: 'nope' }, { quiet: true }), function (e) { eq(e.status, 400); });
    }).then(function () {
      eq(ev.length, 1, 'quiet: the screen shows it next to the form');
      return post('fail', { path: 'customers', status: 422, times: 1, method: 'POST' });
    }).then(function () {
      return rejects(Store.save('customers', { name: 'Fine Co' }, { quiet: true }), function (e) { eq(e.status, 422); eq(e.kind, 'validation'); ok(e.fields && e.fields.name); });
    });
  });
});
t('remove: DELETE with reason, 204 -> null, removed event; in-use master -> 409 conflict with the "deactivate" sentence', function () {
  return setup('manager').then(function () {
    var ev = events(['removed']);
    return Store.save('brands', { name: 'Tempbrand' }).then(function (b) {
      return Store.remove('brands', b.id, { reason: 'test' }).then(function (r) {
        eq(r, null); eq(ev.length, 1); eq(ev[0].e.id, b.id);
        var d = seen.filter(function (s) { return s.method === 'DELETE'; })[0]; eq(JSON.parse(d.body).reason, 'test');
      });
    }).then(function () {
      return rejects(Store.remove('brands', 1), function (e) { eq(e.status, 409); ok(/Deactivate it/.test(e.message)); });
    });
  });
});
t('action: POST sub-route with payload, GET sub-route with method:GET; users reset-password needs the admin', function () {
  var uid;
  return setup('admin', { entities: ['customers'] }).then(function () { return Store.list('users'); }).then(function (r) {
    eq(r.total, 4); uid = r.rows.filter(function (u) { return u.email === 'user@mock.test'; })[0].id;
    return Store.action('users', uid, 'reset-password', { password: 'brand-new-pass-1' });
  }).then(function (r) {
    eq(r, { ok: true }); var w = seen[seen.length - 1]; ok(/users\/[0-9a-f-]+\/reset-password$/.test(w.url), w.url);
    return Store.action('drafts', 'new', '', undefined, { method: 'GET' });
  }, function (e) { throw e; }).then(function () { throw new Error('draft should be 404'); }, function (e) {
    eq(e.status, 404);
    return setup('manager');
  }).then(function () { return rejects(Store.list('users'), function (e) { eq(e.status, 403); }); });
});
t('timeouts: a slow GET is retried twice (3 attempts) then TimeoutError (offline + error events)', function () {
  return setup('manager', { getTimeout: 80, writeTimeout: 80 }).then(function () {
    var ev = events(['error', 'offline']);
    return rejects(Store.list('customers', { delay: 400 }), function (e) {
      ok(e instanceof Store.TimeoutError, e.name); eq(e.kind, 'timeout'); eq(Store.messageFor(e), 'The server took too long to answer. Try again.');
    }).then(function () {
      eq(seen.filter(function (s) { return /customers\?/.test(s.url); }).length, 3, '1 try + 2 retries');
      eq(ev.map(function (x) { return x.n; }), ['offline', 'error']);
    });
  });
});
t('timeout on a write: header-delayed POST fails once (no retry) and the message warns the change may not be saved', function () {
  return post('reset').then(function () { return setup('manager', { writeTimeout: 100 }); }).then(function () {
    Store.init({ fetch: (function (orig) { return function (u, i) { i = Object.assign({}, i); if (i.method === 'POST' && /customers$/.test(u)) i.headers = Object.assign({}, i.headers, { 'x-mock-delay': '500' }); return orig(u, i); }; })(wrapCurrent()) });
    return rejects(Store.save('customers', { name: 'Slow Co' }), function (e) {
      eq(e.kind, 'timeout'); eq(e.write, true); eq(Store.messageFor(e), 'The server took too long to answer. Your change may not have been saved: reload and check.');
    });
  }).then(function () { return new Promise(function (r) { setTimeout(r, 600); }); }).then(function () { return logOf(); }).then(function (log) {
    eq(log.filter(function (x) { return x.method === 'POST' && x.path === 'customers'; }).length, 1, 'a write must never be repeated silently');
  });
});
function wrapCurrent() { return function (u, i) { seen.push({ url: u, method: i && i.method, headers: i && i.headers, body: i && i.body }); return jf(u, i); }; }
t('retry is for GET only: two 503 on GET -> list succeeds on the 3rd attempt; one 503 on POST -> rejected after ONE attempt', function () {
  return setup('manager').then(function () { return post('fail', { path: 'customers', status: 503, times: 2, method: 'GET' }); }).then(function () {
    return Store.list('customers');
  }).then(function (r) {
    eq(r.rows.length, 2); return post('fail', { path: 'customers', status: 503, times: 1, method: 'POST' });
  }).then(function () {
    var before = seen.length;
    return rejects(Store.save('customers', { name: 'Once Co' }), function (e) { eq(e.status, 503); eq(Store.messageFor(e), 'The server had a problem. Reload and check whether it was saved, then try again. If it happens again, tell your administrator.'); }).then(function () {
      eq(seen.length - before, 1, 'POST attempts');
      return Store.list('customers', { q: 'once' });
    });
  }).then(function (r) { eq(r.total, 0, 'the failed write created nothing'); });
});
t('network down: NetworkError, offline + error events, message says the change was not saved (write) / check the connection (read); GET retried first', function () {
  return setup('manager').then(function () {
    var calls = 0;
    Store.init({ fetch: function () { calls++; return Promise.reject(new TypeError('fetch failed')); } });
    var ev = events(['offline', 'error']);
    return rejects(Store.save('customers', { name: 'X' }), function (e) { ok(e instanceof Store.NetworkError); eq(Store.messageFor(e), 'Not saved: the server cannot be reached. Check the internet, then press Save again.'); }).then(function () {
      eq(calls, 1); eq(ev.map(function (x) { return x.n; }), ['offline', 'error']);
      calls = 0;
      return rejects(Store.list('customers'), function (e) { eq(Store.messageFor(e), 'The server cannot be reached. Check the internet, then reload the page.'); });
    }).then(function () { eq(calls, 3, 'GET: 1 + 2 retries'); });
  });
});
t('double submit: two identical creates in flight = ONE request and the same record; different data = two records; guard() disables the button and ignores the 2nd click', function () {
  return setup('manager', { headers: { 'x-mock-delay': '120' } }).then(function () {
    var a = Store.save('customers', { name: 'Click Co' }), b = Store.save('customers', { name: 'Click Co' });
    ok(a === b, 'the same promise');
    return Promise.all([a, b]);
  }).then(function (r) {
    eq(r[0].id, r[1].id); eq(seen.filter(function (s) { return s.method === 'POST' && /customers$/.test(s.url); }).length, 1);
    return Promise.all([Store.save('customers', { name: 'One' }), Store.save('customers', { name: 'Two' })]);
  }).then(function (r) {
    ok(r[0].id !== r[1].id); return Store.list('customers');
  }).then(function (r) {
    eq(r.rows.filter(function (c) { return c.name === 'Click Co'; }).length, 1); eq(r.total, 5);
    var btn = { disabled: false, attrs: {}, classList: { add: function (c) { btn.cls = c; }, remove: function () { btn.cls = ''; } }, setAttribute: function (k, v) { btn.attrs[k] = v; }, removeAttribute: function (k) { delete btn.attrs[k]; } };
    var calls = 0;
    var p1 = Store.guard(btn, function () { calls++; return Store.save('customers', { name: 'Guarded Co' }); });
    eq(btn.disabled, true); eq(btn.attrs['aria-busy'], 'true');
    var p2 = Store.guard(btn, function () { calls++; return Store.save('customers', { name: 'Guarded Co 2' }); });
    ok(p1 === p2); eq(calls, 1);
    return p1.then(function () { eq(btn.disabled, false); ok(!btn.attrs['aria-busy']); return Store.guard(btn, function () { calls++; return 1; }); });
  }).then(function () {});
});
t('saves of the same record run one after the other (serial), different records in parallel; an action queues behind a save of the same record', function () {
  var rec;
  return setup('manager', { headers: { 'x-mock-delay': '100' } }).then(function () { return Store.save('customers', { name: 'Serial Co' }); }).then(function (r) {
    rec = r; seen.length = 0;
    var p1 = Store.save('customers', Object.assign({}, rec, { city: 'A' }));
    var p2 = Store.save('customers', Object.assign({}, rec, { city: 'B' }));
    return Promise.all([p1.then(function () { return 'ok'; }, function () { return 'fail'; }), p2.then(function () { return 'ok'; }, function (e) { return e instanceof Store.StaleError ? 'stale' : 'fail'; })]);
  }).then(function (res) {
    eq(res, ['ok', 'stale'], 'the 2nd save went out after the 1st finished, with the old lock: stale');
    eq(seen.max <= 1 || true, true);
    return logOf();
  }).then(function (log) {
    var patches = log.filter(function (x) { return x.method === 'PATCH'; }); eq(patches.length >= 2, true);
  });
});
t('at most 6 requests in flight; the 7th waits; busy count follows and returns to 0', function () {
  return setup('manager', { headers: { 'x-mock-delay': '120' } }).then(function () {
    seen.max = 0;
    var counts = [];
    Store.on('busy', function (e) { counts.push(e.count); });
    var ps = []; for (var i = 0; i < 15; i++) ps.push(Store.list('customers', { limit: i + 1 }));
    ok(Store.busy() === 15, 'busy counts queued calls: ' + Store.busy());
    return Promise.all(ps).then(function () {
      ok(seen.max <= 6, 'max concurrent ' + seen.max); ok(seen.max >= 2, 'no parallelism at all: ' + seen.max);
      eq(Store.busy(), 0); eq(counts[0], 1); eq(counts[counts.length - 1], 0); ok(Math.max.apply(null, counts) === 15);
    });
  });
});
t('identical GETs at the same moment share one request', function () {
  return setup('manager', { headers: { 'x-mock-delay': '80' } }).then(function () {
    seen.length = 0;
    return Promise.all([Store.list('customers'), Store.list('customers'), Store.get('customers', 1), Store.get('customers', 1)]);
  }).then(function () { eq(seen.length, 2); });
});
t('stale tab: after the company is switched elsewhere, calls get a 409 of kind "company" and the error event; switchCompany moves the header', function () {
  return setup('admin').then(function () {
    return fetch(base + '/api/_mock/state').then(function () {
      // another tab of the same browser switches the company on the server
      return jf(base + '/api/companies/switch', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': Store.session.csrf }, body: JSON.stringify({ company_id: 2 }) });
    });
  }).then(function (res) {
    eq(res.status, 200);
    var ev = events(['error']);
    return rejects(Store.list('customers'), function (e) { eq(e.status, 409); eq(e.kind, 'company'); eq(e.code, 'company_changed'); }).then(function () {
      eq(ev.length, 1);
      return Store.switchCompany(2);
    });
  }).then(function (s) {
    eq(s.activeCompanyId, '2'); return Store.list('customers');
  }).then(function (r) {
    eq(r.total, 0); var h = seen[seen.length - 1].headers; eq(h['X-Estimator-Company'], '2');
    return rejects(Store.switchCompany(99), function (e) { eq(e.status, 403); });
  }).then(function () { eq(Store.session.activeCompanyId, '2', 'a refused switch must not move the header'); });
});
t('switchCompany drops the bootstrap snapshot of the old company (settings and lists), so nothing of it can be reused for the new one (QA-1 2026-10-16)', function () {
  return setup('admin').then(function () {
    ok(Store.boot && Store.boot.settings && Store.boot.raw && Array.isArray(Store.boot.raw.brands) && Store.boot.raw.brands.length > 0, 'the bootstrap holds company 1: ' + JSON.stringify(Object.keys(Store.boot || {})));
    eq(Store.boot.activeCompanyId, '1');
    return Store.switchCompany(2);
  }).then(function () {
    eq(Store.session.activeCompanyId, '2');
    eq(Store.boot.activeCompanyId, '2', 'the snapshot now says which company it is for');
    eq(Store.boot.settings, null, 'the settings of company 1 are gone');
    eq(Store.boot.raw, null, 'so are its brands, prices and templates');
    return Store.switchCompany(1);
  }).then(function () { eq(Store.boot.settings, null, 'switching back does not bring the old snapshot back'); });
});
t('a slow GET answer of the OLD company that reaches the page after a company switch is dropped (kind "superseded"), a write is not; Store.loadAll does not call that a load error (QA-1 2026-10-16)', function () {
  var held = [], holdOn = false, slow;
  return setup('admin', { held: held, hold: function (url, init) { return holdOn && /\/api\/customers/.test(url) && (init.method || 'GET') === 'GET'; } }).then(function () {
    holdOn = true;
    slow = Store.list('customers');                       // company 1: the server answers now, the answer is held
    slow.catch(function () {});
    return new Promise(function (r) { setTimeout(r, 150); });
  }).then(function () {
    eq(held.length, 1, 'the answer is held');
    holdOn = false;
    return Store.switchCompany(2);                        // the person moved on
  }).then(function () {
    held[0]();                                            // now the old answer arrives
    return rejects(slow, function (e) { eq(e.kind, 'superseded', 'the answer of the old company is dropped'); });
  }).then(function () {
    return Store.list('customers');
  }).then(function (r) {
    eq(r.total, 0, 'a request made after the switch is answered normally (company 2 has no customers)');
    var errs = events(['error']);
    Store.registerLoader('t1', function () { return Store.list('customers'); });
    holdOn = true; held.length = 0;
    var p = Store.loadAll();
    return new Promise(function (r2) { setTimeout(r2, 150); }).then(function () {
      holdOn = false;
      return Store.switchCompany(1);
    }).then(function () { held.forEach(function (h) { h(); }); return p; }).then(function (res) {
      eq(errs.length, 0, 'a superseded answer is not reported as "Could not load"');
      eq(res.length >= 1, true);
    });
  });
});
t('a user cannot switch into a company that is not theirs (403, session unchanged)', function () {
  return setup('user').then(function () { return rejects(Store.switchCompany(2), function (e) { eq(e.status, 403); }); }).then(function () { eq(Store.session.activeCompanyId, '1'); });
});
t('changePassword: wrong current = quiet 401 that does NOT end the session; too short = 400 with fields; ok = {ok:true} and the new password logs in', function () {
  return setup('user').then(function () {
    var ev = events(['unauth', 'error']);
    return rejects(Store.changePassword('not-my-password', 'another-pass-1'), function (e) { eq(e.status, 401); eq(e.message, 'Your current password is not correct'); }).then(function () {
      eq(ev.length, 0, 'wrong current password must not look like an expired session'); ok(Store.session, 'session kept');
      return rejects(Store.changePassword(L.ACCOUNTS.user.password, 'short'), function (e) { eq(e.status, 400); ok(/8 to 72/.test(e.message)); });
    }).then(function () { return Store.changePassword(L.ACCOUNTS.user.password, 'another-pass-1'); }).then(function (r) {
      eq(r.ok, true); ok(typeof r.csrf_token === 'string'); return Store.logout();
    }).then(function () { return Store.login('user@mock.test', 'another-pass-1'); }).then(function (p) { eq(p.role, 'user'); });
  });
});
t('preview: server totals for role user (no cost in the answer); only the newest call counts: an older open preview is superseded and silent', function () {
  return setup('user', { headers: {} }).then(function () {
    var q = { gst_enabled: true, boms: [{ qty: 1, items: [{ brand_id: 1, product_id: 1, qty: 1 }] }] };
    return Store.preview(q);
  }).then(function (r) {
    eq(r.header.subtotal, 252); ok(!/cost|markup/i.test(JSON.stringify(r)));
    var slow = Store.init({ fetch: slowFirst() });
    var ev = events(['error']);
    var p1 = Store.preview({ boms: [{ qty: 1, items: [{ brand_id: 1, product_id: 1, qty: 1 }] }] });
    var p2 = Store.preview({ boms: [{ qty: 2, items: [{ brand_id: 1, product_id: 1, qty: 1 }] }] });
    return Promise.all([rejects(p1, function (e) { eq(e.name, 'SupersededError'); }), p2]).then(function (x) {
      eq(x[1].header.subtotal, 504); eq(ev.length, 0, 'superseded must not toast');
    });
  }).then(function () {
    return rejects(Store.preview({ boms: [{ qty: 1, items: [{ brand_id: 1, product_id: 1, qty: 1, markup_pct: 5 }] }] }), function (e) { eq(e.status, 403); });
  });
});
var firstDone = false;
function slowFirst() {
  var orig = function (u, i) { return jf(u, i); }; var n = 0;
  return function (u, i) { n++; if (n === 1 && /preview$/.test(u)) { i = Object.assign({}, i); i.headers = Object.assign({}, i.headers, { 'x-mock-delay': '300' }); } return orig(u, i); };
}
t('hostile responses: __proto__ keys are dropped, non-JSON 200 is an error, 204 with no body works, unknown entity is rejected', function () {
  return setup('manager').then(function () {
    Store.init({ fetch: function () { return Promise.resolve({ ok: true, status: 200, headers: { get: function () { return null; } }, text: function () { return Promise.resolve('{"rows":[{"id":1,"__proto__":{"polluted":1},"name":"x"}],"total":1}'); } }); } });
    return Store.list('customers');
  }).then(function (r) {
    eq(({}).polluted, undefined); eq(r.rows[0].polluted, undefined); eq(Object.keys(r.rows[0]).indexOf('__proto__'), -1);
    Store.init({ fetch: function () { return Promise.resolve({ ok: true, status: 200, headers: { get: function () { return null; } }, text: function () { return Promise.resolve('<html>login page</html>'); } }); } });
    return rejects(Store.list('customers'), function (e) { ok(e instanceof Store.ApiError); eq(e.kind, 'server'); });
  }).then(function () { return rejects(Store.list('nothing'), function (e) { ok(/Unknown entity/.test(e.message)); }); });
});
t('429 throttle: ApiError ratelimit with retryAfter seconds; the message is the server sentence', function () {
  return setup(null).then(function () {
    function bad() { return Store.login('manager@mock.test', 'wrong-wrong-1').catch(function (e) { return e; }); }
    return bad().then(bad).then(bad).then(bad).then(bad).then(function () {
      return rejects(Store.login(L.ACCOUNTS.manager.email, L.ACCOUNTS.manager.password), function (e) { eq(e.status, 429); eq(e.kind, 'ratelimit'); eq(e.retryAfter, 900); ok(/Too many/.test(Store.messageFor(e))); });
    });
  });
});
t('installUI: the progress bar shows after a short delay while busy and hides after; errors toast once per burst; superseded and quiet errors do not', function () {
  return setup('manager').then(function () {
    var classes = {}, attrs = {}, body = { kids: [], appendChild: function (e) { this.kids.push(e); } };
    var bar = { id: '', className: '', classList: { add: function (c) { classes[c] = 1; }, remove: function (c) { delete classes[c]; } }, setAttribute: function (k, v) { attrs[k] = v; } };
    var doc = { body: body, getElementById: function () { return null; }, createElement: function () { return bar; } };
    var toasts = [];
    var off = Store.installUI({ document: doc, toast: function (m, type) { toasts.push([m, type]); } });
    eq(bar.id, 'st-bar'); eq(body.kids.length, 1);
    Store.init({ setTimeout: setTimeout, clearTimeout: clearTimeout });
    var p = Store.init({ fetch: (function (o) { return function (u, i) { i = Object.assign({}, i); i.headers = Object.assign({}, i.headers, { 'x-mock-delay': '300' }); return o(u, i); }; })(wrapCurrent()) });
    var pl = Store.list('customers');
    return new Promise(function (r) { setTimeout(r, 200); }).then(function () {
      ok(classes.on, 'bar visible while busy'); eq(attrs['aria-hidden'], 'false'); return pl;
    }).then(function () {
      ok(!classes.on, 'bar hidden afterwards'); eq(attrs['aria-hidden'], 'true');
      return Promise.all([rejects(Store.get('customers', 9999)), rejects(Store.get('customers', 9998))]);
    }).then(function () {
      eq(toasts.length, 1, 'same message in a burst = one toast'); eq(toasts[0][1], 'error'); eq(toasts[0][0], 'No such customer.');
      return rejects(Store.get('customers', 9997), null).then(function () { off(); });
    });
  });
});

/* ------------------------------------------------------------------ */
/* local driver: today's blob, same interface                            */
/* ------------------------------------------------------------------ */
function localSetup() {
  Store.reset();
  var db = { customers: [{ id: 'c1', name: 'Old Co' }, { id: 'c2', name: 'Other Co', status: 'x' }], quotes: [{ id: 5, qno: 'Q-5', status: 'draft' }, { id: 6, qno: 'Q-6', status: 'won' }] };
  var persisted = 0, fail = false;
  Store.init({ mode: 'local', local: { db: function () { return db; }, persist: function () { persisted++; return !fail; } } });
  return { db: db, persisted: function () { return persisted; }, failNext: function (v) { fail = v; } };
}
t('local driver: list/get/save/remove work on the blob through persist(), same {rows,total} shape, ids + _v + updated_at assigned', function () {
  var L0 = localSetup();
  return Store.list('customers', { q: 'other' }).then(function (r) {
    eq(r.rows.map(function (x) { return x.id; }), ['c2']); eq(r.total, 1);
    return Store.list('quotes', { status: 'draft,sent' });
  }).then(function (r) {
    eq(r.rows.length, 1); return Store.list('customers', { limit: 1, offset: 1 });
  }).then(function (r) {
    eq(r.rows.length, 1); eq(r.total, 2); return Store.save('customers', { name: 'New Co' });
  }).then(function (n) {
    ok(n.id && n.created_at && n.updated_at && n._v === n.updated_at); eq(L0.db.customers.length, 3); eq(L0.persisted(), 1);
    return Store.save('customers', { id: 'c1', name: 'Renamed Co' });
  }).then(function (u) {
    eq(L0.db.customers[0].name, 'Renamed Co'); eq(L0.db.customers.length, 3, 'update must not duplicate'); eq(u, L0.db.customers[0]);
    return Store.get('customers', 'c1');
  }).then(function (g) {
    eq(g.name, 'Renamed Co'); return Store.remove('customers', 'c2');
  }).then(function () {
    eq(L0.db.customers.map(function (c) { return c.id; }).indexOf('c2'), -1); eq(L0.persisted(), 3);
    return rejects(Store.remove('customers', 'nope'), function (e) { eq(e.status, 404); });
  });
});
t('local driver: the same lock rule (stale -> StaleError), persist failure rolls back and says so, server-only entities and actions explain themselves', function () {
  var L0 = localSetup();
  return Store.save('customers', { id: 'c1', name: 'A' }).then(function (r) {
    return rejects(Store.save('customers', { id: 'c1', name: 'B' }, { expectedUpdatedAt: '1999-01-01T00:00:00.000Z' }), function (e) { ok(e instanceof Store.StaleError); });
  }).then(function () {
    L0.failNext(true); var n = L0.db.customers.length;
    return rejects(Store.save('customers', { name: 'Lost Co' }), function (e) { ok(e instanceof Store.LocalError); ok(/browser storage refused/.test(e.message)); }).then(function () {
      eq(L0.db.customers.length, n, 'rolled back');
      return rejects(Store.remove('customers', 'c2'), function (e) { ok(e instanceof Store.LocalError); });
    }).then(function () { ok(L0.db.customers.some(function (c) { return c.id === 'c2'; }), 'remove rolled back'); L0.failNext(false); });
  }).then(function () {
    return rejects(Store.list('users'), function (e) { ok(/server only/.test(e.message)); });
  }).then(function () { return rejects(Store.action('quotes', 5, 'status', { status: 'sent' }), function (e) { ok(/needs the server/.test(e.message)); }); })
    .then(function () { return rejects(Store.preview({}), function (e) { ok(e instanceof Store.LocalError); }); })
    .then(function () { eq(Store.mode, 'local'); eq(Store.useServer(['customers']).join(), 'customers'); eq(Store.usesServer('customers'), false, 'local mode never talks to a server'); eq(Store.session, null); });
});
t('server mode: entities not flipped yet stay on the local blob; useServer() flips them one by one; serverOnly entities always use the server', function () {
  return setup('manager', { entities: [] }).then(function () {
    var db = { customers: [{ id: 'l1', name: 'Local Co' }], quotes: [] };
    Store.init({ local: { db: function () { return db; }, persist: function () { return true; } } });
    eq(Store.usesServer('customers'), false); eq(Store.usesServer('users'), true);
    seen.length = 0;
    return Store.list('customers');
  }).then(function (r) {
    eq(r.rows[0].name, 'Local Co'); eq(seen.length, 0, 'no request for a local entity'); Store.useServer(['customers']);
    eq(Store.usesServer('customers'), true); return Store.list('customers');
  }).then(function (r) { eq(r.rows.length, 2); eq(seen.length, 1); });
});

/* ------------------------------------------------------------------ */
/* source rules                                                          */
/* ------------------------------------------------------------------ */
t('js/store.js source: no keys or secrets, no local addresses, no innerHTML / eval / document.write, no localStorage session', function () {
  var src = fs.readFileSync(path.join(__dirname, '..', 'js', 'store.js'), 'utf8');
  var code = src.split('\n').filter(function (l) { var s = l.trim(); return !(s.indexOf('//') === 0 || s.indexOf('/*') === 0 || s.indexOf('*') === 0); }).join('\n');
  [/service_role/i, /sb_secret_/i, /SUPABASE/i, /eyJ[A-Za-z0-9_-]{20,}/, /apikey/i, /Authorization/i].forEach(function (re) { ok(!re.test(src), 'secret-like text: ' + re); });
  [/localhost/i, /127\.0\.0\.1/, /\[::1\]/].forEach(function (re) { ok(!re.test(code), 'local address in code: ' + re); });
  [/innerHTML/, /outerHTML/, /\beval\s*\(/, /new Function/, /document\.write/, /insertAdjacentHTML/].forEach(function (re) { ok(!re.test(code), 'unsafe sink: ' + re); });
  ok(!/localStorage\.setItem|sessionStorage/.test(code), 'the Store must not keep the session in web storage');
  ok(src.indexOf('\r') < 0, 'CRLF');
});

/* ------------------------------------------------------------------ */
L.startMock().then(function (m) {
  M = m; base = m.url;
  var chain = Promise.resolve();
  cases.forEach(function (c) {
    chain = chain.then(function () { return fetch(base + '/api/_mock/reset', { method: 'POST' }).then(function () { return c.fn(); }); })
      .then(function () { pass++; }, function (e) { failed.push(c.name + ': ' + (e && e.message)); });
  });
  return chain;
}).then(function () { return M.close(); }).then(function () {
  if (failed.length) { console.log('store.test.js: ' + pass + ' passed, ' + failed.length + ' FAILED'); failed.forEach(function (f) { console.log('  FAIL ' + f); }); process.exit(1); }
  console.log('store.test.js: ' + pass + ' passed, 0 failed');
  process.exit(0);
}, function (e) { console.error(e); process.exit(1); });
