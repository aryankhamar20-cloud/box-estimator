#!/usr/bin/env node
/* Which labels / headings / tiles still have NO (i) info icon?   DEV TOOL (headless Chrome through puppeteer-core, fictional mock data only).
 *   node tools/mock-api.js 8851                                   (in another shell, your own port)
 *   node tools/info-coverage.js --port 8851 [--as admin|manager|user] [--pages dash,quotes,...] [--steps file.js] [--all]
 * For every page it lists the label-like elements (the same selector as js/info.js) that have no icon, with their text, plus the number that have one.
 * --steps file.js : a module exporting async function(page, visit) that opens dialogs/tabs the plain page walk cannot reach; call visit('name') after each state to scan it.
 * --all : also print the elements that already have an icon.  Exit code is always 0: this is a worklist, not a test. */
'use strict';
var path = require('path');
var puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); }
var CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
var args = process.argv.slice(2), opt = {};
for (var i = 0; i < args.length; i++) { if (args[i].slice(0, 2) === '--') { opt[args[i].slice(2)] = (args[i + 1] && args[i + 1].slice(0, 2) !== '--') ? args[++i] : true; } }
var PORT = opt.port || 8816, AS = opt.as || 'admin';
var PAGES = (opt.pages || 'dash,quotes,customers,invoices,purchase,price,masters,pricelist,profile,companies,users,settings').split(',');
var ACC = { admin: ['admin@mock.test', 'mock-admin-pass-1'], manager: ['manager@mock.test', 'mock-manager-pass-1'], user: ['user@mock.test', 'mock-user-pass-1'] }[AS];
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

var SCAN = function () {
  var SEL = window.Info ? window.Info.labels() : 'label, th';
  var seen = [], withTip = 0, without = [];
  document.querySelectorAll(SEL).forEach(function (el) {
    if (el.closest('.o_info_pop') || el.closest('[hidden]')) return;
    var r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
    var c = el.cloneNode(true); c.querySelectorAll('.o_info_btn, .sr-only, input, select, textarea, svg, kbd').forEach(function (x) { x.remove(); });
    var t = (c.textContent || '').replace(/\s+/g, ' ').trim();
    if (!t || t.length > 80) return;
    if (el.querySelector(':scope > .o_info_btn')) withTip++; else without.push(t);
  });
  return { withTip: withTip, without: without };
};

(async function () {
  var browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  var page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  await page.goto('http://127.0.0.1:' + PORT + '/?api=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#sl-email, main', { timeout: 60000 });
  if (await page.$('#sl-email')) { await page.type('#sl-email', ACC[0]); await page.type('#sl-pass', ACC[1]); await page.keyboard.press('Enter'); await sleep(2500); }
  var total = { withTip: 0, without: 0 }, byText = Object.create(null);
  async function visit(name) {
    await sleep(700);
    var r = await page.evaluate(SCAN);
    total.withTip += r.withTip; total.without += r.without.length;
    r.without.forEach(function (t) { (byText[t] = byText[t] || []).push(name); });
    console.log(('[' + AS + '] ' + name).padEnd(34) + ' with icon: ' + String(r.withTip).padStart(3) + '   without: ' + String(r.without.length).padStart(3));
    if (opt.all !== undefined || true) { /* the full list is printed once at the end */ }
  }
  for (var p of PAGES) {
    try { await page.evaluate(function (pg) { go(pg); }, p); } catch (e) { console.log('page ' + p + ' not reachable: ' + e.message); continue; }
    await visit(p);
  }
  if (opt.steps) { await require(path.resolve(opt.steps))(page, visit); }
  console.log('\nTOTAL with icon ' + total.withTip + ', without ' + total.without + ' (' + Object.keys(byText).length + ' distinct texts)');
  console.log('\nTexts without an icon (text  <-  pages):');
  Object.keys(byText).sort().forEach(function (t) { console.log('  ' + JSON.stringify(t) + '  <-  ' + byText[t].slice(0, 4).join(', ')); });
  await browser.close();
})().catch(function (e) { console.error(e); process.exit(1); });
