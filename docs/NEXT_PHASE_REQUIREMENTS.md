# Box Estimator: next phase, requirements (collecting; do NOT build until the owner says start)

Started 2026-12-16. Base: main 8d9d1b6 (live release 1a7462f). Branch: changes-2026-12-16.

| # | Requirement (owner's words, summarised) | Proposed approach | Open question |
|---|---|---|---|
| 1 | The side menu options (owner calls them KPIs: Dashboard, New Quote, Quotes, ...) must move to the top, all in one proper row (confirmed with a screenshot 2026-12-16) | Horizontal menu row under the top bar, icon + name, counts kept; left sidebar removed so pages use the full width. Quote Summary stays as it is | At narrow widths: "More" menu (no shrinking) |
| 2 | Search icon: BOMs found despite spelling, spacing or case differences (incl. ampere written in any way); exact match plus related suggestions | One shared matcher: case/space/unit normalising, any word order, typo tolerance for words only (never for numbers), exact group first, then "related"; also search tags and the products/brands inside a BOM; use it in top search, New Quote template search, BOM Manager | BOM first, then the other types? |
| 3 | Dedicated filters for the person searching | Chips: type, phase, ampere, voltage, in/out, brand; read from BOM name/specs, no database change | Is the filter list right? |
| 4 | BOM template cards (New Quote): "Add to quote", "Preview", "Cost" become icons (add-to-cart, eye, rupee) placed in the empty space beside the amount; do the same everywhere in the app where it can be done. List all places first | Inventory of text buttons on every screen, then agree the list | Confirmed 2026-12-16: main buttons stay as text, inner buttons become icons |
| 5 | After picking a BOM and adding a row or changing details, going to the next step shows a popup: Modify current BOM / Create new BOM (with technical specification) / Skip | On leaving the Configure BOM step (and on Save quote): one popup listing each changed BOM. Create new reuses the Save BOM dialog (name, group, specs, tags); Modify updates the template for future quotes only; Skip keeps the change in this quote | Confirmed 2026-12-16: rate and margin never trigger; popup on moving to the next step; Create new asks technical specification etc. in a dialog over the same page |
| 6 | Every BOM has its own image; card like Amazon / Blinkit: image on top, then group and name, then the 3 action icons | Image upload in the BOM create/edit dialog, stored by the app and served from the same origin (CSP img-src self); database change | One image or several; what a BOM without image shows (rule: no stand-in icons); also in BOM Manager or on print? |
| 7 | Side filter panel like Amazon (the menu moved up to make room); only filters relevant to the selected type (DCDB shows DCDB filters); ticking a box narrows the cards | Left panel on New Quote template step: Type first, then that type's filters (checkboxes with counts, OR inside a group, AND between groups, Clear). Extends requirement 3. Proposed: real fields on the BOM (type, phase, ampere, voltage, in/out), pre-filled from name/specs, added in the same database change as images | Fields vs reading names; which other pages get the panel |

More requirements will follow one at a time.

## Requirement 4: inventory of text buttons that can become icons (2026-12-16, awaiting owner's pick)

| Place | Buttons -> icon |
|---|---|
| New Quote, template cards and list view (BOMs and kits) | Add to quote / Add another (cart+), Preview (eye), Cost (rupee), beside the amount |
| New Quote, BOM summary rows | Cost breakdown (chart) |
| Customers rows | New quote (document+), Edit (pencil) |
| BOM Manager rows | New quote (document+) |
| Master Table > Products rows | Edit (pencil) |
| Product Orders cards | Items (list + count), Receive all (check), Print PO (printer), Void (ban, red) |
| Quote view | Print, Edit, Share, Clone, New version, Notes, Void (keep text: Make product order) |
| Settings import/export rows | Export CSV (download), Import CSV (upload), Sample file (file) |
| Dashboard cards | Show data (table) |

Keep as text: main page buttons (New quote, Add ..., Save, Configure BOM, Print/PDF), tabs and view switches, dialog buttons, items inside "..." menus.
Every icon gets a hover name (tooltip) and accessible label. Live checked 2026-12-16: still release 1a7462f, same as the base.
