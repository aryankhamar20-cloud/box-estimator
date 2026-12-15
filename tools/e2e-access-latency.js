#!/usr/bin/env node
/* End-to-end timing of per-box access, LOCAL ONLY (fake Supabase + the real PHP API + the real js/store.js and the real poller of js/session.js).
   Changes hub_perms (and then is_active) of a signed-in person in the fake database and measures how long until the page's own state changes
   (Store.session.perms / the 'unauth' event), without any new sign-in.   node tools/e2e-access-latency.js [rounds]
   Needs php on the PATH. Starts two servers on free local ports and stops them at the end. */
'use strict';
var fs = require('fs'), os = require('os'), path = require('path'), net = require('net'), cp = require('child_process');
var ROOT = path.join(__dirname, '..');
var Store = require(path.join(ROOT, 'js', 'store.js'));
var rounds = parseInt(process.argv[2] || '6', 10);
var procs = [];
function freePort() { return new Promise(function (res) { var s = net.createServer(); s.listen(0, '127.0.0.1', function () { var p = s.address().port; s.close(function () { res(p); }); }); }); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function waitUp(port) { return new Promise(function (res, rej) { var n = 0; (function t() { var c = net.connect(port, '127.0.0.1'); c.on('connect', function () { c.destroy(); res(); }); c.on('error', function () { if (++n > 100) rej(new Error('no server ' + port)); else setTimeout(t, 100); }); })(); }); }
function jarFetch() {
  var jar = {};
  return function (url, init) {
    init = init || {}; var h = Object.assign({}, init.headers || {});
    var c = Object.keys(jar).map(function (k) { return k + '=' + jar[k]; }).join('; '); if (c) h.Cookie = c;
    return fetch(url, Object.assign({}, init, { headers: h })).then(function (res) {
      (res.headers.getSetCookie ? res.headers.getSetCookie() : []).forEach(function (line) { var kv = line.split(';')[0], i = kv.indexOf('='); var v = kv.slice(i + 1); if (/Max-Age=0/i.test(line) || v === '') delete jar[kv.slice(0, i)]; else jar[kv.slice(0, i)] = v; });
      return res;
    });
  };
}
function stopAll() { procs.forEach(function (p) { try { p.kill(); } catch (e) { /* gone */ } }); }
process.on('exit', stopAll);

(async function main() {
  var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'est-latency-')); fs.mkdirSync(path.join(tmp, 'sessions'));
  var fakePort = await freePort(), apiPort = await freePort();
  var fakeBase = 'http://127.0.0.1:' + fakePort, apiBase = 'http://127.0.0.1:' + apiPort;
  fs.writeFileSync(path.join(tmp, 'cfg.php'), "<?php\nreturn ['SUPABASE_URL' => '" + fakeBase + "', 'SUPABASE_ANON_KEY' => 'test-anon-key', 'SUPABASE_SERVICE_KEY' => 'test-service-key', 'APP_ENV' => 'development'];\n");   /* PROFILE_REFRESH_SECONDS unset: the production default */
  procs.push(cp.spawn('php', ['-S', '127.0.0.1:' + fakePort, path.join(ROOT, 'tests', 'php', 'fake_supabase.php')], { env: Object.assign({}, process.env, { FAKE_STATE_FILE: path.join(tmp, 'fake-state.json') }), stdio: 'ignore' }));
  procs.push(cp.spawn('php', ['-S', '127.0.0.1:' + apiPort, '-t', path.join(ROOT, 'api'), '-d', 'display_errors=0', '-d', 'session.save_path=' + path.join(tmp, 'sessions')], { env: Object.assign({}, process.env, { ESTIMATOR_CONFIG: path.join(tmp, 'cfg.php') }), stdio: 'ignore' }));
  await waitUp(fakePort); await waitUp(apiPort);
  function ctl(what, body) { return fetch(fakeBase + '/__ctl/' + what, { method: 'POST', headers: { 'X-Ctl': 'test-ctl', 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }); }
  var uid = '22222222-2222-4222-8222-222222222222', stamp = '2026-10-01T00:00:00.000000+00:00';
  await ctl('reset');
  await ctl('seed', { users: [{ id: uid, email: 'manager@test.local', password: 'pw-manager-1234' }], tables: {
    companies: [{ id: 1, name: 'Alpha Co', is_active: true }],
    profiles: [{ user_id: uid, email: 'manager@test.local', full_name: 'Manager', role: 'manager', is_active: true, created_at: stamp, hub_perms: ['cost.view'] }],
    user_companies: [{ user_id: uid, company_id: 1 }] } });
  var setPerms = function (row) { return ctl('set_row', { table: 'profiles', where: { user_id: uid }, set: row }); };

  Store.init({ mode: 'server', apiBase: apiBase + '/api', fetch: jarFetch(), retryDelay: 0, getTimeout: 8000, writeTimeout: 8000 });
  await Store.login('manager@test.local', 'pw-manager-1234');
  if (!Store.has('cost.view') || Store.has('customer.edit')) throw new Error('unexpected start state: ' + JSON.stringify(Store.session && Store.session.perms));

  /* the REAL poller of js/session.js with REAL timers (3 s), wired to the REAL Store */
  var src = fs.readFileSync(path.join(ROOT, 'js', 'session.js'), 'utf8');
  var code = src.slice(src.indexOf('/*ACCESS-POLLER-BEGIN*/'), src.indexOf('/*ACCESS-POLLER-END*/'));
  var scope = {}; new Function('scope', code + '; scope.makeAccessPoller = makeAccessPoller;')(scope);
  var changedAt = null, unauthAt = null;
  Store.on('unauth', function () { if (!unauthAt) unauthAt = Date.now(); });
  var poller = scope.makeAccessPoller({ baseMs: 3000, slowMs: 15000, idleAfterMs: 300000, now: Date.now, visible: function () { return true; },
    setTimer: setTimeout, clearTimer: clearTimeout, check: Store.accessCheck, onChanged: function () { changedAt = Date.now(); } });
  poller.start();

  var times = [];
  for (var i = 0; i < rounds; i++) {
    await sleep(Math.floor(Math.random() * 3000));                 /* a random phase against the 3 s poll, as in real life */
    var want = i % 2 === 0 ? ['customer.view'] : ['cost.view'];    /* alternate: take the box away, give it back */
    var expectCost = want.indexOf('cost.view') >= 0;
    changedAt = null; var t0 = Date.now();
    await setPerms({ hub_perms: want });
    while (Store.has('cost.view') !== expectCost) { if (Date.now() - t0 > 20000) throw new Error('not applied within 20 s'); await sleep(50); }
    var dt = (Date.now() - t0) / 1000; times.push(dt);
    console.log('round ' + (i + 1) + ': hub_perms -> ' + JSON.stringify(want) + '  page state changed after ' + dt.toFixed(2) + ' s');
  }
  var t1 = Date.now(); await setPerms({ is_active: false });
  while (!unauthAt) { if (Date.now() - t1 > 20000) throw new Error('no sign-out within 20 s'); await sleep(50); }
  var dtOut = (Date.now() - t1) / 1000;
  poller.stop();
  var avg = times.reduce(function (a, b) { return a + b; }, 0) / times.length;
  console.log('RESULT: ' + rounds + ' changes: average ' + avg.toFixed(2) + ' s, max ' + Math.max.apply(null, times).toFixed(2) + ' s, min ' + Math.min.apply(null, times).toFixed(2) + ' s; deactivation -> signed out after ' + dtOut.toFixed(2) + ' s');
  stopAll(); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* the servers may still hold files */ }
  process.exit(Math.max.apply(null, times) <= 4 && dtOut <= 4 ? 0 : 1);
})().catch(function (e) { console.log('FAILED: ' + (e && e.stack || e)); stopAll(); process.exit(1); });
