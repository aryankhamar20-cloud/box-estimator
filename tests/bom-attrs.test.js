'use strict';
/* The technical fields of a BOM (docs/BOM_ATTRS_CONTRACT.md): the field rules (js/bom-attrs.js), the popups in demo mode, and the server path
   against the mock API. */
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var L = require('./lib-mock.js');
var H = require('./lib-srv-env.js');
var A = require('../js/bom-attrs.js');

var M, passed = 0;
function ok(name) { passed++; console.log('  ok   ' + name); }
function read(p) { return fs.readFileSync(path.join(__dirname, '..', p), 'utf8'); }
function loadModule(E) { ['js/bom-image.js', 'js/bom-attrs.js'].forEach(function (f) { vm.runInContext(read(f), E.ctx, { filename: f }); }); }

function rules() {
  [['DCDB', 'dc'], ['DC Combiner', 'dc'], ['SMB', 'dc'], ['ACDB 1Ph', 'ac'], ['AC Combiner', 'ac'], ['LT panel', 'ac'], ['AC Isolator', 'ac'], ['Custom', 'other'], ['', 'other']]
    .forEach(function (c) { assert.strictEqual(A.kind(c[0]), c[1], c[0]); });
  assert.deepStrictEqual(A.fields('other').map(function (f) { return f.key; }), ['kw', 'ip', 'mat', 'encsize', 'mount', 'std', 'rtr', 'warranty']);
  assert.strictEqual(A.fields('dc').length, 39);
  assert.strictEqual(A.fields('ac').length, 43);
  assert.ok(A.DEFAULTS.length <= 100);
  ['0', '-1', '10001', '1.234', 'abc', '1e3'].forEach(function (v) { assert.strictEqual(A.valid('kw', v), '', v); });
  assert.strictEqual(A.valid('kw', ' 5.50 '), '5.5');
  assert.strictEqual(A.valid('in', '49'), '');
  assert.deepStrictEqual(A.clean({ kw: '5', ph: '3', in: '4', ip: 'IP99', zz: '1' }, 'dc'), { kw: '5', in: '4' });
  ok('box kind from the group, fields per kind, only allowed filled values');

  assert.deepStrictEqual(A.parse({ n: 'DCDB 4IN4OUT 4F4ST 1000V', specs: '4IN/4OUT, 4Fuse+4SPD+TB, 1000Vdc, up to 26.4kW', tags: ['dcdb', 'ip 65'] }),
    { kw: '26.4', ip: 'IP65', in: '4', out: '4', vdc: '1000', prot: 'Fuse' });
  var ac = A.parse({ n: 'ACDB three phase 32A', specs: '32A MCB, RCCB 40A 30mA, TPN, Type 1+2 SPD, ABS', tags: [] });
  assert.strictEqual(ac.ph, '3'); assert.strictEqual(ac.mcb, '32'); assert.strictEqual(ac.rccb, '40'); assert.strictEqual(ac.rccbma, '30');
  assert.strictEqual(ac.poles, 'TPN'); assert.strictEqual(ac.acspd, 'Type 1+2'); assert.strictEqual(ac.mat, 'ABS');
  assert.strictEqual(A.parse({ n: 'ACDB 1Ph MST 25A/32A' }).mcb, undefined, 'two ratings: left empty');
  assert.strictEqual(A.parse({ n: 'AC Isolator Box 3Ph 40A', tags: ['acdb', 'isolator'] }).mcb, undefined, 'an isolator box has no MCB rating');
  assert.deepStrictEqual(A.parse({ n: 'Box' }), {});
  assert.deepStrictEqual(A.parse(null), {});
  ok('prefill from name, specs and tags; nothing guessed when the text is not clear');

  assert.deepStrictEqual(A.initial({ n: 'DCDB 4IN4OUT', attrs: { kw: '7' } }), { kw: '7' }, 'stored values: no prefill');
  assert.deepStrictEqual(A.initial({ n: 'DCDB 4IN4OUT', attrs: {} }), { in: '4', out: '4' });
  assert.deepStrictEqual(A.summary({ kw: '5', vdc: '600', ph: '3' }, 'DCDB').map(function (x) { return x.label + '=' + x.value; }), ['Capacity (kW)=5', 'Max DC voltage=600 V']);
  assert.deepStrictEqual(A.summary({ ph: '3' }, 'ACDB').map(function (x) { return x.value; }), ['3 Phase']);
  assert.strictEqual(A.summaryHtml({}, 'DCDB'), '');
  var none = A.summaryHtml({}, 'DCDB', true);
  assert.ok(none.indexOf('Not filled') > 0 && none.indexOf('IP rating') < 0, 'the details popup: filled fields and empty important ones only');
  assert.ok(A.summaryHtml({ kw: '<b>' }, 'DCDB').indexOf('<b>') < 0);
  var html = A.html({ n: '"><img src=x>', attrs: { kw: '5' } }, 'DCDB');
  assert.ok(html.indexOf('<img') < 0 && html.indexOf('for="ba-in"') > 0 && html.indexOf('for="ba-ph"') < 0);
  ok('stored values win; summary and popup markup');
}

