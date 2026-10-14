#!/usr/bin/env node
/*
 * Tests for js/validate.js (plain Node, no dependencies):
 *
 *   node tests/validate.test.js
 */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.resolve(__dirname, '..');
var validateMasters = require(path.join(ROOT, 'js', 'validate.js'));

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n         ' + e.message); }
}
function assert(c, m) { if (!c) throw new Error(m || 'assertion failed'); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function find(list, pathPart, msgPart) {
  return list.filter(function (x) {
    return (!pathPart || x.path.indexOf(pathPart) >= 0) && (!msgPart || x.msg.toLowerCase().indexOf(msgPart.toLowerCase()) >= 0);
  });
}
function expectError(data, pathPart, msgPart) {
  var r = validateMasters(data);
  assert(find(r.errors, pathPart, msgPart).length > 0,
    'expected error [' + pathPart + ' / ' + msgPart + '], got errors: ' + JSON.stringify(r.errors) + ' warnings: ' + JSON.stringify(r.warnings));
}
function expectWarning(data, pathPart, msgPart) {
  var r = validateMasters(data);
  assert(find(r.warnings, pathPart, msgPart).length > 0,
    'expected warning [' + pathPart + ' / ' + msgPart + '], got warnings: ' + JSON.stringify(r.warnings) + ' errors: ' + JSON.stringify(r.errors));
}

/* small known-good set; brand "a" and "a_b" would be ambiguous, so not used here */
function good() {
  return clone({
    brands: [{ id: 'acme', n: 'Acme', on: 1 }, { id: 'zeta', n: 'Zeta', on: 1 }],
    products: [
      { id: 'dc_spd', n: 'DC SPD', cat: 'DC Protection', unit: 'Nos' },
      { id: 'cable', n: 'Cable', cat: 'Cable', unit: 'Mtr', size: '4 Sq.mm' }
    ],
    boms: [{
      id: 't1', n: 'Template 1', cat: 'DCDB', in: 1, out: 1,
      items: [
        { pid: 'dc_spd', bid: 'acme', n: 'DC SPD', qty: 2, rate: 100 },
        { pid: 'cable', bid: 'zeta', n: 'Cable', qty: 3, rate: 30 }
      ]
    }],
    prices: { acme_dc_spd: 100, zeta_cable: 30, acme_cable: 32 }
  });
}

console.log('validateMasters');

test('good data has no errors and no warnings', function () {
  var r = validateMasters(good());
  assert(r.errors.length === 0 && r.warnings.length === 0, JSON.stringify(r));
});

test('returns {errors, warnings} arrays of {path,msg}', function () {
  var r = validateMasters(good());
  assert(Array.isArray(r.errors) && Array.isArray(r.warnings));
  var bad = good(); bad.brands.push({ id: 'acme', n: 'Dup' });
  var e = validateMasters(bad).errors[0];
  assert(typeof e.path === 'string' && typeof e.msg === 'string');
});

test('does not modify its input', function () {
  var d = good(), before = JSON.stringify(d);
  validateMasters(d);
  assert(JSON.stringify(d) === before);
});

test('non-object input is an error', function () {
  assert(validateMasters(null).errors.length === 1);
  assert(validateMasters('x').errors.length === 1);
});

test('missing collections are errors', function () {
  var r = validateMasters({});
  assert(r.errors.length === 4, JSON.stringify(r.errors));
});

test('duplicate brand id', function () {
  var d = good(); d.brands.push({ id: 'acme', n: 'Other' });
  expectError(d, 'brands[2].id', 'duplicate');
});
test('duplicate product id', function () {
  var d = good(); d.products.push({ id: 'cable', n: 'Cable 2', cat: 'Cable', unit: 'Mtr' });
  expectError(d, 'products[2].id', 'duplicate');
});
test('duplicate BOM id', function () {
  var d = good(); d.boms.push(clone(d.boms[0]));
  expectError(d, 'boms[1].id', 'duplicate');
});

test('brand missing id / name', function () {
  var d = good(); d.brands.push({ n: 'No id' }, { id: 'noname' });
  expectError(d, 'brands[2].id', 'missing');
  expectError(d, 'brands[3].n', 'missing');
});
test('product missing id / name / category / unit', function () {
  var d = good(); d.products.push({ n: 'x', cat: 'c', unit: 'Nos' }, { id: 'p3', cat: 'c', unit: 'Nos' }, { id: 'p4', n: 'x', unit: 'Nos' }, { id: 'p5', n: 'x', cat: 'c' });
  expectError(d, 'products[2].id', 'missing');
  expectError(d, 'products[3].n', 'missing');
  expectError(d, 'products[4].cat', 'missing');
  expectError(d, 'products[5].unit', 'missing');
});
test('BOM missing id / name / category', function () {
  var d = good(); d.boms[0].id = ''; d.boms[0].n = ''; delete d.boms[0].cat;
  expectError(d, 'boms[0].id', 'missing');
  expectError(d, 'boms[0].n', 'missing');
  expectError(d, 'boms[0].cat', 'missing');
});

test('invalid unit', function () {
  var d = good(); d.products[0].unit = 'Bunch';
  expectError(d, 'products[0].unit', 'invalid unit');
});
test('valid units all accepted; data.units overrides the list', function () {
  validateMasters.UNITS.forEach(function (u) {
    var d = good(); d.products[0].unit = u;
    assert(validateMasters(d).errors.length === 0, 'unit ' + u);
  });
  var d = good(); d.products[0].unit = 'Bunch'; d.units = ['Bunch', 'Nos', 'Mtr'];
  assert(validateMasters(d).errors.length === 0);
});

test('unknown brand id in BOM item', function () {
  var d = good(); d.boms[0].items[0].bid = 'branded';
  expectError(d, 'boms[0].items[0].bid', 'unknown brand');
});
test('unknown product id in BOM item', function () {
  var d = good(); d.boms[0].items[1].pid = 'ghost';
  expectError(d, 'boms[0].items[1].pid', 'unknown product');
});
test('item with missing brand / product id', function () {
  var d = good(); delete d.boms[0].items[0].bid; delete d.boms[0].items[1].pid;
  expectError(d, 'items[0].bid', 'missing');
  expectError(d, 'items[1].pid', 'missing');
});

test('qty <= 0 or NaN', function () {
  [0, -1, NaN, 'abc', undefined, null].forEach(function (q) {
    var d = good(); d.boms[0].items[0].qty = q;
    expectError(d, 'boms[0].items[0].qty', 'qty');
  });
});
test('qty as numeric string is accepted', function () {
  var d = good(); d.boms[0].items[0].qty = '2';
  assert(validateMasters(d).errors.length === 0);
});

test('negative rate is an error', function () {
  var d = good(); d.boms[0].items[0].rate = -5;
  expectError(d, 'boms[0].items[0].rate', 'negative');
});
test('non-numeric rate is an error', function () {
  var d = good(); d.boms[0].items[0].rate = 'abc';
  expectError(d, 'boms[0].items[0].rate', 'number');
});
test('rate 0 is a warning, missing rate is fine', function () {
  var d = good(); d.boms[0].items[0].rate = 0;
  expectWarning(d, 'items[0].rate', 'rate is 0');
  var e = good(); delete e.boms[0].items[0].rate;
  var r = validateMasters(e);
  assert(r.errors.length === 0 && r.warnings.length === 0, JSON.stringify(r));
});
test('rate different from price table is a warning', function () {
  var d = good(); d.boms[0].items[0].rate = 150;
  expectWarning(d, 'items[0].rate', 'differs');
});

test('used pair without a price is a warning', function () {
  var d = good(); delete d.prices.zeta_cable;
  expectWarning(d, 'boms[0].items[1]', 'no price for zeta_cable');
});
test('product without any price is a warning', function () {
  var d = good(); delete d.prices.zeta_cable; delete d.prices.acme_cable;
  expectWarning(d, 'products[1]', 'no price from any brand');
});
test('product used in no BOM is a warning', function () {
  var d = good(); d.products.push({ id: 'spare', n: 'Spare', cat: 'x', unit: 'Nos' }); d.prices.acme_spare = 5;
  expectWarning(d, 'products[2]', 'not used in any BOM');
});
test('duplicate product with the same name in one BOM is a warning; different roles are fine', function () {
  var d = good(); d.boms[0].items.push({ pid: 'dc_spd', bid: 'acme', n: 'DC SPD', qty: 1, rate: 100 });
  expectWarning(d, 'boms[0].items[2]', 'again');
  var e = good();
  e.boms[0].items[0].n = 'I/P DC SPD';
  e.boms[0].items.push({ pid: 'dc_spd', bid: 'acme', n: 'O/P DC SPD', qty: 1, rate: 100 });
  var r = validateMasters(e);
  assert(r.errors.length === 0 && r.warnings.length === 0, JSON.stringify(r));
});
test('inactive brand used in BOM is a warning', function () {
  var d = good(); d.brands[0].on = 0;
  expectWarning(d, 'boms[0].items[0].bid', 'inactive');
});
test('in/out must be whole numbers >= 1 (warning)', function () {
  var d = good(); d.boms[0].in = 0; d.boms[0].out = 1.5;
  expectWarning(d, 'boms[0].in', 'whole number');
  expectWarning(d, 'boms[0].out', 'whole number');
});

test('BOM with no items / items not an array', function () {
  var d = good(); d.boms[0].items = [];
  expectError(d, 'boms[0].items', 'no items');
  var e = good(); delete e.boms[0].items;
  expectError(e, 'boms[0].items', 'array');
});

test('price must be a positive number', function () {
  [0, -3, NaN, 'abc', null, '', true].forEach(function (v) {
    var d = good(); d.prices.acme_cable = v;
    expectError(d, 'prices.acme_cable', 'positive number');
  });
});
test('numeric string price is accepted', function () {
  var d = good(); d.prices.acme_cable = '32.5';
  assert(validateMasters(d).errors.length === 0);
});
test('price key must resolve to existing brand and product', function () {
  var d = good(); d.prices.nobrand_cable = 5;
  expectError(d, 'prices.nobrand_cable', 'does not resolve');
  var e = good(); e.prices.acme_noproduct = 5;
  expectError(e, 'prices.acme_noproduct', 'does not resolve');
  var f = good(); f.prices.acme = 5;
  expectError(f, 'prices.acme', 'does not resolve');
});
test('price key resolves by brand id, not first underscore (brand ids with underscore)', function () {
  var d = good();
  d.brands.push({ id: 'my_brand', n: 'My Brand', on: 1 });
  d.prices.my_brand_dc_spd = 90;          // brand "my_brand" + product "dc_spd"
  var r = validateMasters(d);
  assert(r.errors.length === 0, JSON.stringify(r.errors));
  assert(r.warnings.length === 0, JSON.stringify(r.warnings));
});
test('price key with underscore product id resolves (acme + dc_spd)', function () {
  var d = good();
  assert(validateMasters(d).errors.length === 0);
  d.products = d.products.filter(function (p) { return p.id !== 'dc_spd'; });
  d.boms[0].items.shift();
  expectError(d, 'prices.acme_dc_spd', 'does not resolve');
});
test('ambiguous price key is an error', function () {
  var d = good();
  d.brands.push({ id: 'acme_dc', n: 'Acme DC', on: 1 });
  d.products.push({ id: 'spd', n: 'SPD', cat: 'x', unit: 'Nos' });
  d.prices.acme_dc_spd = 10;   // acme + dc_spd  OR  acme_dc + spd
  expectError(d, 'prices.acme_dc_spd', 'ambiguous');
});
test('__proto__ ids and keys do not crash', function () {
  var d = good(); d.brands.push({ id: '__proto__', n: 'x' }); d.prices['__proto__'] = 1;
  validateMasters(d);
});

console.log('\nDEV_SEED (js/dev-seed.js)');
var seed = (function () {
  var sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'dev-seed.js'), 'utf8'), sandbox);
  return sandbox.window.DEV_SEED;
})();

