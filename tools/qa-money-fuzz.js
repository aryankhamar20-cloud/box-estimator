#!/usr/bin/env node
/* QA-2 money property test (plain node):  node tools/qa-money-fuzz.js [cases=5000] [seed=20261016]
   Generates random quotes and checks, on js/totals.js computeTotals:
     R   every number equals an INDEPENDENT exact reference (BigInt integer paise, half up) written here, not derived from totals.js
     S   sum of the displayed item amounts of a box = box rate; box rate x box qty = BOM amount; sum of BOM amounts = subtotal;
         taxable = subtotal + freight + other - discount (to the paisa); grand = taxable + gst; payable = whole rupee; |round-off| <= 0.50
     D   discount never above its base, taxable never negative
     G   GST once: gst = round(taxable x rate / 100) on the taxable amount
     O   the same inputs in a different order (BOMs, items) give the same totals
     N   no NaN / Infinity / -0 anywhere in the result
     P   server path: POST /quotes/preview, POST /quotes and GET /quotes/{id} of the mock API (which runs the app's own totals through its own
         request validation) give the same numbers as computeTotals and add up on their own, for manager/admin
     B   browser path: the app's own calcQuoteTotals(BLD) in the vm browser env (bomsForTotals + totalsOpts) gives the same numbers
     U   role user: payable of the same lines priced from the matrix equals the manager's, and no cost key is in the answer
   Cases whose cost has more than 2 decimals (3-4 are generated on purpose) cannot go through the server (it refuses them with 400): that refusal is
   counted, the others are compared. A counterexample prints its inputs and the run stops with exit code 1 after 20 of them. */
'use strict';
var path = require('path');
var ROOT = path.join(__dirname, '..');
var T = require(path.join(ROOT, 'js', 'totals.js'));
var N = +process.argv[2] || 5000, SEED = +process.argv[3] || 20261016;

function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
var R = rng(SEED);
function ri(a, b) { return a + Math.floor(R() * (b - a + 1)); }
function pick(a) { return a[ri(0, a.length - 1)]; }

/* ---------- exact reference (all integers, BigInt) ---------- */
function rdiv(num, den) { return (num * 2n + den) / (2n * den); }              /* round half up, num >= 0 */
function ref(c) {
  /* c.boms[].items[]: costI (cost x 10^4 as integer), qtyI (qty x 10^3), mkI (markup x 100 or null);  bom: qty, mkI or null
     c.defMkI, c.freightP (paise), c.otherP, c.dType, c.dValI (percent x 100 | paise), c.dBase, c.gst, c.rateI (rate x 100) */
  var sub = 0n, cost = 0n, lines = [];
  c.boms.forEach(function (b) {
    var box = 0n, boxCost = 0n, items = [];
    b.items.forEach(function (it) {
      var mk = it.mkI !== null ? it.mkI : (b.mkI !== null ? b.mkI : c.defMkI);
      var us = rdiv(BigInt(it.costI) * BigInt(10000 + mk), 1000000n);              /* cost x (100 + mk/100)/100 in paise: C/1e4 x (10000+mk)/1e4 x 100 */
      var am = rdiv(us * BigInt(it.qtyI), 1000n);
      var co = rdiv(BigInt(it.costI) * BigInt(it.qtyI), 100000n);
      items.push({ unitSell: us, amount: am, cost: co }); box += am; boxCost += co;
    });
    var amount = box * BigInt(b.qty);
    lines.push({ unitSell: box, amount: amount, cost: boxCost * BigInt(b.qty), items: items });
    sub += amount; cost += boxCost * BigInt(b.qty);
  });
  var freight = BigInt(c.freightP), other = BigInt(c.otherP);
  var base = c.dBase === 'gross' ? sub + freight + other : sub;
  var disc = c.dType === 'percent' ? rdiv(base * BigInt(Math.min(c.dValI, 10000)), 10000n) : BigInt(c.dValI);
  if (disc > base) disc = base;
  var taxable = sub + freight + other - disc; if (taxable < 0n) taxable = 0n;
  var gst = c.gst ? rdiv(taxable * BigInt(c.rateI), 10000n) : 0n;
  var grand = taxable + gst;
  var payableP = rdiv(grand, 100n) * 100n;
  return { lines: lines, subtotal: sub, freight: freight, other: other, discount: disc, taxable: taxable, gst: gst, grand: grand, payable: payableP, roundOff: payableP - grand, cost: cost };
}
function P(x) { return Number(x) / 100; }                                       /* paise -> rupees (a double with at most 2 decimals) */

