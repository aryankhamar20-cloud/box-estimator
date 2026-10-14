<?php
declare(strict_types=1);

// DRAFT (Phase 3). Not deployed, not executed. Route file: public/api/lib/routes/estimator_settings.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Company settings and logo (docs/phase3/DESIGN.md E4, E8).
 *
 * Replaces the prototype's CO object (localStorage ms_c<id>_co and ms_c<id>_co_logo).
 * Any member reads (the letterhead prints for everyone); only an admin writes.
 * `default_markup_pct` is cost-side (company_cost_settings) and is returned,
 * and may be changed, only by admin/manager (admin writes).
 * UI preferences (theme, fonts, density, sidebar, csv separator ...) are NOT here:
 * they stay in the browser's localStorage, per user.
 * The logo is a private object in Supabase Storage, streamed by this API (E8).
 */

return function (Router $r): void {

    $columns = 'id,legal_name,tagline,address,city,state,pin,phone,email,website,gstin,pan,bank_name,bank_account,ifsc,upi,logo_path,logo_pos,quote_prefix,invoice_prefix,po_prefix,terms_default,delivery_default,validity_default,note_default,invoice_due_days,gst_rate,gst_default_on,max_discount_pct_user,created_at,updated_at';

    $out = static function (array $row): array {
        $row['has_logo'] = !empty($row['logo_path']);
        unset($row['logo_path']);          // storage paths stay on the server
        return $row;
    };

    // ── GET settings ─ any member ────────────────────────────────────────────
    $r->get('settings', function (array $params) use ($columns, $out): void {
        Guard::signedIn();
        $company = Guard::companyId();
        $row = Supabase::select('company_settings', ['company_id' => 'eq.' . $company, 'select' => $columns], Session::token())[0] ?? null;
        if ($row === null) {
            Http::fail(503, 'This company has no settings yet. An administrator must complete setup.');
        }
        $row = $out($row);
        if (Guard::canSeeCost()) {
            $cs = Supabase::select('company_cost_settings', ['company_id' => 'eq.' . $company, 'select' => 'default_markup_pct,updated_at'], Session::token())[0] ?? null;
            $row['default_markup_pct'] = $cs['default_markup_pct'] ?? null;
            $row['cost_updated_at'] = $cs['updated_at'] ?? null;
        }
        Http::json($row);
    });

    // ── PATCH settings ─ admin. Optimistic lock: expected_updated_at is the row's updated_at. audit: db ──
    $r->patch('settings', function (array $params) use ($columns, $out): void {
        Guard::requireAdmin();
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        $markupExpected = array_key_exists('default_markup_pct', $body) ? V::stamp($body['cost_expected_updated_at'] ?? null, 'cost_expected_updated_at') : null;
        unset($body['expected_updated_at'], $body['cost_expected_updated_at']);
        V::only($body, ['legal_name', 'tagline', 'address', 'city', 'state', 'pin', 'phone', 'email', 'website', 'gstin', 'pan',
            'bank_name', 'bank_account', 'ifsc', 'upi', 'logo_pos', 'quote_prefix', 'invoice_prefix', 'po_prefix', 'terms_default',
            'delivery_default', 'validity_default', 'note_default', 'invoice_due_days', 'gst_rate', 'gst_default_on',
            'max_discount_pct_user', 'default_markup_pct']);

        $set = [];
        foreach (['legal_name' => 160, 'tagline' => 200, 'address' => 400, 'city' => 80, 'state' => 60, 'pin' => 12, 'phone' => 40,
                  'email' => 254, 'website' => 200, 'bank_name' => 120, 'bank_account' => 40, 'ifsc' => 20, 'upi' => 80] as $k => $max) {
            if (array_key_exists($k, $body)) { $set[$k] = V::name($body[$k], $k, $max, false); }
        }
        foreach (['terms_default' => 600, 'delivery_default' => 200, 'validity_default' => 60, 'note_default' => 600] as $k => $max) {
            if (array_key_exists($k, $body)) { $set[$k] = V::text($body[$k], $k, $max); }
        }
        if (array_key_exists('gstin', $body)) {
            $g = strtoupper(trim((string) $body['gstin']));
            if ($g !== '' && preg_match('/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]\z/', $g) !== 1) {
                throw new InvalidArgumentException('GSTIN does not look right (15 characters, like 24AAAAA0000A1Z5)');
            }
            $set['gstin'] = $g;
        }
        if (array_key_exists('pan', $body)) {
            $p = strtoupper(trim((string) $body['pan']));
            if ($p !== '' && preg_match('/^[A-Z]{5}[0-9]{4}[A-Z]\z/', $p) !== 1) {
                throw new InvalidArgumentException('PAN does not look right (10 characters, like AAAAA0000A)');
            }
            $set['pan'] = $p;
        }
        if (array_key_exists('logo_pos', $body))         { $set['logo_pos'] = V::enum($body['logo_pos'], ['left', 'right', 'center'], 'Logo position'); }
        foreach (['quote_prefix', 'invoice_prefix', 'po_prefix'] as $k) {
            if (array_key_exists($k, $body)) {
                $v = strtoupper(trim((string) $body[$k]));
                if (preg_match('/^[A-Z0-9]{1,6}\z/', $v) !== 1) {
                    throw new InvalidArgumentException('A number prefix is 1 to 6 letters or digits');
                }
                $set[$k] = $v;
            }
        }
        if (array_key_exists('invoice_due_days', $body))  { $set['invoice_due_days'] = V::int($body['invoice_due_days'], 0, 365, 'Invoice due days'); }
        if (array_key_exists('gst_rate', $body))          { $set['gst_rate'] = V::percent($body['gst_rate'], 'GST rate'); }
        if (array_key_exists('gst_default_on', $body))    { $set['gst_default_on'] = V::bool($body['gst_default_on'], 'GST on by default'); }
        if (array_key_exists('max_discount_pct_user', $body)) { $set['max_discount_pct_user'] = V::percent($body['max_discount_pct_user'], 'Discount limit for users'); }

        $row = null;
        if ($set !== []) {
            $row = Supabase::updateLocked('company_settings', ['company_id' => 'eq.' . $company], $expected, $set, Session::token());
        }
        if (array_key_exists('default_markup_pct', $body)) {
            Supabase::updateLocked('company_cost_settings', ['company_id' => 'eq.' . $company], (string) $markupExpected,
                ['default_markup_pct' => V::percent($body['default_markup_pct'], 'Default markup', 1000.0)], Session::token());
        }
        Http::json($out($row ?? Supabase::select('company_settings', ['company_id' => 'eq.' . $company, 'select' => $columns], Session::token())[0] ?? []));
    });

    // ── GET settings/logo ─ any member; streams the private object ──────────
    $r->get('settings/logo', function (array $params): void {
        Guard::signedIn();
        $company = Guard::companyId();
        $row = Supabase::select('company_settings', ['company_id' => 'eq.' . $company, 'select' => 'logo_path'], Session::token())[0] ?? null;
        if ($row === null || empty($row['logo_path'])) {
            Http::fail(404, 'No logo');
        }
        Files::stream((string) $row['logo_path'], Session::token(), 'private, max-age=300');
    });

    // ── POST settings/logo ─ admin, multipart field "file". audit: db (settings row) + api 'upload_logo' ──
    $r->post('settings/logo', function (array $params): void {
        Guard::requireAdmin();
        $company = Guard::requireWritableCompany();
        $expected = V::stamp($_POST['expected_updated_at'] ?? null);
        $file = Files::checkUpload($_FILES['file'] ?? null, ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'], 1048576, true);
        $path = $company . '/logo/' . Files::uuid() . '.' . $file['ext'];

        $old = Supabase::select('company_settings', ['company_id' => 'eq.' . $company, 'select' => 'logo_path'], Session::token())[0]['logo_path'] ?? null;
        Files::put($path, $file['bytes'], $file['mime'], Session::token());
        try {
            Supabase::updateLocked('company_settings', ['company_id' => 'eq.' . $company], $expected, ['logo_path' => $path], Session::token());
        } catch (Throwable $e) {
            Files::remove($path, Session::token());      // do not leave an orphan
            throw $e;
        }
        if (is_string($old) && $old !== '') {
            Files::remove($old, Session::token());
        }
        Audit::record('upload_logo', 'company_settings', $company, ['bytes' => strlen($file['bytes']), 'mime' => $file['mime']]);
        Http::json(['has_logo' => true], 201);
    });

    // ── DELETE settings/logo ─ admin ────────────────────────────────────────
    $r->delete('settings/logo', function (array $params): void {
        Guard::requireAdmin();
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        $old = Supabase::select('company_settings', ['company_id' => 'eq.' . $company, 'select' => 'logo_path'], Session::token())[0]['logo_path'] ?? null;
        Supabase::updateLocked('company_settings', ['company_id' => 'eq.' . $company], $expected, ['logo_path' => null], Session::token());
        if (is_string($old) && $old !== '') {
            Files::remove($old, Session::token());
        }
        Audit::record('remove_logo', 'company_settings', $company);
        Http::noContent();
    });
};
