#!/usr/bin/env node
/*
 * js/totals.js against tests/fixtures/totals-fixtures.json (the same file db/tests/parity.sql runs against estimator.compute_quote).
 *   node tests/totals-fixtures.test.js        exits non-zero on any failure
 *
 * Two checks per fixture:
 *   1. js/totals.js still returns exactly the numbers stored in the file (regression of the money rules);
 *   2. for the fixtures the server must reproduce ("sql": "compare") an INDEPENDENT exact-decimal oracle
 *      (BigInt, integer cents, half away from zero) gives the same numbers - so the file is not just a copy of the code.
 */
'use strict';
var fs = require('fs'), path = require('path');
var T = require(path.join(__dirname, '..', 'js', 'totals.js'));
var file = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'totals-fixtures.json'), 'utf8'));
var fixtures = file.fixtures;

var passed = 0, failed = 0;
function ok(cond, label) {
  if (cond) passed++;
  else { failed++; if (failed <= 25) console.log('FAIL  ' + label); }
}

/* ---------- 1. regression against js/totals.js ---------- */
function run(input) {
  return T.computeTotals(input.boms, {
    defaultMarkup: input.defaultMarkup, freight: input.freight, other: input.other, discount: input.discount,
    discountType: input.discountType, discountBase: input.discountBase, gst: input.gst, gstRate: input.gstRate
  });
}
fixtures.forEach(function (f) {
  var t = run(f.input), e = f.expected;
  ['subtotal', 'freight', 'other', 'discount', 'taxable', 'gst', 'grand', 'roundOff', 'payable', 'cost'].forEach(function (k) {
    ok(t[k] === e[k], f.id + ' ' + k + ': js/totals.js gives ' + t[k] + ', the file has ' + e[k] + '  (' + f.label + ')');
  });
  ok(t.lines.length === e.lines.length, f.id + ' number of BOM lines');
  t.lines.forEach(function (l, i) {
    var x = e.lines[i] || {};
    ok(l.qty === x.qty && l.unitSell === x.unitSell && l.amount === x.amount && l.cost === x.cost, f.id + ' BOM ' + (i + 1) + ' numbers');
    l.items.forEach(function (m, j) {
      var y = (x.items || [])[j] || {};
      ok(m.unitSell === y.unitSell && m.amount === y.amount && m.cost === y.cost, f.id + ' BOM ' + (i + 1) + ' line ' + (j + 1) + ' numbers');
    });
  });
});