/* ---------- generator ---------- */
function dec(intv, d) { return +(intv / Math.pow(10, d)).toFixed(d); }
function genCase(i) {
  var nb = ri(1, 6), boms = [];
  var costDec = R() < 0.6 ? 2 : ri(3, 4);                                       /* cost decimals: 2 (server-able) or 3-4 */
  for (var b = 0; b < nb; b++) {
    var ni = ri(1, 8), items = [];
    for (var k = 0; k < ni; k++) {
      var qtyI = R() < 0.4 ? ri(1, 1000) * 1000 : (R() < 0.5 ? ri(500, 1000000) : ri(1, 10) * 500);   /* 0.5 .. 1000 with up to 3 decimals */
      if (qtyI < 500) qtyI = 500;
      var costI = R() < 0.1 ? ri(1, 99) * Math.pow(10, 4 - costDec) : ri(1, 2000000) * Math.pow(10, 4 - costDec);       /* 0.0x .. 2000 */
      costI = Math.round(costI);
      items.push({ costI: costI, qtyI: qtyI, mkI: R() < 0.15 ? ri(0, 6000) : null, pid: ri(1, 3), bid: ri(1, 2) });
    }
    boms.push({ qty: R() < 0.6 ? 1 : ri(1, 20), mkI: R() < 0.2 ? ri(0, 6000) : null, items: items });
  }
  var dType = R() < 0.5 ? 'percent' : 'amount';
  var dValI = R() < 0.25 ? 0 : (dType === 'percent' ? (R() < 0.08 ? ri(10001, 15000) : ri(1, 10000)) : (R() < 0.3 ? ri(1, 2e8) : ri(1, 5e6)));   /* amount may exceed the subtotal */
  var c = { boms: boms, defMkI: ri(0, 6000), freightP: R() < 0.3 ? 0 : ri(0, 1e8), otherP: R() < 0.3 ? 0 : ri(0, 1e8), dType: dType, dValI: dValI,
    dBase: R() < 0.3 ? 'gross' : 'subtotal', gst: R() < 0.7, rateI: pick([0, 500, 1200, 1800, 2800]) * 1 , costDec: costDec, id: i };
  c.rateI = c.rateI;                                                            /* rate x 100: 0, 5, 12, 18, 28 percent -> 0, 500 ... */
  return c;
}
/* the input of computeTotals for a generated case, with the items in the given order */
function toInput(c, order) {
  var bs = c.boms.map(function (b) {
    return { name: 'BOM', qty: b.qty, markup: b.mkI === null ? undefined : b.mkI / 100,
      items: b.items.map(function (it) { return { qty: it.qtyI / 1000, rate: it.costI / 10000, markup: it.mkI === null ? undefined : it.mkI / 100 }; }) };
  });
  if (order === 'rev') { bs.reverse(); bs.forEach(function (b) { b.items.reverse(); }); }
  if (order === 'rot') { bs.push(bs.shift()); bs.forEach(function (b) { if (b.items.length > 1) b.items.push(b.items.shift()); }); }
  return { boms: bs, opts: { defaultMarkup: c.defMkI / 100, freight: c.freightP / 100, other: c.otherP / 100, discount: c.dType === 'percent' ? c.dValI / 100 : c.dValI / 100,
    discountType: c.dType, discountBase: c.dBase, gst: c.gst, gstRate: c.rateI / 100 } };
}

