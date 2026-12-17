#!/usr/bin/env node
/* BOM library ("From past quotes"): grouping, template matching, product lookup, the screen (role gate, escaping, save as template,
 * duplicate refusal), and GET quotes/library/boms in the mock API and in the real PHP route (against the fake database of tests/php).
 *   node tests/bom-library.test.js        (plain Node; the PHP part is skipped, and says so, when php is not installed) */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var cp = require('child_process');
var E = require('./lib-env.js');
var M = require('./lib-mock.js');
var ROOT = path.join(__dirname, '..');
function read(p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }
var B = require('../js/bom-library.js');

var passed = 0, failed = 0, tests = [];
function t(name, fn) { tests.push({ name: name, fn: fn }); }

function L(pid, bid, qty) { return { pid: pid, bid: bid, qty: qty }; }

t('group: identical product + brand + qty sets are one, whatever the row order or a split row', function () {
  var g = B.group([
    { qno: 'Q1', date: '2026-01-05', name: 'DCDB A', items: [L(1, 1, 2), L(2, 1, 1)] },
    { qno: 'Q2', date: '2026-03-09', name: 'dcdb a', items: [L(2, '1', 1), L('1', 1, 1), L(1, 1, 1)] },
    { qno: 'Q3', date: '2026-02-01', name: 'Other', items: [L(1, 1, 3), L(2, 1, 1)] },
    { qno: 'Q4', date: '2026-02-01', name: 'Empty', items: [] }
  ], [{ n: 'Only template', items: [L(9, 9, 1)] }, { n: 'Same as Q1', items: [L(1, 1, 2), L(2, 1, 1)] }]);
  assert.strictEqual(g.length, 3);
  assert.deepStrictEqual([g[0].times, g[0].last, g[0].lines.length, g[0].names, g[0].templates], [2, '2026-03-09', 2, ['DCDB A'], ['Same as Q1']]);
  assert.deepStrictEqual([g[2].times, g[2].names, g[2].templates], [0, ['Only template'], ['Only template']]);
});

t('match: exact, near (80% of the lines or the same products), none', function () {
  var base = B.normLines([L(1, 1, 1), L(2, 1, 1), L(3, 1, 1), L(4, 1, 1)]);
  var five = B.normLines([L(1, 1, 1), L(2, 1, 1), L(3, 1, 1), L(4, 1, 1), L(5, 1, 1)]);
  assert.deepStrictEqual(B.match(base, [{ n: 'X', items: base }]), { type: 'exact', name: 'X' });
  assert.strictEqual(B.match(five, [{ n: 'four of five', items: base }]).type, 'near');
  assert.strictEqual(B.match(base, [{ n: 'other brand and qty', items: [L(1, 2, 5), L(2, 2, 1), L(3, 2, 1), L(4, 2, 1)] }]).type, 'near');
  assert.strictEqual(B.match(base, [{ n: 'far', items: [L(1, 1, 1), L(9, 1, 1)] }]).type, 'none');
});

t('product lookup: the BOMs of a product and its typical quantity (weighted by times used)', function () {
  var g = B.group([
    { qno: 'Q1', date: '2026-01-01', name: 'A', items: [L(1, 1, 4), L(2, 1, 1)] },
    { qno: 'Q2', date: '2026-01-02', name: 'A', items: [L(1, 1, 4), L(2, 1, 1)] },
    { qno: 'Q3', date: '2026-01-03', name: 'B', items: [L(1, 2, 2)] },
    { qno: 'Q4', date: '2026-01-03', name: 'C', items: [L(3, 1, 7)] }], []);
  var u = B.productUse(g, 1);
  assert.deepStrictEqual([u.rows.length, u.times, u.typical, u.min, u.max], [2, 3, 4, 2, 4]);
});

