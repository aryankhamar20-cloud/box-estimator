/* ===================================================================
 * Box Estimator - store-utils.js  (pure helpers, no DOM, no localStorage)
 *
 * UMD: window.StoreUtils in the browser, module.exports in Node (tests/storage.test.js).
 * Everything here is deterministic and unit-tested; js/storage.js and the
 * Masters pages call into it.
 * ================================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.StoreUtils = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var U = {};
  /* dictionary keyed by record ids / names: no prototype, so an id such as "constructor" or "__proto__" is just a key */
  function D() { return Object.create(null); }

  /* ------------------------------------------------------------------ */
  /* Constants                                                           */
  /* ------------------------------------------------------------------ */
  U.MAX_IMPORT_BYTES = 10 * 1024 * 1024;   // backup file cap (10 MB)
  U.MAX_DOC_BYTES = 512 * 1024;            // one customer document (file size)
  U.MAX_LOGO_CHARS = 1500 * 1024;
  U.MAX_DOC_DATA_CHARS = 800 * 1024;       // one customer document as a data URL
  U.MAX_DOCS_TOTAL_CHARS = 2500 * 1024;    // all documents together (browser storage is about 5 MB of UTF-16)
  U.DEFAULT_UNITS = ['Nos', 'Mtr', 'Lot', 'Set', 'Pkg', 'Kg', 'Sqm', 'L', 'Pair'];   // same list as js/validate.js
  U.BRAND_CATS = ['Primary', 'Import', 'Indian', 'Own', 'Generic', 'Other'];
  /* ---- product variants: "16A/32A 2P/4P" lists every size a product comes in; a BOM line carries the ONE used ---- */
  function variantParts(text) {
    return String(text || '').trim().split(/\s+/).map(function (t) {
      var m = t.split('/');
      var plain = m.length > 1 && m.every(function (x) { return /^[A-Za-z0-9.+-]+$/.test(x); });   // sizes and materials only, never stray text
      return plain && !/^UV\/OV$/i.test(t) ? m : [t];      // UV/OV means both, not a choice
    });
  }
  U.hasVariant = function (text) {
    return variantParts(text).some(function (p) { return p.length > 1; }) || /\d\s*A\s*-\s*\d+(\.\d+)?\s*A\b/i.test(String(text || ''));
  };
  /* every single variant the text stands for; [] when there is none to offer (then only a custom value) */
  U.variantOptions = function (text) {
    var parts = variantParts(text), n = parts.reduce(function (c, p) { return c * p.length; }, 1);
    if (n < 2 || n > 60) return [];
    return parts.reduce(function (acc, p) {
      var out = [];
      acc.forEach(function (a) { p.forEach(function (x) { out.push(a ? a + ' ' + x : x); }); });
      return out;
    }, ['']);
  };
  U.cleanVariant = function (v) { return String(v || '').replace(/[<>"]/g, '').trim().slice(0, 80); };
  /* the text printed under a line's product: the chosen variant, else the product's text unless it is a list of variants.
     snap = the text a saved document kept; sizeFirst = screens that show Size before Specification */
  U.lineSpec = function (p, variant, snap, sizeFirst) {
    if (variant) return String(variant);
    if (snap) return p && (snap === p.spec || snap === p.size) && U.hasVariant(snap) ? '' : String(snap);
    if (!p) return '';
    var s = sizeFirst ? (p.size || p.spec) : (p.spec || p.size);
    if (U.hasVariant(s)) s = p.size && !U.hasVariant(p.size) ? p.size : '';
    return s || '';
  };
  U.variantText = function (p) { return p ? (p.size || p.spec || '') : ''; };
  /* the list under a line's product plus a custom value box; '' when the product has no variants. esc: the page's HTML escaper */
  U.variantPicker = function (p, value, kind, id, rowNo, esc) {
    var text = U.variantText(p);
    if (!p || !U.hasVariant(text)) return '';
    var list = U.variantOptions(text), v = String(value || ''), custom = !!v && list.indexOf(v) < 0, args = "'" + kind + "'," + (+id || 0);
    return '<span class="var-pick"><select class="var-sel" aria-label="Variant, row ' + (+rowNo || 0) + '" onchange="variantPick(this,' + args + ')"><option value="">Select variant</option>' +
      list.map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') +
      '<option value="__custom"' + (custom ? ' selected' : '') + '>Custom value…</option></select>' +
      '<input class="var-custom" maxlength="80" aria-label="Custom variant, row ' + (+rowNo || 0) + '" value="' + esc(custom ? v : '') + '"' + (custom || !list.length ? '' : ' hidden') + ' onchange="variantSet(' + args + ',this.value)"></span>';
  };
  U.DANGEROUS_KEYS = { '__proto__': 1, 'constructor': 1, 'prototype': 1 };
  /* CEO decision 2026-10-14: record ids are 1-64 of letters, digits, "_" and "-" (also what the Phase 3 API enforces). */
  var ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
  U.ID_RULE = 'use 1 to 64 letters, digits, "-" or "_"; not __proto__, constructor or prototype';

  /* Output escaping and CSV neutralisation live in js/safe.js (one implementation). */
  var _safe = null;
  function safe() {
    if (_safe) return _safe;
    if (typeof Safe !== 'undefined') _safe = Safe;                                   // browser global
    else if (typeof require === 'function') _safe = require('./safe.js');            // node tests
    else throw new Error('js/safe.js must be loaded before js/store-utils.js');
    return _safe;
  }
  /* '"text"' for plain-text messages (they are escaped when shown; this is not HTML). */
  /* same without the length cap: for text that is STORED (e.g. an automatic pricelist name) */
  U.quote = function (v) { return '"' + String(v == null ? '' : v) + '"'; };
  U.qt = function (v) { var t = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' '); return '\u0022' + (t.length > 80 ? t.slice(0, 80) + '...' : t) + '\u0022'; };

  /* ------------------------------------------------------------------ */
  /* Generic helpers                                                     */
  /* ------------------------------------------------------------------ */
  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function same(a, b) { return String(a) === String(b); }
  U.same = same;
  /* validateMasters issues are {path,msg} objects (or plain strings). */
  U.issueText = function (e) {
    if (typeof e === 'string') return e;
    if (e && e.msg) return (e.path ? e.path + ': ' : '') + e.msg;
    return (e && e.message) || JSON.stringify(e);
  };
  U.isObj = isObj;

  U.hex = function (n) {
    var out = '', i;
    try {
      var c = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto : null;
      if (c) {
        var a = new Uint8Array(Math.ceil(n / 2)); c.getRandomValues(a);
        for (i = 0; i < a.length; i++) out += ('0' + a[i].toString(16)).slice(-2);
        return out.slice(0, n);
      }
    } catch (e) { /* fall through */ }
    for (i = 0; i < n; i++) out += Math.floor(Math.random() * 16).toString(16);
    return out;
  };

  /* RFC4122-ish id; crypto.randomUUID when the browser has it. */
  U.uuid = function () {
    try { if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* ignore */ }
    var h = U.hex(32);
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-a' + h.slice(17, 20) + '-' + h.slice(20, 32);
  };

  /* New master id: prefix + 8 hex chars. No underscore, so price keys "bid_pid" stay unambiguous. */
  U.genId = function (prefix, taken) {
    var t = taken || {}, id, tries = 0;
    do { id = (prefix || 'x') + U.hex(8); tries++; } while ((t[id] || (Array.isArray(taken) && taken.indexOf(id) >= 0)) && tries < 50);
    return id;
  };

  U.slug = function (s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  };

  U.isSafeId = function (v) {
    if (typeof v === 'number') return isFinite(v) && v >= 0 && Math.floor(v) === v && ID_RE.test(String(v));
    return typeof v === 'string' && ID_RE.test(v) && !U.DANGEROUS_KEYS[v];   // __proto__ / constructor / prototype fit the pattern but are never ids
  };
  /* One-line, length-capped rendering of a bad value for messages (plain text, escaped on display). */
  U.shortVal = function (v) {
    var s = typeof v === 'string' ? v : (v === null || v === undefined ? '' : (typeof v === 'object' ? '[object]' : String(v)));
    s = s.replace(/[\u0000-\u001f\u007f]/g, ' ');
    return s.length > 40 ? s.slice(0, 40) + '...' : s;
  };

  /* ------------------------------------------------------------------ */
  /* Data URLs (customer documents, logo): MIME allow-list + magic bytes */
  /* ------------------------------------------------------------------ */
  U.DOC_MIMES = { 'application/pdf': 1, 'image/png': 1, 'image/jpeg': 1, 'image/webp': 1 };
  U.LOGO_MIMES = { 'image/png': 1, 'image/jpeg': 1, 'image/webp': 1 };
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64Prefix(s, nBytes) {
    var out = [], acc = 0, bits = 0;
    for (var i = 0; i < s.length && out.length < nBytes; i++) {
      var v = B64.indexOf(s.charAt(i));
      if (v < 0) break;
      acc = (acc << 6) | v; bits += 6;
      if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); acc &= (1 << bits) - 1; }
    }
    return out;
  }
  /* What the first bytes say the file is: 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp' | ''. */
  U.sniffMime = function (b) {
    if (!b || b.length < 4) return '';
    if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'application/pdf';
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
    if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
    return '';
  };
  /*
   * Strict data-URL check: "data:<mime>;base64,<payload>" only, declared MIME in `allowed`
   * (default documents: pdf/png/jpeg/webp; NO svg, NO html, NO gif), payload really is base64,
   * and the first bytes match the declared type. Returns { ok, mime, reason }.
   */
  U.checkDataUrl = function (s, allowed, maxChars) {
    allowed = allowed || U.DOC_MIMES;
    if (typeof s !== 'string' || !s) return { ok: false, reason: 'empty' };
    if (maxChars && s.length > maxChars) return { ok: false, reason: 'too large' };
    var m = /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+\/]+={0,2})$/i.exec(s);
    if (!m) return { ok: false, reason: 'not a plain base64 data URL' };
    var mime = m[1].toLowerCase();
    if (mime === 'image/jpg') mime = 'image/jpeg';
    if (!allowed[mime]) return { ok: false, reason: 'type ' + mime + ' is not allowed' };
    var sniffed = U.sniffMime(b64Prefix(m[2].slice(0, 24), 12));
    if (sniffed !== mime) return { ok: false, reason: 'file content does not match its type' };
    return { ok: true, mime: mime };
  };

  U.nameExists = function (list, name, exceptId, key) {
    var k = key || 'n', t = String(name == null ? '' : name).trim().toLowerCase();
    if (!t) return false;
    return (list || []).some(function (x) {
      return x && String(x[k] == null ? '' : x[k]).trim().toLowerCase() === t && (exceptId == null || !same(x.id, exceptId));
    });
  };

  U.numOr = function (val, def, min, max) {
    if (val === '' || val === null || val === undefined) return def;
    var n = typeof val === 'number' ? val : parseFloat(String(val).replace(/,/g, ''));
    if (!isFinite(n)) return def;
    if (min != null && n < min) n = min;
    if (max != null && n > max) n = max;
    return n;
  };

  /* Lenient price parser for typed or pasted text: "₹ 1,250.50" -> 1250.5 ; "" -> null ; "abc" -> NaN
     Decimal comma: "12,5" -> 12.5, "1.250,50" -> 1250.5. A single comma followed by exactly 3 digits ("1,250") or
     several commas ("1,25,000") are thousands separators. */
  U.parsePrice = function (s) {
    if (typeof s === 'number') return isFinite(s) ? s : NaN;
    var t = String(s == null ? '' : s).replace(/[₹\s]/g, '').replace(/^rs\.?/i, '').replace(/\/-$/, '');
    if (t === '') return null;
    var lc = t.lastIndexOf(','), ld = t.lastIndexOf('.');
    if (lc >= 0) {
      if (ld >= 0) {
        if (lc > ld) { if (/^-?\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else return NaN; }
        else t = t.replace(/,/g, '');
      } else if (t.indexOf(',') === lc && /^-?\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.');
      else t = t.replace(/,/g, '');
    }
    if (!/^-?\d*\.?\d+$/.test(t)) return NaN;
    return parseFloat(t);
  };

  U.fmtDate = function (iso, format) {
    if (!iso) return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
    if (!m) return String(iso);
    if (format === 'MM/DD/YYYY') return m[2] + '/' + m[3] + '/' + m[1];
    if (format === 'YYYY-MM-DD') return m[1] + '-' + m[2] + '-' + m[3];
    return m[3] + '/' + m[2] + '/' + m[1];
  };

  /* ------------------------------------------------------------------ */
  /* Deep sanitise: drop prototype-pollution keys, cap depth/size        */
  /* ------------------------------------------------------------------ */
  U.stripDangerous = function (v, depth) {
    depth = depth || 0;
    if (depth > 14) return null;
    if (Array.isArray(v)) {
      if (v.length > 200000) v = v.slice(0, 200000);
      return v.map(function (x) { return U.stripDangerous(x, depth + 1); });
    }
    if (isObj(v)) {
      var out = {};
      Object.keys(v).forEach(function (k) {
        if (U.DANGEROUS_KEYS[k]) return;
        out[k] = U.stripDangerous(v[k], depth + 1);
      });
      return out;
    }
    if (typeof v === 'number' && !isFinite(v)) return 0;
    if (typeof v === 'function' || typeof v === 'undefined') return null;
    return v;
  };

  /* ------------------------------------------------------------------ */
  /* Price keys                                                          */
  /* ------------------------------------------------------------------ */
  U.priceKey = function (bid, pid) { return String(bid) + '_' + String(pid); };

  /* ------------------------------------------------------------------ */
  /* Price change rules: ONE place for the 25% check, the rupee rounding */
  /* and the percent shown beside an old and a new price.               */
  /* Used by every price box, Set price, Change prices by %, the CSV     */
  /* import preview and Set back to old price.                           */
  /* ------------------------------------------------------------------ */
  U.PRICE_BIG = 0.25;
  /* money is always 2 decimals (1.005 gives 1.01, not 1) */
  U.r2 = function (x) { x = Number(x); if (!isFinite(x)) return NaN; return Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100; };
  /* true when a price that exists moves by more than 25% (a new price or a removal is not a "big change" here) */
  U.isBigChange = function (old, nv) {
    return old > 0 && nv !== null && nv !== undefined && isFinite(nv) && Math.abs(nv - old) / old > U.PRICE_BIG + 1e-12;
  };
  /* the change in percent, 2 decimals, or null when there is no old price to compare with */
  U.pctChange = function (old, nv) {
    if (!(old > 0) || nv === null || nv === undefined || !isFinite(nv)) return null;
    return U.r2((nv - old) / old * 100);
  };
  /* the new price for one old price: mode 'up' / 'down' = percent, 'add' / 'sub' = rupees; step 1 = whole rupees, 0.01 = paise */
  U.adjustPrice = function (old, mode, amount, step) {
    var a = Number(amount), raw;
    if (mode === 'up') raw = old * (1 + a / 100);
    else if (mode === 'down') raw = old * (1 - a / 100);
    else if (mode === 'add') raw = old + a;
    else if (mode === 'sub') raw = old - a;
    else return NaN;
    var s = step === 1 ? 1 : 0.01;
    return s === 1 ? Math.round(raw + (raw >= 0 ? 1e-7 : -1e-7)) : U.r2(raw);
  };
  /* the cheapest brand(s) of one product: ids = the brand ids on screen. null unless at least two brands have a price (one price is not "cheapest").
     Returns { min, bids: {id: true}, next, nextGap, name: [ids in order] } where next is the second lowest price (null when all are equal) */
  U.cheapestBrands = function (prices, ids, pid) {
    var vals = [];
    ids.forEach(function (b) { var v = prices[U.priceKey(b, pid)]; if (v > 0) vals.push({ b: String(b), v: Number(v) }); });
    if (vals.length < 2) return null;
    if (vals.every(function (x) { return x.v === vals[0].v; })) return null;                 /* all brands the same: nobody is cheaper */
    var min = Math.min.apply(null, vals.map(function (x) { return x.v; })), bids = D(), order = [], next = null;
    vals.forEach(function (x) { if (x.v === min) { bids[x.b] = true; order.push(x.b); } else if (next === null || x.v < next) next = x.v; });
    return { min: min, bids: bids, order: order, next: next, gap: next === null ? null : U.r2(next - min) };
  };

  function toSet(list) {
    var s = D();
    if (!list) return s;
    if (Array.isArray(list)) list.forEach(function (x) { s[String(x)] = 1; });
    else Object.keys(list).forEach(function (k) { s[k] = 1; });
    return s;
  }

  /*
   * Split "brandId_productId" without ever splitting on "_".
   * Candidates are known brand ids that prefix the key; when product ids are
   * supplied we prefer the candidate whose remainder is a known product, then
   * the longest brand id. Returns {bid,pid,orphan} or null.
   */
  U.makePriceParser = function (brandIds, productIds) {
    var bs = toSet(brandIds), ps = productIds ? toSet(productIds) : null;
    /* prefix index: a key can only start with a known brand id up to one of its "_" positions, so the candidates are found by
       looking at those positions (a few per key), never by scanning the brand list */
    return function (key) {
      key = String(key);
      var best = null, i = key.indexOf('_');
      while (i >= 0) {
        var b = key.slice(0, i);
        if (bs[b] === 1 && key.length > i + 1) {
          var rest = key.slice(i + 1), orphan = ps ? ps[rest] !== 1 : false;
          if (!best || (best.orphan && !orphan) || (best.orphan === orphan && b.length > best.bid.length)) best = { bid: b, pid: rest, orphan: orphan };
        }
        i = key.indexOf('_', i + 1);
      }
      return best;
    };
  };
  U.parsePriceKey = function (key, brandIds, productIds) {
    return U.makePriceParser(brandIds, productIds)(key);
  };

  /* Remove exactly the prices of one product (all known brands). Returns removed count. */
  U.removePricesForProduct = function (prices, pid, brandIds, productIds) {
    var n = 0, parse = U.makePriceParser(brandIds, productIds);
    Object.keys(prices || {}).forEach(function (k) {
      var p = parse(k);
      if (p && !p.orphan && same(p.pid, pid)) { delete prices[k]; n++; }
    });
    return n;
  };
  U.removePricesForBrand = function (prices, bid, brandIds, productIds) {
    var n = 0, parse = U.makePriceParser(brandIds, productIds);
    Object.keys(prices || {}).forEach(function (k) {
      var p = parse(k);
      if (p && same(p.bid, bid)) { delete prices[k]; n++; }
    });
    return n;
  };

  /* Prices whose brand or product no longer exists. */
  U.orphanPriceKeys = function (prices, brandIds, productIds) {
    var out = [], parse = U.makePriceParser(brandIds, productIds);
    Object.keys(prices || {}).forEach(function (k) {
      var p = parse(k);
      if (!p || p.orphan) out.push(k);
    });
    return out;
  };

  /* Pairs (brand,product) that make a price key ambiguous. Informational. */
  U.ambiguousPriceKeys = function (prices, brandIds, productIds) {
    var bs = toSet(brandIds), ps = toSet(productIds), out = [];
    Object.keys(prices || {}).forEach(function (k) {
      var hits = 0, i = k.indexOf('_');
      while (i >= 0) {
        if (bs[k.slice(0, i)] === 1 && ps[k.slice(i + 1)] === 1) hits++;
        i = k.indexOf('_', i + 1);
      }
      if (hits > 1) out.push(k);
    });
    return out;
  };

  /* ------------------------------------------------------------------ */
  /* Usage checks (what blocks a delete)                                 */
  /* ------------------------------------------------------------------ */
  function eachQuoteItem(q, fn) {
    if (!q) return;
    (q.boms || []).forEach(function (b) { (b.items || []).forEach(function (it) { fn(it, q); }); });
    (q.items || []).forEach(function (it) { fn(it, q); });
  }
  function eachPurchaseItem(db, fn) {
    (db.purchases || []).forEach(function (p) { (p.items || []).forEach(function (it) { fn(it, p); }); });
  }
  function uniq(a) { var s = D(), o = []; a.forEach(function (x) { if (!s[x]) { s[x] = 1; o.push(x); } }); return o; }

  /* Unsaved estimates (the one open in the builder and the autosave draft) are passed in as db.drafts; a product or brand in
     one of them is "in use" too. Saved pricelists hold price snapshots: they are listed (informational, not blocking). */
  function draftHits(db, test) {
    var out = [];
    (db.drafts || []).forEach(function (d) { var hit = false; eachQuoteItem(d, function (it) { if (test(it)) hit = true; }); if (hit) out.push('unsaved estimate' + (d && d.qno ? ' ' + d.qno : '')); });
    return out;
  }
  function pricelistHits(db, test) {
    var bids = (db.brands || []).map(function (b) { return b.id; }), pids = (db.products || []).map(function (p) { return p.id; }), out = [];
    var parse = U.makePriceParser(bids, pids);
    (db.pricelists || []).forEach(function (pl) {
      if (Object.keys(pl && pl.prices || {}).some(function (k) { var pk = parse(k); return pk && test(pk); })) out.push(pl.name || pl.id);
    });
    return out;
  }
  U.brandUsage = function (db, bid) {
    var boms = [], quotes = [], pos = [];
    (db.boms || []).forEach(function (t) { if ((t.items || []).some(function (it) { return same(it.bid, bid); })) boms.push(t.n || t.id); });
    (db.quotes || []).forEach(function (q) { var hit = false; eachQuoteItem(q, function (it) { if (same(it.bid, bid)) hit = true; }); if (hit) quotes.push(q.qno || q.id); });
    quotes = quotes.concat(draftHits(db, function (it) { return same(it.bid, bid); }));
    (db.purchases || []).forEach(function (p) { if ((p.items || []).some(function (it) { return same(it.bid, bid); })) pos.push(p.qno || p.id); });
    var bids = (db.brands || []).map(function (b) { return b.id; }), pids = (db.products || []).map(function (p) { return p.id; });
    var prices = 0, parse = U.makePriceParser(bids, pids);
    Object.keys(db.prices || {}).forEach(function (k) { var p = parse(k); if (p && same(p.bid, bid)) prices++; });
    boms = uniq(boms); quotes = uniq(quotes); pos = uniq(pos);
    return { boms: boms, quotes: quotes, purchases: pos, prices: prices, pricelists: uniq(pricelistHits(db, function (pk) { return same(pk.bid, bid); })), blocking: boms.length + quotes.length + pos.length };
  };

  U.productUsage = function (db, pid) {
    var boms = [], quotes = [], pos = [];
    (db.boms || []).forEach(function (t) { if ((t.items || []).some(function (it) { return same(it.pid, pid); })) boms.push(t.n || t.id); });
    (db.quotes || []).forEach(function (q) { var hit = false; eachQuoteItem(q, function (it) { if (same(it.pid, pid)) hit = true; }); if (hit) quotes.push(q.qno || q.id); });
    quotes = quotes.concat(draftHits(db, function (it) { return same(it.pid, pid); }));
    (db.purchases || []).forEach(function (p) { if ((p.items || []).some(function (it) { return same(it.pid, pid); })) pos.push(p.qno || p.id); });
    var bids = (db.brands || []).map(function (b) { return b.id; }), pids = (db.products || []).map(function (p) { return p.id; });
    var prices = 0, parse = U.makePriceParser(bids, pids);
    Object.keys(db.prices || {}).forEach(function (k) { var p = parse(k); if (p && !p.orphan && same(p.pid, pid)) prices++; });
    boms = uniq(boms); quotes = uniq(quotes); pos = uniq(pos);
    return { boms: boms, quotes: quotes, purchases: pos, prices: prices, pricelists: uniq(pricelistHits(db, function (pk) { return !pk.orphan && same(pk.pid, pid); })), blocking: boms.length + quotes.length + pos.length };
  };

  U.bomUsage = function (db, tid) {
    var quotes = [];
    (db.quotes || []).forEach(function (q) {
      if (same(q.tmplId, tid) || (q.boms || []).some(function (b) { return b.tmplId != null && same(b.tmplId, tid); })) quotes.push(q.qno || q.id);
    });
    return { quotes: uniq(quotes), blocking: uniq(quotes).length };
  };

  U.catUsage = function (db, name) {
    var prods = (db.products || []).filter(function (p) { return same(p.cat, name); }).map(function (p) { return p.n || p.id; });
    return { products: prods, blocking: prods.length };
  };
  U.groupUsage = function (db, name) {
    var boms = (db.boms || []).filter(function (b) { return same(b.cat, name); }).map(function (b) { return b.n || b.id; });
    return { boms: boms, blocking: boms.length };
  };
  U.unitUsage = function (db, name) {
    var prods = (db.products || []).filter(function (p) { return same(p.unit, name); }).map(function (p) { return p.n || p.id; });
    return { products: prods, blocking: prods.length };
  };

  /* Customer <-> quote link: by customerId. A quote without a customerId (legacy) falls back to the typed name, but only
     when that name belongs to exactly ONE customer: with two customers of the same name nobody guesses. */
  function normName(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
  U.normName = normName;
  U.customersByName = function (customers, name) {
    var nm = normName(name);
    return nm ? (customers || []).filter(function (c) { return normName(c && c.name) === nm; }) : [];
  };
  U.customerQuotes = function (db, cust) {
    var nm = normName(cust.name);
    var dup = nm && (db.customers || []).some(function (c) { return !same(c.id, cust.id) && normName(c.name) === nm; });
    return (db.quotes || []).filter(function (q) {
      if (q.customerId != null && q.customerId !== '') return same(q.customerId, cust.id);
      return !!nm && !dup && normName(q.customer) === nm;
    });
  };

  /* Give every unlinked quote a customerId when exactly one customer has that name. Returns count linked.
     Duplicate names stay unlinked (never guessed). Maps have no prototype: a name such as "constructor" is just a name. */
  U.linkQuotesToCustomers = function (customers, quotes) {
    var byName = D();
    (customers || []).forEach(function (c) {
      var k = normName(c && c.name);
      if (!k) return;
      byName[k] = (k in byName) ? null : c.id;
    });
    var n = 0;
    (quotes || []).forEach(function (q) {
      if (q.customerId != null && q.customerId !== '') return;
      var k = normName(q.customer);
      if (k && byName[k] != null) { q.customerId = byName[k]; n++; }
    });
    return n;
  };

  /* Which customer does a quote belong to, when it is saved?
       typed     : the customer name typed in the estimate
       linkedId  : BLD.customerId (picked via "+ Quote" or carried from the saved quote), may be empty
       origName  : the name the link was made with (the quote's saved name or the customer's name at pick time)
     A link is kept while the typed name is still the customer's current name or the name the link was made with
     (so renaming a customer in the list does not orphan the quotes). Otherwise the link is cleared; the typed name may
     link to another customer, but only when it is unique. Never guesses between duplicates. -> id or null */
  U.resolveQuoteCustomer = function (customers, typed, linkedId, origName) {
    var t = normName(typed);
    if (!t) return null;
    if (linkedId != null && linkedId !== '') {
      var c = (customers || []).filter(function (x) { return same(x.id, linkedId); })[0];
      if (c && (normName(c.name) === t || (origName != null && normName(origName) === t))) return c.id;
    }
    var m = U.customersByName(customers, typed);
    return m.length === 1 ? m[0].id : null;
  };

  /* ------------------------------------------------------------------ */
  /* Field validators                                                    */
  /* ------------------------------------------------------------------ */
  U.checkGSTIN = function (s) { return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(String(s || '').trim().toUpperCase()); };
  U.checkPAN = function (s) { return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(String(s || '').trim().toUpperCase()); };
  U.checkEmail = function (s) { return /^[^\s@<>"']+@[^\s@<>"']+\.[A-Za-z]{2,}$/.test(String(s || '').trim()); };
  U.checkPhone = function (s) { var d = String(s || '').replace(/[^\d]/g, ''); return d.length >= 10 && d.length <= 13; };
  U.checkPin = function (s) { return /^\d{4,8}$/.test(String(s || '')); };
  U.ratingStars = function (r) {
    var map = { 'A+': 5, 'A': 4, 'B+': 3, 'B': 2, 'C': 1 };
    var n = (r in map) ? map[r] : (isFinite(parseInt(r, 10)) ? Math.max(0, Math.min(5, parseInt(r, 10))) : 0);
    return { n: n, text: '★'.repeat(n) + '☆'.repeat(5 - n) };
  };

  /* ------------------------------------------------------------------ */
  /* CSV                                                                 */
  /* ------------------------------------------------------------------ */
  /* ONE neutralisation path: Safe.csvCell / Safe.csv (js/safe.js) prefix an apostrophe to any text a spreadsheet
     would read as a formula (= + - @ TAB CR, also after leading blanks and with full-width look-alikes). */
  U.csvCell = function (v, sep) { return safe().csvCell(v, sep || ','); };
  U.toCSV = function (rows, sep) { return safe().csv(rows, sep || ','); };
  U.sepFromSetting = function (s) { return (s === ';') ? ';' : (s === 'tab' || s === '\t' || s === '\\t') ? '\t' : ','; };

  /* RFC4180 parser. Strips BOM, auto-detects , ; or TAB, undoes the formula apostrophe. Returns array of rows. */
  U.parseCSV = function (text) {
    text = String(text == null ? '' : text).replace(/^﻿/, '');
    var firstLine = '', ls = text.split(/\r\n|\n|\r/), li;
    /* comment rows ("# ...", also when the exporter quoted them because the text holds the separator) never decide the delimiter */
    for (li = 0; li < ls.length; li++) { var lt = ls[li].replace(/^\s*"?\s*/, ''); if (ls[li].trim() !== '' && lt.charAt(0) !== '#') { firstLine = ls[li]; break; } }
    var counts = { ',': 0, ';': 0, '\t': 0 }, q = false, i;
    for (i = 0; i < firstLine.length; i++) {
      var ch = firstLine[i];
      if (ch === '"') q = !q; else if (!q && counts[ch] !== undefined) counts[ch]++;
    }
    var sep = ',';
    if (counts[';'] > counts[sep]) sep = ';';
    if (counts['\t'] > counts[sep]) sep = '\t';
    var rows = [], row = [], cell = '', inQ = false, n = text.length, c;
    for (i = 0; i < n; i++) {
      c = text[i];
      if (inQ) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else inQ = false; }
        else cell += c;
      } else if (c === '"' && cell === '') inQ = true;
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.map(function (r) {
      /* undo the export apostrophe (same trigger set as Safe.csvCell) */
      return r.map(function (v) { return /^'(?:[\t\r]|[\s\u0000-\u001f\u007f ​-‏﻿]*[=+\-@＝＋－＠])/.test(v) ? v.slice(1) : v; });
    });
  };

  function normHeader(h) { return String(h == null ? '' : h).toLowerCase().replace(/\[[^\]]*\]/g, '').replace(/[^a-z0-9]/g, ''); }

  /*
   * Turn parsed CSV rows into objects. Skips blank rows and rows starting with "#".
   * aliases: {canonical:[alt,...]}. Returns {objs:[{_row:n, canonical:value}], missing:[names], headers:[...]}
   */
  U.csvObjects = function (rows, aliases, required) {
    var hdrIdx = -1, i;
    for (i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r || r.every(function (c) { return String(c).trim() === ''; })) continue;
      if (String(r[0]).trim().charAt(0) === '#') continue;
      hdrIdx = i; break;
    }
    if (hdrIdx < 0) return { objs: [], missing: required || [], headers: [], empty: true };
    var raw = rows[hdrIdx], map = {};
    raw.forEach(function (h, ci) {
      var nh = normHeader(h);
      Object.keys(aliases).forEach(function (canon) {
        if (map[canon] !== undefined) return;
        if (nh === normHeader(canon) || aliases[canon].some(function (a) { return normHeader(a) === nh; })) map[canon] = ci;
      });
    });
    var missing = (required || []).filter(function (k) { return map[k] === undefined; });
    var objs = [];
    for (i = hdrIdx + 1; i < rows.length; i++) {
      var rr = rows[i];
      if (!rr || rr.every(function (c) { return String(c).trim() === ''; })) continue;
      if (String(rr[0]).trim().charAt(0) === '#') continue;
      var o = { _row: i + 1 };
      /* control characters (NUL, escape codes, ...) have no place in master data: dropped on the way in */
      Object.keys(map).forEach(function (k) { o[k] = String(rr[map[k]] == null ? '' : rr[map[k]]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim(); });
      objs.push(o);
    }
    return { objs: objs, missing: missing, headers: raw, map: map };
  };

  function flagOf(v, def) {
    var s = String(v == null ? '' : v).trim().toLowerCase();
    if (s === '') return def;
    if (s === '1' || s === 'yes' || s === 'y' || s === 'true' || s === 'active') return 1;
    if (s === '0' || s === 'no' || s === 'n' || s === 'false' || s === 'inactive') return 0;
    return null;
  }
  U.flagOf = flagOf;

  function cloneState(st) {
    return {
      brands: JSON.parse(JSON.stringify(st.brands || [])),
      products: JSON.parse(JSON.stringify(st.products || [])),
      boms: JSON.parse(JSON.stringify(st.boms || [])),
      prices: JSON.parse(JSON.stringify(st.prices || {})),
      product_cats: (st.product_cats || []).slice(),
      bomGroups: (st.bomGroups || []).slice(),
      units: (st.units && st.units.length ? st.units : U.DEFAULT_UNITS).slice()
    };
  }
  function takenIds(list) { var t = D(); (list || []).forEach(function (x) { t[String(x.id)] = 1; }); return t; }
  /* another record (different id) already uses this name (case-insensitive)? */
  function nameClash(list, name, exceptId) {
    var t = String(name || '').trim().toLowerCase();
    if (!t) return null;
    return (list || []).filter(function (x) { return (exceptId === undefined || !same(x.id, exceptId)) && String(x.n || '').trim().toLowerCase() === t; })[0] || null;
  }
  function findByName(list, name) {
    var t = String(name || '').trim().toLowerCase();
    return t ? (list || []).filter(function (x) { return String(x.n || '').trim().toLowerCase() === t; })[0] : null;
  }

  var CSV_TEMPLATES = {
    brands: [['#', 'id (optional)', 'name', 'category', 'note', 'active']],
    products: [['#', 'id (optional)', 'name', 'category', 'spec', 'size', 'unit', 'active']],
    boms: [['#', 'template_id (optional)', 'template_name', 'category', 'specs', 'tags', 'product_id', 'brand_id', 'qty', 'rate (optional)']]
  };
  U.csvTemplate = function (kind) {
    var h = {
      brands: ['id', 'name', 'category', 'note', 'active'],
      products: ['id', 'name', 'category', 'spec', 'size', 'unit', 'active'],
      boms: ['template_id', 'template_name', 'category', 'specs', 'tags', 'product_id', 'brand_id', 'qty', 'rate']
    }[kind];
    var note = {
      brands: ['# One brand per row. Leave id blank to create. category: ' + U.BRAND_CATS.join(' / ') + '. active: 1 or 0.'],
      products: ['# One product per row. unit examples: ' + U.DEFAULT_UNITS.join(' / ') + '. A new category is created automatically.'],
      boms: ['# One component per row; rows with the same template_name (or template_id) form one template. product_id and brand_id must already exist.']
    }[kind];
    return h ? [note, h] : [];
  };

  U.importBrandsCSV = function (text, state) {
    var rep = { kind: 'brands', errors: [], warnings: [], added: 0, updated: 0 }, st = cloneState(state);
    var parsed = U.csvObjects(U.parseCSV(text), { id: ['id (optional)', 'brand id'], name: ['brand', 'brand name', 'n'], category: ['cat', 'type'], note: ['notes', 'description'], active: ['on', 'enabled'] }, ['name']);
    if (parsed.empty) { rep.errors.push({ row: 1, msg: 'File is empty' }); return { report: rep, next: null }; }
    if (parsed.missing.length) { rep.errors.push({ row: 1, msg: 'Missing column: ' + parsed.missing.join(', ') }); return { report: rep, next: null }; }
    var seenNames = D(), seenIds = D(), taken = takenIds(st.brands);
    parsed.objs.forEach(function (o) {
      var rowErr = false;
      function err(m) { rep.errors.push({ row: o._row, msg: m }); rowErr = true; }
      if (!o.name) err('Name is required');
      if (o.name.length > 120) err('Name longer than 120 characters');
      if (o.note && o.note.length > 300) err('Note longer than 300 characters');
      var lname = o.name.toLowerCase();
      if (o.name && seenNames[lname]) err('Duplicate name in file (also row ' + seenNames[lname] + ')');
      else if (o.name) seenNames[lname] = o._row;
      if (o.id) {
        if (!U.isSafeId(o.id)) err('Invalid id ' + U.qt(o.id) + ' (' + U.ID_RULE + ')');
        else if (seenIds[o.id]) err('Duplicate id in file (also row ' + seenIds[o.id] + ')');
        else seenIds[o.id] = o._row;
      }
      var on = flagOf(o.active, 1);
      if (on === null) err('active must be 1/0/yes/no');
      var cat = o.category || 'Other';
      if (U.BRAND_CATS.indexOf(cat) < 0) { rep.warnings.push({ row: o._row, msg: 'Unknown category ' + U.qt(cat) + ' set to Other' }); cat = 'Other'; }
      if (rowErr) return;
      var ex = o.id ? st.brands.filter(function (b) { return same(b.id, o.id); })[0] : findByName(st.brands, o.name);
      if (!ex && o.id && nameClash(st.brands, o.name)) { err('Name ' + U.qt(o.name) + ' already used by another brand (id ' + U.qt(nameClash(st.brands, o.name).id) + ')'); return; }
      if (ex) {
        // name must not collide with another brand
        var clash = st.brands.filter(function (b) { return !same(b.id, ex.id) && String(b.n).trim().toLowerCase() === lname; })[0];
        if (clash) { err('Name ' + U.qt(o.name) + ' already used by another brand'); return; }
        ex.n = o.name; ex.cat = cat; ex.note = o.note; ex.on = on; rep.updated++;
      } else {
        var nid = o.id || U.genId('b', taken); taken[nid] = 1;
        st.brands.push({ id: nid, n: o.name, cat: cat, on: on, note: o.note }); rep.added++;
      }
    });
    return { report: rep, next: rep.errors.length ? null : st };
  };

  U.importProductsCSV = function (text, state) {
    var rep = { kind: 'products', errors: [], warnings: [], added: 0, updated: 0 }, st = cloneState(state);
    var parsed = U.csvObjects(U.parseCSV(text), { id: ['id (optional)', 'product id'], name: ['product', 'product name', 'n'], category: ['cat'], spec: ['specification', 'specs'], size: [], unit: ['uom'], active: ['on', 'enabled'] }, ['name', 'category']);
    if (parsed.empty) { rep.errors.push({ row: 1, msg: 'File is empty' }); return { report: rep, next: null }; }
    if (parsed.missing.length) { rep.errors.push({ row: 1, msg: 'Missing column: ' + parsed.missing.join(', ') }); return { report: rep, next: null }; }
    var seenNames = D(), seenIds = D(), taken = takenIds(st.products), newCats = D();
    parsed.objs.forEach(function (o) {
      var rowErr = false;
      function err(m) { rep.errors.push({ row: o._row, msg: m }); rowErr = true; }
      if (!o.name) err('Name is required');
      if (!o.category) err('Category is required');
      if (o.name.length > 160) err('Name longer than 160 characters');
      if (o.category.length > 80) err('Category longer than 80 characters');
      if (o.spec && o.spec.length > 300) err('Specification longer than 300 characters');
      if (o.size && o.size.length > 100) err('Size longer than 100 characters');
      if (o.unit && o.unit.length > 20) err('Unit longer than 20 characters');
      var lname = o.name.toLowerCase();
      if (o.name && seenNames[lname]) err('Duplicate name in file (also row ' + seenNames[lname] + ')');
      else if (o.name) seenNames[lname] = o._row;
      if (o.id) {
        if (!U.isSafeId(o.id)) err('Invalid id ' + U.qt(o.id) + ' (' + U.ID_RULE + ')');
        else if (seenIds[o.id]) err('Duplicate id in file (also row ' + seenIds[o.id] + ')');
        else seenIds[o.id] = o._row;
      }
      var on = flagOf(o.active, 1);
      if (on === null) err('active must be 1/0/yes/no');
      var unit = o.unit || 'Nos';
      var known = st.units.filter(function (u) { return u.toLowerCase() === unit.toLowerCase(); })[0];
      if (known) unit = known;
      if (rowErr) return;
      if (!known) { st.units.push(unit); rep.warnings.push({ row: o._row, msg: 'New unit ' + U.qt(unit) + ' added to the unit list' }); }
      if (o.category && st.product_cats.indexOf(o.category) < 0) {
        var kc = st.product_cats.filter(function (c) { return c.toLowerCase() === o.category.toLowerCase(); })[0];
        if (kc) o.category = kc;
        else { st.product_cats.push(o.category); if (!newCats[o.category]) rep.warnings.push({ row: o._row, msg: 'New category ' + U.qt(o.category) + ' created' }); newCats[o.category] = 1; }
      }
      var ex = o.id ? st.products.filter(function (p) { return same(p.id, o.id); })[0] : findByName(st.products, o.name);
      if (!ex && o.id && nameClash(st.products, o.name)) { err('Name ' + U.qt(o.name) + ' already used by another product (id ' + U.qt(nameClash(st.products, o.name).id) + ')'); return; }
      if (ex) {
        var clash = st.products.filter(function (p) { return !same(p.id, ex.id) && String(p.n).trim().toLowerCase() === lname; })[0];
        if (clash) { err('Name ' + U.qt(o.name) + ' already used by another product'); return; }
        ex.n = o.name; ex.cat = o.category; ex.spec = o.spec; ex.size = o.size; ex.unit = unit; ex.on = on; rep.updated++;
      } else {
        var nid = o.id || U.genId('p', taken); taken[nid] = 1;
        st.products.push({ id: nid, n: o.name, cat: o.category, spec: o.spec, size: o.size, unit: unit, on: on }); rep.added++;
      }
    });
    return { report: rep, next: rep.errors.length ? null : st };
  };

  /* Matrix export: product rows x brand columns. Header cells: "Name [id]". */
  U.pricesToRows = function (state) {
    var brands = state.brands || [], prods = state.products || [], prices = state.prices || {};
    var rows = [['# Price matrix. Blank cell = leave unchanged on import, 0 or - = remove the price. Do not edit the [id] part of the column headings.']];
    rows.push(['product_id', 'product', 'category', 'unit'].concat(brands.map(function (b) { return b.n + ' [' + b.id + ']'; })));
    prods.forEach(function (p) {
      rows.push([p.id, p.n, p.cat, p.unit || 'Nos'].concat(brands.map(function (b) {
        var v = prices[U.priceKey(b.id, p.id)];
        return (v === undefined || v === null) ? '' : v;
      })));
    });
    return rows;
  };

  U.importPricesCSV = function (text, state) {
    var rep = { kind: 'prices', errors: [], warnings: [], set: 0, cleared: 0, big: [], removed: [], rows: [], same: 0 }, st = cloneState(state);
    var rows = U.parseCSV(text), hdrIdx = -1, i;
    for (i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r || r.every(function (c) { return String(c).trim() === ''; }) || String(r[0]).trim().charAt(0) === '#') continue;
      hdrIdx = i; break;
    }
    if (hdrIdx < 0) { rep.errors.push({ row: 1, msg: 'File is empty' }); return { report: rep, next: null }; }
    var hdr = rows[hdrIdx], pidCol = -1;
    hdr.forEach(function (h, ci) { var n = normHeader(h); if (pidCol < 0 && (n === 'productid' || n === 'pid')) pidCol = ci; });
    if (pidCol < 0) { rep.errors.push({ row: hdrIdx + 1, msg: 'Missing column: product_id' }); return { report: rep, next: null }; }
    var info = { product: 1, productname: 1, name: 1, category: 1, unit: 1, spec: 1, specification: 1, size: 1 };
    var brandCols = [];
    hdr.forEach(function (h, ci) {
      if (ci === pidCol) return;
      var raw = String(h).trim(), n = normHeader(h);
      if (!raw || info[n]) return;
      var m = /\[([^\]]+)\]\s*$/.exec(raw), b = null;
      if (m) b = st.brands.filter(function (x) { return same(x.id, m[1]); })[0];
      if (!b) b = st.brands.filter(function (x) { return same(x.id, raw); })[0];
      if (!b) b = findByName(st.brands, raw.replace(/\s*\[[^\]]*\]\s*$/, ''));
      if (!b) rep.errors.push({ row: hdrIdx + 1, msg: 'Column ' + (ci + 1) + ' ' + U.qt(raw) + ': no such brand' });
      else brandCols.push({ col: ci, bid: b.id, name: b.n });
    });
    if (!brandCols.length && !rep.errors.length) rep.errors.push({ row: hdrIdx + 1, msg: 'No brand columns found' });
    var seenP = D();
    for (i = hdrIdx + 1; i < rows.length; i++) {
      var rr = rows[i];
      if (!rr || rr.every(function (c) { return String(c).trim() === ''; }) || String(rr[0]).trim().charAt(0) === '#') continue;
      var pid = String(rr[pidCol] || '').trim(), rowNo = i + 1;
      if (!pid) { rep.errors.push({ row: rowNo, msg: 'product_id is empty' }); continue; }
      var prod = st.products.filter(function (p) { return same(p.id, pid); })[0];
      if (!prod) { rep.errors.push({ row: rowNo, msg: 'Unknown product_id ' + U.qt(pid) }); continue; }
      if (seenP[pid]) { rep.errors.push({ row: rowNo, msg: 'product_id ' + U.qt(pid) + ' repeated (also row ' + seenP[pid] + ')' }); continue; }
      seenP[pid] = rowNo;
      brandCols.forEach(function (bc) {
        var cell = String(rr[bc.col] == null ? '' : rr[bc.col]).trim();
        if (cell === '') return;
        var key = U.priceKey(bc.bid, pid);
        function _gone() { if (key in st.prices) { rep.removed.push({ row: rowNo, product: prod.n, brand: bc.name, old: st.prices[key] }); delete st.prices[key]; rep.cleared++; } }
        if (cell === '-' ) { _gone(); return; }
        var v = U.parsePrice(cell);
        if (v === null) return;
        if (isNaN(v) || v < 0) { rep.errors.push({ row: rowNo, msg: prod.n + ' - ' + bc.name + ': ' + U.qt(cell) + ' is not a price. Type a number such as 1250 or 1250.50.' }); return; }
        if (v === 0) { _gone(); return; }
        if (v > 1e9) { rep.errors.push({ row: rowNo, msg: prod.n + ' - ' + bc.name + ': the price is too large' }); return; }
        var old = st.prices[key];
        v = U.r2(v);
        if (v === 0) { rep.errors.push({ row: rowNo, msg: prod.n + ' - ' + bc.name + ': ' + U.qt(cell) + ' is below 0.01. Use 0 or - to remove the price.' }); return; }
        var big = U.isBigChange(old, v);
        if (big) rep.big.push({ row: rowNo, product: prod.n, brand: bc.name, old: old, nv: v });          /* the same 25% rule as typing a price */
        if (old === v) rep.same++;
        else rep.rows.push({ row: rowNo, product: prod.n, brand: bc.name, old: old, nv: v, pct: U.pctChange(old, v), big: big });
        st.prices[key] = v; rep.set++;
      });
    }
    return { report: rep, next: rep.errors.length ? null : st };
  };

  U.bomsToRows = function (state) {
    /* rate column: only a template item with a FIXED rate (fixedRate:true) writes it; every other item is priced by the matrix, so the cell stays blank */
    var rows = [['template_id', 'template_name', 'category', 'specs', 'tags', 'product_id', 'brand_id', 'qty', 'rate']];
    (state.boms || []).forEach(function (t) {
      (t.items && t.items.length ? t.items : [null]).forEach(function (it) {
        rows.push([t.id, t.n, t.cat || '', t.specs || '', (t.tags || []).join(';'), it ? it.pid : '', it ? it.bid : '', it ? it.qty : '', (it && it.fixedRate && it.rate != null && +it.rate > 0) ? it.rate : '']);
      });
    });
    return rows;
  };

  U.importBomsCSV = function (text, state) {
    var rep = { kind: 'boms', errors: [], warnings: [], added: 0, updated: 0 }, st = cloneState(state);
    var parsed = U.csvObjects(U.parseCSV(text), { template_id: ['template id', 'tid', 'id'], template_name: ['template', 'name', 'bom', 'template name'], category: ['cat', 'group'], specs: ['spec', 'specification'], tags: [], product_id: ['product id', 'pid'], brand_id: ['brand id', 'bid'], qty: ['quantity'], rate: ['rate (optional)', 'cost'] }, ['template_name', 'product_id', 'brand_id', 'qty']);
    if (parsed.empty) { rep.errors.push({ row: 1, msg: 'File is empty' }); return { report: rep, next: null }; }
    if (parsed.missing.length) { rep.errors.push({ row: 1, msg: 'Missing column: ' + parsed.missing.join(', ') }); return { report: rep, next: null }; }
    var groups = D(), order = [];
    parsed.objs.forEach(function (o) {
      var rowErr = false;
      function err(m) { rep.errors.push({ row: o._row, msg: m }); rowErr = true; }
      if (!o.template_name) err('template_name is required');
      else if (o.template_name.length > 160) err('template_name longer than 160 characters');
      if (o.category && o.category.length > 80) err('category longer than 80 characters');
      if (o.specs && o.specs.length > 300) err('specs longer than 300 characters');
      if (o.template_id && !U.isSafeId(o.template_id)) err('Invalid template_id ' + U.qt(o.template_id) + ' (' + U.ID_RULE + ')');
      var prod = st.products.filter(function (p) { return same(p.id, o.product_id); })[0];
      if (!o.product_id) err('product_id is required'); else if (!prod) err('Unknown product_id ' + U.qt(o.product_id));
      var br = st.brands.filter(function (b) { return same(b.id, o.brand_id); })[0];
      if (!o.brand_id) err('brand_id is required'); else if (!br) err('Unknown brand_id ' + U.qt(o.brand_id));
      var qty = U.parsePrice(o.qty);
      if (qty === null || isNaN(qty) || qty <= 0) err('qty must be a number greater than 0');
      var rate = null;
      if (o.rate !== undefined && o.rate !== '') { rate = U.parsePrice(o.rate); if (rate === null || isNaN(rate) || rate < 0) err('rate must be a number (or blank)'); }
      if (rowErr) return;
      if (br && !br.on) rep.warnings.push({ row: o._row, msg: 'Brand ' + U.qt(br.n) + ' is inactive' });
      var gk = o.template_id ? 'id:' + o.template_id : 'n:' + o.template_name.toLowerCase();
      if (!groups[gk]) { groups[gk] = { id: o.template_id, n: o.template_name, cat: o.category, specs: o.specs, tags: o.tags, items: [], row: o._row }; order.push(gk); }
      var g = groups[gk];
      if (o.category && !g.cat) g.cat = o.category;
      if (o.specs && !g.specs) g.specs = o.specs;
      if (o.tags && !g.tags) g.tags = o.tags;
      /* a rate in the file is an override ONLY when it differs from today's matrix price; blank, 0 or the same number = matrix-driven */
      var item = { pid: prod.id, bid: br.id, qty: qty };
      if (rate !== null && rate > 0) {
        var mp = st.prices[U.priceKey(br.id, prod.id)];
        if (mp === undefined || Math.abs(+mp - rate) >= 0.005) { item.rate = rate; item.fixedRate = true; }
      }
      g.items.push(item);
    });
    var taken = takenIds(st.boms), seenNames = D();
    order.forEach(function (gk) {
      var g = groups[gk], lname = g.n.toLowerCase();
      if (seenNames[lname] && seenNames[lname] !== gk) { rep.errors.push({ row: g.row, msg: 'Two templates share the name ' + U.qt(g.n) }); return; }
      seenNames[lname] = gk;
      var cat = g.cat || 'Custom';
      if (st.bomGroups.length && st.bomGroups.indexOf(cat) < 0) { st.bomGroups.push(cat); rep.warnings.push({ row: g.row, msg: 'New BOM group ' + U.qt(cat) + ' created' }); }
      var tags = (g.tags || '').split(/[;,]/).map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
      var ex = g.id ? st.boms.filter(function (b) { return same(b.id, g.id); })[0] : findByName(st.boms, g.n);
      if (!ex && g.id && nameClash(st.boms, g.n)) { rep.errors.push({ row: g.row, msg: 'Name ' + U.qt(g.n) + ' already used by another template (id ' + U.qt(nameClash(st.boms, g.n).id) + ')' }); return; }
      if (ex) {
        var clash = st.boms.filter(function (b) { return !same(b.id, ex.id) && String(b.n).trim().toLowerCase() === lname; })[0];
        if (clash) { rep.errors.push({ row: g.row, msg: 'Name ' + U.qt(g.n) + ' already used by another template' }); return; }
        ex.n = g.n; ex.cat = cat; ex.specs = g.specs || ''; ex.tags = tags; ex.items = g.items; rep.updated++;
      } else {
        var nid = g.id || U.genId('t', taken); taken[nid] = 1;
        st.boms.push({ id: nid, n: g.n, cat: cat, specs: g.specs || '', tags: tags, items: g.items }); rep.added++;
      }
    });
    return { report: rep, next: rep.errors.length ? null : st };
  };

  /* ------------------------------------------------------------------ */
  /* Backup validation (whitelist per entity, all-or-nothing)            */
  /* ------------------------------------------------------------------ */
  var T = {
    id: function (v) { return U.isSafeId(v) ? { v: v } : null; },
    str: function (v, f) {
      if (typeof v === 'number' || typeof v === 'boolean') v = String(v);
      if (typeof v !== 'string') return null;
      v = v.replace(/\u0000/g, '');
      var max = f.max || 2000;
      if (v.length > max) v = v.slice(0, max);
      return { v: v };
    },
    num: function (v, f) {
      if (typeof v === 'string' && v.trim() !== '') v = Number(v);
      if (typeof v !== 'number' || !isFinite(v)) return null;
      if (f.min != null && v < f.min) return null;
      return { v: v };
    },
    flag: function (v) {
      if (v === true || v === 1 || v === '1') return { v: 1 };
      if (v === false || v === 0 || v === '0') return { v: 0 };
      return null;
    },
    strs: function (v) {
      if (!Array.isArray(v) || v.length > 500) return null;
      var out = [];
      for (var i = 0; i < v.length; i++) { if (typeof v[i] !== 'string') return null; out.push(v[i].slice(0, 200)); }
      return { v: out };
    },
    any: function (v) { return { v: U.stripDangerous(v) }; },
    arr: function (v) { return Array.isArray(v) ? { v: U.stripDangerous(v) } : null; },
    obj: function (v) { return isObj(v) ? { v: U.stripDangerous(v) } : null; },
    priceMap: function (v) {
      if (!isObj(v)) return null;
      var out = {};
      for (var k in v) {
        if (!Object.prototype.hasOwnProperty.call(v, k) || U.DANGEROUS_KEYS[k]) continue;
        var n = typeof v[k] === 'string' ? Number(v[k]) : v[k];
        if (typeof n !== 'number' || !isFinite(n) || n < 0 || k.length > 220) return null;
        out[k] = n;
      }
      return { v: out };
    },
    /* the technical fields of a BOM (docs/SPEC_MASTER_CONTRACT.md): texts only; a restore must keep them */
    attrs: function (v) {
      var out = {};
      if (isObj(v)) Object.keys(v).slice(0, 60).forEach(function (k) { if (/^[a-z0-9_]{1,30}$/.test(k) && typeof v[k] === 'string' && v[k]) out[k] = v[k].slice(0, 80); });
      return { v: out };
    },
    items: function (v) {
      if (!Array.isArray(v) || v.length > 2000) return null;
      var out = [];
      for (var i = 0; i < v.length; i++) {
        var it = v[i];
        if (!isObj(it) || !U.isSafeId(it.pid) || !U.isSafeId(it.bid)) return null;
        var q = typeof it.qty === 'string' ? Number(it.qty) : it.qty;
        if (typeof q !== 'number' || !isFinite(q) || q < 0) return null;
        var o = { pid: it.pid, bid: it.bid, qty: q };
        if (typeof it.n === 'string') o.n = it.n.slice(0, 160);
        if (it.rate !== undefined && it.rate !== null) {
          var r = typeof it.rate === 'string' ? Number(it.rate) : it.rate;
          if (typeof r !== 'number' || !isFinite(r) || r < 0) return null;
          o.rate = r;
        }
        if (it.fixedRate === true || it.fixedRate === 1 || it.fixedRate === '1') o.fixedRate = true;
        if (it.mr !== undefined && it.mr !== null && it.mr !== '') { var m = Number(it.mr); if (isFinite(m) && m >= 0) o.mr = m; }
        if (typeof it.note === 'string' && it.note) o.note = it.note.slice(0, 300);
        if (typeof it.variant === 'string' && it.variant) o.variant = U.cleanVariant(it.variant);
        out.push(o);
      }
      return { v: out };
    }
  };

  // keep:true => unknown fields are retained (sanitised); otherwise dropped with a warning.
  var SCHEMAS = {
    brands: { label: 'brand', fields: { id: ['id', 1], n: ['str', 1, { max: 120 }], cat: ['str', 0, { max: 40 }], on: ['flag'], note: ['str', 0, { max: 300 }], updatedAt: ['str', 0, { max: 40 }] }, unique: true },
    products: { label: 'product', fields: { id: ['id', 1], n: ['str', 1, { max: 160 }], cat: ['str', 0, { max: 80 }], spec: ['str', 0, { max: 300 }], size: ['str', 0, { max: 100 }], unit: ['str', 0, { max: 20 }], on: ['flag'], updatedAt: ['str', 0, { max: 40 }] }, unique: true },
    boms: { label: 'BOM template', fields: { id: ['id', 1], n: ['str', 1, { max: 160 }], cat: ['str', 0, { max: 80 }], specs: ['str', 0, { max: 300 }], tags: ['strs'], in: ['num'], out: ['num'], custom: ['any'], img: ['any'], attrs: ['attrs'], items: ['items', 1], updatedAt: ['str', 0, { max: 40 }] }, unique: true },
    pricelists: { label: 'pricelist', fields: { id: ['id', 1], name: ['str', 1, { max: 160 }], type: ['str'], cat: ['str'], brand: ['str'], validFrom: ['str', 0, { max: 40 }], validTo: ['str', 0, { max: 40 }], notes: ['str'], created: ['str', 0, { max: 40 }], status: ['str', 0, { max: 20 }], prices: ['priceMap', 1], priceCount: ['num'], assignedTo: ['any'], updatedAt: ['str', 0, { max: 40 }] }, remap: 'pricelists' },
    customers: { label: 'customer', keep: true, fields: { id: ['id', 1], name: ['str', 1, { max: 200 }], firm: ['str'], phone: ['str'], email: ['str'], gstin: ['str'], pan: ['str'], type: ['str'], notes: ['str'], documents: ['arr'], updatedAt: ['str', 0, { max: 40 }] }, remap: 'customers' },
    quotes: { label: 'quote', keep: true, fields: { id: ['id', 1], qno: ['str'], customer: ['str'], customerId: ['any'], status: ['str'], boms: ['arr'], items: ['arr'], final: ['num'], updatedAt: ['str', 0, { max: 40 }] }, remap: 'quotes' },
    purchases: { label: 'product order', keep: true, fields: { id: ['id', 1], qid: ['any'], qno: ['str'], items: ['arr'], updatedAt: ['str', 0, { max: 40 }] }, remap: 'purchases' },
    activity: { label: 'activity row', fields: { msg: ['str', 1, { max: 500 }], ts: ['str', 0, { max: 60 }], at: ['str', 0, { max: 40 }], by: ['str', 0, { max: 120 }] } }
  };
  U.SCHEMAS = SCHEMAS;

  function cleanRecord(rec, schema, path, errors, warnings) {
    if (!isObj(rec)) { errors.push(path + ': expected an object'); return null; }
    var out = {}, bad = false;
    Object.keys(schema.fields).forEach(function (f) {
      var spec = schema.fields[f], type = spec[0], req = !!spec[1], opt = spec[2] || {};
      var v = rec[f];
      if (v === undefined || v === null) {
        if (req) { errors.push(path + '.' + f + ': required'); bad = true; }
        return;
      }
      var r = T[type](v, opt);
      if (!r) { errors.push(path + '.' + f + (type === 'id' ? ': invalid id ' + U.qt(U.shortVal(v)) + ' (' + U.ID_RULE + ')' : ': invalid ' + type + ' value')); bad = true; return; }
      out[f] = r.v;
    });
    var extras = Object.keys(rec).filter(function (k) { return !schema.fields[k] && !U.DANGEROUS_KEYS[k]; });
    if (schema.keep) { extras.forEach(function (k) { out[k] = U.stripDangerous(rec[k]); }); }
    else if (extras.length) warnings.push(path + ': ignored unknown field' + (extras.length > 1 ? 's' : '') + ' ' + extras.slice(0, 4).join(', ') + (extras.length > 4 ? '...' : ''));
    return bad ? null : out;
  }

  /* the BOM specification fields of a stored blob or backup (docs/SPEC_MASTER_CONTRACT.md): entries that are not a field are left out */
  /* the last three are the names of the first list: an old backup keeps them, BomAttrs reads them as the new sections */
  var SPEC_SECTION = ['General', 'Input', 'Input protection', 'Output', 'Output protection', 'Earthing and wiring', 'Metering and monitoring', 'Enclosure', 'Quality and compliance', 'Protection', 'SPD', 'Other'];
  U.cleanSpecFields = function (list) {
    if (!Array.isArray(list)) return [];
    var KEY = /^[a-z0-9_]{1,30}$/, seen = Object.create(null), out = [];
    function obj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
    function s(v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; }
    function strs(v, n) { return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string' && x; }).slice(0, 60).map(function (x) { return x.slice(0, n); }) : []; }
    list.slice(0, 100).forEach(function (f) {
      if (!obj(f) || typeof f.key !== 'string' || !KEY.test(f.key) || seen[f.key] || ['number', 'choice', 'multi', 'tick', 'text'].indexOf(f.type) < 0) return;
      seen[f.key] = 1;
      var w = obj(f.when) && typeof f.when.key === 'string' && KEY.test(f.when.key) ? { key: f.when.key, in: strs(f.when.in, 80) } : null;
      out.push({ key: f.key, label: s(f.label, 60) || f.key, type: f.type, unit: s(f.unit, 12), options: strs(f.options, 80), applies: strs(f.applies, 120),
        section: SPEC_SECTION.indexOf(f.section) >= 0 ? f.section : 'General', when: w,
        important: f.important === true, filter: f.filter === true, print: f.print === true, active: f.active !== false });
    });
    return out;
  };

  /*
   * validateBackup(textOrObject, opts)
   *   opts.validateMasters : optional function(masters) -> {errors:[],warnings:[]}
   * returns { ok, errors[], warnings[], data, counts }  -- data is only set when ok.
   * data = { db:{brands,products,boms,prices,product_cats,bomGroups,units,pricelists,customers,quotes,purchases,activity,counters}, company, logo }
   */
  U.validateBackup = function (input, opts) {
    opts = opts || {};
    var errors = [], warnings = [], obj;
    if (typeof input === 'string') {
      if (input.length > U.MAX_IMPORT_BYTES) return { ok: false, errors: ['File is larger than ' + Math.round(U.MAX_IMPORT_BYTES / 1048576) + ' MB'], warnings: [] };
      /* Safe.parseJSON drops __proto__ / constructor / prototype keys at every depth while parsing */
      obj = safe().parseJSON(input, undefined);
      if (obj === undefined) {
        var jm = 'the file is empty or the value is null';
        try { JSON.parse(input); } catch (e) { jm = e.message; }
        return { ok: false, errors: ['Not valid JSON: ' + jm], warnings: [] };
      }
    } else obj = input;
    if (!isObj(obj)) return { ok: false, errors: ['Backup must be a JSON object'], warnings: [] };
    obj = U.stripDangerous(obj);
    var src = isObj(obj.db) ? obj.db : obj;   // legacy files keep collections at top level
    if (!src.quotes && !src.customers && !src.brands && !src.products && !src.prices && !src.boms) return { ok: false, errors: ['No Box Estimator data found in this file'], warnings: [] };
    if (obj.app && obj.app !== 'box-estimator') errors.push('This file is from a different application');
    else if (!obj.app && !opts.allowLegacy) errors.push('This file does not carry the Box Estimator marker (app: "box-estimator"), so it is not a backup made by this app. Nothing was imported.');
    if (obj.app === 'box-estimator' && !opts.allowLegacy) {
      var ver = [obj.format, obj._v, obj.version].filter(function (v) { return (typeof v === 'number' && isFinite(v)) || (typeof v === 'string' && v.trim() !== ''); });
      if (!ver.length) errors.push('This backup has no version (format) field, so it cannot be told apart from an empty or hand-made file. Nothing was imported.');
    }
    var db = {}, tracks = D();
    ['brands', 'products', 'boms', 'pricelists', 'customers', 'quotes', 'purchases', 'activity'].forEach(function (name) {
      var arr = src[name];
      if (arr === undefined || arr === null) { db[name] = []; return; }
      if (!Array.isArray(arr)) { errors.push(name + ': expected a list'); db[name] = []; return; }
      if (arr.length > 50000) { errors.push(name + ': too many records (' + arr.length + ')'); db[name] = []; return; }
      var schema = SCHEMAS[name], out = [], seen = D(), track = D(), dupWarn = 0;
      arr.forEach(function (rec, i) {
        var path = name + '[' + (i + 1) + ']';
        /* A malformed id (see U.ID_RULE) rejects the whole file with a message naming the record: backups made by
           this app never contain one, so it is either a typo or hostile. */
        var c = cleanRecord(rec, schema, path, errors, warnings);
        if (!c) return;
        if (c.id !== undefined) {
          var k = String(c.id), ref = k;
          (track[ref] = track[ref] || []).push(c);                 // every record that carried this id in the file
          if (seen[k]) {
            if (schema.unique) { errors.push(path + ': duplicate id ' + U.qt(k)); return; }
            c.id = U.uuid(); dupWarn++;
          } else seen[k] = 1;
        }
        out.push(c);
      });
      if (dupWarn) warnings.push(name + ': ' + dupWarn + ' duplicate id(s) were given new ids');
      db[name] = out;
      tracks[name] = track;
    });
    /* Links between documents follow the (possibly changed) ids. When several records shared the old id, a hint
       (quote number / customer name) picks the right one; without a hint the link keeps pointing at the first. */
    function norm(s) { return String(s == null ? '' : s).trim().toLowerCase(); }
    function relink(fromName, field, toName, hintOf) {
      var orphan = 0, moved = 0, dropped = 0;
      db[fromName].forEach(function (r) {
        var v = r[field];
        if (v === undefined || v === null || v === '') return;
        var list = tracks[toName] && tracks[toName][String(v)];
        if (!list || !list.length) { if (!U.isSafeId(v)) { delete r[field]; dropped++; } else orphan++; return; }
        var pick = list[0];
        if (list.length > 1) { var h = hintOf(r); if (h) { var m = list.filter(h)[0]; if (m) pick = m; } }
        if (String(pick.id) !== String(v)) { r[field] = pick.id; moved++; }
      });
      return { orphan: orphan, moved: moved, dropped: dropped };
    }
    var qHint = function (r) { var n = norm(r.qno); return n ? function (q) { return norm(q.qno) === n; } : null; };
    var cHint = function (r) { var n = norm(r.customer); return n ? function (c) { return norm(c.name) === n; } : null; };
    [['quotes', 'customerId', 'customers', cHint], ['purchases', 'customerId', 'customers', cHint],
     ['pricelists', 'assignedTo', 'customers', function () { return null; }],
     ['purchases', 'qid', 'quotes', qHint]].forEach(function (L) {
      var r = relink(L[0], L[1], L[2], L[3]);
      if (r.moved) warnings.push(L[0] + ': ' + r.moved + ' link(s) (' + L[1] + ') were re-pointed to records that received a new id');
      if (r.dropped) warnings.push(L[0] + ': ' + r.dropped + ' link(s) (' + L[1] + ') with an invalid id were removed');
      if (r.orphan && L[1] === 'qid') warnings.push(L[0] + ': ' + r.orphan + ' record(s) refer to a quote that is not in this file');
    });
    // documents (inside customers)
    var docBytes = 0;
    db.customers.forEach(function (c, ci) {
      if (!Array.isArray(c.documents)) { delete c.documents; return; }
      var docIds = D();
      c.documents = c.documents.filter(function (d) { return isObj(d); }).map(function (d) {
        var did = U.isSafeId(d.id) && !docIds[String(d.id)] ? d.id : U.genId('d');
        docIds[String(did)] = 1;
        /* mime is NOT taken from the file: it is what the content really is (set below), '' when there is no file */
        var o = { id: did, type: String(d.type || 'Other').slice(0, 60), name: String(d.name || 'Document').slice(0, 200), added: String(d.added || '').slice(0, 20), size: Number(d.size) || 0, mime: '' };
        if (typeof d.data === 'string' && d.data) {
          var chk = U.checkDataUrl(d.data, U.DOC_MIMES, U.MAX_DOC_DATA_CHARS);
          if (chk.ok) { o.data = d.data; o.mime = chk.mime; docBytes += d.data.length; }
          else warnings.push('customers[' + (ci + 1) + '] document ' + U.qt(o.name) + ': file data dropped (' + chk.reason + '; only PDF, PNG, JPEG and WebP up to 800 KB are kept)');
        }
        return o;
      });
    });
    if (docBytes > U.MAX_DOCS_TOTAL_CHARS) errors.push('customer documents: ' + Math.round(docBytes / 1048576 * 10) / 10 + ' MB of attached files is more than this browser can store (limit ' + Math.round(U.MAX_DOCS_TOTAL_CHARS / 1048576) + ' MB). Remove some documents from the backup.');
    // prices
    var pm = T.priceMap(src.prices === undefined ? {} : src.prices);
    if (!pm) { errors.push('prices: expected a map of key -> number'); pm = { v: {} }; }
    db.prices = pm.v;
    // simple lists
    ['product_cats', 'bomGroups', 'units'].forEach(function (name) {
      var v = src[name];
      if (v === undefined || v === null) { db[name] = []; return; }
      var r = T.strs(v);
      if (!r) { errors.push(name + ': expected a list of text'); db[name] = []; return; }
      db[name] = r.v.filter(function (s, i, a) { return s.trim() && a.indexOf(s) === i; });
    });
    if (Array.isArray(src.specFields)) db.specFields = U.cleanSpecFields(src.specFields);
    // counters (quote number sequences; an old 'invoice' counter in a backup is ignored): whitelisted shape, whole numbers only; they must survive a restore
    if (isObj(src.counters)) {
      var cnt = {}, cn;
      Object.keys(src.counters).forEach(function (k) {
        var v = src.counters[k];
        if (!/^[A-Za-z0-9_-]{1,40}$/.test(k)) { warnings.push('counters: ignored a field with an unusual name'); return; }
        if (k === 'invoice') return;                                   // invoicing was removed from the app: an old backup's invoice counter is dropped without a warning
        if (k === 'quoteBy') {
          /* quoteBy = { 'Q': n, 'MS': n } per quote prefix (upper case) */
          if (!isObj(v)) { warnings.push('counters.' + k + ': expected a map, ignored'); return; }
          var keyRe = /^[A-Za-z0-9 _.\/#-]{1,30}$/;
          cnt[k] = {};
          Object.keys(v).forEach(function (mk) {
            cn = Number(v[mk]);
            if (keyRe.test(mk) && isFinite(cn) && cn >= 0 && cn < 1e9 && Math.floor(cn) === cn) cnt[k][mk] = cn;
            else warnings.push('counters.' + k + ': ignored an invalid entry for ' + U.qt(U.shortVal(mk)));
          });
        } else {
          cn = Number(v);
          if (isFinite(cn) && cn >= 0 && cn < 1e9 && Math.floor(cn) === cn) cnt[k] = cn; else warnings.push('counters.' + k + ': invalid number, ignored');
        }
      });
      db.counters = cnt;
    }
    // unknown top-level keys
    var known = { brands: 1, products: 1, boms: 1, prices: 1, product_cats: 1, bomGroups: 1, units: 1, pricelists: 1, customers: 1, quotes: 1, invoices: 1, purchases: 1, activity: 1, counters: 1, customBoms: 1, brands_custom: 1, specFields: 1, co: 1, version: 1, exportedAt: 1, _v: 1, _savedAt: 1 };
    if (src === obj) {
      var unk = Object.keys(obj).filter(function (k) { return !known[k]; });
      if (unk.length) warnings.push('Ignored unknown top-level field(s): ' + unk.slice(0, 5).join(', '));
    }
    // legacy: old exports kept custom BOMs/brands in separate lists
    if (Array.isArray(src.customBoms) && !src.boms) warnings.push('Legacy field customBoms ignored (this file has no full BOM list)');
    // cross references
    var bIds = D(), pIds = D();
    db.brands.forEach(function (b) { bIds[String(b.id)] = 1; });
    db.products.forEach(function (p) { pIds[String(p.id)] = 1; });
    db.boms.forEach(function (t) {
      /* cover image: only a small embedded picture is kept, never a link (a server's image address means nothing elsewhere) */
      if (t.img !== undefined && !(typeof t.img === 'string' && t.img.length <= 280000 && U.checkDataUrl(t.img, U.LOGO_MIMES, 280000).ok)) {
        if (t.img) warnings.push('BOM ' + U.qt(t.n) + ': cover image dropped (only a small embedded PNG, JPEG or WebP picture is kept)');
        delete t.img;
      }
      t.items.forEach(function (it, ii) {
        if (!bIds[String(it.bid)]) warnings.push('BOM ' + U.qt(t.n) + ' line ' + (ii + 1) + ': brand ' + U.qt(it.bid) + ' not in the brand list');
        if (!pIds[String(it.pid)]) warnings.push('BOM ' + U.qt(t.n) + ' line ' + (ii + 1) + ': product ' + U.qt(it.pid) + ' not in the product list');
      });
    });
    var orphans = U.orphanPriceKeys(db.prices, Object.keys(bIds), Object.keys(pIds));
    if (orphans.length) {
      warnings.push(orphans.length + ' price entr' + (orphans.length === 1 ? 'y' : 'ies') + ' refer to a brand or product that is not in this file and were dropped');
      orphans.forEach(function (k) { delete db.prices[k]; });
    }
    // re-point references when ids had to change (quotes -> POs, customers -> quotes)
    // Only duplicates inside the file are re-id'd; references to an id that is duplicated are ambiguous, so they keep pointing at the first record.
    // company profile + logo
    var company = null, logo = '';
    var co = isObj(obj.company) ? obj.company : (isObj(obj.co) ? obj.co : null);
    if (co) {
      company = {};
      var cs = ['name', 'tagline', 'address', 'phone', 'email', 'website', 'gstin', 'bankName', 'bank', 'ifsc', 'upi', 'city', 'quotePrefx', 'termsDefault', 'deliveryDefault', 'validityDefault', 'noteDefault', 'logoPos', 'dateFormat', 'csvSep'];
      cs.forEach(function (k) { if (typeof co[k] === 'string') company[k] = co[k].slice(0, 500); });
      [['marginDefault', 0, 99], ['defaultDisc', 0, 100], ['gstRate', 0, 100], ['autoSaveInt', 30, 3600], ['toastDuration', 500, 60000]].forEach(function (s) {
        var v = co[s[0]]; if (typeof v === 'number' && isFinite(v)) company[s[0]] = Math.max(s[1], Math.min(s[2], v));
      });
      ['confirmDelete'].forEach(function (k) { if (typeof co[k] === 'boolean') company[k] = co[k]; });   // showGST / roundTotals are gone (per-quote GST and the whole-rupee round-off replaced them)
      if (typeof co.logoData === 'string' && co.logoData && co.logoData !== '__ref__') logo = co.logoData;
    }
    if (typeof obj.logo === 'string' && obj.logo) logo = obj.logo;
    if (logo) {
      var lchk = U.checkDataUrl(logo, U.LOGO_MIMES, U.MAX_LOGO_CHARS);
      if (!lchk.ok) { warnings.push('Company logo dropped (' + lchk.reason + '; only PNG, JPEG and WebP images are kept)'); logo = ''; }
    }
    if (typeof opts.validateMasters === 'function') {
      try {
        var vr = opts.validateMasters({ brands: db.brands, products: db.products, boms: db.boms, prices: db.prices, units: db.units.length ? db.units : undefined }) || {};
        var base = opts.currentMasterIssues || {};
        (vr.errors || []).forEach(function (e) { var s = U.issueText(e); if (!base[s]) warnings.push('Check: ' + s); });
        (vr.warnings || []).forEach(function (e) { var s = U.issueText(e); if (!base[s]) warnings.push('Check: ' + s); });
      } catch (e) { warnings.push('Master data check could not run. Reload the page and import the file again.'); }
    }
    var counts = {};
    ['brands', 'products', 'boms', 'pricelists', 'customers', 'quotes', 'purchases'].forEach(function (k) { counts[k] = db[k].length; });
    counts.prices = Object.keys(db.prices).length;
    counts.docs = db.customers.reduce(function (n, c) { return n + ((c.documents || []).filter(function (d) { return d.data; }).length); }, 0);
    if (errors.length) return { ok: false, errors: errors, warnings: warnings, counts: counts };
    var meta = { companyId: (typeof obj.companyId === 'string' || typeof obj.companyId === 'number') ? String(obj.companyId).slice(0, 80) : '', companyName: typeof obj.companyName === 'string' ? obj.companyName.slice(0, 200) : '' };
    return { ok: true, errors: [], warnings: warnings, data: { db: db, company: company, logo: logo, meta: meta }, counts: counts };
  };

  /* What would an import remove? current/file = {entity: count}. Flags every entity that loses more than half of its records and
     every master list (brands, products, boms, prices) that the file leaves empty. -> {shrink:[{key,cur,file}], zero:[key], needs} */
  U.IMPORT_ENTITIES = ['brands', 'products', 'boms', 'prices', 'customers', 'quotes', 'purchases', 'pricelists'];
  U.importRisk = function (current, file) {
    var shrink = [], zero = [];
    U.IMPORT_ENTITIES.forEach(function (k) {
      var c = Number(current && current[k]) || 0, f = Number(file && file[k]) || 0;
      if (c > 0 && f < c && (c - f) / c > 0.5) shrink.push({ key: k, cur: c, file: f });
      if (c > 0 && f === 0 && ['brands', 'products', 'boms', 'prices'].indexOf(k) >= 0) zero.push(k);
    });
    return { shrink: shrink, zero: zero, needs: shrink.length > 0 || zero.length > 0 };
  };

  /* Largest numeric id in a list of records (for resetting the uid() counter after import). */
  U.maxNumericId = function (lists) {
    var m = 0;
    (lists || []).forEach(function (arr) { (arr || []).forEach(function (r) { if (r && typeof r.id === 'number' && r.id > m) m = r.id; else if (r && /^\d+$/.test(String(r.id)) && +r.id > m) m = +r.id; }); });
    return m;
  };

  /* ------------------------------------------------------------------ */
  /* Persistence logic (pure; js/storage.js applies it to localStorage)  */
  /* ------------------------------------------------------------------ */
  /* Case-insensitive duplicate of a name inside a list of strings (categories, units, groups). exceptIndex skips one slot. */
  U.hasNameCI = function (list, name, exceptIndex) {
    var t = String(name == null ? '' : name).trim().toLowerCase();
    return !!t && (list || []).some(function (x, i) { return i !== exceptIndex && String(x).trim().toLowerCase() === t; });
  };

  U.UNCAT = 'Uncategorised';

  /* Revision stamp of a saved DB blob. The writer appends _v, _savedAt and _rev LAST, so the tail of the JSON text is
     enough (no multi-MB parse on every save); a full parse is the fallback. null = no blob / no stamp. */
  U.blobStamp = function (raw) {
    if (typeof raw !== 'string' || !raw) return null;
    var tail = raw.slice(-300), m = /"_rev":"([^"]{1,80})"\s*\}\s*$/.exec(tail) || /"_savedAt":"([^"]{1,80})"[^{}\[\]]*\}\s*$/.exec(tail);
    if (m) return m[1];
    try { var o = JSON.parse(raw); if (isObj(o)) return typeof o._rev === 'string' ? o._rev : (typeof o._savedAt === 'string' ? o._savedAt : null); } catch (e) { /* damaged: handled by the loader */ }
    return null;
  };
  U.newRev = function (nowIso, rnd) {
    var r = (rnd === undefined ? Math.random() : rnd).toString(36).slice(2, 8) || '0';
    return String(nowIso) + '~' + r;
  };
  /* Did another tab write since this tab loaded? loaded = stamp seen at restoreDB / our last successful save. */
  U.tabConflict = function (loadedStamp, storedStamp) {
    var a = loadedStamp == null ? null : String(loadedStamp), b = storedStamp == null ? null : String(storedStamp);
    return a !== b;
  };

  /* A damaged blob is MOVED to <key>_corrupt_<ts>: an identical copy that already exists is reused (no second copy), and the
     original is removed afterwards so the next load does not copy it again.
       keys : all localStorage keys, getRaw(k) : text of a key
     -> { reuse: copyKey | null, copyKey: new key when reuse is null } */
  U.quarantinePlan = function (key, raw, keys, getRaw, nowMs) {
    var prefix = key + '_corrupt_', i, k;
    for (i = 0; i < (keys || []).length; i++) {
      k = keys[i];
      if (typeof k === 'string' && k.indexOf(prefix) === 0 && /^\d+$/.test(k.slice(prefix.length)) && getRaw(k) === raw) return { reuse: k, copyKey: k };
    }
    var n = Number(nowMs) || 0;                                          // two different damaged blobs in the same millisecond never overwrite each other
    while ((keys || []).indexOf(prefix + n) >= 0) n++;
    return { reuse: null, copyKey: prefix + n };
  };

  /* Keep the pre-import safety copy in the browser only when storage stays under ~45% of the quota afterwards. */
  U.QUOTA_BYTES = 5 * 1024 * 1024;
  U.safetyCopyFits = function (usedBytes, textLength, quota) {
    return (usedBytes + textLength * 2) <= 0.45 * (quota || U.QUOTA_BYTES);
  };

  /* Import REPLACES the company profile: defaults first, then what the backup carries. The appearance keys (this browser's
     look) are not company data and stay. -> new profile object. */
  U.replaceProfile = function (current, defaults, incoming, uiKeys) {
    var out = {}, k;
    uiKeys = uiKeys || [];
    for (k in (defaults || {})) if (Object.prototype.hasOwnProperty.call(defaults, k) && !U.DANGEROUS_KEYS[k]) out[k] = defaults[k];
    for (k in (incoming || {})) if (Object.prototype.hasOwnProperty.call(incoming, k) && !U.DANGEROUS_KEYS[k] && uiKeys.indexOf(k) < 0) out[k] = incoming[k];
    uiKeys.forEach(function (u) { if (current && Object.prototype.hasOwnProperty.call(current, u)) out[u] = current[u]; });
    return out;
  };
  /* Backup from another company? */
  U.companyMismatch = function (meta, currentId, currentName) {
    meta = meta || {};
    var idDiff = meta.companyId != null && meta.companyId !== '' && String(meta.companyId) !== String(currentId);
    var nameDiff = !!meta.companyName && String(meta.companyName).trim().toLowerCase() !== String(currentName || '').trim().toLowerCase();
    return { differs: idDiff || nameDiff, idDiff: idDiff, nameDiff: nameDiff };
  };

  /* What kind of JSON is a stored blob supposed to be? A parsed value of another shape counts as damaged. */
  U.isShape = function (v, shape) {
    if (shape === 'object') return isObj(v);
    if (shape === 'array') return Array.isArray(v);
    return true;
  };

  return U;
});
