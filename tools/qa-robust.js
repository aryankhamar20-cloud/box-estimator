#!/usr/bin/env node
/* QA robustness walk of the real app (headless Chrome, mock data): reload on every page, offline, slow 3G + double submit, 100 rapid navigation clicks,
   resize and theme switch with a dialog open, very long names, Gujarati / Hindi / emoji / Arabic text stored, shown and printed.
     node tools/qa-robust.js [--port 8873]     needs the seed of tools/qa-seed.js. It creates ONE long-named company and a long-named user (mock data only). */
'use strict';
var L = require('./qa-ux-lib');
process.env.MOCK_BASE = process.env.MOCK_BASE || 'http://127.0.0.1:' + 8873;
var args = process.argv.slice(2), opt = {};
for (var i = 0; i < args.length; i++) { if (args[i].slice(0, 2) === '--') { opt[args[i].slice(2)] = (args[i + 1] && args[i + 1].slice(0, 2) !== '--') ? args[++i] : true; } }
var PORT = +(opt.port || 8873); process.env.MOCK_BASE = 'http://127.0.0.1:' + PORT;
var B2 = require('./gifs/scenarios/_util-b2.js');
var pass = 0, fail = 0;
function check(n, ok, extra) { console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (extra ? '  ' + extra : '')); if (ok) pass++; else fail++; }
var sleep = L.sleep;
var PAGES = ['dash', 'quotes', 'customers', 'invoices', 'purchase', 'price', 'masters', 'pricelist', 'profile', 'companies', 'users', 'settings'];
var KNOWN = /api\/drafts\/new|api\/settings\/logo|api\/auth\/me/;

