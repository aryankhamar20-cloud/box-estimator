# QA-1: multi-company proof, 2026-10-16

Branch `qa-1` (from main 78a8688). Worktree `C:\My solar\Box Estimator-wt\qa-1`. Nothing pushed, deployed or run against Supabase or a real database. Every database run used a throw-away local PostgreSQL started by `pgserver` in a temp folder; every browser run used the mock API (`tools/mock-api.js`, fictional data) and its own headless Chrome.

## VERDICT: multi-company is **complete after the fixes below**, and was **not complete before them**

The database and the API were already tight: no function trusts a client id, every business table is fenced by company membership, an archived company is read-only. The leaks were all in the **browser**: the half-done estimate followed the person into the other company, the activity log was copied into localStorage, a slow answer of the old company could overwrite the new company's screens, and nothing was wiped at sign-out. Those are fixed (tests first), the proofs are in the repo and rerunnable.

| # | Aspect | Result | Evidence |
|---|---|---|---|
| 1 | Data isolation, database | PASS | `tools/audit-company-scope.js`: 34 tables, 0 problems; `db/tests/05_company_isolation.sql` PASS plus the 4 older RLS/quote/invoice/audit suites; 14 mutations of the new test all caught |
| 2 | API (PHP) | PASS | `tests/php/cases/company_attack_test.php` (14 tests, ~800 assertions), 11 mutations all caught; full `php tests/php/run.php` see "Run log" |
| 3 | UI switch | PASS after fixes (3 bugs fixed) | `tools/qa-multicompany.js`: 14 switches with 12 pages, 6 Masters tabs and the activity dialog scanned each time; 30 quick switches; slow answers; two tabs |
| 4 | Numbering | PASS | per company and per prefix in SQL (05 section 5.9, 02, 03) and in the browser (AAA-0001/0002 in company 1, BBB-0001 in company 2, Q-0001 first quote of a new company) |
| 5 | Settings / profile | PASS | profile page, print letterhead, share text, logo present only in company 1, after every switch, 2 rounds |
| 6 | Files | PASS | PHP: document and logo of company 2 not downloadable from company 1, storage not even asked; SQL: storage policies (01), customers of the other company refused |
| 7 | Export / backup | PASS | PHP: backup/export of company N holds only company N (also after many switches), a stale tab cannot export; browser: 5 CSV files per company hold only own rows |
| 8 | Users and roles | PASS | admin opens all, manager/user only the given companies; a manager without company 2 cannot see, switch (403), name it (409), export or list users; membership added and removed while the tab is open |
| 9 | Archived companies | PASS | SQL 5.8 (every function and table), PHP, browser (leaves the switcher, admin inside it is moved out, read-only when opened directly, restore brings data back) |
| 10 | New company starts empty | PASS | SQL: every business table has 0 rows for it, own counters; browser: all lists and the dashboard empty, no foreign profile text, first quote Q-0001, the manager of companies 1+2 does not see it |

## Bugs found

| # | Sev | What and how to see it | Fixed? Commit |
|---|---|---|---|
| B1 | HIGH | **An unsaved estimate typed in company 1 was written into company 2's server draft slot at the moment of the switch** and then offered ("Unsaved draft found") and restorable in company 2: customer, project, items, margin of company 1 shown under company 2. Cause: the stash ran after the store already showed the new company. Steps: build an estimate in company 1, switch to 2, wait 1 s. | yes, test first (`tests/srv-sales.test.js`, 2 tests). 2d2a00e, memo 592b94c |
| B2 | MED | **The activity log (customer names, amounts) was copied into localStorage** (`ms_c<id>_db`) in server mode and read back at the next sign-in, so a plain `user` could see a manager's activity for a moment and every sign-out left it on the PC. | yes, test first (`tests/masters-security.test.js`), old blobs are scrubbed on load. 2d2a00e |
| B3 | MED | **A slow answer of the old company overwrote the screens of the new one** (activity, lists) after two quick switches; and the same race raised a false "Company changed in another tab" question from our own switch. | yes, test first (`tests/store.test.js`): reads started before a switch are dropped (kind `superseded`). 592b94c |
| B4 | LOW-MED | `Store.boot` (settings, brands, prices, templates of the first company) stayed in memory after a switch and a later settings save was filed under the old company id; switching back could reuse company 2's settings as company 1's profile. | yes, test first (`tests/store.test.js`). 2d2a00e |
| B5 | MED | **Sign-out left the whole company in the page** (DB, profile, dashboard figures, the page behind the login) and the next person saw it during the first paint; the half-done estimate stayed as a local draft because the sign-out raced its own server save. | yes, tests first (`tests/srv-sales.test.js`). 03d21f9 |
| B6 | LOW | "Last company used" was one value per browser: the next person (manager of 1+2) started in the admin's company. Now per person. | yes, tests first (`tests/srv-sales.test.js`, `tests/login-ui.test.js` adjusted). 03d21f9 |
| B7 | tool | The fake Supabase and the mock did not mimic the SQL: no archived-company write refusal, `void_payment` and `dashboard` ignored the company, `quote_notes` had no composite foreign key, mock bootstrap did not re-pick a company after a membership was removed. Fixed so the attack tests are meaningful. | yes. 2d2a00e, 592b94c |

