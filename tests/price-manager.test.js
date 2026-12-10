#!/usr/bin/env node
/* Products & Boxes > Price Manager (js/price-manager.js).   node tests/price-manager.test.js   (plain Node, no dependencies)
 * The real js files run in the vm context of tests/lib-env.js; the server and its price-history answers are faked. */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var E = require('./lib-env.js');
var ROOT = path.join(__dirname, '..');
function read(p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }

var passed = 0, failed = 0, queue = [];
function t(name, fn) { queue.push([name, fn]); }
function tick() { return new Promise(function (r) { setImmediate(function () { setImmediate(r); }); }); }

var env = E.makeEnv({
  stubs: [
    "var mTab = 'price', pmFilter = '', pmBrand = '', bomSearch = '';",
    "function svgIcon() { return ''; }",
    "window.__asks = []; window.__yes = true; window.__can = null;",
    "var askConfirm = function (m, o, y, n) { window.__asks.push(m); if (window.__yes) { if (y) y(); } else if (n) n(); };",
    "_userCan = function (a) { return window.__can ? window.__can.indexOf(a) >= 0 : true; };"
  ].join('\n')
});
vm.runInContext(read('js/price-manager.js'), env.sb, { filename: 'price-manager.js' });
function run(c) { return env.run(c); }

var P1 = '"><img src=x onerror=alert(1)>', P2 = "'); window.__xss=1;('";
function seed() {
  env.reset();
  run("DB.units=['Nos']; DB.product_cats=['DC','AC'];" +
    "DB.brands=[{id:'2',n:'Zed',on:1},{id:'1',n:" + JSON.stringify(P1) + ",on:1}];" +
    "DB.products=[{id:'1',n:'Cable',cat:'DC',unit:'Mtr',on:1,spec:" + JSON.stringify(P2) + ",price_volatile:true},{id:'2',n:" + JSON.stringify(P1) + ",cat:'AC',unit:'Nos',on:1,price_volatile:false}];" +
    "DB.prices={'1_1':100,'2_1':200,'1_2':50}; DB.boms=[{id:'t1',n:'Box A',items:[{pid:'2',bid:'1',qty:1,rate:45,fixedRate:true}]}]; DB.pricelists=[];");
  run("window.__can = null; window.__asks.length = 0; window.__yes = true; PAGE = 'pricelist'; _plPrm = true; mTab = 'brands'; prmView = 'prices'; prmSearch = ''; prmCat = ''; prmBrandF = ''; prmFreqOnly = false; prmOldOnly = false; prmPageNo = 0; prmAnProd = ''; prmAnBrand = ''; prmPeriod = 'day';" +
    "_prm = { who: '', slots: {}, shown: [], asked: {} };");
}
/* server mode with a fake history */
function server(rows, status, extra) {
  var calls = [];
  env.sb.__calls = calls;
  env.sb.fetch = function (url, o) {
    calls.push({ url: url, headers: o.headers });
    return Promise.resolve({ ok: !status, status: status || 200, json: function () { return Promise.resolve(Object.assign({ history: rows, has_more: false }, extra || {})); } });
  };
  run("var Store = { mode: 'server', apiBase: '/api', session: { activeCompanyId: 7 }, epoch: function () { return 1; } };" +
    "var MastersSrv = { on: function () { return true; }, plEnsure: function () { return Promise.resolve(null); }, fail: function () {} };");
  return calls;
}
function local() { run("var Store = undefined; var MastersSrv = undefined;"); env.sb.fetch = undefined; }
function hist(id, b, p, old, nw, day) {
  return { id: id, brand_id: b, product_id: p, brand_name: P1, product_name: P2, unit: P1, old_cost: old, new_cost: nw, changed_at: day + 'T06:00:00Z', changed_on: day, changed_by_name: P1 };
}
var KNOWN = ['switchMTab', 'prmSearchInput', 'prmFilterSet', 'prmClear', 'prmAlertToggle', 'prmSetView', 'prmPriceChange', 'prmFreqSet', 'prmEditProduct', 'prmFixedOpen', 'prmTurn', 'prmRetry', 'prmLogDate', 'prmLogMore', 'prmSetPeriod', 'prmAnSet'];
function inert(html) {
  html = String(html);
  assert.ok(!/<(img|script|iframe|details|svg onload)/i.test(html), 'dangerous or forbidden tag');
  (html.match(/ on[a-z]+="[^"]*"/g) || []).forEach(function (h) {
    var code = h.slice(h.indexOf('"') + 1, -1), m = /^(\w+)\(/.exec(code);
    assert.ok(m && KNOWN.indexOf(m[1]) >= 0, 'unknown handler: ' + code);
    assert.ok(!/xss|alert/.test(code), 'data inside a handler: ' + code);
  });
}
function rowsOf(h) { return (h.match(/<input type="text" inputmode="decimal" class="prm-price"/g) || []).length; }

