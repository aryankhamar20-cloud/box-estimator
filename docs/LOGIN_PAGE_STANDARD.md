# MY SOLAR login page standard

Owner rule (2026-12-15, strict): EVERY MY SOLAR app has the IDENTICAL sign-in page.
A centred white card on the light page background, the app name as the title, below it ONE blue button "Login with OPS 360" with the sign-in icon. Nothing else: no e-mail, no password, no links, no subtitle, no logo.

Reference: Box Estimator in Hub mode (`js/session.js` `showServerLogin`, `css/hub-skin.css` lines "Sign-in and loading screens", `css/app-estimator.css` `.is-pending`). Only the title text changes per app.

## 1. Markup (copy as is, change only the title)

```html
<!-- the page container: full screen, centres the card -->
<div id="auth-screen" class="o_auth">
  <form id="sl-form" class="o_auth_card sso-only" onsubmit="return false" novalidate>
    <h1 class="o_auth_app">Box Estimator</h1>   <!-- the app name: "Sales", "Catalog", "WaDesk" ... -->
    <div id="sl-msg" class="alert alert-warning" role="status" hidden></div>   <!-- e.g. "Your session has ended." -->
    <div id="sl-err" class="alert alert-danger" role="alert" hidden></div>
    <p id="sl-hub" class="o_auth_hub">
      <a id="sl-hub-btn" class="btn btn-primary" href="api/sso/login">
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8"/><path d="M3 10h9"/><path d="M9 6.5L12.5 10 9 13.5"/></svg>Login with OPS 360
      </a>
    </p>
  </form>
</div>
```

- The button is a real link (`<a href>`) to the app's SSO start route, not a script button.
- The icon is the sign-in arrow above (18 x 18, `currentColor`, stroke 1.7). Same SVG in every app.
- Accessibility: `h1` is the only heading; the button text is visible text (no `aria-label` needed); the icon has `aria-hidden="true"`; `#sl-msg` is `role="status"`, `#sl-err` is `role="alert"` (both `hidden` until used); the button gets focus 30 ms after drawing; keyboard focus ring is the global `:focus-visible { outline: 3px solid #007AFF; outline-offset: 2px }`.
- The body gets class `o-login-open` while the screen is shown (hides the skip link). Optional.
- Document title while shown: `Sign in — <App name>`.

## 2. The "mode unknown" neutral state

The page must NEVER draw anything but this standard card, and never a password form, until the app knows its sign-in mode. While the mode is unknown draw the same card with the same size, the title, and the button's room kept empty and invisible:

```html
<form id="sl-form" class="o_auth_card sso-only is-pending" onsubmit="return false" novalidate aria-busy="true">
  <h1 class="o_auth_app">Box Estimator</h1>
  <div id="sl-msg" class="alert alert-warning" role="status" hidden></div>
  <div id="sl-err" class="alert alert-danger" role="alert" hidden></div>
  <p id="sl-hub" class="o_auth_hub"><span class="btn btn-primary" aria-hidden="true">&nbsp;</span></p>
</form>
```

```css
.o_auth_card.is-pending .o_auth_hub { visibility: hidden; }   /* keeps the button's room: nothing moves when the button appears */
```

Rule (one function decides, every path uses it: first load, refresh, sign out, session expiry, reset link):

| Mode | Card |
|---|---|
| unknown | neutral card above (title, no field, no visible button), then ask the server (a sign-in call whose 401 / sign-out answer names the mode) and redraw |
| hub or both | the standard card of section 1 |
| legacy (no Hub configured) or `?legacy=1` | the old e-mail + password form (only apps that still have one) |

Never draw the legacy form "until the answer arrives". A stored hint (`localStorage ms_hub_mode` = `hub` or `both`, never `legacy`) may draw the section-1 card at once; a later answer that disagrees redraws and drops the hint.

## 3. CSS (flat copy of the rules that produce it)

