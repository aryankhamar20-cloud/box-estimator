/* Box Estimator - server-mode session UI (Phase 3, step S2).
 *
 * Everything here runs ONLY when Store.mode === 'server' (js/store.js). In local mode (developer PC) the PIN prototype in js/app.js is untouched.
 *   - loading screen and "server not reachable" page with Retry
 *   - real login: email + password (show/hide, caps-lock hint, inline errors, "Forgot password" text link)
 *   - after login: bootstrap -> company (last used if allowed) -> js/app.js _completeLogin -> home menu
 *   - session expiry (401 anywhere): unsaved estimate is kept as a draft, back to the login screen with the reason
 *   - Sign out, Change password (user menu), company switch through the server
 *   - read-only Users list (editing arrives with the users/companies step)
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
    var ls = $('login-screen'); if (ls) ls.style.display = 'none';
    var el = ensureBoot();
    el.style.display = 'flex';
    el.innerHTML = Safe.html`<div class="boot-card">
      ${retry ? Safe.raw('<div class="boot-ico" aria-hidden="true"><svg width="32" height="32" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M10 2L1 17h18z" stroke-linejoin="round"/><path d="M10 8v4M10 14.5v1" stroke-linecap="round"/></svg></div>') : Safe.raw('<span class="boot-spin" aria-hidden="true"></span>')}
      <div class="boot-title">${title}</div>
      ${detail ? Safe.html`<div class="boot-msg">${detail}</div>` : ''}
      ${retry ? Safe.raw('<button type="button" class="bA" id="boot-retry" onclick="bootRetry()">Retry</button>') : ''}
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
  }

  /* ── boot: is there a session already? ───────────────────────────── */
  function serverBoot() {
    if (starting) return Promise.resolve();
    starting = true;
    showBootScreen('Loading Box Estimator', 'Checking your session...', false);
    return Store.me().then(function (p) {
      if (!p) { starting = false; showServerLogin(''); return null; }
      return Store.bootstrap({ quiet: true }).then(enterServerSession).then(function () { starting = false; hideBootScreen(); });
    }).catch(function (e) {
      starting = false;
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
    var want = ''; try { want = localStorage.getItem('ms_last_company') || ''; } catch (e) { want = ''; }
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
  function showServerLogin(msg, kind) {
    hideBootScreen();
    var app = $('app'); if (app) app.style.display = 'none';
    var ls = $('login-screen');
    if (!ls) {
      ls = document.createElement('div');
      ls.id = 'login-screen';
      ls.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:var(--o-bg);z-index:9999;overflow:auto;';
      document.body.appendChild(ls);
    }
    ls.style.display = 'flex';
    var mark = Safe.raw(window.O_SOLAR_MARK || '');         /* constant SVG built in js/shell.js, no stored data */
    ls.innerHTML = Safe.html`<div class="o-login">
      <div class="o-login-logo"><span class="o-login-mark">${mark}</span>
        <div class="o-login-word">MY SOLAR</div><div class="o-login-sub">Box Estimator 360</div></div>
      <div id="sl-msg" class="sl-msg ${kind === 'ok' ? 'ok' : 'warn'}" role="status"${msg ? '' : Safe.raw(' hidden')}>${msg || ''}</div>
      <form id="sl-form" class="sl-form" onsubmit="return doServerLogin(event)" novalidate>
        <label class="o-login-lbl" for="sl-email">Email</label>
        <input id="sl-email" name="email" class="finp" type="email" autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="200" aria-describedby="sl-err" required>
        <label class="o-login-lbl sl-gap" for="sl-pass">Password</label>
        <div class="sl-pw">
          <input id="sl-pass" name="password" class="finp" type="password" autocomplete="current-password" maxlength="200" aria-describedby="sl-err sl-caps" onkeydown="slCaps(event)" onkeyup="slCaps(event)" required>
          <button type="button" id="sl-toggle" class="sl-eye" aria-label="Show password" aria-pressed="false" onclick="slTogglePw()">Show</button>
        </div>
        <div id="sl-caps" class="sl-caps" hidden>Caps Lock is on.</div>
        <div id="sl-err" class="sl-err" role="alert" hidden></div>
        <button type="submit" id="sl-submit" class="bA sl-go">Sign in</button>
        <div class="sl-foot"><a href="#" class="sl-link" onclick="return slForgot(event)">Forgot password?</a></div>
      </form>
      <div class="o-login-foot">Powered by <b>MY SOLAR</b></div>
    </div>`;
    try { document.body.classList.add('o-login-open'); } catch (e) { /* ignore */ }
    setTimeout(function () { var e = $('sl-email'); if (e && e.focus) e.focus(); }, 30);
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
  function slTogglePw() {
    var p = $('sl-pass'), b = $('sl-toggle'); if (!p || !b) return;
    var show = p.type === 'password';
    p.type = show ? 'text' : 'password';
    b.textContent = show ? 'Hide' : 'Show';
    b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    b.setAttribute('aria-pressed', show ? 'true' : 'false');
  }
  function slForgot(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    slErr('To reset your password, ask your administrator (Users > Reset password). The same password is used for MySolar 360.');
    return false;
  }
  function doServerLogin(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    var email = (($('sl-email') || {}).value || '').trim();
    var pw = ($('sl-pass') || {}).value || '';
    slErr('');
    if (!email || email.indexOf('@') < 1) { slErr('Enter your email address.'); var f = $('sl-email'); if (f && f.focus) f.focus(); return false; }
    if (!pw) { slErr('Enter your password.'); var g = $('sl-pass'); if (g && g.focus) g.focus(); return false; }
    var btn = $('sl-submit');
    Store.guard(btn || 'sl-submit', function () {
      if (btn) btn.textContent = 'Signing in...';
      return Store.login(email, pw).then(function () {
        var pf = $('sl-pass'); if (pf) pf.value = '';                   /* the password is not kept in the page */
        return Store.bootstrap({ quiet: true });
      }).then(enterServerSession).then(function () {
        var ls = $('login-screen'); if (ls) ls.style.display = 'none';
        try { document.body.classList.remove('o-login-open'); } catch (e) { /* ignore */ }
      });
    }).catch(function (e) {
      var pf = $('sl-pass'); if (pf) pf.value = '';
      if (btn) btn.textContent = 'Sign in';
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
    showServerLogin('Your session ended. Sign in again to continue.' + (kept ? ' Your unsaved estimate was kept as a draft.' : ''), 'warn');
  }
  function serverSignOut() {
    try { Store.logout(); } catch (e) { /* the session is cleared locally either way */ }
  }

  /* ── change password (user menu) ────────────────────────────────── */
  function openChangePassword() {
    if (!serverMode() || !CURRENT_USER) return;
    openMo('cp-mo', 'Change password',
      '<div class="mo-field-group">'
      + '<div class="mo-field-row"><span class="mo-field-lbl req">Current password</span><div class="mo-field-val"><input id="cp-cur" class="finp" type="password" autocomplete="current-password" maxlength="200"></div></div>'
      + '<div class="mo-field-row"><span class="mo-field-lbl req">New password</span><div class="mo-field-val"><input id="cp-new" class="finp" type="password" autocomplete="new-password" maxlength="200" placeholder="At least 8 characters"></div></div>'
      + '<div class="mo-field-row"><span class="mo-field-lbl req">Repeat new password</span><div class="mo-field-val"><input id="cp-new2" class="finp" type="password" autocomplete="new-password" maxlength="200"></div></div>'
      + '</div><div id="cp-err" class="sl-err" role="alert" hidden></div>'
      + '<div class="notice" style="margin-top:10px">This is the same password you use for MySolar 360: changing it here changes it there too.</div>',
      function () { saveChangePassword(); });
  }
  function cpErr(text) { var e = $('cp-err'); if (!e) { toast(text, 'warning'); return; } e.textContent = text || ''; if (text) e.removeAttribute('hidden'); else e.setAttribute('hidden', ''); }
  function saveChangePassword() {
    var cur = ($('cp-cur') || {}).value || '', nw = ($('cp-new') || {}).value || '', nw2 = ($('cp-new2') || {}).value || '';
    cpErr('');
    if (!cur) return cpErr('Enter your current password.');
    if (nw.length < 8) return cpErr('The new password must be at least 8 characters.');
    if (nw !== nw2) return cpErr('The two new passwords do not match.');
    if (nw === cur) return cpErr('The new password must be different from the current one.');
    Store.guard('change-password', function () {
      return Store.changePassword(cur, nw).then(function () {
        ['cp-cur', 'cp-new', 'cp-new2'].forEach(function (id) { var f = $(id); if (f) f.value = ''; });
        closeMo(); toast('Password changed.', 'success');
      });
    }).catch(function (e) {
      if (e && e.status === 401) {
        /* wrong current password, or the session ended: ask the server which */
        Store.me().then(function (p) { if (!p) { Store.clearSession(); onSessionExpired(); } else cpErr('The current password is not correct.'); }, function () { cpErr(Store.messageFor(e)); });
        return;
      }
      cpErr((e && e.fields && e.fields.new_password) || Store.messageFor(e));
    });
  }

  /* ── company switch through the server ───────────────────────────── */
  function serverSwitchCompany(cid) {
    if (typeof closeCompanyDropdown === 'function') closeCompanyDropdown();
    return Store.guard('switch-company', function () {
      return Store.switchCompany(cid).then(function () { _doSwitchCompany(cid); });
    }).catch(function (e) { if (e && !e.toasted) toast(Store.messageFor(e), 'error'); });
  }

  /* ── Users (read-only until the users step) ──────────────────────── */
  function serverUsersPage() {
    Store.list('users').then(function (r) {
      var el = $('srv-users'); if (!el || PAGE !== 'users') return;
      var rows = r.rows.map(function (u) {
        var cos = (u.companies || []).map(function (cid) { var c = COMPANIES.find(function (x) { return x.id === String(cid); }); return c ? c.name : String(cid); });
        return Safe.html`<tr><td><div class="fw7">${u.full_name || u.email}</div><div class="tx-xs tx-m">${u.email}</div></td>
          <td><span class="badge">${SafeUI.role(u.role)}</span></td><td class="tx-sm ph-hide">${cos.join(', ')}</td>
          <td class="td-c">${u.is_active ? 'Active' : 'Deactivated'}</td></tr>`;
      });
      el.innerHTML = Safe.html`<div class="tbl-scroll"><table class="mod-table compact"><thead><tr><th scope="col">Name</th><th scope="col" style="width:110px">Role</th><th scope="col" class="ph-hide">Companies</th><th scope="col" style="width:110px" class="td-c">Status</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    }, function () {
      var el = $('srv-users'); if (el) el.textContent = 'The user list could not be loaded.';
    });
    return '<div class="mod-wrap"><div class="flex ic jb mb3"><div><div class="pgt">User Management</div><div class="pgt-sub">Users are kept on the server</div></div></div>'
      + '<div class="card" id="srv-users" style="overflow:hidden"><div class="p4 tx-m">Loading...</div></div>'
      + '<div class="notice" style="margin-top:10px">Adding users, roles and passwords is done in the next step of the rollout. This list is read only.</div></div>';
  }

  window.wireServerSession = wireServerSession; window.serverBoot = serverBoot; window.bootRetry = bootRetry; window.showBootScreen = showBootScreen; window.hideBootScreen = hideBootScreen;
  window.enterServerSession = enterServerSession; window.showServerLogin = showServerLogin; window.doServerLogin = doServerLogin;
  window.slCaps = slCaps; window.slTogglePw = slTogglePw; window.slForgot = slForgot;
  window.onSessionExpired = onSessionExpired; window.serverSignOut = serverSignOut;
  window.openChangePassword = openChangePassword; window.saveChangePassword = saveChangePassword;
  window.serverSwitchCompany = serverSwitchCompany; window.serverUsersPage = serverUsersPage;
})(typeof window !== 'undefined' ? window : this);
