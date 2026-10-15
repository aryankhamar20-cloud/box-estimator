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

function startMock(opts) { return mock.start(0, opts); }

module.exports = { startMock: startMock, jarFetch: jarFetch, ACCOUNTS: ACCOUNTS };
