'use strict';
/* ═══════════════════════════════════════════════════════════════════
   similar.js - duplicate prevention and "similar records" suggestions
   for brands, products, categories, units, BOM groups, box (BOM)
   templates and customers.

   Levels
     dup     the same record written differently (case, spaces, punctuation,
             word order, unit spelling). Saving is blocked.
     near    probably the same (typo, one word more). Saving asks / warns.
     related looks alike but differs in a rating (32A / 63A, 2P / 4P, AC / DC).
             Listed while typing only; never blocks, never warns.

   The exact-name checks of the screens stay as they are; this only adds to them.
   The suggestion list is built with textContent and addEventListener (no markup
   from data, no inline handlers).
═══════════════════════════════════════════════════════════════════ */
(function (root) {
  var MAX = 5;

  /* ── normalising ─────────────────────────────────────────────── */
  var UNIT_WORDS = {
    a: 'a', amp: 'a', amps: 'a', ampere: 'a', amperes: 'a', ma: 'ma', ka: 'ka',
    p: 'p', pole: 'p', poles: 'p', v: 'v', volt: 'v', volts: 'v', vdc: 'v dc', vac: 'v ac', kv: 'kv',
    w: 'w', watt: 'w', watts: 'w', kw: 'kw', kwp: 'kwp', wp: 'wp', va: 'va', kva: 'kva', hz: 'hz',
    sqmm: 'sqmm', mm: 'mm', cm: 'cm', m: 'm', mt: 'm', mtr: 'm', mtrs: 'm', meter: 'm', meters: 'm', metre: 'm', metres: 'm',
    kg: 'kg', kgs: 'kg', way: 'way', ways: 'way', string: 'string', strings: 'string', mppt: 'mppt',
    c: 'c', core: 'c', cores: 'c', ph: 'ph', phase: 'ph', 'in': 'in', out: 'out'
  };
  var UNIT_RE = new RegExp('(\\d)\\s*-?\\s*(' + Object.keys(UNIT_WORDS).sort(function (a, b) { return b.length - a.length; }).join('|') + ')(?![a-z0-9])', 'g');
  /* whole names in the Units list */
  var UNIT_NAMES = {
    mt: 'm', mtr: 'm', mtrs: 'm', meter: 'm', meters: 'm', metre: 'm', metres: 'm',
    no: 'nos', number: 'nos', numbers: 'nos', pc: 'pcs', piece: 'pcs', pieces: 'pcs', kgs: 'kg', kilogram: 'kg', kilograms: 'kg',
    sets: 'set', pkts: 'pkt', packet: 'pkt', packets: 'pkt', ltr: 'l', ltrs: 'l', litre: 'l', litres: 'l', liter: 'l', liters: 'l',
    boxes: 'box', rolls: 'roll', pairs: 'pair', feet: 'ft', foot: 'ft', bundles: 'bundle', bdl: 'bundle', units: 'unit'
  };
  var VARIANTS = [['ac', 'dc'], ['sp', 'dp', 'tp', 'tpn', 'fp', 'spn'], ['male', 'female'], ['plus', 'minus']];

  function tokens(value) {
    var s = String(value == null ? '' : value);
    if (s.normalize) s = s.normalize('NFKC');                       // "mm²" -> "mm2"
    s = s.toLowerCase()
      .replace(/\(\s*\+\s*\)|\+\s*ve(?![a-z])/g, ' plus ')           // polarity is a rating, not punctuation
      .replace(/\(\s*-\s*\)|-\s*ve(?![a-z])|\s-\s*$/g, ' minus ')
      .replace(/\+/g, ' plus ')
      .replace(/&/g, ' and ')
      .replace(/(\d),(?=\d{3}(\D|$))/g, '$1')                        // 1,000 -> 1000
      .replace(/(^|\s)\.(?=\d)/g, '$10.')                            // .5 -> 0.5
      .replace(/(\d+)\.0+(?!\d)/g, '$1')
      .replace(/(\d+\.\d*?[1-9])0+(?!\d)/g, '$1')
      .replace(/(^|[^a-z])sq(?:uare)?[\s.\-]*(?:mm|millimet(?:er|re)s?)(?![a-z])/g, '$1 sqmm')
      .replace(/mm\s?\^2|mm2(?![0-9a-z])/g, 'sqmm')
      .replace(/(\d)\s*sq(?!\s*\.?\s*(?:ft|feet|m(?![a-z])))(?![a-z])/g, '$1 sqmm')
      .replace(/(\d)\s*(in|out)(?=\d)/g, '$1$2 ')                    // 2in1out
      .replace(UNIT_RE, function (m, d, u) { return d + UNIT_WORDS[u]; })
      .replace(/(\d(?:\.\d+)?[a-z]{0,4})\s*[x×*]\s*(?=\d)/g, '$1x')  // 4 x 6 keeps its order
      .replace(/[.\/\-](?!\d)/g, ' ')
      .replace(/(^|[^\d])[.\/\-]/g, '$1 ');
    /* a hyphen / slash stays only between two numbers or after a number ("4-6", "230/400") */
    return s.split(/[^\p{L}\p{N}\p{M}.\/\-]+/u).filter(Boolean);
  }
  /* word order does not matter, except where it carries meaning ("AC to DC", two bare numbers, two values of one unit) */
  function orderMatters(toks) {
    var bare = 0, seen = Object.create(null);
    for (var i = 0; i < toks.length; i++) {
      if (toks[i] === 'to') return true;
      if (/^[\d.\/\-]+$/.test(toks[i])) bare++;
      var m = /^[\d.]+([a-z]+)$/.exec(toks[i]);
      if (m) { if (seen[m[1]]) return true; seen[m[1]] = 1; }
    }
    return bare > 1;
  }
  function profile(name, kind) {
    var t = tokens(name);
    if (kind === 'unit' && t.length) { var u = t.join(''); t = [Object.prototype.hasOwnProperty.call(UNIT_NAMES, u) ? UNIT_NAMES[u] : u]; }
    var sq = '';
    t.forEach(function (x) { sq += (/\d$/.test(sq) && /^\d/.test(x) ? '|' : '') + x; });
    return { toks: t, sq: sq, key: (orderMatters(t) ? t : t.slice().sort()).join(' ') };
  }
  function sameProfile(a, b) { return !!a.sq && !!b.sq && (a.key === b.key || a.sq === b.sq); }
  function sameName(a, b, kind) { return sameProfile(profile(a, kind), profile(b, kind)); }

  /* ── comparing ───────────────────────────────────────────────── */
  function digitsOf(p) { return p.toks.filter(function (x) { return /\d/.test(x); }); }
  function subset(a, b) { return a.every(function (x) { return b.indexOf(x) >= 0; }); }
  /* true when the two carry different ratings / variants: then they are different items */
  function conflict(a, b) {
    var x = digitsOf(a), y = digitsOf(b);
    if (x.length && y.length && !subset(x, y) && !subset(y, x)) return true;
    /* the same words in another order where the order says something ("AC to DC", "String 2 Box 1") */
    if (orderMatters(a.toks) && a.toks.join(' ') !== b.toks.join(' ') && a.toks.slice().sort().join(' ') === b.toks.slice().sort().join(' ')) return true;
    return VARIANTS.some(function (g) {
      var m = a.toks.filter(function (t) { return g.indexOf(t) >= 0; }), n = b.toks.filter(function (t) { return g.indexOf(t) >= 0; });
      return !!m.length && !!n.length && !(subset(m, n) && subset(n, m));
    });
  }
  function grams(s) { var p = '  ' + s + ' ', out = []; for (var i = 0; i < p.length - 2; i++) out.push(p.substr(i, 3)); return out; }
  function dice(a, b) {
    if (!a.length || !b.length) return 0;
    var left = b.slice(), n = 0;
    a.forEach(function (x) { var i = left.indexOf(x); if (i >= 0) { n++; left.splice(i, 1); } });
    return 2 * n / (a.length + b.length);
  }
  /* 1 - (edit distance / longer length), a swap of two neighbours counts as one */
  function editRatio(a, b) {
    var n = a.length, m = b.length, max = Math.max(n, m);
    if (!n || !m || Math.abs(n - m) > max * 0.25 || max > 80) return 0;
    var d = [], i, j;
    for (i = 0; i <= n; i++) { d[i] = [i]; }
    for (j = 1; j <= m; j++) d[0][j] = j;
    for (i = 1; i <= n; i++) for (j = 1; j <= m; j++) {
      var c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return 1 - d[n][m] / max;
  }
  /* { level: 'dup'|'near'|'related'|null, score } for two profiles; typed = the first one */
  function compare(a, b) {
    if (!a.sq || !b.sq) return { level: null, score: 0 };
    if (sameProfile(a, b)) return { level: 'dup', score: 2 };
    var words = dice(a.toks, b.toks), tri = dice(grams(a.sq), grams(b.sq)), edit = editRatio(a.sq, b.sq);
    var score = Math.max(words, tri, edit);
    if (a.sq.length >= 2 && b.sq.indexOf(a.sq) === 0) score = Math.max(score, 0.7);
    else if (a.sq.length >= 3 && b.sq.indexOf(a.sq) >= 0) score = Math.max(score, 0.55);
    else if (a.sq.length >= 3 && a.toks.every(function (t) { return b.toks.some(function (u) { return u.indexOf(t) === 0; }); })) score = Math.max(score, 0.55);
    var near = !conflict(a, b) && (
      (edit >= 0.8 && Math.min(a.sq.length, b.sq.length) >= 4) ||
      (words >= 0.66 && (subset(a.toks, b.toks) || subset(b.toks, a.toks))) ||
      (tri >= 0.8));
    return { level: near ? 'near' : (score >= 0.5 ? 'related' : null), score: score };
  }

  /* ── records of each kind ────────────────────────────────────── */
  var LABEL = { brand: 'brand', product: 'product', cat: 'category', unit: 'unit', group: 'BOM group', bom: 'template', customer: 'customer' };
  function db() { return typeof DB !== 'undefined' && DB ? DB : {}; }
  function str(v) { return v == null ? '' : String(v); }
  function list(kind) {
    var d = db();
    if (kind === 'brand') return d.brands || [];
    if (kind === 'product') return d.products || [];
    if (kind === 'bom') return d.boms || [];
    if (kind === 'customer') return (d.customers || []).filter(function (c) { return !c.archived; });
    if (kind === 'cat') return typeof _catsAll === 'function' ? _catsAll() : (d.product_cats || []);
    if (kind === 'unit') return d.units || [];
    if (kind === 'group') return d.bomGroups || [];
    return [];
  }
  function nameOf(kind, r) { return typeof r === 'string' ? r : str(r && (kind === 'customer' ? r.name : r.n)); }
  function isSelf(kind, r, orig) {
    if (orig == null || orig === '') return false;
    if (typeof r === 'string') return r === (typeof orig === 'string' ? orig : nameOf(kind, orig));
    if (typeof orig === 'string') return nameOf(kind, r) === orig;
    return orig.id != null && orig.id !== '' && String(r.id) === String(orig.id);
  }
  function phone(v) { return str(v).replace(/\D/g, '').slice(-10); }
  /* two customers with one name are different people when a detail is filled on both and differs */
  function customerDiffers(a, b) {
    var f = function (v) { return profile(v).key; };
    return ['firm', 'city', 'gstin', 'phone'].some(function (k) {
      var x = k === 'phone' ? phone(a[k]) : f(a[k]), y = k === 'phone' ? phone(b[k]) : f(b[k]);
      return !!x && !!y && x !== y;
    });
  }
  /* level of one candidate record; mine = { size, spec, ... } of what is being saved (optional, not given while typing) */
  function judge(kind, name, mine, rec) {
    var a = profile(name, kind), b = profile(nameOf(kind, rec), kind), r = compare(a, b);
    if (kind === 'customer' && r.level === 'dup' && mine && customerDiffers(mine, rec)) r = { level: 'near', score: r.score };
    if (kind === 'product' && mine) {
      var s1 = profile(mine.size).key, s2 = profile(rec.size).key;
      var full = sameName(name + ' ' + str(mine.size), rec.n + ' ' + str(rec.size));
      var p1 = profile(mine.spec), p2 = profile(rec.spec);
      var specClash = !!p1.sq && !!p2.sq && conflict(p1, p2);
      var sizeClash = !!s1 && !!s2 && s1 !== s2 && !full;
      if (r.level === 'dup') { if (specClash || sizeClash) r = { level: 'related', score: 1 }; else if (s1 !== s2 && !full) r = { level: 'near', score: 1 }; }
      else if (full && !specClash) r = { level: 'dup', score: 2 };
      else if (r.level === 'near' && (specClash || sizeClash)) r = { level: 'related', score: r.score };
    }
    return r;
  }
  /* all look-alikes of `name`, best first. opts: { orig, rec: {size, spec} or the customer, list } */
  function matches(kind, name, opts) {
    opts = opts || {};
    var out = [];
    (opts.list || list(kind)).forEach(function (rec) {
      if (isSelf(kind, rec, opts.orig)) return;
      var r = judge(kind, name, opts.rec, rec);
      if (r.level) out.push({ level: r.level, score: r.score, name: nameOf(kind, rec), rec: rec });
    });
    var rank = { dup: 0, near: 1, related: 2 };
    return out.sort(function (x, y) { return rank[x.level] - rank[y.level] || y.score - x.score || x.name.localeCompare(y.name); });
  }
  function suggest(kind, name, opts) { return str(name).trim().length < 2 && kind !== 'unit' ? [] : matches(kind, name, opts).slice(0, MAX); }
  /* what saving `name` would do. A record whose name did not really change is left alone (older data may hold look-alikes). */
  function check(kind, name, opts) {
    opts = opts || {};
    var orig = opts.orig;
    if (orig != null && orig !== '' && sameName(name, nameOf(kind, orig), kind)) return { dup: null, near: [] };
    var m = matches(kind, name, opts);
    return {
      dup: m.filter(function (x) { return x.level === 'dup'; })[0] || null,
      near: m.filter(function (x) { return x.level === 'near'; }).slice(0, MAX)
    };
  }

  /* ── messages and the save hooks ─────────────────────────────── */
  function say(msg, type) { if (typeof toast === 'function') toast(msg, 6000, type || 'warning'); }
  function q(s) { return '"' + s + '"'; }
  function dupText(kind, name, hit) { return q(name) + ' is the same as the ' + LABEL[kind] + ' ' + q(hit.name) + ' that already exists. Use that one instead.'; }
  var acked = Object.create(null);
  /* for Add / Save buttons: true = go on. A near match asks first and calls retry() when the person says "Save anyway". */
  function allow(kind, name, opts, retry) {
    var res = check(kind, name, opts);
    if (res.dup) { say(dupText(kind, name, res.dup)); return false; }
    if (!res.near.length) return true;
    var sig = kind + '|' + name;
    if (acked[sig]) return true;
    askConfirm('Similar ' + LABEL[kind] + ' already there: ' + res.near.map(function (x) { return q(x.name); }).join(', ') + '. Save ' + q(name) + ' anyway?',
      { title: 'Similar name found', okLabel: 'Save anyway' }, function () { acked[sig] = 1; try { retry(); } finally { delete acked[sig]; } });
    return false;
  }
  /* for inline renames: true = blocked (the caller puts the old name back). A near match is saved with a warning. */
  function blocks(kind, name, opts) {
    var res = check(kind, name, opts);
    if (res.dup) { say(dupText(kind, name, res.dup)); return true; }
    if (res.near.length) say('Please check: ' + q(name) + ' looks like ' + res.near.map(function (x) { return q(x.name); }).join(', ') + '.');
    return false;
  }

  /* ── CSV import preview: adds errors / warnings to the report for new or renamed names ── */
  var IMPORT_SETS = { brands: [['brand', 'brands']], products: [['product', 'products'], ['unit', 'units'], ['cat', 'product_cats']], boms: [['bom', 'boms'], ['group', 'bomGroups']] };
  var NEAR_BUDGET = 400000;
  function checkImport(kind, current, next, report) {
    (IMPORT_SETS[kind] || []).forEach(function (set) {
      var k = set[0], cur = (current && current[set[1]]) || [], nxt = (next && next[set[1]]) || [];
      var before = Object.create(null);
      cur.forEach(function (r) { before[typeof r === 'string' ? r : String(r.id)] = nameOf(k, r); });
      var fresh = nxt.map(function (r) {
        if (typeof r === 'string') return before[r] === undefined;
        var was = before[String(r.id)];
        return was === undefined || !sameName(was, r.n, k);
      });
      var total = fresh.filter(Boolean).length;
      if (!total) return;
      var profs = nxt.map(function (r) { return profile(nameOf(k, r), k); });
      var withNear = total * nxt.length <= NEAR_BUDGET;
      if (!withNear) report.warnings.push({ row: '-', msg: 'Large file: only exact look-alikes of ' + LABEL[k] + ' names were checked.' });
      var byKey = Object.create(null);
      nxt.forEach(function (r, i) { if (!fresh[i] && profs[i].sq) { byKey['k' + profs[i].key] = i; byKey['s' + profs[i].sq] = i; } });
      nxt.forEach(function (r, i) {
        if (!fresh[i] || !profs[i].sq) return;
        var name = nameOf(k, r), nearNames = [], dupName = null;
        var judged = function (j) { return judge(k, name, k === 'product' ? r : null, nxt[j]).level; };
        if (withNear) {
          for (var j = 0; j < nxt.length && !dupName; j++) {
            if (j === i || (fresh[j] && j > i)) continue;            // a pair inside the file is reported once
            var lv = judged(j);
            if (lv === 'dup') dupName = nameOf(k, nxt[j]);
            else if (lv === 'near' && nearNames.length < 3) nearNames.push(nameOf(k, nxt[j]));
          }
        } else {
          var hit = byKey['k' + profs[i].key]; if (hit === undefined) hit = byKey['s' + profs[i].sq];
          if (hit !== undefined && judged(hit) === 'dup') dupName = nameOf(k, nxt[hit]);
          byKey['k' + profs[i].key] = i; byKey['s' + profs[i].sq] = i;
        }
        if (dupName !== null) report.errors.push({ row: '-', msg: 'Duplicate ' + LABEL[k] + ': ' + q(name) + ' is the same as ' + q(dupName) + '. Use that name or remove the row.' });
        else if (nearNames.length) report.warnings.push({ row: '-', msg: 'Similar ' + LABEL[k] + ': ' + q(name) + ' looks like ' + nearNames.map(q).join(', ') + '.' });
      });
    });
    return report;
  }

  /* ── the suggestion list under a name box ────────────────────── */
  var BY_ID = { 'nb-name': 'brand', 'np-name': 'product', 'np-newcat': 'cat', 'nc-name': 'cat', 'nu-name': 'unit', 'gg-new': 'group', 'bb-name': 'bom', 'st-n': 'bom', 'c-name': 'customer' };
  var BY_LABEL = { 'Brand name': 'brand', 'Product name': 'product', 'Category name': 'cat', 'Unit': 'unit', 'Group name': 'group' };
  /* { kind, orig, inline } for an input that holds a name, else null */
  function fieldOf(el) {
    if (!el || el.tagName !== 'INPUT') return null;
    if (el.id && BY_ID[el.id]) {
      var orig = el.id === 'bb-name' || el.id === 'np-name' ? str(el.defaultValue) : '';
      if (el.id === 'c-name') orig = typeof _cwOrig !== 'undefined' ? _cwOrig : null;
      return { kind: BY_ID[el.id], orig: orig, inline: false };
    }
    var kind = BY_LABEL[el.getAttribute('aria-label')], d = el.dataset || {};
    if (!kind) return null;
    if (kind === 'brand' || kind === 'product') {
      if (d.id === undefined) return null;
      return { kind: kind, orig: list(kind).filter(function (r) { return String(r.id) === String(d.id); })[0] || str(el.defaultValue), inline: true };
    }
    if (kind === 'group') return d.i === undefined ? null : { kind: kind, orig: str(list(kind)[+d.i]), inline: true };
    return d.old === undefined ? null : { kind: kind, orig: d.old, inline: true };
  }

  var panel = null, anchor = null;
  function hide() { if (panel && panel.parentNode) panel.parentNode.removeChild(panel); panel = null; anchor = null; }
  function focusByValue(label, value) {
    setTimeout(function () {
      var all = document.querySelectorAll('input[aria-label="' + label + '"]');
      for (var i = 0; i < all.length; i++) if (all[i].value === value) { all[i].focus(); if (all[i].scrollIntoView) all[i].scrollIntoView({ block: 'center' }); return; }
    }, 60);
  }
  /* "use that one instead" */
  function openRecord(kind, rec) {
    var name = nameOf(kind, rec);
    if (kind === 'group') { focusByValue('Group name', name); return; }
    if (kind === 'customer') { if (typeof openEditCustomer === 'function') openEditCustomer(rec.id); return; }
    if (typeof closeMo === 'function') closeMo();
    if (kind === 'product') { if (typeof openAddProductMo === 'function') openAddProductMo(rec.id); return; }
    if (kind === 'bom') { if (typeof openBomBuilder === 'function') openBomBuilder(rec.id); return; }
    if (typeof switchMTab !== 'function') return;
    if (kind === 'brand') { brandSearch = name; brandCatFilter = ''; brandNoPrice = false; switchMTab('brands'); focusByValue('Brand name', name); }
    else if (kind === 'cat') { switchMTab('cats'); focusByValue('Category name', name); }
    else if (kind === 'unit') { switchMTab('units'); focusByValue('Unit', name); }
  }
  function show(input) {
    var f = fieldOf(input);
    if (!f) return;
    var value = str(input.value).trim();
    var found = value && !(f.inline && value === input.defaultValue) ? suggest(f.kind, value, { orig: f.orig }) : [];
    hide();
    if (!found.length) return;
    anchor = input;
    panel = document.createElement('div');
    panel.id = 'sim-list';
    panel.className = 'dropdown-menu show';
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', 'Similar ' + LABEL[f.kind] + ' names');
    var head = document.createElement('div');
    head.className = 'tx-xs tx-m';
    head.style.padding = '4px 12px';
    head.textContent = 'Already there (click to open):';
    panel.appendChild(head);
    found.forEach(function (m) {
      var b = document.createElement('button'), r = m.rec;
      var more = f.kind === 'product' ? [r.size, r.spec] : f.kind === 'customer' ? [r.firm, r.city] : [];
      b.type = 'button';
      b.className = 'dropdown-item';
      b.textContent = [m.name].concat(more.filter(Boolean)).join(' · ') + (m.level === 'dup' ? ' (same name)' : '');
      b.addEventListener('click', function () {
        if (f.inline) input.value = input.defaultValue;            // the half-typed name is not saved
        hide();
        openRecord(f.kind, r);
      });
      panel.appendChild(b);
    });
    /* pressing inside the list must not blur the box (a blur would save an inline rename) */
    panel.addEventListener('mousedown', function (e) { e.preventDefault(); });
    var box = input.getBoundingClientRect();
    var st = panel.style;
    st.position = 'fixed'; st.margin = '0'; st.zIndex = '1900';
    st.top = (box.bottom + 2) + 'px'; st.left = box.left + 'px';
    st.minWidth = box.width + 'px'; st.maxWidth = 'calc(100vw - 16px)';
    st.maxHeight = '240px'; st.overflow = 'auto';
    document.body.appendChild(panel);
  }
  function wire(doc) {
    doc.addEventListener('input', function (e) { show(e.target); });
    doc.addEventListener('focusout', function (e) {
      if (e.target !== anchor) return;
      var was = anchor;
      setTimeout(function () { if (anchor === was && !(panel && panel.contains(doc.activeElement))) hide(); }, 150);
    });
    doc.addEventListener('keydown', function (e) {
      if (!panel) return;
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); hide(); }
      else if (e.key === 'Enter' || e.key === 'Tab') { if (e.target === anchor) hide(); }
      else if (e.key === 'ArrowDown' && e.target === anchor && !(fieldOf(anchor) || {}).inline) { e.preventDefault(); var b = panel.querySelector('button'); if (b) b.focus(); }
    }, true);
    doc.addEventListener('click', function (e) { if (panel && e.target !== anchor && !panel.contains(e.target)) hide(); }, true);
    doc.addEventListener('scroll', function (e) { if (panel && e.target !== panel) hide(); }, true);
  }

  var Similar = {
    tokens: tokens, profile: profile, sameName: sameName, conflict: function (a, b) { return conflict(profile(a), profile(b)); },
    matches: matches, suggest: suggest, check: check, allow: allow, blocks: blocks, checkImport: checkImport,
    fieldOf: fieldOf, hide: hide, MAX: MAX
  };
  root.Similar = Similar;
  if (typeof module !== 'undefined' && module.exports) module.exports = Similar;
  if (typeof document !== 'undefined' && document.addEventListener) wire(document);
})(typeof window !== 'undefined' ? window : this);
