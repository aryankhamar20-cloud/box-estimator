# Box Estimator: backup and restore (step S13)

> **WARNING 2026-12-04: proposal, not applied.** The nightly backup does **not** include schema `estimator` or its files, and a restore has never been rehearsed. Everything below that says "every night" describes the plan, not today. Current status: [RUNBOOK.md](RUNBOOK.md) section 2.

For the owner, in plain language. Technical readers: section 6 onward. Nothing in this file has been run against the live Supabase project or the server; the commands are proposals for the owner to approve (Plan Phase 3, safety rule 6).

## 1. The short version

Your quotes, customers, prices and invoices live in one Supabase project that is shared with MySolar 360. On the **free Supabase plan there is no automatic backup**: if the project is lost or damaged and nobody made a copy, the data is gone. So there are three copies, made by three different mechanisms:

| # | Copy | What is in it | Made by | How often | Where it is kept | Who can use it |
|---|---|---|---|---|---|---|
| 1 | **Database dump** | every table of Box Estimator (schema `estimator`), the logins, the audit trail, the number counters, the rules (permissions) | the nightly job of MySolar 360 (`scripts/backup_dump.sh`) **after it is extended** (section 4) | every night | the same place as 360's dump today (GitHub Actions artifact / server folder: check `docs/OPERATIONS.md` of the 360 repo) | the developer; this is the copy a real restore starts from |
| 2 | **File copy** | the company logo and the customer documents (PDF, PNG, JPEG, WebP) | a second step of the same nightly job (section 4) | every night | next to the dump | the developer |
| 3 | **Company backup (JSON)** | one file with everything of one company in readable form: settings, masters, prices, customers, quotes with their BOMs and lines and frozen totals, invoices with payments, purchase orders, notes, activity, people; the **list** of files with their checksums | **you**, with one button: Settings > Data > "Download full company backup (JSON)" (administrator only) | whenever you want; at least once a month (section 7) | your own computer / the office drive, **not** an email | you can open and check it; a developer can rebuild a company from it |

Copy 3 does not replace 1 and 2. It exists so that you can see and keep your own data without asking anybody, and so that a mistake that reaches the database (for example a wrong bulk import) can be compared against a copy taken before it.

**What is not covered anywhere:** Supabase's own project settings (the "Exposed schemas" list and the API keys). They are re-done by hand after a restore (section 6, step 5).

## 2. Using the in-app backup and exports

Where: **Settings > Data** (the Settings page is for administrators). Server mode only; the old browser backup is for the developer's PC.

* **Download full company backup (JSON)**, administrator only. One file named `company-backup_<company-code>_<date>.json`. It contains cost prices and customer details: keep it as private as the database. The file is a copy of the **active company** only; switch company and download again for the next one.
* **Files manifest (JSON)**, administrator only. Lists which logo, customer documents and BOM cover pictures exist (name, size, checksum). It never contains the files.
* **Export lists (CSV)**, administrator and manager (the API allows both; today the Settings page itself is administrator-only, see open question 1): customers, quotes (+ "Lines CSV" with one row per quote line), invoices (+ payments), purchase orders (+ lines), brands, products, prices, pricelists (+ prices), BOM templates (+ lines), activity, and for an administrator the people list. They open in Excel. Text that would run as an Excel formula (starts with `=`, `+`, `-`, `@`) is marked with a leading apostrophe; phone numbers such as `+91 98765 43210` are left as they are.
* Limits: 10 exports per minute per person; one at a time; every export is written to the activity log (who, which list, how many rows).
* Checking a backup file: `node tools/verify-company-backup.js company-backup_..._2026-10-15.json --summary` prints OK and the row counts, or the problem (a changed, lost or added character changes the checksum). This needs only Node and the file.

What the company backup does **not** contain: logo and document **bytes** (they are in copy 2), the logins' passwords and Auth data (copy 1: they belong to MySolar 360's login system), number counters as stored (the API cannot read them; the file carries `meta.derived_counters` worked out from the documents: the highest quote number per prefix, the highest invoice and PO number per financial year, so a restore can set the counters with `admin_set_counter` and never reuse a number), other companies.

There is **no restore button** yet. Restoring a company from the JSON is a developer task (Phase 5 builds the import tool); the nightly dump (copy 1) is what restores the whole system.

## 3. Retention (proposal, owner to approve)

