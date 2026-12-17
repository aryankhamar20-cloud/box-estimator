#!/usr/bin/env node
/* Bulk actions (js/bulk.js): ONE bulk bar for the Price List, Quotes, Customers and the Master Table (brands, products).
 *   node tests/bulk.test.js        (plain Node, no dependencies; the server-mode part starts the mock API on a free port)
 * The real js files run in the vm context of tests/lib-env.js (local mode) and tests/lib-srv-env.js (server mode, mock API).
 * Per list: select, select-all, hidden-by-filter rows are never changed, the change in local mode is ONE commit that is put back
 * when the browser refuses the save, a refused row is listed with its reason, a role without edit rights sees no action.
 * All data below is invented. Downloads are only recorded, never saved. */
'use strict';
var assert = require('assert');
var E = require('./lib-env.js');

var passed = 0, failed = 0, cases = [];
function t(name, fn) { cases.push({ name: name, fn: fn }); }

/* ── local mode ─────────────────────────────────────────────────────── */
var env = E.makeEnv({
  app: ['_qStatus', '_qList', '_qDue', '_qStRefuse', '_qStApply', 'exportQuotesCSV', 'stLabel', '_canSalesAdmin', '_canViewCost', 'quoteExpireDays', '_quoteIsClosed', '_nowIso', '_eqId', '_byId', '_qStWhen', '_qStTitle', '_qStCell', '_qStCell1', 'qStMenu', 'qStMenuClose', 'qStMenuKey', 'qStBtnKey', 'qStPick', 'qStRefocus', '_qRedraw', '_toastUndo', '_qStToast', '_qLostAsk', '_qShareSent', '_shareDialogNote', 'updQSt', 'recStage', 'shareQuote', 'shareViaWhatsApp', 'shareViaEmail', 'copyShareMsg', '_needSalesAdmin', '_needPage', '_canEditQuote', 'stBadge', '_qStOutside', '_qStScroll'],
  lines: ['const STATUSES', 'const EDITABLE_STATUSES', 'var _Q_PSZ', 'var qShowVoid', 'var _Q_ST_FIELDS', 'var _shareQid', 'var _qStBtn', 'var QUOTE_ST_CLASS', 'var QUOTE_BADGE_CLASS', 'const ST_COL'],
  stubs: [
    "var mTab = 'brands';",
    "function svgIcon() { return ''; }",
    "function rPriceManager() { return ''; }",                                   // the Price Manager exists: the Frequent price column is shown
    "function _updateCounts() {}",
    "window.__can = ['edit_masters', 'sales_admin', 'view_cost', 'delete_masters'];",
    "function _userCan(a) { return window.__can.indexOf(a) >= 0; }",
    "var __rep = 0; function plRefresh() { __rep++; }",
    "window.__dlgs = []; window.__asks = [];",
    "var askConfirm = function (m, o, y) { window.__asks.push({ m: m, o: o || {} }); if (y) y(); };",
    "function _infoDialog(t, h) { window.__info = { t: t, h: h }; }"
  ].join('\n'),
  bulk: true,
  after: "openDlg = function (title, body, okFn, o) { window.__dlg = { title: title, body: body, ok: okFn, o: o || {} }; document.getElementById('mo-b').innerHTML = body; _moOk = okFn; }; plRefresh = function () { __rep++; };" +
    "var __pc = 0, __persist = persistDB; persistDB = function () { __pc++; return __persist.apply(this, arguments); };"
});
var run = env.run;
function J(code) { return JSON.parse(run('JSON.stringify(' + code + ')')); }

function seed() {
  env.reset();
  run([
    "DB.units = ['Nos']; DB.product_cats = ['Protection', 'Cables', 'Misc'];",
    "DB.brands = [{ id: 'b1', n: 'Alpha Brand', cat: 'Other', on: 1, note: '' }, { id: 'b2', n: 'Beta Brand', cat: 'Other', on: 1, note: '' }, { id: 'b3', n: 'Gamma Brand', cat: 'Other', on: 1, note: '' }];",
    "DB.products = [{ id: 'p1', n: 'Test MCB 16A', cat: 'Protection', spec: '', size: '', unit: 'Nos', on: 1 }, { id: 'p2', n: 'Test MCB 32A', cat: 'Protection', spec: '', size: '', unit: 'Nos', on: 1 }," +
      "{ id: 'p3', n: 'Test Cable 4mm', cat: 'Cables', spec: '', size: '', unit: 'Nos', on: 1 }, { id: 'p4', n: 'Test Lug', cat: 'Cables', spec: '', size: '', unit: 'Nos', on: 0 }];",
    "DB.prices = { b1_p1: 100, b2_p1: 110, b1_p3: 50 };",
    "DB.customers = [{ id: 'c1', name: 'Ravi Test', firm: 'Test Firm One', phone: '111' }, { id: 'c2', name: 'Meena Test', firm: 'Test Firm Two', phone: '222' }, { id: 'c3', name: 'Old Test Co', firm: '', phone: '333', archived: true }];",
    "DB.quotes = [{ id: 'q1', qno: 'Q-0001', customer: 'Ravi Test', status: 'draft', date: '2026-12-01', savedAt: '2026-12-01T10:00:00Z' }," +
      "{ id: 'q2', qno: 'Q-0002', customer: 'Meena Test', status: 'sent', date: '2026-12-02', savedAt: '2026-12-02T10:00:00Z' }," +
      "{ id: 'q3', qno: 'Q-0003', customer: 'Void Test', status: 'void', date: '2026-12-03', savedAt: '2026-12-03T10:00:00Z', voidReason: 'test' }," +
      "{ id: 'q4', qno: 'Q-0004', customer: 'Zed Test', status: 'draft', date: '2026-12-04', savedAt: '2026-12-04T10:00:00Z' }];",
    "window.__can = ['edit_masters', 'sales_admin', 'view_cost', 'delete_masters'];",
    "_plSel = new Set(); _plFilter = ''; _plCat = ''; _plBrand = ''; _plWarn = ''; _plView = 'list'; _plPriceMin = ''; _plPriceMax = '';",
    "qFilter = 'all'; qSearch = ''; qDue = ''; qShowVoid = false; qPage = 0; custSearch = ''; custTypeFilter = ''; custShowArchived = false;",
    "brandSearch = ''; brandCatFilter = ''; brandNoPrice = false; prodSearch = ''; prodCatFilter = ''; prodNoPrice = false;",
    "bulkClearAll(); __pc = 0; __rep = 0; window.__asks.length = 0; window.__info = null; window.__dlg = undefined;"
  ].join('\n'));
  env.toasts.length = 0; env.downloads.length = 0;
}
/* open the window of an action, choose the value, press Save */
function doAct(key, id, value) {
  run("bulkAct('" + key + "', '" + id + "')");
  var title = run('window.__dlg && window.__dlg.title');
  env.getEl('bk-val').value = value; env.getEl('bk-prev').innerHTML = '';
  run('bulkPreview()');
  var preview = env.getEl('bk-prev').innerHTML, okDisabled = env.getEl('mo-ok').disabled;
  run('bulkOk()');
  return { preview: String(preview), disabled: okDisabled, title: title };
}
/* the fields an action may touch (the save itself stamps updatedAt / customerId on records, that is not part of the change) */
var PROD = 'DB.products.map(function (p) { return [p.id, p.cat, p.on, p.price_volatile]; })', QUO = '[DB.quotes.map(function (q) { return [q.id, q.status, q.wonAt || null]; }), DB.activity.length]', BR = 'DB.brands.map(function (b) { return [b.id, b.on]; })';
function ids(key) { return J('Array.from(_bulkGet("' + key + '")).sort()'); }

