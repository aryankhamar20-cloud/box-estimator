<?php
declare(strict_types=1);

// Route file: api/routes/pricelists.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Pricelists: named sets of cost prices (brand x product) for a customer or a
 * segment, with an assignment of customers (a pricelist may serve many
 * customers, a customer has at most one). A quote that uses a pricelist takes
 * its rate from the list when the list has that brand+product, else from the
 * matrix (_compute_quote_full in the quotes migration).
 *
 * The LIST and header are readable by every member (a user must be able to pick
 * the customer's pricelist); the PRICES inside are cost-side: admin/manager only
 * (route + RLS). Role `user` gets the effect through GET sell-prices?pricelist_id=.
 */

return function (Router $r): void {

    $cols = 'id,name,kind,category_id,brand_id,valid_from,valid_to,notes,is_active,created_at,updated_at';

    // For admin/manager a header also carries `price_count`: the number of cost cells in the list, read as an embedded
    // count of pricelist_prices in the same request. A count of cost cells is cost-side information: a user never gets it.
    // USE_V_PRICELISTS=1: read the view estimator.v_pricelists (pricelists.* + price_count, NULL for role user);
    // off: the same number as an embedded count of pricelist_prices (the fallback until the view is applied).
    $useView = Config::get('USE_V_PRICELISTS') === '1';
    $readFrom = $useView ? 'v_pricelists' : 'pricelists';
    $withCount = static fn (string $columns): string => $useView ? $columns . ',price_count' : (Guard::canSeeCost() ? $columns . ',pricelist_prices(count)' : $columns);
    $countOut = static function (array $row): array {
        if (array_key_exists('pricelist_prices', $row)) {
            $row['price_count'] = (int) ($row['pricelist_prices'][0]['count'] ?? 0);
            unset($row['pricelist_prices']);
        }
        if (array_key_exists('price_count', $row)) {
            $row['price_count'] = $row['price_count'] === null ? null : (int) $row['price_count'];
            if ($row['price_count'] === null) { unset($row['price_count']); }      // a user never gets the count
        }
        return $row;
    };
    // The header as it is answered after a write (writers are always cost roles): re-read with the count.
    $headerById = static function (int $id, int $company, array $fallback) use ($cols, $countOut, $withCount, $readFrom): array {
        $row = Supabase::select($readFrom, ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company, 'select' => $withCount($cols)], Session::token())[0] ?? null;
        return $row === null ? $fallback : $countOut($row);
    };
    $allowed = ['name', 'kind', 'category_id', 'brand_id', 'valid_from', 'valid_to', 'notes', 'is_active'];

    $header = static function (array $body, bool $full): array {
        $set = [];
        if ($full || array_key_exists('name', $body)) { $set['name'] = V::name($body['name'] ?? null, 'Pricelist name', 160); }
        if (array_key_exists('kind', $body))        { $set['kind'] = V::name($body['kind'], 'Type', 40); }
        if (array_key_exists('category_id', $body)) { $set['category_id'] = V::idOrNull($body['category_id'], 'Category'); }
        if (array_key_exists('brand_id', $body))    { $set['brand_id'] = V::idOrNull($body['brand_id'], 'Brand'); }
        if (array_key_exists('valid_from', $body)) { $set['valid_from'] = $body['valid_from'] === null ? null : V::date($body['valid_from'], 'Valid from'); }
        if (array_key_exists('valid_to', $body))   { $set['valid_to'] = $body['valid_to'] === null ? null : V::date($body['valid_to'], 'Valid to'); }
        if (array_key_exists('notes', $body))      { $set['notes'] = V::text($body['notes'], 'Notes', 600); }
        if (array_key_exists('is_active', $body))  { $set['is_active'] = V::bool($body['is_active'], 'Active'); }
        if (isset($set['valid_from'], $set['valid_to']) && $set['valid_to'] < $set['valid_from']) {
            throw new InvalidArgumentException('Valid to cannot be before valid from');
        }
        return $set;
    };

    // ── GET pricelists ─ any member (header + assigned customer ids) ─────────
    $r->get('pricelists', function (array $params) use ($cols, $withCount, $countOut, $readFrom): void {
        Guard::signedIn();
        $c = 'eq.' . Guard::companyId();
        $got = Supabase::selectManyAll([
            'lists'  => [$readFrom, ['company_id' => $c, 'select' => $withCount($cols), 'order' => 'name.asc,id.asc']],
            'assign' => ['pricelist_assignments', ['company_id' => $c, 'select' => 'pricelist_id,customer_id', 'order' => 'pricelist_id.asc,customer_id.asc']],
        ], Session::token());
        $by = [];
        foreach ($got['assign'] as $a) { $by[(int) $a['pricelist_id']][] = (int) $a['customer_id']; }
        Http::json(array_map(static fn (array $p): array => $countOut($p) + ['customer_ids' => $by[(int) $p['id']] ?? []], $got['lists']));
    });

    // ── GET pricelists/{id} ─ header + prices (prices only for admin/manager) ─
    $r->get('pricelists/{id}', function (array $params) use ($cols, $withCount, $countOut, $readFrom): void {
        Guard::signedIn();
        $company = Guard::companyId();
        $id = V::pathId($params, 'id', 'Pricelist');
        $reads = ['p' => [$readFrom, ['company_id' => 'eq.' . $company, 'id' => 'eq.' . $id, 'select' => $withCount($cols), 'order' => 'id.asc']],
                  'a' => ['pricelist_assignments', ['company_id' => 'eq.' . $company, 'pricelist_id' => 'eq.' . $id, 'select' => 'customer_id', 'order' => 'customer_id.asc']]];
        if (Guard::canSeeCost()) {
            $reads['x'] = ['pricelist_prices', ['company_id' => 'eq.' . $company, 'pricelist_id' => 'eq.' . $id, 'select' => 'brand_id,product_id,unit_cost', 'order' => 'product_id.asc,brand_id.asc']];
        }
        $got = Supabase::selectManyAll($reads, Session::token());
        $p = $got['p'][0] ?? null;
        if ($p === null) { Http::fail(404, 'No such pricelist'); }
        $p = $countOut($p);
        $p['customer_ids'] = array_map(static fn (array $a): int => (int) $a['customer_id'], $got['a']);
        if (isset($got['x'])) { $p['prices'] = $got['x']; }
        Http::json($p);
    });

    // ── POST pricelists ─ manager. Optional "copy_from_matrix": true snapshots today's matrix into it. audit: db + api ──
    $r->post('pricelists', function (array $params) use ($cols, $header, $allowed, $headerById): void {
        Guard::need('pricelist.edit');
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, array_merge($allowed, ['copy_from_matrix']));
        $copy = array_key_exists('copy_from_matrix', $body) ? V::bool($body['copy_from_matrix'], 'copy_from_matrix') : false;
        unset($body['copy_from_matrix']);
        $token = Session::token();
        $row = ['company_id' => $company] + $header($body, true);
        $saved = Supabase::insert('pricelists', [$row], $token, $cols)[0] ?? [];
        if ($copy && isset($saved['id'])) {
            try {
                Guard::requireCost();
                $matrix = Supabase::selectAll('prices', ['company_id' => 'eq.' . $company, 'select' => 'brand_id,product_id,unit_cost', 'order' => 'product_id.asc,brand_id.asc'], $token);
                $rows = array_map(static fn (array $m): array => ['pricelist_id' => (int) $saved['id'], 'company_id' => $company] + $m, $matrix);
                foreach (array_chunk($rows, 500) as $chunk) {
                    Supabase::insert('pricelist_prices', $chunk, $token, 'pricelist_id');
                }
            } catch (Throwable $e) {
                Supabase::delete('pricelists', ['id' => 'eq.' . (int) $saved['id'], 'company_id' => 'eq.' . $company], $token);   // no half-copied list
                throw $e;
            }
        }
        Audit::record('create', 'pricelists', (int) ($saved['id'] ?? 0), ['name' => $row['name'], 'copied' => $copy]);
        Http::json(isset($saved['id']) ? $headerById((int) $saved['id'], $company, $saved) : $saved, 201);
    });

    // ── PATCH pricelists/{id} ─ manager, optimistic lock. audit: db + api ────
    $r->patch('pricelists/{id}', function (array $params) use ($header, $allowed, $cols, $headerById): void {
        Guard::need('pricelist.edit');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Pricelist');
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        unset($body['expected_updated_at']);
        V::only($body, $allowed);
        $set = $header($body, false);
        if ($set === []) { throw new InvalidArgumentException('Nothing to update'); }
        $saved = Supabase::updateLocked('pricelists', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], $expected, $set, Session::token(), $cols);
        Audit::record('update', 'pricelists', $id, $set);
        Http::json($headerById($id, $company, $saved));
    });

    // ── PUT pricelists/{id}/prices {cells:[{brand_id, product_id, unit_cost|null}]} ─ admin/manager ──
    $r->put('pricelists/{id}/prices', function (array $params): void {
        Guard::requireCost();
        Guard::need('pricelist.edit');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Pricelist');
        $body = Http::body();
        V::only($body, ['cells']);
        [$set, $clear] = V::priceCells($body['cells'] ?? null);
        $cells = array_merge($set, array_map(static fn (array $bp): array => ['brand_id' => $bp[0], 'product_id' => $bp[1], 'unit_cost' => null], $clear));
        $done = Supabase::rpcJson('save_price_cells', ['p_company' => $company, 'p_pricelist' => $id, 'p_cells' => $cells], Session::token());
        Audit::record('update_prices', 'pricelists', $id, ['set' => count($set), 'cleared' => count($clear)]);
        Http::json(['saved' => (int) ($done['saved'] ?? 0), 'cleared' => (int) ($done['cleared'] ?? 0)]);
    });

    // ── PUT pricelists/{id}/assignments {customer_ids:[...]} ─ manager. Replaces the list. A customer already on another list moves. ──
    $r->put('pricelists/{id}/assignments', function (array $params): void {
        Guard::need('pricelist.edit');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Pricelist');
        $body = Http::body();
        V::only($body, ['customer_ids']);
        $ids = V::ids($body['customer_ids'] ?? [], 'Customers', 1000);
        // One transaction (rpc set_pricelist_customers): a customer moves off any other list, the rest of this list is cleared.
        $done = Supabase::rpcJson('set_pricelist_customers', ['p_company' => $company, 'p_pricelist' => $id, 'p_customer_ids' => $ids], Session::token());
        Audit::record('assign_pricelist', 'pricelists', $id, ['customers' => count($ids)]);
        $out = array_map('intval', (array) ($done['customer_ids'] ?? []));
        sort($out);
        Http::json(['customer_ids' => $out]);
    });

    // ── DELETE pricelists/{id} ─ manager. A quote that used it keeps its frozen rates (its pricelist link is informational). ──
    $r->delete('pricelists/{id}', function (array $params): void {
        Guard::need('pricelist.edit');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Pricelist');
        $inUse = Supabase::select('quotes', ['company_id' => 'eq.' . $company, 'pricelist_id' => 'eq.' . $id, 'select' => 'id', 'limit' => '1'], Session::token());
        if ($inUse !== []) {
            throw new ConflictError('Quotes were made with this pricelist. Deactivate it instead of deleting it.', 'in_use');
        }
        $gone = Supabase::delete('pricelists', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], Session::token());
        if ($gone === []) {
            Http::fail(404, 'No such pricelist');
        }
        Audit::record('delete', 'pricelists', $id);
        Http::noContent();
    });
};
