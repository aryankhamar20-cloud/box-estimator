#!/usr/bin/env node
/* tools/mock-api.js: starts the mock on a free port and exercises the routes the UI jobs will rely on.
   Plain Node:   node tests/mock-api.test.js
   Covered: auth (login / me / logout / change-password / throttle 429 / vague 401 / inactive user), CSRF (token + X-Requested-With + Origin),
   company header 409, bootstrap per role (user: no cost), users, companies + switch, settings lock, masters CRUD + 409/403/404,
   customers CRUD + lock + role rules + validation, quotes preview + drafts, failure injection, delay, static files. */
'use strict';
var L = require('./lib-mock.js');
setTimeout(function () { console.log('mock-api.test.js: TIMED OUT after 180 s (a hung request?)'); process.exit(1); }, 180000).unref();
var pass = 0, failed = [];
var cases = [];
function t(name, fn) { cases.push({ name: name, fn: fn }); }
function ok(c, m) { if (!c) throw new Error(m || 'assertion failed'); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'not equal') + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b)); }

var M, base;
/* a tiny client: one cookie jar, remembers the csrf token of the login */
function client() {
  var f = L.jarFetch(), csrf = null, company = null;
  var c = {
    f: f,
    req: function (method, path, body, extra) {
      extra = extra || {};
      var h = Object.assign({ 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, extra.headers || {});
      if (body !== undefined) h['Content-Type'] = 'application/json';
      if (csrf && method !== 'GET' && !extra.noCsrf) h['X-CSRF-Token'] = csrf;
      if (company !== null && !extra.noCompany) h['X-Estimator-Company'] = String(company);
      Object.keys(h).forEach(function (k) { if (h[k] === '') delete h[k]; });
      return f(base + '/api/' + path, { method: method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }).then(function (res) {
        return res.text().then(function (text) { var j = null; try { j = text ? JSON.parse(text) : null; } catch (e) { /* not json */ } return { status: res.status, body: j, headers: res.headers, text: text }; });
      });
    },
    login: function (who) {
      return c.req('POST', 'auth/login', L.ACCOUNTS[who], { noCompany: true }).then(function (r) { if (r.status === 200) { csrf = r.body.csrf_token; company = r.body.active_company_id; } return r; });
    },
    setCompany: function (id) { company = id; },
    setCsrf: function (t) { csrf = t; }
  };
  return c;
}
function as(who) { var c = client(); return c.login(who).then(function (r) { ok(r.status === 200, who + ' login failed: ' + r.status); return c; }); }
function reset() { return fetch(base + '/api/_mock/reset', { method: 'POST' }); }

/* ------------------------------------------------------------------ */
t('auth: login ok sets an HttpOnly cookie, returns the profile (no password), vague 401 for wrong password, unknown user and inactive user', function () {
  var c = client();
  return c.login('admin').then(function (r) {
    eq(r.status, 200); eq(r.body.role, 'admin'); eq(r.body.can_see_cost, true); ok(!('password' in r.body), 'password echoed');
    ok(/HttpOnly/i.test(r.headers.get('set-cookie')) && /SameSite=Lax/i.test(r.headers.get('set-cookie')), 'cookie flags');
    return client().req('POST', 'auth/login', { email: 'admin@mock.test', password: 'wrong-wrong' });
  }).then(function (r) {
    eq(r.status, 401); eq(r.body.error, 'Incorrect email or password');
    return client().req('POST', 'auth/login', { email: 'nobody@mock.test', password: 'whatever1' });
  }).then(function (r) {
    eq(r.status, 401); eq(r.body.error, 'Incorrect email or password', 'unknown user must look the same');
    return client().req('POST', 'auth/login', { email: 'inactive@mock.test', password: 'mock-inactive-pass-1' });
  }).then(function (r) {
    eq(r.status, 401); eq(r.body.error, 'Incorrect email or password', 'inactive user must look the same');
    return client().req('POST', 'auth/login', { email: 'not-an-email', password: 'x' });
  }).then(function (r) { eq(r.status, 400); ok(r.body.fields && r.body.fields.email, 'field error'); });
});
t('auth: 5 wrong passwords for one email -> 429 with Retry-After, even for the right password', function () {
  var c = client();
  function bad() { return c.req('POST', 'auth/login', { email: 'manager@mock.test', password: 'nope-nope' }); }
  return bad().then(bad).then(bad).then(bad).then(bad).then(function (r) {
    eq(r.status, 401);
    return c.login('manager');
  }).then(function (r) {
    eq(r.status, 429); ok(Number(r.headers.get('retry-after')) > 0, 'Retry-After');
  });
});
t('auth: forgot answers the same for a known and an unknown address; reset needs a good token and 8 to 72 characters; no session is needed', function () {
  var c = client();
  return c.req('POST', 'auth/forgot', { email: 'user@mock.test' }).then(function (a) {
    eq(a.status, 200); eq(a.body.ok, true);
    return c.req('POST', 'auth/forgot', { email: 'nobody@mock.test' }).then(function (b) { eq(b.status, 200); eq(JSON.stringify(b.body), JSON.stringify(a.body), 'the same answer'); });
  }).then(function () { return c.req('POST', 'auth/forgot', { email: 'not-an-address' }); }).then(function (r) {
    eq(r.status, 400);
    return c.req('POST', 'auth/reset', { access_token: 'short', password: 'long-enough-1' });
  }).then(function (r) {
    eq(r.status, 400);
    return c.req('POST', 'auth/reset', { access_token: 'mock-recovery-token-demo-0001', password: 'short' });
  }).then(function (r) {
    eq(r.status, 400); ok(/8 to 72/.test(r.body.error));
    return c.req('POST', 'auth/reset', { access_token: 'mock-recovery-token-demo-0001', password: 'brand-new-pass-1' });
  }).then(function (r) {
    eq(r.status, 200); eq(r.body.ok, true);
    return client().req('POST', 'auth/login', { email: 'user@mock.test', password: 'brand-new-pass-1' });
  }).then(function (r) { eq(r.status, 200, 'the new password signs in'); });
});
t('auth: me, logout (cookie cleared, session dead), change-password (wrong current 401, short 400, same 400, ok then new password works)', function () {
  var c;
  return as('user').then(function (cc) { c = cc; return c.req('GET', 'auth/me'); }).then(function (r) {
    eq(r.status, 200); eq(r.body.email, 'user@mock.test');
    return c.req('POST', 'auth/change-password', { current_password: 'bad-bad-bad', new_password: 'new-password-1' });
  }).then(function (r) {
    eq(r.status, 401);
    return c.req('POST', 'auth/change-password', { current_password: 'mock-user-pass-1', new_password: 'short' });
  }).then(function (r) {
    eq(r.status, 400); ok(/8 to 72/.test(r.body.error));
    return c.req('POST', 'auth/change-password', { current_password: 'mock-user-pass-1', new_password: 'mock-user-pass-1' });
  }).then(function (r) {
    eq(r.status, 400);
    return c.req('POST', 'auth/change-password', { current_password: 'mock-user-pass-1', new_password: 'new-password-1' });
  }).then(function (r) {
    eq(r.status, 200); ok(typeof r.body.csrf_token === 'string' && r.body.csrf_token.length > 8, 'a new CSRF token comes with the new session'); c.setCsrf(r.body.csrf_token);
    return client().req('POST', 'auth/login', { email: 'user@mock.test', password: 'new-password-1' });
  }).then(function (r) {
    eq(r.status, 200, 'new password');
    return c.req('POST', 'auth/logout', {});
  }).then(function (r) { eq(r.status, 200); return c.req('GET', 'auth/me'); })
    .then(function (r) { eq(r.status, 401, 'session must be dead after logout'); });
});
t('no session: every route answers 401 (bootstrap, customers, users, settings)', function () {
  var c = client();
  var ps = ['bootstrap', 'customers', 'users', 'settings', 'brands', 'auth/me'].map(function (p) { return c.req('GET', p, undefined, { noCompany: true }).then(function (r) { eq(r.status, 401, p); }); });
  return Promise.all(ps);
});
t('CSRF: a write without X-Requested-With, without the token, or with a foreign Origin is refused; a read needs none', function () {
  var c;
  return as('admin').then(function (cc) {
    c = cc;
    return c.req('POST', 'customers', { name: 'No Header Co' }, { headers: { 'X-Requested-With': '' } });
  }).then(function (r) {
    eq(r.status, 403, 'no X-Requested-With');
    return c.req('POST', 'customers', { name: 'No Token Co' }, { noCsrf: true });
  }).then(function (r) {
    eq(r.status, 403, 'no token');
    return c.req('POST', 'customers', { name: 'Foreign Origin Co' }, { headers: { Origin: 'https://evil.example' } });
  }).then(function (r) {
    eq(r.status, 403, 'foreign origin');
    return c.req('GET', 'customers');
  }).then(function (r) {
    eq(r.status, 200);
    return c.req('POST', 'customers', { name: 'Fine Co' });
  }).then(function (r) { eq(r.status, 201); });
});
t('company header: a stale tab (other company active) gets 409; bootstrap and companies are exempt; switch changes the active company', function () {
  var c;
  return as('admin').then(function (cc) { c = cc; c.setCompany(2); return c.req('GET', 'customers'); }).then(function (r) {
    eq(r.status, 409); ok(/switched company/i.test(r.body.error)); eq(r.body.code, 'company_changed');
    return c.req('GET', 'bootstrap');
  }).then(function (r) {
    eq(r.status, 200); eq(r.body.companies.active, 1);
    return c.req('POST', 'companies/switch', { company_id: 2 });
  }).then(function (r) { eq(r.status, 200); eq(r.body.active, 2); c.setCompany(2); return c.req('GET', 'customers'); })
    .then(function (r) { eq(r.status, 200); eq(r.body.total, 0, 'company 2 starts empty'); });
});
t('companies/switch: a user cannot open a company that is not theirs (403); the session stays on its company', function () {
  return as('user').then(function (c) {
    return c.req('POST', 'companies/switch', { company_id: 2 }).then(function (r) { eq(r.status, 403); return c.req('GET', 'customers'); });
  }).then(function (r) { eq(r.status, 200); });
});
t('bootstrap: admin and manager get prices + default margin; user gets sell_prices and NO cost field anywhere', function () {
  return Promise.all([as('admin'), as('manager'), as('user')]).then(function (cs) {
    return Promise.all(cs.map(function (c) { return c.req('GET', 'bootstrap'); }));
  }).then(function (rs) {
    rs.forEach(function (r) { eq(r.status, 200); ok(Array.isArray(r.body.brands) && Array.isArray(r.body.products)); });
    ok(rs[0].body.prices && rs[0].body.default_markup_pct === 20, 'admin cost');
    ok(rs[1].body.prices, 'manager cost');
    var u = rs[2].body, txt = JSON.stringify(u);
    ok(!u.prices && !u.default_markup_pct, 'user got cost keys');
    ok(u.sell_prices && u.sell_prices.length === 3, 'user sell prices');
    ok(!/unit_cost|rate_override|markup/i.test(txt), 'user bootstrap mentions cost: ' + (txt.match(/unit_cost|rate_override|markup[a-z_]*/i) || [''])[0]);
    eq(u.profile.can_see_cost, false); eq(u.permissions, ['view', 'quote']);
    eq(rs[2].body.companies.companies.length, 1, 'user sees only own company');
    eq(rs[0].body.companies.companies.length, 2);
  });
});
t('cost routes: user gets 403 on prices and on writes to masters; sell-prices is open; settings hides margin from user', function () {
  return as('user').then(function (c) {
    return c.req('GET', 'prices').then(function (r) {
      eq(r.status, 403); return c.req('POST', 'brands', { name: 'Hack' });
    }).then(function (r) {
      eq(r.status, 403); return c.req('GET', 'sell-prices');
    }).then(function (r) {
      eq(r.status, 200); ok(r.body[0].sell_rate > 0); return c.req('GET', 'settings');
    }).then(function (r) {
      eq(r.status, 200); ok(!('default_markup_pct' in r.body)); return c.req('GET', 'bom-templates');
    }).then(function (r) {
      ok(!/rate_override/.test(r.text), 'rate_override leaked'); return c.req('PATCH', 'settings', { expected_updated_at: 'x' });
    }).then(function (r) { eq(r.status, 403); });
  });
});
t('users: admin only; create needs a password; exists_in_auth then link_existing; own admin removal refused', function () {
  var c;
  return as('manager').then(function (m) { return m.req('GET', 'users'); }).then(function (r) { eq(r.status, 403); return as('admin'); }).then(function (cc) {
    c = cc; return c.req('GET', 'users');
  }).then(function (r) {
    eq(r.status, 200); eq(r.body.length, 4); ok(!/password/i.test(r.text.replace(/must_change_password/g, "")), 'password in the list');
    return c.req('POST', 'users', { email: 'new@mock.test', role: 'user', companies: [1] });
  }).then(function (r) {
    eq(r.status, 400); ok(r.body.fields.password);
    return c.req('POST', 'users', { email: 'new@mock.test', role: 'user', companies: [1], password: 'new-pass-123', surprise: 1 });
  }).then(function (r) {
    eq(r.status, 400); ok(/Not allowed here: surprise/.test(r.body.error));
    return c.req('POST', 'users', { email: 'new@mock.test', role: 'user', companies: [1], password: 'new-pass-123' });
  }).then(function (r) {
    eq(r.status, 201);
    return c.req('POST', 'users', { email: 'elsewhere@mock.test', role: 'user', companies: [1] });
  }).then(function (r) {
    eq(r.status, 409); eq(r.body.code, 'exists_in_auth');
    return c.req('POST', 'users', { email: 'elsewhere@mock.test', role: 'user', companies: [1], link_existing: true });
  }).then(function (r) {
    eq(r.status, 201);
    return c.req('GET', 'users');
  }).then(function (r) {
    var me = r.body.filter(function (u) { return u.email === 'admin@mock.test'; })[0];
    return c.req('PATCH', 'users/' + me.id, { role: 'manager' });
  }).then(function (x) { eq(x.status, 400, 'own admin removal'); });
});
t('settings: GET for all, PATCH admin with the lock (stale 409 code stale), field errors 400', function () {
  var c, s;
  return as('admin').then(function (cc) { c = cc; return c.req('GET', 'settings'); }).then(function (r) {
    s = r.body; eq(s.gst_rate, 18); ok(s.cost_updated_at);
    return c.req('PATCH', 'settings', { expected_updated_at: s.updated_at, tagline: 'Hello' });
  }).then(function (r) {
    eq(r.status, 200); ok(r.body.updated_at !== s.updated_at); eq(r.body.tagline, 'Hello');
    return c.req('PATCH', 'settings', { expected_updated_at: s.updated_at, tagline: 'Again' });
  }).then(function (r) {
    eq(r.status, 409); eq(r.body.code, 'stale');
    return c.req('GET', 'settings');
  }).then(function (r) { return c.req('PATCH', 'settings', { expected_updated_at: r.body.updated_at, gstin: 'BAD' }); })
    .then(function (r) { eq(r.status, 400); ok(r.body.fields.gstin); });
});
t('masters: brand create/patch with lock/duplicate 409/delete in use 409, delete unused 204; simple list rules', function () {
  var c, id;
  return as('manager').then(function (cc) { c = cc; return c.req('POST', 'brands', { name: 'Havells' }); }).then(function (r) {
    eq(r.status, 409); eq(r.body.code, 'exists');
    return c.req('POST', 'brands', { name: 'Newbrand' });
  }).then(function (r) {
    eq(r.status, 201); id = r.body.id; ok(/\+00:00$/.test(r.body.updated_at) && /\.\d{6}\+/.test(r.body.updated_at), 'microseconds + offset: ' + r.body.updated_at);
    return c.req('PATCH', 'brands/' + id, { expected_updated_at: r.body.updated_at, note: 'x' });
  }).then(function (r) {
    eq(r.status, 200);
    return c.req('PATCH', 'brands/' + id, { expected_updated_at: 'old', note: 'y' });
  }).then(function (r) {
    eq(r.status, 409);
    return c.req('DELETE', 'brands/1');
  }).then(function (r) {
    eq(r.status, 409); eq(r.body.code, 'in_use');
    return c.req('DELETE', 'brands/' + id);
  }).then(function (r) { eq(r.status, 204); return c.req('POST', 'units', { name: 'nos' }); })
    .then(function (r) { eq(r.status, 409, 'duplicates are case-insensitive'); return c.req('DELETE', 'units/1'); })
    .then(function (r) { eq(r.status, 409, 'unit in use'); return c.req('PATCH', 'units/999', { expected_updated_at: 'x', name: 'a' }); })
    .then(function (r) { eq(r.status, 404); });
});
t('customers: create / list+search+paging / get / patch with lock; stale 409; gstin validation; duplicate gstin 409; unknown key 400', function () {
  var c, rec;
  return as('manager').then(function (cc) { c = cc; return c.req('POST', 'customers', { name: 'Zeta Energy', gstin: '24aaaaa0000a1z5', city: 'Rajkot' }); }).then(function (r) {
    eq(r.status, 201); eq(r.body.gstin, '24AAAAA0000A1Z5'); rec = r.body;
    return c.req('POST', 'customers', { name: 'Dup', gstin: '24AAAAA0000A1Z5' });
  }).then(function (r) {
    eq(r.status, 409); eq(r.body.code, 'exists');
    return c.req('POST', 'customers', { name: 'Bad', gstin: '123', pan: 'x', email: 'e' });
  }).then(function (r) {
    eq(r.status, 400); ok(r.body.fields.gstin);
    return c.req('POST', 'customers', { name: 'Odd', evil: 1 });
  }).then(function (r) {
    eq(r.status, 400);
    return c.req('GET', 'customers?q=zeta&limit=1');
  }).then(function (r) {
    eq(r.status, 200); eq(r.body.total, 1); eq(r.body.rows[0].name, 'Zeta Energy');
    return c.req('GET', 'customers?limit=2&offset=0');
  }).then(function (r) {
    eq(r.body.rows.length, 2); ok(r.body.total >= 3);
    return c.req('PATCH', 'customers/' + rec.id, { expected_updated_at: rec.updated_at, city: 'Surat' });
  }).then(function (r) {
    eq(r.status, 200); eq(r.body.city, 'Surat'); ok(r.body.updated_at !== rec.updated_at);
    return c.req('PATCH', 'customers/' + rec.id, { expected_updated_at: rec.updated_at, city: 'Vapi' });
  }).then(function (r) {
    eq(r.status, 409); eq(r.body.code, 'stale'); ok(/Someone else changed this/.test(r.body.error));
    return c.req('PATCH', 'customers/' + rec.id, { city: 'NoLock' });
  }).then(function (r) { eq(r.status, 400, 'lock is mandatory on update'); return c.req('GET', 'customers/99999'); })
    .then(function (r) { eq(r.status, 404); });
});
t('customers: role user edits only customers they added, cannot archive; manager can', function () {
  var u, m, mine, other;
  return Promise.all([as('user'), as('manager')]).then(function (x) {
    u = x[0]; m = x[1];
    return u.req('GET', 'customers');
  }).then(function (r) {
    other = r.body.rows.filter(function (c) { return c.name === 'Sun Fields Pvt Ltd'; })[0];
    mine = r.body.rows.filter(function (c) { return c.name === 'Bright Roofs'; })[0];
    return u.req('PATCH', 'customers/' + other.id, { expected_updated_at: other.updated_at, city: 'X' });
  }).then(function (r) {
    eq(r.status, 403);
    return u.req('PATCH', 'customers/' + mine.id, { expected_updated_at: mine.updated_at, city: 'Anand' });
  }).then(function (r) {
    eq(r.status, 200);
    return u.req('PATCH', 'customers/' + mine.id, { expected_updated_at: r.body.updated_at, is_active: false });
  }).then(function (r) {
    eq(r.status, 403);
    return m.req('PATCH', 'customers/' + other.id, { expected_updated_at: other.updated_at, is_active: false });
  }).then(function (r) { eq(r.status, 200); });
});
t('quotes: list answers {rows,total}; preview prices a user from sell prices and refuses margin keys; drafts are per user', function () {
  var u, a;
  return Promise.all([as('user'), as('admin')]).then(function (x) {
    u = x[0]; a = x[1];
    return u.req('GET', 'quotes');
  }).then(function (r) {
    eq(r.body, { rows: [], total: 0 });
    return u.req('POST', 'quotes/preview', { quote: { gst_enabled: true, boms: [{ qty: 2, items: [{ brand_id: 1, product_id: 1, qty: 2 }, { brand_id: 2, product_id: 1, qty: 1 }] }] } });
  }).then(function (r) {
    eq(r.status, 200); eq(r.body.header.subtotal, 2 * 252 * 2); eq(r.body.warnings[0].code, 'no_price'); ok(!/cost|markup/i.test(r.text));
    return u.req('POST', 'quotes/preview', { quote: { boms: [{ qty: 1, items: [{ brand_id: 1, product_id: 1, qty: 1, markup_pct: 5 }] }] } });
  }).then(function (r) {
    eq(r.status, 403);
    return u.req('PUT', 'drafts/new', { payload: { a: 1 } });
  }).then(function (r) { eq(r.status, 200); return u.req('GET', 'drafts/new'); })
    .then(function (r) { eq(r.body.payload, { a: 1 }); return a.req('GET', 'drafts/new'); })
    .then(function (r) { eq(r.status, 404, 'drafts are private'); return u.req('PUT', 'drafts/bad-key', { payload: 1 }); })
    .then(function (r) { eq(r.status, 400); });
});
t('failure injection: x-mock-fail 503 / 422, one-shot /_mock/fail with times, delay, network drop, expire', function () {
  var c;
  return as('admin').then(function (cc) {
    c = cc;
    return c.req('GET', 'customers', undefined, { headers: { 'x-mock-fail': '503' } });
  }).then(function (r) {
    eq(r.status, 503);
    return c.req('POST', 'customers', { name: 'x' }, { headers: { 'x-mock-fail': '422' } });
  }).then(function (r) {
    eq(r.status, 422); ok(r.body.fields);
    return fetch(base + '/api/_mock/fail', { method: 'POST', body: JSON.stringify({ path: 'customers', status: 500, times: 2, method: 'GET' }) });
  }).then(function () { return c.req('GET', 'customers'); }).then(function (r) { eq(r.status, 500); return c.req('GET', 'customers'); })
    .then(function (r) { eq(r.status, 500); return c.req('GET', 'customers'); })
    .then(function (r) { eq(r.status, 200, 'third call passes'); var t0 = Date.now(); return c.req('GET', 'customers?delay=250').then(function (x) { ok(Date.now() - t0 >= 240, 'delay'); eq(x.status, 200); }); })
    .then(function () { return c.req('GET', 'customers', undefined, { headers: { 'x-mock-fail': 'network' } }).then(function () { throw new Error('should have dropped'); }, function () { return 'dropped'; }); })
    .then(function () { return fetch(base + '/api/_mock/expire', { method: 'POST' }); })
    .then(function () { return c.req('GET', 'customers'); }).then(function (r) { eq(r.status, 401, 'after expire'); });
});
t('requests: bad JSON 400, non-JSON content type 415, unknown route 404, wrong method 405, log records calls', function () {
  var c;
  return as('admin').then(function (cc) {
    c = cc;
    return c.f(base + '/api/customers', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': 'x', 'X-Estimator-Company': '1' }, body: '{not json' });
  }).then(function (res) {
    eq(res.status, 400);
    return c.f(base + '/api/customers', { method: 'POST', headers: { 'Content-Type': 'text/plain', 'X-Requested-With': 'XMLHttpRequest', 'X-Estimator-Company': '1' }, body: 'name=x' });
  }).then(function (res) {
    eq(res.status, 415, 'the real API answers 415 for a non-JSON body');
    return c.req('GET', 'nothing/here');
  }).then(function (r) { eq(r.status, 404); return c.req('DELETE', 'bootstrap'); })
    .then(function (r) { eq(r.status, 405); return fetch(base + '/api/_mock/log').then(function (x) { return x.json(); }); })
    .then(function (log) { ok(log.length > 3 && log.some(function (e) { return e.path === 'nothing/here' && e.status === 404; }), 'log'); });
});
t('static: / serves the app, js files are served, tools/ tests/ docs/ and dot files are not', function () {
  return fetch(base + '/').then(function (r) { eq(r.status, 200); return r.text(); }).then(function (txt) {
    ok(/Box Estimator/.test(txt)); return fetch(base + '/js/store.js');
  }).then(function (r) {
    eq(r.status, 200);
    return Promise.all(['/tools/mock-api.js', '/tests/mock-api.test.js', '/docs/PLAN_PHASE3.md', '/.git/config', '/%2e%2e/tools/mock-api.js'].map(function (p) {
      return fetch(base + p).then(function (x) { ok(x.status === 404, p + ' -> ' + x.status); });
    }));
  });
});

/* ------------------------------------------------------------------ */
L.startMock().then(function (m) {
  M = m; base = m.url;
  var chain = Promise.resolve();
  cases.forEach(function (c) {
    chain = chain.then(function () { return reset().then(function () { return c.fn(); }); })
      .then(function () { pass++; }, function (e) { failed.push(c.name + ': ' + (e && e.message)); });
  });
  return chain;
}).then(function () { return M.close(); }).then(function () {
  if (failed.length) { console.log('mock-api.test.js: ' + pass + ' passed, ' + failed.length + ' FAILED'); failed.forEach(function (f) { console.log('  FAIL ' + f); }); process.exit(1); }
  console.log('mock-api.test.js: ' + pass + ' passed, 0 failed');
  process.exit(0);
}, function (e) { console.error(e); process.exit(1); });
