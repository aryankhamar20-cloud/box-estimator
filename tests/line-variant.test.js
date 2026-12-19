/* The product variant of a BOM line (one size out of "16A/25A/32A"): chosen on the BOM, kept by the quote and the product order.
   Plain Node: node tests/line-variant.test.js   Real scripts, real requests to tools/mock-api.js. */
'use strict';
var fs = require('fs');
var path = require('path');
var L = require('./lib-mock.js');
var H = require('./lib-srv-env.js');

setTimeout(function () { console.log('line-variant.test.js: TIMED OUT after 240 s'); process.exit(1); }, 240000).unref();
var pass = 0, failed = [], cases = [];
function t(name, fn) { cases.push({ name: name, fn: fn }); }
function where() { var l = (new Error().stack || '').split('\n').filter(function (x) { return x.indexOf('line-variant.test.js') >= 0 && x.indexOf('where') < 0 && x.indexOf(' ok ') < 0 && x.indexOf(' eq ') < 0; })[0] || ''; var m = /srv-sales\.test\.js:(\d+)/.exec(l); return m ? ' (line ' + m[1] + ')' : ''; }
function ok(c, m) { if (!c) throw new Error((m || 'assertion failed') + where()); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'not equal') + where() + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b)); }
var waitFor = H.waitFor, sleep = H.sleep;
process.on('unhandledRejection', function (e) { if (!(e && e.name && /ApiError|StaleError|NetworkError|TimeoutError|SupersededError/.test(e.name))) { console.log('unhandled rejection: ' + (e && e.stack || e)); process.exit(1); } });   /* a deliberate failing request of a test whose answer nobody awaits */

var M, base;
function reset() { return fetch(base + '/api/_mock/reset', { method: 'POST' }); }
function clock(d) { return fetch(base + '/api/_mock/clock', { method: 'POST', body: JSON.stringify(d ? { today: d } : {}) }); }
function mockPost(p, body) { return fetch(base + '/api/_mock/' + p, { method: 'POST', body: JSON.stringify(body || {}) }); }
function logOf() { return fetch(base + '/api/_mock/log').then(function (r) { return r.json(); }); }

/* a signed-in browser of one role, masters loaded */
async function browser(who) {
  var E = H.serverEnv();
  await H.signIn(E, who);
  await H.shim(E);
  await waitFor(function () { return E.run('SrvSales.ready') === true; }, 'sales data loaded');
  E.run('toastEMS = function (m) { __toasts.push(String(m)); }; toast = function (m) { __toasts.push(String(m)); }; go = function (p) { __went.push(p); }; var __went = [];');
  return E;
}
function startEstimate(E, o) {
  o = o || {};
  E.run('newQuote(true)');
  E.run('s1AddBom("1")');   /* masters ids are the server ids as strings */
  if (o.qty) E.run('BLD.boms[0].qty = ' + o.qty);
  E.run('BLD.customer = ' + JSON.stringify(o.customer || 'Sun Fields Pvt Ltd') + '; BLD.title = ' + JSON.stringify(o.title || 'Roof job') + '; BLD.gst = ' + (o.gst === false ? 'false' : 'true'));
  if (o.date) E.run('BLD.date = ' + JSON.stringify(o.date));
  if (o.customerId) E.run('BLD.customerId = ' + o.customerId + '; BLD.customerName0 = BLD.customer');
}
function saveBuilder(E) {
  E.run('saveQuote()');
  return waitFor(function () { return E.run('BLD._origId !== undefined && BLD._origId !== null && !_bldDirty()'); }, 'quote saved');
}
async function savedQuote(E, o) { startEstimate(E, o); await saveBuilder(E); return E.run('JSON.parse(JSON.stringify(_byId(DB.quotes, BLD._origId)))'); }

