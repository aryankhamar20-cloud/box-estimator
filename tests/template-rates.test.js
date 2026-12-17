#!/usr/bin/env node
/* Template price semantics (Q1-2, Q3-3, Q3-13c), Refresh prices, dirty signature, undo of typed values, Markup Optimizer.
 *   node tests/template-rates.test.js        (plain Node, no dependencies)
 *
 * The real functions of js/app.js run in a vm context (tests/lib-env.js):
 *   a template item's `rate` is an override ONLY with fixedRate:true; otherwise the price matrix decides and the stored rate is
 *   only a fallback while the matrix has no price for that brand + product.
 */
'use strict';
var assert = require('assert');
var E = require('./lib-env.js');
var U = require('../js/store-utils.js');

var passed = 0, failed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack || e).toString().split('\n').slice(0, 5).join('\n       ')); }
}

var env = E.makeEnv({
  app: ['effRate', 'tmplSource', 'itemFromTmpl', 'tmplItemFromQuoteItem', '_refreshPlan', 'refreshPrices', 'applyRefreshPrices', 'bomsForTotals', 'totalsOpts', 'calcQuoteTotals',
        'bomCostOf', 'moCalc', 'moOwnMarkupNote', 'showMarginOptimizer', 'updateMO', 'bldSnap', 'bldSnapDebounced', 'bldUndo', 'bldRedo', '_refreshUndoUI', '_bldSig',
        'setCharge', 'setGst', 'setDiscount', 'setDiscType'],
  lines: ['var _undoStack', 'var _redoStack', 'var _snapDebounce', 'var _snapWindowOpen'],
  stubs: 'function updSum() {} function autoSaveSchedule() {} var _moStart = 0, _moTouched = false;'
});
function setup() {
  env.reset();
  env.run("DB.brands=[{id:'b1',n:'A',cat:'Primary',on:1},{id:'b2',n:'B',cat:'Primary',on:1}]; DB.products=[{id:'p1',n:'MCB',cat:'AC',unit:'Nos',on:1},{id:'p2',n:'SPD',cat:'AC',unit:'Nos',on:1},{id:'p3',n:'Box',cat:'AC',unit:'Nos',on:1}]; DB.product_cats=['AC'];" +
    " DB.prices={b1_p1:100,b1_p2:200,b2_p1:90}; DB.boms=[]; _undoStack=[]; _redoStack=[]; _snapWindowOpen=false; BLD={};");
}
function last() { return env.toasts[env.toasts.length - 1]; }

