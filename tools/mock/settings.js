'use strict';
/* settings plugin: GET settings (cost roles also see default markup), PATCH settings (admin, two locks: settings + cost),
 * GET/POST/DELETE settings/logo. Per company: bucket.settings, bucket.costSettings, bucket.logo {mime, data: Buffer}.
 * Fields and rules follow api/routes/settings.php (branch p3-api) and company_settings in db/migrations/20261016100000:
 *   text: legal_name tagline address city state pin phone email website gstin pan bank_name bank_account ifsc upi logo_pos terms_default delivery_default validity_default note_default
 *   numbers: invoice_due_days 0-365 (integer), gst_rate 0-100 (0 is valid), max_discount_pct_user 0-100, default_markup_pct 0-1000 (cost side, own lock cost_expected_updated_at)
 *   validity_days 1-3650 (integer), default_discount_pct 0-100 (pre-filled on a new quote)
 *   prefixes quote_prefix invoice_prefix po_prefix: 1-8 letters or digits, a hyphen only inside (the SQL check; the API's V::prefix is stricter: A-Z 0-9, 1-6 - see report). gst_default_on: boolean
 *   PATCH always needs expected_updated_at (409 code stale); a markup change also needs cost_expected_updated_at
 * Logo: POST multipart (field "file", field "expected_updated_at"): PNG / JPEG / WebP by the file's own bytes, <= 1 MB, <= 4000 px (PNG is measured), never SVG.
 *   Answers 201 {has_logo:true, updated_at}. DELETE needs {expected_updated_at} and answers 204. GET streams the image (private, 5 min cache).
 * DEVIATION FROM docs/phase3/API_CONTRACT.md 3.5: the real POST also answers updated_at (api/routes/settings.php does), the contract text says only has_logo.
 */
