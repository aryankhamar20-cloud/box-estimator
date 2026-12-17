/* SearchMatch: the one matcher of the search boxes (top bar, New Quote BOMs and kits, BOM Manager).
   Pure: no screen, no stored state except a cache. Case, spaces, hyphens, unit spellings and word order do not matter;
   small typos are forgiven in words only. Numbers and ratings (32A, 600V, 3Ph, 2 out) are never fuzzy. */
(function (root) {
  'use strict';

  /* ── normalising ──────────────────────────────────────────────── */
  var UNITS = [   /* the order matters: the longer unit first */
    ['ph', 'phases|phase|phas|phse|fase|faze|ph'],
    ['in', 'inputs|input|in'],
    ['out', 'outputs|output|out'],
    ['ch', 'channels|channel|chanel|strings|string|ch'],
    ['kva', 'kva'], ['ka', 'ka'], ['kw', 'kw'],
    ['v', 'voltage|volts|volt|vdc|vac|v\\.dc|v\\.ac|v'],
    ['a', 'amperes|ampere|ampears|ampear|amphere|ampier|ampair|ampare|ampeer|amps|amp|a'],
    ['p', 'poles|pole|p'],
    ['sqmm', 'sqmm']
  ];
  var UNIT_RE = UNITS.map(function (u) { return [u[0], new RegExp('(?<![\\d.])(\\d+(?:\\.\\d+)?)[\\s-]*(?:' + u[1] + ')(?![a-z])', 'g')]; });
  /* "16/32A", "230-415Vac": every number of the list gets the unit */
  var LIST_RE = UNITS.filter(function (u) { return /^(a|v|ka|p|ph|sqmm)$/.test(u[0]); }).map(function (u) {
    return [u[0], new RegExp('(?<![\\d.])((?:\\d+(?:\\.\\d+)?\\s*[\\/-]\\s*)+\\d+(?:\\.\\d+)?)[\\s-]*(?:' + u[1] + ')(?![a-z])', 'g')];
  });
  var NUM_WORDS = { one: 1, single: 1, two: 2, dual: 2, double: 2, three: 3, triple: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
  var NUM_WORD_RE = new RegExp('\\b(' + Object.keys(NUM_WORDS).join('|') + ')[\\s-]*(?=(?:phase|ph|input|inputs|in|output|outputs|out)\\b)', 'g');

  var normCache = new Map();
  function norm(s) {
    var key = String(s == null ? '' : s), r = normCache.get(key);
    if (r !== undefined) return r;
    r = key.toLowerCase()
      .replace(/(\d)\s*[×*]\s*(?=\d)/g, '$1x')
      .replace(/\b([ad])\.\s*c\b\.?/g, '$1c')
      .replace(/\bsq\.?\s*mm/g, 'sqmm').replace(/(\d)\s*sq\.?\s*mm/g, '$1sqmm')
      .replace(/(\d)\s*i\s*\/\s*p\b/g, '$1in').replace(/(\d)\s*o\s*\/\s*p\b/g, '$1out')
      .replace(/\b([ad])\s*c[\s-]*db\b/g, '$1cdb')
      .replace(/\bip[\s-]*(\d{2})\b/g, 'ip$1')
      .replace(NUM_WORD_RE, function (_, w) { return NUM_WORDS[w] + ' '; })
      /* "2x2" is 2 in 2 out; a size such as 25x10 mm or 200x150x100 is not */
      .replace(/(?<![\d.x])(\d{1,2})\s*x\s*(\d{1,2})(?![\d.]|\s*(?:x|mm|cm|sqmm|\/))/g, ' $1in $2out ');
    LIST_RE.forEach(function (u) {
      r = r.replace(u[1], function (_, list) { return ' ' + list.split(/\s*[\/-]\s*/).map(function (n) { return n + u[0]; }).join(' ') + ' '; });
    });
    r = r.replace(/(?<![\d.])(\d+(?:\.\d+)?)[\s-]*kv(?![a-z])/g, function (_, n) { return ' ' + (parseFloat(n) * 1000) + 'v '; });
    UNIT_RE.forEach(function (u) { r = r.replace(u[1], ' $1' + u[0] + ' '); });
    r = r.replace(/(?<!type[\s-]*)(?<![\d.])(\d{1,2})[\s-]*(fuse|spd|mccb|mcb)s?(?![a-z])/g, ' $1$2 $2 ')
      .replace(/[^a-z0-9.]+/g, ' ').replace(/(^|\s)\.+|\.+(?=\s|$)/g, '$1').replace(/\s+/g, ' ').trim();
    if (normCache.size > 20000) normCache.clear();
    normCache.set(key, r);
    return r;
  }
  function squash(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, ''); }

  /* ── the typed text ───────────────────────────────────────────── */
  var RATING_RE = /^(\d+(?:\.\d+)?)(ph|in|out|ch|kva|ka|kw|v|a|p|sqmm|fuse|spd|mccb|mcb)$/;
  var SOFT = { box: 1, 'with': 1, 'for': 1, and: 1, the: 1, of: 1, amp: 1, amps: 1, ampere: 1, volt: 1, volts: 1, ph: 1, phase: 1 };   /* may be missing from the match */

  function parse(q) {
    var seen = {}, terms = [], volts = false;
    norm(q).split(' ').forEach(function (t) {
      if (!t || Object.prototype.hasOwnProperty.call(seen, t)) return;
      seen[t] = 1;
      var m = RATING_RE.exec(t);
      if (m) { terms.push({ t: 'r', kind: m[2], val: String(parseFloat(m[1])), s: t }); if (m[2] === 'v') volts = true; }
      else if (/^\d+(\.\d+)?$/.test(t)) terms.push({ t: 'n', val: t, s: t });
      else terms.push({ t: 'w', s: t, soft: t.length < 2 || Object.prototype.hasOwnProperty.call(SOFT, t) || (volts && (t === 'dc' || t === 'ac')) });
    });
    if (terms.every(function (x) { return x.soft; })) terms.forEach(function (x) { x.soft = false; });
    return terms;
  }

  /* ── the technical fields of a BOM (docs/BOM_ATTRS_CONTRACT.md) ── */
  function boxKind(group) {
    var g = String(group == null ? '' : group).toLowerCase();
    if (/acdb|\bac\b|\blt\b|isolator|changeover/.test(g)) return 'ac';
    return /dcdb|\bdc\b|smb|ajb|string|combiner/.test(g) ? 'dc' : 'other';
  }
  var COMMON = ['kw', 'ip', 'mat'];
  var BY_KIND = { dc: ['in', 'out', 'vdc', 'prot', 'amp', 'oprot', 'oamp', 'dcspd'], ac: ['ph', 'mcb', 'poles', 'rccb', 'rccbma', 'acspd'], other: [] };
  /* the field definitions (js/bom-attrs.js); without that script, the built-in keys above */
  function definitions() { return root.BomAttrs || (typeof module !== 'undefined' && module.exports ? require('./bom-attrs.js') : null); }
  /* the filled fields that belong to the box's group: a value left from another group, or of a hidden field, is not read */
  function attrsOf(t) {
    var a = (t && t.attrs) || {}, out = {}, D = definitions();
    var keys = D ? D.fields(t && t.cat).map(function (f) { return f.key; }) : COMMON.concat(BY_KIND[boxKind(t && t.cat)]);
    keys.forEach(function (k) { if (a[k] != null && a[k] !== '') out[k] = String(a[k]); });
    return out;
  }
  /* these keys have their own search words below; any other field marked as a filter adds its value */
  var OWN = { 'in': 1, out: 1, vdc: 1, ph: 1, kw: 1, amp: 1, mcb: 1, rccb: 1, rccbma: 1, poles: 1, ip: 1, mat: 1, prot: 1, oprot: 1, oamp: 1, dcspd: 1, acspd: 1 };
  /* what the fields add to the search: words as staff type them, and the ratings that replace the ones read from the text */
  function said(a) {
    if (!Object.keys(a).length) return null;
    var words = [], over = {};
    function rate(kind, v) { var n = String(parseFloat(v)); words.push(n + kind); over[kind] = [n]; }
    if (a['in']) { rate('in', a['in']); over.ch = over['in']; }
    if (a.out) rate('out', a.out);
    if (a.vdc) rate('v', a.vdc);
    if (a.ph) rate('ph', a.ph);
    if (a.kw) rate('kw', a.kw);
    if (a.amp) rate('a', a.amp);
    if (a.mcb) { rate('a', a.mcb); words.push('MCB'); }
    if (a.rccb && a.rccb !== 'None') { words.push('RCCB', a.rccb + 'a'); if (over.a) over.a = over.a.concat(String(parseFloat(a.rccb))); }
    if (a.rccbma) words.push('RCCB', a.rccbma + 'mA');
    if (a.poles === '4P') rate('p', 4);
    else if (a.poles === 'DP') { rate('p', 2); words.push('DP'); }
    else if (a.poles) words.push(a.poles);
    if (a.oamp) { words.push(a.oamp + 'a'); if (over.a) over.a = over.a.concat(String(parseFloat(a.oamp))); }
    ['ip', 'mat', 'prot', 'oprot'].forEach(function (k) { if (a[k] && a[k] !== 'None') words.push(a[k]); });
    ['dcspd', 'acspd'].forEach(function (k) { if (a[k] && a[k] !== 'None') words.push('SPD ' + a[k]); });
    var D = definitions();
    (D ? D.defs() : []).forEach(function (f) {
      if (OWN[f.key] || !f.filter || !a[f.key]) return;
      words.push(f.type === 'tick' ? f.label : a[f.key] + (f.unit ? ' ' + f.unit : ''));
    });
    return { words: words, over: over, ip: a.ip ? norm(a.ip) : '' };
  }
  var IP_RE = /^ip\d\d$/;

  /* ── one searchable thing ─────────────────────────────────────── */
  var INNER_KINDS = { a: 1, v: 1 };                       /* from a part inside a BOM: only its size and name (the spec lists a whole range) */
  var INNER_ANY = { ka: 1, kva: 1, p: 1, sqmm: 1 };       /* ratings a box name never states */
  function addRates(to, text, ok) {
    text.split(' ').forEach(function (t) {
      var m = RATING_RE.exec(t);
      if (m && (!ok || ok[m[2]])) (to[m[2]] || (to[m[2]] = {}))[String(parseFloat(m[1]))] = 1;
    });
  }
  var docCache = new Map();
  /* src: { name, group, own: [the thing's own texts], parts: [[name, size, spec, brand], ...], said: a BOM's fields or nothing } */
  function doc(src) {
    var key = JSON.stringify(src), d = docCache.get(key);
    if (d) return d;
    var own = (src.own || []).concat(src.said ? src.said.words : []).map(function (x) { return String(x == null ? '' : x); });
    var texts = own.map(norm);
    d = {
      raw: own.map(function (x) { return x.toLowerCase(); }),
      squashed: own.map(squash).concat(texts.map(squash)),
      tokens: [], nums: {}, rate: {}, name: norm(src.name).split(' '), group: squash(src.group), types: norm((src.name || '') + ' ' + (src.group || '')).split(' '),
      inner: [], innerRate: {}
    };
    texts.forEach(function (t) {
      t.split(' ').forEach(function (w) { if (w) { d.tokens.push(w); if (/^\d+(\.\d+)?$/.test(w)) d.nums[w] = 1; } });
      addRates(d.rate, t);
    });
    if (src.said) {   /* a filled field wins over the text */
      d.over = src.said.over; d.ip = src.said.ip;
      Object.keys(d.over).forEach(function (k) {
        d.rate[k] = {};
        d.over[k].forEach(function (v) { d.rate[k][v] = 1; });
      });
    }
    (src.parts || []).forEach(function (p) {
      var name = norm(p[0]), size = norm(p[1]), spec = norm(p[2]), brand = norm(p[3]);
      [name, size, spec, brand].forEach(function (t) { t.split(' ').forEach(function (w) { if (w) d.inner.push(w); }); });
      addRates(d.innerRate, name + ' ' + size, INNER_KINDS);
      addRates(d.innerRate, name + ' ' + size + ' ' + spec, INNER_ANY);
    });
    if (docCache.size > 8000) docCache.clear();
    docCache.set(key, d);
    return d;
  }

  /* ── words ────────────────────────────────────────────────────── */
  var CODES = ['acdb', 'dcdb', 'mccb', 'mcb', 'rccb', 'rcbo', 'elcb', 'spd', 'smb', 'mfm', 'nvr', 'ajb'];   /* one letter apart means another box */
  function isCode(w) { return CODES.indexOf(w) >= 0; }
  /* needle inside hay, but never a piece of a longer number ("2in" is not in "12in", "60" is not in "600v") */
  function hasPart(hay, needle) {
    for (var i = hay.indexOf(needle); i >= 0; i = hay.indexOf(needle, i + 1)) {
      if (/^\d/.test(needle) && /[\d.]/.test(hay.charAt(i - 1))) continue;
      if (/\d$/.test(needle) && /\d/.test(hay.charAt(i + needle.length))) continue;
      return true;
    }
    return false;
  }
  function direct(tokens, w) {
    var best = 0, stem = w.length > 3 && w.charAt(w.length - 1) === 's' ? w.slice(0, -1) : '';
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i], s = 0;
      if (t === w) return 1;
      if (t === stem) s = 0.9;
      else if (w.length >= 2 && t.indexOf(w) === 0 && hasPart(t, w)) s = 0.9;
      else if (w.length >= 3 && hasPart(t, w)) s = 0.7;
      if (s > best) best = s;
    }
    return best;
  }
  /* edit distance with swapped neighbours counted once; stops mattering above 2 */
  function distance(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 3;
    var prev2 = null, prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) {
        var cost = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
      }
      prev2 = prev; prev = cur;
    }
    return prev[b.length];
  }
  function fuzzy(tokens, w) {
    if (w.length < 4 || /\d/.test(w) || isCode(w)) return 0;
    var max = w.length >= 8 ? 2 : 1, best = 0;
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (t.length < 3 || /\d/.test(t) || isCode(t)) continue;
      if (distance(w, t) <= max) return 0.5;
      if (w.length >= 5 && t.length > w.length && distance(w, t.slice(0, w.length)) <= max) best = 0.45;   /* a word still being typed */
    }
    return best;
  }
  /* "dcbd" for "dcdb": two neighbouring letters swapped */
  function swappedCode(w) {
    for (var c = 0; c < CODES.length; c++) {
      var code = CODES[c];
      if (code.length !== w.length || code === w) continue;
      for (var i = 0; i < w.length - 1; i++) if (w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2) === code) return code;
    }
    return '';
  }
  function wordScore(d, w) {
    if (d.ip && IP_RE.test(w)) return d.ip === w ? 1 : 0;
    var s = direct(d.tokens, w);
    if (!s && w.length >= 4 && d.squashed.some(function (x) { return hasPart(x, w); })) s = 0.6;
    if (s < 0.6 && d.inner.length) s = Math.max(s, direct(d.inner, w) * 0.6);
    return s;
  }

  /* ── numbers and ratings: exact values only ───────────────────── */
  function has(map, v) { return !!map && Object.prototype.hasOwnProperty.call(map, v); }
  function ratingScore(d, term) {
    if (d.rate[term.kind]) return has(d.rate[term.kind], term.val) ? 1 : 0;      /* what the box says about itself wins over its parts */
    return has(d.innerRate[term.kind], term.val) ? 0.5 : 0;
  }
  function numberScore(d, val, loose) {
    if (loose) return d.squashed.some(function (x) { return x.indexOf(val) >= 0; }) ? 1 : 0;   /* quote numbers, phones: a part of the number is enough */
    if (Object.keys(d.rate).some(function (k) { return has(d.rate[k], val); })) return 1;
    if (has(d.nums, val)) return 0.8;
    return Object.keys(d.innerRate).some(function (k) { return !d.rate[k] && has(d.innerRate[k], val); }) ? 0.4 : 0;
  }

  /* ── the match ────────────────────────────────────────────────── */
  /* scores[i][n]: how well thing n matches typed term i; 0 = not at all */
  function scoreAll(terms, docs, loose) {
    return terms.map(function (term) {
      if (term.t === 'r') return docs.map(function (d) { return ratingScore(d, term); });
      if (term.t === 'n') return docs.map(function (d) { return numberScore(d, term.val, loose); });
      var row = docs.map(function (d) { return wordScore(d, term.s); });
      if (row.some(Boolean)) return row;
      /* no thing holds the word as typed: a typing mistake */
      var code = term.s.length >= 3 ? swappedCode(term.s) : '';
      if (code) return docs.map(function (d) { return wordScore(d, code); });
      return docs.map(function (d) { return fuzzy(d.tokens, term.s) || fuzzy(d.inner, term.s) * 0.6; });
    });
  }
  /* the old plain "the text contains it", kept: a half-typed code ("2in2o"), a phone, a quote number without its hyphen */
  function plain(d, q, terms, loose) {
    var low = String(q).toLowerCase().trim(), sq = squash(q), rated = terms.some(function (x) { return x.t === 'r'; });
    if (loose) {
      if (d.raw.some(function (x) { return rated ? hasPart(x, low) : x.indexOf(low) >= 0; })) return true;
      return !rated && sq.length >= 3 && d.squashed.some(function (x) { return x.indexOf(sq) >= 0; });
    }
    return !/\s/.test(low) && sq.length >= 3 && d.squashed.some(function (x) { return hasPart(x, sq); });
  }
  /* the typed text names a rating that a filled field of this box says otherwise */
  function against(d, terms) {
    return !!d.over && terms.some(function (t) {
      if (t.t === 'r') return has(d.over, t.kind) && !has(d.rate[t.kind], t.val);
      return !!d.ip && IP_RE.test(t.s) && d.ip !== t.s;
    });
  }
  function exactScore(scores, terms, i) {
    var sum = 0;
    for (var k = 0; k < terms.length; k++) {
      if (!scores[k][i] && !terms[k].soft) return 0;
      sum += scores[k][i];
    }
    return terms.length ? sum / terms.length : 0;
  }

  /* the box types: the usual codes and every word of the group names */
  function typeWords(docs) {
    var out = { dcdb: 1, acdb: 1, isolator: 1, combiner: 1, smb: 1, ajb: 1 };
    docs.forEach(function (d) { d.groupWords.forEach(function (w) { if (/^[a-z]{3,}$/.test(w) && !has(SOFT, w)) out[w] = 1; }); });
    return Object.keys(out);
  }
  function near(map, val) {
    var v = parseFloat(val), best = 0;
    Object.keys(map || {}).forEach(function (k) {
      var x = parseFloat(k), r = v > 0 && x > 0 ? Math.min(v, x) / Math.max(v, x) : 0;
      if (r > best) best = r;
    });
    return best;
  }

  /* src(item) gives the doc source. Returns { exact: [...best first], related: [...best first] }. */
  function search(query, items, src, opts) {
    opts = opts || {};
    var q = String(query == null ? '' : query).trim();
    if (!q) return { exact: items.slice(), related: [] };
    var terms = parse(q), loose = !!opts.loose, sources = items.map(src), docs = sources.map(doc);
    if (!terms.length) {
      var low = q.toLowerCase();
      return { exact: items.filter(function (x, i) { return docs[i].raw.some(function (t) { return t.indexOf(low) >= 0; }); }), related: [] };
    }
    var scores = scoreAll(terms, docs, loose), hits = [], rest = [];
    docs.forEach(function (d, i) {
      var s = exactScore(scores, terms, i);
      var whole = squash(q).length >= 4 && squash(sources[i].name) === squash(q);      // the full name always finds its BOM, whatever its fields say
      if (!s && (whole || (!against(d, terms) && plain(d, q, terms, loose)))) s = 0.6;
      if (s) hits.push({ i: i, s: s }); else rest.push(i);
    });
    var order = function (a, b) { return b.s - a.s || a.i - b.i; };
    var exact = hits.slice().sort(order).map(function (h) { return items[h.i]; });
    if (!opts.related) return { exact: exact, related: [] };

    var groupWords = sources.map(function (x) { return { groupWords: norm(x.group).split(' ') }; });
    var lex = typeWords(groupWords), typeTerms = [];
    terms.forEach(function (t, k) {
      if (t.t !== 'w' || t.soft) return;
      var named = lex.filter(function (w) { return w === t.s || (t.s.length >= 3 && w.indexOf(t.s) === 0) || swappedCode(t.s) === w || fuzzy([w], t.s) > 0; });
      if (named.length) typeTerms.push({ k: k, words: named });
    });
    var groups = {};
    var rated = terms.map(function (t, k) { return t.t === 'r' ? k : -1; }).filter(function (k) { return k >= 0; }), ratings = rated.length;
    /* "the same box type" comes from the exact results that carry the ratings themselves, not only in a part */
    hits.forEach(function (h) { if (docs[h.i].group && rated.every(function (k) { return scores[k][h.i] === 1; })) groups[docs[h.i].group] = 1; });
    var found = [], others = [];
    rest.forEach(function (i) {
      var d = docs[i], score = 0, type = 0, allRatings = true, anyRating = false, nameHit = false, sameGroup = has(groups, d.group);
      typeTerms.forEach(function (tt) { if (tt.words.some(function (w) { return d.types.indexOf(w) >= 0; })) type++; });
      terms.forEach(function (t, k) {
        var s = scores[k][i];
        if (t.t === 'r') {
          if (!has(d.rate[t.kind], t.val)) allRatings = false;
          if (s) { anyRating = true; score += 20 * s; }
          else if (t.kind !== 'ph' && d.rate[t.kind]) { score += 10 * near(d.rate[t.kind], t.val); if (t.kind === 'a' || t.kind === 'kw') anyRating = true; }
        } else if (s) {
          score += t.t === 'n' ? 10 : 5;
          if (t.t === 'w' && !t.soft && t.s.length >= 3 && direct(d.name, t.s)) nameHit = true;
        }
      });
      score += type * 50 + (sameGroup ? 8 : 0);
      var close = ratings ? anyRating || sameGroup : nameHit || sameGroup;
      var ok = typeTerms.length ? type > 0 || (ratings >= 2 && allRatings) : close;
      if (ok) found.push({ i: i, s: score }); else if (ratings && close) others.push({ i: i, s: score });
    });
    if (!found.length) found = others;      /* no other box of that type: the same phase, voltage or the nearest rating */
    return { exact: exact, related: found.sort(order).slice(0, opts.max || 8).map(function (f) { return items[f.i]; }) };
  }

  /* quotes, customers, products and so on: the matching ones, in the order they were given */
  function filter(query, items, text) {
    var list = items.slice(), q = String(query == null ? '' : query).trim();
    if (!q) return list;
    var found = new Set(search(q, list.map(function (x, i) { return i; }), function (i) { return { own: [text(list[i])] }; }, { loose: true }).exact);
    return list.filter(function (x, i) { return found.has(i); });
  }

  /* ── BOMs and kits (db: the app's DB) ─────────────────────────── */
  function byId(list) { var m = {}; (list || []).forEach(function (x) { m['_' + x.id] = x; }); return m; }
  function bomSource(t, products, brands) {
    var src = {
      name: t.n || '', group: t.cat || '',
      own: [t.n || '', t.cat || '', t.specs || '', (t.tags || []).join(' ')],
      parts: (t.items || []).map(function (it) {
        var p = products['_' + it.pid] || {}, b = brands['_' + it.bid] || {};
        return [p.n || '', p.size || '', p.spec || '', b.n || ''];
      })
    }, filled = said(attrsOf(t));
    if (filled) src.said = filled;
    return src;
  }
  function boms(query, list, db) {
    var products = byId(db.products), brands = byId(db.brands);
    return search(query, list, function (t) { return bomSource(t, products, brands); }, { related: true });
  }
  /* a kit is found by its name together with one of its BOMs, so "600V" and "3Ph" of two different boxes do not add up */
  function kits(query, list, db) {
    var q = String(query == null ? '' : query).trim();
    if (!q) return { exact: list.slice(), related: [] };
    var products = byId(db.products), brands = byId(db.brands), templates = byId(db.boms), rows = [];
    var wordsOnly = parse(q).every(function (t) { return t.t === 'w'; });
    list.forEach(function (k) {
      var inside = (k.items || []).map(function (it) { return templates['_' + it.template_id]; }).filter(Boolean);
      inside.forEach(function (t) {
        var s = bomSource(t, products, brands);
        s.own = [k.name].concat(s.own); s.name = k.name + ' ' + s.name;
        rows.push({ k: k, src: s });
      });
      if (wordsOnly || !inside.length) rows.push({ k: k, src: { name: k.name, own: [k.name].concat(inside.map(function (t) { return t.n; })) } });
    });
    var r = search(q, rows, function (x) { return x.src; }, { related: true, max: rows.length });
    var once = function (arr, not) { var out = []; arr.forEach(function (x) { if (out.indexOf(x.k) < 0 && not.indexOf(x.k) < 0) out.push(x.k); }); return out; };
    var exact = once(r.exact, []);
    return { exact: exact, related: once(r.related, exact).slice(0, 8) };
  }

  var api = { norm: norm, parse: parse, search: search, filter: filter, boms: boms, kits: kits, boxKind: boxKind, attrs: attrsOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SearchMatch = api;
})(typeof window !== 'undefined' ? window : this);
