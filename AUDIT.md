# Box Estimator — Prototype Audit (Phase 1)

Date: 2026-10-08. Read-only audit of the split prototype (`index.html`, `css/styles.css`, `js/app.js` 11,257 lines, `js/shell.js`). Nothing was changed.
Line numbers are `js/app.js` lines unless a file is named. Lines marked "approx." drifted by a few lines between reviewers.

**Method:** 8 reviewers, each read one section in full: app.js 1-1000, data literal, 2818-4300, 4300-6000, 6000-7800, 7800-9600, 9600-11257, and index.html + shell.js + styles.css. Duplicates between reviewers were merged.

## 1. Summary

| | Count (approx.) |
|---|---|
| Distinct problems | ~140 |
| Serious (wrong money, lost data, broken feature) | ~35 |
| Medium | ~55 |
| Low | ~50 |
| Dead code that can be deleted | ~25-30% of app.js |

Biggest facts:
1. **Money is computed in 4 places** (screen, save, print, invoice) with different rounding, so totals disagree by ₹1 or more. Printed rows do not add up to NET PAYABLE.
2. **49% of BOM lines (98 of 199) price to ₹0 as loaded.** 70 use brand ids that do not exist; 28 have a valid brand but no price. The seed prices are placeholders and some look swapped.
3. **Much data is never saved**: products, brand edits, seed-BOM edits. Deleted/cleared prices come back on reload. Customer documents are overwritten by a placeholder.
4. **Demo data returns in production** (`_seedSampleData`) and can replace real invoices and POs.
5. **Login and roles are a screen toggle** (PIN `1234` in plain text in the browser).
6. **Saving is one blob** (`persistDB`), so 5 users overwrite each other. Needs per-record saves.
7. Roughly a dozen features throw errors or do nothing (listed in section 3).

## 2. Wrong money (must fix)

| ID | Problem | Where |
|---|---|---|
| M1 | Totals computed in 4 places (`calcAllBoms`, `printQuoteNew`, saved `q.final`, `bomCostBreakdown`) with different rounding; `final`/`gstAmt` unrounded floats (invoice shows 118000.00000001); print rounds GST per row, so print differs from saved by up to ₹1 | 5855-5856, 7021-7046 |
| M2 | Printed per-row GST ignores the discount and freight/other rows show "—", so Net column does not sum to NET PAYABLE (example: BOM 100,000 + freight 1,000 gives 119,000 vs 119,180; with 10% discount rows show 118,000 vs 106,200) | 7027-7046 |
| M3 | GST 18% hard-coded in 5 places; `CO.gstRate` setting exists but is never read; 0% GST can never be saved | 458, 2862, 5855, 7027, 7046 |
| M4 | Prices not frozen at save (`cr:null`); reprint or edit later uses today's price matrix, so total no longer equals `q.final` or the invoice | 6834, 6122, 2841 |
| M5 | "Margin" is actually markup on cost (20% gives 16.7% true margin); label it "Markup" or change the formula | 2849-2864, 5855 |
| M6 | Margin 0 turns into 20 (`q.margin||20`, `marginDefault||20`); 0 discount/GST same pattern | 6812, 6816, 7318, 5529, 5656, 5691 |
| M7 | Invoice print shows internal COST rates, not selling price; lines do not add up to invoice total; ignores BOM qty, freight, discount, GST rows, and reads live prices | 4318-4331, 4423 |
| M8 | Purchase list ignores `bom.qty` (×5 BOM under-orders 5×) and copies items without name/spec/brand (shows "—") | 4013-4034 |
| M9 | Detail print shows cost Rate next to Sell, so a customer can compute your margin | 7209-7225 |
| M10 | Template item `rate` is dropped when a template is loaded; builder/card/quote show three different costs | 6122, 6774, 7341 |
| M11 | Items with rate 0 save and print as ₹0 with no warning | 6826, 6628 |
| M12 | Freight/Other accept negatives; qty forced to whole numbers (`Math.round`), so 1.5 m becomes 2 | 6442, 6749, 8239 |
| M13 | Dashboard: Won Revenue and Win% drop when you invoice a won quote (status becomes 'invoiced'); Pipeline Value includes lost; avg margin unweighted and NaN-prone; charts use `q.sell` not `q.final` | 3137-3153, 9622 |
| M14 | Invoice numbering: strips all digits of `INV-26-001`, giving `INV-26-26002`; deleting a quote deletes its invoices, so numbers are reused; calendar year not financial year | 4177-4183, 3947 |
| M15 | Partial payments ignored: Pending/Received/Overdue wrong; "Overdue" never set; `markInvoicePaid` leaves `paidAmt` 0 | 4200-4203 |
| M16 | `today()` uses UTC, so quotes/invoices between 00:00 and 05:30 IST get yesterday's date | 2828 |
| M17 | Step 3 labels: "Unit Cost" shows total incl. BOM qty; "Selling (ex-GST)" is before discount | 6372, 6521 |

