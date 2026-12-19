<?php
declare(strict_types=1);

// masters (units, categories, groups, brands, products), the price matrix, BOM templates and pricelists.

function table(string $name): array { return Env::state()['tables'][$name] ?? []; }

function noWrite(string $why): void { T::eq(Env::writesReached(), [], $why); }

// ── simple lists ───────────────────────────────────────────────────────────

t('simple lists: create, rename with the lock, delete; a user may only read', function () {
    foreach (['units' => 'units', 'product-categories' => 'product_categories', 'bom-groups' => 'bom_groups'] as $path => $tbl) {
        $m = Env::as('manager');
        $r = $m->post($path, ['name' => 'Metre', 'sort_order' => 3]);
        T::status($r, 201, "$path create");
        $row = $r->json();
        T::eq(array_keys($row), ['id', 'name', 'sort_order', 'updated_at'], "$path: only the contract columns come back");
        T::eq(array_column(Env::as('user')->get($path)->json(), 'name') !== [], true, "$path: a user can read");
        T::status($m->post($path, ['name' => 'metre']), 409, "$path: same name, other case");
        T::status($m->post($path, ['name' => '']), 400, "$path: empty name");
        T::status($m->post($path, ['name' => 'X', 'sort_order' => 10000]), 400, "$path: sort order out of range");
        T::status($m->post($path, ['name' => 'X', 'company_id' => 2]), 400, "$path: company_id");
        $p = $m->patch("$path/{$row['id']}", ['expected_updated_at' => $row['updated_at'], 'name' => 'Meter']);
        T::status($p, 200, "$path: rename");
        T::eq($p->json()['name'], 'Meter', "$path: new name");
        $stale = $m->patch("$path/{$row['id']}", ['expected_updated_at' => $row['updated_at'], 'name' => 'Late']);
        T::status($stale, 409, "$path: stale stamp");
        T::contains($stale->error(), 'Someone else changed', "$path: plain sentence");
        T::status($m->patch("$path/{$row['id']}", ['expected_updated_at' => $p->json()['updated_at']]), 400, "$path: nothing to update");
        T::status($m->patch("$path/9999", ['expected_updated_at' => $row['updated_at'], 'name' => 'Ghost']), 404, "$path: unknown id");
        $u = Env::as('user');
        Env::clearLog();
        T::status($u->post($path, ['name' => 'Nope']), 403, "$path: user cannot create");
        T::status($u->patch("$path/{$row['id']}", ['expected_updated_at' => $row['updated_at'], 'name' => 'Nope']), 403, "$path: user cannot rename");
        T::status($u->delete("$path/{$row['id']}"), 403, "$path: user cannot delete");
        noWrite("$path: a user's refused calls wrote nothing");
        T::status($m->delete("$path/{$row['id']}"), 204, "$path: delete");
        T::status($m->delete("$path/{$row['id']}"), 404, "$path: deleting twice");
        Env::reset();
    }
});

