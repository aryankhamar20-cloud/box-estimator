'use strict';
/* spec-fields plugin: GET / PUT spec-fields, the BOM specification fields of a company (docs/SPEC_MASTER_CONTRACT.md).
 * Stand-in of api/routes/masters.php: the same lock and "nothing is removed" rules; the field by field checks are the server's. */
module.exports.register = function register(api) {
  var route = api.route, needUser = api.needUser, needMgr = api.needMgr, data = api.data, bad = api.bad, conflict = api.conflict, stampNow = api.stampNow, clone = api.clone;
  var STALE = 'Someone else changed this while you were editing it. Reload it and try again.';
  var SECTIONS = ['General', 'Input', 'Input protection', 'Output', 'Output protection', 'Earthing and wiring', 'Metering and monitoring', 'Enclosure', 'Quality and compliance',
    'Protection', 'SPD', 'Other'];
  function out(s) { return { available: true, fields: s ? clone(s.fields) : null, updated_at: s ? s.updated_at : null }; }
  route('GET', 'spec-fields', function (c) { needUser(c); return out(data(c).spec); });
  route('PUT', 'spec-fields', function (c) {
    needMgr(c);
    var b = c.body || {}, now = data(c).spec, list = b.fields;
    if (!Array.isArray(list) || !list.length || list.length > 100) throw bad('Specifications must be a list of 1 to 100 fields.');
    if (list.some(function (x) { return !x || SECTIONS.indexOf(x.section) < 0; })) throw bad('Unknown section.');
    if ((now ? now.updated_at : null) !== (b.expected_updated_at || null)) throw conflict(STALE, 'stale');
    if (now && now.fields.some(function (f) { return !list.some(function (x) { return x.key === f.key; }); })) throw bad('A specification cannot be removed. Hide it instead.');
    data(c).spec = { fields: clone(list), updated_at: stampNow() };
    return out(data(c).spec);
  });
};
