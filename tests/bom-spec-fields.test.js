'use strict';
/* The field definitions and conditions of the BOM specifications (docs/SPEC_MASTER_CONTRACT.md, js/bom-attrs.js).
   node tests/bom-spec-fields.test.js */
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var H = require('./lib-srv-env.js');
var A = require('../js/bom-attrs.js');
var F = require('../js/bom-filters.js');
var S = require('../js/search-match.js');
/* by default the rarely used fields are not asked (hidden in BOM Master) */
assert.deepStrictEqual(A.fields('DCDB').filter(function (x) { return /^(fsize|fpole|dcpole|dcspdka|busbar|mount|std)$/.test(x.key); }), []);
assert.ok(A.fields('DCDB').length <= 25 && A.fields('ACDB 3Ph').length <= 30, 'a box is asked a short list');
/* the checks below are about the rules of every field, so those are switched on here */
A.DEFAULTS.forEach(function (f) { if (['iin', 'mppt', 'invkw', 'iout'].indexOf(f.key) < 0) f.active = true; }); A.setDefs(null);

var passed = 0;
function ok(name) { passed++; console.log('  ok   ' + name); }
function copy(x) { return JSON.parse(JSON.stringify(x)); }
function field(key, more) { return Object.assign({ key: key, label: key, type: 'text', unit: '', options: [], applies: ['all'], section: 'Other', when: null, print: true, active: true }, more); }
function keys(list) { return list.map(function (x) { return x.key; }); }

function definitions() {
  var seen = {};
  A.DEFAULTS.forEach(function (f) {
    assert.ok(/^[a-z0-9_]{1,30}$/.test(f.key) && !seen[f.key], f.key); seen[f.key] = f;
    assert.ok(A.TYPES.indexOf(f.type) >= 0 && A.SECTIONS.indexOf(f.section) >= 0, f.key);
    if (f.when) assert.ok(seen[f.when.key], f.key + ': its condition names an earlier field');
    assert.strictEqual(f.print, true, f.key);
  });
  assert.deepStrictEqual(keys(A.DEFAULTS.filter(function (f) { return f.filter; })).sort(), ['in', 'ip', 'kw', 'mcb', 'out', 'ph', 'prot', 'vdc']);
  A.setDefs([field('f_a', { applies: ['My boxes'] }), field('f_b', { applies: ['dc'] }), field('f_c', { active: false }), field('Bad Key'), field('f_a'),
    field('f_d', { type: 'odd', section: 'odd', applies: ['ac'] })]);
  assert.deepStrictEqual(keys(A.defs()), ['f_a', 'f_b', 'f_c', 'f_d'], 'bad and repeated keys are dropped');
  assert.deepStrictEqual([A.defs()[3].type, A.defs()[3].section], ['text', 'General']);
  assert.deepStrictEqual(keys(A.fields('My boxes')), ['f_a'], 'exact group name');
  assert.deepStrictEqual(keys(A.fields('DCDB')), ['f_b']);
  assert.deepStrictEqual(keys(A.fields('ACDB')), ['f_d']);
  A.defs()[0].label = 'changed'; assert.strictEqual(A.defs()[0].label, 'f_a', 'defs() is a copy');
  A.setDefs([]); assert.strictEqual(A.defs().length, A.DEFAULTS.length);
  A.setDefs(null); assert.strictEqual(A.defs().length, A.DEFAULTS.length);
  ok('DEFAULTS are sound; setDefs takes a list, the applies tokens and group names, and goes back to DEFAULTS');
}

