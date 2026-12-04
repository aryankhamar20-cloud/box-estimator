# Box Estimator — go-live checklist (deploy, real data, go live)

> **Note 2026-12-04: historical.** The site is live; the "not yet run" status and unticked boxes below are not a record of what was done (see `../TRACKER.md`). Invoicing and password sign-in steps no longer apply. Use [RUNBOOK.md](RUNBOOK.md).

**FINAL TEXT, NOT YET RUN (refreshed 2026-10-16, Phase 3 wave C, step S14).** Adapted from MySolar 360's `GO_LIVE_CHECKLIST.md`. Do the steps **in this order**; each has a check; do not start the next step until the check passes. Tick the box and write the date. The commands are in [DEPLOY_PLAN.md](DEPLOY_PLAN.md) (same step numbers D1, S0–S11); the acceptance script is [UAT_SCRIPT.md](UAT_SCRIPT.md).

**What goes live:** the static app (`index.html`, `css/`, `js/`, `config.js`) **and** the PHP API (`api/`, PHP-FPM 8.2) behind nginx on the client's Contabo server, talking to the MySolar 360 Supabase project through schema `estimator`. Config and keys live only in `/www/estimator/estimator-config.php` (outside the web root).

**Three rules for the whole checklist**

1. **No key or password ever goes into chat**, e-mail, a ticket or a screenshot — not even "just this once". Everything live is created fresh and stays in your password manager and in the config file on the server.
2. **Nothing is pushed or deployed without the owner's go-ahead.** Every action on the client's server is named in one line first, and the owner says "ok" (each step below is marked **needs owner OK**).
3. If a check fails, stop and ask. Do not work around it.

Who: **O** = owner (needs a login, an approval or a decision). **D** = developer, with the owner watching. **C** = client (MY SOLAR people).

---

## Before you start (dev PC, nothing touches the server)

- [ ] **D** All work is merged into `main` and these pass; show the output: `node tools/check-handlers.js`, every `tests/*.test.js`, `node tools/build-release.selftest.js`, `node tools/nginx-lint.js`, `bash tools/php-lint.sh`, `php tests/php/run.php` (case files one at a time; the full run is long), `python tools/check_no_service_key.py`, `node tools/scan-unsafe.js` (UNSAFE 0), the database tests of `db/tests/` (S6).
- [ ] **D** `bash tools/deploy_estimator.sh --dry-run` ends with "DRY RUN finished" and no "REFUSED". `node tools/build-release.js` prints **no** "dev-seed / localhost hook" warning and **no** `eval(` warning (the CSP has no `unsafe-eval`).
- [ ] **D** The release folder has `api/` (all `*.php`, no tests), `config.js` = `window.ESTIMATOR_API = '/api'`, **no** `estimator-config.php`, **no** `*.example`, no `db/`, `tools/`, `tests/`, `docs/`.
- [ ] **O** `TRACKER.md` has no open item marked "must fix before go-live".
- [ ] **C** The sub-domain name is confirmed (`estimator.mysolarhome.net`).

---

## Deploy

### D1. DNS — **needs owner OK**
- [ ] **O** hPanel → Domains → mysolarhome.net → DNS records → add **A** `estimator` → `161.97.144.95`, TTL 300 (DEPLOY_PLAN section 3).
- **Check:** `nslookup estimator.mysolarhome.net`, `… 8.8.8.8`, `… 1.1.1.1` all answer `161.97.144.95`.

### S0 + S1. Read-only look and backups — **needs owner OK**
- [ ] **O** OK for S0; **D** runs it; the confirm-table in DEPLOY_PLAN section 1 is filled in (PHP 8.2 socket, extensions, folder owners, certificate folder) and the files are corrected + `node tools/nginx-lint.js` re-run.
- [ ] **D** S1: nginx configuration backup made; archive listed.

### S2. Folders — **needs owner OK**
- [ ] **D** Created: `/www/wwwroot/estimator.mysolarhome.net` (`www:www`), `/www/server/nginx/conf/snippets`, `/www/estimator` (`root:www`, 750), `/www/estimator/sessions` (`www:www`, 700).
- **Check:** `ls -ld` of the four folders shows exactly those owners and modes.

### S3–S5. Port-80 vhost and certificate — **needs owner OK**
- [ ] **D** DNS seen from the server; bootstrap vhost installed, `nginx -t`, reload; `acme.sh` issues and installs the certificate; renew cron confirmed.
- **Check:** `http://estimator…` answers from our vhost ("being set up"); both `.pem` files exist (key 600); `sales` still answers as before.

### S6. Database — **needs owner OK** (the owner pastes and runs; agents never do)
- [ ] **O** Backup made. Every file of `db/migrations/` run in filename order (including the `must_change_password` migration) → "Success"; `estimator` added to Exposed schemas; `db/bootstrap/first_admin.sql` run; sign-ups off; `db/tests/` files each end in PASS.
- **Check:** bucket `estimator-files` is Private; no table without RLS; nothing readable by `anon`.
- **Why before the API:** the API selects `profiles.must_change_password` at every sign-in; without the migration sign-in answers a server error.

### S7. Config file and PHP options — **needs owner OK**
- [ ] **O** `/www/estimator/estimator-config.php` written **by the owner** from `estimator-config.php.example` (`APP_ENV` = `production`; keys typed by him; optional `SESSION_IDLE_MINUTES`, `SESSION_MAX_HOURS`). Claude does not open it. `chown root:www`, `chmod 640`.
- [ ] **D** `.user.ini` installed in the site folder (`open_basedir`, session folder, 6M/7M uploads, `gc_maxlifetime`).
- **Check:** `ls -l /www/estimator/` shows `-rw-r----- root www` and `drwx------ www www sessions`; the file is not under `/www/wwwroot/`.

