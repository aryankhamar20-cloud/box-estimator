'use strict';
/*
 * (e) The money flow, with exact numbers. Needs the real SQL (compute_quote / save_quote / numbering / invoices / payments / POs), so it
 * is skipped in --fake mode.
 *
 *   1. parity: every "compare" fixture of tests/fixtures/totals-fixtures.json (97) priced through POST quotes/preview and compared
 *      field by field with the numbers of js/totals.js (the file is first re-checked against js/totals.js itself); the 11 "reject"
 *      fixtures must be refused with 400; a sample is also SAVED and read back
 *   2. a priced quote whose expected numbers come from js/totals.js (the same rules the browser uses), rate order, frozen rates and
 *      a re-price, customer snapshot, hand-typed number, user discount cap
 *   3. status machine, edit rules, two editors (409)
 *   4. financial-year numbering (rollover 31 Mar -> 1 Apr), invoices, payments, reversal, overpay, void / restore, cascades, PO
 *   5. 20 parallel creates over 3 sessions on 3 PHP servers: quote numbers and invoice numbers have no gap and no repeat
 *   6. dashboard figures equal the sums of the lists
 */
var fs = require('fs'), path = require('path');
var money = require('../lib/money');
var COSTS = require('./00-seed').COSTS;
var REPO = path.join(__dirname, '..', '..', '..');
var T = null;                                   // js/totals.js, loaded when the suite runs (a harness copy without the repo has none)

var FIXTURES = path.join(REPO, 'tests', 'fixtures', 'totals-fixtures.json');