console.log('template rate semantics');
t('tmplRate: a rate without fixedRate never overrides the matrix; fixedRate does; the stored rate is a fallback only', function () {
  setup();
  assert.strictEqual(env.run("tmplRate({bid:'b1',pid:'p1',qty:1,rate:555})"), 100, 'legacy rate must not win over the matrix');
  assert.strictEqual(env.run("tmplRate({bid:'b1',pid:'p1',qty:1,rate:555,fixedRate:true})"), 555);
  assert.strictEqual(env.run("tmplRate({bid:'b1',pid:'p3',qty:1,rate:555})"), 555, 'no matrix price: the older rate fills in');
  assert.strictEqual(env.run("tmplRate({bid:'b1',pid:'p3',qty:1})"), 0);
  assert.strictEqual(env.run("tmplRate({bid:'b1',pid:'p1',qty:1,rate:0,fixedRate:true})"), 100, 'fixed with rate 0 is no override');
  assert.strictEqual(env.run("tmplRate({bid:'b1',pid:'p1',qty:1,rate:'',fixedRate:true})"), 100);
  assert.strictEqual(env.run("tmplRate({bid:'b1',pid:'p1',qty:1,rate:'x',fixedRate:'yes'})"), 100, 'only fixedRate === true counts');
});
t('tmplSource tells where the price comes from (labels: matrix cost / fixed / template price)', function () {
  setup();
  assert.strictEqual(env.run("tmplSource({bid:'b1',pid:'p1',rate:555})"), 'matrix');
  assert.strictEqual(env.run("tmplSource({bid:'b1',pid:'p1',rate:555,fixedRate:true})"), 'fixed');
  assert.strictEqual(env.run("tmplSource({bid:'b1',pid:'p3',rate:555})"), 'template');
  assert.strictEqual(env.run("tmplSource({bid:'b1',pid:'p3'})"), 'none');
});
t('a matrix price change reaches templates, tmplCost and a quote started from the template; a fixed item stays', function () {
  setup();
  env.run("DB.boms=[{id:'t1',n:'T',cat:'DCDB',items:[{pid:'p1',bid:'b1',qty:2,rate:111},{pid:'p2',bid:'b1',qty:1,rate:999,fixedRate:true}]}]");
  assert.strictEqual(env.run("tmplCost(DB.boms[0])"), 2 * 100 + 999);
  env.run("DB.prices.b1_p1 = 150; DB.prices.b1_p2 = 250");
  assert.strictEqual(env.run("tmplCost(DB.boms[0])"), 2 * 150 + 999, 'matrix-driven item follows, fixed item does not');
  var items = env.run("JSON.parse(JSON.stringify(DB.boms[0].items.map(itemFromTmpl)))");
  assert.strictEqual(items[0].cr, null, 'a legacy / matrix item must not become an override'); assert.strictEqual(items[0].rate, 150);
  assert.strictEqual(items[1].cr, 999); assert.strictEqual(items[1].rate, 250, 'rate = matrix price, cr = the fixed override');
  env.sb.__items = items;
  assert.strictEqual(env.run("effRate(__items[0])"), 150); assert.strictEqual(env.run("effRate(__items[1])"), 999);
});
t('itemFromTmpl: legacy fallback rate when the matrix has no price; mr and note are kept', function () {
  setup();
  var it = env.run("JSON.parse(JSON.stringify(itemFromTmpl({pid:'p3',bid:'b1',qty:3,rate:77,mr:12,note:'n'})))");
  assert.strictEqual(it.cr, null); assert.strictEqual(it.rate, 77); assert.strictEqual(it.mr, 12); assert.strictEqual(it.note, 'n'); assert.strictEqual(it.qty, 3);
});
t('a hand-typed quote rate saved as a template becomes a FIXED template rate; no rate = no flag', function () {
  setup();
  var a = env.run("tmplItemFromQuoteItem({pid:'p1',bid:'b1',qty:1,cr:321,rate:100,mr:5,note:'x'})");
  assert.strictEqual(a.rate, 321); assert.strictEqual(a.fixedRate, true); assert.strictEqual(a.mr, 5);
  var b = env.run("tmplItemFromQuoteItem({pid:'p1',bid:'b1',qty:1,cr:null,rate:100})");
  assert.strictEqual(b.rate, undefined); assert.strictEqual(b.fixedRate, undefined);
});

