<?php
declare(strict_types=1);

// DRAFT (Phase 3). Not deployed, not executed. Route file: public/api/lib/routes/estimator_masters.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Masters: units, product categories, BOM groups, brands, products, the price
 * matrix and BOM templates (docs/phase3/DESIGN.md E4, E7, E10).
 *
 * Read: any member (cost-side data only for admin/manager, by RLS).
 * Write: manager/admin of an ACTIVE company (Guard::requireManage + requireWritableCompany).
 * Update: optimistic lock -- the body carries `expected_updated_at`, the row
 * is changed only if its updated_at still equals it (Supabase::updateLocked ->
 * 409 "someone else changed this" otherwise).
 * Delete: only an unused record, via rpc delete_master (409 "deactivate it
 * instead" when a quote or template line uses it). Prices of a deleted brand
 * or product go with it, and only those (AUDIT D5, the prefix-delete bug).
 * The prototype's string ids (thelex, dc_spd ...) survive as `code`.
 */

return function (Router $r): void {

    // ── The three simple lists: units, product-categories, bom-groups ───────
    $lists = [
        'units'              => ['table' => 'units',              'kind' => 'unit',      'label' => 'Unit',          'max' => 20],
        'product-categories' => ['table' => 'product_categories', 'kind' => 'category',  'label' => 'Category',      'max' => 80],
        'bom-groups'         => ['table' => 'bom_groups',         'kind' => 'bom_group', 'label' => 'BOM group',     'max' => 80],
    ];
    foreach ($lists as $path => $def) {
        $r->get($path, function (array $params) use ($def): void {
            Guard::signedIn();
            Http::json(Supabase::select($def['table'], [
                'company_id' => 'eq.' . Guard::companyId(), 'select' => 'id,name,sort_order,updated_at', 'order' => 'sort_order.asc,name.asc',
            ], Session::token()));
        });
        $r->post($path, function (array $params) use ($def): void {                         // audit: none (list rows are low value; brands/products are audited)
            Guard::requireManage();
            $company = Guard::requireWritableCompany();
            $body = Http::body();
            V::only($body, ['name', 'sort_order']);
            $row = ['company_id' => $company, 'name' => V::name($body['name'] ?? null, $def['label'], $def['max']),
                    'sort_order' => V::int($body['sort_order'] ?? 0, 0, 9999, 'Order')];
            Http::json(Supabase::insert($def['table'], [$row], Session::token())[0] ?? [], 201);
        });
        $r->patch($path . '/{id}', function (array $params) use ($def): void {
            Guard::requireManage();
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
            Http::json(Supabase::updateLocked($def['table'], ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], $expected, $set, Session::token()));
        });
        $r->delete($path . '/{id}', function (array $params) use ($def): void {
            Guard::requireManage();
            $company = Guard::requireWritableCompany();
            $id = V::pathId($params, 'id', $def['label']);
            Supabase::rpc('delete_master', ['p_company' => $company, 'p_kind' => $def['kind'], 'p_id' => $id], Session::token());
            Audit::record('delete', $def['table'], $id);
            Http::noContent();
        });
    }

    // ── Brands ───────────────────────────────────────────────────────────────
    $brandCols = 'id,code,name,category,note,is_active,sort_order,updated_at';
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
        Http::json(Supabase::select('brands', ['company_id' => 'eq.' . Guard::companyId(), 'select' => $brandCols, 'order' => 'sort_order.asc,name.asc'], Session::token()));
    });
    $r->post('brands', function (array $params) use ($brandCols, $brandBody): void {          // audit: db
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['code', 'name', 'category', 'note', 'is_active', 'sort_order']);
        $row = ['company_id' => $company] + $brandBody($body, true);
        Http::json(Supabase::insert('brands', [$row], Session::token(), $brandCols)[0] ?? [], 201);
    });
    $r->patch('brands/{id}', function (array $params) use ($brandBody): void {                // audit: db
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Brand');
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        unset($body['expected_updated_at']);
        V::only($body, ['code', 'name', 'category', 'note', 'is_active', 'sort_order']);
        $set = $brandBody($body, false);
        if ($set === []) { throw new InvalidArgumentException('Nothing to update'); }
        Http::json(Supabase::updateLocked('brands', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], $expected, $set, Session::token()));
    });
    $r->delete('brands/{id}', function (array $params): void {                                // audit: api (the delete helper removes price rows too)
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Brand');
        Supabase::rpc('delete_master', ['p_company' => $company, 'p_kind' => 'brand', 'p_id' => $id], Session::token());
        Audit::record('delete', 'brands', $id);
        Http::noContent();
    });

    // ── Products ─────────────────────────────────────────────────────────────
    $productCols = 'id,code,name,category_id,spec,size,unit_id,is_active,sort_order,updated_at';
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
        return $set;
    };
    $r->get('products', function (array $params) use ($productCols): void {
        Guard::signedIn();
        Http::json(Supabase::select('products', ['company_id' => 'eq.' . Guard::companyId(), 'select' => $productCols, 'order' => 'sort_order.asc,name.asc'], Session::token()));
    });
    $r->post('products', function (array $params) use ($productCols, $productBody): void {    // audit: db
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['code', 'name', 'category_id', 'unit_id', 'spec', 'size', 'is_active', 'sort_order']);
        $row = ['company_id' => $company] + $productBody($body, true);
        Http::json(Supabase::insert('products', [$row], Session::token(), $productCols)[0] ?? [], 201);
    });
    $r->patch('products/{id}', function (array $params) use ($productBody): void {            // audit: db
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Product');
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        unset($body['expected_updated_at']);
        V::only($body, ['code', 'name', 'category_id', 'unit_id', 'spec', 'size', 'is_active', 'sort_order']);
        $set = $productBody($body, false);
        if ($set === []) { throw new InvalidArgumentException('Nothing to update'); }
        Http::json(Supabase::updateLocked('products', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], $expected, $set, Session::token()));
    });
    $r->delete('products/{id}', function (array $params): void {                              // audit: api
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Product');
        Supabase::rpc('delete_master', ['p_company' => $company, 'p_kind' => 'product', 'p_id' => $id], Session::token());
        Audit::record('delete', 'products', $id);
        Http::noContent();
    });

    // ── Price matrix (cost side: admin/manager only, by RLS and by Guard) ───
    $r->get('prices', function (array $params): void {
        Guard::requireCost();
        $rows = Supabase::select('prices', [
            'company_id' => 'eq.' . Guard::companyId(), 'select' => 'brand_id,product_id,unit_cost,updated_at', 'order' => 'product_id.asc,brand_id.asc', 'limit' => '20000',
        ], Session::token());
        Http::json($rows);
    });

    // Sell rates for everyone (no cost): {brand_id, product_id, sell_rate}; ?pricelist_id= applies that pricelist first.
    $r->get('sell-prices', function (array $params): void {
        Guard::signedIn();
        $company = Guard::companyId();
        $args = ['p_company' => (string) $company];
        if (Http::query('pricelist_id') !== null) {
            $args['p_pricelist'] = (string) V::id(Http::query('pricelist_id'), 'Pricelist');
        }
        Http::json(Supabase::selectMany(['rows' => ['rpc/sell_prices', $args]], Session::token())['rows']);
    });

    // PUT prices {cells:[{brand_id, product_id, unit_cost|null}]}  null clears the price. audit: db (prices trigger)
    $r->put('prices', function (array $params): void {
        Guard::requireCost();
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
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
            $b = V::id($c['brand_id'] ?? null, 'Brand');
            $p = V::id($c['product_id'] ?? null, 'Product');
            if (isset($seen["$b:$p"])) { throw new InvalidArgumentException('A brand and product can appear only once'); }
            $seen["$b:$p"] = true;
            if (($c['unit_cost'] ?? null) === null) {
                $clear[] = [$b, $p];
            } else {
                $set[] = ['company_id' => $company, 'brand_id' => $b, 'product_id' => $p, 'unit_cost' => V::money($c['unit_cost'], 'Price')];
            }
        }
        if ($set !== []) {
            Supabase::upsert('prices', $set, 'company_id,brand_id,product_id', Session::token());   // last write wins on a single cell; the old value is in the audit log
        }
        foreach ($clear as [$b, $p]) {
            Supabase::delete('prices', ['company_id' => 'eq.' . $company, 'brand_id' => 'eq.' . $b, 'product_id' => 'eq.' . $p], Session::token());
        }
        Http::json(['saved' => count($set), 'cleared' => count($clear)]);
    });

    // ── BOM templates ────────────────────────────────────────────────────────
    $templateOut = static function (array $t, array $items, array $overrides): array {
        $t['items'] = array_map(static function (array $i) use ($overrides): array {
            if (isset($overrides[(int) $i['id']])) { $i['rate_override'] = $overrides[(int) $i['id']]; }   // only ever non-empty for cost roles
            return $i;
        }, $items);
        return $t;
    };

    $loadTemplates = static function (int $company, ?int $only) use ($templateOut): array {
        $f = ['company_id' => 'eq.' . $company];
        $tf = $f + ['select' => 'id,code,name,group_id,specs,tags,is_active,updated_at', 'order' => 'name.asc'];
        $itf = $f + ['select' => 'id,template_id,line_no,product_id,brand_id,qty', 'order' => 'template_id.asc,line_no.asc', 'limit' => '20000'];
        if ($only !== null) { $tf['id'] = 'eq.' . $only; $itf['template_id'] = 'eq.' . $only; }
        $reads = ['t' => ['bom_templates', $tf], 'i' => ['bom_template_items', $itf]];
        if (Guard::canSeeCost()) { $reads['c'] = ['bom_template_item_costs', $f + ['select' => 'item_id,rate_override']]; }
        $got = Supabase::selectMany($reads, Session::token());
        $over = [];
        foreach ($got['c'] ?? [] as $c) { $over[(int) $c['item_id']] = $c['rate_override']; }
        $byT = [];
        foreach ($got['i'] as $i) { $byT[(int) $i['template_id']][] = $i; }
        return array_map(static fn (array $t): array => $templateOut($t, $byT[(int) $t['id']] ?? [], $over), $got['t']);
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

    $shape = static function (array $body): array {
        $header = [
            'code'      => ($body['code'] ?? null) === null || $body['code'] === '' ? '' : V::name($body['code'], 'Code', 60),
            'name'      => V::name($body['name'] ?? null, 'Template name', 160),
            'group_id'  => V::idOrNull($body['group_id'] ?? null, 'Group'),
            'specs'     => V::name($body['specs'] ?? '', 'Specs', 300, false),
            'tags'      => array_map(fn ($t) => V::name($t, 'Tag', 40), is_array($body['tags'] ?? []) ? array_slice(array_values($body['tags'] ?? []), 0, 20) : []),
            'is_active' => array_key_exists('is_active', $body) ? V::bool($body['is_active'], 'Active') : true,
        ];
        $items = $body['items'] ?? null;
        if (!is_array($items) || !array_is_list($items) || count($items) > 500) {
            throw new InvalidArgumentException('A template needs a list of at most 500 lines');
        }
        $clean = [];
        foreach ($items as $i) {
            if (!is_array($i)) { throw new InvalidArgumentException('Each template line must be an object'); }
            V::only($i, ['id', 'product_id', 'brand_id', 'qty', 'rate_override']);
            $line = ['product_id' => V::id($i['product_id'] ?? null, 'Product'), 'brand_id' => V::id($i['brand_id'] ?? null, 'Brand'),
                     'qty' => V::qty($i['qty'] ?? null, 'Quantity'), 'rate_override' => null];
            if (($i['rate_override'] ?? null) !== null) {
                if (!Guard::canSeeCost()) { throw new PermissionDenied('You cannot set cost prices.'); }
                $line['rate_override'] = V::money($i['rate_override'], 'Cost price');
            }
            $clean[] = $line;
        }
        return [$header, $clean];
    };

    // POST bom-templates / PUT bom-templates/{id} {expected_updated_at, name, ..., items:[...]}. audit: db (header)
    $r->post('bom-templates', function (array $params) use ($shape): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        [$header, $items] = $shape($body);
        Http::json(Supabase::rpcJson('save_bom_template', ['p_company' => $company, 'p_id' => null, 'p_expected' => null,
            'p_header' => $header, 'p_items' => $items], Session::token()), 201);
    });
    $r->put('bom-templates/{id}', function (array $params) use ($shape): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Template');
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        unset($body['expected_updated_at']);
        [$header, $items] = $shape($body);
        Http::json(Supabase::rpcJson('save_bom_template', ['p_company' => $company, 'p_id' => $id, 'p_expected' => $expected,
            'p_header' => $header, 'p_items' => $items], Session::token()));
    });
    // A template is only a starting point (quotes keep their own copy), so it may be deleted; deactivate is the softer way.
    $r->delete('bom-templates/{id}', function (array $params): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Template');
        Supabase::delete('bom_templates', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], Session::token());
        Audit::record('delete', 'bom_templates', $id);
        Http::noContent();
    });
};
