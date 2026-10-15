# CSP and security headers - Box Estimator

Status: FINAL TEXT for the first deploy, NOT applied to any server (refreshed 2026-10-16, Phase 3 wave C, S14). The headers as nginx directives: `deploy/nginx/snippets/estimator-security-headers.conf` (installed), checked by `node tools/nginx-lint.js` (also compares the hash below with `index.html`). `deploy/nginx-security-headers.conf` only keeps the stage variants as comments.
Current policy = **stage 2, enforced**: the app has no `eval()` any more; the CEO keeps `script-src-attr 'unsafe-inline'` (inline `on*=` handlers) and `style-src 'unsafe-inline'`; `frame-src 'self' blob:` (documents open from `blob:` URLs); HSTS starts at `max-age=300` WITHOUT includeSubDomains; the API answers carry the same headers plus `Cache-Control: no-store`.
Sources: `AUDIT.md` section 5 (S2, S3, S5, S6) and section 7 (CSP, cache, deploy); counts from `node tools/scan-unsafe.js`.

## 1. What the app looks like to a browser (facts the policy is built on)

| Fact | Value | Why it matters |
|---|---|---|
| External resources | none (no CDN, no web fonts, no analytics, no `fetch`/XHR yet) | `default-src 'self'` is realistic from day one |
| Scripts | `js/dev-seed.js` (never deployed), `js/app.js`, `js/shell.js`, later `js/safe.js` | all same-origin |
| Inline `<script>` | 1 (theme bootstrap, `index.html` line 9) | needs a hash or must move to a file |
| Inline `on*=` handlers | 56 in `index.html`, about 340 written from JS strings (219 constant, 121 with data) | blocked by any CSP without `script-src-attr 'unsafe-inline'` |
| `eval` | 1 (`execCmdItem`, command palette `fn:` strings, S3) | blocked without `'unsafe-eval'` |
| `document.write` print popups | 6 call sites in 5 `window.open('', '_blank')` popups (PO, invoice, quote, price list, customer document viewer) | the written pages contain inline `<style>` and `onclick="window.print()"` |
| Inline `style="..."` | about 1,000 written from JS, 4 in `index.html`; no `<style>` element in `index.html` | `style-src` needs `'unsafe-inline'`, or at least `style-src-attr` |
| CSS `url(data:image/svg+xml...)` icons, `data:` favicon | yes | `img-src` needs `data:` |
| Logo and customer documents | `FileReader.readAsDataURL` into storage, shown as `<img src=data:...>` and `<iframe src=data:...>` | `img-src data:`, `frame-src` |
| Other origins used | one outbound link `https://wa.me/?text=` (new tab), `mailto:` | navigation, not a CSP resource |
| Browser features used | `window.print`, `navigator.clipboard.writeText`, `FileReader`, `URL.createObjectURL` (CSV/JSON downloads) | decides the Permissions-Policy |

## 2. Header summary

| Header | Value (see the nginx file for exact text) | When | Breaks in this app |
|---|---|---|---|
| `Content-Security-Policy` | staged, section 3 | Report-Only now, enforce after QA | stage dependent, section 3 |
| `X-Content-Type-Options` | `nosniff` | with the first deploy | nothing, as long as nginx has the right MIME types (`.js` as `application/javascript`, `.css` as `text/css`) |
| `Referrer-Policy` | `same-origin` | with the first deploy | nothing; stops quote data in URLs reaching `wa.me` |
| `Permissions-Policy` | camera, microphone, geolocation, payment, usb, serial, bluetooth, display-capture, motion sensors off; `fullscreen`/`clipboard-write` self | with the first deploy | nothing today; adding a barcode scanner or "share" API later needs a line change |
| `X-Frame-Options` | `DENY` | with the first deploy | nothing; the app is never framed. Legacy twin of `frame-ancestors` |
| `frame-ancestors 'none'` | inside the CSP | with the first enforced CSP | nothing. This directive is ignored in a `<meta>` CSP, it must come as a header |
| `Cross-Origin-Opener-Policy` | `same-origin` | after testing the popups | popups the app opens to a different origin (`wa.me`) lose `window.opener`: harmless. Same-origin print popups keep working. If a browser misbehaves, drop to `same-origin-allow-popups` |
| `Cross-Origin-Resource-Policy` | `same-origin` | with the first deploy | breaks only if another site embeds our files (nobody should) |
| `Strict-Transport-Security` | `max-age=300`, then 1 day, 1 week, 1 year | only after SSL has been stable for a week on every hostname | once cached, plain-HTTP access is refused for the whole period. No `preload` (the client owns sibling subdomains such as the sales app) |
| `Cache-Control` | section 6 | with the first deploy | stale JS after a release if forgotten |

## 3. Content-Security-Policy: staged plan

