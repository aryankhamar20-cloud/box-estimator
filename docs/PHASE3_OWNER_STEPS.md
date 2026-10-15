# Box Estimator, Phase 3 - what the owner does (plain language)

Written by the SQL track. Nothing here has been done yet. **Nobody but the owner runs SQL on the live project.** The owner has the SQL editor of the project (ref `lowfsejeozdqfyxqcrul`) open in the built-in browser; **every file below is pasted and run ONLY after the CEO has shown it and the owner has said yes**, one file at a time. Agents never open the keys, never paste into the editor and never run anything against the project.

Facts read from the live project (read-only, owner present): PostgreSQL 17.11, database 17.9 MB, storage 0.1 MB (the free-plan limits are not an issue), schemas present: `auth`, `catalog` (the Sales/CRM Hub), `public` (30 tables of MySolar 360: **do not touch**), `storage`, ...; schema `estimator` does **not** exist yet; the only Storage bucket is `catalog-images` (public). The files below only ADD the schema `estimator` and one private bucket `estimator-files`. They never change `public`, `catalog`, `auth` or `catalog-images`, and they never `create extension` (nothing is needed: `gen_random_uuid()` is built into PostgreSQL 17).

Where the files are: `db/migrations/` (7 files), `db/bootstrap/first_admin.sql`, `db/tests/` (5 test files + `cleanup.sql`), `db/rollback/`.

---

## Step 0 - before anything (2 minutes)
* Check that the nightly backup of MySolar 360 ran in the last 24 hours (GitHub > the repo of 360 > Actions > "backup"; or Supabase Dashboard > **Database > Backups**). The migrations do not change 360's tables, this is only the habit "backup first".
* Note: the nightly backup does **not** include the new schema yet (see `docs/PHASE3_BACKUP_NOTE.md`). That must be changed **before real data goes in**; the schema is empty after step 3, so nothing is at risk yet.

## Step 1 - the 7 migration files, one by one (the order is the file name order)
For each file, **in this order**:

| # | File | What it does |
|---|---|---|
| 1 | `db/migrations/20261016100000_estimator_core.sql` | the schema `estimator`, logins and roles of this app, companies, settings, document numbers, audit log, sign-in lock |
| 2 | `db/migrations/20261016110000_estimator_masters.sql` | brands, products, price matrix, BOM templates, pricelists |
| 3 | `db/migrations/20261016120000_estimator_customers.sql` | customers and their documents |
| 4 | `db/migrations/20261016130000_estimator_quotes.sql` | quotes and the price engine |
| 5 | `db/migrations/20261016140000_estimator_invoices_pos.sql` | invoices, payments, purchase orders |
| 6 | `db/migrations/20261016150000_estimator_storage.sql` | **creates the private bucket `estimator-files`** and its access rules |
| 7 | `db/migrations/20261016160000_estimator_dashboard.sql` | the dashboard figures |

1. Supabase Dashboard > left sidebar **SQL Editor** > **+ New query** (the button at the top of the query list).
2. Open the file (in VS Code or Notepad), **select all, copy**, click into the editor, **paste**.
3. Click **Run** (bottom right of the editor; or Ctrl+Enter).
4. **Expected:** under the editor the result says **"Success. No rows returned"**. No red text.
5. If you see red text (`ERROR: ...`): **stop**, copy the message to the developer. Every file is one transaction, so a failed file changed nothing; running the same file again later is always safe ("idempotent").
6. Then the next file. Do not skip, do not reorder.

After file 6, check the bucket: **Storage** (left sidebar). You should see two buckets: `catalog-images` (public, as before) and the new `estimator-files` marked **Private**. You do **not** create the bucket by hand; the file does it. If `estimator-files` exists already and says Public, tell the developer (the file sets it private again).

## Step 2 - tell the API about the new schema ("Exposed schemas")
Do this **after** step 1 (the dropdown lists only schemas that exist).
1. **Project Settings** (gear icon, bottom of the left sidebar) > **Data API** (older dashboards call it **API**).
2. Find **Exposed schemas** (in "Data API Settings"). Click into the box: it shows what is there now (for example `public`, `graphql_public`, `catalog`).
3. **Add `estimator`. Keep everything that is already listed.** Click **Save**.
4. **Expected:** a "Saved" message. Nothing changes for MySolar 360 or the Hub; the list only gets one more name.
If you ever need to undo it: remove `estimator` from the same box and Save.

