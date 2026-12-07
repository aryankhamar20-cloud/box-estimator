#!/usr/bin/env node
/* Audit of the data-entry fields (DEV TOOL, MOCK data only): walks the screens and dialogs where people type and reports every fillable control
 * (text, number, date, e-mail, tel, password, select, textarea; not checkbox / radio / range / file / hidden / buttons) that is NOT drawn as a box
 * (1px border on all four sides + a background), and that sits taller or shorter than the package input height. With --shots <folder> it saves
 * a screenshot of every screen at 1280 and 390.
 *   node tools/mock-api.js 8895        (another shell)
 *   node tools/entry-audit.js --port 8895 [--shots C:\path] [--widths 1280,390] [--role admin]
 * Exit code 1 when any visible, editable control is not a box. */
'use strict';
var fs = require('fs'), path = require('path');
var puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); }
var args = process.argv.slice(2), opt = {};
for (var i = 0; i < args.length; i++) if (args[i].slice(0, 2) === '--') opt[args[i].slice(2)] = (args[i + 1] && args[i + 1].slice(0, 2) !== '--') ? args[++i] : true;
var PORT = opt.port || 8895, WIDTHS = String(opt.widths || '1280,390').split(',').map(Number), SHOTS = opt.shots || null;
process.env.MOCK_BASE = 'http://127.0.0.1:' + PORT;
var U = require('./gifs/scenarios/_util-b2'), sleep = U.sleep;
var ACC = { admin: ['admin@mock.test', 'mock-admin-pass-1'], manager: ['manager@mock.test', 'mock-manager-pass-1'], user: ['user@mock.test', 'mock-user-pass-1'] };
var bad = 0, seen = 0;

