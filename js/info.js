/* Info icons: a small (i) next to a label, column heading, tile or section title. Press, tap or focus it to read what the thing is.
 *
 * How it works (no template has to be edited):
 *   - the explanations live in js/info-tips-*.js:  Info.add({ 'markup %': 'The profit added on top of cost.', 'dash|won': 'Quotes the customer accepted.' })
 *     key = the visible text, lower case, spaces squeezed, no trailing ":" or "*". An optional page prefix "<PAGE>|" (the app's global PAGE: dash, quotes,
 *     customers ...) wins over the plain key, so the same word can mean different things on different pages. Several keys may share one text.
 *   - after every render a debounced MutationObserver looks at the label-like elements (LABELS below) and appends the button where a tip exists.
 *   - an element can also say what it is explicitly:  data-info="key"  (the key is looked up like a visible text), and data-info="" opts out.
 *   - the tip is shown in ONE popover (role=tooltip) near the icon: on hover (desktop), on click/tap, on keyboard focus (Enter/Space). Esc, a click elsewhere,
 *     scroll or resize closes it. The text is set with textContent only (a tip can never inject markup).
 *   - never decorated: inside the popover itself, in print (css hides it), elements with data-info="".
 * Pure helpers (Info.norm, Info.lookup) have no DOM and are unit-tested (tests/info.test.js). */
