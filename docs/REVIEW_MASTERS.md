# Independent review of the Masters work (2026-10-14) + CEO decisions

Reviewed a677026 (before Money's merge). HIGH items reproduced in the browser. Tests and checker were green. Line numbers are approximate.

## HIGH
- H1 Role/company guards missing on everything Masters added: `switchCompany`, `_companyDropdownHTML`, `_loadSession` ignore `user.companyIds`; `openAddCompany` has no role check; `ADMIN_PAGES` covers only users/companies/settings so role "user" can open Price Matrix, Masters, Price List, Customers and call delete functions, export masters CSV. Fix: companyIds check everywhere (admins excepted); `_userCan` actions (`edit_masters`, `delete_masters`, `view_cost`) applied in `go()` AND at the top of every mutating function and export.
- H2 Last-writer-wins across browser tabs silently loses data (`persistDB` writes the whole DB; no `_savedAt` check, no `storage` event). Fix: compare stored `_savedAt` with the loaded one before writing; if newer, stop, show a banner "Data changed in another tab: reload"; listen to the `storage` event.
- H3 A customer picked via "+ Quote" is never linked to the saved quote: `saveQuote` does not persist `BLD.customerId`; name edits orphan quotes. Fix: persist `customerId` in `saveQuote`, carry it in `editQ`, clear it when the typed name no longer matches, add a customer picker to the wizard input.

## MED
- M1 Company edit on Companies page lost on reload (modal does not `persistCO`; `loadCoFromCompany` overlays stale blob). Fix: COMPANIES is the only source for name, tagline, address, phone, email, gstin.
- M2 Company switch leaks the in-progress estimate (`BLD`, undo, `_plSel`, filters) - same as Sales review finding 2 (Sales-fix owns `switchCompany`/BLD reset).
- M3 A corrupt blob is copied aside on EVERY load (more `_corrupt_*` copies, quota). Fix: reuse an identical copy or move (set + remove) so exactly one copy exists.
- M4 Masters CSV import can create duplicate names (name-clash check only when the row matches an existing id). Fix: error when the name exists under a different id (brands, products, BOM templates).
- M5 Price-matrix CSV does not round-trip with csvSep=";" (comment row delimiter detection). Fix: skip comment lines after unquoting / no ";" in comment text.
- M6 Dead settings: Show GST, Round Totals, GST Rate (`||18` shows 0 as 18) - partly obsolete after Money's merge: verify gstRate; REMOVE Show GST and Round Totals rows.
- M7 Product with no category invisible in Price Matrix/Add Price. Fix: default `cat` in `_migrateDB` or an "Uncategorised" group.
- M8 `backup_pre_import` safety copy never removed, eats quota. Fix: delete after a successful import; skip it when usage would exceed ~45% of quota (download remains).
- M9 First-run admin creation open whenever USERS is empty (corrupt/filtered list). Fix: first-run only when `ms_users` is genuinely absent; otherwise show "restore users from the safety copy".
- M10 Import overlays `data.company` onto CO (should replace); `_normaliseSalesData` runs before CO updated; import dialog should show/compare backup company id/name.

## LOW (fix if cheap)
`pmPaste` empty cells delete prices without confirm and rows past the end drop silently; new category differing only by case; usage checks ignore `DB.pricelists` and autosave draft; plain-object maps break for names like "constructor"/"toString" (use `Object.create(null)`/Map) incl. `linkQuotesToCustomers`; `restoreDB` non-object JSON (`[]`, `null`) not quarantined; `_completeLogin` sets CURRENT_USER before the "no company" return; `_openUserModal` silently assigns first company; `parsePrice("12,5")` = 125 (decimal comma); `gSearch` counts customer quotes by name instead of customerId.

## Test gaps
No tests for `persistDB`/`restoreDB` (quota failure, quarantine, rollback, company isolation, tab conflict), role guards, first-run, customer linking via `saveQuote`; CSV tests for `;` round-trip, duplicate-name-new-id, prototype-name names.

## CEO decisions
1. Role "user": NO access to Price Matrix, Masters, Price List or BOM templates (cost visible there); Customers: view/add/edit own notes, no delete; Quotes as in docs/REVIEW_SALES.md. Role "manager": may edit masters and customers, see cost; ONLY admin may delete brands/products/categories/units/BOM templates/customers, manage users and companies.
2. Users are limited to their `companyIds` everywhere; creating or archiving companies is admin-only.
3. First-run: only when `ms_users` is absent. A corrupt or emptied list shows a restore message instead of a new-admin form.
4. Plain PIN in localStorage stays until Phase 3 (real server auth); local dev only. Never shown in the UI.
5. Show GST and Round Totals settings: REMOVED (per-quote GST checkbox and the whole-rupee round-off line replace them). GST Rate stays and allows 0.
6. Multi-tab: block the stale tab with a banner and a Reload button (no merge).
