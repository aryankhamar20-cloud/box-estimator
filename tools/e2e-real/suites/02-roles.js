'use strict';
/*
 * (b) The roles / company matrix over HTTP: admin / manager / user (all in company A) + the outsider (no session) x every route
 * group, then company B against company A. A denied write is proven by CONTRAST: the same call with a body that is wrong on purpose
 * answers 400 for a role that passes the gate and 403 for one that does not, so the gate itself is what is seen to refuse.
 * Cost privacy is checked twice: explicitly here (key by key, with a manager as the positive control) and on every user response
 * of the whole run (lib/env.js scan, reported as suite 99-scans).
 */
var money = require('../lib/money');
var COSTS = require('./00-seed').COSTS;

var BIG = 900000000;                       // an id that exists in no company
var UUID = '00000000-0000-4000-8000-000000000001';

module.exports = {
  name: '02-roles', title: 'roles and companies over HTTP: admin / manager / user / outsider x every route group; company A vs B; cost privacy',
  run: async function (ctx, s) {
    var D = ctx.data, A = D.A, B = D.B, cA = ctx.companies.A, cB = ctx.companies.B;
    var admin = await ctx.session('admin1'), mgr = await ctx.session('manager1'), usr = await ctx.session('user1'), admin2 = await ctx.session('admin2');
    var roles = { admin: admin, manager: mgr, user: usr };

    // table: [method, path, body|null, {admin, manager, user}]  (numbers or arrays of acceptable numbers)
    var qid = A.qM.id, cid = A.cust.id;
    var rows = [
      ['GET', 'bootstrap', null, [200, 200, 200]], ['GET', 'settings', null, [200, 200, 200]], ['GET', 'companies', null, [200, 200, 200]],
      ['GET', 'units', null, [200, 200, 200]], ['GET', 'product-categories', null, [200, 200, 200]], ['GET', 'bom-groups', null, [200, 200, 200]],
      ['GET', 'brands', null, [200, 200, 200]], ['GET', 'products', null, [200, 200, 200]], ['GET', 'sell-prices', null, [200, 200, 200]],
      ['GET', 'prices', null, [200, 200, 403]],
      ['GET', 'bom-templates', null, [200, 200, 200]], ['GET', 'bom-templates/' + A.tmpl.id, null, [200, 200, 200]],
      ['GET', 'pricelists', null, [200, 200, 200]], ['GET', 'pricelists/' + A.pl.id, null, [200, 200, 200]],
      ['GET', 'customers', null, [200, 200, 200]], ['GET', 'customers/' + cid, null, [200, 200, 200]], ['GET', 'customers/' + cid + '/documents', null, [200, 200, 200]],
      ['GET', 'quotes', null, [200, 200, 200]], ['GET', 'quotes/' + qid, null, [200, 200, 200]], ['GET', 'quotes/' + qid + '/notes', null, [200, 200, 200]],
      ['GET', 'drafts/new', null, [404, 404, 404]],
      ['GET', 'purchase-orders', null, [200, 200, 403]],
      ['GET', 'purchase-orders/' + BIG, null, [404, 404, 403]],
      ['GET', 'invoices', null, [404, 404, 404]], ['GET', 'invoices/' + BIG, null, [404, 404, 404]], ['GET', 'payments', null, [404, 404, 404]],
      ['GET', 'dashboard', null, [200, 200, 200]], ['GET', 'activity', null, [200, 200, 200]],
      ['GET', 'users', null, [200, 403, 403]],
      // writes that a role may not do: the wrong body shows who got past the gate (400) and who did not (403)
      ['POST', 'units', {}, [400, 400, 403]], ['POST', 'product-categories', {}, [400, 400, 403]], ['POST', 'bom-groups', {}, [400, 400, 403]],
      ['POST', 'brands', {}, [400, 400, 403]], ['POST', 'products', {}, [400, 400, 403]], ['POST', 'bom-templates', {}, [400, 400, 403]],
      ['POST', 'pricelists', {}, [400, 400, 403]], ['PUT', 'prices', {}, [400, 400, 403]],
      ['PUT', 'pricelists/' + A.pl.id + '/prices', {}, [400, 400, 403]], ['PUT', 'pricelists/' + A.pl.id + '/assignments', { customer_ids: 'x' }, [400, 400, 403]],
      ['DELETE', 'units/' + BIG, null, [404, 404, 403]], ['DELETE', 'brands/' + BIG, null, [404, 404, 403]], ['DELETE', 'products/' + BIG, null, [404, 404, 403]],
      ['DELETE', 'bom-templates/' + BIG, null, [404, 404, 403]], ['DELETE', 'pricelists/' + BIG, null, [404, 404, 403]],
      ['PATCH', 'settings', {}, [400, 403, 403]], ['DELETE', 'settings/logo', {}, [400, 403, 403]],
      ['POST', 'users', {}, [400, 403, 403]], ['PATCH', 'users/' + UUID, {}, [400, 403, 403]], ['POST', 'users/' + UUID + '/reset-password', {}, [400, 403, 403]],
      ['POST', 'companies', {}, [400, 403, 403]], ['PATCH', 'companies/' + cA.id, {}, [400, 403, 403]],
      ['POST', 'import/preview', {}, [400, 403, 403]], ['POST', 'import/commit', {}, [[400, 501], 403, 403]],
      ['POST', 'quotes/' + qid + '/restore', {}, [400, 403, 403]],
      // invoicing removed 2026-10-22: these URLs no longer exist, 404 for every role
      ['POST', 'quotes/' + qid + '/invoice', {}, [404, 404, 404]], ['PATCH', 'invoices/' + BIG, {}, [404, 404, 404]],
      ['POST', 'invoices/' + BIG + '/restore', {}, [404, 404, 404]], ['POST', 'invoices/' + BIG + '/payments', {}, [404, 404, 404]],
      ['POST', 'invoices/' + BIG + '/void', {}, [404, 404, 404]], ['POST', 'payments/' + BIG + '/void', {}, [404, 404, 404]],
      ['POST', 'quotes/' + BIG + '/purchase-order', {}, [404, 404, 403]], ['PATCH', 'purchase-orders/' + BIG, {}, [400, 400, 403]],
      ['PATCH', 'purchase-orders/' + BIG + '/items/' + BIG, {}, [400, 400, 403]], ['POST', 'purchase-orders/' + BIG + '/void', {}, [400, 400, 403]],
      ['POST', 'purchase-orders/' + BIG + '/reviewed', {}, [400, 400, 403]],
      ['DELETE', 'customers/' + cid + '/documents/' + BIG, {}, [400, 400, 403]],
      ['DELETE', 'customers/' + cid, null, [[404, 405], [404, 405], [404, 405]]]          // there is no delete route for customers: archive instead
    ];
    s.stepName('route x role matrix');
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i], names = ['admin', 'manager', 'user'];
      for (var k = 0; k < 3; k++) {
        var r = await roles[names[k]].request(row[0], row[1], row[2] === null ? {} : { json: row[2] });
        s.status(r, row[3][k], names[k] + ' ' + row[0] + ' ' + row[1]);
      }
    }
    // export routes exist as skeletons or built: the gate is the same (a user never exports)
    s.status(await usr.get('export/quotes'), 403, 'user cannot export');
    s.status(await usr.get('export/prices'), 403, 'user cannot export prices');
    s.status(await mgr.get('export/nonsense'), 400, 'unknown export entity');

    // ── the outsider and anonymous visitors: no session at all ──
    s.stepName('anonymous / outsider');
    var anon = ctx.anon();
    var anonRoutes = ['bootstrap', 'settings', 'companies', 'units', 'brands', 'products', 'prices', 'sell-prices', 'bom-templates', 'pricelists', 'customers', 'quotes',
      'purchase-orders', 'dashboard', 'activity', 'users', 'export/quotes', 'drafts/new', 'quotes/' + qid, 'customers/' + cid + '/documents'];
    for (var ar of anonRoutes) s.status(await anon.get(ar, { company: cA.id }), 401, 'anonymous GET ' + ar);
    for (var aw of [['POST', 'units'], ['POST', 'quotes'], ['POST', 'customers'], ['PUT', 'prices'], ['PATCH', 'settings'], ['POST', 'users'], ['POST', 'companies/switch'], ['DELETE', 'brands/1']]) {
      s.status(await anon.request(aw[0], aw[1], { json: aw[1] === 'companies/switch' ? { company_id: cA.id } : {}, company: cA.id }), 401, 'anonymous ' + aw[0] + ' ' + aw[1]);
    }
    var oc = ctx.client('outsider', null);
    var ol = await oc.login(ctx.actors.outsider.email, ctx.actors.outsider.password);
    s.ok(ol.status === 401 || ol.status === 429, 'the outsider cannot sign in (' + ol.brief() + ')');
    s.status(await oc.get('bootstrap'), 401, 'the outsider has no session after the refused sign-in');

    // ── company B against company A ──
    s.stepName('company B vs A');
    var bm = ['BrandBmark', 'ProductBmark', 'CustomerBmark', 'quoteBmark'];
    function noB(res, what) { var t = res.text; s.ok(!bm.some(function (x) { return t.indexOf(x) >= 0; }), what + ' shows nothing of company B'); }
    var crossRoles = { manager: mgr, user: usr };
    for (var rn of Object.keys(crossRoles)) {
      var c = crossRoles[rn];
      var lists = ['units', 'brands', 'products', 'customers', 'quotes', 'bom-templates', 'pricelists', 'sell-prices', 'bootstrap', 'dashboard'];
      for (var ln of lists) { var lr = await c.get(ln); s.status(lr, 200, rn + ' GET ' + ln); noB(lr, rn + ' GET ' + ln); }
      for (var path of ['customers/' + B.cust.id, 'quotes/' + B.q.id]) { var gr = await c.get(path); s.status(gr, 404, rn + ' GET ' + path + ' (a company B id)'); noB(gr, rn + ' GET ' + path); }
      var lq = await c.get('quotes'); var ids = (lq.json.rows || []).map(function (q) { return q.id; });
      s.ok(ids.indexOf(B.q.id) < 0, rn + ': the quote list of A does not contain the quote of B');
      s.status(await c.post('companies/switch', { company_id: cB.id }), 403, rn + ' cannot switch to company B');
      s.status(await c.get('quotes', { company: cB.id }), 409, rn + ' naming company B in the header');
      var wr = await c.put('quotes/' + B.q.id, { expected_updated_at: B.q.updated_at, quote: { title: 'hijack', customer_name: 'x', quote_date: ctx.today, boms: [{ name: 'x', qty: 1, items: [{ product_id: A.prod1.id, brand_id: A.brand1.id, qty: 1 }] }] } });
      s.status(wr, [403, 404, 409], rn + ' PUT quote of B'); s.ok(wr.status !== 200, rn + ' PUT quote of B is not accepted');
      s.status(await c.post('quotes/' + B.q.id + '/status', { expected_updated_at: B.q.updated_at, status: 'sent' }), [403, 404, 409], rn + ' status change of the quote of B');
      s.status(await c.patch('customers/' + B.cust.id, { expected_updated_at: B.cust.updated_at, notes: 'hijack' }), [403, 404], rn + ' PATCH customer of B');
      s.status(await c.get('customers/' + B.cust.id + '/documents'), [200, 404], rn + ' documents of a customer of B');
      var dl = await c.get('customers/' + B.cust.id + '/documents'); s.ok(dl.status === 404 || (Array.isArray(dl.json) && dl.json.length === 0), rn + ' sees no document of B');
      // a body that smuggles a company id
      s.status(await c.post('customers', { name: 'x ' + ctx.run, company_id: cB.id }), 400, rn + ' POST customer with company_id is refused');
      s.status(await c.post('quotes', { quote: { title: 'x', customer_name: 'x', company_id: cB.id, boms: [] } }), 400, rn + ' POST quote with company_id is refused');
      // a quote in A built from masters / customers of B must not be accepted
      if (ctx.sql) {
        var ql = await c.get('quotes'); var before = ql.json.total;
        var mix = await c.post('quotes', { quote: { title: 'mix ' + ctx.run, customer_name: 'x', quote_date: ctx.today, boms: [{ name: 'x', qty: 1, items: [{ product_id: B.prod.id, brand_id: B.brand.id, qty: 1 }] }] } });
        s.status(mix, [400, 404, 409], rn + ' quote with a product and brand of B');
        var mix2 = await c.post('quotes', { quote: { title: 'mix2 ' + ctx.run, customer_id: B.cust.id, customer_name: 'x', quote_date: ctx.today, boms: [{ name: 'x', qty: 1, items: [{ product_id: A.prod1.id, brand_id: A.brand1.id, qty: 1 }] }] } });
        s.status(mix2, [400, 404, 409], rn + ' quote for a customer of B');
          var qa = await c.get('quotes'); s.eq(qa.json.total, before, rn + ': no quote was created by the refused calls');
      } else if (rn === 'manager') s.skip('quotes built from masters/customers of another company (the fake does not judge SQL foreign keys)');
    }
    s.status(await mgr.delete('brands/' + B.brand.id), 404, 'manager DELETE brand of B');
    s.status(await mgr.delete('products/' + B.prod.id), 404, 'manager DELETE product of B');
    s.status(await mgr.delete('units/' + B.unit.id), 404, 'manager DELETE unit of B');
    s.status(await mgr.patch('brands/' + B.brand.id, { expected_updated_at: B.brand.updated_at, name: 'hijack' }), [403, 404], 'manager PATCH brand of B');
    s.status(await mgr.put('prices', { cells: [{ brand_id: B.brand.id, product_id: B.prod.id, unit_cost: 1 }] }), [400, 404, 409], 'manager prices for brand/product of B');
    s.status(await mgr.put('pricelists/' + A.pl.id + '/assignments', { customer_ids: [B.cust.id] }), [400, 404, 409], 'manager assigns a customer of B to a pricelist of A');
    s.status(await mgr.put('prices', { cells: [{ brand_id: A.brand1.id, product_id: A.prod1.id, unit_cost: COSTS.p1b1 }] }), 200, 'positive control: the manager can save prices of A');
    // the other direction: admin2 is an administrator (opens every company by design) but its session is scoped to B until it switches
    var a2q = await admin2.get('quotes'); noA(a2q);
    function noA(res) { var t = res.text; s.ok(t.indexOf(ctx.run + ' quote by manager1') < 0 && t.indexOf(ctx.run + ' quote by user1') < 0, 'admin2 in company B sees nothing of company A'); }
    s.status(await admin2.get('customers/' + A.cust.id), 404, 'admin2 (company B) cannot read a customer of A by id');
    s.status(await admin2.get('quotes/' + A.qM.id), 404, 'admin2 (company B) cannot read a quote of A by id');
    s.status(await admin2.get('quotes', { company: cA.id }), 409, 'admin2 naming company A in the header');
    var sw = await ctx.session('admin2', { fresh: true, tag: 'sw' });
    var swr = await sw.post('companies/switch', { company_id: cA.id });
    s.status(swr, 200, 'admin2 is an administrator: switching to another company is allowed by design');
    s.status(await sw.get('quotes', { company: cA.id }), 200, 'after the switch admin2 reads company A');

    // ── archived company is read-only ──
    s.stepName('archived company');
    var arch = await admin2.patch('companies/' + cB.id, { is_active: false });
    s.status(arch, 200, 'admin archives test company B');
    try {
      s.status(await admin2.get('units'), 200, 'an archived company can be read');
      var wb = await admin2.post('units', { name: 'blocked ' + ctx.run });
      s.status(wb, 403, 'an archived company cannot be written');
      s.match(wb.error(), /archived/i, 'the sentence says archived');
      var me = await admin2.get('auth/me');
      s.ok(me.json && me.json.permissions.indexOf('quote') < 0 && me.json.permissions.indexOf('edit_masters') < 0, 'permissions of an archived company drop the write actions');
      s.status(await admin2.post('quotes', { quote: { title: 'x', customer_name: 'x', boms: [] } }), [400, 403], 'a quote cannot be created in an archived company');
    } finally {
      s.status(await admin2.patch('companies/' + cB.id, { is_active: true }), 200, 'admin restores test company B');
    }
    s.status(await admin2.post('units', { name: 'open ' + ctx.run }), 201, 'after restore the company is writable again');
    s.status(await admin.patch('companies/' + cA.id, { name: cA.name }), 200, 'rename to the same name is accepted');
    s.status(await admin.post('companies', { name: cA.name }), 409, 'a company with an existing name');
    s.status(await admin.post('companies', { name: 'bad<name' }), 400, 'a company name with < is refused');

    // ── cost privacy: key by key, manager as the positive control ──
    s.stepName('cost privacy');
    function hasKey(o, key) { return JSON.stringify(o).indexOf('"' + key + '"') >= 0; }
    var bu = (await usr.get('bootstrap')).json, bmg = (await mgr.get('bootstrap')).json;
    s.ok(!hasKey(bu, 'prices') && !hasKey(bu, 'default_markup_pct') && !hasKey(bu, 'rate_override'), 'user bootstrap has no prices / markup / rate_override');
    s.ok(Array.isArray(bu.sell_prices) && bu.sell_prices.length > 0, 'user bootstrap carries sell_prices instead');
    s.ok(Array.isArray(bmg.prices) && bmg.prices.length >= 3 && bmg.default_markup_pct !== undefined, 'manager bootstrap has the cost matrix and the default markup');
    var st = (await usr.get('settings')).json;
    s.ok(st.default_markup_pct === undefined && st.cost_updated_at === undefined, 'user settings have no default markup');
    s.eq(Number((await mgr.get('settings')).json.default_markup_pct), COSTS.markup, 'manager settings have the default markup');
    var tu = (await usr.get('bom-templates/' + A.tmpl.id)).json, tm = (await mgr.get('bom-templates/' + A.tmpl.id)).json;
    s.ok(tu.items.length === 2 && tu.items.every(function (it) { return it.rate_override === undefined && it.markup_pct === undefined && it.fixed_rate === undefined; }), 'user template lines carry no rate_override / markup / fixed_rate');
    s.eq(Number(tm.items[0].rate_override), COSTS.tmplRate, 'manager template line has the rate_override');
    var plu = (await usr.get('pricelists/' + A.pl.id)).json, plm = (await mgr.get('pricelists/' + A.pl.id)).json;
    s.ok(plu.prices === undefined && plu.price_count === undefined, 'user pricelist has no prices and no price count');
    s.ok(Array.isArray(plm.prices) && plm.prices.length === 1 && Number(plm.prices[0].unit_cost) === COSTS.plRate, 'manager pricelist has its price');
    var qu = (await usr.get('quotes/' + A.qM.id)).json, qm = (await mgr.get('quotes/' + A.qM.id)).json;
    s.ok(qu && qu.cost === undefined && qu.boms.every(function (b) { return b.cost === undefined && b.items.every(function (it) { return it.cost === undefined; }); }), 'user sees the quote without any cost part');
    s.ok(qm && qm.cost && typeof qm.cost.cost_total === 'number' && qm.boms[0].items[0].cost && qm.boms[0].items[0].cost.unit_cost !== undefined, 'manager sees the cost parts of the same quote');
    ctx.costNumbers.add(qm.cost.cost_total);
    var prev = { quote: { title: 'p', customer_name: 'x', quote_date: ctx.today, boms: [{ name: 'x', qty: 1, items: [{ product_id: A.prod1.id, brand_id: A.brand1.id, qty: 1 }] }] } };
    var pu = await usr.post('quotes/preview', prev), pm = await mgr.post('quotes/preview', prev);
    s.status(pu, 200, 'user preview'); s.status(pm, 200, 'manager preview');
    s.ok(!hasKey(pu.json, 'cost'), 'user preview has no cost');
    if (ctx.sql) s.ok(pm.json && pm.json.header && pm.json.header.cost && typeof pm.json.header.cost.cost_total === 'number', 'manager preview has the cost (positive control)');
    var du = (await usr.get('dashboard')).json, dm = (await mgr.get('dashboard')).json;
    s.ok(du.invoices === undefined && du.avg_markup_pct === undefined, 'user dashboard has quote figures only');
    s.ok(dm.invoices === undefined, 'manager dashboard has no invoice part (invoicing removed 2026-10-22)');
    var acu = await usr.get('activity'); s.eq(acu.json, { rows: [], total: 0 }, 'user activity is empty');
    // a user who sends cost fields is refused BEFORE the database
    var sendMk = await usr.post('quotes/preview', { quote: { title: 'p', customer_name: 'x', default_markup_pct: 5, boms: prev.quote.boms } });
    s.status(sendMk, 403, 'user sending default_markup_pct');
    var sendOv = await usr.post('quotes/preview', { quote: { title: 'p', customer_name: 'x', boms: [{ name: 'x', qty: 1, items: [{ product_id: A.prod1.id, brand_id: A.brand1.id, qty: 1, unit_cost_override: 1 }] }] } });
    s.status(sendOv, 403, 'user sending unit_cost_override');
    s.status(await usr.post('quotes/preview', Object.assign({ reprice: true }, prev)), 403, 'user asking for a re-price');
    var sp = await usr.get('sell-prices'); s.status(sp, 200, 'user sell prices');
    if (!ctx.sql) { s.skip('exact sell rates (the fake uses its own fixed markup)'); return; }
    var byKey = {}; (sp.json || []).forEach(function (x) { byKey[x.brand_id + ':' + x.product_id] = Number(x.sell_rate); });
    s.eq(byKey[A.brand1.id + ':' + A.prod1.id], money.withMarkup(COSTS.p1b1, COSTS.markup), 'sell rate of product 1 / brand 1 = cost x 1.235 rounded (169.58)');
    s.eq(byKey[A.brand1.id + ':' + A.prod2.id], money.withMarkup(COSTS.p2b1, COSTS.markup), 'sell rate of product 2 / brand 1');
    s.eq(byKey[A.brand2.id + ':' + A.prod1.id], money.withMarkup(COSTS.p1b2, COSTS.markup), 'sell rate of product 1 / brand 2');
    var spl = await usr.get('sell-prices', { query: { pricelist_id: String(A.pl.id) } });
    var byKey2 = {}; (spl.json || []).forEach(function (x) { byKey2[x.brand_id + ':' + x.product_id] = Number(x.sell_rate); });
    s.eq(byKey2[A.brand1.id + ':' + A.prod1.id], money.withMarkup(COSTS.plRate, COSTS.markup), 'with the pricelist the sell rate follows the pricelist cost (148.45)');
    s.eq(byKey2[A.brand1.id + ':' + A.prod2.id], byKey[A.brand1.id + ':' + A.prod2.id], 'a cell the pricelist does not have falls back to the matrix');
  }
};
