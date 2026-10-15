'use strict';
/* users plugin: GET/POST users, PATCH users/{id}, POST users/{id}/reset-password (admin only; exists_in_auth + link_existing flow). Seeds the 4 test users.
 * Mirrors api/routes/users.php + db set_user_companies / profiles_keep_an_admin (docs/API_NOTES.md), sentences included:
 *   - every route is admin only: 403 "Only an administrator can do that."
 *   - GET: [{id,email,full_name,role,is_active,must_change_password,companies,created_at}] (+ last_sign_in_at ONLY when state.exposeLastSignIn: the real list has none yet)
 *   - POST {email, full_name?, role, companies, password?, link_existing?}: 400 fields (email, full_name, role, companies); a non-admin needs a company;
 *     an email that is in the shared Auth (ANY login: another app, or a person who already has access here) answers 409 {code:'exists_in_auth'}
 *     unless link_existing is true; a NEW login needs password 8..72 (400 fields.password); linking keeps the existing password; linking a person who
 *     already has a profile answers 409 {code:'exists'}; unknown companies 400 (the SQL's sentence)
 *   - PATCH {full_name, role, is_active, companies}: {} = 400 "Nothing to update"; you cannot demote or deactivate yourself (400); the last active
 *     admin cannot lose the role (409 {code:'last_admin'}, the database trigger: unreachable through one admin's own call, kept for the race);
 *     the profile is written first, then the memberships (a bad company list leaves the profile change in place, as the real two-step does);
 *     NO "at least one company" rule on PATCH (the SQL allows an empty list)
 *   - a NEW login created with a temporary password gets must_change_password = true (not a linked login: it keeps its own password); reset-password sets it
 *     for the target unless the admin resets their OWN password; the gate itself is in auth.js
 *   - reset-password {password 8..72}: sets the shared Auth password; 404 "No such user"; open sessions of that user are NOT ended (they are gated at their next call)
 *   - audit rows (create_user, update_user, reset_password) are global (company_id null) and never hold a password
 */
var ROLES = ['admin', 'manager', 'user'];

/* the database trigger profiles_keep_an_admin as a pure function (the mock calls it; tests/users-ui.test.js also calls it directly) */
function losesLastAdmin(users, target, newRole, newActive) {
  if (!(target.role === 'admin' && target.is_active)) return false;
  if (newRole === 'admin' && newActive) return false;
  return !users.some(function (x) { return x.id !== target.id && x.role === 'admin' && x.is_active; });
}
module.exports.losesLastAdmin = losesLastAdmin;

