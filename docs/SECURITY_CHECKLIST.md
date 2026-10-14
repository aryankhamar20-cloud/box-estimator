# Pre-deploy security checklist - Box Estimator

Use before every deploy to the client's server (Phase 4) and again at each later release.
Tick a box only with evidence (command output, screenshot, test result). A box that does not apply gets "n/a" and a reason.
IDs in brackets point to `AUDIT.md` (S = security, D = data, F = feature, M = money, section numbers) and to `docs/PLAN_PHASE2.md` decisions (D-xxx). `Phase` says when the item can first be satisfied: **2** = prototype work (browser storage), **3** = after the API and database exist, **4** = at deployment.

## 0. How to run the automatic part

```
node tools/check-handlers.js                      # syntax, inline handler targets, duplicate functions
node tests/safe.test.js                           # escaping helpers
node tests/scan-unsafe.test.js                    # scanner self-test
node tools/scan-unsafe.js --max-unsafe 0          # gate: no UNSAFE output left (see docs/SECURITY_WORKLIST.md)
node tools/csp-hash.js                            # hash of the inline script, paste into the CSP if it changed
```
All five must pass. `--max-unsafe` starts at the current number and is lowered every wave; the goal is 0.

## 1. What is deployed (no secrets, no dev files in `public/`)  [AUDIT 7, 9; D-DATA]

| # | Check | Phase |
|---|---|---|
| D1 | [ ] The deploy script copies an allow-list only: `index.html`, `print.html`, `css/*.css`, `js/app.js`, `js/shell.js`, `js/safe.js`, `js/print.js`, icons. Anything else is refused. | 4 |
| D2 | [ ] `js/dev-seed.js` is not on the server (`curl -I https://host/js/dev-seed.js` returns 404) and `index.html` no longer references it. [D-DATA] | 4 |
| D3 | [ ] `docs/`, `tools/`, `tests/`, `deploy/`, `reference/`, `AUDIT.md`, `TRACKER.md`, `.git`, `*.md`, `*.map`, backups return 404. | 4 |
| D4 | [ ] `grep -rEin "api[_-]?key|secret|service_role|password|passwd|token|bearer|private" public/` shows no real value. Supabase `service_role` key is never in any browser file, only the public anon key if Supabase is used from the browser at all. | 3, 4 |
| D5 | [ ] Server config and `.env` live outside the web root, mode 600, owned by the service user, not in git. | 4 |
| D6 | [ ] No demo company, demo users, sample customers or the PIN `1234` exist in the production database. [S1, D3] | 3, 4 |
| D7 | [ ] `server_tokens off`; directory listing off; only ports 80/443 (and SSH from known IPs) open; the database is not reachable from the internet. | 4 |

## 2. Authentication and sessions  [S1, S7, D9]

| # | Check | Phase |
|---|---|---|
| A1 | [ ] Login is verified on the server. The browser never decides who a user is; the `ms_users` blob, the PIN in `localStorage` and the screen role toggle are gone. [S1] | 3 |
| A2 | [ ] Passwords stored only as Argon2id (or bcrypt cost 12+) hashes; no PINs; minimum length 10; no "prefilled PIN" in the user edit form. [S1, S7] | 3 |
| A3 | [ ] Session cookie: `HttpOnly; Secure; SameSite=Lax` (Strict if no cross-site entry is needed), `Path=/`, name prefix `__Host-`, no `Domain`. Verified in the browser's cookie panel. | 3, 4 |
| A4 | [ ] The session id is random (128 bit+), regenerated at login, destroyed server-side at logout, expires after an idle limit (for example 8 h) and an absolute limit (for example 7 days). | 3 |
| A5 | [ ] No token or session data in `localStorage`/`sessionStorage`; only UI preferences stay there. | 3 |
| A6 | [ ] Login rate limit: nginx `limit_req` on `/api/auth/login` (about 5 per minute per IP) AND per-account back-off after repeated failures; identical message for unknown user and wrong password. | 3, 4 |
| A7 | [ ] State-changing requests are protected against CSRF (SameSite cookie plus a custom header or token; reject non-JSON content types). | 3 |
| A8 | [ ] The last active admin cannot be deleted, deactivated or demoted (owner decision D3 in the project notes). [S7] | 3 |
| A9 | [ ] Password reset/changing an admin password requires the current password; every reset is logged. | 3 |
| A10 | [ ] Company switching is a server action tied to the user's allowed companies; the login screen does not list companies to anonymous visitors. [S1, D4] | 3 |

## 3. Authorization and multi-company  [S1, S8, D4, D10, D-COST]

