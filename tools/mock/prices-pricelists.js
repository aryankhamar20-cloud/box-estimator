'use strict';
/* prices-pricelists plugin: GET prices (cost roles), GET sell-prices (database computes cost x (1 + default markup)), GET pricelists. The price matrix: bucket.prices [{brand_id, product_id, unit_cost}], bucket.pricelists.
 * Provides the service sellPrices(c) to the other plugins (bootstrap, quotes).
 */
module.exports.register = function register(api) {
  var route = api.route,
      needUser = api.needUser,
      needMgr = api.needMgr,
      data = api.data,
      clone = api.clone;
  function sellPrices(c) {
    var mk = data(c).costSettings.default_markup_pct;
    return data(c).prices.map(function (p) { return { brand_id: p.brand_id, product_id: p.product_id, sell_rate: round2(p.unit_cost * (1 + mk / 100)) }; });
  }
  api.provide('sellPrices', sellPrices);
  api.seedCompany(function (bucket, company, state, isNew) {
    var T0 = api.T0;
    bucket.prices = isNew ? [] : [{ brand_id: 1, product_id: 1, unit_cost: 210, updated_at: T0 }, { brand_id: 1, product_id: 2, unit_cost: 940, updated_at: T0 }, { brand_id: 2, product_id: 3, unit_cost: 38.5, updated_at: T0 }];
    bucket.pricelists = [];
  });
  route('GET', 'prices', function (c) { needMgr(c); return clone(data(c).prices); });
  route('GET', 'sell-prices', function (c) { needUser(c); return sellPrices(c); });
  route('GET', 'pricelists', function (c) { needUser(c); return clone(data(c).pricelists); });
};
