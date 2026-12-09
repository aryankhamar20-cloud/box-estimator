#!/usr/bin/env node
/* Plain Node tests for js/store-utils.js:  node tests/storage.test.js */
'use strict';
var assert = require('assert');
var U = require('../js/store-utils.js');

var passed = 0, failed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack || e).toString().split('\n').slice(0, 3).join('\n       ')); }
}

console.log('price keys');
t('priceKey keeps the bid_pid format', function () { assert.strictEqual(U.priceKey('polycab', 'dc_cable'), 'polycab_dc_cable'); });
t('parsePriceKey never splits on underscore', function () {
  var r = U.parsePriceKey('brand_12_p_5', ['brand_1', 'brand_12'], ['p_5']);
  assert.deepStrictEqual([r.bid, r.pid], ['brand_12', 'p_5']);
});
t('parsePriceKey prefers the candidate with a known product', function () {
  var r = U.parsePriceKey('a_b_c', ['a', 'a_b'], ['b_c']);
  assert.deepStrictEqual([r.bid, r.pid, r.orphan], ['a', 'b_c', false]);
});
t('parsePriceKey returns null for unknown brand', function () { assert.strictEqual(U.parsePriceKey('zzz_p1', ['a'], ['p1']), null); });
t('removePricesForProduct is exact (cable vs dc_cable)', function () {
  var prices = { 'polycab_cable': 10, 'polycab_dc_cable': 20, 'waacab_cable': 30, 'waacab_dc_cable': 40 };
  var n = U.removePricesForProduct(prices, 'cable', ['polycab', 'waacab'], ['cable', 'dc_cable']);
  assert.strictEqual(n, 2);
  assert.deepStrictEqual(Object.keys(prices).sort(), ['polycab_dc_cable', 'waacab_dc_cable']);
});
t('removePricesForBrand is exact (brand_1 vs brand_12)', function () {
  var prices = { 'brand_1_p': 1, 'brand_12_p': 2, 'brand_1_q': 3 };
  var n = U.removePricesForBrand(prices, 'brand_1', ['brand_1', 'brand_12'], ['p', 'q']);
  assert.strictEqual(n, 2);
  assert.deepStrictEqual(Object.keys(prices), ['brand_12_p']);
});
t('orphanPriceKeys finds removed brand/product', function () {
  var o = U.orphanPriceKeys({ 'a_p': 1, 'gone_p': 2, 'a_gone': 3 }, ['a'], ['p']);
  assert.deepStrictEqual(o.sort(), ['a_gone', 'gone_p']);
});
t('genId has no underscore and is unique against taken', function () {
  var taken = {}, i, id;
  for (i = 0; i < 200; i++) { id = U.genId('b', taken); assert.ok(!/_/.test(id)); assert.ok(!taken[id]); taken[id] = 1; }
});
t('uuid shape', function () { assert.ok(/^[0-9a-f]{8}-[0-9a-f]{4}-/.test(U.uuid())); });

console.log('usage checks');
var db = {
  brands: [{ id: 'b1' }, { id: 'b2' }],
  products: [{ id: 'p1', n: 'MCB', cat: 'AC', unit: 'Nos' }, { id: 'p2', n: 'Cable', cat: 'Wire', unit: 'Mtr' }],
  prices: { 'b1_p1': 10, 'b2_p1': 11, 'b1_p2': 5 },
  boms: [{ id: 't1', n: 'ACDB', cat: 'AC', items: [{ pid: 'p1', bid: 'b1', qty: 1 }] }],
  quotes: [{ id: 1, qno: 'Q001', boms: [{ tmplId: 't1', items: [{ pid: 'p2', bid: 'b2', qty: 3 }] }], customer: 'Ravi' }, { id: 2, qno: 'Q002', customer: 'Sam', customerId: 9 }],
  purchases: [{ id: 5, qno: 'Q001', items: [{ pid: 'p2', bid: 'b2' }] }]
};
t('brandUsage counts templates, quotes, POs, prices', function () {
  var u = U.brandUsage(db, 'b2');
  assert.deepStrictEqual([u.boms.length, u.quotes.length, u.purchases.length, u.prices], [0, 1, 1, 1]);
  assert.ok(u.blocking > 0);
  assert.strictEqual(U.brandUsage(db, 'b1').boms.length, 1);
});
t('productUsage', function () {
  assert.strictEqual(U.productUsage(db, 'p1').boms.length, 1);
  assert.strictEqual(U.productUsage(db, 'p2').quotes[0], 'Q001');
  assert.strictEqual(U.productUsage(db, 'p2').prices, 1);
});
t('bomUsage via quote snapshot tmplId', function () { assert.strictEqual(U.bomUsage(db, 't1').blocking, 1); assert.strictEqual(U.bomUsage(db, 'zz').blocking, 0); });
t('catUsage / unitUsage', function () { assert.strictEqual(U.catUsage(db, 'AC').blocking, 1); assert.strictEqual(U.unitUsage(db, 'Mtr').blocking, 1); assert.strictEqual(U.unitUsage(db, 'Kg').blocking, 0); });
t('customerQuotes uses customerId first, then name', function () {
  assert.strictEqual(U.customerQuotes(db, { id: 9, name: 'Sam' }).length, 1);
  assert.strictEqual(U.customerQuotes(db, { id: 7, name: 'Ravi' }).length, 1);
  assert.strictEqual(U.customerQuotes(db, { id: 7, name: 'Sam' }).length, 0);   // Sam's quote is linked to id 9
});
t('linkQuotesToCustomers links unique names only, keeps rename working', function () {
  var cs = [{ id: 1, name: 'Ravi' }, { id: 2, name: 'Dup' }, { id: 3, name: 'dup' }];
  var qs = [{ customer: ' ravi ' }, { customer: 'Dup' }, { customer: 'Nobody' }, { customer: 'Ravi', customerId: 99 }];
  assert.strictEqual(U.linkQuotesToCustomers(cs, qs), 1);
  assert.strictEqual(qs[0].customerId, 1); assert.strictEqual(qs[1].customerId, undefined); assert.strictEqual(qs[3].customerId, 99);
  cs[0].name = 'Ravi Patel';                       // rename
  assert.strictEqual(U.customerQuotes({ quotes: qs }, cs[0]).length, 1);
});
t('nameExists is case/space insensitive and excludes self', function () {
  var l = [{ id: 1, n: 'THELEX' }, { id: 2, n: 'Havells' }];
  assert.ok(U.nameExists(l, ' thelex ')); assert.ok(!U.nameExists(l, 'thelex', 1)); assert.ok(!U.nameExists(l, ''));
});