var SU = require('../js/store-utils.js');
t('variant lists: what is offered, and what a line prints', function () {
  eq(SU.variantOptions('16A/32A 2P/4P 415Vac'), ['16A 2P 415Vac', '16A 4P 415Vac', '32A 2P 415Vac', '32A 4P 415Vac']);
  eq(SU.variantOptions('UV/OV SVR adjustable'), []); ok(!SU.hasVariant('UV/OV SVR adjustable'), 'UV/OV is not a choice');
  ok(SU.hasVariant('32A-200A 4P AC1'), 'an amp range needs a value'); eq(SU.variantOptions('32A-200A 4P AC1'), []);
  var p = { spec: '16A/32A 4P', size: '' };
  eq(SU.lineSpec(p, ''), '', 'never the whole list'); eq(SU.lineSpec(p, '32A 4P'), '32A 4P');
  eq(SU.lineSpec(p, '', '16A/32A 4P'), '', 'an older saved copy of the list is hidden too');
  eq(SU.lineSpec({ spec: '35mm DIN rail' }, ''), '35mm DIN rail');
});
t('a variant chosen on the BOM reaches the saved quote, stays on edit and goes to the product order', async function () {
  var E = await browser('admin');
  var tid = E.run('DB.boms[0].id');
  E.run('openBomBuilder(' + JSON.stringify(tid) + '); _tmplItems[0].variant = "32A 4P";' +
    'document.getElementById("bb-name").value = DB.boms[0].n; document.getElementById("bb-cat").value = DB.boms[0].cat; document.getElementById("bb-specs").value = ""; document.getElementById("bb-tags").value = ""; saveBomTemplate()');
  await waitFor(function () { return E.run('(gBom(' + JSON.stringify(tid) + ').items[0] || {}).variant') === '32A 4P'; }, 'BOM saved with its variant');
  var q = await savedQuote(E);
  var line = E.run('JSON.parse(JSON.stringify(_byId(DB.quotes, ' + q.id + ').boms[0].items[0]))');
  eq(line.variant, '32A 4P', 'the quote line keeps the variant');
  eq(line._sp, '32A 4P', 'the saved copy prints the variant only');
  E.run('BLD.title = "Roof job 2"');
  await saveBuilder(E);
  await waitFor(function () { return E.run('_byId(DB.quotes, ' + q.id + ').title') === 'Roof job 2'; }, 'edit saved');
  eq(E.run('_byId(DB.quotes, ' + q.id + ').boms[0].items[0].variant'), '32A 4P', 'still there after an edit');
  var r = await E.run('SrvSales.createPO(_byId(DB.quotes, ' + q.id + ')).then(function () { return "ok"; }, function (e) { return String(e && e.message); })');
  await waitFor(function () { return E.run('(DB.purchases || []).length') > 0; }, 'order made');
  ok(E.run('DB.purchases[DB.purchases.length - 1].items.some(function (i) { return i.tech === "32A 4P"; })'), 'the order line says 32A 4P (' + r + ')');
});

var chain;
L.startMock().then(function (m) {
  M = m; base = m.url; H.setBase(base);
  var chain = Promise.resolve();
  if (process.env.ONLY) cases = cases.filter(function (c) { return c.name.indexOf(process.env.ONLY) >= 0; });        /* ONLY=substring runs the matching tests */
  cases.forEach(function (c) {
    chain = chain.then(function () { return reset().then(function () { return clock(); }).then(function () { return c.fn(); }); })
      .then(function () { pass++; }, function (e) { failed.push(c.name + ': ' + (e && e.message)); });
  });
  return chain;
}).then(function () { return M.close(); }).then(function () {
  console.log('line-variant.test.js: ' + pass + ' passed, ' + failed.length + ' failed');
  failed.forEach(function (f) { console.log('  FAIL ' + f); });
  process.exit(failed.length ? 1 : 0);
}, function (e) { console.log('line-variant.test.js: crashed: ' + (e && e.stack)); process.exit(1); });
void fs; void path; void sleep; void mockPost;
