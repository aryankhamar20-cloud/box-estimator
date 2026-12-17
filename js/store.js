/* Box Estimator - Store: the ONE place that talks to the server (Phase 3, step S2).     UMD, no dependencies.
 *
 *   Store.mode                      'local' | 'server'     (server = real login + /api ; local = the PIN prototype, developer PC only)
 *   Store.init({apiBase, mode, ...})  configure (tests / config.js); Store.autoInit() reads window.ESTIMATOR_API, ?api=1, ms_api_mode
 *   Store.login(email, password)    POST auth/login            Store.logout()   Store.me()   Store.changePassword(cur, next)   Store.forgotPassword(email)   Store.resetPassword(token, password)
 *   Store.bootstrap()               GET bootstrap -> { profile, role, canSeeCost, permissions, companies, activeCompanyId, settings, raw }
 *   Store.switchCompany(id)         POST companies/switch
 *   Store.list(entity, query)       -> { rows, total }          Store.get(entity, id)
 *   Store.save(entity, record, {expectedUpdatedAt})   no id = POST, id = PATCH/PUT with expected_updated_at (409 -> StaleError)
 *   Store.remove(entity, id, {reason, expectedUpdatedAt})        Store.action(entity, id, name, payload, {method})
 *   Store.upload(entity, id, name, formData, {method, expectStale})   multipart POST (logo, documents): Store.upload('settings', null, 'logo', fd)
 *   Store.preview(quote, {quoteId, reprice})                      server totals (role without cost); latest call wins
 *   Store.useServer(['customers'])  flip entities from the local blob to the server (default: none)
 *   Store.on('busy' | 'error' | 'unauth' | 'mustchange' | 'conflict' | 'offline' | 'saved' | 'removed' | 'company' | 'forbidden' | 'accesschanged', fn)  ->  returns an off() function
 *   Store.guard(buttonOrKey, fn)    disables the button while fn runs; a second click while it runs is ignored
 *   Store.installUI({toast})        global progress bar + error toast (DOM + the app's toast helper)
 *
 * Rules the server contract (docs/phase3/API_CONTRACT.md) gives and this file enforces:
 *   - the browser never sends a company id with a read or write: header X-Estimator-Company only (a stale tab gets 409)
 *   - updated_at is kept VERBATIM in rec._v and sent back as expected_updated_at (microseconds + offset: never parsed)
 *   - saves of the same record run one after the other; at most 6 requests in flight; an identical save that is already
 *     in flight returns the same promise (a double click cannot create two records)
 *   - only GET is retried (network error / timeout / 502-504); a write that failed is never repeated silently
 *   - a 401 anywhere (except auth/login) ends the session: the 'unauth' event returns the app to the login screen, with ONE sentence
 *     (SESSION_ENDED) whatever text the server sent; a 403 is "forbidden" (the server's sentence), a 409 company_changed is "company"
 *   - a 403 with code must_change_password (a temporary or reset password) emits 'mustchange': the app shows a blocking
 *     "Choose a new password" dialog; session.mustChange stays true until Store.changePassword succeeds
 *   - the CSRF token lives ONLY in S.session.csrf (memory): it is never written to localStorage, sessionStorage, a cookie or the URL
 *   - no key of any kind is ever held here: the session cookie is HttpOnly and set by the server
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.Store = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* errors                                                               */
  /* ------------------------------------------------------------------ */
  function ApiError(status, message, extra) {
    this.name = 'ApiError'; this.status = status; this.message = message || 'Request failed.';
    this.kind = 'api'; this.code = ''; this.fields = null; this.retryAfter = 0; this.body = null; this.toasted = false;
    if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) this[k] = extra[k];
    if (Error.captureStackTrace) Error.captureStackTrace(this, ApiError);
  }
  ApiError.prototype = Object.create(Error.prototype); ApiError.prototype.constructor = ApiError;

  function StaleError(message, extra) { ApiError.call(this, 409, message || 'Someone else changed this: reload.', extra); this.name = 'StaleError'; this.kind = 'stale'; }
  StaleError.prototype = Object.create(ApiError.prototype); StaleError.prototype.constructor = StaleError;

  function NetworkError(message, extra) { ApiError.call(this, 0, message || 'Cannot reach the server.', extra); this.name = 'NetworkError'; this.kind = 'network'; }
  NetworkError.prototype = Object.create(ApiError.prototype); NetworkError.prototype.constructor = NetworkError;

  function TimeoutError(message, extra) { NetworkError.call(this, message || 'The server took too long to answer.', extra); this.name = 'TimeoutError'; this.kind = 'timeout'; }
  TimeoutError.prototype = Object.create(NetworkError.prototype); TimeoutError.prototype.constructor = TimeoutError;

  function SupersededError() { ApiError.call(this, -1, 'Replaced by a newer request.'); this.name = 'SupersededError'; this.kind = 'superseded'; }
  SupersededError.prototype = Object.create(ApiError.prototype); SupersededError.prototype.constructor = SupersededError;

  var SESSION_ENDED = 'Your session has ended. Please sign in again.';
  var MUST_CHANGE = 'must_change_password';

  function LocalError(message) { ApiError.call(this, -2, message); this.name = 'LocalError'; this.kind = 'local'; }
  LocalError.prototype = Object.create(ApiError.prototype); LocalError.prototype.constructor = LocalError;

  /* ------------------------------------------------------------------ */
  /* entities: entity name -> route                                       */
  /*   update: PATCH (default) | PUT      wrap: body key for the record     */
  /*   local: key in the local DB blob (js/storage.js)  serverOnly: no local driver exists                         */
  /* ------------------------------------------------------------------ */
  var ENTITIES = {
    customers:      { path: 'customers', local: 'customers', prefix: 'cu' },
    quotes:         { path: 'quotes', update: 'PUT', wrap: 'quote', local: 'quotes', prefix: 'q' },
    purchaseOrders: { path: 'purchase-orders', local: 'purchases', prefix: 'po' },
    brands:         { path: 'brands', local: 'brands', prefix: 'b' },
    products:       { path: 'products', local: 'products', prefix: 'p' },
    units:          { path: 'units', serverOnly: true },
    categories:     { path: 'product-categories', serverOnly: true },
    bomGroups:      { path: 'bom-groups', serverOnly: true },
    bomTemplates:   { path: 'bom-templates', update: 'PUT', local: 'boms', prefix: 't' },
    bomImages:      { path: 'bom-images', serverOnly: true },                            /* which templates have a cover image; POST / DELETE go to bom-templates/{id}/image */
    pricelists:     { path: 'pricelists', local: 'pricelists', prefix: 'pl' },
    prices:         { path: 'prices', update: 'PUT', singleton: true },                 /* the price matrix: GET prices, PUT prices {cells:[...]} (js/srv-masters.js) */
    kits:           { path: 'kits', update: 'PUT', local: 'kits', prefix: 'k' },            /* named sets of BOM templates added to a quote in one click (js/masters.js) */
    specFields:     { path: 'spec-fields', update: 'PUT', singleton: true, serverOnly: true },   /* BOM specification fields: {fields, updated_at, available} (js/spec-master.js keeps them in DB.specFields in local mode) */
    priceModels:    { path: 'price-models', serverOnly: true },                          /* model-wise prices (part code / model no / cat no) */
    sellPrices:     { path: 'sell-prices', serverOnly: true },                           /* role user: sell rates instead of cost */
    users:          { path: 'users', serverOnly: true },
    companies:      { path: 'companies', serverOnly: true },
    settings:       { path: 'settings', singleton: true, serverOnly: true },
    drafts:         { path: 'drafts', update: 'PUT', keyed: true, serverOnly: true },
    dashboard:      { path: 'dashboard', singleton: true, serverOnly: true },
    activity:       { path: 'activity', serverOnly: true }
  };
  var SERVER_KEYS = ['id', 'created_at', 'created_by', 'updated_at', 'updated_by', 'quote_count', 'doc_count'];   /* never sent back with a save (quote_count / doc_count: read-only counters on a customer row) */
  var ROLE_PERMS = {
    admin:   ['view', 'quote', 'view_cost', 'edit_masters', 'delete_masters', 'manage_users', 'delete_company', 'edit_profile', 'sales_admin'],
    manager: ['view', 'quote', 'view_cost', 'edit_masters', 'sales_admin'],
    user:    ['view', 'quote']
  };

  /* ------------------------------------------------------------------ */
  /* state                                                                */
  /* ------------------------------------------------------------------ */
  var S = { mode: 'local', apiBase: '/api' };
  S.SESSION_ENDED = SESSION_ENDED;     /* the one sentence for an ended session (js/session.js shows it on the login screen) */
  var env = {};                 /* injected: fetch, setTimeout, clearTimeout, AbortController, document, toast, local */
  var cfg = { maxInflight: 6, getTimeout: 20000, writeTimeout: 30000, retries: 2, retryDelay: 250 };
  var listeners = {};
  var serverEntities = {};
  var busyCount = 0, running = 0, waiters = [];
  var chains = {}, inflight = {}, gets = {};
  var previewCtl = null;
  S.session = null;             /* { profile, role, canSeeCost, permissions, companies, activeCompanyId, csrf } or null */
  var epoch = 0;                /* +1 whenever the active company or the login changes: a GET started before that is for the OLD company and is dropped when it ends (QA-1 2026-10-16) */
  S.epoch = function () { return epoch; };
  S.boot = null;

  function now() { return Date.now(); }
  var G = typeof globalThis !== 'undefined' ? globalThis : root;
  function fn(name) {
    if (env[name]) return env[name];
    if (root && typeof root[name] === 'function') return root[name].bind(root);
    return G && typeof G[name] === 'function' ? G[name].bind(G) : null;
  }
  function later(f, ms) { var st = fn('setTimeout'); return st ? st(f, ms) : null; }
  function clearLater(t) { var ct = fn('clearTimeout'); if (ct && t !== null) ct(t); }
  function sleep(ms) { return new Promise(function (res) { if (!ms) return res(); later(res, ms); }); }
  function noop() {}
  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function hasOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function parseJSON(text) {
    return JSON.parse(text, function (k, v) { return (k === '__proto__' || k === 'constructor' || k === 'prototype') ? undefined : v; });
  }

  /* ------------------------------------------------------------------ */
  /* events                                                               */
  /* ------------------------------------------------------------------ */
  S.on = function (evt, f) {
    (listeners[evt] = listeners[evt] || []).push(f);
    return function () { S.off(evt, f); };
  };
  S.off = function (evt, f) { listeners[evt] = (listeners[evt] || []).filter(function (x) { return x !== f; }); };
  function emit(evt, data) {
    (listeners[evt] || []).slice().forEach(function (f) { try { f(data); } catch (e) { if (root && root.console) root.console.error('Store listener failed:', e && e.message); } });
  }

  /* ------------------------------------------------------------------ */
  /* configuration                                                        */
  /* ------------------------------------------------------------------ */
  /* Which mode is this page in?  Pure function of its inputs so it can be tested.
       window.ESTIMATOR_API (written by config.js at deploy) wins: server;
       no dev hooks on the page (= a release; they are never shipped): server, fail closed;
       developer PC: local unless ?api=1 or localStorage ms_api_mode=server (?api=0 forces local). */
  S.detectMode = function (o) {
    o = o || {};
    var c = o.config;
    if (c) return { mode: 'server', apiBase: typeof c === 'string' ? c : (isObj(c) && typeof c.base === 'string' && c.base ? c.base : '/api') };
    if (!o.dev) return { mode: 'server', apiBase: '/api' };
    var q = String(o.search || '');
    if (/[?&]api=0(&|$)/.test(q)) return { mode: 'local' };
    if (/[?&]api=1(&|$)/.test(q) || o.stored === 'server') return { mode: 'server', apiBase: '/api' };
    return { mode: 'local' };
  };
  S.autoInit = function () {
    var stored = null;
    try { stored = root.localStorage ? root.localStorage.getItem('ms_api_mode') : null; } catch (e) { stored = null; }
    var d = S.detectMode({ config: root.ESTIMATOR_API, dev: !!root.__dev, search: root.location ? root.location.search : '', stored: stored });
    S.init(d);
    return S.mode;
  };
  S.init = function (o) {
    o = o || {};
    if (o.mode === 'local' || o.mode === 'server') S.mode = o.mode; else if (o.apiBase) S.mode = 'server';
    if (typeof o.apiBase === 'string') S.apiBase = o.apiBase.replace(/\/+$/, '');
    ['fetch', 'setTimeout', 'clearTimeout', 'AbortController', 'document', 'toast', 'local'].forEach(function (k) { if (o[k]) env[k] = o[k]; });
    ['maxInflight', 'getTimeout', 'writeTimeout', 'retries', 'retryDelay'].forEach(function (k) { if (typeof o[k] === 'number') cfg[k] = o[k]; });
    return S;
  };
  /* tests: back to a clean state */
  S.reset = function () {
    listeners = {}; serverEntities = {}; busyCount = 0; running = 0; waiters = []; chains = {}; inflight = {}; gets = {};
    previewCtl = null; S.session = null; S.boot = null; env = {}; loaders = {};
    cfg = { maxInflight: 6, getTimeout: 20000, writeTimeout: 30000, retries: 2, retryDelay: 250 };
    S.mode = 'local'; S.apiBase = '/api'; S.hub = null; hubKnown = false; hubProbing = null;
  };
  S.useServer = function (list) {
    if (list === undefined) return Object.keys(serverEntities);
    if (!Array.isArray(list)) list = [list];
    list.forEach(function (e) { if (hasOwn(ENTITIES, e)) serverEntities[e] = true; });
    return Object.keys(serverEntities);
  };
  S.usesServer = function (entity) {
    if (S.mode !== 'server') return false;
    var c = ENTITIES[entity];
    return !!(c && (c.serverOnly || serverEntities[entity]));
  };
  S.entities = function () { return Object.keys(ENTITIES); };

  /* Data loaders. Each screen job registers how the entities it moved to the server are read into DB.* ; the app calls
     Store.loadAll() after login and after every company switch (js/app.js _loadServerData). Loaders run in parallel; a failure of one does not stop the others. */
  var loaders = {};
  S.registerLoader = function (name, fn) { if (name && typeof fn === 'function') loaders[String(name)] = fn; return S; };
  S.loaders = function () { return Object.keys(loaders).sort(); };
  S.loadAll = function (opts) {
    if (S.mode !== 'server') return Promise.resolve([]);
    var names = S.loaders();
    return Promise.all(names.map(function (n) {
      return Promise.resolve().then(function () { return loaders[n](opts || {}); })
        .then(function () { return { name: n, ok: true }; }, function (e) { return { name: n, ok: false, error: e }; });
    })).then(function (res) {
      var bad = res.filter(function (r) { return !r.ok && !(r.error && r.error.kind === 'superseded'); });      /* a read the person left behind (company switched) is not a load error */
      if (bad.length) { var err = new Error('Could not load: ' + bad.map(function (b) { return b.name; }).join(', ') + '. Check the internet, then reload the page.'); err.failed = bad; err.kind = 'load'; emit('error', err); }
      return res;
    });
  };

  /* ------------------------------------------------------------------ */
  /* messages                                                             */
  /* ------------------------------------------------------------------ */
  S.messageFor = function (e) {
    if (!e) return 'The action did not finish. Reload, check the record, then try again.';
    if (e.kind === 'stale') return 'Someone else changed this record, so your change was not saved. Reload, then make the change again.';
    if (e.kind === 'unauth' && e.sessionEnded) return SESSION_ENDED;
    if (e.kind === 'mustchange') return 'Choose a new password before you continue.';
    if (e.kind === 'company') return (e.message && e.message !== 'Request failed.') ? e.message : 'You switched company in another tab or window. Reload this page.';
    if (e.kind === 'timeout') return e.write ? 'The server took too long to answer. Your change may not have been saved: reload and check.' : 'The server took too long to answer. Try again.';
    if (e.kind === 'network') return e.write ? 'Not saved: the server cannot be reached. Check the internet, then press Save again.' : 'The server cannot be reached. Check the internet, then reload the page.';
    if (e.status >= 500) return 'The server had a problem. Reload and check whether it was saved, then try again. If it happens again, tell your administrator.';
    if (e.status === 429) return (e.message && e.message !== 'Request failed.') ? e.message : 'Too many attempts. Try again in ' + (e.retryAfter || 60) + ' seconds.';
    if (e.status === 403 && (!e.message || e.message === 'Request failed.')) return 'Your role does not allow this. Ask an administrator to do it or to give you access.';
    if (e.message === 'Request failed.') return 'The server refused this step, so nothing was saved. Reload the page and try again. If it happens again, tell your administrator.';
    if (/^(TypeError|SyntaxError|ReferenceError|RangeError)$/.test(e.name)) return 'The action did not finish. Reload, check the record, then try again.';
    return e.message || 'The action did not finish. Reload, check the record, then try again.';
  };

  /* ------------------------------------------------------------------ */
  /* the request core                                                     */
  /* ------------------------------------------------------------------ */
  function setBusy(delta) {
    var was = busyCount; busyCount += delta; if (busyCount < 0) busyCount = 0;
    emit('busy', { count: busyCount, busy: busyCount > 0, was: was });
  }
  S.busy = function () { return busyCount; };
  function acquire() {
    if (running < cfg.maxInflight) { running++; return Promise.resolve(); }
    return new Promise(function (res) { waiters.push(res); });
  }
  function release() {
    var w = waiters.shift();
    if (w) w(); else running--;
  }
  function buildQuery(q) {
    if (!q || !isObj(q)) return '';
    var parts = [];
    Object.keys(q).forEach(function (k) {
      var v = q[k];
      if (v === undefined || v === null || v === '') return;
      if (Array.isArray(v)) { if (!v.length) return; v = v.join(','); }
      else if (v === true) v = 1; else if (v === false) v = 0;
      parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(v)));
    });
    return parts.length ? '?' + parts.join('&') : '';
  }
  function headersFor(method, o) {
    var h = { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' };
    if (o.body !== undefined && !o.form) h['Content-Type'] = 'application/json';
    if (method !== 'GET' && S.session && S.session.csrf) h['X-CSRF-Token'] = S.session.csrf;
    if (!o.noCompany && S.session && S.session.activeCompanyId !== undefined && S.session.activeCompanyId !== null && S.session.activeCompanyId !== '') h['X-Estimator-Company'] = String(S.session.activeCompanyId);
    if (o.headers) for (var k in o.headers) if (hasOwn(o.headers, k)) h[k] = o.headers[k];
    return h;
  }
  function errFromResponse(status, data, res, o, write) {
    var msg = isObj(data) && typeof data.error === 'string' ? data.error : (isObj(data) && typeof data.message === 'string' ? data.message : '');
    var code = isObj(data) && typeof data.code === 'string' ? data.code : '';
    var extra = { body: data, code: code, write: write };
    if (isObj(data)) {
      var f = isObj(data.fields) ? data.fields : (isObj(data.errors) ? data.errors : null);
      if (f) extra.fields = f;
    }
    if (status === 429 && res && res.headers && typeof res.headers.get === 'function') { var ra = parseInt(res.headers.get('retry-after'), 10); if (ra > 0) extra.retryAfter = ra; }
    /* stale = the API's code 'stale', or (no code) the database's own sentence "Someone else changed this ...". Any other 409 is a business rule: its sentence is shown as it is. */
    if (status === 409 && o.expectUpdatedAt && (code === 'stale' || (!code && /someone else changed/i.test(msg)))) return new StaleError(msg || undefined, extra);
    var e = new ApiError(status, msg || (status >= 500 ? 'The server had a problem. Reload and check whether it was saved, then try again. If it happens again, tell your administrator.' : 'Request failed.'), extra);
    if (status === 400 || status === 422) e.kind = 'validation';
    else if (status === 401) e.kind = 'unauth';
    else if (status === 403) e.kind = code === MUST_CHANGE ? 'mustchange' : 'forbidden';
    else if (status === 404) e.kind = 'notfound';
    else if (status === 409) e.kind = /switched company|another tab/i.test(msg) || code === 'company_changed' ? 'company' : 'conflict';
    else if (status === 429) e.kind = 'ratelimit';
    else if (status >= 500) e.kind = 'server';
    return e;
  }

  /* one HTTP attempt */
  function attempt(method, url, o, write) {
    var f = fn('fetch');
    if (!f) return Promise.reject(new NetworkError('Cannot reach the server.', { write: write }));
    var AC = env.AbortController || (root && root.AbortController);
    var ctl = AC ? new AC() : null;
    var timedOut = false;
    var ms = o.timeout || (write ? cfg.writeTimeout : cfg.getTimeout);
    var timer = later(function () { timedOut = true; if (ctl) { try { ctl.abort(); } catch (e) { /* ignore */ } } }, ms);
    if (o.onController) o.onController(ctl);
    var init = { method: method, headers: headersFor(method, o), credentials: 'same-origin', cache: 'no-store' };
    if (o.body !== undefined) init.body = o.form ? o.body : JSON.stringify(o.body);
    if (ctl) init.signal = ctl.signal;
    var timeoutP = new Promise(function (_, rej) { /* used when AbortController is missing */
      if (!ctl) later(function () { rej(new TimeoutError(undefined, { write: write })); }, ms);
    });
    var call;
    try { call = Promise.resolve(f(url, init)); } catch (e) { call = Promise.reject(e); }
    return Promise.race([call, timeoutP]).then(function (res) {
      return res.text().then(function (text) {
        clearLater(timer);
        var data = null;
        if (text) {
          try { data = parseJSON(text); }
          catch (e) {
            if (res.ok) throw new ApiError(res.status || 502, 'The server reply could not be read. Reload and check whether it was saved before trying again.', { kind: 'server', write: write });
            data = null;
          }
        }
        if (!res.ok) throw errFromResponse(res.status, data, res, o, write);
        return { status: res.status, data: data, headers: res.headers };
      }, function () {
        clearLater(timer);
        throw new NetworkError(undefined, { write: write });
      });
    }, function (e) {
      clearLater(timer);
      if (e instanceof ApiError) throw e;
      if (o.superseded && o.superseded()) throw new SupersededError();
      if (timedOut) throw new TimeoutError(undefined, { write: write });
      throw new NetworkError(undefined, { write: write });
    });
  }

  /* request with queue, busy state, retry (GET only) and error events. Resolves { status, data }. */
  function request(method, path, o) {
    o = o || {};
    method = method.toUpperCase();
    var write = method !== 'GET';
    var url = S.apiBase + '/' + path.replace(/^\/+/, '') + buildQuery(o.query);
    var retries = write ? 0 : (typeof o.retries === 'number' ? o.retries : cfg.retries);
    o.expectUpdatedAt = !!o.expectStale || !!(o.body && isObj(o.body) && o.body.expected_updated_at);
    setBusy(1);
    var epoch0 = epoch, mine = !write && !o.noCompany;       /* a read for the company that is open NOW; if the company (or login) changes meanwhile its answer must not reach the screens */
    var p = acquire().then(function () {
      var n = 0;
      function go() {
        return attempt(method, url, o, write).catch(function (e) {
          var retryable = e instanceof NetworkError || (e instanceof ApiError && (e.status === 502 || e.status === 503 || e.status === 504));
          if (retryable && n < retries) { n++; return sleep(cfg.retryDelay * n).then(go); }
          throw e;
        });
      }
      return go().then(function (r) { release(); return r; }, function (e) { release(); throw e; });
    }).then(function (r) {
      setBusy(-1); if (mine && epoch0 !== epoch) throw new SupersededError();
      if (r && r.headers && typeof r.headers.get === 'function' && r.headers.get('x-access-changed') === '1') emit('accesschanged', { path: path });      /* the Hub changed this person's access: the page re-reads its permissions */
      return r;
    }, function (e) {
      setBusy(-1);
      if (e instanceof SupersededError) throw e;
      if (mine && epoch0 !== epoch) throw new SupersededError();       /* also its error: our own switch makes the old company's request "stale" (409) - not a stale tab */
      if (e.status === 401 && !o.noAuthEvent) { noteHub(e.body, true); S.session = null; e.sessionEnded = true; e.message = SESSION_ENDED; emit('unauth', { reason: 'expired', error: e, path: path }); e.toasted = true; }
      else if (e.kind === 'mustchange') {
        e.toasted = true;                                  /* no red toast: the blocking dialog says it */
        if (S.session) S.session.mustChange = true;
        emit('mustchange', { error: e, path: path });        /* every gated call says so; the dialog opens once and ignores the rest */
      }
      else if (!o.quiet && e.status !== 401) {
        e.toasted = true;
        if (e.kind === 'stale') emit('conflict', { error: e, path: path });
        if (e instanceof NetworkError) emit('offline', { error: e, path: path });
        emit('error', e);
      }
      if (e.kind === 'forbidden' && e.status === 403) emit('forbidden', { error: e, path: path });      /* a section the person may have lost: the page re-reads its permissions (js/session.js) */
      throw e;
    });
    return p;
  }
  /* GET with sharing: the same URL asked twice at once is one request */
  function getShared(path, o) {
    o = o || {};
    var key = path + buildQuery(o.query) + '|' + (S.session && S.session.activeCompanyId);
    if (o.noShare) return request('GET', path, o);
    if (gets[key]) return gets[key];
    var p = request('GET', path, o);
    gets[key] = p;
    var clear = function () { if (gets[key] === p) delete gets[key]; };
    p.then(clear, clear);
    return p;
  }

  function serial(key, work) {
    var prev = chains[key] || Promise.resolve();
    var run = prev.then(work, work);
    var tail = run.then(noop, noop);
    chains[key] = tail;
    tail.then(function () { if (chains[key] === tail) delete chains[key]; });
    return run;
  }

  /* ------------------------------------------------------------------ */
  /* records                                                              */
  /* ------------------------------------------------------------------ */
  function stamp(rec) {
    if (isObj(rec) && typeof rec.updated_at === 'string') rec._v = rec.updated_at;
    return rec;
  }
  function stampAll(x) {
    if (Array.isArray(x)) x.forEach(stamp); else stamp(x);
    return x;
  }
  function unwrap(data, wrapKey) {
    if (isObj(data) && wrapKey && isObj(data[wrapKey])) {
      var rec = data[wrapKey];
      if (Array.isArray(data.warnings)) rec._warnings = data.warnings;
      return rec;
    }
    return data;
  }
  function cleanBody(rec) {
    var out = {};
    Object.keys(rec || {}).forEach(function (k) {
      if (k.charAt(0) === '_' || SERVER_KEYS.indexOf(k) >= 0 || k === 'expected_updated_at') return;
      if (typeof rec[k] === 'function' || rec[k] === undefined) return;
      out[k] = rec[k];
    });
    return out;
  }
  function entityCfg(entity) {
    var c = ENTITIES[entity];
    if (!c) throw new ApiError(0, 'Unknown entity: ' + entity, { kind: 'local' });
    return c;
  }
  function pathOf(c, id, suffix) {
    var p = c.path;
    if (id !== undefined && id !== null && id !== '') p += '/' + encodeURIComponent(String(id));
    if (suffix) p += '/' + String(suffix).replace(/^\/+/, '');
    return p;
  }

  /* ------------------------------------------------------------------ */
  /* the local driver: today's persistDB / restoreDB blob                  */
  /* ------------------------------------------------------------------ */
  var local = {
    db: function () {
      if (env.local && typeof env.local.db === 'function') return env.local.db();
      return (typeof DB !== 'undefined') ? DB : null;       /* the app's global DB (js/app.js) */
    },
    persist: function () {
      if (env.local && typeof env.local.persist === 'function') return env.local.persist();
      return (typeof persistDB === 'function') ? persistDB() : true;
    },
    newId: function (c) {
      var SUx = root && root.StoreUtils;
      if (SUx && typeof SUx.genId === 'function') return SUx.genId(c.prefix || 'x');
      return (c.prefix || 'x') + Math.floor(Math.random() * 0xffffffff).toString(16);
    }
  };
  function localTable(entity) {
    var c = entityCfg(entity);
    if (!c.local) throw new LocalError('Data of type ' + entity + ' is stored on the server only.');
    var db = local.db();
    if (!db) throw new LocalError('The local data is not loaded.');
    if (!Array.isArray(db[c.local])) db[c.local] = [];
    return db[c.local];
  }
  function sameId(a, b) { return String(a) === String(b); }
  function localList(entity, q) {
    var rows = localTable(entity).slice();
    q = q || {};
    if (q.q) {
      var needle = String(q.q).toLowerCase();
      rows = rows.filter(function (r) { try { return JSON.stringify(r).toLowerCase().indexOf(needle) >= 0; } catch (e) { return false; } });
    }
    if (q.status) {
      var st = String(q.status).split(',');
      rows = rows.filter(function (r) { return st.indexOf(String(r.status)) >= 0; });
    }
    var total = rows.length;
    var off = Math.max(0, parseInt(q.offset, 10) || 0), lim = parseInt(q.limit, 10);
    if (lim > 0) rows = rows.slice(off, off + lim); else if (off) rows = rows.slice(off);
    return { rows: rows, total: total };
  }
  function localSave(entity, record, opts) {
    var c = entityCfg(entity), t = localTable(entity);
    var rec = record, stampNow = new Date().toISOString();
    var i = (rec.id === undefined || rec.id === null || rec.id === '') ? -1 : t.findIndex(function (r) { return sameId(r.id, rec.id); });
    var created = i < 0;
    if (created) {
      if (rec.id === undefined || rec.id === null || rec.id === '') rec.id = local.newId(c);
      rec.created_at = rec.created_at || stampNow;
      t.push(rec);
    } else if (t[i] !== rec) {
      var exp = opts && opts.expectedUpdatedAt !== undefined ? opts.expectedUpdatedAt : null;
      if (exp && t[i].updated_at && t[i].updated_at !== exp) throw new StaleError();      /* the same lock rule as the server */
      Object.keys(rec).forEach(function (k) { if (k.charAt(0) !== '_') t[i][k] = rec[k]; });
      rec = t[i];
    }
    rec.updated_at = stampNow; rec._v = stampNow;
    if (local.persist() === false) {
      if (created) t.splice(t.indexOf(rec), 1);
      throw new LocalError('Not saved: the browser storage refused the change.');
    }
    emit('saved', { entity: entity, record: rec, created: created });
    return rec;
  }
  function localRemove(entity, id) {
    var t = localTable(entity);
    var i = t.findIndex(function (r) { return sameId(r.id, id); });
    if (i < 0) throw new ApiError(404, 'Not found.', { kind: 'notfound' });
    var gone = t.splice(i, 1)[0];
    if (local.persist() === false) { t.splice(i, 0, gone); throw new LocalError('Not saved: the browser storage refused the change.'); }
    emit('removed', { entity: entity, id: id });
    return null;
  }
  function viaLocal(work) {
    try { return Promise.resolve(work()); } catch (e) { return Promise.reject(e); }
  }

  /* ------------------------------------------------------------------ */
  /* the data methods                                                     */
  /* ------------------------------------------------------------------ */
  S.list = function (entity, query, opts) {
    var c = entityCfg(entity);
    if (!S.usesServer(entity)) return viaLocal(function () { return localList(entity, query); });
    return getShared(pathOf(c), { query: query, quiet: !!(opts && opts.quiet) }).then(function (r) {
      var d = r.data;
      var out = Array.isArray(d) ? { rows: d, total: d.length } : (isObj(d) && Array.isArray(d.rows) ? { rows: d.rows, total: typeof d.total === 'number' ? d.total : d.rows.length } : { rows: [], total: 0 });
      stampAll(out.rows);
      return out;
    });
  };
  S.get = function (entity, id, opts) {
    var c = entityCfg(entity);
    if (!S.usesServer(entity)) return viaLocal(function () {
      if (c.singleton) throw new LocalError('Data of type ' + entity + ' is stored on the server only.');
      var rec = localTable(entity).find(function (r) { return sameId(r.id, id); });
      if (!rec) throw new ApiError(404, 'Not found.', { kind: 'notfound' });
      return rec;
    });
    return getShared(pathOf(c, c.singleton ? null : id), { quiet: !!(opts && opts.quiet) }).then(function (r) { return stamp(unwrap(r.data, c.wrap)); });
  };
  S.save = function (entity, record, opts) {
    opts = opts || {};
    var c = entityCfg(entity);
    if (!isObj(record)) return Promise.reject(new LocalError('save needs a record.'));
    if (!S.usesServer(entity)) return viaLocal(function () { return localSave(entity, record, opts); });
    var hasId = !(record.id === undefined || record.id === null || record.id === '');
    var keyed = c.keyed ? (opts.key || record.key) : null;
    var isNew = !c.singleton && !c.keyed && !hasId;
    var expected = opts.expectedUpdatedAt !== undefined ? opts.expectedUpdatedAt : (record._v || record.updated_at);
    var rec = cleanBody(record); if (c.keyed) delete rec.key;
    var body, method, path;
    if (isNew) {
      method = 'POST'; path = pathOf(c);
      body = c.wrap ? (function () { var b = {}; b[c.wrap] = rec; return b; })() : rec;
    } else {
      method = c.update || 'PATCH';
      path = pathOf(c, c.singleton ? null : (c.keyed ? keyed : record.id));
      if (c.wrap) { body = {}; body[c.wrap] = rec; if (expected) body.expected_updated_at = expected; if (opts.reprice) body.reprice = true; }
      else {
        body = rec;
        if (c.keyed) body = { payload: record.payload !== undefined ? record.payload : rec };
        if (expected) body.expected_updated_at = expected;
      }
    }
    var id = isNew ? 'new' : (keyed || record.id || 'one');
    var key = 'save:' + entity + ':' + id;
    var sig = method + ' ' + path + ' ' + JSON.stringify(body);
    var cur = inflight[key];
    if (cur && cur.sig === sig) return cur.promise;           /* the same save is already on its way */
    var p = serial(key, function () {
      return request(method, path, { body: body, quiet: opts.quiet, headers: opts.headers }).then(function (r) {
        var out = stamp(unwrap(r.data, c.wrap));
        if (isObj(out) && !hasOwn(out, 'id') && hasId) out.id = record.id;
        emit('saved', { entity: entity, record: out, created: isNew, raw: r.data });
        return out;
      });
    });
    var entry = { sig: sig, promise: p };
    inflight[key] = entry;
    var clear = function () { if (inflight[key] === entry) delete inflight[key]; };
    p.then(clear, clear);
    return p;
  };
  S.remove = function (entity, id, opts) {
    opts = opts || {};
    var c = entityCfg(entity);
    if (!S.usesServer(entity)) return viaLocal(function () { return localRemove(entity, id); });
    var body;
    if (opts.reason !== undefined || opts.expectedUpdatedAt) {
      body = {};
      if (opts.reason !== undefined) body.reason = opts.reason;
      if (opts.expectedUpdatedAt) body.expected_updated_at = opts.expectedUpdatedAt;
    }
    var key = 'remove:' + entity + ':' + id;
    var cur = inflight[key];
    if (cur) return cur.promise;
    var p = serial('save:' + entity + ':' + id, function () {
      return request('DELETE', pathOf(c, id), { body: body, quiet: opts.quiet }).then(function (r) {
        emit('removed', { entity: entity, id: id });
        return r.data;
      });
    });
    var entry = { promise: p };
    inflight[key] = entry;
    var clear = function () { if (inflight[key] === entry) delete inflight[key]; };
    p.then(clear, clear);
    return p;
  };
  /* Store.action('quotes', 41, 'status', {status:'sent'}) -> POST quotes/41/status ; method:'GET' for reads of sub-resources */
  S.action = function (entity, id, name, payload, opts) {
    opts = opts || {};
    var c = entityCfg(entity);
    if (!S.usesServer(entity)) return Promise.reject(new LocalError('The action ' + name + ' needs the server, and data of type ' + entity + ' is still local.'));
    var method = (opts.method || 'POST').toUpperCase();
    var path = pathOf(c, id, name);
    if (method === 'GET') return getShared(path, { query: payload, quiet: opts.quiet }).then(function (r) { return stampAll(unwrap(r.data, c.wrap)); });
    var body = payload === undefined ? {} : payload;
    var key = 'save:' + entity + ':' + id;                          /* an action queues behind a save of the same record */
    var sigKey = 'act:' + method + ' ' + path + ' ' + JSON.stringify(body);
    var cur = inflight[sigKey];
    if (cur) return cur.promise;
    var p = serial(key, function () {
      return request(method, path, { body: body, quiet: opts.quiet }).then(function (r) {
        var out = stamp(unwrap(r.data, c.wrap));
        emit('saved', { entity: entity, record: out, action: name, raw: r.data });
        return out;
      });
    });
    var entry = { promise: p };
    inflight[sigKey] = entry;
    var clear = function () { if (inflight[sigKey] === entry) delete inflight[sigKey]; };
    p.then(clear, clear);
    return p;
  };
  /* Store.upload('settings', null, 'logo', formData) -> POST settings/logo as multipart/form-data (the browser sets the boundary).
     Store.upload('customers', 7, 'documents', formData) -> POST customers/7/documents.  A 409 on a form that carries expected_updated_at is a StaleError. */
  S.upload = function (entity, id, name, formData, opts) {
    opts = opts || {};
    var c = entityCfg(entity);
    if (!S.usesServer(entity)) return Promise.reject(new LocalError('Uploads need the server, and data of type ' + entity + ' is still local.'));
    var method = (opts.method || 'POST').toUpperCase();
    var path = pathOf(c, id, name);
    var key = 'save:' + entity + ':' + (id === undefined || id === null || id === '' ? 'one' : id);
    return serial(key, function () {
      return request(method, path, { body: formData, form: true, expectStale: !!opts.expectStale, quiet: opts.quiet, timeout: opts.timeout }).then(function (r) {
        var out = stamp(unwrap(r.data, c.wrap));
        emit('saved', { entity: entity, record: out, action: name, raw: r.data });
        return out;
      });
    });
  };
  /* server totals for a quote (what save would store). Only the newest call matters: an older one that is still open is dropped. */
  S.preview = function (quote, opts) {
    opts = opts || {};
    if (S.mode !== 'server') return Promise.reject(new LocalError('Quote preview needs the server.'));
    if (previewCtl) { previewCtl.superseded = true; try { if (previewCtl.ctl) previewCtl.ctl.abort(); } catch (e) { /* ignore */ } }
    var me = { superseded: false, ctl: null };
    previewCtl = me;
    var body = { quote: quote };
    if (opts.quoteId !== undefined && opts.quoteId !== null) body.quote_id = opts.quoteId;
    if (opts.reprice) body.reprice = true;
    return request('POST', 'quotes/preview', { body: body, quiet: opts.quiet !== false, onController: function (ctl) { me.ctl = ctl; }, superseded: function () { return me.superseded; } })
      .then(function (r) {
        if (me.superseded) throw new SupersededError();
        if (previewCtl === me) previewCtl = null;
        return r.data;
      }, function (e) {
        if (previewCtl === me) previewCtl = null;
        if (e instanceof SupersededError || me.superseded) throw new SupersededError();
        if (opts.quiet === false) { /* the caller wants the global toast: request() already emitted it only when quiet was false */ }
        throw e;
      });
  };

  /* ------------------------------------------------------------------ */
  /* session: login, bootstrap, company                                   */
  /* ------------------------------------------------------------------ */
  function derivePermissions(role, canSeeCost) {
    var base = ROLE_PERMS[role] || ROLE_PERMS.user;
    var out = base.filter(function (p) { return p !== 'view_cost'; });
    if (canSeeCost) out.push('view_cost');
    return out;
  }
  function normRole(r) { r = String(r === undefined || r === null ? '' : r).trim().toLowerCase(); return (r === 'admin' || r === 'manager') ? r : 'user'; }
  function normCompanies(c, fallbackActive) {
    var list = [], active = fallbackActive, canManage = false;
    if (Array.isArray(c)) list = c;
    else if (isObj(c)) { list = Array.isArray(c.companies) ? c.companies : []; if (c.active !== undefined && c.active !== null) active = c.active; canManage = !!c.can_manage; }
    list = list.filter(function (x) { return isObj(x) && x.id !== undefined && x.id !== null && x.name; })
      .map(function (x) { return { id: String(x.id), name: String(x.name), is_active: x.is_active !== false }; });
    if (active !== undefined && active !== null && isObj(active)) active = active.id;
    return { list: list, active: (active === undefined || active === null) ? null : String(active), canManage: canManage };
  }
  function sessionFrom(profile, companies, extra) {
    var role = normRole(profile && profile.role);
    var canSee = profile && profile.can_see_cost !== undefined ? !!profile.can_see_cost : (role === 'admin' || role === 'manager');
    var nc = normCompanies(companies, profile && (profile.active_company_id !== undefined ? profile.active_company_id : null));
    var perms = extra && Array.isArray(extra.permissions) ? extra.permissions.filter(function (p) { return typeof p === 'string'; })
      : (profile && Array.isArray(profile.permissions) ? profile.permissions.filter(function (p) { return typeof p === 'string'; }) : derivePermissions(role, canSee));
    var csrf = (extra && extra.csrf) || (profile && (profile.csrf_token || profile.csrf)) || (S.session && S.session.csrf) || null;
    var activeId = nc.active;
    if (activeId === null || !nc.list.some(function (c) { return c.id === activeId && c.is_active; })) {
      var first = nc.list.filter(function (c) { return c.is_active; })[0];
      activeId = first ? first.id : null;
    }
    return {
      profile: { id: profile.id, email: profile.email || '', full_name: profile.full_name || profile.email || '', role: role },
      mustChange: !!(profile && profile.must_change_password === true),
      accessHubOnly: !!(profile && profile.access_managed_in_hub === true),      /* the server says people are managed only in MySolar Hub: the Users screen is read-only (a server without the field = as before) */
      role: role, canSeeCost: canSee, permissions: perms,
      accessV: profile && typeof profile.access_v === 'string' ? profile.access_v : '',      /* fingerprint of what the server shows this person by role and boxes: the poll (S.accessCheck) sends it back */
      perms: profile && Array.isArray(profile.perms) ? profile.perms.filter(function (p) { return typeof p === 'string'; }) : null,      /* per-box codes (docs/PER_BOX_ACCESS.md); null = the server did not say (older server / mock): the screens then follow the nine codes only */
      companies: nc.list, activeCompanyId: activeId, canManageCompanies: nc.canManage, csrf: csrf
    };
  }
  /* Admin Hub sign-in: what the server last said about the sign-in screen ({mode, legacy_form, logout_url?}). It sends nothing while HUB_AUTH_MODE is "legacy". */
  S.hub = null;
  /* Sign-in mode state (owner 2026-12-15: the sign-in screen never flashes the wrong form). The mode is KNOWN only after the server has answered an
     auth call (a 401, a sign-out answer, the probe below) or when a past visit stored a Hub hint. Until then S.hubMode() says 'unknown' and the
     login screen draws a neutral card with no form. hint = 'hub' | 'both' only (never 'legacy'), kept in localStorage 'ms_hub_mode'. */
  var hubKnown = false, hubProbing = null;
  function hubStore(v) { try { var ls = root.localStorage; if (!ls) return null; if (v === undefined) return ls.getItem('ms_hub_mode'); if (v) ls.setItem('ms_hub_mode', v); else ls.removeItem('ms_hub_mode'); } catch (e) { /* ignore */ } return null; }
  function noteHub(d, answered) {
    if (d && typeof d === 'object' && d.hub && typeof d.hub === 'object') { S.hub = d.hub; hubKnown = true; if (d.hub.mode === 'hub' || d.hub.mode === 'both') hubStore(d.hub.mode); return; }
    if (answered) { S.hub = null; hubKnown = true; hubStore(''); }              /* the server answered and named no Hub = legacy mode */
  }
  S.hubMode = function () {
    if (S.hub && (S.hub.mode === 'hub' || S.hub.mode === 'both')) return S.hub.mode;
    if (hubKnown) return 'legacy';
    var h = hubStore(); return (h === 'hub' || h === 'both') ? h : 'unknown';
  };
  /* tests (the mock API runs in legacy mode and never names a Hub): declare the mode known = legacy, as a real 401 answer without a Hub would */
  S.hubSettle = function () { if (S.hubMode() === 'unknown') hubKnown = true; };
  /* ask the server once which sign-in mode it runs (a 401 names it); never leaves the mode unknown: any other outcome counts as legacy */
  S.hubProbe = function () {
    if (S.hubMode() !== 'unknown') return Promise.resolve(S.hubMode());
    if (hubProbing) return hubProbing;
    hubProbing = request('GET', 'auth/me', { noAuthEvent: true, noCompany: true, quiet: true, noShare: true }).then(function () { return null; }, function (e) { if (e && e.status === 401) noteHub(e.body, true); return null; })
      .then(function () { if (S.hubMode() === 'unknown') { hubKnown = true; } hubProbing = null; emit('hub', { mode: S.hubMode() }); return S.hubMode(); });
    return hubProbing;
  };
  S.login = function (email, password) {
    return request('POST', 'auth/login', { body: { email: email, password: password }, noAuthEvent: true, noCompany: true, quiet: true }).then(function (r) {
      S.session = sessionFrom(r.data || {}, null, null);
      epoch++;
      return S.session.profile;
    });
  };
  S.logout = function () {
    var mine = S.session;
    var done = function () { if (S.session === mine) { S.session = null; S.boot = null; epoch++; } };      /* a new sign-in that already happened is not wiped */
    return request('POST', 'auth/logout', { body: {}, noAuthEvent: true, noCompany: true, quiet: true }).then(function (r) { noteHub(r && r.data, true); done(); emit('hub', { mode: S.hubMode() }); }, function (e) { noteHub(e && e.body, !!(e && e.status)); done(); emit('hub', { mode: S.hubMode() }); });
  };
  S.me = function () {
    return request('GET', 'auth/me', { noAuthEvent: true, noCompany: true, quiet: true, noShare: true }).then(function (r) {
      var keep = S.session; S.session = sessionFrom(r.data || {}, null, null);
      if (keep && keep.companies && keep.companies.length) { S.session.companies = keep.companies; S.session.activeCompanyId = keep.activeCompanyId; }
      return r.data;
    }, function (e) {
      if (e.status === 401) { S.session = null; noteHub(e.body, true); return null; }
      throw e;
    });
  };
  /* The page's access poll: GET auth/access?v=<what this page shows>. Unchanged = a few bytes. Changed = the new profile, applied here at once (companies kept).
     Resolves {changed}. A 401 (access removed / session over) emits 'unauth' like any call; other errors are quiet (the next poll tries again). */
  S.accessCheck = function () {
    if (!S.session) return Promise.resolve({ changed: false });
    return request('GET', 'auth/access', { query: { v: S.session.accessV || '' }, noCompany: true, quiet: true, noShare: true }).then(function (r) {
      var d = r.data || {};
      if (d.changed === true && isObj(d.profile) && S.session) {
        var keep = S.session; S.session = sessionFrom(d.profile, null, null);
        if (keep.companies && keep.companies.length) { S.session.companies = keep.companies; S.session.activeCompanyId = keep.activeCompanyId; }
        return { changed: true };
      }
      return { changed: false };
    });
  };
  S.bootstrap = function (opts) {
    return request('GET', 'bootstrap', { noCompany: true, noShare: true, quiet: !!(opts && opts.quiet) }).then(function (r) {
      var d = r.data || {};
      var profile = d.profile || d.me || {};
      var csrf = S.session && S.session.csrf;
      S.session = sessionFrom(profile, d.companies, { permissions: d.permissions, csrf: d.csrf_token || d.csrf || csrf });
      S.boot = {
        profile: S.session.profile, role: S.session.role, canSeeCost: S.session.canSeeCost, permissions: S.session.permissions,
        companies: S.session.companies, activeCompanyId: S.session.activeCompanyId, canManageCompanies: S.session.canManageCompanies,
        settings: d.settings || null, raw: d
      };
      return S.boot;
    });
  };
  S.switchCompany = function (id) {
    return request('POST', 'companies/switch', { body: { company_id: isFinite(id) ? Number(id) : id }, noCompany: true }).then(function (r) {
      var nc = normCompanies(r.data, String(id));
      if (S.session) { if (nc.list.length) S.session.companies = nc.list; S.session.activeCompanyId = nc.active !== null ? nc.active : String(id); }
      /* the bootstrap snapshot (settings, brands, prices, templates ...) is company 1's: it must not be reused for company 2, and a later write of the
         settings must not be filed under the old company id */
      epoch++;
      if (S.boot && S.session) { S.boot.activeCompanyId = S.session.activeCompanyId; S.boot.settings = null; S.boot.raw = null; if (nc.list.length) S.boot.companies = nc.list; }
      gets = {};
      emit('company', { id: S.session ? S.session.activeCompanyId : String(id) });
      return S.session;
    });
  };
  S.changePassword = function (current, next) {
    return request('POST', 'auth/change-password', { body: { current_password: current, new_password: next }, noCompany: true, noAuthEvent: true, quiet: true })   /* a 401 here = wrong current password, not an expired session */.then(function (r) {
      var d = r.data || {};
      if (S.session) {
        if (typeof d.csrf_token === 'string' && d.csrf_token) S.session.csrf = d.csrf_token;               /* the session id and CSRF token were renewed; memory only */
        S.session.mustChange = d.must_change_password === true;                                   /* true again = the server could not lift the lock */
      }
      return d;
    });
  };
  /* "Forgot password?": the server e-mails a recovery link and always answers the same text (it never says whether the address has a login) */
  S.forgotPassword = function (email) {
    return request('POST', 'auth/forgot', { body: { email: email }, noCompany: true, noAuthEvent: true, quiet: true }).then(function (r) { return r.data || {}; });
  };
  /* the page behind the e-mailed link: the link's access token + the new password; starts no session (the person signs in afterwards) */
  S.resetPassword = function (token, password) {
    return request('POST', 'auth/reset', { body: { access_token: token, password: password }, noCompany: true, noAuthEvent: true, quiet: true }).then(function (r) { return r.data || {}; });
  };
  S.invalidate = function () { epoch++; gets = {}; };        /* the page is being wiped (sign-out): answers of reads still on the way must not refill it */
  S.clearSession = function () { S.session = null; S.boot = null; epoch++; };
  S.can = function (perm) { return !!(S.session && S.session.permissions.indexOf(perm) >= 0); };
  /* a per-box code such as 'price.edit': true unless the server sent a box list that lacks it (the server stays the authority; this only hides) */
  S.has = function (code) { var p = S.session && S.session.perms; return !Array.isArray(p) || p.indexOf(code) >= 0; };

  /* ------------------------------------------------------------------ */
  /* double-submit protection and the page furniture                      */
  /* ------------------------------------------------------------------ */
  var guards = {};
  /* Store.guard(button, function () { return Store.save(...); })
     While fn runs the button is disabled and a second call returns the first call's promise. A string works as the key too. */
  S.guard = function (target, work) {
    var isEl = target && typeof target === 'object';
    var key = isEl ? (target.__stGuard = target.__stGuard || ('el' + (++guardSeq))) : String(target);
    if (guards[key]) return guards[key];
    if (isEl) {
      try { target.disabled = true; if (target.setAttribute) target.setAttribute('aria-busy', 'true'); if (target.classList) target.classList.add('is-busy'); } catch (e) { /* ignore */ }
    }
    var p;
    try { p = Promise.resolve(work()); } catch (e) { p = Promise.reject(e); }
    guards[key] = p;
    var done = function () {
      delete guards[key];
      if (isEl) { try { target.disabled = false; if (target.removeAttribute) target.removeAttribute('aria-busy'); if (target.classList) target.classList.remove('is-busy'); } catch (e) { /* ignore */ } }
    };
    p.then(done, done);
    return p;
  };
  var guardSeq = 0;

  S.installUI = function (o) {
    o = o || {};
    var doc = o.document || env.document || (root && root.document);
    var toast = o.toast || env.toast || (root && root.toast);
    var bar = null, showT = null, lastMsg = '', lastAt = 0;
    if (doc && doc.body && typeof doc.createElement === 'function') {
      bar = doc.getElementById && doc.getElementById('st-bar');
      if (!bar) {
        bar = doc.createElement('div'); bar.id = 'st-bar'; bar.className = 'st-bar';
        bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', 'Loading'); bar.setAttribute('aria-hidden', 'true');
        doc.body.appendChild(bar);
      }
    }
    var offBusy = S.on('busy', function (e) {
      if (!bar) return;
      if (e.busy) {
        if (showT === null) showT = later(function () { showT = null; bar.classList.add('on'); bar.setAttribute('aria-hidden', 'false'); }, 120);   /* no flicker for fast calls */
      } else {
        clearLater(showT); showT = null; bar.classList.remove('on'); bar.setAttribute('aria-hidden', 'true');
      }
    });
    var offErr = S.on('error', function (e) {
      if (!toast || e.kind === 'superseded') return;
      var msg = S.messageFor(e);
      var t = now();
      if (msg === lastMsg && t - lastAt < 2000) return;       /* one toast for a burst of the same failure */
      lastMsg = msg; lastAt = t;
      toast(msg, 'error');
    });
    return function () { offBusy(); offErr(); };
  };

  /* a bad entity name or a local-driver error is a rejected promise, never a thrown exception */
  ['list', 'get', 'save', 'remove', 'action', 'upload', 'preview'].forEach(function (name) {
    var inner = S[name];
    S[name] = function () { try { return inner.apply(S, arguments); } catch (e) { return Promise.reject(e); } };
  });

  S.ApiError = ApiError; S.StaleError = StaleError; S.NetworkError = NetworkError; S.TimeoutError = TimeoutError; S.SupersededError = SupersededError; S.LocalError = LocalError;
  S.derivePermissions = derivePermissions;
  S.version = '1.0.0';

  /* in a browser the page configures itself; a test or a build tool calls Store.init() */
  if (root && root.document && typeof root.document.getElementById === 'function' && root.__storeAutoInit !== false) {
    try { S.autoInit(); } catch (e) { /* stays local; init() can be called again */ }
  }
  return S;
});
