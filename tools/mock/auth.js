'use strict';
/* auth plugin: auth/login, auth/forgot, auth/reset, auth/logout, auth/me, auth/change-password. Mirrors api/routes/auth.php (docs/API_NOTES.md):
 *   - sign-in needs X-Requested-With (core), a JSON body (415 otherwise, core), email shape (400 fields.email), a password (400)
 *   - throttle: login_throttle_begin counts EVERY attempt per email (5) and per IP (20) in 15 minutes -> 429 + Retry-After seconds,
 *     "Try again in N minutes"; login_throttle_clear on success. change-password uses the same counter.
 *   - a deactivated account, a wrong password and an unknown email all answer the same vague 401 "Incorrect email or password"
 *   - a correct password with NO active company still signs in: active_company_id is the first allowed company (an archived one is opened
 *     read-only) or null; scoped routes then answer 403 "You have not been given access to any company yet" (core)
 *   - the answer is the profile: {id,email,full_name,name,role,can_see_cost,permissions,active_company_id,must_change_password,csrf_token}
 *   - must_change_password (users.js sets it on a created user with a temporary password and on a reset by ANOTHER admin): while it is set EVERY route
 *     except auth/login, auth/me, auth/logout, auth/change-password answers 403 {error, code:'must_change_password'} (the real index.php gate; here it is
 *     applied to every route registered by a plugin that loads after this one, i.e. all of them)
 *   - change-password: 200 {ok, csrf_token} with a NEW session id and CSRF token (the old ones stop working); 401 wrong current;
 *     it clears must_change_password (state.mockClearFails > 0 makes that step fail once: the answer then carries must_change_password: true)
 *   - last_sign_in_at is kept in state for the Users page only when state.exposeLastSignIn is set (the real list does not carry it yet)
 */
var crypto = require('crypto');