## 3. Features that throw errors or do nothing (must fix)

| ID | Problem | Where |
|---|---|---|
| F1 | Quotes search box: `_qSrchT` never declared, so typing does nothing | 3819 |
| F2 | Quotes "Next page": `totalPages` is not global, so cannot reach page 2 | 3894 |
| F3 | Invoice Print calls `printInvoice` which does not exist (`printInv` is the real one); invoice list reads `inv.invno` but data has `inv.no` | 4265, 4255 |
| F4 | Mark Paid, invoice detail, customer delete do nothing for records made in the app (numeric id vs string in `===`); same for edit/print quote from list or palette | 11255-11257, 3925, 6811, 7315 |
| F5 | Print on a saved quote prints the wizard's current draft (BLD swapped, restored in `setTimeout(0)` before printing) | 7314-7321 |
| F6 | Step 2 table lists rows of ALL BOMs; edits on the second BOM do nothing | 6191, 6626 |
| F7 | Step 3: typing in Freight/Other/Discount/GST wipes the BOM rows (`_updateS3ChargeRows` overwrites the tbody) | 6729, 6695 |
| F8 | Bookmarks crash (`_uid()` is a number); bulk-generate same | 442, 448, 482 |
| F9 | "Unsaved draft, Restore" prompt is hidden by CSS; and `autoSaveClear` removes the wrong key, so stale drafts return | index.html:143, css:905, 10790 |
| F10 | Customer modal: switching tabs discards typed data; saving from General blanks GSTIN/PAN/bank; business details cannot be saved with a name | 9286, 9431, 9493 |
| F11 | Customer editor from the table changes type "EPC Contractor/Distributor/Direct" to "Installer"; writes `note` not `notes`; documents/pricelists cannot be added to existing customers | 9219-9273 |
| F12 | BOM tag filter button has a syntax error; group manager delete broken; stray `>` in builder modal | 7678, 7563, 7617 |
| F13 | Global search: filter chips never render (id mismatch), customer results never shown, Esc and `/` do nothing, price search breaks on `brand_N` ids | index.html:168, 8526, 8329, 8468 |
| F14 | Typing in search boxes (Purchase, Invoices, Price Matrix, Price List, BOM search) re-renders the page and loses focus after each character | 3115, 4472, 9883, 7669 |
| F15 | Price list: "select all" then "Clear Prices" wipes hidden rows; blank price prompt sets all to 0; print shows "undefined"; brand filter crashes if brand deactivated; `loadPricelistTpl` overwrites prices without confirm | 9946-9967, 10174, 10316 |
| F16 | Action buttons (Print, Share, Clone, Notes, Invoice) render blank (icons stripped); same for dashboard, search, palette | 3878 |
| F17 | New rows default to phantom ids `misc`/`branded` (real ids `miscellaneous`/none), so rate 0 | 6770, 7424, 7604 |
| F18 | Pressing N anywhere wipes the in-progress estimate with no confirm; Ctrl+Z hijacks text undo | 8580, 8567 |
| F19 | Settings that do nothing: GST rate, rounding, show GST, default discount, date format, CSV separator, confirm delete, toast duration; `applyBgType`/`applySidebarBg` undefined; Masters in-page "+ Add" button does nothing | 5161-5326, 8785, 8258 |
| F20 | `exportTplCSV` columns shifted; `openCustomerPricelist` ignores chosen base pricelist; Recent-First sort wrong | 10182, 10195 |
| F21 | Price matrix filter targets `#pm-tbody` which is the quotes table id; category rename orphans products; `delCat` moves wrong products | 8594, 7779, 7789 |
| F22 | Toast warnings flash and vanish (wrong argument order, 17 call sites) | many |

