/* Box Estimator - export and backup downloads on the server (Phase 3, step S13).
 *
 * Loaded after js/srv-sales.js. In server mode Settings > Data offers, for an administrator or manager, one CSV per list straight from the
 * database (customers, quotes and their lines, product orders, masters, activity, people) and, for an administrator, the
 * full company backup (one JSON document) and the list of stored files. The existing "Export CSV" buttons on the list pages are untouched: they
 * still export what is loaded in the page.
 *
 *   - the browser asks the API with its own session (same headers as the Store), reads the answer, makes a Blob and a temporary object URL and
 *     clicks a link: never a storage address, never a key; nothing is kept in the browser (no browser storage, no copy of the file)
 *   - one export at a time (Store.guard): a double click is the same download, and the server allows 10 a minute per person (429)
 *   - role gate here is a convenience only; the API answers 403 to anyone else, whatever this file does
 *   - the answer must really be a CSV or JSON file (content type) with a plain file name; anything else is refused, not saved
 * Local mode (developer PC): nothing here runs.
 */
(function (root) {
  'use strict';

  var TIMEOUT = 120000;
  var state = { busy: null, last: null };

  function Store() { return root.Store; }
  function inServer() { var s = Store(); return !!(s && s.mode === 'server'); }
  function role() { var s = Store(); return s && s.session && typeof s.session.role === 'string' ? s.session.role : ''; }
  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }

  /* every download: key -> API path, who may ask, the kind of file to expect */
  var REQ = {
    'customers':             { path: 'export/customers',                        who: 'manage', label: 'Customers' },
    'quotes':                { path: 'export/quotes',                           who: 'manage', label: 'Quotes' },
    'quotes-lines':          { path: 'export/quotes?part=lines',                who: 'manage', label: 'Quote lines' },
    'purchase-orders':       { path: 'export/purchase-orders',                  who: 'manage', label: 'Product orders' },
    'purchase-orders-lines': { path: 'export/purchase-orders?part=lines',       who: 'manage', label: 'Product order lines' },
    'brands':                { path: 'export/brands',                           who: 'manage', label: 'Brands' },
    'products':              { path: 'export/products',                         who: 'manage', label: 'Products' },
    'prices':                { path: 'export/prices',                           who: 'manage', label: 'Prices' },
    'pricelists':            { path: 'export/pricelists',                       who: 'manage', label: 'Pricelists' },
    'pricelists-lines':      { path: 'export/pricelists?part=lines',            who: 'manage', label: 'Pricelist prices' },
    'bom-templates':         { path: 'export/bom-templates',                    who: 'manage', label: 'BOM templates' },
    'bom-templates-lines':   { path: 'export/bom-templates?part=lines',         who: 'manage', label: 'BOM template lines' },
    'activity':              { path: 'export/activity',                         who: 'manage', label: 'Activity' },
    'users':                 { path: 'export/users',                            who: 'admin',  label: 'People' },
    'company':               { path: 'export/company',                          who: 'admin',  label: 'Company backup', json: true },
    'files':                 { path: 'export/files',                            who: 'admin',  label: 'Files list',     json: true }
  };

  function canExport() { return inServer() && (role() === 'admin' || role() === 'manager'); }
  function canBackup() { return inServer() && role() === 'admin'; }
  function allowed(req) { return req.who === 'admin' ? canBackup() : canExport(); }

  /* the rows of the Data panel for this role: [{label, buttons:[{key, label}]}] (text only; storage.js escapes it) */
  function rows() {
    if (!canExport()) return [];
    /* an administrator has the "Masters CSV" card (the files Import reads), so brands, products, prices and BOMs are not offered here a second time */
    var masters = [{ key: 'brands', label: 'Brands' }, { key: 'products', label: 'Products' }, { key: 'prices', label: 'Prices' },
      { key: 'pricelists', label: 'Pricelists' }, { key: 'pricelists-lines', label: 'Pricelist prices' }, { key: 'bom-templates', label: 'BOMs' }, { key: 'bom-templates-lines', label: 'BOM lines' }];
    if (canBackup()) masters = masters.filter(function (b) { return /^pricelists/.test(b.key); });
    var out = [
      { label: 'Customers', buttons: [{ key: 'customers', label: 'Export CSV' }] },
      { label: 'Quotes', buttons: [{ key: 'quotes', label: 'Export CSV' }, { key: 'quotes-lines', label: 'Lines CSV' }] },
      { label: 'Product orders', buttons: [{ key: 'purchase-orders', label: 'Export CSV' }, { key: 'purchase-orders-lines', label: 'Lines CSV' }] },
      { label: 'Masters', buttons: masters },
      { label: 'Activity log', buttons: [{ key: 'activity', label: 'Export CSV' }] }
    ];
    if (canBackup()) out.push({ label: 'People', buttons: [{ key: 'users', label: 'Export CSV' }] });
    return out;
  }

  /* ── errors: Store.ApiError objects with the Store's kinds ─────────── */
  function apiError(status, message, extra) {
    var st = Store(), e = new st.ApiError(status, message, extra || {});
    e.kind = status === 400 || status === 422 ? 'validation' : status === 401 ? 'unauth' : status === 403 ? 'forbidden' : status === 404 ? 'notfound' : status === 409 ? 'conflict' : status === 429 ? 'ratelimit' : status >= 500 ? 'server' : 'api';
    if (status === 409 && /switched company|another tab/i.test(message)) e.kind = 'company';
    return e;
  }
  function localError(message) { var st = Store(), e = new st.ApiError(-2, message, {}); e.kind = 'local'; return e; }
  function explain(e) {
    var st = Store();
    if (e && e.kind === 'ratelimit') return (e.message && e.message !== 'Request failed.') ? e.message : 'Too many exports. Try again in ' + (e.retryAfter || 60) + ' seconds.';
    if (e && e.kind === 'unauth') return 'Your session has ended. Sign in again.';
    if (e && e.kind === 'local') return e.message;
    return st ? st.messageFor(e) : String(e && e.message || 'The action did not finish. Reload, check the record, then try again.');
  }

  /* ── the request ──────────────────────────────────────────────────── */
  function fileNameOf(res, key) {
    var cd = res.headers.get('content-disposition') || '', m = /filename="([^"]{1,200})"/.exec(cd);
    var name = m ? m[1].replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 120) : '';
    var want = REQ[key].json ? /\.json$/i : /\.csv$/i;
    if (!name || !want.test(name) || /^\.+/.test(name)) name = key + '_' + new Date().toISOString().slice(0, 10) + (REQ[key].json ? '.json' : '.csv');
    return name;
  }
  function readBody(res, onProgress) {
    var total = parseInt(res.headers.get('content-length'), 10) || 0;
    var type = res.headers.get('content-type') || '';
    if (!(res.body && typeof res.body.getReader === 'function')) {
      return res.blob().then(function (b) { onProgress(b.size, total); return { blob: b, size: b.size }; });
    }
    var reader = res.body.getReader(), parts = [], got = 0;
    return (function pump() {
      return reader.read().then(function (r) {
        if (r.done) return { blob: new root.Blob(parts, { type: type }), size: got };
        parts.push(r.value); got += r.value.length; onProgress(got, total);
        return pump();
      });
    })();
  }
  function fetchFile(key, onProgress) {
    var st = Store(), req = REQ[key], f = root.fetch;
    if (!f) return Promise.reject(new st.NetworkError('Cannot reach the server.', { write: false }));
    var h = { 'Accept': req.json ? 'application/json' : 'text/csv', 'X-Requested-With': 'XMLHttpRequest' };
    if (st.session && st.session.activeCompanyId != null && st.session.activeCompanyId !== '') h['X-Estimator-Company'] = String(st.session.activeCompanyId);
    var ctl = typeof root.AbortController === 'function' ? new root.AbortController() : null, timedOut = false;
    var timer = ctl ? root.setTimeout(function () { timedOut = true; ctl.abort(); }, TIMEOUT) : null;
    var init = { method: 'GET', headers: h, credentials: 'same-origin', cache: 'no-store' };
    if (ctl) init.signal = ctl.signal;
    function done() { if (timer) root.clearTimeout(timer); }
    return Promise.resolve().then(function () { return f(st.apiBase + '/' + req.path, init); }).then(function (res) {
      if (!res.ok) {
        done();
        return res.text().then(function (t) {
          var data = null; try { data = t ? JSON.parse(t) : null; } catch (x) { data = null; }
          var msg = isObj(data) && typeof data.error === 'string' ? data.error : (res.status >= 500 ? 'The server had a problem. Reload and check whether it was saved, then try again. If it happens again, tell your administrator.' : 'Request failed.');
          var ra = parseInt(res.headers.get('retry-after'), 10);
          throw apiError(res.status, msg, { body: null, code: isObj(data) && typeof data.code === 'string' ? data.code : '', write: false, retryAfter: ra > 0 ? ra : undefined });
        });
      }
      var type = (res.headers.get('content-type') || '').toLowerCase();
      if (type.indexOf(req.json ? 'application/json' : 'text/csv') !== 0) { done(); throw localError('The server answered with something this page cannot save.'); }
      return readBody(res, onProgress).then(function (body) {
        done();
        var n = parseInt(res.headers.get('x-export-rows'), 10);
        return { blob: body.blob, size: body.size, rows: n >= 0 ? n : null, filename: fileNameOf(res, key) };
      });
    }, function (e) {
      done();
      if (e && e.status !== undefined && e.kind) throw e;
      throw timedOut ? new st.TimeoutError('The export took too long. Try again.', { write: false }) : new st.NetworkError(undefined, { write: false });
    }).catch(function (e) {
      if (e && e.status === 401) { try { st.bootstrap({ quiet: true }).catch(function () { /* the 401 makes the Store end the session */ }); } catch (x) { /* ignore */ } }
      throw e;
    });
  }
  function saveBlob(blob, filename) {
    var url = root.URL.createObjectURL(blob), a = root.document.createElement('a');
    a.href = url; a.download = filename; a.rel = 'noopener';
    root.document.body.appendChild(a); a.click(); root.document.body.removeChild(a);
    root.setTimeout(function () { try { root.URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 10000);
  }

  /* ── the status line and the buttons of the panel ─────────────────── */
  function setStatus(text, kind) {
    var el = root.document && root.document.getElementById ? root.document.getElementById('exp-status') : null;
    if (!el) return;
    el.textContent = text || '';
    el.className = 'notice' + (kind ? ' ' + kind : '');
    el.hidden = !text;
  }
  function setBusy(key) {
    state.busy = key;
    Object.keys(REQ).forEach(function (k) {
      var b = root.document && root.document.getElementById ? root.document.getElementById('exp-' + k) : null;
      if (!b) return;
      b.disabled = !!key;
      if (b.setAttribute) { if (key === k) b.setAttribute('aria-busy', 'true'); else if (b.removeAttribute) b.removeAttribute('aria-busy'); }
    });
  }
  function kb(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }

  /* Downloads one export. Resolves { filename, rows, size }; rejects with a Store.ApiError. One at a time: a second call while one runs is the same promise. */
  function download(key) {
    var req = REQ[key];
    if (!req) return Promise.reject(localError('Unknown export.'));
    if (!allowed(req)) return Promise.reject(localError(req.who === 'admin' ? 'Only an administrator can do this.' : 'Only an administrator or manager can export.'));
    return Store().guard('export', function () {
      setBusy(key);
      setStatus('Preparing ' + req.label + '...', '');
      return fetchFile(key, function (got, total) {
        setStatus('Receiving ' + req.label + ': ' + kb(got) + (total ? ' of ' + kb(total) : '') + '...', '');
      }).then(function (r) {
        saveBlob(r.blob, r.filename);
        state.last = { key: key, filename: r.filename, rows: r.rows, size: r.size, at: Date.now() };       // facts only: the file itself is not kept
        var out = { filename: r.filename, rows: r.rows, size: r.size };
        out.message = 'Downloaded ' + r.filename + (r.rows !== null ? ' (' + r.rows + ' row' + (r.rows === 1 ? '' : 's') + ', ' + kb(r.size) + ')' : ' (' + kb(r.size) + ')') + '.';
        setStatus(out.message, 'ok');
        return out;
      }).then(function (r) { setBusy(null); return r; }, function (e) { setBusy(null); throw e; });
    });
  }
  /* The button handler: never rejects, tells the person what happened. */
  function run(key) {
    return download(key).then(function (r) {
      if (typeof root.toast === 'function') root.toast(r.message, 'success');
      return r;
    }, function (e) {
      var msg = explain(e);
      setStatus(msg, 'warn');
      if (typeof root.toast === 'function' && !(e && e.toasted)) root.toast(msg, 'error');
      return null;
    });
  }

  var api = {
    on: inServer, canExport: canExport, canBackup: canBackup, rows: rows, download: download, run: run, explain: explain,
    keys: function () { return Object.keys(REQ); }, label: function (k) { return REQ[k] ? REQ[k].label : ''; },
    last: function () { return state.last; }, busy: function () { return state.busy; }, requests: REQ
  };
  root.ExportSrv = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);

/* handlers of the Data panel (storage.js builds the buttons with Safe.call) */
function exportServerDownload(key) {
  if (typeof ExportSrv === 'undefined') return;
  ExportSrv.run(String(key));
}
