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
    if (apiHas(ctx.apiDir, 'must_change')) {
      s.note('the API contains a must-change-password gate ("must_change"), but this suite has no checks for it yet: extend tools/e2e-real/suites/07-session.js once its contract is final');
    } else s.skip('must-change-password is not in this API build (no "must_change" in api/); add checks when the hardening track merges it');
  }
};
