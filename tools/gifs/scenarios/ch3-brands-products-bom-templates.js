/* GIF ch3-brands-products-bom-templates: Masters: add a brand, add a product, build a BOM template and see how its rows work.
   node tools/mock-api.js 8842   then   set APP_URL=http://127.0.0.1:8842/?api=1 & node tools/gifs/scenarios/ch3-brands-products-bom-templates.js */
const U = require('./_util-rec3');
(async () => {
  const { page, r, errors, close } = await U.start('ch3-brands-products-bom-templates', { as: 'admin' });
  const tab = (t) => U.clickIn(r, '#cnt .nav-tabs', t, { hold: 1200 });
  const rowSel = (i, label) => `#bb-tbody tr:nth-child(${i}) select[aria-label="${label}"]`;
  try {
    await r.caption('Step 1: open the Products menu and choose Brands, Products & BOMs');
    await U.menu(r, 'Products', 'Brands, Products & BOMs', { holdMenu: 1100, hold: 1300 });
    await r.caption('Step 2: the tabs Brands, Categories, Products, Units and BOM Templates are the building blocks of every estimate. A small (i) explains each heading');
    await r.hold(2600);
    await r.caption('Step 3: on Brands, press Add Brand (top left)');
    await r.click('#m-addbtn', { hold: 900 });
    await r.caption('Step 4: type the brand name. Category and Note are optional');
    await r.type('#nb-name', 'Apex Cables', { hold: 1300 });
    await r.caption('Step 5: press Save. The new brand joins the list');
    await U.clickIn(r, '#mo-f', 'Save', { hold: 600, wait: 1200 });
    await r.hold(2200);
    await r.caption('Step 6: the Products tab lists what you sell, with its unit. Press Add Product');
    await tab('Products');
    await r.click('#m-addbtn', { hold: 900 });
    await r.caption('Step 7: give it a name, a category and a unit (Nos for pieces, Mtr for metres)');
    await r.type('#np-name', 'Cable 6 sq mm', { hold: 400 });
    await U.pick(r, '#np-cat', 'DC', { hold: 500 });
    await U.pick(r, '#np-unit', 'Mtr', { hold: 500 });
    await r.type('#np-size', '6', { hold: 1100 });
    await r.caption('Step 8: press Save. A new product has no price yet: that comes next, in the Price Matrix');
    await U.clickIn(r, '#mo-f', 'Save', { hold: 600, wait: 1200 });
    await r.hold(2400);
    await r.caption('Step 9: BOM Templates are ready-made boxes. Click a template to see its parts');
    await tab('BOM Templates');
    await r.clickText('DCDB 2in2out', { scope: '#cnt', hold: 2600 });
    await r.caption('Step 10: each part has a brand, a quantity, a rate and an amount. The total is the cost of one box');
    await r.hold(2200);
    await r.caption('Step 11: to make a new template press New Template (top left)');
    await r.click('#m-addbtn', { hold: 1100 });
    await r.caption('Step 12: name it. The first row is already there');
    await r.type('#bb-name', 'DCDB 1in1out', { hold: 900 });
    await r.caption('Step 13: pick the Product, the Brand and the Qty of row 1. The Rate says matrix: it follows the Price Matrix');
    await U.pick(r, rowSel(1, 'Product'), 'MCB 2P 32A', { hold: 600 });
    await U.pick(r, rowSel(1, 'Brand'), 'Havells', { hold: 600 });
    await r.type('#bb-tbody tr:nth-child(1) input[aria-label="Quantity"]', '1', { hold: 500 });
    await page.keyboard.press('Tab'); await U.sleep(300); await r.hold(1800);
    await r.caption('Step 14: Add Row gives another part. Choose the cable, brand Polycab, quantity 10');
    await U.clickIn(r, '#mo-f', 'Add Row', { hold: 700 });
    await U.pick(r, rowSel(2, 'Product'), 'Cable 4 sq mm', { hold: 500 });
    await U.pick(r, rowSel(2, 'Brand'), 'Polycab', { hold: 500 });
    await r.type('#bb-tbody tr:nth-child(2) input[aria-label="Quantity"]', '10', { hold: 500 });
    await page.keyboard.press('Tab'); await U.sleep(300); await r.hold(2600);
    await r.caption('Step 15: the Total at the bottom adds up the rows. Press Save Template');
    await U.clickIn(r, '#mo-f', 'Save Template', { hold: 700, wait: 1300 });
    await r.hold(2600);
    await U.finish(r, errors, close);
  } catch (e) { await close(); throw e; }
})().catch(e => { console.error(e); process.exit(1); });
