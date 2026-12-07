#!/usr/bin/env node
/* Duplicate prevention and similar-name suggestions (js/similar.js).
 *   node tests/similar.test.js        (plain Node, no dependencies)
 * Part 1: the matching rules. Part 2: the real screens (tests/lib-env.js) with similar.js loaded on top. */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var S = require('../js/similar.js');
var E = require('./lib-env.js');
var ROOT = path.join(__dirname, '..');

var passed = 0, failed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack || e).toString().split('\n').slice(0, 5).join('\n       ')); }
}
function level(a, b, kind, opts) {
  var list = kind === 'cat' || kind === 'unit' || kind === 'group' ? [b] : [typeof b === 'string' ? (kind === 'customer' ? { id: 'x', name: b } : { id: 'x', n: b }) : b];
  var m = S.matches(kind || 'brand', a, Object.assign({ list: list }, opts || {}));
  return m.length ? m[0].level : null;
}

t('same after case, spaces, punctuation, word order and unit spelling', function () {
  [['Havells', ' HAVELLS '], ['ABB', 'A.B.B.'], ['DC DB', 'DCDB'], ['L&T', 'L & T'], ['MCB 32A 4P', '4P MCB 32 A'], ['MCB 32 Amp 4 Pole', 'mcb-32a-4p'],
   ['DC Cable 4 sq mm', 'DC Cable 4sqmm'], ['DC Cable 4 Sq.mm', 'Cable DC 4 mm²'], ['DC Cable 4 sq', 'dc cable 4 mm2'], ['Wire 10 Mtr', 'wire 10 meters'],
   ['1C x 4 sqmm Cable', 'Cable 1 core x 4sqmm'], ['SPD 1000V DC', 'SPD 1000VDC'], ['Fuse 1,000V', 'fuse 1000 v'], ['Box 2.50 sqmm', 'box 2.5 sqmm'],
   ['DCDB 2 In 1 Out', 'DCDB 2in1out']].forEach(function (p) {
    assert.strictEqual(level(p[0], p[1], 'brand'), 'dup', p.join(' = '));
  });
  [['Sq mm', 'sqmm'], ['Mtr', 'Meter'], ['Nos', 'No.'], ['Kg', 'KGS'], ['Set', 'Sets']].forEach(function (p) { assert.strictEqual(level(p[0], p[1], 'unit'), 'dup', p.join(' = ')); });
});

t('ratings and variants are NEVER duplicates and never warn', function () {
  [['MCB 32A', 'MCB 63A'], ['MCB 32A 2P', 'MCB 32A 4P'], ['MCB 2P 32A', 'MCB 4P 32A'], ['RCCB 30mA', 'RCCB 300mA'], ['MCB 10kA', 'MCB 10A'],
   ['DC Cable 2.5 sqmm', 'DC Cable 25 sqmm'], ['DC Cable 4 sqmm', 'DC Cable 6 sqmm'], ['SPD 600V', 'SPD 1000V'], ['Enclosure IP65', 'Enclosure IP66'],
   ['AC MCB 32A', 'DC MCB 32A'], ['DP Isolator', 'TP Isolator'], ['MC4 Connector Male', 'MC4 Connector Female'], ['MC4 Connector (+)', 'MC4 Connector (-)'],
   ['DCDB 2 In 1 Out', 'DCDB 1 In 2 Out'], ['Cable 4x6 sqmm', 'Cable 6x4 sqmm'], ['String 2 Box 1', 'String 1 Box 2'], ['Converter AC to DC', 'Converter DC to AC'],
   ['Relay 4-6A', 'Relay 6-4A'], ['AC Protection', 'DC Protection'], ['5 kW ACDB', '50 kW ACDB']].forEach(function (p) {
    var l = level(p[0], p[1], 'brand');
    assert.ok(l === null || l === 'related', p.join(' vs ') + ' -> ' + l);
  });
});

t('near matches (typo, one word more) warn but are not duplicates', function () {
  [['Polycab', 'Polycap'], ['Schneider', 'Schnieder'], ['Havells India', 'Havells'], ['Cable Gland', 'Cable Glands'], ['MCB 32A', 'MCB 32A 4P']].forEach(function (p) {
    assert.strictEqual(level(p[0], p[1], 'brand'), 'near', p.join(' ~ '));
  });
  assert.strictEqual(level('Siemens', 'Delta', 'brand'), null);
});

