#!/usr/bin/env node
/* QA screen walk: every page and dialog for admin/manager/user at 6 widths in light and dark; audits layout, overlap, touch targets, console, failed requests, layout shift.
   DEV TOOL (headless Chrome through puppeteer-core, fictional mock data only).
     node tools/mock-api.js 8873          (another shell)       node tools/qa-seed.js http://127.0.0.1:8873     (once: quotes, invoice, customers)
     node tools/qa-ux-walk.js [--port 8873] [--roles admin,manager,user] [--widths 1440,1280,1024,768,414,375] [--themes light,dark] [--only name,name] [--shots docs/ui-check-qa]
   Prints one line per failing state and writes a screenshot (only for failures) to --shots. Exit code 0 always: it is a worklist. */
'use strict';
var L = require('./qa-ux-lib');
var path = require('path'), fs = require('fs');
var args = process.argv.slice(2), opt = {};
for (var i = 0; i < args.length; i++) { if (args[i].slice(0, 2) === '--') { opt[args[i].slice(2)] = (args[i + 1] && args[i + 1].slice(0, 2) !== '--') ? args[++i] : true; } }
var PORT = +(opt.port || 8873);
var ROLES = (opt.roles || 'admin,manager,user').split(',');
var WIDTHS = (opt.widths || '1440,1280,1024,768,414,375').split(',').map(Number);
var THEMES = (opt.themes || 'light,dark').split(',');
var ONLY = opt.only ? String(opt.only).split(',') : null;
var SHOTS = path.resolve(opt.shots || 'docs/ui-check-qa');
fs.mkdirSync(SHOTS, { recursive: true });
var KNOWN = [/\/api\/drafts\/new/, /\/api\/settings\/logo/, /\/api\/auth\/me/];   // the normal 404 "nothing to restore", the missing logo, the signed-out probe

