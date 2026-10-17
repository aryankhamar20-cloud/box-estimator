# Demo GIFs and the "Demo & instructions" page

The name menu (top right) has **Demo & instructions** as its first item. It opens `manual.html` in a new tab: the written manual with animated demos (GIFs) in the chapters and a gallery of all of them in the first chapter, **Watch the demos**. The page is public static content: it calls no API, holds no company data, and works for a person who is not signed in. Plan and background: `docs/PLAN_DEMO_PAGE.md`.

## Where the files live

| What | Where |
|---|---|
| The written manual (one file per chapter; every `# Title` line starts a chapter) | `docs/manual/NN-name.md` (read in file-name order) |
| A demo GIF | `docs/assets/gifs/<id>.gif` |
| The text of a demo (title, steps, tips, roles, "if it looks different") | `docs/assets/gifs/<id>.md` |
| The poster picture of a demo (made by the build, do not edit) | `docs/assets/gifs/<id>.jpg` |
| The script that records a demo | `tools/gifs/scenarios/<id>.js` |
| The recorder (browser frames, cursor, captions) and the GIF assembler | `tools/gifs/lib.js`, `tools/gifs/assemble.py` |
| Poster maker (middle frame, JPEG quality 70, same size) | `tools/gifs/poster.py` |
| The page builder | `tools/build-manual.js` |
| The page itself (built file, committed) | `manual.html` |
| The page style and script | `css/mysolar-manual.css`, `js/mysolar-manual.js` (shared with the other apps: change them in mysolar-ui, then `python -I <mysolar-ui>/tools/sync_ui.py estimator --manual --apply`) (plain files: the live site allows no inline script) |
| In the release (`dist/`) | `dist/manual.html`, `dist/demos/<id>.gif` and `<id>.jpg`; `manual.html` is rewritten to point at `demos/` |

The demo ids are fixed (list at the top of `tools/build-manual.js`, `GIF_IDS`). One id = one GIF + one `.md` + one line `<!-- gif:<id> -->` in a chapter file.

| Chapter | Demo ids |
|---|---|
| 02 Getting started | `ch2-sign-in-and-home`, `ch2-menus-and-company-switch`, `ch2-name-menu-and-password` |
| 03 Prices and masters | `ch3-brands-products-bom-templates`, `ch3-price-matrix`, `ch3-price-list` |
| 04 Customers | `ch4-customers-and-documents` |
| 05 Estimates | `ch5-new-estimate`, `ch5-save-print-and-status`, `ch5-revise-and-copy` |
| 06 Sales | `ch6-invoice-and-payments`, `ch6-purchase-list` |
| 07 Admin | `ch7-users-and-roles`, `ch7-companies-and-profile`, `ch7-settings-and-backup` |

`docs/manual/00-about-this-page.md` explains the page itself (how to open it, how to play a GIF, the roles). The chapter **Watch the demos** is made by the build and has no file.

## Record or re-record one demo

The GIFs show the REAL app (server mode) against `tools/mock-api.js`: fictional data, in memory, no database, no real company, no real password. Never record against a live server.

1. Start the mock in the background: `node tools/mock-api.js 8841` (any free port).
2. Run the scenario: `APP_URL="http://127.0.0.1:8841/?api=1" node tools/gifs/scenarios/<id>.js`. It opens the app in its own headless Chrome, signs in with a fictional account (`openApp({ as: 'admin' | 'manager' | 'user' })`, accounts are in the header of `tools/mock-api.js`), plays the steps and writes `docs/assets/gifs/<id>.gif`. Aim for under 1.5 MB per GIF. `puppeteer-core` is taken from the Sales & CRM Hub copy (`tools/gifs/lib.js`); nothing is installed here.
3. If the steps changed, edit `docs/assets/gifs/<id>.md` too. Format of that file:
   - `# Title` (shown on the card and under the picture)
   - a line `What you will learn: ...`
   - a numbered list of steps (`1. ...`; `**bold**` works)
   - `## Tips`, `## Who can do this` (the words **Admin**, **Manager** and **User** become chips), `## If something looks different`
4. Rebuild the page (below), look at it, commit the `.gif`, `.md`, `.jpg` and `manual.html`.

## Build the page

```
node tools/build-manual.js          # manual.html (+ the posters docs/assets/gifs/*.jpg)
```

- It needs Python with Pillow (the posters) and the dev module `marked` (taken from the Sales & CRM Hub copy when it is not installed here). Re-run it after ANY change of a chapter, a demo text, `css/manual.css` or `js/manual.js`: the page carries the `?v=` stamps of those files, and `tests/demo-page.test.js` fails when they are stale.
- A line `<!-- gif:<id> -->` in a chapter becomes the figure of that demo: poster picture with a big **Play** button; pressing it swaps the picture for the GIF (it is loaded only then, so the page stays light; nothing plays by itself). **Restart** plays it again, **Stop** goes back to the picture. Under it the **Watch and follow** box is made from the `.md`.
- A GIF that is missing is skipped with a warning (the build never fails for it). A GIF without a `.md` is shown without the written box (warning). A GIF with no marker in any chapter appears only in the gallery (warning).
- The first chapter **Watch the demos** (gallery grouped by chapter) is made by the build; it is left out when there is no GIF at all.
- The build REFUSES to write a page with an inline `<script>`, an `on...=` attribute, a `javascript:` link, an iframe/object/embed/form (so a chapter text cannot break the live Content-Security-Policy).
- Optional: `node tools/build-manual.js --root <folder> --out <file>` builds from another folder (the test uses it with a temporary set of fake GIFs).
- To add a demo: record it, add `<id>.md`, add the id to `GIF_IDS`, put the marker line at the right place in a chapter, rebuild.

## Release and server

- `node tools/build-release.js` ships `manual.html`, `css/mysolar-manual.css`, `js/mysolar-manual.js` (shared with the other apps: change them in mysolar-ui, then `python -I <mysolar-ui>/tools/sync_ui.py estimator --manual --apply`) and ONLY the pictures `manual.html` names, copied to `demos/<file>`. The server refuses everything under `/docs/`, so the released `manual.html` is rewritten to `demos/<file>?v=<hash of the picture>` (a changed GIF gets a new address, so the long cache never shows an old one). A named picture that does not exist is a refusal; a GIF over 4 MB is a warning. Nothing else from `docs/` travels (no `.md`).
- `tools/deploy_estimator.sh` uploads them with the rest, and its live check fetches `/manual.html`, its css/js, one demo poster (same sha256) and one demo GIF (served as `image/gif` with a `max-age`).
- nginx needs NO change: `.html` is already `no-cache`, `.gif`/`.jpg` already get `public, max-age=2592000` (30 days), and `/demos/` is not blocked. The CSP already allows the page (script `'self'`, images `'self' data:`).
- On the dev mock server (`tools/mock-api.js`) `/docs/` is refused like on the live site, so the built `manual.html` shows posters and GIFs only through a server that serves `docs/assets/gifs` (the test has its own small server) or from the packaged `dist/`.

## Tests

`node tests/demo-page.test.js`: builds a temporary page from two fake GIFs (made by Pillow, never committed) and checks the gallery, the markers, the warning for a missing GIF, Play / Restart / Stop (also by keyboard), that no GIF is requested before Play, no overflow at 375 px, light / dark / print, the live CSP (no console error), and the menu item in the real app (first item of the name menu, new tab, `rel=noopener`). Browser checks need Chrome and `puppeteer-core` (from the Hub copy) and are skipped with a NOTE when missing. `node tools/build-release.selftest.js` covers the release rules for `manual.html` and `demos/`.
