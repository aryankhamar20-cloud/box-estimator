/* Coverage steps of INFO-A (Dashboard, Quotes, quote builder, quote view / print / status):  the plain page walk cannot open dialogs or builder steps.
 *   node tools/mock-api.js 8851
 *   node tools/info-coverage.js --port 8851 --as admin --steps tools/info-coverage-a.js
 * It saves one fictional quote (the mock keeps it in memory), then opens each state and calls visit('name'). Every step is wrapped: one failure does not stop the rest. */
'use strict';
module.exports = async function (page, visit) {
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var ev = function (fn, a) { return page.evaluate(fn, a); };
  var step = async function (name, fn) { try { await fn(); await sleep(350); await visit(name); } catch (e) { console.log('step ' + name + ' failed: ' + e.message); } };
  var closeAll = function () { return ev(function () { try { closeMo(); } catch (e) {} try { closeNotes(); } catch (e) {} }); };

  // dashboard: the chart data tables
  await ev(function () { go('dash'); }); await sleep(600);
  await step('dash+chart-data', async function () { await ev(function () { document.querySelectorAll('.chart-toggle').forEach(function (b) { b.click(); }); }); });

  // builder step 1 (template cards + customer)
  await ev(function () { newQuote(true); }); await sleep(600);
  await step('build-1', async function () {});
  await step('build-1+preview', async function () { await ev(function () { s1Preview(DB.boms[0].id); }); });
  await closeAll();
  await step('build-1+cost', async function () { await ev(function () { showBomBreakdown(DB.boms[0].id); }); });
  await closeAll();
  await ev(function () { document.getElementById('s1-cust').value = 'Sun Fields Pvt Ltd'; custTyped(document.getElementById('s1-cust')); BLD.title = 'Rooftop 5 kW'; });
  await ev(function () { s1AddBom(DB.boms[0].id); }); await sleep(600);
  await ev(function () { s1AddBom(DB.boms[1] ? DB.boms[1].id : DB.boms[0].id); }); await sleep(600);
  await step('build-1+added', async function () {});

  // step 2
  await ev(function () { BLD.step = 2; go('build'); }); await sleep(500);
  await step('build-2', async function () {});
  await step('build-2+breakdown', async function () { await ev(function () { showBomBreakdownForQuote(0); }); });
  await closeAll();
  await step('build-2+refresh', async function () { await ev(function () { refreshPrices(); }); });
  await closeAll();
  await step('build-2+optimizer', async function () { await ev(function () { showMarginOptimizer(); }); });
  await closeAll();
  await step('build-2+save-template', async function () { await ev(function () { if (typeof saveBomAsTemplate === 'function') saveBomAsTemplate(); }); });
  await closeAll();
  await ev(function () { BLD.boms[0].items[0].cr = 1234; go('build'); }); await sleep(500);
  await step('build-2+override-rate', async function () {});

  // step 3 with every charge switched on
  await ev(function () { BLD.step = 3; BLD.freight = 500; BLD.other = 250; BLD.discount = 5; BLD.discType = 'percent'; BLD.gst = true; BLD.site = 'Plot 7, Demo Road'; go('build'); updSum(); }); await sleep(500);
  await step('build-3', async function () {});
  // step 4
  await ev(function () { BLD.step = 4; go('build'); }); await sleep(500);
  await step('build-4', async function () {});

  // save, then the list
  await ev(function () { saveQuote(); }); await sleep(1500);
  await ev(function () { var ok = document.getElementById('mo-ok') || document.querySelector('#mo-f .bA'); if (document.getElementById('mo') && ok && /anyway/i.test(ok.textContent)) ok.click(); }); await sleep(1500);
  await ev(function () { go('quotes'); }); await sleep(800);
  await step('quotes-list', async function () {});
  await step('quotes-list+filters', async function () { await ev(function () { qShowVoid = true; go('quotes'); }); });
  await ev(function () { qShowVoid = false; go('quotes'); }); await sleep(500);
  var qid = await ev(function () { return (DB.quotes[0] || {}).id; });
  if (!qid) { console.log('no quote was saved: the quote states are skipped'); return; }
  await step('quotes+template-picker', async function () { await ev(function () { openTmplPicker(); }); });
  await closeAll();
  await step('quote-view', async function () { await ev(function (id) { openQuoteView(id); }, qid); });
  await closeAll();
  await step('quote-print-options', async function () { await ev(function (id) { printQ(id); }, qid); });
  await closeAll();
  await step('quote-share', async function () { await ev(function (id) { shareQuote(id); }, qid); });
  await closeAll();
  await step('quote-notes', async function () { await ev(function (id) { openNotes(id); }, qid); });
  await closeAll();
  await step('quote-void-dialog', async function () { await ev(function (id) { voidQuote(id); }, qid); });
  await closeAll();
  await step('dash-with-quote', async function () { await ev(function () { go('dash'); }); });
  await step('activity-log', async function () { await ev(function () { showActivityLog(); }); });
  await closeAll();
  // saved quote back in the builder
  await step('build-edit-saved', async function () { await ev(function (id) { editQ(id); }, qid); });
  await ev(function () { try { closeMo(); } catch (e) {} });
  // status: sent, won (admin / manager), then the list shows the invoice button
  var canStatus = await ev(function () { return _canSalesAdmin(); });
  if (canStatus) {
    await ev(function () { go('quotes'); }); await sleep(600);
    await ev(function (id) { updQSt(id, 'sent'); }, qid); await sleep(1200);
    await ev(function (id) { updQSt(id, 'won'); }, qid); await sleep(1200);
    await step('quotes-won', async function () { await ev(function () { go('quotes'); }); });
    await step('quote-view-won', async function () { await ev(function (id) { openQuoteView(id); }, qid); });
    await closeAll();
    await step('dash-won', async function () { await ev(function () { go('dash'); }); });
  }
};
