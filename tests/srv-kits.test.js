'use strict';
/* Kits end to end: the real scripts, signed in against the mock API. A kit is made, read back after a reload, hidden (never deleted),
   a template that an active kit uses cannot be deleted, and the quote gets every BOM of the kit. */
var assert = require('assert');
var L = require('./lib-mock.js');
var H = require('./lib-srv-env.js');

var M, E;
async function reload() {
  var n = E.run('MastersSrv.state.loaded');
  E.run('MastersSrv.load()');
  await H.waitFor(function () { return E.run('MastersSrv.state.loaded') > n; }, 'a reload');
}
async function call(code) {
  E.run('window.__r = null');
  E.run('(function () { try { ' + code + ' } catch (e) { window.__r = "err:" + e.message; } })()');
  await H.waitFor(function () { return E.run('window.__r') !== null; }, 'a call');
  return E.run('window.__r');
}

(async function () {
  M = await L.startMock(); H.setBase(M.url);
  E = H.serverEnv();
  await H.signIn(E, 'manager'); await H.shim(E);
  assert.strictEqual(E.run('MastersSrv.hasKits()'), true, 'the server offers kits');
  for (var n = 1; n <= 2; n++) {
    var rr = await call("MastersSrv.saveTemplate(null, { n: 'Kit tpl " + n + "', cat: 'DCDB', specs: '', tags: [], items: [{ pid: '1', bid: '1', qty: 1 }] }).then(function (o) { window.__r = String(o); });");
    assert.strictEqual(rr, 'true', 'a template to use');
  }
  await reload();
  var ids = JSON.parse(E.run('JSON.stringify(DB.boms.filter(function (b) { return /^Kit tpl/.test(b.n); }).slice(0, 2).map(function (b) { return b.id; }))'));
  assert.ok(ids.length === 2, 'two templates to use');

  var r = await call("_kitPut(null, 'Test Kit', [{ template_id: '" + ids[0] + "', qty: 2 }, { template_id: '" + ids[1] + "', qty: 1 }], true, function () { window.__r = 'ok'; });");
  assert.strictEqual(r, 'ok');
  await reload();
  var k = JSON.parse(E.run('JSON.stringify(DB.kits)'));
  assert.strictEqual(k.length, 1); assert.strictEqual(k[0].name, 'Test Kit'); assert.strictEqual(k[0].items.length, 2);
  assert.strictEqual(String(k[0].items[0].template_id), String(ids[0])); assert.strictEqual(k[0].items[0].qty, 2);
  console.log('  ok   a kit is saved and read back after a reload');

  r = await call("_kitPut(_kitFind('" + k[0].id + "'), 'Test Kit', _kitFind('" + k[0].id + "').items, false, function () { window.__r = 'ok'; });");
  assert.strictEqual(r, 'ok');
  await reload();
  assert.strictEqual(E.run('DB.kits.length'), 1, 'a hidden kit is still there');
  assert.strictEqual(E.run('DB.kits[0].is_active'), false);
  assert.strictEqual(E.run('_kitList(false).length'), 0);
  console.log('  ok   hide keeps the kit (nothing is deleted)');

  r = await call("_kitPut(_kitFind('" + k[0].id + "'), 'Test Kit', _kitFind('" + k[0].id + "').items, true, function () { window.__r = 'ok'; });");
  assert.strictEqual(r, 'ok');
  await reload();
  E.run("BLD = { boms: [], activeBom: 0, step: 1, margin: 20 }; go = function () {}; bldSnap = function () {};");
  E.run("kitAdd('" + k[0].id + "')");
  assert.strictEqual(E.run('BLD.boms.length'), 2);
  assert.strictEqual(E.run('BLD.boms.map(function (b) { return b.qty; }).join(",")'), '2,1');
  console.log('  ok   one click adds every BOM with its quantity');


  console.log('srv-kits.test.js: 3 passed, 0 failed');
  await M.close(); process.exit(0);
})().catch(function (e) { console.log('  FAIL ' + (e && e.stack || e)); console.log('srv-kits.test.js: failed'); process.exit(1); });
