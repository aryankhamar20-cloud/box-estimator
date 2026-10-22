/* Helpers of the DEMO-B2 scenarios (ch5, ch6, ch7). Not part of the shared recorder (tools/gifs/lib.js is not edited).
   - Api: a tiny client of the mock API (login with a cookie, CSRF, JSON), used ONLY to prepare fictional data before a GIF starts
     (a saved quote, a purchase list ...), so the GIF itself can show one screen without a long set-up. Everything visible in the GIF is done in the real UI.
   - resetMock(): POST /api/_mock/reset so every GIF starts from the same fictional data.
   - ui helpers: go(), shot-friendly waits, toast / modal readers. */
'use strict';
const BASE = process.env.MOCK_BASE || 'http://127.0.0.1:8843';
const ACC = { admin: ['admin@mock.test', 'mock-admin-pass-1'], manager: ['manager@mock.test', 'mock-manager-pass-1'], user: ['user@mock.test', 'mock-user-pass-1'] };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function resetMock() {
  const r = await fetch(BASE + '/api/_mock/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  if (!r.ok) throw new Error('mock reset failed ' + r.status);
}

class Api {
  constructor(who) { this.who = who || 'admin'; this.cookie = ''; this.csrf = ''; this.company = null; }
  async req(method, path, body) {
    const h = { 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/json', Origin: BASE, Cookie: this.cookie };
    if (this.csrf) h['X-CSRF-Token'] = this.csrf;
    if (this.company) h['X-Estimator-Company'] = String(this.company);
    const r = await fetch(BASE + '/api/' + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = r.headers.get('set-cookie'); if (sc) this.cookie = sc.split(';')[0];
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
    if (!r.ok) throw new Error(method + ' ' + path + ' -> ' + r.status + ' ' + t.slice(0, 200));
    return j;
  }
  async login() {
    const a = ACC[this.who];
    const j = await this.req('POST', 'auth/login', { email: a[0], password: a[1] });
    const p = (j && (j.profile || j.user)) || j || {};
    this.csrf = j.csrf_token || p.csrf_token || this.csrf;
    if (!this.csrf) { const me = await this.req('GET', 'auth/me'); this.csrf = me.csrf_token || (me.user && me.user.csrf_token) || ''; }
    return this;
  }
}

/* a fictional saved quote: 1 box from the DCDB template (id 1), customer 1 (Sun Fields Pvt Ltd) */
function quoteBody(o) {
  o = o || {};
  return { quote: Object.assign({
    title: '', customer_id: 1, project: o.project || '5 kW rooftop, Surat', quote_date: '2026-10-16', freight: 500, other_charges: 0,
    discount_type: 'percent', discount_value: 0, gst_enabled: true, default_markup_pct: 25,
    boms: [{ name: 'DCDB 2in2out', template_id: 1, qty: o.qty || 2, items: [
      { product_id: 1, brand_id: 1, qty: 2 }, { product_id: 2, brand_id: 1, qty: 2 }, { product_id: 3, brand_id: 2, qty: 10 }] }]
  }, o.extra || {}) };
}
/* a role user may not send a markup: the quote then uses the company default */
async function makeQuote(api, o) { const b = quoteBody(o); if (api.who === 'user') delete b.quote.default_markup_pct; const r = await api.req('POST', 'quotes', b); return r.quote; }

/* status change through the API; returns the updated quote (its updated_at is the lock for the next call) */
async function setStatus(api, q, status, reason) { return api.req('POST', 'quotes/' + q.id + '/status', { status, reason, expected_updated_at: q.updated_at }); }

/* ---- the runner: node tools/gifs/scenarios/<id>.js  (run from the repository root, mock on port 8843)
   scenario(id, { as: 'admin', height: 800, setup: async (api) => {...} }, async (ctx) => {...})
   ctx = { r (Rec), page, api (logged in as the same role, for set-up in the middle of a GIF), A(fn) (page.evaluate), sleep, popup(fn, ms) }
   It resets the mock, runs setup, opens the real app (own headless Chrome profile, English-India locale), plays the steps, writes
   docs/assets/gifs/<id>.gif and FAILS when the page logged a console error or an uncaught exception. */
async function scenario(id, opt, body) {
  const { openApp, Rec } = require('../lib');
  opt = opt || {};
  await resetMock();
  /* every demo company has a complete, fictional letterhead so the printouts show the real structure (the profile of a fresh mock company is empty) */
  try {
    const adm = await new Api('admin').login(); const cur = await adm.req('GET', 'settings');
    await adm.req('PATCH', 'settings', { expected_updated_at: cur.updated_at, tagline: 'Solar boxes and protection gear (demo)', address: 'Plot 14, GIDC Estate, Vatva', city: 'Ahmedabad', state: 'Gujarat', pin: '382445',
      phone: '+91 98250 00000', email: 'demo@example.com', website: 'www.example.com', gstin: '24ABCDE1234F1Z5', pan: 'ABCDE1234F', bank_name: 'State Bank of India (demo)', bank_account: '00000000000', ifsc: 'SBIN0000000', upi: 'demo@upi',
      terms_default: '50% advance with the order, balance before dispatch.', delivery_default: '7 to 10 working days from advance' });
  } catch (e) { /* the demo still runs with an empty profile */ }
  if (opt.setup) { const api = await new Api(opt.setupAs || opt.as || 'admin').login(); await opt.setup(api); }
  const errors = [];
  const { page, close, browser } = await openApp({
    as: opt.as || 'admin', url: process.env.APP_URL || (BASE + '/?api=1'), height: opt.height || 800, login: opt.login,
    beforeGoto: async p => { p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); }); p.on('pageerror', e => errors.push('page: ' + e.message)); p.on('response', rs => { if (rs.status() >= 400 && !(rs.status() === 404 && /\/api\/(drafts\/|settings\/logo)/.test(rs.url())) && !(rs.status() === 401 && /\/api\/(auth\/me|auth\/session)/.test(rs.url()))) errors.push('http ' + rs.status() + ' ' + rs.request().method() + ' ' + rs.url()); }); }
  });
  const r = new Rec(page, 'docs/assets/gifs/' + id + '.gif', { colors: 128, width: 900 });
  const ctx = {
    r, page, A: f => page.evaluate(f), sleep, errors,
    api: null,
    /* run fn (which opens a print window) and record the window that appears: the real print preview of the app */
    async popup(fn, ms) {
      const waiter = new Promise(res => browser.once('targetcreated', async t => { const p = await t.page(); res(p); }));
      await fn();
      const p = await waiter; await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
      await sleep(900);
      const keep = { page: r.page, ready: r.ready };
      r.page = p; r.ready = false;
      await r.caption(ctx.cap); await r.hold(ms || 2500);
      return { page: p, back: async () => { await p.close().catch(() => {}); r.page = keep.page; r.ready = keep.ready; await page.bringToFront(); await r.caption(ctx.cap); } };
    }
  };
  /* a <select>: the cursor goes to it, a ripple, then the value is chosen (the native list cannot be drawn in a screenshot) */
  ctx.pick = async (sel, value, ms) => {
    const { h, x, y } = await r.center(sel); await r.moveTo(x, y); await r.ripple();
    await h.select(value);
    await sleep(450); await r.snap(ms || 700);
  };
  ctx.api = await new Api(opt.as || 'admin').login();
  /* caption() that remembers the text (the popup needs it again) */
  const cap0 = r.caption.bind(r); const marks = []; r.caption = async t => { if (!/^Step/.test(t || '') || ctx.cap !== t) marks.push(r.frames.length); ctx.cap = t; return cap0(t); };
  try { await body(ctx); marks.push(r.frames.length); if (process.env.GIF_MARKS) require('fs').writeFileSync(process.env.GIF_MARKS, JSON.stringify(marks)); await r.save(); }
  catch (e) { const f = require('path').join(require('os').tmpdir(), 'fail-' + id + '.png'); await page.screenshot({ path: f }).catch(() => {}); console.error('FAILED (' + e.message + ') screenshot: ' + f); process.exitCode = 1; }
  finally { await close(); }
  if (errors.length) { console.error('CONSOLE/PAGE ERRORS:\n' + errors.join('\n')); process.exitCode = 2; }
}

module.exports = { scenario, setStatus, Api, resetMock, makeQuote, quoteBody, sleep, BASE };
