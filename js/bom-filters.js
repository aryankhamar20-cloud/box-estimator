/* BomFilters: the side filters beside the BOM cards on New Quote, step 1.
   Type comes from the BOM group. Every other value is the BOM's filled field (t.attrs) first; without it, in/out, voltage,
   phase and ampere are read from the BOM name, specs and tags, and from its products only when the box itself does not say,
   with the same text rules as the search (js/search-match.js).
   Protection type, IP rating, capacity and a DC box's ampere are offered once a box of the ticked type has the field filled.
   Which groups exist follows the field definitions (js/bom-attrs.js): a field marked as a filter, built in or added by the admin.
   OR inside a group, AND between groups. A type-only group (voltage, ampere...) narrows only the types it belongs to. */
(function (root) {
  'use strict';
  var SM = typeof module !== 'undefined' && module.exports ? require('./search-match.js') : root.SearchMatch;

  var TITLES = { type: 'Type', io: 'In / Out', v: 'Voltage', ph: 'Phase', a: 'Ampere', prot: 'Protection type', ip: 'IP rating',
    kw: 'Capacity (kW)', brand: 'Brand', price: 'Price (cost)' };
  var READ = ['io', 'v', 'ph', 'a'];                   /* offered by the box type, as written anywhere */
  var BUILTIN = { io: ['in', 'out'], v: ['vdc'], ph: ['ph'], a: ['mcb', 'amp'], prot: ['prot'], ip: ['ip'], kw: ['kw'] };   /* group: the fields behind it */
  var OWN = ['in', 'out', 'vdc', 'ph', 'mcb', 'amp', 'prot', 'ip', 'kw'];
  var PROT = ['Fuse', 'DC MCB', 'DC Isolator'], PROT_WORD = { 'Fuse': 'fuse', 'DC MCB': 'mcb', 'DC Isolator': 'isolator' };
  var PRICES = [
    { value: 'p1', to: 2500, label: 'Under ₹2,500' },
    { value: 'p2', to: 5000, label: '₹2,500 to ₹5,000' },
    { value: 'p3', to: 10000, label: '₹5,000 to ₹10,000' },
    { value: 'p4', to: 25000, label: '₹10,000 to ₹25,000' },
    { value: 'p5', to: 50000, label: '₹25,000 to ₹50,000' },
    { value: 'p6', to: Infinity, label: '₹50,000 and above' }
  ];

  function has(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function byId(list) { var m = {}; (list || []).forEach(function (x) { m['_' + x.id] = x; }); return m; }
  function uniq(list) { var out = []; list.forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); }); return out; }
  function num(a, b) { return parseFloat(a) - parseFloat(b); }
  function definitions() {
    var D = root.BomAttrs || (typeof module !== 'undefined' && module.exports ? require('./bom-attrs.js') : null);
    return D ? D.defs() : [];
  }
  function defOf(list, key) { for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i]; return null; }
  function usable(f) { return !!f && f.active && f.filter; }
  /* a filter field with no group of its own gets one, keyed 'f:<field>' */
  function added(list) { return list.filter(function (f) { return usable(f) && OWN.indexOf(f.key) < 0; }); }
  /* every group that belongs to a type */
  function specific(list) {
    return Object.keys(BUILTIN).filter(function (k) { return !list.length || BUILTIN[k].some(function (key) { return usable(defOf(list, key)); }); })
      .concat(added(list).map(function (f) { return 'f:' + f.key; }));
  }

  /* ── what one BOM says ────────────────────────────────────────── */
  /* "ACDB 1Ph" and "ACDB 3Ph" are one type: the phase has its own filter */
  function typeOf(group) {
    var g = String(group == null ? '' : group);
    return g.replace(/\b(1|3|single|three)[\s-]*(ph|phase)\b/ig, ' ').replace(/\s+/g, ' ').trim() || g.trim() || 'Other';
  }
  function rates(text) {
    var out = {};
    String(text).split(' ').forEach(function (w) {
      var m = /^(\d+(?:\.\d+)?)(ph|in|out|ch|kw|v|a)$/.exec(w);
      if (m) (out[m[2]] || (out[m[2]] = [])).push(String(parseFloat(m[1])));
    });
    Object.keys(out).forEach(function (k) { out[k] = uniq(out[k]).sort(num); });
    return out;
  }
  function inOut(r) {
    var out = [];
    if (r['in'] && r.out) r['in'].forEach(function (i) { r.out.forEach(function (o) { out.push(i + 'x' + o); }); });
    else if (r['in']) r['in'].forEach(function (i) { out.push(i + 'x'); });
    else if (r.out) r.out.forEach(function (o) { out.push('x' + o); });
    else if (r.ch) r.ch.forEach(function (c) { out.push('c' + c); });
    return out;
  }
  function facts(t, products, brands, list) {
    var text = [t.n, t.cat, t.specs, (t.tags || []).join(' ')].map(SM.norm).join(' '), own = rates(text);
    var at = SM.attrs(t), dc = SM.boxKind(t.cat) === 'dc';
    var filled = function (v, read) { return v ? [String(parseFloat(v))] : read; };
    var parts = [], names = [];
    (t.items || []).forEach(function (it) {
      var p = products['_' + it.pid] || {}, b = brands['_' + it.bid] || {};
      parts.push(SM.norm(p.n || ''), SM.norm(p.size || ''));
      if (b.n) names.push(b.n);
    });
    var inner = rates(parts.join(' '));
    var io = { 'in': filled(at['in'], own['in']), out: filled(at.out, own.out), ch: own.ch };
    if (at.out && !io['in']) io['in'] = own.ch;
    var words = ' ' + text + ' ', ip = / ip(54|65|66|67) /.exec(words), amp = at.amp || at.mcb;
    var prot = dc ? PROT.filter(function (p) { return words.indexOf(' ' + PROT_WORD[p] + ' ') >= 0; }) : [];
    var out = {
      type: typeOf(t.cat), io: inOut(io), v: filled(at.vdc, own.v || inner.v || []), ph: filled(at.ph, own.ph || inner.ph || []),
      a: filled(amp, own.a || inner.a || []), prot: at.prot ? [at.prot] : prot, ip: at.ip ? [at.ip] : ip ? ['IP' + ip[1]] : [],
      kw: filled(at.kw, own.kw || []), brand: uniq(names), price: [],
      stated: { a: !!amp, prot: !!at.prot, ip: !!at.ip, kw: !!at.kw }   /* filled fields: what may add a group */
    };
    added(list || definitions()).forEach(function (f) {
      var v = at[f.key], k = 'f:' + f.key;
      out[k] = !v ? [] : f.type === 'multi' ? v.split(',').map(function (x) { return x.trim(); }).filter(Boolean) : [v];
      out.stated[k] = !!v;
    });
    return out;
  }
  function priceOf(cost) {
    for (var i = 0; i < PRICES.length; i++) if (cost < PRICES[i].to) return PRICES[i].value;
    return PRICES[PRICES.length - 1].value;
  }

  /* ── which filters belong to a type ───────────────────────────── */
  function relevant(type, all, list) {
    var read = readFor(type, all);
    return specific(list || definitions()).filter(function (k) {
      return read.indexOf(k) >= 0 || all.some(function (f) { return f.type === type && !!(f.stated && f.stated[k]); });
    });
  }
  function readFor(type, all) {
    var t = String(type).toLowerCase(), ac = /acdb|\bac\b|\blt\b|isolator|changeover/.test(t);
    if (ac && /combiner/.test(t)) return ['io', 'ph', 'a'];
    if (/dcdb|\bdc\b|smb|ajb|string|combiner/.test(t)) return ['io', 'v'];
    if (ac) return ['ph', 'a'];
    return READ.filter(function (k) { return all.some(function (f) { return f.type === type && f[k].length; }); });   /* an unknown group: what its boxes state */
  }

  function label(key, value, list) {
    if (key.indexOf('f:') === 0) {
      var f = defOf(list, key.slice(2));
      return !f ? value : f.type === 'tick' ? 'Yes' : value + (f.unit && value !== 'None' ? ' ' + f.unit : '');
    }
    if (key === 'v') return value + ' V';
    if (key === 'a') return value + ' A';
    if (key === 'ph') return value + ' Phase';
    if (key === 'kw') return value + ' kW';
    if (key === 'price') return PRICES.filter(function (p) { return p.value === value; })[0].label;
    if (key === 'io') {
      if (value.charAt(0) === 'c') return value.slice(1) + ' Strings';
      var x = value.split('x');
      return [x[0] ? x[0] + ' In' : '', x[1] ? x[1] + ' Out' : ''].join(' ').trim();
    }
    return value;
  }
  function title(key, list) {
    var f = defOf(list, key.indexOf('f:') === 0 ? key.slice(2) : key === 'prot' || key === 'ip' || key === 'kw' ? key : '');
    return f ? f.label : TITLES[key];
  }
  function order(key, values, list) {
    if (key === 'type') return values;
    var f = defOf(list, key.indexOf('f:') === 0 ? key.slice(2) : key === 'prot' ? key : '');
    if (f && (f.type === 'choice' || f.type === 'multi')) return values.sort(function (a, b) { return f.options.indexOf(a) - f.options.indexOf(b); });
    if (f && f.type !== 'number') return values.sort(function (a, b) { return a.localeCompare(b); });
    if (key === 'brand') return values.sort(function (a, b) { return a.localeCompare(b); });
    if (key === 'price' || key === 'ip') return values.sort();
    if (key === 'io') {
      var rank = function (v) { var x = v.replace(/^c/, '').split('x'); return (v.charAt(0) === 'c' ? 1e6 : 0) + (parseFloat(x[0]) || 0) * 1000 + (parseFloat(x[1]) || 0); };
      return values.sort(function (a, b) { return rank(a) - rank(b); });
    }
    return values.sort(num);
  }

  /* ── the panel ────────────────────────────────────────────────── */
  /* input: { all: every BOM offered, pool: the BOMs the search left, products, brands, cost: function(t) or null (no cost rights), sel }
     sel = { key: { value: true } }; values that no longer exist are removed from it.
     Returns { groups: [{ key, title, options: [{ value, label, count, on }] }], match(t), active } */
  function model(input) {
    var list = definitions(), SPECIFIC = specific(list), KEYS = ['type'].concat(SPECIFIC, ['brand', 'price']);
    var sel = input.sel || {}, products = byId(input.products), brands = byId(input.brands), cache = new Map();
    function of(t) {
      var f = cache.get(t);
      if (!f) { f = facts(t, products, brands, list); if (input.cost) f.price = [priceOf(input.cost(t))]; cache.set(t, f); }
      return f;
    }
    var all = (input.all || []).map(of), pool = (input.pool || input.all || []).map(of);
    var types = uniq(all.map(function (f) { return f.type; }));
    var rel = {};
    types.forEach(function (t) { rel['_' + t] = relevant(t, all, list); });
    Object.keys(sel).forEach(function (k) { if (KEYS.indexOf(k) < 0) delete sel[k]; });    /* a filter the admin has switched off */
    var ticked = function (key) { return sel[key] ? Object.keys(sel[key]) : []; };
    var keep = function (key, ok) {
      ticked(key).forEach(function (v) { if (ok.indexOf(v) < 0) delete sel[key][v]; });
      if (sel[key] && !Object.keys(sel[key]).length) delete sel[key];
    };
    keep('type', types);
    var chosen = ticked('type');
    var active = KEYS.filter(function (k) {
      if (k === 'type' || k === 'brand') return true;
      if (k === 'price') return !!input.cost;
      return chosen.some(function (t) { return rel['_' + t].indexOf(k) >= 0; });
    });
    /* every value the catalogue holds for a group (a type-only group: of the ticked types it belongs to) */
    function values(key, list) {
      var out = [];
      list.forEach(function (f) {
        if (SPECIFIC.indexOf(key) >= 0 && !(chosen.indexOf(f.type) >= 0 && rel['_' + f.type].indexOf(key) >= 0)) return;
        out = out.concat(key === 'type' ? [f.type] : f[key]);
      });
      return uniq(out);
    }
    KEYS.forEach(function (k) {
      if (active.indexOf(k) < 0) delete sel[k];
      else if (k !== 'type') keep(k, k === 'price' ? PRICES.map(function (p) { return p.value; }) : values(k, all));
    });
    function passes(f, except) {
      return active.every(function (k) {
        if (k === except || !sel[k]) return true;
        if (SPECIFIC.indexOf(k) >= 0 && rel['_' + f.type].indexOf(k) < 0) return true;
        return (k === 'type' ? [f.type] : f[k]).some(function (v) { return has(sel[k], v); });
      });
    }
    var groups = active.map(function (key) {
      var found = order(key, uniq(values(key, all).concat(ticked(key))), list);
      var options = found.map(function (value) {
        var count = pool.filter(function (f) {
          if (SPECIFIC.indexOf(key) >= 0 && !(chosen.indexOf(f.type) >= 0 && rel['_' + f.type].indexOf(key) >= 0)) return false;
          return (key === 'type' ? [f.type] : f[key]).indexOf(value) >= 0 && passes(f, key);
        }).length;
        return { value: value, label: label(key, value, list), count: count, on: has(sel[key], value) };
      }).filter(function (o) { return o.count || o.on || key === 'type'; });
      return { key: key, title: title(key, list), options: options };
    }).filter(function (g) { return g.options.length; });
    return { groups: groups, match: function (t) { return passes(of(t)); }, active: KEYS.reduce(function (n, k) { return n + ticked(k).length; }, 0) };
  }

  /* ── screen ───────────────────────────────────────────────────── */
  var state = {}, shown = null, KEY = 'be_s1_filters';

  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function open() {
    if (shown === null) { try { shown = root.localStorage.getItem(KEY) !== 'hide'; } catch (e) { shown = true; } }
    return shown;
  }
  function count() { return Object.keys(state).reduce(function (n, k) { return n + Object.keys(state[k]).length; }, 0); }
  function clear() { state = {}; }
  function panelHtml(m) {
    return '<aside class="bf-panel" aria-label="Filters"' + (open() ? '' : ' hidden') + '>' +
      '<div class="bf-hd"><span class="bf-title">Filters</span>' +
      (m.active ? '<button type="button" class="btn btn-secondary bf-clear" onclick="BomFilters.clearAll()">Clear</button>' : '') + '</div>' +
      m.groups.map(function (g) {
        return '<div class="bf-group" role="group" aria-label="' + h(g.title) + '"><div class="bf-gt">' + h(g.title) + '</div>' + g.options.map(function (o) {
          return '<label class="bf-opt" data-info=""><input type="checkbox" data-g="' + h(g.key) + '" data-v="' + h(o.value) + '"' + (o.on ? ' checked' : '') +
            ' onchange="BomFilters.toggle(this.dataset.g,this.dataset.v,this.checked)"><span class="bf-lbl">' + h(o.label) + '</span>' +
            '<span class="bf-n">' + Number(o.count) + '</span></label>';
        }).join('') + '</div>';
      }).join('') + '</aside>';
  }
  function view(all, pool, db, cost) {
    var m = model({ all: all, pool: pool, products: db.products, brands: db.brands, cost: cost, sel: state });
    return { match: m.match, active: m.active, html: panelHtml(m) };
  }
  var inView = true;                     // false while the BOMs section, which holds the panel, is closed
  function onScreen() { return open() && inView; }
  function buttonHtml(sectionOpen) {
    var n = count();
    inView = sectionOpen !== false;
    return '<button type="button" class="btn btn-secondary btn-sm bf-tog" aria-pressed="' + onScreen() + '" onclick="BomFilters.toggleShown()">Filters' +
      (n ? ' (' + Number(n) + ')' : '') + '</button>';
  }
  /* the page is drawn again: the screen stays where it is (same page) and the keyboard stays on the control used */
  function redraw(find) {
    root.go('build');
    var el = find && root.document.querySelector ? find() : null;
    if (el && el.focus) el.focus({ preventScroll: true });
  }
  function toggle(key, value, on) {
    if (on) (state[key] || (state[key] = {}))[value] = true;
    else if (state[key]) { delete state[key][value]; if (!Object.keys(state[key]).length) delete state[key]; }
    redraw(function () {
      return Array.prototype.filter.call(root.document.querySelectorAll('.bf-opt input'), function (i) { return i.dataset.g === key && i.dataset.v === value; })[0];
    });
  }
  function clearAll() { clear(); redraw(function () { return root.document.querySelector('.bf-panel input'); }); }
  function sectionShown(on) {
    inView = !!on;
    var b = root.document && root.document.querySelector('.bf-tog'); if (b) b.setAttribute('aria-pressed', String(onScreen()));
  }
  function toggleShown() {
    shown = !onScreen();
    try { root.localStorage.setItem(KEY, shown ? 'show' : 'hide'); } catch (e) { /* kept for this visit only */ }
    if (shown && root._s1Open) root._s1Open.boms = true;
    redraw(function () { return root.document.querySelector('.bf-tog'); });
  }

  var api = { typeOf: typeOf, facts: facts, relevant: relevant, model: model, view: view, buttonHtml: buttonHtml, count: count, clear: clear, clearAll: clearAll, toggle: toggle, toggleShown: toggleShown, sectionShown: sectionShown };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BomFilters = api;
})(typeof window !== 'undefined' ? window : this);
