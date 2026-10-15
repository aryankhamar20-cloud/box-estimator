#!/usr/bin/env node
/*
 * Self-test for tools/build-release.js (no dependencies).
 *
 *   node tools/build-release.selftest.js
 *
 * Builds small fake projects in the system temp folder and checks that the
 * release builder includes what it must, leaves out what it must, and REFUSES
 * the dangerous cases. Touches nothing in the repository, no network.
 */
'use strict';
var fs = require('fs');
var os = require('os');
var path = require('path');
var crypto = require('crypto');
var builder = require('./build-release.js');

var passed = 0, failed = 0;
function ok(cond, name) {
  if (cond) { passed++; console.log('  ok   ' + name); }
  else { failed++; console.log('  FAIL ' + name); }
}
function sha(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

var ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'be-selftest-'));
var n = 0;
function w(base, rel, text) {
  var f = path.join(base, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
}
/* a minimal good project */
function project(mut) {
  var d = path.join(ROOT, 'p' + (++n));
  w(d, 'index.html', '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Box Estimator</title>\n' +
    '<link rel="icon" href="data:image/svg+xml,%3Csvg%3E" type="image/svg+xml">\n' +
    '<link rel="stylesheet" href="css/styles.css?v=old">\n</head><body>\n' +
    '<script src="js/dev-seed.js"></script>\n<script src="js/app.js"></script>\n</body></html>\n');
  w(d, 'css/styles.css', 'body{margin:0}\n');
  w(d, 'js/app.js', 'var x = 1;\nfunction go(){ return x; }\n');
  w(d, 'js/dev-seed.js', 'window.DEV_SEED = {brands:[]};\n');
  w(d, 'js/app.test.js', 'throw new Error("tests are not shipped");\n');
  w(d, 'tests/t.js', 'x\n');
  w(d, 'docs/a.md', 'x\n');
  w(d, 'AUDIT.md', 'x\n');
  w(d, 'tools/check-handlers.js', 'x\n');
  if (mut) mut(d);
  return d;
}
function run(d, extra) {
  var o = { src: d, out: path.join(d, 'dist'), releaseId: 'T-1', quiet: true, allowDevHook: false, noGit: true, requireApi: false };      /* the fake projects have no API unless a case says so */
  Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; });
  return builder.build(o);
}
var GUARD = "<?php\nif (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }\n";
function has(res, text) { return res.errors.concat(res.warnings).some(function (e) { return e.indexOf(text) >= 0; }); }

console.log('build-release self-test');

/* 0. config.js (runtime config written by the deploy) is shipped when index.html loads it; a missing one is refused */
(function () {
  var d = project(function (d) {
    w(d, 'index.html', '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Box Estimator</title></head><body>\n<script src="config.js"></script>\n<script src="js/app.js"></script>\n</body></html>\n');
    w(d, 'config.js', 'window.ESTIMATOR_API = { base: "/api" };\n');
  });
  var r = run(d);
  ok(r.ok && r.files.indexOf('config.js') >= 0, 'config.js is in the release when index.html loads it');
  var html = fs.readFileSync(path.join(d, 'dist', 'index.html'), 'utf8');
  ok(/config\.js\?v=[0-9a-f]{10}/.test(html), 'config.js is cache-stamped');
  var d2 = project(function (d) { w(d, 'index.html', '<html><head></head><body><script src="config.js"></script></body></html>'); });
  ok(!run(d2).ok, 'index.html loading a config.js that is not there is refused');
  var d3 = project(function (d) {
    w(d, 'index.html', '<html><head></head><body><script src="config.js"></script></body></html>');
    w(d, 'config.js', 'window.ESTIMATOR_API = { base: "http://127.0.0.1:8816/api" };\n');
  });
  ok(!run(d3).ok, 'a local address inside config.js is refused');
})();


