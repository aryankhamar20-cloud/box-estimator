/* GIF ch5-save-print-and-status: node tools/gifs/scenarios/ch5-save-print-and-status.js  (from the repository root; mock on 8843) */
const { scenario, Api, makeQuote } = require('./_util-b2');
const { hoverInfo, closeInfo } = require('./_util-rec2');
scenario('ch5-save-print-and-status', { as: 'admin', height: 800 }, async ctx => {
  const { r, page, A, sleep } = ctx;
  /* silent preparation (no frames): a finished estimate on the Review step, as ch5-new-estimate ends */
  await A(() => newQuote()); await sleep(800);
  await page.type('#cnt input[placeholder^="Type a name"]', 'Sun Fields Pvt Ltd'); await page.keyboard.press('Tab'); await sleep(400);
  await (await r.byText('+ Add to Quote')).asElement().click(); await sleep(500);
  await A(() => { const b = document.querySelector('#cnt'); [...b.querySelectorAll('button')].filter(x => /Pricing & Terms/.test(x.innerText)).pop().click(); }); await sleep(700);
  await page.click('#s3-fr', { clickCount: 3 }); await page.keyboard.type('500'); await A(() => document.getElementById('s3-gst').click()); await sleep(400);
  await A(() => [...document.querySelectorAll('#cnt button')].filter(x => x.innerText.trim() === 'Review').pop().click()); await sleep(900);

  await r.caption('Step 1: on the Review page press Save');
  await r.hold(1500);
  await r.clickText('Save', { scope: '#cnt', hold: 1000 });
  await r.wait(900);
  await r.caption('Step 2: the quote now has its own number and starts as Draft');
  await r.hold(2200);
  await r.caption('Step 3: press the Print icon of the quote');
  await r.click('tr[data-qid] button[aria-label="Print"]', { hold: 900 });
  await r.wait(600);
  await r.caption('Step 4: choose which BOMs to print and how much detail');
  await r.hold(1500);
  await r.clickText('Summary + BOM Component Detail', { hold: 900 });
  await r.caption('Step 5: press Print / Save PDF: the quotation opens in a new window');
  const pop = await ctx.popup(() => r.clickText('Print / Save PDF', { hold: 200 }), 3500);
  await r.caption('Step 6: the printout shows selling prices only, never cost or markup');
  await r.hold(2500);
  await pop.back();
  await r.hold(600);
  await r.caption('Step 7: set the status to Sent when you send the quote to the customer');
  await ctx.pick('tr[data-qid] select', 'sent', 1800);
  await r.caption('Step 8: set it to Won when the customer says yes (Admin or Manager only)');
  await ctx.pick('tr[data-qid] select', 'won', 1500);
  await r.hold(1500);
  await r.caption('Step 9: a Won quote gets the Create invoice button (see the invoice demo)');
  await r.hover('tr[data-qid] button[aria-label="Create invoice"]', 2200);
  await r.caption('Step 10: Lost is for a quote the customer refused: pick it from the same list');
  await r.hover('tr[data-qid] select', 1400);
  await r.caption('Step 11: a person with the role User signs in ...');
  await r.click('button[aria-label^="User menu"]', { hold: 600 });
  await r.clickText('Sign out', { hold: 900 });
  await r.wait(1500);
  await r.type('#sl-email', 'user@mock.test', { hold: 400 });
  await r.type('#sl-pass', 'mock-user-pass-1', { hold: 400 });
  await page.keyboard.press('Enter'); await sleep(2500);
  await A(() => go('quotes')); await sleep(900);
  /* silent preparation: the User has made a quote of his own (Draft, with a discount of 500 rupees); no frames */
  const cur = await ctx.api.req('GET', 'settings'); await ctx.api.req('PATCH', 'settings', { expected_updated_at: cur.updated_at, max_discount_pct_user: 10 });   /* the Admin allows a User a discount up to 10 % (Company Profile) */
  const uapi = await new Api('user').login();
  await makeQuote(uapi, { project: 'Home roof, Navsari', extra: { discount_type: 'amount', discount_value: 500 } });
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForSelector('#cnt', { timeout: 20000 }); await sleep(2500); r.ready = false;
  await A(() => go('quotes')); await sleep(1200);
  await r.caption('Step 12: the User sees the quotes, but the status of a quote made by someone else is only a label');
  await r.hold(2600);
  await r.caption('Step 13: on a quote the User made himself, and only while it is Draft, there is a Send quote icon (green tick)');
  await r.hover('tr[data-qid="2"] button[aria-label^="Send quote"]', 2600);
  await r.caption('Step 14: press it and confirm: the quote becomes Sent');
  await r.click('tr[data-qid="2"] button[aria-label^="Send quote"]', { hold: 1200 });
  await r.click('.ask-f button.bA', { hold: 1000 });
  await r.wait(900);
  await r.caption('Step 15: now it belongs to the manager: the Send icon is gone and the User cannot change it any more');
  await r.hold(2800);
  await r.caption('Step 16: every column heading has a small (i): hover it. Disc shows a rupee discount as ₹500 and a percentage as 5%');
  await hoverInfo(r, page, 'Disc', 3600);
  await closeInfo(r, page);
});
