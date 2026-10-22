#!/usr/bin/env node
/* QA: replays claims of the written demo texts (docs/assets/gifs/*.md) by hand against the real app on the mock, and prints PASS / FAIL for each claim.
   node tools/qa-replay.js [--port 8873]   (re-seeds nothing; run after node tools/qa-seed.js)    DEV TOOL, fictional data only. */
'use strict';
var L = require('./qa-ux-lib');
var args = process.argv.slice(2), opt = {};
for (var i = 0; i < args.length; i++) { if (args[i].slice(0, 2) === '--') { opt[args[i].slice(2)] = (args[i + 1] && args[i + 1].slice(0, 2) !== '--') ? args[++i] : true; } }
var PORT = +(opt.port || 8873), sleep = L.sleep;
var pass = 0, fail = 0;
function check(n, ok, extra) { console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (extra ? '  ' + extra : '')); if (ok) pass++; else fail++; }
var T = function (p, sel) { return p.evaluate(function (s) { return [].map.call(document.querySelectorAll(s), function (e) { return e.innerText.replace(/\s+/g, ' ').trim(); }); }, sel); };
var has = function (arr, re) { return arr.some(function (x) { return re.test(x); }); };
async function clickText(p, sel, re) { return p.evaluate(function (s, src) { var r = new RegExp(src, 'i'); var b = [].slice.call(document.querySelectorAll(s)).filter(function (x) { return r.test(x.innerText || x.getAttribute('aria-label') || ''); })[0]; if (b) { b.click(); return true; } return false; }, sel, re.source); }
async function toasts(p) { return p.evaluate(function () { return [].map.call(document.querySelectorAll('#toast-container > *'), function (e) { return e.innerText.replace(/\s+/g, ' ').trim(); }); }); }

