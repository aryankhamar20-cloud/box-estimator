'use strict';
/* ═══════════════════════════════════════════════════════════════════
   storage.js - persistence for the prototype (localStorage, per company)

   One key scheme, always through _ckey():
     ms_c<company>_db        whole DB object minus transient fields (JSON, _v:2)
     ms_c<company>_docs      customer document files   { customerId: { docId: dataURL } }
     ms_c<company>_co        company profile (logo is '__ref__')
     ms_c<company>_co_logo   logo data URL
     ms_c<company>_draft     estimate auto-save (owned by Sales)
   A blob that cannot be parsed (or has the wrong shape) is MOVED to <key>_corrupt_<timestamp>
   (an identical copy is reused, so there is exactly one) and the user is told; it is never
   silently overwritten.
   Two tabs: every save carries a revision (_rev). A tab whose loaded revision is no longer the
   stored one does NOT write; it shows a persistent "Reload" banner (no merge).
   Pure logic lives in js/store-utils.js (tested in tests/storage.test.js).
═══════════════════════════════════════════════════════════════════ */
var SU = window.StoreUtils;
var DEFAULT_BOM_GROUPS = ['DCDB', 'ACDB', 'ACDB+NVR', 'NVR', 'ACDB Combiner', 'Custom'];
var RECORD_COLLECTIONS = ['customers', 'quotes', 'purchases', 'pricelists', 'brands', 'products', 'boms'];
var _storageBlocked = {};      // key -> true when a corrupt blob could not be quarantined
var _recHash = {};             // collection -> id -> JSON (for updatedAt)
var _lastToast = {};
var _lastDocJson = null;
var _lastPersistOk = true;
var _loadedKey = null;         // db key the revision below belongs to
var _loadedStamp = null;       // revision of the blob this tab loaded, or last wrote
var _tabStale = false;         // another tab saved newer data: this tab must not write
var ACTIVITY_MAX = 1000;       // activity log entries kept in storage and in a backup (js/app.js log() keeps the same number)
var _persistSeq = 0;           // counts saves and loads: caches of derived numbers (dashboard price coverage) are valid for one value

function _isTransient(k) { return k === 'cats' || k.charAt(0) === '_'; }
function _oneToast(id, msg, type, ms) {
  var now = Date.now();
  if (_lastToast[id] && now - _lastToast[id] < (ms || 4000)) return;
  _lastToast[id] = now;
  toast(msg, 7000, type || 'error');
}

/* Role check for a mutating function or an export (the UI hides the buttons, this is the real guard).
   action: 'edit_masters' (admin, manager) | 'delete_masters' (admin) | 'view_cost' | 'manage_users' (admin). Fails closed. */
function _need(action, what) {
  if (typeof _userCan === 'function' && _userCan(action)) return true;
  if (typeof toast === 'function') toast(what ? what : (action === 'delete_masters' || action === 'manage_users' ? 'Only an administrator can do this.' : 'Your role cannot do this.'), 'warning');
  return false;
}

/* ONE way to change saved data (Q3-6). commit(mutateFn, undoFn): apply the change in memory, save it, and when the browser refuses
   the save (storage full, another tab newer, damaged key) put everything back with undoFn and say so. Returns true only when the
   change is saved; on false the caller keeps its dialog open and does not report success.
     mutateFn  does the change; it may throw (also undone)
     undoFn    restores exactly what mutateFn changed (use _saveFields / _restoreFields / saved array references)
     what      optional words for the message ("the brand", "the price") */
function commit(mutateFn, undoFn, what) {
  var applied = false;
  function undo() { try { if (typeof undoFn === 'function') undoFn(); } catch (e2) { console.error('undo failed:', e2); } }
  try { mutateFn(); applied = true; }
  catch (e) {
    undo();
    console.error('change failed:', e);
    if (typeof toast === 'function') toast('Not saved: ' + (what || 'the change') + ' could not be applied. Reload the page and make the change again.', 6000, 'error');
    return false;
  }
  if (persistDB()) return true;
  undo();
  if (typeof toast === 'function') toast('Not saved: ' + (what ? what + ' was' : 'the change was') + ' put back as it was. ' + (isTabStale() ? 'Reload this page first (data changed in another tab).' : 'This browser could not store it (storage full or blocked). Free up space or allow site storage, then make the change again.'), 7000, 'error');
  return false;
}
/* small helpers for the undo side: remember some fields of one record, put them back later */
function _saveFields(obj, fields) {
  var s = {};
  (fields || Object.keys(obj || {})).forEach(function (k) { s[k] = { had: Object.prototype.hasOwnProperty.call(obj, k), v: obj[k] }; });
  return s;
}
function _restoreFields(obj, saved) {
  Object.keys(saved || {}).forEach(function (k) { if (saved[k].had) obj[k] = saved[k].v; else delete obj[k]; });
}
/* one price cell: remember / put back (a missing price is "no key") */
function _savePrice(key) { return { key: key, had: Object.prototype.hasOwnProperty.call(DB.prices, key), v: DB.prices[key] }; }
function _restorePrice(sv) { if (sv.had) DB.prices[sv.key] = sv.v; else delete DB.prices[sv.key]; }

/* ── low-level read / write with visible errors ─────────────────── */
function lsWrite(key, text, what) {
  if (_storageBlocked[key]) {
    _oneToast('blk' + key, 'Saved data in this browser is damaged and could not be backed up, so saving is disabled. Export what you can and clear site data.', 'error');
    return false;
  }
  try { localStorage.setItem(key, text); return true; }
  catch (e) {
    var full = e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014 || /quota/i.test(e.message || ''));
    console.warn('localStorage write failed for ' + key + ':', e);
    _oneToast('w' + key, (full ? 'Browser storage is full - ' + (what || 'data') + ' was NOT saved. Export a backup (Settings > Data) and remove large documents.'
                              : 'This browser did not save ' + (what || 'data') + '. Allow site storage for this page (a private window can block it), then make the change again.'), 'error');
    return false;
  }
}

var _BAD_JSON = {};            // sentinel for Safe.parseJSON
/* Move a damaged blob aside: exactly ONE copy (an identical one is reused), then the original is removed so the next load
   does not copy it again. When the copy cannot be written the original stays and saving is disabled for that key. */
function quarantineBlob(key, raw) {
  var keys = [], plan;
  try { for (var i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i)); } catch (e) { /* ignore */ }
  plan = SU.quarantinePlan(key, raw, keys, function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, Date.now());
  try {
    if (!plan.reuse) localStorage.setItem(plan.copyKey, raw);
    /* company data is MOVED (the next load starts clean). The global lists (ms_users, ms_companies) stay where they are:
       a missing user list means "first run", a damaged one must show the restore message instead (M9). */
    if (/^ms_c/.test(key)) localStorage.removeItem(key);
    setTimeout(function () { toast('Saved data ' + SU.qt(key) + ' is damaged. A copy was kept as ' + SU.qt(plan.copyKey) + ' (Settings > Data). Starting with empty data.', 12000, 'error'); }, 600);
    return plan.copyKey;
  } catch (e2) {
    _storageBlocked[key] = true;
    setTimeout(function () { toast('Saved data ' + SU.qt(key) + ' is damaged and could not be backed up. Saving is disabled for it.', 12000, 'error'); }, 600);
    return null;
  }
}
/* Read + parse. shape: 'object' | 'array' | undefined. Corrupt JSON (or the wrong shape: [] where an object belongs, null)
   is moved aside, never overwritten.  -> {missing, ok, value, raw, corrupt} */
function readJSONKey(key, shape) {
  var raw = null;
  try { raw = localStorage.getItem(key); } catch (e) { return { missing: true, ok: false }; }
  if (raw === null || raw === undefined) return { missing: true, ok: false };
  /* Safe.parseJSON: no __proto__ / constructor / prototype keys at any depth. Unparseable (or the literal null) = damaged. */
  var parsed = Safe.parseJSON(raw, _BAD_JSON);
  if (parsed !== _BAD_JSON && SU.isShape(parsed, shape)) return { missing: false, ok: true, value: parsed, raw: raw };
  quarantineBlob(key, raw);
  return { missing: false, ok: false, corrupt: true };
}

