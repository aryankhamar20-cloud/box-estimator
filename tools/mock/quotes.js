'use strict';
/* quotes plugin (API_CONTRACT 3.9 + section 2):
 *   GET quotes (filters, paging) . GET quotes/{id} . POST quotes/preview . POST quotes . PUT quotes/{id}
 *   POST quotes/{id}/status (draft|sent|won|lost|void) . POST quotes/{id}/restore
 *   GET/POST quotes/{id}/notes . DELETE quotes/{id}/notes/{noteId} . GET/PUT/DELETE drafts/{key}
 * Money is computed with js/totals.js (the app's own function) and frozen on the quote: cost, markup and rate source per line, the GST
 * rate and the default markup per quote, a customer snapshot. Number Q-0001 per prefix comes from js/sales-utils.js (counters in
 * bucket.counters.quoteBy) and is allocated at the first save. Void / restore use quoteVoidCheck / restoreQuotePlan (cascade to the invoice
 * and the purchase order, exactly the rules of the app). Role user: never sends or receives cost, markup or rate source, edits only its own
 * DRAFT (SalesUtils.canEditQuote), discount limited by settings.max_discount_pct_user.
 * Bucket: quotes (rows), notes, drafts {userId:key -> {payload, updated_at}}, counters.quoteBy.
 * Provides: quoteLocal(q) (the app's own quote shape for sales-utils), quoteOut(q, user), quoteSig(q).
 */
