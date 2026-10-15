#!/usr/bin/env node
/*
 * Box Estimator - in-memory MOCK of the Phase 3 API (docs/phase3/API_CONTRACT.md).        DEV TOOL, never shipped.
 *
 *   node tools/mock-api.js [port]        default 8816
 *   then open  http://127.0.0.1:8816/?api=1   (the app and the API share ONE origin, so the session cookie works)
 *
 * No dependencies, no database, no files written: everything lives in memory and is re-seeded by POST /api/_mock/reset.
 *
 * TEST ACCOUNTS (fake values for this mock only; they mean nothing anywhere else):
 *   admin@mock.test     password  mock-admin-pass-1      role admin    companies 1 + 2
 *   manager@mock.test   password  mock-manager-pass-1    role manager  companies 1 + 2
 *   user@mock.test      password  mock-user-pass-1       role user     company 1
 *   (inactive@mock.test / mock-inactive-pass-1 is deactivated: login answers the same vague 401)
 *
 * WHAT IT MIMICS
 *   auth (login/logout/me/change-password, 5-per-email throttle -> 429), bootstrap, users, companies (+switch),
 *   settings, units / product-categories / bom-groups / brands / products / prices / sell-prices / bom-templates / pricelists (read),
 *   customers (CRUD + optimistic lock), quotes (list + preview + drafts only), role checks (role "user" never receives cost),
 *   X-Estimator-Company stale-tab 409, CSRF (Origin check + X-Requested-With + X-CSRF-Token issued at login),
 *   updated_at locks with microseconds and an offset (compared verbatim), 400/401/403/404/409/429 in the contract's shapes.
 *
 * MAKING IT MISBEHAVE (for UI tests)
 *   ?delay=800  or header x-mock-delay: 800     answer after 800 ms
 *   header x-mock-fail: 500 | 503 | 422 | 401 | network | timeout      fail this request
 *   POST /api/_mock/fail   {"path":"customers","status":503,"times":2,"method":"GET"}    fail the next N matching requests
 *   POST /api/_mock/expire                        end every session (next call answers 401)
 *   GET  /api/_mock/log                           every request seen (method, path, status)
 *   POST /api/_mock/reset                         back to the seed data
 *
 * Static files: GET / serves the repository root (index.html, js/, css/ ...) except dot files, tools/, tests/, docs/, db/, api/.
 */
'use strict';
var http = require('http');
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');

var ROOT = path.resolve(__dirname, '..');
var MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
var BLOCKED_TOP = { tools: 1, tests: 1, docs: 1, db: 1, api: 1, reference: 1, deploy: 1, node_modules: 1 };

/* ------------------------------------------------------------------ */
/* seed                                                                 */
/* ------------------------------------------------------------------ */
var PASSWORDS = {
  'admin@mock.test': 'mock-admin-pass-1',
  'manager@mock.test': 'mock-manager-pass-1',
  'user@mock.test': 'mock-user-pass-1',
  'inactive@mock.test': 'mock-inactive-pass-1'
};
var PERMS = {
  admin: ['view', 'quote', 'view_cost', 'edit_masters', 'delete_masters', 'manage_users', 'delete_company', 'edit_profile', 'sales_admin'],
  manager: ['view', 'quote', 'view_cost', 'edit_masters', 'sales_admin'],
  user: ['view', 'quote']
};

function uuid() { return crypto.randomUUID(); }

