<?php
declare(strict_types=1);

// companies, users, bootstrap, settings and logo, as implemented.

function auditFor(string $action): bool { return in_array($action, Env::auditActions(), true); }

function userRow(string $email): ?array
{
    foreach (Env::state()['tables']['profiles'] ?? [] as $p) { if ($p['email'] === $email) { return $p; } }
    return null;
}

// ── companies ──────────────────────────────────────────────────────────────

t('companies: list, switch, and what a switch changes', function () {
    $c = Env::as('manager');
    $j = $c->get('companies')->json();
    T::eq($j['active'], 1, 'active company 1');
    T::eq(array_column($j['companies'], 'id'), [1, 2, 3], 'the three companies of the manager');
    T::eq($j['can_manage'], false, 'a manager cannot manage companies');
    T::eq(Env::as('admin')->get('companies')->json()['can_manage'], true, 'an admin can');
    T::eq(array_column($c->get('brands')->json(), 'name'), ['Alpha Brand'], 'company 1 brands');
    $s = $c->post('companies/switch', ['company_id' => 2]);
    T::status($s, 200, 'switch to 2');
    T::eq($s->json()['active'], 2, 'now on 2');
    T::eq(array_column($c->get('brands')->json(), 'name'), ['Beta Brand'], 'brands are now company 2');
    T::ok(auditFor('switch'), 'switch is audited');
    T::status($c->post('companies/switch', ['company_id' => 99]), 403, 'a company that does not exist');
    T::status($c->post('companies/switch', ['company_id' => 'x']), 400, 'bad id');
    T::status($c->post('companies/switch', []), 400, 'missing id');
    T::eq(Env::as('user')->post('companies/switch', ['company_id' => 2])->status, 403, 'a user without membership of 2');
});

t('companies: create, rename, archive, last active company', function () {
    $a = Env::as('admin');
    $r = $a->post('companies', ['name' => 'Delta Co']);
    T::status($r, 201, 'create');
    T::eq($r->json()['created'], 4, 'new id');
    T::ok(in_array('Delta Co', array_column($r->json()['companies'], 'name'), true), 'listed');
    $settings = array_filter(Env::state()['tables']['company_settings'], static fn ($s) => $s['company_id'] === 4);
    T::eq(count($settings), 1, 'an empty company gets its settings row from the function');
    T::eq(Env::state()['tables']['brands'][0]['company_id'] === 4, false, 'and no data');
    T::status($a->post('companies', ['name' => 'delta co']), 409, 'same name again (case-insensitive)');
    T::contains($a->post('companies', ['name' => 'Delta Co'])->error(), 'already exists', 'plain sentence');
    foreach (['', '   ', '<b>x</b>', str_repeat('a', 121)] as $bad) { T::status($a->post('companies', ['name' => $bad]), 400, 'name ' . json_encode($bad)); }
    T::status($a->post('companies', ['name' => 'Eps', 'is_active' => false]), 400, 'unknown key');
    T::ok(auditFor('create_company'), 'audited');
    T::status(Env::as('manager')->post('companies', ['name' => 'Nope']), 403, 'manager');
    $p = $a->patch('companies/2', ['name' => 'Beta Renamed']);
    T::status($p, 200, 'rename');
    T::ok(in_array('Beta Renamed', array_column($p->json()['companies'], 'name'), true), 'new name listed');
    T::status($a->patch('companies/2', ['is_active' => false]), 200, 'archive 2');
    T::status($a->patch('companies/4', ['is_active' => false]), 200, 'archive 4');
    $last = $a->patch('companies/1', ['is_active' => false]);
    T::status($last, 409, 'archiving the last active company');
    T::contains($last->error(), 'last active company', 'says why');
    T::status($a->patch('companies/2', ['is_active' => true]), 200, 'restore');
    T::status($a->patch('companies/99', ['name' => 'X']), 404, 'unknown company');
    T::status($a->patch('companies/1', []), 400, 'nothing to update');
    T::status($a->patch('companies/1', ['is_active' => 'no']), 400, 'is_active must be a boolean');
    T::status($a->patch('companies/1', ['id' => 5]), 400, 'id is not editable');
});