| # | Check | Phase |
|---|---|---|
| Z1 | [ ] Every API route checks the role on the server (admin / manager / user). Hidden menus are cosmetic only. A direct request as a "user" to a manager route returns 403 (tested with curl). | 3 |
| Z2 | [ ] Cost price, margin and supplier rates are removed from API responses for the role "user" (not merely hidden in the screen or print). [S8, D-COST] | 3 |
| Z3 | [ ] The company id comes from the session, never from the request body or URL. A request for another company's record returns 404. Tested with two companies and two users. [D4, D10] | 3 |
| Z4 | [ ] Database access is deny-by-default (row level security or an equivalent filter in one data-access layer). | 3 |
| Z5 | [ ] Quotes with a paid invoice cannot be changed or removed; quotes, invoices and POs are voided, never hard-deleted; invoice numbers are never reused. [D6, D-DEL, M14] | 3 |
| Z6 | [ ] Removing a user keeps their audit trail; removing a company is a two-step confirmed admin action and never orphans data. [D10] | 3 |
| Z7 | [ ] Totals, GST and rounding are recalculated on the server from stored rates; the client's numbers are only a preview. [M1-M5] | 3 |

## 4. Input and import validation  [S4, D8, S3]

| # | Check | Phase |
|---|---|---|
| I1 | [ ] Every API field is validated for type, length and range (names 1-120 chars, money 0 to 99,999,999 with 2 decimals, quantities > 0, percentages 0-100, dates ISO, `status` from a fixed list). | 3 |
| I2 | [ ] Record ids are generated by the server and constrained to `^[A-Za-z0-9_-]{1,64}$`. This removes the ids-in-onclick attack (`');alert(1);('`) at the root. [S3, D15] | 3 |
| I3 | [ ] JSON import parses with `Safe.parseJSON` (drops `__proto__`, `constructor`, `prototype`), checks a schema, caps file size (for example 5 MB) and row counts, rejects unknown keys, and applies all-or-nothing. A preview with counts and "N rows rejected" is shown before anything is written. [D8, S4] | 2 |
| I4 | [ ] Imported ids cannot collide with or overwrite existing records of another company; duplicates are reported, not merged silently. [D8, D15] | 2, 3 |
| I5 | [ ] CSV/Excel import (if added) treats every cell as text and never evaluates it. | 3 |
| I6 | [ ] Corrupt stored data fails loudly (error screen plus backup restore hint), it is not overwritten by a seeder. [D9, D11] | 2 |

## 5. Output encoding and script injection  [S2, S3, S5, S6]

| # | Check | Phase |
|---|---|---|
| O1 | [ ] `node tools/scan-unsafe.js --max-unsafe 0` passes: every value that reaches HTML, an attribute, an inline handler, a URL or a style goes through `Safe.esc/attr/js/url/css/num/call` or `Safe.html`. [S2] | 2 (Wave 3) |
| O2 | [ ] `esc()` is not used inside `onclick="...'...'..."` strings anywhere; those use `Safe.js` or `Safe.call`. (Scanner: handler findings.) [S2] | 2 |
| O3 | [ ] No `eval`, `new Function`, or string `setTimeout`; the command palette dispatches through a function table. (Scanner: kind `eval`.) [S3] | 2 |
| O4 | [ ] Every CSV export goes through `Safe.csv`, so cells starting with `= + - @ TAB CR` cannot run as formulas. (Scanner: kind `csv`.) [S5] | 2 |
| O5 | [ ] Print windows are produced by `print.html` + `postMessage` (or a blob URL), not `document.write`; all values in them are escaped; they carry no cost/margin. [S6, M9, D-COST] | 2 |
| O6 | [ ] Download file names are sanitised (`[A-Za-z0-9._-]`), never built from raw customer names. | 2 |
| O7 | [ ] Hostile-name test: create a company, user, customer, brand, product, category, BOM tag and quote note named `<img src=x onerror=alert(1)>` and `');alert(1);('`; visit every screen, print, export. No dialog, no console error, text shown literally. | 2 |
| O8 | [ ] Markup that the server returns (if any) is plain data, never HTML; the browser builds the HTML. | 3 |

## 6. Uploads: company logo and customer documents  [D12, F10-F11]

Today: logo and documents are read with `FileReader` into data URLs and kept in browser storage (documents up to 512 KB), shown as `<img src=data:...>` and `<iframe src=data:...>`; `accept=` is only a hint.

| # | Check | Phase |
|---|---|---|
| U1 | [ ] The server checks the real type by magic bytes: logo PNG/JPEG/WebP; documents PDF/PNG/JPEG. SVG, HTML, XML, JS and office macros are refused (or SVG sanitised and served as an image only). | 3 |
| U2 | [ ] Size limits: logo 512 KB, document 5 MB (nginx `client_max_body_size` slightly above); per-company quota. | 3, 4 |
| U3 | [ ] Images are re-encoded server side (drops EXIF location and embedded payloads). | 3 |
| U4 | [ ] Stored under a random server name outside the web root (or in private object storage); the original name is only metadata and is escaped on output; no path traversal. | 3 |
| U5 | [ ] Served only through an authenticated API route with the right `Content-Type`, `Content-Disposition`, `X-Content-Type-Options: nosniff` and `Content-Security-Policy: sandbox`. | 3 |
| U6 | [ ] The browser shows a document through `blob:` (or the logo as `<img>`), never by writing user data into a new window with `document.write`. | 2 |
| U7 | [ ] A failed save is reported to the user; the profile never stores a `__ref__` placeholder for a logo that did not save. [D12, D11] | 2 |

