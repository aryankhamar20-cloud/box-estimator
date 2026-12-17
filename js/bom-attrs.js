/* bom-attrs.js - the technical fields of a BOM (docs/BOM_ATTRS_CONTRACT.md): the field list, the box kind from the group name, the popup
   fields, reading them back, the prefill from name / specs / tags and the label / value list of the details popup. Every field is optional.
   A record keeps only the filled keys in `attrs`, every value a string. */
(function (root) {
  'use strict';
  var SM = typeof module !== 'undefined' && module.exports ? require('./search-match.js') : root.SearchMatch;

  var AMPS = ['10', '12', '15', '16', '20', '25', '30', '32', '40', '50', '63', '80', '100', '125', '160', '200', '250'];
  var SPD = ['Type 2', 'Type 1+2', 'None'];
  function count(n) { var out = []; for (var i = 1; i <= n; i++) out.push(String(i)); return out; }
  /* g: 'all' (every box), 'dc', 'ac'. values: the dropdown; none = typed number (kw). */
  var FIELDS = [
    { key: 'kw', g: 'all', label: 'Capacity (kW)' },
    { key: 'ip', g: 'all', label: 'IP rating', values: ['IP54', 'IP65', 'IP66', 'IP67'] },
    { key: 'mat', g: 'all', label: 'Enclosure material', values: ['ABS', 'Polycarbonate', 'Metal'] },
    { key: 'in', g: 'dc', label: 'Inputs (strings)', values: count(48) },
    { key: 'out', g: 'dc', label: 'Outputs', values: count(48) },
    { key: 'vdc', g: 'dc', label: 'Max DC voltage', values: ['600', '1000', '1100', '1500'], unit: ' V' },
    { key: 'prot', g: 'dc', label: 'Protection type', values: ['Fuse', 'DC MCB', 'DC Isolator'] },
    { key: 'amp', g: 'dc', label: 'DC MCB / Fuse rating (A)', values: AMPS },
    { key: 'dcspd', g: 'dc', label: 'DC SPD', values: SPD },
    { key: 'ph', g: 'ac', label: 'Phase', values: ['1', '3'], unit: ' Phase' },
    { key: 'mcb', g: 'ac', label: 'AC MCB rating (A)', values: ['16', '20', '25', '32', '40', '50', '63', '80', '100', '125'] },
    { key: 'poles', g: 'ac', label: 'MCB poles', values: ['DP', 'TPN', '4P'] },
    { key: 'rccb', g: 'ac', label: 'RCCB rating (A)', values: ['25', '40', '63', '80', '100', 'None'] },
    { key: 'rccbma', g: 'ac', label: 'RCCB sensitivity (mA)', values: ['30', '100', '300'] },
    { key: 'acspd', g: 'ac', label: 'AC SPD', values: SPD }
  ];
  var TITLES = { all: 'General', dc: 'DC', ac: 'AC' };
  var KW_BAD = 'Capacity (kW): type a number above 0, up to 10000, with at most 2 decimals.';

  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function field(key) { for (var i = 0; i < FIELDS.length; i++) if (FIELDS[i].key === key) return FIELDS[i]; return null; }
  function esc(s) { return root.Safe ? root.Safe.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

  function kind(group) {
    var g = String(group == null ? '' : group).toLowerCase();
    if (/acdb|\bac\b|\blt\b|isolator|changeover/.test(g)) return 'ac';
    if (/dcdb|\bdc\b|smb|ajb|string|combiner/.test(g)) return 'dc';
    return 'other';
  }
  function fields(k) { return FIELDS.filter(function (f) { return f.g === 'all' || f.g === k; }); }

  /* the value as it is kept, or '' when this field does not take it */
  function valid(key, value) {
    var f = field(key), v = String(value == null ? '' : value).trim();
    if (!f || !v) return '';
    if (f.values) return f.values.indexOf(v) >= 0 ? v : '';
    return /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0 && Number(v) <= 10000 ? String(Number(v)) : '';
  }
  /* only the filled, allowed keys; with a kind, only the keys that kind shows */
  function clean(attrs, k) {
    var out = {};
    if (!attrs || typeof attrs !== 'object') return out;
    (k ? fields(k) : FIELDS).forEach(function (f) { var v = has(attrs, f.key) ? valid(f.key, attrs[f.key]) : ''; if (v) out[f.key] = v; });
    return out;
  }

  /* ── what the name, specs and tags already say (nothing is stored until the person saves) ── */
  function all(text, re) { var out = [], m; while ((m = re.exec(text))) if (out.indexOf(m[1]) < 0) out.push(m[1]); return out; }
  function one(list) { return list.length === 1 ? list[0] : ''; }
  function parse(rec) {
    rec = rec || {};
    var raw = [rec.n, rec.specs, Array.isArray(rec.tags) ? rec.tags.join(' ') : rec.tags].filter(Boolean).join(' ; ').toLowerCase();
    var t = SM ? SM.norm(raw) : raw, out = {};
    function set(k, v) { v = valid(k, v); if (v) out[k] = v; }
    function first(re) { var m = re.exec(t); return m ? m[1] : ''; }
    function only(map) { return one(Object.keys(map).filter(function (name) { return map[name].test(t); })); }

    set('kw', first(/(\d+(?:\.\d+)?)\s*kwp?\b/));
    var ip = first(/\bip[\s-]*(54|65|66|67)\b/); set('ip', ip && 'IP' + ip);
    set('mat', only({ Polycarbonate: /polycarbonate/, ABS: /\babs\b/, Metal: /\bmetal(lic)?\b|\bms (box|enclosure)\b/ }));
    set('in', first(/(?:^|[^\d.])(\d{1,2})\s*in(?![a-z])/) || first(/(?:^|[^\d.])(\d{1,2})\s*(?:ch|strings?|inputs?)(?![a-z])/));
    set('out', first(/(?:^|[^\d.])(\d{1,2})\s*(?:out|outputs?)(?![a-z])/));
    set('vdc', first(/(?:^|[^\d.])(600|1000|1100|1500)\s*v/));
    set('prot', only({ Fuse: /fuse|\bfst\b|\d+f\d/, 'DC MCB': /mcb\b|\bmst\b|\d+m\d/, 'DC Isolator': /isolator/ }));
    set('ph', one(all(t, /(?:^|[^\d.])([13])\s*(?:ph\b|phase)/g)));

    var rc = /rccb\s*[:-]?\s*(\d{2,3})\s*a(?![a-z])/.exec(t) || /(\d{2,3})\s*a\s*rccb/.exec(t), rest = t;
    if (rc) { set('rccb', rc[1]); rest = t.replace(rc[0], ' '); } else if (/\b(no|without) rccb\b/.test(t)) set('rccb', 'None');
    var amps = all(rest, /(?:^|[^\d.a-z])(\d{1,3})\s*a(?![a-z])/g);      /* "25A/32A" says two ratings: left for the person */
    set('amp', one(amps)); set('mcb', one(amps));
    set('poles', only({ DP: /\bdp\b/, TPN: /\btpn\b/, '4P': /\b4p\b|\b4[\s-]*pole\b/ }));
    set('rccbma', first(/(?:^|[^\d.])(30|100|300)\s*ma\b/));
    var spd = /type\s*1\s*\+\s*(type\s*)?2|\bt1\s*\+\s*t?2\b/.test(raw) ? 'Type 1+2' : /type[\s-]*2|\bt2\b/.test(raw) ? 'Type 2' : /\b(no|without) spd\b/.test(raw) ? 'None' : '';
    set('dcspd', spd); set('acspd', spd);
    return out;
  }
  /* what the popup starts with: the stored values; a BOM without any gets what its text says */
  function initial(rec) {
    var stored = clean(rec && rec.attrs);
    return Object.keys(stored).length ? stored : parse(rec);
  }

  /* [{key, label, value, g}] of the filled values, for the details popup */
  function summary(attrs, group) {
    var a = clean(attrs, kind(group));
    return fields(kind(group)).filter(function (f) { return has(a, f.key); }).map(function (f) {
      return { key: f.key, label: f.label, value: a[f.key] + (f.unit && a[f.key] !== 'None' ? f.unit : ''), g: f.g };
    });
  }
  function grouped(list, inner) {
    return ['all', 'dc', 'ac'].map(function (g) {
      var part = list.filter(function (x) { return x.g === g; });
      return part.length ? '<div class="ba-grp" role="group" aria-label="' + TITLES[g] + '"><div class="ba-h">' + TITLES[g] + '</div>' + inner(part) + '</div>' : '';
    }).join('');
  }
  /* every = show each field of the box, a dash where nothing is filled (the details popup) */
  function summaryHtml(attrs, group, every) {
    var list = summary(attrs, group);
    if (every) {
      var filled = {}; list.forEach(function (x) { filled[x.key] = x; });
      list = fields(kind(group)).map(function (f) { return filled[f.key] || { key: f.key, label: f.label, value: '—', g: f.g }; });
    }
    if (!list.length) return '';
    return '<div class="ba-sum">' + grouped(list, function (part) {
      return '<dl class="ba-grid">' + part.map(function (x) { return '<div class="ba-f"><dt>' + esc(x.label) + '</dt><dd>' + esc(x.value) + '</dd></div>'; }).join('') + '</dl>';
    }) + '</div>';
  }

  /* ── the popup fields. One popup is open at a time: `state` keeps every value of it, so a group change loses nothing ── */
  var state = null;
  function control(f, value) {
    var id = 'ba-' + f.key;
    if (!f.values) return '<input id="' + id + '" type="text" inputmode="decimal" maxlength="10" autocomplete="off" value="' + esc(value) + '">';
    return '<select id="' + id + '"><option value=""></option>' + f.values.map(function (v) {
      return '<option value="' + esc(v) + '"' + (v === value ? ' selected' : '') + '>' + esc(f.unit && v !== 'None' ? v + f.unit : v) + '</option>';
    }).join('') + '</select>';
  }
  function fieldsHtml() {
    return grouped(fields(state.kind), function (part) {
      return '<div class="ba-grid">' + part.map(function (f) {
        return '<div class="ba-f"><label class="form-label" for="ba-' + f.key + '">' + esc(f.label) + '</label>' + control(f, state.vals[f.key] || '') + '</div>';
      }).join('') + '</div>';
    });
  }
  function html(rec, group) {
    state = { vals: initial(rec), kind: kind(group) };
    return '<div id="ba-wrap" class="ba-wrap">' + fieldsHtml() + '</div>';
  }
  function keep() {
    if (!state || typeof document === 'undefined') return;
    fields(state.kind).forEach(function (f) { var el = document.getElementById('ba-' + f.key); if (el && typeof el.value === 'string') state.vals[f.key] = el.value; });
  }
  function setGroup(group) {
    if (!state || kind(group) === state.kind) return;
    keep();
    state.kind = kind(group);
    var w = document.getElementById('ba-wrap');
    if (w) w.innerHTML = root.Safe ? root.Safe.raw(fieldsHtml()) : fieldsHtml();
  }
  /* null: no popup fields. {attrs, bad: null | {id, message}}: attrs holds the filled fields that are shown */
  function read() {
    if (!state) return null;
    keep();
    var typed = String(state.vals.kw || '').trim();
    return { attrs: clean(state.vals, state.kind), bad: typed && !valid('kw', typed) ? { id: 'ba-kw', message: KW_BAD } : null };
  }

  var api = { FIELDS: FIELDS, kind: kind, fields: fields, valid: valid, clean: clean, parse: parse, initial: initial, summary: summary,
    summaryHtml: summaryHtml, html: html, setGroup: setGroup, read: read };
  root.BomAttrs = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