function listStoredSideCopies() {
  var out = [];
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (/_corrupt_\d+$/.test(k) || /_backup_pre_import$/.test(k)) out.push({ key: k, size: (localStorage.getItem(k) || '').length });
    }
  } catch (e) { /* ignore */ }
  return out;
}
function storageUsage() {
  var n = 0;
  try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); n += k.length + (localStorage.getItem(k) || '').length; } } catch (e) { /* ignore */ }
  return n * 2;   // UTF-16, what browsers count against the ~5 MB quota
}

/* ── masters base ───────────────────────────────────────────────── */
var _BASE_MASTERS = { brands: [], products: [], boms: [], prices: {}, units: null };
function _clone(o) { return JSON.parse(JSON.stringify(o)); }
/* Masters start EMPTY. On a developer PC the optional dev hook (js/dev-hooks.js, never deployed) may fill them with sample data first. */
function _applyBaseMasters() {
  var seed = _devHook('seed');
  if (seed) {
    try { seed(DB, { companyId: CURRENT_COMPANY_ID, clone: _clone, defaultUnits: SU.DEFAULT_UNITS }); }
    catch (e) { console.warn('dev hook failed:', e.message); }
  }
  _BASE_MASTERS = _clone({ brands: DB.brands, products: DB.products, boms: DB.boms, prices: DB.prices, units: DB.units || null });
}

/* Back to a clean state before loading a company's data: nothing leaks between companies. */
function _resetDBCollections() {
  Object.keys(DB).forEach(function (k) { if (!_isTransient(k)) delete DB[k]; });
  DB.customers = []; DB.quotes = []; DB.purchases = [];
  DB.counters = { quote: 0 };    // Sales numbering counters: only ever grow
  DB.activity = []; DB.pricelists = [];
  DB.bomGroups = DEFAULT_BOM_GROUPS.slice();
  DB.product_cats = DEFAULT_PRODUCT_CATS.slice();
  DB.units = (_BASE_MASTERS.units && _BASE_MASTERS.units.length ? _BASE_MASTERS.units : SU.DEFAULT_UNITS).slice();
  DB.brands   = _clone(_BASE_MASTERS.brands);
  DB.products = _clone(_BASE_MASTERS.products);
  DB.boms     = _clone(_BASE_MASTERS.boms);
  DB.prices   = _clone(_BASE_MASTERS.prices);
  _recHash = {}; _lastDocJson = null;
}

/* After any load: fill the fields older data does not have. */
function _migrateDB() {
  var unitsLc = Object.create(null);
  if (!Array.isArray(DB.units) || !DB.units.length) DB.units = SU.DEFAULT_UNITS.slice();
  DB.units.forEach(function (u) { unitsLc[u.toLowerCase()] = 1; });
  DB.products.forEach(function (p) {
    if (!p.unit) p.unit = (/cable|wire/i.test((p.cat || '') + ' ' + (p.n || '')) && !/gland|lug|tie|marker/i.test(p.n || '')) ? 'Mtr' : 'Nos';
    if (!unitsLc[String(p.unit).toLowerCase()]) { DB.units.push(p.unit); unitsLc[String(p.unit).toLowerCase()] = 1; }
    if (p.size === undefined) p.size = '';
    if (p.spec === undefined) p.spec = '';
    if (p.on === undefined) p.on = 1;
  });
  if (!Array.isArray(DB.product_cats)) DB.product_cats = [];
  /* a product with no category would be invisible in the Price Matrix / Add Price: it goes to "Uncategorised" */
  DB.products.forEach(function (p) { if (typeof p.cat !== 'string' || !p.cat.trim()) p.cat = SU.UNCAT; });
  DB.products.forEach(function (p) { if (p.cat && DB.product_cats.indexOf(p.cat) < 0) DB.product_cats.push(p.cat); });
  if (!Array.isArray(DB.bomGroups) || !DB.bomGroups.length) DB.bomGroups = DEFAULT_BOM_GROUPS.slice();
  DB.boms.forEach(function (b) {
    if (!b.items) b.items = [];
    if (b.cat && DB.bomGroups.indexOf(b.cat) < 0) DB.bomGroups.push(b.cat);
  });
  DB.customers.forEach(function (c) {
    if (c.note && !c.notes) { c.notes = c.note; }
    delete c.note;
    (c.documents || []).forEach(function (d) { if (!d.id) d.id = SU.genId('d'); });
  });
  SU.linkQuotesToCustomers(DB.customers, DB.quotes);
}

function _recJson(r) {
  return JSON.stringify(r, function (k, v) {
    if (k === 'updatedAt') return undefined;
    if (k === 'data' && typeof v === 'string' && v.length > 200) return v.length;
    return v;
  });
}
/* Stamp updatedAt on every record that changed since the last load/save. */
function _stampRecords(now, prime) {
  RECORD_COLLECTIONS.forEach(function (coll) {
    var arr = DB[coll]; if (!Array.isArray(arr)) return;
    var h = _recHash[coll] || (_recHash[coll] = Object.create(null)), seen = Object.create(null);
    arr.forEach(function (r) {
      if (!r || typeof r !== 'object' || r.id === undefined) return;
      var id = String(r.id), s = _recJson(r);
      seen[id] = 1;
      if (prime) { if (!r.updatedAt) r.updatedAt = now; h[id] = _recJson(r); return; }
      if (h[id] !== s || !r.updatedAt) { r.updatedAt = now; }
      h[id] = s;
    });
    Object.keys(h).forEach(function (id) { if (!seen[id]) delete h[id]; });
  });
}

/* ── two tabs: the stale tab stops writing and says so ──────────── */
function _storedStamp(key) {
  var raw = null;
  try { raw = localStorage.getItem(key); } catch (e) { return null; }
  return SU.blobStamp(raw);
}
function _showStaleBanner() {
  try {
    if (document.getElementById('tab-stale-banner')) return;
    var b = document.createElement('div');
    b.id = 'tab-stale-banner'; b.setAttribute('role', 'alert');
    b.className = 'tab-stale';
    var t = document.createElement('span');
    t.textContent = 'Data changed in another tab. Reload to continue - changes made in this tab since then are NOT saved.';
    var btn = document.createElement('button');
    btn.type = 'button'; btn.textContent = 'Reload'; btn.className = 'btn btn-primary';
    btn.addEventListener('click', function () { location.reload(); });
    b.appendChild(t); b.appendChild(btn);
    (document.body || document.documentElement).appendChild(b);
  } catch (e) { /* the block below still stops the write */ }
}
function _markTabStale() { _tabStale = true; _showStaleBanner(); }
function _clearTabStale() {
  _tabStale = false;
  try { var b = document.getElementById('tab-stale-banner'); if (b && b.parentNode) b.parentNode.removeChild(b); } catch (e) { /* ignore */ }
}
function isTabStale() { return _tabStale; }
/* true = a newer save from another tab exists (or just arrived): no write may happen from this tab */
function tabConflictNow() {
  if (_tabStale) return true;
  var key = _ckey('db');
  if (_loadedKey === null || _loadedKey !== key) return false;      // nothing loaded for this key in this tab
  if (SU.tabConflict(_loadedStamp, _storedStamp(key))) { _markTabStale(); return true; }
  return false;
}
/* storage event: another tab wrote (or cleared) this company's data */
function _onStorageEvent(e) {
  if (!e || _loadedKey === null) return;
  if (e.key !== null && e.key !== _loadedKey) return;                // some other key (another company, users, ...)
  var stamp = (e.key === null) ? null : SU.blobStamp(e.newValue);
  if (SU.tabConflict(_loadedStamp, stamp)) _markTabStale();
}
try { if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('storage', _onStorageEvent); } catch (e) { /* ignore */ }

/* ── save ───────────────────────────────────────────────────────── */
/* DB key -> Store entity. When an entity is served by the server (Store.useServer), its DB.<key> is only a read cache: it is never
   written to the local blob and never read back from it (the loaders registered with Store.registerLoader fill it). */
var _SERVER_KEYS = { customers: 'customers', quotes: 'quotes', purchases: 'purchaseOrders', brands: 'brands', products: 'products',
                     boms: 'bomTemplates', kits: 'kits', prices: 'prices', sellPrices: 'sellPrices', pricelists: 'pricelists', units: 'units', product_cats: 'categories', bomGroups: 'bomGroups',
                     activity: 'activity' };      /* the log is the server's too: a copy in the browser would keep customer names and amounts of the company on this PC (QA-1 2026-10-16) */
