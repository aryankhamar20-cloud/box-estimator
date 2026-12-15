# Box Estimator: per-box access (Hub ticks, Estimator enforces)

Owner decision 2026-12-15. The Hub is the only place that manages access. For each person it can tick individual permission
boxes (levels Basic / Medium / Advance = full / Custom). The Estimator enforces those boxes **on the server**.

## 1. Contract with the Hub

| Item | Value |
|---|---|
| Column | `estimator.profiles.hub_perms jsonb`, nullable, no default |
| `null` (or column missing) | no per-box setting: the person is treated **exactly as before, by role** |
| JSON array of strings | the permission codes the person may use. Anything not in the list is refused |
| not an array of strings (a string, an object, a number) | treated as an EMPTY list (closed), never as "no setting" |
| unknown codes | ignored |
| always on | `quote.view`, `customer.view` (a person can never be locked out of the app itself) |
| `role` | the Hub sets it to the **smallest role covering the ticks** (admin / manager / user, existing sync). The database role fence is therefore never narrower than the ticks |
| rule in PHP | `can(code) = role allows code AND code is ticked`. The boxes only ever **narrow** what the role and the database allow; they cannot widen anything |
| SSO | unchanged: the Hub role must still equal the profile role (`HubSso.php`) |

The 26 codes (`Guard::BOXES`, with the lowest role whose server gate allows them today):

| Area | Codes |
|---|---|
| Quotes | `quote.view`, `quote.edit`, `quote.send`, `quote.decide` (manager), `quote.void`, `quote.restore` (admin), `quote.reprice` (manager), `quote.note` |
| Customers | `customer.view`, `customer.edit`, `customer.remove` (manager) |
| Cost | `cost.view` (manager) |
| Masters | `price.edit`, `master.edit`, `master.delete`, `bom.edit`, `kit.edit`, `pricelist.edit` (all manager) |
| Product orders | `po.view`, `po.manage` (manager) |
| Dashboard and data | `dash.view`, `activity.view` (manager), `export.list` (manager) |
| Administration | `company.profile`, `company.manage`, `data.transfer` (admin) |

Role defaults are what the server already allowed. Two are looser than the Hub catalogue so that **nothing changes for a person without boxes**:
`dash.view` (the dashboard answers every member; a user just gets no markup figure) and `master.delete` (the server lets a manager delete masters;
only the screen hides it). `quote.void` is `user` because the database lets a user void an own draft; the database still decides who may do what.

## 2. What is enforced where

