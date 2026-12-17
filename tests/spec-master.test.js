'use strict';
/* BOM Manager > BOM Master (js/spec-master.js, docs/SPEC_MASTER_CONTRACT.md): the popup list in demo mode, the backup, and the server path
   against the mock API. */
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var H = require('./lib-srv-env.js');
var L = require('./lib-mock.js');
var SU = require('../js/store-utils.js');

var passed = 0, M;
function ok(name) { passed++; console.log('  ok   ' + name); }
function load(E) { ['js/bom-attrs.js', 'js/spec-master.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), E.ctx, { filename: f }); }); }
var FIELD = "{ key: 'f_a', label: '<img src=x>', type: 'choice', unit: '', options: ['x'], applies: ['all', 'DCDB'], section: 'General', when: null, important: true, filter: false, print: true, active: true }";

function demo() {
  var E = H.makeEnv(); load(E);
  E.run('DB.bomGroups = ["DCDB"]; CURRENT_USER = CURRENT_USER || {role:"admin"}; mTab = "specs"; PAGE = "masters";');
  var page = E.run('rMasters()');
  assert.ok(page.indexOf('mtab-specs') < 0 && page.indexOf('mtab-brands') > 0 && E.run('mTab') === 'brands', 'no tab; the old tab name lands on Brands');
  assert.ok(E.run('specButtonHtml()').indexOf('>BOM Master</button>') > 0);
  page = E.run('_specListHtml()');
  assert.ok(page.indexOf('Capacity (kW)') > 0 && page.indexOf('>Hide</button>') > 0 && page.indexOf('Input device = Fuse') > 0 && page.indexOf('data-a="print"') > 0 && page.indexOf('>Enclosure</th>') > 0);
  assert.ok(E.run('_specChipsHtml()').indexOf('data-b="ac"') > 0);
  assert.ok(E.run('specBox = "ac"; _specRowsHtml()').indexOf('MPPT count') < 0, 'AC view leaves the DC fields out');
  E.run('specBox = "all"; specAct("important", "kw")');
  assert.strictEqual(E.run('DB.specFields[0].important'), true, 'ticked in place');
  var n = E.run('DB.specFields.length');
  E.run('specAct("down", "kw")');
  assert.strictEqual(E.run('DB.specFields[1].key'), 'kw');
  E.run('specAct("show", "kw")');
  assert.strictEqual(E.run('DB.specFields[1].active'), false, 'hidden, not deleted');
  assert.strictEqual(E.run('DB.specFields.length'), n);
  assert.ok(E.run('_specRowsHtml()').indexOf('data-k="kw"') < 0, 'a hidden field is out of the list');
  assert.ok(E.run('specHidden = true; _specRowsHtml()').indexOf('data-k="kw"') > 0, 'and listed under Hidden');
  E.run('specHidden = false');
  assert.strictEqual(E.run('_specKey("Cable Gland size", specList())'), 'f_cable_gland_size');
  E.run('DB.specFields.push(' + FIELD + ')');
  assert.ok(E.run('_specListHtml()').indexOf('<img') < 0, 'user text is escaped');
  assert.strictEqual(E.run('_specKey("a", specList())'), 'f_a_2');
  ok('demo: button, popup list, ticks, hide, move, new keys, escaped text');

  assert.strictEqual(E.run('!!_specTwin(specList(), null, "  ip  RATING ", ["all"])'), true, 'same name refused');
  assert.strictEqual(E.run('_specTwin(specList(), "outcab", "Output cable size", ["dc"])'), null, 'DC and AC may share a name');
  E.run('var L = _specCopy(specList()), O = _specFind(L, "prot"), N = JSON.parse(JSON.stringify(O)); N.options = ["Fuse link", "DC MCB"]; var FREED = _specFollow(L, _specCopy(O), N);');
  assert.strictEqual(E.run('_specFind(L, "dcpole").when.in.join()'), 'DC MCB', 'a kept value stays');
  assert.strictEqual(E.run('_specFind(L, "fsize").when'), null, 'Fuse is gone with another count of options: shown always');
  assert.ok(E.run('FREED.indexOf("Input fuse size") >= 0'));
  E.run('L = _specCopy(specList()); N.options = ["Fuse link", "DC MCB", "DC Isolator", "None"]; FREED = _specFollow(L, _specCopy(_specFind(L, "prot")), N);');
  assert.strictEqual(E.run('_specFind(L, "fsize").when.in.join()'), 'Fuse link', 'a renamed option is followed');
  assert.strictEqual(E.run('FREED.length'), 0);
  ok('duplicate names refused; "show when" follows renamed and removed options');

  var clean = SU.cleanSpecFields([{ key: 'a', type: 'tick' }, { key: 'a', type: 'tick' }, { key: 'B!', type: 'tick' }, null, { key: 'c', type: 'date' }]);
  assert.deepStrictEqual(clean.map(function (f) { return f.key + ':' + f.label + ':' + f.active; }), ['a:a:true']);
  var v = SU.validateBackup({ app: 'box-estimator', format: 2, db: { brands: [], specFields: [{ key: 'kw', label: 'kW', type: 'number' }] } });
  assert.ok(v.ok, v.errors.join('; '));
  assert.strictEqual(v.data.db.specFields.length, 1, 'the backup keeps the fields');
  assert.strictEqual(SU.validateBackup({ app: 'box-estimator', format: 2, db: { brands: [] } }).data.db.specFields, undefined);
  ok('stored and imported lists are cleaned; a backup carries them');
}

async function server() {
  var E = H.serverEnv(); load(E);
  await H.signIn(E, 'manager'); await H.shim(E);
  await H.waitFor(function () { return E.run('MastersSrv.state.specState') !== undefined; }, 'the load');
  assert.strictEqual(E.run('MastersSrv.specState()'), 'ok');
  E.run('mTab = "boms"; PAGE = "masters"; specAct("show", "kw")');
  await H.waitFor(function () { return E.run('!!MastersSrv.state.specV'); }, 'the first save');
  var n = E.run('MastersSrv.state.loaded');
  E.run('MastersSrv.load()');
  await H.waitFor(function () { return E.run('MastersSrv.state.loaded') > n; }, 'a reload');
  assert.strictEqual(E.run('DB.specFields[0].active'), false);
  E.run('MastersSrv.state.specState = "setup"');
  var page = E.run('_specListHtml()');
  assert.ok(page.indexOf('has not been applied') > 0 && page.indexOf('>Hide</button>') < 0 && page.indexOf('>Show</button>') < 0, 'read only');
  ok('server: saved, read back; read only with a sentence before the SQL');
}

(async function () {
  demo();
  M = await L.startMock();
  H.setBase(M.url);
  try { await server(); } finally { await M.close(); }
  console.log('spec-master: ' + passed + ' checks passed');
})().catch(function (e) { console.error(e); process.exit(1); });
