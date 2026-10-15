'use strict';
/*
 * (a) Sign-in, session, CSRF, the company header, throttle, deactivation, own password change.
 * Throttle uses the OUTSIDER only (a valid Supabase login with no Box Estimator access): five tries, the sixth is refused.
 */
var h = require('../lib/http');

function flags(line) {
  var parts = line.split(';').map(function (x) { return x.trim(); });
  var f = { name: parts[0].split('=')[0], attrs: {} };
  parts.slice(1).forEach(function (p) { var kv = p.split('='); f.attrs[kv[0].toLowerCase()] = kv.length > 1 ? kv.slice(1).join('=') : true; });
  return f;
}

module.exports = {
  name: '01-auth', title: 'auth: sign-in, session cookie, CSRF, company header, throttle, deactivation, password change',
  run: async function (ctx, s) {
    var A = ctx.companies.A, B = ctx.companies.B;

    // ── before anyone signs in ──
    s.stepName('anonymous');
    var anon = ctx.anon();
    s.status(await anon.get('auth/me'), 401, 'auth/me without a session');
    s.status(await anon.get('quotes'), 401, 'quotes without a session');
    s.status(await anon.get('bootstrap'), 401, 'bootstrap without a session');
    s.status(await anon.post('auth/login', undefined, { rawBody: 'email=a%40b.c&password=x', contentType: 'application/x-www-form-urlencoded' }), 415, 'sign-in as a plain form post');
    s.status(await anon.post('auth/login', { email: 'a@b.c', password: 'x' }, { noXrw: true }), 403, 'sign-in without X-Requested-With');
    s.status(await anon.post('auth/login', { email: 'a@b.c', password: 'x' }, { headers: { Origin: 'https://evil.example' } }), 403, 'sign-in with a foreign Origin');
    s.status(await anon.post('auth/login', { email: 'a@b.c', password: 'x' }, { headers: { Referer: 'https://evil.example/page' } }), 403, 'sign-in with a foreign Referer');
    var noPw = await anon.post('auth/login', { email: ctx.actors.manager1.email });
    s.status(noPw, 400, 'sign-in without a password');
    s.status(await anon.post('auth/login', { email: 'not-an-email', password: 'x' }), 400, 'sign-in with a bad email');
    s.status(await anon.post('auth/login', { email: ctx.actors.manager1.email, password: 'x', role: 'admin' }), 400, 'sign-in with an unknown key');
    s.status(await anon.get('this-route-does-not-exist'), 404, 'unknown route');
    for (var f of ['lib/Config.php', 'lib/Session.php', 'routes/auth.php']) {
      var direct = await h.raw('GET', ctx.base + '/' + f);
      s.status({ status: direct.status, brief: function () { return 'HTTP ' + direct.status; } }, 404, 'the code file /' + f + ' is not served');
      s.lacks(direct.text, 'SUPABASE', '/' + f + ' shows no configuration word');
    }

    // ── a wrong password and an unknown login give the same vague answer ──
    s.stepName('wrong password');
    var wrongPw = await anon.post('auth/login', { email: ctx.actors.manager1.email, password: 'definitely-wrong-' + ctx.run });
    var unknown = await anon.post('auth/login', { email: ctx.run + '-nobody@e2e.invalid', password: 'definitely-wrong-' + ctx.run });
    s.status(wrongPw, 401, 'wrong password');
    s.status(unknown, 401, 'unknown login');
    s.eq(wrongPw.json, unknown.json, 'wrong password and unknown login give the same body (nobody learns which logins exist)');
    s.eq(wrongPw.error(), 'Incorrect email or password', 'the vague sentence');

    // ── sign in, cookie flags, profile ──
    s.stepName('sign-in');
    var c = ctx.client('admin1-auth', 'admin');
    var login = await c.login(ctx.actors.admin1.email, ctx.actors.admin1.password);
    ctx.logins++;
    s.status(login, 200, 'admin1 signs in');
    var p = login.json || {};
    s.eq(p.email, ctx.actors.admin1.email, 'profile email');
    s.eq(p.role, 'admin', 'profile role');
    s.eq(p.can_see_cost, true, 'admin can see cost');
    s.ok(Array.isArray(p.permissions) && p.permissions.indexOf('manage_users') >= 0, 'admin permissions include manage_users');
    s.match(p.csrf_token, /^[0-9a-f]{32,}$/i, 'a CSRF token comes with the sign-in');
    s.ok(Number.isInteger(p.active_company_id), 'the sign-in names an active company');
    s.eq(Object.keys(p).filter(function (k) { return /token|secret|key|password/i.test(k) && k !== 'csrf_token' && k !== 'must_change_password'; }), [], 'no key/token/password field in the profile');
    var cookieLine = login.cookies.filter(function (x) { return x.indexOf('estimator_session=') === 0; })[0] || '';
    s.ok(cookieLine !== '', 'the session cookie estimator_session is set');
    var fl = flags(cookieLine);
    s.ok(fl.attrs.httponly === true, 'cookie is HttpOnly');
    s.eq(String(fl.attrs.samesite || '').toLowerCase(), 'lax', 'cookie SameSite=Lax');
    s.eq(fl.attrs.path, '/', 'cookie path is /');
    s.ok(fl.attrs.domain === undefined, 'cookie is host-only (no Domain)');
    s.eq(fl.attrs.secure === true, !ctx.appDev, 'cookie Secure flag follows APP_ENV (' + (ctx.appDev ? 'development: not Secure' : 'production: Secure') + ')');
    s.ok(fl.attrs.expires === undefined && fl.attrs['max-age'] === undefined, 'cookie is a session cookie (no Expires / Max-Age)');
    var firstCookie = c.cookie;
    // an administrator opens every company; the server may have started in a real one: switch to the test company before anything else
    if (c.company === null || c.company !== A.id) {
      var sw = await c.post('companies/switch', { company_id: A.id });
      s.status(sw, 200, 'admin switches to test company A');
      s.eq(sw.json && sw.json.active, A.id, 'the active company is A');
      c.company = A.id;
    }
    var me = await c.get('auth/me');
    s.status(me, 200, 'auth/me');
    s.eq(me.json && me.json.id, p.id, 'auth/me is the same login');
    s.eq(me.json && me.json.csrf_token, p.csrf_token, 'auth/me gives the same CSRF token');

    s.stepName('re-login rotates the session');
    var again = await c.login(ctx.actors.admin1.email, ctx.actors.admin1.password);
    ctx.logins++;
    s.status(again, 200, 'second sign-in in the same browser');
    s.ok(c.cookie !== '' && c.cookie !== firstCookie, 'a new session id after sign-in (fixation)');
    var replay = ctx.anon(); replay.cookie = firstCookie;
    s.status(await replay.get('auth/me'), 401, 'the old session id no longer works');
    c.company = A.id;
    if ((again.json || {}).active_company_id !== A.id) { var sw2 = await c.post('companies/switch', { company_id: A.id }); s.status(sw2, 200, 'switch back to A'); }

    // ── CSRF and friends on a signed-in session ──
    s.stepName('csrf');
    var body = { company_id: A.id };
    s.status(await c.post('companies/switch', body, { noCsrf: true }), 403, 'write without the CSRF token');
    s.status(await c.post('companies/switch', body, { csrf: 'x'.repeat(32) }), 403, 'write with a wrong CSRF token');
    s.status(await c.post('companies/switch', body, { csrf: '' }), 403, 'write with an empty CSRF token');
    s.status(await c.post('companies/switch', body, { noXrw: true }), 403, 'write without X-Requested-With');
    s.status(await c.post('companies/switch', body, { headers: { Origin: 'https://evil.example' } }), 403, 'write with a foreign Origin');
    s.status(await c.request('POST', 'companies/switch', { rawBody: 'company_id=' + A.id, contentType: 'text/plain' }), 415, 'write as text/plain');
    s.status(await c.request('POST', 'companies/switch', { rawBody: 'company_id=' + A.id, contentType: 'application/x-www-form-urlencoded' }), 415, 'write as a form post');
    s.status(await c.request('POST', 'companies/switch', { rawBody: '{not json', contentType: 'application/json' }), 400, 'write with broken JSON');
    s.status(await c.post('companies/switch', body), 200, 'the same write with everything right');
    s.status(await c.post('auth/logout', {}, { noCsrf: true }), 403, 'logout without the CSRF token');

    // ── the company header ──
    s.stepName('company header');
    var m = await ctx.session('manager1');
    s.status(await m.get('quotes', { noCompany: true }), 400, 'a company read without X-Estimator-Company');
    s.status(await m.post('units', { name: 'x' }, { noCompany: true }), 400, 'a company write without X-Estimator-Company');
    var other = await m.get('quotes', { company: B.id });
    s.status(other, 409, 'a read naming another company');
    s.eq(other.code(), 'company_changed', 'code company_changed');
    var odd = await m.get('quotes', { company: 'abc', allowForeign: true });
    s.status(odd, 409, 'a read naming company "abc"');
    s.status(await m.get('bootstrap', { noCompany: true }), 200, 'bootstrap needs no company header');
    s.status(await m.get('companies', { noCompany: true }), 200, 'companies needs no company header');
    var sw3 = await m.post('companies/switch', { company_id: B.id });
    s.status(sw3, 403, 'manager1 cannot switch to company B (no access)');

    // ── logout ──
    s.stepName('logout');
    var lo = ctx.client('manager1-logout', 'manager');
    await lo.login(ctx.actors.manager1.email, ctx.actors.manager1.password); ctx.logins++;
    var keep = lo.cookie;
    var out1 = await lo.post('auth/logout', {});
    s.status(out1, 200, 'logout');
    s.eq(out1.json, { ok: true }, 'logout answer');
    var rep = ctx.anon(); rep.cookie = keep;
    s.status(await rep.get('auth/me'), 401, 'the cookie of a logged-out session is dead on the server');

    // ── deactivated login, own password change ──
    s.stepName('deactivation');
    var admin = await ctx.session('admin1');
    var gone = ctx.addActor('gone', 'user', 'A');
    var mk = await admin.post('users', { email: gone.email, full_name: ctx.run + ' gone', role: 'user', password: gone.password, companies: [A.id] });
    s.status(mk, 201, 'admin creates a throw-away login');
    gone.id = mk.json && mk.json.id;
    s.status(await admin.post('users', { email: gone.email, full_name: 'dup', role: 'user', password: gone.password, companies: [A.id] }), 409, 'the same email twice');
    s.status(await admin.post('users', { email: ctx.run + '-nocompany@e2e.invalid', full_name: 'x', role: 'user', password: 'Passw0rd-' + ctx.run, companies: [] }), 400, 'a non-admin login needs a company');
    var g = await ctx.session('gone', { fresh: true });
    s.status(await g.get('quotes'), 200, 'the new login can read quotes');
    var dq = await admin.get('quotes');
    s.status(dq, 200, 'admin reads quotes');
    var selfOff = await admin.patch('users/' + ctx.actors.admin1.id, { is_active: false });
    s.status(selfOff, 400, 'an administrator cannot deactivate themselves');
    s.status(await admin.patch('users/' + ctx.actors.admin1.id, { role: 'user' }), 400, 'an administrator cannot demote themselves');
    var off = await admin.patch('users/' + gone.id, { is_active: false });
    s.status(off, 200, 'admin deactivates the login');
    var meOff = await g.get('auth/me');
    s.status(meOff, 401, 'the deactivated login is signed out at its next page load');
    var gc = ctx.client('gone-again', 'user');
    s.status(await gc.login(gone.email, gone.password), 401, 'a deactivated login cannot sign in');
    var gq = ctx.anon(); gq.cookie = g.cookie;
    // a session that was open before the deactivation: the database must give it nothing
    var old = ctx.client('gone-old', 'user'); old.cookie = g.cookie; old.csrf = g.csrf; old.company = A.id;
    var oldRead = await old.get('quotes');
    s.ok(oldRead.status >= 400 || (oldRead.json && oldRead.json.total === 0), 'the deactivated login\'s old session reads nothing (' + oldRead.brief() + ')');
    var oldWrite = await old.post('units', { name: 'x' + ctx.run });
    s.status(oldWrite, [401, 403], 'the deactivated login\'s old session cannot write');
    var on = await admin.patch('users/' + gone.id, { is_active: true });
    s.status(on, 200, 'admin reactivates the login');

    s.stepName('password change');
    var g2 = await ctx.session('gone', { fresh: true, tag: 'pw' });
    var newPw = 'N' + ctx.run.replace('e2e-', '') + '-changed-9Z';
    s.status(await g2.post('auth/change-password', { current_password: 'wrong-' + ctx.run, new_password: newPw }), 401, 'change password with a wrong current password');
    s.status(await g2.post('auth/change-password', { current_password: gone.password, new_password: 'short' }), 400, 'a new password under 8 characters');
    s.status(await g2.post('auth/change-password', { current_password: gone.password, new_password: gone.password }), 400, 'the new password equals the old one');
    s.status(await g2.post('auth/change-password', { current_password: gone.password, new_password: newPw }, { noCsrf: true }), 403, 'change password without the CSRF token');
    var oldToken = g2.csrf;
    var ch = await g2.post('auth/change-password', { current_password: gone.password, new_password: newPw });
    s.status(ch, 200, 'change password');
    s.eq(ch.json && ch.json.ok, true, 'ok:true');
    s.ok(ch.json && typeof ch.json.csrf_token === 'string' && ch.json.csrf_token !== oldToken, 'a new CSRF token after the change');
    g2.csrf = ch.json && ch.json.csrf_token;
    s.status(await g2.get('auth/me'), 200, 'the session survives the change');
    require('../lib/out').hide(newPw); ctx.secretStrings.push(newPw);
    var oldLogin = ctx.client('gone-old-pw', 'user');
    s.status(await oldLogin.login(gone.email, gone.password), 401, 'the old password no longer signs in');
    var newLogin = ctx.client('gone-new-pw', 'user');
    s.status(await newLogin.login(gone.email, newPw), 200, 'the new password signs in');
    gone.password = newPw;

    // ── throttle: the OUTSIDER only (last, because it stays locked for 15 minutes) ──
    s.stepName('throttle');
    var o = ctx.actors.outsider;
    var oc = ctx.anon();
    var first = await oc.post('auth/login', { email: o.email, password: o.password });
    s.status(first, 401, 'the outsider has a valid login but no Box Estimator access: refused');
    s.eq(first.error(), 'Incorrect email or password', 'the same vague sentence for "no access"');
    for (var i = 2; i <= 5; i++) s.status(await oc.post('auth/login', { email: o.email, password: 'wrong-' + i + '-' + ctx.run }), 401, 'wrong password, attempt ' + i);
    var sixth = await oc.post('auth/login', { email: o.email, password: 'wrong-6-' + ctx.run });
    s.status(sixth, 429, 'the sixth attempt is throttled');
    s.match(sixth.headers['retry-after'] || '', /^[1-9][0-9]*$/, 'Retry-After says how many seconds');
    s.match(sixth.error(), /Too many/i, 'the throttle sentence');
    s.status(await oc.post('auth/login', { email: o.email, password: o.password }), 429, 'even the right password waits while throttled');
    s.status(await ctx.anon().post('auth/login', { email: ctx.actors.manager1.email, password: ctx.actors.manager1.password }), 200, 'another login is not affected by the outsider\'s throttle'); ctx.logins++;
  }
};
