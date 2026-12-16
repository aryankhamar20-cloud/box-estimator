#!/usr/bin/env node
/* Masters, price matrix, pricelists, BOM templates, settings and logo in SERVER mode (js/srv-masters.js + the hooks in masters.js / pricelist.js / app.js / storage.js),
   against the mock API (tools/mock-api.js) over real HTTP.   Plain Node:   node tests/masters-server.test.js
   Same approach as tests/login-ui.test.js: the real scripts in one vm context with a stub browser. Covered: the loader fills DB.* (local shapes, string ids, names for
   categories / units / groups), role user gets sell prices and no cost, write-through with cache write-back, no local blob for flipped entities, stale (409) handling,
   in-use delete (409 sentence with counts, deactivate offered), role matrix, price cells (set / clear / 1000 per request / partial failure report), template line cost
   fields (fixed_rate semantics), pricelists (copy from matrix, lazy prices, apply with backup, assignment, delete in use), CSV import against the server (+ stops at the first
   server error and says what was applied), settings (GST 0, lock, field errors, CO from the server, UI prefs local), logo (type, size, lock, stream, role), company switch,
   no key / no storage path in the browser. */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var L = require('./lib-mock.js');
var ROOT = path.join(__dirname, '..');

setTimeout(function () { console.log('masters-server.test.js: TIMED OUT after 240 s'); process.exit(1); }, 240000).unref();
var pass = 0, failed = [], cases = [];
function t(name, fn) { cases.push({ name: name, fn: fn }); }
function where() { var l = (new Error().stack || '').split('\n').filter(function (x) { return x.indexOf('masters-server.test.js') >= 0 && x.indexOf('where') < 0 && x.indexOf(' ok ') < 0 && x.indexOf(' eq ') < 0; })[0] || ''; var m = /masters-server\.test\.js:(\d+)/.exec(l); return m ? ' (line ' + m[1] + ')' : ''; }
function ok(c, m) { if (!c) throw new Error((m || 'assertion failed') + where()); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'not equal') + where() + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b)); }
var realSetTimeout = setTimeout, realClearTimeout = clearTimeout;
function sleep(ms) { return new Promise(function (r) { realSetTimeout(r, ms); }); }
function waitFor(cond, what, ms) {
  var t0 = Date.now();
  return new Promise(function (res, rej) {
    (function tick() {
      var v; try { v = cond(); } catch (e) { v = false; }
      if (v) return res(v);
      if (Date.now() - t0 > (ms || 5000)) return rej(new Error('timed out waiting for ' + what));
      realSetTimeout(tick, 15);
    })();
  });
}
var M, base;
function mockPost(p, body) { return fetch(base + '/api/_mock/' + p, { method: 'POST', body: JSON.stringify(body || {}) }); }
function resetMock() { return mockPost('reset'); }

/* ── stub browser (same idea as login-ui.test.js) ─────────────────── */
function makeEnv() {
  var reg = {}, timers = [], store = {};
  function makeEl(id, tag) {
    var attrs = {};
    var el = {
      id: id || '', textContent: '', value: '', checked: false, className: '', title: '', type: '', tagName: String(tag || 'div').toUpperCase(), hidden: false,
      style: { cssText: '', setProperty: function () {}, removeProperty: function () {} },
      dataset: {}, children: [], childNodes: [], firstChild: null, firstElementChild: null, parentNode: null,
      classList: { add: function () {}, remove: function () {}, toggle: function () {}, contains: function () { return false; } },
      setAttribute: function (k, v) { attrs[k] = String(v); }, getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
      removeAttribute: function (k) { delete attrs[k]; }, hasAttribute: function (k) { return Object.prototype.hasOwnProperty.call(attrs, k); },
      appendChild: function (c) { el.children.push(c); if (c && c.id) reg[c.id] = c; return c; }, removeChild: function () {}, insertBefore: function (c) { return c; },
      addEventListener: function () {}, removeEventListener: function () {},
      querySelector: function () { return null; }, querySelectorAll: function () { return []; },
      closest: function () { return null; }, contains: function () { return false; },
      focus: function () { doc.activeElement = el; }, blur: function () {}, select: function () {}, click: function () {}
    };
    var html = '';
    Object.defineProperty(el, 'innerHTML', {
      get: function () { return html; },
      set: function (v) {
        html = v == null ? '' : String(v);
        var re = /<([a-z0-9]+)\b[^>]*?\sid="([^"]+)"[^>]*>/gi, m;
        while ((m = re.exec(html))) { var e = makeEl(m[2], m[1]); reg[m[2]] = e; }
      }, enumerable: true
    });
    return el;
  }
  function reserve(ids) { ids.forEach(function (i) { if (!reg[i]) reg[i] = makeEl(i); }); }
  var doc = {
    readyState: 'loading', title: '',
    body: makeEl('body'), documentElement: makeEl('html'), head: makeEl('head'), activeElement: null,
    getElementById: function (i) { return reg[i] || null; },
    createElement: function (tag) { return makeEl(null, tag); },
    createTextNode: function (s) { return { textContent: s }; },
    querySelector: function () { return null; }, querySelectorAll: function () { return []; },
    addEventListener: function () {}, removeEventListener: function () {}
  };
  var sandbox = {
    console: { log: function () {}, warn: function () {}, error: function () {}, info: function () {} },
    document: doc,
    localStorage: {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; },
      key: function (i) { return Object.keys(store)[i] || null; }, get length() { return Object.keys(store).length; }
    },
    location: { hostname: 'example.test', href: 'http://example.test/', search: '', hash: '' },
    navigator: { userAgent: 'node' },
    setTimeout: function (fn) { timers.push(fn); return timers.length; }, clearTimeout: function () {},
    setInterval: function () { return 1; }, clearInterval: function () {},
    requestAnimationFrame: function (f) { timers.push(f); return 1; },
    getComputedStyle: function () { return { display: 'block' }; },
    Image: function () { return {}; }, FileReader: function () { return {}; },
    URL: { createObjectURL: function () { return 'blob:x'; }, revokeObjectURL: function () {} },
    Blob: Blob, FormData: FormData, btoa: btoa, atob: atob, Uint8Array: Uint8Array, ArrayBuffer: ArrayBuffer,
    HTMLElement: function () {}, MutationObserver: undefined, open: null,
    __storeAutoInit: false, addEventListener: function () {}, removeEventListener: function () {}
  };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
  sandbox.askConfirm = function (m, o, y, n) { if (typeof o === 'function') { n = y; y = o; } if (y) y(); };
  sandbox.askPrompt = function (m, d, o, v) { if (typeof o === 'function') v = o; if (v) v(''); };
  var ctx = vm.createContext(sandbox);
  ['safe.js', 'templates-safe.js', 'store-utils.js', 'validate.js', 'totals.js', 'sales-utils.js', 'store.js', 'search-match.js', 'app.js',
   'storage.js', 'masters.js', 'pricelist.js', 'customers.js', 'session.js', 'srv-masters.js', 'shell.js'].forEach(function (f) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f });
  });
  reserve(['mo', 'mo-h', 'mo-b', 'mo-f', 'mo-ok', 'cnt', 'user-menu', 'co-dd', 'toast-container', 'breadcrumb', 'recent-dd',
           'tbt', 'tbs', 'tbar-acts', 'tbar-wrap', 'hd-company-name', 'hd-user-name', 'hd-user-role', 'hd-user-avatar', 'app']);
  var jf = L.jarFetch(), seen = [];
  sandbox.__fetch = function (u, i) { seen.push({ url: String(u), method: i && i.method, headers: i && i.headers, body: i && i.body }); return jf(u, i); };
  sandbox.__st = realSetTimeout; sandbox.__ct = realClearTimeout; sandbox.__AC = AbortController;
  var E = {
    ctx: ctx, reg: reg, store: store, doc: doc, seen: seen, jar: jf,
    run: function (code) { return vm.runInContext(code, ctx); },
    field: function (id, value) { reserve([id]); reg[id].value = value; },
    html: function (id) { return reg[id] ? reg[id].innerHTML : ''; },
    toasts: function () { return E.run('__toasts.slice()'); },
    server: function () {
      sandbox.__base = base + '/api';
      E.run('Store.reset(); Store.init({ mode: "server", apiBase: __base, fetch: __fetch, setTimeout: __st, clearTimeout: __ct, AbortController: __AC, retryDelay: 0 }); Store.hubSettle(); MastersSrv.register();');
      sandbox.fetch = sandbox.__fetch;
    }
  };
  E.run('var __toasts = [], __confirms = []; toast = function (m) { __toasts.push(String(m)); }; go = function () {}; checkDraftRestore = checkDraftRestore;');
  return E;
}
function signIn(who) {
  var E = makeEnv(); E.server(); E.run('wireServerSession()');
  E.run('showLoginScreen()');
  E.field('sl-email', L.ACCOUNTS[who].email); E.field('sl-pass', L.ACCOUNTS[who].password);
  E.run('doServerLogin()');
  return waitFor(function () { return E.run('CURRENT_USER') !== null; }, 'login of ' + who)
    .then(function () { return waitFor(function () { return E.run('MastersSrv.state.loaded') >= 1; }, 'masters loaded'); })
    .then(function () { return E; });
}
function api(who) { return L.login(base, who); }
function pngBytes(w, h, extra) {                                     // a minimal valid-looking PNG header + padding (the mock reads the signature and the IHDR size)
  var b = Buffer.alloc(33 + (extra || 0)); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0); b.writeUInt32BE(13, 8); b.write('IHDR', 12); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b;
}
function putOn(E, name, value) { E.ctx['__' + name] = value; return '__' + name; }

