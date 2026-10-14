# Box Estimator - Phase 3 migration map

Status: DRAFT. Maps every browser entity/field of the prototype to the database, then gives the build order, hours and tests per step.
Field lists are from `main` after Wave 1 (`js/app.js` `const DB`, `CO`, `persistDB`, the customer modal, `saveQuote`, `createInv`, `genPur`, `savePricelistTpl`) plus what the Wave 2 worktrees added so far (read-only: `js/totals.js`, `js/sales-utils.js`, `js/store-utils.js`). Wave 2 may still rename things; re-check each row when its step starts.

## 1. Browser storage inventory -> destination

| Today (localStorage key) | Holds | Destination |
|---|---|---|
| `ms_companies` | company list + profile fields | `companies` + `company_settings` |
| `ms_users` | users with a plain-text PIN | Supabase Auth + `profiles` + `user_companies` (PIN deleted) |
| `ms_session`, `ms_last_company` | who is signed in, active company | PHP session (cookie `estimator_session`) |
| `ms_c<id>_db` (blob: customers, quotes, invoices, purchases, prices, activity, customBoms, product_cats, brands_custom, pricelists, bomGroups) | all business data of a company | one table per entity below |
| `ms_docs`, `ms_c<id>_docs` | customer documents as base64 | private Storage bucket + `customer_documents` |
| `ms_c<id>_draft` | wizard autosave | `quote_drafts` |
| `ms_c<id>_co`, `ms_c<id>_co_logo` | company profile and logo | `company_settings`, `company_cost_settings`, Storage `logo` |
| `ms_theme ms_uishape ms_bstyle ms_anim ms_density ms_sidebar ms_sidebar_collapsed ms_font ms_recent` | UI preferences | **stay in localStorage** (per user, per browser) |
| `ms_dev_seed_off`, `js/dev-seed.js` | dev-only sample data | stays dev-only; never deployed |

## 2. Field map (prototype -> table.column)

### Companies and users
| Prototype | Database |
|---|---|
| company `{id,name,tagline,address,phone,email,gstin,logoData,quotePrefx}` | `companies(id,name,is_active)` + `company_settings(legal_name,tagline,address,phone,email,gstin,logo_path,quote_prefix)`; id `c<n>` becomes bigint |
| user `{id,name,role,pin,companyIds,avatar,color}` | `profiles(user_id,email,full_name,role,is_active)` + `user_companies`; `pin` deleted; `avatar`/`color` are derived from the name in the UI; role `user/manager/admin` unchanged |

### Company profile `CO` -> `company_settings` / `company_cost_settings`
`name`->`legal_name`; `tagline address city phone email website gstin` same; `bank`->`bank_account`; `ifsc upi` same; add `bank_name`, `pan`, `state`, `pin`; `logoData`->Storage + `logo_path`; `logoPos`->`logo_pos`; `quotePrefx`->`quote_prefix`; `termsDefault deliveryDefault validityDefault noteDefault`->`*_default`; `gstRate`->`gst_rate`; `showGST`->`gst_default_on`; `marginDefault` (markup %)->`company_cost_settings.default_markup_pct`. **New:** `invoice_prefix`, `po_prefix`, `invoice_due_days`, `max_discount_pct_user`. **Stay local (UI prefs):** `uiShape btnStyle animSpeed fontFamily fontScale sidebarMode sidebarBg bgType openNewTab density dateFormat confirmDelete denseTables toastDuration csvSep autoSaveInt`. **Dropped:** `roundTotals` (the rounding rule is fixed, D-NUM/A-Money), `defaultDisc` (a discount is chosen per quote).