function _isServerKey(k) {
  try { return typeof Store !== 'undefined' && Store.mode === 'server' && Object.prototype.hasOwnProperty.call(_SERVER_KEYS, k) && Store.usesServer(_SERVER_KEYS[k]); }
  catch (e) { return false; }
}
function _blankServerKeys() {
  Object.keys(_SERVER_KEYS).forEach(function (k) {
    if (!_isServerKey(k)) return;
    DB[k] = (k === 'prices' || k === 'sellPrices') ? {} : [];
  });
}

function persistDB() {
  _persistSeq++;
  if (tabConflictNow()) { _lastPersistOk = false; return false; }
  try {
    var now = new Date().toISOString();
    SU.linkQuotesToCustomers(DB.customers || [], DB.quotes || []);
    (DB.customers || []).forEach(function (c) { (c.documents || []).forEach(function (d) { if (!d.id) d.id = SU.genId('d'); }); });
    _stampRecords(now, false);

    var snap = {}, docStore = {}, docBytes = 0;
    Object.keys(DB).forEach(function (k) { if (!_isTransient(k) && !_isServerKey(k)) snap[k] = DB[k]; });
    if (!_isServerKey('customers')) snap.customers = (DB.customers || []).map(function (c) {
      if (!c.documents || !c.documents.length) return c;
      var slim = Object.assign({}, c);
      slim.documents = c.documents.map(function (d) {
        if (!d.data) return d;
        (docStore[c.id] = docStore[c.id] || {})[d.id] = d.data;
        docBytes += d.data.length;
        var s = Object.assign({}, d); s.data = null; s.hasData = true; return s;
      });
      return slim;
    });
    if (!_isServerKey('activity')) snap.activity = (DB.activity || []).slice(0, ACTIVITY_MAX);
    var rev = SU.newRev(now);
    snap._v = 2; snap._savedAt = now; snap._rev = rev;     // _rev last: SU.blobStamp reads the tail of the text

    var docJson = JSON.stringify(docStore);
    if (docJson !== _lastDocJson) {
      if (!lsWrite(_ckey('docs'), docJson, 'customer documents')) { _lastPersistOk = false; return false; }
      _lastDocJson = docJson;
    }
    var json = JSON.stringify(snap);
    if (!lsWrite(_ckey('db'), json, 'your data')) { _lastPersistOk = false; return false; }
    _loadedKey = _ckey('db'); _loadedStamp = rev;
    _lastPersistOk = true;
    if (storageUsage() > 4.2 * 1024 * 1024) _oneToast('near', 'Browser storage is almost full (' + (storageUsage() / 1048576).toFixed(1) + ' of about 5 MB). Export a backup and remove large customer documents.', 'warning', 60000);
    return true;
  } catch (e) {
    console.error('persistDB failed:', e);
    _oneToast('p', 'Your latest changes were NOT saved in this browser. Keep this tab open, download a backup in Settings, then tell your administrator.', 'error');
    _lastPersistOk = false;
    return false;
  }
}

/* ── load ───────────────────────────────────────────────────────── */
/* own property only: an id such as "toString" or "name" must not read inherited members */
function _own(o, k) { return (o !== null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k)) ? o[k] : undefined; }
function _isPlain(o) { return o !== null && typeof o === 'object' && !Array.isArray(o); }

function restoreDB() {
  _persistSeq++;
  _resetDBCollections();
  var now = new Date().toISOString();
  _clearTabStale();
  /* drafts are kept per user now (ms_c<company>_draft_u<user>); the old key without the user is orphaned and not offered to anybody */
  try { localStorage.removeItem(CURRENT_COMPANY_ID ? 'ms_c' + CURRENT_COMPANY_ID + '_draft' : 'ms_draft'); } catch (e) { /* ignore */ }
  _loadedKey = _ckey('db'); _loadedStamp = null;
  var res = readJSONKey(_ckey('db'), 'object');
  if (res.ok) _loadedStamp = SU.blobStamp(res.raw);
  else if (res.corrupt) _loadedStamp = _storedStamp(_loadedKey);     // a blob that could not be moved stays: not "another tab" 
  if (res.missing) { var _dc = _devHook('customersFor'); var _dcs = _dc ? _dc(CURRENT_COMPANY_ID) : null; if (_dcs) DB.customers = _clone(_dcs); }   // dev hook only (sample customers)
  if (!res.ok) { _migrateDB(); _stampRecords(now, true); _seedUidSafe(); return !res.corrupt; }
  var snap = res.value;
  if (!_isPlain(snap)) { _migrateDB(); _stampRecords(now, true); _seedUidSafe(); return false; }
  if (_isServerKey('activity') && Object.prototype.hasOwnProperty.call(snap, 'activity')) {
    /* an older version kept the server's activity log in this blob (names and amounts of the company): remove it from the stored text now.
       The key order is kept, so the stamp at the end of the text (_rev) is unchanged and no other tab sees a conflict. */
    try { var _clean = Object.assign({}, snap); delete _clean.activity; localStorage.setItem(_ckey('db'), JSON.stringify(_clean)); } catch (e) { /* the next save removes it */ }
  }
  var legacy = !(Array.isArray(snap.brands) && Array.isArray(snap.products));   // pre-v2 blobs did not hold masters
  var listKeys = ['customers', 'quotes', 'purchases', 'activity', 'pricelists', 'bomGroups', 'product_cats', 'units', 'brands', 'products', 'boms'];
  Object.keys(snap).forEach(function (k) {
    if (SU.DANGEROUS_KEYS[k] || _isTransient(k)) return;
    if (listKeys.indexOf(k) >= 0) { if (Array.isArray(snap[k])) DB[k] = snap[k]; }
    else if (k === 'prices') { if (_isPlain(snap.prices)) DB.prices = snap.prices; }
    else if (k === 'customBoms' || k === 'brands_custom') { /* legacy, handled below */ }
    else if (k === 'invoices') { /* invoicing was removed: an old stored blob's invoices are left out (the next save drops them) */ }
    else DB[k] = snap[k];                                  // unknown fields (counters, ...) stay untouched
  });
  if (legacy) {
    (snap.customBoms || []).forEach(function (b) { if (b && b.id && !DB.boms.find(function (x) { return x.id === b.id; })) { if (!b.items) b.items = []; DB.boms.push(b); } });
    (snap.brands_custom || []).forEach(function (cb) { if (cb && cb.id && !DB.brands.find(function (b) { return b.id === cb.id; })) DB.brands.push(cb); });
  }
  var san = _sanitiseCollections();
  if (san.dropped) _reportSanitised(san, res.raw);
  // customer documents: new store { customerId: { docId: dataURL } }, with fallbacks for the two older layouts
  var dres = readJSONKey(_ckey('docs'), 'object'), store = (dres.ok && _isPlain(dres.value)) ? dres.value : {};
  var oldStore = {};
  try { var r2 = localStorage.getItem('ms_docs'); if (r2) oldStore = Safe.parseJSON(r2, {}); } catch (e) { oldStore = {}; }
  if (!_isPlain(oldStore)) oldStore = {};
  var badDocs = 0;
  DB.customers.forEach(function (c) {
    (c.documents || []).forEach(function (d, i) {
      if (d.data && typeof d.data === 'string' && d.data.indexOf('__docref__:') === 0) d.data = null;
      if (!d.id) d.id = SU.genId('d');
      var v = _own(_own(store, c.id), d.id);
      if (!v && (d.hasData || d.data === null)) v = _own(store, c.id + '_' + i) || _own(oldStore, c.id + '_' + i);
      if (v && typeof v === 'string') d.data = v;
      /* a stored file must still be a real PDF / PNG / JPEG / WebP of an allowed size (Q3-13f): anything else is dropped, never kept */
      if (d.data && !(typeof d.data === 'string' && SU.checkDataUrl(d.data, SU.DOC_MIMES, SU.MAX_DOC_DATA_CHARS).ok)) { d.data = null; badDocs++; }
      delete d.hasData;
    });
  });
  if (badDocs) setTimeout(function () { toast(badDocs + ' customer document file' + (badDocs === 1 ? ' was' : 's were') + ' removed when loading: not a real PDF, PNG, JPEG or WebP (or too large). The document entr' + (badDocs === 1 ? 'y' : 'ies') + ' stay without a file.', 10000, 'warning'); }, 600);
  _blankServerKeys();                  // entities served by the server are read from it (Store loaders), never from this local blob
  _migrateDB();
  _normaliseSalesDataSafe();
  _stampRecords(snap._savedAt || now, true);
  _lastDocJson = JSON.stringify(_docStoreOf(DB.customers));
  _seedUidSafe();
  return true;
}
/* Q3-12: valid JSON can still hold rubbish ({"brands":[null,5,{}]}). Entries of the record lists must be plain objects with a safe
   id (SU.isSafeId); the lists of text must hold text; inside records, item lists must be lists of objects. Returns how many
   entries were dropped, per list, so the user is told and the original text is kept aside (_reportSanitised). */
