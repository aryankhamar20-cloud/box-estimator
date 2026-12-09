<?php
declare(strict_types=1);

// Kits (migration 20261209100000): GET kits, GET kits/{id}, POST kits, PUT kits/{id}. A named list of BOM templates with a
// quantity each. Every member reads, admin / manager write, nothing is deleted, the lock gives 409, company 2 never shows in company 1.
// The SQL rules themselves are proven in db/tests/src/08_kits.sql; here the PHP layer: validation, who, which company, the answer shape.

function kitSeedTemplates(): void
{
    $t = static fn (int $id, int $company, string $name): array => ['id' => $id, 'company_id' => $company, 'code' => null, 'name' => $name, 'group_id' => null, 'specs' => '', 'tags' => [], 'is_active' => true, 'updated_at' => '2026-10-01T00:00:00.000000+00:00'];
    Env::ctl('seed', ['tables' => ['bom_templates' => [$t(1, 1, 'DCDB 2IN2OUT'), $t(2, 1, 'ACDB'), $t(3, 2, 'Beta template')]]]);
}

function kitTable(string $name): array { return Env::state()['tables'][$name] ?? []; }

function kitBody(array $over = []): array
{
    return $over + ['name' => '5kW kit', 'items' => [['template_id' => 1, 'qty' => 1], ['template_id' => 2, 'qty' => 2]]];
}

t('kits: create answers 201 with the whole kit, list and one read it back in the agreed shape', function () {
    kitSeedTemplates();
    $m = Env::as('manager');
    $c = $m->post('kits', kitBody(['name' => '  5kW kit  ']));
    T::status($c, 201, 'create');
    $k = $c->json();
    T::eq(array_keys($k), ['id', 'name', 'items', 'is_active', 'updated_at'], 'keys of the answer');
    T::eq([$k['name'], $k['items'], $k['is_active']], ['5kW kit', [['template_id' => 1, 'qty' => 1], ['template_id' => 2, 'qty' => 2]], true], 'trimmed name, items in order, active');
    $sent = lastRpc('save_kit');
    T::eq([$sent['p_company'], $sent['p_id'], $sent['p_expected'], $sent['p_name'], $sent['p_active']], [1, null, null, '5kW kit', true], 'company from the session, a create');
    T::eq($sent['p_items'], [['template_id' => 1, 'qty' => 1], ['template_id' => 2, 'qty' => 2]], 'items typed as numbers');
    // strings of digits are numbers on the wire too
    T::status($m->post('kits', kitBody(['name' => 'Strings', 'items' => [['template_id' => '2', 'qty' => '3']]])), 201, 'digits as text');
    T::eq(lastRpc('save_kit')['p_items'], [['template_id' => 2, 'qty' => 3]], 'sent as numbers');
    $l = $m->get('kits');
    T::status($l, 200, 'list');
    T::eq(array_column($l->json(), 'name'), ['5kW kit', 'Strings'], 'by name');
    T::eq(array_keys($l->json()[0]), ['id', 'name', 'items', 'is_active', 'updated_at'], 'same keys in the list');
    $one = $m->get('kits/' . $k['id']);
    T::status($one, 200, 'one');
    T::eq($one->json(), $k, 'the same kit');
    T::status($m->get('kits/999999'), 404, 'no such kit');
    T::status($m->get('kits/abc'), 400, 'not an id');
});

