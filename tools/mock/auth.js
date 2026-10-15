'use strict';
/* auth plugin: auth/login, auth/logout, auth/me, auth/change-password (5-per-email / 20-per-IP throttle -> 429).
 *   - a deactivated account, a wrong password and an unknown email all answer the same vague 401
 *   - a correct password with no active company of its own answers 403 with a clear sentence (P3B-Users deviation from the vague 401)
 *   - a successful sign-in stamps last_sign_in_at (shown on the Users page)
 */
var crypto = require('crypto');

module.exports.register = function register(api) {
  var route = api.route,
      openRoute = api.openRoute,
      needUser = api.needUser,
      checkKeys = api.checkKeys,
      str = api.str,
      field = api.field,
      bad = api.bad,
      profileOf = api.profileOf,
      HttpErr = api.HttpErr,
      stampNow = api.stampNow;
  var state = api.state;
  /* --- auth --- */
  openRoute('POST', 'auth/login', function (c, p, res) {
    var b = c.body;
    checkKeys(b, ['email', 'password']);
    var email = str(b.email, 'email', 200, true).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw bad('Enter a valid email address.', field('email', 'Enter a valid email address.'));
    var password = typeof b.password === 'string' ? b.password : '';
    var ip = c.req.socket.remoteAddress || '';
    var t = state.throttle[email] || (state.throttle[email] = []);
    var ti = state.ipThrottle[ip] || (state.ipThrottle[ip] = []);
    var cut = Date.now() - 15 * 60 * 1000;
    state.throttle[email] = t = t.filter(function (x) { return x > cut; });
    state.ipThrottle[ip] = ti = ti.filter(function (x) { return x > cut; });
    if (t.length >= 5 || ti.length >= 20) throw new HttpErr(429, 'Too many sign-in attempts. Try again in 15 minutes.', { _headers: { 'Retry-After': '900' } });
    var u = state.users.filter(function (x) { return x.email === email; })[0];
    var ok = u && u.is_active && u.password === password && password.length > 0;
    if (!ok) { t.push(Date.now()); ti.push(Date.now()); throw new HttpErr(401, 'Incorrect email or password.'); }
    var sid = crypto.randomBytes(24).toString('hex');
    var firstCo = state.companies.filter(function (x) { return x.is_active && (u.role === 'admin' || u.companies.indexOf(x.id) >= 0); })[0];
    if (!firstCo) throw new HttpErr(403, 'No active company is assigned to this account. Ask your administrator.');
    u.last_sign_in_at = stampNow();
    state.sessions[sid] = { userId: u.id, companyId: firstCo.id, csrf: crypto.randomBytes(16).toString('hex') };
    res.cookie = 'estimator_session=' + sid + '; Path=/; HttpOnly; SameSite=Lax';
    var out = profileOf(u, { s: state.sessions[sid] });
    out.csrf_token = state.sessions[sid].csrf;
    return out;
  });
  route('POST', 'auth/logout', function (c, p, res) {
    needUser(c);
    delete state.sessions[c.sess.sid];
    res.cookie = 'estimator_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0';
    return { ok: true };
  });
  openRoute('GET', 'auth/me', function (c) { var u = needUser(c); return profileOf(u, c.sess); });
  route('POST', 'auth/change-password', function (c) {
    var u = needUser(c);
    checkKeys(c.body, ['current_password', 'new_password']);
    if (c.body.current_password !== u.password) throw new HttpErr(401, 'The current password is not correct.');
    var np = typeof c.body.new_password === 'string' ? c.body.new_password : '';
    if (np.length < 8) throw bad('The new password must be at least 8 characters.', field('new_password', 'At least 8 characters.'));
    if (np === c.body.current_password) throw bad('The new password must be different.', field('new_password', 'Must be different.'));
    u.password = np;
    return { ok: true };
  });
};
