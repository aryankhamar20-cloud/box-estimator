/* bom-attrs.js - the technical fields of a BOM (docs/SPEC_MASTER_CONTRACT.md): the field definitions (DEFAULTS, or the company's list
   given to setDefs), which fields belong to a box group, when a conditional field shows, the popup fields and reading them back, the
   prefill from name / specs / tags, and the label / value list of the details popup and the print.
   A record keeps only the filled keys in `attrs`, every value a string. A field that is not on screen (another box kind, hidden by the
   admin) keeps its stored value; a field switched off by its `when` condition is not saved. */
(function (root) {
  'use strict';
  var SM = typeof module !== 'undefined' && module.exports ? require('./search-match.js') : root.SearchMatch;

  var SECTIONS = ['General', 'Input', 'Output', 'Protection', 'SPD', 'Enclosure', 'Other'];
  var TYPES = ['number', 'choice', 'multi', 'tick', 'text'];
  var AMPS = ['10', '12', '15', '16', '20', '25', '30', '32', '40', '50', '63', '80', '100', '125', '160', '200', '250'];
  var SPD = ['Type 2', 'Type 1+2', 'None'], FITTED = ['Type 2', 'Type 1+2'], CONN = ['MC4', 'Cable gland', 'Terminal'];
  var RCCB = ['25', '40', '63', '80', '100'];
  var IMPORTANT = ['in', 'vdc', 'out', 'prot', 'ph', 'mcb'], FILTERS = ['kw', 'ip', 'in', 'out', 'vdc', 'prot', 'ph', 'mcb'];
  var KEY_RE = /^[a-z0-9_]{1,30}$/, MAX = 80;

  function count(n) { var out = []; for (var i = 1; i <= n; i++) out.push(String(i)); return out; }
  /* g: 'all' (every box), 'dc', 'ac'. when: 'key' and the values of that field which show this one */
  function d(section, g, key, label, type, unit, options, whenKey, whenIn) {
    return { key: key, label: label, type: type, unit: unit || '', options: options || [], applies: [g], section: section,
      when: whenKey ? { key: whenKey, in: whenIn } : null, important: IMPORTANT.indexOf(key) >= 0, filter: FILTERS.indexOf(key) >= 0, print: true, active: true };
  }
  var DEFAULTS = [
    d('General', 'all', 'kw', 'Capacity (kW)', 'number'),
    d('General', 'all', 'ip', 'IP rating', 'choice', '', ['IP54', 'IP65', 'IP66', 'IP67']),
    d('Enclosure', 'all', 'mat', 'Enclosure material', 'choice', '', ['ABS', 'Polycarbonate', 'Metal']),
    d('Enclosure', 'all', 'encsize', 'Enclosure size (mm)', 'text'),

    d('Input', 'dc', 'in', 'Inputs (strings)', 'choice', '', count(48)),
    d('Input', 'dc', 'incon', 'Input connection', 'choice', '', CONN),
    d('Input', 'dc', 'vdc', 'Max DC voltage', 'choice', 'V', ['600', '1000', '1100', '1500']),
    d('Input', 'dc', 'iin', 'Current per string', 'number', 'A'),
    d('Input', 'dc', 'incab', 'Input cable size', 'number', 'sq mm'),
    d('Output', 'dc', 'out', 'Outputs', 'choice', '', count(48)),
    d('Output', 'dc', 'outcon', 'Output connection', 'choice', '', CONN),
    d('Output', 'dc', 'iout', 'Output current', 'number', 'A'),
    d('Output', 'dc', 'outcab', 'Output cable size', 'number', 'sq mm'),
    d('Protection', 'dc', 'prot', 'Protection type', 'choice', '', ['Fuse', 'DC MCB', 'DC Isolator']),
    d('Protection', 'dc', 'amp', 'DC MCB / Fuse rating', 'choice', 'A', AMPS),
    d('Protection', 'dc', 'fvolt', 'Fuse voltage', 'choice', 'V', ['600', '1000', '1500'], 'prot', ['Fuse']),
    d('Protection', 'dc', 'fsize', 'Fuse size', 'choice', '', ['10x38', '14x51'], 'prot', ['Fuse']),
    d('Protection', 'dc', 'fpole', 'Fuse on', 'multi', '', ['Positive', 'Negative'], 'prot', ['Fuse']),
    d('Protection', 'dc', 'dcpole', 'DC MCB poles', 'choice', '', ['2P', '4P'], 'prot', ['DC MCB']),
    d('Protection', 'dc', 'dcka', 'DC breaking capacity', 'number', 'kA', null, 'prot', ['DC MCB']),
    d('Protection', 'dc', 'isopole', 'Isolator poles', 'choice', '', ['2P', '4P'], 'prot', ['DC Isolator']),
    d('SPD', 'dc', 'dcspd', 'DC SPD', 'choice', '', SPD),
    d('SPD', 'dc', 'dcspdv', 'DC SPD voltage', 'choice', 'V', ['600', '1000', '1500'], 'dcspd', FITTED),
    d('SPD', 'dc', 'dcspdka', 'DC SPD discharge current', 'number', 'kA', null, 'dcspd', FITTED),
    d('Other', 'dc', 'mppt', 'MPPT count', 'number'),
    d('Other', 'dc', 'bdiode', 'Blocking diode', 'tick'),
    d('Other', 'dc', 'earth', 'Earthing terminal', 'tick'),

    d('Input', 'ac', 'ph', 'Phase', 'choice', 'Phase', ['1', '3']),
    d('Input', 'ac', 'acv', 'AC voltage', 'choice', 'V', ['230', '415']),
    d('Input', 'ac', 'invkw', 'Inverter capacity', 'number', 'kW'),
    d('Output', 'ac', 'accab', 'Output cable size', 'number', 'sq mm'),
    d('Protection', 'ac', 'mcb', 'AC MCB rating', 'choice', 'A', ['16', '20', '25', '32', '40', '50', '63', '80', '100', '125']),
    d('Protection', 'ac', 'poles', 'MCB poles', 'choice', '', ['DP', 'TPN', '4P']),
    d('Protection', 'ac', 'curve', 'MCB curve', 'choice', '', ['B', 'C', 'D']),
    d('Protection', 'ac', 'mccb', 'MCCB rating', 'number', 'A'),
    d('Protection', 'ac', 'rccb', 'RCCB rating', 'choice', 'A', RCCB.concat('None')),
    d('Protection', 'ac', 'rccbma', 'RCCB sensitivity', 'choice', 'mA', ['30', '100', '300'], 'rccb', RCCB),
    d('Protection', 'ac', 'rccbtype', 'RCCB type', 'choice', '', ['AC', 'A'], 'rccb', RCCB),
    d('SPD', 'ac', 'acspd', 'AC SPD', 'choice', '', SPD),
    d('SPD', 'ac', 'acspdka', 'AC SPD discharge current', 'number', 'kA', null, 'acspd', FITTED),
    d('Other', 'ac', 'meter', 'Energy meter', 'tick'),
    d('Other', 'ac', 'lamp', 'Indicator lamp', 'tick'),
    d('Other', 'ac', 'changeover', 'Changeover switch', 'tick')
  ];

  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function str(v) { return String(v == null ? '' : v).trim(); }
  function strList(v) { return Array.isArray(v) ? v.map(str).filter(Boolean) : []; }
  function split(v) { return str(v).split(',').map(str).filter(Boolean); }
  function esc(s) { return root.Safe ? root.Safe.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

  /* ── the definitions in use ── */
  var current = [];
  function normal(x) {
    var w = x.when && KEY_RE.test(str(x.when.key)) ? { key: str(x.when.key), in: strList(x.when.in) } : null;
    return {
      key: str(x.key), label: str(x.label) || str(x.key), type: TYPES.indexOf(x.type) >= 0 ? x.type : 'text', unit: str(x.unit), options: strList(x.options),
      applies: strList(x.applies), section: SECTIONS.indexOf(x.section) >= 0 ? x.section : 'Other', when: w && w.in.length ? w : null,
      important: !!x.important, filter: !!x.filter, print: x.print !== false, active: x.active !== false
    };
  }
  function setDefs(list) {
    var seen = Object.create(null), out = [];
    (Array.isArray(list) && list.length ? list : DEFAULTS).forEach(function (x) {
      if (!x || !KEY_RE.test(str(x.key)) || seen[str(x.key)]) return;
      seen[str(x.key)] = 1;
      out.push(normal(x));
    });
    current = out;
  }
  setDefs(null);
  /* a copy: what the caller changes is not in use until it goes back through setDefs */
  function defs() { return JSON.parse(JSON.stringify(current)); }
  function def(key) { for (var i = 0; i < current.length; i++) if (current[i].key === key) return current[i]; return null; }

  function kind(group) {
    var g = String(group == null ? '' : group).toLowerCase();
    if (/acdb|\bac\b|\blt\b|isolator|changeover/.test(g)) return 'ac';
    if (/dcdb|\bdc\b|smb|ajb|string|combiner/.test(g)) return 'dc';
    return 'other';
  }
  /* applies: 'all', 'dc', 'ac' or the exact BOM group name */
  function applies(f, group) {
    var k = kind(group), g = String(group == null ? '' : group);
    return f.applies.some(function (a) { return a === 'all' || (a === k && k !== 'other') || a === g; });
  }
  /* the fields of this box group, in the admin's order (hidden ones are left out) */
  function fields(group) { return current.filter(function (f) { return f.active && applies(f, group); }); }
  function bySection(list) {
    var out = [];
    SECTIONS.forEach(function (s) { list.forEach(function (f) { if (f.section === s) out.push(f); }); });
    return out;
  }
  /* {key: 'yes' shown | 'no' switched off by its condition | 'off' the field it depends on is not there} */
  function status(values, list) {
    var by = Object.create(null), out = Object.create(null);
    list.forEach(function (f) { by[f.key] = f; });
    function of(f, seen) {
      if (out[f.key]) return out[f.key];
      if (!f.when) return (out[f.key] = 'yes');
      var c = by[f.when.key];
      seen[f.key] = 1;
      if (!c || seen[c.key]) return (out[f.key] = 'off');
      var s = of(c, seen);
      if (s === 'yes') s = (c.type === 'multi' ? split(values[c.key]) : [str(values[c.key])]).some(function (v) { return v && f.when.in.indexOf(v) >= 0; }) ? 'yes' : 'no';
      return (out[f.key] = s);
    }
    list.forEach(function (f) { of(f, Object.create(null)); });
    return out;
  }

  /* the value as this field takes it, or '' */
  function check(f, value) {
    var v = str(value);
    if (!f || !v) return '';
    if (f.type === 'choice') return f.options.indexOf(v) >= 0 ? v : '';
    if (f.type === 'multi') { var p = split(v); return f.options.filter(function (o) { return p.indexOf(o) >= 0; }).join(', '); }
    if (f.type === 'tick') return v === 'yes' ? v : '';
    if (f.type === 'text') return v.slice(0, MAX);
    return /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0 && Number(v) <= 10000 ? String(Number(v)) : '';
  }
  /* as check(), and what the BOM already holds stays allowed (an option the admin has since removed) */
  function kept(f, value, stored) {
    var v = str(value), old = str(stored);
    if (!v || v === old) return v;
    if (f.type !== 'multi') return check(f, v);
    var was = split(old);
    return split(v).filter(function (o) { return f.options.indexOf(o) >= 0 || was.indexOf(o) >= 0; }).join(', ');
  }
  function valid(key, value) { return check(def(key), value); }
  function strings(attrs) {
    var out = {};
    if (!attrs || typeof attrs !== 'object') return out;
    Object.keys(attrs).forEach(function (k) { var v = str(attrs[k]); if (v && KEY_RE.test(k)) out[k] = v; });
    return out;
  }
  /* only the filled, allowed values; with a group, only of the fields that group shows */
  function clean(attrs, group) {
    var a = strings(attrs), out = {}, list = group ? fields(group) : current, st = group ? status(a, list) : null;
    list.forEach(function (f) {
      var v = (!st || st[f.key] === 'yes') && has(a, f.key) ? check(f, a[f.key]) : '';
      if (v) out[f.key] = v;
    });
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
    set('amp', one(amps));
    if (/mcb\b|\bmst\b/.test(t) || !/isolator|mccb|change[\s-]*over/.test(t)) set('mcb', one(amps));   /* an isolator box's rating is not an MCB's */
    set('poles', only({ DP: /\bdp\b/, TPN: /\btpn\b/, '4P': /\b4p\b|\b4[\s-]*pole\b/ }));
    set('rccbma', first(/(?:^|[^\d.])(30|100|300)\s*ma\b/));
    var spd = /type\s*1\s*\+\s*(type\s*)?2|\bt1\s*\+\s*t?2\b/.test(raw) ? 'Type 1+2' : /type[\s-]*2|\bt2\b/.test(raw) ? 'Type 2' : /\b(no|without) spd\b/.test(raw) ? 'None' : '';
    set('dcspd', spd); set('acspd', spd);
    return out;
  }
  /* what the popup starts with: the stored values; a BOM without any gets what its text says */
  function initial(rec) {
    var stored = strings(rec && rec.attrs);
    if (Object.keys(stored).length) return stored;
    /* nothing stored yet: what the lines state (js/spec-derive.js), then what the name, specs and tags state */
    var out = root.SpecDerive && typeof DB === 'object' && DB ? strings(root.SpecDerive.derive(rec, DB)) : {}, text = parse(rec);
    Object.keys(text).forEach(function (k) { out[k] = text[k]; });
    return out;
  }

  /* ── details popup and print: the filled values of the shown fields, in section order ── */
  function shown(f, v) {
    if (f.type === 'tick') return 'Yes';
    return v + (f.unit && v !== 'None' ? ' ' + f.unit : '');
  }
  /* missing: an empty important field is listed too */
  function summary(attrs, group, missing) {
    var a = strings(attrs), list = fields(group), st = status(a, list), out = [];
    bySection(list).forEach(function (f) {
      if (st[f.key] !== 'yes') return;
      var v = has(a, f.key) ? kept(f, a[f.key], a[f.key]) : '';
      if (v) out.push({ key: f.key, label: f.label, value: shown(f, v), section: f.section, print: f.print });
      else if (missing && f.important) out.push({ key: f.key, label: f.label, value: 'Not filled', section: f.section, print: false, missing: true });
    });
    return out;
  }
  function printList(attrs, group) { return summary(attrs, group).filter(function (x) { return x.print; }); }
  function summaryHtml(attrs, group, missing) {
    var list = summary(attrs, group, missing);
    return list.length ? '<div class="ba-sum">' + SECTIONS.map(function (s) {
      var part = list.filter(function (x) { return x.section === s; });
      return part.length ? '<div class="ba-grp" role="group" aria-label="' + s + '"><div class="ba-h">' + s + '</div><dl class="ba-grid">' + part.map(function (x) {
        return '<div class="ba-f"><dt>' + esc(x.label) + '</dt><dd' + (x.missing ? ' class="ba-miss"' : '') + '>' + esc(x.value) + '</dd></div>';
      }).join('') + '</dl></div>' : '';
    }).join('') + '</div>' : '';
  }

  /* ── the popup fields. One popup is open at a time: `state` keeps every value of it, so a group change loses nothing ── */
  var state = null;
  function formLabel(f) { return f.label + (f.type === 'number' && f.unit && f.label.indexOf('(') < 0 ? ' (' + f.unit + ')' : ''); }
  /* the choices drawn: the field's own, then what the BOM holds that is no longer one of them */
  function choices(f) {
    var old = f.type === 'multi' ? split(state.stored[f.key]) : split(state.stored[f.key]).length ? [state.stored[f.key]] : [];
    return f.options.concat(old.filter(function (v) { return f.options.indexOf(v) < 0; }));
  }
  function tickBox(id, value, text, on, name) {
    return '<label class="ba-tick" data-info=""><input type="checkbox" class="form-check-input" id="' + id + '" value="' + esc(value) + '"' + (name ? ' aria-label="' + esc(name) + '"' : '') +
      (on ? ' checked' : '') + '><span>' + esc(text) + '</span></label>';
  }
  function control(f, value) {
    var id = 'ba-' + f.key, label = esc(formLabel(f));
    if (f.type === 'tick') return '<span class="form-label">' + label + '</span><div class="ba-box">' + tickBox(id, 'yes', 'Yes', value === 'yes', formLabel(f)) + '</div>';
    if (f.type === 'multi') {
      var on = split(value);
      state.opts[f.key] = choices(f);
      return '<span class="form-label" id="bal-' + f.key + '">' + label + '</span><div class="ba-box" role="group" aria-labelledby="bal-' + f.key + '">' +
        state.opts[f.key].map(function (o, i) { return tickBox(id + '-' + i, o, o, on.indexOf(o) >= 0); }).join('') + '</div>';
    }
    var head = '<label class="form-label" for="' + id + '">' + label + '</label>';
    if (f.type !== 'choice') {
      return head + '<input id="' + id + '" type="text"' + (f.type === 'number' ? ' inputmode="decimal" maxlength="10"' : ' maxlength="' + MAX + '"') + ' autocomplete="off" value="' + esc(value) + '">';
    }
    return head + '<select id="' + id + '"><option value=""></option>' + choices(f).map(function (v) {
      return '<option value="' + esc(v) + '"' + (v === value ? ' selected' : '') + '>' + esc(shown(f, v)) + '</option>';
    }).join('') + '</select>';
  }
  function fieldsHtml() {
    var list = bySection(state.list), st = status(state.vals, state.list);
    return SECTIONS.map(function (s) {
      var part = list.filter(function (f) { return f.section === s; });
      if (!part.length) return '';
      var any = part.some(function (f) { return st[f.key] === 'yes'; });
      return '<div class="ba-grp" id="bas-' + s + '" role="group" aria-label="' + s + '"' + (any ? '' : ' hidden') + '><div class="ba-h">' + s + '</div><div class="ba-grid">' + part.map(function (f) {
        return '<div class="ba-f" id="baw-' + f.key + '"' + (st[f.key] === 'yes' ? '' : ' hidden') + '>' + control(f, state.vals[f.key] || '') + '</div>';
      }).join('') + '</div></div>';
    }).join('');
  }
  function use(group) { state.group = String(group == null ? '' : group); state.list = fields(group); state.opts = Object.create(null); }
  function html(rec, group) {
    state = { vals: initial(rec), stored: strings(rec && rec.attrs) };
    use(group);
    return '<div id="ba-wrap" class="ba-wrap" onchange="BomAttrs.changed()">' + fieldsHtml() + '</div>';
  }
  function keep() {
    if (!state || typeof document === 'undefined') return;
    state.list.forEach(function (f) {
      var el = document.getElementById('ba-' + f.key);
      if (f.type === 'multi') {
        var boxes = (state.opts[f.key] || []).map(function (o, i) { return { o: o, el: document.getElementById('ba-' + f.key + '-' + i) }; });
        if (boxes.length && boxes[0].el) state.vals[f.key] = boxes.filter(function (b) { return b.el && b.el.checked; }).map(function (b) { return b.o; }).join(', ');
      } else if (!el) return;
      else if (f.type === 'tick') state.vals[f.key] = el.checked ? 'yes' : '';
      else if (typeof el.value === 'string') state.vals[f.key] = el.value;
    });
  }
  /* a choice changed: the fields that depend on it show or hide at once */
  function show(id, on) {
    var el = document.getElementById(id);
    if (!el) return;
    if (on) el.removeAttribute('hidden'); else el.setAttribute('hidden', '');
  }
  function changed() {
    if (!state) return;
    keep();
    var st = status(state.vals, state.list);
    state.list.forEach(function (f) { show('baw-' + f.key, st[f.key] === 'yes'); });
    SECTIONS.forEach(function (s) {
      var part = state.list.filter(function (f) { return f.section === s; });
      if (part.length) show('bas-' + s, part.some(function (f) { return st[f.key] === 'yes'; }));
    });
  }
  function setGroup(group) {
    if (!state || String(group == null ? '' : group) === state.group) return;
    keep();
    use(group);
    var w = document.getElementById('ba-wrap');
    if (w) w.innerHTML = root.Safe ? root.Safe.raw(fieldsHtml()) : fieldsHtml();
  }
  /* null: no popup fields. {attrs, bad: null | {id, message}}: attrs holds what the BOM is to keep */
  function read() {
    if (!state) return null;
    keep();
    var st = status(state.vals, state.list), out = {}, bad = null;
    Object.keys(state.stored).forEach(function (k) { if (!st[k] || st[k] === 'off') out[k] = state.stored[k]; });   /* not on screen: unchanged */
    state.list.forEach(function (f) {
      var typed = str(state.vals[f.key]);
      if (st[f.key] !== 'yes' || !typed) return;
      var v = kept(f, typed, state.stored[f.key]), why = '';
      if (v.length > MAX) why = ': at most ' + MAX + ' characters.';
      else if (v) out[f.key] = v;
      else if (f.type === 'number') why = ': type a number above 0, up to 10000, with at most 2 decimals.';
      if (why && !bad) bad = { id: 'ba-' + f.key + (f.type === 'multi' ? '-0' : ''), message: f.label + why };
    });
    var keys = Object.keys(out);
    if (!bad && (keys.length > 60 || encodeURIComponent(JSON.stringify(out)).replace(/%../g, 'x').length > 4000)) {
      bad = { id: 'bb-name', message: 'The technical fields hold too much text. Shorten a value and save again.' };
    }
    return { attrs: out, bad: bad };
  }

  var api = { DEFAULTS: DEFAULTS, SECTIONS: SECTIONS, TYPES: TYPES, setDefs: setDefs, defs: defs, kind: kind, applies: applies, fields: fields, valid: valid,
    clean: clean, parse: parse, initial: initial, summary: summary, printList: printList, summaryHtml: summaryHtml, html: html, changed: changed, setGroup: setGroup, read: read };
  root.BomAttrs = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
