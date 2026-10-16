#!/usr/bin/env node
/* Renames legacy class names to the shared package names inside STATIC class="..." attributes of the given js files (dev tool, used for the CSS-B slice).
 *   node tools/css-rename-classes.js js/app.js [js/other.js ...]            dry run: prints what would change
 *   node tools/css-rename-classes.js --write js/app.js                      writes the files
 * Mapping (first token decides):  sm -> btn btn-secondary (bT/bG dropped, bR kept: red text, no package class)   bA -> btn btn-primary
 *   tag tT|tR|tA|tB -> badge badge-success|danger|primary|info   plain tag -> badge badge-secondary tx-cap   badge-neu|ok|A -> badge-secondary|success|primary
 *   notice [err|warn|ok] -> alert alert-danger|warning|success (plain: alert-info)   card p4 -> o_card
 * Class values that are built in code (they contain a quote or a plus sign) are NOT touched: they are listed so they can be changed by hand.
 * It does not know about tests, CSS hooks (shell.css keys on .bA inside .tbar-acts) or ids that other files reset (exp-status): review the diff. */
'use strict';
var fs = require('fs');
var write = process.argv.indexOf('--write') >= 0;
var files = process.argv.slice(2).filter(function (a) { return a.slice(0, 2) !== '--'; });
var TAGMAP = { tT: 'badge-success', tR: 'badge-danger', tA: 'badge-primary', tB: 'badge-info' };
function map(v) {
  var t = v.split(/\s+/).filter(Boolean), f = t[0], rest;
  if (f === 'sm' || f === 'bA') {
    rest = t.filter(function (x) { return ['sm', 'bA', 'bT', 'bG'].indexOf(x) < 0; });
    return ['btn', t.indexOf('bA') >= 0 ? 'btn-primary' : 'btn-secondary'].concat(rest).join(' ');
  }
  if (f === 'tag') {
    var cols = t.filter(function (x) { return TAGMAP[x]; });
    rest = t.filter(function (x) { return x !== 'tag' && !TAGMAP[x]; });
    return cols.length ? ['badge', TAGMAP[cols[0]]].concat(rest).join(' ') : ['badge', 'badge-secondary', 'tx-cap'].concat(rest).join(' ');
  }
  if (f === 'badge' && /\bbadge-(neu|ok|A)\b/.test(v)) return t.map(function (x) { return x === 'badge-neu' ? 'badge-secondary' : x === 'badge-ok' ? 'badge-success' : x === 'badge-A' ? 'badge-primary' : x; }).join(' ');
  if (f === 'notice') {
    rest = t.filter(function (x) { return ['notice', 'err', 'warn', 'ok'].indexOf(x) < 0; });
    return ['alert', t.indexOf('err') >= 0 ? 'alert-danger' : t.indexOf('warn') >= 0 ? 'alert-warning' : t.indexOf('ok') >= 0 ? 'alert-success' : 'alert-info'].concat(rest).join(' ');
  }
  if (t.indexOf('card') >= 0 && t.indexOf('p4') >= 0 && t.length <= 3) return t.filter(function (x) { return x !== 'card' && x !== 'p4'; }).concat(['o_card']).join(' ');
  return null;
}
files.forEach(function (f) {
  var s = fs.readFileSync(f, 'utf8'), n = 0, dyn = [];
  var lines = s.split('\n').map(function (line, i) {
    return line.replace(/class="([^"]*)"/g, function (all, v) {
      if (/['+$]/.test(v)) { if (/\b(sm|bA|tag|badge-neu|badge-ok|badge-A|notice|p4)\b/.test(v)) dyn.push((i + 1) + ': ' + all.slice(0, 90)); return all; }
      var r = map(v); if (r == null || r === v) return all;
      n++; if (!write) console.log(f + ':' + (i + 1) + '  ' + v + '  ->  ' + r);
      return 'class="' + r + '"';
    });
  });
  if (write) fs.writeFileSync(f, lines.join('\n'));
  console.log(f + ': ' + n + (write ? ' renamed' : ' would be renamed') + '; ' + dyn.length + ' built-in-code values left for hand work');
  dyn.forEach(function (d) { console.log('   by hand  ' + d); });
});
