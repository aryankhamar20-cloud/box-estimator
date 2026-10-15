'use strict';
/* export plugin (API_CONTRACT 3.13, built as api/routes/importexport.php + api/lib/Export.php):
 *   GET export/{entity}?format=csv|json&part=header|lines   admin / manager (users: admin only; prices: cost roles only)
 *        entity: customers quotes invoices purchase-orders brands products prices pricelists bom-templates activity users
 *   GET export/company   admin: {"data":{...},"meta":{...}}  one JSON document, meta.sha256 = SHA-256 of the exact bytes of the data object
 *   GET export/files     admin: the list of stored files (path, mime, size, sha256), never bytes
 * The mock follows the PHP: same columns and order, money with 2 places, UTF-8 BOM, CRLF lines, cells neutralised with js/safe.js (Safe.csvCell:
 * the same rule as Export::cell, tests/fixtures/csv-injection-cases.json holds the shared cases), cell cap 32000, file name <entity>_<code>_<date>.<ext>,
 * Content-Disposition attachment, nosniff, X-Export-Rows, an audit event `export`, and at most state.exportLimit (default 10) a minute per person
 * (429 + Retry-After). Cost columns exist only for cost roles. There is no import route (Phase 5). Writes nothing.
 * Tests may set  mock.state().exportLimit = 3 . */
var crypto = require('crypto');
var path = require('path');
var Safe = require(path.join(__dirname, '..', '..', 'js', 'safe.js'));

