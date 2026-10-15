'use strict';
/* companies plugin: GET companies, POST companies/switch, POST companies (empty company), PATCH companies/{id}. Seeds companies 1 and 2.
 * Mirrors api/routes/companies.php + db create_company / companies_keep_one_active (docs/API_NOTES.md). Every route answers
 *   { active, companies:[{id,name,is_active,archived,role}], can_manage }   (+ created:id on POST). Admin sees every company, others their own.
 *   - switch {company_id}: any company the person belongs to, an ARCHIVED one too (read-only); else 403 "You do not have access to that company."
 *   - POST (admin) {name}: 1..120 characters, no < > "; a name that exists (any case) 409 {code:'exists'} "A company with that name already exists."
 *   - PATCH (admin) {name?, is_active?}: {} = 400 "Nothing to update"; unknown id 404 "No such company"; archiving the last ACTIVE company
 *     409 {code:'last_company'}; NO expected_updated_at (the real route refuses it as an unknown key)
 *   - archiving keeps every member (user.companies is untouched): restoring brings everybody back
 */
module.exports.register = function register(api) {
  var route = api.route,
      openRoute = api.openRoute,
      needUser = api.needUser,
      needAdmin = api.needAdmin,
      checkKeys = api.checkKeys,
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
  function vName(v) {
    var msg = null;
    if (typeof v !== 'string') msg = 'Company name must be text';
    else if (v.trim() === '') msg = 'Company name cannot be empty';
    else if (v.trim().length > 120) msg = 'Company name is too long (120 characters maximum)';
    else if (/[\u0000-\u001f\u007f]/.test(v.trim())) msg = 'Company name contains a character that is not allowed';
    else if (/[<>"]/.test(v.trim())) msg = 'Company name cannot contain < > or " characters';
    if (msg) throw bad(msg, field('name', msg));
    return v.trim();
  }
  function taken(name, exceptId) { return state.companies.some(function (x) { return x.id !== exceptId && x.name.toLowerCase() === name.toLowerCase(); }); }
  openRoute('GET', 'companies', function (c) { var u = needUser(c); return companiesShape(u, c.sess); });
  openRoute('POST', 'companies/switch', function (c) {
    var u = needUser(c);
    checkKeys(c.body, ['company_id']);
    var raw = c.body.company_id;
    if (!(/^[1-9]\d{0,17}$/.test(String(raw)) && (typeof raw === 'number' || typeof raw === 'string'))) throw bad('Company id must be a whole number');
    var id = Number(raw);
    if (!allowedCompany(u, id)) throw forbidden('You do not have access to that company.');
    c.sess.s.companyId = id;
    return companiesShape(u, c.sess);
  });
  openRoute('POST', 'companies', function (c) {
    needAdmin(c);
    checkKeys(c.body, ['name']);
    var name = vName(c.body.name);
    if (taken(name, 0)) throw conflict('A company with that name already exists.', 'exists');
    var id = state.companies.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1;
    state.companies.push({ id: id, name: name, is_active: true, updated_at: stampNow() });
    api.addCompany(id, true);                       /* every plugin seeds its own EMPTY part */
    var s = companiesShape(c.user, c.sess); s.created = id; return { _status: 201, body: s };
  });
  openRoute('PATCH', 'companies/{id}', function (c, p) {
    needAdmin(c);
    if (!/^[1-9]\d{0,17}$/.test(p.id)) throw bad('Company id must be a whole number');
    checkKeys(c.body, ['name', 'is_active']);
    var b = c.body, name = null, active = null;
    if ('name' in b) name = vName(b.name);
    if ('is_active' in b) { if (typeof b.is_active !== 'boolean') throw bad('Active must be true or false'); active = b.is_active; }
    if (name === null && active === null) throw bad('Nothing to update');
    var co = state.companies.filter(function (x) { return String(x.id) === p.id; })[0];
    if (active === false && co && co.is_active && state.companies.filter(function (x) { return x.is_active && x.id !== co.id; }).length === 0) throw conflict('This is the last active company. Create or restore another one before archiving it.', 'last_company');
    if (name !== null && co && taken(name, co.id)) throw conflict('A company with that name already exists.', 'exists');
    if (!co) throw notFound('No such company');
    if (name !== null) co.name = name;
    if (active !== null) co.is_active = active;
    co.updated_at = stampNow();
    return companiesShape(c.user, c.sess);
  });
};