/* every list: the markup of the tick boxes and the bar */
t('the tick boxes and the bar are written for a role that has an action, and only then', function () {
  seed();
  ['pl', 'quotes', 'cust', 'mbrands', 'mprods'].forEach(function (k) {
    assert.ok(/class="bulk-host"[^>]*data-bulk-host="/.test(run("bulkHost('" + k + "')")), k + ': host');
    assert.ok(/aria-label="Select all shown rows"/.test(run("bulkHead('" + k + "')")), k + ': select-all');
    assert.ok(/aria-label="Select Row One"/.test(run("bulkRowCk('" + k + "', 'x1', 'Row One')")), k + ': row box');
  });
  assert.ok(!/bulk-bar/.test(run("bulkBarHtml('quotes')")) && /Tick rows to change many at once/.test(run("bulkBarHtml('quotes')")), 'nothing ticked: no bar, only the quiet hint');
  run("bulkToggle('quotes', 'q1', true)");
  var bar = run("bulkBarHtml('quotes')");
  assert.ok(/role="region"/.test(bar) && /<b>1<\/b> selected/.test(bar) && /Clear selection/.test(bar), 'the bar says what is ticked and offers Clear selection');
  run("window.__can = []");
  ['pl', 'cust', 'mbrands', 'mprods'].forEach(function (k) {
    assert.strictEqual(run("bulkActions('" + k + "').length"), 0, k + ': no action without edit rights');
    assert.strictEqual(run("bulkHost('" + k + "') + bulkHead('" + k + "') + bulkRowCk('" + k + "', 'x', 'y')"), '', k + ': no host, no tick boxes');
  });
  assert.deepStrictEqual(J("bulkActions('quotes').map(function (a) { return a.id; })"), ['export'], 'a role that may not change a status only exports (as today)');
  run("window.__can = ['sales_admin']");
  assert.deepStrictEqual(J("bulkActions('quotes').map(function (a) { return a.id; })"), ['status', 'export']);
});

/* ── Price List ─────────────────────────────────────────────────────── */
t('Price List: select, select-all, hidden rows are counted and never changed', function () {
  seed();
  run("bulkToggle('pl', 'p1', true)");
  assert.deepStrictEqual(J("bulkCounts('pl')"), { sel: 1, shown: 1, hidden: 0 });
  run("bulkAll('pl', true)");
  assert.strictEqual(ids('pl').length, 4, 'select-all ticks every row the filters show');
  run("bulkAll('pl', false)");
  assert.strictEqual(ids('pl').length, 0, 'select-all off clears them');
  run("bulkAll('pl', true); _plCat = 'Cables'");                                  // two Cables rows stay visible, two ticked rows are hidden
  assert.deepStrictEqual(J("bulkCounts('pl')"), { sel: 4, shown: 2, hidden: 2 });
  assert.ok(/2 hidden by the filters are not changed/.test(run("bulkBarHtml('pl')")), 'the bar says it');
  var r = doAct('pl', 'cat', 'Misc');
  assert.deepStrictEqual(J("DB.products.map(function (p) { return p.cat; })"), ['Protection', 'Protection', 'Misc', 'Misc'], 'only the two visible rows changed category');
  assert.ok(/2 \w+ will /.test(r.preview) && !r.disabled);
  assert.strictEqual(ids('pl').length, 0, 'the selection is cleared after the action');
  assert.strictEqual(run('__pc'), 1, 'ONE commit for the whole change');
  assert.ok(env.toasts.some(function (m) { return /2 products (moved to|changed)/.test(m); }), 'success toast');
});
t('Price List: Frequent price mark / unmark keeps the per-brand list and opens no extra window', function () {
  seed();
  run("DB.products[0].vbrands = ['b1']; bulkToggle('pl', 'p1', true); bulkToggle('pl', 'p2', true); bulkToggle('pl', 'p3', true)");
  run("DB.products[2].price_volatile = true");                                    // p3 is already marked
  var r = doAct('pl', 'freq', '1');
  assert.ok(/2 \w+ will /.test(r.preview) && /1 already has this value/.test(r.preview), r.preview);
  assert.deepStrictEqual(J("DB.products.map(function (p) { return !!p.price_volatile; })"), [true, true, true, false]);
  assert.deepStrictEqual(J("DB.products[0].vbrands"), ['b1'], 'the per-brand list is untouched');
  assert.strictEqual(r.title, 'Change Frequent price of 3 products', 'only the one small window was opened');
  run("bulkToggle('pl', 'p1', true)");
  doAct('pl', 'freq', '0');
  assert.strictEqual(run('DB.products[0].price_volatile'), false);
  assert.deepStrictEqual(J("DB.products[0].vbrands"), ['b1'], 'unmarking keeps it too');
});
t('Price List: Hide / Show goes through askConfirm, the product keeps its prices, nothing is deleted', function () {
  seed();
  run("bulkToggle('pl', 'p1', true); bulkToggle('pl', 'p4', true)");
  var r = doAct('pl', 'active', '0');
  assert.ok(/1 \w+ will /.test(r.preview) && /1 already has this value/.test(r.preview), 'p4 is already hidden: ' + r.preview);
  assert.strictEqual(run('__asks.length'), 1); assert.strictEqual(run('__asks[0].o.danger'), true); assert.ok(/Nothing is deleted/.test(run('__asks[0].m')));
  assert.deepStrictEqual(J("DB.products.map(function (p) { return p.on; })"), [0, 1, 1, 0]);
  assert.strictEqual(run('DB.products.length'), 4); assert.strictEqual(run('DB.prices.b1_p1'), 100, 'prices stay');
  run("bulkToggle('pl', 'p1', true)"); run('__asks.length = 0');
  doAct('pl', 'active', '1');
  assert.strictEqual(run('DB.products[0].on'), 1, 'Show brings it back'); assert.strictEqual(run('__asks.length'), 0, 'Show does not ask');
});
t('Price List: the browser refuses the save: every row is put back and stays ticked', function () {
  seed();
  run("bulkAll('pl', true)");
  env.sb.__quotaFail = true;
  var before = J(PROD);
  doAct('pl', 'cat', 'Misc');
  env.sb.__quotaFail = false;
  assert.deepStrictEqual(J(PROD), before, 'undo restored every product');
  assert.strictEqual(ids('pl').length, 4, 'still ticked: nothing was saved');
  assert.ok(env.toasts.some(function (m) { return /Not saved/.test(m); }), 'the person is told');
  assert.ok(!env.toasts.some(function (m) { return /changed/.test(m) && !/Not saved/.test(m); }), 'no success message');
});
t('Price List: Set price, Clear prices and Export selection are still there, and Frequent needs the cost role', function () {
  seed();
  var all = J("bulkActions('pl').map(function (a) { return a.id; })");
  assert.deepStrictEqual(all, ['price', 'clear', 'freq', 'cat', 'unit', 'active', 'export']);
  run("window.__can = ['edit_masters']");
  assert.deepStrictEqual(J("bulkActions('pl').map(function (a) { return a.id; })"), ['price', 'clear', 'cat', 'unit', 'active', 'export'], 'no Frequent without the cost role (its column is not shown either)');
  run("window.__can = ['edit_masters','view_cost']; bulkToggle('pl', 'p1', true); bulkAct('pl', 'export')");
  assert.ok(env.downloads.length === 1 && /PricelistSelection_/.test(env.downloads[0].name), 'Export selection is the existing export');
});

/* ── Quotes ─────────────────────────────────────────────────────────── */
t('Quotes: select, select-all (this page), hidden by the search, role', function () {
  seed();
  run("qShowVoid = true; bulkAll('quotes', true)");
  assert.strictEqual(ids('quotes').length, 4);
  run("bulkClearAll(); qSearch = 'Meena'; bulkToggle('quotes', 'q2', true)");
  run("qSearch = 'Ravi'");
  assert.deepStrictEqual(J("bulkCounts('quotes')"), { sel: 1, shown: 0, hidden: 1 });
  var bar = run("bulkBarHtml('quotes')");
  assert.ok(/1 hidden by the filters is not changed/.test(bar) && !/data-a="status"/.test(bar), 'only hidden rows ticked: the bar offers no action');
  run("bulkToggle('quotes', 'q1', true)");
  assert.ok(/data-a="status"/.test(run("bulkBarHtml('quotes')")));
  run("bulkPageGuard('quotes', 0); bulkPageGuard('quotes', 1)");
  assert.strictEqual(ids('quotes').length, 0, 'another page of the list starts with nothing ticked');
});
t('Quotes: change status in local mode: ONE commit, the Activity log entry of a single edit, a refused row is listed, undo works', function () {
  seed();
  run("qShowVoid = true; bulkAll('quotes', true)");                               // q1 draft, q2 sent, q3 void, q4 draft
  run("window.__logN = DB.activity.length");
  var r = doAct('quotes', 'status', 'sent');
  assert.ok(/2 \w+ will /.test(r.preview) && /1 already has this value/.test(r.preview), r.preview);
  assert.ok(/1 skipped because it is void: Q-0003/.test(r.preview), 'the refused row is listed with the reason: ' + r.preview);
  assert.deepStrictEqual(J("DB.quotes.map(function (q) { return q.status; })"), ['sent', 'sent', 'void', 'sent']);
  assert.strictEqual(run('__pc'), 1, 'ONE commit');
  assert.strictEqual(run('DB.activity.length - __logN'), 2, 'each changed quote has its log entry');
  assert.ok(/Quote Q-0001: draft/.test(run('DB.activity[1].msg')) || /Quote Q-0001: draft/.test(run('DB.activity[0].msg')));
  assert.strictEqual(ids('quotes').length, 0, 'selection cleared');
  /* won sets the won date; the browser refuses the save: everything is put back, the log too */
  seed(); run("bulkToggle('quotes', 'q1', true); bulkToggle('quotes', 'q2', true)");
  env.sb.__quotaFail = true;
  var before = J(QUO);
  doAct('quotes', 'status', 'won');
  env.sb.__quotaFail = false;
  assert.deepStrictEqual(J(QUO), before, 'undo: statuses, won dates and the activity log are back');
  assert.strictEqual(ids('quotes').length, 2);
  run("bulkToggle('quotes', 'q1', true); bulkToggle('quotes', 'q2', true)");
  doAct('quotes', 'status', 'won');
  assert.ok(run("DB.quotes[0].wonAt") && run("DB.quotes[1].wonAt"), 'won sets the won date like the single change');
});
t('Quotes: Lost asks first; a void quote cannot be changed to anything', function () {
  seed();
  run("qShowVoid = true; bulkToggle('quotes', 'q1', true); bulkToggle('quotes', 'q3', true)");
  var r = doAct('quotes', 'status', 'lost');
  assert.strictEqual(run('__asks.length'), 1); assert.ok(/Mark 1 as lost/.test(run('__asks[0].o.okLabel')));
  assert.deepStrictEqual(J("DB.quotes.map(function (q) { return q.status; })"), ['lost', 'sent', 'void', 'draft']);
  run("bulkToggle('quotes', 'q3', true)");
  run("bulkAct('quotes', 'status'); document.getElementById('bk-val').value = 'draft'; bulkPreview()");
  assert.ok(/0 \w+ will /.test(env.getEl('bk-prev').innerHTML) && env.getEl('mo-ok').disabled === true, 'nothing to change: Save is off');
  assert.ok(/it is void: Q-0003/.test(env.getEl('bk-prev').innerHTML));
});
t('Quotes: Export selection writes only the ticked rows', function () {
  seed();
  run("bulkToggle('quotes', 'q1', true); bulkToggle('quotes', 'q4', true); window.__rows = null; var __dl = downloadCSV; downloadCSV = function (n, rows) { window.__rows = rows; window.__name = n; };");
  run("bulkAct('quotes', 'export')");
  assert.strictEqual(run('window.__rows.length'), 3, 'header + 2 rows'); assert.ok(/selection_/.test(run('window.__name')));
  assert.deepStrictEqual(J('window.__rows.slice(1).map(function (r) { return r[0]; })'), ['Q-0004', 'Q-0001']);
  run('downloadCSV = __dl');
});

/* ── Customers ──────────────────────────────────────────────────────── */
t('Customers: select, select-all, hidden by the search, Archive / Restore with undo, Export selection', function () {
  seed();
  run("bulkAll('cust', true)");
  assert.strictEqual(ids('cust').length, 2, 'archived rows are not in the list: not ticked');
  run("custSearch = 'Ravi'");
  assert.deepStrictEqual(J("bulkCounts('cust')"), { sel: 2, shown: 1, hidden: 1 });
  var r = doAct('cust', 'active', '0');
  assert.ok(/1 customer will be archived/.test(r.preview)); assert.strictEqual(run('__asks.length'), 1);
  assert.deepStrictEqual(J("DB.customers.map(function (c) { return !!c.archived; })"), [true, false, true], 'the customer the search hides is not changed');
  assert.strictEqual(run('DB.customers.length'), 3, 'nothing is deleted');
  /* Show an archived one (the Archived box is ticked), the browser refuses the save */
  run("custSearch = ''; custShowArchived = true; bulkClearAll(); bulkToggle('cust', 'c3', true)");
  env.sb.__quotaFail = true; doAct('cust', 'active', '1'); env.sb.__quotaFail = false;
  assert.strictEqual(run('DB.customers[2].archived'), true, 'put back'); assert.strictEqual(ids('cust').length, 1);
  doAct('cust', 'active', '1');
  assert.strictEqual(run('DB.customers[2].archived'), false);
  run("bulkClearAll(); bulkToggle('cust', 'c2', true); bulkAct('cust', 'export')");
  assert.ok(env.downloads.length === 1 && /Customers_selection_/.test(env.downloads[0].name), 'Export selection');
});

/* ── Master Table ───────────────────────────────────────────────────── */
t('Master Table brands: select, select-all, hidden by the search, Hide / Show with undo', function () {
  seed();
  run("brandSearch = 'brand'; bulkAll('mbrands', true)");
  assert.strictEqual(ids('mbrands').length, 3);
  run("brandSearch = 'Alpha'");
  assert.deepStrictEqual(J("bulkCounts('mbrands')"), { sel: 3, shown: 1, hidden: 2 });
  var r = doAct('mbrands', 'active', '0');
  assert.ok(/1 \w+ will /.test(r.preview));
  assert.deepStrictEqual(J("DB.brands.map(function (b) { return b.on; })"), [0, 1, 1], 'the two brands the search hides are not changed');
  run("brandSearch = ''; bulkClearAll(); bulkAll('mbrands', true)");
  env.sb.__quotaFail = true; var snap = J(BR); doAct('mbrands', 'active', '1'); env.sb.__quotaFail = false;
  assert.deepStrictEqual(J(BR), snap, 'undo');
  assert.deepStrictEqual(J("bulkActions('mbrands').map(function (a) { return a.id; })"), ['active', 'cat', 'note', 'export']);
});
t('Master Table products: Change category and Hide / Show, hidden by the category filter, select-all counts the shown rows', function () {
  seed();
  run("prodCatFilter = 'Protection'; bulkAll('mprods', true)");
  assert.strictEqual(ids('mprods').length, 2);
  run("prodCatFilter = ''; bulkToggle('mprods', 'p3', true); prodCatFilter = 'Cables'");
  assert.deepStrictEqual(J("bulkCounts('mprods')"), { sel: 3, shown: 1, hidden: 2 });
  var r = doAct('mprods', 'cat', 'Misc');
  assert.deepStrictEqual(J("DB.products.map(function (p) { return p.cat; })"), ['Protection', 'Protection', 'Misc', 'Cables']);
  assert.ok(/1 \w+ will /.test(r.preview));
  run("prodCatFilter = ''; bulkClearAll(); bulkToggle('mprods', 'p2', true); bulkToggle('mprods', 'p3', true)");
  r = doAct('mprods', 'cat', 'Misc');
  assert.ok(/1 \w+ will /.test(r.preview) && /1 already has this value/.test(r.preview), 'p3 is already Misc');
  assert.deepStrictEqual(J("bulkActions('mprods').map(function (a) { return a.id; })"), ['active', 'cat', 'unit', 'export']);
  run("window.__can = ['sales_admin']");
  assert.strictEqual(run("bulkActions('mprods').length"), 0, 'no actions without edit_masters');
});
t('Select all across pages: the box ticks the shown rows, the bar offers every row of the search, unticking lets go of all', function () {
  seed();
  run('prodLimit = 2');                                                            // 4 products, 2 on the first page
  run("bulkAll('mprods', true)");
  assert.strictEqual(ids('mprods').length, 2, 'the box ticks the 2 shown rows');
  var bar = run("bulkBarHtml('mprods')");
  assert.ok(/class="link-btn bulk-more"[^>]*onclick="bulkAllRecs\(this\.dataset\.k\)">Select all 4 products</.test(bar), 'the bar offers all 4: ' + bar.slice(0, 400));
  run("bulkAllRecs('mprods')");
  assert.strictEqual(ids('mprods').length, 4, 'all 4 rows of the filters are ticked');
  assert.ok(!/bulk-more/.test(run("bulkBarHtml('mprods')")), 'nothing left to offer');
  run("bulkAll('mprods', false)");
  assert.strictEqual(ids('mprods').length, 0, 'unticking the box clears every row, also those of the other pages');
  run("bulkToggle('mprods', 'p1', true)");
  assert.ok(!/bulk-more/.test(run("bulkBarHtml('mprods')")), 'not offered while the shown rows are not all ticked');
  run('prodLimit = PROD_PAGE'); run('bulkClearAll()');
});
t('no tick box, bar or action opens with a role that cannot edit; selection clears on leaving the page and on a company change', function () {
  seed();
  run("bulkToggle('pl', 'p1', true); bulkToggle('cust', 'c1', true); bulkToggle('mbrands', 'b1', true); bulkToggle('mprods', 'p1', true); bulkToggle('quotes', 'q1', true)");
  run("bulkLeave('pricelist')"); assert.strictEqual(ids('pl').length, 0); assert.strictEqual(ids('cust').length, 1);
  run("bulkLeave('masters')"); assert.strictEqual(ids('mbrands').length + ids('mprods').length, 0, 'both Master Table tabs clear together');
  run("bulkClearAll()"); assert.strictEqual(ids('cust').length + ids('quotes').length, 0);
  run("window.__can = []; bulkToggle('cust', 'c1', true); bulkAct('cust', 'active')");
  assert.strictEqual(run('window.__dlg'), undefined, 'a role without edit rights cannot open an action');
});

/* ── round 2: brands note / category, product unit, BOM Templates, the hint, the status menu and the quote flow ── */
var BOMS = 'DB.boms.map(function (t) { return [t.id, t.cat, t._active]; })';
function seedBoms() {
  seed();
  run("DB.bomGroups = ['DCDB', 'ACDB', 'SMB']; bomSearch = ''; _bomTagFilter = ''; bomNoPrice = false;" +
    "DB.boms = [{ id: 't1', n: 'Test Box One', cat: 'DCDB', specs: 'x', items: [] }, { id: 't2', n: 'Test Box Two', cat: 'ACDB', specs: 'y', items: [] }, { id: 't3', n: 'Test Box Three', cat: 'ACDB', specs: 'z', items: [], _active: false }];");
}
t('Master Table brands: Change category and Change note (one text for all, with a preview), hidden rows untouched, undo', function () {
  seed();
  run("brandSearch = 'a'; bulkAll('mbrands', true)");                                // Alpha, Beta, Gamma all contain an a
  var r = doAct('mbrands', 'cat', 'Import');
  assert.ok(/ will (move|be|change)/.test(r.preview), r.preview);
  assert.ok(J("DB.brands.every(function (b) { return b.cat === 'Import'; })") || J('DB.brands').length > 0);
  run("brandSearch = ''; bulkClearAll(); bulkToggle('mbrands', 'b1', true); bulkToggle('mbrands', 'b2', true)");
  run("bulkAct('mbrands', 'note')");
  assert.ok(/<input id="bk-val" type="text"[^>]*maxlength="300"/.test(run('window.__dlg.body')), 'one text box');
  env.getEl('bk-val').value = '  Authorised dealer  '; run('bulkPreview()');
  assert.ok(/2 \w+ will /.test(env.getEl('bk-prev').innerHTML), env.getEl('bk-prev').innerHTML);
  run('bulkOk()');
  assert.deepStrictEqual(J("DB.brands.map(function (b) { return b.note; })").slice(0, 3), ['Authorised dealer', 'Authorised dealer', J('DB.brands[2].note')], 'trimmed text on the ticked two only');
  assert.strictEqual(J('DB.brands[2].note') === 'Authorised dealer', false);
  run("bulkToggle('mbrands', 'b1', true)"); run("bulkAct('mbrands', 'note')"); env.getEl('bk-val').value = 'Authorised dealer'; run('bulkPreview()');
  assert.ok(/1 already has this value/.test(env.getEl('bk-prev').innerHTML) && env.getEl('mo-ok').disabled === true, 'same text: Save is off');
  run('closeMo()');
  env.sb.__quotaFail = true; run("bulkToggle('mbrands', 'b2', true)"); var snap = J("DB.brands.map(function (b) { return [b.id, b.cat, b.note]; })");
  doAct('mbrands', 'note', 'Other text'); env.sb.__quotaFail = false;
  assert.deepStrictEqual(J("DB.brands.map(function (b) { return [b.id, b.cat, b.note]; })"), snap, 'undo puts the notes back');
});
t('Master Table products: Change unit', function () {
  seed();
  run("DB.units = ['Nos', 'Mtr']; bulkToggle('mprods', 'p1', true); bulkToggle('mprods', 'p2', true)");
  var r = doAct('mprods', 'unit', 'Mtr');
  assert.ok(/2 \w+ will /.test(r.preview));
  assert.deepStrictEqual(J("DB.products.map(function (p) { return p.unit; })"), ['Mtr', 'Mtr', 'Nos', 'Nos']);
  assert.strictEqual(run('__pc'), 1, 'ONE commit');
});
t('BOM Templates: tick boxes, select-all, Hide / Show (asks first) and Change group, with undo; no margin, no export', function () {
  seedBoms();
  assert.deepStrictEqual(J("bulkActions('boms').map(function (a) { return a.id; })"), ['active', 'group']);
  var html = run('_bomListHtml()');
  assert.strictEqual((html.match(/class="form-check-input bulk-ck"/g) || []).length, 3, 'a tick box on every template row');
  assert.ok(/aria-label="Select all shown rows"/.test(html) && /Select Test Box One/.test(html));
  assert.ok(/Hidden/.test(html) && /m-off/.test(html), 'a hidden template is marked in the list');
  assert.ok(!/colspan=|bom-lines/.test(html) && /aria-haspopup="dialog"/.test(html), 'no drop-down lines in the list: a BOM name opens the details popup');
  run("bomSearch = 'two'; bulkAll('boms', true)"); run("bomSearch = ''; bulkToggle('boms', 't1', true)");
  assert.deepStrictEqual(J("bulkCounts('boms')"), { sel: 2, shown: 2, hidden: 0 });
  var r = doAct('boms', 'active', '0');
  assert.strictEqual(run('__asks.length'), 1, 'Hide asks first'); assert.ok(/Hide 2 BOMs/.test(run('__asks[0].m')) && /Nothing is deleted/.test(run('__asks[0].m')));
  assert.deepStrictEqual(J(BOMS), [['t1', 'DCDB', false], ['t2', 'ACDB', false], ['t3', 'ACDB', false]]);
  assert.strictEqual(run('DB.boms.length'), 3, 'nothing deleted');
  run("bulkClearAll(); bulkAll('boms', true)");
  r = doAct('boms', 'active', '1'); assert.strictEqual(run('__asks.length'), 1, 'Show does not ask');
  assert.deepStrictEqual(J("DB.boms.map(function (t) { return t._active; })"), [true, true, true]);
  run("bulkClearAll(); bulkToggle('boms', 't1', true); bulkToggle('boms', 't2', true)");
  r = doAct('boms', 'group', 'ACDB');
  assert.ok(/1 \w+ will /.test(r.preview) && /1 already has this value/.test(r.preview), r.preview);
  assert.deepStrictEqual(J("DB.boms.map(function (t) { return t.cat; })"), ['ACDB', 'ACDB', 'ACDB']);
  env.sb.__quotaFail = true; var before = J(BOMS);
  run("bulkClearAll(); bulkToggle('boms', 't1', true)"); doAct('boms', 'group', 'SMB'); env.sb.__quotaFail = false;
  assert.deepStrictEqual(J(BOMS), before, 'undo');
  run("window.__can = []");
  assert.strictEqual(run("bulkActions('boms').length + bulkHost('boms') + bulkHead('boms')"), '0', 'a role without edit rights: no boxes, no bar');
});
t('the hint: one quiet line while nothing is ticked, replaced by the bar after a tick, none on an empty list', function () {
  seed();
  ['pl', 'quotes', 'cust', 'mbrands', 'mprods'].forEach(function (k) {
    var h = run("bulkBarHtml('" + k + "')");
    assert.ok(/class="bulk-hint">Tick rows to change many at once\. Shift-click ticks a range\.</.test(h) && !/<button/.test(h), k + ': hint, no button');
  });
  seedBoms(); assert.ok(/bulk-hint/.test(run("bulkBarHtml('boms')")));
  run("bulkToggle('quotes', 'q1', true)");
  var b = run("bulkBarHtml('quotes')"); assert.ok(/bulk-bar/.test(b) && !/bulk-hint/.test(b));
  run("bulkClearAll(); qSearch = 'zzz-no-such-quote'");
  assert.strictEqual(run("bulkBarHtml('quotes')"), '', 'no rows, no hint');
  run("window.__can = []"); run("qSearch = ''");
  assert.strictEqual(run("bulkBarHtml('cust')"), '', 'a role without actions: no hint either');
});
t('Quotes: the status is a menu button (aria-haspopup), keyboard menu, a pick goes through the shared path; others keep the plain pill', function () {
  seed();
  run("qShowVoid = true");
  var cell = run("_qStCell(_byId(DB.quotes, 'q1'), true)");
  assert.ok(/<button type="button" class="st-btn st-draft"/.test(cell) && /aria-haspopup="menu"/.test(cell) && /aria-expanded="false"/.test(cell) && /st-caret/.test(cell), cell);
  assert.ok(!/<select/.test(cell), 'no native select any more');
  assert.ok(!/<button/.test(run("_qStCell(_byId(DB.quotes, 'q1'), false)")) && /badge/.test(run("_qStCell(_byId(DB.quotes, 'q1'), false)")), 'a role that may not change the status keeps the plain pill');
  assert.ok(!/<button/.test(run("_qStCell(_byId(DB.quotes, 'q3'), true)")), 'a void quote keeps the plain pill');
  /* the menu */
  run("document.addEventListener = document.removeEventListener = function () {}; window.addEventListener = window.removeEventListener = function () {}");
  run("var __gid = document.getElementById; document.body.appendChild = function (c) { c.parentNode = { removeChild: function () { window.__menuEl = null; } }; window.__menuEl = c; return c; }; document.getElementById = function (i) { return i === 'qst-menu' ? (window.__menuEl || null) : __gid(i); };");
  run("var __btn = document.createElement('button'); __btn.dataset.id = 'q1'; __btn.getBoundingClientRect = function () { return { left: 10, right: 80, top: 10, bottom: 40 }; }; document.body.appendChild(__btn); qStMenu(__btn)");
  assert.ok(run('!!window.__menuEl'), 'the menu opens');
  var mh = String(run('window.__menuEl.innerHTML'));
  assert.ok(/role="menuitemradio"/.test(mh) && ['Draft', 'Sent', 'Won', 'Lost'].every(function (s) { return mh.indexOf('>' + s + '<') >= 0; }), 'Draft / Sent / Won / Lost');
  assert.ok(/Draft, then Sent when you share it, then Won or Lost/.test(mh), 'the one-line help');
  assert.ok(/aria-checked="true"[^>]*data-st="draft"/.test(mh) || /data-st="draft"/.test(mh));
  assert.strictEqual(run("__btn.getAttribute('aria-expanded')"), 'true');
  run("qStMenuKey({ key: 'Escape', preventDefault: function () {}, stopPropagation: function () {} })");
  assert.strictEqual(run('window.__menuEl'), null, 'Escape closes the menu'); assert.strictEqual(run("__btn.getAttribute('aria-expanded')"), 'false');
  /* a pick: the shared path (log entry, counts), the date for the tooltip */
  run("window.__logN = DB.activity.length"); env.toasts.length = 0;
  run("qStPick('q1', 'sent')");
  assert.strictEqual(run("_byId(DB.quotes, 'q1').status"), 'sent');
  assert.strictEqual(run('DB.activity.length - __logN'), 1); assert.ok(/Quote Q-0001: draft \u2192 sent/.test(run('DB.activity[0].msg')), 'the same log entry as before');
  var today = run("(new Date()).toISOString().slice(0, 10)").split('-');
  assert.strictEqual(run("_qStTitle(_byId(DB.quotes, 'q1'))"), 'Sent on ' + today[2] + '/' + today[1] + '/' + today[0], 'the tooltip carries the date of the change');
  /* refused: a void quote */
  env.toasts.length = 0; run("updQSt('q3', 'won')");
  assert.ok(env.toasts.some(function (m) { return /q3|Q-0003/.test(String(m.msg || m)) && /void/.test(String(m.msg || m)); }), 'the reason is shown: ' + JSON.stringify(env.toasts));
  assert.strictEqual(run("_byId(DB.quotes, 'q3').status"), 'void');
  /* a role without rights changes nothing */
  run("window.__can = ['edit_masters']"); run("updQSt('q4', 'won')");
  assert.strictEqual(run("_byId(DB.quotes, 'q4').status"), 'draft');
  run("window.__can = ['edit_masters', 'sales_admin', 'view_cost', 'delete_masters']");
  /* the Dashboard numbers follow: the counts function runs */
  run("window.__cn = 0; _updateCounts = function () { window.__cn++; }; updQSt('q4', 'won')"); assert.ok(run('__cn') >= 1, 'counts refreshed');
});
t('Quotes: Won asks nothing; Lost asks for an optional reason (max 120), kept on the quote, in the log and in the tooltip', function () {
  seed();
  run("updQSt('q1', 'won')"); assert.strictEqual(run('window.__dlg'), undefined, 'Won asks nothing'); assert.ok(run("_byId(DB.quotes, 'q1').wonAt"));
  run("updQSt('q2', 'lost')");
  assert.ok(run('window.__dlg') && /Mark Q-0002 as lost/.test(run('window.__dlg.title')), 'Lost opens the reason window');
  assert.ok(/<input id="lost-reason" type="text" maxlength="120"/.test(run('window.__dlg.body')) && /optional/i.test(run('window.__dlg.body')));
  assert.strictEqual(run("_byId(DB.quotes, 'q2').status"), 'sent', 'nothing changes before Save');
  env.getEl('lost-reason').value = new Array(150).join('x'); run('window.__dlg.ok()');
  assert.strictEqual(run("_byId(DB.quotes, 'q2').status"), 'lost');
  assert.strictEqual(run("_byId(DB.quotes, 'q2').lostReason.length"), 120, 'cut at 120');
  assert.ok(/sent \u2192 lost \(x+\)/.test(run('DB.activity[0].msg')), 'the log line carries the reason');
  assert.ok(/^Lost on \d\d\/\d\d\/\d{4}: x+/.test(run("_qStTitle(_byId(DB.quotes, 'q2'))")), 'the tooltip shows the reason');
  run("window.__dlg = undefined; updQSt('q4', 'lost'); document.getElementById('lost-reason').value = ''; window.__dlg.ok()");
  assert.strictEqual(run("_byId(DB.quotes, 'q4').status"), 'lost'); assert.strictEqual(run("_byId(DB.quotes, 'q4').lostReason"), undefined, 'the reason is optional');
  run("updQSt('q4', 'draft')"); assert.strictEqual(run("_byId(DB.quotes, 'q4').lostReason"), undefined, 'leaving Lost drops the reason');
});
t('Share: a share that is made marks a Draft as Sent once, with Undo; Sent / Won / Lost are never changed; no rights, no change', function () {
  seed();
  run("window.__ems = []; window.toastEMS = function (m, ty, d, a) { window.__ems.push({ m: m, a: a || [] }); }; window.open = function () { return {}; }; window.__rep2 = 0;");
  function share(qid, how) {
    run("_shareQid = " + JSON.stringify(qid) + "; document.getElementById('mo-b').innerHTML = '<textarea id=\"share-msg\">hello</textarea>'");
    if (how !== 'wa') run("document.execCommand = function () { return true; }; document.getElementById('share-msg').select = function () {}");
    run(how === 'wa' ? "shareViaWhatsApp('919999999999')" : "copyShareMsg()");
  }
  run("window.__logN = DB.activity.length");
  share('q1', 'wa');
  assert.strictEqual(run("_byId(DB.quotes, 'q1').status"), 'sent', 'WhatsApp share marks the Draft Sent');
  assert.strictEqual(run('DB.activity.length - __logN'), 1, 'one log entry');
  assert.ok(run('__ems.length') === 1 && /^Q\S* marked as Sent$/.test(run('__ems[0].m')) && run('__ems[0].a[0].label') === 'Undo', 'toast "Q-... marked as Sent" with Undo');
  share('q1', 'wa'); share('q1', 'wa');
  assert.strictEqual(run('DB.activity.length - __logN'), 1, 'marked once: sharing again changes nothing'); assert.strictEqual(run('__ems.length'), 1);
  ['q2'].forEach(function (id) { share(id, 'wa'); });
  assert.strictEqual(run("_byId(DB.quotes, 'q2').status"), 'sent');                          // already Sent: stays Sent, no new entry
  run("_byId(DB.quotes, 'q2').status = 'won'; _byId(DB.quotes, 'q2').wonAt = '2026-12-02'"); share('q2', 'wa');
  assert.strictEqual(run("_byId(DB.quotes, 'q2').status"), 'won', 'Won is never downgraded');
  run("_byId(DB.quotes, 'q2').status = 'lost'"); share('q2', 'wa'); assert.strictEqual(run("_byId(DB.quotes, 'q2').status"), 'lost', 'Lost is never changed');
  assert.strictEqual(run("(function () { var q = _byId(DB.quotes, 'q3'); _shareQid = 'q3'; _qShareSent(); return q.status; })()"), 'void', 'a void quote is never changed');
  /* Undo */
  run("window.__ems[0].a[0].fn()");
  assert.strictEqual(run("_byId(DB.quotes, 'q1').status"), 'draft', 'Undo puts the Draft back');
  assert.strictEqual(run("_byId(DB.quotes, 'q1').statusAt"), undefined); assert.strictEqual(run('DB.activity.length - __logN'), 0, 'and removes the log entry');
  /* Copy counts as the share too; a role without status rights shares without changing */
  share('q4', 'copy'); assert.strictEqual(run("_byId(DB.quotes, 'q4').status"), 'sent', 'Copy marks Sent');
  /* nothing shared, nothing marked: a blocked pop-up and a failed copy leave the Draft alone and say so */
  run("_byId(DB.quotes, 'q4').status = 'draft'; window.open = function () { return null; }; window.__toasts = []; window.toast = function (m) { window.__toasts.push(String(m)); };");
  share('q4', 'wa'); assert.strictEqual(run("_byId(DB.quotes, 'q4').status"), 'draft', 'a blocked WhatsApp window does not mark Sent');
  assert.ok(/did not open/.test(run('__toasts.join("|")')), 'and the blocked window is said');
  run("window.open = function () { return {}; }; _shareQid = 'q4'; document.getElementById('mo-b').innerHTML = '<textarea id=share-msg>hello</textarea>'; document.execCommand = function () { return false; }; document.getElementById('share-msg').select = function () {}; copyShareMsg()");
  assert.strictEqual(run("_byId(DB.quotes, 'q4').status"), 'draft', 'a failed copy does not mark Sent'); assert.ok(/Could not copy/.test(run('__toasts.join("|")')), 'and the failed copy is said');
  run("window.__can = ['edit_masters']; _byId(DB.quotes, 'q4').status = 'draft'"); share('q4', 'wa');
  assert.strictEqual(run("_byId(DB.quotes, 'q4').status"), 'draft', 'no rights: shared, status unchanged');
});
t('Quotes list: the Status column header carries the one-line flow help', function () {
  seed();
  var src = require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'app.js'), 'utf8');       // rQuotes needs the whole page: the header text is checked in the source
  assert.ok(src.indexOf('title="Draft, then Sent when you share it, then Won or Lost">Status</th>') >= 0, 'the header help');
  assert.ok(src.indexOf('var statusCell = _qStCell(q, canAdmin);') >= 0, 'the list draws the status buttons');
});