(async function () {
  var browser = await L.launch();

  /* ---------- ch2-name-menu-and-password (admin, manager, user) ---------- */
  for (var role of ['admin', 'manager', 'user']) {
    var s = await L.open(browser, { width: 1280, as: role, port: PORT }); var p = s.page;
    await p.evaluate(function () { toggleUserMenu(); }); await sleep(200);
    var items = await T(p, '#user-menu .dropdown-item, #user-menu a');
    var head = (await T(p, '#user-menu .um-head'))[0] || '';
    console.log('INFO  ' + role + ' name menu: ' + head + ' | ' + items.join(' | '));
    check(role + ': menu head shows name, role and e-mail', /@mock\.test/.test(head) && new RegExp(role, 'i').test(head), head);
    check(role + ': first item is "Demo & instructions", last is "Sign out"', /^Demo & instructions/.test(items[0]) && /Sign out/.test(items[items.length - 1]), items[0] + ' ... ' + items[items.length - 1]);
    check(role + ': "My company" and "Preferences" ' + (role === 'admin' ? 'are shown' : 'are not shown'), (has(items, /^My company/) && has(items, /^Preferences/)) === (role === 'admin'), items.join(','));
    check(role + ': Dark mode / Light mode toggles', await (async function () { var a = has(items, /^Dark mode/); await clickText(p, '#user-menu .dropdown-item', /Dark mode/); await sleep(300); await p.evaluate(function () { toggleUserMenu(); }); var after = await T(p, '#user-menu .dropdown-item'); await clickText(p, '#user-menu .dropdown-item', /Light mode/); await sleep(200); return a && has(after, /^Light mode/); })());
    // menus
    var menus = await T(p, '#o-menu .o_nav_entry'); var dd = await p.evaluate(function () { return [].map.call(document.querySelectorAll('#o-menu .dropdown-item'), function (e) { return e.textContent.trim().replace(/\s+/g, ' '); }); });
    var menuHidden = await p.evaluate(function () { return [].map.call(document.querySelectorAll('#o-menu .dropdown'), function (e) { return (e.querySelector('.o_nav_entry').textContent.trim().split(' ')[0]) + (getComputedStyle(e).display === 'none' ? ':hidden' : ''); }); });
    console.log('INFO  ' + role + ' top menu: ' + menuHidden.join(', ') + ' | items: ' + dd.join(', '));
    if (role === 'user') {
      var vis = menuHidden.filter(function (x) { return !/hidden/.test(x); });
      check('user (ch4 step 15, ch7 step 17): no Purchase, Products or Configuration menu; Sales has Customers only', !has(vis, /Purchase|Products|Configuration/) && has(vis, /Sales/), vis.join(','));
    }
    if (role === 'admin') {
      await p.evaluate(function () { toggleUserMenu(); }); await sleep(150);
      await clickText(p, '#user-menu .dropdown-item', /Change password/); await sleep(500);
      var lab = await T(p, '#mo-b label, #mo .mo-field-lbl'); var btns = await T(p, '#mo-f button');
      console.log('INFO  change password labels: ' + lab.join(' | ') + ' ; footer: ' + btns.join(' | ') + ' ; title: ' + (await T(p, '#mo-h')).join(''));
      check('Change password has Current / New / Repeat new password (+ Discard, Save)', has(lab, /^Current password/) && has(lab, /^New password/) && has(lab, /^Repeat new password/) && has(btns, /Discard/) && has(btns, /Save/));
      var note = await T(p, '#mo-b'); check('the window says it is the same password as MySolar 360', /MySolar 360/.test(note.join(' ')), note.join(' ').slice(0, 200));
      await p.evaluate(function () { document.getElementById('cp-cur') && (document.getElementById('cp-cur').value = 'wrong-password-1'); });
      var ids = await p.evaluate(function () { return [].map.call(document.querySelectorAll('#mo-b input'), function (i) { return i.id; }); });
      console.log('INFO  inputs: ' + ids.join(','));
      // mismatch
      async function fill(cur, nw, rep) { await p.evaluate(function (a) { var e = document.querySelectorAll('#mo-b input'); [].forEach.call(e, function (i, k) { i.value = a[k] === undefined ? '' : a[k]; i.dispatchEvent(new Event('input', { bubbles: true })); }); }, [cur, nw, rep]); await clickText(p, '#mo-f button', /Save/); await sleep(900); return (await T(p, '#mo-b')).join(' ') + ' || toasts: ' + (await toasts(p)).join(' ; '); }
      var r1 = await fill('mock-admin-pass-1', 'brand-new-pass-77', 'different-pass-88');
      check('mismatching new passwords: the app says they do not match', /do not match|does not match|not the same/i.test(r1), r1.slice(-160));
      var r2 = await fill('mock-admin-pass-1', 'mock-admin-pass-1', 'mock-admin-pass-1');
      check('new password equal to the current one: the app says it must be different', /different/i.test(r2), r2.slice(-160));
      var r3 = await fill('mock-admin-pass-1', 'short', 'short');
      check('a 5-character password is refused with the 8 to 72 rule', /8/.test(r3) && /72|least/.test(r3), r3.slice(-160));
      var r4 = await fill('wrong-current-pw-x', 'brand-new-pass-77', 'brand-new-pass-77');
      check('wrong current password: "The current password is not correct."', /current password is not correct/i.test(r4), r4.slice(-160));
      await clickText(p, '#mo-f button', /Discard/); await sleep(300);
      check('Discard closes the window', !(await p.evaluate(function () { return document.getElementById('mo').classList.contains('on'); })));
      await p.evaluate(function () { toggleUserMenu(); }); await clickText(p, '#user-menu .dropdown-item', /Sign out/); await sleep(1200);
      check('Sign out shows the sign-in screen', !!(await p.$('#sl-email')) && (await p.evaluate(function () { return document.getElementById('sl-email').getBoundingClientRect().width > 0; })));
    }
    await s.ctx.close();
  }

  /* ---------- ch4 customers ---------- */
  var s2 = await L.open(browser, { width: 1280, as: 'admin', port: PORT }); var q = s2.page;
  await q.evaluate(function () { go('customers'); }); await sleep(900);
  var tiles = await T(q, '.kpi, .kpi-l, .stat-l'); console.log('INFO  customers tiles: ' + tiles.join(' | ').slice(0, 300));
  check('ch4 step 2: tiles All Customers, Installers, With Documents, With Pricelist', has(tiles, /All Customers/i) && has(tiles, /Installers/i) && has(tiles, /With Documents/i) && has(tiles, /With Pricelist/i));
  var ths = await T(q, '#cnt thead th'); console.log('INFO  customers columns: ' + ths.join(' | '));
  check('ch4 step 2: columns name/firm, phone, city/state, GSTIN, rating, quotes, docs', has(ths, /Name/i) && has(ths, /Phone/i) && has(ths, /City/i) && has(ths, /GSTIN/i) && has(ths, /Rating/i) && has(ths, /Quotes/i) && has(ths, /Docs/i));
  var rowBtns = await q.evaluate(function () { var r = document.querySelector('#cnt tbody tr'); return [].map.call(r.querySelectorAll('button'), function (b) { return (b.innerText || b.getAttribute('aria-label') || b.title || '').trim(); }); });
  console.log('INFO  row buttons: ' + rowBtns.join(' | '));
  check('ch4 step 2: row buttons Quote, Edit and a round archive button', has(rowBtns, /^Quote/) && has(rowBtns, /Edit/) && has(rowBtns, /rchive/));
  var addPos = await q.evaluate(function () { var b = [].slice.call(document.querySelectorAll('button')).filter(function (x) { return /Add Customer/.test(x.innerText); })[0]; var r = b.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), vw: innerWidth, cls: b.className }; });
  check('ch4 step 3: the purple Add Customer button is "at the top left" (as written)', addPos.left < addPos.vw / 2, JSON.stringify(addPos));
  await clickText(q, 'button', /Add Customer/); await sleep(700);
  var tabs = await T(q, '#mo [role=tab], #mo .cw-tab, #mo .tabs button'); console.log('INFO  customer dialog tabs: ' + tabs.join(' | ') + ' title: ' + (await T(q, '#mo-h')).join(''));
  check('ch4 step 3: window "New customer" with tabs General, Business, Documents, Pricelist', /New customer/i.test((await T(q, '#mo-h')).join('')) && has(tabs, /General/) && has(tabs, /Business/) && has(tabs, /Documents/) && has(tabs, /Pricelist/));
  var gl = await T(q, '#mo-b label, #mo-b .mo-field-lbl, #mo-b .lbl, #mo-b .flbl'); console.log('INFO  general labels: ' + gl.join(' | '));
  check('ch4 step 4: labels Contact Name, Firm / Company, Mobile, Email', has(gl, /Contact Name/) && has(gl, /Firm \/ Company/) && has(gl, /Mobile/) && has(gl, /Email/));
  await clickText(q, '#mo [role=tab], #mo .cw-tab, #mo .tabs button', /Business/); await sleep(300);
  var bl = await T(q, '#mo-b label, #mo-b .mo-field-lbl, #mo-b .lbl, #mo-b .flbl'); console.log('INFO  business labels: ' + bl.join(' | '));
  for (var w of ['Customer Type', 'Industry', 'GSTIN', 'GST Type', 'PAN', 'Payment Terms', 'Credit Limit', 'Rating', 'Priority', 'Lead Source', 'Tags', 'Salesperson', 'Notes']) check('ch4 step 6: Business tab has "' + w + '"', has(bl, new RegExp('^' + w.replace(/[()]/g, '\\$&'))));
  var foot = await T(q, '#mo-f button'); console.log('INFO  footer buttons: ' + foot.join(' | '));
  check('ch4 step 7: footer has Add customer', has(foot, /Add customer/i), foot.join(','));
  await q.evaluate(function () { closeMo(); }); await sleep(200);
  check('ch4 step 8: search placeholder "Search name, firm, phone, city, GSTIN..."', await q.evaluate(function () { var i = document.querySelector('#cnt input[type=search], #cnt input[placeholder^="Search"]'); return !!i && /Search name, firm, phone, city, GSTIN/.test(i.placeholder); }), await q.evaluate(function () { var i = document.querySelector('#cnt input[type=search], #cnt input[placeholder^="Search"]'); return i ? i.placeholder : 'none'; }));
  await clickText(q, '#cnt tbody button', /Edit/); await sleep(900);
  var tabs2 = await T(q, '#mo [role=tab], #mo .cw-tab, #mo .tabs button');
  check('ch4 step 9: Edit opens "Edit customer"', /Edit customer/i.test((await T(q, '#mo-h')).join('')), (await T(q, '#mo-h')).join(''));
  await clickText(q, '#mo [role=tab], #mo .cw-tab, #mo .tabs button', /Documents/); await sleep(500);
  var docs = (await T(q, '#mo-b')).join(' '); check('ch4 step 10: a new customer says "No documents attached yet."', /No documents attached yet/.test(docs), docs.slice(0, 150));
  var dl = await T(q, '#mo-b label, #mo-b .mo-field-lbl, #mo-b .lbl, #mo-b button'); console.log('INFO  documents tab: ' + dl.join(' | ').slice(0, 300));
  check('ch4 step 11: Type, Name, Choose File, Attach, and the 5 MB limit', has(dl, /^Type/) && has(dl, /^Name/) && has(dl, /Choose File|Choose file/i) && has(dl, /Attach/) && /5 MB/.test(docs));
  var foot2 = await T(q, '#mo-f button'); console.log('INFO  edit footer: ' + foot2.join(' | '));
  check('ch4 step 13: footer has Cancel and Save changes', has(foot2, /Cancel/) && has(foot2, /Save changes/), foot2.join(','));
  await s2.ctx.close();

  /* ---------- ch6 invoices (admin) ---------- */
  var s3 = await L.open(browser, { width: 1280, as: 'admin', port: PORT }); var v = s3.page;
  await v.evaluate(function () { go('quotes'); }); await sleep(900);
  var rowIc = await v.evaluate(function () { return [].map.call(document.querySelectorAll('tr[data-qid="3"] [aria-label]'), function (b) { return b.getAttribute('aria-label'); }); });
  console.log('INFO  actions of the won/invoiced quote 3: ' + rowIc.join(' | '));
  await v.evaluate(function () { go('invoices'); }); await sleep(900);
  var cards = await T(v, '.kpi, .kpi-l, .stat-l'); var tabsI = await T(v, '#cnt button');
  console.log('INFO  invoice cards: ' + cards.join(' | ').slice(0, 250) + ' ; chips: ' + tabsI.join(' | ').slice(0, 300));
  check('ch6 step 3: cards Total Invoices, Pending, Received, Overdue', has(cards, /Total Invoices/i) && has(cards, /Pending/i) && has(cards, /Received/i) && has(cards, /Overdue/i));
  check('ch6 step 3: tabs All, Unpaid, Partial, Paid, Overdue', has(tabsI, /^All/) && has(tabsI, /^Unpaid/) && has(tabsI, /^Partial/) && has(tabsI, /^Paid/) && has(tabsI, /^Overdue/));
  await v.evaluate(function () { openInvoice(1); }); await sleep(900);
  var box = (await T(v, '#mo-b')).join(' '); console.log('INFO  invoice dialog: ' + box.slice(0, 500));
  check('ch6 step 5: Due date, Invoice amount, Received, Balance shown', /Due date/i.test(box) && /Invoice amount/i.test(box) && /Received/i.test(box) && /Balance/i.test(box));
  var amt = await v.evaluate(function () { var a = document.getElementById('pay-amt'); return a ? a.value : null; });
  console.log('INFO  Add payment amount default: ' + amt);
  var lab6 = await T(v, '#mo-b label, #mo-b .pay-form > .fw6'); console.log('INFO  payment form: ' + lab6.join(' | '));
  check('ch6 step 6/7: Add payment form: Amount, Date, Mode, Note', has(lab6, /Amount/) && has(lab6, /Date/) && has(lab6, /Mode/) && has(lab6, /Note/), lab6.join(','));
  var modes = await v.evaluate(function () { var m = document.getElementById('pay-mode'); return m ? [].map.call(m.options, function (o) { return o.text; }) : null; });
  check('ch6 step 7: modes Cash, UPI, Bank Transfer, Cheque, Card, Other', !!modes && ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card', 'Other'].every(function (x) { return modes.indexOf(x) >= 0; }), JSON.stringify(modes));
  await v.evaluate(function () { document.getElementById('pay-amt').value = '99999'; }); await clickText(v, '#mo-b button', /Add payment/); await sleep(700);
  var tt = (await toasts(v)).join(' ; '); var bodyT = (await T(v, '#mo-b')).join(' ');
  check('ch6 step 10: paying too much says "Payment is more than the balance"', /more than the balance/i.test(tt + ' ' + bodyT), tt);
  var rev = await v.evaluate(function () { return !!document.querySelector('#mo-b button[aria-label="Reverse payment"]'); });
  check('ch6 step 12: a payment line has a Reverse button', rev);
  await v.evaluate(function () { closeMo(); });
  await s3.ctx.close();

  /* ---------- ch7 users ---------- */
  var s4 = await L.open(browser, { width: 1280, as: 'admin', port: PORT }); var u = s4.page;
  await u.evaluate(function () { go('users'); }); await sleep(900);
  var th4 = await T(u, '#cnt thead th'); var rows4 = await T(u, '#cnt tbody tr');
  console.log('INFO  users columns: ' + th4.join(' | ') + ' ; row0: ' + (rows4[0] || '').slice(0, 200));
  check('ch7 step 2: columns Role, Companies, Status; own row says You', has(th4, /Role/) && has(th4, /Companies/) && has(th4, /Status/) && has(rows4, /\bYou\b/), th4.join(','));
  var addB = await u.evaluate(function () { var b = [].slice.call(document.querySelectorAll('button')).filter(function (x) { return /Add User/i.test(x.innerText); })[0]; return b ? { cls: b.className, right: Math.round(b.getBoundingClientRect().right), vw: innerWidth, text: b.innerText } : null; });
  check('ch7 step 3: the purple "Add User" button is at the top right', !!addB && /btn-primary/.test(addB.cls) && addB.right > addB.vw * 0.6, JSON.stringify(addB));
  await clickText(u, 'button', /Add User/); await sleep(800);
  var ul = await T(u, '#mo-b label, #mo-b .mo-field-lbl'); var roleOpts = await u.evaluate(function () { var r = document.querySelector('#mo-b select'); return r ? [].map.call(r.options, function (o) { return o.text.trim(); }) : null; });
  console.log('INFO  add-user labels: ' + ul.join(' | ') + ' ; roles: ' + JSON.stringify(roleOpts) + ' ; footer: ' + (await T(u, '#mo-f button')).join('|'));
  check('ch7 step 5: roles "Admin: full access", "Manager: no users or companies", "User: view and quote only"', !!roleOpts && has(roleOpts, /^Admin.*full access/) && has(roleOpts, /^Manager.*no users or companies/) && has(roleOpts, /^User.*view and quote only/), JSON.stringify(roleOpts));
  var pw = await u.evaluate(function () { var p = document.getElementById('ua-pw'); return p ? p.value.length : -1; });
  check('ch7 step 7: a random temporary password is already filled in', pw >= 12, 'length ' + pw);
  check('ch7 step 8: footer button "Add user"', has(await T(u, '#mo-f button'), /Add user/));
  // create a user and read the hand-over window
  await u.evaluate(function () { var e = document.getElementById('ua-email'); e.value = 'qa.replay@mock.test'; var n = document.getElementById('ua-name'); n.value = 'QA Replay'; });
  await clickText(u, '#mo-f button', /Add user/); await sleep(1500);
  var after = (await T(u, '#mo')).join(' '); var fb = await T(u, '#mo-f button, #mo-b button');
  console.log('INFO  after Add user: ' + after.slice(0, 300) + ' | buttons ' + fb.join('|'));
  check('ch7 step 9: the password is shown once with "Copy password" and "Done"', has(fb, /Copy password/) && has(fb, /Done/), fb.join(','));
  await clickText(u, '#mo-f button, #mo-b button', /Done/); await sleep(500);
  var rowTxt = (await T(u, '#cnt tbody tr')).join(' || '); check('ch7 step 10: the new person is in the list', /QA Replay/.test(rowTxt));
  var rowBtn = await u.evaluate(function () { var r = [].slice.call(document.querySelectorAll('#cnt tbody tr')).filter(function (x) { return /QA Replay/.test(x.innerText); })[0]; return r ? [].map.call(r.querySelectorAll('button'), function (b) { return b.innerText.trim() || b.getAttribute('aria-label'); }) : []; });
  console.log('INFO  row buttons: ' + rowBtn.join(' | '));
  check('ch7 steps 10-13: Edit button on the row', has(rowBtn, /Edit/), rowBtn.join(','));
  await u.evaluate(function () { var r = [].slice.call(document.querySelectorAll('#cnt tbody tr')).filter(function (x) { return /QA Replay/.test(x.innerText); })[0]; [].slice.call(r.querySelectorAll('button')).filter(function (b) { return /Edit/.test(b.innerText); })[0].click(); }); await sleep(1500);
  var eb = await T(u, '#mo-b button, #mo-f button'); console.log('INFO  edit user buttons: ' + eb.join(' | '));
  check('ch7 steps 11-13: Edit window has Save, Reset password, Deactivate', has(eb, /Save/) && has(eb, /Reset password/) && has(eb, /Deactivate/), eb.join(','));
  await u.evaluate(function () { closeMo(); });
  await s4.ctx.close();

  /* ---------- ch7 forced new password screen as the new person ---------- */
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  await browser.close();
})().catch(function (e) { console.error(e); process.exit(1); });