t('simple lists: another company\'s row is a 404, not a 409 or a change', function () {
    $m = Env::as('manager');
    Env::ctl('seed', ['tables' => ['units' => [['id' => 50, 'company_id' => 2, 'name' => 'Other', 'sort_order' => 0, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']]]]);
    $r = $m->patch('units/50', ['expected_updated_at' => '2026-10-01T00:00:00.000000+00:00', 'name' => 'Hijack']);
    T::status($r, 404, 'company 2 row addressed in company 1');
    T::eq(array_column(table('units'), 'name'), ['Nos', 'Other'], 'untouched');
    T::status($m->delete('units/50'), 404, 'delete of a company 2 row');
});

t('simple lists: audited', function () {
    $m = Env::as('manager');
    $r = $m->post('units', ['name' => 'Roll']);
    $m->patch('units/' . $r->json()['id'], ['expected_updated_at' => $r->json()['updated_at'], 'name' => 'Rolls']);
    $m->delete('units/' . $r->json()['id']);
    $acts = Env::auditActions();
    foreach (['create', 'update', 'delete'] as $a) { T::ok(in_array($a, $acts, true), "audit action $a: " . json_encode($acts)); }
});

// ── brands and products ────────────────────────────────────────────────────

t('brands: create, edit with the lock, deactivate, duplicate, delete rules', function () {
    $m = Env::as('manager');
    $r = $m->post('brands', ['name' => 'Polycab', 'code' => 'polycab', 'category' => 'Cables', 'note' => 'ISI', 'is_active' => true, 'sort_order' => 2]);
    T::status($r, 201, 'create');
    $b = $r->json();
    T::eq(array_diff(array_keys($b), ['id', 'code', 'name', 'category', 'note', 'is_active', 'sort_order', 'updated_at']), [], 'only contract columns come back');
    T::status($m->post('brands', ['name' => 'polycab']), 409, 'duplicate name');
    T::contains($m->post('brands', ['name' => 'POLYCAB'])->error(), 'already exists', 'plain sentence');
    foreach ([['name' => ''], ['name' => '<script>'], ['name' => 'X', 'is_active' => 'yes'], ['name' => 'X', 'sort_order' => -1], ['name' => 'X', 'category' => str_repeat('c', 41)], ['code' => 'x']] as $bad) {
        T::status($m->post('brands', $bad), 400, 'create ' . json_encode($bad));
    }
    $p = $m->patch("brands/{$b['id']}", ['expected_updated_at' => $b['updated_at'], 'is_active' => false]);
    T::status($p, 200, 'deactivate');
    T::eq($p->json()['is_active'], false, 'flag');
    T::status($m->patch("brands/{$b['id']}", ['expected_updated_at' => $b['updated_at'], 'note' => 'late']), 409, 'stale');
    T::status($m->patch("brands/{$b['id']}", ['note' => 'no stamp']), 400, 'no stamp');
    T::status($m->patch("brands/{$b['id']}", ['expected_updated_at' => $p->json()['updated_at'], 'code' => null]), 200, 'code can be cleared');
    Env::ctl('seed', ['tables' => ['quote_items' => [['id' => 1, 'company_id' => 1, 'product_id' => 1, 'brand_id' => 1]]]]);
    $used = $m->delete('brands/1');
    T::status($used, 409, 'delete a brand a quote uses');
    T::contains($used->error(), 'Deactivate it instead', 'the database\'s own sentence');
    T::eq(count(array_filter(table('brands'), static fn ($x) => $x['id'] === 1)), 1, 'still there');
    T::status($m->delete("brands/{$b['id']}"), 204, 'an unused brand can be deleted');
    T::status($m->delete('brands/9999'), 404, 'unknown');
    T::ok(in_array('delete', Env::auditActions(), true), 'delete audited');
});

t('brands: deleting one removes only its own price rows', function () {
    $m = Env::as('manager');
    $b = $m->post('brands', ['name' => 'Temp'])->json();
    $m->put('prices', ['cells' => [['brand_id' => $b['id'], 'product_id' => 1, 'unit_cost' => '10'], ['brand_id' => 1, 'product_id' => 1, 'unit_cost' => '176']]]);
    T::status($m->delete("brands/{$b['id']}"), 204, 'delete');
    $left = table('prices');
    T::eq(count($left), 1, 'one price row left');
    T::eq($left[0]['brand_id'], 1, 'the other brand\'s price survived');
});

t('products: create, edit, duplicate name+size, user cannot write', function () {
    $m = Env::as('manager');
    $r = $m->post('products', ['name' => 'Cable 4mm', 'size' => '4 sq mm', 'spec' => 'FR', 'unit_id' => 1, 'category_id' => null, 'sort_order' => 1]);
    T::status($r, 201, 'create');
    T::eq(array_diff(array_keys($r->json()), ['id', 'code', 'name', 'category_id', 'spec', 'size', 'unit_id', 'is_active', 'sort_order', 'updated_at']), [], 'only contract columns come back');
    T::status($m->post('products', ['name' => 'cable 4mm', 'size' => '4 sq mm']), 409, 'same name and size');
    T::status($m->post('products', ['name' => 'Cable 4mm', 'size' => '6 sq mm']), 201, 'same name, other size');
    foreach ([['name' => 'X', 'unit_id' => 'abc'], ['name' => 'X', 'category_id' => 0], ['name' => 'X', 'size' => str_repeat('s', 101)], ['name' => 'X', 'spec' => '<b>']] as $bad) {
        T::status($m->post('products', $bad), 400, 'create ' . json_encode($bad));
    }
    $id = $r->json()['id'];
    T::status($m->patch("products/$id", ['expected_updated_at' => $r->json()['updated_at'], 'spec' => 'FRLS']), 200, 'edit');
    T::status($m->patch("products/$id", ['expected_updated_at' => $r->json()['updated_at'], 'spec' => 'again']), 409, 'stale');
    Env::clearLog();
    $u = Env::as('user');
    T::status($u->post('products', ['name' => 'Nope']), 403, 'user create');
    T::status($u->delete("products/$id"), 403, 'user delete');
    noWrite('nothing written');
    Env::ctl('seed', ['tables' => ['quote_items' => [['id' => 9, 'company_id' => 1, 'product_id' => $id, 'brand_id' => 1]]]]);
    T::status($m->delete("products/$id"), 409, 'a used product cannot be deleted');
});

// ── prices ─────────────────────────────────────────────────────────────────

t('prices: cost roles read the matrix, a user is refused; sell rates for everybody', function () {
    $p = Env::as('manager')->get('prices');
    T::status($p, 200, 'manager');
    T::eq(array_keys($p->json()[0]), ['brand_id', 'product_id', 'unit_cost', 'updated_at'], 'columns');
    $u = Env::as('user');
    Env::clearLog();
    T::status($u->get('prices'), 403, 'user');
    T::eq(Env::dataLog(), [], 'without even asking the database');
    $s = Env::as('user')->get('sell-prices');
    T::status($s, 200, 'user sell rates');
    T::eq($s->json(), [['brand_id' => 1, 'product_id' => 1, 'sell_rate' => 210]], 'computed by the database');
    T::lacks($s->raw, 'unit_cost', 'no cost');
    T::status(Env::as('user')->get('sell-prices?pricelist_id=abc'), 400, 'bad pricelist id');
    $q = Env::as('manager');
    $q->get('sell-prices?pricelist_id=7');
    $calls = array_values(array_filter(Env::dataLog(), static fn ($e) => str_contains($e['p'], 'sell_prices')));
    $call = end($calls);
    T::eq([$call['q']['p_company'], $call['q']['p_pricelist']], ['1', '7'], 'company from the session, pricelist from the query');
});

function seedProducts(int $from, int $to): void
{
    $rows = [];
    for ($i = $from; $i <= $to; $i++) { $rows[] = ['id' => $i, 'company_id' => 1, 'name' => "P$i", 'size' => '', 'spec' => '', 'is_active' => true, 'sort_order' => 0, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']; }
    Env::ctl('seed', ['tables' => ['products' => $rows]]);
}

t('prices: save and clear cells in ONE database call (save_price_cells)', function () {
    $m = Env::as('manager');
    seedProducts(2, 2);
    Env::ctl('seed', ['tables' => ['brands' => [['id' => 3, 'company_id' => 1, 'name' => 'Third', 'is_active' => true, 'sort_order' => 0, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']],
        'prices' => [['company_id' => 1, 'brand_id' => 3, 'product_id' => 1, 'unit_cost' => 5, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']]]]);
    Env::clearLog();
    $r = $m->put('prices', ['cells' => [['brand_id' => 1, 'product_id' => 1, 'unit_cost' => '180.50'], ['brand_id' => 1, 'product_id' => 2, 'unit_cost' => 99], ['brand_id' => 3, 'product_id' => 1, 'unit_cost' => null]]]);
    T::status($r, 200, 'save');
    T::eq($r->json(), ['saved' => 2, 'cleared' => 1], 'counts');
    $rows = table('prices');
    $by = [];
    foreach ($rows as $x) { $by[$x['brand_id'] . ':' . $x['product_id']] = $x['unit_cost']; }
    T::eq($by, ['1:1' => '180.50', '1:2' => '99'], 'matrix after the save');
    $sent = lastRpc('save_price_cells');
    T::eq([$sent['p_company'], $sent['p_pricelist'], count($sent['p_cells'])], [1, null, 3], 'one call: company from the session, the matrix, three cells');
    T::eq($sent['p_cells'][2], ['brand_id' => 3, 'product_id' => 1, 'unit_cost' => null], 'a cleared cell is a null cost');
    T::eq(rpcCalls('save_price_cells'), 1, 'one transaction for the whole save');
    T::eq(count(array_filter(Env::dataLog(), static fn ($e) => $e['p'] === '/rest/v1/prices')), 0, 'no per-cell requests');
    foreach ([[], [['brand_id' => 1, 'product_id' => 1, 'unit_cost' => '1.234']], [['brand_id' => 1, 'product_id' => 1, 'unit_cost' => '-1']], [['brand_id' => 0, 'product_id' => 1, 'unit_cost' => 1]],
              [['brand_id' => 1, 'product_id' => 1, 'unit_cost' => 1], ['brand_id' => 1, 'product_id' => 1, 'unit_cost' => 2]], [['brand_id' => 1, 'product_id' => 1, 'unit_cost' => 1, 'company_id' => 2]],
              [['brand_id' => 1, 'product_id' => 1, 'unit_cost' => 'abc']], 'cells', [[1, 2, 3]]] as $bad) {
        T::status($m->put('prices', ['cells' => $bad]), 400, 'cells ' . json_encode($bad));
    }
    T::status($m->put('prices', ['cells' => array_map(fn ($i) => ['brand_id' => 1, 'product_id' => $i, 'unit_cost' => 1], range(1, 1001))]), 400, '1001 cells');
    T::status($m->put('prices', []), 400, 'no cells');
    Env::clearLog();
    T::status(Env::as('user')->put('prices', ['cells' => [['brand_id' => 1, 'product_id' => 1, 'unit_cost' => 1]]]), 403, 'user');
    noWrite('and nothing was written');
});

t('prices: 250 cells are one call, and a cell of another company\'s brand is refused as a whole', function () {
    $m = Env::as('manager');
    seedProducts(2, 260);
    $cells = array_map(fn ($i) => ['brand_id' => 1, 'product_id' => $i + 1, 'unit_cost' => (string) $i], range(1, 250));
    Env::clearLog();
    $r = $m->put('prices', ['cells' => $cells]);
    T::status($r, 200, 'save 250 cells');
    T::eq($r->json(), ['saved' => 250, 'cleared' => 0], 'counts');
    T::eq(rpcCalls('save_price_cells'), 1, 'a single database call');
    T::eq(count(array_filter(Env::dataLog(), static fn ($e) => $e['m'] === 'DELETE')), 0, 'no per-cell deletes');
    $before = count(table('prices'));
    $bad = $m->put('prices', ['cells' => [['brand_id' => 1, 'product_id' => 2, 'unit_cost' => '1'], ['brand_id' => 2, 'product_id' => 2, 'unit_cost' => '1']]]);
    T::status($bad, 409, 'brand 2 belongs to company 2');
    T::eq(count(table('prices')), $before, 'and the first cell was not saved either (one transaction)');
});

// ── BOM templates ──────────────────────────────────────────────────────────

function templateBody(array $over = []): array
{
    return $over + ['name' => 'DCDB 2in2out', 'group_id' => null, 'specs' => '16A', 'tags' => ['dc', 'box'], 'is_active' => true,
        'items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => 4, 'note' => 'main', 'rate_override' => '170', 'fixed_rate' => true, 'markup_pct' => '12.5'], ['product_id' => 1, 'brand_id' => 1, 'qty' => '2.5']]];
}

t('templates: create, list with cost only for cost roles, replace with the lock, delete', function () {
    $m = Env::as('manager');
    $c = $m->post('bom-templates', templateBody());
    T::status($c, 201, 'create');
    $id = $c->json()['id'];
    T::eq(array_keys($c->json()), ['id', 'updated_at'], 'answer');
    $sent = array_values(array_filter(Env::dataLog(), static fn ($e) => str_contains($e['p'], 'save_bom_template')))[0]['body'];
    T::eq($sent['p_company'], 1, 'company from the session');
    T::eq($sent['p_items'][0], ['product_id' => 1, 'brand_id' => 1, 'qty' => '4', 'note' => 'main', 'variant' => '', 'rate_override' => '170', 'fixed_rate' => true, 'markup_pct' => '12.5'], 'items shaped and typed (note, rate_override, fixed_rate, markup_pct)');
    T::eq([$sent['p_items'][1]['rate_override'], $sent['p_items'][1]['fixed_rate'], $sent['p_items'][1]['markup_pct']], [null, false, null], 'no override');
    $list = $m->get('bom-templates')->json();
    T::eq(count($list), 1, 'listed');
    T::eq(count($list[0]['items']), 2, 'with lines');
    T::eq($list[0]['items'][0]['rate_override'], '170', 'a manager sees the cost override');
    $asUser = Env::as('user')->get('bom-templates');
    T::status($asUser, 200, 'user reads');
    T::eq(count($asUser->json()[0]['items']), 2, 'user sees the lines');
    T::lacks($asUser->raw, 'rate_override', 'but never the override');
    T::lacks($asUser->raw, '170', 'nor its value');
    $one = $m->get("bom-templates/$id");
    T::status($one, 200, 'get one');
    T::status($m->get('bom-templates/9999'), 404, 'unknown');
    $stamp = $c->json()['updated_at'];
    $put = $m->put("bom-templates/$id", templateBody(['expected_updated_at' => $stamp, 'name' => 'DCDB renamed']));
    T::status($put, 200, 'replace');
    T::status($m->put("bom-templates/$id", templateBody(['expected_updated_at' => $stamp])), 409, 'stale');
    T::status($m->put("bom-templates/$id", templateBody()), 400, 'no stamp');
    T::status($m->post('bom-templates', templateBody(['name' => 'dcdb renamed'])), 409, 'duplicate name');
    T::status($m->delete("bom-templates/$id"), 204, 'delete');
    T::status($m->delete("bom-templates/$id"), 404, 'delete again');
});

t('templates: validation and roles', function () {
    $m = Env::as('manager');
    foreach ([templateBody(['name' => '']), templateBody(['tags' => 'dc']), templateBody(['tags' => array_fill(0, 21, 't')]), templateBody(['items' => 'x']), templateBody(['items' => []] + ['name' => 'N'])
              , templateBody(['items' => [['product_id' => 1, 'brand_id' => 1]]]), templateBody(['items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => '1.2345']]]),
              templateBody(['items' => [['product_id' => 0, 'brand_id' => 1, 'qty' => 1]]]), templateBody(['items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => 1, 'unit_cost' => 5]]]),
              templateBody(['items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => 1, 'rate_override' => '1.234']]]), templateBody(['items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => 1, 'fixed_rate' => true]]]),
              templateBody(['items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => 1, 'fixed_rate' => 'yes', 'rate_override' => '5']]]), templateBody(['items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => 1, 'markup_pct' => '1001']]]), templateBody(['group_id' => 'x']), templateBody(['is_active' => 1]),
              templateBody(['expected_updated_at' => '2026-10-01T00:00:00.000000+00:00'])] as $i => $bad) {
        $r = $m->post('bom-templates', $bad);
        T::ok($r->status === 400 || ($i === 4 && $r->status === 201), "template body #$i: HTTP {$r->status} {$r->raw}");
    }
    Env::clearLog();
    $u = Env::as('user');
    T::status($u->post('bom-templates', templateBody()), 403, 'user create');
    T::status($u->put('bom-templates/1', templateBody(['expected_updated_at' => '2026-10-01T00:00:00.000000+00:00'])), 403, 'user replace');
    T::status($u->delete('bom-templates/1'), 403, 'user delete');
    noWrite('nothing written');
});

// ── pricelists ─────────────────────────────────────────────────────────────

t('pricelists: create (optionally from the matrix), list, read, edit with the lock', function () {
    $m = Env::as('manager');
    $r = $m->post('pricelists', ['name' => 'Dealer', 'kind' => 'customer', 'valid_from' => '2026-04-01', 'valid_to' => '2027-03-31', 'notes' => 'n', 'copy_from_matrix' => true]);
    T::status($r, 201, 'create');
    $pl = $r->json();
    T::eq(array_diff(array_keys($pl), ['id', 'name', 'kind', 'category_id', 'brand_id', 'valid_from', 'valid_to', 'notes', 'is_active', 'created_at', 'price_count', 'updated_at']), [], 'only contract columns come back');
    $copied = array_filter(table('pricelist_prices'), static fn ($x) => $x['pricelist_id'] === $pl['id']);
    T::eq(count($copied), 1, 'the matrix was copied into the list');
    T::eq(array_values($copied)[0]['company_id'], 1, 'in the company');
    $get = $m->get("pricelists/{$pl['id']}");
    T::status($get, 200, 'read');
    T::eq($get->json()['prices'][0]['unit_cost'], 175, 'a manager reads the list\'s prices');
    $u = Env::as('user')->get("pricelists/{$pl['id']}");
    T::status($u, 200, 'a user reads the header');
    T::ok(!array_key_exists('prices', $u->json()), 'but gets no prices');
    T::lacks($u->raw, 'unit_cost', 'no cost');
    T::eq(Env::as('user')->get('pricelists')->json()[0]['customer_ids'], [], 'list carries customer_ids');
    T::status($m->post('pricelists', ['name' => 'dealer']), 409, 'duplicate name');
    T::status($m->post('pricelists', ['name' => 'X', 'valid_from' => '2026-04-31']), 400, 'impossible date');
    T::status($m->post('pricelists', ['name' => 'X', 'valid_from' => '2027-01-01', 'valid_to' => '2026-01-01']), 400, 'valid_to before valid_from');
    T::status($m->post('pricelists', ['name' => 'X', 'copy_from_matrix' => 'yes']), 400, 'copy flag must be a boolean');
    T::status($m->post('pricelists', ['name' => 'X', 'company_id' => 2]), 400, 'company_id');
    $p = $m->patch("pricelists/{$pl['id']}", ['expected_updated_at' => $pl['updated_at'], 'is_active' => false, 'valid_to' => null]);
    T::status($p, 200, 'edit');
    T::status($m->patch("pricelists/{$pl['id']}", ['expected_updated_at' => $pl['updated_at'], 'notes' => 'late']), 409, 'stale');
    T::status($m->get('pricelists/9999'), 404, 'unknown');
});

t('pricelists: a failed copy does not leave a half-filled list', function () {
    $m = Env::as('manager');
    Env::failNext('#POST /rest/v1/pricelist_prices#', 500, ['code' => 'XX000', 'message' => 'relation "estimator.pricelist_prices" is broken']);
    $r = $m->post('pricelists', ['name' => 'Broken', 'copy_from_matrix' => true]);
    T::status($r, 500, 'the failure is reported');
    T::lacks($r->raw, 'relation', 'without internals');
    T::eq(array_column(table('pricelists'), 'name'), [], 'and the new list was removed again');
});

t('pricelists: prices and assignments', function () {
    $m = Env::as('manager');
    seedProducts(2, 2);
    $a = $m->post('pricelists', ['name' => 'A'])->json();
    $b = $m->post('pricelists', ['name' => 'B'])->json();
    Env::clearLog();
    $r = $m->put("pricelists/{$a['id']}/prices", ['cells' => [['brand_id' => 1, 'product_id' => 1, 'unit_cost' => '150'], ['brand_id' => 1, 'product_id' => 2, 'unit_cost' => null]]]);
    T::status($r, 200, 'prices');
    T::eq($r->json(), ['saved' => 1, 'cleared' => 0], 'counts (nothing to clear yet)');
    T::eq(lastRpc('save_price_cells')['p_pricelist'], $a['id'], 'the pricelist travels to the function');
    T::status($m->put("pricelists/{$a['id']}/prices", ['cells' => [['brand_id' => 1, 'product_id' => 1, 'unit_cost' => 'x']]]), 400, 'bad price');
    T::status($m->put('pricelists/9999/prices', ['cells' => [['brand_id' => 1, 'product_id' => 1, 'unit_cost' => '1']]]), 404, 'unknown pricelist');
    T::status($m->put("pricelists/{$a['id']}/assignments", ['customer_ids' => [1, 2]]), 200, 'assign 1 and 2 to A');
    $lists = array_column($m->get('pricelists')->json(), null, 'name');
    T::eq($lists['A']['customer_ids'], [1, 2], 'A has both');
    T::status($m->put("pricelists/{$b['id']}/assignments", ['customer_ids' => [1]]), 200, 'move customer 1 to B');
    $lists = array_column($m->get('pricelists')->json(), null, 'name');
    T::eq([$lists['A']['customer_ids'], $lists['B']['customer_ids']], [[2], [1]], 'a customer belongs to one list: it moved');
    T::status($m->put("pricelists/{$b['id']}/assignments", ['customer_ids' => []]), 200, 'clear B');
    $lists = array_column($m->get('pricelists')->json(), null, 'name');
    T::eq($lists['B']['customer_ids'], [], 'B is empty');
    T::status($m->put("pricelists/{$a['id']}/assignments", ['customer_ids' => 'all']), 400, 'not a list');
    T::status($m->put("pricelists/{$a['id']}/assignments", ['customer_ids' => [0]]), 400, 'bad id');
    foreach (array_filter(table('pricelist_assignments')) as $row) { T::eq($row['company_id'], 1, 'assignments are in the session company'); }
    Env::clearLog();
    $u = Env::as('user');
    T::status($u->put("pricelists/{$a['id']}/prices", ['cells' => [['brand_id' => 1, 'product_id' => 1, 'unit_cost' => 1]]]), 403, 'user prices');
    T::status($u->put("pricelists/{$a['id']}/assignments", ['customer_ids' => [1]]), 403, 'user assignments');
    T::status($u->delete("pricelists/{$a['id']}"), 403, 'user delete');
    noWrite('nothing written');
});

t('pricelists: delete only when no quote used it', function () {
    $m = Env::as('manager');
    $a = $m->post('pricelists', ['name' => 'Used'])->json();
    $b = $m->post('pricelists', ['name' => 'Unused'])->json();
    Env::ctl('seed', ['tables' => ['quotes' => [['id' => 70, 'company_id' => 1, 'pricelist_id' => $a['id'], 'status' => 'draft', 'updated_at' => '2026-10-01T00:00:00.000000+00:00']]]]);
    $r = $m->delete("pricelists/{$a['id']}");
    T::status($r, 409, 'used by a quote');
    T::contains($r->error(), 'Deactivate it', 'tells to deactivate');
    T::status($m->delete("pricelists/{$b['id']}"), 204, 'unused');
    T::status($m->delete("pricelists/{$b['id']}"), 404, 'twice');
    T::ok(in_array('delete', Env::auditActions(), true), 'audited');
});
