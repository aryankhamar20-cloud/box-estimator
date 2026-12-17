#!/usr/bin/env node
/* The side filters of New Quote, step 1 (js/bom-filters.js): what is read from a BOM, which groups a type shows,
 * the counts, OR / AND, and the cost group.   node tests/bom-filters.test.js     (plain Node, no dependencies)
 * All data below is invented; the names look like real BOM names. */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
global.window = { document: {} };                    // the page the module redraws (no elements: no focus to restore)
global.window.SearchMatch = require('../js/search-match.js');
var F = require('../js/bom-filters.js');

var passed = 0, failed = 0, cases = [];
function t(name, fn) { cases.push({ name: name, fn: fn }); }

var DB = {
  brands: [{ id: 'hv', n: 'Havells' }, { id: 'el', n: 'Elmex' }, { id: 'ab', n: 'ABB' }],
  products: [
    { id: 'spd', n: 'DC SPD', spec: '600Vdc/1000Vdc Type-2 40kA', size: '1000Vdc' },
    { id: 'mcb', n: 'AC MCB', spec: '16A/25A/32A/63A 2P/4P 230-415Vac', size: '32A 4P' },
    { id: 'box', n: 'Enclosure Box - Small', spec: 'IP65', size: 'Small 200x150x100 mm' }
  ]
};
function bom(id, n, cat, specs, items, cost) {
  return { id: id, n: n, cat: cat, specs: specs, tags: [], cost: cost, items: (items || []).map(function (x) { return { pid: x[0], bid: x[1], qty: 1 }; }) };
}
var BOMS = [
  bom('d11', 'DCDB 1IN1OUT FST 600V', 'DCDB', '1IN/1OUT, Fuse+SPD+TB, 600Vdc', [['spd', 'el']], 1300),
  bom('d22', 'DCDB 2IN2OUT 600V', 'DCDB', '2IN/2OUT, 600Vdc', [['spd', 'el']], 2600),
  bom('d22h', 'DCDB 2IN2OUT 1000V', 'DCDB', '2IN/2OUT, 1000Vdc', [['spd', 'hv']], 6000),
  bom('dq', 'DCDB with SPD', 'DCDB', 'box only', [['spd', 'el']], 900),
  bom('a1', 'ACDB 1Ph MST 25A/32A', 'ACDB 1Ph', '1Ph MCB+SPD, 230Vac', [['mcb', 'hv']], 1000),
  bom('a3', 'ACDB 3Ph MST 63A', 'ACDB 3Ph', '63A 3Ph, 415Vac', [['mcb', 'ab']], 12000),
  bom('aq', 'ACDB standard', 'ACDB 3Ph', '', [['mcb', 'hv']], 60000),
  bom('smb', 'String Monitoring 10CH', 'SMB', '10 Channel, 1000Vdc', [['box', 'el']], 30000)
];
var cost = function (b) { return b.cost; };
function run(sel, opts) {
  opts = opts || {};
  var m = F.model({ all: BOMS, pool: opts.pool, products: DB.products, brands: DB.brands, cost: opts.noCost ? null : cost, sel: sel });
  m.shown = BOMS.filter(m.match).map(function (b) { return b.id; });
  m.keys = m.groups.map(function (g) { return g.key; });
  m.opts = function (key) {
    var g = m.groups.filter(function (x) { return x.key === key; })[0];
    return g ? g.options.map(function (o) { return o.label + ':' + o.count; }) : null;
  };
  return m;
}
function on() { var s = {}; [].slice.call(arguments).forEach(function (p) { (s[p[0]] || (s[p[0]] = {}))[p[1]] = true; }); return s; }

t('type is the BOM group without the phase', function () {
  assert.strictEqual(F.typeOf('ACDB 1Ph'), 'ACDB');
  assert.strictEqual(F.typeOf('ACDB 3 Phase'), 'ACDB');
  assert.strictEqual(F.typeOf('AC Isolator'), 'AC Isolator');
  assert.strictEqual(F.typeOf('ACDB+NVR'), 'ACDB+NVR');
  assert.strictEqual(F.typeOf(''), 'Other');
});

t('nothing ticked: Type, Brand and Price only; every BOM shown', function () {
  var m = run({});
  assert.deepStrictEqual(m.keys, ['type', 'brand', 'price']);
  assert.deepStrictEqual(m.opts('type'), ['DCDB:4', 'ACDB:3', 'SMB:1']);
  assert.deepStrictEqual(m.opts('brand'), ['ABB:1', 'Elmex:4', 'Havells:3']);
  assert.strictEqual(m.shown.length, BOMS.length);
  assert.strictEqual(m.active, 0);
});

