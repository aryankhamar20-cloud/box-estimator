'use strict';
/*
 * The run environment ("ctx") that every suite receives: the API servers, the service-key helper, the test companies and fake
 * logins, signed-in sessions, and the cross-cutting scans that look at EVERY response of the run.
 */
var crypto = require('crypto');
var out = require('./out');
var h = require('./http');
var gates = require('./gates');
var servers = require('./servers');
var Support = require('./support').Support;

var COST_KEYS = ['cost', 'costs', 'cost_total', 'unit_cost', 'unit_cost_override', 'rate_override', 'rate_source', 'markup_pct', 'markup_applied',
  'default_markup_pct', 'avg_markup_pct', 'cost_updated_at', 'cost_expected_updated_at', 'margin', 'margin_pct', 'prices', 'fixed_rate'];

/** Today's date in India (the database counts days in Asia/Kolkata). */
function istDate(offsetDays) { return new Date(Date.now() + 330 * 60000 + (offsetDays || 0) * 86400000).toISOString().slice(0, 10); }
/** Financial year of a date, as the database writes it: 2026-27 for 1 Apr 2026 .. 31 Mar 2027. */
function fyOf(date) {
  var y = Number(date.slice(0, 4)), m = Number(date.slice(5, 7));
  var start = m >= 4 ? y : y - 1;
  return start + '-' + String((start + 1) % 100).padStart(2, '0');
}

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function randomPassword() {
  var alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_';
  var b = crypto.randomBytes(24), s = '';
  for (var i = 0; i < 24; i++) s += alphabet[b[i] % alphabet.length];
  return 'A' + s.slice(1, 23) + '9';        // 24 characters, a capital and a digit for any password policy
}

function walk(v, fn, pathStr) {
  if (Array.isArray(v)) { v.forEach(function (x, i) { walk(x, fn, pathStr + '[' + i + ']'); }); return; }
  if (v && typeof v === 'object') { Object.keys(v).forEach(function (k) { fn('key', k, v[k], pathStr + '.' + k); walk(v[k], fn, pathStr + '.' + k); }); return; }
  fn('value', null, v, pathStr);
}

function GateError(list) { this.gates = list; this.message = list.map(function (g) { return g.gate + ': ' + g.message; }).join(' | '); }
GateError.prototype = Object.create(Error.prototype);

/**
 * @param {{secrets:object, fake:boolean, php:string, apiDir:string, configPath:string, run:string, workers:number, apiUrl:(string|null), log:function}} o
 */
