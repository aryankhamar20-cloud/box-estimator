'use strict';
/* js/spec-derive.js: BOM technical fields from the component lines (docs/SPEC_MASTER_CONTRACT.md), with the demo BOMs of js/dev-seed.js. */
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var D = require('../js/spec-derive.js');

var ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'dev-seed.js'), 'utf8'), ctx);
var SEED = JSON.parse(JSON.stringify(ctx.window.DEV_SEED));
var passed = 0;
function ok(name) { passed++; console.log('  ok   ' + name); }

function seq(n) { var out = []; for (var i = 1; i <= n; i++) out.push(String(i)); return out; }
var SPD = ['Type 2', 'Type 1+2', 'None'], YES = ['yes'], NUM = /^\d+(\.\d+)?$/;
var AMPS = ['10', '12', '15', '16', '20', '25', '30', '32', '40', '50', '63', '80', '100', '125', '160', '200', '250'];
/* key: options, or a pattern for typed fields */
var OPT = { ip: ['IP54', 'IP65', 'IP66', 'IP67'], mat: ['ABS', 'Polycarbonate', 'Metal'], encsize: /^\d+x\d+(x\d+)?$/, vdc: ['600', '1000', '1100', '1500'],
  prot: ['Fuse', 'DC MCB', 'DC Isolator'], amp: AMPS, fvolt: ['600', '1000', '1500'], fsize: ['10x38', '14x51', '10x85'], fpole: ['Positive', 'Negative', 'Positive, Negative'],
  dcpole: ['2P', '4P'], dcka: NUM, isopole: ['2P', '4P'], dcspd: SPD, dcspdv: ['600', '1000', '1500'], dcspdka: NUM, bdiode: YES, earth: YES,
  ph: ['1', '3'], acv: ['230', '415'], mcb: ['16', '20', '25', '32', '40', '50', '63', '80', '100', '125'], poles: ['DP', 'TPN', '4P'], curve: ['B', 'C', 'D'],
  mccb: NUM, rccb: ['25', '40', '63', '80', '100', 'None'], rccbma: ['30', '100', '300'], rccbtype: ['AC', 'A'], acspd: SPD, acspdka: NUM,
  meter: YES, lamp: YES, changeover: YES, in: seq(48), out: seq(48),
  oprot: ['DC Isolator', 'DC MCB', 'Fuse'], oamp: AMPS, ovolt: ['600', '1000', '1100', '1500'], opole: ['2P', '4P'], oka: NUM, ispd: SPD, ispdv: ['600', '1000', '1500'], ispdka: NUM,
  acin: seq(12), iacdev: /^(MCB|MCCB|Isolator)(, (MCB|MCCB|Isolator))*$/, oacdev: /^(MCB|MCCB|Isolator)(, (MCB|MCCB|Isolator))*$/, imcb: NUM, imccb: NUM, iiso: AMPS, oiso: AMPS,
  icurve: ['B', 'C', 'D'], ipoles: ['DP', 'TPN', '4P'], ika: NUM, acka: NUM, iacspdv: ['275', '320', '385'], acspdv: ['275', '320', '385'],
  nvr: /^(NVR contactor|UV\/OV relay)(, UV\/OV relay)?$/, busbar: ['Copper', 'Aluminium'], smon: YES };

function check(got, label) {
  Object.keys(got).forEach(function (k) {
    var o = OPT[k], v = got[k];
    assert.ok(o, label + ': unknown key ' + k);
    assert.strictEqual(typeof v, 'string', label + ' ' + k);
    assert.ok(Array.isArray(o) ? o.indexOf(v) >= 0 : o.test(v), label + ' ' + k + ' = ' + v);
  });
  return got;
}

/* a box of made-up lines: each is [name, spec, category] */
function box(cat, lines, n) {
  var products = lines.map(function (l, i) { return { id: 'p' + i, n: l[0], spec: l[1] || '', cat: l[2] || '' }; });
  var rec = { n: n || 'Box', cat: cat, items: products.map(function (p) { return { pid: p.id, qty: 1 }; }) };
  return check(D.derive(rec, { products: products }), n || cat);
}

