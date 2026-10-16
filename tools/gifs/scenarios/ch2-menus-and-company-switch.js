/* GIF ch2-menus-and-company-switch: the top menu groups, the Help menu, and Switch company (+ Add Company is shown, never clicked).
   node tools/mock-api.js 8842   then   set APP_URL=http://127.0.0.1:8842/?api=1 & node tools/gifs/scenarios/ch2-menus-and-company-switch.js */
const U = require('./_util-b1');
(async () => {
  const { page, r, errors, close } = await U.start('ch2-menus-and-company-switch', { as: 'admin' });
  const closeMenus = async () => { await page.mouse.click(820, 24); await U.sleep(300); };
  try {
    await r.caption('Step 1: the top bar has the main menus. Click Estimates');
    await r.hold(1200);
    await U.menu(r, 'Estimates', null, { holdMenu: 1700 });
    await r.caption('Step 2: New Estimate starts a quote, Quotations lists the saved ones');
    await r.hold(1400);
    await closeMenus();
    await r.caption('Step 3: Sales holds Customers and Invoices');
    await U.menu(r, 'Sales', null, { holdMenu: 1900 });
    await closeMenus();
    await r.caption('Step 4: Purchase opens the purchase lists straight away (no sub-menu)');
    await r.hover(await U.visible(page, '.o-menu-item[data-pages="purchase"] button'), 1500);
    await r.caption('Step 5: Products holds the Price Matrix, Brands, Products & BOMs and the Standard Price List');
    await U.menu(r, 'Products', null, { holdMenu: 2200 });
    await closeMenus();
    await r.caption('Step 6: Configuration (Admin only) has Company, Access and Settings');
    await U.menu(r, 'Configuration', null, { holdMenu: 2400 });
    await closeMenus();
    await r.caption('Step 7: the round icons on the right: Search, Activity log, Recently viewed, Dark mode and Help');
    await r.hover('#searchTrigger', 1500);
    await r.caption('Step 8: Help lists Documentation, Keyboard shortcuts, Quick reference and the Command palette');
    await r.click('#sftr-help-btn', { hold: 2200 });
    await closeMenus();
    await r.caption('Step 9: your company name shows next to your initials. Click it to Switch company');
    await r.click('.hd-company-chip', { hold: 2200 });
    await r.caption('Step 10: every company you may open is listed, with your role in it. The tick marks the current one');
    await r.hold(2200);
    await r.caption('Step 11: + Add Company is only for an Admin. This demo does not add one');
    await r.hover(await U.visible(page, '#co-dd .co-dd-add'), 2200);
    await r.caption('Step 12: click the other company to switch. You now see the data of that company');
    await r.click(await U.visible(page, '#co-dd .co-dd-item:not(.on):not(.co-dd-add)'), { wait: 2500, hold: 1200 });
    await U.waitFor(page, '#o-menu');
    await r.hold(1800);
    await r.caption('Step 13: the name in the top bar changed. Switch back the same way');
    await r.click('.hd-company-chip', { hold: 1500 });
    await r.click(await U.visible(page, '#co-dd .co-dd-item:not(.on):not(.co-dd-add)'), { wait: 2500, hold: 1200 });
    await U.waitFor(page, '#o-menu');
    await r.hold(1800);
    await U.finish(r, errors, close);
  } catch (e) { await close(); throw e; }
})().catch(e => { console.error(e); process.exit(1); });
