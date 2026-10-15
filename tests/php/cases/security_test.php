<?php
declare(strict_types=1);

// Cost privacy, the second layer, error mapping and error hygiene, how the Supabase client talks, audit coverage.

const COST_WORDS = ['cost', 'costs', 'cost_total', 'unit_cost', 'unit_cost_override', 'rate_override', 'rate_source', 'markup_pct', 'markup_applied', 'default_markup_pct',
                    'avg_markup_pct', 'cost_updated_at', 'margin', 'margin_pct'];

/** Every object key in a decoded JSON answer, any depth. */
function allKeys(mixed $v, array &$out = []): array
{
    if (is_array($v)) {
        foreach ($v as $k => $x) { if (is_string($k)) { $out[$k] = true; } allKeys($x, $out); }
    }
    return array_keys($out);
}

function costKeysIn(string $raw): array
{
    return array_values(array_intersect(allKeys(json_decode($raw, true)), COST_WORDS));
}

t('role user: no cost key in ANY answer, even when the database over-delivers', function () {
    Env::cfg(['leak_cost' => true, 'leak_rows' => true]);
    $m = Env::as('manager');
    $u = Env::as('user');
    $quote = makeQuote($m);
    $uq = makeQuote($u);
    $gets = ['bootstrap', 'settings', 'brands', 'products', 'units', 'product-categories', 'bom-groups', 'bom-templates', 'bom-templates/1', 'pricelists', 'pricelists/1', 'sell-prices',
             'customers', 'customers/1', "quotes/{$quote['id']}", "quotes/{$uq['id']}", 'quotes', "quotes/{$quote['id']}/notes", 'dashboard', 'activity', 'companies', 'auth/me', 'customers/1/documents'];
    foreach ($gets as $path) {
        $r = $u->get($path);
        T::ok($r->status < 500, "GET $path -> {$r->status}");
        T::eq(costKeysIn($r->raw), [], "user GET $path has no cost key");
    }
    $post = $u->post('quotes/preview', ['quote' => Env::quoteBody()]);
    T::eq(costKeysIn($post->raw), [], 'user preview');
    $post = $u->post('quotes', ['quote' => Env::quoteBody()]);
    T::eq(costKeysIn($post->raw), [], 'user quote create');
    $put = $u->put("quotes/{$uq['id']}", ['expected_updated_at' => $uq['updated_at'], 'quote' => Env::quoteBody()]);
    T::eq(costKeysIn($put->raw), [], 'user quote save');
    // positive control: the same answers DO carry the keys for a manager, so the test can see them
    T::ok(count(costKeysIn($m->get("quotes/{$quote['id']}")->raw)) > 0, 'a manager\'s quote carries cost keys');
    T::ok(count(costKeysIn($m->get('brands')->raw)) > 0, 'a manager\'s brands show what the leaking database returned (the scrub is for users only)');
    T::eq(array_keys(Env::as('user')->get('quotes/' . $quote['id'])->json()['boms'][0]), ['name', 'qty', 'specs', 'items', 'unit_sell', 'amount'], 'sell side of a BOM only');
});

t('role user: the cost-bearing values never appear in the body either', function () {
    Env::cfg(['leak_cost' => true]);
    $u = Env::as('user');
    $m = Env::as('manager');
    $q = makeQuote($m);
    $raw = $u->get("quotes/{$q['id']}")->raw . $u->get('bootstrap')->raw . $u->get('dashboard')->raw;
    foreach (['"unit_cost"', '"markup', '"cost"', 'rate_override', '175', '"cost_total"'] as $needle) { T::lacks($raw, $needle, "user answers lack $needle"); }
});

t('a stale role in the session is no way round the database (second layer)', function () {
    $m = Env::as('manager');
    Env::setRow('profiles', ['user_id' => Env::UID['manager']], ['role' => 'user']);        // demoted behind the session's back
    T::eq($m->get('prices')->json(), [], 'the price matrix comes back empty: the database gives a user zero cost rows');
    Env::clearLog();
    $r = $m->post('brands', ['name' => 'After demotion']);
    T::status($r, 403, 'the write is refused by row-level security even though the cached role still said manager');
    T::eq(array_values(array_filter(table('brands'), static fn ($b) => $b['name'] === 'After demotion')), [], 'nothing was written');
    $me = $m->get('auth/me')->json();
    T::eq([$me['role'], $me['can_see_cost']], ['user', false], 'and the next profile read corrects the session');
    T::status($m->get('prices'), 403, 'now PHP refuses too');
    T::eq($m->get('bootstrap')->json()['profile']['role'], 'user', 'bootstrap agrees');
});

