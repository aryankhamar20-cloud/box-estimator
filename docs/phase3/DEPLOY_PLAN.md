# Box Estimator - Phase 4 deploy plan (OUTLINE ONLY)

Status: outline written during Phase 3 design. The deploy **files** (nginx vhost, php-fpm pool, deploy script, release build) are being drafted by another agent on branch `prep-deploy` (it already has `tools/build-release.js` and its self-test); this page only fixes what Phase 3 needs from them and the order of the server steps. Nothing here has been run. Every action on the client's server is named in one line and waits for the owner's "ok"; a backup comes first and the undo command is printed (house rule).

## 1. Target
- Site `https://estimator.mysolarhome.net` (name not final) on the client's Contabo server `161.97.144.95`, next to `sales.mysolarhome.net`. Static front end + PHP API under `/api/` served by nginx + PHP-FPM, data in Supabase (schema `estimator`).
- Web root only contains `public/` (index.html, css/, js/, api/). Config with the keys is **outside** the web root.

## 2. What Phase 3 hands over to Phase 4
| Item | From | Notes |
|---|---|---|
| `public/api/` (index.php, `lib/*.php` = fork of 360 libs, `lib/routes/estimator_*.php`) | `phase3/api/` once built | file names and guard constant `ESTIMATOR_APP` fixed in API_CONTRACT 1.1 |
| `supabase/migrations/*.sql` (promoted drafts) | `phase3/migrations/` | owner runs them in the SQL Editor before the first deploy of code ("SQL first, then code") |
| `scripts/check_no_service_key.py`, `php -l` loop, test commands | copied from 360 | part of the pre-flight below |
| Release build (cache-busting file names, gzip-ready) | `prep-deploy` branch, `tools/build-release.js` | AUDIT section 7: 604 KB JS / 94 KB CSS need hashed names |
| CSP interim policy | AUDIT section 7 | `default-src 'self'; script-src 'self' 'unsafe-eval'; script-src-attr 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-src data: blob:; object-src 'none'`; drop `unsafe-eval` once Wave 3 removed `eval`; customer files come from our own `/api` so no extra `img-src` is needed |

## 3. Steps (each one line to the owner, then "ok")
1. **DNS (owner/client):** A record `estimator` -> `161.97.144.95`. Check with `nslookup`. Nothing else is possible before this.
2. **Supabase (owner):** back up; run the 7 migration files in order; Settings > API > Exposed schemas: add `estimator`; run the first-admin snippet from `phase3/migrations/README.md`; extend the nightly dump to schema `estimator` + the bucket copy (DESIGN risk R1) **before** any real data.
3. **Server folders (root, one line each):** `/www/wwwroot/estimator.mysolarhome.net/` (site), `/www/estimator/` (config, mode 640, owner `www`), own PHP-FPM pool `estimator` with its own `session.save_path` (the two apps never share sessions), `upload_max_filesize 6M`, `post_max_size 7M`, `open_basedir` limited to the site + config folder + its tmp.
4. **Config file** `/www/estimator/estimator-config.php` (typed by the owner or copied from a secure note; never in git, never shown in chat): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_KEY` (Auth admin, sign-in audit, throttle only), `APP_ENV=production`.
5. **nginx vhost:** modelled on `deploy/nginx/sales.mysolarhome.net.conf` of 360 - every `.htaccess` rule repeated (nginx ignores `.htaccess`): `/api/` -> `index.php` with `Cache-Control: no-store`; `html/js/css/json` `no-cache`; deny `api/lib/`, dotfiles, `*.sql *.md *.zip *.log`, `estimator-config.php`; security headers (CSP above, `X-Content-Type-Options`, `Referrer-Policy`, HSTS after SSL works); gzip for text types; `client_max_body_size 7m`; HTTP -> HTTPS redirect except `/.well-known/acme-challenge/`. aaPanel keeps its own copy of vhost files - use the aaPanel variant as for sales (`deploy/aapanel/`). `nginx -t` then reload.
6. **SSL:** `acme.sh --issue -d estimator.mysolarhome.net -w <site root>` (HTTP-01), install the cert into the vhost, reload; confirm the renewal cron exists (`acme.sh --cron`). A test certificate/staging first if the rate limit matters.
7. **Deploy script** `scripts/deploy_live.sh` (copy of 360's): refuses to run if `check_no_service_key.py` fails, if `public/` has uncommitted changes, or if tests did not pass; `git archive HEAD:public | ssh root@161.97.144.95` into the site folder after a tar backup in `/root/estimator-site-backup-<stamp>.tar.gz` (keep 10); chown to `www`; never touches `.user.ini` or the config; prints the undo command. Only committed files go up.
8. **Smoke test (curl + browser):** `/` 200; `/api/auth/me` 401 (not signed in = OK); `/api/lib/Guard.php`, `/estimator-config.php`, `/.git/config`, `/supabase/migrations/x.sql` 404; sign in as admin, manager, user (owner types the passwords); open each screen; create customer -> quote -> status -> invoice -> payment -> PO; as user confirm no cost anywhere; sign out. Console clean. Record the commit hash and the time in `docs/STATUS.md`.
9. **Rollback:** `tar -C <site> -xzf /root/estimator-site-backup-<stamp>.tar.gz` for code; database changes are forward-only (a new migration), which is why SQL goes first and is backward compatible with the previous code.
10. **After go-live (Phase 5):** rotate the admin password and, if it ever appeared in chat or a log, the service key; remove dev data; turn on the monitoring check (see below); UAT with the client.

## 4. Operations to set up with it
- Uptime/health: a daily `curl` of `/api/auth/me` (expects 401) and of the Supabase REST ping through the nightly login of the backup job (also prevents the free plan from pausing).
- Logs: PHP error log of the pool (`[estimator][audit-failed]` and `[estimator][throttle-unavailable]` lines must be reviewed weekly).
- Backups: database dump (schemas `public`, `estimator`, Auth tables) nightly + bucket copy; restore rehearsal before UAT (TEST_PLAN T16).
- Off-boarding checklist: deactivate in Box Estimator **and** in MySolar 360 (shared Auth user).

## 5. Open items for the deploy agent
- Confirm the PHP version on the server (house standard says 8.2; 360's docs say 8.3): the draft code uses nothing newer than 8.1.
- aaPanel vs plain nginx for the new vhost (360 has both files).
- Whether the release build should also minify; keep source maps off the server.
