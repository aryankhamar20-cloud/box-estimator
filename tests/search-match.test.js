#!/usr/bin/env node
/* The one search matcher (js/search-match.js): what a typed text finds, "exact" and "related".
 *   node tests/search-match.test.js     (plain Node, no dependencies)
 * All data below is invented; the names look like real BOM names. */
'use strict';
var assert = require('assert');
var S = require('../js/search-match.js');
var E = require('./lib-env.js');

var passed = 0, failed = 0, cases = [];
function t(name, fn) { cases.push({ name: name, fn: fn }); }

var DB = {
  brands: [{ id: 'hv', n: 'Havells' }, { id: 'el', n: 'Elmex' }, { id: 'ab', n: 'ABB' }, { id: 'sc', n: 'SCHUTZ' }],
  products: [
    { id: 'dcfuse', n: 'DC Fuse', spec: '15A/20A/30A 1000Vdc 10x38mm', size: '15A' },
    { id: 'dcspd', n: 'DC SPD', spec: '600Vdc/1000Vdc Type-2 40kA', size: '1000Vdc' },
    { id: 'mc4', n: 'MC4 Connector', spec: 'MC4 4-6 Sq.mm 30A 1000Vdc', size: '4-6 Sq.mm' },
    { id: 'acmcb', n: 'AC MCB', spec: '16A/25A/32A/63A 2P/4P 230-415Vac', size: '32A 4P' },
    { id: 'contactor', n: 'AC Contactor', spec: '32A-200A 4P AC1', size: '32A 4P' },
    { id: 'iso', n: 'AC Isolator', spec: '32A/40A/63A 4P', size: '40A 4P' },
    { id: 'box', n: 'Enclosure Box - Small', spec: 'IP65 plastic enclosure', size: 'Small 200x150x100 mm' }
  ],
  boms: []
};
function bom(id, n, cat, specs, tags, items) {
  var b = { id: id, n: n, cat: cat, specs: specs, tags: tags, items: (items || []).map(function (x) { return { pid: x[0], bid: x[1], qty: 1 }; }) };
  DB.boms.push(b); return b;
}
var DCITEMS = [['box', 'el'], ['dcfuse', 'sc'], ['dcspd', 'el'], ['mc4', 'el']];
bom('d11', 'DCDB 1IN1OUT FST 600V', 'DCDB', '1IN/1OUT, Fuse+SPD+TB, 600Vdc', ['dcdb', '600v', 'solar'], DCITEMS);
bom('d22', 'DCDB 2IN2OUT 2F2ST 600V', 'DCDB', '2IN/2OUT, 2Fuse+2SPD+TB, 600Vdc', ['dcdb', '600v', 'solar'], DCITEMS);
bom('d22h', 'DCDB 2IN2OUT 2F2ST 1000V', 'DCDB', '2IN/2OUT, 2Fuse+2SPD+TB, 1000Vdc', ['dcdb', '1000v'], DCITEMS);
bom('d1212', 'DCDB 12IN12OUT 12F4ST 1000V', 'DCDB', '12IN/12OUT, 12Fuse+4SPD+TB, 1000Vdc', ['dcdb'], DCITEMS);
bom('a1', 'ACDB 1Ph MST 32A', 'ACDB 1Ph', '32A, 1Ph MCB+SPD, 230Vac', ['acdb'], [['box', 'el'], ['acmcb', 'hv']]);
bom('nvr', 'ACDB 3Ph NVR 32A (With Contactor)', 'ACDB+NVR', '32A 3Ph MCB+SPD+NVR Contactor+Relay, 415Vac', ['acdb', 'nvr'], [['acmcb', 'hv'], ['contactor', 'ab']]);
bom('a63', 'ACDB 3Ph MST 63A', 'ACDB 3Ph', '63A 3Ph MCB+SPD, 415Vac', ['acdb'], [['acmcb', 'hv']]);
bom('isob', 'AC Isolator Box 3Ph 40A', 'AC Isolator', '40A 3Ph AC Isolator, 415Vac, IP65 Box', [], [['iso', 'hv']]);
bom('smb', 'DC String Monitoring Combiner 10CH', 'SMB', '10 Channel String Combiner, 10Fuse+2SPD, 1000Vdc', [], DCITEMS);