function demo() {
  var by = {}, filled = 0;
  SEED.boms.forEach(function (b) { by[b.id] = check(D.derive(b, SEED), b.n); if (Object.keys(by[b.id]).length) filled++; });
  console.log('       demo BOMs with values: ' + filled + ' of ' + SEED.boms.length);
  SEED.boms.forEach(function (b) { console.log('       ' + b.n + ' -> ' + JSON.stringify(by[b.id])); });

  assert.deepStrictEqual(by.dcdb_44, { encsize: '300x250x150', ip: 'IP65', vdc: '1000', prot: 'Fuse', fvolt: '1000', fsize: '10x38', dcspd: 'Type 2', dcspdka: '40', earth: 'yes' });
  assert.strictEqual(by.dcdb_11.vdc, '600', 'the box voltage comes from the BOM');
  assert.strictEqual(by.dcdb_1010.prot, 'DC MCB');
  assert.strictEqual(by.dcdb_1010.amp, undefined, '16A/32A/50A: no rating');
  assert.strictEqual(by.dcdb_1010.dcpole, undefined, '2P/4P: no poles');
  Object.keys(by).forEach(function (id) { assert.strictEqual(by[id].amp, undefined, id); assert.strictEqual(by[id].dcspdv, undefined, id); });
  assert.strictEqual(by.acdb_1ph.ph, '1');
  assert.strictEqual(by.acdb_1ph.acv, '230');
  assert.strictEqual(by.acdb_1ph.poles, 'DP');
  assert.strictEqual(by.acdb_1ph.mcb, undefined, '25A/32A in the BOM name: no rating');
  assert.strictEqual(by.acdb_nvr_3ph.mcb, '32', 'the BOM name decides among the MCB ratings');
  assert.strictEqual(by.acdb_nvr_3ph.ph, '3');
  assert.strictEqual(by.ac_isolator.ip, 'IP65');
  assert.strictEqual(by.ac_isolator.mcb, undefined, 'no MCB line');
  assert.strictEqual(by.acdb_combiner.meter, 'yes');
  assert.strictEqual(by.acdb_combiner.lamp, 'yes');
  assert.strictEqual(by.acdb_combiner.imccb, undefined, '100A-400A on the input line: no rating');
  assert.strictEqual(by.acdb_combiner.mccb, '160', 'the output MCCB states its size');
  assert.strictEqual(by.acdb_combiner.iacdev, 'MCCB');
  assert.strictEqual(by.dc_smb.ip, 'IP67');
  ok('demo BOMs: values from the lines, several ratings left empty');
}

