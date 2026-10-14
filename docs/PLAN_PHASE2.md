# Phase 2 plan — Fix the prototype (CEO-approved 2026-10-14)

Goal: a prototype that is correct, clean, Odoo-look, and ready to be connected to the server in Phase 3.
Still runs on browser storage at this stage. Viewable locally at **http://127.0.0.1:8780/** (port 8780 is the main copy; agents use their own ports).
Source of truth for problems: `AUDIT.md`. Progress: `TRACKER.md`.

## Decisions (owner: "work according to your recommendation")
| # | Decision | Why |
|---|---|---|
| D-GST | GST is a company setting, default 18%, applied once on (subtotal + freight + other − discount). CGST/SGST/IGST + HSN is NOT in Phase 2; the totals function keeps a hook for it. | Client has not asked for HSN invoices; flat setting removes the 5 hard-coded 0.18s without 12-16 h of extra work. |
| D-MARKUP | Formula stays `sell = cost × (1 + m/100)`, label everywhere becomes "Markup %". | Every saved number keeps meaning; only the word was wrong (20% markup = 16.7% margin). |
| D-NUM | Quote `Q-0001`; invoice `INV/2026-27/0001` (Indian financial year, resets 1 April, never reused). Local counter now; server sequence in Phase 3. | GST invoices need gapless, never-reused numbers. |
| D-COST | Cost price and margin visible to admin and manager only; hidden from role "user" in screens and prints. Server enforces in Phase 3. | Staff must not see margin; customer documents never show cost. |
| D-DEL | Quotes/invoices/POs are voided, not hard-deleted; a quote with a paid invoice cannot be removed. | Audit trail and invoice numbers must survive. |
| D-DATA | No demo data in the app. A separate `js/dev-seed.js` (clean, valid ids, every used brand+product priced, marked DEV ONLY) loads only on localhost so we can view and test. It is never deployed. | Honours "no fake data"; keeps local viewing possible. |
| D-STYLE | Keep the prototype's layout and flows (wizard, menus). Restyle to exact Odoo 20 tokens via the `/odoo` skill (reference in `C:\My solar\Sales CRM Hub\docs\odoo-reference`). No redesign of UX. | Owner said same UI/UX + Odoo skill. |
| D-HOST | Contabo, same as sales (Phase 4). | Matches the notes; Hostinger setup is the owner's DNS task. |

## How the work is run (CEO model)
- Git repo in this folder; every agent works in its **own worktree/branch**. CEO reviews each diff, merges, runs the checks, and rejects anything that does not meet the rules below.
- Order matters: the big deletion goes first and alone (otherwise 5 agents would fight over the same 11k lines), then parallel work on separate areas, then security + QA last.
- Every agent gets: its slice of `AUDIT.md`, the decisions above, and the rules below. Each reports: what changed, evidence (command output / screenshot), what it did NOT fix.

## Waves

### Wave 1 — Clean-up (1 agent, alone)
Delete dead code (AUDIT §8), rename `*New` functions to plain names, drop the override block, delete theme editor / ticker / bookmarks / sound / bulk-generate / old search / audit panel / old customer list / mobile bottom nav and their CSS + markup, remove `_seedSampleData` and all demo data from `DB`, fix `restoreDB` guards. Add `tools/check-handlers.js` (every inline `onclick` function exists; no duplicate function names; `node --check`). 
Why first: removes ~25% of bugs and makes every later diff small.
Done when: checker passes, all 9 screens render, no console errors, app.js is ~8,000 lines.

### Wave 2 — Parallel (4 agents, separate areas)
| Agent | Scope (AUDIT ids) | Files mainly touched |
|---|---|---|
| A-Money | One `computeTotals()` (rounds once, GST setting, markup label), frozen rates at save, template rate load, PO qty × BOM qty, invoice/print built from saved quote, no cost on customer prints, zero-rate warning, negatives, fractional qty (M1-M12) + unit tests in `tests/totals.test.js` | calc, wizard Step 3/4, print, invoice print |
| B-Sales | Quotes list, search, paging, status, void-not-delete, quote numbers, invoices (FY numbering, mark paid, payments, overdue), POs, dashboard maths, id comparisons, drafts, wizard Step 2/3 bugs, print-saved-quote, `today()` (M13-M16, F1-F9, F17, F18, D6, D7) | quotes/invoices/purchase/dashboard/wizard UI |
| C-Masters | Masters + price matrix + pricelist + customers + settings + company profile: persist everything correctly, product/brand/template delete checks, prefix-delete bug, customer modal tabs, customer editor, docs key, pricelist controls, settings that do nothing, import/export + backup that is really complete (D1, D2, D4, D5, D8-D15, F10-F21) | masters, price, pricelist, customers, settings, persistDB/restoreDB |
| D-Odoo | Restyle `css/styles.css`, `index.html`, `js/shell.js` to the exact Odoo 20 tokens with `/odoo`; control panel, list/kanban/form patterns, status badges, buttons, popovers; front-end issues AUDIT §7 (dark mode, iOS zoom, table clipping, keyboard/aria, focus rings, draft prompt visible) | css/, index.html, shell.js only |
| E-Data | `js/dev-seed.js` (localhost only), plus schema validation of masters (every BOM item brand/product exists) | js/dev-seed.js, validation helper |
Why separate areas: git merges cleanly when agents touch different regions; D-Odoo touches no JS logic.

