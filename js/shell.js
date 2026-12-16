/* ═══════════════════════════════════════════════════════════════════
   ODOO SHELL: home menu, navbar menus, systray dropdowns, breadcrumbs, notifications,
   overlays (dialog, command palette, search, notes) with keyboard + focus handling.
   Loaded after the Box Estimator engine (js/app.js); wraps a few of its globals safely (behaviour only:
   the engine emits the final button markup itself, nothing is converted here any more).
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

/* ── App icons (Odoo-style flat shapes, 64×64) ── */
  var P = 'var(--odoo-chart-6)', T = 'var(--odoo-chart-13)', D = 'var(--odoo-dash-title)', O = 'var(--odoo-warning)', R = 'var(--odoo-chart-9)', B = 'var(--odoo-chart-2)';
  /* inner is this file's own constant icon markup (never data) */
  function svg(inner) { return '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + Safe.raw(inner) + '</svg>'; }
  var SOLAR = '<circle cx="23" cy="21" r="12" fill="' + O + '"/>' +
    '<path d="M18 58 26 36H60L52 58Z" fill="' + D + '"/>' +
    '<path d="M26 36H37.3L29.3 58H18Z" fill="' + T + '"/><path d="M48.7 36H60L52 58H40.7Z" fill="' + T + '" opacity=".75"/>' +
    '<path d="M37.3 36 29.3 58M48.7 36 40.7 58M22 47H56" stroke="var(--odoo-light)" stroke-width="1.6" opacity=".85"/>';
  var ICONS = {
    dash: svg('<rect x="8" y="30" width="13" height="26" rx="3" fill="' + O + '"/><rect x="25.5" y="17" width="13" height="39" rx="3" fill="' + P + '"/><rect x="43" y="7" width="13" height="49" rx="3" fill="' + T + '"/>'),
    build: svg(SOLAR),
    quotes: svg('<path d="M16 6h22l12 12v38a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="' + P + '"/><path d="M38 6v10a2 2 0 0 0 2 2h10z" fill="var(--odoo-primary-border-subtle)"/><rect x="21" y="28" width="22" height="4" rx="2" fill="var(--odoo-light)" opacity=".9"/><rect x="21" y="37" width="22" height="4" rx="2" fill="var(--odoo-light)" opacity=".65"/><rect x="21" y="46" width="13" height="4" rx="2" fill="' + O + '"/>'),
    customers: svg('<circle cx="42" cy="19" r="9" fill="' + T + '"/><path d="M27 52c0-9 7-15 15-15s15 6 15 15z" fill="' + T + '"/><circle cx="24" cy="24" r="10" fill="' + P + '"/><path d="M7 58c0-10 7.6-17 17-17s17 7 17 17z" fill="' + P + '"/>'),
    purchase: svg('<path d="M22 26v-8a10 10 0 0 1 20 0v8" fill="none" stroke="' + D + '" stroke-width="5" stroke-linecap="round"/><path d="M10 22h44l-4 34a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3z" fill="' + P + '"/><path d="M10 22h44l-1.2 9H11.2z" fill="var(--odoo-dark)" opacity=".12"/>'),
    price: svg('<rect x="8" y="8" width="22" height="22" rx="4" fill="' + T + '"/><rect x="34" y="8" width="22" height="22" rx="4" fill="' + P + '"/><rect x="8" y="34" width="22" height="22" rx="4" fill="' + O + '"/><rect x="34" y="34" width="22" height="22" rx="4" fill="' + D + '"/>'),
    masters: svg('<path d="M32 6 56 18 32 30 8 18z" fill="' + T + '"/><path d="M8 18 32 30v28L8 46z" fill="' + D + '"/><path d="M56 18 32 30v28l24-12z" fill="var(--odoo-chart-14)"/>'),
    boms: svg('<rect x="8" y="8" width="48" height="48" rx="7" fill="' + T + '"/><rect x="8" y="8" width="48" height="14" rx="7" fill="' + D + '"/><rect x="15" y="29" width="14" height="20" rx="2.5" fill="var(--odoo-light)"/><rect x="35" y="29" width="14" height="8" rx="2.5" fill="' + O + '"/><rect x="35" y="41" width="14" height="8" rx="2.5" fill="var(--odoo-light)"/>'),
    pricelist: svg('<path d="M18 6h17l23 23-6 6-23-23H18z" fill="' + R + '"/><path d="M8 13a3 3 0 0 1 3-3h19l25 25-21 21L8 32z" fill="' + O + '"/><circle cx="19" cy="21" r="4.5" fill="var(--odoo-light)"/>'),
    activity: svg('<circle cx="32" cy="32" r="25" fill="' + T + '"/><path d="M32 17v16l10 6" stroke="var(--odoo-light)" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="14" r="8" fill="' + R + '"/>'),
    users: svg('<circle cx="30" cy="20" r="12" fill="' + B + '"/><path d="M8 58c0-12 10-20 22-20s22 8 22 20z" fill="' + B + '"/><circle cx="48" cy="44" r="11" fill="' + O + '"/><path d="M43.5 44l3.2 3.2 5.6-6.4" stroke="var(--odoo-light)" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'),
    companies: svg('<rect x="9" y="12" width="27" height="46" rx="2.5" fill="' + D + '"/><rect x="36" y="27" width="19" height="31" rx="2.5" fill="' + T + '"/><g fill="var(--odoo-light)" opacity=".85"><rect x="15" y="19" width="5" height="5" rx="1"/><rect x="25" y="19" width="5" height="5" rx="1"/><rect x="15" y="30" width="5" height="5" rx="1"/><rect x="25" y="30" width="5" height="5" rx="1"/><rect x="15" y="41" width="5" height="5" rx="1"/><rect x="25" y="41" width="5" height="5" rx="1"/><rect x="42" y="34" width="7" height="4" rx="1"/><rect x="42" y="43" width="7" height="4" rx="1"/></g>'),
    profile: svg('<rect x="6" y="13" width="52" height="38" rx="5" fill="' + P + '"/><circle cx="22" cy="29" r="6.5" fill="' + O + '"/><path d="M12.5 44c0-5.5 4.2-8.5 9.5-8.5s9.5 3 9.5 8.5z" fill="' + O + '"/><rect x="36" y="25" width="16" height="4" rx="2" fill="var(--odoo-light)"/><rect x="36" y="34" width="11" height="4" rx="2" fill="var(--odoo-light)" opacity=".7"/>'),
    settings: svg('<circle cx="32" cy="32" r="21" fill="none" stroke="' + P + '" stroke-width="9" stroke-dasharray="6.6 4.4"/><circle cx="32" cy="32" r="17" fill="' + P + '"/><circle cx="32" cy="32" r="7.5" fill="' + O + '"/>'),
    help: svg('<path d="M8 12a4 4 0 0 1 4-4h16l4 4 4-4h16a4 4 0 0 1 4 4v38H36l-4 4-4-4H8z" fill="' + D + '"/><path d="M32 12v40" stroke="var(--odoo-light)" stroke-width="2" opacity=".5"/><rect x="14" y="18" width="12" height="3.5" rx="1.75" fill="var(--odoo-light)" opacity=".85"/><rect x="14" y="26" width="10" height="3.5" rx="1.75" fill="var(--odoo-light)" opacity=".6"/><rect x="38" y="18" width="12" height="3.5" rx="1.75" fill="' + O + '"/><rect x="38" y="26" width="9" height="3.5" rx="1.75" fill="var(--odoo-light)" opacity=".6"/>')
  };
  window.O_SOLAR_MARK = svg(SOLAR);

  ICONS.kits = ICONS.boms;
  var APPS = [
    { id: 'dash',      name: 'Dashboard',       run: function () { go('dash'); } },
    { id: 'build',     name: 'New Quote',       run: function () { newQuote(); } },
    { id: 'quotes',    name: 'Quotes',      run: function () { go('quotes'); } },
    { id: 'customers', name: 'Customers',       run: function () { go('customers'); } },
    { id: 'purchase',  name: 'Product Orders',        run: function () { go('purchase'); } },
    { id: 'masters',   name: 'Master Table', run: function () { openMasterTable(); } },
    { id: 'pricelist', name: 'Product Manager',      run: function () { go('pricelist'); } },
    { id: 'boms',      name: 'BOM Manager',   run: function () { openBomTemplates(); } },
    { id: 'kits',      name: 'Kit Manager',   run: function () { openKitManager(); } },
    { id: 'activity',  name: 'Activity Log',    run: function () { if (typeof showActivityLog === 'function') showActivityLog(); } },
    { id: 'profile',   name: 'Company Profile', run: function () { go('profile'); } },
    { id: 'companies', name: 'Companies',       run: function () { go('companies'); } },
    { id: 'users',     name: 'Users',           run: function () { go('users'); } },
    { id: 'settings',  name: 'Settings',        run: function () { go('settings'); } },
    { id: 'help',      name: 'How to use (short)',   run: function () { if (typeof showHowTo === 'function') showHowTo(); } }
  ];

  function $(id) { return document.getElementById(id); }
  var escH = Safe.esc;   // js/safe.js: HTML text and quoted attribute values. Handler strings use Safe.call / Safe.js, never escH.
  function arr(list) { return Array.prototype.slice.call(list || []); }
  function visible(el) { return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length)); }
  function focusables(root) {
    return arr(root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      .filter(function (el) { return visible(el) && !el.closest('[inert]'); });
  }
  function focusEl(el) { if (!el) return; try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
  var HAS_INERT = 'inert' in HTMLElement.prototype;
  function setInert(el, on) { if (!el) return; if (HAS_INERT) el.inert = !!on; }

  /* last input device: keyboard activation may move focus into a menu, mouse clicks must not */
  var kbd = false;
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') kbd = true; }, true);
  document.addEventListener('pointerdown', function () { kbd = false; }, true);

  /* Tab key stays inside a modal-like element */
  function trapTab(e, root) {
    if (e.key !== 'Tab') return;
    var f = focusables(root); if (!f.length) { e.preventDefault(); return; }
    var first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (!root.contains(a)) { e.preventDefault(); focusEl(first); }
    else if (e.shiftKey && a === first) { e.preventDefault(); focusEl(last); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); focusEl(first); }
  }

  /* (i) info icons are optional (owner 2026-12-03): a switch in the account menu, remembered on this device, On by default */
  var INFO_KEY = 'be_info_icons';
  function infoIconsOn() { try { return localStorage.getItem(INFO_KEY) !== 'off'; } catch (e) { return true; } }
  function applyInfoIcons() { if (document.body && document.body.classList) document.body.classList.toggle('no-info', !infoIconsOn()); }
  window.toggleInfoIcons = function () {
    try { localStorage.setItem(INFO_KEY, infoIconsOn() ? 'off' : 'on'); } catch (e) { /* private window: the switch holds for this page only */ document.body.classList.toggle('no-info'); }
    applyInfoIcons();
    var b = document.getElementById('menuInfo');
    if (b) { var on = infoIconsOn(); b.setAttribute('aria-checked', on ? 'true' : 'false'); var st = document.getElementById('menuInfoState'); if (st) { st.textContent = on ? 'On' : 'Off'; st.className = 'badge ' + (on ? 'badge-primary' : 'badge-secondary'); } }
    if (typeof toast === 'function') toast('Info icons are ' + (infoIconsOn() ? 'on' : 'off') + '.', 2000);
  };
  applyInfoIcons();

  /* ── HOME MENU ── */
  var homeQ = '', homeIdx = 0, homeList = APPS, homeReturn = null;
  /* home cards (owner 2026-12-03): one line saying what the screen is for, and a real count where there is one */
  var APP_DESC = { dash: 'Numbers and recent activity', build: 'Build a new quotation', quotes: 'All quotations and their status', customers: 'Customers and contacts',
    purchase: 'Product orders from won quotes', price: 'Buying prices by brand', masters: 'Brands, products, categories and units', boms: 'Ready box templates', kits: 'Sets of BOMs', pricelist: 'Standard price list to share',
    activity: 'Who did what and when', users: 'People and what they may do', companies: 'Switch and manage companies', profile: 'Details printed on documents',
    settings: 'Defaults, GST, import and backup', help: 'How to use the app' };
  function appCount(id) {
    if (typeof DB === 'undefined' || !DB) return 0;
    var list = { quotes: DB.quotes, customers: DB.customers, purchase: DB.purchases, masters: DB.products, pricelist: DB.pricelists }[id];
    if (id === 'price') return DB.prices ? Object.keys(DB.prices).length : 0;
    return list && list.length ? list.filter(function (x) { return !(x && (x.void || (id === 'quotes' && x.status === 'void'))); }).length : 0;
  }
  function renderWelcome() {
    var w = $('o-welcome'); if (!w) return;
    var who = (typeof CURRENT_USER !== 'undefined' && CURRENT_USER && (CURRENT_USER.name || CURRENT_USER.full_name)) || '';
    var co = (($('hd-company-name') || {}).textContent || '').trim(), day = '';
    try { day = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); } catch (e) { /* ignore */ }
    w.innerHTML = '<h1 class="o-welcome-h">Welcome' + (who ? ', ' + escH(String(who).trim().split(/\s+/)[0]) : '') + '</h1><p class="o-welcome-s">' + escH([co, day].filter(Boolean).join(' · ')) + '</p>';
  }
  function renderApps() {
    renderWelcome();
    var box = $('o-apps'); if (!box) return;
    var q = homeQ.trim().toLowerCase();
    homeList = APPS.filter(function (a) { return (typeof _pageAllowed !== "function" || _pageAllowed(a.id)) && (a.id !== 'activity' || typeof _activityVisible !== 'function' || _activityVisible()) && (!q || a.name.toLowerCase().indexOf(q) >= 0); });
    if (homeIdx >= homeList.length) homeIdx = 0;
    box.innerHTML = homeList.length ? homeList.map(function (a, i) {
      return '<button type="button" class="o_app' + (q && i === homeIdx ? ' kb' : '') + '" data-app="' + escH(a.id) + '">' +
        '<span class="o_app_icon">' + Safe.raw(ICONS[a.id] || ICONS.masters) + '</span>' +   /* constant icon markup */
        '<span class="o_app_text"><span class="o_caption" title="' + escH(a.name) + '">' + escH(a.name) + '</span><span class="o_app_desc">' + escH(APP_DESC[a.id] || '') + '</span></span>' +
        (appCount(a.id) ? '<span class="o_app_count">' + escH(String(appCount(a.id))) + '</span>' : '') + '</button>';
    }).join('') : '<div class="o-apps-empty" role="status">No app matches “' + escH(homeQ) + '”</div>';
  }
  function launch(id) {
    var a = APPS.filter(function (x) { return x.id === id; })[0]; if (!a) return;
    window._oMenuNav = true;
    oCloseHome(true);
    try { a.run(); } finally { window._oMenuNav = false; }
    var cnt = $('cnt');
    if (cnt && !document.querySelector('.mo-ov.on') && !document.querySelector('#qnotes-pan.open')) focusEl(cnt);
  }
  function buildHome() {
    var home = $('o-home'); if (!home || home.dataset.ready) return;
    home.dataset.ready = '1';
    home.setAttribute('role', 'dialog'); home.setAttribute('aria-label', 'Apps');
    home.innerHTML = '<div class="o-home-inner">' + '<div class="o-welcome" id="o-welcome"></div>' +
      '<div class="o_searchview o-home-search"><svg class="o_searchview_icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="M13 13l4.5 4.5" stroke-linecap="round"/></svg>' +
      '<input id="o-home-q" class="o_searchview_input" type="search" placeholder="Search apps…" autocomplete="off" spellcheck="false" aria-label="Search apps"></div>' +
      '<div class="o_apps" id="o-apps" role="group" aria-label="Apps"></div></div>';
    renderApps();
    home.addEventListener('click', function (e) {
      var a = e.target.closest('.o_app'); if (a) launch(a.dataset.app);
    });
    var inp = $('o-home-q');
    inp.addEventListener('input', function () { homeQ = inp.value; homeIdx = 0; renderApps(); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && homeList[homeIdx]) { e.preventDefault(); launch(homeList[homeIdx].id); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); if (homeQ) { homeIdx = Math.min(homeList.length - 1, homeIdx + 1); renderApps(); } else { var f = home.querySelector('.o_app'); if (f) focusEl(f); } }
      else if ((e.key === 'ArrowLeft' || e.key === 'ArrowUp') && homeQ) { e.preventDefault(); homeIdx = Math.max(0, homeIdx - 1); renderApps(); }
    });
    /* arrow keys move between tiles (6 per row on desktop) */
    home.addEventListener('keydown', function (e) {
      var tile = e.target.closest && e.target.closest('.o_app'); if (!tile) return;
      var tiles = arr(home.querySelectorAll('.o_app')), i = tiles.indexOf(tile), cols = 1;
      if (tiles.length > 1) { var y0 = tiles[0].offsetTop; cols = Math.max(1, tiles.filter(function (t) { return t.offsetTop === y0; }).length); }
      var next = -1;
      if (e.key === 'ArrowRight') next = i + 1; else if (e.key === 'ArrowLeft') next = i - 1;
      else if (e.key === 'ArrowDown') next = i + cols; else if (e.key === 'ArrowUp') next = i - cols;
      else if (e.key === 'Home') next = 0; else if (e.key === 'End') next = tiles.length - 1;
      if (next < 0 && e.key === 'ArrowUp') { e.preventDefault(); focusEl(inp); return; }
      if (next >= 0 && next < tiles.length) { e.preventDefault(); focusEl(tiles[next]); }
    });
  }
  /* what the open home screen puts behind it: the page and the menu bar. The right side of the bar (search, history, help, company switch, user menu) stays usable:
     the company and the account can be changed from the home screen. */
  function homeBackground() { return [document.querySelector('.lay'), $('o-menu'), document.querySelector('.o-brand')]; }
  window.oOpenHome = function () {
    buildHome(); closeMenus(); closeSystray(); closeNavMore();
    if (!document.body.classList.contains('o-home-open')) homeReturn = document.activeElement;
    document.body.classList.add('o-home-open');
    homeBackground().forEach(function (el) { setInert(el, true); });
    var t = $('o-home-toggle'); if (t) { t.setAttribute('aria-expanded', 'true'); t.title = 'Back to app'; }
    var inp = $('o-home-q'); if (inp) { inp.value = ''; homeQ = ''; renderApps(); setTimeout(function () { focusEl(inp); }, 30); }
  };
  window.oCloseHome = function (noFocus) {
    var was = document.body.classList.contains('o-home-open');
    document.body.classList.remove('o-home-open');
    homeBackground().forEach(function (el) { setInert(el, false); });
    var t = $('o-home-toggle'); if (t) { t.setAttribute('aria-expanded', 'false'); t.title = 'Home menu'; }
    if (was && noFocus !== true) { var r = homeReturn && homeReturn !== document.body && document.contains(homeReturn) && visible(homeReturn) ? homeReturn : t; focusEl(r); }
    homeReturn = null;
  };
  window.oToggleHome = function () { document.body.classList.contains('o-home-open') ? oCloseHome() : oOpenHome(); };
  /* focus trap: the navbar toggle + everything inside the home screen + the right side of the bar (company, account) */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab' || !document.body.classList.contains('o-home-open')) return;
    var home = $('o-home'), t = $('o-home-toggle');
    var list = [t].concat(focusables(home), focusables(document.querySelector('.hd-actions'))).filter(Boolean), a = document.activeElement, i = list.indexOf(a);
    e.preventDefault();
    var n = i < 0 ? 0 : (i + (e.shiftKey ? -1 : 1) + list.length) % list.length;
    focusEl(list[n]);
  });

  /* ── NAVBAR MENUS (disclosure buttons + role=menu panels) ── */
  function menuItems(item) { return arr(item.querySelectorAll('.dropdown-item')); }
  function closeMenus(except) {
    arr(document.querySelectorAll('.dropdown.open')).forEach(function (m) {
      if (m !== except) { m.classList.remove('open'); var b = m.querySelector('.o_nav_entry'); if (b) b.setAttribute('aria-expanded', 'false'); }
    });
  }
  function openMenu(item, focusFirst) {
    var btn = item.querySelector('.o_nav_entry[data-dd]'); if (!btn) return;
    closeMenus(item); closeSystray();
    item.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
    if (focusFirst) { var f = menuItems(item)[0]; if (f) focusEl(f); }
  }
  function initMenus() {
    var menu = $('o-menu'); if (!menu) return;
    var tops = arr(menu.querySelectorAll('.o_nav_entry'));
    menu.querySelectorAll('.o_nav_entry[data-dd]').forEach(function (btn) {
      btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false');
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var item = btn.parentNode;
        if (item.classList.contains('open')) { closeMenus(); btn.setAttribute('aria-expanded', 'false'); }
        else openMenu(item, e.detail === 0 || kbd);
      });
      /* hover opens a neighbouring menu only for a mouse and only while another menu is open */
      btn.parentNode.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        if (menu.querySelector('.dropdown.open') && !btn.parentNode.classList.contains('open')) openMenu(btn.parentNode, false);
      });
    });
    tops.forEach(function (b) {
      b.addEventListener('keydown', function (e) {
        var i = tops.indexOf(b), item = b.parentNode, dd = b.hasAttribute('data-dd');
        if (e.key === 'ArrowDown' && dd) { e.preventDefault(); openMenu(item, true); }
        else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault(); var n = tops[(i + (e.key === 'ArrowRight' ? 1 : -1) + tops.length) % tops.length];
          var wasOpen = item.classList.contains('open'); focusEl(n);
          if (wasOpen && n.hasAttribute('data-dd')) openMenu(n.parentNode, false);
        }
        else if (e.key === 'Home') { e.preventDefault(); focusEl(tops[0]); }
        else if (e.key === 'End') { e.preventDefault(); focusEl(tops[tops.length - 1]); }
      });
    });
    menu.addEventListener('keydown', function (e) {
      var item = e.target.closest('.dropdown.open'); if (!item || !e.target.closest('.dropdown-menu')) return;
      var links = menuItems(item), i = links.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); focusEl(links[(i + 1) % links.length]); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); focusEl(links[(i - 1 + links.length) % links.length]); }
      else if (e.key === 'Home') { e.preventDefault(); focusEl(links[0]); }
      else if (e.key === 'End') { e.preventDefault(); focusEl(links[links.length - 1]); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenus(); focusEl(item.querySelector('.o_nav_entry')); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault(); var b = item.querySelector('.o_nav_entry'), j = tops.indexOf(b);
        var n = tops[(j + (e.key === 'ArrowRight' ? 1 : -1) + tops.length) % tops.length];
        if (n.hasAttribute('data-dd')) openMenu(n.parentNode, true); else { closeMenus(); focusEl(n); }
      }
    });
    /* close when focus leaves the open menu (Tab away) */
    menu.addEventListener('focusout', function (e) {
      var item = e.target.closest && e.target.closest('.dropdown.open');
      if (item && e.relatedTarget && !item.contains(e.relatedTarget)) { item.classList.remove('open'); var b = item.querySelector('.o_nav_entry'); if (b) b.setAttribute('aria-expanded', 'false'); }
    });
    menu.addEventListener('click', function (e) { if (e.target.closest('.dropdown-item')) closeMenus(); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.o-menu')) closeMenus(); });
  }
  /* menu / drawer / home clicks start a fresh breadcrumb (Odoo action reset) */
  ['o-menu', 'side'].forEach(function (id) {
    var el = $(id); if (!el) return;
    el.addEventListener('click', function (e) {
      if (e.target.closest('#o-menu .dropdown-item, .o_nav_entry:not([data-dd]), .ni')) {
        window._oMenuNav = true; setTimeout(function () { window._oMenuNav = false; }, 0);
      }
    }, true);
  });

  /* ── SYSTRAY DROPDOWNS (help, recent, company, user): keys, focus-out, aria-expanded ── */
  var SYS = [
    { menu: 'help-menu', btn: 'sftr-help-btn' },
    { menu: 'recent-dd', btn: null, sel: 'button[onclick^="toggleRecentPanel"]' },
    { menu: 'co-dd', btn: null, sel: '.hd-company-chip' },
    { menu: 'user-menu', btn: null, sel: '.hd-user-chip' }
  ];
  function sysEntry(s) {
    var m = $(s.menu); if (!m) return null;
    var b = s.btn ? $(s.btn) : (m.parentNode && m.parentNode.querySelector(s.sel));
    return { menu: m, btn: b, wrap: m.parentNode };
  }
  function sysOpen(m) { return m.classList.contains('open') || (m.style.display && m.style.display !== 'none'); }
  function sysClose(en, ret) {
    if (!sysOpen(en.menu)) return;
    /* help-menu is class-driven (.open), the others are driven by inline display: never leave a stale inline value behind */
    if (en.menu.classList.contains('open')) en.menu.classList.remove('open'); else en.menu.style.display = 'none';
    if (en.btn) en.btn.setAttribute('aria-expanded', 'false');
    if (ret) focusEl(en.btn);
  }
  /* the engine closes these menus with a one-shot document click listener that stays armed after a keyboard close;
     an outside click on <body> disarms it so the next Enter/Space on the trigger opens the menu again */
  function flushOutsideClick() { try { document.body.dispatchEvent(new MouseEvent('click', { bubbles: true })); } catch (e) {} }
  function closeSystray(except) {
    SYS.forEach(function (s) { var en = sysEntry(s); if (en && en.menu !== except) sysClose(en, false); });
  }
  function itemsOf(m) { return arr(m.querySelectorAll('button, [role="menuitem"], .dropdown-item')).filter(visible); }
  function initSystray() {
    SYS.forEach(function (s) {
      var en = sysEntry(s); if (!en || !en.btn) return;
      en.btn.setAttribute('aria-haspopup', 'menu'); en.btn.setAttribute('aria-expanded', 'false');
      en.btn.addEventListener('click', function (e) {
        var open = sysOpen(en.menu);
        en.btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) {
          closeMenus(); closeSystray(en.menu);
          arr(en.menu.querySelectorAll('#recent-dd .dropdown-item')).forEach(function (r) { r.setAttribute('role', 'menuitem'); r.setAttribute('tabindex', '0'); });
          if (e.detail === 0 || kbd) { var f = itemsOf(en.menu)[0]; if (f) focusEl(f); }
        }
      });
      en.wrap.addEventListener('keydown', function (e) {
        if (!sysOpen(en.menu)) return;
        var items = itemsOf(en.menu), i = items.indexOf(document.activeElement);
        if (e.key === 'ArrowDown') { e.preventDefault(); focusEl(items[(i + 1) % items.length]); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); focusEl(items[(i - 1 + items.length) % items.length]); }
        else if (e.key === 'Home') { e.preventDefault(); focusEl(items[0]); }
        else if (e.key === 'End') { e.preventDefault(); focusEl(items[items.length - 1]); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sysClose(en, true); flushOutsideClick(); }
        else if ((e.key === 'Enter' || e.key === ' ') && document.activeElement && document.activeElement.matches('#recent-dd .dropdown-item')) { e.preventDefault(); document.activeElement.click(); }
      });
      en.wrap.addEventListener('focusout', function (e) {
        if (e.relatedTarget && !en.wrap.contains(e.relatedTarget)) sysClose(en, false);
      });
    });
  }

  function syncSys() {
    SYS.forEach(function (s) { var en = sysEntry(s); if (en && en.btn) en.btn.setAttribute('aria-expanded', sysOpen(en.menu) ? 'true' : 'false'); });
  }
  document.addEventListener('click', function () { setTimeout(syncSys, 30); });

  /* ── ACTIVE STATE + BREADCRUMB SYNC (wrap go) ── */
  function pageLabel(pg) {
    try { if (typeof META !== 'undefined' && META[pg]) return META[pg][0]; } catch (e) {}
    var map = { users: 'Users', companies: 'Companies' };
    return map[pg] || (pg ? pg.charAt(0).toUpperCase() + pg.slice(1) : '');
  }
  /* icon-only buttons keep an accessible name (title, or the text that CSS hides on phones) */
  function labelButtons(root) {
    if (!root || !root.querySelectorAll) return;
    arr(root.querySelectorAll('button:not([aria-label])')).forEach(function (b) {
      var t = (b.textContent || '').replace(/\s+/g, ' ').trim();
      if (!t) { if (b.title) b.setAttribute('aria-label', b.title); }
      else if (b.closest('.tbar-acts')) b.setAttribute('aria-label', t);
    });
  }
  function syncShell(pg) {
    arr(document.querySelectorAll('.dropdown[data-pages]')).forEach(function (m) {
      var on = (' ' + m.dataset.pages + ' ').indexOf(' ' + pg + ' ') >= 0;
      m.classList.toggle('active', on);
      var b = m.querySelector('.o_nav_entry'); if (b && !b.hasAttribute('data-dd')) { if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    });
    arr(document.querySelectorAll('#o-menu .dropdown-item[data-page]')).forEach(function (it) {
      var on = it.dataset.page === pg; it.classList.toggle('active', on);
      if (on) it.setAttribute('aria-current', 'page'); else it.removeAttribute('aria-current');
    });
    var side = $('side'); if (side && side.classList.contains('nav-open')) {
      side.classList.remove('nav-open'); var ov = $('nav-overlay'); if (ov) ov.style.display = 'none';
      var nt = $('nav-toggle'); if (nt) nt.setAttribute('aria-expanded', 'false');
    }
    oCloseHome(true); closeMenus(); closeNavMore();
    var t = $('tbt'); if (t && !t.textContent) t.textContent = pageLabel(pg);
    document.title = (t && t.textContent ? t.textContent : pageLabel(pg)) + ' — Box Estimator';
    labelButtons($('tbar-acts')); labelButtons($('cnt'));
    arr(($('cnt') || document).querySelectorAll('th:not([scope])')).forEach(function (th) { th.setAttribute('scope', 'col'); });
    syncTabs($('cnt'));
    if ($('tbar-flt')) syncTabs($('tbar-flt'));
  }
  /* hierarchy of the current screen (Q4-15): Home / Section / [Page /] and the current level as the page title (h1).
     Sections follow the navbar menus in index.html; a section is a label, not a page. */
  var SECTION = { price: 'Products', masters: 'Products', pricelist: 'Products' };
  function editingQuote() { try { return (typeof PAGE !== 'undefined' && PAGE === 'build' && typeof BLD !== 'undefined' && BLD && BLD._origId) ? BLD : null; } catch (e) { return null; } }
  function bcTrail(pg) {
    if (!pg || pg === 'dash') return [];
    var t = [{ label: 'Home', page: 'dash' }];
    if (SECTION[pg]) t.push({ label: SECTION[pg], page: null });
    if (editingQuote()) t.push({ label: pageLabel('quotes'), page: 'quotes' });
    return t;
  }
  function currentTitle(pg) { var b = editingQuote(); return b && b.qno ? String(b.qno) : pageLabel(pg); }
  window._bcTrail = bcTrail;
  if (typeof window.go === 'function') {
    var _go = window.go;
    window.go = function (pg) {
      /* signed out (the session ended while a call was running): nothing is drawn again behind the sign-in screen, and its title stays */
      if (typeof Store !== 'undefined' && Store && Store.mode === 'server' && typeof CURRENT_USER !== 'undefined' && !CURRENT_USER) return;
      var keep = null; try { keep = focusKey(pg); } catch (e0) { keep = null; }   /* the page is drawn again in place: remember what had the focus (see focusKey) */
      var r = _go.apply(this, arguments);
      try {
        var cnt = $('cnt');
        if (cnt && cnt.firstElementChild && !(cnt.children.length === 1 && cnt.firstElementChild.classList.contains('fin'))) {
          var wrap = document.createElement('div'); wrap.className = 'fin';
          while (cnt.firstChild) wrap.appendChild(cnt.firstChild);
          cnt.appendChild(wrap);
        }
        syncShell(pg);
        restoreTabFocus();
        if (keep) restoreFocusKey(keep);
        var eq = editingQuote(), t = $('tbt');
        if (eq && t) { t.textContent = currentTitle(pg); document.title = t.textContent + ' — Box Estimator'; }
        window._bcRender();
      } catch (e) { if (window.console) console.warn('[odoo-shell]', e); }
      return r;
    };
  }
  /* Odoo breadcrumb: ancestors as links (a section is plain text), the current level is the title next to it */
  window._bcRender = function () {
    var el = $('breadcrumb'); if (!el) return;
    var trail = bcTrail(typeof PAGE !== 'undefined' ? PAGE : '');
    el.classList.toggle('has-trail', trail.length > 0);
    if (!trail.length) { el.innerHTML = ''; return; }
    el.innerHTML = trail.map(function (h) {
      var item = h.page
        ? '<button type="button" class="breadcrumb-item" onclick="' + Safe.call('go', h.page) + '">' + escH(h.label) + '</button>'
        : '<span class="breadcrumb-item crumb-static">' + escH(h.label) + '</span>';
      return item + '<span class="breadcrumb-sep" aria-hidden="true">/</span>';
    }).join('');
  };

  /* ── NOTIFICATIONS (replaces toastEMS): coloured bar, text, close; no icon ── */
  var NC = { success: 'var(--odoo-success)', error: 'var(--odoo-danger)', warning: 'var(--odoo-warning)', info: 'var(--odoo-info)' };
  /* toastEMS(msg, type, ms [, actions]); actions = [{label:'Restore', fn:function(){}}] adds Odoo-style buttons
     and keeps the toast open until it is closed or an action is used (unless ms is given). */
  window.toastEMS = function (msg, type, dur, actions) {
    var box = $('toast-container'); if (!box) return;
    type = NC[type] ? type : 'success';
    var text = String(msg == null ? '' : msg).replace(/^\s+/, '');
    if (!text) return;
    /* the same words already on screen: that toast goes and the new one takes its place, so its timer starts again and nothing stacks */
    Array.prototype.slice.call(box.children).forEach(function (o) { var c = o.querySelector && o.querySelector('.o_notification_content'); if (c && c.textContent === text && !(actions && actions.length)) box.removeChild(o); });
    /* an Undo belongs to the LAST change only: a new Undo toast takes the older ones away, so an old Undo can never bring back an older state */
    var hasUndo = !!(actions && actions.some(function (a) { return a && a.label === 'Undo'; }));
    if (hasUndo) Array.prototype.slice.call(box.children).forEach(function (o) { if (o.getAttribute && o.getAttribute('data-undo') === '1') box.removeChild(o); });
    while (box.children.length >= 4) box.removeChild(box.firstChild);
    var sticky = actions && actions.length && !dur;
    /* errors stay 8 s, everything else 3.2 s (SalesUtils.toastMs); the timer pauses while the mouse or keyboard focus is on the toast */
    var ms = (typeof SalesUtils !== 'undefined' && SalesUtils.toastMs) ? SalesUtils.toastMs(type, dur) : Math.max(type === 'error' ? 8000 : 1800, dur || 3200);
    if (text.length > 70 && ms < 6000) ms = 6000;        // a long sentence needs time to be read: at least 6 s
    var el = document.createElement('div');
    el.className = 'o_notification' + (sticky ? ' sticky' : ''); el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    if (hasUndo) el.setAttribute('data-undo', '1');
    el.style.setProperty('--nc', NC[type]); el.style.setProperty('--nd', ms + 'ms');
    el.innerHTML = '<div class="o_notification_bar"></div><div class="o_notification_body"><div class="o_notification_content"></div><div class="o-notif-btns"></div><button type="button" class="o_notification_close" aria-label="Close"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M5 5l10 10M15 5L5 15"/></svg></button></div><div class="o_notification_progress"></div>';
    el.querySelector('.o_notification_content').textContent = text;
    var gone = false;
    function close() { if (gone) return; gone = true; el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 200); }
    var bx = el.querySelector('.o-notif-btns');
    (actions || []).forEach(function (a) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-primary btn-sm o-notif-act'; b.textContent = a.label;
      b.addEventListener('click', function (e) { e.stopPropagation(); try { if (a.fn) a.fn(); } finally { close(); } });
      bx.appendChild(b);
    });
    if (!bx.children.length) bx.parentNode.removeChild(bx);
    el.addEventListener('click', function (e) { if (!e.target.closest('.o-notif-act')) close(); });
    box.appendChild(el);
    if (!sticky) {
      var left = ms, t0 = Date.now(), timer = setTimeout(close, left);
      var pause = function () {
        if (gone || timer === null) return;
        clearTimeout(timer); timer = null;
        left = Math.max(1500, left - (Date.now() - t0));     // after a pause the toast stays at least 1.5 s more
        el.classList.add('paused');
      };
      var resume = function () {
        if (gone || timer !== null) return;
        if (el.matches && (el.matches(':hover') || el.matches(':focus-within'))) return;
        t0 = Date.now(); timer = setTimeout(close, left);
        el.classList.remove('paused');
      };
      el.addEventListener('mouseenter', pause); el.addEventListener('mouseleave', resume);
      el.addEventListener('focusin', pause); el.addEventListener('focusout', function () { setTimeout(resume, 0); });
    }
  };

  /* ── USER MENU (real buttons) ── */
  /* Configuration lives here (owner, 2026-12-07): only the pages this role may open, with their group headings */
  function configItems() {
    var groups = [['Company', [['profile', 'Company Profile'], ['companies', 'Companies']]], ['Access', [['users', 'Users']]], ['', [['settings', 'Settings']]]];
    var out = groups.map(function (g) {
      var items = g[1].filter(function (it) { return typeof _pageAllowed === 'function' && _pageAllowed(it[0]); });
      if (!items.length) return '';
      return '<div class="dropdown-divider" role="separator"></div>' + (g[0] ? '<div class="dropdown-header" role="presentation">' + g[0] + '</div>' : '') +      // every group (Company, Access, Settings) opens with the same divider and heading
        items.map(function (it) { return '<button type="button" class="dropdown-item" role="menuitem" data-page="' + it[0] + '" onclick="go(this.dataset.page)">' + it[1] + '</button>'; }).join('');
    }).join('');
    return out;
  }
  var _tum = window.toggleUserMenu;
  window.toggleUserMenu = function () {
    var m = $('user-menu');
    if (m) {
      var u = (typeof CURRENT_USER !== 'undefined' && CURRENT_USER) || {};
      var ini = SafeUI.initials(u.name);
      var srvMode = typeof _serverMode === 'function' && _serverMode();         // server mode: Change password + Sign out (js/session.js)
      m.innerHTML =
        '<div class="um-head" role="presentation"><div class="o_avatar o_avatar_36 hd-user-avatar" data-parity-allow="1" style="background:' + (Safe.css(u.color) || 'var(--o-btn)') + '">' + escH(ini) + '</div>' +
        '<div><div class="um-name">' + escH(u.name || 'User') + '</div><div class="um-role">' + escH(u.role ? SafeUI.role(u.role) : '') + '</div>' + (srvMode && u.email ? '<div class="um-mail">' + escH(u.email) + '</div>' : '') + '</div></div>' +
        '<a id="menuManual" class="dropdown-item" role="menuitem" href="manual.html" target="_blank" rel="noopener">Demo &amp; instructions</a>' +      // the demo page (manual.html): a new tab, a plain link, no data passed
        '<button type="button" class="dropdown-item" role="menuitem" onclick="showKeyboardShortcuts()">Keyboard shortcuts</button>' +
        '<button type="button" id="menuInfo" class="dropdown-item" role="menuitemcheckbox" aria-checked="' + (infoIconsOn() ? 'true' : 'false') + '" onclick="toggleInfoIcons()" style="display:flex;align-items:center;justify-content:space-between;gap:12px"><span>Info icons</span><span id="menuInfoState" class="badge ' + (infoIconsOn() ? 'badge-primary' : 'badge-secondary') + '">' + (infoIconsOn() ? 'On' : 'Off') + '</span></button>' +
        '<button type="button" class="dropdown-item" role="menuitem" onclick="openCmdPal()">Command palette</button>' +
        '<button type="button" class="dropdown-item um-m" role="menuitem" onclick="showRecentDialog()">Recently viewed</button>' +
        ((typeof _allowedCompanies === 'function' ? _allowedCompanies().length : 2) > 1 ? '<button type="button" class="dropdown-item um-m um-m-co" role="menuitem" onclick="toggleCompanyDropdown()">Switch company</button>' : '') +      /* a person with ONE company has nothing to switch to */
        configItems() +
        '<div class="dropdown-divider" role="separator"></div>' +
        (srvMode ? '<button type="button" class="dropdown-item" role="menuitem" onclick="openChangePassword()">Change password</button>' : '') +
        '<button type="button" class="dropdown-item" role="menuitem" onclick="userLogout()">' + (srvMode ? 'Sign out' : 'Log out') + '</button>';
    }
    if (typeof _tum === 'function') _tum.apply(this, arguments);
  };

  /* ── LOGIN: open the home menu after login (the cards and their selected highlight come from js/app.js) ── */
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

  /* ── OVERLAYS: modal dialog, command palette, global search, notes panel ──
     aria-hidden follows the open state, Tab stays inside, focus returns to the opener. */
  function wrapOverlay(openName, closeName, elId, opts) {
    var o = window[openName], c = window[closeName], el = $(elId);
    if (typeof o !== 'function' || typeof c !== 'function' || !el) return;
    var opener = null;
    window[openName] = function () {
      opener = document.activeElement;
      var r = o.apply(this, arguments);
      el.setAttribute('aria-hidden', 'false'); el.removeAttribute('inert');
      if (opts && opts.afterOpen) opts.afterOpen();
      return r;
    };
    window[closeName] = function () {
      var inside = el.contains(document.activeElement) || !!(opts && opts.also && $(opts.also) && $(opts.also).contains(document.activeElement));
      var r = c.apply(this, arguments);
      el.setAttribute('aria-hidden', 'true');
      if (inside && opener && document.contains(opener) && visible(opener) && !(opts && opts.keepFocus)) focusEl(opener);
      opener = null;
      return r;
    };
  }
  function trapOnly(elId, isOpen) {
    var el = $(elId); if (!el) return;
    el.addEventListener('keydown', function (e) { if (isOpen()) trapTab(e, el); });
  }
  function initOverlays() {
    wrapOverlay('openCmdPal', 'closeCmdPal', 'cmd-ov');
    wrapOverlay('openOdooSearch', 'closeOdooSearch', 'osearchOverlay', { also: 'osearchPanel' });   /* the input lives in the panel, next to the overlay (Q4-8) */
    var sp = $('osearchPanel');
    if (sp) {
      var _o = window.openOdooSearch, _c = window.closeOdooSearch;
      window.openOdooSearch = function () { var r = _o.apply(this, arguments); sp.removeAttribute('aria-hidden'); return r; };
      window.closeOdooSearch = function () { var r = _c.apply(this, arguments); sp.setAttribute('aria-hidden', 'true'); return r; };
      sp.setAttribute('aria-hidden', 'true');
    }
    trapOnly('cmd-ov', function () { return $('cmd-ov').classList.contains('open'); });
    trapOnly('osearchPanel', function () { return $('osearchPanel').classList.contains('open'); });
    trapOnly('mo', function () { return $('mo').classList.contains('on'); });
    /* the dialog engine restores focus itself; add label pass for icon-only buttons */
    var _om = window.openMo;
    if (typeof _om === 'function') window.openMo = function () { var r = _om.apply(this, arguments); labelButtons($('mo-b')); return r; };
    /* notes panel: focus the composer on open, back to the opener on close */
    var _on = window.openNotes, _cn = window.closeNotes, noteOpener = null;
    if (typeof _on === 'function' && typeof _cn === 'function') {
      window.openNotes = function () { noteOpener = document.activeElement; var r = _on.apply(this, arguments); setTimeout(function () { var t = $('note-text'); if (t && $('qnotes-pan').classList.contains('open')) focusEl(t); }, 40); labelButtons($('qnotes-body')); return r; };
      window.closeNotes = function () {
        var inside = $('qnotes-pan') && $('qnotes-pan').contains(document.activeElement);
        var r = _cn.apply(this, arguments);
        if (inside && noteOpener && document.contains(noteOpener)) focusEl(noteOpener);
        noteOpener = null; return r;
      };
    }
  }

  /* ── GLOBAL KEYS ── */
  document.addEventListener('keydown', function (e) {
    var homeOpen = document.body.classList.contains('o-home-open');
    if (e.key === 'Escape') {
      if (homeOpen) { oCloseHome(true); focusEl($('o-home-toggle')); return; }
      closeMenus();
    }
    if (homeOpen && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.target.tagName !== 'INPUT') {
      var inp = $('o-home-q'); if (inp) inp.focus();
    }
  });

  /* ── CLICKABLE ROWS / CARDS: Enter or Space on a focused tabindex="0" element that has an onclick acts like a click ──
     (rows, KPI tiles and sort headers are not buttons; templates mark them tabindex="0" role="link"). Buttons, links and form fields keep their own behaviour. */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var t = e.target;
    if (!t || t.nodeType !== 1 || t.getAttribute('tabindex') !== '0' || !t.hasAttribute('onclick')) return;
    if (/^(BUTTON|A|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(t.tagName)) return;
    e.preventDefault();
    t.click();
  });

  /* ── QUOTES LIST: a row opens the quote through openQuote (builder, or the read-only view when void / locked / not yours), unless the click was on a control inside the row ── */
  function rowOpen(e) {
    var t = e.target; if (!t || !t.closest) return false;
    var tr = t.closest('tr[data-qid]'); if (!tr) return false;
    if (t.closest('button, a, select, input, textarea, summary, details, label')) return false;
    if (typeof openQuote === 'function') openQuote(tr.dataset.qid);
    return true;
  }
  document.addEventListener('click', function (e) { rowOpen(e); });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('tr[data-qid]') && rowOpen(e)) e.preventDefault();
  });

  /* ── TABS (WAI-ARIA tablist): arrow keys / Home / End move between tabs, only the selected tab is in the Tab order ──
     tabsKeyNav(container) prepares one strip (role=tablist, roving tabindex); the key handling is delegated, so strips that are
     re-rendered keep working: call tabsKeyNav(container) again after a render (or syncTabs(root) for every strip below root).
     A tab is any [role=tab] inside [role=tablist]; aria-selected="true" marks the current one. Round 2b adopts it for the Masters tabs. */
  function tabsOf(list) { return arr(list.querySelectorAll('[role="tab"]')).filter(visible); }
  window.tabsKeyNav = function (container) {
    if (!container || !container.querySelectorAll) return;
    if (!container.getAttribute('role')) container.setAttribute('role', 'tablist');
    var tabs = arr(container.querySelectorAll('[role="tab"]'));
    var sel = tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || tabs[0];
    tabs.forEach(function (t) { t.setAttribute('tabindex', t === sel ? '0' : '-1'); });
  };
  function syncTabs(root) { arr((root || document).querySelectorAll('[role="tablist"]')).forEach(window.tabsKeyNav); }
  window.syncTabs = syncTabs;
  document.addEventListener('keydown', function (e) {
    var t = e.target; if (!t || !t.closest || t.getAttribute('role') !== 'tab') return;
    var list = t.closest('[role="tablist"]'); if (!list) return;
    var tabs = tabsOf(list), i = tabs.indexOf(t), n = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = tabs.length - 1;
    if (n < 0 || !tabs[n]) return;
    e.preventDefault();
    tabs.forEach(function (x, j) { x.setAttribute('tabindex', j === n ? '0' : '-1'); });
    focusEl(tabs[n]);
  });
  /* Enter / Space activates a tab and the page is redrawn: remember which tab so the new one gets the focus back */
  var pendingTab = null;
  document.addEventListener('keydown', function (e) {
    var t = e.target; if (!(e.key === 'Enter' || e.key === ' ') || !t || !t.closest || t.getAttribute('role') !== 'tab') return;
    var lists = arr(document.querySelectorAll('#cnt [role="tablist"], #tbar-flt [role="tablist"]')), list = t.closest('[role="tablist"]');
    if (list && lists.indexOf(list) >= 0) pendingTab = { l: lists.indexOf(list), i: tabsOf(list).indexOf(t) };
  }, true);
  /* An action on a list (Send quote, a status change, Archive ...) draws the page again in place, which removes the button that had the keyboard focus:
     the focus fell to the top of the page and the person had to Tab through the whole header again. focusKey() records what had the focus before a redraw of
     the SAME page, restoreFocusKey() puts it back on the same control (same id, or the same row and label), else on the first control of the row, else on the
     page content (tabindex -1). Text fields are left alone (typing in a search box has its own rule in js/app.js, _osbRestoreFocus). */
  var ROW_ATTRS = ['data-qid', 'data-id', 'data-cid', 'data-iid', 'data-pid', 'data-uid'];
  function inHead(el) { var h = $('tbar-flt'); return !!(h && h.contains && h.contains(el)); }
  function focusKey(pg) {
    var ae = document.activeElement, cnt = $('cnt');
    if (!ae || ae === document.body || !cnt || !(cnt.contains(ae) || inHead(ae))) return null;
    if (typeof PAGE === 'undefined' || PAGE !== pg) return null;                 /* only the same page: a real navigation has its own rules */
    if (/^(INPUT|TEXTAREA)$/.test(ae.tagName) && !/^(checkbox|radio|button|submit)$/.test(ae.type || '')) return null;
    if (ae === cnt) return null;
    var k = { id: ae.id || '', tag: ae.tagName, label: (ae.getAttribute('aria-label') || ae.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60), cls: String(ae.className || '').split(' ')[0], head: inHead(ae) };
    var row = ae.closest('[' + ROW_ATTRS.join('],[') + ']');
    if (row) for (var i = 0; i < ROW_ATTRS.length; i++) { var v = row.getAttribute(ROW_ATTRS[i]); if (v !== null) { k.rowAttr = ROW_ATTRS[i]; k.rowVal = v; break; } }
    return k;
  }
  function restoreFocusKey(k) {
    var cnt = $('cnt'); if (!cnt) return;
    var ae = document.activeElement; if (ae && ae !== document.body && (cnt.contains(ae) || inHead(ae))) return;        /* something already took the focus: leave it */
    var el = k.id ? document.getElementById(k.id) : null;
    if (!el && k.head && $('tbar-flt')) el = arr($('tbar-flt').querySelectorAll(k.tag)).filter(function (c) { return (c.getAttribute('aria-label') || c.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60) === k.label; })[0] || null;
    if (!el && k.rowAttr) {
      var rows = arr(cnt.querySelectorAll('[' + k.rowAttr + ']')).filter(function (r) { return r.getAttribute(k.rowAttr) === k.rowVal; });
      var row = rows[0];
      if (row) {
        var ctl = arr(row.querySelectorAll('button, a[href], select, input, [tabindex="0"]')).filter(function (c) { return c.getClientRects().length > 0; });
        el = ctl.filter(function (c) { return c.tagName === k.tag && (c.getAttribute('aria-label') || c.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60) === k.label; })[0] || ctl[0] || (row.tabIndex >= 0 ? row : null);
      }
    }
    if (!el || el.getClientRects().length === 0) el = cnt;
    try { el.focus({ preventScroll: true }); } catch (e) { /* the page keeps working without the focus */ }
  }

  function restoreTabFocus() {
    var p = pendingTab; pendingTab = null; if (!p) return;
    var list = arr(document.querySelectorAll('#cnt [role="tablist"], #tbar-flt [role="tablist"]'))[p.l]; if (!list) return;
    var tabs = tabsOf(list); if (tabs[p.i] && !tabs[p.i].contains(document.activeElement)) focusEl(tabs[p.i]);
  }

  /* search-bar filter menu: it closes when the focus leaves the bar (Tab away), like a click elsewhere */
  document.addEventListener('focusout', function (e) {
    var w = e.target && e.target.closest && e.target.closest('.act-filter-wrap'); if (!w) return;
    setTimeout(function () { if (!w.contains(document.activeElement)) { var dd = w.querySelector('.osb-dropdown'); if (dd) dd.style.display = 'none'; } }, 0);
  });

  /* ── ONE-LINE HEADER (computers) ──
     From 992px the page header (title, buttons, steps, search) sits inside the top bar, so there is no empty strip above it.
     The same element is moved, not copied; on narrow screens it goes back under the top bar. */
  function dockHeader(mq) {
    var bar = $('tbar-wrap'), cnt = $('cnt'), nav = document.querySelector && document.querySelector('header.o-nav');
    if (!bar || !cnt || !nav || !nav.insertBefore) return;
    if (mq.matches) { if (bar.parentNode !== nav) nav.insertBefore(bar, nav.querySelector('.o_menu_systray')); }
    else if (bar.parentNode !== cnt.parentNode) cnt.parentNode.insertBefore(bar, cnt);
  }
  function initHeaderDock() {
    if (!window.matchMedia) return;
    var mq = window.matchMedia('(min-width: 992px)');
    dockHeader(mq);
    if (mq.addEventListener) mq.addEventListener('change', function () { dockHeader(mq); });
  }

  /* ── MENU ROW (computers, from 992px): the drawer's own entries lie in one row under the top bar (css/hub-skin-nav.css). The ones that do not fit
     move into "More": the same elements, so role hiding, counts and the current-page mark keep working. Nothing is shrunk. ── */
  var navRow = null;
  var NAV_TOP = ['sni-dash', 'sni-build', 'sni-quotes', 'sni-customers', 'sni-purchase', 'sni-pricelist', 'sni-boms'];   // owner 2026-12-16
  function closeNavMore(focusBtn) {
    if (!navRow || navRow.pop.hidden) return;
    var held = navRow.pop.contains(document.activeElement);        // a hidden list must not take the keyboard focus with it
    navRow.pop.hidden = true; navRow.btn.setAttribute('aria-expanded', 'false');
    if (focusBtn || held) focusEl(navRow.btn);
  }
  function navMoreItems() { return arr(navRow.pop.querySelectorAll('.ni')).filter(visible); }
  function openNavMore(focusFirst) {
    closeMenus(); closeSystray();
    navRow.pop.hidden = false; navRow.btn.setAttribute('aria-expanded', 'true');
    if (focusFirst) focusEl(navMoreItems()[0]);
  }
  function fitNav() {
    var n = navRow; if (!n) return;
    /* laid out again only when the width, the role visibility or a count changes: a page change must not move the focused entry */
    var sig = [n.mq.matches, n.side.clientWidth].concat(n.items.map(function (it) { return it.el.style.display + it.el.textContent; })).join('|');
    if (sig !== n.sig) {
      n.sig = sig;
      var had = document.activeElement, inRow = n.side.contains(had), open = !n.pop.hidden;
      closeNavMore();
      n.items.forEach(function (it) { it.home.appendChild(it.el); });        // back to their groups, in the written order
      n.box.hidden = true;
      if (n.mq.matches) {                       // the less used pages sit under the grid button, in the written order
        n.items.forEach(function (it) { if (NAV_TOP.indexOf(it.el.id) < 0) n.pop.appendChild(it.el); });
        n.box.hidden = !arr(n.pop.querySelectorAll('.ni')).some(function (el) { return el.style.display !== 'none'; });
      }
      var over = function () { return n.side.scrollWidth > n.side.clientWidth; };
      if (n.mq.matches && n.side.clientWidth && over()) {
        n.box.hidden = false;
        var shown = n.items.filter(function (it) { return it.el.style.display !== 'none' && it.el.parentNode !== n.pop; });
        while (shown.length && over()) n.pop.insertBefore(shown.pop().el, n.pop.firstChild);
      }
      if (inRow) { if (open && n.pop.contains(had)) { openNavMore(false); focusEl(had); } else focusEl(visible(had) ? had : n.btn); }
    }
    n.btn.classList.toggle('on', !!n.pop.querySelector('.ni.on'));
    if (n.obs) n.obs.takeRecords();        // its own moves are not a change to react to
  }
  function initNavRow() {
    var side = $('side'), box = $('nav-more'), btn = $('nav-more-btn'), pop = $('nav-more-pop');
    if (!side || !box || !btn || !pop || !window.matchMedia || typeof MutationObserver !== 'function' || typeof ResizeObserver !== 'function') return;
    navRow = { side: side, box: box, btn: btn, pop: pop, sig: '', mq: window.matchMedia('(min-width: 992px)'),
      items: arr(side.querySelectorAll('.ns .ni')).map(function (el) { return { el: el, home: el.parentNode }; }) };
    btn.addEventListener('click', function (e) { if (pop.hidden) openNavMore(e.detail === 0 || kbd); else closeNavMore(); });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !pop.hidden) { e.preventDefault(); e.stopPropagation(); closeNavMore(true); return; }
      if (e.key === 'ArrowDown' && pop.hidden) { e.preventDefault(); openNavMore(true); return; }
      if (pop.hidden) return;
      var list = navMoreItems(), i = list.indexOf(document.activeElement), to = -1;
      if (e.key === 'ArrowDown') to = (i + 1) % list.length; else if (e.key === 'ArrowUp') to = (i > 0 ? i : list.length) - 1;
      else if (e.key === 'Home') to = 0; else if (e.key === 'End') to = list.length - 1;
      if (to >= 0) { e.preventDefault(); focusEl(list[to]); }
    });
    /* an entry was chosen: the list closes (its own onclick has already run) */
    pop.addEventListener('click', function (e) { if (e.target.closest('.ni')) closeNavMore(); });
    box.addEventListener('focusout', function (e) { if (e.relatedTarget && !box.contains(e.relatedTarget)) closeNavMore(); });
    document.addEventListener('click', function (e) { if (!box.contains(e.target)) closeNavMore(); });
    /* on computers the row is the topmost line, above the page header; on narrow screens it goes back and is the drawer again */
    var dock = function () {
      var head = document.querySelector('header.o-nav'), lay = document.querySelector('.lay');
      if (!head || !lay || !head.parentNode || !head.parentNode.insertBefore) return;
      if (navRow.mq.matches) { if (side.nextElementSibling !== head) head.parentNode.insertBefore(side, head); }
      else if (side.parentNode !== lay) lay.insertBefore(side, lay.firstChild);
    };
    dock();
    if (navRow.mq.addEventListener) navRow.mq.addEventListener('change', dock);
    navRow.obs = new MutationObserver(fitNav);
    navRow.obs.observe(side, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['style', 'class'] });
    new ResizeObserver(fitNav).observe(side);        // also the first layout after sign-in
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { navRow.sig = ''; fitNav(); });        // the web font changes the widths
    fitNav();
  }

  /* ── INIT ── */
  function init() {
    initMenus(); initSystray(); initOverlays(); buildHome(); initHeaderDock(); initNavRow();
    arr(document.querySelectorAll('.o-solar-mark')).forEach(function (m) { m.innerHTML = Safe.raw(window.O_SOLAR_MARK); });   /* constant SVG built above */
    var sp = $('osearchPanel'); if (sp) sp.setAttribute('aria-hidden', 'true');
    try { if (typeof CURRENT_USER !== 'undefined' && CURRENT_USER && typeof _updateHeaderUser === 'function') _updateHeaderUser(); } catch (e) {}
    try { if (typeof PAGE !== 'undefined') syncShell(PAGE); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
