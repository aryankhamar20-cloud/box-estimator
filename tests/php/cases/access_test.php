<?php
declare(strict_types=1);

// Who may call what (TEST_PLAN T10-03, T10-04, T9-06): every route, every role, company membership,
// archived company, stale tab, wrong verb, unknown keys. A refused call must also never reach the database.

const RANK = ['none' => -1, 'any' => 0, 'mgr' => 1, 'adm' => 2];
const ROLE_RANK = ['user' => 0, 'manager' => 1, 'admin' => 2];

/** The JSON body a probe sends: an empty object for routes that read a body. */
function probe(Client $c, array $route, ?array $body = null): Res
{
    [$method, $pattern, , , $hasBody] = $route;
    $path = Routes::fill($pattern);
    if ($method === 'GET' || $method === 'HEAD') { return $c->req($method, $path); }
    return $c->req($method, $path, $body ?? ($hasBody ? [] : null));
}

/** All routes except sign-in and sign-out (a loop that signs its own client out would test nothing after that). */
function loopRoutes(): array
{
    return array_values(array_filter(Routes::all(), static fn (array $r): bool => !in_array($r[0] . ' ' . $r[1], ['POST auth/login', 'POST auth/forgot', 'POST auth/reset', 'POST auth/logout'], true)));
}

t('the router and the contract table list the same 105 routes', function () {
    $registered = Routes::registered(Env::$apiDir);
    T::eq(count(Routes::all()), 105, 'the table has 105 routes (BOM specification fields: GET and PUT spec-fields added 2026-12-17; cover image: GET bom-images, GET/POST/DELETE bom-templates/{id}/image added 2026-12-16; GET auth/access added 2026-12-15; kits: GET kits, GET kits/{id}, POST kits, PUT kits/{id} added 2026-12-09; price-models and products/{id}/price-rows added 2026-12-07; quotes/library/boms and price-history added 2026-12-07; before: the contract 91 + restore quote, PO reviewed from the mock, forgot, reset, minus 8 invoice and payment routes removed 2026-10-22)');
    T::eq($registered, Routes::expected(), 'registered routes equal the contract table');
    T::eq(count($registered), 105, '105 routes registered');
});

t('every route answers 401 without a session and touches no data', function () {
    $c = Env::anon();
    foreach (array_merge(loopRoutes(), [['POST', 'auth/logout', 'any', false, false, false]]) as $route) {
        $r = probe($c, $route);
        T::status($r, 401, $route[0] . ' ' . $route[1] . ' without a session');
        T::ok(!isset($r->headers['set-cookie']), $route[0] . ' ' . $route[1] . ' sets no cookie for a visitor');
    }
    T::eq(Env::dataLog(), [], 'not one data request reached the database');
});

t('every route enforces its role: too low is 403 and nothing reaches the database', function () {
    $clients = ['user' => Env::as('user'), 'manager' => Env::as('manager'), 'admin' => Env::as('admin')];
    foreach (loopRoutes() as $route) {
        [$method, $pattern, $min] = $route;
        if ($min === 'none') { continue; }
        foreach ($clients as $role => $c) {
            Env::clearLog();
            $r = probe($c, $route);
            $label = "$role $method $pattern";
            if (ROLE_RANK[$role] < RANK[$min]) {
                T::status($r, 403, "$label is forbidden");
                T::eq(Env::dataLog(), [], "$label: the refused call did not reach the database");
            } else {
                T::ok(!in_array($r->status, [401, 403], true), "$label passes the role check (HTTP {$r->status} {$r->raw})");
            }
        }
    }
});

t('a login that belongs to no company is refused on every company route', function () {
    $c = Env::as('nocompany');
    T::eq($c->get('companies')->json()['active'], null, 'companies answers an empty list');
    foreach (loopRoutes() as $route) {
        [$method, $pattern, $min, $scoped] = $route;
        if (!$scoped || $min !== 'any') { continue; }
        $r = probe($c, $route);
        T::status($r, 403, "$method $pattern without a company");
        T::contains($r->error(), 'any company', "$method $pattern says why");
    }
    $b = $c->get('bootstrap');
    T::status($b, 200, 'bootstrap works');
    T::eq(array_keys($b->json()), ['profile', 'me', 'permissions', 'active_company_id', 'companies'], 'and carries only the person and the company list');
    T::eq($b->json()['active_company_id'], null, 'no active company');
    T::status($c->post('companies/switch', ['company_id' => 1]), 403, 'cannot switch into a company');
});

t('a member of company 2 cannot reach company 1', function () {
    $c = Env::as('user2');
    T::eq($c->get('companies')->json()['active'], 2, 'starts in company 2');
    T::status($c->post('companies/switch', ['company_id' => 1]), 403, 'switch to company 1 refused');
    T::eq(count($c->get('companies')->json()['companies']), 1, 'only one company is listed');
    $c->company = 1;
    T::status($c->get('customers'), 409, 'asking for company 1 data is refused (header mismatch)');
    $c->company = 2;
    $rows = $c->get('customers')->json();
    T::eq($rows['rows'], [], 'company 2 has no customers; company 1 rows are not visible');
    foreach (Env::dataLog() as $e) {
        if (isset($e['q']['company_id'])) { T::eq($e['q']['company_id'], 'eq.2', 'every query was scoped to company 2'); }
    }
});

