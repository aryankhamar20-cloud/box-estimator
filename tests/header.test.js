/* Header like the Odoo control panel (browser, MOCK data only):   node tests/header.test.js   [--shots <folder>]
   New, title, gear, Print, search view with chips + one panel (filters, warnings, Group By, Favorites). Skipped with a NOTE without Chrome. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), net = require('net'), { spawn } = require('child_process');
const REPO = path.join(__dirname, '..'), CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = process.argv[2] === '--shots' ? process.argv[3] : '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0, passes = 0;
function check(name, ok, why) { if (ok) passes++; else fails++; console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok ? '' : '  ' + (why || ''))); }
function finish() { console.log(fails ? fails + ' FAILED (' + passes + ' passed)' : 'ALL PASSED (' + passes + ')'); process.exit(fails ? 1 : 0); }
setTimeout(() => { console.log('header.test.js: TIMED OUT'); process.exit(1); }, 180000).unref();

(async () => {
  let puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { try { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); } catch (e2) { puppeteer = null; } }
  if (!puppeteer || !fs.existsSync(CHROME)) { console.log('NOTE  Chrome / puppeteer not found: the header check is skipped'); return finish(); }
  const port = await new Promise((r) => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
  const mock = spawn('node', [path.join(REPO, 'tools/mock-api.js'), String(port)], { cwd: REPO, stdio: 'ignore' });
  let browser;
  try {
    process.env.MOCK_BASE = 'http://127.0.0.1:' + port;
    const U = require('../tools/gifs/scenarios/_util-b2');
    let up = false; for (let k = 0; k < 40 && !up; k++) { await sleep(250); up = await new Promise((r) => http.get('http://127.0.0.1:' + port + '/', (res) => { res.resume(); r(res.statusCode === 200); }).on('error', () => r(false))); }
    const api = await new U.Api('admin').login(); await U.makeQuote(api, { project: 'Header check', qty: 1 });
    browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewport({ width: 1536, height: 730 }); await page.setCacheEnabled(false);
    await page.goto('http://127.0.0.1:' + port + '/?api=1'); await page.waitForSelector('#sl-email');
    await page.evaluate(() => { window.print = () => {}; HTMLAnchorElement.prototype.click = function () {}; });   // never a download or a print dialog
    await page.type('#sl-email', 'admin@mock.test'); await page.type('#sl-pass', 'mock-admin-pass-1'); await page.keyboard.press('Enter');
    await page.waitForSelector('#sl-email', { hidden: true }); await sleep(2500);
    const ev = (f, ...a) => page.evaluate(f, ...a);
    const open = async (p, tab) => { await ev((x, t) => { go(x); if (typeof plSetTab === 'function' && x === 'pricelist') plSetTab(t === 'manage' ? 'manage' : 'list'); else if (t) { mTab = t; go(x); } }, p, tab || ''); await sleep(500); };
    const LISTS = [['quotes'], ['customers'], ['masters', 'products'], ['masters', 'brands'], ['pricelist'], ['price'], ['purchase'], ['pricelist', 'manage'], ['masters', 'boms']];

    for (const [W, H] of [[1536, 730], [1097, 610], [375, 740]]) {
      await page.setViewport({ width: W, height: H });
      for (const [p, tab] of LISTS) {
        await open(p, tab);
        const r = await page.evaluate(() => {
          const wrap = document.getElementById('tbar-wrap');
          const els = [...wrap.querySelectorAll('#tbt, .btn, summary, .lh-flt, .lh-tabs, .pl-seg')].filter((e) => !e.closest('.lh-pop, .tb-exp-pop, .lh-flt > *, .lh-tabs > *, .pl-seg > *') && e.getBoundingClientRect().width > 0);
          const bad = [];
          els.forEach((a, i) => { const x = a.getBoundingClientRect(); if (x.right > innerWidth + 1 || x.left < -1) bad.push('outside ' + (a.id || a.className));
            els.slice(i + 1).forEach((b) => { const y = b.getBoundingClientRect(); if (!a.contains(b) && !b.contains(a) && x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) bad.push((a.id || a.className) + ' over ' + (b.id || b.className)); }); });
          return { bad, h: Math.round(wrap.getBoundingClientRect().height), quick: /Quick actions/.test(wrap.textContent), strayWarn: !!document.querySelector('#tbar-flt .lh-warnlist') && !document.querySelector('#tbar-flt .lh-pop .lh-warnlist') };
        });
        const name = p + (tab ? ':' + tab : '') + ' @' + W;
        check(name + ' header ' + r.h + 'px, nothing cut or overlapping', !r.bad.length && !r.quick && !r.strayWarn, JSON.stringify(r));
        if (SHOTS && tab !== 'brands') { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name.replace(/[^a-z0-9]+/gi, '-') + '.png') }); }
      }
    }

    await page.setViewport({ width: 1536, height: 730 });
    await open('pricelist');
    const order = await ev(() => ['#tbar-acts > .btn-primary', '#tbt', '#tbar-acts .tb-gear', '#tbar-acts > [onclick^="printPricelist"]', '#tbar-flt .lh-flt'].map((s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().left : -1; }));
    check('order: New, title, gear, Print, search', order.every((x, i) => x >= 0 && (!i || x > order[i - 1])), JSON.stringify(order));

    await open('quotes');
    await page.click('#tbar-flt .lh-btn');
    const panel = await ev(() => ({ open: !!document.querySelector('#tbar-flt .lh-flt.open'), exp: document.querySelector('#tbar-flt .lh-btn').getAttribute('aria-expanded'), heads: [...document.querySelectorAll('#tbar-flt .lh-pop .tb-exp-head')].map((e) => e.textContent), stage: !!document.querySelector('#tbar-flt .lh-pop select.lh-stage') }));
    check('the arrow opens one panel with Filters, Group By, Favorites and Stage', panel.open && panel.exp === 'true' && panel.stage && ['Filters', 'Group By', 'Favorites'].every((h) => panel.heads.includes(h)), JSON.stringify(panel));
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'panel.png') });
    await page.keyboard.press('Escape');
    check('Escape closes it and returns to the arrow', await ev(() => !document.querySelector('.lh-dd.open') && document.activeElement.classList.contains('lh-btn')));

    await ev(() => { lhGroupSet('status'); }); await sleep(300);
    check('Group By: heading row and chip', await ev(() => !!document.querySelector('#cnt tr.lh-grp') && /Group By: Status/.test(document.querySelector('#tbar-flt .lh-chips').textContent)));
    await ev(() => { qShowVoid = true; go('quotes'); document.getElementById('lh-favname').value = '<img src=x>Mine'; lhFavSave(); }); await sleep(300);
    await ev(() => { lhChipX(3); lhGroupSet('status'); }); await sleep(300);
    check('chips are removed', await ev(() => !document.querySelector('#tbar-flt .lh-chip') && qShowVoid === false));
    await ev(() => lhFavApply(0)); await sleep(300);
    check('favorite restores filters and group; its name stays text', await ev(() => qShowVoid === true && !!document.querySelector('#cnt tr.lh-grp') && !document.querySelector('#tbar-flt img') && Object.keys(localStorage).some((k) => /^ms_fav_.+_.+/.test(k))));
    await ev(() => lhFavDel(0)); await sleep(300);
    check('favorite is deleted', await ev(() => !document.querySelector('#tbar-flt .lh-fav')));
    await ev(() => { qShowVoid = false; lhGroupSet('status'); });
    for (const [p, tab, k] of [['customers', '', 'type'], ['masters', 'products', 'cat'], ['pricelist', '', 'cat']]) {
      await open(p, tab); await ev((x) => lhGroupSet(x), k); await sleep(500);
      const g = await ev(() => ({ rows: !!document.querySelector('#cnt tr.lh-grp'), view: _lhView(), key: _lhGroupKey(), tr: document.querySelectorAll('#cnt tbody tr').length, body: !!document.getElementById('mp-body') }));
      check('Group By on ' + p, g.rows, JSON.stringify(g));
      await ev((x) => lhGroupSet(x), k);
    }
    check('no page errors', !errors.length, errors.join(' | ').slice(0, 300));
  } finally { if (browser) await browser.close(); mock.kill(); }
  finish();
})().catch((e) => { console.error(e); fails++; finish(); });
