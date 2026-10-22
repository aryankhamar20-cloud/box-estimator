'use strict';
/*
 * (f) Export: CSV / JSON lists, the whole-company backup, the files manifest. Rules checked (api/routes/importexport.php, api/lib/Export.php):
 * who may export what, the formats and their headers, row counts equal to the lists, company isolation, the formula-injection guard on
 * every CSV cell, cost columns only for cost roles, the per-user rate limit (10 a minute, 429 + Retry-After), the backup's own hash,
 * counts and derived counters, and the audit row of every export. While importexport.php is still the 501 skeleton the suite only
 * proves the gates and says "skipped".
 */
var crypto = require('crypto');
var sleep = require('../lib/env').sleep;

var LIST_ENTITIES = ['customers', 'quotes', 'purchase-orders', 'brands', 'products', 'prices', 'pricelists', 'bom-templates', 'activity'];
var PURE_NUM = /^[+\-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+\-]?\d+)?$/, PHONE = /^\+\s?\d[\d\s.\-()]*$/, FORMULA = /^[\s ​-‏﻿\u0000-\u001f\u007f]*[=+\-@＝＋－＠]|^[\t\r]/;

function csvRows(text) {
  var rows = [], row = [], cell = '', q = false;
  for (var i = 0; i < text.length; i++) {
    var ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

module.exports = {
  name: '06-export', title: 'export: gates, CSV/JSON, backup hash and counters, isolation, injection guard, rate limit, audit',
  run: async function (ctx, s) {
    var A = ctx.data.A, cA = ctx.companies.A, cB = ctx.companies.B;
    var admin = await ctx.session('admin1'), m = await ctx.session('manager1'), usr = await ctx.session('user1'), anon = ctx.anon();

    s.stepName('gates');
    for (var e of LIST_ENTITIES.concat(['users', 'company', 'files'])) {
      s.status(await usr.get('export/' + e), 403, 'a user cannot export ' + e);
      s.status(await anon.get('export/' + e, { company: cA.id }), 401, 'an anonymous visitor cannot export ' + e);
    }
    s.status(await m.get('export/nonsense'), 400, 'an unknown list');
    s.status(await m.get('export/customers', { query: { format: 'xml' } }), 400, 'an unknown format');
    s.status(await m.get('export/customers', { query: { extra: '1' } }), 400, 'an unknown option');
    s.status(await m.get('export/customers', { query: { format: 'json', part: 'lines' } }), 400, 'a lines part needs CSV');
    s.status(await m.get('export/customers', { company: cB.id }), 409, 'an export names its company like every other call');
    s.status(await m.get('export/users'), 403, 'a manager cannot export users');
    s.status(await m.get('export/company'), 403, 'a manager cannot take the company backup');
    s.status(await m.get('export/files'), 403, 'a manager cannot list the stored files');

    var probe = await admin.get('export/files');
    if (probe.status === 501) { s.skip('export is still the 501 skeleton in this build; the checks below run as soon as it is built'); return; }
    s.status(probe, 200, 'the administrator can list the stored files');

    // ── a customer whose texts are spreadsheet formulas must not become formulas ──
    s.stepName('formula injection');
    var evil = await m.post('customers', { name: '=1+1 ' + ctx.run, city: '+1+1', notes: '@SUM(A1:A9)', address: '-2+3' });
    s.status(evil, 201, 'a customer whose texts start with = + @ -');

    // ── the lists as CSV (manager: 10 a minute is the limit, so exactly 10 in this step: 9 lists + the quote lines) ──
    s.stepName('lists as CSV');
    var counts = {
      customers: (await m.get('customers', { query: { limit: '1' } })).json.total, quotes: (await m.get('quotes', { query: { limit: '1' } })).json.total,
      'purchase-orders': (await m.get('purchase-orders', { query: { limit: '1' } })).json.total,
      brands: (await m.get('brands')).json.length, products: (await m.get('products')).json.length, prices: (await m.get('prices')).json.length,
      pricelists: (await m.get('pricelists')).json.length, 'bom-templates': (await m.get('bom-templates')).json.length
    };
    var texts = {};
    for (var ent of LIST_ENTITIES) {
      var r = await m.get('export/' + ent, { query: { format: 'csv' }, accept: 'text/csv' });
      s.status(r, 200, 'manager exports ' + ent + ' as CSV');
      if (r.status !== 200) continue;
      texts[ent] = r.text;
      s.match(r.headers['content-type'] || '', /^text\/csv; charset=utf-8/i, ent + ': content type');
      s.eq([r.buf[0], r.buf[1], r.buf[2]], [0xEF, 0xBB, 0xBF], ent + ': starts with a UTF-8 byte order mark');
      s.match(r.headers['content-disposition'] || '', new RegExp('^attachment; filename="' + ent.replace('-', '[-_]') + '_[A-Za-z0-9._-]+\\.csv"'), ent + ': a download with a safe file name');
      s.eq(r.headers['x-content-type-options'], 'nosniff', ent + ': nosniff'); s.has(r.headers['cache-control'] || '', 'no-store', ent + ': no-store');
      var rows = csvRows(r.text.replace(/^﻿/, '')).filter(function (x) { return !(x.length === 1 && x[0] === ''); });
      s.ok(rows.length >= 1 && rows[0].length >= 2, ent + ': a header row');
      s.eq(Number(r.headers['x-export-rows']), rows.length - 1, ent + ': X-Export-Rows equals the data rows of the file');
      if (counts[ent] !== undefined) s.eq(rows.length - 1, counts[ent], ent + ': the CSV has as many rows as the list (' + counts[ent] + ')');
      var bad = [];
      rows.forEach(function (row) { row.forEach(function (c) { if (FORMULA.test(c) && !PURE_NUM.test(c) && !PHONE.test(c)) bad.push(c.slice(0, 30)); }); });
      s.eq(bad, [], ent + ': no cell starts with = + - @ (formula injection)');
      s.ok(!/Bmark/.test(r.text), ent + ': nothing of company B');
    }
    s.has(texts.customers || '', "'=1+1 " + ctx.run, 'the formula customer\'s name got a leading apostrophe');
    s.has(texts.customers || '', "'+1+1", 'and its city'); s.has(texts.customers || '', "'@SUM(A1:A9)", 'and its notes');
    s.has(texts.prices || '', String(137.31), 'the manager\'s price export carries the cost figures');
    // the tenth export of the minute (the loop above made nine since invoices left the list): the quote lines part
    s.status(await m.get('export/quotes', { query: { format: 'csv', part: 'lines' }, accept: 'text/csv' }), 200, 'manager exports the quote lines (the 10th of the minute)');
    // the eleventh export inside one minute is refused
    var lim = await m.get('export/customers', { query: { format: 'csv' } });
    s.status(lim, 429, 'the 11th export of one minute is refused'); s.match(lim.headers['retry-after'] || '', /^[1-9][0-9]*$/, 'with Retry-After'); s.match(lim.error(), /Too many exports/i, 'and a sentence');
    var wait = Number(lim.headers['retry-after'] || 60);

    // ── the administrator: users, company backup, files manifest ──
    s.stepName('backup');
    var ur = await admin.get('export/users', { query: { format: 'csv' } });
    s.status(ur, 200, 'the administrator exports users');
    s.has(ur.text, ctx.actors.manager1.email, 'the user export lists the company\'s logins');
    s.lacks(ur.text, 'password', 'and no password column');
    var bk = await admin.get('export/company');
    s.status(bk, 200, 'the administrator takes the company backup');
    s.match(bk.headers['content-disposition'] || '', /^attachment; filename="company-backup_[A-Za-z0-9._-]+\.json"/, 'backup is a download');
    var txt = bk.text, cut = txt.lastIndexOf(',"meta":');
    s.ok(txt.indexOf('{"data":') === 0 && cut > 0 && txt[txt.length - 1] === '}', 'the backup is {"data":...,"meta":...}');
    var dataText = txt.slice(8, cut), meta = null, data = null;
    try { meta = JSON.parse(txt.slice(cut + 8, -1)); data = JSON.parse(dataText); } catch (x) { /* below */ }
    s.ok(meta && data, 'the backup parses');
    if (meta && data) {
      s.eq(meta.sha256, crypto.createHash('sha256').update(dataText, 'utf8').digest('hex'), 'meta.sha256 is the SHA-256 of the data bytes');
      s.eq([meta.app, meta.kind], ['box-estimator', 'company-backup'], 'meta says what it is');
      s.eq(meta.company && meta.company.id, cA.id, 'the backup is of company A');
      Object.keys(meta.counts || {}).forEach(function (k) { s.ok(Array.isArray(data[k]) && data[k].length === meta.counts[k], 'count of ' + k + ' (' + meta.counts[k] + ') equals the rows in the file'); });
      s.eq(meta.counts.customers, counts.customers, 'backup holds every customer of the list');
      s.eq(meta.counts.quotes, counts.quotes, 'backup holds every quote of the list');
      s.ok(meta.counts.invoices === undefined && data.invoices === undefined, 'the backup has no invoices section (invoicing removed 2026-10-22)');
      s.ok(!/Bmark/.test(txt), 'nothing of company B in the backup');
      var qn = (data.quotes || []).map(function (q) { var mm = /^Q-(\d+)$/.exec(q.qno); return mm ? Number(mm[1]) : 0; });
      s.eq(Number(meta.derived_counters && meta.derived_counters.quote && meta.derived_counters.quote.Q || 0), qn.length ? Math.max.apply(null, qn) : 0, 'derived counter of quote numbers = the highest number in the backup');
      s.ok(meta.derived_counters && meta.derived_counters.invoice === undefined, 'no derived invoice counter');
      s.ok(!JSON.stringify(data).match(/"(access_token|refresh_token|service_key|password)"/), 'no token or password key inside the backup');
    }
    var fl = await admin.get('export/files');
    s.status(fl, 200, 'the stored files manifest');
    var stored = await ctx.support.storageFiles(cA.id);
    s.eq(fl.json && fl.json.count, stored.length, 'the manifest lists exactly the files that are in storage (' + stored.length + ')');
    s.eq((fl.json.files || []).map(function (f) { return f.path; }).filter(function (p) { return p; }).sort(), stored.slice().sort(), 'and by the same paths');
    s.ok(!/"bytes"|"data"/.test(fl.text), 'without any file bytes');

    // ── after the minute: JSON, lines part, and the audit trail ──
    s.stepName('JSON and lines');
    s.note('waiting ' + (wait + 2) + ' s for the export rate limit of manager1');
    await sleep((wait + 2) * 1000);
    var cj = await m.get('export/customers', { query: { format: 'json' } });
    s.status(cj, 200, 'customers as JSON');
    s.match(cj.headers['content-type'] || '', /^application\/json/, 'JSON content type');
    s.eq([cj.json && cj.json.entity, cj.json && cj.json.company && cj.json.company.id, cj.json && cj.json.count], ['customers', cA.id, cj.json && cj.json.rows && cj.json.rows.length], 'JSON document: entity, company, count = rows');
    s.eq(cj.json.count, counts.customers, 'JSON row count equals the list');
    var ql = await m.get('export/quotes', { query: { format: 'csv', part: 'lines' } });
    s.status(ql, 200, 'quotes with their lines as CSV');
    if (ctx.sql) s.ok(csvRows(ql.text.replace(/^﻿/, '')).length > 1, 'the lines part has rows (one per quote line)'); else s.skip('lines of quotes (the fake keeps no quote lines)');
    s.status(await m.get('export/prices', { query: { format: 'json' } }), 200, 'prices as JSON for a cost role');
    s.status(await usr.get('export/prices'), 403, 'a user gets no prices');
    var act = await admin.get('activity', { query: { limit: '100' } });
    s.status(act, 200, 'the activity feed');
    var exp = (act.json.rows || []).filter(function (x) { return x.action === 'export'; });
    s.ok(exp.length >= 12, 'every export left an "export" audit row (' + exp.length + ' found)');
    s.ok(exp.some(function (x) { return x.entity === 'company'; }) && exp.some(function (x) { return x.entity === 'customers'; }) && exp.some(function (x) { return x.entity === 'files'; }), 'for the backup, the lists and the files manifest');
  }
};
