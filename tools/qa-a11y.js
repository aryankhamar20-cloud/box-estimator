#!/usr/bin/env node
/* QA keyboard + accessibility walk of the real app (headless Chrome, mock data).   node tools/qa-a11y.js [--port 8873] [--role admin] [--shots docs/ui-check-qa/a11y]
   Per page: tab order, focus ring, unnamed controls, unlabeled fields, landmarks; dialogs: trap, Esc, focus restore; skip link; toasts live region;
   worst 15 text contrasts (light + dark); prefers-reduced-motion; zoom 200% and 400% layout. */
'use strict';
var L = require('./qa-ux-lib');
var fs = require('fs'), path = require('path');
var args = process.argv.slice(2), opt = {};
for (var i = 0; i < args.length; i++) { if (args[i].slice(0, 2) === '--') { opt[args[i].slice(2)] = (args[i + 1] && args[i + 1].slice(0, 2) !== '--') ? args[++i] : true; } }
var PORT = +(opt.port || 8873), ROLE = opt.role || 'admin';
var SHOTS = path.resolve(opt.shots || 'docs/ui-check-qa/a11y'); fs.mkdirSync(SHOTS, { recursive: true });
var pass = 0, fail = 0;
function check(n, ok, extra) { console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (extra ? '  ' + extra : '')); if (ok) pass++; else fail++; }
var sleep = L.sleep;
var PAGES = ['dash', 'quotes', 'customers', 'invoices', 'purchase', 'price', 'masters', 'pricelist', 'profile', 'companies', 'users', 'settings'];

