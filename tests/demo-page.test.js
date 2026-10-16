#!/usr/bin/env node
/* The "Demo & instructions" page (manual.html) and its menu item: see docs/GIF_GUIDE.md.   Run:   node tests/demo-page.test.js
   No server of the owner, no real data, no new npm package:
     - the builder (tools/build-manual.js --root <temp folder>) runs on a TEMPORARY set: two tiny fake GIFs made with Pillow, two small chapters
       (nothing of this is committed; the real docs/manual and docs/assets/gifs are not touched)
     - the page is served by a small static server inside this test with the LIVE Content-Security-Policy header taken from
       deploy/nginx/snippets/estimator-security-headers.conf, so an inline script or a blocked image would show up as a console error
     - the menu item is checked in the real app, signed in against tools/mock-api.js (fictional data, in memory) on port 8841
   Browser checks need puppeteer-core (taken from the Sales & CRM Hub copy, like tools/gifs/lib.js) and Chrome; without them they are skipped
   with a NOTE. The browser is started in its own headless profile and closed by this test; nothing else is touched. */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { spawnSync, spawn } = require('child_process');
const REPO = path.resolve(__dirname, '..');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const MOCK_PORT = +(process.env.MOCK_PORT || 8841);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0, passes = 0;
const check = (n, ok, extra) => { console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (extra ? '  ' + extra : '')); if (ok) passes++; else fails++; };
setTimeout(() => { console.log('demo-page.test.js: TIMED OUT after 300 s'); process.exit(1); }, 300000).unref();

let puppeteer = null;
try { puppeteer = require('puppeteer-core'); } catch (e) { try { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); } catch (e2) { puppeteer = null; } }

