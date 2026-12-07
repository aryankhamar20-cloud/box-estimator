/* Steps for tools/info-coverage.js (agent INFO-B): opens the dialogs, tabs and detail views of Masters, Price Matrix, Price List, Customers,
 * Invoices and Product orders, so their labels are scanned too.   node tools/info-coverage.js --port 8852 --as admin --steps tools/info-coverage-b.js
 * It calls the app's own functions (no clicking on pixels); every state is closed again before the next one. Fictional mock data only. */
'use strict';

/* fictional sales data for the Invoices and Purchase screens: the mock starts with none. Skipped when invoices already exist. */
async function seed(base, who) {
  var ACC = { admin: ['admin@mock.test', 'mock-admin-pass-1'], manager: ['manager@mock.test', 'mock-manager-pass-1'] }[who || 'admin'], cookie = '', csrf = '';
  async function req(method, path, body) {
    var h = { 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/json', Origin: base, Cookie: cookie };
    if (csrf) h['X-CSRF-Token'] = csrf;
    var r = await fetch(base + '/api/' + path, { method: method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    var sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    var t = await r.text(), j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
    if (!r.ok) throw new Error(method + ' ' + path + ' -> ' + r.status + ' ' + String(t).slice(0, 160));
    return j;
  }
  var j = await req('POST', 'auth/login', { email: ACC[0], password: ACC[1] });
  csrf = j.csrf_token || (j.profile && j.profile.csrf_token) || '';
  if (!csrf) { var me = await req('GET', 'auth/me'); csrf = me.csrf_token || (me.user && me.user.csrf_token) || ''; }
  var have = await req('GET', 'invoices'); if ((have.items || have.rows || have || []).length) return false;
  function qb(o) {
    return { quote: { title: '', customer_id: o.cust || 1, project: o.project, quote_date: o.date, freight: 500, other_charges: 0, discount_type: 'percent', discount_value: 0, gst_enabled: true, default_markup_pct: 25,
      boms: [{ name: 'DCDB 2in2out', template_id: 1, qty: o.qty || 2, items: [{ product_id: 1, brand_id: 1, qty: 2 }, { product_id: 2, brand_id: 1, qty: 2 }, { product_id: 3, brand_id: 2, qty: 10 }] }] } };
  }
  async function quote(o, status) { var q = (await req('POST', 'quotes', qb(o))).quote; if (status) q = await req('POST', 'quotes/' + q.id + '/status', { status: status, expected_updated_at: q.updated_at }); return q; }
  async function invoice(q, o) { return req('POST', 'quotes/' + q.id + '/invoice', Object.assign({ expected_updated_at: q.updated_at }, o || {})); }
  var today = new Date().toISOString().slice(0, 10);
  var q1 = await quote({ project: '3 kW rooftop, Vapi', date: '2026-08-01', cust: 2 }, 'won');
  await invoice(q1, { invoice_date: '2026-08-05', due_date: '2026-08-20' });                       // overdue
  var q2 = await quote({ project: '5 kW rooftop, Surat', date: today, qty: 2 }, 'won');
  var i2 = await invoice(q2);
  await req('POST', 'invoices/' + i2.id + '/payments', { paid_on: today, amount: 3000, mode: 'UPI', note: 'UPI ref 4821' });
  i2 = await req('POST', 'invoices/' + i2.id + '/payments', { paid_on: today, amount: 500, mode: 'Cash', note: 'cash at site' });
  var p2 = i2.payments[i2.payments.length - 1];
  await req('POST', 'payments/' + p2.id + '/void', { reason: 'Entered twice' });
  var q3 = await quote({ project: '10 kW factory, Vapi', date: today }, 'won');
  var i3 = await invoice(q3);
  await req('POST', 'invoices/' + i3.id + '/void', { reason: 'Wrong customer', expected_updated_at: i3.updated_at });
  var q4 = await quote({ project: '2 kW home, Navsari', date: today, qty: 1 }, 'won');
  var i4 = await invoice(q4);
  await req('POST', 'invoices/' + i4.id + '/payments', { paid_on: today, amount: i4.amount, mode: 'Bank Transfer', note: 'NEFT' });
  var q5 = await quote({ project: 'PO partly received', date: today, qty: 2 }, 'won');
  var po5 = await req('POST', 'quotes/' + q5.id + '/purchase-order', {});
  await req('PATCH', 'purchase-orders/' + po5.id + '/items/' + po5.items[0].id, { received_qty: 1, expected_updated_at: po5.items[0].updated_at });
  var q6 = await quote({ project: 'PO quote changed', date: today, qty: 2 }, 'won');
  await req('POST', 'quotes/' + q6.id + '/purchase-order', {});
  var cur = await req('GET', 'quotes/' + q6.id); var b6 = qb({ project: 'PO quote changed', date: today, qty: 3 }); b6.expected_updated_at = cur.updated_at; await req('PUT', 'quotes/' + q6.id, b6);
  var q7 = await quote({ project: 'PO void', date: today, qty: 1 }, 'won');
  var po7 = await req('POST', 'quotes/' + q7.id + '/purchase-order', {});
  await req('POST', 'purchase-orders/' + po7.id + '/void', { reason: 'Customer cancelled', expected_updated_at: po7.updated_at });
  return true;
}
module.exports = async function (page, visit) {
  try { var seeded = await seed(new URL(page.url()).origin, 'admin'); console.log('   seed: ' + (seeded ? 'fictional quotes, invoices and product orders created' : 'already there')); await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForSelector('main, #cnt', { timeout: 30000 }); await new Promise(function (r) { setTimeout(r, 2500); }); } catch (e) { console.log('   seed failed: ' + e.message); }
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  async function run(code) { try { return await page.evaluate(code); } catch (e) { console.log('   (step failed: ' + String(e.message).slice(0, 90) + ')'); return null; } }
  async function closeAll() { await run(function () { try { if (typeof closeMo === 'function') closeMo(); } catch (e) { /* ignore */ } var o = document.getElementById('ov-confirm') || document.querySelector('.cf-ov'); }); await sleep(250); }
  async function state(name, code) { await closeAll(); await run(code); await sleep(500); await visit(name); }

  // ── Masters: every tab, every dialog
  await run(function () { go('masters'); });
  for (var t of ['brands', 'cats', 'products', 'units', 'boms']) {
    await state('masters:' + t, '(function(){ mTab="' + t + '"; go("masters"); })()');
  }
  await state('masters:boms expanded', function () { mTab = 'boms'; go('masters'); setTimeout(function () { if (document.getElementById('btr-sub-0')) toggleBomRow(0); }, 100); });
  await state('dlg: add brand', function () { mTab = 'brands'; go('masters'); addBrand(); });
  await state('dlg: add category', function () { addCat(); });
  await state('dlg: add unit', function () { addUnit(); });
  await state('dlg: add product (masters)', function () { addProduct(); });
  await state('dlg: bom groups', function () { openBomGroupManager(); });
  await state('dlg: bom builder new', function () { openBomBuilder(null); });
  await run(function () { tmplAddRow(); });
  await sleep(300); await visit('dlg: bom builder + row');
  await state('dlg: bom builder edit', function () { openBomBuilder(DB.boms[0].id); });
  await state('dlg: delete brand blocked', function () { var b = DB.brands.filter(function (x) { return SU.brandUsage(_usageDb(), x.id).blocking; })[0]; if (b) delBrand(b.id); });

  // ── Price Matrix
  await state('price: matrix', function () { pmCat = null; go('price'); });
  await state('price: all cats + missing', function () { pmCat = '*'; pmOnlyMissing = true; go('price'); });
  await run(function () { pmOnlyMissing = false; pmCat = null; });
  await state('dlg: add/update price', function () { go('price'); addPriceMo(); });

  // ── Standard Price List and pricelists
  await state('pricelist: list', function () { go('pricelist'); });
  await state('pricelist: list + selection', function () { go('pricelist'); setTimeout(function () { var p = DB.products[0]; if (p) plToggleSel(p.id, true); }, 200); });
  await run(function () { plDeselect(); });
  await state('pricelist: one brand', function () { _plBrand = DB.brands[0].id; go('pricelist'); });
  await run(function () { _plBrand = ''; });
  await state('pricelist: pivot', function () { _plView = 'pivot'; go('pricelist'); });
  await run(function () { _plView = 'list'; });
  await state('dlg: edit product prices', function () { go('pricelist'); openEditProductPrice(DB.products[0].id); });
  await state('dlg: add product (pricelist)', function () { openAddProductMo(null); });
  await state('dlg: edit product', function () { openAddProductMo(DB.products[0].id); });
  await state('dlg: save pricelist', function () { savePricelistTpl(); });
  await state('dlg: customer pricelist', function () { openCustomerPricelist(null); });
  var plId = await run(function () { return DB.pricelists[0] ? DB.pricelists[0].id : null; });
  if (plId) {
    await state('dlg: pricelist details', '(function(){ openPricelistTpl(' + JSON.stringify(plId) + '); })()');
    await state('dlg: pricelist edit', '(function(){ editPricelistTpl(' + JSON.stringify(plId) + '); })()');
    await state('dlg: pricelist apply', '(function(){ loadPricelistTpl(' + JSON.stringify(plId) + '); })()');
  }

  // ── Customers
  await state('customers: list', function () { custTypeFilter = ''; go('customers'); });
  await state('customers: archived shown', function () { custShowArchived = true; go('customers'); });
  await run(function () { custShowArchived = false; });
  await state('dlg: customer new (general)', function () { go('customers'); openAddCustomer(); });
  for (var tab = 1; tab <= 3; tab++) await state('dlg: customer new tab ' + tab, '(function(){ custTab(' + tab + '); })()');
  var cid = await run(function () { var c = DB.customers.filter(function (x) { return !x.archived; })[0]; return c ? c.id : null; });
  if (cid) {
    for (var tb = 0; tb <= 3; tb++) await state('dlg: customer edit tab ' + tb, '(function(){ openEditCustomer(' + JSON.stringify(cid) + '); custTab(' + tb + '); })()');
  }

  // ── Invoices
  await state('invoices: list', function () { invFilter = 'all'; go('invoices'); });
  await state('invoices: with void', function () { invShowVoid = true; go('invoices'); });
  await run(function () { invShowVoid = false; });
  var ids = await run(function () {
    var o = { paid: null, open: null };
    DB.invoices.forEach(function (i) { if (i.void) return; if (SalesUtils.invoicePaid(i) > 0 && !o.paid) o.paid = i.id; if (SalesUtils.invoiceBalance(i) > 0 && !o.open) o.open = i.id; });
    return o;
  }) || {};
  if (ids.open) await state('dlg: invoice open', '(function(){ go("invoices"); openInvoice(' + JSON.stringify(ids.open) + '); })()');
  if (ids.paid) {
    await state('dlg: invoice with payments', '(function(){ openInvoice(' + JSON.stringify(ids.paid) + '); })()');
    var pid = await run(function () { var i = DB.invoices.filter(function (x) { return !x.void && SalesUtils.invoicePaid(x) > 0; })[0]; var p = i && (i.payments || []).filter(function (x) { return x.amount > 0 && !SalesUtils.reversalOf(i, x); })[0]; return p ? { i: i.id, p: p.id } : null; });
    if (pid) await state('dlg: reverse payment', '(function(){ reversePayment(' + JSON.stringify(pid.i) + ',' + JSON.stringify(pid.p) + '); })()');
  }
  var voidable = await run(function () { var i = DB.invoices.filter(function (x) { return !x.void && SalesUtils.invoicePaid(x) === 0; })[0]; return i ? i.id : null; });
  if (voidable) await state('dlg: void invoice', '(function(){ voidInvoice(' + JSON.stringify(voidable) + '); })()');
  var vd = await run(function () { var i = DB.invoices.filter(function (x) { return x.void; })[0]; return i ? i.id : null; });
  if (vd) await state('dlg: invoice void', '(function(){ invShowVoid = true; openInvoice(' + JSON.stringify(vd) + '); })()');

  // ── Product orders
  await state('purchase: lists', function () { purFilter = 'all'; purShowVoid = false; go('purchase'); });
  await state('purchase: with void', function () { purShowVoid = true; go('purchase'); });
  await run(function () { purShowVoid = false; });
  var pv = await run(function () { var p = DB.purchases.filter(function (x) { return !x.void && SalesUtils.purchaseReceived(x) === 0; })[0]; return p ? p.id : null; });
  if (pv) await state('dlg: void purchase', '(function(){ voidPurchase(' + JSON.stringify(pv) + '); })()');
  await closeAll();
};
