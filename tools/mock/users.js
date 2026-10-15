'use strict';
/* users plugin: GET/POST users, PATCH users/{id}, POST users/{id}/reset-password (admin only; exists_in_auth + link_existing flow). Seeds the 4 test users.
 */
module.exports.register = function register(api) {
  var route = api.route,
      needAdmin = api.needAdmin,
      checkKeys = api.checkKeys,
      str = api.str,
      field = api.field,
      bad = api.bad,
      notFound = api.notFound,
      conflict = api.conflict,
      stampNow = api.stampNow,
      uuid = api.uuid;
  var state = api.state;
  api.seed(function (state) {
    var P = api.PASSWORDS, T0 = api.T0;
    state.users = [
      { id: api.uuid(), email: 'admin@mock.test', full_name: 'Asha Admin', role: 'admin', is_active: true, companies: [1, 2], password: P['admin@mock.test'], created_at: T0 },
      { id: api.uuid(), email: 'manager@mock.test', full_name: 'Manoj Manager', role: 'manager', is_active: true, companies: [1, 2], password: P['manager@mock.test'], created_at: T0 },
      { id: api.uuid(), email: 'user@mock.test', full_name: 'Uma User', role: 'user', is_active: true, companies: [1], password: P['user@mock.test'], created_at: T0 },
      { id: api.uuid(), email: 'inactive@mock.test', full_name: 'Ian Inactive', role: 'user', is_active: false, companies: [1], password: P['inactive@mock.test'], created_at: T0 }
    ];
    state.authOnly = { 'elsewhere@mock.test': 'mock-elsewhere-pass-1' };       /* has a login in another app: the exists_in_auth flow */
  });
  function userOut(u) { return { id: u.id, email: u.email, full_name: u.full_name, role: u.role, is_active: u.is_active, companies: u.companies.slice(), created_at: u.created_at }; }
  route('GET', 'users', function (c) { needAdmin(c); return state.users.map(userOut); });
  route('POST', 'users', function (c) {
    needAdmin(c);
    checkKeys(c.body, ['email', 'full_name', 'role', 'companies', 'password', 'link_existing']);
    var b = c.body, email = str(b.email, 'email', 200, true).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw bad('Enter a valid email address.', field('email', 'Enter a valid email address.'));
    if (['admin', 'manager', 'user'].indexOf(b.role) < 0) throw bad('Choose a role.', field('role', 'Choose a role.'));
    if (!Array.isArray(b.companies) || !b.companies.length) throw bad('Choose at least one company.', field('companies', 'Choose at least one company.'));
    if (state.users.some(function (x) { return x.email === email; })) throw conflict('This person already has access.', 'exists');
    var inAuth = state.authOnly[email];
    var password = b.password;
    if (inAuth && !b.link_existing) throw conflict('This email already has a login (another app). Give it Box Estimator access with the existing password?', 'exists_in_auth');
    if (inAuth) password = inAuth;
    else if (typeof password !== 'string' || password.length < 8) throw bad('A new login needs a password of at least 8 characters.', field('password', 'At least 8 characters.'));
    var u = { id: uuid(), email: email, full_name: str(b.full_name, 'full_name', 80, false), role: b.role, is_active: true, companies: b.companies.map(Number), password: password, created_at: stampNow() };
    state.users.push(u);
    return { _status: 201, body: userOut(u) };
  });
  route('PATCH', 'users/{id}', function (c, p) {
    var me = needAdmin(c);
    checkKeys(c.body, ['full_name', 'role', 'is_active', 'companies']);
    var u = state.users.filter(function (x) { return x.id === p.id; })[0];
    if (!u) throw notFound('No such user.');
    var activeAdmins = state.users.filter(function (x) { return x.role === 'admin' && x.is_active; });
    var losesAdmin = u.role === 'admin' && u.is_active && ((c.body.role && c.body.role !== 'admin') || c.body.is_active === false);
    if (losesAdmin && u.id === me.id) throw bad('You cannot remove your own admin access.');
    if (losesAdmin && activeAdmins.length <= 1) throw conflict('This is the last active admin.');
    if (c.body.full_name !== undefined) u.full_name = str(c.body.full_name, 'full_name', 80, false);
    if (c.body.role !== undefined) { if (['admin', 'manager', 'user'].indexOf(c.body.role) < 0) throw bad('Choose a role.'); u.role = c.body.role; }
    if (c.body.is_active !== undefined) u.is_active = !!c.body.is_active;
    if (c.body.companies !== undefined) u.companies = c.body.companies.map(Number);
    return { ok: true };
  });
  route('POST', 'users/{id}/reset-password', function (c, p) {
    needAdmin(c);
    checkKeys(c.body, ['password']);
    var u = state.users.filter(function (x) { return x.id === p.id; })[0];
    if (!u) throw notFound('No such user.');
    if (typeof c.body.password !== 'string' || c.body.password.length < 8) throw bad('The password must be at least 8 characters.');
    u.password = c.body.password;
    return { ok: true };
  });
};