/* ---------- 1. a temporary set: 2 fake GIFs, 3 chapters ---------- */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-page-'));
const ID1 = 'ch2-sign-in-and-home', ID2 = 'ch5-new-estimate', ID_GONE = 'ch5-save-print-and-status';
const w = (rel, text) => { const f = path.join(TMP, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
w('docs/manual/00-about.md', '# About this page\n\nHow to use it.\n\n## Open it\n\nClick your name.\n\nTip: keep it open in a tab.\n');
w('docs/manual/02-start.md', '# Getting started\n\n## Sign in\n\nType your e-mail.\n\n<!-- gif:' + ID1 + ' -->\n\nMore text after the demo. [A link](https://example.com/x)\n');
w('docs/manual/05-estimates.md', '# Estimates\n\n## New estimate\n\nText.\n\n<!-- gif:' + ID2 + ' -->\n\n## Save\n\n<!-- gif:' + ID_GONE + ' -->\n\nAfter the missing one.\n');
w('docs/assets/gifs/' + ID1 + '.md', '# Sign in and look around\n\nWhat you will learn: how to sign in and read the home screen.\n\n1. Type your **e-mail** and password.\n2. Press **Sign in**.\n\n## Tips\n\n- Use the show button to check the password.\n\n## Who can do this\n\nAdmin, Manager and User.\n\n## If something looks different\n\n- A smaller menu means a smaller role.\n');
/* the second GIF has NO .md on purpose: it is shown without the written box and the build warns */
w('mkgif.py', 'import sys\nfrom PIL import Image, ImageDraw\nfor path, c in ((sys.argv[1], (200, 60, 60)), (sys.argv[2], (60, 60, 200))):\n    fr = []\n    for k in range(3):\n        im = Image.new("RGB", (320, 180), c)\n        ImageDraw.Draw(im).rectangle([20 + k * 60, 40, 80 + k * 60, 120], fill=(250, 250, 250))\n        fr.append(im)\n    fr[0].save(path, save_all=True, append_images=fr[1:], duration=200, loop=0)\n');
let mk = spawnSync('python', [path.join(TMP, 'mkgif.py'), path.join(TMP, 'docs/assets/gifs/' + ID1 + '.gif'), path.join(TMP, 'docs/assets/gifs/' + ID2 + '.gif')], { encoding: 'utf8' });
if (mk.status !== 0) mk = spawnSync('python3', [path.join(TMP, 'mkgif.py'), path.join(TMP, 'docs/assets/gifs/' + ID1 + '.gif'), path.join(TMP, 'docs/assets/gifs/' + ID2 + '.gif')], { encoding: 'utf8' });
check('Pillow made the two fake GIFs', mk.status === 0 && fs.existsSync(path.join(TMP, 'docs/assets/gifs/' + ID2 + '.gif')), (mk.stderr || '').slice(0, 160));

/* ---------- 2. the build ---------- */
const bld = spawnSync('node', [path.join(REPO, 'tools/build-manual.js'), '--root', TMP], { encoding: 'utf8' });
const say = (bld.stdout || '') + (bld.stderr || '');
check('the build succeeds on the temporary set', bld.status === 0 && /MANUAL OK/.test(say), say.split('\n').pop().slice(0, 120));
const pageSrc = fs.existsSync(path.join(TMP, 'manual.html')) ? fs.readFileSync(path.join(TMP, 'manual.html'), 'utf8') : '';
check('a missing GIF is skipped with a warning, never a failure', /WARNING: .*demo GIF\(s\) not found.*skipped/.test(say) && /ch5-save-print-and-status/.test(say) && /no ch5-save-print-and-status\.gif/.test(say));
check('a GIF without its text file warns and a GIF is made a poster', new RegExp('WARNING: ' + ID2 + '\\.md is missing').test(say) && fs.existsSync(path.join(TMP, 'docs/assets/gifs/' + ID1 + '.jpg')) && fs.existsSync(path.join(TMP, 'docs/assets/gifs/' + ID2 + '.jpg')));
check('every marker line is resolved (no "<!-- gif:" left in the page)', pageSrc.length > 0 && !/<!--\s*(gif|gallery|demo-intro)/.test(pageSrc) && !/&lt;!--\s*gif/.test(pageSrc));
check('the page is made of files only: one <script src>, no inline script, no on...= attribute, no javascript: link', (pageSrc.match(/<script\b/g) || []).length === 1 && /<script src="js\/manual\.js\?v=[0-9a-f]{8}"><\/script>/.test(pageSrc) && !/<[a-z][^>]*\son[a-z]+\s*=/i.test(pageSrc) && !/javascript:/i.test(pageSrc));
check('the written box has steps, tips, role chips and the "if it looks different" note', /<ol class="steps"><li>Type your <strong>e-mail<\/strong>/.test(pageSrc) && /Use the show button/.test(pageSrc) && /<span class="chip">Admin<\/span><span class="chip">Manager<\/span><span class="chip">User<\/span>/.test(pageSrc) && /A smaller menu means a smaller role/.test(pageSrc));
check('an outside link opens in a new tab with noopener', /<a href="https:\/\/example\.com\/x" target="_blank" rel="noopener noreferrer">/.test(pageSrc));
/* a chapter that tries to put a script in the page makes the build refuse */
w('docs/manual/09-bad.md', '# Bad chapter\n\n<script>alert(1)</script>\n');
const bad = spawnSync('node', [path.join(REPO, 'tools/build-manual.js'), '--root', TMP, '--out', path.join(TMP, 'bad.html')], { encoding: 'utf8' });
check('a chapter with an inline <script> makes the build refuse (the live CSP would block it)', bad.status === 1 && /BUILD REFUSED/.test(bad.stderr) && !fs.existsSync(path.join(TMP, 'bad.html')));
fs.unlinkSync(path.join(TMP, 'docs/manual/09-bad.md'));

/* ---------- 3. the committed page and the live CSP ---------- */
const cspConf = fs.readFileSync(path.join(REPO, 'deploy/nginx/snippets/estimator-security-headers.conf'), 'utf8');
const CSP = (/add_header Content-Security-Policy "([^"]+)"/.exec(cspConf) || [])[1];
check('the live Content-Security-Policy is found (no unsafe-inline for scripts, img-src self data: blob:)', !!CSP && /script-src 'self' 'sha256-/.test(CSP) && !/(^|; )script-src [^;]*unsafe-inline/.test(CSP) && /img-src 'self' data: blob:/.test(CSP));
const real = fs.existsSync(path.join(REPO, 'manual.html')) ? fs.readFileSync(path.join(REPO, 'manual.html'), 'utf8') : '';
check('the committed manual.html exists, has no inline script and no leftover marker', real.length > 1000 && (real.match(/<script\b/g) || []).length === 1 && !/<[a-z][^>]*\son[a-z]+\s*=/i.test(real) && !/<!--\s*(gif|gallery)/.test(real));
const sha1 = f => require('crypto').createHash('sha1').update(fs.readFileSync(path.join(REPO, f))).digest('hex').slice(0, 8);
const stale = ['css/odoo-tokens.css', 'css/manual.css', 'js/manual.js'].filter(f => real.indexOf(f + '?v=' + sha1(f)) < 0);
check('the committed manual.html carries the current ?v= stamps of its css/js (else run: node tools/build-manual.js)', !stale.length, stale.join(', '));
const jsText = fs.readFileSync(path.join(REPO, 'js/manual.js'), 'utf8');
check('js/manual.js uses no eval / new Function / document.write / fetch (it calls no API)', !/\beval\s*\(|new Function|document\.write|\bfetch\s*\(|XMLHttpRequest/.test(jsText));
const shellJs = fs.readFileSync(path.join(REPO, 'js/shell.js'), 'utf8');
check('the user menu has the item as a plain link: manual.html, new tab, rel=noopener, before every other item', /<a id="menuManual" class="dd-item" role="menuitem" href="manual\.html" target="_blank" rel="noopener"[^>]*>Demo &amp; instructions<\/a>/.test(shellJs) && shellJs.indexOf('id="menuManual"') < shellJs.indexOf('onclick="showHowTo()"'));

/* ---------- 4. browser checks ---------- */
function startServer() {
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.gif': 'image/gif', '.jpg': 'image/jpeg' };
  const gifRequests = [];
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname); if (p === '/') p = '/manual.html';
    if (/\.gif$/i.test(p)) gifRequests.push(p);
    /* the page and the pictures come from the temporary set; css / js / icons from the repository */
    const fromTmp = p === '/manual.html' || p.indexOf('/docs/assets/gifs/') === 0;
    const base = fromTmp ? TMP : REPO, full = path.resolve(base, '.' + p);
    const allowed = fromTmp || /^\/(css|js|icons)\//.test(p);
    if (!allowed || full.indexOf(base) !== 0 || !fs.existsSync(full) || !fs.statSync(full).isFile()) { res.writeHead(404); return res.end('no'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream', 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
    fs.createReadStream(full).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port, gifRequests })));
}

async function openPage(b, base, w, opts) {
  const ctx = await b.createBrowserContext(), p = await ctx.newPage();
  await p.setViewport({ width: w, height: 800, isMobile: w < 500, deviceScaleFactor: 1 });
  const msgs = [];
  p.on('pageerror', e => msgs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') msgs.push('console: ' + m.text().slice(0, 160)); });
  p.on('response', r => { if (r.status() >= 400) msgs.push(r.status() + ' ' + r.url()); });
  if (opts && opts.theme) await p.evaluateOnNewDocument(t => { try { localStorage.setItem('ms_theme', t); } catch (e) { /* ignore */ } }, opts.theme);
  if (opts && opts.scheme) await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: opts.scheme }]);
  await p.goto(base + '/manual.html', { waitUntil: 'load', timeout: 60000 });
  await sleep(300);
  return { p, msgs, ctx };
}

