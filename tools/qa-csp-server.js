#!/usr/bin/env node
/* QA helper: serves the repository (static) with the LIVE Content-Security-Policy header of deploy/nginx/snippets/estimator-security-headers.conf and
   forwards /api/* to the mock, so the real app and manual.html run under the same CSP as on the server.   DEV TOOL, never shipped.
     node tools/qa-csp-server.js [port 8874] [mockPort 8873]       logs every request path to  GET /__log  (JSON) and clears with POST /__log/clear */
'use strict';
var http = require('http'), fs = require('fs'), path = require('path');
var REPO = path.resolve(__dirname, '..');
var PORT = +(process.argv[2] || 8874), MOCK = +(process.argv[3] || 8873);
var conf = fs.readFileSync(path.join(REPO, 'deploy/nginx/snippets/estimator-security-headers.conf'), 'utf8');
var CSP = (/add_header Content-Security-Policy "([^"]+)"/.exec(conf) || [])[1];
if (!CSP) throw new Error('CSP not found');
var MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.json': 'application/json', '.txt': 'text/plain' };
var log = [];
http.createServer(function (req, res) {
  var u = new URL(req.url, 'http://x'), p = decodeURIComponent(u.pathname);
  if (p === '/__log') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(log)); }
  if (p === '/__log/clear') { log.length = 0; res.writeHead(200); return res.end('ok'); }
  log.push(req.method + ' ' + p);
  if (p.indexOf('/api/') === 0) {
    var h = Object.assign({}, req.headers, { host: '127.0.0.1:' + MOCK }); if (h.origin) h.origin = 'http://127.0.0.1:' + MOCK;
    var pr = http.request({ host: '127.0.0.1', port: MOCK, path: req.url, method: req.method, headers: h }, function (r) { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    pr.on('error', function () { res.writeHead(502); res.end('mock down'); });
    return req.pipe(pr);
  }
  if (p === '/') p = '/index.html';
  var full = path.resolve(REPO, '.' + p);
  var top = p.split('/')[1];
  var blocked = /^(tools|tests|docs|db|api|reference|deploy|node_modules|phase3|\.)/.test(top) && !(top === 'docs' && /^\/docs\/assets\/gifs\//.test(p));
  if (blocked || full.indexOf(REPO) !== 0 || !fs.existsSync(full) || !fs.statSync(full).isFile()) { res.writeHead(404, { 'Content-Security-Policy': CSP }); return res.end('no'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream', 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
  fs.createReadStream(full).pipe(res);
}).listen(PORT, '127.0.0.1', function () { console.log('qa-csp-server on ' + PORT + ' -> mock ' + MOCK); });
