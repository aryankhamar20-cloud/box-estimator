#!/usr/bin/env node
/* QA probe: the print / PDF output of a quote and an invoice, on the MOCK (fictional data). DEV TOOL.
 *   node tools/mock-api.js 8880      (another shell)
 *   node tools/qa-print-probe.js [--port 8880] [--keep <folder>]
 * Opens the real print windows (printQ, printInv), renders each as a PDF in print mode (A4) with headless Chrome, extracts the text with
 * pdftotext and checks: the document numbers, the customer, the amounts (against the API), no cost / markup words on the customer copies,
 * no page overflow, a plausible page count. Exit 1 on any FAIL. */
'use strict';
var fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
var puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); }
var args = process.argv.slice(2), PORT = 8880, KEEP = null;
for (var i = 0; i < args.length; i++) { if (args[i] === '--port') PORT = args[++i]; else if (args[i] === '--keep') KEEP = args[++i]; }
process.env.MOCK_BASE = 'http://127.0.0.1:' + PORT;
var U = require('./gifs/scenarios/_util-b2'), sleep = U.sleep, fails = 0;
var OUT = KEEP || fs.mkdtempSync(path.join(os.tmpdir(), 'est-print-')); fs.mkdirSync(OUT, { recursive: true });
function res(ok, what, extra) { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + what + (extra ? '  ' + extra : '')); }
function inr(n) { return Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function pdfText(file) { return cp.execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' }); }
function pages(file) { var t = pdfText(file); return t.split(String.fromCharCode(12)).length - 1 || 1; }

(async function () {
  await U.resetMock();
  var api = await new U.Api('admin').login();
  var q = await U.makeQuote(api, { project: 'Print check' });
  var w = await U.setStatus(api, q, 'sent'); q = w.quote || w; w = await U.setStatus(api, q, 'won'); q = w.quote || w;
  var inv = await U.makeInvoice(api, q); inv = inv.invoice || inv;
  var fullQ = await api.req('GET', 'quotes/' + q.id); fullQ = fullQ.quote || fullQ;
  var browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  var page = await browser.newPage(); await page.setViewport({ width: 1280, height: 900 });
  await page.goto('http://127.0.0.1:' + PORT + '/?api=1'); await page.waitForSelector('#sl-email');
  await page.type('#sl-email', 'admin@mock.test'); await page.type('#sl-pass', 'mock-admin-pass-1'); await page.keyboard.press('Enter');
  await page.waitForSelector('#sl-email', { hidden: true }); await sleep(2500);
  await page.evaluate(function () { go('quotes'); }); await sleep(900);

  async function popup(action) {
    var got = new Promise(function (resolve) { browser.once('targetcreated', async function (t) { var p = await t.page(); resolve(p); }); });
    await action();
    var p = await Promise.race([got, sleep(6000).then(function () { return null; })]);
    if (!p) return null;
    await sleep(900); return p;
  }
  async function toPdf(p, name) {
    await p.emulateMediaType('print');
    var file = path.join(OUT, name + '.pdf');
    await p.pdf({ path: file, format: 'A4', printBackground: true, preferCSSPageSize: true });
    var overflow = await p.evaluate(function () { return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2; });
    return { file: file, text: pdfText(file), pages: pages(file), overflow: overflow, html: await p.content() };
  }

  /* ---- quote ---- */
  var qp = await popup(async function () {
    await page.evaluate(function (id) { printQ(id); }, q.id); await sleep(1200);
    await page.evaluate(function () { var b = [].slice.call(document.querySelectorAll('button')).filter(function (x) { return /Print \/ Save PDF/.test(x.textContent) && x.offsetParent; })[0]; if (b) b.click(); });
  });
  res(!!qp, 'quote: the print window opens');
  if (qp) {
    var d = await toPdf(qp, 'quote');
    res(d.text.indexOf(fullQ.qno || q.qno) >= 0, 'quote: number ' + (fullQ.qno || q.qno) + ' is printed');
    res(/Sun Fields/.test(d.text), 'quote: the customer is printed');
    var payable = fullQ.payable !== undefined ? fullQ.payable : fullQ.grand_total;
    res(d.text.replace(/,/g, '').indexOf(inr(payable).replace(/,/g, '')) >= 0, 'quote: the payable amount ' + inr(payable) + ' is printed', 'payable from the API');
    res(!/\b(cost rate|landing|markup|margin)\b/i.test(d.text), 'quote: no cost / markup / margin words on the customer copy');
    res(d.pages >= 1 && d.pages <= 3, 'quote: ' + d.pages + ' page(s) (1 to 3 expected)');
    res(!d.overflow, 'quote: nothing wider than the page');
    res(!/undefined|NaN|\[object/.test(d.text), 'quote: no undefined / NaN in the text');
    await qp.close();
  }

  /* ---- invoice ---- */
  await page.evaluate(function () { go('invoices'); }); await sleep(1000);
  var ip = await popup(async function () { await page.evaluate(function (id) { printInv(id); }, inv.id); });
  res(!!ip, 'invoice: the print window opens');
  if (ip) {
    var e = await toPdf(ip, 'invoice');
    res(e.text.indexOf(inv.invoice_no || inv.no) >= 0, 'invoice: number ' + (inv.invoice_no || inv.no) + ' is printed');
    res(/Sun Fields/.test(e.text), 'invoice: the customer is printed');
    var amt = inv.amount !== undefined ? inv.amount : inv.payable;
    res(e.text.replace(/,/g, '').indexOf(inr(amt).replace(/,/g, '')) >= 0, 'invoice: the amount ' + inr(amt) + ' is printed');
    res(!/\b(cost rate|landing|markup|margin)\b/i.test(e.text), 'invoice: no cost / markup words');
    res(e.pages >= 1 && e.pages <= 3, 'invoice: ' + e.pages + ' page(s)');
    res(!e.overflow, 'invoice: nothing wider than the page');
    res(!/undefined|NaN|\[object/.test(e.text), 'invoice: no undefined / NaN in the text');
    await ip.close();
  }
  console.log('PDFs kept in ' + OUT);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
