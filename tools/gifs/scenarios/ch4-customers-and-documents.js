/* GIF ch4-customers-and-documents: add a customer, search, open it, attach a document, and what a User sees.
   node tools/mock-api.js 8842   then   set APP_URL=http://127.0.0.1:8842/?api=1 & node tools/gifs/scenarios/ch4-customers-and-documents.js */
const U = require('./_util-b1');
(async () => {
  const { page, r, errors, close } = await U.start('ch4-customers-and-documents', { as: 'admin', height: 780 });  /* taller window: the customer dialog is long and the caption bar must not cover its buttons */
  const rowButton = async (rowText, label) => (await page.evaluateHandle((t, l) => {
    const tr = [...document.querySelectorAll('#cnt tr')].find(x => x.innerText.includes(t));
    return tr && [...tr.querySelectorAll('button, a')].find(b => b.innerText.trim() === l);
  }, rowText, label)).asElement();
  try {
    await r.caption('Step 1: open the Sales menu and choose Customers');
    await U.menu(r, 'Sales', 'Customers', { holdMenu: 900, hold: 1300 });
    await r.caption('Step 2: the tiles count customers, installers, customers with documents and with a pricelist. A small (i) explains each label');
    await r.hold(2400);
    await r.caption('Step 3: press Add Customer (top left)');
    await r.click(await U.visible(page, '.tbar button[onclick*="openAddCustomer"]'), { hold: 900 });
    await r.caption('Step 4: only the Contact Name is required. Add the firm, the mobile number and the e-mail');
    await r.type('#c-name', 'Meera Patel', { hold: 300 });
    await r.type('#c-firm', 'Green Homes', { hold: 300 });
    await r.type('#c-phone', '9876500000', { chunk: 5, hold: 300 });
    await r.type('#c-email', 'meera@greenhomes.example', { chunk: 6, hold: 800 });
    await r.caption('Step 5: add the city and choose the state');
    await r.type('#c-city', 'Surat', { hold: 300 });
    await U.pick(r, '#c-state', 'Gujarat', { hold: 1200 });
    await r.caption('Step 6: the Business tab has the customer type, GSTIN, payment terms and notes. All optional');
    await U.clickIn(r, '#mo', 'Business', { hold: 2300 });
    await r.caption('Step 7: press Add customer to save');
    await U.clickIn(r, '#mo-f', 'Add customer', { hold: 600, wait: 1300 });
    await r.hold(2200);
    await r.caption('Step 8: the search box finds a customer by name, firm, phone, city or GSTIN');
    await r.type('input[placeholder^="Search name"]', 'green', { hold: 400 });
    await U.sleep(600); await r.hold(1800);
    await r.caption('Step 9: press Edit to open the customer');
    await r.click(await rowButton('Green Homes', 'Edit'), { hold: 1300 });
    await r.caption('Step 10: the Documents tab keeps files such as a GST certificate, an agreement or a photo');
    await U.clickIn(r, '#mo', 'Documents', { hold: 1800 });
    await r.caption('Step 11: choose a Type, give the file a Name and choose the file (PDF, JPG, PNG or WebP)');
    await U.pick(r, '#doc-type', 'Other', { hold: 500 });
    await r.type('#doc-name', 'Site photo', { hold: 500 });
    const f = U.samplePng('site-photo.png', [120, 150, 90]);
    const inp = await page.$('#doc-file'); const c = await r.center(inp); await r.moveTo(c.x, c.y); await r.ripple();
    await inp.uploadFile(f); await U.sleep(400); await r.hold(1500);
    await r.caption('Step 12: press Attach. The file is listed with View, Download and Remove');
    await r.click('#doc-attach', { hold: 600, wait: 1500 });
    await r.hold(2600);
    await r.caption('Step 13: close the window. The Docs column of the list now shows 1');
    await U.closeX(r, { hold: 600 });
    await page.evaluate(() => go('customers')); await U.sleep(900); await r.hold(2000);
    await r.caption('Step 14: now see it as a User. Click your name and choose Sign out');
    await r.click('.hd-user-chip', { hold: 700 });
    await r.clickText('Sign out', { scope: '#user-menu', wait: 1800, hold: 700 });
    await U.waitFor(page, '#sl-email');
    await r.type('#sl-email', 'user@mock.test', { chunk: 5, hold: 300 });
    await r.type('#sl-pass', 'mock-user-pass-1', { chunk: 6, hold: 500 });
    await r.click('#sl-submit', { wait: 2200, hold: 700 });
    await U.waitFor(page, '#o-menu');
    await r.caption('Step 15: a User has fewer menus: no Purchase, Products or Configuration, and no Invoices');
    await U.menu(r, 'Sales', null, { holdMenu: 2400 });
    await r.click(await U.visible(page, '#o-menu .o-dd-item[data-page="customers"]'), { hold: 1500, wait: 900 });
    await r.caption('Step 16: a User can edit the customers he added. Other customers open as View only');
    await r.hover(await rowButton('Green Homes', 'View'), 2600);
    await U.finish(r, errors, close);
  } catch (e) { await close(); throw e; }
})().catch(e => { console.error(e); process.exit(1); });
