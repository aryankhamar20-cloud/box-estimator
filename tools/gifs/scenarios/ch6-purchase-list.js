/* GIF ch6-purchase-list: node tools/gifs/scenarios/ch6-purchase-list.js  (from the repository root; mock on 8843) */
const { scenario, makeQuote, setStatus, quoteBody } = require('./_util-b2');
const { hoverInfo, closeInfo } = require('./_util-rec2');
scenario('ch6-purchase-list', {
  as: 'admin', height: 800,
  setup: async api => { const q = await makeQuote(api, { qty: 2 }); await setStatus(api, q, 'won'); }
}, async ctx => {
  const { r, page, A, sleep, api } = ctx;
  await A(() => go('quotes')); await sleep(1200);
  await r.caption('Step 1: a purchase list tells the store what to buy for a quote. Press the cart icon of the quote (a Draft or Lost quote asks you to confirm first)');
  await r.hold(1800);
  await r.click('tr[data-qid="1"] button[aria-label="Purchase list"]', { hold: 900 });
  await r.wait(1200);
  await r.caption('Step 2: the list has its own number, PO/2026-27/0001, and is Pending: nothing received yet');
  await r.hold(2600);
  await r.caption('Step 3: every part of every box is added up: 2 boxes x 2 breakers = 4, 2 boxes x 10 m of cable = 20');
  await r.hover('.pur-items tbody tr:nth-child(3) .cr-qt', 3200);
  await r.caption('Step 4: when goods arrive, type the received quantity of a line');
  await r.type('.pur-items tbody tr:nth-child(1) .rcvd-in', '4', { hold: 400 });
  await page.keyboard.press('Tab'); await sleep(900); await r.hold(1600);
  await r.caption('Step 5: the list becomes Partial and the bar fills as lines are completed');
  await r.hold(2200);
  await r.caption('Step 6: Print PO opens the purchase order for the store (it shows the buying rates)');
  const pop = await ctx.popup(() => r.clickText('Print PO', { hold: 200 }), 3200);
  await pop.back();
  await r.hold(500);
  /* somebody changes the quote afterwards (done through the API, as a colleague would on another computer) */
  const cur = await api.req('GET', 'quotes/1');
  const body = quoteBody({ qty: 3 }); body.expected_updated_at = cur.updated_at;
  await api.req('PUT', 'quotes/1', body);
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForSelector('#cnt', { timeout: 20000 }); await sleep(2500);
  ctx.r.ready = false;
  await A(() => go('purchase')); await sleep(1500);
  await r.caption('Step 7: if the quote is changed later, the list shows Quote changed');
  await r.hold(2800);
  await r.caption('Step 8: check the quantities against the quote, then press Mark as reviewed');
  await r.clickText('Mark as reviewed', { hold: 1500 });
  await r.wait(800);
  await r.hold(1800);
  await r.caption('Step 9: a list with received goods cannot be voided: the app says so');
  await r.click('button[aria-label="Void purchase list"]', { hold: 2600 });
  await r.clickText('Close', { scope: '#mo', hold: 500 });
  await r.caption('Step 10: if it was a mistake, set the received quantity back to 0 first');
  await r.type('.pur-items tbody tr:nth-child(1) .rcvd-in', '0', { hold: 400 });
  await page.keyboard.press('Tab'); await sleep(900); await r.hold(1200);
  await r.caption('Step 11: now press the red Void icon, type the reason and press Void purchase list');
  await r.click('button[aria-label="Void purchase list"]', { hold: 800 });
  await r.type('#reason-txt', 'Customer changed the order', { hold: 700 });
  await r.clickText('Void purchase list', { scope: '#mo', hold: 1000 });
  await r.wait(1000);
  await r.caption('Step 12: a void list is hidden. Press Show void to see it, with its number kept');
  await r.hold(1600);
  /* a mouse click on Filters opens and at once closes the menu (found while recording; reported): the menu is opened with the keyboard focus, as Tab would */
  await r.hover('#pur-osb-dd-btn', 300); await page.focus('#pur-osb-dd-btn'); await sleep(400); await r.hold(1200);
  /* not clickText('Show void'): the caption of this step contains the same words and would be picked */
  const sv = (await page.evaluateHandle(() => [...document.querySelectorAll('button, a, li, div, span, label')].filter(e => e.id !== '__cap' && /^Show void \(\d+\)$/.test((e.innerText || '').trim()) && e.getBoundingClientRect().width > 2).sort((a, b) => a.getBoundingClientRect().width * a.getBoundingClientRect().height - b.getBoundingClientRect().width * b.getBoundingClientRect().height)[0])).asElement();
  await r.click(sv, { hold: 1200 });
  await r.hold(2500);
  await r.caption('Step 13: the small (i) next to a heading explains it: here Rcvd (quantity received)');
  await hoverInfo(r, page, 'Rcvd', 3400);
  await closeInfo(r, page);
});
