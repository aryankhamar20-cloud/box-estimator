'use strict';
/* bom-templates plugin: GET bom-templates . GET bom-templates/{id} . POST bom-templates . PUT bom-templates/{id} (lock, replaces the lines) . DELETE bom-templates/{id}.
 * Cover image (one per template, migration 20261216100000): GET bom-images . GET/POST/DELETE bom-templates/{id}/image. Per company: bucket.bomImages[id] = {mime, data: Buffer, v}.
 * Technical fields (migration 20261217100000, docs/BOM_ATTRS_CONTRACT.md): attrs = {key: text}, same whitelist as api/routes/masters.php; absent on PUT = unchanged.
 * A server without that SQL is simulated with POST /api/_mock/fail {"path":"bom-images","status":400}.
 * Per company: bucket['bom-templates'] = [{id, code, name, group_id, specs, tags:[...], is_active, updated_at, items:[{id, line_no, product_id, brand_id, qty, note, rate_override, fixed_rate, markup_pct}]}].
 * Cost side of a line (rate_override, fixed_rate, markup_pct) is sent to and accepted from admin / manager only (save_bom_template() and bom_template_item_costs in db/migrations/20261016110000):
 *   fixed_rate=true  rate_override is a price typed on purpose, a quote uses it instead of the matrix (the prototype's item.fixedRate)
 *   fixed_rate=false rate_override is only a fallback while the matrix has no price for that brand x product
 * DEVIATION FROM docs/phase3/API_CONTRACT.md 3.6: the contract and api/routes/masters.php list only rate_override; the SQL already stores fixed_rate, markup_pct and note,
 * and the screens need them (template fixedRate semantics), so this mock reads and returns all four. The real route must be widened the same way.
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
      notFound = api.notFound,
      conflict = api.conflict,
      stampNow = api.stampNow,
      clone = api.clone;

  function byId(list, id) { return list.filter(function (x) { return String(x.id) === String(id); })[0] || null; }
  function posId(v, name) {
    var n = typeof v === 'string' && /^[1-9]\d{0,17}$/.test(v) ? Number(v) : v;
    if (typeof n !== 'number' || !isFinite(n) || n < 1 || Math.floor(n) !== n) throw bad(name + ' must be an id.', field(name, 'Not a valid id.'));
    return n;
  }
  function dec(v, name, max, places) {
    if (typeof v === 'string' && /^\d+(\.\d+)?$/.test(v.trim())) v = Number(v);
    var f = Math.pow(10, places);
    if (typeof v !== 'number' || !isFinite(v) || v < 0 || v > max || Math.abs(Math.round(v * f) - v * f) > 1e-6) throw bad(name + ' must be a number from 0 to ' + max + ' with at most ' + places + ' decimals.', field(name, 'Invalid number.'));
    return Math.round(v * f) / f;
  }
  var itemSeq = {};
  function itemId(c, n) {                                /* unique per company across all templates: one above the highest id in use or issued */
    var k = api.cid(c), max = itemSeq[k] || 0;
    data(c)['bom-templates'].forEach(function (t) { t.items.forEach(function (i) { if (i.id > max) max = i.id; }); });
    itemSeq[k] = max + 1; return itemSeq[k];
  }
  function out(t, u) {
    var r = clone(t);
    r.attrs = r.attrs || {};
    if (!canCost(u)) r.items.forEach(function (i) { delete i.rate_override; delete i.fixed_rate; delete i.markup_pct; });
    return r;
  }
  api.seedCompany(function (bucket, company, state, isNew) {
    bucket.bomImages = {};
    bucket['bom-templates'] = isNew ? [] : [{ id: 1, code: 'dcdb-2in2out', name: 'DCDB 2in2out', group_id: 1, specs: '', tags: [], is_active: true, updated_at: api.T0,
      items: [{ id: 1, line_no: 1, product_id: 1, brand_id: 1, qty: 2, note: '', rate_override: null, fixed_rate: false, markup_pct: null },
              { id: 2, line_no: 2, product_id: 2, brand_id: 1, qty: 2, note: '', rate_override: 900, fixed_rate: false, markup_pct: null }] }];
  });
  route('GET', 'bom-templates', function (c) { var u = needUser(c); return data(c)['bom-templates'].slice().sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; }).map(function (t) { return out(t, u); }); });
  route('GET', 'bom-templates/{id}', function (c, p) {
    var u = needUser(c), t = byId(data(c)['bom-templates'], p.id); if (!t) throw notFound('No such template.'); return out(t, u);
  });

  var HEAD_KEYS = ['expected_updated_at', 'code', 'name', 'group_id', 'specs', 'tags', 'is_active', 'items', 'attrs'];
  var ATTR_CHOICES = {
    ip: ['IP54', 'IP65', 'IP66', 'IP67'], mat: ['ABS', 'Polycarbonate', 'Metal'],
    vdc: ['600', '1000', '1100', '1500'], prot: ['Fuse', 'DC MCB', 'DC Isolator'],
    amp: ['10', '12', '15', '16', '20', '25', '30', '32', '40', '50', '63', '80', '100', '125', '160', '200', '250'],
    dcspd: ['Type 2', 'Type 1+2', 'None'], ph: ['1', '3'],
    mcb: ['16', '20', '25', '32', '40', '50', '63', '80', '100', '125'], poles: ['DP', 'TPN', '4P'],
    rccb: ['25', '40', '63', '80', '100', 'None'], rccbma: ['30', '100', '300'], acspd: ['Type 2', 'Type 1+2', 'None']
  };
  function attrsOf(v) {
    if (Array.isArray(v) && !v.length) return {};                       /* PHP cannot tell [] from {} */
    if (!api.isObj(v)) throw bad('Technical fields must be an object', field('attrs', 'Not valid.'));
    var out = {};
    Object.keys(v).forEach(function (k) {
      var x = v[k], ok = typeof x === 'string';
      if (ok && k === 'kw') ok = /^(0|[1-9]\d{0,4})(\.\d{1,2})?$/.test(x) && Number(x) > 0 && Number(x) <= 10000;
      else if (ok && (k === 'in' || k === 'out')) ok = /^([1-9]|[1-3]\d|4[0-8])$/.test(x);
      else if (ok) ok = Object.prototype.hasOwnProperty.call(ATTR_CHOICES, k) && ATTR_CHOICES[k].indexOf(x) >= 0;
      if (!ok) throw bad('Not a valid technical field: ' + String(k).replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 20), field('attrs', 'Not valid.'));
      out[k] = x;
    });
    return out;
  }
  var ITEM_KEYS = ['id', 'product_id', 'brand_id', 'qty', 'note', 'rate_override', 'fixed_rate', 'markup_pct'];
  function shape(c, u, b, self) {
    checkKeys(b, HEAD_KEYS);
    var d = data(c), name = str(b.name, 'name', 160, true);
    if (/[<>"]/.test(name)) throw bad('name has characters that are not allowed.', field('name', 'Not allowed: < > "'));
    if (d['bom-templates'].some(function (x) { return x !== self && x.name.toLowerCase() === name.toLowerCase(); })) throw conflict('A template with this name exists.', 'exists');
    var group = b.group_id === undefined || b.group_id === null ? null : posId(b.group_id, 'group_id');
    if (group !== null && !byId(d['bom-groups'], group)) throw bad('No such group.', field('group_id', 'No such group.'));
    var tags = b.tags === undefined ? [] : b.tags;
    if (!Array.isArray(tags) || tags.length > 20) throw bad('Tags must be a list of at most 20.', field('tags', 'A list of at most 20.'));
    tags = tags.map(function (t) { return str(t, 'tag', 40, true); });
    var code = b.code === undefined || b.code === null || b.code === '' ? null : str(b.code, 'code', 60, true);
    if (code && !/^[A-Za-z0-9_.-]{1,60}$/.test(code)) throw bad('Code: letters, digits and . _ - only.', field('code', 'Letters, digits and . _ - only.'));
    if (!Array.isArray(b.items) || b.items.length > 500) throw bad('A template needs a list of at most 500 lines.', field('items', 'A list of at most 500 lines.'));
    var items = b.items.map(function (i, n) {
      var ip = 'items[' + n + ']';
      if (!api.isObj(i)) throw bad(ip + ' must be an object.');
      checkKeys(i, ITEM_KEYS);
      var pid = posId(i.product_id, ip + '.product_id'), bid = posId(i.brand_id, ip + '.brand_id');
      if (!byId(d.products, pid)) throw bad('No such product.', field(ip + '.product_id', 'No such product.'));
      if (!byId(d.brands, bid)) throw bad('No such brand.', field(ip + '.brand_id', 'No such brand.'));
      var line = { id: itemId(c, n), line_no: n + 1, product_id: pid, brand_id: bid, qty: dec(i.qty, ip + '.qty', 999999.999, 3), note: str(i.note, ip + '.note', 300, false),
        rate_override: null, fixed_rate: false, markup_pct: null };
      var hasCost = (i.rate_override !== undefined && i.rate_override !== null) || (i.markup_pct !== undefined && i.markup_pct !== null) || i.fixed_rate === true;
      if (hasCost && !canCost(u)) throw api.forbidden('Only an admin or manager can set template rates.');
      if (i.rate_override !== undefined && i.rate_override !== null) line.rate_override = dec(i.rate_override, ip + '.rate_override', 999999999.99, 2);
      if (i.markup_pct !== undefined && i.markup_pct !== null) line.markup_pct = dec(i.markup_pct, ip + '.markup_pct', 1000, 2);
      if (i.fixed_rate !== undefined && typeof i.fixed_rate !== 'boolean') throw bad(ip + '.fixed_rate must be true or false.');
      if (i.fixed_rate === true && !(line.rate_override !== null && line.rate_override > 0)) throw bad('A fixed rate needs a cost price.', field(ip + '.rate_override', 'Needed for a fixed rate.'));      /* the API refuses it before the SQL sees it */
      line.fixed_rate = i.fixed_rate === true;
      return line;
    });
    var active = b.is_active === undefined ? true : b.is_active;
    if (typeof active !== 'boolean') throw bad('is_active must be true or false.');
    var t = { code: code, name: name, group_id: group, specs: str(b.specs, 'specs', 300, false), tags: tags, is_active: active, items: items };
    if (b.attrs !== undefined) t.attrs = attrsOf(b.attrs);              /* absent: unchanged */
    return t;
  }
  route('POST', 'bom-templates', function (c) {
    var u = needMgr(c);
    if (c.body && c.body.expected_updated_at !== undefined) throw bad('Not allowed here: expected_updated_at');
    var t = shape(c, u, c.body, null); t.attrs = t.attrs || {}; t.id = nextId(c, 'bom-templates'); t.updated_at = stampNow();
    data(c)['bom-templates'].push(t);
    api.audit(c, 'create', 'bom_templates', t.id, { name: t.name, lines: t.items.length });
    return { _status: 201, body: { id: t.id, updated_at: t.updated_at } };
  });
  route('PUT', 'bom-templates/{id}', function (c, p) {
    var u = needMgr(c), list = data(c)['bom-templates'], t = byId(list, p.id); if (!t) throw notFound('That template no longer exists.');
    checkLock(t, c.body);
    var n = shape(c, u, c.body, t);
    Object.keys(n).forEach(function (k) { t[k] = n[k]; });
    t.updated_at = stampNow();
    api.audit(c, 'update', 'bom_templates', t.id, { name: t.name, lines: t.items.length });
    return { id: t.id, updated_at: t.updated_at };
  });
  route('DELETE', 'bom-templates/{id}', function (c, p) {
    needMgr(c);
    var list = data(c)['bom-templates'], t = byId(list, p.id); if (!t) throw notFound('No such template.');
    if (api.list(c, 'kits').some(function (k) { return k.is_active && k.items.some(function (i) { return String(i.template_id) === String(t.id); }); })) throw conflict('This template is part of a kit. Take it out of the kit first, or deactivate the template instead.', 'in_use');
    list.splice(list.indexOf(t), 1); delete data(c).bomImages[t.id]; api.audit(c, 'delete', 'bom_templates', t.id);
    return { _status: 204 };
  });

  /* ---- cover image: same rules as api/routes/masters.php ---- */
  var IMAGE_MAX = 204800, imageSeq = 0;
  function imageType(buf) {
    if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
    if (buf.length >= 12 && buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
    return '';
  }
  function template(c, p) {
    var t = byId(data(c)['bom-templates'], p.id); if (!t) throw notFound('No such template'); return t;
  }
  route('GET', 'bom-images', function (c) {
    needUser(c);
    var m = data(c).bomImages;
    return Object.keys(m).map(function (id) { return { id: Number(id), v: m[id].v }; });
  });
  route('GET', 'bom-templates/{id}/image', function (c, p) {
    needUser(c);
    var img = data(c).bomImages[template(c, p).id]; if (!img) throw notFound('No image');
    return { _raw: img.data, type: img.mime };
  });
  route('POST', 'bom-templates/{id}/image', function (c, p) {
    needMgr(c);
    if (!c.multi) throw bad('Send the image as a file (multipart form).');
    var t = template(c, p), f = c.multi.files.file, from = c.multi.fields.from;
    checkLock(t, { expected_updated_at: c.multi.fields.expected_updated_at });
    if (from !== undefined) {      // share the picture another template has
      var src = data(c).bomImages[from]; if (!src) throw notFound('No image');
      data(c).bomImages[t.id] = src; t.updated_at = stampNow();
      api.audit(c, 'upload_bom_image', 'bom_templates', t.id, { shared: true });
      return { _status: 201, body: { id: t.id, v: src.v, updated_at: t.updated_at } };
    }
    if (!f) throw bad('Choose a file to upload');
    if (f.size < 1 || f.size > IMAGE_MAX) throw bad('The file must be between 1 byte and 200 KB');
    var mime = imageType(f.data);
    if (!mime) throw bad('Only webp, jpg files are accepted');
    var v = ('000000000000' + (++imageSeq).toString(16)).slice(-12);
    data(c).bomImages[t.id] = { mime: mime, data: Buffer.from(f.data), v: v };
    t.updated_at = stampNow();
    api.audit(c, 'upload_bom_image', 'bom_templates', t.id, { bytes: f.size, mime: mime });
    return { _status: 201, body: { id: t.id, v: v, updated_at: t.updated_at } };
  });
  route('DELETE', 'bom-templates/{id}/image', function (c, p) {
    needMgr(c);
    var t = template(c, p); checkKeys(c.body, ['expected_updated_at']); checkLock(t, c.body);
    delete data(c).bomImages[t.id];
    t.updated_at = stampNow();
    api.audit(c, 'remove_bom_image', 'bom_templates', t.id);
    return { id: t.id, updated_at: t.updated_at };
  });
};
