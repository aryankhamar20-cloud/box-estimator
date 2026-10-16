#!/usr/bin/env node
/*
 * Tests for js/totals.js (computeTotals). No dependencies.
 *   node tests/totals.test.js        exits non-zero on any failure
 */
'use strict';
var path = require('path');
var T = require(path.join(__dirname, '..', 'js', 'totals.js'));
var computeTotals = T.computeTotals, round2 = T.round2;

var passed = 0, failed = 0;
function eq(actual, expected, label) {
  var ok = (typeof expected === 'number' && typeof actual === 'number')
    ? Math.abs(actual - expected) < 1e-9 : actual === expected;
  if (ok) { passed++; }
  else { failed++; console.log('FAIL  ' + label + '\n      expected ' + expected + '\n      actual   ' + actual); }
}
function section(name) { console.log('- ' + name); }

/* one BOM whose single item costs `cost` */
function bom(cost, qty, markup, name) {
  return { name: name || 'BOM', qty: qty === undefined ? 1 : qty, markup: markup, items: [{ qty: 1, rate: cost }] };
}
function isTwoDecimals(n) { return Math.abs(round2(n) - n) < 1e-9; }

section('round2');
eq(round2(1.005), 1.01, 'round2(1.005)');
eq(round2(2.675), 2.68, 'round2(2.675)');
eq(round2(-1.005), -1.01, 'round2(-1.005) half away from zero');
eq(round2(0.1 + 0.2), 0.3, 'round2(0.1+0.2)');
eq(round2(NaN), 0, 'round2(NaN)');
eq(round2(Infinity), 0, 'round2(Infinity)');
eq(round2(1e-9), 0, 'round2(tiny exponent number)');

section('simple case: cost 1000, markup 20, no extras');
var t = computeTotals([bom(1000, 1)], { defaultMarkup: 20 });
eq(t.subtotal, 1200, 'subtotal');
eq(t.gst, 0, 'no gst when gst flag off');
eq(t.taxable, 1200, 'taxable');
eq(t.payable, 1200, 'payable');
eq(t.roundOff, 0, 'roundOff');
eq(t.cost, 1000, 'cost');
eq(t.lines.length, 1, 'one line');
eq(t.lines[0].amount, 1200, 'line amount');

section('0% markup is valid (not turned into a default)');
t = computeTotals([bom(1000, 1)], { defaultMarkup: 0 });
eq(t.subtotal, 1000, '0 markup subtotal');
t = computeTotals([bom(1000, 1, 0)], { defaultMarkup: 25 });
eq(t.subtotal, 1000, 'BOM markup 0 beats default 25');
t = computeTotals([{ qty: 1, markup: 10, items: [{ qty: 1, rate: 1000, markup: 0 }] }], { defaultMarkup: 25 });
eq(t.subtotal, 1000, 'item markup 0 beats BOM and default');
t = computeTotals([bom(1000, 1)], {});
eq(t.subtotal, 1000, 'missing defaultMarkup means 0, not 20');

section('0% GST is valid, missing GST rate falls back to 18');
t = computeTotals([bom(1000, 1, 0)], { gst: true, gstRate: 0 });
eq(t.gst, 0, 'gst at 0%');
eq(t.gstRate, 0, 'gstRate stays 0');
eq(t.payable, 1000, 'payable at 0% gst');
t = computeTotals([bom(1000, 1, 0)], { gst: true });
eq(t.gstRate, 18, 'missing gstRate defaults to 18');
eq(t.gst, 180, 'gst at default 18%');
t = computeTotals([bom(1000, 1, 0)], { gst: true, gstRate: NaN });
eq(t.gstRate, 18, 'NaN gstRate defaults to 18');
t = computeTotals([bom(1000, 1, 0)], { gst: true, gstRate: '5' });
eq(t.gst, 50, 'string gstRate "5" is accepted');
t = computeTotals([bom(1000, 1, 0)], { gst: false, gstRate: 18 });
eq(t.gst, 0, 'gst flag off means no gst');
eq(t.gstEnabled, false, 'gstEnabled false');

