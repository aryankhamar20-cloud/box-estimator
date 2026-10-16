#!/usr/bin/env node
/* Parity probe for the Masters / Price Matrix / Price List / Customers / Profile / Settings screens INCLUDING their dialogs and tabs (CSS-B slice).
 * Same probe code as tools/css-probe.js (read from the package, never copied), but each "scene" first opens a state through the app's own functions.
 *   node tools/mock-api.js 8882        (another shell; fictional data only)
 *   node tools/css-probe-b.js --port 8882 [--as admin|manager] [--widths 1280,390] [--detail] [--scene masters-brands,...]
 * Prints one line per scene and width, then horizontal scroll at 360 and console errors. DEV TOOL, never shipped. */
'use strict';
var fs = require('fs');
var puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); }
var CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
var PROBE = fs.readFileSync('C:/My solar/mysolar-ui/dist/parity-probe.js', 'utf8');
var args = process.argv.slice(2), opt = {};
for (var i = 0; i < args.length; i++) if (args[i].slice(0, 2) === '--') opt[args[i].slice(2)] = (args[i + 1] && args[i + 1].slice(0, 2) !== '--') ? args[++i] : true;
var PORT = opt.port || 8882, AS = opt.as || 'admin';
var WIDTHS = String(opt.widths || '1280,390').split(',').map(Number);
var ACC = { admin: ['admin@mock.test', 'mock-admin-pass-1'], manager: ['manager@mock.test', 'mock-manager-pass-1'], user: ['user@mock.test', 'mock-user-pass-1'] }[AS];
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
/* page = go(page) first; js = run after it (a state: tab, dialog, expanded row, selection) */
var SCENES = [
  { n: 'masters-brands', page: 'masters', js: "mTab='brands'; go('masters')" },
  { n: 'masters-products', page: 'masters', js: "mTab='products'; go('masters')" },
  { n: 'masters-categories', page: 'masters', js: "mTab='categories'; go('masters')" },
  { n: 'masters-units', page: 'masters', js: "mTab='units'; go('masters')" },
  { n: 'masters-boms', page: 'masters', js: "mTab='boms'; go('masters'); setTimeout(function(){var r=document.querySelector('tr.bom-row'); if(r) r.click();},300)" },
  { n: 'bom-groups-dlg', page: 'masters', js: "mTab='boms'; go('masters'); setTimeout(function(){openBomGroupManager()},300)" },
  { n: 'bom-builder-dlg', page: 'masters', js: "mTab='boms'; go('masters'); setTimeout(function(){var r=document.querySelector('tr.bom-row'); var id=r&&r.id.replace('btr-main-',''); openBomBuilder((DB.boms[+id]||DB.boms[0]||{}).id)},300)" },
  { n: 'price', page: 'price' },
  { n: 'pricelist', page: 'pricelist' },
  { n: 'pricelist-bulk', page: 'pricelist', js: "var cb=document.querySelector('table.pl-list tbody input[type=checkbox]'); if(cb){cb.click();}" },
  { n: 'pricelist-pivot', page: 'pricelist', js: "plSetView('pivot')" },
  { n: 'edit-product-price', page: 'pricelist', js: "var p=(DB.products||[])[0]; openEditProductPrice(p&&p.id)" },
  { n: 'add-product-dlg', page: 'pricelist', js: "openAddProductMo()" },
  { n: 'pricelist-tpl-dlg', page: 'pricelist', js: "var l=(DB.pricelists||DB.pls||[])[0]; openPricelistTpl(l&&l.id)" },
  { n: 'customers', page: 'customers' },
  { n: 'cust-add-dlg', page: 'customers', js: "openAddCustomer()" },
  { n: 'cust-add-docs', page: 'customers', js: "openAddCustomer(); custTab(2)" },
  { n: 'cust-add-pl', page: 'customers', js: "openAddCustomer(); custTab(3)" },
  { n: 'cust-edit-dlg', page: 'customers', js: "var r=document.querySelector('tr.cust-row'); if(r) r.click();" },
  { n: 'cust-edit-docs', page: 'customers', js: "var r=document.querySelector('tr.cust-row'); if(r) r.click(); setTimeout(function(){custTab(2)},400)" },
  { n: 'cust-edit-pl', page: 'customers', js: "var r=document.querySelector('tr.cust-row'); if(r) r.click(); setTimeout(function(){custTab(3)},400)" },
  { n: 'profile', page: 'profile' },
  { n: 'settings', page: 'settings' }
];
var ONLY = opt.scene ? String(opt.scene).split(',') : null;