t('Price Manager is a section of the Price List, not a Products & Boxes tab; not for a role without cost', function () {
  seed(); local();
  var order = (run('rMasters()').match(/id="mtab-\w+"/g) || []).join(' ');
  assert.strictEqual(order, 'id="mtab-brands" id="mtab-cats" id="mtab-products" id="mtab-units"');
  var h = run('rPricelist()');
  assert.ok(h.indexOf('Back to Product Manager') >= 0 && h.indexOf('pl-tab-manage') < 0 && h.indexOf('data-v="log"') >= 0 && h.indexOf('data-v="freq"') < 0, 'only log and analytics, with a way back');
  run('_plPrm = false');
  var list = run('rPricelist() + _plListHtml(DB.products, "")');
  assert.ok(list.indexOf('pl-tab-') < 0 && list.indexOf('class="form-check-input prm-freq"') >= 0 && list.indexOf('pl-hist') >= 0, 'the list has the Frequent tick');
  run("window.__can = ['edit_masters']; _plPrm = true");
  var u = run('rPricelist() + _plListHtml(DB.products, "")');
  assert.ok(!/prm-freq|pl-hist|prm-price/.test(u), 'a role without cost gets none of it');
});

t('model-wise prices: product number, rows per brand, saved codes, inert markup', function () {
  seed(); local();
  assert.strictEqual(run("productNo(DB.products[0])"), 'P-00001');
  run("applyRows(DB.products[0], [{bid:'1',code:'A-40',v:100},{bid:'1',code:'A-80',v:150},{bid:'2',code:'',v:200}])");
  assert.strictEqual(run("JSON.stringify([DB.products[0].codes, DB.products[0].models])"), '[{"1":"A-40"},[{"bid":"1","code":"A-80","v":150}]]');
  assert.strictEqual(run("_bprRowsOf(DB.products[0]).map(function (r) { return r.bid + ':' + r.code; }).join()"), '2:,1:A-40,1:A-80');
  assert.ok(run("_partCodes(DB.products[0])").indexOf('A-80') >= 0, 'codes can be searched');
  var h = run("_prodFormHtml('np', {n:'x\"><img src=y>'}, 'P-00001', [{bid:'1',code:'\"><img src=z>',v:1}])");
  assert.ok(h.indexOf('<img') < 0 && h.indexOf('Part code / Model no / Cat no') >= 0 && h.indexOf('P-00001') >= 0);
  run("applyRows(DB.products[0], [{bid:'1',code:'A-40',v:100}])");
  assert.strictEqual(run("DB.products[0].models.length"), 0, 'a removed model row goes away');
});

t('a new product with no price has a row with Add price', function () {
  seed(); local();
  run("DB.products.push({id:'9',n:'Brand new part',cat:'DC',unit:'Nos',on:1})");
  var h = run('rPriceManager()');
  assert.ok(/Brand new part/.test(h) && /aria-label="Add a price for Brand new part"/.test(h));
  run("prmBrandF = '1'"); assert.ok(!/Brand new part/.test(run('rPriceManager()')), 'a brand filter shows only that brand');
});

t('local mode: one row per product and brand, inert, says history needs the server', function () {
  seed(); local();
  var h = run('rPriceManager()');
  assert.strictEqual(rowsOf(h), 3);
  assert.ok(/need sign-in to the server/.test(h));
  assert.ok(/>fixed<\/button>/.test(h), 'the template rate is marked');
  assert.ok(h.indexOf('<div class="prm-sub">AC') < h.indexOf('<div class="prm-sub">DC'), 'category ascending');
  inert(h);
  run("prmView = 'log'"); var log = run('rPriceManager()'); assert.ok(/needs sign-in to the server/.test(log)); inert(log);
  run("prmView = 'an'"); var an = run('rPriceManager()'); assert.ok(/needs sign-in to the server/.test(an)); inert(an);
});

t('server mode: last change, percent, user, alert count and the not-updated-today filter', async function () {
  seed();
  var day = run('prmToday()');
  var calls = server([hist(2, 2, 1, 160, 200, day), hist(1, 1, 1, 80, 100, '2026-01-01')]);
  run('rPriceManager()'); await tick();
  assert.ok(/\/api\/price-history\?limit=2000$/.test(calls[0].url), calls[0].url);
  assert.strictEqual(calls[0].headers['X-Estimator-Company'], '7');
  var h = run('rPriceManager()');
  assert.ok(/\+25\.0%/.test(h));
  assert.strictEqual(run('_prmAlertCount(_prmLatest())'), 1, 'Cable/1 is frequent and old; Cable/2 changed today');
  run('prmOldOnly = true');
  assert.strictEqual(rowsOf(run('rPriceManager()')), 2);
  run('prmFreqOnly = true');
  assert.strictEqual(rowsOf(run('rPriceManager()')), 1);
  inert(h);
});

