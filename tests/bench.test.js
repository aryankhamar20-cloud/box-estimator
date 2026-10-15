#!/usr/bin/env node
/* Performance guard for the masters pages (Q3-13a): 2,000 products x 30 brands and x 59 brands.
 *   node tests/bench.test.js        (the same builders as `node tools/bench-masters.js`, which prints the numbers)
 *
 * The limits are deliberately generous (a slow PC, several suites running at once): the target is "every page under 1 s, a search
 * under 300 ms"; the test only fails when something is slower than 2.5 s per page / 1.5 s per search, i.e. when a linear scan per
 * price key (the 22 s of the QA report) has come back.
 */
'use strict';
var bench = require('../tools/bench-masters.js');
var PAGE_LIMIT_MS = 2500, SEARCH_LIMIT_MS = 1500;      // target is 1 s / 300 ms; these are for slow, busy PCs
var failed = 0, passed = 0;
var results = bench.run({ products: 2000, brands: [30, 59] });
results.forEach(function (r) {
  r.rows.forEach(function (x) {
    if (x.kind === 'info') return;
    var limit = x.kind === 'search' ? SEARCH_LIMIT_MS : PAGE_LIMIT_MS, ok = x.ms <= limit;
    if (ok) passed++; else failed++;
    console.log('  ' + (ok ? 'ok  ' : 'FAIL') + ' ' + r.products + 'x' + r.brands + ' ' + x.name + ': ' + x.ms + ' ms (limit ' + limit + ')');
  });
});
/* the price-matrix page itself must stay small: at most ~150 rows of inputs, however many products there are */
results.forEach(function (r) {
  var page = r.rows.filter(function (x) { return x.name === 'Price Matrix page'; })[0];
  var ok = page && page.chars < 150 * (r.brands + 2) * 340;
  if (ok) passed++; else { failed++; console.log('  FAIL ' + r.brands + ' brands: Price Matrix page is ' + (page && page.chars) + ' characters'); }
});
console.log('\nbench.test.js: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