/* ── demo mode: the real masters.js popups ── */
var BASE = 'DB.bomGroups = ["DCDB", "ACDB"]; DB.boms = []; DB.brands = [{id:"b1",n:"B",on:1}]; DB.products = [{id:"p1",n:"P",on:1,cat:"",unit:"Nos"}]; CURRENT_USER = CURRENT_USER || {role:"admin"};';
function demoMode() {
  var E = H.makeEnv(); loadModule(E);
  E.run(BASE);
  var one = '_tmplItems = [{pid:"p1",bid:"b1",qty:1,customRate:null}]; ';
  E.run("openBomBuilder(null)");
  var body = E.html('mo-b');
  assert.ok(body.indexOf('id="bb-cat" onchange="bomAttrsGroup(this.value)"') > 0 && body.indexOf('id="ba-in"') > 0 && body.indexOf('id="ba-ph"') < 0);
  E.field('bb-name', 'Four way'); E.field('bb-cat', 'DCDB'); E.field('bb-specs', ''); E.field('bb-tags', '');
  E.field('ba-kw', 'abc');
  E.run(one + 'saveBomTemplate()');
  assert.strictEqual(E.run('DB.boms.length'), 0, 'a value that is not allowed stops the save');
  E.field('ba-kw', '5'); E.field('ba-in', '4');
  /* DC to AC and back: the typed values stay, hidden ones are not saved */
  E.field('bb-cat', 'ACDB'); E.run("bomAttrsGroup('ACDB')");
  assert.ok(E.html('ba-wrap').indexOf('id="ba-ph"') > 0 && E.html('ba-wrap').indexOf('id="ba-in"') < 0);
  assert.ok(E.html('ba-wrap').indexOf('value="5"') > 0, 'capacity kept');
  E.field('ba-ph', '3');
  E.field('bb-cat', 'DCDB'); E.run("bomAttrsGroup('DCDB')");
  assert.ok(E.html('ba-wrap').indexOf('<option value="4" selected>') > 0, 'inputs kept');
  E.field('ba-kw', '5'); E.field('ba-in', '4'); E.field('ba-out', '');
  E.run(one + 'saveBomTemplate()');
  assert.deepStrictEqual(JSON.parse(E.run('JSON.stringify(DB.boms[0].attrs)')), { kw: '5', in: '4' });
  assert.ok(Object.keys(E.store).some(function (k) { return String(E.store[k]).indexOf('"attrs":{"kw":"5","in":"4"}') >= 0; }), 'kept in this browser');
  ok('New BOM: group change keeps what was typed; only the shown filled fields are stored');

  var id = E.run('DB.boms[0].id');
  E.run('openBomDetails(' + JSON.stringify(id) + ')');
  assert.ok(/Capacity \(kW\)<\/dt><dd>5</.test(E.html('mo-b')));
  E.run('openBomBuilder(' + JSON.stringify(id) + ')');
  assert.ok(E.html('mo-b').indexOf('value="5"') > 0);
  E.field('bb-name', 'Four way'); E.field('bb-cat', 'DCDB'); E.field('bb-specs', ''); E.field('bb-tags', ''); E.field('ba-kw', ''); E.field('ba-in', '4');
  E.run(one + 'saveBomTemplate()');
  assert.deepStrictEqual(JSON.parse(E.run('JSON.stringify(DB.boms[0].attrs)')), { in: '4' }, 'a cleared field is removed');
  E.run('cloneBom(' + JSON.stringify(id) + ')');
  assert.deepStrictEqual(JSON.parse(E.run('JSON.stringify(DB.boms[1].attrs)')), { in: '4' });
  E.run('_bomModify({ t: DB.boms[0], bom: { items: [{pid:"p1",bid:"b1",qty:3}] } }, function () {})');
  assert.strictEqual(E.run('DB.boms[0].items[0].qty'), 3);
  assert.deepStrictEqual(JSON.parse(E.run('JSON.stringify(DB.boms[0].attrs)')), { in: '4' });
  ok('details show the values; edit, clone and "Modify current BOM" keep them');

  E.run('activeBOM = function () { return { name: "DCDB 2in2out 600V", cat: "DCDB", items: [{pid:"p1",bid:"b1",qty:1}] }; }; saveBomAsTemplate()');
  body = E.html('mo-b');
  assert.ok(body.indexOf('Cover image') > 0 && body.indexOf('id="st-cat" onchange="bomAttrsGroup(this.value)"') > 0);
  assert.ok(body.indexOf('<option value="2" selected>') > 0 && body.indexOf('<option value="600" selected>') > 0, 'read from the name');
  E.field('st-n', 'From a box'); E.field('st-cat', 'DCDB'); E.field('st-sp', ''); E.field('st-tags', '');
  E.field('ba-kw', ''); E.field('ba-ip', ''); E.field('ba-mat', ''); E.field('ba-in', '2'); E.field('ba-out', '2'); E.field('ba-vdc', '600'); E.field('ba-prot', ''); E.field('ba-amp', ''); E.field('ba-dcspd', '');
  E.run('_moOk()');
  assert.deepStrictEqual(JSON.parse(E.run('JSON.stringify(DB.boms.filter(function (b) { return b.n === "From a box"; })[0].attrs)')), { in: '2', out: '2', vdc: '600' });
  ok('Save BOM: cover image and technical fields, prefilled from the text');
}