function _sanitiseCollections() {
  var dropped = 0, by = {};
  function drop(name, n) { if (n > 0) { dropped += n; by[name] = (by[name] || 0) + n; } }
  RECORD_COLLECTIONS.forEach(function (coll) {
    var arr = DB[coll];
    if (!Array.isArray(arr)) { DB[coll] = []; return; }
    var keep = arr.filter(function (r) { return _isPlain(r) && SU.isSafeId(r.id); });
    drop(coll, arr.length - keep.length);
    DB[coll] = keep;
  });
  if (!Array.isArray(DB.activity)) DB.activity = [];
  else { var a0 = DB.activity.length; DB.activity = DB.activity.filter(function (r) { return _isPlain(r); }); drop('activity', a0 - DB.activity.length); }
  ['bomGroups', 'product_cats', 'units'].forEach(function (k) {
    if (!Array.isArray(DB[k])) return;
    var n0 = DB[k].length;
    DB[k] = DB[k].filter(function (x) { return typeof x === 'string' && x.trim() !== ''; });
    drop(k, n0 - DB[k].length);
  });
  function plainList(holder, field, name) {
    if (holder[field] === undefined) return;
    if (!Array.isArray(holder[field])) { holder[field] = []; return; }
    var n0 = holder[field].length;
    holder[field] = holder[field].filter(_isPlain);
    drop(name, n0 - holder[field].length);
  }
  DB.boms.forEach(function (b) { plainList(b, 'items', 'boms.items'); if (b.tags !== undefined && !Array.isArray(b.tags)) b.tags = []; });
  DB.customers.forEach(function (c) { plainList(c, 'documents', 'customers.documents'); });
  ['quotes', 'purchases'].forEach(function (coll) {
    DB[coll].forEach(function (r) {
      plainList(r, 'items', coll + '.items'); plainList(r, 'boms', coll + '.boms');
      (r.boms || []).forEach(function (b) { plainList(b, 'items', coll + '.items'); });
    });
  });
  if (!_isPlain(DB.prices)) DB.prices = {};
  return { dropped: dropped, by: by };
}
/* tell the user and keep the untouched text aside as <db key>_corrupt_<time> (Settings > Data lists it) */
function _reportSanitised(san, raw) {
  var copyKey = null;
  try {
    var keys = [], key = _ckey('db');
    for (var i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
    var plan = SU.quarantinePlan(key, raw, keys, function (k) { return localStorage.getItem(k); }, Date.now());
    if (plan.reuse) copyKey = plan.copyKey;
    else if (typeof raw === 'string' && lsWrite(plan.copyKey, raw, 'a copy of the damaged data')) copyKey = plan.copyKey;
  } catch (e) { copyKey = null; }
  var parts = Object.keys(san.by).map(function (k) { return san.by[k] + ' in ' + k; }).join(', ');
  var msg = san.dropped + ' damaged entr' + (san.dropped === 1 ? 'y' : 'ies') + ' (' + parts + ') could not be used and ' + (san.dropped === 1 ? 'was' : 'were') + ' left out when loading. ' +
    (copyKey ? 'The original data was kept as ' + SU.qt(copyKey) + ' (Settings > Data).' : 'A copy of the original could NOT be kept (browser storage is full).');
  console.warn(msg);
  setTimeout(function () { toast(msg, 14000, 'warning'); }, 600);
  _lastSanitised = { dropped: san.dropped, by: san.by, copyKey: copyKey };
}
var _lastSanitised = null;
function _docStoreOf(customers) {
  var s = Object.create(null);
  (customers || []).forEach(function (c) { (c.documents || []).forEach(function (d) { if (d.data) (s[c.id] = s[c.id] || {})[d.id] = d.data; }); });
  return s;
}
function _normaliseSalesDataSafe() { try { if (typeof _normaliseSalesData === 'function') _normaliseSalesData(); } catch (e) { console.warn('normalise failed', e); } }
function _seedUidSafe() { try { if (typeof _seedUid === 'function') _seedUid(); } catch (e) { /* ignore */ } }

/* ── CSV / file downloads (ONE path for every export) ───────────── */
function downloadFile(filename, text, mime, withBom) {
  var blob = new Blob([(withBom ? '﻿' : '') + text], { type: mime || 'application/octet-stream' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
}
function downloadCSV(filename, rows) {
  var sep = SU.sepFromSetting(CO && CO.csvSep);
  downloadFile(filename, SU.toCSV(rows, sep), 'text/csv;charset=utf-8', true);
}
function safeFileName(s) { return String(s == null ? '' : s).replace(/[^\w.\- ]+/g, '').trim().replace(/\s+/g, '_').slice(0, 60) || 'file'; }

/* ── settings helpers used all over the app ─────────────────────── */
/* Delete confirmation (Settings > "Ask before deleting"): confirmDel(message, onYes[, {title, okLabel}]).
   onYes runs at once when the setting is off, else after the user agrees in the Odoo-style dialog. Returns true when it ran at once.
   (No callback = nothing can be asked synchronously any more: the call is refused, so a delete never goes through unasked.) */
function confirmDel(msg, onYes, opts) {
  opts = opts || {};
  if (typeof onYes !== 'function') { console.warn('confirmDel needs an onYes callback'); return false; }
  if (CO && CO.confirmDelete === false) { onYes(); return true; }
  askConfirm(msg, { title: opts.title || 'Delete', okLabel: opts.okLabel || 'Delete', danger: true }, onYes);
  return false;
}
function fmtDate(iso) { return SU.fmtDate(iso, CO && CO.dateFormat); }
var _asIv = null;
function applyAutoSaveInterval() {
  if (_asIv) clearInterval(_asIv);
  var s = SU.numOr(CO.autoSaveInt, 90, 30, 600);
  _asIv = setInterval(function () { if (typeof autoSaveSchedule === 'function') autoSaveSchedule(); }, s * 1000);
}

/* ── backup / restore ───────────────────────────────────────────── */
function buildBackup() {
  var db = {};
  Object.keys(DB).forEach(function (k) { if (!_isTransient(k)) db[k] = DB[k]; });
  db.activity = (DB.activity || []).slice(0, ACTIVITY_MAX);
  /* Everything Sales owns is always in the file, so a restore keeps the document trail and the number sequences */
  ['customers', 'quotes', 'purchases', 'pricelists'].forEach(function (k) { if (!Array.isArray(db[k])) db[k] = []; });
  db.counters = (DB.counters && typeof DB.counters === 'object') ? DB.counters : { quote: 0 };
  var co = Object.assign({}, CO); delete co.logoData;
  var cc = (COMPANIES.find(function (c) { return c.id === CURRENT_COMPANY_ID; }) || {});
  return JSON.parse(JSON.stringify({
    app: 'box-estimator', format: 2, exportedAt: new Date().toISOString(),
    companyId: CURRENT_COMPANY_ID, companyName: cc.name || CO.name || '',
    db: db, company: co, logo: CO.logoData || ''
  }));
}
function exportAllDataJSON() {
  if (!_adminOnly()) return;
  var b = buildBackup();
  downloadFile('BoxEstimator_Backup_' + safeFileName(b.companyName) + '_' + today() + '.json', JSON.stringify(b, null, 1), 'application/json');
  toast('Full backup downloaded: ' + b.db.quotes.length + ' quotes, ' + b.db.customers.length + ' customers, ' + b.db.products.length + ' products, ' + Object.keys(b.db.prices).length + ' prices.', 5000, 'success');
  log('Data backup exported');
}

function _currentMasterIssues() {
  var out = {};
  if (typeof validateMasters === 'function') {
    try { var r = validateMasters({ brands: DB.brands, products: DB.products, boms: DB.boms, prices: DB.prices, units: DB.units }) || {};
      (r.errors || []).concat(r.warnings || []).forEach(function (e) { out[SU.issueText(e)] = 1; }); } catch (e) { /* ignore */ }
  }
  return out;
}

function importDataJSON() {
  if (!_adminOnly()) return;
  var inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = function (e) {
    var f = e.target.files[0]; if (!f) return;
    if (f.size > SU.MAX_IMPORT_BYTES) { _showImportReport('Import blocked', ['File is ' + (f.size / 1048576).toFixed(1) + ' MB; the limit is 10 MB.'], [], null); return; }
    var r = new FileReader();
    r.onload = function (ev) { processImportText(String(ev.target.result || ''), f.name); };
    r.onerror = function () { toast('Could not read the file. Choose it again, or save a new copy of it.', 5000, 'error'); };
    r.readAsText(f);
  };
  inp.click();
}

var _pendingImport = null, _pendingImportRisk = null;
function processImportText(text, fname) {
  if (!_adminOnly()) return;
  var res = SU.validateBackup(text, { validateMasters: (typeof validateMasters === 'function') ? validateMasters : null, currentMasterIssues: _currentMasterIssues() });
  if (!res.ok) { _showImportReport('Import blocked - nothing was changed', res.errors, res.warnings, null); return; }
  _pendingImport = res.data;
  var c = res.counts;
  var mm = SU.companyMismatch(res.data.meta, CURRENT_COMPANY_ID, CO.name);
  var cur = { quotes: DB.quotes.length, customers: DB.customers.length, purchases: DB.purchases.length, products: DB.products.length, brands: DB.brands.length, boms: DB.boms.length, prices: Object.keys(DB.prices).length, pricelists: (DB.pricelists || []).length };
  var risk = SU.importRisk(cur, c), riskKeys = {};
  risk.shrink.forEach(function (x) { riskKeys[x.key] = 1; }); risk.zero.forEach(function (k) { riskKeys[k] = 1; });
  var lines = SU.IMPORT_ENTITIES.map(function (k) {
    var now = cur[k] != null ? cur[k] : (DB[k] ? DB[k].length : 0), inFile = c[k] || 0, diff = inFile - now;
    return '<tr' + (riskKeys[k] ? ' class="imp-risk-row"' : '') + '><td>' + Safe.esc(k) + '</td><td class="td-r">' + Safe.num(now) + '</td><td class="td-r"><b>' + Safe.num(inFile) + '</b></td><td class="td-r">' + (diff === 0 ? '-' : (diff > 0 ? '+' : '') + Safe.num(diff)) + '</td></tr>';
  }).join('');
  var meta = res.data.meta || {};
  _pendingImportRisk = risk.needs ? risk : null;
  var riskBox = !risk.needs ? '' : '<div class="alert alert-danger" style="margin-bottom:10px"><div><b>This file would remove data.</b> ' +
    Safe.raw(risk.shrink.map(function (x) { return Safe.esc(x.key) + ': ' + Safe.num(x.cur) + ' now, ' + Safe.num(x.file) + ' in the file'; }).join('; ')) +      /* REVIEW triaged: every part is escaped or numeric */
    (risk.zero.length ? (risk.shrink.length ? '. ' : '') + 'The file has NO ' + Safe.esc(risk.zero.join(', ')) + ' at all (masters).' : '') +
    '<label class="imp-ack"><input type="checkbox" class="form-check-input" id="imp-risk-ok"> I understand: the data listed above will be erased</label></div></div>';
  var body = riskBox + '<div class="alert alert-info" style="margin-bottom:10px"><b>' + Safe.esc(fname) + '</b> is valid. Importing REPLACES all data and the company profile of the current company (' + Safe.esc(CO.name || '') + '). A backup of the current data is downloaded first.</div>' +
    '<table class="o_list_table" style="margin-bottom:10px"><thead><tr><th></th><th>Company</th><th>Id</th></tr></thead><tbody>' +
      '<tr><td>This backup is from</td><td><b>' + Safe.esc(meta.companyName || '(not recorded)') + '</b></td><td>' + Safe.esc(meta.companyId || '-') + '</td></tr>' +
      '<tr><td>You are in</td><td><b>' + Safe.esc(CO.name || '') + '</b></td><td>' + Safe.esc(CURRENT_COMPANY_ID || '-') + '</td></tr></tbody></table>' +
    (mm.differs ? '<div class="alert alert-info" style="margin-bottom:10px"><b>This backup belongs to a different company.</b> Importing it replaces the data and the profile (name, address, bank, GSTIN) of ' + Safe.esc(CO.name || '') + ' with those of ' + Safe.esc(meta.companyName || 'the other company') + '. You will be asked to confirm once more.</div>' : '') +
    '<table class="o_list_table"><thead><tr><th>Records</th><th class="td-r">Now</th><th class="td-r">In file</th><th class="td-r">Change</th></tr></thead><tbody>' + lines + '</tbody></table>' +
    _issueList('Warnings', res.warnings);
  openDlg('Import backup', body, function () { _applyImportPending(fname); }, { ok: 'Replace all data', width: '560px' });
}
function _issueList(title, list) {
  if (!list || !list.length) return '';
  return '<div style="margin-top:10px;max-height:180px;overflow:auto"><div class="fw6 tx-sm">' + Safe.esc(title) + ' (' + list.length + ')</div><ul class="issue-ul">' +
    list.slice(0, 100).map(function (w) { return '<li>' + Safe.esc(w) + '</li>'; }).join('') + (list.length > 100 ? '<li>... and ' + (list.length - 100) + ' more</li>' : '') + '</ul></div>';
}
function _showImportReport(title, errors, warnings) {
  openDlg(title, '<div style="max-height:380px;overflow:auto">' + _issueList('Problems', errors) + _issueList('Warnings', warnings) + '</div>', null, { cancel: 'Close', width: '560px' });
}

/* Download what exists now, plus keep a copy in storage when it fits. Returns true when at least the download started. */
function preImportBackup(tag) {
  var b = buildBackup();
  var text = JSON.stringify(b);
  downloadFile('BoxEstimator_before-' + tag + '_' + safeFileName(b.companyName) + '_' + today() + '.json', text, 'application/json');
  /* the download is the real safety copy; a second copy in the browser is kept only while storage stays under ~45% of the quota */
  var existing = 0; try { existing = (localStorage.getItem(_ckey('backup_pre_import')) || '').length * 2; } catch (e) { /* ignore */ }
  if (!SU.safetyCopyFits(storageUsage() - existing, text.length)) toast('Not enough browser storage for a second safety copy; use the downloaded file if you need to go back.', 6000, 'warning');
  else if (!lsWrite(_ckey('backup_pre_import'), text, 'the safety copy')) toast('Safety copy could not be kept in the browser; use the downloaded file if you need to go back.', 8000, 'warning');
  return true;
}
function dropSafetyCopy() { try { localStorage.removeItem(_ckey('backup_pre_import')); } catch (e) { /* ignore */ } }

/* Sales' own normaliser (statuses, inv.no, payments array, counters caught up with the numbers in use) is part of an
   import: if it cannot run, the import fails and the caller rolls back, instead of leaving half-normalised data. */
function _normaliseSalesDataStrict() {
  if (typeof _normaliseSalesData !== 'function') throw new Error('the Sales data normaliser is not loaded');
  _normaliseSalesData();
}
function _applyBackupData(data) {
  _persistSeq++;
  var d = data.db;
  _resetDBCollections();
  Object.keys(d).forEach(function (k) { if (!SU.DANGEROUS_KEYS[k] && !_isTransient(k)) DB[k] = d[k]; });
  /* company profile first (REPLACED, not overlaid): the quote-number prefix (CO.quotePrefx) is what the counters are caught up against */
  if (data.company) {
    var uiKeys = (typeof CO_UI_KEYS !== 'undefined') ? CO_UI_KEYS : [];
    var fresh = SU.replaceProfile(CO, window._CO_DEFAULTS || {}, data.company, uiKeys);
    Object.keys(CO).forEach(function (k) { if (uiKeys.indexOf(k) < 0 && !(k in fresh)) { if (typeof CO[k] === 'string') CO[k] = ''; else delete CO[k]; } });
    Object.keys(fresh).forEach(function (k) { CO[k] = fresh[k]; });
    CO.logoData = data.logo || '';
  } else if (data.logo) CO.logoData = data.logo;
  _migrateDB();
  _normaliseSalesDataStrict();
  _stampRecords(new Date().toISOString(), true);
  _seedUidSafe();
}
function _applyImportPending(fname) {
  if (!_adminOnly()) { _pendingImport = null; _pendingImportRisk = null; return; }
  var data = _pendingImport;
  if (!data) return;
  if (_pendingImportRisk) {
    var rk = document.getElementById('imp-risk-ok');
    if (!rk || !rk.checked) { toast('This file would remove data. Tick the red box to confirm, or cancel.', 6000, 'warning'); return; }   // the dialog stays open
  }
  _pendingImport = null; _pendingImportRisk = null;
  var mm = SU.companyMismatch(data.meta, CURRENT_COMPANY_ID, CO.name);
  if (mm.differs) {
    askConfirm('This backup is from "' + ((data.meta && data.meta.companyName) || 'another company') + '" (' + ((data.meta && data.meta.companyId) || 'no id') + '), but you are in "' + (CO.name || '') + '".\n\nImporting REPLACES the data AND the company profile of "' + (CO.name || '') + '".\n\nReplace anyway?',
      { title: 'Backup is from another company', okLabel: 'Replace all data', danger: true },
      function () { _applyImportNow(data, fname); },
      function () { closeMo(); toast('Import cancelled - nothing was changed.', 4000, 'info'); });
    return;
  }
  _applyImportNow(data, fname);
}
function _applyImportNow(data, fname) {
  var before = buildBackup(), prevLogo = CO.logoData;
  preImportBackup('import');
  try {
    _applyBackupData(data);
    if (!persistDB()) throw new Error('storage rejected the data');
    persistCO();
    dropSafetyCopy();                                  // the import worked: the safety copy in the browser is not needed any more
  } catch (err) {
    // roll back to exactly what was there
    var restored = true;
    try {
      _applyBackupData({ db: before.db, company: before.company, logo: before.logo });
      CO.logoData = prevLogo;
      persistDB();
      persistCO();
      dropSafetyCopy();
    } catch (e2) { restored = false; console.error('rollback failed:', e2); }
    closeMo();
    console.error('import failed:', err);
    toast(restored ? 'Import failed: the data in this file could not be loaded. Your previous data was restored. Check the file and import it again.'
                   : 'Import failed: the data in this file could not be loaded, and the previous data could not be re-applied. Do not close this tab: restore from the file BoxEstimator_before-import that was just downloaded.', 12000, 'error');
    return;
  }
  closeMo();
  log('Backup imported: ' + fname);
  persistDB();
  toast('Backup imported: ' + DB.quotes.length + ' quotes, ' + DB.customers.length + ' customers, ' + DB.products.length + ' products.', 6000, 'success');
  go('dash');
}

/* ── masters CSV import / export (Settings > Data) ──────────────── */
var _mastersCsvPending = null, _mastersCsvRisky = null;
function _mastersState() { return { brands: DB.brands, products: DB.products, boms: DB.boms, prices: DB.prices, product_cats: DB.product_cats, bomGroups: DB.bomGroups, units: DB.units }; }

function exportMastersCSV(kind, only) {                  // only = the rows of the bulk bar (Export selection), else all
  if (!_need('edit_masters')) return;
  var st = _mastersState(), d = today(), part = only ? '_selection' : '';
  if (only && (kind === 'brands' || kind === 'products')) { st = Object.assign({}, st); st[kind] = only; }
  if (kind === 'brands') downloadCSV('Brands_' + d + part + '.csv', [['id', 'name', 'category', 'note', 'active']].concat(st.brands.map(function (b) { return [b.id, b.n, b.cat || '', b.note || '', b.on ? 1 : 0]; })));
  else if (kind === 'products') downloadCSV('Products_' + d + part + '.csv', [['id', 'name', 'category', 'spec', 'size', 'unit', 'active']].concat(st.products.map(function (p) { return [p.id, p.n, p.cat || '', p.spec || '', p.size || '', p.unit || 'Nos', p.on === 0 ? 0 : 1]; })));
  else if (kind === 'prices') downloadCSV('PriceMatrix_' + d + '.csv', SU.pricesToRows(st));
  else if (kind === 'boms') downloadCSV('BOM_Templates_' + d + '.csv', SU.bomsToRows(st));
  var n = kind === 'brands' ? (st.brands || []).length : kind === 'boms' ? (st.boms || []).length : (st.products || []).length;
  if (typeof toast === 'function') toast(kind === 'prices' ? 'Exported the prices of ' + n + (n === 1 ? ' product' : ' products') : 'Exported ' + n + ' ' + (kind === 'boms' ? (n === 1 ? 'template' : 'templates') : kind === 'brands' ? (n === 1 ? 'brand' : 'brands') : (n === 1 ? 'product' : 'products')));
}
function downloadMastersTemplate(kind) {
  if (!_need('edit_masters')) return;
  var rows;
  if (kind === 'prices') {
    rows = SU.pricesToRows({ brands: DB.brands, products: DB.products, prices: {} });
  } else rows = SU.csvTemplate(kind);
  downloadCSV('Template_' + kind + '.csv', rows);
}

function importMastersCSV(kind) {
  if (!_need('edit_masters')) return;
  var inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.csv,text/csv,text/plain';
  inp.onchange = function (e) {
    var f = e.target.files[0]; if (!f) return;
    if (f.size > 5 * 1024 * 1024) { toast(f.name + ' is ' + (f.size / 1048576).toFixed(1) + ' MB; the limit is 5 MB. Split it into smaller files and import them in parts.', 8000, 'error'); return; }
    var r = new FileReader();
    r.onload = function (ev) { _previewMastersCsv(kind, String(ev.target.result || ''), f.name); };
    r.onerror = function () { toast('Could not read ' + f.name + '. Choose it again, or save a new copy of it.', 5000, 'error'); };
    r.readAsText(f);
  };
  inp.click();
}
function _previewMastersCsv(kind, text, fname) {
  if (!_need('edit_masters')) return;
  var fn = { brands: SU.importBrandsCSV, products: SU.importProductsCSV, prices: SU.importPricesCSV, boms: SU.importBomsCSV }[kind];
  if (!fn) return;
  var out = fn(text, _mastersState()), rep = out.report, next = out.next;
  if (next && typeof Similar !== 'undefined') { Similar.checkImport(kind, _mastersState(), next, rep); if (rep.errors.length) next = null; }   // look-alike names
  // optional cross-check from the Data agent's validator: only problems the import itself introduces
  if (next && typeof validateMasters === 'function') {
    try {
      var base = _currentMasterIssues(), vr = validateMasters({ brands: next.brands, products: next.products, boms: next.boms, prices: next.prices, units: next.units }) || {};
      (vr.errors || []).forEach(function (e) { var s = SU.issueText(e); if (!base[s]) rep.errors.push({ row: '-', msg: 'Check: ' + s }); });
      (vr.warnings || []).forEach(function (e) { var s = SU.issueText(e); if (!base[s]) rep.warnings.push({ row: '-', msg: 'Check: ' + s }); });
      if (rep.errors.length) next = null;
    } catch (e) { console.warn('master data check failed:', e); rep.warnings.push({ row: '-', msg: 'The master data check could not run. After Apply, check the imported rows in Masters.' }); }
  }
  _mastersCsvPending = next ? { kind: kind, next: next } : null;
  var summary = kind === 'prices' ? (rep.set + (rep.set === 1 ? ' price' : ' prices') + ' set, ' + rep.cleared + ' removed') : (rep.added + ' added, ' + rep.updated + ' updated');
  function _rs(v) { return '₹' + (typeof _priceBox === 'function' ? _priceBox(v) : v); }
  /* prices import: say which prices move a lot or disappear, by product name (the Apply button asks once more when there are any) */
  function priceNotes() {
    if (kind !== 'prices' || !next) return '';
    var h = '';
    if (rep.big && rep.big.length) h += '<div class="fw6 tx-sm" style="margin-top:10px">Large changes (' + rep.big.length + ')</div><table class="o_list_table tx-xs"><thead><tr><th>Product</th><th>Brand</th><th>Now</th><th>New</th></tr></thead><tbody>' +
      rep.big.slice(0, 100).map(function (x) { return '<tr><td>' + Safe.esc(x.product) + '</td><td>' + Safe.esc(x.brand) + '</td><td>' + Safe.esc(_rs(x.old)) + '</td><td>' + Safe.esc(_rs(x.nv)) + '</td></tr>'; }).join('') + (rep.big.length > 100 ? '<tr><td colspan="4">... and ' + (rep.big.length - 100) + ' more</td></tr>' : '') + '</tbody></table>';
    if (rep.removed && rep.removed.length) h += '<div class="fw6 tx-sm" style="margin-top:10px">Prices that will be removed (' + rep.removed.length + ')</div><table class="o_list_table tx-xs"><thead><tr><th>Product</th><th>Brand</th><th>Now</th></tr></thead><tbody>' +
      rep.removed.slice(0, 100).map(function (x) { return '<tr><td>' + Safe.esc(x.product) + '</td><td>' + Safe.esc(x.brand) + '</td><td>' + Safe.esc(_rs(x.old)) + '</td></tr>'; }).join('') + (rep.removed.length > 100 ? '<tr><td colspan="3">... and ' + (rep.removed.length - 100) + ' more</td></tr>' : '') + '</tbody></table>';
    return h;
  }
  _mastersCsvRisky = kind === 'prices' && next && ((rep.big && rep.big.length) || (rep.removed && rep.removed.length)) ? { big: rep.big.length, removed: rep.removed.length } : null;
  function rowsTable(list, cls) {
    if (!list.length) return '';
    return '<div class="fw6 tx-sm" style="margin-top:10px">' + (cls === 'err' ? 'Problems' : 'Warnings') + ' (' + list.length + ')</div>' +
      '<table class="o_list_table tx-xs"><thead><tr><th style="width:60px">Row</th><th>Reason</th></tr></thead><tbody>' +
      list.slice(0, 200).map(function (x) { return '<tr><td>' + Safe.esc(x.row) + '</td><td>' + Safe.esc(x.msg) + '</td></tr>'; }).join('') +
      (list.length > 200 ? '<tr><td></td><td>... and ' + (list.length - 200) + ' more</td></tr>' : '') + '</tbody></table>';
  }
  var body = '<div class="alert alert-info">' + Safe.esc(fname) + ' - ' + (next ? '<b>' + Safe.esc(summary) + '</b>. Nothing is saved until you press Apply; a backup file of the current data is saved first.' : '<b>Nothing was imported.</b> Fix the problems below and import again - the file is applied completely or not at all.') + '</div>' +
    '<div style="max-height:360px;overflow:auto">' + priceNotes() + rowsTable(rep.errors, 'err') + rowsTable(rep.warnings, 'warn') + '</div>';
  openDlg('Import ' + ({ brands: 'Brands', products: 'Products', prices: 'Prices', boms: 'Box templates' })[kind] + ' (CSV)', body, next ? function () { _applyMastersCsvAsk(); } : null, { ok: 'Apply', cancel: next ? 'Cancel' : 'Close', width: '640px' });
}
/* a prices file that moves prices by more than 25% or removes prices: ask once more, focus on Cancel */
function _applyMastersCsvAsk() {
  var k = _mastersCsvRisky;
  if (!k || typeof askConfirm !== 'function') { _applyMastersCsv(); return; }
  var parts = []; if (k.big) parts.push(k.big + (k.big === 1 ? ' price changes' : ' prices change') + ' by more than 25%'); if (k.removed) parts.push(k.removed + (k.removed === 1 ? ' price is' : ' prices are') + ' removed');
  askConfirm(parts.join(' and ') + '. Apply the import anyway? A backup file is saved first.', { title: 'Apply price import', okLabel: 'Apply import', danger: true }, function () { _applyMastersCsv(); });
}
function _applyMastersCsv() {
  if (!_need('edit_masters')) { _mastersCsvPending = null; return; }
  var p = _mastersCsvPending; _mastersCsvPending = null;
  if (!p) return;
  if (typeof MastersSrv !== 'undefined' && MastersSrv.on()) { _applyMastersCsvServer(p); return; }
  var before = _clone({ brands: DB.brands, products: DB.products, boms: DB.boms, prices: DB.prices, product_cats: DB.product_cats, bomGroups: DB.bomGroups, units: DB.units });
  preImportBackup('csv-' + p.kind);
  ['brands', 'products', 'boms', 'prices', 'product_cats', 'bomGroups', 'units'].forEach(function (k) { DB[k] = p.next[k]; });
  _migrateDB();
  if (!persistDB()) {
    Object.keys(before).forEach(function (k) { DB[k] = before[k]; });
    persistDB();
    dropSafetyCopy();
    closeMo();
    toast('Could not save the imported data; previous masters restored.', 8000, 'error');
    return;
  }
  dropSafetyCopy();
  closeMo();
  log('CSV import: ' + p.kind);
  toast(p.kind === 'prices' ? 'Backup saved, then prices imported.' : 'Import applied.', 4000, 'success');
  go(PAGE);
}

/* Server mode: the import was validated in the browser (js/store-utils.js); now it is written to the server, in this order: lists, brands, products,
   price cells (<= 1000 per request), templates. If the server refuses a call, sending stops there and the report says what was already saved. A CSV of
   the current data is downloaded first as the safety copy. */
function _applyMastersCsvServer(p) {
  exportMastersCSV(p.kind);
  MastersSrv.applyCsv(p.kind, p.next).then(function (r) {
    return MastersSrv.reload().then(function () { return r; });
  }).then(function (r) {
    closeMo();
    if (r.ok) { log('CSV import: ' + p.kind); toast((p.kind === 'prices' ? 'Backup saved, then prices imported' : 'Import applied') + (r.steps.length ? ': ' + r.steps.join(', ') : ' (nothing changed)') + '.', 6000, 'success'); return; }
    _showImportReport('Import stopped - the server refused a step', [MastersSrv.errText(r.error)], r.steps.length ? ['Already saved before that step: ' + r.steps.join(', ') + '. The rest of the file was NOT applied; fix the problem and import the file again (rows already saved are simply updated).'] : ['Nothing was saved.']);
  });
}

/* A settings card: rows is markup built by the callers (_srow / storage.js), title and hint are plain text. */
function settingsCard(title, hint, rows) {
  return '<div class="o_card o_card_flush mb4"><div class="card-hdr"><div><div class="card-hdr-title">'+esc(title)+'</div>'+(hint?'<div class="card-hdr-sub">'+esc(hint)+'</div>':'')+'</div></div>'+
    '<div class="appl-rows">'+Safe.raw(rows)+'</div></div>';
}

/* Settings > Data panel */
function _adminOnly() { if (typeof _userCan === 'function' && !_userCan('manage_users')) { toast('Only an administrator can do this.', 'warning'); return false; } return true; }
/* Server mode, Settings > Data: the export cards (js/srv-export.js). Administrator: lists + full company backup + files list; manager: lists only. Every label is a literal or ExportSrv text; handlers go through Safe.call. */
function _exportCards() {
  if (typeof ExportSrv === 'undefined' || !ExportSrv.canExport()) return '';
  var lists = ExportSrv.rows().map(function (r) {
    return '<div class="appl-section-row"><div class="appl-row-l"><div class="appl-row-t">' + Safe.esc(r.label) + '</div></div><div class="appl-row-r" style="display:flex;gap:6px;flex-wrap:wrap">' +
      r.buttons.map(function (b) { return '<button class="btn btn-secondary btn-sm" id="exp-' + Safe.attr(b.key) + '" onclick="' + Safe.call('exportServerDownload', b.key) + '">' + Safe.esc(b.label) + '</button>'; }).join('') + '</div></div>';
  }).join('');
  var status = '<div class="appl-section-row"><div class="appl-row-l"><div class="notice" id="exp-status" role="status" aria-live="polite" hidden></div></div></div>';
  var out = settingsCard('Export lists (CSV)', 'Straight from the database for the company you are in, with cost columns. Opens in Excel; text that looks like a formula is marked with a leading apostrophe.', lists + status);
  if (ExportSrv.canBackup()) {
    out += settingsCard('Company backup', 'One file with everything of this company: settings, masters, customers, quotes with their lines, product orders, notes, activity and people. Keep it somewhere safe: it holds cost prices and customer details.',
      '<div class="appl-section-row"><div class="appl-row-l"><div class="appl-row-t">Full company backup (JSON)</div><div class="appl-row-d">A copy of the data for checking; restoring it is done by the developer. Files (logo, customer documents) are listed in it, not included: download the logo and the documents from the app and keep them yourself until a nightly copy is set up.</div></div>' +
        '<div class="appl-row-r"><button class="btn btn-secondary" id="exp-company" onclick="' + Safe.call('exportServerDownload', 'company') + '">Download full company backup (JSON)</button></div></div>' +
      '<div class="appl-section-row"><div class="appl-row-l"><div class="appl-row-t">Files list</div><div class="appl-row-d">Which logo and customer documents exist, with their size and checksum. No file contents.</div></div>' +
        '<div class="appl-row-r"><button class="btn btn-secondary" id="exp-files" onclick="' + Safe.call('exportServerDownload', 'files') + '">Files manifest (JSON)</button></div></div>');
  }
  return out;
}
function rDataSettings() {
  if (typeof _userCan === 'function' && !_userCan('manage_users')) {
    return (typeof MastersSrv !== 'undefined' && MastersSrv.on()) ? _exportCards() : '';      // a manager (server mode) gets the export lists only
  }
  var kinds = [['brands', 'Brands'], ['products', 'Products'], ['prices', 'Prices (matrix)'], ['boms', 'BOM templates']];
  var used = storageUsage();
  var side = listStoredSideCopies();
  var quota = 5 * 1048576, pct = Math.min(100, Math.round(used / quota * 100)), warn = pct >= 70;
  var usage = '<div class="appl-section-row"><div class="appl-row-l"><div class="appl-row-t">Browser storage used</div>' +
      '<div class="appl-row-d">About 5 MB is available in this browser. Large customer documents use most of it. Export a backup before it gets full.</div>' +
      '<div class="prog mt1" role="progressbar" aria-label="Browser storage used" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><div class="prog-fill ' + (pct >= 90 ? 'pf-low' : warn ? 'pf-a' : 'pf-ok') + '" style="width:' + pct + '%"></div></div>' +
      (warn ? '<div class="alert alert-warning mt2" id="storage-warn">Browser storage is ' + pct + '% full. Export a backup and remove large customer documents.</div>' : '') + '</div>' +
    '<div class="appl-row-r"><span class="badge ' + (warn ? 'badge-danger' : 'badge-primary') + '" id="storage-used">' + (used / 1048576).toFixed(2) + ' MB of about 5 MB (' + pct + '%)</span></div></div>';
  if (typeof MastersSrv !== 'undefined' && MastersSrv.on()) {      // server mode: the data lives on the server; the browser backup/restore below would only touch the local copy
    var skinds = [['brands', 'Brands'], ['products', 'Products'], ['prices', 'Prices (matrix)'], ['boms', 'BOM templates']];
    return settingsCard('Data and backup', 'Your data is kept on the server. Download your own backup copy regularly', '<div class="appl-section-row"><div class="appl-row-l"><div class="appl-row-t">Backup</div><div class="appl-row-d">Do not rely on an automatic copy: download the company backup below regularly (at least every week) and keep it somewhere safe. CSV lists are there too.</div></div></div>') +
      _exportCards() +
      settingsCard('Masters CSV', 'Load product data from Excel / CSV. A file is checked completely first and then saved on the server; errors list the row number.',
        skinds.map(function (k) {
          return '<div class="appl-section-row"><div class="appl-row-l"><div class="appl-row-t">' + Safe.esc(k[1]) + '</div></div><div class="appl-row-r" style="display:flex;gap:6px;flex-wrap:wrap">' +
            '<button class="btn btn-secondary btn-sm" onclick="' + Safe.call('downloadMastersTemplate', k[0]) + '">Template</button>' +
            '<button class="btn btn-secondary btn-sm" onclick="' + Safe.call('exportMastersCSV', k[0]) + '">Export</button>' +
            '<button class="btn btn-secondary btn-sm" onclick="' + Safe.call('importMastersCSV', k[0]) + '">Import CSV</button></div></div>';
        }).join(''));
  }
  return settingsCard('Data and backup', 'Complete backup of this company (masters, customers incl. documents, quotes, product orders, counters, company profile)',
      '<div class="appl-section-row"><div class="appl-row-l"><div class="appl-row-t">Export all data (JSON)</div><div class="appl-row-d">Download a full backup file. Keep it somewhere safe.</div></div>' +
        '<div class="appl-row-r"><button class="btn btn-secondary" onclick="exportAllDataJSON()">Export all data</button></div></div>' +
      '<div class="appl-section-row"><div class="appl-row-l"><div class="appl-row-t">Import backup (JSON)</div><div class="appl-row-d">Replaces ALL data of the current company after a full check. Nothing changes if the file has any problem.</div></div>' +
        '<div class="appl-row-r"><button class="btn btn-secondary" onclick="importDataJSON()">Import backup</button></div></div>' +
      usage) +
    settingsCard('Masters CSV', 'Load the real product data from Excel / CSV. A file is applied completely or not at all; errors list the row number.',
      kinds.map(function (k) {
        return '<div class="appl-section-row"><div class="appl-row-l"><div class="appl-row-t">' + Safe.esc(k[1]) + '</div></div><div class="appl-row-r" style="display:flex;gap:6px;flex-wrap:wrap">' +
          '<button class="btn btn-secondary btn-sm" onclick="' + Safe.call('downloadMastersTemplate', k[0]) + '">Template</button>' +
          '<button class="btn btn-secondary btn-sm" onclick="' + Safe.call('exportMastersCSV', k[0]) + '">Export</button>' +
          '<button class="btn btn-secondary btn-sm" onclick="' + Safe.call('importMastersCSV', k[0]) + '">Import CSV</button></div></div>';
      }).join('')) +
    (side.length ? settingsCard('Safety copies in this browser', 'Kept automatically before an import; delete them when you no longer need them.',
      side.map(function (s) {
        return '<div class="appl-section-row"><div class="appl-row-l"><div class="appl-row-t tx-xs" style="word-break:break-all">' + Safe.esc(s.key) + '</div><div class="appl-row-d">' + Math.round(s.size / 1024) + ' KB</div></div>' +
          '<div class="appl-row-r"><button class="btn btn-secondary btn-sm" data-k="' + Safe.esc(s.key) + '" onclick="downloadSideCopy(this.dataset.k)">Download</button> <button class="btn btn-secondary btn-sm text-danger" data-k="' + Safe.esc(s.key) + '" onclick="deleteSideCopy(this.dataset.k)">Delete</button></div></div>';
      }).join('')) : '');
}
function downloadSideCopy(key) {
  if (!_adminOnly()) return;
  if (!/_(corrupt_\d+|backup_pre_import)$/.test(String(key))) return;
  var raw = ''; try { raw = localStorage.getItem(key) || ''; } catch (e) { /* ignore */ }
  if (!raw) return;
  downloadFile(safeFileName(key) + '.json', raw, 'application/json');
}
function deleteSideCopy(key) {
  if (!_adminOnly()) return;
  if (!/_(corrupt_\d+|backup_pre_import)$/.test(String(key))) return;      // only the safety copies listed in Settings > Data
  askConfirm('Delete this safety copy permanently?', { title: 'Delete safety copy', okLabel: 'Delete copy', danger: true }, function () {
    try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
    go(PAGE);
  });
}

/* Company logo: ONLY base64 PNG / JPEG / WebP data URLs whose content matches the type, up to SU.MAX_LOGO_CHARS.
   No SVG (it can carry script), no GIF, no URL. Used by the backup import; the logo upload / profile code should call it too. */
function validLogoDataUrl(s) {
  return typeof s === 'string' && SU.checkDataUrl(s, SU.LOGO_MIMES, SU.MAX_LOGO_CHARS).ok;
}
