'use strict';
/* The one cover image of a BOM: the compression rule (js/bom-image.js), demo mode (a small data URL in the record), and the server path
   against the mock API (upload, serve, replace, remove, roles, companies, the server without the SQL). The PHP side is tests/php/cases/routes_bom_image_test.php. */
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var L = require('./lib-mock.js');
var H = require('./lib-srv-env.js');
var BI = require('../js/bom-image.js');

var M, passed = 0;
function ok(name) { passed++; console.log('  ok   ' + name); }
function loadModule(E) { vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'bom-image.js'), 'utf8'), E.ctx, { filename: 'bom-image.js' }); }

/* a tiny real JPEG-like / WebP-like body: the mock decides the type from the first bytes */
function webp(n) { var b = Buffer.alloc(n || 64, 1); b.write('RIFF', 0, 'latin1'); b.writeUInt32LE(b.length - 8, 4); b.write('WEBP', 8, 'latin1'); return b; }
var PIXEL = 'data:image/webp;base64,' + webp(32).toString('base64');

async function rawClient(who) {
  var f = L.jarFetch();
  var r = await f(M.url + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, body: JSON.stringify(L.ACCOUNTS[who]) });
  var me = await r.json(), company = me.active_company_id;
  function head(extra) { return Object.assign({ 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': me.csrf_token, 'X-Estimator-Company': String(company) }, extra || {}); }
  return {
    get: function (p, noCompany) { var h = head(); if (noCompany) delete h['X-Estimator-Company']; return f(M.url + '/api/' + p, { headers: h }); },
    json: function (method, p, body) { return f(M.url + '/api/' + p, { method: method, headers: head({ 'Content-Type': 'application/json' }), body: body === undefined ? undefined : JSON.stringify(body) }); },
    upload: function (id, buf, stamp, type) {
      var fd = new FormData(); fd.append('expected_updated_at', stamp); fd.append('file', new Blob([buf], { type: type || 'image/webp' }), 'cover.webp');
      return f(M.url + '/api/bom-templates/' + id + '/image', { method: 'POST', headers: head(), body: fd });
    },
    switchTo: async function (id) { var s = await this.json('POST', 'companies/switch', { company_id: id }); company = id; return s; }
  };
}

async function compression() {
  assert.deepStrictEqual(BI.fit(4000, 3000, 800), { w: 800, h: 600 });
  assert.deepStrictEqual(BI.fit(3000, 4000, 800), { w: 600, h: 800 });
  assert.deepStrictEqual(BI.fit(120, 90, 800), { w: 120, h: 90 }, 'never enlarged');
  ok('at most 800 px on the long side, same shape, never enlarged');

  var calls = [];
  function encoder(bytesPerPixel) { return function (w, h, q) { calls.push([w, h, q]); return Promise.resolve({ size: Math.round(w * h * bytesPerPixel * q) }); }; }
  var r = await BI.shrink(encoder(0.2), 4000, 3000);
  assert.ok(r.blob.size <= 150 * 1024 && r.w === 800 && r.h === 600);
  assert.strictEqual(calls.length, 1, 'the best quality fits at once');
  calls = [];
  r = await BI.shrink(encoder(0.45), 4000, 3000);
  assert.ok(r.blob.size <= 150 * 1024 && r.w === 800, 'quality goes down before pixels');
  assert.ok(calls[calls.length - 1][2] < 0.85);
  calls = [];
  r = await BI.shrink(encoder(3), 4000, 3000);
  assert.ok(r.blob.size <= 150 * 1024 && r.w < 800, 'then the pixels go down');
  assert.strictEqual(Math.round(r.w / r.h * 100), 133);
  await assert.rejects(BI.shrink(encoder(1000), 4000, 3000), /small enough/);
  ok('the file is at most 150 KB: quality first, then size; a clear error if impossible');

  assert.ok(/not a picture/.test(BI.problem({ type: 'application/pdf', size: 10 })));
  assert.ok(/not a picture/.test(BI.problem({ type: 'image/svg+xml', size: 10 })));
  assert.ok(/not a picture/.test(BI.problem({ type: '', size: 10 })));
  assert.ok(/25 MB/.test(BI.problem({ type: 'image/jpeg', size: 30 * 1048576 })));
  assert.strictEqual(BI.problem({ type: 'image/jpeg', size: 5 * 1048576 }), '');
  await assert.rejects(BI.compress({ type: 'text/plain', size: 3 }), /not a picture/);
  assert.ok(BI.validDataUrl(PIXEL));
  ['', 'https://example.test/a.webp', 'data:image/svg+xml;base64,AAAA', 'data:image/webp;base64,AA"><img>', 'data:image/webp;base64,' + 'A'.repeat(300000)].forEach(function (s) { assert.ok(!BI.validDataUrl(s), s.slice(0, 40)); });
  ok('non-pictures are refused with a clear message; only a small embedded picture is kept');
}

function demoMode() {
  var E = H.makeEnv(); loadModule(E);
  assert.strictEqual(E.run('_bomImagesOn()'), true, 'demo mode needs no database');
  assert.ok(E.run('_bomImgField()').indexOf('Cover image') > 0);
  E.run('DB.bomGroups = ["DCDB"]; DB.boms = []; DB.brands = [{id:"b1",n:"B",on:1}]; DB.products = [{id:"p1",n:"P",on:1}]; CURRENT_USER = CURRENT_USER || {role:"admin"};');
  E.field('bb-cat', 'DCDB'); E.field('bb-specs', ''); E.field('bb-tags', '');
  E.ctx.__pixel = PIXEL;
  E.run('_tmplItems = [{pid:"p1",bid:"b1",qty:1,customRate:null}]; _tmplImg = {url: __pixel, orig: "", blob: null, changed: true, busy: false, job: 1}; _saveBomTemplateGo(null, "With picture");');
  assert.strictEqual(E.run('DB.boms.length'), 1);
  assert.strictEqual(E.run('DB.boms[0].img'), PIXEL);
  assert.ok(Object.keys(E.store).some(function (k) { return String(E.store[k]).indexOf(PIXEL) >= 0; }), 'kept in this browser');
  E.run('_tmplImg = {url: "", orig: __pixel, blob: null, changed: true, busy: false, job: 1}; _tmplItems = [{pid:"p1",bid:"b1",qty:1,customRate:null}]; _saveBomTemplateGo(DB.boms[0], "With picture");');
  assert.strictEqual(E.run('DB.boms[0].img'), '', 'removed');
  ok('demo mode: the small data URL is stored with the BOM and can be removed');

  E.ctx.__file = JSON.stringify({ app: 'box-estimator', version: 2, db: { brands: [], products: [], prices: {}, boms: [
    { id: 't1', n: 'Keeps', items: [], img: PIXEL }, { id: 't2', n: 'Link', items: [], img: 'https://example.test/x.png' }] } });
  var boms = JSON.parse(E.run('JSON.stringify(SU.validateBackup(__file).data.db.boms)'));
  assert.strictEqual(boms[0].img, PIXEL);
  assert.strictEqual(boms[1].img, undefined);
  ok('a backup keeps the embedded picture and drops a link');
}

async function reload(E) {
  var n = E.run('MastersSrv.state.loaded');
  E.run('MastersSrv.load()');
  await H.waitFor(function () { return E.run('MastersSrv.state.loaded') > n; }, 'a reload');
}
async function call(E, code) {
  E.run('window.__r = null');
  E.run(code + '.then(function (o) { window.__r = String(o); }, function (e) { window.__r = "err:" + e.message; });');
  await H.waitFor(function () { return E.run('window.__r') !== null; }, 'a call');
  return E.run('window.__r');
}
async function server(who) {
  var E = H.serverEnv(); loadModule(E);
  E.ctx.FormData = FormData;
  await H.signIn(E, who); await H.shim(E);
  return E;
}
function pick(E, name) { return JSON.parse(E.run('JSON.stringify(DB.boms.filter(function (b) { return b.n === ' + JSON.stringify(name) + '; })[0] || null)')); }

async function serverMode() {
  var E = await server('manager'), admin = await rawClient('admin');
  assert.strictEqual(E.run('MastersSrv.hasImages()'), true);
  assert.strictEqual(E.run('DB.boms[0].img || ""'), '', 'no picture yet');

  E.ctx.__blob = new Blob([webp(200)], { type: 'image/webp' });
  var r = await call(E, "MastersSrv.saveTemplate(null, { n: 'Boxed', cat: 'DCDB', specs: '', tags: [], items: [{ pid: '1', bid: '1', qty: 1 }], image: { blob: __blob } })");
  assert.strictEqual(r, 'true');
  var t = pick(E, 'Boxed');
  assert.ok(/\/api\/bom-templates\/\d+\/image\?v=\w+$/.test(t.img), 'img is a same-origin URL: ' + t.img);
  var got = await admin.get('bom-templates/' + t.id + '/image', true);          /* like an <img>: no company header */
  assert.strictEqual(got.status, 200);
  assert.strictEqual(got.headers.get('content-type'), 'image/webp');
  assert.strictEqual((await got.arrayBuffer()).byteLength, 200);
  await reload(E);
  assert.strictEqual(pick(E, 'Boxed').img, t.img, 'read back after a reload');
  ok('upload with the save of a new BOM; served from the API; read back');

  /* the lock stamp moved with the picture: saving again and replacing both work */
  E.ctx.__blob = new Blob([webp(300)], { type: 'image/webp' });
  r = await call(E, "MastersSrv.saveTemplate(DB.boms.filter(function (b) { return b.n === 'Boxed'; })[0], { n: 'Boxed', cat: 'DCDB', specs: 'x', tags: [], items: [{ pid: '1', bid: '1', qty: 2 }], image: { blob: __blob } })");
  assert.strictEqual(r, 'true');
  var t2 = pick(E, 'Boxed');
  assert.notStrictEqual(t2.img, t.img, 'a new version in the URL');
  assert.strictEqual((await (await admin.get('bom-templates/' + t.id + '/image')).arrayBuffer()).byteLength, 300);
  r = await call(E, "MastersSrv.saveTemplate(DB.boms.filter(function (b) { return b.n === 'Boxed'; })[0], { n: 'Boxed', cat: 'DCDB', specs: 'x', tags: [], items: [{ pid: '1', bid: '1', qty: 2 }], image: { remove: true } })");
  assert.strictEqual(r, 'true');
  assert.strictEqual(pick(E, 'Boxed').img, '');
  assert.strictEqual((await admin.get('bom-templates/' + t.id + '/image')).status, 404);
  ok('replace and remove');

  /* a picture the server refuses: the BOM is saved, the person is told */
  E.ctx.__blob = new Blob([webp(250000)], { type: 'image/webp' });
  E.run('__toasts.length = 0');
  r = await call(E, "MastersSrv.saveTemplate(null, { n: 'Too big', cat: 'DCDB', specs: '', tags: [], items: [{ pid: '1', bid: '1', qty: 1 }], image: { blob: __blob } })");
  assert.strictEqual(r, 'true');
  assert.ok(pick(E, 'Too big') && !pick(E, 'Too big').img);
  assert.ok(E.toasts().some(function (m) { return /cover image was not/.test(m) && /200 KB/.test(m); }), E.toasts().join(' | '));
  ok('a refused picture does not lose the BOM');

  /* roles */
  E.ctx.__blob = new Blob([webp(100)], { type: 'image/webp' });
  await call(E, "MastersSrv.saveImage(DB.boms.filter(function (b) { return b.n === 'Boxed'; })[0], { blob: __blob })");
  var user = await rawClient('user');
  assert.strictEqual((await user.get('bom-templates/' + t.id + '/image')).status, 200);
  assert.strictEqual((await user.upload(t.id, webp(50), 'x')).status, 403);
  assert.strictEqual((await user.json('DELETE', 'bom-templates/' + t.id + '/image', { expected_updated_at: 'x' })).status, 403);
  var U = await server('user');
  assert.ok(pick(U, 'Boxed').img, 'a user gets the picture');
  ok('any member sees it; role user cannot change it');

  /* one picture for several BOMs: the others share the first one's */
  await call(E, "MastersSrv.saveImage(DB.boms.filter(function (b) { return b.n !== 'Boxed'; })[0], { from: DB.boms.filter(function (b) { return b.n === 'Boxed'; })[0].id })");
  assert.strictEqual(E.run("DB.boms.filter(function (b) { return b.img; }).length >= 2"), true);
  assert.strictEqual(E.run("new Set(DB.boms.filter(function (b) { return b.img; }).map(function (b) { return b.img.split('v=')[1]; })).size < DB.boms.filter(function (b) { return b.img; }).length"), true, 'the same version: one stored picture');
  ok('a second BOM takes the same picture');

  /* companies */
  await admin.switchTo(2);
  assert.strictEqual((await admin.get('bom-templates/' + t.id + '/image')).status, 404, 'company 2 does not get the picture of company 1');
  assert.deepStrictEqual(await (await admin.get('bom-images')).json(), []);
  assert.strictEqual((await admin.upload(t.id, webp(50), 'x')).status, 404);
  ok('another company neither sees nor changes it');

  /* the server without the SQL: the field stays hidden, everything else works */
  var ctl = await fetch(M.url + '/api/_mock/fail', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: 'bom-images', status: 400, times: 50 }) });
  assert.strictEqual(ctl.status, 200);
  E.run('__toasts.length = 0');
  await reload(E);
  assert.strictEqual(E.run('MastersSrv.hasImages()'), false);
  assert.strictEqual(E.run('_bomImagesOn()'), false);
  assert.strictEqual(E.run('_bomImgField()'), '');
  assert.strictEqual(E.run('DB.boms.filter(function (b) { return b.img; }).length'), 0);
  assert.strictEqual(E.toasts().length, 0, 'no error is shown to the person: ' + E.toasts().join(' | '));
  r = await call(E, "MastersSrv.saveTemplate(null, { n: 'Old server', cat: 'DCDB', specs: '', tags: [], items: [{ pid: '1', bid: '1', qty: 1 }], image: null })");
  assert.strictEqual(r, 'true');
  ok('feature off: hidden, no error, BOMs still save');
}

(async function () {
  M = await L.startMock(); H.setBase(M.url);
  await compression();
  demoMode();
  await serverMode();
  console.log('bom-image.test.js: ' + passed + ' passed, 0 failed');
  await M.close(); process.exit(0);
})().catch(function (e) { console.log('  FAIL ' + (e && e.stack || e)); console.log('bom-image.test.js: failed'); process.exit(1); });
