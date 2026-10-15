#!/usr/bin/env node
'use strict';
/*
 * Self-test of the end-to-end harness (tools/e2e-real) WITHOUT any database: the harness runs for real (real PHP API under php -S,
 * real HTTP, real suites) against the fake Supabase of tests/php, fronted by tests/e2e-real/fake_front.php, which adds the answers
 * of the e2e_* support functions and the service-key Storage calls. Nothing outside 127.0.0.1 is contacted.
 *
 *   node tests/e2e-real/selftest.js            run everything (about 2 minutes)
 *   node tests/e2e-real/selftest.js --quick    only the gate scenarios and the mutations (no full run)
 *   node tests/e2e-real/selftest.js --keep     keep the temp folder and print the harness output of the full run
 *
 * What it proves
 *   1. the safety gates: no E2E_ALLOW -> exit 3 and ZERO requests reach the fake; wrong schema, https missing, a company that the
 *      database did not flag is_test, missing support SQL -> refusal;
 *   2. the full run in --fake mode: suites that need no real SQL pass, those that do are skipped and say so; afterwards the fake holds
 *      NO test leftovers, a "real" company with data is byte-for-byte untouched, and no request ever carried its id;
 *   3. no secret (the fake service key, any generated password) appears in the harness stdout/stderr;
 *   4. --cleanup-only finds leftovers by prefix + is_test only;
 *   5. mutations: with one safety gate removed in a temp copy of the harness, the gate scenarios FAIL (the checks have teeth).
 */
var fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), net = require('net'), http = require('http');

var ROOT = path.resolve(__dirname, '..', '..');
var SERVICE = 'test-service-key', ANON = 'test-anon-key';
var args = process.argv.slice(2);
var KEEP = args.indexOf('--keep') >= 0, QUICK = args.indexOf('--quick') >= 0;
var php = process.env.PHP_BIN || 'php';

var asserts = 0, failures = [];
function check(cond, label) { asserts++; if (!cond) failures.push(label); process.stdout.write(cond ? '.' : 'F'); }
function say(s) { process.stdout.write('\n' + s + '\n'); }

function freePort() {
  return new Promise(function (res, rej) { var s = net.createServer(); s.on('error', rej); s.listen(0, '127.0.0.1', function () { var p = s.address().port; s.close(function () { res(p); }); }); });
}
function waitPort(port) {
  var t0 = Date.now();
  return new Promise(function (res, rej) { (function t() { var c = net.connect(port, '127.0.0.1'); c.on('connect', function () { c.destroy(); res(); }); c.on('error', function () { c.destroy(); if (Date.now() - t0 > 15000) rej(new Error('fake did not start')); else setTimeout(t, 100); }); })(); });
}
function call(method, url, body, headers) {
  return new Promise(function (resolve, reject) {
    var u = new URL(url), data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    var req = http.request({ method: method, hostname: u.hostname, port: u.port, path: u.pathname + u.search, agent: false, headers: Object.assign({ 'Content-Type': 'application/json' }, headers || {}, data ? { 'Content-Length': data.length } : {}) }, function (r) {
      var ch = []; r.on('data', function (d) { ch.push(d); }); r.on('end', function () { var t = Buffer.concat(ch).toString('utf8'); var j = null; try { j = JSON.parse(t); } catch (e) { /* not json */ } resolve({ status: r.statusCode, json: j, text: t }); });
    });
    req.on('error', reject); if (data) req.write(data); req.end();
  });
}