* Nightly dump + file copy: keep the last 14 nightly sets, then one per week for 8 weeks, then one per month for 12 months. (If the 360 job already keeps something else, keep its rule: the point is at least a month of daily copies and a year of monthly ones.)
* Company backup (JSON): keep the last 3 monthly files and one from each financial-year end (31 March) for 8 years (GST record keeping).
* Anything older is deleted by the same rule each time, never by hand ad hoc.
* Storage size: the database is small (a few MB per company per year); the file bucket is limited to 5 MB per file and holds only logos and documents. Check once a quarter that the project is below the free-plan limits (500 MB database, 1 GB storage) and that the backup folder has not filled the disk.

## 4. Extending 360's nightly job (text only; the 360 repo and server are NOT touched here)

### 4.1 `scripts/backup_dump.sh`: add the schema `estimator`

This is the SQL track's proposal (docs/PHASE3_BACKUP_NOTE.md), kept as the exact diff. It assumes the structure of the script as read by the SQL track (variables `OUT`, `PUBLIC_PART`, `EXTRA`, `DATABASE_URL`; sections 1 to 3); the developer checks it against the live file before applying.

```diff
@@
 PUBLIC_PART="${OUT}.public.tmp"
-trap 'rm -f "$PUBLIC_PART"' EXIT
+EST_PART="${OUT}.estimator.tmp"
+trap 'rm -f "$PUBLIC_PART" "$EST_PART"' EXIT
@@
 pg_dump --no-owner --schema=public ${EXTRA[@]+"${EXTRA[@]}"} --dbname="$DATABASE_URL" --file="$PUBLIC_PART"
+# Box Estimator lives in its own schema. A project that does not have it yet (before the Phase 3 migrations)
+# simply has nothing to dump here: pg_dump fails when the schema is missing, so check first.
+HAVE_EST=$(psql "$DATABASE_URL" -tAc "select 1 from pg_namespace where nspname = 'estimator'" || true)
+if [ "$HAVE_EST" = "1" ]; then
+  pg_dump --no-owner --schema=estimator ${EXTRA[@]+"${EXTRA[@]}"} --dbname="$DATABASE_URL" --file="$EST_PART"
+fi
@@
   echo "-- ==== Section 2 of 3: public schema, data, policies and grants ========"
   ...
   sed -e 's/^CREATE SCHEMA public;$/CREATE SCHEMA IF NOT EXISTS public;/' \
       -e 's/^ALTER DEFAULT PRIVILEGES /-- (not restored) &/' "$PUBLIC_PART"
+  if [ "$HAVE_EST" = "1" ]; then
+    echo
+    echo "-- ==== Section 2b: schema estimator (Box Estimator), data, policies and grants ==="
+    sed -e 's/^ALTER DEFAULT PRIVILEGES /-- (not restored) &/' "$EST_PART"
+  fi
   echo
   echo "-- ==== Section 3 of 3: privileges exactly as in the source ============="
   echo "REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM anon, authenticated, service_role;"
   echo "REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated, service_role;"
   echo "REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated, service_role;"
   grep -E '^(GRANT|REVOKE) ' "$PUBLIC_PART" || true
+  if [ "$HAVE_EST" = "1" ]; then
+    echo "REVOKE ALL ON ALL TABLES    IN SCHEMA estimator FROM anon, authenticated, service_role;"
+    echo "REVOKE ALL ON ALL SEQUENCES IN SCHEMA estimator FROM anon, authenticated, service_role;"
+    echo "REVOKE ALL ON ALL FUNCTIONS IN SCHEMA estimator FROM anon, authenticated, service_role;"
+    grep -E '^(GRANT|REVOKE) ' "$EST_PART" || true
+    echo "-- storage policies and the private bucket estimator-files: re-run db/migrations/20261016150000_estimator_storage.sql after this file"
+  fi
   echo "-- ==== End of backup ===================================================="
```

Why section 3b matters: the migrations rely on "internal functions are NOT executable by the API roles" (for example `next_number`, which hands out document numbers). A restore that lets Supabase's default grants come back would silently open them. The REVOKE lines run first and the dump's own GRANT lines then give back exactly what the source had.

Two checks the developer adds to the job: (a) the job fails loudly (non-zero exit, a red run) if `HAVE_EST` is 1 and the dump of the schema is empty; (b) the log prints the number of rows of `estimator.quotes` and `estimator.audit_log` so a glance at the run shows the copy is not empty.

### 4.2 The files: a second script `scripts/backup_storage.sh`

