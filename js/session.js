/* Box Estimator - server-mode session UI (Phase 3, step S2).
 *
 * Everything here runs ONLY when Store.mode === 'server' (js/store.js). In local mode (developer PC) the PIN prototype in js/app.js is untouched.
 *   - loading screen and "server not reachable" page with Retry
 *   - real login: email + password (show/hide, caps-lock hint, inline errors, "Forgot password" text link)
 *   - after login: bootstrap -> company (last used if allowed) -> js/app.js _completeLogin -> home menu
 *   - session expiry (401 anywhere): unsaved estimate is kept as a draft, back to the login screen with the reason
 *   - temporary / reset password: a blocking "Choose a new password" dialog (cannot be dismissed, no navigation, only Sign out) at sign-in and
 *     whenever any call answers 403 {code: must_change_password}
 *   - Sign out, Change password (user menu), company switch through the server
 *   - Users page (list, add / link an existing login, edit role + companies, reset password, deactivate / reactivate) and Companies page
 *     (list, add, rename, archive, restore, switch): admin only, the server enforces every rule and its sentences are shown as they come
 *   - a temporary password is generated or typed once, sent once, shown once and removed from the page when its dialog closes
 * No password or token is ever stored by this file: the password lives in the input until the request is sent, the session is an HttpOnly cookie.
 * Every value that reaches the page goes through Safe.html / textContent.
 */
