/* Helpers added by the re-recording of the demos after the (i) info icons (REC-2). Kept apart from _util-b2.js and tools/gifs/lib.js.
   hoverInfo(r, page, needle): moves the cursor onto the first visible (i) icon whose aria-label ("About <label>") contains `needle`
   (a string, case-insensitive) and holds the picture while its tip (#info-pop) is open. Throws when no such icon is visible.
   closeInfo(r, page): moves the cursor away so the tip closes (Esc does not close a tip that opened by hover: it re-opens at once, see the report). */
'use strict';
const sleep = ms => new Promise(x => setTimeout(x, ms));
async function hoverInfo(r, page, needle, ms, scope) {
  const h = await page.evaluateHandle((n, sc) => {
    const root = sc ? document.querySelector(sc) || document : document;
    const vis = e => { const b = e.getBoundingClientRect(); return b.width > 2 && b.height > 2 && b.top >= 0 && b.bottom <= innerHeight; };
    return [...root.querySelectorAll('.info-i')].filter(e => vis(e) && (e.getAttribute('aria-label') || '').toLowerCase().includes(String(n).toLowerCase()))[0] || null;
  }, needle, scope || null);
  if (!h.asElement()) throw new Error('no visible (i) icon for: ' + needle);
  await r.hover(h.asElement(), ms || 3200);
  const open = await page.evaluate(() => { const p = document.getElementById('info-pop'); return !!(p && !p.hidden && p.textContent.trim()); });
  if (!open) throw new Error('the tip did not open for: ' + needle);
}
async function closeInfo(r, page) {
  await r.moveTo(760, 90, 2); await page.mouse.move(760, 90); await sleep(500); await r.snap(300);
  const open = await page.evaluate(() => { const p = document.getElementById('info-pop'); return !!(p && !p.hidden); });
  if (open) throw new Error('the tip is still open');
}
module.exports = { hoverInfo, closeInfo };
