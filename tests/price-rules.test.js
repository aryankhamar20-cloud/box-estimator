#!/usr/bin/env node
/* Shared price rules (js/store-utils.js): the 25% check, 2-decimal money, % change, cheapest brand, import preview rows.   node tests/price-rules.test.js */
'use strict';
var assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
var sb = { window: {}, console: console }; sb.window = sb; vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'store-utils.js'), 'utf8'), sb);
var U = sb.StoreUtils, n = 0;
function t(name, fn) { fn(); n++; console.log('  ok   ' + name); }
t('25% rule: exactly 25% is fine, more asks; a new price or a removal is not a big change', function () {
  assert.strictEqual(U.isBigChange(100, 125), false); assert.strictEqual(U.isBigChange(100, 125.01), true); assert.strictEqual(U.isBigChange(100, 74), true);
  assert.strictEqual(U.isBigChange(undefined, 50), false); assert.strictEqual(U.isBigChange(100, null), false);
});
t('money has 2 decimals; % change has 2 decimals', function () {
  assert.strictEqual(U.r2(1.005), 1.01); assert.strictEqual(U.r2(2.675), 2.68); assert.strictEqual(U.pctChange(80, 100), 25); assert.strictEqual(U.pctChange(3, 4), 33.33); assert.strictEqual(U.pctChange(undefined, 4), null);
});
t('adjustPrice: percent and rupee, paise and whole rupee rounding', function () {
  assert.strictEqual(U.adjustPrice(100, 'up', 10, 0.01), 110); assert.strictEqual(U.adjustPrice(99.99, 'down', 5, 0.01), 94.99);
  assert.strictEqual(U.adjustPrice(99.5, 'up', 1, 1), 100); assert.strictEqual(U.adjustPrice(50, 'add', 2.5, 0.01), 52.5); assert.strictEqual(U.adjustPrice(50, 'sub', 60, 0.01), -10);
});
t('cheapest brand: needs two different prices; ties both win; gap to the next', function () {
  var P = { '1_9': 100, '2_9': 90, '3_9': 90, '4_9': 120 }, c = U.cheapestBrands(P, ['1', '2', '3', '4'], '9');
  assert.strictEqual(c.order.join(','), '2,3'); assert.strictEqual(c.min, 90); assert.strictEqual(c.gap, 10);
  assert.strictEqual(U.cheapestBrands(P, ['1'], '9'), null); assert.strictEqual(U.cheapestBrands({ '1_9': 5, '2_9': 5 }, ['1', '2'], '9'), null);
});
t('import preview rows: old, new, % change, over 25% flagged, unchanged counted', function () {
  var st = { brands: [{ id: '1', n: 'A', on: 1 }], products: [{ id: '1', n: 'P1' }, { id: '2', n: 'P2' }, { id: '3', n: 'P3' }], prices: { '1_1': 100, '1_2': 50, '1_3': 10 } };
  var csv = 'product_id,product,A [1]\n1,P1,110\n2,P2,50\n3,P3,20\n';
  var r = U.importPricesCSV(csv, st).report;
  assert.strictEqual(r.errors.length, 0); assert.strictEqual(r.same, 1); assert.strictEqual(r.rows.length, 2);
  assert.strictEqual(r.rows[0].pct, 10); assert.strictEqual(r.rows[0].big, false); assert.strictEqual(r.rows[1].pct, 100); assert.strictEqual(r.rows[1].big, true); assert.strictEqual(r.big.length, 1);
});
console.log('\nprice-rules.test.js: ' + n + ' passed, 0 failed');