The bucket `estimator-files` is private; the files are not in any database dump. The job copies every object with Supabase's Storage REST API, using the service key kept as a **GitHub secret** (`SUPABASE_SERVICE_KEY`; never in the repo, never printed). The path of every object is also stored in `estimator.customer_documents.storage_path` and `estimator.company_settings.logo_path`, and the SHA-256 of a document in `customer_documents.sha256`, so a copy can be checked afterwards.

```bash
#!/usr/bin/env bash
# Copies every object of the private bucket estimator-files into $1 (a dated folder) and writes SHA256SUMS.
# Needs: curl, jq, sha256sum. Env: SUPABASE_URL, SUPABASE_SERVICE_KEY (secrets of the job; never echoed).
set -euo pipefail
OUT="${1:?usage: backup_storage.sh <folder>}"
BUCKET="estimator-files"
mkdir -p "$OUT/files"
auth=(-H "apikey: ${SUPABASE_SERVICE_KEY}" -H "Authorization: Bearer ${SUPABASE_SERVICE_KEY}")

list() {   # $1 = prefix ("" or "1/customers/"): prints "name<TAB>is_folder" lines, paged by 100
  local prefix="$1" offset=0 n
  while :; do
    resp=$(curl -fsS "${auth[@]}" -H 'Content-Type: application/json' \
      -d "{\"prefix\":\"${prefix}\",\"limit\":100,\"offset\":${offset},\"sortBy\":{\"column\":\"name\",\"order\":\"asc\"}}" \
      "${SUPABASE_URL}/storage/v1/object/list/${BUCKET}")
    n=$(jq 'length' <<<"$resp")
    jq -r '.[] | [.name, (.id == null)] | @tsv' <<<"$resp"
    [ "$n" -lt 100 ] && break
    offset=$((offset + 100))
  done
}
walk() {   # recursive: a folder has id == null
  local prefix="$1" name isdir
  while IFS=$'\t' read -r name isdir; do
    [ -z "$name" ] && continue
    if [ "$isdir" = "true" ]; then walk "${prefix}${name}/"; else
      mkdir -p "$OUT/files/$(dirname "${prefix}${name}")"
      curl -fsS "${auth[@]}" -o "$OUT/files/${prefix}${name}" "${SUPABASE_URL}/storage/v1/object/${BUCKET}/${prefix}${name}"
      echo "${prefix}${name}"
    fi
  done < <(list "$prefix")
}
walk "" | sort > "$OUT/FILES.txt"
( cd "$OUT/files" && find . -type f -print0 | sort -z | xargs -0 -r sha256sum ) > "$OUT/SHA256SUMS"
echo "storage backup: $(wc -l < "$OUT/FILES.txt") file(s) copied"
```

In `.github/workflows/backup.yml` this becomes one more step after the database dump, with the secret passed as `env:` of that step only; the folder is uploaded as an artifact next to the SQL file (same retention). The bucket holds a few MB, so a full nightly copy is fine. An alternative with the same result is the S3-compatible endpoint of Supabase Storage and `rclone sync`; do not rely on Supabase's own project backups (none on the free plan).

Owner decision needed before either change touches the 360 repo (section 10).

## 5. What each copy protects against

| Event | Dump + files (1, 2) | Company JSON (3) |
|---|---|---|
| Supabase project deleted or paused for good | restore into a new project (section 6) | rebuild the company with a developer from the file (slower, no logins) |
| Somebody deletes or damages data in the app | restore into a scratch database, copy the rows back | compare, and re-enter / re-import |
| A bad bulk import (Phase 5) | restore from the night before | the file taken just before the import |
| A customer asks "what did our quote look like on date X" | the dump of that night | the file of that month |
| Laptop of the owner stolen | nothing lost | the file is private data: keep it on an encrypted drive |

## 6. Restore order (full system, developer)

1. Create a new empty Supabase project (or the scratch database for a rehearsal).
2. `psql --single-transaction -f backup.sql` (the Auth data first, then `public`, then `estimator`, then the privileges). `estimator.profiles` has a foreign key to `auth.users`, which is why the logins come first.
3. Re-run `db/migrations/20261016150000_estimator_storage.sql` (creates the private bucket, its policies and two helper functions; idempotent).
4. Upload the files of the copy to the **same paths** (the database rows point to them).
5. Dashboard: Settings > Data API > **Exposed schemas**: add `estimator`.
6. Run `db/tests/01_rls_roles.sql`: all PASS is the proof that the permissions came back as they were.
7. Open the app with a test company login: open one quote, one invoice, one customer document (its SHA-256 must equal `customer_documents.sha256`).

