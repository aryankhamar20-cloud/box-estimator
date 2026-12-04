# Box Estimator — deploy plan (runbook for the real architecture)

> **Note 2026-12-04: historical.** This was the first-installation plan; its "not yet run" status is out of date because the site is live. For deploy, rollback and certificate work today use [RUNBOOK.md](RUNBOOK.md).

**Status: FINAL TEXT, NOT YET RUN (refreshed 2026-10-16, Phase 3 wave C, step S14).** No SSH, no upload, no DNS change and no Supabase call has been made while writing it. Every server step is marked **needs owner OK**: it is named in one line, the owner says "ok", then it is run (by the owner, or by Claude from the dev PC using the SSH key already on the server). The tick-box version with the checks is [GO_LIVE_CHECKLIST.md](GO_LIVE_CHECKLIST.md); this file holds the commands.

## Architecture (what is being deployed)

```
browser ──https──▶ nginx (aaPanel, 161.97.144.95) ──┬─ static files: index.html, css/, js/, config.js   /www/wwwroot/estimator.mysolarhome.net/
                                                     └─ /api/*  ──fastcgi──▶ PHP-FPM 8.2 ──▶ api/index.php (router) ──https──▶ Supabase (schema estimator)
                                                                  config + keys: /www/estimator/estimator-config.php   (outside the web root)
```

* The page is plain HTML/CSS/JS. `config.js` says `window.ESTIMATOR_API = '/api'` (same origin; the session cookie is `estimator_session`, HttpOnly, Secure, SameSite=Lax, host-only).
* The browser never holds a Supabase key or token. PHP signs in to Supabase with the person's own password, keeps the tokens in its session file (`/www/estimator/sessions`), and calls Supabase with that person's token, so Row Level Security stays in force. The service key is used for three jobs only (create/reset a login, sign-in audit event, sign-in throttle).
* Sessions end after **12 hours** in any case and after **120 minutes without a request** (`SESSION_MAX_HOURS`, `SESSION_IDLE_MINUTES` in the config file). A temporary or reset password forces a new password at the next sign-in (`must_change_password`).
* The database is the MySolar 360 Supabase project, **schema `estimator` only** (additive; nothing in `public`, `catalog` or `auth` is changed).

Files this runbook uses (all in this repo):

| File | Purpose |
|---|---|
| `deploy/nginx/estimator.mysolarhome.net.bootstrap-80.conf` | Step S4 vhost (port 80 only) so the certificate can be issued |
| `deploy/nginx/estimator.mysolarhome.net.conf` | Full vhost: HTTP→HTTPS, cache rules, deny rules, `/api/` to PHP-FPM, body limits (1m, 8m for the two upload routes) |
| `deploy/nginx/snippets/estimator-security-headers.conf` | Security headers, enforced interim CSP (with the hash of the theme script), HSTS without includeSubDomains |
| `deploy/nginx/snippets/estimator-php.conf` | Hands every `/api/*` request to `api/index.php` (fastcgi, `ESTIMATOR_CONFIG`) |
| `deploy/aapanel/estimator.user.ini` | PHP options for this site only: open_basedir, session folder, upload sizes (6M / 7M), `gc_maxlifetime` |
| `estimator-config.php.example` | **Documentation only** (placeholders): the owner writes the real file on the server; never uploaded, never in `dist/` |
| `tools/nginx-lint.js` | Checks the nginx text without nginx (`node tools/nginx-lint.js`): braces, required and forbidden directives, CSP hash |
| `tools/build-release.js`, `tools/deploy_estimator.sh` | Build `dist/` (static files + `api/*.php`, no tests, no config) and deploy it (backup, upload, smoke check, rollback). Dry-run by default |
| `db/migrations/*.sql`, `db/bootstrap/first_admin.sql`, `docs/PHASE3_OWNER_STEPS.md` | The database side, run by the owner in the Supabase SQL editor |
| `docs/UAT_SCRIPT.md`, `docs/GO_LIVE_CHECKLIST.md`, `docs/STAFF_GUIDE.md`, `docs/HANDOVER.md`, `docs/CSP_AND_HEADERS.md` | Acceptance, go-live, staff, handover, header reasons |

---

## 0. Rules for the whole runbook

