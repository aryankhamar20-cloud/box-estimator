# Box Estimator — Tracker

Last updated: 2026-10-16. One page: what is done, what is left, what is waiting on whom.
Details of every problem: [AUDIT.md](AUDIT.md). Estimate: ~40-54 working hours (6-8 days), plus waiting time.

## Goal
Box Estimator for MY SOLAR, used by 5-6 staff on the client's own server, with shared data and real login.
- Plain HTML + CSS + JS front end (no framework), same as sales.
- Own subdomain on the same Contabo server (`estimator.mysolarhome.net`, name not final), deployed like sales.
- Same Supabase project as MySolar 360, via the PHP API. Real client data goes in last.

## Status at a glance

| Phase | What | Status |
|---|---|---|
| 0 | Receive prototype, decide approach | DONE (2026-10-08) |
| 1 | Audit of the whole prototype (read-only) | DONE (2026-10-08) |
| 2 | Fix the prototype (still on browser storage) | DONE (2026-10-15): all waves merged, 15 suites green |
| 3 | Make it server-ready (database, API, login, roles, GST) | MOSTLY DONE (2026-10-16): 7 migrations applied live, API + real-database harness PASS. Left: UI QA on the real API, 5-user run, restore rehearsal, import routes (501), remove the e2e test functions before real data, extend the nightly backup to schema `estimator` |
| 4 | Deploy (subdomain, SSL, deploy script) | LIVE (2026-10-16): S0 to S9 done. https://estimator.mysolarhome.net serves release 20261016-145923-d3f0c79 (login screen, API answers 401 JSON when not signed in). Left: S10 (owner signs in and walks every screen), S11 (HSTS ramp, one step a week), remove the 6 e2e test functions, extend the nightly backup |
| 5 | Real data import, client test (UAT), fixes | NOT STARTED |

## DONE