t('local quotes: void quotes are left out, an old one-box quote is read too', function () {
  var b = B.fromLocal([{ qno: 'a', status: 'void', boms: [{ name: 'v', items: [L(1, 1, 1)] }] }, { qno: 'b', date: '2026-01-01', title: 'Old', items: [L(1, 1, 1)] }]);
  assert.deepStrictEqual(b.map(function (x) { return [x.qno, x.name]; }), [['b', 'Old']]);
});

/* ── the screen ─────────────────────────────────────────────────── */
var HOSTILE = '"><img src=x onerror=alert(1)>';
function makeScreen() {
  var env = E.makeEnv({
    app: ['rowActions', 'tmplItemFromQuoteItem', 'effRate', 'bomCostOf'],
    stubs: ["var mTab = 'boms', bomSearch = ''; var CAN = true; _userCan = function () { return CAN; };",
      "function svgIcon() { return ''; }"].join('\n'),
    after: read('js/bom-library.js')
  });
  env.reset();
  env.run('var H = ' + JSON.stringify(HOSTILE) + ';' +
    "DB.brands = [{ id: 'b1', n: H, on: true }]; DB.products = [{ id: 'p1', n: H, unit: H, size: H, on: true }, { id: 'p2', n: 'Cable', unit: 'm', on: true }];" +
    "DB.prices = { b1_p1: 4321, b1_p2: 10 };" +
    "DB.quotes = [{ id: 'q1', qno: H, date: '2026-02-03', status: 'sent', boms: [{ name: H, items: [{ pid: 'p1', bid: 'b1', qty: 2, rate: 9999, cr: 8888 }, { pid: 'p2', bid: 'b1', qty: 5, rate: 10 }] }] }];");
  return env;
}
function inert(html) { assert.ok(html.indexOf('<img') < 0, 'hostile text became markup: ' + html.slice(html.indexOf('<img') - 80, html.indexOf('<img') + 40)); }
function noMoney(html) { assert.ok(!/₹|4321|9999|8888/.test(html), 'a price or cost is on the screen'); }

t('screen: button and view for admin / manager only, inside rMBoms()', function () {
  var env = makeScreen();
  assert.ok(env.run('rMBoms()').indexOf('From past quotes') >= 0);
  env.run('blOpen()');
  var html = env.run('rMBoms()');
  assert.ok(html.indexOf('Back to BOMs') >= 0 && html.indexOf('Save BOM') >= 0);
  env.run('CAN = false');
  var hidden = env.run('rMBoms()');
  assert.ok(hidden.indexOf('From past quotes') < 0 && hidden.indexOf('bl-page') < 0);
});

t('screen: list, opened lines and product lookup are inert with hostile names and show no money', function () {
  var env = makeScreen();
  env.run('blOpen()');
  var list = env.run('BomLib.page()');
  env.run('var __pop = ""; openDlg = function (title, body) { __pop = body; }; blToggle(0)');
  var open = env.run('__pop');
  assert.ok(open.indexOf('bl-sub') >= 0 && open.indexOf('Cable') >= 0, 'the lines open in a popup');
  assert.ok(env.run('BomLib.page()').indexOf('bom-subrow') < 0, 'nothing drops down in the list');
  env.run("blView('product')");
  var pick = env.run('BomLib.page()');
  env.run("blProduct('p1')");
  var use = env.run('BomLib.page()');
  assert.ok(/Typical quantity <b>2 /.test(use));
  [list, open, pick, use].forEach(function (h) { inert(h); noMoney(h); });
});