// ── database error mapping ────────────────────────────────────────────────

t('database errors map to the right status with the function\'s own sentence', function () {
    $m = Env::as('manager');
    $cases = [
        ['PT400', 400, 'Quantity must be above zero.', 400], ['PT403', 403, 'You cannot do that here.', 403], ['PT404', 404, 'That quote does not exist.', 404], ['PT409', 409, 'A won quote cannot be edited.', 409],
    ];
    foreach ($cases as [$code, $http, $sentence, $want]) {
        Env::failNext('#POST /rest/v1/brands#', $http, ['code' => $code, 'message' => $sentence, 'details' => null, 'hint' => null]);
        $r = $m->post('brands', ['name' => 'X' . $code]);
        T::status($r, $want, "SQLSTATE $code");
        T::eq($r->error(), $sentence, "$code: the function's sentence is shown");
    }
    $table = [
        ['23505', 409, 'already exists', null], ['23514', 400, 'out of range', null], ['22P02', 400, 'out of range', null], ['22003', 400, 'out of range', null], ['42501', 403, 'permission', null],
        ['23503', 409, 'Deactivate it instead', 'Key (id)=(5) is still referenced from table "quote_items".'], ['23503', 409, 'does not exist', 'Key (brand_id)=(99) is not present in table "brands".'],
    ];
    foreach ($table as [$code, $want, $contains, $details]) {
        Env::failNext('#POST /rest/v1/brands#', $want === 409 ? 409 : 400, ['code' => $code, 'message' => 'raw database text that must not be shown', 'details' => $details]);
        $r = $m->post('brands', ['name' => 'Y' . $code]);
        T::status($r, $want, "SQLSTATE $code");
        T::contains($r->error(), $contains, "$code: plain English");
        T::lacks($r->error(), 'raw database text', "$code: the raw database text is not shown");
    }
    Env::failNext('#POST /rest/v1/brands#', 403, ['code' => '42501', 'message' => 'new row violates row-level security policy for table "brands"']);
    $r = $m->post('brands', ['name' => 'RLS']);
    T::status($r, 403, 'RLS refusal');
    T::lacks($r->raw, 'brands"', 'without the table name');
});

t('unknown database errors are a generic 500 with a reference; the detail goes to the log', function () {
    $m = Env::as('manager');
    $secret = 'relation "estimator.quotes" does not exist: SELECT * FROM estimator.quotes WHERE company_id = 1 at /var/www/api/lib/Supabase.php:99';
    foreach ([500, 400, 503] as $http) {
        Env::failNext('#POST /rest/v1/brands#', $http, ['code' => 'XX000', 'message' => $secret, 'details' => 'Key (x)=(1)', 'hint' => 'check pg_hba.conf']);
        $r = $m->post('brands', ['name' => 'Z' . $http]);
        T::status($r, 500, "unknown error with HTTP $http");
        T::contains($r->error(), 'Something went wrong', 'plain sentence');
        T::ok(preg_match('/reference [0-9a-f]{6}\)/', $r->error()) === 1, 'with a reference to quote to the administrator');
        foreach (['relation', 'estimator.', 'SELECT', '/var/www', '.php', 'pg_hba', 'XX000', 'Key (x)'] as $leak) { T::lacks($r->raw, $leak, "no $leak in the answer"); }
    }
    T::contains(Env::errorLog(), 'XX000', 'the code is in the server log');
    T::contains(Env::errorLog(), 'estimator.quotes', 'and so is the database text');
    T::lacks(Env::errorLog(), 'test-anon-key', 'but never a key');
    T::lacks(Env::errorLog(), 'test-service-key', 'service key either');
    Env::failNext('#POST /rest/v1/brands#', 409, ['code' => 'PT409', 'message' => 'ERROR: relation "estimator.quotes" violates something in /var/www/x.php']);
    $r = $m->post('brands', ['name' => 'PT with internals']);
    T::status($r, 409, 'a PT code still maps');
    T::lacks($r->raw, 'relation', 'but a message that looks like an internal error is replaced');
    T::lacks($r->raw, '/var/www', 'no path');
});