// ── users ──────────────────────────────────────────────────────────────────

t('users: list shows roles and companies', function () {
    $j = Env::as('admin')->get('users')->json();
    $by = array_column($j, null, 'email');
    T::eq(array_keys($by['manager@test.local']), ['id', 'email', 'full_name', 'role', 'is_active', 'must_change_password', 'companies', 'created_at'], 'shape');
    T::eq($by['manager@test.local']['companies'], [1, 2, 3], 'manager companies');
    T::eq($by['user2@test.local']['companies'], [2], 'user2 companies');
    T::eq($by['inactive@test.local']['is_active'], false, 'inactive shown');
    T::lacks(json_encode($j), '"password"', 'no password anywhere (only the flag must_change_password)');
});

t('users: create a new login (Auth admin API for the login, the admin\'s own token for the rows)', function () {
    $a = Env::as('admin');
    Env::clearLog();
    $r = $a->post('users', ['email' => 'New.Person@Test.local', 'full_name' => 'New Person', 'role' => 'manager', 'companies' => [1, 2], 'password' => 'a-good-password-1']);
    T::status($r, 201, 'create');
    $j = $r->json();
    T::eq([$j['email'], $j['role'], $j['companies'], $j['is_active']], ['new.person@test.local', 'manager', [1, 2], true], 'answer');
    T::ok(preg_match('/^[0-9a-f-]{36}\z/', $j['id']) === 1, 'uuid id');
    T::lacks($r->raw, 'a-good-password-1', 'no password echoed');
    $row = userRow('new.person@test.local');
    T::eq([$row['role'], $row['full_name'], $row['created_by']], ['manager', 'New Person', Env::UID['admin']], 'profile row, created_by taken from the session');
    $members = array_column(array_filter(Env::state()['tables']['user_companies'], static fn ($m) => $m['user_id'] === $j['id']), 'company_id');
    sort($members);
    T::eq($members, [1, 2], 'memberships');
    foreach (Env::log() as $e) {
        if (str_starts_with($e['p'], '/auth/v1/admin/')) { T::eq($e['apikey'], 'service', 'Auth admin calls use the service key'); }
        elseif (str_starts_with($e['p'], '/rest/v1/')) { T::eq($e['bearer'], 'user', 'row writes use the admin\'s own token: ' . $e['p']); }
    }
    T::ok(auditFor('create_user'), 'audited');
    T::status(Env::anon()->req('POST', 'auth/login', ['email' => 'new.person@test.local', 'password' => 'a-good-password-1']), 200, 'the new person can sign in');
});

t('users: an email that already has a login (MySolar 360) needs link_existing and keeps its password', function () {
    $a = Env::as('admin');
    $r = $a->post('users', ['email' => Env::email('outsider'), 'role' => 'user', 'companies' => [1]]);
    T::status($r, 409, 'exists in Auth');
    T::eq($r->json()['code'], 'exists_in_auth', 'machine-readable code');
    T::eq(userRow(Env::email('outsider')), null, 'nothing was created');
    $r = $a->post('users', ['email' => Env::email('outsider'), 'role' => 'user', 'companies' => [1], 'link_existing' => true, 'password' => 'ignored-new-pw-1']);
    T::status($r, 201, 'linked');
    T::eq(userRow(Env::email('outsider'))['role'], 'user', 'profile created');
    T::status(Env::anon()->req('POST', 'auth/login', ['email' => Env::email('outsider'), 'password' => Env::PASSWORDS['outsider']]), 200, 'their own password still works');
    T::status(Env::anon()->req('POST', 'auth/login', ['email' => Env::email('outsider'), 'password' => 'ignored-new-pw-1']), 401, 'the password in the request was NOT set');
    $dup = $a->post('users', ['email' => Env::email('manager'), 'role' => 'user', 'companies' => [1], 'link_existing' => true]);
    T::status($dup, 409, 'already has Box Estimator access');
    T::contains($dup->error(), 'already has', 'plain sentence');
    T::ok(userRow(Env::email('manager'))['role'] === 'manager', 'the existing profile is untouched');
    T::status($a->post('users', ['email' => Env::email('outsider'), 'role' => 'user', 'link_existing' => 'yes']), 400, 'link_existing must be a boolean');
});

