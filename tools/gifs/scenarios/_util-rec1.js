/* Extra helpers for the demos that show the (i) info icons (REC-1). The shared files lib.js and _util-b1.js are not edited.
   const X = require('./_util-rec1');   const btn = await X.infoIcon(page, 'New password', '#mo');   await r.hover(btn, 2200); */
'use strict';

/* the visible (i) button whose aria-label ("About <label>") contains `text`; scope is an optional CSS selector of the area to look in */
async function infoIcon(page, text, scope) {
  const h = await page.evaluateHandle((t, sc) => {
    const want = t.toLowerCase(), root = sc ? document.querySelector(sc) : document;
    if (!root) return null;
    return [...root.querySelectorAll('.o_info_btn')].find(b => {
      const r = b.getBoundingClientRect();
      return r.width > 2 && r.height > 2 && (b.getAttribute('aria-label') || '').toLowerCase().includes(want);
    });
  }, text, scope || null);
  if (!h.asElement()) throw new Error('no visible (i) icon for: ' + text);
  return h.asElement();
}

/* the text the open popover shows ('' when none) */
async function popText(page) {
  return page.evaluate(() => { const p = document.getElementById('info-pop'); return p && !p.hidden ? p.textContent : ''; });
}

module.exports = { infoIcon, popText };
