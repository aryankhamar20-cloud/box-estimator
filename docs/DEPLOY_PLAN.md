# Box Estimator — Phase 4 deploy plan (runbook)

**Status: DRAFT, prepared 2026-10-14. Nothing in this file has been run.** No SSH, no upload, no DNS change, no Supabase call has been made while writing it. Every server step is marked **needs owner OK**: it is named in one line, the owner says "ok", then it is run (by the owner, or by Claude from the dev PC using the SSH key already on the server).

Files this runbook uses (all in this repo, all drafts):

| File | Purpose |
|---|---|
| `deploy/nginx/estimator.mysolarhome.net.bootstrap-80.conf` | Step 1 vhost (port 80 only) so the certificate can be issued |
| `deploy/nginx/estimator.mysolarhome.net.conf` | Full vhost (HTTPS, cache rules, `/api/` for Phase 3) |
| `deploy/nginx/snippets/estimator-security-headers.conf` | Security headers + interim CSP |
| `deploy/aapanel/estimator.user.ini` | PHP options for this site only (Phase 3) |
| `tools/build-release.js`, `tools/deploy_estimator.sh` | Build `dist/` and deploy it (backup, upload, smoke check, rollback) |
| `docs/UAT_SCRIPT.md`, `docs/GO_LIVE_CHECKLIST.md`, `docs/STAFF_GUIDE.md`, `docs/HANDOVER.md` | Acceptance, go-live, staff and handover documents |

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

Every value below was **copied from the MySolar 360 repo or from notes**, not measured. Confirm each with the read-only command shown (step S0 runs them all in one go). Anything that differs is changed in the draft files *before* they are installed.