t('users: validation, and a failed rows step removes the login it just made', function () {
    $a = Env::as('admin');
    foreach ([['email' => 'bad', 'password' => 'a-good-password-1'], ['email' => 'x@test.local'], ['email' => 'x@test.local', 'password' => 'short'],
              ['email' => 'x@test.local', 'password' => 'a-good-password-1', 'role' => 'owner'], ['email' => 'x@test.local', 'password' => 'a-good-password-1', 'companies' => 'all'],
              ['email' => 'x@test.local', 'password' => 'a-good-password-1', 'companies' => [0]], ['email' => 'x@test.local', 'password' => 'a-good-password-1', 'full_name' => '<script>'],
              ['email' => 'x@test.local', 'password' => 'a-good-password-1', 'user_id' => 'x'], ['email' => 'x@test.local', 'password' => 'a-good-password-1', 'is_active' => true]] as $bad) {
        T::status($a->post('users', $bad), 400, 'create ' . json_encode($bad));
    }
    $before = count(Env::state()['users']);
    $r = $a->post('users', ['email' => 'ghost@test.local', 'role' => 'user', 'companies' => [99], 'password' => 'a-good-password-1']);
    T::status($r, 400, 'a company that does not exist');
    T::eq(count(Env::state()['users']), $before, 'the Auth user created a moment ago was deleted again');
});

t('users: a session whose role was lowered is refused before any service-key call', function () {
    $a = Env::as('admin');
    Env::setRow('profiles', ['user_id' => Env::UID['admin']], ['role' => 'user']);
    Env::clearLog();
    foreach ([['POST', 'users', ['email' => 'late@test.local', 'password' => 'a-good-password-1', 'role' => 'admin']],
              ['PATCH', 'users/' . Env::UID['user'], ['role' => 'admin']], ['POST', 'users/' . Env::UID['user'] . '/reset-password', ['password' => 'a-good-password-1']]] as [$m, $p, $b]) {
        T::status($a->req($m, $p, $b), 403, "$m $p after the demotion");
    }
    $service = array_filter(Env::log(), static fn ($e) => $e['apikey'] === 'service');
    T::eq($service, [], 'the service key was never used');
    T::eq(userRow('late@test.local'), null, 'and nobody was created');
});

