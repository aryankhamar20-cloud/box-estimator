'use strict';
/* masters plugin: units, product-categories, bom-groups, brands, products (list / create / patch with the lock / delete).
 * Per company: bucket.units, ['product-categories'], ['bom-groups'], brands, products.
 *
 * Rules copied from db/migrations/20261016110000_estimator_masters.sql (the real thing is the reference, this is its stand-in):
 *   - names are unique per company, case-insensitive (products: name + size), no < > " in a name
 *   - delete = delete_master(): a record that a quote, a template line or any other record uses is refused with 409
 *       "It is used in N quote(s), M template line(s) and K other record(s). Deactivate it instead of deleting it."  (code in_use)
 *     an UNUSED brand/product is deleted together with its own price rows (matrix and pricelists), nothing else
 *   - PATCH needs expected_updated_at (409 code stale when it differs), POST/PATCH refuse unknown keys
 *   - a product's category_id / unit_id must exist in this company (400)
 * The usage counting reads the other plugins' data defensively (quotes, product orders may be absent): api.list never throws.
 */
module.exports.register = function register(api) {
  var route = api.route,
      needUser = api.needUser,
      needMgr = api.needMgr,
      data = api.data,
      nextId = api.nextId,
      checkKeys = api.checkKeys,
      checkLock = api.checkLock,
      str = api.str,
      bad = api.bad,
      field = api.field,
      notFound = api.notFound,
      conflict = api.conflict,
      stampNow = api.stampNow,
      clone = api.clone;

  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60); }
  function noMarkup(v, name) { if (/[<>"]/.test(v)) throw bad(name + ' has characters that are not allowed.', field(name, 'Not allowed: < > "')); return v; }
  function order(rows) { return rows.slice().sort(function (a, b) { return (a.sort_order - b.sort_order) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) || (a.id - b.id); }); }
  function byId(list, id) { return list.filter(function (x) { return String(x.id) === String(id); })[0] || null; }
  function intId(v, name) {
    if (v === null || v === undefined || v === '') return null;
    var n = typeof v === 'string' && /^[1-9]\d{0,17}$/.test(v) ? Number(v) : v;
    if (typeof n !== 'number' || !isFinite(n) || n < 1 || Math.floor(n) !== n) throw bad(name + ' must be an id.', field(name, 'Not a valid id.'));
    return n;
  }
  function sortOrder(v) {
    if (v === undefined) return 0;
    if (typeof v !== 'number' || !isFinite(v) || v < 0 || v > 9999 || Math.floor(v) !== v) throw bad('Order must be a whole number from 0 to 9999.', field('sort_order', '0-9999.'));
    return v;
  }
  function bool(v, name) { if (typeof v !== 'boolean') throw bad(name + ' must be true or false.', field(name, 'true or false.')); return v; }

  /* ---- usage (what delete_master() counts) ---- */
  function usage(c, kind, id) {
    var d = data(c), u = { quotes: 0, templates: 0, prices: 0, other: 0 };
    var quotes = api.list(c, 'quotes'), tpls = api.list(c, 'bom-templates'), pos = api.list(c, 'purchases');
    function inQuotes(key) { return quotes.filter(function (q) { return (q.boms || []).some(function (b) { return (b.items || []).some(function (i) { return i[key] === id; }); }); }).length; }
    function inTemplates(key) { var n = 0; tpls.forEach(function (t) { (t.items || []).forEach(function (i) { if (i[key] === id) n++; }); }); return n; }
    function inPos(key) { var n = 0; pos.forEach(function (p) { (p.items || []).forEach(function (i) { if (i[key] === id) n++; }); }); return n; }
    if (kind === 'brand') {
      u.quotes = inQuotes('brand_id'); u.templates = inTemplates('brand_id'); u.prices = d.prices.filter(function (p) { return p.brand_id === id; }).length;
      u.other = inPos('brand_id') + api.list(c, 'pricelists').filter(function (p) { return p.brand_id === id; }).length;
    } else if (kind === 'product') {
      u.quotes = inQuotes('product_id'); u.templates = inTemplates('product_id'); u.prices = d.prices.filter(function (p) { return p.product_id === id; }).length; u.other = inPos('product_id');
    } else if (kind === 'unit') u.other = d.products.filter(function (p) { return p.unit_id === id; }).length;
    else if (kind === 'category') u.other = d.products.filter(function (p) { return p.category_id === id; }).length + api.list(c, 'pricelists').filter(function (p) { return p.category_id === id; }).length;
    else if (kind === 'bom_group') u.other = tpls.filter(function (t) { return t.group_id === id; }).length;
    return u;
  }
  function refuseIfUsed(c, kind, id) {
    var u = usage(c, kind, id);
    if (u.quotes > 0 || u.templates > 0 || u.other > 0) {
      throw conflict('It is used in ' + u.quotes + ' quote(s), ' + u.templates + ' template line(s) and ' + u.other + ' other record(s). Deactivate it instead of deleting it.', 'in_use');
    }
  }
  api.provide('masterUsage', usage);

  api.seedCompany(function (bucket, company, state, isNew) {
    var T0 = api.T0;
    function row(name, n) { return { id: n, name: name, sort_order: n, updated_at: T0 }; }
    bucket.units = isNew ? [] : [row('Nos', 1), row('Mtr', 2)];
    bucket['product-categories'] = isNew ? [] : [row('AC', 1), row('DC', 2)];
    bucket['bom-groups'] = isNew ? [] : [row('DCDB', 1)];
    bucket.brands = isNew ? [] : [{ id: 1, code: 'havells', name: 'Havells', category: 'Primary', note: '', is_active: true, sort_order: 1, updated_at: T0 }, { id: 2, code: 'polycab', name: 'Polycab', category: 'Primary', note: '', is_active: true, sort_order: 2, updated_at: T0 }];
    bucket.products = isNew ? [] : [
      { id: 1, code: 'mcb-2p-32a', name: 'MCB 2P 32A', category_id: 1, spec: '2 pole', size: '', unit_id: 1, is_active: true, sort_order: 1, updated_at: T0 },
      { id: 2, code: 'spd-dc', name: 'SPD DC 1000V', category_id: 2, spec: '', size: '', unit_id: 1, is_active: true, sort_order: 2, updated_at: T0 },
      { id: 3, code: 'cable-4sq', name: 'Cable 4 sq mm', category_id: 2, spec: '', size: '4', unit_id: 2, is_active: true, sort_order: 3, updated_at: T0 }];
  });

  /* ---- the three simple lists ---- */
  var LISTS = { units: { kind: 'unit', label: 'Unit', max: 20 }, 'product-categories': { kind: 'category', label: 'Category', max: 80 }, 'bom-groups': { kind: 'bom_group', label: 'BOM group', max: 80 } };
  Object.keys(LISTS).forEach(function (name) {
    var def = LISTS[name];
    function clean(c, v, except) {
      var nm = noMarkup(str(v, 'name', def.max, true), 'name');
      if (data(c)[name].some(function (x) { return x !== except && x.name.toLowerCase() === nm.toLowerCase(); })) throw conflict('"' + nm + '" exists already.', 'exists');
      return nm;
    }
    route('GET', name, function (c) { needUser(c); return clone(order(data(c)[name])); });
    route('POST', name, function (c) {
      needMgr(c); checkKeys(c.body, ['name', 'sort_order']);
      var r = { id: nextId(c, name), name: clean(c, c.body.name, null), sort_order: sortOrder(c.body.sort_order), updated_at: stampNow() };
      data(c)[name].push(r); return { _status: 201, body: clone(r) };
    });
    route('PATCH', name + '/{id}', function (c, p) {
      needMgr(c); checkKeys(c.body, ['expected_updated_at', 'name', 'sort_order']);
      var r = byId(data(c)[name], p.id); if (!r) throw notFound();
      checkLock(r, c.body);
      if (c.body.name === undefined && c.body.sort_order === undefined) throw bad('Nothing to update');
      if (c.body.name !== undefined) r.name = clean(c, c.body.name, r);
      if (c.body.sort_order !== undefined) r.sort_order = sortOrder(c.body.sort_order);
      r.updated_at = stampNow(); return clone(r);
    });
    route('DELETE', name + '/{id}', function (c, p) {
      needMgr(c);
      var list = data(c)[name], r = byId(list, p.id); if (!r) throw notFound();
      refuseIfUsed(c, def.kind, r.id);
      list.splice(list.indexOf(r), 1); api.audit(c, 'delete', name, r.id); return { _status: 204 };
    });
  });

  /* ---- brands / products ---- */
  /* "frequent price" travels to cost roles only (api/routes/masters.php) */
  function productsOut(list, u) { list.forEach(function (p) { if (api.canCost(u)) { p.price_volatile = p.price_volatile === true; p.volatile_brand_ids = Array.isArray(p.volatile_brand_ids) ? p.volatile_brand_ids : []; } else { delete p.price_volatile; delete p.volatile_brand_ids; } }); return list; }
  function idList(v) { if (!Array.isArray(v) || v.length > 200 || v.some(function (x) { return !(Number.isInteger(x) && x > 0); })) throw bad('Frequent price brands must be a list of ids'); return v.slice(); }
  api.provide('productsOut', productsOut);
  function dropPrices(c, key, id) {
    var d = data(c);
    d.prices = d.prices.filter(function (p) { return p[key] !== id; });
    d.priceModels = d.priceModels.filter(function (p) { return p[key] !== id; });          /* the database cascades */
    api.list(c, 'pricelists').forEach(function (pl) { if (Array.isArray(pl.prices)) pl.prices = pl.prices.filter(function (p) { return p[key] !== id; }); });
  }
  function crud(name, kind, allowed, build, key) {
    route('GET', name, function (c) { var u = needUser(c), list = clone(order(data(c)[name])); return name === 'products' ? productsOut(list, u) : list; });
    route('POST', name, function (c) {
      needMgr(c); checkKeys(c.body, allowed);
      var r = Object.assign({ id: nextId(c, name) }, build(c, c.body, null));
      r.is_active = c.body.is_active === undefined ? true : bool(c.body.is_active, 'is_active'); r.sort_order = sortOrder(c.body.sort_order); r.updated_at = stampNow();
      if (name === 'products') { r.price_volatile = c.body.price_volatile === undefined ? false : bool(c.body.price_volatile, 'price_volatile'); r.volatile_brand_ids = c.body.volatile_brand_ids === undefined ? [] : idList(c.body.volatile_brand_ids); }
      data(c)[name].push(r); api.audit(c, 'create', name, r.id, { name: r.name }); return { _status: 201, body: clone(r) };
    });
    route('PATCH', name + '/{id}', function (c, p) {
      needMgr(c); checkKeys(c.body, ['expected_updated_at'].concat(allowed));
      var r = byId(data(c)[name], p.id); if (!r) throw notFound();
      checkLock(r, c.body);
      if (Object.keys(c.body).length < 2) throw bad('Nothing to update');
      var patch = build(c, Object.assign({}, r, c.body), r);
      Object.keys(patch).forEach(function (k) { r[k] = patch[k]; });
      if (c.body.is_active !== undefined) r.is_active = bool(c.body.is_active, 'is_active');
      if (c.body.sort_order !== undefined) r.sort_order = sortOrder(c.body.sort_order);
      if (c.body.price_volatile !== undefined) r.price_volatile = bool(c.body.price_volatile, 'price_volatile');
      if (c.body.volatile_brand_ids !== undefined) r.volatile_brand_ids = idList(c.body.volatile_brand_ids);
      r.updated_at = stampNow(); api.audit(c, 'update', name, r.id); return clone(r);
    });
    route('DELETE', name + '/{id}', function (c, p) {
      needMgr(c);
      var list = data(c)[name], r = byId(list, p.id); if (!r) throw notFound();
      refuseIfUsed(c, kind, r.id);
      dropPrices(c, key, r.id);
      list.splice(list.indexOf(r), 1); api.audit(c, 'delete', name, r.id); return { _status: 204 };
    });
  }
  function code(v) {
    var s = str(v, 'code', 60, false);
    if (s && !/^[A-Za-z0-9_.-]{1,60}$/.test(s)) throw bad('Code: letters, digits and . _ - only.', field('code', 'Letters, digits and . _ - only.'));
    return s || null;
  }
  crud('brands', 'brand', ['name', 'code', 'category', 'note', 'is_active', 'sort_order'], function (c, b, self) {
    var nm = noMarkup(str(b.name, 'name', 120, true), 'name');
    if (data(c).brands.some(function (x) { return x !== self && x.name.toLowerCase() === nm.toLowerCase(); })) throw conflict('A brand with this name exists.', 'exists');
    var cd = b.code === undefined || b.code === null ? (self ? self.code : null) : code(b.code);
    if (cd && data(c).brands.some(function (x) { return x !== self && x.code === cd; })) throw conflict('A brand with this code exists.', 'exists');
    return { name: nm, code: cd || slug(nm) || null, category: str(b.category, 'category', 40, false), note: str(b.note, 'note', 300, false) };
  }, 'brand_id');
  crud('products', 'product', ['name', 'code', 'category_id', 'unit_id', 'spec', 'size', 'is_active', 'sort_order', 'price_volatile', 'volatile_brand_ids'], function (c, b, self) {
    var nm = noMarkup(str(b.name, 'name', 160, true), 'name'), size = str(b.size, 'size', 100, false);
    if (data(c).products.some(function (x) { return x !== self && x.name.toLowerCase() === nm.toLowerCase() && String(x.size).toLowerCase() === size.toLowerCase(); })) throw conflict('A product with this name and size exists.', 'exists');
    var cat = intId(b.category_id, 'category_id'), unit = intId(b.unit_id, 'unit_id');
    if (cat !== null && !byId(data(c)['product-categories'], cat)) throw bad('No such category.', field('category_id', 'No such category.'));
    if (unit !== null && !byId(data(c).units, unit)) throw bad('No such unit.', field('unit_id', 'No such unit.'));
    var cd = b.code === undefined || b.code === null ? (self ? self.code : null) : code(b.code);
    if (cd && data(c).products.some(function (x) { return x !== self && x.code === cd; })) throw conflict('A product with this code exists.', 'exists');
    return { name: nm, code: cd || slug(nm + (size ? '-' + size : '')) || null, category_id: cat, unit_id: unit, spec: str(b.spec, 'spec', 300, false), size: size };
  }, 'product_id');
};