(function (root) {
  'use strict';
  var TIPS = Object.create(null);
  var LABELS = '.kpi-l, .sh-title, th, .mo-field-lbl, .o-login-lbl, label, legend, h2, h3, .form-label, .flbl, .stat-l, [data-info]';
  function addSelectors(sel) { if (typeof sel === 'string' && sel.trim() && LABELS.indexOf(sel.trim()) < 0) LABELS += ', ' + sel.trim(); }   // a tip file may add the label-like classes of its own screens
  var pop = null, openBtn = null, hoverTimer = null, scheduled = 0, refocusing = false;

  function norm(t) {
    return String(t == null ? '' : t).replace(/ /g, ' ').replace(/\s+/g, ' ').replace(/[\s:*?]+$/, '').replace(/^[\s*]+/, '').trim().toLowerCase();
  }
  function add(map) {
    if (!map || typeof map !== 'object') return;
    Object.keys(map).forEach(function (k) {
      var key = String(k).split('|').map(norm).join('|');
      if (key && typeof map[k] === 'string' && map[k].trim()) TIPS[key] = map[k].trim();
    });
  }
  function lookup(text, page, noCost) {
    var k = norm(text);
    if (!k) return null;
    var p = page ? norm(page) : '';
    var g = k.replace(/\d+(?:[.,]\d+)?/g, '#');            // "GST @ 18%" -> "gst @ #%", "Discount (5%)" -> "discount (#%)": one tip serves every number
    if (noCost) {                                           // a role that may not see cost / markup reads the "nocost|" variant of a tip first (QA-2: tips told a user about "cost plus markup")
      if (p && TIPS['nocost|' + p + '|' + k]) return TIPS['nocost|' + p + '|' + k];
      if (TIPS['nocost|' + k]) return TIPS['nocost|' + k];
      if (g !== k) { if (p && TIPS['nocost|' + p + '|' + g]) return TIPS['nocost|' + p + '|' + g]; if (TIPS['nocost|' + g]) return TIPS['nocost|' + g]; }
    }
    if (p && TIPS[p + '|' + k]) return TIPS[p + '|' + k];
    if (TIPS[k]) return TIPS[k];
    if (g !== k) { if (p && TIPS[p + '|' + g]) return TIPS[p + '|' + g]; if (TIPS[g]) return TIPS[g]; }
    return null;
  }
  function noCostRole() { try { return typeof _canViewCost === 'function' && !_canViewCost(); } catch (e) { return false; } }
  function labelOf(el) {
    // the text a person can SEE: text nodes whose element is displayed, without our own button, screen-reader-only helpers and form controls
    var out = '', w = root.document.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */, null), n;
    while ((n = w.nextNode())) {
      var p = n.parentElement;
      if (!p || (p.closest && p.closest('.o_info_btn, .sr-only, select, textarea, svg, kbd'))) continue;
      var cs = root.getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      var hid = false; for (var q = p; q && q !== el; q = q.parentElement) { var s2 = root.getComputedStyle(q); if (s2.display === 'none' || s2.visibility === 'hidden') { hid = true; break; } }
      if (!hid) out += n.nodeValue;
    }
    return out.replace(/\s+/g, ' ').trim();
  }
  function currentPage() {
    try { return typeof PAGE === 'string' ? PAGE : (typeof root.PAGE === 'string' ? root.PAGE : ''); } catch (e) { return ''; } }   // PAGE is a top-level let of js/app.js (not a window property)

  function decorate(scope) {
    if (!root.document) return 0;
    var made = 0, page = currentPage(), todo = [];   // read everything first, add the buttons after: one add per read made the browser restyle the whole page each time (5 s on a quote with a few BOMs)
    var list = (scope && scope.querySelectorAll) ? scope.querySelectorAll(LABELS) : [];
    if (scope && scope.matches && scope.matches(LABELS)) { list = [scope].concat([].slice.call(list)); }
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.__infoDone === true && (el.querySelector(':scope > .o_info_btn') || (el.nextElementSibling && el.nextElementSibling.classList.contains('o_info_btn')))) continue;
      if (el.closest('.o_auth')) { el.__infoDone = true; continue; }   // the sign-in screens carry no (i) icons
      if (el.closest('.o_info_pop') || el.querySelector(':scope > .o_info_btn') || (el.nextElementSibling && el.nextElementSibling.classList.contains('o_info_btn') && /badge|tag/.test(el.className))) { el.__infoDone = true; continue; }
      var explicit = el.getAttribute('data-info');
      if (explicit === '') { el.__infoDone = true; continue; }
      var label = labelOf(el);
      if (!label || label.length > 80) continue;
      var tip = lookup(explicit != null ? explicit : label, page, noCostRole());
      if (!tip) continue;
      todo.push([el, label, tip]);
    }
    for (var j = 0; j < todo.length; j++) {
      el = todo[j][0]; label = todo[j][1]; tip = todo[j][2];
      var b = root.document.createElement('button');
      b.type = 'button'; b.className = 'o_info_btn'; b.setAttribute('aria-label', 'About ' + label); b.setAttribute('aria-expanded', 'false');
      b.setAttribute('data-tip', tip);
      if (el.classList && (el.classList.contains('badge') || el.classList.contains('tag') || el.classList.contains('o_tag'))) { el.parentNode.insertBefore(b, el.nextSibling); }   // a badge keeps its own height: the icon sits beside it
      else el.appendChild(b);
      el.__infoDone = true; made++;
    }
    return made;
  }

  function ensurePop() {
    if (pop) return pop;
    pop = root.document.createElement('div');
    pop.id = 'info-pop'; pop.className = 'o_info_pop'; pop.setAttribute('role', 'tooltip'); pop.hidden = true;
    root.document.body.appendChild(pop);
    return pop;
  }
  function show(btn) {
    var p = ensurePop();
    if (openBtn && openBtn !== btn) openBtn.setAttribute('aria-expanded', 'false');
    openBtn = btn;
    p.textContent = btn.getAttribute('data-tip') || '';
    p.hidden = false; p.style.position = 'fixed'; p.style.left = '0px'; p.style.top = '0px';
    btn.setAttribute('aria-expanded', 'true'); btn.setAttribute('aria-describedby', 'info-pop');
    var r = btn.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight, vw = root.innerWidth, vh = root.innerHeight, m = 8;
    var left = Math.max(m, Math.min(r.left + r.width / 2 - w / 2, vw - w - m));
    var top = r.bottom + 6; if (top + h > vh - m && r.top - h - 6 > m) top = r.top - h - 6;
    p.style.left = Math.round(left) + 'px'; p.style.top = Math.round(Math.max(m, top)) + 'px';
  }
  function hide() {
    if (pop) pop.hidden = true;
    if (openBtn) { openBtn.setAttribute('aria-expanded', 'false'); openBtn.removeAttribute('aria-describedby'); }
    openBtn = null;
  }
  function onBtn(t) { return t && t.closest ? t.closest('.o_info_btn') : null; }

  function wire() {
    var d = root.document;
    // capture phase: a click on the icon inside a sortable heading or a label must not sort / tick / submit anything
    d.addEventListener('click', function (e) {
      var b = onBtn(e.target);
      if (b) { e.stopPropagation(); e.preventDefault(); if (openBtn === b && pop && !pop.hidden) hide(); else show(b); return; }
      if (pop && !pop.hidden && !(e.target.closest && e.target.closest('.o_info_pop'))) hide();
    }, true);
    d.addEventListener('mouseover', function (e) {
      var b = onBtn(e.target); if (!b) return;
      root.clearTimeout(hoverTimer); hoverTimer = root.setTimeout(function () { show(b); }, 180);
    });
    d.addEventListener('mouseout', function (e) {
      var b = onBtn(e.target); if (!b) return;
      root.clearTimeout(hoverTimer); if (b === openBtn) hoverTimer = root.setTimeout(hide, 120);
    });
    d.addEventListener('focusin', function (e) {
      var b = onBtn(e.target);
      if (b) { var kb = true; try { kb = b.matches(':focus-visible'); } catch (x) { kb = true; } if (kb && !refocusing) show(b); }   // a script that focuses the icon (after Esc) or a dialog that focuses its first control must not pop a tip
      else if (openBtn && !(e.target.closest && e.target.closest('.o_info_pop'))) hide();
    });
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && openBtn) { var b = openBtn; hide(); refocusing = true; try { b.focus(); } catch (x) { /* gone */ } refocusing = false; e.stopPropagation(); }
    }, true);
    root.addEventListener('scroll', function () { if (openBtn) hide(); }, true);
    root.addEventListener('resize', hide);
    var run = function () { scheduled = 0; if (openBtn && !d.body.contains(openBtn)) hide(); decorate(d.body); };   // a re-render may have removed the icon whose tip is open
    var obs = new root.MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var a = muts[i].addedNodes;
        for (var j = 0; j < a.length; j++) { var n = a[j]; if (n.nodeType === 1 && !(n.classList && (n.classList.contains('o_info_btn') || n.classList.contains('o_info_pop')))) { if (!scheduled) scheduled = root.setTimeout(run, 120); return; } }
      }
    });
    obs.observe(d.body, { childList: true, subtree: true });
    run();
  }

  var Info = { add: add, addSelectors: addSelectors, labels: function () { return LABELS; }, norm: norm, lookup: lookup, decorate: decorate, hide: hide, count: function () { return Object.keys(TIPS).length; }, _tips: TIPS };
  root.Info = Info;
  if (typeof module !== 'undefined' && module.exports) module.exports = Info;
  if (root.document && root.MutationObserver) {
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', wire); else wire();
  }
})(typeof window !== 'undefined' ? window : this);
