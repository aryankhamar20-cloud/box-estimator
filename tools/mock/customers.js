'use strict';
/* customers plugin: GET/POST customers, GET/PATCH/DELETE customers/{id}, customer documents.
 *   - GET customers: ?q= (name firm city gstin phone, as the API) &active=1 &limit= &offset=, ordered by lower(name), id. Rows also carry the READ-ONLY counters
 *     quote_count and doc_count (never accepted on a write; the real API answers them from a subquery).
 *   - POST/PATCH: lock (expected_updated_at), GSTIN/PAN/email field errors, name/firm refuse < > ", duplicate GSTIN 409 (code 'exists'),
 *     role user edits only what they added and may not archive (is_active).
 *   - DELETE customers/{id}: admin only; 409 {code:'in_use', count:n} while quotes use the customer (deviation: API_CONTRACT has no delete route, see report).
 *   - documents: GET customers/{id}/documents, POST (multipart: file, doc_type, title?, note?), GET .../{docId}/file (the bytes), DELETE .../{docId} {reason} (void, file kept).
 *     The checks mirror api/lib/Files.php (bytes decide the type, 1 byte..5 MB, <= 4000 x 4000, nothing after the picture, no script text, PDFs without JS/Launch/embedded files, no SVG).
 * Per company: bucket.customers, bucket.docs (metadata), bucket.docFiles ({docId: Buffer}). Another company's customer is a 404.
 */