console.log('template builder (masters.js)');
function openBuilder(tid) {
  env.run("openBomBuilder(" + JSON.stringify(tid) + ")");
}
t('opening a legacy template: no item is shown as a custom rate; the older rate is only a fallback', function () {
  setup();
  env.run("DB.boms=[{id:'t1',n:'T',cat:'DCDB',items:[{pid:'p1',bid:'b1',qty:2,rate:555},{pid:'p3',bid:'b1',qty:1,rate:77},{pid:'p2',bid:'b1',qty:1,rate:300,fixedRate:true}]}]");
  openBuilder('t1');
  var items = env.run("JSON.parse(JSON.stringify(_tmplItems))");
  assert.strictEqual(items[0].customRate, null); assert.strictEqual(items[0].legacyRate, 555);
  assert.strictEqual(items[1].customRate, null); assert.strictEqual(items[1].legacyRate, 77);
  assert.strictEqual(items[2].customRate, 300);
  assert.strictEqual(env.run("_tmplRate(_tmplItems[0])"), 100, 'builder shows the matrix price like the list and the wizard');
  assert.strictEqual(env.run("_tmplRate(_tmplItems[1])"), 77);
  env.run('closeMo()');
});
t('typing 0 or blank in the Rate box clears the override; a typed rate marks the item fixed and is saved with fixedRate', function () {
  setup();
  env.run("DB.boms=[{id:'t1',n:'T',cat:'DCDB',items:[{pid:'p1',bid:'b1',qty:2,rate:555},{pid:'p2',bid:'b1',qty:1,rate:300,fixedRate:true},{pid:'p1',bid:'b2',qty:1}]}]");
  openBuilder('t1');
  var el = { value: '', style: {} };
  env.sb.__el = el;
  env.run("tmplSetRate(1, '0', __el)");                       // 0 clears
  assert.strictEqual(env.run("_tmplItems[1].customRate"), null);
  env.run("tmplSetRate(2, '450', __el)");                     // typed = fixed
  assert.strictEqual(env.run("_tmplItems[2].customRate"), 450);
  env.run("tmplSetRate(2, '', __el)");                        // blank clears again
  assert.strictEqual(env.run("_tmplItems[2].customRate"), null);
  env.run("tmplSetRate(0, '700', __el)");
  env.getEl('bb-name').value = 'T'; env.getEl('bb-cat').value = 'DCDB'; env.getEl('bb-specs').value = ''; env.getEl('bb-tags').value = '';
  env.run('saveBomTemplate()');
  var items = env.db().boms[0].items;
  assert.strictEqual(items[0].rate, 700); assert.strictEqual(items[0].fixedRate, true);
  assert.strictEqual(items[1].fixedRate, undefined, 'cleared: no flag'); assert.strictEqual(items[1].rate, undefined, 'cleared: no rate');
  assert.strictEqual(items[2].rate, undefined);
});
t('saving a legacy template keeps its old rate as a fallback WITHOUT the fixed flag', function () {
  setup();
  env.run("DB.boms=[{id:'t1',n:'T',cat:'DCDB',items:[{pid:'p3',bid:'b1',qty:1,rate:77}]}]");
  openBuilder('t1');
  env.getEl('bb-name').value = 'T'; env.getEl('bb-cat').value = 'DCDB'; env.getEl('bb-specs').value = ''; env.getEl('bb-tags').value = '';
  env.run('saveBomTemplate()');
  var it = env.db().boms[0].items[0];
  assert.strictEqual(it.rate, 77); assert.strictEqual(it.fixedRate, undefined);
});
t('the template list says "Total at Product Manager rates", marks fixed items and older template prices', function () {
  setup();
  env.run("DB.boms=[{id:'t1',n:'T',cat:'DCDB',items:[{pid:'p1',bid:'b1',qty:2,rate:555},{pid:'p2',bid:'b1',qty:1,rate:300,fixedRate:true},{pid:'p3',bid:'b1',qty:1,rate:77}]}]");
  // the lines and their price marks are in the details popup; the list keeps name, cost and actions
  var html = env.run('_bomListHtml()'), pop = env.run("_bomDetailsHtml(DB.boms[0])");
  html += pop;
  assert.ok(/Total at Product Manager rates \(with 1 fixed price and 1 template price\)/.test(html), 'total label');
  assert.ok(!/Est\. Cost/.test(html) && />Cost ₹</.test(html), 'the column says Cost');
  assert.ok(/Use T in a new quote/.test(html), 'the Use button says where it goes');
  assert.ok(/>fixed</.test(html) && /template price</.test(html));
  assert.ok(!/price-matrix cost/.test(html), 'the old, untrue label is gone');
  assert.ok(/₹100\.00|₹100/.test(html), 'matrix price 100 shown for the legacy item, not 555');
});