function conditions() {
  var at = function (a, g) { return keys(A.summary(a, g)); };
  assert.deepStrictEqual(at({ prot: 'Fuse', fvolt: '1000', fpole: 'Negative, Positive', dcpole: '2P' }, 'DCDB'), ['prot', 'fvolt', 'fpole']);
  assert.deepStrictEqual(at({ prot: 'DC MCB', fvolt: '1000', dcpole: '2P', dcka: '6' }, 'DCDB'), ['prot', 'fvolt', 'dcpole', 'dcka']);
  assert.deepStrictEqual(at({ dcspd: 'None', dcspdv: '600' }, 'DCDB'), ['dcspd']);
  assert.deepStrictEqual(at({ rccb: '40', rccbma: '30', rccbtype: 'A' }, 'ACDB'), ['rccb', 'rccbma', 'rccbtype']);
  assert.deepStrictEqual(at({ rccb: 'None', rccbma: '30' }, 'ACDB'), ['rccb']);
  var miss = A.summary({ in: '4' }, 'DCDB', true);
  assert.deepStrictEqual(miss.filter(function (x) { return x.missing; }).map(function (x) { return x.key; }), ['vdc', 'prot', 'amp', 'out']);
  assert.ok(A.summaryHtml({ in: '4' }, 'DCDB', true).indexOf('<dd class="ba-miss">Not filled</dd>') > 0);
  assert.strictEqual(A.summaryHtml({}, 'Custom', true), '', 'no dashes, nothing to show');
  assert.deepStrictEqual(A.summary({ bdiode: 'yes', iin: '10', incab: '4' }, 'DCDB').map(function (x) { return x.value; }), ['4 sq mm', 'Yes']);
  ok('a conditional field counts only while its condition holds; filled values only, empty important ones say Not filled');
}

/* what Save keeps (no document here: the popup values are the ones it started with) */
function saved(attrs, group) { A.html({ attrs: attrs }, group); return A.read().attrs; }
function preserving() {
  var dc = { prot: 'Fuse', fvolt: '1000', dcpole: '2P', in: '4', ph: '3', old_one: 'x' };
  assert.deepStrictEqual(saved(dc, 'DCDB'), { prot: 'Fuse', fvolt: '1000', in: '4', ph: '3', old_one: 'x' }, 'switched off by its condition: not saved; another kind and unknown keys: kept');
  assert.deepStrictEqual(saved({ ip: 'IP99', fpole: 'Positive', prot: 'Fuse' }, 'DCDB'), { ip: 'IP99', fpole: 'Positive', prot: 'Fuse' }, 'a removed option stays on the BOM');
  var list = copy(A.DEFAULTS);
  list.forEach(function (f) { if (f.key === 'rccb') f.active = false; });
  A.setDefs(list);
  assert.deepStrictEqual(saved({ rccb: '40', rccbma: '30', mcb: '32' }, 'ACDB'), { rccb: '40', rccbma: '30', mcb: '32', oacdev: 'MCB' }, 'hidden field and what hangs on it');
  assert.deepStrictEqual(keys(A.summary({ rccb: '40', rccbma: '30' }, 'ACDB')), []);
  A.setDefs(null);
  ok('saving keeps the stored values of fields that are not on screen');
}

function sides() {
  assert.deepStrictEqual(A.SECTIONS.slice(0, 5), ['General', 'Input', 'Input protection', 'Output', 'Output protection']);
  assert.deepStrictEqual(saved({ mcb: '32', mccb: '160', rccb: '40' }, 'ACDB'), { oacdev: 'MCB, MCCB', mcb: '32', mccb: '160', rccb: '40' }, 'stored ratings tick their devices and are kept');
  /* a company list saved before the two sides */
  var old = [field('kw', { section: 'General' }), field('prot', { label: 'Protection type', section: 'Protection', applies: ['dc'] }),
    field('dcspd', { label: 'My SPD', section: 'SPD', applies: ['dc'], important: true }), field('f_own', { section: 'Protection', applies: ['ac'] })];
  var up = A.upgrade(old), by = {};
  up.forEach(function (f) { by[f.key] = f; });
  assert.deepStrictEqual([by.prot.label, by.prot.section, by.dcspd.label, by.dcspd.section, by.f_own.section], ['Input device', 'Input protection', 'My SPD', 'Output protection', 'Output protection']);
  assert.ok(by.oprot && by.oacdev && by.dcspd.important && up.length <= 100, 'the new fields are added, the company choices stay');
  assert.strictEqual(A.upgrade(up), up, 'once');
  ok('two sides: stored values stay visible, an older saved list moves to the sides');
}