/* 1. clean project builds */
(function () {
  var d = project();
  var r = run(d);
  ok(r.ok, 'clean project builds');
  var dist = path.join(d, 'dist');
  var list = r.files;
  ok(list.indexOf('js/dev-seed.js') < 0 && !fs.existsSync(path.join(dist, 'js/dev-seed.js')), 'dev-seed.js is not in the release');
  ok(list.indexOf('js/app.test.js') < 0, '*.test.js is not in the release');
  ok(!fs.existsSync(path.join(dist, 'tests')) && !fs.existsSync(path.join(dist, 'docs')) && !fs.existsSync(path.join(dist, 'tools')) && !fs.existsSync(path.join(dist, 'AUDIT.md')), 'tests/ docs/ tools/ AUDIT.md are not in the release');
  var html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  ok(html.indexOf('dev-seed') < 0, 'dev-seed script tag removed from release index.html');
  var appHash = sha(fs.readFileSync(path.join(dist, 'js/app.js'))).slice(0, 10);
  ok(html.indexOf('js/app.js?v=' + appHash) >= 0, 'js/app.js stamped with the first 10 hex of its sha256');
  ok(html.indexOf('css/styles.css?v=old') < 0 && /css\/styles\.css\?v=[0-9a-f]{10}/.test(html), 'an old ?v= is replaced, not doubled');
  ok(html.indexOf('data:image/svg+xml,%3Csvg%3E') >= 0, 'data: URLs are left alone');
  ok(html.indexOf('<meta name="release" content="T-1">') >= 0, 'release meta tag added');
  var man = fs.readFileSync(path.join(dist, 'MANIFEST.txt'), 'utf8').split('\n').filter(function (l) { return l && l.charAt(0) !== '#'; });
  var allMatch = man.length === list.length && man.every(function (l) {
    var m = /^([0-9a-f]{64})\s+(\d+)\s+(.+)$/.exec(l);
    return m && sha(fs.readFileSync(path.join(dist, m[3]))) === m[1] && fs.statSync(path.join(dist, m[3])).size === +m[2];
  });
  ok(allMatch, 'MANIFEST.txt has the right sha256 and size for every file');
  ok(fs.readFileSync(path.join(dist, '.gitignore'), 'utf8').trim() === '*', 'dist/ ignores itself in git');
  var v = JSON.parse(fs.readFileSync(path.join(dist, 'version.json'), 'utf8'));
  ok(v.release === 'T-1' && v.app === 'box-estimator', 'version.json written');
  /* a second build with the same id gives identical file hashes (deterministic) */
  var before = man.join('\n');
  run(d);
  var after = fs.readFileSync(path.join(dist, 'MANIFEST.txt'), 'utf8').split('\n').filter(function (l) { return l && l.charAt(0) !== '#'; });
  /* version.json holds a timestamp, so compare every line except that one */
  var strip = function (a) { return a.filter(function (l) { return l.indexOf('version.json') < 0; }).join('\n'); };
  ok(strip(after) === strip(before.split('\n')), 'rebuild gives identical hashes');
})();

/* 2. dev hook in code */
(function () {
  var d = project(function (d) {
    w(d, 'js/app.js', 'function seed(){\n  var h = location.hostname;\n  if ((h === "localhost" || h === "127.0.0.1") && window.DEV_SEED) { x = window.DEV_SEED; }\n}\n');
  });
  var r = run(d);
  ok(!r.ok && has(r, 'seed hook'), 'dev-seed hook in app.js is refused');
  var r2 = run(d, { allowDevHook: true });
  ok(r2.ok && has(r2, 'allowed only because of --allow-dev-hook'), '--allow-dev-hook turns the refusal into a warning');
  /* comments that merely mention the file are fine */
  var d3 = project(function (d) { w(d, 'js/app.js', '// sample data lives in js/dev-seed.js (local only)\nvar a = 1;\n'); });
  ok(run(d3).ok, 'a comment that mentions dev-seed.js is not a hook');
})();

