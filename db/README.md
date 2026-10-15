# db/ - the database of Box Estimator (schema `estimator`)

| Folder | What |
|---|---|
| `migrations/` | the 7 final migration files, in file-name order. One transaction each, safe to run twice, only schema `estimator` (+ the private bucket `estimator-files`). Applied **only by the owner** in the Supabase SQL editor, see `docs/PHASE3_OWNER_STEPS.md`. Never edit a file after it was applied to a real project: a change is a new file. |
| `rollback/` | one rollback per migration (run newest first) and `drop_estimator_all.sql`. Big warnings in each. |
| `bootstrap/first_admin.sql` | template: links the owner's existing Supabase login as admin of the first company. |
| `tests/` | the attack / behaviour tests (plain SQL, rolled back) and `cleanup.sql`; `README.md` says how to run them. |
| `local/00_supabase_stub.sql` | stand-in for Supabase on a throw-away local PostgreSQL. **Never** applied to the project. |

Tools (repo root `tools/`): `db-local-test.py` (everything on a local PostgreSQL 16), `db-local-concurrency.py`, `db-local-mutation.py`, `sql-lint.js`, `sql-parse.py`, `gen-db-tests.js`, `gen-totals-fixtures.js`.

## The SQL interface the API calls (PostgREST `POST /rpc/<name>` with the user's JWT, `Content-Profile: estimator`)

Errors: `PT400` bad input, `PT403` not allowed, `PT404` not found, `PT409` conflict / lock / rule (PostgREST answers with that HTTP status; the message is a plain sentence to show). Other: `23503` still used, `23505` already exists, `23514` out of range, `42501` refused by RLS / privilege.
`Prefer: return=minimal` on every insert into `audit_log` (a request may not read the log back).