/* ---------- checks ---------- */
var failures = [], counts = {};
function bump(k) { counts[k] = (counts[k] || 0) + 1; }
function fail(c, inv, msg) { failures.push({ id: c.id, inv: inv, msg: msg, case: c }); }
function same(a, b) { return a === b && !Object.is(a, -0); }
function scanBad(o, c, where) {
  if (typeof o === 'number') { if (!isFinite(o) || Object.is(o, -0)) fail(c, 'N', where + ' = ' + o); return; }
  if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { scanBad(o[k], c, where + '.' + k); });
}
function pa(x) { return Math.round(x * 100); }                                  /* a displayed money value -> integer paise (exact: values have at most 2 decimals) */
function checkTotals(c, X, label) {
  /* X: computeTotals-shaped; label tells the path */
  var e = ref(c), bad = function (inv, what, got, want) { fail(c, inv, label + ': ' + what + ' got ' + got + ' expected ' + want); };
  var keys = ['subtotal', 'freight', 'other', 'discount', 'taxable', 'gst', 'grand', 'payable', 'roundOff'];
  keys.forEach(function (k) { if (pa(X[k]) !== Number(e[k])) bad('R', k, X[k], P(e[k])); });
  if (X.cost !== undefined && pa(X.cost) !== Number(e.cost)) bad('R', 'cost', X.cost, P(e.cost));
  if (X.lines.length !== e.lines.length) { bad('R', 'lines', X.lines.length, e.lines.length); return; }
  var sumBoms = 0, fre = pa(X.freight), oth = pa(X.other);
  X.lines.forEach(function (L, bi) {
    var el = e.lines[bi], sumItems = 0;
    if (pa(L.unitSell) !== Number(el.unitSell)) bad('R', 'bom' + bi + '.unitSell', L.unitSell, P(el.unitSell));
    if (pa(L.amount) !== Number(el.amount)) bad('R', 'bom' + bi + '.amount', L.amount, P(el.amount));
    L.items.forEach(function (it, ii) {
      if (pa(it.unitSell) !== Number(el.items[ii].unitSell)) bad('R', 'bom' + bi + '.item' + ii + '.unitSell', it.unitSell, P(el.items[ii].unitSell));
      if (pa(it.amount) !== Number(el.items[ii].amount)) bad('R', 'bom' + bi + '.item' + ii + '.amount', it.amount, P(el.items[ii].amount));
      sumItems += pa(it.amount);
    });
    if (sumItems !== pa(L.unitSell)) bad('S', 'sum of displayed item amounts of box ' + bi, sumItems / 100, L.unitSell);
    if (pa(L.unitSell) * L.qty !== pa(L.amount)) bad('S', 'box rate x qty of BOM ' + bi, pa(L.unitSell) * L.qty / 100, L.amount);
    sumBoms += pa(L.amount);
  });
  if (sumBoms !== pa(X.subtotal)) bad('S', 'sum of BOM amounts vs subtotal', sumBoms / 100, X.subtotal);
  if (pa(X.subtotal) + fre + oth - pa(X.discount) !== pa(X.taxable) && X.taxable > 0) bad('S', 'taxable = subtotal + freight + other - discount', (pa(X.subtotal) + fre + oth - pa(X.discount)) / 100, X.taxable);
  if (pa(X.taxable) + pa(X.gst) !== pa(X.grand)) bad('S', 'grand = taxable + gst', (pa(X.taxable) + pa(X.gst)) / 100, X.grand);
  if (!Number.isInteger(X.payable)) bad('S', 'payable is a whole rupee', X.payable, 'integer');
  if (Math.abs(X.roundOff) > 0.5 + 1e-9) bad('S', 'round-off within +-0.50', X.roundOff, '|x|<=0.5');
  if (pa(X.grand) + pa(X.roundOff) !== pa(X.payable)) bad('S', 'grand + round-off = payable', (pa(X.grand) + pa(X.roundOff)) / 100, X.payable);
  var base = (c.dBase === 'gross' ? pa(X.subtotal) + fre + oth : pa(X.subtotal));
  if (pa(X.discount) > base) bad('D', 'discount above its base', X.discount, base / 100);
  if (X.taxable < 0) bad('D', 'taxable negative', X.taxable, '>=0');
  if (c.gst && pa(X.gst) !== Number(rdiv(BigInt(pa(X.taxable)) * BigInt(c.rateI), 10000n))) bad('G', 'gst once on taxable', X.gst, 'round(taxable x rate)');
  if (!c.gst && X.gst !== 0) bad('G', 'gst when off', X.gst, 0);
}

