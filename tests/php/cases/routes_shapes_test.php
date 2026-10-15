<?php
declare(strict_types=1);

// The shapes the front end (js/store.js, tools/mock-api.js) reads: permissions, bootstrap, company entries,
// machine-readable 409 codes, per-field 400 answers.

const PERMS_BY_ROLE = [
    'admin'   => ['view', 'quote', 'view_cost', 'edit_masters', 'delete_masters', 'manage_users', 'delete_company', 'edit_profile', 'sales_admin'],
    'manager' => ['view', 'quote', 'view_cost', 'edit_masters', 'sales_admin'],
    'user'    => ['view', 'quote'],
];

t('permissions: decided by the server from the role, the same list at sign-in, auth/me and bootstrap', function () {
    foreach (PERMS_BY_ROLE as $role => $want) {
        $c = new Client(Env::$apiBase);
        $login = $c->login(Env::email($role), Env::PASSWORDS[$role]);
        T::eq($login->json()['permissions'], $want, "$role at sign-in");
        T::eq($c->get('auth/me')->json()['permissions'], $want, "$role at auth/me");
        $b = $c->get('bootstrap')->json();
        T::eq($b['permissions'], $want, "$role top-level in bootstrap");
        T::eq($b['profile']['permissions'], $want, "$role inside bootstrap.profile");
        T::eq($b['me'], $b['profile'], "$role: me is the same as profile");
    }
});

t('permissions: an archived active company is read-only', function () {
    $a = Env::as('admin');
    $a->post('companies/switch', ['company_id' => 3]);
    $p = $a->get('bootstrap')->json()['permissions'];
    T::eq($p, ['view', 'view_cost', 'manage_users', 'delete_company'], 'no quote / edit_masters / delete_masters / edit_profile / sales_admin');
    $a->post('companies/switch', ['company_id' => 1]);
    T::eq($a->get('bootstrap')->json()['permissions'], PERMS_BY_ROLE['admin'], 'back to the full list');
});

t('bootstrap and companies: the shape the front end reads', function () {
    $b = Env::as('manager')->get('bootstrap')->json();
    T::eq(array_slice(array_keys($b), 0, 5), ['profile', 'me', 'permissions', 'active_company_id', 'companies'], 'leading keys');
    T::eq($b['active_company_id'], 1, 'active_company_id');
    T::eq(array_keys($b['companies']), ['active', 'companies', 'can_manage'], 'companies object');
    T::eq(array_keys($b['companies']['companies'][0]), ['id', 'name', 'is_active', 'archived', 'role'], 'company entry');
    T::eq(array_column($b['companies']['companies'], 'archived'), [false, false, true], 'archived flags');
    T::eq(array_values(array_unique(array_column($b['companies']['companies'], 'role'))), ['manager'], 'the role in each company');
    T::eq($b['profile']['name'], 'Manager', 'name alias of full_name');
    foreach (['id', 'email', 'full_name', 'name', 'role', 'can_see_cost', 'permissions', 'active_company_id', 'csrf_token'] as $k) { T::ok(array_key_exists($k, $b['profile']), "profile.$k"); }
    $u = Env::as('user')->get('bootstrap')->json();
    T::ok(isset($u['sell_prices']) && !isset($u['prices']), 'sell_prices only for role user');
    $co = Env::as('manager')->get('companies')->json();
    T::eq(array_keys($co['companies'][0]), ['id', 'name', 'is_active', 'archived', 'role'], 'GET companies uses the same entries');
});

t('409 answers carry a machine-readable code the Store acts on', function () {
    $a = Env::as('admin');
    $s = $a->get('settings')->json();
    $a->patch('settings', ['expected_updated_at' => $s['updated_at'], 'legal_name' => 'One']);
    $stale = $a->patch('settings', ['expected_updated_at' => $s['updated_at'], 'legal_name' => 'Two']);
    T::eq([$stale->status, $stale->json()['code'] ?? null], [409, 'stale'], 'a stale lock is code stale');
    $a->company = 2;
    $tab = $a->get('customers');
    T::eq([$tab->status, $tab->json()['code'] ?? null], [409, 'company_changed'], 'a stale tab is code company_changed');
    $a->company = 1;
    $m = Env::as('manager');
    $m->post('brands', ['name' => 'Dup']);
    T::eq($m->post('brands', ['name' => 'dup'])->json()['code'] ?? null, 'exists', 'a duplicate is code exists');
    Env::ctl('seed', ['tables' => ['quote_items' => [['id' => 1, 'company_id' => 1, 'product_id' => 1, 'brand_id' => 1]]]]);
    T::eq($m->delete('brands/1')->json()['code'] ?? null, 'in_use', 'a used master is code in_use');
    T::eq($a->post('users', ['email' => Env::email('outsider'), 'role' => 'user', 'companies' => [1]])->json()['code'] ?? null, 'exists_in_auth', 'a login that exists elsewhere');
    $a->patch('companies/2', ['is_active' => false]);
    $last = $a->patch('companies/1', ['is_active' => false]);
    T::eq($last->json()['code'] ?? null, 'last_company', 'the last company');
});

t('400 answers name the wrong fields so the form can highlight them', function () {
    $m = Env::as('manager');
    $r = $m->post('customers', ['name' => '', 'gstin' => 'BAD', 'email' => 'nope']);
    T::status($r, 400, 'invalid customer');
    T::eq(array_keys($r->json()), ['error', 'fields'], 'shape {error, fields}');
    T::eq(array_keys($r->json()['fields']), ['name', 'email', 'gstin'], 'every failing field is named');
    $r2 = $m->post('customers', ['name' => 'Ok', 'gstin' => 'BAD']);
    T::contains($r2->json()['fields']['gstin'], 'GSTIN', 'gstin field sentence');
    $a = Env::as('admin');
    $r3 = $a->post('users', ['email' => 'x@test.local', 'role' => 'user', 'companies' => [], 'password' => 'a-good-password-1']);
    T::status($r3, 400, 'a non-admin needs a company');
    T::eq(array_keys($r3->json()['fields']), ['companies'], 'companies');
    T::status($a->post('users', ['email' => 'adm2@test.local', 'role' => 'admin', 'companies' => [], 'password' => 'a-good-password-1']), 201, 'an admin may have none (admins open every company)');
    $r4 = Env::anon()->req('POST', 'auth/login', ['email' => 'bad', 'password' => 'x']);
    T::eq(array_keys($r4->json()['fields'] ?? []), ['email'], 'login email');
    $stamp = $a->get('settings')->json()['updated_at'];
    $r5 = $a->patch('settings', ['expected_updated_at' => $stamp, 'quote_prefix' => 'TOOLONG12']);
    T::eq(array_keys($r5->json()['fields'] ?? []), ['quote_prefix'], 'settings prefix');
});
