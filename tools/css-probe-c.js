#!/usr/bin/env node
/* Parity probe for the states a plain page walk cannot reach (open menus, switcher, dialogs, toast, palette, forced new-password screen, manual.html).
 * Runs the SAME probe code as the coordinator (read from the package, never copied) at 1280 and 390 px, in a headless Chrome of its own.
 *   node tools/mock-api.js 8883            (another shell; fictional data only)
 *   node tools/css-probe-c.js --port 8883 [--as admin|manager|user] [--states navmenu,company,...] [--widths 1280,390] [--detail] [--shots DIR]
 * --shots writes one 0.5-scale JPEG per state and width into DIR (delete them afterwards). DEV TOOL, never shipped. */
'use strict';
var fs = require('fs');
var puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); }
var CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
var PROBE = fs.readFileSync('C:/My solar/mysolar-ui/dist/parity-probe.js', 'utf8');
var args = process.argv.slice(2), opt = {};
for (var i = 0; i < args.length; i++) if (args[i].slice(0, 2) === '--') opt[args[i].slice(2)] = (args[i + 1] && args[i + 1].slice(0, 2) !== '--') ? args[++i] : true;
var PORT = opt.port || 8883, AS = opt.as || 'admin';
var WIDTHS = String(opt.widths || '1280,390').split(',').map(Number);
var ACC = { admin: ['admin@mock.test', 'mock-admin-pass-1'], manager: ['manager@mock.test', 'mock-manager-pass-1'], user: ['user@mock.test', 'mock-user-pass-1'] }[AS];
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

/* state name -> [page to be on, code that opens it] */
var STATES = {
  home:      ['dash', "oToggleHome()"],
  navmenu:   ['dash', "var b=document.querySelector('.o-menu-btn[data-dd], .o_nav_entry[data-dd]'); if(b) b.click()"],
  search:    ['dash', "openOdooSearch(); var i=document.getElementById('osearchInput'); if(i){i.value='a'; gSearchInput('a');}"],
  recent:    ['dash', "toggleRecentPanel()"],
  help:      ['dash', "document.getElementById('sftr-help-btn').click()"],
  company:   ['dash', "toggleCompanyDropdown()"],
  usermenu:  ['dash', "toggleUserMenu()"],
  palette:   ['dash', "openCmdPal()"],
  activity:  ['dash', "showActivityLog()"],
  shortcuts: ['dash', "showKeyboardShortcuts()"],
  howto:     ['dash', "showHowTo()"],
  quickref:  ['dash', "showQuickRef()"],
  toast:     ['dash', "toastEMS('Saved the estimate','success'); toastEMS('Could not save: check the fields','error'); toastEMS('Heads up','warning'); toastEMS('Deleted','info',0,[{label:'Restore',fn:function(){}}])"],
  ask:       ['dash', "askConfirm('Delete this estimate? This cannot be undone.', {title:'Please confirm', danger:true, okLabel:'Yes, delete'}, function(){})"],
  adduser:   ['users', "openAddUser()"],
  edituser:  ['users', "var r=document.querySelector('#srv-users tr[data-uid]'); if(r) r.click()"],
  resetpw:   ['users', "var r=document.querySelector('#srv-users tr[data-uid]'); if(r) openEditUser(r.dataset.uid); setTimeout(function(){var b=document.querySelector('[onclick*=srvResetPassword]'); if(b) b.click();},400)"],
  changepw:  ['dash', "openChangePassword()"],
  addcompany:['companies', "openAddCompanyForm()"],
  mustchange:['dash', "showMustChange(null)"],
  filters:   ['quotes', "var b=document.querySelector('.osb-btn[id$=\"-dd-btn\"]'); if(b) b.click()"],
  users:     ['users', ""],
  companies: ['companies', ""],
  longco:    ['dash', "var c=COMPANIES&&COMPANIES[0]; if(c){c.name='A very long company name for the narrow screens Private Limited India'; } _updateHeaderUser(); toggleCompanyDropdown()"],
  manual:    ['@manual', ""]
};
var NAMES = (opt.states ? String(opt.states).split(',') : Object.keys(STATES));
var shotN = 0;