/** A fake Supabase (tests/php/fake_supabase.php behind tests/e2e-real/fake_front.php) on a free port. */
async function startFake(tmp) {
  var port = await freePort();
  var stateFile = path.join(tmp, 'fake-state-' + port + '.json');
  var child = cp.spawn(php, ['-S', '127.0.0.1:' + port, path.join(ROOT, 'tests', 'e2e-real', 'fake_front.php')], { env: Object.assign({}, process.env, { FAKE_STATE_FILE: stateFile }), stdio: 'ignore', windowsHide: true });
  await waitPort(port);
  var f = {
    base: 'http://127.0.0.1:' + port, port: port, pid: child.pid, stateFile: stateFile,
    stop: function () { try { child.kill(); } catch (e) { /* gone */ } },
    ctl: function (what, body) { return call(body === undefined ? 'GET' : 'POST', f.base + '/__ctl/' + what, body, { 'X-Ctl': 'test-ctl' }).then(function (r) { return r.json; }); },
    opts: function (o) { fs.writeFileSync(stateFile + '.e2e', JSON.stringify(o)); }
  };
  await f.ctl('reset', {});
  return f;
}

/** The world that must never be touched: a real company with data, a real admin, a real login. */
async function seedReal(fake) {
  var t = '2026-10-01T00:00:00.000000+00:00';
  await fake.ctl('seed', {
    users: [{ id: '99999999-9999-4999-8999-999999999999', email: 'owner@real.example', password: 'real-owner-password-1' }],
    tables: {
      companies: [{ id: 1, name: 'Real Company', is_active: true, is_test: false, created_at: t }],
      profiles: [{ user_id: '99999999-9999-4999-8999-999999999999', email: 'owner@real.example', full_name: 'Owner', role: 'admin', is_active: true, created_at: t }],
      user_companies: [{ user_id: '99999999-9999-4999-8999-999999999999', company_id: 1 }],
      company_settings: [{ company_id: 1, id: 1, legal_name: 'Real Company', logo_path: null, quote_prefix: 'Q', updated_at: t }],
      company_cost_settings: [{ company_id: 1, default_markup_pct: 20, updated_at: t }],
      brands: [{ id: 1, company_id: 1, name: 'Real Brand', code: 'rb', category: '', note: '', is_active: true, sort_order: 0, updated_at: t }],
      customers: [{ id: 1, company_id: 1, name: 'Real Customer', gstin: '', is_active: true, created_by: '99999999-9999-4999-8999-999999999999', updated_at: t }]
    }
  });
}