function rules() {
  assert.strictEqual(box('DCDB', [['DC SPD', 'Type 1+2 600V']]).dcspd, 'Type 1+2');
  assert.strictEqual(box('DCDB', [['DC SPD', 'Type 1+2 600V']]).dcspdv, '600');
  assert.deepStrictEqual(box('DCDB', [['DC SPD', 'Type 1/2']]), {});
  assert.deepStrictEqual(box('DCDB', [['DC SPD', 'Type 2'], ['SPD DC', 'Type 1+2']]), {});
  assert.deepStrictEqual(box('DCDB', [['DC Fuse', '15/20A']]), { prot: 'Fuse' });
  assert.deepStrictEqual(box('DCDB', [['DC Fuse', '15A, positive and negative, 14x51']]), { prot: 'Fuse', amp: '15', fsize: '14x51', fpole: 'Positive, Negative' });
  assert.deepStrictEqual(box('DCDB', [['DC Fuse', '15A'], ['DC Isolator', '32A 4P']]), { prot: 'Fuse', amp: '15', oprot: 'DC Isolator', oamp: '32', opole: '4P' }, 'fuse on the input, isolator on the output');
  assert.deepStrictEqual(box('DCDB', [['DC Isolator', '32A 4P']]), { oprot: 'DC Isolator', oamp: '32', opole: '4P' });
  assert.deepStrictEqual(box('DCDB', [['DC Fuse', '15A'], ['DC MCB', '63A 2P']]), { prot: 'Fuse', amp: '15', oprot: 'DC MCB', oamp: '63', opole: '2P' }, 'an MCB behind fuses is the output');
  assert.deepStrictEqual(box('DCDB', [['DC MCB', '63A 2P']], 'DCDB 4IN 1OUT'), { oprot: 'DC MCB', oamp: '63', opole: '2P' }, 'one MCB behind four strings');
  assert.deepStrictEqual(box('DCDB', [['Input DC Isolator', '32A'], ['DC SPD I/P', 'Type 2']]), { prot: 'DC Isolator', amp: '32', ispd: 'Type 2' }, 'what the line says wins');
  assert.deepStrictEqual(box('DCDB', [['DC Fuse I/P O/P', '15A']]), {}, 'both sides said: cannot tell');
  assert.deepStrictEqual(box('ACDB', [['AC MCB', '32A']], 'ACDB 3IN 1OUT'), { acin: '3' }, 'several inverters and an unmarked breaker: silent');
  assert.deepStrictEqual(box('ACDB', [['I/P AC MCB', '32A'], ['O/P AC MCCB', '100A']], 'ACDB 3IN 1OUT'), { acin: '3', iacdev: 'MCB', imcb: '32', oacdev: 'MCCB', mccb: '100' });
  assert.deepStrictEqual(box('DCDB', [['DC MCB', '32A 2P 6kA']]), { prot: 'DC MCB', amp: '32', dcpole: '2P', dcka: '6' });
  assert.deepStrictEqual(box('DCDB', [['Blocking Diode'], ['Earthing Terminal'], ['AC MCB', '32A'], ['Energy Meter']]), { bdiode: 'yes', earth: 'yes' });
  assert.deepStrictEqual(box('ACDB 3Ph', [['AC MCB', '32A 4P C curve'], ['RCCB', '40A 30mA Type A 4P'], ['AC SPD', 'Type 2 40kA'], ['Changeover Switch']]),
    { oacdev: 'MCB', mcb: '32', poles: '4P', curve: 'C', rccb: '40', rccbma: '30', rccbtype: 'A', acspd: 'Type 2', acspdka: '40', changeover: 'yes' });
  assert.deepStrictEqual(box('ACDB', [['RCCB', '25A/40A 30mA']]), {});
  assert.deepStrictEqual(box('ACDB', [['AC MCB', '16A/32A']], 'ACDB 63A'), { oacdev: 'MCB' }, 'the name says a rating the line does not offer');
  assert.deepStrictEqual(box('ACDB', [['AC MCCB', '250A']]), { oacdev: 'MCCB', mccb: '250' });
  assert.deepStrictEqual(box('ACDB', [['Enclosure', 'IP65 ABS plastic', 'Enclosure']]), { ip: 'IP65', mat: 'ABS' });
  assert.deepStrictEqual(box('ACDB', [['Enclosure', 'IP65/IP66 ABS / polycarbonate', 'Enclosure']]), {});
  assert.deepStrictEqual(box('Custom', [['DC Fuse', '15A'], ['MS Enclosure', 'IP54', 'Enclosure']]), { ip: 'IP54', mat: 'Metal' });
  assert.deepStrictEqual(D.derive(null, null), {});
  assert.deepStrictEqual(D.derive({ cat: 'DCDB', items: [{ pid: 'x', qty: 1 }] }, { products: [] }), {});
  assert.deepStrictEqual(D.derive({ cat: 'DCDB', items: [{ pid: 'dc_fuse', qty: 0 }] }, SEED), {});
  ok('one stated value fills, several or conflicting ones do not, other side and box kind respected');
}

try {
  demo();
  rules();
  console.log('spec-derive: ' + passed + ' passed');
} catch (e) {
  console.error(e && e.stack || e);
  process.exit(1);
}
