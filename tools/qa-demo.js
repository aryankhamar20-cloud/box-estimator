#!/usr/bin/env node
/* QA of the Demo & instructions page (manual.html) under the live CSP.   DEV TOOL: needs  node tools/mock-api.js 8873  and  node tools/qa-csp-server.js 8874 8873
     node tools/qa-demo.js [--port 8874] [--shots docs/ui-check-qa/demo]
   Checks: 16 GIFs play (3 shots 1.8 s apart differ), TOC, search, deep links, back button, print css, dark, 375 px, no /api request, CSP violations,
   keyboard-only use, signed-out and signed-in. Prints PASS/FAIL lines. */
'use strict';
var L = require('./qa-ux-lib');
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var args = process.argv.slice(2), opt = {};
for (var i = 0; i < args.length; i++) { if (args[i].slice(0, 2) === '--') { opt[args[i].slice(2)] = (args[i + 1] && args[i + 1].slice(0, 2) !== '--') ? args[++i] : true; } }
var PORT = +(opt.port || 8874), BASE = 'http://127.0.0.1:' + PORT;
var SHOTS = path.resolve(opt.shots || 'docs/ui-check-qa/demo'); fs.mkdirSync(SHOTS, { recursive: true });
var pass = 0, fail = 0;
function check(n, ok, extra) { console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (extra ? '  ' + extra : '')); if (ok) pass++; else fail++; }
var sleep = L.sleep;
var md5 = function (b) { return crypto.createHash('md5').update(b).digest('hex'); };

async function newPage(browser, w, o) {
  o = o || {};
  var ctx = o.ctx || await browser.createBrowserContext(), p = await ctx.newPage();
  await p.setViewport({ width: w, height: 800, isMobile: w < 500, hasTouch: w < 500, deviceScaleFactor: 1 });
  var rec = { msgs: [], reqs: [], csp: [] };
  p.on('pageerror', function (e) { rec.msgs.push('pageerror: ' + e.message); });
  p.on('console', function (m) { if (m.type() === 'error' || m.type() === 'warning') rec.msgs.push(m.type() + ': ' + m.text().slice(0, 200)); });
  p.on('request', function (r) { rec.reqs.push(r.url()); });
  p.on('response', function (r) { if (r.status() >= 400) rec.msgs.push('http ' + r.status() + ' ' + r.url()); });
  await p.evaluateOnNewDocument(function () { document.addEventListener('securitypolicyviolation', function (e) { (window.__csp = window.__csp || []).push(e.violatedDirective + ' ' + e.blockedURI); }); window.__cls = { total: 0 }; try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (!e.hadRecentInput) window.__cls.total += e.value; }); }).observe({ type: 'layout-shift', buffered: true }); } catch (x) { /* ignore */ } });
  if (o.theme) await p.evaluateOnNewDocument(function (t) { try { localStorage.setItem('ms_theme', t); } catch (e) { /* ignore */ } }, o.theme);
  if (o.url !== false) await p.goto(o.url || (BASE + '/manual.html'), { waitUntil: 'load', timeout: 60000 });
  await sleep(500);
  return { p: p, rec: rec, ctx: ctx };
}

