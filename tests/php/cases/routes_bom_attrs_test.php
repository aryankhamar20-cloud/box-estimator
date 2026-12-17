<?php
declare(strict_types=1);

// BOM technical fields (migration 20261217100000, docs/BOM_ATTRS_CONTRACT.md): attrs on GET / POST / PUT bom-templates and in the
// export and backup. The SQL rules are in db/tests/src/10_bom_attrs.sql; here the PHP layer.

const ATTR_T0 = '2026-10-01T00:00:00.000000+00:00';

function attrSeed(?array $attrs = null): void
{
    $row = ['id' => 1, 'company_id' => 1, 'code' => null, 'name' => 'DCDB 2IN2OUT', 'group_id' => null, 'specs' => '', 'tags' => [], 'is_active' => true, 'updated_at' => ATTR_T0];
    if ($attrs !== null) { $row['attrs'] = $attrs; }
    Env::ctl('seed', ['tables' => ['bom_templates' => [$row]]]);
}

function attrRow(string $name): array
{
    foreach (Env::state()['tables']['bom_templates'] ?? [] as $r) { if ($r['name'] === $name) { return $r; } }
    return [];
}

function attrBody(array $more = []): array
{
    return ['name' => 'DCDB 2IN2OUT', 'items' => []] + $more;
}

t('bom attrs: POST and PUT store them, PUT without the key keeps them, {} clears them', function () {
    attrSeed([]);
    $m = Env::as('manager');
    T::contains($m->get('bom-templates/1')->raw, '"attrs":{}', 'empty is an object');
    T::contains($m->get('bom-templates')->raw, '"attrs":{}', 'in the list too');

    $all = ['kw' => '5.5', 'ip' => 'IP65', 'mat' => 'ABS', 'in' => '2', 'out' => '48', 'vdc' => '1000', 'prot' => 'DC MCB', 'amp' => '32', 'dcspd' => 'Type 1+2',
        'ph' => '3', 'mcb' => '63', 'poles' => '4P', 'rccb' => 'None', 'rccbma' => '30', 'acspd' => 'Type 2'];
    $r = $m->put('bom-templates/1', attrBody(['expected_updated_at' => ATTR_T0, 'attrs' => $all]));
    T::status($r, 200, 'save with every key');
    T::eq($r->json()['updated_at'], attrRow('DCDB 2IN2OUT')['updated_at'], 'the latest stamp is answered');
    T::eq($m->get('bom-templates/1')->json()['attrs'], $all, 'read back');

    $r2 = $m->put('bom-templates/1', attrBody(['expected_updated_at' => $r->json()['updated_at']]));
    T::status($r2, 200, 'save without the key');
    T::eq($m->get('bom-templates/1')->json()['attrs'], $all, 'kept');

    T::status($m->put('bom-templates/1', attrBody(['expected_updated_at' => ATTR_T0, 'attrs' => ['ip' => 'IP54']])), 409, 'a stale save is refused');
    T::eq($m->get('bom-templates/1')->json()['attrs'], $all, 'and wrote nothing');

    T::status($m->put('bom-templates/1', attrBody(['expected_updated_at' => $r2->json()['updated_at'], 'attrs' => new stdClass()])), 200, 'clear');
    T::contains($m->get('bom-templates/1')->raw, '"attrs":{}', 'cleared');

    T::status($m->post('bom-templates', ['name' => 'ACDB', 'items' => [], 'attrs' => ['kw' => '10000', 'ph' => '1']]), 201, 'create with fields');
    T::eq(attrRow('ACDB')['attrs'], ['kw' => '10000', 'ph' => '1'], 'stored');
});

