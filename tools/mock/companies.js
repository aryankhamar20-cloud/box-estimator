'use strict';
/* companies plugin: GET companies, POST companies/switch, POST companies (empty company), PATCH companies/{id}. Seeds companies 1 and 2.
 *
 * Answer shape (contract 3.3): { active, companies:[{id,name,is_active}], can_manage }.  P3B-Users addition: for an ADMIN every row also carries
 * member_count (active users who can open it: admins always count). A non-admin sees only their own companies and no member_count.
 *   - GET: admin = every company (archived too), others = their own
 *   - switch: only an ACTIVE company the user belongs to (else 403); the session's active company changes
 *   - POST (admin): name 1-80 characters, case-insensitive unique (409 {code:'exists'}); the new company is EMPTY
 *   - PATCH (admin) {name?, is_active?}: rename (unique, 409), archive/restore. The last ACTIVE company cannot be archived (409).
 *     Archiving keeps the member list (user.companies is untouched): a restore brings everybody back.
 *     A name with < > " is refused (400) like every name in the contract.
 */
module.exports.register = function register(api) {
  var route = api.route,
      openRoute = api.openRoute,
      needUser = api.needUser,
      needAdmin = api.needAdmin,
      checkKeys = api.checkKeys,
      checkLock = api.checkLock,
      str = api.str,
      field = api.field,
      bad = api.bad,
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
  function shape(u, sess) {
    var s = companiesShape(u, sess);
    if (u.role === 'admin') s.companies.forEach(function (row) {
      row.member_count = state.users.filter(function (x) { return x.is_active && (x.role === 'admin' || x.companies.indexOf(row.id) >= 0); }).length;
    });
    return s;
  }
  function checkName(v, exceptId) {
    var name = str(v, 'name', 80, true);
    if (/[<>"]/.test(name)) throw bad('The name has characters that are not allowed.', field('name', 'Not allowed: < > "'));
    if (state.companies.some(function (x) { return x.id !== exceptId && x.name.toLowerCase() === name.toLowerCase(); })) throw conflict('A company with this name exists.', 'exists');
    return name;
  }
  openRoute('GET', 'companies', function (c) { var u = needUser(c); return shape(u, c.sess); });
  openRoute('POST', 'companies/switch', function (c) {
    var u = needUser(c);
    checkKeys(c.body, ['company_id']);
    var id = Number(c.body.company_id);
    if (!allowedCompany(u, id)) throw forbidden('That company is not available to you.');
    c.sess.s.companyId = id;
    return shape(u, c.sess);
  });
  route('POST', 'companies', function (c) {
    needAdmin(c);
    checkKeys(c.body, ['name']);
    var name = checkName(c.body.name, 0);
    var id = state.companies.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1;
    state.companies.push({ id: id, name: name, is_active: true, updated_at: stampNow() });
    api.addCompany(id, true);                       /* every plugin seeds its own EMPTY part */
    var s = shape(c.user, c.sess); s.created = id; return { _status: 201, body: s };
  });
  route('PATCH', 'companies/{id}', function (c, p) {
    needAdmin(c);
    checkKeys(c.body, ['name', 'is_active', 'expected_updated_at']);
    var co = state.companies.filter(function (x) { return String(x.id) === p.id; })[0];
    if (!co) throw notFound('No such company.');
    if (c.body.expected_updated_at !== undefined) checkLock(co, c.body);
    if (c.body.is_active !== undefined && typeof c.body.is_active !== 'boolean') throw bad('is_active must be true or false.');
    if (c.body.is_active === false && co.is_active && state.companies.filter(function (x) { return x.is_active && x.id !== co.id; }).length === 0) throw conflict('The last active company cannot be archived.', 'last_company');
    var name = c.body.name !== undefined ? checkName(c.body.name, co.id) : co.name;
    co.name = name;
    if (c.body.is_active !== undefined) co.is_active = c.body.is_active;
    co.updated_at = stampNow();
    return shape(c.user, c.sess);
  });
};
