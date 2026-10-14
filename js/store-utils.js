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

  /* ------------------------------------------------------------------ */
  /* Constants                                                           */
  /* ------------------------------------------------------------------ */
  U.MAX_IMPORT_BYTES = 10 * 1024 * 1024;   // backup file cap (10 MB)
  U.MAX_DOC_BYTES = 512 * 1024;            // one customer document (file size)
  U.MAX_LOGO_CHARS = 1500 * 1024;
  U.DEFAULT_UNITS = ['Nos', 'Mtr', 'Lot', 'Set', 'Pkg', 'Kg', 'Sqm', 'L', 'Pair'];   // same list as js/validate.js
  U.BRAND_CATS = ['Primary', 'Import', 'Indian', 'Own', 'Generic', 'Other'];
  U.DANGEROUS_KEYS = { '__proto__': 1, 'constructor': 1, 'prototype': 1 };
  var ID_RE = /^[A-Za-z0-9_.:~\-]{1,100}$/;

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
    if (typeof v === 'number') return isFinite(v) && v >= 0 && Math.floor(v) === v;
    return typeof v === 'string' && ID_RE.test(v);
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

  /* Lenient price parser for typed or pasted text: "₹ 1,250.50" -> 1250.5 ; "" -> null ; "abc" -> NaN */
  U.parsePrice = function (s) {
    if (typeof s === 'number') return isFinite(s) ? s : NaN;
    var t = String(s == null ? '' : s).replace(/[₹\s,]/g, '').replace(/^rs\.?/i, '').replace(/\/-$/, '');
    if (t === '') return null;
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

  function toSet(list) {
    var s = {};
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
  U.parsePriceKey = function (key, brandIds, productIds) {
    key = String(key);
    var bs = toSet(brandIds), ps = productIds ? toSet(productIds) : null, best = null;
    Object.keys(bs).forEach(function (b) {
      if (key.length <= b.length + 1 || key.indexOf(b + '_') !== 0) return;
      var rest = key.slice(b.length + 1);
      var knownP = ps ? !!ps[rest] : true;
      var cand = { bid: b, pid: rest, orphan: !knownP };
      if (!best) { best = cand; return; }
      if (best.orphan && !cand.orphan) { best = cand; return; }
      if (!best.orphan && cand.orphan) return;
      if (b.length > best.bid.length) best = cand;
    });
    return best;
  };

  /* Remove exactly the prices of one product (all known brands). Returns removed count. */
  U.removePricesForProduct = function (prices, pid, brandIds, productIds) {
    var n = 0;
    Object.keys(prices || {}).forEach(function (k) {
      var p = U.parsePriceKey(k, brandIds, productIds);
      if (p && !p.orphan && same(p.pid, pid)) { delete prices[k]; n++; }
    });
    return n;
  };
  U.removePricesForBrand = function (prices, bid, brandIds, productIds) {
    var n = 0;
    Object.keys(prices || {}).forEach(function (k) {
      var p = U.parsePriceKey(k, brandIds, productIds);
      if (p && same(p.bid, bid)) { delete prices[k]; n++; }
    });
    return n;
  };

  /* Prices whose brand or product no longer exists. */
  U.orphanPriceKeys = function (prices, brandIds, productIds) {
    var out = [];
    Object.keys(prices || {}).forEach(function (k) {
      var p = U.parsePriceKey(k, brandIds, productIds);
      if (!p || p.orphan) out.push(k);
    });
    return out;
  };

  /* Pairs (brand,product) that make a price key ambiguous. Informational. */
  U.ambiguousPriceKeys = function (prices, brandIds, productIds) {
    var bs = toSet(brandIds), ps = toSet(productIds), out = [];
    Object.keys(prices || {}).forEach(function (k) {
      var hits = 0;
      Object.keys(bs).forEach(function (b) {
        if (k.indexOf(b + '_') === 0 && ps[k.slice(b.length + 1)]) hits++;
      });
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
  function uniq(a) { var s = {}, o = []; a.forEach(function (x) { if (!s[x]) { s[x] = 1; o.push(x); } }); return o; }

  U.brandUsage = function (db, bid) {
    var boms = [], quotes = [], pos = [];
    (db.boms || []).forEach(function (t) { if ((t.items || []).some(function (it) { return same(it.bid, bid); })) boms.push(t.n || t.id); });
    (db.quotes || []).forEach(function (q) { var hit = false; eachQuoteItem(q, function (it) { if (same(it.bid, bid)) hit = true; }); if (hit) quotes.push(q.qno || q.id); });
    (db.purchases || []).forEach(function (p) { if ((p.items || []).some(function (it) { return same(it.bid, bid); })) pos.push(p.qno || p.id); });
    var bids = (db.brands || []).map(function (b) { return b.id; }), pids = (db.products || []).map(function (p) { return p.id; });
    var prices = 0;
    Object.keys(db.prices || {}).forEach(function (k) { var p = U.parsePriceKey(k, bids, pids); if (p && same(p.bid, bid)) prices++; });
    boms = uniq(boms); quotes = uniq(quotes); pos = uniq(pos);
    return { boms: boms, quotes: quotes, purchases: pos, prices: prices, blocking: boms.length + quotes.length + pos.length };
  };

  U.productUsage = function (db, pid) {
    var boms = [], quotes = [], pos = [];
    (db.boms || []).forEach(function (t) { if ((t.items || []).some(function (it) { return same(it.pid, pid); })) boms.push(t.n || t.id); });
    (db.quotes || []).forEach(function (q) { var hit = false; eachQuoteItem(q, function (it) { if (same(it.pid, pid)) hit = true; }); if (hit) quotes.push(q.qno || q.id); });
    (db.purchases || []).forEach(function (p) { if ((p.items || []).some(function (it) { return same(it.pid, pid); })) pos.push(p.qno || p.id); });
    var bids = (db.brands || []).map(function (b) { return b.id; }), pids = (db.products || []).map(function (p) { return p.id; });
    var prices = 0;
    Object.keys(db.prices || {}).forEach(function (k) { var p = U.parsePriceKey(k, bids, pids); if (p && !p.orphan && same(p.pid, pid)) prices++; });
    boms = uniq(boms); quotes = uniq(quotes); pos = uniq(pos);
    return { boms: boms, quotes: quotes, purchases: pos, prices: prices, blocking: boms.length + quotes.length + pos.length };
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

  /* Customer <-> quote link: by customerId, falling back to the typed name for unlinked quotes. */
  U.customerQuotes = function (db, cust) {
    var nm = String(cust.name || '').trim().toLowerCase();
    return (db.quotes || []).filter(function (q) {
      if (q.customerId != null && q.customerId !== '') return same(q.customerId, cust.id);
      return nm && String(q.customer || '').trim().toLowerCase() === nm;
    });
  };

  /* Give every unlinked quote a customerId when exactly one customer has that name. Returns count linked. */
  U.linkQuotesToCustomers = function (customers, quotes) {
    var byName = {};
    (customers || []).forEach(function (c) {
      var k = String(c.name || '').trim().toLowerCase();
      if (!k) return;
      byName[k] = (k in byName) ? null : c.id;
    });
    var n = 0;
    (quotes || []).forEach(function (q) {
      if (q.customerId != null && q.customerId !== '') return;
      var k = String(q.customer || '').trim().toLowerCase();
      if (k && byName[k] != null) { q.customerId = byName[k]; n++; }
    });
    return n;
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
  /* Neutralise spreadsheet formulas: text starting with = + - @ TAB CR gets a leading apostrophe. */
  U.csvCell = function (v, sep) {
    sep = sep || ',';
    if (v === null || v === undefined) return '';
    var isNum = (typeof v === 'number');
    var s = isNum ? (isFinite(v) ? String(v) : '') : String(v);
    if (!isNum && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (s.indexOf('"') >= 0 || s.indexOf(sep) >= 0 || s.indexOf('\n') >= 0 || s.indexOf('\r') >= 0) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  U.toCSV = function (rows, sep) {
    sep = sep || ',';
    return rows.map(function (r) { return r.map(function (c) { return U.csvCell(c, sep); }).join(sep); }).join('\r\n');
  };
  U.sepFromSetting = function (s) { return (s === ';') ? ';' : (s === 'tab' || s === '\t' || s === '\\t') ? '\t' : ','; };

  /* RFC4180 parser. Strips BOM, auto-detects , ; or TAB, undoes the formula apostrophe. Returns array of rows. */
  U.parseCSV = function (text) {
    text = String(text == null ? '' : text).replace(/^﻿/, '');
    var firstLine = '', ls = text.split(/\r\n|\n|\r/), li;
    for (li = 0; li < ls.length; li++) { if (ls[li].trim() !== '' && ls[li].charAt(0) !== '#') { firstLine = ls[li]; break; } }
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
      return r.map(function (v) { return /^'[=+\-@\t\r]/.test(v) ? v.slice(1) : v; });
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
      Object.keys(map).forEach(function (k) { o[k] = String(rr[map[k]] == null ? '' : rr[map[k]]).trim(); });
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
  function takenIds(list) { var t = {}; (list || []).forEach(function (x) { t[String(x.id)] = 1; }); return t; }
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
    var seenNames = {}, seenIds = {}, taken = takenIds(st.brands);
    parsed.objs.forEach(function (o) {
      var rowErr = false;
      function err(m) { rep.errors.push({ row: o._row, msg: m }); rowErr = true; }
      if (!o.name) err('Name is required');
      if (o.name.length > 120) err('Name longer than 120 characters');
      var lname = o.name.toLowerCase();
      if (o.name && seenNames[lname]) err('Duplicate name in file (also row ' + seenNames[lname] + ')');
      else if (o.name) seenNames[lname] = o._row;
      if (o.id) {
        if (!U.isSafeId(o.id)) err('Invalid id "' + o.id + '" (letters, digits, - _ . only)');
        else if (seenIds[o.id]) err('Duplicate id in file (also row ' + seenIds[o.id] + ')');
        else seenIds[o.id] = o._row;
      }
      var on = flagOf(o.active, 1);
      if (on === null) err('active must be 1/0/yes/no');
      var cat = o.category || 'Other';
      if (U.BRAND_CATS.indexOf(cat) < 0) { rep.warnings.push({ row: o._row, msg: 'Unknown category "' + cat + '" set to Other' }); cat = 'Other'; }
      if (rowErr) return;
      var ex = o.id ? st.brands.filter(function (b) { return same(b.id, o.id); })[0] : findByName(st.brands, o.name);
      if (!ex && o.id === '' ) { /* new */ }
      if (ex && !o.id) { /* matched by name */ }
      if (ex) {
        // name must not collide with another brand
        var clash = st.brands.filter(function (b) { return !same(b.id, ex.id) && String(b.n).trim().toLowerCase() === lname; })[0];
        if (clash) { err('Name "' + o.name + '" already used by another brand'); return; }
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
    var seenNames = {}, seenIds = {}, taken = takenIds(st.products), newCats = {};
    parsed.objs.forEach(function (o) {
      var rowErr = false;
      function err(m) { rep.errors.push({ row: o._row, msg: m }); rowErr = true; }
      if (!o.name) err('Name is required');
      if (!o.category) err('Category is required');
      var lname = o.name.toLowerCase();
      if (o.name && seenNames[lname]) err('Duplicate name in file (also row ' + seenNames[lname] + ')');
      else if (o.name) seenNames[lname] = o._row;
      if (o.id) {
        if (!U.isSafeId(o.id)) err('Invalid id "' + o.id + '"');
        else if (seenIds[o.id]) err('Duplicate id in file (also row ' + seenIds[o.id] + ')');
        else seenIds[o.id] = o._row;
      }
      var on = flagOf(o.active, 1);
      if (on === null) err('active must be 1/0/yes/no');
      var unit = o.unit || 'Nos';
      var known = st.units.filter(function (u) { return u.toLowerCase() === unit.toLowerCase(); })[0];
      if (known) unit = known;
      if (rowErr) return;
      if (!known) { st.units.push(unit); rep.warnings.push({ row: o._row, msg: 'New unit "' + unit + '" added to the unit list' }); }
      if (o.category && st.product_cats.indexOf(o.category) < 0) {
        var kc = st.product_cats.filter(function (c) { return c.toLowerCase() === o.category.toLowerCase(); })[0];
        if (kc) o.category = kc;
        else { st.product_cats.push(o.category); if (!newCats[o.category]) rep.warnings.push({ row: o._row, msg: 'New category "' + o.category + '" created' }); newCats[o.category] = 1; }
      }
      var ex = o.id ? st.products.filter(function (p) { return same(p.id, o.id); })[0] : findByName(st.products, o.name);
      if (ex) {
        var clash = st.products.filter(function (p) { return !same(p.id, ex.id) && String(p.n).trim().toLowerCase() === lname; })[0];
        if (clash) { err('Name "' + o.name + '" already used by another product'); return; }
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
    var rows = [['# Price matrix. Blank cell = leave unchanged on import; 0 or - = remove the price. Do not edit the [id] part of the column headings.']];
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
    var rep = { kind: 'prices', errors: [], warnings: [], set: 0, cleared: 0 }, st = cloneState(state);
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
      if (!b) rep.errors.push({ row: hdrIdx + 1, msg: 'Column ' + (ci + 1) + ' "' + raw + '": no such brand' });
      else brandCols.push({ col: ci, bid: b.id, name: b.n });
    });
    if (!brandCols.length && !rep.errors.length) rep.errors.push({ row: hdrIdx + 1, msg: 'No brand columns found' });
    var seenP = {};
    for (i = hdrIdx + 1; i < rows.length; i++) {
      var rr = rows[i];
      if (!rr || rr.every(function (c) { return String(c).trim() === ''; }) || String(rr[0]).trim().charAt(0) === '#') continue;
      var pid = String(rr[pidCol] || '').trim(), rowNo = i + 1;
      if (!pid) { rep.errors.push({ row: rowNo, msg: 'product_id is empty' }); continue; }
      var prod = st.products.filter(function (p) { return same(p.id, pid); })[0];
      if (!prod) { rep.errors.push({ row: rowNo, msg: 'Unknown product_id "' + pid + '"' }); continue; }
      if (seenP[pid]) { rep.errors.push({ row: rowNo, msg: 'product_id "' + pid + '" repeated (also row ' + seenP[pid] + ')' }); continue; }
      seenP[pid] = rowNo;
      brandCols.forEach(function (bc) {
        var cell = String(rr[bc.col] == null ? '' : rr[bc.col]).trim();
        if (cell === '') return;
        var key = U.priceKey(bc.bid, pid);
        if (cell === '-' ) { if (key in st.prices) { delete st.prices[key]; rep.cleared++; } return; }
        var v = U.parsePrice(cell);
        if (v === null) return;
        if (isNaN(v) || v < 0) { rep.errors.push({ row: rowNo, msg: bc.name + ': "' + cell + '" is not a valid price' }); return; }
        if (v === 0) { if (key in st.prices) { delete st.prices[key]; rep.cleared++; } return; }
        if (v > 1e9) { rep.errors.push({ row: rowNo, msg: bc.name + ': price too large' }); return; }
        st.prices[key] = v; rep.set++;
      });
    }
    return { report: rep, next: rep.errors.length ? null : st };
  };

  U.bomsToRows = function (state) {
    var rows = [['template_id', 'template_name', 'category', 'specs', 'tags', 'product_id', 'brand_id', 'qty', 'rate']];
    (state.boms || []).forEach(function (t) {
      (t.items && t.items.length ? t.items : [null]).forEach(function (it) {
        rows.push([t.id, t.n, t.cat || '', t.specs || '', (t.tags || []).join(';'), it ? it.pid : '', it ? it.bid : '', it ? it.qty : '', (it && it.rate != null) ? it.rate : '']);
      });
    });
    return rows;
  };

  U.importBomsCSV = function (text, state) {
    var rep = { kind: 'boms', errors: [], warnings: [], added: 0, updated: 0 }, st = cloneState(state);
    var parsed = U.csvObjects(U.parseCSV(text), { template_id: ['template id', 'tid', 'id'], template_name: ['template', 'name', 'bom', 'template name'], category: ['cat', 'group'], specs: ['spec', 'specification'], tags: [], product_id: ['product id', 'pid'], brand_id: ['brand id', 'bid'], qty: ['quantity'], rate: ['rate (optional)', 'cost'] }, ['template_name', 'product_id', 'brand_id', 'qty']);
    if (parsed.empty) { rep.errors.push({ row: 1, msg: 'File is empty' }); return { report: rep, next: null }; }
    if (parsed.missing.length) { rep.errors.push({ row: 1, msg: 'Missing column: ' + parsed.missing.join(', ') }); return { report: rep, next: null }; }
    var groups = {}, order = [];
    parsed.objs.forEach(function (o) {
      var rowErr = false;
      function err(m) { rep.errors.push({ row: o._row, msg: m }); rowErr = true; }
      if (!o.template_name) err('template_name is required');
      if (o.template_id && !U.isSafeId(o.template_id)) err('Invalid template_id "' + o.template_id + '"');
      var prod = st.products.filter(function (p) { return same(p.id, o.product_id); })[0];
      if (!o.product_id) err('product_id is required'); else if (!prod) err('Unknown product_id "' + o.product_id + '"');
      var br = st.brands.filter(function (b) { return same(b.id, o.brand_id); })[0];
      if (!o.brand_id) err('brand_id is required'); else if (!br) err('Unknown brand_id "' + o.brand_id + '"');
      var qty = U.parsePrice(o.qty);
      if (qty === null || isNaN(qty) || qty <= 0) err('qty must be a number greater than 0');
      var rate = null;
      if (o.rate !== undefined && o.rate !== '') { rate = U.parsePrice(o.rate); if (rate === null || isNaN(rate) || rate < 0) err('rate must be a number (or blank)'); }
      if (rowErr) return;
      if (br && !br.on) rep.warnings.push({ row: o._row, msg: 'Brand "' + br.n + '" is inactive' });
      var gk = o.template_id ? 'id:' + o.template_id : 'n:' + o.template_name.toLowerCase();
      if (!groups[gk]) { groups[gk] = { id: o.template_id, n: o.template_name, cat: o.category, specs: o.specs, tags: o.tags, items: [], row: o._row }; order.push(gk); }
      var g = groups[gk];
      if (o.category && !g.cat) g.cat = o.category;
      if (o.specs && !g.specs) g.specs = o.specs;
      if (o.tags && !g.tags) g.tags = o.tags;
      var item = { pid: prod.id, bid: br.id, qty: qty }; if (rate !== null) item.rate = rate;
      g.items.push(item);
    });
    var taken = takenIds(st.boms), seenNames = {};
    order.forEach(function (gk) {
      var g = groups[gk], lname = g.n.toLowerCase();
      if (seenNames[lname] && seenNames[lname] !== gk) { rep.errors.push({ row: g.row, msg: 'Two templates share the name "' + g.n + '"' }); return; }
      seenNames[lname] = gk;
      var cat = g.cat || 'Custom';
      if (st.bomGroups.length && st.bomGroups.indexOf(cat) < 0) { st.bomGroups.push(cat); rep.warnings.push({ row: g.row, msg: 'New BOM group "' + cat + '" created' }); }
      var tags = (g.tags || '').split(/[;,]/).map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
      var ex = g.id ? st.boms.filter(function (b) { return same(b.id, g.id); })[0] : findByName(st.boms, g.n);
      if (ex) {
        var clash = st.boms.filter(function (b) { return !same(b.id, ex.id) && String(b.n).trim().toLowerCase() === lname; })[0];
        if (clash) { rep.errors.push({ row: g.row, msg: 'Name "' + g.n + '" already used by another template' }); return; }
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
        out.push(o);
      }
      return { v: out };
    }
  };

  // keep:true => unknown fields are retained (sanitised); otherwise dropped with a warning.
  var SCHEMAS = {
    brands: { label: 'brand', fields: { id: ['id', 1], n: ['str', 1, { max: 120 }], cat: ['str', 0, { max: 40 }], on: ['flag'], note: ['str', 0, { max: 300 }], updatedAt: ['str', 0, { max: 40 }] }, unique: true },
    products: { label: 'product', fields: { id: ['id', 1], n: ['str', 1, { max: 160 }], cat: ['str', 0, { max: 80 }], spec: ['str', 0, { max: 300 }], size: ['str', 0, { max: 100 }], unit: ['str', 0, { max: 20 }], on: ['flag'], updatedAt: ['str', 0, { max: 40 }] }, unique: true },
    boms: { label: 'BOM template', fields: { id: ['id', 1], n: ['str', 1, { max: 160 }], cat: ['str', 0, { max: 80 }], specs: ['str', 0, { max: 300 }], tags: ['strs'], in: ['num'], out: ['num'], custom: ['any'], items: ['items', 1], updatedAt: ['str', 0, { max: 40 }] }, unique: true },
    pricelists: { label: 'pricelist', fields: { id: ['id', 1], name: ['str', 1, { max: 160 }], type: ['str'], cat: ['str'], brand: ['str'], validFrom: ['str', 0, { max: 40 }], validTo: ['str', 0, { max: 40 }], notes: ['str'], created: ['str', 0, { max: 40 }], status: ['str', 0, { max: 20 }], prices: ['priceMap', 1], priceCount: ['num'], assignedTo: ['any'], updatedAt: ['str', 0, { max: 40 }] }, remap: 'pricelists' },
    customers: { label: 'customer', keep: true, fields: { id: ['id', 1], name: ['str', 1, { max: 200 }], firm: ['str'], phone: ['str'], email: ['str'], gstin: ['str'], pan: ['str'], type: ['str'], notes: ['str'], documents: ['arr'], updatedAt: ['str', 0, { max: 40 }] }, remap: 'customers' },
    quotes: { label: 'quote', keep: true, fields: { id: ['id', 1], qno: ['str'], customer: ['str'], customerId: ['any'], status: ['str'], boms: ['arr'], items: ['arr'], final: ['num'], updatedAt: ['str', 0, { max: 40 }] }, remap: 'quotes' },
    invoices: { label: 'invoice', keep: true, fields: { id: ['id', 1], no: ['str'], qid: ['any'], status: ['str'], amount: ['num'], updatedAt: ['str', 0, { max: 40 }] }, remap: 'invoices' },
    purchases: { label: 'purchase order', keep: true, fields: { id: ['id', 1], qid: ['any'], qno: ['str'], items: ['arr'], updatedAt: ['str', 0, { max: 40 }] }, remap: 'purchases' },
    activity: { label: 'activity row', fields: { msg: ['str', 1, { max: 500 }], ts: ['str', 0, { max: 60 }] } }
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
      if (!r) { errors.push(path + '.' + f + ': invalid ' + type + ' value'); bad = true; return; }
      out[f] = r.v;
    });
    var extras = Object.keys(rec).filter(function (k) { return !schema.fields[k] && !U.DANGEROUS_KEYS[k]; });
    if (schema.keep) { extras.forEach(function (k) { out[k] = U.stripDangerous(rec[k]); }); }
    else if (extras.length) warnings.push(path + ': ignored unknown field' + (extras.length > 1 ? 's' : '') + ' ' + extras.slice(0, 4).join(', ') + (extras.length > 4 ? '...' : ''));
    return bad ? null : out;
  }

  /*
   * validateBackup(textOrObject, opts)
   *   opts.validateMasters : optional function(masters) -> {errors:[],warnings:[]}
   * returns { ok, errors[], warnings[], data, counts }  -- data is only set when ok.
   * data = { db:{brands,products,boms,prices,product_cats,bomGroups,units,pricelists,customers,quotes,invoices,purchases,activity,counters}, company, logo }
   */
  U.validateBackup = function (input, opts) {
    opts = opts || {};
    var errors = [], warnings = [], obj;
    if (typeof input === 'string') {
      if (input.length > U.MAX_IMPORT_BYTES) return { ok: false, errors: ['File is larger than ' + Math.round(U.MAX_IMPORT_BYTES / 1048576) + ' MB'], warnings: [] };
      try { obj = JSON.parse(input); } catch (e) { return { ok: false, errors: ['Not valid JSON: ' + e.message], warnings: [] }; }
    } else obj = input;
    if (!isObj(obj)) return { ok: false, errors: ['Backup must be a JSON object'], warnings: [] };
    obj = U.stripDangerous(obj);
    var src = isObj(obj.db) ? obj.db : obj;   // legacy files keep collections at top level
    if (!src.quotes && !src.customers && !src.brands && !src.products && !src.prices && !src.boms) return { ok: false, errors: ['No Box Estimator data found in this file'], warnings: [] };
    if (obj.app && obj.app !== 'box-estimator') errors.push('This file is from a different application');
    var db = {};
    ['brands', 'products', 'boms', 'pricelists', 'customers', 'quotes', 'invoices', 'purchases', 'activity'].forEach(function (name) {
      var arr = src[name];
      if (arr === undefined || arr === null) { db[name] = []; return; }
      if (!Array.isArray(arr)) { errors.push(name + ': expected a list'); db[name] = []; return; }
      if (arr.length > 50000) { errors.push(name + ': too many records (' + arr.length + ')'); db[name] = []; return; }
      var schema = SCHEMAS[name], out = [], seen = {}, idMap = {}, dupWarn = 0;
      arr.forEach(function (rec, i) {
        var path = name + '[' + (i + 1) + ']';
        var c = cleanRecord(rec, schema, path, errors, warnings);
        if (!c) return;
        if (c.id !== undefined) {
          var k = String(c.id);
          if (seen[k]) {
            if (schema.unique) { errors.push(path + ': duplicate id "' + k + '"'); return; }
            var nid = U.uuid(); idMap[k] = idMap[k] || []; idMap[k].push(nid); c.id = nid; dupWarn++;
          } else seen[k] = 1;
        }
        out.push(c);
      });
      if (dupWarn) warnings.push(name + ': ' + dupWarn + ' duplicate id(s) were given new ids');
      db[name] = out;
    });
    // documents (inside customers)
    var docBytes = 0;
    db.customers.forEach(function (c, ci) {
      if (!Array.isArray(c.documents)) { delete c.documents; return; }
      c.documents = c.documents.filter(function (d) { return isObj(d); }).map(function (d) {
        var o = { id: U.isSafeId(d.id) ? d.id : U.genId('d'), type: String(d.type || 'Other').slice(0, 60), name: String(d.name || 'Document').slice(0, 200), added: String(d.added || '').slice(0, 20), size: Number(d.size) || 0, mime: String(d.mime || '').slice(0, 80) };
        if (typeof d.data === 'string' && d.data) {
          if (/^data:(application\/pdf|image\/(png|jpe?g|gif|webp));base64,[A-Za-z0-9+\/=]+$/.test(d.data) && d.data.length <= 800 * 1024) { o.data = d.data; docBytes += d.data.length; }
          else warnings.push('customers[' + (ci + 1) + '] document "' + o.name + '": file data dropped (type or size not allowed)');
        }
        return o;
      });
    });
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
    // counters: free-form but plain data only
    db.counters = isObj(src.counters) ? U.stripDangerous(src.counters) : undefined;
    if (db.counters === undefined) delete db.counters;
    // unknown top-level keys
    var known = { brands: 1, products: 1, boms: 1, prices: 1, product_cats: 1, bomGroups: 1, units: 1, pricelists: 1, customers: 1, quotes: 1, invoices: 1, purchases: 1, activity: 1, counters: 1, customBoms: 1, brands_custom: 1, co: 1, version: 1, exportedAt: 1, _v: 1, _savedAt: 1 };
    if (src === obj) {
      var unk = Object.keys(obj).filter(function (k) { return !known[k]; });
      if (unk.length) warnings.push('Ignored unknown top-level field(s): ' + unk.slice(0, 5).join(', '));
    }
    // legacy: old exports kept custom BOMs/brands in separate lists
    if (Array.isArray(src.customBoms) && !src.boms) warnings.push('Legacy field customBoms ignored (this file has no full BOM list)');
    // cross references
    var bIds = {}, pIds = {};
    db.brands.forEach(function (b) { bIds[String(b.id)] = 1; });
    db.products.forEach(function (p) { pIds[String(p.id)] = 1; });
    db.boms.forEach(function (t) {
      t.items.forEach(function (it, ii) {
        if (!bIds[String(it.bid)]) warnings.push('BOM "' + t.n + '" line ' + (ii + 1) + ': brand "' + it.bid + '" not in the brand list');
        if (!pIds[String(it.pid)]) warnings.push('BOM "' + t.n + '" line ' + (ii + 1) + ': product "' + it.pid + '" not in the product list');
      });
    });
    var orphans = U.orphanPriceKeys(db.prices, Object.keys(bIds), Object.keys(pIds));
    if (orphans.length) {
      warnings.push(orphans.length + ' price entr' + (orphans.length === 1 ? 'y' : 'ies') + ' refer to a brand or product that is not in this file and were dropped');
      orphans.forEach(function (k) { delete db.prices[k]; });
    }
    // re-point references when ids had to change (quotes -> invoices/POs, customers -> quotes)
    // Only duplicates inside the file are re-id'd; references to an id that is duplicated are ambiguous, so they keep pointing at the first record.
    // company profile + logo
    var company = null, logo = '';
    var co = isObj(obj.company) ? obj.company : (isObj(obj.co) ? obj.co : null);
    if (co) {
      company = {};
      var cs = ['name', 'tagline', 'address', 'phone', 'email', 'website', 'gstin', 'bank', 'ifsc', 'upi', 'city', 'quotePrefx', 'termsDefault', 'deliveryDefault', 'validityDefault', 'noteDefault', 'logoPos', 'dateFormat', 'csvSep'];
      cs.forEach(function (k) { if (typeof co[k] === 'string') company[k] = co[k].slice(0, 500); });
      [['marginDefault', 0, 99], ['defaultDisc', 0, 100], ['gstRate', 0, 100], ['autoSaveInt', 30, 3600], ['toastDuration', 500, 60000]].forEach(function (s) {
        var v = co[s[0]]; if (typeof v === 'number' && isFinite(v)) company[s[0]] = Math.max(s[1], Math.min(s[2], v));
      });
      ['confirmDelete', 'showGST', 'roundTotals'].forEach(function (k) { if (typeof co[k] === 'boolean') company[k] = co[k]; });
      if (typeof co.logoData === 'string' && co.logoData && co.logoData !== '__ref__') logo = co.logoData;
    }
    if (typeof obj.logo === 'string' && obj.logo) logo = obj.logo;
    if (logo) {
      if (!/^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+\/=]+$/.test(logo) || logo.length > U.MAX_LOGO_CHARS) { warnings.push('Company logo dropped (not a PNG/JPG/GIF/WebP image or too large)'); logo = ''; }
    }
    if (typeof opts.validateMasters === 'function') {
      try {
        var vr = opts.validateMasters({ brands: db.brands, products: db.products, boms: db.boms, prices: db.prices, units: db.units.length ? db.units : undefined }) || {};
        var base = opts.currentMasterIssues || {};
        (vr.errors || []).forEach(function (e) { var s = U.issueText(e); if (!base[s]) warnings.push('Check: ' + s); });
        (vr.warnings || []).forEach(function (e) { var s = U.issueText(e); if (!base[s]) warnings.push('Check: ' + s); });
      } catch (e) { warnings.push('Master data check could not run: ' + e.message); }
    }
    var counts = {};
    ['brands', 'products', 'boms', 'pricelists', 'customers', 'quotes', 'invoices', 'purchases'].forEach(function (k) { counts[k] = db[k].length; });
    counts.prices = Object.keys(db.prices).length;
    counts.docs = db.customers.reduce(function (n, c) { return n + ((c.documents || []).filter(function (d) { return d.data; }).length); }, 0);
    if (errors.length) return { ok: false, errors: errors, warnings: warnings, counts: counts };
    return { ok: true, errors: [], warnings: warnings, data: { db: db, company: company, logo: logo }, counts: counts };
  };

  /* Largest numeric id in a list of records (for resetting the uid() counter after import). */
  U.maxNumericId = function (lists) {
    var m = 0;
    (lists || []).forEach(function (arr) { (arr || []).forEach(function (r) { if (r && typeof r.id === 'number' && r.id > m) m = r.id; else if (r && /^\d+$/.test(String(r.id)) && +r.id > m) m = +r.id; }); });
    return m;
  };

  return U;
});