/* ---------- 2. independent oracle (integer arithmetic) ---------- */
function toInt(x, scale) { return BigInt(Math.round(x * scale)); }                 /* inputs have at most the scale's decimals */
function divHalfUp(a, d) { return (a * 2n + d) / (2n * d); }                      /* a >= 0 */
function fromCents(c) { return Number(c) / 100; }
function oracle(input) {
  var defMk = toInt(input.defaultMarkup, 100);                                    /* hundredths of a percent */
  var subtotal = 0n, cost = 0n, lines = [];
  input.boms.forEach(function (b) {
    var bomMk = (b.markup === undefined || b.markup === null) ? defMk : toInt(b.markup, 100);
    var unitSell = 0n, unitCost = 0n, items = [];
    b.items.forEach(function (i) {
      var mk = (i.markup === undefined || i.markup === null) ? bomMk : toInt(i.markup, 100);
      var rate = toInt(i.rate, 100), qty = toInt(i.qty, 1000);                     /* cents, thousandths */
      var uSell = divHalfUp(rate * (10000n + mk), 10000n);                         /* cents: rate x (100 + mk) / 100 */
      var amount = divHalfUp(uSell * qty, 1000n);
      var c = divHalfUp(rate * qty, 1000n);
      items.push({ unitSell: uSell, amount: amount, cost: c });
      unitSell += amount; unitCost += c;
    });
    var bq = BigInt(b.qty);
    lines.push({ qty: Number(bq), unitSell: unitSell, amount: unitSell * bq, cost: unitCost * bq, items: items });
    subtotal += unitSell * bq; cost += unitCost * bq;
  });
  var freight = toInt(input.freight, 100), other = toInt(input.other, 100);
  var base = input.discountBase === 'gross' ? subtotal + freight + other : subtotal;
  var discount;
  if (input.discountType === 'percent') discount = divHalfUp(base * toInt(input.discount, 100), 10000n);
  else discount = toInt(input.discount, 100);
  if (discount > base) discount = base;
  var taxable = subtotal + freight + other - discount; if (taxable < 0n) taxable = 0n;
  var gst = input.gst ? divHalfUp(taxable * toInt(input.gstRate, 100), 10000n) : 0n;
  var grand = taxable + gst;
  var payable = divHalfUp(grand, 100n) * 100n;                                     /* whole rupee, half up */
  return { subtotal: subtotal, freight: freight, other: other, discount: discount, taxable: taxable, gst: gst, grand: grand,
    roundOff: payable - grand, payable: payable, cost: cost, lines: lines };
}
var compared = 0;
fixtures.forEach(function (f) {
  if (f.sql !== 'compare') return;
  compared++;
  var o = oracle(f.input), e = f.expected;
  ['subtotal', 'freight', 'other', 'discount', 'taxable', 'gst', 'grand', 'roundOff', 'cost'].forEach(function (k) {
    ok(fromCents(o[k]) === e[k], f.id + ' oracle ' + k + ': ' + fromCents(o[k]) + ' vs file ' + e[k] + '  (' + f.label + ')');
  });
  ok(Number(o.payable) / 100 === e.payable, f.id + ' oracle payable ' + (Number(o.payable) / 100) + ' vs ' + e.payable);
  o.lines.forEach(function (l, i) {
    var x = e.lines[i];
    ok(fromCents(l.unitSell) === x.unitSell && fromCents(l.amount) === x.amount && fromCents(l.cost) === x.cost, f.id + ' oracle BOM ' + (i + 1));
    l.items.forEach(function (m, j) {
      ok(fromCents(m.unitSell) === x.items[j].unitSell && fromCents(m.amount) === x.items[j].amount, f.id + ' oracle BOM ' + (i + 1) + ' line ' + (j + 1) + ' (' + f.label + ')');
    });
  });
});

/* ---------- 3. shape of the file ---------- */
ok(fixtures.length >= 60, 'at least 60 fixtures (' + fixtures.length + ')');
ok(compared >= 50, 'at least 50 fixtures are compared with the server (' + compared + ')');
var ids = {}; fixtures.forEach(function (f) { ok(!ids[f.id], 'unique id ' + f.id); ids[f.id] = 1; });
['reject', 'skip'].forEach(function (k) { ok(fixtures.some(function (f) { return f.sql === k; }), 'there is a ' + k + ' fixture'); });
/* the edges named in the brief are present */
['50 at 33.33%', 'GST rate 0', 'percent discount 150', 'freight -500', 'round off up', 'rate 1.005', 'rate 0.145', '0.33 x 1.5'].forEach(function (s) {
  ok(fixtures.some(function (f) { return f.label.indexOf(s) >= 0; }), 'fixture "' + s + '" exists');
});
/* the "reject" fixtures really are inputs the server must refuse */
fixtures.forEach(function (f) {
  if (f.sql !== 'reject') return;
  var i = f.input, bad = false;
  if (i.freight < 0 || i.other < 0 || i.discount < 0 || (i.discountType === 'percent' && i.discount > 100)) bad = true;
  if (Math.round(i.freight * 100) !== i.freight * 100 || Math.round(i.other * 100) !== i.other * 100) bad = true;
  i.boms.forEach(function (b) {
    if (!(b.qty >= 1) || Math.floor(b.qty) !== b.qty) bad = true;
    b.items.forEach(function (x) { if (x.qty < 0 || x.rate < 0 || Math.abs(x.rate * 100 - Math.round(x.rate * 100)) > 1e-9) bad = true; });
  });
  ok(bad, f.id + ' is marked reject but looks valid: ' + f.label);
});

console.log('\n' + fixtures.length + ' fixtures (' + compared + ' compared with the server), ' + passed + ' checks passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
