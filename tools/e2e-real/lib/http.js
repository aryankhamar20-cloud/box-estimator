'use strict';
/*
 * HTTP client for the harness: a stand-in for the browser (cookie jar, CSRF token, X-Requested-With, X-Estimator-Company)
 * plus plain JSON calls for the Supabase service endpoints. node:http / node:https only, no npm packages.
 */
var http = require('http'), https = require('https'), crypto = require('crypto');
var out = require('./out');

/** One answer. */
function Res(status, headers, buf, cookies) {
  this.status = status;
  this.headers = headers;                 // lower-case names; a repeated header is joined with ", "
  this.buf = buf;                         // Buffer
  this.cookies = cookies || [];           // raw Set-Cookie lines
  this._text = null; this._json = undefined;
}
Object.defineProperty(Res.prototype, 'text', { get: function () { if (this._text === null) this._text = this.buf.toString('utf8'); return this._text; } });
Object.defineProperty(Res.prototype, 'json', {
  get: function () {
    if (this._json === undefined) { try { this._json = JSON.parse(this.text); } catch (e) { this._json = null; } }
    return this._json;
  }
});
Res.prototype.error = function () { var j = this.json; return j && typeof j === 'object' && typeof j.error === 'string' ? j.error : ''; };
Res.prototype.code = function () { var j = this.json; return j && typeof j === 'object' && typeof j.code === 'string' ? j.code : ''; };
Res.prototype.sha256 = function () { return crypto.createHash('sha256').update(this.buf).digest('hex'); };
Res.prototype.brief = function () { return 'HTTP ' + this.status + (this.error() ? ' "' + this.error().slice(0, 120) + '"' : ''); };

/** Low level: one request, returns Res. */
function raw(method, urlStr, opts) {
  opts = opts || {};
  var u = new URL(urlStr);
  var lib = u.protocol === 'https:' ? https : http;
  var headers = Object.assign({}, opts.headers || {});
  var body = opts.body;
  if (body !== undefined && body !== null && !Buffer.isBuffer(body)) body = Buffer.from(String(body), 'utf8');
  if (body) headers['Content-Length'] = body.length;
  return new Promise(function (resolve, reject) {
    var req = lib.request({ method: method, hostname: u.hostname, port: u.port || (u.protocol === 'https:' ? 443 : 80), path: u.pathname + u.search,
                            headers: headers, timeout: opts.timeout || 60000, agent: false }, function (res) {
      var chunks = [];
      res.on('data', function (d) { chunks.push(d); });
      res.on('end', function () {
        var h = {}, cookies = [];
        Object.keys(res.headers).forEach(function (k) {
          var v = res.headers[k];
          if (k === 'set-cookie') { cookies = v.slice(); h[k] = v.join(', '); } else h[k] = Array.isArray(v) ? v.join(', ') : v;
        });
        resolve(new Res(res.statusCode, h, Buffer.concat(chunks), cookies));
      });
    });
    req.on('timeout', function () { req.destroy(new Error('timeout after ' + (opts.timeout || 60000) + ' ms: ' + method + ' ' + u.pathname)); });
    req.on('error', function (e) { reject(new Error(method + ' ' + u.host + u.pathname + ': ' + (e.code || e.message))); });
    if (body) req.write(body);
    req.end();
  });
}

/** JSON call with extra headers; used for the Supabase service endpoints. */
function jsonCall(method, urlStr, payload, headers, timeout) {
  var h = Object.assign({ Accept: 'application/json' }, headers || {});
  var body = null;
  if (payload !== undefined && payload !== null) { body = JSON.stringify(payload); h['Content-Type'] = 'application/json'; }
  return raw(method, urlStr, { headers: h, body: body, timeout: timeout });
}

/** multipart/form-data by hand (so an attack file can be sent exactly as crafted). parts: [{name, value} | {name, filename, type, data:Buffer}] */
function multipart(parts) {
  var boundary = '----e2e' + crypto.randomBytes(12).toString('hex');
  var chunks = [];
  parts.forEach(function (p) {
    var head = '--' + boundary + '\r\nContent-Disposition: form-data; name="' + p.name + '"' + (p.filename !== undefined ? '; filename="' + p.filename + '"' : '') + '\r\n';
    if (p.type) head += 'Content-Type: ' + p.type + '\r\n';
    chunks.push(Buffer.from(head + '\r\n', 'utf8'), Buffer.isBuffer(p.data) ? p.data : Buffer.from(String(p.value === undefined ? '' : p.value), 'utf8'), Buffer.from('\r\n', 'utf8'));
  });
  chunks.push(Buffer.from('--' + boundary + '--\r\n', 'utf8'));
  return { contentType: 'multipart/form-data; boundary=' + boundary, body: Buffer.concat(chunks) };
}

/**
 * A browser stand-in for the Box Estimator API.
 *   base         http://127.0.0.1:<port>
 *   label        name for messages ("manager1#2")
 *   role         'admin' | 'manager' | 'user' | null; role 'user' runs the cost scan on every answer (see onResponse)
 *   safety       { companies:Set<number> } every X-Estimator-Company must be in it (the sandbox)
 *   onResponse   function(client, method, path, res) called for every answer
 */
