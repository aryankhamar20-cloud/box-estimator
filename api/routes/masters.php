<?php
declare(strict_types=1);

// Route file: api/routes/masters.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Masters: units, product categories, BOM groups, brands, products, the price
 * matrix and BOM templates (DESIGN E4, E7, E10).
 *
 * Read: any member (cost-side data only for admin/manager, by RLS and by Guard).
 * Write: manager/admin of an ACTIVE company (Guard::requireManage + requireWritableCompany).
 * Update: optimistic lock -- the body carries `expected_updated_at`, the row
 * is changed only if its updated_at still equals it (Supabase::updateLocked ->
 * 409 "someone else changed this" otherwise).
 * Delete: only an unused record, via rpc delete_master (409 "deactivate it
 * instead" when a quote or template line uses it). Prices of a deleted brand
 * or product go with it, and only those.
 * The prototype's string ids (thelex, dc_spd ...) survive as `code`.
 * Price Manager (migration 20261207100000): GET price-history and products.price_volatile, cost roles only. Until that SQL is
 * applied the product routes behave as before and price-history answers an empty list with `setup_needed: true`.
 * Model-wise prices (migration 20261208100000): prices.part_code, GET price-models, PUT products/{id}/price-rows, cost roles only.
 */

return function (Router $r): void {

    // ── The three simple lists: units, product-categories, bom-groups ───────
    $lists = [
        'units'              => ['table' => 'units',              'kind' => 'unit',      'label' => 'Unit',      'max' => 20],
        'product-categories' => ['table' => 'product_categories', 'kind' => 'category',  'label' => 'Category',  'max' => 80],
        'bom-groups'         => ['table' => 'bom_groups',         'kind' => 'bom_group', 'label' => 'BOM group', 'max' => 80],
    ];
    $listCols = 'id,name,sort_order,updated_at';
    foreach ($lists as $path => $def) {
        $r->get($path, function (array $params) use ($def, $listCols): void {
            Guard::signedIn();
            Http::json(Supabase::selectAll($def['table'], [
                'company_id' => 'eq.' . Guard::companyId(), 'select' => $listCols, 'order' => 'sort_order.asc,name.asc,id.asc',
            ], Session::token()));
        });
        $r->post($path, function (array $params) use ($def, $listCols): void {
            Guard::need('master.edit');
            $company = Guard::requireWritableCompany();
            $body = Http::body();
            V::only($body, ['name', 'sort_order']);
            $row = ['company_id' => $company, 'name' => V::name($body['name'] ?? null, $def['label'], $def['max']),
                    'sort_order' => V::int($body['sort_order'] ?? 0, 0, 9999, 'Order')];
            $saved = Supabase::insert($def['table'], [$row], Session::token(), $listCols)[0] ?? [];
            Audit::record('create', $def['table'], (int) ($saved['id'] ?? 0), ['name' => $row['name']]);
            Http::json($saved, 201);
        });
        $r->patch($path . '/{id}', function (array $params) use ($def, $listCols): void {
            Guard::need('master.edit');
            $company = Guard::requireWritableCompany();
            $id = V::pathId($params, 'id', $def['label']);
            $body = Http::body();
            $expected = V::stamp($body['expected_updated_at'] ?? null);
            unset($body['expected_updated_at']);
            V::only($body, ['name', 'sort_order']);
            $set = [];
            if (array_key_exists('name', $body))       { $set['name'] = V::name($body['name'], $def['label'], $def['max']); }
            if (array_key_exists('sort_order', $body)) { $set['sort_order'] = V::int($body['sort_order'], 0, 9999, 'Order'); }
            if ($set === []) { throw new InvalidArgumentException('Nothing to update'); }
            $saved = Supabase::updateLocked($def['table'], ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], $expected, $set, Session::token(), $listCols);
            Audit::record('update', $def['table'], $id, $set);
            Http::json($saved);
        });
        $r->delete($path . '/{id}', function (array $params) use ($def): void {
            Guard::need('master.delete');
            $company = Guard::requireWritableCompany();
            $id = V::pathId($params, 'id', $def['label']);
            Supabase::rpc('delete_master', ['p_company' => $company, 'p_kind' => $def['kind'], 'p_id' => $id], Session::token());
            Audit::record('delete', $def['table'], $id);
            Http::noContent();
        });
    }

    // ── Brands ───────────────────────────────────────────────────────────────
    $brandCols = 'id,code,name,category,note,is_active,sort_order,updated_at';
    $brandAllowed = ['code', 'name', 'category', 'note', 'is_active', 'sort_order'];
    $brandBody = static function (array $body, bool $full): array {
        $set = [];
        if ($full || array_key_exists('name', $body))       { $set['name'] = V::name($body['name'] ?? null, 'Brand name', 120); }
        if (array_key_exists('code', $body))                { $set['code'] = ($body['code'] === null || $body['code'] === '') ? null : V::name($body['code'], 'Code', 60); }
        if (array_key_exists('category', $body))            { $set['category'] = V::name($body['category'], 'Category', 40, false); }
        if (array_key_exists('note', $body))                { $set['note'] = V::name($body['note'], 'Note', 300, false); }
        if (array_key_exists('is_active', $body))           { $set['is_active'] = V::bool($body['is_active'], 'Active'); }
        if (array_key_exists('sort_order', $body))          { $set['sort_order'] = V::int($body['sort_order'], 0, 9999, 'Order'); }
        return $set;
    };
    $r->get('brands', function (array $params) use ($brandCols): void {
        Guard::signedIn();
        Http::json(Supabase::selectAll('brands', ['company_id' => 'eq.' . Guard::companyId(), 'select' => $brandCols, 'order' => 'sort_order.asc,name.asc,id.asc'], Session::token()));
    });
    $r->post('brands', function (array $params) use ($brandCols, $brandBody, $brandAllowed): void {
        Guard::need('master.edit');
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, $brandAllowed);
        $row = ['company_id' => $company] + $brandBody($body, true);
        $saved = Supabase::insert('brands', [$row], Session::token(), $brandCols)[0] ?? [];
        Audit::record('create', 'brands', (int) ($saved['id'] ?? 0), ['name' => $row['name']]);
        Http::json($saved, 201);
    });
    $r->patch('brands/{id}', function (array $params) use ($brandBody, $brandAllowed, $brandCols): void {
        Guard::need('master.edit');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Brand');
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        unset($body['expected_updated_at']);
        V::only($body, $brandAllowed);
        $set = $brandBody($body, false);
        if ($set === []) { throw new InvalidArgumentException('Nothing to update'); }
        $saved = Supabase::updateLocked('brands', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], $expected, $set, Session::token(), $brandCols);
        Audit::record('update', 'brands', $id, $set);
        Http::json($saved);
    });
    $r->delete('brands/{id}', function (array $params): void {
        Guard::need('master.delete');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Brand');
        Supabase::rpc('delete_master', ['p_company' => $company, 'p_kind' => 'brand', 'p_id' => $id], Session::token());
        Audit::record('delete', 'brands', $id);
        Http::noContent();
    });

    // ── Products ─────────────────────────────────────────────────────────────
    $productCols = 'id,code,name,category_id,spec,size,unit_id,is_active,sort_order,updated_at';
    $productAllowed = ['code', 'name', 'category_id', 'unit_id', 'spec', 'size', 'is_active', 'sort_order', 'price_volatile', 'volatile_brand_ids'];
    $productBody = static function (array $body, bool $full): array {
        $set = [];
        if ($full || array_key_exists('name', $body)) { $set['name'] = V::name($body['name'] ?? null, 'Product name', 160); }
        if (array_key_exists('code', $body))          { $set['code'] = ($body['code'] === null || $body['code'] === '') ? null : V::name($body['code'], 'Code', 60); }
        if (array_key_exists('category_id', $body))   { $set['category_id'] = V::idOrNull($body['category_id'], 'Category'); }
        if (array_key_exists('unit_id', $body))       { $set['unit_id'] = V::idOrNull($body['unit_id'], 'Unit'); }
        if (array_key_exists('spec', $body))          { $set['spec'] = V::name($body['spec'], 'Specification', 300, false); }
        if (array_key_exists('size', $body))          { $set['size'] = V::name($body['size'], 'Size', 100, false); }
        if (array_key_exists('is_active', $body))     { $set['is_active'] = V::bool($body['is_active'], 'Active'); }
        if (array_key_exists('sort_order', $body))    { $set['sort_order'] = V::int($body['sort_order'], 0, 9999, 'Order'); }
        if (array_key_exists('price_volatile', $body)) { $set['price_volatile'] = V::bool($body['price_volatile'], 'Frequent price'); }
        if (array_key_exists('volatile_brand_ids', $body)) { $set['volatile_brand_ids'] = V::ids($body['volatile_brand_ids'], 'Frequent price brands', 200); }      // which brands change price often; empty = every brand
        return $set;
    };
    // A save answers price_volatile (every writer is a cost role). Where the column is not there yet the statement fails as a whole,
    // so it is safe to send it again without; a tick that could not be kept is refused, never dropped silently.
    $saveProduct = static function (array $set, string $cols, callable $write): mixed {
        try {
            return $write($set, $cols . ',price_volatile,volatile_brand_ids');
        } catch (DatabaseError $e) {
            if (!Supabase::isMissing($e, 'price_volatile') && !Supabase::isMissing($e, 'volatile_brand_ids')) { throw $e; }
            $ticked = ($set['price_volatile'] ?? false) === true || ($set['volatile_brand_ids'] ?? []) !== [];
            unset($set['price_volatile'], $set['volatile_brand_ids']);
            if ($ticked || $set === []) { throw new InvalidArgumentException('"Frequent price" cannot be saved yet: the database update for it has not been applied. Nothing was saved. Ask an administrator.'); }
            return $write($set, $cols);
        }
    };
    $r->get('products', function (array $params) use ($productCols): void {
        Guard::signedIn();
        $filters = ['company_id' => 'eq.' . Guard::companyId(), 'order' => 'sort_order.asc,name.asc,id.asc'];
        $read = static fn (string $cols): array => Supabase::selectAll('products', $filters + ['select' => $cols], Session::token());
        if (!Guard::canSeeCost()) { Http::json($read($productCols)); }
        try {
            Http::json($read($productCols . ',price_volatile,volatile_brand_ids'));
        } catch (DatabaseError $e) {
            if (!Supabase::isMissing($e, 'price_volatile') && !Supabase::isMissing($e, 'volatile_brand_ids')) { throw $e; }
            Http::json($read($productCols));
        }
    });
    $r->post('products', function (array $params) use ($productCols, $productBody, $productAllowed, $saveProduct): void {
        Guard::need('master.edit');
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, $productAllowed);
        $row = ['company_id' => $company] + $productBody($body, true);
        $saved = $saveProduct($row, $productCols, static fn (array $v, string $cols): array => Supabase::insert('products', [$v], Session::token(), $cols))[0] ?? [];
        Audit::record('create', 'products', (int) ($saved['id'] ?? 0), ['name' => $row['name']]);
        Http::json($saved, 201);
    });
    $r->patch('products/{id}', function (array $params) use ($productBody, $productAllowed, $productCols, $saveProduct): void {
        Guard::need('master.edit');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Product');
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        unset($body['expected_updated_at']);
        V::only($body, $productAllowed);
        $set = $productBody($body, false);
        if ($set === []) { throw new InvalidArgumentException('Nothing to update'); }
        $saved = $saveProduct($set, $productCols, static fn (array $v, string $cols): array =>
            Supabase::updateLocked('products', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], $expected, $v, Session::token(), $cols));
        Audit::record('update', 'products', $id, $set);
        Http::json($saved);
    });
    $r->delete('products/{id}', function (array $params): void {
        Guard::need('master.delete');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Product');
        Supabase::rpc('delete_master', ['p_company' => $company, 'p_kind' => 'product', 'p_id' => $id], Session::token());
        Audit::record('delete', 'products', $id);
        Http::noContent();
    });

    // ── Price matrix (cost side: admin/manager only, by RLS and by Guard) ───
    // part_code: until its SQL is applied the read is sent once more without it.
    $r->get('prices', function (array $params): void {
        Guard::requireCost();
        $filters = ['company_id' => 'eq.' . Guard::companyId(), 'order' => 'product_id.asc,brand_id.asc'];
        $read = static fn (string $cols): array => Supabase::selectAll('prices', $filters + ['select' => $cols], Session::token());
        try {
            Http::json($read('brand_id,product_id,unit_cost,updated_at,part_code'));
        } catch (DatabaseError $e) {
            if (!Supabase::isMissing($e, 'part_code')) { throw $e; }
            Http::json($read('brand_id,product_id,unit_cost,updated_at'));
        }
    });

    // ── Model-wise prices (migration 20261208100000): the further part codes of a brand x product, cost side ───
    // GET price-models: active only. While the SQL is not applied it answers an ERROR, never an empty list: the screen then hides the feature.
    $r->get('price-models', function (array $params): void {
        Guard::requireCost();
        try {
            Http::json(Supabase::selectAll('price_models', [
                'company_id' => 'eq.' . Guard::companyId(), 'is_active' => 'eq.true', 'select' => 'brand_id,product_id,part_code,unit_cost', 'order' => 'id.asc',
            ], Session::token()));
        } catch (DatabaseError $e) {
            if (!Supabase::isMissing($e, 'price_models')) { throw $e; }
            throw new InvalidArgumentException('Model-wise prices cannot be used yet: the database update for them has not been applied. Ask an administrator.');
        }
    });

    // PUT products/{id}/price-rows {rows:[{brand_id, part_code, unit_cost|null}]} in screen order. Per brand the first row is the main
    // price, the rest are models; the rules are in rpc save_product_rows (one transaction). audit: db (prices, price_models triggers) + api
    $r->put('products/{id}/price-rows', function (array $params): void {
        Guard::requireCost();
        Guard::need('price.edit');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Product');
        $body = Http::body();
        V::only($body, ['rows']);
        $rows = V::priceRows($body['rows'] ?? null);
        try {
            $done = Supabase::rpcJson('save_product_rows', ['p_company' => $company, 'p_product' => $id, 'p_rows' => $rows], Session::token());
        } catch (DatabaseError $e) {
            if (!in_array($e->sqlstate, ['PGRST202', '42883'], true) || !str_contains($e->dbMessage, 'save_product_rows')) { throw $e; }
            throw new InvalidArgumentException('Model-wise prices cannot be saved yet: the database update for them has not been applied. Nothing was saved. Ask an administrator.');
        }
        $out = ['saved' => (int) ($done['saved'] ?? 0), 'cleared' => (int) ($done['cleared'] ?? 0), 'models' => (int) ($done['models'] ?? 0)];
        Audit::record('update_prices', 'products', $id, $out);
        Http::json($out);
    });

    // Sell rates for everyone (no cost): {brand_id, product_id, sell_rate}; ?pricelist_id= applies that pricelist first.
    $r->get('sell-prices', function (array $params): void {
        Guard::signedIn();
        $args = ['p_company' => (string) Guard::companyId(), 'order' => 'brand_id.asc,product_id.asc'];
        if (Http::query('pricelist_id') !== null) {
            $args['p_pricelist'] = (string) V::id(Http::query('pricelist_id'), 'Pricelist');
        }
        Http::json(Supabase::selectManyAll(['rows' => ['rpc/sell_prices', $args]], Session::token())['rows']);
    });

    // PUT prices {cells:[{brand_id, product_id, unit_cost|null}]}  null clears the price. audit: db (prices trigger) + api
    $r->put('prices', function (array $params): void {
        Guard::requireCost();
        Guard::need('price.edit');
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['cells']);
        [$set, $clear] = V::priceCells($body['cells'] ?? null);
        // One database transaction (rpc save_price_cells, matrix = no pricelist): all cells or none.
        $cells = array_merge($set, array_map(static fn (array $bp): array => ['brand_id' => $bp[0], 'product_id' => $bp[1], 'unit_cost' => null], $clear));
        $done = Supabase::rpcJson('save_price_cells', ['p_company' => $company, 'p_pricelist' => null, 'p_cells' => $cells], Session::token());
        Audit::record('update_prices', 'prices', '', ['set' => count($set), 'cleared' => count($clear)]);
        Http::json(['saved' => (int) ($done['saved'] ?? 0), 'cleared' => (int) ($done['cleared'] ?? 0)]);
    });

    // ── GET price-history ─ admin/manager (cost side), by RLS and by Guard. audit: none (read) ───
    // ?from=&to= (changed_on, inclusive) &product_id= &brand_id= &limit= (500, at most 2000). Newest first. Rows are written by a database trigger only.
    $r->get('price-history', function (array $params): void {
        Guard::requireCost();
        $filters = [
            'company_id' => 'eq.' . Guard::companyId(),
            'select' => 'id,brand_id,product_id,brand_name,product_name,unit,old_cost,new_cost,changed_at,changed_on,changed_by_name',
            'order' => 'changed_on.desc,changed_at.desc,id.desc',
        ];
        $days = [];
        $from = Http::query('from') === null ? null : V::date(Http::query('from'), 'From');
        $to   = Http::query('to') === null ? null : V::date(Http::query('to'), 'To');
        if ($from !== null) { $days[] = 'changed_on.gte.' . $from; }
        if ($to !== null)   { $days[] = 'changed_on.lte.' . $to; }
        if ($days !== [])   { $filters['and'] = '(' . implode(',', $days) . ')'; }
        if (Http::query('product_id') !== null) { $filters['product_id'] = 'eq.' . V::id(Http::query('product_id'), 'Product'); }
        if (Http::query('brand_id') !== null)   { $filters['brand_id'] = 'eq.' . V::id(Http::query('brand_id'), 'Brand'); }
        $limit = Http::query('limit') === null ? 500 : V::int(Http::query('limit'), 1, 2000, 'limit');

        // One row more than asked for tells whether there is more; the database answers at most one page at a time.
        $rows = [];
        try {
            do {
                $size = min(Config::pageSize(), $limit + 1 - count($rows));
                $page = Supabase::select('price_history', $filters + ['limit' => (string) $size, 'offset' => (string) count($rows)], Session::token());
                array_push($rows, ...$page);
            } while (count($page) === $size && count($rows) <= $limit);
        } catch (DatabaseError $e) {
            if (!Supabase::isMissing($e, 'price_history')) { throw $e; }
            Http::json(['history' => [], 'has_more' => false, 'setup_needed' => true]);      // the SQL is not applied yet
        }
        Http::json(['history' => array_slice($rows, 0, $limit), 'has_more' => count($rows) > $limit]);
    });

    // ── BOM templates ────────────────────────────────────────────────────────
    $loadTemplates = static function (int $company, ?int $only): array {
        $f = ['company_id' => 'eq.' . $company];
        $tf = $f + ['select' => 'id,code,name,group_id,specs,tags,is_active,updated_at,attrs', 'order' => 'name.asc,id.asc'];
        $itf = $f + ['select' => 'id,template_id,line_no,product_id,brand_id,qty,note,variant', 'order' => 'template_id.asc,line_no.asc,id.asc'];
        if ($only !== null) { $tf['id'] = 'eq.' . $only; $itf['template_id'] = 'eq.' . $only; }
        $reads = ['t' => ['bom_templates', $tf], 'i' => ['bom_template_items', $itf]];
        if (Guard::canSeeCost()) {
            $cf = $f + ['select' => 'item_id,rate_override,fixed_rate,markup_pct', 'order' => 'item_id.asc'];
            $reads['c'] = ['bom_template_item_costs', $cf];
        }
        try {
            $got = Supabase::selectManyAll($reads, Session::token());
        } catch (DatabaseError $e) {
            if (!Supabase::isMissing($e, 'attrs')) { throw $e; }      // its SQL is not applied yet: no `attrs` key in the answer
            $reads['t'][1]['select'] = 'id,code,name,group_id,specs,tags,is_active,updated_at';
            $got = Supabase::selectManyAll($reads, Session::token());
        }
        $over = [];
        foreach ($got['c'] ?? [] as $c) { $over[(int) $c['item_id']] = ['rate_override' => $c['rate_override'], 'fixed_rate' => $c['fixed_rate'] ?? false, 'markup_pct' => $c['markup_pct'] ?? null]; }
        $byT = [];
        foreach ($got['i'] as $i) { $byT[(int) $i['template_id']][] = $i; }
        return array_map(static function (array $t) use ($byT, $over): array {
            $t['items'] = array_map(static function (array $i) use ($over): array {
                if (isset($over[(int) $i['id']])) { $i += $over[(int) $i['id']]; }     // rate_override, fixed_rate, markup_pct: only ever non-empty for cost roles
                return $i;
            }, $byT[(int) $t['id']] ?? []);
            if (array_key_exists('attrs', $t)) { $t['attrs'] = (object) ($t['attrs'] ?? []); }      // {} stays an object in JSON
            return $t;
        }, $got['t']);
    };

    $r->get('bom-templates', function (array $params) use ($loadTemplates): void {
        Guard::signedIn();
        Http::json($loadTemplates(Guard::companyId(), null));
    });
    $r->get('bom-templates/{id}', function (array $params) use ($loadTemplates): void {
        Guard::signedIn();
        $one = $loadTemplates(Guard::companyId(), V::pathId($params, 'id', 'Template'))[0] ?? null;
        $one === null ? Http::fail(404, 'No such template') : Http::json($one);
    });

    // ── BOM technical fields (migration 20261217100000, docs/BOM_ATTRS_CONTRACT.md) ──
    // Generic: the field list is the company's own (spec-fields below), so only the shape and the sizes are checked
    // (docs/SPEC_MASTER_CONTRACT.md): at most 60 keys, each text at most 80 characters, 4000 bytes as the database keeps it.
    $attrs = static function (mixed $v): array {
        if (!is_array($v) || ($v !== [] && array_is_list($v))) {
            throw new InvalidArgumentException('Technical fields must be an object');
        }
        if (count($v) > 60) {
            throw new InvalidArgumentException('Too many technical fields (60 at most).');
        }
        $out = [];
        $bytes = 2;
        foreach ($v as $key => $value) {
            $key = (string) $key;
            if (preg_match('/^[a-z0-9_]{1,30}\z/', $key) !== 1 || !is_string($value) || !mb_check_encoding($value, 'UTF-8')) {
                throw new InvalidArgumentException('Not a valid technical field: ' . mb_substr(preg_replace('/[^A-Za-z0-9_.-]/', '', $key) ?? '', 0, 30));
            }
            $out[$key] = V::name($value, 'Technical field ' . $key, 80);
            $bytes += strlen($key) + strlen((string) json_encode($out[$key], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) + 6;      // "key": value,
        }
        if ($bytes > 4000) {
            throw new InvalidArgumentException('The technical details are too long together. Shorten the text fields.');
        }
        return $out;
    };
    // Until the SQL is applied save_bom_template() would drop the fields without a word: refuse filled ones instead.
    $attrsReady = static function (int $company, array $header): void {
        if ((array) ($header['attrs'] ?? []) === []) { return; }
        try {
            Supabase::select('bom_templates', ['company_id' => 'eq.' . $company, 'select' => 'attrs', 'limit' => '1'], Session::token());
        } catch (DatabaseError $e) {
            if (!Supabase::isMissing($e, 'attrs')) { throw $e; }
            throw new InvalidArgumentException('Technical fields are not available yet: the database update for them has not been applied. Ask an administrator.');
        }
    };

    $shape = static function (array $body) use ($attrs): array {
        V::only($body, ['expected_updated_at', 'code', 'name', 'group_id', 'specs', 'tags', 'is_active', 'items', 'attrs']);
        $tags = $body['tags'] ?? [];
        if (!is_array($tags) || !array_is_list($tags) || count($tags) > 20) {
            throw new InvalidArgumentException('Tags must be a list of at most 20');
        }
        $header = [
            'code'      => ($body['code'] ?? null) === null || $body['code'] === '' ? '' : V::name($body['code'], 'Code', 60),
            'name'      => V::name($body['name'] ?? null, 'Template name', 160),
            'group_id'  => V::idOrNull($body['group_id'] ?? null, 'Group'),
            'specs'     => V::name($body['specs'] ?? '', 'Specs', 300, false),
            'tags'      => array_map(static fn ($t) => V::name($t, 'Tag', 40), $tags),
            'is_active' => array_key_exists('is_active', $body) ? V::bool($body['is_active'], 'Active') : true,
        ];
        if (array_key_exists('attrs', $body)) { $header['attrs'] = (object) $attrs($body['attrs']); }      // absent: unchanged
        $items = $body['items'] ?? null;
        if (!is_array($items) || !array_is_list($items) || count($items) > 500) {
            throw new InvalidArgumentException('A template needs a list of at most 500 lines');
        }
        $clean = [];
        foreach ($items as $i) {
            if (!is_array($i)) { throw new InvalidArgumentException('Each template line must be an object'); }
            V::only($i, ['id', 'product_id', 'brand_id', 'qty', 'note', 'variant', 'rate_override', 'fixed_rate', 'markup_pct']);
            $line = ['product_id' => V::id($i['product_id'] ?? null, 'Product'), 'brand_id' => V::id($i['brand_id'] ?? null, 'Brand'),
                     'qty' => V::qty($i['qty'] ?? null, 'Quantity'), 'note' => V::name($i['note'] ?? '', 'Note', 300, false),
                     'variant' => V::name($i['variant'] ?? '', 'Variant', 80, false),
                     'rate_override' => null, 'fixed_rate' => false, 'markup_pct' => null];
            if (($i['rate_override'] ?? null) !== null) {
                Guard::requireCost();
                $line['rate_override'] = V::money($i['rate_override'], 'Cost price');
            }
            if (array_key_exists('fixed_rate', $i)) {
                $line['fixed_rate'] = V::bool($i['fixed_rate'], 'Fixed rate');
                if ($line['fixed_rate'] && $line['rate_override'] === null) { throw new InvalidArgumentException('A fixed rate needs a cost price.'); }
            }
            if (($i['markup_pct'] ?? null) !== null) {
                Guard::requireCost();
                $line['markup_pct'] = V::percent($i['markup_pct'], 'Markup', 1000.0);
            }
            $clean[] = $line;
        }
        return [$header, $clean];
    };

    // POST bom-templates / PUT bom-templates/{id} {expected_updated_at, name, ..., items:[...]}. audit: db (header) + api
    $r->post('bom-templates', function (array $params) use ($shape, $attrsReady): void {
        Guard::need('bom.edit');
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        if (array_key_exists('expected_updated_at', $body)) { throw new InvalidArgumentException('Not allowed here: expected_updated_at'); }
        [$header, $items] = $shape($body);
        $attrsReady($company, $header);
        $saved = Supabase::rpcJson('save_bom_template', ['p_company' => $company, 'p_id' => null, 'p_expected' => null,
            'p_header' => $header, 'p_items' => $items], Session::token());
        Audit::record('create', 'bom_templates', (int) ($saved['id'] ?? 0), ['name' => $header['name'], 'lines' => count($items)]);
        Http::json($saved, 201);
    });
    $r->put('bom-templates/{id}', function (array $params) use ($shape, $attrsReady): void {
        Guard::need('bom.edit');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Template');
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        [$header, $items] = $shape($body);
        $attrsReady($company, $header);
        $saved = Supabase::rpcJson('save_bom_template', ['p_company' => $company, 'p_id' => $id, 'p_expected' => $expected,
            'p_header' => $header, 'p_items' => $items], Session::token());
        Audit::record('update', 'bom_templates', $id, ['name' => $header['name'], 'lines' => count($items)]);
        Http::json($saved);
    });
    // A template is only a starting point (quotes keep their own copy), so it may be deleted; deactivate is the softer way.
    // several templates may share one picture object (the same image set on many at once): delete it only when the last one lets go
    $coverRemove = static function (?string $path, int $company): void {
        if ($path === null || $path === '') { return; }
        try {
            if (Supabase::select('bom_templates', ['company_id' => 'eq.' . $company, 'image_path' => 'eq.' . $path, 'select' => 'id', 'limit' => '1'], Session::token()) !== []) { return; }
            Files::remove($path, Session::token(), $company);
        } catch (Throwable) { /* an orphan object is harmless */ }
    };

    $r->delete('bom-templates/{id}', function (array $params) use ($coverRemove): void {
        Guard::need('bom.edit');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Template');
        $gone = Supabase::delete('bom_templates', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], Session::token());
        if ($gone === []) {
            Http::fail(404, 'No such template');
        }
        $cover = $gone[0]['image_path'] ?? null;      // no such key while the image SQL is not applied
        $coverRemove(is_string($cover) ? $cover : null, $company);
        Audit::record('delete', 'bom_templates', $id);
        Http::noContent();
    });

    // ── BOM cover image (migration 20261216100000): exactly ONE picture per template ────────────────────
    // A private object <company>/bom/<uuid>.webp|jpg, streamed by this API like the logo. Every signed-in member of the company
    // sees it; who edits templates sets and removes it. The browser gets only an id and a version, never the path.
    // While the SQL is not applied the routes answer an ERROR, so the screens hide the field.
    $coverMissing = static function (DatabaseError $e): never {
        if (!Supabase::isMissing($e, 'image_path')) { throw $e; }
        throw new InvalidArgumentException('Cover images are not available yet: the database update for them has not been applied. Ask an administrator.');
    };
    $coverVersion = static fn (string $path): string => substr(pathinfo($path, PATHINFO_FILENAME), -12);
    $coverPath = static function (int $company, int $id) use ($coverMissing): ?string {
        try {
            $row = Supabase::select('bom_templates', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company, 'select' => 'id,image_path'], Session::token())[0] ?? null;
        } catch (DatabaseError $e) {
            $coverMissing($e);
        }
        if ($row === null) {
            Http::fail(404, 'No such template');
        }
        $path = $row['image_path'] ?? null;
        return is_string($path) && $path !== '' ? $path : null;
    };
    $r->get('bom-images', function (array $params) use ($coverMissing, $coverVersion): void {
        Guard::signedIn();
        try {
            $rows = Supabase::selectAll('bom_templates', ['company_id' => 'eq.' . Guard::companyId(), 'image_path' => 'not.is.null', 'select' => 'id,image_path', 'order' => 'id.asc'], Session::token());
        } catch (DatabaseError $e) {
            $coverMissing($e);
        }
        $out = [];
        foreach ($rows as $row) {
            if (is_string($row['image_path'] ?? null)) { $out[] = ['id' => (int) $row['id'], 'v' => $coverVersion($row['image_path'])]; }
        }
        Http::json($out);
    });

    $r->get('bom-templates/{id}/image', function (array $params) use ($coverPath): void {
        Guard::signedIn();
        $company = Guard::imageCompanyId();
        $path = $coverPath($company, V::pathId($params, 'id', 'Template'));
        if ($path === null) {
            Http::fail(404, 'No image');
        }
        Files::stream($path, Session::token(), 'private, max-age=86400', 'cover', $company);      // the URL carries the version
    });

    // POST multipart: file (or from = a template whose picture to share), expected_updated_at. audit: db (template row) + api 'upload_bom_image'
    $r->post('bom-templates/{id}/image', function (array $params) use ($coverPath, $coverRemove, $coverVersion): void {
        Guard::need('bom.edit');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Template');
        $expected = V::stamp($_POST['expected_updated_at'] ?? null);
        $token = Session::token();
        $old = $coverPath($company, $id);
        $file = null;
        if (isset($_POST['from'])) {      // the picture another template of this company already has: no second copy is stored
            $path = $coverPath($company, V::pathId(['from' => $_POST['from']], 'from', 'Template'));
            if ($path === null) {
                Http::fail(404, 'No image');
            }
        } else {
            $file = Files::checkUpload($_FILES['file'] ?? null, ['image/webp' => 'webp', 'image/jpeg' => 'jpg'], Files::COVER_MAX_BYTES, true);
            Files::checkCoverSide($file['bytes']);
            $path = $company . '/bom/' . Files::uuid() . '.' . $file['ext'];
            Files::put($path, $file['bytes'], $file['mime'], $token, $company);
        }
        try {
            $saved = Supabase::updateLocked('bom_templates', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], $expected, ['image_path' => $path], $token, 'id,updated_at');
        } catch (Throwable $e) {
            if ($file !== null) { $coverRemove($path, $company); }      // do not leave an orphan
            throw $e;
        }
        if ($old !== $path) { $coverRemove($old, $company); }
        Audit::record('upload_bom_image', 'bom_templates', $id, $file === null ? ['shared' => true] : ['bytes' => $file['size'], 'mime' => $file['mime']]);
        Http::json(['id' => $id, 'v' => $coverVersion($path), 'updated_at' => $saved['updated_at'] ?? null], 201);
    });

    $r->delete('bom-templates/{id}/image', function (array $params) use ($coverPath, $coverRemove): void {
        Guard::need('bom.edit');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Template');
        $body = Http::body();
        V::only($body, ['expected_updated_at']);
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        $old = $coverPath($company, $id);
        $saved = Supabase::updateLocked('bom_templates', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], $expected, ['image_path' => null], Session::token(), 'id,updated_at');
        $coverRemove($old, $company);
        Audit::record('remove_bom_image', 'bom_templates', $id);
        Http::json(['id' => $id, 'updated_at' => $saved['updated_at'] ?? null]);
    });

    // ── Kits (migration 20261209100000): a named list of BOM templates with a quantity each ──────────────
    // Readable by every signed-in member (a kit holds ids and quantities, no cost), written like bom-templates (admin / manager).
    // Nothing is deleted: "remove" = PUT is_active=false. The rules (name unique among active kits, templates of the same company,
    // the lock) are in rpc save_kit. While the SQL is not applied the routes answer an ERROR, never an empty list.
    $kitCols = 'id,name,items,is_active,updated_at';
    $kitsMissing = static function (DatabaseError $e, string $what): void {
        $gone = Supabase::isMissing($e, 'kits')
            || (in_array($e->sqlstate, ['PGRST202', '42883'], true) && str_contains($e->dbMessage, 'save_kit'));
        if (!$gone) { throw $e; }
        throw new InvalidArgumentException('Kits cannot be ' . $what . ' yet: the database update for them has not been applied. Nothing was saved. Ask an administrator.');
    };
    $r->get('kits', function (array $params) use ($kitCols, $kitsMissing): void {
        Guard::signedIn();
        try {
            Http::json(Supabase::selectAll('kits', ['company_id' => 'eq.' . Guard::companyId(), 'select' => $kitCols, 'order' => 'name.asc,id.asc'], Session::token()));
        } catch (DatabaseError $e) { $kitsMissing($e, 'used'); }
    });
    $r->get('kits/{id}', function (array $params) use ($kitCols, $kitsMissing): void {
        Guard::signedIn();
        $id = V::pathId($params, 'id', 'Kit');
        try {
            $one = Supabase::selectAll('kits', ['company_id' => 'eq.' . Guard::companyId(), 'id' => 'eq.' . $id, 'select' => $kitCols], Session::token())[0] ?? null;
        } catch (DatabaseError $e) { $kitsMissing($e, 'used'); }
        $one === null ? Http::fail(404, 'No such kit') : Http::json($one);
    });

    $kitShape = static function (array $body): array {
        V::only($body, ['expected_updated_at', 'name', 'items', 'is_active']);
        $items = $body['items'] ?? null;
        if (!is_array($items) || !array_is_list($items) || count($items) < 1 || count($items) > 30) {
            throw new InvalidArgumentException('A kit needs a list of 1 to 30 templates');
        }
        $lines = [];
        foreach ($items as $i) {
            if (!is_array($i) || array_is_list($i) && $i !== []) { throw new InvalidArgumentException('Each kit line must be an object with a template and a quantity'); }
            V::only($i, ['template_id', 'qty']);
            $lines[] = ['template_id' => V::id($i['template_id'] ?? null, 'Template'), 'qty' => V::int($i['qty'] ?? null, 1, 1000, 'Quantity')];
        }
        return [V::name($body['name'] ?? null, 'Kit name', 80), $lines];
    };
    $kitAnswer = static function (array $saved): array {
        return ['id' => (int) $saved['id'], 'name' => (string) $saved['name'], 'items' => array_values((array) $saved['items']),
                'is_active' => (bool) $saved['is_active'], 'updated_at' => (string) $saved['updated_at']];
    };

    // POST kits {name, items:[{template_id, qty}]} -> 201 the kit. audit: db (kits trigger) + api
    $r->post('kits', function (array $params) use ($kitShape, $kitAnswer, $kitsMissing): void {
        Guard::need('kit.edit');
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        if (array_key_exists('expected_updated_at', $body)) { throw new InvalidArgumentException('Not allowed here: expected_updated_at'); }
        [$name, $lines] = $kitShape($body);
        $active = array_key_exists('is_active', $body) ? V::bool($body['is_active'], 'Active') : true;
        try {
            $saved = Supabase::rpcJson('save_kit', ['p_company' => $company, 'p_id' => null, 'p_expected' => null, 'p_name' => $name, 'p_items' => $lines, 'p_active' => $active], Session::token());
        } catch (DatabaseError $e) { $kitsMissing($e, 'saved'); }
        Audit::record('create', 'kits', (int) ($saved['id'] ?? 0), ['name' => $name, 'lines' => count($lines)]);
        Http::json($kitAnswer($saved), 201);
    });
    // PUT kits/{id} {expected_updated_at, name, items, is_active} -> the kit; 409 when someone saved first
    $r->put('kits/{id}', function (array $params) use ($kitShape, $kitAnswer, $kitsMissing): void {
        Guard::need('kit.edit');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Kit');
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        [$name, $lines] = $kitShape($body);
        $active = V::bool($body['is_active'] ?? null, 'Active');
        try {
            $saved = Supabase::rpcJson('save_kit', ['p_company' => $company, 'p_id' => $id, 'p_expected' => $expected, 'p_name' => $name, 'p_items' => $lines, 'p_active' => $active], Session::token());
        } catch (DatabaseError $e) {
            $kitsMissing($e, 'saved');
        } catch (ConflictError $e) {
            throw str_starts_with($e->getMessage(), 'Someone else changed') ? new ConflictError($e->getMessage(), 'stale') : $e;
        }
        Audit::record('update', 'kits', $id, ['name' => $name, 'lines' => count($lines), 'is_active' => $active]);
        Http::json($kitAnswer($saved));
    });
    // ── BOM specification fields (migration 20261217170000, docs/SPEC_MASTER_CONTRACT.md) ──
    // One row per company holding the whole list. Nothing is deleted: a field is hidden with active:false.
    // Until the SQL is applied GET says so (the app uses its defaults, read only) and PUT is refused.
    $specClean = static function (mixed $v): array {
        if (!is_array($v) || !array_is_list($v) || $v === [] || count($v) > 100) {
            throw new InvalidArgumentException('Specifications must be a list of 1 to 100 fields.');
        }
        $isKey = static fn (mixed $k): bool => is_string($k) && preg_match('/^[a-z0-9_]{1,30}\z/', $k) === 1;
        $texts = static function (mixed $list, string $label, int $max, int $count): array {
            if (!is_array($list) || !array_is_list($list) || count($list) > $count) {
                throw new InvalidArgumentException("{$label} must be a list of at most {$count}.");
            }
            $out = array_map(static fn ($x) => V::name($x, $label, $max), $list);
            if (count(array_unique($out)) !== count($out)) { throw new InvalidArgumentException("{$label}: the same text is there twice."); }
            return $out;
        };
        $out = [];
        $by = [];
        foreach ($v as $f) {
            if (!is_array($f) || array_is_list($f)) { throw new InvalidArgumentException('Each specification must be an object.'); }
            V::only($f, ['key', 'label', 'type', 'unit', 'options', 'applies', 'section', 'when', 'important', 'filter', 'print', 'active']);
            $key = $f['key'] ?? null;
            if (!$isKey($key) || array_key_exists($key, $by)) { throw new InvalidArgumentException('Each specification needs its own key (small letters, digits and _).'); }
            $label = V::name($f['label'] ?? null, 'Name', 60);
            $type = $f['type'] ?? null;
            if (!in_array($type, ['number', 'choice', 'multi', 'tick', 'text'], true)) { throw new InvalidArgumentException("{$label}: unknown type."); }
            $section = $f['section'] ?? null;
            // the last three are the names of the first list: a page opened before the update may still send them
            if (!in_array($section, ['General', 'Input', 'Input protection', 'Output', 'Output protection', 'Earthing and wiring', 'Metering and monitoring', 'Enclosure', 'Quality and compliance',
                'Protection', 'SPD', 'Other'], true)) { throw new InvalidArgumentException("{$label}: unknown section."); }
            $options = $texts($f['options'] ?? [], 'Option', 80, 60);
            $listed = $type === 'choice' || $type === 'multi';
            if ($listed && $options === []) { throw new InvalidArgumentException("{$label}: add at least one option."); }
            if ($type === 'tick' && $options !== []) { throw new InvalidArgumentException("{$label}: a tick box has no options."); }
            if ($type === 'multi' && (str_contains(implode('', $options), ',') || mb_strlen(implode(', ', $options)) > 80)) {
                throw new InvalidArgumentException("{$label}: multiple choice options cannot contain a comma and together can have 80 characters at most.");
            }
            $applies = $texts($f['applies'] ?? null, 'Box type', 120, 40);
            if ($applies === []) { throw new InvalidArgumentException("{$label}: choose at least one box type."); }
            $when = $f['when'] ?? null;
            if ($when !== null) {
                if (!is_array($when) || array_is_list($when)) { throw new InvalidArgumentException("{$label}: the show-when rule is not valid."); }
                V::only($when, ['key', 'in']);
                $in = $texts($when['in'] ?? null, 'Show-when value', 80, 60);
                if (!$isKey($when['key'] ?? null) || $in === []) { throw new InvalidArgumentException("{$label}: the show-when rule needs a field and a value."); }
                $when = ['key' => $when['key'], 'in' => $in];
            }
            $by[$key] = $when;
            $out[] = ['key' => $key, 'label' => $label, 'type' => $type, 'unit' => V::name($f['unit'] ?? '', 'Unit', 12, false), 'options' => $options,
                'applies' => $applies, 'section' => $section, 'when' => $when,
                'important' => V::bool($f['important'] ?? false, 'Important'), 'filter' => V::bool($f['filter'] ?? false, 'Filter'),
                'print' => V::bool($f['print'] ?? false, 'Print'), 'active' => V::bool($f['active'] ?? true, 'Active')];
        }
        // a show-when rule points at another field of the list and never back at itself
        foreach ($by as $key => $when) {
            for ($n = 0; $when !== null; $n++) {
                if (!array_key_exists($when['key'], $by) || $n >= count($by) || $when['key'] === (string) $key) {
                    throw new InvalidArgumentException('A show-when rule must point at another field of the list, without going in a circle.');
                }
                $when = $by[$when['key']];
            }
        }
        if (strlen((string) json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) > 50000) {
            throw new InvalidArgumentException('The specification list is too large. Shorten the names and options.');
        }
        return $out;
    };
    $specRow = static function (int $company): ?array {
        return Supabase::select('spec_config', ['company_id' => 'eq.' . $company, 'select' => 'fields,updated_at', 'limit' => '1'], Session::token())[0] ?? null;
    };

    $r->get('spec-fields', function (array $params) use ($specRow): void {
        Guard::signedIn();
        try {
            $row = $specRow(Guard::companyId());
        } catch (DatabaseError $e) {
            if (!Supabase::isMissing($e, 'spec_config')) { throw $e; }
            Http::json(['available' => false, 'fields' => null, 'updated_at' => null]);
        }
        Http::json(['available' => true, 'fields' => $row['fields'] ?? null, 'updated_at' => $row['updated_at'] ?? null]);
    });

    // PUT spec-fields {fields:[...], expected_updated_at (absent for the first save)}. audit: db + api
    $r->put('spec-fields', function (array $params) use ($specClean, $specRow): void {
        Guard::need('master.edit');
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['fields', 'expected_updated_at']);
        $expected = ($body['expected_updated_at'] ?? null) === null ? null : V::stamp($body['expected_updated_at']);
        $fields = $specClean($body['fields'] ?? null);
        $stale = 'Someone else changed this while you were editing it. Reload it and try again.';
        try {
            $row = $specRow($company);
        } catch (DatabaseError $e) {
            if (!Supabase::isMissing($e, 'spec_config')) { throw $e; }
            throw new InvalidArgumentException('Specifications cannot be changed yet: the database update for them has not been applied. Nothing was saved. Ask an administrator.');
        }
        if ($row === null) {
            if ($expected !== null) { throw new ConflictError($stale, 'stale'); }
            try {
                $saved = Supabase::insert('spec_config', [['company_id' => $company, 'fields' => $fields]], Session::token(), 'fields,updated_at')[0] ?? [];
            } catch (ConflictError) {
                throw new ConflictError($stale, 'stale');      // somebody else made the first save
            }
        } else {
            if ($expected === null) { throw new ConflictError($stale, 'stale'); }
            $missing = array_diff(array_column((array) $row['fields'], 'key'), array_column($fields, 'key'));
            if ($missing !== [] && Supabase::sameInstant((string) $row['updated_at'], $expected)) {
                throw new InvalidArgumentException('A specification cannot be removed. Hide it instead.');
            }
            $saved = Supabase::updateLocked('spec_config', ['company_id' => 'eq.' . $company], $expected, ['fields' => $fields], Session::token(), 'fields,updated_at');
        }
        Audit::record('update', 'spec_config', $company, ['fields' => count($fields)]);
        Http::json(['available' => true, 'fields' => $saved['fields'] ?? $fields, 'updated_at' => $saved['updated_at'] ?? null]);
    });
};
