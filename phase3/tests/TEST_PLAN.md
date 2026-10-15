# Box Estimator - Phase 3 test plan (case lists, no code)

> 2026-10-16: the SQL cases (T0-T8, T13) are now implemented as plain SQL files in `db/tests/` (see `db/tests/README.md`: run in the SQL editor, rolled back; locally `tools/db-local-test.py`, `tools/db-local-concurrency.py` for T5-03/T5-04, `tools/db-local-mutation.py` for "seen to fail with the rule removed"). T4 parity: `tests/fixtures/totals-fixtures.json` + `tests/totals-fixtures.test.js` + `db/tests/parity.sql`. The API/JS/UI cases stay with their tracks.


Method (same as MySolar 360): `uv run pytest` against a throw-away PostgreSQL (`pgserver`) with a stub of the Supabase `auth` objects; PHP routes against a fake Supabase; node for pure JS; the built-in browser for screens. Never against the real project. A permission test counts only after it has been **seen to fail with its rule removed** (360 rule 24) - mark each such test "attack" below.
Roles used: **A** admin, **M** manager, **U** user. Companies: **C1**, **C2** (U and M belong to C1 only; A opens both). **X** = a login with a valid Auth user but no Estimator profile.
Layers: `SQL` pytest; `API` PHP + fake Supabase; `JS` node; `UI` browser; `OPS` scripts/manual rehearsal.

## T0 Set-up and idempotency (SQL)
- T0-01 apply stub + files 1..7 on an empty database: no error.
- T0-02 apply files 1..7 a second time: no error, no duplicate policy/trigger, same object counts.
- T0-03 with no `storage` schema file 6 prints the notice and succeeds; with the stub `storage.objects` it creates the policies.
- T0-04 `anon` has no privilege on any `estimator` table, view or function (query `information_schema`/`has_*_privilege`).
- T0-05 every table has RLS enabled (`relrowsecurity`) - a new table without it fails this test.
- T0-06 every table that has `company_id` has the stamp trigger and a `unique (id, company_id)` or primary key that includes it (catalog query).

## T1 Roles and RLS matrix (SQL, attack)
For every table below call select/insert/update/delete as A, M, U, X, anon and compare with the expected allow/deny table kept in the test file.
- T1-01 X (no profile) reads and writes **nothing** anywhere, including `companies`, and `auth_role()` is NULL. (attack: give X a profile -> allowed)
- T1-02 deactivated profile (`is_active=false`) loses all access at once, even with a valid JWT.
- T1-03 `profiles`: U reads only own row; M reads only own; A reads all; only A inserts/updates; nobody deletes; columns outside `email, full_name, role, is_active` cannot be updated.
- T1-04 last active admin cannot be demoted/deactivated, also when two admins demote each other at once (two connections).
- T1-05 `companies`: members read theirs; A all; only A renames/archives; nobody deletes; the last active company cannot be archived (concurrent archive of the last two: second refused).
- T1-06 `user_companies`: U sees own rows; only A writes; `set_user_companies` refuses non-admin, unknown company, unknown user.
- T1-07 masters (units, categories, groups, brands, products, templates, template items, pricelists, assignments): read M/U/A; write M/A in an ACTIVE company; U denied; archived company read-only.
- T1-08 `customers`: U inserts, U updates only rows with `created_by = U`, M updates any; nobody deletes; `customer_documents`: insert members, update only M/A and only `void_at,void_reason,note,title,doc_type`.
- T1-09 `quote_notes`: insert members; void by M or the writer only; no other column updatable.
- T1-10 `quote_drafts`: each user sees and writes only their own rows; a different user in the same company gets zero rows.
- T1-11 `quotes, quote_boms, quote_items`: members select; **no** insert/update/delete for A, M, U (privilege and policy). (attack: grant update -> a direct PATCH of `payable` would succeed)
- T1-12 `invoices, invoice_payments, purchase_orders, po_items`: select M/A only (U zero rows); direct insert/update denied except `purchase_orders(status,note)` and `po_items(received_qty,vendor,note)` for M/A.
- T1-13 `audit_log`: A reads all; M reads company business events (`source <> 'auth'`); U zero rows; insert allowed for members for own companies; update/delete/truncate refused for every role including the table owner (without `estimator.audit_maintenance`).
- T1-14 `number_counters`, `login_attempts`: no role can select or write; `next_number` is not executable by `authenticated`/`anon`/`service_role`; `login_throttle_*` only by `service_role`.
- T1-15 `_std_rls`, `_stamp_and_audit`, `_compute_quote_full`, `_req_num`: not executable by API roles.

