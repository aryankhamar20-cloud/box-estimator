# Box Estimator: build plan for the next phase, in 2 parts

Requirements: `NEXT_PHASE_REQUIREMENTS.md`. Base: main 8d9d1b6 (live 1a7462f). Branch: changes-2026-12-16.
Status 2026-12-16: plan ready, waiting for the owner's "start phase 1". Nothing built.

Owner decisions 2026-12-16: search is ONE box, the user types everything together (e.g. "dcdb 2 out 600 v") and sees exact then related; no extra spec fields to fill (type, in/out, voltage, ampere are read from name and specs); one cover image per BOM, compressed before upload; a BOM without a photo keeps an empty placeholder of the same size; popup never for rate or margin.

## Phase 1: screen changes, no database change

| Step | Work | Files | Done when |
|---|---|---|---|
| 1.1 | Side menu becomes one row under the top bar (icon, name, counts); "More" on narrow laptops | index.html, js/shell.js, css | every page reachable, roles respected, one row at 1280 / 1366 / 1536 / 1920 |
| 1.2 | Inner text buttons become icons (places 1-9), main buttons stay; hover name and label on each | js/app.js, js/masters.js, js/customers.js, css | same actions work, keyboard reachable |
| 1.3 | Search: case, space and unit forms, any word order, typo tolerance on words only, exact then related; BOM tags, products and brands included; same matcher in template search and BOM Manager | new js/search-match.js, js/app.js, js/masters.js, test | test table of typed strings -> expected BOMs; 32A never matches 63A as exact |
| 1.4 | Changed-BOM popup on leaving Configure BOM: Modify / Create new / Skip (rows, product, brand, qty only; roles that may edit BOMs) | js/app.js, js/masters.js, test | each choice verified; old saved quotes unchanged |

## Phase 2: cover images and side filters (database change for the image only)

| Step | Work | Files | Done when |
|---|---|---|---|
| 2.1 | Migration (additive, with rollback): cover image path on estimator.bom_templates; private storage for images | db/migrations, db/rollback | owner approves and the SQL is applied; old code still works |
| 2.2 | Upload / replace the one cover image in the BOM dialog (admin, manager); resized and compressed in the browser before upload (about 800 px, WebP or JPEG, about 150 KB or less), server checks type and size; served by the API from the same origin, like the company logo; replaced file removed from storage | api/routes/masters.php, api/lib/Files.php, js/masters.js | upload, show, replace; stored file is small; other company cannot read it |
| 2.3 | Card: cover image (empty placeholder if none), type, name, cost, 3 icons, all cards the same height | js/app.js, css | grid tidy with and without photo |
| 2.4 | Side filters (values read from name and specs): Type first, then only that type's filters; counts; Clear; works with search | js/app.js (or new js/bom-filters.js), css, test | filter results match the data |

## Every phase
Drift check against live, build on the branch, related tests while building, one full suite, check on localhost,
owner looks and says "deploy", backup and deploy with the script, verify on live, TRACKER line.
