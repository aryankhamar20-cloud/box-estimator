<?php
declare(strict_types=1);

// CSRF and same-origin (TEST_PLAN T9-07 and the CSRF rule of the task): a signed-in browser must echo the
// session's token on every state-changing call; another site's Origin is refused; headers on every answer.

t('state-changing calls need the session CSRF token', function () {
    $c = Env::as('manager');
    $good = $c->csrf;
    $c->sendCsrf = false;
    foreach ([['POST', 'brands', ['name' => 'X']], ['PATCH', 'settings', []], ['PUT', 'prices', ['cells' => []]], ['DELETE', 'brands/1', null], ['POST', 'auth/logout', []],
              ['POST', 'companies/switch', ['company_id' => 1]], ['PUT', 'drafts/new', ['payload' => []]]] as [$m, $p, $b]) {
        $r = $c->req($m, $p, $b);
        T::status($r, 403, "$m $p without the token");
        T::contains($r->error(), 'Reload', "$m $p: says to reload");
    }
    T::eq(Env::writesReached(), [], 'nothing reached the database');
    $c->sendCsrf = true;
    foreach (['', 'wrong', str_repeat('a', 48), substr($good, 0, -1), $good . 'x', strtoupper($good)] as $bad) {
        $c->csrf = $bad;
        T::status($c->post('brands', ['name' => 'X']), 403, 'wrong token ' . json_encode(strlen($bad) > 10 ? 'a-bad-one' : $bad));
    }
    $c->csrf = $good;
    T::status($c->post('brands', ['name' => 'Csrf Brand']), 201, 'the right token works');
    T::status($c->post('companies/switch', ['company_id' => 1]), 200, 'switch with the token');
});

t('reads need no token', function () {
    $c = Env::as('user');
    $c->sendCsrf = false;
    T::status($c->get('bootstrap'), 200, 'GET bootstrap');
    T::status($c->get('customers'), 200, 'GET customers');
});

t('the token belongs to the session: another login\'s token is refused', function () {
    $a = Env::as('manager');
    $b = Env::as('admin');
    $a->csrf = $b->csrf;
    T::status($a->post('brands', ['name' => 'Cross']), 403, 'a token from another session');
    T::ok($a->csrf !== null && $b->csrf !== null && Env::as('manager')->csrf !== Env::as('manager')->csrf, 'every sign-in gets its own token');
});

t('GET auth/me and GET bootstrap hand the token to a page that reloaded', function () {
    $c = Env::as('manager');
    $token = $c->csrf;
    $fresh = new Client(Env::$apiBase);
    $fresh->cookie = $c->cookie;
    $fresh->company = 1;
    $me = $fresh->get('auth/me')->json();
    T::eq($me['csrf_token'], $token, 'auth/me returns the session token');
    T::eq($fresh->get('bootstrap')->json()['profile']['csrf_token'], $token, 'bootstrap too');
    $fresh->csrf = $me['csrf_token'];
    T::status($fresh->post('brands', ['name' => 'After reload']), 201, 'and it works');
});

t('sign-in itself is exempt but only accepts JSON', function () {
    $c = Env::anon();
    T::status($c->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => Env::PASSWORDS['user']]), 200, 'no token needed');
    $signedIn = Env::as('user');
    $signedIn->sendCsrf = false;
    T::status($signedIn->req('POST', 'auth/login', ['email' => Env::email('manager'), 'password' => Env::PASSWORDS['manager']]), 200, 'a signed-in browser may sign in as someone else');
});

t('a request from another site is refused (Origin and Referer)', function () {
    $c = Env::as('manager');
    foreach ([['Origin' => 'https://evil.example'], ['Origin' => 'null'], ['Referer' => 'https://evil.example/page'], ['Origin' => 'http://127.0.0.1.evil.example'],
              ['Origin' => 'https://estimator.mysolarhome.net.evil.example']] as $h) {
        $r = $c->req('POST', 'brands', ['name' => 'Evil'], $h);
        T::status($r, 403, 'POST with ' . json_encode($h));
        T::contains($r->error(), 'did not come from the application', 'says so');
    }
    T::eq(Env::writesReached(), [], 'nothing was written');
    $host = parse_url(Env::$apiBase, PHP_URL_HOST);
    $port = parse_url(Env::$apiBase, PHP_URL_PORT);
    T::status($c->req('POST', 'brands', ['name' => 'Same site'], ['Origin' => Env::$apiBase]), 201, 'our own Origin is fine');
    T::status($c->req('POST', 'brands', ['name' => 'Same site 2'], ['Referer' => Env::$apiBase . '/anything']), 201, 'our own Referer is fine');
    T::status($c->req('POST', 'brands', ['name' => 'No origin'], []), 201, 'no Origin at all (curl, a native client) is fine');
    $login = Env::anon()->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => Env::PASSWORDS['user']], ['Origin' => 'https://evil.example']);
    T::status($login, 403, 'sign-in from another site is refused too');
});

