# Box Estimator: UI redesign brief, Apple look (look and layout only)

Status: PROPOSAL, 2026-11-30. No code is written until the owner approves section 2 (deviations).
Skill: `apple-erp-design` (demo v6, section 9 owner direction). Method: `aiteam/references/ui-ux.md` section 6.
Owner decision (2026-11-30): the Estimator is redesigned in the Apple look, the same look as the new MySolar Hub.
Today the Estimator uses the Odoo-20 look (217 KB of CSS, 297 `o_*` rules). One look per screen: Odoo is removed, not mixed.

## 0. Owner rule: functions do not change
Look and layout only. Every screen, button, field, role rule, print document, SSO sign-in and API call stays exactly as it is.
Anything new (new screens, new data, new buttons) is a separate decision and is NOT part of this work.

### 0.1 Must not change (tests guard them)
- All 12 screens: Dashboard, New Estimate (build), Quotes, Customers, Purchase lists, Users, Companies, Price lists (price), Masters, Price list (pricelist), Profile, Settings; plus home menu, company switcher, account menu, login, forgot/reset, Hub sign-in button, first-run.
- Print documents (quotation, annexure, purchase order, price list): their own print CSS and layout stay as approved on 2026-10-22. Screen look only.
- `js/*` logic, `api/*`, ids and `onclick` handlers (`tools/check-handlers.js` must stay green), roles and what each role sees, company scope, SSO (`slHub`, `/sso/*`).
- The 508 (i) info tips and their texts (see D8).

## 1. KEEP / CHANGE / DROP
| | Item |
|---|---|
| KEEP | Information architecture, tab order, header content (company switcher once, period if any, user menu), role visibility, empty states ("No entries yet"), real data only, Rupee/date formats |
| CHANGE | Colours and tokens (white/black base, hairlines, system hues), type scale, control sizes, tables, cards, dialogs, menus, toasts, badges to Apple chips (icon + text), login screens, home menu, charts palette |
| DROP | Odoo purple `#714B67`, teal links, grey page background `#F8F9FA`, soft-fill badge colours with coloured words, zebra stripes, Odoo-specific classes after the swap |
| NEW (look only) | Dark, Increase Contrast, Reduce Motion, Reduce Transparency switches (`data-theme`, `data-contrast`, `data-motion`, `data-transp`), page header band per screen (same elements, moved) |

## 2. Deviations needing owner approval (numbered; say "approve D1..D8" or name the ones to change)
Same readability decisions as the approved Hub redesign (UI_REDESIGN.md D1 to D7), plus Estimator-specific ones.

| # | Deviation from the skill | Why |
|---|---|---|
| D1 | Body text 15 px desktop / 16 px phone (skill 13 px), minimum 13 px, KPI value 28 px | Easy to read for non-technical staff; phones zoom into inputs below 16 px |
| D2 | Controls 40 px (phone 44), small 32, table row 48 (skill 28/32), sidebar-less header 56 px | Touch targets and readability; the Estimator is also used on phones and tablets |
| D3 | Page header band with title and subtitle (existing `#pageTitle`-type elements moved, no new text), with a small inline SVG art in blue tints, hidden in Increase Contrast | Reference look the owner asked for; art is `aria-hidden`, never behind text |
| D4 | Navigation stays a top bar plus home menu (not a left sidebar) | Estimator has 12 screens and today's flow works; moving to a sidebar changes layout structure, not only looks |
| D5 | No zebra striping; hairline row separators | Rows already have hover and selected states |
| D6 | Self-hosted Inter variable font (WOFF2, Latin, ~100 KB) after the Apple fonts; `font-src 'self'` is already in the live CSP | Windows PCs fall back to Segoe UI, which looks smaller |
| D7 | Field labels above fields (not a right-aligned label column); section headings 18 px / 600 | One form rule, readable on phone |
| D8 | KEEP the (i) info tips (Estimator owner rule: short UI text, (i) for rules). The Hub rule "no (i) popovers" does NOT apply here. Restyle only: 24 px round button inside a 40 px hit area, Apple popover | 508 tips exist and are covered by `tests/info.test.js` (2048 checks). Removing them would change functions |

