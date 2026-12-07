'use strict';
/* bootstrap plugin: GET bootstrap (profile, permissions, companies, settings, masters; cost only for admin/manager, sell_prices for role user).
 * Shape as api/routes/bootstrap.php: { profile, me (the same object), permissions, active_company_id, companies:{active, companies:[{id,name,is_active,archived,role}], can_manage}, ... }.
 * A login with NO company gets only those five keys. An archived active company is still opened (read-only: the permission list is shorter).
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
    var u = needUser(c), me = profileOf(u, c.sess);
    var head = { profile: me, me: me, permissions: me.permissions.slice(), active_company_id: me.active_company_id, companies: companiesShape(u, c.sess) };
    if (c.sess.s.companyId === null || !api.allowedCompany(u, c.sess.s.companyId)) return head;
    var d = data(c), set = clone(data(c).settings);
    var out = {
      profile: head.profile, me: head.me, permissions: head.permissions, active_company_id: head.active_company_id, companies: head.companies,
      settings: set, units: clone(d.units), categories: clone(d['product-categories']), bom_groups: clone(d['bom-groups']),
      brands: clone(d.brands), products: api.get('productsOut')(clone(d.products), u), bom_templates: d['bom-templates'].map(function (t) { return strip(t, u); }), pricelists: api.get('pricelistHeaders')(c, u)
    };
    if (canCost(u)) { out.prices = d.prices.map(function (p) { return { brand_id: p.brand_id, product_id: p.product_id, unit_cost: p.unit_cost, updated_at: p.updated_at }; }); out.default_markup_pct = data(c).costSettings.default_markup_pct; }
    else { out.sell_prices = api.get('sellPrices')(c); delete out.settings.default_markup_pct; }
    return out;
  });
};
