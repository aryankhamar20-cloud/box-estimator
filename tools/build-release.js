#!/usr/bin/env node
/*
 * Box Estimator - release builder (no dependencies, Node 14+).     DRAFT
 *
 *   node tools/build-release.js [--out dist] [--src .] [--release-id ID]
 *                               [--allow-dev-hook] [--no-api] [--quiet]
 *
 * Builds the folder that is uploaded to the server from the repository:
 *   - copies ONLY a whitelist: index.html, css/, js/, (icons/ img/ images/ fonts/
 *     assets/), api/ (*.php: the PHP API, required; api/tests and any estimator-config*.php never) and a few root files (favicon, robots)
 *   - the "Demo & instructions" page: manual.html (built by tools/build-manual.js) goes out with ONLY the demo pictures it names
 *     (docs/assets/gifs/<id>.gif|jpg -> demos/<id>.gif|jpg, because the server refuses /docs/); its references are rewritten to
 *     demos/<file>?v=<hash> and its css/js links are stamped like index.html's; a missing picture is a refusal
 *   - writes the release's config.js:  window.ESTIMATOR_API = '/api';   (the page talks to its own /api, same origin)
 *   - refuses an api/ file that can be executed directly (no ESTIMATOR_APP guard) and a release without api/index.php (--no-api for the self-test)
 *   - estimator-config.php.example is documentation for the owner and stays OUT of the release (it lives next to the config on the server, not in the web root)
 *   - leaves out js/dev-seed.js, *.test.js, source maps, hidden files, and
 *     everything else (tests/ tools/ docs/ reference/ deploy/ AUDIT.md ...)
 *   - removes the <script src="js/dev-seed.js"> tag from the copied index.html
 *   - REFUSES (exit 1) when the release would contain: a server config file,
 *     a key (service_role / sb_secret_ / JWT / private key) in a browser file,
 *     any reference to the dev seed or a localhost seed hook in code, a
 *     hard-coded localhost / 127.0.0.1 address outside that hook, or an
 *     index.html that points at a file that is not in the release
 *   - stamps every local <script src> / <link href> in index.html with
 *     ?v=<first 10 hex of the file's sha256>  (cache busting)
 *   - writes dist/version.json, dist/MANIFEST.txt (sha256 + size per file)
 *     and prints a size report
 *
 * --allow-dev-hook : a guarded "if localhost then load DEV_SEED" hook that is
 *   still in js/app.js is reported as a WARNING instead of a refusal. The
 *   deploy script uses this flag in --dry-run only; a real deploy refuses
 *   until the hook is deleted from the code.
 *
 * Exit codes: 0 = release built, 1 = refused (problems listed), 2 = bad usage.
 * Nothing here talks to a network or a server.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');
var zlib = require('zlib');
var cp = require('child_process');

/* ------------------------------------------------------------------ */
/* Rules (edit here, nowhere else)                                      */
/* ------------------------------------------------------------------ */
var INCLUDE_DIRS = ['css', 'js', 'icons', 'img', 'images', 'fonts', 'assets', 'api'];
var INCLUDE_ROOT_FILES = ['index.html', 'manual.html', 'config.js', 'favicon.ico', 'robots.txt', 'manifest.webmanifest', 'site.webmanifest', 'apple-touch-icon.png'];
var REQUIRED_FILES = ['index.html'];
var REQUIRED_API_FILES = ['api/index.php'];
/* the demo pictures of manual.html: where they live in the repository, where they go in the release, and what may be named */
var DEMO_SRC_DIR = 'docs/assets/gifs';
var DEMO_OUT_DIR = 'demos';
var DEMO_REF = /docs\/assets\/gifs\/([A-Za-z0-9][A-Za-z0-9_.-]*\.(?:gif|jpg))/g;
var DEMO_BIG = 4 * 1024 * 1024;       /* a GIF larger than this is allowed but reported (the aim is under 1.5 MB each) */
/* config.js of a release: the dev copy in the repository only explains itself in a comment */
var RELEASE_CONFIG_JS = "/* Box Estimator runtime configuration. Written by tools/build-release.js for a release: the page talks to its own /api\n * (same origin, HttpOnly session cookie). No keys, passwords or user data belong in this file: it is public. */\nwindow.ESTIMATOR_API = '/api';\n";
var ALLOWED_EXT = ['.html', '.css', '.js', '.json', '.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.woff', '.woff2', '.ttf', '.txt', '.webmanifest'];
var ALLOWED_EXT_API = ['.php'];                       /* only below api/ */
var EXCLUDE_NAME = /^(dev-seed\.js|dev-hooks\.js|.*\.(test|spec)\.js|.*\.map|.*\.bak|.*\.orig|.*\.swp|.*\.md|thumbs\.db)$/i;
var EXCLUDE_DIR = /(^|\/)(tests?|__tests__|node_modules|\.git|\.claude|docs?)(\/|$)/i;
/* never allowed to be inside a release, wherever they are */
var FORBIDDEN_FILE = /(^|\/)(mysolar-config(\..*)?\.php|estimator-config(\..*)?\.php|config\.local\.php|\.env(\..*)?|.*\.pem|.*\.key|id_rsa.*|.*\.sql|.*\.sh)$/i;
var TEXT_EXT = ['.html', '.css', '.js', '.json', '.svg', '.php', '.txt', '.webmanifest'];