| Layer | What |
|---|---|
| `Guard::can()` / `need()` | one check at every route in the list: quotes (edit, note, send / decide / void by the target status, restore, reprice, typed number), customers (edit, remove, deactivate, documents), cost (prices, price history, models, BOM library, cost keys in bodies), masters (edit, delete), BOM / kit / pricelist edits, product orders, dashboard, activity (empty list when not ticked, as for a user today), export, company profile, companies, import / export of whole companies |
| status moves | `POST quotes/{id}/status`: `sent` needs `quote.send`, `void` needs `quote.void`, `won` / `lost` / back to `draft` need `quote.decide`. Only the TICK is checked in PHP; who may make the move (a user: own draft only) stays with the database function |
| cost scrub | `Guard::scrub()` removes every cost key when `cost.view` is not allowed (a manager without the box gets the user's view); `can_see_cost` and the dashboard markup follow it |
| UI | the profile (`bootstrap`, `auth/me`, sign-in) carries `perms` (every box the person has, catalogue order) and `per_box`. The nine old UI codes (`permissions`) are derived from the same rule; with no per-box setting they are the old role lists, unchanged |
| deny | the usual `403 {error}`; text "Your access does not include this. Ask an administrator." when the role would allow it, the old role sentences otherwise |
| role-only admin routes (not one of the 26) | the Users list and its Hub-closed writes, the users export: `Guard::requireAdmin()` now also needs the `company.manage` box when `hub_perms` is set, so an admin made by ONE tick elsewhere cannot read the people list. With `hub_perms` null nothing changes |

`price.edit` also needs `cost.view` (the price screens are cost screens). **Suggested Hub label for `price.edit`: "Edit prices (also tick: See cost prices)"**; `quote.reprice` also needs `quote.edit`; `pricelist.edit` on prices needs `cost.view`.

## 3. How fast a change reaches a person (propagation)

Before this change the role was read at sign-in and refreshed only by `bootstrap` / `auth/me` (a page load). Now `api/index.php` calls
`Session::refreshIfStale()` before routing on every request that carries a session:

* it re-reads the person's `estimator.profiles` row (role, `hub_perms`, `is_active`, must-change-password) **at most every 30 seconds** (`PROFILE_REFRESH_SECONDS`, 0 to 300, default 30; 0 = on every request, used by the tests);
* **delay = up to 30 seconds after the Hub wrote the row**, in an already open session, with no sign-out. The Hub's own sync lag comes on top of that;
* a person whose profile is gone or `is_active = false` (access set to None) gets **401** on the next call after that window and the session is destroyed;
* when the re-read finds a changed role or box list the answer carries `X-Access-Changed: 1`; the page then re-reads `auth/me`, the menu follows, and a page that is no longer allowed is left for the dashboard with a message. A 403 from any call triggers the same re-read (at most once every 5 seconds);
* if the database cannot be reached the last known values are kept (nobody gets MORE than the database last said);
* cost: one small read per active person per 30 seconds.

## 4. Live order (each step has its undo)

| # | Step | Behaviour after it | Undo |
|---|---|---|---|
| 1 | Owner runs the column SQL below | nothing changes (nothing writes or reads the column yet) | `alter table estimator.profiles drop column hub_perms;` |
| 2 | Deploy this Estimator code (`tools/deploy_estimator.sh --yes-really-deploy`) | behaves as before while `hub_perms` is null for everybody. Safe BEFORE step 1 as well (a missing column reads as null) | `bash tools/deploy_estimator.sh --rollback <backup stamp> --yes-really-deploy` |
| 3-6 | Hub side: rows inactive, sync function writes `hub_perms` and the smallest covering role, Hub deploy, activate and test with one person | per person | Hub side |

SQL the owner runs in the Supabase SQL editor (file `db/migrations/20261215120000_estimator_hub_perms.sql`):

```sql
alter table estimator.profiles add column if not exists hub_perms jsonb;
```

Undo (file `db/rollback/20261215120000_estimator_hub_perms_rollback.sql`; run it only after the Hub stopped writing the column):

```sql
alter table estimator.profiles drop column if exists hub_perms;
```

`authenticated` can read its own profile row (so the API sees the column with the user's token) but cannot write it: the existing UPDATE grant lists only `(email, full_name, role, is_active)`.

## 5. Risks

| Risk | Mitigation |
|---|---|
| Lock-out | `quote.view` and `customer.view` always on; the database keeps its last-admin trigger; a Hub tick set that needs a higher role gets that role (the Hub's job); an empty list still lets the person sign in and see quotes and customers |
| Privilege creep | the boxes only narrow (role AND tick); malformed values close, never open; an unknown code gives nothing; tests prove each route is refused without its box and passes with only its box |
| Breaking today's people | `null` = old behaviour: tests run every gated route as admin / manager / user with `null` and check the old sentences |
| Role lowered but box list stays | the role gate still applies (AND) |
| Stale session | at most 30 seconds, see section 3 |
| Finer buttons not hidden | the screen hides pages, the price column, the nine coarse codes and, in the quote record bar, Void / Restore / Send / Product order and the status options the boxes forbid. Buttons elsewhere (for example the quotes list) may still show and then answer the 403 sentence |

## 6. Tests

`tests/php/cases/perbox_test.php` (matrix of every gated route: box missing is 403 with nothing written, only that box passes, `null` equals today with the old sentences, always-on pair, status moves, activity, cost scrub, profile output, malformed values, propagation both ways, deactivation, delay window) and `tests/per-box-ui.test.js` (Store box list, header and 403 signals, pages and price column follow the list, nothing changes without a list).
