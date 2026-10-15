'use strict';
/* masters plugin: units, product-categories, bom-groups, brands, products (list/create/patch with lock/delete with in-use 409). Per company: bucket.units, ['product-categories'], ['bom-groups'], brands, products.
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
      notFound = api.notFound,
      conflict = api.conflict,
      stampNow = api.stampNow,
      clone = api.clone;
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
  ['units', 'product-categories', 'bom-groups'].forEach(function (name) {
    route('GET', name, function (c) { needUser(c); return clone(data(c)[name]); });
    route('POST', name, function (c) {
      needMgr(c); checkKeys(c.body, ['name', 'sort_order']);
      var nm = str(c.body.name, 'name', 60, true), list = data(c)[name];
      if (list.some(function (r) { return r.name.toLowerCase() === nm.toLowerCase(); })) throw conflict('"' + nm + '" exists already.', 'exists');
      var r = { id: nextId(c, name), name: nm, sort_order: Number(c.body.sort_order) || list.length + 1, updated_at: stampNow() };
      list.push(r); return { _status: 201, body: clone(r) };
    });
    route('PATCH', name + '/{id}', function (c, p) {
      needMgr(c); checkKeys(c.body, ['expected_updated_at', 'name', 'sort_order']);
      var r = data(c)[name].filter(function (x) { return String(x.id) === p.id; })[0]; if (!r) throw notFound();
      checkLock(r, c.body);
      if (c.body.name !== undefined) {
        var nm = str(c.body.name, 'name', 60, true);
        if (data(c)[name].some(function (x) { return x !== r && x.name.toLowerCase() === nm.toLowerCase(); })) throw conflict('"' + nm + '" exists already.', 'exists');
        r.name = nm;
      }
      if (c.body.sort_order !== undefined) r.sort_order = Number(c.body.sort_order) || 0;
      r.updated_at = stampNow(); return clone(r);
    });
    route('DELETE', name + '/{id}', function (c, p) {
      needMgr(c);
      var list = data(c)[name], i = list.findIndex(function (x) { return String(x.id) === p.id; }); if (i < 0) throw notFound();
      var id = list[i].id;
      var used = (name === 'units' && data(c).products.some(function (x) { return x.unit_id === id; })) || (name === 'product-categories' && data(c).products.some(function (x) { return x.category_id === id; })) || (name === 'bom-groups' && data(c)['bom-templates'].some(function (x) { return x.group_id === id; }));
      if (used) throw conflict('This is used. Deactivate it instead of deleting it.', 'in_use');
      list.splice(i, 1); return { _status: 204 };
    });
  });
  /* --- brands / products --- */
  function masterCrud(name, allowed, build, usedBy) {
    route('GET', name, function (c) { needUser(c); return clone(data(c)[name]); });
    route('POST', name, function (c) {
      needMgr(c); checkKeys(c.body, allowed);
      var r = build(c, c.body); r.id = nextId(c, name); r.is_active = c.body.is_active !== false; r.updated_at = stampNow();
      data(c)[name].push(r); return { _status: 201, body: clone(r) };
    });
    route('PATCH', name + '/{id}', function (c, p) {
      needMgr(c); checkKeys(c.body, ['expected_updated_at'].concat(allowed));
      var r = data(c)[name].filter(function (x) { return String(x.id) === p.id; })[0]; if (!r) throw notFound();
      checkLock(r, c.body);
      var patch = build(c, Object.assign({}, r, c.body));
      Object.keys(patch).forEach(function (k) { r[k] = patch[k]; });
      if (c.body.is_active !== undefined) r.is_active = !!c.body.is_active;
      r.updated_at = stampNow(); return clone(r);
    });
    route('DELETE', name + '/{id}', function (c, p) {
      needMgr(c);
      var list = data(c)[name], i = list.findIndex(function (x) { return String(x.id) === p.id; }); if (i < 0) throw notFound();
      if (usedBy(c, list[i].id)) throw conflict('This is used by prices or templates. Deactivate it instead of deleting it.', 'in_use');
      list.splice(i, 1); return { _status: 204 };
    });
  }
  masterCrud('brands', ['name', 'code', 'category', 'note', 'is_active', 'sort_order'], function (c, b) {
    var nm = str(b.name, 'name', 80, true);
    if (data(c).brands.some(function (x) { return x.id !== b.id && x.name.toLowerCase() === nm.toLowerCase(); })) throw conflict('A brand with this name exists.', 'exists');
    return { name: nm, code: str(b.code, 'code', 40, false) || nm.toLowerCase().replace(/[^a-z0-9]+/g, '-'), category: str(b.category, 'category', 40, false), note: str(b.note, 'note', 300, false), sort_order: Number(b.sort_order) || 0 };
  }, function (c, id) { return data(c).prices.some(function (p) { return p.brand_id === id; }); });
  masterCrud('products', ['name', 'code', 'category_id', 'unit_id', 'spec', 'size', 'is_active', 'sort_order'], function (c, b) {
    var nm = str(b.name, 'name', 100, true);
    return { name: nm, code: str(b.code, 'code', 40, false) || nm.toLowerCase().replace(/[^a-z0-9]+/g, '-'), category_id: b.category_id || null, unit_id: b.unit_id || null, spec: str(b.spec, 'spec', 200, false), size: str(b.size, 'size', 40, false), sort_order: Number(b.sort_order) || 0 };
  }, function (c, id) { return data(c).prices.some(function (p) { return p.product_id === id; }); });
};
