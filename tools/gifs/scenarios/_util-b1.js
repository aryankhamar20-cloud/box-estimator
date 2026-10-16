/* Small helpers for the DEMO-B1 scenarios (chapters 2-4). The shared recorder tools/gifs/lib.js is NOT edited; what it lacks lives here.
   Usage:  const U = require('./_util-b1');   const { page, r, close } = await U.start('ch2-sign-in-and-home', { as: 'admin' });
   Run from the repository root with:  set APP_URL=http://127.0.0.1:8842/?api=1  &  node tools/gifs/scenarios/<id>.js
   Every scenario first resets the mock (POST /api/_mock/reset) so each GIF starts from the same fictional data. */
'use strict';
const path = require('path');
const { openApp, Rec, sleep } = require('../lib');

const APP = process.env.APP_URL || 'http://127.0.0.1:8842/?api=1';
const ORIGIN = new URL(APP).origin;
const ROOT = path.resolve(__dirname, '..', '..', '..');

async function resetMock() {
  const res = await fetch(ORIGIN + '/api/_mock/reset', { method: 'POST' });
  if (!res.ok) throw new Error('mock reset failed: ' + res.status);
}

/* opens the app (signed in as admin | manager | user, or not signed in with login:false), sets up the recorder, collects console errors */
async function start(id, o) {
  o = o || {};
  await resetMock();
  const app = await openApp({ url: APP, width: 1200, height: o.height || 680, as: o.as || 'admin', login: o.login });
  const { page } = app;
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', q => errors.push('requestfailed: ' + q.url()));
  errors.draft404 = 0;   /* GET /api/drafts/new answers 404 when there is no unsaved estimate: the normal "nothing to restore" answer; the browser still prints one console line for it (removed in finish) */
  page.on('response', q => { if (q.status() === 404 && /\/api\/drafts\/new$/.test(q.url())) { errors.draft404++; return; } if (q.status() >= 400 && !/_mock/.test(q.url())) errors.push('http ' + q.status() + ' ' + q.url()); });
  const r = new Rec(page, path.join(ROOT, 'docs', 'assets', 'gifs', id + '.gif'), { colors: 128, width: 900 });
  await r.init();
  await page.addStyleTag({ content: '#__cap{font-size:21px !important;padding:10px 20px !important}' });   /* the GIF is scaled to 900 px: a bigger caption stays readable */
  return { page, r, errors, close: app.close };
}

/* choose an option of a native <select> (the browser draws its list outside the page, so the recorder shows the cursor on the select and then the result) */
async function pick(r, sel, valueOrText, o) {
  o = o || {};
  const { x, y } = await r.center(sel);
  await r.moveTo(x, y); await r.ripple();
  const ok = await r.page.evaluate((s, v) => {
    const e = typeof s === 'string' ? document.querySelector(s) : s;
    const opt = [...e.options].find(p => p.value === v || p.text.trim() === v || p.text.trim().startsWith(v));
    if (!opt) return false;
    e.value = opt.value; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true;
  }, sel, valueOrText);
  if (!ok) throw new Error('no option ' + valueOrText + ' in ' + sel);
  await sleep(o.wait || 400); await r.snap(o.hold || 700);
}

/* open a top menu group and click an item:  await menu(r, 'Products', 'Price Matrix') */
async function menu(r, group, item, o) {
  o = o || {};
  const g = await r.page.evaluateHandle(t => [...document.querySelectorAll('#o-menu .o-menu-btn')].find(b => b.innerText.trim().replace(/\s+/g, ' ').startsWith(t)), group);
  await r.click(g.asElement(), { hold: o.holdMenu || 700, wait: 250 });
  if (item) {
    const i = await r.page.evaluateHandle((t) => [...document.querySelectorAll('#o-menu .o-dd-item')].find(b => b.innerText.trim().replace(/\s+/g, ' ').startsWith(t) && b.offsetParent !== null), item);
    await r.click(i.asElement(), { hold: o.hold || 800, wait: 700 });
  }
}

