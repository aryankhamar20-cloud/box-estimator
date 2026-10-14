<?php
declare(strict_types=1);

// DRAFT (Phase 3). Not deployed, not executed. Route file: public/api/lib/routes/estimator_bootstrap.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * GET bootstrap: everything the app needs to open, in ONE request (like 360's
 * bootstrap: each PHP request pays its own DNS + TLS to Supabase, so the reads
 * run in parallel with curl_multi through Supabase::selectMany).
 *
 * What it carries (docs/phase3/API_CONTRACT.md "bootstrap"):
 *   profile, companies, settings, units, categories, bom_groups, brands, products,
 *   bom_templates (+ lines), pricelists (+ assignments), counts.
 * Price data depends on the ROLE and is decided by the database, not by this file:
 *   admin/manager -> `prices` (cost per brand x product) + `default_markup_pct`
 *   user          -> `sell_prices` (sell rate per brand x product), no cost keys at all
 * Customers, quotes, invoices, POs are NOT in here: they can be thousands of rows
 * and are paged through their own routes.
 */

return function (Router $r): void {

    // ── GET bootstrap ─ any signed-in member. audit: none (read) ─────────────
    $r->get('bootstrap', function (array $params): void {
        $user  = Guard::signedIn();
        $token = Session::token();
        $cost  = Guard::canSeeCost();

        // Without a company yet (a brand-new login) only profile + companies are answered.
        $first = Supabase::selectMany([
            'profile'   => ['profiles', ['user_id' => 'eq.' . (string) $user['user_id'], 'select' => 'user_id,email,full_name,role,is_active']],
            'companies' => ['companies', ['select' => 'id,name,is_active', 'order' => 'id.asc']],
        ], $token);
        $profile = $first['profile'][0] ?? null;
        if ($profile === null || ($profile['is_active'] ?? false) !== true) {
            Session::destroy();
            Http::fail(401, 'This account is no longer active. Ask an administrator.');
        }
        Session::refreshProfile($profile);
        $now = Session::setCompanies($first['companies']);
        $out = [
            'profile'   => ['id' => $profile['user_id'], 'email' => $profile['email'], 'full_name' => $profile['full_name'],
                            'role' => $profile['role'], 'can_see_cost' => in_array($profile['role'], ['admin', 'manager'], true)],
            'companies' => ['active' => $now['company_id'], 'companies' => $now['companies'], 'can_manage' => $profile['role'] === 'admin'],
        ];
        if ($now['company_id'] === null) {
            Http::json($out);
        }

        // No X-Estimator-Company check here: bootstrap is how a page learns its company.
        $c = (string) $now['company_id'];
        $byCompany = ['company_id' => 'eq.' . $c];
        $reads = [
            'settings'   => ['company_settings', $byCompany + ['select' => 'id,legal_name,tagline,address,city,state,pin,phone,email,website,gstin,pan,bank_name,bank_account,ifsc,upi,logo_path,logo_pos,quote_prefix,invoice_prefix,po_prefix,terms_default,delivery_default,validity_default,note_default,invoice_due_days,gst_rate,gst_default_on,max_discount_pct_user,updated_at']],
            'units'      => ['units', $byCompany + ['select' => 'id,name,sort_order', 'order' => 'sort_order.asc,name.asc']],
            'categories' => ['product_categories', $byCompany + ['select' => 'id,name,sort_order', 'order' => 'sort_order.asc,name.asc']],
            'bom_groups' => ['bom_groups', $byCompany + ['select' => 'id,name,sort_order', 'order' => 'sort_order.asc,name.asc']],
            'brands'     => ['brands', $byCompany + ['select' => 'id,code,name,category,note,is_active,sort_order,updated_at', 'order' => 'sort_order.asc,name.asc']],
            'products'   => ['products', $byCompany + ['select' => 'id,code,name,category_id,spec,size,unit_id,is_active,sort_order,updated_at', 'order' => 'sort_order.asc,name.asc']],
            'templates'  => ['bom_templates', $byCompany + ['select' => 'id,code,name,group_id,specs,tags,is_active,updated_at', 'order' => 'name.asc']],
            'template_items' => ['bom_template_items', $byCompany + ['select' => 'id,template_id,line_no,product_id,brand_id,qty', 'order' => 'template_id.asc,line_no.asc', 'limit' => '10000']],
            'pricelists' => ['pricelists', $byCompany + ['select' => 'id,name,kind,category_id,brand_id,valid_from,valid_to,notes,is_active,updated_at', 'order' => 'name.asc']],
            'assignments' => ['pricelist_assignments', $byCompany + ['select' => 'pricelist_id,customer_id']],
        ];
        if ($cost) {
            $reads['prices']        = ['prices', $byCompany + ['select' => 'brand_id,product_id,unit_cost,updated_at', 'limit' => '20000']];
            $reads['cost_settings'] = ['company_cost_settings', $byCompany + ['select' => 'default_markup_pct,updated_at']];
            $reads['item_costs']    = ['bom_template_item_costs', $byCompany + ['select' => 'item_id,rate_override']];
        } else {
            // GET on a STABLE definer function: sell rate per brand x product, no cost (E7)
            $reads['sell_prices']   = ['rpc/sell_prices', ['p_company' => $c]];
        }
        $more = Supabase::selectMany($reads, $token);

        $out['settings']   = $more['settings'][0] ?? null;      // 503 in 360 when missing; here null + the UI asks an admin to finish setup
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
                $overrides[(int) $ic['item_id']] = $ic['rate_override'];
            }
            foreach ($out['bom_templates'] as &$t) {
                foreach ($t['items'] as &$it) {
                    if (isset($overrides[(int) $it['id']])) {
                        $it['rate_override'] = $overrides[(int) $it['id']];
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