## Step 3 - the first administrator and the first company
1. Open `db/bootstrap/first_admin.sql`. Near the top of the code replace **two** things, keeping the `$v$ ... $v$` marks:
   * `__ADMIN_EMAIL__` -> your own e-mail, **the same you sign in with in MySolar 360** (the login must already exist; the file never creates a login or touches a password);
   * `__COMPANY_NAME__` -> the name of the first company, for example `MY SOLAR`.
2. Paste into a new SQL editor query, **Run**.
3. **Expected:** a small result table with rows `admin` (your e-mail, role admin, active true), `company` (the name, id 1) and three `counter` rows (quote `Q`, invoice and PO of the current financial year, all `0`).
4. If it says "There is no Supabase login with the e-mail ...": nothing was changed; check the address (Dashboard > **Authentication > Users**) and run again. Running the file twice is safe.
Everything else (more companies, other people, brands, prices ...) is done later in the app.

## Step 4 - the local config file (for the developer's computer / the server)
The PHP part needs three values from **Project Settings > Data API** (or **API Keys**): the project URL, the `anon` public key and the `service_role` secret key. They go into **one file** called `estimator-config.php`. This file:
* lives **outside** the web folder (one level above the site folder, or wherever the environment variable `ESTIMATOR_CONFIG` points);
* is **never committed** to Git and never sent in a chat or e-mail (the developer adds `estimator-config.php` to `.gitignore`; that line is not there yet - open item for the merge);
* the `service_role` key is used **only** by the server for three jobs (create a login, write sign-in events, count failed sign-ins). It never goes to the browser and is never used for business data.

Template (placeholders only - paste your own values on the machine itself):
```php
<?php
return [
    'SUPABASE_URL'         => 'https://<your-project-ref>.supabase.co',
    'SUPABASE_ANON_KEY'    => '<paste the anon public key>',
    'SUPABASE_SERVICE_KEY' => '<paste the service_role secret key>',
    'APP_ENV'              => 'production',
];
```
(The exact names and the search order are in `api/lib/Config.php` of the API track. Nothing is deployed to the server in Phase 3; the server file is made in Phase 4 with you.)

## Step 5 - run the tests (they leave nothing behind)
After step 1, 2 and 3. For each file in `db/tests/` (`01_rls_roles.sql`, `02_quotes_numbering.sql`, `03_invoices_payments_po.sql`, `04_audit_settings_misc.sql`, `parity.sql`): new query, paste the whole file, **Run**.
* **Expected:** one result row `result = PASS`. (`parity.sql` is large, about 180 KB: wait a few seconds.)
* Each test makes two fake companies (`ZZ TEST C1/C2`) and fake logins (`est-test-*@example.test`) **inside one transaction that ends with ROLLBACK**: afterwards they do not exist. Real companies and real people are never read or changed.
* If a test shows `ERROR: FAIL: ...`: run `rollback;` once in the editor and send the message to the developer. If you ever suspect something was left behind, run `db/tests/cleanup.sql` (it removes only `is_test` companies and the fake `@example.test` logins).
More: `db/tests/README.md`.

## Step 6 - how to roll back (only if the CEO and you decide so)
* **Whole thing:** run `db/rollback/drop_estimator_all.sql`. It deletes the schema `estimator` with **everything in it** (all Box Estimator data and the audit log), nothing else. After real data exists: backup first.
* **One step back:** the files `db/rollback/20261016XXXXXX_..._rollback.sql`, **newest first** (160000, 150000, ... 100000). Each is one transaction and says in its first lines what data it deletes.
* The bucket `estimator-files` and its files are **not** removed by SQL (Supabase forbids it): Dashboard > **Storage** > `estimator-files` > select all > Delete, then the bucket's `...` menu > **Delete bucket**. Optional afterwards: remove `estimator` from **Exposed schemas**.

## Step 7 - what NOT to touch
* Schema `public` (the 30 tables of MySolar 360), schema `catalog` (Sales & CRM Hub), the bucket `catalog-images`, the `auth` settings, any other app or edge function.
* The Exposed-schemas list: only **add** `estimator`; never remove or reorder the others.
* No "Enable RLS", "Add policy", "Create table" buttons in the Dashboard for the `estimator` schema: everything is in the files; changes are new files, never edits of applied files.
* Do not create Box Estimator users in the Dashboard. People get access through the app (an administrator adds them), which links the existing login to a role.
* Never paste a key or password into a file, a chat or a ticket.