/* a button/tab INSIDE the page content or a dialog, found by its exact text (the top menu also has words such as "Products", so the scope matters) */
async function clickIn(r, scope, text, o) {
  const h = await r.page.evaluateHandle((sc, t) => {
    const want = t.toLowerCase();
    const vis = e => { const b = e.getBoundingClientRect(); return b.width > 2 && b.height > 2; };
    return [...document.querySelectorAll(sc + ' button, ' + sc + ' [role=tab], ' + sc + ' a, ' + sc + ' tr, ' + sc + ' label')].filter(vis)
      .find(e => (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').toLowerCase() === want);
  }, scope, text);
  if (!h.asElement()) throw new Error('no ' + text + ' in ' + scope);
  return r.click(h.asElement(), o);
}

/* the first VISIBLE element matching a selector (the hidden menu items share onclick handlers with the visible buttons) */
async function visible(page, sel) {
  const h = await page.evaluateHandle(s => [...document.querySelectorAll(s)].find(e => { const b = e.getBoundingClientRect(); return b.width > 2 && b.height > 2 && getComputedStyle(e).visibility !== 'hidden'; }), sel);
  if (!h.asElement()) throw new Error('no visible element: ' + sel);
  return h.asElement();
}

/* the "x" of the open dialog */
async function closeX(r, o) { return r.click('#mo .mo-close', o); }

/* wait until a selector exists (or a text appears in a container) */
async function waitFor(page, sel, ms) { await page.waitForSelector(sel, { timeout: ms || 8000, visible: true }); await sleep(250); }

/* scroll the main window (or a container) so a frame shows another part of the page */
async function scrollTo(r, y, o) {
  await r.page.evaluate(yy => { const m = document.scrollingElement; window.scrollTo(0, yy); const c = document.getElementById('cnt'); if (c && c.scrollHeight > c.clientHeight) c.scrollTop = yy; }, y);
  await sleep(300); await r.snap((o && o.hold) || 700);
}

/* scroll so that the element sits `top` px below the top of the window (the caption bar covers the bottom of every frame, so what we talk about must be in the upper part) */
async function scrollEl(r, sel, top, o) {
  await r.page.evaluate((s, t) => {
    const e = typeof s === 'string' ? document.querySelector(s) : s; if (!e) return;
    const d = e.getBoundingClientRect().top - t;
    const c = document.getElementById('cnt');
    const before = window.scrollY; window.scrollBy(0, d);
    if (window.scrollY === before && c) c.scrollTop += d;
  }, sel, top);
  await sleep(300); await r.snap((o && o.hold) || 700);
}

/* writes a small valid PNG (a plain coloured picture) to a temp folder and returns its path: a harmless sample file to attach in a demo */
function samplePng(name, rgb) {
  const zlib = require('zlib'), fs = require('fs'), os = require('os');
  const w = 160, h = 100, raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; const b = (x + y) % 40 < 20 ? 1 : 0.85; raw[o] = rgb[0] * b; raw[o + 1] = rgb[1] * b; raw[o + 2] = rgb[2] * b; } }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  const f = path.join(os.tmpdir(), name); fs.writeFileSync(f, png); return f;
}

/* finish: save the GIF and fail loudly when the page logged an error */
async function finish(r, errors, close) {
  await r.save();
  await close();
  for (let i = 0; i < errors.draft404; i++) { const k = errors.findIndex(x => /^console: Failed to load resource.*404/.test(x)); if (k >= 0) errors.splice(k, 1); }
  if (errors.length) { console.error('PAGE ERRORS:\n' + errors.join('\n')); process.exitCode = 2; }
  else console.log('no page errors');
}

module.exports = { samplePng, scrollEl, visible, start, pick, menu, clickIn, closeX, waitFor, scrollTo, finish, resetMock, sleep, ROOT };