t('kits: update with the lock, rename, new lines, switch off and on; a stale stamp is a 409 that says stale', function () {
    kitSeedTemplates();
    $m = Env::as('manager');
    $k = $m->post('kits', kitBody())->json();
    $r = $m->put('kits/' . $k['id'], ['expected_updated_at' => $k['updated_at'], 'name' => '5kW kit v2', 'items' => [['template_id' => 2, 'qty' => 4]], 'is_active' => true]);
    T::status($r, 200, 'update');
    $u = $r->json();
    T::eq([$u['id'], $u['name'], $u['items'], $u['is_active']], [$k['id'], '5kW kit v2', [['template_id' => 2, 'qty' => 4]], true], 'answer is the kit');
    T::ok($u['updated_at'] !== $k['updated_at'], 'new stamp');
    $sent = lastRpc('save_kit');
    T::eq([$sent['p_id'], $sent['p_expected']], [$k['id'], $k['updated_at']], 'id from the path, the stamp passed on untouched');
    $stale = $m->put('kits/' . $k['id'], ['expected_updated_at' => $k['updated_at'], 'name' => 'Late', 'items' => [['template_id' => 1, 'qty' => 1]], 'is_active' => true]);
    T::status($stale, 409, 'stale stamp');
    T::contains($stale->error(), 'Someone else changed', 'plain sentence');
    T::eq($stale->json()['code'] ?? null, 'stale', 'machine-readable reason');
    T::eq($m->get('kits/' . $k['id'])->json()['name'], '5kW kit v2', 'nothing changed');
    // remove = is_active false; the kit is still listed
    $off = $m->put('kits/' . $k['id'], ['expected_updated_at' => $u['updated_at'], 'name' => '5kW kit v2', 'items' => $u['items'], 'is_active' => false]);
    T::status($off, 200, 'switch off');
    T::eq($off->json()['is_active'], false, 'off');
    T::eq(array_column($m->get('kits')->json(), 'is_active'), [false], 'listed, inactive');
    T::eq(count(kitTable('kits')), 1, 'nothing deleted');
    T::status($m->delete('kits/' . $k['id']), 405, 'there is no delete route');
    T::status($m->put('kits/999999', ['expected_updated_at' => $u['updated_at'], 'name' => 'Ghost', 'items' => $u['items'], 'is_active' => true]), 404, 'no such kit');
});

t('kits: a name in use by an active kit (any letter case) is a 409; a template that does not exist or belongs to another company is refused', function () {
    kitSeedTemplates();
    $m = Env::as('manager');
    $a = $m->post('kits', kitBody())->json();
    $dup = $m->post('kits', kitBody(['name' => '5KW KIT']));
    T::status($dup, 409, 'same name, other case');
    T::contains($dup->error(), 'already exists', 'says why');
    $other = $m->post('kits', kitBody(['name' => 'Other']))->json();
    T::status($m->put('kits/' . $other['id'], ['expected_updated_at' => $other['updated_at'], 'name' => '5kw kit', 'items' => $other['items'], 'is_active' => true]), 409, 'rename onto an active name');
    $bad = $m->post('kits', kitBody(['name' => 'Unknown template', 'items' => [['template_id' => 99, 'qty' => 1]]]));
    T::status($bad, 409, 'unknown template');
    T::contains($bad->error(), 'template', 'says which kind of thing');
    T::status($m->post('kits', kitBody(['name' => 'Foreign template', 'items' => [['template_id' => 1, 'qty' => 1], ['template_id' => 3, 'qty' => 1]]])), 409, 'template of company 2');
    T::status($m->put('kits/' . $a['id'], ['expected_updated_at' => $a['updated_at'], 'name' => $a['name'], 'items' => [['template_id' => 3, 'qty' => 1]], 'is_active' => true]), 409, 'the same on update');
    T::eq(array_column(kitTable('kits'), 'name'), ['5kW kit', 'Other'], 'only the two good kits exist');
});

