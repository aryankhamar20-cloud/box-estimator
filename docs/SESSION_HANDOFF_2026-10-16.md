# Box Estimator: session handoff (2026-10-16, evening)

Read this first, then `TRACKER.md` (it is up to date to this point) and `docs/DEPLOY_PLAN.md`.
The catalog/Hub work is handled in ANOTHER session; do not touch `C:\My solar\Sales CRM Hub` from here.

## State in one paragraph
Box Estimator is **LIVE** at https://estimator.mysolarhome.net, release `20261016-145923-d3f0c79` (repo `main`, later only tracker commits). Database (Supabase project `lowfsejeozdqfyxqcrul`, schema `estimator`) has the 7 migrations, first admin `aryankhamar20@gmail.com`, company MY SOLAR POWER PVT LTD. Server steps S0 to S9 of `docs/DEPLOY_PLAN.md` are done. The owner is signed in and has the app open; I walked all 12 screens read-only: 0 errors, 0 CSP violations. Dashboard shows 0 quotes (empty, correct).

## What was done today on the server (root@161.97.144.95, all checked afterwards)
| Step | What | Where / name |
|---|---|---|
| S0 | read-only check, all 23 values of DEPLOY_PLAN section 1 matched | nginx 1.24.0, PHP 8.2.28 (+curl mbstring json fileinfo gd session), socket `/tmp/php-cgi-82.sock`, 167 GB free |
| S1 | nginx config backup | `/root/nginx-config-backup-20261016-110900.tar.gz` |
| S2 | folders | `/www/wwwroot/estimator.mysolarhome.net` (www:www), `/www/server/nginx/conf/snippets`, `/www/estimator` (root:www 750), `/www/estimator/sessions` (www:www 700) |
| S3 | DNS visible | A record `estimator` -> 161.97.144.95 (TTL 300, Hostinger, added by the owner) |
| S4 | bootstrap vhost, reload | `/www/server/panel/vhost/nginx/estimator.mysolarhome.net.conf` |
| S5 | Let's Encrypt cert (staging first, then real) | `/www/server/panel/vhost/cert/estimator.mysolarhome.net/{fullchain,privkey}.pem`, renews ~2026-12-15 via the existing acme.sh cron |
| S7 | config + PHP options | the OWNER copied `C:\secrets\estimator-config.php` to `/www/estimator/estimator-config.php` (root:www 640, ~4191 bytes). I removed only the line `'E2E_ALLOW' => '1'` with sed (never read or printed the file; temp copy deleted). `.user.ini` installed (www:www 644) |
| S8 | full vhost + 2 snippets, `nginx -t`, RELOAD | bootstrap vhost backup `/root/estimator-vhost-bootstrap-20261016-112732.conf.bak`; copy of the new vhost `/root/estimator-vhost-new.conf`; snippets `/www/server/nginx/conf/snippets/estimator-security-headers.conf`, `estimator-php.conf`; HSTS `max-age=300` |
| S9 | first release, `bash tools/deploy_estimator.sh --yes-really-deploy` | 3628 checks 0 failed, live smoke all OK. Backup `/root/estimator-site-backup-20261016-145751.tar.gz`. **Undo:** `bash tools/deploy_estimator.sh --rollback 20261016-145751 --yes-really-deploy` |

Isolation verified (no conflict with sales/catalog/wap/server): separate `server_name`, cache variable `$estimator_cache_control` (sales has `$mysolar_cache_control`, catalog `$catalog_cache_control`), logs, certificates; PHP cookie `estimator_session` + `/www/estimator/sessions` vs sales `mysolar_session` + `/www/mysolar/sessions`; Supabase schemas separate, default API schema still `public`, all 10 `storage.objects` policies filtered by their own bucket. The only shared thing is the Supabase login (auth.users): one person = one password across the apps.