/* things that must never be in a file the browser downloads */
var BROWSER_SECRETS = [
  [/service_role/i, 'the word "service_role" (a Supabase privileged key name)'],
  [/sb_secret_[A-Za-z0-9_-]{8,}/, 'an sb_secret_ key'],
  [/SUPABASE_SERVICE/i, 'SUPABASE_SERVICE (server config key name)']
];
/* ... and in any file, PHP included */
var ANY_SECRETS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key block'],
  [/eyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/, 'a JWT / API key literal']
];
var DEV_TOKENS = /DEV_SEED|dev-seed|ms_dev_seed_off|_applyDevSeed/;
var LOCAL_ADDR = /(^|[^A-Za-z0-9_.-])(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?![A-Za-z0-9_-])/;
var HOOK_WINDOW = 14;      /* a localhost line within this many lines of a dev token belongs to the hook */

/* ------------------------------------------------------------------ */
/* Small helpers                                                        */
/* ------------------------------------------------------------------ */
function parseArgs(argv) {
  var a = { out: 'dist', src: '.', releaseId: '', allowDevHook: false, quiet: false, requireApi: true };
  for (var i = 2; i < argv.length; i++) {
    var k = argv[i];
    if (k === '--out') a.out = argv[++i];
    else if (k === '--src') a.src = argv[++i];
    else if (k === '--release-id') a.releaseId = argv[++i];
    else if (k === '--allow-dev-hook') a.allowDevHook = true;
    else if (k === '--quiet') a.quiet = true;
    else if (k === '--no-api') a.requireApi = false;
    else if (k === '-h' || k === '--help') { a.help = true; }
    else { console.error('Unknown option: ' + k); process.exit(2); }
  }
  if (!a.out || !a.src) { console.error('--out / --src need a value'); process.exit(2); }
  return a;
}
function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function posix(p) { return p.split(path.sep).join('/'); }
function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
function lpad(s, n) { s = String(s); while (s.length < n) s = ' ' + s; return s; }
function fmtBytes(n) { return n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB'; }
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function stampNow(d) {
  return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds());
}
var NO_GIT = false;          /* the self-test sets this: spawning git is slow on Windows */
function git(args, cwd) {
  if (NO_GIT) return '';
  try { return cp.execFileSync('git', args, { cwd: cwd, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); }
  catch (e) { return ''; }
}
function isCommentLine(line) {
  var t = line.trim();
  return t.indexOf('//') === 0 || t.indexOf('/*') === 0 || t.indexOf('*') === 0 || t.indexOf('<!--') === 0 || t.indexOf('#') === 0;
}
function walk(dir, base, out) {
  var names = fs.readdirSync(dir).sort();
  names.forEach(function (n) {
    if (n === '.git' || n === 'node_modules') return;      /* never walked, never reported */
    var full = path.join(dir, n);
    var rel = posix(path.relative(base, full));
    var st = fs.lstatSync(full);
    if (st.isSymbolicLink()) { out.symlinks.push(rel); return; }
    if (st.isDirectory()) walk(full, base, out);
    else out.files.push(rel);
  });
}

/* ------------------------------------------------------------------ */
/* Main build, exported so the self-test can call it in-process         */
/* ------------------------------------------------------------------ */
function build(opts) {
  NO_GIT = !!opts.noGit;
  var log = opts.quiet ? function () {} : function (s) { console.log(s === undefined ? '' : s); };
  var SRC = path.resolve(opts.src);
  var OUT = path.resolve(opts.out);
  var errors = [], warnings = [];
  function err(m) { errors.push(m); }
  function warn(m) { warnings.push(m); }

  if (!fs.existsSync(path.join(SRC, 'index.html'))) {
    return { ok: false, errors: ['index.html not found in ' + SRC], warnings: [] };
  }
  if (OUT === SRC || SRC.indexOf(OUT + path.sep) === 0) {
    return { ok: false, errors: ['--out must not be the source folder or one of its parents'], warnings: [] };
  }

  /* ---- 1. choose files ---- */
  var all = { files: [], symlinks: [] };
  walk(SRC, SRC, all);
  var chosen = [], skippedTop = {}, skippedIn = [];
  all.files.forEach(function (rel) {
    var top = rel.split('/')[0];
    var isRoot = rel.indexOf('/') < 0;
    var name = rel.split('/').pop();
    var ext = path.extname(name).toLowerCase();
    var inDir = INCLUDE_DIRS.indexOf(top) >= 0 && !isRoot;
    var inclRoot = isRoot && INCLUDE_ROOT_FILES.indexOf(name) >= 0;
    /* files that must never travel get an error even if "outside" the whitelist
       but inside a whitelisted place */
    if ((inDir || inclRoot) && FORBIDDEN_FILE.test(rel)) { err('Forbidden file would be in the release: ' + rel); return; }
    if (!inDir && !inclRoot) { if (top === 'dist') return; skippedTop[isRoot ? '(root files)' : top + '/'] = (skippedTop[isRoot ? '(root files)' : top + '/'] || 0) + 1; return; }
    if (EXCLUDE_DIR.test(rel) || (name.charAt(0) === '.') || EXCLUDE_NAME.test(name)) { skippedIn.push(rel); return; }
    var allowed = ALLOWED_EXT.indexOf(ext) >= 0 || (top === 'api' && ALLOWED_EXT_API.indexOf(ext) >= 0);
    if (!allowed) { skippedIn.push(rel + '  (extension ' + (ext || 'none') + ' not allowed)'); return; }
    chosen.push(rel);
  });
  all.symlinks.forEach(function (s) {
    var top = s.split('/')[0];
    if (INCLUDE_DIRS.indexOf(top) >= 0 || INCLUDE_ROOT_FILES.indexOf(s) >= 0) err('Symbolic link inside a release folder is not allowed: ' + s);
  });
  REQUIRED_FILES.forEach(function (f) { if (chosen.indexOf(f) < 0) err('Required file missing: ' + f); });
  if (opts.requireApi !== false) REQUIRED_API_FILES.forEach(function (f) { if (chosen.indexOf(f) < 0) err('Required file missing: ' + f + ' (the release needs the PHP API; --no-api only for the self-test)'); });
  if (errors.length) return { ok: false, errors: errors, warnings: warnings };

  /* ---- 2. read, transform index.html, scan ---- */
  var data = {};            /* rel -> Buffer to write */
  chosen.forEach(function (rel) { data[rel] = fs.readFileSync(path.join(SRC, rel)); });
  /* every api/ file but the front controller must refuse to run when reached directly (the guard line of each file) */
  chosen.forEach(function (rel) {
    if (rel.indexOf('api/') !== 0 || rel === 'api/index.php' || path.extname(rel).toLowerCase() !== '.php') return;
    if (!/defined\(\s*['"]ESTIMATOR_APP['"]\s*\)/.test(data[rel].toString('utf8'))) err(rel + ': no ESTIMATOR_APP guard, so it could be run directly by its URL');
  });
  if (errors.length) return { ok: false, errors: errors, warnings: warnings };

  var removedSeedTag = false;
  var html = data['index.html'].toString('utf8');
  var seedTag = /[ \t]*<script\b[^>]*\bsrc\s*=\s*["'][^"']*dev-(?:seed|hooks)\.js[^"']*["'][^>]*>\s*<\/script>[ \t]*(\r?\n)?/gi;
  if (seedTag.test(html)) { html = html.replace(seedTag, ''); removedSeedTag = true; }

  /* stamp ?v= on local assets (done after scan so hashes are of final bytes) */
  var refRe = /(<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*)(["'])([^"']+)\2/gi;
  var refs = [];
  function localRef(u) { return !/^([a-z][a-z0-9+.-]*:|\/\/|#|data:)/i.test(u); }
  var m;
  while ((m = refRe.exec(html)) !== null) {
    if (localRef(m[3])) refs.push(m[3].split('?')[0].split('#')[0]);
  }
  refs.forEach(function (r) {
    var rr = r.replace(/^\.\//, '');
    if (!data[rr]) err('index.html refers to "' + r + '" but it is not in the release (missing, or excluded on purpose)');
  });
  if (errors.length) return { ok: false, errors: errors, warnings: warnings };

  data['index.html'] = Buffer.from(html, 'utf8');

  /* the Demo & instructions page: only the pictures it names travel, into demos/ */
  var manualHtml = null, demoNames = [], demoBytes = 0;
  if (data['manual.html']) {
    manualHtml = data['manual.html'].toString('utf8');
    var dm, seenDemo = {};
    DEMO_REF.lastIndex = 0;
    while ((dm = DEMO_REF.exec(manualHtml)) !== null) {
      if (seenDemo[dm[1]]) continue;
      seenDemo[dm[1]] = true;
      var dsrc = path.join(SRC, DEMO_SRC_DIR, dm[1]);
      if (!fs.existsSync(dsrc) || !fs.statSync(dsrc).isFile()) { err('manual.html names ' + DEMO_SRC_DIR + '/' + dm[1] + ' but that file does not exist (run: node tools/build-manual.js, then commit the pictures)'); continue; }
      data[DEMO_OUT_DIR + '/' + dm[1]] = fs.readFileSync(dsrc);
      demoNames.push(dm[1]); demoBytes += data[DEMO_OUT_DIR + '/' + dm[1]].length;
      if (data[DEMO_OUT_DIR + '/' + dm[1]].length > DEMO_BIG) warn(DEMO_SRC_DIR + '/' + dm[1] + ' is ' + fmtBytes(data[DEMO_OUT_DIR + '/' + dm[1]].length) + ' (aim: under 1.5 MB per GIF)');
    }
    var mm;
    refRe.lastIndex = 0;
    while ((mm = refRe.exec(manualHtml)) !== null) {
      if (!/^([a-z][a-z0-9+.-]*:|\/\/|#|data:)/i.test(mm[3]) && !data[mm[3].split('?')[0].split('#')[0].replace(/^\.\//, '')]) err('manual.html refers to "' + mm[3] + '" but it is not in the release');
    }
  } else if (data['js/shell.js'] && /href="manual\.html"/.test(data['js/shell.js'].toString('utf8'))) {
    err('js/shell.js links to manual.html (the Demo & instructions menu item) but manual.html is not in the release (run: node tools/build-manual.js)');
  }
  if (errors.length) return { ok: false, errors: errors, warnings: warnings };

  /* scans */
  var hookRefs = [], strayLocal = [];
  var evalCount = 0, debuggerCount = 0;
  Object.keys(data).forEach(function (rel) {
    var ext = path.extname(rel).toLowerCase();
    if (TEXT_EXT.indexOf(ext) < 0) return;
    var text = data[rel].toString('utf8');
    var lines = text.split(/\r?\n/);
    var isPhp = ext === '.php';
    ANY_SECRETS.forEach(function (s) { if (s[0].test(text)) err(rel + ': contains ' + s[1]); });
    if (!isPhp) BROWSER_SECRETS.forEach(function (s) { if (s[0].test(text)) err(rel + ': contains ' + s[1] + ' (never ship to the browser)'); });
    var devLines = [], localLines = [];
    lines.forEach(function (ln, i) {
      if (isCommentLine(ln)) return;
      if (DEV_TOKENS.test(ln)) devLines.push(i + 1);
      if (LOCAL_ADDR.test(ln)) localLines.push(i + 1);
      if (ext === '.js') {
        if (/\beval\s*\(/.test(ln)) evalCount++;
        if (/^\s*debugger\s*;?\s*$/.test(ln)) debuggerCount++;
      }
    });
    devLines.forEach(function (n) { hookRefs.push(rel + ':' + n); });
    localLines.forEach(function (n) {
      var near = devLines.some(function (d) { return Math.abs(d - n) <= HOOK_WINDOW; });
      if (near) hookRefs.push(rel + ':' + n + ' (localhost check of the seed hook)');
      else strayLocal.push(rel + ':' + n);
    });
  });
  strayLocal.forEach(function (s) { err('Hard-coded local address (localhost / 127.0.0.1) in code: ' + s); });
  if (hookRefs.length) {
    var msg = 'The release still contains the dev-seed / localhost seed hook (' + hookRefs.length + ' line(s)): ' + hookRefs.slice(0, 8).join(', ') + (hookRefs.length > 8 ? ', ...' : '');
    if (opts.allowDevHook) warn(msg + ' -- allowed only because of --allow-dev-hook. Delete the hook (the _applyDevSeed code in js/app.js) before the real deploy.');
    else err(msg + '. Delete the hook from the code (js/dev-seed.js itself is never shipped).');
  }
  if (evalCount) warn('eval( appears ' + evalCount + ' time(s) in the JavaScript (AUDIT S3). The CSP (deploy/nginx/snippets) has no unsafe-eval, so that code would be blocked.');
  if (debuggerCount) warn('"debugger" statement found ' + debuggerCount + ' time(s).');
  if (errors.length) return { ok: false, errors: errors, warnings: warnings };

  /* the release's own config.js (after the scan above, which still looks at the file in the repository) */
  if (data['config.js']) data['config.js'] = Buffer.from(RELEASE_CONFIG_JS, 'utf8');

  /* ---- 3. stamp versions (hash of the final bytes of each referenced file) ---- */
  var hashOf = function (rel) { return sha256(data[rel]).slice(0, 10); };
  var stamped = [];
  html = html.replace(refRe, function (all2, pre, q, url) {
    if (!localRef(url)) return all2;
    var clean = url.split('#')[0].split('?')[0];
    var rel = clean.replace(/^\.\//, '');
    if (!data[rel]) return all2;
    var v = hashOf(rel);
    stamped.push(rel + ' -> ?v=' + v);
    return pre + q + clean + '?v=' + v + q;
  });
  /* manual.html: css/js/icon links stamped the same way, the demo pictures pointed at demos/<file>?v=<hash> (hash of the picture) */
  if (manualHtml !== null) {
    var mstamped = 0;
    var mh = manualHtml.replace(refRe, function (all2, pre, q, url) {
      if (!localRef(url)) return all2;
      var clean = url.split('#')[0].split('?')[0], rel = clean.replace(/^\.\//, '');
      if (!data[rel]) return all2;
      mstamped++;
      return pre + q + clean + '?v=' + hashOf(rel) + q;
    });
    mh = mh.replace(DEMO_REF, function (all2, name) { mstamped++; return DEMO_OUT_DIR + '/' + name + '?v=' + hashOf(DEMO_OUT_DIR + '/' + name); });
    if (/docs\//.test(mh)) return { ok: false, errors: ['manual.html still points into docs/ after the rewrite (the server refuses /docs/): ' + (/[^"'\s]*docs\/[^"'\s]*/.exec(mh) || [''])[0]], warnings: warnings };
    data['manual.html'] = Buffer.from(mh, 'utf8');
    stamped.push('manual.html: ' + mstamped + ' reference(s) stamped (css/js/icons and ' + demoNames.length + ' demo picture(s))');
  }
  var releaseId = opts.releaseId;
  if (!releaseId) {
    var sha = git(['rev-parse', '--short', 'HEAD'], SRC) || 'nogit';
    releaseId = stampNow(new Date()) + '-' + sha;
  }
  if (!/^[A-Za-z0-9._-]+$/.test(releaseId)) return { ok: false, errors: ['release id may contain only letters, digits . _ -'], warnings: warnings };
  /* a meta tag so a person (or a smoke check) can see which release is live */
  if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, '<meta name="release" content="' + releaseId + '">\n</head>');
  else warn('index.html has no </head>; release meta tag not added');
  data['index.html'] = Buffer.from(html, 'utf8');

  var commit = git(['rev-parse', 'HEAD'], SRC);
  var dirty = !!git(['status', '--porcelain', '--', 'index.html', 'css', 'js', 'api'], SRC);
  var builtAt = new Date().toISOString();
  var version = { app: 'box-estimator', release: releaseId, commit: commit || null, dirty: dirty, built_at: builtAt };
  data['version.json'] = Buffer.from(JSON.stringify(version) + '\n', 'utf8');

  /* ---- 4. write dist/ ---- */
  if (fs.existsSync(OUT)) {
    var existing = fs.readdirSync(OUT);
    if (existing.length && path.basename(OUT) !== 'dist' && existing.indexOf('MANIFEST.txt') < 0) {
      return { ok: false, errors: ['Refusing to empty "' + OUT + '": it is not called dist and has no MANIFEST.txt'], warnings: warnings };
    }
    fs.rmSync(OUT, { recursive: true, force: true });
  }
  fs.mkdirSync(OUT, { recursive: true });
  /* the output folder ignores itself, so a built release can never be committed by accident */
  fs.writeFileSync(path.join(OUT, '.gitignore'), '*' + String.fromCharCode(10));
  var rels = Object.keys(data).sort();
  rels.forEach(function (rel) {
    var dest = path.join(OUT, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, data[rel]);
  });

  /* ---- 5. manifest + report ---- */
  var totalRaw = 0, totalGz = 0, rows = [], mlines = [];
  rels.forEach(function (rel) {
    var buf = data[rel];
    var gz = zlib.gzipSync(buf, { level: 9 }).length;
    totalRaw += buf.length; totalGz += gz;
    rows.push([rel, buf.length, gz]);
    mlines.push(sha256(buf) + '  ' + lpad(buf.length, 9) + '  ' + rel);
  });
  var manifestBody = mlines.join('\n') + '\n';
  var manifest = [
    '# Box Estimator release manifest',
    '# release:  ' + releaseId,
    '# commit:   ' + (commit || '(no git)') + (dirty ? '  (WORKING TREE HAD UNCOMMITTED CHANGES)' : ''),
    '# built_at: ' + builtAt,
    '# files:    ' + rels.length + '   bytes: ' + totalRaw,
    '# content-hash (sha256 of the lines below): ' + sha256(Buffer.from(manifestBody, 'utf8')),
    '# format: sha256  size  path',
    manifestBody
  ].join('\n');
  fs.writeFileSync(path.join(OUT, 'MANIFEST.txt'), manifest);

  log('Box Estimator release builder');
  log('  source : ' + SRC);
  log('  output : ' + OUT);
  log('  release: ' + releaseId + (dirty ? '   [uncommitted changes in production files]' : ''));
  log('');
  log('Included (' + rels.length + ' files)');
  log('  ' + pad('file', 34) + lpad('raw', 11) + lpad('gzip', 11));
  rows.forEach(function (r) { log('  ' + pad(r[0], 34) + lpad(fmtBytes(r[1]), 11) + lpad(fmtBytes(r[2]), 11)); });
  log('  ' + pad('TOTAL', 34) + lpad(fmtBytes(totalRaw), 11) + lpad(fmtBytes(totalGz), 11));
  log('');
  if (manualHtml !== null) log('Demo & instructions: manual.html + ' + demoNames.length + ' picture(s) in ' + DEMO_OUT_DIR + '/ (' + fmtBytes(demoBytes) + ')');
  log('Left out');
  Object.keys(skippedTop).sort().forEach(function (k) { log('  ' + pad(k, 22) + skippedTop[k] + ' file(s)'); });
  skippedIn.forEach(function (s) { log('  ' + s); });
  if (removedSeedTag) log('  (removed the <script src="js/dev-seed.js"> tag from the release index.html)');
  log('');
  log('Cache-busting stamps in index.html');
  stamped.forEach(function (s) { log('  ' + s); });
  if (!stamped.length) log('  (none: index.html has no local script/link tags)');
  log('');
  warnings.forEach(function (w) { log('WARNING: ' + w); });
  if (warnings.length) log('');
  log('Release built: ' + path.relative(process.cwd(), OUT).split(path.sep).join('/') + '/  (MANIFEST.txt written)');

  return { ok: true, errors: [], warnings: warnings, releaseId: releaseId, files: rels, out: OUT, totalRaw: totalRaw, totalGz: totalGz, devHookAllowed: hookRefs.length > 0 && !!opts.allowDevHook };
}

module.exports = { build: build };

if (require.main === module) {
  var args = parseArgs(process.argv);
  if (args.help) {
    console.log('Usage: node tools/build-release.js [--out dist] [--src .] [--release-id ID] [--allow-dev-hook] [--quiet]');
    process.exit(0);
  }
  var res = build(args);
  if (!res.ok) {
    console.error('');
    console.error('RELEASE REFUSED:');
    res.errors.forEach(function (e) { console.error('  - ' + e); });
    res.warnings.forEach(function (w) { console.error('  (warning) ' + w); });
    process.exit(1);
  }
  process.exit(0);
}
