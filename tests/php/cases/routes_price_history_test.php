<?php
declare(strict_types=1);

// Price Manager (migration 20261207100000): GET price-history and products.price_volatile, cost roles only,
// and the same screens keep working while that SQL is not applied yet.

function histRow(int $id, int $company, int $brand, int $product, string $day, ?float $old, ?float $new): array
{
    return ['id' => $id, 'company_id' => $company, 'brand_id' => $brand, 'product_id' => $product, 'brand_name' => 'B' . $brand, 'product_name' => 'P' . $product, 'unit' => 'Nos',
            'old_cost' => $old, 'new_cost' => $new, 'changed_at' => $day . 'T10:00:0' . ($id % 10) . '.000000+00:00', 'changed_on' => $day, 'changed_by' => null, 'changed_by_name' => 'Manager'];
}

function seedHistory(): void
{
    Env::ctl('seed', ['tables' => ['price_history' => [
        histRow(1, 1, 1, 1, '2026-12-01', null, 100.0), histRow(2, 1, 1, 1, '2026-12-03', 100.0, 110.0), histRow(3, 1, 2, 2, '2026-12-03', 50.0, null),
        histRow(4, 1, 1, 1, '2026-12-05', 110.0, 120.0), histRow(5, 2, 1, 1, '2026-12-05', 1.0, 2.0),
    ]]]);
}

t('price-history: newest first, own company only, the agreed keys, filters and has_more', function () {
    seedHistory();
    $m = Env::as('manager');
    $r = $m->get('price-history');
    T::status($r, 200, 'manager');
    T::eq([array_column($r->json()['history'], 'id'), $r->json()['has_more']], [[4, 3, 2, 1], false], 'newest first, the other company is left out');
    T::eq(array_keys($r->json()['history'][0]), ['id', 'brand_id', 'product_id', 'brand_name', 'product_name', 'unit', 'old_cost', 'new_cost', 'changed_at', 'changed_on', 'changed_by_name'], 'keys');
    $ids = static fn (string $q): array => array_column($m->get('price-history?' . $q)->json()['history'], 'id');
    T::eq($ids('from=2026-12-03&to=2026-12-03'), [3, 2], 'from/to are inclusive');
    T::eq($ids('from=2026-12-04'), [4], 'from alone');
    T::eq($ids('to=2026-12-01'), [1], 'to alone');
    T::eq($ids('product_id=2'), [3], 'product');
    T::eq($ids('brand_id=1&product_id=1&from=2026-12-02'), [4, 2], 'combined');
    $two = $m->get('price-history?limit=2')->json();
    T::eq([array_column($two['history'], 'id'), $two['has_more']], [[4, 3], true], 'limit and has_more');
    T::eq($m->get('price-history?limit=4')->json()['has_more'], false, 'exactly the limit: no more');
    foreach (['limit=0', 'limit=2001', 'limit=x', 'from=03-12-2026', 'to=2026-02-30', 'product_id=1;drop', 'brand_id=0'] as $bad) {
        T::status($m->get('price-history?' . $bad), 400, $bad);
    }
    T::status(Env::as('admin')->get('price-history?limit=2000'), 200, 'admin, the largest limit');
});

t('price-history: longer than one database page is still complete', function () {
    $rows = [];
    for ($i = 1; $i <= 1205; $i++) { $rows[] = histRow($i, 1, 1, 1, '2026-12-01', 1.0, 2.0); }
    Env::ctl('seed', ['tables' => ['price_history' => $rows]]);
    $a = Env::as('admin');
    $all = $a->get('price-history?limit=2000')->json();
    T::eq([count($all['history']), $all['has_more']], [1205, false], 'all rows across two pages');
    $some = $a->get('price-history?limit=1100')->json();
    T::eq([count($some['history']), $some['has_more']], [1100, true], 'cut at the limit');
});

t('price-history: role user is refused and the database is not asked', function () {
    seedHistory();
    $u = Env::as('user');
    Env::clearLog();
    $r = $u->get('price-history');
    T::status($r, 403, 'user');
    T::lacks($r->raw, 'new_cost', 'no cost');
    T::eq(Env::dataLog(), [], 'nothing reached the database');
});

