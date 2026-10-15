#!/usr/bin/env node
/* Mutation proof for the S14 browser-side rules (tests/harden-ui.test.js): each rule is broken on purpose in the file (restored in a finally block)
   and the test must then FAIL. A rule that nobody notices missing is not a rule.
   Plain Node:   node tools/mutation-harden-ui.js        (about 1 minute)
   Exit code 0 = every mutation was caught. */
'use strict';
var fs = require('fs');
var path = require('path');
var cp = require('child_process');
var ROOT = path.join(__dirname, '..');

var MUTATIONS = [
  { name: 'mock gate removed: a locked person can use every route', file: 'tools/mock/auth.js',
    from: "if (c.user && c.user.must_change_password === true) throw new HttpErr(403,", to: "if (false) throw new HttpErr(403,", tests: ['harden-ui'] },
  { name: 'Store does not recognise the must_change_password code', file: 'js/store.js',
    from: "e.kind = code === MUST_CHANGE ? 'mustchange' : 'forbidden';", to: "e.kind = 'forbidden';", tests: ['harden-ui'] },
  { name: 'Store raises no mustchange event', file: 'js/store.js',
    from: "emit('mustchange', { error: e, path: path });", to: "", tests: ['harden-ui'] },
  { name: 'sign-in does not ask for the new password first', file: 'js/session.js',
    from: "return Store.session && Store.session.mustChange ? askNewPassword() : null;", to: "return null;", tests: ['harden-ui'] },
  { name: 'page reload does not ask for the new password first', file: 'js/session.js',
    from: "var must = Store.session && Store.session.mustChange ? askNewPassword() : Promise.resolve();", to: "var must = Promise.resolve();", tests: ['harden-ui'] },
  { name: 'dialog: Escape is no longer swallowed', file: 'js/session.js',
    from: "if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); return; }", to: "", tests: ['harden-ui'] },
  { name: 'dialog: the app behind it is not inert', file: 'js/session.js',
    from: "var app = $('app'); if (app) { app.setAttribute('inert', ''); app.setAttribute('aria-hidden', 'true'); }", to: "", tests: ['harden-ui'] },
  { name: 'dialog: Sign out leaves the sign-in button stuck', file: 'js/session.js',
    from: "if (quiet) { mcpDone = null; if (mcpCancel) { var c = mcpCancel; mcpCancel = null; c(); } }", to: "if (quiet) { mcpDone = null; }", tests: ['harden-ui'] },
  { name: 'the lock stays after a successful change (browser flag not reset)', file: 'js/store.js',
    from: "S.session.mustChange = d.must_change_password === true;", to: "S.session.mustChange = S.session.mustChange;", tests: ['harden-ui'] },
  { name: 'CSRF token written to web storage', file: 'js/store.js',
    from: "if (typeof d.csrf_token === 'string' && d.csrf_token) S.session.csrf = d.csrf_token;", to: "if (typeof d.csrf_token === 'string' && d.csrf_token) { S.session.csrf = d.csrf_token; root.localStorage.setItem('ms_csrf', d.csrf_token); }", tests: ['harden-ui'] },
  { name: 'an ended session no longer shows the one sentence', file: 'js/store.js',
    from: "e.sessionEnded = true; e.message = SESSION_ENDED;", to: "e.sessionEnded = true;", tests: ['harden-ui'] },
  { name: 'Company Profile open to everyone in server mode', file: 'js/app.js',
    from: "if (pg === 'profile') return _userCan('edit_profile');", to: "", tests: ['harden-ui'] },
  { name: 'Company Profile entries not hidden', file: 'js/app.js',
    from: "'pricelist','profile'].forEach(function(pg){", to: "'pricelist'].forEach(function(pg){", tests: ['harden-ui'] }
];

function run(testNames) {
  var failed = false;
  testNames.forEach(function (t) {
    var r = cp.spawnSync(process.execPath, [path.join(ROOT, 'tests', t + '.test.js')], { cwd: ROOT, encoding: 'utf8', timeout: 200000 });
    if (r.status !== 0) failed = true;
  });
  return failed;
}

var missed = [], caught = 0;
MUTATIONS.forEach(function (m) {
  var file = path.join(ROOT, m.file), orig = fs.readFileSync(file, 'utf8'), src = orig.replace(/\r\n/g, '\n');
  if (src.indexOf(m.from) < 0) { console.log('SKIP (pattern not found, the mutation list is out of date): ' + m.name); missed.push(m.name + ' [pattern not found]'); return; }
  try {
    fs.writeFileSync(file, src.replace(m.from, function () { return m.to; }));
    var failed = run(m.tests);
    console.log((failed ? 'caught   ' : 'MISSED   ') + m.name);
    if (failed) caught++; else missed.push(m.name);
  } finally { fs.writeFileSync(file, orig); }
});
console.log('\nmutation proof: ' + caught + ' caught, ' + missed.length + ' missed');
missed.forEach(function (x) { console.log('  MISSED ' + x); });
process.exit(missed.length ? 1 : 0);
