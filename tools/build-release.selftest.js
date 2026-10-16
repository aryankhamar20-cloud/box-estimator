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

/* 5b. the Demo & instructions page: manual.html + only the pictures it names, in demos/, references rewritten (the server refuses /docs/) */
(function () {
  var MANUAL = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Demo</title>\n' +
    '<link rel="stylesheet" href="css/manual.css?v=old"><script src="js/manual.js?v=old"></script></head><body>\n' +
    '<img class="demo-img" src="docs/assets/gifs/ch2-a.jpg" data-poster="docs/assets/gifs/ch2-a.jpg" data-gif="docs/assets/gifs/ch2-a.gif">\n' +
    '<img class="demo-img" src="docs/assets/gifs/ch2-a.jpg" data-poster="docs/assets/gifs/ch2-a.jpg" data-gif="docs/assets/gifs/ch2-a.gif">\n' +
    '<img src="docs/assets/gifs/ch3-b.jpg" data-gif="docs/assets/gifs/ch3-b.gif"></body></html>\n';
  function withManual(mut) {
    return project(function (d) {
      w(d, 'manual.html', MANUAL);
      w(d, 'css/manual.css', 'body{margin:0}\n');
      w(d, 'js/manual.js', '(function(){var x=1;return x;})();\n');
      ['ch2-a.gif', 'ch2-a.jpg', 'ch3-b.gif', 'ch3-b.jpg', 'ch9-unused.gif', 'ch9-unused.jpg'].forEach(function (f) { w(d, 'docs/assets/gifs/' + f, 'GIF89a-' + f); });
      w(d, 'docs/assets/gifs/ch2-a.md', 'the written steps stay in docs\n');
      w(d, 'docs/manual/00-about.md', '# About\n');
      if (mut) mut(d);
    });
  }
  var d = withManual();
  var r = run(d);
  ok(r.ok && r.files.indexOf('manual.html') >= 0, 'manual.html is in the release');
  ok(r.files.indexOf('css/manual.css') >= 0 && r.files.indexOf('js/manual.js') >= 0, 'css/manual.css and js/manual.js are in the release');
  ok(['demos/ch2-a.gif', 'demos/ch2-a.jpg', 'demos/ch3-b.gif', 'demos/ch3-b.jpg'].every(function (f) { return r.files.indexOf(f) >= 0; }), 'the pictures manual.html names are copied to demos/');
  ok(r.files.indexOf('demos/ch9-unused.gif') < 0 && r.files.indexOf('demos/ch9-unused.jpg') < 0, 'a picture that manual.html does not name is not shipped');
  ok(!r.files.some(function (f) { return /^docs\//.test(f) || /\.md$/.test(f); }), 'nothing from docs/ is shipped (no .md, no docs/assets path)');
  var mh = fs.readFileSync(path.join(d, 'dist', 'manual.html'), 'utf8');
  ok(!/docs\//.test(mh), 'the released manual.html has no docs/ path left');
  ok(/data-gif="demos\/ch2-a\.gif\?v=[0-9a-f]{10}"/.test(mh) && /src="demos\/ch2-a\.jpg\?v=[0-9a-f]{10}"/.test(mh) && /data-gif="demos\/ch3-b\.gif\?v=[0-9a-f]{10}"/.test(mh), 'every picture reference points at demos/<file>?v=<hash>');
  ok(/href="css\/manual\.css\?v=[0-9a-f]{10}"/.test(mh) && /src="js\/manual\.js\?v=[0-9a-f]{10}"/.test(mh), 'manual.html css and js links are cache-stamped');
  var h2a = /ch2-a\.gif\?v=([0-9a-f]{10})/.exec(mh)[1];
  ok(h2a === sha(fs.readFileSync(path.join(d, 'dist', 'demos', 'ch2-a.gif'))).slice(0, 10), 'the ?v= of a picture is the hash of its bytes');
  ok(fs.readFileSync(path.join(d, 'dist', 'demos', 'ch2-a.gif'), 'utf8') === 'GIF89a-ch2-a.gif', 'the picture bytes are copied unchanged');
  ok(/demos\/ch2-a\.gif/.test(fs.readFileSync(path.join(d, 'dist', 'MANIFEST.txt'), 'utf8')), 'the manifest lists the demo pictures');

  var gone = withManual(function (d) { fs.unlinkSync(path.join(d, 'docs/assets/gifs/ch3-b.gif')); });
  var rg = run(gone);
  ok(!rg.ok && has(rg, 'docs/assets/gifs/ch3-b.gif'), 'manual.html naming a picture that does not exist is refused');
  var nocss = withManual(function (d) { fs.unlinkSync(path.join(d, 'css/manual.css')); });
  ok(!run(nocss).ok && has(run(nocss), 'css/manual.css'), 'manual.html pointing at a missing css file is refused');
  var loc = withManual(function (d) { w(d, 'manual.html', MANUAL.replace('<title>Demo</title>', '<title>Demo</title><!-- http://localhost:8841 -->').replace('</body>', '<a href="http://127.0.0.1:8841/x">x</a></body>')); });
  ok(!run(loc).ok, 'a local address inside manual.html is refused');
  var key = withManual(function (d) { w(d, 'js/manual.js', 'var k = "SUPABASE_SERVICE_KEY";\n'); });
  ok(!run(key).ok, 'a key name inside js/manual.js is refused');
  var menu = project(function (d) { w(d, 'js/shell.js', 'var a = \'<a id="menuManual" href="manual.html" target="_blank" rel="noopener">Demo</a>\';\n'); });
  var rm = run(menu);
  ok(!rm.ok && has(rm, 'manual.html'), 'a menu item that links to manual.html is refused when manual.html is not in the release');
  var big = withManual(function (d) { w(d, 'docs/assets/gifs/ch3-b.gif', 'G'.repeat(5 * 1024 * 1024)); });
  var rb = run(big);
  ok(rb.ok && has(rb, 'ch3-b.gif'), 'a GIF over 4 MB is shipped with a warning');
  var plain = run(project());
  ok(plain.ok && plain.files.indexOf('manual.html') < 0 && !plain.files.some(function (f) { return /^demos\//.test(f); }), 'a project without manual.html builds as before (no demos/)');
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