function createEnv(o) {
  var ctx = {
    mode: o.fake ? 'fake' : 'real', fake: !!o.fake, sql: !o.fake,
    run: o.run, secrets: o.secrets, log: o.log,
    appDev: o.secrets.appEnv === 'development',
    support: new Support(o.secrets.url, o.secrets.serviceKey),
    bases: [], procs: [], tmp: null,
    companies: {}, actors: {}, safety: { companies: new Set() },
    costNumbers: new Set(), secretStrings: [o.secrets.serviceKey],
    data: {},                                   // filled by the seed step: ids of masters, customers, quotes ...
    scan: { responses: 0, userResponses: 0, headerViolations: [], secretViolations: [], costViolations: [], serverErrors: [], allowed5xx: 0 },
    logins: 0, _sessions: {}, _lastLogin: 0, apiDir: o.apiDir, today: istDate(0), istDate: istDate, fyOf: fyOf
  };

  /** When the keys came from the environment (no config file) the PHP servers get them in THEIR environment, never on a command line. */
  function apiEnv() {
    var sec = o.secrets;
    return sec.source === 'environment' ? { SUPABASE_URL: sec.url, SUPABASE_ANON_KEY: sec.anonKey, SUPABASE_SERVICE_KEY: sec.serviceKey, APP_ENV: sec.appEnv } : {};
  }

  ctx.start = async function () {
    ctx.tmp = servers.tmpDir();
    if (o.apiUrl) {
      ctx.bases.push(o.apiUrl.replace(/\/+$/, ''));
    } else {
      for (var i = 0; i < Math.max(1, o.workers); i++) {
        var p = await servers.startApi({ php: o.php, apiDir: o.apiDir, configPath: o.configPath, tmp: ctx.tmp, env: apiEnv() });
        ctx.procs.push(p); ctx.bases.push(p.base);
        o.log('  php API #' + (i + 1) + ': ' + p.base + ' (pid ' + p.pid + ')');
      }
    }
    ctx.base = ctx.bases[0];
  };
  /** An extra API server with extra environment variables (they override the config file, as in api/lib/Config.php). Stopped with ctx.stop(). */
  ctx.extraApi = async function (extraEnv) {
    if (o.apiUrl) throw new Error('an extra API server cannot be started when --api-url is used');
    var p = await servers.startApi({ php: o.php, apiDir: o.apiDir, configPath: o.configPath, tmp: ctx.tmp, env: Object.assign(apiEnv(), extraEnv) });
    ctx.procs.push(p);
    o.log('  extra php API: ' + p.base + ' (pid ' + p.pid + ', ' + Object.keys(extraEnv).join(',') + ')');
    return p.base;
  };
  ctx.stop = function () {
    ctx.procs.forEach(function (p) { p.stop(); });
    servers.rmTmp(ctx.tmp);
  };

  // ── scans over every response of the run ──
  function onResponse(client, method, path, res) {
    var s = ctx.scan;
    s.responses++;
    var where = client.label + ' ' + method + ' ' + path.split('?')[0];
    // 1. headers every answer must carry (api/index.php sets them before anything else runs)
    if (res.headers['x-content-type-options'] !== 'nosniff' || res.headers['referrer-policy'] !== 'no-referrer') s.headerViolations.push(where + ' (nosniff / referrer-policy missing)');
    var isJson = /json/i.test(res.headers['content-type'] || '');
    if (isJson && !/no-store/i.test(res.headers['cache-control'] || '')) s.headerViolations.push(where + ' (JSON answer without Cache-Control: no-store)');
    // 2. no key, token or password anywhere in a body or a header
    var blob = res.text + '\n' + JSON.stringify(res.headers);
    for (var i = 0; i < ctx.secretStrings.length; i++) {
      if (ctx.secretStrings[i] && blob.indexOf(ctx.secretStrings[i]) >= 0) s.secretViolations.push(where + ' contains a secret');
    }
    if (/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/.test(blob)) s.secretViolations.push(where + ' contains a JWT');
    var j = res.json;
    if (j && typeof j === 'object') {
      walk(j, function (kind, k) { if (kind === 'key' && (k === 'access_token' || k === 'refresh_token' || k === 'service_key' || k === 'password')) s.secretViolations.push(where + ' has key ' + k); }, '');
    }
    // 3. no cost for role user: keys and numbers
    if (client.role === 'user' && res.status < 400) {
      s.userResponses++;
      if (j && typeof j === 'object') {
        walk(j, function (kind, k, val, pth) {
          if (kind === 'key' && COST_KEYS.indexOf(k) >= 0) s.costViolations.push(where + ' has cost key "' + k + '" at ' + pth);
          if (kind === 'value' && typeof val === 'number' && ctx.costNumbers.has(val)) s.costViolations.push(where + ' has the cost figure ' + val + ' at ' + pth);
        }, '');
      } else if (res.text && ctx.costNumbers.size) {
        ctx.costNumbers.forEach(function (n) { if (new RegExp('(^|[^0-9.])' + String(n).replace('.', '\\.') + '([^0-9]|$)').test(res.text)) s.costViolations.push(where + ' (non-JSON) has the cost figure ' + n); });
      }
    }
    // 4. no server error anywhere unless the call said it expects one
    if (res.status >= 500 && res.status !== 501) s.serverErrors.push(where + ' -> ' + res.status);
  }
  ctx.onResponse = onResponse;

  // Supabase Auth allows about 30 password sign-ins per 5 minutes per IP: the harness keeps its own sliding window below that
  var stamps = [], BUDGET = Number(o.signinBudget || process.env.E2E_SIGNIN_BUDGET || 22), WINDOW = 300000;
  ctx.slot = async function () {
    if (ctx.fake) return;
    for (;;) {
      var now = Date.now();
      stamps = stamps.filter(function (t) { return now - t < WINDOW; });
      if (stamps.length < BUDGET) { stamps.push(now); return; }
      var wait = stamps[0] + WINDOW - now + 500;
      o.log('  pausing ' + Math.ceil(wait / 1000) + ' s: ' + stamps.length + ' sign-ins in the last 5 minutes (Supabase limits sign-ins per IP)');
      await sleep(wait);
    }
  };

  ctx.client = function (label, role, base) {
    return new h.Client(base || ctx.base, { label: label, role: role || null, safety: ctx.safety, onResponse: onResponse, slot: ctx.slot });
  };
  ctx.anon = function (base) { return ctx.client('anonymous', null, base); };

  // ── fake logins ──
  ctx.emailOf = function (name) { return ctx.run + '-' + name + '@e2e.invalid'; };
  ctx.addActor = function (name, role, home) {
    var pw = randomPassword();
    out.hide(pw); ctx.secretStrings.push(pw);
    ctx.actors[name] = { name: name, email: ctx.emailOf(name), password: pw, role: role, home: home, id: null };
    return ctx.actors[name];
  };

  /** A signed-in client for a fake login (cached per name + tag). An administrator is switched to its home test company at once. */
  ctx.session = async function (name, opt) {
    opt = opt || {};
    var key = name + '|' + (opt.tag || '') + '|' + (opt.base || ctx.base);
    if (!opt.fresh && ctx._sessions[key]) return ctx._sessions[key];
    var a = ctx.actors[name];
    if (!a) throw new Error('no such actor ' + name);
    var wait = ctx._lastLogin + 350 - Date.now();
    if (wait > 0) await sleep(wait);                  // GoTrue limits sign-ins per IP; stay far below it
    ctx._lastLogin = Date.now();
    var c = ctx.client(name + (opt.tag ? '#' + opt.tag : ''), a.role, opt.base);
    var res = await c.login(a.email, a.password);
    ctx.logins++;
    if (res.status !== 200) throw new Error('sign-in of ' + name + ' failed: ' + res.brief());
    // a login that an administrator created has a temporary password: the API refuses everything but the password routes until it is replaced
    if (c.profile && c.profile.must_change_password === true) {
      await ctx.slot(); await ctx.slot();                // the change signs in twice at Supabase (check the old password, open the new session)
      var np = randomPassword(); out.hide(np); ctx.secretStrings.push(np);
      var chg = await c.post('auth/change-password', { current_password: a.password, new_password: np });
      if (chg.status !== 200 || (chg.json && chg.json.must_change_password === true)) throw new Error('the first password change of ' + name + ' failed: ' + chg.brief());
      a.password = np;
      c.csrf = chg.json.csrf_token; out.hide(chg.json.csrf_token);
    }
    if (a.home && ctx.companies[a.home] && c.company !== ctx.companies[a.home].id) {
      var sw = await c.post('companies/switch', { company_id: ctx.companies[a.home].id });
      if (sw.status !== 200) throw new Error('could not open the test company ' + a.home + ' for ' + name + ': ' + sw.brief());
      c.company = sw.json.active;
    }
    if (!opt.fresh) ctx._sessions[key] = c;
    return c;
  };

  // ── provisioning ──
  ctx.provision = async function () {
    var run = ctx.run, sup = ctx.support;
    ctx.touched = true;                      // from here on the clean-up must run, whatever happens
    o.log('  creating two test companies and the fake logins (names start with ' + run + ')');
    for (var k of ['A', 'B']) {
      var made = await sup.makeCompany(run + '-' + k);
      if (made.is_test !== true) throw new GateError([{ gate: 'test-flag', message: 'the database did not flag the company it just created as is_test.' }]); // @gate:test-flag
      ctx.companies[k] = { id: made.id, name: made.name };
      ctx.safety.companies.add(Number(made.id));
    }
    var inv = await sup.inventory(run);
    var bad = gates.companiesFlagged(inv.companies, run);
    if (bad.length) throw new GateError(bad);
    if (inv.companies.length !== 2) throw new GateError([{ gate: 'test-flag', message: 'expected exactly 2 companies with the prefix ' + run + ', found ' + inv.companies.length }]);

    ctx.addActor('admin1', 'admin', 'A');
    ctx.addActor('manager1', 'manager', 'A');
    ctx.addActor('user1', 'user', 'A');
    ctx.addActor('admin2', 'admin', 'B');
    ctx.addActor('outsider', null, null);

    var a1 = ctx.actors.admin1;
    var au = await sup.authCreate(a1.email, a1.password);
    a1.id = au.id;
    await sup.makeAdmin(au.id, a1.email, ctx.companies.A.id);
    var admin = await ctx.session('admin1');
    // admin2 is made like admin1 (Auth admin API + the support function): an administrator created through POST users would carry a temporary
    // password, and its forced first password change would be audited under the first (possibly real) company, because an administrator's
    // session starts there
    var a2 = ctx.actors.admin2;
    a2.id = (await sup.authCreate(a2.email, a2.password)).id;
    await sup.makeAdmin(a2.id, a2.email, ctx.companies.B.id);
    var specs = [['manager1', 'manager', [ctx.companies.A.id]], ['user1', 'user', [ctx.companies.A.id]]];
    for (var sp of specs) {
      var actor = ctx.actors[sp[0]];
      var r = await admin.post('users', { email: actor.email, full_name: run + ' ' + sp[0], role: sp[1], password: actor.password, companies: sp[2] });
      if (r.status !== 201) throw new Error('creating the login ' + sp[0] + ' through POST users failed: ' + r.brief());
      actor.id = r.json.id;
    }
    var o2 = ctx.actors.outsider;
    o2.id = (await sup.authCreate(o2.email, o2.password)).id;           // a valid login that has NO Box Estimator access (no profile)
  };

  /** Checks the sandbox invariants through the database itself: flags, prefix, and the tripwire for writes outside the test companies. */
  ctx.verifySandbox = async function () {
    var inv = await ctx.support.inventory(ctx.run);
    var bad = gates.companiesFlagged(inv.companies, ctx.run);
    return { inv: inv, bad: bad, foreign: inv.foreign_audit_rows || 0 };
  };

  return ctx;
}

