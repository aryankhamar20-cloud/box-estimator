'use strict';
/*
 * Everything the harness does with the SERVICE key, in one place so it can be read in a minute:
 *   - the four estimator.e2e_* functions (create a flagged test company, the first fake admin, inventory, cleanup)
 *   - the Auth admin API: create / delete a FAKE login (only ever an e2e-<hex>-<name>@e2e.invalid address)
 *   - the Storage API: list / delete the files of the test companies (only below "<test company id>/")
 * It never reads or writes business tables. The key lives in this object's closure and is hidden from every print.
 */
var h = require('./http');
var out = require('./out');

var FAKE_EMAIL = /^e2e-[0-9a-f]{6}-[a-z0-9]{1,20}@e2e\.invalid$/;

function Support(url, key) {
  this.url = url.replace(/\/+$/, '');
  var headers = { apikey: key, Authorization: 'Bearer ' + key };
  this._h = function (extra) { return Object.assign({}, headers, extra || {}); };
}

function fail(what, res) {
  var detail = '';
  var j = res.json;
  if (j && typeof j === 'object') detail = String(j.message || j.msg || j.error_description || j.error || '').slice(0, 200);
  var e = new Error(what + ' failed (HTTP ' + res.status + (detail ? ': ' + out.redact(detail) : '') + ')');
  e.status = res.status;
  e.code = j && j.code;
  return e;
}

/** POST /rest/v1/rpc/<fn> in schema estimator, as the service role. Returns the decoded body. */
Support.prototype.rpc = async function (fn, args) {
  var res = await h.jsonCall('POST', this.url + '/rest/v1/rpc/' + fn, args || {}, this._h({ 'Content-Profile': 'estimator', 'Accept-Profile': 'estimator' }));
  if (res.status >= 400) {
    var err = fail('rpc ' + fn, res);
    if (res.status === 404 || err.code === 'PGRST202') err.missing = true;
    throw err;
  }
  return res.json;
};

Support.prototype.inventory = function (prefix) { return this.rpc('e2e_inventory', { p_prefix: prefix }); };
Support.prototype.makeCompany = function (name) { return this.rpc('e2e_make_company', { p_name: name }); };
Support.prototype.makeAdmin = function (userId, email, companyId) { return this.rpc('e2e_make_admin', { p_user: userId, p_email: email, p_company: companyId }); };
Support.prototype.cleanup = function (prefix) { return this.rpc('e2e_cleanup', { p_prefix: prefix }); };

/** A fake login in Supabase Auth (confirmed, so it can sign in at once). Only addresses of the fake pattern. */
Support.prototype.authCreate = async function (email, password) {
  if (!FAKE_EMAIL.test(email)) throw new Error('SAFETY: refusing to create an Auth login for "' + email + '" (not an e2e fake address)');
  var res = await h.jsonCall('POST', this.url + '/auth/v1/admin/users', { email: email, password: password, email_confirm: true }, this._h());
  if (res.status >= 400 || !res.json || !res.json.id) throw fail('create Auth login ' + email, res);
  return { id: String(res.json.id), email: email };
};

Support.prototype.authDelete = async function (id, email) {
  if (!FAKE_EMAIL.test(String(email || ''))) throw new Error('SAFETY: refusing to delete the Auth login "' + email + '" (not an e2e fake address)');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(String(id))) throw new Error('SAFETY: not a user id');
  var res = await h.jsonCall('DELETE', this.url + '/auth/v1/admin/users/' + id, null, this._h());
  if (res.status >= 400 && res.status !== 404) throw fail('delete Auth login ' + email, res);
  return true;
};

/** Every object path below "<companyId>/" in the private bucket (the list call is one level deep, so it walks the folders). */
Support.prototype.storageFiles = async function (companyId) {
  var self = this, files = [];
  if (!Number.isInteger(companyId) || companyId < 1) throw new Error('SAFETY: storage listing needs a company id');
  async function walk(prefix, depth) {
    if (depth > 5) return;
    var offset = 0;
    for (;;) {
      var res = await h.jsonCall('POST', self.url + '/storage/v1/object/list/estimator-files',
        { prefix: prefix, limit: 100, offset: offset, sortBy: { column: 'name', order: 'asc' } }, self._h());
      if (res.status >= 400) throw fail('storage list ' + prefix, res);
      var items = Array.isArray(res.json) ? res.json : [];
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (!it || typeof it.name !== 'string') continue;
        var full = prefix + it.name;
        if (it.id === null || it.id === undefined) await walk(full + '/', depth + 1);       // a folder
        else files.push(full);
      }
      if (items.length < 100) break;
      offset += 100;
    }
  }
  await walk(companyId + '/', 0);
  return files;
};

Support.prototype.storageDelete = async function (companyId, paths) {
  if (!paths.length) return 0;
  paths.forEach(function (p) { if (p.indexOf(companyId + '/') !== 0 || p.indexOf('..') >= 0) throw new Error('SAFETY: refusing to delete a storage path outside company ' + companyId + ': ' + p); });
  var done = 0;
  for (var i = 0; i < paths.length; i += 100) {
    var chunk = paths.slice(i, i + 100);
    var res = await h.jsonCall('DELETE', this.url + '/storage/v1/object/estimator-files', { prefixes: chunk }, this._h());
    if (res.status >= 400) throw fail('storage delete', res);
    done += chunk.length;
  }
  return done;
};

module.exports = { Support: Support, FAKE_EMAIL: FAKE_EMAIL };
