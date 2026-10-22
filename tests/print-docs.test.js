#!/usr/bin/env node
/* Print documents (quotation, annexure, purchase order): the structure the owner asked for.   node tests/print-docs.test.js
   1. SalesUtils.rupeesInWords (Indian system) with known amounts.
   2. In a real headless Chrome on the MOCK API (fictional data, its own port): the quotation has the letterhead from the company profile, the
      "Quotation for" and "Project / site" boxes, the item table (Sr, Description, Qty, Unit, Rate, Amount), the totals box, the amount in words
      that matches NET PAYABLE, bank + terms blocks, the signature, and - with component detail - the annexure on its own page; empty profile
      fields print NO empty label; no cost / markup words; the purchase order has the same letterhead and a total. Skipped with a NOTE without Chrome. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { spawn } = require('child_process');
const REPO = path.resolve(__dirname, '..');
let PORT = +(process.env.PRINT_DOCS_PORT || 0);   /* 0 = ask the system for a free port (a fixed port may be taken by another tool) */
const freePort = () => new Promise((res, rej) => { const srv = require('net').createServer(); srv.listen(0, '127.0.0.1', () => { const p = srv.address().port; srv.close(() => res(p)); }); srv.on('error', rej); });
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let passes = 0, fails = 0;
const check = (n, ok, extra) => { console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (extra ? '  ' + extra : '')); if (ok) passes++; else fails++; };
setTimeout(() => { console.log('print-docs.test.js: TIMED OUT after 120 s'); process.exit(1); }, 120000).unref();

/* ---------- 1. amount in words ---------- */
{
  const S = require(path.join(REPO, 'js/sales-utils.js'));
  const W = S.rupeesInWords;
  const cases = [[0, 'Rupees Zero Only'], [1, 'Rupees One Only'], [19, 'Rupees Nineteen Only'], [21, 'Rupees Twenty One Only'], [100, 'Rupees One Hundred Only'],
    [1000, 'Rupees One Thousand Only'], [12703, 'Rupees Twelve Thousand Seven Hundred Three Only'], [100000, 'Rupees One Lakh Only'],
    [1234567.89, 'Rupees Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven and Eighty Nine Paise Only'], [10000000, 'Rupees One Crore Only'],
    [25000000.05, 'Rupees Two Crore Fifty Lakh and Five Paise Only'], [0.5, 'Rupees Zero and Fifty Paise Only'], [99999.995, 'Rupees One Lakh Only']];
  cases.forEach(([n, want]) => check('rupeesInWords(' + n + ')', W(n) === want, W(n)));
  check('rupeesInWords: a string, null and NaN never throw', typeof W('12.5') === 'string' && W(null) === 'Rupees Zero Only' && typeof W(NaN) === 'string');
}

/* ---------- 2. the documents, in Chrome ---------- */
let puppeteer = null;
try { puppeteer = require('puppeteer-core'); } catch (e) { try { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); } catch (e2) { puppeteer = null; } }

