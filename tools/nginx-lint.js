#!/usr/bin/env node
/*
 * Box Estimator - nginx config linter (no dependencies, Node 14+).         DEV TOOL, never shipped.
 *
 *   node tools/nginx-lint.js [--root DIR]        default: the repository this file is in
 *
 * nginx itself is not installed on the development PC, so `nginx -t` cannot run here. This script reads the files in
 * deploy/nginx/ as text and checks what can be checked without nginx:
 *   - braces balanced, every directive ends with ; or opens a block, quotes closed
 *   - the REQUIRED directives are present (headers, CSP with the right hash, HSTS without includeSubDomains, deny rules for
 *     dotfiles / config / db / tests / tools / docs, the API handed to PHP-FPM, body-size limits, gzip, cache map, http -> https)
 *   - the FORBIDDEN things are absent (unsafe-eval, includeSubDomains, preload, autoindex on, old TLS, an add_header inside a
 *     location without the security include, try_files under /api/, a body limit above 8m, trust in X-Forwarded-For ...)
 * `nginx -t` on the server stays the real test (docs/GO_LIVE_CHECKLIST.md); this catches the mistakes made here before they travel.
 *
 * Exit code 0 = clean, 1 = findings, 2 = bad usage / file missing. The same checks are exported as lint(files, opts) for tests/nginx-lint.test.js.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');

/* ------------------------------------------------------------------ */
/* tokenizer + tree                                                     */
/* ------------------------------------------------------------------ */
function tokenize(text, findings, file) {
  var toks = [], i = 0, line = 1, n = text.length;
  while (i < n) {
    var ch = text[i];
    if (ch === '\n') { line++; i++; continue; }
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '#') { while (i < n && text[i] !== '\n') i++; continue; }
    if (ch === '{' || ch === '}' || ch === ';') { toks.push({ t: ch, line: line }); i++; continue; }
    var word = '', start = line, quoted = false;
    while (i < n && !/[\s;{}]/.test(text[i])) {
      var c = text[i];
      if (c === '"' || c === "'") {
        quoted = true;
        var q = c; i++;
        while (i < n && text[i] !== q) { if (text[i] === '\\') { word += text[i]; i++; } if (text[i] === '\n') line++; word += text[i]; i++; }
        if (i >= n) { findings.push(file + ':' + start + ': a quote is never closed'); break; }
        i++;
        continue;
      }
      word += c; i++;
    }
    toks.push({ t: 'w', v: word, line: start, quoted: quoted });
  }
  return toks;
}
var DIRECTIVE_WORDS = ['add_header', 'fastcgi_param', 'fastcgi_pass', 'include', 'location', 'server', 'listen', 'return', 'root', 'try_files', 'gzip', 'server_name', 'ssl_certificate', 'client_max_body_size', 'fastcgi_hide_header', 'error_page', 'autoindex'];
function parse(toks, findings, file) {
  var root = { name: '', args: [], children: [], line: 0 }, stack = [root], cur = [];
  toks.forEach(function (tk) {
    var top = stack[stack.length - 1];
    if (tk.t === 'w') { cur.push(tk); return; }
    if (tk.t === ';') {
      if (!cur.length) { findings.push(file + ':' + tk.line + ': stray ;'); return; }
      /* a forgotten ; makes the next directive a string of arguments of this one */
      cur.slice(1).forEach(function (w) { if (!w.quoted && DIRECTIVE_WORDS.indexOf(w.v) >= 0 && cur[0].v !== 'map') findings.push(file + ':' + w.line + ': "' + w.v + '" follows "' + cur[0].v + '" on a line that is not closed with ;'); });
      top.children.push({ name: cur[0].v, args: cur.slice(1).map(function (w) { return w.v; }), line: cur[0].line, file: file });
      cur = []; return;
    }
    if (tk.t === '{') {
      if (!cur.length) { findings.push(file + ':' + tk.line + ': { without a directive'); cur = [{ v: '?', line: tk.line }]; }
      var node = { name: cur[0].v, args: cur.slice(1).map(function (w) { return w.v; }), children: [], line: cur[0].line, file: file };
      top.children.push(node); stack.push(node); cur = []; return;
    }
    if (tk.t === '}') {
      if (cur.length) { findings.push(file + ':' + cur[0].line + ': directive "' + cur[0].v + '" is not closed with ;'); cur = []; }
      if (stack.length === 1) { findings.push(file + ':' + tk.line + ': } without a matching {'); return; }
      stack.pop();
    }
  });
  if (cur.length) findings.push(file + ':' + cur[0].line + ': directive "' + cur[0].v + '" is not closed with ;');
  if (stack.length > 1) findings.push(file + ':' + stack[stack.length - 1].line + ': block "' + stack[stack.length - 1].name + '" is never closed (unbalanced braces)');
  return root;
}
function walk(node, fn, depth, parents) {
  parents = parents || [];
  (node.children || []).forEach(function (c) { fn(c, depth || 0, parents); if (c.children) walk(c, fn, (depth || 0) + 1, parents.concat([c])); });
}
function find(node, name, pred) {
  var out = [];
  walk(node, function (c) { if (c.name === name && (!pred || pred(c))) out.push(c); });
  return out;
}
function directChildren(node, name) { return (node.children || []).filter(function (c) { return c.name === name; }); }
function isServer(n) { return n.name === 'server' && n.children; }
function listens(server) { return directChildren(server, 'listen').map(function (l) { return l.args.join(' '); }); }

