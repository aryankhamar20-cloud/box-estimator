'use strict';
/* bootstrap plugin: GET bootstrap (profile, permissions, companies, settings, masters; cost only for admin/manager, sell_prices for role user).
 */
module.exports.register = function register(api) {
  var openRoute = api.openRoute,
      needUser = api.needUser,
      canCost = api.canCost,
      data = api.data,
      strip = api.strip,
      clone = api.clone,
      profileOf = api.profileOf,
      companiesShape = api.companiesShape;
  var PERMS = api.PERMS;
  openRoute('GET', 'bootstrap', function (c) {
    var u = needUser(c), d = data(c), set = clone(data(c).settings);
    var out = {
      profile: profileOf(u, c.sess), permissions: PERMS[u.role].slice(), companies: companiesShape(u, c.sess),
      settings: set, units: clone(d.units), categories: clone(d['product-categories']), bom_groups: clone(d['bom-groups']),
      brands: clone(d.brands), products: clone(d.products), bom_templates: d['bom-templates'].map(function (t) { return strip(t, u); }), pricelists: api.get('pricelistHeaders')(c, u)
    };
    if (canCost(u)) { out.prices = clone(d.prices); out.default_markup_pct = data(c).costSettings.default_markup_pct; }
    else { out.sell_prices = api.get('sellPrices')(c); delete out.settings.default_markup_pct; }
    return out;
  });
};