t('volatile_brand_ids: the brands of a frequent price are saved, returned, and refused when not a list of ids', function () {
    $m = Env::as('manager');
    $c = $m->post('products', ['name' => 'Brand list cable', 'price_volatile' => true, 'volatile_brand_ids' => [1, 2]]);
    T::status($c, 201, 'create');
    T::eq($c->json()['volatile_brand_ids'], [1, 2], 'create answers it');
    $id = $c->json()['id'];
    $p = $m->patch('products/' . $id, ['expected_updated_at' => $c->json()['updated_at'], 'volatile_brand_ids' => []]);
    T::eq([$p->status, $p->json()['volatile_brand_ids']], [200, []], 'empty = every brand');
    T::status($m->patch('products/' . $id, ['expected_updated_at' => $p->json()['updated_at'], 'volatile_brand_ids' => 'all']), 400, 'a list of ids only');
    T::status($m->patch('products/' . $id, ['expected_updated_at' => $p->json()['updated_at'], 'volatile_brand_ids' => ['x']]), 400, 'ids are numbers');
    $u = Env::as('user');
    T::lacks($u->get('products')->raw, 'volatile_brand_ids', 'a role user never gets it');
});

t('price_volatile: saved and returned for cost roles, never asked for or sent to role user', function () {
    $m = Env::as('manager');
    $c = $m->post('products', ['name' => 'Copper cable', 'price_volatile' => true]);
    T::status($c, 201, 'create');
    T::eq($c->json()['price_volatile'], true, 'create answers it');
    $id = $c->json()['id'];
    $p = $m->patch('products/' . $id, ['expected_updated_at' => $c->json()['updated_at'], 'price_volatile' => false]);
    T::eq([$p->status, $p->json()['price_volatile']], [200, false], 'patch');
    T::status($m->patch('products/' . $id, ['expected_updated_at' => $p->json()['updated_at'], 'price_volatile' => 'yes']), 400, 'true or false only');
    T::ok(array_key_exists('price_volatile', array_column($m->get('products')->json(), null, 'id')[$id]), 'list');
    T::ok(array_key_exists('price_volatile', array_column($m->get('bootstrap')->json()['products'], null, 'id')[$id]), 'bootstrap');
    $u = Env::as('user');
    Env::clearLog();
    T::lacks($u->get('products')->raw, 'price_volatile', 'user list');
    T::lacks($u->get('bootstrap')->raw, 'price_volatile', 'user bootstrap');
    T::lacks(json_encode(Env::dataLog()), 'price_volatile', 'and the user\'s reads never name it');
});

t('before the SQL is applied: product screens keep working, history is empty with setup_needed', function () {
    $gone = ['code' => '42703', 'message' => 'column products.price_volatile does not exist'];
    $noBody = ['code' => 'PGRST204', 'message' => "Could not find the 'price_volatile' column of 'products' in the schema cache"];
    $m = Env::as('manager');
    Env::failNext('#^GET /rest/v1/products\z#', 400, $gone);
    $l = $m->get('products');
    T::status($l, 200, 'list');
    T::lacks($l->raw, 'price_volatile', 'without the field');
    Env::failNext('#^GET /rest/v1/products\z#', 400, $gone);
    $b = $m->get('bootstrap');
    T::status($b, 200, 'bootstrap');
    T::lacks($b->raw, 'price_volatile', 'without the field');
    T::ok(isset($b->json()['prices']), 'prices still there');
    Env::failNext('#^POST /rest/v1/products\z#', 400, $noBody);
    $c = $m->post('products', ['name' => 'Old database', 'price_volatile' => false]);
    T::status($c, 201, 'an unticked product saves');
    Env::failNext('#^PATCH /rest/v1/products\z#', 400, $gone);
    $p = $m->patch('products/' . $c->json()['id'], ['expected_updated_at' => $c->json()['updated_at'], 'spec' => 'x']);
    T::eq([$p->status, $p->json()['spec'] ?? null], [200, 'x'], 'an edit saves');
    Env::failNext('#^PATCH /rest/v1/products\z#', 400, $noBody);
    $no = $m->patch('products/' . $c->json()['id'], ['expected_updated_at' => $p->json()['updated_at'], 'price_volatile' => true]);
    T::status($no, 400, 'a tick that cannot be kept is refused');
    T::contains($no->error(), 'Nothing was saved', 'and says so');
    foreach ([[404, 'PGRST205', "Could not find the table 'estimator.price_history' in the schema cache"], [404, '42P01', 'relation "estimator.price_history" does not exist']] as [$status, $code, $msg]) {
        Env::failNext('#^GET /rest/v1/price_history\z#', $status, ['code' => $code, 'message' => $msg]);
        $h = $m->get('price-history');
        T::eq([$h->status, $h->json()], [200, ['history' => [], 'has_more' => false, 'setup_needed' => true]], "history, $code");
    }
    Env::failNext('#^GET /rest/v1/products\z#', 400, ['code' => '42703', 'message' => 'column products.colour does not exist']);
    T::status($m->get('products'), 500, 'any other database error is still an error');
});