console.log('field checks');
t('GSTIN', function () { assert.ok(U.checkGSTIN('24AAACM1234F1Z5')); assert.ok(!U.checkGSTIN('24AAACM1234F1')); assert.ok(!U.checkGSTIN('')); });
t('PAN', function () { assert.ok(U.checkPAN('AAACM1234F')); assert.ok(!U.checkPAN('AAACM12F')); });
t('PIN', function () { assert.ok(U.checkPin('1234')); assert.ok(!U.checkPin('123')); assert.ok(!U.checkPin('12ab')); assert.ok(!U.checkPin('')); });
t('email / phone', function () { assert.ok(U.checkEmail('a@b.in')); assert.ok(!U.checkEmail('a@b')); assert.ok(U.checkPhone('+91 98765 43210')); assert.ok(!U.checkPhone('12345')); });
t('ratingStars copes with letters and numbers', function () {
  assert.strictEqual(U.ratingStars('A+').n, 5); assert.strictEqual(U.ratingStars('B').n, 2); assert.strictEqual(U.ratingStars('4').n, 4);
  assert.strictEqual(U.ratingStars('').n, 0); assert.strictEqual(U.ratingStars(undefined).text.length, 5);
});
t('parsePrice handles pasted text', function () {
  assert.strictEqual(U.parsePrice('₹ 1,250.50'), 1250.5); assert.strictEqual(U.parsePrice(''), null);
  assert.ok(isNaN(U.parsePrice('12abc'))); assert.strictEqual(U.parsePrice(' 99 '), 99); assert.strictEqual(U.parsePrice('Rs. 40/-'), 40);
});
t('numOr: 0 is a valid value, blank gives the default', function () {
  assert.strictEqual(U.numOr('0', 20), 0); assert.strictEqual(U.numOr('', 20), 20); assert.strictEqual(U.numOr('abc', 20), 20); assert.strictEqual(U.numOr('150', 20, 0, 100), 100);
});
t('fmtDate', function () {
  assert.strictEqual(U.fmtDate('2026-10-14', 'DD/MM/YYYY'), '14/10/2026'); assert.strictEqual(U.fmtDate('2026-10-14', 'MM/DD/YYYY'), '10/14/2026');
  assert.strictEqual(U.fmtDate('2026-10-14', 'YYYY-MM-DD'), '2026-10-14'); assert.strictEqual(U.fmtDate(''), '');
});

console.log('CSV');
t('formula injection is neutralised', function () {
  assert.strictEqual(U.csvCell('=1+1'), "'=1+1"); assert.strictEqual(U.csvCell('+cmd|calc'), "'+cmd|calc"); assert.strictEqual(U.csvCell('-x'), "'-x");
  assert.strictEqual(U.csvCell('@SUM(A1)'), "'@SUM(A1)"); assert.strictEqual(U.csvCell('\tcmd'), "'\tcmd");
  assert.strictEqual(U.csvCell(-5), '-5'); assert.strictEqual(U.csvCell('plain'), 'plain'); assert.strictEqual(U.csvCell(null), '');
});
t('quoting for comma, quote, newline, custom separator', function () {
  assert.strictEqual(U.csvCell('a,b'), '"a,b"'); assert.strictEqual(U.csvCell('say "hi"'), '"say ""hi"""'); assert.strictEqual(U.csvCell('l1\nl2'), '"l1\nl2"');
  assert.strictEqual(U.csvCell('a;b', ';'), '"a;b"'); assert.strictEqual(U.csvCell('a,b', ';'), 'a,b');
});
t('toCSV / parseCSV round trip incl. formula apostrophe', function () {
  var rows = [['id', 'note'], ['1', '=cmd|calc'], ['2', 'a,"b"\nc'], ['3', '']];
  var back = U.parseCSV('﻿' + U.toCSV(rows));
  assert.deepStrictEqual(back, rows);
});
t('parseCSV auto-detects semicolon and tab', function () {
  assert.deepStrictEqual(U.parseCSV('a;b\n1;2'), [['a', 'b'], ['1', '2']]);
  assert.deepStrictEqual(U.parseCSV('a\tb\r\n1\t2\r\n'), [['a', 'b'], ['1', '2']]);
});
t('sepFromSetting', function () { assert.strictEqual(U.sepFromSetting(';'), ';'); assert.strictEqual(U.sepFromSetting('tab'), '\t'); assert.strictEqual(U.sepFromSetting('x'), ','); });