t('history missing (404 or setup_needed): the prices still show and can be edited', async function () {
  for (var c of [[404, null], [0, { setup_needed: true }], [500, null]]) {
    seed(); server([], c[0], c[1]);
    run('rPriceManager()'); await tick();
    var h = run('rPriceManager()');
    assert.strictEqual(rowsOf(h), 3);
    assert.ok(/Prices can still be edited/.test(h), JSON.stringify(c));
    assert.strictEqual(run('_prmAlertCount(_prmLatest())'), 0, 'no alert without history');
  }
});

t('a role without cost asks the server for nothing', function () {
  seed(); var calls = server([]);
  run("window.__can = []");
  var h = run('rPriceManager()');
  assert.strictEqual(calls.length, 0);
  assert.strictEqual(rowsOf(h), 0);
});

t('more than 25% difference asks first; no keeps the old price, yes saves it', function () {
  seed(); local();
  var el = "({ value: '130', dataset: { b: '1', p: '1' } })";
  run('window.__yes = false; prmPriceChange(' + el + ')');
  assert.strictEqual(run('window.__asks.length'), 1);
  assert.strictEqual(run("DB.prices['1_1']"), 100);
  run('window.__yes = true; prmPriceChange(' + el + ')');
  assert.strictEqual(run("DB.prices['1_1']"), 130);
  run("window.__asks.length = 0; prmPriceChange({ value: '140', dataset: { b: '1', p: '1' } })");
  assert.strictEqual(run('window.__asks.length'), 0, 'a small change is saved at once');
  assert.strictEqual(run("DB.prices['1_1']"), 140);
  run("prmPriceChange({ value: '-5', dataset: { b: '1', p: '1' } })");
  assert.strictEqual(run("DB.prices['1_1']"), 140, 'a bad value is refused');
  run("window.__asks.length = 0; prmPriceChange({ value: '1000000000', dataset: { b: '1', p: '1' } })");
  assert.strictEqual(run("DB.prices['1_1']"), 140, 'a price above 99,99,99,999.99 is refused with a message, the old price stays');
  assert.strictEqual(run('window.__asks.length'), 0, 'refused before any question');
});

t('rows are paged', function () {
  seed(); local();
  run("DB.products = []; DB.prices = {}; for (var i = 0; i < 2000; i++) { DB.products.push({ id: 'x' + i, n: 'P' + i, cat: 'DC', unit: 'Nos', on: 1 }); DB.prices['1_x' + i] = 1; DB.prices['2_x' + i] = 2; }");
  var h = run('rPriceManager()');
  assert.strictEqual(rowsOf(h), 100);
  assert.ok(/of 4[,]?000/.test(h));
  run('prmPageNo = 39'); assert.strictEqual(rowsOf(run('rPriceManager()')), 100);
});

t('log and analytics: day value is the last one against the value before, inert output', async function () {
  seed();
  var day = run('prmToday()');
  var rows = [hist(3, 1, 1, 120, 90, day), hist(2, 1, 1, 100, 120, day), hist(1, 2, 1, 100, 150, day)];
  server(rows);
  run("prmView = 'log'; rPriceManager()"); await tick();
  var log = run('rPriceManager()');
  assert.strictEqual((log.match(/class="td-c prm-when"/g) || []).length, 3);
  inert(log);
  run("prmView = 'an'; prmAnProd = '1'; rPriceManager()"); await tick();
  run('rPriceManager()'); await tick();
  var an = run('rPriceManager()');
  assert.ok(/Biggest rises/.test(an) && /Biggest falls/.test(an) && /id="cv-prm"/.test(an));
  assert.ok(/\+50\.0%/.test(an), 'rise');
  assert.ok(/−10\.0%/.test(an), 'four changes: the last value (90) against the value before the day (100)');
  inert(an);
});

