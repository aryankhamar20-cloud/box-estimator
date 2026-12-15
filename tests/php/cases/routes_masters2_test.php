<?php
declare(strict_types=1);

// From the merged Masters port: settings fields and prefix rule, pricelist headers (created_at, price_count), logo delete stamp.

t('settings: validity_days and default_discount_pct, bank fields, in GET and bootstrap', function () {
    $a = Env::as('admin');
    $s = $a->get('settings')->json();
    $r = $a->patch('settings', ['expected_updated_at' => $s['updated_at'], 'validity_days' => 45, 'default_discount_pct' => '2.5', 'bank_name' => 'State Bank', 'bank_account' => '123456789012']);
    T::status($r, 200, 'save');
    T::eq([$r->json()['validity_days'], (float) $r->json()['default_discount_pct'], $r->json()['bank_name'], $r->json()['bank_account']], [45, 2.5, 'State Bank', '123456789012'], 'saved and returned');
    T::eq($a->get('bootstrap')->json()['settings']['validity_days'], 45, 'bootstrap settings carry validity_days');
    T::ok(array_key_exists('default_discount_pct', Env::as('user')->get('bootstrap')->json()['settings']), 'and default_discount_pct, for every role');
    $stamp = $r->json()['updated_at'];
    foreach ([['validity_days' => 0], ['validity_days' => 3651], ['validity_days' => '30.5'], ['validity_days' => 'x'], ['default_discount_pct' => '100.01'], ['default_discount_pct' => '-1'],
              ['default_discount_pct' => '1.234'], ['bank_name' => str_repeat('b', 121)], ['bank_account' => str_repeat('9', 41)]] as $bad) {
        $x = $a->patch('settings', ['expected_updated_at' => $stamp] + $bad);
        T::status($x, 400, 'settings ' . json_encode($bad));
        T::eq(array_keys($x->json()['fields'] ?? []), array_keys($bad), 'names the field ' . array_key_first($bad));
    }
    foreach ([['validity_days' => 1], ['validity_days' => 3650], ['default_discount_pct' => 0], ['default_discount_pct' => 100]] as $good) {
        $ok = $a->patch('settings', ['expected_updated_at' => $stamp] + $good);
        T::status($ok, 200, 'settings ' . json_encode($good));
        $stamp = $ok->json()['updated_at'];
    }
});

t('document prefixes follow the SQL check: 1-8 letters/digits, hyphen only inside, case kept', function () {
    $a = Env::as('admin');
    $stamp = $a->get('settings')->json()['updated_at'];
    foreach (['Q', 'sm', 'Sm-Q', 'ABCDEFGH', 'A-B-C', 'a1-b2', 'X--Y'] as $good) {
        $r = $a->patch('settings', ['expected_updated_at' => $stamp, 'quote_prefix' => $good, 'po_prefix' => $good]);
        T::status($r, 200, "prefix $good");
        T::eq([$r->json()['quote_prefix'], $r->json()['po_prefix']], [$good, $good], "$good is stored as typed (no upper-casing)");
        $stamp = $r->json()['updated_at'];
    }
    foreach (['', 'ABCDEFGHI', '-AB', 'AB-', 'A B', 'A/B', 'A_B', "A\nB", 'Ä', '-', 'A.B'] as $bad) {
        T::status($a->patch('settings', ['expected_updated_at' => $stamp, 'quote_prefix' => $bad]), 400, 'prefix ' . json_encode($bad));
    }
});