/* ── server mode ── */
async function call(E, code) {
  E.run('window.__r = null');
  E.run(code + '.then(function (o) { window.__r = String(o); }, function (e) { window.__r = "err:" + e.message; });');
  await H.waitFor(function () { return E.run('window.__r') !== null; }, 'a call');
  return E.run('window.__r');
}
async function reload(E) {
  var n = E.run('MastersSrv.state.loaded');
  E.run('MastersSrv.load()');
  await H.waitFor(function () { return E.run('MastersSrv.state.loaded') > n; }, 'a reload');
}
function pick(E, name) { return JSON.parse(E.run('JSON.stringify(DB.boms.filter(function (b) { return b.n === ' + JSON.stringify(name) + '; })[0] || null)')); }
function find(name) { return 'DB.boms.filter(function (b) { return b.n === ' + JSON.stringify(name) + '; })[0]'; }
async function serverMode() {
  var E = H.serverEnv(); loadModule(E);
  await H.signIn(E, 'manager'); await H.shim(E);
  assert.strictEqual(E.run('MastersSrv.hasAttrs()'), true);
  var line = "items: [{ pid: '1', bid: '1', qty: 1 }]";
  assert.strictEqual(await call(E, "MastersSrv.saveTemplate(null, { n: 'Tech', cat: 'DCDB', specs: '', tags: [], " + line + ", attrs: { kw: '5', in: '4' } })"), 'true');
  await reload(E);
  assert.deepStrictEqual(pick(E, 'Tech').attrs, { kw: '5', in: '4' });
  assert.strictEqual(await call(E, "MastersSrv.saveTemplate(" + find('Tech') + ", { n: 'Tech', cat: 'DCDB', specs: 'x', tags: [], " + line + " })"), 'true');
  await reload(E);
  assert.deepStrictEqual(pick(E, 'Tech').attrs, { kw: '5', in: '4' }, 'absent: unchanged');
  E.run('cloneBom(' + JSON.stringify(pick(E, 'Tech').id) + ')');
  await H.waitFor(function () { return !!pick(E, 'Copy of Tech'); }, 'the clone');
  await reload(E);
  assert.deepStrictEqual(pick(E, 'Copy of Tech').attrs, { kw: '5', in: '4' });
  assert.strictEqual(await call(E, "MastersSrv.saveTemplate(" + find('Tech') + ", { n: 'Tech', cat: 'DCDB', specs: 'x', tags: [], " + line + ", attrs: {} })"), 'true');
  await reload(E);
  assert.deepStrictEqual(pick(E, 'Tech').attrs, {});
  ok('server: sent, read back, unchanged when absent, cloned, cleared');

  /* the server without the database update: no attrs key on any template */
  E.run("var __list = Store.list; Store.list = function (k) { var p = __list.apply(Store, arguments); return k === 'bomTemplates' ? p.then(function (r) { r.rows.forEach(function (x) { delete x.attrs; }); return r; }) : p; };");
  await reload(E);
  assert.strictEqual(E.run('MastersSrv.hasAttrs()'), false);
  assert.strictEqual(E.run("_bomAttrsField(null, 'DCDB')"), '');
  assert.strictEqual(E.run("'attrs' in MastersSrv.templateBody({ n: 'a', cat: 'DCDB', items: [], attrs: { kw: '5' } })"), false);
  assert.strictEqual(pick(E, 'Tech').attrs, undefined);
  ok('server without the database update: the fields are hidden and nothing is sent');
}

async function main() {
  rules();
  assert.ok(read('index.html').indexOf('js/bom-attrs.js') < read('index.html').indexOf('js/bom-filters.js'));
  demoMode();
  M = await L.startMock();
  H.setBase(M.url);
  try { await serverMode(); } finally { await M.close(); }
  console.log('bom-attrs: ' + passed + ' checks passed');
}
main().then(function () { process.exit(0); }, function (e) { console.error(e); process.exit(1); });
