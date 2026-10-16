/* GIF ch7-companies-and-profile: node tools/gifs/scenarios/ch7-companies-and-profile.js  (from the repository root; mock on 8843) */
const { scenario, makeQuote } = require('./_util-b2');
const { hoverInfo, closeInfo } = require('./_util-rec2');
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');

/* a small fictional logo (PNG made on the spot with Pillow): nothing real */
function makeLogo() {
  const f = path.join(os.tmpdir(), 'mock-logo-green.png');
  const py = "from PIL import Image, ImageDraw\nim=Image.new('RGB',(240,90),(255,255,255))\nd=ImageDraw.Draw(im)\nd.ellipse((8,10,78,80),fill=(46,160,67))\nd.rectangle((92,28,228,36),fill=(46,160,67))\nd.rectangle((92,48,200,56),fill=(120,190,130))\nim.save(r'" + f + "')";
  const r = spawnSync('python', ['-c', py], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('logo: ' + r.stderr);
  return f;
}

scenario('ch7-companies-and-profile', {
  as: 'admin', height: 800,
  setup: async api => { await makeQuote(api, { qty: 2 }); }
}, async ctx => {
  const { r, page, A, sleep } = ctx;
  const logo = makeLogo();
  await r.caption('Step 1: open Configuration > Companies (Admin only)');
  await r.click('.o-menu-item[data-pages~="users"] .o-menu-btn', { hold: 700 });
  await r.click('.o-dd-item[data-page="companies"]', { hold: 1200 });
  await r.wait(800);
  await r.caption('Step 2: each company has its own quotes, customers, prices and profile. The current one is marked');
  await r.hold(2800);
  await r.caption('Step 3: press Add Company');
  await r.clickText('Add Company', { hold: 900 });
  await r.caption('Step 4: type the name of the new company');
  await r.type('#cof-name', 'Mock Green Energy Ltd', { hold: 900 });
  await r.caption('Step 5: press Save: a new company starts completely empty');
  await r.clickText('Save', { scope: '#mo', hold: 1200 });
  await r.wait(800);
  await r.hold(1800);
  await r.caption('Step 6: press Switch to work in the new company');
  const sw = (await page.evaluateHandle(() => [...document.querySelectorAll('.company-card button')].filter(b => b.innerText.trim() === 'Switch').pop())).asElement();
  await r.click(sw, { hold: 1000 });
  await r.wait(1800);
  await r.hold(1200);
  await r.caption('Step 7: the name in the top bar changed, and Quotations is empty: the data is kept apart');
  await A(() => go('quotes')); await sleep(1000);
  await r.hold(2600);
  await r.caption('Step 8: open Configuration > Company Profile to fill in the letterhead');
  await r.click('.o-menu-item[data-pages~="users"] .o-menu-btn', { hold: 600 });
  await r.click('.o-dd-item[data-page="profile"]', { hold: 1200 });
  await r.wait(800);
  await r.caption('Step 9: type the tagline, GSTIN, address, phone and e-mail (they print on every quote)');
  await r.type('#co-tag', 'Clean energy for homes', { hold: 300 });
  await r.type('#co-gst', '24AAAAA0000A1Z5', { hold: 300 });
  await r.type('#co-addr', '12 Test Road, Sampletown, Gujarat - 360001', { hold: 300 });
  await r.type('#co-ph', '+91 90000 00000', { hold: 300 });
  await r.type('#co-em', 'hello@mock-green.test', { hold: 500 });
  await r.caption('Step 10: choose a logo file (PNG, JPG or WebP)');
  await r.hover('input[type="file"]', 100).catch(() => {});
  const fi = await page.$('input[type="file"]'); await fi.uploadFile(logo); await sleep(1800); await r.hold(2200);
  await r.caption('Step 11: choose where the logo sits in the print header');
  await r.clickText('Right', { scope: '#cnt', hold: 1200 });
  await r.caption('Step 12: type the bank details that print on quotes and invoices');
  await r.type('#co-bankname', 'Mock Bank, Test branch', { hold: 300 });
  await r.type('#co-bank', 'A/C 000000000000', { hold: 300 });
  await r.type('#co-ifsc', 'MOCK0000001', { hold: 300 });
  await r.type('#co-upi', 'mockgreen@upi', { hold: 700 });
  await r.caption('Step 13: set the numbering: the prefix of quote, invoice and purchase numbers. Hover the (i) for help');
  await r.type('#co-qpfx', 'MG', { hold: 400 });
  await r.type('#co-ipfx', 'MGI', { hold: 400 });
  await hoverInfo(r, page, 'About Quote Prefix', 3400);
  await closeInfo(r, page);
  await r.caption('Step 14: press Save Profile');
  await r.clickText('Save Profile', { hold: 1200 });
  await r.wait(1200);
  await r.hold(1500);
  await r.caption('Step 15: the Quotation Header Preview shows the result');
  await r.do(() => { const e = document.getElementById('co-name'); const p = [...document.querySelectorAll('#cnt .card, #cnt section')].find(x => /Quotation Header Preview/.test(x.innerText)); if (p) p.scrollIntoView({ block: 'center' }); }, 3000);
  await r.caption('Step 16: use the company name in the top bar to switch back to the first company');
  await A(() => window.scrollTo(0, 0)); await sleep(300);
  await r.click('.hd-company-chip', { hold: 1400 });
  await r.hold(600);
  await r.clickText('Mock Solar Pvt Ltd', { scope: '#co-dd', hold: 1500 });
  await r.wait(1500);
  await A(() => go('quotes')); await sleep(1000);
  await r.caption('Step 17: the first company still has its own quotes: nothing was mixed');
  await r.hold(2800);
});