| # | Value in the drafts | Where it is used | How to confirm (read-only, on the server) |
|---|---|---|---|
| 1 | Server `161.97.144.95`, login `root@161.97.144.95` with this PC's key | `tools/deploy_estimator.sh` (`HOST`) | `ssh -o BatchMode=yes root@161.97.144.95 hostname` → `vmi1505685` |
| 2 | Final sub-domain name `estimator.mysolarhome.net` ("name not final" in TRACKER) | vhost, script, DNS, every doc | Owner/client decision |
| 3 | Site folder `/www/wwwroot/estimator.mysolarhome.net` | vhost `root`, script `SITE` | `ls -ld /www/wwwroot/*` (same parent as `sales.mysolarhome.net`) |
| 4 | Owner of site files `www:www` | script `FILE_OWNER` | `stat -c '%U:%G %a' /www/wwwroot/sales.mysolarhome.net` |
| 5 | nginx vhost folder `/www/server/panel/vhost/nginx/` | install path | `ls /www/server/panel/vhost/nginx/` shows `sales.mysolarhome.net.conf` |
| 6 | nginx binary `/www/server/nginx/sbin/nginx` and conf folder `/www/server/nginx/conf/` (snippet folder `snippets/` does not exist yet) | `-t`, reload, snippet include | `ls /www/server/nginx/sbin/nginx /www/server/nginx/conf/` |
| 7 | `listen 443 ssl http2;` and whether the sales vhost also has IPv6 `listen [::]:…` lines | vhost `listen` | `grep -n listen /www/server/panel/vhost/nginx/sales.mysolarhome.net.conf` |
| 8 | PHP 8.2 socket `/tmp/php-cgi-82.sock` | vhost `fastcgi_pass` | `ls -l /tmp/php-cgi-*.sock`; `grep fastcgi_pass` in the sales vhost |
| 9 | Certificate folder `/www/server/panel/vhost/cert/<domain>/{fullchain,privkey}.pem` (the 360 repo's aaPanel file says so; the live sales vhost was made over SSH and may differ) | vhost `ssl_certificate*`, `acme.sh --install-cert` | `grep ssl_certificate /www/server/panel/vhost/nginx/sales.mysolarhome.net.conf`; `ls /www/server/panel/vhost/cert/` |
| 10 | acme.sh is installed for root at `~/.acme.sh/acme.sh`, with a renew cron | S5 | `~/.acme.sh/acme.sh --list`; `crontab -l \| grep acme` |
| 11 | Log folder `/www/wwwlogs/` | vhost `access_log`, `error_log` | `ls -ld /www/wwwlogs` |
| 12 | The map variable name `$estimator_cache_control` is unused | vhost top | `grep -rn estimator_cache_control /www/server/panel/vhost/nginx/` → nothing. (The sales vhost owns `$mysolar_cache_control`; a duplicate name makes `nginx -t` fail.) |
| 13 | Brotli module compiled in? (lines are commented out in the draft) | vhost | `/www/server/nginx/sbin/nginx -V 2>&1 \| grep -io brotli` |
| 14 | Backup folder `/root` and the pattern `mysolar-site-backup-*.tar.gz` used by sales | script `BACKUP_DIR` | `ls -1t /root/mysolar-site-backup-* \| head -3` |
| 15 | Free disk space for backups and logs | S1 | `df -h /root /www` |
| 16 | `client_max_body_size 12m`, PHP `upload_max_filesize 10M`, `post_max_size 12M` | vhost, `.user.ini` | Ask the client: biggest customer document / logo they will upload |
| 17 | Config file location `/www/estimator/estimator-config.php` and the name of the environment variable the Phase 3 API reads (`MYSOLAR_CONFIG` in the draft) | vhost `fastcgi_param`, `.user.ini` | Decided in Phase 3 when the API exists |
| 18 | API entry `api/index.php` + `api/lib/` layout, route `/api/auth/me` for the smoke test | vhost `/api/`, script `smoke()` | Decided in Phase 3 |
| 19 | Interim CSP allows `'unsafe-inline' 'unsafe-eval'` | snippet | `tools/build-release.js` prints a WARNING while `eval(` is in the code; delete `'unsafe-eval'` when the warning is gone |
| 20 | DNS zone of `mysolarhome.net` is managed at Hostinger | section 3 | `nslookup -type=NS mysolarhome.net` (see section 3) |
| 21 | Let's Encrypt is allowed by any CAA record | S5 | `nslookup -type=CAA mysolarhome.net` → no record, or one that lists `letsencrypt.org` |
| 22 | Which user/group the Estimator's PHP files may use (Phase 3) | chown | same as 4 |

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

All commands run **on the server as root** unless the line says "dev PC". `NGINX=/www/server/nginx/sbin/nginx` and `STAMP=$(date +%Y%m%d-%H%M%S)` are set first in each SSH session. Replace nothing silently: if a confirm-value from section 1 turned out different, change the draft file first, commit it, then run.

### S0 — Look first, change nothing — **needs owner OK** (read-only)
```bash
ssh -o BatchMode=yes root@161.97.144.95
NGINX=/www/server/nginx/sbin/nginx
hostname; date
ls -la /www/server/panel/vhost/nginx/
grep -nE "listen|server_name|ssl_certificate|fastcgi_pass|^\s*root|access_log|include|map " /www/server/panel/vhost/nginx/sales.mysolarhome.net.conf
ls -l /tmp/php-cgi-*.sock
$NGINX -V 2>&1 | tr ' ' '\n' | grep -iE '^nginx/|brotli|http_v2'
$NGINX -t
grep -rln estimator /www/server/panel/vhost/nginx/ || echo "no estimator config yet (good)"
ls -la /www/server/panel/vhost/cert/ | head
~/.acme.sh/acme.sh --list; crontab -l | grep -i acme
stat -c '%U:%G %a %n' /www/wwwroot/*
ls -ld /www/wwwlogs; df -h /root /www
ls -1t /root/mysolar-site-backup-* 2>/dev/null | head -3
pm2 list                      # read-only; never run another pm2 command
```
**Check:** every row of section 1 is now either confirmed or corrected. `nginx -t` must say "syntax is ok" *before* we add anything; if it does not, stop: something is already wrong.

### S1 — Back up the nginx configuration — **needs owner OK**
```bash
STAMP=$(date +%Y%m%d-%H%M%S)
tar -czf /root/nginx-config-backup-$STAMP.tar.gz /www/server/panel/vhost/nginx /www/server/nginx/conf
tar -tzf /root/nginx-config-backup-$STAMP.tar.gz | head -3
```
**Check:** the archive lists files. Keep the name; it is the undo for S3 and S6.

### S2 — Create the site folder and the snippet folder — **needs owner OK**
```bash
mkdir -p /www/wwwroot/estimator.mysolarhome.net
chown www:www /www/wwwroot/estimator.mysolarhome.net
mkdir -p /www/server/nginx/conf/snippets
ls -ld /www/wwwroot/estimator.mysolarhome.net /www/server/nginx/conf/snippets
```
(Phase 3 only: `mkdir -p /www/estimator/sessions` and the config file — see section 9.) Do **not** use aaPanel's "Add site" button for this domain: it writes its own vhost that conflicts with ours. The sales site was made the same way (over SSH).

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
**Check:** `nginx -t` ok; the curl answers 200 from this vhost; `curl -sI http://sales.mysolarhome.net/` still answers as before (it must not change).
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
**Check:** both `.pem` files exist; `acme.sh --list` shows the domain with a renew date about 60 days away; the existing renew cron (S0) covers it (acme.sh renews every domain it knows). Nothing else in `~/.acme.sh` changes.

### S6 — Install the full vhost and the headers snippet, test, reload — **needs owner OK**
From the dev PC:
```bash
scp deploy/nginx/snippets/estimator-security-headers.conf root@161.97.144.95:/www/server/nginx/conf/snippets/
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
curl -sI https://estimator.mysolarhome.net/ | head -12    # 404 or 403 until the first release (empty folder) — a TLS answer is what matters
echo | openssl s_client -connect estimator.mysolarhome.net:443 -servername estimator.mysolarhome.net 2>/dev/null | openssl x509 -noout -subject -dates
curl -sI https://sales.mysolarhome.net/ | head -3         # unchanged
```

### S7 — First release — **needs owner OK** (dev PC)
```bash
git checkout main && git status           # clean
bash tools/deploy_estimator.sh --dry-run  # read the plan and the build output
bash tools/deploy_estimator.sh --yes-really-deploy
```
The script: runs the checks, builds `dist/`, **refuses** if `dev-seed` or a localhost seed hook is in the release, backs up the live folder (`/root/estimator-site-backup-<stamp>.tar.gz`), uploads (`index.html` last), removes stale files, then smoke-tests the live site and **restores the backup by itself if the smoke test fails**. It prints the undo command.

### S8 — Smoke tests (also run by the script) 
Run from any PC (Git Bash):
```bash
curl -sI http://estimator.mysolarhome.net/            | head -2    # 301 -> https
curl -sI https://estimator.mysolarhome.net/           | grep -iE "^(HTTP|content-security|strict-transport|x-frame|x-content|cache-control)"
curl -s  https://estimator.mysolarhome.net/           | grep -o "<title>[^<]*"           # Box Estimator
curl -s  https://estimator.mysolarhome.net/version.json                                    # the release id just deployed
curl -sI "https://estimator.mysolarhome.net/js/app.js?v=<hash from index.html>" | grep -iE "^(HTTP|cache-control|content-encoding)"   # 200, immutable
curl -sI -H "Accept-Encoding: gzip" https://estimator.mysolarhome.net/js/app.js | grep -i content-encoding   # gzip
curl -sI https://estimator.mysolarhome.net/js/dev-seed.js        | head -1   # 404
curl -sI https://estimator.mysolarhome.net/.release/MANIFEST.txt | head -1   # 404
curl -sI https://estimator.mysolarhome.net/.git/config           | head -1   # 404
curl -sI https://estimator.mysolarhome.net/tools/deploy_estimator.sh | head -1   # 404
```
Then, in the browser (the owner or Claude in the built-in browser, read-only): open the site, the console shows **no errors**, all 9 screens open, no sample data is shown.

### S9 — Post-deploy checks
* `tail -n 20 /www/wwwlogs/estimator.mysolarhome.net.error.log` has no errors.
* `curl -sI` of `sales`, `wap` and `server` (HEAD only) answers as in S0.
* `pm2 list` — the `app` process is still `online` (read-only).
* `~/.acme.sh/acme.sh --list` shows the estimator certificate.
* Record in `TRACKER.md`: release id (from `version.json`), commit, backup file name, date.

---

## 5. Normal release after the first one

```bash
node tools/check-handlers.js                    # and the tests, all green
git checkout main && git status                 # clean
bash tools/deploy_estimator.sh --dry-run
bash tools/deploy_estimator.sh --yes-really-deploy      # each release needs the owner's OK
```
Database changes (Phase 3 onward) come **first**: the owner runs new files from `supabase/migrations/` in the Supabase SQL editor in filename order, after a backup, and only then is the code deployed. Do not roll the code back past a migration that has no undo once real data exists.

---

## 6. Rollback

| What went wrong | Undo | Time |
|---|---|---|
| New release is bad (smoke test failed → the script already did this) | `bash tools/deploy_estimator.sh --rollback --yes-really-deploy` (newest backup) or `--rollback <STAMP>`. The state before the rollback is kept as `/root/estimator-site-prerollback-<stamp>.tar.gz`. | < 1 min |
| Full vhost breaks things (nginx `-t` passes but behaviour is wrong) | `cp /root/estimator-vhost-bootstrap-<stamp>.conf.bak /www/server/panel/vhost/nginx/estimator.mysolarhome.net.conf && $NGINX -t && $NGINX -s reload`, or remove the file entirely (the site disappears, nothing else changes) | 1 min |
| nginx configuration damaged | Restore **only the one file** that changed from `/root/nginx-config-backup-<stamp>.tar.gz` (`tar -xzf … -C / <path-without-leading-slash>`), `-t`, reload. Do not unpack the whole archive over the live folder: it would undo changes made to other sites since. | 2 min |
| Certificate wrong | `~/.acme.sh/acme.sh --remove -d estimator.mysolarhome.net`, delete `/www/server/panel/vhost/cert/estimator.mysolarhome.net/`, put the bootstrap vhost back | 2 min |
| Decide not to proceed at all | Remove the vhost file, `-t`, reload; delete the A record in hPanel; `rm -rf` of the site folder only after a final backup | 5 min |

After any rollback, run the "other sites unchanged" checks of S9.

---

## 7. What NOT to touch

* `wap.mysolarhome.net` (Waziper/Stackpost, PHP) — vhost, folder, database, PHP version.
* `server.mysolarhome.net` (Node, pm2 process `app`, `/root/wa_server`) — never `pm2 restart/stop/delete/save/startup`, never edit its folder or its nginx proxy block. `pm2 list` is the only pm2 command allowed.
* `sales.mysolarhome.net` and `catalog.mysolarhome.net` vhosts, folders, `/www/mysolar/`, their certificates.
* aaPanel itself (no reinstall, no "Add site" for our domain, no panel updates, no `bt` repair commands that regenerate vhost files), the PHP 8.2 pool settings, `nginx.conf` (global), firewall, SSH config, cron entries other than acme.sh's own.
* DNS records other than the one new `estimator` A record.
* Any file named `*config*.php`, `.env`, `*.pem`/`*.key` — Claude does not open them.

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

## 9. Phase 3 add-on (when the PHP API exists) — **needs owner OK**

1. `mkdir -p /www/estimator/sessions && chown -R www:www /www/estimator && chmod 750 /www/estimator`.
2. Install `deploy/aapanel/estimator.user.ini` as `/www/wwwroot/estimator.mysolarhome.net/.user.ini` (`chown www:www`, 644).
3. **The owner** creates `/www/estimator/estimator-config.php` (outside the web root, `chmod 640`, owner `root`, group `www`) with the Supabase URL and keys, typing the values himself. Claude never opens or prints it. Keys: publishable key for the browser path only if the design needs it; the secret key stays in this file only.
4. PHP check: `ls -l /tmp/php-cgi-82.sock`; after the first API release `curl -s https://estimator.mysolarhome.net/api/auth/me` answers a JSON "please sign in" (401), never a PHP error or source text; `curl -sI https://estimator.mysolarhome.net/api/lib/Config.php` → 404.
5. Re-run S8 and the role checks of `docs/UAT_SCRIPT.md` (cost and margin hidden for the "user" role in the API answers, not only on screen).

---

## 10. Time and effort

DNS 2 minutes of work (plus waiting for propagation). Server steps S0–S9 about 45 minutes with the owner saying "ok" at each step. First release 5 minutes. Matches the Phase 4 estimate of 3–4 hours including the smoke tests and the write-up.