/* 3. stray localhost */
(function () {
  var d = project(function (d) { w(d, 'js/app.js', 'var API = "http://localhost:3000/api";\n'); });
  var r = run(d);
  ok(!r.ok && has(r, 'Hard-coded local address'), 'hard-coded localhost API address is refused');
})();

/* 4. secrets */
(function () {
  var d = project(function (d) { w(d, 'js/app.js', 'var k = "service_role";\n'); });
  ok(!run(d).ok, 'service_role in a browser file is refused');
  var d2 = project(function (d) { w(d, 'js/app.js', 'var k = "sb_secret_abcdefghijklmnop";\n'); });
  ok(!run(d2).ok, 'sb_secret_ key is refused');
  var jwt = 'eyJ' + 'a'.repeat(30) + '.eyJ' + 'b'.repeat(30) + '.' + 'c'.repeat(20);
  var d3 = project(function (d) { w(d, 'js/app.js', 'var k = "' + jwt + '";\n'); });
  ok(!run(d3).ok, 'a JWT literal is refused');
  var d4 = project(function (d) { w(d, 'api/index.php', '<?php // x\n'); w(d, 'api/mysolar-config.php', '<?php return [];\n'); });
  ok(!run(d4).ok, 'mysolar-config.php inside api/ is refused');
  var d5 = project(function (d) { w(d, 'api/index.php', '<?php echo 1;\n'); w(d, 'api/lib/Http.php', GUARD + '// lib\n'); });
  var r5 = run(d5);
  ok(r5.ok && r5.files.indexOf('api/index.php') >= 0 && r5.files.indexOf('api/lib/Http.php') >= 0, 'api/*.php files are shipped (Phase 3)');
  var d6 = project(function (d) { w(d, 'js/data.sql', 'select 1;\n'); });
  ok(!run(d6).ok, 'a .sql file inside js/ is refused (it would be public)');
})();