1. **Backup before every change** on the server (patterns in section 8). If a backup step fails, stop.
2. **`nginx -t` before every reload; reload, never restart.** A reload keeps the other sites running; a failed `-t` means nothing changed. A restart or stop would take `sales`, `wap` and `server` down for everyone.
3. **One server action at a time**, named in one line, owner says "ok". The owner may give a one-time OK for a whole section (for example "S2 to S6 are ok") — it is then written in `TRACKER.md` with the date.
4. **No password, key or token in chat, in the repo or in a screenshot.** The Estimator's config file (Phase 3) is typed or pasted by the owner into the file on the server; Claude never sees it.
5. Nothing is deployed from a branch other than `main`, and never while the checks fail.
6. **Do not touch** the things in section 7.

---

## 1. Values that must be confirmed on the live server (not guessed)

Every value below was **copied from the MySolar 360 repo or from notes**, not measured. Confirm each with the read-only command shown (step S0 runs them all in one go). Anything that differs is changed in the files *before* they are installed, then `node tools/nginx-lint.js` is run again.

| # | Value in the files | Where it is used | How to confirm (read-only, on the server) |
|---|---|---|---|
| 1 | Server `161.97.144.95`, login `root@161.97.144.95` with this PC's key | `tools/deploy_estimator.sh` (`HOST`) | `ssh -o BatchMode=yes root@161.97.144.95 hostname` → `vmi1505685` |
| 2 | Final sub-domain name `estimator.mysolarhome.net` | vhost, script, DNS, every doc | Owner/client decision |
| 3 | Site folder `/www/wwwroot/estimator.mysolarhome.net` | vhost `root`, script `SITE` | `ls -ld /www/wwwroot/*` (same parent as `sales.mysolarhome.net`) |
| 4 | Owner of site files `www:www` | script `FILE_OWNER` | `stat -c '%U:%G %a' /www/wwwroot/sales.mysolarhome.net` |
| 5 | nginx vhost folder `/www/server/panel/vhost/nginx/` | install path | `ls /www/server/panel/vhost/nginx/` shows `sales.mysolarhome.net.conf` |
| 6 | nginx binary `/www/server/nginx/sbin/nginx` and conf folder `/www/server/nginx/conf/` (snippet folder `snippets/` does not exist yet) | `-t`, reload, the two snippet includes | `ls /www/server/nginx/sbin/nginx /www/server/nginx/conf/` |
| 7 | `listen 443 ssl http2;` and whether the sales vhost also has IPv6 `listen [::]:…` lines | vhost `listen` | `grep -n listen /www/server/panel/vhost/nginx/sales.mysolarhome.net.conf` |
| 8 | PHP 8.2 socket `/tmp/php-cgi-82.sock` | snippet `estimator-php.conf` (`fastcgi_pass`) | `ls -l /tmp/php-cgi-*.sock`; `grep fastcgi_pass` in the sales vhost |
| 9 | Certificate folder `/www/server/panel/vhost/cert/<domain>/{fullchain,privkey}.pem` | vhost `ssl_certificate*`, `acme.sh --install-cert` | `grep ssl_certificate /www/server/panel/vhost/nginx/sales.mysolarhome.net.conf`; `ls /www/server/panel/vhost/cert/` |
| 10 | acme.sh installed for root at `~/.acme.sh/acme.sh`, with a renew cron | S5 | `~/.acme.sh/acme.sh --list`; `crontab -l \| grep acme` |
| 11 | Log folder `/www/wwwlogs/` | vhost `access_log`, `error_log` | `ls -ld /www/wwwlogs` |
| 12 | The map variable name `$estimator_cache_control` is unused | vhost top | `grep -rn estimator_cache_control /www/server/panel/vhost/nginx/` → nothing (the sales vhost owns `$mysolar_cache_control`; a duplicate name makes `nginx -t` fail) |
| 13 | Brotli module compiled in? (lines are commented out) | vhost | `/www/server/nginx/sbin/nginx -V 2>&1 \| grep -io brotli` |
| 14 | Backup folder `/root` and the pattern `mysolar-site-backup-*.tar.gz` used by sales | script `BACKUP_DIR` | `ls -1t /root/mysolar-site-backup-* \| head -3` |
| 15 | Free disk space for backups, logs and session files | S1 | `df -h /root /www` |
| 16 | Body sizes: `client_max_body_size` 1m, 8m only for `/api/settings/logo` and `/api/customers/<id>/documents`; PHP `upload_max_filesize 6M`, `post_max_size 7M` (logo ≤ 1 MB, documents ≤ 5 MB) | vhost, `.user.ini` | Ask the client whether a customer document may exceed 5 MB; if yes, raise all three together |
| 17 | Config file `/www/estimator/estimator-config.php`; the API reads its path from the environment variable **`ESTIMATOR_CONFIG`** (set by `fastcgi_param` in `estimator-php.conf`) | snippet, `.user.ini` `open_basedir` | Decided; confirm the folder name is free: `ls -ld /www/estimator` → not found |
| 18 | PHP 8.2 has the extensions the API uses: `curl`, `mbstring`, `json`, `fileinfo`, `gd` (logo/photo checks) and `session` | `api/` | `php82 -m` or aaPanel → PHP 8.2 → Extensions (read only); the PHP-FPM version really is 8.2: `ls /www/server/php/` |
| 19 | The CSP is the enforced stage-2 policy (no `unsafe-eval`; `script-src-attr 'unsafe-inline'` kept by the CEO decision while inline handlers exist) | snippet | `node tools/nginx-lint.js` (also compares the hash of the inline theme script with `index.html`) |
| 20 | DNS zone of `mysolarhome.net` is managed at Hostinger | section 3 | `nslookup -type=NS mysolarhome.net` |
| 21 | Let's Encrypt is allowed by any CAA record | S5 | `nslookup -type=CAA mysolarhome.net` → no record, or one that lists `letsencrypt.org` |
| 22 | PHP-FPM user is `www` (reads the config file through the group, writes sessions) | chown/chmod in S2/S7 | `ps aux \| grep php-fpm \| head -3`; same as 4 |
| 23 | nginx talks to the browser directly (no proxy in front), so `REMOTE_ADDR` is the real client address for the sign-in throttle | `api/routes/auth.php` | Compare `$remote_addr` in the access log with your own IP; never add `real_ip` / `X-Forwarded-For` trust |