console.log('masters CSV import');
var base = { brands: [{ id: 'b1', n: 'Havells', cat: 'Primary', on: 1, note: '' }], products: [{ id: 'p1', n: 'MCB 32A', cat: 'AC', spec: '', size: '', unit: 'Nos', on: 1 }], boms: [], prices: {}, product_cats: ['AC'], bomGroups: ['DCDB'], units: ['Nos', 'Mtr'] };
t('brands: add + update by name, report rows', function () {
  var r = U.importBrandsCSV('id,name,category,note,active\n,Polycab,Indian,cables,1\nb1,Havells India,Primary,,0\n', base);
  assert.strictEqual(r.report.errors.length, 0); assert.strictEqual(r.report.added, 1); assert.strictEqual(r.report.updated, 1);
  assert.strictEqual(r.next.brands.length, 2); assert.strictEqual(r.next.brands[0].n, 'Havells India'); assert.strictEqual(r.next.brands[0].on, 0);
  assert.strictEqual(base.brands[0].n, 'Havells');                      // input state untouched
});
t('brands: errors carry row numbers and block everything', function () {
  var r = U.importBrandsCSV('name,category,active\nA,Primary,1\n,Primary,1\nB,Primary,maybe\nA,Other,1\n', base);
  assert.strictEqual(r.next, null);
  var rows = r.report.errors.map(function (e) { return e.row; });
  assert.deepStrictEqual(rows, [3, 4, 5]);
});
t('brands: missing header reported', function () {
  var r = U.importBrandsCSV('foo,bar\n1,2\n', base); assert.ok(/Missing column/.test(r.report.errors[0].msg)); assert.strictEqual(r.next, null);
});
t('products: new category and unit are created with warnings', function () {
  var r = U.importProductsCSV('name,category,spec,unit\nNew item,Cables,2.5 sqmm,Roll\n', base);
  assert.strictEqual(r.report.errors.length, 0); assert.ok(r.next.product_cats.indexOf('Cables') >= 0); assert.ok(r.next.units.indexOf('Roll') >= 0); assert.strictEqual(r.report.warnings.length, 2);
  assert.ok(/^p[0-9a-f]{8}$/.test(r.next.products[1].id));
});
t('prices matrix export then import round-trips', function () {
  var st = JSON.parse(JSON.stringify(base)); st.prices = { 'b1_p1': 125.5 };
  var csv = U.toCSV(U.pricesToRows(st));
  var r = U.importPricesCSV(csv, { brands: base.brands, products: base.products, prices: {} });
  assert.strictEqual(r.report.errors.length, 0); assert.deepStrictEqual(r.next.prices, { 'b1_p1': 125.5 });
});
t('prices import: blank keeps, 0 and - clear, bad text errors with row', function () {
  var st = { brands: base.brands.concat([{ id: 'b2', n: 'Polycab', on: 1 }]), products: base.products, prices: { 'b1_p1': 10, 'b2_p1': 20 } };
  var r = U.importPricesCSV('product_id,Havells [b1],Polycab [b2]\np1,,0\n', st);
  assert.deepStrictEqual(r.next.prices, { 'b1_p1': 10 });
  var r2 = U.importPricesCSV('product_id,Havells [b1]\np1,abc\npX,5\n', st);
  assert.strictEqual(r2.next, null); assert.deepStrictEqual(r2.report.errors.map(function (e) { return e.row; }), [2, 3]);
  var r3 = U.importPricesCSV('product_id,Nobody [zz]\np1,5\n', st); assert.strictEqual(r3.next, null);
});
t('prices import accepts pasted formatting (commas, rupee sign)', function () {
  var r = U.importPricesCSV('product_id,b1\np1,"₹ 1,200"\n', base); assert.strictEqual(r.next.prices['b1_p1'], 1200);
});
t('boms: group lines into templates, validate refs', function () {
  var csv = 'template_name,category,product_id,brand_id,qty,rate\nACDB 1ph,DCDB,p1,b1,2,\nACDB 1ph,DCDB,p1,b1,1,50\n';
  var r = U.importBomsCSV(csv, base);
  assert.strictEqual(r.report.errors.length, 0); assert.strictEqual(r.next.boms.length, 1); assert.strictEqual(r.next.boms[0].items.length, 2); assert.strictEqual(r.next.boms[0].items[1].rate, 50);
  var bad = U.importBomsCSV('template_name,product_id,brand_id,qty\nX,nope,b1,1\nX,p1,zz,1\nX,p1,b1,0\n', base);
  assert.strictEqual(bad.next, null); assert.deepStrictEqual(bad.report.errors.map(function (e) { return e.row; }), [2, 3, 4]);
});
t('bomsToRows then importBomsCSV is stable', function () {
  var st = JSON.parse(JSON.stringify(base)); st.boms = [{ id: 't1', n: 'T', cat: 'DCDB', specs: 's', tags: ['a', 'b'], items: [{ pid: 'p1', bid: 'b1', qty: 2 }] }];
  var r = U.importBomsCSV(U.toCSV(U.bomsToRows(st)), st);
  assert.strictEqual(r.report.errors.length, 0); assert.strictEqual(r.next.boms.length, 1); assert.deepStrictEqual(r.next.boms[0].tags, ['a', 'b']);
});
t('csvTemplate gives a comment row and a header', function () {
  var tpl = U.csvTemplate('brands'); assert.ok(tpl[0][0].charAt(0) === '#'); assert.ok(tpl[1].indexOf('name') >= 0);
  var r = U.importBrandsCSV(U.toCSV(tpl), base); assert.ok(r.report.errors.length === 0 && r.report.added === 0);
});

