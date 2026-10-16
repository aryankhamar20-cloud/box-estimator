/* Steps for tools/info-coverage.js, agent C screens: sign-in, forced new-password dialog, name menu, Change password, Users (+ dialogs), Companies (+ dialogs),
 * Company Profile, App Settings, Activity log, Help dialogs, command palette, global search, company switcher.
 *   node tools/info-coverage.js --port 8853 --as admin --steps tools/info-coverage-c.js
 * Dev tool, fictional mock data only. Every state is opened by the app's own functions and closed again. */
'use strict';
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

module.exports = async function (page, visit) {
  var ev = function (fn, a) { return page.evaluate(fn, a).catch(function () { return null; }); };
  async function closeAll() {
    await ev(function () {
      try { if (typeof closeMo === 'function') closeMo(); } catch (e) {}
      try { if (typeof closeCmdPal === 'function') closeCmdPal(); } catch (e) {}
      try { if (typeof closeOdooSearch === 'function') closeOdooSearch(); } catch (e) {}
      try { document.querySelectorAll('.dd-menu.open, .open').forEach(function (x) { if (x.id === 'user-menu' || x.id === 'co-dd' || x.id === 'help-menu') x.classList.remove('open'); }); } catch (e) {}
    });
  }
  async function state(name, fn, arg) { await closeAll(); await ev(fn, arg); await visit(name); }

  var role = await ev(function () { return (window.CURRENT_USER && CURRENT_USER.role) || ''; });

  // menus and small dialogs reachable by everybody
  await state('name menu', function () { toggleUserMenu(); });
  await state('help menu', function () { toggleHelp({ stopPropagation: function () {}, preventDefault: function () {} }); });
  await state('company switcher', function () { toggleCompanyDropdown(); });
  await closeAll();
  await state('change password', function () { openChangePassword(); });
  await state('how to use (documentation)', function () { showHowTo(); });
  await state('keyboard shortcuts', function () { showKeyboardShortcuts(); });
  await state('quick reference', function () { showQuickRef(); });
  await state('activity log', function () { showActivityLog(); });
  await sleep(600);
  await visit('activity log (loaded)');
  await state('command palette', function () { openCmdPal(); });
  await state('global search', function () { openOdooSearch(); });
  await closeAll();

  // the Odoo-style search bar of Invoices / Purchase: its Filters / Sort By menu opens when the input has focus
  for (var pg of ['invoices', 'purchase']) {
    await ev(function (x) { go(x); }, pg); await sleep(800);
    await ev(function () { var i = document.querySelector('.osb-wrap input'); if (i) i.focus(); });
    await visit(pg + ': search bar menu');
    await ev(function () { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  }

  if (role === 'admin') {
    // Users page and its dialogs
    await ev(function () { go('users'); }); await sleep(900);
    await state('users: add user', function () { openAddUser(); });
    var ids = await ev(function () {
      var rows = [].slice.call(document.querySelectorAll('#srv-users tr[data-uid]')), self = null, other = null;
      rows.forEach(function (r) { if (r.querySelector('.tag')) self = self || r.dataset.uid; else other = other || r.dataset.uid; });
      return { self: self, other: other };
    }) || {};
    await state('users: edit user (other)', function (u) { openEditUser(u.other); }, ids);
    await state('users: reset password', function (u) { srvResetPassword(u.other); }, ids);
    await state('users: edit user (self)', function (u) { openEditUser(u.self); }, ids);
    await closeAll();
    await ev(function () {
      openAddUser();
      document.getElementById('ua-email').value = 'steps.' + Date.now() + '@mock.test';
      document.getElementById('ua-name').value = 'Steps Person';
      moOk();
    });
    await sleep(900); await visit('users: one-time password (mock user created)');
    // Companies
    await ev(function () { go('companies'); }); await sleep(900);
    await visit('companies (loaded)');
    await state('companies: add company', function () { openAddCompanyForm(); });
    await state('companies: rename', function () { var c = COMPANIES[0]; openEditCompany(c.id); });
    // Profile / settings again after the async data arrived
    await closeAll();
    await ev(function () { go('profile'); }); await sleep(900); await visit('profile (loaded)');
    await ev(function () { go('settings'); }); await sleep(900); await visit('settings (loaded)');
  }

  // the screens that exist only before sign-in (the page behind them is hidden by the app itself)
  await closeAll();
  await state('sign-in screen', function () { showServerLogin(''); });
  await ev(function () { var l = document.getElementById('login-screen'); if (l) l.style.display = 'none'; var a = document.getElementById('app'); if (a) a.style.display = ''; document.body.classList.remove('o-login-open'); });
  await state('forced new password', function () { showMustChange(function () {}, function () {}); });
  await ev(function () { closeMustChange(false); var a = document.getElementById('app'); if (a) a.style.display = ''; });
};
