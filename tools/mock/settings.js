'use strict';
/* settings plugin: GET settings (cost roles also see default markup), PATCH settings (admin, two locks: settings + cost). Per company: bucket.settings, bucket.costSettings.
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
      stampNow = api.stampNow,
      clone = api.clone;
  api.seedCompany(function (bucket, company) {
    bucket.settings = { legal_name: company.name, tagline: '', address: '', phone: '', email: '', gstin: '', quote_prefix: 'Q', invoice_prefix: 'INV', po_prefix: 'PO',
      invoice_due_days: 30, gst_rate: 18, gst_default_on: true, max_discount_pct_user: 0, has_logo: false, updated_at: api.T0 };
    bucket.costSettings = { default_markup_pct: 20, cost_updated_at: api.T0 };
  });
  route('GET', 'settings', function (c) {
    var u = needUser(c), s = clone(data(c).settings);
    if (canCost(u)) { s.default_markup_pct = data(c).costSettings.default_markup_pct; s.cost_updated_at = data(c).costSettings.cost_updated_at; }
    return s;
  });
  route('PATCH', 'settings', function (c) {
    needAdmin(c);
    var s = data(c).settings, b = c.body;
    checkKeys(b, ['expected_updated_at', 'cost_expected_updated_at', 'legal_name', 'tagline', 'address', 'phone', 'email', 'gstin', 'quote_prefix', 'invoice_prefix', 'po_prefix', 'invoice_due_days', 'gst_rate', 'gst_default_on', 'max_discount_pct_user', 'default_markup_pct']);
    checkLock(s, b);
    ['legal_name', 'tagline', 'address', 'phone', 'email'].forEach(function (k) { if (b[k] !== undefined) s[k] = str(b[k], k, 300, false); });
    if (b.gstin !== undefined) { var g = str(b.gstin, 'gstin', 15, false); if (g && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)) throw bad('That GSTIN does not look right.', field('gstin', 'That GSTIN does not look right.')); s.gstin = g; }
    ['quote_prefix', 'invoice_prefix', 'po_prefix'].forEach(function (k) { if (b[k] !== undefined) { if (!/^[A-Z0-9]{1,6}$/.test(String(b[k]))) throw bad('Prefix: 1-6 letters or digits (A-Z, 0-9).', field(k, '1-6 of A-Z, 0-9.')); s[k] = b[k]; } });
    if (b.max_discount_pct_user !== undefined) { if (typeof b.max_discount_pct_user !== 'number' || b.max_discount_pct_user < 0 || b.max_discount_pct_user > 100) throw bad('The discount limit must be 0-100.', field('max_discount_pct_user', '0-100.')); s.max_discount_pct_user = b.max_discount_pct_user; }
    if (b.invoice_due_days !== undefined) { if (!Number.isInteger(b.invoice_due_days) || b.invoice_due_days < 0 || b.invoice_due_days > 365) throw bad('Due days must be 0-365.', field('invoice_due_days', '0-365.')); s.invoice_due_days = b.invoice_due_days; }
    if (b.gst_default_on !== undefined) s.gst_default_on = !!b.gst_default_on;
    if (b.gst_rate !== undefined) { if (typeof b.gst_rate !== 'number' || b.gst_rate < 0 || b.gst_rate > 100) throw bad('GST rate must be 0-100.', field('gst_rate', '0-100.')); s.gst_rate = b.gst_rate; }
    if (b.default_markup_pct !== undefined) {
      var cs = data(c).costSettings; checkLock({ updated_at: cs.cost_updated_at }, { expected_updated_at: b.cost_expected_updated_at });
      cs.default_markup_pct = b.default_markup_pct; cs.cost_updated_at = stampNow();
    }
    s.updated_at = stampNow();
    return s;
  });
};