t('bom attrs: only the shape and the sizes are checked', function () {
    attrSeed([]);
    $m = Env::as('manager');
    $bad = [['Colour' => 'red'], ['a b' => 'x'], [str_repeat('k', 31) => 'x'], ['ip' => ''], ['ip' => '  '], ['ip' => null], ['ip' => ['IP65']], ['amp' => 32],
        ['kw' => "5\n6"], ['kw' => str_repeat('x', 81)], ['f_x' => '<b>'], ['IP65'], 'IP65', 5, null];
    $many = [];
    for ($i = 0; $i < 61; $i++) { $many['f_' . $i] = '1'; }
    $big = [];
    for ($i = 0; $i < 55; $i++) { $big['f_' . $i] = str_repeat('x', 80); }
    array_push($bad, $many, $big);
    foreach ($bad as $a) {
        T::status($m->post('bom-templates', ['name' => 'Bad one', 'items' => [], 'attrs' => $a]), 400, 'refused: ' . substr((string) json_encode($a), 0, 60));
    }
    T::eq(attrRow('Bad one'), [], 'nothing was saved');
    T::status($m->post('bom-templates', ['name' => 'Own fields', 'items' => [], 'attrs' => ['f_colour' => 'Light grey', 'fpole' => 'Positive, Negative', 'earth' => 'yes']]), 201, 'a company field is taken');
    T::eq(attrRow('Own fields')['attrs'], ['f_colour' => 'Light grey', 'fpole' => 'Positive, Negative', 'earth' => 'yes'], 'stored');
});

t('bom attrs: before the SQL is applied they are not read, filled ones are refused and other saves work', function () {
    attrSeed();
    $m = Env::as('manager');
    $missing = ['code' => '42703', 'message' => 'column bom_templates.attrs does not exist'];
    Env::failNext('#^GET /rest/v1/bom_templates\z#', 400, $missing);
    $r = $m->get('bom-templates');
    T::status($r, 200, 'templates load');
    T::ok(!array_key_exists('attrs', $r->json()[0]), 'no attrs key');

    Env::failNext('#^GET /rest/v1/bom_templates\z#', 400, $missing);
    $p = $m->post('bom-templates', ['name' => 'With fields', 'items' => [], 'attrs' => ['ip' => 'IP65']]);
    T::status($p, 400, 'filled fields are refused');
    T::contains($p->error(), 'not available yet', 'and says why');
    T::eq(attrRow('With fields'), [], 'nothing was saved');

    T::status($m->post('bom-templates', ['name' => 'Empty fields', 'items' => [], 'attrs' => new stdClass()]), 201, 'empty attrs save as before');
    T::status($m->put('bom-templates/1', attrBody(['expected_updated_at' => ATTR_T0])), 200, 'no attrs saves as before');

    Env::failNext('#^GET /rest/v1/bom_templates\z#', 400, $missing);
    $x = $m->get('export/bom-templates?format=json');
    T::status($x, 200, 'the export works without the column');
    Env::failNext('#^GET /rest/v1/bom_templates\z#', 400, $missing);
    T::status(Env::as('admin')->get('export/company'), 200, 'and the backup');
});

t('bom attrs: the export and the backup carry them', function () {
    attrSeed(['ip' => 'IP65']);
    // an own server: the export limit of the other export tests must not reach this one
    $a = new Client(Env::apiWith('attr-exp', ['EXPORT_RATE_PER_MIN' => '1000', 'EXPORT_RATE_DIR' => Env::$tmp . '/rl-attr', 'PROFILE_REFRESH_SECONDS' => '300']));
    T::status($a->login(Env::email('admin'), Env::PASSWORDS['admin']), 200, 'sign in');
    $a->company = 1;
    $first = $a->get('export/bom-templates?format=json');
    T::status($first, 200, 'export answers');
    T::contains($first->raw, '"attrs":{"ip":"IP65"}', 'JSON export');
    T::contains($a->get('export/bom-templates')->raw, 'attrs', 'CSV header');
    T::contains($a->get('export/company')->raw, '"attrs":{"ip":"IP65"}', 'backup');
    T::contains($a->get('export/bom-templates?format=json')->raw, '"group":', 'the group name stays in the export');
});