async function browserChecks() {
  if (!puppeteer || !fs.existsSync(CHROME)) { console.log('NOTE  puppeteer-core or Chrome not found: the browser checks are skipped'); return; }
  const { srv, port, gifRequests } = await startServer();
  const base = 'http://127.0.0.1:' + port;
  const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'], protocolTimeout: 120000 });
  try {
    for (const width of [1280, 375]) {
      const L = width + ' px: ';
      gifRequests.length = 0;
      const { p, msgs, ctx } = await openPage(b, base, width);
      const inf = await p.evaluate(() => ({
        title: document.title, back: document.getElementById('backApp').getAttribute('href'),
        first: document.querySelector('.chap.active h2').textContent,
        navs: [...document.querySelectorAll('nav#side li.nv-ch > a')].map(a => a.textContent),
        cards: [...document.querySelectorAll('.gal .gcard')].map(c => c.dataset.id),
        figs: [...document.querySelectorAll('figure.demo')].map(f => f.dataset.id),
        playing: document.querySelectorAll('.demo-stage.playing').length,
        gifSrc: [...document.querySelectorAll('.demo-img')].filter(i => /\.gif/i.test(i.getAttribute('src'))).length,
        groups: [...document.querySelectorAll('.chap.active h3')].map(h => h.textContent),
        js: document.documentElement.classList.contains('js')
      }));
      check(L + 'the page script ran under the live CSP (chapters are wired) and the title says Demo & instructions', inf.js && /Demo & instructions/.test(inf.title) && inf.back === './');
      check(L + 'the first chapter is "Watch the demos"; the chapter list has all chapters', inf.first === 'Watch the demos' && inf.navs.join('|') === 'Watch the demos|About this page|Getting started|Estimates', inf.navs.join('|'));
      check(L + 'the gallery has a card for each GIF, grouped by chapter, and none for the missing one', inf.cards.join() === ID1 + ',' + ID2 && inf.groups.join('|') === 'Getting started|Estimates' && !inf.cards.includes(ID_GONE), inf.cards.join());
      check(L + 'each marker became a figure in its chapter (the missing one did not)', inf.figs.join() === ID1 + ',' + ID2 && !(await p.evaluate(id => !!document.getElementById('demo-' + id), ID_GONE)));
      check(L + 'nothing plays by itself and no GIF is requested before Play', inf.playing === 0 && inf.gifSrc === 0 && gifRequests.length === 0, gifRequests.join());
      const ld = await p.evaluate(async () => {
        const imgs = [...document.querySelectorAll('.demo-img')]; imgs.forEach(i => { i.loading = 'eager'; });
        const t0 = Date.now(); while (Date.now() - t0 < 15000 && imgs.some(i => !i.complete)) await new Promise(r => setTimeout(r, 100));
        return { n: imgs.length, broken: imgs.filter(i => !(i.naturalWidth > 0)).map(i => i.getAttribute('src')) };
      });
      check(L + 'every poster loads (' + ld.n + ' pictures, gallery + chapters)', ld.n === 4 && !ld.broken.length, ld.broken.join());
      check(L + 'still no GIF requested after the posters loaded', gifRequests.length === 0);
      /* Play / Restart / Stop on the figure in its chapter (reached through the gallery link) */
      await p.evaluate(() => { document.querySelector('.gcard[data-id="ch2-sign-in-and-home"] .gc-go').click(); }); await sleep(500);
      const sel = '#demo-' + ID1 + ' .demo-stage';
      check(L + '"Read the steps" opens the chapter of the demo', await p.evaluate(s => { const st = document.querySelector(s); return st.getBoundingClientRect().width > 50 && /Getting started/.test(document.querySelector('.chap.active h2').textContent); }, sel));
      await p.focus(sel + ' .demo-play'); await p.keyboard.press('Enter');          /* the keyboard works: Play is a real button */
      await p.waitForFunction(s => { const i = document.querySelector(s + ' .demo-img'); return /\.gif/i.test(i.src) && i.complete && i.naturalWidth > 0; }, { timeout: 15000 }, sel).catch(() => {});
      const pl = await p.evaluate(s => { const st = document.querySelector(s), i = st.querySelector('.demo-img'); return { src: i.src, ok: i.complete && i.naturalWidth > 0, playing: st.classList.contains('playing'), loading: st.classList.contains('loading'), bar: getComputedStyle(st.querySelector('.demo-bar')).display, playBtn: getComputedStyle(st.querySelector('.demo-play')).display, focus: document.activeElement.className }; }, sel);
      check(L + 'Play (keyboard Enter) swaps the poster for the GIF, which loads; the bar shows and focus moves to Stop', /\.gif/.test(pl.src) && pl.ok && pl.playing && !pl.loading && pl.bar !== 'none' && pl.playBtn === 'none' && pl.focus === 'demo-stop', JSON.stringify(pl));
      check(L + 'the GIF was requested only now, and only that one', gifRequests.length >= 1 && gifRequests.every(g => g.indexOf(ID1) >= 0), gifRequests.join());
      await p.click(sel + ' .demo-restart');
      await p.waitForFunction(s => { const st = document.querySelector(s), i = st.querySelector('.demo-img'); return /\.gif/i.test(i.src) && i.complete && i.naturalWidth > 0 && !st.classList.contains('loading'); }, { timeout: 15000 }, sel).catch(() => {});
      check(L + 'Restart plays the GIF again', await p.evaluate(s => { const st = document.querySelector(s), i = st.querySelector('.demo-img'); return /\.gif/i.test(i.src) && i.complete && i.naturalWidth > 0 && st.classList.contains('playing'); }, sel));
      await p.click(sel + ' .demo-stop'); await sleep(200);
      check(L + 'Stop goes back to the poster picture and the Play button', await p.evaluate(s => { const st = document.querySelector(s), i = st.querySelector('.demo-img'); return /\.jpg$/.test(i.getAttribute('src')) && !st.classList.contains('playing') && getComputedStyle(st.querySelector('.demo-play')).display !== 'none'; }, sel));
      /* a gallery card plays, and a second demo stops the first */
      await p.evaluate(() => { location.hash = '#watch-the-demos'; }); await sleep(400);
      await p.click('.gcard[data-id="' + ID1 + '"] .demo-play'); await sleep(500);
      await p.click('.gcard[data-id="' + ID2 + '"] .demo-play'); await sleep(700);
      check(L + 'a gallery card plays, and playing a second one stops the first', await p.evaluate((a, c) => document.querySelectorAll('.demo-stage.playing').length === 1 && document.querySelector('.gcard[data-id="' + c + '"] .demo-stage').classList.contains('playing') && /\.jpg$/.test(document.querySelector('.gcard[data-id="' + a + '"] .demo-img').getAttribute('src')), ID1, ID2));
      /* accessibility basics */
      const a11y = await p.evaluate(() => ({ playLabels: [...document.querySelectorAll('.demo-play')].every(b => /^Play the demo: /.test(b.getAttribute('aria-label'))), imgAlt: [...document.querySelectorAll('.demo-img')].every(i => i.alt.length > 10), one: document.querySelectorAll('h1').length, skip: !!document.querySelector('a.skip') }));
      check(L + 'accessibility: Play buttons are labelled, pictures have alt text, a skip link exists', a11y.playLabels && a11y.imgAlt && a11y.skip);
      /* search */
      await p.evaluate(() => { location.hash = '#about-this-page'; }); await sleep(300);
      await p.keyboard.press('/'); await p.keyboard.type('keep it open'); await sleep(300);
      check(L + 'pressing / focuses the search box; it finds text in the chapters', await p.evaluate(() => document.activeElement.id === 'q' && getComputedStyle(document.getElementById('res')).display === 'block' && /About this page/.test(document.getElementById('res').textContent)));
      await p.keyboard.press('Escape');
      if (width === 375) {
        const names = await p.evaluate(() => [...document.querySelectorAll('.chap h2')].map(h => h.id));
        const over = [];
        for (const hid of names) { await p.evaluate(h => { location.hash = '#' + h; }, hid); await sleep(150); const o = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); if (o > 1) over.push(hid + ' +' + o); }
        check(L + 'no horizontal overflow in any of the ' + names.length + ' chapters', !over.length, over.join(', '));
        await p.evaluate(() => { location.hash = '#watch-the-demos'; }); await sleep(200);
        await p.click('#menubtn'); await sleep(200);
        check(L + 'the chapter list opens from the menu button and a chapter can be chosen', await p.evaluate(() => document.getElementById('side').classList.contains('show') && document.getElementById('menubtn').getAttribute('aria-expanded') === 'true'));
        await p.click('nav#side li.nv-ch:nth-child(3) > a'); await sleep(300);
        check(L + 'choosing a chapter shows it and closes the list', await p.evaluate(() => /Getting started/.test(document.querySelector('.chap.active h2').textContent) && !document.getElementById('side').classList.contains('show')));
      }
      check(L + 'no console errors, no failed requests, no CSP violation', msgs.length === 0, msgs.slice(0, 3).join(' | '));
      await ctx.close();
    }
    /* light and dark: the app's own choice (ms_theme) and the system setting */
    const colour = async (opts) => { const { p, msgs, ctx } = await openPage(b, base, 1280, opts); const c = await p.evaluate(() => ({ bg: getComputedStyle(document.body).backgroundColor, ink: getComputedStyle(document.body).color, theme: document.documentElement.getAttribute('data-theme') })); await ctx.close(); return Object.assign(c, { msgs }); };
    const light = await colour({ scheme: 'light' }), dark = await colour({ theme: 'dark', scheme: 'light' }), sys = await colour({ scheme: 'dark' }), forcedLight = await colour({ theme: 'light', scheme: 'dark' });
    check('light: page background is the Odoo grey', light.bg === 'rgb(248, 249, 250)', light.bg);
    check('dark by the app (ms_theme=dark) wins over a light system', dark.theme === 'dark' && dark.bg === 'rgb(29, 31, 36)', dark.bg);
    check('dark by the system setting when the app has no choice', sys.bg === 'rgb(29, 31, 36)' && sys.theme === null, sys.bg);
    check('light chosen in the app wins over a dark system', forcedLight.theme === 'light' && forcedLight.bg === 'rgb(248, 249, 250)', forcedLight.bg);
    /* print */
    const pr = await openPage(b, base, 1280);
    await pr.p.emulateMediaType('print');
    check('print: all chapters show, the header, side list and Play buttons do not', await pr.p.evaluate(() => [...document.querySelectorAll('.chap')].every(c => getComputedStyle(c).display === 'block') && getComputedStyle(document.querySelector('header.top')).display === 'none' && getComputedStyle(document.querySelector('.demo-play')).display === 'none'));
    await pr.ctx.close();
  } finally { await b.close().catch(() => {}); srv.close(); }
}

