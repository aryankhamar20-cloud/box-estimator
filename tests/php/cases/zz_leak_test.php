<?php
declare(strict_types=1);

// Runs last (zz_): every answer and header the API produced during this whole run is scanned for keys, tokens,
// the database address, file paths and stack traces (TEST_PLAN T11-07, T15-01), and given to the Python checker.

t('no key, token, database address or internal detail in any answer of this run', function () {
    T::ok(count(Env::$captured) > 50 || T::$only !== null, 'the run produced a sample to scan: ' . count(Env::$captured) . ' answers');
    $fakeHost = parse_url(Env::$fakeBase, PHP_URL_HOST) . ':' . parse_url(Env::$fakeBase, PHP_URL_PORT);
    $needles = ['test-anon-key', 'test-service-key', 'service_role', 'sb_secret_', 'SUPABASE_', 'estimator-config', $fakeHost, '/rest/v1', '/storage/v1', '/auth/v1', 'supabase.co',
                'Stack trace', 'PHP Warning', 'PHP Notice', 'Fatal error', 'Parse error', 'on line ', 'Call to undefined', 'vendor/', '"storage_path":', '"logo_path":', 'estimator.audit_log'];
    foreach (Env::$captured as $entry) {
        $head = strtok($entry, "\n");
        $body = substr($entry, strlen((string) $head) + 1);
        if (str_ends_with((string) $head, '.php')) { continue; }     // PHP's development server answers a missing *.php URL with its own HTML page; nginx never reaches PHP for those
        foreach ($needles as $needle) {
            if (str_contains($body, $needle)) { T::fail("answer to $head contains '$needle'"); }
        }
        if (preg_match('/\b(at|rt)_[0-9a-f]{24}\b/', $body) === 1) { T::fail("answer to $head contains a Supabase token"); }
        if (preg_match('/eyJ[A-Za-z0-9_-]{10,}\.eyJ/', $body) === 1) { T::fail("answer to $head contains a JWT"); }
        if (preg_match('#[A-Za-z]:\\\\\\\\|/home/|/var/www|/www/wwwroot|\.php\b#', $body) === 1) { T::fail("answer to $head contains a file path or .php name"); }
        T::$asserts++;
    }
    T::lacks(Env::errorLog(), 'test-anon-key', 'the server error log holds no anon key');
    T::lacks(Env::errorLog(), 'test-service-key', 'nor the service key');
    T::lacks(Env::errorLog(), 'pw-admin-1234', 'nor a password');
    T::lacks(Env::errorLog(), 'pw-user-1234', 'nor another password');
    T::lacks(Env::errorLog(), 'a-good-password-1', 'nor a password typed into the users form');
});

t('the captured answers also pass tools/check_no_service_key.py (strict browser mode)', function () {
    $py = pythonBin();
    if ($py === null) { T::ok(true, 'python is not installed here: skipped'); return; }
    $dir = Env::$tmp . '/captured';
    @mkdir($dir);
    foreach (Env::$captured as $i => $entry) {
        $body = substr($entry, strlen((string) strtok($entry, "\n")) + 1);
        file_put_contents($dir . '/' . $i . '.txt', $body);
    }
    [$code, $out] = runChecker($py, ['--browser', $dir]);
    T::eq($code, 0, 'captured answers are clean: ' . $out);
});
