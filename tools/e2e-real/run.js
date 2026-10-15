#!/usr/bin/env node
'use strict';
/*
 * Box Estimator end-to-end run against the REAL Supabase project (schema estimator) through the REAL PHP API on this machine.
 * Plain Node 18+, no npm packages. Read docs/E2E_REAL.md before the first run.
 *
 *   node tools/e2e-real/run.js                      full run
 *   node tools/e2e-real/run.js --suite auth,money   only these suites (names or parts of names)
 *   node tools/e2e-real/run.js --cleanup-only <e2e-xxxxxx | all>    remove leftovers of an earlier run (is_test + e2e- prefix ONLY)
 *   node tools/e2e-real/run.js --list               list the suites
 *   options: --config <file> (estimator-config.php)  --php <php binary>  --workers <n> (php servers for the parallel test, default 3)
 *            --api-url <url> (use an API that is already running on 127.0.0.1 instead of starting php -S)
 *            --no-suites  provision, verify the sandbox, clean up, run nothing (a dry run of the plumbing)
 *            --fake  (self-test only: the target is the fake Supabase of tests/php on 127.0.0.1; suites that need real SQL are skipped)
 *
 * Exit codes: 0 all passed | 1 an assertion failed | 2 usage or infrastructure error | 3 a safety gate refused (nothing was contacted
 * or created) | 4 configuration unreadable | 5 leftovers remain after the clean-up.
 */
var fs = require('fs'), path = require('path');
var out = require('./lib/out');
var secretsLib = require('./lib/secrets');
var gates = require('./lib/gates');
var envLib = require('./lib/env');
var tkit = require('./lib/t');
var crypto = require('crypto');

var REPO = secretsLib.REPO;

function parseArgs(argv) {
  var a = { suites: null, cleanupOnly: null, workers: 3, fake: false, list: false, help: false, config: null, php: null, apiUrl: null, bad: [] };
  for (var i = 0; i < argv.length; i++) {
    var x = argv[i];
    if (x === '--fake') a.fake = true;
    else if (x === '--list') a.list = true;
    else if (x === '--no-suites') a.noSuites = true;
    else if (x === '--help' || x === '-h') a.help = true;
    else if (x === '--suite') a.suites = String(argv[++i] || '').split(',').filter(Boolean);
    else if (x === '--cleanup-only') a.cleanupOnly = argv[++i] || '';
    else if (x === '--config') a.config = argv[++i];
    else if (x === '--php') a.php = argv[++i];
    else if (x === '--workers') a.workers = Math.max(1, Math.min(6, parseInt(argv[++i], 10) || 3));
    else if (x === '--api-url') a.apiUrl = argv[++i];
    else a.bad.push(x);
  }
  return a;
}

function loadSuites() {
  var dir = path.join(__dirname, 'suites');
  return fs.readdirSync(dir).filter(function (f) { return /^\d\d-.*\.js$/.test(f); }).sort().map(function (f) { return require(path.join(dir, f)); });
}

function pad(s, n) { s = String(s); return s.length >= n ? s : s + ' '.repeat(n - s.length); }