console.log('BOM CSV export / import');
t('export writes the rate column only for FIXED items; import sets fixedRate only for a rate that differs from the matrix', function () {
  setup();
  var st = { brands: env.db().brands, products: env.db().products, prices: env.db().prices, bomGroups: ['DCDB'], boms: [{ id: 't1', n: 'T', cat: 'DCDB', items: [
    { pid: 'p1', bid: 'b1', qty: 1, rate: 555 }, { pid: 'p2', bid: 'b1', qty: 1, rate: 300, fixedRate: true }, { pid: 'p1', bid: 'b2', qty: 1 }] }] };
  var rows = U.bomsToRows(st);
  assert.strictEqual(rows[1][8], '', 'legacy rate not exported'); assert.strictEqual(rows[2][8], 300); assert.strictEqual(rows[3][8], '');
  // a file with: same-as-matrix rate, different rate, blank, zero, rate for an unpriced pair
  var csv = 'template_id,template_name,category,specs,tags,product_id,brand_id,qty,rate\nt9,N,DCDB,,,p1,b1,1,100\nt9,N,DCDB,,,p2,b1,1,260\nt9,N,DCDB,,,p1,b2,1,\nt9,N,DCDB,,,p1,b1,2,0\nt9,N,DCDB,,,p3,b1,1,88';
  var r = U.importBomsCSV(csv, st);
  assert.strictEqual(r.report.errors.length, 0, JSON.stringify(r.report.errors));
  var items = r.next.boms.filter(function (b) { return b.id === 't9'; })[0].items;
  assert.strictEqual(items[0].fixedRate, undefined, 'equal to the matrix: not an override'); assert.strictEqual(items[0].rate, undefined);
  assert.strictEqual(items[1].fixedRate, true); assert.strictEqual(items[1].rate, 260);
  assert.strictEqual(items[2].fixedRate, undefined); assert.strictEqual(items[3].fixedRate, undefined, '0 = no override');
  assert.strictEqual(items[4].fixedRate, true, 'a rate where the matrix has no price differs from it');
  // round trip keeps fixed items fixed
  var back = U.importBomsCSV(U.toCSV(U.bomsToRows(r.next)), r.next);
  assert.deepStrictEqual(back.next.boms.filter(function (b) { return b.id === 't9'; })[0].items.map(function (i) { return !!i.fixedRate; }), [false, true, false, false, true]);
});
t('a backup keeps fixedRate, item margin and note on template items', function () {
  var b = { app: 'box-estimator', format: 2, db: { brands: [{ id: 'b1', n: 'A', on: 1 }], products: [{ id: 'p1', n: 'P', cat: 'AC' }], prices: { b1_p1: 5 }, boms: [{ id: 't1', n: 'T', cat: 'D', items: [{ pid: 'p1', bid: 'b1', qty: 1, rate: 9, fixedRate: true, mr: 12, note: 'hi' }, { pid: 'p1', bid: 'b1', qty: 2, rate: 8 }] }] } };
  var r = U.validateBackup(b); assert.ok(r.ok, r.errors.join('|'));
  var it = r.data.db.boms[0].items;
  assert.strictEqual(it[0].fixedRate, true); assert.strictEqual(it[0].mr, 12); assert.strictEqual(it[0].note, 'hi'); assert.strictEqual(it[1].fixedRate, undefined);
});

console.log('Refresh prices (Q1-2)');
function quote(rows) {
  env.sb.__rows = rows;
  env.run("BLD = { boms: [{ name: 'BOM 1', qty: 1, items: __rows.map(function (r) { return Object.assign({ id: uid(), qty: 1, mr: null, note: '' }, r); }) }], activeBom: 0, margin: 20, freight: 0, other: 0, gst: false, discount: 0, discType: 'percent' }; _undoStack = [];");
}
t('rows without a hand-typed rate follow the matrix; hand-typed rows are kept; the toast says exactly what changed and the estimate becomes dirty', function () {
  setup();
  quote([{ pid: 'p1', bid: 'b1', cr: null, rate: 100 }, { pid: 'p2', bid: 'b1', cr: 999, rate: 200 }, { pid: 'p3', bid: 'b1', cr: null, rate: 40 }]);
  env.run("DB.prices.b1_p1 = 120; DB.prices.b1_p2 = 260");              // p3 has no matrix price
  var sig0 = env.run('_bldSig()');
  env.run('applyRefreshPrices(false)');
  var q = env.run("JSON.parse(JSON.stringify(BLD.boms[0].items))");
  assert.strictEqual(q[0].rate, 120); assert.strictEqual(q[1].cr, 999, 'hand-typed rate kept'); assert.strictEqual(q[1].rate, 200, 'a kept row is not touched'); assert.strictEqual(q[2].rate, 40, 'no matrix price: left as it was');
  assert.ok(/1 row now uses a different price/.test(last()) && /1 hand-typed rate kept/.test(last()) && /1 row has no matrix price/.test(last()), last());
  assert.notStrictEqual(env.run('_bldSig()'), sig0, 'Refresh prices must mark the estimate dirty');
  assert.strictEqual(env.run('_undoStack.length'), 1, 'one undo step');
});
t('"also clear hand-typed rates" in the one dialog resets those rows to the matrix price', function () {
  setup();
  quote([{ pid: 'p1', bid: 'b1', cr: 999, rate: 100 }, { pid: 'p2', bid: 'b1', cr: 5, rate: 200 }, { pid: 'p3', bid: 'b1', cr: 7, rate: 0 }]);
  env.run('refreshPrices()');
  var d = env.dlg(); assert.ok(d && /Also clear the 3 hand-typed or fixed rates/.test(d.body), d && d.body);
  env.getEl('rp-clear').checked = true;
  env.run('moOk()');
  var q = env.run("JSON.parse(JSON.stringify(BLD.boms[0].items))");
  assert.strictEqual(q[0].cr, null); assert.strictEqual(q[0].rate, 100); assert.strictEqual(q[1].cr, null);
  assert.strictEqual(q[2].cr, 7, 'no matrix price to fall back on: the typed rate stays');
  assert.ok(/2 hand-typed rates cleared/.test(last()), last());
});
t('0 changes says so, adds no undo step and does not dirty the estimate', function () {
  setup();
  quote([{ pid: 'p1', bid: 'b1', cr: null, rate: 100 }, { pid: 'p2', bid: 'b1', cr: 50, rate: 200 }]);
  var sig0 = env.run('_bldSig()');
  env.run('applyRefreshPrices(false)');
  assert.ok(/Nothing changed/.test(last()), last());
  assert.strictEqual(env.run('_bldSig()'), sig0); assert.strictEqual(env.run('_undoStack.length'), 0);
});

