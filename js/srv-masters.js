'use strict';
/* ═══════════════════════════════════════════════════════════════════
   srv-masters.js - Phase 3, steps S5-S8: settings + logo, masters, price matrix, pricelists, BOM templates on the SERVER.

   Runs only when Store.mode === 'server' (js/store.js). In local mode (developer PC) nothing here is called and js/masters.js,
   js/pricelist.js and the profile functions of js/app.js behave exactly as before.

   How it fits (docs/phase3/DESIGN.md section 3):
     - DB.brands / products / boms / prices / pricelists / units / product_cats / bomGroups stay the in-memory READ CACHE with the
       shapes the screens already use (brand {id,n,cat,on,note}, product {id,n,cat,spec,size,unit,on}, DB.prices {"bid_pid": number} ...).
       Ids in the cache are the server's numeric ids as STRINGS (so gB(id) / data-id attributes keep working); requests send numbers.
     - categories, units and BOM groups are names in the cache and ids on the server: the rows (id, lock) are kept here (ST.*).
     - A change goes to the server FIRST (Store.save / remove / action inside Store.guard); the cache is updated from the answer only on
       success, `_v` (the server's updated_at, verbatim) is kept for the next lock. Nothing says "saved" before the answer arrived.
     - loader: Store.registerLoader('masters', ...) fills the cache after login and after every company switch.
     - role user: no cost anywhere. DB.prices stays {} and DB.sellPrices holds the sell rates the database computed.
     - company profile CO is filled from the settings; the ms_c<id>_co blob is not used (UI preferences live in ms_c<id>_ui).
   masters.js / pricelist.js / app.js / storage.js call into MastersSrv at the top of each writing function (one `if (_srv()) ...` line each).
═══════════════════════════════════════════════════════════════════ */
(function (root) {
  var MS = {};
  var ST = { units: [], cats: [], groups: [], settings: null, settingsCid: null, loadSeq: 0, saveChain: Promise.resolve() };

  /* ── small helpers ──────────────────────────────────────────────── */
  function on() { return typeof Store !== 'undefined' && Store && Store.mode === 'server'; }
  function sid(v) { return v === null || v === undefined ? '' : String(v); }
  function nid(v) { var s = String(v); return /^[1-9]\d{0,17}$/.test(s) ? Number(s) : v; }          /* request bodies carry numbers */
  function same(a, b) { return String(a) === String(b); }
  function find(list, id) { for (var i = 0; i < list.length; i++) if (same(list[i].id, id)) return list[i]; return null; }
  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function costRole() { return !!(Store.session && Store.session.canSeeCost); }
  function r2(n) { return Math.round(n * 100) / 100; }
  function tell(msg, type) { if (typeof toast === 'function') toast(msg, type || 'success'); }
  function rerender(page) { if (typeof go === 'function') { try { go(page || (typeof PAGE === 'string' ? PAGE : 'dash')); } catch (e) { /* the page redraws on the next navigation */ } } }
  function byNameCI(list, name) { var n = String(name || '').trim().toLowerCase(); for (var i = 0; i < list.length; i++) if (String(list[i].name).trim().toLowerCase() === n) return list[i]; return null; }

  /* ── error handling: one place ──────────────────────────────────── */
  function fieldText(e) {
    if (!e || !isObj(e.fields)) return '';
    return Object.keys(e.fields).map(function (k) { return String(e.fields[k]); }).filter(Boolean).join(' ');
  }
  function formErr(msg) {
    if (typeof document === 'undefined') return;
    var body = document.getElementById('mo-b');
    if (!body) return;
    var box = document.getElementById('srv-form-err');
    if (!box) {
      box = document.createElement('div'); box.id = 'srv-form-err'; box.className = 'notice'; box.setAttribute('role', 'alert');
      if (body.firstChild && body.insertBefore) body.insertBefore(box, body.firstChild); else body.appendChild(box);
    }
    box.textContent = msg;
  }
  /* o.form: the message also goes into the open dialog. A stale answer offers a reload. */
  function fail(e, o) {
    o = o || {};
    if (!e || e.kind === 'superseded' || e.kind === 'unauth') return;
    if (e.kind === 'stale') {
      if (typeof askConfirm === 'function') {
        askConfirm('Someone else changed this while you were working on it, so your change was NOT saved. Reload the latest data?', { title: 'Out of date', okLabel: 'Reload' }, function () { MS.reload(); });
      } else tell(Store.messageFor(e), 'error');
      return;
    }
    var msg = Store.messageFor(e), ft = fieldText(e);
    if (e.kind === 'validation' && /cannot contain < > or/i.test(msg + ' ' + ft)) { msg = 'Use a name without < > or quotes.'; ft = ''; }          /* the server's rule, in plain words */
    if (ft && msg.indexOf(ft) < 0 && e.kind === 'validation') msg = msg + (/[.!?]$/.test(msg) ? ' ' : '. ') + ft;
    if (o.form) formErr(msg);
    tell(msg, 'error');
  }
  /* run an async server job once at a time per key; resolves true / false and shows the error itself */
  function guarded(key, work, o) {
    return Store.guard(key, work).then(function (r) { return r === undefined ? true : r; }, function (e) { fail(e, o); return false; });
  }
  MS.fail = fail;
  /* the SQL rule of company_settings: 1-8 letters or digits, a hyphen only between them */
  MS.prefixOk = function (v) { return /^[A-Za-z0-9]([A-Za-z0-9-]{0,6}[A-Za-z0-9])?$/.test(String(v == null ? '' : v)); };
  MS.errText = function (e) {
    var msg = Store.messageFor(e), ft = fieldText(e);
    return ft && msg.indexOf(ft) < 0 && e && e.kind === 'validation' ? msg + (/[.!?]$/.test(msg) ? ' ' : '. ') + ft : msg;
  };

  /* ── mapping server rows <-> cache records (pure) ───────────────── */
  function unitName(id) { var r = id === null || id === undefined ? null : find(ST.units, id); return r ? r.name : ''; }
  function catName(id) { var r = id === null || id === undefined ? null : find(ST.cats, id); return r ? r.name : ''; }
  function groupName(id) { var r = id === null || id === undefined ? null : find(ST.groups, id); return r ? r.name : ''; }
  function listFrom(rows) { return (rows || []).map(function (r) { return { id: sid(r.id), name: String(r.name), sort_order: r.sort_order | 0, _v: r.updated_at }; }); }
  function brandFrom(row, into) {
    var o = into || {};
    o.id = sid(row.id); o.n = row.name; o.cat = row.category || ''; o.note = row.note || ''; o.on = row.is_active === false ? 0 : 1;
    o._v = row.updated_at; o._code = row.code || ''; o._so = row.sort_order | 0;
    return o;
  }
  function productFrom(row, into) {
    var o = into || {};
    o.id = sid(row.id); o.n = row.name; o.cat = catName(row.category_id); o.spec = row.spec || ''; o.size = row.size || ''; o.unit = unitName(row.unit_id); o.on = row.is_active === false ? 0 : 1;
    o._v = row.updated_at; o._code = row.code || ''; o._so = row.sort_order | 0;
    if (row.price_volatile !== undefined) o.price_volatile = row.price_volatile === true; else delete o.price_volatile;
    if (Array.isArray(row.volatile_brand_ids)) o.vbrands = row.volatile_brand_ids.map(sid); else delete o.vbrands;      /* which brands change price often; empty = every brand */      /* "frequent price", cost roles only (js/price-manager.js) */
    return o;
  }
  function tagsFrom(t) { return Array.isArray(t) ? t.map(String) : (typeof t === 'string' && t ? t.split(/[,;]/).map(function (x) { return x.trim(); }).filter(Boolean) : []); }
  function templateFrom(row, into) {
    var o = into || {};
    o.id = sid(row.id); o.n = row.name; o.cat = groupName(row.group_id); o.specs = row.specs || ''; o.tags = tagsFrom(row.tags); o.custom = false;
    o.items = (row.items || []).map(function (i) {
      var it = { pid: sid(i.product_id), bid: sid(i.brand_id), qty: Number(i.qty) };
      if (i.rate_override !== null && i.rate_override !== undefined) { it.rate = Number(i.rate_override); if (i.fixed_rate === true) it.fixedRate = true; }
      if (i.markup_pct !== null && i.markup_pct !== undefined) it.mr = Number(i.markup_pct);
      if (i.note) it.note = i.note;
      if (i.variant) it.variant = i.variant;
      return it;
    });
    if (isObj(row.attrs)) o.attrs = Object.assign({}, row.attrs); else delete o.attrs;
    o._v = row.updated_at; o._active = row.is_active !== false; o._code = row.code || '';
    return o;
  }
  function plStatus(row) {
    if (row.is_active === false) return 'archived';
    var t = typeof today === 'function' ? today() : '';
    return (row.valid_to && t && String(row.valid_to) < t) ? 'expired' : 'active';
  }
  function pricelistFrom(row, into) {
    var o = into || {}, ids = (row.customer_ids || []).map(sid);
    o.id = sid(row.id); o.name = row.name; o.type = row.kind || 'Standard'; o.cat = catName(row.category_id); o.brand = row.brand_id ? sid(row.brand_id) : '';
    o.validFrom = row.valid_from || ''; o.validTo = row.valid_to || ''; o.notes = row.notes || '';
    o.created = String(row.created_at || row.updated_at || '').slice(0, 10); o.status = plStatus(row);
    o.customer_ids = ids;
    if (ids.length) o.assignedTo = ids[0]; else delete o.assignedTo;                      /* js/customers.js still reads the single `assignedTo` */
    if (!o._loaded) { o.prices = {}; o.priceCount = row.price_count === undefined ? 0 : Number(row.price_count) || 0; }
    o._v = row.updated_at; o._active = row.is_active !== false;
    return o;
  }
  function pricesFromCells(cells) {
    var m = {};
    (cells || []).forEach(function (c) { var v = Number(c.unit_cost); if (isFinite(v)) m[sid(c.brand_id) + '_' + sid(c.product_id)] = v; });
    return m;
  }
  /* the part code of each main price and the extra model-wise prices sit on the product */
  function modelsInto(cells, models) {
    var byId = Object.create(null);
    DB.products.forEach(function (p) { p.codes = {}; p.models = []; byId[p.id] = p; });
    (cells || []).forEach(function (c) { var p = byId[sid(c.product_id)]; if (p && c.part_code) p.codes[sid(c.brand_id)] = String(c.part_code); });
    (models || []).forEach(function (m) { var p = byId[sid(m.product_id)], v = Number(m.unit_cost); if (p && isFinite(v)) p.models.push({ bid: sid(m.brand_id), code: String(m.part_code), v: v }); });
  }
  MS.hasModels = function () { return ST.hasModels === true; };
  MS.hasKits = function () { return ST.hasKits === true; };
  MS.hasImages = function () { return ST.hasImages === true; };
  MS.hasAttrs = function () { return ST.hasAttrs === true; };      /* technical fields of a BOM */
  /* same origin, served by the API; the version changes with every new picture, so the browser may cache it */
  function imageUrl(id, v) { return Store.apiBase + '/bom-templates/' + encodeURIComponent(id) + '/image?v=' + encodeURIComponent(v); }
  /* change = {blob} (set or replace) or {remove: true}; the template's lock stamp moves with it */
  MS.saveImage = function (rec, change) {
    if (change.remove) {
      return Store.action('bomTemplates', rec.id, 'image', { expected_updated_at: rec._v }, { method: 'DELETE', quiet: true }).then(function (r) {
        if (r && r.updated_at) rec._v = r.updated_at;
        rec.img = '';
      });
    }
    var fd = new FormData();
    fd.append('expected_updated_at', rec._v || '');
    if (change.from) fd.append('from', String(change.from));      // the picture that BOM already has, not a second copy
    else fd.append('file', change.blob, change.blob.type === 'image/jpeg' ? 'cover.jpg' : 'cover.webp');
    return Store.upload('bomTemplates', rec.id, 'image', fd, { quiet: true, expectStale: true }).then(function (r) {
      if (r && r.updated_at) rec._v = r.updated_at;
      rec.img = imageUrl(rec.id, r.v);
    });
  };
  /* rows = [{bid, code, v}] of ONE product, in screen order: per brand the first row is its main price, the rest are models */
  MS.saveRows = function (pid, rows) {
    var body = { rows: rows.map(function (r) { return { brand_id: nid(r.bid), part_code: r.code || '', unit_cost: r.v === null || r.v === 0 ? null : r2(r.v) }; }) };
    return Store.action('products', pid, 'price-rows', body, { method: 'PUT', quiet: true }).then(function () {
      var p = find(DB.products, pid); if (p) applyRows(p, rows);
      var seenB = Object.create(null);      /* the main price of each brand (its first row) is what the lists and the quote builder read */
      rows.forEach(function (r) { if (seenB[r.bid]) return; seenB[r.bid] = 1; var k = sid(r.bid) + '_' + sid(pid); if (r.v === null || r.v === 0) delete DB.prices[k]; else DB.prices[k] = r2(r.v); });
      if (typeof _persistSeq === 'number') _persistSeq++;
      return true;
    });
  };
  function sellFromCells(cells) {
    var m = {};
    (cells || []).forEach(function (c) { var v = Number(c.sell_rate); if (isFinite(v)) m[sid(c.brand_id) + '_' + sid(c.product_id)] = v; });
    return m;
  }
  MS.map = { brandFrom: brandFrom, productFrom: productFrom, templateFrom: templateFrom, pricelistFrom: pricelistFrom, pricesFromCells: pricesFromCells, sellFromCells: sellFromCells, listFrom: listFrom, plStatus: plStatus };

  /* ── company profile CO <-> settings ────────────────────────────── */
  var CO_MAP = [['name', 'legal_name'], ['tagline', 'tagline'], ['address', 'address'], ['city', 'city'], ['state', 'state'], ['pin', 'pin'], ['phone', 'phone'], ['email', 'email'],
    ['website', 'website'], ['gstin', 'gstin'], ['pan', 'pan'], ['bankName', 'bank_name'], ['bank', 'bank_account'], ['ifsc', 'ifsc'], ['upi', 'upi'], ['logoPos', 'logo_pos'],
    ['quotePrefx', 'quote_prefix'], ['poPrefix', 'po_prefix'], ['termsDefault', 'terms_default'], ['deliveryDefault', 'delivery_default'],
    ['validityDefault', 'validity_default'], ['validityDays', 'validity_days'], ['defaultDisc', 'default_discount_pct'], ['noteDefault', 'note_default'], ['gstRate', 'gst_rate'], ['gstDefaultOn', 'gst_default_on'],
    ['maxDiscountPctUser', 'max_discount_pct_user'], ['marginDefault', 'default_markup_pct']];
  var CO_NUM = { validityDays: 1, defaultDisc: 1, gstRate: 1, maxDiscountPctUser: 1, marginDefault: 1 }, CO_BOOL = { gstDefaultOn: 1 };
  var CO_UI = ['dateFormat', 'confirmDelete', 'denseTables', 'toastDuration', 'csvSep', 'autoSaveInt'];     /* browser-only preferences (docs/phase3/MIGRATION_MAP.md) */
  var CO_NEUTRAL = { name: '', tagline: '', address: '', city: '', state: '', pin: '', phone: '', email: '', website: '', gstin: '', pan: '', bankName: '', bank: '', ifsc: '', upi: '', logoPos: 'left',
    quotePrefx: 'Q', poPrefix: 'PO', termsDefault: '', deliveryDefault: '', validityDefault: '30 Days', validityDays: 30, defaultDisc: 0, noteDefault: '', gstRate: 18, gstDefaultOn: true, maxDiscountPctUser: 0 };
  MS.coMap = CO_MAP;

  function coValue(key, v) {
    if (CO_NUM[key]) { var n = Number(v); return isFinite(n) ? n : undefined; }
    if (CO_BOOL[key]) return v !== false;
    return v === null || v === undefined ? '' : String(v);
  }
  /* write the settings answer into CO. A key the server did not send (cost fields for a role without cost) keeps its neutral value. */
  function fillCO(s) {
    if (typeof CO !== 'object' || !CO) return;
    Object.keys(CO_NEUTRAL).forEach(function (k) { CO[k] = CO_NEUTRAL[k]; });
    if (s) CO_MAP.forEach(function (m) { if (s[m[1]] !== undefined) { var v = coValue(m[0], s[m[1]]); if (v !== undefined) CO[m[0]] = v; } });
    if (typeof CO.marginDefault !== 'number') CO.marginDefault = 20;
  }
  MS.fillCO = fillCO;
  function uiKey() { return typeof _ckey === 'function' ? _ckey('ui') : 'ms_ui'; }
  function loadUi() {
    var res = typeof readJSONKey === 'function' ? readJSONKey(uiKey()) : { ok: false };
    if (res.ok && res.value && typeof res.value === 'object') CO_UI.forEach(function (k) { if (Object.prototype.hasOwnProperty.call(res.value, k)) CO[k] = res.value[k]; });
  }
  function writeUi() {
    var rec = {}; CO_UI.forEach(function (k) { if (CO[k] !== undefined) rec[k] = CO[k]; });
    return typeof lsWrite === 'function' ? lsWrite(uiKey(), JSON.stringify(rec), 'your display preferences') : true;
  }

  /* the settings of company `cid` for loadCoFromCompany(): the bootstrap answer when it is the same company, else what the loader fetched */
  MS.coForCompany = function (cid) {
    var s = null;
    if (ST.settings && String(ST.settingsCid) === String(cid)) s = ST.settings;
    else if (Store.boot && Store.boot.settings && String(Store.boot.activeCompanyId) === String(cid)) { s = Store.boot.settings; ST.settings = clone(s); ST.settingsCid = String(cid); }
    fillCO(s);
    loadUi();
    if (s && s.has_logo && typeof CO.logoData === 'string' && !CO.logoData) MS.loadLogo();
    return !!s;
  };
  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  /* ── the logo: through the API only (cookie), kept as a data URL in memory so prints and previews work as before ── */
  function bytesToDataUrl(buf, mime) {
    var u8 = new Uint8Array(buf), bin = '', step = 0x8000;
    for (var i = 0; i < u8.length; i += step) bin += String.fromCharCode.apply(null, u8.subarray(i, i + step));
    return 'data:' + mime + ';base64,' + btoa(bin);
  }
  MS.loadLogo = function () {
    var f = (typeof fetch === 'function') ? fetch : null;
    if (!f || !ST.settings || !ST.settings.has_logo || !Store.session) return Promise.resolve(false);
    var cid = Store.session.activeCompanyId, v = ST.settings.updated_at;
    return f(Store.apiBase + '/settings/logo?v=' + encodeURIComponent(v || ''), { credentials: 'same-origin', cache: 'no-store', headers: { 'X-Estimator-Company': String(cid) } }).then(function (res) {
      if (!res.ok) return false;
      var mime = String(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (['image/png', 'image/jpeg', 'image/webp'].indexOf(mime) < 0) return false;
      return res.arrayBuffer().then(function (buf) {
        if (buf.byteLength > 1048576 || String(Store.session && Store.session.activeCompanyId) !== String(cid)) return false;
        var url = bytesToDataUrl(buf, mime);
        if (typeof validLogoDataUrl === 'function' && !validLogoDataUrl(url)) return false;
        CO.logoData = url;
        return true;
      });
    }).then(function (ok) { if (ok) logoRedraw(); return ok; }, function () { return false; });
  };
  function logoRedraw() {
    if (typeof document === 'undefined') return;
    var prev = document.getElementById('logo-preview');
    if (prev && typeof _logoImg === 'function') prev.innerHTML = _logoImg('profile') || (typeof _noLogoHtml === 'function' ? _noLogoHtml() : '');      /* REVIEW triaged: _logoImg() only builds an <img> from a checked png/jpeg/webp data URL with an escaped alt */
    var hp = document.getElementById('co-hdr-preview');
    if (hp && typeof coHeaderPreview === 'function') hp.innerHTML = coHeaderPreview();      /* REVIEW triaged: coHeaderPreview() escapes every company field */
    var rmv = document.getElementById('logo-remove-btn');
    if (rmv) rmv.hidden = !CO.logoData;
    var up = document.getElementById('logo-up'); if (up) up.hidden = !!CO.logoData;
  }
  var LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
  /* file: a File / Blob. Checked here for a fast answer; the server checks the bytes again. */
  MS.logoProblem = function (file) {
    if (!file) return 'Choose a picture.';
    if (LOGO_TYPES.indexOf(String(file.type || '').toLowerCase()) < 0) return 'The logo must be a PNG, JPEG or WebP picture (not SVG).';
    if (file.size > 1048576) return 'The logo is larger than 1 MB. Use a smaller picture.';
    return '';
  };
  MS.uploadLogo = function (blob, name) {
    if (!on() || !_adminCan()) return Promise.resolve(false);
    var bad = MS.logoProblem(blob); if (bad) { tell(bad, 'warning'); return Promise.resolve(false); }
    var fd = new FormData();
    fd.append('expected_updated_at', ST.settings ? ST.settings.updated_at : '');
    fd.append('file', blob, name || 'logo.png');
    return guarded('logo', function () {
      return Store.upload('settings', null, 'logo', fd, { quiet: true, expectStale: true }).then(function (r) {
        if (ST.settings) { ST.settings.has_logo = true; if (r && r.updated_at) ST.settings.updated_at = r.updated_at; }
        return MS.loadLogo().then(function () { tell('Logo saved.'); return true; });
      });
    });
  };
  MS.removeLogo = function () {
    if (!on() || !_adminCan() || !ST.settings) return Promise.resolve(false);
    return guarded('logo', function () {
      return Store.action('settings', null, 'logo', { expected_updated_at: ST.settings.updated_at }, { method: 'DELETE', quiet: true }).then(function () {
        CO.logoData = ''; logoRedraw();
        return Store.get('settings').then(function (s) { ST.settings = clone(s); Store.boot && (Store.boot.settings = clone(s)); tell('Logo removed.'); return true; });
      });
    });
  };
  function _adminCan() { return typeof _userCan === 'function' ? _userCan('edit_profile') : false; }

  /* ── settings: save through Store.save('settings') with the updated_at lock ── */
  function settingsDiff() {
    var s = ST.settings || {}, diff = {};
    CO_MAP.forEach(function (m) {
      var k = m[0], sk = m[1];
      if (k === 'marginDefault' && !costRole()) return;                    /* the markup is cost-side: only cost roles have it */
      if (s[sk] === undefined && k !== 'marginDefault') return;
      var cur = CO[k], old = s[sk];
      if (CO_NUM[k]) { cur = Number(cur); old = Number(old); if (!isFinite(cur)) return; }
      else if (CO_BOOL[k]) { cur = !!cur; old = old !== false; }
      else { cur = cur === null || cur === undefined ? '' : String(cur); old = old === null || old === undefined ? '' : String(old); }
      if (cur !== old) diff[sk] = cur;
    });
    return diff;
  }
  MS.settingsDiff = settingsDiff;
  /* one PATCH at a time (a second call waits and then reads the newest lock); resolves {ok, error, fields} */
  MS.saveSettings = function () {
    var job = ST.saveChain.then(function () {
      var diff = settingsDiff();
      if (!Object.keys(diff).length || !ST.settings) return { ok: true, saved: 0 };
      var rec = Object.assign({}, diff);
      var opts = { expectedUpdatedAt: ST.settings.updated_at, quiet: true };
      if (Object.prototype.hasOwnProperty.call(diff, 'default_markup_pct')) rec.cost_expected_updated_at = ST.settings.cost_updated_at;
      return Store.save('settings', rec, opts).then(function (row) {
        ST.settings = clone(row); ST.settingsCid = String(Store.session.activeCompanyId);
        if (Store.boot) Store.boot.settings = clone(row);
        fillFromSaved(row);
        return { ok: true, saved: Object.keys(diff).length };
      }, function (e) { return { ok: false, error: e }; });
    });
    ST.saveChain = job.then(function () {}, function () {});
    return job;
  };
  /* the server may normalise what was typed (GSTIN upper case ...): CO takes the answer, but a field typed meanwhile is not overwritten */
  function fillFromSaved(row) {
    CO_MAP.forEach(function (m) { if (row[m[1]] !== undefined) { var v = coValue(m[0], row[m[1]]); if (v !== undefined) CO[m[0]] = v; } });
  }
  var FIELD_IDS = { legal_name: 'co-name', tagline: 'co-tag', gstin: 'co-gst', address: 'co-addr', phone: 'co-ph', email: 'co-em', website: 'co-web', bank_account: 'co-bank', ifsc: 'co-ifsc', upi: 'co-upi',
    city: 'co-city', bank_name: 'co-bankname', validity_days: 'co-val-days', default_discount_pct: 'co-default-disc', quote_prefix: 'co-qpfx', terms_default: 'co-terms', delivery_default: 'co-del', note_default: 'co-note', default_markup_pct: 'co-mgnd', validity_default: 'co-val-days',
    gst_rate: 'co-gst-rate', pan: 'co-pan', state: 'co-state', pin: 'co-pin', po_prefix: 'co-popfx', max_discount_pct_user: 'co-maxdisc' };
  function markFields(e) {
    if (!e || !isObj(e.fields) || typeof document === 'undefined') return;
    Object.keys(e.fields).forEach(function (k) {
      var el = document.getElementById(FIELD_IDS[k] || '');
      if (el && el.classList) { el.classList.add('is-invalid'); if (!el.__invOff) { el.__invOff = true; el.addEventListener('input', function () { el.classList.remove('is-invalid'); }); } }
    });
  }
  /* a save went through: no box keeps its red frame from an earlier failed save */
  function clearInvalid() {
    if (typeof document === 'undefined') return;
    Object.keys(FIELD_IDS).forEach(function (k) { var el = document.getElementById(FIELD_IDS[k]); if (el && el.classList) el.classList.remove('is-invalid'); });
  }
  /* explicit "Save Profile" */
  MS.saveProfile = function () {
    if (!_adminCan()) { tell('Only an admin can change the company profile.', 'warning'); return Promise.resolve(false); }
    ['poPrefix', 'quotePrefx'].forEach(function (k) { if (typeof CO[k] === 'string') CO[k] = CO[k].trim(); });
    var badPfx = ['poPrefix', 'quotePrefx'].filter(function (k) { return !MS.prefixOk(CO[k]); })[0];
    if (badPfx) { tell('A number prefix is 1 to 8 letters or digits, with a hyphen only inside (for example Q or MS-A).', 'warning'); return Promise.resolve(false); }
    CO.gstin = String(CO.gstin || '').trim().toUpperCase(); CO.pan = String(CO.pan || '').trim().toUpperCase();
    /* a wrong phone number or PIN is refused here with the box marked red, like a wrong GSTIN at the server; nothing is sent */
    var bad = {}, why = [];
    var ph = String(CO.phone || '').trim(), pn = String(CO.pin || '').trim();
    if (ph && !SU.checkPhone(ph)) { bad.phone = 1; why.push('Phone should have 10 to 13 digits.'); }
    if (pn && !/^\d{6}$/.test(pn)) { bad.pin = 1; why.push('PIN code should be 6 digits.'); }
    if (why.length) { markFields({ fields: bad }); tell('Fix the red boxes. Nothing was saved. ' + why.join(' '), 'warning'); return Promise.resolve(false); }
    MS.profileStatus('Saving…');
    return Store.guard('save-profile', function () { return MS.saveSettings(); }).then(function (r) {
      if (r.ok) {
        clearInvalid();
        writeUi();
        var hprev = document.getElementById('co-hdr-preview'); if (hprev && typeof coHeaderPreview === 'function') hprev.innerHTML = coHeaderPreview();      /* REVIEW triaged: coHeaderPreview() escapes every company field */
        MS.profileStatus(r.saved ? 'Saved' : 'Nothing changed');
        if (typeof _coUnsaved !== 'undefined') _coUnsaved = false;
        tell(r.saved ? 'Company Profile saved' : 'Nothing to save: the profile is already up to date.', r.saved ? 'success' : 'info');
        return true;
      }
      markFields(r.error); fail(r.error, {});
      MS.profileStatus('Not saved');
      return false;
    }, function (e) { fail(e); return false; });
  };
  MS.profileStatus = function (text) {
    if (typeof document === 'undefined') return;
    var el = document.getElementById('co-save-status'); if (!el) return;
    el.textContent = text; var good = /^Saved|^Loaded|^Nothing/.test(text);
    if (el.classList) { el.classList.toggle('text-success', good); el.classList.toggle('text-primary', !good); el.classList.remove('tx-m'); }
  };
  /* persistCO() in server mode: the browser-only preferences are written at once; on the Settings page the GST rate goes to the server (debounced by the caller) */
  MS.persistCO = function () {
    var ok = writeUi();
    MS.settingsAnswer = null;                       // resolves true / false when the server has answered (Settings status text)
    if (typeof PAGE === 'string' && PAGE === 'settings' && _adminCan() && ST.settings) {
      MS.settingsAnswer = MS.saveSettings().then(function (r) {
        if (r.ok) return true;
        markFields(r.error);
        if (r.error && r.error.kind === 'network') tell('Not saved: the server cannot be reached. Check the internet, then change the setting again.', 'error');      /* this page has no Save button */
        else fail(r.error);
        return false;
      });
    }
    return ok;
  };

  /* extra cards of the Company Profile page that only exist on the server (documents, limits, tax identity); markup from pFld() and constants */
  MS.profileExtras = function () {
    function fld(label, id, val, handler, ph) { return Safe.raw(pFld(label, id, val, handler, ph)); }       /* REVIEW triaged: pFld() escapes every value; the label is a constant */
    var gst = Safe.raw('<label class="flex ic g2"><input type="checkbox" class="form-check-input" id="co-gst-on"' + (CO.gstDefaultOn ? ' checked' : '') + ' onchange="syncCOFromForm()"> <span>GST is ticked by default on new quotes</span></label>');   /* constants only */
    /* State is a known set: the same list the customer form uses. A stored value that is not in the list stays selectable, so saving never loses it. */
    function stateFld() {
      var list = typeof ML === 'object' && ML && ML.indiaStates;
      if (!list) return fld('State', 'co-state', CO.state, 'CO.state=this.value', 'e.g. Gujarat');
      var v = String(CO.state || ''), opts = v && list.indexOf(v) < 0 ? [v].concat(list) : list;
      return Safe.raw('<div><label class="form-label" for="co-state">State</label><select id="co-state" onchange="syncCOFromForm()"><option value="">Select state...</option>' +
        opts.map(function (s) { return '<option value="' + Safe.esc(s) + '"' + (s === v ? ' selected' : '') + '>' + Safe.esc(s) + '</option>'; }).join('') + '</select></div>');
    }
    return Safe.html`<div class="o_card o_card_flush"><div class="card-hdr"><div class="card-hdr-title">Documents, limits and tax identity</div></div><div class="card-body flex col g3">
      <div class="gr2 g2">${fld('Product order prefix', 'co-popfx', CO.poPrefix, 'CO.poPrefix=this.value', 'PO')}${fld('Discount limit for users %', 'co-maxdisc', CO.maxDiscountPctUser, 'syncCOFromForm()', 'e.g. 10')}</div>
      ${gst}
      <div class="gr2 g2">${fld('PAN', 'co-pan', CO.pan, 'CO.pan=this.value', 'e.g. AAAAA0000A')}${stateFld()}</div>
      ${fld('PIN code', 'co-pin', CO.pin, 'CO.pin=this.value', 'e.g. 380001')}
      </div></div>`;
  };

  /* ── loader: after login and after every company switch ─────────── */
  function applyAll(d) {
    ST.units = listFrom(d.units); ST.cats = listFrom(d.cats); ST.groups = listFrom(d.groups);
    DB.units = ST.units.map(function (r) { return r.name; });
    DB.product_cats = ST.cats.map(function (r) { return r.name; });
    DB.bomGroups = ST.groups.map(function (r) { return r.name; });
    DB.brands = d.brands.map(function (r) { return brandFrom(r); });
    DB.products = d.products.map(function (r) { return productFrom(r); });
    DB.boms = d.tpls.map(function (r) { return templateFrom(r); });
    DB.pricelists = d.pls.map(function (r) { return pricelistFrom(r); });
    if (costRole()) { DB.prices = pricesFromCells(d.prices); DB.sellPrices = {}; }
    else { DB.prices = {}; DB.sellPrices = sellFromCells(d.prices); }
    ST.hasImages = Array.isArray(d.images);                              /* false: the image SQL is not applied, the dialog hides the field */
    if (ST.hasImages) {
      var withImage = Object.create(null);
      d.images.forEach(function (r) { withImage[sid(r.id)] = r.v; });
      DB.boms.forEach(function (b) { if (withImage[b.id]) b.img = imageUrl(b.id, withImage[b.id]); });
    }
    /* the key is missing on every template while the database update is not applied; with no template yet it cannot be told, so the fields show */
    ST.hasAttrs = !d.tpls.length || d.tpls.some(function (r) { return isObj(r.attrs); });
    var sp = d.specs;                                                    /* BOM specification fields: 'setup' = their SQL is not applied (defaults, read only) */
    ST.specState = !sp ? 'error' : sp.available === false ? 'setup' : 'ok';
    ST.specV = (sp && sp.updated_at) || '';
    DB.specFields = sp && Array.isArray(sp.fields) ? clone(sp.fields) : [];
    if (typeof specApply === 'function') specApply();
    ST.hasKits = Array.isArray(d.kits);
    DB.kits = ST.hasKits ? d.kits.map(function (r) { return Object.assign({}, r, { _v: r.updated_at }); }) : [];
    ST.hasModels = Array.isArray(d.models);
    if (ST.hasModels) modelsInto(d.prices, d.models);
    ST.settings = clone(d.settings); ST.settingsCid = String(Store.session.activeCompanyId);
    if (Store.boot) Store.boot.settings = clone(d.settings);
    if (typeof _persistSeq === 'number') _persistSeq++;
  }
  MS.load = function () {
    if (!on()) return Promise.resolve();
    var seq = ++ST.loadSeq, cid = Store.session && Store.session.activeCompanyId;
    var cost = costRole();
    return Promise.all([
      Store.list('units'), Store.list('categories'), Store.list('bomGroups'), Store.list('brands'), Store.list('products'), Store.list('bomTemplates'), Store.list('pricelists'),
      Store.get('settings'), cost ? Store.list('prices') : Store.list('sellPrices'),
      cost ? Store.list('priceModels', undefined, { quiet: true }).then(function (m) { return m.rows; }, function () { return null; }) : null,      /* null: not there yet, the screens hide it */
      Store.list('kits', undefined, { quiet: true }).then(function (m) { return m.rows; }, function () { return null; }),                         /* the same for kits */
      Store.list('bomImages', undefined, { quiet: true }).then(function (m) { return m.rows; }, function () { return null; }),                   /* and for BOM cover images */
      Store.get('specFields', null, { quiet: true }).then(function (x) { return x; }, function () { return null; })
    ]).then(function (r) {
      if (seq !== ST.loadSeq || String(Store.session && Store.session.activeCompanyId) !== String(cid)) return;      /* a newer load or a company switch overtook this one */
      applyAll({ units: r[0].rows, cats: r[1].rows, groups: r[2].rows, brands: r[3].rows, products: r[4].rows, tpls: r[5].rows, pls: r[6].rows, settings: r[7], prices: r[8].rows, models: r[9], kits: r[10], images: r[11], specs: r[12] });
      fillCO(ST.settings); loadUi();
      ST.loaded = (ST.loaded || 0) + 1;                                  /* tests and the screens can tell that a load finished */
      return MS.loadLogo();
    }, function (e) {
      if (seq !== ST.loadSeq) return;                                     /* a load that a newer one replaced (company switch) may fail without noise */
      throw e;
    });
  };
  MS.wipe = function () { ST.units = []; ST.cats = []; ST.groups = []; ST.settings = null; ST.settingsCid = null; ST.specState = 'error'; ST.specV = ''; DB.specFields = []; if (typeof specApply === 'function') specApply(); ST.loadSeq++; };      /* sign-out */
  MS.reload = function () { return MS.load().then(function () { rerender(); }, function (e) { fail(e); }); };

  /* ═══════════════════════════════════════════════════════════════════
     writes. Every function returns a promise that resolves true (done) or false (refused; the error is already shown).
  ═══════════════════════════════════════════════════════════════════ */

  /* ── BOM specification fields: the whole list in one save, refused when somebody else saved in between ── */
  MS.specState = function () { return ST.specState || 'error'; };
  MS.saveSpecs = function (list, inForm) {
    return guarded('spec-fields', function () {
      return Store.save('specFields', { fields: list, _v: ST.specV || undefined }, { quiet: true }).then(function (row) {
        DB.specFields = row.fields; ST.specV = row.updated_at || ''; ST.specState = 'ok';
        if (typeof specApply === 'function') specApply();
        return true;
      });
    }, { form: !!inForm });
  };

  /* ── brands ─────────────────────────────────────────────────────── */
  function brandBody(field, nv) { return field === 'n' ? { name: nv } : field === 'cat' ? { category: nv } : field === 'note' ? { note: nv } : field === 'on' ? { is_active: !!nv } : null; }
  MS.brandEdit = function (id, field, nv, el) {
    var b = find(DB.brands, id); if (!b) return Promise.resolve(false);
    var body = brandBody(field, nv);
    if (!body) return Promise.resolve(false);
    return guarded('brand:' + id, function () {
      return Store.save('brands', Object.assign({ id: b.id, _v: b._v }, body), { quiet: true }).then(function (row) { brandFrom(row, b); return true; });
    }).then(function (ok) { if (!ok && typeof _revertInput === 'function') _revertInput(el, field, b); return ok; });
  };
  /* the same save without the toast: resolves the brand, rejects with the Store error (the bulk change of js/bulk.js reports the reason itself) */
  MS.brandEditQuiet = function (id, field, nv) {
    var b = find(DB.brands, id), body = brandBody(field, nv);
    if (!b || !body) return Promise.reject(new Error('This brand is no longer in the list.'));
    return Store.guard('brand:' + id, function () {
      return Store.save('brands', Object.assign({ id: b.id, _v: b._v }, body), { quiet: true }).then(function (row) { brandFrom(row, b); return b; });
    });
  };
  MS.addBrand = function (v) {
    return guarded('add-brand', function () {
      return Store.save('brands', { name: v.n, category: v.cat, note: v.note, is_active: true }, { quiet: true }).then(function (row) { DB.brands.push(brandFrom(row)); return true; });
    }, { form: true });
  };
  /* delete: the SERVER decides (409 "used ... deactivate it instead" with the counts). Its prices go with it, only its own. */
  MS.delBrand = function (id) {
    var b = find(DB.brands, id); if (!b) return Promise.resolve({ ok: false });
    return deleteWith('brands', b, function () {
      DB.brands = DB.brands.filter(function (x) { return x !== b; });
      var pre = id + '_';
      Object.keys(DB.prices).forEach(function (k) { if (k.indexOf(pre) === 0) delete DB.prices[k]; });
      DB.pricelists.forEach(function (pl) { Object.keys(pl.prices || {}).forEach(function (k) { if (k.indexOf(pre) === 0) delete pl.prices[k]; }); });
    });
  };
  /* resolves { ok } or { ok:false, inUse:true, message } for a 409 that means "used" */
  function deleteWith(entity, rec, drop) {
    return Store.guard('del:' + entity + ':' + rec.id, function () {
      return Store.remove(entity, rec.id, { quiet: true }).then(function () { drop(); return { ok: true }; });
    }).then(function (r) { return r; }, function (e) {
      if (e && e.status === 409 && e.kind !== 'stale' && e.kind !== 'company') return { ok: false, inUse: true, message: e.message };
      fail(e); return { ok: false };
    });
  }
  MS.deleteWith = deleteWith;

  /* ── categories / units / groups (lists of names) ───────────────── */
  var LISTS = {
    cat:   { entity: 'categories', st: 'cats',   db: 'product_cats', label: 'Category' },
    unit:  { entity: 'units',      st: 'units',  db: 'units',        label: 'Unit' },
    group: { entity: 'bomGroups',  st: 'groups', db: 'bomGroups',    label: 'Group' }
  };
  function syncList(kind) { var L = LISTS[kind]; DB[L.db] = ST[L.st].map(function (r) { return r.name; }); }
  MS.addListItem = function (kind, name) {
    var L = LISTS[kind];
    return guarded('add-' + kind, function () {
      return Store.save(L.entity, { name: name, sort_order: ST[L.st].length + 1 }, { quiet: true }).then(function (row) {
        ST[L.st].push(listFrom([row])[0]); syncList(kind); return true;
      });
    }, { form: true });
  };
  /* make sure a name exists on the server (a category typed in "Add product", the group "Custom" for a saved template); resolves the row or null */
  MS.ensureListItem = function (kind, name) {
    var L = LISTS[kind], have = byNameCI(ST[L.st], name);
    if (have) return Promise.resolve(have);
    return Store.save(L.entity, { name: name, sort_order: ST[L.st].length + 1 }, { quiet: true }).then(function (row) {
      var r = listFrom([row])[0]; ST[L.st].push(r); syncList(kind); return r;
    });
  };
  MS.renameListItem = function (kind, oldName, newName, el) {
    var L = LISTS[kind], row = byNameCI(ST[L.st], oldName);
    if (!row) return Promise.resolve(false);
    return guarded('ren-' + kind + ':' + row.id, function () {
      return Store.save(L.entity, { id: row.id, _v: row._v, name: newName }, { quiet: true }).then(function (r) {
        var was = row.name; row.name = r.name; row._v = r.updated_at; syncList(kind);
        if (kind === 'cat') DB.products.forEach(function (p) { if (p.cat === was) p.cat = row.name; });
        if (kind === 'unit') DB.products.forEach(function (p) { if (p.unit === was) p.unit = row.name; });
        if (kind === 'group') DB.boms.forEach(function (t) { if (t.cat === was) t.cat = row.name; });
        return true;
      });
    }).then(function (ok) { if (!ok && el) el.value = oldName; return ok; });
  };
  MS.delListItem = function (kind, name) {
    var L = LISTS[kind], row = byNameCI(ST[L.st], name);
    if (!row) return Promise.resolve({ ok: false });
    return deleteWith(L.entity, row, function () { ST[L.st] = ST[L.st].filter(function (x) { return x !== row; }); syncList(kind); });
  };
  /* delete a category that products still use: move them first, then delete (not atomic: the result says what was done) */
  MS.moveAndDeleteCat = function (name, to) {
    var from = byNameCI(ST.cats, name), dest = byNameCI(ST.cats, to);
    if (!from || !dest) return Promise.resolve({ ok: false });
    var moved = DB.products.filter(function (p) { return p.cat === name; }), done = 0;
    return Store.guard('move-cat', function () {
      var chain = Promise.resolve();
      moved.forEach(function (p) {
        chain = chain.then(function () {
          return Store.save('products', { id: p.id, _v: p._v, category_id: nid(dest.id) }, { quiet: true }).then(function (row) { productFrom(row, p); done++; });
        });
      });
      return chain.then(function () { return Store.remove('categories', from.id, { quiet: true }); }).then(function () {
        ST.cats = ST.cats.filter(function (x) { return x !== from; }); syncList('cat'); return { ok: true, moved: done };
      });
    }).then(function (r) { return r; }, function (e) {
      fail(e);
      if (done) tell(done + ' of ' + moved.length + ' products were moved to ' + to + ' before the error. The category was not deleted.', 'warning');
      return { ok: false, moved: done };
    });
  };
  MS.moveGroupAndDelete = function (name, to) {
    var from = byNameCI(ST.groups, name), dest = to ? byNameCI(ST.groups, to) : null;
    if (!from) return Promise.resolve({ ok: false });
    var moved = DB.boms.filter(function (t) { return t.cat === name; }), done = 0;
    return Store.guard('move-group', function () {
      var chain = Promise.resolve();
      moved.forEach(function (t) {
        chain = chain.then(function () {
          return MS.saveTemplateRaw(t, { n: t.n, cat: dest ? dest.name : '', specs: t.specs, tags: t.tags, items: t.items }).then(function () { done++; });
        });
      });
      return chain.then(function () { return Store.remove('bomGroups', from.id, { quiet: true }); }).then(function () {
        ST.groups = ST.groups.filter(function (x) { return x !== from; }); syncList('group'); return { ok: true, moved: done };
      });
    }).then(function (r) { return r; }, function (e) {
      fail(e);
      if (done) tell(done + ' of ' + moved.length + ' templates were moved before the error. The group was not deleted.', 'warning');
      return { ok: false, moved: done };
    });
  };

  /* ── products ───────────────────────────────────────────────────── */
  function productBody(p) {
    var cat = p.cat ? byNameCI(ST.cats, p.cat) : null, unit = p.unit ? byNameCI(ST.units, p.unit) : null;
    return { name: p.n, category_id: cat ? nid(cat.id) : null, unit_id: unit ? nid(unit.id) : null, spec: p.spec || '', size: p.size || '' };
  }
  function prodEditWork(p, field, nv, newCat) {
    var pre = (field === 'cat' && newCat) ? MS.ensureListItem('cat', nv) : Promise.resolve(null);
    return pre.then(function () {
      var body = {};
      if (field === 'n') body.name = nv;
      else if (field === 'spec') body.spec = nv;
      else if (field === 'size') body.size = nv;
      else if (field === 'on') body.is_active = !!nv;
      else if (field === 'cat') { var c = byNameCI(ST.cats, nv); body.category_id = c ? nid(c.id) : null; }
      else if (field === 'unit') { var u = byNameCI(ST.units, nv); body.unit_id = u ? nid(u.id) : null; }
      return Store.save('products', Object.assign({ id: p.id, _v: p._v }, body), { quiet: true });
    }).then(function (row) { productFrom(row, p); return true; });
  }
  MS.prodEdit = function (id, field, nv, el, newCat) {
    var p = find(DB.products, id); if (!p) return Promise.resolve(false);
    return guarded('prod:' + id, function () { return prodEditWork(p, field, nv, newCat); }).then(function (ok) { if (!ok && typeof _revertInput === 'function') _revertInput(el, field, p); return ok; });
  };
  /* the same save without the toast: resolves true, rejects with the Store error (the bulk change of js/bulk.js reports the reason itself) */
  MS.prodEditQuiet = function (id, field, nv) {
    var p = find(DB.products, id);
    if (!p) return Promise.reject(new Error('This product is no longer in the list.'));
    return Store.guard('prod:' + id, function () { return prodEditWork(p, field, nv, false); });
  };
  /* change one field of a template (the group, the active flag) with the same save as the template window: the lines are sent as they are in the cache.
     Resolves the template, rejects with the Store error (the bulk change of js/bulk.js reports the reason itself). patch = {cat} or {_active} */
  MS.templateEditQuiet = function (id, patch) {
    var t = find(DB.boms, id);
    if (!t) return Promise.reject(new Error('This template is no longer in the list.'));
    return Store.guard('tmpl:' + id, function () {
      var v = Object.assign({ n: t.n, cat: t.cat, specs: t.specs, tags: t.tags, items: t.items, _active: t._active }, patch);
      return (patch.cat ? MS.ensureListItem('group', patch.cat) : Promise.resolve(null)).then(function () { return MS.saveTemplateRaw(t, v); });
    });
  };
  /* create or update a product (+ its brand prices). v = {n, cat, spec, size, unit}; prices = [[brandId, number|null]] */
  MS.saveProduct = function (p, v, prices) {
    var created = null, stage = 'product';
    return Store.guard('save-product', function () {
      return (v.cat ? MS.ensureListItem('cat', v.cat) : Promise.resolve(null)).then(function () {
        var body = productBody({ n: v.n, cat: v.cat, unit: v.unit, spec: v.spec, size: v.size });
        if (p) return Store.save('products', Object.assign({ id: p.id, _v: p._v }, body), { quiet: true });
        body.is_active = true;
        return Store.save('products', body, { quiet: true });
      }).then(function (row) {
        if (p) productFrom(row, p); else { created = productFrom(row); DB.products.push(created); }
        stage = 'prices';
        var rec = p || created, ops = [];
        (prices || []).forEach(function (pr) { if (pr[1] === null || pr[1] === 0) { if (p) ops.push({ bid: pr[0], pid: rec.id, v: null }); } else ops.push({ bid: pr[0], pid: rec.id, v: r2(pr[1]) }); });
        if (MS.hasModels() && prices && prices.rows) {
          var rows = p ? prices.rows : prices.rows.filter(function (r) { return r.v !== null && r.v !== 0; });
          return rows.length ? MS.saveRows(rec.id, rows) : true;
        }
        return ops.length ? MS.setCells(ops).then(function (r) { if (!r.ok) throw r.error; return true; }) : true;
      });
    }).then(function () { return { ok: true, id: (p || created || {}).id }; }, function (e) {
      fail(e, { form: stage === 'product' });
      return { ok: false, savedProduct: stage === 'prices', error: e };
    });
  };
  MS.delProduct = function (id) {
    var p = find(DB.products, id); if (!p) return Promise.resolve({ ok: false });
    return deleteWith('products', p, function () {
      DB.products = DB.products.filter(function (x) { return x !== p; });
      var suf = '_' + id;
      Object.keys(DB.prices).forEach(function (k) { if (k.slice(-suf.length) === suf) delete DB.prices[k]; });
      DB.pricelists.forEach(function (pl) { Object.keys(pl.prices || {}).forEach(function (k) { if (k.slice(-suf.length) === suf) delete pl.prices[k]; }); });
    });
  };

  /* ── the price matrix ───────────────────────────────────────────── */
  /* ops = [{bid, pid, v}] v = number (set) or null (clear). Chunks of 1000 (the API limit), each one a single database transaction.
     Resolves { ok, applied, total, error }: on a failure the chunks before it ARE saved (applied says how many cells), the rest is not. */
  MS.setCells = function (ops) {
    var last = Object.create(null), list = [];
    ops.forEach(function (o) { var k = sid(o.bid) + '_' + sid(o.pid); if (last[k] === undefined) list.push(k); last[k] = o; });
    var uniq = list.map(function (k) { return last[k]; }), applied = 0, chain = Promise.resolve();
    for (let i = 0; i < uniq.length; i += 1000) {
      (function (chunk) {
        chain = chain.then(function () {
          return Store.save('prices', { cells: chunk.map(function (o) { return { brand_id: nid(o.bid), product_id: nid(o.pid), unit_cost: o.v === null ? null : r2(o.v) }; }) }, { quiet: true }).then(function () {
            chunk.forEach(function (o) { var k = sid(o.bid) + '_' + sid(o.pid); if (o.v === null || o.v === 0) delete DB.prices[k]; else DB.prices[k] = r2(o.v); });
            applied += chunk.length;
          });
        });
      })(uniq.slice(i, i + 1000));
    }
    return chain.then(function () { return { ok: true, applied: applied, total: uniq.length }; }, function (e) { return { ok: false, applied: applied, total: uniq.length, error: e }; });
  };
  /* convenience for the screens: apply, show the error, resolve true / false */
  MS.savePrices = function (ops, what) {
    return MS.setCells(ops).then(function (r) {
      if (r.ok) return true;
      fail(r.error);
      if (r.applied) tell(r.applied + ' of ' + r.total + ' ' + (what || 'prices') + ' were saved before the error; the rest were not.', 'warning');
      return false;
    });
  };

  /* ── BOM templates ──────────────────────────────────────────────── */
  function templateBody(v) {
    var grp = v.cat ? byNameCI(ST.groups, v.cat) : null, cost = costRole();
    var body = {
      name: v.n, group_id: grp ? nid(grp.id) : null, specs: v.specs || '', tags: (v.tags || []).slice(), is_active: v._active !== false,
      items: (v.items || []).map(function (it) {
        var o = { product_id: nid(it.pid), brand_id: nid(it.bid), qty: Math.round((+it.qty || 0) * 1000) / 1000 };
        if (it.note) o.note = it.note;
        if (it.variant) o.variant = it.variant;
        if (cost) {
          if (it.rate !== undefined && it.rate !== null && +it.rate > 0) { o.rate_override = r2(+it.rate); o.fixed_rate = it.fixedRate === true; }
          if (it.mr !== undefined && it.mr !== null) o.markup_pct = +it.mr;
        }
        return o;
      })
    };
    /* absent: the server keeps what it has (PUT) or stores none (POST) */
    if (v.attrs !== undefined && ST.hasAttrs !== false) body.attrs = Object.assign({}, v.attrs);
    return body;
  }
  MS.templateBody = templateBody;
  /* create (t = null) or replace (PUT with the lock) one template. Resolves the cache record or throws. v = {n, cat, specs, tags, items, _active?} */
  MS.saveTemplateRaw = function (t, v) {
    var rec = t || {};
    var body = templateBody(Object.assign({ _active: t ? t._active : true }, v));
    var payload = Object.assign({}, body);
    if (t) { payload.id = t.id; payload._v = t._v; }
    return Store.save('bomTemplates', payload, { quiet: true }).then(function (r) {
      rec.id = sid(r.id !== undefined ? r.id : (t && t.id)); rec._v = r.updated_at;
      rec.n = v.n; rec.cat = v.cat || ''; rec.specs = v.specs || ''; rec.tags = (v.tags || []).slice(); rec.items = v.items; rec.custom = t ? t.custom : !!v.custom; rec._active = body.is_active;
      if (body.attrs) rec.attrs = body.attrs;
      return rec;
    });
  };
  MS.saveTemplate = function (t, v) {
    return Store.guard('save-template', function () {
      return (v.cat ? MS.ensureListItem('group', v.cat) : Promise.resolve(null)).then(function () {
        return MS.saveTemplateRaw(t, v);
      }).then(function (rec) {
        if (!t && DB.boms.indexOf(rec) < 0) DB.boms.push(rec);
        if (!v.image) return true;
        /* the BOM IS saved at this point: a failed picture is reported, and the save still counts (a second Save of a new BOM would hit its own name) */
        return MS.saveImage(rec, v.image).then(function () { return true; }, function (e) { tell('The BOM was saved, but its cover image was not: ' + MS.errText(e), 'error'); return true; });
      });
    }).then(function (ok) { return ok; }, function (e) { fail(e, { form: true }); return false; });
  };
  MS.delTemplate = function (id) {
    var t = find(DB.boms, id); if (!t) return Promise.resolve(false);
    return guarded('del-template:' + id, function () {
      return Store.remove('bomTemplates', t.id, { quiet: true }).then(function () { DB.boms = DB.boms.filter(function (x) { return x !== t; }); return true; });
    });
  };

  /* ── pricelists ─────────────────────────────────────────────────── */
  function plBody(v) {
    var cat = v.cat ? byNameCI(ST.cats, v.cat) : null;
    var b = { name: v.name, kind: v.type || 'Standard', notes: v.notes || '', valid_from: v.validFrom || null, valid_to: v.validTo || null };
    if (cat) b.category_id = nid(cat.id);
    if (v.archived !== undefined) b.is_active = !v.archived;
    return b;
  }
  /* make the prices of one pricelist known (cost roles). Resolves the cache record. */
  MS.plEnsure = function (id) {
    var pl = find(DB.pricelists, id);
    if (!pl) return Promise.resolve(null);
    if (pl._loaded) return Promise.resolve(pl);
    return Store.get('pricelists', pl.id).then(function (row) {
      pl._loaded = true; pl.prices = pricesFromCells(row.prices); pl.priceCount = Object.keys(pl.prices).length;
      pricelistFrom(row, pl);
      return pl;
    });
  };
  MS.plReady = function (id) { var pl = find(DB.pricelists, id); return !pl || !!pl._loaded; };
  MS.plWith = function (id, fn) {
    return MS.plEnsure(id).then(function () { fn(); }, function (e) { fail(e); });
  };
  /* "Save current prices": the SERVER copies its own matrix into the new list in one go */
  MS.savePricelist = function (v) {
    return guarded('save-pricelist', function () {
      return Store.save('pricelists', Object.assign(plBody(v), { copy_from_matrix: true }), { quiet: true }).then(function (row) {
        var pl = pricelistFrom(row); pl.priceCount = row.price_count === undefined ? Object.keys(DB.prices).length : Number(row.price_count) || 0;
        DB.pricelists.push(pl); return pl;
      });
    }, { form: true });
  };
  MS.editPricelist = function (pl, v) {
    return guarded('edit-pricelist:' + pl.id, function () {
      return Store.save('pricelists', Object.assign({ id: pl.id, _v: pl._v }, plBody(v)), { quiet: true }).then(function (row) { pricelistFrom(row, pl); return true; });
    }, { form: true });
  };
  MS.deletePricelist = function (pl) {
    return deleteWith('pricelists', pl, function () { DB.pricelists = DB.pricelists.filter(function (x) { return x !== pl; }); });
  };
  /* apply a pricelist's prices to the matrix: the server first copies the CURRENT matrix into an archived backup list, then the prices are written */
  MS.applyPricelist = function (pl, apply, backupName) {
    backupName = String(backupName).replace(/[<>"]/g, "'");              /* a list name may not hold < > " (database rule) */
    return Store.guard('apply-pricelist', function () {
      return Store.save('pricelists', { name: backupName, kind: 'Standard', notes: 'Automatic backup', is_active: false, copy_from_matrix: true }, { quiet: true }).then(function (row) {
        var bk = pricelistFrom(row); bk.priceCount = row.price_count === undefined ? Object.keys(DB.prices).length : Number(row.price_count) || 0; DB.pricelists.push(bk);
        var ops = Object.keys(apply).map(function (k) { var pk = SU.parsePriceKey(k, DB.brands.map(function (b) { return b.id; }), DB.products.map(function (p) { return p.id; })); return { bid: pk.bid, pid: pk.pid, v: apply[k] }; });
        return MS.setCells(ops).then(function (r) { return { r: r, backup: bk }; });
      });
    }).then(function (x) { return x; }, function (e) { fail(e, { form: true }); return null; });
  };
  /* customers of a pricelist (replaces the list; a customer moves off any other list). Used by js/customers.js. */
  MS.assignPricelist = function (plId, customerIds) {
    var pl = find(DB.pricelists, plId); if (!pl) return Promise.resolve(false);
    return guarded('assign-pricelist:' + plId, function () {
      return Store.action('pricelists', pl.id, 'assignments', { customer_ids: customerIds.map(nid) }, { method: 'PUT', quiet: true }).then(function (r) {
        var ids = ((r && r.customer_ids) || []).map(sid);
        DB.pricelists.forEach(function (o) {
          if (o === pl) { o.customer_ids = ids.slice(); if (ids.length) o.assignedTo = ids[0]; else delete o.assignedTo; }
          else { o.customer_ids = (o.customer_ids || []).filter(function (c) { return ids.indexOf(c) < 0; }); if (o.customer_ids.length) o.assignedTo = o.customer_ids[0]; else delete o.assignedTo; }
        });
        return true;
      });
    });
  };

  /* ── CSV import (Settings > Data): validated by js/store-utils.js first, then written to the server ── */
  /* next = the whole new masters state the import built (local shapes, temporary ids for new records). The plan below turns it into server calls.
     All-or-nothing in the sense that nothing is sent unless the file was valid; if the SERVER refuses a call, sending stops there and the report
     lists what was already written. Resolves { ok, steps: [..], error }. */
  MS.applyCsv = function (kind, next) {
    var steps = [], tmp = { brands: Object.create(null), products: Object.create(null) };
    function note(n, what) { if (n) steps.push(n + ' ' + what); }
    /* the server refuses < > and " in names: check the whole file BEFORE the first write, so nothing is left half-imported */
    var bad = [].concat((next.brands || []).map(function (b) { return [b.n, b.note]; }),
        (next.products || []).map(function (x) { return [x.n, x.spec, x.size, x.unit, x.cat]; }),
        (next.boms || []).map(function (t) { return [t.n]; })).filter(function (a) { return /[<>"]/.test(a.join('')); });
    if (bad.length) return Promise.resolve({ ok: false, steps: [], error: bad.length + ' name(s) contain < > or " which the server does not accept (first: ' + String(bad[0][0]).slice(0, 40) + '). Nothing was written. Change them in the file and import again.' });
    var sendCount = { units: 0, cats: 0, groups: 0, brands: 0, products: 0, cells: 0, tpls: 0 };
    return Store.guard('csv-import', function () {
      var chain = Promise.resolve();
      function then(fn) { chain = chain.then(fn); }
      function newNames(have, want) { return (want || []).filter(function (n) { return !byNameCI(have.map(function (x) { return x; }), n); }); }
      /* lists first */
      newNames(ST.units, next.units).forEach(function (n) { then(function () { return MS.ensureListItem('unit', n).then(function () { sendCount.units++; }); }); });
      newNames(ST.cats, next.product_cats).forEach(function (n) { then(function () { return MS.ensureListItem('cat', n).then(function () { sendCount.cats++; }); }); });
      newNames(ST.groups, next.bomGroups).forEach(function (n) { then(function () { return MS.ensureListItem('group', n).then(function () { sendCount.groups++; }); }); });
      /* brands */
      (next.brands || []).forEach(function (nb) {
        var ex = find(DB.brands, nb.id);
        if (ex) {
          if (ex.n === nb.n && ex.cat === (nb.cat || '') && ex.note === (nb.note || '') && (ex.on ? 1 : 0) === (nb.on ? 1 : 0)) return;
          then(function () { return Store.save('brands', { id: ex.id, _v: ex._v, name: nb.n, category: nb.cat || '', note: nb.note || '', is_active: !!nb.on }, { quiet: true }).then(function (row) { brandFrom(row, ex); sendCount.brands++; }); });
        } else {
          then(function () { return Store.save('brands', { name: nb.n, category: nb.cat || '', note: nb.note || '', is_active: !!nb.on }, { quiet: true }).then(function (row) { var c = brandFrom(row); DB.brands.push(c); tmp.brands[nb.id] = c.id; sendCount.brands++; }); });
        }
      });
      /* products */
      (next.products || []).forEach(function (np) {
        var ex = find(DB.products, np.id);
        var active = np.on === undefined ? true : np.on !== 0 && !!np.on;
        if (ex) {
          if (ex.n === np.n && ex.cat === (np.cat || '') && ex.unit === (np.unit || '') && (ex.spec || '') === (np.spec || '') && (ex.size || '') === (np.size || '') && (ex.on !== 0) === active) return;
          then(function () {                                  /* the category / unit ids are read when the call is made: the lists above were created before */
            return Store.save('products', Object.assign({ id: ex.id, _v: ex._v }, productBody({ n: np.n, cat: np.cat, unit: np.unit, spec: np.spec, size: np.size }), { is_active: active }), { quiet: true })
              .then(function (row) { productFrom(row, ex); sendCount.products++; });
          });
        } else {
          then(function () {
            return Store.save('products', Object.assign(productBody({ n: np.n, cat: np.cat, unit: np.unit, spec: np.spec, size: np.size }), { is_active: active }), { quiet: true })
              .then(function (row) { var c = productFrom(row); DB.products.push(c); tmp.products[np.id] = c.id; sendCount.products++; });
          });
        }
      });
      /* prices: one batch per 1000 cells */
      then(function () {
        var bIds = (next.brands || []).map(function (b) { return b.id; }), pIds = (next.products || []).map(function (p) { return p.id; });
        function real(table, id) { return table[id] !== undefined ? table[id] : id; }
        var want = Object.create(null);
        Object.keys(next.prices || {}).forEach(function (k) {
          var pk = SU.parsePriceKey(k, bIds, pIds);
          if (!pk || pk.orphan) return;
          want[SU.priceKey(real(tmp.brands, pk.bid), real(tmp.products, pk.pid))] = next.prices[k];
        });
        var ops = [];
        Object.keys(want).forEach(function (k) { if (DB.prices[k] !== want[k]) { var i = k.indexOf('_'); ops.push({ bid: k.slice(0, i), pid: k.slice(i + 1), v: want[k] }); } });
        Object.keys(DB.prices).forEach(function (k) { if (want[k] === undefined && kind === 'prices') { var i = k.indexOf('_'); ops.push({ bid: k.slice(0, i), pid: k.slice(i + 1), v: null }); } });
        if (!ops.length) return null;
        return MS.setCells(ops).then(function (r) { sendCount.cells += r.applied; if (!r.ok) throw r.error; });
      });
      /* templates */
      (next.boms || []).forEach(function (nt) {
        var ex = find(DB.boms, nt.id);
        var items = (nt.items || []).map(function (it) { return Object.assign({}, it, { pid: tmp.products[it.pid] !== undefined ? tmp.products[it.pid] : it.pid, bid: tmp.brands[it.bid] !== undefined ? tmp.brands[it.bid] : it.bid }); });
        var v = { n: nt.n, cat: nt.cat, specs: nt.specs || '', tags: nt.tags || [], items: items, custom: !!nt.custom };
        if (ex && JSON.stringify([ex.n, ex.cat, ex.specs || '', ex.tags || [], ex.items]) === JSON.stringify([v.n, v.cat || '', v.specs, v.tags, v.items])) return;
        then(function () {
          return (v.cat ? MS.ensureListItem('group', v.cat) : Promise.resolve()).then(function () { return MS.saveTemplateRaw(ex || null, v); }).then(function (rec) { if (!ex) DB.boms.push(rec); sendCount.tpls++; });
        });
      });
      return chain;
    }).then(function () {
      note(sendCount.units, 'unit(s)'); note(sendCount.cats, 'categor' + (sendCount.cats === 1 ? 'y' : 'ies')); note(sendCount.groups, 'group(s)'); note(sendCount.brands, 'brand(s)');
      note(sendCount.products, 'product(s)'); note(sendCount.cells, 'price cell(s)'); note(sendCount.tpls, 'template(s)');
      return { ok: true, steps: steps };
    }, function (e) {
      note(sendCount.units, 'unit(s)'); note(sendCount.cats, 'categor' + (sendCount.cats === 1 ? 'y' : 'ies')); note(sendCount.groups, 'group(s)'); note(sendCount.brands, 'brand(s)');
      note(sendCount.products, 'product(s)'); note(sendCount.cells, 'price cell(s)'); note(sendCount.tpls, 'template(s)');
      return { ok: false, steps: steps, error: e };
    });
  };

  /* ── exports and wiring ─────────────────────────────────────────── */
  MS.state = ST;
  MS.on = on;
  MS.sid = sid; MS.nid = nid;
  root.MastersSrv = MS;
  if (typeof module === 'object' && module.exports) module.exports = MS;

  /* flip the entities of this job to the server (only has an effect in server mode) and register the loader. Idempotent: tests call it again after Store.reset(). */
  MS.register = function () {
    if (typeof Store === 'undefined' || !Store) return;
    Store.useServer(['brands', 'products', 'units', 'categories', 'bomGroups', 'bomTemplates', 'pricelists', 'prices', 'settings']);
    Store.registerLoader('masters', function () { return MS.load(); });
  };
  MS.register();
})(typeof window !== 'undefined' ? window : this);
