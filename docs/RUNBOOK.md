# Box Estimator: runbook

For the owner, the administrator and whoever supports the system. Written 2026-12-04 from the code and the release history; server commands were not run while writing it. No passwords or keys belong in this file.

## 1. Facts

| Item | Value |
|---|---|
| Address | https://estimator.mysolarhome.net |
| Running release | open `/version.json` on the address; history in `../TRACKER.md` |
| Code | GitHub `aryankhamar20-cloud/box-estimator`, branch `main` (a personal account) |
| Server | 161.97.144.95, site folder `/www/wwwroot/estimator.mysolarhome.net` |
| Config with keys and Hub settings | `/www/estimator/estimator-config.php` (never in git) |
| nginx site | `/www/server/panel/vhost/nginx/estimator.mysolarhome.net.conf` (must keep `location ^~ /sso/`) |
| Error log | `/www/wwwlogs/estimator.mysolarhome.net.error.log` |
| Database | Supabase project shared with other MySolar apps, schema `estimator`, file bucket `estimator-files` |
| Sign-in | MySolar Hub (https://app.mysolarhome.net). Passwords and accounts are managed in the Hub (owner decision 2026-12-03) |
| Server access | root SSH, held by the developer |

The server runs other applications. Touch only the Estimator's own files.

## 2. Backup status

**WARNING: Box Estimator has no complete automatic backup.**

| What | Backed up automatically? |
|---|---|
| Database schema `estimator` (quotes, customers, prices, templates, people's roles, activity) | **No.** The nightly job copies other parts of the database only |
| Uploaded files (logo, customer documents) | **No** |
| Website files | A copy is made on the same server before each release (newest 10). It holds no business data |

Fixing the nightly job is proposed in [PHASE3_BACKUP_RESTORE.md](PHASE3_BACKUP_RESTORE.md) section 4. It needs the owner's approval and a developer. It has not been applied. Whether Supabase keeps its own backups of this project depends on the plan and has not been checked.

The screen **Settings** says the server copies the database and stored files every night. **Do not rely on that sentence.**

**Until this is fixed, once a week** (administrator, for each company):

1. Switch to the company.
2. Home screen, **Settings**, data and backup section, **Download full company backup (JSON)**.
3. Press **Files manifest (JSON)** too. It is only a list: open each customer document and the logo and save them separately.
4. Store the files in a private folder away from the server. They contain cost prices and customer details; do not e-mail them.

## 3. Restore

| What went wrong | What you can do |
|---|---|
| A bad release of the app | Rollback (section 5). This does not touch data |
| One quote or record entered wrongly | Correct it, or void the quote. A voided quote can be restored by an administrator from the Quotes list |
| Data lost or damaged in the database | **There is no restore button and no tested procedure.** Stop people from entering data, keep the latest company backup files, and call the developer |

Facts the developer must know: a restore of Box Estimator has never been rehearsed; no tool exists that loads a company backup (JSON) back in; the commands in `../tools/restore-rehearsal.md` and [PHASE3_BACKUP_RESTORE.md](PHASE3_BACKUP_RESTORE.md) section 6 only work once the nightly dump includes schema `estimator`. A restore must go into a new, empty project, never over the live one.

## 4. Deploy

Developer only, with the owner's OK. Needs Node, git, Git Bash and SSH access to the server. Script: `tools/deploy_estimator.sh` (a comment at its top still says DRAFT; it has been used for the live releases).

1. If the change needs database SQL (`db/migrations/`), the owner runs it first, after a backup. The script never changes the database.
2. Merge into `main`, with nothing uncommitted.
3. Dry run (contacts nothing): `bash tools/deploy_estimator.sh`
4. Real release: `bash tools/deploy_estimator.sh --yes-really-deploy`
   It runs checks and tests, builds, backs up the live folder, uploads and checks the live site. If the uploaded files are wrong it restores the backup itself. If only the server set-up fails the check, it leaves the new files and says what to fix.
5. Check by hand: the script does **not** test Hub sign-in. Login with OPS 360, open a quote, open a print preview.
6. Write the release id, commit, backup stamp and undo command in `../TRACKER.md`.

Known: some timing tests fail on a busy PC. Run the named test alone and, if it passes, deploy again. PHP lint and PHP tests do not run on a PC without PHP.

## 5. Rollback

```
bash tools/deploy_estimator.sh --list-backups --yes-really-deploy     # read only
bash tools/deploy_estimator.sh --rollback <STAMP> --yes-really-deploy
```

* `<STAMP>` looks like `20261203-174551`. Take it from the **Undo** line of the release you want to remove (printed by the deploy and recorded in `../TRACKER.md`). Do not copy a stamp from an old document.
* Without a stamp the newest backup is restored.
* Only the website files go back. The database and the config file are not changed.
* **No smoke check runs after a rollback** (only the page's status code is printed). Check by hand: `/version.json`, Hub sign-in, open a quote.
* Backups are on the same server (`/root/estimator-site-backup-*.tar.gz`). If the server is lost they are lost; the code is still on GitHub.

## 6. When the Hub is down

What happens:

* People already signed in through the Hub can keep working for about 30 minutes after the last successful check, then they are signed out.
* **Login with OPS 360** does not work.

**Today (server mode `both`):** open `https://estimator.mysolarhome.net/?legacy=1` and sign in with e-mail and the existing password. This works for any active Estimator person who has a password, not only administrators. Share the address only when needed.

**After the server is changed to mode `hub`** (decided, not yet done): the server refuses passwords. Break-glass, by the developer:

1. In `/www/estimator/estimator-config.php` add `'HUB_BREAK_GLASS' => '1',`.
2. Open `?legacy=1` and sign in. The person needs a password that was set while that was still possible; decide who holds a working emergency login **before** switching to `hub`.
3. When the Hub is back, **remove the line again** and confirm `?legacy=1` is refused.

Hub settings in the config file (names only; values are never written down here or committed): `HUB_AUTH_MODE` (`legacy`, `both` or `hub`), `HUB_URL`, `HUB_APP_KEY`, `HUB_PUBLIC_KEY`, `HUB_APP_SLUG`, `HUB_ROLE_MAP`, `HUB_LOGOUT_URL`, `HUB_BREAK_GLASS`, `HUB_FALLBACK_LOGIN_ALLOWED`, `HUB_STATE_DIR`. They are not listed in `estimator-config.php.example`. `HUB_TEST_INSECURE_HTTP` is for tests and must never be on the live server.

**Careful:** if the Hub settings are incomplete or misspelled, the app silently falls back to password sign-in only (the reason goes to the PHP error log). After any config change, check that the sign-in screen shows the one Hub button and that signing in works.

## 7. People: add, change, remove, recover

A person needs **two things**: a Hub account with access to Box Estimator (who they are), and an Estimator profile (role and companies inside the app). The role must be the same in both: `admin`, `manager` or `user`.

Never, in Box Estimator: **Reset password**, **Change password**, or creating a login that does not exist in the Hub yet. These screens still exist but passwords belong to the Hub, and a reset changes the password the person uses in every MySolar app.

The Hub's own screen and button names are not described here; they were not checked.

### Add a person

1. **Hub first:** create the person (or find the existing account) and give access to Box Estimator with a role.
2. **Estimator:** home screen, **Users**, **Add User**. Enter the **same e-mail**, name, the **same role** and at least one company (an administrator gets all companies).
3. The form shows a temporary password field; leave it as it is. Press **Add user**. The app should say the e-mail already has a login: choose **Give access**. Their password is not changed.
4. If instead the app shows a new temporary password, the e-mail did not exist before. Do not hand it out; check the e-mail spelling in the Hub and tell the developer.
5. Ask the person to sign in with MySolar Hub.

### Change role or companies

Change the role in the Hub **and** in Estimator (**Users**, **Edit**). Until both match, sign-in is refused with "Your access has just changed". Companies are set in Estimator only.

### Remove a person

Do **both**, the same day:

1. **Estimator:** **Users**, **Edit**, **Deactivate**. This is what blocks the `?legacy=1` password form for Box Estimator.
2. **Hub:** remove Box Estimator access; if the person has left the company, disable their Hub account.

Never delete: their quotes and history stay. A session opened through the Hub ends within about a minute of the Hub removing access. A session opened with a password is not checked by the Hub and may stay open until it times out (by default 2 hours idle, 12 hours at most).

### Recover a person

| Problem | Do this |
|---|---|
| Forgot password | Reset it in the Hub, not in Estimator |
| "You do not have access to Box Estimator" | Give access in the Hub |
| "You do not have a profile in Box Estimator yet" | Add them in Estimator (above) |
| "This account is no longer active" | Estimator, **Users**, **Edit**, **Reactivate** (only if they should return) |
| "Your access has just changed" | Make the role the same in Hub and Estimator, wait a few minutes |
| App demands "Choose a new password" | Somebody reset or created the password inside Estimator. Call the developer |
| No administrator can sign in | Developer (database change) |

The last active administrator cannot be deactivated. Keep at least two administrators.

## 8. Certificate

Let's Encrypt, installed with acme.sh. **Expires 2027-01-14. Renewal due after 2026-12-15.** There is no automatic alert.

* Check without server access: click the padlock in the browser and read the expiry date. After 2026-12-15 it should move to a later date within a few days.
* On the server (developer): `~/.acme.sh/acme.sh --list` and `crontab -l | grep -i acme`.
* If it did not renew: `~/.acme.sh/acme.sh --renew -d estimator.mysolarhome.net`, then check the browser again. Do not delete `.well-known` in the site folder.

## 9. Check every week

| Check | Good result |
|---|---|
| Open the address, sign in with MySolar Hub | Home screen appears |
| Company backup downloaded (section 2) | New files in the private folder, not empty |
| Nightly backup job | Last run green (remember: it does not include Box Estimator) |
| Certificate expiry date | More than 30 days away |
| Home screen, **Users** | Nobody listed as active who has left |
| Home screen, **Activity Log** | Nothing unexpected |
| Developer: error log (section 1) and free disk space | No new repeated errors; space available |

Nothing watches the site, the certificate or errors automatically.

## 10. Who to call

Fill in before handover.

| Need | Name | Phone | E-mail |
|---|---|---|---|
| Owner (decisions, approvals) | | | |
| Estimator administrator | | | |
| Second administrator | | | |
| Hub administrator (accounts, passwords) | | | |
| Developer | | | |
| Backup developer | | | |
| Server provider (Contabo) account holder | | | |
| Supabase account holder | | | |
| Domain / DNS account holder | | | |
| GitHub repository owner | | | |

When reporting a problem send the exact message and a screenshot, never a password.

## 11. Open risks

| Item | Who |
|---|---|
| Add schema `estimator` and the files to the nightly backup; rehearse a restore | Owner approval, developer |
| Change the server from `both` to `hub` and remove password controls from the app | Developer |
| Add alerting for site down, certificate expiry and errors | Owner decision |
| Move GitHub and first-administrator ownership to company accounts; second person with server access | Owner |
| Run `tools/e2e-real/sql/e2e_support_rollback.sql` to remove test helper functions from the live database (read its header first) | Owner |

## 12. Round 3 server work (A-C01, A-C02, A-C03, A-C07, A-C08): status 2026-12-10

**Paused by the owner on 2026-12-10. Nothing on the server has been changed.** Only read-only commands were run (listing files, reading the config key names, one read-only Supabase schema listing). No file was added, edited or deleted on the server; the live site and `/api/` answer as before.

Findings (read 2026-12-10):

| Topic | Finding |
|---|---|
| HSTS live | `Strict-Transport-Security: max-age=300`, set in `/www/server/nginx/conf/snippets/estimator-security-headers.conf` (used only by the Estimator vhost). Next single step: `max-age=86400`, then one step per week (week, month, year). Never `includeSubDomains` or `preload` |
| Nightly backup on the server | `/etc/cron.d/mysolar-sqlite-backup` runs `/usr/local/sbin/mysolar-sqlite-backup.sh` at 02:30 for four SQLite apps only (oqc, wadesk, tripnote, epc), into `/root/backups/sqlite-nightly`, 14 days kept. There is no Supabase dump on this server (no `pg_dump`, `psql`, `jq`). Estimator is not in it |
| Planned A-C01 | A NEW separate script and cron file for the Estimator only (read-only REST export of every table of schema `estimator` plus the files of bucket `estimator-files`, using the service key already in `/www/estimator/estimator-config.php`, into `/root/backups/estimator-nightly`). The SQLite script and other apps are not touched. The schema has 40 objects (37 tables and views); the table list is read from the API, so new tables are included automatically |
| Alert channel (A-C03) | None exists on the server: no mail program, aaPanel push (mail, DingTalk) is empty, the Hub probe only reports to the Hub. Plan: script plus cron, log and status file, sends through a channel the owner picks (for example a phone push or Gmail app password kept in a root-only file). Owner decision needed |
| nginx limits (A-C08) | Other vhosts already use `limit_req` (Hub 20 per minute for sign-in, 300 per minute for the API, status 429). Planned for the Estimator: three zones, about 600 per minute for `/api/`, 20 per minute for `/api/auth/login|forgot|reset`, 60 per minute for `/sso/` |

Undo lines (for when the work is done): each change gets its own dated copy first, in `/root/estimator-r3-backup-<date>/`.

* A-C01: delete the new cron file `/etc/cron.d/estimator-nightly-backup`; the script and folder can stay.
* A-C03: delete `/etc/cron.d/estimator-monitor`.
* A-C07: restore the dated copy of `estimator-security-headers.conf`, `nginx -t`, `nginx -s reload`.
* A-C08: restore the dated copy of `estimator.mysolarhome.net.conf`, `nginx -t`, `nginx -s reload`.

Not started: A-C01, A-C02, A-C03, A-C07, A-C08 (all five).
