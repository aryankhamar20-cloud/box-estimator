#!/usr/bin/env node
/* CSS-A probe: the coordinator's own parity probe (read from the package, never copied) on MORE states than tools/css-probe.js:
 * seeded quotes / invoices / purchase orders, the wizard steps 1-4, quote view, dialogs. Also numeric checks of the QA findings.
 *   node tools/mock-api.js 8881      (another shell; fictional data only; this tool resets it and seeds it with --seed)
 *   node tools/css-probe-a.js --port 8881 [--as admin|manager|user] [--seed] [--states dash,quotes,...] [--widths 1280,390] [--detail] [--shot dir]
 * States: dash quotes invoices purchase wiz1 wiz1b wiz2 wiz3 wiz4 quoteview invview activity status tmpl
 * Also reports: horizontal page scroll at 360, console errors, and the QA numbers (column widths, slider heights, NET PAYABLE wrap). DEV TOOL, never shipped. */
'use strict';
var fs = require('fs'), path = require('path');
var puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); }
var CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
var PROBE = fs.readFileSync('C:/My solar/mysolar-ui/dist/parity-probe.js', 'utf8');
var args = process.argv.slice(2), opt = {};
for (var i = 0; i < args.length; i++) if (args[i].slice(0, 2) === '--') opt[args[i].slice(2)] = (args[i + 1] && args[i + 1].slice(0, 2) !== '--') ? args[++i] : true;
var PORT = opt.port || 8881, AS = opt.as || 'admin', BASE = 'http://127.0.0.1:' + PORT;
var STATES = (opt.states || 'dash,quotes,invoices,purchase,wiz1,wiz2,wiz3,wiz4,quoteview,invview,activity').split(',');
var WIDTHS = String(opt.widths || '1280,390').split(',').map(Number);
var ACC = { admin: ['admin@mock.test', 'mock-admin-pass-1'], manager: ['manager@mock.test', 'mock-manager-pass-1'], user: ['user@mock.test', 'mock-user-pass-1'] }[AS];
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

/* ---- fictional data through the mock's own API (same client as the tests) ---- */
async function seed() {
  var L = require(path.join(__dirname, '..', 'tests', 'lib-mock.js'));
  await fetch(BASE + '/api/_mock/reset', { method: 'POST' });
  var m = await L.login(BASE, 'manager');
  var body = function (title, extra) { return { quote: Object.assign({ title: title, customer_id: 1, gst_enabled: true, boms: [{ name: 'DCDB', qty: 2, items: [{ product_id: 1, brand_id: 1, qty: 2 }, { product_id: 2, brand_id: 1, qty: 1 }, { product_id: 3, brand_id: 2, qty: 4 }] }] }, extra || {}) }; };
  var ids = {};
  async function mk(title, status, extra) {
    var r = await m.req('POST', 'quotes', body(title, extra)); var q = r.body.quote; if (!q) throw new Error('quote create failed ' + r.text);
    if (status && status !== 'draft') { var s = await m.req('POST', 'quotes/' + q.id + '/status', { expected_updated_at: q.updated_at, status: status }); q = s.body; }
    return q;
  }
  var d = await mk('Roof job draft', 'draft'); ids.draft = d.id;
  var s = await mk('Sent: factory roof', 'sent'); ids.sent = s.id;
  var l = await mk('Lost: godown', 'lost'); ids.lost = l.id;
  var w = await mk('Won: school', 'won'); ids.won = w.id;
  var w2 = await mk('Invoiced: hospital with a long title to test the Title column at narrow widths', 'won'); ids.inv = w2.id;
  var inv = await m.req('POST', 'quotes/' + w2.id + '/invoice', { expected_updated_at: w2.updated_at }); ids.invoice = inv.body && inv.body.id;
  if (ids.invoice) await m.req('POST', 'invoices/' + ids.invoice + '/payments', { amount: 100, mode: 'Cash', paid_on: new Date().toISOString().slice(0, 10) });
  await m.req('POST', 'quotes/' + w.id + '/purchase-order', {});
  return ids;
}