function ids(list) { return list.map(function (x) { return x.id; }); }

/* BOMs with the technical fields (docs/BOM_ATTRS_CONTRACT.md), in a catalogue of their own */
t('a BOM is found by its filled fields, as staff type them; a field wins over the text', function () {
  var make = function (id, n, cat, attrs) { return { id: id, n: n, cat: cat, specs: '', tags: [], items: [], attrs: attrs }; };
  var list = [
    make('x', 'Box X', 'DCDB', { 'in': '2', out: '2', vdc: '600', prot: 'DC MCB', amp: '32', ip: 'IP65', kw: '5' }),
    make('y', 'Box Y', 'DCDB', { 'in': '1', out: '1', vdc: '1000', prot: 'Fuse', amp: '15', ip: 'IP66', kw: '7.5' }),
    make('z', 'Box Z', 'ACDB', { ph: '3', mcb: '63', poles: '4P', rccb: '80', ip: 'IP54' }),
    make('old', 'DCDB 2IN2OUT 600V IP65', 'DCDB', { 'in': '4', out: '4', vdc: '1500', ip: 'IP67' })
  ];
  var exact = function (q) { return ids(S.boms(q, list, { products: [], brands: [] }).exact).sort(); };
  [['2 in 2 out 600v', ['x']], ['2in2out', ['x']], ['2x2 600 volt', ['x']], ['ip65', ['x']], ['IP 65', ['x']], ['ip67', ['old']],
    ['dc mcb', ['x']], ['fuse', ['y']], ['32a', ['x']], ['32 amp', ['x']], ['5kw', ['x']], ['5 kW', ['x']], ['7.5kw', ['y']],
    ['3 phase', ['z']], ['three phase 63a', ['z']], ['80a', ['z']], ['4 pole', ['z']], ['600v', ['x']], ['4in4out', ['old']],
    ['dcbd 600v', ['x']]
  ].forEach(function (c) { assert.deepStrictEqual(exact(c[0]), c[1].slice().sort(), c[0]); });
  var near = S.boms('dcdb 2 in 2 out 1000v', list, { products: [], brands: [] });
  assert.deepStrictEqual(ids(near.exact), []);
  assert.ok(ids(near.related).indexOf('y') >= 0 && ids(near.related).indexOf('x') >= 0, ids(near.related).join(','));
});
function find(q) { var r = S.boms(q, DB.boms, DB); return { exact: ids(r.exact), related: ids(r.related) }; }

/* typed text | exact (in any order) | must be in related | must not be shown as exact */
var TABLE = [
  ['dcdb 2 out 600 v',            ['d22'],               ['d11', 'd22h'], []],
  ['DCDB 2OUT 600VDC',            ['d22'],               ['d11'], []],
  ['600v   DCDB 2x2',             ['d22'],               [], []],
  ['dcdb 2 in 2 out 600 volt',    ['d22'],               [], []],
  ['dc db two in two out 600V',   ['d22'],               [], []],
  ['dcdb-2in-2out-600-v',         ['d22'],               [], []],
  ['2in2out',                     ['d22', 'd22h'],       [], ['d1212']],
  ['dcdb 2in2o',                  ['d22', 'd22h'],       [], ['d1212']],
  ['DCDB 1000 Volts',             ['d22h', 'd1212'],     ['d11', 'd22'], ['d11', 'd22']],
  ['acdb 32 A',                   ['a1', 'nvr'],         [], ['a63']],
  ['acdb 32a',                    ['a1', 'nvr'],         [], ['a63']],
  ['ACDB 32 amp',                 ['a1', 'nvr'],         [], ['a63']],
  ['32 ampere acdb',              ['a1', 'nvr'],         [], ['a63']],
  ['acdb 63 a',                   ['a63'],               ['a1', 'nvr'], ['a1', 'nvr']],
  ['acdb 3 ph',                   ['nvr', 'a63'],        ['a1'], ['a1']],
  ['acdb 3 phase 32a',            ['nvr'],               ['a1', 'a63'], ['a63', 'a1']],
  ['three phase acdb',            ['nvr', 'a63'],        [], []],
  ['single phase',                ['a1'],                [], []],
  ['contacter',                   ['nvr'],               [], []],
  ['isolater 40 amp',             ['isob'],              [], []],
  ['AC-Isolator  3PH',            ['isob'],              [], []],
  ['acisolator',                  ['isob'],              [], []],
  ['string monitring 10 channel', ['smb'],               [], []],
  ['combainer 10ch',              ['smb'],               [], []],
  ['dcbd 12 out',                 ['d1212'],             [], []],
  ['with contactor nvr',          ['nvr'],               [], []],
  ['abb',                         ['nvr'],               [], []],                       /* a brand inside */
  ['enclosure acdb',              ['a1'],                [], []],                       /* a product inside */
  ['dcdb 2 spd',                  ['d22', 'd22h'],       [], ['d11', 'd1212']]
];
t('the table of typed strings: exact and related', function () {
  TABLE.forEach(function (row) {
    var r = find(row[0]), label = JSON.stringify(row[0]) + ' -> ' + JSON.stringify(r);
    assert.deepStrictEqual(r.exact.slice().sort(), row[1].slice().sort(), 'exact of ' + label);
    row[2].forEach(function (id) { assert.ok(r.related.indexOf(id) >= 0, id + ' not under Related: ' + label); });
    row[3].forEach(function (id) { assert.ok(r.exact.indexOf(id) < 0, id + ' shown as exact: ' + label); });
    r.related.forEach(function (id) { assert.ok(r.exact.indexOf(id) < 0, id + ' is in both groups: ' + label); });
  });
});

