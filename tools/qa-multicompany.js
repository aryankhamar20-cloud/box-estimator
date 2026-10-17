#!/usr/bin/env node
/*
 * QA-1 multi-company proof, driven through the REAL app in headless Chrome against tools/mock-api.js (fictional data only, never a real database).
 *
 *   node tools/qa-multicompany.js [--port 8871] [--keep] [--only name,name] [--shots dir]
 *
 * It uses (or starts, and then stops again) the mock on 127.0.0.1:<port>, resets it, fills TWO companies with recognisable data
 * (every text of company 1 carries "ZZC1", of company 2 "ZZC2", of the company the script creates "ZZC3") and then looks for a tag in the
 * wrong place: on every page, in every dialog, in the data the screens hold in memory (DB, the Store), in localStorage / sessionStorage,
 * in prints, share texts, CSV files, search results. Each test prints PASS / FAIL with the reason; exit code 1 when anything failed.
 *
 * Own headless Chrome with a temporary profile and one cookie jar per "browser" (never the owner's Chrome).
 */
'use strict';
var fs = require('fs'), path = require('path'), cp = require('child_process');
var puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); }   // dev tool: no package.json here, the Hub's copy is reused
var L = require('../tests/lib-mock.js');

var argv = process.argv.slice(2), opt = {};
for (var i = 0; i < argv.length; i++) { if (argv[i].slice(0, 2) === '--') { opt[argv[i].slice(2)] = (argv[i + 1] && argv[i + 1].slice(0, 2) !== '--') ? argv[++i] : true; } }
var PORT = Number(opt.port || process.env.QA_PORT || 8871), BASE = 'http://127.0.0.1:' + PORT;
var CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
var ONLY = opt.only ? String(opt.only).split(',') : null;
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

/* ---------------------------------------------------------------- results */
var results = [];
function check(aspect, name, ok, detail) {
  results.push({ aspect: aspect, name: name, ok: !!ok, detail: ok ? '' : String(detail || '') });
  console.log((ok ? '  PASS ' : '  FAIL ') + '[' + aspect + '] ' + name + (ok ? '' : '  <- ' + String(detail || '').slice(0, 400)));
}
var BUGS = [];
function bug(id, text) { BUGS.push(id + ': ' + text); }

/* ---------------------------------------------------------------- the mock */
var mockProc = null;
async function ensureMock() {
  var up = false;
  try { var r = await fetch(BASE + '/api/_mock/log'); up = r.ok; } catch (e) { up = false; }
  if (!up) {
    mockProc = cp.spawn(process.execPath, [path.join(__dirname, 'mock-api.js'), String(PORT)], { stdio: 'ignore' });
    for (var n = 0; n < 50; n++) { await sleep(100); try { var r2 = await fetch(BASE + '/api/_mock/log'); if (r2.ok) { up = true; break; } } catch (e) { /* not yet */ } }
    if (!up) throw new Error('the mock did not start on port ' + PORT);
  }
  await fetch(BASE + '/api/_mock/reset', { method: 'POST' });
}

