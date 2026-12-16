#!/usr/bin/env node
/* Per-box access in the browser (docs/PER_BOX_ACCESS.md). The SERVER decides; the page only hides what the server would refuse.
   Plain Node:   node tests/per-box-ui.test.js
   Covered: Store keeps the server's box list (Store.has: no list = no restriction), the header X-Access-Changed fires 'accesschanged', a 403 fires
   'forbidden'; _userCan('price.edit') / _pageAllowed follow the list (menu entries and pages disappear, nothing changes without a list or in
   local mode); session.js re-reads the permissions on both events and leaves a page that is no longer allowed. */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var ROOT = path.join(__dirname, '..');
var Store = require('../js/store.js');
var pass = 0, failed = [];
var chain = Promise.resolve();   /* one after the other: the Store is shared */
function t(name, fn) { chain = chain.then(function () { return fn(); }).then(function () { pass++; }, function (e) { failed.push(name + ': ' + (e && e.message)); }); return chain; }
function ok(c, m) { if (!c) throw new Error(m || 'assertion failed'); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'not equal') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); }

/* ── the real functions of js/app.js, cut out by name and run against a stub session ── */
var appSrc = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
function cut(from, to) { var a = appSrc.indexOf(from), b = appSrc.indexOf(to, a); if (a < 0 || b < 0) throw new Error('cannot find ' + from); return appSrc.slice(a, b); }
var code = cut('function _userCan(action) {', '/* Server mode: nothing of the company') + '\n' + cut('var MASTERS_PAGES', 'function _needPage(pg)');
var SalesUtils = require('../js/sales-utils.js');
function ctx(user, perms) {
  var c = { CURRENT_USER: user, SalesUtils: SalesUtils, Store: { session: perms === undefined ? null : { perms: perms } } };
  vm.createContext(c); vm.runInContext(code, c);
  return c;
}
var NINE = { admin: ['view', 'quote', 'view_cost', 'edit_masters', 'delete_masters', 'manage_users', 'delete_company', 'edit_profile', 'sales_admin'], manager: ['view', 'quote', 'view_cost', 'edit_masters', 'sales_admin'], user: ['view', 'quote'] };
function server(role, nine) { return { id: 'u', role: role, server: true, permissions: nine || NINE[role] }; }
var PAGES = ['dash', 'quotes', 'customers', 'purchase', 'masters', 'boms', 'kits', 'pricelist', 'price', 'activity', 'profile', 'companies', 'users', 'settings'];
function pages(c) { return PAGES.filter(function (p) { return c._pageAllowed(p); }); }

var jobs = [];
jobs.push(t('no box list from the server: every page and code behaves as before (the nine codes decide)', function () {
  ['admin', 'manager', 'user'].forEach(function (role) {
    var plain = ctx(server(role)), withNull = ctx(server(role), null);
    eq(pages(withNull), pages(plain), role + ': same pages with and without a null list');
    ok(withNull._userCan('price.edit') && withNull._userCan('quote.restore'), role + ': a box code is not refused without a list');
  });
  ok(ctx(server('manager'))._pageAllowed('pricelist'), 'manager opens Product Manager');
  ok(!ctx(server('user'))._pageAllowed('pricelist'), 'user does not');
}));

jobs.push(t('a role-default list (what the server sends when nothing is ticked per box) changes nothing either', function () {
  var mgr = ['quote.view', 'quote.edit', 'quote.send', 'quote.decide', 'quote.void', 'quote.reprice', 'quote.note', 'customer.view', 'customer.edit', 'customer.remove', 'cost.view', 'price.edit', 'master.edit', 'master.delete', 'bom.edit', 'kit.edit', 'pricelist.edit', 'po.view', 'po.manage', 'dash.view', 'activity.view', 'export.list'];
  var a = ctx(server('manager'), mgr), b = ctx(server('manager'));
  eq(pages(a), pages(b), 'manager: same pages');
}));

jobs.push(t('boxes narrow: an admin with few boxes loses the pages and the price column he has no box for', function () {
  var c = ctx(server('admin', ['view', 'quote', 'edit_profile']), ['quote.view', 'quote.edit', 'customer.view', 'company.profile']);
  eq(pages(c), ['quotes', 'customers', 'profile'].filter(function (p) { return c._pageAllowed(p); }), 'consistent');
  ok(c._pageAllowed('quotes') && c._pageAllowed('customers') && c._pageAllowed('profile'), 'quotes, customers, profile stay');
  ok(!c._pageAllowed('dash') && !c._pageAllowed('purchase') && !c._pageAllowed('activity') && !c._pageAllowed('companies') && !c._pageAllowed('masters'), 'dashboard, orders, activity, companies, masters are gone');
  ok(!c._userCan('price.edit') && !c._userCan('quote.restore') && c._userCan('quote.edit'), 'box codes follow the list');
}));