| Function | Who | Notes |
|---|---|---|
| `compute_quote(p_company, p_quote_id, p_input jsonb, p_reprice bool)` | any member | preview, no write; cost keys only for admin/manager |
| `save_quote(p_company, p_quote_id, p_expected timestamptz, p_input jsonb, p_reprice bool)` | any member; user: only an own DRAFT (a sent quote is the manager's: PT403); manager: draft/sent/won/lost without invoice | create when `p_quote_id` is null (`p_expected` null); returns `{quote, warnings}`; key `qno` in the input = hand-typed number (manager/admin, create only) |
| `get_quote(p_company, p_id)` | any member | `null` when not found / other company |
| `set_quote_status(p_company, p_quote_id, p_expected, p_status, p_reason)` | manager/admin; user: only an own DRAFT, and only draft -> sent or void (reason needed; refused when a purchase order exists); never a sent/won/lost quote | status draft/sent/won/lost/void; void needs a reason and takes the unpaid invoice and POs with it |
| `restore_quote(p_company, p_quote_id, p_expected)` | admin | back to `prev_status` |
| `create_invoice_from_quote(p_company, p_quote_id, p_expected_quote, p_invoice_date, p_due_date, p_note)` | manager/admin | quote must be won; number `INV/<FY>/0001` |
| `update_invoice(p_company, p_id, p_expected, p_due_date, p_note)` / `void_invoice(p_company, p_id, p_expected, p_reason)` / `restore_invoice(p_company, p_id, p_expected)` | manager/admin (restore: admin) | `get_invoice(p_company, p_id)` reads one with `payments[]` |
| `record_payment(p_company, p_invoice_id, p_paid_on, p_amount, p_mode, p_reference, p_note)` / `void_payment(p_company, p_payment_id, p_reason)` | manager/admin | `void_payment` adds a reversal line |
| `create_po_from_quote(p_company, p_quote_id)` / `void_purchase_order(p_company, p_id, p_expected, p_reason)` / `po_mark_reviewed(p_company, p_id, p_expected)` / `get_purchase_order(p_company, p_id)` | manager/admin | received quantities: `PATCH po_items` (`received_qty, vendor, po_note, note`) |
| `sell_prices(p_company, p_pricelist)` | any member | no cost |
| `save_price_cells(p_company, p_pricelist or null, p_cells jsonb)` | manager/admin | `[{brand_id, product_id, unit_cost or null}]`, <= 1000 |
| `set_pricelist_customers(p_company, p_pricelist, p_customer_ids bigint[])` | manager/admin | |
| `save_bom_template(p_company, p_id, p_expected, p_header jsonb, p_items jsonb)` | manager/admin | items: `product_id, brand_id, qty, note, rate_override, fixed_rate, markup_pct` |
| `delete_master(p_company, p_kind, p_id)` / `master_usage(p_kind, p_id)` | manager/admin | kinds brand, product, unit, category, bom_group |
| `dashboard(p_company)` | any member | cost / invoice parts only for the roles that may |
| `create_company(p_name)`, `set_user_companies(p_user, p_ids)`, `admin_set_counter(p_company, p_series, p_period, p_value)`, `people()` | admin (people: any) | counter period: the prefix for quotes, `2026-27` for invoices / po |
| `login_throttle_begin(p_email, p_ip)` / `login_throttle_clear(p_email)` | **service_role only** | |

**Customers: read from the view `v_customers`, write to the table `customers`.** `v_customers` (SELECT only, `security_invoker`, so the same RLS as the tables) = every column of `customers` plus `quote_count` (non-void quotes of that customer in the same company) and `doc_count` (non-void documents). List order: `name.asc,id.asc`. `customer_documents` is readable with `id, doc_type, title, mime_type, size_bytes, sha256, note, void_at, void_reason, created_at, created_by` (void rows are returned too; filter `void_at=is.null` for live ones). There is no way to delete a customer or a document (no DELETE privilege): archive with `is_active=false` (manager/admin, or the user who created it) and void a document (manager/admin). The view is created by the quotes migration (it needs the quotes table); its rollback is in the quotes and customers rollbacks.

Internal, not callable by any API role: `next_number`, `_compute_quote_full`, `_req_num`, `_req_text`, `_req_date`, `_std_rls`, `_stamp_and_audit`, `_quote_sig`, `_flag_po_quote_changed`, the trigger functions. Tables other than `quote_drafts`, `quote_notes`, `customers`, `customer_documents` (insert / limited update), masters (manager write), `profiles`, `user_companies`, `company_settings`, `company_cost_settings`, `audit_log` (insert) and `po_items` / `purchase_orders` (limited update) are read-only for every API role: `quotes`, `quote_*`, `invoices`, `invoice_payments` are written only by the functions above.

Optimistic lock on a plain table PATCH: send `?id=eq.N&updated_at=eq.<value read, verbatim>`; zero rows back = someone else changed it (409). Text round trip of `updated_at` is exact (microseconds); the tests prove it.
Two behaviours the API must know: (1) `INSERT ... RETURNING` on `audit_log` fails for role `user` (cannot read the log): use `return=minimal`; (2) reading quotes for a manager/admin returns the cost parts only through `get_quote` / the `quote_*_costs` tables; the user gets zero rows from those tables.

**Audit detail (activity feed).** Every business event of the quote, invoice, payment, purchase order and restore functions carries the human number and the customer name snapshot in `detail`: `qno` (always), `invoice_no` / `po_no` (invoice and PO events), `customer`. The row-diff events (`action` insert/update/delete on `quotes`, `invoices`, `purchase_orders`) carry the same under `detail._ref` for updates (inserts and deletes hold the whole row). So the feed can print `Q-0012 - Customer name - voided` instead of `#id`.

**Forced password change (profiles).** `profiles.must_change_password boolean not null default false`. It is read through the normal profiles policy (the owner of the row and admins) and cannot be written through the table (no column grant). `set_must_change_password(p_user_id uuid, p_value boolean)` (admin only; the target must be an admin or belong to a company the admin opens; audited as `set_must_change_password`) is called by the API after an admin creates a user with a temporary password or resets a password. `clear_must_change_password()` (no argument: it clears the flag of `auth.uid()` only; audited) is called after the person changed their own password. Create the memberships (`set_user_companies`) BEFORE setting the flag for a new user.

**`v_pricelists` (added; the API may read the pricelist list from it behind its config switch).** `pricelists.*` (which already contains `created_at`) plus `price_count` = number of prices in that pricelist, **NULL for role `user`** (cost rule). `security_invoker`, SELECT only, same RLS as the table. Writes go to the table `pricelists` and to `save_price_cells` / `set_pricelist_customers`.

**Purchase orders have no restore function, on purpose.** A PO that was voided on its own stays void; one voided together with its quote comes back only with `restore_quote`.

**User rights on quotes (rule change).** `save_quote`: role `user` edits only their own quote while it is a DRAFT (a sent quote is the manager's; error 403 "A sent quote can only be changed by a manager."). `set_quote_status`: role `user` may only send (draft -> sent) or VOID (with a reason) their OWN draft, and not a draft that already has a purchase order; never a sent / won / lost quote; the number stays used and numbers stay gapless. Manager / admin unchanged.
