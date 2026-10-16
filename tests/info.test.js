'use strict';
/* Info icons: the pure part of js/info.js (key normalisation, page-scoped lookup) and a lint of every js/info-tips-*.js file
 * (keys are already normalised, tips are plain short sentences, no markup, no duplicate key with another text across the files).
 * The DOM part (icon next to a label, popover, keyboard) is checked in a real browser by the agents' coverage script (tools/info-coverage.js) when Chrome exists. */
var fs = require('fs'), path = require('path'), vm = require('vm');
var ROOT = path.join(__dirname, '..');
var pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }
function eq(a, b, m) { ok(JSON.stringify(a) === JSON.stringify(b), m + '  (got ' + JSON.stringify(a) + ', wanted ' + JSON.stringify(b) + ')'); }

var Info = require(path.join(ROOT, 'js', 'info.js'));
eq(Info.norm('  Markup %: '), 'markup %', 'trailing colon and spaces');
eq(Info.norm('GST Rate *'), 'gst rate', 'nbsp and a required star');
eq(Info.norm('*Name'), 'name', 'leading star');
eq(Info.norm(null), '', 'null');

var before = Info.count();
Info.add({ 'Unit Test Label:': 'A plain tip.', 'unitpage|Unit Test Label': 'The page tip.', 'bad': '', 'worse': 5 });
eq(Info.lookup('unit test label', ''), 'A plain tip.', 'plain key');
eq(Info.lookup('Unit test label *', 'unitpage'), 'The page tip.', 'the page prefix wins');
eq(Info.lookup('unit test label', 'otherpage'), 'A plain tip.', 'another page falls back to the plain key');
eq(Info.lookup('nothing here', 'x'), null, 'unknown text');
eq(Info.count() - before, 2, 'empty and non-string tips are ignored');
Info.add({ 'unit gst @ #%': 'Rate tip.' });
eq(Info.lookup('Unit GST @ 18%', ''), 'Rate tip.', 'numbers fall back to the # key');
eq(Info.lookup('Unit GST @ 5.5%', 'x'), 'Rate tip.', 'a decimal number too');
Info.add({ 'Unit Cost Label': 'Cost plus markup.', 'nocost|Unit Cost Label': 'The selling price.', 'nocost|unitpage|Unit Cost Label': 'The selling price on this page.' });
eq(Info.lookup('unit cost label', ''), 'Cost plus markup.', 'a role with cost reads the full tip');
eq(Info.lookup('unit cost label', '', true), 'The selling price.', 'a role without cost reads the nocost variant');
eq(Info.lookup('unit cost label', 'unitpage', true), 'The selling price on this page.', 'the page variant of the nocost tip wins');
eq(Info.lookup('unit test label', '', true), 'A plain tip.', 'no nocost variant: the plain tip');
delete Info._tips['unit cost label']; delete Info._tips['nocost|unit cost label']; delete Info._tips['nocost|unitpage|unit cost label'];
delete Info._tips['unit gst @ #%'];
delete Info._tips['unit test label']; delete Info._tips['unitpage|unit test label'];

// lint of the tip files (each registers through a fake Info that records the maps)
var files = fs.readdirSync(path.join(ROOT, 'js')).filter(function (f) { return /^info-tips-.+\.js$/.test(f); });
ok(files.length >= 3, 'the three tip files exist');
var seen = Object.create(null), total = 0;
files.forEach(function (f) {
  var maps = [];
  var ctx = { window: null, Info: { add: function (m) { maps.push(m); } } }; ctx.window = ctx; ctx.root = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f });
  maps.forEach(function (m) {
    Object.keys(m).forEach(function (k) {
      total++;
      var n = k.split('|').map(Info.norm).join('|'), tip = m[k];
      ok(n && n.length <= 80, f + ': key length ' + k);
      ok(typeof tip === 'string' && tip.trim().length >= 12 && tip.length <= 260, f + ': tip length for "' + k + '" (' + (tip || '').length + ')');
      ok(!/[<>]/.test(tip) && !/https?:\/\//i.test(tip), f + ': plain text only for "' + k + '"');
      ok(/[.?!)]$/.test(tip.trim()), f + ': "' + k + '" ends like a sentence');
      if (seen[n] && seen[n].tip !== tip) ok(false, 'key "' + n + '" has two different texts (' + seen[n].file + ' and ' + f + ')');
      seen[n] = { tip: tip, file: f };
    });
  });
});
console.log('info.test.js: ' + total + ' tips in ' + files.length + ' files, ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