## 4. Lost or corrupted data (must fix)

| ID | Problem | Where |
|---|---|---|
| D1 | `persistDB` does not save products, built-in brands/BOMs; edits and deletes of those revert on reload; cleared prices come back (seed prices merged over saved) | 8629-8647, 8690 |
| D2 | Customer documents written to `ms_docs`, read from `ms_c1_docs`; after reload placeholder overwrites the real file | 8655, 8678 |
| D3 | `_seedSampleData` re-creates demo customers/quotes when quotes empty and overwrites invoices and POs; restore skips empty arrays | 8817-8849, 8669 |
| D4 | Switching company leaks the previous company's data into the new one and saves it there | 131-139, 8664-8676 |
| D5 | `delProd` deletes other products' prices (`endsWith('_cable')` also removes `polycab_dc_cable`); `delBrand` prefix risk; no check whether brand/product/template is in use | 4801-4807, 4689 |
| D6 | `delQ` hard-deletes the quote plus its invoices (even PAID) and POs | 3946-3957 |
| D7 | New quote with an existing quote number silently overwrites it; edit-save drops fields (notes, share data) | 6842-6844 |
| D8 | `importDataJSON` trusts input (no schema, `__proto__` keys, id collisions, half-merge); export omits products/brands/BOMs/invoices; no UI uses either, so there is no backup | 10400-10450 |
| D9 | Corrupt `ms_db` is overwritten by the seeder; same for users/companies | 8664-8703, 108, 121 |
| D10 | `removeCompany`: no confirm, orphans its data and user links | 156-160 |
| D11 | Silent `catch(e){}` on writes (quota full looks like "saved") | many |
| D12 | Logo fails to save but profile saves `__ref__`; documents up to 512 KB in the 5 MB localStorage | 5710, 8655 |
| D13 | Product inline edit uses array index (stale after add/delete) | 4623 |
| D14 | Customers linked to quotes by name string; rename orphans them | 6832, 9120 |
| D15 | ID collisions: `uid()` counter, company id `Date.now()%100000`, `custom_`+uid not seeded | 2817, 151 |

## 5. Security (must fix before shared use)

| ID | Problem |
|---|---|
| S1 | Login is client-side only; PIN `1234` stored in plain text in `localStorage`; session is just a user id; roles not enforced (`_userCan` called in 2 places); company dropdown lists all companies. Replace with server login/roles |
| S2 | Stored XSS: user/company/customer/product/category/tag/group names, status, dates, `logoData`, prices go into `innerHTML`, inline `onclick` strings, and `document.write` print windows unescaped. `esc()` inside JS strings in onclick is itself unsafe (decoded before JS parses) |
| S3 | `eval(a.fn)` in the command palette with ids from data (imported id `');alert(1);('` executes) |
| S4 | Import accepts anything (see D8) |
| S5 | CSV export formula injection (cells starting `= + - @`) |
| S6 | Print popups are same-origin with `localStorage` access |
| S7 | Last-admin lockout possible; user PIN prefilled in edit form; no length/format validation |
| S8 | Cost/margin visible to every role (must be hidden server-side) |

## 6. Seed data problems (do not ship this data)

