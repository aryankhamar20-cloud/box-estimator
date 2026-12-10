# Round 3 status (paused by the owner on 2026-12-10, continue next day)

**2026-12-10 update: part 1 is LIVE** (release 20261210-152938-825852f): A-B06, Q2, A-B03, A-B04, A-03, A-04. A-07 needs no work. NOT live / not built: A-B01 (patch in round3-scripts, not applied), A-B02 preview (report helper only, unused), and every item in the 'Not started' column below. Open owner questions: site-down alert channel; Hide instead of delete for unused brands/products/templates/price lists; OK for small DB changes after a backup. The table below is the state before this release.

Branch `round3` (worktree `Box Estimator-wt/round3`), from main a903f97. Brief: side-session-notes/.../audit/ROUND3-brief.md. Owner approved LIST A of ADDON-REVIEW.md (advice = Yes) and the recommended answers of Q1-Q17. LIST B, A-C06, full restore are NOT approved.
Rule: UPDATE existing code with small exact edits; never rebuild or regenerate.

| Builder | Done | Half done | Not started | Next step |
|---|---|---|---|---|
| R3-Q | none | none | A-01, A-02, A-06, A-08, Q1, Q3, Q4, Q5 | client side in app.js / sales-utils.js. API needs: `GET quotes` select in api/routes/quotes.php line 114 must return validity, lost_reason, created_by_name; restore route + DB function restore_quote must allow a manager (migration + requireAdmin) |
| R3-W | Q2 | A-04 (server save toast in srv-sales.js SS.saveQuote missing), A-03 (helpers in; New version function missing; edit script e3 in round3-scripts) | A-05, A-07 only needs a test (Orders search exists since Round 2) | finish A-03, A-04, A-05 |
| R3-PO | | A-B03, A-B04 (part 1 committed; app.js edits + tests uncommitted/WIP) | A-B05, A-B09 (Q8), A-B08 | run srv-sales test, commit, check widths |
| R3-PL | A-B06 | A-B02 (report data done; preview table, CSV hint, .xlsx check missing), A-B01 (patch e4.js in round3-scripts/r3pl, not applied) | A-B07, A-B10 + Q7 | apply e4.js, test, commit |
| R3-MT | none | none | A-B11, Q6 | write db/migrations/20261210100000_estimator_hide_lists.sql (is_active on units, product_categories, bom_groups; rollback drop column), api/routes/masters.php, tools/mock/masters.js, js/srv-masters.js, js/masters.js, wording. Open question: brands, products, BOM templates, saved pricelists still hard-delete when unused; change to hide? |
| R3-ACT | none | none | A-C04, A-C05 viewer, A-C09, A-C10 | activity route filters in api/routes/dashboard.php + tools/mock/dashboard.js; POST client-errors; activity actor can be a uuid on live (use username) |
| R3-OPS | none (server unchanged, HSTS still max-age=300) | none | A-C01, A-C02, A-C03, A-C07, A-C08 | see docs/RUNBOOK.md section 12. Needs the owner's alert channel for A-C03 (server has no mail) |

Main (not deployed): d63d8a7 Frequent price fix (marking a product redraws only the list). Live is release 20261210-002033-234523e.
Before any deploy: node tools/check-handlers.js, node --check on all js, all tests one at a time, DB migrations run by the coordinator after a backup.
