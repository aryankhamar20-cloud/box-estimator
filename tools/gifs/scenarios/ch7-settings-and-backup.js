/* GIF ch7-settings-and-backup: node tools/gifs/scenarios/ch7-settings-and-backup.js  (from the repository root; mock on 8843) */
const { scenario, makeQuote } = require('./_util-b2');
const { hoverInfo, closeInfo } = require('./_util-rec2');
scenario('ch7-settings-and-backup', {
  as: 'admin', height: 800,
  setup: async api => { await makeQuote(api, { qty: 2 }); }
}, async ctx => {
  const { r, page, A, sleep } = ctx;
  await r.caption('Step 1: open Configuration > Settings (Admin only)');
  await r.click('.o-menu-item[data-pages~="users"] .o-menu-btn', { hold: 700 });
  await r.click('.o-dd-item[data-page="settings"]', { hold: 1200 });
  await r.wait(800);
  await r.caption('Step 2: there is no Save button: every change is saved as soon as you make it');
  await r.hold(2600);
  await r.caption('Step 3: Confirm before delete asks you before master data is deleted');
  await r.hover('#co-confirm-del', 1800).catch(async () => { await r.hold(1500); });
  await r.caption('Step 4: Auto-save interval: how often your unsaved estimate is kept as a draft');
  await r.hover('#co-autosave', 2000);
  await r.caption('Step 5: GST rate: type the percentage used on new quotes and invoices');
  await r.type('#co-gst-rate', '12', { hold: 1800 });
  await r.caption('Step 6: Default discount % fills the discount of every new estimate');
  await r.hover('#co-default-disc', 1800);
  await r.caption('Step 7: Date format, toast time and CSV separator only change how YOUR browser shows things. Hover the (i) of a setting to read more');
  await r.hover('#co-date-fmt', 2200);
  await hoverInfo(r, page, 'About Date format', 3400);
  await closeInfo(r, page);
  await r.caption('Step 8: check the result: open a new estimate and tick GST on Pricing & Terms');
  await A(() => newQuote()); await sleep(1000);
  await r.hold(600);
  await r.clickText('+ Add to Quote', { hold: 700 });
  await r.clickText('Pricing & Terms', { scope: '#cnt', hold: 900 });
  await r.hold(1800);
  await r.click('#s3-gst', { hold: 2200 });
  await r.caption('Step 9: a quote that is already saved keeps the GST rate it was saved with');
  await A(() => { BLD._dirty = false; });
  await r.hold(1800);
  await r.caption('Step 10: the number prefixes (quotes, invoices, purchase lists) are in the Company Profile');
  await A(() => { try { _bldMarkClean(); } catch (e) {} go('profile'); }); await sleep(1200);
  await r.hover('#co-ipfx', 2800);
  await r.caption('Step 11: Q-0001 is the quote prefix + a number. INV/2026-27/0001 is the invoice prefix + financial year + number');
  await r.hover('#co-qpfx', 3000);
  await r.caption('Step 12: back in Settings, scroll down to Data and backup');
  await A(() => go('settings')); await sleep(1200);
  await r.hover('#exp-company', 1800);
  await r.caption('Step 13: the server copies the database and the files every night. You can also keep your own copy');
  await r.hold(2800);
  await r.caption('Step 14: Download full company backup saves everything of this company in one file. Keep it private');
  await r.hover('#exp-company', 3000);
  await r.caption('Step 15: Export lists (CSV) open in Excel: customers, quotes, invoices, purchase orders, masters, activity log, people');
  await r.hover('#exp-quotes', 3000);
  await r.caption('Step 16: Masters CSV loads brands, products, prices and BOM templates from Excel; each file is checked first');
  await r.hover(await r.byText('Import CSV').then(h => h.asElement()), 3000);
});
