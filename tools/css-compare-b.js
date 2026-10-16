#!/usr/bin/env node
/* Numeric parity of the old classes against the package components: builds the package element next to the app element and prints every computed property that differs.
 *   node tools/css-compare-b.js --port 8882 [--width 1280]   DEV TOOL */
'use strict';
var puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); }
var args = process.argv.slice(2), opt = {};
for (var i = 0; i < args.length; i++) if (args[i].slice(0, 2) === '--') opt[args[i].slice(2)] = (args[i + 1] && args[i + 1].slice(0, 2) !== '--') ? args[++i] : true;
var PORT = opt.port || 8882, W = +(opt.width || 1280);
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
/* [scene page, js, app selector, package markup (the root element is measured), label] */
var PAIRS = [
  ['masters', "mTab='brands';go('masters')", '#cnt .bA, .tbar-acts .bA', '<button class="btn btn-primary">Add</button>', 'primary button .bA vs .btn-primary'],
  ['masters', '', '#cnt button.sm', '<button class="btn btn-secondary">Cancel</button>', 'secondary button .sm vs .btn-secondary'],
  ['masters', '', '#cnt td button.xs, #cnt td .xs', '<button class="btn btn-sm btn-secondary">x</button>', 'small button .xs vs .btn-sm'],
  ['masters', '', '#cnt .badge-neu', '<span class="badge badge-secondary">2 total</span>', 'badge-neu vs badge-secondary'],
  ['masters', '', '#cnt .badge-ok', '<span class="badge badge-success">2 active</span>', 'badge-ok vs badge-success'],
  ['masters', '', '#cnt .card', '<div class="o_card">x</div>', 'card vs o_card (padding differs on purpose: the app card has no padding)'],
  ['masters', '', '#cnt .notice', '<div class="alert alert-info">x</div>', 'notice vs alert-info'],
  ['masters', '', '#cnt table.iet thead th', '<table class="o_list_table"><thead><tr><th>Name</th></tr></thead></table>', 'list header th vs o_list_table th', 'th'],
  ['masters', '', '#cnt table.iet tbody tr:first-child td:nth-child(3)', '<table class="o_list_table"><tbody><tr><td>Name</td></tr></tbody></table>', 'list cell td vs o_list_table td', 'td'],
  ['masters', '', '#cnt table.iet tbody tr', '<table class="o_list_table"><tbody><tr><td>Name</td></tr></tbody></table>', 'list row tr vs o_list_table tr', 'tr'],
  ['masters', '', '#cnt .mtab.on, #cnt .mtabs .on', '<ul class="nav-tabs"><li><a class="nav-link active">Tab</a></li></ul>', 'Masters tab (active) vs nav-link.active', '.nav-link'],
  ['masters', '', '#cnt .mtab:not(.on)', '<ul class="nav-tabs"><li><a class="nav-link">Tab</a></li></ul>', 'Masters tab vs nav-link', '.nav-link'],
  ['masters', '', '#cnt input#br-search', '<input class="form-control" value="Search">', 'search input vs form-control'],
  ['masters', '', '#cnt table.iet tbody input', '<input class="o_input" value="Havells">', 'inline-edit input vs o_input'],
  ['customers', '', '#cnt .kpi', '<div class="o_kpi"><div class="o_kpi_label">x</div><div class="o_kpi_value">0</div></div>', 'KPI tile vs o_kpi'],
  ['customers', '', '#cnt .kpi .kpi-l', '<div class="o_kpi"><div class="o_kpi_label">x</div></div>', 'KPI label vs o_kpi_label', '.o_kpi_label'],
  ['customers', '', '#cnt .kpi .kpi-v', '<div class="o_kpi"><div class="o_kpi_value">0</div></div>', 'KPI value vs o_kpi_value', '.o_kpi_value'],
  ['customers', '', '#cnt .kpi-row-4', '<div class="o_kpi_strip"><div class="o_kpi">x</div></div>', 'KPI row vs o_kpi_strip'],
  ['customers', '', '#cnt .badge-info', '<span class="badge badge-info">Business</span>', 'badge-info vs badge-info'],
  ['customers', "openAddCustomer()", '.mo-tabs .mo-tab.on', '<ul class="nav-tabs"><li><a class="nav-link active">Tab</a></li></ul>', 'dialog tab (active) vs nav-link.active', '.nav-link'],
  ['customers', '', '.mo-tabs .mo-tab:not(.on)', '<ul class="nav-tabs"><li><a class="nav-link">Tab</a></li></ul>', 'dialog tab vs nav-link', '.nav-link'],
  ['customers', '', '.mo-bx .mo-section-hdr', '<div class="o_horizontal_separator">Section</div>', 'dialog section header vs o_horizontal_separator'],
  ['customers', '', '.mo-bx input:not([type=hidden])', '<input class="o_input" value="x">', 'dialog input vs o_input'],
  ['pricelist', '', '#cnt .pl-kpi-v', '<div class="o_kpi"><div class="o_kpi_value">0</div></div>', 'pricelist KPI value vs o_kpi_value', '.o_kpi_value'],
  ['pricelist', '', '#cnt .pl-list thead th', '<table class="o_list_table"><thead><tr><th>Name</th></tr></thead></table>', 'pricelist th vs o_list_table th', 'th'],
  ['pricelist', '', '#cnt .pl-list tbody td.pl-nm', '<table class="o_list_table"><tbody><tr><td>Name</td></tr></tbody></table>', 'pricelist td vs o_list_table td', 'td']
];
var PROPS = ['display', 'height', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color', 'backgroundColor', 'borderTopWidth', 'borderBottomWidth', 'borderTopColor', 'borderBottomColor', 'borderTopLeftRadius', 'boxShadow', 'textTransform', 'letterSpacing'];
(async function () {
  var browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  var page = await browser.newPage(); await page.setCacheEnabled(false); await page.setViewport({ width: W, height: 900 });
  await page.goto('http://127.0.0.1:' + PORT + '/?api=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#sl-email'); await page.type('#sl-email', 'admin@mock.test'); await page.type('#sl-pass', 'mock-admin-pass-1'); await page.keyboard.press('Enter');
  await page.waitForSelector('#sl-email', { hidden: true }); await sleep(2500);
  var lastPage = '', lastJs = null, total = 0;
  for (var p of PAIRS) {
    try { await page.evaluate(function () { try { closeMo(); } catch (e) { } }); } catch (e) { }
    if (p[0] !== lastPage || p[1]) { await page.evaluate(function (pg) { go(pg); }, p[0]); await sleep(700); lastPage = p[0]; if (p[1]) { await page.evaluate(p[1]); await sleep(700); } }
    var res = await page.evaluate(function (sel, markup, inner, props) {
      var el = document.querySelector(sel); if (!el) return { err: 'app element not found: ' + sel };
      var host = document.createElement('div'); host.id = 'cmp-ref'; host.style.cssText = 'position:absolute;left:0;top:0;width:600px;visibility:hidden';
      host.innerHTML = markup; document.body.appendChild(host);
      var ref = inner ? host.querySelector(inner) : host.firstElementChild;
      if (!ref) { host.remove(); return { err: 'package element not found' }; }
      var a = getComputedStyle(el), b = getComputedStyle(ref), diffs = [];
      props.forEach(function (k) { if (a[k] !== b[k]) diffs.push(k + ': app ' + a[k] + '  |  pkg ' + b[k]); });
      var r = { diffs: diffs }; host.remove(); return r;
    }, p[2], p[3], p[5] || null, PROPS);
    if (res.err) { console.log('?? ' + p[4] + ' -> ' + res.err); continue; }
    console.log((res.diffs.length ? 'DIFF ' : 'SAME ') + p[4] + (res.diffs.length ? '  (' + res.diffs.length + ')' : ''));
    res.diffs.forEach(function (d) { console.log('      ' + d.slice(0, 200)); total += 1; });
  }
  console.log('total differing properties: ' + total);
  await browser.close();
})().catch(function (e) { console.error(e); process.exit(1); });
