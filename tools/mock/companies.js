'use strict';
/* companies plugin: GET companies, POST companies/switch, POST companies (empty company), PATCH companies/{id}. Seeds companies 1 and 2.
 */
module.exports.register = function register(api) {
  var route = api.route,
      openRoute = api.openRoute,
      needUser = api.needUser,
      needAdmin = api.needAdmin,
      checkKeys = api.checkKeys,
      checkLock = api.checkLock,
      str = api.str,
      forbidden = api.forbidden,
      notFound = api.notFound,
      conflict = api.conflict,
      stampNow = api.stampNow,
      companiesShape = api.companiesShape,
      allowedCompany = api.allowedCompany;
  var state = api.state;
  api.seed(function (state) {
    state.companies = [{ id: 1, name: 'Mock Solar Pvt Ltd', is_active: true, updated_at: api.T0 }, { id: 2, name: 'Mock Power Co', is_active: true, updated_at: api.T0 }];
  });
  openRoute('GET', 'companies', function (c) { var u = needUser(c); return companiesShape(u, c.sess); });
  openRoute('POST', 'companies/switch', function (c) {
    var u = needUser(c);
    checkKeys(c.body, ['company_id']);
    var id = Number(c.body.company_id);
    if (!allowedCompany(u, id)) throw forbidden('That company is not available to you.');
    c.sess.s.companyId = id;
    return companiesShape(u, c.sess);
  });
  route('POST', 'companies', function (c) {
    needAdmin(c);
    checkKeys(c.body, ['name']);
    var name = str(c.body.name, 'name', 80, true);
    if (state.companies.some(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })) throw conflict('A company with this name exists.', 'exists');
    var id = state.companies.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1;
    state.companies.push({ id: id, name: name, is_active: true, updated_at: stampNow() });
    api.addCompany(id, true);                       /* every plugin seeds its own EMPTY part */
    var s = companiesShape(c.user, c.sess); s.created = id; return { _status: 201, body: s };
  });
  route('PATCH', 'companies/{id}', function (c, p) {
    needAdmin(c);
    checkKeys(c.body, ['name', 'is_active', 'expected_updated_at']);
    var co = state.companies.filter(function (x) { return String(x.id) === p.id; })[0];
    if (!co) throw notFound('No such company.');
    if (c.body.expected_updated_at !== undefined) checkLock(co, c.body);
    if (c.body.is_active === false && state.companies.filter(function (x) { return x.is_active && x.id !== co.id; }).length === 0) throw conflict('The last active company cannot be archived.');
    if (c.body.name !== undefined) co.name = str(c.body.name, 'name', 80, true);
    if (c.body.is_active !== undefined) co.is_active = !!c.body.is_active;
    co.updated_at = stampNow();
    return companiesShape(c.user, c.sess);
  });
};
