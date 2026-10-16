/* Shared helpers of the QA UX walk (tools/qa-ux-walk.js and friends).   DEV TOOL: headless Chrome through puppeteer-core, fictional mock data only.
   Start the mock first:  node tools/mock-api.js 8873   (stop only what you start).  Never touches a real server or the owner's Chrome. */
'use strict';
var puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); }
var CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
var ACC = { admin: ['admin@mock.test', 'mock-admin-pass-1'], manager: ['manager@mock.test', 'mock-manager-pass-1'], user: ['user@mock.test', 'mock-user-pass-1'] };
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

/* init script that runs before every document: layout-shift recorder + console capture marker */
var INIT = function () {
  window.__cls = { total: 0, entries: [] };
  try {
    new PerformanceObserver(function (l) {
      l.getEntries().forEach(function (e) { if (!e.hadRecentInput) { window.__cls.total += e.value; window.__cls.entries.push({ v: e.value, t: Math.round(e.startTime) }); } });
    }).observe({ type: 'layout-shift', buffered: true });
  } catch (e) { /* not supported */ }
};

async function launch() { return puppeteer.launch({ executablePath: CHROME, headless: 'new', protocolTimeout: 180000, args: ['--no-sandbox'] }); }

/* The mock allows 20 sign-ins per IP in 15 minutes, so a walk with many browser contexts must not type the password each time: sign in ONCE per role and port
   through the API and put the session cookie into every new context (the app then boots straight into the signed-in state). */
var COOKIES = {};
var COOKIE_FILE = require('path').join(require('os').tmpdir(), 'qa-ux-cookies.json');   // shared by every QA process: one sign-in per role is enough
function readCookies() { try { return JSON.parse(require('fs').readFileSync(COOKIE_FILE, 'utf8')); } catch (e) { return {}; } }
async function sessionCookie(role, port, origin) {
  var key = role + '@' + port; if (COOKIES[key]) return COOKIES[key];
  var base = origin || ('http://127.0.0.1:' + port), acc = ACC[role];
  var saved = readCookies()[key];
  if (saved) {   // still a live session? (a mock reset ends every session)
    var me = await fetch(base + '/api/auth/me', { headers: { Cookie: saved.name + '=' + saved.value, 'X-Requested-With': 'XMLHttpRequest' } }).catch(function () { return { ok: false }; });
    if (me.ok) { COOKIES[key] = saved; return saved; }
  }
  var r = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', Origin: base }, body: JSON.stringify({ email: acc[0], password: acc[1] }) });
  if (!r.ok) throw new Error('sign-in through the API failed: ' + r.status + ' ' + (await r.text()).slice(0, 100));
  var sc = r.headers.get('set-cookie') || ''; var m = /^([^=]+)=([^;]+)/.exec(sc); if (!m) throw new Error('no session cookie');
  COOKIES[key] = { name: m[1], value: m[2] };
  var all = readCookies(); all[key] = COOKIES[key]; try { require('fs').writeFileSync(COOKIE_FILE, JSON.stringify(all)); } catch (e) { /* ignore */ }
  return COOKIES[key];
}

