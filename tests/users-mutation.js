#!/usr/bin/env node
/* Mutation proof for the users / companies rules: each mutation breaks ONE rule (server mock or screen) and tests/users-ui.test.js must FAIL;
   the file is restored after every run.   node tests/users-mutation.js   (about 10 s per mutation) */
'use strict';
var fs = require('fs');
var cp = require('child_process');
var path = require('path');
var ROOT = path.join(__dirname, '..');

function swap(a, b) { return function (s) { if (s.indexOf(a) < 0) return null; return s.replace(a, function () { return b; }); }; }
var NL = '\n';
var muts = [
  ['1 last admin (trigger rule removed)', 'tools/mock/users.js', swap("return !users.some(function (x) { return x.id !== target.id && x.role === 'admin' && x.is_active; });", 'return false;')],
  ['2 self-demotion / self-deactivation (server rule removed)', 'tools/mock/users.js', swap('if (self && ((set.role', 'if (false && ((set.role')],
  ['3 role guard (GET users open to any signed-in user)', 'tools/mock/users.js', swap("route('GET', 'users', function (c) { needAdmin(c);", "route('GET', 'users', function (c) { api.needUser(c);")],
  ['3b role guard (company create open to managers)', 'tools/mock/companies.js', swap("openRoute('POST', 'companies', function (c) {" + NL + '    needAdmin(c);', "openRoute('POST', 'companies', function (c) {" + NL + '    needUser(c);')],
  ['3c role guard UI (serverAddUser without the permission check)', 'js/session.js', swap("if (!serverMode() || !_userCan('manage_users')) return;" + NL + '    scrubSecret();' + NL + '    var pw', 'if (!serverMode()) return;' + NL + '    scrubSecret();' + NL + '    var pw')],
  ['4 membership scoping (switch to any company)', 'tools/mock-api.js', swap("return !!c && (u.role === 'admin' || u.companies.indexOf(id) >= 0);", 'return !!c;')],
  ['4b membership scoping (company list shows all)', 'tools/mock-api.js', swap("filter(function (c) { return u.role === 'admin' ? true : u.companies.indexOf(c.id) >= 0; })", 'filter(function (c) { return true; })')],
  ['5 UI mirror: role select not locked for yourself', 'js/session.js', swap('var lockRole = self || sole;', 'var lockRole = false;')],
  ['6 password scrub on close removed', 'js/session.js', swap('    if (!scrubOnClose) return;' + NL + '    scrubOnClose = false;', '    return;')],
  ['7 CSRF token not renewed after change-password', 'js/session.js', swap('Store.session.csrf = r.csrf_token;', 'void 0;')],
  ['8 archived company writable (read-only guard removed)', 'tools/mock-api.js', swap("if (method !== 'GET' && method !== 'HEAD' && !mine.is_active) throw", 'if (false) throw')],
  ['9 permissions not refreshed after a switch', 'js/session.js', swap('return Store.switchCompany(cid).then(refreshPermissions).then(', 'return Store.switchCompany(cid).then(')]
];

var survived = 0;
muts.forEach(function (m) {
  var file = path.join(ROOT, m[1]);
  var orig = fs.readFileSync(file, 'utf8');
  var mutated = m[2](orig);
  if (mutated === null) { console.log('MUTATION NOT APPLICABLE (code changed?): ' + m[0]); survived++; return; }
  fs.writeFileSync(file, mutated);
  var out = '';
  try { out = cp.execSync('node tests/users-ui.test.js 2>&1', { cwd: ROOT, encoding: 'utf8', timeout: 200000 }); } catch (e) { out = String(e.stdout || ''); }
  finally { fs.writeFileSync(file, orig); }
  var line = (out.split('\n').filter(function (l) { return /passed/.test(l); })[0] || out.slice(0, 200)).trim();
  var killed = /FAILED/.test(line) || !/0 failed/.test(line);
  if (!killed) survived++;
  console.log((killed ? 'KILLED   ' : 'SURVIVED ') + m[0] + ' -> ' + line);
  out.split('\n').filter(function (l) { return /^  FAIL/.test(l); }).slice(0, 3).forEach(function (l) { console.log('           ' + l.slice(0, 140)); });
});
console.log(survived ? survived + ' mutation(s) NOT detected' : 'all ' + muts.length + ' mutations detected');
process.exit(survived ? 1 : 0);