function addDays(d, n) { var t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
function num(x) { return x === null || x === undefined ? x : Number(x); }
function qnoNum(q) { var m = /^Q-(\d+)$/.exec(q); return m ? Number(m[1]) : null; }

async function listAll(c, p, extra) {
  var rows = [], off = 0;
  for (;;) {
    var r = await c.get(p, { query: Object.assign({ limit: '200', offset: String(off) }, extra || {}) });
    if (r.status !== 200) throw new Error('listing ' + p + ' failed: ' + r.brief());
    rows = rows.concat(r.json.rows);
    if (r.json.rows.length < 200) return rows;
    off += 200;
  }
}

/** js/totals.js on the same input = what the database must give. */
function oracle(boms, o) {
  return T.computeTotals(boms, { defaultMarkup: o.defaultMarkup, freight: o.freight || 0, other: o.other || 0, discount: o.discount || 0,
    discountType: o.discountType || 'percent', discountBase: o.discountBase || 'subtotal', gst: !!o.gst, gstRate: o.gstRate === undefined ? 18 : o.gstRate });
}

/** The server's header numbers of a priced quote (compute_quote .header or save_quote .quote) as one comparable object. */
function headerOf(h) {
  return { subtotal: num(h.subtotal), freight: num(h.freight), other: num(h.other_charges), discount: num(h.discount_amount), taxable: num(h.taxable), gst: num(h.gst_amount),
    grand: num(h.grand_total), roundOff: num(h.round_off), payable: num(h.payable) };
}
function expectedHeader(t) { return { subtotal: t.subtotal, freight: t.freight, other: t.other, discount: t.discount, taxable: t.taxable, gst: t.gst, grand: t.grand, roundOff: t.roundOff, payable: t.payable }; }
function linesOf(boms) {
  return (boms || []).map(function (b) { return { qty: num(b.qty), unitSell: num(b.unit_sell), amount: num(b.amount), cost: b.cost ? num(b.cost.cost) : undefined,
    items: (b.items || []).map(function (i) { return { unitSell: num(i.unit_sell), amount: num(i.amount), cost: i.cost ? num(i.cost.cost) : undefined }; }) }; });
}
function expectedLines(t) { return t.lines.map(function (l) { return { qty: l.qty, unitSell: l.unitSell, amount: l.amount, cost: l.cost, items: l.items.map(function (i) { return { unitSell: i.unitSell, amount: i.amount, cost: i.cost }; }) }; }); }

module.exports = {
  name: '05-money', needsSql: true, title: 'money: 97 fixtures vs js/totals.js, saved numbers, frozen rates, status machine, FY numbering, invoices, payments, POs, parallel numbering, dashboard',
  run: async function (ctx, s) {
    T = require(path.join(REPO, 'js', 'totals.js'));
    var run = ctx.run, D = ctx.data, A = D.A, cA = ctx.companies.A, today = ctx.today;
    var m = await ctx.session('manager1'), admin = await ctx.session('admin1'), usr = await ctx.session('user1');
    var P1 = A.prod1.id, P2 = A.prod2.id, B1 = A.brand1.id, B2 = A.brand2.id;
    var created = [];                                          // every quote this suite made (for the end-of-suite checks)

    async function settings() { return (await admin.get('settings')).json; }
    async function setGst(rate) {
      var cur = await settings();
      if (Number(cur.gst_rate) === rate) return;
      var r = await admin.patch('settings', { expected_updated_at: cur.updated_at, gst_rate: rate });
      if (r.status !== 200) throw new Error('could not set the GST rate to ' + rate + ': ' + r.brief());
    }
    async function mkQuote(client, body, label) {
      var r = await client.post('quotes', { quote: body });
      s.status(r, 201, 'create quote: ' + label);
      if (r.status !== 201) throw new Error('quote not created: ' + label + ' ' + r.brief());
      created.push(r.json.quote.id);
      return r.json.quote;
    }
    function qbody(title, boms, o) {
      return Object.assign({ title: run + ' ' + title, customer_id: A.cust.id, customer_name: run + ' Customer A1', quote_date: today, freight: 0, other_charges: 0, gst_enabled: true, boms: boms }, o || {});
    }
    function box(name, qty, items) { return { name: name, qty: qty, items: items }; }
    function line(p, b, qty, extra) { return Object.assign({ product_id: p, brand_id: b, qty: qty }, extra || {}); }
    async function status(client, q, st, reason) {
      return client.post('quotes/' + q.id + '/status', Object.assign({ expected_updated_at: q.updated_at, status: st }, reason ? { reason: reason } : {}));
    }
    // restate a saved quote as an input that keeps its line ids (so frozen rates are kept)
    function restate(q, over) {
      return Object.assign({ title: q.title, customer_id: q.customer_id, customer_name: q.customer_name, quote_date: q.quote_date, freight: num(q.freight), other_charges: num(q.other_charges),
        discount_type: q.discount_type, discount_value: num(q.discount_value), discount_base: q.discount_base, gst_enabled: q.gst_enabled,
        boms: q.boms.map(function (b) { return { id: b.id, name: b.name, qty: num(b.qty), items: b.items.map(function (i) { return { id: i.id, product_id: i.product_id, brand_id: i.brand_id, qty: num(i.qty) }; }) }; }) }, over || {});
    }

    // ═══ 1. parity with js/totals.js ═══
    s.stepName('parity');
    var fx = JSON.parse(fs.readFileSync(FIXTURES, 'utf8')).fixtures;
    var stale = fx.filter(function (f) {
      var t = oracle(f.input.boms, { defaultMarkup: f.input.defaultMarkup, freight: f.input.freight, other: f.input.other, discount: f.input.discount, discountType: f.input.discountType, discountBase: f.input.discountBase, gst: f.input.gst, gstRate: f.input.gstRate });
      return JSON.stringify(expectedHeader(t)) !== JSON.stringify({ subtotal: f.expected.subtotal, freight: f.expected.freight, other: f.expected.other, discount: f.expected.discount, taxable: f.expected.taxable, gst: f.expected.gst, grand: f.expected.grand, roundOff: f.expected.roundOff, payable: f.expected.payable });
    });
    s.eq(stale.length, 0, 'the fixture file still matches js/totals.js (run node tools/gen-totals-fixtures.js if not): ' + stale.slice(0, 3).map(function (f) { return f.id; }).join(','));
    var compare = fx.filter(function (f) { return f.sql === 'compare'; }), reject = fx.filter(function (f) { return f.sql === 'reject'; });
    s.ok(compare.length >= 25, 'at least 25 fixtures are compared (' + compare.length + ')');
    compare.sort(function (a, b) { return (a.input.gst ? a.input.gstRate : -1) - (b.input.gst ? b.input.gstRate : -1); });
    function fxBody(f) {
      return qbody('fixture ' + f.id, f.input.boms.map(function (b) {
        var bom = { name: 'BOM', qty: b.qty, items: b.items.map(function (i) { var o = { product_id: P1, brand_id: B1, qty: i.qty, unit_cost_override: i.rate }; if (i.markup !== undefined && i.markup !== null) o.markup_pct = i.markup; return o; }) };
        if (b.markup !== undefined && b.markup !== null) bom.markup_pct = b.markup;
        return bom;
      }), { default_markup_pct: f.input.defaultMarkup, freight: f.input.freight, other_charges: f.input.other, discount_type: f.input.discountType, discount_value: f.input.discount,
        discount_base: f.input.discountBase, gst_enabled: f.input.gst });
    }
    var sample = 0, savedSample = [];
    for (var f of compare) {
      if (f.input.gst) await setGst(f.input.gstRate);
      var pv = await m.post('quotes/preview', { quote: fxBody(f) });
      if (pv.status !== 200) { s.status(pv, 200, f.id + ' preview (' + f.label + ')'); continue; }
      var got = headerOf(pv.json.header), want = expectedHeader(f.expected);
      got.cost = num(pv.json.header.cost && pv.json.header.cost.cost_total); want.cost = f.expected.cost;
      var gl = linesOf(pv.json.boms), wl = expectedLines(f.expected);
      var diff = Object.keys(want).filter(function (k) { return got[k] !== want[k]; });
      if (JSON.stringify(gl) !== JSON.stringify(wl)) diff.push('lines');
      s.ok(diff.length === 0, f.id + ' (' + f.label + ') differs in: ' + diff.join(', ') + ' server ' + JSON.stringify(got).slice(0, 200) + ' js ' + JSON.stringify(want).slice(0, 200));
      if (diff.length === 0 && sample++ % 8 === 0) savedSample.push(f);
    }
    for (var rf of reject) {
      var rr = await m.post('quotes/preview', { quote: fxBody(rf) });
      s.status(rr, 400, rf.id + ' must be refused (' + rf.label + ')');
    }
    await setGst(18);
    s.stepName('parity: save a sample');
    for (var sf of savedSample) {
      if (sf.input.gst) await setGst(sf.input.gstRate);
      var sv = await m.post('quotes', { quote: fxBody(sf) });
      s.status(sv, 201, sf.id + ' saved');
      if (sv.status !== 201) continue;
      created.push(sv.json.quote.id);
      s.eq(headerOf(sv.json.quote), expectedHeader(sf.expected), sf.id + ' the SAVED quote has the same numbers');
      var back = (await m.get('quotes/' + sv.json.quote.id)).json;
      s.eq(headerOf(back), expectedHeader(sf.expected), sf.id + ' and so does the quote read back');
      s.eq(num(back.cost.cost_total), sf.expected.cost, sf.id + ' cost total read back');
    }
    await setGst(18);

    // ═══ 2. a priced quote ═══
    s.stepName('priced quote');
    var boms1 = [box('Box 1', 2, [line(P1, B1, 4), line(P2, B1, 10)])];
    var opt1 = { freight: 150.5, other_charges: 20, discount_type: 'percent', discount_value: 5, discount_base: 'subtotal' };
    var q1 = await mkQuote(m, qbody('priced', boms1, opt1), 'priced');
    var t1 = oracle([{ qty: 2, items: [{ qty: 4, rate: COSTS.p1b1 }, { qty: 10, rate: COSTS.p2b1 }] }], { defaultMarkup: COSTS.markup, freight: 150.5, other: 20, discount: 5, gst: true, gstRate: 18 });
    s.eq(headerOf(q1), expectedHeader(t1), 'saved numbers = js/totals.js (cost 137.31 / 59.77, markup 23.5, freight, discount 5%, GST 18%)');
    s.eq(linesOf(q1.boms), expectedLines(t1), 'every BOM and line amount');
    s.match(q1.qno, /^Q-\d{4}$/, 'the quote number looks like Q-0001'); s.eq(q1.status, 'draft', 'a new quote is a draft'); s.eq(q1.revision, 1, 'revision 1');
    s.eq(num(q1.cost.cost_total), t1.cost, 'cost total (manager sees it)');
    s.eq(q1.customer_snapshot && q1.customer_snapshot.name, run + ' Customer A1', 'the customer is frozen into the quote');
    ctx.costNumbers.add(t1.cost);
    var pvU = await usr.post('quotes/preview', { quote: qbody('priced', boms1, opt1) });
    s.eq(headerOf(pvU.json.header), expectedHeader(t1), 'a user\'s preview shows the same sell numbers');
    var uq = await mkQuote(usr, qbody('user quote', boms1, Object.assign({}, opt1, { discount_value: 10 })), 'user quote with the maximum discount (10%)');
    var tu = oracle([{ qty: 2, items: [{ qty: 4, rate: COSTS.p1b1 }, { qty: 10, rate: COSTS.p2b1 }] }], { defaultMarkup: COSTS.markup, freight: 150.5, other: 20, discount: 10, gst: true, gstRate: 18 });
    s.eq(headerOf(uq), expectedHeader(tu), 'the user\'s quote has the same numbers (10% discount)');
    s.status(await usr.post('quotes', { quote: qbody('user too much', boms1, Object.assign({}, opt1, { discount_value: 10.01 })) }), [400, 403], 'a user cannot give more than the discount cap');
    s.status(await usr.post('quotes', { quote: qbody('user qno', boms1, { qno: 'MAN-1' }) }), 403, 'a user cannot type a quote number');
    var man = await mkQuote(m, qbody('hand typed', boms1, { qno: 'EQ-' + run.slice(4) }), 'hand-typed number');
    s.eq(man.qno, 'EQ-' + run.slice(4), 'the typed number is used'); s.eq(man.qno_manual, true, 'flagged as typed by hand');
    s.status(await m.post('quotes', { quote: qbody('hand typed twice', boms1, { qno: 'EQ-' + run.slice(4) }) }), 409, 'the same typed number twice');
    // rate order
    s.stepName('rate order');
    var tf = await m.post('bom-templates', { name: run + ' Template fixed', items: [{ product_id: P1, brand_id: B1, qty: 1, rate_override: 77.77, fixed_rate: true }] });
    s.status(tf, 201, 'a template with a fixed rate'); ctx.costNumbers.add(77.77);
    var ro = await mkQuote(m, qbody('rate order', [
      Object.assign(box('Manual', 1, [line(P1, B1, 1, { unit_cost_override: 99.99 })])),
      Object.assign(box('Template', 1, [line(P1, B1, 1)]), { template_id: tf.json.id }),
      box('Matrix', 1, [line(P1, B2, 1)]),
      box('Missing', 1, [line(P2, B2, 1)])], { pricelist_id: A.pl.id }), 'rate order');
    var srcOf = function (i) { return ro.boms[i].items[0].cost.rate_source; }, costOf = function (i) { return num(ro.boms[i].items[0].cost.unit_cost); };
    s.eq([costOf(0), srcOf(0)], [99.99, 'manual'], 'a typed cost beats everything');
    s.eq([costOf(1), srcOf(1)], [77.77, 'template'], 'a fixed template rate beats the pricelist and the matrix');
    s.eq(num(ro.boms[2].items[0].cost.unit_cost), COSTS.p1b2, 'brand 2 is not in the pricelist: the matrix price');
    s.eq(srcOf(2), 'matrix', 'source matrix');
    s.eq(costOf(3), 0, 'no price anywhere: priced at 0'); s.eq(ro.boms[3].items[0].price_missing, true, 'and flagged price_missing');
    var roW = (await m.post('quotes', { quote: qbody('rate order warn', [box('Missing', 1, [line(P2, B2, 1)])]) })).json; created.push(roW.quote.id);
    s.ok(Array.isArray(roW.warnings) && roW.warnings.length >= 1, 'a missing price gives a warning');
    var plq = await mkQuote(m, qbody('pricelist', [box('PL', 1, [line(P1, B1, 1), line(P2, B1, 1)])], { pricelist_id: A.pl.id }), 'pricelist quote');
    s.eq([num(plq.boms[0].items[0].cost.unit_cost), plq.boms[0].items[0].cost.rate_source], [COSTS.plRate, 'pricelist'], 'the pricelist price');
    s.eq([num(plq.boms[0].items[1].cost.unit_cost), plq.boms[0].items[1].cost.rate_source], [COSTS.p2b1, 'matrix'], 'a cell the pricelist lacks: the matrix');
    // frozen rates
    s.stepName('frozen rates');
    var fq = await mkQuote(m, qbody('frozen', boms1, opt1), 'frozen');
    var oldHeader = headerOf(fq);
    var cell = async function (c, p, b) { return (await m.put('prices', { cells: [{ brand_id: b, product_id: p, unit_cost: c }] })); };
    s.status(await cell(200.37, P1, B1), 200, 'the price of product 1 / brand 1 goes from 137.31 to 200.37 (not a round number: a sell figure of exactly 200 must not look like a leaked cost)'); ctx.costNumbers.add(200.37);
    await setGst(5);
    var fqNow = (await m.get('quotes/' + fq.id)).json;
    s.eq(headerOf(fqNow), oldHeader, 'a saved quote does not move when prices and GST change');
    var save0 = await m.put('quotes/' + fq.id, { expected_updated_at: fqNow.updated_at, quote: restate(fqNow, { note: 'saved again' }) });
    s.status(save0, 200, 'save the same quote again'); s.eq(headerOf(save0.json.quote), oldHeader, 'saving again keeps the frozen rates and the frozen GST rate');
    s.eq(save0.json.quote.revision, 2, 'revision counts up');
    var pvKeep = await m.post('quotes/preview', { quote_id: fq.id, quote: restate(save0.json.quote) });
    s.eq(headerOf(pvKeep.json.header), oldHeader, 'a preview of the saved quote also keeps the frozen numbers');
    var rep = await m.put('quotes/' + fq.id, { expected_updated_at: save0.json.quote.updated_at, reprice: true, quote: restate(save0.json.quote) });
    s.status(rep, 200, 're-price');
    var tNew = oracle([{ qty: 2, items: [{ qty: 4, rate: 200.37 }, { qty: 10, rate: COSTS.p2b1 }] }], { defaultMarkup: COSTS.markup, freight: 150.5, other: 20, discount: 5, gst: true, gstRate: 5 });
    s.eq(headerOf(rep.json.quote), expectedHeader(tNew), 're-price uses the new price (200) and the new GST rate (5%)');
    s.status(await usr.put('quotes/' + uq.id, { expected_updated_at: uq.updated_at, reprice: true, quote: restate(uq) }), 403, 'a user cannot re-price');
    var newer = await mkQuote(m, qbody('after the price change', boms1, opt1), 'new quote after the change');
    s.eq(headerOf(newer), expectedHeader(tNew), 'a NEW quote uses the new price and the new GST rate');
    await cell(COSTS.p1b1, P1, B1); await setGst(18);
    // customer snapshot
    s.stepName('customer snapshot');
    var cc = (await m.get('customers/' + A.cust.id)).json;
    s.status(await m.patch('customers/' + A.cust.id, { expected_updated_at: cc.updated_at, name: run + ' Customer A1 renamed' }), 200, 'rename the customer');
    var qs0 = (await m.get('quotes/' + q1.id)).json;
    s.eq(qs0.customer_snapshot.name, run + ' Customer A1', 'a quote keeps the customer name it was made with');
    var cc2 = (await m.get('customers/' + A.cust.id)).json;
    await m.patch('customers/' + A.cust.id, { expected_updated_at: cc2.updated_at, name: run + ' Customer A1' });

    // ═══ 3. status machine, edit rules, two editors ═══
    s.stepName('status machine');
    var sm = await mkQuote(m, qbody('status', [box('B', 1, [line(P1, B1, 1)])]), 'status quote');
    var st = sm;
    async function go(client, to, ok, why, reason) {
      var r = await status(client, st, to, reason);
      s.status(r, ok, why);
      if (r.status === 200) { s.eq(r.json.status, to, why + ': status is ' + to); st = r.json; }
      return r;
    }
    await go(m, 'sent', 200, 'draft -> sent'); s.ok(st.sent_at, 'sent_at is set');
    await go(m, 'draft', 200, 'sent -> draft'); s.ok(!st.sent_at, 'sent_at is cleared');
    await go(m, 'lost', 200, 'draft -> lost', 'price too high'); s.eq(st.lost_reason, 'price too high', 'lost_reason kept');
    await go(m, 'won', 200, 'lost -> won'); s.ok(st.won_at, 'won_at is set');
    await go(m, 'won', 409, 'won -> won (nothing to change)');
    var badSt = await m.post('quotes/' + st.id + '/status', { expected_updated_at: st.updated_at, status: 'invoiced' });
    s.status(badSt, 400, '"invoiced" cannot be set by hand');
    s.status(await m.post('quotes/' + st.id + '/status', { expected_updated_at: st.updated_at, status: 'nonsense' }), 400, 'an unknown status');
    s.status(await m.post('quotes/' + st.id + '/status', { expected_updated_at: '2020-01-01T00:00:00+00:00', status: 'sent' }), 409, 'a status change with a stale stamp');
    await go(m, 'void', 400, 'void without a reason');
    var vd = await go(m, 'void', 200, 'won -> void with a reason', 'e2e test'); s.eq(st.void_reason, 'e2e test', 'void_reason kept'); s.eq(st.qno, sm.qno, 'a void quote keeps its number');
    await go(m, 'draft', 409, 'void -> draft is not allowed');
    s.status(await m.post('quotes/' + st.id + '/restore', { expected_updated_at: st.updated_at }), 403, 'a manager cannot restore');
    var rs = await admin.post('quotes/' + st.id + '/restore', { expected_updated_at: st.updated_at });
    s.status(rs, 200, 'an administrator restores a void quote'); s.eq(rs.json.status, 'won', 'back to the status it had (won)'); st = rs.json;
    s.status(await admin.post('quotes/' + st.id + '/restore', { expected_updated_at: st.updated_at }), 409, 'restore of a quote that is not void');
    // users
    var ud = await mkQuote(usr, qbody('user draft', [box('B', 1, [line(P1, B1, 1)])]), 'user draft');
    var ue = await usr.put('quotes/' + ud.id, { expected_updated_at: ud.updated_at, quote: restate(ud, { note: 'edited by the owner' }) });
    s.status(ue, 200, 'a user edits their own DRAFT'); ud = ue.json.quote;
    var us = await status(usr, ud, 'sent'); s.status(us, 200, 'a user sends their own draft'); ud = us.json;
    s.status(await status(usr, ud, 'won'), 403, 'a user cannot mark a quote won');
    s.status(await status(usr, sm, 'sent'), [403, 409], 'a user cannot change a manager\'s quote');
    var sentEdit = await usr.put('quotes/' + ud.id, { expected_updated_at: ud.updated_at, quote: restate(ud, { note: 'edit after sending' }) });
    s.status(sentEdit, 403, 'a user cannot edit their own quote once it is sent (it is the manager\'s)');
    s.eq(sentEdit.json && sentEdit.json.error, 'A sent quote can only be changed by a manager.', 'the sentence of the database');
    s.status(await usr.put('quotes/' + man.id, { expected_updated_at: man.updated_at, quote: restate(man) }), [403, 409], 'a user cannot edit a quote they did not make');
    var wq = await status(m, ud, 'won'); s.status(wq, 200, 'the manager marks the user\'s quote won'); ud = wq.json;
    s.status(await usr.put('quotes/' + ud.id, { expected_updated_at: ud.updated_at, quote: restate(ud) }), [403, 409], 'the user can no longer edit it once it is won');
    // two editors
    s.stepName('two editors');
    var e1 = await mkQuote(m, qbody('two editors', [box('B', 1, [line(P1, B1, 1)])]), 'two editors');
    var m2 = await ctx.session('manager1', { fresh: true, tag: 'second-tab' });
    var tab1 = await m.get('quotes/' + e1.id), tab2 = await m2.get('quotes/' + e1.id);
    var w1 = await m.put('quotes/' + e1.id, { expected_updated_at: tab1.json.updated_at, quote: restate(tab1.json, { note: 'tab one' }) });
    s.status(w1, 200, 'the first editor saves');
    var w2 = await m2.put('quotes/' + e1.id, { expected_updated_at: tab2.json.updated_at, quote: restate(tab2.json, { note: 'tab two' }) });
    s.status(w2, 409, 'the second editor, who read the old version, is refused');
    s.eq((await m.get('quotes/' + e1.id)).json.note, 'tab one', 'the first editor\'s text is the one that stayed');

    // ═══ 4. financial-year numbering, invoices, payments ═══
    s.stepName('financial year');
    var fy = ctx.fyOf(today), boundary = (function () { var y = Number(today.slice(0, 4)); return (Number(today.slice(5, 7)) >= 4 ? y : y - 1) + '-04-01'; })();
    var before = addDays(boundary, -1), fyBefore = ctx.fyOf(before);
    s.eq(fyBefore === fy, false, 'the day before ' + boundary + ' is in another financial year (' + fyBefore + ' vs ' + fy + ')');
    async function wonQuote(date, title, boms) {
      var q = await mkQuote(m, qbody(title, boms || [box('B', 1, [line(P1, B1, 1)])], { quote_date: date }), title);
      var w = await status(m, q, 'won'); s.status(w, 200, title + ' marked won');
      return w.json;
    }
    async function invoice(client, q, date, note) {
      return client.post('quotes/' + q.id + '/invoice', Object.assign({ expected_updated_at: q.updated_at }, date ? { invoice_date: date } : {}, note ? { note: note } : {}));
    }
    var fa = await wonQuote(before, 'fy last day'), fb = await wonQuote(boundary, 'fy first day'), fc = await wonQuote(before, 'fy last day 2');
    var ia = await invoice(m, fa, before); s.status(ia, 201, 'invoice dated the last day of the old year');
    s.eq(ia.json && ia.json.invoice_no, 'INV/' + fyBefore + '/0001', 'the first invoice of ' + fyBefore + ' is /0001');
    var ib = await invoice(m, fb, boundary); s.status(ib, 201, 'invoice dated 1 April');
    s.eq(ib.json && ib.json.invoice_no, 'INV/' + fy + '/0001', 'the numbering restarts: first invoice of ' + fy + ' is /0001');
    var ic = await invoice(m, fc, before); s.status(ic, 201, 'a second invoice of the old year');
    s.eq(ic.json && ic.json.invoice_no, 'INV/' + fyBefore + '/0002', 'the old year goes on with /0002');
    s.eq(ia.json && ia.json.fy, fyBefore, 'fy stored');
    if (addDays(boundary, 5) <= today) {
      var late = await wonQuote(boundary, 'fy late'), early = await wonQuote(boundary, 'fy early');
      var il = await invoice(m, late, addDays(boundary, 5)); s.status(il, 201, 'invoice dated 5 days into the year');
      var ie = await invoice(m, early, addDays(boundary, 2));
      s.status(ie, 400, 'an invoice dated EARLIER than the previous one of the same year is refused');
      s.match(ie.error(), /earlier than the previous invoice/i, 'the sentence names the rule');
    } else s.skip('invoice date order inside a year (today is within 5 days of 1 April)');
    s.status(await invoice(m, fa, before), 409, 'a quote that is already invoiced cannot be invoiced again');
    var fut = await wonQuote(today, 'future date'); s.status(await invoice(m, fut, addDays(today, 1)), 400, 'an invoice dated tomorrow');
    s.status(await invoice(m, fut, addDays(today, -400)), 400, 'an invoice dated before the quote');
    s.status(await m.post('quotes/' + fut.id + '/invoice', { expected_updated_at: fut.updated_at, invoice_date: today, due_date: addDays(today, -1) }), 400, 'a due date before the invoice date');
    s.status(await invoice(usr, fut, today), 403, 'a user cannot invoice');
    s.status(await m.post('quotes/' + q1.id + '/invoice', { expected_updated_at: q1.updated_at }), 409, 'a draft cannot be invoiced');
    // the main invoice with payments
    s.stepName('invoice and payments');
    var mq = await wonQuote(today, 'invoice quote', boms1);
    var inv = await invoice(m, mq, today, 'e2e note');
    s.status(inv, 201, 'invoice from a won quote');
    var I = inv.json, amount = num(mq.payable);
    s.match(I.invoice_no, new RegExp('^INV/' + fy + '/\\d{4}$'), 'invoice number INV/' + fy + '/nnnn');
    s.eq([num(I.amount), num(I.paid_amount), num(I.balance), I.status], [amount, 0, amount, 'unpaid'], 'amount = the quote total, nothing paid, unpaid');
    s.eq(I.due_date, addDays(today, 15), 'due date = invoice date + 15 days (the company setting)');
    s.eq([num(I.subtotal), num(I.gst_amount), num(I.grand_total), num(I.round_off)], [num(mq.subtotal), num(mq.gst_amount), num(mq.grand_total), num(mq.round_off)], 'the invoice copies the quote\'s numbers');
    s.eq((await m.get('quotes/' + mq.id)).json.status, 'invoiced', 'the quote is now invoiced');
    s.status(await m.put('quotes/' + mq.id, { expected_updated_at: (await m.get('quotes/' + mq.id)).json.updated_at, quote: restate((await m.get('quotes/' + mq.id)).json) }), 409, 'an invoiced quote cannot be edited');
    var gi = await m.get('invoices/' + I.id); s.status(gi, 200, 'read the invoice'); s.eq(gi.json.payments, [], 'no payments yet');
    var pay1 = Math.floor(amount / 3), pay2 = amount - pay1;
    s.status(await m.post('invoices/' + I.id + '/payments', { paid_on: today, amount: 0, mode: 'Cash' }), 400, 'a payment of 0');
    s.status(await m.post('invoices/' + I.id + '/payments', { paid_on: today, amount: 10.005, mode: 'Cash' }), 400, 'a payment with 3 decimals');
    s.status(await m.post('invoices/' + I.id + '/payments', { paid_on: today, amount: 10, mode: 'Barter' }), 400, 'an unknown payment mode');
    s.status(await m.post('invoices/' + I.id + '/payments', { paid_on: addDays(today, 1), amount: 10, mode: 'Cash' }), 400, 'a payment dated tomorrow');
    s.status(await m.post('invoices/' + I.id + '/payments', { paid_on: addDays(today, -1), amount: 10, mode: 'Cash' }), 400, 'a payment dated before the invoice');
    s.status(await usr.post('invoices/' + I.id + '/payments', { paid_on: today, amount: 10, mode: 'Cash' }), 403, 'a user cannot take a payment');
    var p1 = await m.post('invoices/' + I.id + '/payments', { paid_on: today, amount: pay1, mode: 'UPI', reference: 'REF-' + run, note: 'first part' });
    s.status(p1, 201, 'a part payment');
    s.eq([num(p1.json.paid_amount), num(p1.json.balance), p1.json.status], [pay1, pay2, 'partial'], 'paid ' + pay1 + ', balance ' + pay2 + ', partial');
    s.eq(p1.json.payments.length, 1, 'one payment line'); s.eq(num(p1.json.payments[0].amount), pay1, 'its amount'); s.eq(p1.json.payments[0].reference, 'REF-' + run, 'its reference');
    var over = await m.post('invoices/' + I.id + '/payments', { paid_on: today, amount: pay2 + 1, mode: 'Cash' });
    s.status(over, 409, 'paying more than the balance'); s.has(over.error(), String(pay2), 'the sentence names the balance');
    s.eq(num((await m.get('invoices/' + I.id)).json.balance), pay2, 'a refused payment changed nothing');
    s.status(await m.post('invoices/' + I.id + '/void', { expected_updated_at: p1.json.updated_at, reason: 'x' }), 409, 'an invoice with money received cannot be voided');
    var p2 = await m.post('invoices/' + I.id + '/payments', { paid_on: today, amount: pay2, mode: 'Bank Transfer' });
    s.status(p2, 201, 'the rest'); s.eq([num(p2.json.paid_amount), num(p2.json.balance), p2.json.status], [amount, 0, 'paid'], 'paid in full');
    s.status(await m.post('invoices/' + I.id + '/payments', { paid_on: today, amount: 1, mode: 'Cash' }), 409, 'a payment on a paid invoice');
    // reversal
    var firstId = p2.json.payments[0].id;
    s.status(await m.post('payments/' + firstId + '/void', {}), 400, 'reverse a payment without a reason');
    s.status(await usr.post('payments/' + firstId + '/void', { reason: 'x' }), 403, 'a user cannot reverse a payment');
    var rv = await m.post('payments/' + firstId + '/void', { reason: 'bounced cheque ' + run });
    s.status(rv, 200, 'reverse a payment');
    s.eq([num(rv.json.paid_amount), num(rv.json.balance), rv.json.status], [pay2, pay1, 'partial'], 'the invoice is partial again: paid ' + pay2);
    s.eq(rv.json.payments.length, 3, 'the original, the second and a reversal line (nothing is deleted)');
    var orig = rv.json.payments.filter(function (x) { return x.id === firstId; })[0], revLine = rv.json.payments.filter(function (x) { return x.reversal_of === firstId; })[0];
    s.eq(orig.reversed, true, 'the original is marked reversed'); s.eq(num(revLine.amount), -pay1, 'the reversal line is negative'); s.eq(revLine.note, 'bounced cheque ' + run, 'with the reason');
    s.status(await m.post('payments/' + firstId + '/void', { reason: 'again' }), 409, 'reverse twice');
    s.status(await m.post('payments/' + revLine.id + '/void', { reason: 'undo' }), 409, 'a reversal cannot be reversed');
    var p3 = await m.post('invoices/' + I.id + '/payments', { paid_on: today, amount: pay1, mode: 'Cash' });
    s.eq(p3.json.status, 'paid', 'paying the gap makes it paid again');
    // void / restore of an invoice
    s.stepName('void and restore');
    var vq = await wonQuote(today, 'void invoice'), vi = await invoice(m, vq, today);
    s.status(vi, 201, 'an invoice to void');
    var vv = await m.post('invoices/' + vi.json.id + '/void', { expected_updated_at: vi.json.updated_at, reason: 'wrong customer' });
    s.status(vv, 200, 'void an unpaid invoice'); s.eq(vv.json.status, 'void', 'status void'); s.eq(vv.json.invoice_no, vi.json.invoice_no, 'the number is kept');
    s.eq((await m.get('quotes/' + vq.id)).json.status, 'won', 'the quote goes back to won');
    s.status(await m.post('invoices/' + vi.json.id + '/void', { expected_updated_at: vv.json.updated_at, reason: 'again' }), 409, 'void twice');
    s.status(await m.post('invoices/' + vi.json.id + '/payments', { paid_on: today, amount: 1, mode: 'Cash' }), 409, 'a void invoice takes no payment');
    var vq2 = (await m.get('quotes/' + vq.id)).json, vi2 = await invoice(m, vq2, today);
    s.status(vi2, 201, 'a new invoice for the same quote');
    s.ok(vi2.json.invoice_no !== vi.json.invoice_no && Number(vi2.json.seq) > Number(vv.json.seq), 'a new number; the old one is never reused (' + vi.json.invoice_no + ' -> ' + vi2.json.invoice_no + ')');
    s.status(await m.post('invoices/' + vi.json.id + '/restore', { expected_updated_at: vv.json.updated_at }), 403, 'a manager cannot restore an invoice');
    s.status(await admin.post('invoices/' + vi.json.id + '/restore', { expected_updated_at: vv.json.updated_at }), 409, 'restore while another live invoice exists');
    var vv2 = await m.post('invoices/' + vi2.json.id + '/void', { expected_updated_at: vi2.json.updated_at, reason: 'second void' });
    s.status(vv2, 200, 'void the second invoice');
    var rst = await admin.post('invoices/' + vi.json.id + '/restore', { expected_updated_at: vv.json.updated_at });
    s.status(rst, 200, 'an administrator restores the first invoice'); s.eq(rst.json.status, 'unpaid', 'unpaid again'); s.eq((await m.get('quotes/' + vq.id)).json.status, 'invoiced', 'the quote is invoiced again');
    // cascades
    s.stepName('void cascade');
    var cq = await wonQuote(today, 'cascade'), ci = await invoice(m, cq, today); s.status(ci, 201, 'cascade: invoice');
    var cpo = await m.post('quotes/' + cq.id + '/purchase-order', {}); s.status(cpo, 201, 'cascade: purchase order');
    var cq1 = (await m.get('quotes/' + cq.id)).json;
    s.status(await status(usr, cq1, 'void', 'user'), 403, 'a user cannot void');
    var cv = await status(m, cq1, 'void', 'cascade test ' + run);
    s.status(cv, 200, 'void the quote');
    var ciV = (await m.get('invoices/' + ci.json.id)).json, cpoV = (await m.get('purchase-orders/' + cpo.json.id)).json;
    s.eq(ciV.status, 'void', 'its unpaid invoice went void with it'); s.eq(num(ciV.voided_with_quote), cq.id, 'marked as voided with the quote'); s.match(ciV.void_reason, /voided/i, 'with a reason that says why');
    s.ok(cpoV.void_at, 'its purchase order went void with it');
    s.status(await m.post('invoices/' + ci.json.id + '/restore', { expected_updated_at: ciV.updated_at }), 403, 'a manager cannot restore the invoice');
    s.status(await admin.post('invoices/' + ci.json.id + '/restore', { expected_updated_at: ciV.updated_at }), 409, 'an invoice voided with its quote comes back only with the quote');
    var cr = await admin.post('quotes/' + cq.id + '/restore', { expected_updated_at: cv.json.updated_at });
    s.status(cr, 200, 'restore the quote'); s.eq(cr.json.status, 'invoiced', 'back to invoiced');
    s.eq((await m.get('invoices/' + ci.json.id)).json.status, 'unpaid', 'the invoice came back'); s.ok(!(await m.get('purchase-orders/' + cpo.json.id)).json.void_at, 'the purchase order came back');
    // blocked by money
    var bq = await wonQuote(today, 'blocked by money'), bi = await invoice(m, bq, today);
    await m.post('invoices/' + bi.json.id + '/payments', { paid_on: today, amount: 1, mode: 'Cash' });
    var bq1 = (await m.get('quotes/' + bq.id)).json;
    var bv = await status(m, bq1, 'void', 'blocked'); s.status(bv, 409, 'a quote whose invoice has money cannot be voided'); s.match(bv.error(), /payment/i, 'the sentence says why');

    // ═══ purchase orders ═══
    s.stepName('purchase orders');
    var pq = await wonQuote(today, 'po', [box('Box A', 2, [line(P1, B1, 3), line(P2, B1, 1)]), box('Box B', 3, [line(P1, B1, 2)]), box('Box C', 1, [line(P1, B1, 1, { unit_cost_override: 100 })])]);
    var po = await m.post('quotes/' + pq.id + '/purchase-order', {});
    s.status(po, 201, 'create a purchase order from a won quote');
    var PO = po.json;
    s.match(PO.po_no, new RegExp('^PO/' + fy + '/\\d{4}$'), 'PO number PO/' + fy + '/nnnn'); s.eq(PO.status, 'pending', 'pending');
    s.eq(PO.items.length, 3, 'lines are consolidated by product + brand + cost: 3 lines');
    var byCost = function (p, c) { return PO.items.filter(function (i) { return i.product_id === p && num(i.unit_cost) === c; })[0]; };
    s.eq(num(byCost(P1, COSTS.p1b1) && byCost(P1, COSTS.p1b1).qty), 12, 'product 1 at 137.31: 3 x 2 + 2 x 3 = 12');
    s.eq(num(byCost(P2, COSTS.p2b1) && byCost(P2, COSTS.p2b1).qty), 2, 'product 2: 1 x 2 = 2');
    s.eq(num(byCost(P1, 100) && byCost(P1, 100).qty), 1, 'product 1 at a different cost stays a separate line (1)');
    s.status(await m.post('quotes/' + pq.id + '/purchase-order', {}), 409, 'one live purchase order per quote');
    s.status(await usr.get('purchase-orders/' + PO.id), 403, 'a user cannot read a purchase order');
    var l1 = byCost(P1, COSTS.p1b1), l2 = byCost(P2, COSTS.p2b1);
    s.status(await m.patch('purchase-orders/' + PO.id, { expected_updated_at: PO.updated_at, status: 'ordered' }), 200, 'ordered, set by hand');
    var r1 = await m.patch('purchase-orders/' + PO.id + '/items/' + l1.id, { expected_updated_at: l1.updated_at, received_qty: 5, vendor: 'Vendor ' + run, po_note: 'x' });
    s.status(r1, 200, 'receive 5 of 12'); s.eq(num(r1.json.received_qty), 5, 'received 5');
    s.eq((await m.get('purchase-orders/' + PO.id)).json.status, 'partial', 'the PO is partial');
    s.status(await m.patch('purchase-orders/' + PO.id + '/items/' + l1.id, { expected_updated_at: l1.updated_at, received_qty: 6 }), 409, 'the same line with the old stamp');
    var r1b = await m.patch('purchase-orders/' + PO.id + '/items/' + l1.id, { expected_updated_at: r1.json.updated_at, received_qty: 12 });
    s.status(r1b, 200, 'receive the rest of line 1');
    s.eq((await m.get('purchase-orders/' + PO.id)).json.status, 'partial', 'still partial while other lines are open');
    var l3 = byCost(P1, 100);
    await m.patch('purchase-orders/' + PO.id + '/items/' + l2.id, { expected_updated_at: l2.updated_at, received_qty: 2 });
    var r3 = await m.patch('purchase-orders/' + PO.id + '/items/' + l3.id, { expected_updated_at: l3.updated_at, received_qty: 1 });
    s.eq((await m.get('purchase-orders/' + PO.id)).json.status, 'complete', 'everything received: complete');
    var r3b = await m.patch('purchase-orders/' + PO.id + '/items/' + l3.id, { expected_updated_at: r3.json.updated_at, received_qty: 0 });
    s.eq((await m.get('purchase-orders/' + PO.id)).json.status, 'partial', 'taking a receipt back moves the status back');
    var poNow = (await m.get('purchase-orders/' + PO.id)).json;
    var vp = await m.post('purchase-orders/' + PO.id + '/void', { expected_updated_at: poNow.updated_at, reason: 'x' });
    s.status(vp, 409, 'a purchase order with goods received cannot be cancelled');
    var vq3 = (await m.get('quotes/' + pq.id)).json;
    s.status(await status(m, vq3, 'void', 'goods'), 409, 'nor can its quote be voided');
    // quote changed after the PO
    var pqe = await m.put('quotes/' + pq.id, { expected_updated_at: vq3.updated_at, quote: restate(vq3, { boms: vq3.boms.map(function (b, i) { return { id: b.id, name: b.name, qty: i === 0 ? 4 : num(b.qty), items: b.items.map(function (x) { return { id: x.id, product_id: x.product_id, brand_id: x.brand_id, qty: num(x.qty) }; }) }; }) }) });
    s.status(pqe, 200, 'a manager edits a won quote that has a purchase order');
    var poFlag = (await m.get('purchase-orders/' + PO.id)).json;
    s.eq(poFlag.quote_changed, true, 'the purchase order is flagged "quote changed"');
    var rvw = await m.post('purchase-orders/' + PO.id + '/reviewed', { expected_updated_at: poFlag.updated_at });
    s.status(rvw, 200, 'reviewed'); s.eq(rvw.json.quote_changed, false, 'the flag is cleared');
    var po2 = await wonQuote(today, 'po void'), po2c = await m.post('quotes/' + po2.id + '/purchase-order', {});
    var pv2 = await m.post('purchase-orders/' + po2c.json.id + '/void', { expected_updated_at: po2c.json.updated_at, reason: 'not needed' });
    s.status(pv2, 200, 'cancel an untouched purchase order'); s.ok(pv2.json.void_at, 'void_at set');
    s.status(await m.post('quotes/' + po2.id + '/purchase-order', {}), 201, 'a new purchase order for the same quote after the first was cancelled');

    // ═══ 5. parallel numbering ═══
    s.stepName('parallel numbering');
    var sess = [];
    for (var k = 0; k < 3; k++) sess.push(await ctx.session('manager1', { fresh: true, tag: 'par' + k, base: ctx.bases[k % ctx.bases.length] }));
    var N = 20;
    var made = await Promise.all(Array.from({ length: N }, function (_, i) {
      return sess[i % 3].post('quotes', { quote: qbody('parallel ' + i, [box('B', 1, [line(P1, B1, 1 + i)])]) });
    }));
    made.forEach(function (r, i) { s.status(r, 201, 'parallel create #' + i); });
    var okMade = made.filter(function (r) { return r.status === 201; }).map(function (r) { return r.json.quote; });
    okMade.forEach(function (q) { created.push(q.id); });
    var nums = okMade.map(function (q) { return qnoNum(q.qno); }).sort(function (a, b) { return a - b; });
    s.eq(new Set(nums).size, okMade.length, 'no quote number was given twice');
    s.eq(nums.length ? nums[nums.length - 1] - nums[0] : -1, okMade.length - 1, 'the ' + okMade.length + ' parallel numbers are consecutive (no gap): ' + nums.join(','));
    var wons = await Promise.all(okMade.map(function (q, i) { return status(sess[i % 3], q, 'won'); }));
    wons.forEach(function (r, i) { s.status(r, 200, 'parallel won #' + i); });
    var wonQs = wons.filter(function (r) { return r.status === 200; }).map(function (r) { return r.json; });
    var invs = await Promise.all(wonQs.map(function (q, i) { return invoice(sess[i % 3], q, today); }));
    invs.forEach(function (r, i) { s.status(r, 201, 'parallel invoice #' + i); });
    var invNos = invs.filter(function (r) { return r.status === 201; }).map(function (r) { return Number(/\/(\d+)$/.exec(r.json.invoice_no)[1]); }).sort(function (a, b) { return a - b; });
    s.eq(new Set(invNos).size, invNos.length, 'no invoice number was given twice');
    s.eq(invNos.length ? invNos[invNos.length - 1] - invNos[0] : -1, invNos.length - 1, 'the ' + invNos.length + ' parallel invoice numbers are consecutive: ' + invNos.join(','));
    // the whole company: quote numbers 1..N per prefix Q, invoice numbers 1..N per year
    var allQ = await listAll(m, 'quotes');
    var qn = allQ.map(function (q) { return qnoNum(q.qno); }).filter(function (x) { return x !== null; }).sort(function (a, b) { return a - b; });
    s.eq(qn, qn.map(function (_, i) { return i + 1; }), 'ALL quote numbers of the company (void ones included) are Q-0001 .. Q-' + String(qn.length).padStart(4, '0') + ' without a gap');
    s.eq(new Set(allQ.map(function (q) { return q.qno; })).size, allQ.length, 'and no number appears twice');
    var allI = await listAll(m, 'invoices');
    var byFy = {};
    allI.forEach(function (i) { (byFy[i.fy] = byFy[i.fy] || []).push(Number(/\/(\d+)$/.exec(i.invoice_no)[1])); });
    Object.keys(byFy).forEach(function (y) {
      var ns = byFy[y].sort(function (a, b) { return a - b; });
      s.eq(ns, ns.map(function (_, i) { return i + 1; }), 'ALL invoice numbers of ' + y + ' (void ones included) run 1..' + ns.length + ' without a gap');
    });

    // ═══ 6. dashboard equals the lists ═══
    s.stepName('dashboard');
    var quotes = await listAll(m, 'quotes'), live = quotes.filter(function (q) { return q.status !== 'void'; });
    var invoices = await listAll(m, 'invoices');
    var sum = function (arr, f) { var t = 0; arr.forEach(function (x) { t = money.add(t, f(x)); }); return t; };
    var dash = (await m.get('dashboard')).json, dq = dash.quotes;
    s.eq(dq.total, live.length, 'dashboard: quote total = the list without void quotes');
    ['draft', 'sent', 'won', 'lost', 'invoiced'].forEach(function (stt) {
      var rows = live.filter(function (q) { return q.status === stt; });
      s.eq([dq.by_status[stt] ? dq.by_status[stt].count : 0, dq.by_status[stt] ? num(dq.by_status[stt].value) : 0], [rows.length, sum(rows, function (q) { return num(q.payable); })], 'dashboard: ' + stt + ' count and value = the list');
    });
    var wonRows = live.filter(function (q) { return q.status === 'won' || q.status === 'invoiced'; }), openRows = live.filter(function (q) { return q.status === 'draft' || q.status === 'sent'; }), lostRows = live.filter(function (q) { return q.status === 'lost'; });
    s.eq([dq.won_count, num(dq.won_value)], [wonRows.length, sum(wonRows, function (q) { return num(q.payable); })], 'dashboard: won count and value (won + invoiced)');
    s.eq([dq.open_count, num(dq.pipeline_value)], [openRows.length, sum(openRows, function (q) { return num(q.payable); })], 'dashboard: open count and pipeline value (draft + sent)');
    s.eq(dq.lost_count, lostRows.length, 'dashboard: lost count');
    s.eq(num(dq.win_rate), wonRows.length + lostRows.length > 0 ? Math.round(wonRows.length / (wonRows.length + lostRows.length) * 100) : 0, 'dashboard: win rate');
    var di = dash.invoices, liveInv = invoices.filter(function (i) { return i.status !== 'void'; }), openInv = invoices.filter(function (i) { return i.status === 'unpaid' || i.status === 'partial'; }), od = invoices.filter(function (i) { return i.is_overdue; });
    s.eq(di.count, liveInv.length, 'dashboard: invoice count = the list without void ones');
    s.eq(num(di.pending_amount), sum(openInv, function (i) { return num(i.balance); }), 'dashboard: pending amount = balances of unpaid and partial invoices');
    s.eq(num(di.received_amount), sum(liveInv, function (i) { return num(i.paid_amount); }), 'dashboard: received amount = paid amounts');
    s.eq([di.overdue_count, num(di.overdue_amount)], [od.length, sum(od, function (i) { return num(i.balance); })], 'dashboard: overdue count and amount');
    var du = (await usr.get('dashboard')).json;
    s.eq(du.quotes, dq, 'a user\'s dashboard has the same quote figures');
    s.ok(du.invoices === undefined && du.avg_markup_pct === undefined, 'and nothing else');
    s.ok(dash.avg_markup_pct === undefined || typeof dash.avg_markup_pct === 'number', 'average markup is a number for the manager');
    s.eq((await m.get('invoices', { query: { status: 'paid', limit: '200' } })).json.rows.every(function (i) { return i.status === 'paid' && num(i.balance) === 0; }), true, 'the invoice list filter "paid" returns paid invoices with balance 0');
  }
};