## T2 Company isolation (SQL, attack)
- T2-01 M of C1 reads zero rows of C2 in every table; A reads both.
- T2-02 M of C1 inserts a row with `company_id = C2`: refused (policy).
- T2-03 a child pointing at another company's parent is refused by the composite foreign key (price C1 -> brand C2; quote_item C1 -> product C2; invoice C1 -> quote C2; assignment C1 -> customer C2).
- T2-04 `update ... set company_id` is refused by the stamp trigger for everyone.
- T2-05 same `qno`, same invoice number, same brand name, same GSTIN allowed in C1 and C2, refused twice in one company.
- T2-06 archived C1: M can read, every write (including functions) is refused; A also.
- T2-07 numbers are per company: first quote of C2 is `Q-0001` even when C1 is at 57.
- T2-08 storage policy: a user of C1 cannot read/insert an object whose first path segment is C2; insert path regex enforced; no SVG; logo insert only by A.

## T3 Cost privacy (SQL + API, attack) - the heart of E7
- T3-01 U `select` on `prices, pricelist_prices, bom_template_item_costs, quote_costs, quote_bom_costs, quote_item_costs, company_cost_settings, purchase_orders, po_items`: zero rows (data exists; M sees it). (attack: replace policy by `is_active_user()` -> test fails)
- T3-02 U calls `get_quote` for a quote that has cost rows: JSON has no `cost` key at any level; M's has all three.
- T3-03 U calls `compute_quote`: no `cost` keys; M's has them. U calls `sell_prices`: rows have `sell_rate` only, equal to `round(cost*(1+default markup/100),2)`; with a pricelist the list price wins.
- T3-04 U sends `markup_pct`, `unit_cost_override` or `default_markup_pct` to `compute_quote`/`save_quote` at quote, BOM or line level: refused (`PT403`); sending `null` is allowed.
- T3-05 U `dashboard`: no `avg_markup_pct`, no `invoices`; M has both.
- T3-06 `audit_log` row diffs for `prices` visible to A/M, never to U.
- T3-07 API: `GET bootstrap` as U contains `sell_prices` and no `prices`, no `default_markup_pct`, no `rate_override` (string search of the whole body for the cost values); as M contains them.
- T3-08 API: every route that returns a quote/template/dashboard, called as U, contains none of the keys `cost, unit_cost, markup_pct, markup_applied, rate_override, default_markup_pct, avg_markup_pct, cost_total` (generic walk over all JSON answers).
- T3-09 UI: as U no cost/markup/margin column or field appears on Quotes, the builder, print, PDF, dashboard; as M it does; page source and network log of the U session contain no cost value.
- T3-10 a U's saved quote prints the same totals as M's view of it; editing it as M after U saved keeps U's lines' frozen cost.