---

## 2. Who does what

| Who | Does |
|---|---|
| **Owner** | Adds the DNS A record (section 3). Says "ok" for each server action. Signs in on the live site himself for UAT. Types/pastes any secret (Phase 3 config file) directly on the server. Decides the final sub-domain name. Rotates passwords at the very end. |
| **Claude (dev PC, with the owner's OK)** | Builds the release, runs `deploy_estimator.sh`, runs the server commands in S0–S9 over SSH (key already on the server), reports the output, updates `TRACKER.md` / `STATUS`. Never opens or prints a secret file. |
| **Client (MY SOLAR)** | Confirms the sub-domain name; supplies real data (Phase 5); walks `docs/UAT_SCRIPT.md`; names who gets which role. |

---

## 3. Step D1 — DNS A record (owner / client task)

**Goal:** `estimator.mysolarhome.net` → `161.97.144.95`. Adds one record; changes nothing else.

### The Hostinger question, honestly
The Estimator runs on the **client's Contabo server**, not on a Hostinger hosting plan. Hostinger only matters if **the DNS zone of `mysolarhome.net` is managed in Hostinger hPanel** — our notes say it is (the same A records for `sales`, `catalog`, `wap`, `server` were added there), but that is a note, not a measurement. Check first, from any PC:

```
nslookup -type=NS mysolarhome.net
```

* If the name servers are Hostinger's (for example `ns1.dns-parking.com` and `ns2.dns-parking.com`), the record is added in hPanel — the **only Hostinger step in the whole project**.
* If they are somebody else's (Contabo, Cloudflare, GoDaddy…), the same record is added **there**, and this section's click path does not apply. Tell Claude what `nslookup` printed.

### Click path in hPanel (the owner does this)
Menu labels change from time to time; the idea stays the same.

1. Sign in at **hpanel.hostinger.com**.
2. **Domains** → find **mysolarhome.net** → **Manage**.
3. Open **DNS / Nameservers** → tab **DNS records** (older hPanel: **DNS Zone Editor**).
4. First **look** at the existing list. There must be **no** record named `estimator` yet (an A and a CNAME with the same name cannot coexist), and no wildcard `*` record that would answer for it. Do **not** edit or delete any other record (`sales`, `catalog`, `wap`, `server`, `@`, `www`, mail).
5. In the **Add record** form:
   * **Type:** `A`
   * **Name:** `estimator`
   * **Points to:** `161.97.144.95`
   * **TTL:** `300`
6. Press **Add record** (Save).

### Verify (anyone, a few minutes later)
```
nslookup estimator.mysolarhome.net
nslookup estimator.mysolarhome.net 8.8.8.8
nslookup estimator.mysolarhome.net 1.1.1.1
```
Each must answer `Address: 161.97.144.95`. Until all three agree, **do not start S5** (the certificate check would fail and count against Let's Encrypt's rate limits). A name that was looked up *before* the record existed can stay "not found" in some resolvers for up to an hour; that is normal.

Also read: `nslookup -type=CAA mysolarhome.net` — "no record" is fine; if CAA records exist they must allow `letsencrypt.org`.

**Rollback:** delete the `estimator` record in the same screen.

---

## 4. Server steps (in order)

All commands run **on the server as root** unless the line says "dev PC". `NGINX=/www/server/nginx/sbin/nginx` and `STAMP=$(date +%Y%m%d-%H%M%S)` are set first in each SSH session. Replace nothing silently: if a confirm-value from section 1 turned out different, change the file first, run `node tools/nginx-lint.js` and the tests, commit, then run.

The order matters: **the database before the API, the API config before the first release, the headers last**. The summary:

| Step | What | Who |
|---|---|---|
| D1 | DNS A record | owner |
| S0 | read-only look | D |
| S1 | back up the nginx configuration | D |
| S2 | create the folders (site, snippets, config + sessions) | D |
| S3 | DNS visible from the server? | D |
| S4 | bootstrap vhost (port 80) | D |
| S5 | certificate | D |
| S6 | database: the SQL files, exposed schema, first admin, sign-ups off | **owner** |
| S7 | config file (keys, typed by the owner) + `.user.ini` | **owner** + D |
| S8 | full vhost + snippets, `nginx -t`, reload | D |
| S9 | first release (dry run, then real) and the script's smoke check | D |
| S10 | browser check with the console open (CSP), sign-in, forced password change, session end | D + owner |
| S11 | HSTS ramp and post-deploy checks | D, over weeks |

### S0 — Look first, change nothing — **needs owner OK** (read-only)
```bash
ssh -o BatchMode=yes root@161.97.144.95
NGINX=/www/server/nginx/sbin/nginx
hostname; date
ls -la /www/server/panel/vhost/nginx/
grep -nE "listen|server_name|ssl_certificate|fastcgi_pass|^\s*root|access_log|include|map " /www/server/panel/vhost/nginx/sales.mysolarhome.net.conf
ls -l /tmp/php-cgi-*.sock; ls /www/server/php/
$NGINX -V 2>&1 | tr ' ' '\n' | grep -iE '^nginx/|brotli|http_v2'
$NGINX -t
grep -rln estimator /www/server/panel/vhost/nginx/ || echo "no estimator config yet (good)"
ls -ld /www/estimator 2>&1 | head -1          # must not exist yet
ls -la /www/server/panel/vhost/cert/ | head
~/.acme.sh/acme.sh --list; crontab -l | grep -i acme
stat -c '%U:%G %a %n' /www/wwwroot/*
ls -ld /www/wwwlogs; df -h /root /www
ls -1t /root/mysolar-site-backup-* 2>/dev/null | head -3
ps aux | grep -E 'php-fpm' | head -3
pm2 list                      # read-only; never run another pm2 command
```
**Check:** every row of section 1 is now either confirmed or corrected. `nginx -t` must say "syntax is ok" *before* we add anything; if it does not, stop: something is already wrong.

### S1 — Back up the nginx configuration — **needs owner OK**
```bash
STAMP=$(date +%Y%m%d-%H%M%S)
tar -czf /root/nginx-config-backup-$STAMP.tar.gz /www/server/panel/vhost/nginx /www/server/nginx/conf
tar -tzf /root/nginx-config-backup-$STAMP.tar.gz | head -3
```
**Check:** the archive lists files. Keep the name; it is the undo for S4 and S8.

### S2 — Create the folders — **needs owner OK**
```bash
mkdir -p /www/wwwroot/estimator.mysolarhome.net
chown www:www /www/wwwroot/estimator.mysolarhome.net
mkdir -p /www/server/nginx/conf/snippets
mkdir -p /www/estimator/sessions
chown root:www /www/estimator && chmod 750 /www/estimator          # the config file's folder: www may enter, not list or write
chown www:www /www/estimator/sessions && chmod 700 /www/estimator/sessions   # PHP session files (they hold the Supabase tokens)
ls -ld /www/wwwroot/estimator.mysolarhome.net /www/server/nginx/conf/snippets /www/estimator /www/estimator/sessions
```
Do **not** use aaPanel's "Add site" button for this domain: it writes its own vhost that conflicts with ours. The sales site was made the same way (over SSH).

### S3 — Is DNS visible from the server? (read-only) — **needs owner OK**
```bash
getent hosts estimator.mysolarhome.net
dig +short estimator.mysolarhome.net @1.1.1.1      # if dig exists
```
**Check:** `161.97.144.95`. If not, go back to section 3.

### S4 — Install the port-80 bootstrap vhost, test, reload — **needs owner OK**
From the dev PC (copies one file; refuses to overwrite):
```bash
ssh root@161.97.144.95 'test ! -e /www/server/panel/vhost/nginx/estimator.mysolarhome.net.conf && echo free'
scp deploy/nginx/estimator.mysolarhome.net.bootstrap-80.conf root@161.97.144.95:/www/server/panel/vhost/nginx/estimator.mysolarhome.net.conf
```
On the server:
```bash
$NGINX -t && $NGINX -s reload
curl -i http://estimator.mysolarhome.net/        # 200, "Box Estimator - being set up."
```
**Check:** `nginx -t` ok; the curl answers 200 from this vhost; `curl -sI http://sales.mysolarhome.net/` still answers as before.
**If `nginx -t` fails:** `rm /www/server/panel/vhost/nginx/estimator.mysolarhome.net.conf`, run `$NGINX -t` again, tell the owner, stop.

### S5 — Issue the certificate with acme.sh — **needs owner OK**
Optional dry run against Let's Encrypt staging (no rate-limit cost):
```bash
~/.acme.sh/acme.sh --issue --staging -d estimator.mysolarhome.net -w /www/wwwroot/estimator.mysolarhome.net
```
Real certificate (add `--force` only if staging was run first):
```bash
~/.acme.sh/acme.sh --issue --server letsencrypt -d estimator.mysolarhome.net -w /www/wwwroot/estimator.mysolarhome.net --force
mkdir -p /www/server/panel/vhost/cert/estimator.mysolarhome.net
~/.acme.sh/acme.sh --install-cert -d estimator.mysolarhome.net \
  --key-file       /www/server/panel/vhost/cert/estimator.mysolarhome.net/privkey.pem \
  --fullchain-file /www/server/panel/vhost/cert/estimator.mysolarhome.net/fullchain.pem \
  --reloadcmd      "/www/server/nginx/sbin/nginx -t && /www/server/nginx/sbin/nginx -s reload"
chmod 600 /www/server/panel/vhost/cert/estimator.mysolarhome.net/privkey.pem
ls -l /www/server/panel/vhost/cert/estimator.mysolarhome.net/
~/.acme.sh/acme.sh --list | grep estimator
```
**Check:** both `.pem` files exist; `acme.sh --list` shows the domain with a renew date about 60 days away; the existing renew cron (S0) covers it. Nothing else in `~/.acme.sh` changes.

### S6 — The database (the owner, in the Supabase SQL editor) — **needs owner OK**
Details and click path: [PHASE3_OWNER_STEPS.md](PHASE3_OWNER_STEPS.md). Nobody but the owner runs SQL on the live project; agents never open the keys.
1. Backup first (Dashboard → Database → Backups, or the last green nightly run of the 360 backup). The nightly backup does not yet include schema `estimator`: extend it **before real data goes in** ([PHASE3_BACKUP_NOTE.md](PHASE3_BACKUP_NOTE.md)).
2. Run every file of `db/migrations/` in filename order, one at a time, "Success. No rows returned" each — **including the migration that adds `estimator.profiles.must_change_password`, `estimator.set_must_change_password(...)` and `estimator.clear_must_change_password()`**. The API of this release selects that column at every sign-in; without it, sign-in answers a server error. So the SQL always goes **before** this API.
3. Project Settings → Data API → Exposed schemas: **add** `estimator`, keep the others.
4. Run `db/bootstrap/first_admin.sql` (your own e-mail and the first company name).
5. Authentication → sign-ups **off** (people are added in the app by an administrator).
6. Run the `db/tests/` files (each ends in PASS and rolls back).
**Check:** the Storage bucket `estimator-files` is **Private**; the RLS check query of `db/README.md` shows no table without RLS and nothing readable by `anon`.

### S7 — The config file and the PHP options — **needs owner OK**
1. **The owner** creates `/www/estimator/estimator-config.php`, typing or pasting the values himself (Claude never opens, prints or edits it). Start from `estimator-config.php.example` (copy it by hand to the server; it holds placeholders only). Keys: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_KEY`, `APP_ENV` = `production`; optional `SESSION_IDLE_MINUTES` (default 120), `SESSION_MAX_HOURS` (default 12), `USE_V_CUSTOMERS` = `1` once `estimator.v_customers` exists.
   ```bash
   chown root:www /www/estimator/estimator-config.php && chmod 640 /www/estimator/estimator-config.php
   ls -l /www/estimator/
   ```
   **Check (permissions only, never the contents):** `-rw-r----- root www`, folder `drwxr-x--- root www`. It must **not** be under `/www/wwwroot/`.
2. Install `deploy/aapanel/estimator.user.ini` as `/www/wwwroot/estimator.mysolarhome.net/.user.ini` (`chown www:www`, 644). aaPanel reads it within a few minutes.
3. Never put the keys in nginx, in `.user.ini`, in the repository or in a chat. If a key was ever pasted anywhere, rotate it in Supabase (Project Settings → API) and update the file.

### S8 — Install the full vhost and the two snippets, test, reload — **needs owner OK**
Before copying anything, on the dev PC: `node tools/nginx-lint.js` → `nginx-lint: ok`.
```bash
scp deploy/nginx/snippets/estimator-security-headers.conf deploy/nginx/snippets/estimator-php.conf root@161.97.144.95:/www/server/nginx/conf/snippets/
scp deploy/nginx/estimator.mysolarhome.net.conf root@161.97.144.95:/root/estimator-vhost-new.conf
```
On the server:
```bash
STAMP=$(date +%Y%m%d-%H%M%S)
cp /www/server/panel/vhost/nginx/estimator.mysolarhome.net.conf /root/estimator-vhost-bootstrap-$STAMP.conf.bak   # NOT inside the vhost folder
cp /root/estimator-vhost-new.conf /www/server/panel/vhost/nginx/estimator.mysolarhome.net.conf
$NGINX -t
```
* `-t` ok → `$NGINX -s reload`.
* `-t` fails → `cp /root/estimator-vhost-bootstrap-$STAMP.conf.bak /www/server/panel/vhost/nginx/estimator.mysolarhome.net.conf`; `$NGINX -t`; stop and report the message (most likely a value from section 1: a duplicate map name, a missing snippet, a `brotli` line, `http2`).

**Check:**
```bash
curl -sI http://estimator.mysolarhome.net/ | head -3      # 301 to https
curl -sI https://estimator.mysolarhome.net/ | head -20    # 404 until the first release (empty folder): the TLS answer and the headers are what matter
echo | openssl s_client -connect estimator.mysolarhome.net:443 -servername estimator.mysolarhome.net 2>/dev/null | openssl x509 -noout -subject -dates
curl -sI https://sales.mysolarhome.net/ | head -3         # unchanged
```

### S9 — First release — **needs owner OK** (dev PC)
```bash
git checkout main && git status           # clean
bash tools/deploy_estimator.sh --dry-run  # read the plan and the build output
bash tools/deploy_estimator.sh --yes-really-deploy
```
The script: runs the checks (handlers, every JS test, builder self-test, `nginx-lint`, key scanner, `php -l`), builds `dist/` (static files, `config.js` = `/api`, `api/*.php`; no tests, no config file), **refuses** if `dev-seed` or a localhost seed hook is in the release, backs up the live folder (`/root/estimator-site-backup-<stamp>.tar.gz`), uploads (`index.html` last), removes stale files, then runs the **live smoke check**:

* `/` → 200 with the release id; `/version.json`; every css/js file with its `?v=` and `config.js` byte-identical to the release
* 404/403 for `/js/dev-seed.js`, `/.release/`, `/.git/`, `/db/`, `/tools/`, `/tests/`, `/docs/`, `/deploy/`, `/estimator-config.php` (+ `.example`), `/api/lib/Session.php`, `/api/routes/auth.php`, `/.user.ini`
* the 7 security headers present; CSP without `unsafe-eval`; HSTS without `includeSubDomains`; no nginx version; html `no-cache`; `?v=` assets `immutable`; http → 301
* `/api/auth/me` → **401 JSON** `{error}` with `Cache-Control: no-store` and exactly one `nosniff`; `POST /api/auth/login` without `X-Requested-With` refused; `/api/no-such-route` → JSON 404 from PHP

A **file** failure restores the backup by itself. A **server-config** failure (headers, PHP, 503 "not connected to its database") keeps the files, prints what to fix and exits 1: restoring files would not help. It prints the undo command.

### S10 — Browser check with the console open — **needs owner OK**
In the built-in browser (or the owner's):
1. Open `https://estimator.mysolarhome.net/`: the login screen; **console: no "Refused to …" CSP lines**, no errors.
2. Sign in as the first admin; walk all screens once (Dashboard, New Estimate, Quotations, Customers, Invoicing, Purchase, Price Matrix, Products & BOMs, Price List, Users, Companies, Company Profile, Settings) and print one quote and one price list (the print popups), open a customer document, upload a logo: **no CSP violation** on any of it. A violation is a finding; the instant rollback is in the snippet (swap the header name to `Content-Security-Policy-Report-Only`, `nginx -t`, reload).
3. Users → Add User with a temporary password → sign in as that person in a private window: the **"Choose a new password"** screen appears and nothing else works until it is done; afterwards the app opens. Sign in as a `user`: no Company Profile entry, no cost price anywhere.
4. Session clocks (optional, once): leave a signed-in tab idle past `SESSION_IDLE_MINUTES` (or set it to 5 in the config file for the test and put it back) → the next click shows "Your session has ended. Please sign in again."
5. Write the release id, commit and backup name in `TRACKER.md`.

### S11 — HSTS ramp and post-deploy checks — **needs owner OK for each bump**
* `tail -n 20 /www/wwwlogs/estimator.mysolarhome.net.error.log` and the PHP error log: no errors. `curl -sI` of `sales`, `wap`, `server` answers as in S0. `pm2 list` unchanged. `~/.acme.sh/acme.sh --list` shows the certificate.
* HSTS starts at `max-age=300` (in the snippet). Bump to `86400`, then `604800`, then `31536000`, **each only after a week without certificate or redirect problems on every hostname**: edit the one line in `/www/server/nginx/conf/snippets/estimator-security-headers.conf` (and in the repo copy), `nginx -t`, reload. **Never** add `includeSubDomains` (the client's `wap` and `server` sub-domains) or `preload`; `tools/nginx-lint.js` and the smoke check both fail on them.

---

## 5. Normal release after the first one

```bash
node tools/check-handlers.js                    # and the tests, all green
git checkout main && git status                 # clean
bash tools/deploy_estimator.sh --dry-run
bash tools/deploy_estimator.sh --yes-really-deploy      # each release needs the owner's OK
```
Database changes come **first**: the owner runs new files from `db/migrations/` in the Supabase SQL editor in filename order, after a backup, and only then is the code deployed (a new API may select a column the old schema lacks). Do not roll the code back past a migration that has no undo once real data exists. A change to the nginx files is a separate step (S8 again, with `nginx -t`).
Open PHP sessions survive a release (they live in `/www/estimator/sessions`); a deploy never touches that folder, the config file or `.user.ini`.

---

## 6. Rollback

| What went wrong | Undo | Time |
|---|---|---|
| New release is bad (a file failure of the smoke test → the script already did this) | `bash tools/deploy_estimator.sh --rollback --yes-really-deploy` (newest backup) or `--rollback <STAMP>`. The state before the rollback is kept as `/root/estimator-site-prerollback-<stamp>.tar.gz`. | < 1 min |
| Sign-in fails everywhere with a server error after a release | Almost always the SQL was not run before the API (missing column/function): run the missing migration (S6) — or roll the release back as above | 2 min |
| Full vhost or snippet breaks things (`nginx -t` passes but behaviour is wrong) | `cp /root/estimator-vhost-bootstrap-<stamp>.conf.bak /www/server/panel/vhost/nginx/estimator.mysolarhome.net.conf && $NGINX -t && $NGINX -s reload`, or remove the file entirely (the site disappears, nothing else changes) | 1 min |
| A screen is blocked by the CSP | In the headers snippet change `Content-Security-Policy` to `Content-Security-Policy-Report-Only`, `$NGINX -t && $NGINX -s reload`; fix the cause; switch back | 1 min |
| Everybody is signed out / strange session errors | `ls /www/estimator/sessions` writable by `www`? `df -h`. Deleting the files in that folder signs everybody out, nothing else | 1 min |
| nginx configuration damaged | Restore **only the one file** that changed from `/root/nginx-config-backup-<stamp>.tar.gz` (`tar -xzf … -C / <path-without-leading-slash>`), `-t`, reload. Do not unpack the whole archive over the live folder. | 2 min |
| Certificate wrong | `~/.acme.sh/acme.sh --remove -d estimator.mysolarhome.net`, delete `/www/server/panel/vhost/cert/estimator.mysolarhome.net/`, put the bootstrap vhost back | 2 min |
| The database side | `db/rollback/` (newest first; `drop_estimator_all.sql` removes the whole schema — only before real data exists, or after a backup) — owner only | 5 min |
| Decide not to proceed at all | Remove the vhost file, `-t`, reload; delete the A record in hPanel; `rm -rf` of the site folder only after a final backup; `/www/estimator/` only after the owner has saved the config | 5 min |

After any rollback, run the "other sites unchanged" checks of S11.

---

## 7. What NOT to touch

* `wap.mysolarhome.net` (Waziper/Stackpost, PHP) — vhost, folder, database, PHP version.
* `server.mysolarhome.net` (Node, pm2 process `app`, `/root/wa_server`) — never `pm2 restart/stop/delete/save/startup`, never edit its folder or its nginx proxy block. `pm2 list` is the only pm2 command allowed.
* `sales.mysolarhome.net` and `catalog.mysolarhome.net` vhosts, folders, `/www/mysolar/`, their certificates, **their config files and sessions**.
* aaPanel itself (no reinstall, no "Add site" for our domain, no panel updates, no `bt` repair commands that regenerate vhost files), the PHP 8.2 pool settings (per-site options go in `.user.ini`), `nginx.conf` (global), firewall, SSH config, cron entries other than acme.sh's own.
* DNS records other than the one new `estimator` A record.
* The Supabase project: schemas `public`, `catalog`, `auth`, the bucket `catalog-images`, other apps' edge functions, the Exposed-schemas list except **adding** `estimator`.
* Any file named `*config*.php`, `.env`, `*.pem`/`*.key` — Claude does not open them.
* HSTS `includeSubDomains` / `preload`, `real_ip` / `X-Forwarded-For` trust, `alias`, `autoindex on` in any nginx file (the linter refuses them).

---

## 8. Backup file patterns (all on the server, in `/root`)

| Pattern | Made by | Keeps |
|---|---|---|
| `/root/estimator-site-backup-YYYYMMDD-HHMMSS.tar.gz` | every deploy, before the upload | newest 10 |
| `/root/estimator-site-prerollback-YYYYMMDD-HHMMSS.tar.gz` | every rollback, before restoring | manual cleanup |
| `/root/nginx-config-backup-YYYYMMDD-HHMMSS.tar.gz` | S1 | manual cleanup |
| `/root/estimator-vhost-bootstrap-YYYYMMDD-HHMMSS.conf.bak` | S6 | manual cleanup |
| (sales, for comparison) `/root/mysolar-site-backup-*.tar.gz` | `deploy_live.sh` | newest 10 |

A backup of the site folder excludes `.user.ini` and `.well-known/`. The site folder holds no data of its own (data lives in Supabase from Phase 3), so these backups only protect the files. Database backups: see `docs/HANDOVER.md` section 4.

---

## 9. What is created on the server (everything this plan adds)

| What | Path | Owner : mode | Created in | Removed by rollback? |
|---|---|---|---|---|
| Site folder (static files + `api/`) | `/www/wwwroot/estimator.mysolarhome.net/` | `www:www`, 755 dirs / 644 files | S2, filled by S9 | backup restore / `rm -rf` after a final backup |
| Per-site PHP options | `/www/wwwroot/estimator.mysolarhome.net/.user.ini` | `www:www`, 644 | S7 | yes (delete the file) |
| Release bookkeeping | `…/.release/MANIFEST.txt`, `version.json` | `www:www` | S9 | with the folder |
| Config folder | `/www/estimator/` | `root:www`, 750 | S2 | **no** (holds the keys: owner decides) |
| **Config file (keys)** | `/www/estimator/estimator-config.php` | `root:www`, **640** | S7, by the owner | no |
| PHP session files (hold Supabase tokens) | `/www/estimator/sessions/` | `www:www`, 700 | S2 | files may be deleted (signs everybody out) |
| nginx vhost | `/www/server/panel/vhost/nginx/estimator.mysolarhome.net.conf` | root | S4 (bootstrap), S8 (full) | yes |
| nginx snippets | `/www/server/nginx/conf/snippets/estimator-security-headers.conf`, `estimator-php.conf` | root | S8 | yes |
| Certificate | `/www/server/panel/vhost/cert/estimator.mysolarhome.net/{fullchain,privkey}.pem` | root, key 600 | S5 | yes (`acme.sh --remove`) |
| Backups | `/root/estimator-site-backup-*.tar.gz` (10 kept), `…-prerollback-*`, `/root/nginx-config-backup-*`, `/root/estimator-vhost-*` | root | S1, S8, S9 | manual cleanup |
| nginx log files | `/www/wwwlogs/estimator.mysolarhome.net{,.error}.log` | nginx | S4/S8 | manual |

Nothing else on the server changes. In Supabase: schema `estimator` and the private bucket `estimator-files` (S6), nothing in other schemas.

---

## 10. Time and effort

DNS 2 minutes of work (plus waiting for propagation). Server steps S0–S5 about 45 minutes with the owner saying "ok" at each step; S6 (SQL) about 30 minutes; S7–S8 20 minutes; first release 5 minutes; S10 browser walk about an hour. HSTS ramp: 4 bumps over a month, 2 minutes each.
