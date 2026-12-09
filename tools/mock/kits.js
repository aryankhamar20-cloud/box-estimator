'use strict';
/* kits plugin: GET kits . GET kits/{id} . POST kits . PUT kits/{id} (lock). A kit = a named list of BOM templates with a quantity each.
 * Per company: bucket.kits = [{id, name, items:[{template_id, qty}], is_active, updated_at}]. Stand-in of api/routes/masters.php (kits) and
 * save_kit() in db/migrations/20261209100000_estimator_kits.sql, same rules and messages:
 *   - every signed-in member reads (all kits, active and inactive); admin / manager write; nothing is deleted: "remove" = PUT is_active=false
 *   - name 1..80 characters, no < > " and no control characters, unique among ACTIVE kits of the company (any letter case) -> 409 {code:'exists'}
 *   - items: 1..30 lines {template_id, qty}; qty a whole number 1..1000; a template may repeat; every template must exist in the company -> 409
 *   - POST {name, items[, is_active]} -> 201 the kit. expected_updated_at is refused on POST.
 *   - PUT {expected_updated_at, name, items, is_active} -> the kit; is_active is required; a stale stamp -> 409 {code:'stale'}
 *   - DELETE bom-templates/{id} of a template that an ACTIVE kit uses -> 409 {code:'in_use'} (see tools/mock/bom-templates.js)
 */
module.exports.register = function register(api) {
  var route = api.route, needUser = api.needUser, needMgr = api.needMgr, data = api.data, nextId = api.nextId,
      checkKeys = api.checkKeys, checkLock = api.checkLock, bad = api.bad, field = api.field, notFound = api.notFound,
      conflict = api.conflict, stampNow = api.stampNow, clone = api.clone;

  function kits(c) { return api.list(c, 'kits'); }
  function byId(list, id) { return list.filter(function (x) { return String(x.id) === String(id); })[0] || null; }
  function whole(v, label, min, max) {
    var n = typeof v === 'string' && /^(0|-?[1-9]\d{0,8})$/.test(v) ? Number(v) : v;
    if (typeof n !== 'number' || !isFinite(n) || Math.floor(n) !== n || n < min || n > max) throw bad(label + ' must be a whole number between ' + min + ' and ' + max + '.', field(label, 'A whole number from ' + min + ' to ' + max + '.'));
    return n;
  }
  function pathId(v) {
    if (!/^[1-9]\d{0,17}$/.test(String(v))) throw bad('The Kit chosen is not valid, so nothing was saved. Reload the page and choose it again.');
    return Number(v);
  }
  function name80(v) {
    if (typeof v !== 'string') throw bad('Kit name must be text.', field('name', 'Must be text.'));
    var t = v.trim();
    if (!t) throw bad('Kit name cannot be empty.', field('name', 'Required.'));
    if (t.length > 80) throw bad('Kit name is too long. Shorten it to 80 characters or fewer.', field('name', 'At most 80 characters.'));
    if (/[\u0000-\u001f\u007f]/.test(t)) throw bad('Kit name has a hidden character. Delete the text and type it again.', field('name', 'Not allowed.'));
    if (/[<>"]/.test(t)) throw bad('Kit name cannot contain < > or " characters. Remove them, then save again.', field('name', 'Not allowed: < > "'));
    return t;
  }
  function shape(c, b, self, isPut) {
    checkKeys(b, ['expected_updated_at', 'name', 'items', 'is_active']);
    var name = name80(b.name), d = data(c);
    if (!Array.isArray(b.items) || b.items.length < 1 || b.items.length > 30) throw bad('A kit needs a list of 1 to 30 templates.', field('items', 'A list of 1 to 30 templates.'));
    var items = b.items.map(function (i, n) {
      var ip = 'items[' + n + ']';
      if (!api.isObj(i) || Array.isArray(i)) throw bad('Each kit line must be an object with a template and a quantity.');
      checkKeys(i, ['template_id', 'qty']);
      if (i.template_id === undefined || i.template_id === null || !/^[1-9]\d{0,17}$/.test(String(i.template_id)) || typeof i.template_id === 'boolean' || (typeof i.template_id === 'number' && Math.floor(i.template_id) !== i.template_id)) {
        throw bad('The Template chosen is not valid, so nothing was saved. Reload the page and choose it again.', field(ip + '.template_id', 'Not a valid id.'));
      }
      return { template_id: Number(i.template_id), qty: whole(i.qty, ip + '.qty', 1, 1000) };
    });
    var active;
    if (isPut) { if (typeof b.is_active !== 'boolean') throw bad('Active must be true or false.', field('is_active', 'true or false.')); active = b.is_active; }
    else { if (b.is_active !== undefined && typeof b.is_active !== 'boolean') throw bad('Active must be true or false.', field('is_active', 'true or false.')); active = b.is_active === undefined ? true : b.is_active; }
    items.forEach(function (i) { if (!byId(d['bom-templates'], i.template_id)) throw conflict('A template in the kit does not exist. Reload the templates and choose again.'); });
    return { name: name, items: items, is_active: active };
  }
  function nameTaken(c, n, self) {
    return n.is_active && kits(c).some(function (k) { return k !== self && k.is_active && k.name.toLowerCase() === n.name.toLowerCase(); });
  }
  function out(k) { return { id: k.id, name: k.name, items: clone(k.items), is_active: k.is_active, updated_at: k.updated_at }; }

  api.seedCompany(function (bucket) { bucket.kits = []; });

  route('GET', 'kits', function (c) {
    needUser(c);
    return kits(c).slice().sort(function (a, b) { var x = a.name.toLowerCase(), y = b.name.toLowerCase(); return x < y ? -1 : x > y ? 1 : a.id - b.id; }).map(out);
  });
  route('GET', 'kits/{id}', function (c, p) {
    needUser(c);
    var k = byId(kits(c), pathId(p.id)); if (!k) throw notFound('No such kit');
    return out(k);
  });
  route('POST', 'kits', function (c) {
    needMgr(c);
    if (c.body && c.body.expected_updated_at !== undefined) throw bad('Not allowed here: expected_updated_at');
    var n = shape(c, c.body, null, false);
    if (nameTaken(c, n, null)) throw conflict('A kit with that name already exists.', 'exists');
    var k = { id: nextId(c, 'kits'), name: n.name, items: n.items, is_active: n.is_active, updated_at: stampNow() };
    kits(c).push(k);
    api.audit(c, 'create', 'kits', k.id, { name: k.name, lines: k.items.length });
    return { _status: 201, body: out(k) };
  });
  route('PUT', 'kits/{id}', function (c, p) {
    needMgr(c);
    var id = pathId(p.id);
    if (!api.isObj(c.body)) throw bad('Send a JSON object.');
    var n = shape(c, c.body, null, true);
    var k = byId(kits(c), id); if (!k) throw notFound('That kit no longer exists.');
    checkLock(k, c.body);
    if (nameTaken(c, n, k)) throw conflict('A kit with that name already exists.', 'exists');
    k.name = n.name; k.items = n.items; k.is_active = n.is_active; k.updated_at = stampNow();
    api.audit(c, 'update', 'kits', k.id, { name: k.name, lines: k.items.length, is_active: k.is_active });
    return out(k);
  });
};
