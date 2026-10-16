#!/usr/bin/env node
/* QA of the (i) info icons (js/info.js).   DEV TOOL: node tools/mock-api.js 8873 + node tools/qa-seed.js ;  perf needs a second mock with many rows (see below)
     node tools/qa-info.js [--port 8873] [--perf-port 8875] [--shots docs/ui-check-qa/info]
   Checks: no duplicate icons after 20 go() calls; clicking an icon never sorts / ticks / follows a link; the tip stays in the viewport at 375 and in dialogs;
   z-order above dialogs; closes on Esc (dialog stays), scroll, outside click, navigation; not printed; aria; dark contrast; decorate time with many rows. */
'use strict';
var L = require('./qa-ux-lib');
var fs = require('fs'), path = require('path');
var args = process.argv.slice(2), opt = {};
for (var i = 0; i < args.length; i++) { if (args[i].slice(0, 2) === '--') { opt[args[i].slice(2)] = (args[i + 1] && args[i + 1].slice(0, 2) !== '--') ? args[++i] : true; } }
var PORT = +(opt.port || 8873), PERF = +(opt['perf-port'] || 8875);
var SHOTS = path.resolve(opt.shots || 'docs/ui-check-qa/info'); fs.mkdirSync(SHOTS, { recursive: true });
var pass = 0, fail = 0;
function check(n, ok, extra) { console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (extra ? '  ' + extra : '')); if (ok) pass++; else fail++; }
var sleep = L.sleep;
var PAGES = ['dash', 'quotes', 'customers', 'invoices', 'purchase', 'price', 'masters', 'pricelist', 'profile', 'companies', 'users', 'settings'];