/** Removes everything with the prefix: storage files, database rows (e2e_cleanup), Auth logins. Returns what is left. */
async function cleanupPrefix(support, prefix, log) {
  var inv = await support.inventory(prefix);
  var flagged = inv.companies.filter(function (c) { return c.is_test === true && String(c.name).indexOf(prefix) === 0; });
  var lookalikes = inv.companies.filter(function (c) { return c.is_test !== true; });
  var files = 0;
  for (var i = 0; i < flagged.length; i++) {
    var paths = await support.storageFiles(Number(flagged[i].id));
    files += await support.storageDelete(Number(flagged[i].id), paths);
  }
  var res = await support.cleanup(prefix);
  var logins = inv.auth_users.slice();
  inv.profiles.forEach(function (p) { if (!logins.some(function (l) { return l.id === p.user_id; })) logins.push({ id: p.user_id, email: p.email }); });
  var deleted = 0;
  for (var j = 0; j < logins.length; j++) { await support.authDelete(logins[j].id, logins[j].email); deleted++; }
  var after = await support.inventory(prefix);
  var left = after.companies.filter(function (c) { return c.is_test === true; }).length + after.profiles.length + after.auth_users.length;
  if (log && lookalikes.length) log('  WARNING: ' + lookalikes.length + ' company(ies) carry the prefix but are NOT flagged is_test; they were not touched: ' + lookalikes.map(function (c) { return c.name; }).join(', '));
  if (log) log('  cleanup: ' + res.companies_removed + ' companies, ' + res.profiles_removed + ' profiles, ' + deleted + ' Auth logins, ' + files + ' stored files removed');
  return { removed: res, files: files, logins: deleted, leftovers: left, lookalikes: lookalikes, foreign: Math.max(after.foreign_audit_rows || 0, res.foreign_audit_rows || 0), sessionEvents: Math.max(inv.foreign_session_events || 0, after.foreign_session_events || 0), after: after };
}

module.exports = { istDate: istDate, fyOf: fyOf, createEnv: createEnv, cleanupPrefix: cleanupPrefix, GateError: GateError, COST_KEYS: COST_KEYS, sleep: sleep, randomPassword: randomPassword };
