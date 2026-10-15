#!/usr/bin/env node
/*
 * Generates db/tests/parity.sql from tests/fixtures/totals-fixtures.json (the fixtures that js/totals.js is checked
 * against in Node). The generator is shared with the other SQL test files: tools/gen-db-tests.js builds all of them
 * (prelude + part + epilog) and parity.sql from db/tests/src/parity.body.sql. This file only exists under the name
 * the plan uses.
 *
 *   node tools/gen-parity-sql.js            (re)write db/tests/*.sql
 *   node tools/gen-parity-sql.js --check    exit 1 when a generated file is out of date
 */
'use strict';
var r = require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, 'gen-db-tests.js')].concat(process.argv.slice(2)), { stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
