# Box Estimator API - build notes (Phase 3, wave A)

The PHP API in `api/` (PHP 8.2 compatible, no composer). Contract: `docs/phase3/API_CONTRACT.md`. This file says how to run it, what it does that the contract does not say, where it differs, and what it needs from the database. Nothing here was run against Supabase or any server: the tests use a fake on 127.0.0.1.

**Invoicing removed 2026-10-22, see archive/invoicing/README.md** (no invoice or payment routes; settings refuse `invoice_prefix` / `invoice_due_days`; the database keeps its invoice tables and functions, the app no longer calls them).

## 1. Layout

```
api/index.php            front controller (CSRF / X-Requested-With / same-origin checks, error mapping)
api/lib/                 Config Router Http Session Supabase Guard Audit V Files   (fork of MySolar 360's libs, see API_CONTRACT 1.1)
api/routes/              auth users companies bootstrap settings masters pricelists customers quotes purchases dashboard importexport
tests/php/run.php        the test runner (no PHPUnit, no composer)
tests/php/mutation_check.php   mutation proof (rule 24)
tools/check_no_service_key.py  key-leak gate, tools/php-lint.sh   php -l on every PHP file
```
Every file starts with `if (!defined('ESTIMATOR_APP')) { 404 }`. Route files are loaded by name from `index.php` (a stray file in `routes/` is never run).

## 2. Run it locally

```
php -S 127.0.0.1:8814 -t api            # routes through api/index.php; the front end calls /api/...
```
Needs `curl`, `fileinfo`, `mbstring`, `json`, `session`. The config file is read from `ESTIMATOR_CONFIG` (absolute path), else `<folder above the site folder>/estimator-config.php`. A config file inside `api/` is refused. Example (placeholders only, never commit a real one; the file is outside the repo):

```php
<?php
return [
    'SUPABASE_URL'         => 'https://YOUR-PROJECT.supabase.co',
    'SUPABASE_ANON_KEY'    => 'paste-the-anon-key-here',
    'SUPABASE_SERVICE_KEY' => 'paste-the-service-key-here',   // Auth admin API, sign-in audit events, sign-in throttle. Nothing else.
    'APP_ENV'              => 'development',                   // 'development' only on your own machine: allows the session cookie over plain http.
];                                                             // anything else (or missing) = production = Secure cookie
```
Optional keys (see `estimator-config.php.example` at the repo root, which is the only config file in git): `ALLOWED_ORIGINS` (extra Origin hosts), `PAGE_SIZE` (default 1000), `SESSION_IDLE_MINUTES`. The real file lives **outside the repo** on a developer machine (for example `C:\secrets\estimator-config.php`, passed with `ESTIMATOR_CONFIG`) and on the server at `/www/estimator/estimator-config.php` (owner www, mode 640, outside the web root, path given by nginx as `fastcgi_param ESTIMATOR_CONFIG`). `.gitignore` ignores `estimator-config.php`.

Local run: `ESTIMATOR_CONFIG=/path/outside/repo/estimator-config.php php -S 127.0.0.1:8814 -t api`. Never point a test at the real project.

Tests: `php tests/php/run.php` (about 5 minutes; `--only=TEXT` runs part, `--api=DIR` tests another copy), `php tests/php/mutation_check.php` (about 4 minutes), `bash tools/php-lint.sh`, `python tools/check_no_service_key.py`. The runner starts two servers on free 127.0.0.1 ports (the API and `tests/php/fake_supabase.php`), prints both PIDs and stops them.

## 3. nginx

