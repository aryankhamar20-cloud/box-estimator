#!/usr/bin/env node
/* Records the Box Estimator DEMO VIDEO (WebM, 1280x720, no audio, English captions) against the MOCK API (fictional data, nothing real).
 *   node tools/mock-api.js 8890                       (another shell)
 *   node tools/record-demo-video.js [--port 8890] [--out C:\My solar\demo-videos\estimator-demo.webm] [--phone]
 * Needs playwright-core (+ its ffmpeg: `npx playwright-core install ffmpeg`) from PW_DIR (default C:\My solar\demo-videos\_pw) and the installed Chrome.
 * The video is NOT part of the repository. --phone records a short 390x844 clip instead (estimator-demo-phone.webm next to --out).
 * The print preview is shown inside the page (the print window is redirected to an overlay frame) because a video records one page only. */
'use strict';
var fs = require('fs'), path = require('path');
var args = process.argv.slice(2), opt = {};
for (var i = 0; i < args.length; i++) if (args[i].slice(0, 2) === '--') opt[args[i].slice(2)] = (args[i + 1] && args[i + 1].slice(0, 2) !== '--') ? args[++i] : true;
var PORT = opt.port || 8890, PHONE = !!opt.phone;
var OUT = opt.out || 'C:/My solar/demo-videos/' + (PHONE ? 'estimator-demo-phone.webm' : 'estimator-demo.webm');
var PW_DIR = process.env.PW_DIR || 'C:/My solar/demo-videos/_pw';
var pw = require(path.join(PW_DIR, 'node_modules', 'playwright-core'));
process.env.MOCK_BASE = 'http://127.0.0.1:' + PORT;
var U = require('./gifs/scenarios/_util-b2'), sleep = U.sleep;
var W = PHONE ? 390 : 1280, H = PHONE ? 844 : 720;

var OVERLAY = function () {
  var build = function () {
  if (window.__capInit) return; window.__capInit = true;
  var st = document.createElement('style');
  st.textContent = '#__cap{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);max-width:86%;z-index:2147483000;background:rgba(33,37,41,.92);color:#fff;font:600 15px/1.35 Roboto,Segoe UI,Arial,sans-serif;padding:9px 16px;border-radius:8px;text-align:center;pointer-events:none;transition:opacity .25s}' +
    '#__cur{position:fixed;z-index:2147483001;width:18px;height:18px;margin:-3px 0 0 -3px;pointer-events:none;transition:left .06s,top .06s;background:url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'18\' height=\'18\' viewBox=\'0 0 18 18\'><path d=\'M2 1l12 7-5 1.5L12 16l-2.4 1-3-6.4L2 14z\' fill=\'white\' stroke=\'black\' stroke-width=\'1.2\'/></svg>") no-repeat}' +
    '.__rip{position:fixed;z-index:2147483001;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;border:3px solid #714b67;pointer-events:none;animation:__r .5s ease-out forwards}@keyframes __r{from{transform:scale(.3);opacity:1}to{transform:scale(1.6);opacity:0}}';
  document.head.appendChild(st);
  var c = document.createElement('div'); c.id = '__cap'; c.style.opacity = '0'; document.body.appendChild(c);
  var cur = document.createElement('div'); cur.id = '__cur'; cur.style.left = '-50px'; cur.style.top = '-50px'; document.body.appendChild(cur);
  window.__cap = function (t) { var e = document.getElementById('__cap'); if (!t) { e.style.opacity = '0'; return; } e.textContent = t; e.style.opacity = '1'; };
  document.addEventListener('mousemove', function (e) { cur.style.left = e.clientX + 'px'; cur.style.top = e.clientY + 'px'; }, true);
  document.addEventListener('mousedown', function (e) { var r = document.createElement('div'); r.className = '__rip'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.appendChild(r); setTimeout(function () { r.remove(); }, 600); }, true);
  };
  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
};