/* ---------------------------------------------------------------- seeding through the API (admin) */
var PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
var IDS = {};     // per company: ids of what was created
async function ok201(r, what) { if (!r || r.status >= 300) throw new Error('seed failed: ' + what + ' -> ' + (r && r.status) + ' ' + (r && r.text)); return r.body; }
async function seedCompany(adm, c) {
  var tag = 'ZZC' + c;
  await ok201(await adm.req('POST', 'companies/switch', { company_id: c }, { noCompany: true }), 'switch ' + c);
  adm.setCompany(c);
  var ids = IDS[c] = {};
  ids.customer = (await ok201(await adm.req('POST', 'customers', { name: tag + ' Customer', city: tag + 'City', email: tag.toLowerCase() + '@example.test' }), 'customer')).id;
  ids.brand = (await ok201(await adm.req('POST', 'brands', { name: tag + ' Brand' }), 'brand')).id;
  ids.product = (await ok201(await adm.req('POST', 'products', { name: tag + ' Product' }), 'product')).id;
  await ok201(await adm.req('PUT', 'prices', { cells: [{ brand_id: ids.brand, product_id: ids.product, unit_cost: String(100 * c) }] }), 'prices');
  ids.pricelist = (await ok201(await adm.req('POST', 'pricelists', { name: tag + ' List', copy_from_matrix: true }), 'pricelist')).id;
  ids.template = (await ok201(await adm.req('POST', 'bom-templates', { name: tag + ' Template', group_id: null, specs: '', tags: [], is_active: true, items: [{ product_id: ids.product, brand_id: ids.brand, qty: 1 }] }), 'template')).id;
  ids.quotes = [];
  var titles = c === 1 ? ['ZZC1 Quote A', 'ZZC1 Quote B'] : ['ZZC2 Quote A'];
  for (var t of titles) {
    var q = (await ok201(await adm.req('POST', 'quotes', { quote: { title: t, customer_name: tag + ' Customer', customer_id: ids.customer, quote_date: '2026-10-14', gst_enabled: true,
      boms: [{ name: 'Box', qty: 1, items: [{ product_id: ids.product, brand_id: ids.brand, qty: 2 }] }] } }), 'quote ' + t)).quote;
    ids.quotes.push(q);
  }
  var st = await ok201(await adm.req('GET', 'settings'), 'settings');
  var sset = await ok201(await adm.req('PATCH', 'settings', { expected_updated_at: st.updated_at, tagline: tag + ' Tagline', legal_name: tag + ' Legal Name', address: tag + ' Street 1', phone: '+91 9' + c + '00000000', quote_prefix: c === 1 ? 'AAA' : 'BBB' }), 'settings');
  if (c === 1) {                                                               // only company 1 has a logo
    var csrf = (await adm.req('GET', 'auth/me')).body.csrf_token;
    var fd = new FormData(); fd.append('file', new Blob([PNG], { type: 'image/png' }), 'logo.png'); fd.append('expected_updated_at', sset.updated_at);
    var lr = await adm.f(BASE + '/api/settings/logo', { method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': csrf, 'X-Estimator-Company': String(c) }, body: fd });
    if (lr.status !== 201) throw new Error('logo upload failed: ' + lr.status + ' ' + (await lr.text()));
  }
}
async function seedAll() {
  var adm = await L.login(BASE, 'admin');
  await seedCompany(adm, 1);
  await seedCompany(adm, 2);
  await adm.req('POST', 'companies/switch', { company_id: 1 }, { noCompany: true });
}
async function apiAs(who, company) {
  var c = await L.login(BASE, who);
  if (company) { var r = await c.req('POST', 'companies/switch', { company_id: company }, { noCompany: true }); if (r.status === 200) c.setCompany(company); }
  return c;
}

/* ---------------------------------------------------------------- the browser */
var browser;
async function newContext() {
  if (typeof browser.createBrowserContext === 'function') return browser.createBrowserContext();
  return browser.createIncognitoBrowserContext();
}
var ACC = { admin: ['admin@mock.test', 'mock-admin-pass-1'], manager: ['manager@mock.test', 'mock-manager-pass-1'], user: ['user@mock.test', 'mock-user-pass-1'] };
async function openPage(ctx, o) {
  o = o || {};
  var page = await ctx.newPage();
  await page.setViewport({ width: 1366, height: 900 });
  page.__errors = [];
  page.on('pageerror', function (e) { page.__errors.push('PAGEERROR ' + e.message); });
  page.on('console', function (m) { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) page.__errors.push('console.error ' + m.text()); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (o.intercept) await o.intercept(page);
  await page.goto(BASE + '/?api=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#sl-email, #hd-company-name', { timeout: 30000 });
  return page;
}
async function signIn(page, email, password) {
  await page.waitForSelector('#sl-email', { visible: true });
  await page.click('#sl-email', { clickCount: 3 }); await page.type('#sl-email', email);
  await page.click('#sl-pass', { clickCount: 3 }); await page.type('#sl-pass', password);
  await page.keyboard.press('Enter');
  await page.waitForFunction('typeof CURRENT_USER !== "undefined" && CURRENT_USER && typeof SrvSales !== "undefined" && SrvSales.ready === true', { timeout: 30000 });
  await settle(page);
}
async function launchAs(who, o) {
  var ctx = await newContext();
  var page = await openPage(ctx, o);
  await signIn(page, ACC[who][0], ACC[who][1]);
  return { ctx: ctx, page: page };
}
async function settle(page, ms) {
  for (var i = 0; i < 80; i++) {
    var st = await page.evaluate(function () { try { return { b: Store.busy(), r: (typeof SrvSales === 'undefined') ? true : SrvSales.ready !== false }; } catch (e) { return { b: 0, r: true }; } });
    if (st.b === 0 && st.r) { await sleep(ms || 250); var b2 = await page.evaluate(function () { try { return Store.busy(); } catch (e) { return 0; } }); if (b2 === 0) return; }
    else await sleep(100);
  }
}

/* what a person can see or inspect at this moment: text, field values, images, memory, storage */
async function dumpAll(page) {
  return page.evaluate(function () {
    function safe(fn) { try { return fn(); } catch (e) { return ''; } }
    var moOpen = !!(document.getElementById('mo') && document.getElementById('mo').classList.contains('on'));
    var vals = Array.prototype.filter.call(document.querySelectorAll('input,textarea,select'), function (e) { return moOpen || !e.closest('#mo'); }).map(function (e) { return e.type === 'password' ? '' : (e.value || ''); }).join(' | ');   // fields of a CLOSED dialog are hidden: only an open one counts
    var imgs = Array.prototype.map.call(document.querySelectorAll('img'), function (e) { return (e.getAttribute('src') || '').slice(0, 60) + '#' + (e.alt || ''); }).join(' ; ');
    var ls = {}; safe(function () { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); ls[k] = localStorage.getItem(k); } });
    var ss = {}; safe(function () { for (var i = 0; i < sessionStorage.length; i++) { var k = sessionStorage.key(i); ss[k] = sessionStorage.getItem(k); } });
    return {
      text: document.body.innerText, vals: vals, imgs: imgs,
      html: safe(function () { return document.getElementById('cnt') ? document.getElementById('cnt').innerHTML : ''; }) + safe(function () { var mo = document.getElementById('mo'); return (mo && mo.classList.contains('on') && document.getElementById('mo-b')) ? document.getElementById('mo-b').innerHTML : ''; }),   // a closed dialog keeps its old markup hidden: only an open one counts
      memory: safe(function () { return JSON.stringify({ DB: DB, CO: CO, COMPANIES: COMPANIES, BLD: BLD, boot: (Store.boot && Store.boot.raw) || null, dash: (typeof SrvSales !== 'undefined') ? SrvSales.dash : null }); }),
      ls: JSON.stringify(ls), lsKeys: Object.keys(ls), ss: JSON.stringify(ss)
    };
  });
}
function tagsIn(d, where) {
  var out = {};
  ['text', 'vals', 'imgs', 'html', 'memory', 'ls', 'ss'].forEach(function (k) {
    var m = String(d[k] || '').match(/ZZC[0-9]/g) || [];
    m.forEach(function (t) { (out[t] = out[t] || []).push(k); });
  });
  return out;
}
/* scan: nothing of the other companies may show; where === list of keys to look at (default all) */
function foreign(d, own) {
  var found = tagsIn(d), bad = [];
  Object.keys(found).forEach(function (t) { if (t !== 'ZZC' + own) bad.push(t + ' in ' + Array.from(new Set(found[t])).join('+')); });
  return bad;
}

var PAGES = ['dash', 'quotes', 'customers', 'masters', 'price', 'pricelist', 'invoices', 'purchase', 'profile', 'settings', 'companies', 'users'];
async function showPage(page, pg) { await page.evaluate(function (p) { go(p); }, pg); await settle(page, 150); }
/* every page, every Masters tab, the activity dialog and the global search of the company that is open now */
async function tour(page, own, label, o) {
  o = o || {};
  var problems = [];
  async function look(what) { var d = await dumpAll(page); var f = foreign(d, own); if (f.length) problems.push(what + ': ' + f.join(', ')); return d; }
  for (var pg of PAGES) {
    await showPage(page, pg);
    var d = await look(pg);
    if (pg === 'masters') {
      var tabs = await page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.mtab'), function (e) { return e.id; }); });
      for (var tb of tabs) { await page.evaluate(function (id) { var e = document.getElementById(id); if (e) e.click(); }, tb); await settle(page, 100); await look('masters/' + tb); }
    }
    if (o.expect && o.expect[pg]) {
      var need = o.expect[pg];
      if (String(d.text + d.vals).indexOf(need) < 0) problems.push(pg + ': does not show its own "' + need + '"');
    }
  }
  await page.evaluate(function () { if (typeof showActivityLog === 'function') showActivityLog(); }); await settle(page, 200);
  await look('activity dialog');
  await page.evaluate(function () { if (typeof closeMo === 'function') closeMo(); });
  await showPage(page, 'dash');
  check(o.aspect || 'data isolation', label + ': ' + PAGES.length + ' pages, Masters tabs and the activity dialog show nothing of another company', problems.length === 0, problems.join(' || '));
  return problems;
}
async function headerName(page) { return page.evaluate(function () { return document.getElementById('hd-company-name').textContent.trim(); }); }
async function active(page) { return page.evaluate(function () { return { ui: CURRENT_COMPANY_ID, store: String(Store.session.activeCompanyId), hdr: document.getElementById('hd-company-name').textContent.trim() }; }); }
async function serverActive(page) { return page.evaluate(async function () { var r = await fetch('/api/companies', { credentials: 'same-origin' }); var j = await r.json(); return String(j.active); }); }
/* switch through the real dropdown */
async function uiSwitch(page, cid) {
  await page.evaluate(function () { var b = document.querySelector('.hd-company-chip'); if (b) b.click(); });
  await sleep(120);
  var ok = await page.evaluate(function (id) { var b = document.querySelector('#co-dd .o_switch_company_item[data-cid="' + id + '"]'); if (!b) return false; b.click(); return true; }, String(cid));
  if (!ok) return false;
  await page.waitForFunction('CURRENT_COMPANY_ID === "' + cid + '"', { timeout: 20000 });
  await settle(page);
  return true;
}
var CO_NAME = { 1: 'Mock Solar Pvt Ltd', 2: 'Mock Power Co' };

/* ---------------------------------------------------------------- the tests */
var TESTS = [];
function test(name, fn) { TESTS.push({ name: name, fn: fn }); }

/* 1 ─ sign in as each role: what the switcher offers ------------------------------------------------------------------ */
test('roles-and-switcher', async function () {
  for (var who of ['admin', 'manager', 'user']) {
    var s = await launchAs(who);
    var p = s.page;
    var info = await p.evaluate(function () {
      var items = Array.prototype.map.call(document.querySelectorAll('#co-dd .o_switch_company_item'), function (e) { return e.textContent.trim().replace(/\s+/g, ' '); });
      return { items: items, role: CURRENT_USER.role, company: CURRENT_COMPANY_ID, hdr: document.getElementById('hd-company-name').textContent.trim(), perms: CURRENT_USER.permissions };
    });
    var names = info.items.filter(function (t) { return !/Add Company/.test(t); });
    if (who === 'user') {
      check('users and roles', 'user: the switcher lists company 1 only', names.length === 1 && /Mock Solar/.test(names[0]), JSON.stringify(info.items));
      await p.evaluate(function () { switchCompany('2'); }); await sleep(600);
      var a = await active(p);
      check('users and roles', 'user: switchCompany(2) is refused on the screen and the company stays 1', a.ui === '1' && a.store === '1' && (await serverActive(p)) === '1', JSON.stringify(a));
      var raw = await p.evaluate(async function () { var r = await fetch('/api/companies/switch', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': Store.session.csrf }, body: JSON.stringify({ company_id: 2 }) }); return r.status; });
      check('users and roles', 'user: the server refuses a direct switch to company 2 (403)', raw === 403, raw);
      var hdr2 = await p.evaluate(async function () { var r = await fetch('/api/customers', { credentials: 'same-origin', headers: { 'X-Estimator-Company': '2' } }); return r.status; });
      check('users and roles', 'user: a request that names company 2 gets 409, no data', hdr2 === 409, hdr2);
    } else {
      check('users and roles', who + ': the switcher lists companies 1 and 2' + (who === 'admin' ? ' and "+ Add Company"' : ' and no "+ Add Company"'),
        names.length === 2 && (who === 'admin') === info.items.some(function (t) { return /Add Company/.test(t); }), JSON.stringify(info.items));
    }
    check('UI switch', who + ': header shows the company the person starts in', info.hdr === CO_NAME[info.company] && info.company === '1', JSON.stringify(info));
    await s.ctx.close();
  }
});

/* 2 ─ the same person, back and forth, every page each time ------------------------------------------------------------ */
async function bounceTour(who, rounds) {
  var s = await launchAs(who), p = s.page;
  var expect = function (c) { return { customers: 'ZZC' + c + ' Customer', quotes: 'ZZC' + c + ' Quote A' }; };
  await tour(p, 1, who + ' in company 1 (start)', { expect: expect(1) });
  for (var r = 0; r < rounds; r++) {
    for (var c of [2, 1]) {
      var t0 = Date.now();
      await uiSwitch(p, c);
      var a = await active(p);
      check('UI switch', who + ': switch #' + (r * 2 + (c === 2 ? 1 : 2)) + ' to company ' + c + ' (UI, store, server and header agree)',
        a.ui === String(c) && a.store === String(c) && a.hdr === CO_NAME[c] && (await serverActive(p)) === String(c), JSON.stringify(a));
      var figs = await p.evaluate(function () { return { dash: SrvSales.dash && SrvSales.dash.quotes && SrvSales.dash.quotes.total, list: DB.quotes.length }; });
      check('data isolation', who + ': company ' + c + ' dashboard total and quote list agree with that company (' + (c === 1 ? 2 : 1) + ' quote' + (c === 1 ? 's' : '') + '): ' + JSON.stringify(figs), figs.dash === (c === 1 ? 2 : 1) && figs.list === figs.dash, JSON.stringify(figs));
      await tour(p, c, who + ' after switching to company ' + c + ' (round ' + (r + 1) + ')', { expect: expect(c) });
    }
  }
  var errs = p.__errors.slice();
  check('UI switch', who + ': no page error or console.error during the whole run', errs.length === 0, errs.join(' | '));
  await s.ctx.close();
}
test('admin-bounce', async function () { await bounceTour('admin', 2); });
test('manager-bounce', async function () { await bounceTour('manager', 2); });


/* 3 ─ rapid switching and slow answers ------------------------------------------------------------------------------------ */
/* request interception: a rule {re, ms, company} makes the ANSWER of a GET slow: the server answers at once (so it knows the company of that moment) and the
   answer reaches the page `ms` later = a slow network on the way back. (x-mock-delay would delay the processing instead, and the server would then refuse the old company's request with 409.) */
async function withDelays(ctx) {
  var page = await openPage(ctx, { intercept: async function (pg) {
    await pg.setRequestInterception(true);
    pg.__rules = [];
    pg.on('request', function (req) {
      var h = Object.assign({}, req.headers()), url = req.url(), rule = null;
      for (var r of pg.__rules) { if (r.re.test(url) && req.method() === 'GET' && (!r.company || h['x-estimator-company'] === r.company)) { rule = r; break; } }
      if (!rule) { req.continue().catch(function () {}); return; }
      pg.__delayed = (pg.__delayed || 0) + 1;
      (async function () {
        var cookies = await pg.cookies(BASE), ch = cookies.map(function (c) { return c.name + '=' + c.value; }).join('; ');
        delete h['accept-encoding'];
        var res = await fetch(url, { headers: Object.assign({}, h, { cookie: ch }) });
        var body = Buffer.from(await res.arrayBuffer());
        await sleep(rule.ms);
        var hh = {}; res.headers.forEach(function (v, k) { if (!/^(content-length|content-encoding|transfer-encoding|connection)$/i.test(k)) hh[k] = v; });
        await req.respond({ status: res.status, headers: hh, body: body });
      })().catch(function () { req.continue().catch(function () {}); });
    });
  } });
  return page;
}
function leakIn(dump, own) { return foreign(dump, own); }
test('rapid-switching', async function () {
  for (var who of ['admin', 'manager']) {
    var ctx = await newContext(), page = await withDelays(ctx);
    await signIn(page, ACC[who][0], ACC[who][1]);
    // 1. thirty switches as fast as the app lets us, no waiting in between
    var seq = [];
    for (var n = 0; n < 30; n++) seq.push(n % 2 === 0 ? '2' : '1');
    await page.evaluate(async function (seq) { for (var i = 0; i < seq.length; i++) { switchCompany(seq[i]); await new Promise(function (r) { setTimeout(r, 25); }); } }, seq);
    await sleep(2500); await settle(page, 500);
    var a = await active(page), srv = await serverActive(page);
    var d = await dumpAll(page);
    var wantTag = a.ui, f = foreign(d, wantTag);
    check('UI switch', who + ': after 30 quick switches UI, store, header and server name the same company (' + a.ui + ')', a.ui === a.store && a.ui === srv && a.hdr === CO_NAME[a.ui], JSON.stringify({ a: a, srv: srv }));
    check('data isolation', who + ': after 30 quick switches nothing of the other company is on screen, in memory or in storage', f.length === 0, f.join(', '));
    // 2. a slow answer of the old company arrives after the switch to the other one
    for (var round = 0; round < 2; round++) {
      var from = round === 0 ? '2' : '1', to = round === 0 ? '1' : '2';
      if ((await active(page)).ui !== from) { await uiSwitch(page, from); }
      page.__rules = [{ re: /\/api\/(quotes|invoices|purchase-orders|dashboard|activity|customers|brands|products|prices|sell-prices|pricelists|bom-templates|units|product-categories|bom-groups|settings)/, ms: 1800, company: to }];
      await page.evaluate(function (c) { switchCompany(c); }, to);
      await page.waitForFunction('CURRENT_COMPANY_ID === "' + to + '"', { timeout: 20000 });
      await sleep(250);
      await page.evaluate(function (c) { switchCompany(c); }, from);                 // changed my mind at once: back
      await page.waitForFunction('CURRENT_COMPANY_ID === "' + from + '"', { timeout: 20000 });
      await sleep(3500); page.__rules = []; await settle(page, 400);
      var a2 = await active(page), d2 = await dumpAll(page);
      var f2 = foreign(d2, from);
      var where = f2.length ? await page.evaluate(function (tag) { var o = []; Object.keys(DB).forEach(function (k) { if (JSON.stringify(DB[k]).indexOf(tag) >= 0) o.push('DB.' + k); }); if (JSON.stringify(CO).indexOf(tag) >= 0) o.push('CO'); if (typeof SrvSales !== 'undefined' && JSON.stringify(SrvSales.dash).indexOf(tag) >= 0) o.push('SrvSales.dash'); return o.join(','); }, 'ZZC' + to) : '';
      check('data isolation', who + ': a slow answer of company ' + to + ' that arrives after the switch back to ' + from + ' does not fill the screens of ' + from, a2.ui === from && f2.length === 0, f2.join(', ') + ' in ' + where + ' ' + JSON.stringify(a2));
      // and the lists really are the company's own
      var lists = await page.evaluate(function () { return { quotes: DB.quotes.map(function (q) { return q.title; }), customers: DB.customers.map(function (c) { return c.name; }), activity: DB.activity.length, dash: SrvSales.dash && SrvSales.dash.quotes && SrvSales.dash.quotes.total }; });
      check('data isolation', who + ': company ' + from + ' lists after the race are its own (' + lists.quotes.length + ' quotes)', lists.quotes.every(function (t) { return new RegExp('^ZZC' + from).test(t) || !/ZZC/.test(t); }) && lists.customers.every(function (t) { return !/ZZC/.test(t) || t.indexOf('ZZC' + from) === 0; }), JSON.stringify(lists));
    }
    check('harness', who + ': the interception really delayed answers (' + (page.__delayed || 0) + ' requests)', (page.__delayed || 0) > 5, page.__delayed);
    var errs = page.__errors.slice();
    check('UI switch', who + ': no page error during the race', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
});


/* 4 ─ dialogs, the half-done estimate and its draft do not follow the person into the other company -------------------------- */
async function startEstimateIn(page, cid) {
  return page.evaluate(function (c) {
    newQuote(true); addBOM();
    var p = DB.products.filter(function (x) { return x.n === 'ZZC' + c + ' Product'; })[0], b = DB.brands.filter(function (x) { return x.n === 'ZZC' + c + ' Brand'; })[0];
    BLD.customer = 'ZZC' + c + ' Draft Customer'; BLD.project = 'ZZC' + c + ' Draft Project';
    activeBOM().items.push({ id: uid(), pid: p.id, bid: b.id, qty: 3, cr: null, rate: gP(b.id, p.id), mr: null, note: 'ZZC' + c + ' note' });
    go('build'); autoSaveSchedule();
    return { dirty: _bldDirty(), items: activeBOM().items.length };
  }, cid);
}
test('dialogs-and-drafts', async function () {
  var s = await launchAs('admin'), p = s.page;
  var adm = await apiAs('admin', null);                         // another login of the same person: reads the server drafts
  // a. a half-typed dialog is closed by the switch and its text does not come along
  await showPage(p, 'customers');
  await p.evaluate(function () { openAddCustomer(); });
  await p.waitForSelector('#c-name', { visible: true });
  await p.type('#c-name', 'ZZC1 typed in a dialog');
  await uiSwitch(p, 2);
  var mo = await p.evaluate(function () { return { open: document.getElementById('mo').classList.contains('on'), val: (document.getElementById('c-name') || {}).value || '' }; });
  var d = await dumpAll(p);
  check('UI switch', 'a half-typed "New customer" dialog is closed by the switch and nothing of it is left on screen', !mo.open && foreign(d, 2).length === 0, JSON.stringify(mo) + foreign(d, 2).join(','));
  await uiSwitch(p, 1);
  // b. an estimate in the builder
  var st = await startEstimateIn(p, 1);
  check('drafts', 'a half-done estimate exists in company 1 (' + st.items + ' item)', st.dirty && st.items === 1, JSON.stringify(st));
  await uiSwitch(p, 2);
  var b2 = await p.evaluate(function () { return { cid: CURRENT_COMPANY_ID, cust: BLD.customer, project: BLD.project, boms: BLD.boms.length, bldCid: BLD._cid, page: PAGE }; });
  check('drafts', 'the builder of company 2 starts empty (no customer, no BOM, belongs to company 2)', b2.cust === '' && b2.project === '' && b2.boms === 0 && String(b2.bldCid) === '2', JSON.stringify(b2));
  await sleep(1500);                                            // the "unsaved draft" check runs 600 ms after a switch
  var prompt2 = await p.evaluate(function () { var mo = document.getElementById('mo'); return (mo && mo.classList.contains('on')) ? document.getElementById('mo-b').innerText : ''; });
  check('drafts', 'company 2 does not offer the estimate typed in company 1 ("Unsaved draft found")', !/ZZC1|not saved/.test(prompt2), prompt2.slice(0, 200));
  var d2 = await dumpAll(p);
  check('drafts', 'nothing of the company 1 estimate is on screen, in memory or in storage after the switch', foreign(d2, 2).length === 0, foreign(d2, 2).join(', '));
  var srvDraft = await p.evaluate(async function () { var r = await fetch('/api/drafts/new', { credentials: 'same-origin', headers: { 'X-Estimator-Company': '2' } }); return [r.status, (await r.text()).slice(0, 120)]; });
  check('drafts', 'the server holds NO draft in company 2 (status ' + srvDraft[0] + ')', srvDraft[0] === 404, JSON.stringify(srvDraft));
  // c. back in company 1 the same estimate is offered, with its own text
  await uiSwitch(p, 1);
  await p.waitForFunction('(function(){ var mo = document.getElementById("mo"); return mo && mo.classList.contains("on") && /ZZC1 Draft Customer/.test(document.getElementById("mo-b").innerText); })()', { timeout: 8000 }).then(function () { check('drafts', 'back in company 1 the estimate is offered again ("Unsaved draft found")', true); }, async function () { check('drafts', 'back in company 1 the estimate is offered again ("Unsaved draft found")', false, 'no prompt: ' + await p.evaluate(function () { return document.getElementById('mo-b').innerText.slice(0, 120); })); });
  await p.evaluate(function () { if (typeof restoreDraft === 'function') restoreDraft(); }); await sleep(600);
  var rest = await p.evaluate(function () { return { cust: BLD.customer, items: BLD.boms.length ? BLD.boms[0].items.length : 0, cid: BLD._cid }; });
  check('drafts', 'Restore brings back customer and item of company 1', rest.cust === 'ZZC1 Draft Customer' && rest.items === 1 && String(rest.cid) === '1', JSON.stringify(rest));
  await p.evaluate(function () { newQuote(true); autoSaveClear(); }); await sleep(300);
  // d. a draft that the OLD behaviour left in company 2's slot (an estimate of company 1) is not offered there
  await uiSwitch(p, 2);
  var planted = await p.evaluate(async function () {
    var r = await fetch('/api/drafts/new', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': Store.session.csrf, 'X-Estimator-Company': '2' },
      body: JSON.stringify({ payload: { bld: { customer: 'ZZC1 planted draft', _cid: '1', boms: [{ name: 'x', items: [{ id: 1, pid: '1', bid: '1', qty: 1 }] }] }, ts: new Date().toISOString() } }) });
    return r.status;
  });
  await uiSwitch(p, 1); await p.evaluate(function () { newQuote(true); autoSaveClear(); }); await sleep(300);
  await uiSwitch(p, 2); await sleep(1800);
  var pr = await p.evaluate(function () { var mo = document.getElementById('mo'); return (mo && mo.classList.contains('on')) ? document.getElementById('mo-b').innerText : ''; });
  check('drafts', 'a draft of company 1 found in the slot of company 2 (planted, status ' + planted + ') is not offered there', planted === 200 && !/ZZC1|not saved/.test(pr), planted + ' ' + pr.slice(0, 150));
  var errs = p.__errors.slice();
  check('UI switch', 'no page error in the dialog/draft run', errs.length === 0, errs.join(' | '));
  await ctxClose(s);
});
async function ctxClose(s) { try { await s.ctx.close(); } catch (e) { /* ignore */ } }


/* a person made through the API (admin), password already changed so the sign-in is plain */
async function makeUser(email, name, role, companies) {
  var adm = await apiAs('admin', null);
  var r = await adm.req('POST', 'users', { email: email, full_name: name, role: role, companies: companies, password: 'qa-initial-pass-1' }, { noCompany: true });
  if (r.status !== 201) throw new Error('could not create ' + email + ': ' + r.status + ' ' + r.text);
  var c = L.makeClient(BASE);
  var li = await c.loginWith(email, 'qa-initial-pass-1');
  if (li.status !== 200) throw new Error('first login of ' + email + ': ' + li.status + ' ' + li.text);
  var cp = await c.req('POST', 'auth/change-password', { current_password: 'qa-initial-pass-1', new_password: 'qa-final-pass-1' }, { noCompany: true });
  if (cp.status !== 200) throw new Error('password change of ' + email + ': ' + cp.status + ' ' + cp.text);
  return { id: r.body.id, email: email, password: 'qa-final-pass-1' };
}
async function launchWith(email, password, o) {
  var ctx = await newContext();
  var page = await openPage(ctx, o);
  await signIn(page, email, password);
  return { ctx: ctx, page: page };
}
async function customersOf(adm, c) {
  await adm.req('POST', 'companies/switch', { company_id: c }, { noCompany: true }); adm.setCompany(c);
  var r = await adm.req('GET', 'customers?limit=200');
  return (r.body && r.body.rows ? r.body.rows : []).map(function (x) { return x.name; });
}
async function dialogInfo(page) {   // the dialog that is open now (a question, or a form): its kind, text and title
  return page.evaluate(function () {
    var ask = document.querySelector('.ask-ov');
    if (ask) return { open: true, kind: 'ask', text: ask.innerText, title: (ask.querySelector('.ask-title') || {}).innerText || '' };
    var mo = document.getElementById('mo');
    return { open: !!(mo && mo.classList.contains('on')), kind: 'form', text: document.getElementById('mo-b') ? document.getElementById('mo-b').innerText : '', title: document.getElementById('mo-h') ? document.getElementById('mo-h').innerText : '' };
  });
}
async function askPress(page, which) {   // press OK (the filled button) or Cancel of the question that is open
  return page.evaluate(function (w) { var f = document.querySelector('.ask-ov .ask-f'); if (!f) return false; var b = w === 'ok' ? f.querySelector('.btn-primary, .text-danger') : f.querySelector('.btn-secondary:not(.text-danger)'); if (!b) return false; b.click(); return true; }, which);
}
async function reloadApp(page) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  try { await page.waitForFunction('typeof CURRENT_USER !== "undefined" && CURRENT_USER && typeof SrvSales !== "undefined" && SrvSales.ready === true', { timeout: 30000 }); }
  catch (e) { throw new Error('the app did not come up after a reload; ready=' + (await page.evaluate(function () { return String(SrvSales.ready) + ' busy=' + Store.busy() + ' cid=' + CURRENT_COMPANY_ID + ' store=' + (Store.session && Store.session.activeCompanyId); })) + ' loadAll=' + (await page.evaluate(function () { return SrvSales.loadAll().then(function () { return 'ok'; }, function (e) { return e.status + ' ' + e.kind + ' ' + e.message; }); })) + ' errors=' + page.__errors.slice(-3).join(' | ')); }
  await settle(page);
}

/* 5 ─ two tabs of one browser: A moves to company 2, B still shows company 1 ------------------------------------------------ */
test('two-tabs', async function () {
  var ctx = await newContext();
  var A = await openPage(ctx); await signIn(A, ACC.admin[0], ACC.admin[1]);
  var B = await openPage(ctx);                                    // the same browser: the same session cookie
  await B.waitForFunction('typeof CURRENT_USER !== "undefined" && CURRENT_USER && SrvSales.ready === true', { timeout: 30000 }); await settle(B);
  check('UI switch', 'tab B opens in the same session and shows company 1', (await active(B)).ui === '1', JSON.stringify(await active(B)));
  await A.bringToFront(); await uiSwitch(A, 2);
  await B.bringToFront();
  // B (still showing company 1) tries to read and to write
  await B.evaluate(function () { go('quotes'); }); await sleep(900);
  var dlg = await dialogInfo(B);
  check('tabs', 'tab B: opening a page after the switch in tab A raises the "Company changed" question (not a silent wrong-company read)', dlg.open && /switched company/i.test(dlg.text) && /Reload/.test(dlg.text), JSON.stringify(dlg).slice(0, 300));
  var w = await B.evaluate(function () { return Store.save('customers', { name: 'ZZC1 written by a stale tab' }).then(function () { return 'saved'; }, function (e) { return e.status + ' ' + e.kind + ' ' + e.message; }); });
  check('tabs', 'tab B: a write is refused with 409 company_changed', /^409 company/.test(w), w);
  var q = await B.evaluate(function () { return Store.save('quotes', { title: 'ZZC1 stale quote', customer_name: 'x', quote_date: '2026-10-14', boms: [{ name: 'B', qty: 1, items: [{ product_id: DB.products[0].id, brand_id: DB.brands[0].id, qty: 1 }] }] }).then(function () { return 'saved'; }, function (e) { return e.status + ' ' + e.kind; }); });
  check('tabs', 'tab B: saving a quote is refused too', /^409 company/.test(q), q);
  var d = await B.evaluate(function () { return Store.save('drafts', { payload: { bld: { customer: 'ZZC1 stale draft' } } }, { key: 'new', quiet: true }).then(function () { return 'saved'; }, function (e) { return e.status + ' ' + e.kind; }); });
  check('tabs', 'tab B: the draft autosave is refused too', /^409 company/.test(d), d);
  var adm = await apiAs('admin', null);
  var n1 = await customersOf(adm, 1), n2 = await customersOf(adm, 2);
  check('tabs', 'neither company received the stale tab customer', !n1.concat(n2).some(function (n) { return /stale tab/.test(n); }), JSON.stringify(n1.concat(n2)));
  // B reloads as the question says: it now shows company 2
  await reloadApp(B);
  var ab = await active(B);
  check('tabs', 'after Reload tab B shows company 2 and none of company 1', ab.ui === '2' && ab.hdr === CO_NAME[2] && foreign(await dumpAll(B), 2).length === 0, JSON.stringify(ab));
  check('UI switch', 'no page error in either tab', A.__errors.length === 0 && B.__errors.length === 0, A.__errors.concat(B.__errors).join(' | '));
  await ctx.close();
});

/* 6 ─ a manager who does not have company 2 ------------------------------------------------------------------------------ */
test('manager-without-company-2', async function () {
  var u = await makeUser('mgr1@qa.test', 'QA Manager One', 'manager', [1]);
  var s = await launchWith(u.email, u.password), p = s.page;
  var sw = await p.evaluate(function () { return { items: Array.prototype.map.call(document.querySelectorAll('#co-dd .o_switch_company_item'), function (e) { return e.textContent.trim(); }), role: CURRENT_USER.role }; });
  check('users and roles', 'a manager of company 1 only: the switcher lists company 1 only and no "+ Add Company"', sw.role === 'manager' && sw.items.length === 1 && /Mock Solar/.test(sw.items[0]), JSON.stringify(sw));
  await p.evaluate(function () { switchCompany('2'); }); await sleep(700);
  var a = await active(p);
  check('users and roles', 'switchCompany(2) is refused on the screen; UI, store and server stay in 1', a.ui === '1' && a.store === '1' && (await serverActive(p)) === '1', JSON.stringify(a));
  var codes = await p.evaluate(async function () {
    var h = function (c) { return { 'X-Estimator-Company': c }; };
    var sw = await fetch('/api/companies/switch', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': Store.session.csrf }, body: JSON.stringify({ company_id: 2 }) });
    var c2 = await fetch('/api/customers', { credentials: 'same-origin', headers: h('2') });
    var ex = await fetch('/api/export/company', { credentials: 'same-origin', headers: h('1') });
    var us = await fetch('/api/users', { credentials: 'same-origin' });
    var co = await (await fetch('/api/companies', { credentials: 'same-origin' })).json();
    return { sw: sw.status, c2: c2.status, ex: ex.status, users: us.status, list: co.companies.map(function (x) { return x.id; }) };
  });
  check('users and roles', 'the server: switch to 2 = 403, a request naming company 2 = 409, backup of company 1 = 403, user list = 403, company list = [1]', codes.sw === 403 && codes.c2 === 409 && codes.ex === 403 && codes.users === 403 && JSON.stringify(codes.list) === '[1]', JSON.stringify(codes));
  await p.evaluate(function () { go('companies'); }); await sleep(300);
  var pg = await p.evaluate(function () { return PAGE; });
  check('users and roles', 'the Companies page is not opened by a manager', pg !== 'companies', pg);
  var d = await dumpAll(p);
  check('data isolation', 'the manager sees nothing of company 2 anywhere', foreign(d, 1).length === 0, foreign(d, 1).join(', '));
  // the admin gives company 2: after a reload it is there, and it shows company 2's own data only
  var adm = await apiAs('admin', null);
  var pr = await adm.req('PATCH', 'users/' + u.id, { companies: [1, 2] }, { noCompany: true });
  await reloadApp(p);
  var sw2 = await p.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('#co-dd .o_switch_company_item'), function (e) { return e.textContent.trim(); }).length; });
  check('users and roles', 'after the admin ticks company 2 the switcher lists two companies (PATCH ' + pr.status + ')', pr.status === 200 && sw2 === 2, sw2);
  await uiSwitch(p, 2);
  var d2 = await dumpAll(p);
  check('data isolation', 'in company 2 the manager sees company 2 only', foreign(d2, 2).length === 0 && /ZZC2/.test(d2.text + d2.html + d2.memory), foreign(d2, 2).join(', '));
  // the admin takes company 2 away again while the manager is working in it
  await adm.req('PATCH', 'users/' + u.id, { companies: [1] }, { noCompany: true });
  await p.evaluate(function () { go('customers'); }); await sleep(1200);
  var after = await p.evaluate(function () { return { cust: DB.customers.map(function (c) { return c.name; }), page: PAGE }; });
  var dAfter = await dumpAll(p);
  check('users and roles', 'company 2 taken away while the tab is open: the tab shows no company 1 data under company 2 (customers now: ' + JSON.stringify(after.cust) + ')', foreign(dAfter, 2).length === 0, foreign(dAfter, 2).join(', '));
  await reloadApp(p);
  var ab = await active(p);
  var d3 = await dumpAll(p);
  check('users and roles', 'after a reload the manager is back in company 1 and sees company 1 only', ab.ui === '1' && foreign(d3, 1).length === 0, JSON.stringify(ab) + foreign(d3, 1).join(','));
  check('UI switch', 'no page error', p.__errors.length === 0, p.__errors.join(' | '));
  await s.ctx.close();
});


/* save the estimate in the builder of the company that is open and return the number the server gave it */
async function saveEstimateIn(page, cid) {
  await startEstimateIn(page, cid);
  await page.evaluate(function () { saveQuote(); });
  await page.waitForFunction('BLD._origId !== undefined && BLD._origId !== null', { timeout: 15000 });
  await settle(page, 300);
  var q = await page.evaluate(function () { var q = _byId(DB.quotes, BLD._origId); return { qno: q.qno, id: q.id }; });
  await page.evaluate(function () { newQuote(true); autoSaveClear(); });
  return q;
}

/* 7 ─ profile, logo and numbering follow the company ---------------------------------------------------------------------- */
test('profile-logo-numbering', async function () {
  var s = await launchAs('admin'), p = s.page;
  for (var round = 0; round < 2; round++) {
    for (var c of [1, 2]) {
      if ((await active(p)).ui !== String(c)) await uiSwitch(p, c);
      await showPage(p, 'profile');
      var pr = await p.evaluate(function () {
        var vals = Array.prototype.map.call(document.querySelectorAll('#cnt input, #cnt textarea'), function (e) { return e.value; });
        var imgs = Array.prototype.filter.call(document.querySelectorAll('#cnt img'), function (e) { return /^data:image/.test(e.getAttribute('src') || ''); }).length;
        return { vals: vals.join(' | '), logoInPage: imgs, coName: CO.name, coTag: CO.tagline, logoData: (CO.logoData || '').length, hdr: document.getElementById('hd-company-name').textContent.trim() };
      });
      var other = c === 1 ? 'ZZC2' : 'ZZC1';
      check('settings/profile', 'company ' + c + ' (round ' + (round + 1) + '): the profile shows its own tagline "ZZC' + c + ' Tagline" and nothing of ' + other, pr.vals.indexOf('ZZC' + c + ' Tagline') >= 0 && pr.vals.indexOf(other) < 0 && String(pr.coTag).indexOf(other) < 0, JSON.stringify(pr).slice(0, 300));
      check('files', 'company ' + c + ': the logo is ' + (c === 1 ? 'present' : 'absent') + ' (CO.logoData ' + pr.logoData + ' chars, ' + pr.logoInPage + ' logo images on the page)', c === 1 ? pr.logoData > 0 : (pr.logoData === 0 && pr.logoInPage === 0), JSON.stringify(pr).slice(0, 200));
    }
  }
  // numbering: each company's next quote carries ITS prefix and continues ITS own series
  var n1 = await (async function () { await uiSwitch(p, 1); return saveEstimateIn(p, 1); })();
  var n2 = await (async function () { await uiSwitch(p, 2); return saveEstimateIn(p, 2); })();
  var n1b = await (async function () { await uiSwitch(p, 1); return saveEstimateIn(p, 1); })();
  check('numbering', 'company 1 (prefix AAA, the 2 older quotes were made under Q): the next quotes are AAA-0001 then AAA-0002, one counter per prefix: got ' + n1.qno + ' then ' + n1b.qno, n1.qno === 'AAA-0001' && n1b.qno === 'AAA-0002', n1.qno + ' ' + n1b.qno);
  check('numbering', 'company 2 (prefix BBB) starts its own series at BBB-0001 although company 1 is at AAA-0002: got ' + n2.qno, n2.qno === 'BBB-0001', n2.qno);
  check('UI switch', 'no page error', p.__errors.length === 0, p.__errors.join(' | '));
  await s.ctx.close();
});

/* 8 ─ a company made through the screen is empty, numbers on its own, and can be archived and restored ----------------------- */
test('new-company-and-archive', async function () {
  var s = await launchAs('admin'), p = s.page;
  var mgr = await launchWith('manager@mock.test', 'mock-manager-pass-1');           // a manager of 1 + 2 who has the app open meanwhile
  // create through the dropdown
  await p.evaluate(function () { var b = document.querySelector('.hd-company-chip'); if (b) b.click(); }); await sleep(150);
  var clicked = await p.evaluate(function () { var b = document.querySelector('#co-dd .co-dd-add'); if (!b) return false; b.click(); return true; });
  check('new company', 'the admin sees "+ Add Company" in the switcher', clicked, 'no button');
  await p.waitForSelector('#cof-name', { visible: true, timeout: 8000 });
  await p.type('#cof-name', 'ZZC3 New Company');
  await p.evaluate(function () { moOk(); }); await sleep(900); await settle(p);
  var lst = await p.evaluate(function () { return COMPANIES.map(function (c) { return c.id + ':' + c.name + (c.archived ? ':archived' : ''); }); });
  check('new company', 'the new company is in the list: ' + JSON.stringify(lst), lst.length === 3 && /ZZC3 New Company/.test(lst[2]), JSON.stringify(lst));
  await uiSwitch(p, 3);
  var ids = await p.evaluate(function () { return CURRENT_COMPANY_ID; });
  // empty on every page
  var problems = await tour(p, 3, 'new company ZZC3', { aspect: 'new company' });
  var counts = await p.evaluate(function () {
    return { customers: DB.customers.length, quotes: DB.quotes.length, invoices: DB.invoices.length, purchases: DB.purchases.length, pricelists: DB.pricelists.length, templates: DB.boms.length,
      brands: DB.brands.length, products: DB.products.length, prices: Object.keys(DB.prices || {}).length, activity: DB.activity.length, units: DB.units.length, dashTotal: SrvSales.dash && SrvSales.dash.quotes && SrvSales.dash.quotes.total };
  });
  var allZero = ['customers', 'quotes', 'invoices', 'purchases', 'pricelists', 'templates', 'brands', 'products', 'prices'].every(function (k) { return counts[k] === 0; }) && (counts.dashTotal === 0);
  check('new company', 'the new company starts EMPTY: ' + JSON.stringify(counts), allZero, JSON.stringify(counts));
  await showPage(p, 'profile');
  var prof = await p.evaluate(function () { return { vals: Array.prototype.map.call(document.querySelectorAll('#cnt input, #cnt textarea'), function (e) { return e.value; }).join(' | '), logo: (CO.logoData || '').length }; });
  check('new company', 'its profile has no tagline, address or logo of another company (only its own name)', !/ZZC[12]/.test(prof.vals) && prof.logo === 0, JSON.stringify(prof).slice(0, 250));
  // masters for it through the API, then the first estimate in the UI
  var adm = await apiAs('admin', 3);
  var brand = (await adm.req('POST', 'brands', { name: 'ZZC3 Brand' })).body, prod = (await adm.req('POST', 'products', { name: 'ZZC3 Product' })).body;
  await adm.req('PUT', 'prices', { cells: [{ brand_id: brand.id, product_id: prod.id, unit_cost: '300' }] });
  await reloadApp(p);
  check('new company', 'after a reload the browser is still in the new company and it still shows only its own data', (await active(p)).ui === '3' && foreign(await dumpAll(p), 3).length === 0, JSON.stringify(await active(p)));
  var first = await saveEstimateIn(p, 3);
  check('numbering', 'the first quote of the new company is Q-0001 (its own prefix and counter; got ' + first.qno + ')', first.qno === 'Q-0001', first.qno);
  // the manager (companies 1 + 2) never sees it
  await reloadApp(mgr.page);
  var mi = await mgr.page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('#co-dd .o_switch_company_item'), function (e) { return e.textContent.trim(); }); });
  check('users and roles', 'the manager of companies 1 + 2 does not see the new company in the switcher: ' + JSON.stringify(mi), mi.length === 2 && !mi.some(function (t) { return /ZZC3/.test(t); }), JSON.stringify(mi));
  // archive it from the Companies page while the admin is inside it
  await showPage(p, 'companies');
  await p.evaluate(function () { removeCompany('3'); }); await sleep(500);
  var dlg = await dialogInfo(p);
  check('archived', 'archiving asks first (' + dlg.title + ')', dlg.open && dlg.kind === 'ask', JSON.stringify(dlg).slice(0, 200));
  await askPress(p, 'ok'); await sleep(1500); await settle(p);
  var st = await p.evaluate(function () { return { cid: CURRENT_COMPANY_ID, items: Array.prototype.map.call(document.querySelectorAll('#co-dd .o_switch_company_item'), function (e) { return e.textContent.trim().replace(/\s+/g, ' '); }), archived: COMPANIES.filter(function (c) { return c.archived; }).map(function (c) { return c.name; }) }; });
  check('archived', 'the archived company disappears from the switcher and the admin who was inside it moves to an active company: ' + JSON.stringify(st), st.cid !== '3' && !st.items.some(function (t) { return /ZZC3/.test(t); }) && st.archived.length === 1, JSON.stringify(st));
  // read-only: opened directly it can be viewed but not written (server), and the screen drops the write permissions
  var ro = await p.evaluate(async function () {
    var r = await Store.switchCompany(3); await Store.me();
    var perms = Store.session.permissions.slice();
    var w = await fetch('/api/customers', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': Store.session.csrf, 'X-Estimator-Company': '3' }, body: JSON.stringify({ name: 'ZZC3 write into archived' }) });
    var rd = await fetch('/api/customers', { credentials: 'same-origin', headers: { 'X-Estimator-Company': '3' } });
    await Store.switchCompany(1);
    return { perms: perms, write: w.status, read: rd.status };
  });
  check('archived', 'an archived company is read-only: reading works (' + ro.read + '), a write is refused (' + ro.write + '), "quote" and "edit_masters" are gone from the permissions', ro.read === 200 && ro.write === 403 && ro.perms.indexOf('quote') < 0 && ro.perms.indexOf('edit_masters') < 0, JSON.stringify(ro));
  // restore
  await uiSwitch(p, 1);
  await showPage(p, 'companies');
  await p.evaluate(function () { restoreCompany('3'); }); await sleep(1500); await settle(p);
  var back = await p.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('#co-dd .o_switch_company_item'), function (e) { return e.textContent.trim(); }).filter(function (t) { return /ZZC3/.test(t); }).length; });
  check('archived', 'a restored company is in the switcher again', back === 1, back);
  await uiSwitch(p, 3);
  var again = await p.evaluate(function () { return { quotes: DB.quotes.map(function (q) { return q.qno; }), writeOk: _userCan('quote') }; });
  check('archived', 'restored: its data (Q-0001) is still there and it can be written again', again.quotes.length === 1 && again.quotes[0] === 'Q-0001' && again.writeOk === true, JSON.stringify(again));
  check('UI switch', 'no page error', p.__errors.length === 0 && mgr.page.__errors.length === 0, p.__errors.concat(mgr.page.__errors).join(' | '));
  await s.ctx.close(); await mgr.ctx.close();
});