### Observations, not changed (no exploit found)
* **O1** In every definer function the gate is `if not X or not (p_company = any (...))`. With `p_company = NULL` the second part is NULL, so the gate does not fire; the call is then stopped only by later lookups (`company_id = NULL` finds nothing) or NOT NULL columns. Nothing is read or written (test 5.6 proves it for 14 functions) but a gate of the form `p_company is null or not (...)` would not depend on that luck. Recommend as hardening in a new migration.
* **O2** The mock accepts a request with no `X-Estimator-Company` header; the real API answers 400 (proved in `routes_config_test.php`).
* **O3** A tab that is still showing company 1 after another tab switched keeps showing its cached company 1 pages until it makes a request; the first request or any write raises the "Company changed, Reload" question and a write is refused with 409. By design.
* **O4** `user_companies` rows inside the `users` export list the company ids of each member (admin only, ids only).

## What was done, with evidence

### 1. Static DB audit
`node tools/audit-company-scope.js` (`--md`, `--json`, `AUDIT_DIR=` for a mutated copy). Reads `db/migrations/*.sql`, no database.
* T1 34 tables: 28 business tables all have `company_id`, RLS, a SELECT policy naming `my_company_ids()`, every write policy naming `my_writable_company_ids()` (archived = read-only), and no write grant without a write policy. Quotes, invoices, payments, quote lines and cost rows have no API write grant at all (functions only).
* Exceptions, each justified in the tool: `profiles` (the login; one role across companies; own row or admin), `companies` (the tenant list; select = my companies, update = admin, no insert/delete policy), `user_companies` (the access grant; admin writes), `audit_log` (company_id NULL for sign-in events; admin all / manager own companies / user none; append-only), `login_attempts` (no policy, no grant, service role only), `number_counters` (no policy, no grant; only `next_number()` / `admin_set_counter()`).
* T2 the 3 views are `security_invoker`. T3 37 of 39 parent references are composite `(x_id, company_id)` foreign keys; the two without are `voided_with_quote`, written only by `set_quote_status()`. T4 all 74 unique keys start with `company_id` or a company-scoped parent. T5 all 42 functions callable by the API role: 31 take `p_company` and gate on `my_company_ids()` / `my_writable_company_ids()`, every statement on a business table carries `company_id = p_company` (or hangs on a parent row read that way; 12 such child statements are listed with the reason). T5b all 11 joins on business tables join on `company_id` too. T6 internal definer functions: `next_number`, `login_throttle_*`, `_quote_sig`, `_compute_quote_full`, `_flag_po_quote_changed`.
* **Functions that trust a client id without checking company: none.** `save_quote`, `compute_quote`, `set_quote_status`, `restore_quote`, `create_invoice_from_quote`, `update_invoice`, `record_payment`, `void_payment`, `void_invoice`, `restore_invoice`, `create_po_from_quote`, `void_purchase_order`, `po_mark_reviewed`, `save_price_cells`, `set_pricelist_customers`, `delete_master`, `save_bom_template`, `sell_prices`, `dashboard`, `get_*` re-check customer, product, brand, pricelist, quote, template, invoice, payment, PO against the company in the call (and the composite foreign keys refuse a cross-company link even if a check were removed: with the check removed the error code changes from PT40x to 23503, the data still does not move).
* The tool is itself mutation-tested: six hand-made breaks (a function without its company filter, a write policy without `my_writable_company_ids`, a join by id only, a customer lookup, a dashboard count) are all reported (31 problems on the mutated copy, 0 on the real files).

### 1b. SQL attack test `db/tests/05_company_isolation.sql` (new)
Run on a local throw-away PostgreSQL 16: `UV_SYSTEM_CERTS=1 uv run --with pgserver --with tzdata --with "psycopg[binary]" python tools/db-local-test.py --only tests` -> 01 .. 05 and parity PASS, nothing left behind. Idea: a manager MM who opens C1 and C2 (so RLS lets him read both) passes `p_company = C1` with ids of C2. Sections: 5.2 sixteen id-taking functions (quote, pricelist, template, product, brand, customer, invoice, payment, PO); 5.3 masters, prices, pricelists, templates (the two SECURITY INVOKER functions `set_pricelist_customers` and `delete_master` have only the company filter to rely on); 5.4 direct table writes (composite foreign keys, moving a row, drafts private per company); 5.5 views and activity per company, dashboard counts; 5.6 `p_company = NULL`; 5.7 a membership removed in the middle; 5.8 archived company, every function and table, restore; 5.9 new company (empty, own prefix `ZED-0001`, first invoice `INV/<FY>/0001` in each of three companies). `tools/db-local-mutation.py` has 14 new mutations (a removed company check or policy each): all caught.

