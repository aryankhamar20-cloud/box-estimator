/* Demo & instructions page (manual.html, built by tools/build-manual.js). A plain file: the live Content-Security-Policy allows no inline script.
   It does five things: follows the app's theme, shows one chapter at a time (hash links), plays / restarts / stops the demo GIFs (a GIF is
   fetched only when Play is pressed), searches the text, prints. It calls no API and reads no company data. */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');

  /* theme: the app keeps the choice under ms_theme ("dark" / "light"); without it the system setting decides (css/manual.css) */
  try { var th = localStorage.getItem('ms_theme'); if (th === 'dark' || th === 'light') root.setAttribute('data-theme', th); } catch (e) { /* storage blocked: follow the system */ }

  function init() {
    var q = function (s, c) { return (c || document).querySelector(s); };
    var all = function (s, c) { return [].slice.call((c || document).querySelectorAll(s)); };
    var chaps = all('.chap'), navs = all('nav#side li.nv-ch');
    var onp = q('#onpage-list'), crumb = q('#crumb'), pager = q('#pager'), side = q('#side'), menubtn = q('#menubtn');
    if (!chaps.length) return;
    var titles = chaps.map(function (c) { return q('h2', c).textContent; });
    var h2id = function (i) { return q('h2', chaps[i]).id; };
    function el(tag, attrs, text) { var n = document.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); }); if (text != null) n.textContent = text; return n; }
    function chapOf(id) { var e = document.getElementById(id); if (!e) return 0; var c = e.closest('.chap'); return c ? chaps.indexOf(c) : 0; }
    /* the h3 a figure sits under (for the breadcrumb) */
    function secOf(e) { if (e.tagName === 'H3') return e; var p = e; while (p) { p = p.previousElementSibling; if (p && p.tagName === 'H3') return p; if (p && p.tagName === 'H2') return null; } return null; }

    function show(id, fromUser) {
      var i = chapOf(id), e = document.getElementById(id), isSub = !!e && e.tagName !== 'H2', sec = e && isSub ? secOf(e) : null;
      chaps.forEach(function (c, k) { c.classList.toggle('active', k === i); });
      navs.forEach(function (n, k) { n.classList.toggle('open', k === i); var a = n.firstChild; if (a && a.setAttribute) { if (k === i) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); } });
      onp.textContent = '';
      var subs = all('h3', chaps[i]);
      subs.forEach(function (h) { onp.appendChild(el('a', { href: '#' + h.id }, h.textContent)); });
      if (!subs.length) onp.appendChild(el('span', { 'class': 'none' }, 'No sections'));
      crumb.textContent = '';
      crumb.appendChild(el('a', { href: '#' + h2id(0) }, 'Demo & instructions'));
      crumb.appendChild(document.createTextNode(' / '));
      if (sec) { crumb.appendChild(el('a', { href: '#' + h2id(i) }, titles[i])); crumb.appendChild(document.createTextNode(' / ' + sec.textContent)); }
      else crumb.appendChild(document.createTextNode(titles[i]));
      pager.textContent = '';
      if (i > 0) { var p = el('a', { href: '#' + h2id(i - 1) }); p.appendChild(el('small', {}, 'Previous')); p.appendChild(el('b', {}, '← ' + titles[i - 1])); pager.appendChild(p); } else pager.appendChild(el('span', { 'class': 'pg-sp' }));
      if (i < chaps.length - 1) { var n = el('a', { 'class': 'nx', href: '#' + h2id(i + 1) }); n.appendChild(el('small', {}, 'Next')); n.appendChild(el('b', {}, titles[i + 1] + ' →')); pager.appendChild(n); } else pager.appendChild(el('span', { 'class': 'pg-sp' }));
      document.title = titles[i] + ' - Demo & instructions - Box Estimator';
      side.classList.remove('show'); if (menubtn) menubtn.setAttribute('aria-expanded', 'false');
      if (isSub && e) e.scrollIntoView(); else window.scrollTo(0, 0);
      if (fromUser) { var h = q('h2', chaps[i]); if (h && !isSub) h.focus({ preventScroll: true }); }
      spy();
    }
    function route(fromUser) { var id = ''; try { id = decodeURIComponent((location.hash || '').slice(1)); } catch (e) { id = ''; } if (!id || !document.getElementById(id)) id = h2id(0); show(id, fromUser); }
    function spy() {
      var a = q('.chap.active'); if (!a) return;
      var y = window.scrollY + 110, cur = null;
      all('h3', a).forEach(function (h) { if (h.getBoundingClientRect().top + window.scrollY <= y) cur = h.id; });
      all('a', onp).forEach(function (x) { x.classList.toggle('on', x.getAttribute('href') === '#' + cur); });
    }
    window.addEventListener('hashchange', function () { route(true); });
    window.addEventListener('scroll', spy, { passive: true });

    /* ---- the demos: the picture is a poster; the GIF is fetched only when Play is pressed (one demo plays at a time) ---- */
    function reset(st) { var img = q('.demo-img', st); st.classList.remove('playing', 'loading', 'failed'); if (img.getAttribute('src') !== img.dataset.poster) img.src = img.dataset.poster; }
    var runs = 0;
    function isGif(u) { return /\.gif(\?|#|$)/i.test(u || ''); }
    function play(st) {
      all('.demo-stage.playing').forEach(function (o) { if (o !== st) reset(o); });
      var img = q('.demo-img', st), tries = 0;
      st.classList.remove('failed'); st.classList.add('playing', 'loading');
      img.onload = function () { if (isGif(img.src)) st.classList.remove('loading'); };
      /* a GIF that fails once (a dropped connection) is asked for again, up to twice, before the page falls back to the poster */
      img.onerror = function () {
        if (isGif(img.src) && tries++ < 2) { var g = img.dataset.gif, u = g + (g.indexOf('?') < 0 ? '?' : '&') + 'r=' + Date.now(); setTimeout(function () { img.src = u; }, 400); return; }
        st.classList.remove('loading', 'playing'); st.classList.add('failed'); img.src = img.dataset.poster;
      };
      /* a new address each time makes the browser start the GIF from its first frame again (Restart) */
      img.src = img.dataset.gif + (runs++ ? '#r' + runs : '');
    }
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('.demo-play,.demo-restart,.demo-stop'); if (!t) return;
      var st = t.closest('.demo-stage');
      if (t.classList.contains('demo-stop')) { reset(st); var pb = q('.demo-play', st); if (pb) pb.focus(); }
      else if (t.classList.contains('demo-restart')) { var img = q('.demo-img', st); img.removeAttribute('src'); st.classList.add('loading'); setTimeout(function () { play(st); }, 30); }
      else { play(st); var sb = q('.demo-stop', st); if (sb) sb.focus(); }
    });

    /* ---- search over the headings and the text of every chapter ---- */
    var box = q('#q'), res = q('#res');
    function hide() { res.style.display = 'none'; }
    function search() {
      var t = box.value.trim().toLowerCase(); if (t.length < 2) { hide(); return; }
      var out = [], seen = {};
      chaps.forEach(function (c, ci) {
        var cur = q('h2', c);
        all('h2,h3,h4,p,li,td', c).forEach(function (e) {
          if (e.tagName === 'H2' || e.tagName === 'H3') cur = e;
          var tx = e.textContent, at = tx.toLowerCase().indexOf(t);
          if (at > -1 && !seen[cur.id] && out.length < 14) { seen[cur.id] = 1; out.push({ id: cur.id, head: cur.textContent, chap: titles[ci], snip: e === cur ? '' : tx.slice(Math.max(0, at - 40), at + 80) }); }
        });
      });
      res.textContent = '';
      if (!out.length) { var d = el('div', { 'class': 'none-found' }); d.appendChild(el('b', {}, 'Nothing matches')); d.appendChild(el('span', {}, 'Try another word')); res.appendChild(d); }
      out.forEach(function (o) { var a = el('a', { href: '#' + o.id }); a.appendChild(el('b', {}, o.head)); a.appendChild(el('span', {}, o.chap + (o.snip ? ' · …' + o.snip + '…' : ''))); res.appendChild(a); });
      res.style.display = 'block';
    }
    box.addEventListener('input', search);
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { hide(); box.blur(); }
      if (e.key === 'Enter') { var f = q('a[href^="#"]', res); if (f) { location.hash = f.getAttribute('href'); hide(); } }
      if (e.key === 'ArrowDown') { var a = q('a', res); if (a) { e.preventDefault(); a.focus(); } }
    });
    res.addEventListener('keydown', function (e) {
      var a = document.activeElement;
      if (e.key === 'ArrowDown' && a.nextElementSibling) { e.preventDefault(); a.nextElementSibling.focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); if (a.previousElementSibling) a.previousElementSibling.focus(); else box.focus(); }
      if (e.key === 'Escape') { hide(); box.focus(); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '')) { e.preventDefault(); box.focus(); }
      if (e.key === 'Escape' && side.classList.contains('show')) { side.classList.remove('show'); if (menubtn) { menubtn.setAttribute('aria-expanded', 'false'); menubtn.focus(); } }
    });
    document.addEventListener('click', function (e) {
      var inS = e.target.closest && e.target.closest('.srch');
      if (!inS) hide(); else if (e.target.closest('#res a')) setTimeout(hide, 0);
    });
    q('#pr').addEventListener('click', function () { window.print(); });
    if (menubtn) menubtn.addEventListener('click', function () { var s = side.classList.toggle('show'); menubtn.setAttribute('aria-expanded', s ? 'true' : 'false'); });
    route(false);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
