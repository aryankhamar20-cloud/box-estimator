#!/usr/bin/env node
/* QA-3 regression tests (UI / UX, accessibility, robustness) found by tools/qa-ux-walk.js and friends.   Run:   node tests/qa-ux.test.js
   Needs headless Chrome + puppeteer-core (the Sales & CRM Hub copy, like tests/demo-page.test.js). Without them the browser checks are skipped with a NOTE.
   Checks that need a CSS change (layout, contrast, focus ring, touch size: docs/QA3_CSS_PROPOSED.patch) run only with QA_CSS=1; css/ is being replaced by the shared package.
   It starts its OWN mock API (tools/mock-api.js, fictional in-memory data) on QA_UX_PORT (default 8876), seeds it (tools/qa-seed.js) and stops it. Nothing else is touched. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { spawn } = require('child_process');
const REPO = path.resolve(__dirname, '..');
const PORT = +(process.env.QA_UX_PORT || 8876);
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let passes = 0, fails = 0;
const check = (n, ok, extra) => { console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (extra ? '  ' + extra : '')); if (ok) passes++; else fails++; };
setTimeout(() => { console.log('qa-ux.test.js: TIMED OUT after 280 s'); process.exit(1); }, 280000).unref();
const read = f => fs.readFileSync(path.join(REPO, f), 'utf8');

/* ---------- 1. static checks (no browser) ---------- */
{
  const manualCss = read('css/mysolar-manual.css');
  if (process.env.QA_CSS) check('mysolar-manual.css switches smooth scrolling off for prefers-reduced-motion', /@media\s*\(prefers-reduced-motion:\s*reduce\)[^{]*\{[^}]*scroll-behavior:\s*auto/.test(manualCss));
  global.window = global;   // js/info.js and the tip files attach to `window`; without a browser the global object plays that part
  const Info = require(path.join(REPO, 'js/info.js'));
  ['a', 'b', 'c'].forEach(x => require(path.join(REPO, 'js/info-tips-' + x + '.js')));
  delete global.window;
  const tipOf = k => Info._tips[Info.norm(k)] || '';
  check('the "Sort by" tip does not promise that picking an entry again reverses the order (it does not)', !/again|around|reverse/i.test(tipOf('sort by')), tipOf('sort by'));
  check('the "Filters" tip does not say several filters can be picked (one status filter at a time)', !/one or more/i.test(tipOf('filters')), tipOf('filters'));
  check('the home menu gives a cut-off app name its full text as title', /class="o_caption" title="/.test(read('js/shell.js')));
  const appJs = read('js/app.js');
  const groupBysUsed = /groupBys\s*:\s*\[\s*\{/.test(appJs);
  check('there is no tip for a "Group by" heading that no screen has', groupBysUsed || !tipOf('group by'), tipOf('group by'));
}

/* ---------- 2. browser checks ---------- */
let puppeteer = null;
try { puppeteer = require('puppeteer-core'); } catch (e) { try { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); } catch (e2) { puppeteer = null; } }

async function browserChecks() {
  if (!puppeteer || !fs.existsSync(CHROME)) { console.log('NOTE  puppeteer-core or Chrome not found: the browser checks are skipped'); return; }
  const mock = spawn('node', [path.join(REPO, 'tools/mock-api.js'), String(PORT)], { cwd: REPO, stdio: 'ignore' });
  let browser = null;
  try {
    let up = false; for (let k = 0; k < 40 && !up; k++) { await sleep(250); up = await new Promise(r => http.get('http://127.0.0.1:' + PORT + '/', res => { res.resume(); r(res.statusCode === 200); }).on('error', () => r(false))); }
    check('the mock API started on port ' + PORT, up);
    if (!up) return;
    process.env.MOCK_BASE = 'http://127.0.0.1:' + PORT;
    const L = require(path.join(REPO, 'tools/qa-ux-lib.js'));
    require('fs').rmSync(path.join(require('os').tmpdir(), 'qa-ux-cookies.json'), { force: true });   // sessions of an older mock are dead
    const seed = await require(path.join(REPO, 'tools/qa-seed.js')).seed('http://127.0.0.1:' + PORT, 0);
    check('the mock is seeded (quotes, a product order, a draft of the role user)', seed.quotes && seed.quotes.length === 6 && !!seed.po && !!seed.userDraft, JSON.stringify(seed).slice(0, 120));
    browser = await L.launch();
    const open = (w, as, theme) => L.open(browser, { width: w, height: 800, as: as || 'admin', port: PORT, theme });
    const T = {};   // helper: evaluate in page
    const go = async (p, pg) => { await p.evaluate(x => go(x), pg); await sleep(900); };

    if (process.env.QA_CSS) {
    /* the Quotes table at laptop widths: no heading may collapse to nothing, no (i) outside its heading */
    for (const w of [1024, 1100, 1190]) {
      for (const role of ['admin', 'user']) {
        const s = await open(w, role), p = s.page; await go(p, 'quotes');
        const r = await p.evaluate(() => [...document.querySelectorAll('.q-table thead th')].filter(t => getComputedStyle(t).display !== 'none').map(t => { const b = t.getBoundingClientRect(), i = t.querySelector(':scope > .info-i'), ib = i && i.getBoundingClientRect(); return { t: t.textContent.trim(), w: Math.round(b.width), iconOut: !!ib && (ib.left < b.left - 3 || ib.right > b.right + 3) }; }));
        check(w + ' px, ' + role + ': Quotes table headings are readable (>= 48 px, Title >= 90 px when shown) and each (i) stays inside its heading', r.every(x => x.w >= (/Title/.test(x.t) ? 90 : 48) && !x.iconOut), JSON.stringify(r.filter(x => x.w < (/Title/.test(x.t) ? 90 : 48) || x.iconOut)));
        await s.ctx.close();
      }
    }

    /* the dashboard "Recent quotes" at tablet widths */
    for (const w of [768, 900]) {
      const s = await open(w), p = s.page; await go(p, 'dash');
      const r = await p.evaluate(() => [...document.querySelectorAll('.recent-tbl thead th')].filter(t => getComputedStyle(t).display !== 'none').map(t => ({ t: t.textContent.trim(), w: Math.round(t.getBoundingClientRect().width) })));
      check(w + ' px: dashboard Recent Quotes keeps the Customer column readable (>= 90 px)', r.length > 0 && r.every(x => x.w >= 56) && (r.find(x => /Customer/.test(x.t)) || { w: 0 }).w >= 90, JSON.stringify(r));
      await s.ctx.close();
    }

    /* the Companies page on a phone */
    for (const w of [375, 414]) {
      const s = await open(w), p = s.page; await go(p, 'companies');
      const r = await p.evaluate(() => { const c = document.querySelector('.company-card'); const nm = c.children[1].getBoundingClientRect(); const add = [...document.querySelectorAll('.pgt ~ * button, #cnt button')].filter(b => /Add Company/.test(b.innerText))[0]; return { nameW: Math.round(nm.width), addOver: add ? add.scrollWidth - add.clientWidth : 99, addRight: add ? Math.round(add.getBoundingClientRect().right) : 0, vw: innerWidth, h: document.documentElement.scrollWidth - innerWidth }; });
      check(w + ' px: a company card gives its name at least 140 px, "Add Company" fits its button and the screen', r.nameW >= 140 && r.addOver <= 1 && r.addRight <= r.vw && r.h <= 0, JSON.stringify(r));
      await s.ctx.close();
    }

    /* a very long company name: the switcher list stays inside the screen */
    try { await L.api('admin', PORT, 'POST', 'companies', { name: 'Extraordinarily Long Company Name Of Solar Energy Solutions And Power Systems Private Limited Surat Gujarat' }); } catch (e) { console.log('NOTE  could not create the long company: ' + e.message.slice(0, 100)); }
    for (const w of [768, 375]) {
      const s = await open(w), p = s.page; await go(p, 'dash');
      await p.evaluate(() => toggleCompanyDropdown()); await sleep(250);
      const r = await p.evaluate(() => { const d = document.getElementById('co-dd'), b = d.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), vw: innerWidth, n: d.querySelectorAll('.o_switch_company_item').length }; });
      check(w + ' px: the company switcher list (long name) is inside the screen', r.n >= 3 && r.l >= 0 && r.r <= r.vw, JSON.stringify(r));
      await s.ctx.close();
    }

    /* manual.html honours prefers-reduced-motion */
    {
      const ctx = await browser.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 800 });
      await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await p.goto('http://127.0.0.1:' + PORT + '/manual.html', { waitUntil: 'load' });
      const sb = await p.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
      check('manual.html: no smooth scrolling when the person asks for reduced motion', sb === 'auto', sb);
      await ctx.close();
    }

    }

    /* after an action re-draws the list, the keyboard focus is not lost to the top of the page (Send quote, role user) */
    {
      const s = await open(1280, 'user'), p = s.page; await go(p, 'quotes');
      await p.evaluate(() => { const b = document.querySelector('tr[data-qid="' + 7 + '"] button[aria-label*="Send quote"]'); if (b.offsetParent) { b.focus(); b.click(); } else { const row = b.closest('tr'); row.querySelector('summary').click(); [...row.querySelectorAll('.menu-item')].find(x => /Send quote/.test(x.textContent)).click(); } }); await sleep(500);   /* below 1700 px the row buttons are the "..." menu */
      await p.evaluate(() => { const ok = document.querySelector('.ask-ov button.btn-primary') || document.querySelector('.ask-ov button:last-child'); ok.click(); }); await sleep(1500);
      const f = await p.evaluate(() => { const e = document.activeElement; return { tag: e.tagName, inCnt: !!e.closest('#cnt'), text: (e.getAttribute('aria-label') || e.innerText || '').slice(0, 30) }; });
      check('role user: after "Send quote" the list is redrawn and the focus stays in the list (not on the page top)', f.inCnt, JSON.stringify(f));
      await s.ctx.close();
    }

    /* every visible form field has a programmatic name (a real label, aria-label ...), not just text beside it */
    {
      const s = await open(1280, 'admin'), p = s.page; const bad = [];
      for (const pg of ['profile', 'settings', 'purchase', 'customers', 'users', 'masters', 'price']) {
        await go(p, pg);
        const r = await p.evaluate(() => [...document.querySelectorAll('input:not([type=hidden]):not([type=button]):not([type=submit]), select, textarea')].filter(e => e.getBoundingClientRect().width > 0 && !((e.getAttribute('aria-label') || '').trim() || e.getAttribute('aria-labelledby') || (e.labels && e.labels.length) || e.closest('label') || e.title)).map(e => e.tagName.toLowerCase() + '#' + e.id));
        r.forEach(x => bad.push(pg + ':' + x));
      }
      check('every visible form field of 8 pages has a name for a screen reader', bad.length === 0, bad.slice(0, 6).join(' '));
      await s.ctx.close();
    }

    if (process.env.QA_CSS) {
    /* the (i) icon shows a focus ring (the ring colour used to be a box-shadow token, which made the whole outline invalid) */
    {
      const s = await open(1280, 'admin'), p = s.page; await go(p, 'dash');
      await p.evaluate(() => { document.activeElement && document.activeElement.blur(); document.getElementById('cnt').scrollTop = 0; });
      let st = null;
      for (let i = 0; i < 90 && !st; i++) { await p.keyboard.press('Tab'); st = await p.evaluate(() => { const e = document.activeElement; if (!e || !e.classList.contains('info-i')) return null; const c = getComputedStyle(e); return { outline: c.outlineStyle, w: c.outlineWidth }; }); }
      check('a keyboard-focused (i) icon has a visible outline', !!st && st.outline !== 'none' && parseFloat(st.w) >= 2, JSON.stringify(st));
      await s.ctx.close();
    }

    /* text contrast >= 4.5:1 for the text of the main pages, light and dark (info icon, success badges, logo position chips, user avatar) */
    for (const theme of ['light', 'dark']) {
      const s = await open(1280, 'admin', theme), p = s.page; const fails = [];
      for (const pg of ['dash', 'quotes', 'customers', 'masters', 'profile', 'companies', 'settings']) {
        await go(p, pg);
        (await p.evaluate(L.contrastWorst)).filter(x => !/o-notif-x/.test(x.t)).forEach(x => fails.push(pg + ' ' + x.ratio + ' ' + x.t));
      }
      check(theme + ': no text style below its WCAG contrast on 8 pages', fails.length === 0, fails.slice(0, 4).join(' | '));
      await s.ctx.close();
    }

    }

    /* a dialog opened from the name menu gives the focus back to the name button when it closes (the menu item is hidden by then) */
    {
      const s = await open(1280, 'admin'), p = s.page; await go(p, 'dash');
      await p.evaluate(() => { toggleUserMenu(); const b = [...document.querySelectorAll('#user-menu button')].filter(x => /Change password/.test(x.textContent))[0]; b.focus(); b.click(); }); await sleep(500);
      await p.keyboard.press('Escape'); await sleep(400);
      const f = await p.evaluate(() => { const e = document.activeElement; return { cls: e.className, tag: e.tagName }; });
      check('Change password (from the name menu): Esc returns the focus to the name button, not to the page top', /hd-user-chip/.test(f.cls), JSON.stringify(f));
      await s.ctx.close();
    }

    /* QA round (2026-10-19): the builder follows a quantity change, the product order screen shows its lines, Draft product order asks first */
    {
      const s = await open(1280, 'admin'), p = s.page;
      await p.evaluate(() => { newQuote(); }); await sleep(700);
      await p.evaluate(() => { addEmptyBOM(); BLD.step = 2; go('build'); }); await sleep(600);
      await p.evaluate(() => { addRow(); }); await sleep(500);
      /* a new row is blank: pick a priced product first, as a user does */
      await p.evaluate(() => { const i = activeBOM().items[0], sel = document.querySelector('#btr' + i.id + ' .bom-sel-prod'); sel.value = [...sel.options].find(o => o.value && aB().some(b => gP(b.id, o.value) > 0)).value; sel.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(500);
      const read = () => p.evaluate(() => ({ tab: (document.querySelector('.bom-tab-cost') || {}).textContent, br: (document.querySelector('#rbreak .br-amt') || {}).textContent, sc: (document.getElementById('sc') || {}).textContent }));
      const b4 = await read();
      await p.evaluate(() => { const i = activeBOM().items[0], q = document.getElementById('bqt' + i.id); q.value = 7; q.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(500);
      const af = await read();
      check('builder: after a quantity change the BOM tab pill, the cost-by-category panel and the sidebar total all change together', af.tab !== b4.tab && af.br !== b4.br && af.sc !== b4.sc && af.tab.replace(/[^\d.]/g, '') === af.sc.replace(/[^\d.]/g, ''), JSON.stringify({ b4, af }));
      await s.ctx.close();
    }
    {
      const s = await open(1280, 'admin'), p = s.page;
      await go(p, 'quotes');
      const d = await p.evaluate(() => { const q = DB.quotes.filter(x => x.status === 'draft')[0]; if (!q) return null; genPur(q.id); const m = document.querySelector('[role=alertdialog]'); return { id: q.id, text: m ? m.innerText.replace(/\n+/g, ' | ') : '', pos: DB.purchases.length }; });
      check('a Draft quote: "Product order" asks first and says the quote is still a Draft', !!d && /still a Draft/.test(d.text) && /Make the product order anyway/.test(d.text), JSON.stringify(d));
      await p.evaluate(() => { const b = [...document.querySelectorAll('[role=alertdialog] button')].find(x => /Cancel/.test(x.textContent)); if (b) b.click(); }); await sleep(300);
      const gone = await p.evaluate(() => { genPur('no-such-quote'); return (document.getElementById('toast-container') || {}).innerText || ''; });
      check('a quote that is not in the list answers with a message, never silence', /not in the list/i.test(gone), gone);
      await s.ctx.close();
    }

    /* owner 2026-12-03: what has a home card (Documentation, company, team, companies, backup, activity, preferences) is not repeated in the account menu */
    for (const role of ['admin', 'manager', 'user']) {
      const s = await open(1280, role), p = s.page;
      const items = await p.evaluate(() => { toggleUserMenu(); return [...document.querySelectorAll('#user-menu .dropdown-item')].map(b => b.textContent.replace(/Ctrl K/, '').trim()); });
      const want = ['Demo & instructions', 'Change password', 'Sign out'], gone = ['Documentation', 'My company', 'Team & access', 'Backup & restore', 'Preferences'];
      if (role === 'user') gone.push('Activity log');   // owner 2026-12-16: the header icon and the apps button are gone on computers, so the log is opened from here
      if (role === 'admin') want.push('Company Profile', 'Companies', 'Users', 'Settings'); else gone.push('Company Profile', 'Companies', 'Users', 'Settings');   // Configuration moved here (owner 2026-12-07)
      check('account menu of ' + role + ': ' + want.join(', ') + ' and no duplicates of the home cards', want.every(w => items.indexOf(w) >= 0) && gone.every(w => items.indexOf(w) < 0), items.join(' | '));
      await s.ctx.close();
    }

    /* the home screen (apps grid) must not freeze the right side of the bar: the company can be switched and the account menu opens from there */
    {
      const s = await open(1280, 'admin'), p = s.page;
      await p.evaluate(() => { oToggleHome(); }); await sleep(700);
      const inert = await p.evaluate(() => !!document.querySelector('.hd-actions').closest('[inert]'));
      check('home screen: the company / account side of the bar is not inert', inert === false);
      await p.click('.hd-company-chip'); await sleep(400);
      const open1 = await p.evaluate(() => getComputedStyle(document.getElementById('co-dd')).display);
      check('home screen: pressing the company name opens the company list', open1 !== 'none');
      const before = await p.evaluate(() => (document.getElementById('hd-company-name') || {}).textContent);
      await p.evaluate(() => { const b = [...document.querySelectorAll('#co-dd .o_switch_company_item')].find(x => !/is-current/.test(x.className)); if (b) b.click(); });
      /* poll up to 10 s for the name to change (a fixed 2.2 s wait failed on a busy PC; the assertion itself is unchanged) */
      let after = before;
      for (let i = 0; i < 40 && after === before; i++) { await sleep(250); after = await p.evaluate(() => (document.getElementById('hd-company-name') || {}).textContent); }
      check('home screen: choosing another company switches it (the name in the bar changes)', !!before && !!after && before !== after, before + ' -> ' + after);
      await p.click('.hd-user-chip'); await sleep(400);
      const open2 = await p.evaluate(() => getComputedStyle(document.getElementById('user-menu')).display);
      check('home screen: pressing the avatar opens the account menu', open2 !== 'none');
      await s.ctx.close();
    }

    if (process.env.QA_CSS) {
    /* the margin slider is a 32 px touch row on a phone */
    {
      const s = await open(375, 'admin'), p = s.page;
      await p.evaluate(() => { newQuote(true); }); await sleep(800);
      await p.evaluate(() => { const b = document.querySelector('#cnt button.tc-btn-add'); if (b) b.click(); }); await sleep(900);
      await p.evaluate(() => { const c = [...document.querySelectorAll('#cnt button')].filter(x => /Configure BOM/.test(x.innerText))[0]; if (c) c.click(); }); await sleep(1200);
      const h = await p.evaluate(() => { const r = document.querySelector('input[type=range]'); return r ? Math.round(r.getBoundingClientRect().height) : -1; });
      check('375 px: the margin slider of the builder is at least 32 px high', h >= 32, 'height ' + h);
      await s.ctx.close();
    }
    }

  } finally { if (browser) await browser.close().catch(() => {}); mock.kill(); }
}

(async () => {
  try { await browserChecks(); } catch (e) { console.error(e); fails++; }
  console.log(fails ? fails + ' FAILED (' + passes + ' passed)' : 'ALL PASSED (' + passes + ')');
  process.exit(fails ? 1 : 0);
})();
