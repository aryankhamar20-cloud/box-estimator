# Box Estimator: build plan for the next phase, in 2 parts

Requirements: `NEXT_PHASE_REQUIREMENTS.md`. Base: main 8d9d1b6 (live 1a7462f). Branch: changes-2026-12-16.
Status 2026-12-16: plan ready, waiting for the owner's "start phase 1". Nothing built.

Assumptions (owner asked for the plan without answering these; change if wrong): separate spec fields on the BOM = yes;
one image per BOM; a BOM without a photo shows a plain box with its type name; popup never for rate or margin.

## Phase 1: screen changes, no database change

| Step | Work | Files | Done when |
|---|---|---|---|
| 1.1 | Side menu becomes one row under the top bar (icon, name, counts); "More" on narrow laptops | index.html, js/shell.js, css | every page reachable, roles respected, one row at 1280 / 1366 / 1536 / 1920 |
| 1.2 | Inner text buttons become icons (places 1-9), main buttons stay; hover name and label on each | js/app.js, js/masters.js, js/customers.js, css | same actions work, keyboard reachable |
| 1.3 | Search: case, space and unit forms, any word order, typo tolerance on words only, exact then related; BOM tags, products and brands included; same matcher in template search and BOM Manager | new js/search-match.js, js/app.js, js/masters.js, test | test table of typed strings -> expected BOMs; 32A never matches 63A as exact |
| 1.4 | Changed-BOM popup on leaving Configure BOM: Modify / Create new / Skip (rows, product, brand, qty only; roles that may edit BOMs) | js/app.js, js/masters.js, test | each choice verified; old saved quotes unchanged |

## Phase 2: images, BOM fields, side filters (database change)

| Step | Work | Files | Done when |
|---|---|---|---|
| 2.1 | Migration (additive, with rollback): image path and type, phase, ampere, voltage, in, out on estimator.bom_templates; private storage for images | db/migrations, db/rollback | owner approves and the SQL is applied; old code still works |
| 2.2 | Upload / replace image in the BOM dialog (admin, manager; JPG/PNG/WebP, size limit); served by the API from the same origin, like the company logo | api/routes/masters.php, api/lib/Files.php, js/masters.js | upload, show, replace; other company cannot read it |
| 2.3 | Spec fields in the BOM dialog, pre-filled from name and specs; one-time fill for existing BOMs, shown for review | js/masters.js, api | every existing BOM checked |
| 2.4 | Card: image, type, name, cost, 3 icons | js/app.js, css | grid tidy with and without photo |
| 2.5 | Side filters: Type first, then only that type's filters; counts; Clear; works with search | js/app.js (or new js/bom-filters.js), css, test | filter results match the data |

## Every phase
Drift check against live, build on the branch, related tests while building, one full suite, check on localhost,
owner looks and says "deploy", backup and deploy with the script, verify on live, TRACKER line.
