'use strict';
/* bom-templates plugin: GET bom-templates, GET bom-templates/{id} (rate_override only for cost roles). Per company: bucket['bom-templates'].
 */
module.exports.register = function register(api) {
  var route = api.route,
      needUser = api.needUser,
      data = api.data,
      strip = api.strip,
      notFound = api.notFound;
  api.seedCompany(function (bucket, company, state, isNew) {
    bucket['bom-templates'] = isNew ? [] : [{ id: 1, code: 'dcdb-2in2out', name: 'DCDB 2in2out', group_id: 1, specs: '', tags: '', is_active: true, updated_at: api.T0,
      items: [{ id: 1, line_no: 1, product_id: 1, brand_id: 1, qty: 2, rate_override: null }, { id: 2, line_no: 2, product_id: 2, brand_id: 1, qty: 2, rate_override: 900 }] }];
  });
  route('GET', 'bom-templates', function (c) { var u = needUser(c); return data(c)['bom-templates'].map(function (t) { return strip(t, u); }); });
  route('GET', 'bom-templates/{id}', function (c, p) {
    var u = needUser(c), t = data(c)['bom-templates'].filter(function (x) { return String(x.id) === p.id; })[0]; if (!t) throw notFound(); return strip(t, u);
  });
};