/* 9 ─ sign out, sign in as somebody else: nothing is left over --------------------------------------------------------------- */
async function signOutUi(page) {
  await page.evaluate(function () { userLogout(); });
  await page.waitForSelector('#sl-email', { visible: true, timeout: 15000 });
  await sleep(500);
}
test('signout-signin', async function () {
  var ctx = await newContext(), p = await openPage(ctx);
  await signIn(p, ACC.admin[0], ACC.admin[1]);
  await uiSwitch(p, 2);
  await tour(p, 2, 'admin in company 2 before signing out', { aspect: 'storage' });
  await startEstimateIn(p, 2);
  await signOutUi(p);
  var d = await dumpAll(p);
  var onLogin = await p.evaluate(function () { return { app: document.getElementById('app').style.display, user: CURRENT_USER }; });
  check('storage', 'after sign-out the login screen is up, nobody is signed in, the app area is hidden', onLogin.app === 'none' && onLogin.user === null, JSON.stringify(onLogin));
  check('storage', 'after sign-out localStorage and sessionStorage hold no company data (' + d.lsKeys.join(',') + ')', !/ZZC/.test(d.ls + d.ss), (d.ls + d.ss).match(/.{0,60}ZZC.{0,40}/g));
  var mem = await p.evaluate(function () { var o = []; Object.keys(DB).forEach(function (k) { if (/ZZC/.test(JSON.stringify(DB[k]))) o.push('DB.' + k); }); if (/ZZC/.test(JSON.stringify(BLD))) o.push('BLD'); if (/ZZC/.test(JSON.stringify(CO))) o.push('CO'); if (typeof SrvSales !== 'undefined' && /ZZC/.test(JSON.stringify(SrvSales.dash))) o.push('SrvSales.dash'); if (Store.boot) o.push('Store.boot'); return o.join(','); });
  check('storage', 'after sign-out the page memory is wiped (DB, builder, profile, dashboard figures, bootstrap): leftovers = [' + mem + ']', mem === '', mem);
  // sign in as the plain user (company 1 only) on the same page and watch the first seconds
  await p.type('#sl-email', ACC.user[0]); await p.type('#sl-pass', ACC.user[1]); await p.keyboard.press('Enter');
  var seen = {}, t0 = Date.now();
  while (Date.now() - t0 < 4000) {
    var snap = await p.evaluate(function () { var m = ''; try { m = JSON.stringify({ DB: DB, CO: CO, d: SrvSales.dash }); } catch (e) { m = ''; } return { text: document.body.innerText, memory: m, html: (document.getElementById('cnt') || {}).innerHTML || '' }; });
    ['ZZC2'].forEach(function (t) { ['text', 'memory', 'html'].forEach(function (k) { if (snap[k].indexOf(t) >= 0) seen[t + ' in ' + k] = true; }); });
    await sleep(40);
  }
  await settle(p);
  check('storage', 'while the next person (a plain user of company 1) signs in nothing of the previous session (company 2) appears on screen or in memory: ' + Object.keys(seen).join(', '), Object.keys(seen).length === 0, Object.keys(seen).join(', '));
  var u = await dumpAll(p), au = await active(p);
  check('storage', 'the user is in company 1 and sees company 1 only', au.ui === '1' && foreign(u, 1).length === 0, JSON.stringify(au) + foreign(u, 1).join(','));
  await signOutUi(p);
  // a manager of 1 + 2 signs in after an admin who last worked in company 2: starts from the manager's own choice (first company), not the admin's
  await p.type('#sl-email', ACC.manager[0]); await p.type('#sl-pass', ACC.manager[1]); await p.keyboard.press('Enter');
  await p.waitForFunction('typeof CURRENT_USER !== "undefined" && CURRENT_USER && SrvSales.ready === true', { timeout: 30000 }); await settle(p);
  var am = await active(p);
  check('storage', 'a second person (manager of 1 + 2) does not start in the company the previous person (admin) used last (started in ' + am.ui + ')', am.ui === '1', JSON.stringify(am));
  // the same person gets their own last company back
  await uiSwitch(p, 2);
  await signOutUi(p);
  await p.type('#sl-email', ACC.manager[0]); await p.type('#sl-pass', ACC.manager[1]); await p.keyboard.press('Enter');
  await p.waitForFunction('typeof CURRENT_USER !== "undefined" && CURRENT_USER && SrvSales.ready === true', { timeout: 30000 }); await settle(p);
  var am2 = await active(p);
  check('storage', 'the same person signing in again returns to the company they used last (' + am2.ui + ')', am2.ui === '2', JSON.stringify(am2));
  var d9 = await dumpAll(p);
  check('storage', 'the recently-viewed list holds page names only', !/ZZC/.test(d9.ls) && foreign(d9, 2).length === 0, foreign(d9, 2).join(','));
  check('UI switch', 'no page error', p.__errors.length === 0, p.__errors.join(' | '));
  await ctx.close();
});


