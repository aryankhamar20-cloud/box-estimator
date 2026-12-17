# Box Estimator API contract (Phase 3 DRAFT)

Status: DRAFT for review. Nothing here is built, deployed or applied. Read `DESIGN.md` first (decision ids E1-E12 are used below). Modelled on MySolar 360's `docs/API_CONTRACT.md`; where Box Estimator differs it says so.

Route skeletons (syntax-checked with `php -l`): `phase3/api/estimator_*.php` + `phase3/api/lib/V.php` + `phase3/api/lib/Files.php`. SQL they call: `phase3/migrations/`.
**Route count: 91** (auth 4, users 4, companies 4, bootstrap 1, settings 5, masters 28, pricelists 7, customers 8, quotes 12, invoices 7, purchase orders 6, dashboard 2, export/import 3).

## 1. How it is built (same as 360)

```
Browser  --fetch('/api/...', session cookie)-->  PHP (estimator.mysolarhome.net/api)
PHP      --cURL + the user's own JWT (Session::token()), Accept-/Content-Profile: estimator-->  Supabase REST
Postgres --RLS (second layer, authoritative)-->  schema `estimator`
```
- Every handler: `Guard::` check first, validate and cast every input (400, never coerce), `Session::token()` on every Supabase call, audit as the table below says.
- Route file = `return function (Router $r): void { ... };`, closures only, no file-scope functions or classes. Files are auto-loaded by `glob('lib/routes/*.php')`; the `estimator_` prefix keeps them apart from the helper libs.
- `service_role` only for: Auth admin API (create user, set password, find a user by email), sign-in/security audit events, and the sign-in throttle. Never business data.
- Errors are `{"error":"plain English"}` with a real status. Details go to the server log.

