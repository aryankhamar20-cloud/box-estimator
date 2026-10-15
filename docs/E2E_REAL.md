# End-to-end run against the real database (Phase 3, wave C)

`tools/e2e-real/run.js` drives the REAL PHP API (`php -S` on this machine) against the REAL Supabase project (schema `estimator`, the live MySolar 360 project) like a browser would: cookie jar, CSRF token, `X-Requested-With`, `X-Estimator-Company`. It proves, with exact numbers, that the roles, the company walls, the money rules, the numbering, the files and the clean-up work on the real thing. It is written to be run by the CEO **after** the owner has applied the SQL files and created `estimator-config.php`. Nothing in it runs by itself, and it refuses to start unless the owner has said yes in the configuration.

Plain Node 18+ (the machine has 24), no npm packages. PHP 8.2+ with `curl`, `fileinfo`, `mbstring`, `json`, `session` (same as the API).

## 1. What it touches (and what it never touches)

* **Test companies only.** It creates 2 companies named `e2e-<6 hex>-A` and `-B`, **flagged `is_test = true` by the database itself** (function `estimator.e2e_make_company`), and 5 fake logins `e2e-<6 hex>-admin1|manager1|user1|admin2|outsider@e2e.invalid` with random 24 character passwords that exist only in the memory of the run (never printed, never written).
* Every request that names a company carries the id of one of those two companies; the client refuses (and the run stops) if any code ever tried another id. After the run the database is asked whether any fake login wrote anything in a company that is not a test company (`writes outside the test companies: 0`).
* It never reads, changes or deletes a real company, a real login, a real file. Clean-up deletes only `is_test` companies whose name starts with `e2e-`, only logins `e2e-...@e2e.invalid`, only files below `<test company id>/` in the bucket.
* It never runs SQL itself. The only SQL ever run on the project is what the owner pastes (section 2), and that file only adds four guarded functions.

### Two things the design makes unavoidable (read once)
1. **An administrator opens every company** (`estimator.my_company_ids()`), so the two fake administrators are, technically, able to open real companies. The harness switches them to the test company at once after sign-in and never sends a real company id; `GET companies` for an administrator lists all companies (the list is read in memory, never printed).
2. **The API records a sign-in under the company the session starts in**, which for an administrator is the first company, possibly a real one. So each run leaves a few audit rows (`login`/`logout`, entity `session`, user name `e2e-xxxxxx-admin1`, no data) in the audit log of that company. The audit log is append-only; the clean-up does not remove them. The run prints a `note:` line with the count. (A one-line change in the API, recording `login`/`logout` without a company, removes this; it is on the report to the CEO.)

## 2. One-time preparation by the owner

1. The seven migrations are applied and `estimator-config.php` exists (docs/PHASE3_OWNER_STEPS.md).
2. In the Supabase SQL editor run **`tools/e2e-real/sql/e2e_support.sql`** (new query, paste everything, Run). It creates `estimator.e2e_make_company`, `e2e_make_admin`, `e2e_inventory`, `e2e_cleanup` (+ two tiny helpers). They can be called **only with the service key** (revoked from `anon`, `authenticated`, `public`); they refuse every name that does not look like `e2e-<hex>-...` / `...@e2e.invalid`. Safe to run twice. Undo: `tools/e2e-real/sql/e2e_support_rollback.sql`. It was proven on a throw-away PostgreSQL: `UV_SYSTEM_CERTS=1 uv run --with pgserver --with tzdata --with "psycopg[binary]" python tools/e2e-real/db-local-check.py` (89 checks: privileges, name guards, a full life cycle incl. invoices/payments/POs, real data untouched, the last-admin guard, rollback).
3. The current API (since the hardening merge) reads `profiles.must_change_password` and calls `set_must_change_password` / `clear_must_change_password`. These come with the SQL track's next migration, which is **not part of the seven files** applied so far: apply it before the first run, otherwise sign-in itself fails. The harness needs nothing from it beyond what the API needs.
4. Add one line to the local `estimator-config.php` (this is the deliberate "yes, tests may run against this project"):
   ```php
   'E2E_ALLOW' => '1',
   ```
   Optional: `'E2E_SCHEMA' => 'estimator'` (if present it must say `estimator`). Remove the line to switch the harness off again.

## 3. How the CEO runs it