t('ratings are never fuzzy: 32A never shows the 63A box as exact, and the parts inside do not change a box rating', function () {
  ['32a', '32 A', '32amp', '32 Amps', '32 ampere', '32-A'].forEach(function (q) {
    assert.ok(find(q).exact.indexOf('a63') < 0, q + ': the 63A box (it holds a "16A/25A/32A/63A, 32A" MCB) is not exact');
    assert.ok(find(q).exact.indexOf('a1') >= 0 && find(q).exact.indexOf('nvr') >= 0, q);
  });
  assert.ok(find('63a').exact.indexOf('a1') < 0, 'a range in a product spec is not the rating of a box');
  assert.ok(find('1000v').exact.indexOf('d11') < 0, 'a 600V box with a 1000V part is a 600V box');
  assert.deepStrictEqual(find('601v').exact, []);
  assert.deepStrictEqual(find('dcdb 3 out').exact, []);
  assert.ok(find('2 out').exact.indexOf('d1212') < 0, '2 out is not 12 out');
});

t('a rating only a part states is found in the part (size for A and V, any text for kA)', function () {
  assert.ok(find('15a').exact.indexOf('d11') >= 0, 'the fuse size');
  assert.ok(find('30a').exact.indexOf('d11') < 0, 'not the connector spec');
  assert.ok(find('40ka').exact.indexOf('d11') >= 0);
  assert.ok(find('ip65').exact.indexOf('isob') >= 0);
});

t('related: nearest rating when nothing matches, ranked, at most 8', function () {
  var r = find('dcdb 2 out 600 v');
  assert.strictEqual(r.related[0], 'd22h', 'same in/out comes first: ' + r.related);
  assert.ok(r.related.indexOf('a1') < 0 && r.related.indexOf('smb') < 0, 'another box type is not related: ' + r.related);
  var n = find('50a');
  assert.deepStrictEqual(n.exact, []);
  assert.strictEqual(n.related[0], 'isob', '40A is the nearest to 50A: ' + n.related);
  assert.ok(find('dcdb').related.length === 0 && find('zzzz').related.length === 0 && find('sharma traders').related.length === 0);
  var many = [];
  for (var i = 0; i < 20; i++) many.push({ id: 'm' + i, n: 'DCDB ' + i + 'IN 600V', cat: 'DCDB', specs: '', items: [] });
  assert.strictEqual(S.boms('dcdb 99 out', many, DB).related.length, 8);
});

t('an empty text gives the whole list, in its order', function () {
  assert.deepStrictEqual(find('   ').exact, ids(DB.boms));
  assert.deepStrictEqual(find('').related, []);
});