t('a rejected token (401) from the database ends the session; a dead database is a generic 500; an unconfigured server is 503', function () {
    $c = Env::as('manager');
    Env::failNext('#GET /rest/v1/customers#', 401, ['code' => 'PGRST301', 'message' => 'JWT expired']);
    $r = $c->get('customers');
    T::status($r, 401, 'JWT expired');
    T::status($c->get('auth/me'), 401, 'the PHP session was ended too');
    $dead = new Client(Env::brokenApi('dead'));
    $r = $dead->req('POST', 'auth/login', ['email' => 'user@test.local', 'password' => 'pw-user-1234']);
    T::ok($r->status === 500 || $r->status === 401, 'login against an unreachable database fails (HTTP ' . $r->status . ')');
    T::lacks($r->raw, '127.0.0.1', 'without the address of the database');
    T::lacks($r->raw, 'curl', 'or the client library');
    $empty = new Client(Env::brokenApi('empty'));
    $r = $empty->get('auth/me');
    T::status($r, 503, 'no configuration');
    T::lacks($r->raw, 'estimator-config', 'does not name the config file');
    T::lacks($r->raw, 'SUPABASE', 'nor the key names');
});

// ── how the Supabase client talks ─────────────────────────────────────────

t('every data call names the schema, carries the user\'s own token, and the service key stays in its three jobs', function () {
    $admin = Env::as('admin');
    $m = Env::as('manager');
    $u = Env::as('user');
    Env::clearLog();
    foreach ([$admin, $m, $u] as $c) {
        foreach (Routes::all() as $route) {
            [$method, $pattern, $min] = $route;
            if (in_array($method . ' ' . $pattern, ['POST auth/login', 'POST auth/logout'], true)) { continue; }
            probe($c, $route);
        }
    }
    $m->post('brands', ['name' => 'Schema check']);
    $u->upload('customers/2/documents', Samples::pdf(), 'a.pdf', 'application/pdf', ['doc_type' => 'Other']);
    $a = Env::as('admin');
    $a->post('users', ['email' => 'svc@test.local', 'password' => 'a-good-password-1', 'role' => 'user', 'companies' => [1]]);
    $a->upload('settings/logo', Samples::png(), 'l.png', 'image/png', ['expected_updated_at' => $a->get('settings')->json()['updated_at']]);
    $seen = ['rest' => 0, 'storage' => 0, 'service' => 0];
    foreach (Env::log() as $e) {
        $p = $e['p'];
        if (str_starts_with($p, '/rest/v1/')) {
            $seen['rest']++;
            if (in_array($e['m'], ['GET', 'HEAD'], true)) { T::eq($e['accept_profile'], 'estimator', "Accept-Profile on $p"); T::eq($e['content_profile'], null, "no Content-Profile on a GET of $p"); }
            else { T::eq($e['content_profile'], 'estimator', "Content-Profile on {$e['m']} $p"); }
            if ($e['apikey'] === 'service') {
                $seen['service']++;
                T::ok(($e['m'] === 'POST' && $p === '/rest/v1/audit_log' && ($e['body'][0]['source'] ?? '') === 'auth') || str_starts_with($p, '/rest/v1/rpc/login_throttle_'), "the service key is used on $p only for sign-in events and the throttle");
            } else {
                T::eq($e['bearer'], 'user', "{$e['m']} $p carries the signed-in user's own token (RLS stays in force)");
            }
            T::eq($e['apikey'] === 'bad', false, 'a valid anon key');
        } elseif (str_starts_with($p, '/storage/v1/')) {
            $seen['storage']++;
            T::eq($e['bearer'], 'user', "storage {$e['m']} uses the user's token");
            T::eq($e['apikey'], 'anon', 'with the anon key');
        } elseif (str_starts_with($p, '/auth/v1/admin/')) {
            T::eq($e['apikey'], 'service', 'the Auth admin API uses the service key');
        }
    }
    T::ok($seen['rest'] > 150 && $seen['storage'] >= 2 && $seen['service'] >= 1, 'the sample is big enough to mean something: ' . json_encode($seen));
});

t('the service key never touches business tables', function () {
    $a = Env::as('admin');
    $a->post('users', ['email' => 'svc2@test.local', 'password' => 'a-good-password-1', 'role' => 'user', 'companies' => [1]]);
    Env::anon()->req('POST', 'auth/login', ['email' => 'user@test.local', 'password' => 'wrong-password-1']);
    foreach (Env::log() as $e) {
        if ($e['apikey'] === 'service') {
            T::ok(!preg_match('#/rest/v1/(profiles|companies|customers|quotes|invoices|prices|brands|products)\b#', $e['p']), "service key on {$e['p']}");
        }
    }
});