t('an archived company is read-only on every write route', function () {
    $c = Env::as('admin');
    T::status($c->post('companies/switch', ['company_id' => 3]), 200, 'archived companies can be opened');
    foreach (loopRoutes() as $route) {
        [$method, $pattern, $min, $scoped, , $write] = $route;
        if (!$scoped || !$write) { continue; }
        Env::clearLog();
        $r = probe($c, $route);
        T::status($r, 403, "$method $pattern in an archived company");
        T::contains($r->error(), 'archived', "$method $pattern says it is archived");
        T::eq(Env::writesReached(), [], "$method $pattern wrote nothing");
    }
    T::status($c->get('customers'), 200, 'reading is still fine');
    T::status($c->get('bom-templates'), 200, 'reading masters is still fine');
});

t('a stale tab (company switched elsewhere) gets 409 on every company route, reads and writes', function () {
    $c = Env::as('admin');
    $c->company = 2;                    // this tab shows company 2, the session is on company 1
    foreach (loopRoutes() as $route) {
        [$method, $pattern, $min, $scoped] = $route;
        if (!$scoped) { continue; }
        Env::clearLog();
        $r = probe($c, $route);
        T::status($r, 409, "$method $pattern from a stale tab");
        T::contains($r->error(), 'switched company', "$method $pattern explains");
        T::eq(Env::dataLog(), [], "$method $pattern did not touch the database");
    }
    T::status($c->get('bootstrap'), 200, 'bootstrap works without regard to the header');
    T::status($c->get('companies'), 200, 'companies too');
    $c->company = 1;
    T::status($c->get('customers'), 200, 'the right header is fine');
});

t('a wrong verb is 405 with Allow, an unknown path 404', function () {
    $c = Env::as('admin');
    $byPath = [];
    foreach (Routes::all() as [$m, $p]) { $byPath[preg_replace('/\{[a-z]+\}/', '1', $p)][] = $m; }
    unset($byPath['quotes/preview']);       // GET quotes/preview is GET quotes/{id}: a 400 about the id, not a wrong verb
    foreach ($byPath as $path => $methods) {
        $path = Routes::fill($path);
        $wrong = array_values(array_diff(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], $methods))[0] ?? null;
        if ($wrong === null) { continue; }
        $r = $c->req($wrong, $path, in_array($wrong, ['GET'], true) ? null : []);
        T::status($r, 405, "$wrong $path");
        T::ok(isset($r->headers['allow']), "$wrong $path names the allowed verbs");
    }
    foreach (['nope', 'users/1/2/3', 'quotes/1/unknown', 'index.php', '..%2Fetc', 'lib/Config.php', 'routes/auth.php'] as $path) {
        T::status($c->get($path), 404, "GET $path");
    }
    T::status(Env::anon()->get('nope'), 404, 'unknown path without a session');
});

t('every JSON write route refuses keys it does not know (company_id, role, user_id, payable ...)', function () {
    $c = Env::as('admin');
    $stamp = '2026-10-01T00:00:00.000000+00:00';
    foreach (loopRoutes() as $route) {
        [$method, $pattern, $min, , $hasBody, $write] = $route;
        if (!$hasBody || $min === 'none') { continue; }
        $body = ['company_id' => 5, 'role' => 'admin', 'user_id' => Env::UID['user'], 'payable' => 1, 'expected_updated_at' => $stamp];
        $r = probe($c, $route, $body);
        T::status($r, 400, "$method $pattern with company_id/role/user_id/payable");
        T::contains($r->error(), 'Not allowed here', "$method $pattern names the refusal");
    }
    T::eq(Env::writesReached(), [], 'none of those reached the database');
});

t('company, role and user ids in a body, query or header never choose the data', function () {
    $c = Env::as('manager');
    $r = $c->post('brands', ['name' => 'Sneaky', 'company_id' => 2]);
    T::status($r, 400, 'company_id in a brand body');
    $r = $c->get('brands?company_id=2');
    T::status($r, 200, 'company_id in a query is ignored');
    foreach ($r->json() as $row) { T::ok($row['name'] !== 'Beta Brand', 'no company 2 brand came back'); }
    $c2 = Env::as('user');
    $q = $c2->post('quotes', ['quote' => Env::quoteBody(), 'created_by' => Env::UID['admin']]);
    T::status($q, 400, 'created_by in a quote body');
    $q = $c2->post('quotes', ['quote' => Env::quoteBody(['created_by' => Env::UID['admin']])]);
    T::status($q, 400, 'created_by inside the quote');
    $d = $c2->put('drafts/new', ['payload' => ['a' => 1]]);
    T::status($d, 200, 'draft saved');
    $log = array_values(array_filter(Env::dataLog(), static fn ($e) => $e['p'] === '/rest/v1/quote_drafts' && $e['m'] === 'POST'));
    T::eq($log[0]['body'][0]['user_id'], Env::UID['user'], 'the draft belongs to the session user, taken from the session');
    T::eq($log[0]['body'][0]['company_id'], 1, 'and to the session company');
});

t('every role can sign out', function () {
    foreach (['user', 'manager', 'admin'] as $who) {
        $c = Env::as($who);
        T::status($c->post('auth/logout'), 200, "$who logout");
        T::status($c->get('auth/me'), 401, "$who is signed out");
    }
});