### Masters
| Prototype | Database |
|---|---|
| `DB.brands {id,n,cat,on,note}` | `brands(code=id slug, name, category, is_active, note)`; built-in and `brand_*` custom brands are no longer different |
| `DB.products {id,n,cat,spec,on}` (+ `size`, `unit` from Wave 2) | `products(code, name, category_id->product_categories, spec, size, unit_id->units, is_active)` |
| `DB.product_cats [string]` | `product_categories(name)` |
| `DB.units [string]` (Wave 2) | `units(name)` |
| `DB.bomGroups [string]` | `bom_groups(name)` |
| `DB.prices {"<bid>_<pid>": number}` | `prices(brand_id, product_id, unit_cost)`; unique per company; a missing key = no row |
| `DB.boms {id,n,cat,in,out,tags,specs,items:[{pid,bid,n,qty,rate}]}` | `bom_templates(code,name,group_id,specs,tags)` + `bom_template_items(line_no,product_id,brand_id,qty)` + `bom_template_item_costs(rate_override)`; `in`/`out` dropped (meaningless: 1/1 on all templates, AUDIT section 6); the item name `n` is looked up from the product |
| `DB.pricelists {id,name,type,cat,brand,validFrom,validTo,notes,created,prices{},status,priceCount,assignedTo}` | `pricelists(name,kind,category_id,brand_id,valid_from,valid_to,notes,is_active)` + `pricelist_prices` + `pricelist_assignments(customer_id)`; `priceCount` is derived |

### Customers
`{id,name,firm,type,industry,phone,phone2,email,website,city,state,pin,country,gstin,gstType,pan,payTerms,creditLimit,rating,priority,source,salesperson,tags[],bank,ifsc,bankName,notes,documents[],createdAt,updatedAt}` -> `customers(name,firm,customer_type,industry,phone,phone2,email,website,address(new),city,state,pin,country,gstin,gst_type,pan,pay_terms,credit_limit,rating,priority,source,salesperson,tags,bank_account,ifsc,bank_name,notes,is_active,created_at,updated_at)`. `documents[] {type,name,data(base64),added,size,mime}` -> `customer_documents(doc_type,title,storage_path,mime_type,size_bytes,sha256)` + the file in Storage. Customer links are by `customer_id` from now on (AUDIT D14); old quotes that only have a name stay unlinked (`customer_name` + snapshot).

### Quotes
| Prototype (`saveQuote`) | Database |
|---|---|
| `id` (counter) | `quotes.id` (identity) |
| `qno` ("Q012" / "Q-0012") | `quotes.qno` ("Q-0012"), allocated by the server at first save |
| `title customer project site terms delivery validity note` | same columns; `customer` -> `customer_name` (+ `customer_id`, `customer_snapshot`) |
| `date` | `quote_date` |
| `status` (draft/sent/won/lost/invoiced/void) | `status`; dates `sent_at won_at lost_at lost_reason void_at void_reason` (new) |
| `margin` | `quote_costs.default_markup_pct` (cost side) |
| `freight other gst discount` | `freight`, `other_charges`, `gst_enabled`, `discount_type/value/base` |
| `cost` | `quote_costs.cost_total` (cost side) |
| `sell`, `discAmt`, `final` | derived by the server: `subtotal`, `discount_amount`, `taxable`, `gst_amount`, `grand_total`, `round_off`, `payable` (all stored as the snapshot) |
| `boms[] {id,name,tmplId,items,margin,qty,specs}` | `quote_boms(line_no,name,template_id,template_name,qty,specs,unit_sell,amount)` + `quote_bom_costs(markup_pct,markup_applied,unit_cost,cost)` |
| `boms[].items[] {id,pid,bid,qty,cr,mr,note}` | `quote_items(line_no,product_id,brand_id,names,spec,size,unit,qty,unit_sell,amount,price_missing,note)` + `quote_item_costs(unit_cost,markup_pct,markup_applied,cost,rate_source)`; `cr` (custom rate) -> `unit_cost_override`, `mr` -> `markup_pct` |
| `items[]` (legacy mirror of `boms[0].items`) | dropped |
| `notes[] {text,ts,author}` | `quote_notes(note,created_at,created_by,author_name)` |
| `savedAt` | `created_at` / `updated_at` (database) |
| `BLD._origId`, step, undo stack | stay in the browser (builder state); the autosave goes to `quote_drafts` |

