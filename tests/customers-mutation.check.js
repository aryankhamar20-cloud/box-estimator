#!/usr/bin/env node
/* Mutation proof for the customers suite (CEO rule: a check must be SEEN failing when it is removed).
     node tests/customers-mutation.check.js
   For each mutation: one guard is cut out of the mock API or of the screens, tests/customers-server.test.js runs, and it must FAIL on the named test;
   the file is restored afterwards (also on a crash). Exit 0 only when every mutation was caught. Not named *.test.js: it is a checker, run on demand. */
'use strict';
var fs = require('fs');
var path = require('path');
var cp = require('child_process');
var ROOT = path.join(__dirname, '..');
var MOCK = path.join(ROOT, 'tools', 'mock', 'customers.js');
var SCREEN = path.join(ROOT, 'js', 'customers.js');
var SRV = path.join(ROOT, 'js', 'srv-customers.js');

var MUTATIONS = [
  { name: 'role guard (server): a user may edit anybody\'s customer', file: MOCK, from: "if (u.role === 'user' && r.created_by !== u.id) throw forbidden('You can edit only customers you added.');", to: '', expect: 'roles: a manager cannot delete' },
  { name: 'role guard (screen): a user gets an editable form for somebody else\'s customer', file: SCREEN, from: 'return !!c.createdBy && String(c.createdBy) === _meId(); }', to: 'return true; }', expect: 'user: adds a customer' },
  { name: 'role guard (server): a manager may delete a customer', file: MOCK, from: "route('DELETE', 'customers/{id}', function (c, p) {\n    needAdmin(c);", to: "route('DELETE', 'customers/{id}', function (c, p) {\n    needMgr(c);", expect: 'roles: a manager cannot delete' },
  { name: 'delete with quotes: the server deletes a customer that has quotes', file: MOCK, from: 'if (n > 0) throw new api.HttpErr(409,', to: 'if (n > 99999) throw new api.HttpErr(409,', expect: 'delete: only an admin' },
  { name: 'delete with quotes (screen): the page does not stop at a known quote count', file: SCREEN, from: 'if (_qN(c) > 0) { _srvCannotDelete(c, _qN(c)); return; }', to: '', expect: 'delete: only an admin' },
  { name: 'document type: the server accepts any bytes', file: MOCK, from: "if (!kind) throw bad('Only pdf, png, jpg, webp files are accepted');", to: "if (!kind) kind = { mime: 'image/png', ext: 'png' };", expect: 'documents refused' },
  { name: 'document type: the server accepts a script inside an image', file: MOCK, from: "if (/<\\s*(script|html|iframe)|<\\?php/i.test(b.toString('latin1'))) throw bad('The image file contains script text and is not accepted');", to: '', expect: 'documents refused' },
  { name: 'document type (screen): the form sends files whose first bytes are not a PDF / image', file: SRV, from: "return mime ? { ok: true, mime: mime } : { ok: false,", to: "return true ? { ok: true, mime: mime } : { ok: false,", expect: 'documents refused' },
  { name: 'lock: the server ignores expected_updated_at', file: MOCK, from: '    checkLock(r, c.body);\n    var f = custFields(c, c.body, r);', to: '    var f = custFields(c, c.body, r);', expect: 'stale (409): two editors' },
  { name: 'lock (screen): the form does not send the lock it was opened with', file: SRV, from: "body.id = orig.id; body._v = orig._v || orig.updated_at;", to: "body.id = orig.id;", expect: 'edit: only changed fields' }
];

var failures = 0;
MUTATIONS.forEach(function (m) {
  var original = fs.readFileSync(m.file, 'utf8');
  if (original.indexOf(m.from) < 0) { console.log('NOT APPLICABLE  ' + m.name + '  (the text to cut was not found: update this checker)'); failures++; return; }
  try {
    fs.writeFileSync(m.file, original.replace(m.from, function () { return m.to; }));
    var r = cp.spawnSync(process.execPath, [path.join(ROOT, 'tests', 'customers-server.test.js')], { encoding: 'utf8', timeout: 240000 });
    var out = (r.stdout || '') + (r.stderr || '');
    var caught = r.status !== 0 && out.indexOf('FAIL ' + m.expect) >= 0;
    console.log((caught ? 'caught     ' : 'NOT CAUGHT ') + m.name + (caught ? '' : '\n' + out.split('\n').slice(0, 6).join('\n')));
    if (!caught) failures++;
  } finally { fs.writeFileSync(m.file, original); }
});
console.log(failures ? failures + ' mutation(s) not caught' : 'all ' + MUTATIONS.length + ' mutations caught');
process.exit(failures ? 1 : 0);
