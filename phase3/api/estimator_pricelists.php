<?php
declare(strict_types=1);

// DRAFT (Phase 3). Not deployed, not executed. Route file: public/api/lib/routes/estimator_pricelists.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Pricelists: named sets of cost prices (brand x product) for a customer or a
 * segment, with an assignment of customers (a pricelist may serve many
 * customers, a customer has at most one). A quote that uses a pricelist takes
 * its rate from the list when the list has that brand+product, else from the
 * matrix (_compute_quote_full in migration 130000).
 *
 * The LIST and header are readable by every member (a user must be able to pick
 * the customer's pricelist); the PRICES inside are cost-side: admin/manager only
 * (route + RLS). Role `user` gets the effect through GET sell-prices?pricelist_id=.
 */

return function (Router $r): void {

    $cols = 'id,name,kind,category_id,brand_id,valid_from,valid_to,notes,is_active,updated_at';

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
    $r->get('pricelists', function (array $params) use ($cols): void {
        Guard::signedIn();
        $c = 'eq.' . Guard::companyId();
        $got = Supabase::selectMany([
            'lists' => ['pricelists', ['company_id' => $c, 'select' => $cols, 'order' => 'name.asc']],
            'assign' => ['pricelist_assignments', ['company_id' => $c, 'select' => 'pricelist_id,customer_id']],
        ], Session::token());
        $by = [];
        foreach ($got['assign'] as $a) { $by[(int) $a['pricelist_id']][] = (int) $a['customer_id']; }
        Http::json(array_map(static fn (array $p): array => $p + ['customer_ids' => $by[(int) $p['id']] ?? []], $got['lists']));
    });

    // ── GET pricelists/{id} ─ header + prices (prices only for admin/manager) ─
    $r->get('pricelists/{id}', function (array $params) use ($cols): void {
        Guard::signedIn();
        $company = Guard::companyId();
        $id = V::pathId($params, 'id', 'Pricelist');
        $reads = ['p' => ['pricelists', ['company_id' => 'eq.' . $company, 'id' => 'eq.' . $id, 'select' => $cols]],
                  'a' => ['pricelist_assignments', ['company_id' => 'eq.' . $company, 'pricelist_id' => 'eq.' . $id, 'select' => 'customer_id']]];
        if (Guard::canSeeCost()) {
            $reads['x'] = ['pricelist_prices', ['company_id' => 'eq.' . $company, 'pricelist_id' => 'eq.' . $id, 'select' => 'brand_id,product_id,unit_cost', 'limit' => '20000']];
        }
        $got = Supabase::selectMany($reads, Session::token());
        $p = $got['p'][0] ?? null;
        if ($p === null) { Http::fail(404, 'No such pricelist'); }
        $p['customer_ids'] = array_map(static fn (array $a): int => (int) $a['customer_id'], $got['a']);
        if (isset($got['x'])) { $p['prices'] = $got['x']; }
        Http::json($p);
    });

    // ── POST pricelists ─ manager. Optional "copy_from_matrix": true snapshots today's matrix into it. audit: db ──
    $r->post('pricelists', function (array $params) use ($cols, $header): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['name', 'kind', 'category_id', 'brand_id', 'valid_from', 'valid_to', 'notes', 'is_active', 'copy_from_matrix']);
        $copy = ($body['copy_from_matrix'] ?? false) === true;
        unset($body['copy_from_matrix']);
        $row = ['company_id' => $company] + $header($body, true);
        $saved = Supabase::insert('pricelists', [$row], Session::token(), $cols)[0] ?? [];
        if ($copy && isset($saved['id'])) {
            Guard::requireCost();
            $matrix = Supabase::select('prices', ['company_id' => 'eq.' . $company, 'select' => 'brand_id,product_id,unit_cost', 'limit' => '20000'], Session::token());
            $rows = array_map(static fn (array $m): array => ['pricelist_id' => (int) $saved['id'], 'company_id' => $company] + $m, $matrix);
            foreach (array_chunk($rows, 500) as $chunk) {
                Supabase::insert('pricelist_prices', $chunk, Session::token(), 'pricelist_id');
            }
        }
        Http::json($saved, 201);
    });

    // ── PATCH pricelists/{id} ─ manager, optimistic lock. audit: db ──────────
    $r->patch('pricelists/{id}', function (array $params) use ($header): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Pricelist');
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        unset($body['expected_updated_at']);
        V::only($body, ['name', 'kind', 'category_id', 'brand_id', 'valid_from', 'valid_to', 'notes', 'is_active']);
        $set = $header($body, false);
        if ($set === []) { throw new InvalidArgumentException('Nothing to update'); }
        Http::json(Supabase::updateLocked('pricelists', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], $expected, $set, Session::token()));
    });

    // ── PUT pricelists/{id}/prices {cells:[{brand_id, product_id, unit_cost|null}]} ─ admin/manager ──
    $r->put('pricelists/{id}/prices', function (array $params): void {
        Guard::requireCost();
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Pricelist');
        $body = Http::body();
        V::only($body, ['cells']);
        $cells = $body['cells'] ?? null;
        if (!is_array($cells) || !array_is_list($cells) || $cells === [] || count($cells) > 1000) {
            throw new InvalidArgumentException('Send between 1 and 1000 price cells');
        }
        $set = []; $clear = []; $seen = [];
        foreach ($cells as $c) {
            if (!is_array($c)) { throw new InvalidArgumentException('Each price cell must be an object'); }
            V::only($c, ['brand_id', 'product_id', 'unit_cost']);
            $b = V::id($c['brand_id'] ?? null, 'Brand'); $p = V::id($c['product_id'] ?? null, 'Product');
            if (isset($seen["$b:$p"])) { throw new InvalidArgumentException('A brand and product can appear only once'); }
            $seen["$b:$p"] = true;
            if (($c['unit_cost'] ?? null) === null) { $clear[] = [$b, $p]; }
            else { $set[] = ['pricelist_id' => $id, 'company_id' => $company, 'brand_id' => $b, 'product_id' => $p, 'unit_cost' => V::money($c['unit_cost'], 'Price')]; }
        }
        if ($set !== []) { Supabase::upsert('pricelist_prices', $set, 'pricelist_id,brand_id,product_id', Session::token()); }
        foreach ($clear as [$b, $p]) {
            Supabase::delete('pricelist_prices', ['pricelist_id' => 'eq.' . $id, 'company_id' => 'eq.' . $company, 'brand_id' => 'eq.' . $b, 'product_id' => 'eq.' . $p], Session::token());
        }
        Audit::record('update_prices', 'pricelists', $id, ['set' => count($set), 'cleared' => count($clear)]);
        Http::json(['saved' => count($set), 'cleared' => count($clear)]);
    });

    // ── PUT pricelists/{id}/assignments {customer_ids:[...]} ─ manager. Replaces the list. A customer already on another list moves. ──
    $r->put('pricelists/{id}/assignments', function (array $params): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Pricelist');
        $body = Http::body();
        V::only($body, ['customer_ids']);
        $ids = V::ids($body['customer_ids'] ?? [], 'Customers', 1000);
        $token = Session::token();
        Supabase::delete('pricelist_assignments', ['company_id' => 'eq.' . $company, 'pricelist_id' => 'eq.' . $id], $token);
        if ($ids !== []) {
            // customer_id is the key per company: upsert moves a customer off any other list
            Supabase::upsert('pricelist_assignments', array_map(static fn (int $c): array => ['company_id' => $company, 'pricelist_id' => $id, 'customer_id' => $c], $ids),
                'company_id,customer_id', $token);
        }
        Audit::record('assign_pricelist', 'pricelists', $id, ['customers' => count($ids)]);
        Http::json(['customer_ids' => $ids]);
    });

    // ── DELETE pricelists/{id} ─ manager. A quote that used it keeps its frozen rates (its pricelist link is just informational). ──
    $r->delete('pricelists/{id}', function (array $params): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Pricelist');
        $inUse = Supabase::select('quotes', ['company_id' => 'eq.' . $company, 'pricelist_id' => 'eq.' . $id, 'select' => 'id', 'limit' => '1'], Session::token());
        if ($inUse !== []) {
            throw new ConflictError('Quotes were made with this pricelist. Deactivate it instead of deleting it.');
        }
        Supabase::delete('pricelists', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], Session::token());
        Http::noContent();
    });
};