t('other lists (quotes, customers, products): same forgiveness, parts of numbers still found', function () {
  var list = ['Q-2026-0012 Sharma Solar Traders Rooftop 10kW', 'Q-2026-0013 Verma Industries DCDB 600V', 'Anil Kumar Pune 98250 12345', 'AC MCB 16A/32A', 'AC MCB 63A', 'MCCB 132A'];
  function f(q) { return S.filter(q, list, function (x) { return x; }).map(function (x) { return list.indexOf(x); }); }
  assert.deepStrictEqual(f('sharma'), [0]);
  assert.deepStrictEqual(f('sarma solar'), [0], 'a typing mistake');
  assert.deepStrictEqual(f('q 0012'), [0]);
  assert.deepStrictEqual(f('q-2026-0013'), [1]);
  assert.deepStrictEqual(f('9825012345'), [2]);
  assert.deepStrictEqual(f('98250'), [2]);
  assert.deepStrictEqual(f('mcb 32 amp'), [3], 'not 63A, not 132A');
  assert.deepStrictEqual(f('32A'), [3]);
  assert.deepStrictEqual(f('600 v dcdb'), [1]);
  assert.deepStrictEqual(f('10 kw'), [0]);
  assert.deepStrictEqual(f('ver'), [1], 'a word still being typed');
  assert.deepStrictEqual(f(''), [0, 1, 2, 3, 4, 5]);
});

t('kits: found by the name and the BOMs inside, ratings of two different boxes do not add up', function () {
  var kits = [
    { id: 'k1', name: 'Home rooftop set', items: [{ template_id: 'd22', qty: 1 }, { template_id: 'a1', qty: 1 }] },
    { id: 'k2', name: 'Factory set', items: [{ template_id: 'd22h', qty: 1 }, { template_id: 'a63', qty: 1 }] }
  ];
  function k(q) { var r = S.kits(q, kits, DB); return { exact: ids(r.exact), related: ids(r.related) }; }
  assert.deepStrictEqual(k('rooftop').exact, ['k1']);
  assert.deepStrictEqual(k('factroy').exact, ['k2']);
  assert.deepStrictEqual(k('dcdb 2 out 600 v').exact, ['k1']);
  assert.deepStrictEqual(k('dcdb 2 out 600 v').related, ['k2']);
  assert.deepStrictEqual(k('dcdb 63a').exact, [], 'the DCDB and the 63A box are two boxes');
  assert.deepStrictEqual(k('home factory').exact, []);
});

t('BOM Manager: matches first, a "Related" heading, related rows are never part of a bulk action', function () {
  var env = E.makeEnv({ bulk: true, stubs: "var mTab = 'boms'; function svgIcon() { return ''; }" });
  env.run('DB.brands=' + JSON.stringify(DB.brands) + '; DB.products=' + JSON.stringify(DB.products) + '; DB.boms=' + JSON.stringify(DB.boms) + "; bomSearch = 'DCDB 2 out 600v'; _bomTagFilter = ''; bomNoPrice = false;");
  assert.deepStrictEqual(env.run('_bomFiltered().map(function (t) { return t.id; }).join()'), 'd22');
  var html = env.run('_bomListHtml()');
  assert.ok(html.indexOf('DCDB 2IN2OUT 2F2ST 600V') < html.indexOf('>Related<') && html.indexOf('>Related<') < html.indexOf('DCDB 1IN1OUT FST 600V'), 'exact, heading, related');
  assert.strictEqual((html.match(/class="form-check-input bulk-ck"/g) || []).length, 1, 'only the match has a tick box');
  env.run("bomSearch = 'dcdb 1500 v'");
  html = env.run('_bomListHtml()');
  assert.ok(/No matching BOMs/.test(html) && />Related</.test(html), 'nothing exact: the related ones still show');
  env.run("bomSearch = 'zzzz'");
  assert.ok(/Clear filters/.test(env.run('_bomListHtml()')));
});

cases.forEach(function (c) {
  try { c.fn(); passed++; }
  catch (e) { failed++; console.log('FAIL ' + c.name + '\n  ' + (e && e.stack || e)); }
});
console.log('search-match: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