## 3. Tokens
Copy the skill tokens unchanged (`--bg --label --label2 --fill --sep --ctl-line`, the 12 `--d-*` hues, `--x-*` accessible variants, `--accent`, `--accent-solid:#0071E3` for filled surfaces with words, `--accent-t`, `--bad-t`).
Old Odoo variable names (`--odoo-*`) are kept as aliases to the new values during the migration so nothing breaks half-way; aliases are removed in the last step.
Semantic status: draft = gray, sent = blue, won/paid = green, lost/void = red, needs action = orange. Each chip = icon + text, black/white words.
Charts: native SVG, system hues mapped to the same status meaning, legend with direct values.

## 4. Type scale (after D1)
| Use | Desktop | Phone |
|---|---|---|
| Body, table cells, fields, buttons | 15/22 | 16/24 |
| Meta, column headers, chips, helper text | 13/18 | 13/18 |
| Window/page title | 20/26, 600 | 22/28 |
| Section heading | 18/24, 600 | 18/24 |
| KPI value | 28/32, 700, tabular | 28/32 |
Numbers: `tabular-nums`, right-aligned in tables.

## 5. Components (visual only; existing class and id names stay, new names only for new look wrappers)
Header band, KPI cards (existing dashboard numbers only), list card with filter bar, table (sticky header, 48 px rows), chips, avatar, buttons (Prominent / Tinted / Gray / Plain / Destructive), fields (40 px, label above), segmented control (existing tab switches), menus and popovers (glass, radius 10), dialogs (`askConfirm`, `askPrompt`, radius 14, destructive confirms name what is deleted), toasts with Undo where it exists today, skeleton and empty states, (i) info popover (D8).

## 6. Per-screen layout (all existing elements)
Each screen is checked at 390, 768 and 1440 px, light and dark.
| Screen | Layout note |
|---|---|
| Login, forgot, reset, Hub button | Centered card, Prominent sign-in, Hub button as Gray; no text change |
| Home menu / company switcher / account menu | Tile grid with system-hue icon tiles and a text label; menus as glass popovers |
| Dashboard | Header band, 4 KPI cards, pipeline bars, quick-start card |
| New Estimate (build) | Two-pane form on desktop, stacked on phone; BOM table with 48 px rows; totals card sticky on desktop |
| Quotes, Purchase lists, Customers, Users, Companies | Header band + filter bar + list card + paging |
| Price, Price list, Masters | Wide tables keep horizontal scroll inside the card only; sticky first column kept |
| Profile, Settings | Grouped cards, labels above fields |
| Manual (`manual.html`) | Same tokens via `mysolar-manual.css`; content unchanged |

## 7. Implementation order (small commits on branch `apple-ui`; each = CSS or markup only; ONE full test run at the end of a step group)
1. Tokens, fonts, base, aliases (no visible change except colours); check handlers and info tests.
2. Shell: header, home menu, menus, dialogs, toasts.
3. Tables, chips, buttons, fields (shared components).
4. Dashboard and charts.
5. New Estimate, Quotes, Purchase lists.
6. Customers, Users, Companies, Masters, Price lists, Profile, Settings.
7. Login and first-run screens.
8. Manual page; remove Odoo aliases; docs and tracker.

## 8. UI gate (every step, evidence required)
Light, Dark, Increase Contrast; Reduce Motion; keyboard only (focus ring 3 px accent); contrast 4.5:1 text and 3:1 controls; 390 / 768 / 1440 px with no page-level horizontal scroll; no coloured words; no grey page background; numbers tabular and right-aligned; zero console errors; every role (admin, manager, user) walked in the mock; `tests/*` green (timing tests run alone on a quiet PC); print documents unchanged (`tests/print-docs.test.js`).
Deploy only after the owner says "deploy" (backup, smoke checks and undo line as in `tools/deploy_estimator.sh`).

## 9. Estimate (working time, without waiting for approvals)
Brief approval: owner. Steps 1 to 8: about 14 to 18 hours of work, plus 3 to 4 hours of testing. About 2 working days.

## 10. Not now (would change functions)
New screens or KPIs not computable today, left sidebar navigation, removing (i) tips, dark-only features beyond the theme switch, changes to print layouts.