console.log('dirty signature (Q1-5)');
t('_bldSig changes for every stored field of the estimate and of its rows', function () {
  setup();
  quote([{ pid: 'p1', bid: 'b1', cr: null, rate: 100, mr: null, note: '' }]);
  env.run("BLD.qno='Q1'; BLD.date='2026-01-01'; BLD.title='t'; BLD.customer='c'; BLD.project='p'; BLD.site='s'; BLD.terms='t'; BLD.delivery='d'; BLD.validity='v'; BLD.gstRate=18; BLD.customerId='c1'; BLD.boms[0].tmplId=null; BLD.boms[0].margin=null; BLD.boms[0].specs='';");
  var base = env.run('_bldSig()');
  var muts = ["BLD.qno='Q2'", "BLD.date='2026-01-02'", "BLD.title='u'", "BLD.customer='d'", "BLD.customerId='c2'", "BLD.project='q'", "BLD.site='t'", "BLD.margin=21", "BLD.freight=5", "BLD.other=5",
    "BLD.gst=true", "BLD.gstRate=12", "BLD.discount=3", "BLD.discType='amount'", "BLD.terms='x'", "BLD.delivery='x'", "BLD.validity='x'",
    "BLD.boms[0].name='N'", "BLD.boms[0].tmplId='t1'", "BLD.boms[0].margin=7", "BLD.boms[0].qty=2", "BLD.boms[0].specs='s'",
    "BLD.boms[0].items[0].rate=101", "BLD.boms[0].items[0].cr=5", "BLD.boms[0].items[0].qty=2", "BLD.boms[0].items[0].mr=3", "BLD.boms[0].items[0].note='n'", "BLD.boms[0].items[0].bid='b2'", "BLD.boms[0].items[0].pid='p2'"];
  muts.forEach(function (m) {
    env.run("(function(){ var keep = JSON.stringify(BLD); " + m + "; window.__sig = _bldSig(); BLD = JSON.parse(keep); })()");
    assert.notStrictEqual(env.sb.__sig, base, 'signature does not see: ' + m);
  });
  assert.strictEqual(env.run('_bldSig()'), base, 'restoring the values restores the signature');
});