### 2. API / PHP
`tests/php/cases/company_attack_test.php` + `tests/php/mutations/company.php` (11 mutations, all caught by `php tests/php/mutation_check.php --only=company-attack`). Covers: 22 odd spellings of the company header (01, +1, 1.0, 0x1, 1e0, 1,1, SQL text ...) on 5 reads and 2 writes, none reaches the database; a header cannot be chosen by the URL; a switch in tab A makes tab B 409 on every read and write (and the new header works at once); 16 quick switches with the right and the stale header; two logins of one person are two sessions; a new sign-in over an old cookie starts clean; **every route that takes an id, probed with ids of company 2 while in company 1** (41 probes: URL ids and bodies, expected stamps real) -> 4xx or empty, never Beta's data, tables byte-identical afterwards, every query filtered by the session company; ids and `company_id` in bodies (quote, template, price cell, assignment, settings); document and logo download across companies; backup / export / files manifest per company and a stale tab refused; activity per company; company archived while a session works in it (write refused with a sentence, reads fine, permissions drop); membership removed while working; new company empty for the admin, invisible to a manager, ticked, first quote scoped. The fake Supabase now mirrors the SQL for archived writes, `void_payment`, `dashboard`, `quote_notes` (B7).

### 3. UI through the mock (two companies, three roles)
`node tools/qa-multicompany.js [--port 8871] [--only test,test] [--json out.json]` starts (and stops) the mock, seeds company 1 (customer, brand, product, price, pricelist, template, 2 quotes, tagline, address, phone, prefix AAA, logo) and company 2 (same with ZZC2, 1 quote, prefix BBB, no logo), then looks for the other company's tag on **every page, Masters tab, dialog, in memory (DB, CO, builder, bootstrap, dashboard) and in localStorage/sessionStorage**. Tests: `roles-and-switcher`, `admin-bounce`, `manager-bounce`, `rapid-switching` (30 switches without waiting; answers delayed by an interception proxy), `dialogs-and-drafts`, `two-tabs`, `manager-without-company-2`, `profile-logo-numbering`, `new-company-and-archive`, `signout-signin`, `forgotten-places`.

### 4. Places people forget (all in `forgotten-places` and `signout-signin`)
Print letterhead (tagline, address, logo of the active company only), share/WhatsApp text, 5 CSV exports, global search and command palette (search "ZZC" finds own company only), Recently viewed (page names only), toasts, (i) icons (same count after every switch, the tip opens, header name follows), sign-out then sign-in as another person, the public Demo page `manual.html` (no company text, 0 API calls). Two findings there became B5/B6.

### 5. Fixes and re-runs
Fixes B1..B7 each with a failing test first (the failing output was seen before the change). Re-run: `node tests/*.test.js` (all), `node tools/check-handlers.js` OK, `node tools/stamp-assets.js` then `--check` current, `node tools/scan-unsafe.js` UNSAFE 0 (SECURITY_WORKLIST.md restored with `git checkout`).

## Run log
All on the final state of branch `qa-1`:

| Command | Result |
|---|---|
| `node tools/audit-company-scope.js` | 34 tables, 42 functions, 0 problems (mutated copy: 31) |
| `uv run ... python tools/db-local-test.py --only tests` | 01, 02, 03, 04, **05**, parity: all PASS, nothing left behind |
| `uv run ... python tools/db-local-mutation.py company-isolation` | 14 of 14 mutations caught |
| `php tests/php/run.php` | 237 tests, 10,594 assertions, 0 failed |
| `php tests/php/mutation_check.php --only=company-attack` | 11 of 11 mutations caught |
| `node tools/qa-multicompany.js` | 154 checks, 0 failed (about 5 minutes, own headless Chrome, mock on 8871) |
| `node tests/*.test.js` (all, bench excluded) | every file 0 failed (store / srv-sales / customers-server pass when run alone; `store` and `srv-sales` have their own watchdog and can time out when the machine is loaded by other jobs) |
| `node tools/check-handlers.js` | OK |
| `node tools/stamp-assets.js` then `--check` | current |
| `node tools/scan-unsafe.js` | UNSAFE 0 (worklist file restored with `git checkout`) |


## Could not verify
* Real Supabase / PostgREST: the SQL runs on a local PostgreSQL with a stub of Supabase auth, the PHP runs on a fake Supabase that emulates RLS. The PHP-to-PostgREST error mapping for `23503` / `42501` is read, not run.
* Real browsers other than headless Chrome, phones, dark mode; the real PHP API behind the browser tests (they use the mock, whose rules were aligned with the PHP in B7).
* The live server and any real data (Phase 3 is not deployed); the nightly backup of schema `estimator` and the storage bucket.