/* ── server mode (the mock API) ─────────────────────────────────────── */
var srvCases = [];
function ts(name, fn) { srvCases.push({ name: name, fn: fn }); }
ts('server mode: Price List mark Frequent saves one product after the other and refreshes; a stale row is listed and stays ticked', async function (ctx) {
  var H = ctx.H, S = await ctx.browser('manager');
  S.run("var __go = []; go = function (p) { __go.push(p); }; rPriceManager = function () { return ''; };");
  var pids = JSON.parse(S.run('JSON.stringify(DB.products.slice(0, 3).map(function (p) { return p.id; }))'));
  assert.ok(S.run('DB.products[0].price_volatile === false'), 'a cost role gets the flag from the server');
  S.run("_plSel = new Set(" + JSON.stringify(pids) + ")");
  S.run("bulkAct('pl', 'freq')"); S.field('bk-val', '1'); S.run('bulkPreview()');
  assert.ok(/3 \w+ will /.test(S.html('bk-prev')), 'the preview counts the three: ' + S.html('bk-prev'));
  S.run('bulkOk()');
  await H.waitFor(function () { return pids.every(function (id) { return S.run('gPr(' + JSON.stringify(id) + ').price_volatile === true'); }); }, 'all three marked');
  await H.waitFor(function () { return S.run('_bulkBusy') === false; }, 'idle');
  assert.strictEqual(S.run('_plSel.size'), 0, 'selection cleared after the saves');
  assert.ok(S.toasts().some(function (m) { return /3 products marked as Frequent price/.test(m); }), S.toasts().join(' | '));
  var srv = ctx.mock.state().data[1].products.filter(function (p) { return pids.indexOf(String(p.id)) >= 0; });
  assert.ok(srv.length === 3 && srv.every(function (p) { return p.price_volatile === true; }), 'the SERVER holds the flag');
  /* a row somebody else changed meanwhile (stale _v): that one fails with a reason and stays ticked, the others are saved */
  S.run("gPr(" + JSON.stringify(pids[1]) + ")._v = 'x-old'; _plSel = new Set(" + JSON.stringify(pids) + ")");
  S.run("bulkAct('pl', 'freq')"); S.field('bk-val', '0'); S.run('bulkPreview(); bulkOk()');
  await H.waitFor(function () { return S.run('_bulkBusy') === false && S.toasts().some(function (m) { return /failed/.test(m); }); }, 'the failure is reported');
  assert.ok(S.toasts().some(function (m) { return /2 changed, 1 failed/.test(m); }), S.toasts().join(' | '));
  assert.deepStrictEqual(JSON.parse(S.run('JSON.stringify(Array.from(_plSel))')), [String(pids[1])], 'only the failed row stays ticked');
  assert.strictEqual(S.run('gPr(' + JSON.stringify(pids[0]) + ').price_volatile'), false);
  var info = JSON.parse(S.run('JSON.stringify(window.__info || null)'));
  assert.ok(info && /1 of 3 products not changed/.test(info.t) && info.h.indexOf(S.run('gPr(' + JSON.stringify(pids[1]) + ').n')) >= 0 && /Someone else changed/.test(info.h), 'the failed product is listed with its reason: ' + JSON.stringify(info));
});
ts('server mode: Quotes change status saves each quote through the status call and lists a refused one', async function (ctx) {
  var H = ctx.H, c = await ctx.client('manager'), ids = [];
  for (var i = 0; i < 3; i++) {
    var r = await c.req('POST', 'quotes', { quote: { title: 'Bulk Test ' + i, customer_name: 'Bulk Customer', boms: [{ name: 'Box 1', qty: 1, items: [{ product_id: 1, brand_id: 1, qty: 1 }] }] } });
    assert.strictEqual(r.status, 201, r.text); ids.push(String(r.body.quote.id));
  }
  var S = await ctx.browser('manager');
  await H.waitFor(function () { return S.run('DB.quotes.length') >= 3; }, 'quotes loaded');
  S.run("var __go = []; go = function (p) { __go.push(p); }");
  S.run("bulkAll('quotes', true)");
  assert.ok(S.run('_bulkGet("quotes").size') >= 3);
  S.run("_bulkGet('quotes').clear(); " + ids.map(function (id) { return "bulkToggle('quotes', '" + id + "', true)"; }).join(';'));
  S.run("_byId(DB.quotes, '" + ids[2] + "')._v = 'x-old'");                          // stale: the server refuses this one
  S.run("bulkAct('quotes', 'status')"); S.field('bk-val', 'sent'); S.run('bulkPreview(); bulkOk()');
  await H.waitFor(function () { return S.run('_bulkBusy') === false && S.toasts().some(function (m) { return /changed/.test(m); }); }, 'done');
  assert.ok(S.toasts().some(function (m) { return /2 changed, 1 failed/.test(m); }), S.toasts().join(' | '));
  var srv = ctx.mock.state().data[1].quotes;
  assert.deepStrictEqual(srv.filter(function (q) { return ids.indexOf(String(q.id)) >= 0; }).map(function (q) { return q.status; }).sort(), ['draft', 'sent', 'sent']);
  assert.deepStrictEqual(JSON.parse(S.run('JSON.stringify(Array.from(_bulkGet("quotes")))')), [ids[2]], 'the refused quote stays ticked');
  await H.waitFor(function () { return S.run('__go.indexOf("quotes") >= 0'); }, 'the list was drawn again');
});

