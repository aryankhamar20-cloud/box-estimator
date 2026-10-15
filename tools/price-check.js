#!/usr/bin/env node
/*
 * Box Estimator - quote-ready check (no dependencies, Node 14+).
 *
 *   node tools/price-check.js [file]      default: js/dev-seed.js (DEV_SEED); or a JSON file
 *
 * For every BOM template computes the unit cost with the app's effRate rule
 * (js/app.js): item.cr override, a FIXED rate (fixedRate:true), else the price
 * table value for brand+product, else the older stored item.rate. Prints template, items, cost and the number
 * of unpriced lines (effRate = 0). Exit code 1 if any template has unpriced lines.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.resolve(__dirname, '..');

function load(file) {
  if (/\.json$/i.test(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  var sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file });
  if (!sandbox.window.DEV_SEED) throw new Error('file did not set window.DEV_SEED');
  return sandbox.window.DEV_SEED;
}

var arg = process.argv[2];
var file = arg ? path.resolve(process.cwd(), arg) : path.join(ROOT, 'js', 'dev-seed.js');
var data;
try { data = load(file); } catch (e) { console.error('Cannot load ' + file + ': ' + e.message); process.exit(2); }
var prices = data.prices || {};

/* same rule as effRate()/gP() in js/app.js */
function gP(bid, pid) {
  if (!bid || !pid) return 0;
  var v = prices[bid + '_' + pid];
  return (v !== undefined && !isNaN(+v)) ? +v : 0;
}
/* same rule as tmplRate() in js/app.js: a FIXED rate (fixedRate:true), else the price table, else the older stored rate */
function effRate(item) {
  if (!item) return 0;
  if (item.cr !== null && item.cr !== undefined && !isNaN(+item.cr)) return +item.cr;
  var r = (item.rate !== undefined && item.rate !== null && !isNaN(+item.rate) && +item.rate > 0) ? +item.rate : 0;
  if (r && item.fixedRate === true) return r;
  var p = gP(item.bid, item.pid);
  return (p && !isNaN(p) && p > 0) ? +p : r;
}

function pad(s, n, right) { s = String(s); while (s.length < n) s = right ? ' ' + s : s + ' '; return s; }
function inr(n) { return Math.round(n).toLocaleString('en-IN'); }

var rows = (data.boms || []).map(function (b) {
  var items = b.items || [], cost = 0, unpriced = 0;
  items.forEach(function (it) {
    var r = effRate(it);
    if (!(r > 0)) unpriced++;
    cost += r * (+it.qty || 0);
  });
  return { id: b.id, n: b.n, items: items.length, cost: cost, unpriced: unpriced };
});

var wId = Math.max(8, Math.max.apply(null, rows.map(function (r) { return r.id.length; })));
var wN = Math.max(8, Math.max.apply(null, rows.map(function (r) { return r.n.length; })));
console.log(pad('Template', wId) + '  ' + pad('Name', wN) + '  ' + pad('Items', 5, 1) + '  ' + pad('Cost (INR)', 11, 1) + '  ' + pad('Unpriced', 8, 1));
console.log(new Array(wId + wN + 5 + 11 + 8 + 10).join('-'));
rows.forEach(function (r) {
  console.log(pad(r.id, wId) + '  ' + pad(r.n, wN) + '  ' + pad(r.items, 5, 1) + '  ' + pad(inr(r.cost), 11, 1) + '  ' + pad(r.unpriced, 8, 1));
});
var bad = rows.filter(function (r) { return r.unpriced > 0 || !(r.cost > 0); });
console.log('');
console.log(rows.length + ' templates, ' + rows.reduce(function (s, r) { return s + r.items; }, 0) + ' items, ' +
  rows.reduce(function (s, r) { return s + r.unpriced; }, 0) + ' unpriced line(s) - ' + (bad.length ? 'FAIL' : 'all templates price fully'));
process.exit(bad.length ? 1 : 0);
