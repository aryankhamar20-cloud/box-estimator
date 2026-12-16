#!/usr/bin/env node
/* Changed-BOM question (step 1.4): leaving Configure BOM or saving, a box whose rows, product, brand or row quantity no longer match its
   BOM template is asked about once: Modify current BOM / Create new BOM / Skip.   node tests/bom-change.test.js
   The real scripts run against the mock API (server mode) and once in local mode. */
'use strict';
var L = require('./lib-mock.js');
var H = require('./lib-srv-env.js');
var waitFor = H.waitFor, sleep = H.sleep;
setTimeout(function () { console.log('bom-change.test.js: TIMED OUT'); process.exit(1); }, 120000).unref();
var pass = 0, fail = 0;
function check(name, got, want) {
  var ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass++; else fail++;
  console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok ? '' : ' = ' + JSON.stringify(got) + '   expected ' + JSON.stringify(want)));
}

function helpers(E) {
  var h = {
    J: function (s) { var v = E.run('JSON.stringify(' + s + ')'); return v === undefined ? undefined : JSON.parse(v); },
    /* the radio buttons of the question: picks[n] answers box n (the stub page has no real inputs) */
    pick: function (picks) {
      E.doc.querySelector = function (sel) { var m = /name="bc-(\d+)"/.exec(sel); return m ? { value: picks[+m[1]] } : null; };
      E.run('moOk()');
    },
    asked: function () { return E.run('document.getElementById("mo-h").textContent') === 'BOM changed' && E.run('!!_moOk'); },
    body: function () { return E.html('mo-b'); },
    reset: function () { E.run('closeMo(); document.getElementById("mo-h").textContent = "";'); },
    start: function (tid) { E.run('newQuote(true); s1AddBom(' + JSON.stringify(String(tid)) + '); BLD.customer = "Sun Fields"; BLD.step = 2;'); h.reset(); }
  };
  return h;
}