t('suggestions: at most 5, best first, prefix typing finds them', function () {
  var list = [1, 2, 3, 4, 5, 6, 7].map(function (i) { return { id: 'p' + i, n: 'MCB ' + i * 10 + 'A' }; }).concat([{ id: 'z', n: 'Gland' }]);
  var m = S.suggest('product', 'mcb', { list: list });
  assert.strictEqual(m.length, 5); assert.ok(m.every(function (x) { return /MCB/.test(x.name); }));
  assert.strictEqual(S.suggest('product', 'MCB 70 A', { list: list })[0].name, 'MCB 70A');
  assert.strictEqual(S.suggest('product', 'm', { list: list }).length, 0);
});

t('product: size and spec ratings decide; customers: a different detail only warns', function () {
  var cable = { id: 'p1', n: 'DC Cable', size: '4 sq mm', spec: '' };
  assert.strictEqual(level('DC  cable', cable, 'product', { rec: { size: '4sqmm' } }), 'dup');
  assert.strictEqual(level('DC Cable', cable, 'product', { rec: { size: '6 sqmm' } }), 'related');
  assert.strictEqual(level('DC Cable', cable, 'product', { rec: { size: '' } }), 'near');
  assert.strictEqual(level('DC Cable 4sqmm', cable, 'product', { rec: { size: '' } }), 'dup');
  assert.strictEqual(level('Isolator', { id: 'i', n: 'isolator', size: '', spec: '63A' }, 'product', { rec: { size: '', spec: '32A' } }), 'related');
  var c = { id: 'c1', name: 'Rajesh Patel', city: 'Surat', phone: '+91 98765 43210' };
  assert.strictEqual(level('Patel  Rajesh', c, 'customer', { rec: {} }), 'dup');
  assert.strictEqual(level('Rajesh Patel', c, 'customer', { rec: { phone: '9876543210' } }), 'dup');
  assert.strictEqual(level('Rajesh Patel', c, 'customer', { rec: { city: 'Rajkot' } }), 'near');
});

t('a rename that does not really change the name is left alone', function () {
  var a = { id: '1', n: 'Cable 4 sqmm' }, b = { id: '2', n: 'Cable 4 sq mm' };
  assert.strictEqual(S.check('brand', 'CABLE 4 SQMM', { orig: a, list: [a, b] }).dup, null);
  assert.ok(S.check('brand', 'Cable 4mm2', { orig: { id: '3', n: 'Other' }, list: [a] }).dup);
});

/* ── on the real screens ───────────────────────────────────────── */
var env = E.makeEnv({ app: ['rowActions'], confirm: false, stubs: "var mTab = 'brands', pmFilter = '', pmBrand = '', bomSearch = '';" });
function run(c) { return env.run(c); }
run(fs.readFileSync(path.join(ROOT, 'js/similar.js'), 'utf8'));
function seed() {
  env.reset();
  run("DB.units=['Nos','sqmm']; DB.product_cats=['AC Protection']; DB.bomGroups=['DCDB'];" +
    "DB.brands=[{id:'b1',n:'Polycab',cat:'Primary',on:1,note:''}]; DB.products=[{id:'p1',n:'DC Cable 4 sqmm',cat:'AC Protection',unit:'Nos',on:1,spec:'',size:''}];");
  run('__toasts.length = 0');
}
function addDialog(fn, values) {
  run(fn + '()');
  Object.keys(values).forEach(function (id) { env.getEl(id).value = values[id]; });
  run('moOk()');
}

