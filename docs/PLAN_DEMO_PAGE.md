# "Demo & instructions" page with animated GIFs (plan, 2026-10-16)

The owner asked for the same page the Sales & CRM Hub has: a **Demo & instructions** item in the name menu that opens a manual with animated GIFs. Model: `C:\My solar\Sales CRM Hub` (`docs/GIF_GUIDE.md`, `tools/build-manual.js`, `js/manual.js`, `manual.html`, `tools/gifs/`).

## How it works here
- The GIFs record the REAL app (server mode) against `tools/mock-api.js` (fictional data, in memory, no database, no real company). Recorder: `tools/gifs/lib.js` (puppeteer-core + the installed Chrome in its own headless profile; `puppeteer-core` and `marked` are taken from the Hub's `node_modules`, no install here).
  `node tools/mock-api.js <port>` then `APP_URL=http://127.0.0.1:<port>/?api=1 node tools/gifs/scenarios/<id>.js`. Accounts: see the header of `tools/mock-api.js` (`openApp({as:'admin'|'manager'|'user'})`).
- Files: `docs/manual/NN-name.md` (chapters, plain Markdown, English, short sentences, no jargon), `docs/assets/gifs/<id>.gif|.md|.jpg` (GIF, written steps, poster), `tools/gifs/scenarios/<id>.js`, builder `tools/build-manual.js` -> `manual.html`.
- Chapters: 01 Watch the demos (gallery, made by the build) | 02 Getting started (sign in, dashboard, menus, company switch, name menu, password) | 03 Prices and masters | 04 Customers | 05 Estimates (new estimate, BOM, save, print, status) | 06 Sales (invoice, payment, purchase list) | 07 Admin (users, companies, company profile, settings, backup).
- Page rules: CSP of the live site (no eval, scripts only `'self'` + the one hashed script; images from `'self'`), works at 375 px, light and dark, no horizontal page scroll, GIFs load only when Play is pressed (poster first). Release: `tools/build-release.js` must ship `manual.html`, `js/manual.js`(if any) and `demos/*.gif|jpg` and nothing else new; `tools/deploy_estimator.sh` + nginx cache rules keep `/demos/` working (static, immutable by name or no-cache; decide in the build agent's report, nginx changes need the owner's OK).
- No real data, no keys, no passwords of real people anywhere in a GIF.