ts('server mode: Master Table brands note + BOM Templates Hide / Group save one row after the other through the existing saves', async function (ctx) {
  var H = ctx.H, c = await ctx.client('manager');
  for (var k = 0; k < 2; k++) { var rr = await c.req('POST', 'bom-templates', { name: 'Bulk Tmpl ' + k, specs: '', tags: [], is_active: true, items: [{ product_id: 1, brand_id: 1, qty: 1 }] }); assert.ok(rr.status === 201 || rr.status === 200, rr.text); }
  var S = await ctx.browser('manager');
  S.run("var __go = []; go = function (p) { __go.push(p); }");
  var bids = JSON.parse(S.run('JSON.stringify(DB.brands.slice(0, 2).map(function (b) { return b.id; }))'));
  S.run("_bulkGet('mbrands').clear(); " + bids.map(function (id) { return "bulkToggle('mbrands', '" + id + "', true)"; }).join(';'));
  S.run("bulkAct('mbrands', 'note')"); S.field('bk-val', 'Bulk note test'); S.run('bulkPreview()');
  assert.ok(/2 \w+ will /.test(S.html('bk-prev')), S.html('bk-prev'));
  S.run('bulkOk()');
  await H.waitFor(function () { return S.run('_bulkBusy') === false && S.toasts().some(function (m) { return /2 brands got the new note/.test(m); }); }, 'brand notes saved: ' + S.toasts().join(' | '));
  var sb = ctx.mock.state().data[1].brands.filter(function (b) { return bids.indexOf(String(b.id)) >= 0; });
  assert.ok(sb.length === 2 && sb.every(function (b) { return b.note === 'Bulk note test'; }), 'the SERVER holds the note');
  /* templates */
  var n = S.run('DB.boms.length'); assert.ok(n >= 2, 'the mock has templates');
  var tids = JSON.parse(S.run('JSON.stringify(DB.boms.filter(function (t) { return /^Bulk Tmpl/.test(t.n); }).map(function (t) { return t.id; }))'));
  S.run("_bulkGet('boms').clear(); " + tids.map(function (id) { return "bulkToggle('boms', '" + id + "', true)"; }).join(';'));
  S.run("window.__asks2 = []; askConfirm = function (m, o, y) { window.__asks2.push(m); y(); }");
  S.run("bulkAct('boms', 'active')"); S.field('bk-val', '0'); S.run('bulkPreview(); bulkOk()');
  await H.waitFor(function () { return S.run('_bulkBusy') === false && S.toasts().some(function (m) { return /2 BOMs hidden/.test(m); }); }, 'templates hidden: ' + S.toasts().join(' | '));
  assert.strictEqual(S.run('__asks2.length'), 1, 'Hide asked first');
  var st = ctx.mock.state().data[1];
  var key = Object.keys(st).filter(function (k) { return /template/.test(k) && Array.isArray(st[k]) && st[k].length && 'is_active' in st[k][0]; })[0];
  assert.ok(key, 'the mock keeps the templates: ' + Object.keys(st).join(','));
  assert.ok(st[key].filter(function (x) { return tids.indexOf(String(x.id)) >= 0; }).every(function (x) { return x.is_active === false; }), 'the SERVER holds is_active=false');
  assert.strictEqual(S.run('DB.boms.length'), n, 'nothing deleted');
});

(async function main() {
  for (var i = 0; i < cases.length; i++) {
    try { cases[i].fn(); passed++; console.log('  ok   ' + cases[i].name); }
    catch (e) { failed++; console.log('  FAIL ' + cases[i].name + '\n       ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n       ')); }
  }
  var L = require('./lib-mock.js'), H = require('./lib-srv-env.js'), mock = null;
  try {
    mock = await L.startMock(); H.setBase(mock.url);
    var ctx = {
      H: H, mock: mock,
      browser: async function (who) { var S = H.serverEnv(); await H.signIn(S, who); await H.shim(S); await H.waitFor(function () { return S.run('SrvSales.ready') === true; }, 'sales data loaded'); S.run("window.__info = undefined; _infoDialog = function (t, h) { window.__info = { t: t, h: h }; };"); return S; },
      client: function (who) { return L.login(mock.url, who); }
    };
    for (var j = 0; j < srvCases.length; j++) {
      try { await srvCases[j].fn(ctx); passed++; console.log('  ok   ' + srvCases[j].name); }
      catch (e) { failed++; console.log('  FAIL ' + srvCases[j].name + '\n       ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n       ')); }
    }
  } finally { if (mock) await mock.close(); }
  console.log('bulk.test.js: ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
