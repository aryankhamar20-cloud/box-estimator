# Box Estimator - Phase 3 design (database, API, login)

Status: DRAFT for owner review, written 2026-10-14 on branch `prep-p3`. Nothing here is built, applied or deployed.
Companion files: `API_CONTRACT.md` (91 routes), `MIGRATION_MAP.md` (field map + step plan + hours), `DEPLOY_PLAN.md` (Phase 4 outline), `phase3/migrations/` (7 draft SQL files + README), `phase3/api/` (PHP route skeletons), `phase3/tests/TEST_PLAN.md`.
Method: reuses the house architecture of the live MySolar 360 (read-only study of its docs, `public/api/lib/*`, `supabase/migrations/*`, `public/js/data.js`) and the `mysolar-standard` skill. The current prototype shapes were read from `main` (after Wave 1); Wave 2 is changing `js/app.js`, so field lists are checked again at build time.

## 0. Decisions at a glance

| Id | Decision | One-line reason |
|---|---|---|
| E1 | Same Supabase project as MySolar 360, **own schema `estimator`** (not `public`) | Isolation of tables, roles and migrations; one project, one set of logins, one bill |
| E2 | Shared `auth.users`; **own** `estimator.profiles` (role admin / manager / user), own `companies` + `user_companies` | A 360 login gets no access here until an Estimator admin grants it; roles differ between the apps |
| E3 | Own PHP session on `estimator.mysolarhome.net` (cookie `estimator_session`), no single sign-on | Same as the house pattern; a stolen cookie of one app never opens the other |
| E4 | Front end `Store` module: per-record calls, `updated_at` optimistic lock (409), `DB.*` stays the in-memory read cache | Replaces the 53 `persistDB()` blob saves; 5 people can work at once |
| E5 | **All quote money is computed in SQL** (`compute_quote` / `save_quote`); `js/totals.js` only previews; JS-vs-SQL parity tests | Role `user` cannot read cost, so PHP (acting as that user) could not compute it; one rule set, no drift |
| E6 | Numbers from `number_counters`, allocated inside the same transaction as the document; per company, invoices and POs per financial year | Gapless, never reused, void keeps the number |
| E7 | Cost, markup, margin live in **separate cost-side tables** that RLS shows to admin/manager only; role `user` gets sell rates from `sell_prices()` | Not hidden by CSS and not merely not sent: the database refuses |
| E8 | Files in a **private Supabase Storage bucket**, streamed by the PHP API (never a Supabase URL in the browser) | RLS on files, no new server folder to back up or secure |
| E9 | Audit = DB stamps + DB row-diff triggers + SQL/PHP business events; append-only | Cannot be skipped by a missed PHP call |
| E10 | Void / deactivate, never delete anything with history; masters in use cannot be deleted | Audit trail, GST numbering, AUDIT D5/D6 |
| E11 | Quotes, invoices, payments are **writable only through SQL functions** (no INSERT/UPDATE grant on the tables) | A tampered request cannot post a total the rules did not produce |
| E12 | Fork of the 360 libs (7 files) + two new libs (`V.php` shared validators, `Files.php`) | Same classes and method names as 360 plus the changes listed in API_CONTRACT 1.1 |

## 1. (a) Same Supabase project or separate? How users and companies relate