section('discount percent');
t = computeTotals([bom(100000, 1, 0)], { discount: 10, discountType: 'percent' });
eq(t.discount, 10000, 'percent discount amount');
eq(t.discountPct, 10, 'discountPct');
eq(t.taxable, 90000, 'taxable after percent discount');
t = computeTotals([bom(1000, 1, 0)], { discount: 150 });
eq(t.discount, 1000, 'percent above 100 is capped at 100');
eq(t.taxable, 0, 'taxable zero when fully discounted');
t = computeTotals([bom(1000, 1, 0)], { discount: -5 });
eq(t.discount, 0, 'negative percent discount ignored');

section('discount amount');
t = computeTotals([bom(100000, 1, 0)], { discount: 2500.5, discountType: 'amount' });
eq(t.discount, 2500.5, 'amount discount');
eq(t.discountType, 'amount', 'discountType');
eq(t.taxable, 97499.5, 'taxable after amount discount');
eq(t.discountPct, 2.5, 'discountPct derived (rounded 2dp)');
t = computeTotals([bom(1000, 1, 0)], { discount: 5000, discountType: 'amount' });
eq(t.discount, 1000, 'amount discount never exceeds subtotal');
eq(t.taxable, 0, 'taxable never negative');
eq(t.payable, 0, 'payable zero');
t = computeTotals([bom(1000, 1, 0)], { discount: -50, discountType: 'amount' });
eq(t.discount, 0, 'negative amount discount ignored');

section('discount base: subtotal by default, gross on request');
t = computeTotals([bom(1000, 1, 0)], { freight: 100, discount: 10 });
eq(t.discount, 100, 'default: percent of BOM subtotal only');
eq(t.taxable, 1000, 'taxable = 1000 + 100 - 100');
t = computeTotals([bom(1000, 1, 0)], { freight: 100, discount: 10, discountBase: 'gross' });
eq(t.discount, 110, 'gross: percent of subtotal + freight');

section('freight and other charges');
t = computeTotals([bom(10000, 1, 0)], { freight: 500, other: 250.255 });
eq(t.freight, 500, 'freight');
eq(t.other, 250.26, 'other rounded to 2 decimals');
eq(t.taxable, 10750.26, 'taxable includes charges');
t = computeTotals([bom(10000, 1, 0)], { freight: 500, other: 250, gst: true, gstRate: 18 });
eq(t.gst, 1935, 'gst is on subtotal + freight + other');
eq(t.grand, 12685, 'grand');

section('negative charges are clamped to zero');
t = computeTotals([bom(10000, 1, 0)], { freight: -500, other: -1 });
eq(t.freight, 0, 'negative freight clamped');
eq(t.other, 0, 'negative other clamped');
eq(t.taxable, 10000, 'taxable unaffected');
t = computeTotals([bom(10000, 1, 0)], { freight: 'abc', other: null });
eq(t.freight, 0, 'non-numeric freight is 0');
eq(t.other, 0, 'null other is 0');
t = computeTotals([{ qty: 1, items: [{ qty: -2, rate: 100 }, { qty: 1, rate: -50 }] }], {});
eq(t.subtotal, 0, 'negative qty and negative rate are clamped to 0');

section('round off to the nearest rupee, shown as its own line');
t = computeTotals([bom(1000.4, 1, 0)], {});
eq(t.grand, 1000.4, 'grand keeps paise');
eq(t.payable, 1000, 'payable is whole');
eq(t.roundOff, -0.4, 'roundOff negative');
t = computeTotals([bom(1000.5, 1, 0)], {});
eq(t.payable, 1001, 'x.50 rounds up');
eq(t.roundOff, 0.5, 'roundOff positive');
t = computeTotals([bom(999.99, 1, 0)], { gst: true, gstRate: 18 });
eq(t.gst, 180, 'gst 999.99 x 18% = 179.9982 -> 180.00');
eq(t.grand, 1179.99, 'grand');
eq(t.payable, 1180, 'payable');
eq(t.roundOff, 0.01, 'roundOff');
eq(isTwoDecimals(t.roundOff), true, 'roundOff has at most 2 decimals');
eq(Math.round(t.payable), t.payable, 'payable is an integer');
eq(round2(t.grand + t.roundOff), t.payable, 'grand + roundOff = payable');

