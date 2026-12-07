'use strict';
/* price-history plugin: GET price-history?from=&to=&product_id=&brand_id=&limit= (api/routes/masters.php). Cost roles only, newest first.
 * The real database writes the rows by a trigger on prices; here prices-pricelists.js calls the service priceHistoryAdd for each changed cell.
 * bucket.priceHistory is oldest first. A few made-up rows are seeded for the first companies. */
module.exports.register = function register(api) {
  var KEYS = ['id', 'brand_id', 'product_id', 'brand_name', 'product_name', 'unit', 'old_cost', 'new_cost', 'changed_at', 'changed_on', 'changed_by_name'];

  function byId(list, id) { return (list || []).filter(function (x) { return String(x.id) === String(id); })[0] || {}; }
  function row(bucket, brandId, productId, oldCost, newCost, at, on, who) {
    var p = byId(bucket.products, productId);
    return { id: bucket.priceHistory.length + 1, brand_id: brandId, product_id: productId, brand_name: byId(bucket.brands, brandId).name || '', product_name: p.name || '',
      unit: byId(bucket.units, p.unit_id).name || '', old_cost: oldCost, new_cost: newCost, changed_at: at, changed_on: on, changed_by_name: who };
  }

  api.provide('priceHistoryAdd', function (c, brandId, productId, oldCost, newCost) {
    if (oldCost === newCost) return;
    var u = api.needUser(c), d = api.data(c);
    d.priceHistory.push(row(d, brandId, productId, oldCost, newCost, api.stampNow(), api.today(), u.full_name || u.email));
  });

  api.seedCompany(function (bucket, company, state, isNew) {
    bucket.priceHistory = [];
    if (isNew) return;
    /* [brand, product, old, new, day]: the last value of each is the seeded price */
    [[1, 1, null, 200, '2026-10-01'], [1, 2, null, 940, '2026-10-01'], [2, 3, null, 41, '2026-10-02'], [1, 1, 200, 205, '2026-10-05'], [2, 3, 41, 38.5, '2026-10-06'], [1, 1, 205, 210, '2026-10-08']]
      .forEach(function (x) { bucket.priceHistory.push(row({ priceHistory: bucket.priceHistory, brands: bucket.brands, products: bucket.products, units: bucket.units }, x[0], x[1], x[2], x[3], x[4] + 'T05:30:00.000Z', x[4], 'Seed data')); });
  });

  function day(v, name) {
    if (v === undefined || v === '') return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(Date.parse(v + 'T00:00:00Z'))) throw api.bad(name + ' is not a date.', api.field(name, 'Use YYYY-MM-DD.'));
    return v;
  }
  function num(v, name, max) {
    if (v === undefined || v === '') return null;
    if (!/^[1-9]\d{0,17}$/.test(v) || Number(v) > max) throw api.bad(name + ' is not valid.', api.field(name, 'Not valid.'));
    return Number(v);
  }
  api.route('GET', 'price-history', function (c) {
    api.needMgr(c);
    var from = day(c.q.from, 'from'), to = day(c.q.to, 'to'), pid = num(c.q.product_id, 'product_id', 9e15), bid = num(c.q.brand_id, 'brand_id', 9e15), limit = num(c.q.limit, 'limit', 2000) || 500;
    var rows = api.data(c).priceHistory.filter(function (h) {
      return (!from || h.changed_on >= from) && (!to || h.changed_on <= to) && (pid === null || h.product_id === pid) && (bid === null || h.brand_id === bid);
    }).sort(function (a, b) {
      if (a.changed_on !== b.changed_on) return a.changed_on < b.changed_on ? 1 : -1;
      if (a.changed_at !== b.changed_at) return a.changed_at < b.changed_at ? 1 : -1;
      return b.id - a.id;
    });
    return { history: rows.slice(0, limit).map(function (h) { var o = {}; KEYS.forEach(function (k) { o[k] = h[k]; }); return o; }), has_more: rows.length > limit };
  });
};
