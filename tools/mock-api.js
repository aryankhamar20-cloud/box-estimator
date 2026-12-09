#!/usr/bin/env node
/*
 * Box Estimator - in-memory MOCK of the Phase 3 API (docs/phase3/API_CONTRACT.md).        DEV TOOL, never shipped.
 *
 *   node tools/mock-api.js [port] [host]  default 8816 on 127.0.0.1 (another loopback address such as 127.0.0.2 gives the browser its own cookie jar)
 *   then open  http://127.0.0.1:8816/?api=1   (the app and the API share ONE origin, so the session cookie works)
 *
 * No dependencies, no database, no files written: everything lives in memory and is re-seeded by POST /api/_mock/reset.
 * THIS FILE IS THE CORE ONLY: http server, static files, sessions, CSRF, company header, failure injection, the plugin loader.
 * Every entity lives in its own plugin file  tools/mock/<name>.js  (loaded in alphabetical order):
 *     auth bootstrap bom-templates companies customers dashboard export kits masters prices-pricelists purchase-orders quotes settings users
 * so parallel jobs only touch their own file. Plugin contract:
 *     exports.register = function register(api) { ... }
 *   api.route(method, pattern, handler)   handler(c, params, res) -> body | { _status: 201, body }   pattern like 'quotes/{id}/status'
 *   api.openRoute(...)                    same, but exempt from the X-Estimator-Company stale-tab check (auth, bootstrap, companies)
 *   api.state                             the ONE in-memory db object (reset in place). Core keys: users companies sessions audit clock data nextId
 *   api.seed(fn(state))                   runs once at start and at every reset, in plugin order (global data: users, companies)
 *   api.seedCompany(fn(bucket, company, state, isNew))   runs for every company (isNew = created later through the API: seed NO demo data)
 *   api.data(c) / api.bucket(id)          the company bucket: bucket[<entity>] = array/object owned by the plugin (api.list(c,'x') makes an array)
 *   api.nextId(c, entity)                 numeric ids per company and entity (starts above the highest seeded id)
 *   api.provide(name, fn) / api.get(name) share a function between plugins (e.g. sellPrices) without load-order problems
 *   api.needUser/needMgr/needAdmin(c)  api.canCost(user)  api.cid(c)  api.PERMS   role checks (401 / 403 with the contract's sentences)
 *   api.checkLock(rec, body)              409 {code:'stale'} unless body.expected_updated_at === rec.updated_at (verbatim)
 *   api.checkKeys(body, allowed) api.str(v,name,max,required) api.field(name,msg) api.bad(msg,fields) api.forbidden api.notFound api.conflict(msg,code)
 *   api.stampNow() api.uuid() api.today() api.round2() api.clone() api.isObj()      ids / times / dates (api.today() follows POST /api/_mock/clock)
 *   api.audit(c, action, entity, entityId, detail)                      one row in the activity log (GET activity reads it)
 *   multipart/form-data (documents, logo): c.body = the text fields, c.file = { field, filename, type, data: Buffer } | null, c.multipart = true; body cap 8 MB (JSON stays 1 MB)
 *   a handler may answer bytes:  return { _raw: { status: 200, headers: {'Content-Type': ...}, body: Buffer } }
 *   api.lib = { SalesUtils, Totals }      js/sales-utils.js and js/totals.js: the mock reuses the app's own rules, nothing is re-implemented
 *
 * TEST ACCOUNTS (fake values for this mock only; they mean nothing anywhere else):
 *   admin@mock.test     password  mock-admin-pass-1      role admin    companies 1 + 2
 *   manager@mock.test   password  mock-manager-pass-1    role manager  companies 1 + 2
 *   user@mock.test      password  mock-user-pass-1       role user     company 1
 *   (inactive@mock.test / mock-inactive-pass-1 is deactivated: login answers the same vague 401)
 *
 * MAKING IT MISBEHAVE (for UI tests)
 *   ?delay=800  or header x-mock-delay: 800     answer after 800 ms
 *   header x-mock-fail: 500 | 503 | 422 | 401 | network | timeout      fail this request
 *   POST /api/_mock/fail   {"path":"customers","status":503,"times":2,"method":"GET"}    fail the next N matching requests
 *   POST /api/_mock/expire                        end every session (next call answers 401)
 *   POST /api/_mock/clock  {"today":"2027-04-01"} pretend it is that day (financial-year rollover, "date in the future" checks); {} resets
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
var PLUGIN_DIR = path.join(__dirname, 'mock');
var SalesUtils = require(path.join(ROOT, 'js', 'sales-utils.js'));
var Totals = require(path.join(ROOT, 'js', 'totals.js'));
var Multipart = require('./mock-multipart.js');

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
var T0 = '2026-10-01T09:00:00.000001+00:00';

function uuid() { return crypto.randomUUID(); }
function HttpErr(status, message, extra) { this.status = status; this.body = Object.assign({ error: message }, extra || {}); this.headers = (extra && extra._headers) || null; delete this.body._headers; }
function bad(msg, fields) { return new HttpErr(400, msg, fields ? { fields: fields } : null); }
function forbidden(msg) { return new HttpErr(403, msg || 'Your role cannot do this.'); }
function notFound(msg) { return new HttpErr(404, msg || 'Not found.'); }
function conflict(msg, code) { return new HttpErr(409, msg, code ? { code: code } : null); }
function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
function clone(x) { return JSON.parse(JSON.stringify(x)); }
function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
function field(name, msg) { var o = {}; o[name] = msg; return o; }

/* multipart/form-data -> { fields: {name: text}, file: {field, filename, type, data: Buffer} | null }  (null = malformed). One file at most. */
function parseMultipart(buf, ctype) {
  var m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(ctype); if (!m) return null;
  var CRLF = Buffer.from('\r\n'), delim = Buffer.from('--' + (m[1] || m[2]).trim()), out = { fields: {}, file: null }, pos = buf.indexOf(delim);
  if (pos !== 0) return null;
  for (;;) {
    pos += delim.length;
    if (buf.slice(pos, pos + 2).toString() === '--') return out;
    if (buf.slice(pos, pos + 2).toString() !== '\r\n') return null;
    pos += 2;
    var hEnd = buf.indexOf('\r\n\r\n', pos); if (hEnd < 0) return null;
    var head = buf.slice(pos, hEnd).toString('utf8'), next = buf.indexOf(Buffer.concat([CRLF, delim]), hEnd + 4);
    if (next < 0) return null;
    var data = buf.slice(hEnd + 4, next);
    var nm = /name="([^"]*)"/i.exec(head), fn = /filename="([^"]*)"/i.exec(head), ty = /content-type:\s*([^\r\n;]+)/i.exec(head);
    if (!nm) return null;
    if (fn) { if (out.file) return null; out.file = { field: nm[1], filename: fn[1], type: ty ? ty[1].trim().toLowerCase() : '', data: data }; }
    else out.fields[nm[1]] = data.toString('utf8');
    pos = next + 2;
  }
}

