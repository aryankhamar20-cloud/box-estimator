/* GIF ch3-price-list: the Standard Price List, saving a pricelist, and assigning it to a customer.
   node tools/mock-api.js 8842   then   set APP_URL=http://127.0.0.1:8842/?api=1 & node tools/gifs/scenarios/ch3-price-list.js */
const U = require('./_util-b1');
(async () => {
  const { page, r, errors, close } = await U.start('ch3-price-list', { as: 'admin' });
  const rowButton = async (rowText, label) => (await page.evaluateHandle((t, l) => {
    const tr = [...document.querySelectorAll('#cnt tr')].find(x => x.innerText.includes(t));
    return tr && [...tr.querySelectorAll('button, a')].find(b => b.innerText.trim() === l);
  }, rowText, label)).asElement();
  try {
    await r.caption('Step 1: open the Products menu and choose Standard Price List');
    await U.menu(r, 'Products', 'Standard Price List', { holdMenu: 1100, hold: 1200 });
    await r.caption('Step 2: the four tiles count products, priced and unpriced products and active brands');
    await r.hold(2200);
    await r.caption('Step 3: each row shows the average, lowest and highest price over all brands, and how many brands have a price');
    await r.hold(2800);
    await r.caption('Step 4: pick one brand to see and edit its prices in the list');
    await U.pick(r, '#pl-search ~ select[aria-label="Brand"], select[aria-label="Brand"]', 'Havells', { hold: 2200 });
    await U.pick(r, 'select[aria-label="Brand"]', 'All brands', { hold: 600 });
    await r.caption('Step 5: Pivot puts the brands side by side. List goes back');
    await U.clickIn(r, '#cnt .pl-seg', 'Pivot', { hold: 2400 });
    await U.clickIn(r, '#cnt .pl-seg', 'List', { hold: 800 });
    await r.caption('Step 6: Save current prices keeps a copy of today\'s prices as a named pricelist');
    await U.clickIn(r, '#pl-tpls', 'Save current prices', { hold: 1500 });
    await r.caption('Step 7: give it a name and a type, for example Wholesale');
    await r.type('#spl-name', 'Wholesale Oct 2026', { hold: 500 });
    await U.pick(r, '#spl-type', 'Wholesale', { hold: 1300 });
    await r.caption('Step 8: press Save. It appears next to Saved pricelists');
    await U.clickIn(r, '#mo-f', 'Save', { hold: 600, wait: 1200 });
    await r.hold(2000);
    await r.caption('Step 9: now open Sales, Customers and press Edit on the customer');
    await U.menu(r, 'Sales', 'Customers', { holdMenu: 700, hold: 1200 });
    await r.click(await rowButton('Bright Roofs', 'Edit'), { hold: 1200 });
    await r.caption('Step 10: the customer window has four tabs. Open Pricelist');
    await U.clickIn(r, '#mo', 'Pricelist', { hold: 1500 });
    await r.caption('Step 11: choose the pricelist under Assign an existing pricelist');
    await U.pick(r, '#c-pl-assign', 'Wholesale Oct 2026', { hold: 1200 });
    await r.caption('Step 12: press Assign. It is saved at once');
    await U.clickIn(r, '#mo', 'Assign', { hold: 600, wait: 1000 });
    await r.hold(2400);
    await r.caption('Step 13: close the window with the x');
    await U.closeX(r, { hold: 1800 });
    await r.caption('Step 14: click the tile With Pricelist to list only the customers that have one');
    await r.clickText('With Pricelist', { scope: '#cnt', hold: 2600, wait: 700 });
    await U.finish(r, errors, close);
  } catch (e) { await close(); throw e; }
})().catch(e => { console.error(e); process.exit(1); });