/* one API call as `role` with the shared session (CSRF token read from /auth/me); returns the parsed JSON */
async function api(role, port, method, path, body) {
  var base = 'http://127.0.0.1:' + port, ck = await sessionCookie(role, port);
  var h = { Cookie: ck.name + '=' + ck.value, 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/json', Origin: base };
  var me = await (await fetch(base + '/api/auth/me', { headers: h })).json();
  var csrf = me.csrf_token || (me.user && me.user.csrf_token) || (me.profile && me.profile.csrf_token) || '';
  if (csrf) h['X-CSRF-Token'] = csrf;
  var r = await fetch(base + '/api/' + path, { method: method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  var t = await r.text(); var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
  if (!r.ok) throw new Error(method + ' ' + path + ' -> ' + r.status + ' ' + t.slice(0, 200));
  return j;
}

/* opens a fresh incognito context + page, signs in as `who`, returns { page, ctx, log } where log collects console messages and failed requests */
async function open(browser, o) {
  o = o || {};
  var ctx = await browser.createBrowserContext();
  var page = await ctx.newPage();
  var log = { console: [], failed: [], http: [], pageErrors: [] };
  await page.setViewport({ width: o.width || 1280, height: o.height || 800, deviceScaleFactor: 1, isMobile: (o.width || 1280) <= 480, hasTouch: (o.width || 1280) <= 480 });
  await page.evaluateOnNewDocument(INIT);
  if (o.theme) await page.evaluateOnNewDocument(function (t) { try { localStorage.setItem('ms_theme', t); } catch (e) { /* ignore */ } }, o.theme);
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  page.on('console', function (m) { if (m.type() === 'error' || m.type() === 'warning' || m.type() === 'warn') log.console.push(m.type() + ': ' + m.text() + ' @ ' + ((m.location() || {}).url || '')); });
  page.on('pageerror', function (e) { log.pageErrors.push(String(e && e.message || e)); });
  page.on('requestfailed', function (r) { log.failed.push(r.method() + ' ' + r.url() + ' ' + (r.failure() && r.failure().errorText)); });
  page.on('response', function (r) { if (r.status() >= 400) log.http.push(r.status() + ' ' + r.request().method() + ' ' + r.url()); });
  var url = o.url || ('http://127.0.0.1:' + (o.port || 8873) + '/?api=1');
  if (o.login !== false && !o.typePassword) { var ck = await sessionCookie(o.as || 'admin', o.port || 8873, o.origin); await page.setCookie({ name: ck.name, value: ck.value, url: o.origin || ('http://127.0.0.1:' + (o.port || 8873)), httpOnly: true }); }
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('#sl-email, #mainContent, main', { timeout: 60000 });
  await sleep(900);
  if (o.login !== false && await page.$('#sl-email')) {
    var acc = ACC[o.as || 'admin'];
    await page.type('#sl-email', acc[0]); await page.type('#sl-pass', acc[1]);
    await page.keyboard.press('Enter');
    await page.waitForFunction(function () { return !document.getElementById('sl-email') || document.getElementById('sl-email').getBoundingClientRect().width === 0; }, { timeout: 20000 }).catch(function () {});
    await sleep(1800);
  }
  /* the home menu opens after login: close it */
  await page.evaluate(function () { try { if (typeof oCloseHome === 'function') oCloseHome(); } catch (e) { /* ignore */ } });
  return { page: page, ctx: ctx, log: log };
}

/* ------- the in-page audit: returns a list of issues for the current state ------- */
var AUDIT = function (opt) {
  opt = opt || {};
  var out = [];
  var vw = window.innerWidth, vh = window.innerHeight, phone = vw <= 480;
  function vis(e) {
    var cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false;
    var r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
    for (var p = e.parentElement; p; p = p.parentElement) { var c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden') return false; if (p.hasAttribute && p.hasAttribute('hidden')) return false; if (p.tagName === 'DETAILS' && !p.open && !(e.tagName === 'SUMMARY' && e.parentElement === p) && !(p.querySelector('summary') && p.querySelector('summary').contains(e))) return false; if (p.getAttribute && p.getAttribute('aria-hidden') === 'true' && p.id && /^(mo|cmd-ov|osearchOverlay|o-home)$/.test(p.id)) return false; }
    return true;
  }
  function clipped(e) {   // inside an ancestor that clips or scrolls horizontally (a scroll box is by design)
    for (var p = e.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      var c = getComputedStyle(p);
      if (/(auto|scroll|hidden|clip)/.test(c.overflowX)) { var r = p.getBoundingClientRect(); if (r.width > 0) return true; }
    }
    return false;
  }
  function desc(e) {
    var s = e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 3).join('.') : '');
    var t = (e.innerText || e.getAttribute('aria-label') || e.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    return s + (t ? ' "' + t + '"' : '');
  }
  var root = opt.root ? document.querySelector(opt.root) : document.body;
  if (!root) return [{ k: 'noroot', m: 'root ' + opt.root + ' missing' }];
  /* 1. page-level horizontal scroll */
  var de = document.documentElement;
  if (de.scrollWidth > vw + 1) out.push({ k: 'hscroll', m: 'document scrollWidth ' + de.scrollWidth + ' > viewport ' + vw });
  if (document.body.scrollWidth > vw + 1) out.push({ k: 'hscroll-body', m: 'body scrollWidth ' + document.body.scrollWidth + ' > viewport ' + vw });
  var all = [].slice.call(root.querySelectorAll('*'));
  /* 2. elements wider than the viewport / outside it horizontally (not clipped by a scroll box) */
  var wide = 0;
  all.forEach(function (e) {
    if (wide > 8) return;
    if (/^(script|style|option|path|g|svg|circle|rect|line|polyline|polygon|text|tspan|defs|use|title)$/i.test(e.tagName) || e.closest('svg')) return;
    if (!vis(e)) return;
    var cs = getComputedStyle(e); if (cs.position === 'fixed' && (e.id === 'side' || e.id === 'nav-overlay' || e.id === 'qnotes-pan')) return;
    var r = e.getBoundingClientRect();
    if ((r.right > vw + 1 || r.left < -1) && !clipped(e)) {
      if (e.closest('#side') || e.closest('#qnotes-pan') || e.closest('#o-home')) return;
      if (e.closest('.sr-only') || e.classList.contains('sr-only') || e.classList.contains('skip-link') || e.classList.contains('skip')) return;
      out.push({ k: 'offscreen', m: desc(e) + ' x ' + Math.round(r.left) + '..' + Math.round(r.right) + ' (viewport ' + vw + ')' }); wide++;
    }
  });
  /* 3. text overflowing its own box */
  var tov = 0;
  all.forEach(function (e) {
    if (tov > 10) return;
    if (!/^(BUTTON|A|LABEL|TH|TD|H1|H2|H3|H4|SPAN|DIV|LI|LEGEND|OPTION|P|B|STRONG)$/.test(e.tagName)) return;
    if (e.closest('svg') || !vis(e)) return;
    if (e.classList.contains('info-i')) return;   // its touch area is a ::after box that may stick out by design
    if (e.classList.contains('sr-only') || e.closest('.sr-only') || e.classList.contains('skip-link') || e.classList.contains('skip')) return;
    if (e.children.length > 0 && !/^(BUTTON|A|LABEL|TH|H1|H2|H3|H4)$/.test(e.tagName)) return;   // only leaf-ish boxes, except the controls
    var cs = getComputedStyle(e);
    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0) {
      if (cs.display === 'inline') return;
      var scrolls = /(auto|scroll)/.test(cs.overflowX);
      if (scrolls) return;
      var ell = cs.textOverflow === 'ellipsis' && cs.overflowX === 'hidden';
      if (ell) { if (!e.getAttribute('title') && !e.querySelector('[title]') && !(e.parentElement && e.parentElement.getAttribute('title'))) out.push({ k: 'ellipsis-no-title', m: desc(e) }); return; }
      out.push({ k: 'text-overflow', m: desc(e) + ' scrollWidth ' + e.scrollWidth + ' > clientWidth ' + e.clientWidth + ' (overflow-x ' + cs.overflowX + ')' }); tov++;
    }
  });
  /* 4. overlapping clickable elements: elementFromPoint at the centre of each control must return the control (or a child / its label) */
  var ovl = 0;
  var ctl = [].slice.call(root.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=menuitem], [onclick]')).filter(vis);
  ctl.slice(0, 400).forEach(function (e) {
    if (ovl > 8) return;
    if (e.closest('.sr-only') || e.classList.contains('sr-only') || e.classList.contains('skip-link') || e.classList.contains('skip')) return;
    if (e.closest('#side') && getComputedStyle(document.getElementById('side')).position === 'fixed' && !document.getElementById('side').classList.contains('nav-open')) return;
    var r = e.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) {   // scroll it into view first
      try { e.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (x) { /* ignore */ }
      r = e.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
    }
    function probe() {
      var rr = e.getBoundingClientRect();
      var x = Math.min(vw - 1, Math.max(0, rr.left + rr.width / 2)), y = Math.min(vh - 1, Math.max(0, rr.top + rr.height / 2));
      var top = document.elementFromPoint(x, y);
      if (!top) return null;
      if (top === e || e.contains(top) || top.contains(e)) return null;
      if (top.closest && top.closest('#toast-container, .o-notif')) return null;   // a toast on top for a few seconds is by design
      if (e.labels && [].some.call(e.labels, function (l) { return l === top || l.contains(top); })) return null;
      if (top.closest && top.closest('label') && top.closest('label').contains(e)) return null;
      return top;
    }
    var top = probe();
    if (top) { try { e.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (x) { /* ignore */ } top = probe(); }   // behind the fixed header only because of the scroll position: not a bug
    if (!top) return;
    out.push({ k: 'overlap', m: desc(e) + ' covered by ' + desc(top) }); ovl++;
  });
  /* 5. touch targets on phones */
  if (phone || opt.touch) {
    var small = 0;
    ctl.forEach(function (e) {
      if (small > 10) return;
      if (e.type === 'checkbox' || e.type === 'radio') return;
      if (e.closest('#side') && getComputedStyle(document.getElementById('side')).position === 'fixed') return;
      if (e.classList.contains('info-i') || e.classList.contains('sr-only') || e.classList.contains('skip-link') || e.classList.contains('skip')) return;
      var r = e.getBoundingClientRect();
      var primary = e.matches('.bA, .bP, .btn-primary, .mo-f button, .tbar-acts button, .sm, .bs, .o-btn') || e.tagName === 'SELECT' || e.tagName === 'INPUT' || e.tagName === 'TEXTAREA';
      if (primary && r.height < 36) { out.push({ k: 'touch', m: desc(e) + ' height ' + r.height.toFixed(1) + ' (min 36)' }); small++; }
    });
  }
  /* 6. pop-ups outside the viewport */
  [].slice.call(document.querySelectorAll('.info-pop,.dd-menu,.o-dd')).forEach(function (e) {
    if (!vis(e)) return; var r = e.getBoundingClientRect();
    if (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1) out.push({ k: 'popup-outside', m: desc(e) + ' ' + JSON.stringify([Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]) + ' vp ' + vw + 'x' + vh });
  });
  try { window.scrollTo(0, 0); var cn = document.getElementById('cnt'); if (cn) cn.scrollTop = 0; var mb = document.getElementById('mo-b'); if (mb) mb.scrollTop = 0; } catch (x) { /* ignore */ }
  return out;
};

async function audit(page, opt) { return page.evaluate(AUDIT, opt || {}); }

/* dedupe + count */
function summarize(issues) {
  var m = Object.create(null);
  issues.forEach(function (i) { var key = i.k + ' ' + i.m; m[key] = (m[key] || 0) + 1; });
  return m;
}


/* worst text contrast of the visible text of the page (computed from the computed styles, backgrounds composited up the tree) */
function contrastWorst() {
  function parse(c) { var m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return null; var p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
  function over(f, b) { var a = f.a; return { r: f.r * a + b.r * (1 - a), g: f.g * a + b.g * (1 - a), b: f.b * a + b.b * (1 - a), a: 1 }; }
  function lum(c) { var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); }
  function bgOf(e) { var layers = []; for (var p = e; p; p = p.parentElement) { var cs = getComputedStyle(p); var c = parse(cs.backgroundColor); if (cs.backgroundImage !== 'none' && /gradient|url/.test(cs.backgroundImage)) { return null; } if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; } } var base = { r: 255, g: 255, b: 255, a: 1 }; var dark = document.documentElement.getAttribute('data-theme') === 'dark'; if (dark) base = { r: 20, g: 22, b: 26, a: 1 }; for (var i = layers.length - 1; i >= 0; i--) base = over(layers[i], base); return base; }
  var out = [], seen = {};
  var w = document.createTreeWalker(document.body, 4, null), n;
  while ((n = w.nextNode())) {
    var t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (!t) continue;
    var e = n.parentElement; if (!e || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(e.tagName)) continue;
    var r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    var cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
    var hid = false; for (var q = e; q; q = q.parentElement) { var s2 = getComputedStyle(q); if (s2.display === 'none' || s2.visibility === 'hidden' || +s2.opacity === 0 || q.hidden) { hid = true; break; } if (q.classList && q.classList.contains('sr-only')) { hid = true; break; } } if (hid) continue;
    var bg = bgOf(e); if (!bg) continue;
    var fg = parse(cs.color); if (!fg) continue; fg = over({ r: fg.r, g: fg.g, b: fg.b, a: fg.a * (+cs.opacity || 1) }, bg);
    var l1 = lum(fg), l2 = lum(bg), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    var key = cs.color + '|' + bg.r + bg.g + bg.b + '|' + cs.fontSize;
    if (seen[key]) continue; seen[key] = 1;
    var size = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight, 10) >= 700, large = size >= 24 || (size >= 18.66 && bold);
    out.push({ ratio: Math.round(ratio * 100) / 100, need: large ? 3 : 4.5, t: t.slice(0, 40) + ' (' + e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '') + ' ' + cs.fontSize + ')', fg: cs.color, bg: 'rgb(' + Math.round(bg.r) + ',' + Math.round(bg.g) + ',' + Math.round(bg.b) + ')' });
  }
  return out.filter(function (o) { return o.ratio < o.need; }).sort(function (a, b) { return a.ratio - b.ratio; });
}

module.exports = { api: api, sessionCookie: sessionCookie, contrastWorst: contrastWorst, puppeteer: puppeteer, launch: launch, open: open, audit: audit, AUDIT: AUDIT, summarize: summarize, sleep: sleep, ACC: ACC };