var crypto = require('crypto');
module.exports.register = function register(api) {
  var route = api.route,
      needUser = api.needUser,
      needMgr = api.needMgr,
      needAdmin = api.needAdmin,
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
  var MAX_DOC = 5 * 1024 * 1024, MAX_PX = 4000;
  api.seedCompany(function (bucket, company, state, isNew) {
    bucket.customers = []; bucket.docs = []; bucket.docFiles = {};
    if (isNew || company.id !== 1) return;
    var by = function (role) { return state.users.filter(function (u) { return u.role === role; })[0].id; };
    function cust(id, name, who) {
      return { id: id, name: name, firm: '', customer_type: 'Business', phone: '', email: '', gstin: '', pan: '', city: 'Surat', state: 'Gujarat', pin: '', country: 'India', is_active: true,
        tags: [], notes: '', created_at: api.T0, created_by: by(who), updated_at: api.T0, updated_by: by(who) };
    }
    bucket.customers.push(cust(1, 'Sun Fields Pvt Ltd', 'admin'), cust(2, 'Bright Roofs', 'user'));
  });
  var CUST_TEXT = ['firm', 'customer_type', 'industry', 'phone', 'phone2', 'email', 'website', 'address', 'city', 'state', 'pin', 'country', 'gstin', 'gst_type', 'pan', 'pay_terms', 'rating', 'priority', 'source', 'salesperson', 'bank_account', 'ifsc', 'bank_name', 'notes'];
  var CUST_MAX = { notes: 2000, address: 400, rating: 4, priority: 12, phone: 40, phone2: 40, pin: 12, city: 80, state: 60, ifsc: 20, bank_account: 40 };
  var CUST_ALL = ['name', 'is_active', 'tags', 'credit_limit'].concat(CUST_TEXT);
  function custFields(c, b, existing) {
    var out = {}, errs = {};
    b = Object.assign({}, b); ['rating', 'priority'].forEach(function (k) { if (typeof b[k] === 'number') b[k] = String(b[k]); });     /* the API accepts a star count as a number and stores text */
    if (b.name !== undefined || !existing) out.name = str(b.name, 'name', 200, true);
    CUST_TEXT.forEach(function (k) { if (b[k] !== undefined) out[k] = str(b[k], k, CUST_MAX[k] || 200, false); });
    if (out.name && /[<>"]/.test(out.name)) errs.name = 'The name cannot contain < > or ".';
    if (out.firm && /[<>"]/.test(out.firm)) errs.firm = 'The firm name cannot contain < > or ".';
    if (out.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(out.email)) errs.email = 'That email does not look right.';
    if (out.gstin) { out.gstin = out.gstin.toUpperCase(); if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(out.gstin)) errs.gstin = 'That GSTIN does not look right.'; }
    if (out.pan) { out.pan = out.pan.toUpperCase(); if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(out.pan)) errs.pan = 'That PAN does not look right.'; }
    if (Object.keys(errs).length) throw bad('Please correct the highlighted fields.', errs);
    if (b.tags !== undefined) { if (!Array.isArray(b.tags) || b.tags.some(function (t) { return typeof t !== 'string'; })) throw bad('Tags must be a list of text.', field('tags', 'Must be a list.')); out.tags = b.tags.slice(0, 30); }
    if (b.credit_limit !== undefined) {
      if (b.credit_limit === null) out.credit_limit = null;
      else if (typeof b.credit_limit !== 'number' || !isFinite(b.credit_limit) || b.credit_limit < 0) throw bad('Credit limit must be a number.', field('credit_limit', 'Must be a number.'));
      else out.credit_limit = b.credit_limit;
    }
    if (out.gstin) {
      var dup = data(c).customers.some(function (x) { return x.gstin === out.gstin && (!existing || x.id !== existing.id); });
      if (dup) throw conflict('A customer with that GSTIN already exists.', 'exists');
    }
    return out;
  }
  function byId(c, id) { return data(c).customers.filter(function (x) { return String(x.id) === String(id); })[0]; }
  function view(c, r) {
    var o = clone(r), qs = data(c).quotes || [];
    o.quote_count = qs.filter(function (q) { return q.customer_id !== null && q.customer_id !== undefined && String(q.customer_id) === String(r.id); }).length;
    o.doc_count = data(c).docs.filter(function (d) { return d.customer_id === r.id && !d.void_at; }).length;
    return o;
  }
  route('GET', 'customers', function (c) {
    needUser(c);
    var rows = data(c).customers.slice();
    var q = String(c.q.q || '').toLowerCase();
    if (q) rows = rows.filter(function (r) { return [r.name, r.firm, r.city, r.gstin, r.phone].join(' ').toLowerCase().indexOf(q) >= 0; });
    if (c.q.active === '1') rows = rows.filter(function (r) { return r.is_active; });
    rows.sort(function (a, b) { var x = a.name.toLowerCase(), y = b.name.toLowerCase(); return x < y ? -1 : x > y ? 1 : a.id - b.id; });
    var total = rows.length, lim = Math.min(200, Math.max(1, parseInt(c.q.limit, 10) || 50)), off = Math.max(0, parseInt(c.q.offset, 10) || 0);
    return { rows: rows.slice(off, off + lim).map(function (r) { return view(c, r); }), total: total };
  });
  route('GET', 'customers/{id}', function (c, p) {
    needUser(c); var r = byId(c, p.id); if (!r) throw notFound('No such customer.'); return view(c, r);
  });
  route('POST', 'customers', function (c) {
    var u = needUser(c);
    checkKeys(c.body, CUST_ALL);
    var f = custFields(c, c.body, null);
    var t = stampNow();
    var r = Object.assign({ id: nextId(c, 'customers'), customer_type: 'Business', country: 'India', is_active: true, tags: [] }, f, { created_at: t, created_by: u.id, updated_at: t, updated_by: u.id });
    data(c).customers.push(r);
    api.audit(c, 'create', 'customer', r.id);
    return { _status: 201, body: view(c, r) };
  });
  route('PATCH', 'customers/{id}', function (c, p) {
    var u = needUser(c);
    checkKeys(c.body, ['expected_updated_at'].concat(CUST_ALL));
    var r = byId(c, p.id); if (!r) throw notFound('No such customer.');
    if (u.role === 'user' && r.created_by !== u.id) throw forbidden('You can edit only customers you added.');
    if (u.role === 'user' && c.body.is_active !== undefined) throw forbidden('Only a manager can deactivate a customer.');
    checkLock(r, c.body);
    var f = custFields(c, c.body, r);
    Object.assign(r, f);
    if (c.body.is_active !== undefined) r.is_active = !!c.body.is_active;
    r.updated_at = stampNow(); r.updated_by = u.id;
    api.audit(c, c.body.is_active === false ? 'archive' : c.body.is_active === true ? 'restore' : 'update', 'customer', r.id);
    return view(c, r);
  });
  route('DELETE', 'customers/{id}', function (c, p) {
    needAdmin(c);
    var r = byId(c, p.id); if (!r) throw notFound('No such customer.');
    var n = view(c, r).quote_count;
    if (n > 0) throw new api.HttpErr(409, 'This customer has ' + n + ' quote' + (n === 1 ? '' : 's') + ', so it cannot be deleted. Archive it instead.', { code: 'in_use', count: n });
    var b = data(c);
    b.customers = b.customers.filter(function (x) { return x !== r; });
    b.docs.filter(function (d) { return d.customer_id === r.id; }).forEach(function (d) { delete b.docFiles[d.id]; });
    b.docs = b.docs.filter(function (d) { return d.customer_id !== r.id; });
    api.audit(c, 'delete', 'customer', r.id);
    return { _status: 204 };
  });

  /* ---------------- documents ---------------- */
  /* Mirrors api/lib/Files.php inspect(): type from the bytes, 1 byte .. 5 MB, images readable, <= 4000 x 4000, nothing after the picture's end, no script text,
     PDFs without JavaScript / Launch / EmbeddedFile / OpenAction / AA, no SVG. Same sentences as the API. */
  function inspect(b) {
    if (b.length < 1 || b.length > MAX_DOC) throw bad('The file must be between 1 byte and 5 MB');
    var kind = null;
    if (b.length >= 5 && b.slice(0, 5).toString('latin1') === '%PDF-') kind = { mime: 'application/pdf', ext: 'pdf' };
    else if (b.length >= 8 && b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) kind = { mime: 'image/png', ext: 'png' };
    else if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) kind = { mime: 'image/jpeg', ext: 'jpg' };
    else if (b.length >= 12 && b.slice(0, 4).toString('latin1') === 'RIFF' && b.slice(8, 12).toString('latin1') === 'WEBP') kind = { mime: 'image/webp', ext: 'webp' };
    if (!kind) throw bad('Only pdf, png, jpg, webp files are accepted');
    if (kind.mime === 'application/pdf') {
      if (/\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction|AA)\b/.test(b.toString('latin1'))) throw bad('PDFs with scripts or attachments are not accepted. Save it as a plain PDF.');
      return kind;
    }
    var unreadable = 'The image could not be read, or is larger than ' + MAX_PX + ' x ' + MAX_PX + ' pixels', w = 0, h = 0, clean = false, n = b.length;
    if (kind.mime === 'image/png') {
      if (n < 33 || b.slice(12, 16).toString('latin1') !== 'IHDR') throw bad(unreadable);
      w = b.readUInt32BE(16); h = b.readUInt32BE(20);
      var pos = 8;
      for (var i = 0; i < 100000 && pos + 12 <= n; i++) {
        var len = b.readUInt32BE(pos), type = b.slice(pos + 4, pos + 8).toString('latin1'); pos += 12 + len;
        if (type === 'IEND') { clean = pos === n; break; }
        if (pos > n) break;
      }
    } else if (kind.mime === 'image/jpeg') {
      /* the mock cannot decode a JPEG: it reads the size from the first SOF marker when there is one (the API uses getimagesizefromstring) */
      for (var j = 2; j + 9 < n;) {
        if (b[j] !== 0xff) { j++; continue; }
        var m = b[j + 1];
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { h = b.readUInt16BE(j + 5); w = b.readUInt16BE(j + 7); break; }
        if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { j += 2; continue; }
        j += 2 + b.readUInt16BE(j + 2);
      }
      if (!w) { w = 1; h = 1; }
      var end = b.lastIndexOf(Buffer.from([0xff, 0xd9]));
      clean = end >= 0 && n - (end + 2) <= 16 && b.slice(end + 2).toString('latin1').replace(/[\0 \r\n]/g, '') === '';
    } else {
      w = 1; h = 1;
      var riff = b.readUInt32LE(4) + 8; clean = riff === n || riff + 1 === n;
    }
    if (w < 1 || h < 1 || w > MAX_PX || h > MAX_PX) throw bad(unreadable);
    if (!clean) throw bad('The image file is damaged or has extra data after the picture');
    if (/<\s*(script|html|iframe)|<\?php/i.test(b.toString('latin1'))) throw bad('The image file contains script text and is not accepted');
    return kind;
  }
  function docOf(c, cust, id) { return data(c).docs.filter(function (d) { return d.customer_id === cust.id && String(d.id) === String(id); })[0]; }
  route('GET', 'customers/{id}/documents', function (c, p) {
    var u = needUser(c), cust = byId(c, p.id); if (!cust) throw notFound('No such customer.');
    var withVoid = c.q.include_void === '1' && u.role !== 'user';
    return clone(data(c).docs.filter(function (d) { return d.customer_id === cust.id && (withVoid || !d.void_at); }).sort(function (a, b) { return b.id - a.id; }));      /* newest first, as the API (created_at desc, id desc) */
  });
  route('POST', 'customers/{id}/documents', function (c, p) {
    var u = needUser(c), cust = byId(c, p.id); if (!cust) throw notFound('No such customer.');
    if (!c.multipart) throw bad('Send the file as a form upload.');
    checkKeys(c.body, ['doc_type', 'title', 'note']);
    var f = c.file;
    if (!f || f.field !== 'file') throw bad('Choose a file to upload');
    var docType = str(c.body.doc_type, 'doc_type', 60, false) || 'Other';
    if (/[<>"]/.test(docType)) throw bad('Document type cannot contain < > or ".', field('doc_type', 'Not allowed.'));
    var title = str(c.body.title, 'title', 200, false) || docType;
    if (/[<>"]/.test(title)) throw bad('The title cannot contain < > or ".', field('title', 'Not allowed.'));
    var note = str(c.body.note, 'note', 300, false);
    var kind = inspect(f.data);
    var t = stampNow();
    var d = { id: nextId(c, 'docs'), customer_id: cust.id, doc_type: docType, title: title, mime_type: kind.mime, size_bytes: f.data.length, sha256: crypto.createHash('sha256').update(f.data).digest('hex'),
      note: note, void_at: null, void_reason: null, created_at: t, created_by: u.id, updated_at: t };
    data(c).docs.push(d); data(c).docFiles[d.id] = Buffer.from(f.data);
    api.audit(c, 'upload_document', 'customer_document', d.id, { customer_id: cust.id });
    return { _status: 201, body: clone(d) };
  });
  route('GET', 'customers/{id}/documents/{docId}/file', function (c, p) {
    var u = needUser(c), cust = byId(c, p.id); if (!cust) throw notFound('No such customer.');
    var d = docOf(c, cust, p.docId);
    if (!d || d.void_at) throw notFound('No such document.');          /* a voided document's file is not served to anybody (the API reads void_at is null) */
    api.audit(c, 'download_document', 'customer_document', d.id, { customer_id: cust.id });
    var bytes = data(c).docFiles[d.id];
    return { _raw: { status: 200, body: bytes, headers: {
      'Content-Type': d.mime_type, 'Content-Length': String(bytes.length), 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cross-Origin-Resource-Policy': 'same-origin', 'Cache-Control': 'private, no-store',
      'Content-Disposition': (d.mime_type === 'application/pdf' ? 'attachment' : 'inline') + '; filename="' + String(d.title).replace(/[^A-Za-z0-9._-]/g, '_') + '"' } } };
  });
  route('DELETE', 'customers/{id}/documents/{docId}', function (c, p) {
    needMgr(c);
    var cust = byId(c, p.id); if (!cust) throw notFound('No such customer.');
    var d = docOf(c, cust, p.docId); if (!d || d.void_at) throw notFound('No such document.');
    checkKeys(c.body, ['reason']);
    var reason = str(c.body.reason, 'reason', 200, true);
    d.void_at = stampNow(); d.void_reason = reason; d.updated_at = d.void_at;      /* the file is kept */
    api.audit(c, 'void_document', 'customer_document', d.id, { customer_id: cust.id, reason: reason });
    return { _status: 204 };
  });
};
