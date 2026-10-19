#!/usr/bin/env node
/* QA probe for the purchase-list / mark-paid / configure-BOM fixes. DEV TOOL: fictional mock data only, never a live server.
 *   node tools/mock-api.js 8880      (another shell)
 *   MOCK_BASE=http://127.0.0.1:8880 node tools/qa-fix-probe.js [--port 8880]
 * Prints one line per check: PASS / FAIL with what it saw. Exit 1 on any FAIL. */
'use strict';
var puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); }
var PORT = (process.argv.indexOf('--port') > 0 && process.argv[process.argv.indexOf('--port') + 1]) || 8880;
process.env.MOCK_BASE = process.env.MOCK_BASE || 'http://127.0.0.1:' + PORT;
var U = require('./gifs/scenarios/_util-b2');
var sleep = U.sleep, fails = 0;
function res(ok, what, extra) { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (extra ? '  ' + extra : '')); }

(async function () {
  await U.resetMock();
  var api = await new U.Api('admin').login();
  var draft = await U.makeQuote(api, { project: 'Draft one' });
  var won = await U.makeQuote(api, { project: 'Won one' });
  var w = await U.setStatus(api, won, 'sent'); won = w.quote || w; w = await U.setStatus(api, won, 'won'); won = w.quote || w;
  var inv = await U.makeInvoice(api, won);
  var browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  var page = await browser.newPage(); await page.setViewport({ width: 1280, height: 900 });
  var errors = []; page.on('pageerror', function (e) { errors.push(String(e.message)); });
  await page.goto('http://127.0.0.1:' + PORT + '/?api=1'); await page.waitForSelector('#sl-email');
  await page.type('#sl-email', 'admin@mock.test'); await page.type('#sl-pass', 'mock-admin-pass-1'); await page.keyboard.press('Enter');
  await page.waitForSelector('#sl-email', { hidden: true }); await sleep(2500);
  var ev = function (f) { return page.evaluate(f); };
  var toasts = function () { return ev(function () { return [].map.call(document.querySelectorAll('#toast-container .toast, #toast-container > *'), function (t) { return t.innerText; }).join(' | '); }); };

  /* 2: the Purchase list button on a Draft quote (the real button of the row) */
  await ev(function () { go('quotes'); }); await sleep(1000);
  var clicked = await ev(function () {
    var d = DB.quotes.filter(function (q) { return q.status === 'draft'; })[0];
    var row = document.querySelector('tr[data-qid="' + d.id + '"]'); var b = row && row.querySelector('button[aria-label="Purchase list"], button[title="Purchase list"]');
    if (b) { b.click(); return 'row button'; } return 'NO BUTTON in row ' + (row ? row.innerHTML.length : 'none');
  }); await sleep(700);
  var dlg = await ev(function () { var m = document.querySelector('[role=alertdialog]'); return m ? m.innerText.replace(/\n+/g, ' | ').slice(0, 220) : ''; });
  var tst = await toasts();
  res(/draft/i.test(dlg + tst), 'Draft quote: Purchase list answers with a dialog or message', JSON.stringify({ clicked: clicked, dialog: dlg.slice(0, 140), toast: tst.slice(0, 120) }));
  if (dlg) { await ev(function () { var b = document.querySelector('[role=alertdialog] .btn-secondary'); if (b) b.click(); }); await sleep(300); }

  /* 1: PO list carries items and total for a won quote */
  await ev(function () { return Promise.resolve(SrvSales.createPO(DB.quotes.filter(function (q) { return q.status === 'won' || q.status === 'invoiced'; })[0])); }); await sleep(1500);
  await ev(function () { return SrvSales.loadPurchases().then(function () { go('purchase'); }); }); await sleep(1200);
  var po = await ev(function () { var p = DB.purchases[0]; return { n: DB.purchases.length, items: p ? p.items.length : -1, txt: document.querySelector('#cnt, main').innerText.replace(/\n+/g, ' ').slice(0, 300) }; });
  res(po.n >= 1 && po.items > 0 && /\b\d+ items/.test(po.txt) && !/\b0 items/.test(po.txt), 'Purchase list screen shows the items of the quote after a reload', JSON.stringify(po).slice(0, 260));

  /* 4: Mark paid asks first and names invoice + amount */
  await ev(function () { go('invoices'); }); await sleep(1200);
  var r4 = await ev(function () {
    var i = DB.invoices.filter(function (x) { return !x.void; })[0]; window.__inv = i.id; var before = (i.payments || []).length;
    markInvoicePaid(i.id);
    var m = document.querySelector('[role=alertdialog]'); var shown = m ? m.innerText.replace(/\n+/g, ' | ').slice(0, 260) : '';
    return { before: before, shown: shown, no: i.no };
  });
  res(/mark|paid/i.test(r4.shown) && r4.shown.indexOf(r4.no) >= 0 && /₹\s*[\d,]+/.test(r4.shown), 'Mark paid opens a confirm dialog with the invoice and the amount', r4.shown.slice(0, 160));
  var after = await ev(function () { var i = DB.invoices.filter(function (x) { return String(x.id) === String(window.__inv); })[0]; return (i.payments || []).length; });
  res(after === r4.before, 'no payment was recorded before the confirm', 'payments ' + r4.before + ' -> ' + after);

  res(!errors.length, 'no uncaught page errors', errors.join(' | ').slice(0, 160));
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