/* the menu item in the real app (against the in-memory mock API) */
async function menuChecks() {
  if (!puppeteer || !fs.existsSync(CHROME)) return;
  const mock = spawn('node', [path.join(REPO, 'tools/mock-api.js'), String(MOCK_PORT)], { cwd: REPO, stdio: 'ignore' });
  let b = null;
  try {
    const url = 'http://127.0.0.1:' + MOCK_PORT + '/?api=1';
    let up = false; for (let k = 0; k < 40 && !up; k++) { await sleep(250); up = await new Promise(r => http.get('http://127.0.0.1:' + MOCK_PORT + '/', res => { res.resume(); r(res.statusCode === 200); }).on('error', () => r(false))); }
    check('the mock API started on port ' + MOCK_PORT, up);
    if (!up) return;
    b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'], protocolTimeout: 120000 });
    const ctx = await b.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForSelector('#sl-email', { timeout: 60000 }); await sleep(800);
    await p.type('#sl-email', 'admin@mock.test'); await p.type('#sl-pass', 'mock-admin-pass-1'); await p.keyboard.press('Enter');
    await p.waitForSelector('.hd-user-chip', { visible: true, timeout: 30000 }); await sleep(1500);
    await p.click('.hd-user-chip'); await sleep(300);
    const it = await p.evaluate(() => { const m = document.getElementById('user-menu'), a = document.getElementById('menuManual'); const items = [...m.querySelectorAll('.dd-item')]; return { text: a && a.textContent.trim(), tag: a && a.tagName, href: a && a.getAttribute('href'), target: a && a.getAttribute('target'), rel: a && a.getAttribute('rel'), first: items[0] === a, role: a && a.getAttribute('role'), shown: !!a && a.getBoundingClientRect().height > 20, doc: items.some(x => x.textContent.trim() === 'Documentation') }; });
    check('the user (name) menu has "Demo & instructions" as its FIRST item, a link with role=menuitem', it.text === 'Demo & instructions' && it.tag === 'A' && it.first && it.role === 'menuitem' && it.shown && it.doc, JSON.stringify(it));
    check('it opens manual.html in a new tab and has rel=noopener', it.href === 'manual.html' && it.target === '_blank' && /noopener/.test(it.rel || ''), it.href + ' ' + it.target + ' ' + it.rel);
    const [t] = await Promise.all([new Promise(r => b.once('targetcreated', r)), p.click('#menuManual')]);
    const np = await t.page(); await np.waitForFunction('document.readyState==="complete"', { timeout: 30000 }).catch(() => {}); await sleep(600);
    const opened = await np.evaluate(() => ({ url: location.href, title: document.title, chap: !!document.querySelector('.chap.active'), opener: window.opener === null }));
    check('clicking it opens the Demo & instructions page in another tab, which has no opener', /\/manual\.html$/.test(opened.url) && /Demo & instructions/.test(opened.title) && opened.chap && opened.opener, opened.url);
    check('the app itself is still open on its own tab (no navigation, no page error)', /api=1/.test(p.url()) && !errs.length, errs.join('|'));
    await ctx.close();
  } finally { if (b) await b.close().catch(() => {}); mock.kill(); }
}

(async () => {
  try { await browserChecks(); await menuChecks(); }
  catch (e) { console.error(e); fails++; }
  if (process.env.KEEP_TMP) console.log('kept: ' + TMP); else try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* temp folder */ }
  console.log(fails ? fails + ' FAILED (' + passes + ' passed)' : 'ALL PASSED (' + passes + ')');
  process.exit(fails ? 1 : 0);
})();