/* ---------- part 1: pure function ---------- */
var cases = [];
for (var i = 0; i < N; i++) cases.push(genCase(i));
cases.forEach(function (c) {
  var inp = toInput(c), X = T.computeTotals(inp.boms, inp.opts);
  checkTotals(c, X, 'computeTotals'); bump('R+S+D+G');
  scanBad(X, c, 'result'); bump('N');
  ['rev', 'rot'].forEach(function (o) {
    var i2 = toInput(c, o), Y = T.computeTotals(i2.boms, i2.opts);
    ['subtotal', 'freight', 'other', 'discount', 'taxable', 'gst', 'grand', 'roundOff', 'payable', 'cost'].forEach(function (k) {
      if (!same(X[k], Y[k])) fail(c, 'O', 'order ' + o + ': ' + k + ' ' + X[k] + ' vs ' + Y[k]);
    });
  });
  bump('O');
});
/* hostile inputs straight into computeTotals: nothing may produce NaN / Infinity / -0 */
(function () {
  var weird = [-1, 0, 1e9, 1e400, -1e400, NaN, '1,5', '१२', ' ', '', null, undefined, 'abc', '1e3', true, [], {}, 1e21, 5e-324, -0, 0.005, 1.005, 2.675, 8.345];
  var k = 0;
  weird.forEach(function (w) {
    var combos = [
      [{ qty: 1, items: [{ qty: w, rate: 10 }] }], [{ qty: 1, items: [{ qty: 1, rate: w }] }], [{ qty: w, items: [{ qty: 1, rate: 10 }] }],
      [{ qty: 1, markup: w, items: [{ qty: 1, rate: 10 }] }], [{ qty: 1, items: [{ qty: 1, rate: 10, markup: w }] }]
    ];
    combos.forEach(function (bs) {
      [{ freight: w }, { other: w }, { discount: w, discountType: 'amount' }, { discount: w }, { gst: true, gstRate: w }, { defaultMarkup: w }].forEach(function (op) {
        var c = { id: 'weird' + (k++) }, X;
        try { X = T.computeTotals(bs, op); } catch (e) { fail(c, 'N', 'threw ' + e.message + ' for ' + JSON.stringify(op)); return; }
        scanBad(X, { id: c.id, inputs: JSON.stringify([bs, op]) }, 'result'); bump('weird');
        if (!Number.isInteger(X.payable) || X.taxable < 0) fail({ id: c.id }, 'N', 'weird result ' + JSON.stringify([bs, op]) + ' -> payable ' + X.payable + ' taxable ' + X.taxable);
      });
    });
  });
  var X = T.computeTotals([], {}); scanBad(X, { id: 'empty' }, 'r'); X = T.computeTotals(null, null); scanBad(X, { id: 'null' }, 'r');
})();
/* half-paisa boundaries */
(function () {
  [[50, 33.33, 66.67], [1.005, 0, 1.01], [2.675, 0, 2.68], [8.345, 0, 8.35], [0.145, 0, 0.15], [1.255, 0, 1.26], [10.075, 0, 10.08]].forEach(function (r) {
    var X = T.computeTotals([{ qty: 1, items: [{ qty: 1, rate: r[0], markup: r[1] }] }], {});
    var want = r[1] ? r[2] : r[2]; if (r[1] === 0) want = Math.round(r[0] * 1000) % 10 === 5 ? r[2] : r[2];
    if (X.subtotal !== r[2]) fail({ id: 'half' + r[0] }, 'R', 'rate ' + r[0] + ' margin ' + r[1] + ' gives ' + X.subtotal + ' expected ' + r[2]);
    bump('half');
  });
})();