Policies are written out in full in `deploy/nginx-security-headers.conf`. The hash is produced by `node tools/csp-hash.js` and must be refreshed whenever the inline theme script changes.

| Stage | Policy in one line | Entry criteria | What it blocks |
|---|---|---|---|
| 0 Report-Only | the stage 1 text under `Content-Security-Policy-Report-Only` | none; can ship with the first deploy | nothing. Walk every screen and every print with the console open, fix real violations (a violation that is not listed in this document is a finding) |
| 1 Interim, enforced | `default-src 'self'`; `script-src 'self' 'unsafe-eval' 'sha256-...'`; `script-src-attr 'unsafe-inline'`; `style-src 'self' 'unsafe-inline'`; `img-src 'self' data: blob:`; `frame-src blob: data:`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`; `frame-ancestors 'none'` | stage 0 clean on all 9 screens and all prints | injected `<script src=evil>`, `<script>` blocks, `javascript:` URLs, `<object>/<embed>`, `<base>` hijack, framing, form posts to other sites. It does NOT stop injected `on*=` attributes or `eval`, so escaping (`Safe.*`) remains the real defence |
| 2 No eval | stage 1 minus `'unsafe-eval'`, `frame-src blob:` only | `eval(action.fn)` replaced by a function table (S3); the document viewer shows files through `blob:` instead of `data:` iframes | `eval`, `new Function`, `setTimeout('string')` |
| 3 Target | `script-src 'self'`; `script-src-attr 'none'`; `style-src 'self'`; `style-src-attr 'unsafe-inline'`; plus `worker-src 'none'`, `manifest-src 'self'` | all `on*=` replaced by delegated listeners (`data-action`); theme bootstrap moved to `js/theme-boot.js` (loaded as a normal script); print popups moved to `print.html`; no `<style>` written from JS | every kind of injected inline script and handler. XSS now needs a script file we serve ourselves |
| 4 Optional hardening | add `require-trusted-types-for 'script'; trusted-types box` | every `innerHTML` goes through one helper (`Safe.html` result) | DOM XSS sinks fed with plain strings; large change, decide after stage 3 |

Directive notes
- `script-src-attr` is the narrow switch for inline handlers (CSP 3: Chrome 75+, Firefox 105+, Safari 15.4+). Older browsers fall back to `script-src`, which then needs `'unsafe-inline'`; we accept that at stage 1 only because the stage 3 target is a few weeks away.
- `style-src-attr 'unsafe-inline'` keeps the roughly 1,000 `style=""` attributes legal; setting styles through `element.style.x = ...` is always allowed. Removing the attributes would be a styling rewrite and gives little security.
- `img-src data:` is needed for the CSS icons, the favicon, and logos. SVG in an `<img>` cannot run script. `Safe.url(x, {data: true})` already refuses `data:image/svg+xml`.
- `connect-src 'self'` is the only line that must change in Phase 3 if the API lives on another origin (it should not: same host `/api/`).
- `report-uri /api/csp-report` is added once the Phase 3 API has a small endpoint that logs the JSON body (rate limited, truncated). Until then use the browser console.

## 4. Print popups: how to keep printing working under CSP

Today (S6, S2): `var W = window.open('', '_blank'); W.document.write('<html>...' + data + '...')`.
Problems: the popup is same-origin with the app, so injected markup in it can read `localStorage`; it contains inline `<style>` and `onclick="window.print()"`, which stage 3 blocks; `document.write` is also deprecated.

Options
| Option | How | Verdict |
|---|---|---|
| A. `print.html` + `postMessage` (recommended) | A static `print.html` (own `<link rel=stylesheet href="css/print.css">`, `<script src="js/print.js">`, an empty `<div id="doc">`). The app opens it synchronously inside the click handler, then sends the already-built, already-escaped markup. `print.js` accepts only `event.origin === location.origin && event.source === window.opener`, puts the markup into `#doc`, waits for images, calls `window.print()`. The "Print" button inside the document is a real button wired with `addEventListener` | Works at stage 3 with no `unsafe-*`. One place to fix S2/S6 for all 5 popups. Markup is built by `Safe.html`, so the single `innerHTML` in `print.js` receives only trusted strings |
| B. Blob URL | `var url = URL.createObjectURL(new Blob([html], {type: 'text/html'})); window.open(url)`; the opener calls `w.print()` on `load` | Smallest change, still no `document.write`. A blob document inherits the creator's CSP, so inline `<style>` and `onclick` in it are blocked from stage 3: the print CSS has to be an external file linked from the blob (`<link href="/css/print.css">`) and the button removed. Use as a stop-gap |
| C. Keep `document.write` | needs `style-src 'unsafe-inline'` and `script-src 'unsafe-inline'` (about:blank inherits the opener's policy) | Not acceptable at stage 2 or 3 |

Rules for any option
1. Open the window first (`window.open` must run inside the user's click, before any `await`), fill it afterwards. Detect a blocked popup (`w === null`) and show a toast.
2. Every value in the print markup goes through `Safe.esc/attr/url`; logo through `Safe.url(logo, {data: true})`.
3. No cost or margin in customer documents (PLAN_PHASE2 D-COST): unrelated to CSP, but the print refactor is the moment to enforce it.
4. The customer document viewer (`_custDocView`, `<iframe src=data:...>` of an uploaded file): show images with `<img src=blob:>`, PDFs in a `blob:` iframe (`frame-src blob:`); validate the file type when uploading (checklist U1-U4), never trust the `accept=` attribute.
5. Test matrix per print: Chrome, Edge, Firefox, one phone; print preview shows styles and logo; the page works with the console open and no CSP violation.

## 5. What each header would break, in plain words

| Change | Symptom if forgotten | Quick check |
|---|---|---|
| Stage 1 CSP without the hash | theme flashes light before dark applies (inline script blocked) | load in dark mode, hard reload |
| `img-src` without `data:` | all toolbar icons and the logo vanish | open Quotes list |
| `frame-src` without `blob:/data:` | customer document viewer is blank | open a customer document |
| Stage 2 without the function table | the command palette (`Ctrl+K`) runs nothing, console shows "unsafe-eval" | open the palette, pick New Estimate |
| Stage 3 before handlers are converted | every button is dead | click anything |
| Stage 3 before `print.html` | print windows show unstyled pages and a dead Print button | print a quote |
| `X-Content-Type-Options` with a wrong MIME type | script/style refused | network tab |
| COOP `same-origin` | `wa.me` tab has no opener (fine); if print popups break, switch to `same-origin-allow-popups` | print + WhatsApp share |
| HSTS too early | browsers refuse HTTP for the cached period, even if SSL later breaks | see rollout |
| `Referrer-Policy: same-origin` | nothing visible | n/a |

## 6. Caching, cache busting, compression

Today there is no cache busting for the 604 KB JS and 94 KB CSS (AUDIT section 7).

1. HTML: `Cache-Control: no-cache` (the browser must revalidate, a 304 is cheap).
2. JS and CSS: reference them as `js/app.js?v=<build>` and `css/styles.css?v=<build>`, where `<build>` is the short git hash stamped by the deploy script (Phase 4). Serve them with `Cache-Control: no-cache` as well while the app changes weekly; revalidation costs one tiny 304 per file. Once the stamping is automatic and trusted, switch the same URLs to `public, max-age=31536000, immutable`: a new release gives new URLs.
3. Never put the build stamp inside the file name by hand (merge conflicts); the query string is stamped by the script from one variable.
4. `index.html` itself must contain the stamped URLs, so a user who has the old HTML cached always revalidates it first (`no-cache`).
5. Compression: `gzip on` for html, css, js, json, svg (about 75% smaller); Brotli when the module is available. Do not compress already-compressed media.
6. API responses (Phase 3): `Cache-Control: no-store` for anything with prices, costs or customer data.
7. Never serve: `js/dev-seed.js`, `docs/`, `tools/`, `tests/`, `deploy/`, `reference/`, dot files, `*.md`, `*.map`, backups (nginx file has the 404 rules; the deploy script must also not copy them, checklist D1).

## 7. Rollout procedure

1. Phase 4 first deploy: all headers except CSP enforcement and HSTS; CSP as Report-Only.
2. QA walk-through with the console open on every screen, every print, import/export, logo upload, document upload, WhatsApp/email share. Record violations in `TRACKER.md`.
3. Enforce stage 1. Keep stage 0 text ready as the instant rollback (swap the header name, reload nginx).
4. After Wave 3 / Phase 3 code changes, move to stage 2, then 3, re-running the QA walk-through each time.
5. HSTS ramp: 5 minutes, then 1 day, 1 week, 1 year, each step after a week without certificate or redirect problems.
6. Verify with `curl -sI`, the browser console, and a header scanner (Mozilla Observatory or securityheaders.com). Do not paste real company data into any online tool.
7. Gate in CI/pre-deploy: `node tools/check-handlers.js`, `node tests/safe.test.js`, `node tools/scan-unsafe.js --max-unsafe N` with N lowered after each wave (`0` is the goal).

## 8. Decisions for the owner or CEO

1. Print popups: option A (new `print.html`, recommended) or option B (blob URL stop-gap)? A needs a new file and a small `js/print.js`; both are outside the files the current wave may touch.
2. Is `unsafe-inline` for `style=""` attributes acceptable permanently (recommended), or should the 1,000 inline styles be turned into CSS classes?
3. Trusted Types (stage 4): worth the extra work after stage 3?
4. Which hostname will host the app (HSTS and `includeSubDomains` scope, certificate names)?
