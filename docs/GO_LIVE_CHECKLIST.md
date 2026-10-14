# Box Estimator — go-live checklist (Phase 4 deploy, Phase 5 real data, go live)

Adapted from MySolar 360's `GO_LIVE_CHECKLIST.md`. **DRAFT.** Do the steps **in this order**; each has a check; do not start the next step until the check passes. Tick the box and write the date. The detailed commands are in [DEPLOY_PLAN.md](DEPLOY_PLAN.md); the acceptance script is [UAT_SCRIPT.md](UAT_SCRIPT.md).

**Three rules for the whole checklist**

1. **No key or password ever goes into chat**, e-mail, a ticket or a screenshot — not even "just this once". Everything live is created fresh and stays in your password manager and in the config file on the server.
2. **Nothing is pushed or deployed without the owner's go-ahead.** Every action on the client's server is named in one line first, and the owner says "ok".
3. If a check fails, stop and ask. Do not work around it.

Who: **O** = owner (needs a login, an approval or a decision). **D** = developer, with the owner watching. **C** = client (MY SOLAR people).

---

## Before you start

- [ ] **D** All Phase 2 and Phase 3 work is merged into `main`, and these pass: `node tools/check-handlers.js`, every `tests/*.test.js`, `node tools/build-release.selftest.js`, `php -l` on `api/**/*.php`, the Phase 3 database/role tests. Show the command and its output.
- [ ] **D** `node tools/build-release.js` prints **no** "dev-seed / localhost hook" warning (the hook is deleted from `js/app.js`) and no `eval(` warning (or the interim CSP is accepted by the owner).
- [ ] **O** `TRACKER.md` has no open item marked "must fix before go-live".
- [ ] **C** The sub-domain name is confirmed (`estimator.mysolarhome.net`).

---

## Phase 4 — Deploy

### 1. DNS
- [ ] **O** hPanel → Domains → mysolarhome.net → DNS records → add **A** `estimator` → `161.97.144.95`, TTL 300 (DEPLOY_PLAN section 3).
- **Check:** `nslookup estimator.mysolarhome.net`, `… 8.8.8.8`, `… 1.1.1.1` all answer `161.97.144.95`.

### 2. Read-only look at the server (S0) and backups (S1)
- [ ] **O** OK for S0; **D** runs it; the confirm-table in DEPLOY_PLAN section 1 is filled in and the draft files are corrected.
- [ ] **D** S1: nginx configuration backup made; archive listed.

### 3. Folders, port-80 vhost, certificate (S2–S5)
- [ ] **O** OK; **D** creates the folders, installs the bootstrap vhost, `nginx -t`, reload.
- [ ] **D** `acme.sh` issues and installs the certificate; renew cron confirmed.
- **Check:** `http://estimator…` answers from our vhost; both `.pem` files exist; `sales` still answers as before.

### 4. Full vhost (S6)
- [ ] **O** OK; **D** installs the snippet and the full vhost, `nginx -t` **before** reload.
- **Check:** padlock with the right certificate; `curl -sI https://estimator.mysolarhome.net/` shows the security headers; `sales`, `wap`, `server` unchanged.

### 5. Supabase and API (Phase 3 items, only when the API exists)
- [ ] **O** New migration files run in the Supabase SQL editor, in filename order, after a backup. Row Level Security check query shows no table without RLS and nothing readable by `anon`.
- [ ] **O** First administrator created; sign-ups switched off.
- [ ] **O** Config file written **by the owner** on the server (`/www/estimator/estimator-config.php`, `APP_ENV` = `production`). Claude does not open it.
- **Check:** `curl -s https://estimator.mysolarhome.net/api/auth/me` → JSON "please sign in" (401), never a PHP error; `…/api/lib/Config.php` → 404.

### 6. First release (S7) and smoke test (S8)
- [ ] **O** OK; **D** `bash tools/deploy_estimator.sh --dry-run`, then `--yes-really-deploy`.
- **Check:** the script's smoke check is all OK; `version.json` shows the release; `/js/dev-seed.js`, `/.release/MANIFEST.txt`, `/.git/config` answer 404; the browser console shows no errors on all 9 screens; **no sample data** anywhere.
- [ ] **D** Release id, commit and backup name written in `TRACKER.md`.

---

## Phase 5 — Real data and acceptance

### 7. Roles and logins
- [ ] **O** Users: one login per person with the right role (`admin`, `manager`, `user`). Temporary passwords handed over **in person or by phone**.
- **Check:** sign in once as each role: the `user` login sees no cost price and no margin on screen or in print; the manager sees them; only the admin sees Users and Backup.

### 8. Company profile
- [ ] **C** Company name, address, GSTIN, bank details, terms and **logo** entered under Company Profile; GST rate in Settings.
- **Check:** a test print shows them correctly.

### 9. Real masters (the client's own data, entered or imported by the owner)
- [ ] **C** Brands, products **with units**, prices, BOM templates, customers, in that order.
- [ ] **D** Every BOM line has a brand and a price (the "price is zero" check shows nothing).
- **Check:** the client reconciles five of their own recent quotes by hand against the system; totals agree to the paisa.

### 10. Backups switched on and rehearsed
- [ ] **O/D** The nightly database backup is running (see HANDOVER section 4) and one **restore rehearsal** has been done, with figures compared.
- [ ] **D** The in-app Backup download works for the admin; a downloaded file restores into a **test** company, not the live one.

### 11. Acceptance (UAT)
- [ ] **C + O** Walk [UAT_SCRIPT.md](UAT_SCRIPT.md) end to end. Findings fixed and re-tested. Sign-off table signed.
- [ ] **D** TEST data removed (dry run first); the system holds only real data.

### 12. Staff guide
- [ ] **O** Give every user [STAFF_GUIDE.md](STAFF_GUIDE.md) and walk them through the first estimate.

### 13. VERY LAST before go-live: passwords and keys
- [ ] **O** Change **every password that was ever written in chat** or shared (test logins, any shared admin password); deactivate the TEST logins.
- [ ] **O** Rotate any key that was ever pasted in chat; update the config file on the server; check the live site still signs in.
- [ ] **O** Decide whether this PC's SSH key stays on the server.
- **Check:** old passwords no longer work; the live site works; tonight's backup is green.

---

## Go live

### 14. Go live and first-week watch
- [ ] **O** Tell the team to start using the live system.
- [ ] **D** Every day of week one: the nginx error log (`/www/wwwlogs/estimator.mysolarhome.net.error.log`) and the PHP error log have no new errors; the backup of the night is green; ask the staff what annoyed them; log every bug in `docs/BUGS.md` and fix it with a test that stops it returning.
- [ ] **D** After week one: record the release in `TRACKER.md`, send the owner the timesheet text if asked.

**Done when:** the whole team makes their estimates in the live system and the owner has signed the acceptance sheet.