jobs.push(t('price editing needs the price.edit box on top of view_cost + edit_masters', function () {
  var nine = ['view', 'quote', 'view_cost', 'edit_masters'];
  var src = cut('function _userCan(action) {', '/* Server mode') ;
  ok(appSrc.indexOf("_userCan('view_cost') && _userCan('edit_masters') && _userCan('price.edit')") > 0, 'the price-column rule carries the box');
  ok(ctx(server('manager', nine), ['cost.view', 'master.edit', 'price.edit'])._userCan('price.edit'), 'ticked');
  ok(!ctx(server('manager', nine), ['cost.view', 'master.edit'])._userCan('price.edit'), 'not ticked');
}));

jobs.push(t('status moves the boxes forbid are hidden / greyed out in the quote record bar', function () {
  ok(/_userCan\('quote\.void'\)\) \? ic\('void', 'Void quote', 'voidQuote/.test(appSrc), 'Void button needs quote.void');
  ok(/_userCan\('quote\.restore'\)\) \? act\('restoreQuote/.test(appSrc), 'Restore needs quote.restore');
  ok(/_userCan\('quote\.send'\)\) \? act\('closeMo\(\);sendMyDraft/.test(appSrc), 'Send my draft needs quote.send');
  ok(/_userCan\('po\.manage'\)\) \? act\('closeMo\(\);genPur/.test(appSrc), 'Product order needs po.manage');
  ok(/stBox\(s\)\?'':' disabled'/.test(appSrc), 'a status option the boxes forbid is disabled');
}));

jobs.push(t('local mode (no server) ignores box codes', function () {
  var c = ctx({ id: 'u', role: 'user' }, ['quote.view']);
  ok(c._userCan('price.edit') === true, 'a box code is not a role matter in local mode');
}));

/* ── the Store: box list, header signal, 403 signal ── */
function resp(status, body, headers) {
  var h = headers || {};
  return Promise.resolve({ ok: status < 400, status: status, headers: { get: function (k) { return h[String(k).toLowerCase()] || null; } }, text: function () { return Promise.resolve(JSON.stringify(body)); } });
}
function storeWith(answers) {
  Store.reset();
  var n = 0, f = function () { var a = answers[Math.min(n++, answers.length - 1)]; return resp(a.status, a.body, a.headers); };
  Store.init({ mode: 'server', apiBase: '/api', fetch: f, retryDelay: 0, getTimeout: 2000, writeTimeout: 2000 });
}
var ME = function (perms) { return { id: 'u1', email: 'a@b.c', full_name: 'A', role: 'manager', can_see_cost: true, permissions: ['view', 'quote'], perms: perms, active_company_id: 1, csrf_token: 'x'.repeat(40) }; };

jobs.push(t('Store.has: the server list decides, no list = no restriction; a new list replaces the old one', function () {
  storeWith([{ status: 200, body: ME(['quote.view', 'cost.view']) }, { status: 200, body: ME(['quote.view']) }, { status: 200, body: { id: 'u1', role: 'user', permissions: ['view'] } }]);
  return Store.me().then(function () {
    ok(Store.has('cost.view') && !Store.has('price.edit'), 'list read');
    eq(Store.session.perms, ['quote.view', 'cost.view'], 'kept');
    return Store.me();
  }).then(function () { ok(!Store.has('cost.view'), 'second answer replaced the first'); return Store.me(); })
    .then(function () { ok(Store.session.perms === null && Store.has('anything'), 'an answer without the list: no restriction'); });
}));

jobs.push(t("a header X-Access-Changed fires 'accesschanged'; a 403 fires 'forbidden' (and still throws the server sentence)", function () {
  storeWith([{ status: 200, body: ME([]), headers: { 'x-access-changed': '1' } }, { status: 200, body: ME([]) }, { status: 403, body: { error: 'Your access does not include this. Ask an administrator.' } }]);
  var seen = [];
  Store.on('accesschanged', function () { seen.push('changed'); }); Store.on('forbidden', function (e) { seen.push('forbidden:' + e.error.message); });
  return Store.me().then(function () { return Store.me(); }).then(function () {
    eq(seen, ['changed'], 'header fired once, a normal answer is silent');
    return Store.me().then(function () { throw new Error('expected 403'); }, function (e) { eq(e.status, 403, '403 kept'); });
  }).then(function () { eq(seen, ['changed', 'forbidden:Your access does not include this. Ask an administrator.'], 'forbidden fired with the sentence'); });
}));

jobs.push(t('js/session.js: both events and every poll go through the poller; a change is applied without losing an unsaved quote', function () {
  var s = fs.readFileSync(path.join(ROOT, 'js', 'session.js'), 'utf8');
  ok(/Store\.on\('forbidden', function \(\) \{ permissionsChanged\(\); \}\)/.test(s) && /Store\.on\('accesschanged', function \(\) \{ permissionsChanged\(\); \}\)/.test(s), 'both events wired');
  ok(/function permissionsChanged\(\) \{ if \(accessPoller\) accessPoller\.checkNow\(\); \}/.test(s), 'they ask now');
  ok(/baseMs: 3000, slowMs: 15000, idleAfterMs: 300000/.test(s), '3 s, 15 s after 5 minutes');
  ok(/_bldDirty\(\)\) \{\s+\/\* an unsaved quote[\s\S]{0,200}_stashBuilder\(\)/.test(s), 'an unsaved quote is stashed, not left');
  ok(/!_pageAllowed\(PAGE\)/.test(s) && /go\('dash'\)/.test(s) && /!_modalOpen\(\)/.test(s), 'page left only when not allowed; redraw not over a dialog');
}));

/* ── the poller itself, cut out of js/session.js and run against fake timers and a fake tab ── */
var sessSrc = fs.readFileSync(path.join(ROOT, 'js', 'session.js'), 'utf8');
var pollerCode = sessSrc.slice(sessSrc.indexOf('/*ACCESS-POLLER-BEGIN*/'), sessSrc.indexOf('/*ACCESS-POLLER-END*/'));
function rig(answers) {
  var c = { Promise: Promise }; vm.createContext(c); vm.runInContext(pollerCode, c);
  var r = { now: 1000000, visible: true, calls: 0, changed: 0, timers: [], seq: answers || [] };
  r.p = c.makeAccessPoller({
    baseMs: 3000, slowMs: 15000, idleAfterMs: 300000,
    now: function () { return r.now; }, visible: function () { return r.visible; },
    setTimer: function (f, ms) { var t = { f: f, ms: ms, due: r.now + ms, live: true }; r.timers.push(t); return t; }, clearTimer: function (t) { t.live = false; },
    check: function () { r.calls++; var a = r.seq.length ? r.seq.shift() : { changed: false }; return Promise.resolve(a); },
    onChanged: function () { r.changed++; }
  });
  /* run due timers up to `ms` later, letting promises settle between steps */
  r.advance = function (ms) {
    var end = r.now + ms;
    function step() {
      var due = r.timers.filter(function (t) { return t.live && t.due <= end; }).sort(function (a, b) { return a.due - b.due; })[0];
      if (!due) { r.now = end; return Promise.resolve(); }
      due.live = false; r.now = due.due; due.f();
      return new Promise(function (res) { setImmediate(res); }).then(step);
    }
    return step();
  };
  r.live = function () { return r.timers.filter(function (t) { return t.live; }); };
  return r;
}
jobs.push(t('poller: asks every 3 s while visible; unchanged answers re-apply nothing', function () {
  var r = rig(); r.p.start();
  return r.advance(10000).then(function () { eq(r.calls, 3, 'three asks in 10 s'); eq(r.changed, 0, 'nothing re-applied'); });
}));
jobs.push(t('poller: a changed answer is applied once, then it carries on', function () {
  var r = rig([{ changed: false }, { changed: true }]); r.p.start();
  return r.advance(10000).then(function () { eq(r.changed, 1, 'applied once'); eq(r.calls, 3, 'and kept asking'); });
}));
jobs.push(t('poller: a hidden tab asks nothing and sets no timer; coming back asks at once', function () {
  var r = rig(); r.p.start();
  return r.advance(3500).then(function () {
    r.visible = false; r.p.visibility(); eq(r.live().length, 0, 'no timer while hidden');
    var before = r.calls; return r.advance(60000).then(function () {
      eq(r.calls, before, 'no asks while hidden');
      r.visible = true; r.p.visibility();
      return new Promise(function (res) { setImmediate(res); }).then(function () { eq(r.calls, before + 1, 'asked at once on return'); ok(r.live().length === 1 && r.live()[0].ms === 3000, 'and the 3 s rhythm is back'); });
    });
  });
}));
jobs.push(t('poller: after 5 minutes without a click it slows to 15 s; a click speeds it up with an immediate ask', function () {
  var r = rig(); r.p.start();
  return r.advance(316000).then(function () {
    var n = r.calls; ok(r.live()[0].ms === 15000, 'slow rhythm'); 
    return r.advance(30000).then(function () {
      ok(r.calls - n <= 2 && r.calls - n >= 1, 'about one ask per 15 s: ' + (r.calls - n));
      var k = r.calls; r.p.activity();
      return new Promise(function (res) { setImmediate(res); }).then(function () { eq(r.calls, k + 1, 'a click asks at once'); ok(r.live()[0].ms === 3000, 'and the 3 s rhythm is back'); });
    });
  });
}));
jobs.push(t('poller: checkNow (a refused call, focus) asks at once, never two at the same time, and stop() stops', function () {
  var r = rig(); r.p.start(); r.p.checkNow(); r.p.checkNow();
  return new Promise(function (res) { setImmediate(res); }).then(function () {
    ok(r.calls >= 1 && r.calls <= 2, 'asked now'); r.p.stop(); var n = r.calls;
    return r.advance(20000).then(function () { eq(r.calls, n, 'stopped'); eq(r.live().length, 0, 'no timer left'); });
  });
}));

chain.then(function () {
  if (failed.length) { console.log('per-box-ui.test.js: ' + failed.length + ' FAILED\n  ' + failed.join('\n  ')); process.exit(1); }
  console.log('per-box-ui.test.js: ' + pass + ' passed');
});