var STATIC = function () {
  function name(e) {
    var n = e.getAttribute('aria-label'); if (n && n.trim()) return n.trim();
    var lb = e.getAttribute('aria-labelledby'); if (lb) { var t = lb.split(/\s+/).map(function (i) { var x = document.getElementById(i); return x ? x.textContent : ''; }).join(' ').trim(); if (t) return t; }
    if (e.labels && e.labels.length) { var t2 = [].map.call(e.labels, function (l) { return l.textContent; }).join(' ').replace(/\s+/g, ' ').trim(); if (t2) return t2; }
    if (e.closest('label')) { var t3 = e.closest('label').textContent.replace(/\s+/g, ' ').trim(); if (t3) return t3; }
    var tx = (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim(); if (tx && e.tagName !== 'SELECT' && e.tagName !== 'TEXTAREA' && e.tagName !== 'INPUT') return tx;
    if (e.getAttribute('title')) return e.getAttribute('title'); if (e.getAttribute('placeholder')) return 'placeholder:' + e.getAttribute('placeholder');
    var im = e.querySelector('img[alt]'); if (im && im.alt) return im.alt;
    return '';
  }
  function vis(e) { var r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; for (var p = e; p; p = p.parentElement) { var c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden') return false; } return true; }
  var out = { unnamed: [], unlabeled: [], posTab: [], clickNoKbd: [], mains: document.querySelectorAll('main, [role=main]').length, banners: document.querySelectorAll('header, [role=banner]').length, navs: [].map.call(document.querySelectorAll('nav, [role=navigation]'), function (n) { return n.getAttribute('aria-label') || '(no label)'; }), h1: document.querySelectorAll('h1').length, idDup: [], imgNoAlt: [], badFor: [] };
  [].forEach.call(document.querySelectorAll('button, a[href], [role=button], [role=menuitem], [role=tab], input:not([type=hidden]), select, textarea'), function (e) {
    if (!vis(e)) return; if (e.closest('#side') && getComputedStyle(document.getElementById('side')).position === 'fixed' && !document.getElementById('side').classList.contains('open') && innerWidth < 1000) return;
    var nm = name(e);
    var isField = /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && !/^(button|submit|reset)$/.test(e.type || '');
    if (!nm || /^placeholder:/.test(nm)) { (isField ? out.unlabeled : out.unnamed).push(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : '') + (nm ? ' (' + nm + ')' : '')); }
    if (e.tabIndex > 0) out.posTab.push(e.tagName + '#' + e.id);
  });
  [].forEach.call(document.querySelectorAll('[onclick]'), function (e) {
    if (!vis(e)) return; if (/^(BUTTON|A|INPUT|SELECT|TEXTAREA|LABEL|SUMMARY)$/.test(e.tagName)) return; if (e.getAttribute('role') === 'button' || e.getAttribute('role') === 'link' || e.getAttribute('role') === 'menuitem' || e.getAttribute('role') === 'tab') { if (e.tabIndex < 0) out.clickNoKbd.push(e.tagName + '.' + e.className + ' role but not focusable'); return; }
    if (e.closest('button, a, [role=button]')) return;
    if (e.classList.contains('mo-ov') || e.classList.contains('osearch-overlay') || e.classList.contains('cmd-ov') || e.id === 'nav-overlay' || e.classList.contains('ask-ov') || e.getAttribute('aria-hidden') === 'true') return;   // click-away backdrops: Esc is the keyboard way
    out.clickNoKbd.push(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + '.' + String(e.className).split(' ')[0] + ' tabindex=' + e.getAttribute('tabindex') + ' "' + (e.textContent || '').trim().slice(0, 25) + '"');
  });
  var ids = {}; [].forEach.call(document.querySelectorAll('[id]'), function (e) { if (ids[e.id]) out.idDup.push(e.id); ids[e.id] = 1; });
  [].forEach.call(document.querySelectorAll('img'), function (i) { if (!i.hasAttribute('alt')) out.imgNoAlt.push(i.getAttribute('src')); });
  [].forEach.call(document.querySelectorAll('label[for]'), function (l) { if (!document.getElementById(l.htmlFor)) out.badFor.push(l.htmlFor + ' "' + l.textContent.trim().slice(0, 20) + '"'); });
  return out;
};

async function tabWalk(p, max) {
  await p.evaluate(function () { document.activeElement && document.activeElement.blur && document.activeElement.blur(); window.scrollTo(0, 0); });
  await p.evaluate(function () { var c = document.getElementById('cnt'); if (c) c.scrollTop = 0; });
  var stops = [], first = null;
  for (var n = 0; n < max; n++) {
    await p.keyboard.press('Tab');
    var r = await p.evaluate(function () {
      var e = document.activeElement; if (!e || e === document.body) return { body: true };
      var cs = getComputedStyle(e), b = e.getBoundingClientRect();
      var ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none');
      var key = e.tagName + '#' + e.id + '.' + String(e.className).slice(0, 30) + '|' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20);
      return { key: key, ring: !!ring, vis: b.width > 0 && b.height > 0, tab: e.tabIndex, within: b.bottom > 0 && b.top < innerHeight };
    });
    if (r.body) { stops.push({ key: 'BODY' }); continue; }
    if (first === null) first = r.key;
    else if (r.key === first) break;
    stops.push(r);
  }
  return stops;
}

(async function () {
  var browser = await L.launch();
  var s = await L.open(browser, { width: 1280, as: ROLE, port: PORT });
  var p = s.page;
  /* ---- static checks per page ---- */
  var agg = { unnamed: {}, unlabeled: {}, clickNoKbd: {}, posTab: {}, badFor: {}, idDup: {}, imgNoAlt: {}, landmarks: [] };
  for (var pg of PAGES) {
    await p.evaluate(function (x) { go(x); }, pg); await sleep(700);
    var cur = await p.evaluate(function () { return PAGE; }); if (cur !== pg) continue;
    var o = await p.evaluate(STATIC);
    ['unnamed', 'unlabeled', 'clickNoKbd', 'posTab', 'badFor', 'idDup', 'imgNoAlt'].forEach(function (k) { o[k].forEach(function (x) { (agg[k][x] = agg[k][x] || []).push(pg); }); });
    agg.landmarks.push(pg + ': main=' + o.mains + ' banner=' + o.banners + ' h1=' + o.h1 + ' navs=' + o.navs.join('|'));
  }
  console.log('INFO  landmarks per page:\n        ' + agg.landmarks.join('\n        '));
  ['unnamed', 'unlabeled', 'clickNoKbd', 'posTab', 'badFor', 'idDup', 'imgNoAlt'].forEach(function (k) {
    var keys = Object.keys(agg[k]);
    var label = { unnamed: 'every button / link has an accessible name', unlabeled: 'every field has a label', clickNoKbd: 'every click-only element is keyboard reachable', posTab: 'no positive tabindex', badFor: 'every label[for] points to an existing id', idDup: 'no duplicate ids on a page', imgNoAlt: 'every img has alt' }[k];
    check(label, keys.length === 0, keys.slice(0, 8).map(function (x) { return x + ' @' + agg[k][x].slice(0, 3).join(','); }).join(' || ') + (keys.length > 8 ? ' ... (' + keys.length + ' total)' : ''));
  });

  /* ---- tab order + focus ring per page ---- */
  var ringBad = {}, stopsInfo = [];
  for (var pg2 of PAGES) {
    await p.evaluate(function (x) { go(x); }, pg2); await sleep(600);
    var cur2 = await p.evaluate(function () { return PAGE; }); if (cur2 !== pg2) continue;
    var stops = await tabWalk(p, 90);
    stopsInfo.push(pg2 + ' ' + stops.length + ' stops');
    stops.forEach(function (st) { if (st.key && st.key !== 'BODY' && !st.ring) (ringBad[st.key] = ringBad[st.key] || []).push(pg2); });
    var bodyStops = stops.filter(function (x) { return x.key === 'BODY'; }).length;
    if (bodyStops > 1) console.log('NOTE  ' + pg2 + ': focus fell to BODY ' + bodyStops + ' times in the tab loop');
  }
  console.log('INFO  tab stops: ' + stopsInfo.join(', '));
  check('every tab stop shows a visible focus indicator', Object.keys(ringBad).length === 0, Object.keys(ringBad).slice(0, 10).map(function (k) { return k + ' @' + ringBad[k][0]; }).join(' || '));

  /* ---- skip link ---- */
  await p.evaluate(function () { go('dash'); }); await sleep(500);
  await p.evaluate(function () { document.activeElement && document.activeElement.blur(); });
  await p.keyboard.press('Tab');
  var sk = await p.evaluate(function () { var e = document.activeElement; var r = e.getBoundingClientRect(); return { cls: e.className, text: e.textContent.trim(), visible: r.top >= 0 && r.left >= 0 && r.width > 0, href: e.getAttribute('href') }; });
  check('first Tab is the skip link and it is visible when focused', /skip/.test(sk.cls) && sk.visible, JSON.stringify(sk));
  await p.keyboard.press('Enter'); await sleep(200);
  var afterSkip = await p.evaluate(function () { var e = document.activeElement; return e.id || e.tagName; });
  check('the skip link moves focus into the main content', afterSkip === 'cnt', afterSkip);

  /* ---- dialogs: trap, Esc, focus restore ---- */
  var dlgs = [
    { name: 'Add Customer (button)', page: 'customers', open: function () { return p.evaluate(function () { var b = [].slice.call(document.querySelectorAll('.tbar-acts button')).filter(function (x) { return /Add Customer/.test(x.textContent); })[0]; b.focus(); b.click(); return 'ok'; }); }, root: '#mo' },
    { name: 'Change password (menu)', page: 'dash', open: function () { return p.evaluate(function () { toggleUserMenu(); var b = [].slice.call(document.querySelectorAll('#user-menu button')).filter(function (x) { return /Change password/.test(x.textContent); })[0]; b.focus(); b.click(); return 'ok'; }); }, root: '#mo' },
    { name: 'Command palette', page: 'dash', open: function () { return p.evaluate(function () { document.getElementById('searchTrigger').focus(); openCmdPal(); return 'ok'; }); }, root: '.cmd-pal' },
    { name: 'Search', page: 'dash', open: function () { return p.evaluate(function () { document.getElementById('searchTrigger').focus(); openOdooSearch(); return 'ok'; }); }, root: '#osearchPanel' },
    { name: 'Quote view', page: 'quotes', open: function () { return p.evaluate(function () { openQuoteView(1); return 'ok'; }); }, root: '#mo' },
    { name: 'Keyboard shortcuts', page: 'dash', open: function () { return p.evaluate(function () { showKeyboardShortcuts(); return 'ok'; }); }, root: '#mo' }
  ];
  for (var d of dlgs) {
    await p.evaluate(function (x) { go(x); }, d.page); await sleep(600);
    await d.open(); await sleep(500);
    var opener = await p.evaluate(function () { return null; });
    var outside = [];
    for (var t = 0; t < 40; t++) {
      await p.keyboard.press('Tab');
      var inside = await p.evaluate(function (rs) { var r = document.querySelector(rs); var a = document.activeElement; return !!r && r.contains(a); }, d.root);
      if (!inside) outside.push(t + ':' + await p.evaluate(function () { var e = document.activeElement; return e.tagName + '#' + e.id + '.' + String(e.className).slice(0, 20); }));
    }
    for (var t2 = 0; t2 < 15; t2++) {
      await p.keyboard.down('Shift'); await p.keyboard.press('Tab'); await p.keyboard.up('Shift');
      var inside2 = await p.evaluate(function (rs) { var r = document.querySelector(rs); return !!r && r.contains(document.activeElement); }, d.root);
      if (!inside2) outside.push('shift' + t2);
    }
    check('dialog "' + d.name + '": Tab / Shift+Tab stay inside', outside.length === 0, outside.slice(0, 3).join(' | '));
    await p.keyboard.press('Escape'); await sleep(400);
    var closed = await p.evaluate(function (rs) { var r = document.querySelector(rs); if (!r) return true; var ov = r.closest('.mo-ov, .osearch-overlay, .cmd-ov') || r; var vis = ov.getBoundingClientRect().width > 0 && getComputedStyle(ov).visibility !== 'hidden' && getComputedStyle(ov).display !== 'none' && (!ov.classList.contains('mo-ov') || ov.classList.contains('on')) && !(rs === '#osearchPanel' && !r.classList.contains('on') && !r.classList.contains('open')); return !vis; }, d.root);
    var restored = await p.evaluate(function () { var e = document.activeElement; return e ? (e.tagName + '#' + e.id + '.' + String(e.className).slice(0, 24) + ' "' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20) + '"') : 'none'; });
    check('dialog "' + d.name + '": Esc closes it', closed);
    check('dialog "' + d.name + '": focus returns to a sensible control (' + restored + ')', !/^BODY/.test(restored), restored);
  }

  /* ---- live regions ---- */
  var live = await p.evaluate(function () { toast('Hello from QA', 'info'); var c = document.getElementById('toast-container'); var el = c && c.querySelector('.o-notif, .toast, div'); return { role: c && c.getAttribute('role'), live: c && c.getAttribute('aria-live'), childRole: el && el.getAttribute('role'), childLive: el && el.getAttribute('aria-live') }; });
  check('toast container is a live region', !!(live.role === 'status' || live.role === 'alert' || live.live || live.childLive || live.childRole), JSON.stringify(live));
  var sr = await p.evaluate(function () { return { errs: document.querySelectorAll('[role=alert]').length, status: document.querySelectorAll('[role=status],[aria-live]').length }; });
  console.log('INFO  live regions on the page: ' + JSON.stringify(sr));

  /* ---- contrast: worst 15 per theme ---- */
  for (var theme of ['light', 'dark']) {
    var t = await L.open(browser, { width: 1280, as: ROLE, port: PORT, theme: theme });
    var all = {};
    for (var pg3 of ['dash', 'quotes', 'customers', 'invoices', 'purchase', 'price', 'masters', 'pricelist', 'profile', 'companies', 'users', 'settings']) {
      await t.page.evaluate(function (x) { go(x); }, pg3); await sleep(700);
      var w = await t.page.evaluate(L.contrastWorst);
      w.forEach(function (x) { var k = x.t + '|' + x.fg + '|' + x.bg; if (!all[k] || all[k].ratio > x.ratio) { x.pg = pg3; all[k] = x; } });
    }
    var list = Object.keys(all).map(function (k) { return all[k]; }).sort(function (a, b) { return a.ratio - b.ratio; });
    check(theme + ': text contrast on 12 pages (' + list.length + ' failing text styles)', list.length === 0, '');
    list.slice(0, 15).forEach(function (x) { console.log('      ' + theme + ' ' + x.ratio + ' (need ' + x.need + ')  ' + x.fg + ' on ' + x.bg + '  [' + x.pg + ']  ' + x.t); });
    await t.ctx.close();
  }

  /* ---- reduced motion ---- */
  var rm = await L.open(browser, { width: 1280, as: ROLE, port: PORT });
  await rm.page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await rm.page.evaluate(function () { go('dash'); }); await sleep(900);
  var anim = await rm.page.evaluate(function () {
    var long = []; document.querySelectorAll('*').forEach(function (e) { var cs = getComputedStyle(e); var d = parseFloat(cs.transitionDuration) || 0; var a = parseFloat(cs.animationDuration) || 0; if ((d > 0.05 || (a > 0.05 && cs.animationName !== 'none')) && e.getBoundingClientRect().width > 0) long.push(e.tagName + '.' + String(e.className).split(' ')[0] + ' t=' + d + ' a=' + a + ' ' + cs.animationName); });
    return { long: long.slice(0, 6), n: long.length, scroll: getComputedStyle(document.getElementById('cnt')).scrollBehavior };
  });
  check('prefers-reduced-motion: no transitions or animations longer than 50 ms, no smooth scroll', anim.n === 0 && anim.scroll === 'auto', JSON.stringify(anim));
  await rm.ctx.close();

  /* ---- zoom 200% / 400% (the CSS viewport shrinks) ---- */
  for (var zw of [640, 320]) {
    var z = await L.open(browser, { width: zw, as: ROLE, port: PORT });
    await z.page.setViewport({ width: zw, height: 450, deviceScaleFactor: zw === 640 ? 2 : 4 });
    var bad = [];
    for (var pg4 of PAGES) {
      await z.page.evaluate(function (x) { go(x); }, pg4); await sleep(600);
      var cur4 = await z.page.evaluate(function () { return PAGE; }); if (cur4 !== pg4) continue;
      var iss = await L.audit(z.page);
      if (iss.length) bad.push(pg4 + ': ' + iss.slice(0, 2).map(function (x) { return x.k + ' ' + x.m; }).join(' | '));
    }
    check((zw === 640 ? '200%' : '400%') + ' zoom (' + zw + ' css px wide): all pages usable, no overflow', bad.length === 0, bad.slice(0, 4).join(' || '));
    await z.ctx.close();
  }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  await browser.close();
})().catch(function (e) { console.error(e); process.exit(1); });
