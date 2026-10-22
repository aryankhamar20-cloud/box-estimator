'use strict';
/*
 * (c) Masters, prices, templates, pricelists, settings, logo, drafts and notes: create / read / update / delete with the
 * optimistic locks (409 on a stale updated_at), the in-use rules (409 on delete), validation (400) and the role gates (403).
 */
var files = require('../lib/files');
var COSTS = require('./00-seed').COSTS;

function stampOf(j) { return j && j.updated_at; }

module.exports = {
  name: '03-masters', title: 'masters, prices, templates, pricelists, settings, logo, drafts, notes: CRUD, locks, in-use rules',
  run: async function (ctx, s) {
    var run = ctx.run, D = ctx.data, A = D.A;
    var m = await ctx.session('manager1'), admin = await ctx.session('admin1'), usr = await ctx.session('user1');

    // ── the three plain lists ──
    s.stepName('units / categories / BOM groups');
    for (var kind of [['units', 20], ['product-categories', 80], ['bom-groups', 80]]) {
      var path = kind[0];
      var name = (run + ' ' + path).slice(0, kind[1]);
      var c1 = await m.post(path, { name: name, sort_order: 5 });
      s.status(c1, 201, path + ' create');
      s.eq(Object.keys(c1.json || {}).sort(), ['id', 'name', 'sort_order', 'updated_at'], path + ' answer shape');
      s.eq(c1.json && c1.json.sort_order, 5, path + ' sort_order stored');
      s.status(await m.post(path, { name: name.toUpperCase() }), 409, path + ' duplicate name (any letter case)');
      s.status(await m.post(path, { name: 'a<b' }), 400, path + ' name with <');
      s.status(await m.post(path, { name: name + ' x', extra: 1 }), 400, path + ' unknown key');
      s.status(await usr.post(path, { name: name + ' u' }), 403, path + ' create by a user');
      var id = c1.json.id, st1 = c1.json.updated_at;
      s.status(await m.patch(path + '/' + id, { name: name + ' b' }), 400, path + ' update without expected_updated_at');
      var u1 = await m.patch(path + '/' + id, { expected_updated_at: st1, name: name.slice(0, kind[1] - 2) + ' b' });
      s.status(u1, 200, path + ' update');
      s.ok(u1.json && u1.json.updated_at !== st1, path + ' update gives a new updated_at');
      var stale = await m.patch(path + '/' + id, { expected_updated_at: st1, name: name.slice(0, kind[1] - 2) + ' c' });
      s.status(stale, 409, path + ' update with the old stamp (two editors)');
      s.eq(stale.code(), 'stale', path + ' stale code');
      s.status(await usr.patch(path + '/' + id, { expected_updated_at: u1.json.updated_at, name: 'x' }), 403, path + ' update by a user');
      s.status(await usr.delete(path + '/' + id), 403, path + ' delete by a user');
      var l1 = await m.get(path); s.ok(Array.isArray(l1.json) && l1.json.some(function (x) { return x.id === id; }), path + ' list contains it');
      s.status(await m.delete(path + '/' + id), 204, path + ' delete');
      s.status(await m.delete(path + '/' + id), 404, path + ' delete again');
      var l2 = await m.get(path); s.ok(!l2.json.some(function (x) { return x.id === id; }), path + ' list no longer contains it');
    }

    // ── brands and products: lock, deactivate, in-use delete ──
    s.stepName('brands / products');
    var b = await m.post('brands', { name: run + ' BrandX', code: 'bx', category: 'x', note: 'n', sort_order: 3 });
    s.status(b, 201, 'brand create');
    s.eq(b.json && b.json.is_active, true, 'a new brand is active');
    s.status(await m.post('brands', { name: run + ' brandx' }), 409, 'brand duplicate name');
    var bu = await m.patch('brands/' + b.json.id, { expected_updated_at: b.json.updated_at, is_active: false, note: 'off' });
    s.status(bu, 200, 'brand deactivate'); s.eq(bu.json && bu.json.is_active, false, 'is_active false');
    s.status(await m.patch('brands/' + b.json.id, { expected_updated_at: b.json.updated_at, note: 'again' }), 409, 'brand stale update');
    var p = await m.post('products', { name: run + ' ProductX', size: '1', spec: 's', unit_id: A.unit.id, category_id: A.cat.id });
    s.status(p, 201, 'product create');
    s.status(await m.post('products', { name: run + ' ProductX', size: '1' }), 409, 'product duplicate (same name and size)');
    s.status((await m.post('products', { name: run + ' ProductX', size: '2' })), 201, 'the same name with another size is a different product');
    if (ctx.sql) {
      s.status(await m.post('products', { name: run + ' ProductY', unit_id: 999999999 }), [400, 404, 409], 'product with a unit that does not exist');
      var inUseB = await m.delete('brands/' + A.brand1.id); s.status(inUseB, 409, 'delete a brand that quotes use');
      s.match(inUseB.error(), /deactivate/i, 'the sentence says deactivate it instead');
      s.status(await m.delete('products/' + A.prod1.id), 409, 'delete a product that quotes use');
    } else s.skip('in-use deletes and foreign keys of masters (the fake does not track quote lines; a delete there would destroy the seed)');
    s.status(await m.patch('products/' + A.prod2.id, { expected_updated_at: (await m.get('products')).json.filter(function (x) { return x.id === A.prod2.id; })[0].updated_at, is_active: false }), 200, 'a used product can be deactivated');
    var pr2 = (await m.get('products')).json.filter(function (x) { return x.id === A.prod2.id; })[0];
    s.status(await m.patch('products/' + A.prod2.id, { expected_updated_at: pr2.updated_at, is_active: true }), 200, 'and activated again');

    // ── price matrix ──
    s.stepName('price matrix');
    var p3 = await m.post('products', { name: run + ' ProductP3' });
    var b3 = await m.post('brands', { name: run + ' BrandP3' });
    var cell = { brand_id: b3.json.id, product_id: p3.json.id };
    var set = await m.put('prices', { cells: [Object.assign({ unit_cost: 50.5 }, cell)] });
    s.status(set, 200, 'set one price'); s.eq(set.json, { saved: 1, cleared: 0 }, '1 saved, 0 cleared');
    ctx.costNumbers.add(50.5);
    var gp = (await m.get('prices')).json.filter(function (x) { return x.brand_id === cell.brand_id && x.product_id === cell.product_id; });
    s.eq(gp.length, 1, 'the price is in the matrix'); s.eq(Number(gp[0] && gp[0].unit_cost), 50.5, 'stored exactly');
    s.status(await m.put('prices', { cells: [Object.assign({ unit_cost: 51 }, cell), Object.assign({ unit_cost: 52 }, cell)] }), 400, 'the same cell twice');
    s.status(await m.put('prices', { cells: [Object.assign({ unit_cost: -1 }, cell)] }), 400, 'negative cost');
    s.status(await m.put('prices', { cells: [Object.assign({ unit_cost: 1.005 }, cell)] }), 400, 'cost with 3 decimals');
    s.status(await m.put('prices', { cells: [Object.assign({ unit_cost: 'abc' }, cell)] }), 400, 'cost that is not a number');
    s.status(await m.put('prices', { cells: [{ brand_id: 999999999, product_id: cell.product_id, unit_cost: 1 }] }), [400, 404, 409], 'a brand that does not exist');
    s.status(await usr.put('prices', { cells: [Object.assign({ unit_cost: 1 }, cell)] }), 403, 'prices by a user');
    var after = (await m.get('prices')).json.filter(function (x) { return x.brand_id === cell.brand_id && x.product_id === cell.product_id; });
    s.eq(Number(after[0] && after[0].unit_cost), 50.5, 'the refused calls changed nothing (all-or-nothing)');
    var clr = await m.put('prices', { cells: [Object.assign({ unit_cost: null }, cell)] });
    s.eq(clr.json, { saved: 0, cleared: 1 }, '0 saved, 1 cleared');
    s.eq((await m.put('prices', { cells: [Object.assign({ unit_cost: null }, cell)] })).json, { saved: 0, cleared: 0 }, 'clearing an empty cell clears nothing');
    await m.put('prices', { cells: [Object.assign({ unit_cost: 77.7 }, cell)] }); ctx.costNumbers.add(77.7);
    s.status(await m.delete('products/' + p3.json.id), 204, 'delete an unused product');
    s.ok(!(await m.get('prices')).json.some(function (x) { return x.product_id === cell.product_id; }), 'the prices of a deleted product go with it');
    s.status(await m.delete('brands/' + b3.json.id), 204, 'delete an unused brand');

    // ── BOM templates ──
    s.stepName('BOM templates');
    var tItems = [{ product_id: A.prod1.id, brand_id: A.brand1.id, qty: 1, note: 'first', rate_override: 99.5, fixed_rate: true, markup_pct: 10 }, { product_id: A.prod2.id, brand_id: A.brand1.id, qty: 2.5 }];
    ctx.costNumbers.add(99.5);
    var t = await m.post('bom-templates', { name: run + ' Template X', group_id: A.group.id, specs: 'x', tags: ['a', 'b'], items: tItems });
    s.status(t, 201, 'template create'); s.ok(t.json && t.json.id && t.json.updated_at, 'answer has id and updated_at');
    s.status(await m.post('bom-templates', { name: run + ' Template X', items: [] }), 409, 'template duplicate name');
    s.status(await m.post('bom-templates', { name: run + ' T bad', items: [{ product_id: A.prod1.id, brand_id: A.brand1.id, qty: 1, fixed_rate: true }] }), 400, 'a fixed rate needs a cost price');
    s.status(await usr.post('bom-templates', { name: run + ' T user', items: [] }), 403, 'template create by a user');
    s.status(await m.post('bom-templates', { name: run + ' T x', expected_updated_at: 'x', items: [] }), 400, 'expected_updated_at is not allowed on create');
    var tg = (await m.get('bom-templates/' + t.json.id)).json;
    s.eq(tg.items.length, 2, 'the template has 2 lines'); s.eq(tg.tags, ['a', 'b'], 'tags round trip');
    s.eq(Number(tg.items[0].rate_override), 99.5, 'manager sees the rate_override'); s.eq(Number(tg.items[1].qty), 2.5, 'quantity 2.5 kept');
    var tu = (await usr.get('bom-templates/' + t.json.id)).json;
    s.ok(tu.items.every(function (i) { return i.rate_override === undefined && i.fixed_rate === undefined && i.markup_pct === undefined; }), 'a user does not see the cost fields of the template');
    var put1 = await m.put('bom-templates/' + t.json.id, { expected_updated_at: t.json.updated_at, name: run + ' Template X2', group_id: A.group.id, specs: 'y', tags: [], items: [tItems[1]] });
    s.status(put1, 200, 'template update'); s.ok(put1.json.updated_at !== t.json.updated_at, 'new stamp');
    s.status(await m.put('bom-templates/' + t.json.id, { expected_updated_at: t.json.updated_at, name: run + ' Template X3', items: [] }), 409, 'template update with the old stamp');
    s.eq((await m.get('bom-templates/' + t.json.id)).json.items.length, 1, 'the update replaced the lines');
    s.status(await usr.delete('bom-templates/' + t.json.id), 403, 'template delete by a user');
    s.status(await m.delete('bom-templates/' + t.json.id), 204, 'template delete');
    s.status(await m.get('bom-templates/' + t.json.id), 404, 'the deleted template is gone');
    s.status(await m.delete('bom-templates/' + t.json.id), 404, 'delete again');

    // ── pricelists ──
    s.stepName('pricelists');
    var matrix = (await m.get('prices')).json;
    var pl = await m.post('pricelists', { name: run + ' PL copy', kind: 'customer', copy_from_matrix: true, valid_from: '2026-04-01', valid_to: '2027-03-31', notes: 'n' });
    s.status(pl, 201, 'pricelist create with a copy of the matrix');
    s.eq(pl.json && pl.json.price_count, matrix.length, 'price_count equals the number of matrix cells copied (' + matrix.length + ')');
    s.status(await m.post('pricelists', { name: run + ' PL copy' }), 409, 'pricelist duplicate name');
    s.status(await m.post('pricelists', { name: run + ' PL bad', valid_from: '2027-01-01', valid_to: '2026-01-01' }), 400, 'valid_to before valid_from');
    s.status(await usr.post('pricelists', { name: run + ' PL user' }), 403, 'pricelist create by a user');
    var plg = (await m.get('pricelists/' + pl.json.id)).json;
    s.eq(plg.prices.length, matrix.length, 'the copy has every matrix cell');
    var upd = await m.patch('pricelists/' + pl.json.id, { expected_updated_at: pl.json.updated_at, name: run + ' PL renamed', is_active: false });
    s.status(upd, 200, 'pricelist update'); s.eq(upd.json && upd.json.is_active, false, 'deactivated');
    s.status(await m.patch('pricelists/' + pl.json.id, { expected_updated_at: pl.json.updated_at, name: run + ' PL again' }), 409, 'pricelist stale update');
    var pp = await m.put('pricelists/' + pl.json.id + '/prices', { cells: [{ brand_id: A.brand1.id, product_id: A.prod1.id, unit_cost: 101.01 }, { brand_id: A.brand2.id, product_id: A.prod1.id, unit_cost: null }] });
    s.status(pp, 200, 'pricelist prices'); s.eq(pp.json, { saved: 1, cleared: 1 }, '1 saved, 1 cleared'); ctx.costNumbers.add(101.01);
    var plg2 = (await m.get('pricelists/' + pl.json.id)).json;
    s.eq(plg2.prices.length, matrix.length - 1, 'the list has one cell less'); s.eq(Number(plg2.price_count), matrix.length - 1, 'price_count follows');
    var c2 = await m.post('customers', { name: run + ' Customer A2' }); s.status(c2, 201, 'second customer');
    var as1 = await m.put('pricelists/' + pl.json.id + '/assignments', { customer_ids: [c2.json.id, A.cust.id] });
    s.eq(as1.json, { customer_ids: [A.cust.id, c2.json.id].sort(function (a, b) { return a - b; }) }, 'assignments answered sorted');
    var pl2 = await m.post('pricelists', { name: run + ' PL two' });
    var as2 = await m.put('pricelists/' + pl2.json.id + '/assignments', { customer_ids: [A.cust.id] });
    s.eq(as2.json, { customer_ids: [A.cust.id] }, 'a customer can be moved to another list');
    var list = (await m.get('pricelists')).json;
    var first = list.filter(function (x) { return x.id === pl.json.id; })[0], other = list.filter(function (x) { return x.id === A.pl.id; })[0];
    s.eq(first.customer_ids, [c2.json.id], 'the customer left the first list (one list per customer)');
    s.eq(other.customer_ids, [], 'the seeded list lost the customer too (it moved)');
    s.status(await m.put('pricelists/' + pl.json.id + '/assignments', { customer_ids: [999999999] }), [400, 404, 409], 'assign a customer that does not exist');
    // a quote that used a list blocks its deletion
    var qpl = await m.post('quotes', { quote: { title: run + ' quote with pricelist', customer_name: 'x', quote_date: ctx.today, pricelist_id: pl2.json.id, boms: [{ name: 'B', qty: 1, items: [{ product_id: A.prod1.id, brand_id: A.brand1.id, qty: 1 }] }] } });
    s.status(qpl, 201, 'a quote that uses the second pricelist');
    var delUsed = await m.delete('pricelists/' + pl2.json.id);
    s.status(delUsed, 409, 'delete a pricelist that a quote used'); s.eq(delUsed.code(), 'in_use', 'code in_use');
    s.status(await usr.delete('pricelists/' + pl.json.id), 403, 'pricelist delete by a user');
    s.status(await m.delete('pricelists/' + pl.json.id), 204, 'delete an unused pricelist');
    s.status(await m.get('pricelists/' + pl.json.id), 404, 'it is gone');

    // ── settings ──
    s.stepName('settings');
    var cur = (await admin.get('settings')).json;
    s.status(await m.patch('settings', { expected_updated_at: cur.updated_at, tagline: 'x' }), 403, 'settings by a manager');
    s.status(await admin.patch('settings', { tagline: 'x' }), 400, 'settings without expected_updated_at');
    var t1 = await admin.patch('settings', { expected_updated_at: cur.updated_at, tagline: run + ' tagline', quote_prefix: 'EQ' });
    s.status(t1, 200, 'settings update'); s.eq(t1.json.tagline, run + ' tagline', 'tagline stored'); s.eq(t1.json.quote_prefix, 'EQ', 'prefix stored (case kept)');
    s.status(await admin.patch('settings', { expected_updated_at: cur.updated_at, tagline: 'stale' }), 409, 'settings with the old stamp');
    var cur2 = t1.json;
    s.status(await admin.patch('settings', { expected_updated_at: cur2.updated_at, quote_prefix: 'bad prefix!' }), 400, 'prefix with a space and !');
    s.status(await admin.patch('settings', { expected_updated_at: cur2.updated_at, gst_rate: 101 }), 400, 'GST rate above 100');
    s.status(await admin.patch('settings', { expected_updated_at: cur2.updated_at, invoice_due_days: 15 }), 400, 'invoice_due_days is refused (invoicing removed 2026-10-22)');
    s.status(await admin.patch('settings', { expected_updated_at: cur2.updated_at, invoice_prefix: 'INV' }), 400, 'invoice_prefix is refused (invoicing removed 2026-10-22)');
    s.status(await admin.patch('settings', { expected_updated_at: cur2.updated_at, gstin: 'NOTAGSTIN' }), 400, 'bad GSTIN');
    s.status(await admin.patch('settings', { expected_updated_at: cur2.updated_at, email: 'nope' }), 400, 'bad email');
    s.status(await admin.patch('settings', { expected_updated_at: cur2.updated_at, default_markup_pct: 30 }), 400, 'markup without cost_expected_updated_at');
    var mk = await admin.patch('settings', { expected_updated_at: cur2.updated_at, default_markup_pct: 30, cost_expected_updated_at: '2020-01-01T00:00:00+00:00' });
    s.status(mk, 409, 'markup with a stale cost stamp'); s.eq(Number((await admin.get('settings')).json.default_markup_pct), COSTS.markup, 'a refused markup change changed nothing');
    var cur3 = (await admin.get('settings')).json;
    var g0 = await admin.patch('settings', { expected_updated_at: cur3.updated_at, gst_rate: 0, quote_prefix: 'Q' });
    s.status(g0, 200, 'GST rate 0 is valid'); s.eq(Number(g0.json.gst_rate), 0, 'GST 0 stored');
    var g18 = await admin.patch('settings', { expected_updated_at: g0.json.updated_at, gst_rate: 18, tagline: '' });
    s.status(g18, 200, 'GST back to 18'); D.A.settings = g18.json;

    // ── logo ──
    s.stepName('logo');
    var stl = (await admin.get('settings')).json;
    var png = files.png('logo ' + run, 4, 4);
    var up = await admin.upload('settings/logo', { name: 'logo.png', type: 'image/png', data: png }, { expected_updated_at: stl.updated_at });
    s.status(up, 201, 'logo upload'); s.eq(up.json && up.json.has_logo, true, 'has_logo');
    var lg = await usr.get('settings/logo'); s.status(lg, 200, 'every member can read the logo');
    s.eq(lg.headers['content-type'], 'image/png', 'logo content type'); s.eq(lg.sha256(), files.sha256(png), 'logo bytes are exactly what was uploaded');
    s.eq(lg.headers['x-content-type-options'], 'nosniff', 'logo nosniff'); s.has(lg.headers['content-security-policy'] || '', 'sandbox', 'logo CSP sandbox');
    s.eq((await usr.get('settings')).json.logo_path, undefined, 'the storage path never reaches the browser');
    s.status(await m.upload('settings/logo', { name: 'logo.png', type: 'image/png', data: png }, { expected_updated_at: up.json.updated_at }), 403, 'logo by a manager');
    var svg = files.attacks()[0];
    s.status(await admin.upload('settings/logo', { name: svg.name, type: svg.type, data: svg.data }, { expected_updated_at: up.json.updated_at }), 400, 'SVG as a logo');
    s.status(await admin.upload('settings/logo', { name: 'big.png', type: 'image/png', data: Buffer.concat([png.subarray(0, png.length - 12), Buffer.alloc(1048576), png.subarray(png.length - 12)]) }, { expected_updated_at: up.json.updated_at }), 400, 'logo over 1 MB');
    s.status(await admin.upload('settings/logo', { name: 'logo2.png', type: 'image/png', data: files.png('second') }, { expected_updated_at: stl.updated_at }), 409, 'logo upload with the old stamp');
    var del = await admin.delete('settings/logo', { expected_updated_at: up.json.updated_at });
    s.status(del, 204, 'logo delete'); s.ok(!!del.headers['x-updated-at'], 'the new stamp travels in X-Updated-At');
    s.status(await usr.get('settings/logo'), 404, 'no logo any more');

    // ── drafts and notes ──
    s.stepName('drafts and notes');
    s.status(await usr.put('drafts/new', { payload: { title: 'draft of the user ' + run } }), 200, 'save a draft');
    var dg = await usr.get('drafts/new'); s.status(dg, 200, 'read the draft'); s.eq(dg.json && dg.json.payload && dg.json.payload.title, 'draft of the user ' + run, 'draft round trip');
    s.status(await m.get('drafts/new'), 404, 'a draft is private to its writer');
    s.status(await usr.put('drafts/bad key', { payload: {} }), 400, 'bad draft key');
    s.status(await usr.put('drafts/new', { payload: 'x' }), 400, 'draft payload must be an object');
    s.status(await usr.delete('drafts/new'), 204, 'delete the draft'); s.status(await usr.get('drafts/new'), 404, 'gone');
    var qid = A.qM.id;
    var n1 = await usr.post('quotes/' + qid + '/notes', { note: 'note by the user ' + run }); s.status(n1, 201, 'a user adds a note to a quote');
    var n2 = await m.post('quotes/' + qid + '/notes', { note: 'note by the manager ' + run }); s.status(n2, 201, 'a manager adds a note');
    s.status(await usr.post('quotes/' + qid + '/notes', { note: '' }), 400, 'an empty note');
    var nl = (await usr.get('quotes/' + qid + '/notes')).json; s.ok(nl.length >= 2 && nl[0].created_at >= nl[nl.length - 1].created_at, 'notes newest first');
    s.status(await usr.delete('quotes/' + qid + '/notes/' + n2.json.id), 404, 'a user cannot remove the manager\'s note');
    s.status(await usr.delete('quotes/' + qid + '/notes/' + n1.json.id), 204, 'a user removes their own note');
    s.status(await m.delete('quotes/' + qid + '/notes/' + n2.json.id), 204, 'the manager removes theirs');
    s.ok(!(await m.get('quotes/' + qid + '/notes')).json.some(function (x) { return x.id === n1.json.id; }), 'a removed note is not listed');
  }
};