## T4 Pricing engine and parity (SQL + JS, attack)
- T4-01 fixture file `totals_cases.json` (hand-checked: 1 BOM x 1 line, markup 0, 10 lines, 2 BOMs with qty 3, fractional qty 2.5 m, freight/other only, percent discount, amount discount, discount above base, gross-base discount, GST on/off, GST 0 %, round-off up/down, empty BOM) run in node against `js/totals.js` and in SQL against `compute_quote`: identical `subtotal, discount_amount, taxable, gst_amount, grand_total, round_off, payable` and per-line `unit_sell, amount`.
- T4-02 5,000 random cases generated with a seeded RNG (rates with 2 decimals, markups with 2 decimals, quantities with 3, BOM qty 1-20) compared JS vs SQL; any difference is listed and the rule "server wins, change totals.js" is applied.
- T4-03 exact half-paisa cases (0.145 x 1.20, 2.675, 1.005 x 100) in both.
- T4-04 table CHECKs: inserting (as owner) a quote whose `taxable`, `grand_total`, `payable`, `round_off`, a line `amount` or a BOM `amount` is off by 0.01 is refused.
- T4-05 negative, NaN, text, 3-decimal money, 4-decimal quantity, BOM qty 0 / 10001 / 1.5, 501 lines, 101 BOMs, percent 100.01: `PT400` with a sentence.
- T4-06 rate source order: manual override > frozen > pricelist > matrix > missing (`price_missing`, warning `no_price`, line priced 0).
- T4-07 frozen rates: save quote, change the matrix, save again unchanged lines -> same cost/sell; `reprice=true` (M) -> new cost; U cannot send `reprice`; changing the pricelist re-prices non-manual lines.
- T4-08 frozen GST rate and default markup: change the company GST/markup after the first save -> the quote keeps its own until re-priced.
- T4-09 a deactivated brand/product cannot be added to a quote but an existing line using it can stay.
- T4-10 customer snapshot: rename the customer after saving -> quote shows the old snapshot, `customer_id` still links.
- T4-11 user discount cap: U with cap 0 sending 1 % refused; cap 5 -> 5 % ok, 5.01 refused, amount-type converted to % for the check; M unlimited up to the base.

## T5 Numbering (SQL, attack)
- T5-01 first quote `Q-0001`, second `Q-0002`; prefix change gives the new prefix with the continued sequence; invoice `INV/2026-27/0001`.
- T5-02 save fails after the number was allocated (force an error in the item insert): rolled back, next success reuses that number (no gap).
- T5-03 50 concurrent `save_quote` calls (50 connections): 50 distinct consecutive numbers, none missing.
- T5-04 50 concurrent `create_invoice_from_quote` on 50 quotes: gapless 1..50; two concurrent calls for the SAME quote: exactly one succeeds.
- T5-05 voiding a quote/invoice keeps its number and row; the next document gets the next number.
- T5-06 FY rollover: invoice dated 2027-03-31 -> `2026-27`, 2027-04-01 -> `2027-28/0001` (sequence restarts); IST edge: a call at 2027-03-31 20:00 UTC (= 2027-04-01 01:30 IST) when invoice date is omitted lands in `2027-28`.
- T5-07 invoice date earlier than the previous invoice of the FY refused; in the future refused; before the quote date refused.
- T5-08 `next_number` direct call by any API role: permission denied (attack).
- T5-09 `admin_set_counter` only A; can only raise; audited.

