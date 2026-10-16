#!/usr/bin/env node
/* Lists (and with --fix removes) the selectors of css/components.css and css/overrides.css whose class or id names appear in no js/*.js and no index.html.
 *   node tools/css-dead.js [--list] [--file css/components.css] [--fix] [--ranges 161-300,351-460]
 * A selector is "dead" when one of its class/id names is nowhere in the sources (word match). Classes built by string concatenation
 * (chbg-0..5) are kept by KEEP. --ranges limits --fix to rules that START on those line numbers (the owner's sections).
 * A rule with some dead selectors keeps the live ones; a rule with only dead selectors is removed; empty @media blocks are removed.
 * DEV TOOL, never shipped. */
'use strict';
var fs = require('fs'), path = require('path');
var ROOT = path.resolve(__dirname, '..');
var args = process.argv.slice(2);
var list = args.indexOf('--list') >= 0, fix = args.indexOf('--fix') >= 0;
var files = args.indexOf('--file') >= 0 ? [args[args.indexOf('--file') + 1]] : ['css/components.css', 'css/overrides.css'];
var ranges = (args.indexOf('--ranges') >= 0 ? args[args.indexOf('--ranges') + 1] : '').split(',').filter(Boolean).map(function (r) { var a = r.split('-'); return [+a[0], +a[1]]; });
function inRange(l) { return !ranges.length || ranges.some(function (r) { return l >= r[0] && l <= r[1]; }); }
var KEEP = /^chbg-/;   /* classes built by string concatenation */
var src = fs.readdirSync(path.join(ROOT, 'js')).filter(function (f) { return /\.js$/.test(f); }).map(function (f) { return fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'); }).join('\n') + '\n' + fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
var cache = {};
function used(name) {
  if (name in cache) return cache[name];
  var re = new RegExp('(^|[^A-Za-z0-9_-])' + name.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&') + '([^A-Za-z0-9_-]|$)');
  return (cache[name] = re.test(src));
}
function blank(t) { return t.replace(/\/\*[\s\S]*?\*\//g, function (m) { return m.replace(/[^\n]/g, ' '); }); }
var total = 0, dead = 0, out = [];
files.forEach(function (f) {
  var orig = fs.readFileSync(path.join(ROOT, f), 'utf8'), text = blank(orig), n = text.length;
  var edits = [];   /* {a, b, repl} on the original text */
  var line = 1, i = 0, start = 0, startLine = 1;
  function lineAt(pos) { return text.slice(0, pos).split('\n').length; }
  /* walk the text; at depth 0 or inside @media, a "{" ends a selector list */
  var stack = [];   /* positions of at-rule blocks: {open, selStart} */
  while (i < n) {
    var ch = text[i];
    if (ch === '{') {
      var sel = text.slice(start, i).trim();
      if (sel[0] === '@') { stack.push({ open: i, head: start }); i++; start = i; continue; }
      /* a style rule: find its closing brace */
      var d = 1, j = i + 1;
      while (j < n && d > 0) { if (text[j] === '{') d++; else if (text[j] === '}') d--; j++; }
      var lead = text.slice(start, i).match(/^\s*/)[0].length, ruleStart = start + lead, ruleLine = lineAt(ruleStart);
      var keep = [], drop = [];
      sel.split(',').forEach(function (one) {
        one = one.trim(); if (!one) return;
        total++;
        var names = (one.match(/\.[A-Za-z_][\w-]*|#[A-Za-z_][\w-]*/g) || []).map(function (x) { return x.slice(1); });
        var miss = names.filter(function (nm) { return !used(nm) && !KEEP.test(nm); });
        if (miss.length) { dead++; drop.push(one); out.push(f + ':' + ruleLine + '  ' + one.slice(0, 110) + '   [missing: ' + miss.join(', ') + ']'); }
        else keep.push(one);
      });
      if (drop.length && inRange(ruleLine)) {
        var block = orig.slice(i, j);
        edits.push({ a: ruleStart, b: j, repl: keep.length ? keep.join(', ') + ' ' + block : '' });
      }
      i = j; start = i; continue;
    }
    if (ch === '}') { if (stack.length) stack.pop(); i++; start = i; continue; }
    if (ch === ';' && text.slice(start, i).trim()[0] === '@') { i++; start = i; continue; }
    i++;
  }
  if (fix && edits.length) {
    var res = orig;
    edits.sort(function (x, y) { return y.a - x.a; }).forEach(function (e) { res = res.slice(0, e.a) + e.repl + res.slice(e.b); });
    for (var pass = 0; pass < 3; pass++) res = res.replace(/@media[^{]*\{\s*\}[ \t]*\n?/g, '');
    res = res.replace(/\n[ \t]*\n([ \t]*\n)+/g, '\n\n');
    fs.writeFileSync(path.join(ROOT, f), res);
    console.log('fixed ' + f + ': ' + edits.length + ' rules edited or removed');
  }
});
if (list) console.log(out.join('\n'));
console.log('selectors: ' + total + '   with a class/id that no js or html uses: ' + dead);
