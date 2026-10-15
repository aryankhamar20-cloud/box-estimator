'use strict';
/* purchase-orders plugin (API_CONTRACT 3.11), admin / manager only (role user: 403):
 *   GET purchase-orders (status, q, limit, offset) . GET purchase-orders/{id}
 *   POST quotes/{id}/purchase-order (a won / invoiced quote; PO/2026-27/0001 per FY; the same product + brand of all BOMs is ONE line, qty = line qty x BOM qty)
 *   PATCH purchase-orders/{id} (note) . PATCH purchase-orders/{id}/items/{itemId} (received_qty, vendor, note; the lock is the LINE's updated_at)
 *   POST purchase-orders/{id}/void (refused once goods were received) . POST purchase-orders/{id}/restore . POST purchase-orders/{id}/reviewed
 * Rules from js/sales-utils.js: purchaseProgress (status pending | partial | complete follows the received quantities), canVoidPurchase, quoteChangedForPO.
 * A quote edit that changes the items sets quote_changed on its live PO (done in the quotes plugin); "reviewed" clears it.
 * Frozen at creation: every line's unit cost, the item signature of the quote. Bucket: purchases. Provides: poLocal(po) = the app's own purchase shape.
 */
module.exports.register = function register(api) {
  var SU = api.lib.SalesUtils;
  var route = api.route, needMgr = api.needMgr, bad = api.bad, field = api.field, notFound = api.notFound, conflict = api.conflict, str = api.str, clone = api.clone;

  api.seedCompany(function (bucket) { bucket.purchases = []; (bucket.counters = bucket.counters || {}).po = {}; });

  function byId(list, id) { return list.filter(function (x) { return String(x.id) === String(id); })[0] || null; }
  function poLocal(po) {
    return { id: po.id, qid: po.quote_id, qno: po.qno, void: !!po.void_at, voidReason: po.void_reason || '', voidedAt: po.voided_at || '', voidedWithQuote: po.voided_with_quote === undefined ? undefined : po.voided_with_quote,
      items: po.items.map(function (i) { return { qty: i.qty, rcvd: i.received_qty }; }) };
  }
  function out(po, withItems) {
    var pr = SU.purchaseProgress(poLocal(po));
    var o = { id: po.id, po_no: po.po_no, fy: po.fy, quote_id: po.quote_id, qno: po.qno, po_date: po.po_date, customer_name: po.customer_name, title: po.title, note: po.note, status: po.void_at ? 'void' : pr.status,
      progress: { ordered: pr.ordered, received: pr.received, pct: pr.pct }, quote_changed: !!po.quote_changed, quote_changed_at: po.quote_changed_at || null, reviewed_at: po.reviewed_at || null,
      void_at: po.void_at, void_reason: po.void_reason, created_at: po.created_at, created_by: po.created_by, updated_at: po.updated_at };
    if (withItems) o.items = po.items.map(function (i) { return clone(i); });
    return o;
  }
  function mustPo(c, id) { var po = byId(api.list(c, 'purchases'), id); if (!po) throw notFound('No such purchase order.'); return po; }

  route('GET', 'purchase-orders', function (c) {
    needMgr(c);
    var rows = api.list(c, 'purchases').map(function (po) { return out(po, false); });
    if (c.q.status) { if (['pending', 'partial', 'complete', 'void'].indexOf(c.q.status) < 0) throw bad('Unknown status: ' + c.q.status); rows = rows.filter(function (r) { return r.status === c.q.status; }); }
    if (c.q.q) { var n = String(c.q.q).toLowerCase(); rows = rows.filter(function (r) { return (r.po_no + ' ' + r.qno + ' ' + r.customer_name).toLowerCase().indexOf(n) >= 0; }); }
    rows.reverse();
    var total = rows.length, lim = Math.min(200, Math.max(1, parseInt(c.q.limit, 10) || 50)), off = Math.max(0, parseInt(c.q.offset, 10) || 0);
    return { rows: rows.slice(off, off + lim), total: total };
  });
  route('GET', 'purchase-orders/{id}', function (c, p) { needMgr(c); return out(mustPo(c, p.id), true); });

  route('POST', 'quotes/{id}/purchase-order', function (c, p) {
    var u = needMgr(c), q = api.get('findQuote')(c, p.id);
    if (!q) throw notFound('No such quote.');
    api.checkKeys(c.body, []);
    if (q.status !== 'won' && q.status !== 'invoiced') throw conflict('A purchase order can be made from a won or invoiced quote only.', 'not_won');
    var pos = api.list(c, 'purchases');
    if (pos.some(function (x) { return x.quote_id === q.id && !x.void_at; })) throw conflict('This quote already has a purchase order.', 'has_po');
    var map = {}, items = [];
    q.boms.forEach(function (b) {
      b.items.forEach(function (i) {
        var k = i.product_id + '_' + i.brand_id;
        if (!map[k]) { map[k] = { id: null, line_no: 0, product_id: i.product_id, brand_id: i.brand_id, product_name: i.product_name, brand_name: i.brand_name, unit: i.unit, qty: 0, unit_cost: i._c.unit_cost, received_qty: 0, vendor: '', note: '' }; items.push(map[k]); }
        map[k].qty = api.round2(map[k].qty + i.qty * b.qty);
      });
    });
    if (!items.length) throw conflict('The quote has no items.', 'empty');
    var now = api.stampNow(), date = api.today(), fy = SU.financialYear(date), counters = api.data(c).counters.po;
    var seq = Math.max(0, counters[fy] || 0, pos.filter(function (x) { return x.fy === fy; }).reduce(function (m, x) { return Math.max(m, x.seq); }, 0)) + 1;
    counters[fy] = seq;
    items.forEach(function (i, ix) { i.id = api.nextId(c, 'po_items'); i.line_no = ix + 1; i.updated_at = now; });
    var po = { id: api.nextId(c, 'purchases'), po_no: 'PO/' + fy + '/' + SU.pad(seq, 4), fy: fy, seq: seq, quote_id: q.id, qno: q.qno, po_date: date, customer_name: q.customer_name, title: q.title, note: '', items: items,
      quote_changed: false, quote_changed_at: null, reviewed_at: null, void_at: null, void_reason: null, created_at: now, created_by: u.id, updated_at: now, updated_by: u.id };
    pos.push(po);
    api.audit(c, 'create_po', 'purchase_order', po.id, { po_no: po.po_no, qno: q.qno });
    return { _status: 201, body: out(po, true) };
  });

  route('PATCH', 'purchase-orders/{id}', function (c, p) {
    var u = needMgr(c), po = mustPo(c, p.id), b = c.body;
    api.checkKeys(b, ['expected_updated_at', 'status', 'note']);
    api.checkLock(po, b);
    if (po.void_at) throw conflict('A void purchase order cannot be changed.', 'void');
    if (b.status !== undefined && b.status !== out(po, false).status) throw bad('The status follows the received quantities.', field('status', 'Set the received quantities instead.'));
    if (b.note !== undefined) po.note = str(b.note, 'note', 500, false);
    po.updated_at = api.stampNow(); po.updated_by = u.id;
    return out(po, true);
  });
  route('PATCH', 'purchase-orders/{id}/items/{itemId}', function (c, p) {
    var u = needMgr(c), po = mustPo(c, p.id), b = c.body;
    var it = byId(po.items, p.itemId);
    if (!it) throw notFound('No such line.');
    api.checkKeys(b, ['expected_updated_at', 'received_qty', 'vendor', 'note']);
    api.checkLock(it, b);
    if (po.void_at) throw conflict('A void purchase order cannot be changed.', 'void');
    if (b.received_qty !== undefined) {
      var r = typeof b.received_qty === 'string' && /^\d+(\.\d+)?$/.test(b.received_qty) ? Number(b.received_qty) : b.received_qty;
      if (typeof r !== 'number' || !isFinite(r) || r < 0 || Math.abs(r * 1000 - Math.round(r * 1000)) > 1e-6) throw bad('received_qty must be a number of 0 or more.', field('received_qty', 'Enter a quantity.'));
      if (r > it.qty) throw bad('You cannot receive more than ordered (' + it.qty + ').', field('received_qty', 'At most ' + it.qty + '.'));
      it.received_qty = r;
    }
    if (b.vendor !== undefined) it.vendor = str(b.vendor, 'vendor', 120, false);
    if (b.note !== undefined) it.note = str(b.note, 'note', 300, false);
    it.updated_at = api.stampNow(); po.updated_at = api.stampNow(); po.updated_by = u.id;
    return clone(it);
  });
  route('POST', 'purchase-orders/{id}/void', function (c, p) {
    var u = needMgr(c), po = mustPo(c, p.id), b = c.body;
    api.checkKeys(b, ['expected_updated_at', 'reason']);
    var reason = str(b.reason, 'reason', 300, true);
    api.checkLock(po, b);
    var chk = SU.canVoidPurchase(poLocal(po));
    if (!chk.ok) throw conflict(chk.error + '.', po.void_at ? 'already_void' : 'received');
    var now = api.stampNow();
    po.void_at = now; po.void_reason = reason; po.voided_at = now; po.voided_with_quote = null; po.updated_at = api.stampNow(); po.updated_by = u.id;
    api.audit(c, 'void_po', 'purchase_order', po.id, { po_no: po.po_no, reason: reason });
    return out(po, true);
  });
  route('POST', 'purchase-orders/{id}/restore', function (c, p) {
    var u = needMgr(c), po = mustPo(c, p.id);
    api.checkKeys(c.body, ['expected_updated_at']);
    api.checkLock(po, c.body);
    if (!po.void_at) throw conflict('This purchase order is not void.', 'not_void');
    var q = api.get('findQuote')(c, po.quote_id);
    if (!q || q.status === 'void') throw conflict('Restore quote ' + (q ? q.qno : '') + ' first.', 'quote_void');
    if (api.list(c, 'purchases').some(function (x) { return x.quote_id === po.quote_id && !x.void_at; })) throw conflict('Another live purchase order exists for this quote.', 'has_po');
    po.void_at = null; po.void_reason = null; po.voided_at = null; po.voided_with_quote = null; po.updated_at = api.stampNow(); po.updated_by = u.id;
    return out(po, true);
  });
  route('POST', 'purchase-orders/{id}/reviewed', function (c, p) {
    var u = needMgr(c), po = mustPo(c, p.id);
    api.checkKeys(c.body, ['expected_updated_at']);
    api.checkLock(po, c.body);
    if (po.void_at) throw conflict('A void purchase order cannot be changed.', 'void');
    if (!po.quote_changed) throw conflict('Nothing to review: the quote did not change.', 'not_changed');
    po.quote_changed = false; po.quote_changed_at = null; po.reviewed_at = api.stampNow(); po.reviewed_by = u.id; po.updated_at = api.stampNow(); po.updated_by = u.id;
    api.audit(c, 'po_reviewed', 'purchase_order', po.id, { po_no: po.po_no });
    return out(po, true);
  });

  api.provide('poLocal', poLocal);
};