t('kits: bad input is a 400 that names the problem, and nothing reaches the database', function () {
    kitSeedTemplates();
    $m = Env::as('manager');
    $good = ['template_id' => 1, 'qty' => 1];
    Env::clearLog();
    $cases = [
        'no name' => kitBody(['name' => '']), 'blank name' => kitBody(['name' => '   ']), 'name null' => kitBody(['name' => null]), 'name number' => kitBody(['name' => 5]),
        'name 81' => kitBody(['name' => str_repeat('x', 81)]), 'name angle' => kitBody(['name' => 'a<b']), 'name quote' => kitBody(['name' => 'a"b']),
        'name control' => kitBody(['name' => "a\x07b"]), 'name newline' => kitBody(['name' => "a\nb"]),
        'no items' => ['name' => 'K'], 'empty items' => kitBody(['items' => []]), 'items object' => kitBody(['items' => ['a' => $good]]), 'items text' => kitBody(['items' => 'x']),
        'items 31' => kitBody(['items' => array_fill(0, 31, $good)]), 'line not object' => kitBody(['items' => [1]]), 'line is a list' => kitBody(['items' => [[1, 2]]]),
        'line empty' => kitBody(['items' => [[]]]), 'no template' => kitBody(['items' => [['qty' => 1]]]), 'no qty' => kitBody(['items' => [['template_id' => 1]]]),
        'template 0' => kitBody(['items' => [['template_id' => 0, 'qty' => 1]]]), 'template text' => kitBody(['items' => [['template_id' => 'x', 'qty' => 1]]]),
        'template float' => kitBody(['items' => [['template_id' => 1.5, 'qty' => 1]]]), 'template null' => kitBody(['items' => [['template_id' => null, 'qty' => 1]]]),
        'qty 0' => kitBody(['items' => [['template_id' => 1, 'qty' => 0]]]), 'qty 1001' => kitBody(['items' => [['template_id' => 1, 'qty' => 1001]]]),
        'qty -1' => kitBody(['items' => [['template_id' => 1, 'qty' => -1]]]), 'qty 1.5' => kitBody(['items' => [['template_id' => 1, 'qty' => 1.5]]]),
        'qty text' => kitBody(['items' => [['template_id' => 1, 'qty' => 'two']]]), 'qty bool' => kitBody(['items' => [['template_id' => 1, 'qty' => true]]]),
        'qty null' => kitBody(['items' => [['template_id' => 1, 'qty' => null]]]), 'line key' => kitBody(['items' => [$good + ['company_id' => 2]]]),
        'unknown key' => kitBody(['company_id' => 2]), 'stamp on create' => kitBody(['expected_updated_at' => '2026-10-01T00:00:00.000000+00:00']), 'is_active text' => kitBody(['is_active' => 'yes']),
    ];
    foreach ($cases as $why => $body) {
        $r = $m->post('kits', $body);
        T::status($r, 400, "create: $why");
        T::ok($r->error() !== '', "create: $why says why");
    }
    $ok = $m->post('kits', kitBody(['name' => str_repeat('x', 80), 'items' => array_fill(0, 30, ['template_id' => 1, 'qty' => 1000])]));
    T::status($ok, 201, '80 characters, 30 lines, qty 1000 are the limits that still pass');
    // update: the same plus the stamp and the flag are required
    $k = $m->post('kits', kitBody())->json();
    $put = static fn (array $over): Res => $m->put('kits/' . $k['id'], $over + ['expected_updated_at' => $k['updated_at'], 'name' => 'Changed', 'items' => [$good], 'is_active' => true]);
    T::status($put(['expected_updated_at' => null]), 400, 'put: no stamp');
    T::status($put(['expected_updated_at' => 'yesterday']), 400, 'put: a stamp that is not one');
    T::status($put(['is_active' => null]), 400, 'put: is_active is required');
    T::status($put(['is_active' => 1]), 400, 'put: is_active must be true or false');
    T::status($put(['company_id' => 2]), 400, 'put: unknown key');
    T::status($put(['items' => []]), 400, 'put: empty items');
    T::status($put(['name' => '']), 400, 'put: no name');
    T::status($m->put('kits/abc', kitBody(['expected_updated_at' => $k['updated_at'], 'is_active' => true])), 400, 'put: not an id');
    T::eq(count(kitTable('kits')), 2, 'only the two good kits were saved (the one with limits and the one for the update)');
    T::eq(rpcCalls('save_kit'), 2, 'the database was called for those two only');
});