(async () => {
  if (!puppeteer || !fs.existsSync(CHROME)) { console.log('NOTE  puppeteer-core or Chrome not found: the browser checks are skipped'); return finish(); }
  if (!PORT) PORT = await freePort();
  const mock = spawn('node', [path.join(REPO, 'tools/mock-api.js'), String(PORT)], { cwd: REPO, stdio: 'ignore' });
  let browser = null;
  try {
    let up = false; for (let k = 0; k < 40 && !up; k++) { await sleep(250); up = await new Promise(r => http.get('http://127.0.0.1:' + PORT + '/', res => { res.resume(); r(res.statusCode === 200); }).on('error', () => r(false))); }
    check('the mock API started on port ' + PORT, up);
    if (!up) return;
    process.env.MOCK_BASE = 'http://127.0.0.1:' + PORT;
    const U = require(path.join(REPO, 'tools/gifs/scenarios/_util-b2'));
    await U.resetMock();
    const api = await new U.Api('admin').login();
    let q = await U.makeQuote(api, { project: '25 kW commercial plant, Vadodara', qty: 3, extra: { discount_type: 'percent', discount_value: 5, freight: 1200 } });
    let w = await U.setStatus(api, q, 'sent'); q = w.quote || w; w = await U.setStatus(api, q, 'won'); q = w.quote || w;
    await api.req('POST', 'quotes/' + q.id + '/purchase-order', {});
    browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
    const page = await browser.newPage(); await page.setViewport({ width: 1100, height: 900 });
    await page.goto('http://127.0.0.1:' + PORT + '/?api=1'); await page.waitForSelector('#sl-email');
    await page.type('#sl-email', 'admin@mock.test'); await page.type('#sl-pass', 'mock-admin-pass-1'); await page.keyboard.press('Enter');
    await page.waitForSelector('#sl-email', { hidden: true }); await sleep(2500);
    const capture = () => page.evaluate(() => { window.__docs = []; window._openPrintWindow = function (title, css, body) { window.__docs.push({ title: title, html: SafeUI.printDoc({ title: title, css: DOC_VARS + css, body: body }), body: body }); return true; }; });
    const setCo = (o) => page.evaluate((o) => { Object.keys(CO).forEach(k => { if (['name', 'tagline', 'address', 'city', 'state', 'pin', 'phone', 'email', 'website', 'gstin', 'pan', 'bankName', 'bank', 'ifsc', 'upi', 'noteDefault'].indexOf(k) >= 0) CO[k] = ''; }); Object.assign(CO, o); }, o);
    const printQuote = (detail) => page.evaluate(async (id, detail) => { window.__docs = []; await new Promise(r => SrvSales.openFresh(id, fq => { printQuote(null, detail, quoteView(fq, { useStored: true })); r(); })); return window.__docs[0]; }, q.id, detail);
    const text = (html) => page.evaluate((h) => { const d = new DOMParser().parseFromString(h, 'text/html'); return d.body.innerText || d.body.textContent; }, html);
    await capture();

    /* a complete profile */
    await setCo({ name: 'DEMO Company (demo)', tagline: 'Solar boxes and protection gear', address: 'Plot 14, GIDC Estate, Vatva', city: 'Ahmedabad', state: 'Gujarat', pin: '382445', phone: '+91 98250 00000', email: 'demo@example.com', website: 'www.example.com', gstin: '24ABCDE1234F1Z5', pan: 'ABCDE1234F', bankName: 'State Bank of India (demo)', bank: '00000000000', ifsc: 'SBIN0000000', upi: 'demo@upi', noteDefault: 'Thank you for your business.' });
    const full = await printQuote(true);
    const ft = await text(full.html);
    const has = (s) => ft.indexOf(s) >= 0;
    check('quotation: letterhead has the company name, address, phone, e-mail, GSTIN and PAN from the profile', ['DEMO Company (demo)', 'Plot 14, GIDC Estate', 'Ahmedabad', '+91 98250 00000', 'demo@example.com', '24ABCDE1234F1Z5', 'ABCDE1234F'].every(has));
    check('quotation: title, number, date and the two boxes', has('QUOTATION') && has('Q-0001') && /Date:/.test(ft) && /quotation for/i.test(ft) && /Project \/ site/i.test(ft) && has('25 kW commercial plant'));
    check('quotation: the item table heads (Sr, Description, Qty, Unit, Rate, Amount)', ['Sr', 'Description', 'Qty', 'Unit', 'Rate', 'Amount'].every(h => new RegExp(h, 'i').test(ft)));
    const m = /NET PAYABLE[^\d]*([\d,]+\.\d\d)/.exec(ft);
    const payable = m ? parseFloat(m[1].replace(/,/g, '')) : NaN;
    const words = await page.evaluate((n) => SalesUtils.rupeesInWords(n), payable);
    check('quotation: NET PAYABLE is printed and the amount in words says the same amount', isFinite(payable) && has(words), (m && m[1]) + ' / ' + words);
    check('quotation: bank details (bank, account, IFSC, UPI) and terms', ['State Bank of India (demo)', '00000000000', 'SBIN0000000', 'demo@upi'].every(has) && /Terms & conditions/i.test(ft));
    check('quotation: the signature box names the company', has('Authorised Signatory') && /For DEMO Company/.test(ft));
    check('quotation: with component detail the annexure starts on its own page and lists the components', /class="annex"/.test(full.body) && has('ANNEXURE') && /Price per box/.test(ft) && has('MCB 2P 32A'));
    check('quotation: no cost / markup / margin words', !/\b(cost rate|landing|markup|margin)\b/i.test(ft));
    check('quotation: no undefined / NaN / [object', !/undefined|NaN|\[object/.test(ft));
    check('quotation: summary only has no annexure', !/class="annex"/.test((await printQuote(false)).body));

    /* a nearly empty profile: no empty labels, no crash */
    await setCo({ name: 'Bare Company' });
    const bare = await printQuote(false);
    const bt = await text(bare.html);
    check('empty profile: only the name is printed, no empty "GSTIN:" / "Phone:" / "Bank" / "UPI" label', (!/GSTIN:/.test(bt) && !/Phone:/.test(bt) && !/Bank details/.test(bt) && !/UPI/.test(bt)), bt.slice(0, 160).replace(/\s+/g, ' '));
    check('empty profile: no label without a value in the terms block', !/(Payment|Delivery|Validity)\s*$/m.test(bt));

    /* purchase order */
    await setCo({ name: 'DEMO Company (demo)', address: 'Plot 14, GIDC Estate, Vatva', gstin: '24ABCDE1234F1Z5' });
    const poDoc = await page.evaluate(async () => { await SrvSales.loadPurchases(); window.__docs = []; const po = DB.purchases[0]; _printPODoc(po); return window.__docs[0] && window.__docs[0].html; });
    const pt = await text(poDoc || '');
    check('purchase order: same letterhead, PURCHASE ORDER title and number, the quote it is against, items, TOTAL, signature', ['DEMO Company (demo)', '24ABCDE1234F1Z5', 'PURCHASE ORDER', 'PO/', 'Against quote', 'TOTAL', 'Authorised Signatory'].every(s => pt.indexOf(s) >= 0));
    check('purchase order: no undefined / NaN', !/undefined|NaN|\[object/.test(pt));
  } finally { if (browser) await browser.close().catch(() => {}); mock.kill(); }
  finish();
})().catch(e => { console.error(e); fails++; finish(); });

function finish() {
  console.log(fails ? fails + ' FAILED (' + passes + ' passed)' : 'ALL PASSED (' + passes + ')');
  process.exit(fails ? 1 : 0);
}