The final text is in `deploy/nginx/` (checked by `node tools/nginx-lint.js`): the vhost has `location ^~ /api/ { include snippets/estimator-php.conf; }` with a nested `location ~ ^/api/(settings/logo|customers/[0-9]+/documents)/?$ { client_max_body_size 8m; ... }` (1m everywhere else), and the snippet `deploy/nginx/snippets/estimator-php.conf` hands EVERY `/api/*` request to `api/index.php` with `fastcgi_param ESTIMATOR_CONFIG /www/estimator/estimator-config.php` (the variable is ESTIMATOR_CONFIG; the old placeholder said MYSOLAR_CONFIG). nginx owns `Cache-Control`, `X-Content-Type-Options` and `Referrer-Policy` (`fastcgi_hide_header`); the headers and CSP live in `snippets/estimator-security-headers.conf`. Runbook: `docs/DEPLOY_PLAN.md`.
PHP-FPM pool: own `session.save_path`, `upload_max_filesize 6M`, `post_max_size 7M`, `session.gc_maxlifetime` at least 28800 (`deploy/aapanel/estimator.user.ini`).

## 4. How a request is checked (in this order)

1. `Http::requireSameOrigin()`: an Origin/Referer of another host on a non-GET call: 403.
2. Non-GET: header `X-Requested-With: XMLHttpRequest` (else 403, sign-in included); body must be JSON (multipart only on `POST settings/logo` and `POST customers/{id}/documents`; else 415).
3. Signed in + non-GET (not sign-in): header `X-CSRF-Token` equal to the session's token (`hash_equals`), else 403 "Reload the page". The token comes with `auth/login`, `auth/me`, `bootstrap` (`csrf_token`) and `auth/change-password` (a new one: the session id is regenerated).
4. The route: `Guard::` first (401 no session, 403 role/archived company, 409 stale tab via `X-Estimator-Company`), then `V::only` (unknown key = 400) and the validators, then Supabase with `Session::token()`.
5. Every JSON answer passes `Guard::scrub()`: for a signed-in role `user` all cost keys (`cost unit_cost markup_pct markup_applied rate_override rate_source default_markup_pct avg_markup_pct cost_total prices ...`) are removed, whatever the database returned. The database stays the first line (zero rows from cost tables).
6. Errors: `{"error": "..."}` (+ `code` on 409, + `fields` on 400). Unknown/internal errors are a generic 500 with a reference; the detail goes to the PHP error log only.

Cookie: `estimator_session`, HttpOnly, SameSite=Lax, Secure (unless APP_ENV=development on plain http), host-only, id regenerated at sign-in. Session-only (no Expires), path `/`.

Session lifetime (S14): the clocks are checked in `Session::start()`, which `index.php` calls on EVERY request that carries a cookie, before any route. **Absolute**: `SESSION_MAX_HOURS` (default 12) after sign-in (or after the last password change, which signs in again); use never extends it. **Idle**: `SESSION_IDLE_MINUTES` (default 120) since the last request (the stamp is written back at most every `min(5 min, idle/4)`). A session found over is destroyed (file deleted, Supabase token revoked, cookie cleared) and the call answers `401 "Your session has ended. Please sign in again."` (a stranger without a cookie gets "Please sign in."; a token Supabase refuses gets the same ended sentence). A value that makes no sense falls back to the default, never to "off". A password reset by an admin does not end the person's open sessions (PHP cannot list another user's sessions); these two clocks bound them. `Cache-Control: no-store` is sent on every answer; the Supabase refresh token never leaves PHP.

