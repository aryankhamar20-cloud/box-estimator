'use strict';
/* auth plugin: auth/login, auth/logout, auth/me, auth/change-password. Mirrors api/routes/auth.php (docs/API_NOTES.md):
 *   - sign-in needs X-Requested-With (core), a JSON body (415 otherwise, core), email shape (400 fields.email), a password (400)
 *   - throttle: login_throttle_begin counts EVERY attempt per email (5) and per IP (20) in 15 minutes -> 429 + Retry-After seconds,
 *     "Try again in N minutes"; login_throttle_clear on success. change-password uses the same counter.
 *   - a deactivated account, a wrong password and an unknown email all answer the same vague 401 "Incorrect email or password"
 *   - a correct password with NO active company still signs in: active_company_id is the first allowed company (an archived one is opened
 *     read-only) or null; scoped routes then answer 403 "You have not been given access to any company yet" (core)
 *   - the answer is the profile: {id,email,full_name,name,role,can_see_cost,permissions,active_company_id,csrf_token}
 *   - change-password: 200 {ok, csrf_token} with a NEW session id and CSRF token (the old ones stop working); 401 wrong current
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
    var old = state.sessions[c.sess.sid], sid = crypto.randomBytes(24).toString('hex');         /* a fresh session id and CSRF token */
    delete state.sessions[c.sess.sid];
    state.sessions[sid] = { userId: old.userId, companyId: old.companyId, csrf: crypto.randomBytes(16).toString('hex') };
    res.cookie = 'estimator_session=' + sid + '; Path=/; HttpOnly; SameSite=Lax';
    return { ok: true, csrf_token: state.sessions[sid].csrf };
  });
};
