'use strict';
/* users plugin: GET/POST users, PATCH users/{id}, POST users/{id}/reset-password (admin only; exists_in_auth + link_existing flow). Seeds the 4 test users.
 *
 * Rules (the real PHP/SQL must give the same answers; docs/phase3/API_CONTRACT.md 3.2, extended by P3B-Users):
 *   - every route is admin only (manager and user: 403)
 *   - POST: email shape, role admin|manager|user, companies = existing company ids (a non-admin needs at least one),
 *     a NEW login needs a password (8-200 characters); an email that already has a login in the shared Auth (another app) answers
 *     409 {code:'exists_in_auth'} and is only linked when the call is repeated with link_existing:true (the existing password stays);
 *     an email that already has Box Estimator access answers 409 {code:'exists'}
 *   - PATCH {full_name, role, is_active, companies}:
 *       last active admin cannot be demoted or deactivated      -> 409 {code:'last_admin'} (checked first: also for the admin themself)
 *       nobody changes their own role or deactivates themself    -> 400
 *       companies must exist; a non-admin keeps at least one     -> 400
 *   - reset-password {password}: sets the shared Auth password (open sessions of that user are NOT ended: a PHP API cannot list another user's sessions)
 *   - the list carries last_sign_in_at (null = never signed in = still "invited"); it never carries a password
 *   - audit rows (create_user, update_user, reset_password) are global (company_id null) and never hold a password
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
  var ROLES = ['admin', 'manager', 'user'];
  api.seed(function (state) {
    var P = api.PASSWORDS, T0 = api.T0;
    state.users = [
      { id: api.uuid(), email: 'admin@mock.test', full_name: 'Asha Admin', role: 'admin', is_active: true, companies: [1, 2], password: P['admin@mock.test'], created_at: T0, last_sign_in_at: null },
      { id: api.uuid(), email: 'manager@mock.test', full_name: 'Manoj Manager', role: 'manager', is_active: true, companies: [1, 2], password: P['manager@mock.test'], created_at: T0, last_sign_in_at: null },
      { id: api.uuid(), email: 'user@mock.test', full_name: 'Uma User', role: 'user', is_active: true, companies: [1], password: P['user@mock.test'], created_at: T0, last_sign_in_at: null },
      { id: api.uuid(), email: 'inactive@mock.test', full_name: 'Ian Inactive', role: 'user', is_active: false, companies: [1], password: P['inactive@mock.test'], created_at: T0, last_sign_in_at: null }
    ];
    state.authOnly = { 'elsewhere@mock.test': 'mock-elsewhere-pass-1' };       /* has a login in another app: the exists_in_auth flow */
  });
  function userOut(u) { return { id: u.id, email: u.email, full_name: u.full_name, role: u.role, is_active: u.is_active, companies: u.companies.slice(), created_at: u.created_at, last_sign_in_at: u.last_sign_in_at || null }; }
  function auditGlobal(c, action, entityId, detail) {
    var me = c.user || {};
    state.audit.push({ id: state.audit.length + 1, company_id: null, at: stampNow(), actor: me.full_name || '', username: me.email || '', source: 'api', action: action, entity: 'users', entity_id: entityId, detail: detail });
  }
  function companyIds(list, role) {
    if (!Array.isArray(list)) throw bad('Choose at least one company.', field('companies', 'Choose at least one company.'));
    var out = [];
    list.forEach(function (x) {
      var id = Number(x);
      if (!isFinite(id) || !state.companies.some(function (co) { return co.id === id; })) throw bad('Unknown company.', field('companies', 'Unknown company.'));
      if (out.indexOf(id) < 0) out.push(id);
    });
    if (role !== 'admin' && !out.length) throw bad('Choose at least one company.', field('companies', 'Choose at least one company.'));
    return out;
  }
  function checkPassword(pw) {
    if (typeof pw !== 'string' || pw.length < 8) throw bad('The password must be at least 8 characters.', field('password', 'At least 8 characters.'));
    if (pw.length > 200) throw bad('The password is too long.', field('password', 'At most 200 characters.'));
    return pw;
  }
  function checkName(v) {
    var name = str(v, 'full_name', 80, false);
    if (/[<>"]/.test(name)) throw bad('The name has characters that are not allowed.', field('full_name', 'Not allowed: < > "'));
    return name;
  }
  route('GET', 'users', function (c) { needAdmin(c); return state.users.map(userOut); });
  route('POST', 'users', function (c) {
    needAdmin(c);
    checkKeys(c.body, ['email', 'full_name', 'role', 'companies', 'password', 'link_existing']);
    var b = c.body, email = str(b.email, 'email', 200, true).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw bad('Enter a valid email address.', field('email', 'Enter a valid email address.'));
    if (ROLES.indexOf(b.role) < 0) throw bad('Choose a role.', field('role', 'Choose a role.'));
    var cos = companyIds(b.companies, b.role);
    var name = checkName(b.full_name);
    if (state.users.some(function (x) { return x.email === email; })) throw conflict('This person already has access to Box Estimator.', 'exists');
    var inAuth = state.authOnly[email];
    var password = b.password;
    if (inAuth && !b.link_existing) throw conflict('This email already has a login (another app). Give it Box Estimator access with the existing password?', 'exists_in_auth');
    if (inAuth) password = inAuth; else password = checkPassword(password);
    var u = { id: uuid(), email: email, full_name: name, role: b.role, is_active: true, companies: cos, password: password, created_at: stampNow(), last_sign_in_at: null };
    state.users.push(u);
    auditGlobal(c, 'create_user', u.id, { email: email, role: u.role, linked: !!inAuth });
    return { _status: 201, body: userOut(u) };
  });
  route('PATCH', 'users/{id}', function (c, p) {
    var me = needAdmin(c);
    checkKeys(c.body, ['full_name', 'role', 'is_active', 'companies']);
    var b = c.body;
    var u = state.users.filter(function (x) { return x.id === p.id; })[0];
    if (!u) throw notFound('No such user.');
    if (b.role !== undefined && ROLES.indexOf(b.role) < 0) throw bad('Choose a role.', field('role', 'Choose a role.'));
    if (b.is_active !== undefined && typeof b.is_active !== 'boolean') throw bad('is_active must be true or false.');
    var newRole = b.role !== undefined ? b.role : u.role;
    var newActive = b.is_active !== undefined ? b.is_active : u.is_active;
    var cos = b.companies !== undefined ? companyIds(b.companies, newRole) : u.companies;
    if (b.companies === undefined && newRole !== 'admin' && !cos.length) throw bad('Choose at least one company.', field('companies', 'Choose at least one company.'));
    var activeAdmins = state.users.filter(function (x) { return x.role === 'admin' && x.is_active; });
    var losesAdmin = u.role === 'admin' && u.is_active && (newRole !== 'admin' || newActive === false);
    if (losesAdmin && activeAdmins.length <= 1) throw conflict('This is the last active administrator. Make another user an admin first.', 'last_admin');
    if (u.id === me.id && newRole !== u.role) throw bad('You cannot change your own role.', field('role', 'Not your own.'));
    if (u.id === me.id && newActive === false) throw bad('You cannot deactivate your own account.');
    var name = b.full_name !== undefined ? checkName(b.full_name) : u.full_name;
    u.full_name = name; u.role = newRole; u.is_active = newActive; u.companies = cos;
    auditGlobal(c, 'update_user', u.id, { fields: Object.keys(b) });
    return { ok: true };
  });
  route('POST', 'users/{id}/reset-password', function (c, p) {
    needAdmin(c);
    checkKeys(c.body, ['password']);
    var u = state.users.filter(function (x) { return x.id === p.id; })[0];
    if (!u) throw notFound('No such user.');
    u.password = checkPassword(c.body.password);
    auditGlobal(c, 'reset_password', u.id, null);                           /* never the password */
    return { ok: true };
  });
};
