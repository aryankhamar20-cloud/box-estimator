'use strict';
/* Add products and prices by lines, end to end: the real scripts, signed in against the mock API (server mode). */
var assert = require('assert');
var L = require('./lib-mock.js');
var H = require('./lib-srv-env.js');
var M, E;
async function reload() { var n = E.run('MastersSrv.state.loaded'); E.run('MastersSrv.load()'); await H.waitFor(function () { return E.run('MastersSrv.state.loaded') > n; }, 'a reload'); }
function row(o) { return Object.assign({ cat: '', name: 'Line Test MCB', spec: '16A', unit: 'Nos', bid: '', code: '', price: '100' }, o || {}); }
(async function () {
  M = await L.startMock(); H.setBase(M.url);
  E = H.serverEnv();
  await H.signIn(E, 'manager'); await H.shim(E);
  var cat = E.run('DB.product_cats[0]'), b = JSON.parse(E.run('JSON.stringify(DB.brands.filter(function (x) { return x.on; }).slice(0, 2).map(function (x) { return x.id; }))'));
  assert.ok(cat && b.length === 2, 'a category and two active brands to use');
  E.run('window.__done = false; go = function () { window.__done = true; }; closeMo = function () {};');
  var lines = [row({ cat: cat, bid: b[0], price: '100' }), row({ cat: cat, bid: b[1], price: '120' }), row({ cat: cat, bid: b[1], code: 'LT-2', price: '130' })];
  E.run('plnSave(' + JSON.stringify(lines) + ')');
  await H.waitFor(function () { return E.run('window.__done') === true; }, 'the save');
  await reload();
  var p = JSON.parse(E.run("JSON.stringify((function () { var p = DB.products.filter(function (x) { return x.n === 'Line Test MCB'; })[0]; return p ? { id: p.id, cat: p.cat, models: p.models, p0: DB.prices[SU.priceKey('" + b[0] + "', p.id)], p1: DB.prices[SU.priceKey('" + b[1] + "', p.id)] } : null; })())"));
  assert.ok(p, 'the product was created'); assert.strictEqual(p.p0, 100); assert.strictEqual(p.p1, 120);
  assert.deepStrictEqual(p.models, [{ bid: b[1], code: 'LT-2', v: 130 }], 'the second price of a brand is a model');
  console.log('  ok   three lines make one product with two brand prices and one model');
  var res = JSON.parse(E.run('JSON.stringify(_plnCheck(' + JSON.stringify([row({ cat: cat, bid: b[0], price: '5' })]) + ').errs)'));
  assert.ok(/already/.test(res[0]), 'the brand already has a price: nothing is overwritten');
  E.run('window.__done = false; plnSave(' + JSON.stringify([row({ cat: cat, bid: b[0], price: '5' })]) + ')');
  await new Promise(function (r) { setTimeout(r, 300); });
  assert.strictEqual(E.run('window.__done'), false, 'a line with a problem saves nothing');
  console.log('  ok   an existing price is never overwritten by a line');
  console.log('srv-lines.test.js: 2 passed, 0 failed');
  await M.close(); process.exit(0);
})().catch(function (e) { console.log('  FAIL ' + (e && e.stack || e)); console.log('srv-lines.test.js: failed'); process.exit(1); });
