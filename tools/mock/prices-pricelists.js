'use strict';
/* prices-pricelists plugin: the price matrix, sell prices and pricelists.
 *   GET prices (cost roles) . PUT prices {cells:[{brand_id,product_id,unit_cost|null}]} (cost roles, <= 1000 cells, all or nothing)
 *   GET price-models (cost roles) . PUT products/{id}/price-rows {rows:[{brand_id,part_code,unit_cost|null}]} (cost roles, <= 200 rows, all or nothing)
 *   GET sell-prices[?pricelist_id=] (database computes cost x (1 + default markup), the pricelist first)
 *   GET pricelists . GET pricelists/{id} (prices for cost roles only) . POST pricelists (copy_from_matrix) . PATCH pricelists/{id} (lock)
 *   PUT pricelists/{id}/prices . PUT pricelists/{id}/assignments {customer_ids} . DELETE pricelists/{id} (409 when a quote used it)
 * The matrix is bucket.prices [{brand_id, product_id, unit_cost, updated_at}]; a pricelist keeps its cells in pricelist.prices (the quotes plugin reads
 * that array) and its customers in pricelist.customer_ids. Rules follow save_price_cells() / set_pricelist_customers() in db/migrations/20261016110000.
 * Provides the service sellPrices(c) to the other plugins (bootstrap, quotes).
 */