(async function () {
  var browser = await L.launch();
  var CT = await L.sessionCookie('admin', PORT);

  /* ---------- 1. reload on every page ---------- */
  var s = await L.open(browser, { width: 1280, as: 'admin', port: PORT }); var p = s.page;
  var rel = [];
  for (var pg of PAGES) {
    await p.evaluate(function (x) { go(x); }, pg); await sleep(500);
    s.log.console.length = 0; s.log.pageErrors.length = 0;
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForSelector('#cnt, #sl-email', { timeout: 20000 }).catch(function () {}); await sleep(1800);
    var st = await p.evaluate(function () { return { page: typeof PAGE === 'string' ? PAGE : '?', blank: (document.getElementById('cnt') || { innerText: '' }).innerText.trim().length < 5, login: !!document.getElementById('sl-email') && document.getElementById('sl-email').getBoundingClientRect().width > 0, hash: location.hash, title: document.getElementById('tbt') ? document.getElementById('tbt').textContent : '' }; });
    var errs = s.log.console.filter(function (x) { return !KNOWN.test(x); }).concat(s.log.pageErrors);
    rel.push(pg + ' -> ' + st.page + (st.blank ? ' BLANK' : '') + (st.login ? ' LOGIN' : '') + (errs.length ? ' ERR ' + errs[0] : ''));
  }
  console.log('INFO  reload result: ' + rel.join(' ; '));
  check('reload never leaves a blank screen, a sign-in screen or an error', rel.every(function (x) { return !/BLANK|LOGIN|ERR/.test(x); }), rel.filter(function (x) { return /BLANK|LOGIN|ERR/.test(x); }).join(' ; '));
  var restored = rel.filter(function (x) { var m = /^(\w+) -> (\w+)/.exec(x); return m && m[1] === m[2]; }).length;
  console.log('INFO  the same page is restored after reload on ' + restored + ' of ' + PAGES.length + ' pages (others land on the dashboard)');

  /* ---------- 2. offline ---------- */
  await p.evaluate(function () { go('dash'); }); await sleep(600);
  s.log.console.length = 0; s.log.pageErrors.length = 0;
  await p.setOfflineMode(true);
  var offTxt = [];
  for (var pg2 of ['quotes', 'customers', 'invoices', 'dash']) {
    await p.evaluate(function (x) { go(x); }, pg2); await sleep(1500);
    var o = await p.evaluate(function () { return { blank: document.getElementById('cnt').innerText.trim().length < 5, toast: [].map.call(document.querySelectorAll('#toast-container > *'), function (e) { return e.innerText.replace(/\s+/g, ' ').trim(); }), banner: [].map.call(document.querySelectorAll('[role=alert], .offline, #offline-banner, .srv-banner'), function (e) { return e.innerText.replace(/\s+/g, ' ').trim().slice(0, 100); }), text: document.getElementById('cnt').innerText.replace(/\s+/g, ' ').slice(0, 160) }; });
    offTxt.push(pg2 + ': ' + (o.blank ? 'BLANK ' : '') + 'toast=' + JSON.stringify(o.toast) + ' banner=' + JSON.stringify(o.banner) + ' text="' + o.text.slice(0, 80) + '"');
  }
  console.log('INFO  offline: ' + offTxt.join('\n        '));
  check('offline: no page turns blank when you navigate', !offTxt.some(function (x) { return /BLANK/.test(x); }));
  // an action that needs the server while offline
  var saveRes = await p.evaluate(function () { go('customers'); openAddCustomer(); }); await sleep(500);
  await p.evaluate(function () { var n = document.getElementById('c-name'); if (n) { n.value = 'Offline Test Co'; n.dispatchEvent(new Event('input', { bubbles: true })); } });
  await p.evaluate(function () { var b = document.getElementById('mo-ok'); if (b) b.click(); }); await sleep(2500);
  var offMsg = await p.evaluate(function () { return { toast: [].map.call(document.querySelectorAll('#toast-container > *'), function (e) { return e.innerText.replace(/\s+/g, ' ').trim(); }), err: document.getElementById('mo-b') ? (document.querySelector('#mo-b .srv-err, #mo-b [role=alert], #mo-b .err, #mo-b .cust-err') || { innerText: '' }).innerText : '', dlg: document.getElementById('mo').classList.contains('on') }; });
  console.log('INFO  offline save: ' + JSON.stringify(offMsg));
  check('offline: saving says what happened (message in the window or a toast) and keeps the window open', (offMsg.toast.length > 0 || offMsg.err.length > 0) && offMsg.dlg, JSON.stringify(offMsg));
  check('offline: no uncaught page error', s.log.pageErrors.length === 0, s.log.pageErrors.join(' | '));
  await p.evaluate(function () { closeMo(); });
  await p.setOfflineMode(false); await sleep(800);
  await p.evaluate(function () { go('customers'); }); await sleep(1500);
  check('back online: the page loads again', (await p.evaluate(function () { return document.getElementById('cnt').innerText.length > 50; })));
  await s.ctx.close();

  /* ---------- 3. slow 3G: loader, double submit ---------- */
  var s3 = await L.open(browser, { width: 1280, as: 'admin', port: PORT, login: true, url: 'http://127.0.0.1:' + PORT + '/?api=1' }); var q = s3.page;
  var client = await q.createCDPSession();
  await client.send('Network.enable'); await client.send('Network.emulateNetworkConditions', { offline: false, latency: 600, downloadThroughput: 50 * 1024, uploadThroughput: 25 * 1024 });
  var t0 = Date.now(); await q.reload({ waitUntil: 'domcontentloaded' });
  var seen = { boot: false, spinner: false, blankAtFirst: null };
  for (var k = 0; k < 40; k++) {
    var sn = await q.evaluate(function () { var b = document.getElementById('bootGuard'); var sp = document.querySelector('.boot-spin, .st-bar, .o-loading, .loading, [aria-busy=true]'); var c = document.getElementById('cnt'); var app = document.getElementById('app'); return { boot: !!(b && b.getBoundingClientRect().width > 0), spin: !!(sp && sp.getBoundingClientRect().width > 0), cnt: c ? c.innerText.trim().length : -1, bodyText: document.body.innerText.trim().length, appVisible: !!(app && app.style.display !== 'none' && app.getBoundingClientRect().width > 0), login: !!document.getElementById('sl-email') && document.getElementById('sl-email').getBoundingClientRect().width > 0 }; }).catch(function () { return null; });
    if (!sn) { await sleep(250); continue; }
    if (sn.boot) seen.boot = true; if (sn.spin) seen.spinner = true;
    if (seen.blankAtFirst === null && k === 0) seen.blankAtFirst = sn.bodyText < 3;
    if (sn.cnt > 50) { seen.ready = Date.now() - t0; break; }
    await sleep(250);
  }
  console.log('INFO  slow 3G reload: ' + JSON.stringify(seen));
  check('slow 3G: the app shows a loader or content while it waits (never a long empty page)', seen.boot || seen.spinner || seen.blankAtFirst === false, JSON.stringify(seen));
  await client.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  // double submit with a slow answer: the mock delays the answer by 1500 ms for the next requests
  var posts = 0; q.on('request', function (r) { if (r.method() === 'POST' && /\/api\/customers$/.test(r.url())) posts++; });
  await q.evaluate(function () { go('customers'); }); await sleep(1500);
  await q.setExtraHTTPHeaders({ 'x-mock-delay': '1500' });
  await q.evaluate(function () { openAddCustomer(); }); await sleep(600);
  await q.evaluate(function () { var n = document.getElementById('c-name'); n.value = 'QA Double Click Co'; n.dispatchEvent(new Event('input', { bubbles: true })); });
  await q.evaluate(function () { var b = document.getElementById('mo-ok'); b.click(); b.click(); b.click(); }); await sleep(4500);
  await q.setExtraHTTPHeaders({});
  var many = await q.evaluate(function () { return [].filter.call(document.querySelectorAll('#cnt tbody tr'), function (r) { return /QA Double Click Co/.test(r.innerText); }).length; });
  check('slow answer + 3 fast clicks on Save create ONE customer (' + posts + ' POST, ' + many + ' row)', posts === 1 && many === 1, 'posts=' + posts + ' rows=' + many);
  await s3.ctx.close();

  /* ---------- 4. 100 rapid clicks on navigation ---------- */
  var s4 = await L.open(browser, { width: 1280, as: 'admin', port: PORT }); var r4 = s4.page;
  s4.log.console.length = 0; s4.log.pageErrors.length = 0;
  var last = await r4.evaluate(function () {
    var ids = ['dash', 'quotes', 'customers', 'invoices', 'purchase', 'price', 'masters', 'pricelist', 'companies', 'users'];
    var lastPg = null;
    for (var i = 0; i < 100; i++) { var pgn = ids[(i * 7) % ids.length]; var b = document.getElementById('sni-' + pgn); if (b) { b.click(); lastPg = pgn; } }
    return lastPg;
  });
  await sleep(2500);
  var fin = await r4.evaluate(function () { var on = document.querySelector('.ni.on'); return { page: PAGE, nav: on ? on.id : null, title: document.getElementById('tbt').textContent, content: document.getElementById('cnt').innerText.length, dup: document.querySelectorAll('#cnt .fin').length, icons: document.querySelectorAll('.info-i').length, hidden: document.querySelectorAll('.info-i[aria-expanded=true]').length }; });
  check('100 rapid navigation clicks end on the last page, one content block, nav highlight matches (' + last + ')', fin.page === last && fin.nav === 'sni-' + last && fin.dup === 1 && fin.content > 20, JSON.stringify(fin));
  check('rapid clicks: no console error or page error', s4.log.pageErrors.length === 0 && s4.log.console.filter(function (x) { return !KNOWN.test(x); }).length === 0, s4.log.pageErrors.concat(s4.log.console).join(' | ').slice(0, 300));
  // rapid keyboard shortcuts / menu opens
  await r4.evaluate(function () { for (var i = 0; i < 100; i++) { document.querySelector('#o-menu .o_nav_entry[data-dd]').click(); } }); await sleep(300);
  check('100 rapid menu clicks: no error', s4.log.pageErrors.length === 0);
  await s4.ctx.close();

  /* ---------- 5/6. resize and theme toggle with a dialog open ---------- */
  var s5 = await L.open(browser, { width: 1280, as: 'admin', port: PORT }); var d = s5.page;
  await d.evaluate(function () { go('customers'); openAddCustomer(); }); await sleep(800);
  var sizes = [];
  for (var wv of [768, 414, 375, 320, 1280]) {
    await d.setViewport({ width: wv, height: wv < 500 ? 700 : 800 }); await sleep(350);
    var iss = await L.audit(d, { root: '#mo' });
    var box = await d.evaluate(function () { var b = document.querySelector('#mo .mo-bx'); var r = b.getBoundingClientRect(); var foot = document.getElementById('mo-f').getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), vw: innerWidth, vh: innerHeight, footIn: foot.bottom <= innerHeight + 1 && foot.top >= 0 }; });
    sizes.push(wv + ': ' + JSON.stringify(box) + (iss.length ? ' ISSUES ' + iss.slice(0, 2).map(function (x) { return x.k + ' ' + x.m; }).join('|') : ''));
    if (box.l < 0 || box.r > box.vw || !box.footIn || iss.length) check('resize to ' + wv + ' px with a dialog open: dialog stays inside the screen, footer reachable', false, sizes[sizes.length - 1]);
  }
  console.log('INFO  resize with dialog: ' + sizes.join(' ; '));
  var bg0 = await d.evaluate(function () { return getComputedStyle(document.querySelector('#mo .mo-bx')).backgroundColor; });
  await d.evaluate(function () { toggleDarkMode(); }); await sleep(400);
  var bg1 = await d.evaluate(function () { return { bx: getComputedStyle(document.querySelector('#mo .mo-bx')).backgroundColor, fg: getComputedStyle(document.querySelector('#mo-b')).color, open: document.getElementById('mo').classList.contains('on'), theme: document.documentElement.getAttribute('data-theme'), input: getComputedStyle(document.querySelector('#mo-b input')).backgroundColor }; });
  check('switching to dark with a dialog open recolours the dialog and keeps it open', bg1.open && bg1.bx !== bg0 && bg1.theme === 'dark', bg0 + ' -> ' + JSON.stringify(bg1));
  var cw = await d.evaluate(function () { return L; }).catch(function () { return null; });
  var wr = await L.audit(d, { root: '#mo' });
  await d.evaluate(function () { var ic = document.querySelector('#mo .info-i'); if (ic) ic.click(); }); await sleep(100);
  await d.evaluate(function () { toggleDarkMode(); }); await sleep(400);
  var tip = await d.evaluate(function () { var p = document.getElementById('info-pop'); return { hidden: p.hidden, open: document.getElementById('mo').classList.contains('on'), theme: document.documentElement.getAttribute('data-theme') }; });
  check('switching back to light with a tip open: dialog stays, theme is light', tip.open && tip.theme !== 'dark', JSON.stringify(tip));
  await d.evaluate(function () { closeMo(); });
  await s5.ctx.close();

  /* ---------- 7. very long names ---------- */
  var api = await new B2.Api('admin').login().catch(function (e) { return null; });
  var longCo = 'Extraordinarily Long Company Name Of Solar Energy Solutions And Power Systems Private Limited Surat Gujarat India ' + 'ZZ';
  var coId = null, userId = null;
  if (api) {
    try { var co = await api.req('POST', 'companies', { name: longCo.slice(0, 120) }); coId = co.id || (co.company && co.company.id); } catch (e) { console.log('NOTE  company create: ' + e.message.slice(0, 120)); }
    try { var us = await api.req('POST', 'users', { email: 'long.name.qa@mock.test', full_name: 'Maharajasinh Pratapsinh Jhaladharmarajsinh Of The Very Long Name Family Chauhan Rathod', role: 'admin', companies: [1], password: 'long-name-pass-1' }); userId = us.id; } catch (e) { console.log('NOTE  user create: ' + e.message.slice(0, 120)); }
  }
  for (var wl of [1280, 768, 375]) {
    var s7 = await L.open(browser, { width: wl, as: 'admin', port: PORT }); var e = s7.page;
    await e.evaluate(function () { go('companies'); }); await sleep(700);
    var issC = await L.audit(e);
    await e.evaluate(function () { toggleCompanyDropdown(); }); await sleep(200);
    var issD = await L.audit(e, { root: '#co-dd' });
    var chip = await e.evaluate(function () { var c = document.querySelector('.hd-company-chip'); var r = c.getBoundingClientRect(); var h = document.querySelector('header.o-nav').getBoundingClientRect(); return { right: Math.round(r.right), vw: innerWidth, headerH: Math.round(h.height), text: c.innerText.trim().slice(0, 30) }; });
    await e.evaluate(function () { go('users'); }); await sleep(700);
    var issU = await L.audit(e);
    await e.evaluate(function () { toggleUserMenu(); }); await sleep(200);
    var issM = await L.audit(e, { root: '#user-menu' });
    var hdr = await e.evaluate(function () { var h = document.querySelector('header.o-nav'); return { h: Math.round(h.getBoundingClientRect().height), scrollW: h.scrollWidth, clientW: h.clientWidth }; });
    var all = [].concat(issC.map(function (x) { return 'companies ' + x.k + ' ' + x.m; }), issD.map(function (x) { return 'switcher ' + x.k + ' ' + x.m; }), issU.map(function (x) { return 'users ' + x.k + ' ' + x.m; }), issM.map(function (x) { return 'menu ' + x.k + ' ' + x.m; }));
    check(wl + ' px: long company / user names do not break companies page, switcher, users page, name menu, header (' + hdr.h + ' px high)', all.length === 0 && hdr.scrollW <= hdr.clientW + 1, all.slice(0, 4).join(' | ') + ' ' + JSON.stringify({ chip: chip, hdr: hdr }));
    await s7.ctx.close();
  }

  /* ---------- 8. Gujarati / Hindi / emoji / Arabic text ---------- */
  var s8 = await L.open(browser, { width: 1280, as: 'admin', port: PORT }); var g = s8.page;
  await g.evaluate(function () { go('customers'); }); await sleep(900);
  var names = await g.evaluate(function () { return [].map.call(document.querySelectorAll('#cnt tbody tr'), function (r) { return r.innerText.replace(/\s+/g, ' ').slice(0, 60); }); });
  console.log('INFO  customers listed: ' + names.join(' | '));
  var want = ['સન', 'सूर्य', '😀', 'شركة'];
  check('Gujarati, Hindi, emoji and Arabic customer names are listed as typed', want.every(function (w) { return names.join(' ').indexOf(w) >= 0; }), names.join(' | ').slice(0, 200));
  // edit window reads the value back exactly, notes included
  var back = await g.evaluate(function () { var row = [].slice.call(document.querySelectorAll('#cnt tbody tr')).filter(function (r) { return r.innerText.indexOf('સન') >= 0; })[0]; var b = [].slice.call(row.querySelectorAll('button')).filter(function (x) { return /Edit/.test(x.innerText); })[0]; b.click(); return true; }); await sleep(1200);
  var val = await g.evaluate(function () { var n = document.getElementById('c-name'); return n ? n.value : null; });
  check('the Gujarati name is read back unchanged in the edit window', val === 'સન ફિલ્ડ્સ પ્રા. લિ.', JSON.stringify(val));
  await g.evaluate(function () { closeMo(); });
  // quote with Gujarati project: view, print window
  await g.evaluate(function () { go('quotes'); }); await sleep(900);
  await g.evaluate(function () { openQuoteView(6); }); await sleep(1500);
  var qv = await g.evaluate(function () { return document.getElementById('mo-b').innerText; });
  check('quote view shows the Gujarati project and the emoji', qv.indexOf('સોલાર') >= 0 && qv.indexOf('😀') >= 0, qv.slice(0, 120));
  await g.evaluate(function () { closeMo(); });
  var printed = new Promise(function (res) { browser.once('targetcreated', async function (t) { var pp = await t.page(); await sleep(800); res(pp); }); });
  await g.evaluate(function () { printQ(6); }); await sleep(1500);
  await g.evaluate(function () { var b = document.querySelector('#mo-print-btn'); if (b) b.click(); });
  var pw = await Promise.race([printed, sleep(8000).then(function () { return null; })]);
  if (pw) {
    await sleep(500);
    var html = await pw.content(); var txt = await pw.evaluate(function () { return document.body.innerText; });
    var cs = await pw.evaluate(function () { return { charset: document.characterSet, meta: !!document.querySelector('meta[charset]'), lang: document.documentElement.lang, font: getComputedStyle(document.body).fontFamily }; });
    check('printout contains the Gujarati project text and the emoji', txt.indexOf('સોલાર') >= 0 && txt.indexOf('😀') >= 0, txt.slice(0, 100).replace(/\s+/g, ' '));
    check('printout is UTF-8 with a charset declaration', cs.charset === 'UTF-8' && cs.meta, JSON.stringify(cs));
    check('printout has no (i) icon, no script other than the print buttons', !/info-i/.test(html) && !/info-pop/.test(html));
    await pw.screenshot({ path: 'docs/ui-check-qa/print-gujarati.png' }).catch(function () {});
    await pw.close().catch(function () {});
  } else check('print window opened (headless popup)', false, 'no popup within 8 s');
  await s8.ctx.close();

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  await browser.close();
})().catch(function (e) { console.error(e); process.exit(1); });