t('no CORS: the API never allows another origin to read an answer', function () {
    $c = Env::as('manager');
    Env::clearLog();
    $r = $c->req('OPTIONS', 'brands', null, ['Origin' => 'https://evil.example', 'Access-Control-Request-Method' => 'POST']);
    T::ok(!isset($r->headers['access-control-allow-origin']) && !isset($r->headers['access-control-allow-methods']), 'a preflight from another site gets no permission headers, so the browser blocks the request');
    T::eq(Env::dataLog(), [], 'and nothing is read');
    $r = $c->get('bootstrap', ['Origin' => 'https://evil.example']);
    T::ok(!isset($r->headers['access-control-allow-origin']), 'no Access-Control-Allow-Origin on an answer');
    $r = $c->req('OPTIONS', 'brands');
    T::status($r, 204, 'same-origin OPTIONS is a plain 204');
    T::ok(!isset($r->headers['access-control-allow-origin']), 'with no CORS headers');
});

t('every answer is not cacheable and not sniffable', function () {
    $c = Env::as('manager');
    foreach (['bootstrap', 'auth/me', 'companies', 'customers', 'nope'] as $path) {
        $r = $c->get($path);
        T::eq($r->headers['cache-control'] ?? '', 'no-store', "$path: Cache-Control");
        T::eq($r->headers['x-content-type-options'] ?? '', 'nosniff', "$path: nosniff");
        T::eq($r->headers['referrer-policy'] ?? '', 'no-referrer', "$path: Referrer-Policy");
        T::contains($r->headers['content-type'] ?? '', 'application/json', "$path: JSON");
    }
    $r = Env::anon()->get('auth/me');
    T::eq($r->headers['cache-control'] ?? '', 'no-store', 'a 401 is not cacheable either');
});

t('an oversized or malformed JSON body is refused before any work', function () {
    $c = Env::as('manager');
    $big = json_encode(['name' => str_repeat('a', 1048577)]);
    $r = $c->req('POST', 'brands', null, ['Content-Type' => 'application/json'], null, $big);
    T::status($r, 413, 'body over 1 MB');
    T::status($c->req('POST', 'brands', null, ['Content-Type' => 'application/json'], null, '{"name":'), 400, 'truncated JSON');
    T::status($c->req('POST', 'brands', null, ['Content-Type' => 'application/json'], null, '[1,2]'), 400, 'a list where an object is expected (unknown keys 0, 1)');
    T::status($c->req('POST', 'brands', null, ['Content-Type' => 'application/json'], null, '"x"'), 400, 'a bare string');
    T::status($c->req('POST', 'brands', null, ['Content-Type' => 'application/json'], null, str_repeat('[', 100) . str_repeat(']', 100)), 400, 'nesting 100 deep');
    T::eq(Env::writesReached(), [], 'nothing was written');
});

t('every state-changing call needs X-Requested-With, sign-in included', function () {
    $c = Env::as('manager');
    $c->sendXrw = false;
    foreach ([['POST', 'brands', ['name' => 'NoXrw']], ['PATCH', 'settings', []], ['DELETE', 'brands/1', null], ['PUT', 'drafts/new', ['payload' => []]], ['POST', 'auth/logout', []]] as [$m, $p, $b]) {
        T::status($c->req($m, $p, $b), 403, "$m $p without X-Requested-With");
    }
    $c->extra = ['X-Requested-With' => 'fetch'];
    T::status($c->post('brands', ['name' => 'WrongValue']), 403, 'a value other than XMLHttpRequest');
    T::eq(Env::writesReached(), [], 'nothing written');
    $anon = Env::anon();
    $anon->sendXrw = false;
    T::status($anon->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => Env::PASSWORDS['user']]), 403, 'sign-in without the header');
    T::status($c->get('bootstrap'), 200, 'reads do not need it');
});

t('only JSON bodies, and multipart on the two upload routes', function () {
    $c = Env::as('admin');
    T::status($c->req('POST', 'brands', null, ['Content-Type' => 'application/x-www-form-urlencoded'], null, 'name=Form'), 415, 'urlencoded form to a JSON route');
    T::status($c->req('POST', 'brands', null, ['Content-Type' => 'text/plain'], null, '{"name":"Plain"}'), 415, 'text/plain');
    T::status($c->req('POST', 'brands', null, [], ['name' => 'Multipart']), 415, 'multipart to a JSON route');
    T::status($c->upload('customers/1/documents', Samples::pdf(), 'a.pdf', 'application/pdf', ['doc_type' => 'Other']), 201, 'multipart is fine on the document upload');
    T::status($c->upload('settings/logo', Samples::png(), 'l.png', 'image/png', ['expected_updated_at' => $c->get('settings')->json()['updated_at']]), 201, 'and on the logo upload');
    T::status($c->req('POST', 'settings/logo', ['expected_updated_at' => 'x']), 400, 'JSON to the logo route: no file');
    T::eq(Env::dataLog() !== [], true, 'sanity');
});