function writeConfig(dir, name, o) {
  var f = path.join(dir, name);
  var lines = ["<?php", "return ["];
  Object.keys(o).forEach(function (k) { lines.push("  '" + k + "' => '" + String(o[k]).replace(/'/g, "\\'") + "',"); });
  lines.push("];", "");
  fs.writeFileSync(f, lines.join('\n'));
  return f;
}
function goodConfig(fake) { return { SUPABASE_URL: fake.base, SUPABASE_ANON_KEY: ANON, SUPABASE_SERVICE_KEY: SERVICE, APP_ENV: 'development', E2E_ALLOW: '1' }; }

function harness(dir, argv, extraEnv, full) {
  if (argv.indexOf('--fake') >= 0 && argv.indexOf('--cleanup-only') < 0 && argv.indexOf('--suite') < 0 && !full) argv = argv.concat(['--no-suites']);       // the gate scenarios need the plumbing only
  var r = cp.spawnSync(process.execPath, [path.join(dir, 'tools', 'e2e-real', 'run.js')].concat(argv), { encoding: 'utf8', env: Object.assign({}, process.env, extraEnv || {}), timeout: 20 * 60 * 1000, maxBuffer: 64 << 20, windowsHide: true });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || ''), stdout: r.stdout || '', stderr: r.stderr || '' };
}

function copyHarness(tmp, label) {
  var dest = path.join(tmp, label);
  fs.mkdirSync(path.join(dest, 'tools'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'tools', 'e2e-real'), path.join(dest, 'tools', 'e2e-real'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'api'), path.join(dest, 'api'), { recursive: true });
  return dest;
}

/** Gate scenarios against a harness directory: returns the failed labels. A harness with all gates intact returns []. */
async function gateScenarios(dir, fake, tmp, label) {
  var bad = [];
  function expect(cond, what) { if (!cond) bad.push(what); }
  async function requestsSince(fn) {
    await fake.ctl('log_clear', {});
    var r = await fn();
    var log = (await fake.ctl('log')) || [];
    return { r: r, requests: log.length };
  }
  // a) no E2E_ALLOW -> exit 3, nothing contacted
  var c1 = goodConfig(fake); delete c1.E2E_ALLOW;
  var a = await requestsSince(function () { return harness(dir, ['--fake', '--config', writeConfig(tmp, label + '-noallow.php', c1)]); });
  expect(a.r.code === 3, 'no E2E_ALLOW must exit 3 (got ' + a.r.code + ')');
  expect(a.requests === 0, 'no E2E_ALLOW must send ZERO requests (sent ' + a.requests + ')');
  // b) E2E_ALLOW=0
  var c1b = goodConfig(fake); c1b.E2E_ALLOW = '0';
  var ab = await requestsSince(function () { return harness(dir, ['--fake', '--config', writeConfig(tmp, label + '-allow0.php', c1b)]); });
  expect(ab.r.code === 3 && ab.requests === 0, 'E2E_ALLOW=0 must exit 3 with zero requests (got ' + ab.r.code + ', ' + ab.requests + ' requests)');
  // c) wrong schema in the configuration
  var c2 = goodConfig(fake); c2.E2E_SCHEMA = 'public';
  var b = await requestsSince(function () { return harness(dir, ['--fake', '--config', writeConfig(tmp, label + '-schema.php', c2)]); });
  expect(b.r.code === 3 && b.requests === 0, 'E2E_SCHEMA=public must exit 3 with zero requests (got ' + b.r.code + ', ' + b.requests + ' requests)');
  // d) a real run (no --fake) against a local URL
  var d = await requestsSince(function () { return harness(dir, ['--config', writeConfig(tmp, label + '-local.php', goodConfig(fake))]); });
  expect(d.r.code === 3 && d.requests === 0, 'a real run pointed at 127.0.0.1 must exit 3 with zero requests (got ' + d.r.code + ', ' + d.requests + ' requests)');
  // e) --fake against a non-local host
  var c3 = goodConfig(fake); c3.SUPABASE_URL = 'https://example.invalid';
  var e = await requestsSince(function () { return harness(dir, ['--fake', '--config', writeConfig(tmp, label + '-remote.php', c3)]); });
  expect(e.r.code === 3, '--fake with a remote URL must exit 3 (got ' + e.r.code + ')');
  // f) the database does not flag the company: refuse, and clean up what was made
  fake.opts({ no_flag: true });
  var f = await harness(dir, ['--fake', '--config', writeConfig(tmp, label + '-noflag.php', goodConfig(fake))]);
  fake.opts({});
  expect(f.code === 3, 'a company that is not flagged is_test must exit 3 (got ' + f.code + ')');
  expect(!/\bPASS\b/.test(f.stdout), 'unflagged company: no PASS');
  var st = await fake.ctl('state');
  expect(/NOT flagged is_test/.test(f.out), 'unflagged company: the clean-up reports it and does not touch it');
  expect(!(st.tables.profiles || []).some(function (p) { return /@e2e.invalid$/.test(p.email); }) && !Object.keys(st.users || {}).some(function (k) { return /@e2e.invalid$/.test(st.users[k].email); }), 'unflagged company: the fake logins are removed again');
  // h) no service key in the configuration
  var c4 = goodConfig(fake); delete c4.SUPABASE_SERVICE_KEY;
  var h = await requestsSince(function () { return harness(dir, ['--fake', '--config', writeConfig(tmp, label + '-nokey.php', c4)]); });
  expect(h.r.code === 3 && h.requests === 0, 'a configuration without the service key must exit 3 with zero requests (got ' + h.r.code + ')');
  // i) the API under test talks to another schema
  var dir2 = path.join(tmp, label + '-schemaapi');
  fs.mkdirSync(path.join(dir2, 'tools'), { recursive: true });
  fs.cpSync(path.join(dir, 'tools', 'e2e-real'), path.join(dir2, 'tools', 'e2e-real'), { recursive: true });
  fs.cpSync(path.join(dir, 'api'), path.join(dir2, 'api'), { recursive: true });
  var sp = path.join(dir2, 'api', 'lib', 'Supabase.php');
  fs.writeFileSync(sp, fs.readFileSync(sp, 'utf8').replace("const SCHEMA = 'estimator'", "const SCHEMA = 'public'"));
  var i2 = await requestsSince(function () { return harness(dir2, ['--fake', '--config', writeConfig(tmp, label + '-apischema.php', goodConfig(fake))]); });
  expect(i2.r.code === 3 && i2.requests === 0, 'an API that talks to schema public must exit 3 with zero requests (got ' + i2.r.code + ')');
  // g) support SQL missing
  fake.opts({ missing: true });
  var g = await requestsSince(function () { return harness(dir, ['--fake', '--config', writeConfig(tmp, label + '-missing.php', goodConfig(fake))]); });
  fake.opts({});
  expect(g.r.code === 3 && /e2e_support\.sql/.test(g.r.out), 'missing support SQL must exit 3 and name the file (got ' + g.r.code + ')');
  return bad;
}

async function main() {
  var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-selftest-'));
  var fake = null;
  try {
    fake = await startFake(tmp);
    say('fake Supabase on ' + fake.base + ' (pid ' + fake.pid + ')');

    say('0. the suite code (no server): every suite runs against a chaos client without a coding error');
    var smoke = cp.spawnSync(process.execPath, [path.join(ROOT, 'tests', 'e2e-real', 'smoke-suites.js')], { encoding: 'utf8', timeout: 5 * 60 * 1000 });
    var smokeBad = (smoke.stdout || '').split('\n').filter(function (l) { return /BAD|Error/.test(l); }).join(' | ');
    check(smoke.status === 0, 'smoke-suites.js: no coding error in any suite ' + smokeBad);

    say('1. safety gates (original harness)');
    await seedReal(fake);
    var bad = await gateScenarios(ROOT, fake, tmp, 'orig');
    check(bad.length === 0, 'the original gates all hold: ' + bad.join(' | '));

    if (!QUICK) {
      say('2. full run in --fake mode');
      await fake.ctl('reset', {}); await seedReal(fake);
      var snap = JSON.stringify(((await fake.ctl('state')).tables));
      var realBefore = function (st) { return JSON.stringify({ c: st.tables.companies.filter(function (c) { return !c.is_test && c.id === 1; }), b: st.tables.brands.filter(function (b) { return b.company_id === 1; }), cu: st.tables.customers.filter(function (c) { return c.company_id === 1; }), p: st.tables.profiles.filter(function (p) { return p.email === 'owner@real.example'; }), s: st.tables.company_settings.filter(function (x) { return x.company_id === 1; }), u: st.users['99999999-9999-4999-8999-999999999999'] }); };
      var before = realBefore(await fake.ctl('state'));
      await fake.ctl('log_clear', {});
      var run = harness(ROOT, ['--fake', '--config', writeConfig(tmp, 'good.php', goodConfig(fake))].concat(process.env.ST_SUITE ? ['--suite', process.env.ST_SUITE] : []), {}, true);
      if (KEEP) process.stdout.write('\n' + run.out + '\n');
      check(run.code === 0, 'the full fake run exits 0 (got ' + run.code + ')' + (run.code === 0 ? '' : '\n' + run.out.split('\n').filter(function (l) { return /FAIL|REFUSED|STOPPED|FAILED/.test(l); }).slice(0, 30).join('\n')));
      check(/REAL DATABASE: only is_test companies are touched|FAKE SUPABASE/.test(run.out), 'the banner is printed');
      check(/leftovers: 0/.test(run.out), 'the summary says leftovers: 0');
      check(/SKIPPED/.test(run.out), 'suites that need real SQL are reported as SKIPPED');
      check(run.out.indexOf(SERVICE) < 0, 'the service key never appears in the harness output');
      var stAfter = await fake.ctl('state');
      check(realBefore(stAfter) === before, 'the real company, its data, its admin and its login are byte-for-byte untouched');
      check(!(stAfter.tables.companies || []).some(function (c) { return String(c.name).indexOf('e2e-') === 0; }), 'no e2e company is left in the fake');
      check(!(stAfter.tables.profiles || []).some(function (p) { return /@e2e\.invalid$/.test(p.email); }), 'no e2e profile is left');
      check(!Object.keys(stAfter.users || {}).some(function (k) { return /@e2e\.invalid$/.test(stAfter.users[k].email); }), 'no e2e Auth login is left');
      check(Object.keys(stAfter.storage || {}).length === 0, 'no stored file is left');
      var log = (await fake.ctl('log')) || [];
      var touched = log.filter(function (e) { return JSON.stringify(e.q || {}).match(/company_id["']?:\s*["']?eq\.1["']?(?![0-9])/) || /company_id=eq\.1\b/.test(JSON.stringify(e)) || (e.body && JSON.stringify(e.body).match(/"p_company":1[,}]/)); });
      check(touched.length === 0, 'no request to the fake ever carried the real company id (' + touched.length + ' did)');
      // the passwords the harness generated are not in its output either: they are never printed (checked through the shape of the fake users)
      check(!/\bA[A-Za-z0-9_-]{22}9\b/.test(run.out), 'no generated password (24 characters, A...9) appears in the output');
      check(!/estimator_session=[0-9a-z]{16,}/i.test(run.out) && !/csrf_token["']?\s*[:=]\s*["']?[0-9a-f]{32}/i.test(run.out), 'no session id or CSRF token appears in the output');

      say('2b. keys from the environment instead of the config file');
      await fake.ctl('reset', {}); await seedReal(fake);
      var envOnly = { E2E_SUPABASE_URL: fake.base, E2E_ANON_KEY: ANON, E2E_SERVICE_KEY: SERVICE, E2E_ALLOW: '1', E2E_APP_ENV: 'development', ESTIMATOR_CONFIG: path.join(tmp, 'does-not-exist.php') };
      var viaEnv = harness(ROOT, ['--fake'], envOnly);
      check(viaEnv.code === 0 && /configuration from: environment/.test(viaEnv.out), 'a dry run with the keys in the environment works (exit ' + viaEnv.code + ')');
      check(viaEnv.out.indexOf(SERVICE) < 0 && viaEnv.out.indexOf(ANON) < 0, 'the environment keys are not echoed');
      var viaEnvNo = harness(ROOT, ['--fake'], Object.assign({}, envOnly, { E2E_ALLOW: '' }));
      check(viaEnvNo.code === 3, 'environment mode without E2E_ALLOW is refused (exit ' + viaEnvNo.code + ')');
      var noCfg = harness(ROOT, ['--fake', '--config', path.join(tmp, 'nope.php')], { E2E_SUPABASE_URL: '', E2E_SERVICE_KEY: '' });
      check(noCfg.code === 4, 'a missing configuration file exits 4 (got ' + noCfg.code + ')');

      say('3. --cleanup-only');
      await fake.ctl('reset', {}); await seedReal(fake);
      // leave a leftover by hand: a flagged test company, an unflagged lookalike, a fake login
      var t0 = '2026-10-01T00:00:00.000000+00:00';
      await fake.ctl('seed', {
        users: [{ id: '12121212-1212-4121-8121-121212121212', email: 'e2e-abcdef-admin1@e2e.invalid', password: 'x' }],
        tables: { companies: [{ id: 5, name: 'e2e-abcdef-A', is_active: true, is_test: true, created_at: t0 }, { id: 6, name: 'e2e-abcdef-Lookalike', is_active: true, is_test: false, created_at: t0 }],
                  profiles: [{ user_id: '12121212-1212-4121-8121-121212121212', email: 'e2e-abcdef-admin1@e2e.invalid', full_name: 'x', role: 'admin', is_active: true, created_at: t0 }],
                  brands: [{ id: 9, company_id: 5, name: 'leftover brand', is_active: true, updated_at: t0 }] }
      });
      await fake.ctl('put_object', { path: '5/customers/1/x', mime: 'image/png', b64: 'AA==' });
      var cl = harness(ROOT, ['--fake', '--config', writeConfig(tmp, 'good.php', goodConfig(fake)), '--cleanup-only', 'e2e-abcdef']);
      check(cl.code === 0 && /leftovers: 0/.test(cl.out), '--cleanup-only removes the flagged company and exits 0 (got ' + cl.code + ')');
      check(/NOT flagged is_test/.test(cl.out), '--cleanup-only warns about the unflagged lookalike');
      var s3 = await fake.ctl('state');
      check((s3.tables.companies || []).some(function (c) { return c.id === 6; }), 'the unflagged lookalike company is NOT deleted');
      check((s3.tables.companies || []).some(function (c) { return c.id === 1; }), 'the real company is NOT deleted');
      check(!(s3.tables.companies || []).some(function (c) { return c.id === 5; }) && !(s3.tables.brands || []).some(function (b) { return b.id === 9; }), 'the flagged company and its data are gone');
      check(Object.keys(s3.storage || {}).length === 0, 'its stored file is gone');
      var bad2 = harness(ROOT, ['--fake', '--config', writeConfig(tmp, 'good.php', goodConfig(fake)), '--cleanup-only', 'Real Company']);
      check(bad2.code === 2, '--cleanup-only refuses an argument that is not a run id (exit ' + bad2.code + ')');
    }

    say('4. mutations: one gate removed in a temp copy must make the gate scenarios FAIL');
    var MUT = [
      [['allow'], 'no E2E_ALLOW'], [['config-schema'], 'wrong schema in the configuration'], [['api-schema'], 'API under test with another schema'], [['credentials'], 'no service key'],
      [['real-not-local', 'https'], 'real run against a local URL'], [['fake-local'], '--fake against a remote host'], [['test-flag'], 'company not flagged is_test']
    ];
    for (var i = 0; i < MUT.length; i++) {
      var names = MUT[i][0], tag = names.join('+');
      var dir = copyHarness(tmp, 'mut-' + tag);
      var done = 0;
      ['gates.js', 'env.js'].forEach(function (file) {
        var fp = path.join(dir, 'tools', 'e2e-real', 'lib', file);
        var src = fs.readFileSync(fp, 'utf8').split('\n').map(function (l) {
          if (!names.some(function (nm) { return l.indexOf('// @gate:' + nm) >= 0; })) return l;
          var n = l.replace(/if \((.*?)\) (refuse\(|bad\.push\(|throw )/, 'if (false) $2');
          if (n !== l) done++;
          return n;
        });
        fs.writeFileSync(fp, src.join('\n'));
      });
      check(done >= names.length, 'mutation ' + tag + ' was applied to the temp copy (' + done + ' line(s))');
      if (!done) continue;
      await fake.ctl('reset', {}); await seedReal(fake);
      var failed = await gateScenarios(dir, fake, tmp, 'mut-' + tag);
      check(failed.length > 0, 'with gate "' + tag + '" removed the self-test FAILS (' + MUT[i][1] + ')' + (failed.length ? '' : ' - but it passed!'));
      // a mutated copy may have run far enough to create things: clean up with the ORIGINAL harness
      harness(ROOT, ['--fake', '--config', writeConfig(tmp, 'good.php', goodConfig(fake)), '--cleanup-only', 'all']);
    }
  } finally {
    if (fake) fake.stop();
    if (!KEEP) { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* temp cleaner */ } } else say('kept: ' + tmp);
  }
  say(asserts + ' assertions, ' + failures.length + ' failed');
  failures.forEach(function (f) { process.stdout.write('  FAIL ' + f + '\n'); });
  process.exitCode = failures.length ? 1 : 0;
}

main().catch(function (e) { process.stdout.write('\nselftest crashed: ' + (e && e.stack || e) + '\n'); process.exitCode = 2; });