### Options
| | A. `public` schema, tables prefixed `est_` | **B. Own schema `estimator` (recommended)** | C. A second Supabase project |
|---|---|---|---|
| Logins | shared | shared (`auth.users`) | separate users, separate passwords, separate Auth settings |
| Isolation | none: shares `user_role` enum, `profiles`, helper functions with 360; one bad migration can break 360 | table/function/policy names cannot collide; 360 migrations never touch it and it never touches 360; same rule the Hub already follows (`catalog`) | total |
| Role model | forced onto 360's admin/manager/staff/viewer | own `admin/manager/user` | own |
| Cost | none | one-time dashboard step: add `estimator` to **Exposed schemas**; PostgREST then needs `Accept-/Content-Profile: estimator` (the PHP Supabase client adds both) | second free project to watch (500 MB, pause rules, nightly login) and its own backups |
| Backups | covered by the 360 nightly dump only if it dumps `public` - see risk R1 | needs the dump extended to schema `estimator` (and the Hub's `catalog`) | own script |
| Fit with owner's note | - | matches "same Supabase project as MySolar 360" in TRACKER and the standard "shared project: new app gets its own schema" | contradicts it |

**Recommendation: B.** Trade-off accepted: Estimator and 360 share the project's limits (500 MB database, 1 GB storage on the free plan, API rate limits) and the Auth settings. I did not find the project's current size; check it before go-live (open question Q1).

### How Estimator users relate to 360 users
- A person is **one Supabase Auth user** (same email, same password). Whether they can use Box Estimator is decided only by a row in `estimator.profiles` (`is_active`, `role`). No row = every policy refuses (`auth_role()` is NULL), even with a perfectly valid 360 login. The login screen answers the same vague "Incorrect email or password" in that case, so nobody learns who has a 360 login.
- Roles are **independent per app**: the same person can be `admin` in 360 and `user` in Estimator. (360's roles are admin/manager/staff/viewer; Estimator's are admin/manager/user - the owner's own wording, Phase 2 matrix.)
- Creating a user: an Estimator admin enters the email. If the email already exists in Auth (a 360 login) the API answers `409 exists_in_auth`, the UI asks "give this person Box Estimator access with their current password?", and the second call links the existing Auth user instead of creating one. New people get a password set by the admin (≥ 8 characters), as in 360. This uses the Auth admin API (`service_role`), the one permitted use, with the caller re-checked as an active admin first.
- Because the Auth user is shared, **a password change or reset in either app changes it for both**. The UI says so. Off-boarding needs both: deactivate the Estimator profile and the 360 profile (open question Q3 offers a separate-account alternative).

### Companies and roles
- `estimator.companies` / `user_companies` are the Estimator's **own copy** of the group's company list (house rule "copy, not share"). No foreign key to 360. The names should match; an admin keeps them in step by hand (a company is created once and rarely changes). Admin = master access to every company; everyone else opens the companies the admin ticks; one role per person across companies; companies are archived, never deleted; the last active admin and the last active company cannot be removed (same triggers as 360).
- Every business table has `company_id`; every unique key starts with it (`unique (company_id, qno)`, `(company_id, brand_id, product_id)`, ...); parents carry `unique (id, company_id)` and children reference `(parent_id, company_id)`, so a row can never point at another company's brand, product, customer or quote. A new company starts EMPTY (settings row only; no demo data).
- Who sees cost and margin: **admin and manager only** (D-COST). Matrix in `API_CONTRACT.md` 1.4.

## 2. (b) Login and session across the two subdomains

**What the live app does today (MySolar 360):** the browser holds only an HttpOnly, Secure, SameSite=Lax PHP session cookie (`mysolar_session`, host-only on `sales.mysolarhome.net`). The PHP session holds the Supabase access and refresh tokens; `Session::token()` refreshes them under a session lock when they have < 60 s left. Sign-in = password grant against Supabase Auth, then `profiles` + `companies` are read with the new token; a 5-per-email / 20-per-IP / 15-minute throttle (service_role functions) runs before Auth is even asked; failures are audited; answers are deliberately vague. Writes go through `Http::requireSameOrigin()`.

**Estimator does the same, on its own host:**
```
estimator.mysolarhome.net  --cookie estimator_session-->  PHP  --user's JWT-->  Supabase (schema estimator)
sales.mysolarhome.net      --cookie mysolar_session  -->  PHP  --user's JWT-->  Supabase (schema public)
```
- Two sites, two host-only cookies, two PHP sessions: signing in at one does **not** sign in at the other (same credentials, typed twice). That is a deliberate limit.
- Rejected: a parent-domain cookie (`.mysolarhome.net`) for single sign-on - it would also be sent to the client's other apps on the same domain (`wap.`, `server.`, ...) and merges the two security boundaries. A one-time-ticket hand-off ("Open Box Estimator" button inside 360) is possible later; put it in the backlog, not in Phase 3.
- Own PHP-FPM pool and session folder on the server (Phase 4), own `estimator-config.php` outside `public/` (mode 640, owner www). The Supabase anon key lives only there; the service key only for the Auth admin API, sign-in audit and the throttle; `scripts/check_no_service_key.py` runs before every commit/deploy (copy of 360's).
- Header `X-Estimator-Company` + the 409 rule stop a stale tab from loading or saving into the wrong company after a switch in another tab.
- The PIN login (`ms_users`, PIN `1234`) and every client-side role check (`_userCan`) are deleted. The UI hides what a role may not do for convenience only; the real check is `Guard::` then RLS.

## 3. (c) Front-end data layer: the `Store` module

### Interface (one new file `js/store.js`, plain ES2017, IIFE like 360's `data.js`)
```js
Store.boot()                                   // GET bootstrap -> fills DB.brands/products/boms/prices|sellPrices/pricelists/CO...
Store.list(entity, query)                      // GET  {rows,total}  (customers, quotes, invoices, POs are paged; masters come from bootstrap)
Store.get(entity, id)                          // GET one (quotes/{id} returns the full priced quote)
Store.save(entity, record, {expectedUpdatedAt})// no id -> POST ; id -> PATCH/PUT with expected_updated_at ; returns the SAVED record
Store.remove(entity, id, {reason, expectedUpdatedAt})
Store.action(entity, id, name, body)           // quotes/{id}/status, quotes/{id}/invoice, invoices/{id}/payments, ...
Store.preview(quote)                           // POST quotes/preview (server totals; used by role user live)
Store.on('busy'|'error'|'conflict'|'offline'|'signedout', fn)
```
- **`DB.*` stays** as the in-memory read cache so screens keep their shapes (the 360 principle: "screens keep their in-memory shapes, data.js is the only place that talks to /api"). `Store` writes the server's answer back into `DB.*`; screens never `push` into arrays and call `persistDB()` any more.
- **Optimistic locking (E4).** Every record from the server carries `updated_at`; `Store` keeps it untouched in `rec._v` (never parsed or reformatted: it has microseconds and an offset). `Store.save` sends it as `expected_updated_at`. A **409** raises `conflict`: the screen shows one modal "Someone else changed this. Reload it?" (Reload = refetch and re-render; for the quote builder the user's edit is also kept in the server draft `q<id>`, so nothing typed is lost). Creates have no lock.
- **Serialising.** Saves of the same record run one after the other (360's `serial(key, fn)`), at most 6 requests in flight, and every Save button is disabled while its call is open (stops double-click creating two quotes).
- **Loading and errors.** A thin progress bar while `busy > 0`; buttons show a spinner; errors are never swallowed (AUDIT D11): a network failure toasts "Cannot reach the server. Your change was not saved." and the form stays open; a 401 shows the sign-in dialog without losing the open wizard (autosave draft); a 403 toasts the server's sentence; a 400 shows the server's sentence next to the form. No "saved" toast until the answer arrived.
- **Offline.** No offline editing in v1 (the data is shared, so a hidden queue would create conflicts). The wizard autosave keeps writing the draft to the server every few seconds; when offline it keeps the latest copy in `localStorage` and offers it on return.
- **After a save the screen takes the answer.** Totals, number, `updated_at` and line ids come from the server (line ids are re-issued on each save). If the preview the user saw differs from the saved total the toast says "Total recalculated by the server: ₹x".
- **Localhost fallback.** `Store` has two drivers: `server` and `local`. `local` implements the same interface on `localStorage` (what `persistDB/restoreDB` do today, per record) and loads `js/dev-seed.js`. It is chosen when `location.hostname` is `localhost/127.0.0.1` **and** `?store=local` (or no API answers); on any other host only `server` exists. This keeps screens viewable without a database and lets the migration go entity by entity: `Store.useServer(['customers'])` flips one entity at a time, the rest stay on `local` until their step.

### Migrating the 53 `persistDB()` call sites (60 in the audit; some died in Wave 1)
By entity, in this order (details and hours in `MIGRATION_MAP.md`): customers (5) -> settings/company (`persistCO`, 1 more) -> masters: brands, products, categories, groups (20) -> price matrix + pricelists (11) -> BOM templates (4) -> quotes: save, status, delete->void, notes (5) -> invoices (2) -> purchase orders (3) -> import/activity/company switch (3). That is 53. Each step: replace `DB.x.push(...); persistDB()` with `await Store.save('x', rec)`, make the click handler `async`, and let the function re-render from `DB.*`. `persistDB`/`restoreDB` are deleted in the last step. The blob keys `ms_c<id>_db`, `ms_docs`, `ms_c<id>_draft`, `ms_users`, `ms_session`, `ms_companies` are never read again; UI preferences (`ms_theme`, `ms_density`, `ms_sidebar`, `ms_font` ...) stay in `localStorage`.

## 4. (d) Money: server-side computation and validation

**Decision E5: the database is the only place where a saved quote's money is computed.** Why not PHP: the whole point of E7 is that role `user` cannot read cost, and PHP acts with that user's token. To price a user's quote PHP would need cost it is not allowed to read (or service_role, forbidden for business data). A SQL function running as the owner, with its own role checks inside, can read cost, compute, store and return only what the caller may see. It also means there is one implementation on the server (the 360 rule: "never trust what the server can derive; COGS and margin are computed by a trigger, PHP does not compute them either - a second implementation is a second thing to drift").

- `estimator.compute_quote()` (preview, no write) and `estimator.save_quote()` apply, in this order and exactly like `js/totals.js` (A-Money, Wave 2): `unit_sell = round(cost x (1 + markup/100), 2)`; `line = round(unit_sell x qty, 2)`; box price = sum of lines; BOM amount = box price x BOM quantity; subtotal = sum; discount (percent or amount, on the subtotal or on subtotal + freight + other) never more than its base; `taxable = max(0, subtotal + freight + other - discount)`; GST = `round(taxable x rate/100, 2)` **once**; `grand = taxable + gst`; `payable = round(grand, 0)`; `round_off = payable - grand`. PostgreSQL `round()` on numeric is half away from zero, like the JS `round2`.
- **Types:** `numeric(14,2)` money, `numeric(12,3)` quantities (cable metres), `numeric(5/6,2)` percentages. Never float on the server. PHP validates the digits as strings (`V::money`) and hands them over as text.
- **The table pins the arithmetic too** (CHECK constraints): `taxable`, `grand_total`, `payable`, `round_off`, every line `amount`, every BOM `amount`. Even a bug in the function cannot store a quote whose numbers do not add up.
- **Frozen rates (AUDIT M4).** Each line stores its cost, markup and `rate_source` (matrix / pricelist / manual / missing) at save. Saving again keeps untouched lines as they were; only a manager's explicit "Re-price" (or choosing another pricelist) refreshes from the matrix. The GST rate and default markup are frozen per quote the same way. The customer's name and address are frozen as a snapshot.
- **A line with no price** saves at 0 and returns a warning (`no_price`); it never blocks (the prototype lets users add a "misc" line); the UI shows it and a manager can add the price and re-price.
- **Validation by recomputation.** The client's total is never trusted: the server recomputes on every save and returns its own numbers; the screen shows those.
- **Parity.** JS (display) and SQL (truth) must agree. A shared fixture file (`tests/fixtures/totals_cases.json`: hand-checked cases + generated random ones, including exact half-paisa cases like rate 0.145 with markup 20) is run by `node` against `js/totals.js` and by pytest against `compute_quote`. If the floats ever differ by a paisa the server wins and `totals.js` is changed to integer paise (it is small and pure). This is the "reported figures: SQL = screen = reference" rule of the house standard.
- Other figures (dashboard, invoice status, overdue) are SQL views/functions for the same reason.

## 5. (e) Quote and invoice numbering

- **Format:** quote `Q-0001` (company prefix, never resets); invoice `INV/2026-27/0001` and PO `PO/2026-27/0001` (prefix + Indian financial year 1 April - 31 March + 4-digit sequence). Prefixes are company settings (`quote_prefix`, `invoice_prefix`, `po_prefix`, 1-6 A-Z/0-9). The FY comes from the invoice date in IST (`estimator.fy_of(date)`), and a CHECK ties `fy` to the date.
- **Allocation (atomic, gapless):**
```sql
insert into estimator.number_counters (company_id, series, period, last_value)
values (p_company, p_series, p_period, 1)
on conflict (company_id, series, period)
do update set last_value = estimator.number_counters.last_value + 1
returning last_value;          -- inside next_number(), called by save_quote / create_invoice_from_quote / create_po_from_quote
```
  The increment and the insert of the document are **one transaction**. The counter row is locked until commit, so two people queue (milliseconds) and never get the same number; if the save fails, the whole transaction - counter included - rolls back, so there is **no gap**. Unique `(company_id, qno)`, `(company_id, invoice_no)` and `(company_id, fy, seq)` back it up in the table.
- **Never reused:** documents are voided, not deleted, and the row keeps its number. `next_number` is not executable by any API role (only by the other SQL functions), so nobody can burn numbers.
- **Quote number appears at the first save**, not when "New estimate" opens (a number taken at open and never saved would be a gap). The wizard shows "Q-new".
- **Invoice dates run in order inside a financial year** (an earlier date than the previous invoice is refused) and cannot be in the future; the owner can relax this (Q9).
- **Go-live continuity:** `admin_set_counter()` (admin only, can only go up) lets the counters continue from the client's existing paper/Excel series.

## 6. (f) Cost and margin hidden by the API, not the browser

Mechanisms, strongest first (a request that skips a layer is still refused by the next):
1. **Separate tables.** Cost-side data is in tables whose RLS select policy is `can_see_cost()`: `prices`, `pricelist_prices`, `bom_template_item_costs`, `quote_costs`, `quote_bom_costs`, `quote_item_costs`, `company_cost_settings`, and all of `purchase_orders`/`po_items`. For role `user` they return **zero rows** even if the user sends the query straight to PostgREST with a valid JWT (the threat 360 already considered).
2. **Writes of quotes only through SQL functions** that take the role into account: a user's request containing `markup_pct`, `unit_cost_override` or `default_markup_pct` is refused (`PT403`); a user's quote is priced with the stored/matrix cost inside the function.
3. **`get_quote` is `SECURITY INVOKER`** and adds `cost` parts only when `can_see_cost()`; `compute_quote` strips them for a user; `sell_prices()` (definer, own gate) returns `sell_rate` only; `dashboard` adds average markup only for cost roles.
4. **PHP**: `Guard::requireCost()` on cost routes, and the response code never asks the cost tables for a user (bootstrap sends `sell_prices` instead of `prices`).
5. **Browser**: a user's JavaScript never receives a number it could subtract from; customer-facing prints are built from the same cost-free data. The CSS/menu hiding of the Phase 2 UI is only comfort.
Other leak paths checked: error messages (warnings say "No price for Brand x Product", never a number); `unit_sell`/`amount` are sell values; the audit log contains cost diffs but is admin/manager only; exports respect the role; a wizard draft saved by a manager contains cost (private to its owner; if that person is later demoted the draft stays in their own row - accepted, low risk).

## 7. (g) Files: logo and customer documents

| | **A. Private Supabase Storage bucket (recommended)** | B. Server folder outside `public/` |
|---|---|---|
| Access control | storage policies on the company folder (second layer), same user JWT | PHP only; relies on the metadata row being read with the user token first |
| Backup | **not in the DB dump** - the nightly job must also copy the bucket (R1) | covered by a server file backup |
| Limits | 1 GB free plan shared with 360 and the Hub | server disk |
| Work | `Files.php` put/stream/remove | same class, different 3 functions |
| Privacy | files on Supabase's infrastructure | on the client's own server |

Recommendation A (consistent with the Hub, no new writable folder on the client's server, RLS on files). **B is a fallback behind the same `Files` class** if the owner prefers the files on his own server (Q12).
- **Never a Supabase URL in the browser:** `GET .../file` and `GET settings/logo` read the metadata with the user's token and stream the bytes (inline for images, attachment for PDFs, `nosniff`, `Content-Security-Policy: sandbox`, `private` cache). So signed URLs, their expiry and leakage do not exist.
- **Validation (server):** type from the file's own bytes (`finfo`), only PNG/JPEG/WebP (+ PDF for customer documents), **no SVG**; images must decode and be ≤ 4000 x 4000 px; logo ≤ 1 MB, document ≤ 5 MB (bucket limit also 5 MB; the prototype's 512 KB localStorage cap goes); name = fresh uuid + the extension WE chose; path `<company_id>/logo|customers/<customer_id>/<uuid>.<ext>` checked by regex in PHP, by a CHECK in the table and by the storage policy; SHA-256 stored; objects immutable (no update policy). A document is "deleted" by voiding the row (file kept); a replaced logo is deleted by an admin.
- Personal identity papers (the prototype lists Aadhaar, bank statements, cancelled cheque): Q11.

## 8. (h) Audit log (who / when / what)

Three layers, one append-only table `estimator.audit_log` (no UPDATE/DELETE/TRUNCATE for any role, trigger-enforced, even for the owner unless `estimator.audit_maintenance` is set on purpose):
1. **Row stamps** on every company table (`created_at/by`, `updated_at/by`) set by a trigger from `auth.uid()`; `company_id` can never change.
2. **Row-diff triggers** on header tables (quotes, invoices, payments, POs, customers, documents, prices, brands, products, templates, pricelists, settings, profiles, user_companies, companies): insert = the row, update = `{field: [old, new]}`, delete = the old row. `who/when/source` are filled by the database, not the API.
3. **Business events** with context the row cannot show: written by the SQL functions (`create_quote`, `save_quote` with payable before/after, `quote_status` from/to/reason, `create_invoice`, `record_payment`, `void_payment`, `void_invoice`, `create_po`, `void_po`, `set_counter`) and by PHP `Audit::record()` for things that are not row changes (`login`, `logout`, `switch`, `download_document`, `upload_document`, `export`, `change_password`, `reset_password`). Failed and throttled sign-ins are written by `Audit::security()` with service_role (no user token exists yet).
Read: admin all; manager the business events of the company (`source <> 'auth'`); user none. `API_CONTRACT.md` marks each route `db / fn / api / -`. Quote children (lines) are not audited row by row; the header diff and the `save_quote` event carry payable before/after and BOM count, and the printed copy is reproducible from the saved snapshot.

## 9. (i) Soft delete, void, deactivate

| Record | Rule |
|---|---|
| Quote | never deleted. `void` with reason; allowed only if no live invoice (void it first) and no live PO (cancel it first). Number kept. Status machine: draft -> sent / won / lost / void; sent -> won / lost / draft / void; won -> sent / void; lost -> sent / void; invoiced -> only via voiding its invoice (returns the quote to won); void is final. Only draft/sent are editable. A user: own quotes, draft -> sent only |
| Invoice | `void` with reason; refused while it has live payments; the quote returns to `won`; number kept; one live invoice per quote (unique partial index). Only due date and note can change |
| Payment | `void` with reason (never edited); total of live payments cannot exceed the invoice amount |
| Purchase order | `void` (cancel) with reason; refused once goods were received; one live PO per quote |
| Customer | `is_active=false`; never deleted; documents are voided |
| Quote note | `void_at` |
| Brand / product | used by a quote or template line: cannot be deleted (409 "deactivate it instead"); unused: deleted together with only its own price rows. Deactivated ones cannot be added to new quotes but old quotes keep them |
| Units / categories / groups | delete only if no product / template uses them |
| BOM template | may be deleted (a quote keeps its own copy; the link becomes null) or deactivated |
| Pricelist | deleted only if no quote used it, else deactivate |
| Price cell | cleared = deleted row; the old value stays in the audit log |
| Company | archived (read-only), never deleted; last active one cannot be archived |
| User | deactivated, never deleted; last active admin protected |
| Wizard draft | hard-deleted when saved (it is working state, not a document) |

## 10. (j) Risks and open questions

### Risks
- **R1 Backups.** 360's nightly dump (`scripts/backup_dump.sh`) dumps the **`public` schema** and the Auth tables only. Schema `estimator` and any Storage objects are **not covered** (the Hub's `catalog` is outside this script as well; I did not check whether the Hub has its own backup). Before any real data goes in, the dump must include `estimator` and a bucket copy. This is the most important operational finding.
- **R2 Shared project limits** (500 MB DB / 1 GB storage free plan; one pause rule). Check current usage (Q1).
- **R3 Definer functions bypass RLS.** `save_quote` and friends do their own role/company/ownership checks; each gets attack tests (TEST_PLAN) that must be seen to fail when the check is removed (360 rule 24).
- **R4 JS/SQL rounding parity** at exact half-paisa boundaries (section 4).
- **R5 PostgREST needs "Exposed schemas" changed and a schema-cache reload** (`notify pgrst, 'reload schema'` is in each file). A wrong setting touches 360 only by adding a name to the list; do it with the owner present.
- **R6 Shared Auth user:** password change/reset affects both apps; off-boarding needs two deactivations.
- **R7 Frozen rates** may surprise users ("why did the price not follow the matrix?"): the screen shows "priced on <date>" and managers get Re-price.
- **R8 Double-submit of a first save** could create two quotes; mitigated by disabled buttons + `Store` serialising; add an idempotency key later if it ever shows.
- **R9 Doc conflicts in the 360 repo** (we followed the live behaviour): its ARCHITECTURE/TRD still say "Hostinger" while `deploy_live.sh` and the owner's notes say Contabo (`/www/wwwroot/sales.mysolarhome.net`, aaPanel); TRD says PHP 8.3, the house standard says the server runs 8.2 (the draft uses nothing newer than 8.1 features); TRD §3 describes `company_settings` as a single row `id = 1` - superseded by the multi-company migration; 360 `API_CONTRACT` says every unique key includes `company_id` and so do ours.

### Questions for the owner (each with my default, used in the draft)
| # | Question | Default in the draft |
|---|---|---|
| Q1 | OK to add schema `estimator` to the existing project and to "Exposed schemas"? Current DB/storage size? | yes, after you read the usage |
| Q2 | Are the Estimator companies the same legal companies as in 360? Who keeps the two lists in step? | separate copy, kept by hand |
| Q3 | Same email + password in both apps (changing it in one changes both), or separate accounts? | shared |
| Q4 | Which people get Box Estimator access, with which role? (nobody automatically) | admin grants each |
| Q5 | May a `user` see all quotes of the company? Edit only their own while draft/sent? | yes / yes |
| Q6 | May a `user` see invoices and purchase orders? | no (least privilege) |
| Q7 | May a `user` give a discount? Up to what %? (company setting `max_discount_pct_user`) | 0 % |
| Q8 | GST: stay with one flat rate (D-GST), or CGST/SGST/IGST + HSN later (+12-16 h)? The tables keep `totals_version` and the customer state/GSTIN so it can be added by a new migration | flat |
| Q9 | Invoice dates must not go backwards within a financial year - keep or relax? | keep |
| Q10 | After a quote was **sent**, must older versions be kept? | `revision` counter + audit only |
| Q11 | Customer documents: may we store identity papers (Aadhaar, bank statements)? India's DPDP rules suggest not keeping what is not needed | allow PDFs/images, owner decides the list of types |
| Q12 | Files in Supabase Storage (needs bucket backup) or in a folder on your server? | Supabase Storage |
| Q13 | Quote numbering: `Q-0001` for ever, or per financial year like invoices? Number appears at first save | never resets, first save |
| Q14 | Does any REAL quote/invoice already exist in the prototype that must be imported? (we assume none; all data is demo) | none |
| Q15 | PO numbering `PO/2026-27/0001` OK (the prototype had none)? | yes |
| Q16 | Timezone for dates and financial-year cut-off | Asia/Kolkata |
| Q17 | Estimate: Phase 3 is now ~59 h expected (48-72), not 16-20 h, because it includes server-side pricing, cost privacy, multi-company, locking, files, tests and 13 screens. Accept, or cut scope (see MIGRATION_MAP) | accept |