// ── audit coverage ─────────────────────────────────────────────────────────

/** Runs $do, then waits for the audit action (api events) or checks the rpc that writes it inside the database (fn events). */
function audited(string $label, callable $do, string $expect): void
{
    Env::clearLog();
    $res = $do();
    if (!($res instanceof Res) || $res->status >= 300) {
        T::fail("$label: the scenario itself did not succeed (HTTP " . ($res instanceof Res ? $res->status . ' ' . $res->raw : '?') . ')');
        return;
    }
    if (str_starts_with($expect, 'rpc:')) {
        T::ok(rpcCalls(substr($expect, 4)) >= 1, "$label: audit event is written by the database function " . substr($expect, 4));
        return;
    }
    $found = false;
    for ($i = 0; $i < 20 && !$found; $i++) {
        $found = in_array($expect, Env::auditActions(), true);
        if (!$found) { usleep(100000); }
    }
    T::ok($found, "$label: audit action '$expect' recorded (saw " . json_encode(Env::auditActions()) . ')');
}

t('every write route leaves an audit trail (PHP event, or the database function writes it)', function () {
    $a = Env::as('admin');
    $m = Env::as('manager');
    $u = Env::as('user');
    $stamp = fn () => $a->get('settings')->json()['updated_at'];
    audited('auth/login', fn () => Env::anon()->login('user@test.local', 'pw-user-1234'), 'login');
    audited('auth/logout', fn () => Env::as('user2')->post('auth/logout'), 'logout');
    audited('auth/change-password', fn () => Env::as('user2')->post('auth/change-password', ['current_password' => 'pw-user2-1234', 'new_password' => 'another-pw-12']), 'change_password');
    audited('companies/switch', fn () => $m->post('companies/switch', ['company_id' => 2]), 'switch');
    $m->post('companies/switch', ['company_id' => 1]);
    audited('POST companies', fn () => $a->post('companies', ['name' => 'Audit Co']), 'create_company');
    audited('PATCH companies/{id}', fn () => $a->patch('companies/4', ['name' => 'Audit Co 2']), 'update_company');
    audited('POST users', fn () => $a->post('users', ['email' => 'aud@test.local', 'password' => 'a-good-password-1', 'role' => 'user', 'companies' => [1]]), 'create_user');
    audited('PATCH users', fn () => $a->patch('users/' . Env::UID['user'], ['full_name' => 'Audit User']), 'update_user');
    audited('reset-password', fn () => $a->post('users/' . Env::UID['user'] . '/reset-password', ['password' => 'reset-password-99']), 'reset_password');
    audited('PATCH settings', fn () => $a->patch('settings', ['expected_updated_at' => $stamp(), 'legal_name' => 'Audit Name']), 'update_settings');
    audited('POST settings/logo', fn () => $a->upload('settings/logo', Samples::png(), 'l.png', 'image/png', ['expected_updated_at' => $stamp()]), 'upload_logo');
    audited('DELETE settings/logo', fn () => $a->delete('settings/logo', ['expected_updated_at' => $stamp()]), 'remove_logo');
    foreach (['units', 'product-categories', 'bom-groups'] as $list) {
        $row = null;
        audited("POST $list", function () use ($m, $list, &$row) { $r = $m->post($list, ['name' => 'Audit ' . $list]); $row = $r->json(); return $r; }, 'create');
        audited("PATCH $list", fn () => $m->patch("$list/{$row['id']}", ['expected_updated_at' => $row['updated_at'], 'name' => 'Audit2 ' . $list]), 'update');
        audited("DELETE $list", fn () => $m->delete("$list/{$row['id']}"), 'delete');
    }
    $b = null;
    audited('POST brands', function () use ($m, &$b) { $r = $m->post('brands', ['name' => 'Audit Brand']); $b = $r->json(); return $r; }, 'create');
    audited('PATCH brands', fn () => $m->patch("brands/{$b['id']}", ['expected_updated_at' => $b['updated_at'], 'note' => 'n']), 'update');
    audited('DELETE brands', fn () => $m->delete("brands/{$b['id']}"), 'delete');
    $p = null;
    audited('POST products', function () use ($m, &$p) { $r = $m->post('products', ['name' => 'Audit Product']); $p = $r->json(); return $r; }, 'create');
    audited('PATCH products', fn () => $m->patch("products/{$p['id']}", ['expected_updated_at' => $p['updated_at'], 'spec' => 'n']), 'update');
    audited('DELETE products', fn () => $m->delete("products/{$p['id']}"), 'delete');
    audited('PUT prices', fn () => $m->put('prices', ['cells' => [['brand_id' => 1, 'product_id' => 1, 'unit_cost' => '181']]]), 'update_prices');
    $t = null;
    audited('POST bom-templates', function () use ($m, &$t) { $r = $m->post('bom-templates', templateBody()); $t = $r->json(); return $r; }, 'create');
    audited('PUT bom-templates', fn () => $m->put("bom-templates/{$t['id']}", templateBody(['expected_updated_at' => $t['updated_at']])), 'update');
    audited('DELETE bom-templates', fn () => $m->delete("bom-templates/{$t['id']}"), 'delete');
    $pl = null;
    audited('POST pricelists', function () use ($m, &$pl) { $r = $m->post('pricelists', ['name' => 'Audit PL']); $pl = $r->json(); return $r; }, 'create');
    audited('PATCH pricelists', fn () => $m->patch("pricelists/{$pl['id']}", ['expected_updated_at' => $pl['updated_at'], 'notes' => 'n']), 'update');
    audited('PUT pricelists/prices', fn () => $m->put("pricelists/{$pl['id']}/prices", ['cells' => [['brand_id' => 1, 'product_id' => 1, 'unit_cost' => '150']]]), 'update_prices');
    audited('PUT pricelists/assignments', fn () => $m->put("pricelists/{$pl['id']}/assignments", ['customer_ids' => [1]]), 'assign_pricelist');
    audited('DELETE pricelists', fn () => $m->delete("pricelists/{$pl['id']}"), 'delete');
    $cu = null;
    audited('POST customers', function () use ($u, &$cu) { $r = $u->post('customers', customerBody(['gstin' => '31AAAAA0000A1Z5'])); $cu = $r->json(); return $r; }, 'create');
    audited('PATCH customers', fn () => $u->patch("customers/{$cu['id']}", ['expected_updated_at' => $cu['updated_at'], 'city' => 'Audit City']), 'update');
    $doc = null;
    audited('POST documents', function () use ($u, $cu, &$doc) { $r = $u->upload("customers/{$cu['id']}/documents", Samples::pdf(), 'a.pdf', 'application/pdf', ['doc_type' => 'Other']); $doc = $r->json(); return $r; }, 'upload_document');
    audited('GET document file', fn () => $u->get("customers/{$cu['id']}/documents/{$doc['id']}/file"), 'download_document');
    audited('DELETE document', fn () => $m->delete("customers/{$cu['id']}/documents/{$doc['id']}", ['reason' => 'test']), 'void_document');
    $q = null;
    audited('POST quotes', function () use ($u, &$q) { $r = $u->post('quotes', ['quote' => Env::quoteBody()]); $q = $r->json()['quote']; return $r; }, 'rpc:save_quote');
    audited('PUT quotes', fn () => $u->put("quotes/{$q['id']}", ['expected_updated_at' => $q['updated_at'], 'quote' => Env::quoteBody()]), 'rpc:save_quote');
    $st = null;
    audited('POST quotes/status', function () use ($m, &$q, &$st) { $cur = $m->get("quotes/{$q['id']}")->json(); $r = $m->post("quotes/{$q['id']}/status", ['expected_updated_at' => $cur['updated_at'], 'status' => 'won']); $st = $r->json(); return $r; }, 'rpc:set_quote_status');
    $n = null;
    audited('POST notes', function () use ($u, $q, &$n) { $r = $u->post("quotes/{$q['id']}/notes", ['note' => 'audit']); $n = $r->json(); return $r; }, 'add_note');
    audited('DELETE note', fn () => $u->delete("quotes/{$q['id']}/notes/{$n['id']}"), 'void_note');
    $inv = null;
    audited('POST invoice', function () use ($m, $q, &$inv) { $cur = $m->get("quotes/{$q['id']}")->json(); $r = $m->post("quotes/{$q['id']}/invoice", ['expected_updated_at' => $cur['updated_at']]); $inv = $r->json(); return $r; }, 'rpc:create_invoice_from_quote');
    $pay = null;
    audited('POST payment', function () use ($m, $inv, &$pay) { $r = $m->post("invoices/{$inv['id']}/payments", ['paid_on' => '2026-10-15', 'amount' => '10', 'mode' => 'Cash']); $pay = $r->json(); return $r; }, 'rpc:record_payment');
    audited('void payment', fn () => $m->post('payments/' . $pay['payments'][0]['id'] . '/void', ['reason' => 'test']), 'rpc:void_payment');
    audited('PATCH invoice', function () use ($m, $inv) { $cur = $m->get("invoices/{$inv['id']}")->json(); return $m->patch("invoices/{$inv['id']}", ['expected_updated_at' => $cur['updated_at'], 'due_date' => '2026-12-01']); }, 'rpc:update_invoice');
    audited('void invoice', function () use ($m, $inv) { $cur = $m->get("invoices/{$inv['id']}")->json(); return $m->post("invoices/{$inv['id']}/void", ['expected_updated_at' => $cur['updated_at'], 'reason' => 'test']); }, 'rpc:void_invoice');
    $po = null;
    audited('POST purchase-order', function () use ($m, $q, &$po) { $r = $m->post("quotes/{$q['id']}/purchase-order"); $po = $r->json(); return $r; }, 'rpc:create_po_from_quote');
    audited('PATCH purchase-order', fn () => $m->patch("purchase-orders/{$po['id']}", ['expected_updated_at' => $po['updated_at'], 'note' => 'n']), 'update');
    audited('void purchase-order', function () use ($m, $po) { $cur = $m->get("purchase-orders/{$po['id']}")->json(); return $m->post("purchase-orders/{$po['id']}/void", ['expected_updated_at' => $cur['updated_at'], 'reason' => 'test']); }, 'rpc:void_purchase_order');
    Env::ctl('seed', ['tables' => ['po_items' => [['id' => 1, 'company_id' => 1, 'po_id' => $po['id'], 'line_no' => 1, 'qty' => 4, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']]]]);
    audited('PATCH po item', fn () => $m->patch("purchase-orders/{$po['id']}/items/1", ['expected_updated_at' => '2026-10-01T00:00:00.000000+00:00', 'received_qty' => '1']), 'update_item');
});

t('the audit rows carry the session company and never a password, token or key', function () {
    $m = Env::as('manager');
    $m->post('companies/switch', ['company_id' => 2]);
    $m->post('brands', ['name' => 'Company two brand']);
    Env::anon()->req('POST', 'auth/login', ['email' => 'manager@test.local', 'password' => 'wrong-password-77']);
    Env::auditActions();
    $rows = [];
    foreach (Env::log() as $e) { if ($e['p'] === '/rest/v1/audit_log' && $e['m'] === 'POST') { foreach ($e['body'] as $row) { $rows[] = $row; } } }
    T::ok(count($rows) >= 3, 'rows were written: ' . count($rows));
    foreach ($rows as $row) {
        if (($row['source'] ?? '') === 'auth') { T::eq($row['company_id'], null, 'sign-in events belong to no company'); continue; }
        T::ok(in_array($row['company_id'], [1, 2], true) || $row['entity'] === 'session', 'company id is the session\'s: ' . json_encode($row));
    }
    $create = array_values(array_filter($rows, static fn ($r) => $r['action'] === 'create' && $r['entity'] === 'brands'));
    T::eq($create[0]['company_id'], 2, 'the brand was created in company 2 and audited there');
    T::lacks(json_encode($rows), 'wrong-password-77', 'no password in an audit row');
    T::lacks(json_encode($rows), 'test-anon-key', 'no key');
    T::lacks(json_encode($rows), 'at_', 'no token');
    foreach ($rows as $row) { T::ok(!array_key_exists('at', $row) && !array_key_exists('actor', $row), 'who and when are left to the database, not sent by us'); }
});

t('an audit row that cannot be written is logged and never costs the user their work', function () {
    $m = Env::as('manager');
    Env::failNext('#POST /rest/v1/audit_log#', 500, ['code' => 'XX000', 'message' => 'audit down']);
    $r = $m->post('brands', ['name' => 'Work survives']);
    T::status($r, 201, 'the brand is saved');
    for ($i = 0; $i < 20 && !str_contains(Env::errorLog(), 'audit-failed'); $i++) { usleep(100000); }
    T::contains(Env::errorLog(), 'audit-failed', 'the lost event is in the server log, with its row');
    T::contains(Env::errorLog(), 'Work survives', 'so an administrator can replay it');
});