(async function () {
  var browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  var page = await browser.newPage();
  var consoleErrors = [];
  page.on('console', function (m) { if (m.type() === 'error' && !/404|drafts\/new|settings\/logo|401/.test(m.text())) consoleErrors.push(m.text().slice(0, 140)); });
  page.on('pageerror', function (e) { consoleErrors.push('pageerror ' + String(e.message).slice(0, 140)); });
  await page.setCacheEnabled(false);
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto('http://127.0.0.1:' + PORT + '/?api=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#sl-email', { timeout: 30000 });
  await page.type('#sl-email', ACC[0]); await page.type('#sl-pass', ACC[1]); await page.keyboard.press('Enter');
  await page.waitForSelector('#sl-email', { hidden: true, timeout: 30000 }); await sleep(2500);
  /* --assume-fixed: injects the three fixes that belong to other slices (input focus shadow = FIELDS, o_horizontal_separator shadow = package/probe, toolbar label font-size 0 = shell.css) to show that nothing else of this slice fails. NOT a PASS of the app as it is. */
  if (opt['assume-fixed']) await page.evaluate(function () { var st = document.createElement('style'); st.textContent = 'input:focus, select:focus, textarea:focus { box-shadow: none !important; } .o_horizontal_separator { box-shadow: none !important; } .tbar-acts > :not(.bA) { font-size: 14px !important; }'; document.head.appendChild(st); });
  var fails = 0;
  for (var sc of SCENES) {
    if (ONLY && ONLY.indexOf(sc.n) < 0) continue;
    for (var w of WIDTHS) {
      await page.setViewport({ width: w, height: 900 });
      try {
        await page.evaluate(function () { try { closeMo(); } catch (e) { } });
        await page.evaluate(function (pg) { go(pg); }, sc.page);
        await sleep(700);
        if (sc.js) { await page.evaluate(sc.js); await sleep(900); }
      } catch (e) { console.log(sc.n.padEnd(22) + ' ERROR ' + String(e.message).slice(0, 100)); continue; }
      var raw = await page.evaluate('(async()=>{return await eval(' + JSON.stringify(PROBE) + ')})()');
      var r = JSON.parse(raw);
      var off = ['offColors', 'offRadii', 'offShadows', 'offFonts', 'offSizes'].map(function (k) { return k.slice(3, 4).toLowerCase() + ':' + (r[k] ? r[k].length : '?'); }).join(' ');
      var dlg = await page.evaluate("!!document.querySelector('.mo-bx')");
      console.log((sc.n + ' @' + w).padEnd(28) + r.verdict.padEnd(5) + ' pkg=' + r.packageLoaded + ' ' + off + (sc.js && /Dlg|dlg|openAdd|openEdit|openBom|openPricelist|cust-/.test(sc.n + sc.js) ? ' dialog=' + dlg : ''));
      if (r.verdict !== 'PASS') fails++;
      if (opt.detail && r.verdict !== 'PASS') ['offColors', 'offRadii', 'offShadows', 'offFonts', 'offSizes'].forEach(function (k) { (r[k] || []).slice(0, 4).forEach(function (x) { console.log('      ' + k + ' ' + JSON.stringify(x).slice(0, 170)); }); });
      if (w <= 400 && await page.evaluate('document.documentElement.scrollWidth > innerWidth + 1')) console.log('      HORIZONTAL SCROLL at ' + w);
    }
  }
  console.log('scenes failing: ' + fails + '   console errors: ' + consoleErrors.length + (consoleErrors.length ? ' ' + JSON.stringify(consoleErrors.slice(0, 4)) : ''));
  await browser.close();
})().catch(function (e) { console.error(e); process.exit(1); });
