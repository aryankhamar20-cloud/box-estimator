'use strict';
/*
 * (g) Session expiry and the must-change-password gate.
 *   - idle expiry: api/lib/Session.php signs a person out after SESSION_IDLE_MINUTES without a request. The harness starts one extra
 *     PHP server with SESSION_IDLE_MINUTES=1 (an environment variable overrides the config file, exactly as in Config.php), so the test
 *     does not depend on the owner's configuration. It takes about 100 seconds.
 *   - must-change-password: present only once the hardening track has merged it (detected by the text "must_change" in api/); skipped
 *     with a note until then.
 */
var fs = require('fs'), path = require('path');
var sleep = require('../lib/env').sleep;

function apiHas(dir, needle) {
  var found = false;
  (function walk(d) {
    fs.readdirSync(d, { withFileTypes: true }).forEach(function (e) {
      var f = path.join(d, e.name);
      if (e.isDirectory()) walk(f);
      else if (/\.php$/.test(e.name) && fs.readFileSync(f, 'utf8').indexOf(needle) >= 0) found = true;
    });
  })(dir);
  return found;
}

module.exports = {
  name: '07-session', title: 'session: idle expiry (1 minute, own PHP server); must-change-password when merged',
  run: async function (ctx, s) {
    s.stepName('idle expiry');
    var base = await ctx.extraApi({ SESSION_IDLE_MINUTES: '1' });
    var u = await ctx.session('user1', { fresh: true, tag: 'idle', base: base });
    s.status(await u.get('auth/me'), 200, 'signed in on the server with a 1 minute idle limit');
    await sleep(30000);
    s.status(await u.get('quotes'), 200, 'a request after 30 seconds keeps the session alive');
    await sleep(30000);
    s.status(await u.get('auth/me'), 200, 'and 30 seconds after that it is still alive (the idle clock restarted)');
    await sleep(66000);
    var late = await u.get('auth/me');
    s.status(late, 401, 'after 66 seconds without a request the session is over');
    s.status(await u.get('quotes'), 401, 'and so is every other call with that cookie');
    var again = ctx.client('user1-after-idle', 'user', base);
    s.status(await again.login(ctx.actors.user1.email, ctx.actors.user1.password), 200, 'signing in again works'); ctx.logins++;

    s.stepName('must change password');
    if (!apiHas(ctx.apiDir, 'must_change')) { s.skip('must-change-password is not in this API build (no "must_change" in api/)'); return; }
    var admin = await ctx.session('admin1'), A = ctx.companies.A;
    var tmp = ctx.addActor('temp', 'user', 'A');
    var mk = await admin.post('users', { email: tmp.email, full_name: ctx.run + ' temp', role: 'user', password: tmp.password, companies: [A.id] });
    s.status(mk, 201, 'an administrator creates a login with a temporary password');
    s.eq(mk.json && mk.json.must_change_password, true, 'the new login is flagged must_change_password');
    var c = ctx.client('temp', 'user');
    var li = await c.login(tmp.email, tmp.password); ctx.logins++;
    s.status(li, 200, 'the person can sign in with the temporary password');
    s.eq(li.json && li.json.must_change_password, true, 'the sign-in says the password must be changed');
    for (var r of [['GET', 'quotes'], ['GET', 'bootstrap'], ['GET', 'dashboard'], ['GET', 'customers'], ['POST', 'units'], ['POST', 'quotes'], ['PUT', 'drafts/new'], ['POST', 'companies/switch']]) {
      var gr = await c.request(r[0], r[1], r[0] === 'GET' ? {} : { json: r[1] === 'companies/switch' ? { company_id: A.id } : {} });
      s.status(gr, 403, 'while the password is temporary ' + r[0] + ' ' + r[1] + ' is refused');
      s.eq(gr.code(), 'must_change_password', r[0] + ' ' + r[1] + ' answers code must_change_password');
    }
    s.status(await c.get('auth/me'), 200, 'auth/me is still allowed');
    s.eq((await c.get('auth/me')).json.must_change_password, true, 'and still says so');
    s.status(await c.post('auth/change-password', { current_password: 'wrong-' + ctx.run, new_password: 'Another-pass-1' }), 401, 'a wrong current password does not lift the lock');
    s.status(await c.post('auth/change-password', { current_password: tmp.password, new_password: 'short' }), 400, 'a short new password does not lift the lock');
    s.status(await c.get('quotes'), 403, 'still locked');
    var np = 'Z' + ctx.run.replace('e2e-', '') + '-new-pass-7';
    require('../lib/out').hide(np); ctx.secretStrings.push(np);
    var ch = await c.post('auth/change-password', { current_password: tmp.password, new_password: np });
    s.status(ch, 200, 'choosing a new password');
    s.ok(!ch.json || ch.json.must_change_password !== true, 'the lock is lifted in the answer');
    c.csrf = ch.json && ch.json.csrf_token; tmp.password = np;
    s.status(await c.get('quotes'), 200, 'everything works afterwards');
    s.eq((await c.get('auth/me')).json.must_change_password, false, 'auth/me says the lock is gone');
    var c2 = ctx.client('temp2', 'user');
    var l2 = await c2.login(tmp.email, np); ctx.logins++;
    s.status(l2, 200, 'a fresh sign-in with the new password'); s.ok(l2.json.must_change_password !== true, 'is not locked');
    // an administrator resets the password: the person is locked again at the next sign-in
    var tmpPw = 'T' + ctx.run.replace('e2e-', '') + '-temp-pass-3';
    require('../lib/out').hide(tmpPw); ctx.secretStrings.push(tmpPw);
    s.status(await admin.post('users/' + mk.json.id + '/reset-password', { password: tmpPw }), 200, 'an administrator resets the password');
    var c3 = ctx.client('temp3', 'user');
    var l3 = await c3.login(tmp.email, tmpPw); ctx.logins++;
    s.status(l3, 200, 'sign-in with the reset password'); s.eq(l3.json && l3.json.must_change_password, true, 'locked again');
    s.status(await c3.get('quotes'), 403, 'locked again: quotes refused');
    s.eq((await admin.get('users')).json.filter(function (u) { return u.id === mk.json.id; })[0].must_change_password, true, 'the user list shows the flag');
    s.status(await admin.post('users/' + ctx.actors.manager1.id + '/reset-password', { password: 'x' }), 400, 'a reset with a short password is refused');
  }
};
