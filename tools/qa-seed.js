/* Seeds the MOCK (fictional data only) with a realistic spread for the QA walk: quotes in every status, an invoice with payments, a purchase order,
   customers with hostile names (very long, Gujarati, Hindi, emoji). Run: node tools/qa-seed.js [base] [many]   (default http://127.0.0.1:8873, many = extra rows for perf) */
'use strict';
var path = require('path');
process.env.MOCK_BASE = process.env.MOCK_BASE || (require.main === module && process.argv[2]) || 'http://127.0.0.1:8873';
var B2 = require('./gifs/scenarios/_util-b2.js');   // its BASE comes from MOCK_BASE
async function seed(base, many) {
  var Api = B2.Api, mk = B2.makeQuote, st = B2.setStatus;
  await fetch(base + '/api/_mock/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  var api = await new Api('admin').login();
  var out = {};
  var long = 'Extraordinarily Long Customer Name And Associates Private Limited Of Surat Gujarat India Pvt Ltd ' + 'X'.repeat(60);
  var hostile = [['સન ફિલ્ડ્સ પ્રા. લિ.', 'Gujarati'], ['सूर्य उद्योग अंकित', 'Hindi'], ['Sun ☀️ Power 😀 Co', 'Emoji'], [long, 'Long'], ['Rtl شركة الشمس', 'Arabic'], ['<b>Tag</b> & "quote\' co', 'Markup']];
  out.customers = [];
  for (var i = 0; i < hostile.length; i++) {
    try { var c = await api.req('POST', 'customers', { name: hostile[i][0], customer_type: 'Business', phone: '9876543210', email: 'c' + i + '@example.test', city: hostile[i][1], notes: hostile[i][0] }); out.customers.push(c.id); } catch (e) { out.customers.push('ERR ' + e.message.slice(0, 120)); }
  }
  var qs = [];
  qs.push(await mk(api, { project: '5 kW rooftop, Surat' }));
  var q2 = await mk(api, { project: 'Hospital 20 kW, with a very long project name that goes on and on and on ' + 'y'.repeat(70) }); qs.push(q2);
  var q3 = await mk(api, { project: 'Won project', qty: 3 }); qs.push(q3);
  var q4 = await mk(api, { project: 'Lost project' }); qs.push(q4);
  var q5 = await mk(api, { project: 'Void project' }); qs.push(q5);
  var q6 = await mk(api, { project: 'સોલાર प्रोजेक्ट 😀', extra: { customer_id: out.customers[0] && typeof out.customers[0] === 'number' ? out.customers[0] : 1 } }); qs.push(q6);
  q2 = (await st(api, q2, 'sent')).quote || q2;
  var w = await st(api, q3, 'won'); q3 = w.quote || w;
  var l = await st(api, q4, 'lost', 'Customer chose another vendor'); q4 = l.quote || l;
  await st(api, q5, 'void', 'Duplicate quote');
  try { var inv = await B2.makeInvoice(api, q3); out.invoice = inv.invoice ? inv.invoice.id : inv.id; await api.req('POST', 'invoices/' + out.invoice + '/payments', { paid_on: '2026-10-16', amount: 3000, mode: 'UPI', reference: 'UPI 4821', note: 'first part' }); } catch (e) { out.invoiceErr = e.message.slice(0, 200); }
  try { var po = await api.req('POST', 'quotes/' + q3.id + '/purchase-order', {}); out.po = po.id || (po.purchase_order && po.purchase_order.id); } catch (e) { out.poErr = e.message.slice(0, 200); }
  try { var uapi = await new Api('user').login(); var uq = await mk(uapi, { project: 'My own draft (user)' }); out.userDraft = uq.id; } catch (e) { out.userDraftErr = e.message.slice(0, 160); }
  out.quotes = qs.map(function (q) { return q.id; });
  if (many) {
    for (var k = 0; k < many; k++) { try { await api.req('POST', 'quotes', B2.quoteBody({ project: 'Bulk project ' + k }) ); } catch (e) { out.bulkErr = e.message.slice(0, 120); break; } }
  }
  return out;
}
module.exports = { seed: seed };
if (require.main === module) seed(process.argv[2] || 'http://127.0.0.1:8873', +process.argv[3] || 0).then(function (o) { console.log(JSON.stringify(o)); }).catch(function (e) { console.error(e); process.exit(1); });
