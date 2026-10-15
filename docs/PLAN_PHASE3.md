# Phase 3 plan: shared data, real login, roles (CEO-approved 2026-10-16)

Goal: the Estimator works for 5-6 staff on one link: shared data in the database, real login, roles enforced by the server, cost hidden by the database. Design: `docs/phase3/DESIGN.md`, `API_CONTRACT.md`, `MIGRATION_MAP.md` (all of it applies unless this file says otherwise). Phase 3 ends with a full verification (section 5).

## 1. Owner decisions (2026-10-16)
| # | Decision | Effect |
|---|---|---|
| DB | **ONE database for everything**: the existing MySolar 360 Supabase project, schema `estimator` (design E1). | Isolated from `public`. All Estimator objects live in schema `estimator`; nothing in 360's tables is changed. |
| Q1-Q17 | The defaults of DESIGN section 10 are adopted: shared login with 360 (Q3), the admin grants each person access (Q4), `user` sees all company quotes and edits only own draft/sent (Q5), `user` sees no invoices/POs (Q6), `user` discount 0% (Q7), flat GST (Q8), invoice dates never go backwards within a FY (Q9), `revision` counter + audit only (Q10), documents PDF/PNG/JPEG/WebP only, no identity papers by default (Q11), files in Supabase Storage (Q12), quote number never resets, allocated at first save (Q13), no prototype data is migrated (Q14), PO numbers `PO/2026-27/0001` (Q15), Asia/Kolkata (Q16), ~59 h accepted (Q17). | The CEO decides further questions by the same rule: least privilege, least surprise. |

## 2. Safety rules for Phase 3 (the database is the live MySolar 360 project)
1. **Nobody but the owner runs SQL on the live project.** Agents write SQL files, review them and test them against fakes; the owner pastes and runs each file in the Supabase SQL editor (as with the other apps), in order, after the CEO has shown it.
2. **Additive only, only schema `estimator`.** No change to `public`, `auth` or storage buckets of other apps; the new Storage bucket is `estimator-files` (private). Every migration is one transaction (`begin; ... commit;`), idempotent where sensible, and has a matching rollback in `db/rollback/` (`drop schema estimator cascade` for the whole thing).
3. **No secrets in the repo or in chat.** Keys live in a gitignored `estimator-config.php` outside `public/`/the release; agents never open it, never print keys. The browser never receives a key (checker script).
4. **Tests that touch the real project** use only companies flagged `is_test = true` and a test user without access to real companies, and clean up after themselves.
5. **Nothing is deployed** to the Contabo server in Phase 3; Phase 4 does that with the owner's OK per step.
6. 360's nightly backup (`scripts/backup_dump.sh`) does not dump schema `estimator`: extending it is part of S13 and needs the owner's OK before it touches the 360 repo or server.

## 3. Tracks and order
Wave P3-A (parallel, disjoint files):
- **SQL**: finalize the 7 draft migrations into `db/migrations/` (real names), rollback, apply guide for the owner, first-admin bootstrap, static review.
- **API**: PHP libs (fork of 360's), config loader, all routes in `api/` to the contract, tested with a fake Supabase.
- **Store + login (S2)**: `js/store.js` (local driver + server driver), real login screen, session, loading/error/409 handling, a mock API (`tools/mock-api.js`) so the UI can be built and tested before the real database exists.
Wave P3-B (parallel by file, after P3-A merges): masters track (S6-S8, S5: `masters.js`, `pricelist.js`, settings), customers (S4: `customers.js`), quotes/invoices/POs/dashboard (S9-S12: `app.js`), users/companies (S3).
Wave P3-C: S13 export/backup, S14 hardening, then verification (section 5).
Owner actions are listed in `docs/PHASE3_OWNER_STEPS.md` (written by the SQL track), each with the exact click path; nothing else is needed from the owner until the first real-database test.

## 4. Quality gates (same CEO rules as Phase 2)
Every branch: own worktree, small commits, all existing suites green (15 JS suites + checker + release dry run), new suites for new code, scanner UNSAFE 0, CEO review + merge. SQL: static lint + attack-test list written (and run once the owner has applied the files). API: `php -l` clean, fake-Supabase tests incl. role/company attack tests that must be seen failing when a check is removed (360 rule 24). UI: built-in browser only, per role, with real clicks where the pane allows.

## 5. Verification at the end of Phase 3 ("verify everything")
1. Full automated run: JS suites, PHP tests, SQL attack tests against the real `estimator` schema (test company only), speed bench, release dry run, security scan, `check_no_service_key`.
2. Four QA agents re-run on the merged build with the real API+database (estimate flow and money; sales documents and roles incl. 3 roles x 2 companies; masters/customers/import/backup; UI/UX at 4 widths, light/dark, keyboard).
3. 5-user concurrency run (locks, numbers, two tabs) and a restore rehearsal.
4. Findings are fixed and re-tested until the QA lists are empty or explicitly accepted by the owner; `TRACKER.md`, `AUDIT.md` and `docs/QA_FINDINGS.md` updated.