### 1.1 Differences from the 360 libs (the Estimator gets its OWN COPY of `Config Http Supabase Session Guard Audit Router`)
| Lib | Change |
|---|---|
| all | guard constant `ESTIMATOR_APP`; config file `estimator-config.php` outside `public/` (env `ESTIMATOR_CONFIG`); cookie name `estimator_session`; session keys `estimator_*`; header `X-Estimator-Company` |
| Supabase | every data call adds `Accept-Profile: estimator` (GET/HEAD) or `Content-Profile: estimator` (POST/PATCH/PUT/DELETE, rpc). New: `rpcJson()` (an rpc that returns one jsonb object, not rows), `selectPage()` (rows + total from `Prefer: count=exact` / `Content-Range`, answers `{rows,total}`), `updateLocked($table,$filters,$expected,$values,$token)` (PATCH with extra filter `updated_at=eq.<expected>`; 0 rows back -> re-read: row exists = `ConflictError` 409, else `NotFoundError` 404), `storageRequest()` (Storage REST with the user's token, `raw` body). `throwFrom()` maps SQLSTATE `PT400/PT403/PT404/PT409` (raised by the SQL functions; PostgREST answers with that HTTP status) to `InvalidArgumentException / PermissionDenied / NotFoundError / ConflictError` carrying the function's own plain-English message; `23503` -> 409 "still used"; `23505` -> 409 "already exists"; `23514` -> 400 "a value is out of range"; `42501`/RLS -> 403 |
| Session | `signIn()` reads `estimator.profiles` (`user_id,email,full_name,role,is_active`) + `companies`; no profile row or inactive = `null` (same vague 401). New `refreshProfile()`. Everything else (token refresh under lock, `setCompanies`, `putImport/takeImport`, `read_and_close`) is unchanged |
| Guard | roles `admin / manager / user`. `canManage()` (admin, manager), `canSeeCost()` (admin, manager), `requireManage()`, `requireCost()`, `requireAdmin()`, `isAdmin()`, `companyId()` / `requireWritableCompany()` / `companyIds()` as 360. Removed: `personId`, `canReadFinancials`, `requireOwnEntry` |
| Audit | `record()` unchanged (deferred, one insert after the response); table is `estimator.audit_log`. `security()` writes sign-in events with service_role + `source:'auth'` |
| Router | unchanged |
| index.php | also catches `NotFoundError` -> 404 |
| new `V.php` | shared validators (decision E12). 360 copies them into every route file; with 13 route files here they live once. `tests/php/V_test.php` attacks each rule |
| new `Files.php` | upload validation and the private Storage bucket (E8) |

### 1.2 Request rules
- JSON body, max 1 MB (documents/logo: `multipart/form-data`, field `file`). Unknown body keys are **refused** (400 `Not allowed here: ...`), never ignored.
- Money: a JSON number or a decimal string with at most 2 decimals (3 for quantities), validated by `V::money/qty/percent`; never `is_numeric`, never float arithmetic in PHP. Answers carry numbers with at most 2 decimals.
- Ids in a path or body: `/^[1-9]\d{0,17}\z/`. Dates `YYYY-MM-DD` + `checkdate`. Text trimmed, length-limited, no control characters; names also refuse `< > "`.
- **Company**: the browser never sends a company id with a read or write. The session's ACTIVE company is used. The header `X-Estimator-Company: <id>` (sent by `Store` on every call except `GET bootstrap` / `GET companies`) makes a stale tab fail with **409** "You switched company in another tab..." instead of loading/saving into the wrong company. Archived company = read-only (403 on writes).
- **Optimistic lock (E4)**: every record that can be edited by two people carries `updated_at` in its JSON. An update sends `expected_updated_at` = that value **verbatim** (it has microseconds and an offset; do not reformat). If the row changed meanwhile: **409** "Someone else changed this ... Reload it". The answer of a successful update carries the new `updated_at`. Appends (payments, notes, price cells) take no lock.
- Paged lists answer `{rows:[...], total:n}`; `limit` 1-200 (default 50), `offset`.

### 1.3 Status codes
| Status | When |
|---|---|
| 400 | bad input / out-of-range value / unknown key / a business rule the user can fix (the sentence says what) |
| 401 | not signed in, session ended, account deactivated, wrong email/password (vague on purpose) |
| 403 | role not allowed, archived company, RLS refusal, other-site Origin |
| 404 | no such record |
| 409 | stale `expected_updated_at`; stale tab (company switched); duplicate; "still used, deactivate it"; status rule ("a won quote cannot be edited"); last admin |
| 429 | sign-in throttled (5 per email / 20 per IP in 15 min), `Retry-After` |
| 501 | import/export not built yet (Phase 5) |
| 503 | server not configured / company has no settings |

### 1.4 Who sees what (E7, owner decision D-COST)
| Data | admin | manager | user |
|---|---|---|---|
| Cost price, markup %, margin, quote cost parts, POs, price matrix, pricelist prices, default markup | yes | yes | **not sent at all** (database refuses; PHP does not even ask) |
| Sell rate per brand x product | via cost + markup | via cost + markup | `sell_prices` (database computes) |
| Quotes (sell side) | all | all | all of the company; edits only own, while draft/sent |
| Customers | read, add, edit | read, add, edit | read, add; edit only own |
| Invoices, payments | yes | yes | no |
| Status changes | all | all | draft -> sent on own quote |
| Masters (brands, products, templates, pricelists) | write | write | read |
| Settings / users / companies | write | read settings | read settings |
| Audit | all | business events | none |

## 2. Quote JSON (the shape every quote route returns)
```jsonc
{ "id": 41, "qno": "Q-0041", "revision": 2, "status": "draft",
  "title": "...", "customer_id": 7, "customer_name": "...", "customer_snapshot": {"name":"..","gstin":"..","address":".."},
  "project": "", "site": "", "quote_date": "2026-10-14", "terms": "", "delivery": "", "validity": "30 Days", "note": "",
  "pricelist_id": null, "freight": 0, "other_charges": 0,
  "discount_type": "percent", "discount_value": 5, "discount_base": "subtotal", "discount_amount": 1234.5,
  "gst_enabled": true, "gst_rate": 18,
  "subtotal": 24690, "taxable": 23455.5, "gst_amount": 4222, "grand_total": 27677.5, "round_off": 0.5, "payable": 27678, "totals_version": 1,
  "sent_at": null, "won_at": null, "lost_at": null, "lost_reason": null, "void_at": null, "void_reason": null,
  "created_at": "...", "created_by": "uuid", "updated_at": "2026-10-14T10:20:30.123456+00:00", "updated_by": "uuid",
  "boms": [ { "id": 90, "line_no": 1, "name": "DCDB 2in2out", "template_id": 5, "template_name": "...", "qty": 2, "specs": "",
              "unit_sell": 12345, "amount": 24690,
              "items": [ { "id": 801, "line_no": 1, "product_id": 3, "brand_id": 2, "product_name": "...", "brand_name": "...",
                           "spec": "", "size": "", "unit": "Nos", "qty": 4, "unit_sell": 210, "amount": 840, "price_missing": false, "note": "",
                           "cost": {"unit_cost": 175, "markup_pct": null, "markup_applied": 20, "cost": 700, "rate_source": "matrix"}  /* cost roles only */ } ],
              "cost": {"markup_pct": null, "markup_applied": 20, "unit_cost": 10287.5, "cost": 20575} /* cost roles only */ } ],
  "cost": {"cost_total": 20575, "default_markup_pct": 20}   /* cost roles only */ }
```
Rules the client must follow: after every save **replace local state with the answer** (line ids are re-issued on each save; `updated_at` changes); `price_missing:true` lines show a warning ("no price"); rounding/total displayed come from the answer, js/totals.js is only a preview.
Save/preview answers wrap it: `{ "quote": {...}, "warnings": [ {"bom":1,"line":3,"code":"no_price|zero_price","text":"..."} ] }` (preview answers the priced structure `{header, boms, warnings}` in the same field names, cost keys only for cost roles).

## 3. Routes

Legend. **Role**: `any` = any active member of the active company; `mgr` = admin or manager; `adm` = admin; `cost` = admin or manager (cost-side). **Audit**: `db` = the database row trigger writes who/when/what-changed (E9); `fn` = the SQL function writes a business event; `api` = `Audit::record()` in PHP; `-` = none (read, or high-volume).

### 3.1 auth (`estimator_auth.php`)
| Method | Path | Role | Request | Response | Errors | Audit |
|---|---|---|---|---|---|---|
| POST | `auth/login` | none | `{email,password}` | `{id,email,full_name,role,can_see_cost}` | 400 bad email; 401 vague; 429 + `Retry-After` | api (`login`; failures/throttle via `Audit::security`) |
| POST | `auth/logout` | any signed in | - | `{ok:true}` | 401 | api (`logout`) |
| GET | `auth/me` | any signed in | - | profile as above | 401 (also if deactivated since) | - |
| POST | `auth/change-password` | any signed in | `{current_password,new_password}` (>= 8) | `{ok:true}` | 400 same/short; 401 wrong current | api (`change_password`). The password is SHARED with MySolar 360 (open question Q3) |

### 3.2 users (`estimator_users.php`) - admin; service_role only for the Auth admin API
| Method | Path | Role | Request | Response | Errors | Audit |
|---|---|---|---|---|---|---|
| GET | `users` | adm | - | `[{id,email,full_name,role,is_active,companies:[id],created_at}]` | 403 | - |
| POST | `users` | adm | `{email,full_name?,role,companies:[id],password?,link_existing?}`; new login needs `password` (>= 8) | 201 user | 400; 409 `{code:"exists_in_auth"}` when the email already has a login (e.g. MySolar 360) - repeat with `link_existing:true` to give that person Box Estimator access with their existing password; 409 already has access | db (profiles, user_companies) + api (`create_user`) |
| PATCH | `users/{uuid}` | adm | any of `{full_name,role,is_active,companies}` | `{ok:true}` | 400 own admin removal; 409 last active admin; 404 | db + api |
| POST | `users/{uuid}/reset-password` | adm | `{password}` | `{ok:true}` | 400; 404 | api (`reset_password`, never the password) |

### 3.3 companies (`estimator_companies.php`) - answer shape `{active, companies:[{id,name,is_active}], can_manage}`
| Method | Path | Role | Request | Response | Errors | Audit |
|---|---|---|---|---|---|---|
| GET | `companies` | any | - | shape | - | - |
| POST | `companies/switch` | any | `{company_id}` | shape | 403 not yours | api (`switch`) |
| POST | `companies` | adm | `{name}` | 201 shape + `created:id` (an EMPTY company: settings row + cost settings, nothing else) | 400; 409 name taken | db (companies) |
| PATCH | `companies/{id}` | adm | `{name?,is_active?}` | shape | 409 last active company; 404 | db |

### 3.4 bootstrap (`estimator_bootstrap.php`)
| Method | Path | Role | Request | Response | Errors | Audit |
|---|---|---|---|---|---|---|
| GET | `bootstrap` | any | - | `{profile, companies, settings, units, categories, bom_groups, brands, products, bom_templates:[{...,items:[...]}], pricelists:[{...,customer_ids}]}` plus, for **cost roles** `prices:[{brand_id,product_id,unit_cost,updated_at}]`, `default_markup_pct`, template `rate_override`s; for **user** `sell_prices:[{brand_id,product_id,sell_rate}]`. Customers/quotes/invoices/POs are NOT included (paged routes) | 401 | - |

### 3.5 settings and logo (`estimator_settings.php`)
| Method | Path | Role | Request | Response | Errors | Audit |
|---|---|---|---|---|---|---|
| GET | `settings` | any | - | letterhead, prefixes, defaults, `invoice_due_days`, `gst_rate`, `gst_default_on`, `max_discount_pct_user`, `has_logo`, `updated_at`; cost roles also `default_markup_pct`, `cost_updated_at` | 503 no settings | - |
| PATCH | `settings` | adm | `expected_updated_at` + any field; `default_markup_pct` needs `cost_expected_updated_at` | settings | 400 (GSTIN/PAN format, prefix 1-6 A-Z0-9); 409 stale | db |
| GET | `settings/logo` | any | - | the image (private, 5 min cache) | 404 | - |
| POST | `settings/logo` | adm | multipart `file` (png/jpg/webp, <= 1 MB, <= 4000 px) + `expected_updated_at` | 201 `{has_logo:true}` | 400 type/size; 409 | api (`upload_logo`) + db |
| DELETE | `settings/logo` | adm | `{expected_updated_at}` | 204 | 409 | api (`remove_logo`) |

### 3.6 masters (`estimator_masters.php`)
Simple lists `units`, `product-categories`, `bom-groups` each have the four routes below (12 routes). Delete = `rpc delete_master` (409 `...used in N quote(s)... Deactivate it instead` when in use).
| Method | Path | Role | Request | Response | Errors | Audit |
|---|---|---|---|---|---|---|
| GET | `{list}` | any | - | `[{id,name,sort_order,updated_at}]` | - | - |
| POST | `{list}` | mgr | `{name,sort_order?}` | 201 row | 400; 409 duplicate (case-insensitive) | - |
| PATCH | `{list}/{id}` | mgr | `{expected_updated_at,name?,sort_order?}` | row | 409 stale/duplicate; 404 | - |
| DELETE | `{list}/{id}` | mgr | - | 204 | 409 in use; 404 | api |
| GET | `brands` | any | - | `[{id,code,name,category,note,is_active,sort_order,updated_at}]` | - | - |
| POST | `brands` | mgr | `{name,code?,category?,note?,is_active?,sort_order?}` | 201 row | 409 name/code taken | db |
| PATCH | `brands/{id}` | mgr | `{expected_updated_at, ...}` | row | 409 | db |
| DELETE | `brands/{id}` | mgr | - | 204 (its price rows go with it, only its own) | 409 used by a quote/template | api + db |
| GET | `products` | any | - | `[{id,code,name,category_id,spec,size,unit_id,is_active,sort_order,updated_at}]` | - | - |
| POST | `products` | mgr | `{name,category_id?,unit_id?,spec?,size?,code?,is_active?,sort_order?}` | 201 row | 409 name+size taken | db |
| PATCH | `products/{id}` | mgr | `{expected_updated_at, ...}` | row | 409 | db |
| DELETE | `products/{id}` | mgr | - | 204 | 409 used | api + db |
| GET | `prices` | cost | - | `[{brand_id,product_id,unit_cost,updated_at}]` | 403 for user | - |
| GET | `sell-prices` | any | `?pricelist_id=` | `[{brand_id,product_id,sell_rate}]` (database computes: cost x (1 + default markup), pricelist first) | 400 | - |
| PUT | `prices` | cost+mgr | `{cells:[{brand_id,product_id,unit_cost\|null}]}` (<= 1000; null clears) | `{saved,cleared}` | 400 duplicate cell; 409 unknown brand/product | db (every changed price: old and new) |
| GET | `bom-templates` | any | - | `[{id,code,name,group_id,specs,tags,is_active,updated_at,attrs?,items:[{id,line_no,product_id,brand_id,qty,rate_override?}]}]` (`rate_override` cost roles only; `attrs` below) | - | - |
| GET | `bom-templates/{id}` | any | - | one template | 404 | - |
| POST | `bom-templates` | mgr | `{name,group_id?,specs?,tags?,is_active?,attrs?,items:[{product_id,brand_id,qty,rate_override?}]}` | 201 `{id,updated_at}` | 400; 409 name | db |
| PUT | `bom-templates/{id}` | mgr | same + `expected_updated_at` (replaces the lines, one transaction) | `{id,updated_at}` | 409 stale | db |
| DELETE | `bom-templates/{id}` | mgr | - | 204 (saved quotes keep their own copy) | 404 | api + db |
| GET | `bom-images` | any | - | `[{id,v}]`: the templates that have a cover image (400 while migration 20261216100000 is not applied: the screens hide the field) | 400 | - |
| GET | `bom-templates/{id}/image` | any | `?v=` | the picture (private, 1 day cache); `X-Estimator-Company` may be left out (an `<img>` sends none), if sent it must match | 404, 409 | - |
| POST | `bom-templates/{id}/image` | mgr | multipart `file` (webp/jpg, <= 200 KB, <= 1000 px) + `expected_updated_at` (the template's) | 201 `{id,v,updated_at}`; the old file is removed | 400 type/size; 404; 409 | api (`upload_bom_image`) + db |
| DELETE | `bom-templates/{id}/image` | mgr | `{expected_updated_at}` | `{id,updated_at}` | 404; 409 | api (`remove_bom_image`) + db |

`attrs` (BOM technical fields, migration `20261217100000`, keys and values in `docs/BOM_ATTRS_CONTRACT.md`): an object of texts, only the filled keys.
- GET: present (`{}` when empty); the key is absent while the migration is not applied.
- POST / PUT: optional. Absent: empty on POST, unchanged on PUT. Present: replaces the whole object (`{}` clears). Unknown key or value: 400.
- Migration not applied: a non-empty `attrs` is a 400 ("not available yet"), nothing is saved; empty or absent saves as before.
- `GET export/bom-templates` (header part and JSON) and the company backup (`bom_templates`) carry `attrs`.

### 3.7 pricelists (`estimator_pricelists.php`)
| Method | Path | Role | Request | Response | Errors | Audit |
|---|---|---|---|---|---|---|
| GET | `pricelists` | any | - | `[{...header, customer_ids}]` | - | - |
| GET | `pricelists/{id}` | any | - | header + `customer_ids`; `prices:[{brand_id,product_id,unit_cost}]` cost roles only | 404 | - |
| POST | `pricelists` | mgr | `{name,kind?,category_id?,brand_id?,valid_from?,valid_to?,notes?,copy_from_matrix?}` | 201 header | 400 dates; 409 name | db |
| PATCH | `pricelists/{id}` | mgr | `{expected_updated_at, ...}` | header | 409 | db |
| PUT | `pricelists/{id}/prices` | cost+mgr | `{cells:[...]}` as `prices` | `{saved,cleared}` | 400 | api |
| PUT | `pricelists/{id}/assignments` | mgr | `{customer_ids:[..]}` (replaces; a customer moves off any other list) | `{customer_ids}` | 400 | api |
| DELETE | `pricelists/{id}` | mgr | - | 204 | 409 quotes used it (deactivate) | - |

### 3.8 customers (`estimator_customers.php`)
| Method | Path | Role | Request | Response | Errors | Audit |
|---|---|---|---|---|---|---|
| GET | `customers` | any | `?q=&active=1&limit=&offset=` | `{rows,total}` | - | - |
| GET | `customers/{id}` | any | - | customer | 404 | - |
| POST | `customers` | any (writable company) | customer fields | 201 customer | 400 (GSTIN/PAN/email); 409 GSTIN exists | db |
| PATCH | `customers/{id}` | mgr, or the user who created it | `{expected_updated_at, ...}`; `is_active` mgr only | customer | 403; 409 | db |
| GET | `customers/{id}/documents` | any | `?include_void=1` (mgr) | `[{id,doc_type,title,mime_type,size_bytes,sha256,note,void_at,created_at,created_by}]` | - | - |
| POST | `customers/{id}/documents` | any (writable) | multipart `file` (pdf/png/jpg/webp, <= 5 MB), `doc_type`, `title?`, `note?` | 201 document | 400 type/size; 404 customer | api (`upload_document`) |
| GET | `customers/{id}/documents/{docId}/file` | any | - | the file bytes (never a Supabase URL) | 404 | api (`download_document`) |
| DELETE | `customers/{id}/documents/{docId}` | mgr | `{reason}` | 204 (void; file kept) | 404 | db |

### 3.9 quotes (`estimator_quotes.php`) - money is computed by the database (E5)
| Method | Path | Role | Request | Response | Errors | Audit |
|---|---|---|---|---|---|---|
| GET | `quotes` | any | `?status=draft,sent&q=&customer_id=&from=&to=&sort=&dir=&limit=&offset=` | `{rows:[{id,qno,revision,status,title,customer_id,customer_name,quote_date,freight,discount_amount,gst_amount,payable,won_at,sent_at,void_at,created_by,created_at,updated_at}],total}` | 400 | - |
| GET | `quotes/{id}` | any | - | quote JSON (section 2; cost parts for cost roles) | 404 | - |
| POST | `quotes/preview` | any | `{quote, quote_id?, reprice?}` | priced structure `{header,boms,warnings}` (what save would store; cost parts for cost roles) | 400/403 (user sending markup/cost) | - |
| POST | `quotes` | any (writable) | `{quote:{...}}` - NO `qno`, `status`, totals, cost | 201 `{quote, warnings}`; the number `Q-0001` is allocated now | 400 (no price rule: a line with no price saves at 0 and warns); 403 user: markup/cost/discount over limit | fn (`create_quote`) + db |
| PUT | `quotes/{id}` | any; user: own only | `{expected_updated_at, quote:{...}, reprice?}` (`reprice` mgr) | `{quote, warnings}` | 409 stale; 409 not draft/sent; 403 not yours | fn (`save_quote` with payable before/after) + db |
| POST | `quotes/{id}/status` | mgr; user: own draft -> sent | `{expected_updated_at,status:draft\|sent\|won\|lost\|void,reason?}` (`reason` required for void) | quote JSON | 409 transition not allowed / invoice or PO exists; 403 | fn (`quote_status`) + db |
| GET | `quotes/{id}/notes` | any | - | `[{id,note,author_name,created_at,created_by}]` | - | - |
| POST | `quotes/{id}/notes` | any (writable) | `{note}` | 201 note | 400 | db |
| DELETE | `quotes/{id}/notes/{noteId}` | mgr, or its writer | - | 204 (void) | 404 | db |
| GET | `drafts/{key}` | any (own) | key `new` or `q<id>` | `{payload,updated_at}` | 404 | - |
| PUT | `drafts/{key}` | any (own) | `{payload}` (<= 1 MB) | `{ok:true}` | 400 | - |
| DELETE | `drafts/{key}` | any (own) | - | 204 | - | - |

Quote request body (`quote`): `{title, customer_id|null, customer_name, project, site, quote_date, terms, delivery, validity, note, pricelist_id, freight, other_charges, discount_type, discount_value, discount_base, gst_enabled, default_markup_pct*, boms:[{id?, name, template_id, qty, specs, markup_pct*, items:[{id?, product_id, brand_id, qty, note, markup_pct*, unit_cost_override*}]}]}`. Keys marked `*` are cost-side: only admin/manager may send them (400/403 for a user, and the database refuses too). An item without `id` is priced fresh (pricelist, else matrix, else 0 + warning); an item whose `id`, product and brand are unchanged **keeps its frozen cost and markup** unless `reprice:true`.

### 3.10 invoices and payments (`estimator_invoices.php`) - mgr only
| Method | Path | Role | Request | Response | Errors | Audit |
|---|---|---|---|---|---|---|
| GET | `invoices` | mgr | `?status=unpaid\|partial\|paid\|void&overdue=1&customer_id=&q=&from=&to=&limit=&offset=` | `{rows:[{id,quote_id,qno,invoice_no,fy,invoice_date,due_date,customer_name,amount,paid_amount,balance,status,is_overdue,void_at,updated_at}],total}` | - | - |
| GET | `invoices/{id}` | mgr | - | invoice (frozen totals, customer snapshot) + `payments[]` | 404 | - |
| POST | `quotes/{id}/invoice` | mgr | `{expected_updated_at (QUOTE), invoice_date?, due_date?, note?}` | 201 invoice; number `INV/2026-27/0001` allocated now; quote becomes `invoiced` | 409 quote not won / already has an invoice / stale; 400 date in the future, before the quote, earlier than the previous invoice (Q9) | fn (`create_invoice`) + db |
| PATCH | `invoices/{id}` | mgr | `{expected_updated_at,due_date,note}` (never money) | invoice | 409; 400 | db |
| POST | `invoices/{id}/payments` | mgr | `{paid_on,amount,mode,reference?,note?}` | 201 invoice with payments | 409 more than the balance / void invoice; 400 date | fn (`record_payment`) + db |
| POST | `payments/{id}/void` | mgr | `{reason}` | invoice | 404; 409 already void | fn (`void_payment`) |
| POST | `invoices/{id}/void` | mgr | `{expected_updated_at,reason}` | invoice (void; number kept; quote back to `won`) | 409 has live payments / stale | fn (`void_invoice`) + db |

### 3.11 purchase orders (`estimator_purchases.php`) - mgr only
| Method | Path | Role | Request | Response | Errors | Audit |
|---|---|---|---|---|---|---|
| GET | `purchase-orders` | mgr | `?status=&q=&limit=&offset=` | `{rows,total}` | - | - |
| GET | `purchase-orders/{id}` | mgr | - | header + `items[]` (qty = line qty x BOM qty, frozen `unit_cost`) | 404 | - |
| POST | `quotes/{id}/purchase-order` | mgr | - | 201 PO; number `PO/2026-27/0001` | 409 quote not won/invoiced / already has one | fn (`create_po`) + db |
| PATCH | `purchase-orders/{id}` | mgr | `{expected_updated_at,status?,note?}` | PO header | 409 | db |
| PATCH | `purchase-orders/{id}/items/{itemId}` | mgr | `{expected_updated_at (of the LINE), received_qty?,vendor?,note?}` | line | 409; 404 | - |
| POST | `purchase-orders/{id}/void` | mgr | `{expected_updated_at,reason}` | PO (void) | 409 goods already received | fn (`void_po`) |

### 3.12 dashboard and activity (`estimator_dashboard.php`)
| Method | Path | Role | Request | Response | Errors | Audit |
|---|---|---|---|---|---|---|
| GET | `dashboard` | any | - | `{today, quotes:{by_status,total,open_count,pipeline_value,won_count,won_value,lost_count,win_rate,won_by_month[12]}, avg_markup_pct?, invoices?}` (the last two parts for cost roles / mgr only) | - | - |
| GET | `activity` | mgr (user: empty) | `?entity=&entity_id=&limit=&offset=` | `{rows:[{id,at,actor,username,source,action,entity,entity_id,detail}],total}` | - | - |

### 3.13 export / import (`estimator_importexport.php`) - skeleton, built in Phase 5
| Method | Path | Role | Request | Response | Errors | Audit |
|---|---|---|---|---|---|---|
| GET | `export/{entity}` | mgr | `?format=csv\|json` | file download (cost columns only for cost roles; cells starting `= + - @` are prefixed with `'`) | 501 now | api (`export`) |
| POST | `import/preview` | adm | `{entity,format,content}` (<= 2 MB, <= 5000 rows) | counts, row errors, one-time `token` | 501 now | - |
| POST | `import/commit` | adm | `{entity,format,content,token}` | counts written | 409 token used/expired/other file | api (`import`) |

## 4. SQL functions the routes call (all in `phase3/migrations/`)
`compute_quote`, `save_quote`, `get_quote`, `set_quote_status` (130000); `create_invoice_from_quote`, `update_invoice`, `record_payment`, `void_payment`, `void_invoice`, `get_invoice`, `create_po_from_quote`, `void_purchase_order`, `get_purchase_order` (140000); `sell_prices`, `delete_master`, `master_usage`, `save_bom_template` (110000); `create_company`, `set_user_companies`, `people`, `admin_set_counter`, `login_throttle_begin/clear` (100000); `dashboard` (160000). Internal, not callable by any API role: `next_number`, `_compute_quote_full`, `_req_num`, `_std_rls`, `_stamp_and_audit`.

## 5. Known gaps to settle before building
- `Supabase::selectMany` must also send the profile headers and support `Prefer: count` for `selectPage` (small change in the fork).
- ETag/If-None-Match on `bootstrap` would save bandwidth (price matrix) - optional, measure first.
- Bulk price edits loop one DELETE per cleared cell (<= 1000); if that is slow in practice, add rpc `set_prices(jsonb)`.
- `void_at`/`gmdate('c')` for note and document voids is set by PHP's clock; switch to an rpc if the "database stamps all times" rule must be absolute.
