'use strict';
/* customers plugin: GET/POST customers, GET/PATCH customers/{id} (lock, GSTIN/PAN/email field errors, duplicate GSTIN 409, role user edits only what they added). Per company: bucket.customers.
 */
module.exports.register = function register(api) {
  var route = api.route,
      needUser = api.needUser,
      data = api.data,
      nextId = api.nextId,
      checkKeys = api.checkKeys,
      checkLock = api.checkLock,
      str = api.str,
      field = api.field,
      bad = api.bad,
      forbidden = api.forbidden,
      notFound = api.notFound,
      conflict = api.conflict,
      stampNow = api.stampNow,
      clone = api.clone;
  var state = api.state;
  api.seedCompany(function (bucket, company, state, isNew) {
    bucket.customers = [];
    if (isNew || company.id !== 1) return;
    var by = function (role) { return state.users.filter(function (u) { return u.role === role; })[0].id; };
    function cust(id, name, who) {
      return { id: id, name: name, firm: '', customer_type: 'Business', phone: '', email: '', gstin: '', pan: '', city: 'Surat', state: 'Gujarat', pin: '', country: 'India', is_active: true,
        tags: [], notes: '', created_at: api.T0, created_by: by(who), updated_at: api.T0, updated_by: by(who) };
    }
    bucket.customers.push(cust(1, 'Sun Fields Pvt Ltd', 'admin'), cust(2, 'Bright Roofs', 'user'));
  });
  var CUST_TEXT = ['firm', 'customer_type', 'industry', 'phone', 'phone2', 'email', 'website', 'address', 'city', 'state', 'pin', 'country', 'gstin', 'gst_type', 'pan', 'pay_terms', 'source', 'salesperson', 'bank_account', 'ifsc', 'bank_name', 'notes'];
  var CUST_ALL = ['name', 'is_active', 'tags', 'credit_limit', 'rating', 'priority'].concat(CUST_TEXT);
  function custFields(c, b, existing) {
    var out = {};
    if (b.name !== undefined || !existing) out.name = str(b.name, 'name', 120, true);
    CUST_TEXT.forEach(function (k) { if (b[k] !== undefined) out[k] = str(b[k], k, k === 'notes' ? 2000 : 200, false); });
    var errs = {};
    if (out.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(out.email)) errs.email = 'That email does not look right.';
    if (out.gstin) { out.gstin = out.gstin.toUpperCase(); if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(out.gstin)) errs.gstin = 'That GSTIN does not look right.'; }
    if (out.pan) { out.pan = out.pan.toUpperCase(); if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(out.pan)) errs.pan = 'That PAN does not look right.'; }
    if (Object.keys(errs).length) throw bad('Please correct the highlighted fields.', errs);
    if (b.tags !== undefined) { if (!Array.isArray(b.tags) || b.tags.some(function (t) { return typeof t !== 'string'; })) throw bad('Tags must be a list of text.', field('tags', 'Must be a list.')); out.tags = b.tags.slice(0, 20); }
    ['credit_limit', 'rating', 'priority'].forEach(function (k) { if (b[k] !== undefined && b[k] !== null) { if (typeof b[k] !== 'number' || !isFinite(b[k]) || b[k] < 0) throw bad(k + ' must be a number.', field(k, 'Must be a number.')); out[k] = b[k]; } });
    if (out.gstin) {
      var dup = data(c).customers.some(function (x) { return x.gstin === out.gstin && (!existing || x.id !== existing.id); });
      if (dup) throw conflict('A customer with this GSTIN exists already.', 'exists');
    }
    return out;
  }
  route('GET', 'customers', function (c) {
    needUser(c);
    var rows = data(c).customers.slice();
    var q = String(c.q.q || '').toLowerCase();
    if (q) rows = rows.filter(function (r) { return (r.name + ' ' + (r.firm || '') + ' ' + (r.city || '') + ' ' + (r.gstin || '')).toLowerCase().indexOf(q) >= 0; });
    if (c.q.active === '1') rows = rows.filter(function (r) { return r.is_active; });
    var total = rows.length, lim = Math.min(200, Math.max(1, parseInt(c.q.limit, 10) || 50)), off = Math.max(0, parseInt(c.q.offset, 10) || 0);
    return { rows: clone(rows.slice(off, off + lim)), total: total };
  });
  route('GET', 'customers/{id}', function (c, p) {
    needUser(c); var r = data(c).customers.filter(function (x) { return String(x.id) === p.id; })[0]; if (!r) throw notFound('No such customer.'); return clone(r);
  });
  route('POST', 'customers', function (c) {
    var u = needUser(c);
    checkKeys(c.body, CUST_ALL);
    var f = custFields(c, c.body, null);
    var t = stampNow();
    var r = Object.assign({ id: nextId(c, 'customers'), customer_type: 'Business', country: 'India', is_active: true, tags: [] }, f, { created_at: t, created_by: u.id, updated_at: t, updated_by: u.id });
    data(c).customers.push(r);
    return { _status: 201, body: clone(r) };
  });
  route('PATCH', 'customers/{id}', function (c, p) {
    var u = needUser(c);
    checkKeys(c.body, ['expected_updated_at'].concat(CUST_ALL));
    var r = data(c).customers.filter(function (x) { return String(x.id) === p.id; })[0]; if (!r) throw notFound('No such customer.');
    if (u.role === 'user' && r.created_by !== u.id) throw forbidden('You can edit only customers you added.');
    if (u.role === 'user' && c.body.is_active !== undefined) throw forbidden('Only an admin or manager can archive a customer.');
    checkLock(r, c.body);
    var f = custFields(c, c.body, r);
    Object.assign(r, f);
    if (c.body.is_active !== undefined) r.is_active = !!c.body.is_active;
    r.updated_at = stampNow(); r.updated_by = u.id;
    return clone(r);
  });
};