console.log('undo (Q1-3)');
t('typing a freight value: the snapshot is the state BEFORE the first change of the burst; one Ctrl+Z restores it', function () {
  setup();
  quote([{ pid: 'p1', bid: 'b1', cr: null, rate: 100 }]);
  env.run("BLD.freight = 10");
  env.run("setCharge('freight', 5)"); env.run("setCharge('freight', 50)"); env.run("setCharge('freight', 500)");     // typing 5, 50, 500
  assert.strictEqual(env.run('BLD.freight'), 500); assert.strictEqual(env.run('_undoStack.length'), 1, 'one step for the burst');
  env.run('bldUndo()');
  assert.strictEqual(env.run('BLD.freight'), 10, 'undo brings back what was there before typing');
  env.run('bldRedo()'); assert.strictEqual(env.run('BLD.freight'), 500);
});
t('after the typing pause a new burst is a new undo step; another field starts a new step at once', function () {
  setup();
  quote([{ pid: 'p1', bid: 'b1', cr: null, rate: 100 }]);
  env.run("BLD.freight = 10; BLD.other = 3");
  env.run("setCharge('freight', 20)"); env.flush();                  // the pause: the window closes
  env.run("setCharge('freight', 30)");
  env.run("setCharge('other', 9)");                                  // different label: own step
  assert.strictEqual(env.run('_undoStack.length'), 3);
  env.run('bldUndo()'); assert.strictEqual(env.run('BLD.other'), 3);
  env.run('bldUndo()'); assert.strictEqual(env.run('BLD.freight'), 20);
  env.run('bldUndo()'); assert.strictEqual(env.run('BLD.freight'), 10);
});
t('GST, discount and discount type are snapshotted before the change as well', function () {
  setup();
  quote([{ pid: 'p1', bid: 'b1', cr: null, rate: 100 }]);
  env.run("BLD.discount = 5; BLD.discType = 'percent'; BLD.gst = false");
  env.run("setGst(true)"); env.run('bldUndo()'); assert.strictEqual(env.run('BLD.gst'), false);
  env.flush(); env.run("setDiscount(40)"); env.run('bldUndo()'); assert.strictEqual(env.run('BLD.discount'), 5);
  env.flush(); env.run("setDiscType('amount')"); env.run('bldUndo()'); assert.strictEqual(env.run('BLD.discType'), 'percent'); assert.strictEqual(env.run('BLD.discount'), 5);
});

console.log('Margin Optimizer (Q1-4)');
function openOptimizer(extra) {
  setup();
  quote([{ pid: 'p1', bid: 'b1', cr: null, rate: 100, qty: 2 }, { pid: 'p2', bid: 'b1', cr: 50, rate: 200, qty: 1 }]);
  env.run("BLD.margin = 25; BLD.freight = 100; BLD.gst = true; BLD.gstRate = 18; BLD.discount = 10; BLD.discType = 'percent';" + (extra || ''));
  env.run('showMarginOptimizer()');
}
t('slider goes 0-100; the numbers are computeTotals', function () {
  openOptimizer();
  var body = env.dlg().body;
  assert.ok(/min="0" max="100"/.test(body), 'slider range');
  var T = env.run("computeTotals(bomsForTotals(BLD.boms), Object.assign(totalsOpts(BLD), { defaultMarkup: 25 }))");
  assert.strictEqual(env.run('moCalc(25).sell'), T.subtotal); assert.strictEqual(env.run('moCalc(25).payable'), T.payable);
  assert.ok(body.indexOf(env.run("fmtm(moCalc(25).sell)")) >= 0, 'dialog shows the computeTotals sell price');
  assert.strictEqual(env.run('moCalc(0).sell'), env.run('moCalc(0).cost'), 'margin 0 = cost');
});
t('Apply with the slider untouched changes nothing (also at margin 0: no jump to 5)', function () {
  openOptimizer("BLD.margin = 0;");
  env.run('moOk()');
  assert.strictEqual(env.run('BLD.margin'), 0); assert.ok(/unchanged/i.test(last()), last()); assert.strictEqual(env.run('_undoStack.length'), 0);
  openOptimizer();
  env.run('updateMO(25)'); env.getEl('mo-slider').value = '25';   // moved, but back to the same value
  env.run('moOk()'); assert.strictEqual(env.run('BLD.margin'), 25); assert.strictEqual(env.run('_undoStack.length'), 0);
});
t('Apply with a new value sets the margin (one undo step) and 100 is allowed', function () {
  openOptimizer();
  env.run('updateMO(100)'); env.getEl('mo-slider').value = '100'; env.run('moOk()');
  assert.strictEqual(env.run('BLD.margin'), 100); assert.strictEqual(env.run('_undoStack.length'), 1);
  env.run('bldUndo()'); assert.strictEqual(env.run('BLD.margin'), 25);
});
t('says when BOMs or rows have their own margin (the slider does not move them)', function () {
  openOptimizer("BLD.boms[0].margin = 40; BLD.boms[0].items[0].mr = 5;");
  assert.ok(/1 of 1 BOM has its own margin/.test(env.dlg().body) && /1 row has its own margin/.test(env.dlg().body), env.dlg().body);
  // and the numbers respect it: moving the default markup does not move the BOM that has its own
  assert.strictEqual(env.run('moCalc(10).sell'), env.run('moCalc(90).sell'));
  openOptimizer();
  assert.ok(!/its own margin/.test(env.dlg().body));
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