module.exports.register = function register(api) {
  var route = api.route,
      needUser = api.needUser,
      needAdmin = api.needAdmin,
      canCost = api.canCost,
      data = api.data,
      checkKeys = api.checkKeys,
      checkLock = api.checkLock,
      str = api.str,
      field = api.field,
      bad = api.bad,
      notFound = api.notFound,
      stampNow = api.stampNow,
      clone = api.clone;

  api.seedCompany(function (bucket, company) {
    bucket.settings = { legal_name: company.name, tagline: '', address: '', city: '', state: '', pin: '', phone: '', email: '', website: '', gstin: '', pan: '',
      bank_name: '', bank_account: '', ifsc: '', upi: '', logo_pos: 'left', quote_prefix: 'Q', invoice_prefix: 'INV', po_prefix: 'PO',
      terms_default: '', delivery_default: '', validity_default: '30 Days', note_default: '',
      invoice_due_days: 30, validity_days: 30, default_discount_pct: 0, gst_rate: 18, gst_default_on: true, max_discount_pct_user: 0, has_logo: false, updated_at: api.T0 };
    bucket.costSettings = { default_markup_pct: 20, cost_updated_at: api.T0 };
    bucket.logo = null;
  });

  var TEXT = { legal_name: 160, tagline: 200, address: 400, city: 80, state: 60, pin: 12, phone: 40, website: 200, bank_name: 120, bank_account: 40, ifsc: 20, upi: 80,
    terms_default: 600, delivery_default: 200, validity_default: 60, note_default: 600 };
  function num(v, name, min, max, intOnly, msg) {
    if (typeof v !== 'number' || !isFinite(v) || v < min || v > max || (intOnly && Math.floor(v) !== v) || Math.abs(Math.round(v * 100) - v * 100) > 1e-6) throw bad(msg, field(name, min + '-' + max + '.'));
    return v;
  }
  function out(c, u) {
    var s = clone(data(c).settings);
    s.has_logo = !!data(c).logo;
    if (canCost(u)) { s.default_markup_pct = data(c).costSettings.default_markup_pct; s.cost_updated_at = data(c).costSettings.cost_updated_at; }
    return s;
  }
  route('GET', 'settings', function (c) { var u = needUser(c); return out(c, u); });
  route('PATCH', 'settings', function (c) {
    var u = needAdmin(c), s = data(c).settings, b = c.body;
    checkKeys(b, ['expected_updated_at', 'cost_expected_updated_at'].concat(Object.keys(TEXT), ['email', 'gstin', 'pan', 'logo_pos', 'quote_prefix', 'invoice_prefix', 'po_prefix', 'invoice_due_days', 'validity_days', 'default_discount_pct', 'gst_rate', 'gst_default_on', 'max_discount_pct_user', 'default_markup_pct']));
    checkLock(s, b);
    var set = {}, errs = {};
    Object.keys(TEXT).forEach(function (k) {
      if (b[k] === undefined) return;
      var v = str(b[k], k, TEXT[k], false);
      set[k] = v;
    });
    if (b.email !== undefined) { var e = str(b.email, 'email', 200, false); if (e && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) errs.email = 'That email does not look right.'; set.email = e; }
    if (b.gstin !== undefined) { var g = str(b.gstin, 'gstin', 15, false).toUpperCase(); if (g && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)) errs.gstin = 'That GSTIN does not look right.'; set.gstin = g; }
    if (b.pan !== undefined) { var pn = str(b.pan, 'pan', 10, false).toUpperCase(); if (pn && !/^[A-Z]{5}\d{4}[A-Z]$/.test(pn)) errs.pan = 'That PAN does not look right.'; set.pan = pn; }
    if (b.logo_pos !== undefined) { if (['left', 'right', 'center'].indexOf(b.logo_pos) < 0) errs.logo_pos = 'Left, right or center.'; else set.logo_pos = b.logo_pos; }
    ['quote_prefix', 'invoice_prefix', 'po_prefix'].forEach(function (k) {
      if (b[k] === undefined) return;
      if (!/^[A-Za-z0-9]([A-Za-z0-9-]{0,6}[A-Za-z0-9])?$/.test(String(b[k]))) errs[k] = '1-8 letters or digits, a hyphen only inside.'; else set[k] = b[k];
    });
    if (Object.keys(errs).length) throw bad('Please correct the highlighted fields.', errs);
    if (b.max_discount_pct_user !== undefined) set.max_discount_pct_user = num(b.max_discount_pct_user, 'max_discount_pct_user', 0, 100, false, 'The discount limit must be 0-100.');
    if (b.invoice_due_days !== undefined) set.invoice_due_days = num(b.invoice_due_days, 'invoice_due_days', 0, 365, true, 'Due days must be 0-365.');
    if (b.validity_days !== undefined) set.validity_days = num(b.validity_days, 'validity_days', 1, 3650, true, 'Quote validity must be 1-3650 days.');
    if (b.default_discount_pct !== undefined) set.default_discount_pct = num(b.default_discount_pct, 'default_discount_pct', 0, 100, false, 'The default discount must be 0-100.');
    if (b.gst_rate !== undefined) set.gst_rate = num(b.gst_rate, 'gst_rate', 0, 100, false, 'GST rate must be 0-100.');
    if (b.gst_default_on !== undefined) { if (typeof b.gst_default_on !== 'boolean') throw bad('GST on by default must be true or false.', field('gst_default_on', 'true or false.')); set.gst_default_on = b.gst_default_on; }
    var markup;
    if (b.default_markup_pct !== undefined) markup = num(b.default_markup_pct, 'default_markup_pct', 0, 1000, false, 'The markup must be 0-1000.');
    if (!Object.keys(set).length && markup === undefined) throw bad('Nothing to update');
    if (markup !== undefined) {                                  /* the cost-side row first: a stale stamp there stops everything before any change is made */
      var cs = data(c).costSettings;
      checkLock({ updated_at: cs.cost_updated_at }, { expected_updated_at: b.cost_expected_updated_at });
      cs.default_markup_pct = markup; cs.cost_updated_at = stampNow();
    }
    if (Object.keys(set).length) { Object.assign(s, set); s.updated_at = stampNow(); }
    api.audit(c, 'update_settings', 'company_settings', api.cid(c), { fields: Object.keys(set).concat(markup !== undefined ? ['default_markup_pct'] : []) });
    return out(c, u);
  });

  /* ---- logo ---- */
  var LOGO_MAX = 1048576;
  function sniff(buf) {
    if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) {
      var w = buf.length >= 24 ? buf.readUInt32BE(16) : 0, h = buf.length >= 24 ? buf.readUInt32BE(20) : 0;
      return { mime: 'image/png', w: w, h: h };
    }
    if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', w: 0, h: 0 };
    if (buf.length >= 12 && buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WEBP') return { mime: 'image/webp', w: 0, h: 0 };
    return null;
  }
  route('GET', 'settings/logo', function (c) {
    needUser(c);
    var lg = data(c).logo; if (!lg) throw notFound('No logo');
    return { _raw: lg.data, type: lg.mime };
  });
  route('POST', 'settings/logo', function (c) {
    needAdmin(c);
    if (!c.multi) throw bad('Send the logo as a file (multipart form).');
    var f = c.multi.files.file;
    checkLock(data(c).settings, { expected_updated_at: c.multi.fields.expected_updated_at });
    if (!f) throw bad('Choose a logo file.', field('file', 'Required.'));
    if (f.size > LOGO_MAX) throw bad('The logo is larger than 1 MB.', field('file', 'At most 1 MB.'));
    var kind = sniff(f.data);                                   /* the file's own bytes decide, never the name or the type the browser sent (SVG is refused) */
    if (!kind) throw bad('The logo must be a PNG, JPEG or WebP picture.', field('file', 'PNG, JPEG or WebP only.'));
    if (kind.w > 4000 || kind.h > 4000) throw bad('The logo is larger than 4000 x 4000 pixels.', field('file', 'At most 4000 x 4000 px.'));
    data(c).logo = { mime: kind.mime, data: Buffer.from(f.data) };
    var s = data(c).settings; s.has_logo = true; s.updated_at = stampNow();
    api.audit(c, 'upload_logo', 'company_settings', api.cid(c), { bytes: f.size, mime: kind.mime });
    return { _status: 201, body: { has_logo: true, updated_at: s.updated_at } };
  });
  route('DELETE', 'settings/logo', function (c) {
    needAdmin(c); checkKeys(c.body, ['expected_updated_at']);
    var s = data(c).settings; checkLock(s, c.body);
    data(c).logo = null; s.has_logo = false; s.updated_at = stampNow();
    api.audit(c, 'remove_logo', 'company_settings', api.cid(c));
    return { _status: 204 };
  });
};