t('pricelists: created_at on every header, price_count only for cost roles', function () {
    $m = Env::as('manager');
    $u = Env::as('user');
    $a = $m->post('pricelists', ['name' => 'Dealer', 'copy_from_matrix' => true]);
    T::status($a, 201, 'create');
    T::ok(isset($a->json()['created_at']), 'created_at in the create answer');
    T::eq($a->json()['price_count'], 1, 'price_count in the manager\'s create answer (one cell copied)');
    $b = $m->post('pricelists', ['name' => 'Empty'])->json();
    T::eq($b['price_count'], 0, 'an empty list counts 0');
    $list = array_column($m->get('pricelists')->json(), null, 'name');
    T::eq([$list['Dealer']['price_count'], $list['Empty']['price_count'], isset($list['Dealer']['created_at'])], [1, 0, true], 'list rows');
    $one = $m->get('pricelists/' . $a->json()['id'])->json();
    T::eq([$one['price_count'], count($one['prices']), isset($one['created_at'])], [1, 1, true], 'one list: count and prices');
    $uList = Env::as('user')->get('pricelists');
    T::lacks($uList->raw, 'price_count', 'a user never gets price_count');
    T::lacks($uList->raw, 'pricelist_prices', 'nor the embedded relation');
    T::ok(isset($uList->json()[0]['created_at']), 'but created_at');
    $uOne = $u->get('pricelists/' . $a->json()['id']);
    T::ok(!array_key_exists('prices', $uOne->json()) && !array_key_exists('price_count', $uOne->json()), 'one list as a user: no prices, no count');
    $p = $m->patch('pricelists/' . $b['id'], ['expected_updated_at' => $b['updated_at'], 'notes' => 'n']);
    T::eq([$p->status, $p->json()['price_count'], isset($p->json()['created_at'])], [200, 0, true], 'patch answer');
    $embeds = array_filter(Env::dataLog(), static fn ($e) => str_contains(json_encode($e['q']['select'] ?? ''), 'pricelist_prices(count)'));
    T::ok(count($embeds) > 0, 'the count is an embedded count in the same request, not a second query');
    foreach (Env::dataLog() as $e) { if ($e['role'] === 'user') { T::lacks(json_encode($e['q']['select'] ?? ''), 'pricelist_prices', 'a user\'s request never asks for it'); } }
});

t('pricelists: assignments answer {customer_ids}; a list a quote used is a 409 in_use', function () {
    $m = Env::as('manager');
    $pl = $m->post('pricelists', ['name' => 'Used'])->json();
    $r = $m->put("pricelists/{$pl['id']}/assignments", ['customer_ids' => [2, 1]]);
    T::eq([$r->status, array_keys($r->json()), $r->json()['customer_ids']], [200, ['customer_ids'], [1, 2]], 'exactly {customer_ids}, sorted');
    Env::ctl('seed', ['tables' => ['quotes' => [['id' => 70, 'company_id' => 1, 'pricelist_id' => $pl['id'], 'status' => 'draft', 'updated_at' => '2026-10-01T00:00:00.000000+00:00']]]]);
    $d = $m->delete("pricelists/{$pl['id']}");
    T::eq([$d->status, $d->json()['code'] ?? null], [409, 'in_use'], 'delete a used list');
});

t('settings/logo DELETE: 204 and the new updated_at in X-Updated-At', function () {
    $a = Env::as('admin');
    $stamp = $a->get('settings')->json()['updated_at'];
    $up = $a->upload('settings/logo', Samples::png(), 'l.png', 'image/png', ['expected_updated_at' => $stamp]);
    T::status($up, 201, 'upload');
    $del = $a->delete('settings/logo', ['expected_updated_at' => $up->json()['updated_at']]);
    T::status($del, 204, 'remove');
    T::eq($del->raw, '', 'no body');
    $now = $a->get('settings')->json();
    T::eq($del->headers['x-updated-at'] ?? null, $now['updated_at'], 'the header carries the settings row\'s new updated_at');
    T::ok($now['updated_at'] !== $up->json()['updated_at'], 'which differs from the one before');
    $next = $a->patch('settings', ['expected_updated_at' => $del->headers['x-updated-at'], 'tagline' => 'Next edit without a reload']);
    T::status($next, 200, 'and is good for the next edit');
});