module.exports.register = function register(api) {
  var route = api.openRoute,        /* admin routes need no active company (the real routes never read it) */
      needAdmin = api.needAdmin,
      checkKeys = api.checkKeys,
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
      { id: api.uuid(), email: 'admin@mock.test', full_name: 'Asha Admin', role: 'admin', is_active: true, companies: [1, 2], password: P['admin@mock.test'], created_at: T0, last_sign_in_at: null },
      { id: api.uuid(), email: 'manager@mock.test', full_name: 'Manoj Manager', role: 'manager', is_active: true, companies: [1, 2], password: P['manager@mock.test'], created_at: T0, last_sign_in_at: null },
      { id: api.uuid(), email: 'user@mock.test', full_name: 'Uma User', role: 'user', is_active: true, companies: [1], password: P['user@mock.test'], created_at: T0, last_sign_in_at: null },
      { id: api.uuid(), email: 'inactive@mock.test', full_name: 'Ian Inactive', role: 'user', is_active: false, companies: [1], password: P['inactive@mock.test'], created_at: T0, last_sign_in_at: null }
    ];
    state.authOnly = { 'elsewhere@mock.test': 'mock-elsewhere-pass-1' };       /* has a login in another app: the exists_in_auth flow */
    state.exposeLastSignIn = false;
  });
  function userOut(u) {
    var o = { id: u.id, email: u.email, full_name: u.full_name, role: u.role, is_active: u.is_active, must_change_password: u.must_change_password === true, companies: u.companies.slice(), created_at: u.created_at };
    if (state.exposeLastSignIn) o.last_sign_in_at = u.last_sign_in_at || null;
    return o;
  }
  function auditGlobal(c, action, entityId, detail) {
    var me = c.user || {};
    state.audit.push({ id: state.audit.length + 1, company_id: null, at: stampNow(), actor: me.full_name || '', username: me.email || '', source: 'api', action: action, entity: 'profiles', entity_id: entityId, detail: detail });
  }
  /* V::in(field, check): a 400 whose body also carries fields {field: sentence} */
  function inField(name, msg) { return bad(msg, field(name, msg)); }
  function vEmail(v) {
    if (typeof v !== 'string' || v.trim().length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim())) throw inField('email', 'Enter a valid email address');
    return v.trim().toLowerCase();
  }
  function vName(v, fieldName, required) {
    if (v === undefined || v === null) { if (!required) return ''; throw bad('Name cannot be empty'); }
    var msg = null;
    if (typeof v !== 'string') msg = 'Name must be text';
    else if (v.trim().length > 120) msg = 'Name is too long (120 characters maximum)';
    else if (/[\u0000-\u001f\u007f]/.test(v.trim())) msg = 'Name contains a character that is not allowed';
    else if (/[<>"]/.test(v.trim())) msg = 'Name cannot contain < > or " characters';
    if (msg) throw fieldName ? inField(fieldName, msg) : bad(msg);
    return v.trim();
  }
  function vRole(v, fieldName) {
    if (ROLES.indexOf(v) < 0) { var m = 'Role must be one of: admin, manager, user'; throw fieldName ? inField(fieldName, m) : bad(m); }
    return v;
  }
  function vIds(v, fieldName) {
    var m = null;
    if (!Array.isArray(v) || v.length > 50) m = 'Companies must be a list of at most 50 ids';
    else if (v.some(function (x) { return !(/^[1-9]\d{0,17}$/.test(String(x)) && (typeof x === 'number' || typeof x === 'string')); })) m = 'Companies id must be a whole number';
    if (m) throw fieldName ? inField(fieldName, m) : bad(m);
    var out = []; v.forEach(function (x) { var n = Number(x); if (out.indexOf(n) < 0) out.push(n); });
    return out;
  }
  function vPassword(v, label, fieldName) {
    if (typeof v !== 'string') { var m0 = label + ' is required'; throw fieldName ? inField(fieldName, m0) : bad(m0); }
    if (v.length < 8 || v.length > 72) { var m = label + ' must be 8 to 72 characters'; throw fieldName ? inField(fieldName, m) : bad(m); }
    return v;
  }
  /* estimator.set_user_companies: replaces the memberships (admin only, the profile must exist, every company must exist) */
  function setCompanies(u, ids) {
    if (!u) throw notFound('That login has no Box Estimator access yet.');
    if (ids.some(function (id) { return !state.companies.some(function (co) { return co.id === id; }); })) throw bad('One of those companies does not exist.');
    u.companies = ids;
  }
  route('GET', 'users', function (c) { needAdmin(c); return state.users.map(userOut); });
  route('POST', 'users', function (c) {
    needAdmin(c);
    checkKeys(c.body, ['email', 'full_name', 'role', 'companies', 'password', 'link_existing']);
    var b = c.body;
    var email = vEmail(b.email);
    var name = vName(b.full_name, 'full_name', false);
    var role = vRole(b.role === undefined ? 'user' : b.role, 'role');
    var cos = vIds(b.companies === undefined ? [] : b.companies, 'companies');
    if (!cos.length && role !== 'admin') throw inField('companies', 'Choose at least one company.');
    if (b.link_existing !== undefined && typeof b.link_existing !== 'boolean') throw bad('link_existing must be true or false');
    var link = b.link_existing === true;
    var existing = state.users.filter(function (x) { return x.email === email; })[0];
    var inAuth = !!existing || Object.prototype.hasOwnProperty.call(state.authOnly, email);       /* Auth knows every person who has a profile too */
    var password;
    if (inAuth) {
      if (!link) throw conflict('That email already has a login (for example in MySolar 360). Give it Box Estimator access with the existing password?', 'exists_in_auth');
      if (existing) throw conflict('That person already has Box Estimator access.', 'exists');
      password = state.authOnly[email];
    } else password = vPassword(b.password, 'The new login\'s password', 'password');
    if (cos.some(function (id) { return !state.companies.some(function (co) { return co.id === id; }); })) throw bad('One of those companies does not exist.');
    var u = { id: uuid(), email: email, full_name: name, role: role, is_active: true, companies: cos, password: password, created_at: stampNow(), last_sign_in_at: null, must_change_password: !inAuth };
    state.users.push(u);
    auditGlobal(c, 'create_user', u.id, { email: email, role: role, linked: inAuth });
    return { _status: 201, body: userOut(u) };
  });
  route('PATCH', 'users/{id}', function (c, p) {
    var me = needAdmin(c);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(p.id)) throw bad('User id is not valid');
    checkKeys(c.body, ['full_name', 'role', 'is_active', 'companies']);
    var b = c.body;
    if (!Object.keys(b).length) throw bad('Nothing to update');
    var self = p.id === me.id, set = {};
    if ('full_name' in b) set.full_name = vName(b.full_name, null, false);
    if ('role' in b) set.role = vRole(b.role, null);
    if ('is_active' in b) { if (typeof b.is_active !== 'boolean') throw bad('Active must be true or false'); set.is_active = b.is_active; }
    var ids = 'companies' in b ? vIds(b.companies, null) : null;
    if (self && ((set.role === undefined ? 'admin' : set.role) !== 'admin' || (set.is_active === undefined ? true : set.is_active) !== true)) throw bad('You cannot remove your own administrator access.');
    var u = state.users.filter(function (x) { return x.id === p.id; })[0];
    if (Object.keys(set).length) {
      if (!u) throw notFound('No such user');
      if (losesLastAdmin(state.users, u, set.role === undefined ? u.role : set.role, set.is_active === undefined ? u.is_active : set.is_active)) throw conflict('At least one active administrator must remain.', 'last_admin');
      Object.keys(set).forEach(function (k) { u[k] = set[k]; });
    }
    if (ids !== null) setCompanies(u, ids);
    auditGlobal(c, 'update_user', p.id, { fields: Object.keys(b).filter(function (k) { return k !== 'full_name'; }) });
    return { ok: true };
  });
  route('POST', 'users/{id}/reset-password', function (c, p) {
    var admin = needAdmin(c);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(p.id)) throw bad('User id is not valid');
    checkKeys(c.body, ['password']);
    var pw = vPassword(c.body.password, 'The new password', null);
    var u = state.users.filter(function (x) { return x.id === p.id; })[0];
    if (!u) throw notFound('No such user');
    u.password = pw;
    if (u.id !== admin.id) u.must_change_password = true;                   /* the admin knows it now: the person must replace it (not for the admin's own reset) */
    auditGlobal(c, 'reset_password', p.id, null);                           /* never the password */
    return { ok: true };
  });
};