(async function () {
  var browser = await L.launch();
  /* ---------- 1. signed out, desktop ---------- */
  var s = await newPage(browser, 1280);
  var p = s.p;
  var info = await p.evaluate(function () {
    return { figs: [].map.call(document.querySelectorAll('figure.demo'), function (f) { return f.dataset.id; }), chaps: document.querySelectorAll('.chap').length, navs: [].map.call(document.querySelectorAll('nav#side li.nv-ch > a'), function (a) { return a.textContent; }), js: document.documentElement.classList.contains('js'), title: document.title, csp: window.__csp || [], skip: !!document.querySelector('a.skip, .skip-link, a[href="#main"]'), lang: document.documentElement.lang, main: !!document.querySelector('main'), landmarks: [].map.call(document.querySelectorAll('header,nav,main,aside,footer,[role=banner],[role=navigation],[role=main]'), function (e) { return e.tagName.toLowerCase() + (e.getAttribute('aria-label') ? '[' + e.getAttribute('aria-label') + ']' : ''); }) };
  });
  check('page script ran under the live CSP, ' + info.chaps + ' chapters, 16 figures', info.js && info.figs.length === 16, 'figs=' + info.figs.length + ' chaps=' + info.chaps);
  check('no CSP violation on load', info.csp.length === 0, info.csp.join('; '));
  check('html lang set, one main landmark', info.lang === 'en' && info.main, 'lang=' + info.lang + ' landmarks=' + info.landmarks.join(','));
  console.log('INFO  landmarks: ' + info.landmarks.join(', ') + ' | skip link: ' + info.skip);
  var apiReqs = s.rec.reqs.filter(function (u) { return /\/api\//.test(u); });
  check('signed out: no request to /api', apiReqs.length === 0, apiReqs.join(','));
  check('signed out: no console errors/warnings', s.rec.msgs.length === 0, s.rec.msgs.join(' | '));
  var posters = await p.evaluate(function () { var imgs = [].slice.call(document.querySelectorAll('.demo-img')); return { n: imgs.length, broken: imgs.filter(function (i) { return i.complete && !(i.naturalWidth > 0); }).map(function (i) { return i.getAttribute('src'); }) }; });
  check('posters load', posters.broken.length === 0, posters.n + ' pictures; broken ' + posters.broken.join(','));

  /* ---------- 2. the 16 GIFs play ---------- */
  for (var id of info.figs) {
    var sel = '#demo-' + id;
    await p.evaluate(function (i) { var f = document.getElementById('demo-' + i); var c = f.closest('.chap'); location.hash = '#' + c.querySelector('h2').id; setTimeout(function () { f.scrollIntoView({ block: 'center' }); }, 100); }, id);
    await sleep(500);
    await p.evaluate(function (i) { document.querySelector('#demo-' + i + ' .demo-play').click(); }, id);
    var loaded = await p.waitForFunction(function (i) { var im = document.querySelector('#demo-' + i + ' .demo-img'); return /\.gif/i.test(im.src) && im.complete && im.naturalWidth > 0; }, { timeout: 30000 }, id).then(function () { return true; }, function () { return false; });
    await p.evaluate(function (i) { document.querySelector('#demo-' + i).scrollIntoView({ block: 'center' }); }, id);
    var el = await p.$(sel + ' .demo-stage');
    var hashes = [];
    for (var k = 0; k < 3; k++) { hashes.push(md5(await el.screenshot({ type: 'png' }))); if (k < 2) await sleep(1800); }
    var distinct = new Set(hashes).size;
    var meta = await p.evaluate(function (i) { var im = document.querySelector('#demo-' + i + ' .demo-img'); var st = document.querySelector('#demo-' + i + ' .demo-stage'); return { src: im.getAttribute('src'), w: im.naturalWidth, h: im.naturalHeight, failed: st.classList.contains('failed'), loading: st.classList.contains('loading') }; }, id);
    check('GIF ' + id + ' plays (loaded, ' + distinct + ' distinct frames of 3)', loaded && distinct >= 2 && !meta.failed && !meta.loading, JSON.stringify(meta) + (distinct < 2 ? ' hashes ' + hashes.join(',') : ''));
    if (!(loaded && distinct >= 2)) { try { await p.screenshot({ path: path.join(SHOTS, 'gif-' + id + '.png') }); } catch (e) { /* ignore */ } }
    await p.evaluate(function (i) { document.querySelector('#demo-' + i + ' .demo-stop').click(); }, id);
  }
  check('no console errors after playing 16 GIFs', s.rec.msgs.length === 0, s.rec.msgs.join(' | '));
  check('no CSP violation after playing', (await p.evaluate(function () { return window.__csp || []; })).length === 0);

  /* ---------- 3. TOC, deep links, back button ---------- */
  var toc = await p.evaluate(function () { return [].map.call(document.querySelectorAll('nav#side li.nv-ch > a'), function (a) { return { t: a.textContent, h: a.getAttribute('href') }; }); });
  var tocBad = [];
  for (var t of toc) {
    await p.evaluate(function (h) { document.querySelector('nav#side a[href="' + h + '"]').click(); }, t.h); await sleep(250);
    var r = await p.evaluate(function () { var a = document.querySelector('.chap.active h2'); return { h2: a && a.textContent, vis: a && a.getBoundingClientRect().width > 0, hash: location.hash }; });
    if (!r.vis || r.hash !== t.h) tocBad.push(t.t + ' -> ' + JSON.stringify(r));
  }
  check('every TOC entry opens its chapter (' + toc.length + ')', tocBad.length === 0, tocBad.join(' | '));
  var hist = await p.evaluate(function () { return history.length; });
  await p.evaluate(function () { location.hash = '#' + document.querySelectorAll('.chap')[2].querySelector('h2').id; }); await sleep(250);
  var c2 = await p.evaluate(function () { return document.querySelector('.chap.active h2').textContent; });
  await p.evaluate(function () { location.hash = '#' + document.querySelectorAll('.chap')[4].querySelector('h2').id; }); await sleep(250);
  await p.goBack(); await sleep(300);
  var back = await p.evaluate(function () { return document.querySelector('.chap.active h2').textContent; });
  check('Back button returns to the previous chapter', back === c2, back + ' vs ' + c2);
  await p.goForward(); await sleep(300);
  var h3 = await p.evaluate(function () { var hs = [].slice.call(document.querySelectorAll('.chap h3')); var h = hs[hs.length - 3]; return { id: h.id, chap: h.closest('.chap').querySelector('h2').textContent, text: h.textContent }; });
  var d = await newPage(browser, 1280, { url: BASE + '/manual.html#' + h3.id }); await sleep(2500);   // the page scrolls smoothly (about 1.5 s)
  var dl = await d.p.evaluate(function (id) { var e = document.getElementById(id); var r = e.getBoundingClientRect(); return { chap: document.querySelector('.chap.active h2').textContent, top: Math.round(r.top), vis: r.width > 0, vh: innerHeight }; }, h3.id);
  check('deep link #' + h3.id + ' opens chapter "' + h3.chap + '" and scrolls to the section', dl.chap === h3.chap && dl.vis && dl.top >= 0 && dl.top < dl.vh, JSON.stringify(dl));
  var d2 = await d.p.evaluate(function () { location.hash = '#does-not-exist'; }); await sleep(300);
  var bad = await d.p.evaluate(function () { return { chap: document.querySelector('.chap.active h2').textContent, err: (window.__csp || []).length }; });
  check('an unknown #hash falls back to the first chapter (no blank page)', /Watch the demos|Demo/.test(bad.chap), bad.chap);
  await d.ctx.close();

  /* ---------- 4. search, keyboard ---------- */
  await p.evaluate(function () { location.hash = ''; }); await sleep(200);
  await p.keyboard.press('/'); await sleep(100);
  var focusSearch = await p.evaluate(function () { return document.activeElement && document.activeElement.id; });
  check('"/" focuses the search box', focusSearch === 'q', focusSearch);
  await p.keyboard.type('invoice'); await sleep(300);
  var res = await p.evaluate(function () { var r = document.getElementById('res'); return { shown: r.style.display, n: r.querySelectorAll('a').length, first: (r.querySelector('a') || {}).textContent }; });
  check('search "invoice" finds sections', res.shown === 'block' && res.n > 0, JSON.stringify(res));
  await p.keyboard.press('ArrowDown'); await sleep(100);
  var inRes = await p.evaluate(function () { return document.activeElement && document.activeElement.closest('#res') !== null; });
  check('ArrowDown moves into the results', inRes);
  await p.keyboard.press('Enter'); await sleep(400);
  var afterEnter = await p.evaluate(function () { return { hash: location.hash, res: document.getElementById('res').style.display }; });
  check('Enter on a result opens it and closes the list', !!afterEnter.hash && afterEnter.res !== 'block', JSON.stringify(afterEnter));
  await p.focus('#q'); await p.keyboard.type('zzzzqq'); await sleep(300);
  var none = await p.evaluate(function () { return document.getElementById('res').textContent; });
  check('search with no match says so', /Nothing matches/.test(none), none);
  await p.keyboard.press('Escape'); await sleep(100);
  check('Esc closes the search list', (await p.evaluate(function () { return document.getElementById('res').style.display; })) !== 'block');

  /* ---------- 5. print, dark ---------- */
  await p.emulateMediaType('print'); await sleep(200);
  var pr = await p.evaluate(function () { var q = function (s) { var e = document.querySelector(s); return e ? getComputedStyle(e).display : 'none'; }; return { side: q('nav#side'), top: q('header'), play: q('.demo-play'), chap: q('.chap.active'), bg: getComputedStyle(document.body).backgroundColor, hscroll: document.documentElement.scrollWidth > innerWidth }; });
  check('print: the side menu and play buttons are hidden, the chapter is shown, no horizontal scroll', pr.side === 'none' && pr.play === 'none' && pr.chap !== 'none' && !pr.hscroll, JSON.stringify(pr));
  await p.emulateMediaType('screen');
  var pdf = await p.pdf({ printBackground: false, format: 'A4' }); check('print: a PDF can be made (' + Math.round(pdf.length / 1024) + ' KB)', pdf.length > 5000);
  await s.ctx.close();

  var dk = await newPage(browser, 1280, { theme: 'dark' });
  var dkRes = await dk.p.evaluate(function () { return { bg: getComputedStyle(document.body).backgroundColor, fg: getComputedStyle(document.body).color, theme: document.documentElement.getAttribute('data-theme') }; });
  check('dark theme follows ms_theme', dkRes.theme === 'dark' && dkRes.bg !== 'rgb(255, 255, 255)', JSON.stringify(dkRes));
  // contrast in dark
  var worst = await dk.p.evaluate(L.contrastWorst);
  check('dark: text contrast >= 4.5 on all visible text (worst ' + (worst[0] ? worst[0].ratio : '-') + ')', !worst.length || worst[0].ratio >= 4.5, worst.slice(0, 5).map(function (w) { return w.ratio + ' ' + w.t; }).join(' | '));
  await dk.p.screenshot({ path: path.join(SHOTS, 'dark-1280.png') });
  await dk.ctx.close();
  var lt = await newPage(browser, 1280, { theme: 'light' });
  var worstL = await lt.p.evaluate(L.contrastWorst);
  check('light: text contrast >= 4.5 on all visible text (worst ' + (worstL[0] ? worstL[0].ratio : '-') + ')', !worstL.length || worstL[0].ratio >= 4.5, worstL.slice(0, 5).map(function (w) { return w.ratio + ' ' + w.t; }).join(' | '));
  worstL.slice(0, 15).forEach(function (w) { console.log('      contrast ' + w.ratio + '  ' + w.fg + ' on ' + w.bg + '  ' + w.t); });
  await lt.ctx.close();

  /* ---------- 6. phone width ---------- */
  for (var w of [375, 414, 768]) {
    var m = await newPage(browser, w);
    var iss = await L.audit(m.p);
    check(w + ' px: no horizontal scroll / overflow / overlap / touch issues on the first chapter', iss.length === 0, iss.slice(0, 4).map(function (x) { return x.k + ': ' + x.m; }).join(' | '));
    // each chapter
    var cnt = await m.p.evaluate(function () { return document.querySelectorAll('.chap').length; });
    var worstChap = [];
    for (var c = 0; c < cnt; c++) {
      await m.p.evaluate(function (n) { location.hash = '#' + document.querySelectorAll('.chap')[n].querySelector('h2').id; }, c); await sleep(250);
      var ii = await L.audit(m.p); if (ii.length) worstChap.push('chapter ' + c + ': ' + ii.slice(0, 3).map(function (x) { return x.k + ' ' + x.m; }).join(' | '));
    }
    check(w + ' px: all ' + cnt + ' chapters clean', worstChap.length === 0, worstChap.join(' || '));
    if (w === 375) {
      var menu = await m.p.evaluate(function () { var b = document.getElementById('menubtn'); return b ? { vis: b.getBoundingClientRect().width > 0, exp: b.getAttribute('aria-expanded') } : null; });
      check('375 px: the menu button is there', !!menu && menu.vis, JSON.stringify(menu));
      await m.p.click('#menubtn'); await sleep(250);
      var open = await m.p.evaluate(function () { var s = document.getElementById('side'); var r = s.getBoundingClientRect(); return { shown: s.classList.contains('show'), l: Math.round(r.left), r: Math.round(r.right), exp: document.getElementById('menubtn').getAttribute('aria-expanded') }; });
      check('375 px: the menu opens inside the screen', open.shown && open.l >= 0 && open.r <= 375 && open.exp === 'true', JSON.stringify(open));
      await m.p.keyboard.press('Escape'); await sleep(200);
      check('375 px: Esc closes the menu', !(await m.p.evaluate(function () { return document.getElementById('side').classList.contains('show'); })));
      await m.p.screenshot({ path: path.join(SHOTS, 'm375-first.png') });
    }
    await m.ctx.close();
  }

  /* ---------- 7. keyboard only ---------- */
  var k = await newPage(browser, 1280);
  var order = [];
  for (var n = 0; n < 14; n++) { await k.p.keyboard.press('Tab'); order.push(await k.p.evaluate(function () { var e = document.activeElement; var cs = getComputedStyle(e); var vis = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 || cs.boxShadow !== 'none'; return (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' "' + (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24) + '" ' + (vis ? 'ring' : 'NO-RING')); })); }
  console.log('INFO  tab order: ' + order.join(' > '));
  check('keyboard: every focused element shows a focus ring (first 14 stops)', order.every(function (x) { return !/NO-RING/.test(x); }), order.filter(function (x) { return /NO-RING/.test(x); }).join(' | '));
  await k.ctx.close();

  /* ---------- 8. signed in, same browser context as the app ---------- */
  var app = await L.open(browser, { width: 1280, as: 'admin', url: BASE + '/?api=1' });
  await app.page.evaluate(function () { return typeof PAGE; });
  var mp = await app.ctx.newPage(); var reqs = []; var msgs = [];
  mp.on('request', function (r) { reqs.push(r.url()); }); mp.on('console', function (m) { if (m.type() === 'error' || m.type() === 'warning') msgs.push(m.text().slice(0, 200)); }); mp.on('pageerror', function (e) { msgs.push('pageerror ' + e.message); });
  await mp.setViewport({ width: 1280, height: 800 });
  await mp.goto(BASE + '/manual.html', { waitUntil: 'load' }); await sleep(600);
  var si = await mp.evaluate(function () { return { chaps: document.querySelectorAll('.chap').length, title: document.title, back: (document.getElementById('backApp') || {}).href }; });
  check('signed in: manual.html works and requests nothing from /api', si.chaps > 5 && !reqs.some(function (u) { return /\/api\//.test(u); }) && msgs.length === 0, JSON.stringify(si) + ' ' + reqs.filter(function (u) { return /api/.test(u); }).join(',') + ' ' + msgs.join('|'));
  // the menu item in the app
  await app.page.evaluate(function () { toggleUserMenu(); });
  var mi = await app.page.evaluate(function () { var a = document.getElementById('menuManual'); return a ? { href: a.getAttribute('href'), target: a.target, rel: a.rel, text: a.textContent, vis: a.getBoundingClientRect().width > 0 } : null; });
  check('app name menu has "Demo & instructions" as a safe link', !!mi && mi.href === 'manual.html' && mi.target === '_blank' && /noopener/.test(mi.rel) && mi.vis, JSON.stringify(mi));
  var items = await app.page.evaluate(function () { return [].map.call(document.querySelectorAll('#user-menu .dropdown-item'), function (e) { return e.textContent.trim().replace(/\s+/g, ' '); }); });
  console.log('INFO  user menu: ' + items.join(' | '));
  await app.ctx.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  await browser.close();
})().catch(function (e) { console.error(e); process.exit(1); });

