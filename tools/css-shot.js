#!/usr/bin/env node
/* One screenshot (0.5 scale, JPEG) of a Box Estimator screen from the mock, for eyeballing a CSS step. DEV TOOL.
 *   node tools/css-shot.js --port 8880 --page dash --width 1280 --out C:\path\shot.jpg [--as admin] [--dialog "openChangePassword()"] */
'use strict';
var puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); }
var args = process.argv.slice(2), o = {};
for (var i = 0; i < args.length; i++) if (args[i].slice(0, 2) === '--') o[args[i].slice(2)] = args[++i];
var ACC = { admin: ['admin@mock.test', 'mock-admin-pass-1'], manager: ['manager@mock.test', 'mock-manager-pass-1'], user: ['user@mock.test', 'mock-user-pass-1'] }[o.as || 'admin'];
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
(async function () {
  var b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  var p = await b.newPage(); await p.setCacheEnabled(false);
  await p.setViewport({ width: +(o.width || 1280), height: +(o.height || 800), deviceScaleFactor: 0.5 });
  await p.goto('http://127.0.0.1:' + (o.port || 8880) + '/?api=1', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#sl-email');
  if (o.page !== 'login') {
    await p.type('#sl-email', ACC[0]); await p.type('#sl-pass', ACC[1]); await p.keyboard.press('Enter');
    await p.waitForSelector('#sl-email', { hidden: true }); await sleep(2500);
    if (o.page && o.page !== 'dash') { await p.evaluate(function (pg) { go(pg); }, o.page); await sleep(1200); }
    if (o.dialog) { await p.evaluate(o.dialog); await sleep(900); }
  }
  await p.screenshot({ path: o.out, type: 'jpeg', quality: 70 });
  await b.close();
})().catch(function (e) { console.error(e); process.exit(1); });
