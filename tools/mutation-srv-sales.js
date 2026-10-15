#!/usr/bin/env node
/* Mutation proof for the server-mode sales screens: each check is broken on purpose in a COPY of the file (the original is restored in a finally block),
   and tests/srv-sales.test.js (+ tests/mock-api-sales.test.js) must then FAIL. A check that nobody notices missing is not a check.
   Plain Node:   node tools/mutation-srv-sales.js        (about 1-2 minutes)
   Exit code 0 = every mutation was caught. */
'use strict';
var fs = require('fs');
var path = require('path');
var cp = require('child_process');
var ROOT = path.join(__dirname, '..');

var MUTATIONS = [
  { name: 'user sees no cost: the server answers a user with the cost parts', file: 'tools/mock/quotes.js',
    from: "var costRole = api.canCost(u), o = clone(q);", to: "var costRole = true, o = clone(q);", tests: ['srv-sales', 'mock-api-sales'] },
  { name: 'user sees no cost: the browser asks for the cost matrix price list as a user (client sends cost keys)', file: 'js/srv-sales.js',
    from: "  function canCost() { return typeof _canViewCost === 'function' && _canViewCost(); }", to: "  function canCost() { return true; }", tests: ['srv-sales'] },
  { name: 'ownership: a user may save any quote', file: 'tools/mock/quotes.js',
    from: "if (u.role === 'user' && q.created_by !== u.id) throw forbidden('You can only change quotes you created.');", to: "", tests: ['srv-sales', 'mock-api-sales'] },
  { name: 'lock: a quote with a live invoice can still be saved', file: 'tools/mock/quotes.js',
    from: "if (q.status === 'invoiced') throw conflict('This quote has an invoice. Void the invoice first, then edit the quote.');", to: "", tests: ['srv-sales', 'mock-api-sales'] },
  { name: 'void rules: payments no longer block the void of a quote', file: 'tools/mock/quotes.js',
    from: "if (chk.reason === 'paid') throw conflict(", to: "if (false) throw conflict(", tests: ['srv-sales', 'mock-api-sales'] },
  { name: 'number allocation: the server hands out the same number again', file: 'tools/mock/quotes.js',
    from: "      var n = SU.nextQuoteNo(counters.quoteBy[SU.prefixKey(set.quote_prefix)], flat, set.quote_prefix);\n      no = n.no;", to: "      no = 'Q-0001';", tests: ['srv-sales', 'mock-api-sales'] },
  { name: 'number allocation: the browser sends its own number for every new quote', file: 'js/srv-sales.js',
    from: "    var typed = SS.typedNo(); if (typed) body.qno = typed;", to: "    var typed = SS.typedNo() || 'Q-9999'; body.qno = typed;", tests: ['srv-sales'] }
];

function run(testNames) {
  var failed = false;
  testNames.forEach(function (t) {
    var r = cp.spawnSync(process.execPath, [path.join(ROOT, 'tests', t + '.test.js')], { cwd: ROOT, encoding: 'utf8', timeout: 280000 });
    if (r.status !== 0) failed = true;
  });
  return failed;
}

var missed = [], caught = 0;
MUTATIONS.filter(function (m) { return m.tests.length; }).forEach(function (m) {
  var file = path.join(ROOT, m.file), orig = fs.readFileSync(file, 'utf8'), src = orig.replace(/\r\n/g, '\n');
  if (src.indexOf(m.from) < 0) { console.log('SKIP (pattern not found, the mutation list is out of date): ' + m.name); missed.push(m.name + ' [pattern not found]'); return; }
  try {
    fs.writeFileSync(file, src.replace(m.from, m.to));
    var failed = run(m.tests);
    console.log((failed ? 'caught   ' : 'MISSED   ') + m.name);
    if (failed) caught++; else missed.push(m.name);
  } finally { fs.writeFileSync(file, orig); }
});
console.log('\nmutation proof: ' + caught + ' caught, ' + missed.length + ' missed');
missed.forEach(function (x) { console.log('  MISSED ' + x); });
process.exit(missed.length ? 1 : 0);
