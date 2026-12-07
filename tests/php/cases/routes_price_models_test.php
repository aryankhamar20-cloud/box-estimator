<?php
declare(strict_types=1);

// Model-wise prices (migration 20261208100000): GET prices with part_code, GET price-models, PUT products/{id}/price-rows,
// cost roles only, and the price screens keep working while that SQL is not applied yet.

function modelRow(int $id, int $company, string $code, bool $active = true): array
{
    return ['id' => $id, 'company_id' => $company, 'brand_id' => 1, 'product_id' => 1, 'part_code' => $code, 'unit_cost' => 190.5, 'is_active' => $active];
}

t('price-models: active ones of the own company in id order, the agreed keys; role user is refused', function () {
    Env::ctl('seed', ['tables' => ['price_models' => [modelRow(3, 1, 'C'), modelRow(1, 1, 'A'), modelRow(2, 1, 'B', false), modelRow(4, 2, 'OTHER')]]]);
    $r = Env::as('manager')->get('price-models');
    T::status($r, 200, 'manager');
    T::eq(array_column($r->json(), 'part_code'), ['A', 'C'], 'active, own company, by id');
    T::eq(array_keys($r->json()[0]), ['brand_id', 'product_id', 'part_code', 'unit_cost'], 'keys');
    $u = Env::as('user');
    Env::clearLog();
    T::status($u->get('price-models'), 403, 'user');
    T::eq(Env::dataLog(), [], 'nothing reached the database');
});

t('price-rows: validated, passed to the database as typed, answered as {saved, cleared, models}', function () {
    $m = Env::as('manager');
    $r = $m->put('products/1/price-rows', ['rows' => [['brand_id' => 1, 'part_code' => ' X-1 ', 'unit_cost' => '12.50'], ['brand_id' => 1, 'part_code' => 'X-2', 'unit_cost' => 13], ['brand_id' => 2, 'unit_cost' => null]]]);
    T::status($r, 200, 'save');
    T::eq($r->json(), ['saved' => 1, 'cleared' => 1, 'models' => 1], 'answer');
    $sent = null;
    foreach (Env::dataLog() as $e) { if ($e['p'] === '/rest/v1/rpc/save_product_rows') { $sent = $e['body']; } }
    T::eq($sent['p_product'], 1, 'product from the path');
    T::eq($sent['p_rows'], [['brand_id' => 1, 'part_code' => 'X-1', 'unit_cost' => '12.50'], ['brand_id' => 1, 'part_code' => 'X-2', 'unit_cost' => '13'], ['brand_id' => 2, 'part_code' => '', 'unit_cost' => null]], 'rows in screen order, trimmed');
    $row = ['brand_id' => 1, 'part_code' => 'A', 'unit_cost' => '1'];
    foreach ([[], ['rows' => 'x'], ['rows' => [1]], ['rows' => [$row], 'extra' => 1], ['rows' => [$row + ['product_id' => 1]]], ['rows' => [['part_code' => 'A', 'unit_cost' => '1']]],
              ['rows' => [['part_code' => '<b>'] + $row]], ['rows' => [['part_code' => str_repeat('x', 81)] + $row]], ['rows' => [['part_code' => 5] + $row]],
              ['rows' => [['unit_cost' => '-1'] + $row]], ['rows' => [['unit_cost' => '1.005'] + $row]], ['rows' => array_fill(0, 201, $row)]] as $i => $bad) {
        T::status($m->put('products/1/price-rows', $bad), 400, 'bad body ' . $i);
    }
    T::status($m->put('products/999999/price-rows', ['rows' => [$row]]), 404, 'no such product');
    T::status(Env::as('user')->put('products/1/price-rows', ['rows' => [$row]]), 403, 'user');
});

t('model-wise prices: before the SQL is applied the prices still load, and the new routes answer an error', function () {
    $m = Env::as('manager');
    Env::failNext('#^GET /rest/v1/prices\z#', 400, ['code' => '42703', 'message' => 'column prices.part_code does not exist']);
    Env::clearLog();
    $p = $m->get('prices');
    T::status($p, 200, 'prices');
    T::lacks($p->raw, 'part_code', 'without the field');
    T::eq(count($p->json()), 1, 'the matrix is there');
    foreach ([[404, 'PGRST205', "Could not find the table 'estimator.price_models' in the schema cache"], [404, '42P01', 'relation "estimator.price_models" does not exist']] as [$status, $code, $msg]) {
        Env::failNext('#^GET /rest/v1/price_models\z#', $status, ['code' => $code, 'message' => $msg]);
        $r = $m->get('price-models');
        T::status($r, 400, 'an error, never an empty list: ' . $code);
        T::ok(str_contains((string) ($r->json()['error'] ?? ''), 'database update'), 'says why');
    }
    Env::failNext('#^POST /rest/v1/rpc/save_product_rows\z#', 404, ['code' => 'PGRST202', 'message' => 'Could not find the function estimator.save_product_rows(p_company, p_product, p_rows) in the schema cache']);
    $s = $m->put('products/1/price-rows', ['rows' => [['brand_id' => 1, 'part_code' => '', 'unit_cost' => '1']]]);
    T::status($s, 400, 'save');
    T::ok(str_contains((string) ($s->json()['error'] ?? ''), 'Nothing was saved'), 'says that nothing was saved');
});
