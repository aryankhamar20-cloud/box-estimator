'use strict';
/* Model-wise prices end to end: the real scripts, signed in against the mock API. One product, one brand, two part codes:
   saved with the product, read back after a reload, a removed model goes away, and the server refuses a second row without a code. */
var assert = require('assert');
var L = require('./lib-mock.js');
var H = require('./lib-srv-env.js');

var M, E;
async function reload() {
  var n = E.run('MastersSrv.state.loaded');
  E.run('MastersSrv.load()');
  await H.waitFor(function () { return E.run('MastersSrv.state.loaded') > n; }, 'a reload');
}
function product() { return E.run("JSON.stringify((function () { var p = DB.products.filter(function (x) { return x.n === 'Model Test Part'; })[0]; return p ? { id: p.id, codes: p.codes, models: p.models, price: DB.prices[DB.brands[0].id + '_' + p.id], no: productNo(p), brand: DB.brands[0].id } : null; })())"); }

(async function () {
  M = await L.startMock(); H.setBase(M.url);
  E = H.serverEnv();
  await H.signIn(E, 'manager'); await H.shim(E);
  assert.strictEqual(E.run('MastersSrv.hasModels()'), true, 'the server offers model prices');

  var save = "MastersSrv.saveProduct(null, { n: 'Model Test Part', cat: DB.product_cats[0], spec: '', size: '', unit: DB.units[0] }," +
    " (function () { var b = DB.brands[0].id, out = [[b, 850]]; out.rows = [{ bid: b, code: 'SPD-40KA', v: 850 }, { bid: b, code: 'SPD-80KA', v: 1200 }]; return out; })()).then(function (r) { window.__r = r; })";
  E.run('window.__r = null'); E.run(save);
  await H.waitFor(function () { return E.run('window.__r') !== null; }, 'the save');
  assert.strictEqual(E.run('window.__r.ok'), true);
  assert.strictEqual(JSON.parse(product()).price, 850, 'the price is on screen right after the save, without a reload');
  await reload();
  var p = JSON.parse(product()), codes = {}; codes[p.brand] = 'SPD-40KA';
  assert.strictEqual(p.price, 850, 'the first row is the main price');
  assert.deepStrictEqual(p.codes, codes);
  assert.deepStrictEqual(p.models, [{ bid: p.brand, code: 'SPD-80KA', v: 1200 }]);
  assert.ok(/^P-\d{5}/.test(p.no), 'product number');
  console.log('  ok   saved and read back: main price with its code, one model');

  E.run('window.__r = null');
  E.run("MastersSrv.saveRows('" + p.id + "', [{ bid: '" + p.brand + "', code: 'SPD-40KA', v: 900 }]).then(function () { window.__r = 'ok'; }, function (e) { window.__r = String(e && e.message); })");
  await H.waitFor(function () { return E.run('window.__r') !== null; }, 'the second save');
  assert.strictEqual(E.run('window.__r'), 'ok');
  assert.strictEqual(JSON.parse(product()).price, 900, 'a changed price is on screen right after the save');
  await reload();
  p = JSON.parse(product());
  assert.strictEqual(p.price, 900);
  assert.deepStrictEqual(p.models, [], 'a model that was taken off the screen is gone');
  console.log('  ok   a changed main price and a removed model');

  E.run('window.__r = null');
  E.run("MastersSrv.saveRows('" + p.id + "', [{ bid: '" + p.brand + "', code: '', v: 900 }, { bid: '" + p.brand + "', code: '', v: 5 }]).then(function () { window.__r = 'ok'; }, function (e) { window.__r = 'refused'; })");
  await H.waitFor(function () { return E.run('window.__r') !== null; }, 'the refused save');
  assert.strictEqual(E.run('window.__r'), 'refused');
  console.log('  ok   an extra row without a part code is refused');

  console.log('srv-models.test.js: 3 passed, 0 failed');
  await M.close(); process.exit(0);
})().catch(function (e) { console.log('  FAIL ' + (e && e.stack || e)); console.log('srv-models.test.js: failed'); process.exit(1); });