console.log('backup validation');
function goodBackup() {
  return {
    app: 'box-estimator', format: 2,
    db: {
      brands: [{ id: 'b1', n: 'Havells', cat: 'Primary', on: 1 }],
      products: [{ id: 'p1', n: 'MCB', cat: 'AC', unit: 'Nos', on: 1 }],
      boms: [{ id: 't1', n: 'T', cat: 'DCDB', items: [{ pid: 'p1', bid: 'b1', qty: 2 }] }],
      prices: { 'b1_p1': 100 },
      customers: [{ id: 1, name: 'Ravi', documents: [{ type: 'PAN Card', name: 'pan', data: 'data:application/pdf;base64,JVBERi0xLjQK' }] }],
      quotes: [{ id: 5, qno: 'Q001', customer: 'Ravi', final: 100, newFieldFromSales: { a: 1 } }],
      invoices: [{ id: 7, no: 'INV/2026-27/0001', qid: 5, amount: 100, status: 'unpaid' }],
      purchases: [], counters: { quote: 3, invoice: { '2026-27': 1 } }, bomGroups: ['DCDB'], product_cats: ['AC'], units: ['Nos']
    },
    company: { name: 'MY SOLAR', gstRate: 18, bogus: 1 }
  };
}
t('a good backup validates and keeps Sales-owned extra fields + counters; an old invoices list / invoice counter is ignored silently', function () {
  var r = U.validateBackup(JSON.stringify(goodBackup()));
  assert.ok(r.ok, r.errors.join('|')); assert.deepStrictEqual(r.data.db.quotes[0].newFieldFromSales, { a: 1 }); assert.deepStrictEqual(r.data.db.counters, { quote: 3 });
  assert.strictEqual(r.data.db.invoices, undefined); assert.ok(!r.warnings || !r.warnings.some(function (w) { return /invoice/i.test(w); }), 'no warning for the removed invoices');
  assert.strictEqual(r.counts.docs, 1); assert.strictEqual(r.data.company.name, 'MY SOLAR'); assert.strictEqual(r.data.company.bogus, undefined);
});
t('rejects non-JSON, wrong shape, oversize', function () {
  assert.ok(!U.validateBackup('{nope').ok); assert.ok(!U.validateBackup('[]').ok); assert.ok(!U.validateBackup('{"x":1}').ok);
  assert.ok(!U.validateBackup(new Array(11 * 1024 * 1024).join('x')).ok);
});
t('strips __proto__ / constructor keys (no pollution)', function () {
  var txt = '{"app":"box-estimator","format":2,"db":{"brands":[{"id":"b1","n":"X","__proto__":{"polluted":1}}],"quotes":[{"id":1,"constructor":{"prototype":{"p":1}},"__proto__":{"admin":true}}]}}';
  var r = U.validateBackup(txt);
  assert.ok(r.ok, r.errors.join('|'));
  assert.strictEqual({}.polluted, undefined); assert.strictEqual({}.admin, undefined);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(r.data.db.quotes[0], 'constructor'), false);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(r.data.db.quotes[0], '__proto__'), false);
});
t('type errors name the record and field; nothing is returned', function () {
  var b = goodBackup(); b.db.brands[0].n = { x: 1 }; b.db.boms[0].items[0].qty = 'abc'; b.db.prices = { 'b1_p1': 'free' };
  var r = U.validateBackup(b);
  assert.ok(!r.ok); assert.ok(!r.data);
  assert.ok(r.errors.some(function (e) { return /brands\[1\]\.n/.test(e); })); assert.ok(r.errors.some(function (e) { return /boms\[1\]\.items/.test(e); })); assert.ok(r.errors.some(function (e) { return /^prices/.test(e); }));
});
t('unsafe ids (quote injection) are rejected', function () {
  var b = goodBackup(); b.db.customers[0].id = "');alert(1);('"; var r = U.validateBackup(b);
  assert.ok(!r.ok); assert.ok(r.errors.some(function (e) { return /customers\[1\]\.id/.test(e); }));
});
t('duplicate master ids are errors, duplicate transactional ids are re-id\'d', function () {
  var b = goodBackup(); b.db.brands.push({ id: 'b1', n: 'Dup', cat: 'Other', on: 1 }); assert.ok(!U.validateBackup(b).ok);
  var c = goodBackup(); c.db.quotes.push({ id: 5, qno: 'Q002' }); var r = U.validateBackup(c);
  assert.ok(r.ok); assert.strictEqual(r.data.db.quotes.length, 2); assert.notStrictEqual(String(r.data.db.quotes[1].id), '5');
});
t('orphan prices dropped with a warning; unknown BOM refs warned', function () {
  var b = goodBackup(); b.db.prices['ghost_p1'] = 5; b.db.boms[0].items.push({ pid: 'pX', bid: 'b1', qty: 1 });
  var r = U.validateBackup(b); assert.ok(r.ok); assert.strictEqual(r.data.db.prices['ghost_p1'], undefined); assert.ok(r.warnings.some(function (w) { return /dropped/.test(w); })); assert.ok(r.warnings.some(function (w) { return /product "pX"/.test(w); }));
});
t('unknown fields on strict entities are ignored with a warning', function () {
  var b = goodBackup(); b.db.brands[0].evil = '<script>'; var r = U.validateBackup(b);
  assert.ok(r.ok); assert.strictEqual(r.data.db.brands[0].evil, undefined); assert.ok(r.warnings.some(function (w) { return /unknown field/.test(w); }));
});
t('document and logo data URLs must be allowed types', function () {
  var b = goodBackup(); b.db.customers[0].documents[0].data = 'data:text/html;base64,PHNjcmlwdD4='; b.logo = 'javascript:alert(1)';
  var r = U.validateBackup(b); assert.ok(r.ok); assert.strictEqual(r.data.db.customers[0].documents[0].data, undefined); assert.strictEqual(r.data.logo, ''); assert.strictEqual(r.counts.docs, 0);
});
t('legacy top-level backup (version v6, no app marker) is accepted only with allowLegacy', function () {
  assert.ok(!U.validateBackup({ version: 'v6', customers: [{ id: 1, name: 'A' }], quotes: [], prices: {}, co: { name: 'X' } }).ok);
  var r = U.validateBackup({ version: 'v6', customers: [{ id: 1, name: 'A' }], quotes: [], prices: {}, co: { name: 'X' } }, { allowLegacy: true });
  assert.ok(r.ok, r.errors.join('|')); assert.strictEqual(r.data.company.name, 'X');
});
t('validateMasters hook output is reported as warnings', function () {
  var r = U.validateBackup(goodBackup(), { validateMasters: function () { return { errors: ['BOM t1 uses missing brand'], warnings: ['x'] }; } });
  assert.ok(r.ok); assert.ok(r.warnings.some(function (w) { return /Check: BOM t1/.test(w); }));
});
t('BOM template metadata (in/out/custom) and item names survive a round trip', function () {
  var b = goodBackup(); b.db.boms[0].in = 2; b.db.boms[0].out = 1; b.db.boms[0].custom = true; b.db.boms[0].items[0].n = 'MCB';
  var r = U.validateBackup(b); assert.ok(r.ok); var t0 = r.data.db.boms[0];
  assert.strictEqual(t0.in, 2); assert.strictEqual(t0.out, 1); assert.strictEqual(t0.custom, true); assert.strictEqual(t0.items[0].n, 'MCB');
});
t('maxNumericId', function () { assert.strictEqual(U.maxNumericId([[{ id: 3 }, { id: '17' }], [{ id: 'abc' }]]), 17); });

