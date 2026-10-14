/* ═══════════════════════════════════════════════════════════════════
   ODOO 19 SHELL — home menu, navbar menus, breadcrumbs, notifications
   Loaded after the Box Estimator engine; wraps a few globals safely.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ── App icons (Odoo-style flat shapes, 64×64) ── */
  var P = '#985184', T = '#1AD3BB', D = '#01666B', O = '#FBB130', R = '#F06050', B = '#4B8BEA';
  function svg(inner) { return '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + inner + '</svg>'; }
  var SOLAR = '<circle cx="23" cy="21" r="12" fill="' + O + '"/>' +
    '<path d="M18 58 26 36H60L52 58Z" fill="' + D + '"/>' +
    '<path d="M26 36H37.3L29.3 58H18Z" fill="' + T + '"/><path d="M48.7 36H60L52 58H40.7Z" fill="' + T + '" opacity=".75"/>' +
    '<path d="M37.3 36 29.3 58M48.7 36 40.7 58M22 47H56" stroke="#fff" stroke-width="1.6" opacity=".85"/>';
  var ICONS = {
    dash: svg('<rect x="8" y="30" width="13" height="26" rx="3" fill="' + O + '"/><rect x="25.5" y="17" width="13" height="39" rx="3" fill="' + P + '"/><rect x="43" y="7" width="13" height="49" rx="3" fill="' + T + '"/>'),
    build: svg(SOLAR),
    quotes: svg('<path d="M16 6h22l12 12v38a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="' + P + '"/><path d="M38 6v10a2 2 0 0 0 2 2h10z" fill="#C9A0BE"/><rect x="21" y="28" width="22" height="4" rx="2" fill="#fff" opacity=".9"/><rect x="21" y="37" width="22" height="4" rx="2" fill="#fff" opacity=".65"/><rect x="21" y="46" width="13" height="4" rx="2" fill="' + O + '"/>'),
    customers: svg('<circle cx="42" cy="19" r="9" fill="' + T + '"/><path d="M27 52c0-9 7-15 15-15s15 6 15 15z" fill="' + T + '"/><circle cx="24" cy="24" r="10" fill="' + P + '"/><path d="M7 58c0-10 7.6-17 17-17s17 7 17 17z" fill="' + P + '"/>'),
    invoices: svg('<path d="M12 6h34v52l-5.7-4-5.6 4-5.7-4-5.6 4-5.7-4L12 58z" fill="' + R + '"/><rect x="18" y="16" width="22" height="4" rx="2" fill="#fff"/><rect x="18" y="25" width="16" height="4" rx="2" fill="#fff" opacity=".75"/><circle cx="47" cy="44" r="12" fill="' + O + '"/><path d="M42.5 40h9M42.5 44h9M46 40c3 0 3 8-1 8l5 5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'),
    purchase: svg('<path d="M22 26v-8a10 10 0 0 1 20 0v8" fill="none" stroke="' + D + '" stroke-width="5" stroke-linecap="round"/><path d="M10 22h44l-4 34a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3z" fill="' + P + '"/><path d="M10 22h44l-1.2 9H11.2z" fill="#000" opacity=".12"/>'),
    price: svg('<rect x="8" y="8" width="22" height="22" rx="4" fill="' + T + '"/><rect x="34" y="8" width="22" height="22" rx="4" fill="' + P + '"/><rect x="8" y="34" width="22" height="22" rx="4" fill="' + O + '"/><rect x="34" y="34" width="22" height="22" rx="4" fill="' + D + '"/>'),
    masters: svg('<path d="M32 6 56 18 32 30 8 18z" fill="' + T + '"/><path d="M8 18 32 30v28L8 46z" fill="' + D + '"/><path d="M56 18 32 30v28l24-12z" fill="#12A594"/>'),
    pricelist: svg('<path d="M18 6h17l23 23-6 6-23-23H18z" fill="' + R + '"/><path d="M8 13a3 3 0 0 1 3-3h19l25 25-21 21L8 32z" fill="' + O + '"/><circle cx="19" cy="21" r="4.5" fill="#fff"/>'),
    activity: svg('<circle cx="32" cy="32" r="25" fill="' + T + '"/><path d="M32 17v16l10 6" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="14" r="8" fill="' + R + '"/>'),
    users: svg('<circle cx="30" cy="20" r="12" fill="' + B + '"/><path d="M8 58c0-12 10-20 22-20s22 8 22 20z" fill="' + B + '"/><circle cx="48" cy="44" r="11" fill="' + O + '"/><path d="M43.5 44l3.2 3.2 5.6-6.4" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'),
    companies: svg('<rect x="9" y="12" width="27" height="46" rx="2.5" fill="' + D + '"/><rect x="36" y="27" width="19" height="31" rx="2.5" fill="' + T + '"/><g fill="#fff" opacity=".85"><rect x="15" y="19" width="5" height="5" rx="1"/><rect x="25" y="19" width="5" height="5" rx="1"/><rect x="15" y="30" width="5" height="5" rx="1"/><rect x="25" y="30" width="5" height="5" rx="1"/><rect x="15" y="41" width="5" height="5" rx="1"/><rect x="25" y="41" width="5" height="5" rx="1"/><rect x="42" y="34" width="7" height="4" rx="1"/><rect x="42" y="43" width="7" height="4" rx="1"/></g>'),
    profile: svg('<rect x="6" y="13" width="52" height="38" rx="5" fill="' + P + '"/><circle cx="22" cy="29" r="6.5" fill="' + O + '"/><path d="M12.5 44c0-5.5 4.2-8.5 9.5-8.5s9.5 3 9.5 8.5z" fill="' + O + '"/><rect x="36" y="25" width="16" height="4" rx="2" fill="#fff"/><rect x="36" y="34" width="11" height="4" rx="2" fill="#fff" opacity=".7"/>'),
    settings: svg('<circle cx="32" cy="32" r="21" fill="none" stroke="' + P + '" stroke-width="9" stroke-dasharray="6.6 4.4"/><circle cx="32" cy="32" r="17" fill="' + P + '"/><circle cx="32" cy="32" r="7.5" fill="' + O + '"/>'),
    help: svg('<path d="M8 12a4 4 0 0 1 4-4h16l4 4 4-4h16a4 4 0 0 1 4 4v38H36l-4 4-4-4H8z" fill="' + D + '"/><path d="M32 12v40" stroke="#fff" stroke-width="2" opacity=".5"/><rect x="14" y="18" width="12" height="3.5" rx="1.75" fill="#fff" opacity=".85"/><rect x="14" y="26" width="10" height="3.5" rx="1.75" fill="#fff" opacity=".6"/><rect x="38" y="18" width="12" height="3.5" rx="1.75" fill="' + O + '"/><rect x="38" y="26" width="9" height="3.5" rx="1.75" fill="#fff" opacity=".6"/>')
  };
  window.O_SOLAR_MARK = svg(SOLAR);

  var APPS = [
    { id: 'dash',      name: 'Dashboard',       run: function () { go('dash'); } },
    { id: 'build',     name: 'New Estimate',    run: function () { newQuote(); } },
    { id: 'quotes',    name: 'Quotations',      run: function () { go('quotes'); } },
    { id: 'customers', name: 'Customers',       run: function () { go('customers'); } },
    { id: 'invoices',  name: 'Invoicing',       run: function () { go('invoices'); } },
    { id: 'purchase',  name: 'Purchase',        run: function () { go('purchase'); } },
    { id: 'price',     name: 'Price Matrix',    run: function () { go('price'); } },
    { id: 'masters',   name: 'Products & BOMs', run: function () { go('masters'); } },
    { id: 'pricelist', name: 'Price List',      run: function () { go('pricelist'); } },
    { id: 'activity',  name: 'Activity Log',    run: function () { if (typeof showActivityLog === 'function') showActivityLog(); } },
    { id: 'users',     name: 'Users',           run: function () { go('users'); } },
    { id: 'companies', name: 'Companies',       run: function () { go('companies'); } },
    { id: 'profile',   name: 'Company Profile', run: function () { go('profile'); } },
    { id: 'settings',  name: 'Settings',        run: function () { go('settings'); } },
    { id: 'help',      name: 'Documentation',   run: function () { if (typeof showHowTo === 'function') showHowTo(); } }
  ];

  function $(id) { return document.getElementById(id); }
  function escH(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ── HOME MENU ── */
  var homeQ = '', homeIdx = 0, homeList = APPS;
  function renderApps() {
    var box = $('o-apps'); if (!box) return;
    var q = homeQ.trim().toLowerCase();
    homeList = APPS.filter(function (a) { return !q || a.name.toLowerCase().indexOf(q) >= 0; });
    if (homeIdx >= homeList.length) homeIdx = 0;
    box.innerHTML = homeList.length ? homeList.map(function (a, i) {
      return '<a class="o-app' + (q && i === homeIdx ? ' kb' : '') + '" role="listitem" tabindex="0" data-app="' + a.id + '">' +
        '<div class="o-app-ico">' + (ICONS[a.id] || ICONS.masters) + '</div>' +
        '<div class="o-app-name">' + escH(a.name) + '</div></a>';
    }).join('') : '<div class="o-apps-empty">No app matches “' + escH(homeQ) + '”</div>';
  }
  function launch(id) {
    var a = APPS.filter(function (x) { return x.id === id; })[0]; if (!a) return;
    window._oMenuNav = true;
    oCloseHome();
    try { a.run(); } finally { window._oMenuNav = false; }
  }
  function buildHome() {
    var home = $('o-home'); if (!home || home.dataset.ready) return;
    home.dataset.ready = '1';
    home.setAttribute('role', 'dialog'); home.setAttribute('aria-label', 'Apps');
    home.innerHTML = '<div class="o-home-inner">' +
      '<div class="o-home-search"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="8.5" cy="8.5" r="5.5"/><path d="M13 13l4.5 4.5" stroke-linecap="round"/></svg>' +
      '<input id="o-home-q" type="text" placeholder="Search apps…" autocomplete="off" spellcheck="false" aria-label="Search apps"></div>' +
      '<div class="o-apps" id="o-apps" role="list"></div></div>';
    renderApps();
    home.addEventListener('click', function (e) {
      var a = e.target.closest('.o-app'); if (a) launch(a.dataset.app);
    });
    home.addEventListener('keydown', function (e) {
      var a = e.target.closest && e.target.closest('.o-app');
      if (a && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); launch(a.dataset.app); }
    });
    var inp = $('o-home-q');
    inp.addEventListener('input', function () { homeQ = inp.value; homeIdx = 0; renderApps(); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && homeList[homeIdx]) { e.preventDefault(); launch(homeList[homeIdx].id); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { if (homeQ) { e.preventDefault(); homeIdx = Math.min(homeList.length - 1, homeIdx + 1); renderApps(); } }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { if (homeQ) { e.preventDefault(); homeIdx = Math.max(0, homeIdx - 1); renderApps(); } }
    });
  }
  window.oOpenHome = function () {
    buildHome(); closeMenus();
    document.body.classList.add('o-home-open');
    var t = $('o-home-toggle'); if (t) { t.setAttribute('aria-expanded', 'true'); t.title = 'Back to app'; }
    var inp = $('o-home-q'); if (inp) { inp.value = ''; homeQ = ''; renderApps(); setTimeout(function () { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } }, 30); }
  };
  window.oCloseHome = function () {
    document.body.classList.remove('o-home-open');
    var t = $('o-home-toggle'); if (t) { t.setAttribute('aria-expanded', 'false'); t.title = 'Home menu'; }
  };
  window.oToggleHome = function () { document.body.classList.contains('o-home-open') ? oCloseHome() : oOpenHome(); };

  /* ── NAVBAR MENUS ── */
  function closeMenus(except) {
    document.querySelectorAll('.o-menu-item.open').forEach(function (m) {
      if (m !== except) { m.classList.remove('open'); var b = m.querySelector('.o-menu-btn'); if (b) b.setAttribute('aria-expanded', 'false'); }
    });
  }
  function initMenus() {
    var menu = $('o-menu'); if (!menu) return;
    menu.querySelectorAll('.o-menu-btn[data-dd]').forEach(function (btn) {
      btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false');
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var item = btn.parentNode, open = !item.classList.contains('open');
        closeMenus(item); item.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open));
        if (open) { var f = item.querySelector('.o-dd-item'); if (f && e.detail === 0) f.focus(); }
      });
      btn.parentNode.addEventListener('mouseenter', function () {
        if (menu.querySelector('.o-menu-item.open') && !btn.parentNode.classList.contains('open')) {
          closeMenus(btn.parentNode); btn.parentNode.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
        }
      });
    });
    menu.addEventListener('keydown', function (e) {
      var item = e.target.closest('.o-menu-item.open'); if (!item) return;
      var links = Array.prototype.slice.call(item.querySelectorAll('.o-dd-item')), i = links.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); (links[i + 1] || links[0]).focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); (links[i - 1] || links[links.length - 1]).focus(); }
      else if (e.key === 'Escape') { closeMenus(); var b = item.querySelector('.o-menu-btn'); if (b) b.focus(); }
    });
    menu.addEventListener('click', function (e) { if (e.target.closest('.o-dd-item')) closeMenus(); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.o-menu')) closeMenus(); });
  }
  /* menu / drawer / home clicks start a fresh breadcrumb (Odoo action reset) */
  ['o-menu', 'side'].forEach(function (id) {
    var el = $(id); if (!el) return;
    el.addEventListener('click', function (e) {
      if (e.target.closest('.o-dd-item, .o-menu-btn:not([data-dd]), .ni')) {
        window._oMenuNav = true; setTimeout(function () { window._oMenuNav = false; }, 0);
      }
    }, true);
  });

  /* ── ACTIVE STATE + BREADCRUMB SYNC (wrap go) ── */
  function pageLabel(pg) {
    try { if (typeof META !== 'undefined' && META[pg]) return META[pg][0]; } catch (e) {}
    var map = { users: 'Users', companies: 'Companies' };
    return map[pg] || (pg ? pg.charAt(0).toUpperCase() + pg.slice(1) : '');
  }
  function syncShell(pg) {
    document.querySelectorAll('.o-menu-item[data-pages]').forEach(function (m) {
      m.classList.toggle('active', (' ' + m.dataset.pages + ' ').indexOf(' ' + pg + ' ') >= 0);
    });
    document.querySelectorAll('.o-dd-item[data-page]').forEach(function (it) { it.classList.toggle('active', it.dataset.page === pg); });
    var side = $('side'); if (side && side.classList.contains('nav-open')) {
      side.classList.remove('nav-open'); var ov = $('nav-overlay'); if (ov) ov.style.display = 'none';
      var nt = $('nav-toggle'); if (nt) nt.setAttribute('aria-expanded', 'false');
    }
    oCloseHome(); closeMenus();
    var t = $('tbt'); if (t && !t.textContent) t.textContent = pageLabel(pg);
    document.title = (t && t.textContent ? t.textContent : pageLabel(pg)) + ' — Box Estimator';
  }
  if (typeof window.go === 'function') {
    var _go = window.go;
    window.go = function (pg) {
      var fresh = !!window._oMenuNav;
      var r = _go.apply(this, arguments);
      try {
        if (fresh && typeof _bcHistory !== 'undefined') {
          _bcHistory.length = 0; _bcHistory.push({ page: pg, label: pageLabel(pg) });
          window._bcRender();
        }
        if (typeof _bcHistory !== 'undefined' && typeof _bcPush === 'function') {
          var last = _bcHistory[_bcHistory.length - 1];
          if (!last || last.page !== pg) _bcPush(pg, pageLabel(pg));
        }
        var cnt = $('cnt');
        if (cnt && cnt.firstElementChild && !(cnt.children.length === 1 && cnt.firstElementChild.classList.contains('fin'))) {
          var wrap = document.createElement('div'); wrap.className = 'fin';
          while (cnt.firstChild) wrap.appendChild(cnt.firstChild);
          cnt.appendChild(wrap);
        }
        syncShell(pg);
      } catch (e) { if (window.console) console.warn('[odoo-shell]', e); }
      return r;
    };
  }
  /* Odoo breadcrumb: previous levels as links, current level is the title */
  window._bcRender = function () {
    var el = $('breadcrumb'); if (!el || typeof _bcHistory === 'undefined') return;
    var prev = _bcHistory.slice(0, -1).slice(-2);
    if (!prev.length) { el.style.display = 'none'; el.innerHTML = ''; return; }
    el.style.display = 'inline-flex';
    el.innerHTML = prev.map(function (h) {
      return '<span class="breadcrumb-item" role="link" tabindex="0" onclick="go(\'' + h.page + '\')" onkeydown="if(event.key===\'Enter\')go(\'' + h.page + '\')">' + escH(h.label) + '</span><span class="breadcrumb-sep">/</span>';
    }).join('');
  };

  /* ── NOTIFICATIONS (replaces toastEMS) ── */
  var NC = { success: 'var(--ok)', error: 'var(--err)', warning: 'var(--warn)', info: 'var(--info)' };
  var NI = {
    success: '<path d="M5 10.5l3.2 3.2L15 7" stroke-linecap="round" stroke-linejoin="round"/>',
    error: '<path d="M6 6l8 8M14 6l-8 8" stroke-linecap="round"/>',
    warning: '<path d="M10 4v7M10 14.5v.5" stroke-linecap="round"/>',
    info: '<path d="M10 9v6M10 5.5v.5" stroke-linecap="round"/>'
  };
  window.toastEMS = function (msg, type, dur) {
    var box = $('toast-container'); if (!box) return;
    type = NC[type] ? type : 'success';
    var text = String(msg == null ? '' : msg).replace(/^\s+/, '');
    if (!text) return;
    while (box.children.length >= 4) box.removeChild(box.firstChild);
    var el = document.createElement('div');
    el.className = 'o-notif'; el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.style.setProperty('--nc', NC[type]);
    el.innerHTML = '<svg class="o-notif-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="8.2" stroke-width="1.6"/>' + NI[type] + '</svg>' +
      '<div class="o-notif-msg"></div><button class="o-notif-x" aria-label="Close">×</button>';
    el.querySelector('.o-notif-msg').textContent = text;
    var gone = false;
    function close() { if (gone) return; gone = true; el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 200); }
    el.addEventListener('click', close);
    box.appendChild(el);
    setTimeout(close, Math.max(1800, dur || 3200));
  };

  /* ── USER MENU ── */
  var _tum = window.toggleUserMenu;
  window.toggleUserMenu = function () {
    var m = $('user-menu');
    if (m) {
      var u = (typeof CURRENT_USER !== 'undefined' && CURRENT_USER) || {};
      var ini = (u.name || '?').split(' ').map(function (w) { return w[0]; }).join('').toUpperCase().slice(0, 2);
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      m.innerHTML =
        '<div class="um-head"><div class="hd-user-avatar" style="background:' + escH(u.color || 'var(--A)') + '">' + escH(ini) + '</div>' +
        '<div><div class="um-name">' + escH(u.name || 'User') + '</div><div class="um-role">' + escH(u.role || '') + '</div></div></div>' +
        '<div class="dd-item" onclick="showHowTo()">Documentation</div>' +
        '<div class="dd-item" onclick="showKeyboardShortcuts()">Shortcuts</div>' +
        '<div class="dd-item" onclick="openCmdPal()">Command palette</div>' +
        '<div class="dd-sep"></div>' +
        '<div class="dd-item" onclick="go(\'profile\')">My company</div>' +
        '<div class="dd-item" onclick="go(\'settings\')">Preferences</div>' +
        '<div class="dd-item" onclick="toggleDarkMode()">' + (dark ? 'Light mode' : 'Dark mode') + '</div>' +
        '<div class="dd-sep"></div>' +
        '<div class="dd-item" onclick="userLogout()">Log out</div>';
    }
    if (typeof _tum === 'function') _tum.apply(this, arguments);
  };

  /* ── BOOKMARK (favorite current page) ── */
  window.oToggleBookmark = function () {
    if (typeof toggleBookmark !== 'function' || typeof PAGE === 'undefined') return;
    toggleBookmark(PAGE, pageLabel(PAGE), '');
  };

  /* ── LOGIN: selected account highlight + open home menu after login ── */
  var _slu = window.selectLoginUser;
  if (typeof _slu === 'function') {
    window.selectLoginUser = function (uid) {
      document.querySelectorAll('.lu-card').forEach(function (c) { c.classList.toggle('sel', c.dataset.uid === uid); });
      return _slu.apply(this, arguments);
    };
  }
  var _cl = window._completeLogin;
  if (typeof _cl === 'function') {
    window._completeLogin = function () {
      window._oMenuNav = true;
      var r;
      try { r = _cl.apply(this, arguments); } finally { window._oMenuNav = false; }
      setTimeout(oOpenHome, 60);
      return r;
    };
  }


  /* ── FIELD NORMALISER: boxed inline-styled inputs → Odoo underline fields ── */
  var SKIP = { checkbox: 1, radio: 1, range: 1, color: 1, file: 1, hidden: 1 };
  function normFields(root) {
    if (!root || !root.querySelectorAll) return;
    var list = root.querySelectorAll('input[style*="border"], select[style*="border"], select[style]');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.dataset.oNorm) continue;
      el.dataset.oNorm = '1';
      if (el.tagName === 'INPUT' && SKIP[(el.type || '').toLowerCase()]) continue;
      if (el.closest('.osb-wrap, .o-home-search, #osearchPanel, .cmd-pal, .iet, .bom-t, .pm-table')) continue;
      var st = el.getAttribute('style') || '';
      if (/border\s*:\s*(1|2|0\.5)[^;]*solid/i.test(st)) {
        ['border', 'border-radius', 'background', 'background-color', 'box-shadow'].forEach(function (p) { el.style.removeProperty(p); });
      }
      if (el.tagName === 'SELECT' && !/(^|;)\s*(width|flex)\s*:/i.test(st)) {
        var par = el.parentElement;
        if (par && getComputedStyle(par).display.indexOf('flex') >= 0) { el.style.width = 'auto'; el.style.minWidth = '130px'; }
      }
    }
  }
  var _nfq = false;
  function queueNorm() { if (_nfq) return; _nfq = true; requestAnimationFrame(function () { _nfq = false; normFields(document.body); }); }
  if (window.MutationObserver) new MutationObserver(queueNorm).observe(document.documentElement, { childList: true, subtree: true });

  /* ── GLOBAL KEYS ── */
  document.addEventListener('keydown', function (e) {
    var homeOpen = document.body.classList.contains('o-home-open');
    if (e.key === 'Escape') {
      if (homeOpen) { oCloseHome(); return; }
      closeMenus();
    }
    if (homeOpen && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      var inp = $('o-home-q'); if (inp && document.activeElement !== inp) inp.focus();
    }
  });

  /* ── INIT ── */
  function init() {
    initMenus(); buildHome(); normFields(document.body);
    var mark = document.querySelectorAll('.o-solar-mark');
    mark.forEach(function (m) { m.innerHTML = window.O_SOLAR_MARK; });
    try { if (typeof PAGE !== 'undefined') syncShell(PAGE); } catch (e) {}
    try { if (typeof _renderBookmarkBar === 'function') _renderBookmarkBar(); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