(function (root) {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function serverMode() { return typeof Store !== 'undefined' && Store && Store.mode === 'server'; }
  var starting = false;

  /* ── loading screen / server down ────────────────────────────────── */
  function ensureBoot() {
    var el = $('boot-screen');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'boot-screen';
    el.className = 'boot-screen';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
    return el;
  }
  function showBootScreen(title, detail, retry) {
    var app = $('app'); if (app) app.style.display = 'none';
    var ls = $('auth-screen'); if (ls) ls.style.display = 'none';
    var el = ensureBoot();
    el.style.display = 'flex';
    if (!retry) {                                                   /* plain loading screen: name, one line, a thin progress bar (same look as the sign-in) */
      el.innerHTML = Safe.html`<div class="boot-load"><div class="boot-load-title">${title}</div>${detail ? Safe.html`<div class="boot-load-msg">${detail}</div>` : ''}<div class="boot-bar" aria-hidden="true"><i></i></div></div>`;
      return;
    }
    el.innerHTML = Safe.html`<div class="boot-card">
      ${retry ? Safe.raw('<div class="boot-ico" aria-hidden="true"><svg width="32" height="32" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M10 2L1 17h18z" stroke-linejoin="round"/><path d="M10 8v4M10 14.5v1" stroke-linecap="round"/></svg></div>') : Safe.raw('<span class="boot-spin" aria-hidden="true"></span>')}
      <div class="boot-title">${title}</div>
      ${detail ? Safe.html`<div class="boot-msg">${detail}</div>` : ''}
      ${retry ? Safe.raw('<button type="button" class="btn btn-primary" id="boot-retry" onclick="bootRetry()">Retry</button>') : ''}
    </div>`;
    if (retry) setTimeout(function () { var b = $('boot-retry'); if (b && b.focus) b.focus(); }, 30);
  }
  function hideBootScreen() { var el = $('boot-screen'); if (el) el.style.display = 'none'; }
  function bootRetry() { if (starting) return; serverBoot(); }

  /* ── page furniture + the 401 hook, once per page ────────────────── */
  var wired = false;
  function wireServerSession() {
    if (wired) return; wired = true;
    if (typeof Store.installUI === 'function') Store.installUI({ toast: toast });        /* progress bar + error toasts for every server call */
    Store.on('unauth', function () { onSessionExpired(); });
    Store.on('hub', function () { redrawLogin(); });                                      /* the server named its sign-in mode: swap the neutral card for the final one */
    Store.on('mustchange', function () { showMustChange(null); });                    /* any call answered 403 must_change_password */
    Store.on('forbidden', function () { permissionsChanged(); });                      /* a call was refused: the Hub may have taken a box away: re-read, hide what is gone */
    Store.on('accesschanged', function () { permissionsChanged(); });                  /* the server noticed a change (header X-Access-Changed): re-read the permissions */
    Store.on('error', function (e) { if (e && e.kind === 'company') staleCompanyTab(e); });      /* 409: the company was switched in another tab */
    startAccessPoll();                                                                    /* per-box access, live (sleeps while nobody is signed in) */
  }

  /* Per-box access, live. While the tab is visible the page asks the server every 3 s whether this person's access changed (Store.accessCheck, a few
     bytes when nothing changed); also at once when the tab becomes visible or gets focus, and after any refused call (403) or X-Access-Changed. Hidden tab:
     no polling. After 5 minutes without a click or key it slows to every 15 s and speeds up again on the next click. A change is applied at once: the menu and
     the buttons follow, a page that is no longer allowed is left for the dashboard with a short sentence; an unsaved quote is never thrown away (it is kept
     as a draft, and the person stays where they are). */
  /*ACCESS-POLLER-BEGIN*/
  function makeAccessPoller(d) {
    var timer = null, stopped = true, inflight = false, lastActive = d.now();
    function idle() { return d.now() - lastActive > d.idleAfterMs; }
    function clear() { if (timer !== null) { d.clearTimer(timer); timer = null; } }
    function schedule() { clear(); if (stopped || !d.visible()) return; timer = d.setTimer(tick, idle() ? d.slowMs : d.baseMs); }
    function tick() {
      timer = null;
      if (stopped || !d.visible()) return;
      if (inflight) { schedule(); return; }
      inflight = true;
      var p; try { p = Promise.resolve(d.check()); } catch (e) { p = Promise.reject(e); }
      p.then(function (r) { inflight = false; if (r && r.changed) d.onChanged(); schedule(); }, function () { inflight = false; schedule(); });
    }
    return {
      start: function () { stopped = false; lastActive = d.now(); schedule(); },
      stop: function () { stopped = true; clear(); },
      checkNow: function () { if (stopped || !d.visible()) return; clear(); tick(); },
      visibility: function () { if (stopped) return; if (d.visible()) { clear(); tick(); } else clear(); },
      activity: function () { var was = idle(); lastActive = d.now(); if (was && !stopped) { clear(); tick(); } },
      pending: function () { return timer !== null; }
    };
  }
  /*ACCESS-POLLER-END*/

  /* What to do once Store.session carries the new access. */
  function applyAccess() {
    if (!CURRENT_USER || !Store.session) return;
    CURRENT_USER.permissions = Store.session.permissions.slice();
    try {
      if (typeof _pageAllowed === 'function' && typeof PAGE === 'string' && PAGE && !_pageAllowed(PAGE)) {
        if (typeof _bldDirty === 'function' && _bldDirty()) {                     /* an unsaved quote: keep it as a draft and stay */
          try { _stashBuilder(); } catch (e) { /* the local draft is the fallback */ }
          toast('Your access was changed. Your quote was kept as a draft.', 'warning');
        } else if (typeof go === 'function') { toast('Your access was changed. This page is no longer available to you.', 'warning'); go('dash'); }
      } else if (typeof go === 'function' && typeof PAGE === 'string' && PAGE && !(typeof _bldDirty === 'function' && _bldDirty()) && !_modalOpen()) {
        toast('Your access was updated.', 'info'); go(PAGE);                         /* redraw the page, menu and buttons with the new access (never over unsaved work or an open dialog) */
      } else { toast('Your access was updated.', 'info'); }
    } catch (e) { /* the next call shows the real state */ }
  }
  function _modalOpen() { try { var m = document.getElementById('mo'); return !!(m && m.classList.contains('on')); } catch (e) { return false; } }
  var accessPoller = null;
  function startAccessPoll() {
    if (accessPoller || typeof document === 'undefined') return;
    accessPoller = makeAccessPoller({
      baseMs: 3000, slowMs: 15000, idleAfterMs: 300000,
      now: function () { return Date.now(); }, visible: function () { return document.visibilityState !== 'hidden'; },
      setTimer: function (f, ms) { var id = setTimeout(f, ms); if (id && typeof id.unref === 'function') id.unref(); return id; }, clearTimer: function (id) { clearTimeout(id); },
      check: function () { return (CURRENT_USER && Store.session && !Store.session.mustChange) ? Store.accessCheck() : Promise.resolve({ changed: false }); },
      onChanged: applyAccess
    });
    try {
      document.addEventListener('visibilitychange', function () { accessPoller.visibility(); });
      window.addEventListener('focus', function () { accessPoller.checkNow(); });
      ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { accessPoller.activity(); }, true); });
    } catch (e) { /* no DOM events: the timer alone */ }
    accessPoller.start();
  }
  function permissionsChanged() { if (accessPoller) accessPoller.checkNow(); }       /* a refused call or the X-Access-Changed header: ask now */
  var staleAsked = false;
  function staleCompanyTab(e) {
    if (staleAsked || !CURRENT_USER) return;
    staleAsked = true;
    askConfirm((e && e.message ? e.message : 'You switched company in another tab.') + '\nChoose Reload to continue in the company that is open now.', { title: 'Company changed', okLabel: 'Reload', cancelLabel: 'Stay here' },
      function () { staleAsked = false; try { location.reload(); } catch (x) { /* ignore */ } }, function () { staleAsked = false; });
  }

  /* ── boot: is there a session already? ───────────────────────────── */
  function serverBoot() {
    if (starting) return Promise.resolve();
    captureRecovery();                                                                       /* a recovery link beats any session this browser still holds */
    if (recov) {
      if (recov.expired) { recov = null; showServerLogin(LINK_DEAD, 'warn'); }
      else showResetPassword();
      return Promise.resolve();
    }
    starting = true;
    showBootScreen('Box Estimator', 'Loading your workspace...', false);
    return Store.me().then(function (p) {
      if (!p) { starting = false; showServerLogin(''); return null; }
      var must = Store.session && Store.session.mustChange ? askNewPassword() : Promise.resolve();      /* a temporary password: choose a new one before anything loads */
      return must.then(function () { return Store.bootstrap({ quiet: true }); }).then(enterServerSession).then(function () { starting = false; hideBootScreen(); });
    }).catch(function (e) {
      starting = false;
      if (e && (e.cancelled || e.kind === 'mustchange')) return;                       /* signed out from the dialog / the dialog is open and carries on by itself */
      if (e && e.status === 401) { showServerLogin(''); return; }
      showBootScreen('Cannot reach the server', (e && e.kind === 'timeout') ? 'The server took too long to answer.' : (e && e.kind === 'network' ? 'Check your internet connection, then try again.' : Store.messageFor(e)), true);
    });
  }

  /* ── after login or a page reload with a live session ───────────── */
  function enterServerSession() {
    var s = Store.session;
    if (!s) return Promise.reject(new Error('Not signed in.'));
    var ids = s.companies.filter(function (c) { return c.is_active; }).map(function (c) { return c.id; });
    COMPANIES = s.companies.map(function (c) { return { id: c.id, name: c.name, archived: !c.is_active, tagline: '', address: '', phone: '', email: '', gstin: '', logoData: '' }; });
    USERS = []; _usersState = 'server';
    var user = { id: String(s.profile.id), name: s.profile.full_name || s.profile.email, email: s.profile.email, role: s.role, companyIds: ids, color: '', server: true, permissions: s.permissions.slice() };
    var want = _lastCompanyGet(user.id);
    var p = Promise.resolve();
    if (want && want !== s.activeCompanyId && ids.indexOf(want) >= 0) p = Store.switchCompany(want).catch(function () { /* stay on the server's company */ });
    return p.then(function () {
      if (!ids.length) { var err = new Error('No company is assigned to this user. Ask an administrator.'); err.noCompany = true; throw err; }
      CURRENT_COMPANY_ID = (Store.session && Store.session.activeCompanyId) || ids[0];
      CURRENT_USER = null;
      _completeLogin(user);
      if (!CURRENT_USER) { var e2 = new Error('No company is assigned to this user. Ask an administrator.'); e2.noCompany = true; throw e2; }
      hideBootScreen();
    }).catch(function (e) {
      if (e && e.noCompany) { Store.logout(); }
      throw e;
    });
  }

  /* ── login screen ────────────────────────────────────────────────── */
  function authShell() {
    hideBootScreen();
    var app = $('app'); if (app) app.style.display = 'none';
    var ls = $('auth-screen');
    if (!ls) {
      ls = document.createElement('div');
      ls.id = 'auth-screen';
      ls.className = 'o_auth';
      ls.style.cssText = 'position:fixed;inset:0;z-index:9999;overflow:auto;';
      document.body.appendChild(ls);
    }
    ls.style.display = 'grid';
    return ls;
  }
  /* Hub sign-in only (owner 2026-12-02): when the server says the Hub is the way in ("both" or "hub"), the sign-in screen is the app name and ONE button.
     The old e-mail + password form is not shown. Break-glass for an administrator if the Hub is down: open the page with ?legacy=1 (the server still
     decides who may use a password). In "legacy" mode (no Hub) the old form is shown as before. */
  var HUB_ICON = '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8"/><path d="M3 10h9"/><path d="M9 6.5L12.5 10 9 13.5"/></svg>';
  /* Which sign-in card is right? ONE rule for every path that draws the screen (boot, 401, expiry, sign out, recovery link, app.js):
       'pending' = the server has not told us its sign-in mode yet: a neutral card (title only, nothing to type or click), never a form
       'sso'     = "hub" or "both": the title and ONE "Login with OPS 360" button
       'form'    = "legacy" (no Hub) or ?legacy=1 (break-glass): the e-mail + password form
     The password form is drawn only when the mode is KNOWN to be legacy (or ?legacy=1 asks for it). */
  function legacyAsked() {
    try { return typeof location !== 'undefined' && /[?&]legacy=1(&|$)/.test(String(location.search || '')); } catch (e) { return false; }
  }
  function loginKind() {
    if (legacyAsked()) return 'form';
    var m = typeof Store.hubMode === 'function' ? Store.hubMode() : (Store.hub ? Store.hub.mode : 'legacy');
    if (m === 'unknown') return 'pending';
    return (m === 'hub' || m === 'both') ? 'sso' : 'form';
  }
  function ssoOnly() { return loginKind() === 'sso'; }
  var loginDrawn = { kind: '', msg: '', tone: '' };                  /* what the sign-in screen shows now, so a late answer can swap the card without losing the message */
  function showServerLogin(msg, kind) {
    try { document.title = 'Sign in — Box Estimator'; } catch (e) { /* ignore */ }      /* signed out or expired: the tab title no longer names the page that was open */
    var ls = authShell();
    var mark = Safe.raw(window.O_SOLAR_MARK || '');         /* constant SVG built in js/shell.js, no stored data */
    var which = loginKind();
    loginDrawn = { kind: which, msg: msg || '', tone: kind || '' };
    if (which === 'pending' || which === 'sso') {
      /* the same card in both states: when the mode arrives only the button appears (visibility), so nothing moves */
      ls.innerHTML = Safe.html`<form id="sl-form" class="o_auth_card sso-only${which === 'pending' ? Safe.raw(' is-pending') : ''}" onsubmit="return false" novalidate${which === 'pending' ? Safe.raw(' aria-busy="true"') : ''}>
        <h1 class="o_auth_app">Box Estimator</h1>
        <div id="sl-msg" class="alert ${kind === 'ok' ? 'alert-success' : 'alert-warning'}" role="status"${msg ? '' : Safe.raw(' hidden')}>${msg || ''}</div>
        <div id="sl-err" class="alert alert-danger" role="alert" hidden></div>
        <p id="sl-hub" class="o_auth_hub">${which === 'sso' ? Safe.html`<a id="sl-hub-btn" class="btn btn-primary" href="api/sso/login">${Safe.raw(HUB_ICON)}Login with OPS 360</a>` : Safe.raw('<span class="btn btn-primary" aria-hidden="true">&nbsp;</span>')}</p>
      </form>`;
      try { document.body.classList.add('o-login-open'); } catch (e) { /* ignore */ }
      if (which === 'sso') setTimeout(function () { var h = $('sl-hub-btn'); if (h && h.focus) h.focus(); }, 30);
      else if (typeof Store.hubProbe === 'function') Store.hubProbe();       /* nobody has asked the server yet (e.g. a reset link): ask, then the 'hub' event redraws */
      return;
    }
    ls.innerHTML = Safe.html`<form id="sl-form" class="o_auth_card" autocomplete="on" onsubmit="return doServerLogin(event)" novalidate>
      <div class="o_auth_brand">
        <h1 class="o_auth_app">Box Estimator</h1><p class="o_auth_sub">Quotes · Product orders · Price lists</p></div>
      <div class="o_auth_field"><label class="form-label" for="sl-email">Email</label>
        <input id="sl-email" name="username" class="form-control" type="text" autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="200" placeholder="name@company.com" aria-describedby="sl-err" required></div>
      <div class="o_auth_field"><label class="form-label" for="sl-pass">Password</label>
        <div class="o_auth_pass">
          <input id="sl-pass" name="password" class="form-control" type="password" autocomplete="current-password" maxlength="200" placeholder="Your password" aria-describedby="sl-err sl-caps" onkeydown="slCaps(event)" onkeyup="slCaps(event)" required>
          <button type="button" id="sl-toggle" class="o_auth_eye" aria-label="Show password" aria-pressed="false" onclick="slTogglePw()"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 10S4.5 4.5 10 4.5 18.5 10 18.5 10 15.5 15.5 10 15.5 1.5 10 1.5 10z"/><circle cx="10" cy="10" r="2.5"/></svg></button>
        </div>
        <div id="sl-caps" class="form-text" hidden>Caps Lock is on.</div></div>
      <div id="sl-msg" class="alert ${kind === 'ok' ? 'alert-success' : 'alert-warning'}" role="status"${msg ? '' : Safe.raw(' hidden')}>${msg || ''}</div>
      <div id="sl-err" class="alert alert-danger" role="alert" hidden></div>
      <button type="submit" id="sl-submit" class="btn btn-primary">Sign in</button>
      <div id="sl-note" class="alert alert-success mt-3" role="status" hidden></div>
      <p class="o_auth_links"><button type="button" id="sl-forgot" class="btn btn-link" onclick="return slForgot(event)">Forgot password?</button></p>
      <p id="sl-hub" class="o_auth_hub" hidden><a id="sl-hub-btn" class="btn btn-secondary" href="api/sso/login">Login with OPS 360</a></p>
    </form>`;
    slHub();
    try { document.body.classList.add('o-login-open'); } catch (e) { /* ignore */ }
    setTimeout(function () { var e = $('sl-email'); if (e && e.focus) e.focus(); }, 30);
  }
  function redrawLogin() {
    if (!serverMode() || CURRENT_USER) return;
    var ls = $('auth-screen'); if (!ls || ls.style.display === 'none' || !$('sl-form')) return;      /* the sign-in screen is not on show (loading, reset or must-change dialog) */
    if (!loginDrawn.kind || loginKind() === loginDrawn.kind) return;
    showServerLogin(loginDrawn.msg, loginDrawn.tone);
  }
  /* Admin Hub sign-in: the server names the mode in its 401 / sign-out answers (Store.hub). Shows "Login with OPS 360" and, in "hub" mode,
     hides the password form. Says nothing and changes nothing in "legacy" mode (Store.hub stays null). */
  function slHub() {
    var info = Store.hub, box = $('sl-hub'), form = $('sl-form');
    if (!box || !form || !info || (info.mode !== 'hub' && info.mode !== 'both')) return;     /* legacy: nothing is touched */
    var formOff = info.legacy_form === false;
    box.hidden = false;
    [].slice.call(form.querySelectorAll('.o_auth_field, #sl-submit, .o_auth_links')).forEach(function (el) { el.style.display = formOff ? 'none' : ''; });
    var btn = $('sl-hub-btn'); if (btn) btn.className = 'btn ' + (formOff ? 'btn-primary' : 'btn-secondary');
  }
  /* After Sign out the server may name the Hub's own sign-out page (https, on the Hub's host): going there signs out of the Hub too. */
  function hubLogoutRedirect() {
    var h = Store.hub;
    if (h && typeof h.logout_url === 'string' && /^https:[/][/]/.test(h.logout_url)) { try { location.assign(h.logout_url); } catch (e) { /* stay on the sign-in screen */ } }
  }
  function slErr(text) {
    var er = $('sl-err'); if (!er) return;
    er.textContent = text || '';
    if (text) er.removeAttribute('hidden'); else er.setAttribute('hidden', '');
  }
  function slCaps(ev) {
    var c = $('sl-caps'); if (!c) return;
    var on = !!(ev && typeof ev.getModifierState === 'function' && ev.getModifierState('CapsLock'));
    if (on) c.removeAttribute('hidden'); else c.setAttribute('hidden', '');
  }
  var EYE_SVG = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 10S4.5 4.5 10 4.5 18.5 10 18.5 10 15.5 15.5 10 15.5 1.5 10 1.5 10z"/><circle cx="10" cy="10" r="2.5"/></svg>', EYE_OFF_SVG = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l16 16M8.2 4.8A8.6 8.6 0 0 1 10 4.5c5.5 0 8.5 5.5 8.5 5.5a14 14 0 0 1-2.6 3.3M5.6 6.2A13.7 13.7 0 0 0 1.5 10S4.5 15.5 10 15.5a8.4 8.4 0 0 0 3.4-.7"/><path d="M8.4 8.4a2.5 2.5 0 0 0 3.2 3.2"/></svg>';   /* constant markup */
  function slTogglePw(inputId, buttonId) {
    var p = $(inputId || 'sl-pass'), b = $(buttonId || 'sl-toggle'); if (!p || !b) return;
    var show = p.type === 'password';
    p.type = show ? 'text' : 'password';
    b.innerHTML = Safe.html`${Safe.raw(show ? EYE_OFF_SVG : EYE_SVG)}`;   /* constant icon markup */
    b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    b.setAttribute('aria-pressed', show ? 'true' : 'false');
  }
  var FORGOT_NOTE = 'If that email has a login, a reset link is on its way. Open it and you will be asked for a new password.';
  var LINK_DEAD = 'This reset link has expired or was already used. Enter your email, then press “Forgot password?” for a new one.';
  function slNote(text) {
    var n = $('sl-note'); if (!n) return;
    n.textContent = text || '';
    if (text) n.removeAttribute('hidden'); else n.setAttribute('hidden', '');
  }
  /* "Forgot password?": the server e-mails a recovery link and answers the same text for every address (the browser looks nobody up) */
  function slForgot(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    var email = (($('sl-email') || {}).value || '').trim();
    slErr(''); slNote('');
    if (!email || email.indexOf('@') < 1) { slErr('Type your email first, then press “Forgot password?”'); var f = $('sl-email'); if (f && f.focus) f.focus(); return false; }
    var link = $('sl-forgot');
    Store.guard(link || 'sl-forgot', function () {
      return Store.forgotPassword(email).then(function (d) { slNote((d && d.message) || FORGOT_NOTE); }, function (e) {
        if (e && (e.kind === 'network' || e.kind === 'timeout' || e.status === 429 || e.status === 400 || e.status === 415)) slErr(Store.messageFor(e));   /* the request did not get through, or the address is not an address */
        else slNote(FORGOT_NOTE);                                                                                  /* any other server answer looks like success: nobody learns who has a login */
      });
    });
    return false;
  }

  /* ── the e-mailed recovery link: #access_token=...&type=recovery ──────────────
     The page that opens from the link carries the person's own short-lived Auth token in the address fragment. It is taken out of the address bar
     (and the history entry) at once, kept in memory only, and handed to auth/reset together with the new password. Never stored, never logged. */
  var recov = null;                                               /* {token} | {expired: true} */
  function parseRecoveryHash(h) {
    h = String(h || ''); if (h.charAt(0) === '#') h = h.slice(1);
    if (h.indexOf('=') < 0) return null;
    var p = {};
    h.split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i < 1) return; try { p[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { /* skip a broken pair */ } });
    if (p.type === 'recovery' && /^[A-Za-z0-9._-]{20,4096}$/.test(p.access_token || '')) return { token: p.access_token };
    if (p.error || p.error_code || p.error_description) return { expired: true };       /* otp_expired, access_denied: the link is old or was used */
    return null;
  }
  function captureRecovery() {
    var h = ''; try { h = location.hash || ''; } catch (e) { h = ''; }
    var r = parseRecoveryHash(h);
    if (!r) return false;
    recov = r;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { try { location.hash = ''; } catch (x) { /* ignore */ } }
    return true;
  }
  function rstErr(text) {
    var er = $('rst-err'); if (!er) return;
    er.textContent = text || '';
    if (text) er.removeAttribute('hidden'); else er.setAttribute('hidden', '');
  }
  function showResetPassword() {
    var ls = authShell();
    ls.innerHTML = Safe.html`<form id="rst-form" class="o_auth_card" autocomplete="off" onsubmit="return doReset(event)" novalidate>
      <div class="o_auth_brand">
        <h1 class="o_auth_app">Box Estimator</h1><p class="o_auth_sub">Quotes · Product orders · Price lists</p></div>
      <h2 class="o_auth_title">Choose a new password</h2>
      <div class="o_auth_field"><label class="form-label" for="rst-new">New password</label>
        <div class="o_auth_pass">
          <input id="rst-new" name="new" class="form-control" type="password" autocomplete="new-password" maxlength="72" placeholder="8 to 72 characters" aria-describedby="rst-err" required>
          <button type="button" id="rst-toggle" class="o_auth_eye" aria-label="Show password" aria-pressed="false" onclick="slTogglePw('rst-new', 'rst-toggle')">${Safe.raw(EYE_SVG)}</button>
        </div></div>
      <div class="o_auth_field"><label class="form-label" for="rst-new2">Repeat new password</label>
        <div class="o_auth_pass">
          <input id="rst-new2" name="new2" class="form-control" type="password" autocomplete="new-password" maxlength="72" aria-describedby="rst-err" required>
          <button type="button" id="rst-toggle2" class="o_auth_eye" aria-label="Show password" aria-pressed="false" onclick="slTogglePw('rst-new2', 'rst-toggle2')">${Safe.raw(EYE_SVG)}</button>
        </div></div>
      <div id="rst-err" class="alert alert-danger" role="alert" hidden></div>
      <button type="submit" id="rst-submit" class="btn btn-primary">Save new password</button>
      <p class="o_auth_links"><button type="button" class="btn btn-link" onclick="return rstBack(event)">Back to sign in</button></p>
    </form>`;
    try { document.body.classList.add('o-login-open'); } catch (e) { /* ignore */ }
    setTimeout(function () { var f = $('rst-new'); if (f && f.focus) f.focus(); }, 30);
  }
  function rstBack(ev) { if (ev && ev.preventDefault) ev.preventDefault(); recov = null; showServerLogin(''); return false; }
  function rstWipe() { ['rst-new', 'rst-new2'].forEach(function (id) { var f = $(id); if (f) f.value = ''; }); }   /* nothing of a password stays in the page */
  function doReset(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    var nw = ($('rst-new') || {}).value || '', nw2 = ($('rst-new2') || {}).value || '';
    rstErr('');
    if (!recov || !recov.token) { showServerLogin(LINK_DEAD, 'warn'); return false; }
    if (nw.length < 8) { rstErr('The new password must be at least 8 characters.'); var a = $('rst-new'); if (a && a.focus) a.focus(); return false; }
    if (nw.length > 72) { rstErr('The new password can be at most 72 characters.'); return false; }
    if (nw !== nw2) { rstErr('The two new passwords do not match.'); var b = $('rst-new2'); if (b && b.focus) b.focus(); return false; }
    var btn = $('rst-submit');
    Store.guard(btn || 'rst-submit', function () {
      if (btn) btn.textContent = 'Saving...';
      return Store.resetPassword(recov.token, nw).then(function () {
        recov = null; rstWipe();
        showServerLogin('Password changed, sign in', 'ok');
      });
    }).catch(function (e) {
      if (btn) btn.textContent = 'Save new password';
      var m = (e && e.message) || '';
      if (/reset link/i.test(m) && e.status === 400) { recov = null; rstWipe(); showServerLogin(LINK_DEAD, 'warn'); return; }
      rstErr((e && e.fields && e.fields.password) || Store.messageFor(e));
    });
    return false;
  }
  function doServerLogin(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    var email = (($('sl-email') || {}).value || '').trim();
    var pw = ($('sl-pass') || {}).value || '';
    slErr('');
    if (!email) { slErr('Enter your email address.'); var f = $('sl-email'); if (f && f.focus) f.focus(); return false; }
    if (!/^[^@ ]+@[^@ ]+$/.test(email)) { slErr('That does not look like an email address (name@company.com).'); var f2 = $('sl-email'); if (f2 && f2.focus) f2.focus(); return false; }
    if (!pw) { slErr('Enter your password.'); var g = $('sl-pass'); if (g && g.focus) g.focus(); return false; }
    var btn = $('sl-submit');
    Store.guard(btn || 'sl-submit', function () {
      if (btn) btn.textContent = 'Signing in...';
      return Store.login(email, pw).then(function () {
        var pf = $('sl-pass'); if (pf) pf.value = '';                   /* the password is not kept in the page */
        return Store.session && Store.session.mustChange ? askNewPassword() : null;     /* the sign-in worked with a temporary password: the dialog comes first */
      }).then(function () {
        return Store.bootstrap({ quiet: true });
      }).then(enterServerSession).then(function () {
        var ls = $('auth-screen'); if (ls) ls.style.display = 'none';
        try { document.body.classList.remove('o-login-open'); } catch (e) { /* ignore */ }
      });
    }).catch(function (e) {
      var pf = $('sl-pass'); if (pf) pf.value = '';
      if (btn) btn.textContent = 'Sign in';
      if (e && (e.cancelled || e.kind === 'mustchange')) return;      /* signed out from the "new password" dialog, or the dialog is open */
      var text = (e && e.status === 401 && e.message) ? e.message : (e && e.noCompany ? e.message : Store.messageFor(e));
      if (e && e.status === 429) text = Store.messageFor(e);
      slErr(text);
      if (e && e.status === 401) { var h = $('sl-pass'); if (h && h.focus) h.focus(); }
    });
    return false;
  }

  /* ── session ended (401 anywhere) ────────────────────────────────── */
  function onSessionExpired() {
    if (!serverMode() || !CURRENT_USER) return;          /* already on the login screen */
    var kept = false;
    try { kept = _stashBuilder(); } catch (e) { kept = false; }     /* an unsaved estimate goes to this user's draft slot (before CURRENT_USER is cleared) */
    try { _resetBuilder(); } catch (e) { /* ignore */ }
    _draftChecked = false;
    try { _closeOverlays(); } catch (e) { /* ignore */ }
    CURRENT_USER = null;
    try { _wipeSessionMemory(); } catch (e) { /* ignore */ }
    try { var _cnt = $('cnt'); if (_cnt) _cnt.innerHTML = Safe.html``; document.title = 'Sign in — Box Estimator'; } catch (e) { /* ignore */ }   /* nothing of the old page stays behind the sign-in screen */
    closeMustChange(true);
    showServerLogin(Store.SESSION_ENDED + (kept ? ' Your unsaved estimate was kept as a draft.' : ''), 'warn');
  }
  /* ── must change password: the blocking "Choose a new password" dialog ───────────────────────────────
     Shown when the sign-in answered must_change_password (the admin typed or reset the password) and whenever any call is answered 403
     {code: must_change_password}. It covers the whole page, is not a closable dialog (no X, no Escape, no click-away), keeps the keyboard inside
     (the app behind it is inert) and offers exactly two things: set the new password, or sign out. The page behind it does nothing until the
     server has accepted the new password (the server enforces the same rule on every route: this screen is the explanation, not the lock). */
  var mcpOpen = false, mcpDone = null, mcpCancel = null;
  function askNewPassword() {
    return new Promise(function (resolve, reject) { showMustChange(resolve, function () { var c = new Error('Signed out.'); c.cancelled = true; reject(c); }); });
  }
  function mcpKeys(ev) {
    var box = $('mcp-screen');
    if (!mcpOpen || !box) return;
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); return; }              /* nothing closes it */
    var t = ev.target;
    var inside = !!(t && typeof box.contains === 'function' && box.contains(t));
    if (!inside) {                                                                                /* shortcuts of the page behind (command palette, new quote ...) are dead */
      ev.stopPropagation();
      if (ev.key === 'Tab') { ev.preventDefault(); var f = $('mcp-cur'); if (f && f.focus) f.focus(); }
      else if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.key.length > 1) ev.preventDefault();
    }
  }
  function showMustChange(done, cancel) {
    if (!serverMode()) return;
    if (done) mcpDone = done;
    if (cancel) mcpCancel = cancel;
    if (mcpOpen) return;
    mcpOpen = true;
    var ov = $('mcp-screen');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'mcp-screen';
      ov.className = 'o_auth';
      ov.style.cssText = 'position:fixed;inset:0;z-index:10000;overflow:auto;';
      ov.setAttribute('role', 'dialog');
      ov.setAttribute('aria-modal', 'true');
      ov.setAttribute('aria-labelledby', 'mcp-title');
      document.body.appendChild(ov);
    }
    ov.style.display = 'grid';
    var mark = Safe.raw(window.O_SOLAR_MARK || '');
    ov.innerHTML = Safe.html`<form id="mcp-form" class="o_auth_card" autocomplete="off" onsubmit="return doMustChange(event)" novalidate>
      <div class="o_auth_brand">
        <h1 class="o_auth_app">Box Estimator</h1><p class="o_auth_sub">Quotes · Product orders · Price lists</p></div>
      <h2 id="mcp-title" class="o_auth_title">Choose a new password</h2>
      <div class="alert alert-warning" role="status">Your password was set by an administrator. Choose your own before you continue. This is the same password you use for MySolar 360.</div>
      <div class="o_auth_field"><label class="form-label" for="mcp-cur">Temporary password</label>
        <div class="o_auth_pass">
          <input id="mcp-cur" name="current" class="form-control" type="password" autocomplete="current-password" maxlength="200" aria-describedby="mcp-err" required>
          <button type="button" id="mcp-toggle0" class="o_auth_eye" aria-label="Show password" aria-pressed="false" onclick="slTogglePw('mcp-cur', 'mcp-toggle0')">${Safe.raw(EYE_SVG)}</button>
        </div></div>
      <div class="o_auth_field"><label class="form-label" for="mcp-new">New password</label>
        <div class="o_auth_pass">
          <input id="mcp-new" name="new" class="form-control" type="password" autocomplete="new-password" maxlength="72" placeholder="8 to 72 characters" aria-describedby="mcp-err" required>
          <button type="button" id="mcp-toggle1" class="o_auth_eye" aria-label="Show password" aria-pressed="false" onclick="slTogglePw('mcp-new', 'mcp-toggle1')">${Safe.raw(EYE_SVG)}</button>
        </div></div>
      <div class="o_auth_field"><label class="form-label" for="mcp-new2">Repeat new password</label>
        <div class="o_auth_pass">
          <input id="mcp-new2" name="new2" class="form-control" type="password" autocomplete="new-password" maxlength="72" aria-describedby="mcp-err" required>
          <button type="button" id="mcp-toggle2" class="o_auth_eye" aria-label="Show password" aria-pressed="false" onclick="slTogglePw('mcp-new2', 'mcp-toggle2')">${Safe.raw(EYE_SVG)}</button>
        </div></div>
      <div id="mcp-err" class="alert alert-danger" role="alert" hidden></div>
      <button type="submit" id="mcp-submit" class="btn btn-primary">Save new password</button>
      <p class="o_auth_links"><a href="#" id="mcp-out" onclick="return mcpSignOut(event)">Sign out</a></p>
    </form>`;
    var app = $('app'); if (app) { app.setAttribute('inert', ''); app.setAttribute('aria-hidden', 'true'); }
    var ls = $('auth-screen'); if (ls) { ls.setAttribute('inert', ''); ls.setAttribute('aria-hidden', 'true'); }
    try { document.addEventListener('keydown', mcpKeys, true); } catch (e) { /* ignore */ }
    setTimeout(function () { var f = $('mcp-cur'); if (f && f.focus) f.focus(); }, 30);
  }
  /* quiet: the dialog goes away because the person signed out or the session ended (the waiting sign-in is cancelled); otherwise the password was accepted */
  function closeMustChange(quiet) {
    if (!mcpOpen) return;
    mcpOpen = false;
    ['mcp-cur', 'mcp-new', 'mcp-new2'].forEach(function (id) { var f = $(id); if (f) f.value = ''; });   /* nothing of a password stays in the page */
    var ov = $('mcp-screen'); if (ov) { ov.style.display = 'none'; ov.innerHTML = Safe.html``; }
    var app = $('app'); if (app) { app.removeAttribute('inert'); app.removeAttribute('aria-hidden'); }
    var ls = $('auth-screen'); if (ls) { ls.removeAttribute('inert'); ls.removeAttribute('aria-hidden'); }
    try { document.removeEventListener('keydown', mcpKeys, true); } catch (e) { /* ignore */ }
    if (quiet) { mcpDone = null; if (mcpCancel) { var c = mcpCancel; mcpCancel = null; c(); } }
  }
  function mcpErr(text) {
    var er = $('mcp-err'); if (!er) return;
    er.textContent = text || '';
    if (text) er.removeAttribute('hidden'); else er.setAttribute('hidden', '');
  }
  function doMustChange(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    var cur = ($('mcp-cur') || {}).value || '', nw = ($('mcp-new') || {}).value || '', nw2 = ($('mcp-new2') || {}).value || '';
    mcpErr('');
    if (!cur) { mcpErr('Enter the temporary password you were given.'); var a = $('mcp-cur'); if (a && a.focus) a.focus(); return false; }
    if (nw.length < 8) { mcpErr('The new password must be at least 8 characters.'); var b = $('mcp-new'); if (b && b.focus) b.focus(); return false; }
    if (nw.length > 72) { mcpErr('The new password can be at most 72 characters.'); return false; }
    if (nw !== nw2) { mcpErr('The two new passwords do not match.'); var c = $('mcp-new2'); if (c && c.focus) c.focus(); return false; }
    if (nw === cur) { mcpErr('Choose a different password from the temporary one.'); return false; }
    var btn = $('mcp-submit');
    Store.guard(btn || 'mcp-submit', function () {
      if (btn) btn.textContent = 'Saving...';
      return Store.changePassword(cur, nw).then(function () {
        ['mcp-cur', 'mcp-new', 'mcp-new2'].forEach(function (id) { var f = $(id); if (f) f.value = ''; });
        if (btn) btn.textContent = 'Save new password';
        if (Store.session && Store.session.mustChange) {                       /* the password changed but the server could not lift the lock */
          mcpErr('Your password was changed, but your account could not be unlocked just now. Try again, or ask your administrator.');
          return;
        }
        var after = mcpDone;
        mcpDone = null; mcpCancel = null;
        closeMustChange(false);
        if (after || !CURRENT_USER) window._pwChangedNote = true;          // one toast: "Password changed. Welcome, Name" (js/app.js, the sign-in finishing)
        else toast('Password changed.', 'success');
        if (after) after();
        else if (CURRENT_USER) refreshPermissions();                                    /* the lock came up in the middle of the session: carry on */
        else serverBoot();
      });
    }).catch(function (e) {
      if (btn) btn.textContent = 'Save new password';
      ['mcp-cur', 'mcp-new', 'mcp-new2'].forEach(function (id) { var f = $(id); if (f) f.value = ''; });
      if (e && e.status === 401) {
        /* wrong temporary password, or the session ended: ask the server which */
        Store.me().then(function (p) {
          if (!p) { Store.clearSession(); closeMustChange(true); showServerLogin(Store.SESSION_ENDED, 'warn'); }
          else mcpErr('The temporary password is not correct.');
        }, function () { mcpErr(Store.messageFor(e)); });
        return;
      }
      mcpErr((e && e.fields && e.fields.new_password) || Store.messageFor(e));
    });
    return false;
  }
  function mcpSignOut(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    var done = function () {
      closeMustChange(true);
      CURRENT_USER = null;
      showServerLogin('');
    };
    try { Store.logout().then(function () { done(); hubLogoutRedirect(); }, done); } catch (e) { done(); }        /* the session is cleared locally either way */
    return false;
  }

  function serverSignOut() {
    var shown = function () { if (ssoOnly() && $('sl-pass')) showServerLogin(''); };   /* the screen may have been drawn before the server said "Ops 360 only" */
    try { Store.logout().then(function () { shown(); hubLogoutRedirect(); }, shown); } catch (e) { /* the session is cleared locally either way */ }
  }

  /* ── change password (user menu) ────────────────────────────────── */
  function openChangePassword() {
    if (!serverMode() || !CURRENT_USER) return;
    openMo('cp-mo', 'Change password',
      '<div class="mo-field-group">'
      + '<div class="mo-field-row"><span class="mo-field-lbl req">Current password</span><div class="mo-field-val"><input id="cp-cur" type="password" autocomplete="current-password" maxlength="200"></div></div>'
      + '<div class="mo-field-row"><span class="mo-field-lbl req">New password</span><div class="mo-field-val"><input id="cp-new" type="password" autocomplete="new-password" maxlength="72" placeholder="8 to 72 characters"></div></div>'
      + '<div class="mo-field-row"><span class="mo-field-lbl req">Repeat new password</span><div class="mo-field-val"><input id="cp-new2" type="password" autocomplete="new-password" maxlength="72"></div></div>'
      + '</div><div id="cp-err" class="field-err" role="alert" hidden></div>'
      + '<div class="notice" style="margin-top:10px">This is the same password you use for MySolar 360: changing it here changes it there too.</div>',
      function () { saveChangePassword(); });
    scrubOnClose = true;
  }
  function cpErr(text) { var e = $('cp-err'); if (!e) { toast(text, 'warning'); return; } e.textContent = text || ''; if (text) e.removeAttribute('hidden'); else e.setAttribute('hidden', ''); }
  function saveChangePassword() {
    var cur = ($('cp-cur') || {}).value || '', nw = ($('cp-new') || {}).value || '', nw2 = ($('cp-new2') || {}).value || '';
    clearFieldErr(); cpErr('');
    if (!cur) return fieldErr('cp-err', 'cp-cur', 'Enter your current password.');
    if (nw.length < 8) return fieldErr('cp-err', 'cp-new', 'The new password must be at least 8 characters.');
    if (nw !== nw2) return fieldErr('cp-err', 'cp-new2', 'The two new passwords do not match.');
    if (nw === cur) return fieldErr('cp-err', 'cp-new', 'The new password must be different from the current one.');
    Store.guard('change-password', function () {
      return Store.changePassword(cur, nw).then(function (r) {
        if (r && typeof r.csrf_token === 'string' && Store.session) Store.session.csrf = r.csrf_token;         /* the session id and CSRF token were renewed */
        ['cp-cur', 'cp-new', 'cp-new2'].forEach(function (id) { var f = $(id); if (f) f.value = ''; });
        closeMo(); toast('Password changed.', 'success');
      });
    }).catch(function (e) {
      if (e && e.status === 401) {
        /* wrong current password, or the session ended: ask the server which */
        Store.me().then(function (p) { if (!p) { Store.clearSession(); onSessionExpired(); } else fieldErr('cp-err', 'cp-cur', 'The current password is not correct.'); }, function () { cpErr(Store.messageFor(e)); });
        return;
      }
      if (e && e.fields && e.fields.new_password) return fieldErr('cp-err', 'cp-new', e.fields.new_password);
      cpErr(Store.messageFor(e));
    });
  }

  /* ── company switch through the server ───────────────────────────── */
  /* the permission list depends on the ACTIVE company (an archived one is read-only): ask the server again after the active company or its state changes */
  function refreshPermissions() {
    return Store.me().then(function () {
      if (CURRENT_USER && Store.session) CURRENT_USER.permissions = Store.session.permissions.slice();
    }, function () { /* the next call shows the real problem */ });
  }
  function serverSwitchCompany(cid) {
    if (typeof closeCompanyDropdown === 'function') closeCompanyDropdown();
    return Store.guard('switch-company', function () {
      /* the unsaved estimate is written (local + server draft) while the store still shows ITS company; after the switch the store shows the new one */
      try { if (typeof _stashBuilder === 'function') _stashBuilder(); } catch (e) { /* the local draft is the fallback */ }
      var settled = (typeof SrvSales !== 'undefined' && SrvSales && typeof SrvSales.draftSettled === 'function') ? SrvSales.draftSettled() : Promise.resolve();
      return settled.then(function () { return Store.switchCompany(cid); }).then(refreshPermissions).then(function () { _doSwitchCompany(cid); });
    }).catch(function (e) { if (e && !e.toasted) toast(Store.messageFor(e), 'error'); });
  }

  /* ══════════════════════════════════════════════════════════════════
     USERS and COMPANIES (admin only; the server decides, the screen mirrors the rules)
     Rules the server enforces and these screens mirror: only an admin manages users/companies; the last active admin cannot be demoted or
     deactivated; nobody changes their own role or deactivates themself; users are deactivated, never deleted; the last active company cannot
     be archived. Every server sentence (400/403/409/422) is shown as it comes. A password typed or generated here goes to the server once and
     is shown once; it is never stored, never written to a log or to localStorage and is removed from the page when its dialog closes.
     ══════════════════════════════════════════════════════════════════ */
  var usersCache = [];
  var secretText = '', scrubOnClose = false;
  function selfId() { return String((CURRENT_USER && CURRENT_USER.id) || ''); }
  function numId(id) { return /^[1-9]\d{0,17}$/.test(String(id)) ? Number(id) : id; }
  function fmtWhen(iso) {
    if (!iso) return '';
    try { var d = new Date(iso); if (!isNaN(d.getTime())) return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { /* fall through */ }
    return String(iso).slice(0, 16).replace('T', ' ');
  }
  /* a refused box says why right under itself (red line) and the dialog's own message line repeats it for screen readers; the next try clears both */
  function clearFieldErr() {
    Array.prototype.forEach.call(document.querySelectorAll('.sl-fe') || [], function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    Array.prototype.forEach.call(document.querySelectorAll('[aria-invalid="true"]') || [], function (n) { n.removeAttribute('aria-invalid'); n.removeAttribute('aria-describedby'); if (n.classList) n.classList.remove('is-invalid'); });
  }
  /* ONE red line per refusal: the dialog's own message line (role=alert) moves under the box that was refused, the box is marked
     (red frame, aria-invalid, aria-describedby) and gets the cursor; typing in the box clears both */
  function fieldErr(errId, inputId, text) {
    clearFieldErr(); inlineErr(errId, text);
    var el = $(inputId), line = $(errId);
    if (el) {
      el.setAttribute('aria-invalid', 'true');
      if (el.classList) el.classList.add('is-invalid');
      if (line) {
        var host = (el.closest && el.closest('.mo-field-val')) || el.parentNode;
        if (host && host.appendChild && line.parentNode !== host) host.appendChild(line);
        el.setAttribute('aria-describedby', errId);
      }
      if (el.addEventListener && !el._seInv) { el._seInv = true; el.addEventListener('input', function () { clearFieldErr(); inlineErr(errId, ''); }); }
      if (el.focus) el.focus();
    }
  }
  function inlineErr(id, text) {
    var e = $(id);
    if (!e) { if (text) toast(text, 'warning'); return; }
    e.textContent = text || '';
    if (text) e.removeAttribute('hidden'); else e.setAttribute('hidden', '');
  }
  /* a strong random password for the admin to hand over (only crypto.getRandomValues: without a secure source the field stays empty and the admin types one) */
  var PW_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  function genPassword() {
    var c = (typeof crypto !== 'undefined' && crypto && typeof crypto.getRandomValues === 'function') ? crypto : null;
    if (!c) return '';
    var out = '', limit = 256 - (256 % PW_CHARS.length), buf = new Uint8Array(32);
    while (out.length < 14) {
      c.getRandomValues(buf);
      for (var i = 0; i < buf.length && out.length < 14; i++) if (buf[i] < limit) out += PW_CHARS.charAt(buf[i] % PW_CHARS.length);
    }
    return out;
  }
  function srvGenPw(inputId) {
    var f = $(inputId); if (!f) return;
    var p = genPassword();
    if (!p) { toast('This browser cannot generate a secure password. Type one of at least 8 characters.', 'warning'); return; }
    f.value = p;
  }

  /* ── the one-time password dialog ───────────────────────────────── */
  function showSecret(heading, who, secret) {
    secretText = secret; scrubOnClose = true;
    var body = Safe.html`<div class="notice"><div>Give this password to <b>${who}</b> in person or over a private channel. It is shown only now and is not saved anywhere.</div></div>
      <code id="srv-secret" class="srv-secret" aria-label="Temporary password"></code>
      <div class="srv-acct"><button type="button" class="btn btn-primary" onclick="srvCopySecret()">Copy password</button></div>
      <div class="srv-hint">They can change it after signing in: name menu, Change password. The same login also opens MySolar 360, so a changed password applies to both.</div>`;
    if (typeof openDlg === 'function') openDlg(heading, body, null, { cancel: 'Done', width: '460px', tall: false });
    else openMo('srv-secret-mo', heading, body, null);
    var el = $('srv-secret'); if (el) el.textContent = secret;
  }
  function srvCopySecret() {
    var s = secretText; if (!s) return;
    function fail() { toast('Could not copy. Select the password and copy it by hand.', 'warning'); }
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(function () { toast('Password copied.', 'success'); }, fail);
      else fail();
    } catch (e) { fail(); }
  }
  var PW_FIELDS = ['ua-pw', 'rp-pw', 'srv-secret', 'cp-cur', 'cp-new', 'cp-new2'];
  function scrubSecret() {
    secretText = '';
    if (!scrubOnClose) return;
    scrubOnClose = false;
    PW_FIELDS.forEach(function (id) { var e = $(id); if (e) { e.value = ''; e.textContent = ''; } });
    var b = $('mo-b'); if (b) b.textContent = '';                    /* nothing of a password stays in the page after its dialog closes */
  }
  var origCloseMo = window.closeMo;
  if (typeof origCloseMo === 'function') window.closeMo = function () { var r = origCloseMo.apply(this, arguments); scrubSecret(); return r; };

  /* ── Users page ──────────────────────────────────────────────────── */
  /* access is managed only in MySolar Hub (server flag): the list stays, every write action is hidden */
  function hubOnly() { return !!(Store.session && Store.session.accessHubOnly); }
  function serverUsersPage() {
    loadUsers();
    return '<div class="mod-wrap"><div class="pgt-sub mb3" id="srv-users-sub">People who can sign in to Box Estimator</div>'
      + (hubOnly() ? '<div class="notice" id="srv-users-hub" role="note">Managed in MySolar Hub</div>' : '<div class="lh-tools"><button class="btn btn-primary" onclick="openAddUser()"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 3v14M3 10h14"/></svg> Add user</button></div>')
      + '<div class="o_card o_card_flush" id="srv-users" style="overflow:hidden"><div class="p4 tx-m">Loading...</div></div>'
      + '</div>';
  }
  function loadUsers() {
    return Store.list('users').then(function (r) {
      usersCache = r.rows.slice();
      renderUsers();
    }, function (e) {
      var el = $('srv-users'); if (!el || PAGE !== 'users') return;
      el.innerHTML = Safe.html`<div class="p4"><div class="tx-m" style="margin-bottom:8px">The user list could not be loaded. ${Store.messageFor(e)}</div><button type="button" class="btn btn-secondary" onclick="srvReloadUsers()">Try again</button></div>`;
    });
  }
  function srvReloadUsers() { loadUsers(); }
  function companyNames(u) {
    if (u.role === 'admin') return ['All companies'];
    return (u.companies || []).map(function (cid) { var c = COMPANIES.find(function (x) { return x.id === String(cid); }); return c ? c.name + (c.archived ? ' (archived)' : '') : String(cid); });
  }
  function renderUsers() {
    var el = $('srv-users'); if (!el || PAGE !== 'users') return;
    var me = selfId();
    var hasSignIn = usersCache.some(function (u) { return Object.prototype.hasOwnProperty.call(u, 'last_sign_in_at'); });      /* the list may or may not carry it: no column, no "Invited" guess without it */
    var ro = hubOnly();      /* access managed in the Hub: nothing to do per row, so no Actions column */
    var rows = usersCache.map(function (u) {
      var status = !u.is_active ? Safe.raw('<span class="badge badge-secondary" data-info="">Deactivated</span>')
        : ((!hasSignIn || u.last_sign_in_at) ? Safe.raw('<span class="badge badge-success" data-info="">Active</span>') : Safe.raw('<span class="badge badge-info" data-info="" title="Has not signed in yet">Invited</span>'));
      var tags = companyNames(u).map(function (n) { return Safe.html`<span class="badge badge-secondary tx-cap" data-info="">${n}</span> `; });
      return Safe.html`<tr${ro ? Safe.raw(' data-uid="' + String(u.id).replace(/[^0-9a-zA-Z-]/g, '') + '"') : Safe.html` tabindex="0" role="link" data-uid="${u.id}" onclick="openEditUser(this.dataset.uid)" onkeydown="if(event.key==='Enter')openEditUser(this.dataset.uid)" style="cursor:pointer"`}>
        <td><div class="fw7">${u.full_name || u.email}${u.id === me ? Safe.raw(' <span class="badge badge-secondary tx-cap" data-info="">You</span>') : ''}</div><div class="tx-xs tx-m" style="word-break:break-all">${u.email}</div><span class="badge ph-only tx-cap">${SafeUI.role(u.role)}</span></td>
        <td class="ph-hide"><span class="badge tx-cap" data-info="">${SafeUI.role(u.role)}</span></td>
        <td class="tx-sm ph-hide">${tags}</td>
        <td class="td-c">${status}</td>
        ${hasSignIn ? Safe.html`<td class="tx-sm ph-hide">${u.last_sign_in_at ? fmtWhen(u.last_sign_in_at) : 'Never'}</td>` : ''}
        ${ro ? '' : Safe.html`<td class="td-actions" onclick="event.stopPropagation()"><button type="button" class="btn btn-secondary btn-sm ux-ico" title="Edit ${u.full_name || u.email}" aria-label="Edit ${u.full_name || u.email}" data-uid="${u.id}" onclick="openEditUser(this.dataset.uid)">${Safe.raw(svgIcon('edit'))}</button></td>`}</tr>`;
    });
    el.innerHTML = Safe.html`<div class="tbl-scroll"><table class="mod-table compact"><thead><tr><th scope="col">Name</th><th scope="col" class="ph-hide" style="width:100px">Role</th><th scope="col" class="ph-hide">Companies</th><th scope="col" style="width:110px" class="td-c">Status</th>${hasSignIn ? Safe.raw('<th scope="col" class="ph-hide" style="width:160px">Last sign-in</th>') : ''}${ro ? '' : Safe.raw('<th scope="col" style="width:70px"><span class="sr-only">Actions</span></th>')}</tr></thead><tbody>${rows}</tbody></table></div>`;
    var sub = $('srv-users-sub'); if (sub) sub.textContent = usersCache.length + ' user' + (usersCache.length === 1 ? '' : 's');
  }
  function activeAdminCount() { return usersCache.filter(function (u) { return u.role === 'admin' && u.is_active; }).length; }

  /* company ticks: one checkbox per company (id ue-co-<id> / ua-co-<id>); archived ones stay listed so a person's membership is kept */
  function companyChecks(prefix, selected, hide) {
    var boxes = COMPANIES.map(function (c) {
      return Safe.html`<label><input type="checkbox" class="form-check-input" id="${prefix}-co-${c.id}" ${selected.indexOf(c.id) >= 0 ? Safe.raw('checked') : ''}> ${c.name}${c.archived ? ' (archived)' : ''}</label>`;
    });
    return Safe.html`<div class="mo-field-row" id="${prefix}-cos"${hide ? Safe.raw(' style="display:none"') : ''}><span class="mo-field-lbl req">Companies</span><div class="mo-field-val"><div class="srv-checks">${boxes}</div></div></div>`;
  }
  function pickedCompanies(prefix) {
    return COMPANIES.filter(function (c) { var e = $(prefix + '-co-' + c.id); return e && e.checked; }).map(function (c) { return c.id; });
  }
  var ROLE_LABELS = [['admin', 'Admin: full access'], ['manager', 'Manager: no users or companies'], ['user', 'User: view and quote only']];
  function roleOptions(sel) {
    return ROLE_LABELS.map(function (r) { return Safe.html`<option value="${r[0]}"${sel === r[0] ? Safe.raw(' selected') : ''}>${r[1]}</option>`; });
  }
  function srvRoleChanged(prefix) {
    var r = $(prefix + '-role'), box = $(prefix + '-cos'); if (!r || !box) return;
    box.style.display = r.value === 'admin' ? 'none' : '';
    var n = $(prefix + '-admin-note'); if (n) n.style.display = r.value === 'admin' ? '' : 'none';
  }

  /* ── Add user ────────────────────────────────────────────────────── */
  function serverAddUser() {
    if (!serverMode() || !_userCan('manage_users') || hubOnly()) return;
    scrubSecret();
    var pw = genPassword();
    var body = Safe.html`<div class="mo-field-group">
      <div class="mo-field-row"><label class="mo-field-lbl req" for="ua-email">Email</label><div class="mo-field-val"><input id="ua-email" type="email" maxlength="200" autocomplete="off" inputmode="email" autocapitalize="none" spellcheck="false"></div></div>
      <div class="mo-field-row"><label class="mo-field-lbl req" for="ua-name">Name</label><div class="mo-field-val"><input id="ua-name" maxlength="80" autocomplete="off"></div></div>
      <div class="mo-field-row"><label class="mo-field-lbl req" for="ua-role">Role</label><div class="mo-field-val"><select id="ua-role" onchange="srvRoleChanged('ua')">${roleOptions('user')}</select>
        <div class="srv-hint" id="ua-admin-note" style="display:none">All companies</div></div></div>
      ${companyChecks('ua', [CURRENT_COMPANY_ID], false)}
      <div class="mo-field-row"><label class="mo-field-lbl req" for="ua-pw">Temporary password</label><div class="mo-field-val"><div class="srv-pw-row"><input id="ua-pw" title="8 to 72 characters. You will see it once after saving. If this email already has a login (for example MySolar 360), that password is kept and this field is ignored." type="text" maxlength="72" autocomplete="off" spellcheck="false" value="${pw}"><button type="button" class="btn btn-secondary" onclick="srvGenPw('ua-pw')">Generate</button></div></div></div>
      </div><div id="ua-err" class="field-err" role="alert" hidden></div>`;
    openMo('user-add-mo', 'Add user', body, function () { srvAddUserSave(); });
    scrubOnClose = true;
    var mo = $('mo-ok'); if (mo) mo.textContent = 'Add user';
  }
  function srvAddUserSave(link) {
    if (hubOnly()) return;
    var email = (($('ua-email') || {}).value || '').trim().toLowerCase();
    var name = (($('ua-name') || {}).value || '').trim();
    var role = ($('ua-role') || {}).value;
    var pw = ($('ua-pw') || {}).value || '';
    inlineErr('ua-err', ''); clearFieldErr();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fieldErr('ua-err', 'ua-email', 'Enter a valid email address.');
    if (!name) return fieldErr('ua-err', 'ua-name', 'Enter the person\'s name.');
    if (role !== 'admin' && role !== 'manager' && role !== 'user') return fieldErr('ua-err', 'ua-role', 'Choose a role: Admin, Manager or User.');
    var cos = role === 'admin' ? COMPANIES.map(function (c) { return c.id; }) : pickedCompanies('ua');
    if (!cos.length) return inlineErr('ua-err', 'Tick at least one company.');
    var dup = !link && usersCache.filter(function (x) { return String(x.email || '').trim().toLowerCase() === email; })[0];      // already in the list: say so before asking anything
    if (dup) return fieldErr('ua-err', 'ua-email', (dup.full_name || email) + ' is already a user here. Use Edit.');
    if (!link && pw.length < 8) return fieldErr('ua-err', 'ua-pw', 'The temporary password must be at least 8 characters.');
    var rec = { email: email, full_name: name, role: role, companies: cos.map(numId) };
    if (link) rec.link_existing = true; else rec.password = pw;
    Store.guard('add-user', function () {
      return Store.save('users', rec, { quiet: true }).then(function (u) {
        var f = $('ua-pw'); if (f) f.value = '';
        loadUsers();
        if (link) { closeMo(); toast((u && u.full_name || email) + ' can now sign in to Box Estimator with their existing password.', 'success'); }
        else showSecret('User created', name + ' (' + email + ')', pw);
      });
    }).catch(function (e) {
      if (e && e.status === 409 && e.code === 'exists_in_auth' && !link) {
        askConfirm('This email already has a login for another MY SOLAR app.\nGive this person access to Box Estimator with their current password?', { title: 'Existing account', okLabel: 'Give access' }, function () { srvAddUserSave(true); });
        return;
      }
      if (e && e.status === 401) return;
      inlineErr('ua-err', Store.messageFor(e));
    });
  }

  /* ── Edit user (role, companies, reset password, deactivate/reactivate) ── */
  function serverEditUser(uid) {
    if (!serverMode() || !_userCan('manage_users') || hubOnly()) return;
    var u = usersCache.filter(function (x) { return String(x.id) === String(uid); })[0];
    if (!u) { toast('That user is not in the list any more. Reload the page.', 'warning'); return; }
    scrubSecret();
    var self = String(u.id) === selfId();
    var sole = u.role === 'admin' && u.is_active && activeAdminCount() <= 1;
    var lockRole = self || sole;
    var have = (u.companies || []).map(String);
    var roleHint = self ? 'You cannot change your own role.' : (sole ? 'This is the only active administrator. Make another user an admin first.' : '');
    var acct = self
      ? Safe.html`<span title="Change your own password from your name menu (Change password). You cannot deactivate yourself.">This is your account</span>`
      : Safe.html`<div class="srv-acct"><button type="button" class="btn btn-secondary" data-uid="${u.id}" onclick="srvResetPassword(this.dataset.uid)">Reset password</button>
          ${u.is_active
            ? Safe.html`<button type="button" class="btn btn-secondary text-danger" id="ue-deact" data-uid="${u.id}" onclick="srvSetActive(this.dataset.uid,false)" title="${sole ? 'The only active administrator cannot be deactivated.' : 'A deactivated person cannot sign in to Box Estimator; their quotes and history stay.'}"${sole ? Safe.raw(' disabled') : ''}>Deactivate</button>`
            : Safe.html`<button type="button" class="btn btn-primary" id="ue-react" data-uid="${u.id}" title="Deactivated: this person cannot sign in." onclick="srvSetActive(this.dataset.uid,true)">Reactivate</button>`}</div>
        ${u.is_active ? '' : Safe.html`<div class="srv-hint">Deactivated</div>`}`;
    var body = Safe.html`<div class="mo-field-group">
      <div class="mo-field-row"><span class="mo-field-lbl">Email</span><div class="mo-field-val"><span class="fw7">${u.email}</span></div></div>
      <div class="mo-field-row"><label class="mo-field-lbl req" for="ue-name">Name</label><div class="mo-field-val"><input id="ue-name" maxlength="80" autocomplete="off" value="${u.full_name || ''}"></div></div>
      <div class="mo-field-row"><label class="mo-field-lbl req" for="ue-role">Role</label><div class="mo-field-val"><select id="ue-role" onchange="srvRoleChanged('ue')" title="${roleHint}"${lockRole ? Safe.raw(' disabled') : ''}>${roleOptions(u.role)}</select><div class="srv-hint" id="ue-admin-note"${u.role === 'admin' ? '' : Safe.raw(' style="display:none"')}>All companies</div></div></div>
      ${companyChecks('ue', have, u.role === 'admin')}
      <div class="mo-field-row"><span class="mo-field-lbl">Account</span><div class="mo-field-val">${acct}</div></div>
      </div><div id="ue-err" class="field-err" role="alert" hidden></div>`;
    window._srvEditId = String(u.id);
    openMo('user-edit-mo', 'Edit user', body, function () { srvEditUserSave(); });
  }
  function srvEditUserSave() {
    if (hubOnly()) return;
    var u = usersCache.filter(function (x) { return String(x.id) === window._srvEditId; })[0];
    if (!u) return inlineErr('ue-err', 'That user is not in the list any more. Reload the page.');
    inlineErr('ue-err', '');
    var name = (($('ue-name') || {}).value || '').trim();
    var roleEl = $('ue-role'), role = roleEl ? roleEl.value : u.role;
    if (!name) return inlineErr('ue-err', 'Enter the person\'s name.');
    if (role !== 'admin' && role !== 'manager' && role !== 'user') return inlineErr('ue-err', 'Choose a role: Admin, Manager or User.');
    var patch = { id: u.id };
    if (name !== (u.full_name || '')) patch.full_name = name;
    if (role !== u.role) patch.role = role;
    var have = (u.companies || []).map(String), cos = pickedCompanies('ue');
    if (role === 'admin') { if (role !== u.role) patch.companies = COMPANIES.map(function (c) { return numId(c.id); }); }
    else {
      if (!cos.length) return inlineErr('ue-err', 'Tick at least one company.');
      if (cos.length !== have.length || cos.some(function (c) { return have.indexOf(c) < 0; })) patch.companies = cos.map(numId);
    }
    if (Object.keys(patch).length === 1) { closeMo(); toast('Nothing changed.', 'info'); return; }
    Store.guard('save-user', function () {
      return Store.save('users', patch, { quiet: true }).then(function () { closeMo(); refreshUserViews(); toast((name || u.email) + ' saved.', 'success'); });
    }).catch(function (e) {
      if (e && e.status === 401) return;
      inlineErr('ue-err', Store.messageFor(e));
      if (e && (e.status === 400 || e.status === 404 || e.status === 409)) refreshUserViews();         /* the real answer is two steps (profile, then companies): show the real state behind the dialog */
    });
  }
  function srvSetActive(uid, active) {
    if (hubOnly()) return;
    var u = usersCache.filter(function (x) { return String(x.id) === String(uid); })[0]; if (!u) return;
    function go1() {
      Store.guard('active-' + u.id, function () {
        return Store.save('users', { id: u.id, is_active: active }, { quiet: true }).then(function () { closeMo(); refreshUserViews(); toast((u.full_name || u.email) + (active ? ' can sign in again.' : ' was deactivated.'), 'success'); });
      }).catch(function (e) { if (!(e && e.status === 401)) inlineErr('ue-err', Store.messageFor(e)); if (e && (e.status === 404 || e.status === 409)) refreshUserViews(); });
    }
    if (active) return go1();
    askConfirm('Deactivate ' + (u.full_name || u.email) + '?\nThey will not be able to sign in to Box Estimator. Their quotes and history stay, and you can reactivate them at any time. Their MySolar 360 login is not changed.', { title: 'Deactivate user', okLabel: 'Deactivate', danger: true }, go1);
  }

  /* ── Reset password (admin) ──────────────────────────────────────── */
  function srvResetPassword(uid) {
    if (!serverMode() || !_userCan('manage_users') || hubOnly()) return;
    var u = usersCache.filter(function (x) { return String(x.id) === String(uid); })[0]; if (!u) return;
    scrubSecret();
    window._srvEditId = String(u.id);
    var body = Safe.html`<div class="notice"><div>Set a new temporary password for <b>${u.full_name || u.email}</b> (${u.email}). This changes the password for ALL MySolar apps, because they share one login. Prefer the Hub for this.</div></div>
      <div class="mo-field-group"><div class="mo-field-row"><label class="mo-field-lbl req" for="rp-pw">New password</label><div class="mo-field-val"><div class="srv-pw-row"><input id="rp-pw" type="text" maxlength="72" autocomplete="off" spellcheck="false" value="${genPassword()}"><button type="button" class="btn btn-secondary" onclick="srvGenPw('rp-pw')">Generate</button></div>
      <div class="srv-hint">8 to 72 characters. You will see it once after saving.</div></div></div></div><div id="rp-err" class="field-err" role="alert" hidden></div>`;
    openMo('user-reset-mo', 'Reset password', body, function () { srvResetSave(); });
    scrubOnClose = true;
    var mo = $('mo-ok'); if (mo) mo.textContent = 'Reset password';
  }
  function srvResetSave() {
    if (hubOnly()) return;
    var u = usersCache.filter(function (x) { return String(x.id) === window._srvEditId; })[0]; if (!u) return;
    var pw = ($('rp-pw') || {}).value || '';
    inlineErr('rp-err', '');
    if (pw.length < 8) return inlineErr('rp-err', 'The password must be at least 8 characters.');
    Store.guard('reset-pw', function () {
      return Store.action('users', u.id, 'reset-password', { password: pw }, { quiet: true }).then(function () {
        var f = $('rp-pw'); if (f) f.value = '';
        showSecret('Password reset', (u.full_name || u.email) + ' (' + u.email + ')', pw);
      });
    }).catch(function (e) { if (!(e && e.status === 401)) inlineErr('rp-err', Store.messageFor(e)); });
  }

  /* ── Companies ───────────────────────────────────────────────────── */
  /* people who can open a company: admins (all) and the active users listed for it. Counted from the user list; unknown (null) when that list is not loaded */
  function membersList(cid) {
    return usersCache.filter(function (u) { return u.is_active && (u.role === 'admin' || (u.companies || []).map(String).indexOf(String(cid)) >= 0); });
  }
  function membersOf(cid) { return usersCache.length ? membersList(cid).length : null; }
  /* the count on a company card: a popup with those users, each row opens the user */
  function srvCompanyUsers(cid) {
    if (!serverMode() || !_userCan('manage_users')) { toast('Only an administrator can see the users of a company.', 'warning'); return; }
    var c = COMPANIES.filter(function (x) { return x.id === String(cid); })[0]; if (!c) return;
    var rows = membersList(c.id).map(function (u) {
      return Safe.html`<tr${hubOnly() ? '' : Safe.raw(' tabindex="0" role="link" data-uid="' + String(u.id).replace(/[^0-9a-zA-Z-]/g, '') + '" onclick="openEditUser(this.dataset.uid)" onkeydown="if(event.key===\'Enter\')openEditUser(this.dataset.uid)" style="cursor:pointer"')}>
        <td><div class="fw7">${u.full_name || u.email}</div><div class="tx-xs tx-m" style="word-break:break-all">${u.email}</div></td><td><span class="badge">${SafeUI.role(u.role)}</span></td></tr>`;
    });
    openMo('Users of ' + c.name, Safe.html`<div class="tbl-scroll"><table class="mod-table compact"><thead><tr><th scope="col">Name</th><th scope="col" style="width:100px">Role</th></tr></thead><tbody>${rows}</tbody></table></div>`, null);
  }
  /* after a user changed: redraw whichever page is behind the dialog (the Companies page shows counts from the same list) */
  function refreshUserViews() { if (PAGE === 'companies') loadCompanies(); else loadUsers(); }
  /* the server's answer { active, companies:[{id,name,is_active,archived,role}] } becomes the page's company list and the switcher */
  function applyCompanyShape(shape) {
    if (!shape || !Array.isArray(shape.companies)) return;
    var list = shape.companies.filter(function (c) { return c && c.id !== undefined && c.name; }).map(function (c) { return { id: String(c.id), name: String(c.name), is_active: c.is_active !== false }; });
    if (Store.session) Store.session.companies = list.map(function (c) { return { id: c.id, name: c.name, is_active: c.is_active }; });
    COMPANIES = list.map(function (c) {
      var old = COMPANIES.filter(function (x) { return x.id === c.id; })[0] || { tagline: '', address: '', phone: '', email: '', gstin: '', logoData: '' };
      return Object.assign({}, old, { id: c.id, name: c.name, archived: !c.is_active, members: membersOf(c.id) });
    });
    if (CURRENT_USER) CURRENT_USER.companyIds = list.filter(function (c) { return c.is_active; }).map(function (c) { return c.id; });
    if (typeof _updateHeaderUser === 'function') _updateHeaderUser();
  }
  function serverCompaniesPage() {
    loadCompanies();
    return '<div class="fin"><div class="pgt-sub mb3" id="srv-co-sub"></div>'
      + '<div class="lh-tools"><button class="btn btn-primary" onclick="openAddCompanyForm()"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 3v14M3 10h14"/></svg> Add company</button></div>'
      + '<div id="srv-companies"><div class="p4 tx-m">Loading...</div></div>'
      + '</div>';
  }
  function loadCompanies() {
    var users = Store.list('users').then(function (r) { usersCache = r.rows.slice(); }, function () { /* counts are optional */ });
    return Promise.all([Store.get('companies', ''), users]).then(function (rs) {
      applyCompanyShape(rs[0]);
      renderCompanies();
    }, function (e) {
      var el = $('srv-companies'); if (!el || PAGE !== 'companies') return;
      el.innerHTML = Safe.html`<div class="p4"><div class="tx-m" style="margin-bottom:8px">The company list could not be loaded. ${Store.messageFor(e)}</div><button type="button" class="btn btn-secondary" onclick="srvReloadCompanies()">Try again</button></div>`;
    });
  }
  function srvReloadCompanies() { loadCompanies(); }
  function renderCompanies() {
    var el = $('srv-companies'); if (!el || PAGE !== 'companies') return;
    var act = COMPANIES.filter(function (c) { return !c.archived; }).length;
    var cards = COMPANIES.map(function (c) {
      var isCur = c.id === CURRENT_COMPANY_ID && !c.archived;
      var n = c.members;       /* null/undefined: the user list was not available */
      var count = typeof n === 'number' ? n + ' user' + (n === 1 ? '' : 's') : '';
      var sub = Safe.html`${n > 0 ? Safe.html`<button type="button" class="link-btn" style="padding-left:0" data-cid="${c.id}" onclick="srvCompanyUsers(this.dataset.cid)">${count}</button>` : count}${c.archived ? (count ? ' · ' : '') + 'archived' : ''}`;
      var main = c.archived ? Safe.html`<button type="button" class="btn btn-secondary" data-cid="${c.id}" aria-label="Restore ${c.name}" onclick="restoreCompany(this.dataset.cid)">Restore</button>`
        : (isCur ? Safe.raw('<span class="badge badge-secondary tx-cap srv-current" data-info="">Current</span>')
          : Safe.html`<button type="button" class="btn btn-secondary" data-cid="${c.id}" aria-label="Switch to ${c.name}" onclick="switchCompany(this.dataset.cid)">Switch</button>`);
      return Safe.html`<div class="company-card${isCur ? ' active' : ''}${c.archived ? ' is-archived' : ''}" data-cid="${c.id}">
        <div class="company-avatar">${SafeUI.initials(c.name)}</div>
        <div class="company-main"><div class="fw7 tx-md company-name">${c.name}</div><div class="company-sub">${sub}</div></div>
        <div class="act-btns">${main}<button type="button" class="btn btn-secondary ux-ico" data-cid="${c.id}" title="Rename ${c.name}" aria-label="Rename ${c.name}" onclick="openEditCompany(this.dataset.cid)">${Safe.raw(svgIcon('edit'))}</button>${!c.archived && act > 1 ? Safe.html`<button type="button" class="btn btn-secondary text-danger ux-ico" data-cid="${c.id}" title="Archive ${c.name}" aria-label="Archive ${c.name}" onclick="removeCompany(this.dataset.cid)">${Safe.raw(svgIcon('void'))}</button>` : ''}</div></div>`;
    });
    el.innerHTML = Safe.html`${cards}`;
    var sub2 = $('srv-co-sub'), arch = COMPANIES.length - act; if (sub2) sub2.textContent = arch ? act + ' active, ' + arch + ' archived' : act + ' compan' + (act === 1 ? 'y' : 'ies');
  }
  function serverCompanyModal(c) {
    if (!serverMode() || !_userCan('delete_company')) { toast('Only an admin can add or rename companies.', 'warning'); return; }
    window._srvCoId = c ? String(c.id) : '';
    var body = Safe.html`<div class="mo-field-group"><div class="mo-field-row"><label class="mo-field-lbl req" for="cof-name">Company name</label><div class="mo-field-val"><input id="cof-name" maxlength="80" autocomplete="off" value="${c ? c.name : ''}"></div></div></div>
      <div id="co-err" class="field-err" role="alert" hidden></div>
      <div class="notice" style="margin-top:10px">${c ? 'Letterhead, GSTIN, bank and quote prefix are set under Company Profile (switch to the company first).' : 'A new company starts empty: its own customers, prices and settings. Switch to it afterwards to fill in its profile, then give people access ' + (hubOnly() ? 'in MySolar Hub' : 'on the Users page') + '.'}</div>`;
    openMo('co-mo', c ? 'Rename company' : 'Add company', body, function () { serverCompanySave(); });
  }
  function serverCompanySave() {
    var name = (($('cof-name') || {}).value || '').trim().replace(/\s+/g, ' ');       // one space between words, none at the ends
    inlineErr('co-err', '');
    clearFieldErr();
    if (!name) return fieldErr('co-err', 'cof-name', 'Type the company name, then press Save.');
    if (/[<>"]/.test(name)) return fieldErr('co-err', 'cof-name', 'The name cannot contain < > or ".');
    var id = window._srvCoId, rec = id ? { id: numId(id), name: name } : { name: name };
    Store.guard('save-company', function () {
      var before = COMPANIES.map(function (c) { return c.id; });
      return Store.save('companies', rec, { quiet: true }).then(function (shape) {
        applyCompanyShape(shape);
        closeMo(); renderCompanies();
        if (id) { toast('Company renamed.', 'success'); return; }
        var made = COMPANIES.filter(function (c) { return before.indexOf(c.id) < 0 && !c.archived; })[0];      // the new company: a button takes the admin there to set up its profile
        if (made && typeof toastEMS === 'function') toastEMS('Company created. Switch to it to set up its profile.', 'success', 8000, [{ label: 'Switch now', fn: function () { serverSwitchCompany(made.id); } }]);
        else toast('Company created. Switch to it to set up its profile.', 'success');
      });
    }).catch(function (e) { if (!(e && e.status === 401)) inlineErr('co-err', Store.messageFor(e)); });
  }
  function serverArchiveCompany(cid) {
    if (!serverMode() || !_userCan('delete_company')) { toast('Only an admin can archive a company.', 'warning'); return; }
    var c = COMPANIES.filter(function (x) { return x.id === String(cid); })[0]; if (!c || c.archived) return;
    if (COMPANIES.filter(function (x) { return !x.archived; }).length <= 1) { toast('This is the last active company, so it was not archived. Create or restore another one first.', 'warning'); return; }
    var n = typeof c.members === 'number' ? c.members : null;
    askConfirm('Archive "' + c.name + '"?\nNobody can open it until you restore it. Its quotes, customers, prices and settings are kept' + (n !== null ? ', and its ' + n + ' user' + (n === 1 ? '' : 's') + (n === 1 ? ' keeps' : ' keep') + ' access for when it is restored' : '') + '.',
      { title: 'Archive company', okLabel: 'Archive company', danger: true }, function () {
        Store.guard('archive-' + c.id, function () {
          return Store.save('companies', { id: numId(c.id), is_active: false }, { quiet: true }).then(function (shape) {
            applyCompanyShape(shape);
            toast('Company archived. Restore it from the Companies page.', 'success');
            if (CURRENT_COMPANY_ID === c.id) {
              var next = COMPANIES.filter(function (x) { return !x.archived; })[0];
              if (next) return Store.switchCompany(next.id).then(refreshPermissions).then(function () { _doSwitchCompany(next.id); });
            }
            go('companies');
          });
        }).catch(function (e) { if (e && e.status !== 401) toast(Store.messageFor(e), 'error'); loadCompanies(); });
      });
  }
  function serverRestoreCompany(cid) {
    if (!serverMode() || !_userCan('delete_company')) { toast('Only an admin can restore a company.', 'warning'); return; }
    var c = COMPANIES.filter(function (x) { return x.id === String(cid); })[0]; if (!c || !c.archived) return;
    Store.guard('restore-' + c.id, function () {
      return Store.save('companies', { id: numId(c.id), is_active: true }, { quiet: true }).then(function (shape) {
        applyCompanyShape(shape);
        var back = (COMPANIES.filter(function (x) { return x.id === c.id; })[0] || {}).members;
        toast('Company restored.' + (typeof back === 'number' ? ' ' + back + ' user' + (back === 1 ? ' has' : 's have') + ' access again. Change this on the Users page.' : ''), 'success');
        go('companies');
      });
    }).catch(function (e) { if (e && e.status !== 401) toast(Store.messageFor(e), 'error'); loadCompanies(); });
  }

  window.wireServerSession = wireServerSession; window.serverBoot = serverBoot; window.bootRetry = bootRetry; window.showBootScreen = showBootScreen; window.hideBootScreen = hideBootScreen;
  window.enterServerSession = enterServerSession; window.showServerLogin = showServerLogin; window.doServerLogin = doServerLogin;
  captureRecovery();                                                                       /* take a recovery token out of the address bar before anything else can see it */
  window.slCaps = slCaps; window.slTogglePw = slTogglePw; window.slForgot = slForgot;
  window.doReset = doReset; window.rstBack = rstBack; window.showResetPassword = showResetPassword; window.parseRecoveryHash = parseRecoveryHash; window.captureRecovery = captureRecovery;
  window.onSessionExpired = onSessionExpired; window.serverSignOut = serverSignOut;
  window.openChangePassword = openChangePassword; window.saveChangePassword = saveChangePassword;
  window.doMustChange = doMustChange; window.mcpSignOut = mcpSignOut; window.showMustChange = showMustChange; window.closeMustChange = closeMustChange;
  window.serverSwitchCompany = serverSwitchCompany; window.serverUsersPage = serverUsersPage;
  window.serverAddUser = serverAddUser; window.serverEditUser = serverEditUser; window.srvAddUserSave = srvAddUserSave; window.srvEditUserSave = srvEditUserSave; window.srvSetActive = srvSetActive;
  window.srvResetPassword = srvResetPassword; window.srvResetSave = srvResetSave; window.srvGenPw = srvGenPw; window.srvCopySecret = srvCopySecret; window.srvRoleChanged = srvRoleChanged; window.srvReloadUsers = srvReloadUsers;
  window.serverCompaniesPage = serverCompaniesPage; window.srvCompanyUsers = srvCompanyUsers; window.serverCompanyModal = serverCompanyModal; window.serverCompanySave = serverCompanySave; window.serverArchiveCompany = serverArchiveCompany; window.serverRestoreCompany = serverRestoreCompany; window.srvReloadCompanies = srvReloadCompanies;
})(typeof window !== 'undefined' ? window : this);
