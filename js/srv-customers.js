/* Box Estimator - customers on the server (Phase 3, step S4).
 *
 * Loaded after js/session.js. In server mode the customer list and the customer documents live on the server; DB.customers is only a read cache:
 *   - the loader (Store.registerLoader) fills DB.customers after login and after a company switch (all pages up to a limit; "load more" past it)
 *   - customers.js saves / archives / deletes through the functions below, then writes the server's answer back into DB.customers by id
 *   - documents are uploaded as multipart, listed as metadata, and fetched as bytes only when somebody opens one (blob: URL, never a storage URL)
 * The cache keeps the shape the screens always had (type, gstType, payTerms, creditLimit, bank, archived ...); this file is the only place that
 * knows the server's names (customer_type, gst_type, pay_terms, credit_limit, bank_account, is_active ...).
 * Local mode (developer PC): nothing here runs. Every value that reaches the page is escaped by the callers (Safe.*).
 */
(function (root) {
  'use strict';

  var cfg = { page: 200, max: 2000 };   /* page = the server's page size limit; max = a company of this size loads whole, beyond it the list says so and offers "load more" (tests shrink both) */
  var MAX_DOC = 5 * 1024 * 1024;        /* mirrors the server: 5 MB */
  var DOC_TIMEOUT = 60000;
  var state = { status: 'idle', error: null, total: 0, cap: cfg.max, company: null, running: null };

  function Store() { return root.Store; }
  function inServer() { var s = Store(); return !!(s && s.mode === 'server' && typeof s.usesServer === 'function' && s.usesServer('customers')); }
  function cid() { var s = Store(); return s && s.session ? s.session.activeCompanyId : null; }
  function cache() { return (typeof DB !== 'undefined' && DB) ? DB : null; }
  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function sameId(a, b) { return String(a) === String(b); }

  /* ── names: server <-> screen ─────────────────────────────────────── */
  var TEXT_MAP = [   /* screen key, server key */
    ['firm', 'firm'], ['type', 'customer_type'], ['industry', 'industry'], ['phone', 'phone'], ['phone2', 'phone2'], ['email', 'email'], ['website', 'website'],
    ['address', 'address'], ['city', 'city'], ['state', 'state'], ['pin', 'pin'], ['country', 'country'], ['gstin', 'gstin'], ['gstType', 'gst_type'], ['pan', 'pan'],
    ['payTerms', 'pay_terms'], ['rating', 'rating'], ['priority', 'priority'], ['source', 'source'], ['salesperson', 'salesperson'],
    ['bank', 'bank_account'], ['ifsc', 'ifsc'], ['bankName', 'bank_name'], ['notes', 'notes']
  ];
  /* a screen key -> the screen field that shows its error (customers.js _CUST_FIELDS ids) */
  var FIELD_LABELS = { name: 'Name', firm: 'Firm', customer_type: 'Customer type', phone: 'Mobile', email: 'Email', gstin: 'GSTIN', pan: 'PAN', credit_limit: 'Credit limit',
    pin: 'PIN code', rating: 'Rating', priority: 'Priority', notes: 'Notes', address: 'Address', city: 'City', state: 'State', file: 'File', title: 'Name', doc_type: 'Type', reason: 'Reason' };

  function fromServer(row) {
    var c = { id: row.id, name: row.name || '' };
    TEXT_MAP.forEach(function (m) { c[m[0]] = row[m[1]] == null ? '' : String(row[m[1]]); });
    c.creditLimit = row.credit_limit == null ? '' : row.credit_limit;
    c.tags = Array.isArray(row.tags) ? row.tags.map(String) : [];
    if (row.is_active === false) c.archived = true;
    c.createdAt = typeof row.created_at === 'string' ? row.created_at.slice(0, 10) : '';
    c.updatedAt = row.updated_at || '';
    c.createdBy = row.created_by || '';
    if (typeof row.quote_count === 'number') c.quoteCount = row.quote_count;      /* counters: only when the server sends them; else the screens count from the loaded quotes / documents */
    if (typeof row.doc_count === 'number') c.docCount = row.doc_count;
    c.documents = [];                                    /* metadata only, fetched when the Documents tab opens; never file bytes */
    if (row.updated_at) { c._v = row.updated_at; c.updated_at = row.updated_at; }
    return c;
  }
  function trim(v) { return typeof v === 'string' ? v.trim() : (v == null ? '' : String(v)); }
  /* The body of a save. For an existing customer only the fields that changed (orig = the cached record) so a PATCH never rewrites what you did not touch. */
  function toServer(w, orig) {
    var b = {};
    function put(k, v, ov) { if (!orig || JSON.stringify(v) !== JSON.stringify(ov)) b[k] = v; }
    put('name', trim(w.name), orig && trim(orig.name));
    TEXT_MAP.forEach(function (m) {
      var v = trim(w[m[0]]);
      if (m[1] === 'gstin' || m[1] === 'pan') v = v.toUpperCase();
      put(m[1], v, orig && (m[1] === 'gstin' || m[1] === 'pan' ? trim(orig[m[0]]).toUpperCase() : trim(orig[m[0]])));
    });
    var cl = (w.creditLimit === '' || w.creditLimit == null) ? null : Number(w.creditLimit);
    var ocl = orig ? ((orig.creditLimit === '' || orig.creditLimit == null) ? null : Number(orig.creditLimit)) : null;
    put('credit_limit', cl, ocl);
    var tags = (Array.isArray(w.tags) ? w.tags : []).map(trim).filter(Boolean).slice(0, 30);
    put('tags', tags, orig && (orig.tags || []).map(trim).filter(Boolean).slice(0, 30));
    if (!orig) {                                         /* a new customer: empty optional texts are simply left out (the server's defaults) */
      Object.keys(b).forEach(function (k) { if (b[k] === '' || (Array.isArray(b[k]) && !b[k].length) || (k === 'credit_limit' && b[k] === null)) delete b[k]; });
    }
    return b;
  }
  function docFromServer(d) {
    return { id: d.id, type: d.doc_type || 'Other', name: d.title || d.doc_type || 'Document', added: typeof d.created_at === 'string' ? d.created_at.slice(0, 10) : '',
      size: d.size_bytes || 0, mime: d.mime_type || '', note: d.note || '', void: !!d.void_at, createdBy: d.created_by || '' };
  }

  /* ── the cache (DB.customers) ─────────────────────────────────────── */
  function cacheSet(rec) {
    var d = cache(); if (!d) return rec;
    if (!Array.isArray(d.customers)) d.customers = [];
    var i = d.customers.findIndex(function (x) { return sameId(x.id, rec.id); });
    if (i >= 0) { rec.documents = d.customers[i].documents && d.customers[i].documents.length ? d.customers[i].documents : rec.documents; d.customers[i] = rec; }
    else { d.customers.unshift(rec); state.total++; }
    return rec;
  }
  function cacheRemove(id) {
    var d = cache(); if (!d || !Array.isArray(d.customers)) return;
    var n = d.customers.length;
    d.customers = d.customers.filter(function (x) { return !sameId(x.id, id); });
    if (d.customers.length < n && state.total > 0) state.total--;
  }
  function find(id) { var d = cache(); return d && Array.isArray(d.customers) ? d.customers.find(function (x) { return sameId(x.id, id); }) : null; }

  /* ── load ─────────────────────────────────────────────────────────── */
  function loadAllPages() {
    var st = Store(), company = cid(), got = [], total = 0;
    state.status = 'loading'; state.error = null; state.company = company;
    function page(off) {
      return st.list('customers', { limit: cfg.page, offset: off }).then(function (r) {
        got = got.concat(r.rows); total = r.total;
        if (got.length < total && got.length < state.cap && r.rows.length) return page(got.length);
      });
    }
    var p = page(0).then(function () {
      if (cid() !== company) return;                     /* the company was switched while this was loading: the new company has its own load */
      var d = cache(); if (d) d.customers = got.map(fromServer);
      state.total = total; state.status = 'ok';
    }, function (e) {
      if (cid() === company) { state.status = 'error'; state.error = e; var d = cache(); if (d) d.customers = []; }
      throw e;
    });
    state.running = p;
    var done = function () { if (state.running === p) state.running = null; };
    p.then(done, done);
    return p;
  }
  function load() { return inServer() ? loadAllPages() : Promise.resolve(); }
  /* more than the cap exist: raise the cap and read again (the order is stable: name, then id) */
  function loadMore() { state.cap += cfg.max; return load(); }
  /* everything (an export): raise the cap until all are loaded or 20000. Resolves true when the cache holds every customer. */
  function loadEverything() {
    function step(n) { return partial() && n < 9 ? loadMore().then(function () { return step(n + 1); }) : Promise.resolve(!partial()); }
    return step(0);
  }
  /* the list is only part of the data: ask the server and add what is not cached yet */
  function search(q) {
    q = String(q || '').trim();
    if (!q || !partial()) return Promise.resolve(0);
    return Store().list('customers', { q: q, limit: 50 }).then(function (r) {
      var added = 0;
      r.rows.forEach(function (row) { if (!find(row.id)) { var d = cache(); if (d) { d.customers.push(fromServer(row)); added++; } } });
      return added;
    });
  }
  function partial() { var d = cache(); return inServer() && state.status === 'ok' && !!d && state.total > (d.customers || []).length; }

  /* ── customers: save / archive / delete ───────────────────────────── */
  /* w = the working copy from the editor, orig = the cached record being edited (or null for a new customer). Resolves to the cached (mapped) record. */
  function save(w, orig) {
    var body = toServer(w, orig);
    if (orig) {
      if (!Object.keys(body).length) return Promise.resolve({ unchanged: true, record: orig });
      body.id = orig.id; body._v = orig._v || orig.updated_at;
    }
    return Store().save('customers', body, { quiet: true }).then(function (row) {
      var rec = cacheSet(fromServer(row));
      if (orig && sameId(orig.id, rec.id) && orig.documents && orig.documents.length) rec.documents = orig.documents;
      return { unchanged: false, record: rec };
    });
  }
  function setActive(id, active) {
    var cur = find(id);
    if (!cur) return Promise.reject(new Error('Customer not found.'));
    return Store().save('customers', { id: cur.id, _v: cur._v, is_active: !!active }, { quiet: true }).then(function (row) { return cacheSet(fromServer(row)); });
  }
  function reloadOne(id) {
    return Store().get('customers', id).then(function (row) { return cacheSet(fromServer(row)); });
  }
  function remove(id) {
    return Store().remove('customers', id, { quiet: true }).then(function () { cacheRemove(id); });
  }

  /* ── documents ────────────────────────────────────────────────────── */
  function sniff(b) {
    if (!b || b.length < 4) return '';
    if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'application/pdf';
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
    if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
    return '';
  }
  var EXT = { 'application/pdf': '.pdf', 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };
  function head(blob) { return blob.slice(0, 12).arrayBuffer().then(function (ab) { return new Uint8Array(ab); }); }
  /* Client-side check before anything is sent (the server checks again): size, and what the first bytes say the file is. Resolves { ok, mime, reason }. */
  function checkFile(file) {
    if (!file) return Promise.resolve({ ok: false, reason: 'Choose a file to attach.' });
    if (!file.size) return Promise.resolve({ ok: false, reason: 'This file is empty.' });
    if (file.size > MAX_DOC) return Promise.resolve({ ok: false, reason: 'This file is ' + (Math.round(file.size / 104857.6) / 10) + ' MB. The limit is 5 MB.' });
    return head(file).then(function (b) {
      var mime = sniff(b);
      return mime ? { ok: true, mime: mime } : { ok: false, reason: 'Only real PDF, JPG, PNG or WebP files can be attached. This file is something else.' };
    });
  }

  /* One authenticated request that Store.request does not cover (multipart in, bytes out). Same headers as the Store; errors are Store.ApiError objects. */
  function rawRequest(method, path, o) {
    o = o || {};
    var st = Store(), f = root.fetch;
    if (!f) return Promise.reject(new st.NetworkError('Cannot reach the server.', { write: method !== 'GET' }));
    var h = { 'Accept': o.blob ? '*/*' : 'application/json', 'X-Requested-With': 'XMLHttpRequest' };
    if (method !== 'GET' && st.session && st.session.csrf) h['X-CSRF-Token'] = st.session.csrf;
    if (st.session && st.session.activeCompanyId != null && st.session.activeCompanyId !== '') h['X-Estimator-Company'] = String(st.session.activeCompanyId);
    var ctl = typeof root.AbortController === 'function' ? new root.AbortController() : null, timedOut = false;
    var timer = ctl ? root.setTimeout(function () { timedOut = true; ctl.abort(); }, DOC_TIMEOUT) : null;
    var init = { method: method, headers: h, credentials: 'same-origin', cache: 'no-store' };
    if (o.body) init.body = o.body;                      /* FormData: the browser sets the multipart boundary itself */
    if (ctl) init.signal = ctl.signal;
    var write = method !== 'GET';
    return Promise.resolve().then(function () { return f(st.apiBase + '/' + path, init); }).then(function (res) {
      if (timer) root.clearTimeout(timer);
      if (res.ok) return o.blob ? res.blob().then(function (b) { return { blob: b, type: res.headers.get('content-type') || '' }; }) : res.text().then(function (t) { return t ? JSON.parse(t) : null; });
      return res.text().then(function (t) {
        var data = null; try { data = t ? JSON.parse(t) : null; } catch (e) { data = null; }
        var msg = isObj(data) && typeof data.error === 'string' ? data.error : (res.status >= 500 ? 'The server had a problem. Try again in a moment.' : 'Request failed.');
        var e = new st.ApiError(res.status, msg, { body: data, code: isObj(data) && typeof data.code === 'string' ? data.code : '', write: write, fields: isObj(data) && isObj(data.fields) ? data.fields : null });
        e.kind = res.status === 400 || res.status === 422 ? 'validation' : res.status === 401 ? 'unauth' : res.status === 403 ? 'forbidden' : res.status === 404 ? 'notfound' : res.status === 409 ? 'conflict' : res.status >= 500 ? 'server' : 'api';
        if (res.status === 413) { e.kind = 'validation'; e.message = 'The file is too big. The limit is 5 MB.'; }
        throw e;
      });
    }, function () {
      if (timer) root.clearTimeout(timer);
      throw timedOut ? new st.TimeoutError(undefined, { write: write }) : new st.NetworkError(undefined, { write: write });
    }).catch(function (e) {
      if (e && e.status === 401) { try { st.list('customers', { limit: 1 }).catch(function () { /* the 401 makes the Store end the session */ }); } catch (x) { /* ignore */ } }
      throw e;
    });
  }
  function docPath(id, docId, tail) { return 'customers/' + encodeURIComponent(String(id)) + '/documents' + (docId != null ? '/' + encodeURIComponent(String(docId)) : '') + (tail || ''); }
  function listDocs(id) {
    return Store().action('customers', id, 'documents', undefined, { method: 'GET', quiet: true }).then(function (rows) { return (Array.isArray(rows) ? rows : []).map(docFromServer); });
  }
  /* meta = { type, name, note }. Resolves the new document's metadata. */
  function uploadDoc(id, file, meta) {
    return checkFile(file).then(function (chk) {
      if (!chk.ok) { var e = new (Store().ApiError)(0, chk.reason, { fields: { file: chk.reason } }); e.kind = 'validation'; throw e; }
      var fd = new root.FormData();
      fd.append('doc_type', meta && meta.type ? String(meta.type) : 'Other');
      if (meta && meta.name) fd.append('title', String(meta.name));
      if (meta && meta.note) fd.append('note', String(meta.note));
      fd.append('file', file, 'upload');                 /* the name is the server's business: it picks its own file name */
      return rawRequest('POST', docPath(id), { body: fd });
    }).then(function (d) {
      var c = find(id); if (c && typeof c.docCount === 'number') c.docCount++;
      return docFromServer(d);
    });
  }
  /* The bytes of one document as a Blob. The Blob's type is what the first bytes say (never the header, never the name), so a wrong type can not run on this origin. */
  function docBlob(id, docId) {
    return rawRequest('GET', docPath(id, docId, '/file'), { blob: true }).then(function (r) {
      return head(r.blob).then(function (b) {
        var mime = sniff(b);
        if (!mime) { var e = new (Store().ApiError)(0, 'This document is not a valid PDF, JPG, PNG or WebP file and was not opened.', {}); e.kind = 'validation'; throw e; }
        return { blob: new root.Blob([r.blob], { type: mime }), mime: mime, ext: EXT[mime] };
      });
    });
  }
  function voidDoc(id, docId, reason) {
    return Store().action('customers', id, 'documents/' + encodeURIComponent(String(docId)), { reason: reason }, { method: 'DELETE', quiet: true }).then(function () {
      var c = find(id); if (c && c.docCount > 0) c.docCount--;
    });
  }

  /* ── messages for a form ──────────────────────────────────────────── */
  /* { text, fields: {serverKey: message}, stale: bool, dup: bool } from any error of the calls above */
  function explain(e) {
    var st = Store();
    var out = { text: st ? st.messageFor(e) : String(e && e.message || 'Something went wrong.'), fields: {}, stale: !!(e && e.kind === 'stale'), dup: !!(e && e.status === 409 && e.code === 'exists'), kind: e && e.kind };
    if (e && isObj(e.fields)) Object.keys(e.fields).forEach(function (k) { out.fields[k] = String(e.fields[k]); });
    if (out.dup && !out.fields.gstin) out.fields.gstin = out.text;
    if (e && e.status === 409 && e.code === 'in_use') out.count = e.body && e.body.count;
    return out;
  }

  var api = {
    install: install, load: load, loadMore: loadMore, loadEverything: loadEverything, search: search, partial: partial,
    status: function () { return state.status; }, error: function () { return state.error; }, total: function () { return state.total; }, loaded: function () { var d = cache(); return d && d.customers ? d.customers.length : 0; },
    fromServer: fromServer, toServer: toServer, docFromServer: docFromServer, find: find, cacheSet: cacheSet, cacheRemove: cacheRemove,
    save: save, setActive: setActive, reloadOne: reloadOne, remove: remove,
    listDocs: listDocs, uploadDoc: uploadDoc, docBlob: docBlob, voidDoc: voidDoc, checkFile: checkFile, sniff: sniff,
    explain: explain, labels: FIELD_LABELS, ext: EXT, MAX_DOC: MAX_DOC, config: function (o) { if (o && o.page > 0) cfg.page = o.page; if (o && o.max > 0) { cfg.max = o.max; state.cap = o.max; } return { page: cfg.page, max: cfg.max }; },
    inServer: inServer
  };

  /* the loader and the "this entity comes from the server" switch; safe to call twice (Store.reset() in a test wipes both) */
  function install() {
    var st = Store();
    if (!st || typeof st.registerLoader !== 'function') return api;
    st.registerLoader('customers', function () { return load(); });
    st.useServer(['customers']);
    return api;
  }
  install();

  root.SrvCustomers = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