(async function () {
  var browser = await L.launch();
  var s = await L.open(browser, { width: 1280, as: 'admin', port: PORT });
  var p = s.page; await p.addStyleTag({ content: '*{scroll-behavior:auto!important}' });   // the app scrolls smoothly: a test that centres an icon must not wait for the animation

  /* 1. duplicates after 20 renders of every page */
  var dup = [];
  for (var pg of PAGES) {
    for (var n = 0; n < 20; n++) await p.evaluate(function (x) { go(x); }, pg);
    await sleep(500);
    var d = await p.evaluate(function () { var out = []; document.querySelectorAll('*').forEach(function (e) { var k = e.querySelectorAll(':scope > .info-i').length; if (k > 1) out.push(e.tagName + '.' + e.className + ' x' + k + ' ' + e.textContent.slice(0, 30)); }); return out; });
    var tot = await p.evaluate(function () { return document.querySelectorAll('.info-i').length; });
    if (d.length) dup.push(pg + ': ' + d.slice(0, 3).join(' | '));
    console.log('INFO  ' + pg + ' icons ' + tot);
  }
  check('no duplicate icons after 20 go() per page', dup.length === 0, dup.join(' || '));

  /* 2. clicking an icon: sortable heading, checkbox label, link, disabled control */
  await p.evaluate(function () { go('quotes'); }); await sleep(900);
  var sort = await p.evaluate(function () {
    var th = [].slice.call(document.querySelectorAll('th')).filter(function (t) { return t.querySelector('.th-sort') && t.querySelector(':scope > .info-i'); })[0];
    if (!th) return null; var before = [].map.call(document.querySelectorAll('th'), function (t) { return t.getAttribute('aria-sort'); }).join(',');
    var rect0 = th.getBoundingClientRect(); var sb = th.querySelector('.th-sort').getBoundingClientRect();
    th.querySelector(':scope > .info-i').click();
    var after = [].map.call(document.querySelectorAll('th'), function (t) { return t.getAttribute('aria-sort'); }).join(',');
    return { before: before, after: after, th: th.textContent.trim(), icon_inside_button: !!th.querySelector('.th-sort .info-i'), sortBtnRight: Math.round(sb.right), thRight: Math.round(rect0.right) };
  });
  check('icon click in a sortable heading does not sort', !!sort && sort.before === sort.after, JSON.stringify(sort));
  check('icon sits outside the sort button (a screen reader hears two controls)', !!sort && !sort.icon_inside_button);
  await p.evaluate(function () { var t = document.querySelector('th .th-sort'); if (t) t.click(); }); await sleep(400);
  check('the sort button itself still sorts', await p.evaluate(function () { return !!document.querySelector('th[aria-sort="ascending"], th[aria-sort="descending"]'); }));
  await p.keyboard.press('Escape');

  var cbList = [];
  for (var pg2 of PAGES) {
    await p.evaluate(function (x) { go(x); }, pg2); await sleep(600);
    var r = await p.evaluate(function () {
      var out = [];
      [].forEach.call(document.querySelectorAll('.info-i'), function (ic) {
        var lab = ic.closest('label'); var forEl = lab && lab.htmlFor ? document.getElementById(lab.htmlFor) : null;
        var cb = lab ? (lab.querySelector('input[type=checkbox],input[type=radio]') || (forEl && /checkbox|radio/.test(forEl.type) ? forEl : null)) : null;
        var a = ic.closest('a[href]');
        var dis = ic.closest('[disabled]') || (lab && ((forEl && forEl.disabled) || (lab.querySelector('input,select,textarea') || {}).disabled));
        if (cb || a || dis) out.push({ cb: !!cb, a: !!a, dis: !!dis, text: ((lab || a || ic.parentElement).textContent || '').trim().slice(0, 30) });
      });
      return out;
    });
    r.forEach(function (x) { x.page = pg2; cbList.push(x); });
  }
  console.log('INFO  icons inside checkbox labels / links / disabled labels: ' + JSON.stringify(cbList));
  // really click the first checkbox label icon found (and verify the box is unchanged)
  var cbTest = 'none found';
  for (var pg3 of PAGES) {
    await p.evaluate(function (x) { go(x); }, pg3); await sleep(500);
    var rr = await p.evaluate(function () {
      var ic = [].slice.call(document.querySelectorAll('label .info-i')).filter(function (i) { var l = i.closest('label'); return l.querySelector('input[type=checkbox]') || (l.htmlFor && document.getElementById(l.htmlFor) && document.getElementById(l.htmlFor).type === 'checkbox'); })[0];
      if (!ic) return null; var l = ic.closest('label'); var cb = l.querySelector('input[type=checkbox]') || document.getElementById(l.htmlFor); var b = cb.checked; ic.click(); return { before: b, after: cb.checked };
    });
    if (rr) { cbTest = pg3 + ' ' + JSON.stringify(rr); check('icon click inside a checkbox label does not tick the box', rr.before === rr.after, cbTest); break; }
  }
  if (cbTest === 'none found') console.log('NOTE  no checkbox label carries an icon in the app (nothing to test)');

  /* 3. tips: viewport, z-order, dark contrast, a11y: every icon of every page at 1280, 375 */
  for (var w of [1280, 375]) {
    var s2 = await L.open(browser, { width: w, as: 'admin', port: PORT });
    await s2.page.addStyleTag({ content: '*{scroll-behavior:auto!important}' });
    var bad = [], n = 0, ariaBad = [];
    for (var pg4 of PAGES) {
      await s2.page.evaluate(function (x) { go(x); }, pg4); await sleep(700);
      var cnt = await s2.page.evaluate(function () { return document.querySelectorAll('.info-i').length; });
      for (var k = 0; k < cnt; k += 1) {
        var res = await s2.page.evaluate(function (idx) {
          var ic = document.querySelectorAll('.info-i')[idx]; if (!ic) return null;
          var r0 = ic.getBoundingClientRect(); if (r0.width === 0) return { skip: true };
          ic.scrollIntoView({ block: 'center', inline: 'nearest' });
          ic.click();
          var pop = document.getElementById('info-pop'); var r = pop.getBoundingClientRect(); var ir = ic.getBoundingClientRect();
          var out = { text: ic.getAttribute('aria-label'), x: [Math.round(r.left), Math.round(r.right)], y: [Math.round(r.top), Math.round(r.bottom)], vw: innerWidth, vh: innerHeight, hidden: pop.hidden, role: pop.getAttribute('role'), exp: ic.getAttribute('aria-expanded'), desc: ic.getAttribute('aria-describedby'), tip: pop.textContent.length, overlapIcon: !(r.bottom <= ir.top || r.top >= ir.bottom || r.right <= ir.left || r.left >= ir.right), len: pop.textContent.length, iconW: Math.round(ir.width), iconH: Math.round(ir.height) };
          ic.click();   // close
          return out;
        }, k);
        if (!res || res.skip) continue; n++;
        if (res.hidden || res.x[0] < 0 || res.x[1] > res.vw || res.y[0] < 0 || res.y[1] > res.vh || res.overlapIcon) bad.push(pg4 + ' ' + res.text + ' ' + JSON.stringify(res));
        if (res.role !== 'tooltip' || res.exp !== 'true' || res.desc !== 'info-pop' || !/^About /.test(res.text)) ariaBad.push(pg4 + ' ' + JSON.stringify(res));
        if (w === 375 && (res.iconW < 20 || res.iconH < 20)) bad.push('small icon ' + pg4 + ' ' + res.iconW + 'x' + res.iconH);
      }
    }
    check(w + ' px: tips of ' + n + ' icons open inside the viewport and never over their icon', bad.length === 0, bad.slice(0, 4).join(' || '));
    check(w + ' px: aria (role tooltip, aria-expanded, describedby, "About ..." label)', ariaBad.length === 0, ariaBad.slice(0, 3).join(' || '));
    await s2.ctx.close();
  }

  /* 4. dialogs: the tip over a dialog, Esc closes the tip first */
  for (var w2 of [1280, 375]) {
    var s3 = await L.open(browser, { width: w2, as: 'admin', port: PORT });
    var q = s3.page;
    await q.evaluate(function () { go('customers'); openAddCustomer(); }); await sleep(900);
    var info = await q.evaluate(function () {
      var ic = document.querySelector('#mo .info-i'); if (!ic) return null;
      ic.scrollIntoView({ block: 'center' }); ic.click();
      var pop = document.getElementById('info-pop'); var cs = getComputedStyle(pop); var mo = getComputedStyle(document.getElementById('mo'));
      var maxZ = 0; document.querySelectorAll('body *').forEach(function (e) { var z = parseInt(getComputedStyle(e).zIndex, 10); if (z > maxZ && e !== pop) maxZ = z; });
      var r = pop.getBoundingClientRect();
      return { z: cs.zIndex, maxOther: maxZ, moZ: mo.zIndex, x: [Math.round(r.left), Math.round(r.right)], vw: innerWidth, opened: !pop.hidden, icons: document.querySelectorAll('#mo .info-i').length };
    });
    check(w2 + ' px: dialog has icons and the tip is above everything (z ' + (info && info.z) + ' vs ' + (info && info.maxOther) + ')', !!info && info.opened && parseInt(info.z, 10) >= info.maxOther && info.x[0] >= 0 && info.x[1] <= info.vw, JSON.stringify(info));
    await q.keyboard.press('Escape'); await sleep(200);
    var st = await q.evaluate(function () { var mo = document.getElementById('mo'); return { tipHidden: document.getElementById('info-pop').hidden, dialogOpen: mo.getBoundingClientRect().width > 0 && getComputedStyle(mo).display !== 'none' && mo.getAttribute('aria-hidden') !== 'true' }; });
    check(w2 + ' px: first Esc closes the tip only, the dialog stays open', st.tipHidden && st.dialogOpen, JSON.stringify(st));
    await q.keyboard.press('Escape'); await sleep(300);
    var st2 = await q.evaluate(function () { var mo = document.getElementById('mo'); return mo.getAttribute('aria-hidden') === 'true' || getComputedStyle(mo).display === 'none' || !mo.classList.contains('open') && !mo.classList.contains('on') && mo.getBoundingClientRect().width === 0; });
    check(w2 + ' px: second Esc closes the dialog', st2);
    await s3.ctx.close();
  }

  /* 5. closing: scroll, outside click, navigation, resize */
  await p.evaluate(function () { go('quotes'); }); await sleep(800);
  async function openTip() { await p.evaluate(function () { var ic = document.querySelector('#cnt .info-i, .tbar .info-i'); ic.scrollIntoView({ block: 'center' }); ic.click(); }); await sleep(100); }
  var tipOpen = function () { return p.evaluate(function () { var pop = document.getElementById('info-pop'); return !!pop && !pop.hidden; }); };
  await openTip(); check('tip opens on click', await tipOpen());
  await p.mouse.click(5, 300); await sleep(150); check('outside click closes the tip', !(await tipOpen()));
  await openTip(); await p.evaluate(function () { var c = document.getElementById('cnt'); c.scrollTop = 5; window.dispatchEvent(new Event('scroll')); c.dispatchEvent(new Event('scroll')); }); await p.mouse.wheel({ deltaY: 120 }); await sleep(250); check('scrolling closes the tip', !(await tipOpen()));
  await openTip(); await p.evaluate(function () { go('customers'); }); await sleep(500); check('navigation closes the tip', !(await tipOpen()));
  await openTip(); await p.setViewport({ width: 1100, height: 800 }); await sleep(200); check('resize closes the tip', !(await tipOpen())); await p.setViewport({ width: 1280, height: 800 });
  await openTip(); await p.keyboard.press('Escape'); await sleep(100); check('Esc closes the tip and focus returns to its icon', !(await tipOpen()) && await p.evaluate(function () { return document.activeElement && document.activeElement.classList.contains('info-i'); }));
  // keyboard: Tab onto an icon opens it, Enter toggles
  await p.evaluate(function () { go('dash'); }); await sleep(600);
  await p.evaluate(function () { document.activeElement && document.activeElement.blur(); var ic = document.querySelector('#cnt .info-i'); ic.scrollIntoView({ block: 'center' }); });
  var kb = null;
  for (var t = 0; t < 80; t++) { await p.keyboard.press('Tab'); kb = await p.evaluate(function () { var e = document.activeElement; return e && e.classList.contains('info-i') ? { open: !document.getElementById('info-pop').hidden } : null; }); if (kb) break; }
  check('Tab reaches an icon and its tip opens on keyboard focus', !!kb && kb.open, JSON.stringify(kb));
  await p.keyboard.press('Enter'); await sleep(100);
  var afterEnter = await tipOpen(); await p.keyboard.press('Space'); await sleep(100); var afterSpace = await tipOpen();
  console.log('INFO  Enter then Space on a focused icon: open after Enter=' + afterEnter + ' after Space=' + afterSpace);
  await p.keyboard.press('Escape');

  /* 6. print */
  await p.emulateMediaType('print');
  var pr = await p.evaluate(function () { var ic = document.querySelector('.info-i'); return ic ? getComputedStyle(ic).display : 'no-icon'; });
  check('icons are not printed (display none in print)', pr === 'none', pr);
  await p.emulateMediaType('screen');

  /* 7. dark mode contrast of the tip and icon */
  var dk = await L.open(browser, { width: 1280, as: 'admin', port: PORT, theme: 'dark' });
  var dkr = await dk.page.evaluate(function () {
    function parse(c) { var m = /rgba?\(([^)]+)\)/.exec(c); var p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
    function lum(c) { var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); }
    function ratio(a, b) { var l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
    function bg(e) { for (var p = e; p; p = p.parentElement) { var c = parse(getComputedStyle(p).backgroundColor); if (c.a > 0.9) return c; } return { r: 29, g: 31, b: 36, a: 1 }; }
    go('dash');
    return new Promise(function (res) { setTimeout(function () {
      var ic = document.querySelector('#cnt .info-i'); ic.click(); var pop = document.getElementById('info-pop'); var cs = getComputedStyle(pop);
      var tip = ratio(parse(cs.color), parse(cs.backgroundColor));
      ic.click(); var ics = getComputedStyle(ic); var icn = ratio(parse(ics.color), bg(ic));
      var bd = ratio(parse(ics.borderTopColor), bg(ic));
      res({ tip: Math.round(tip * 100) / 100, icon: Math.round(icn * 100) / 100, border: Math.round(bd * 100) / 100, popBg: cs.backgroundColor }); }, 800); });
  });
  check('dark: tip text contrast >= 4.5 and icon text >= 3', dkr.tip >= 4.5 && dkr.icon >= 3, JSON.stringify(dkr));
  await dk.ctx.close();
  var lt = await L.open(browser, { width: 1280, as: 'admin', port: PORT, theme: 'light' });
  var ltr = await lt.page.evaluate(function () {
    function parse(c) { var m = /rgba?\(([^)]+)\)/.exec(c); var p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
    function lum(c) { var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); }
    function ratio(a, b) { var l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
    function bg(e) { for (var p = e; p; p = p.parentElement) { var c = parse(getComputedStyle(p).backgroundColor); if (c.a > 0.9) return c; } return { r: 255, g: 255, b: 255, a: 1 }; }
    go('dash');
    return new Promise(function (res) { setTimeout(function () {
      var ic = document.querySelector('#cnt .info-i'); ic.click(); var pop = document.getElementById('info-pop'); var cs = getComputedStyle(pop);
      var tip = ratio(parse(cs.color), parse(cs.backgroundColor)); ic.click(); var ics = getComputedStyle(ic); var icn = ratio(parse(ics.color), bg(ic));
      var all = [].map.call(document.querySelectorAll('.info-i'), function (i) { var c = getComputedStyle(i); return ratio(parse(c.color), bg(i)); });
      res({ tip: Math.round(tip * 100) / 100, icon: Math.round(icn * 100) / 100, worstIcon: Math.round(Math.min.apply(null, all) * 100) / 100, opacity: ics.opacity }); }, 800); });
  });
  check('light: tip text contrast >= 4.5, every icon glyph >= 3 against its background', ltr.tip >= 4.5 && ltr.worstIcon >= 3, JSON.stringify(ltr));
  await lt.ctx.close();

  /* 8. performance with many rows (second mock with ~520 quotes) */
  try {
    var pf = await L.open(browser, { width: 1280, as: 'admin', port: PERF });
    var perf = {};
    for (var pg5 of ['quotes', 'customers', 'dash', 'masters', 'price', 'pricelist', 'invoices']) {
      var m = await pf.page.evaluate(function (x) {
        return new Promise(function (res) {
          var times = [], orig = Info.decorate; Info.decorate = function (sc) { var t0 = performance.now(); var r = orig.call(Info, sc); times.push(performance.now() - t0); return r; };
          var rows = 0; var t1 = performance.now(); go(x); var render = performance.now() - t1;
          setTimeout(function () { Info.decorate = orig; rows = document.querySelectorAll('#cnt tbody tr').length; var forced = performance.now(); var c = orig.call(Info, document.body); var again = performance.now() - forced;
            // worst case: strip every icon and mark, decorate from scratch
            document.querySelectorAll('.info-i').forEach(function (i) { i.parentNode.__infoDone = false; i.remove(); }); var f2 = performance.now(); var made = orig.call(Info, document.body); var scratch = performance.now() - f2;
            res({ rows: rows, observerRuns: times.length, observerMax: Math.round(Math.max.apply(null, times.concat([0])) * 10) / 10, rerun: Math.round(again * 10) / 10, scratch: Math.round(scratch * 10) / 10, made: made, elems: document.querySelectorAll('*').length, renderMs: Math.round(render) });
          }, 900);
        });
      }, pg5);
      perf[pg5] = m;
    }
    console.log('INFO  perf ' + JSON.stringify(perf));
    var worst = Math.max.apply(null, Object.keys(perf).map(function (k) { return Math.max(perf[k].observerMax, perf[k].scratch, perf[k].rerun); }));
    check('decorate stays under 50 ms per render on pages with many rows (worst ' + worst + ' ms)', worst < 50, Object.keys(perf).map(function (k) { return k + ' rows=' + perf[k].rows + ' obs=' + perf[k].observerMax + ' scratch=' + perf[k].scratch; }).join('; '));
    await pf.ctx.close();
  } catch (e) { console.log('NOTE  perf mock on ' + PERF + ' not available: ' + e.message.slice(0, 100)); }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  await browser.close();
})().catch(function (e) { console.error(e); process.exit(1); });