function createState() {
  var T0 = '2026-10-01T09:00:00.000001+00:00';
  var st = { seq: 0, usn: 0, sessions: {}, fails: [], log: [], throttle: {}, ipThrottle: {}, nextId: {} };
  var admin = { id: uuid(), email: 'admin@mock.test', full_name: 'Asha Admin', role: 'admin', is_active: true, companies: [1, 2], password: PASSWORDS['admin@mock.test'], created_at: T0 };
  var manager = { id: uuid(), email: 'manager@mock.test', full_name: 'Manoj Manager', role: 'manager', is_active: true, companies: [1, 2], password: PASSWORDS['manager@mock.test'], created_at: T0 };
  var user = { id: uuid(), email: 'user@mock.test', full_name: 'Uma User', role: 'user', is_active: true, companies: [1], password: PASSWORDS['user@mock.test'], created_at: T0 };
  var inactive = { id: uuid(), email: 'inactive@mock.test', full_name: 'Ian Inactive', role: 'user', is_active: false, companies: [1], password: PASSWORDS['inactive@mock.test'], created_at: T0 };
  st.users = [admin, manager, user, inactive];
  st.authOnly = { 'elsewhere@mock.test': 'mock-elsewhere-pass-1' };       /* has a login in "another app": the exists_in_auth flow */
  st.companies = [{ id: 1, name: 'Mock Solar Pvt Ltd', is_active: true, updated_at: T0 }, { id: 2, name: 'Mock Power Co', is_active: true, updated_at: T0 }];
  st.settings = {};
  st.costSettings = {};
  st.companies.forEach(function (c) {
    st.settings[c.id] = { legal_name: c.name, tagline: '', address: '', phone: '', email: '', gstin: '', quote_prefix: 'Q', invoice_prefix: 'INV', po_prefix: 'PO',
      invoice_due_days: 30, gst_rate: 18, gst_default_on: true, max_discount_pct_user: 0, has_logo: false, updated_at: T0 };
    st.costSettings[c.id] = { default_markup_pct: 20, cost_updated_at: T0 };
  });
  st.data = {};                     /* per company: entity -> rows */
  st.companies.forEach(function (c) {
    st.data[c.id] = {
      units: [row('Nos', 1), row('Mtr', 2)].map(function (r, i) { return stampRow(r, T0, i + 1); }),
      'product-categories': [row('AC', 1), row('DC', 2)].map(function (r, i) { return stampRow(r, T0, i + 1); }),
      'bom-groups': [row('DCDB', 1)].map(function (r, i) { return stampRow(r, T0, i + 1); }),
      brands: [{ id: 1, code: 'havells', name: 'Havells', category: 'Primary', note: '', is_active: true, sort_order: 1, updated_at: T0 }, { id: 2, code: 'polycab', name: 'Polycab', category: 'Primary', note: '', is_active: true, sort_order: 2, updated_at: T0 }],
      products: [{ id: 1, code: 'mcb-2p-32a', name: 'MCB 2P 32A', category_id: 1, spec: '2 pole', size: '', unit_id: 1, is_active: true, sort_order: 1, updated_at: T0 },
                 { id: 2, code: 'spd-dc', name: 'SPD DC 1000V', category_id: 2, spec: '', size: '', unit_id: 1, is_active: true, sort_order: 2, updated_at: T0 },
                 { id: 3, code: 'cable-4sq', name: 'Cable 4 sq mm', category_id: 2, spec: '', size: '4', unit_id: 2, is_active: true, sort_order: 3, updated_at: T0 }],
      prices: [{ brand_id: 1, product_id: 1, unit_cost: 210, updated_at: T0 }, { brand_id: 1, product_id: 2, unit_cost: 940, updated_at: T0 }, { brand_id: 2, product_id: 3, unit_cost: 38.5, updated_at: T0 }],
      'bom-templates': [{ id: 1, code: 'dcdb-2in2out', name: 'DCDB 2in2out', group_id: 1, specs: '', tags: '', is_active: true, updated_at: T0,
        items: [{ id: 1, line_no: 1, product_id: 1, brand_id: 1, qty: 2, rate_override: null }, { id: 2, line_no: 2, product_id: 2, brand_id: 1, qty: 2, rate_override: 900 }] }],
      pricelists: [],
      customers: [],
      drafts: {}
    };
    st.nextId[c.id] = { customers: 1, units: 3, 'product-categories': 3, 'bom-groups': 2, brands: 3, products: 4 };
  });
  /* two customers so lists are never empty in company 1 */
  st.data[1].customers.push(cust(1, 'Sun Fields Pvt Ltd', admin.id, T0), cust(2, 'Bright Roofs', user.id, T0));
  st.nextId[1].customers = 3;
  return st;
  function row(name, n) { return { name: name, sort_order: n }; }
  function stampRow(r, t, id) { r.id = id; r.updated_at = t; return r; }
  function cust(id, name, by, t) {
    return { id: id, name: name, firm: '', customer_type: 'Business', phone: '', email: '', gstin: '', pan: '', city: 'Surat', state: 'Gujarat', pin: '', country: 'India', is_active: true,
      tags: [], notes: '', created_at: t, created_by: by, updated_at: t, updated_by: by };
  }
}

/* ------------------------------------------------------------------ */
/* helpers                                                              */
/* ------------------------------------------------------------------ */
function HttpErr(status, message, extra) { this.status = status; this.body = Object.assign({ error: message }, extra || {}); this.headers = (extra && extra._headers) || null; delete this.body._headers; }
function bad(msg, fields) { return new HttpErr(400, msg, fields ? { fields: fields } : null); }
function forbidden(msg) { return new HttpErr(403, msg || 'Your role cannot do this.'); }
function notFound(msg) { return new HttpErr(404, msg || 'Not found.'); }
function conflict(msg, code) { return new HttpErr(409, msg, code ? { code: code } : null); }
function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
function clone(x) { return JSON.parse(JSON.stringify(x)); }