From the repository root (`C:\My solar\Box Estimator`), after `git merge` of this branch:

```
node tools/e2e-real/run.js                       # everything, about 12 to 16 minutes (see the note on sign-in limits)
node tools/e2e-real/run.js --list                # the suites
node tools/e2e-real/run.js --suite money         # only suites whose name contains "money" (the setup step always runs)
node tools/e2e-real/run.js --suite auth,roles
node tools/e2e-real/run.js --cleanup-only e2e-3fa9c1     # remove what one earlier run left (its run id is printed at the top)
node tools/e2e-real/run.js --cleanup-only all            # every e2e- leftover (is_test + prefix only)
node tools/e2e-real/run.js --no-suites           # dry run of the plumbing: gates, companies, logins, clean-up
```
Options: `--config <file>` (default: `ESTIMATOR_CONFIG`, then the folder above the repo, then the repo root), `--php <php.exe>` (or `PHP_BIN`), `--workers <n>` (PHP servers for the parallel-numbering test, default 3), `--api-url http://127.0.0.1:8814` (use an API you started yourself, e.g. `php -S 127.0.0.1:8814 -t api`; by default the harness starts its own `php -S` servers on free ports and stops exactly those).

**Where the keys come from.** Preferably the config file: the harness asks PHP (`tools/e2e-real/config-probe.php`) to print the URL and the service key into a pipe that only this Node process reads. They never appear on a command line, in a file, or on the console (every printed line is also scrubbed of them). Alternative: environment variables `E2E_SUPABASE_URL`, `E2E_ANON_KEY`, `E2E_SERVICE_KEY`, `E2E_ALLOW=1` (+ optional `E2E_APP_ENV`, `E2E_SCHEMA`), used when no `--config` is given; the PHP servers the harness starts then receive them in their own environment (never on a command line). An explicit `--config` never falls back to another file.

**Sign-in limit.** Supabase Auth allows about 30 password sign-ins per 5 minutes per IP address. A full run signs in about 35 times, so the harness keeps its own window of 22 per 5 minutes and prints `pausing N s` when it has to wait (`E2E_SIGNIN_BUDGET` changes the number; the self-test does not wait). This, the 130 s idle-expiry wait and the 60 s export rate-limit wait are why a full run takes 12 to 16 minutes.

