#!/usr/bin/env node
/* Runs the shared parity probe (C:\My solar\mysolar-ui\dist\parity-probe.js) on the Box Estimator screens, in a headless Chrome of its own, at 1280 and 390 px.
 *   node tools/mock-api.js 8880            (another shell; fictional data only)
 *   node tools/css-probe.js --port 8880 [--as admin|manager|user] [--pages dash,quotes,...] [--widths 1280,390] [--detail]
 * Prints one line per screen and width: verdict, packageLoaded, the size of each off* list; --detail adds the first samples of every list.
 * It runs the SAME probe code as the coordinator (it is read from the package, never copied), so a PASS here is a PASS there.
 * Also reports horizontal page scroll at 360 px and console errors. DEV TOOL, never shipped. */
'use strict';
var fs = require('fs');
var puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); }
var CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
var PROBE = fs.readFileSync('C:/My solar/mysolar-ui/dist/parity-probe.js', 'utf8');
var args = process.argv.slice(2), opt = {};
for (var i = 0; i < args.length; i++) if (args[i].slice(0, 2) === '--') opt[args[i].slice(2)] = (args[i + 1] && args[i + 1].slice(0, 2) !== '--') ? args[++i] : true;
var PORT = opt.port || 8880, AS = opt.as || 'admin';
var PAGES = (opt.pages || 'login,dash,quotes,customers,invoices,purchase,price,masters,pricelist,profile,companies,users,settings').split(',');
var WIDTHS = String(opt.widths || '1280,390').split(',').map(Number);
var ACC = { admin: ['admin@mock.test', 'mock-admin-pass-1'], manager: ['manager@mock.test', 'mock-manager-pass-1'], user: ['user@mock.test', 'mock-user-pass-1'] }[AS];
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

(async function () {
  var browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  var page = await browser.newPage();
  var consoleErrors = [];
  page.on('console', function (m) { if (m.type() === 'error' && !/404|drafts\/new|settings\/logo|401/.test(m.text())) consoleErrors.push(m.text().slice(0, 120)); });
  await page.setCacheEnabled(false);
  async function run(label, w) {
    await page.setViewport({ width: w, height: 900 });
    await sleep(500);
    var raw = await page.evaluate('(async()=>{return await eval(' + JSON.stringify(PROBE) + ')})()');
    var r = JSON.parse(raw);
    var off = ['offColors', 'offRadii', 'offShadows', 'offFonts', 'offSizes'].map(function (k) { return k.slice(3, 4).toLowerCase() + ':' + (r[k] ? r[k].length : '?'); }).join(' ');
    var legacy = r.legacy ? Object.keys(r.legacy).filter(function (k) { return r.legacy[k]; }).length : 0;
    console.log((label + ' @' + w).padEnd(24) + (r.verdict || '?').padEnd(6) + ' pkg=' + r.packageLoaded + ' ' + off + ' legacy=' + legacy);
    if (opt.detail && r.verdict !== 'PASS') ['offColors', 'offRadii', 'offShadows', 'offFonts', 'offSizes'].forEach(function (k) { (r[k] || []).slice(0, 4).forEach(function (x) { console.log('      ' + k + ' ' + JSON.stringify(x).slice(0, 170)); }); });
    if (opt.detail && r.legacy) console.log('      legacy ' + JSON.stringify(r.legacy).slice(0, 200));
    var hs = await page.evaluate('document.documentElement.scrollWidth > innerWidth + 1');
    if (hs && w <= 400) console.log('      HORIZONTAL SCROLL at ' + w);
  }
  await page.goto('http://127.0.0.1:' + PORT + '/?api=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#sl-email', { timeout: 30000 });
  if (PAGES.indexOf('login') >= 0) for (var w of WIDTHS) await run('login', w);
  await page.type('#sl-email', ACC[0]); await page.type('#sl-pass', ACC[1]); await page.keyboard.press('Enter');
  await page.waitForSelector('#sl-email', { hidden: true, timeout: 30000 }); await sleep(2500);
  for (var p of PAGES) {
    if (p === 'login') continue;
    try { await page.evaluate(function (pg) { go(pg); }, p); } catch (e) { console.log(p + ' not reachable'); continue; }
    await sleep(900);
    for (var w2 of WIDTHS) await run(p, w2);
  }
  console.log('console errors: ' + consoleErrors.length + (consoleErrors.length ? ' ' + JSON.stringify(consoleErrors.slice(0, 3)) : ''));
  await browser.close();
})().catch(function (e) { console.error(e); process.exit(1); });