t('users: update role, active flag and companies; protect yourself and the last admin', function () {
    $a = Env::as('admin');
    $id = Env::UID['user'];
    T::status($a->patch("users/$id", ['role' => 'manager', 'full_name' => 'Promoted']), 200, 'promote');
    T::eq(userRow(Env::email('user'))['role'], 'manager', 'role changed');
    T::status($a->patch("users/$id", ['companies' => [2]]), 200, 'move to company 2');
    $m = array_column(array_filter(Env::state()['tables']['user_companies'], static fn ($x) => $x['user_id'] === $id), 'company_id');
    T::eq(array_values($m), [2], 'memberships replaced');
    T::status($a->patch("users/$id", ['is_active' => false]), 200, 'deactivate');
    T::eq(userRow(Env::email('user'))['is_active'], false, 'deactivated');
    $self = Env::UID['admin'];
    T::status($a->patch("users/$self", ['role' => 'manager']), 400, 'own demotion');
    T::status($a->patch("users/$self", ['is_active' => false]), 400, 'own deactivation');
    T::status($a->patch("users/$self", ['full_name' => 'Renamed Self']), 200, 'renaming yourself is fine');
    T::status($a->patch('users/00000000-0000-4000-8000-000000000000', ['role' => 'user']), 404, 'unknown user');
    T::status($a->patch("users/$id", []), 400, 'nothing to update');
    T::status($a->patch("users/$id", ['role' => 'root']), 400, 'unknown role');
    T::status($a->patch("users/$id", ['email' => 'x@y.zz']), 400, 'email is not editable here');
    T::status($a->patch('users/not-a-uuid', ['role' => 'user']), 400, 'bad id');
    Env::failNext('#PATCH /rest/v1/profiles#', 400, ['code' => 'P0001', 'message' => 'ESTIMATOR_LAST_ADMIN: at least one active administrator must remain']);
    $r = $a->patch('users/' . Env::UID['manager'], ['role' => 'user']);
    T::status($r, 409, 'the database refuses to lose the last admin');
    T::eq($r->error(), 'At least one active administrator must remain.', 'plain sentence, no internal marker');
    T::ok(auditFor('update_user'), 'audited');
});

t('users: reset password', function () {
    $a = Env::as('admin');
    $id = Env::UID['user'];
    $r = $a->post("users/$id/reset-password", ['password' => 'reset-password-99']);
    T::status($r, 200, 'reset');
    T::status(Env::anon()->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => 'reset-password-99']), 200, 'new password works');
    T::ok(auditFor('reset_password'), 'audited');
    foreach (Env::log() as $e) { T::lacks(json_encode($e['body'] ?? []), 'reset-password-99', 'the password is in no recorded request body'); }
    $audit = array_filter(Env::log(), static fn ($e) => $e['p'] === '/rest/v1/audit_log');
    T::lacks(json_encode($audit), 'reset-password-99', 'nor in the audit row');
    T::status($a->post("users/$id/reset-password", ['password' => 'short']), 400, 'short');
    T::status($a->post("users/$id/reset-password", []), 400, 'missing');
    T::status($a->post('users/00000000-0000-4000-8000-000000000000/reset-password', ['password' => 'reset-password-99']), 404, 'unknown user');
    T::status($a->post("users/$id/reset-password", ['password' => 'reset-password-99', 'email' => 'x@y.zz']), 400, 'unknown key');
    T::status(Env::as('manager')->post("users/$id/reset-password", ['password' => 'reset-password-99']), 403, 'a manager cannot');
});

// ── bootstrap ──────────────────────────────────────────────────────────────

t('bootstrap: cost roles get prices and markup, a user gets sell rates only', function () {
    $m = Env::as('manager')->get('bootstrap');
    T::status($m, 200, 'manager');
    $j = $m->json();
    foreach (['profile', 'companies', 'settings', 'units', 'categories', 'bom_groups', 'brands', 'products', 'bom_templates', 'pricelists', 'prices', 'default_markup_pct'] as $k) {
        T::ok(array_key_exists($k, $j), "manager gets $k");
    }
    T::ok(!array_key_exists('sell_prices', $j), 'a manager does not need sell_prices');
    T::eq($j['prices'][0]['unit_cost'], 175, 'the matrix');
    T::eq($j['default_markup_pct'], 20, 'company 1 markup');
    T::eq($j['profile']['can_see_cost'], true, 'flag');
    $u = Env::as('user')->get('bootstrap');
    $k = $u->json();
    T::ok(!array_key_exists('prices', $k) && !array_key_exists('default_markup_pct', $k), 'a user gets neither prices nor markup');
    T::eq($k['sell_prices'], [['brand_id' => 1, 'product_id' => 1, 'sell_rate' => 210]], 'sell rates computed by the database');
    foreach (['unit_cost', 'markup', 'rate_override', 'cost_updated_at', '"cost"'] as $word) { T::lacks($u->raw, $word, "user bootstrap has no $word"); }
    T::eq($k['profile']['role'], 'user', 'role');
    T::eq($k['profile']['can_see_cost'], false, 'no cost flag');
    $log = array_filter(Env::dataLog(), static fn ($e) => str_contains($e['p'], '/prices') || str_contains($e['p'], 'cost_settings'));
    $asUser = array_filter($log, static fn ($e) => $e['role'] === 'user');
    T::eq(array_values($asUser), [], 'the code never even asked the cost tables as a user');
});

