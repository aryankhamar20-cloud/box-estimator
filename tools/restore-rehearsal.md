# Restore rehearsal: checklist with commands (NOT executed; for the developer, with the owner's OK)

Goal: prove that last night's dump and file copy bring the data back exactly, **without touching the live project**. Everything below runs against a **scratch** PostgreSQL (a throw-away local database or a scratch schema on a separate, empty Supabase project). **Never** run any of it against the live MySolar 360 project. Read `docs/PHASE3_BACKUP_RESTORE.md` first (sections 4 and 6).

Variables used below (fill in; none of them is a secret printed into notes):

```
SRC_URL   = connection string of the SOURCE (read only, used only for the "before" numbers; the dump already holds them if you prefer: use the log of the nightly run)
SCRATCH   = connection string of the empty scratch database (e.g. postgresql://postgres:***@127.0.0.1:5432/est_rehearsal)
DUMP      = the nightly SQL file, e.g. backup_2026-10-15.sql
FILES     = the nightly file copy folder with SHA256SUMS (from scripts/backup_storage.sh)
```

## A. Monthly quick check (15 minutes, database only)

1. Make the scratch database (local PostgreSQL 16 is enough; the Supabase `auth`, `storage` roles are stubbed by `db/local/00_supabase_stub.sql`, which is only ever applied to a scratch database):
   ```
   createdb est_rehearsal
   psql "$SCRATCH" -v ON_ERROR_STOP=1 -f db/local/00_supabase_stub.sql
   ```
   If the scratch is a real, empty Supabase project instead, skip the stub.
2. Restore in one transaction (stops at the first error):
   ```
   psql "$SCRATCH" -v ON_ERROR_STOP=1 --single-transaction -f "$DUMP"
   ```
   Expect no error. A `CREATE SCHEMA` notice for `estimator` is normal. Warnings that the roles `anon` / `authenticated` / `service_role` do not exist mean the stub (step 1) was skipped.
3. Storage part (plain PostgreSQL has no `storage` schema; the file prints a notice and skips the bucket):
   ```
   psql "$SCRATCH" -v ON_ERROR_STOP=1 -f db/migrations/20261016150000_estimator_storage.sql
   ```