function filtersAndSearch() {
  var list = copy(A.DEFAULTS);
  list.forEach(function (f) { if (f.key === 'ip') f.filter = false; });
  list.push(field('f_make', { label: 'Make <b>', type: 'choice', options: ['Zed', 'Alpha'], applies: ['dc'], filter: true }));
  A.setDefs(list);
  var boms = [{ id: 'a', n: 'Box A', cat: 'DCDB', items: [], attrs: { f_make: 'Alpha', ip: 'IP65' } }, { id: 'b', n: 'Box B', cat: 'DCDB', items: [], attrs: { f_make: 'Zed' } }];
  var m = F.model({ all: boms, products: [], brands: [], cost: null, sel: { type: { DCDB: true }, 'f:f_make': { Zed: true }, ip: { IP65: true } } });
  assert.deepStrictEqual(keys(m.groups), ['type', 'f:f_make', 'brand'].filter(function (k) { return k !== 'brand' || m.groups.some(function (g) { return g.key === 'brand'; }); }));
  assert.strictEqual(m.groups[1].title, 'Make <b>');
  assert.deepStrictEqual(m.groups[1].options.map(function (o) { return o.label; }), ['Zed', 'Alpha'], 'the order of the options');
  assert.deepStrictEqual(boms.filter(m.match).map(function (b) { return b.id; }), ['b']);
  assert.deepStrictEqual(S.boms('alpha', boms, { products: [], brands: [] }).exact.map(function (b) { return b.id; }), ['a']);
  A.setDefs(null);
  ok('filters and search follow the definitions: a filter switched on appears, one switched off goes');
}

function popups() {
  var E = H.makeEnv(); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js/bom-attrs.js'), 'utf8'), E.ctx);
  E.run("BomAttrs.DEFAULTS.forEach(function (f) { if (['iin', 'mppt', 'invkw', 'iout'].indexOf(f.key) < 0) f.active = true; }); BomAttrs.setDefs(null)");
  E.run('DB.bomGroups = ["DCDB"]; DB.brands = [{id:"b1",n:"B",on:1}]; DB.products = [{id:"p1",n:"P",on:1,cat:"",unit:"Nos"}]; CURRENT_USER = CURRENT_USER || {role:"admin"};');
  E.run('DB.boms = [{id:"t1",n:"One",cat:"DCDB",tags:[],items:[{pid:"p1",bid:"b1",qty:2}],attrs:{ip:"IP65",prot:"Fuse"}}]');
  E.run('openBomBuilder("t1")');
  assert.ok(!E.hidden('baw-fsize') && E.hidden('baw-dcpole') && E.hidden('baw-dcspdv'));
  E.field('ba-prot', 'DC MCB'); E.field('ba-dcspd', 'Type 2'); E.run('BomAttrs.changed()');
  assert.ok(E.hidden('baw-fsize') && !E.hidden('baw-dcpole') && !E.hidden('baw-dcspdv'), 'shown and hidden at once');
  ok('popup: conditional fields follow the choice at once');

  var box = '{tmplId:"t1", items:[{pid:"p1",bid:"other",qty:2}]}';
  assert.strictEqual(E.run('annexSpecHtml(' + box + ')'), '<div class="sub spec"><div class="sp sp-general"><b>General</b> IP rating: IP65</div><div class="sp sp-input-prot"><b>Input protection</b> Input device: Fuse</div></div>');
  assert.strictEqual(E.run('annexSpecHtml({tmplId:"t1", items:[{pid:"p1",bid:"b1",qty:3}]})'), '', 'a changed box prints no ratings');
  assert.strictEqual(E.run('annexSpecHtml({items:[]})'), '');
  E.run('BomAttrs.setDefs([{key:"f_x",label:"<img src=x>",type:"multi",options:["\\"><script>"],applies:["all"],section:"Other"}]); DB.boms[0].attrs = {f_x:"\\"><script>"}');
  [E.run('annexSpecHtml(' + box + ')'), E.run('BomAttrs.summaryHtml(DB.boms[0].attrs, "DCDB")'), E.run('BomAttrs.html(DB.boms[0], "DCDB")')].forEach(function (h) {
    assert.ok(h.indexOf('&lt;img') >= 0 || h.indexOf('&#60;img') >= 0, h);
    assert.ok(h.indexOf('<img') < 0 && h.indexOf('<script') < 0, h);
  });
  ok('annexure print: filled fields under the BOM name; typed labels and options are escaped');
}

definitions(); conditions(); preserving(); sides(); filtersAndSearch(); popups();
console.log('bom-spec-fields: ' + passed + ' checks passed');
process.exit(0);