/* each state: name, roles that can open it (default all), and what to do. `js` runs in the page; `pre` is run first (a page to be on). */
var PAGES = ['dash', 'quotes', 'customers', 'invoices', 'purchase', 'price', 'masters', 'pricelist', 'profile', 'companies', 'users', 'settings'];
var STATES = [];
PAGES.forEach(function (p) { STATES.push({ name: 'page-' + p, js: "go('" + p + "')", want: p }); });
var D = function (name, js, o) { STATES.push(Object.assign({ name: name, js: js, dialog: true }, o || {})); };
D('dlg-cust-add', "go('customers'); openAddCustomer()");
D('dlg-cust-edit', "go('customers'); openEditCustomer(3)");
D('dlg-quote-view', "go('quotes'); openQuoteView(1)");
D('dlg-quote-view-void', "go('quotes'); openQuoteView(5)");
D('dlg-print-options', "go('quotes'); printQ(1)");
D('dlg-invoice', "go('invoices'); openInvoice(1)", { roles: ['admin', 'manager'] });
D('dlg-reverse', "go('invoices'); openInvoice(1); setTimeout(function(){ var b=document.querySelector('#mo-b button[aria-label=\"Reverse payment\"]'); if(b) b.click(); }, 400)", { roles: ['admin', 'manager'] });
D('dlg-void-invoice', "go('invoices'); openInvoice(1); setTimeout(function(){ voidInvoice(1); }, 400)", { roles: ['admin', 'manager'] });
D('dlg-void-quote', "go('quotes'); voidQuote(2)", { roles: ['admin', 'manager'] });
D('dlg-send-quote', "go('quotes'); sendMyDraft(7)", { roles: ['user'], ask: true });
D('dlg-notes', "go('quotes'); openNotes(1)", { panel: true });
D('dlg-add-user', "go('users'); openAddUser()", { roles: ['admin'] });
D('dlg-edit-user', "go('users'); setTimeout(function(){ var b=document.querySelector('#cnt [onclick*=\"EditUser\"], #cnt [onclick*=\"serverEditUser\"], #cnt [data-uid]'); if(b) b.click(); }, 500)", { roles: ['admin'], wait: 1500 });
D('dlg-add-company', "go('companies'); openAddCompany()", { roles: ['admin'] });
D('dlg-edit-company', "go('companies'); openEditCompany(1)", { roles: ['admin'] });
D('dlg-change-password', "openChangePassword()");
D('dlg-help-howto', "showHowTo()");
D('dlg-help-keys', "showKeyboardShortcuts()");
D('dlg-help-quickref', "showQuickRef()");
D('dlg-activity', "showActivityLog()");
D('dlg-margin-opt', "newQuote(true); setTimeout(function(){ var b=[].slice.call(document.querySelectorAll('#cnt button')).filter(function(x){return /Add to Quote/.test(x.innerText);})[0]; if(b) b.click(); setTimeout(function(){ showMarginOptimizer(); }, 500); }, 500)", { roles: ['admin', 'manager'], wait: 2000 });
D('dlg-tmpl-picker', "go('quotes'); openTmplPicker()");
D('ovl-cmd-palette', "openCmdPal()", { overlay: '.cmd-pal' });
D('ovl-search', "openOdooSearch()", { overlay: '#osearchPanel' });
D('ovl-user-menu', "toggleUserMenu()", { overlay: '#user-menu' });
D('ovl-company-menu', "toggleCompanyDropdown()", { overlay: '#co-dd' });
D('ovl-help-menu', "toggleHelp({stopPropagation:function(){}})", { overlay: '#help-menu' });
D('ovl-recent', "toggleRecentPanel()", { overlay: '#recent-dd' });
D('ovl-home', "oOpenHome()", { overlay: '#o-home' });
D('ovl-nav-drawer', "document.getElementById('nav-toggle').click()", { overlay: '#side', only: 'phone' });
/* wizard steps */
STATES.push({ name: 'wiz-1', js: "newQuote(true)", want: 'build' });
STATES.push({ name: 'wiz-2', js: "newQuote(true); setTimeout(function(){ var b=[].slice.call(document.querySelectorAll('#cnt button')).filter(function(x){return /Add to Quote/.test(x.innerText);})[0]; if(b) b.click(); setTimeout(function(){ var c=[].slice.call(document.querySelectorAll('#cnt button')).filter(function(x){return /Configure BOMs/.test(x.innerText);})[0]; if(c) c.click(); }, 500); }, 500)", want: 'build', wait: 2200 });
STATES.push({ name: 'wiz-3', js: "newQuote(true); setTimeout(function(){ var b=[].slice.call(document.querySelectorAll('#cnt button')).filter(function(x){return /Add to Quote/.test(x.innerText);})[0]; if(b) b.click(); setTimeout(function(){ var c=[].slice.call(document.querySelectorAll('#cnt button')).filter(function(x){return /Pricing . Terms/.test(x.innerText);})[0]; if(c) c.click(); }, 500); }, 500)", want: 'build', wait: 2200 });
STATES.push({ name: 'wiz-4', js: "newQuote(true); setTimeout(function(){ var b=[].slice.call(document.querySelectorAll('#cnt button')).filter(function(x){return /Add to Quote/.test(x.innerText);})[0]; if(b) b.click(); setTimeout(function(){ var c=[].slice.call(document.querySelectorAll('#cnt button')).filter(function(x){return /^\\s*Review/.test(x.innerText);})[0]; if(c) c.click(); }, 500); }, 500)", want: 'build', wait: 2200 });

async function closeAll(p) {
  await p.evaluate(function () {
    var f = ['closeMo', 'closeCmdPal', 'closeOdooSearch', 'closeNotes', 'closeHelp', 'closeUserMenu'];
    f.forEach(function (n) { try { if (typeof window[n] === 'function') window[n](); } catch (e) { /* ignore */ } });
    try { if (typeof oCloseHome === 'function') oCloseHome(); } catch (e) { /* ignore */ }
    ['co-dd', 'user-menu', 'recent-dd'].forEach(function (id) { var m = document.getElementById(id); if (m) { m.style.display = 'none'; m.classList.remove('open', 'show'); } });
    var sd = document.getElementById('side'); if (sd && sd.classList.contains('nav-open')) { sd.classList.remove('nav-open'); var ov = document.getElementById('nav-overlay'); if (ov) ov.style.display = 'none'; var nt = document.getElementById('nav-toggle'); if (nt) nt.setAttribute('aria-expanded', 'false'); }
  });
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  await L.sleep(120);
}