- 70 of 199 BOM items use brand ids that do not exist (`branded` 51, `my_solar` 8, `l_t` 3, `c_s` 2, others). Real ids are `mysolar`, `lt`, `cs`, `thelex`, `ningbo`, `hindal`.
- 28 more items have a valid brand but no price (`separator@connectwell` ×10 BOMs, `earthing_tb@connectwell` ×9, ...). Total 98/199 price to 0.
- 6 products have no price from any brand; 3 products appear in no BOM.
- 88 of 199 items: stored `rate` disagrees with the price matrix for the same brand+product (e.g. enclosure 96 vs 260-2200, DC SPD 850 vs 390-750).
- Price table looks swapped/implausible (DC SPD vs AC SPD, enclosure ₹96, lugs ₹1, cable flat ₹30 for all sizes).
- `acdb_combiner` outlier (~₹99,174, one MCCB at ₹38,285, `ac_mccb` listed 3 times, 10 of 13 invalid brands); 5 items with rate 0.
- No unit/size field (cable per metre, multi-size SPDs/fuses); `in:1,out:1` on all 18 BOMs; kW and voltage metadata inconsistent; item names misspelled in 13 items.
- 13 of 30 brands have no prices at all.
- **Verdict:** all prices, BOM item rates, BOM quantities/kW/voltages are demo data. Keep only the schemas and key format. The real data must come from the client.

## 7. Front-end, accessibility, deploy

- Draft prompt invisible (F9); search chip id mismatch (F13); command palette stays `aria-hidden` while open.
- Dropdowns, login user cards, home tiles are clickable `div`s (no keyboard/screen reader); no focus trap in home overlay; focus rings removed on search/palette inputs.
- Dark mode: light-grey pills have no override (unreadable text); several low-contrast colours (placeholder 2.5:1).
- Phone: inputs 14px so iOS zooms on focus; `.ct{overflow-x:hidden}` clips wide tables; modal tabs overhang; closed drawer/notes panel still focusable; hover menus misbehave on touch; navbar overflows at 375 px.
- Performance: a `MutationObserver` in shell.js re-scans the whole document on every change (price matrix gets slow).
- Deploy: no cache-busting for 604 KB JS / 94 KB CSS; needs nginx gzip and `no-cache` for html/js/css; icon/manifest/color-scheme meta missing.
- CSP: 1 inline script (theme bootstrap), ~60 inline handlers in index.html and ~400 in app.js templates, ~1,190 inline `style=`, 2 `eval`, `document.write` print popups. Interim policy: `default-src 'self'; script-src 'self' 'unsafe-eval'; script-src-attr 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-src data: blob:; object-src 'none'`. Remove `eval` first to drop `unsafe-eval`.
- Duplicate CSS rules (`.tc-grid`, `.mo-field-row`, `#nav-toggle`, ...) to merge.
- Role-gated menus (Users, Companies, Settings) visible to all roles.

## 8. Dead code to delete (about 25-30% of app.js)

| What | Lines (app.js, approx.) |
|---|---|
| Old single-BOM wizard (overridden at 8183-8200, 8232): `newQuote`, `loadTmpl`, `rBuild`, `stepNext`, `rStep2`, `onQty`, `onRate`, `resetRate`, `onNote`, `onBrand`, `updSum`, `addRow`, `delRow`, `clearBom`, `batchBrand`, `rStep4`, `saveQuote`, `printQuote`, `editQ`, `printQ`, `rMBoms`, `addBomTmpl`, `editBomTmpl`, `deleteBomTmpl`, old `onProd` — then rename the `*New` versions to the plain names and drop the override block | 2959-3975, 4810-4886, 6315 |
| Theme editor, colour themes, custom themes, `setTh`, `restorePrefs`, `te*` helpers, `rThemePicker`, `openTP` (~485 lines) and CSS `.ts-*`, 7 `[data-theme]` blocks | 7791-8180, 11087-11170, 78-86, css 77-84, 796-802 |
| Bulk-generate block | 371-463 |
| Audit trail, old global search (`odooSearch*`, with the `eval`), `ps()`, `_renderPage`, `_updateSidebarActive`, `_patchUndoUI`, `_patchOpenMo`, `window.onerror` | 636-707, 761-902, 943-977 |
| Ticker, bookmarks bar, mobile bottom nav, sound settings, legacy toast (`toastEMS`, `#toast`) and their CSS/markup | 466-523, 617-633, 711-755, 987-989, index.html 58, 81-82, 130-143 |
| Old customer list (`renderCustomerList`, `filterCustomers`, `saveCustomer`, `editCustomer`, `delCustomer`; keep `useCustomer` idea) | 9170-9217, 9544-9570 |
| Kanban (`_rQuotesKanban`), `editInv`, `brandsFor`, `stepPrev`, `s1Select`, `_s1ApplyLegacy`, `s1Apply`, `buildCoHeader`, `setBOMPrintAll`, `setItemMgn`, `fld`, `radioBtn`, `pFldSel`, `pFldTA`, `quickQuoteFromTemplate`, `exportCSV`, `_exportCSV_original`, `setPrice` (with gPmRender rework), `_roleColor`, `iconBtn`, `showHelp`, `calcBld` (after replacing fallback), unused vars | various |
| Duplicate/overridden `rMasters`, `go` wrapper no-op branches, first `rows` block in `openCustomerPricelist` | 8257-8277, 10629-10636, 10248-10257 |

