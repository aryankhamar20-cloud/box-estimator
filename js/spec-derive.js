/* spec-derive.js - fills a BOM's technical fields (docs/SPEC_MASTER_CONTRACT.md) from its component lines. Pure: SpecDerive.derive(rec, data),
   rec = {n, specs, tags, cat, items: [{pid, qty}]}, data = {products}. Returns only DEFAULTS keys, values as their options, all strings.
   Nothing is guessed: a line that lists several ratings gives none, unless the BOM's own name / specs / tags state one of them. */
(function (root) {
  'use strict';
  var BA = typeof module !== 'undefined' && module.exports ? require('./bom-attrs.js') : null;

  var AMPS = ['10', '12', '15', '16', '20', '25', '30', '32', '40', '50', '63', '80', '100', '125', '160', '200', '250'];
  var MCB_AMPS = ['16', '20', '25', '32', '40', '50', '63', '80', '100', '125'];
  var IPS = ['IP54', 'IP65', 'IP66', 'IP67'], VOLTS = ['600', '1000', '1100', '1500'];
  /* a line that says which side it is on */
  var IN_SIDE = /\bi\/p\b|\binput\b|\bincom(ing|er)\b/, OUT_SIDE = /\bo\/p\b|\boutput\b|\boutgoing\b/;

  function uniq(list) { return list.filter(function (v, i) { return list.indexOf(v) === i; }); }
  function all(text, re) { var out = [], m; re.lastIndex = 0; while ((m = re.exec(text))) out.push(m[1]); return uniq(out); }

  /* lower case, and every number of a list or range gets the unit: "16/32A" -> "16a/32a", "500-1000Vdc" -> "500vdc/1000vdc" */
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/×/g, 'x')
      .replace(/(^|[^a-z0-9.+\-])((?:\d+(?:\.\d+)?(?:\s?\/\s?|-|\s+to\s+|\s+or\s+))+)(\d+(?:\.\d+)?)\s*(ka|ma|a|vdc|vac|v|p)(?![a-z])/g,
        function (m, pre, list, last, unit, at, whole) {
          if (/type[\s-]*$/.test(whole.slice(0, at + pre.length))) return m;
          return pre + list.match(/\d+(?:\.\d+)?/g).concat(last).map(function (n) { return n + unit; }).join('/');
        });
  }

  /* ── what one text states. Each returns the list of different values found ── */
  var READ = {
    amp: function (t) { return all(t, /(?:^|[^a-z0-9.])(\d+(?:\.\d+)?)\s*a(?:mps?)?(?![a-z])/g); },
    ka: function (t) { return all(t, /(?:^|[^a-z0-9.])(\d+(?:\.\d+)?)\s*ka(?![a-z])/g); },
    ma: function (t) { return all(t, /(?:^|[^a-z0-9.])(\d+)\s*ma(?![a-z])/g); },
    vdc: function (t) { return all(t, /(?:^|[^a-z0-9.])(\d{3,4})\s*v(?:dc)?(?![a-z])/g); },
    vac: function (t) { return all(t, /(?:^|[^a-z0-9.])(\d{3})\s*v(?:ac)?(?![a-z])/g); },
    ph: function (t) {
      var out = all(t, /(?:^|[^a-z0-9.])([13])[\s-]*(?:ph(?![a-z])|phase)/g);
      if (/single[\s-]*phase/.test(t)) out.push('1');
      if (/three[\s-]*phase/.test(t)) out.push('3');
      return uniq(out);
    },
    poles: function (t) {
      var out = [];
      if (/\btpn\b|\btp\s*\+\s*n\b|\b3\s*p(ole)?\s*\+\s*n\b/.test(t)) { out.push('TPN'); t = t.replace(/\btp\s*\+\s*n\b|\b3\s*p(ole)?\s*\+\s*n\b/g, ' '); }
      if (/\bdp\b/.test(t)) out.push('DP');
      all(t, /(?:^|[^a-z0-9.+])([1-4])[\s-]*p(?:ole)?s?(?![a-z])/g).forEach(function (n) { out.push({ 1: '1P', 2: 'DP', 3: '3P', 4: '4P' }[n]); });
      return uniq(out);
    },
    spd: function (t) {
      var out = [], both = /(?:type|class)[\s-]*(?:1|i)\s*(?:\+|&)\s*(?:(?:type|class)[\s-]*)?(?:2|ii)(?![a-z0-9])|\bt1\s*(?:\+|&)\s*t?2\b/g;
      if (both.test(t)) { out.push('Type 1+2'); t = t.replace(both, ' '); }
      if (/type[\s-]*(?:1|i)\s*\/\s*(?:type[\s-]*)?(?:2|ii)(?![a-z0-9])/.test(t)) out.push('Type 1', 'Type 2');
      if (/type[\s-]*(?:1(?![\d+])|i(?![a-z]))|\bt1\b/.test(t)) out.push('Type 1');
      if (/type[\s-]*(?:2(?!\d)|ii(?![a-z]))|\bt2\b/.test(t)) out.push('Type 2');
      return uniq(out);
    },
    ip: function (t) { return uniq(all(t, /\bip[\s-]*(\d{2})(?!\d)/g).map(function (n) { return 'IP' + n; })); },
    mat: function (t) {
      var out = [];
      if (/polycarbonate/.test(t)) out.push('Polycarbonate');
      if (/\babs\b/.test(t)) out.push('ABS');
      if (/\bmetal(lic)?\b|\bms\b|mild steel|stainless|powder[\s-]*coated/.test(t)) out.push('Metal');
      if (/plastic/.test(t) && (!out.length || out.indexOf('Metal') >= 0)) out.push('plastic');
      return out;
    },
    fsize: function (t) { return all(t, /(?:^|[^\d.])(\d{2}\s*x\s*\d{2})(?!\d)/g).map(function (v) { return v.replace(/\s/g, ''); }); },
    fpole: function (t) {
      if (/both (poles|sides)|\+ve\s*(&|and|\/|\+)\s*-ve|positive\s*(&|and|\/|\+)\s*negative/.test(t)) return ['Positive, Negative'];
      var out = [];
      if (/\bpositive\b|\+ve\b/.test(t)) out.push('Positive');
      if (/\bnegative\b|(^|[^a-z0-9])-ve\b/.test(t)) out.push('Negative');
      return out.length === 2 ? ['Positive, Negative'] : out;
    },
    busbar: function (t) {
      var out = [];
      if (/copper|\bcu\b/.test(t)) out.push('Copper');
      if (/alumin|\balu\b/.test(t)) out.push('Aluminium');
      return out;
    },
    curve: function (t) {
      return uniq(all(t, /\b([bcd])[\s-]*curve\b/g).concat(all(t, /\bcurve[\s:-]*([bcd])\b/g)).map(function (c) { return c.toUpperCase(); }));
    },
    rccbtype: function (t) { return all(t, /\btype[\s:-]*(ac|a)(?![a-z0-9+])/g).map(function (v) { return v.toUpperCase(); }); },
    encsize: function (t) {
      if (/various/.test(t)) return [];
      return uniq(all(t, /(?:^|[^\d.])(\d{2,4}\s*x\s*\d{2,4}(?:\s*x\s*\d{2,4})?)(?![\d.])/g).map(function (v) { return v.replace(/\s/g, ''); }));
    }
  };

  /* The side of each protection line: what the line says, else where such a device sits in a box of this kind. '' = cannot tell.
     DC: string fuses on the input, the isolator and the SPD on the output; an MCB per string is input, one MCB behind several strings or
     behind fuses is output. AC: one main device is the output (grid) side; with several inverter inputs an unmarked breaker could be either. */
  function sideOf(x, kind, list, said) {
    if (x.mark) return x.mark === '?' ? '' : x.mark;
    if (x.dev === 'spd' || x.dev === 'rccb') return 'out';
    if (kind === 'ac') return Number(said.acin) > 1 ? '' : 'out';
    if (x.dev === 'fuse') return 'in';
    if (x.dev === 'isolator') return 'out';
    if (list.some(function (y) { return y.dev === 'fuse'; })) return 'out';
    var qty = list.reduce(function (n, y) { return n + (y.dev === 'mcb' ? y.qty : 0); }, 0), inputs = Number(said['in']) || 0;
    if (!inputs || qty >= inputs) return 'in';
    return qty === 1 || qty === Number(said.out) ? 'out' : '';
  }

  /* the lines of the BOM, by what they are: {'out.spd': [text], 'in.fuse': [text], earth: [text], ...} */
  function sort(rec, products, kind, said) {
    var byId = {}, L = {}, sided = [];
    (products || []).forEach(function (p) { byId[p.id] = p; });
    function add(k, t) { (L[k] = L[k] || []).push(t); }
    (rec.items || []).forEach(function (it) {
      var p = it && byId[it.pid];
      if (!p || (it.qty != null && !(Number(it.qty) > 0))) return;
      var n = norm(p.n), cat = norm(p.cat), t = norm([p.n, p.spec, p.size].filter(Boolean).join(' ; '));
      var where = norm([p.n, it.n, it.note].filter(Boolean).join(' ; ')), into = IN_SIDE.test(where), outof = OUT_SIDE.test(where);
      function dev(k) { sided.push({ dev: k, t: t, qty: it.qty == null ? 1 : Number(it.qty), mark: into && outof ? '?' : into ? 'in' : outof ? 'out' : '' }); }
      if (/enclosure|junction box/.test(cat) || /\benclosure\b|\bjunction box\b/.test(n)) return add('encl', t);
      if (/blocking diode/.test(t) && /diode/.test(n)) return add('diode', t);
      if (/earth(ing)?[\s-]*(t\.?\s*b(?![a-z])|terminal)/.test(n)) return add('earth', t);
      if (/energy meter|kwh[\s-]*meter/.test(t) || (/meter|\bmfm\b/.test(n) && /\bkwh\b/.test(t))) return add('meter', t);
      if (/indicat(or|ing|ion)|pilot (lamp|light)/.test(n) && !/fuse|meter/.test(n)) return add('lamp', t);
      if (/change[\s-]*over/.test(n)) return add('changeover', t);
      if (/string[\s-]*monitor/.test(n)) return add('smon', t);
      if (/bus[\s-]?bar/.test(n) && !/cover|support|holder|insulator/.test(n)) return add('busbar', t);
      if (/contactor/.test(n)) return add('contactor', t);
      if (/(voltage|uv|ov)[\w \/-]*relay/.test(n)) return add('relay', t);
      if (/bus[\s-]?bar|\bcover\b|\bplate\b|\blabel|\bcable\b|\blugs?\b/.test(n)) return;
      var side = /\bdc\b/.test(n) ? 'dc' : /\bac\b/.test(n) ? 'ac' : /\bdc\b/.test(cat) ? 'dc' : /\bac\b/.test(cat) ? 'ac' : kind;
      if (side !== kind) return;
      if (/\bspd\b|surge/.test(n)) return dev('spd');
      if (/\brccb\b/.test(n)) return dev('rccb');
      if (/\bmccb\b/.test(n)) return dev('mccb');
      if (/\bmcb\b/.test(n)) return dev('mcb');
      if (/\bfuses?\b/.test(n)) return dev('fuse');
      if (/isolator|disconnector|\bdc switch\b/.test(n)) return dev('isolator');
    });
    sided.forEach(function (x) { var side = sideOf(x, kind, sided, said); if (side) add(side + '.' + x.dev, x.t); });
    return L;
  }

  /* one value or ''. said = what the BOM's own text states; lines = texts of the lines that may state it.
     The BOM decides only among what every stating line allows; without it, all lines together must say one thing. */
  function decide(said, lines, read) {
    var sets = (lines || []).map(read).filter(function (s) { return s.length; });
    if (said.length > 1) return '';
    if (said.length === 1) return sets.every(function (s) { return s.indexOf(said[0]) >= 0; }) ? said[0] : '';
    var u = uniq([].concat.apply([], sets));
    return u.length === 1 ? u[0] : '';
  }

  function derive(rec, data) {
    rec = rec || {};
    var out = {}, kinds = BA || root.BomAttrs, kind = kinds.kind(rec.cat);
    var said = kinds.parse(rec);
    var L = sort(rec, data && data.products, kind, said);
    var name = norm([rec.n, rec.specs, Array.isArray(rec.tags) ? rec.tags.join(' ; ') : rec.tags].filter(Boolean).join(' ; '));
    /* the BOM text without the RCCB / MCCB ratings, so they are not read as the MCB or fuse rating */
    var devRe = /\b(rccb|mccb)\s*[:-]?\s*\d+\s*a(?![a-z])|\d+\s*a\s*(rccb|mccb)\b/g, rest = name.replace(devRe, ' ');
    var rcRe = /\brccb\s*[:-]?\s*\d+\s*a(?![a-z])|\d+\s*a\s*rccb\b/g;
    var rcSaid = all(name, /\brccb\s*[:-]?\s*(\d+)\s*a(?![a-z])/g).concat(all(name, /(?:^|[^a-z0-9.])(\d+)\s*a\s*rccb\b/g));

    /* set(key, value, allowed): kept only when it is one of the options (no list: a positive number or free text) */
    var master = Object.create(null); kinds.defs().forEach(function (d) { if (d.type === 'choice' && d.options.length) master[d.key] = d.options; });
    function set(k, v, allowed) { if (allowed && master[k]) allowed = master[k]; if (v && (!allowed || allowed.indexOf(v) >= 0)) out[k] = v; }
    function line(k, group, read, allowed, told) { if (L[group]) set(k, decide(told || [], L[group], read), allowed); }
    function dcPoles(t) { return READ.poles(t).map(function (v) { return v === 'DP' ? '2P' : v; }); }
    function spdSide(group, other, key, volt, ka, readVolt, volts) {
      if (!L[group]) return;
      set(key, decide(L[other] ? [] : READ.spd(name), L[group], READ.spd), ['Type 2', 'Type 1+2']);
      if (out[key]) { line(volt, group, readVolt, volts); line(ka, group, READ.ka); }
    }

    set('ip', decide(READ.ip(name), L.encl, READ.ip), IPS);
    set('mat', decide(READ.mat(name), L.encl, READ.mat), ['ABS', 'Polycarbonate', 'Metal']);
    line('encsize', 'encl', READ.encsize);

    if (kind === 'dc') {
      set('vdc', decide(READ.vdc(name), [], READ.vdc), VOLTS);
      var DC_DEV = [['fuse', 'Fuse'], ['mcb', 'DC MCB'], ['isolator', 'DC Isolator']];
      var found = { 'in': DC_DEV.filter(function (d) { return L['in.' + d[0]]; }), out: DC_DEV.filter(function (d) { return L['out.' + d[0]]; }) };
      /* the rating in the BOM's own text is given to a side only when the other side has no device */
      var sideDevice = function (side, key, other) {
        var list = found[side], at = side + '.';
        if (list.length !== 1) return;
        var dev = list[0][0], input = side === 'in';
        set(key, list[0][1]);
        line(input ? 'amp' : 'oamp', at + dev, READ.amp, AMPS, found[other].length ? [] : READ.amp(rest));
        line(input ? 'fvolt' : 'ovolt', at + dev, READ.vdc, VOLTS);
        if (input && dev === 'fuse') {
          line('fsize', at + dev, READ.fsize, ['10x38', '14x51', '10x85']);
          line('fpole', at + dev, READ.fpole, ['Positive', 'Negative', 'Positive, Negative']);
        } else if (dev === 'mcb') {
          line(input ? 'dcpole' : 'opole', at + dev, dcPoles, ['2P', '4P']);
          line(input ? 'dcka' : 'oka', at + dev, READ.ka);
        } else if (dev === 'isolator') line(input ? 'isopole' : 'opole', at + dev, dcPoles, ['2P', '4P']);
      };
      sideDevice('in', 'prot', 'out');
      sideDevice('out', 'oprot', 'in');
      spdSide('in.spd', 'out.spd', 'ispd', 'ispdv', 'ispdka', READ.vdc, ['600', '1000', '1500']);
      spdSide('out.spd', 'in.spd', 'dcspd', 'dcspdv', 'dcspdka', READ.vdc, ['600', '1000', '1500']);
      if (L.diode) out.bdiode = 'yes';
      if (L.smon) out.smon = 'yes';
    }

    if (kind === 'ac') {
      var acLines = [];
      Object.keys(L).forEach(function (k) { if (/\.(spd|mcb|mccb|rccb|isolator)$/.test(k)) acLines = acLines.concat(L[k]); });
      set('ph', decide(READ.ph(name), acLines, READ.ph), ['1', '3']);
      set('acv', decide(READ.vac(name).filter(function (v) { return v === '230' || v === '415'; }), [], READ.vac), ['230', '415']);
      set('acin', said.acin);
      var inputs = !!(L['in.mcb'] || L['in.mccb'] || L['in.isolator']);
      var devices = function (side) {
        return [['mcb', 'MCB'], ['mccb', 'MCCB'], ['isolator', 'Isolator']].filter(function (d) { return L[side + '.' + d[0]]; }).map(function (d) { return d[1]; }).join(', ');
      };
      /* a rating in the BOM name goes to the only breaker of the box: never when there are two, and never across sides */
      var lone = function (k) { return !inputs && ['out.mcb', 'out.mccb', 'out.isolator'].every(function (x) { return x === k || !L[x]; }) ? READ.amp(k === 'out.mccb' ? name.replace(rcRe, ' ') : rest) : []; };
      set('iacdev', devices('in'));
      line('imcb', 'in.mcb', READ.amp, MCB_AMPS);
      line('imccb', 'in.mccb', READ.amp, null);
      line('iiso', 'in.isolator', READ.amp, AMPS);
      line('icurve', 'in.mcb', READ.curve, ['B', 'C', 'D']);
      line('ika', L['in.mccb'] ? 'in.mccb' : 'in.mcb', READ.ka, null);
      var inBreakers = [].concat(L['in.mcb'] || [], L['in.mccb'] || [], L['in.isolator'] || []);
      if (inBreakers.length) set('ipoles', decide([], inBreakers, READ.poles), ['DP', 'TPN', '4P']);
      set('oacdev', devices('out'));
      line('mcb', 'out.mcb', READ.amp, MCB_AMPS, lone('out.mcb'));
      line('mccb', 'out.mccb', READ.amp, null, lone('out.mccb'));
      line('oiso', 'out.isolator', READ.amp, AMPS, lone('out.isolator'));
      line('poles', L['out.mcb'] ? 'out.mcb' : L['out.mccb'] ? 'out.mccb' : 'out.isolator', READ.poles, ['DP', 'TPN', '4P'], inputs ? [] : READ.poles(name));
      line('curve', 'out.mcb', READ.curve, ['B', 'C', 'D']);
      line('acka', L['out.mccb'] ? 'out.mccb' : 'out.mcb', READ.ka, null);
      if (L['out.rccb']) {
        line('rccb', 'out.rccb', READ.amp, ['25', '40', '63', '80', '100'], rcSaid);
        if (out.rccb) { line('rccbma', 'out.rccb', READ.ma, ['30', '100', '300']); line('rccbtype', 'out.rccb', READ.rccbtype, ['AC', 'A']); }
      }
      spdSide('in.spd', 'out.spd', 'ispd', 'iacspdv', 'ispdka', READ.vac, ['275', '320', '385']);
      spdSide('out.spd', 'in.spd', 'acspd', 'acspdv', 'acspdka', READ.vac, ['275', '320', '385']);
      var nvr = [];
      if (L.contactor && /\bnvr\b/.test(name)) nvr.push('NVR contactor');
      if (L.relay) nvr.push('UV/OV relay');
      set('nvr', nvr.join(', '));
      if (L.meter) out.meter = 'yes';
      if (L.changeover) out.changeover = 'yes';
    }
    if (kind !== 'other') {
      if (L.earth) out.earth = 'yes';
      if (L.lamp) out.lamp = 'yes';
      if (L.busbar) set('busbar', decide(READ.busbar(name), L.busbar, READ.busbar), ['Copper', 'Aluminium']);
    }
    return out;
  }

  var api = { derive: derive };
  root.SpecDerive = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
