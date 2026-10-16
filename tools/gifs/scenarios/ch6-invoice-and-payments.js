/* GIF ch6-invoice-and-payments: node tools/gifs/scenarios/ch6-invoice-and-payments.js  (from the repository root; mock on 8843) */
const { scenario, makeQuote, setStatus } = require('./_util-b2');
const { hoverInfo, closeInfo } = require('./_util-rec2');
scenario('ch6-invoice-and-payments', {
  as: 'admin', height: 800,
  setup: async api => { const q = await makeQuote(api, { qty: 2 }); await setStatus(api, q, 'won'); }
}, async ctx => {
  const { r, page, A, sleep } = ctx;
  await A(() => go('quotes')); await sleep(1200);
  await r.caption('Step 1: an invoice is made from a quote that is Won. Press its Create invoice icon');
  await r.hold(1800);
  await r.click('tr[data-qid="1"] button[aria-label="Create invoice"]', { hold: 1200 });
  await r.wait(900);
  await r.caption('Step 2: the invoice gets the next number, INV/2026-27/0001: financial year and a running number');
  await r.hold(2800);
  await r.caption('Step 3: the cards show how much is invoiced, pending and received. Hover the (i) of a card to read what it counts');
  await r.hold(1200);
  await hoverInfo(r, page, 'Pending', 3400);
  await closeInfo(r, page);
  await r.caption('Step 4: click the invoice to open it');
  await r.click('#cnt tbody tr .mono, #cnt tbody tr td', { hold: 1200 });
  await r.wait(600);
  await r.caption('Step 5: the amount, what was received and the balance are at the top');
  await r.hold(2200);
  await r.caption('Step 6: record a payment: type the amount received (a part payment is fine)');
  await r.type('#pay-amt', '3000', { hold: 800 });
  await r.caption('Step 7: choose how it was paid and write a reference');
  await ctx.pick('#pay-mode', 'UPI', 700);
  await r.type('#pay-note', 'UPI ref 4821', { hold: 700 });
  await r.caption('Step 8: press Add payment');
  await r.clickText('Add payment', { scope: '#mo-b', hold: 1200 });
  await r.wait(700);
  await r.caption('Step 9: the status is now Partial and the balance went down');
  await r.hold(2800);
  await r.caption('Step 10: a payment can never be more than the balance');
  await r.type('#pay-amt', '99999', { hold: 700 });
  await r.clickText('Add payment', { scope: '#mo-b', hold: 200 });
  await r.wait(500);
  await r.hold(1800);
  await r.caption('Step 11: type the real balance and add it: the invoice becomes Paid');
  await r.type('#pay-amt', '5511', { hold: 600 });
  await r.clickText('Add payment', { scope: '#mo-b', hold: 1200 });
  await r.wait(700);
  await r.hold(2500);
  await r.caption('Step 12: a wrong payment is never deleted: press Reverse on its line');
  await r.click('#mo-b button[aria-label="Reverse payment"]', { hold: 1000 });
  await r.caption('Step 13: a note is required (for example: cheque bounced). Then press Reverse payment');
  await r.type('#reason-txt', 'Entered twice, UPI ref was the same', { hold: 800 });
  await r.clickText('Reverse payment', { scope: '#mo', hold: 1000 });
  await r.wait(800);
  await r.hold(2800);
  await r.caption('Step 14: the payment stays on record, a negative Reversal line cancels it and the balance is back');
  await r.hold(2500);
  await r.caption('Step 15: Close the invoice. The list shows the balance still to collect');
  await r.clickText('Close', { scope: '#mo', hold: 900 });
  await r.hold(2500);
});
