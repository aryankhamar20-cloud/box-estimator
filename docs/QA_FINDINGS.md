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