t('files: linked in index.html, no raw colour, price_volatile mapped from the product row', function () {
  var html = read('index.html'), css = read('css/price-manager.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(/css\/price-manager\.css[\s\S]*css\/entry-boxes\.css/.test(html));
  assert.ok(/js\/masters\.js[\s\S]*js\/price-manager\.js/.test(html));
  assert.ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(|!important/.test(css.replace(/#cnt/g, '')));
  assert.ok(/price_volatile/.test(read('js/srv-masters.js')));
});

t('Frequent prices tab: only the marked products, with the same edit boxes', function () {
  seed(); local(); run("prmView = 'freq'");
  var h = run('rPriceManager()');
  assert.strictEqual((h.match(/class="prm-price"/g) || []).length, 2, 'Cable has two brands; the unmarked product is left out');
  run("DB.products.forEach(function (p) { p.price_volatile = false; })");
  assert.ok(/No frequent prices yet/.test(run('rPriceManager()')));
  inert(h);
});

t('fixed opens the places with their own price, and a box template can go back to this price', function () {
  seed(); local();
  var h = run('rPriceManager()');
  assert.ok(/class="badge badge-info prm-fixed"[^>]*onclick="prmFixedOpen/.test(h), 'fixed is a button');
  assert.ok(/>Product<[\s\S]*>Technical<[\s\S]*>Brand<[\s\S]*>Price ₹<[\s\S]*>Last change<[\s\S]*>Frequent</.test(h), 'column order');
  assert.strictEqual(run("_prmFixedPlaces('1', '2').boxes.length"), 1);
  run("commit = function (go_) { go_(); return true; }; closeMo = function () {}; go = function () {}; prmUnfix('t1', '1', '2')");
  assert.strictEqual(run("_prmFixedPlaces('1', '2').boxes.length"), 0);
  assert.strictEqual(run('DB.boms[0].items[0].rate'), 45, 'the old figure stays as a fallback');
});

t('Dashboard card: only frequent prices, editable; nothing for a role without cost', function () {
  seed(); server([]); run("PAGE = 'dash'; prmDashShown = false");
  var shut = run('prmDashHtml()');
  assert.ok(/aria-expanded="false"/.test(shut) && shut.indexOf('dfq-price') < 0, 'closed until clicked');
  run('prmDashShown = true');
  var h = run('prmDashHtml()');
  assert.strictEqual((h.match(/class="prm-price dfq-price"/g) || []).length, 2, 'two brands of the one frequent product');
  assert.ok(h.indexOf('onchange="prmPriceChange(this)"') >= 0 && !/<img|<script/i.test(h), 'saves through the same function, hostile names stay text');
  run("window.__can = []");
  assert.strictEqual(run('prmDashHtml()'), '');
});

t('Dashboard card: the Price List button opens the card in place (no page change); a ticked product without a price shows with Add price', function () {
  seed(); server([]); run("PAGE = 'dash'; prmDashShown = false; DB.products[0].price_volatile = true");
  var h = run('prmDashHtml()');
  assert.ok(h.indexOf('id="dfq-show"') >= 0 && h.indexOf('onclick="prmDashFold()">Show prices') >= 0, 'the button toggles the card, it does not go to the Price List page');
  run("Object.keys(DB.prices).forEach(function (k) { delete DB.prices[k]; }); prmDashShown = true");
  h = run('prmDashHtml()');
  assert.ok(/No price yet/.test(h) && /Add price/.test(h), 'a ticked product without a price is listed with a way to add one');
});

t('Frequent price per brand: only the ticked brands show on the Dashboard and count as not updated; no list = every brand', function () {
  seed(); server([]); run("PAGE = 'dash'; prmDashShown = true");
  var all = run('_prmDashRows().length');
  assert.ok(all >= 2, 'no brand list: every priced brand of the frequent product');
  run("DB.products[0].vbrands = ['1']");
  var one = JSON.parse(run('JSON.stringify(_prmDashRows().map(function (r) { return r.b.id; }))'));
  assert.deepStrictEqual(one, ['1'], 'only the ticked brand');
  assert.ok(/class="prm-price dfq-price"/.test(run('prmDashHtml()')) && (run('prmDashHtml()').match(/class="prm-price dfq-price"/g) || []).length === 1, 'one price box');
  assert.strictEqual(run("_prmFreqBrand(DB.products[0], '2')"), false); assert.strictEqual(run("_prmFreqBrand(DB.products[0], '1')"), true);
  assert.ok(/1 brand/.test(run('_prmFreqNote(DB.products[0])')), 'the list shows how many brands');
  run("DB.products[0].vbrands = []"); assert.ok(/All brands/.test(run('_prmFreqNote(DB.products[0])')));
});

t('one product: brand prices, log of its own history, inert output', async function () {
  seed(); var calls = server([hist(1, '1', '1', 90, 100, '2026-12-01')]);
  run("prmProdId = '1'; prmProdBrand = ''"); run('_prmProdHtml()');
  await new Promise(function (r) { setTimeout(r, 20); });
  var h = run('_prmProdHtml()');
  assert.ok(/product_id=1/.test(calls[0].url), 'only this product is asked for');
  assert.ok(/Brand prices/.test(h) && /prm-pdl/.test(h) && /Lowest/.test(h) && /In box templates/.test(h));
  assert.ok(!/<img|<script/i.test(h));
});

(async function () {
  for (var q of queue) {
    try { await q[1](); passed++; console.log('  ok   ' + q[0]); }
    catch (e) { failed++; console.log('  FAIL ' + q[0] + '\n       ' + String(e && e.stack || e).split('\n').slice(0, 5).join('\n       ')); }
  }
  console.log('price-manager.test.js: ' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
