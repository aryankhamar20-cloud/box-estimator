<?php
declare(strict_types=1);

// The company header is required; config keys PAGE_SIZE, ALLOWED_ORIGINS, SESSION_IDLE_MINUTES; the two non-transactional
// writes and their compensation.

t('X-Estimator-Company is REQUIRED on every company route: missing = 400, other = 409', function () {
    $c = Env::as('admin');
    $c->company = null;                         // the page forgot the header
    foreach (loopRoutes() as $route) {
        [$method, $pattern, , $scoped] = $route;
        if (!$scoped) { continue; }
        Env::clearLog();
        $r = probe($c, $route);
        T::status($r, 400, "$method $pattern without the header");
        T::contains($r->error(), 'X-Estimator-Company', "$method $pattern says which header");
        T::eq(Env::dataLog(), [], "$method $pattern did not touch the database");
    }
    foreach (['bootstrap', 'companies', 'auth/me'] as $open) { T::status($c->get($open), 200, "GET $open needs no header"); }
    $c->extra = ['X-Estimator-Company' => ''];
    T::status($c->get('customers'), 400, 'an empty header counts as missing');
    $c->extra = ['X-Estimator-Company' => 'abc'];
    $r = $c->get('customers');
    T::eq([$r->status, $r->json()['code'] ?? null], [409, 'company_changed'], 'a header naming another company (or nonsense) is a stale tab');
    $c->extra = ['X-Estimator-Company' => '1 '];
    T::status($c->get('customers'), 409, 'only the exact id counts');
    $c->extra = [];
    $c->company = 1;
    T::status($c->get('customers'), 200, 'the right header works');
});

t('a login with no company is still told 403 (not 400) on company routes', function () {
    $c = Env::as('nocompany');
    T::eq($c->company, null, 'the client has no company to send');
    T::status($c->get('customers'), 403, 'no access to any company');
});

