/* GIF ch2-info-icons: what the small round (i) icons are: hover and press on a Dashboard tile, press on a column heading (it explains, it does not sort),
   a field of the Add Customer window, the keyboard (Tab to an icon, Esc closes) and the fact that the icons are not printed.
   node tools/mock-api.js 8861   then   set APP_URL=http://127.0.0.1:8861/?api=1 & node tools/gifs/scenarios/ch2-info-icons.js */
const U = require('./_util-b1');
const X = require('./_util-rec1');
(async () => {
  const { page, r, errors, close } = await U.start('ch2-info-icons', { as: 'admin', height: 760 });
  /* the pointer goes to the first letters of a heading (not to its (i) icon at the end) and presses there */
  const clickHeadingText = async (text, o) => {
    const p = await page.evaluate(t => {
      const th = [...document.querySelectorAll('#cnt th')].find(x => x.innerText.trim().toLowerCase().startsWith(t));
      if (!th) return null;
      const w = document.createTreeWalker(th, 4); let n; while ((n = w.nextNode())) { if (n.nodeValue.trim()) break; }
      const rg = document.createRange(); rg.setStart(n, 0); rg.setEnd(n, Math.min(3, n.nodeValue.length));
      const b = rg.getBoundingClientRect(); return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
    }, text.toLowerCase());
    if (!p) throw new Error('no heading ' + text);
    await r.moveTo(p.x, p.y); await r.ripple(); await page.mouse.click(p.x, p.y); await U.sleep(500); await r.snap((o && o.hold) || 900);
  };
  const names = async () => page.evaluate(() => [...document.querySelectorAll('#cnt tbody tr')].map(tr => tr.innerText.trim().split('\n')[0]).join('|'));
  try {
    await r.caption('Step 1: small round (i) icons sit next to labels, tiles and headings. Here is one on a Dashboard tile');
    await r.highlight('.info-i[aria-label^="About Total Quotes"]', true);
    await r.hold(2600);
    await r.highlight('.info-i[aria-label^="About Total Quotes"]', false);
    await r.caption('Step 2: move the pointer over an (i). A short note explains the label');
    await r.hover(await X.infoIcon(page, 'Pipeline value'), 2800);
    await r.caption('Step 3: press (or tap) the (i) to read the note. This does not open the tile. Press it again to close');
    await r.click(await X.infoIcon(page, 'Total Quotes'), { hold: 3000 });
    await r.click(await X.infoIcon(page, 'Total Quotes'), { hold: 900 });

    await r.caption('Step 4: lists have them too. Open Sales, then Customers');
    await U.menu(r, 'Sales', 'Customers', { holdMenu: 700, hold: 1200 });
    await r.caption('Step 5: every column heading has an (i). Move the pointer over the one at Phone');
    await r.hover(await X.infoIcon(page, 'Phone', '#cnt'), 2600);
    const before = await names();
    await r.caption('Step 6: press the (i) at Name / Firm. It only explains. The list is NOT sorted by it');
    await r.click(await X.infoIcon(page, 'Name / Firm', '#cnt'), { hold: 3000 });
    if ((await names()) !== before) throw new Error('pressing the (i) changed the order of the list');
    await r.caption('Step 7: to sort, press the heading word itself. The order turns around');
    await clickHeadingText('Name / Firm', { hold: 2000 });
    if ((await names()) === before) throw new Error('pressing the heading word did not sort');

    await r.caption('Step 8: windows have them too. Press Add Customer');
    await r.click(await U.visible(page, '.tbar button[onclick*="openAddCustomer"]'), { hold: 900 });
    await r.caption('Step 9: each field has an (i). Hover over the one at Contact Name');
    await r.hover(await X.infoIcon(page, 'Contact Name', '#mo'), 2800);
    await r.caption('Step 10: the keyboard works too. Click the Contact Name box, then press Tab');
    await r.click('#c-name', { hold: 600 });
    await r.key('Tab', 2800);
    await r.caption('Step 11: Tab moved to an (i) and its note opened. Press Esc to close the note');
    await r.hold(1200);
    await r.key('Escape', 1800);
    if (await X.popText(page)) throw new Error('the note did not close on Esc');
    await r.caption('Step 12: the window is still open. Press Cancel to close it');
    await U.clickIn(r, '#mo-f', 'Cancel', { hold: 900 });

    await r.caption('Step 13: the (i) icons are for the screen only. In print view they are gone');
    await r.hold(1200);
    await page.emulateMediaType('print'); await U.sleep(500);
    await r.hold(2600);
    await page.emulateMediaType('screen'); await U.sleep(400);
    await r.caption('Step 14: back on screen the (i) icons are there again');
    await r.hold(1800);
    await U.finish(r, errors, close);
  } catch (e) { await close(); throw e; }
})().catch(e => { console.error(e); process.exit(1); });