/* ---------- part 2: the mock API (server path) and the browser path ---------- */
async function serverPart() {
  var L = require(path.join(ROOT, 'tests', 'lib-mock.js'));
  var M = await L.startMock(), base = M.url;
  var mgr = await L.login(base, 'manager'), adm = await L.login(base, 'admin'), usr = await L.login(base, 'user');
  var set = (await mgr.req('GET', 'settings')).body, lastRate = null, setUpd = set.updated_at;
  async function setRate(rate) {
    if (lastRate === rate) return;
    var r = await adm.req('PATCH', 'settings', { expected_updated_at: setUpd, gst_rate: rate });
    if (r.status !== 200) throw new Error('settings patch ' + r.status + ' ' + r.text);
    setUpd = r.body.updated_at; lastRate = rate;
  }
  function body(c) {
    return { quote: { customer_name: 'Fuzz', default_markup_pct: c.defMkI / 100, freight: c.freightP / 100, other_charges: c.otherP / 100, discount_type: c.dType, discount_value: c.dValI / 100,
      discount_base: c.dBase, gst_enabled: c.gst, boms: c.boms.map(function (b, bi) {
        var o = { name: 'BOM ' + (bi + 1), qty: b.qty, items: b.items.map(function (it) {
          var x = { product_id: it.pid, brand_id: it.bid, qty: it.qtyI / 1000, unit_cost_override: it.costI / 10000 }; if (it.mkI !== null) x.markup_pct = it.mkI / 100; return x; }) };
        if (b.mkI !== null) o.markup_pct = b.mkI / 100; return o; }) } };
  }
  function fromHeader(h, boms, extra) {
    return { lines: boms.map(function (b) { return { qty: b.qty, unitSell: b.unit_sell, amount: b.amount, items: b.items.map(function (it) { return { unitSell: it.unit_sell, amount: it.amount }; }) }; }),
      subtotal: h.subtotal, freight: h.freight, other: h.other_charges, discount: h.discount_amount, taxable: h.taxable, gst: h.gst_amount, grand: h.grand_total, roundOff: h.round_off, payable: h.payable,
      cost: h.cost ? h.cost.cost_total : undefined };
  }
  /* group by GST rate so the settings change is rare */
  var byRate = {}; cases.forEach(function (c) { (byRate[c.rateI] = byRate[c.rateI] || []).push(c); });
  var saved = [], sameCount = 0, refused = 0;
  for (var rateI of Object.keys(byRate)) {
    await setRate(+rateI / 100);
    for (var c of byRate[rateI]) {
      var inp = toInput(c), X = T.computeTotals(inp.boms, inp.opts);
      var rb = body(c);
      var pv = await mgr.req('POST', 'quotes/preview', { quote: rb.quote });
      if (c.costDec > 2 || c.dType === 'percent' && c.dValI > 10000) {
        if (c.costDec > 2 && pv.status === 400) { refused++; bump('S-refused-400'); continue; }
        if (c.dType === 'percent' && c.dValI > 10000 && pv.status === 400) { refused++; bump('S-refused-400'); continue; }
        if (c.costDec > 2 && pv.status === 200) fail(c, 'P', 'server accepted a cost with ' + c.costDec + ' decimals');
        if (pv.status !== 200) { fail(c, 'P', 'preview status ' + pv.status + ' ' + pv.text.slice(0, 200)); continue; }
      }
      if (pv.status !== 200) { fail(c, 'P', 'preview status ' + pv.status + ' ' + pv.text.slice(0, 200)); continue; }
      var Y = fromHeader(pv.body.header, pv.body.boms);
      checkTotals(c, Y, 'server preview'); bump('P-preview');
      ['subtotal', 'discount', 'taxable', 'gst', 'grand', 'payable', 'roundOff', 'cost'].forEach(function (k) {
        if (!same(Y[k], X[k])) fail(c, 'P', 'server preview ' + k + ' ' + Y[k] + ' vs computeTotals ' + X[k]);
      });
      sameCount++;
      if (saved.length < Math.min(600, N / 8) && R() < 0.3) {
        var pr = await mgr.req('POST', 'quotes', { quote: rb.quote });
        if (pr.status !== 201) { fail(c, 'P', 'save status ' + pr.status + ' ' + pr.text.slice(0, 200)); continue; }
        var q = pr.body.quote, g = (await mgr.req('GET', 'quotes/' + q.id)).body;
        var hd = function (qq) { return { subtotal: qq.subtotal, other_charges: qq.other_charges, freight: qq.freight, discount_amount: qq.discount_amount, taxable: qq.taxable, gst_amount: qq.gst_amount, grand_total: qq.grand_total, round_off: qq.round_off, payable: qq.payable, cost: qq.cost }; };
        var Z = fromHeader(hd(g), g.boms);
        checkTotals(c, Z, 'server saved GET'); bump('P-saved');
        ['subtotal', 'discount', 'taxable', 'gst', 'grand', 'payable', 'roundOff', 'cost'].forEach(function (k) { if (!same(Z[k], X[k])) fail(c, 'P', 'saved ' + k + ' ' + Z[k] + ' vs computeTotals ' + X[k]); });
        saved.push({ id: q.id, payable: g.payable, c: c });
      }
    }
  }
  /* list rows carry the same payable as the quote */
  var lr = []; for (var off = 0; off < saved.length; off += 200) lr = lr.concat((await mgr.req('GET', 'quotes?limit=200&offset=' + off)).body.rows);
  var lm = {}; lr.forEach(function (r) { lm[r.id] = r; });
  saved.forEach(function (s) { if (!lm[s.id] || lm[s.id].payable !== s.payable) fail(s.c, 'P', 'list row payable ' + (lm[s.id] && lm[s.id].payable) + ' vs ' + s.payable); bump('P-list'); });

  /* role user: matrix priced lines (product/brand pairs that have a matrix price), no markup keys, discount 0 */
  var pm = (await mgr.req('GET', 'prices')).body, pairs = pm.map(function (p) { return [p.product_id, p.brand_id]; });
  await setRate(18);
  var uCount = 0;
  for (var u = 0; u < Math.min(300, N / 10); u++) {
    var nb = ri(1, 3), boms = [];
    for (var b = 0; b < nb; b++) { var its = []; for (var k = 0; k < ri(1, 4); k++) { var pr2 = pick(pairs); its.push({ product_id: pr2[0], brand_id: pr2[1], qty: ri(1, 5000) / 100 }); } boms.push({ name: 'B' + b, qty: ri(1, 5), items: its }); }
    var qb = { customer_name: 'Fuzz U', freight: ri(0, 100000) / 100, other_charges: ri(0, 5000) / 100, gst_enabled: R() < 0.7, boms: boms };
    var pu = await usr.req('POST', 'quotes/preview', { quote: qb }), pmn = await mgr.req('POST', 'quotes/preview', { quote: qb });
    if (pu.status !== 200 || pmn.status !== 200) { fail({ id: 'user' + u }, 'U', 'preview ' + pu.status + '/' + pmn.status + ' ' + pu.text.slice(0, 120)); continue; }
    if (pu.body.header.payable !== pmn.body.header.payable || pu.body.header.taxable !== pmn.body.header.taxable) fail({ id: 'user' + u, qb: qb }, 'U', 'user payable ' + pu.body.header.payable + ' vs manager ' + pmn.body.header.payable);
    if (/unit_cost|markup|rate_source|"cost"/.test(pu.text)) fail({ id: 'user' + u }, 'U', 'cost key in the user answer: ' + (/unit_cost|markup|rate_source|"cost"/.exec(pu.text) || [])[0]);
    uCount++; bump('U');
    if (u % 10 === 0) {   /* the user's SAVED quote GET holds no cost either */
      var sv = await usr.req('POST', 'quotes', { quote: qb });
      if (sv.status !== 201) fail({ id: 'usave' + u }, 'U', 'user save ' + sv.status + ' ' + sv.text.slice(0, 160));
      else { var gg = await usr.req('GET', 'quotes/' + sv.body.quote.id); if (/unit_cost|markup|rate_source|"cost"/.test(gg.text)) fail({ id: 'usave' + u }, 'U', 'cost key in the user GET'); if (gg.body.payable !== pmn.body.header.payable) fail({ id: 'usave' + u }, 'U', 'saved payable differs from preview'); }
    }
  }
  M.close && M.close();
  return { sameCount: sameCount, refused: refused, saved: saved.length, uCount: uCount };
}