(async function () {
  if (!opt.noseed) { process.env.MOCK_BASE = 'http://127.0.0.1:' + PORT; var sd = await require('./qa-seed').seed('http://127.0.0.1:' + PORT, 0); console.log('seeded: ' + JSON.stringify(sd)); }
  var browser = await L.launch();
  var failCount = 0, stateCount = 0, rows = [], noteAll = {};
  for (var role of ROLES) for (var theme of THEMES) for (var width of WIDTHS) {
    var s = await L.open(browser, { width: width, height: width <= 480 ? 800 : (width >= 1280 ? 900 : 800), as: role, theme: theme, port: PORT });
    var p = s.page, tag = role + '/' + theme + '/' + width;
    var phone = width <= 480;
    for (var st of STATES) {
      if (st.roles && st.roles.indexOf(role) < 0) continue;
      if (st.only === 'phone' && width > 1024) continue;
      if (ONLY && ONLY.indexOf(st.name) < 0) continue;
      stateCount++;
      await closeAll(p);
      var errBefore = s.log.console.length + s.log.pageErrors.length + s.log.failed.length + s.log.http.length;
      var res = { threw: null };
      try { await p.evaluate(st.js); } catch (e) { res.threw = String(e.message).split('\n')[0]; }
      await L.sleep(st.wait || 600);
      if (st.dialog && st.name.indexOf('dlg-') === 0 && !st.panel && !st.ask) await p.waitForFunction(function () { var m = document.getElementById('mo'); return !!m && m.classList.contains('on') && m.getBoundingClientRect().width > 0; }, { timeout: 8000 }).catch(function () {});
      await p.evaluate(function () { return new Promise(function (res) { var last = -1, same = 0, n = 0; var iv = setInterval(function () { var len = document.body.innerText.length + document.querySelectorAll('*').length; if (len === last) same++; else same = 0; last = len; if (same >= 3 || ++n > 40) { clearInterval(iv); res(); } }, 150); }); });   // wait until the page stops changing
      var cls0 = await p.evaluate(function () { return window.__cls ? window.__cls.total : 0; });   // shifts AFTER the state has settled are the bug; the page switch itself is not
      await L.sleep(900);
      var rootSel = st.overlay || (st.ask ? '.ask-ov' : (st.dialog ? '#mo' : null));
      var issues = [];
      try {
        if (st.want) { var cur = await p.evaluate(function () { return typeof PAGE === 'string' ? PAGE : ''; }); if (cur !== st.want) { res.redirect = cur; } }
        if (res.threw) issues.push({ k: 'threw', m: res.threw });
        var open = true;
        if (st.dialog && st.name.indexOf('dlg-') === 0 && !st.panel && !st.ask) { open = await p.evaluate(function () { var m = document.getElementById('mo'); return !!m && m.getBoundingClientRect().width > 0 && getComputedStyle(m).display !== 'none' && getComputedStyle(m).visibility !== 'hidden'; }); if (!open) issues.push({ k: 'not-open', m: 'dialog did not open' }); }
        if (open || !st.dialog) issues = issues.concat(await L.audit(p, { root: st.panel ? '#qnotes-pan' : (rootSel || undefined) }));
        if (!rootSel) {   // page states: also audit dialogs? no; only the page
        }
        var cls1 = await p.evaluate(function () { return window.__cls ? window.__cls.total : 0; });
        if (cls1 - cls0 > 0.02) issues.push({ k: 'layout-shift', m: 'late CLS +' + (cls1 - cls0).toFixed(3) });
      } catch (e) { issues.push({ k: 'audit-error', m: String(e.message).slice(0, 160) }); }
      /* new console / network problems since the state started */
      var newC = s.log.console.slice(0).concat(s.log.pageErrors.map(function (x) { return 'pageerror: ' + x; })).concat(s.log.failed.map(function (x) { return 'requestfailed: ' + x; })).concat(s.log.http.map(function (x) { return 'http: ' + x; }));
      var fresh = newC.length - errBefore;
      if (fresh > 0) {
        newC.slice(newC.length - fresh).forEach(function (x) { if (!KNOWN.some(function (re) { return re.test(x); })) issues.push({ k: 'console', m: x.slice(0, 200) }); });
      }
      if (issues.length) {
        failCount++;
        var file = (tag + '__' + st.name).replace(/\//g, '-') + '.png';
        try { await p.screenshot({ path: path.join(SHOTS, file) }); } catch (e) { /* ignore */ }
        console.log('FAIL ' + tag + ' ' + st.name + (res.redirect ? ' (redirected to ' + res.redirect + ')' : ''));
        var seen = {};
        issues.forEach(function (i) { var k = i.k + i.m; if (seen[k]) return; seen[k] = 1; console.log('     ' + i.k + ': ' + i.m); });
        rows.push({ tag: tag, state: st.name, issues: issues });
      } else if (res.redirect) { console.log('note ' + tag + ' ' + st.name + ' redirected to ' + res.redirect + ' (role cannot open it)'); }
    }
    await s.ctx.close();
  }
  console.log('\nstates walked ' + stateCount + ', with problems ' + failCount);
  fs.writeFileSync(path.join(SHOTS, '_walk-result.json'), JSON.stringify(rows, null, 1));
  await browser.close();
})().catch(function (e) { console.error(e); process.exit(1); });