function createServer(opts) {
  opts = opts || {};
  var state = createState();
  var csrfOn = opts.csrf !== false;

  function stampNow() {                                 /* microseconds + offset, strictly increasing: compared verbatim like the real thing */
    state.usn++;
    var d = new Date().toISOString().replace('Z', '');   /* 2026-10-14T10:20:30.123 */
    var us = String(100 + (state.usn % 900));
    return d + us + '+00:00';
  }

  /* ---------------- sessions ---------------- */
  function parseCookies(req) {
    var out = {};
    String(req.headers.cookie || '').split(';').forEach(function (p) { var i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = p.slice(i + 1).trim(); });
    return out;
  }
  function sessionOf(req) {
    var sid = parseCookies(req).estimator_session;
    return sid && state.sessions[sid] ? { sid: sid, s: state.sessions[sid] } : null;
  }
  function userOf(sess) {
    var u = state.users.filter(function (x) { return x.id === sess.s.userId; })[0];
    return u && u.is_active ? u : null;
  }
  function canCost(u) { return u.role === 'admin' || u.role === 'manager'; }
  function profileOf(u, sess) {
    return { id: u.id, email: u.email, full_name: u.full_name, role: u.role, can_see_cost: canCost(u), permissions: PERMS[u.role].slice(), active_company_id: sess ? sess.s.companyId : null, csrf_token: sess ? sess.s.csrf : undefined };
  }
  function companiesShape(u, sess) {
    var list = state.companies.filter(function (c) { return u.role === 'admin' ? true : u.companies.indexOf(c.id) >= 0; })
      .map(function (c) { return { id: c.id, name: c.name, is_active: c.is_active }; });
    return { active: sess.s.companyId, companies: list, can_manage: u.role === 'admin' };
  }
  function allowedCompany(u, id) {
    var c = state.companies.filter(function (x) { return x.id === id; })[0];
    return !!c && c.is_active && (u.role === 'admin' || u.companies.indexOf(id) >= 0);
  }

  /* ---------------- request context ---------------- */
  function ctxFor(req, urlObj, body) {
    var sess = sessionOf(req);
    var u = sess ? userOf(sess) : null;
    return { req: req, q: urlObj.query, body: body, sess: sess, user: u };
  }
  function needUser(c) { if (!c.user) throw new HttpErr(401, 'Please sign in.'); return c.user; }
  function needMgr(c) { var u = needUser(c); if (u.role === 'user') throw forbidden('Only an admin or manager can do this.'); return u; }
  function needAdmin(c) { var u = needUser(c); if (u.role !== 'admin') throw forbidden('Only an admin can do this.'); return u; }
  function cid(c) { return c.sess.s.companyId; }
  function data(c) { return state.data[cid(c)]; }
  function nextId(c, entity) { return state.nextId[cid(c)][entity]++; }

  function checkKeys(body, allowed) {
    if (!isObj(body)) throw bad('Send a JSON object.');
    Object.keys(body).forEach(function (k) { if (allowed.indexOf(k) < 0) throw bad('Not allowed here: ' + k); });
  }
  function lockCheck(rec, body) {
    if (typeof body.expected_updated_at !== 'string' || !body.expected_updated_at) throw bad('expected_updated_at is required.');
    if (rec.updated_at !== body.expected_updated_at) throw conflict('Someone else changed this. Reload it.', 'stale');
  }
  function str(v, name, max, req) {
    if (v === undefined || v === null) { if (req) throw bad(name + ' is required.', field(name, 'Required.')); return ''; }
    if (typeof v !== 'string') throw bad(name + ' must be text.', field(name, 'Must be text.'));
    v = v.trim();
    if (req && !v) throw bad(name + ' is required.', field(name, 'Required.'));
    if (v.length > (max || 200)) throw bad(name + ' is too long.', field(name, 'At most ' + (max || 200) + ' characters.'));
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)) throw bad(name + ' has characters that are not allowed.', field(name, 'Not allowed.'));
    return v;
  }
  function field(name, msg) { var o = {}; o[name] = msg; return o; }
  function strip(rec, u) {
    var r = clone(rec);
    if (u.role === 'user') { delete r.unit_cost; delete r.rate_override; if (Array.isArray(r.items)) r.items.forEach(function (i) { delete i.rate_override; }); }
    return r;
  }

  /* ---------------- routes ---------------- */
  var routes = [];
  function route(method, pattern, handler) {
    var keys = [];
    var re = new RegExp('^' + pattern.replace(/\{(\w+)\}/g, function (_, k) { keys.push(k); return '([^/]+)'; }) + '$');
    routes.push({ method: method, re: re, keys: keys, handler: handler, open: false });
    return routes[routes.length - 1];
  }
  function openRoute(method, pattern, handler) { route(method, pattern, handler).open = true; }   /* no company header check */

  /* --- auth --- */
  openRoute('POST', 'auth/login', function (c, p, res) {
    var b = c.body;
    checkKeys(b, ['email', 'password']);
    var email = str(b.email, 'email', 200, true).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw bad('Enter a valid email address.', field('email', 'Enter a valid email address.'));
    var password = typeof b.password === 'string' ? b.password : '';
    var ip = c.req.socket.remoteAddress || '';
    var t = state.throttle[email] || (state.throttle[email] = []);
    var ti = state.ipThrottle[ip] || (state.ipThrottle[ip] = []);
    var cut = Date.now() - 15 * 60 * 1000;
    state.throttle[email] = t = t.filter(function (x) { return x > cut; });
    state.ipThrottle[ip] = ti = ti.filter(function (x) { return x > cut; });
    if (t.length >= 5 || ti.length >= 20) throw new HttpErr(429, 'Too many sign-in attempts. Try again in 15 minutes.', { _headers: { 'Retry-After': '900' } });
    var u = state.users.filter(function (x) { return x.email === email; })[0];
    var ok = u && u.is_active && u.password === password && password.length > 0;
    if (!ok) { t.push(Date.now()); ti.push(Date.now()); throw new HttpErr(401, 'Incorrect email or password.'); }
    var sid = crypto.randomBytes(24).toString('hex');
    var firstCo = state.companies.filter(function (x) { return x.is_active && (u.role === 'admin' || u.companies.indexOf(x.id) >= 0); })[0];
    if (!firstCo) throw new HttpErr(401, 'Incorrect email or password.');
    state.sessions[sid] = { userId: u.id, companyId: firstCo.id, csrf: crypto.randomBytes(16).toString('hex') };
    res.cookie = 'estimator_session=' + sid + '; Path=/; HttpOnly; SameSite=Lax';
    var out = profileOf(u, { s: state.sessions[sid] });
    out.csrf_token = state.sessions[sid].csrf;
    return out;
  });
  route('POST', 'auth/logout', function (c, p, res) {
    needUser(c);
    delete state.sessions[c.sess.sid];
    res.cookie = 'estimator_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0';
    return { ok: true };
  });
  openRoute('GET', 'auth/me', function (c) { var u = needUser(c); return profileOf(u, c.sess); });
  route('POST', 'auth/change-password', function (c) {
    var u = needUser(c);
    checkKeys(c.body, ['current_password', 'new_password']);
    if (c.body.current_password !== u.password) throw new HttpErr(401, 'The current password is not correct.');
    var np = typeof c.body.new_password === 'string' ? c.body.new_password : '';
    if (np.length < 8) throw bad('The new password must be at least 8 characters.', field('new_password', 'At least 8 characters.'));
    if (np === c.body.current_password) throw bad('The new password must be different.', field('new_password', 'Must be different.'));
    u.password = np;
    return { ok: true };
  });

  /* --- bootstrap --- */
  openRoute('GET', 'bootstrap', function (c) {
    var u = needUser(c), d = data(c), set = clone(state.settings[cid(c)]);
    var out = {
      profile: profileOf(u, c.sess), permissions: PERMS[u.role].slice(), companies: companiesShape(u, c.sess),
      settings: set, units: clone(d.units), categories: clone(d['product-categories']), bom_groups: clone(d['bom-groups']),
      brands: clone(d.brands), products: clone(d.products), bom_templates: d['bom-templates'].map(function (t) { return strip(t, u); }), pricelists: clone(d.pricelists)
    };
    if (canCost(u)) { out.prices = clone(d.prices); out.default_markup_pct = state.costSettings[cid(c)].default_markup_pct; }
    else { out.sell_prices = sellPrices(c); delete out.settings.default_markup_pct; }
    return out;
  });
  function sellPrices(c) {
    var mk = state.costSettings[cid(c)].default_markup_pct;
    return data(c).prices.map(function (p) { return { brand_id: p.brand_id, product_id: p.product_id, sell_rate: round2(p.unit_cost * (1 + mk / 100)) }; });
  }
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  /* --- companies --- */
  openRoute('GET', 'companies', function (c) { var u = needUser(c); return companiesShape(u, c.sess); });
  openRoute('POST', 'companies/switch', function (c) {
    var u = needUser(c);
    checkKeys(c.body, ['company_id']);
    var id = Number(c.body.company_id);
    if (!allowedCompany(u, id)) throw forbidden('That company is not available to you.');
    c.sess.s.companyId = id;
    return companiesShape(u, c.sess);
  });
  route('POST', 'companies', function (c) {
    needAdmin(c);
    checkKeys(c.body, ['name']);
    var name = str(c.body.name, 'name', 80, true);
    if (state.companies.some(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })) throw conflict('A company with this name exists.', 'exists');
    var id = state.companies.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1;
    state.companies.push({ id: id, name: name, is_active: true, updated_at: stampNow() });
    state.settings[id] = { legal_name: name, quote_prefix: 'Q', invoice_prefix: 'INV', po_prefix: 'PO', invoice_due_days: 30, gst_rate: 18, gst_default_on: true, max_discount_pct_user: 0, has_logo: false, updated_at: stampNow() };
    state.costSettings[id] = { default_markup_pct: 20, cost_updated_at: stampNow() };
    state.data[id] = { units: [], 'product-categories': [], 'bom-groups': [], brands: [], products: [], prices: [], 'bom-templates': [], pricelists: [], customers: [], drafts: {} };
    state.nextId[id] = { customers: 1, units: 1, 'product-categories': 1, 'bom-groups': 1, brands: 1, products: 1 };
    var s = companiesShape(c.user, c.sess); s.created = id; return { _status: 201, body: s };
  });
  route('PATCH', 'companies/{id}', function (c, p) {
    needAdmin(c);
    checkKeys(c.body, ['name', 'is_active', 'expected_updated_at']);
    var co = state.companies.filter(function (x) { return String(x.id) === p.id; })[0];
    if (!co) throw notFound('No such company.');
    if (c.body.expected_updated_at !== undefined) lockCheck(co, c.body);
    if (c.body.is_active === false && state.companies.filter(function (x) { return x.is_active && x.id !== co.id; }).length === 0) throw conflict('The last active company cannot be archived.');
    if (c.body.name !== undefined) co.name = str(c.body.name, 'name', 80, true);
    if (c.body.is_active !== undefined) co.is_active = !!c.body.is_active;
    co.updated_at = stampNow();
    return companiesShape(c.user, c.sess);
  });

  /* --- users --- */
  function userOut(u) { return { id: u.id, email: u.email, full_name: u.full_name, role: u.role, is_active: u.is_active, companies: u.companies.slice(), created_at: u.created_at }; }
  route('GET', 'users', function (c) { needAdmin(c); return state.users.map(userOut); });
  route('POST', 'users', function (c) {
    needAdmin(c);
    checkKeys(c.body, ['email', 'full_name', 'role', 'companies', 'password', 'link_existing']);
    var b = c.body, email = str(b.email, 'email', 200, true).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw bad('Enter a valid email address.', field('email', 'Enter a valid email address.'));
    if (['admin', 'manager', 'user'].indexOf(b.role) < 0) throw bad('Choose a role.', field('role', 'Choose a role.'));
    if (!Array.isArray(b.companies) || !b.companies.length) throw bad('Choose at least one company.', field('companies', 'Choose at least one company.'));
    if (state.users.some(function (x) { return x.email === email; })) throw conflict('This person already has access.', 'exists');
    var inAuth = state.authOnly[email];
    var password = b.password;
    if (inAuth && !b.link_existing) throw conflict('This email already has a login (another app). Give it Box Estimator access with the existing password?', 'exists_in_auth');
    if (inAuth) password = inAuth;
    else if (typeof password !== 'string' || password.length < 8) throw bad('A new login needs a password of at least 8 characters.', field('password', 'At least 8 characters.'));
    var u = { id: uuid(), email: email, full_name: str(b.full_name, 'full_name', 80, false), role: b.role, is_active: true, companies: b.companies.map(Number), password: password, created_at: stampNow() };
    state.users.push(u);
    return { _status: 201, body: userOut(u) };
  });
  route('PATCH', 'users/{id}', function (c, p) {
    var me = needAdmin(c);
    checkKeys(c.body, ['full_name', 'role', 'is_active', 'companies']);
    var u = state.users.filter(function (x) { return x.id === p.id; })[0];
    if (!u) throw notFound('No such user.');
    var activeAdmins = state.users.filter(function (x) { return x.role === 'admin' && x.is_active; });
    var losesAdmin = u.role === 'admin' && u.is_active && ((c.body.role && c.body.role !== 'admin') || c.body.is_active === false);
    if (losesAdmin && u.id === me.id) throw bad('You cannot remove your own admin access.');
    if (losesAdmin && activeAdmins.length <= 1) throw conflict('This is the last active admin.');
    if (c.body.full_name !== undefined) u.full_name = str(c.body.full_name, 'full_name', 80, false);
    if (c.body.role !== undefined) { if (['admin', 'manager', 'user'].indexOf(c.body.role) < 0) throw bad('Choose a role.'); u.role = c.body.role; }
    if (c.body.is_active !== undefined) u.is_active = !!c.body.is_active;
    if (c.body.companies !== undefined) u.companies = c.body.companies.map(Number);
    return { ok: true };
  });
  route('POST', 'users/{id}/reset-password', function (c, p) {
    needAdmin(c);
    checkKeys(c.body, ['password']);
    var u = state.users.filter(function (x) { return x.id === p.id; })[0];
    if (!u) throw notFound('No such user.');
    if (typeof c.body.password !== 'string' || c.body.password.length < 8) throw bad('The password must be at least 8 characters.');
    u.password = c.body.password;
    return { ok: true };
  });

  /* --- settings --- */
  route('GET', 'settings', function (c) {
    var u = needUser(c), s = clone(state.settings[cid(c)]);
    if (canCost(u)) { s.default_markup_pct = state.costSettings[cid(c)].default_markup_pct; s.cost_updated_at = state.costSettings[cid(c)].cost_updated_at; }
    return s;
  });
  route('PATCH', 'settings', function (c) {
    needAdmin(c);
    var s = state.settings[cid(c)], b = c.body;
    checkKeys(b, ['expected_updated_at', 'cost_expected_updated_at', 'legal_name', 'tagline', 'address', 'phone', 'email', 'gstin', 'quote_prefix', 'invoice_prefix', 'po_prefix', 'invoice_due_days', 'gst_rate', 'gst_default_on', 'max_discount_pct_user', 'default_markup_pct']);
    lockCheck(s, b);
    ['legal_name', 'tagline', 'address', 'phone', 'email'].forEach(function (k) { if (b[k] !== undefined) s[k] = str(b[k], k, 300, false); });
    if (b.gstin !== undefined) { var g = str(b.gstin, 'gstin', 15, false); if (g && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)) throw bad('That GSTIN does not look right.', field('gstin', 'That GSTIN does not look right.')); s.gstin = g; }
    ['quote_prefix', 'invoice_prefix', 'po_prefix'].forEach(function (k) { if (b[k] !== undefined) { if (!/^[A-Z0-9]{1,6}$/.test(String(b[k]))) throw bad('Prefix: 1-6 letters or digits (A-Z, 0-9).', field(k, '1-6 of A-Z, 0-9.')); s[k] = b[k]; } });
    if (b.gst_rate !== undefined) { if (typeof b.gst_rate !== 'number' || b.gst_rate < 0 || b.gst_rate > 100) throw bad('GST rate must be 0-100.', field('gst_rate', '0-100.')); s.gst_rate = b.gst_rate; }
    if (b.default_markup_pct !== undefined) {
      var cs = state.costSettings[cid(c)]; lockCheck({ updated_at: cs.cost_updated_at }, { expected_updated_at: b.cost_expected_updated_at });
      cs.default_markup_pct = b.default_markup_pct; cs.cost_updated_at = stampNow();
    }
    s.updated_at = stampNow();
    return s;
  });

  /* --- simple master lists --- */
  ['units', 'product-categories', 'bom-groups'].forEach(function (name) {
    route('GET', name, function (c) { needUser(c); return clone(data(c)[name]); });
    route('POST', name, function (c) {
      needMgr(c); checkKeys(c.body, ['name', 'sort_order']);
      var nm = str(c.body.name, 'name', 60, true), list = data(c)[name];
      if (list.some(function (r) { return r.name.toLowerCase() === nm.toLowerCase(); })) throw conflict('"' + nm + '" exists already.', 'exists');
      var r = { id: nextId(c, name), name: nm, sort_order: Number(c.body.sort_order) || list.length + 1, updated_at: stampNow() };
      list.push(r); return { _status: 201, body: clone(r) };
    });
    route('PATCH', name + '/{id}', function (c, p) {
      needMgr(c); checkKeys(c.body, ['expected_updated_at', 'name', 'sort_order']);
      var r = data(c)[name].filter(function (x) { return String(x.id) === p.id; })[0]; if (!r) throw notFound();
      lockCheck(r, c.body);
      if (c.body.name !== undefined) {
        var nm = str(c.body.name, 'name', 60, true);
        if (data(c)[name].some(function (x) { return x !== r && x.name.toLowerCase() === nm.toLowerCase(); })) throw conflict('"' + nm + '" exists already.', 'exists');
        r.name = nm;
      }
      if (c.body.sort_order !== undefined) r.sort_order = Number(c.body.sort_order) || 0;
      r.updated_at = stampNow(); return clone(r);
    });
    route('DELETE', name + '/{id}', function (c, p) {
      needMgr(c);
      var list = data(c)[name], i = list.findIndex(function (x) { return String(x.id) === p.id; }); if (i < 0) throw notFound();
      var id = list[i].id;
      var used = (name === 'units' && data(c).products.some(function (x) { return x.unit_id === id; })) || (name === 'product-categories' && data(c).products.some(function (x) { return x.category_id === id; })) || (name === 'bom-groups' && data(c)['bom-templates'].some(function (x) { return x.group_id === id; }));
      if (used) throw conflict('This is used. Deactivate it instead of deleting it.', 'in_use');
      list.splice(i, 1); return { _status: 204 };
    });
  });
  /* --- brands / products --- */
  function masterCrud(name, allowed, build, usedBy) {
    route('GET', name, function (c) { needUser(c); return clone(data(c)[name]); });
    route('POST', name, function (c) {
      needMgr(c); checkKeys(c.body, allowed);
      var r = build(c, c.body); r.id = nextId(c, name); r.is_active = c.body.is_active !== false; r.updated_at = stampNow();
      data(c)[name].push(r); return { _status: 201, body: clone(r) };
    });
    route('PATCH', name + '/{id}', function (c, p) {
      needMgr(c); checkKeys(c.body, ['expected_updated_at'].concat(allowed));
      var r = data(c)[name].filter(function (x) { return String(x.id) === p.id; })[0]; if (!r) throw notFound();
      lockCheck(r, c.body);
      var patch = build(c, Object.assign({}, r, c.body));
      Object.keys(patch).forEach(function (k) { r[k] = patch[k]; });
      if (c.body.is_active !== undefined) r.is_active = !!c.body.is_active;
      r.updated_at = stampNow(); return clone(r);
    });
    route('DELETE', name + '/{id}', function (c, p) {
      needMgr(c);
      var list = data(c)[name], i = list.findIndex(function (x) { return String(x.id) === p.id; }); if (i < 0) throw notFound();
      if (usedBy(c, list[i].id)) throw conflict('This is used by prices or templates. Deactivate it instead of deleting it.', 'in_use');
      list.splice(i, 1); return { _status: 204 };
    });
  }
  masterCrud('brands', ['name', 'code', 'category', 'note', 'is_active', 'sort_order'], function (c, b) {
    var nm = str(b.name, 'name', 80, true);
    if (data(c).brands.some(function (x) { return x.id !== b.id && x.name.toLowerCase() === nm.toLowerCase(); })) throw conflict('A brand with this name exists.', 'exists');
    return { name: nm, code: str(b.code, 'code', 40, false) || nm.toLowerCase().replace(/[^a-z0-9]+/g, '-'), category: str(b.category, 'category', 40, false), note: str(b.note, 'note', 300, false), sort_order: Number(b.sort_order) || 0 };
  }, function (c, id) { return data(c).prices.some(function (p) { return p.brand_id === id; }); });
  masterCrud('products', ['name', 'code', 'category_id', 'unit_id', 'spec', 'size', 'is_active', 'sort_order'], function (c, b) {
    var nm = str(b.name, 'name', 100, true);
    return { name: nm, code: str(b.code, 'code', 40, false) || nm.toLowerCase().replace(/[^a-z0-9]+/g, '-'), category_id: b.category_id || null, unit_id: b.unit_id || null, spec: str(b.spec, 'spec', 200, false), size: str(b.size, 'size', 40, false), sort_order: Number(b.sort_order) || 0 };
  }, function (c, id) { return data(c).prices.some(function (p) { return p.product_id === id; }); });

  /* --- prices, templates, pricelists --- */
  route('GET', 'prices', function (c) { needMgr(c); return clone(data(c).prices); });
  route('GET', 'sell-prices', function (c) { needUser(c); return sellPrices(c); });
  route('GET', 'bom-templates', function (c) { var u = needUser(c); return data(c)['bom-templates'].map(function (t) { return strip(t, u); }); });
  route('GET', 'bom-templates/{id}', function (c, p) {
    var u = needUser(c), t = data(c)['bom-templates'].filter(function (x) { return String(x.id) === p.id; })[0]; if (!t) throw notFound(); return strip(t, u);
  });
  route('GET', 'pricelists', function (c) { needUser(c); return clone(data(c).pricelists); });

  /* --- customers --- */
  var CUST_TEXT = ['firm', 'customer_type', 'industry', 'phone', 'phone2', 'email', 'website', 'address', 'city', 'state', 'pin', 'country', 'gstin', 'gst_type', 'pan', 'pay_terms', 'source', 'salesperson', 'bank_account', 'ifsc', 'bank_name', 'notes'];
  var CUST_ALL = ['name', 'is_active', 'tags', 'credit_limit', 'rating', 'priority'].concat(CUST_TEXT);
  function custFields(c, b, existing) {
    var out = {};
    if (b.name !== undefined || !existing) out.name = str(b.name, 'name', 120, true);
    CUST_TEXT.forEach(function (k) { if (b[k] !== undefined) out[k] = str(b[k], k, k === 'notes' ? 2000 : 200, false); });
    var errs = {};
    if (out.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(out.email)) errs.email = 'That email does not look right.';
    if (out.gstin) { out.gstin = out.gstin.toUpperCase(); if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(out.gstin)) errs.gstin = 'That GSTIN does not look right.'; }
    if (out.pan) { out.pan = out.pan.toUpperCase(); if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(out.pan)) errs.pan = 'That PAN does not look right.'; }
    if (Object.keys(errs).length) throw bad('Please correct the highlighted fields.', errs);
    if (b.tags !== undefined) { if (!Array.isArray(b.tags) || b.tags.some(function (t) { return typeof t !== 'string'; })) throw bad('Tags must be a list of text.', field('tags', 'Must be a list.')); out.tags = b.tags.slice(0, 20); }
    ['credit_limit', 'rating', 'priority'].forEach(function (k) { if (b[k] !== undefined && b[k] !== null) { if (typeof b[k] !== 'number' || !isFinite(b[k]) || b[k] < 0) throw bad(k + ' must be a number.', field(k, 'Must be a number.')); out[k] = b[k]; } });
    if (out.gstin) {
      var dup = data(c).customers.some(function (x) { return x.gstin === out.gstin && (!existing || x.id !== existing.id); });
      if (dup) throw conflict('A customer with this GSTIN exists already.', 'exists');
    }
    return out;
  }
  route('GET', 'customers', function (c) {
    needUser(c);
    var rows = data(c).customers.slice();
    var q = String(c.q.q || '').toLowerCase();
    if (q) rows = rows.filter(function (r) { return (r.name + ' ' + (r.firm || '') + ' ' + (r.city || '') + ' ' + (r.gstin || '')).toLowerCase().indexOf(q) >= 0; });
    if (c.q.active === '1') rows = rows.filter(function (r) { return r.is_active; });
    var total = rows.length, lim = Math.min(200, Math.max(1, parseInt(c.q.limit, 10) || 50)), off = Math.max(0, parseInt(c.q.offset, 10) || 0);
    return { rows: clone(rows.slice(off, off + lim)), total: total };
  });
  route('GET', 'customers/{id}', function (c, p) {
    needUser(c); var r = data(c).customers.filter(function (x) { return String(x.id) === p.id; })[0]; if (!r) throw notFound('No such customer.'); return clone(r);
  });
  route('POST', 'customers', function (c) {
    var u = needUser(c);
    checkKeys(c.body, CUST_ALL);
    var f = custFields(c, c.body, null);
    var t = stampNow();
    var r = Object.assign({ id: nextId(c, 'customers'), customer_type: 'Business', country: 'India', is_active: true, tags: [] }, f, { created_at: t, created_by: u.id, updated_at: t, updated_by: u.id });
    data(c).customers.push(r);
    return { _status: 201, body: clone(r) };
  });
  route('PATCH', 'customers/{id}', function (c, p) {
    var u = needUser(c);
    checkKeys(c.body, ['expected_updated_at'].concat(CUST_ALL));
    var r = data(c).customers.filter(function (x) { return String(x.id) === p.id; })[0]; if (!r) throw notFound('No such customer.');
    if (u.role === 'user' && r.created_by !== u.id) throw forbidden('You can edit only customers you added.');
    if (u.role === 'user' && c.body.is_active !== undefined) throw forbidden('Only an admin or manager can archive a customer.');
    lockCheck(r, c.body);
    var f = custFields(c, c.body, r);
    Object.assign(r, f);
    if (c.body.is_active !== undefined) r.is_active = !!c.body.is_active;
    r.updated_at = stampNow(); r.updated_by = u.id;
    return clone(r);
  });

  /* --- quotes: list, preview, drafts (the rest comes with the quotes job) --- */
  route('GET', 'quotes', function (c) { needUser(c); return { rows: [], total: 0 }; });
  route('POST', 'quotes/preview', function (c) {
    var u = needUser(c);
    checkKeys(c.body, ['quote', 'quote_id', 'reprice']);
    var q = c.body.quote;
    if (!isObj(q)) throw bad('Send the quote.');
    if (u.role === 'user') ['default_markup_pct'].forEach(function (k) { if (q[k] !== undefined) throw forbidden('Markup is set by an admin or manager.'); });
    var sells = sellPrices(c), subtotal = 0, warnings = [];
    (q.boms || []).forEach(function (b, bi) {
      (b.items || []).forEach(function (it, ii) {
        var sp = sells.filter(function (s) { return s.brand_id === it.brand_id && s.product_id === it.product_id; })[0];
        if (u.role === 'user' && (it.markup_pct !== undefined || it.unit_cost_override !== undefined)) throw forbidden('Markup and cost are set by an admin or manager.');
        if (!sp) { warnings.push({ bom: bi + 1, line: ii + 1, code: 'no_price', text: 'No price for this brand and product.' }); return; }
        subtotal += round2(sp.sell_rate * (Number(it.qty) || 0)) * (Number(b.qty) || 1);
      });
    });
    subtotal = round2(subtotal);
    var gst = round2(subtotal * (q.gst_enabled === false ? 0 : state.settings[cid(c)].gst_rate) / 100), grand = round2(subtotal + gst), payable = Math.round(grand);
    return { header: { subtotal: subtotal, gst_amount: gst, grand_total: grand, round_off: round2(payable - grand), payable: payable, totals_version: 1 }, boms: [], warnings: warnings };
  });
  route('GET', 'drafts/{key}', function (c, p) {
    var u = needUser(c); var d = data(c).drafts[u.id + ':' + p.key]; if (!d) throw notFound(); return clone(d);
  });
  route('PUT', 'drafts/{key}', function (c, p) {
    var u = needUser(c);
    if (!/^(new|q\d+)$/.test(p.key)) throw bad('Bad draft key.');
    checkKeys(c.body, ['payload', 'expected_updated_at']);
    data(c).drafts[u.id + ':' + p.key] = { payload: c.body.payload, updated_at: stampNow() };
    return { ok: true };
  });
  route('DELETE', 'drafts/{key}', function (c, p) { var u = needUser(c); delete data(c).drafts[u.id + ':' + p.key]; return { _status: 204 }; });

  /* ---------------- dispatch ---------------- */
  function send(res, status, body, extraHeaders) {
    var text = body === undefined || body === null ? '' : JSON.stringify(body);
    var h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    if (extraHeaders) Object.keys(extraHeaders).forEach(function (k) { h[k] = extraHeaders[k]; });
    res.writeHead(status, h); res.end(status === 204 ? undefined : text);
  }
  function takeFail(method, p) {
    for (var i = 0; i < state.fails.length; i++) {
      var f = state.fails[i];
      if ((!f.method || f.method === method) && (!f.path || p.indexOf(f.path) === 0)) {
        f.times--; var out = f; if (f.times <= 0) state.fails.splice(i, 1); return out;
      }
    }
    return null;
  }
  function control(req, urlObj, p, body, res) {
    if (p === '_mock/reset' && req.method === 'POST') { state = createState(); return send(res, 200, { ok: true }); }
    if (p === '_mock/expire' && req.method === 'POST') { state.sessions = {}; return send(res, 200, { ok: true }); }
    if (p === '_mock/fail' && req.method === 'POST') { state.fails.push({ method: body.method ? String(body.method).toUpperCase() : '', path: body.path || '', status: body.status || 500, times: body.times || 1 }); return send(res, 200, { ok: true }); }
    if (p === '_mock/log') return send(res, 200, state.log);
    if (p === '_mock/state') return send(res, 200, { customers: Object.keys(state.data).reduce(function (o, k) { o[k] = state.data[k].customers.length; return o; }, {}), sessions: Object.keys(state.sessions).length });
    return send(res, 404, { error: 'No such mock control.' });
  }

  function handleApi(req, res, urlObj) {
    var p = urlObj.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
    var chunks = [], size = 0, aborted = false;
    req.on('data', function (d) { size += d.length; if (size > 1048576) { aborted = true; send(res, 413, { error: 'Request too large.' }); req.destroy(); } else chunks.push(d); });
    req.on('end', function () {
      if (aborted) return;
      var raw = Buffer.concat(chunks).toString('utf8'), body, parseErr = false;
      if (raw) { try { body = JSON.parse(raw); } catch (e) { parseErr = true; } }
      var method = req.method.toUpperCase();
      if (p.indexOf('_mock/') === 0) return control(req, urlObj, p, body || {}, res);
      var delay = parseInt(urlObj.query.delay || req.headers['x-mock-delay'] || '0', 10) || 0;
      var failH = String(req.headers['x-mock-fail'] || '');
      var ctl = takeFail(method, p);
      function finish(status) { state.log.push({ method: method, path: p, status: status, at: Date.now(), company: req.headers['x-estimator-company'] || null }); if (state.log.length > 500) state.log.shift(); }
      function respond() {
        var out = { status: 200, body: null, headers: null }, res2 = {};
        try {
          if (failH === 'network') { finish(0); req.socket.destroy(); return; }
          if (failH === 'timeout') { finish(0); return; }            /* never answers */
          var fs0 = ctl ? String(ctl.status) : failH;
          if (fs0 && /^\d{3}$/.test(fs0)) {
            var code = parseInt(fs0, 10); finish(code);
            return send(res, code, code === 422 ? { error: 'Please correct the highlighted fields.', fields: { name: 'Mock failure.' } } : { error: code >= 500 ? 'The server had a problem.' : 'Mock failure.' });
          }
          if (parseErr) throw bad('Send valid JSON.');
          if (method !== 'GET' && method !== 'HEAD') {
            if (raw && !/^application\/json/i.test(String(req.headers['content-type'] || ''))) throw bad('Send JSON.');
            var origin = req.headers.origin;
            if (origin && origin.replace(/^https?:\/\//, '') !== req.headers.host) throw forbidden('Request refused: other site.');
            if (p !== 'auth/login' && req.headers['x-requested-with'] !== 'XMLHttpRequest') throw forbidden('Request refused.');
          }
          var found = null, params = {};
          for (var i = 0; i < routes.length && !found; i++) {
            var r = routes[i]; if (r.method !== method) continue;
            var m = r.re.exec(p); if (!m) continue;
            r.keys.forEach(function (k, j) { params[k] = decodeURIComponent(m[j + 1]); });
            found = r;
          }
          if (!found) {
            var any = routes.some(function (r2) { return r2.re.test(p); });
            throw new HttpErr(any ? 405 : 404, any ? 'Method not allowed.' : 'No such route.');
          }
          var c = ctxFor(req, urlObj, body === undefined ? {} : body);
          if (p !== 'auth/login') {
            if (!c.user) throw new HttpErr(401, 'Please sign in.');
            if (csrfOn && method !== 'GET' && method !== 'HEAD' && req.headers['x-csrf-token'] !== c.sess.s.csrf) throw forbidden('Request refused (CSRF token).');
            if (!found.open) {
              var hc = req.headers['x-estimator-company'];
              if (hc !== undefined && String(c.sess.s.companyId) !== String(hc)) throw conflict('You switched company in another tab. Reload this page.', 'company_changed');
            }
          }
          var result = found.handler(c, params, res2);
          if (result && result._status) { out.status = result._status; out.body = result.body === undefined ? null : result.body; } else out.body = result;
          if (res2.cookie) out.headers = { 'Set-Cookie': res2.cookie };
          finish(out.status);
          return send(res, out.status, out.body, out.headers);
        } catch (e) {
          if (e instanceof HttpErr) { finish(e.status); return send(res, e.status, e.body, e.headers); }
          finish(500);
          console.error('mock-api error:', e && e.stack || e);
          return send(res, 500, { error: 'The server had a problem.' });
        }
      }
      if (delay > 0) setTimeout(respond, Math.min(delay, 60000)); else respond();
    });
  }

  function serveStatic(req, res, urlObj) {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    var rel = decodeURIComponent(urlObj.pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    var full = path.resolve(ROOT, '.' + rel);
    var relp = path.relative(ROOT, full).split(path.sep);
    if (full.indexOf(ROOT) !== 0 || relp.some(function (s) { return s.charAt(0) === '.'; }) || BLOCKED_TOP[relp[0]]) { res.writeHead(404); return res.end('Not found'); }
    fs.stat(full, function (err, st) {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      fs.createReadStream(full).pipe(res);
    });
  }

  var server = http.createServer(function (req, res) {
    var urlObj;
    try { var u = new URL(req.url, 'http://x'); urlObj = { pathname: u.pathname, query: Object.fromEntries(u.searchParams) }; }
    catch (e) { res.writeHead(400); return res.end('Bad request'); }
    if (urlObj.pathname === '/api' || urlObj.pathname.indexOf('/api/') === 0) return handleApi(req, res, urlObj);
    return serveStatic(req, res, urlObj);
  });
  return { server: server, state: function () { return state; } };
}

function start(port, opts) {
  return new Promise(function (resolve, reject) {
    var m = createServer(opts);
    m.server.on('error', reject);
    m.server.listen(port || 0, '127.0.0.1', function () {
      var actual = m.server.address().port;
      resolve({ port: actual, url: 'http://127.0.0.1:' + actual, server: m.server, state: m.state, close: function () { return new Promise(function (r) { m.server.closeAllConnections && m.server.closeAllConnections(); m.server.close(function () { r(); }); }); } });
    });
  });
}

module.exports = { start: start, createServer: createServer, PASSWORDS: PASSWORDS };

if (require.main === module) {
  var port = parseInt(process.argv[2], 10) || 8816;
  start(port).then(function (m) {
    console.log('Box Estimator mock API on ' + m.url + '   (app: ' + m.url + '/?api=1)');
    console.log('accounts (fake): admin@mock.test / mock-admin-pass-1 , manager@mock.test / mock-manager-pass-1 , user@mock.test / mock-user-pass-1');
  }, function (e) { console.error('Cannot start on port ' + port + ': ' + e.message); process.exit(1); });
}