(async function () {
  /* ---- fictional data for the story (the mock is reset first) ---- */
  await U.resetMock();
  var api = await new U.Api('admin').login();
  var customers = [['Shree Ganesh Electricals (demo)', 'Retailer', 'Rajkot'], ['Gujarat Solar EPC LLP (demo)', 'EPC Contractor', 'Vadodara'], ['Kutch Green Energy (demo)', 'Distributor', 'Bhuj']];
  for (var k = 0; k < customers.length; k++) { try { await api.req('POST', 'customers', { name: customers[k][0], customer_type: customers[k][1], city: customers[k][2], state: 'Gujarat', phone: '+91 98250 0000' + k }); } catch (e) { /* the mock may refuse: the two seeded customers are enough */ } }
  var qWon = await U.makeQuote(api, { project: '25 kW commercial plant, Vadodara', qty: 3 });
  var qInv = await U.makeQuote(api, { project: '3 rooftops, Surat', qty: 2 });
  var qSent = await U.makeQuote(api, { project: '15 kW school rooftop', qty: 2 });
  await U.makeQuote(api, { project: '5 kW rooftop, Rajkot', qty: 1 });
  var s = await U.setStatus(api, qWon, 'sent'); qWon = s.quote || s; s = await U.setStatus(api, qWon, 'won'); qWon = s.quote || s;
  s = await U.setStatus(api, qInv, 'sent'); qInv = s.quote || s; s = await U.setStatus(api, qInv, 'won'); qInv = s.quote || s;
  var inv = await U.makeInvoice(api, qInv); inv = inv.invoice || inv;
  try { await api.req('POST', 'invoices/' + inv.id + '/payments', { paid_on: '2026-10-18', amount: Math.round(inv.amount * 0.4 * 100) / 100, mode: 'UPI', reference: 'UPI-DEMO-1', note: 'Advance' }); } catch (e) { /* optional */ }
  s = await U.setStatus(api, qSent, 'sent');
  try { await api.req('POST', 'quotes/' + qWon.id + '/purchase-order', {}); } catch (e) { /* optional */ }

  var browser = await pw.chromium.launch({ channel: 'chrome', headless: true });
  var tmp = path.join(path.dirname(OUT), '_rec'); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  var ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: tmp, size: { width: W, height: H } }, locale: 'en-IN', isMobile: PHONE, hasTouch: PHONE });
  var page = await ctx.newPage();
  await page.addInitScript(OVERLAY);
  var cap = async function (t, ms) { await page.evaluate(function (x) { window.__cap && window.__cap(x); }, t); await sleep(ms === undefined ? 1400 : ms); };
  var ev = function (f, a) { return page.evaluate(f, a); };
  var moveTo = async function (sel) { var b = await page.locator(sel).first().boundingBox(); if (!b) return null; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 14 }); return b; };
  var click = async function (sel, pause) { await moveTo(sel); await sleep(250); await page.locator(sel).first().click(); await sleep(pause === undefined ? 900 : pause); };
  var clickText = async function (txt, scope, pause) { var l = page.locator((scope || 'body') + ' button:visible, ' + (scope || 'body') + ' a:visible', { hasText: txt }).first(); var b = await l.boundingBox(); if (b) { await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 14 }); await sleep(250); } await l.click(); await sleep(pause === undefined ? 900 : pause); };
  var type = async function (sel, text, pause) { await moveTo(sel); await page.locator(sel).first().click(); await page.locator(sel).first().fill(''); await page.keyboard.type(text, { delay: 55 }); await sleep(pause === undefined ? 500 : pause); };
  var go = async function (pg, ms) { await ev(function (p) { go(p); }, pg); await sleep(ms === undefined ? 1200 : ms); };
  var scroll = async function (px, ms) { await page.mouse.wheel(0, px); await sleep(ms === undefined ? 900 : ms); };

  await page.goto('http://127.0.0.1:' + PORT + '/?api=1'); await page.waitForSelector('#sl-email'); await sleep(600);

  /* 1 sign in */
  await cap('Box Estimator: quotes, invoices and price lists for solar and electrical boxes', 2600);
  await cap('Sign in with your e-mail and password', 800);
  await type('#sl-email', 'admin@mock.test'); await type('#sl-pass', 'mock-admin-pass-1', 400);
  await click('#sl-submit', 0); await page.waitForSelector('#sl-email', { state: 'hidden' }); await sleep(2000);
  await ev(function () { if (typeof go === 'function') go('dash'); }); await sleep(800);
  if (PHONE) {
    await cap('The Dashboard on a phone', 2200); await scroll(500, 1600); await scroll(500, 1600);
    await cap('Quotes list', 600); await go('quotes', 2200); await scroll(350, 1500);
    await cap('Invoices', 600); await go('invoices', 2400);
    await cap('Open the menu with the grid icon', 800); await click('.o_menu_toggle, [aria-label*="menu" i]', 1800).catch(function () {});
  } else {
    /* 2 dashboard */
    await cap('Dashboard: quotes, pipeline value, won revenue, invoiced and payments pending', 3000);
    await scroll(420, 2000); await cap('The quote pipeline by status, and recent quotes', 2400); await scroll(500, 1800); await scroll(-900, 700);
    /* 3 customers */
    await cap('Customers: one list for installers, EPC contractors, distributors', 600); await go('customers', 2600);
    /* 4 masters */
    await cap('Masters: brands, products, units and BOM templates', 600); await go('masters', 2000);
    await clickText('Products', 'main', 1800); await cap('Products with category, spec and unit', 1600);
    await clickText('BOM Templates', 'main', 2000); await cap('BOM templates: a ready list of parts for one type of box', 2200);
    await cap('Price Matrix: the cost of every product for every brand', 600); await go('price', 2600); await scroll(300, 1400);
    /* 5 a quote */
    await cap('New quote: choose a customer and a BOM template', 700); await ev(function () { newQuote(); }); await sleep(1400);
    await ev(function () { var c = DB.customers[1] || DB.customers[0]; if (document.querySelector('#cnt input[placeholder^="Type a name"]')) { } });
    await type('#cnt input[placeholder^="Type a name"]', 'Sun Fields Pvt Ltd', 300); await page.keyboard.press('Tab'); await sleep(600);
    await clickText('+ Add to Quote', '#cnt', 1200);
    await cap('Configure BOM: change a quantity and the totals follow at once', 500); await clickText('Configure BOM', '#cnt .steps, #cnt', 1400).catch(function () {});
    await ev(function () { if (BLD.step !== 2) { BLD.step = 2; go('build'); } }); await sleep(1200);
    var qtyId = await ev(function () { var i = activeBOM().items[0]; return 'bqt' + i.id; });
    await type('#' + qtyId, '6', 300); await page.keyboard.press('Tab'); await sleep(1600);
    await cap('Cost breakdown of the box (managers and admins only)', 500); await clickText('Breakdown', '#cnt', 2600);
    await ev(function () { var b = [].slice.call(document.querySelectorAll('#mo button, [role=dialog] button')).filter(function (x) { return /Discard|Close/.test(x.textContent) && x.offsetParent; })[0]; if (b) b.click(); }); await sleep(600);
    await cap('Pricing & Terms: freight, discount and GST', 500); await clickText('Pricing & Terms', '#cnt', 1400);
    await type('#s3-fr', '800', 200); await type('#s3-discount', '5', 400); await sleep(1400);
    await cap('Review the quote, then Save', 500); await ev(function () { BLD.step = 4; go('build'); }); await sleep(1800);
    await clickText('Save', '#cnt', 1800);
    await cap('The quote gets its own number and starts as a Draft', 2000);
    /* 6 print preview inside the page */
    await ev(function () {
      window._openPrintWindow = function (title, css, body) {
        var f = document.createElement('iframe'); f.id = '__pv'; f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;background:#fff;z-index:2147482000';
        document.body.appendChild(f); f.srcdoc = SafeUI.printDoc({ title: title, css: DOC_VARS + css, body: body }); return true;
      };
    });
    await go('quotes', 1200); await cap('Print: choose what the customer sees (selling prices only, never cost)', 600);
    var qid = await ev(function () { return DB.quotes.filter(function (q) { return q.status === 'draft'; })[0].id; });
    await ev(function (id) { printQ(id); }, qid); await sleep(1600);
    await clickText('Print / Save PDF', 'body', 2800);
    await cap('The quotation preview: ready to print or save as PDF', 2600);
    await ev(function () { var f = document.getElementById('__pv'); if (f) f.contentWindow.scrollTo(0, 420); }); await sleep(2000);
    await ev(function () { var f = document.getElementById('__pv'); if (f) f.remove(); }); await sleep(500);
    /* 7 won quote -> purchase list */
    await cap('A Won quote can become a Purchase list for the store', 700); await go('purchase', 1600);
    await cap('Items, quantities and the total to buy; tick what was received', 2800); await scroll(300, 1600); await scroll(-300, 500);
    /* 8 invoices */
    await cap('Invoices: paid, part-paid and unpaid', 700); await go('invoices', 2600);
    await cap('Mark paid (full balance) asks before it books any money', 600);
    await ev(function () { var i = DB.invoices.filter(function (x) { return !x.void && SalesUtils.invoiceBalance(x) > 0; })[0]; if (i) markInvoicePaid(i.id); }); await sleep(2800);
    await ev(function () { var b = [].slice.call(document.querySelectorAll('[role=alertdialog] button')).filter(function (x) { return /Cancel/.test(x.textContent); })[0]; if (b) b.click(); }); await sleep(900);
    /* 9 reports / activity */
    await cap('Reports: the dashboard charts and the activity log', 700); await go('dash', 800); await scroll(900, 2200); await scroll(500, 1600);
    await go('activity', 2200); await cap('Every change is logged with who and when', 2400);
    await cap('Box Estimator: one place for quotes, invoices and purchase lists', 2600);
  }
  await page.evaluate(function () { window.__cap && window.__cap(''); });
  var video = page.video();
  await ctx.close(); await browser.close();
  var raw = await video.path();
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.copyFileSync(raw, OUT); fs.rmSync(tmp, { recursive: true, force: true });
  console.log(OUT + '  ' + (fs.statSync(OUT).size / 1048576).toFixed(1) + ' MB');
})().catch(function (e) { console.error(e); process.exit(1); });
