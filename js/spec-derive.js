/* spec-derive.js - fills a BOM's technical fields (docs/SPEC_MASTER_CONTRACT.md) from its component lines. Pure: SpecDerive.derive(rec, data),
   rec = {n, specs, tags, cat, items: [{pid, qty}]}, data = {products}. Returns only DEFAULTS keys, values as their options, all strings.
   Nothing is guessed: a line that lists several ratings gives none, unless the BOM's own name / specs / tags state one of them. */
(function (root) {
  'use strict';
  var BA = typeof module !== 'undefined' && module.exports ? require('./bom-attrs.js') : null;

  var AMPS = ['10', '12', '15', '16', '20', '25', '30', '32', '40', '50', '63', '80', '100', '125', '160', '200', '250'];
  var MCB_AMPS = ['16', '20', '25', '32', '40', '50', '63', '80', '100', '125'];
  var IPS = ['IP54', 'IP65', 'IP66', 'IP67'];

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
    curve: function (t) {
      return uniq(all(t, /\b([bcd])[\s-]*curve\b/g).concat(all(t, /\bcurve[\s:-]*([bcd])\b/g)).map(function (c) { return c.toUpperCase(); }));
    },
    rccbtype: function (t) { return all(t, /\btype[\s:-]*(ac|a)(?![a-z0-9+])/g).map(function (v) { return v.toUpperCase(); }); },
    encsize: function (t) {
      if (/various/.test(t)) return [];
      return uniq(all(t, /(?:^|[^\d.])(\d{2,4}\s*x\s*\d{2,4}(?:\s*x\s*\d{2,4})?)(?![\d.])/g).map(function (v) { return v.replace(/\s/g, ''); }));
    }
  };

  /* the lines of the BOM, by what they are: {dcspd: [text], fuse: [text], ...} */
  function sort(rec, products, kind) {
    var byId = {}, L = {};
    (products || []).forEach(function (p) { byId[p.id] = p; });
    function add(k, t) { (L[k] = L[k] || []).push(t); }
    (rec.items || []).forEach(function (it) {
      var p = it && byId[it.pid];
      if (!p || (it.qty != null && !(Number(it.qty) > 0))) return;
      var n = norm(p.n), cat = norm(p.cat), t = norm([p.n, p.spec, p.size].filter(Boolean).join(' ; '));
      if (/enclosure|junction box/.test(cat) || /\benclosure\b|\bjunction box\b/.test(n)) return add('encl', t);
      if (/blocking diode/.test(t) && /diode/.test(n)) return add('diode', t);
      if (/earth(ing)?[\s-]*(t\.?\s*b(?![a-z])|terminal)/.test(n)) return add('earth', t);
      if (/energy meter|kwh[\s-]*meter/.test(t) || (/meter|\bmfm\b/.test(n) && /\bkwh\b/.test(t))) return add('meter', t);
      if (/indicat(or|ing|ion)|pilot (lamp|light)/.test(n) && !/fuse|meter/.test(n)) return add('lamp', t);
      if (/change[\s-]*over/.test(n)) return add('changeover', t);
      if (/bus[\s-]?bar|\bcover\b|\bplate\b|\blabel|\bcable\b|\blugs?\b/.test(n)) return;
      var side = /\bdc\b/.test(n) ? 'dc' : /\bac\b/.test(n) ? 'ac' : /\bdc\b/.test(cat) ? 'dc' : /\bac\b/.test(cat) ? 'ac' : kind;
      if (side !== kind) return;
      if (/\bspd\b|surge/.test(n)) return add('spd', t);
      if (/\brccb\b/.test(n)) return add('rccb', t);
      if (/\bmccb\b/.test(n)) return add('mccb', t);
      if (/\bmcb\b/.test(n)) return add('mcb', t);
      if (/\bfuses?\b/.test(n)) return add('fuse', t);
      if (/isolator|disconnector|\bdc switch\b/.test(n)) return add('isolator', t);
    });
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
    var L = sort(rec, data && data.products, kind);
    var name = norm([rec.n, rec.specs, Array.isArray(rec.tags) ? rec.tags.join(' ; ') : rec.tags].filter(Boolean).join(' ; '));
    /* the BOM text without the RCCB / MCCB ratings, so they are not read as the MCB or fuse rating */
    var devRe = /\b(rccb|mccb)\s*[:-]?\s*\d+\s*a(?![a-z])|\d+\s*a\s*(rccb|mccb)\b/g, rest = name.replace(devRe, ' ');
    var rcSaid = all(name, /\brccb\s*[:-]?\s*(\d+)\s*a(?![a-z])/g).concat(all(name, /(?:^|[^a-z0-9.])(\d+)\s*a\s*rccb\b/g));

    /* set(key, value, allowed): kept only when it is one of the options (no list: a positive number or free text) */
    function set(k, v, allowed) { if (v && (!allowed || allowed.indexOf(v) >= 0)) out[k] = v; }
    function line(k, group, read, allowed, said) { if (L[group]) set(k, decide(said || [], L[group], read), allowed); }

    set('ip', decide(READ.ip(name), L.encl, READ.ip), IPS);
    set('mat', decide(READ.mat(name), L.encl, READ.mat), ['ABS', 'Polycarbonate', 'Metal']);
    line('encsize', 'encl', READ.encsize);

    if (kind === 'dc') {
      set('vdc', decide(READ.vdc(name), [], READ.vdc), ['600', '1000', '1100', '1500']);
      var prots = [['fuse', 'Fuse'], ['mcb', 'DC MCB'], ['isolator', 'DC Isolator']].filter(function (p) { return L[p[0]]; });
      if (prots.length === 1) {
        var dev = prots[0][0];
        set('prot', prots[0][1]);
        line('amp', dev, READ.amp, AMPS, READ.amp(rest));
        if (dev === 'fuse') {
          line('fvolt', 'fuse', READ.vdc, ['600', '1000', '1500']);
          line('fsize', 'fuse', READ.fsize, ['10x38', '14x51']);
          line('fpole', 'fuse', READ.fpole, ['Positive', 'Negative', 'Positive, Negative']);
        } else if (dev === 'mcb') {
          line('dcpole', 'mcb', function (t) { return READ.poles(t).map(function (v) { return v === 'DP' ? '2P' : v; }); }, ['2P', '4P']);
          line('dcka', 'mcb', READ.ka);
        } else line('isopole', 'isolator', function (t) { return READ.poles(t).map(function (v) { return v === 'DP' ? '2P' : v; }); }, ['2P', '4P']);
      }
      if (L.spd) {
        set('dcspd', decide(READ.spd(name), L.spd, READ.spd), ['Type 2', 'Type 1+2']);
        if (out.dcspd) { line('dcspdv', 'spd', READ.vdc, ['600', '1000', '1500']); line('dcspdka', 'spd', READ.ka); }
      }
      if (L.diode) out.bdiode = 'yes';
      if (L.earth) out.earth = 'yes';
    }

    if (kind === 'ac') {
      var acLines = [].concat(L.spd || [], L.mcb || [], L.mccb || [], L.rccb || [], L.isolator || []);
      set('ph', decide(READ.ph(name), acLines, READ.ph), ['1', '3']);
      set('acv', decide(READ.vac(name).filter(function (v) { return v === '230' || v === '415'; }), [], READ.vac), ['230', '415']);
      /* a rating in the BOM name is not given to the MCB or the MCCB when the box has both */
      line('mcb', 'mcb', READ.amp, MCB_AMPS, L.mccb ? [] : READ.amp(rest));
      line('poles', 'mcb', READ.poles, ['DP', 'TPN', '4P'], READ.poles(name));
      line('curve', 'mcb', READ.curve, ['B', 'C', 'D']);
      line('mccb', 'mccb', READ.amp, null, L.mcb ? [] : READ.amp(name.replace(/\brccb\s*[:-]?\s*\d+\s*a(?![a-z])|\d+\s*a\s*rccb\b/g, ' ')));
      if (L.rccb) {
        line('rccb', 'rccb', READ.amp, ['25', '40', '63', '80', '100'], rcSaid);
        if (out.rccb) { line('rccbma', 'rccb', READ.ma, ['30', '100', '300']); line('rccbtype', 'rccb', READ.rccbtype, ['AC', 'A']); }
      }
      if (L.spd) {
        set('acspd', decide(READ.spd(name), L.spd, READ.spd), ['Type 2', 'Type 1+2']);
        if (out.acspd) line('acspdka', 'spd', READ.ka);
      }
      if (L.meter) out.meter = 'yes';
      if (L.lamp) out.lamp = 'yes';
      if (L.changeover) out.changeover = 'yes';
    }
    return out;
  }

  var api = { derive: derive };
  root.SpecDerive = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