### S8. Full vhost and snippets — **needs owner OK**
- [ ] **D** `node tools/nginx-lint.js` is clean, then both snippets and the full vhost installed, `nginx -t` **before** reload.
- **Check:** padlock with the right certificate; `curl -sI https://estimator.mysolarhome.net/` shows the security headers (CSP, nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy, HSTS `max-age=300` **without** includeSubDomains, COOP/CORP); `sales`, `wap`, `server` unchanged.

### S9. First release and smoke test — **needs owner OK**
- [ ] **D** `bash tools/deploy_estimator.sh --dry-run`, then `--yes-really-deploy`.
- **Check:** the script's smoke check is all OK: `/` and `version.json` show the release; css/js and `config.js` identical to the release; `/js/dev-seed.js`, `/.release/`, `/.git/`, `/db/`, `/tools/`, `/tests/`, `/docs/`, `/estimator-config.php`, `/api/lib/Session.php` answer 404; `/api/auth/me` → 401 JSON, `no-store`; html `no-cache`; `?v=` assets `immutable`; http → 301.
- [ ] **D** Release id, commit and backup name written in `TRACKER.md`.

### S10. Browser check with the console open — **needs owner OK**
- [ ] **D+O** Login screen loads, **no "Refused to …" CSP line and no error in the console** while walking all screens, printing a quote and a price list, opening a customer document, uploading a logo. No sample data anywhere.
- [ ] **D+O** New user with a temporary password signs in in a private window → **"Choose a new password"** appears, nothing else works until done; a `user` login sees no Company Profile and no cost/margin; an idle tab past the idle limit shows "Your session has ended. Please sign in again."

### S11. HSTS ramp — **needs owner OK for each bump**
- [ ] **O/D** `max-age=300` now → `86400` → `604800` → `31536000`, each after a week without certificate or redirect trouble. Never `includeSubDomains`, never `preload`.

### Rollback (any step)
Release: `bash tools/deploy_estimator.sh --rollback --yes-really-deploy`. Vhost: restore `/root/estimator-vhost-bootstrap-<stamp>.conf.bak`, `nginx -t`, reload. CSP blocking a screen: swap the header name to `…-Report-Only`, reload. Database: `db/rollback/` (owner). Full table: DEPLOY_PLAN section 6.

### What NOT to touch
`wap`, `server` (pm2!), `sales`, `catalog`, aaPanel itself, global `nginx.conf`, PHP pool settings, other DNS records, Supabase schemas `public` / `catalog` / `auth`, any `*config*.php` / `.env` / `.pem` (Claude does not open them). Full list: DEPLOY_PLAN section 7.

---

## Real data and acceptance

### 7. Roles and logins — **needs owner OK**
- [ ] **O** Users: one login per person with the right role (`admin`, `manager`, `user`). Temporary passwords handed over **in person or by phone**; each person is made to choose their own at the first sign-in (automatic).
- **Check:** sign in once as each role: the `user` login sees no cost price and no margin on screen or in print; the manager sees them; only the admin sees Users, Companies and Company Profile.

### 8. Company profile
- [ ] **C** Company name, address, GSTIN, bank details, terms and **logo** entered under Company Profile; GST rate in Settings.
- **Check:** a test print shows them correctly.

### 9. Real masters (the client's own data, entered or imported by the owner)
- [ ] **C** Brands, products **with units**, prices, BOM templates, customers, in that order.
- [ ] **D** Every BOM line has a brand and a price (the "price is zero" check shows nothing).
- **Check:** the client reconciles five of their own recent quotes by hand against the system; totals agree to the paisa.

### 10. Backups switched on and rehearsed
- [ ] **O/D** The nightly database backup includes schema `estimator` ([PHASE3_BACKUP_NOTE.md](PHASE3_BACKUP_NOTE.md)) and one **restore rehearsal** has been done, with figures compared.
- [ ] **D** The in-app Backup download works for the admin; a downloaded file restores into a **test** company, not the live one.

### 11. Acceptance (UAT)
- [ ] **C + O** Walk [UAT_SCRIPT.md](UAT_SCRIPT.md) end to end. Findings fixed and re-tested. Sign-off table signed.
- [ ] **D** TEST data removed (dry run first); the system holds only real data.

### 12. Staff guide
- [ ] **O** Give every user [STAFF_GUIDE.md](STAFF_GUIDE.md) and walk them through the first estimate and the "choose a new password" screen.

### 13. VERY LAST before go-live: passwords and keys
- [ ] **O** Change **every password that was ever written in chat** or shared (test logins, any shared admin password); deactivate the TEST logins. (A password reset by an admin now forces the person to choose a new one.)
- [ ] **O** Rotate any key that was ever pasted in chat; update `/www/estimator/estimator-config.php`; check the live site still signs in.
- [ ] **O** Decide whether this PC's SSH key stays on the server.
- **Check:** old passwords no longer work; the live site works; tonight's backup is green.

---

## Go live

### 14. Go live and first-week watch
- [ ] **O** Tell the team to start using the live system.
- [ ] **D** Every day of week one: the nginx error log (`/www/wwwlogs/estimator.mysolarhome.net.error.log`) and the PHP error log have no new errors; the audit log shows no unexpected `login_failed` / `login_throttled` bursts; the backup of the night is green; ask the staff what annoyed them; log every bug in `docs/BUGS.md` and fix it with a test that stops it returning.
- [ ] **D** After week one: record the release in `TRACKER.md`, send the owner the timesheet text if asked.

**Done when:** the whole team makes their estimates in the live system and the owner has signed the acceptance sheet.