**Keep (live):** `rStep1`, `rStep2Multi`, `rStep3`, `rStep4Multi`, `rBuildNew`, `updSumNew`, `refreshPerBomPrices`, `printQuoteNew`, `printQNew`, `printWithBOMSelector`, `saveQuoteNew`, `editQNew`, `newQuoteNew`, `rBreak`, `printInv` (wire it up), `openBomBuilder`, `rMBomsNew`, `loadAndBuild`, `cloneBom`, `delBomTmpl`, `showBomBreakdown*`, `quickStart`, `openTmplPicker`.

## 9. What the server move must replace

- `persistDB`/`restoreDB` (one blob, 60 call sites) become per-record save/load with `updated_at` conflict check ("someone else changed this").
- All ids and numbers server-generated: quote number, invoice number (financial-year series, never reused), records.
- Tables: companies, users (real auth), brands, products, categories, prices (brand_id + product_id), BOM templates + items, customers (+ documents in file storage), quotes (+ BOMs + items, with saved rate snapshot and customer_id), quote notes, invoices (+ payments), purchase orders (+ items), pricelists, activity/audit (user + timestamp), drafts (per user).
- Totals computed once (server or one shared function), rounded to 2 decimals, validated server-side.
- Soft-delete or void for quotes/invoices/POs; block delete of brands/products/templates in use.
- Cost/margin fields stripped by the API for roles that may not see them.
- Company logo and customer documents in storage, not browser.
- UI prefs, bookmarks, recents may stay local.
- `localStorage` inventory today: `ms_c<id>_db` (customers, quotes, invoices, purchases, prices, activity, customBoms, product_cats, brands_custom, pricelists, bomGroups), `ms_docs`, `ms_c<id>_draft`, `ms_c<id>_co`, `ms_c<id>_co_logo`, `ms_companies`, `ms_users`, `ms_session`, `ms_last_company`, and UI prefs.

## 10. Proposed fix order (Phase 2)

1. Delete dead code and rename `*New` functions (removes about 25% of the bugs for free). Run the onclick-to-function checker.
2. Remove `_seedSampleData` and the demo data in `DB` (keep schemas).
3. One `computeTotals()` with one rounding rule and a GST setting; use it on screen, save, print, invoice. Freeze rates at save.
4. Fix the broken features in section 3 (mostly 1-line fixes).
5. Fix id comparisons (`String(a)===String(b)`) and the key/restore mismatches.
6. Escape all output; replace `eval`; move to data attributes where cheap.
7. Phase 3 then replaces storage, login, roles.

## 11. Decisions needed from the owner

1. GST: flat 18% setting, or CGST/SGST/IGST + HSN codes (adds about 12-16 h).
2. "Margin": keep as markup on cost (rename label) or change to true margin on sell?
3. Invoice numbering format and financial-year reset (e.g. `INV/2026-27/0001`).
4. Quote numbering format; may two users create quotes at once (yes, server sequence)?
5. Should invoices be voided rather than deleted when a quote is deleted? (recommended)
6. Which roles may see cost price and margin?
7. Real brand list, product list (with unit and size), price list and BOM templates from the client.
8. Hosting: the notes say Contabo; confirm whether any part goes on Hostinger.