t('PAGE_SIZE: long lists are fetched in pages of the configured size', function () {
    $products = [];
    for ($i = 2; $i <= 1200; $i++) { $products[] = ['id' => $i, 'company_id' => 1, 'name' => "P$i", 'size' => '', 'spec' => '', 'is_active' => true, 'sort_order' => 0, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']; }
    Env::ctl('seed', ['tables' => ['products' => $products]]);
    Env::cfg(['max_rows' => 500]);               // a project whose cap is lower than 1000
    $c = new Client(Env::apiWith('page500', ['PAGE_SIZE' => '500']));
    $c->login(Env::email('manager'), Env::PASSWORDS['manager']);
    Env::clearLog();
    T::eq(count($c->get('products')->json()), 1200, 'all 1200 products with PAGE_SIZE=500 and a cap of 500');
    $limits = array_map(static fn ($e) => $e['q']['limit'] ?? null, array_filter(Env::dataLog(), static fn ($e) => $e['p'] === '/rest/v1/products'));
    T::eq(array_values(array_unique($limits)), ['500'], 'every request asked for 500');
    T::eq(count($limits), 3, 'three pages');
    $default = Env::as('manager');                // PAGE_SIZE unset = 1000 against a cap of 500: pages would be cut short
    T::ok(count($default->get('products')->json()) < 1200, 'documented risk: PAGE_SIZE above the real cap loses rows (keep it at or below the project\'s max-rows)');
});

t('PAGE_SIZE: nonsense values fall back to 1000', function () {
    foreach (['0', '5', 'x', '-1', '1e3', '20000', ' 500'] as $bad) {
        $label = 'ps' . bin2hex($bad);
        $base = Env::apiWith($label, ['PAGE_SIZE' => $bad]);
        $c = new Client($base);
        $c->login(Env::email('manager'), Env::PASSWORDS['manager']);
        Env::clearLog();
        $c->get('brands');
        $e = array_values(array_filter(Env::dataLog(), static fn ($x) => $x['p'] === '/rest/v1/brands'));
        T::eq($e[0]['q']['limit'] ?? null, '1000', "PAGE_SIZE=" . json_encode($bad) . ' -> 1000');
    }
});

t('ALLOWED_ORIGINS: extra hosts accepted as Origin of a write, nothing else', function () {
    $c = new Client(Env::apiWith('origins', ['ALLOWED_ORIGINS' => 'app.example.test, Other.Example.Test']));
    $c->login(Env::email('manager'), Env::PASSWORDS['manager']);
    T::status($c->req('POST', 'brands', ['name' => 'From the proxy name'], ['Origin' => 'https://app.example.test']), 201, 'a listed host');
    T::status($c->req('POST', 'brands', ['name' => 'Second'], ['Origin' => 'https://other.example.test']), 201, 'case-insensitive');
    foreach (['https://evil.example', 'https://app.example.test.evil.example', 'https://example.test', 'null'] as $o) {
        T::status($c->req('POST', 'brands', ['name' => 'Evil'], ['Origin' => $o]), 403, "Origin $o");
    }
    $plain = Env::as('manager');
    T::status($plain->req('POST', 'brands', ['name' => 'Not listed'], ['Origin' => 'https://app.example.test']), 403, 'the normal server does not list it');
});

t('SESSION_IDLE_MINUTES: a person idle for longer is signed out; activity keeps the session', function () {
    $c = new Client(Env::apiWith('idle', ['SESSION_IDLE_MINUTES' => '1']));
    $c->login(Env::email('manager'), Env::PASSWORDS['manager']);
    sleep(32); T::status($c->get('auth/me'), 200, 'active after 32 s');
    sleep(32); T::status($c->get('auth/me'), 200, 'still signed in after 64 s because the person kept working (limit 1 minute)');
    sleep(63);
    T::status($c->get('auth/me'), 401, 'idle for 63 s with a 1-minute limit');
    T::status($c->get('bootstrap'), 401, 'and stays signed out');
});

// ── the two writes that are not one transaction ─────────────────────────────

t('users: a login created a moment ago is removed again when the profile row cannot be written', function () {
    $a = Env::as('admin');
    $before = array_keys(Env::state()['users']);
    Env::failNext('#POST /rest/v1/profiles#', 500, ['code' => 'XX000', 'message' => 'profiles down']);
    $r = $a->post('users', ['email' => 'compensate@test.local', 'role' => 'user', 'companies' => [1], 'password' => 'a-good-password-1']);
    T::status($r, 500, 'the failure is reported');
    T::eq(array_keys(Env::state()['users']), $before, 'the new Auth login was deleted again');
    T::status(Env::anon()->req('POST', 'auth/login', ['email' => 'compensate@test.local', 'password' => 'a-good-password-1']), 401, 'nobody can sign in with it');
});

t('users: a failed step never deletes a login that already existed (link_existing)', function () {
    $a = Env::as('admin');
    Env::failNext('#POST /rest/v1/profiles#', 500, ['code' => 'XX000', 'message' => 'profiles down']);
    $r = $a->post('users', ['email' => Env::email('outsider'), 'role' => 'user', 'companies' => [1], 'link_existing' => true]);
    T::status($r, 500, 'reported');
    T::ok(isset(Env::state()['users'][Env::UID['outsider']]), 'the existing login is still there');
    T::status(Env::anon()->req('POST', 'auth/login', ['email' => Env::email('outsider'), 'password' => Env::PASSWORDS['outsider']]), 401, 'still no Box Estimator access, but the password is intact: ' . 'login answers the vague 401');
    $cleared = Env::as('admin')->post('users', ['email' => Env::email('outsider'), 'role' => 'user', 'companies' => [1], 'link_existing' => true]);
    T::status($cleared, 201, 'a retry works');
});

t('users: a failed membership step after a good profile step removes the new login', function () {
    $a = Env::as('admin');
    $before = array_keys(Env::state()['users']);
    Env::failNext('#POST /rest/v1/rpc/set_user_companies#', 400, ['code' => 'PT400', 'message' => 'One of those companies does not exist.']);
    $r = $a->post('users', ['email' => 'compensate2@test.local', 'role' => 'user', 'companies' => [1], 'password' => 'a-good-password-1']);
    T::status($r, 400, 'the function\'s sentence');
    T::eq(array_keys(Env::state()['users']), $before, 'the new login was removed');
});

t('settings: a stale stamp on either half changes nothing', function () {
    $a = Env::as('admin');
    $cur = $a->get('settings')->json();
    $stale = $a->patch('settings', ['expected_updated_at' => $cur['updated_at'], 'legal_name' => 'Half saved?', 'default_markup_pct' => 30, 'cost_expected_updated_at' => '2020-01-01T00:00:00.000000+00:00']);
    T::status($stale, 409, 'stale cost stamp');
    $after = $a->get('settings')->json();
    T::eq([$after['legal_name'], (float) $after['default_markup_pct']], [$cur['legal_name'], 20.0], 'neither part was saved');
    $second = $a->patch('settings', ['expected_updated_at' => '2020-01-01T00:00:00.000000+00:00', 'legal_name' => 'Late', 'default_markup_pct' => 30, 'cost_expected_updated_at' => $cur['cost_updated_at']]);
    T::status($second, 409, 'a stale settings stamp is reported before the markup is written');
    T::eq([(float) $a->get('settings')->json()['default_markup_pct'], $a->get('settings')->json()['legal_name']], [20.0, $cur['legal_name']], 'and neither part was saved');
});