t('save as template: the existing dialog, no old or typed rate in the template; the same lines are then refused', function () {
  var env = makeScreen();
  env.run('blOpen(); BomLib.page(); blSave(0)');
  assert.strictEqual(env.dlg().title, 'Save BOM');
  inert(env.dlg().body);
  env.getEl('st-n').value = 'From history'; env.getEl('st-cat').value = 'Custom'; env.getEl('st-sp').value = '';
  env.run('moOk()');
  var boms = env.db().boms;
  assert.strictEqual(boms.length, 1);
  assert.deepStrictEqual(boms[0].items, [{ pid: 'p1', bid: 'b1', qty: 2 }, { pid: 'p2', bid: 'b1', qty: 5 }]);
  assert.ok(env.run('BomLib.page()').indexOf('Save BOM') < 0, 'no button once a template has these lines');
  env.run('blSave(0)');
  assert.strictEqual(env.dlg(), null);
  assert.ok(/already has exactly these lines/.test(env.toasts[env.toasts.length - 1]));
  assert.strictEqual(env.db().boms.length, 1);
});

t('save as template: the wizard call without arguments still takes the open estimate box', function () {
  var env = makeScreen();
  env.run("activeBOM = function () { return { name: 'Open box', items: [{ pid: 'p2', bid: 'b1', qty: 1, rate: 10 }] }; }; saveBomAsTemplate()");
  assert.ok(env.dlg().body.indexOf('Open box') >= 0);
});

/* ── the endpoint: mock ─────────────────────────────────────────── */
t('mock GET quotes/library/boms: user 403, signed out 401, manager gets the lines without money, one company only', function () {
  var srv, m;
  return M.startMock().then(function (s) {
    srv = s;
    return M.makeClient(srv.url).req('GET', 'quotes/library/boms');
  }).then(function (r) {
    assert.strictEqual(r.status, 401);
    return M.login(srv.url, 'user');
  }).then(function (u) { return u.req('GET', 'quotes/library/boms'); }).then(function (r) {
    assert.strictEqual(r.status, 403);
    return M.login(srv.url, 'manager');
  }).then(function (c) {
    m = c;
    return m.req('POST', 'quotes', { quote: { title: 'T', customer_name: 'X', boms: [{ name: 'Box 1', qty: 2, items: [{ product_id: 1, brand_id: 1, qty: 3 }] }] } });
  }).then(function (r) {
    assert.strictEqual(r.status, 201, r.text);
    return m.req('GET', 'quotes/library/boms');
  }).then(function (r) {
    assert.strictEqual(r.status, 200, r.text);
    var b = r.body.boms.filter(function (x) { return x.name === 'Box 1'; })[0];
    assert.deepStrictEqual([b.boxes, b.items.length, b.items[0].qty], [2, 1, 3]);
    assert.ok(!/cost|unit_sell|amount|rate|markup|payable/.test(r.text), r.text);
    return m.req('GET', 'bootstrap').then(function (boot) {
      var other = boot.body.companies.companies.filter(function (c) { return String(c.id) !== String(boot.body.active_company_id) && c.is_active !== false; })[0];
      assert.ok(other, 'the mock manager needs a second company to prove isolation');
      return m.req('POST', 'companies/switch', { company_id: other.id }).then(function (sw) {
        assert.strictEqual(sw.status, 200, sw.text); m.setCompany(other.id);
        return m.req('GET', 'quotes/library/boms');
      }).then(function (o) { assert.strictEqual(o.status, 200, o.text); assert.ok(o.text.indexOf('Box 1') < 0, 'another company sees the quote'); });
    });
  }).then(function () { return srv.close(); }, function (e) { if (srv) srv.close(); throw e; });
});

