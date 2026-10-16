/* Shared recorder for the demo GIFs of Box Estimator (see docs/GIF_GUIDE.md). Copied from the Sales & CRM Hub and adapted: it records the REAL app
   running against tools/mock-api.js (fictional data only; never a real database).
   Usage in a scenario script:
     const { openApp, Rec } = require('./lib');
     const { browser, page, close } = await openApp({ url, width: 1280, height: 720 });     // signs in as the demo admin
     const r = new Rec(page, 'docs/assets/gifs/ch2-create-product.gif');
     await r.caption('Step 1: open Price List & Products');           // banner at the bottom of every following frame
     await r.click('#appTile-product');                               // moves the cursor, ripples, REALLY clicks, then snaps a frame
     await r.type('input[aria-label="Product Name"]', 'Solar panel 540 W');
     await r.hold(900);                                               // keep the picture still for 0.9 s
     await r.save();                                                  // writes the GIF (python/PIL) and prints its size
   Frames are PNG screenshots taken after every action, so the GIF shows exactly what the real app does (no mock-ups). The fake cursor, click
   ripple, element highlight and caption are drawn by this recorder only (an overlay that is not part of the app). */
'use strict';
let puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); }   // dev tool: no package.json here, the Hub's copy is reused
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function openApp(o) {
  o = o || {};
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', protocolTimeout: 180000, args: ['--no-sandbox'] });   // its own headless profile; never the owner's Chrome
  const page = await browser.newPage();
  await page.setViewport({ width: o.width || 1280, height: o.height || 720, deviceScaleFactor: 1 });
  page.on('dialog', d => d.accept().catch(() => {}));
  if (o.beforeGoto) await o.beforeGoto(page);
  // the app and the mock API share one origin:  node tools/mock-api.js 8816   then   http://127.0.0.1:8816/?api=1
  await page.goto(o.url || process.env.APP_URL || 'http://127.0.0.1:8816/?api=1', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('#sl-email, #mainContent, main', { timeout: 120000 });
  await sleep(1200);
  if (o.login !== false && await page.$('#sl-email')) {
    // fictional accounts of the mock (see the header of tools/mock-api.js): admin@mock.test, manager@mock.test, user@mock.test
    const who = o.as || 'admin';
    const acc = { admin: ['admin@mock.test', 'mock-admin-pass-1'], manager: ['manager@mock.test', 'mock-manager-pass-1'], user: ['user@mock.test', 'mock-user-pass-1'] }[who];
    await page.type('#sl-email', o.email || acc[0]); await page.type('#sl-pass', o.password || acc[1]);
    await page.keyboard.press('Enter'); await sleep(2500);
  }
  return { browser, page, close: () => browser.close() };
}

const OVERLAY = `(() => {
  if (window.__rec) return;
  const st = document.createElement('style');
  st.textContent = '#__rc{position:fixed;z-index:2147483647;width:22px;height:22px;pointer-events:none;left:-40px;top:-40px;transition:none}' +
    '#__rc svg{filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))}' +
    '.__rip{position:fixed;z-index:2147483646;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;border:3px solid #714B67;pointer-events:none;opacity:.9}' +
    '#__cap{position:fixed;z-index:2147483645;left:50%;bottom:18px;transform:translateX(-50%);max-width:86%;padding:9px 18px;border-radius:10px;background:rgba(33,37,41,.92);color:#fff;font:500 16px/1.35 "Segoe UI",Roboto,Arial,sans-serif;text-align:center;pointer-events:none;display:none;box-shadow:0 6px 18px rgba(0,0,0,.25)}' +
    '.__hl{outline:3px solid #017E84 !important;outline-offset:2px !important;border-radius:6px}';
  document.head.appendChild(st);
  const c = document.createElement('div'); c.id = '__rc';
  c.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M5 3l14 8-6 2 4 7-3 1.5-4-7-5 4z" fill="#fff" stroke="#212529" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  document.body.appendChild(c);
  const cap = document.createElement('div'); cap.id = '__cap'; document.body.appendChild(cap);
  window.__rec = { x: -40, y: -40 };
})()`;

class Rec {
  constructor(page, out, opt) {
    this.page = page; this.out = out; this.opt = Object.assign({ width: 960, colors: 128 }, opt || {});
    this.frames = []; this.dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gif-'));
    this.n = 0; this.ready = false;
  }
  async init() {
    if (!this.ready) { await this.page.evaluate(OVERLAY); this.ready = true; }
    /* on a very slow machine the app's boot guard can flash its 'could not finish loading' card before Alpine arrives; the app works, so hide the card */
    await this.page.evaluate(() => { const b = document.getElementById('bootGuard'); if (b && b.getAttribute('data-shown')) { b.hidden = true; b.style.display = 'none'; } });
  }
  async snap(ms) {
    await this.init();
    const f = path.join(this.dir, 'f' + String(++this.n).padStart(4, '0') + '.png');
    await this.page.screenshot({ path: f });
    this.frames.push({ file: f, ms: ms || 350 });
  }
  async hold(ms) { await this.snap(ms || 800); }
  async caption(text) {
    await this.init();
    await this.page.evaluate(t => { const c = document.getElementById('__cap'); c.textContent = t || ''; c.style.display = t ? 'block' : 'none'; }, text || '');
  }
  async center(sel) {
    const h = typeof sel === 'string' ? await this.page.$(sel) : sel;
    if (!h) throw new Error('element not found: ' + sel);
    /* scroll only when the element is not fully inside the window: a picture that jumps for nothing is confusing */
    await h.evaluate(e => { const b = e.getBoundingClientRect(); if (b.top < 0 || b.left < 0 || b.bottom > innerHeight || b.right > innerWidth) e.scrollIntoView({ block: 'center', inline: 'center' }); });
    const b = await h.boundingBox();
    if (!b) throw new Error('element has no box: ' + sel);
    return { h, x: Math.round(b.x + b.width / 2), y: Math.round(b.y + Math.min(b.height / 2, 24)) };
  }
  async moveTo(x, y, steps) {
    await this.init();
    const from = await this.page.evaluate(() => window.__rec);
    steps = steps || 3;
    for (let i = 1; i <= steps; i++) {
      const px = Math.round(from.x + (x - from.x) * i / steps), py = Math.round(from.y + (y - from.y) * i / steps);
      await this.page.evaluate((a, b) => { const c = document.getElementById('__rc'); c.style.left = a + 'px'; c.style.top = b + 'px'; window.__rec = { x: a, y: b }; }, px, py);
      await this.snap(i === steps ? 120 : 70);
    }
  }
  async highlight(sel, on) {
    await this.page.evaluate((s, v) => { const e = document.querySelector(s); if (e) e.classList.toggle('__hl', v !== false); }, sel, on);
  }
  async ripple() {
    await this.page.evaluate(() => { const r = window.__rec, d = document.createElement('div'); d.className = '__rip'; d.style.left = r.x + 'px'; d.style.top = r.y + 'px'; document.body.appendChild(d); setTimeout(() => d.remove(), 600); });
    await this.snap(160);
  }
  /* the smallest visible clickable element (button, link, tab, menu item, label ...) whose text is `text` (exact first, then 'contains') */
  async byText(text, scope) {
    return this.page.evaluateHandle((t, sc) => {
      const norm = x => String(x || '').replace(/\s+/g, ' ').trim().toLowerCase(), want = norm(t);
      const root = sc ? document.querySelector(sc) || document : document;
      const vis = e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== 'hidden'; };
      const all = [...root.querySelectorAll('button, a, [role=button], [role=tab], [role=menuitem], [role=menuitemradio], label, summary, [data-app], li, th, td, span, div')].filter(vis);
      const pick = (f) => all.filter(e => f(norm(e.innerText || e.getAttribute('aria-label') || ''))).sort((x, y) => { const a = x.getBoundingClientRect(), b = y.getBoundingClientRect(); return a.width * a.height - b.width * b.height; })[0];
      return pick(x => x === want) || pick(x => x.includes(want)) || null;
    }, text, scope || null);
  }
  async clickText(text, o) {
    const h = await this.byText(text, o && o.scope);
    if (!h || !h.asElement()) throw new Error('no visible element with the text: ' + text);
    return this.click(h.asElement(), o);
  }
  /* sel: CSS selector or an ElementHandle */
  async click(sel, o) {
    o = o || {};
    const { h, x, y } = await this.center(sel);
    await this.moveTo(x, y, o.steps);
    await this.ripple();
    await h.click();
    await sleep(o.wait || 450);
    await this.snap(o.hold || 500);
  }
  async hover(sel, ms) { const { x, y } = await this.center(sel); await this.moveTo(x, y); await this.page.mouse.move(x, y); await sleep(250); await this.snap(ms || 600); }
  async type(sel, text, o) {
    o = o || {};
    const { h, x, y } = await this.center(sel);
    await this.moveTo(x, y); await this.ripple(); await h.click({ clickCount: o.replace === false ? 1 : 3 });
    if (o.replace !== false) await this.page.keyboard.press('Backspace');
    const chunk = o.chunk || 3;
    for (let i = 0; i < text.length; i += chunk) { await this.page.keyboard.type(text.slice(i, i + chunk), { delay: 20 }); await this.snap(90); }
    await this.snap(o.hold || 400);
  }
  async key(k, ms) { await this.page.keyboard.press(k); await sleep(300); await this.snap(ms || 400); }
  /* runs any page code (Alpine state changes etc.) and takes a frame */
  async do(fn, ms) { await this.page.evaluate(fn); await sleep(350); await this.snap(ms || 500); }
  async wait(ms) { await sleep(ms); }
  async save() {
    if (!this.frames.length) throw new Error('no frames');
    const js = path.join(this.dir, 'frames.json');
    fs.writeFileSync(js, JSON.stringify(this.frames));
    fs.mkdirSync(path.dirname(path.resolve(this.out)), { recursive: true });
    const r = spawnSync('python', [path.join(__dirname, 'assemble.py'), js, this.out, '--width', String(this.opt.width), '--colors', String(this.opt.colors)], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error('assemble failed: ' + (r.stderr || r.stdout));
    console.log((r.stdout || '').trim());
    if (!process.env.GIF_KEEP) { try { fs.rmSync(this.dir, { recursive: true, force: true }); } catch (e) { /* ignore */ } }
  }
}

module.exports = { openApp, Rec, sleep };