t('DCDB shows In / Out and Voltage, not Phase or Ampere; values from the name, then the parts', function () {
  var m = run(on(['type', 'DCDB']));
  assert.deepStrictEqual(m.keys, ['type', 'io', 'v', 'brand', 'price']);
  assert.deepStrictEqual(m.opts('io'), ['1 In 1 Out:1', '2 In 2 Out:2']);
  assert.deepStrictEqual(m.opts('v'), ['600 V:2', '1000 V:2']);       /* dq states no voltage: its SPD says 1000V */
});

t('ACDB shows Phase and Ampere, not Voltage', function () {
  var m = run(on(['type', 'ACDB']));
  assert.deepStrictEqual(m.keys, ['type', 'ph', 'a', 'brand', 'price']);
  assert.deepStrictEqual(m.opts('ph'), ['1 Phase:1', '3 Phase:2']);
  assert.deepStrictEqual(m.opts('a'), ['25 A:1', '32 A:2', '63 A:1']);  /* aq states no ampere: its MCB says 32A */
});

t('a channel count stands for the inputs when no in / out is written', function () {
  var m = run(on(['type', 'SMB']));
  assert.deepStrictEqual(m.opts('io'), ['10 Strings:1']);
});

t('OR inside a group, AND between groups; counts follow the other groups', function () {
  var m = run(on(['type', 'DCDB'], ['io', '2x2']));
  assert.deepStrictEqual(m.shown, ['d22', 'd22h']);
  assert.deepStrictEqual(m.opts('io'), ['1 In 1 Out:1', '2 In 2 Out:2']);   /* its own group does not narrow its counts */
  assert.deepStrictEqual(m.opts('v'), ['600 V:1', '1000 V:1']);
  assert.deepStrictEqual(run(on(['type', 'DCDB'], ['v', '600'], ['v', '1000'])).shown, ['d11', 'd22', 'd22h', 'dq']);
  assert.deepStrictEqual(run(on(['type', 'DCDB'], ['io', '2x2'], ['v', '600'])).shown, ['d22']);
  assert.deepStrictEqual(run(on(['type', 'DCDB'], ['v', '600'], ['brand', 'Havells'])).shown, []);
});

t('two types: a group of one type does not empty the other', function () {
  var m = run(on(['type', 'DCDB'], ['type', 'ACDB'], ['v', '600']));
  assert.deepStrictEqual(m.keys, ['type', 'io', 'v', 'ph', 'a', 'brand', 'price']);
  assert.deepStrictEqual(m.shown, ['d11', 'd22', 'a1', 'a3', 'aq']);
  assert.deepStrictEqual(m.opts('type'), ['DCDB:2', 'ACDB:3', 'SMB:0']);
});

t('unticking a type drops the ticks of its own groups', function () {
  var sel = on(['type', 'DCDB'], ['v', '600'], ['brand', 'Elmex']);
  delete sel.type.DCDB;
  var m = run(sel);
  assert.ok(!sel.v && !sel.type, JSON.stringify(sel));
  assert.ok(sel.brand.Elmex);
  assert.strictEqual(m.active, 1);
});

t('a value that left the catalogue is unticked', function () {
  var sel = on(['type', 'Gone'], ['brand', 'Nobody']);
  assert.strictEqual(run(sel).shown.length, BOMS.length);
  assert.deepStrictEqual(sel, {});
});

t('price ranges: only those present; none, and no price tick, without the cost right', function () {
  assert.deepStrictEqual(run({}).opts('price'), ['Under ₹2,500:3', '₹2,500 to ₹5,000:1', '₹5,000 to ₹10,000:1',
    '₹10,000 to ₹25,000:1', '₹25,000 to ₹50,000:1', '₹50,000 and above:1']);
  assert.deepStrictEqual(run(on(['price', 'p1'])).shown, ['d11', 'dq', 'a1']);
  var sel = on(['price', 'p1']), m = run(sel, { noCost: true });
  assert.deepStrictEqual(m.keys, ['type', 'brand']);
  assert.strictEqual(m.shown.length, BOMS.length);
  assert.ok(!sel.price);
});

t('counts are of what the search left; a ticked value stays listed at 0', function () {
  var pool = [BOMS[0], BOMS[4]];
  var m = run({}, { pool: pool });
  assert.deepStrictEqual(m.opts('type'), ['DCDB:1', 'ACDB:1', 'SMB:0']);
  assert.deepStrictEqual(m.opts('brand'), ['Elmex:1', 'Havells:1']);
  assert.deepStrictEqual(run(on(['brand', 'ABB']), { pool: pool }).opts('brand'), ['ABB:0', 'Elmex:1', 'Havells:1']);
});