module.exports.register = function register(api) {
  var SU = api.lib.SalesUtils, TT = api.lib.Totals;
  var route = api.route, needUser = api.needUser, needMgr = api.needMgr, data = api.data, cid = api.cid, bad = api.bad, field = api.field;
  var forbidden = api.forbidden, notFound = api.notFound, conflict = api.conflict, str = api.str, clone = api.clone, isObj = api.isObj;

  var QUOTE_KEYS = ['title', 'customer_id', 'customer_name', 'project', 'site', 'quote_date', 'terms', 'delivery', 'validity', 'note', 'pricelist_id', 'freight',
    'other_charges', 'discount_type', 'discount_value', 'discount_base', 'gst_enabled', 'default_markup_pct', 'boms', 'qno'];
  var BOM_KEYS = ['id', 'name', 'template_id', 'qty', 'specs', 'markup_pct', 'items'];
  var ITEM_KEYS = ['id', 'product_id', 'brand_id', 'qty', 'note', 'markup_pct', 'unit_cost_override'];
  var STATUSES = ['draft', 'sent', 'won', 'lost', 'void'];
  /* db/migrations ..._quotes.sql set_quote_status: draft / sent / won / lost go to any other of the four or to void; invoiced only to void; void only by restore */
  var NEXT = { draft: ['sent', 'won', 'lost', 'void'], sent: ['draft', 'won', 'lost', 'void'], won: ['draft', 'sent', 'lost', 'void'], lost: ['draft', 'sent', 'won', 'void'], invoiced: ['void'], 'void': [] };
  function stampDay() { return api.today() + 'T' + new Date().toISOString().slice(11, 23) + '000+00:00'; }   /* won_at / sent_at / lost_at are timestamps in the database; on the mock clock's day */

  api.seedCompany(function (bucket) {
    bucket.quotes = []; bucket.notes = []; bucket.drafts = {};
    (bucket.counters = bucket.counters || {}).quoteBy = {};
  });

  /* ---------------- small validators ---------------- */
  function num(v, name, opt) {
    opt = opt || {};
    if (v === undefined || v === null) return opt.def === undefined ? 0 : opt.def;
    if (typeof v === 'string' && /^\d+(\.\d+)?$/.test(v)) v = Number(v);
    if (typeof v !== 'number' || !isFinite(v)) throw bad(name + ' must be a number.', field(name, 'Must be a number.'));
    if (v < (opt.min || 0)) throw bad(name + ' cannot be negative.', field(name, 'Cannot be negative.'));
    if (opt.max !== undefined && v > opt.max) throw bad(name + ' is too large.', field(name, 'At most ' + opt.max + '.'));
    var k = Math.pow(10, opt.dec === undefined ? 2 : opt.dec);
    if (Math.abs(v * k - Math.round(v * k)) > 1e-6) throw bad(name + ' has too many decimals.', field(name, 'Too many decimals.'));
    return v;
  }
  function dateOf(v, name, def) {
    if (v === undefined || v === null || v === '') return def;
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || SU.addDays(v, 0) !== v) throw bad(name + ' must be a date (YYYY-MM-DD).', field(name, 'Must be a date.'));
    return v;
  }
  function byId(list, id) { return list.filter(function (x) { return String(x.id) === String(id); })[0] || null; }
  function findQuote(c, id) { return byId(api.list(c, 'quotes'), id); }
  function mustQuote(c, p) { var q = findQuote(c, p.id); if (!q) throw notFound('No such quote.'); return q; }

  /* the app's own shapes, for js/sales-utils.js */
  function quoteLocal(q) {
    return { id: q.id, qno: q.qno, status: q.status, prevStatus: q.prev_status, createdBy: q.created_by, savedAt: q.saved_at,
      totals: { subtotal: q.subtotal, freight: q.freight, other: q.other_charges, discount: q.discount_amount, taxable: q.taxable, gstRate: q.gst_rate, gst: q.gst_amount,
        roundOff: q.round_off, payable: q.payable, cost: q._c.cost_total } };
  }
  function quoteSig(q) {
    return SU.quoteItemsSig({ boms: q.boms.map(function (b) { return { qty: b.qty, items: b.items.map(function (i) { return { pid: i.product_id, bid: i.brand_id, qty: i.qty, cr: i._c.rate_source === 'manual' ? i._c.unit_cost : null, rate: null }; }) }; }) });
  }
  function invLocals(c) { return api.list(c, 'invoices').map(api.get('invoiceLocal')); }
  function poLocals(c) { return api.list(c, 'purchases').map(api.get('poLocal')); }

  /* ---------------- output: contract section 2 ---------------- */
  function quoteOut(q, u) {
    var costRole = api.canCost(u), o = clone(q);
    o.boms.forEach(function (b, bi) {
      var qb = q.boms[bi];
      b.items.forEach(function (it, ii) {
        var c0 = qb.items[ii]._c;
        if (costRole) it.cost = { unit_cost: c0.unit_cost, markup_pct: c0.markup_pct, markup_applied: c0.markup_applied, cost: c0.cost, rate_source: c0.rate_source };
        delete it._c;
      });
      if (costRole) b.cost = { markup_pct: qb._c.markup_pct, markup_applied: qb._c.markup_applied, unit_cost: qb._c.unit_cost, cost: qb._c.cost };
      delete b._c;
    });
    if (costRole) o.cost = { cost_total: q._c.cost_total, default_markup_pct: q._c.default_markup_pct };
    delete o._c;
    return o;
  }
  /* DEVIATION from API_CONTRACT 3.9 (to tell the CEO): the list row carries the whole header (money columns, terms, validity, project, site; cost parts for cost roles only),
     so the list, the search, the CSV export and the expiry badge need no per-quote request. No BOMs. */
  function listRow(q, u) {
    var r = { id: q.id, qno: q.qno, revision: q.revision, status: q.status, title: q.title, customer_id: q.customer_id, customer_name: q.customer_name, quote_date: q.quote_date,
      freight: q.freight, discount_amount: q.discount_amount, gst_amount: q.gst_amount, payable: q.payable, won_at: q.won_at, sent_at: q.sent_at, void_at: q.void_at,
      created_by: q.created_by, created_at: q.created_at, updated_at: q.updated_at, project: q.project, site: q.site,
      bom_count: q.boms.length, saved_at: q.saved_at, prev_status: q.prev_status, qno_manual: !!q.qno_manual, void_reason: q.void_reason, lost_at: q.lost_at, terms: q.terms, delivery: q.delivery, validity: q.validity, note: q.note,
      subtotal: q.subtotal, other_charges: q.other_charges, taxable: q.taxable, grand_total: q.grand_total, round_off: q.round_off, gst_enabled: q.gst_enabled, gst_rate: q.gst_rate,
      discount_type: q.discount_type, discount_value: q.discount_value, discount_base: q.discount_base };
    if (u && api.canCost(u)) r.cost = { cost_total: q._c.cost_total, default_markup_pct: q._c.default_markup_pct };
    return r;
  }

  /* ---------------- pricing: the heart of POST/PUT/preview ---------------- */
  function build(c, u, body, existing, reprice) {
    var costRole = api.canCost(u), b = data(c), set = b.settings, warnings = [];
    if (!isObj(body)) throw bad('Send the quote.');
    api.checkKeys(body, QUOTE_KEYS);
    var boms = body.boms;
    if (!Array.isArray(boms)) throw bad('boms must be a list.', field('boms', 'Must be a list.'));
    if (!boms.length) throw bad('A quote needs at least one BOM.', field('boms', 'Add at least one BOM.'));
    if (boms.length > 100) throw bad('A quote can have at most 100 BOMs.', field('boms', 'At most 100.'));
    if (!costRole) {
      var touches = body.default_markup_pct !== undefined || boms.some(function (x) {
        return isObj(x) && (x.markup_pct !== undefined || (Array.isArray(x.items) && x.items.some(function (i) { return isObj(i) && (i.markup_pct !== undefined || i.unit_cost_override !== undefined); }))); });
      if (touches) throw forbidden('Markup and cost are set by an admin or manager.');
    }
    var exItems = {}, exBoms = {};
    if (existing) existing.boms.forEach(function (eb) { exBoms[eb.id] = eb; eb.items.forEach(function (ei) { exItems[ei.id] = ei; }); });

    var customer = null;
    if (body.customer_id !== undefined && body.customer_id !== null) {
      customer = byId(api.list(c, 'customers'), body.customer_id);
      if (!customer) throw bad('No such customer.', field('customer_id', 'No such customer.'));
    }
    var pricelist = null, plId = existing ? existing.pricelist_id : null;
    if (body.pricelist_id !== undefined) plId = body.pricelist_id;                 /* db: the input wins when the key is present, else the quote's own */
    if (plId !== undefined && plId !== null) {
      pricelist = byId(api.list(c, 'pricelists'), plId);
      if (!pricelist) throw bad('That pricelist does not exist.', field('pricelist_id', 'No such price list.'));
    }
    var plChanged = !!existing && (pricelist ? pricelist.id : null) !== (existing.pricelist_id === undefined ? null : existing.pricelist_id);
    var explicitReprice = !!reprice;                                               /* the GST rate is refreshed by an explicit re-price only */
    if (plChanged) reprice = true;                                                 /* a new pricelist re-prices the lines that were not typed by hand */
    var defMk;
    if (costRole && body.default_markup_pct !== undefined && body.default_markup_pct !== null) defMk = num(body.default_markup_pct, 'default_markup_pct', { max: 1000 });
    else defMk = existing ? existing._c.default_markup_pct : b.costSettings.default_markup_pct;

    var outBoms = [], calc = [], totalLines = 0;
    boms.forEach(function (bom, bi) {
      var bp = 'boms[' + bi + ']';
      if (!isObj(bom)) throw bad(bp + ' must be an object.');
      api.checkKeys(bom, BOM_KEYS);
      if (!Array.isArray(bom.items)) throw bad(bp + '.items must be a list.', field(bp + '.items', 'Must be a list.'));
      if (bom.items.length > 500) throw bad('BOM ' + (bi + 1) + ' needs a list of at most 500 lines.');
      totalLines += bom.items.length; if (totalLines > 2000) throw bad('A quote can have at most 2000 lines.');
      var eb = bom.id !== undefined && bom.id !== null ? exBoms[bom.id] : null;
      var tpl = null;
      if (bom.template_id !== undefined && bom.template_id !== null) { tpl = byId(api.list(c, 'bom-templates'), bom.template_id); if (!tpl) throw bad('No such BOM template.', field(bp + '.template_id', 'No such template.')); }
      var bmk = null;
      if (costRole && bom.markup_pct !== undefined) bmk = bom.markup_pct === null ? null : num(bom.markup_pct, bp + '.markup_pct', { max: 1000 });
      else if (eb) bmk = eb._c.markup_pct;
      var ob = { id: null, line_no: bi + 1, name: noAngle(str(bom.name, bp + '.name', 160, false), bp + '.name') || ('BOM ' + (bi + 1)), template_id: tpl ? tpl.id : null, template_name: tpl ? tpl.name : null,
        qty: num(bom.qty === undefined ? 1 : bom.qty, bp + '.qty', { min: 1, max: 10000, dec: 0 }), specs: str(bom.specs, bp + '.specs', 300, false), unit_sell: 0, amount: 0, items: [], _c: { markup_pct: bmk } };
      var cb = { name: ob.name, qty: ob.qty, markup: bmk === null ? undefined : bmk, items: [] };
      bom.items.forEach(function (it, ii) {
        var ip = bp + '.items[' + ii + ']';
        if (!isObj(it)) throw bad(ip + ' must be an object.');
        api.checkKeys(it, ITEM_KEYS);
        var prod = byId(api.list(c, 'products'), it.product_id), brand = byId(api.list(c, 'brands'), it.brand_id);
        if (!prod) throw bad('No such product.', field(ip + '.product_id', 'No such product.'));
        if (!brand) throw bad('No such brand.', field(ip + '.brand_id', 'No such brand.'));
        var qty = num(it.qty, ip + '.qty', { max: 999999.999, dec: 3 });
        var ex = it.id !== undefined && it.id !== null ? exItems[it.id] : null;
        if (ex && !(ex.product_id === prod.id && ex.brand_id === brand.id)) ex = null;
        var cst = { unit_cost: 0, rate_source: 'missing', markup_pct: null };
        var priceMissing = false;
        /* the matching line of the BOM's template: fixed rate, fallback rate, markup, note (db _compute_quote_full) */
        var tl = tpl ? tpl.items.filter(function (ti) { return ti.product_id === prod.id && ti.brand_id === brand.id; }).sort(function (x, y) { return x.line_no - y.line_no; })[0] : null;
        var tRate = tl && tl.rate_override !== null && tl.rate_override !== undefined ? +tl.rate_override : null, tFixed = !!(tl && tl.fixed_rate);
        var hasOverride = costRole && it.unit_cost_override !== undefined && it.unit_cost_override !== null;
        if (hasOverride) { cst.unit_cost = num(it.unit_cost_override, ip + '.unit_cost_override', { max: 999999999.99 }); cst.rate_source = 'manual'; }
        else if (ex && !reprice) { cst.unit_cost = ex._c.unit_cost; cst.rate_source = ex._c.rate_source; }
        else {
          var found = false;
          if (tl && tFixed && tRate > 0) { cst.unit_cost = tRate; cst.rate_source = 'template'; found = true; }
          if (!found && pricelist && Array.isArray(pricelist.prices)) { var pc = pricelist.prices.filter(function (p) { return p.brand_id === brand.id && p.product_id === prod.id; })[0]; if (pc) { cst.unit_cost = pc.unit_cost; cst.rate_source = 'pricelist'; found = true; } }
          if (!found) { var cell = b.prices.filter(function (p) { return p.brand_id === brand.id && p.product_id === prod.id; })[0]; if (cell) { cst.unit_cost = cell.unit_cost; cst.rate_source = 'matrix'; found = true; } }
          if (!found && tl && tRate > 0) { cst.unit_cost = tRate; cst.rate_source = 'template'; found = true; }
          if (!found) { cst.unit_cost = 0; cst.rate_source = 'missing'; }
        }
        if (costRole && it.markup_pct !== undefined) cst.markup_pct = it.markup_pct === null ? null : num(it.markup_pct, ip + '.markup_pct', { max: 1000 });
        else if (ex) cst.markup_pct = ex._c.markup_pct;
        else if (tl && tl.markup_pct !== null && tl.markup_pct !== undefined) cst.markup_pct = +tl.markup_pct;
        if (cst.rate_source === 'missing' || cst.unit_cost === 0) {
          if (cst.rate_source === 'missing') priceMissing = true;
          warnings.push({ bom: bi + 1, line: ii + 1, code: cst.rate_source === 'missing' ? 'no_price' : 'zero_price',
            text: 'No price for ' + brand.name + ' x ' + prod.name + ': this line is ' + (cst.rate_source === 'missing' ? 'priced at zero' : 'free') + '.' });
        }
        var unit = byId(api.list(c, 'units'), prod.unit_id);
        ob.items.push({ id: null, line_no: ii + 1, product_id: prod.id, brand_id: brand.id, product_name: prod.name, brand_name: brand.name, spec: prod.spec || '', size: prod.size || '',
          unit: unit ? unit.name : '', qty: qty, unit_sell: 0, amount: 0, price_missing: priceMissing,
          note: noAngle((it.note === undefined || it.note === null) ? (!ex && tl ? (tl.note || '') : '') : str(it.note, ip + '.note', 300, false), ip + '.note'), _c: cst });
        cb.items.push({ qty: qty, rate: cst.unit_cost, markup: cst.markup_pct === null ? undefined : cst.markup_pct });
      });
      outBoms.push(ob); calc.push(cb);
    });

    var discType = body.discount_type === undefined ? (existing ? existing.discount_type : 'percent') : body.discount_type;
    if (discType !== 'percent' && discType !== 'amount') throw bad('discount_type must be percent or amount.', field('discount_type', 'percent or amount.'));
    var discBase = body.discount_base === undefined ? (existing ? existing.discount_base : 'subtotal') : body.discount_base;
    if (discBase !== 'subtotal' && discBase !== 'gross') throw bad('discount_base must be subtotal or gross.', field('discount_base', 'subtotal or gross.'));
    var discVal = num(body.discount_value === undefined && existing ? existing.discount_value : body.discount_value, 'discount_value', { max: discType === 'percent' ? 100 : 9999999999.99 });
    var gstOn = body.gst_enabled === undefined ? (existing ? existing.gst_enabled : !!set.gst_default_on) : !!body.gst_enabled;
    var gstRate = existing && !explicitReprice ? existing.gst_rate : set.gst_rate;      /* frozen at the first save; an explicit re-price takes the CURRENT company rate */
    var freight = num(body.freight === undefined && existing ? existing.freight : body.freight, 'freight', { max: 9999999999.99 });
    var other = num(body.other_charges === undefined && existing ? existing.other_charges : body.other_charges, 'other_charges', { max: 9999999999.99 });
    var T = TT.computeTotals(calc, { defaultMarkup: defMk, freight: freight, other: other, discount: discVal, discountType: discType, discountBase: discBase, gst: gstOn, gstRate: gstRate });
    if (!costRole && T.discountPct > (+set.max_discount_pct_user || 0) + 1e-9) throw forbidden('You can give a discount of at most ' + (+set.max_discount_pct_user || 0) + ' percent. Ask a manager for more.');

    var ctot = 0;
    outBoms.forEach(function (ob, bi) {
      var line = T.lines[bi];
      ob.unit_sell = line.unitSell; ob.amount = line.amount; ob._c.markup_applied = line.markup; ob._c.unit_cost = line.unitCost; ob._c.cost = line.cost;
      ob.items.forEach(function (oi, ii) { var li = line.items[ii]; oi.unit_sell = li.unitSell; oi.amount = li.amount; oi._c.markup_applied = li.markup; oi._c.cost = li.cost; });
      ctot += line.cost;
    });
    var snap = null;
    /* db: the snapshot holds name, firm, gstin, pan, address, city, state, pin, phone, email of the linked customer; an unlinked quote holds the typed name only */
    if (customer) snap = { name: customer.name, firm: customer.firm || '', gstin: customer.gstin || '', pan: customer.pan || '', address: customer.address || '', city: customer.city || '', state: customer.state || '', pin: customer.pin || '', phone: customer.phone || '', email: customer.email || '' };
    var out = {
      title: noAngle(body.title === undefined && existing ? existing.title : str(body.title, 'title', 200, false), 'title'),
      customer_id: customer ? customer.id : null,
      customer_name: customer ? customer.name : noAngle(body.customer_name === undefined && existing ? existing.customer_name : str(body.customer_name, 'customer_name', 200, false), 'customer_name'),
      customer_snapshot: snap || { name: customerNameOf(body, existing) },
      project: textOr(body, 'project', existing, 200), site: textOr(body, 'site', existing, 200), quote_date: dateRange(dateOf(body.quote_date === undefined && existing ? existing.quote_date : body.quote_date, 'quote_date', api.today())),
      terms: textOr(body, 'terms', existing, 600), delivery: textOr(body, 'delivery', existing, 200), validity: textOr(body, 'validity', existing, 60), note: textOr(body, 'note', existing, 600),
      pricelist_id: pricelist ? pricelist.id : null, freight: T.freight, other_charges: T.other, discount_type: T.discountType, discount_value: discVal, discount_base: discBase, discount_amount: T.discount,
      gst_enabled: gstOn, gst_rate: gstRate, subtotal: T.subtotal, taxable: T.taxable, gst_amount: T.gst, grand_total: T.grand, round_off: T.roundOff, payable: T.payable, totals_version: 1,
      boms: outBoms, _c: { default_markup_pct: defMk, cost_total: TT.round2(ctot) }
    };
    return { quote: out, warnings: warnings };
  }
  function customerNameOf(body, existing) { return body.customer_name === undefined || body.customer_name === null ? (existing && existing.customer_id === null ? existing.customer_name : '') : str(body.customer_name, 'customer_name', 200, false); }
  function dateRange(d) { if (d < '2020-01-01' || d > SU.addDays(api.today(), 366)) throw bad('The quote date looks wrong.', field('quote_date', 'Check the date.')); return d; }
  /* db _req_text(p_no_angle): title, project, site, customer name, BOM name and line note refuse < > " */
  function noAngle(v, name) { if (/[<>"]/.test(v)) throw bad(name + ' cannot contain < > or ".', field(name, 'No < > or ".')); return v; }
  function textOr(body, key, existing, max) {
    var v = body[key] === undefined && existing ? existing[key] : str(body[key], key, max, false);
    return (key === 'project' || key === 'site') ? noAngle(v, key) : v;
  }
  function issueIds(c, q) {
    q.boms.forEach(function (b) { b.id = api.nextId(c, 'quote_boms'); b.items.forEach(function (i) { i.id = api.nextId(c, 'quote_items'); }); });
  }

  /* ---------------- routes ---------------- */
  route('GET', 'quotes', function (c) {
    var u0 = needUser(c);
    var rows = api.list(c, 'quotes').slice();
    if (c.q.status) {
      var st = String(c.q.status).split(',');
      st.forEach(function (s) { if (SU.QUOTE_STATUSES.indexOf(s) < 0) throw bad('Unknown status: ' + s); });
      rows = rows.filter(function (q) { return st.indexOf(q.status) >= 0; });
    }
    if (c.q.q) { var n = String(c.q.q).toLowerCase(); rows = rows.filter(function (q) { return (q.qno + ' ' + q.title + ' ' + q.customer_name).toLowerCase().indexOf(n) >= 0; }); }
    if (c.q.customer_id) rows = rows.filter(function (q) { return String(q.customer_id) === String(c.q.customer_id); });
    if (c.q.from) { dateOf(c.q.from, 'from'); rows = rows.filter(function (q) { return q.quote_date >= c.q.from; }); }
    if (c.q.to) { dateOf(c.q.to, 'to'); rows = rows.filter(function (q) { return q.quote_date <= c.q.to; }); }
    var sorts = { qno: function (a, b) { return SU.compareQuoteNo(a.qno, b.qno); }, quote_date: function (a, b) { return a.quote_date < b.quote_date ? -1 : a.quote_date > b.quote_date ? 1 : 0; },
      payable: function (a, b) { return a.payable - b.payable; }, status: function (a, b) { return a.status < b.status ? -1 : a.status > b.status ? 1 : 0; }, created_at: function (a, b) { return a.id - b.id; } };
    var key = c.q.sort || 'created_at';
    if (!sorts[key]) throw bad('Cannot sort by ' + key + '.');
    rows.sort(sorts[key]); if ((c.q.dir || 'desc') === 'desc') rows.reverse();
    var total = rows.length, lim = Math.min(200, Math.max(1, parseInt(c.q.limit, 10) || 50)), off = Math.max(0, parseInt(c.q.offset, 10) || 0);
    return { rows: rows.slice(off, off + lim).map(function (q) { return listRow(q, u0); }), total: total };
  });
  route('GET', 'quotes/{id}', function (c, p) { var u = needUser(c); return quoteOut(mustQuote(c, p), u); });

  route('POST', 'quotes/preview', function (c) {
    var u = needUser(c);
    api.checkKeys(c.body, ['quote', 'quote_id', 'reprice']);
    var ex = c.body.quote_id !== undefined && c.body.quote_id !== null ? findQuote(c, c.body.quote_id) : null;
    if (c.body.quote_id !== undefined && c.body.quote_id !== null && !ex) throw notFound('No such quote.');
    if (c.body.reprice && !api.canCost(u)) throw forbidden('Only an admin or manager can re-price.');
    var r = build(c, u, c.body.quote, ex, !!c.body.reprice), o = quoteOut(r.quote, u);
    var header = {};
    ['subtotal', 'freight', 'other_charges', 'discount_amount', 'taxable', 'gst_rate', 'gst_amount', 'grand_total', 'round_off', 'payable', 'totals_version'].forEach(function (k) { header[k] = o[k]; });
    if (o.cost) header.cost = o.cost;
    return { header: header, boms: o.boms, warnings: r.warnings };
  });

  route('POST', 'quotes', function (c) {
    var u = needUser(c);
    api.checkKeys(c.body, ['quote']);
    var r = build(c, u, c.body.quote, null, false), q = r.quote, b = data(c), set = b.settings, now = api.stampNow();
    var typed = c.body.quote && c.body.quote.qno !== undefined && c.body.quote.qno !== null ? str(c.body.quote.qno, 'qno', 40, false) : '', no, manual = false;
    var counters = b.counters.quoteBy = b.counters.quoteBy || {};
    function taken(x) { return b.quotes.some(function (e) { return String(e.qno).toLowerCase() === String(x).toLowerCase(); }); }       /* db: the clash test is lower(qno) = lower(number) and NOTHING else (Q012 and Q-0012 are different numbers) */
    if (typed) {
      if (u.role === 'user') throw forbidden('Only a manager can type a quote number.');
      if (!/^[A-Za-z0-9][A-Za-z0-9 /_.#-]{0,39}$/.test(typed)) throw bad('A quote number can use letters, digits and - / _ . # only.', field('qno', 'Letters, digits and - / _ . # only.'));
      if (taken(typed)) throw conflict('Quote number ' + typed + ' is already used.');
      no = typed; manual = true;                                                  /* a hand-typed number never raises the counter */
    } else {
      var key = String(set.quote_prefix).toUpperCase(), tries = 0;
      while (tries++ < 1000) {                                                    /* db: next_number() then skip numbers typed by hand */
        counters[key] = (counters[key] || 0) + 1;
        var cand = set.quote_prefix + '-' + (counters[key] < 10000 ? SU.pad(counters[key], 4) : String(counters[key]));
        if (!taken(cand)) { no = cand; break; }
      }
      if (!no) throw conflict('No free quote number was found after 1000 tries. Ask an administrator to check the number counter.');
    }
    Object.assign(q, { id: api.nextId(c, 'quotes'), qno: no, qno_manual: manual, revision: 1, status: 'draft', prev_status: null, sent_at: null, won_at: null, lost_at: null, lost_reason: null, void_at: null, void_reason: null,
      created_at: now, created_by: u.id, updated_at: now, updated_by: u.id, saved_at: now });
    issueIds(c, q);
    b.quotes.push(q);
    api.audit(c, 'create_quote', 'quote', q.id, { payable_before: null, payable_after: q.payable, boms: q.boms.length, reprice: false, lines_changed: false, qno: q.qno, customer: q.customer_name });
    return { _status: 201, body: { quote: quoteOut(q, u), warnings: r.warnings } };
  });

  route('PUT', 'quotes/{id}', function (c, p) {
    var u = needUser(c), q = mustQuote(c, p);
    api.checkKeys(c.body, ['expected_updated_at', 'quote', 'reprice']);
    if (c.body.reprice && !api.canCost(u)) throw forbidden('Only an admin or manager can re-price.');
    /* db save_quote order: owner (403), stale (409), void (409), invoiced (409), role + status (403). Manager / admin: draft, sent, won, lost. User: own DRAFT only. */
    if (u.role === 'user' && q.created_by !== u.id) throw forbidden('You can only change quotes you created.');
    api.checkLock(q, c.body);
    if (q.status === 'void') throw conflict('A void quote cannot be edited. An administrator can restore it first.');
    if (q.status === 'invoiced') throw conflict('This quote has an invoice. Void the invoice first, then edit the quote.');
    if (u.role === 'user' && q.status !== 'draft') throw forbidden('A ' + q.status + ' quote can only be changed by a manager.');
    if (c.body.quote && c.body.quote.qno !== undefined && c.body.quote.qno !== null && c.body.quote.qno !== '' && String(c.body.quote.qno) !== q.qno) throw bad('The quote number cannot be changed after the first save.', field('qno', 'Fixed after the first save.'));
    var r = build(c, u, c.body.quote, q, !!c.body.reprice), n = r.quote, now = api.stampNow(), before = q.payable, oldSig = quoteSig(q);
    ['id', 'qno', 'qno_manual', 'status', 'prev_status', 'sent_at', 'won_at', 'lost_at', 'lost_reason', 'void_at', 'void_reason', 'created_at', 'created_by'].forEach(function (k) { n[k] = q[k]; });
    n.revision = q.revision + 1; n.updated_at = now; n.updated_by = u.id; n.saved_at = now;
    issueIds(c, n);
    var i = data(c).quotes.indexOf(q); data(c).quotes[i] = n;
    if (quoteSig(n) !== oldSig) api.list(c, 'purchases').forEach(function (po) { if (po.quote_id === n.id && !po.void_at) { po.quote_changed = true; po.quote_changed_at = now; } });
    api.audit(c, 'save_quote', 'quote', n.id, { payable_before: before, payable_after: n.payable, boms: n.boms.length, reprice: !!c.body.reprice, lines_changed: quoteSig(n) !== oldSig, qno: n.qno, customer: n.customer_name });
    return { quote: quoteOut(n, u), warnings: r.warnings };
  });

  /* ---- status ---- */
  route('POST', 'quotes/{id}/status', function (c, p) {
    var u = needUser(c), q = mustQuote(c, p), b = c.body;
    api.checkKeys(b, ['expected_updated_at', 'status', 'reason']);
    if (STATUSES.indexOf(b.status) < 0) throw bad('status must be one of ' + STATUSES.join(', ') + '.', field('status', 'Choose a status.'));
    api.checkLock(q, b);
    var from = q.status, to = b.status, now = api.stampNow(), nInv = 0, nPo = 0;
    if (from === 'void' || NEXT[from].indexOf(to) < 0) throw conflict('This quote is ' + from + ' and cannot be changed to ' + to + '.');
    /* db: a user may send or VOID (with a reason) only an own DRAFT; refused when a purchase order exists */
    if (u.role === 'user') {
      if (!(from === 'draft' && (to === 'sent' || to === 'void') && q.created_by === u.id)) throw forbidden('Only a manager can change the status of this quote.');
      if (to === 'void' && api.list(c, 'purchases').some(function (po) { return po.quote_id === q.id && !po.void_at; })) throw forbidden('A purchase order was made from this quote. Ask a manager to void it.');
    }
    if (to === 'void') {
      var reason = typeof b.reason === 'string' ? b.reason.trim() : '';
      if (!reason) throw bad('Give a reason for voiding the quote.', field('reason', 'Required.'));
      reason = reason.slice(0, 300);
      var ql = quoteLocal(q), invs = invLocals(c), pos = poLocals(c), chk = SU.quoteVoidCheck(ql, invs, pos);
      if (!chk.ok) {
        if (chk.reason === 'paid') throw conflict('Invoice ' + (chk.invoice.no || '') + ' has payments. Reverse the payments and void the invoice first.');
        if (chk.reason === 'received') throw conflict('Goods were already received on a purchase order of this quote, so it cannot be voided.');
        throw conflict('This quote cannot be voided.');
      }
      chk.invoices.forEach(function (li) { voidRec(api.list(c, 'invoices').filter(function (x) { return x.id === li.id; })[0], q, now, 'Quote ' + q.qno + ' voided: ' + reason); });
      chk.purchases.forEach(function (lp) { voidRec(api.list(c, 'purchases').filter(function (x) { return x.id === lp.id; })[0], q, now, 'Quote ' + q.qno + ' voided: ' + reason); });
      q.prev_status = from; q.void_at = now; q.void_reason = reason; nInv = chk.invoices.length; nPo = chk.purchases.length;
    }
    /* dates follow set_quote_status */
    if (to === 'sent') { q.sent_at = stampDay(); } else if (to === 'draft') q.sent_at = null;
    if (to === 'won') { q.won_at = q.won_at || stampDay(); } else if (to === 'sent' || to === 'draft' || to === 'lost') q.won_at = null;
    if (to === 'lost') { q.lost_at = stampDay(); q.lost_reason = b.reason === undefined || b.reason === null ? null : str(b.reason, 'reason', 300, false); } else if (to === 'sent' || to === 'draft' || to === 'won') { q.lost_at = null; q.lost_reason = null; }
    if (to !== 'void') { q.void_at = null; q.void_reason = null; }
    q.status = to; q.updated_at = now; q.updated_by = u.id;
    api.audit(c, 'quote_status', 'quote', q.id, { from: from, to: to, reason: (typeof b.reason === 'string' && b.reason.trim()) || null, invoices_voided: nInv, purchase_orders_voided: nPo, qno: q.qno, customer: q.customer_name });
    return quoteOut(q, u);
  });
  function voidRec(rec, q, now, why) { if (rec) { rec.void_at = now; rec.void_reason = why; rec.voided_with_quote = q.id; rec.voided_at = now; rec.updated_at = api.stampNow(); } }

  route('POST', 'quotes/{id}/restore', function (c, p) {
    var u = api.needAdmin(c), q = mustQuote(c, p);
    api.checkKeys(c.body, ['expected_updated_at']);
    api.checkLock(q, c.body);
    var plan = SU.restoreQuotePlan(quoteLocal(q), invLocals(c), poLocals(c));
    if (!plan.ok) throw conflict(plan.error);
    var now = api.stampNow(), wasVoid = q.void_reason;
    function unvoid(rec) { if (rec) { rec.void_at = null; rec.void_reason = null; rec.voided_with_quote = null; rec.voided_at = null; rec.updated_at = api.stampNow(); } }
    if (plan.invoice) unvoid(api.list(c, 'invoices').filter(function (x) { return x.id === plan.invoice.id; })[0]);
    plan.purchases.forEach(function (lp) { unvoid(api.list(c, 'purchases').filter(function (x) { return x.id === lp.id; })[0]); });
    q.status = plan.status; q.prev_status = null; q.void_at = null; q.void_reason = null; q.updated_at = now; q.updated_by = u.id;
    api.audit(c, 'restore_quote', 'quote', q.id, { to: q.status, was_void_because: wasVoid, invoice_restored: plan.invoice ? 1 : 0, purchase_orders_restored: plan.purchases.length, qno: q.qno, customer: q.customer_name });
    return quoteOut(q, u);
  });

  /* ---- notes ---- */
  route('GET', 'quotes/{id}/notes', function (c, p) {
    needUser(c); var q = mustQuote(c, p);
    return api.list(c, 'notes').filter(function (n) { return n.quote_id === q.id && !n.void_at; }).map(function (n) { return { id: n.id, note: n.note, author_name: n.author_name, created_at: n.created_at, created_by: n.created_by }; });
  });
  route('POST', 'quotes/{id}/notes', function (c, p) {
    var u = needUser(c), q = mustQuote(c, p);
    api.checkKeys(c.body, ['note']);
    var text = str(c.body.note, 'note', 2000, true);
    var n = { id: api.nextId(c, 'notes'), quote_id: q.id, note: text, author_name: u.full_name, created_at: api.stampNow(), created_by: u.id, void_at: null };
    api.list(c, 'notes').push(n);
    return { _status: 201, body: { id: n.id, note: n.note, author_name: n.author_name, created_at: n.created_at, created_by: n.created_by } };
  });
  route('DELETE', 'quotes/{id}/notes/{noteId}', function (c, p) {
    var u = needUser(c), q = mustQuote(c, p);
    var n = api.list(c, 'notes').filter(function (x) { return x.quote_id === q.id && String(x.id) === p.noteId && !x.void_at; })[0];
    if (!n) throw notFound('No such note.');
    if (u.role === 'user' && n.created_by !== u.id) throw forbidden('You can remove only your own notes.');
    n.void_at = api.stampNow();
    return { _status: 204 };
  });

  /* ---- wizard drafts (private to the person) ---- */
  route('GET', 'drafts/{key}', function (c, p) {
    var u = needUser(c); var d = data(c).drafts[u.id + ':' + p.key]; if (!d) throw notFound(); return clone(d);
  });
  route('PUT', 'drafts/{key}', function (c, p) {
    var u = needUser(c);
    if (!/^(new|q\d+)$/.test(p.key)) throw bad('Bad draft key.');
    api.checkKeys(c.body, ['payload', 'expected_updated_at']);
    if (JSON.stringify(c.body.payload === undefined ? null : c.body.payload).length > 1048576) throw bad('The draft is too large.');
    data(c).drafts[u.id + ':' + p.key] = { payload: c.body.payload, updated_at: api.stampNow() };
    return { ok: true };
  });
  route('DELETE', 'drafts/{key}', function (c, p) { var u = needUser(c); delete data(c).drafts[u.id + ':' + p.key]; return { _status: 204 }; });

  api.provide('quoteLocal', quoteLocal); api.provide('quoteOut', quoteOut); api.provide('quoteSig', quoteSig); api.provide('findQuote', findQuote);
};