t('bootstrap: a settings row has no storage path, and a company without settings still opens', function () {
    $c = Env::as('manager');
    Env::setRow('company_settings', ['company_id' => 1], ['logo_path' => '1/logo/3f2504e0-4f89-4d3a-9a0c-0305e82c3301.png']);
    $s = $c->get('bootstrap')->json()['settings'];
    T::eq($s['has_logo'], true, 'has_logo');
    T::ok(!array_key_exists('logo_path', $s), 'no logo_path');
    $c->post('companies/switch', ['company_id' => 2]);
    T::lacks(json_encode($c->get('bootstrap')->json()), 'logo/3f2504e0', 'nothing of company 1 shows in company 2');
    Env::ctl('seed', ['tables' => []]);
    $c->post('companies/switch', ['company_id' => 3]);
    Env::setRow('company_settings', ['company_id' => 3], ['company_id' => 33]);
    $j = $c->get('bootstrap')->json();
    T::eq($j['settings'], null, 'settings null when the row is missing');
});

t('bootstrap: lists longer than the 1000-row cap come back whole', function () {
    $prices = [];
    for ($i = 1; $i <= 2500; $i++) { $prices[] = ['company_id' => 1, 'brand_id' => 1 + intdiv($i, 100), 'product_id' => 1000 + $i, 'unit_cost' => $i, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']; }
    $products = [];
    for ($i = 2; $i <= 1200; $i++) { $products[] = ['id' => $i, 'company_id' => 1, 'name' => "P$i", 'size' => '', 'spec' => '', 'is_active' => true, 'sort_order' => 0, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']; }
    Env::ctl('seed', ['tables' => ['prices' => $prices, 'products' => $products]]);
    Env::clearLog();
    $j = Env::as('manager')->get('bootstrap')->json();
    T::eq(count($j['prices']), 2501, 'all 2501 price cells');
    T::eq(count($j['products']), 1200, 'all 1200 products');
    $offsets = [];
    foreach (Env::dataLog() as $e) { if ($e['p'] === '/rest/v1/prices') { $offsets[] = $e['q']['offset'] ?? null; } }
    T::eq($offsets, ['0', '1000', '2000'], 'fetched in pages of 1000');
    $ids = array_column($j['products'], 'id');
    T::eq(count(array_unique($ids)), 1200, 'no row twice, none missing');
    $p = Env::as('manager')->get('prices');
    T::eq(count($p->json()), 2501, 'GET prices pages too');
});

// ── settings ───────────────────────────────────────────────────────────────

t('settings: any member reads, cost fields only for cost roles', function () {
    $m = Env::as('manager')->get('settings');
    T::status($m, 200, 'manager');
    $j = $m->json();
    T::eq([$j['default_markup_pct'], $j['has_logo']], [20, false], 'markup and has_logo');
    T::ok(array_key_exists('cost_updated_at', $j), 'cost stamp for cost roles');
    T::ok(!array_key_exists('logo_path', $j), 'no storage path');
    $u = Env::as('user')->get('settings');
    T::status($u, 200, 'user');
    T::ok(!array_key_exists('default_markup_pct', $u->json()) && !array_key_exists('cost_updated_at', $u->json()), 'a user sees no markup');
    Env::setRow('company_settings', ['company_id' => 1], ['company_id' => 11]);
    T::status(Env::as('user')->get('settings'), 503, 'a company without a settings row');
});

t('settings: admin edits with an optimistic lock and validation', function () {
    $a = Env::as('admin');
    $cur = $a->get('settings')->json();
    $ok = $a->patch('settings', ['expected_updated_at' => $cur['updated_at'], 'legal_name' => 'Alpha Renamed', 'gstin' => '24aaaaa0000a1z5', 'pan' => 'abcde1234f',
        'quote_prefix' => 'qq', 'gst_rate' => '18', 'gst_default_on' => true, 'email' => 'Accounts@Alpha.test', 'logo_pos' => 'left']);
    T::status($ok, 200, 'save');
    $j = $ok->json();
    T::eq([$j['legal_name'], $j['gstin'], $j['pan'], $j['quote_prefix'], $j['email']], ['Alpha Renamed', '24AAAAA0000A1Z5', 'ABCDE1234F', 'qq', 'accounts@alpha.test'], 'normalised values (the prefix keeps its case)');
    T::ok($j['updated_at'] !== $cur['updated_at'], 'new stamp');
    $stale = $a->patch('settings', ['expected_updated_at' => $cur['updated_at'], 'legal_name' => 'Late edit']);
    T::status($stale, 409, 'the old stamp');
    T::contains($stale->error(), 'Someone else changed', 'plain sentence');
    T::eq($a->get('settings')->json()['legal_name'], 'Alpha Renamed', 'and nothing changed');
    $stamp = $j['updated_at'];
    foreach ([['gstin' => '24AAAAA0000A1Z'], ['pan' => 'ABCDE1234'], ['quote_prefix' => 'TOOLONG12'], ['quote_prefix' => '-ab'], ['gst_rate' => '101'], ['gst_rate' => 'abc'],
              ['invoice_due_days' => 30], ['invoice_prefix' => 'INV'],   // invoicing removed 2026-10-22: refused like any unknown key
               ['gst_default_on' => 'yes'], ['logo_pos' => 'up'], ['email' => 'not-an-email'], ['legal_name' => '<b>'],
              ['max_discount_pct_user' => 150], ['default_markup_pct' => 20], []] as $bad) {
        T::status($a->patch('settings', ['expected_updated_at' => $stamp] + $bad), 400, 'patch ' . json_encode($bad));
    }
    T::status($a->patch('settings', ['legal_name' => 'No stamp']), 400, 'missing expected_updated_at');
    T::status($a->patch('settings', ['expected_updated_at' => $stamp, 'logo_path' => 'x']), 400, 'logo_path cannot be set here');
    T::status($a->patch('settings', ['expected_updated_at' => $stamp, 'company_id' => 2]), 400, 'company_id');
    T::status(Env::as('manager')->patch('settings', ['expected_updated_at' => $stamp, 'legal_name' => 'Mgr']), 403, 'a manager cannot edit settings');
    T::ok(auditFor('update_settings'), 'audited');
});

t('settings: the default markup has its own stamp and is checked first', function () {
    $a = Env::as('admin');
    $cur = $a->get('settings')->json();
    $r = $a->patch('settings', ['expected_updated_at' => $cur['updated_at'], 'default_markup_pct' => 25, 'cost_expected_updated_at' => $cur['cost_updated_at'], 'legal_name' => 'With markup']);
    T::status($r, 200, 'both saved');
    T::eq((float) $r->json()['default_markup_pct'], 25.0, 'new markup returned to the admin');
    T::status($a->patch('settings', ['expected_updated_at' => $r->json()['updated_at'], 'default_markup_pct' => 30]), 400, 'markup without its own stamp');
    $stale = $a->patch('settings', ['expected_updated_at' => $r->json()['updated_at'], 'default_markup_pct' => 30, 'cost_expected_updated_at' => $cur['cost_updated_at'], 'legal_name' => 'Should not save']);
    T::status($stale, 409, 'stale cost stamp');
    T::eq($a->get('settings')->json()['legal_name'], 'With markup', 'the settings part was not saved either');
    T::status($a->patch('settings', ['expected_updated_at' => $r->json()['updated_at'], 'default_markup_pct' => 1001, 'cost_expected_updated_at' => $r->json()['cost_updated_at']]), 400, 'markup above 1000');
});

// ── logo ───────────────────────────────────────────────────────────────────

function storageKeys(): array { return array_keys(Env::state()['storage']); }

t('logo: upload, stream to every member, replace, remove; no storage path or Supabase URL ever answers', function () {
    $a = Env::as('admin');
    $stamp = $a->get('settings')->json()['updated_at'];
    $png = Samples::png(120, 60);
    $r = $a->upload('settings/logo', $png, 'My Logo.PNG', 'image/png', ['expected_updated_at' => $stamp]);
    T::status($r, 201, 'upload');
    T::eq(array_keys($r->json()), ['has_logo', 'updated_at'], 'answer');
    $keys = storageKeys();
    T::eq(count($keys), 1, 'one object stored');
    T::ok(preg_match('#^1/logo/[0-9a-f-]{36}\.png\z#', $keys[0]) === 1, 'stored under company/logo/uuid.png, never the uploaded name: ' . $keys[0]);
    $put = array_values(array_filter(Env::dataLog(), static fn ($e) => $e['m'] === 'POST' && str_contains($e['p'], '/storage/')));
    T::eq($put[0]['ct'], 'image/png', 'content type chosen by us');
    T::eq($put[0]['bearer'], 'user', 'with the admin\'s own token');
    foreach (['user', 'manager'] as $who) {
        $g = Env::as($who)->get('settings/logo');
        T::status($g, 200, "$who streams the logo");
        T::eq($g->raw, $png, "$who gets the exact bytes");
        T::eq($g->headers['content-type'], 'image/png', 'content type');
        T::eq($g->headers['x-content-type-options'], 'nosniff', 'nosniff');
        T::contains($g->headers['content-security-policy'], 'sandbox', 'CSP sandbox');
        T::contains($g->headers['cache-control'], 'private', 'private cache');
        T::contains($g->headers['content-disposition'], 'inline', 'images are inline');
    }
    $newStamp = $r->json()['updated_at'];
    $second = $a->upload('settings/logo', Samples::jpeg(10, 10), 'b.jpg', 'image/jpeg', ['expected_updated_at' => $newStamp]);
    T::status($second, 201, 'replace');
    $keys = storageKeys();
    T::eq(count($keys), 1, 'the old object was removed');
    T::ok(str_ends_with($keys[0], '.jpg'), 'the new one is a jpg');
    $s = $a->get('settings');
    T::eq($s->json()['has_logo'], true, 'has_logo');
    T::lacks($s->raw . $r->raw . $second->raw, 'storage', 'no storage word in any answer');
    T::lacks($s->raw . $r->raw . $second->raw, '127.0.0.1', 'no Supabase URL');
    T::lacks($s->raw . $r->raw . $second->raw, '/logo/', 'no storage path');
    $del = $a->delete('settings/logo', ['expected_updated_at' => $second->json()['updated_at']]);
    T::status($del, 204, 'remove');
    T::eq(storageKeys(), [], 'object removed');
    T::status($a->get('settings/logo'), 404, 'no logo any more');
    T::ok(in_array('upload_logo', Env::auditActions(), true) && in_array('remove_logo', Env::auditActions(), true), 'both audited');
});

t('logo: attack files are refused and nothing is stored', function () {
    $a = Env::as('admin');
    $stamp = $a->get('settings')->json()['updated_at'];
    foreach ([
        'svg' => [Samples::svg(), 'logo.svg', 'image/svg+xml'], 'svg named png' => [Samples::svg(), 'logo.png', 'image/png'],
        'html named png' => ['<html><script>alert(1)</script></html>', 'logo.png', 'image/png'], 'php' => ['<?php system($_GET[0]); ?>', 'shell.php.png', 'image/png'],
        'gif' => ["GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;", 'logo.gif', 'image/gif'],
        'pdf' => [Samples::pdf(), 'logo.pdf', 'application/pdf'], 'empty' => ['', 'logo.png', 'image/png'], 'too big' => [Samples::pngOfSize(1048577), 'logo.png', 'image/png'],
        '4001px' => [Samples::png(4001, 10), 'logo.png', 'image/png'], 'png + script' => [Samples::png(1, 1, 0, '<script>x</script>'), 'logo.png', 'image/png'],
        'zip' => ["PK\x03\x04" . str_repeat("\0", 60), 'logo.zip', 'application/zip'], 'text' => ['hello', 'logo.txt', 'text/plain'],
    ] as $label => [$bytes, $name, $mime]) {
        $r = $a->upload('settings/logo', $bytes, $name, $mime, ['expected_updated_at' => $stamp]);
        T::status($r, 400, "logo $label");
    }
    T::eq(storageKeys(), [], 'nothing was stored');
    T::eq(Env::writesReached(), [], 'and nothing reached the database');
    $ok = $a->upload('settings/logo', Samples::pngOfSize(1048576), 'limit.png', 'image/png', ['expected_updated_at' => $stamp]);
    T::status($ok, 201, 'exactly 1 MB is accepted');
});

t('logo: missing pieces, wrong role, stale stamp (the object is removed again)', function () {
    $a = Env::as('admin');
    $stamp = $a->get('settings')->json()['updated_at'];
    T::status($a->req('POST', 'settings/logo', null, [], ['expected_updated_at' => $stamp]), 400, 'no file');
    T::status($a->upload('settings/logo', Samples::png(), 'a.png', 'image/png'), 400, 'no expected_updated_at');
    $stale = $a->upload('settings/logo', Samples::png(), 'a.png', 'image/png', ['expected_updated_at' => '2020-01-01T00:00:00.000000+00:00']);
    T::status($stale, 409, 'stale stamp');
    T::eq(storageKeys(), [], 'the object uploaded a moment ago was removed (no orphan)');
    foreach (['manager', 'user'] as $who) {
        T::status(Env::as($who)->upload('settings/logo', Samples::png(), 'a.png', 'image/png', ['expected_updated_at' => $stamp]), 403, "$who cannot upload");
    }
    $two = new CURLFile(__FILE__);
    T::status($a->req('POST', 'settings/logo', null, [], ['expected_updated_at' => $stamp, 'file[0]' => $two, 'file[1]' => $two]), 400, 'two files / array fields');
    T::status($a->delete('settings/logo', ['expected_updated_at' => $stamp, 'x' => 1]), 400, 'delete with an unknown key');
});

t('logo: only an image from our own folder is ever streamed', function () {
    $c = Env::as('user');
    $u = '3f2504e0-4f89-4d3a-9a0c-0305e82c3301';
    Env::ctl('put_object', ['path' => "1/logo/$u.png", 'mime' => 'image/png', 'b64' => base64_encode('<html><script>alert(1)</script></html>')]);
    Env::setRow('company_settings', ['company_id' => 1], ['logo_path' => "1/logo/$u.png"]);
    T::status($c->get('settings/logo'), 404, 'HTML stored under a .png name is never served');
    Env::setRow('company_settings', ['company_id' => 1], ['logo_path' => "2/logo/$u.png"]);
    T::status($c->get('settings/logo'), 400, 'a path into another company\'s folder is refused');
    Env::setRow('company_settings', ['company_id' => 1], ['logo_path' => "1/logo/../2/logo/$u.png"]);
    T::status($c->get('settings/logo'), 400, 'a path with .. is refused');
    Env::setRow('company_settings', ['company_id' => 1], ['logo_path' => "1/logo/3f2504e0-4f89-4d3a-9a0c-0305e82c3302.png"]);
    T::status($c->get('settings/logo'), 404, 'a missing object is 404');
});
