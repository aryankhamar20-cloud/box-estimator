<?php
declare(strict_types=1);

// BOM specification fields (migration 20261217170000, docs/SPEC_MASTER_CONTRACT.md): GET / PUT spec-fields and the backup.
// The SQL rules are in db/tests/src/11_spec_config.sql; here the PHP layer.

function specField(string $key, array $more = []): array
{
    return array_replace(['key' => $key, 'label' => 'Field ' . $key, 'type' => 'choice', 'unit' => '', 'options' => ['A', 'B'], 'applies' => ['all'],
        'section' => 'General', 'when' => null, 'important' => false, 'filter' => false, 'print' => true, 'active' => true], $more);
}

t('spec fields: first save, read, change with the stamp, stale saves and removal refused', function () {
    $m = Env::as('manager');
    $r = $m->get('spec-fields');
    T::status($r, 200, 'read');
    T::eq($r->json(), ['available' => true, 'fields' => null, 'updated_at' => null], 'nothing of its own yet');

    $list = [specField('kw', ['type' => 'number', 'options' => []]), specField('f_colour', ['applies' => ['DCDB', 'ac'], 'when' => ['key' => 'kw', 'in' => ['5']]])];
    $a = $m->put('spec-fields', ['fields' => $list]);
    T::status($a, 200, 'first save');
    T::eq($m->get('spec-fields')->json()['fields'], $list, 'read back');
    T::status($m->put('spec-fields', ['fields' => $list]), 409, 'a second first save is stale');
    T::status($m->put('spec-fields', ['fields' => $list, 'expected_updated_at' => '2026-10-01T00:00:00+00:00']), 409, 'an old stamp is stale');

    T::status($m->put('spec-fields', ['fields' => [$list[0]], 'expected_updated_at' => $a->json()['updated_at']]), 400, 'a field cannot be removed');
    $list[1]['active'] = false;
    T::status($m->put('spec-fields', ['fields' => $list, 'expected_updated_at' => $a->json()['updated_at']]), 200, 'hide');
    T::eq($m->get('spec-fields')->json()['fields'][1]['active'], false, 'hidden');
});

t('spec fields: strict validation', function () {
    $m = Env::as('manager');
    $bad = [
        [], 'x', [specField('A B')], [specField('a'), specField('a')], [specField('a', ['type' => 'date'])], [specField('a', ['options' => []])],
        [specField('a', ['type' => 'tick'])], [specField('a', ['options' => ['x', 'x']])], [specField('a', ['options' => ['<i>']])],
        [specField('a', ['type' => 'multi', 'options' => ['x,y']])], [specField('a', ['applies' => []])], [specField('a', ['section' => 'Nope'])],
        [specField('a', ['important' => 'yes'])], [specField('a', ['extra' => 1])], [specField('a', ['label' => ''])],
        [specField('a', ['when' => ['key' => 'zz', 'in' => ['A']]])], [specField('a', ['when' => ['key' => 'a', 'in' => ['A']]])],
        [specField('a', ['when' => ['key' => 'b', 'in' => ['A']]]), specField('b', ['when' => ['key' => 'a', 'in' => ['A']]])],
    ];
    foreach ($bad as $f) {
        T::status($m->put('spec-fields', ['fields' => $f]), 400, 'refused: ' . substr((string) json_encode($f), 0, 80));
    }
    T::eq($m->get('spec-fields')->json()['fields'], null, 'nothing was saved');
});

t('spec fields: a user reads and cannot write; before the SQL the app is told and saves are refused', function () {
    $u = Env::as('user');
    T::status($u->get('spec-fields'), 200, 'a user reads');
    T::status($u->put('spec-fields', ['fields' => [specField('a')]]), 403, 'a user cannot change');

    $m = Env::as('manager');
    $missing = ['code' => '42P01', 'message' => 'relation "estimator.spec_config" does not exist'];
    Env::failNext('#^GET /rest/v1/spec_config\z#', 404, $missing);
    T::eq($m->get('spec-fields')->json(), ['available' => false, 'fields' => null, 'updated_at' => null], 'not there yet');
    Env::failNext('#^GET /rest/v1/spec_config\z#', 404, $missing);
    $p = $m->put('spec-fields', ['fields' => [specField('a')]]);
    T::status($p, 400, 'save refused');
    T::contains($p->error(), 'has not been applied', 'and says why');
    Env::failNext('#^GET /rest/v1/spec_config\z#', 404, $missing);
    $x = Env::as('admin')->get('export/company');
    T::status($x, 200, 'the backup works without the table');
    T::ok(!str_contains($x->raw, '"spec_config":'), 'and has no key for it');
});