The step-by-step rehearsal with commands is `tools/restore-rehearsal.md`.

## 7. Who does what

| When | Who | What |
|---|---|---|
| Every night | the job | dump + file copy; a red run sends the usual GitHub failure mail |
| Every Monday morning | developer (2 minutes) | look at the last run: green, size not zero, row counts in the log plausible |
| First working day of the month | owner / administrator | Settings > Data > Download full company backup, for **each** company; store it in the agreed private folder; run the verify command or ask the developer to |
| Monthly | developer | restore the latest dump into a scratch database and compare (tools/restore-rehearsal.md, "monthly quick check": 15 minutes) |
| Quarterly | developer | the full rehearsal including the file copy and the app open on the restored copy; note the date and result in `docs/QA_FINDINGS.md` |
| Each financial-year end (31 March) | owner | keep the March company backups and the March dump as the year-end copy |
| After every migration or new table | developer | check the dump contains it (section 4.1 test) and bump `Export::SCHEMA_VERSION` in `api/lib/Export.php` (a test fails if it names a migration that does not exist) |

## 8. Technical notes on the in-app backup (for the developer)

* Route `GET export/company` (api/lib/Export.php, `writeBackup`). Admin only, active company only (from the session; the browser cannot name a company), the user's own token so Row Level Security stays in force, rate limited with the other exports, audited as `export` / `company` with the counts.
* File layout: `{"data":{...},"meta":{...}}`. `meta.sha256` is the SHA-256 of the exact bytes of the data object (everything between `{"data":` and the last `,"meta":`). `meta` also has `app`, `kind`, `format_version` (1), `schema_version` (the newest migration the layout was written for), company id / name / short code, `created_at` (UTC), `created_by`, `counts` per section, `derived_counters`.
* Sections of `data`: `company`, `settings` (no logo path), `cost_settings`, `units`, `product_categories`, `bom_groups`, `brands`, `products`, `prices` (cost), `bom_templates` (with items and their cost rows), `pricelists` (with prices and the assigned customer ids), `customers`, `quotes` (BOMs, items, frozen cost rows), `quote_notes`, `invoices` (payments), `purchase_orders` (items), `activity`, `users` (id, email, name, role, companies: no secrets), `files` (kind, `path`, mime type, size, sha256, document and customer id, void state; the key is `path`, never a storage address in a URL).
* Rows are the table rows as the database holds them (ids, no looked-up names), so a restore tool can insert them in dependency order: units, categories, groups, brands, products, prices, templates, pricelists, customers, quotes, notes, invoices, purchase orders.
* Memory: rows are read in pages of `PAGE_SIZE` (keyset on `id`), children for 50 parents at a time, and the answer is spooled to `php://temp` (RAM up to 2 MB, then a temporary file) and sent with a `Content-Length` once complete, so a database error half-way is a clean 500 and never a silently truncated file. nginx `fastcgi_read_timeout` is 60 s: a company with hundreds of thousands of rows would need more (the export refuses lists over 200,000 rows and says so).
* Config keys (optional, in `estimator-config.php`): `EXPORT_RATE_PER_MIN` (default 10), `EXPORT_RATE_DIR` (default: a folder inside PHP's session save path).
* Tests: `tests/php/cases/export_unit_test.php`, `export_routes_test.php`, mutation proof `php tests/php/mutation_export.php`, JS `node tests/export-server.test.js`, shared formula cases `tests/fixtures/csv-injection-cases.json`.

## 9. Known limits

* The company JSON is one company. A restore of several companies is several files.
* A backup taken while people are saving is consistent per page, not as one database snapshot (the dump of copy 1 is a snapshot; this is another reason to rely on it for real restores).
* The activity log inside the file stops at the moment the file was made; the export itself is the last row it will not contain.
* Counters: see section 2 (`derived_counters`).

## 10. Questions for the owner (decisions, none taken here)

1. Settings is an administrator-only page, so a **manager cannot reach Settings > Data**. The API already lets a manager export lists; to give managers the buttons the page needs a small change (allow a manager to open a Data-only version of Settings, or put the export buttons on each list page). Which?
2. May the developer extend 360's nightly job as in section 4 (needs the GitHub secret with the service key for the file copy, and access to the 360 repository)?
3. Retention as in section 3, or longer?
4. Where is the monthly company backup stored (agreed private folder, who has access)?
