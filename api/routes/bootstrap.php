<?php
declare(strict_types=1);

// Route file: api/routes/bootstrap.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * GET bootstrap: everything the app needs to open, in ONE request (each PHP
 * request pays its own DNS + TLS to Supabase, so the reads run in parallel with
 * curl_multi through Supabase::selectManyAll).
 *
 * What it carries (docs/phase3/API_CONTRACT.md "bootstrap"):
 *   profile (+ csrf_token), companies, settings, units, categories, bom_groups,
 *   brands, products, bom_templates (+ lines), pricelists (+ assigned customers).
 * Price data depends on the ROLE and is decided by the database, not by this file:
 *   admin/manager -> `prices` (cost per brand x product) + `default_markup_pct`
 *   user          -> `sell_prices` (sell rate per brand x product), no cost keys at all
 * Customers, quotes, POs are NOT in here: they can be thousands of rows
 * and are paged through their own routes.
 */

return function (Router $r): void {

    // ── GET bootstrap ─ any signed-in member. audit: none (read) ─────────────
    $r->get('bootstrap', function (array $params): void {
        $user  = Guard::signedIn();
        $token = Session::token();

        // Without a company yet (a brand-new login) only profile + companies are answered.
        $first = Supabase::selectMany([
            'profile'   => ['profiles', ['user_id' => 'eq.' . (string) $user['user_id'], 'select' => 'user_id,email,full_name,role,is_active,must_change_password']],
            'companies' => ['companies', ['select' => 'id,name,is_active', 'order' => 'id.asc']],
        ], $token);
        $profile = $first['profile'][0] ?? null;
        if ($profile === null || ($profile['is_active'] ?? false) !== true) {
            Session::destroy();
            Http::fail(401, 'This account is no longer active. Ask an administrator.');
        }
        Session::refreshProfile($profile);
        $now  = Session::setCompanies($first['companies']);
        $cost = Guard::canSeeCost();      // from the role just re-read
        $me   = Guard::profileOut();
        $out = [
            'profile'           => $me,                         // what the browser reads as the signed-in person
            'me'                => $me,                         // the same, under the second name the front end also accepts
            'permissions'       => $me['permissions'],          // the action names _userCan asks about; the browser takes this list as it is
            'active_company_id' => $me['active_company_id'],
            'companies'         => Guard::companiesOut(),       // {active, companies:[{id,name,is_active,archived,role}], can_manage}
        ];
        if ($now['company_id'] === null) {
            Http::json($out);
        }

        // No X-Estimator-Company check here: bootstrap is how a page learns its company.
        $c = (string) $now['company_id'];
        $byCompany = ['company_id' => 'eq.' . $c];
        $reads = [
            'settings'   => ['company_settings', $byCompany + ['select' => 'id,legal_name,tagline,address,city,state,pin,phone,email,website,gstin,pan,bank_name,bank_account,ifsc,upi,logo_path,logo_pos,quote_prefix,po_prefix,terms_default,delivery_default,validity_default,note_default,validity_days,default_discount_pct,gst_rate,gst_default_on,max_discount_pct_user,updated_at']],
            'units'      => ['units', $byCompany + ['select' => 'id,name,sort_order', 'order' => 'sort_order.asc,name.asc,id.asc']],
            'categories' => ['product_categories', $byCompany + ['select' => 'id,name,sort_order', 'order' => 'sort_order.asc,name.asc,id.asc']],
            'bom_groups' => ['bom_groups', $byCompany + ['select' => 'id,name,sort_order', 'order' => 'sort_order.asc,name.asc,id.asc']],
            'brands'     => ['brands', $byCompany + ['select' => 'id,code,name,category,note,is_active,sort_order,updated_at', 'order' => 'sort_order.asc,name.asc,id.asc']],
            'products'   => ['products', $byCompany + ['select' => 'id,code,name,category_id,spec,size,unit_id,is_active,sort_order,updated_at', 'order' => 'sort_order.asc,name.asc,id.asc']],
            'templates'  => ['bom_templates', $byCompany + ['select' => 'id,code,name,group_id,specs,tags,is_active,updated_at', 'order' => 'name.asc,id.asc']],
            'template_items' => ['bom_template_items', $byCompany + ['select' => 'id,template_id,line_no,product_id,brand_id,qty,note', 'order' => 'template_id.asc,line_no.asc,id.asc']],
            'pricelists' => ['pricelists', $byCompany + ['select' => 'id,name,kind,category_id,brand_id,valid_from,valid_to,notes,is_active,updated_at', 'order' => 'name.asc,id.asc']],
            'assignments' => ['pricelist_assignments', $byCompany + ['select' => 'pricelist_id,customer_id', 'order' => 'pricelist_id.asc,customer_id.asc']],
        ];
        if ($cost) {
            $reads['prices']        = ['prices', $byCompany + ['select' => 'brand_id,product_id,unit_cost,updated_at', 'order' => 'product_id.asc,brand_id.asc']];
            $reads['cost_settings'] = ['company_cost_settings', $byCompany + ['select' => 'default_markup_pct,updated_at']];
            $reads['item_costs']    = ['bom_template_item_costs', $byCompany + ['select' => 'item_id,rate_override,fixed_rate,markup_pct', 'order' => 'item_id.asc']];
        } else {
            // GET on a STABLE definer function: sell rate per brand x product, no cost (E7)
            $reads['sell_prices']   = ['rpc/sell_prices', ['p_company' => $c, 'order' => 'brand_id.asc,product_id.asc']];
        }
        // price_volatile: cost roles only. Until its SQL is applied the reads are sent once more without it.
        $plain = $reads['products'][1]['select'];
        if ($cost) {
            $reads['products'][1]['select'] = $plain . ',price_volatile,volatile_brand_ids';
        }
        try {
            $more = Supabase::selectManyAll($reads, $token);
        } catch (DatabaseError $e) {
            if (!$cost || (!Supabase::isMissing($e, 'price_volatile') && !Supabase::isMissing($e, 'volatile_brand_ids'))) {
                throw $e;
            }
            $reads['products'][1]['select'] = $plain;
            $more = Supabase::selectManyAll($reads, $token);
        }

        $settings = $more['settings'][0] ?? null;      // null: the UI asks an administrator to finish setup
        if (is_array($settings)) {
            $settings['has_logo'] = !empty($settings['logo_path']);
            unset($settings['logo_path']);              // storage paths stay on the server
        }
        $out['settings']   = $settings;
        $out['units']      = $more['units'];
        $out['categories'] = $more['categories'];
        $out['bom_groups'] = $more['bom_groups'];
        $out['brands']     = $more['brands'];
        $out['products']   = $more['products'];
        $lines = [];
        foreach ($more['template_items'] as $it) {
            $lines[(int) $it['template_id']][] = $it;
        }
        $out['bom_templates'] = array_map(static fn (array $t): array => $t + ['items' => $lines[(int) $t['id']] ?? []], $more['templates']);
        $assigned = [];
        foreach ($more['assignments'] as $a) {
            $assigned[(int) $a['pricelist_id']][] = (int) $a['customer_id'];
        }
        $out['pricelists'] = array_map(static fn (array $p): array => $p + ['customer_ids' => $assigned[(int) $p['id']] ?? []], $more['pricelists']);

        if ($cost) {
            $out['prices'] = $more['prices'];
            $out['default_markup_pct'] = $more['cost_settings'][0]['default_markup_pct'] ?? null;
            $overrides = [];
            foreach ($more['item_costs'] as $ic) {
                $overrides[(int) $ic['item_id']] = ['rate_override' => $ic['rate_override'], 'fixed_rate' => $ic['fixed_rate'] ?? false, 'markup_pct' => $ic['markup_pct'] ?? null];
            }
            foreach ($out['bom_templates'] as &$t) {
                foreach ($t['items'] as &$it) {
                    if (isset($overrides[(int) $it['id']])) {
                        $it += $overrides[(int) $it['id']];
                    }
                }
                unset($it);
            }
            unset($t);
        } else {
            $out['sell_prices'] = $more['sell_prices'];       // [{brand_id, product_id, sell_rate}]
        }
        Http::json($out);
    });
};