## T6 Status machine, void and delete rules (SQL, attack)
- T6-01 every legal and illegal transition of the quote table in DESIGN section 9 (a matrix test over 6 x 5 pairs).
- T6-02 U may only draft -> sent on their own quote; M any legal; U on someone else's quote refused.
- T6-03 only draft/sent quotes can be edited; won/lost/invoiced/void refuse `save_quote` with 409.
- T6-04 void quote needs a reason; refused while a live invoice or live PO exists; allowed after they are voided.
- T6-05 void invoice refused with a live payment; after voiding payments it works, quote returns to `won`, number stays, a new invoice can be made (new number).
- T6-06 second live invoice / PO for a quote refused (partial unique index).
- T6-07 payment: more than balance refused; date before invoice date / in the future refused; void payment frees the balance; invoice status unpaid -> partial -> paid derived correctly; `is_overdue` only when balance > 0 and due date passed (IST).
- T6-08 PO void refused after any received quantity.
- T6-09 delete a brand/product used by a quote or template: `PT409` with counts; unused: deleted with only its own price rows (a product whose code is a suffix of another's deletes nothing else - AUDIT D5 regression).
- T6-10 no DELETE privilege exists on quotes, invoices, payments, customers, profiles, companies, documents (attack: grant delete -> test fails).

## T7 Optimistic locking (SQL + API)
- T7-01 two connections read a customer/brand/product/pricelist/template/settings row, both PATCH with the old `updated_at`: first wins, second gets 409 with the "someone else changed" sentence; the answer of the first carries a new `updated_at`.
- T7-02 same for `save_quote`, `set_quote_status`, `update_invoice`, `void_invoice`, `void_purchase_order`, PO line receive.
- T7-03 microsecond string round-trip: the `updated_at` as returned by PostgREST sent back unchanged matches; a re-formatted value (ms only, other offset notation `Z`) is handled by the parser or refused with 400, never accepted for the wrong row.
- T7-04 a payment bumps the invoice `updated_at` (a stale editor gets 409).
- T7-05 `Supabase::updateLocked`: 0 rows + row exists -> 409; 0 rows + row missing -> 404; RLS refusal -> 403.

## T8 Audit (SQL + API)
- T8-01 every insert/update/delete on audited tables writes one row with correct `actor, at, company_id, entity, entity_id` and a diff of only changed fields; a stamp-only update writes nothing.
- T8-02 the client cannot forge: insert into `audit_log` with another `actor`/`at` gets overwritten by the trigger.
- T8-03 update/delete/truncate on `audit_log` refused for all roles and the owner.
- T8-04 business events exist for create/save quote (payable before/after), status change (from/to/reason), invoice, payment, void, PO, counter set.
- T8-05 API: login, failed login, throttled login, logout, switch, upload/download document, export, password change/reset each write one event; failed logins use `source auth`, `company_id` null, allowed by the check constraint only for auth-type entities.
- T8-06 `audit_log` insert for a company the user does not belong to is refused.

## T9 Sign-in, session, throttle (API)
- T9-01 correct login -> 200 profile without tokens; the response has no token/key; cookie `estimator_session` is HttpOnly, Secure (on HTTPS), SameSite=Lax; session id regenerated.
- T9-02 wrong password, unknown email, X (no profile) and deactivated user all give the identical 401 text and similar timing.
- T9-03 6th failure in 15 min -> 429 with `Retry-After`; correct password during lock still 429; 21st attempt from one IP across emails -> 429.
- T9-04 token refresh under the session lock: 10 parallel requests with an expiring token cause exactly one refresh.
- T9-05 deactivation mid-session: next `auth/me`/`bootstrap` -> 401 and session destroyed.
- T9-06 stale tab: write with header of company A after the session switched to B -> 409; read likewise; `bootstrap`/`companies` without header work.
- T9-07 `requireSameOrigin` blocks a POST with another Origin.
- T9-08 changing the password re-signs-in the session and audits; the new password also works in 360 (documented behaviour; test against the fake only).
- T9-09 `POST users` with an email already in Auth -> 409 `exists_in_auth`; with `link_existing` creates only a profile; new email creates Auth user + profile + memberships; a non-admin or a session whose role was lowered is 403 before any service_role call.

## T10 Validators and route hygiene (PHP, `V_test.php` and route tests)
- T10-01 `V::int/id/money/qty/percent/date/stamp/enum/bool/name/text/only/like` each with the 360 attack strings: `"4.9"`, `"4e0"`, `" 4"`, `"4\n"`, `4.5`, `true`, `"1e3"`, `".5"`, `-0`, `00`, 19-digit ids, `2026-02-30`, `"2026-27\n"`, names with `< > "` and control characters, 300-character names.
- T10-02 `V::like` removes `, ( ) * % \ "` so a search cannot add a PostgREST filter (`q=x),status.eq.void,(a`).
- T10-03 unknown body keys are refused on every write route (generated test over the route list): e.g. `payable`, `status`, `qno`, `cost`, `created_by`, `company_id`, `updated_at`.
- T10-04 every route (generated from the router) answers 401 without a session, 403 with the wrong role per API_CONTRACT, 405 for a wrong verb, 404 unknown path.
- T10-05 PostgREST error mapping: `PT400..PT409`, 23503, 23505, 23514, 42501 -> the right class and HTTP status; the message is the function's sentence; unknown errors are generic 500 in production.
- T10-06 the Supabase client sends `Accept-Profile`/`Content-Profile: estimator` on every call (fake records headers) and never `service_role` for business data (grep + runtime check).
- T10-07 `selectPage` returns `{rows,total}` from `Content-Range`.
- T10-08 `php -l` on all route and lib files on PHP 8.2 and 8.3.

## T11 Files (API + SQL)
- T11-01 logo: PNG/JPEG/WebP accepted; SVG, GIF, PDF, HTML, a PHP file renamed `.png`, a PNG with trailing script, 0 bytes, 1 MB + 1, 4001 px all refused.
- T11-02 document: PDF/PNG/JPEG/WebP <= 5 MB accepted; Office files, ZIP, SVG, HTML, a text file named `x.pdf` refused (type decided from bytes).
- T11-03 stored name is the uuid + chosen extension, never the uploaded name; original name appears only escaped as the title.
- T11-04 download as U/M of the same company works; other company 404; voided document 404 for members; headers `nosniff`, sandbox CSP, `private`; PDFs are attachments.
- T11-05 failure after upload (row insert refused) removes the object; failure to delete an old logo does not fail the request.
- T11-06 a path with `..`, absolute path, another company's number is refused by `Files::checkPath`, the table CHECK and the storage policy (three separate tests).
- T11-07 no Supabase URL, signed link or storage path in any API answer (string search).

## T12 Front end (`Store`, node + UI)
- T12-01 `Store.save` creates (POST) vs updates (PUT/PATCH with `expected_updated_at` verbatim); two saves of the same record run in order; at most 6 in flight; button disabled while open.
- T12-02 409 raises `conflict` once and leaves the form data intact; reload replaces `DB.*` with the server record; the draft keeps the user's edit.
- T12-03 network failure: error toast, no "saved" toast, no change to `DB.*`; 401: sign-in dialog, wizard state kept; 403/400: the server's sentence is shown.
- T12-04 the answer replaces local state (number, totals, `updated_at`, re-issued line ids); a preview total different from the saved total shows "recalculated by the server".
- T12-05 localhost `local` driver and `server` driver give the same results for the entity functions; `useServer(['customers'])` flips only customers.
- T12-06 UI as A, M, U on each screen: menus/buttons by role (comfort only); every forbidden action also refused by the API; no console errors; phone width; dark mode; keyboard.
- T12-07 UI end-to-end per role: create customer -> quote (2 BOMs) -> save -> reload page (data still there) -> status won -> invoice -> payment -> PO -> void invoice -> void quote; screen total = print = invoice amount = PO basis.
- T12-08 two browsers (A and U) editing the same quote: second save shows the conflict dialog; two browsers on different companies: stale-tab 409.

## T13 Dashboard and reports (SQL)
- T13-01 `dashboard` figures equal sums computed from the list routes for a seeded set (void ignored, won = won + invoiced, pipeline = draft + sent, win rate, won-by-month by `won_at` IST, overdue amounts).
- T13-02 month boundary at IST midnight; empty company returns zeros, not errors.

## T14 Concurrency and performance (OPS)
- T14-01 5 simulated users x 200 operations (save customer, price cell, quote, payment) for 2 minutes: no deadlock, no lost update, all 409 are legitimate, counters consistent.
- T14-02 `GET bootstrap` with 600 products, 40 brands, 3,000 prices, 40 templates: < 400 ms warm on the server; payload size noted (gzip on).
- T14-03 `GET quotes` page 50 of 20,000 with search < 300 ms; `save_quote` with 8 BOMs x 12 lines < 400 ms.

## T15 Security checks (OPS)
- T15-01 `check_no_service_key.py` over `public/` (copy of 360's): no `sb_secret_...` or `service_role` JWT; no Supabase URL/key in `public/`; `estimator-config.php` outside `public/` and ignored by git.
- T15-02 stored XSS: names with `<script>`, `"onerror=`, `'` in customer/brand/product/template/company/note/title are refused or escaped everywhere (list, builder, print popups, CSV).
- T15-03 CSV/XLSX export: cells starting `= + - @` tab CR are prefixed with `'`.
- T15-04 response headers on API: `no-store`, `X-Content-Type-Options`; on HTML/JS/CSS `no-cache`; `.env`, `.git`, `.sql`, `.md`, `lib/`, `estimator-config.php` return 404 on nginx.
- T15-05 `select=*` on a table is fine for U on public columns; no table has a column U can read that would reveal cost (catalog check on `information_schema.column_privileges`).

## T16 Backup and restore (OPS)
- T16-01 nightly dump includes schema `estimator` (schema + data + grants + policies) and the Storage bucket copy; restore into a scratch project/DB; row counts and a checksum of 20 random documents match.
- T16-02 after restore the same T3 cost-privacy tests pass (privileges survived the dump/restore).