test('cleaned DEV_SEED: zero errors and zero warnings', function () {
  var r = validateMasters(seed);
  assert(r.errors.length === 0 && r.warnings.length === 0, JSON.stringify(r, null, 1));
});
test('DEV_SEED keeps the top-level shape and is marked dev only', function () {
  ['brands', 'products', 'boms', 'prices', 'customers', 'units'].forEach(function (k) { assert(seed[k], 'missing ' + k); });
  assert(seed.devOnly === true);
  assert(/DEV ONLY/.test(fs.readFileSync(path.join(ROOT, 'js', 'dev-seed.js'), 'utf8').slice(0, 400)));
});
test('DEV_SEED: every BOM item rate equals its price-table value', function () {
  seed.boms.forEach(function (b) {
    b.items.forEach(function (it) {
      assert(seed.prices[it.bid + '_' + it.pid] === it.rate, b.id + ' ' + it.pid + '@' + it.bid);
      assert(it.rate > 0, b.id + ' ' + it.pid + ' rate 0');
    });
  });
});
test('DEV_SEED: every product has a unit; cable products are per metre', function () {
  seed.products.forEach(function (p) { assert(p.unit, p.id); });
  ['cable', 'dc_cable'].forEach(function (id) {
    assert(seed.products.filter(function (p) { return p.id === id; })[0].unit === 'Mtr');
  });
});
test('DEV_SEED: in/out match the template name (NINNOUT)', function () {
  seed.boms.forEach(function (b) {
    var m = /(\d+)IN(\d+)OUT/i.exec(b.n);
    if (m) assert(b.in === +m[1] && b.out === +m[2], b.id + ' in/out');
  });
});
test('DEV_SEED: 6 fictional customers with the editor fields', function () {
  assert(seed.customers.length === 6);
  var fields = ['id', 'name', 'firm', 'phone', 'email', 'address', 'city', 'state', 'pin', 'country', 'gstin', 'gstType', 'type', 'industry', 'payTerms', 'rating', 'priority', 'source', 'tags', 'notes', 'documents', 'createdAt'];
  var ids = {};
  seed.customers.forEach(function (c) {
    fields.forEach(function (f) { assert(f in c, c.id + ' missing ' + f); });
    assert(!ids[c.id], 'duplicate customer id'); ids[c.id] = 1;
    assert(/DEV ONLY/.test(c.notes), c.id + ' not marked DEV ONLY');
  });
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