Must-change-password (S14): `users` (create with a password, not a linked login) and `users/{id}/reset-password` (not one's own) call `estimator.set_must_change_password(p_user_id, true)` with the admin's token. Sign-in, `auth/me` and `bootstrap` read `profiles.must_change_password` into the session; every answer's profile carries `must_change_password`. While it is set, EVERY route except `auth/login`, `auth/me`, `auth/logout`, `auth/change-password` answers `403 {error: "Choose a new password before you continue.", code: "must_change_password"}` (checked in `index.php` before the router). A successful `auth/change-password` signs in again with the new password (new session id, new CSRF token, new absolute clock) and calls `estimator.clear_must_change_password()`; if that call fails the answer carries `must_change_password: true` and the lock stays. An open session picks the flag up at its next `auth/me` / `bootstrap`. Sign-in throttle 5 per email / 20 per IP / 15 min through the service-key rpc functions (fails open and logs `[estimator][throttle-unavailable]`); `auth/change-password` uses the same counter. `REMOTE_ADDR` only, never `X-Forwarded-For`.

## 5. Routes as implemented (96: the contract's 91 + 3 that the final SQL and the mock added + export/company and export/files)

Role: any = any active member of the active company, mgr = admin or manager, adm = admin. "scope" = needs the session's active company (403 if the login has none; 409 for a stale `X-Estimator-Company`; writes also 403 in an archived company). Common errors not repeated: 400 bad input / unknown key, 401, 403, 409 stale `expected_updated_at`.

| Method path | Role | Answer / notes |
|---|---|---|
| POST auth/login | none | 200 profile (below); 400; 401 vague; 415 not JSON; 429 + `Retry-After` |
| POST auth/logout | any | 200 `{ok}`; audit row is written before the token is revoked. With Hub sign-in on the answer also carries `hub: {mode, legacy_form, logout_url?}` |
| GET sso/login | none | Admin Hub sign-in (inert, 404, unless `HUB_AUTH_MODE` is `hub` or `both`). Browser navigation: sets the `__Host-estimator_sso` cookie (state + PKCE verifier, 10 min) and 302s to the Hub. Not in `tests/php/lib/Routes.php` (that table is the 90-route contract; `sso` is covered by `cases/hub_sso_test.php`) |
| GET sso/callback | none | Same switch. `?code&state` from the Hub (also served as `/sso/callback`, the address the Hub redirects to): redeems the one-time code server to server (X-Hub-App / X-Hub-Key), verifies the assertion, maps the Hub role, checks the person's own JWT and the estimator profile, opens the session (new id, CSRF token, absolute clock), 302 to `/`. A refusal is a plain HTML page (400, 403, 502, 503), never JSON. With Hub sign-in on, every 401 and the logout answer carry `hub`; in `hub` mode with the form closed `auth/login` and `auth/forgot` answer 403 |
| GET auth/me | any | 200 profile; 401 if deactivated since |
| POST auth/forgot `{email}` | none | ALWAYS 200 `{ok, message}` (known or unknown address; a mail error is hidden too); 400 bad address; 429 (sign-in throttle, Retry-After). The server asks Supabase `/auth/v1/recover` with `redirect_to` = `PASSWORD_RESET_URL` (default `https://<first ALLOWED_ORIGINS host>/`, else `https://estimator.mysolarhome.net/`) |
| POST auth/reset `{access_token, password}` | none | the e-mailed link's token + a new password (8 to 72): 200 `{ok}` (no session started, an administrator-set lock is lifted); 400 bad/expired link or bad password; 429. The browser takes `#access_token=..&type=recovery` out of the address bar at once and keeps it in memory only; the server never logs or stores it |
| POST auth/change-password | any | 200 `{ok, csrf_token}`; 401 wrong current; 429 |
| GET users | adm | `[{id,email,full_name,role,is_active,companies,created_at}]` |
| POST users | adm | 201 user; 409 `exists_in_auth` / `exists`; non-admin needs >= 1 company; a failed row step deletes the Auth user it just made |
| PATCH users/{uuid} | adm | `{ok}`; 400 own demotion/deactivation; 409 `last_admin`; 404 |
| POST users/{uuid}/reset-password | adm | `{ok}`; 404 |
| GET companies | any | `{active, companies:[{id,name,is_active,archived,role}], can_manage}` |
| POST companies/switch | any | same shape; 403 not yours; archived may be opened |
| POST companies / PATCH companies/{id} | adm | same shape (+ `created`); 409 `exists` / `last_company`; 404 |
| GET bootstrap | any | see 6 |
| GET settings / PATCH settings | any / adm | settings (+ cost fields for cost roles); 503 no row; PATCH needs `expected_updated_at`, markup also `cost_expected_updated_at` (checked first) |
| GET/POST/DELETE settings/logo | any / adm / adm | image stream (private, 5 min) / 201 `{has_logo, updated_at}` / 204 |
| units, product-categories, bom-groups: GET, POST, PATCH {id}, DELETE {id} | any, mgr, mgr, mgr | 409 duplicate / `in_use` (rpc `delete_master`) |
| brands, products: GET, POST, PATCH {id}, DELETE {id} | any, mgr, mgr, mgr | same |
| GET prices / GET sell-prices / PUT prices | mgr / any / mgr | PUT = one rpc `save_price_cells`, `{saved, cleared}`; sell-prices pages through the 1000-row cap |
| bom-templates: GET, GET {id}, POST, PUT {id}, DELETE {id} | any, any, mgr, mgr, mgr | `rate_override` only for cost roles; POST 201 `{id, updated_at}` |
| pricelists: GET, GET {id}, POST, PATCH {id}, PUT {id}/prices, PUT {id}/assignments, DELETE {id} | any, any, mgr x5 | prices of a list only for cost roles; assignments = one rpc `set_pricelist_customers`; 409 when a quote used the list |
| customers: GET (paged `{rows,total}`), GET {id}, POST, PATCH {id} | any (a user edits only own) | 409 GSTIN exists; user `is_active` = 403 |
| customers/{id}/documents: GET, POST (multipart), GET {docId}/file, DELETE {docId} | any, any, any, mgr | file types by magic bytes; stream with `nosniff`, CSP sandbox, PDFs as attachment; DELETE voids |
| quotes: GET, GET {id}, POST preview, POST, PUT {id}, POST {id}/status | any | money only by the database; user sending markup/cost = 403; void needs a reason; `qno` (hand-typed number) manager/admin only, create |
| POST quotes/{id}/restore | adm | rpc `restore_quote`: a void quote (and the POs that went void with it) comes back |
| quotes/{id}/notes: GET, POST, DELETE {noteId}; drafts/{key}: GET, PUT, DELETE | any | drafts private to the user; PUT accepts and ignores `expected_updated_at` |
| purchase-orders: GET (each list row also carries `items`: the order's lines in line order, one extra read for the page), GET {id}, POST quotes/{id}/purchase-order, PATCH {id}, PATCH {id}/items/{itemId}, POST {id}/void, POST {id}/reviewed | mgr | line lock = the line's own `updated_at`; PO status `ordered`/`pending` by hand, `partial`/`complete` follow the received quantities (database); line fields `received_qty vendor po_note note`; `reviewed` = rpc `po_mark_reviewed` |
| GET dashboard / GET activity | any | dashboard: quote figures only for a user; activity: user gets `{rows:[],total:0}` without a database call |
| GET export/{entity}?format=csv\|json&part=header\|lines | mgr (users: adm; prices: cost roles) | built (S13): CSV with UTF-8 BOM and neutralised cells, or JSON; attachment + nosniff + `X-Export-Rows`; `<entity>_<company-code>_<date>.csv`; read in pages (keyset on id); 10 a minute per person (429 + Retry-After; `EXPORT_RATE_PER_MIN`, `EXPORT_RATE_DIR`); audited as `export` with the row count; unknown query keys are 400 |
| GET export/company, GET export/files | adm | built (S13): one JSON document `{"data":..,"meta":..}` (meta.sha256 over the data bytes) with every table of the active company, and the list of stored files (key `path`, sha256, no bytes). See docs/PHASE3_BACKUP_RESTORE.md |
| POST import/preview, POST import/commit | adm / adm | 501 skeletons (Phase 5), checks already in place |

## 6. Shapes the front end reads (tools/mock-api.js, js/store.js)

* `auth/login`, `auth/me`: `{id, email, full_name, name, role, can_see_cost, permissions, active_company_id, csrf_token}`.
* `permissions` (the names `_userCan` asks about), decided by the server: admin `view quote view_cost edit_masters delete_masters manage_users delete_company edit_profile sales_admin`; manager `view quote view_cost edit_masters sales_admin`; user `view quote`. An **archived active company** removes `quote edit_masters delete_masters edit_profile sales_admin`.
* `bootstrap`: `{profile, me (same), permissions, active_company_id, companies:{active, companies:[{id,name,is_active,archived,role}], can_manage}, settings (has_logo, no storage path), units, categories, bom_groups, brands, products, bom_templates[+items], pricelists[+customer_ids]}` plus, for cost roles, `prices`, `default_markup_pct`, template `rate_override`; for role user `sell_prices`. A login with no company gets only the first five keys.
* 409 `code`: `stale`, `company_changed`, `exists`, `in_use`, `exists_in_auth`, `last_admin`, `last_company`. 400 `fields`: `{field: sentence}` on customers, settings, users, companies, sign-in.

## 7. Deviations from docs/phase3/API_CONTRACT.md

0. **SQL is authoritative** (db/README.md, merged from p3-sql): edit rules, void cascade, restore functions, hand-typed quote number and the PO statuses follow the SQL; the API only checks shapes and maps `PT400/403/404/409`, `23503`, `23505`, `23514`, `42501`.
1. **CSRF / XRW / content type** added (section 4); sign-in answers 415 for a non-JSON body.
2. **Answer shapes** of sign-in, me, bootstrap and the company list carry the extra fields of section 6 (the contract's bootstrap listed `profile` and `companies` only). Sign-in additionally needs `X-Requested-With`.
3. **JSON body limit 1 MB for every JSON route** (413). The contract's import limit of 2 MB cannot be met until that route is built (Phase 5 may raise it for `import/*`).
4. **Prices and pricelist assignments** use the database functions `save_price_cells` and `set_pricelist_customers` (one transaction each) instead of the contract's loop of per-cell requests ("known gaps" list of the contract).
5. **Audit**: every write route calls `Audit::record()` except the ones whose database function already writes the richer business event (CEO confirmed; the SQL track verified that `restore_quote` and `po_mark_reviewed` write their own audit events, so **these rely on the SQL audit** and have no PHP event) (`save_quote`, `set_quote_status`, `create_po_from_quote`, `void_purchase_order`) and the draft auto-save. Contract rows marked `db` still get an API event too (`create`, `update`, `delete`, `update_prices` ...). A PHP-side test (`every write route leaves an audit trail`) enforces the list.
6. `X-Estimator-Company` is **required** on every company route, reads and writes (CEO decision 2026-10-16): missing or empty = 400 "the page did not say which company it is showing", different from the session's company = 409 `company_changed`; it never chooses the company. `bootstrap`, `companies`, `auth/*` and `users` do not use it. A login with no company still gets 403 first.
7. Void times of documents and notes are sent by PHP as a placeholder and replaced by the database trigger `void_stamp()` (which closes the contract's "known gap").
8. A user (role) sending `markup_pct`, `unit_cost_override`, `default_markup_pct` with a value gets **403 before the database is called**; an explicit `null` is accepted and not forwarded.
9. Uploads are stricter than the contract: no bytes after the end of an image, no `<script`/`<?php` inside an image, PDFs with `/JavaScript /Launch /EmbeddedFile /OpenAction /AA` refused, images at most 4000 x 4000.
10. `users` POST needs at least one company unless the role is admin (as the mock).
11. Mock/contract differences, following the mock: `fields` on 400, `code` on 409, `companies` object with `active/can_manage`, `permissions`, `name`, rating/priority accepted as numbers (stored as text), drafts accept `expected_updated_at`. **Not implemented from the mock**: `PATCH companies/{id}` with `expected_updated_at` (the Store never sends it; the companies row has `updated_at` if wanted), error sentences end without a full stop ("Incorrect email or password"), 429 text says minutes of the real wait.

### Masters port (js/srv-masters.js, tools/mock/settings.js and prices-pricelists.js)
* Settings: `validity_days` (whole number 1-3650) and `default_discount_pct` (0-100, 2 decimals) are read and written (GET, PATCH, bootstrap `settings`); company profile fields `bank_name` (120) and `bank_account` (40).
* Number prefixes (`quote_prefix`, `po_prefix`) follow the SQL check: 1-8 letters or digits, a hyphen only inside, **case preserved** (`^[A-Za-z0-9]([A-Za-z0-9-]{0,6}[A-Za-z0-9])?$`).
* Pricelists: every header has `created_at`; admin/manager also get `price_count` (list, get one, and the create / patch answers), read as an embedded count `pricelist_prices(count)` in the same request (needs the composite foreign key to be known to PostgREST: check on the first run against the real project; a user's request never asks for it). `GET pricelists/{id}` adds `prices` for cost roles; `PUT .../assignments` answers `{customer_ids}` (sorted); deleting a list a quote used is 409 `in_use`.
* `DELETE settings/logo` answers 204 with the new stamp in the response header **`X-Updated-At`** (a 204 has no body); `POST settings/logo` answers 201 `{has_logo, updated_at}`.
* nginx: `client_max_body_size` must be at least **7m** (logo 1 MB, documents 5 MB, plus form overhead); the block in section 3 has it. PHP: `upload_max_filesize 6M`, `post_max_size 7M`.

### Customers (tools/mock/customers.js, js/srv-customers.js)
* No delete route: a customer is archived (`is_active=false`, manager). Counters `quote_count` and `doc_count` are read-only (a write that sends them is a 400).
* Reads come from `estimator.v_customers` when the config key `USE_V_CUSTOMERS` is `1` (set it after the SQL view is applied; until then the table is read and the counters are absent). Writes always go to the table; their answers are re-read from the view so they carry the counters. Order: `name asc, id asc`.
* Documents list returns `void_reason`, `void_at`, `sha256`, newest first. Upload sentences are the mock's: `Send the file as a form upload.`, `Choose a file to upload`, `The file must be between 1 byte and 5 MB`, `Only pdf, png, jpg, webp files are accepted`, `The image could not be read, or is larger than 4000 x 4000 pixels`, `Document type cannot contain < > or ".` (+ `fields`), `The title cannot contain < > or ".`; unknown form fields are refused; the title defaults to the document type (the file name never reaches the database).
* Field errors are answered together: `{error: "Please correct the highlighted fields.", fields: {...}}`; archive and restore are audited as `archive` / `restore`.

## 8. What the API needs from the database (checked against `C:\My solar\Box Estimator-wt\p3-sql\db\migrations`, all present with the same names and argument names)

Functions (all through PostgREST rpc with the user's token unless noted): `login_throttle_begin(p_email,p_ip)`, `login_throttle_clear(p_email)` (**service key**); `set_user_companies(p_user,p_ids)`; `create_company(p_name)`; `sell_prices(p_company,p_pricelist)` (GET, paged with `order/limit/offset`); `delete_master(p_company,p_kind,p_id)` with kinds `unit category bom_group brand product`; `save_bom_template(p_company,p_id,p_expected,p_header,p_items)`; `save_price_cells(p_company,p_pricelist,p_cells)`; `set_pricelist_customers(p_company,p_pricelist,p_customer_ids)`; `compute_quote(p_company,p_quote_id,p_input,p_reprice)`; `save_quote(p_company,p_quote_id,p_expected,p_input,p_reprice)`; `get_quote(p_company,p_id)`; `set_quote_status(p_company,p_quote_id,p_expected,p_status,p_reason)`; `create_po_from_quote(p_company,p_quote_id)`; `void_purchase_order(p_company,p_id,p_expected,p_reason)`; `get_purchase_order(p_company,p_id)`; `dashboard(p_company)`.
Also called: `restore_quote(p_company,p_quote_id,p_expected)`, `po_mark_reviewed(p_company,p_id,p_expected)`. Not called: `master_usage`, `people`, `admin_set_counter` (no route in the contract or the mock).

Tables read or written with the user's token (columns as in the route files): `profiles(user_id,email,full_name,role,is_active,created_at,created_by)`, `companies(id,name,is_active)`, `user_companies(user_id,company_id)`, `company_settings(...)`, `company_cost_settings(default_markup_pct,updated_at)`, `units`, `product_categories`, `bom_groups`, `brands`, `products`, `prices`, `bom_templates`, `bom_template_items`, `bom_template_item_costs(item_id,rate_override)`, `pricelists`, `pricelist_prices`, `pricelist_assignments`, `customers`, `customer_documents(... sha256, void_at, void_reason)`, `quote_notes`, `quote_drafts(company_id,user_id,draft_key,payload)` (upsert on `company_id,user_id,draft_key`), `quotes` (list columns, and `pricelist_id` for the delete check), `purchase_orders`, `po_items(... po_note, updated_at)`, `audit_log` (insert with `return=minimal`; also read by `activity`). The service key writes `audit_log` rows with `source='auth'` and `company_id` null.
Every table with a row lock needs `updated_at` that the client can send back verbatim (`updateLocked` filters `updated_at=eq.<stamp>`).
Storage: private bucket `estimator-files`; paths `<company>/logo/<uuid>.<ext>` and `<company>/customers/<customerId>/<uuid>.<ext>`; the user's token uploads (`POST object/estimator-files/...`, `x-upsert: false`), downloads (`GET object/authenticated/...`) and deletes.

## 9. Known limits and risks

* **Note for the owner (Supabase max rows):** Supabase > Settings > API has a "max rows" cap (default 1000). The API reads long lists page by page with `PAGE_SIZE` (default 1000). **`PAGE_SIZE` must be at most the project's max-rows value**: if it is larger, the first page comes back short and the list is cut without any error. Leave both at 1000 unless the cap was changed.
* Supabase caps a response at 1000 rows by default; every list that can be longer is fetched page by page (`selectAll`, `selectManyAll`) with a deterministic `order`. If the project's max-rows setting is lower than 1000 the paging still works only if it is >= 1000: check the setting.
* Writes that touch two tables in the API (settings + default markup; user profile + memberships) are not one transaction. Both stamps of the settings form are checked before anything is written; a failed profile or membership step removes a login the request just created (never one that already existed). Tests: `routes_config_test.php`.
* Audit rows are written after the response (`fastcgi_finish_request`); a PHP process killed in that window loses them (logged otherwise, `[estimator][audit-failed]` with the whole row).
* The fake Supabase proves what the API *sends* and how it reacts; the SQL behind it is tested by the SQL track. First run against the real schema: a smoke test per route by the CEO, with a test company only.

## 10. Mismatches between db/README.md (and the SQL) and the mock (tools/mock/*.js), for the CEO

1. **Restore rights**: SQL and README: `restore_quote` is admin only; the mock lets a manager restore (`needMgr`). The API follows the SQL (403 for a manager).
2. **Restore a purchase order**: the mock has `POST purchase-orders/{id}/restore`; the SQL has no such function (a void PO comes back only with `restore_quote`). The API has no such route.
3. **Hand-typed quote number**: the SQL takes `qno` in the quote (manager/admin, create); the mock's `QUOTE_KEYS` has no `qno` and always numbers by itself. The API forwards `qno` (user: 403).
4. **PO statuses**: SQL `pending / ordered / partial / complete` (+ void by `void_at`), `ordered` set by hand; the mock filters `pending / partial / complete / void` and refuses any hand-set status. The API accepts `ordered`/`pending` on PATCH and all five in the list filter.
5. **PO line note**: SQL has `po_items.po_note` (the prototype's poNote) next to `note`; the mock's line PATCH knows only `received_qty vendor note`.
6. **BOM template lines**: SQL `save_bom_template` items carry `note, rate_override, fixed_rate, markup_pct`; the mock templates have `rate_override` only. All three are cost-side (hidden from role user).
7. **Machine codes on 409**: the mock invents many (`not_editable locked invoiced transition paid received has_invoice not_won overpay void already_void restore quote_changed has_po quote_void not_void not_changed`); the SQL raises plain sentences with `PT409` only. The API passes the sentence and adds only the codes it can know (`stale company_changed exists in_use exists_in_auth last_admin last_company`). The Store acts on `stale` and `company_changed` only.
8. **Quote JSON**: `get_quote` returns `qno_manual` and `prev_status`; the mock deletes `prev_status` from its answers.
9. **Limits**: mock accepts 50 BOMs x 300 lines; the API checks 100 x 500 and the SQL has the last word.
10. The mock accepts `PUT drafts` and `PATCH companies` with `expected_updated_at`; the API accepts it on drafts (ignored), not on companies (the Store never sends it).