## 7. Transport and headers  [AUDIT 7]  (details: `docs/CSP_AND_HEADERS.md`)

| # | Check | Phase |
|---|---|---|
| H1 | [ ] HTTPS only; port 80 redirects; certificate auto-renews (renewal tested). | 4 |
| H2 | [ ] CSP in Report-Only with a clean console on all 9 screens and all prints, then enforced at the stage the code allows. | 4 |
| H3 | [ ] `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, `frame-ancestors`, COOP/CORP present on html, js, css and API responses (`curl -sI`). | 4 |
| H4 | [ ] HSTS only after SSL has been stable for a week; ramped 5 min / 1 day / 1 week / 1 year; no `preload`. | 4 |
| H5 | [ ] CORS closed: no `Access-Control-Allow-Origin: *`; the API answers same-origin only. | 3, 4 |
| H6 | [ ] `Cache-Control: no-cache` on html/js/css with `?v=<build>` stamps; `no-store` on API responses with business data. | 4 |
| H7 | [ ] gzip (and Brotli if available) on text assets. | 4 |

## 8. Data, backups, logs  [AUDIT 9, D8, D11, D6]

| # | Check | Phase |
|---|---|---|
| B1 | [ ] Automatic daily database backup, kept at least 14 days, with one copy off the server; uploaded files are included. | 4 |
| B2 | [ ] A restore was tested on a scratch machine in the last 30 days, with the date written in `TRACKER.md`. | 4 |
| B3 | [ ] Backups are encrypted or stored with access limited to the owner and developer. | 4 |
| B4 | [ ] The in-app Backup/Export (complete: products, brands, BOMs, prices, customers, quotes, invoices, POs, settings) works and has been restored in a test. [D8] | 2 |
| B5 | [ ] Write failures (quota, server errors) are shown to the user; nothing is saved silently or half-saved. [D11] | 2, 3 |
| B6 | [ ] Activity/audit log records user, time, action and record id for price changes, quote/invoice status, void, user and role changes. | 3 |
| B7 | [ ] Server logs hold no passwords, session ids or full request bodies; log rotation is on. | 3, 4 |
| B8 | [ ] A concurrent edit by two users gives a "someone else changed this" message instead of overwriting (`updated_at` check). [AUDIT 9] | 3 |

## 9. Platform and supply chain

| # | Check | Phase |
|---|---|---|
| P1 | [ ] No third-party script or style is loaded from a CDN. If one is ever added: pinned version plus SRI hash plus CSP source entry. | 2, 4 |
| P2 | [ ] PHP/Node/OS packages are up to date; `unattended-upgrades` for security fixes; only the developer has SSH access, by key. | 4 |
| P3 | [ ] Rate limiting on the whole API (`limit_req`) and a body size cap; fail2ban or equivalent for SSH and login abuse. | 4 |
| P4 | [ ] A short incident note exists: who is called, how to disable logins, how to restore. | 4 |

## 10. Cross-reference: AUDIT item to checklist item

| AUDIT | Meaning | Checklist |
|---|---|---|
| S1 | client-side login, PIN in plain text, roles not enforced | A1-A5, A10, Z1, D6 |
| S2 | stored XSS through unescaped output | O1, O2, O5, O7 |
| S3 | `eval` of ids from data | O3, I2 |
| S4 | import accepts anything (D8) | I3, I4 |
| S5 | CSV formula injection | O4 |
| S6 | print popups same-origin | O5, U6 |
| S7 | last-admin lockout, PIN prefilled, no validation | A2, A8, I1 |
| S8 | cost/margin visible to every role | Z2 |
| D6, D-DEL | hard delete of quotes/invoices | Z5 |
| D8 | import/export/backup incomplete | I3, I4, B4 |
| D9, D11 | corrupt data overwritten, silent write failures | I6, B5 |
| D10 | company removal orphans data | Z6 |
| D12 | logo and documents in browser storage | U1-U7 |
| D4, D15 | company data leak on switch, id collisions | Z3, I2, I4 |
| Section 7 | CSP, cache, gzip | H1-H7 |
| Section 9 | server replaces persistDB; roles; audit | Z7, B6, B8 |

## 11. Sign-off

| Release | Date | Checked by | Open items (id and reason) |
|---|---|---|---|
| | | | |