module.exports.register = function register(api) {
  var SU = api.lib.SalesUtils;
  var route = api.route, needMgr = api.needMgr, needAdmin = api.needAdmin, bad = api.bad, forbidden = api.forbidden, clone = api.clone;
  var MAX_CELL = 32000, MAX_ROWS = 200000;
  var ENTITIES = ['customers', 'quotes', 'invoices', 'purchase-orders', 'brands', 'products', 'prices', 'pricelists', 'bom-templates', 'activity', 'users'];
  var SCHEMA_VERSION = '20261016160000';

  /* ---------------- cells ---------------- */
  function plain(n) { var s = String(Math.round(n * 1e6) / 1e6); return s === '-0' ? '0' : s; }
  function typed(v, type) {
    if (v === null || v === undefined) return '';
    var n;
    switch (type) {
      case 'money': n = Number(v); return isFinite(n) ? n.toFixed(2) : String(v);
      case 'pct': case 'qty': n = Number(v); return isFinite(n) ? plain(n) : String(v);
      case 'int': n = Number(v); return isFinite(n) ? String(Math.trunc(n)) : String(v);
      case 'bool': return v === true || v === 'true' ? 'true' : (v === false || v === 'false' ? 'false' : String(v));
      case 'list': return Array.isArray(v) ? v.map(String).join('; ') : String(v);
      case 'json': return JSON.stringify(v);
      default: return typeof v === 'object' ? JSON.stringify(v) : String(v);
    }
  }
  function cell(v) {
    var s = String(v);
    var chars = Array.from(s);
    if (chars.length > MAX_CELL) s = chars.slice(0, MAX_CELL - 12).join('') + ' [truncated]';
    return Safe.csvCell(s.replace(/\u0000/g, ''));
  }
  function line(cells) { return cells.map(cell).join(',') + '\r\n'; }
  function dig(o, key) {
    var cur = o, parts = key.split('.');
    for (var i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined || typeof cur !== 'object' || !(parts[i] in cur)) return null;
      cur = cur[parts[i]];
    }
    return cur === undefined ? null : cur;
  }
  function pick(o, cols) { var r = {}; Object.keys(cols).forEach(function (k) { r[k] = o[k] === undefined ? null : o[k]; }); return r; }

  /* ---------------- the lists: column specs (name -> type), same order as Export::spec ---------------- */
  var STAMPS = { created_at: 'ts', updated_at: 'ts' };
  function cols(a, b) { return Object.assign({}, a, b || {}); }
  var C = {
    customers: cols({ id: 'int', name: 'text', firm: 'text', customer_type: 'text', industry: 'text', phone: 'text', phone2: 'text', email: 'text', website: 'text', address: 'text', city: 'text', state: 'text', pin: 'text',
      country: 'text', gstin: 'text', gst_type: 'text', pan: 'text', pay_terms: 'text', credit_limit: 'money', rating: 'text', priority: 'text', source: 'text', salesperson: 'text', tags: 'list', bank_name: 'text',
      bank_account: 'text', ifsc: 'text', notes: 'text', is_active: 'bool' }, STAMPS),
    quotes: cols({ id: 'int', qno: 'text', qno_manual: 'bool', revision: 'int', status: 'text', prev_status: 'text', title: 'text', customer_id: 'int', customer_name: 'text', customer_snapshot: 'jsononly', project: 'text',
      site: 'text', quote_date: 'date', terms: 'text', delivery: 'text', validity: 'text', note: 'text', pricelist_id: 'int', freight: 'money', other_charges: 'money', discount_type: 'text', discount_value: 'money',
      discount_base: 'text', gst_enabled: 'bool', gst_rate: 'pct', subtotal: 'money', discount_amount: 'money', taxable: 'money', gst_amount: 'money', grand_total: 'money', round_off: 'money', payable: 'money',
      saved_at: 'ts', priced_at: 'ts', sent_at: 'ts', won_at: 'ts', lost_at: 'ts', lost_reason: 'text', void_at: 'ts', void_reason: 'text' }, STAMPS),
    invoices: cols({ id: 'int', quote_id: 'int', qno: 'text', invoice_no: 'text', fy: 'text', seq: 'int', invoice_date: 'date', due_date: 'date', customer_id: 'int', customer_name: 'text', customer_snapshot: 'jsononly',
      title: 'text', subtotal: 'money', freight: 'money', other_charges: 'money', discount_amount: 'money', taxable: 'money', gst_rate: 'pct', gst_amount: 'money', grand_total: 'money', round_off: 'money', amount: 'money',
      paid_amount: 'money', balance: 'money', status: 'text', is_overdue: 'bool', overdue_days: 'int', note: 'text', void_at: 'ts', void_reason: 'text', voided_with_quote: 'int' }, STAMPS),
    'purchase-orders': cols({ id: 'int', quote_id: 'int', qno: 'text', po_no: 'text', fy: 'text', seq: 'int', po_date: 'date', status: 'text', customer_name: 'text', title: 'text', note: 'text', quote_changed: 'bool',
      quote_changed_at: 'ts', void_at: 'ts', void_reason: 'text', voided_with_quote: 'int' }, STAMPS),
    brands: cols({ id: 'int', code: 'text', name: 'text', category: 'text', note: 'text', is_active: 'bool', sort_order: 'int' }, STAMPS),
    products: cols({ id: 'int', code: 'text', name: 'text', category_id: 'int', category: 'text', spec: 'text', size: 'text', unit_id: 'int', unit: 'text', is_active: 'bool', sort_order: 'int' }, STAMPS),
    prices: { id: 'int', brand_id: 'int', brand: 'text', product_id: 'int', product: 'text', size: 'text', updated_at: 'ts' },
    pricelists: cols({ id: 'int', name: 'text', kind: 'text', category_id: 'int', category: 'text', brand_id: 'int', brand: 'text', valid_from: 'date', valid_to: 'date', notes: 'text', is_active: 'bool' }, STAMPS),
    'bom-templates': cols({ id: 'int', code: 'text', name: 'text', group_id: 'int', group: 'text', specs: 'text', tags: 'list', is_active: 'bool' }, STAMPS),
    activity: { id: 'int', at: 'ts', actor: 'text', username: 'text', source: 'text', action: 'text', entity: 'text', entity_id: 'text', detail: 'json' },
    users: { user_id: 'text', email: 'text', full_name: 'text', role: 'text', is_active: 'bool', created_at: 'ts', companies: 'list' }
  };
  var HEADER_EXTRA = {   /* [name, path, type] appended to the header part */
    quotes: [['cost_total', 'cost.cost_total', 'money'], ['default_markup_pct', 'cost.default_markup_pct', 'pct']],
    prices: [['unit_cost', 'cost.unit_cost', 'money']],
    pricelists: [['customer_ids', 'customer_ids', 'list']]
  };
  var LINES = {          /* [name, level, key, type] */
    quotes: { path: ['boms', 'items'], cols: [['qno', 0, 'qno', 'text'], ['quote_date', 0, 'quote_date', 'date'], ['status', 0, 'status', 'text'], ['bom_line', 1, 'line_no', 'int'], ['bom_name', 1, 'name', 'text'],
      ['bom_qty', 1, 'qty', 'int'], ['bom_unit_sell', 1, 'unit_sell', 'money'], ['bom_amount', 1, 'amount', 'money'], ['line_no', 2, 'line_no', 'int'], ['product_name', 2, 'product_name', 'text'],
      ['brand_name', 2, 'brand_name', 'text'], ['spec', 2, 'spec', 'text'], ['size', 2, 'size', 'text'], ['unit', 2, 'unit', 'text'], ['qty', 2, 'qty', 'qty'], ['unit_sell', 2, 'unit_sell', 'money'],
      ['amount', 2, 'amount', 'money'], ['price_missing', 2, 'price_missing', 'bool'], ['note', 2, 'note', 'text'], ['unit_cost', 2, 'cost.unit_cost', 'money'], ['markup_applied', 2, 'cost.markup_applied', 'pct'],
      ['cost', 2, 'cost.cost', 'money'], ['rate_source', 2, 'cost.rate_source', 'text']] },
    invoices: { path: ['payments'], cols: [['invoice_no', 0, 'invoice_no', 'text'], ['customer_name', 0, 'customer_name', 'text'], ['payment_id', 1, 'id', 'int'], ['paid_on', 1, 'paid_on', 'date'],
      ['amount', 1, 'amount', 'money'], ['mode', 1, 'mode', 'text'], ['reference', 1, 'reference', 'text'], ['note', 1, 'note', 'text'], ['reversal_of', 1, 'reversal_of', 'int']] },
    'purchase-orders': { path: ['items'], cols: [['po_no', 0, 'po_no', 'text'], ['qno', 0, 'qno', 'text'], ['line_no', 1, 'line_no', 'int'], ['product_name', 1, 'product_name', 'text'], ['brand_name', 1, 'brand_name', 'text'],
      ['spec', 1, 'spec', 'text'], ['size', 1, 'size', 'text'], ['unit', 1, 'unit', 'text'], ['qty', 1, 'qty', 'qty'], ['received_qty', 1, 'received_qty', 'qty'], ['vendor', 1, 'vendor', 'text'],
      ['po_note', 1, 'po_note', 'text'], ['note', 1, 'note', 'text'], ['unit_cost', 1, 'cost.unit_cost', 'money']] },
    pricelists: { needsCost: true, path: ['prices'], cols: [['pricelist', 0, 'name', 'text'], ['brand', 1, 'brand', 'text'], ['product', 1, 'product', 'text'], ['size', 1, 'size', 'text'], ['unit_cost', 1, 'cost.unit_cost', 'money']] },
    'bom-templates': { path: ['items'], cols: [['template', 0, 'name', 'text'], ['line_no', 1, 'line_no', 'int'], ['product', 1, 'product', 'text'], ['size', 1, 'size', 'text'], ['brand', 1, 'brand', 'text'],
      ['qty', 1, 'qty', 'qty'], ['note', 1, 'note', 'text'], ['rate_override', 1, 'cost.rate_override', 'money'], ['fixed_rate', 1, 'cost.fixed_rate', 'bool'], ['markup_pct', 1, 'cost.markup_pct', 'pct']] }
  };
  var COST_ONLY = { prices: true };

  function columns(entity, part, cost) {
    var out = [];
    if (part === 'lines') out = LINES[entity].cols.slice();
    else {
      Object.keys(C[entity]).forEach(function (k) { if (C[entity][k] !== 'jsononly') out.push([k, 0, k, C[entity][k]]); });
      (HEADER_EXTRA[entity] || []).forEach(function (x) { out.push([x[0], 0, x[1], x[2]]); });
    }
    return cost ? out : out.filter(function (c) { return c[2].indexOf('cost.') !== 0; });
  }

  /* ---------------- the rows, in the nested JSON shape of the PHP ---------------- */
  function byId(list, id) { return (list || []).filter(function (x) { return String(x.id) === String(id); })[0] || null; }
  function nameOf(list, id, field) { var r = byId(list, id); return r ? r[field === undefined ? 'name' : field] : null; }
  function qOut(q, cost) {
    var r = pick(q, C.quotes);
    r.customer_snapshot = q.customer_snapshot || {};
    if (cost) r.cost = q._c ? { cost_total: q._c.cost_total, default_markup_pct: q._c.default_markup_pct } : null;
    r.boms = (q.boms || []).map(function (b, bi) {
      var rb = { id: b.id, line_no: bi + 1, name: b.name, template_id: b.template_id === undefined ? null : b.template_id, template_name: b.template_name || '', qty: b.qty, specs: b.specs || '', unit_sell: b.unit_sell, amount: b.amount };
      if (cost) rb.cost = b._c ? { markup_pct: b._c.markup_pct === undefined ? null : b._c.markup_pct, markup_applied: b._c.markup_applied, unit_cost: b._c.unit_cost, cost: b._c.cost } : null;
      rb.items = (b.items || []).map(function (i, ii) {
        var ri = { id: i.id, line_no: ii + 1, product_id: i.product_id, brand_id: i.brand_id, product_name: i.product_name, brand_name: i.brand_name, spec: i.spec || '', size: i.size || '', unit: i.unit || '', qty: i.qty,
          unit_sell: i.unit_sell, amount: i.amount, price_missing: !!i.price_missing, note: i.note || '' };
        if (cost) ri.cost = i._c ? { unit_cost: i._c.unit_cost, markup_pct: i._c.markup_pct === undefined ? null : i._c.markup_pct, markup_applied: i._c.markup_applied, cost: i._c.cost, rate_source: i._c.rate_source } : null;
        return ri;
      });
      return rb;
    });
    return r;
  }
  function invOut(inv) {
    var l = api.get('invoiceLocal')(inv), t = inv.totals || {}, today = api.today();
    var r = pick(inv, C.invoices);
    Object.assign(r, { subtotal: t.subtotal, freight: t.freight, other_charges: t.other, discount_amount: t.discount, taxable: t.taxable, gst_rate: t.gstRate, gst_amount: t.gst,
      grand_total: t.taxable === undefined ? null : Math.round((t.taxable + t.gst) * 100) / 100, round_off: t.roundOff, paid_amount: SU.invoicePaid(l), balance: SU.invoiceBalance(l), status: SU.invoiceStatus(l),
      is_overdue: !!SU.isOverdue(l, today), overdue_days: 0, customer_snapshot: inv.customer_snapshot || {} });
    r.payments = (inv.payments || []).map(function (p) {
      return { id: p.id, paid_on: p.paid_on, amount: p.amount, mode: p.mode, reference: p.reference || '', note: p.note || '', reversal_of: p.reversal_of === undefined ? null : p.reversal_of, created_at: p.created_at };
    });
    return r;
  }
  function poOut(po, cost) {
    var pr = SU.purchaseProgress(api.get('poLocal')(po));
    var r = pick(po, C['purchase-orders']);
    r.status = pr.status === 'pending' && po.ordered ? 'ordered' : pr.status;
    r.items = (po.items || []).map(function (i) {
      var ri = { id: i.id, line_no: i.line_no, product_id: i.product_id, brand_id: i.brand_id, product_name: i.product_name, brand_name: i.brand_name, spec: i.spec || '', size: i.size || '', unit: i.unit || '',
        qty: i.qty, received_qty: i.received_qty, vendor: i.vendor || '', po_note: i.po_note || '', note: i.note || '' };
      if (cost) ri.cost = { unit_cost: i.unit_cost };
      return ri;
    });
    return r;
  }
  function rowsOf(entity, c, cost, names) {
    var d = api.data(c), id = api.cid(c);
    switch (entity) {
      case 'customers': return d.customers.map(function (x) { return pick(x, C.customers); });
      case 'quotes': return d.quotes.map(function (q) { return qOut(q, cost); });
      case 'invoices': return d.invoices.map(invOut);
      case 'purchase-orders': return d.purchases.map(function (p) { return poOut(p, cost); });
      case 'brands': return d.brands.map(function (x) { return pick(x, C.brands); });
      case 'products': return d.products.map(function (x) {
        var r = pick(x, C.products); delete r.category; delete r.unit;
        if (names) { r.category = nameOf(d['product-categories'], x.category_id); r.unit = nameOf(d.units, x.unit_id); }
        return r;
      });
      case 'prices': return d.prices.map(function (x, i) {
        var r = { id: i + 1, brand_id: x.brand_id, product_id: x.product_id, updated_at: x.updated_at };
        if (names) { r.brand = nameOf(d.brands, x.brand_id); r.product = nameOf(d.products, x.product_id); r.size = nameOf(d.products, x.product_id, 'size'); }
        r.cost = { unit_cost: x.unit_cost };
        return r;
      });
      case 'pricelists': return d.pricelists.map(function (x) {
        var r = pick(x, C.pricelists); delete r.category; delete r.brand;
        if (names) { r.category = nameOf(d['product-categories'], x.category_id); r.brand = nameOf(d.brands, x.brand_id); }
        r.prices = (x.prices || []).map(function (p) {
          var rp = { brand_id: p.brand_id, product_id: p.product_id, updated_at: p.updated_at || null };
          if (names) { rp.brand = nameOf(d.brands, p.brand_id); rp.product = nameOf(d.products, p.product_id); rp.size = nameOf(d.products, p.product_id, 'size'); }
          if (cost) rp.cost = { unit_cost: p.unit_cost };
          return rp;
        });
        r.customer_ids = (x.customer_ids || []).slice();
        return r;
      });
      case 'bom-templates': return d['bom-templates'].map(function (x) {
        var r = pick(x, C['bom-templates']); delete r.group; if (names) r.group = nameOf(d['bom-groups'], x.group_id);
        r.items = (x.items || []).map(function (i) {
          var ri = { id: i.id, line_no: i.line_no, product_id: i.product_id, brand_id: i.brand_id, qty: i.qty, note: i.note || '' };
          if (names) { ri.product = nameOf(d.products, i.product_id); ri.size = nameOf(d.products, i.product_id, 'size'); ri.brand = nameOf(d.brands, i.brand_id); }
          if (cost) ri.cost = { rate_override: i.rate_override === undefined ? null : i.rate_override, fixed_rate: !!i.fixed_rate, markup_pct: i.markup_pct === undefined ? null : i.markup_pct };
          return ri;
        });
        return r;
      });
      case 'activity': return api.state.audit.filter(function (a) { return a.company_id === id; }).map(function (a) {
        return { id: a.id, at: a.at, actor: a.actor, username: a.username, source: a.source, action: a.action, entity: a.entity, entity_id: a.entity_id === null ? '' : String(a.entity_id), detail: a.detail === null ? {} : a.detail };
      });
      case 'users': return api.state.users.filter(function (u) { return u.role === 'admin' || (u.companies || []).indexOf(id) >= 0; }).map(function (u) {
        return { user_id: u.id, email: u.email, full_name: u.full_name || '', role: u.role, is_active: u.is_active !== false, created_at: u.created_at || api.T0, companies: (u.companies || []).slice() };
      });
    }
    return [];
  }

  /* ---------------- plumbing ---------------- */
  function companyOf(c) { return api.state.companies.filter(function (x) { return x.id === api.cid(c); })[0]; }
  function companyCode(co) {
    var code = co.short_code || '';
    if (!/^[A-Za-z0-9-]{1,12}$/.test(code)) code = String(co.name || '').normalize('NFKD').replace(/[^\x20-\x7e]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20);
    return code || 'company-' + co.id;
  }
  function fileName(entity, code, ext) { return (entity + '_' + code + '_' + api.today() + '.' + ext).replace(/[^A-Za-z0-9._-]/g, '_'); }
  function throttle(c) {
    var st = api.state, limit = st.exportLimit || 10, now = Date.now();
    st.exportHits = st.exportHits || {};
    var hits = (st.exportHits[c.user.id] || []).filter(function (t) { return t > now - 60000; });
    if (hits.length >= limit) {
      var wait = Math.max(1, Math.ceil((hits[0] + 60000 - now) / 1000));
      throw new api.HttpErr(429, 'Too many exports. Try again in ' + wait + ' second' + (wait === 1 ? '' : 's') + '.', { _headers: { 'Retry-After': String(wait) } });
    }
    hits.push(now); st.exportHits[c.user.id] = hits;
  }
  function send(body, type, name, rows) {
    var buf = Buffer.from(body, 'utf8');
    return { _raw: { status: 200, body: buf, headers: { 'Content-Type': type, 'Content-Disposition': 'attachment; filename="' + name + '"', 'Content-Length': String(buf.length), 'X-Export-Rows': String(rows), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } } };
  }
  function stableUuid(seed) { var h = crypto.createHash('sha256').update(seed).digest('hex'); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-8' + h.slice(17, 20) + '-' + h.slice(20, 32); }
  function filesList(c) {
    var d = api.data(c), id = api.cid(c), out = [], ext = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
    if (d.logo) {
      out.push({ kind: 'logo', path: id + '/logo/' + stableUuid('logo' + id) + '.' + (ext[d.logo.mime] || 'png'), mime_type: d.logo.mime || null, size_bytes: d.logo.data ? d.logo.data.length : null,
        sha256: d.logo.data ? crypto.createHash('sha256').update(d.logo.data).digest('hex') : null, document_id: null, customer_id: null, doc_type: null, title: null, void_at: null, void_reason: null, created_at: null });
    }
    d.docs.forEach(function (x) {
      out.push({ kind: 'customer_document', path: id + '/customers/' + x.customer_id + '/' + stableUuid('doc' + id + ':' + x.id) + '.' + (ext[x.mime_type] || 'pdf'), mime_type: x.mime_type, size_bytes: x.size_bytes, sha256: x.sha256,
        document_id: x.id, customer_id: x.customer_id, doc_type: x.doc_type, title: x.title, void_at: x.void_at || null, void_reason: x.void_reason || null, created_at: x.created_at });
    });
    return out;
  }
  function noOptions(c, allowed) { Object.keys(c.q).forEach(function (k) { if (allowed.indexOf(k) < 0) throw bad('That option is not accepted here.'); }); }
  function jsonOut(v) { return JSON.stringify(v).replace(/</g, '\\u003c').replace(/&/g, '\\u0026'); }
  function nowZ() { return new Date().toISOString().replace(/\.\d+Z$/, 'Z'); }

  route('GET', 'export/company', function (c) {
    var u = needAdmin(c); noOptions(c, []); throttle(c);
    var d = api.data(c), co = companyOf(c), id = api.cid(c), s = clone(d.settings), sections = {};
    delete s.has_logo;
    sections.company = { id: id, name: co.name, short_code: co.short_code || '', is_active: co.is_active !== false };
    sections.settings = s;
    sections.cost_settings = { default_markup_pct: d.costSettings.default_markup_pct, updated_at: d.costSettings.cost_updated_at || null };
    sections.units = clone(d.units); sections.product_categories = clone(d['product-categories']); sections.bom_groups = clone(d['bom-groups']);
    sections.brands = rowsOf('brands', c, true, false); sections.products = rowsOf('products', c, true, false);
    sections.prices = rowsOf('prices', c, true, false);
    sections.bom_templates = rowsOf('bom-templates', c, true, false); sections.pricelists = rowsOf('pricelists', c, true, false);
    sections.customers = rowsOf('customers', c, true, false); sections.quotes = rowsOf('quotes', c, true, false);
    sections.quote_notes = (d.notes || []).map(function (n) { return { id: n.id, quote_id: n.quote_id, note: n.note, author_name: n.author_name, void_at: n.void_at || null, created_at: n.created_at }; });
    sections.invoices = rowsOf('invoices', c, true, false); sections.purchase_orders = rowsOf('purchase-orders', c, true, false);
    sections.activity = rowsOf('activity', c, true, false); sections.users = rowsOf('users', c, true, false); sections.files = filesList(c);
    var counts = {}, qc = {}, ic = {}, pc = {};
    ['units', 'product_categories', 'bom_groups', 'brands', 'products', 'prices', 'bom_templates', 'pricelists', 'customers', 'quotes', 'quote_notes', 'invoices', 'purchase_orders', 'activity', 'users', 'files']
      .forEach(function (k) { counts[k] = sections[k].length; });
    sections.quotes.forEach(function (q) { var m = /^(.+)-(\d+)$/.exec(q.qno || ''); if (m && q.qno_manual !== true) { var k = m[1].toUpperCase(); qc[k] = Math.max(qc[k] || 0, +m[2]); } });
    sections.invoices.forEach(function (i) { ic[i.fy] = Math.max(ic[i.fy] || 0, i.seq); });
    sections.purchase_orders.forEach(function (p) { pc[p.fy] = Math.max(pc[p.fy] || 0, p.seq); });
    var dataText = '{' + Object.keys(sections).map(function (k) { return JSON.stringify(k) + ':' + (Array.isArray(sections[k]) ? '[' + sections[k].map(jsonOut).join(',') + ']' : jsonOut(sections[k])); }).join(',') + '}';
    var meta = { app: 'box-estimator', kind: 'company-backup', format_version: 1, schema_version: SCHEMA_VERSION, company: { id: id, name: co.name, short_code: co.short_code || '' },
      created_at: nowZ(), created_by: u.full_name || u.email, counts: counts, derived_counters: { quote: qc, invoice: ic, po: pc },
      files: 'listed under data.files with path and sha256; the file bytes are NOT in this document', sha256: crypto.createHash('sha256').update(dataText, 'utf8').digest('hex'), sha256_of: 'data' };
    var rows = Object.keys(counts).reduce(function (a, k) { return a + counts[k]; }, 0);
    api.audit(c, 'export', 'company', '', { format: 'json', rows: rows, counts: counts });
    return send('{"data":' + dataText + ',"meta":' + jsonOut(meta) + '}', 'application/json; charset=utf-8', fileName('company-backup', companyCode(co), 'json'), rows);
  });

  route('GET', 'export/files', function (c) {
    needAdmin(c); noOptions(c, []); throttle(c);
    var co = companyOf(c), files = filesList(c);
    api.audit(c, 'export', 'files', '', { format: 'json', rows: files.length });
    return send(jsonOut({ kind: 'files-manifest', company: { id: co.id, name: co.name }, exported_at: nowZ(), files: files, count: files.length }), 'application/json; charset=utf-8', fileName('files', companyCode(co), 'json'), files.length);
  });

  route('GET', 'export/{entity}', function (c, p) {
    var u = needMgr(c);
    if (ENTITIES.indexOf(p.entity) < 0) throw bad('List is not one of the allowed values.');
    var entity = p.entity;
    if (entity === 'users') needAdmin(c);
    noOptions(c, ['format', 'part']);
    var format = c.q.format === undefined ? 'csv' : c.q.format;
    if (['csv', 'json'].indexOf(format) < 0) throw bad('Format is not one of the allowed values.');
    var part = c.q.part === undefined ? 'header' : c.q.part;
    if (['header', 'lines'].indexOf(part) < 0) throw bad('Part is not one of the allowed values.');
    if (part === 'lines' && (!LINES[entity] || format !== 'csv')) throw bad('Only a CSV of a list with lines has a lines part.');
    var cost = api.canCost(u);
    if ((COST_ONLY[entity] || (part === 'lines' && LINES[entity].needsCost)) && !cost) throw forbidden('You do not have access to cost prices.');
    throttle(c);
    var co = companyOf(c), rows = rowsOf(entity, c, cost, true);
    if (rows.length > MAX_ROWS) throw new api.HttpErr(413, 'This list is too long to export in one file. Ask your administrator for the database backup.');
    var body, count = 0, type, ext;
    if (format === 'csv') {
      var cs = columns(entity, part, cost);
      body = '\ufeff' + line(cs.map(function (x) { return x[0]; }));
      rows.forEach(function (r) {
        if (part === 'lines') {
          var chains = [[r]];
          LINES[entity].path.forEach(function (key) {
            var next = [];
            chains.forEach(function (ch) { (ch[ch.length - 1][key] || []).forEach(function (k) { next.push(ch.concat([k])); }); });
            chains = next;
          });
          chains.forEach(function (ch) { body += line(cs.map(function (x) { return typed(dig(ch[x[1]] || {}, x[2]), x[3]); })); count++; });
        } else { body += line(cs.map(function (x) { return typed(dig(r, x[2]), x[3]); })); count++; }
      });
      type = 'text/csv; charset=utf-8'; ext = 'csv';
    } else {
      count = rows.length;
      body = '{"entity":' + JSON.stringify(entity) + ',"company":' + JSON.stringify({ id: co.id, name: co.name }) + ',"exported_at":' + JSON.stringify(nowZ()) + ',"rows":[' + rows.map(jsonOut).join(',') + '],"count":' + count + '}';
      type = 'application/json; charset=utf-8'; ext = 'json';
    }
    api.audit(c, 'export', entity, '', { format: format, part: part, rows: count });
    return send(body, type, fileName(part === 'lines' ? entity + '-lines' : entity, companyCode(co), ext), count);
  });
};