### Invoices and payments
Prototype `{id,no,qid,qno,customer,title,date,amount,status,paidAmt,note}` (+ Wave 2 `payments[] {id,date,amount,mode,note}`, `dueDate`, `void`) -> `invoices(invoice_no,fy,seq,quote_id,qno,customer_*,title,invoice_date,due_date,subtotal..round_off,amount,note,void_*)` + `invoice_payments(paid_on,amount,mode,reference,note,void_*)`. `status` (unpaid/partial/paid/overdue) is **not stored**: `v_invoices` derives it; `paidAmt` is the sum of live payments.

### Purchase orders
Prototype `{id,qid,qno,customer,title,date,status,items:[{pid,bid,qty,pRate,rcvd,vendor,poNote,note}]}` -> `purchase_orders(po_no,fy,seq,quote_id,qno,po_date,status,customer_name,title,note,void_*)` + `po_items(line_no,product_id,brand_id,names,qty,unit_cost=pRate,received_qty=rcvd,vendor,note)`. Quantity is now line qty x BOM qty (the prototype used the line qty only).

### Activity
`DB.activity [{msg,ts}]` (last 100, in the browser) -> `audit_log` (who/when/what, written by the database and the API). Old entries are not migrated.

## 3. Build order, hours and tests

"Hours" = focused developer hours with AI agents doing the typing and the developer reviewing, testing in the browser and fixing (the scale of the earlier 16-20 h estimate). Backend steps are shorter than from scratch because this draft already contains the SQL and the route skeletons: those hours are review, finish, run in a dev project and test. The order keeps dependencies: customers/masters before prices before quotes before invoices before POs.

