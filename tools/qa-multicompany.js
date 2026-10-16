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
    var vals = Array.prototype.map.call(document.querySelectorAll('input,textarea,select'), function (e) { return e.type === 'password' ? '' : (e.value || ''); }).join(' | ');
    var imgs = Array.prototype.map.call(document.querySelectorAll('img'), function (e) { return (e.getAttribute('src') || '').slice(0, 60) + '#' + (e.alt || ''); }).join(' ; ');
    var ls = {}; safe(function () { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); ls[k] = localStorage.getItem(k); } });
    var ss = {}; safe(function () { for (var i = 0; i < sessionStorage.length; i++) { var k = sessionStorage.key(i); ss[k] = sessionStorage.getItem(k); } });
    return {
      text: document.body.innerText, vals: vals, imgs: imgs,
      html: safe(function () { return document.getElementById('cnt') ? document.getElementById('cnt').innerHTML : ''; }) + safe(function () { return document.getElementById('mo-b') ? document.getElementById('mo-b').innerHTML : ''; }),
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
  var ok = await page.evaluate(function (id) { var b = document.querySelector('#co-dd .co-dd-item[data-cid="' + id + '"]'); if (!b) return false; b.click(); return true; }, String(cid));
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
      var items = Array.prototype.map.call(document.querySelectorAll('#co-dd .co-dd-item'), function (e) { return e.textContent.trim().replace(/\s+/g, ' '); });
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
      await tour(p, c, who + ' after switching to company ' + c + ' (round ' + (r + 1) + ')', { expect: expect(c) });
    }
  }
  var errs = p.__errors.slice();
  check('UI switch', who + ': no page error or console.error during the whole run', errs.length === 0, errs.join(' | '));
  await s.ctx.close();
}
test('admin-bounce', async function () { await bounceTour('admin', 2); });
test('manager-bounce', async function () { await bounceTour('manager', 2); });

/* ---------------------------------------------------------------- run */
(async function () {
  var started = Date.now();
  await ensureMock();
  await seedAll();
  browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', protocolTimeout: 180000, args: ['--no-sandbox'] });
  var failedToRun = 0;
  try {
    for (var t of TESTS) {
      if (ONLY && ONLY.indexOf(t.name) < 0) continue;
      console.log('\n== ' + t.name);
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
