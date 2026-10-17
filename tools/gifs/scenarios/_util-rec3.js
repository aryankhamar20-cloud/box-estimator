/* Helpers for the re-recording of the chapter 2-4 demos on the Odoo-20 look (REC-3). The shared files lib.js and _util-b1.js are not edited:
   this file re-exports everything of _util-b1 and replaces the helpers whose selectors changed with the new look
   (top menu = .o_nav_entry buttons, menu items = .dropdown-item, company list = .o_switch_company_item).
   const U = require('./_util-rec3');  — same API as _util-b1 (start, menu, clickIn, visible, pick, ...). */
'use strict';
const U = require('./_util-b1');

/* open a top menu group and click an item:  await menu(r, 'Products', 'Price Matrix') */
async function menu(r, group, item, o) {
  o = o || {};
  const g = await r.page.evaluateHandle(t => [...document.querySelectorAll('#o-menu .o_nav_entry')].find(b => b.innerText.trim().replace(/\s+/g, ' ').startsWith(t)), group);
  if (!g.asElement()) throw new Error('no top menu: ' + group);
  await r.click(g.asElement(), { hold: o.holdMenu || 700, wait: 250 });
  if (item) {
    const i = await r.page.evaluateHandle(t => [...document.querySelectorAll('#o-menu .dropdown-item')].find(b => b.innerText.trim().replace(/\s+/g, ' ').startsWith(t) && b.offsetParent !== null), item);
    if (!i.asElement()) throw new Error('no menu item: ' + item);
    await r.click(i.asElement(), { hold: o.hold || 800, wait: 700 });
  }
}

/* the first company in the list of the open company menu that is not the current one (and is not "+ Add Company") */
const OTHER_CO = '#co-dd .o_switch_company_item:not(.is-current):not(.co-dd-add)';

module.exports = Object.assign({}, U, { menu, OTHER_CO });
