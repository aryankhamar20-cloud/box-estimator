# QA findings (Phase 2, Wave 3) + CEO decisions

Snapshot tested: main at f057ed3 (before Masters-fix, Sweep, Later merges). Re-test after fixes.

## QA 1 - Estimate flow and money (14 scripted + 2 UI estimates hand-checked, 1,500-case fuzz)
VERIFIED OK: screen = saved = printed NET PAYABLE = invoice amount in every case; printed rows add up; frozen prices; clone/edit/duplicate-number prompt; zero-rate warning; PO quantity = item qty x BOM qty; live-invoice lock; no cost/markup words in customer prints; XSS-style names inert; draft restore works; Ctrl+Z does not hijack text inputs.

| # | Sev | Finding | CEO decision / fix |
|---|---|---|---|
| Q1-1 | HIGH | Role "user" sees cost in the Step 2 Brand dropdown ("Electrocom ₹280...") and (snapshot) could open/edit Price Matrix (Masters-fix since blocked the pages: re-test). `masters.js pmCellChange` had no role guard (Masters-fix added `_need`: re-test) | Step 2 brand options show names only for role without `view_cost`; re-verify price pages blocked |
| Q1-2 | MED-HIGH | Template-loaded rows are frozen at the template rate (`itemFromTmpl` makes `cr` from template `rate`), so matrix changes never reach template-based quotes and "Refresh prices" is a silent no-op ("N rates updated") | Template item `rate` becomes an override (`cr`) ONLY when the template item is flagged `fixedRate` (set when a user hand-edits the rate in the template builder); legacy templates without the flag are matrix-driven and use the template rate only when the matrix has no price. "Refresh prices" really refreshes rows without `cr`, and asks once whether to also clear hand-typed overrides; the toast reports what changed (0 changes says so). Rows with `cr` show the "custom rate" marker only for real overrides |
| Q1-3 | MED | Undo does nothing for typed values (debounced snapshot taken after the change) | Snapshot the state BEFORE the first change of a debounce window |
| Q1-4 | MED | Markup Optimizer: Apply sets 0 -> 5 (slider clamps 5..60) even when nothing changed; its sell price ignores BOM/item markups | Slider range 0-100; Apply only when the value changed; use computeTotals for the shown numbers; say when BOMs have their own markup |
| Q1-5 | MED | "Refresh prices" does not mark the estimate dirty (`_bldSig` lacks it.rate, discType, gstRate) | Dirty signature covers every stored field |
| Q1-6 | MED | Clone/edit keep the old GST rate; note says "comes from Company Profile" | Clone takes the CURRENT company rate; editing a saved draft keeps its frozen rate and shows "GST 18% (saved). Company rate is now 12% [Use 12%]"; correct the note text |
| Q1-7 | LOW-MED | Half-paisa error: round2(rate x (1+mk/100)) float product (50 at 33.33% -> 66.66 instead of 66.67; subtotal off 1-5 paise in 14 of 1,500) | Compute rate x (100+mk) in integer arithmetic then round (fix in totals.js, add the fuzz cases to tests/totals.test.js) |
| Q1-8 | LOW | Clearing the rate box sets rate 0 silently; item qty 0 becomes 1; qty 1e9 accepted; BOM markup input shows 250 while 100 applied; switching discount type resets discount to 0; Quick Start uses parseInt for markup; Quick Start / Batch Brand with a sparsely priced brand makes rows 0 without warning | Clearing the rate = reset to matrix price; qty min 0 (remove row on 0 with confirm) and max 1,000,000 with a toast; show the clamped value in the input; convert discount on type switch (keep the amount value sensible) or ask; parseFloat; warn with the count of rows left unpriced |
| Q1-9 | LOW | Per-item markup (`it.mr`) has no UI; `iMgn` computed and unused in rStep2 | Remove the dead variable; keep engine support; no UI in Phase 2 |
| Q1-10 | LOW | Purchase "received" truncated with parseInt (14.5 -> 14) | Allow decimals per product unit |
| Q1-11 | LOW | Draft autosave only via setters calling autoSaveSchedule (customer, project, quote no., terms do not) | All wizard inputs mark dirty and schedule autosave |
| Q1-12 | note | Partial-BOM print keeps full freight/other/amount discount/GST, so its NET differs from the quote total | By design: label the print "Partial quotation: BOM 1 and 3 of 3" |
Not reached by QA 1: real mouse clicks (pane hidden), phone/dark mode, Step 4 Print button on an unsaved draft, void/restore/payments (QA 2), customers/profile/masters CRUD (QA 3).

## QA 2 - Sales documents and roles (snapshot f057ed3, BEFORE Masters-fix/Later/Sweep merges)
VERIFIED OK (hand-checked): quote totals (1,594 / 7,751 / 3,772 / 16,815), dashboard figures vs data, invoice KPIs, PO quantities, quote-number clashes (Q-0003/Q003/q-3), per-prefix counters, FY numbering across 31 Mar -> 1 Apr (INV/2026-27/0003 -> INV/2027-28/0001), void numbers never reused, overdue starts the day after due date, overpayment/0/negative refused, reversals need a note, void/restore cascades and blocks, role-user direct calls to ~20 sales functions change nothing, role-user cost hiding on builder steps/quotes/dashboard/prints/CSV, CSV injection neutralised, company isolation (quotes, invoices, counters, customers, masters, drafts, settings), archive rules, persistence across reload, console clean on 13 pages for 3 roles.

