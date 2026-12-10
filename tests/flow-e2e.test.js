/* End to end, server mode: price table -> BOM template -> inquiry -> quote -> sent -> won -> product order -> print.
   Every amount is worked out here a second time and compared with what the app shows and saves. */
var L = require('./lib-mock.js');
var H = require('./lib-srv-env.js');
var waitFor = H.waitFor, sleep = H.sleep;
setTimeout(function () { console.log('flow-e2e.test.js: TIMED OUT'); process.exit(1); }, 150000).unref();
var pass = 0, fail = 0;
function check(name, got, want) {
  var ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass++; else fail++;
  console.log((ok ? '  ok   ' : '  FAIL ') + name + ' = ' + JSON.stringify(got) + (ok ? '' : '   expected ' + JSON.stringify(want)));
}
function r2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

(async function () {
  var M = await L.startMock();
  H.setBase(M.url);
  var E = H.serverEnv();
  await H.signIn(E, 'manager');
  await H.shim(E);
  await waitFor(function () { return E.run('SrvSales.ready') === true; }, 'data loaded');
  E.run('var __t = []; toast = function (m) { __t.push(String(m)); }; toastEMS = toast; go = function () {};');
  var J = function (s) { return E.run('JSON.parse(JSON.stringify(' + s + '))'); };

  console.log('1. Price table');
  var base = J('DB.boms[0]'), a = base.items[0], b = base.items[1];
  var set = async function (it, v) { await E.run('MastersSrv.savePrices([{ bid: ' + JSON.stringify(it.bid) + ', pid: ' + JSON.stringify(it.pid) + ', v: ' + v + ' }], "the price")'); };
  var price = function (it) { return E.run('gP(' + JSON.stringify(it.bid) + ',' + JSON.stringify(it.pid) + ')'); };
  await set(a, 210.55); await set(b, 480);
  check('price of product A in the table', price(a), 210.55);
  check('price of product B in the table', price(b), 480);

  console.log('2. BOM template (create)');
  var tpl = { n: 'Flow test DCDB', cat: base.cat, specs: '1 in 1 out', tags: [], items: [{ pid: a.pid, bid: a.bid, qty: 3 }, { pid: b.pid, bid: b.bid, qty: 2 }] };
  await E.run('MastersSrv.saveTemplate(null, ' + JSON.stringify(tpl) + ')');
  await sleep(300);
  var t = J('DB.boms.filter(function (x) { return x.n === "Flow test DCDB"; })[0] || null');
  check('template saved with its lines', t && t.items.map(function (i) { return i.qty; }), [3, 2]);

  console.log('3. Inquiry -> quote (2 boxes, margin 25%, freight 100, discount 5%, GST)');
  E.run('newQuote(true)');
  E.run('s1AddBom(' + JSON.stringify(String(t.id)) + ')');
  E.run('BLD.boms[0].qty = 2; BLD.customer = "Inquiry Test Farm"; BLD.project = "Pump house"; BLD.margin = 25; BLD.boms[0].margin = 25; BLD.freight = 100; BLD.discount = 5; BLD.discType = "percent"; BLD.gst = true;');
  check('rates fetched from the price table', J('BLD.boms[0].items.map(function (i) { return i.rate; })'), [210.55, 480]);
  var rate = E.run('coGstRate()');
  var cost = r2(210.55 * 3 + 480 * 2);
  console.log('     my calculation: cost of one box ' + cost + ', GST ' + rate + '%');

  console.log('4. Save');
  E.run('saveQuote()');
  await waitFor(function () { return E.run('BLD._origId != null && !_bldDirty()'); }, 'saved');
  var id = E.run('BLD._origId');
  var Q = function () { return J('_byId(DB.quotes, ' + id + ')'); };
  var q = Q(), T = q.totals;
  console.log('     server totals: ' + JSON.stringify(T));
  var unit = r2(r2(210.55 * 1.25) * 3 + r2(480 * 1.25) * 2), sub = r2(unit * 2);
  check('BOM selling total (margin on each line, x 2 boxes)', T.bomTotal !== undefined ? T.bomTotal : T.sell !== undefined ? T.sell : T.subtotal, sub);
  var disc = r2((sub) * 0.05), taxable = r2(sub - disc + 100), gst = r2(taxable * rate / 100);
  console.log('     my calculation: sell ' + sub + ', discount ' + disc + ', freight 100, taxable ' + taxable + ', GST ' + gst + ', payable ' + r2(taxable + gst));
  check('payable (to 1 rupee)', Math.abs(T.payable - r2(taxable + gst)) < 1.01, true);
  var shown = E.run('SalesUtils.quotePayable(_byId(DB.quotes, ' + id + '))');
  check('list shows the same payable as the server', shown, T.payable);

  console.log('5. Price changes after the quote');
  await set(a, 250);
  check('table has the new price', price(a), 250);
  check('the saved quote keeps its amount', Q().totals.payable, T.payable);

  console.log('6. Sent -> Won -> Product order');
  E.run('updQSt(' + id + ', "sent")'); await sleep(500);
  check('status', Q().status, 'sent');
  E.run('askConfirm = function (m, o, y) { if (typeof o === "function") y = o; y(); }; updQSt(' + id + ', "won")'); await sleep(600);
  check('status', Q().status, 'won');
  E.run('genPur(' + id + ')');
  await waitFor(function () { return E.run('DB.purchases.length') > 0; }, 'order');
  await sleep(300);
  var po = J('DB.purchases[0]');
  check('order quantities = line qty x 2 boxes', po.items.map(function (i) { return i.qty; }).sort(), [4, 6]);
  check('order rates = the rates of the quote, not the new price', po.items.map(function (i) { return i.pRate; }).sort(), [210.55, 480]);

  console.log('7. Print');
  E.run('window.__p = ""; _openPrintWindow = function (t, c, b) { window.__p = b; return true; }; printQuote([0], false, quoteView(_byId(DB.quotes, ' + id + '), { useStored: true }))');
  await waitFor(function () { return E.run('window.__p.length') > 0; }, 'print');
  var money = E.run('fmtm(' + T.payable + ')');
  check('the printed quotation carries the same payable', E.run('window.__p.indexOf(' + JSON.stringify(money) + ') >= 0'), true);
  console.log('8. BOM template (manage: edit, copy)');
  var tpl2 = { n: t.n, cat: t.cat, specs: '1 in 1 out', tags: [], items: [{ pid: a.pid, bid: a.bid, qty: 5 }, { pid: b.pid, bid: b.bid, qty: 2 }] };
  await E.run('MastersSrv.saveTemplate(gBom(' + JSON.stringify(t.id) + '), ' + JSON.stringify(tpl2) + ')'); await sleep(400);
  check('template quantity changed', J('gBom(' + JSON.stringify(t.id) + ').items.map(function (i) { return i.qty; })'), [5, 2]);
  check('the old quote is not touched by the template edit', Q().totals.payable, T.payable);
  var count = E.run('DB.boms.length');
  E.run('cloneBom(' + JSON.stringify(t.id) + ')'); await sleep(900);
  check('copy of the template added', E.run('DB.boms.length') - count, 1);
  console.log('9. New version of the won quote');
  E.run('newVersion(' + id + ')'); await sleep(1500);
  console.log('     rates in the new version: ' + JSON.stringify(J('BLD.boms[0].items.map(function (i) { return [i.rate, i.cr, i.qty]; })')) + ' (table now: ' + price(a) + ', ' + price(b) + ')');
  var toasts = J('__t.slice(-3)');
  console.log('     last messages: ' + toasts.join(' | '));

  await M.close();
  console.log('flow-e2e.test.js: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(function (e) { console.log('flow-e2e.test.js: crashed: ' + (e && e.stack)); process.exit(1); });