function Client(base, o) {
  o = o || {};
  this.base = base.replace(/\/+$/, '');
  this.label = o.label || 'anon';
  this.role = o.role || null;
  this.safety = o.safety || null;
  this.onResponse = o.onResponse || null;
  this.slot = o.slot || null;          // async function awaited before every sign-in attempt (Supabase limits sign-ins per IP)
  this.cookie = '';                    // "estimator_session=<id>"
  this.cookieLines = [];               // the raw Set-Cookie lines of the last sign-in (for flag checks)
  this.csrf = null;
  this.company = null;                 // sent as X-Estimator-Company
  this.calls = 0;
}

Client.prototype.request = function (method, p, o) {
  o = o || {};
  var self = this;
  var path = String(p).replace(/^\/+/, '');
  var h = { Accept: o.accept || 'application/json' };
  var write = method !== 'GET' && method !== 'HEAD';
  if (this.cookie && !o.noCookie) h.Cookie = this.cookie;
  if (write && !o.noXrw) h['X-Requested-With'] = 'XMLHttpRequest';
  if (write && this.csrf && !o.noCsrf) h['X-CSRF-Token'] = o.csrf !== undefined ? o.csrf : this.csrf;
  var company = o.company !== undefined ? o.company : this.company;
  if (company !== null && company !== undefined && company !== false && !o.noCompany) {
    if (self.safety && !self.safety.companies.has(Number(company)) && !o.allowForeign) {
      throw new Error('SAFETY: refusing to send X-Estimator-Company ' + company + ' (not one of the test companies of this run)');
    }
    h['X-Estimator-Company'] = String(company);
  }
  if (path === 'companies/switch' && o.json && self.safety && !self.safety.companies.has(Number(o.json.company_id)) && !o.allowForeign) {
    throw new Error('SAFETY: refusing to switch to company ' + o.json.company_id + ' (not one of the test companies of this run)');
  }
  var body = null;
  if (o.multipart) { h['Content-Type'] = o.multipart.contentType; body = o.multipart.body; }
  else if (o.rawBody !== undefined) { h['Content-Type'] = o.contentType || 'application/json'; body = o.rawBody; }
  else if (o.json !== undefined) { h['Content-Type'] = o.contentType || 'application/json'; body = JSON.stringify(o.json); }
  if (o.headers) Object.keys(o.headers).forEach(function (k) { if (o.headers[k] === null) delete h[k]; else h[k] = o.headers[k]; });
  var url = this.base + '/api/' + path + (o.query ? '?' + new URLSearchParams(o.query).toString() : '');
  this.calls++;
  if (path === 'auth/login' && this.slot) return this.slot().then(function () { return self._send(method, url, h, body, o, path); });
  return this._send(method, url, h, body, o, path);
};
Client.prototype._send = function (method, url, h, body, o, path) {
  var self = this;
  return raw(method, url, { headers: h, body: body, timeout: o.timeout }).then(function (res) {
    for (var i = 0; i < res.cookies.length; i++) {
      var c = res.cookies[i];
      if (c.indexOf('estimator_session=') !== 0) continue;
      var kv = c.split(';')[0];
      var gone = kv === 'estimator_session=deleted' || kv === 'estimator_session=' || /Max-Age=0/i.test(c) || /expires=Thu, 01[ -]Jan[ -]1970/i.test(c);
      self.cookie = gone ? '' : kv;
      if (!gone) out.hide(kv.slice('estimator_session='.length));
      self.cookieLines = res.cookies.slice();
    }
    if (self.onResponse && !o.noScan) self.onResponse(self, method, path, res);
    return res;
  });
};
Client.prototype.get = function (p, o) { return this.request('GET', p, o); };
Client.prototype.post = function (p, json, o) { return this.request('POST', p, Object.assign({ json: json === undefined ? {} : json }, o || {})); };
Client.prototype.put = function (p, json, o) { return this.request('PUT', p, Object.assign({ json: json === undefined ? {} : json }, o || {})); };
Client.prototype.patch = function (p, json, o) { return this.request('PATCH', p, Object.assign({ json: json === undefined ? {} : json }, o || {})); };
Client.prototype.del = function (p, json, o) { return this.request('DELETE', p, Object.assign(json === undefined ? {} : { json: json }, o || {})); };

Client.prototype.delete = Client.prototype.del;

/** Signs in like the browser: keeps the cookie and the CSRF token and names the active company (the Store sends it on every call). */
Client.prototype.login = function (email, password, o) {
  var self = this;
  return this.post('auth/login', { email: email, password: password }, o).then(function (res) {
    var j = res.json;
    if (res.status === 200 && j && typeof j.csrf_token === 'string') {
      self.csrf = j.csrf_token; out.hide(j.csrf_token);
      self.company = Number.isInteger(j.active_company_id) ? j.active_company_id : null;
      self.profile = j;
      // an administrator opens every company, so the server may start them in a real one: that id is never sent, the caller switches first
      self.startedOutside = !!(self.safety && self.company !== null && !self.safety.companies.has(self.company));
      if (self.startedOutside) self.company = null;
    }
    return res;
  });
};

/** An upload as the browser sends it. fields = {name:value}; file = {name, type, data:Buffer}. */
Client.prototype.upload = function (p, file, fields, o) {
  var parts = Object.keys(fields || {}).map(function (k) { return { name: k, value: fields[k] }; });
  if (file) parts.push({ name: file.field || 'file', filename: file.name, type: file.type, data: file.data });
  return this.request('POST', p, Object.assign({ multipart: multipart(parts) }, o || {}));
};

module.exports = { Client: Client, Res: Res, raw: raw, jsonCall: jsonCall, multipart: multipart };
