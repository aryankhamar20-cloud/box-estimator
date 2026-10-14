# Box Estimator - Phase 3 draft migrations

**DRAFT. Not applied anywhere. Not even executed on a scratch database yet** (the work was done under the rule "no migrations run"; the files were read and reasoned through, not parsed by PostgreSQL). Section 5 lists what the first real run must check.

All objects live in schema `estimator`. Nothing touches schema `public` (MySolar 360) or `catalog` (Sales & CRM Hub). The only shared object is `auth.users`.
Design reasons and decision ids (E1-E12): `docs/phase3/DESIGN.md`. Routes that call these functions: `docs/phase3/API_CONTRACT.md`.

## 1. Files and order

Run in filename order. Each file is one transaction's worth of work, written to be **safe to run twice** (`create ... if not exists`, `create or replace`, `drop policy/trigger if exists` then create, idempotent grants).

| # | File | Contents |
|---|---|---|
| 1 | `DRAFT_20261015100000_estimator_core.sql` | schema, profiles (admin/manager/user), role helpers, companies + memberships, last-admin / last-company guards, `people()`, `set_user_companies()`, policy and stamp/audit helpers, `audit_log` (append-only), `company_settings`, `company_cost_settings`, `create_company()`, document numbers (`number_counters`, `fy_of`, `format_doc_no`, `next_number`, `admin_set_counter`), sign-in throttle |
| 2 | `DRAFT_20261015110000_estimator_masters.sql` | units, product categories, BOM groups, brands, products, `prices`, BOM templates + items + cost side, pricelists + prices + assignments, `sell_prices()`, `master_usage()`, `delete_master()`, `save_bom_template()` |
| 3 | `DRAFT_20261015120000_estimator_customers.sql` | customers, customer documents |
| 4 | `DRAFT_20261015130000_estimator_quotes.sql` | quotes, BOMs, lines, cost side, notes, drafts, the pricing engine `_compute_quote_full` / `compute_quote`, `save_quote`, `get_quote`, `set_quote_status` |
| 5 | `DRAFT_20261015140000_estimator_invoices_pos.sql` | invoices, payments, `v_invoices`, purchase orders + lines, create/void/pay functions |
| 6 | `DRAFT_20261015150000_estimator_storage.sql` | private bucket `estimator-files` + storage policies (skips itself when there is no `storage` schema) |
| 7 | `DRAFT_20261015160000_estimator_dashboard.sql` | `dashboard()` |

Dependencies you may trip over: file 4 (`set_quote_status`) looks up `invoices`/`purchase_orders` at run time, so it may be applied before file 5 but must not be *called* before it; file 3 adds the foreign key from `pricelist_assignments` to `customers`.

Tables (34): profiles, companies, user_companies, audit_log, company_settings, company_cost_settings, number_counters, login_attempts, units, product_categories, bom_groups, brands, products, prices, bom_templates, bom_template_items, bom_template_item_costs, pricelists, pricelist_prices, pricelist_assignments, customers, customer_documents, quotes, quote_boms, quote_items, quote_costs, quote_bom_costs, quote_item_costs, quote_notes, quote_drafts, invoices, invoice_payments, purchase_orders, po_items; plus the view `v_invoices` and 45 functions (counted with grep on the files).

## 2. Naming and promotion to real migrations
- Drafts are named `DRAFT_2026XXXXXXXXXX_*`. Promotion = copy to `supabase/migrations/` of the Estimator repo, drop `DRAFT_`, give each file the real timestamp of the day it is first applied. After a file has been applied to a real project it is **never edited** (house rule 16): a change is a new file.
- Do not promote until: the test suite of `phase3/tests/TEST_PLAN.md` is green against a local PostgreSQL, the file has been applied twice in a row without error, and the owner has said "go" for the dev project.

## 3. Applying (owner, when the time comes)
1. Backup first (and see DESIGN risk R1: the nightly dump must be extended to schema `estimator`).
2. Supabase SQL Editor, file 1 .. 7, in order, each pasted whole. Watch for any `ERROR`.
3. Supabase > Settings > API > **Exposed schemas**: add `estimator` (keep the existing ones). Each file ends with `notify pgrst, 'reload schema'`.
4. First admin and first company (no demo data; `create_company()` needs an admin session, so the very first one is made by hand, once):
```sql
-- replace the two <...> values; run in the SQL Editor
insert into estimator.profiles (user_id, email, full_name, role)
  select id, email, 'Owner', 'admin' from auth.users where email = '<owner email>';
with c as (insert into estimator.companies (name) values ('<company name>') returning id)
  insert into estimator.company_settings (company_id, legal_name) select id, '<company name>' from c;
insert into estimator.company_cost_settings (company_id) select id from estimator.companies where name = '<company name>';
-- an admin opens every company and needs no user_companies row
```
5. Everything else (more companies, users, brands, prices ...) is done through the app.

## 4. Testing without touching production
MySolar 360 runs `uv run pytest` against a throw-away PostgreSQL started by `pgserver`, with a stub of the Supabase parts the schema needs (`supabase/tests/00_supabase_stub.sql`: `auth.users`, `auth.uid()` reading the JWT claims setting, roles `anon / authenticated / service_role`). The Estimator suite works the same way:
- Folder `tests/` in the Estimator repo, `pyproject.toml` with `pytest`, `psycopg[binary]`, `pgserver`; `conftest.py` starts the server, applies the stub + the migrations, and offers `db` (superuser, for set-up and checks) and a `RoleConn` that does `set role authenticated` + `set request.jwt.claims` for one signed-in user (admin / manager / user, in company A or B).
- Needs **PostgreSQL 15 or later**: `on delete set null (column)` on a composite foreign key and `security_invoker` views are 15+ features. Supabase runs 15+.
- Add to the stub: a minimal `storage.buckets` / `storage.objects` (with `name`, `bucket_id`) to test file 6; without it the file prints a notice and does nothing.
- Never point the tests at the real project. Local `estimator-config.php` may name production: tests use a fake Supabase (as 360's `fake_supabase.py`) or a separate dev project.
- Test case lists: `phase3/tests/TEST_PLAN.md`. A permission test only counts once it has been seen to FAIL with its rule removed (360 rule 24).

## 5. First-run checklist (things I could not verify without a database)
- Every file parses and applies on PostgreSQL 15/16 and again a second time.
- PL/pgSQL scoping in `_compute_quote_full` (record variables set to NULL, `FOUND` after each `select into`), the `jsonb_build_object` argument counts (< 100), `with ordinality` loops.
- `get_quote` aggregates (`jsonb_agg(... order by ...)`) and the cost sub-objects appear only for admin/manager.
- `estimator.stamp_row` and `audit_row` on every table they are attached to (columns exist; no trigger error on `profiles`/`companies`/`user_companies`, which are attached with `p_stamp := false`).
- Policies: a `user` JWT reads zero rows from every cost-side table, and cannot execute `next_number`, `_compute_quote_full`, `_std_rls`.
- PostgREST accepts the custom SQLSTATEs `PT400/PT403/PT404/PT409` and returns those HTTP codes; composite foreign keys are fine for PostgREST's schema cache.
- `sell_prices` as a GET rpc through `selectMany` (STABLE function).