### Wave 3 — Security + QA (2 agents)
- Security: escape all output, remove `eval`, delegated handlers where cheap, CSV injection, import validation, CSP-ready (S2-S6).
- QA: click through every screen and flow in the browser (create estimate with 2 BOMs → save → edit → print → invoice → mark paid → PO; masters CRUD; price list; customers; settings; roles), phone width, dark mode; file bugs; fix or report.
Then CEO runs a final code review pass and updates AUDIT/TRACKER.

## Rules for every agent
1. Work only in your worktree; commit small, clear messages; do not touch files outside your scope.
2. Read the AUDIT items you own; fix them properly, do not hide them.
3. No demo data in the app; never type passwords; never touch the live server, DNS or Supabase.
4. After editing run `node --check` on JS and `node tools/check-handlers.js` (after wave 1). Report real output.
5. Odoo look: use the `/odoo` skill reference numbers exactly; no invented components.
6. If something needs an owner decision, stop and say so instead of guessing.

## Quality gates (CEO checks before merging a wave)
- Checker passes; no console errors on all 9 screens; totals test passes.
- A saved quote's screen total = printed NET = invoice amount = purchase list basis (one number).
- Reload keeps everything (products, brands, prices, BOMs, customers, docs, invoices).
- No `eval`; no unescaped user text in HTML.
- Screenshots side by side with the Odoo reference for key screens.

## After Phase 2
Update TRACKER, then Phase 3 (database + API + login) with the owner's go.

## CEO security decisions (2026-10-14, from the Security-prep report)
1. **Print popups:** keep `document.write` for now, but every interpolated value goes through `Safe.*` (no unescaped data). A same-origin `print.html` + postMessage is a later hardening step (Phase 4+), not Phase 2.
2. **Inline `style=""`:** kept permanently; CSP uses `style-src 'self' 'unsafe-inline'`. We do not convert ~1000 inline styles to classes.
3. **Inline `on*=` handlers:** keep for now (interim CSP `script-src-attr 'unsafe-inline'`); any handler that carries data (ids, names) is built with `Safe.call` / `Safe.js`, never `esc()`. Delegated `data-action` listeners are a later hardening, not Phase 2.
4. **Record ids:** rule `^[A-Za-z0-9_-]{1,64}$`; enforced on import now and by the API in Phase 3.
5. **Scanner gate:** `node tools/scan-unsafe.js --max-unsafe N`; baseline N=241 on 2026-10-14; Wave 3 target UNSAFE = 0 and every REVIEW triaged; the gate runs in the release builder.
6. **Trusted Types / COOP:** not in scope.
7. **Hostname:** `estimator.mysolarhome.net`; HSTS WITHOUT `includeSubDomains` (the client's wap/server subdomains must not be affected).
8. **CSP hash of the inline theme script:** refreshed by `node tools/csp-hash.js` in the release builder.
9. `eval` in the command palette (`execCmdItem`) is removed in Wave 3 (function table instead).

## CEO decisions on the Odoo UI report (2026-10-14)
1. Settings > "UI Design System" (shape, button style, gradient/glass, font): REMOVE the controls (pinned to Odoo values).
2. Dark mode stays as derived (only 3 reference values exist); re-measure later only if the owner asks.
3. The three small AA deviations (muted text #5F666D, text on teal tint #01585C, red counter #D23F3A): ACCEPTED (readability beats exact hex).
4. Soft-badge text stays Odoo-exact.
5. Print windows (quotation, invoice, PO, price list) keep their own professional palette; recolouring to company branding is a later option.
6. Unmeasured weights (500) accepted.
7. Six CSS files stay (HTTP/2 + gzip); no bundling.
8. Wave 3 "template sweep" (app.js + masters/pricelist/customers templates): follow the Odoo agent's list: buttons for wizard steps, draft prompt via toastEMS actions, recent panel buttons, login/company dropdown buttons (then delete the converters in shell.js), chart colours from CSS variables (redraw on theme toggle), clickable table rows keyboard-accessible, ONE purple `.bA` per area, emoji icons replaced by SVG, inline `style=` offenders replaced by classes (print code excluded).