async function browserPart() {
  var L = require(path.join(ROOT, 'tests', 'lib-mock.js')), H = require(path.join(ROOT, 'tests', 'lib-srv-env.js'));
  var M = await L.startMock(); H.setBase(M.url);
  var E = H.serverEnv(); await H.signIn(E, 'manager'); await H.shim(E);
  await H.waitFor(function () { return E.run('SrvSales.ready') === true; }, 'sales data loaded');
  var mgr = await L.login(M.url, 'admin'), upd = (await mgr.req('GET', 'settings')).body.updated_at;
  var rate = null, n = 0, lim = Math.min(400, N / 6);
  for (var c of cases) {
    if (n >= lim) break; if (c.costDec > 2) continue;
    if (rate !== c.rateI) { var r = await mgr.req('PATCH', 'settings', { expected_updated_at: upd, gst_rate: c.rateI / 100 }); upd = r.body.updated_at; rate = c.rateI; E.run('Store.reset && 0'); }
    /* put the case into the builder as the app holds it and ask the app's own function */
    E.run('newQuote(true)');
    var bl = { boms: c.boms.map(function (b) { return { name: 'B', qty: b.qty, margin: b.mkI === null ? null : b.mkI / 100, items: b.items.map(function (it) { return { pid: String(it.pid), bid: String(it.bid), qty: it.qtyI / 1000, cr: it.costI / 10000, mr: it.mkI === null ? null : it.mkI / 100 }; }) }; }) };
    E.ctx.__bl = bl; E.ctx.__c = c;
    var out = E.run('(function(){ BLD.boms = __bl.boms; BLD.margin = __c.defMkI/100; BLD.freight = __c.freightP/100; BLD.other = __c.otherP/100; BLD.discount = __c.dValI/100; BLD.discType = __c.dType;' +
      ' BLD.gst = __c.gst; BLD.gstRate = __c.rateI/100; var T = calcQuoteTotals(BLD); return JSON.parse(JSON.stringify(T)); })()');
    /* the app has no discount base switch: only compare the cases the builder can express */
    if (c.dBase === 'gross') continue;
    checkTotals(c, out, 'browser calcQuoteTotals'); bump('B'); n++;
  }
  M.close && M.close();
  return n;
}