t('the panel: ticks stay between draws, names are escaped, Clear only when something is ticked', function () {
  F.clear();
  var db = { products: DB.products, brands: [{ id: 'hv', n: '<b>"H"' }] };
  var v = F.view(BOMS, BOMS, db, null);
  assert.ok(v.html.indexOf('<b>') < 0 && v.html.indexOf('bf-clear') < 0 && v.html.indexOf('Price') < 0);
  assert.ok(F.view(BOMS, BOMS, db, cost).html.indexOf('Price (cost)') > 0);
  var draws = 0;
  global.window.go = function () { draws++; };
  F.toggle('type', 'DCDB', true);
  v = F.view(BOMS, BOMS, db, cost);
  assert.strictEqual(draws, 1);
  assert.strictEqual(F.count(), 1);
  assert.ok(/data-v="DCDB" checked/.test(v.html) && v.html.indexOf('bf-clear') > 0 && /Filters \(1\)/.test(F.buttonHtml()));
  assert.strictEqual(BOMS.filter(v.match).length, 4);
  F.clearAll();
  assert.strictEqual(F.count(), 0);
});

/* the technical fields (t.attrs, docs/BOM_ATTRS_CONTRACT.md) */
function filledBoms() {
  var add = function (b, attrs) { return Object.assign({}, b, { attrs: attrs }); };
  return [
    add(BOMS[0], { 'in': '3', out: '3', vdc: '1100', amp: '16', prot: 'DC MCB', ip: 'IP66', kw: '5' }),
    BOMS[1], BOMS[2], BOMS[3],
    add(BOMS[4], { ph: '3', mcb: '40', ip: 'IP65' }),
    BOMS[5], add(BOMS[6], {}), BOMS[7]
  ];
}
function runFilled(sel) {
  var list = filledBoms(), m = F.model({ all: list, products: DB.products, brands: DB.brands, cost: null, sel: sel });
  m.shown = list.filter(m.match).map(function (b) { return b.id; });
  m.keys = m.groups.map(function (g) { return g.key; });
  m.opts = function (key) {
    var g = m.groups.filter(function (x) { return x.key === key; })[0];
    return g ? g.options.map(function (o) { return o.label + ':' + o.count; }) : null;
  };
  return m;
}

t('a filled field wins over the text; the other boxes still read the text', function () {
  var m = runFilled(on(['type', 'DCDB']));
  assert.deepStrictEqual(m.keys, ['type', 'io', 'v', 'a', 'prot', 'ip', 'kw', 'brand']);
  assert.deepStrictEqual(m.opts('io'), ['2 In 2 Out:2', '3 In 3 Out:1']);
  assert.deepStrictEqual(m.opts('v'), ['600 V:1', '1000 V:2', '1100 V:1']);
  assert.deepStrictEqual(m.opts('a'), ['16 A:1']);
  assert.deepStrictEqual(m.opts('prot'), ['DC MCB:1']);
  assert.deepStrictEqual(m.opts('ip'), ['IP66:1']);
  assert.deepStrictEqual(m.opts('kw'), ['5 kW:1']);
  assert.deepStrictEqual(runFilled(on(['type', 'DCDB'], ['prot', 'DC MCB'], ['ip', 'IP66'])).shown, ['d11']);
});

t('AC: phase and ampere from the fields; new groups only for a ticked type that has them', function () {
  var m = runFilled(on(['type', 'ACDB']));
  assert.deepStrictEqual(m.keys, ['type', 'ph', 'a', 'ip', 'brand']);
  assert.deepStrictEqual(m.opts('ph'), ['3 Phase:3']);
  assert.deepStrictEqual(m.opts('a'), ['32 A:1', '40 A:1', '63 A:1']);
  assert.deepStrictEqual(runFilled(on(['type', 'SMB'])).keys, ['type', 'io', 'v', 'brand']);
  assert.deepStrictEqual(runFilled({}).keys, ['type', 'brand']);
  assert.deepStrictEqual(runFilled(on(['type', 'DCDB'], ['type', 'SMB'], ['ip', 'IP66'])).shown, ['d11', 'smb']);
});

t('a field of another box kind is not read', function () {
  var f = F.facts({ n: 'ACDB standard', cat: 'ACDB 3Ph', attrs: { vdc: '600', amp: '10', prot: 'Fuse' } }, {}, {});
  assert.deepStrictEqual([f.v, f.a, f.prot], [[], [], []]);
});

t('index.html loads the script after the matcher and before app.js, the styles before entry-boxes.css', function () {
  var h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  var at = function (s) { var i = h.indexOf(s); assert.ok(i >= 0, s + ' missing'); return i; };
  assert.ok(at('js/search-match.js') < at('js/bom-filters.js') && at('js/bom-filters.js') < at('js/app.js'));
  assert.ok(at('css/bom-filters.css') < at('css/entry-boxes.css'));
});

cases.forEach(function (c) {
  try { c.fn(); passed++; } catch (e) { failed++; console.log('  FAIL ' + c.name + '\n       ' + (e && e.message)); }
});
console.log('bom-filters.test.js: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
