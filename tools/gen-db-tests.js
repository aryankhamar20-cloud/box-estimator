#!/usr/bin/env node
/*
 * Builds the self-contained SQL test files db/tests/*.sql
 *   = db/tests/src/_prelude.sql + db/tests/src/NN_name.sql + db/tests/src/_epilog.sql
 * and db/tests/parity.sql (prelude + generated body from tests/fixtures/totals-fixtures.json + epilog).
 *
 *   node tools/gen-db-tests.js          write the files
 *   node tools/gen-db-tests.js --check  exit 1 when a generated file is out of date (used by CI / the lint)
 */
'use strict';
var fs = require('fs'), path = require('path');
var root = path.join(__dirname, '..');
var src = path.join(root, 'db', 'tests', 'src'), out = path.join(root, 'db', 'tests');
var check = process.argv.indexOf('--check') >= 0;

function rd(p) { return fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n'); }
var prelude = rd(path.join(src, '_prelude.sql')), epilog = rd(path.join(src, '_epilog.sql'));

function assemble(name, body) {
  return prelude + '\n' + body.replace(/\s+$/, '') + '\n' + epilog.replace('@@NAME@@', name);
}

/* ---- parity body: loads the fixtures and compares estimator.compute_quote with the numbers of js/totals.js ---- */
function parityBody() {
  var fx = JSON.parse(rd(path.join(root, 'tests', 'fixtures', 'totals-fixtures.json')));
  var json = JSON.stringify(fx.fixtures);
  if (json.indexOf('$fx$') >= 0) throw new Error('fixture text contains the dollar-quote tag');
  var body = fs.readFileSync(path.join(src, 'parity.body.sql'), 'utf8').replace(/\r\n/g, '\n');
  return body.replace('@@FIXTURES@@', '$fx$' + json + '$fx$').replace('@@COUNT@@', String(fx.fixtures.length));
}

var jobs = [];
fs.readdirSync(src).sort().forEach(function (f) {
  if (!/^\d\d_.*\.sql$/.test(f)) return;
  jobs.push([f, assemble(f.replace(/\.sql$/, ''), rd(path.join(src, f)))]);
});
if (fs.existsSync(path.join(root, 'tests', 'fixtures', 'totals-fixtures.json')) && fs.existsSync(path.join(src, 'parity.body.sql'))) jobs.push(['parity.sql', assemble('parity', parityBody())]);

var stale = 0;
jobs.forEach(function (j) {
  var p = path.join(out, j[0]);
  if (check) {
    var cur = fs.existsSync(p) ? rd(p) : '';
    if (cur !== j[1]) { stale++; console.log('OUT OF DATE  db/tests/' + j[0]); }
  } else {
    fs.writeFileSync(p, j[1], { encoding: 'utf8' });
    console.log('wrote db/tests/' + j[0] + ' (' + j[1].split('\n').length + ' lines)');
  }
});
if (check) { console.log(stale ? stale + ' generated test file(s) out of date: run node tools/gen-db-tests.js' : 'db/tests generated files are current'); process.exit(stale ? 1 : 0); }
