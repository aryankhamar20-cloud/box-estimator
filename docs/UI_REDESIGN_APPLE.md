# Box Estimator: Hub look as a "skin" layer (look and layout only)

Follows the owner's brief `C:\My solar\MySolar Admin Hub\docs\PROMPT_UI_SKIN_CATALOG_ESTIMATOR.md` (2026-11-30). Skills: apple-erp-design, aiteam, enterprise-software-development-leadership (Mode B), once, mysolar-app-setup 9b. NOT /odoo.
Replaces the first draft of this file (a per-screen rebuild, about 2 days). The skin method is used instead.

## Rules
Every function, route, calculation, price, print/export layout and saved data stays as it is. No markup, id or handler is changed. SSO button and old login stay. Self-hosted font only. No live step without the owner's OK.

## What was added (2 new stylesheets, 1 font)
| File | Role |
|---|---|
| `css/hub-skin-tokens.css` (after `mysolar-ui.css`) | Inter @font-face; Hub tokens as `--hs-*`; remaps the `--odoo-*` token values to the Hub values (the app's own tokens derive from them, and the app CSS has zero raw hex colours), so colour, type size, radii, heights follow |
| `css/hub-skin.css` (last) | Component skin: 15/22 Inter, 40 px controls, 56 px table rows, hairlines, no zebra, chips with black words, menus and dialogs, focus ring, phone rules (44 px targets, 16 px inputs) |
| `fonts/InterVariable-latin.woff2`, `Inter-LICENSE.txt` | Copied from the Hub (SIL OFL); `font-src 'self'` is already in the live CSP |

## Deviations used (same as the Hub, UI_REDESIGN D1 to D7) and one for the Estimator
D1 15 px body (16 on phone), D2 40 px controls / 56 px rows, D5 no zebra, D6 Inter, D7 labels above fields. D8: the (i) info tips stay (508 tips, owner UX rule); only their look changes (24 px, 40 px hit area).

## Not in this round (second round, say if wanted)
Lucide icon set (icons are baked into many files); list tables turning into cards at 600 px (needs `data-label` markup in JS-built tables); page header band with art; dark mode and Increase Contrast switch (the app has no theme switch today, so none was added; OS contrast preference is honoured in the skin).

## Gate evidence
See the chat report: tests, 12 screens at 1440/800 and 390 px (no page overflow, inputs 16 px on phone, no clipped buttons), build of the release folder (new files stamped), before/after screenshots. Deploy only after the owner says so: backup, smoke checks and one-line undo come from `tools/deploy_estimator.sh`.
