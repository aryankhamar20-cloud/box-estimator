'use strict';
/*
 * Setup step (counted as a suite so its assertions show): fills the two test companies with the masters, prices, a template,
 * a pricelist, a customer and two quotes that the other suites build on. Every cost figure used here is deliberately odd
 * (137.31 ...) so the "no cost for role user" scan can look for the exact numbers in every answer.
 */
var COSTS = { p1b1: 137.31, p2b1: 59.77, p1b2: 150.25, tmplRate: 111.11, plRate: 120.2, markup: 23.5, tmplMarkup: 7.5 };

module.exports = {
  name: '00-seed', title: 'setup: masters, prices, template, pricelist, customers, quotes (companies A and B)', COSTS: COSTS,
  run: async function (ctx, s) {
    var run = ctx.run, D = ctx.data;
    Object.keys(COSTS).forEach(function (k) { ctx.costNumbers.add(COSTS[k]); });
    var m = await ctx.session('manager1'), admin = await ctx.session('admin1'), user = await ctx.session('user1'), admin2 = await ctx.session('admin2');

    async function mk(client, path, body, label) {
      var r = await client.post(path, body);
      s.status(r, 201, 'create ' + label);
      if (r.status !== 201) throw new Error('seed step failed: ' + label + ' ' + r.brief());
      return r.json;
    }

    // ── company A (manager1 writes the masters, admin1 the settings) ──
    s.stepName('A masters');
    var A = D.A = {};
    A.unit = await mk(m, 'units', { name: 'Nos' }, 'unit');
    A.cat = await mk(m, 'product-categories', { name: run + ' Switchgear' }, 'category');
    A.group = await mk(m, 'bom-groups', { name: run + ' Solar box' }, 'bom group');
    A.brand1 = await mk(m, 'brands', { name: run + ' BrandA1', code: 'ba1' }, 'brand 1');
    A.brand2 = await mk(m, 'brands', { name: run + ' BrandA2', code: 'ba2' }, 'brand 2');
    A.prod1 = await mk(m, 'products', { name: run + ' MCB', size: '16A', spec: 'DC breaker', category_id: A.cat.id, unit_id: A.unit.id }, 'product 1');
    A.prod2 = await mk(m, 'products', { name: run + ' Cable', size: '2.5 sq mm', unit_id: A.unit.id }, 'product 2');
    var pr = await m.put('prices', { cells: [
      { brand_id: A.brand1.id, product_id: A.prod1.id, unit_cost: COSTS.p1b1 },
      { brand_id: A.brand1.id, product_id: A.prod2.id, unit_cost: COSTS.p2b1 },
      { brand_id: A.brand2.id, product_id: A.prod1.id, unit_cost: COSTS.p1b2 }] });
    s.status(pr, 200, 'save the price matrix');
    s.eq(pr.json, { saved: 3, cleared: 0 }, 'price matrix: 3 cells saved, 0 cleared');

    s.stepName('A settings');
    var st = await admin.get('settings');
    s.status(st, 200, 'admin reads settings');
    var patch = await admin.patch('settings', { expected_updated_at: st.json.updated_at, cost_expected_updated_at: st.json.cost_updated_at,
      default_markup_pct: COSTS.markup, max_discount_pct_user: 10, gst_rate: 18, invoice_due_days: 15 });
    s.status(patch, 200, 'admin sets the default markup, the user discount cap and GST');
    s.eq(patch.json && Number(patch.json.default_markup_pct), COSTS.markup, 'default markup stored as typed');
    D.A.settings = patch.json;

    s.stepName('A template, customer, pricelist');
    A.tmpl = await mk(m, 'bom-templates', { name: run + ' Template 1', group_id: A.group.id, specs: 'e2e', tags: ['e2e'], items: [
      { product_id: A.prod1.id, brand_id: A.brand1.id, qty: 2, rate_override: COSTS.tmplRate, markup_pct: COSTS.tmplMarkup },
      { product_id: A.prod2.id, brand_id: A.brand1.id, qty: 3 }] }, 'template');
    A.cust = await mk(m, 'customers', { name: run + ' Customer A1', city: 'Pune', phone: '9800000001' }, 'customer');
    A.pl = await mk(m, 'pricelists', { name: run + ' Pricelist 1', kind: 'segment' }, 'pricelist');
    var pp = await m.put('pricelists/' + A.pl.id + '/prices', { cells: [{ brand_id: A.brand1.id, product_id: A.prod1.id, unit_cost: COSTS.plRate }] });
    s.status(pp, 200, 'pricelist prices');
    var as = await m.put('pricelists/' + A.pl.id + '/assignments', { customer_ids: [A.cust.id] });
    s.status(as, 200, 'pricelist assignment');
    s.eq(as.json, { customer_ids: [A.cust.id] }, 'the customer is assigned');

    s.stepName('A quotes');
    var qbody = function (title, who) {
      return { quote: { title: title, customer_id: A.cust.id, customer_name: run + ' Customer A1', quote_date: ctx.today, freight: 0, gst_enabled: true,
        boms: [{ name: 'Box 1', qty: 2, items: [{ product_id: A.prod1.id, brand_id: A.brand1.id, qty: 4 }, { product_id: A.prod2.id, brand_id: A.brand1.id, qty: 10 }] }] } };
    };
    var qu = await user.post('quotes', qbody(run + ' quote by user1'));
    s.status(qu, 201, 'user1 creates a quote');
    var qm = await m.post('quotes', qbody(run + ' quote by manager1'));
    s.status(qm, 201, 'manager1 creates a quote');
    A.qU = qu.json && qu.json.quote; A.qM = qm.json && qm.json.quote;
    if (!A.qU || !A.qM) throw new Error('seed: the quotes were not created');

    // ── company B (admin2) ──
    s.stepName('B masters');
    var B = D.B = {};
    B.unit = await mk(admin2, 'units', { name: 'Nos' }, 'B unit');
    B.brand = await mk(admin2, 'brands', { name: run + ' BrandBmark' }, 'B brand');
    B.prod = await mk(admin2, 'products', { name: run + ' ProductBmark', unit_id: B.unit.id }, 'B product');
    var pb = await admin2.put('prices', { cells: [{ brand_id: B.brand.id, product_id: B.prod.id, unit_cost: 88.88 }] });
    s.status(pb, 200, 'B prices');
    ctx.costNumbers.add(88.88);
    B.cust = await mk(admin2, 'customers', { name: run + ' CustomerBmark' }, 'B customer');
    var qb = await admin2.post('quotes', { quote: { title: run + ' quoteBmark', customer_id: B.cust.id, customer_name: run + ' CustomerBmark', quote_date: ctx.today, freight: 0, gst_enabled: true,
      boms: [{ name: 'B box', qty: 1, items: [{ product_id: B.prod.id, brand_id: B.brand.id, qty: 1 }] }] } });
    s.status(qb, 201, 'admin2 creates a quote in B');
    B.q = qb.json && qb.json.quote;
    if (!B.q) throw new Error('seed: the quote of company B was not created');
    B.marker = run + ' ';
    ctx.bMarkers = ['BrandBmark', 'ProductBmark', 'CustomerBmark', 'quoteBmark'];
  }
};