/* ------------------------------------------------------------------ */
/* the CSP hash of the inline scripts of index.html (same rule as tools/csp-hash.js)                     */
/* ------------------------------------------------------------------ */
function inlineScriptHashes(html) {
  var re = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi, m, out = [];
  while ((m = re.exec(html))) {
    if (/\btype\s*=\s*["'](?!text\/javascript|module)/i.test(m[1])) continue;
    out.push("'sha256-" + crypto.createHash('sha256').update(m[2], 'utf8').digest('base64') + "'");
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* lint: files = { vhost, bootstrap, headers, php } (text), opts.indexHtml (text)                         */
/* ------------------------------------------------------------------ */
function lint(files, opts) {
  opts = opts || {};
  var f = [];
  function need(cond, msg) { if (!cond) f.push(msg); }
  function forbid(cond, msg) { if (cond) f.push(msg); }
  var trees = {};
  ['vhost', 'bootstrap', 'headers', 'php'].forEach(function (k) {
    if (typeof files[k] !== 'string') { f.push('missing file: ' + k); return; }
    trees[k] = parse(tokenize(files[k], f, k), f, k);
  });
  if (f.length) return f;                                   /* a file that does not parse cannot be checked further */

  /* ---- headers snippet ---- */
  var hd = trees.headers;
  var heads = {};
  directChildren(hd, 'add_header').forEach(function (a) { var k = (a.args[0] || '').toLowerCase(); (heads[k] = heads[k] || []).push(a); });
  function headerValue(name) { return heads[name.toLowerCase()] ? (heads[name.toLowerCase()][0].args[1] || '') : null; }
  function alwaysSet(name) { return !!heads[name.toLowerCase()] && heads[name.toLowerCase()].every(function (a) { return a.args[2] === 'always'; }); }
  ['X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Permissions-Policy', 'Strict-Transport-Security', 'Content-Security-Policy',
   'Cross-Origin-Opener-Policy', 'Cross-Origin-Resource-Policy'].forEach(function (h) {
    need(heads[h.toLowerCase()], 'headers: ' + h + ' is missing');
    need(!heads[h.toLowerCase()] || heads[h.toLowerCase()].length === 1, 'headers: ' + h + ' is set more than once');
    need(!heads[h.toLowerCase()] || alwaysSet(h), 'headers: ' + h + ' needs "always" (otherwise error pages go out without it)');
  });
  need(headerValue('X-Content-Type-Options') === 'nosniff', 'headers: X-Content-Type-Options must be nosniff');
  need(/^DENY$/i.test(headerValue('X-Frame-Options') || ''), 'headers: X-Frame-Options must be DENY');
  need(/(^|\s)(same-origin|no-referrer|strict-origin)/.test(headerValue('Referrer-Policy') || ''), 'headers: Referrer-Policy must be same-origin, no-referrer or strict-origin');
  var pp = headerValue('Permissions-Policy') || '';
  ['camera=()', 'microphone=()', 'geolocation=()'].forEach(function (p) { need(pp.indexOf(p) >= 0, 'headers: Permissions-Policy must switch off ' + p.replace('=()', '')); });
  var hsts = headerValue('Strict-Transport-Security') || '';
  need(/^max-age=\d+$/.test(hsts), 'headers: HSTS must be exactly max-age=<seconds> (no includeSubDomains, no preload): ' + hsts);
  forbid(/includeSubDomains/i.test(hsts), 'headers: HSTS must NOT have includeSubDomains (the client owns sibling sub-domains such as wap / server)');
  forbid(/preload/i.test(hsts), 'headers: HSTS must NOT have preload');
  var csp = headerValue('Content-Security-Policy') || '';
  forbid(!!heads['content-security-policy-report-only'], 'headers: a Report-Only CSP is active as well; an enforced policy is the rule (swap the name only as a documented rollback)');
  var dirs = {};
  csp.split(';').forEach(function (p) { p = p.trim(); if (!p) return; var parts = p.split(/\s+/); dirs[parts[0]] = parts.slice(1); });
  function dirHas(d, v) { return (dirs[d] || []).indexOf(v) >= 0; }
  need(dirs['default-src'] && dirHas('default-src', "'self'") && dirs['default-src'].length === 1, "CSP: default-src must be 'self' only");
  need(dirHas('script-src', "'self'"), "CSP: script-src must contain 'self'");
  forbid(/'unsafe-eval'/.test(csp), "CSP: 'unsafe-eval' must not be there (the app has no eval)");
  forbid(dirHas('script-src', "'unsafe-inline'"), "CSP: script-src must not have 'unsafe-inline' (inline handlers are allowed through script-src-attr only)");
  need(dirHas('script-src-attr', "'unsafe-inline'"), "CSP: script-src-attr 'unsafe-inline' is expected while the inline on*= handlers exist (CEO decision)");
  need(dirHas('object-src', "'none'"), "CSP: object-src 'none'");
  need(dirHas('base-uri', "'self'"), "CSP: base-uri 'self'");
  need(dirHas('form-action', "'self'"), "CSP: form-action 'self'");
  need(dirHas('frame-ancestors', "'none'"), "CSP: frame-ancestors 'none' (it only works as a header)");
  need(dirHas('connect-src', "'self'") && (dirs['connect-src'] || []).length === 1, "CSP: connect-src must be 'self' only (the page talks to its own /api/)");
  need(dirs['frame-src'] && !dirHas('frame-src', 'data:') && !dirHas('frame-src', '*'), 'CSP: frame-src must be set and must not allow data: or *');
  need(dirs['upgrade-insecure-requests'] !== undefined, 'CSP: upgrade-insecure-requests');
  forbid(/(^|\s)\*(\s|;|$)/.test(csp) || /\shttps?:(\s|;|$)/.test(' ' + csp + ' '), 'CSP: no wildcard source and no bare http: / https: scheme');
  forbid(/https?:\/\/[a-z0-9]/i.test(csp), 'CSP: no external origin is needed (the app loads nothing from outside)');
  if (typeof opts.indexHtml === 'string') {
    var want = inlineScriptHashes(opts.indexHtml), have = (dirs['script-src'] || []).filter(function (s) { return /^'sha256-/.test(s); });
    want.forEach(function (h) { need(have.indexOf(h) >= 0, 'CSP: the hash of the inline script in index.html is ' + h + ' (run node tools/csp-hash.js); the policy has ' + (have.join(' ') || 'none')); });
    have.forEach(function (h) { need(want.indexOf(h) >= 0, 'CSP: ' + h + ' matches no inline script of index.html (stale hash; remove it)'); });
  }

  /* ---- PHP snippet ---- */
  var php = trees.php;
  var params = {};
  directChildren(php, 'fastcgi_param').forEach(function (p) { params[p.args[0]] = p.args[1]; });
  need(directChildren(php, 'fastcgi_pass').length === 1, 'php snippet: exactly one fastcgi_pass');
  need(/php[-_a-z]*82/.test((directChildren(php, 'fastcgi_pass')[0] || { args: [''] }).args[0]), 'php snippet: fastcgi_pass must be the PHP 8.2 socket');
  need(/\/api\/index\.php$/.test(params.SCRIPT_FILENAME || ''), 'php snippet: SCRIPT_FILENAME must be $document_root/api/index.php (every request runs the front controller)');
  need(/^\/www\/estimator\/estimator-config\.php$/.test(params.ESTIMATOR_CONFIG || ''), 'php snippet: ESTIMATOR_CONFIG must be /www/estimator/estimator-config.php (outside the web root)');
  forbid(params.MYSOLAR_CONFIG !== undefined, 'php snippet: MYSOLAR_CONFIG is the wrong variable name (api/lib/Config.php reads ESTIMATOR_CONFIG)');
  need(params.HTTP_PROXY === '', 'php snippet: HTTP_PROXY must be set empty (httpoxy)');
  need(directChildren(php, 'include').some(function (i) { return i.args[0] === 'fastcgi_params'; }), 'php snippet: include fastcgi_params');
  var hidden = directChildren(php, 'fastcgi_hide_header').map(function (h) { return h.args[0].toLowerCase(); });
  ['cache-control', 'x-content-type-options', 'referrer-policy'].forEach(function (h) { need(hidden.indexOf(h) >= 0, 'php snippet: fastcgi_hide_header ' + h + ' (nginx owns that header; never two copies)'); });
  forbid(find(php, 'try_files').length > 0, 'php snippet: try_files must not be used (nothing under /api/ is a file)');

  /* ---- bootstrap (port 80 only) ---- */
  var bs = trees.bootstrap, bsServers = find(bs, 'server');
  need(bsServers.length === 1, 'bootstrap: exactly one server block');
  forbid(find(bs, 'ssl_certificate').length > 0 || find(bs, 'fastcgi_pass').length > 0, 'bootstrap: must not mention a certificate or PHP (it exists before both do)');
  need(bsServers[0] && listens(bsServers[0]).join('|') === '80', 'bootstrap: listens on 80 only');
  need(find(bs, 'location', function (l) { return l.args.join(' ') === '^~ /.well-known/acme-challenge/'; }).length === 1, 'bootstrap: the acme-challenge location');
  need(find(bs, 'server_tokens', function (s) { return s.args[0] === 'off'; }).length === 1, 'bootstrap: server_tokens off');

  /* ---- the vhost ---- */
  var vh = trees.vhost;
  var servers = find(vh, 'server');
  need(servers.length === 2, 'vhost: two server blocks (http and https), found ' + servers.length);
  var http = servers.filter(function (s) { return listens(s).indexOf('80') >= 0; })[0];
  var https = servers.filter(function (s) { return listens(s).some(function (l) { return /^443\b/.test(l) && /\bssl\b/.test(l); }); })[0];
  need(!!http, 'vhost: a server listening on 80');
  need(!!https, 'vhost: a server listening on 443 ssl');
  var maps = find(vh, 'map');
  need(maps.some(function (m) { return m.args[1] === '$estimator_cache_control'; }), 'vhost: map ... $estimator_cache_control (a map variable name may exist only once on the server; the sales vhost owns $mysolar_cache_control)');
  forbid(maps.some(function (m) { return m.args[1] === '$mysolar_cache_control'; }), 'vhost: $mysolar_cache_control belongs to the sales vhost; re-using it makes nginx -t fail');
  var map = maps.filter(function (m) { return m.args[1] === '$estimator_cache_control'; })[0];
  if (map) {
    var rules = (map.children || []).map(function (c) { return c.name + ' ' + c.args.join(' '); });
    need(rules.some(function (r) { return /^~\^\/api\/\s+no-store$/.test(r); }), 'cache map: /api/ must be no-store');
    need(rules.some(function (r) { return /immutable/.test(r) && /\[0-9a-f\]/.test(r); }), 'cache map: ?v=<hash> js/css must be immutable (one year)');
    need(rules.some(function (r) { return /html/.test(r) && /no-cache/.test(r); }), 'cache map: html must be no-cache');
  }
  if (http) {
    need(directChildren(http, 'server_tokens').some(function (s) { return s.args[0] === 'off'; }), 'http server: server_tokens off');
    need(find(http, 'location', function (l) { return l.args.join(' ') === '^~ /.well-known/acme-challenge/'; }).length === 1, 'http server: the acme-challenge location');
    need(find(http, 'return', function (r) { return r.args[0] === '301' && /^https:\/\/\$host\$request_uri$/.test(r.args[1] || ''); }).length === 1, 'http server: 301 to https://$host$request_uri');
    forbid(find(http, 'fastcgi_pass').length > 0, 'http server: no PHP on port 80');
  }
  if (https) {
    function d(name) { return directChildren(https, name); }
    need(d('server_tokens').some(function (s) { return s.args[0] === 'off'; }), 'https server: server_tokens off');
    need(d('ssl_certificate').length === 1 && d('ssl_certificate_key').length === 1, 'https server: ssl_certificate and ssl_certificate_key');
    need(d('ssl_protocols').length === 1 && d('ssl_protocols')[0].args.join(' ') === 'TLSv1.2 TLSv1.3', 'https server: ssl_protocols TLSv1.2 TLSv1.3 only');
    need(d('root').length === 1 && /^\/www\/wwwroot\/estimator\./.test(d('root')[0].args[0]), 'https server: root /www/wwwroot/estimator.<domain>');
    need(d('autoindex').some(function (s) { return s.args[0] === 'off'; }), 'https server: autoindex off');
    need(d('gzip').some(function (s) { return s.args[0] === 'on'; }), 'https server: gzip on');
    need(d('gzip_types').length === 1 && /application\/javascript/.test(d('gzip_types')[0].args.join(' ')) && /text\/css/.test(d('gzip_types')[0].args.join(' ')) && /application\/json/.test(d('gzip_types')[0].args.join(' ')), 'https server: gzip_types must cover js, css and json');
    need(d('client_max_body_size').length === 1 && d('client_max_body_size')[0].args[0] === '1m', 'https server: client_max_body_size 1m at server level');
    need(d('error_page').some(function (e) { return e.args.join(' ') === '404 /index.html'; }), 'https server: error_page 404 /index.html (the status stays 404)');
    need(d('include').some(function (i) { return /estimator-security-headers\.conf$/.test(i.args[0]); }), 'https server: include estimator-security-headers.conf at server level');
    need(d('add_header').some(function (a) { return a.args[0] === 'Cache-Control' && a.args[1] === '$estimator_cache_control' && a.args[2] === 'always'; }), 'https server: add_header Cache-Control $estimator_cache_control always');
    need(d('access_log').length === 1 && d('error_log').length === 1, 'https server: access_log and error_log');

    /* locations */
    var locs = find(https, 'location');
    function locBy(pred) { return locs.filter(pred); }
    function key(l) { return l.args.join(' '); }
    /* an add_header inside a location drops every server-level one (nginx inheritance rule) unless the snippet is included there */
    locs.forEach(function (l) {
      var own = directChildren(l, 'add_header').length > 0;
      var inc = directChildren(l, 'include').some(function (i) { return /estimator-security-headers\.conf$/.test(i.args[0]); });
      forbid(own && !inc, 'https server: location ' + key(l) + ' has its own add_header without including the security headers (it would drop them all)');
    });
    need(locBy(function (l) { return /^~\s+\/\\\.\(\?!well-known\/\)$/.test(key(l)); }).length === 1, 'https server: a location denying dotfiles except /.well-known/');
    var denyDir = locBy(function (l) { return l.args[0] === '~*' && /\^\/\(/.test(l.args[1] || '') && /\bdb\b/.test(l.args[1]); })[0];
    need(!!denyDir, 'https server: a location denying db/ (and the other repository folders)');
    if (denyDir) ['supabase', 'db', 'tests', 'tools', 'docs', 'deploy', 'reference', 'node_modules'].forEach(function (w) { need(new RegExp('[(|]' + w + '[|)]').test(denyDir.args[1]), 'https server: the folder deny rule must list ' + w); });
    if (denyDir) need(find(denyDir, 'return', function (r) { return r.args[0] === '404'; }).length === 1, 'https server: the folder deny rule must return 404');
    var denyCfg = locBy(function (l) { return /estimator-config/.test(key(l)); })[0];
    need(!!denyCfg, 'https server: a location denying estimator-config.php');
    var denyExt = locBy(function (l) { return l.args[0] === '~*' && /\\\.\(/.test(l.args[1] || '') && /\bsql\b/.test(l.args[1]); })[0];
    need(!!denyExt, 'https server: a location denying source/backup extensions');
    if (denyExt) ['sql', 'md', 'log', 'example', 'env', 'sh'].forEach(function (w) { need(new RegExp('[(|]' + w + '[|)]').test(denyExt.args[1]), 'https server: the extension deny rule must list .' + w); });
    need(locBy(function (l) { return key(l) === '= /js/dev-seed.js'; }).length === 1, 'https server: = /js/dev-seed.js denied');
    need(locBy(function (l) { return key(l) === '~* \\.php$'; }).length === 1 && find(locBy(function (l) { return key(l) === '~* \\.php$'; })[0], 'return', function (r) { return r.args[0] === '404'; }).length === 1, 'https server: every other .php answers 404');
    var phpLoc = locBy(function (l) { return key(l) === '^~ /api/'; });
    need(phpLoc.length === 1, 'https server: location ^~ /api/ (the ^~ keeps the regex deny rules from taking API requests)');
    if (phpLoc.length === 1) {
      var api = phpLoc[0];
      need(directChildren(api, 'include').some(function (i) { return /estimator-php\.conf$/.test(i.args[0]); }), 'location /api/: include estimator-php.conf (fastcgi_pass to api/index.php)');
      forbid(find(api, 'try_files').length > 0, 'location /api/: try_files must not be used (nothing under /api/ is a file; every request runs index.php)');
      need(directChildren(api, 'client_max_body_size').some(function (c) { return c.args[0] === '1m'; }), 'location /api/: client_max_body_size 1m');
      var up = (api.children || []).filter(function (c) { return c.name === 'location'; });
      need(up.length === 1, 'location /api/: exactly one nested location (the upload routes)');
      if (up.length === 1) {
        var u = up[0];
        need(u.args[0] === '~' && /settings\/logo/.test(u.args[1]) && /customers\/\[0-9\]\+\/documents/.test(u.args[1]), 'nested upload location: must match settings/logo and customers/<id>/documents only');
        need(directChildren(u, 'client_max_body_size').some(function (c) { return c.args[0] === '8m'; }), 'nested upload location: client_max_body_size 8m');
        need(directChildren(u, 'include').some(function (i) { return /estimator-php\.conf$/.test(i.args[0]); }), 'nested upload location: include estimator-php.conf again (the handler must be named where the request is finally served)');
        forbid(/\.\*|\(\.\+\)|\^\/api\/\(/.test(u.args[1] || '') && !/settings\/logo/.test(u.args[1] || ''), 'nested upload location: pattern too wide');
      }
    }
    need(locBy(function (l) { return key(l) === '= /api'; }).length === 1, 'https server: = /api handed to PHP as well');
    need(locBy(function (l) { return key(l) === '/'; }).length === 1 && find(locBy(function (l) { return key(l) === '/'; })[0], 'try_files', function (t) { return t.args.join(' ') === '$uri $uri/ =404'; }).length === 1, 'https server: location / { try_files $uri $uri/ =404; }');
  }

  /* ---- things that must not be anywhere in the vhost ---- */
  var all = (files.vhost + '\n' + files.headers + '\n' + files.php).replace(/^\s*#.*$/gm, '');       /* comments may explain what is forbidden */
  forbid(/autoindex\s+on/.test(all), 'autoindex on');
  forbid(/server_tokens\s+on/.test(all), 'server_tokens on');
  forbid(/ssl_protocols[^;]*\b(SSLv\d|TLSv1(?!\.[23]))\b/.test(all), 'old TLS versions in ssl_protocols');
  forbid(/client_max_body_size\s+(?!1m\b|8m\b)\S+/.test(all), 'client_max_body_size other than 1m / 8m');
  forbid(/\bproxy_pass\b/.test(all), 'proxy_pass (the API is PHP-FPM, not a proxy)');
  forbid(/\balias\b/.test(all), 'alias (path traversal when combined with a regex location)');
  forbid(/X[-_]Forwarded[-_]For|X[-_]Real[-_]IP|set_real_ip_from/i.test(all), 'trust in X-Forwarded-For / real_ip: the sign-in throttle uses the connection address (REMOTE_ADDR)');
  forbid(/Access-Control-Allow-Origin/i.test(all), 'CORS headers: the API is same-origin only and never grants a preflight');
  forbid(/unsafe-eval/.test(all), "'unsafe-eval' anywhere");
  forbid(/includeSubDomains|;\s*preload/i.test(all), 'includeSubDomains / preload');
  forbid(/phpinfo|fastcgi_split_path_info|cgi\.fix_pathinfo/.test(all), 'path-info execution tricks');
  forbid(/\binclude\s+[^;]*\*[^;]*;/.test(all), 'wildcard include (a stray file would be loaded)');
  return f;
}

/* ------------------------------------------------------------------ */
/* CLI                                                                  */
/* ------------------------------------------------------------------ */
function readFiles(root) {
  var dir = path.join(root, 'deploy', 'nginx');
  var map = { vhost: path.join(dir, 'estimator.mysolarhome.net.conf'), bootstrap: path.join(dir, 'estimator.mysolarhome.net.bootstrap-80.conf'),
              headers: path.join(dir, 'snippets', 'estimator-security-headers.conf'), php: path.join(dir, 'snippets', 'estimator-php.conf') };
  var out = {}, missing = [];
  Object.keys(map).forEach(function (k) { if (fs.existsSync(map[k])) out[k] = fs.readFileSync(map[k], 'utf8'); else missing.push(map[k]); });
  return { files: out, missing: missing, indexHtml: fs.existsSync(path.join(root, 'index.html')) ? fs.readFileSync(path.join(root, 'index.html'), 'utf8') : undefined };
}
module.exports = { lint: lint, readFiles: readFiles, inlineScriptHashes: inlineScriptHashes };

if (require.main === module) {
  var root = path.resolve(__dirname, '..');
  for (var i = 2; i < process.argv.length; i++) {
    if (process.argv[i] === '--root') root = path.resolve(process.argv[++i]);
    else { console.error('Unknown option: ' + process.argv[i]); process.exit(2); }
  }
  var r = readFiles(root);
  if (r.missing.length) { r.missing.forEach(function (m) { console.error('missing: ' + m); }); process.exit(2); }
  var findings = lint(r.files, { indexHtml: r.indexHtml });
  if (findings.length) {
    console.log('nginx-lint: ' + findings.length + ' finding(s)');
    findings.forEach(function (x) { console.log('  - ' + x); });
    process.exit(1);
  }
  console.log('nginx-lint: ok (4 files; braces, required and forbidden directives, CSP hash)');
}