(async function () {
  var ids = opt.seed ? await seed() : {};
  var browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  var page = await browser.newPage();
  var errs = [], cur = '-';
  page.on('console', function (mm) { if (mm.type() === 'error' && !/404|drafts\/new|settings\/logo|401/.test(mm.text())) errs.push(cur + ': ' + mm.text().slice(0, 140)); });
  page.on('pageerror', function (e) { errs.push(cur + ': pageerror ' + String(e.message).slice(0, 140)); });
  await page.setCacheEnabled(false);
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(BASE + '/?api=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#sl-email', { timeout: 30000 });
  await page.type('#sl-email', ACC[0]); await page.type('#sl-pass', ACC[1]); await page.keyboard.press('Enter');
  await page.waitForSelector('#sl-email', { hidden: true, timeout: 30000 }); await sleep(2500);
  var ev = function (code) { return page.evaluate(code); };
  async function firstId(kind) {   /* ids of the seeded rows, read from the quotes list in the DOM */
    await ev("go('quotes')"); await sleep(900);
    return page.evaluate(function (k) {
      var rows = Array.from(document.querySelectorAll('#cnt tr[data-qid]')), re = { draft: /draft/i, won: /won|invoiced/i, inv: /invoiced/i }[k];
      var r = rows.filter(function (tr) { return !re || re.test(tr.textContent); })[0] || rows[0];
      return r ? r.getAttribute('data-qid') : null;
    }, kind);
  }
  var OPEN = {
    dash: function () { return ev("go('dash')"); },
    quotes: function () { return ev("go('quotes')"); },
    invoices: function () { return ev("go('invoices')"); },
    purchase: function () { return ev("go('purchase')"); },
    wiz1: function () { return ev("BLD={};try{newQuote(true)}catch(e){};go('build')"); },
    wiz1b: async function () { var id = await firstId('draft'); await ev("openQuote(" + JSON.stringify(id) + ")"); await sleep(500); await ev("BLD.step=1;go('build')"); },
    wiz2: async function () { var id = await firstId('draft'); await ev("openQuote(" + JSON.stringify(id) + ")"); },
    wiz3: async function () { var id = await firstId('draft'); await ev("openQuote(" + JSON.stringify(id) + ")"); await sleep(500); await ev("stepNext(2)"); },
    wiz4: async function () { var id = await firstId('draft'); await ev("openQuote(" + JSON.stringify(id) + ")"); await sleep(500); await ev("stepNext(2)"); await sleep(400); await ev("stepNext(3)"); },
    quoteview: async function () { var id = await firstId('won'); await ev("openQuoteView(" + JSON.stringify(id) + ")"); },
    invview: async function () { var id = await firstId('inv'); await ev("viewQuoteInvoice(" + JSON.stringify(id) + ")"); },
    activity: function () { return ev("showActivityLog()"); },
    tmpl: function () { return ev("openTmplPicker()"); }
  };
  async function run(label, w) {
    await page.setViewport({ width: w, height: 900, deviceScaleFactor: opt.shot ? 0.5 : 1 }); await sleep(500);
    var r = JSON.parse(await page.evaluate('(async()=>{return await eval(' + JSON.stringify(PROBE) + ')})()'));
    var off = ['offColors', 'offRadii', 'offShadows', 'offFonts', 'offSizes'].map(function (k) { return k.slice(3, 4).toLowerCase() + ':' + (r[k] ? r[k].length : '?'); }).join(' ');
    var legacy = r.legacy ? Object.keys(r.legacy).filter(function (k) { return r.legacy[k]; }).length : 0;
    console.log((label + ' @' + w).padEnd(24) + (r.verdict || '?').padEnd(6) + ' pkg=' + r.packageLoaded + ' ' + off + ' legacy=' + legacy);
    if (opt.detail && r.verdict !== 'PASS') ['offColors', 'offRadii', 'offShadows', 'offFonts', 'offSizes'].forEach(function (k) { (r[k] || []).slice(0, 5).forEach(function (x) { console.log('      ' + k + ' ' + JSON.stringify(x).slice(0, 190)); }); });
    if (w <= 400 && await page.evaluate('document.documentElement.scrollWidth > innerWidth + 1')) console.log('      HORIZONTAL SCROLL at ' + w);
    if (opt.shot) { await page.screenshot({ path: path.join(opt.shot, label + '-' + w + '.jpg'), type: 'jpeg', quality: 60 }); }
  }
  for (var st of STATES) {
    for (var w of WIDTHS) {
      await page.setViewport({ width: 1280, height: 900 });
      cur = st; try { await ev("try{closeMo()}catch(e){};go('dash')"); await sleep(250); await OPEN[st](); } catch (e) { console.log(st + ' not reachable: ' + e.message.slice(0, 100)); break; }
      await sleep(900);
      await run(st, w);
    }
  }
  /* QA numbers: Title column at 992-1199, Recent Quotes Customer column at 768-991, markup slider height on a phone, NET PAYABLE wrap */
  if (opt.qa) {
    await page.setViewport({ width: 1100, height: 900 }); await ev("go('quotes')"); await sleep(700);
    console.log('QA quotes@1100 th widths: ' + JSON.stringify(await ev("Array.from(document.querySelectorAll('#cnt table thead th')).map(function(t){return (t.textContent.trim()||'?').slice(0,10)+':'+Math.round(t.getBoundingClientRect().width)})")));
    await page.setViewport({ width: 900, height: 900 }); await ev("go('dash')"); await sleep(900);
    console.log('QA dash@900 th widths: ' + JSON.stringify(await ev("Array.from(document.querySelectorAll('#cnt table thead th')).map(function(t){return (t.textContent.trim()||'?').slice(0,10)+':'+Math.round(t.getBoundingClientRect().width)})")));
    await page.setViewport({ width: 390, height: 900 }); await OPEN.wiz3(); await sleep(900);
    console.log('QA wiz3@390 range heights: ' + JSON.stringify(await ev("Array.from(document.querySelectorAll('input[type=range]')).map(function(r){return Math.round(r.getBoundingClientRect().height)})")));
    console.log('QA net-pay value: ' + JSON.stringify(await ev("(function(){var e=document.querySelector('.net-pay-v');if(!e)return null;var r=e.getBoundingClientRect();return {w:Math.round(r.width),h:Math.round(r.height),ws:getComputedStyle(e).whiteSpace}})()")));
  }
  console.log('console errors: ' + errs.length + (errs.length ? ' ' + JSON.stringify(errs.slice(0, 4)) : ''));
  if (opt.seed) console.log('seeded ' + JSON.stringify(ids));
  await browser.close();
})().catch(function (e) { console.error(e); process.exit(1); });