section('rounding is stable with many small lines');
var items = [];
for (var i = 0; i < 100; i++) items.push({ qty: 3, rate: 0.333 });   /* unit sell 0.33 at 0% */
t = computeTotals([{ qty: 1, items: items }], {});
eq(t.lines[0].items[0].unitSell, 0.33, 'unit sell rounded per line');
eq(t.lines[0].items[0].amount, 0.99, 'line amount = round2(unitSell x qty)');
eq(t.subtotal, 99, '100 lines x 0.99 = 99.00 exactly (no float drift)');
var items2 = [];
for (var j = 0; j < 1000; j++) items2.push({ qty: 1, rate: 0.1 });
t = computeTotals([{ qty: 1, items: items2 }], {});
eq(t.subtotal, 100, '1000 x 0.10 = 100.00 exactly');
var odd = [];
for (var k = 0; k < 37; k++) odd.push({ qty: 1.5, rate: 13.37, markup: 17.5 });
t = computeTotals([{ qty: 3, items: odd }], { gst: true, gstRate: 18, freight: 123.45 });
var sumItems = 0; t.lines[0].items.forEach(function (x) { sumItems = round2(sumItems + x.amount); });
eq(t.lines[0].unitSell, sumItems, 'BOM unit sell = sum of rounded item amounts');
eq(t.lines[0].amount, round2(t.lines[0].unitSell * 3), 'BOM amount = round2(unit x qty)');
eq(t.subtotal, t.lines[0].amount, 'subtotal = sum of BOM amounts');
eq(isTwoDecimals(t.gst) && isTwoDecimals(t.grand) && isTwoDecimals(t.taxable), true, 'all parts have 2 decimals');
eq(round2(t.taxable + t.gst), t.grand, 'grand = taxable + gst');

section('BOM quantity greater than 1');
t = computeTotals([{ name: 'Box', qty: 5, markup: 20, items: [{ qty: 2, rate: 100 }, { qty: 1, rate: 50.55 }] }], {});
eq(t.lines[0].unitSell, 300.66, 'unit sell of one box (240 + 60.66)');
eq(t.lines[0].amount, 1503.3, 'BOM amount = unit x 5');
eq(t.subtotal, 1503.3, 'subtotal');
eq(t.lines[0].cost, 1252.75, 'cost = (200 + 50.55) x 5');
eq(t.cost, 1252.75, 'total cost');
t = computeTotals([{ qty: 0, items: [{ qty: 1, rate: 100 }] }], {});
eq(t.lines[0].qty, 1, 'BOM qty below 1 becomes 1');
t = computeTotals([{ qty: 2.6, items: [{ qty: 1, rate: 100 }] }], {});
eq(t.lines[0].qty, 3, 'BOM qty is a whole number');
t = computeTotals([bom(1000, 2, 0, 'A'), bom(500, 3, 0, 'B')], { freight: 100 });
eq(t.subtotal, 3500, 'two BOMs: 2x1000 + 3x500');
eq(t.lines[0].amount + t.lines[1].amount, t.subtotal, 'BOM lines add up to subtotal');

section('decimal item quantity (metres)');
t = computeTotals([{ qty: 1, items: [{ qty: 1.5, rate: 40 }] }], { defaultMarkup: 10 });
eq(t.lines[0].items[0].unitSell, 44, 'unit sell 40 +10%');
eq(t.lines[0].items[0].amount, 66, '1.5 m x 44');

section('AUDIT example 1: BOM 100,000 + freight 1,000 at 18% GST = 119,180');
t = computeTotals([bom(100000, 1, 0)], { freight: 1000, gst: true, gstRate: 18 });
eq(t.subtotal, 100000, 'subtotal');
eq(t.taxable, 101000, 'taxable');
eq(t.gst, 18180, 'gst');
eq(t.grand, 119180, 'grand');
eq(t.roundOff, 0, 'roundOff');
eq(t.payable, 119180, 'payable');