async function main(argv, env) {
  out.install();
  var args = parseArgs(argv);
  var line = out.line;
  if (args.help || args.bad.length) {
    var src = fs.readFileSync(__filename, 'utf8'), a0 = src.indexOf('/*') + 2, a1 = src.indexOf('*/');
    line(src.slice(a0, a1).split('\n').map(function (l) { return l.replace(/^ \*\s?/, ''); }).join('\n').trim());
    if (args.bad.length) line('\nunknown option: ' + args.bad.join(' '));
    return args.bad.length ? 2 : 0;
  }
  var suites = loadSuites();
  if (args.list) { suites.forEach(function (s) { line(pad(s.name, 18) + (s.needsSql ? '[real SQL] ' : '           ') + s.title); }); return 0; }

  var apiDir = path.join(REPO, 'api');
  var php = args.php || env.PHP_BIN || 'php';

  // ── 1. configuration (the key stays in memory) and the gates: BEFORE any request ──
  var secrets = secretsLib.load({ config: args.config, env: env, php: php });
  if (secrets.error) { line('E2E refused to start: ' + secrets.error); return 4; }
  var runId = null;
  if (args.cleanupOnly !== null) {
    if (args.cleanupOnly !== 'all' && !/^e2e-[0-9a-f]{6}$/.test(args.cleanupOnly)) { line('--cleanup-only needs a run id like e2e-3fa9c1, or the word all'); return 2; }
  } else {
    runId = 'e2e-' + crypto.randomBytes(3).toString('hex');
  }
  var refused = gates.evaluate({ secrets: secrets, fake: args.fake, apiDir: apiDir, runId: runId });
  if (args.apiUrl) {
    var h = ''; try { h = new URL(args.apiUrl).hostname; } catch (e) { /* below */ }
    if (h !== '127.0.0.1' && h !== 'localhost') refused.push({ gate: 'api-local', message: 'the API under test must run on this machine (127.0.0.1), not at "' + h + '".' });
  }
  line('==============================================================================');
  line(' BOX ESTIMATOR END-TO-END  |  ' + (args.fake ? 'FAKE SUPABASE (self-test, no real database)' : 'REAL DATABASE: only is_test companies are touched'));
  line(' target schema: estimator  |  configuration from: ' + secrets.source + (runId ? '  |  run: ' + runId : '  |  mode: clean-up only (' + args.cleanupOnly + ')'));
  line('==============================================================================');
  if (refused.length) {
    refused.forEach(function (g) { line('REFUSED [' + g.gate + '] ' + g.message); });
    line('Nothing was contacted and nothing was created.');
    return 3;
  }
  var support = new (require('./lib/support').Support)(secrets.url, secrets.serviceKey);
  var configPath = secrets.configPath || '';

  // ── clean-up only ──
  if (args.cleanupOnly !== null) {
    var prefix = args.cleanupOnly === 'all' ? 'e2e-' : args.cleanupOnly;
    try {
      var before = await support.inventory(prefix);
      line('found: ' + before.companies.length + ' companies, ' + before.profiles.length + ' profiles, ' + before.auth_users.length + ' Auth logins with the prefix ' + prefix);
      var r = await envLib.cleanupPrefix(support, prefix, line);
      line('leftovers: ' + r.leftovers);
      return r.leftovers === 0 ? 0 : 5;
    } catch (e) {
      line('clean-up failed: ' + out.redact(e.message));
      if (e.missing) line('The support functions are missing: apply tools/e2e-real/sql/e2e_support.sql first (see docs/E2E_REAL.md).');
      return 2;
    }
  }

  // ── 2. environment: PHP servers, support functions present ──
  var selected = suites.filter(function (s) { return !args.suites || args.suites.some(function (p) { return s.name.indexOf(p) >= 0; }); });
  if (!selected.length) { line('no suite matches ' + args.suites.join(',') + ' (try --list)'); return 2; }
  var ctx = envLib.createEnv({ secrets: secrets, fake: args.fake, php: php, apiDir: apiDir, configPath: configPath, run: runId, workers: args.workers, apiUrl: args.apiUrl, log: line });
  var results = [], started = Date.now(), exit = 0, cleaned = null, sandbox = null;
  try {
    try {
      await ctx.support.inventory('e2e-');
    } catch (e) {
      if (e.missing) { line('REFUSED [support-sql] the e2e_* functions are not installed in the database. The owner must run tools/e2e-real/sql/e2e_support.sql once (docs/E2E_REAL.md, step 2).'); return 3; }
      throw e;
    }
    line('starting the PHP API (php -S, ' + args.workers + ' server(s) on free 127.0.0.1 ports)');
    await ctx.start();
    await ctx.provision();
    var sb = await ctx.verifySandbox();
    if (sb.bad.length) { sb.bad.forEach(function (g) { line('REFUSED [' + g.gate + '] ' + g.message); }); exit = 3; return 3; }
    line('  sandbox verified by the database: ' + sb.inv.companies.length + ' companies flagged is_test, ' + sb.inv.profiles.length + ' fake profiles');

    // ── 3. suites ──
    var runList = args.noSuites ? [] : [require('./suites/00-seed')].concat(selected.filter(function (s) { return s.name !== '00-seed'; }));
    for (var i = 0; i < runList.length; i++) {
      var def = runList[i];
      if (def.needsSql && ctx.fake) {
        var sk = new tkit.Suite(def.name, def); sk.skipped = 'needs real SQL semantics (numbering, rounding, RLS); not run against the fake'; results.push(sk);
        line(pad(def.name, 18) + ' skipped (' + sk.skipped + ')');
        continue;
      }
      var res = await tkit.runSuite(def, ctx);
      results.push(res);
      line(pad(def.name, 18) + (res.failures.length ? 'FAILED ' : 'ok     ') + res.asserts + ' assertions, ' + (res.ms / 1000).toFixed(1) + ' s');
      res.notes.forEach(function (n) { line('               ' + n); });
      res.failures.slice(0, 25).forEach(function (f) { line('    FAIL ' + f); });
      if (res.failures.length > 25) line('    ... and ' + (res.failures.length - 25) + ' more');
      if (def.name === '00-seed' && res.failures.length) {
        line('The setup failed; the other suites cannot run.');
        try {      // why the API said no: the tail of its own PHP error log (keys and tokens scrubbed)
          var seedTail = fs.readFileSync(path.join(ctx.tmp, 'api-error.log'), 'utf8').trim().split(/\r?\n/).slice(-8);
          if (seedTail.length && seedTail[0]) { line('php error log (last lines):'); seedTail.forEach(function (l) { line('  ' + out.redact(l).slice(0, 400)); }); }
        } catch (x) { /* no log */ }
        break;
      }
    }
    if (args.noSuites) line('  (--no-suites: provisioning and clean-up only)');
    // cross-cutting scans over every response of the run
    var sc = ctx.scan, cs = new tkit.Suite('99-scans', { title: 'every response of the run: no key/token, no cost for role user, headers, no 5xx' });
    cs.asserts = sc.responses * 3 + sc.userResponses;
    sc.secretViolations.slice(0, 10).forEach(function (v) { cs.failures.push('secret: ' + v); });
    sc.costViolations.slice(0, 10).forEach(function (v) { cs.failures.push('cost leak for role user: ' + v); });
    sc.headerViolations.slice(0, 10).forEach(function (v) { cs.failures.push('headers: ' + v); });
    sc.serverErrors.slice(0, 10).forEach(function (v) { cs.failures.push('server error: ' + v); });
    cs.note(sc.responses + ' responses scanned, ' + sc.userResponses + ' of them for role user');
    results.push(cs);
    line(pad(cs.name, 18) + (cs.failures.length ? 'FAILED ' : 'ok     ') + cs.asserts + ' checks over ' + sc.responses + ' responses');
    cs.failures.forEach(function (f) { line('    FAIL ' + f); });
    sandbox = await ctx.verifySandbox();
  } catch (e) {
    if (e instanceof envLib.GateError) { e.gates.forEach(function (g) { line('REFUSED [' + g.gate + '] ' + g.message); }); exit = 3; }
    else {
      line('RUN STOPPED: ' + out.redact(e && e.message ? e.message : String(e)));
      try {      // the tail of the API's own PHP error log says why a 5xx happened (for example a column the project does not have yet)
        var tail = fs.readFileSync(path.join(ctx.tmp, 'api-error.log'), 'utf8').trim().split('\n').slice(-6);
        if (tail.length && tail[0]) { line('php error log (last lines):'); tail.forEach(function (l) { line('  ' + l.slice(0, 300)); }); }
      } catch (x) { /* no log */ }
      exit = 2;
    }
  } finally {
    ctx.stop();
    if (ctx.touched) {
      try { cleaned = await envLib.cleanupPrefix(ctx.support, runId, line); }
      catch (e2) { line('CLEAN-UP FAILED: ' + out.redact(e2.message) + '  -> run:  node tools/e2e-real/run.js --cleanup-only ' + runId); cleaned = { leftovers: -1, foreign: 0 }; }
    }
  }

  // ── 4. summary ──
  var failedAsserts = 0, total = 0;
  line('');
  line(pad('suite', 18) + pad('assertions', 12) + pad('failed', 8) + pad('time', 8) + 'result');
  results.forEach(function (r) {
    total += r.asserts; failedAsserts += r.failures.length;
    line(pad(r.name, 18) + pad(r.skipped ? '-' : r.asserts, 12) + pad(r.skipped ? '-' : r.failures.length, 8) + pad((r.ms / 1000).toFixed(1) + 's', 8) + (r.skipped ? 'SKIPPED' : r.failures.length ? 'FAILED' : 'ok'));
  });
  var leftovers = cleaned ? cleaned.leftovers : 0;
  var foreign = Math.max(cleaned ? cleaned.foreign : 0, sandbox ? sandbox.foreign : 0);
  line(pad('TOTAL', 18) + pad(total, 12) + pad(failedAsserts, 8) + pad(((Date.now() - started) / 1000).toFixed(1) + 's', 8) + 'leftovers: ' + leftovers + '   writes outside the test companies: ' + foreign);
  var sessEv = cleaned ? cleaned.sessionEvents || 0 : 0;
  if (sessEv > 0) line('note: ' + sessEv + ' sign-in/sign-out event(s) of the fake administrators were recorded by the API in the audit log of the company their session started in (an administrator opens every company, the API starts in the first one). Audit rows only; no data was read or written there. See docs/E2E_REAL.md.');
  if (foreign > 0) { line('SANDBOX BREACH: audit rows show a fake login acting in a company that is not a test company.'); if (!exit) exit = 1; }
  if (leftovers !== 0 && runId) { line('LEFTOVERS: run  node tools/e2e-real/run.js --cleanup-only ' + runId); if (!exit || exit === 1) exit = 5; }
  if (!exit && failedAsserts) exit = 1;
  line(exit === 0 ? 'RESULT: PASS' : 'RESULT: FAIL (exit ' + exit + ')');
  return exit;
}

if (require.main === module) {
  main(process.argv.slice(2), process.env).then(function (code) { process.exitCode = code; }, function (e) {
    process.stderr.write(out.redact('fatal: ' + (e && e.stack ? e.stack : e)) + '\n'); process.exitCode = 2;
  });
}
module.exports = { main: main };