t('kits: role user and the other company', function () {
    kitSeedTemplates();
    $m = Env::as('manager');
    $k = $m->post('kits', kitBody())->json();
    // role user: reads, never writes
    $u = Env::as('user');
    T::eq(array_column($u->get('kits')->json(), 'name'), ['5kW kit'], 'a user reads the kits of the company');
    T::status($u->get('kits/' . $k['id']), 200, 'and one kit');
    Env::clearLog();
    T::status($u->post('kits', kitBody(['name' => 'By user'])), 403, 'user cannot create');
    T::status($u->put('kits/' . $k['id'], ['expected_updated_at' => $k['updated_at'], 'name' => 'By user', 'items' => $k['items'], 'is_active' => false]), 403, 'user cannot change or switch off');
    T::eq(Env::writesReached(), [], 'and nothing reached the database');
    T::eq(array_column(kitTable('kits'), 'name'), ['5kW kit'], 'unchanged');
    // signed out
    T::status(Env::anon()->get('kits'), 401, 'signed out: list');
    T::status(Env::anon()->post('kits', kitBody()), 401, 'signed out: create');
    // the other company: its own list is empty; company 1's kit is neither readable nor changeable from company 2
    $o = Env::as('user2');
    T::eq($o->get('kits')->json(), [], 'a member of company 2 sees no kit of company 1');
    T::status($o->get('kits/' . $k['id']), 404, 'not even by id');
    $m2 = Env::as('manager');
    T::status($m2->post('companies/switch', ['company_id' => 2]), 200, 'manager switches to company 2');
    T::eq($m2->get('kits')->json(), [], 'company 2: none');
    T::status($m2->get('kits/' . $k['id']), 404, 'company 2 cannot read it by id');
    T::status($m2->put('kits/' . $k['id'], ['expected_updated_at' => $k['updated_at'], 'name' => 'Takeover', 'items' => [['template_id' => 3, 'qty' => 1]], 'is_active' => false]), 404, 'company 2 cannot change it');
    $c2 = $m2->post('kits', kitBody(['name' => '5kW kit', 'items' => [['template_id' => 3, 'qty' => 1]]]));
    T::status($c2, 201, 'the same name in company 2 is fine, with its own template');
    T::eq(lastRpc('save_kit')['p_company'], 2, 'created in company 2');
    T::status($m2->post('kits', kitBody(['name' => 'Cross', 'items' => [['template_id' => 1, 'qty' => 1]]])), 409, 'a template of company 1 is not accepted in company 2');
    T::eq(array_column($m2->get('kits')->json(), 'id'), [$c2->json()['id']], 'company 2 lists only its own');
    T::eq(array_column($m->get('kits')->json(), 'id'), [$k['id']], 'company 1 still only its own');
    foreach (Env::dataLog() as $e) { if (str_ends_with($e['p'], '/kits') && $e['m'] === 'GET') { T::ok(isset($e['q']['company_id']), 'every kits read is filtered by company_id'); } }
});

t('kits: a template that an active kit uses cannot be deleted (the guard), and before the SQL is applied the routes answer an error', function () {
    kitSeedTemplates();
    $m = Env::as('manager');
    $k = $m->post('kits', kitBody(['items' => [['template_id' => 1, 'qty' => 1]]]))->json();
    $d = $m->delete('bom-templates/1');
    T::status($d, 409, 'template of an active kit');
    T::eq($d->json()['code'] ?? null, 'in_use', 'in_use');
    T::eq(count(kitTable('bom_templates')), 3, 'still there');
    T::status($m->delete('bom-templates/2'), 204, 'a template no kit uses');
    $m->put('kits/' . $k['id'], ['expected_updated_at' => $k['updated_at'], 'name' => $k['name'], 'items' => $k['items'], 'is_active' => false]);
    T::status($m->delete('bom-templates/1'), 204, 'the kit is off: the template may go');
    // the SQL is not applied yet: an error, never an empty list
    foreach ([[404, 'PGRST205', "Could not find the table 'estimator.kits' in the schema cache"], [404, '42P01', 'relation "estimator.kits" does not exist']] as [$status, $code, $msg]) {
        Env::failNext('#^GET /rest/v1/kits\z#', $status, ['code' => $code, 'message' => $msg]);
        $r = $m->get('kits');
        T::status($r, 400, 'list: ' . $code);
        T::ok(str_contains($r->error(), 'database update'), 'list: says why');
    }
    Env::failNext('#^POST /rest/v1/rpc/save_kit\z#', 404, ['code' => 'PGRST202', 'message' => 'Could not find the function estimator.save_kit(p_active, p_company, p_expected, p_id, p_items, p_name) in the schema cache']);
    $s = $m->post('kits', kitBody(['name' => 'Early']));
    T::status($s, 400, 'save before the update');
    T::ok(str_contains($s->error(), 'Nothing was saved'), 'says that nothing was saved');
});