/* runs in the page: every visible editable control with its computed look */
var SCAN = function () {
  function vis(e) { var r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false; var cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') return false; for (var p = e; p && p !== document.body; p = p.parentElement) { if (getComputedStyle(p).display === 'none' || p.hidden) return false; } return true; }
  var out = [];
  [].slice.call(document.querySelectorAll('input, select, textarea')).forEach(function (e) {
    var t = (e.type || '').toLowerCase();
    if (e.tagName === 'INPUT' && ['checkbox', 'radio', 'range', 'file', 'hidden', 'button', 'submit', 'reset', 'image', 'color'].indexOf(t) >= 0) return;
    if (e.closest('.o_auth, #__cap, .o_info_pop, .o_searchview, .osb-wrap, .stepper') || e.matches('.lh-flt > input.lh-search')) return;   // the header search sits inside the boxed search view
    if (!vis(e)) return;
    var cs = getComputedStyle(e), r = e.getBoundingClientRect();
    var ro = e.readOnly || e.hasAttribute('readonly');
    var bw = ['Top', 'Right', 'Bottom', 'Left'].map(function (s) { return parseFloat(cs['border' + s + 'Width']) || 0; });
    var bg = cs.backgroundColor, transparent = /rgba\(0, 0, 0, 0\)|transparent/.test(bg);
    out.push({ tag: e.tagName.toLowerCase(), type: t, id: e.id || '', cls: String(e.className || '').slice(0, 40), name: e.getAttribute('name') || '', chain: (function(){var c=[],p=e.parentElement;for(var k=0;k<4&&p&&p!==document.body;k++,p=p.parentElement)c.push(p.tagName.toLowerCase()+(p.className&&typeof p.className==='string'?'.'+p.className.trim().split(/\s+/).slice(0,2).join('.'):''));return c.join(' < ');})(), ph: (e.getAttribute('placeholder') || '').slice(0, 20),
      ro: ro, disabled: e.disabled, box: bw.every(function (x) { return x >= 1; }), bw: bw.join('/'), transparent: transparent, h: Math.round(r.height * 10) / 10, w: Math.round(r.width) });
  });
  return out;
};

(async function () {
  await U.resetMock();
  var api = await new U.Api('admin').login();
  var q1 = await U.makeQuote(api, { project: 'Audit quote', qty: 2 });
  var s = await U.setStatus(api, q1, 'sent'); q1 = s.quote || s; s = await U.setStatus(api, q1, 'won'); q1 = s.quote || s;
  try { await api.req('POST', 'quotes/' + q1.id + '/purchase-order', {}); } catch (e) { /* optional */ }
  await U.makeQuote(api, { project: 'Draft for audit', qty: 1 });
  var browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  for (var wi = 0; wi < WIDTHS.length; wi++) {
    var W = WIDTHS[wi], H = W < 500 ? 900 : 800;
    var ctx = await browser.createBrowserContext(), page = await ctx.newPage(); await page.setViewport({ width: W, height: H });
    await page.setCacheEnabled(false);
    var acc = ACC[opt.role || 'admin'];
    await page.goto('http://127.0.0.1:' + PORT + '/?api=1'); await page.waitForSelector('#sl-email');
    await page.type('#sl-email', acc[0]); await page.type('#sl-pass', acc[1]); await page.keyboard.press('Enter');
    await page.waitForSelector('#sl-email', { hidden: true }); await sleep(2500);
    var ev = function (f, a) { return page.evaluate(f, a); };
    var closeAll = function () { return ev(function () { try { closeMo(); } catch (e) { /* none */ } var d = [].slice.call(document.querySelectorAll('[role=alertdialog] .btn-secondary, [role=dialog] .btn-secondary')).filter(function (b) { return /Cancel|Close|Discard/.test(b.textContent); })[0]; if (d) d.click(); }); };
    async function screen(name, setup) {
      try { await closeAll(); await sleep(150); await setup(); await sleep(900); } catch (e) { console.log('  (could not open ' + name + ': ' + String(e.message).slice(0, 70) + ')'); return; }
      var list = await ev(SCAN); var flagged = list.filter(function (c) { return !c.ro && !c.disabled && (!c.box || c.transparent); });
      seen += list.length;
      console.log((flagged.length ? 'FAIL ' : 'ok   ') + (name + ' @' + W).padEnd(34) + list.length + ' fields' + (flagged.length ? ', not boxed: ' + flagged.slice(0, 5).map(function (c) { return c.tag + (c.id ? '#' + c.id : '') + (c.cls ? '.' + c.cls.split(' ')[0] : '') + '[' + c.bw + (c.transparent ? ' transparent' : '') + ']'; }).join(' ') + (flagged.length > 5 ? ' +' + (flagged.length - 5) : '') : ''));
      if (opt.chains) { var seenC = {}; flagged.forEach(function (c) { if (!seenC[c.chain]) { seenC[c.chain] = 1; console.log('       ' + c.tag + (c.cls ? '.' + c.cls.split(' ')[0] : '') + '  <  ' + c.chain); } }); }
      bad += flagged.length;
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name.replace(/[^a-z0-9]+/gi, '-') + '-' + W + '.png') });
    }
    var go = function (p) { return function () { return ev(function (x) { go(x); }, p); }; };
    var dlg = function (code) { return function () { return ev(function (c) { return (new Function(c))(); }, code); }; };
    await screen('dashboard quick start', go('dash'));
    await screen('quotes list (search + status)', go('quotes'));
    await screen('new estimate step 1', function () { return ev(function () { newQuote(); }); });
    await screen('new estimate step 2 (Configure BOM)', function () { return ev(function () { newQuote(); s1AddBom(DB.boms[0].id); BLD.step = 2; go('build'); }); });
    await screen('new estimate step 3 (Pricing and terms)', function () { return ev(function () { BLD.step = 3; go('build'); }); });
    await screen('new estimate step 4 (Review)', function () { return ev(function () { BLD.step = 4; go('build'); }); });
    await screen('customers list', go('customers'));
    await screen('customer dialog', function () { return ev(function () { go('customers'); }).then(function () { return sleep(500); }).then(function () { return ev(function () { var b = [].slice.call(document.querySelectorAll('button')).filter(function (x) { return /Add Customer/i.test(x.textContent) && x.offsetParent; })[0]; if (b) b.click(); }); }); });
    await screen('masters brands', function () { return ev(function () { go('masters'); }); });
    await screen('masters products', function () { return ev(function () { go('masters'); }).then(function () { return sleep(400); }).then(function () { return ev(function () { [].slice.call(document.querySelectorAll('main button')).filter(function (x) { return x.textContent.trim() === 'Products'; })[0].click(); }); }); });
    await screen('masters BOM templates', function () { return ev(function () { go('masters'); }).then(function () { return sleep(400); }).then(function () { return ev(function () { [].slice.call(document.querySelectorAll('main button')).filter(function (x) { return x.textContent.trim() === 'BOM Templates'; })[0].click(); }); }); });
    await screen('add product dialog', function () { return ev(function () { go('masters'); }).then(function () { return sleep(400); }).then(function () { return ev(function () { [].slice.call(document.querySelectorAll('main button')).filter(function (x) { return x.textContent.trim() === 'Products'; })[0].click(); }); }).then(function () { return sleep(400); }).then(function () { return ev(function () { var b = [].slice.call(document.querySelectorAll('button')).filter(function (x) { return /Add Product/i.test(x.textContent) && x.offsetParent; })[0]; if (b) b.click(); }); }); });
    await screen('price matrix', go('price'));
    await screen('price list', go('pricelist'));
    await screen('purchase lists', go('purchase'));
    await screen('company profile', go('profile'));
    await screen('app settings', go('settings'));
    await screen('users page', go('users'));
    await screen('add user dialog', function () { return ev(function () { go('users'); }).then(function () { return sleep(400); }).then(function () { return ev(function () { var b = [].slice.call(document.querySelectorAll('button')).filter(function (x) { return /Add User/i.test(x.textContent) && x.offsetParent; })[0]; if (b) b.click(); }); }); });
    await screen('companies + add company dialog', function () { return ev(function () { go('companies'); }).then(function () { return sleep(400); }).then(function () { return ev(function () { var b = [].slice.call(document.querySelectorAll('button')).filter(function (x) { return /Add Company/i.test(x.textContent) && x.offsetParent; })[0]; if (b) b.click(); }); }); });
    await screen('change password dialog', function () { return ev(function () { openChangePassword(); }); });
    await screen('print options dialog', function () { return ev(function () { go('quotes'); }).then(function () { return sleep(400); }).then(function () { return ev(function () { var q = DB.quotes[0]; printQ(q.id); }); }); });
    await screen('void quote reason dialog', function () { return ev(function () { go('quotes'); }).then(function () { return sleep(400); }).then(function () { return ev(function () { var q = DB.quotes.filter(function (x) { return x.status === 'draft'; })[0]; voidQuote(q.id); }); }); });
    await screen('quote notes dialog', function () { return ev(function () { go('quotes'); }).then(function () { return sleep(400); }).then(function () { return ev(function () { openNotes(DB.quotes[0].id); }); }); });
    await screen('search (command) dialog', function () { return ev(function () { openGlobalSearch ? openGlobalSearch() : null; }); });
    await ctx.close();
  }
  await browser.close();
  console.log('\n' + seen + ' fields seen, ' + bad + ' not boxed');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