4. Row counts of every table of the schema, in one list. Save the output as `counts_scratch.txt`:
   ```
   psql "$SCRATCH" -At -F ' ' -c "
   select table_name, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from estimator.%I', table_name), false, true, '')))[1]::text::bigint as rows
     from information_schema.tables
    where table_schema = 'estimator' and table_type = 'BASE TABLE'
    order by table_name" > counts_scratch.txt
   ```
   Run the same statement against the source (`SRC_URL`, read only) **at the time of the dump** (or take the numbers from the nightly job's log) as `counts_source.txt`. Compare:
   ```
   diff counts_source.txt counts_scratch.txt && echo "ROW COUNTS EQUAL"
   ```
   Small differences in `audit_log` are expected when the source kept running after the dump; every other table must be equal for a dump taken at night. Anything else: stop, do not delete the dump, tell the developer.
5. Sums of the money columns (a count can be right while a value is wrong). Save as `sums_scratch.txt`, run the same on the source, `diff`:
   ```
   psql "$SCRATCH" -At -F ' ' -c "
   select 'quotes.subtotal',        coalesce(sum(subtotal),0)        from estimator.quotes
   union all select 'quotes.grand_total',      coalesce(sum(grand_total),0)     from estimator.quotes
   union all select 'quotes.payable',          coalesce(sum(payable),0)         from estimator.quotes
   union all select 'quote_costs.cost_total',  coalesce(sum(cost_total),0)      from estimator.quote_costs
   union all select 'quote_items.amount',      coalesce(sum(amount),0)          from estimator.quote_items
   union all select 'quote_item_costs.cost',   coalesce(sum(cost),0)            from estimator.quote_item_costs
   union all select 'invoices.amount',         coalesce(sum(amount),0)          from estimator.invoices
   union all select 'invoice_payments.amount', coalesce(sum(amount),0)          from estimator.invoice_payments
   union all select 'po_items.qty*unit_cost',  coalesce(sum(qty*unit_cost),0)   from estimator.po_items
   union all select 'po_items.received_qty',   coalesce(sum(received_qty),0)    from estimator.po_items
   union all select 'prices.unit_cost',        coalesce(sum(unit_cost),0)       from estimator.prices
   union all select 'pricelist_prices.unit_cost', coalesce(sum(unit_cost),0)    from estimator.pricelist_prices
   union all select 'customers.credit_limit',  coalesce(sum(credit_limit),0)    from estimator.customers
   order by 1" > sums_scratch.txt
   diff sums_source.txt sums_scratch.txt && echo "SUMS EQUAL"
   ```
   Also per company (a restore that mixes companies would keep the totals): `select company_id, count(*), sum(payable) from estimator.quotes group by 1 order by 1`.
6. Number counters came back (document numbers must never be reused):
   ```
   psql "$SCRATCH" -At -c "select company_id, series, period, last_value from estimator.number_counters order by 1,2,3" > counters_scratch.txt
   ```
   Compare with the source; and each `last_value` must be at least the highest number in use: `select max(seq) from estimator.invoices where company_id = N and fy = '2026-27'` (same for `purchase_orders`), and for quotes the highest `qno` suffix per prefix.
7. The permissions came back (the check that catches Supabase's default grants returning): run the grant matrix part of the RLS test on the scratch database:
   ```
   psql "$SCRATCH" -v ON_ERROR_STOP=1 -f db/tests/01_rls_roles.sql
   ```
   Every line PASS. Anything FAIL = the restore opened something: stop and report. (These tests are rolled back; see `db/tests/README.md` for the test setup it expects. On a scratch database never run `db/tests/cleanup.sql` against real data.)
8. Record the result: date, dump file name, `ROW COUNTS EQUAL`, `SUMS EQUAL`, RLS PASS, in `docs/QA_FINDINGS.md` (one line).

## B. Quarterly full rehearsal (about 2 hours, adds the files and the app)

9. Files: check the copy is complete and unchanged, then compare it with what the database says should exist.
   ```
   ( cd "$FILES/files" && sha256sum -c ../SHA256SUMS | grep -v ': OK$' ) ; echo "bad files above (none expected)"
   psql "$SCRATCH" -At -c "select storage_path from estimator.customer_documents union all select logo_path from estimator.company_settings where logo_path is not null order by 1" > should_exist.txt
   ( cd "$FILES/files" && find . -type f | sed 's#^\./##' | sort ) > does_exist.txt
   comm -23 <(sort should_exist.txt) does_exist.txt      # rows whose file is missing (none expected)
   ```
   For every customer document, the file's SHA-256 must equal the database value:
   ```
   psql "$SCRATCH" -At -F ' ' -c "select sha256, storage_path from estimator.customer_documents" | while read -r sum path; do
     [ "$(sha256sum "$FILES/files/$path" | cut -d' ' -f1)" = "$sum" ] || echo "MISMATCH $path"
   done
   ```
10. Company backup file against the restored database (this also tests the JSON): take the latest monthly `company-backup_*.json` made **from the same moment** as the dump, or make one now from the app on a test copy. Then:
    ```
    node tools/verify-company-backup.js company-backup_<code>_<date>.json --summary
    ```
    must print OK. Compare its `counts` with the scratch database for that company (replace N):
    ```
    psql "$SCRATCH" -At -F ' ' -c "select 'customers', count(*) from estimator.customers where company_id = N
      union all select 'quotes', count(*) from estimator.quotes where company_id = N
      union all select 'invoices', count(*) from estimator.invoices where company_id = N
      union all select 'purchase_orders', count(*) from estimator.purchase_orders where company_id = N
      union all select 'brands', count(*) from estimator.brands where company_id = N
      union all select 'products', count(*) from estimator.products where company_id = N
      union all select 'prices', count(*) from estimator.prices where company_id = N"
    ```
    and the money: sum of `payable` over `data.quotes` in the JSON equals `select sum(payable) from estimator.quotes where company_id = N`; `meta.derived_counters` must not be above the restored `number_counters`.
11. Open the app on the restored copy (a scratch API config pointing at the scratch database, never the live config): sign in as the test admin, open one quote (totals equal the stored `payable`), one invoice with payments (balance), one customer document (opens; checksum above), the activity list. Switch company. Sign in as a `user` and check that cost fields are absent.
12. Delete the scratch database. Write the result (date, who, all checks) in `docs/QA_FINDINGS.md`.

## C. Real restore (disaster), summary

New empty project -> section 6 of `docs/PHASE3_BACKUP_RESTORE.md`: dump (steps 2), storage migration (3), files uploaded to the same paths (4), Exposed schemas add `estimator` (5), `db/tests/01_rls_roles.sql` PASS (6), app smoke test (7), then point `estimator-config.php` at the new project (the owner does this) and re-issue the Supabase keys. Tell everybody to sign in again.

## What must be equal (the whole list)

| Check | Equal means |
|---|---|
| Row count per table of schema `estimator` | no row lost or doubled |
| Sums of money columns (step 5), also per company | no value changed |
| `number_counters` and highest used numbers | no document number can be reused |
| `01_rls_roles.sql` | privileges and policies are as before |
| File count and SHA-256 of every file | files complete and unchanged |
| `customer_documents.sha256` against the file | the right file is on the right row |
| Company backup JSON: `verify-company-backup.js` OK and counts equal | the in-app copy matches the database |