/* 10 ─ the places people forget: print, share, CSV, search, palette, tips, the public Demo page -------------------------------- */
test('forgotten-places', async function () {
  var s = await launchAs('admin'), p = s.page;
  await p.evaluate(function () {
    window.__written = []; window.__urls = []; window.__dl = []; window.__blobs = [];
    window.open = function (u) { window.__urls.push(String(u)); return { closed: false, focus: function () {}, print: function () {}, document: { open: function () {}, write: function (h) { window.__written.push(String(h)); }, close: function () {} } }; };
    var oc = URL.createObjectURL; URL.createObjectURL = function (b) { window.__blobs.push(b); return oc.call(URL, b); };
    window.downloadFile = function (n, t) { window.__dl.push({ n: n, t: String(t) }); };
  });
  var tips = {};
  for (var round = 0; round < 2; round++) {
    for (var c of [1, 2]) {
      if ((await active(p)).ui !== String(c)) await uiSwitch(p, c);
      var other = 'ZZC' + (c === 1 ? 2 : 1), own = 'ZZC' + c, tag = ' (company ' + c + ', round ' + (round + 1) + ')';
      var qid = await p.evaluate(function () { return DB.quotes[0].id; });
      await p.evaluate(function () { window.__written.length = 0; window.__dl.length = 0; window.__blobs.length = 0; });
      // print: letterhead of the ACTIVE company
      await p.evaluate(function (id) { return new Promise(function (r) { SrvSales.openFresh(id, function (fq) { printQuote(null, false, quoteView(fq, { useStored: true })); r(); }); }); }, qid);
      var html = (await p.evaluate(function () { return window.__written.join('\n'); }));
      check('settings/profile', 'print' + tag + ': the letterhead carries this company\'s tagline and address' + (c === 1 ? ' and its logo' : ' and no logo'),
        html.indexOf(own + ' Tagline') >= 0 && html.indexOf(own + ' Street 1') >= 0 && (c === 1 ? /<img[^>]+data:image/.test(html) : !/<img[^>]+data:image/.test(html)), html.length + ' chars; has tagline ' + (html.indexOf(own + ' Tagline') >= 0));
      check('data isolation', 'print' + tag + ': nothing of the other company on the printout', html.indexOf(other) < 0, html.match(new RegExp('.{0,40}' + other + '.{0,30}')));
      // share text
      await p.evaluate(function (id) { shareQuote(id); }, qid); await sleep(250);
      var share = await p.evaluate(function () { var e = document.getElementById('share-msg'); return e ? e.value : ''; });
      await p.evaluate(function () { shareViaWhatsApp(); });
      var url = await p.evaluate(function () { return decodeURIComponent(window.__urls[window.__urls.length - 1] || ''); });
      check('settings/profile', 'share text' + tag + ' names this company and phone, none of the other', share.length > 20 && share.indexOf(other) < 0 && url.indexOf(other) < 0 && /wa\.me/.test(url) && share.indexOf('+91 9' + c + '00000000') >= 0, share.slice(0, 160));
      await p.evaluate(function () { closeMo(); });
      // CSV downloads
      await p.evaluate(function () { exportQuotesCSV(); });
      await showPage(p, 'customers'); await p.evaluate(function () { exportCustomersCSV(); }); await sleep(900);
      await showPage(p, 'price'); await p.evaluate(function () { exportPriceCSV(); }); await sleep(500);
      await showPage(p, 'invoices'); await p.evaluate(function () { exportInvoicesCSV(); }); await sleep(300);
      await showPage(p, 'purchase'); await p.evaluate(function () { exportPurchaseCSV(); }); await sleep(300);
      var files = await p.evaluate(async function () {
        var out = window.__dl.map(function (d) { return { n: d.n, t: d.t }; });
        for (var b of window.__blobs) { try { out.push({ n: 'blob', t: await b.text() }); } catch (e) { /* ignore */ } }
        return out;
      });
      var bad = files.filter(function (f) { return f.t.indexOf(other) >= 0; }).map(function (f) { return f.n; });
      check('export/backup', 'CSV exports' + tag + ': ' + files.length + ' files (' + files.map(function (f) { return f.n; }).join(', ') + '), none holds a row of the other company', files.length >= 3 && bad.length === 0, 'foreign rows in ' + bad.join(','));
      check('export/backup', 'CSV exports' + tag + ': the quotes / customers files hold this company\'s own rows', files.some(function (f) { return f.t.indexOf(own + ' Customer') >= 0; }), files.map(function (f) { return f.n + ':' + f.t.length; }).join(','));
      await showPage(p, 'dash');
      // global search and the command palette
      var gs = await p.evaluate(function () { try { return JSON.stringify(gSearch('ZZC', 'all')); } catch (e) { return 'ERR ' + e.message; } });
      check('data isolation', 'global search for "ZZC"' + tag + ' finds this company only', gs.indexOf(own) >= 0 && gs.indexOf(other) < 0 && gs.indexOf('ERR') !== 0, gs.slice(0, 200));
      await p.evaluate(function () { openCmdPal(); var i = document.getElementById('cmd-input'); i.value = 'ZZC'; renderCmdResults('ZZC'); }); await sleep(300);
      var cmd = await p.evaluate(function () { return document.body.innerText; });
      check('data isolation', 'command palette for "ZZC"' + tag + ' shows this company only', cmd.indexOf(own) >= 0 && cmd.indexOf(other) < 0, cmd.match(new RegExp('.{0,30}' + other + '.{0,30}')));
      await p.evaluate(function () { closeCmdPal(); });
      // recently viewed
      await p.evaluate(function () { toggleRecentPanel(); }); await sleep(150);
      var rec = await p.evaluate(function () { var d = document.getElementById('recent-dd'); return d ? d.innerText : ''; });
      check('storage', 'Recently viewed' + tag + ' lists pages only, no company data', !/ZZC/.test(rec), rec.slice(0, 120));
      await p.evaluate(function () { toggleRecentPanel(); });
      // (i) tips and the header
      var info = await p.evaluate(function () { return { n: document.querySelectorAll('.info-i').length, hdr: document.getElementById('hd-company-name').textContent.trim() }; });
      tips[c] = tips[c] || info.n;
      var tip = '';
      if (info.n) { var pt = await p.evaluate(function () { var all = document.querySelectorAll('#cnt .info-i'); for (var i = 0; i < all.length; i++) { var r = all[i].getBoundingClientRect(); if (r.width > 2 && r.height > 2 && r.top > 0) return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; } return null; }); if (pt) await p.mouse.move(pt.x, pt.y); await sleep(450); tip = await p.evaluate(function () { var t = document.querySelector('.info-pop'); return t ? t.innerText : ''; }); await p.mouse.move(5, 5); }
      check('UI switch', '(i) icons' + tag + ': ' + info.n + ' on the dashboard, the same count each time, the tip opens, header says "' + info.hdr + '"', info.n > 5 && info.n === tips[c] && tip.length > 10 && !/ZZC/.test(tip) && info.hdr === CO_NAME[c], JSON.stringify(info) + ' tip=' + tip.slice(0, 60));
    }
  }
  check('UI switch', 'no page error', p.__errors.length === 0, p.__errors.join(' | '));
  await s.ctx.close();
  // the public Demo & instructions page: no session needed, no company data, no API call
  var ctx2 = await newContext(), pg = await ctx2.newPage(), api = [];
  pg.on('request', function (r) { if (/\/api\//.test(r.url())) api.push(r.url()); });
  await pg.goto(BASE + '/manual.html', { waitUntil: 'networkidle0', timeout: 30000 });
  var mt = await pg.evaluate(function () { return document.body.innerText; });
  check('data isolation', 'the public Demo & instructions page shows no company data and calls no API (' + mt.length + ' chars, ' + api.length + ' API calls)', mt.length > 500 && !/ZZC|Mock Solar|Mock Power/.test(mt) && api.length === 0, api.join(',') + mt.match(/.{0,30}ZZC.{0,30}/));
  await ctx2.close();
});

/* ---------------------------------------------------------------- run */
(async function () {
  var started = Date.now();
  await ensureMock();
  browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', protocolTimeout: 180000, args: ['--no-sandbox'] });
  var failedToRun = 0;
  try {
    for (var t of TESTS) {
      if (ONLY && ONLY.indexOf(t.name) < 0) continue;
      console.log('\n== ' + t.name);
      try { await fetch(BASE + '/api/_mock/reset', { method: 'POST' }); await seedAll(); }      // every test starts from the same two companies and a clear sign-in throttle
      catch (e) { failedToRun++; check('harness', t.name + ' could be set up', false, e && e.message); continue; }
      try { await t.fn(); } catch (e) { failedToRun++; check('harness', t.name + ' ran to the end', false, e && e.stack ? e.stack.split('\n').slice(0, 3).join(' / ') : e); }
    }
  } finally {
    try { await browser.close(); } catch (e) { /* ignore */ }
    if (mockProc && !opt.keep) { try { mockProc.kill(); } catch (e) { /* ignore */ } }
  }
  var fails = results.filter(function (r) { return !r.ok; });
  console.log('\n' + results.length + ' checks, ' + fails.length + ' failed, ' + ((Date.now() - started) / 1000).toFixed(0) + ' s');
  fails.forEach(function (f) { console.log('  FAIL [' + f.aspect + '] ' + f.name + '  <- ' + f.detail.slice(0, 300)); });
  if (opt.json) fs.writeFileSync(String(opt.json), JSON.stringify({ results: results, bugs: BUGS }, null, 1));
  process.exit(fails.length ? 1 : 0);
})().catch(function (e) { console.error(e); if (mockProc) try { mockProc.kill(); } catch (x) { /* ignore */ } process.exit(2); });
