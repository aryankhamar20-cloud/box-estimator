<?php
declare(strict_types=1);

// Route file: api/routes/settings.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Company settings and logo (DESIGN E4, E8).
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

    $columns = 'id,legal_name,tagline,address,city,state,pin,phone,email,website,gstin,pan,bank_name,bank_account,ifsc,upi,logo_path,logo_pos,quote_prefix,po_prefix,terms_default,delivery_default,validity_default,note_default,validity_days,default_discount_pct,gst_rate,gst_default_on,max_discount_pct_user,created_at,updated_at';

    $out = static function (array $row): array {
        $row['has_logo'] = !empty($row['logo_path']);
        unset($row['logo_path']);          // storage paths stay on the server
        return $row;
    };

    // The settings row (+ the cost-side part for admin/manager), in the shape GET answers.
    $load = static function (int $company) use ($columns, $out): array {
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
        return $row;
    };

    // ── GET settings ─ any member ────────────────────────────────────────────
    $r->get('settings', function (array $params) use ($load): void {
        Guard::signedIn();
        Http::json($load(Guard::companyId()));
    });

    // ── PATCH settings ─ admin. Optimistic lock: expected_updated_at is the row's updated_at. audit: db ──
    $r->patch('settings', function (array $params) use ($load, $columns): void {
        Guard::need('company.profile');
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        $markupExpected = array_key_exists('default_markup_pct', $body) ? V::stamp($body['cost_expected_updated_at'] ?? null, 'cost_expected_updated_at') : null;
        unset($body['expected_updated_at'], $body['cost_expected_updated_at']);
        V::only($body, ['legal_name', 'tagline', 'address', 'city', 'state', 'pin', 'phone', 'email', 'website', 'gstin', 'pan',
            'bank_name', 'bank_account', 'ifsc', 'upi', 'logo_pos', 'quote_prefix', 'po_prefix', 'terms_default',
            'delivery_default', 'validity_default', 'note_default', 'validity_days', 'default_discount_pct', 'gst_rate', 'gst_default_on',
            'max_discount_pct_user', 'default_markup_pct']);

        $set = [];
        foreach (['legal_name' => 160, 'tagline' => 200, 'address' => 400, 'city' => 80, 'state' => 60, 'pin' => 12, 'phone' => 40,
                  'website' => 200, 'bank_name' => 120, 'bank_account' => 40, 'ifsc' => 20, 'upi' => 80] as $k => $max) {
            $label = ['pin' => 'PIN code', 'ifsc' => 'IFSC', 'upi' => 'UPI ID'][$k] ?? ucfirst(str_replace('_', ' ', $k));
            if (array_key_exists($k, $body)) { $set[$k] = V::in($k, fn () => V::name($body[$k], $label, $max, false)); }
        }
        if (array_key_exists('email', $body)) {
            $set['email'] = V::in('email', fn () => $body['email'] === '' || $body['email'] === null ? '' : V::email($body['email']));
        }
        foreach (['terms_default' => 600, 'delivery_default' => 200, 'validity_default' => 60, 'note_default' => 600] as $k => $max) {
            $label = ['terms_default' => 'Default terms', 'delivery_default' => 'Default delivery', 'validity_default' => 'Default validity', 'note_default' => 'Default note'][$k];
            if (array_key_exists($k, $body)) { $set[$k] = V::in($k, fn () => V::text($body[$k], $label, $max)); }
        }
        if (array_key_exists('gstin', $body))            { $set['gstin'] = V::in('gstin', fn () => V::gstin($body['gstin'])); }
        if (array_key_exists('pan', $body))              { $set['pan'] = V::in('pan', fn () => V::pan($body['pan'])); }
        if (array_key_exists('logo_pos', $body))         { $set['logo_pos'] = V::in('logo_pos', fn () => V::enum($body['logo_pos'], ['left', 'right', 'center'], 'Logo position')); }
        foreach (['quote_prefix', 'po_prefix'] as $k) {
            if (array_key_exists($k, $body)) { $set[$k] = V::in($k, fn () => V::prefix($body[$k])); }
        }
        if (array_key_exists('validity_days', $body))     { $set['validity_days'] = V::in('validity_days', fn () => V::int($body['validity_days'], 1, 3650, 'Quote validity (days)')); }
        if (array_key_exists('default_discount_pct', $body)) { $set['default_discount_pct'] = V::in('default_discount_pct', fn () => V::percent($body['default_discount_pct'], 'Default discount')); }
        if (array_key_exists('gst_rate', $body))          { $set['gst_rate'] = V::in('gst_rate', fn () => V::percent($body['gst_rate'], 'GST rate')); }
        if (array_key_exists('gst_default_on', $body))    { $set['gst_default_on'] = V::in('gst_default_on', fn () => V::bool($body['gst_default_on'], 'GST on by default')); }
        if (array_key_exists('max_discount_pct_user', $body)) { $set['max_discount_pct_user'] = V::in('max_discount_pct_user', fn () => V::percent($body['max_discount_pct_user'], 'Discount limit for users')); }
        $markup = array_key_exists('default_markup_pct', $body) ? V::in('default_markup_pct', fn () => V::percent($body['default_markup_pct'], 'Default markup', 1000.0)) : null;
        if ($set === [] && $markup === null) {
            throw new InvalidArgumentException('Nothing to update');
        }

        // Both stamps are checked BEFORE anything is written, so a stale page never saves half of its form.
        if ($set !== [] && $markup !== null) {
            $now = Supabase::select('company_settings', ['company_id' => 'eq.' . $company, 'select' => 'updated_at'], Session::token())[0]['updated_at'] ?? null;
            if ($now !== null && !Supabase::sameInstant((string) $now, $expected)) {
                throw new ConflictError('Someone else changed this while you were editing it. Reload it and try again.', 'stale');
            }
        }
        // The cost-side row first: a stale stamp there stops everything before any change is made.
        if ($markup !== null) {
            Supabase::updateLocked('company_cost_settings', ['company_id' => 'eq.' . $company], (string) $markupExpected,
                ['default_markup_pct' => $markup], Session::token(), 'company_id');
        }
        if ($set !== []) {
            Supabase::updateLocked('company_settings', ['company_id' => 'eq.' . $company], $expected, $set, Session::token(), 'id');
        }
        Audit::record('update_settings', 'company_settings', $company, ['fields' => array_keys($set + ($markup !== null ? ['default_markup_pct' => 1] : []))]);
        Http::json($load($company));
    });

    // ── GET settings/logo ─ any member; streams the private object ──────────
    $r->get('settings/logo', function (array $params): void {
        Guard::signedIn();
        $company = Guard::companyId();
        $row = Supabase::select('company_settings', ['company_id' => 'eq.' . $company, 'select' => 'logo_path'], Session::token())[0] ?? null;
        if ($row === null || empty($row['logo_path'])) {
            Http::fail(404, 'No logo');
        }
        Files::stream((string) $row['logo_path'], Session::token(), 'private, max-age=300', 'logo', $company);
    });

    // ── POST settings/logo ─ admin, multipart field "file". audit: db (settings row) + api 'upload_logo' ──
    $r->post('settings/logo', function (array $params): void {
        Guard::need('company.profile');
        $company = Guard::requireWritableCompany();
        $expected = V::stamp($_POST['expected_updated_at'] ?? null);
        $file = Files::checkUpload($_FILES['file'] ?? null, ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'], 1048576, true);
        $path = $company . '/logo/' . Files::uuid() . '.' . $file['ext'];
        $token = Session::token();

        $old = Supabase::select('company_settings', ['company_id' => 'eq.' . $company, 'select' => 'logo_path'], $token)[0]['logo_path'] ?? null;
        Files::put($path, $file['bytes'], $file['mime'], $token, $company);
        try {
            $saved = Supabase::updateLocked('company_settings', ['company_id' => 'eq.' . $company], $expected, ['logo_path' => $path], $token, 'id,updated_at');
        } catch (Throwable $e) {
            Files::remove($path, $token, $company);      // do not leave an orphan
            throw $e;
        }
        if (is_string($old) && $old !== '') {
            try {
                Files::remove($old, $token, $company);
            } catch (Throwable) {
                // an old logo that cannot be removed is an orphan, not a failed upload
            }
        }
        Audit::record('upload_logo', 'company_settings', $company, ['bytes' => $file['size'], 'mime' => $file['mime']]);
        Http::json(['has_logo' => true, 'updated_at' => $saved['updated_at'] ?? null], 201);
    });

    // ── DELETE settings/logo ─ admin ────────────────────────────────────────
    $r->delete('settings/logo', function (array $params): void {
        Guard::need('company.profile');
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['expected_updated_at']);
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        $token = Session::token();
        $old = Supabase::select('company_settings', ['company_id' => 'eq.' . $company, 'select' => 'logo_path'], $token)[0]['logo_path'] ?? null;
        $saved = Supabase::updateLocked('company_settings', ['company_id' => 'eq.' . $company], $expected, ['logo_path' => null], $token, 'id,updated_at');
        if (is_string($old) && $old !== '') {
            try {
                Files::remove($old, $token, $company);
            } catch (Throwable) {
                // an orphan object is harmless
            }
        }
        Audit::record('remove_logo', 'company_settings', $company);
        header('X-Updated-At: ' . (string) ($saved['updated_at'] ?? ''));       // a 204 has no body: the new stamp travels in this header
        Http::noContent();
    });
};