(async function () {
  var browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  var page = await browser.newPage();
  var consoleErrors = [];
  page.on('console', function (m) { if (m.type() === 'error' && !/404|drafts\/new|settings\/logo|401/.test(m.text())) consoleErrors.push(m.text().slice(0, 140)); });
  page.on('pageerror', function (e) { consoleErrors.push('pageerror ' + String(e.message).slice(0, 140)); });
  await page.setCacheEnabled(false);
  async function probe(label, w) {
    await page.setViewport({ width: w, height: 900, deviceScaleFactor: 1 });
    await sleep(350);
    var r = JSON.parse(await page.evaluate('(async()=>{return await eval(' + JSON.stringify(PROBE) + ')})()'));
    var off = ['offColors', 'offRadii', 'offShadows', 'offFonts', 'offSizes'].map(function (k) { return k.slice(3, 4).toLowerCase() + ':' + (r[k] ? r[k].length : '?'); }).join(' ');
    var legacy = r.legacy ? Object.keys(r.legacy).filter(function (k) { return r.legacy[k]; }).length : 0;
    console.log((label + ' @' + w).padEnd(24) + (r.verdict || '?').padEnd(6) + ' pkg=' + r.packageLoaded + ' ' + off + ' legacy=' + legacy);
    if (opt.detail && r.verdict !== 'PASS') ['offColors', 'offRadii', 'offShadows', 'offFonts', 'offSizes'].forEach(function (k) { (r[k] || []).slice(0, 4).forEach(function (x) { console.log('      ' + k + ' ' + JSON.stringify(x).slice(0, 170)); }); });
    var hs = await page.evaluate('document.documentElement.scrollWidth > innerWidth + 1');
    var ob = await page.evaluate("(function(){var o=[];document.querySelectorAll('.dropdown-menu[style*=block],.dropdown-menu.show,.dropdown-menu.open,#recent-dd.open,#help-menu.open,.o_switch_company_menu').forEach(function(e){var b=e.getBoundingClientRect();if(b.width&&(b.left<-0.5||b.right>innerWidth+0.5))o.push((e.id||e.className)+' x='+Math.round(b.left)+'..'+Math.round(b.right));});return o;})()");
    if (hs && w <= 400) console.log('      HORIZONTAL SCROLL at ' + w);
    if (ob.length) console.log('      OUTSIDE VIEWPORT ' + ob.join(' | '));
    if (opt.shots) { fs.mkdirSync(opt.shots, { recursive: true }); await page.screenshot({ path: opt.shots + '/' + label + '-' + w + '.jpg', type: 'jpeg', quality: 60, clip: { x: 0, y: 0, width: w, height: Math.min(900, w > 600 ? 640 : 800) } }); shotN++; }
  }
  async function reset() {
    await page.evaluate("(function(){try{['closeMo','closeOdooSearch','closeCmdPal','closeCompanyDropdown','closeHelp','closeNotes','oCloseHome','closeMustChange'].forEach(function(f){if(typeof window[f]==='function'){try{window[f]()}catch(e){}}});var d=document.querySelector('.ask-ov');if(d)d.remove();var t=document.getElementById('toast-container');if(t)t.innerHTML='';}catch(e){}})()");
    await page.keyboard.press('Escape'); await sleep(150);
  }
  await page.goto('http://127.0.0.1:' + PORT + '/?api=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#sl-email', { timeout: 30000 });
  await page.type('#sl-email', ACC[0]); await page.type('#sl-pass', ACC[1]); await page.keyboard.press('Enter');
  await page.waitForSelector('#sl-email', { hidden: true, timeout: 30000 }); await sleep(2500);
  var onPage = '';
  for (var n of NAMES) {
    var st = STATES[n]; if (!st) { console.log(n + ' unknown'); continue; }
    if (st[0] === '@manual') {
      var mp = await browser.newPage(); await mp.setCacheEnabled(false);
      for (var w0 of WIDTHS) {
        await mp.setViewport({ width: w0, height: 900 }); await mp.goto('http://127.0.0.1:' + PORT + '/manual.html', { waitUntil: 'load' }); await sleep(600);
        var rm = JSON.parse(await mp.evaluate('(async()=>{return await eval(' + JSON.stringify(PROBE) + ')})()'));
        var offm = ['offColors', 'offRadii', 'offShadows', 'offFonts', 'offSizes'].map(function (k) { return k.slice(3, 4).toLowerCase() + ':' + (rm[k] ? rm[k].length : '?'); }).join(' ');
        console.log(('manual @' + w0).padEnd(24) + (rm.verdict || '?').padEnd(6) + ' pkg=' + rm.packageLoaded + ' ' + offm);
        if (opt.detail && rm.verdict !== 'PASS') ['offColors', 'offRadii', 'offShadows', 'offFonts', 'offSizes'].forEach(function (k) { (rm[k] || []).slice(0, 4).forEach(function (x) { console.log('      ' + k + ' ' + JSON.stringify(x).slice(0, 170)); }); });
        if (opt.shots) { fs.mkdirSync(opt.shots, { recursive: true }); await mp.screenshot({ path: opt.shots + '/manual-' + w0 + '.jpg', type: 'jpeg', quality: 60, clip: { x: 0, y: 0, width: w0, height: 640 } }); }
      }
      await mp.close(); continue;
    }
    await reset();
    if (st[0] !== onPage) { await page.evaluate(function (pg) { go(pg); }, st[0]); onPage = st[0]; await sleep(1100); }
    for (var w of WIDTHS) {
      await page.setViewport({ width: w, height: 900 }); await sleep(250);
      await reset();
      if (st[1]) { try { await page.evaluate(st[1]); } catch (e) { console.log(n + ' open failed: ' + e.message.slice(0, 100)); } await sleep(700); }
      await probe(n, w);
    }
    await reset();
  }
  console.log('console errors: ' + consoleErrors.length + (consoleErrors.length ? ' ' + JSON.stringify(consoleErrors.slice(0, 4)) : ''));
  await browser.close();
})().catch(function (e) { console.error(e); process.exit(1); });
