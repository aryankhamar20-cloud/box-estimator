# Box Estimator - SQL tests (db/tests)

Plain SQL files for the Supabase **SQL editor**. They PROVE the rules of the database: who may see and change what, the numbers, the money,
the audit trail. They run in **one transaction that ends with ROLLBACK**, so they leave nothing behind, also on the live project.

| File | What it proves |
|---|---|
| `01_rls_roles.sql` | `anon` has no right on anything; every table has row level security; the exact list of functions an API user may call (all others closed, `next_number` included); no delete/truncate where history lives, no direct write on quotes and invoices; a login without profile (X) and a deactivated profile see nothing; company isolation in both directions (read, insert, update, delete, moving a row, foreign keys across companies); the role matrix admin / manager / user on companies, profiles, memberships, masters, customers, notes, drafts, documents; archived company is read-only; **cost tables return zero rows to role `user`** while admin/manager see them; `get_quote` / `compute_quote` / `sell_prices` / `dashboard` carry no cost for a user; files (storage policies): own company only, no SVG, logo by admin only, nothing for X; `v_customers` (customers list + `quote_count` / `doc_count`): same RLS as the tables, counts ignore void quotes and documents, nothing of another company, read-only, no DELETE on customers; a user reads `void_at`, `void_reason`, `sha256` of documents |
| `02_quotes_numbering.sql` | quote numbers: first `Q-0001`, per company, per prefix, typed-by-hand numbers (manager only, counter unmoved), 40 more without a gap, rollback gives the number back, nobody but the SQL functions can take a number, `admin_set_counter` only upwards; `save_quote`: a user edits only its own quote while draft/sent, company checks, lock on stale `updated_at` (409), cost/markup/reprice refused for a user, user discount cap, bad input refused with a sentence; frozen rates, rate order (manual, frozen, template fixed, pricelist, matrix), reprice, GST rate frozen (and 0 valid), deactivated brand, customer snapshot; template fixed rate/markup/note reach a user's quote; every status pair; void keeps the number, restore (admin); the arithmetic pinned by CHECK constraints; delete rules and the prefix-delete regression; audit events |
| `03_invoices_payments_po.sql` | invoices: number `INV/<FY>/0001`, one live invoice per quote (also at table level), quote locked while invoiced; payments: partial/paid, overpay refused, date rules, reversal lines instead of deletes, void invoice only at net 0, number never reused, restore invoice (admin, quote unchanged); **financial year rollover 31 Mar -> 1 Apr (IST)**, date order inside a FY; overdue; purchase orders: consolidation, received goods move the status, void refused after receipt, "quote changed" flag and reviewed; voiding a quote takes its unpaid invoice and PO with it, refused with money/goods, restore brings them back; dashboard figures equal the lists and carry no cost/invoice part for a user |
| `04_audit_settings_misc.sql` | audit rows written by the database (actor, time, diff of changed fields only, price changes old/new), who may read them, cannot be forged/edited/deleted/truncated (not even by the owner), stamps cannot be forged, optimistic-lock semantics incl. microseconds, settings constraints (GST 0 allowed, prefixes, logo folder), memberships, `people()`, `create_company`, last admin / last company, sign-in throttle (service role only), deleting a login in Supabase Auth stays possible |
| `parity.sql` | `estimator.compute_quote` and `save_quote` give **exactly** the numbers of `js/totals.js` for the 97 fixtures of `tests/fixtures/totals-fixtures.json` (rounding edges, GST 0 %, discounts, round off ...), refuse the 12 inputs the browser merely clamps, and the saved quotes pass the table CHECKs |
| `cleanup.sql` | only if a test was ever run without its final rollback: removes everything the tests create |

`db/tests/src/*.sql` are the sources; `node tools/gen-db-tests.js` assembles the files above (prelude + part + epilog, and `parity.sql` from the fixture file). Do not edit the assembled files by hand.

## How to run one (SQL editor)

1. Supabase Dashboard > **SQL Editor** > **New query**.
2. Open the file, copy ALL of it, paste, **Run**. (Order does not matter; each file is independent. `parity.sql` is large - about 180 KB - wait a few seconds.)
3. Read the result:
   * **PASS:** a single result row `result = PASS` and a `detail` text. Nothing was kept: the two companies `ZZ TEST C1/C2`, the five `est-test-*@example.test` logins and everything else existed only inside the transaction.
   * **FAIL:** a red `ERROR: FAIL: <what failed> ...` line. The editor may keep the aborted transaction open: run `rollback;` once. Send the message to the developer. Nothing was kept in this case either.
   * Any other error (syntax, "relation does not exist"): the migrations are not all applied, or a file was cut when pasted.

## What a test inserts (all rolled back)
* 2 companies with `is_test = true`, named `ZZ TEST C1 <time>` / `ZZ TEST C2 <time>`.
* 5 rows in `auth.users` with the fake addresses `est-test-admin@example.test`, `-m1`, `-u1`, `-m2`, `-x` (admin, manager of C1, user of C1, manager of C2, and X = a login WITHOUT access to Box Estimator), 4 profiles for them. No password, they cannot sign in.
* Masters, customers, quotes, invoices, payments, purchase orders, audit rows - only in those two companies.
* A helper schema `estimator_test` (functions `ok`, `eq`, `fails`, `as_user` ...). The tests switch to the PostgREST role `authenticated` with `set local role` and set `request.jwt.claims`, exactly what the API does for a signed-in user.
It never reads or changes a real company. A test admin technically opens all companies, so every check that reads as the admin filters on the test companies. Two checks (last administrator, last company) are only exercised on an empty database and print a NOTICE on the live one.

## On the developer machine (no Supabase involved)
`UV_SYSTEM_CERTS=1 uv run --with pgserver --with tzdata --with "psycopg[binary]" python tools/db-local-test.py` starts a throw-away PostgreSQL 16 on 127.0.0.1, applies a small stand-in for Supabase (`db/local/00_supabase_stub.sql`), the 7 migrations twice (idempotency), runs all tests, the rollbacks, `bootstrap/first_admin.sql` and real parallel connections (`tools/db-local-concurrency.py`), then deletes everything.
`tools/db-local-mutation.py` removes one rule at a time from the migrations and checks that the matching test FAILS ("a permission test only counts once it has been seen to fail with its rule removed").
`node tools/sql-lint.js` and `uv run --with pglast python tools/sql-parse.py` are the static checks.