console.log('backup: ids, links, counters, documents (security + Sales trail; the end-to-end import/rollback tests are in tests/masters-security.test.js)');
t('record id rule is 1-64 of [A-Za-z0-9_-] and never a prototype key', function () {
  ['b1', 'a_b-c', 'x'.repeat(64), 7].forEach(function (v) { assert.ok(U.isSafeId(v), String(v)); });
  ['', 'x'.repeat(65), 'a.b', 'a:b', 'a b', "a'b", '__proto__', 'constructor', 'prototype', -1, 1.5, null].forEach(function (v) { assert.ok(!U.isSafeId(v), String(v)); });
  var b = goodBackup(); b.db.brands[0].id = 'a.b'; var r = U.validateBackup(b);
  assert.ok(!r.ok); assert.ok(r.errors.some(function (e) { return /brands\[1\]\.id: invalid id/.test(e) && /64/.test(e); }), r.errors.join('|'));
});
t('duplicate ids in a backup: records get new ids and qid / customerId / assignedTo follow (qno / customer name pick the record)', function () {
  var b = goodBackup();
  b.db.customers = [{ id: 1, name: 'Ravi' }, { id: 1, name: 'Mohan' }];
  b.db.quotes = [{ id: 5, qno: 'Q001', customer: 'Ravi', customerId: 1 }, { id: 5, qno: 'Q002', customer: 'Mohan', customerId: 1 }];
  b.db.purchases = [{ id: 9, qid: 5, qno: 'Q001', items: [] }, { id: 10, qid: 5, qno: 'Q002', items: [] }];
  b.db.pricelists = [{ id: 'pl1', name: 'P', prices: {}, assignedTo: 1 }];
  var r = U.validateBackup(b); assert.ok(r.ok, r.errors.join('|'));
  var d = r.data.db, q = d.quotes;
  assert.notStrictEqual(String(q[0].id), String(q[1].id)); assert.notStrictEqual(String(d.customers[0].id), String(d.customers[1].id));
  assert.strictEqual(String(d.purchases[1].qid), String(q[1].id)); assert.strictEqual(String(d.purchases[0].qid), String(q[0].id));
  assert.strictEqual(String(q[1].customerId), String(d.customers[1].id)); assert.strictEqual(String(q[0].customerId), String(d.customers[0].id));
  assert.strictEqual(String(d.pricelists[0].assignedTo), String(d.customers[0].id));
});
t('links that are not valid ids are removed; ids named like prototype keys are rejected', function () {
  var b = goodBackup(); b.db.purchases = [{ id: 9, qid: "');alert(1);('", items: [] }]; var r = U.validateBackup(b);
  assert.ok(r.ok); assert.strictEqual(r.data.db.purchases[0].qid, undefined);
  b = goodBackup(); b.db.quotes.push({ id: 'constructor', qno: 'Q9' }); assert.ok(!U.validateBackup(b).ok);
});
t('counters keep the Sales shape and are cleaned', function () {
  var b = goodBackup(); b.db.counters = { quote: '12', invoice: { '2026-27': 3, bad: 'x', '2025-26': 1.5 }, '<x>': 1 };   // the old invoice counter is dropped
  var r = U.validateBackup(b); assert.ok(r.ok);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.data.db.counters)), { quote: 12 });
  b = goodBackup(); delete b.db.counters; assert.strictEqual(U.validateBackup(b).data.db.counters, undefined);
});
t('documents: pdf/png/jpeg/webp by content only; svg, html, gif, liars dropped; mime comes from the content', function () {
  var b = goodBackup(), docs = [
    ['ok', 'data:application/pdf;base64,JVBERi0xLjQK'], ['png', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg=='],
    ['svg', 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='], ['html', 'data:text/html;base64,PGI+eDwvYj4='],
    ['gif', 'data:image/gif;base64,R0lGODlhAQABAAAAACw='], ['liar', 'data:application/pdf;base64,PGI+eDwvYj4=']
  ];
  b.db.customers[0].documents = docs.map(function (d, i) { return { id: 'd' + i, name: d[0], type: 'x', data: d[1], mime: 'text/html' }; });
  var r = U.validateBackup(b); assert.ok(r.ok);
  var kept = r.data.db.customers[0].documents.filter(function (d) { return d.data; }).map(function (d) { return d.name + ':' + d.mime; });
  assert.deepStrictEqual(kept, ['ok:application/pdf', 'png:image/png']);
  assert.strictEqual(r.counts.docs, 2);
});
t('CSV: formulas neutralised through the single Safe path; a hostile id column gives a clear error', function () {
  assert.strictEqual(U.toCSV([['=cmd|calc', '+SUM(1)', '-1+1', '@x', 'ok', -5]]), "'=cmd|calc,'+SUM(1),'-1+1,'@x,ok,-5");
  var out = U.importBrandsCSV('id,name\r\n"a b","<img src=x onerror=1>"\r\n', { brands: [], products: [], boms: [], prices: {} });
  assert.ok(!out.next); assert.ok(/Invalid id/.test(out.report.errors[0].msg) && /64/.test(out.report.errors[0].msg));
});

console.log('persistence logic (tab conflict, quarantine, safety copy, profile replace)');
t('blobStamp reads _rev from the tail, falls back to _savedAt, then to a full parse; junk = null', function () {
  var snap = { brands: [{ n: '"_rev":"fake"}' }], _v: 2, _savedAt: '2026-10-14T10:00:00.000Z', _rev: '2026-10-14T10:00:00.000Z~abc' };
  assert.strictEqual(U.blobStamp(JSON.stringify(snap)), '2026-10-14T10:00:00.000Z~abc');
  delete snap._rev;
  assert.strictEqual(U.blobStamp(JSON.stringify(snap)), '2026-10-14T10:00:00.000Z');
  assert.strictEqual(U.blobStamp('{"_savedAt":"S","big":{"a":[1,2,3]},"x":' + JSON.stringify('y'.repeat(900)) + '}'), 'S');       // stamp far from the end: full parse
  assert.strictEqual(U.blobStamp('{"a":1}'), null); assert.strictEqual(U.blobStamp('{{broken'), null); assert.strictEqual(U.blobStamp(null), null); assert.strictEqual(U.blobStamp(''), null);
});
t('newRev is unique per call and starts with the time', function () {
  var seen = {}, i; for (i = 0; i < 200; i++) { var r = U.newRev('T'); assert.ok(r.indexOf('T~') === 0); seen[r] = 1; }
  assert.ok(Object.keys(seen).length > 190);
  assert.strictEqual(U.newRev('T', 0.5), 'T~i');
});
t('tabConflict: same stamp (or both none) is fine, any difference is a conflict', function () {
  assert.strictEqual(U.tabConflict('a', 'a'), false); assert.strictEqual(U.tabConflict(null, undefined), false);
  assert.strictEqual(U.tabConflict('a', 'b'), true);
  assert.strictEqual(U.tabConflict(null, 'a'), true);      // another tab created the data
  assert.strictEqual(U.tabConflict('a', null), true);      // another tab removed it
});
t('quarantinePlan reuses an identical copy, otherwise makes one new key; a different copy does not count', function () {
  var raw = '{broken';
  assert.deepStrictEqual(U.quarantinePlan('ms_c1_db', raw, ['ms_c1_db', 'ms_c1_db_corrupt_10'], function () { return raw; }, 99), { reuse: 'ms_c1_db_corrupt_10', copyKey: 'ms_c1_db_corrupt_10' });
  assert.deepStrictEqual(U.quarantinePlan('ms_c1_db', raw, ['ms_c1_db_corrupt_10'], function () { return 'other'; }, 99), { reuse: null, copyKey: 'ms_c1_db_corrupt_99' });
  assert.deepStrictEqual(U.quarantinePlan('ms_c1_db', raw, ['ms_c2_db_corrupt_10', 'ms_c1_db_corrupt_x'], function () { return raw; }, 5), { reuse: null, copyKey: 'ms_c1_db_corrupt_5' });
});
t('quarantinePlan: two different damaged blobs in the same millisecond get different keys', function () {
  assert.deepStrictEqual(U.quarantinePlan('k', 'second', ['k_corrupt_7'], function () { return 'first'; }, 7), { reuse: null, copyKey: 'k_corrupt_8' });
  assert.deepStrictEqual(U.quarantinePlan('k', 'third', ['k_corrupt_7', 'k_corrupt_8'], function () { return 'x'; }, 7), { reuse: null, copyKey: 'k_corrupt_9' });
});
t('safetyCopyFits: kept only under ~45% of the 5 MB quota', function () {
  var q = 5 * 1024 * 1024;
  assert.strictEqual(U.safetyCopyFits(0, 100000), true);
  assert.strictEqual(U.safetyCopyFits(1.0 * 1024 * 1024, 400 * 1024), true);       // 1.0 MB used + 0.8 MB copy = 1.8 MB
  assert.strictEqual(U.safetyCopyFits(1.8 * 1024 * 1024, 400 * 1024), false);      // 2.6 MB > 2.25 MB
  assert.strictEqual(U.safetyCopyFits(0.45 * q, 1), false);
});
t('replaceProfile: the backup REPLACES the profile (nothing of the old one survives), appearance keys stay', function () {
  var current = { name: 'Old', gstin: 'OLDGST', bank: 'OLDBANK', logoPos: 'left', uiShape: 'round', density: 'tight', gstRate: 5 };
  var defaults = { name: 'Company', gstRate: 18, marginDefault: 20, logoPos: 'left' };
  var incoming = { name: 'New', gstRate: 0, uiShape: 'sharp' };
  var out = U.replaceProfile(current, defaults, incoming, ['uiShape', 'density']);
  assert.strictEqual(out.name, 'New'); assert.strictEqual(out.gstRate, 0);          // 0 is a value
  assert.strictEqual(out.marginDefault, 20);                                       // missing in the backup -> default
  assert.strictEqual(out.gstin, undefined); assert.strictEqual(out.bank, undefined);
  assert.strictEqual(out.uiShape, 'round'); assert.strictEqual(out.density, 'tight');
});
t('companyMismatch: id or name differs -> differs', function () {
  assert.strictEqual(U.companyMismatch({ companyId: 'c1', companyName: 'A' }, 'c1', 'a').differs, false);
  assert.strictEqual(U.companyMismatch({ companyId: 'c2', companyName: 'A' }, 'c1', 'A').idDiff, true);
  assert.strictEqual(U.companyMismatch({ companyId: 'c1', companyName: 'B' }, 'c1', 'A').nameDiff, true);
  assert.strictEqual(U.companyMismatch({}, 'c1', 'A').differs, false);              // an old backup that does not say: no extra question
  assert.strictEqual(U.companyMismatch(null, 'c1', 'A').differs, false);
});
t('validateBackup carries companyId / companyName as meta and drops the dead showGST / roundTotals settings', function () {
  var b = goodBackup(); b.companyId = 'c9'; b.companyName = 'Other Co'; b.company = { name: 'Other Co', showGST: true, roundTotals: true, confirmDelete: false };
  var r = U.validateBackup(b); assert.ok(r.ok);
  assert.deepStrictEqual(r.data.meta, { companyId: 'c9', companyName: 'Other Co' });
  assert.strictEqual(r.data.company.showGST, undefined); assert.strictEqual(r.data.company.roundTotals, undefined); assert.strictEqual(r.data.company.confirmDelete, false);
});
t('isShape: [] and null are not an object, {} is not an array', function () {
  assert.strictEqual(U.isShape([], 'object'), false); assert.strictEqual(U.isShape(null, 'object'), false); assert.strictEqual(U.isShape({}, 'object'), true);
  assert.strictEqual(U.isShape({}, 'array'), false); assert.strictEqual(U.isShape([], 'array'), true); assert.strictEqual(U.isShape(5), true);
});

console.log('customer <-> quote link');
t('resolveQuoteCustomer keeps the link while the name is the customer\'s current name or the name the link was made with', function () {
  var cs = [{ id: 1, name: 'Ravi Patel' }, { id: 2, name: 'Sam' }];
  assert.strictEqual(U.resolveQuoteCustomer(cs, 'Ravi Patel', 1, 'Ravi Patel'), 1);
  assert.strictEqual(U.resolveQuoteCustomer(cs, ' ravi patel ', 1, ''), 1);                    // case / blanks do not matter
  cs[0].name = 'Ravi P. Patel';                                                                  // customer renamed in the list
  assert.strictEqual(U.resolveQuoteCustomer(cs, 'Ravi Patel', 1, 'Ravi Patel'), 1);            // the quote still says the old name: link stays
  assert.strictEqual(U.resolveQuoteCustomer(cs, 'Ravi P. Patel', 1, 'Ravi Patel'), 1);
});
t('resolveQuoteCustomer clears the link when the typed name no longer matches; a unique name links; duplicates never guess', function () {
  var cs = [{ id: 1, name: 'Ravi' }, { id: 2, name: 'Sam' }, { id: 3, name: 'Dup' }, { id: 4, name: 'dup' }];
  assert.strictEqual(U.resolveQuoteCustomer(cs, 'Somebody Else', 1, 'Ravi'), null);
  assert.strictEqual(U.resolveQuoteCustomer(cs, 'Sam', 1, 'Ravi'), 2);                          // typed another customer's exact name
  assert.strictEqual(U.resolveQuoteCustomer(cs, 'Dup', undefined, ''), null);                  // two customers: unlinked
  assert.strictEqual(U.resolveQuoteCustomer(cs, 'Dup', 3, 'Dup'), 3);                          // but an explicit pick (+ Quote) stays
  assert.strictEqual(U.resolveQuoteCustomer(cs, '', 1, 'Ravi'), null);                         // empty name: no customer
  assert.strictEqual(U.resolveQuoteCustomer(cs, 'Ravi', 99, 'Ravi'), 1);                       // linked id vanished: unique name link
  assert.strictEqual(U.resolveQuoteCustomer([], 'x', 1, 'x'), null);
});
t('customerQuotes: duplicate customer names do not both claim a legacy quote; linked quotes always go to their customer', function () {
  var db = { customers: [{ id: 1, name: 'Dup' }, { id: 2, name: 'dup' }, { id: 3, name: 'Solo' }], quotes: [{ id: 'a', customer: 'DUP' }, { id: 'b', customer: 'Dup', customerId: 2 }, { id: 'c', customer: 'solo' }] };
  assert.deepStrictEqual(U.customerQuotes(db, db.customers[0]).map(function (q) { return q.id; }), []);
  assert.deepStrictEqual(U.customerQuotes(db, db.customers[1]).map(function (q) { return q.id; }), ['b']);
  assert.deepStrictEqual(U.customerQuotes(db, db.customers[2]).map(function (q) { return q.id; }), ['c']);
});
t('linkQuotesToCustomers: customer / quote names like "constructor", "toString", "__proto__" are just names', function () {
  var cs = [{ id: 1, name: 'constructor' }, { id: 2, name: 'toString' }, { id: 3, name: '__proto__' }, { id: 4, name: 'hasOwnProperty' }, { id: 5, name: 'Dup' }, { id: 6, name: 'dup' }];
  var qs = [{ customer: 'constructor' }, { customer: 'TOSTRING' }, { customer: '__proto__' }, { customer: 'valueOf' }, { customer: 'hasOwnProperty' }, { customer: 'Dup' }];
  assert.strictEqual(U.linkQuotesToCustomers(cs, qs), 4);
  assert.deepStrictEqual(qs.map(function (q) { return q.customerId; }), [1, 2, 3, undefined, 4, undefined]);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(qs[3], 'customerId'), false);        // "valueOf" is not a customer
  assert.strictEqual(U.linkQuotesToCustomers([], [{ customer: 'constructor' }]), 0);
});

console.log('usage: unsaved estimates and saved pricelists');
t('brand / product usage counts the open estimate and the autosave draft (blocking) and lists saved pricelists (not blocking)', function () {
  var d = { brands: [{ id: 'b1' }, { id: 'b2' }], products: [{ id: 'p1' }, { id: 'p2' }], boms: [], quotes: [], purchases: [], prices: { b1_p1: 1, b2_p2: 2 },
    pricelists: [{ id: 'pl1', name: 'Old list', prices: { b1_p1: 5 } }],
    drafts: [{ qno: 'Q-9', boms: [{ items: [{ pid: 'p2', bid: 'b2', qty: 1 }] }] }] };
  var ub = U.brandUsage(d, 'b2'), up = U.productUsage(d, 'p2');
  assert.deepStrictEqual([ub.quotes.length, ub.blocking], [1, 1]); assert.ok(/unsaved/.test(ub.quotes[0]));
  assert.deepStrictEqual([up.quotes.length, up.blocking], [1, 1]);
  var u1 = U.brandUsage(d, 'b1');
  assert.deepStrictEqual(u1.pricelists, ['Old list']); assert.strictEqual(u1.blocking, 0);
  assert.deepStrictEqual(U.productUsage(d, 'p1').pricelists, ['Old list']);
  assert.strictEqual(U.brandUsage({ brands: [{ id: 'b1' }], products: [], prices: {} }, 'b1').blocking, 0);          // no drafts / pricelists keys at all
});
t('hasNameCI: case-insensitive duplicate of a category / unit / group name', function () {
  assert.strictEqual(U.hasNameCI(['AC Protection', 'Cable'], 'ac protection'), true);
  assert.strictEqual(U.hasNameCI(['AC Protection', 'Cable'], 'ac protection', 0), false);   // renaming the entry itself
  assert.strictEqual(U.hasNameCI(['Cable'], ' '), false);
});

console.log('parsePrice: decimal comma and thousands');
t('parsePrice handles 12,5 / 1,250 / 1,25,000 / 1.250,50 / 1,250.50 / rupee sign and junk', function () {
  var cases = { '12,5': 12.5, '12,50': 12.5, '1,250': 1250, '1,25,000': 125000, '1.250,50': 1250.5, '1,250.50': 1250.5, '₹ 1,250.50': 1250.5, '0,5': 0.5, '12.5': 12.5, '1250': 1250, 'Rs. 99/-': 99 };
  Object.keys(cases).forEach(function (k) { assert.strictEqual(U.parsePrice(k), cases[k], k); });
  assert.strictEqual(U.parsePrice(''), null); assert.ok(isNaN(U.parsePrice('abc'))); assert.ok(isNaN(U.parsePrice('1,2,3,x'))); assert.ok(isNaN(U.parsePrice('1.2.3,4')));
  assert.strictEqual(U.parsePrice(7), 7); assert.ok(isNaN(U.parsePrice(NaN)));
});

console.log('masters CSV: separator ; round trip, duplicate names under another id, names such as constructor');
function stateWith(over) { return Object.assign({ brands: [{ id: 'b1', n: 'Havells', cat: 'Primary', on: 1, note: '' }, { id: 'b2', n: 'Polycab', cat: 'Primary', on: 1, note: '' }], products: [{ id: 'p1', n: 'MCB 16A', cat: 'AC', spec: '', size: '', unit: 'Nos', on: 1 }, { id: 'p2', n: 'DC Cable', cat: 'Wire', spec: '', size: '', unit: 'Mtr', on: 1 }], boms: [{ id: 't1', n: 'ACDB 1', cat: 'ACDB', specs: '', tags: ['a', 'b'], items: [{ pid: 'p1', bid: 'b1', qty: 2 }] }], prices: { b1_p1: 100, b2_p1: 110.5 }, product_cats: ['AC', 'Wire'], bomGroups: ['ACDB'], units: ['Nos', 'Mtr'] }, over || {}); }
t('price matrix exported with ";" imports back unchanged (the comment row does not decide the delimiter)', function () {
  var st = stateWith(), csv = U.toCSV(U.pricesToRows(st), ';');
  var out = U.importPricesCSV(csv, st);
  assert.deepStrictEqual(out.report.errors, []); assert.ok(out.next);
  assert.deepStrictEqual(out.next.prices, st.prices);
  assert.strictEqual(out.report.set, 2);
  // a quoted comment row (the exporter quotes text that holds the separator) is skipped for delimiter detection as well
  var csv2 = '"# note; with; semicolons"\nproduct_id;product;Havells [b1]\np1;MCB 16A;250,5\n';
  var o2 = U.importPricesCSV(csv2, st); assert.deepStrictEqual(o2.report.errors, []); assert.strictEqual(o2.next.prices.b1_p1, 250.5);
});
t('price import names the product: a change over 25% and a removed price are listed, a bad price says product and brand', function () {
  var st = stateWith({ prices: { b1_p1: 250, b2_p1: 300 } });
  var o = U.importPricesCSV('product_id,Havells [b1],Polycab [b2]\np1,400,-\n', st);
  assert.deepStrictEqual(o.report.errors, []);
  assert.strictEqual(o.report.big.length, 1); assert.strictEqual(o.report.big[0].product, 'MCB 16A'); assert.strictEqual(o.report.big[0].brand, 'Havells');
  assert.strictEqual(o.report.removed.length, 1); assert.strictEqual(o.report.removed[0].brand, 'Polycab'); assert.strictEqual(o.report.cleared, 1);
  var s2 = U.importPricesCSV('product_id,Havells [b1]\np1,260\n', st); assert.strictEqual(s2.report.big.length, 0);
  var bad = U.importPricesCSV('product_id,Havells [b1]\np1,abc\n', st); assert.ok(/MCB 16A - Havells/.test(bad.report.errors[0].msg), bad.report.errors[0].msg);
});
t('brands and BOM templates exported with ";" round trip through their importers', function () {
  var st = stateWith();
  var brandsCsv = U.toCSV([U.csvTemplate('brands')[0], ['id', 'name', 'category', 'note', 'active']].concat(st.brands.map(function (b) { return [b.id, b.n, b.cat, 'a; b', 1]; })), ';');
  var b = U.importBrandsCSV(brandsCsv, st); assert.deepStrictEqual(b.report.errors, []); assert.strictEqual(b.report.updated, 2); assert.strictEqual(b.next.brands[0].note, 'a; b');
  var bomCsv = U.toCSV([U.csvTemplate('boms')[0]].concat(U.bomsToRows(st)), ';');
  var m = U.importBomsCSV(bomCsv, st); assert.deepStrictEqual(m.report.errors, []); assert.deepStrictEqual(m.next.boms[0].tags, ['a', 'b']); assert.strictEqual(m.report.updated, 1);
});
t('a name that already exists under a DIFFERENT id is an error (brands, products, BOM templates), never a silent duplicate', function () {
  var st = stateWith();
  var b = U.importBrandsCSV('id,name\nnewid,havells\n', st);
  assert.ok(!b.next); assert.ok(/already used by another brand/.test(b.report.errors[0].msg) && /b1/.test(b.report.errors[0].msg));
  var p = U.importProductsCSV('id,name,category\nnewp,mcb 16a,AC\n', st);
  assert.ok(!p.next); assert.ok(/already used by another product/.test(p.report.errors[0].msg));
  var m = U.importBomsCSV('template_id,template_name,product_id,brand_id,qty\nnewt,acdb 1,p1,b1,1\n', st);
  assert.ok(!m.next); assert.ok(/already used by another template/.test(m.report.errors[0].msg));
  // the same id with a new name is a rename (fine); a new id with a new name is an add
  assert.ok(U.importBrandsCSV('id,name\nb1,Havells India\n', st).next);
  assert.strictEqual(U.importBrandsCSV('id,name\nnewid,Brand New\n', st).report.added, 1);
  // renaming b2 to b1's name is still caught
  assert.ok(!U.importBrandsCSV('id,name\nb2,Havells\n', st).next);
});
t('names like constructor / toString / hasOwnProperty import as plain names', function () {
  var st = stateWith();
  var b = U.importBrandsCSV('name\nconstructor\ntoString\nhasOwnProperty\n', st);
  assert.deepStrictEqual(b.report.errors, []); assert.strictEqual(b.report.added, 3);
  assert.deepStrictEqual(b.next.brands.slice(2).map(function (x) { return x.n; }), ['constructor', 'toString', 'hasOwnProperty']);
  var p = U.importProductsCSV('name,category\nconstructor,toString\nvalueOf,AC\n', st);
  assert.deepStrictEqual(p.report.errors, []); assert.strictEqual(p.report.added, 2); assert.ok(p.next.product_cats.indexOf('toString') >= 0);
  var dup = U.importProductsCSV('name,category\nconstructor,AC\nCONSTRUCTOR,AC\n', st);
  assert.ok(!dup.next); assert.ok(/Duplicate name in file/.test(dup.report.errors[0].msg));
  var m2 = U.importBomsCSV('template_name,product_id,brand_id,qty\nconstructor,p1,b1,1\ntoString,p1,b1,1\n', st);
  assert.deepStrictEqual(m2.report.errors, []); assert.strictEqual(m2.report.added, 2);
  assert.strictEqual(Object.getPrototypeOf(m2.next.boms), Array.prototype);
});
t('prices CSV: decimal comma cells; a product_id like "constructor" is an unknown product, not a crash', function () {
  var st = stateWith();
  var o = U.importPricesCSV('product_id;product;Havells [b1];Polycab [b2]\np1;MCB;12,5;\np2;Cable;"1.250,50";99\n', st);
  assert.deepStrictEqual(o.report.errors, []);
  assert.strictEqual(o.next.prices.b1_p1, 12.5); assert.strictEqual(o.next.prices.b1_p2, 1250.5); assert.strictEqual(o.next.prices.b2_p2, 99); assert.strictEqual(o.next.prices.b2_p1, 110.5);
  var bad = U.importPricesCSV('product_id,Havells [b1]\nconstructor,5\n', st); assert.ok(!bad.next);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