/* 4b. the PHP API in a release (Phase 3 hardening) */
(function () {
  function api(extra) {
    return project(function (d) {
      w(d, 'index.html', '<html><head></head><body><script src="config.js"></script><script src="js/app.js"></script></body></html>');
      w(d, 'config.js', '/* dev copy: comment only */\n');
      w(d, 'api/index.php', "<?php\ndefine('ESTIMATOR_APP', true);\n");
      w(d, 'api/lib/Session.php', GUARD + '// session\n');
      w(d, 'api/routes/auth.php', GUARD + '// auth\n');
      w(d, 'api/tests/leak_test.php', '<?php // never shipped\n');
      w(d, 'estimator-config.php.example', "<?php return ['SUPABASE_URL' => 'https://YOUR-PROJECT.supabase.co'];\n");
      w(d, 'estimator-config.php', "<?php return ['SUPABASE_URL' => 'x'];\n");
      if (extra) extra(d);
    });
  }
  var d = api();
  var r = run(d, { requireApi: true });
  ok(r.ok, 'a release with the API builds: ' + r.errors.join('; '));
  ok(['api/index.php', 'api/lib/Session.php', 'api/routes/auth.php'].every(function (f) { return r.files.indexOf(f) >= 0; }), 'all api/*.php files are in the release');
  ok(!r.files.some(function (f) { return /api\/tests\/|leak_test/.test(f); }), 'api tests are not in the release');
  ok(!r.files.some(function (f) { return /estimator-config/.test(f); }) && !fs.existsSync(path.join(d, 'dist', 'estimator-config.php')) && !fs.existsSync(path.join(d, 'dist', 'estimator-config.php.example')),
    'neither estimator-config.php nor the .example documentation file is in the release');
  var cfg = fs.readFileSync(path.join(d, 'dist', 'config.js'), 'utf8');
  ok(/window\.ESTIMATOR_API = '\/api';/.test(cfg) && !/localhost|127\.0\.0\.1/.test(cfg), "config.js of the release says window.ESTIMATOR_API = '/api'");
  var html = fs.readFileSync(path.join(d, 'dist', 'index.html'), 'utf8');
  var cfgHash = sha(fs.readFileSync(path.join(d, 'dist', 'config.js'))).slice(0, 10);
  ok(html.indexOf('config.js?v=' + cfgHash) >= 0, 'the stamp of config.js is the hash of the file that is shipped');
  var man = fs.readFileSync(path.join(d, 'dist', 'MANIFEST.txt'), 'utf8');
  ok(/api\/index\.php/.test(man) && !/estimator-config/.test(man), 'MANIFEST.txt lists api/ and no config file');

  var none = project(function (d) { w(d, 'js/app.js', 'var a = 1;\n'); });
  var rn = run(none, { requireApi: true });
  ok(!rn.ok && has(rn, 'api/index.php'), 'a release without api/index.php is refused');
  var naked = api(function (d) { w(d, 'api/lib/Stray.php', '<?php echo "reachable by URL";\n'); });
  var rs = run(naked, { requireApi: true });
  ok(!rs.ok && has(rs, 'ESTIMATOR_APP guard'), 'an api/ file without the ESTIMATOR_APP guard is refused');
  var inside = api(function (d) { w(d, 'api/estimator-config.php', "<?php return ['SUPABASE_SERVICE_KEY' => 'x'];\n"); });
  var ri = run(inside, { requireApi: true });
  ok(!ri.ok && has(ri, 'Forbidden file'), 'estimator-config.php inside api/ is refused');
  var key = api(function (d) { w(d, 'api/lib/Keys.php', GUARD + "$k = 'eyJ" + 'a'.repeat(30) + ".eyJ" + 'b'.repeat(30) + "." + 'c'.repeat(20) + "';\n"); });
  ok(!run(key, { requireApi: true }).ok, 'a JWT literal inside a PHP file is refused');
  var loc = api(function (d) { w(d, 'api/lib/Dev.php', GUARD + "$u = 'http://127.0.0.1:54321';\n"); });
  ok(!run(loc, { requireApi: true }).ok, 'a local address inside a PHP file is refused');
  var cfg2 = project(function (d) {
    w(d, 'index.html', '<html><head></head><body><script src="config.js"></script></body></html>');
    w(d, 'config.js', 'window.ESTIMATOR_API = { base: "/api" };\n');
  });
  ok(/window\.ESTIMATOR_API = '\/api';/.test((function () { run(cfg2); return fs.readFileSync(path.join(cfg2, 'dist', 'config.js'), 'utf8'); })()), 'the release config.js replaces whatever the repository copy says');
})();

/* 5. integrity */
(function () {
  var d = project(function (d) { fs.unlinkSync(path.join(d, 'css/styles.css')); });
  var r = run(d);
  ok(!r.ok && has(r, 'css/styles.css'), 'index.html pointing at a missing file is refused');
  var d2 = project(function (d) { fs.unlinkSync(path.join(d, 'index.html')); });
  ok(!run(d2).ok, 'missing index.html is refused');
  var d3 = project(function (d) {
    w(d, 'index.html', '<html><head></head><body><script src="js/app.js"></script><script src="js/app.test.js"></script></body></html>');
  });
  ok(!run(d3).ok, 'index.html pointing at an excluded test file is refused');
})();

/* 6. will not empty a random folder */
(function () {
  var d = project();
  var other = path.join(d, 'precious');
  w(other, 'keep.txt', 'do not delete');
  var r = run(d, { out: other });
  ok(!r.ok && fs.existsSync(path.join(other, 'keep.txt')), 'refuses to empty an output folder that is not dist/ and has no MANIFEST.txt');
  var r2 = run(d, { out: d });
  ok(!r2.ok, 'refuses --out equal to the source folder');
})();

fs.rmSync(ROOT, { recursive: true, force: true });
console.log('');
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