## Rules that stay (the owner's, repeated)
1. **No other live site may be affected.** Before and after every server step run: `curl -s -o /dev/null -w "%{http_code}" https://sales.mysolarhome.net/` (and catalog, wap, server, estimator) = 200. Their vhost files must keep their dates (sales Oct 2, catalog Oct 9, wap/server Sep 14).
2. Backup first; `nginx -t` before every reload; **reload only**, never restart/stop; never touch `wap`, `server` (pm2), `sales`, `catalog`, aaPanel itself, `nginx.conf`, firewall, SSH, other cron entries.
3. Never open, print or edit `/www/estimator/estimator-config.php`, `C:\secrets\*`, `.env`, `*.pem` (only list names/modes). The owner places keys himself.
4. Supabase dashboard and the live apps log out in the browser pane: the OWNER signs in, never you. SQL on the live project is run in the Supabase SQL editor (tab in the browser pane, owner signed in): `window.monaco.editor.getEditors()[0].getModel().setValue(sql)` then click Run; read results from the grid. Destructive warning dialog = Supabase's standard one.
5. Python/bash: bash heredocs with quotes fail in this harness: write patch scripts with the Write tool and run them. Preserve CRLF/LF.

## What is next (in this order)
1. **S10 (owner part):** the owner signs in and walks every screen, prints one quote and one price list (print popups), opens a customer document, uploads a logo: no CSP violation. Then Users > Add User with a TEMPORARY password for a real person, sign in as that person in a private window: the "Choose a new password" screen must appear and nothing else works until done. Sign in as a plain `user`: no Company Profile entry, no cost price anywhere. (I did NOT create any test user: it creates a real login.) Record the result in TRACKER.md.
2. **Remove the 6 test helper functions from the database BEFORE real data:** run `tools/e2e-real/sql/e2e_support_rollback.sql` in the Supabase SQL editor (functions `_e2e_email_like`, `_e2e_prefix_ok`, `e2e_cleanup`, `e2e_inventory`, `e2e_make_admin`, `e2e_make_company`; only service_role could run them). Expected afterwards: estimator functions 61 (now 67). Do it after S10, because the real-DB harness needs them.
3. **Extend the nightly backup to schema `estimator`** before real data (`docs/PHASE3_BACKUP_NOTE.md`; the backup job belongs to the MySolar 360 repo/workflow: check with the owner before changing it).
4. **S11 HSTS ramp**, only after a week without certificate/redirect problems on every hostname, one bump per OK: edit the `max-age=300` line in `/www/server/nginx/conf/snippets/estimator-security-headers.conf` (and the repo copy `deploy/nginx/snippets/`), then 86400, 604800, 31536000. `nginx -t`, reload. Never `includeSubDomains` or `preload` (the client's `wap`/`server` sub-domains). Also after the first week: `tail -n 20 /www/wwwlogs/estimator.mysolarhome.net.error.log`, PHP error log, `~/.acme.sh/acme.sh --list`.
5. **Phase 3 leftovers:** UI QA on the real API with real people, 5-user concurrent run, restore rehearsal (docs/PHASE3_BACKUP_RESTORE.md), import routes still answer 501, GST decision (owner questions in docs/phase3/DESIGN.md section 10).
6. **Phase 5:** real data import (brands, products, prices, BOMs, customers), staff logins and roles, client UAT, owner sign-off. Client still owes: real product/price/BOM lists, GST requirements, company details/logo/bank, staff list.
7. Normal later releases: `git checkout main`, `bash tools/deploy_estimator.sh --dry-run`, then `--yes-really-deploy` (owner OK each time).

## Quick health commands
```
bash tools/deploy_estimator.sh --dry-run          # nothing is sent
ssh root@161.97.144.95 "/www/server/nginx/sbin/nginx -t; ls -l /www/estimator/; tail -n 5 /www/wwwlogs/estimator.mysolarhome.net.error.log"
curl -sI https://estimator.mysolarhome.net/api/auth/me     # 401 JSON, no-store
```
Database facts checked read-only today: estimator 34 tables / 67 functions / 90 policies, RLS on every table, nothing readable by `anon`, bucket `estimator-files` private (5 MB) with 3 policies, `must_change_password` column + both functions present; `public` 24 and `catalog` 14 tables unchanged. `number_counters` and `login_attempts` have RLS and no policy on purpose (only security-definer functions use them).