/* ── the endpoint: the real PHP route behind the real router, session and guard ── */
var PHP_CASE = [
  "<?php",
  "declare(strict_types=1);",
  "$root = $argv[1];",
  "foreach (['Harness', 'Routes', 'Samples'] as $f) { require $root . '/tests/php/lib/' . $f . '.php'; }",
  "function need(bool $c, string $m): void { if (!$c) { throw new RuntimeException($m); } }",
  "$code = 1;",
  "try {",
  "    Env::start(realpath($root . '/api'));",
  "    Env::reset();",
  "    $q = static fn (int $id, int $co, string $st) => ['id' => $id, 'company_id' => $co, 'qno' => 'Q-' . $id, 'status' => $st, 'quote_date' => '2026-05-0' . ($id % 9 + 1), 'payable' => 987654];",
  "    $b = static fn (int $id, int $co, int $quote, string $name) => ['id' => $id, 'company_id' => $co, 'quote_id' => $quote, 'line_no' => 1, 'name' => $name, 'qty' => 2, 'unit_sell' => 987654];",
  "    $i = static fn (int $id, int $co, int $quote, int $bom) => ['id' => $id, 'company_id' => $co, 'quote_id' => $quote, 'quote_bom_id' => $bom, 'line_no' => 1, 'product_id' => 1, 'brand_id' => 1, 'product_name' => 'MCB', 'brand_name' => 'B', 'unit' => 'Nos', 'qty' => 4, 'unit_sell' => 987654, 'amount' => 987654];",
  "    Env::ctl('seed', ['tables' => ['quotes' => [$q(1, 1, 'sent'), $q(2, 1, 'void'), $q(3, 2, 'sent')],",
  "        'quote_boms' => [$b(1, 1, 1, 'Alpha box'), $b(2, 1, 2, 'Void box'), $b(3, 2, 3, 'Beta box')],",
  "        'quote_items' => [$i(1, 1, 1, 1), $i(2, 1, 2, 2), $i(3, 2, 3, 3)]]]);",
  "    need(Env::anon()->get('quotes/library/boms')->status === 401, 'signed out must be 401');",
  "    need(Env::as('user')->get('quotes/library/boms')->status === 403, 'role user must be 403');",
  "    foreach (['admin', 'manager'] as $who) {",
  "        Env::clearLog();",
  "        $c = Env::as($who);",
  "        $r = $c->get('quotes/library/boms');",
  "        need($r->status === 200, \"$who: HTTP {$r->status} {$r->raw}\");",
  "        need(str_contains($r->raw, 'Alpha box'), 'own box missing: ' . $r->raw);",
  "        need(!str_contains($r->raw, 'Beta box'), 'another company leaked');",
  "        need(!str_contains($r->raw, 'Void box'), 'a void quote is listed');",
  "        need(!preg_match('/987654|cost|unit_sell|amount|payable/', $r->raw), 'money in the answer: ' . $r->raw);",
  "        need(!preg_match('/quote_item_costs|quote_costs|quote_bom_costs/', json_encode(Env::dataLog())), 'a cost table was read');",
  "    }",
  "    echo \"PHP-OK\\n\";",
  "    $code = 0;",
  "} catch (Throwable $e) { echo 'PHP-FAIL ' . $e->getMessage() . \"\\n\"; } finally { Env::stop(); }",
  "exit($code);"
].join('\n');

t('PHP route: registered; 401 / 403; admin and manager only; own company; void left out; no money', function () {
  assert.ok(/'bom-library'/.test(read('api/index.php')), 'route file is not registered in api/index.php');
  var has = cp.spawnSync('php', ['-v'], { encoding: 'utf8' });
  if (has.status !== 0) { console.log('       (php not found: the live PHP part was skipped)'); return; }
  /* the case is piped to php: no temporary file to write or clean up */
  var r = cp.spawnSync('php', ['--', ROOT.replace(/\\/g, '/')], { input: PHP_CASE, encoding: 'utf8', timeout: 90000 });
  assert.ok(r.status === 0 && /PHP-OK/.test(r.stdout), 'php: ' + String((r.stdout || '') + (r.stderr || '')).split(String.fromCharCode(10)).join(' ').slice(-600));
});

(function next(i) {
  if (i === tests.length) { console.log('\n' + passed + ' passed, ' + failed + ' failed'); process.exit(failed ? 1 : 0); }
  var x = tests[i];
  Promise.resolve().then(x.fn).then(function () { passed++; console.log('  ok   ' + x.name); },
    function (e) { failed++; console.log('  FAIL ' + x.name + '\n       ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n       ')); }
  ).then(function () { next(i + 1); });
})(0);
