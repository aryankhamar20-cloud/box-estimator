#!/usr/bin/env node
/*
 * Prints the CSP hash source ('sha256-...') of every inline <script> in index.html,
 * so the CSP in deploy/nginx-security-headers.conf can allow the theme bootstrap
 * without 'unsafe-inline'. Re-run after ANY edit of that script (even a space).
 *
 *   node tools/csp-hash.js [path/to/index.html]
 */
'use strict';
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');

var file = path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
var html = fs.readFileSync(file, 'utf8');
var re = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi, m, n = 0;
while ((m = re.exec(html))) {
  if (/\btype\s*=\s*["'](?!text\/javascript|module)/i.test(m[1])) continue;   /* data blocks are not executed */
  n++;
  var h = crypto.createHash('sha256').update(m[2], 'utf8').digest('base64');
  var line = html.slice(0, m.index).split('\n').length;
  console.log("'sha256-" + h + "'   (inline script #" + n + ", index.html line " + line + ", " + m[2].length + " chars)");
}
if (!n) console.log('no inline scripts found - script-src needs no hash');