/* c.multi = { fields, files: { <field>: { filename, type, size, data } } } (the shape the settings/logo plugin reads); c.file is the single uploaded file (customers) */
function multiOf(mp) {
  if (!mp) return null;
  var files = {};
  if (mp.file) files[mp.file.field] = Object.assign({ size: mp.file.data.length }, mp.file);
  return { fields: mp.fields, files: files };
}

function createServer(opts) {
  opts = opts || {};
  var csrfOn = opts.csrf !== false;
  var state = {};
  var routes = [], seeds = [], companySeeds = [], provided = {};

  /* ---------------- helpers given to the plugins ---------------- */
  function stampNow() {                                 /* microseconds + offset, strictly increasing: compared verbatim like the real thing */
    state.usn++;
    var d = new Date().toISOString().replace('Z', '');   /* 2026-10-14T10:20:30.123 */
    var us = String(100 + (state.usn % 900));
    return d + us + '+00:00';
  }
  function today() { return state.clock || SalesUtils.todayLocal(); }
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
  /* what the signed-in person may do, as the real API's Guard::permissions(): an ARCHIVED active company (read-only) drops five of them */
  var ARCHIVED_DROPS = ['quote', 'edit_masters', 'delete_masters', 'edit_profile', 'sales_admin'];
  function permsFor(u, sess) {
    var list = PERMS[u.role].slice(), co = sess && sess.s ? state.companies.filter(function (x) { return x.id === sess.s.companyId; })[0] : null;
    if (co && !co.is_active) list = list.filter(function (p) { return ARCHIVED_DROPS.indexOf(p) < 0; });
    return list;
  }
  /* like Session::setCompanies(): a session whose company is no longer one the person opens (membership taken away, company list changed) moves to the first
     active company of the fresh list (else the first one, else none). Called wherever the company list is answered, so a reload recovers instead of failing. */
  function repickCompany(u, sess) {
    if (!sess || !sess.s) return;
    var mine = state.companies.filter(function (c) { return u.role === 'admin' ? true : u.companies.indexOf(c.id) >= 0; });
    if (mine.some(function (c) { return c.id === sess.s.companyId; })) return;
    var next = mine.filter(function (c) { return c.is_active; })[0] || mine[0];
    sess.s.companyId = next ? next.id : null;
  }
  function profileOf(u, sess) {
    repickCompany(u, sess);
    return { id: u.id, email: u.email, full_name: u.full_name, name: u.full_name || u.email, role: u.role, can_see_cost: canCost(u), permissions: permsFor(u, sess), active_company_id: sess ? sess.s.companyId : null, csrf_token: sess ? sess.s.csrf : undefined };
  }
  function companiesShape(u, sess) {                    /* {active, companies:[{id,name,is_active,archived,role}], can_manage}: one role per person, shown on every company */
    repickCompany(u, sess);
    var list = state.companies.filter(function (c) { return u.role === 'admin' ? true : u.companies.indexOf(c.id) >= 0; })
      .map(function (c) { return { id: c.id, name: c.name, is_active: c.is_active, archived: !c.is_active, role: u.role }; });
    return { active: sess.s.companyId, companies: list, can_manage: u.role === 'admin' };
  }
  function allowedCompany(u, id) {                      /* membership only: an archived company may be opened (read-only) */
    var c = state.companies.filter(function (x) { return x.id === id; })[0];
    return !!c && (u.role === 'admin' || u.companies.indexOf(id) >= 0);
  }
  function needUser(c) { if (!c.user) throw new HttpErr(401, 'Please sign in.'); return c.user; }
  function needMgr(c) { var u = needUser(c); if (u.role === 'user') throw forbidden('You do not have permission to change this.'); return u; }
  function needAdmin(c) { var u = needUser(c); if (u.role !== 'admin') throw forbidden('Only an administrator can do that.'); return u; }
  function cid(c) { return c.sess.s.companyId; }
  function bucket(id) { return state.data[id]; }
  function data(c) { return state.data[cid(c)]; }
  function list(c, name) { var b = data(c); if (!Array.isArray(b[name])) b[name] = []; return b[name]; }
  function nextId(c, entity) {
    var id = cid(c), ids = state.nextId[id] || (state.nextId[id] = {});
    if (ids[entity] === undefined) {
      var rows = state.data[id][entity], max = 0;
      if (Array.isArray(rows)) rows.forEach(function (r) { if (r && +r.id > max) max = +r.id; });
      ids[entity] = max + 1;
    }
    return ids[entity]++;
  }
  function checkKeys(body, allowed) {
    if (!isObj(body)) throw bad('Send a JSON object.');
    Object.keys(body).forEach(function (k) { if (allowed.indexOf(k) < 0) throw bad('Not allowed here: ' + k); });
  }
  function checkLock(rec, body) {
    if (typeof body.expected_updated_at !== 'string' || !body.expected_updated_at) throw bad('expected_updated_at is required.');
    if (rec.updated_at !== body.expected_updated_at) throw conflict('Someone else changed this. Reload it.', 'stale');
  }
  function str(v, name, max, req) {
    var label = String(name).charAt(0).toUpperCase() + String(name).slice(1);   // sentence case in messages; the field key stays as is
    if (v === undefined || v === null) { if (req) throw bad(label + ' is required.', field(name, 'Required.')); return ''; }
    if (typeof v !== 'string') throw bad(label + ' must be text.', field(name, 'Must be text.'));
    v = v.trim();
    if (req && !v) throw bad(label + ' is required.', field(name, 'Required.'));
    if (v.length > (max || 200)) throw bad(label + ' is too long.', field(name, 'At most ' + (max || 200) + ' characters.'));
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)) throw bad(label + ' has characters that are not allowed.', field(name, 'Not allowed.'));
    return v;
  }
  function strip(rec, u) {
    var r = clone(rec);
    if (u.role === 'user') { delete r.unit_cost; delete r.rate_override; if (Array.isArray(r.items)) r.items.forEach(function (i) { delete i.rate_override; delete i.fixed_rate; delete i.markup_pct; }); }
    return r;
  }
  function audit(c, action, entity, entityId, detail) {
    var u = c.user || {};
    state.audit.push({ id: state.audit.length + 1, company_id: c.sess ? cid(c) : null, at: stampNow(), actor: u.full_name || '', username: u.email || '', source: 'api', action: action, entity: entity, entity_id: entityId === undefined ? null : entityId, detail: detail === undefined ? null : detail });
  }
  function route(method, pattern, handler) {
    var keys = [];
    var re = new RegExp('^' + pattern.replace(/\{(\w+)\}/g, function (_, k) { keys.push(k); return '([^/]+)'; }) + '$');
    var r = { method: method, re: re, keys: keys, handler: handler, open: false, pattern: pattern };
    routes.push(r);
    return r;
  }
  function openRoute(method, pattern, handler) { route(method, pattern, handler).open = true; }   /* no company header check */

  /* a company bucket: every plugin seeds its own part */
  function addCompany(id, isNew) {
    var company = state.companies.filter(function (x) { return x.id === id; })[0];
    state.data[id] = {}; state.nextId[id] = {};
    companySeeds.forEach(function (fn) { fn(state.data[id], company, state, !!isNew); });
  }
  var api = {
    route: route, openRoute: openRoute, state: state, seed: function (fn) { seeds.push(fn); }, seedCompany: function (fn) { companySeeds.push(fn); },
    provide: function (name, fn) { provided[name] = fn; }, get: function (name) { if (!provided[name]) throw new Error('mock plugin service not provided: ' + name); return provided[name]; },
    data: data, bucket: bucket, list: list, cid: cid, nextId: nextId, addCompany: addCompany,
    needUser: needUser, needMgr: needMgr, needAdmin: needAdmin, canCost: canCost, PERMS: PERMS, PASSWORDS: PASSWORDS, T0: T0,
    checkLock: checkLock, checkKeys: checkKeys, str: str, field: field, strip: strip,
    bad: bad, forbidden: forbidden, notFound: notFound, conflict: conflict, HttpErr: HttpErr,
    stampNow: stampNow, uuid: uuid, today: today, round2: round2, clone: clone, isObj: isObj, audit: audit,
    profileOf: profileOf, companiesShape: companiesShape, allowedCompany: allowedCompany, userOf: userOf, permsFor: permsFor,
    lib: { SalesUtils: SalesUtils, Totals: Totals }
  };

  /* ---------------- plugins ---------------- */
  fs.readdirSync(PLUGIN_DIR).filter(function (f) { return /\.js$/.test(f); }).sort().forEach(function (f) {
    var m = require(path.join(PLUGIN_DIR, f));
    if (typeof m.register !== 'function') throw new Error('tools/mock/' + f + ' must export register(api)');
    m.register(api);
  });

  function seedAll() {
    Object.keys(state).forEach(function (k) { delete state[k]; });
    Object.assign(state, { usn: 0, sessions: {}, fails: [], log: [], throttle: {}, ipThrottle: {}, nextId: {}, data: {}, audit: [], clock: null, users: [], companies: [], authOnly: {} });
    seeds.forEach(function (fn) { fn(state); });
    state.companies.forEach(function (co) { addCompany(co.id, false); });
  }
  seedAll();

  /* ---------------- dispatch ---------------- */
  function send(res, status, body, extraHeaders) {
    if (body && body._raw) {                              /* a binary answer (logo, document): { _raw: Buffer, type, headers } */
      var rh = Object.assign({ 'Content-Type': body.type || 'application/octet-stream', 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': 'sandbox' }, body.headers || {}, extraHeaders || {});
      res.writeHead(status, rh); res.end(body._raw); return;
    }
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
    if (p === '_mock/reset' && req.method === 'POST') { seedAll(); return send(res, 200, { ok: true }); }
    if (p === '_mock/expire' && req.method === 'POST') { state.sessions = {}; return send(res, 200, { ok: true }); }
    if (p === '_mock/clock' && req.method === 'POST') { state.clock = /^\d{4}-\d{2}-\d{2}$/.test(String(body.today || '')) ? body.today : null; return send(res, 200, { ok: true, today: today() }); }
    if (p === '_mock/fail' && req.method === 'POST') { state.fails.push({ method: body.method ? String(body.method).toUpperCase() : '', path: body.path || '', status: body.status || 500, times: body.times || 1 }); return send(res, 200, { ok: true }); }
    if (p === '_mock/log') return send(res, 200, state.log);
    if (p === '_mock/state') return send(res, 200, { customers: Object.keys(state.data).reduce(function (o, k) { o[k] = (state.data[k].customers || []).length; return o; }, {}), sessions: Object.keys(state.sessions).length });
    return send(res, 404, { error: 'No such mock control.' });
  }

  function handleApi(req, res, urlObj) {
    var p = urlObj.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
    var chunks = [], size = 0, aborted = false;
    var multi = /^multipart\/form-data/i.test(String(req.headers['content-type'] || '')), cap = multi ? 8 * 1048576 : 1048576;
    req.on('data', function (d) { size += d.length; if (size > cap) { aborted = true; send(res, 413, { error: 'Request too large.' }); req.destroy(); } else chunks.push(d); });
    req.on('end', function () {
      if (aborted) return;
      var buf = Buffer.concat(chunks), raw = multi ? '' : buf.toString('utf8'), body, parseErr = false, mp = null;
      if (multi) { mp = parseMultipart(buf, String(req.headers['content-type'])); if (!mp) parseErr = true; else body = mp.fields; }
      else if (raw) { try { body = JSON.parse(raw); } catch (e) { parseErr = true; } }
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
          if (method !== 'GET' && method !== 'HEAD') {
            if (raw && !/^application\/json/i.test(String(req.headers['content-type'] || ''))) throw new HttpErr(415, 'Send JSON.');
            var origin = req.headers.origin;
            if (origin && origin.replace(/^https?:\/\//, '') !== req.headers.host) throw forbidden('Request refused: other site.');
            if (req.headers['x-requested-with'] !== 'XMLHttpRequest') throw forbidden('Request refused.');           /* sign-in included */
          }
          if (parseErr) throw bad(multi ? 'Send a valid form upload.' : 'Send valid JSON.');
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
          var c = { req: req, q: urlObj.query, body: body === undefined ? {} : body, file: mp ? mp.file : null, multipart: !!mp, multi: multiOf(mp), sess: sessionOf(req), user: null };
          c.user = c.sess ? userOf(c.sess) : null;
          if (p !== 'auth/login' && p !== 'auth/forgot' && p !== 'auth/reset') {
            if (!c.user) throw new HttpErr(401, 'Please sign in.');
            if (csrfOn && method !== 'GET' && method !== 'HEAD' && req.headers['x-csrf-token'] !== c.sess.s.csrf) throw forbidden('Request refused (CSRF token).');
            if (!found.open) {
              var mine = state.companies.filter(function (x) { return x.id === c.sess.s.companyId; })[0];
              if (!mine || !allowedCompany(c.user, mine.id)) throw forbidden('You have not been given access to any company yet. Ask an administrator.');
              var hc = req.headers['x-estimator-company'];
              if (hc !== undefined && String(c.sess.s.companyId) !== String(hc)) throw conflict('You switched company in another tab or window. Reload this page.', 'company_changed');
              if (method !== 'GET' && method !== 'HEAD' && !mine.is_active) throw forbidden('This company is archived. It can be viewed but not changed.');
            }
          }
          var result = found.handler(c, params, res2);
          if (result && result._raw && !Buffer.isBuffer(result._raw)) {
            finish(result._raw.status || 200);
            var rh = Object.assign({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }, result._raw.headers || {});
            res.writeHead(result._raw.status || 200, rh); return res.end(result._raw.body);
          }
          if (result && result._status) { out.status = result._status; out.body = result.body === undefined ? null : result.body; } else out.body = result;
          if (res2.cookie) out.headers = { 'Set-Cookie': res2.cookie };
          finish(out.status);
          return send(res, out.status, out.body, out.headers);
        } catch (e) {
          if (e instanceof HttpErr) {
            finish(e.status);
            /* preview switch (dev only): MOCK_HUB=both makes every 401 name the Hub mode, like the real server, so the Hub-only sign-in screen shows */
            var hubBody = (e.status === 401 && process.env.MOCK_HUB && e.body && typeof e.body === 'object') ? Object.assign({}, e.body, { hub: { mode: process.env.MOCK_HUB, legacy_form: true } }) : e.body;
            return send(res, e.status, hubBody, e.headers);
          }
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
  server.keepAliveTimeout = 120000;                     /* a pooled client socket is never closed under a test's feet (fetch: 'fetch failed') */
  return { server: server, state: function () { return state; }, routes: function () { return routes.map(function (r) { return r.method + ' ' + r.pattern; }); } };
}

function start(port, opts) {
  return new Promise(function (resolve, reject) {
    var m = createServer(opts);
    m.server.on('error', reject);
    m.server.listen(port || 0, (opts && opts.host) || '127.0.0.1', function () {
      var actual = m.server.address().port;
      resolve({ port: actual, url: 'http://' + ((opts && opts.host) || '127.0.0.1') + ':' + actual, server: m.server, state: m.state, routes: m.routes, close: function () { return new Promise(function (r) { m.server.closeAllConnections && m.server.closeAllConnections(); m.server.close(function () { r(); }); }); } });
    });
  });
}

module.exports = { start: start, createServer: createServer, PASSWORDS: PASSWORDS };

if (require.main === module) {
  var port = parseInt(process.argv[2], 10) || 8816;
  start(port, { host: process.argv[3] || undefined }).then(function (m) {
    console.log('Box Estimator mock API on ' + m.url + '   (app: ' + m.url + '/?api=1)   ' + m.routes().length + ' routes');
    console.log('accounts (fake): admin@mock.test / mock-admin-pass-1 , manager@mock.test / mock-manager-pass-1 , user@mock.test / mock-user-pass-1');
  }, function (e) { console.error('Cannot start on port ' + port + ': ' + e.message); process.exit(1); });
}
