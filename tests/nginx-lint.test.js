#!/usr/bin/env node
/* tools/nginx-lint.js against the real files in deploy/nginx/ and against deliberately broken copies (mutation proof):
   every rule of the linter must be seen to fail when the line it guards is damaged.   node tests/nginx-lint.test.js */
'use strict';
var path = require('path');
var lint = require('../tools/nginx-lint.js');
var ROOT = path.join(__dirname, '..');

var pass = 0, failed = [];
function t(name, fn) { try { fn(); pass++; } catch (e) { failed.push(name + ': ' + e.message); } }
function ok(c, m) { if (!c) throw new Error(m || 'assertion failed'); }

var real = lint.readFiles(ROOT);
ok(real.missing.length === 0, 'nginx files missing: ' + real.missing.join(', '));

t('the real files are clean', function () {
  var f = lint.lint(real.files, { indexHtml: real.indexHtml });
  ok(f.length === 0, 'findings: ' + f.join(' | '));
});

/* [name, file key, text to find, replacement, a piece of the finding that must appear] */
var MUT = [
  ['an unclosed block', 'vhost', 'location = /api {', 'location = /api', 'is not closed with ;|never closed|without a matching'],
  ['a missing semicolon', 'headers', 'add_header X-Content-Type-Options "nosniff" always;', 'add_header X-Content-Type-Options "nosniff" always', 'not closed with ;'],
  ['an extra closing brace', 'vhost', 'location = /api {', '} location = /api {', 'without a matching'],
  ['HSTS with includeSubDomains', 'headers', 'max-age=300"', 'max-age=300; includeSubDomains"', 'includeSubDomains'],
  ['HSTS with preload', 'headers', 'max-age=300"', 'max-age=300; preload"', 'preload'],
  ['HSTS gone', 'headers', 'add_header Strict-Transport-Security "max-age=300" always;', '', 'Strict-Transport-Security is missing'],
  ["CSP with 'unsafe-eval'", 'headers', "script-src 'self';", "script-src 'self' 'unsafe-eval';", "unsafe-eval"],
  ["CSP with 'unsafe-inline' in script-src", 'headers', "script-src 'self';", "script-src 'self' 'unsafe-inline';", "script-src must not have"],
  ['CSP with a hash for a script that does not exist', 'headers', "script-src 'self';", "script-src 'self' 'sha256-AAAA';", 'inline script'],
  ['CSP without frame-ancestors', 'headers', " frame-ancestors 'none';", '', 'frame-ancestors'],
  ['CSP without object-src', 'headers', " object-src 'none';", '', 'object-src'],
  ['CSP with an external origin', 'headers', "font-src 'self'; connect-src 'self';", "font-src 'self'; connect-src 'self' https://evil.example;", 'connect-src'],
  ['CSP with a wildcard', 'headers', "img-src 'self' data: blob:", "img-src * data:", 'wildcard'],
  ['CSP with data: frames', 'headers', "frame-src 'self' blob:;", "frame-src 'self' blob: data:;", 'frame-src'],
  ['a security header without always', 'headers', 'add_header X-Frame-Options "DENY" always;', 'add_header X-Frame-Options "DENY";', 'needs "always"'],
  ['X-Frame-Options SAMEORIGIN', 'headers', 'add_header X-Frame-Options "DENY" always;', 'add_header X-Frame-Options "SAMEORIGIN" always;', 'must be DENY'],
  ['Permissions-Policy without camera', 'headers', 'camera=(), ', '', 'camera'],
  ['a second Content-Security-Policy', 'headers', 'add_header X-Frame-Options', 'add_header Content-Security-Policy "default-src \'self\'" always;\nadd_header X-Frame-Options', 'more than once'],
  ['the folder deny rule without db', 'vhost', '(supabase|db|tests|', '(supabase|tests|', 'db/'],
  ['the dotfile deny rule gone', 'vhost', 'location ~ /\\.(?!well-known/) {\n        return 404;\n    }', '', 'dotfiles'],
  ['the config file deny rule gone', 'vhost', '(^|/)(mysolar-config|estimator-config|config\\.local)\\.php$', '(^|/)(other)\\.php$', 'estimator-config'],
  ['the .php deny rule gone', 'vhost', 'location ~* \\.php$ {', 'location ~* \\.phpx$ {', '.php answers 404'],
  ['the dev seed deny gone', 'vhost', 'location = /js/dev-seed.js {', 'location = /js/dev-seed2.js {', 'dev-seed'],
  ['autoindex on', 'vhost', 'autoindex off;', 'autoindex on;', 'autoindex'],
  ['server_tokens on', 'vhost', 'server_tokens off;\n\n    # acme.sh --install-cert', 'server_tokens on;\n\n    # acme.sh --install-cert', 'server_tokens'],
  ['TLS 1.1 allowed', 'vhost', 'ssl_protocols       TLSv1.2 TLSv1.3;', 'ssl_protocols       TLSv1.1 TLSv1.2 TLSv1.3;', 'TLS'],
  ['a body limit of 12m', 'vhost', 'client_max_body_size 8m;', 'client_max_body_size 12m;', 'client_max_body_size'],
  ['the 8m limit moved to the whole server', 'vhost', '    client_max_body_size 1m;\n\n    # Same as the sales', '    client_max_body_size 8m;\n\n    # Same as the sales', 'client_max_body_size 1m at server level'],
  ['the nested upload location removed', 'vhost', 'location ~ ^/api/(settings/logo|customers/[0-9]+/documents)/?$ {', 'location ~ ^/api/(settings/logo)/?$ {', 'upload location'],
  ['the nested upload location without the handler', 'vhost', '            client_max_body_size 8m;\n            include /www/server/nginx/conf/snippets/estimator-php.conf;', '            client_max_body_size 8m;', 'include estimator-php.conf again'],
  ['try_files under /api/', 'vhost', 'client_max_body_size 1m;\n        include /www/server/nginx/conf/snippets/estimator-php.conf;       # [CONFIRM nginx conf folder]', 'client_max_body_size 1m;\n        try_files $uri /api/index.php;\n        include /www/server/nginx/conf/snippets/estimator-php.conf;', 'try_files'],
  ['/api/ without ^~', 'vhost', 'location ^~ /api/ {', 'location /api/ {', '^~ /api/'],
  ['an add_header inside a location', 'vhost', 'location = /api {\n        include', 'location = /api {\n        add_header X-Test "1";\n        include', 'drop them all'],
  ['the security headers include removed', 'vhost', 'include /www/server/nginx/conf/snippets/estimator-security-headers.conf;', '', 'security-headers'],
  ['the cache header removed', 'vhost', 'add_header Cache-Control $estimator_cache_control always;', '', 'estimator_cache_control always'],
  ['the sales map variable re-used', 'vhost', 'map "$uri:$arg_v" $estimator_cache_control {', 'map "$uri:$arg_v" $mysolar_cache_control {', 'mysolar_cache_control'],
  ['api not no-store', 'vhost', '~^/api/                              "no-store";', '~^/api/                              "no-cache";', 'no-store'],
  ['gzip off', 'vhost', '    gzip on;', '    gzip off;', 'gzip on'],
  ['no 301 on port 80', 'vhost', 'return 301 https://$host$request_uri;', 'return 302 https://$host$request_uri;', '301'],
  ['proxy_pass added', 'vhost', 'location = /api {', 'location = /api {\n        proxy_pass http://127.0.0.1:9000;', 'proxy_pass'],
  ['X-Forwarded-For trusted', 'php', 'fastcgi_read_timeout 60s;', 'fastcgi_read_timeout 60s;\nfastcgi_param HTTP_X_FORWARDED_FOR $http_x_forwarded_for;', 'X-Forwarded-For'],
  ['the wrong config variable', 'php', 'fastcgi_param ESTIMATOR_CONFIG /www/estimator/estimator-config.php;', 'fastcgi_param MYSOLAR_CONFIG /www/estimator/estimator-config.php;', 'ESTIMATOR_CONFIG'],
  ['the config file inside the web root', 'php', '/www/estimator/estimator-config.php', '/www/wwwroot/estimator.mysolarhome.net/estimator-config.php', 'ESTIMATOR_CONFIG must be'],
  ['SCRIPT_FILENAME not the front controller', 'php', '$document_root/api/index.php;', '$document_root$fastcgi_script_name;', 'front controller'],
  ['the PHP Cache-Control header not hidden', 'php', 'fastcgi_hide_header Cache-Control;', '', 'cache-control'],
  ['the acme location missing in the bootstrap', 'bootstrap', 'location ^~ /.well-known/acme-challenge/ {', 'location ^~ /.well-known/other/ {', 'acme-challenge'],
  ['a certificate in the bootstrap', 'bootstrap', 'server_tokens off;', 'server_tokens off;\n    ssl_certificate /x.pem;', 'certificate']
];
MUT.forEach(function (m) {
  t('mutation: ' + m[0], function () {
    var files = {};
    Object.keys(real.files).forEach(function (k) { files[k] = real.files[k]; });
    var src = files[m[1]].replace(/\r\n/g, '\n');
    ok(src.indexOf(m[2]) >= 0, 'the text to damage was not found in ' + m[1] + ' (update the mutation): ' + m[2].slice(0, 50));
    files[m[1]] = src.replace(m[2], function () { return m[3]; });
    var f = lint.lint(files, { indexHtml: real.indexHtml });
    ok(f.length > 0, 'the linter did not notice');
    ok(m[4].split('|').some(function (p) { return f.join('\n').toLowerCase().indexOf(p.toLowerCase()) >= 0; }), 'findings do not mention "' + m[4] + '": ' + f.join(' | '));
  });
});

t('the CSP hash follows index.html: an inline script that appears is noticed (index.html has none now)', function () {
  var html = real.indexHtml.replace('</head>', '<script>window.x=1;</script></head>');
  ok(html !== real.indexHtml, 'an inline script was added in this test');
  var f = lint.lint(real.files, { indexHtml: html });
  ok(f.some(function (x) { return /inline script|stale hash/.test(x); }), 'a changed inline script must be reported: ' + f.join(' | '));
});

t('a second inline script in index.html needs its own hash', function () {
  var html = real.indexHtml.replace('</body>', '<script>var x = 1;</script></body>');
  var f = lint.lint(real.files, { indexHtml: html });
  ok(f.some(function (x) { return /hash of the inline script/.test(x); }), f.join(' | '));
});

t('the CLI exits 0 on the repository', function () {
  var r = require('child_process').spawnSync(process.execPath, [path.join(ROOT, 'tools', 'nginx-lint.js')], { encoding: 'utf8' });
  ok(r.status === 0, r.stdout + r.stderr);
});

console.log('nginx-lint.test.js: ' + pass + ' passed, ' + failed.length + ' failed');
failed.forEach(function (x) { console.log('  FAIL ' + x); });
process.exit(failed.length ? 1 : 0);