**Do not run two copies at the same time against the same project** (they would not collide, but the sign-in throttle and Supabase's rate limits are shared).

## 4. Safety gates (checked before the first request; any refusal = exit 3 and nothing is created)

| gate | refuses when |
|---|---|
| allow | `E2E_ALLOW` is not exactly `1` |
| config-schema | `E2E_SCHEMA` is set to anything but `estimator` |
| api-schema | the API under test (`api/lib/Supabase.php`) talks to another schema |
| credentials | URL or service key missing |
| https / real-not-local | a real run whose URL is not `https://` or points at this machine |
| fake-local | `--fake` aimed at a host other than 127.0.0.1 |
| run-id | the generated run id is not `e2e-<6 hex>` |
| api-local | `--api-url` is not on this machine |
| support-sql | the four `e2e_*` functions are not installed (it tells you to run the SQL file) |
| test-flag | the database reports any company of the run as **not** `is_test`, or without the run prefix (checked after creation, before any suite, and again at the end) |

Banner printed at the start: `REAL DATABASE: only is_test companies are touched`.

## 5. Suites

| suite | what it proves |
|---|---|
| 00-seed | the setup both companies need: masters, 3 prices, template, pricelist, customer, quotes (odd cost figures such as 137.31 so a leak can be recognised) |
| 01-auth | wrong password = same sentence as unknown login; sign-in over a form post / without X-Requested-With / with a foreign Origin refused; cookie `estimator_session` HttpOnly, SameSite=Lax, host-only, Secure by `APP_ENV`; session id changes at sign-in and the old one dies; logout kills the server session; CSRF (none, wrong, empty, no XRW, text/plain, form post, broken JSON); company header required (400) / stale (409 `company_changed`); no access to company B; deactivation signs a person out and reads/writes nothing; an administrator cannot demote themselves; own password change (wrong current, too short, same, no CSRF, new CSRF token, old password dead); throttle with the **outsider only**: 5 tries, the 6th is 429 with `Retry-After`; the code files are not served |
| 02-roles | ~85 routes x admin / manager / user (denied writes shown by contrast: wrong body = 400 for who passes the gate, 403 for who does not); anonymous = 401 everywhere; the outsider cannot sign in; company B ids are never readable or writable from company A (404/403/409) and bodies with a `company_id` are refused; a quote cannot mix masters/customers of another company; archived company = read-only with the right sentence and permissions; cost privacy key by key with the manager as positive control; sell prices equal cost x 1.235 rounded |
| 03-masters | units / categories / BOM groups / brands / products CRUD with the 409 lock, duplicates, in-use delete 409, deactivate; the price matrix (`{saved, cleared}`, all-or-nothing, 3 decimals, duplicates, deleted product takes its prices); templates (lock, cost fields hidden from users); pricelists (copy, count, lock, assignments move a customer, delete refused when a quote used it); settings (lock, validation, GST 0, markup needs its own stamp); logo (hash, headers, SVG and oversize refused); drafts private; notes |
| 04-customers-docs | customer validation (all bad fields together), GSTIN unique per company, lock, who may edit/archive, paging, search; documents PDF/PNG/JPEG/WebP: sha256 and size exact, stream bytes identical, `nosniff`, CSP `sandbox`, PDFs as attachment; 15 attack files (SVG, SVG as PNG, PNG/PHP/JS polyglots, script in a PNG text chunk, HTML as JPG, GIF, EXE as PDF, PDF with JavaScript/Launch, empty, text, 40000 x 40000 px, truncated, 5 MB + 1, 8 MB) all refused and **nothing of them in Storage**; stored paths checked with the service key (`<company>/customers/<id>/<uuid>.<ext>`); another company cannot fetch or void a file; void needs a reason and removes the file from every list/stream |
| 05-money | **needs real SQL.** All 97 `compare` fixtures of `tests/fixtures/totals-fixtures.json` through `POST quotes/preview` against `js/totals.js` field by field (and the file itself against `js/totals.js` first), the 11 `reject` fixtures = 400, a sample saved and read back; a priced quote with freight/discount/GST equals `js/totals.js`; rate order (typed > fixed template > pricelist > matrix > missing); frozen rates and GST after a price change, re-price; status machine; edit rules; two editors (409); financial-year rollover (`INV/2025-26/0001`, `INV/2026-27/0001`), date order; invoices, part/full payments, overpay refused, dates, reversal lines, void and restore of invoices and quotes with cascade and blocks; purchase orders (consolidation 12 / 2 / 1, received quantities move the status, quote-changed flag); **20 parallel creates over 3 sessions on 3 PHP servers**: quote and invoice numbers have no gap and no repeat, and the whole company's numbers run 1..N; dashboard figures equal the sums of the lists |
| 06-export | gates (a user, an anonymous visitor, unknown list/format/option, a manager asking for users/company/files, a foreign company header); every list as CSV (UTF-8 BOM, `text/csv`, safe attachment name, `nosniff`, `no-store`, `X-Export-Rows` = data rows = the list's own total); the formula-injection guard on every cell (a customer whose texts start with `=` `+` `@` comes out with a leading apostrophe); cost figures only for cost roles; nothing of company B; the 11th export of a minute = 429 + `Retry-After`; users export; **the whole-company backup**: `{"data":...,"meta":...}`, `meta.sha256` = SHA-256 of the data bytes, every `meta.counts` entry = rows in the file = the lists, derived quote/invoice counters = the highest numbers, no token or password key; the files manifest = exactly the files in Storage; JSON and lines parts; every export left an `export` audit row. Skipped with a note while `importexport.php` is the 501 skeleton (this build has it built; import itself is still 501 and is not tested) |
| 07-session | idle expiry with a 1 minute limit on an extra PHP server (about 130 s); the must-change-password gate (a login created by an administrator carries a temporary password: every route but `auth/me`, `auth/logout`, `auth/change-password` answers 403 `must_change_password`; wrong/short new password does not lift it; a good change does and everything works; an administrator's reset locks the person again; the user list shows the flag). Skipped with a note when the API build has no `must_change` |
| 99-scans | **every response of the whole run** (not a suite you select): no key, token or password; no cost key or cost figure for role `user`; `nosniff` / `no-referrer` / `no-store` headers; no 5xx |

## 6. Expected output (shape)

```
 BOX ESTIMATOR END-TO-END  |  REAL DATABASE: only is_test companies are touched
 target schema: estimator  |  configuration from: config file  |  run: e2e-3fa9c1
starting the PHP API (php -S, 3 server(s) on free 127.0.0.1 ports)
  creating two test companies and the fake logins (names start with e2e-3fa9c1)
  sandbox verified by the database: 2 companies flagged is_test, 4 fake profiles
00-seed            ok     26 assertions, 4.1 s
01-auth            ok     100 assertions, 19 s
...
  cleanup: 2 companies, 4 profiles, 5 Auth logins, 3 stored files removed
suite             assertions  failed  time    result
...
TOTAL             <n>         0       <s>     leftovers: 0   writes outside the test companies: 0
RESULT: PASS
```
Exit codes: `0` pass, `1` an assertion failed, `2` infrastructure problem, `3` a gate refused, `4` configuration unreadable, `5` leftovers remain.

## 7. Reading a failure

A failure line is `FAIL [step] what was checked (HTTP status "server sentence", wanted ...)`. `[step]` is the part of the suite. Typical meanings:
* `HTTP 403, wanted 400` in 02-roles: a role passes a gate it should not (or the body check runs before the gate). That is a real finding.
* `differs in: ...` in 05-money: the line shows the server's numbers and the numbers of `js/totals.js`; the fixture id (`f0xx`) and its label say which rule.
* `cost leak for role user` in 99-scans: the route and the JSON path of the key/number are printed.
* `SANDBOX BREACH`: stop; a fake login wrote in a non-test company (see `docs/E2E_REAL.md` section 1 for what is normal).
* `RUN STOPPED: ...` (exit 2): sign-in refused by Supabase (rate limit, `.invalid` address refused, password policy), a PHP server did not start, a function missing. The clean-up still runs.
After any non-zero exit read the last lines: `leftovers: 0` means the project is clean; otherwise run `--cleanup-only <run id>`.

## 8. Clean-up and leftovers

Every suite voids what it can through the API (documents) and the final clean-up removes everything else in this order: Storage files of the test companies (Storage API), then `e2e_cleanup(prefix)` (all rows of the test companies, the fake profiles, their throttle rows), then the fake logins in Supabase Auth (Auth admin API), then it asks the database for what is left. What stays on purpose: the append-only **audit rows without a company** (sign-in events of the fake logins) and the few sign-in rows described in section 1. A company that carries the prefix but is **not** flagged `is_test` is never touched; it is reported (`WARNING ... NOT flagged`).

## 9. What it does NOT test

The browser UI (screens, themes, widths, keyboard), the deployed Contabo server (nginx, PHP-FPM, HTTPS, headers set by nginx), backup/restore, MySolar 360, e-mail, and anything that needs a real person. It exercises the API on this machine; the headers `nginx` adds and the `Secure` cookie on https are checked in Phase 4. Real Supabase rate limits (sign-ins per IP) can stop a run on a busy IP: wait five minutes and run again.

## 10. The self-test (no database)

`node tests/e2e-real/selftest.js` (about 9 minutes; `--quick` = gates and mutations only, 1 minute) runs the harness for real against the fake Supabase of `tests/php`, fronted by `tests/e2e-real/fake_front.php` (which adds the `e2e_*` functions and the service-key Storage calls). In that `--fake` mode the suites that need real SQL semantics (05-money; the parts of 02/03 that rely on foreign keys, in-use rules, exact sell rates) are skipped and say so; everything else runs for real. `node tests/e2e-real/smoke-suites.js` (seconds, no server) runs every suite, including 05-money which `--fake` skips, against a client that answers anything, so a typo or an undefined name in any suite is found without a database; the self-test starts with it. The self-test proves: no `E2E_ALLOW` / `E2E_ALLOW=0` / wrong schema / API on another schema / no key / non-local URL = exit 3 with **zero requests** reaching the fake; a company the database did not flag is refused; missing support SQL is refused; a real company with data, a real admin and a real login are byte-for-byte untouched and no request ever carried the real company id; no e2e rows, logins or files remain; the fake service key never appears in the output; `--cleanup-only` removes only flagged prefixed leftovers and warns about an unflagged lookalike; and seven mutations (each safety gate removed in a temp copy) make the gate scenarios fail.
