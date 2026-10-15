# Backup of Box Estimator - what must change in MySolar 360's backup (PROPOSAL, nothing edited)

Status: proposal by the SQL track; refined and extended (file copy script, retention, rehearsal) in docs/PHASE3_BACKUP_RESTORE.md and tools/restore-rehearsal.md (S13). The 360 repository and server are **not touched**; applying this needs the owner's OK (Plan Phase 3, safety rule 6) and belongs to step S13 (export + backup + restore rehearsal). Read from `scripts/backup_dump.sh` of the 360 repo (read-only).

## The gap
`scripts/backup_dump.sh` runs `pg_dump --schema=public` plus the data of `auth.users` / `auth.identities`. It therefore does **not** contain
1. the schema **`estimator`** (all Box Estimator tables, functions, policies, grants, data, audit log);
2. the Storage bucket **`estimator-files`** (logos and customer documents): files are not in any database dump;
3. the storage **policies** of that bucket (they live on `storage.objects`, outside both schemas) and the dashboard setting **Exposed schemas**.
(The Hub's schema `catalog` and bucket `catalog-images` are not covered either; out of scope here, same fix pattern.)

## What the backup must contain
* Section 1 (auth data) stays first: `estimator.profiles` has a foreign key to `auth.users`, so the restore needs the logins before the schema.
* A new **Section 2b**: `pg_dump --no-owner --schema=estimator` (tables, data, functions, views, triggers, RLS policies, GRANT/REVOKE). Privileges are kept.
* A new **Section 3b**: the privileges made exact for `estimator`, as section 3 does for `public`: revoke everything from `anon, authenticated, service_role` on tables, sequences and functions of schema `estimator`, then replay the `GRANT/REVOKE` lines of the dump. (The migrations rely on "internal functions are NOT executable by the API roles"; a restore that leaves Supabase's default grants would silently open `next_number` and the other internal functions.) Add `GRANT USAGE ON SCHEMA estimator TO authenticated, service_role` is in the dump already; `anon` must stay without it.
* The storage policies and the bucket come back by **re-running the migration `20261016150000_estimator_storage.sql`** on the restored project (it is idempotent and creates the private bucket, the three policies and two helper functions). Add this as a line in the restore instructions.
* The files of the bucket: a separate copy (below).

## Proposed diff for `scripts/backup_dump.sh` (text, to be reviewed; not applied)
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
+    # the schema does not exist in a fresh project; pg_dump writes CREATE SCHEMA estimator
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
Also: `scripts/restore_rehearsal.py` must restore into a scratch database, re-run the storage migration (skipped on a plain scratch database: it prints a notice), and compare row counts of the `estimator` tables with the source; `docs/OPERATIONS.md` gets one line "after the restore: Settings > Data API > Exposed schemas: add `estimator`".

## The files (bucket `estimator-files`)
Not in the dump. Options, cheapest first (decision for the owner/CEO):
1. A second job step in `.github/workflows/backup.yml` that lists and downloads the bucket with the Storage REST API using the `service_role` key kept as a **GitHub secret** (never in the repo), into a dated folder / artifact next to the SQL dump. The bucket is limited to 5 MB per file and holds only logos and customer documents (expected: a few MB), so a nightly full copy is fine. The path of every object is already inside `estimator.company_settings.logo_path` / `estimator.customer_documents.storage_path`; the restore re-uploads every file to the same path.
2. Or the S3-compatible endpoint of Supabase Storage with `rclone sync` (same secret handling).
3. Not recommended: relying on Supabase's own project backups, which on the free plan do not exist.

## Restore order (to be written into docs/OPERATIONS.md)
1. New/empty project (or the scratch database). 2. `psql --single-transaction -f backup.sql` (auth data, `public`, `estimator`, privileges). 3. Re-run `db/migrations/20261016150000_estimator_storage.sql`. 4. Upload the files of the bucket copy to the same paths. 5. Dashboard: Exposed schemas add `estimator`. 6. Run `db/tests/01_rls_roles.sql` (PASS) as the smoke test of the restored permissions.

## Rehearsal checklist (S13)
Row counts per `estimator` table equal; `select count(*)` of audit_log equal; the grant-matrix part of `01_rls_roles.sql` passes on the restored database (this is the check that catches default grants coming back); one document downloads from the restored bucket and its sha256 equals `customer_documents.sha256`.
