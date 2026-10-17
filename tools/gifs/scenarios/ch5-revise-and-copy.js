/* GIF ch5-revise-and-copy: node tools/gifs/scenarios/ch5-revise-and-copy.js  (from the repository root; mock on 8843) */
const { scenario, makeQuote, setStatus } = require('./_util-b2');
const { hoverInfo, closeInfo } = require('./_util-rec2');
scenario('ch5-revise-and-copy', {
  as: 'admin', height: 800,
  setup: async api => { const q = await makeQuote(api, { qty: 2 }); await setStatus(api, q, 'sent'); }
}, async ctx => {
  const { r, page, A, sleep } = ctx;
  /* a green notice sits over the Save button at the top right: wait until it has gone (a click on it would not press Save) */
  const noNotice = () => page.waitForFunction(() => !document.querySelector('.o_notification'), { timeout: 20000 });
  await A(() => go('quotes')); await sleep(1200);
  await r.caption('Step 1: Estimates > Quotations lists every saved quote. This one was already sent');
  await r.hold(2200);
  await r.caption('Step 2: click the row to open the quote for changes');
  await r.click('tr[data-qid="1"] .cr-cu', { hold: 1400 });
  await r.caption('Step 3: change what the customer asked for: here 3 boxes instead of 2');
  await r.click('button[aria-label="Increase BOM quantity"]', { hold: 1400 });
  await r.caption('Step 4: open Pricing & Terms and give a small discount');
  await r.clickText('Pricing & Terms', { scope: '#cnt', hold: 1000 });
  await r.type('#s3-discount', '3', { hold: 1500 });
  await r.caption('Step 5: press Save at the top right: this saves a new revision of the SAME quote');
  await noNotice(); await r.clickText('Save', { scope: '.tbar-acts', hold: 1200 }); await page.waitForFunction(() => PAGE === 'quotes', { timeout: 8000 });
  await r.wait(900);
  await r.caption('Step 6: the number stays Q-0001, only the amount changed. The number is never reused');
  await r.hold(2600);
  await r.caption('Step 7: the Activity log icon records who saved what and when');
  await r.click('button[aria-label="Activity log"]', { hold: 2600 });
  await r.clickText('Close', { scope: '#mo', hold: 500 });
  await r.caption('Step 8: Clone makes a copy to start a new quote from this one');
  await r.click('tr[data-qid="1"] button[aria-label="Clone"]', { hold: 300 });
  await page.mouse.move(640, 420); await sleep(500); await r.hold(1800);   /* the real pointer leaves the spot where a (i) icon appeared under it */
  await r.caption('Step 9: the copy has no number yet. Change the customer for the new job');
  await r.type('#b-cust', 'Bright Roofs', { hold: 1200 });
  await page.keyboard.press('Tab'); await sleep(500);   /* leave the box first: the customer list closes, so the click on Save lands on the button */
  await r.caption('Step 10: Save: the copy gets the next free number, Q-0002');
  await noNotice(); await r.clickText('Save', { scope: '.tbar-acts', hold: 1200 }); await page.waitForFunction(() => PAGE === 'quotes', { timeout: 8000 });
  await r.wait(900);
  await r.hold(1800);
  await r.caption('Step 11: a quote made by mistake is voided, not deleted: press the red Void icon');
  await r.click('tr[data-qid="2"] button[aria-label="Void quote"]', { hold: 1200 });
  await r.caption('Step 12: type the reason (it is required) and press Void quote');
  await r.type('#reason-txt', 'Customer asked for a new quote', { hold: 800 });
  await r.click('#mo .modal-footer .btn-primary', { hold: 1000 });
  await r.wait(800);
  await r.caption('Step 13: the void quote leaves the list. Press Show void to see it again');
  await r.hold(1500);
  await r.clickText('Show void (1)', { hold: 1500 });
  await r.caption('Step 14: it stays in the list, struck through, and Admin can Restore it');
  await r.hold(2800);
  await r.caption('Step 15: hover the small (i) next to a heading, here Status, to read what it means');
  await hoverInfo(r, page, 'Status', 3400);
  await closeInfo(r, page);
});
