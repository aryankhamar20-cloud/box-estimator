/* GIF ch3-price-matrix: the Price Matrix (cost price per product and brand) and editing one cell.
   node tools/mock-api.js 8842   then   set APP_URL=http://127.0.0.1:8842/?api=1 & node tools/gifs/scenarios/ch3-price-matrix.js */
const U = require('./_util-b1');
(async () => {
  const { page, r, errors, close } = await U.start('ch3-price-matrix', { as: 'admin' });
  try {
    await r.caption('Step 1: open the Products menu and choose Price Matrix');
    await U.menu(r, 'Products', 'Price Matrix', { holdMenu: 1300, hold: 1500 });
    await r.caption('Step 2: each column is a brand, each row a product. The number is the cost price per unit in rupees');
    await r.hold(2800);
    await r.caption('Step 3: the buttons AC, DC and All choose which category you see. Click All');
    await U.clickIn(r, '#cnt .pm-chips', 'All (3)', { hold: 1800 });
    await r.caption('Step 4: type in Filter products to find a row quickly');
    await r.type('#pmx-filter', 'cable', { hold: 400 });
    await U.sleep(500); await r.hold(1500);
    await r.caption('Step 5: clear the filter again');
    await r.type('#pmx-filter', '', { hold: 400 });
    await U.sleep(500); await r.hold(700);
    await r.caption('Step 6: the Brand list shows one brand column only');
    await U.pick(r, '#pmx-brand', 'Polycab', { hold: 1500 });
    await U.pick(r, '#pmx-brand', 'All brands', { hold: 700 });
    await r.caption('Step 7: a dash means no price yet. Click the empty cell of Polycab, MCB 2P 32A');
    await U.clickIn(r, '#cnt .pm-chips', 'AC (1)', { hold: 800 });
    const cell = 'input[aria-label^="Polycab, MCB 2P 32A"]';
    await r.click(cell, { hold: 900 });
    await r.caption('Step 8: type the price (rupees, commas are fine) and press Tab: leaving the cell saves it');
    await page.type(cell, '205', { delay: 60 }); await r.hold(1200);
    await page.keyboard.press('Tab'); await U.sleep(900);
    await r.hold(1600);
    await r.caption('Step 9: the counter at the top went up: now 4 prices. Change an old price the same way');
    await r.hover('#pmx-stats', 2200);
    await r.caption('Step 10: Add Price (top left) is another way: pick a product and a brand and give the price');
    await r.click(await U.visible(page, '.tbar button[onclick*="addPriceMo"]'), { hold: 1800 });
    await r.caption('Step 11: press Cancel if you only wanted to look. Nothing is saved');
    await U.clickIn(r, '#mo-f', 'Cancel', { hold: 1200 });
    await r.caption('Step 12: Used but unpriced only keeps just the rows a BOM template needs but that have no price. Here there are none');
    await r.click('#pmx-miss', { hold: 2200 });
    await U.finish(r, errors, close);
  } catch (e) { await close(); throw e; }
})().catch(e => { console.error(e); process.exit(1); });
