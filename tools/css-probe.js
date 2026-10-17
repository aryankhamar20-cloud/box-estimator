#!/usr/bin/env node
/* Runs the shared parity probe (C:\My solar\mysolar-ui\dist\parity-probe.js) on the Box Estimator screens: roles x screens x widths, prints a table,
 * exit code 1 when any row is FAIL (0 when all PASS). It runs the SAME probe code as the coordinator (read from the package, never copied).
 *   node tools/mock-api.js 8880                                    (another shell; fictional data only, nothing real)
 *   node tools/css-probe.js --port 8880                            all roles (admin,manager,user), all screens, 1280 and 390
 *   node tools/css-probe.js --port 8880 --roles admin --pages dash,quotes --widths 1280 --detail
 * --detail prints the first samples of every off* list and the legacy families. Also reports horizontal page scroll at <= 400 px and console errors.
 * DEV TOOL (headless Chrome of its own, puppeteer-core from the Hub's node_modules when this repo has none), never shipped. */
'use strict';
var fs = require('fs');
var puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); }
var CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
var PROBE = fs.readFileSync('C:/My solar/mysolar-ui/dist/parity-probe.js', 'utf8');
var args = process.argv.slice(2), opt = {};
for (var i = 0; i < args.length; i++) if (args[i].slice(0, 2) === '--') opt[args[i].slice(2)] = (args[i + 1] && args[i + 1].slice(0, 2) !== '--') ? args[++i] : true;
var PORT = opt.port || 8880;
var ROLES = String(opt.roles || opt.as || 'admin,manager,user').split(',');
var PAGES = (opt.pages || 'login,dash,quotes,customers,invoices,purchase,price,masters,pricelist,profile,companies,users,settings').split(',');
var WIDTHS = String(opt.widths || '1280,390').split(',').map(Number);
var ACC = { admin: ['admin@mock.test', 'mock-admin-pass-1'], manager: ['manager@mock.test', 'mock-manager-pass-1'], user: ['user@mock.test', 'mock-user-pass-1'] };
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var rows = [], fails = 0, consoleErrors = 0;
/* legacy class names still carrying a standard part (declared while migrating, removed as they are renamed): tools/css-geo-aliases.json {"button height": [".bA"], ...}; --no-aliases ignores the file (the final gate) */
var ALIASES = {}; try { if (!opt['no-aliases']) ALIASES = JSON.parse(fs.readFileSync(__dirname + '/css-geo-aliases.json', 'utf8')); } catch (e) { ALIASES = {}; }
var aliasCount = Object.keys(ALIASES).reduce(function (n, k) { return n + ALIASES[k].length; }, 0);

(async function () {
  var browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  for (var role of ROLES) {
    var ctx = await browser.createBrowserContext(), page = await ctx.newPage();
    page.on('console', function (m) { if (m.type() === 'error' && !/404|drafts\/new|settings\/logo|401/.test(m.text())) { consoleErrors++; console.log('      console error: ' + m.text().slice(0, 120)); } });
    await page.setCacheEnabled(false);
    var run = async function (label, w) {
      await page.setViewport({ width: w, height: 900 }); await sleep(500);
      await page.evaluate('window.PARITY_GEO_ALIASES = ' + JSON.stringify(ALIASES));
      var r = JSON.parse(await page.evaluate('(async()=>{return await eval(' + JSON.stringify(PROBE) + ')})()'));
      var lists = ['offColors', 'offRadii', 'offShadows', 'offFonts', 'offSizes'];
      var off = lists.map(function (k) { return k.slice(3, 4).toLowerCase() + ':' + (r[k] ? r[k].length : '?'); }).join(' ');
      var legacy = r.legacy ? Object.keys(r.legacy).length : 0;
      var hs = w <= 400 && await page.evaluate('document.documentElement.scrollWidth > innerWidth + 1');
      var geo = r.geoVerdict || 'NONE';
      var ok = r.verdict === 'PASS' && geo !== 'FAIL' && !hs;
      if (!ok) fails++;
      console.log((role + ' ' + label + ' @' + w).padEnd(30) + (ok ? 'PASS' : 'FAIL').padEnd(5) + ' pkg=' + r.packageLoaded + ' ' + off + ' legacy=' + legacy + ' geo=' + geo + (hs ? ' HSCROLL' : ''));
      if (opt.detail && !ok) {
        lists.forEach(function (k) { (r[k] || []).slice(0, 4).forEach(function (x) { console.log('      ' + k + ' ' + JSON.stringify(x).slice(0, 170)); }); });
        if (legacy) console.log('      legacy ' + JSON.stringify(r.legacy).slice(0, 200));
        if (r.geometry && r.geometry.failures) r.geometry.failures.slice(0, 6).forEach(function (g) { console.log('      geometry ' + g.name + ' ' + g.sel + ' actual ' + g.actual + ' expected ' + g.expected); });
      }
    };
    await page.goto('http://127.0.0.1:' + PORT + '/?api=1', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#sl-email', { timeout: 30000 });
    if (PAGES.indexOf('login') >= 0) for (var w of WIDTHS) await run('login', w);
    await page.type('#sl-email', ACC[role][0]); await page.type('#sl-pass', ACC[role][1]); await page.keyboard.press('Enter');
    await page.waitForSelector('#sl-email', { hidden: true, timeout: 30000 }); await sleep(2500);
    for (var p of PAGES) {
      if (p === 'login') continue;
      try { await page.evaluate(function (pg) { go(pg); }, p); } catch (e) { console.log(role + ' ' + p + ' not reachable'); continue; }
      await sleep(900);
      for (var w2 of WIDTHS) await run(p, w2);
    }
    await ctx.close();
  }
  await browser.close();
  console.log('\nRESULT: ' + (fails ? 'FAIL (' + fails + ' rows)' : 'PASS') + '   console errors: ' + consoleErrors);
  process.exit(fails || consoleErrors ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