t('Add Brand: duplicate blocked, near match asks, a different name saves', function () {
  seed(); addDialog('addBrand', { 'nb-name': 'Poly-Cab', 'nb-cat': 'Primary', 'nb-note': '' });
  assert.strictEqual(run('DB.brands.length'), 1); assert.ok(env.toasts.some(function (m) { return /same as the brand "Polycab"/.test(m); }), env.toasts.join('|'));
  seed(); env.confirms.length = 0; addDialog('addBrand', { 'nb-name': 'Polycap', 'nb-cat': 'Primary', 'nb-note': '' });
  assert.strictEqual(env.confirms.length, 1); assert.strictEqual(run('DB.brands.length'), 1, 'declined: not saved');
  run('var __ac = askConfirm; askConfirm = function (m, o, y) { y(); };'); run('moOk()');
  assert.strictEqual(run('DB.brands.length'), 2, '"Save anyway" saves'); run('askConfirm = __ac');
  seed(); addDialog('addBrand', { 'nb-name': 'Siemens', 'nb-cat': 'Primary', 'nb-note': '' });
  assert.strictEqual(run('DB.brands.length'), 2);
});

t('inline renames: duplicate refused and the old name put back', function () {
  seed(); run("DB.brands.push({id:'b2',n:'Delta',cat:'Primary',on:1,note:''})");
  var el = env.getEl('x-in');
  el.value = 'POLY CAB'; run("brandEdit('b2','n','POLY CAB',document.getElementById('x-in'))");
  assert.strictEqual(run('DB.brands[1].n'), 'Delta'); assert.strictEqual(el.value, 'Delta');
  el.dataset.old = 'Nos'; el.value = 'Sq. mm'; run("unitRename(document.getElementById('x-in'))");
  assert.deepStrictEqual(JSON.parse(run('JSON.stringify(DB.units)')), ['Nos', 'sqmm']);
  run("DB.products.push({id:'p2',n:'Gland',cat:'AC Protection',unit:'Nos',on:1,spec:'',size:''})");
  run("prodEdit('p2','n','Cable DC 4mm2',null)");
  assert.strictEqual(run('DB.products[1].n'), 'Gland');
  run("prodEdit('p2','n','DC Cable 6 sqmm',null)");
  assert.strictEqual(run('DB.products[1].n'), 'DC Cable 6 sqmm', 'another rating is a normal rename');
});

t('CSV import preview: look-alike names are errors / warnings, other ratings pass', function () {
  seed();
  function report(kind, rows) {
    return JSON.parse(run('(function () { var o = SU.' + kind + '(' + JSON.stringify(rows) + ', _mastersState()); Similar.checkImport(' +
      JSON.stringify(kind === 'importBrandsCSV' ? 'brands' : 'products') + ', _mastersState(), o.next, o.report); return JSON.stringify(o.report); })()'));
  }
  var r = report('importBrandsCSV', 'name\nPoly Cab\n');
  assert.ok(r.errors.length === 1 && /Duplicate brand/.test(r.errors[0].msg), JSON.stringify(r));
  r = report('importBrandsCSV', 'name\nPolycap\n');
  assert.ok(!r.errors.length && r.warnings.some(function (w) { return /Similar brand/.test(w.msg); }), JSON.stringify(r));
  r = report('importProductsCSV', 'name,category,unit\nDC Cable 6 sqmm,AC Protection,Nos\n');
  assert.ok(!r.errors.length && !r.warnings.length, JSON.stringify(r));
  r = report('importProductsCSV', 'name,category,unit\nGland,AC-Protection,Sq mm\n');
  assert.strictEqual(r.errors.length, 2, JSON.stringify(r));
  r = report('importBrandsCSV', 'name\nNew Co\nnew-co\n');
  assert.strictEqual(r.errors.length, 1, 'pair inside the file is reported once: ' + JSON.stringify(r));
  run("_previewMastersCsv('brands', 'name\\nPoly Cab\\n', 'x.csv')");
  assert.strictEqual(run('_mastersCsvPending'), null);
  assert.ok(/Nothing was imported/.test(env.dlg().body) && /Duplicate brand/.test(env.dlg().body));
});

t('the suggestion list has no inline handlers or markup from data', function () {
  var src = fs.readFileSync(path.join(ROOT, 'js/similar.js'), 'utf8');
  assert.ok(!/innerHTML|insertAdjacentHTML|onclick=|oninput=|eval\(|new Function/.test(src));
  assert.ok(/<script src="js\/similar\.js[^"]*"><\/script>/.test(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')), 'index.html loads it');
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
