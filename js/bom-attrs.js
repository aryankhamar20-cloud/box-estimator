/* bom-attrs.js - the technical fields of a BOM (docs/SPEC_MASTER_CONTRACT.md): the field definitions (DEFAULTS, or the company's list
   given to setDefs), which fields belong to a box group, when a conditional field shows, the popup fields and reading them back, the
   prefill from name / specs / tags, and the label / value list of the details popup and the print.
   A record keeps only the filled keys in `attrs`, every value a string. A field that is not on screen (another box kind, hidden by the
   admin) keeps its stored value; a field switched off by its `when` condition is not saved. */
(function (root) {
  'use strict';
  var SM = typeof module !== 'undefined' && module.exports ? require('./search-match.js') : root.SearchMatch;

  var SECTIONS = ['General', 'Input', 'Input protection', 'Output', 'Output protection', 'Earthing and wiring', 'Metering and monitoring', 'Enclosure', 'Quality and compliance'];
  var TYPES = ['number', 'choice', 'multi', 'tick', 'text'];
  var AMPS = ['10', '12', '15', '16', '20', '25', '30', '32', '40', '50', '63', '80', '100', '125', '160', '200', '250'];
  var SPD = ['Type 2', 'Type 1+2', 'None'], FITTED = ['Type 2', 'Type 1+2'], CONN = ['MC4', 'Cable gland', 'Terminal'];
  var RCCB = ['25', '40', '63', '80', '100'];
  var IMPORTANT = ['in', 'vdc', 'out', 'prot', 'amp', 'ph', 'oacdev'], FILTERS = ['kw', 'ip', 'in', 'out', 'vdc', 'prot', 'ph', 'mcb'];
  var KEY_RE = /^[a-z0-9_]{1,30}$/, MAX = 80;

  function count(n) { var out = []; for (var i = 1; i <= n; i++) out.push(String(i)); return out; }
  function off(f) { f.active = false; return f; }      /* not asked any more (doubles kw, or not used when quoting); stored values are kept */
  /* g: 'all' (every box), 'dc', 'ac' or a list of them. when: 'key' and the values of that field which show this one */
  function d(section, g, key, label, type, unit, options, whenKey, whenIn) {
    return { key: key, label: label, type: type, unit: unit || '', options: (options || []).slice(), applies: [].concat(g), section: section,
      when: whenKey ? { key: whenKey, in: whenIn } : null, important: IMPORTANT.indexOf(key) >= 0, filter: FILTERS.indexOf(key) >= 0, print: true, active: true };
  }
  var DC_PROT = ['Fuse', 'DC MCB', 'DC Isolator'], VOLTS = ['600', '1000', '1100', '1500'], PV_SPD = ['600', '1000', '1500'], AC_UC = ['275', '320', '385'];
  var POLES = ['2P', '4P'], AC_POLES = ['DP', 'TPN', '4P'], DEVICES = ['MCB', 'MCCB', 'Isolator'], BOTH = ['dc', 'ac'];
  var MCCB_A = ['100', '125', '160', '200', '250', '400'];
  var MCB_A = ['16', '20', '25', '32', '40', '50', '63', '80', '100', '125'];
  /* a box has two sides: what protects the input and what protects the output are kept apart */
  var DEFAULTS = [
    d('General', 'all', 'kw', 'Capacity (kW)', 'number', '', ['3', '3.3', '5', '6.6', '8', '10', '13.2', '15', '19.8', '20', '26.4', '30', '33', '40', '50', '60', '80', '100']),
    d('General', 'all', 'ip', 'IP rating', 'choice', '', ['IP54', 'IP65', 'IP66', 'IP67']),

    d('Input', 'dc', 'in', 'Inputs (strings)', 'choice', '', count(48)),
    d('Input', 'dc', 'incon', 'Input connection', 'choice', '', CONN),
    d('Input', 'dc', 'vdc', 'Max DC voltage', 'choice', 'V', VOLTS),
    d('Input', 'ac', 'ph', 'Phase', 'choice', 'Phase', ['1', '3']),
    d('Input', 'ac', 'acv', 'AC voltage', 'choice', 'V', ['230', '415']),
    d('Input', 'ac', 'acin', 'Inverter inputs', 'choice', '', count(12)),
    d('Input', BOTH, 'incab', 'Input cable size', 'number', 'sq mm'),
    off(d('Input', 'dc', 'iin', 'Current per string', 'number', 'A')),
    off(d('Input', 'dc', 'mppt', 'MPPT count', 'number')),
    off(d('Input', 'ac', 'invkw', 'Inverter capacity', 'number', 'kW')),

    d('Input protection', 'dc', 'prot', 'Input device', 'choice', '', DC_PROT.concat('None')),
    d('Input protection', 'dc', 'amp', 'Input rating', 'choice', 'A', AMPS),
    d('Input protection', 'dc', 'fvolt', 'Input voltage rating', 'choice', 'V', VOLTS, 'prot', DC_PROT),
    d('Input protection', 'dc', 'fsize', 'Input fuse size', 'choice', '', ['10x38', '14x51', '10x85'], 'prot', ['Fuse']),
    d('Input protection', 'dc', 'fpole', 'Input fuse on', 'multi', '', ['Positive', 'Negative'], 'prot', ['Fuse']),
    d('Input protection', 'dc', 'dcpole', 'Input MCB poles', 'choice', '', POLES, 'prot', ['DC MCB']),
    d('Input protection', 'dc', 'dcka', 'Input breaking capacity', 'number', 'kA', null, 'prot', ['DC MCB']),
    d('Input protection', 'dc', 'isopole', 'Input isolator poles', 'choice', '', POLES, 'prot', ['DC Isolator']),
    d('Input protection', 'ac', 'iacdev', 'Input device', 'multi', '', DEVICES),
    d('Input protection', 'ac', 'imcb', 'Input MCB rating', 'choice', 'A', MCB_A, 'iacdev', ['MCB']),
    d('Input protection', 'ac', 'imccb', 'Input MCCB rating', 'number', 'A', MCCB_A, 'iacdev', ['MCCB']),
    d('Input protection', 'ac', 'iiso', 'Input isolator rating', 'choice', 'A', AMPS, 'iacdev', ['Isolator']),
    d('Input protection', 'ac', 'icurve', 'Input MCB curve', 'choice', '', ['B', 'C', 'D'], 'iacdev', ['MCB']),
    d('Input protection', 'ac', 'ipoles', 'Input poles', 'choice', '', AC_POLES, 'iacdev', DEVICES),
    d('Input protection', 'ac', 'ika', 'Input breaking capacity', 'number', 'kA', null, 'iacdev', ['MCB', 'MCCB']),
    d('Input protection', BOTH, 'ispd', 'Input SPD', 'choice', '', SPD),
    d('Input protection', 'dc', 'ispdv', 'Input SPD voltage', 'choice', 'V', PV_SPD, 'ispd', FITTED),
    d('Input protection', 'ac', 'iacspdv', 'Input SPD max voltage (Uc)', 'choice', 'V', AC_UC, 'ispd', FITTED),
    d('Input protection', BOTH, 'ispdka', 'Input SPD discharge current', 'number', 'kA', null, 'ispd', FITTED),

    d('Output', 'dc', 'out', 'Outputs', 'choice', '', count(48)),
    d('Output', 'dc', 'outcon', 'Output connection', 'choice', '', CONN),
    d('Output', 'dc', 'outcab', 'Output cable size', 'number', 'sq mm'),
    d('Output', 'ac', 'accab', 'Output cable size', 'number', 'sq mm'),
    d('Output', 'ac', 'changeover', 'Changeover switch', 'tick'),
    off(d('Output', 'dc', 'iout', 'Output current', 'number', 'A')),

    d('Output protection', 'dc', 'oprot', 'Output device', 'choice', '', ['DC Isolator', 'DC MCB', 'Fuse', 'None']),
    d('Output protection', 'dc', 'oamp', 'Output rating', 'choice', 'A', AMPS, 'oprot', DC_PROT),
    d('Output protection', 'dc', 'ovolt', 'Output voltage rating', 'choice', 'V', VOLTS, 'oprot', DC_PROT),
    d('Output protection', 'dc', 'opole', 'Output poles', 'choice', '', POLES, 'oprot', ['DC Isolator', 'DC MCB']),
    d('Output protection', 'dc', 'oka', 'Output breaking capacity', 'number', 'kA', null, 'oprot', ['DC MCB']),
    d('Output protection', 'dc', 'dcspd', 'Output SPD', 'choice', '', SPD),
    d('Output protection', 'dc', 'dcspdv', 'Output SPD voltage', 'choice', 'V', PV_SPD, 'dcspd', FITTED),
    d('Output protection', 'dc', 'dcspdka', 'Output SPD discharge current', 'number', 'kA', null, 'dcspd', FITTED),
    d('Output protection', 'ac', 'oacdev', 'Output device', 'multi', '', DEVICES),
    d('Output protection', 'ac', 'mcb', 'Output MCB rating', 'choice', 'A', MCB_A, 'oacdev', ['MCB']),
    d('Output protection', 'ac', 'mccb', 'Output MCCB rating', 'number', 'A', MCCB_A, 'oacdev', ['MCCB']),
    d('Output protection', 'ac', 'oiso', 'Output isolator rating', 'choice', 'A', AMPS, 'oacdev', ['Isolator']),
    d('Output protection', 'ac', 'curve', 'Output MCB curve', 'choice', '', ['B', 'C', 'D'], 'oacdev', ['MCB']),
    d('Output protection', 'ac', 'poles', 'Output poles', 'choice', '', AC_POLES),
    d('Output protection', 'ac', 'acka', 'Output breaking capacity', 'number', 'kA', null, 'oacdev', ['MCB', 'MCCB']),
    d('Output protection', 'ac', 'acspd', 'Output SPD', 'choice', '', SPD),
    d('Output protection', 'ac', 'acspdv', 'Output SPD max voltage (Uc)', 'choice', 'V', AC_UC, 'acspd', FITTED),
    d('Output protection', 'ac', 'acspdka', 'Output SPD discharge current', 'number', 'kA', null, 'acspd', FITTED),
    d('Output protection', 'ac', 'rccb', 'RCCB rating', 'choice', 'A', RCCB.concat('None')),
    d('Output protection', 'ac', 'rccbma', 'RCCB sensitivity', 'choice', 'mA', ['30', '100', '300'], 'rccb', RCCB),
    d('Output protection', 'ac', 'rccbtype', 'RCCB type', 'choice', '', ['AC', 'A'], 'rccb', RCCB),
    d('Output protection', 'ac', 'nvr', 'NVR / voltage relay', 'multi', '', ['NVR contactor', 'UV/OV relay']),

    d('Earthing and wiring', BOTH, 'earth', 'Earthing terminal', 'tick'),
    d('Earthing and wiring', BOTH, 'busbar', 'Busbar', 'choice', '', ['Copper', 'Aluminium']),
    d('Earthing and wiring', 'dc', 'bdiode', 'Blocking diode', 'tick'),

    d('Metering and monitoring', 'ac', 'meter', 'Energy meter', 'tick'),
    d('Metering and monitoring', 'ac', 'ctr', 'CT ratio', 'text', '', null, 'meter', ['yes']),
    d('Metering and monitoring', BOTH, 'lamp', 'Indicator lamp', 'tick'),
    d('Metering and monitoring', 'dc', 'smon', 'String monitoring', 'tick'),

    d('Enclosure', 'all', 'mat', 'Enclosure material', 'choice', '', ['ABS', 'Polycarbonate', 'Metal']),
    d('Enclosure', 'all', 'encsize', 'Enclosure size (mm)', 'text', '', ['200x150x100', '300x200x150', '300x250x150', '400x300x200']),
    d('Enclosure', 'all', 'mount', 'Mounting', 'choice', '', ['Wall', 'Pole', 'Floor']),

    d('Quality and compliance', 'all', 'std', 'Built to standard', 'choice', '', ['IEC 61439', 'IS/IEC 61439']),
    d('Quality and compliance', 'all', 'rtr', 'Routine test report', 'tick'),
    d('Quality and compliance', 'all', 'warranty', 'Warranty (years)', 'number', '', ['1', '2', '3', '5'])
  ];
  /* rarely needed to quote a box: not asked by default. BOM Master shows them as Hidden and "Show" brings one back */
  var RARE = ['incab', 'fsize', 'fpole', 'dcpole', 'dcka', 'isopole', 'ispdv', 'ispdka', 'icurve', 'ipoles', 'ika', 'iacspdv', 'outcon', 'outcab', 'accab',
    'opole', 'oka', 'dcspdv', 'dcspdka', 'curve', 'acka', 'acspdv', 'acspdka', 'rccbtype', 'busbar', 'bdiode', 'ctr', 'smon', 'mount', 'std', 'rtr'];
  DEFAULTS.forEach(function (f) { if (RARE.indexOf(f.key) >= 0) off(f); });

  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function str(v) { return String(v == null ? '' : v).trim(); }
  function strList(v) { return Array.isArray(v) ? v.map(str).filter(Boolean) : []; }
  function split(v) { return str(v).split(',').map(str).filter(Boolean); }
  function esc(s) { return root.Safe ? root.Safe.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

  /* ── the definitions in use ── */
  var current = [];
  /* a section name of the first list (Protection, SPD, Other) is read as the side it now belongs to */
  function sectionOf(s, applies) {
    if (SECTIONS.indexOf(s) >= 0) return s;
    if (s === 'Protection' || s === 'SPD') return (applies || []).indexOf('ac') >= 0 ? 'Output protection' : 'Input protection';
    return s === 'Other' ? 'Earthing and wiring' : 'General';
  }
  /* A company list saved before the two sides: the built-in fields move to their section and take the new name (unless renamed),
     and the built-in fields it does not have yet are added. Nothing is removed. */
  var FIRST_LABEL = { prot: 'Protection type', amp: 'DC MCB / Fuse rating', fvolt: 'Fuse voltage', fsize: 'Fuse size', fpole: 'Fuse on', dcpole: 'DC MCB poles',
    dcka: 'DC breaking capacity', isopole: 'Isolator poles', dcspd: 'DC SPD', dcspdv: 'DC SPD voltage', dcspdka: 'DC SPD discharge current', mcb: 'AC MCB rating',
    poles: 'MCB poles', curve: 'MCB curve', mccb: 'MCCB rating', acspd: 'AC SPD', acspdka: 'AC SPD discharge current' };
  function upgrade(list) {
    var by = Object.create(null), base = Object.create(null);
    list.forEach(function (x) { if (x) by[x.key] = x; });
    if (!by.prot || by.oprot) return list;
    DEFAULTS.forEach(function (f) { base[f.key] = f; });
    var out = list.map(function (x) {
      var c = JSON.parse(JSON.stringify(x)), b = base[c.key];
      c.section = b ? b.section : sectionOf(c.section, c.applies);
      if (b && c.label === FIRST_LABEL[c.key]) c.label = b.label;
      return c;
    });
    DEFAULTS.forEach(function (f) { if (!by[f.key] && out.length < 100) out.push(JSON.parse(JSON.stringify(f))); });
    return out;
  }
  /* a stored MCB rating says the device is an MCB: the device ticks follow what is filled, so no stored value drops out of sight */
  function imply(values, list) {
    var by = Object.create(null), add = Object.create(null);
    list.forEach(function (f) { by[f.key] = f; });
    list.forEach(function (f) {
      var c = f.when && by[f.when.key];
      if (!c || c.type !== 'multi' || f.when.in.length !== 1 || !str(values[f.key]) || str(values[c.key])) return;
      (add[c.key] || (add[c.key] = [])).push(f.when.in[0]);
    });
    Object.keys(add).forEach(function (k) {
      var v = by[k].options.filter(function (o) { return add[k].indexOf(o) >= 0; }).join(', ');
      if (v) values[k] = v;
    });
    return values;
  }
  function normal(x) {
    var w = x.when && KEY_RE.test(str(x.when.key)) ? { key: str(x.when.key), in: strList(x.when.in) } : null;
    return {
      key: str(x.key), label: str(x.label) || str(x.key), type: TYPES.indexOf(x.type) >= 0 ? x.type : 'text', unit: str(x.unit), options: strList(x.options),
      applies: strList(x.applies), section: sectionOf(x.section, strList(x.applies)), when: w && w.in.length ? w : null,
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
    var a = strings(attrs), out = {}, list = group ? fields(group) : current;
    var st = group ? status(imply(a, list), list) : null;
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
    set('prot', only({ Fuse: /fuse|\bfst\b|\d+f\d/, 'DC MCB': /mcb\b|\bmst\b|\d+m\d/ }));
    if (/isolator/.test(t)) set('oprot', 'DC Isolator');
    if (kind(rec.cat) === 'ac') set('acin', first(/(?:^|[^\d.])(\d{1,2})\s*in(?![a-z])/));
    set('ph', one(all(t, /(?:^|[^\d.])([13])\s*(?:ph\b|phase)/g)));

    var dcIso = /isolator/.test(t) && !/fuse|\bfst\b|\d+f\d|mcb\b|\bmst\b|\d+m\d/.test(t);      /* an isolator alone is the output switch */
    var rc = /rccb\s*[:-]?\s*(\d{2,3})\s*a(?![a-z])/.exec(t) || /(\d{2,3})\s*a\s*rccb/.exec(t), rest = t;
    if (rc) { set('rccb', rc[1]); rest = t.replace(rc[0], ' '); } else if (/\b(no|without) rccb\b/.test(t)) set('rccb', 'None');
    var amps = all(rest, /(?:^|[^\d.a-z])(\d{1,3})\s*a(?![a-z])/g);      /* "25A/32A" says two ratings: left for the person */
    set(dcIso ? 'oamp' : 'amp', one(amps));
    if (/mcb\b|\bmst\b/.test(t)) set('mcb', one(amps));      /* a bare "32A" does not say the device is an MCB */
    else if (/isolator/.test(t)) set('oiso', one(amps));
    set('poles', only({ DP: /\bdp\b/, TPN: /\btpn\b/, '4P': /\b4p\b|\b4[\s-]*pole\b/ }));
    set('rccbma', first(/(?:^|[^\d.])(30|100|300)\s*ma\b/));
    var spd = /type\s*1\s*\+\s*(type\s*)?2|\bt1\s*\+\s*t?2\b/.test(raw) ? 'Type 1+2' : /type[\s-]*2|\bt2\b/.test(raw) ? 'Type 2' : /\b(no|without) spd\b/.test(raw) ? 'None' : '';
    set('dcspd', spd); set('acspd', spd);
    return out;
  }
  /* what the popup starts with: the stored values; a BOM without any gets what its text says */
  function initial(rec) {
    var stored = strings(rec && rec.attrs);
    if (Object.keys(stored).length) return imply(stored, current);
    /* nothing stored yet: what the lines state (js/spec-derive.js), then what the name, specs and tags state */
    var out = root.SpecDerive && typeof DB === 'object' && DB ? strings(root.SpecDerive.derive(rec, DB)) : {}, text = parse(rec);
    /* the lines know the side: the text does not put the same device or rating on the other one */
    if (out.oprot && !out.prot && text.prot === out.oprot) { delete text.prot; delete text.amp; }
    if (out.iacdev) { delete text.mcb; delete text.oiso; }
    Object.keys(text).forEach(function (k) { out[k] = text[k]; });
    return imply(out, current);
  }

  /* ── details popup and print: the filled values of the shown fields, in section order ── */
  function shown(f, v) {
    if (f.type === 'tick') return 'Yes';
    return v + (f.unit && v !== 'None' ? ' ' + f.unit : '');
  }
  /* missing: an empty important field is listed too; 'all' (the details popup) lists every field that applies, filled or not */
  function summary(attrs, group, missing) {
    var list = fields(group), a = imply(strings(attrs), list), st = status(a, list), out = [];
    bySection(list).forEach(function (f) {
      if (st[f.key] !== 'yes') return;
      var v = has(a, f.key) ? kept(f, a[f.key], a[f.key]) : '';
      if (v) out.push({ key: f.key, label: f.label, value: shown(f, v), section: f.section, print: f.print });
      else if (missing === 'all' || (missing && f.important)) out.push({ key: f.key, label: f.label, value: 'Not filled', section: f.section, print: false, missing: !!f.important, empty: true });
    });
    return out;
  }
  function printList(attrs, group) { return summary(attrs, group).filter(function (x) { return x.print; }); }
  /* the annexure: one block per section, in section order */
  function printHtml(attrs, group) {
    var list = printList(attrs, group);
    return list.length ? '<div class="sub spec">' + SECTIONS.map(function (s) {
      var part = list.filter(function (x) { return x.section === s; });
      return part.length ? '<div class="sp sp-' + slug(s) + '"><b>' + s + '</b> ' + part.map(function (x) { return esc(x.label) + ': ' + esc(x.value); }).join(' \u00b7 ') + '</div>' : '';
    }).join('') + '</div>' : '';
  }
  function slug(s) { return s.toLowerCase().replace(/ protection$/, '-prot').replace(/ .*/, ''); }
  /* the two sides of a box are always drawn, so a side with nothing filled in says so instead of leaving a blank half */
  var SIDES = ['Input', 'Input protection', 'Output', 'Output protection'];
  function summaryHtml(attrs, group, missing) {
    var list = summary(attrs, group, missing), own = fields(group);
    var head = function (s) { return '<div class="ba-grp ba-s-' + slug(s) + '" role="group" aria-label="' + s + '"><div class="ba-h">' + s + '</div>'; };
    return list.length ? '<div class="ba-sum">' + SECTIONS.map(function (s) {
      var part = list.filter(function (x) { return x.section === s; });
      if (part.length) return head(s) + '<dl class="ba-grid">' + part.map(function (x) {
        return '<div class="ba-f"><dt>' + esc(x.label) + '</dt><dd' + (x.missing ? ' class="ba-miss"' : x.empty ? ' class="ba-none"' : '') + '>' + esc(x.value) + '</dd></div>';
      }).join('') + '</dl></div>';
      return SIDES.indexOf(s) >= 0 && own.some(function (x) { return x.section === s; }) ? head(s) + '<div class="ba-none">Not filled</div></div>' : '';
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
  /* a dropdown wherever BOM Master holds values for the field; any other one can still be typed under "Custom value" */
  var CUSTOM = '__custom';
  function picks(f) { return f.type === 'choice' || f.options.length ? choices(f) : null; }
  /* a typed value of a dropdown field: ratings and counts stay numbers; Phase has no third value */
  function custom(f, v) {
    if (f.key === 'ph') return '';
    var numeric = /^(A|V|mA|kA|kW)$/.test(f.unit) || (f.options.length > 0 && f.options.every(function (o) { return /^\d+$/.test(o); }));
    return numeric ? check({ type: 'number' }, v) : str(v).slice(0, MAX);
  }
  function drop(f, value, list) {
    var id = 'ba-' + f.key, typed = !!state.custom[f.key], opts = list.slice(), own = f.key !== 'ph';
    if (value && !typed && opts.indexOf(value) < 0) opts.push(value);
    return '<select id="' + id + '"><option value=""></option>' + opts.map(function (v) {
      return '<option value="' + esc(v) + '"' + (!typed && v === value ? ' selected' : '') + '>' + esc(shown(f, v)) + '</option>';
    }).join('') + (own ? '<option value="' + CUSTOM + '"' + (typed ? ' selected' : '') + '>Custom value\u2026</option>' : '') + '</select>' +
      (own ? '<input id="' + id + '-c" class="ba-custom" type="text" maxlength="' + MAX + '" autocomplete="off" aria-label="' + esc(formLabel(f) + ': custom value') + '" value="' + (typed ? esc(value) : '') + '"' + (typed ? '' : ' hidden') + '>' : '');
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
    var list = picks(f);
    if (list) return head + drop(f, value, list);
    return head + '<input id="' + id + '" type="text"' + (f.type === 'number' ? ' inputmode="decimal" maxlength="10"' : ' maxlength="' + MAX + '"') + ' autocomplete="off" value="' + esc(value) + '">';
  }
  function fieldsHtml() {
    var list = bySection(state.list), st = status(state.vals, state.list);
    return SECTIONS.map(function (s) {
      var part = list.filter(function (f) { return f.section === s; });
      if (!part.length) return '';
      var any = part.some(function (f) { return st[f.key] === 'yes'; });
      return '<div class="ba-grp ba-s-' + slug(s) + '" id="bas-' + slug(s) + '" role="group" aria-label="' + s + '"' + (any ? '' : ' hidden') + '><div class="ba-h">' + s + '</div><div class="ba-grid">' + part.map(function (f) {
        return '<div class="ba-f" id="baw-' + f.key + '"' + (st[f.key] === 'yes' ? '' : ' hidden') + '>' + control(f, state.vals[f.key] || '') + '</div>';
      }).join('') + '</div></div>';
    }).join('');
  }
  function use(group) { state.group = String(group == null ? '' : group); state.list = fields(group); state.opts = Object.create(null); }
  function html(rec, group) {
    state = { vals: initial(rec), stored: strings(rec && rec.attrs), custom: Object.create(null) };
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
      else if (el.value === CUSTOM) {
        var own = document.getElementById('ba-' + f.key + '-c');
        state.custom[f.key] = true;
        state.vals[f.key] = own && typeof own.value === 'string' ? own.value : '';
      } else if (typeof el.value === 'string') { state.custom[f.key] = false; state.vals[f.key] = el.value; }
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
    state.list.forEach(function (f) { show('baw-' + f.key, st[f.key] === 'yes'); show('ba-' + f.key + '-c', !!state.custom[f.key]); });
    SECTIONS.forEach(function (s) {
      var part = state.list.filter(function (f) { return f.section === s; });
      if (part.length) show('bas-' + slug(s), part.some(function (f) { return st[f.key] === 'yes'; }));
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
      if (!v && state.custom[f.key]) { v = custom(f, typed); if (!v && f.type === 'choice') why = ': type a number above 0, up to 10000.'; }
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

  var api = { DEFAULTS: DEFAULTS, SECTIONS: SECTIONS, TYPES: TYPES, sectionOf: sectionOf, upgrade: upgrade, printHtml: printHtml, setDefs: setDefs, defs: defs, kind: kind, applies: applies, fields: fields, valid: valid,
    clean: clean, parse: parse, initial: initial, summary: summary, printList: printList, summaryHtml: summaryHtml, html: html, changed: changed, setGroup: setGroup, read: read };
  root.BomAttrs = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
