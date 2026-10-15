'use strict';
/*
 * (f) Export routes (and a glance at import). In this API build api/routes/importexport.php may still be the 501 skeleton: then the suite
 * only proves the gates (a user, an anonymous visitor, an unknown entity) and says "skipped". Once the export track has merged real
 * exports, the same suite checks: roles, formats, headers, formula-injection guard, company isolation, audit trail.
 */
var ENTITIES = ['brands', 'products', 'prices', 'bom-templates', 'customers', 'quotes', 'invoices', 'purchase-orders'];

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
  name: '06-export', title: 'export routes: gates always; formats, headers, injection guard, isolation, audit once built',
  run: async function (ctx, s) {
    var A = ctx.data.A, B = ctx.data.B;
    var admin = await ctx.session('admin1'), m = await ctx.session('manager1'), usr = await ctx.session('user1'), anon = ctx.anon();

    s.stepName('gates');
    for (var e of ENTITIES) {
      s.status(await usr.get('export/' + e), 403, 'a user cannot export ' + e);
      s.status(await anon.get('export/' + e, { company: ctx.companies.A.id }), 401, 'an anonymous visitor cannot export ' + e);
    }
    s.status(await m.get('export/users'), 400, 'users are not an export entity');
    s.status(await m.get('export/quotes', { query: { format: 'xml' } }), 400, 'an unknown format');
    s.status(await m.get('export/quotes', { company: ctx.companies.B.id }), 409, 'an export names its company like every other call');

    var probe = await admin.get('export/quotes', { query: { format: 'json' } });
    if (probe.status === 501) { s.skip('export is still the 501 skeleton in this build (api/routes/importexport.php); the checks below run as soon as it is built'); return; }
    s.status(probe, 200, 'the administrator can export quotes');

    s.stepName('exports');
    // a customer whose name is a spreadsheet formula must not become a formula in the CSV
    var evil = await m.post('customers', { name: "=HYPERLINK(\"http://x.invalid\",\"click\") " + ctx.run, city: '+1+1' });
    s.status(evil, 201, 'a customer with a formula as its name');
    for (var ent of ENTITIES) {
      var mj = await m.get('export/' + ent, { query: { format: 'json' }, accept: 'application/json' });
      if (ent === 'invoices' || ent === 'purchase-orders' || ent === 'prices' || ent === 'bom-templates' || ent === 'brands' || ent === 'products' || ent === 'customers' || ent === 'quotes') s.status(mj, 200, 'manager exports ' + ent + ' as JSON');
      if (mj.status !== 200) continue;
      s.ok(Array.isArray(mj.json) || (mj.json && Array.isArray(mj.json.rows)), ent + ' JSON is a list');
      s.lacks(mj.text, 'BrandBmark', ent + ' export holds nothing of company B'); s.lacks(mj.text, 'CustomerBmark', ent + ' export holds nothing of company B (customer)');
      var mc = await m.get('export/' + ent, { query: { format: 'csv' }, accept: 'text/csv' });
      s.status(mc, 200, 'manager exports ' + ent + ' as CSV');
      s.match(mc.headers['content-type'] || '', /text\/csv/i, ent + ' CSV content type');
      s.match(mc.headers['content-disposition'] || '', /^attachment; filename="[A-Za-z0-9._-]+"/, ent + ' CSV is a download with a safe file name');
      s.eq(mc.headers['x-content-type-options'], 'nosniff', ent + ' CSV nosniff');
      var rows = csvRows(mc.text);
      s.ok(rows.length >= 1 && rows[0].length >= 2, ent + ' CSV has a header row');
      var injected = [];
      rows.forEach(function (r) { r.forEach(function (cell) { if (/^[=+\-@\t\r]/.test(cell) && !/^-?\d+(\.\d+)?$/.test(cell)) injected.push(cell.slice(0, 40)); }); });
      s.eq(injected, [], ent + ' CSV: no cell starts with = + - @ (formula injection)');
    }
    // cost columns follow the role: the price matrix is an admin / manager export only
    var pe = await m.get('export/prices', { query: { format: 'json' } });
    s.ok(/unit_cost|cost/i.test(pe.text), 'the manager\'s price export has the cost column');
    // every export is audited
    var act = await admin.get('activity', { query: { limit: '50' } });
    s.ok(act.status === 200 && (act.json.rows || []).some(function (r) { return /export/i.test(r.action); }), 'the exports left an "export" row in the audit trail');
  }
};