async function local() {
  console.log('Local mode');
  var E = H.makeEnv(), h = helpers(E), J = h.J;
  E.run('CURRENT_USER = { id: "u1", role: "admin", name: "A" }; CURRENT_COMPANY_ID = "c1";' +
    'DB.brands = [{ id: "b1", n: "Alfa", on: 1 }, { id: "b2", n: "Beta", on: 1 }];' +
    'DB.products = [{ id: "p1", n: "MCB 32A", on: 1 }, { id: "p2", n: "SPD", on: 1 }, { id: "p3", n: "Enclosure", on: 1 }];' +
    'DB.prices = { b1_p1: 100, b2_p1: 120, b1_p2: 200, b1_p3: 300 }; DB.bomGroups = ["DCDB"]; DB.quotes = []; DB.purchases = [];' +
    'DB.boms = [{ id: "t1", n: "DCDB 2 in 2 out", cat: "DCDB", specs: "600 V", tags: ["solar"], items: [{ pid: "p1", bid: "b1", qty: 2, rate: 90, fixedRate: true, note: "keep" }, { pid: "p2", bid: "b1", qty: 1 }] }];');
  var tmpl = function () { return J('DB.boms[0]'); }, original = tmpl();

  h.start('t1');
  E.run('stepNext(2)');
  check('unchanged box: no question, the step moves', [h.asked(), J('BLD.step')], [false, 3]);
  h.start('t1');
  E.run('BLD.margin = 40; BLD.boms[0].margin = 40; BLD.boms[0].qty = 5; var it = BLD.boms[0].items[0]; it.cr = 75; it.note = "x"; it.mr = 12; stepNext(2)');
  check('rate, margin, note and box quantity never ask', [h.asked(), J('BLD.step')], [false, 3]);

  h.start('t1');
  E.run('BLD.boms[0].items[0].qty = 3; stepNext(2)');
  check('row quantity changed: asked, still on the step', [h.asked(), J('BLD.step')], [true, 2]);
  check('three choices, Skip preselected', [/value="modify"/.test(h.body()), /value="create"/.test(h.body()), /value="skip" checked/.test(h.body())], [true, true, true]);
  check('the change is listed', /Qty: MCB 32A \(Alfa\), 2 to 3/.test(h.body()), true);
  h.reset();
  check('closing the window keeps the step, the change and the BOM', [J('BLD.step'), J('BLD.boms[0].items[0].qty'), tmpl()], [2, 3, original]);
  E.run('stepNav(3)');
  check('asked again after closing (stepper)', h.asked(), true);
  h.pick(['skip']);
  check('Skip: goes on, BOM unchanged, change kept in the quote', [J('BLD.step'), tmpl(), J('BLD.boms[0].items[0].qty')], [3, original, 3]);
  E.run('stepNav(4)'); var a = h.asked(); E.run('saveQuote()');
  check('the same change is not asked again (stepper and save)', [a, h.asked(), J('DB.quotes.length')], [false, false, 1]);
  var saved = J('DB.quotes[0].boms');

  E.run('editQ(DB.quotes[0].id); stepNav(3)');
  check('a saved quote opened again is not asked about until it is changed', h.asked(), false);
  E.run('BLD.boms[0].items.push({ id: "n1", pid: "p3", bid: "b1", qty: 1, cr: null, rate: 300, mr: null, note: "" }); stepNav(1)');
  check('a new row asks (stepper back to templates too)', [h.asked(), /Added: Enclosure \(Alfa\), Qty 1/.test(h.body())], [true, true]);
  h.reset();
  h.start('t1');
  E.run('onBrand(BLD.boms[0].items[0].id, "b2"); stepNext(2)');
  check('a changed brand asks', [h.asked(), /Brand: MCB 32A, Alfa to Beta/.test(h.body())], [true, true]);
  h.reset();
  h.start('t1');
  E.run('BLD.boms[0].items.splice(1, 1); saveQuote()');
  check('a removed row asks on Save, nothing saved yet', [h.asked(), /Removed: SPD/.test(h.body()), J('DB.quotes.length')], [true, true, 1]);
  h.pick(['skip']);
  check('then the save happens', J('DB.quotes.length'), 2);

  h.start('t1');
  E.run('var r = BLD.boms[0].items; r[0].qty = 4; r[0].cr = 55; r.push({ id: "n2", pid: "p3", bid: "b1", qty: 1, cr: 333, rate: 300, mr: 12, note: "" }); stepNext(2)');
  h.pick(['modify']);
  check('Modify: rows and quantities updated, the kept row keeps its own rate and note, a typed rate or margin of a new row is not saved', tmpl().items,
    [{ pid: 'p1', bid: 'b1', qty: 4, rate: 90, fixedRate: true, note: 'keep' }, { pid: 'p2', bid: 'b1', qty: 1 }, { pid: 'p3', bid: 'b1', qty: 1 }]);
  check('name, group, specs and tags stay', [tmpl().n, tmpl().cat, tmpl().specs, tmpl().tags], ['DCDB 2 in 2 out', 'DCDB', '600 V', ['solar']]);
  check('goes on after Modify', J('BLD.step'), 3);
  check('saved quotes do not change', J('DB.quotes[1].boms'), saved);
  E.run('stepNav(4)');
  check('nothing more to ask', h.asked(), false);

  h.start('t1');
  E.run('BLD.boms[0].items[0].qty = 9; stepNext(2)');
  var before = tmpl();
  h.pick(['create']);
  var form = h.body();
  check('Create new opens Save BOM with group, Technical specification and tags', [E.text('mo-h'), /id="st-cat"/.test(form), /Technical specification/.test(form), /id="st-tags"/.test(form)], ['Save BOM', true, true, true]);
  check('the name offered is free', /value="DCDB 2 in 2 out 2"/.test(form), true);
  h.reset();
  check('closing Save BOM stays on the step, nothing saved', [J('BLD.step'), J('DB.boms.length'), J('BLD.boms[0].items[0].qty')], [2, 1, 9]);
  E.run('stepNext(2)'); h.pick(['create']);
  E.field('st-n', 'DCDB 9 way'); E.field('st-cat', 'DCDB'); E.field('st-sp', '1000 V'); E.field('st-tags', 'Big, Roof');
  E.run('moOk()');
  check('the new BOM is saved with its specification and tags', J('[DB.boms.length, DB.boms[1].n, DB.boms[1].specs, DB.boms[1].tags]'), [2, 'DCDB 9 way', '1000 V', ['big', 'roof']]);
  check('the old BOM is not touched', tmpl(), before);
  check('the box belongs to the new BOM and the user goes on', J('[BLD.boms[0].tmplId === DB.boms[1].id, BLD.boms[0].name, BLD.step]'), [true, 'DCDB 9 way', 3]);

  h.start('t1');
  E.run('s1AddBom("t1"); BLD.boms[0].items[0].qty = 7; BLD.boms[1].items[0].qty = 8; BLD.step = 2;'); h.reset();
  E.run('stepNext(2)');
  h.pick(['modify', 'modify']);
  check('two different changes of one BOM cannot both modify it', [J('BLD.step'), tmpl()], [2, before]);
  h.pick(['modify', 'skip']);
  check('one modifies, the other is skipped', [J('BLD.step'), tmpl().items[0].qty], [3, 7]);

  E.run('CURRENT_USER = { id: "u2", role: "user", name: "U" };');
  h.start('t1');
  E.run('BLD.boms[0].items[0].qty = 1; stepNext(2)');
  check('a role that may not edit BOMs is never asked', [h.asked(), J('BLD.step')], [false, 3]);
}

