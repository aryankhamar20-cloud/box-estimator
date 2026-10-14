#!/usr/bin/env node
/*
 * Box Estimator - cache busting (no dependencies, Node 14+).
 *
 *   node tools/stamp-assets.js          rewrite ?v=<hash> on every local css/js link in index.html
 *   node tools/stamp-assets.js --check  exit 1 if any ?v= is missing or stale (no files written)
 *
 * The hash is the first 8 hex chars of the SHA-1 of the file content, so the query string only
 * changes when the file changes. Run it after editing css/*.css or js/*.js and before deploy.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');

var ROOT = path.resolve(__dirname, '..');
var HTML = path.join(ROOT, 'index.html');
var check = process.argv.indexOf('--check') >= 0;

function hash(file) {
  return crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 8);
}

var html = fs.readFileSync(HTML, 'utf8');
var stale = [];
var out = html.replace(/(<(?:link|script)\b[^>]*?\b(?:href|src)=")((?:css|js)\/[^"?#]+)(?:\?v=[^"]*)?(")/g, function (all, pre, rel, post) {
  var file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) { stale.push(rel + ' (file missing)'); return all; }
  var want = rel + '?v=' + hash(file);
  if (all !== pre + want + post) stale.push(rel);
  return pre + want + post;
});

if (check) {
  if (stale.length) { console.error('stamp-assets: stale or missing ?v= on: ' + stale.join(', ')); process.exit(1); }
  console.log('stamp-assets: all asset versions are current');
} else {
  if (out !== html) fs.writeFileSync(HTML, out);
  console.log('stamp-assets: ' + (stale.length ? 'updated ' + stale.length + ' link(s)' : 'nothing to change'));
}
