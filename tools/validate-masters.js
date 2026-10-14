#!/usr/bin/env node
/*
 * Box Estimator - master data validator (no dependencies, Node 14+).
 *
 *   node tools/validate-masters.js                 validate js/dev-seed.js (DEV_SEED)
 *   node tools/validate-masters.js data.json       validate a JSON file {brands, products, boms, prices}
 *   node tools/validate-masters.js seed.js         a .js file that sets window.DEV_SEED = {...}
 *
 * Prints a readable report. Exit code: 0 = no errors (warnings allowed),
 * 1 = at least one error, 2 = the file could not be loaded.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.resolve(__dirname, '..');
var validateMasters = require(path.join(ROOT, 'js', 'validate.js'));

function loadJs(file) {
  var sandbox = { window: {} };
  sandbox.self = sandbox.window;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file });
  if (!sandbox.window.DEV_SEED) throw new Error('file did not set window.DEV_SEED');
  return sandbox.window.DEV_SEED;
}

function load(file) {
  if (/\.json$/i.test(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  return loadJs(file);
}

function main() {
  var arg = process.argv[2];
  var file = arg ? path.resolve(process.cwd(), arg) : path.join(ROOT, 'js', 'dev-seed.js');
  var data;
  try { data = load(file); }
  catch (e) { console.error('Cannot load ' + file + ': ' + e.message); process.exit(2); }

  var r = validateMasters(data);
  var count = function (k) { return Array.isArray(data[k]) ? data[k].length : 0; };
  var items = (Array.isArray(data.boms) ? data.boms : []).reduce(function (s, b) { return s + (b && Array.isArray(b.items) ? b.items.length : 0); }, 0);
  console.log('File     : ' + path.relative(process.cwd(), file));
  console.log('Contents : ' + count('brands') + ' brands, ' + count('products') + ' products, ' +
    count('boms') + ' BOM templates (' + items + ' items), ' +
    Object.keys(data.prices && typeof data.prices === 'object' ? data.prices : {}).length + ' prices');
  console.log('');

  function section(title, list) {
    if (!list.length) return;
    console.log(title + ' (' + list.length + ')');
    list.forEach(function (x) { console.log('  ' + (x.path || '(root)') + ': ' + x.msg); });
    console.log('');
  }
  section('ERRORS', r.errors);
  section('WARNINGS', r.warnings);
  console.log(r.errors.length + ' error(s), ' + r.warnings.length + ' warning(s) - ' + (r.errors.length ? 'FAIL' : 'OK'));
  process.exit(r.errors.length ? 1 : 0);
}

main();