async function server() {
  console.log('Server mode');
  var M = await L.startMock();
  H.setBase(M.url);
  var E = H.serverEnv(), h = helpers(E), J = h.J;
  await H.signIn(E, 'manager');
  await H.shim(E);
  await waitFor(function () { return E.run('SrvSales.ready') === true; }, 'data loaded');
  E.run('var __t = []; toast = function (m) { __t.push(String(m)); }; toastEMS = toast; go = function () {};');
  var base = J('DB.boms[0]'), a = base.items[0], b = base.items[1];
  await E.run('MastersSrv.saveTemplate(null, ' + JSON.stringify({ n: 'Question test', cat: base.cat, specs: 's', tags: ['q'], items: [{ pid: a.pid, bid: a.bid, qty: 3, rate: 45, fixedRate: true }, { pid: b.pid, bid: b.bid, qty: 2 }] }) + ')');
  await sleep(200);
  var tid = J('DB.boms.filter(function (x) { return x.n === "Question test"; })[0].id');
  var tmpl = function () { return J('gBom(' + JSON.stringify(tid) + ')'); };

  h.start(tid);
  E.run('saveQuote()');
  await waitFor(function () { return E.run('BLD._origId != null && !_bldDirty()'); }, 'saved');
  check('unchanged box is saved without a question', h.asked(), false);
  var qid = E.run('BLD._origId'), savedQty = J('_byId(DB.quotes, ' + qid + ').boms[0].items.map(function (i) { return i.qty; })');

  h.start(tid);
  E.run('BLD.boms[0].items[0].qty = 6; stepNext(2)');
  check('changed box is asked about', h.asked(), true);
  h.pick(['modify']);
  await waitFor(function () { return E.run('BLD.step') === 3; }, 'modified');
  check('Modify saved the rows on the server, the fixed rate stays', tmpl().items.map(function (i) { return [i.qty, i.rate || 0, !!i.fixedRate]; }), [[6, 45, true], [2, 0, false]]);
  check('the saved quote is unchanged', J('_byId(DB.quotes, ' + qid + ').boms[0].items.map(function (i) { return i.qty; })'), savedQty);

  h.start(tid);
  E.run('BLD.boms[0].items.splice(1, 1); stepNext(2)');
  h.pick(['create']);
  E.field('st-n', 'Question test small'); E.field('st-cat', base.cat); E.field('st-sp', 'one row'); E.field('st-tags', 'mini');
  E.run('moOk()');
  await waitFor(function () { return E.run('BLD.step') === 3; }, 'created');
  check('Create new saved it and the box follows it', J('(function () { var n = DB.boms.filter(function (x) { return x.n === "Question test small"; })[0]; return [n.specs, n.tags, n.items.length, BLD.boms[0].tmplId === n.id]; })()'), ['one row', ['mini'], 1, true]);
  check('the first BOM still has two rows', tmpl().items.length, 2);
  M.close();
}

(async function () {
  await local();
  await server();
  console.log('bom-change.test.js: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(function (e) { console.log('bom-change.test.js: ' + (e && e.stack || e)); process.exit(1); });