t('pricelists from the view v_pricelists (USE_V_PRICELISTS=1): price_count for cost roles, never for a user', function () {
    $m0 = Env::as('manager');
    $a = $m0->post('pricelists', ['name' => 'Dealer', 'copy_from_matrix' => true])->json();
    $base = Env::apiWith('vpl', ['USE_V_PRICELISTS' => '1']);
    $m = new Client($base);
    $m->login(Env::email('manager'), Env::PASSWORDS['manager']);
    $u = new Client($base);
    $u->login(Env::email('user'), Env::PASSWORDS['user']);
    Env::clearLog();
    $list = $m->get('pricelists')->json();
    T::eq([$list[0]['name'], $list[0]['price_count'], isset($list[0]['created_at'])], ['Dealer', 1, true], 'the manager list');
    $reads = array_unique(array_column(array_filter(Env::dataLog(), static fn ($e) => $e['m'] === 'GET' && str_contains($e['p'], 'pricelist')), 'p'));
    T::ok(in_array('/rest/v1/v_pricelists', $reads, true) && !in_array('/rest/v1/pricelists', $reads, true), 'read from the view: ' . json_encode(array_values($reads)));
    foreach (Env::dataLog() as $e) { T::lacks(json_encode($e['q']['select'] ?? ''), 'pricelist_prices(count)', 'no embedded count when the view is on'); }
    $ul = $u->get('pricelists');
    T::lacks($ul->raw, 'price_count', 'a user: the NULL count is not sent');
    T::ok(isset($ul->json()[0]['created_at']), 'a user still gets created_at');
    $one = $m->get('pricelists/' . $a['id'])->json();
    T::eq([$one['price_count'], count($one['prices'])], [1, 1], 'get one');
    $uo = $u->get('pricelists/' . $a['id'])->json();
    T::ok(!array_key_exists('price_count', $uo) && !array_key_exists('prices', $uo), 'get one as a user');
    Env::clearLog();
    $p = $m->patch('pricelists/' . $a['id'], ['expected_updated_at' => $a['updated_at'], 'notes' => 'n']);
    T::eq([$p->status, $p->json()['price_count']], [200, 1], 'write answers come from the view too');
    $writes = array_filter(Env::dataLog(), static fn ($e) => $e['m'] === 'PATCH');
    T::eq(array_values(array_unique(array_column($writes, 'p'))), ['/rest/v1/pricelists'], 'the write itself went to the table');
});

t('the profile reads carry must_change_password (the password routes of P3C use it)', function () {
    Env::setRow('profiles', ['user_id' => Env::UID['user']], ['must_change_password' => true]);
    $c = new Client(Env::$apiBase);
    $login = $c->login(Env::email('user'), Env::PASSWORDS['user']);
    T::eq($login->json()['must_change_password'], true, 'sign-in answer');
    T::eq($c->get('auth/me')->json()['must_change_password'], true, 'auth/me');
    $gated = $c->get('bootstrap');         // the S14 gate: a locked login cannot load anything else (see mustchange_test.php); bootstrap itself is checked with an unlocked one below
    T::eq([$gated->status, $gated->json()['code'] ?? null], [403, 'must_change_password'], 'bootstrap is gated for a locked login');
    T::eq(Env::as('manager')->get('bootstrap')->json()['profile']['must_change_password'], false, 'bootstrap profile of an unlocked login carries the field');
    $reads = array_filter(Env::dataLog(), static fn ($e) => $e['p'] === '/rest/v1/profiles' && $e['m'] === 'GET');
    foreach ($reads as $e) { $sel = (string) ($e['q']['select'] ?? ''); T::ok($sel === '*' || str_contains($sel, 'must_change_password'), 'the profiles read asks for the column (all columns: it also carries hub_perms)'); }
    T::ok(count($reads) >= 3, 'three reads checked');
    T::eq(Env::as('manager')->get('auth/me')->json()['must_change_password'], false, 'false for everybody else');
    Env::setRow('profiles', ['user_id' => Env::UID['user']], ['must_change_password' => false]);
    T::eq($c->get('auth/me')->json()['must_change_password'], false, 'and follows the database on the next read');
});