(async function () {
  var t0 = Date.now();
  var s = await serverPart(), b;
  try { b = await browserPart(); } catch (e) { b = 'browser env failed: ' + (e && e.message); fail({ id: 'browser' }, 'B', String(e && e.stack || e)); }
  console.log('qa-money-fuzz: ' + N + ' random quotes, seed ' + SEED + ', ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  console.log('  checks run: ' + JSON.stringify(counts));
  console.log('  server: ' + s.sameCount + ' previews equal to computeTotals, ' + s.saved + ' saved+GET+list, ' + s.refused + ' refused 400 (>2 cost decimals or percent>100), user quotes ' + s.uCount);
  console.log('  browser (app calcQuoteTotals): ' + b);
  if (failures.length) {
    console.log('FAILURES: ' + failures.length);
    failures.slice(0, 20).forEach(function (f) { console.log(' - case ' + f.id + ' [' + f.inv + '] ' + f.msg + '\n   inputs: ' + JSON.stringify(f.case, function (k, v) { return typeof v === 'bigint' ? String(v) : v; }).slice(0, 1500)); });
    process.exit(1);
  }
  console.log('ALL INVARIANTS HOLD');
  process.exit(0);
})().catch(function (e) { console.log('script error: ' + (e && e.stack || e)); process.exit(2); });