Test levels: **SQL** = pytest against a local PostgreSQL (see `phase3/tests/TEST_PLAN.md`); **API** = PHP routes with a fake Supabase (360's `fake_supabase.py` approach) or the dev project; **UI** = clicked in the built-in browser per role with screenshots; **JS** = node tests of pure helpers.

| # | Step | What is done | Tests that must pass | Hours |
|---|---|---|---|---|
| S0 | Backend foundation | fork the 7 lib files with the changes in API_CONTRACT 1.1; config file; `V.php`/`Files.php` finished; `index.php`; local run on `php -S` against the dev project; `check_no_service_key.py` copy | `php -l` all; `V_test.php` (every validator attacked); key-leak check | 3.0 |
| S1 | Database build and tests | review the 7 SQL files; run them (twice) in a **dev** Supabase project / local PG; pytest harness (stub `auth`, roles, `estimator` schema), RLS matrix per role x company, numbering, pricing + parity fixtures, void rules, audit append-only | SQL suite green; each permission test seen to fail with the rule removed | 7.0 |
| S2 | Login, session, shell, `Store` core | real login screen (no PIN), `Store` (list/get/save/remove/action, lock, busy/error/401), company switcher + header menu (Sign out / Password), role-gated menus, bootstrap loader, local driver | UI: sign in/out as each role; stale-tab 409; 401 mid-work; throttle 429; no console errors | 6.0 |
| S3 | Users and companies screens | users list/create/link-existing/role/deactivate/reset, company create/rename/archive, memberships | API: last admin, self-demotion, link existing; UI per role | 3.0 |
| S4 | Customers + documents | list/search/paging, modal tabs, documents upload/stream/void, customer snapshot idea, 5 `persistDB` sites removed | API + UI: GSTIN/PAN checks, 409 on two editors, file type/size attacks, user cannot edit others' customers | 3.5 |
| S5 | Settings + logo | company profile, GST rate, prefixes, defaults, logo upload/stream; `persistCO` removed | UI: admin only writes; logo SVG refused; lock | 2.5 |
| S6 | Masters | units, categories, groups, brands, products with ids, delete rules (409 "deactivate"), usage counts; 20 sites removed | API: delete in use refused, prefix-delete bug cannot happen; UI | 3.5 |
| S7 | Price matrix + pricelists | matrix grid save per cell batch, pricelists CRUD + prices + assignment, `sell-prices` | SQL/API: user gets no cost anywhere; pricelist beats matrix; UI | 3.5 |
| S8 | BOM templates | template save with lock, cost override side table | SQL/API: user sees lines but no `rate_override` | 2.0 |
| S9 | **Quotes** | builder reads `DB.*`, live totals with `totals.js` (cost roles) or `Store.preview` (user), save/edit with lock, reprice, warnings, status actions, void, notes, server drafts, list/search/paging, print from the saved quote | SQL: pricing fixtures = JS fixtures (parity), frozen rates, user cannot send markup/cost, edit own only, status machine, number gapless on failure, 50 parallel saves get 50 distinct numbers; UI: create 2-BOM quote as manager and as user, edit, print, compare screen = print = invoice amount | 11.0 |
| S10 | Invoices + payments | create from won quote, list/filter/overdue, payments (add/void), void invoice, print from saved data | SQL: gapless FY numbers, FY rollover on 1 April (IST), overpay refused, void keeps number, one live invoice per quote; UI | 3.0 |
| S11 | Purchase orders | create from quote (qty x BOM qty), receive, void | SQL/API: consolidation, no live second PO; user gets 403/empty | 2.0 |
| S12 | Dashboard + activity | `dashboard` rpc drives the cards; activity feed from the audit log | SQL: figures equal list totals; user sees no cost/invoice parts | 1.5 |
| S13 | Export + backup | export CSV/JSON per entity (formula-injection safe); backup script extended to schema `estimator` + bucket copy; restore rehearsal | export attack tests; restore into a scratch DB and compare row counts | 2.0 |
| S14 | Hardening and QA | 5-user concurrency run (locks, numbers), permission matrix in the browser for 3 roles, security review (no key/URL in the browser, headers, CSP interim policy from AUDIT 7), speed bench of bootstrap/quotes, docs + STATUS, delete `persistDB/restoreDB` and the blob keys | full suites green once; screenshots; owner walkthrough | 5.5 |
| | **Total (expected)** | | | **59.0** |

Range **48-72 h**. Not included: Phase 4 deploy (3-4 h), Phase 5 real-data import + UAT (6-10 h plus client time), full CGST/SGST/IGST + HSN invoices (+12-16 h, owner question Q8).

Why this is above the earlier 16-20 h: that figure was for a CRUD API with a flat GST setting. This design adds what the owner's decisions require and the audit found missing: server-side pricing and cost privacy by role (S1, S7-S9), multi-company with the 360 company model (S2-S3), optimistic locking and per-record saves for 5 users (S2 plus every screen), file storage (S4-S5), gapless FY numbering, void rules, audit, and a real test suite (S1, S14). If time must be cut: (1) ship pricelists in a later release (-3.5), (2) POs read-only list first (-1), (3) skip `activity` (-1.5), (4) keep users/companies screens minimal (-1.5): about 51 h; anything deeper (for example dropping the multi-company screens or the test suite) is a risk decision, not a saving I recommend.

### Cut-over plan (no big bang)
1. S0-S3 first: from then on the app opens only after a real login, but all data still comes from the `local` driver.
2. Each of S4-S12 flips one entity to the server: `Store.useServer(['customers'])`, the screen reads `DB.customers` as before, the local blob for that entity is no longer written. The dev seed (`js/dev-seed.js`) is never copied to the server: the dev project is filled by hand or by the Phase 5 importer.
3. S14 deletes `persistDB/restoreDB`, the local driver (keeps only the localhost seed for viewing) and the old keys.
4. Nothing of the prototype's browser data is migrated (it is demo data, AUDIT section 6); real data arrives in Phase 5 from the client.