| # | Sev | Finding | Status / decision |
|---|---|---|---|
| Q2-H1 | HIGH | Role user could open/edit Price Matrix, Masters, Price List, Company Profile (cost visible/editable; profile save with Default Markup/UPI persisted) | Masters-fix (merged) blocks price/masters/pricelist; RE-TEST. NEW: Company Profile page and `saveCoProfile` need admin-only (`edit_profile`); Default Markup visible only to view_cost roles |
| Q2-H2 | HIGH | gSearch "Prices" chip and palette "Export Price CSV" expose cost to role user; palette filter reads `a.fn` but entries use `run`, so nothing is filtered (user is offered Purchase/Invoices/Change Theme) | Sweep got the gSearch item; ADD: palette entries filtered by role/page permission (`run` entries carry `page`/`perm`); remove "Change Theme" |
| Q2-H3 | HIGH | Role escalation by direct call: user creates company and switches into unassigned company; manager deletes users, edits self to admin, deletes brands/customers | "Later" job covers company access/add; ADD to it: `deleteUser`, `openAddUser`/`openEditUser`/save handler, role change need admin; manager cannot change own role; verify manager cannot delete brands/customers (Masters-fix `_need`: RE-TEST) |
| Q2-H4 | HIGH | Two tabs: last writer wins, duplicate quote number from stale counter | Masters-fix (merged) adds revision check + banner: RE-TEST incl. that the stale tab cannot allocate numbers |
| Q2-H5 | HIGH | Restoring a voided invoice after its quote was edited gives an invoice with the OLD amount/snapshot while the quote is locked at the new total | `restoreInvoice` must compare the invoice snapshot with the quote's current `totals`/`updatedAt`: if different, block with "Quote changed after this invoice: create a new invoice" (or re-sync snapshot, admin confirm); add to SalesUtils.restoreInvoiceCheck + tests |
| Q2-M1 | MED | Changing a saved quote to another existing customer keeps the old `customerId` | Masters-fix claims fixed: RE-TEST (edit customer to another existing one) |
| Q2-M2 | MED | Add Company ignores Quote Prefix/website; edits to a non-current company ignored on switch (loadCoFromCompany copies only some keys) | "Later" task 2 (COMPANIES single source): ADD prefix + website to the list of keys |
| Q2-M3 | MED | Mistyped far-ahead manual number (Q-9999) raises the counter permanently once another quote is saved (`lastQuoteSeq` includes the live Q-9999) | Counter follows the highest number created by the AUTO generator only: store `counters.quoteBy` from auto allocation; manual numbers never raise it; test |
| Q2-M4 | MED | Purchase received qty not fractional (parseInt, no step) | same as Q1-10 |
| Q2-M5 | MED | Switching company leaves the other company's dialog open | `switchCompany`/logout call `closeMo()` and close panels/overlays |
| Q2-M6 | MED | Activity log: no year, no user, capped 100; role user can Clear it; Backup/Restore buttons shown to user/manager | log entries get ISO time + user name; keep up to 1000; Clear admin-only; hide Backup/Restore buttons for non-admin |
| Q2-L1 | LOW | Part-received PO shows "Pending" 0% | status "partial" from received/ordered quantity |
| Q2-L2 | LOW | Pipeline "Won" tile (won only) differs from "Won Revenue" (won+invoiced, incl. GST) | label tiles clearly ("Won (not invoiced)" / "Won revenue incl. invoiced"); say incl. GST |
| Q2-L3 | LOW | Average markup uses pre-discount sell, overstating for discounted quotes | use (taxable - cost)/cost |
| Q2-L4 | LOW | "Payments pending" KPI branch unreachable; dashboard has no payments KPI | add Payments pending/received KPIs for admin/manager |
| Q2-L5 | LOW | gSearch: `status:won` also returns templates/products; `status:overdue` never matches; Prices chip shown when hidden; user sees "Invoices (0)" chip | filter by entity; derive overdue; hide chips by role |
| Q2-L6 | LOW | "Valid till 31 Dec" read as 31 days | parse validity text: days/weeks/months or an explicit date; unknown = no expiry |
| Q2-L7 | LOW | Palette: Enter does nothing until arrow pressed; missing customer matches "undefined" | select first result on Enter; guard undefined |
| Q2-L8 | LOW | exportPurchaseCSV total unrounded | round2 per line |
| Q2-L9 | LOW | Role user can edit any draft (no owner field) and cannot delete own mistaken draft | add `createdBy` (user id) on quotes; user edits/deletes only own drafts |
| Q2-L10 | LOW | Draft slot is per company: next user after logout sees the previous user's estimate | draft key includes user id |
| Q2-L11 | LOW | Stored profile still carries showGST/roundTotals | drop on migrate |
| Q2-L12 | LOW | PO not flagged after its quote was edited | mark PO "quote changed" badge until refreshed |
| Q2-L13 | LOW | Quote CSV "Sub-Total" includes freight/other | split columns: subtotal, freight, other, discount, taxable, GST, round-off, payable |
Not tested by QA 2: manager vs admin Settings content, real downloads, phone width.
