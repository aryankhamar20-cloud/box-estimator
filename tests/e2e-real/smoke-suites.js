#!/usr/bin/env node
'use strict';
/*
 * Smoke test of the SUITE CODE itself, without any server: every suite is run against a "chaos" client that answers every call with a
 * value that behaves like anything (a callable, indexable, iterable, comparable proxy). The assertions will of course fail; what this
 * proves is that no suite has a typo: an undefined variable, a missing helper, a wrong module path, a syntax slip in a branch that only
 * runs against the real database (05-money in particular is skipped by --fake and cannot be exercised any other way here).
 *
 *   node tests/e2e-real/smoke-suites.js
 * Exit 0 = no ReferenceError / SyntaxError / "is not a function" in the suite code.
 */
var fs = require('fs'), path = require('path');
var tkit = require('../../tools/e2e-real/lib/t');
var env = require('../../tools/e2e-real/lib/env');

var calls = 0;
function any() {
  var target = function () {};
  return new Proxy(target, {
    get: function (t, p) {
      if (p === 'then') return undefined;
      if (p === 'toJSON') return function () { return {}; };
      if (p === Symbol.toPrimitive) return function () { return 0; };
      if (p === Symbol.iterator) return function* () { /* empty */ };
      if (p === 'toString' || p === 'valueOf') return function () { return '0'; };
      if (p === 'length') return 0;
      return any();
    },
    apply: function () { return any(); },
    has: function () { return true; }
  });
}

function res(method) {
  var r = { status: method === 'POST' ? 201 : 200, headers: {}, text: '', cookies: [], json: any(), buf: Buffer.alloc(0),
    error: function () { return ''; }, code: function () { return ''; }, brief: function () { return 'HTTP stub'; }, sha256: function () { return ''; } };
  return r;
}

function stubClient(label, role) {
  var c = { label: label, role: role, company: 1, csrf: 'x', cookie: 'estimator_session=x', profile: { active_company_id: 1 } };
  c.request = function (method) { if (++calls > 200000) throw new Error('smoke: runaway loop in a suite'); return Promise.resolve(res(method)); };
  ['get', 'post', 'put', 'patch', 'del', 'delete', 'upload', 'login'].forEach(function (m) {
    var http = { get: 'GET', post: 'POST', put: 'PUT', patch: 'PATCH', del: 'DELETE', delete: 'DELETE', upload: 'POST', login: 'POST' }[m];
    c[m] = function () { return c.request(http); };
  });
  return c;
}

async function main() {
  var ctx = {
    mode: 'fake', fake: true, sql: true, run: 'e2e-abcdef', apiDir: path.join(__dirname, '..', '..', 'api'), today: env.istDate(0), istDate: env.istDate, fyOf: env.fyOf,
    appDev: true, costNumbers: new Set(), secretStrings: [], data: {}, bases: ['http://127.0.0.1:1', 'http://127.0.0.1:2', 'http://127.0.0.1:3'], base: 'http://127.0.0.1:1',
    companies: { A: { id: 1, name: 'e2e-abcdef-A' }, B: { id: 2, name: 'e2e-abcdef-B' } },
    actors: {}, logins: 0
  };
  ['admin1', 'manager1', 'user1', 'admin2', 'outsider', 'gone'].forEach(function (n) { ctx.actors[n] = { name: n, email: n + '@e2e.invalid', password: 'x', id: '00000000-0000-4000-8000-000000000001', role: n.slice(0, 5) === 'admin' ? 'admin' : n === 'outsider' ? null : n.slice(0, 7) === 'manager' ? 'manager' : 'user', home: 'A' }; });
  ctx.addActor = function (n, role, home) { ctx.actors[n] = { name: n, email: n + '@e2e.invalid', password: 'x', id: '00000000-0000-4000-8000-000000000001', role: role, home: home }; return ctx.actors[n]; };
  ctx.session = function (name, o) { return Promise.resolve(stubClient(name + (o && o.tag ? '#' + o.tag : ''), ctx.actors[name] && ctx.actors[name].role)); };
  ctx.client = function (label, role) { return stubClient(label, role); };
  ctx.anon = function () { return stubClient('anonymous', null); };
  ctx.extraApi = function () { return Promise.resolve('http://127.0.0.1:4'); };
  ctx.support = { storageFiles: function () { return Promise.resolve([]); } };

  var dir = path.join(__dirname, '..', '..', 'tools', 'e2e-real', 'suites');
  var defs = fs.readdirSync(dir).filter(function (f) { return /^\d\d-.*\.js$/.test(f); }).sort().map(function (f) { return require(path.join(dir, f)); });
  var bad = 0;
  // the real seed needs plain objects with ids: give it a client whose answers carry them, then run the rest on the chaos client
  for (var def of defs) {
    var timers = [];
    var origSetTimeout = global.setTimeout;
    global.setTimeout = function (fn) { return origSetTimeout(fn, 0); };           // the 07 session waits are real time; not needed here
    var r = await tkit.runSuite(def, ctx);
    if (process.env.SMOKE_VERBOSE) r.failures.slice(-3).forEach(function (f) { process.stdout.write('   last: ' + f.slice(0, 200) + '\n'); });
    global.setTimeout = origSetTimeout;
    var hard = r.failures.filter(function (f) { return /suite stopped by an error/.test(f) && /(ReferenceError|SyntaxError|is not defined|is not a function|Cannot find module|Cannot read properties of undefined)/.test(f); });
    process.stdout.write((hard.length ? 'BAD  ' : 'ok   ') + def.name + '  (' + r.asserts + ' assertions evaluated against the chaos client)\n');
    hard.forEach(function (h) { process.stdout.write('     ' + h.slice(0, 600) + '\n'); });
    bad += hard.length;
  }
  process.stdout.write(bad ? '\n' + bad + ' suite(s) with a coding error\n' : '\nno coding error found in the suites\n');
  process.exitCode = bad ? 1 : 0;
}
main().catch(function (e) { process.stdout.write('smoke crashed: ' + (e.stack || e) + '\n'); process.exitCode = 2; });