- [x] Prototype received, moved to `C:\My solar\Box Estimator\` (2026-10-08). Original file kept untouched.
- [x] Prototype analysed: single HTML (~12.9k lines), data in `localStorage`, 388 functions, 30 brands, 30 products, 18 BOM templates, 37 prices.
- [x] First build estimate given: 15-18 days from scratch, reduced to 6-8 days by reusing the prototype.
- [x] Decisions made: plain HTML/CSS/JS; same Contabo server, own subdomain, deployed like sales; same Supabase database; real data last; audit and fix the prototype first.
- [x] Prototype split into `index.html` + `css/styles.css` + `js/app.js` + `js/shell.js` (byte-identical; loads with no console errors; 9 screens render).
- [x] Phase 1 audit by 8 reviewers: ~140 distinct problems (~35 serious), full list in `AUDIT.md`.
- [x] Project decision saved in Claude memory.
- [x] Hostinger control panel opened in the browser pane at the owner's request (owner does that setup; nothing was changed there by me).

Not touched at any point: the live server, DNS, Supabase, MySolar 360 code, Hostinger settings.

## OWNER DECISIONS (2026-10-14: "work according to your recommendation" -> all approved as suggested)
See docs/PLAN_PHASE2.md. Open for later: hosting confirmation (Contabo assumed), GST HSN need (client).

## (old) WAITING ON OWNER

| # | Decision | My suggestion |
|---|---|---|
| 1 | GST: flat 18% as a setting, or CGST/SGST/IGST + HSN codes? | Ask the client; +12-16 h if full GST |
| 2 | "Margin" is really markup on cost (20% = 16.7% true margin): keep and rename label, or change formula? | Keep formula, relabel "Markup" |
| 3 | Invoice/quote number format, financial-year reset | `INV/2026-27/0001`, never reused |
| 4 | Which roles may see cost price and margin? | Admin + manager only |
| 5 | Hosting: Hostinger or Contabo? (notes say Contabo) | Contabo (same as sales) |
| 6 | Say "go" for Phase 2 | — |

## WAITING ON CLIENT (blocks Phase 5)

- [ ] Real brand list, product list (with unit and size), price list, BOM templates (current sample data is unusable: 49% of BOM lines price to ₹0).
- [ ] GST requirements for invoices (HSN codes, CGST/SGST/IGST?).
- [ ] Company details, logo, bank details, quote/invoice terms, customer list, staff list and roles.
- [ ] DNS: A record `estimator` -> `161.97.144.95` (needed before SSL, Phase 4).

## REMAINING WORK

### Phase 2 — Fix the prototype (~12-16 h)
- [ ] 2.1 Delete dead code: old single-BOM wizard, theme editor, ticker, bookmarks, sound, bulk-generate, old search, audit trail, old customer list (AUDIT §8); rename `*New` functions to plain names
- [ ] 2.2 Checker script: every `onclick="fn()"` points to an existing function
- [ ] 2.3 Remove `_seedSampleData` and demo data (keep schemas)
- [ ] 2.4 One `computeTotals()`, one rounding rule, GST as a setting; use on screen, save, print, invoice (M1-M3, M9, M12)
- [ ] 2.5 Freeze rates at save; fix template rate loading (M4, M10)
- [ ] 2.6 Fix broken features F1-F22 (search, paging, invoice print/mark paid, Step 2/3, print-saved-quote, customer modal, drafts, price list, icons, ...)
- [ ] 2.7 Fix id comparisons (`String(a)===String(b)`) and storage key mismatches
- [ ] 2.8 Fix data-loss bugs D1-D15 (persist products/brands/BOMs, docs key, company switch leak, delete checks, soft-delete)
- [ ] 2.9 Dashboard/invoice maths: won = won+invoiced, pipeline, partial payments, FY invoice numbers, local-date `today()` (M13-M16)
- [ ] 2.10 Escape all output; remove `eval`; data attributes where cheap (S2, S3, S5)
- [ ] 2.11 Front end: draft prompt, dark-mode contrast, iOS zoom, table clipping, keyboard access for menus (AUDIT §7)
- [ ] 2.12 Click-test every screen in the browser; report

### Phase 3 — Server-ready (~16-20 h)
- [ ] 3.1 Database design + migrations (brands, products, prices, BOMs, customers, quotes, invoices, POs, pricelists, notes, activity, drafts); row-level security per company
- [ ] 3.2 PHP API routes (`Guard::`, `Session::token()`, `Audit::record()` on every write)
- [ ] 3.3 Replace `persistDB`/`restoreDB` with per-record save/load + "someone else changed this" check
- [ ] 3.4 Server-generated ids and quote/invoice numbers
- [ ] 3.5 Real login + roles; API hides cost/margin from roles that must not see it; remove PIN login
- [ ] 3.6 Files (logo, customer documents) in storage, not the browser
- [ ] 3.7 GST per owner decision #1
- [ ] 3.8 Tests (DB/RLS, role checks, no key in browser), security review

### Phase 4 — Deploy (~3-4 h; owner OK for each server change)
- [ ] 4.1 DNS A record (owner/client)
- [ ] 4.2 nginx vhost + SSL (acme.sh) + deploy script, modelled on sales
- [ ] 4.3 Cache-busting, gzip, no-cache for html/js/css, security headers (CSP interim policy in AUDIT §7)
- [ ] 4.4 Live smoke test

### Phase 5 — Real data + UAT (~6-10 h + client time)
- [ ] 5.1 Import real brands, products, prices, BOMs, customers
- [ ] 5.2 Staff logins and roles
- [ ] 5.3 Client UAT, fix what they find
- [ ] 5.4 Owner sign-off


## Phase 2 progress (updated 2026-10-14)
Merged into main: Wave 1 clean-up (app.js 11,257 -> ~5,700 lines, dead code + demo data out, checker); Data (clean dev-seed, validator); Sales (numbering, void, payments, dashboard); Masters (storage, masters/customers/pricelist, backup/import); Money (one `computeTotals`, frozen prices, prints/invoice/PO); Odoo UI (Odoo 20 tokens, shell, a11y); Sales-fix (14 review fixes + CEO decisions); Security-A (Masters files UNSAFE 68 -> 0); prep work: Security-prep, Deploy-prep, Phase 3 design (all docs/tools, nothing applied anywhere).
In progress: Security-B (app.js print/wizard/admin, eval removal, merge reconciliation), Masters-fix (docs/REVIEW_MASTERS.md).
Next: "later" Masters items (company access, first-run, company edit), Odoo template sweep (inline styles/buttons/charts), full QA click-through (several testers), final review, remove the dev-seed hook before any real deploy, update AUDIT.md statuses.
Tests on main: totals 111, sales 93, storage 58, validate 42, safe 34, scan-unsafe 12, masters-security 37 (+ checker, deploy builder selftest 28). Unsafe-output scanner: 241 -> ~104 (target 0).
Phase 3 estimate (design agent): ~59 h (48-72), not 16-20: see docs/phase3/DESIGN.md; 17 owner questions in DESIGN section 10.

## Risks to watch
- 5 users saving at once (fixed by per-record saves in 3.3).
- Real price list late = UAT late.
- Full GST would add ~2 days.
- Estimates were made before reading all code; re-estimate Phase 3 after Phase 2.

## Log
- 2026-10-08: prototype received and moved; analysed; split into 4 files; Phase 1 audit done (`AUDIT.md`).
- 2026-10-14: this tracker written. No code changed since 2026-10-08.
- 2026-10-14: Phase 2 plan written and approved (CEO). Git repo created in this folder (baseline ac1e054). Local viewer on http://127.0.0.1:8780/. Wave 1 (dead-code clean-up) started in worktree wave1.
- 2026-10-15/16: Phase 2 closed. All Wave 1-5 branches merged (Odoo UI, security A+B, Later, template sweep, Fix-A/B, UI 2a/2b-masters/2b-core, js/dialogs.js). Dev-only code moved to js/dev-hooks.js + js/dev-seed.js (never shipped; window.__dev extension point). `bash tools/deploy_estimator.sh --dry-run` passes (32 files, no dev files, nothing sent). Production-style run of dist/: first-run admin screen, no sample data, 0 console errors. DNS: A record estimator -> 161.97.144.95 (TTL 300) added by the owner in Hostinger DNS and verified on 8.8.8.8, 1.1.1.1, 9.9.9.9 and ns1.dns-parking.com. NOT deployed: waits for Phase 3 (shared data, real login) + owner go.
- 2026-10-16: Phase 3 on the real database. The owner applied the 7 migrations (estimator: 34 tables, 61 functions, 90 policies, private bucket estimator-files + 3 policies; public/catalog unchanged: 78 policies, structure_md5 3fbf34ff...); `estimator` exposed in the Data API; first admin aryankhamar20@gmail.com + company MY SOLAR POWER PVT LTD (info@mysolarhome.in deactivated); test helper SQL (tools/e2e-real/sql/e2e_support.sql) installed. Real-database harness (tools/e2e-real, merged df55782): full run 00-seed, 01-auth 100, 02-roles 359, 03-masters 177, 04-customers-docs 201, 06-export 199, 07-session 43 all ok; money suite 470 + scans 1449 ok (RESULT: PASS, 0 leftovers, 0 writes outside test companies). Found and fixed by it: API sent a body without JSON content type for functions without arguments (clear_must_change_password not found, dfa13ca; fake Supabase now refuses it too); two stale test expectations (user edits only an own DRAFT; cost 200.37 so a sell figure of 200 is not read as a leaked cost). Still to do in Phase 3: 4 QA testers on the real API+DB, 5-user concurrency run, restore rehearsal, import routes (501). Nothing deployed.
- 2026-10-16 (server, owner OK for S0 and S1-S5 only; Claude ran them over SSH as root, one at a time):
  * S0 read-only check: all 23 values of DEPLOY_PLAN section 1 match the live server; nothing in the repo needed changing. nginx 1.24.0 (http_v2 + ssl, no brotli), PHP-FPM 8.2.28 (curl, mbstring, json, fileinfo, gd, session present), socket /tmp/php-cgi-82.sock, aaPanel vhost folder /www/server/panel/vhost/nginx/, certificates in /www/server/panel/vhost/cert/<domain>/, acme.sh with the 4x-daily renew cron, 167 GB free, backups /root/mysolar-site-backup-*.
  * S1: /root/nginx-config-backup-20261016-110900.tar.gz (undo for S4 and S8).
  * S2: /www/wwwroot/estimator.mysolarhome.net (www:www), /www/server/nginx/conf/snippets, /www/estimator (root:www 750), /www/estimator/sessions (www:www 700).
  * S3: estimator.mysolarhome.net resolves to 161.97.144.95 from the server and via 1.1.1.1.
  * S4: bootstrap-80 vhost installed as /www/server/panel/vhost/nginx/estimator.mysolarhome.net.conf; nginx -t ok, reload (not restart); http://estimator.mysolarhome.net/ answers 200 "Box Estimator - being set up."
  * S5: staging dry run passed, then the real Let's Encrypt certificate (ec-256) issued and installed to /www/server/panel/vhost/cert/estimator.mysolarhome.net/{fullchain,privkey}.pem (key mode 600); acme.sh --list shows it, renews 2026-12-15 via the existing cron; nginx -t ok after the reload.
  * After S5: sales (301 on http, 200 on https), catalog (200) and every other vhost file unchanged (same dates).
- 2026-10-16: read-only verification of the live database by Claude (the owner's SQL editor session): estimator 34 tables / 67 functions / 90 policies, every table has RLS, none readable by anon, no function callable by anon, bucket estimator-files private (5 MB) + 3 policies, must_change_password column + both functions present; public 24 and catalog 14 tables unchanged; catalog MY SOLAR 845 products. The 67 functions = 61 + the 6 e2e test helpers (_e2e_email_like, _e2e_prefix_ok, e2e_cleanup, e2e_inventory, e2e_make_admin, e2e_make_company; only service_role may run them). Two tables with RLS and no policy are intended (number_counters, login_attempts: reached only through security-definer functions).
- OPEN BEFORE REAL DATA: run tools/e2e-real/sql/e2e_support_rollback.sql in the Supabase SQL editor (removes the 6 test helpers; owner runs it); extend the nightly backup to schema estimator (docs/PHASE3_BACKUP_NOTE.md); remove the `E2E_SCHEMA` line from the config file if it was ever added.
- NEXT (each needs the owner's OK): S7 owner copies C:\secrets\estimator-config.php to /www/estimator/estimator-config.php (Claude never opens it) then chown root:www + chmod 640; install deploy/aapanel/estimator.user.ini; S8 full vhost + 2 snippets (nginx-lint first); S9 first release (deploy_estimator.sh --dry-run, then --yes-really-deploy); S10 browser check with the console open; S11 HSTS ramp.
- 2026-10-16 (owner gave Claude full authority from here, with the rule that no other live site may be affected):
  * S7: the owner copied the config file (C:\secrets\estimator-config.php, 4211 bytes) to /www/estimator/estimator-config.php; root:www 640. Claude removed the test-gate line `'E2E_ALLOW' => '1'` from it (kept a root-only copy for the check, deleted afterwards; php -l ok, 4191 bytes, still 640 root:www; contents never read or printed). Installed deploy/aapanel/estimator.user.ini as /www/wwwroot/estimator.mysolarhome.net/.user.ini (www:www 644).
  * S8: full vhost + the two snippets installed (backup of the bootstrap vhost: /root/estimator-vhost-bootstrap-20261016-112732.conf.bak; new vhost copy /root/estimator-vhost-new.conf). nginx -t ok, RELOAD only. sales, catalog, wap, server answered 200 before and after; their vhost files keep their old dates. http -> 301, https shows the 7 security headers, HSTS max-age=300, certificate valid until 2027-01-14.
  * S9: `bash tools/deploy_estimator.sh --yes-really-deploy`: all checks green (3628 checks, 0 failed; nginx-lint ok), backup /root/estimator-site-backup-20261016-145751.tar.gz, release 20261016-145923-d3f0c79 live, every live smoke check OK (no dev files, secrets/dotfiles 404, security headers, caching, /api/auth/me 401 JSON, login without X-Requested-With refused, unknown route JSON 404). Undo: bash tools/deploy_estimator.sh --rollback 20261016-145751 --yes-really-deploy.
  * S10 (partly): login screen opens in the browser pane, console shows only the expected 401 of /api/auth/me, no CSP violation. Waiting for the owner to sign in and walk the screens (Dashboard ... Settings, print one quote and one price list, Users > add a user with a temporary password, choose-a-new-password screen).
  * Isolation verified (nginx names/zones/logs, PHP sessions, Supabase schemas and storage policies, default API schema still public): nothing shared with sales or catalog except the Supabase login accounts.
- 2026-10-17: RELEASE 20261017-191751-6bb3e4e (commit 6bb3e4e) LIVE at https://estimator.mysolarhome.net. nginx snippets estimator-php.conf (fastcgi_intercept_errors off) and estimator-security-headers.conf (script-src 'self' only) updated, backups /root/estimator-php.conf.bak-20261017-154252 and /root/estimator-security-headers.conf.bak-20261017-154252; nginx -t ok, reload only. Site backup /root/estimator-site-backup-20261017-191544.tar.gz; undo: `bash tools/deploy_estimator.sh --rollback 20261017-191544 --yes-really-deploy` (+ restore the two snippet backups, nginx -t, reload). Contents: shared Odoo-20 CSS package (light theme only), (i) info icons (563 tips), Demo & instructions page (16 GIFs), QA fixes (multi-company leaks, money, UX), user can send own draft. Smoke: 5 hostnames 200, version.json commit 6bb3e4e, mysolar-ui.css identical to the package, CSP script-src 'self' (no hash), unknown /api route JSON 404, parity probe on the LIVE login PASS (palette + geometry) at 1280 and 390, 0 console errors, 0 CSP violations. Open: owner signs in and walks the screens; THELEX profile details; e2e helper functions still in the DB; nightly backup of schema estimator; HSTS ramp; login aligned to the Hub login (queued).
- 2026-10-18: RELEASE 20261018-063500-b40eca5 (commit b40eca5) LIVE: Odoo-20 login screens (LOGIN_SPEC), real Forgot password by e-mailed link (auth/forgot, auth/reset), shared manual css/js (mysolar-manual.*), package 0.1.7. nginx snippets unchanged (identical to repo). Backup /root/estimator-site-backup-20261018-063303.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261018-063303 --yes-really-deploy. Owner step: Supabase Auth URL Configuration must list the redirect URLs (https://estimator.mysolarhome.net/**), and mail sending must work.
- 2026-10-18: GITHUB: repo https://github.com/aryankhamar20-cloud/box-estimator (private, created by the owner; remote 'origin'). Pushed branch main and tags release-2026-10-17-6bb3e4e (live 20261017-191751) and release-2026-10-18-b40eca5 (live 20261018-063500). History scanned before the push (no keys, tokens, config files, backups or real data; only fake test fixtures; public company contact details and the Supabase project ref appear in docs). Deploy history: 6bb3e4e (2026-10-17) -> b40eca5 (2026-10-18). Deploy only from this main branch.
- 2026-10-19: RELEASE 20261019-165040-be10639 (commit be10639) LIVE: QA fixes (purchase list lines in the list, Draft purchase list question, BOM pills/breakdown follow qty, Mark paid confirm, invoice print), demo company SQL files in tools/ (run by the owner, not part of the release). Backup /root/estimator-site-backup-20261019-164630.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261019-164630 --yes-really-deploy. GitHub main = be10639.
- 2026-10-22: RELEASE 20261022-171749-f49697e (commit f49697e) LIVE: invoicing removed from the app (code archived in archive/invoicing/, database untouched), print redesign (GST quotation, annexure, purchase order), demos re-recorded, instructions page updated. Backup /root/estimator-site-backup-20261022-171525.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261022-171525 --yes-really-deploy. Verified before: JS all green, PHP 244/10,177 0 failed, e2e real DB 4,875 checks 0 failed.
- 2026-10-22: RELEASE 20261022-202747-c36c1da (commit c36c1da) LIVE: data-entry fields are clear boxes (css/entry-boxes.css, loaded last). Backup /root/estimator-site-backup-20261022-202105.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261022-202105 --yes-really-deploy. Gate: all JS tests, selftest, css-probe PASS, entry audit 327 fields 0 not boxed; PHP/e2e unchanged (no API change).
- 2026-10-22: RELEASE 20261022-204906-fd01b16 (commit fd01b16) LIVE: home screen keeps company switch and account menu usable. Backup /root/estimator-site-backup-20261022-204514.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261022-204514 --yes-really-deploy.
- 2026-10-22: RELEASE 20261022-210852-e06360e (commit e06360e) LIVE: account menu shortcuts (Team & access, Companies, Backup & restore, Activity log). Backup /root/estimator-site-backup-20261022-210512.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261022-210512 --yes-really-deploy.
- 2026-11-30: SYNC repo = live. The live release 20261128-181631-9175971 (Hub SSO, mode both) came from outside this repo (Hub session, scratch clone). Now in main: Hub patches 0001+0002 (from MySolar Admin Hub/app-patches/estimator) + api/lib/HubClient.php copied byte-identical from the live server (read-only; has the direct-access guard and the split local-address literal). Check: md5 of all 26 api/*.php, css/*, js/* equal to live; index.html, config.js, manual.html differ only by build transforms (release meta, dev scripts stripped, generated config, manual paths). Node suites 34/34 pass on a quiet machine (bench and login-ui timing tests fail under load). PHP suite not run here (no php on this PC). NOT deployed; the next deploy from main now keeps SSO. Live config (HUB_AUTH_MODE=both) and nginx location ^~ /sso/ are server-side and untouched.
- 2026-11-30: RELEASE 20261130-182907-1200ee6 (commit 1200ee6) LIVE (owner said deploy): first release built from main that contains the Hub SSO code, so SSO is kept (live checks after: /sso/login 302, /api/sso/login 302, /sso/callback 400, js/session.js carries slHub, /api/auth/me 401, all deploy smoke checks OK). Backup /root/estimator-site-backup-20261130-182425.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261130-182425 --yes-really-deploy. Note: the first real-deploy attempt stopped at the local check stage (bench timing test under PC load); nothing was sent to the server; the second run passed.
- 2026-11-30: UI skin (Hub look) built on branch apple-ui: css/hub-skin-tokens.css + css/hub-skin.css + fonts/InterVariable-latin.woff2; look only, no function change. QA found and fixed: destructive buttons lost red text, low-contrast green/muted text (now Apple accessible hues, worst text contrast 4.5+), links in buttons, total-row tint. Brief: docs/UI_REDESIGN_APPLE.md.
- 2026-11-30: RELEASE 20261130-220340-a8d4fc6 (commit a8d4fc6) LIVE: Hub look as a skin layer (css/hub-skin-tokens.css, css/hub-skin.css, self-hosted Inter), look only, no function change; SSO kept. Backup /root/estimator-site-backup-20261130-215655.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261130-215655 --yes-really-deploy. Two earlier deploy attempts stopped at the local check stage (timing tests under PC load: bench, qa-ux); nothing was sent to the server; each passed alone.
- 2026-11-30: skin QA round 2 (all 3 roles x 12 screens at 1440 and 390 px: no overflow, no clipped controls, no contrast failures, coarse-pointer tap targets all 40 px or more): fixed phone brand text (Inter is wider), long customer name in the row menu, sign-in card geometry now equal to the Hub sign-in (card 400, padding 24, radius 14, Sign in 48, link 44). The Hub sign-in button and mechanism are unchanged.
- 2026-11-30: owner asked to remove the MY SOLAR logo image from the sign-in, forgot and new-password screens and the small coloured mark in the menu drawer header (markup removed in js/session.js and index.html; login-ui test now asserts there is no logo). The Hub sign-in button and mechanism are untouched. One deploy attempt (411143d) was rolled back automatically because the local PC lost its connection during the live smoke check; live stayed on a8d4fc6.
- 2026-11-30: RELEASE 20261130-224600-6cb402a (commit 6cb402a) LIVE: sign-in card geometry equal to the Hub, phone brand width fix, row-menu wrap, MY SOLAR logo and drawer mark removed, qa-ux test polls instead of a fixed wait. Hub SSO kept. Backup /root/estimator-site-backup-20261130-224142.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261130-224142 --yes-really-deploy.
- 2026-12-01: RELEASE 20261201-000306-292ac83 (commit 292ac83) LIVE: Hub SSO fix. Incident: 'Sign-in not finished: MySolar Hub could not be reached' on /sso/callback (503). Evidence: Hub access log POST /api/sso/token = 499 (the Estimator gave up) 5 s after each attempt at 19:19 CET; the Hub token endpoint needs 1.3-2.5 s even for an invalid call (Hub database in Sydney); the Estimator limit was a fixed 5 s. Fix: 20 s for the code exchange and the role lookup only (pings and checks keep 5 s); the callback error page now uses the Hub look. Server file md5 equals the repo. php -l OK on the server's PHP 8.2; PHP test suite NOT RUN (no php on this PC). A real Hub sign-in click-through by the owner is still needed to close this. Backup /root/estimator-site-backup-20261130-235751.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261130-235751 --yes-really-deploy.
- 2026-12-01: RELEASE 20261201-014023-216707e (commit 216707e) LIVE: Hub button label centred (48 px, like Log in); the sign-in error page also shows Sign in with MySolar Hub. Backup /root/estimator-site-backup-20261201-013542.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261201-013542 --yes-really-deploy.
- 2026-12-02: Phase A built and tested, NOT deployed: sign-in = app name + ONE Hub button when the server mode is both/hub (no e-mail, password or links; ?legacy=1 shows the old form as a break-glass; legacy mode without a Hub is unchanged); loading screen = name + 'Loading your workspace...' + thin progress bar, both sized to the owner's Sales and CRM Hub reference (card 398x179 vs 398x178). Tests: login-ui 23/23 and the UI suites green. Audit notes: C:\My solar\Box Estimator-wt\AUDIT_2026-12-02.md.
- 2026-12-03: Phase B (not deployed): F4 a draft of a saved quote is no longer deleted by comparing server time with PC time (compares revisions, warns, keeps it); F3 after 'reload latest' the person is offered to put typed edits back; F1 Export CSV in server mode uses the server's full export; F5 CSV import refuses names with < > " before the first write (server mode only); F7 multi-line customer address accepted (server uses V::text). Left out: F2, F6, F8, F9, F10 and P9. Baseline before B: full suite 34/34.
- 2026-12-03: Phase D (not deployed): dialog fields named for screen readers (U12), contrast and placeholder colours (U10), no chip wrapping (U13), no 12 px text on the named places (U14), '1 template' plural (U16 part), Hub button focused (U18), 44 px controls on phones (U11 part). 11 UI test files passed. Not done: U1-U9, U15, U17, U19 (belong to Phase E or need decisions).
- 2026-12-03: Phase E (not deployed): one 28 px title per screen with actions on the right, home menu one-colour icons on white tiles with a single-outline search, no tinted form bands, manual in the new look, quotation/PO print accent blue (owner approved E1-E6; E7 keep (i) buttons). demo-page test updated for the white manual. Phone 390 px: 12 screens without page overflow.
- 2026-12-03: (i) buttons as the owner's reference (16 px outlined circle, top right on number cards, 40 px tap area). Full suite after Phase E: 33/34, the one failure was a second primary button added for U19, reverted; affected files pass.
- 2026-12-03: RELEASE 20261203-145211-5e85f14 (commit 5e85f14) LIVE: Phases A to E and F2/F9 (Hub-only sign-in and new loading screen, bug fixes, one look on every screen, small (i) buttons, blue print accent). Backup /root/estimator-site-backup-20261203-144754.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261203-144754 --yes-really-deploy. A first attempt stopped at the local checks (srv-sales timing flake, 36/36 when run alone); nothing was sent. Pending: templates import (owner, Settings > Data), owner Hub sign-in click-through.
- 2026-12-03: light colour (owner): per-app tint on the home menu, a soft wash and thin top line on dashboard numbers and pipeline; Settings/Profile use the width; phone quote cards name Markup and Discount; home tile 'Quotes'.
- 2026-12-03: home screen as the owner's reference: Welcome line with company and date, cards with icon tile, title, one-line purpose and a real count, four per row (two on tablets, one on phones). 8 UI test files passed.
- 2026-12-03: RELEASE 20261203-155612-2a00727 (commit 2a00727) LIVE: light colours, wider Settings/Profile, home screen as the owner's reference (four cards per row). Backup /root/estimator-site-backup-20261203-155207.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261203-155207 --yes-really-deploy. The deploy before it (ec6f302, 20261203-154043) is included. One attempt stopped on the srv-sales re-price wait under PC load (36/36 alone).
- 2026-12-03: info icons are optional: account menu 'Show info icons: On/Off', remembered on the device, On by default (owner, like the sales app). 7 test files passed.
- 2026-12-03: RELEASE 20261203-161234-f90b04f (commit f90b04f) LIVE: info icons switch in the account menu. Backup /root/estimator-site-backup-20261203-160840.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261203-160840 --yes-really-deploy.
- 2026-12-03: account menu: removed the entries that already have a home card (Documentation, My company, Team & access, Companies, Backup & restore, Activity log, Preferences); the menu fits the screen (scrolls if needed) and a long e-mail is shortened. Tests qa-ux and demo-page updated to the new menu.
- 2026-12-03: RELEASE 20261203-163746-ac6a5ad (commit ac6a5ad) LIVE: account menu without duplicates and fitting the screen. Backup /root/estimator-site-backup-20261203-163308.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261203-163308 --yes-really-deploy.
- 2026-12-03: CATALOGUE IMPORTED on live (company MY SOLAR POWER PVT LTD) through the app's own CSV import preview and Apply, in the owner's signed-in pane: 35 brands, 30 products, 18 BOM templates (199 lines), 37 prices; after reload the 18 templates' line counts and cost sums equal the reference file. Hub sign-in confirmed (/sso/callback 302).
- 2026-12-03: REAL QUOTE CHECK on live (MY SOLAR POWER PVT LTD): DCDB 2IN2OUT, markup 20%, GST 18% saved as Q-0001: cost 1,683.84 (equals the reference), selling 2,020.62 (per-line rounding), GST 363.71, round off -0.33, payable 2,384.00; print document consistent, no undefined/NaN, blue accent, but its header has only the company name (profile empty). Q-0001 voided afterwards. DEFECT: on a phone-width screen the quote row actions menu opens upward and its top items (Edit, Print) are hidden.
- 2026-12-03: phone row-menu defect fixed: on screens under 768 px the actions menu opens as a sheet at the bottom of the screen (7 of 7 quote actions visible and clickable at 390 px).
- 2026-12-03: RELEASE 20261203-175114-3c600fb (commit 3c600fb) LIVE: phone row-menu fix. Backup /root/estimator-site-backup-20261203-174551.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261203-174551 --yes-really-deploy.
- 2026-12-03: Company Profile of MY SOLAR POWER PVT LTD filled on live (owner confirmed the reference values): tagline, address, phone, e-mail, website, terms, delivery, validity 30, note; saved and verified after reload (50% complete). Still empty: GSTIN, bank name/account/IFSC/UPI, logo, PAN, state/city/PIN fields.
- 2026-12-04: E1 and E3 fixed in files only (NOT deployed, not pushed): Create customer pricelist has a required 'Markup % on cost' (default = company markup) applied to every price, so buying prices never go out; the setting 'GST ticked by default' now applies to a new estimate. Tests: masters-security 82/82, ui-masters 17/17, login-ui 23/23, print-docs 29, sales 68, srv-sales 36, template-rates 22, check-handlers OK. Open question for the owner: the Standard Pricelist screen, its print and CSV also show the price matrix (buying) prices.
- 2026-12-04: files only (NOT deployed): E4 a void quote prints with a large VOID mark and cannot be shared; E5/E6 a user's discount limit is applied while typing and a percent above 100 is refused with a message (never silently 100% off); V2 when quotes/purchases/dashboard fail to load, the screens say so with Retry instead of 'No quotes yet'. Checked in the mock browser and by tests (srv-sales 36, sales 68, totals 117, ui-core, ui-a11y, harden-ui, scan-unsafe, app-security all pass).
- 2026-12-04: medium/low audit batch, files only (NOT deployed, not pushed): layout/phone fixes (css/hub-skin.css), behaviour fixes (E2 E7 E8 E9 E10 E13 E15 E16 E24 V3 V11 V12 V13 V16 V18, part of V17/V33), docs (RUNBOOK, README, staff guide, UAT), app no longer claims a nightly server backup. Full suite 34/34 (bench and print-docs passed when run alone). Open: E18 (owner decision on editing a sent quote), E23/E25, remaining wording, security S3-S14 (SQL/server), manual and demos.
- 2026-12-04: before deploying, found api/lib/Session.php and api/lib/Supabase.php changed on the server after release 3c600fb (another session, 2026-12-03 14:12 server time: Hub sign-ins end at 05:00 India time, not the app clocks; a Supabase refresh error no longer signs the person out). Both copied byte-identical into the repository (other 60 api/js/css files equal the release). php -l OK; PHP tests session 60/60, hub_sso 42/42, auth 23/23 (the full PHP run was cut off once by something outside this session).
- 2026-12-04: kept the owner's rename made on the server at 11:11 (server time): the Hub button and sign-in error page now read 'Login with Ops 360' (js/session.js, api/lib/HubSso.php); test and staff docs follow. index.html on the server had no real difference.
- 2026-12-04: RELEASE 20261204-163041-52e50da (commit 52e50da) LIVE: audit fixes (E1 E3 E4 E5 E6 V2, medium/low batch, docs) together with the other session's live changes (Hub session until 05:00 IST, refresh-error handling, 'Login with Ops 360'), all kept. Backup /root/estimator-site-backup-20261204-162528.tar.gz. Undo: bash tools/deploy_estimator.sh --rollback 20261204-162528 --yes-really-deploy.
- 2026-12-05: RELEASE 20261205-131809-aeeec40 (commit aeeec40) LIVE: UI fixes from the owner's list, Markup renamed to Margin, one quote margin set in step 1, stable "Refresh prices" test (test timing only, not an app fault). No database change. Checked: deploy smoke checks OK, live sign-in page loads; 31/32 tests before the test fix, then 4 key test files. Undo: `--rollback 20261205-131112`.
- 2026-12-05: RELEASE 20261205-165142-aaa2875 (commit aaa2875) LIVE: UI rules 1-29 (one title line on list pages, Quick actions, Filter, Stage drop-down, warning count, full-screen record pages, compact layout). No database change. Checked: 32 JS test files, deploy smoke checks OK, live sign-in page loads; role checks were on the local mock, not live data. Undo: bash tools/deploy_estimator.sh --rollback 20261205-164746 --yes-really-deploy. Not deployed yet: 203fb04 (purchase list card columns).
- 2026-12-05: RELEASE 20261205-172234-bca9596 (commit bca9596) LIVE (owner said deploy): second pass of UI rules 1-29 on every screen, purchase list card columns, compact quotation details. No database change. Checked: deploy tests and 78 smoke checks OK; screens and admin/manager/user roles on the local mock, not live data. Undo: bash tools/deploy_estimator.sh --rollback 20261205-171840 --yes-really-deploy
- 2026-12-05: RELEASE 20261205-175410-d70405f (commit d70405f) LIVE (owner said deploy): Print / PDF outside Quick actions, even customer form, quote item widths, purchase received box, price matrix shows priced brands, brand count opens its list. No database change. Checked: deploy tests and smoke checks OK; screens on the local mock at 1097px. Undo: bash tools/deploy_estimator.sh --rollback 20261205-175029 --yes-really-deploy