Tokens in the reference app: `--hs-accent-solid #0071E3`, `--hs-accent-solid-hover #0066CC`, `--hs-accent #007AFF` (focus ring), font `-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Inter", "Segoe UI", system-ui, sans-serif`, body 15px / 22px. Literal values are used below so the block works in any app.

```css
/* page: full screen, card centred, very light grey with a pale blue glow at the top */
.o_auth { display: grid; place-items: center; min-height: 100vh; padding: 24px 16px; color: #212529;
  font: 15px/22px -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Inter", "Segoe UI", system-ui, sans-serif;
  background: radial-gradient(ellipse 70% 300px at 50% 0, #DFE7F5 0%, rgba(223,231,245,0) 100%), #F4F4F6; }
/* the card: white, 398 px wide at most, radius 20, soft shadow */
.o_auth_card.sso-only { width: 100%; max-width: 398px; box-sizing: border-box; padding: 40px 32px 32px;
  background: #fff; border: 1px solid rgba(60,60,67,.12); border-radius: 20px;
  box-shadow: 0 12px 40px rgba(0,0,0,.08), 0 2px 6px rgba(0,0,0,.04); }
/* the title: the app name */
.o_auth_card.sso-only .o_auth_app { margin: 0 0 32px; font-size: 28px; line-height: 34px; font-weight: 700;
  letter-spacing: -.02em; text-align: center; color: #1c1c1e; }
/* the one button: blue, 40 px high, full width, radius 10, icon + label centred */
.o_auth_card.sso-only .o_auth_hub { margin: 0; }
.o_auth_card.sso-only .o_auth_hub .btn { display: flex; align-items: center; justify-content: center; gap: 8px;
  width: 100%; height: 40px; min-height: 40px; padding: 0 14px; box-sizing: border-box;
  border: 1px solid #0071E3; border-radius: 10px; background: #0071E3; color: #fff;
  font-size: 15px; font-weight: 600; letter-spacing: -.006em; line-height: 21px; text-decoration: none; white-space: nowrap;
  cursor: pointer; box-shadow: 0 4px 14px rgba(0,113,227,.30);
  transition: background-color .15s ease, border-color .15s ease; }
.o_auth_card.sso-only .o_auth_hub .btn:hover { background: #0066CC; border-color: #0066CC; color: #fff; }
.o_auth_card.sso-only .o_auth_hub .btn:focus-visible { outline: 3px solid #007AFF; outline-offset: 2px; }
/* a message above the button (session ended, link expired) */
.o_auth_card.sso-only .alert { margin: 0 0 16px; padding: 8px 16px; border: 0; border-radius: 8px; font-size: 14px; line-height: 21px; }
.o_auth_card.sso-only .alert-warning { background: #FFF3CD; color: #664D03; }
.o_auth_card.sso-only .alert-success { background: #D1E7DD; color: #0A3622; }
.o_auth_card.sso-only .alert-danger  { background: #F8D7DA; color: #58151C; }
.o_auth_card.sso-only .alert[hidden] { display: none; }
/* mode not known yet */
.o_auth_card.is-pending .o_auth_hub { visibility: hidden; }
@media (prefers-reduced-motion: reduce) { .o_auth_card.sso-only .o_auth_hub .btn { transition: none; } }
```

Sizes at a glance: card max 398 px, padding 40 / 32 / 32 px, radius 20 px; title 28 / 34 px bold, 32 px below; button 40 px high, radius 10 px, 15 px semi-bold, icon 18 px, gap 8 px; page padding 24 / 16 px; no extra element, no footer, no version line.

## 4. Check list for another app

1. Page shows only the card of section 1 (screenshot next to the Estimator one: same card width, same title size, same button).
2. Reload and sign out: no e-mail / password field is ever visible, not even for a moment (draw the neutral card while the mode is unknown).
3. Title is the app's own name; the button text is exactly `Login with OPS 360`.
4. Message (session ended) appears above the button inside the card; the card does not jump when it appears.
5. Narrow screen (360 px): the card keeps its side padding of 16 px; the button stays full width.
6. Keyboard: Tab reaches the button first; Enter starts the sign-in; the focus ring is visible.