module.exports.register = function register(api) {
  var route = api.route,
      needUser = api.needUser,
      needMgr = api.needMgr,
      canCost = api.canCost,
      data = api.data,
      nextId = api.nextId,
      checkKeys = api.checkKeys,
      checkLock = api.checkLock,
      str = api.str,
      bad = api.bad,
      field = api.field,
      forbidden = api.forbidden,
      notFound = api.notFound,
      conflict = api.conflict,
      stampNow = api.stampNow,
      clone = api.clone;
  var round2 = api.round2;

  function byId(list, id) { return list.filter(function (x) { return String(x.id) === String(id); })[0] || null; }
  function needCost(c) { var u = needMgr(c); if (!canCost(u)) throw forbidden('Only an admin or manager can do this.'); return u; }
  function posId(v, name) {
    var n = typeof v === 'string' && /^[1-9]\d{0,17}$/.test(v) ? Number(v) : v;
    if (typeof n !== 'number' || !isFinite(n) || n < 1 || Math.floor(n) !== n) throw bad(name + ' must be an id.', field(name, 'Not a valid id.'));
    return n;
  }
  function money(v, name) {
    if (typeof v === 'string' && /^\d{1,9}(\.\d{1,2})?$/.test(v.trim())) v = Number(v);
    if (typeof v !== 'number' || !isFinite(v) || v < 0 || v >= 1e9 || Math.abs(Math.round(v * 100) - v * 100) > 1e-6) throw bad('The price must be a number from 0 to 999,999,999.99 with at most 2 decimals.', field(name, '0 to 999,999,999.99, at most 2 decimals.'));
    return round2(v);
  }

  function sellPrices(c, pricelistId) {
    var d = data(c), mk = d.costSettings.default_markup_pct, rows = {};
    d.prices.forEach(function (p) { rows[p.brand_id + '_' + p.product_id] = p; });
    var pl = pricelistId ? byId(d.pricelists, pricelistId) : null;
    if (pl && Array.isArray(pl.prices)) pl.prices.forEach(function (p) { rows[p.brand_id + '_' + p.product_id] = p; });
    return Object.keys(rows).map(function (k) { var p = rows[k]; return { brand_id: p.brand_id, product_id: p.product_id, sell_rate: round2(p.unit_cost * (1 + mk / 100)) }; })
      .sort(function (a, b) { return (a.brand_id - b.brand_id) || (a.product_id - b.product_id); });
  }
  api.provide('sellPrices', sellPrices);
  api.seedCompany(function (bucket, company, state, isNew) {
    var T0 = api.T0;
    bucket.prices = isNew ? [] : [{ brand_id: 1, product_id: 1, unit_cost: 210, updated_at: T0 }, { brand_id: 1, product_id: 2, unit_cost: 940, updated_at: T0 }, { brand_id: 2, product_id: 3, unit_cost: 38.5, updated_at: T0 }];
    bucket.pricelists = [];
    bucket.priceModels = [];          /* [{id, brand_id, product_id, part_code, unit_cost, is_active}] */
  });

  /* ---- the matrix ---- */
  route('GET', 'prices', function (c) {
    needCost(c);
    return data(c).prices.slice().sort(function (a, b) { return (a.product_id - b.product_id) || (a.brand_id - b.brand_id); })
      .map(function (p) { return { brand_id: p.brand_id, product_id: p.product_id, unit_cost: p.unit_cost, updated_at: p.updated_at, part_code: p.part_code || '' }; });
  });
  route('GET', 'sell-prices', function (c) {
    needUser(c);
    var id = null;
    if (c.q.pricelist_id !== undefined && c.q.pricelist_id !== '') id = posId(c.q.pricelist_id, 'pricelist_id');
    return sellPrices(c, id);
  });

  /* validate a list of cells against this company, then apply it all or not at all. target = array of {brand_id, product_id, unit_cost, updated_at} */
  function applyCells(c, body, target, afterFirst) {
    checkKeys(body, ['cells']);
    if (!Array.isArray(body.cells) || body.cells.length > 1000) throw bad('Send a list of at most 1000 price cells.', field('cells', 'A list of at most 1000 cells.'));
    var seen = {}, plan = [], d = data(c);
    body.cells.forEach(function (cell, i) {
      if (!api.isObj(cell)) throw bad('Each cell must be an object.');
      checkKeys(cell, ['brand_id', 'product_id', 'unit_cost']);
      var b = posId(cell.brand_id, 'cells[' + i + '].brand_id'), p = posId(cell.product_id, 'cells[' + i + '].product_id'), k = b + ':' + p;
      if (seen[k]) throw bad('The same brand and product appear twice in the list.');
      seen[k] = 1;
      if (!byId(d.brands, b) || !byId(d.products, p)) throw conflict('A brand or product in the list does not exist.', 'unknown');
      plan.push({ b: b, p: p, v: cell.unit_cost === null || cell.unit_cost === undefined ? null : money(cell.unit_cost, 'cells[' + i + '].unit_cost') });
    });
    if (afterFirst) afterFirst();
    var saved = 0, cleared = 0, now = stampNow();
    plan.forEach(function (x) {
      var i = target.findIndex(function (r) { return r.brand_id === x.b && r.product_id === x.p; });
      if (target === d.prices) api.get('priceHistoryAdd')(c, x.b, x.p, i >= 0 ? target[i].unit_cost : null, x.v);      /* the database does this by a trigger */
      if (x.v === null) { if (i >= 0) { target.splice(i, 1); cleared++; } return; }
      if (i >= 0) { if (target[i].unit_cost !== x.v) { target[i].unit_cost = x.v; target[i].updated_at = now; } }
      else target.push({ brand_id: x.b, product_id: x.p, unit_cost: x.v, updated_at: now });
      saved++;
    });
    return { saved: saved, cleared: cleared };
  }
  route('PUT', 'prices', function (c) {
    needCost(c);
    var out = applyCells(c, c.body, data(c).prices);
    api.audit(c, 'update_prices', 'prices', '', { set: out.saved, cleared: out.cleared });
    return out;
  });

  /* ---- model-wise prices (rules of save_product_rows() in db/migrations/20261208100000) ---- */
  route('GET', 'price-models', function (c) {
    needCost(c);
    return data(c).priceModels.filter(function (m) { return m.is_active; }).sort(function (a, b) { return a.id - b.id; })
      .map(function (m) { return { brand_id: m.brand_id, product_id: m.product_id, part_code: m.part_code, unit_cost: m.unit_cost }; });
  });
  function partCode(v, name) {
    if (v === null || v === undefined) return '';
    if (typeof v !== 'string') throw bad('Part code must be text', field(name, 'Text.'));
    var s = v.trim();
    if (s.length > 80 || /[<>"\x00-\x1F\x7F]/.test(s)) throw bad('A part code can have at most 80 characters and no < > or " characters.', field(name, 'At most 80 characters, no < > "'));
    return s;
  }
  route('PUT', 'products/{id}/price-rows', function (c, params) {
    needCost(c); checkKeys(c.body, ['rows']);
    var d = data(c), rows = c.body.rows;
    if (!Array.isArray(rows) || rows.length > 200) throw bad('Send a list of at most 200 price rows.', field('rows', 'A list of at most 200 rows.'));
    var pid = posId(params.id, 'product');
    if (!byId(d.products, pid)) throw notFound('That product does not exist.');
    var first = {}, codes = {}, mains = [], models = [];
    rows.forEach(function (row, i) {
      if (!api.isObj(row)) throw bad('Each price row must be an object');
      checkKeys(row, ['brand_id', 'part_code', 'unit_cost']);
      var b = posId(row.brand_id, 'rows[' + i + '].brand_id'), code = partCode(row.part_code, 'rows[' + i + '].part_code');
      var v = row.unit_cost === null || row.unit_cost === undefined ? null : money(row.unit_cost, 'rows[' + i + '].unit_cost');
      if (!byId(d.brands, b)) throw conflict('A brand in the list does not exist.', 'unknown');
      var key = b + ':' + code.toLowerCase();
      if (code) { if (codes[key]) throw bad('The same part code appears twice for one brand.'); codes[key] = 1; }
      if (!first[b]) { first[b] = { priced: v !== null }; mains.push({ b: b, code: code, v: v }); return; }
      if (!first[b].priced) throw bad('Give the first row of a brand a price before you add more part codes for it.');
      if (!code) throw bad('Enter a part code on every extra row of a brand.');
      if (v === null) throw bad('Enter a price on every extra row of a brand.');
      models.push({ b: b, code: code, v: v });
    });
    var saved = 0, cleared = 0, now = stampNow();
    mains.forEach(function (x) {
      var i = d.prices.findIndex(function (r) { return r.brand_id === x.b && r.product_id === pid; });
      api.get('priceHistoryAdd')(c, x.b, pid, i >= 0 ? d.prices[i].unit_cost : null, x.v);
      if (x.v === null) { if (i >= 0) { d.prices.splice(i, 1); cleared++; } return; }
      if (i < 0) d.prices.push({ brand_id: x.b, product_id: pid, unit_cost: x.v, part_code: x.code, updated_at: now });
      else if (d.prices[i].unit_cost !== x.v || (d.prices[i].part_code || '') !== x.code) { d.prices[i].unit_cost = x.v; d.prices[i].part_code = x.code; d.prices[i].updated_at = now; }
      saved++;
    });
    d.priceModels.forEach(function (m) { if (m.product_id === pid && first[m.brand_id]) m.is_active = false; });          /* the ones sent again come back below */
    models.forEach(function (x) {
      var m = d.priceModels.filter(function (r) { return r.product_id === pid && r.brand_id === x.b && r.part_code.toLowerCase() === x.code.toLowerCase(); })[0];
      if (!m) d.priceModels.push(m = { id: nextId(c, 'priceModels'), brand_id: x.b, product_id: pid });
      m.part_code = x.code; m.unit_cost = x.v; m.is_active = true;
    });
    var out = { saved: saved, cleared: cleared, models: models.length };
    api.audit(c, 'update_prices', 'products', pid, out);
    return out;
  });

  /* ---- pricelists ---- */
  var PL_KEYS = ['name', 'kind', 'category_id', 'brand_id', 'valid_from', 'valid_to', 'notes', 'is_active'];
  function date(v, name) {
    if (v === null) return null;
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(Date.parse(v + 'T00:00:00Z'))) throw bad(name + ' is not a date.', field(name, 'Use YYYY-MM-DD.'));
    return v;
  }
  function header(c, b, self) {
    var d = data(c), out = {};
    if (b.name !== undefined || !self) {
      out.name = str(b.name, 'name', 160, true);
      if (/[<>"]/.test(out.name)) throw bad('name has characters that are not allowed.', field('name', 'Not allowed: < > "'));
      if (d.pricelists.some(function (x) { return x !== self && x.name.toLowerCase() === out.name.toLowerCase(); })) throw conflict('A pricelist with this name exists.', 'exists');
    }
    if (b.kind !== undefined) out.kind = str(b.kind, 'kind', 40, true);
    if (b.category_id !== undefined) { out.category_id = b.category_id === null ? null : posId(b.category_id, 'category_id'); if (out.category_id !== null && !byId(d['product-categories'], out.category_id)) throw bad('No such category.', field('category_id', 'No such category.')); }
    if (b.brand_id !== undefined) { out.brand_id = b.brand_id === null ? null : posId(b.brand_id, 'brand_id'); if (out.brand_id !== null && !byId(d.brands, out.brand_id)) throw bad('No such brand.', field('brand_id', 'No such brand.')); }
    if (b.valid_from !== undefined) out.valid_from = date(b.valid_from, 'valid_from');
    if (b.valid_to !== undefined) out.valid_to = date(b.valid_to, 'valid_to');
    if (b.notes !== undefined) out.notes = str(b.notes, 'notes', 600, false);
    if (b.is_active !== undefined) { if (typeof b.is_active !== 'boolean') throw bad('is_active must be true or false.'); out.is_active = b.is_active; }
    var from = out.valid_from !== undefined ? out.valid_from : (self ? self.valid_from : null), to = out.valid_to !== undefined ? out.valid_to : (self ? self.valid_to : null);
    if (from && to && to < from) throw bad('Valid to cannot be before valid from.', field('valid_to', 'Before valid from.'));
    return out;
  }
  function headerOut(c, u, pl) {
    var o = { id: pl.id, name: pl.name, kind: pl.kind, category_id: pl.category_id, brand_id: pl.brand_id, valid_from: pl.valid_from, valid_to: pl.valid_to, notes: pl.notes,
      is_active: pl.is_active, created_at: pl.created_at, updated_at: pl.updated_at, customer_ids: pl.customer_ids.slice() };
    if (canCost(u)) o.price_count = (pl.prices || []).length;          /* a count of cost cells is cost-side information: not sent to role user */
    return o;
  }
  function headers(c, u) { return data(c).pricelists.slice().sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; }).map(function (pl) { return headerOut(c, u, pl); }); }
  api.provide('pricelistHeaders', headers);                 /* bootstrap uses it: headers + customer_ids, never the cost cells */
  route('GET', 'pricelists', function (c) { return headers(c, needUser(c)); });
  route('GET', 'pricelists/{id}', function (c, p) {
    var u = needUser(c), pl = byId(data(c).pricelists, p.id); if (!pl) throw notFound('No such pricelist.');
    var o = headerOut(c, u, pl);
    if (canCost(u)) o.prices = clone(pl.prices.slice().sort(function (a, b) { return (a.product_id - b.product_id) || (a.brand_id - b.brand_id); })).map(function (x) { return { brand_id: x.brand_id, product_id: x.product_id, unit_cost: x.unit_cost }; });
    return o;
  });
  route('POST', 'pricelists', function (c) {
    var u = needMgr(c); checkKeys(c.body, PL_KEYS.concat(['copy_from_matrix']));
    var copy = false;
    if (c.body.copy_from_matrix !== undefined) { if (typeof c.body.copy_from_matrix !== 'boolean') throw bad('copy_from_matrix must be true or false.'); copy = c.body.copy_from_matrix; }
    if (copy && !canCost(u)) throw forbidden('Only an admin or manager can do this.');
    var h = header(c, c.body, null), now = stampNow();
    var pl = Object.assign({ id: nextId(c, 'pricelists'), kind: 'Standard', category_id: null, brand_id: null, valid_from: null, valid_to: null, notes: '', is_active: true }, h,
      { created_at: now, updated_at: now, customer_ids: [], prices: copy ? data(c).prices.map(function (x) { return { brand_id: x.brand_id, product_id: x.product_id, unit_cost: x.unit_cost, updated_at: now }; }) : [] });
    data(c).pricelists.push(pl);
    api.audit(c, 'create', 'pricelists', pl.id, { name: pl.name, copied: copy });
    return { _status: 201, body: headerOut(c, u, pl) };
  });
  route('PATCH', 'pricelists/{id}', function (c, p) {
    var u = needMgr(c); checkKeys(c.body, ['expected_updated_at'].concat(PL_KEYS));
    var pl = byId(data(c).pricelists, p.id); if (!pl) throw notFound('No such pricelist.');
    checkLock(pl, c.body);
    if (Object.keys(c.body).length < 2) throw bad('Nothing to update');
    Object.assign(pl, header(c, c.body, pl)); pl.updated_at = stampNow();
    api.audit(c, 'update', 'pricelists', pl.id);
    return headerOut(c, u, pl);
  });
  route('PUT', 'pricelists/{id}/prices', function (c, p) {
    needCost(c);
    var pl = byId(data(c).pricelists, p.id); if (!pl) throw notFound('That pricelist does not exist.');
    var out = applyCells(c, c.body, pl.prices);
    api.audit(c, 'update_prices', 'pricelists', pl.id, { set: out.saved, cleared: out.cleared });
    return out;
  });
  route('PUT', 'pricelists/{id}/assignments', function (c, p) {
    needMgr(c); checkKeys(c.body, ['customer_ids']);
    var pl = byId(data(c).pricelists, p.id); if (!pl) throw notFound('That pricelist does not exist.');
    if (!Array.isArray(c.body.customer_ids) || c.body.customer_ids.length > 1000) throw bad('Send a list of at most 1000 customers.', field('customer_ids', 'A list of at most 1000.'));
    var ids = [];
    c.body.customer_ids.forEach(function (v) { var n = posId(v, 'customer_ids'); if (ids.indexOf(n) < 0) ids.push(n); });
    if (ids.some(function (id) { return !byId(api.list(c, 'customers'), id); })) throw bad('One of those customers does not exist.', field('customer_ids', 'Unknown customer.'));
    data(c).pricelists.forEach(function (o) { if (o !== pl) o.customer_ids = o.customer_ids.filter(function (id) { return ids.indexOf(id) < 0; }); });     /* a customer moves off any other list */
    pl.customer_ids = ids.sort(function (a, b) { return a - b; });
    api.audit(c, 'assign_pricelist', 'pricelists', pl.id, { customers: ids.length });
    return { customer_ids: pl.customer_ids.slice() };
  });
  route('DELETE', 'pricelists/{id}', function (c, p) {
    needMgr(c);
    var list = data(c).pricelists, pl = byId(list, p.id); if (!pl) throw notFound('No such pricelist.');
    if (api.list(c, 'quotes').some(function (q) { return q.pricelist_id === pl.id; })) throw conflict('Quotes were made with this pricelist. Deactivate it instead of deleting it.', 'in_use');
    list.splice(list.indexOf(pl), 1); api.audit(c, 'delete', 'pricelists', pl.id);
    return { _status: 204 };
  });
};