section('AUDIT example 2: BOM 100,000 with 10% discount at 18% GST = 106,200');
t = computeTotals([bom(100000, 1, 0)], { discount: 10, discountType: 'percent', gst: true, gstRate: 18 });
eq(t.discount, 10000, 'discount');
eq(t.taxable, 90000, 'taxable');
eq(t.gst, 16200, 'gst');
eq(t.payable, 106200, 'payable');

section('markup 20% on cost, full chain with every part');
t = computeTotals([bom(83333.33, 1, 20)], { freight: 1500, other: 500, discount: 5, gst: true, gstRate: 18 });
eq(t.lines[0].unitSell, 100000, 'unit sell 83333.33 x 1.2 = 99999.996 -> 100000.00');
eq(t.subtotal, 100000, 'subtotal rounds to 100,000.00');
eq(t.discount, 5000, '5% of subtotal');
eq(t.taxable, 97000, 'taxable = 100000 + 1500 + 500 - 5000');
eq(t.gst, 17460, 'gst');
eq(t.payable, 114460, 'payable');

section('empty and missing input never produce NaN');
t = computeTotals([], {});
eq(t.payable, 0, 'empty payable');
eq(t.subtotal, 0, 'empty subtotal');
t = computeTotals(undefined, undefined);
eq(t.payable, 0, 'undefined input payable');
t = computeTotals([{ items: [{}] }], { freight: NaN });
eq(t.payable, 0, 'blank item payable');
eq(isNaN(t.grand), false, 'grand not NaN');

section('tax hook is optional and only passed through');
t = computeTotals([bom(1000, 1, 0)], { gst: true, gstRate: 18, taxHook: function (c) { return { half: c.gst / 2 }; } });
eq(t.taxBreakup && t.taxBreakup.half, 90, 'taxBreakup from hook');
t = computeTotals([bom(1000, 1, 0)], {});
eq(t.taxBreakup, undefined, 'no taxBreakup without hook');

section('exact decimal rounding (QA 1: half-paisa errors)');
t = computeTotals([bom(50, 1, 33.33)], {});
eq(t.lines[0].unitSell, 66.67, '50 at 33.33% markup = 66.665 -> 66.67 (not 66.66)');
t = computeTotals([bom(0.5, 3, 0)], {});
eq(t.subtotal, 1.5, '0.5 x 3');
t = computeTotals([bom(1.005, 1, 0)], {});
eq(t.subtotal, 1.01, '1.005 rounds half up');
/* independent exact-decimal oracle (BigInt, integer micro-units) against the engine on 3000 random lines */
function oracleSell(rate, mk) {
  var A = BigInt(Math.round(rate * 1e6)), B = BigInt(Math.round((100 + mk) * 1e6));
  var num = A * B * 100n, den = 1000000000000n * 100n;
  return Number((num * 2n + den) / (2n * den)) / 100;
}
var seed = 12345; function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
var bad = 0;
for (var i = 0; i < 3000; i++) {
  var rate = Math.round(rnd() * 500000) / 100, mk = Math.round(rnd() * 6000) / 100;
  var got = computeTotals([bom(rate, 1, mk)], {}).lines[0].unitSell;
  if (got !== oracleSell(rate, mk)) bad++;
}
eq(bad, 0, 'engine unit sell equals the exact oracle on 3000 random rate/markup pairs');

section('negative zero never leaves the engine (QA-2: gstRate "-0" came back as -0 and Intl formats it "-0")');
(function () {
  var t0 = computeTotals([bom(100, 1, 0)], { gst: true, gstRate: '-0' });
  eq(Object.is(t0.gstRate, -0), false, 'gstRate "-0" is +0');
  var t1 = computeTotals([bom(100, 1, '-0')], { gst: true, gstRate: -0, defaultMarkup: -0, freight: -0, other: '-0', discount: -0 });
  var neg = [];
  (function scan(o, p) { if (typeof o === 'number' && Object.is(o, -0)) neg.push(p); else if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { scan(o[k], p + '.' + k); }); })(t1, 'T');
  eq(neg.join(','), '', 'no -0 anywhere in the result');
})();

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
