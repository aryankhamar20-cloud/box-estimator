'use strict';
/* Shared by tests/mock-api.test.js, tests/store.test.js, tests/login-ui.test.js:
 *   startMock()            -> { url, close(), state() }   the mock API (tools/mock-api.js) on a free port
 *   jarFetch()             -> a fetch() that keeps cookies like a browser (Node's fetch has no cookie jar)
 *   ACCOUNTS               the fake mock accounts
 */
var path = require('path');
var mock = require(path.join(__dirname, '..', 'tools', 'mock-api.js'));

var ACCOUNTS = {
  admin: { email: 'admin@mock.test', password: 'mock-admin-pass-1' },
  manager: { email: 'manager@mock.test', password: 'mock-manager-pass-1' },
  user: { email: 'user@mock.test', password: 'mock-user-pass-1' }
};

function jarFetch() {
  var jar = {};
  var f = function (url, init) {
    init = init || {};
    var headers = Object.assign({}, init.headers || {});
    var c = Object.keys(jar).map(function (k) { return k + '=' + jar[k]; }).join('; ');
    if (c) headers.Cookie = c;
    return fetch(url, Object.assign({}, init, { headers: headers })).then(function (res) {
      var set = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
      set.forEach(function (line) {
        var kv = line.split(';')[0], i = kv.indexOf('=');
        var name = kv.slice(0, i), val = kv.slice(i + 1);
        if (/Max-Age=0/i.test(line) || val === '') delete jar[name]; else jar[name] = val;
      });
      return res;
    });
  };
  f.jar = jar;
  return f;
}

/* a tiny API client for the tests: one cookie jar, keeps the csrf token + active company of its login
     var c = await login(base, 'manager');  c.req('POST', 'quotes', {quote: {...}}) -> { status, body, headers, text } */
function makeClient(base) {
  var f = jarFetch(), csrf = null, company = null;
  var c = {
    f: f,
    req: function (method, path, body, extra) {
      extra = extra || {};
      var h = Object.assign({ 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, extra.headers || {});
      if (body !== undefined) h['Content-Type'] = 'application/json';
      if (csrf && method !== 'GET' && !extra.noCsrf) h['X-CSRF-Token'] = csrf;
      if (company !== null && !extra.noCompany) h['X-Estimator-Company'] = String(company);
      Object.keys(h).forEach(function (k) { if (h[k] === '') delete h[k]; });
      return f(base + '/api/' + path, { method: method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }).then(function (res) {
        return res.text().then(function (text) { var j = null; try { j = text ? JSON.parse(text) : null; } catch (e) { /* not json */ } return { status: res.status, body: j, headers: res.headers, text: text }; });
      });
    },
    login: function (who) {
      return c.req('POST', 'auth/login', ACCOUNTS[who], { noCompany: true }).then(function (r) { if (r.status === 200) { csrf = r.body.csrf_token; company = r.body.active_company_id; } return r; });
    },
    loginWith: function (email, password) {      /* any account (e.g. a user the test just created) */
      return c.req('POST', 'auth/login', { email: email, password: password }, { noCompany: true }).then(function (r) { if (r.status === 200) { csrf = r.body.csrf_token; company = r.body.active_company_id; } return r; });
    },
    setCompany: function (id) { company = id; },
    setCsrf: function (t) { csrf = t; }
  };
  return c;
}
function login(base, who) { var c = makeClient(base); return c.login(who).then(function (r) { if (r.status !== 200) throw new Error(who + ' login failed: ' + r.status); return c; }); }

function startMock(opts) { return mock.start(0, opts); }

module.exports = { startMock: startMock, jarFetch: jarFetch, ACCOUNTS: ACCOUNTS, makeClient: makeClient, login: login };