/* ====================================================================== */
t('loader: after sign-in DB.* is filled with the screens\' shapes (ids as strings, categories / units / groups as names), prices as a map, nothing from the local blob', function () {
  return signIn('admin').then(function (E) {
    eq(E.run('DB.brands.map(function (b) { return [b.id, b.n, b.cat, b.on]; })'), [['1', 'Havells', 'Primary', 1], ['2', 'Polycab', 'Primary', 1]]);
    eq(E.run('DB.products.map(function (p) { return [p.id, p.n, p.cat, p.unit, p.size]; })'), [['1', 'MCB 2P 32A', 'AC', 'Nos', ''], ['2', 'SPD DC 1000V', 'DC', 'Nos', ''], ['3', 'Cable 4 sq mm', 'DC', 'Mtr', '4']]);
    eq(E.run('DB.units'), ['Nos', 'Mtr']); eq(E.run('DB.product_cats'), ['AC', 'DC']); eq(E.run('DB.bomGroups'), ['DCDB']);
    eq(E.run('DB.prices'), { '1_1': 210, '1_2': 940, '2_3': 38.5 });
    eq(E.run('gP("1","1")'), 210, 'gP reads the cache by string ids');
    eq(E.run('DB.boms[0].n'), 'DCDB 2in2out'); eq(E.run('DB.boms[0].cat'), 'DCDB'); eq(E.run('DB.boms[0].items.length'), 2);
    ok(E.run('typeof DB.brands[0]._v') === 'string', 'the server stamp is kept verbatim for the lock');
    eq(E.run('CO.name'), M.state().data[1].settings.legal_name, 'CO from the settings of the server'); ok(E.run('CO.name').length > 3);
    eq(E.run('Store.useServer().indexOf("prices") >= 0 && Store.useServer().indexOf("bomTemplates") >= 0'), true);
    ok(!Object.keys(E.store).some(function (k) { return /_db$/.test(k) && /Havells/.test(E.store[k]); }), 'masters must not be in the local blob');
  });
});
t('role user: no cost anywhere (DB.prices empty, sell rates in DB.sellPrices, template lines without rate), masters writes refused before any request', function () {
  return signIn('user').then(function (E) {
    eq(E.run('DB.prices'), {}); ok(E.run('Object.keys(DB.sellPrices).length') === 3 && E.run('DB.sellPrices["1_1"]') === 252, 'sell prices (cost x 1.2)');
    ok(!/rate|fixedRate/.test(JSON.stringify(E.run('DB.boms'))), 'a template line of a user carries no rate: ' + JSON.stringify(E.run('DB.boms[0].items')));
    ok(!/default_markup|unit_cost|marginDefault":2/.test(JSON.stringify(E.run('Store.boot.settings'))), 'no margin in the settings of a user');
    var n = E.seen.length;
    eq(E.run('brandEdit("1", "n", "Hacked", {value:""})'), false);
    eq(E.run('setPrice("1", "1", 5)'), false);
    eq(E.run('typeof delBrand("1")'), 'undefined');
    eq(E.seen.length, n, 'no request left the browser');
    eq(E.run('DB.brands[0].n'), 'Havells');
    return api('user').then(function (c) { return c.req('POST', 'brands', { name: 'Direct' }).then(function (r) { eq(r.status, 403); return c.req('GET', 'prices'); }).then(function (r) { eq(r.status, 403); return c.req('PUT', 'prices', { cells: [] }); }).then(function (r) { eq(r.status, 403, 'the server refuses too'); }); });
  });
});
t('brand: add writes through the server first (cache gets the answer, id as string), edit keeps the lock, nothing in the local blob', function () {
  return resetMock().then(function () { return signIn('manager'); }).then(function (E) {
    E.run('addBrand()'); E.field('nb-name', 'Luminous'); E.field('nb-cat', 'Indian'); E.field('nb-note', 'inverters');
    E.run('moOk()');
    return waitFor(function () { return E.run('DB.brands.length') === 3; }, 'brand added').then(function () {
      var b = E.run('DB.brands[2]');
      eq([b.n, b.cat, b.note, b.on], ['Luminous', 'Indian', 'inverters', 1]); ok(/^\d+$/.test(b.id), 'server id'); ok(b._v, 'lock kept');
      eq(M.state().data[1].brands.length, 3, 'the server has it');
      eq(E.run('brandEdit("' + b.id + '", "note", "solar inverters", {value:""})') && true, true);
      return waitFor(function () { return E.run('DB.brands[2].note') === 'solar inverters'; }, 'edit written back');
    }).then(function () {
      eq(M.state().data[1].brands[2].note, 'solar inverters');
      ok(!Object.keys(E.store).some(function (k) { return /_db$/.test(k) && /Luminous/.test(E.store[k]); }), 'not in the local blob');
    });
  });
});
t('stale (409): a brand changed by someone else is NOT overwritten, the screen offers a reload, the input is put back', function () {
  return resetMock().then(function () { return signIn('manager'); }).then(function (E) {
    return api('admin').then(function (c) { return c.req('PATCH', 'brands/1', { expected_updated_at: M.state().data[1].brands[0].updated_at, note: 'by someone else' }); }).then(function (r) {
      eq(r.status, 200);
      E.run('askConfirm = function (m, o, y) { __confirms.push(String(m) + "|" + (o && o.title)); }');
      var el = putOn(E, 'el', { value: 'Mine', checked: false });
      E.run('brandEdit("1", "note", "my note", ' + el + ')');
      return waitFor(function () { return E.run('__confirms.length') === 1; }, 'reload offered');
    }).then(function () {
      ok(/Someone else changed this/.test(E.run('__confirms[0]')) && /Out of date/.test(E.run('__confirms[0]')), E.run('__confirms[0]'));
      eq(M.state().data[1].brands[0].note, 'by someone else', 'their change survives');
      eq(E.run('DB.brands[0].note'), '', 'cache not changed by a refused save');
      eq(E.ctx.__el.value, '', 'input restored');
    });
  });
});
t('delete in use: the SERVER answers 409 with the counts; the screen shows that sentence and offers "deactivate instead"; an unused brand is deleted with only its own prices', function () {
  return resetMock().then(function () { return signIn('admin'); }).then(function (E) {
    E.run('askConfirm = function (m, o, y) { y(); }');
    E.run('delBrand("1")');                                  // Havells: used by 2 template lines (cache says blocking -> local dialog first)
    ok(/is in use/.test(E.html('mo-b')), 'blocked dialog');
    E.run('closeMo && closeMo()');
    // a brand that only the SERVER knows is used: add a quote item in the mock, the cache cannot know
    return api('admin').then(function (c) {
      return c.req('POST', 'brands', { name: 'Quoted' }).then(function (r) {
        var id = r.body.id; M.state().data[1].quotes.push({ id: 90, boms: [{ items: [{ brand_id: id, product_id: 1 }] }] });
        return E.run('MastersSrv.load()').then(function () {
          E.run('delBrand("' + id + '")');
          return waitFor(function () { return /Deactivate it instead of deleting it/.test(E.html('mo-b')); }, 'server refusal shown').then(function () {
            var h = E.html('mo-b');
            ok(/1 quote\(s\), 0 template line\(s\) and 0 other record\(s\)\. Deactivate it instead of deleting it/.test(h), h);
            ok(/Deactivate instead/.test(E.html('mo-f')), 'deactivate offered');
            eq(M.state().data[1].brands.filter(function (b) { return b.name === 'Quoted'; }).length, 1, 'still on the server');
            E.run('moOk()');                                  // "Deactivate instead"
            return waitFor(function () { return M.state().data[1].brands.filter(function (b) { return b.name === 'Quoted'; })[0].is_active === false; }, 'deactivated');
          });
        });
      });
    }).then(function () {
      return api('admin').then(function (c) { return c.req('POST', 'brands', { name: 'Spare' }).then(function (r) {
        return c.req('PUT', 'prices', { cells: [{ brand_id: r.body.id, product_id: 1, unit_cost: 11 }] }).then(function () { return E.run('MastersSrv.load()'); }).then(function () {
          eq(E.run('Object.keys(DB.prices).length'), 4);
          E.run('delBrand("' + r.body.id + '")');
          return waitFor(function () { return E.run('DB.brands.every(function (b) { return b.n !== "Spare"; })'); }, 'deleted').then(function () {
            eq(E.run('Object.keys(DB.prices).sort()'), ['1_1', '1_2', '2_3'], 'only its own price went');
            eq(M.state().data[1].prices.length, 3);
          });
        });
      }); });
    });
  });
});
t('role matrix: manager edits but cannot delete (client rule), admin deletes; the server refuses a user even if the browser were tampered with', function () {
  return resetMock().then(function () { return signIn('manager'); }).then(function (E) {
    var n = E.seen.length;
    E.run('delBrand("2")'); eq(E.seen.length, n, 'manager delete: no request (admin only in the UI)');
    ok(E.run('_userCan("edit_masters")') && !E.run('_userCan("delete_masters")'));
    return api('manager').then(function (c) { return c.req('POST', 'units', { name: 'Set' }).then(function (r) { eq(r.status, 201); }); });
  }).then(function () { return api('user'); }).then(function (c) {
    return c.req('POST', 'products', { name: 'Hack' }).then(function (r) { eq(r.status, 403); return c.req('DELETE', 'brands/2'); }).then(function (r) { eq(r.status, 403); return c.req('PUT', 'bom-templates/1', {}); }).then(function (r) { eq(r.status, 403); });
  });
});
t('units / categories / groups: add, rename (products follow), delete in use refused with the server sentence, category with products: move then delete', function () {
  return resetMock().then(function () { return signIn('admin'); }).then(function (E) {
    E.run('askConfirm = function (m, o, y) { y(); }');
    E.run('addUnit()'); E.field('nu-name', 'Set'); E.run('moOk()');
    return waitFor(function () { return E.run('DB.units.indexOf("Set") >= 0'); }, 'unit added').then(function () {
      var el = putOn(E, 'ue', { dataset: { old: 'Mtr' }, value: 'Metre' });
      E.run('unitRename(' + el + ')');
      return waitFor(function () { return E.run('DB.units.indexOf("Metre") >= 0'); }, 'renamed');
    }).then(function () {
      eq(E.run('DB.products[2].unit'), 'Metre', 'products follow the rename'); eq(M.state().data[1].units[1].name, 'Metre');
      E.run('delUnit("Nos")');                                // used by 2 products: local dialog (cache knows)
      ok(/is in use/.test(E.html('mo-b')));
      // category AC has 1 product: move to DC then delete
      E.run('delCat("AC")');
      E.field('dc-target', 'DC'); E.run('moOk()');
      return waitFor(function () { return E.run('DB.product_cats').length === 1; }, 'category moved and deleted');
    }).then(function () {
      eq(E.run('DB.products.map(function (p) { return p.cat; })'), ['DC', 'DC', 'DC']);
      eq(M.state().data[1]['product-categories'].map(function (c) { return c.name; }), ['DC']);
      eq(M.state().data[1].products.map(function (p) { return p.category_id; }), [2, 2, 2]);
    });
  });
});
t('price matrix: a cell is set / cleared through the server (PUT prices), the cell shows the old price when the server refuses, 0 clears, invalid input sends nothing', function () {
  return resetMock().then(function () { return signIn('manager'); }).then(function (E) {
    E.run('pmFilter = ""; pmBrand = ""');
    var el = putOn(E, 'cell', { dataset: { b: '1', p: '3' }, value: '₹ 1,250.50', closest: function () { return null; } });
    E.run('pmCellChange(' + el + ')');
    return waitFor(function () { return E.run('DB.prices["1_3"]') === 1250.5; }, 'set').then(function () {
      eq(M.state().data[1].prices.filter(function (p) { return p.brand_id === 1 && p.product_id === 3; })[0].unit_cost, 1250.5);
      E.ctx.__cell.value = '0'; E.run('pmCellChange(__cell)');
      return waitFor(function () { return E.run('DB.prices["1_3"]') === undefined; }, 'cleared by 0');
    }).then(function () {
      eq(M.state().data[1].prices.length, 3);
      var n = E.seen.length; E.ctx.__cell.value = 'abc'; E.run('pmCellChange(__cell)'); eq(E.seen.length, n, 'invalid: no request');
      return mockPost('fail', { path: 'prices', method: 'PUT', status: 503, times: 1 });
    }).then(function () {
      E.ctx.__cell.value = '99'; E.run('pmCellChange(__cell)');
      return waitFor(function () { return E.toasts().some(function (m) { return /server had a problem/i.test(m); }); }, 'error toast');
    }).then(function () { eq(E.run('DB.prices["1_3"]'), undefined, 'refused: cache unchanged'); eq(E.ctx.__cell.value, '', 'the cell shows the old (no) price again'); });
  });
});
t('price cells: 1000 per request (each one transaction); a refusal in a later request reports exactly what was saved before it and changes nothing in that request; unknown ids are refused (409)', function () {
  return resetMock().then(function () { return signIn('admin'); }).then(function (E) {
    var d = M.state().data[1]; for (var i = 10; i < 1100; i++) d.products.push({ id: i, code: 'p' + i, name: 'P' + i, category_id: 1, spec: '', size: '', unit_id: 1, is_active: true, sort_order: 0, updated_at: '2026-10-01T09:00:00.000001+00:00' });
    return E.run('MastersSrv.load()').then(function () {
      var ops = []; for (var i = 10; i < 1010; i++) ops.push({ bid: '2', pid: String(i), v: i });
      ops.push({ bid: '2', pid: '999999', v: 5 });                      // the 1001st cell: unknown product -> the second request is refused
      E.ctx.__ops = ops;
      return E.run('MastersSrv.setCells(__ops)');
    }).then(function (r) {
      eq([r.ok, r.applied, r.total], [false, 1000, 1001]); eq(r.error.status, 409);
      eq(M.state().data[1].prices.length, 3 + 1000, 'the first request is saved');
      eq(E.run('Object.keys(DB.prices).length'), 3 + 1000, 'the cache follows exactly what the server saved');
      var more = []; for (var i = 1010; i < 1100; i++) more.push({ bid: '2', pid: String(i), v: 1 });
      E.ctx.__more = more; return E.run('MastersSrv.setCells(__more)');
    }).then(function (r) {
      eq([r.ok, r.applied], [true, 90]);
      return fetch(base + '/api/_mock/log').then(function (x) { return x.json(); });
    }).then(function (log) {
      eq(log.filter(function (l) { return l.method === 'PUT' && l.path === 'prices'; }).map(function (l) { return l.status; }), [200, 409, 200]);
      return api('admin').then(function (c) { return c.req('PUT', 'prices', { cells: [{ brand_id: 1, product_id: 1, unit_cost: 1 }, { brand_id: 1, product_id: 1, unit_cost: 2 }] }); });
    }).then(function (r) { eq(r.status, 400, 'the same cell twice is refused by the database function'); });
  });
});
t('BOM templates: a typed (fixed) rate is stored as fixed_rate with the rate, a fallback rate is not fixed, item note and margin survive, the lock protects a second editor, a user sees no rate', function () {
  return resetMock().then(function () { return signIn('manager'); }).then(function (E) {
    var v = { n: 'Fixed test', cat: 'DCDB', specs: 's', tags: ['a', 'b'], items: [{ pid: '1', bid: '1', qty: 2, rate: 300, fixedRate: true, note: 'n1' }, { pid: '2', bid: '1', qty: 1.5, rate: 800 }, { pid: '3', bid: '2', qty: 3, mr: 25 }] };
    E.ctx.__v = v;
    return E.run('MastersSrv.saveTemplate(null, __v)').then(function (okk) {
      eq(okk, true);
      var s = M.state().data[1]['bom-templates'].filter(function (x) { return x.name === 'Fixed test'; })[0];
      eq(s.items.map(function (i) { return [i.rate_override, i.fixed_rate, i.markup_pct, i.note]; }), [[300, true, null, 'n1'], [800, false, null, ''], [null, false, 25, '']]);
      eq(s.tags, ['a', 'b']); eq(s.group_id, 1);
      return E.run('MastersSrv.load()');
    }).then(function () {
      var tp = E.run('DB.boms.filter(function (b) { return b.n === "Fixed test"; })[0]');
      eq(tp.items.map(function (i) { return [i.rate, i.fixedRate === true, i.mr]; }), [[300, true, undefined], [800, false, undefined], [undefined, false, 25]]);
      eq(E.run('tmplSource(DB.boms.filter(function (b) { return b.n === "Fixed test"; })[0].items[0])'), 'fixed');
      eq(E.run('tmplRate(DB.boms.filter(function (b) { return b.n === "Fixed test"; })[0].items[1])'), 940 > 0 ? 940 : 0, 'matrix wins over a non-fixed fallback rate');
      // second editor: change on the server, then save with the old stamp
      var id = tp.id, old = tp._v;
      return api('admin').then(function (c) { return c.req('PUT', 'bom-templates/' + id, { expected_updated_at: old, name: 'Fixed test', group_id: 1, specs: 'other', tags: [], items: [{ product_id: 1, brand_id: 1, qty: 1 }] }); }).then(function (r) {
        eq(r.status, 200);
        E.run('askConfirm = function (m, o, y) { __confirms.push(String(m)); }');
        E.ctx.__v2 = { n: 'Fixed test', cat: 'DCDB', specs: 'mine', tags: [], items: [{ pid: '1', bid: '1', qty: 9 }] };
        return E.run('MastersSrv.saveTemplate(DB.boms.filter(function (b) { return b.n === "Fixed test"; })[0], __v2)');
      });
    }).then(function (res) {
      eq(res, false); ok(/Someone else changed this/.test(E.run('__confirms[0]')));
      eq(M.state().data[1]['bom-templates'].filter(function (x) { return x.name === 'Fixed test'; })[0].specs, 'other', 'their version stands');
      return api('user').then(function (c) { return c.req('GET', 'bom-templates'); });
    }).then(function (r) { ok(!/rate_override|fixed_rate|markup_pct/.test(r.text), 'a user must not see cost fields: ' + r.text.slice(0, 200)); });
  });
});
t('pricelists: save copies the SERVER matrix, prices are read when a list is opened, apply writes an archived backup first then the prices, assign moves a customer, delete of a list a quote used is refused with the server sentence', function () {
  return resetMock().then(function () { return signIn('manager'); }).then(function (E) {
    E.run('askConfirm = function (m, o, y) { y(); }');
    E.run('savePricelistTpl()'); E.field('spl-name', 'Wholesale'); E.field('spl-type', 'Wholesale'); E.field('spl-from', '2026-01-01'); E.field('spl-to', '2026-12-31'); E.field('spl-notes', 'n');
    E.run('moOk()');
    return waitFor(function () { return E.run('DB.pricelists.length') === 1; }, 'saved').then(function () {
      var pl = E.run('DB.pricelists[0]');
      eq([pl.name, pl.type, pl.validFrom, pl.status, pl.priceCount], ['Wholesale', 'Wholesale', '2026-01-01', 'active', 3]);
      eq(M.state().data[1].pricelists[0].prices.length, 3, 'copied on the server');
      return api('manager');
    }).then(function (c) {
      return c.req('PUT', 'prices', { cells: [{ brand_id: 1, product_id: 1, unit_cost: 400 }] }).then(function () { return E.run('MastersSrv.load()'); }).then(function () {
        E.run('openPricelistTpl("1")');
        return waitFor(function () { return E.run('DB.pricelists[0]._loaded') === true; }, 'prices fetched on open');
      }).then(function () {
        eq(E.run('DB.pricelists[0].prices'), { '1_1': 210, '1_2': 940, '2_3': 38.5 }, 'the list kept the snapshot');
        E.run('loadPricelistTpl("1")'); E.run('moOk()');
        return waitFor(function () { return M.state().data[1].prices.filter(function (p) { return p.brand_id === 1 && p.product_id === 1; })[0].unit_cost === 210; }, 'applied: ' + JSON.stringify(E.toasts()) + E.html('mo-b').slice(0,300));
      }).then(function () {
        var bk = M.state().data[1].pricelists.filter(function (p) { return /^Backup before applying/.test(p.name); })[0];
        ok(bk && bk.is_active === false && bk.prices.length === 3, 'archived backup holds the previous matrix');
        eq(bk.prices.filter(function (p) { return p.product_id === 1; })[0].unit_cost, 400);
        return c.req('POST', 'customers', { name: 'Zed' });
      }).then(function (r) {
        return E.run('MastersSrv.assignPricelist("1", ["1","2"])').then(function (okk) {
          eq(okk, true); eq(E.run('DB.pricelists[0].customer_ids'), ['1', '2']); eq(E.run('DB.pricelists[0].assignedTo'), '1');
          return E.run('MastersSrv.assignPricelist("2", ["2"])');      // the backup list takes customer 2 away from the first list
        });
      }).then(function () {
        eq(E.run('DB.pricelists[0].customer_ids'), ['1']);
        M.state().data[1].quotes.push({ id: 91, pricelist_id: 1, boms: [] });
        E.run('deletePricelistTpl("1")');
        return waitFor(function () { return E.toasts().length >= 0 && M.state().data[1].pricelists.length === 2 && E.run('DB.pricelists.length') === 2; }, 'still there').then(function () { return sleep(150); });
      }).then(function () {
        eq(M.state().data[1].pricelists.length, 2, 'refused: quotes used it');
        // sell prices of a user follow the list
        return api('user').then(function (u) { return u.req('GET', 'sell-prices?pricelist_id=1').then(function (r) { eq(r.body.filter(function (x) { return x.product_id === 1; })[0].sell_rate, 252, '210 x 1.2 from the list'); ok(!/unit_cost/.test(r.text)); }); });
      });
    });
  });
});
t('CSV import against the server: new brands / categories / products and price cells are written; a refusal in the middle stops and the report lists what was applied; the cache is reloaded from the server', function () {
  return resetMock().then(function () { return signIn('admin'); }).then(function (E) {
    var csv = 'name,category,spec,size,unit,active\nSolar Lamp,Lighting,10 W,,Nos,1\nCable 6 sq mm,DC,,6,Mtr,1\n';
    var out = E.run('SU.importProductsCSV(' + JSON.stringify(csv) + ', _mastersState())');
    eq(out.report.errors.length, 0, JSON.stringify(out.report.errors));
    E.ctx.__next = out.next;
    return E.run('MastersSrv.applyCsv("products", __next)').then(function (r) {
      eq(r.ok, true); ok(/2 product\(s\)/.test(r.steps.join(',')) && /categor/.test(r.steps.join(',')), r.steps.join(','));
      var d = M.state().data[1];
      eq(d.products.length, 5); eq(d['product-categories'].map(function (c) { return c.name; }), ['AC', 'DC', 'Lighting']);
      var np = d.products.filter(function (p) { return p.name === 'Solar Lamp'; })[0];
      eq([np.category_id, np.unit_id, np.spec], [3, 1, '10 W']);
      return E.run('MastersSrv.load()');
    }).then(function () {
      // prices CSV: a new price + one cleared; then a server failure on the cell write
      var csvP = E.run('SU.pricesToRows({brands: DB.brands, products: DB.products, prices: DB.prices})');
      var rows = csvP.map(function (r) { return r.join(','); });
      return null;
    }).then(function () {
      // prices import: build next by hand like importPricesCSV does (set 1_3, clear 1_2)
      var nxt = E.run('(function(){ var n = JSON.parse(JSON.stringify(_mastersState())); n.prices["1_3"] = 77; delete n.prices["1_2"]; return n; })()');
      E.ctx.__n2 = nxt;
      return mockPost('fail', { path: 'prices', method: 'PUT', status: 500, times: 1 }).then(function () { return E.run('MastersSrv.applyCsv("prices", __n2)'); });
    }).then(function (r) {
      eq(r.ok, false); ok(r.error, 'error kept'); eq(M.state().data[1].prices.length, 3, 'nothing half applied');
      return E.run('MastersSrv.applyCsv("prices", __n2)');
    }).then(function (r) {
      eq(r.ok, true); eq(r.steps, ['2 price cell(s)']);
      eq(M.state().data[1].prices.filter(function (p) { return p.product_id === 3 && p.brand_id === 1; })[0].unit_cost, 77);
      eq(M.state().data[1].prices.filter(function (p) { return p.product_id === 2; }).length, 0, 'cleared');
    });
  });
});
t('settings: CO is filled from the server (0 % GST is valid), Save Profile sends only what changed with the lock, server field errors are marked and nothing is saved, a stale save is not applied', function () {
  return resetMock().then(function () { return signIn('admin'); }).then(function (E) {
    eq([E.run('CO.gstRate'), E.run('coGstRate()'), E.run('coMarkupDefault()'), E.run('CO.quotePrefx')], [18, 18, 20, 'Q']);
    E.run('PAGE = "profile"'); E.run('CO.gstRate = 0; CO.tagline = "Solar for all"; CO.marginDefault = 25');
    return E.run('MastersSrv.saveProfile()').then(function (okk) {
      eq(okk, true);
      var s = M.state().data[1];
      eq([s.settings.gst_rate, s.settings.tagline, s.costSettings.default_markup_pct], [0, 'Solar for all', 25]);
      eq(E.run('coGstRate()'), 0, '0 is a valid GST rate'); eq(E.run('coMarkupDefault()'), 25);
      eq(E.run('MastersSrv.settingsDiff()'), {}, 'nothing left to save');
      E.run('CO.gstin = "BAD"');
      return E.run('MastersSrv.saveProfile()');
    }).then(function (okk) {
      eq(okk, false); ok(E.toasts().some(function (m) { return /GSTIN/.test(m); }), E.toasts().join('|'));
      eq(M.state().data[1].settings.gstin, '');
      E.run('CO.gstin = ""; CO.city = "Surat"');
      return api('admin').then(function (c) { return c.req('PATCH', 'settings', { expected_updated_at: M.state().data[1].settings.updated_at, phone: '123' }); });
    }).then(function (r) {
      eq(r.status, 200);
      E.run('askConfirm = function (m, o, y) { __confirms.push(String(m)); }');
      return E.run('MastersSrv.saveProfile()');
    }).then(function (okk) {
      eq(okk, false); ok(/Someone else changed this/.test(E.run('__confirms[0]')));
      eq(M.state().data[1].settings.city, '', 'the stale save changed nothing');
      eq(M.state().data[1].settings.phone, '123');
    });
  });
});
t('settings: the new fields (PO prefix, user discount limit, validity days, default discount, GST default) are read and written; display preferences stay in the browser, not on the server', function () {
  return resetMock().then(function () { return signIn('admin'); }).then(function (E) {
    E.run('PAGE = "profile"');
    E.run('CO.poPrefix = "PO-X"; CO.maxDiscountPctUser = 7.5; CO.validityDays = 60; CO.validityDefault = "60 Days"; CO.defaultDisc = 2; CO.gstDefaultOn = false; CO.dateFormat = "YYYY-MM-DD"');
    return E.run('MastersSrv.saveProfile()').then(function (okk) {
      eq(okk, true);
      var s = M.state().data[1].settings;
      eq([s.po_prefix, s.max_discount_pct_user, s.validity_days, s.default_discount_pct, s.gst_default_on], ['PO-X', 7.5, 60, 2, false]);
      ok(!('invoice_prefix' in s) && !('invoice_due_days' in s), 'no invoice settings on the server');
      ok(!('dateFormat' in s) && !('date_format' in s), 'display preferences are not sent');
      E.run('persistCO()');
      ok(/YYYY-MM-DD/.test(E.store['ms_c1_ui'] || ''), 'saved in the browser under the _ui key'); ok(!E.store['ms_c1_co'], 'the old profile blob is not written');
      E.run('CO.poPrefix = "-bad-"');
      return E.run('MastersSrv.saveProfile()');
    }).then(function (okk) { eq(okk, false, 'prefix rule'); eq(M.state().data[1].settings.po_prefix, 'PO-X'); });
  });
});
t('Company Profile page in server mode: the server-only fields are drawn (escaped), local mode draws none of them', function () {
  return resetMock().then(function () { return signIn('admin'); }).then(function (E) {
    E.run('CO.state = "<b>Guj</b>"');
    var h = E.run('rProfile()');
    ok(/id="co-popfx"/.test(h) && /id="co-gst-on"/.test(h) && /id="co-pan"/.test(h), 'server-only fields');
    ok(!/co-ipfx|co-due-days|[Ii]nvoice/.test(h), 'no invoice prefix / due days fields');
    ok(h.indexOf('<b>Guj') < 0 && h.indexOf('&lt;b&gt;Guj') >= 0, 'escaped');
    var E2 = makeEnv(); E2.run('Store.reset(); Store.init({ mode: "local" }); CURRENT_USER = {id:"u", role:"admin", name:"A"};');
    ok(!/co-popfx|co-gst-on/.test(E2.run('rProfile()')), 'local mode unchanged');
  });
});
t('bank on the profile: two fields (bank name -> bank_name, account / UPI -> bank_account, 40 chars), printed on two lines; an older single "bank" value becomes the bank name in local mode', function () {
  return resetMock().then(function () { return signIn('admin'); }).then(function (E) {
    E.run('PAGE = "profile"; CO.bankName = "HDFC Bank, Limbdi"; CO.bank = "A/C 123456789"; CO.ifsc = "HDFC0001234"');
    return E.run('MastersSrv.saveProfile()').then(function (okk) {
      eq(okk, true); var s = M.state().data[1].settings;
      eq([s.bank_name, s.bank_account, s.ifsc], ['HDFC Bank, Limbdi', 'A/C 123456789', 'HDFC0001234']);
      var f = E.run('printBankBlock()');   // the print redesign replaced printFooter: one labelled line per bank field
      ok(f.indexOf('<span>HDFC Bank, Limbdi</span>') >= 0 && f.indexOf('<span>A/C 123456789</span>') >= 0 && f.indexOf('<span>HDFC0001234</span>') >= 0, f);
      var pf = E.run('rProfile()'); ok(pf.indexOf('id="co-bankname"') >= 0 && pf.indexOf('Account No.') >= 0);
      E.run('CO.bank = new Array(42).join("9")');
      return E.run('MastersSrv.saveProfile()');
    }).then(function (okk) { eq(okk, false, 'the 40 character limit of bank_account comes back as an error'); eq(M.state().data[1].settings.bank_account, 'A/C 123456789'); });
  }).then(function () {
    var E = makeEnv(); E.run('Store.reset(); Store.init({ mode: "local" });');
    E.run('COMPANIES = [{id:"c1", name:"Old Co"}]; CURRENT_COMPANY_ID = "c1";');
    E.store['ms_cc1_co'] = JSON.stringify({ bank: 'HDFC Bank A/C 12345', ifsc: 'X1' });
    E.run('loadCoFromCompany("c1")');
    eq(E.run('[CO.bankName, CO.bank, CO.ifsc]'), ['HDFC Bank A/C 12345', '', 'X1']);
    E.store['ms_cc1_co'] = JSON.stringify({ bankName: 'B', bank: 'ACC', ifsc: 'X1' });
    E.run('loadCoFromCompany("c1")');
    eq(E.run('[CO.bankName, CO.bank]'), ['B', 'ACC'], 'a profile that already has both is not touched');
  });
});
t('settings: only an admin writes (manager and user are refused by the browser and by the server); the Settings page sends the GST rate on its own', function () {
  return resetMock().then(function () { return signIn('manager'); }).then(function (E) {
    E.run('PAGE = "profile"; CO.tagline = "x"');
    return E.run('MastersSrv.saveProfile()').then(function (okk) {
      eq(okk, false); eq(M.state().data[1].settings.tagline, '');
      return api('manager').then(function (c) { return c.req('PATCH', 'settings', { expected_updated_at: M.state().data[1].settings.updated_at, tagline: 'x' }); });
    }).then(function (r) { eq(r.status, 403); return signIn('admin'); });
  }).then(function (E) {
    E.run('PAGE = "settings"; CO.gstRate = 12; persistCO()');
    return waitFor(function () { return M.state().data[1].settings.gst_rate === 12; }, 'gst rate saved from the settings page');
  });
});
t('logo: PNG upload goes through the server with the lock, the preview is a data URL fetched through the API (no storage path anywhere), SVG / oversize / wrong lock / non-admin are refused', function () {
  return resetMock().then(function () { return signIn('admin'); }).then(function (E) {
    var png = new Blob([pngBytes(100, 50)], { type: 'image/png' });
    E.ctx.__png = png;
    eq(E.run('MastersSrv.logoProblem(new Blob(["<svg/>"], {type:"image/svg+xml"}))') !== '', true, 'SVG refused in the browser');
    eq(E.run('MastersSrv.logoProblem(__png)'), '');
    return E.run('MastersSrv.uploadLogo(__png, "logo.png")').then(function (okk) {
      eq(okk, true); eq(M.state().data[1].settings.has_logo, true); eq(M.state().data[1].logo.mime, 'image/png');
      ok(/^data:image\/png;base64,/.test(E.run('CO.logoData')), 'preview data URL');
      ok(E.seen.some(function (s) { return /\/api\/settings\/logo\?v=/.test(s.url); }), 'streamed through the API');
      ok(!E.seen.some(function (s) { return /supabase|storage/i.test(s.url); }));
      // direct API attacks
      return api('admin');
    }).then(function (c) {
      function post(bytes, type, stamp) {
        var fd = new FormData(); fd.append('expected_updated_at', stamp); fd.append('file', new Blob([bytes], { type: type }), 'x');
        return c.f(base + '/api/settings/logo', { method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': 'x' }, body: fd });
      }
      return c.req('GET', 'settings').then(function (s) {
        var stamp = s.body.updated_at;
        return c.req('POST', 'settings/logo', {}).then(function (r) { eq(r.status, 400, 'JSON instead of a file'); });
      });
    });
  }).then(function () { return resetMock().then(function () { return api('admin'); }); }).then(function (c) {
    // multipart attacks through the same client: the mock reads the bytes, not the name or the type
    var stamp, csrf;
    return c.req('GET', 'settings').then(function (s) { stamp = s.body.updated_at; return c.req('GET', 'auth/me'); }).then(function (me) {
      csrf = me.body.csrf_token;
      function post(bytes, type, st) {
        var fd = new FormData(); fd.append('expected_updated_at', st); fd.append('file', new Blob([bytes], { type: type }), 'logo.png');
        return c.f(base + '/api/settings/logo', { method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': csrf, 'X-Estimator-Company': '1' }, body: fd }).then(function (res) { return res.text().then(function (x) { return { status: res.status, text: x }; }); });
      }
      return post(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'image/png', stamp).then(function (r) {
        eq(r.status, 400, 'an SVG sent as image/png is refused by its bytes'); ok(/PNG, JPEG or WebP/.test(r.text));
        return post(pngBytes(100, 50, 1048576), 'image/png', stamp);
      }).then(function (r) {
        eq(r.status, 400); ok(/1 MB/.test(r.text));
        return post(pngBytes(5000, 10), 'image/png', stamp);
      }).then(function (r) {
        eq(r.status, 400, 'too many pixels');
        return post(pngBytes(10, 10), 'image/png', 'old-stamp');
      }).then(function (r) {
        eq(r.status, 409, 'stale lock'); eq(M.state().data[1].settings.has_logo, false);
        return post(pngBytes(10, 10), 'image/png', stamp);
      }).then(function (r) { eq(r.status, 201); });
    });
  }).then(function () { return api('manager'); }).then(function (c) {
    return c.req('GET', 'auth/me').then(function (me) {
      var fd = new FormData(); fd.append('expected_updated_at', 'x'); fd.append('file', new Blob([pngBytes(10, 10)], { type: 'image/png' }), 'l.png');
      return c.f(base + '/api/settings/logo', { method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': me.body.csrf_token, 'X-Estimator-Company': '1' }, body: fd }).then(function (res) { eq(res.status, 403, 'manager cannot upload'); return c.req('GET', 'settings/logo'); });
    }).then(function (r) { eq(r.status, 200, 'any member can read the logo'); });
  });
});
t('logo: remove (admin) deletes on the server and refreshes the lock; the next save still works', function () {
  return resetMock().then(function () { return signIn('admin'); }).then(function (E) {
    E.ctx.__png = new Blob([pngBytes(80, 40)], { type: 'image/png' });
    return E.run('MastersSrv.uploadLogo(__png, "l.png")').then(function () {
      eq(M.state().data[1].settings.has_logo, true);
      return E.run('MastersSrv.removeLogo()');
    }).then(function (okk) {
      eq(okk, true); eq(M.state().data[1].settings.has_logo, false); eq(E.run('CO.logoData'), '');
      E.run('PAGE = "profile"; CO.tagline = "after logo"');
      return E.run('MastersSrv.saveProfile()');
    }).then(function (okk) { eq(okk, true, 'lock was refreshed'); eq(M.state().data[1].settings.tagline, 'after logo'); });
  });
});
t('company switch: the loader reads the NEW company (a new company is empty, CO from its own settings), an answer of the old company that arrives late is dropped', function () {
  return resetMock().then(function () { return signIn('admin'); }).then(function (E) {
    return api('admin').then(function (c) { return c.req('POST', 'companies', { name: 'Fresh Co' }); }).then(function (r) {
      eq(r.status, 201);
      var id = String(r.body.created);
      return E.run('Store.switchCompany("' + id + '")').then(function () { return E.run('MastersSrv.load()'); }).then(function () {
        eq(E.run('DB.brands.length'), 0); eq(E.run('DB.products.length'), 0); eq(E.run('Object.keys(DB.prices).length'), 0); eq(E.run('DB.units'), []);
        eq(E.run('CO.name'), 'Fresh Co'); eq(E.run('CO.gstRate'), 18);
        return E.run('Store.switchCompany("1")');
      }).then(function () {
        var slow = E.run('MastersSrv.load()');          // a load for company 1 is on its way ...
        E.run('MastersSrv.state.loadSeq++');            // ... and a newer load / company switch overtakes it
        return slow;
      }).then(function () { eq(E.run('DB.brands.length'), 0, 'late answer of company 1 dropped'); });
    });
  });
});
t('no key and no storage path in the browser: the sources never mention a key or a Supabase URL, requests carry no Authorization / apikey header, the logo path is never built here', function () {
  var src = fs.readFileSync(path.join(ROOT, 'js', 'srv-masters.js'), 'utf8');
  ok(!/service_role|apikey|SUPABASE|supabase\.co|Authorization|estimator-files|\/logo\/[0-9a-f]/i.test(src), 'srv-masters.js mentions a key or a storage path');
  return signIn('admin').then(function (E) {
    E.ctx.__png = new Blob([pngBytes(30, 30)], { type: 'image/png' });
    return E.run('MastersSrv.uploadLogo(__png, "l.png")').then(function () {
      ok(E.seen.length > 5);
      E.seen.forEach(function (s) { var h = JSON.stringify(s.headers || {}); ok(!/authorization|apikey|bearer/i.test(h), 'header leak: ' + h); });
      ok(!/service|anon|eyJ/.test(JSON.stringify(E.run('Store.session'))), 'session holds no token');
    });
  });
});
t('local mode is untouched: without a server MastersSrv.on() is false and the old synchronous functions still work on the local blob', function () {
  var E = makeEnv();
  E.run('Store.reset(); Store.init({ mode: "local" }); MastersSrv.register();');
  eq(E.run('MastersSrv.on()'), false); eq(E.run('_srv()'), false);
  E.run('CURRENT_USER = {id:"u", role:"admin", name:"A"}; CURRENT_COMPANY_ID = "c1";');
  eq(E.run('typeof setPrice'), 'function');
  E.run('DB.brands = [{id:"b1", n:"X", cat:"Other", on:1, note:""}]; DB.products = [{id:"p1", n:"Y", cat:"AC", unit:"Nos", on:1}]; DB.prices = {};');
  eq(E.run('setPrice("b1","p1",12.5)'), true); eq(E.run('DB.prices["b1_p1"]'), 12.5);
  eq(E.run('brandEdit("b1","note","hello",{value:""})'), true); eq(E.run('DB.brands[0].note'), 'hello');
  ok(Object.keys(E.store).some(function (k) { return /_db$/.test(k) && /hello/.test(E.store[k]); }), 'local blob written');
  return Promise.resolve();
});

/* ====================================================================== */
L.startMock().then(function (m) {
  M = m; base = m.url;
  var p = Promise.resolve();
  cases.forEach(function (c) {
    p = p.then(function () { return Promise.resolve().then(c.fn).then(function () { pass++; }, function (e) { failed.push(c.name + ': ' + (e && e.message)); }); });
  });
  return p.then(function () { return m.close(); });
}).then(function () {
  console.log('masters-server.test.js: ' + pass + ' passed, ' + failed.length + ' failed');
  failed.forEach(function (f) { console.log('  FAIL ' + f); });
  process.exit(failed.length ? 1 : 0);
}, function (e) { console.log('masters-server.test.js: setup failed: ' + (e && e.stack || e)); process.exit(1); });