module.exports.register = function register(api) {
  var route = api.route,
      openRoute = api.openRoute,
      needUser = api.needUser,
      checkKeys = api.checkKeys,
      field = api.field,
      bad = api.bad,
      profileOf = api.profileOf,
      HttpErr = api.HttpErr,
      stampNow = api.stampNow;
  var state = api.state;
  /* the profile carries the flag (core profileOf does not know it); plugins that load later read api.profileOf, so they get this one */
  var coreProfileOf = api.profileOf;
  api.profileOf = function (u, sess) { var o = coreProfileOf(u, sess); o.must_change_password = u.must_change_password === true; return o; };
  profileOf = api.profileOf;
  /* the gate: every route a LATER plugin registers is wrapped (this plugin's own auth routes are registered with the unwrapped functions) */
  function gated(handler) {
    return function (c, p, res) {
      if (c.user && c.user.must_change_password === true) throw new HttpErr(403, 'Choose a new password before you continue.', { code: 'must_change_password' });
      return handler(c, p, res);
    };
  }
  var coreRoute = api.route, coreOpenRoute = api.openRoute;
  api.route = function (method, pattern, handler) { return coreRoute(method, pattern, gated(handler)); };
  api.openRoute = function (method, pattern, handler) { return coreOpenRoute(method, pattern, gated(handler)); };
  var WINDOW = 15 * 60 * 1000;
  function begin(email, ip) {                                    /* login_throttle_begin: counts this attempt, answers the wait in seconds (0 = go on) */
    var cut = Date.now() - WINDOW;
    var t = (state.throttle[email] || []).filter(function (x) { return x > cut; });
    var ti = (state.ipThrottle[ip] || []).filter(function (x) { return x > cut; });
    state.throttle[email] = t; state.ipThrottle[ip] = ti;
    if (t.length >= 5 || ti.length >= 20) return 900;
    t.push(Date.now()); ti.push(Date.now());
    return 0;
  }
  function clear(email) { delete state.throttle[email]; }
  function tooMany(wait, text) {
    var minutes = Math.ceil(wait / 60);
    return new HttpErr(429, text(minutes), { _headers: { 'Retry-After': String(wait) } });
  }
  function email0(v) {
    if (typeof v !== 'string' || v.trim().length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim())) throw bad('Enter a valid email address', field('email', 'Enter a valid email address'));
    return v.trim().toLowerCase();
  }
  /* --- auth --- */
  openRoute('POST', 'auth/login', function (c, p, res) {
    var b = c.body;
    checkKeys(b, ['email', 'password']);
    var email = email0(b.email);
    var password = b.password;
    if (typeof password !== 'string' || password === '' || password.length > 1024) throw bad('Enter your password');
    var ip = c.req.socket.remoteAddress || '';
    var wait = begin(email, ip);
    if (wait > 0) throw tooMany(wait, function (m) { return 'Too many sign-in attempts. Try again in ' + m + (m === 1 ? ' minute.' : ' minutes.'); });
    var u = state.users.filter(function (x) { return x.email === email; })[0];
    var ok = u && u.is_active && u.password === password;
    if (!ok) throw new HttpErr(401, 'Incorrect email or password');
    clear(email);
    var sid = crypto.randomBytes(24).toString('hex');
    var mine = state.companies.filter(function (x) { return u.role === 'admin' || u.companies.indexOf(x.id) >= 0; });
    var first = mine.filter(function (x) { return x.is_active; })[0] || mine[0] || null;
    u.last_sign_in_at = stampNow();
    state.sessions[sid] = { userId: u.id, companyId: first ? first.id : null, csrf: crypto.randomBytes(16).toString('hex') };
    res.cookie = 'estimator_session=' + sid + '; Path=/; HttpOnly; SameSite=Lax';
    return profileOf(u, { s: state.sessions[sid] });
  });
  /* "Forgot password?": always the same 200 text; a known address gets a recovery token kept in state.recoveries (tests read it, nothing is sent) */
  var FORGOT_NOTE = 'If that email has a login, a reset link is on its way. Open it and you will be asked for a new password.';
  var DEMO_TOKEN = 'mock-recovery-token-demo-0001';          /* always valid for user@mock.test: the link http://127.0.0.1:PORT/#access_token=<this>&type=recovery opens the reset card in the screenshots / probes */
  openRoute('POST', 'auth/forgot', function (c, p, res) {
    checkKeys(c.body, ['email']);
    var email = email0(c.body.email);
    var wait = begin(email, c.req.socket.remoteAddress || '');
    if (wait > 0) throw tooMany(wait, function (m) { return 'Too many attempts. Try again in ' + m + (m === 1 ? ' minute.' : ' minutes.'); });
    var u = state.users.filter(function (x) { return x.email === email; })[0];
    state.recoveries = state.recoveries || [];
    if (u) state.recoveries.push({ email: u.email, token: 'rec_' + crypto.randomBytes(12).toString('hex') });
    return { ok: true, message: FORGOT_NOTE };
  });
  openRoute('POST', 'auth/reset', function (c, p, res) {
    checkKeys(c.body, ['access_token', 'password']);
    var tk = c.body.access_token;
    if (typeof tk !== 'string' || !/^[A-Za-z0-9._-]{20,4096}$/.test(tk)) throw bad('This reset link is not valid. Ask for a new one.');
    var pw = c.body.password;
    if (typeof pw !== 'string' || pw.length < 8 || pw.length > 72) throw bad('The new password must be 8 to 72 characters');
    var wait = begin('reset-link@' + (c.req.socket.remoteAddress || ''), c.req.socket.remoteAddress || '');
    if (wait > 0) throw tooMany(wait, function (m) { return 'Too many attempts. Try again in ' + m + ' minute(s).'; });
    var rec = (state.recoveries || []).filter(function (r) { return r.token === tk; })[0];
    var email = rec ? rec.email : (tk === DEMO_TOKEN ? 'user@mock.test' : null);
    var u = email ? state.users.filter(function (x) { return x.email === email; })[0] : null;
    if (!u) throw bad('This reset link has expired or was already used. Ask for a new one.');
    u.password = pw; u.must_change_password = false;
    return { ok: true };
  });
  route('POST', 'auth/logout', function (c, p, res) {
    needUser(c);
    delete state.sessions[c.sess.sid];
    res.cookie = 'estimator_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0';
    return { ok: true };
  });
  openRoute('GET', 'auth/me', function (c) { var u = needUser(c); return profileOf(u, c.sess); });
  /* open: the real route has no company check either (a login without a company can still change its password) */
  openRoute('POST', 'auth/change-password', function (c, p, res) {
    var u = needUser(c);
    checkKeys(c.body, ['current_password', 'new_password']);
    var np = c.body.new_password;
    if (typeof np !== 'string' || np.length < 8 || np.length > 72) throw bad('The new password must be 8 to 72 characters');
    var cur = c.body.current_password;
    if (typeof cur !== 'string' || cur === '') throw bad('Enter your current password');
    if (cur === np) throw bad('The new password must be different from the current one');
    var wait = begin(u.email, c.req.socket.remoteAddress || '');
    if (wait > 0) throw tooMany(wait, function (m) { return 'Too many attempts. Try again in ' + m + ' minute(s).'; });
    if (cur !== u.password) throw new HttpErr(401, 'Your current password is not correct');
    u.password = np;
    clear(u.email);
    var lockStays = false;
    if (u.must_change_password === true) {
      if (state.mockClearFails > 0) { state.mockClearFails--; lockStays = true; }
      else u.must_change_password = false;
    }
    var old = state.sessions[c.sess.sid], sid = crypto.randomBytes(24).toString('hex');         /* a fresh session id and CSRF token */
    delete state.sessions[c.sess.sid];
    state.sessions[sid] = { userId: old.userId, companyId: old.companyId, csrf: crypto.randomBytes(16).toString('hex') };
    res.cookie = 'estimator_session=' + sid + '; Path=/; HttpOnly; SameSite=Lax';
    var out = { ok: true, csrf_token: state.sessions[sid].csrf };
    if (lockStays) out.must_change_password = true;
    return out;
  });
};
