<?php
declare(strict_types=1);

// tools/check_no_service_key.py must fail on every kind of leak and pass on clean files (it is the gate before a release).

function pythonBin(): ?string
{
    foreach (['python', 'python3', 'py'] as $bin) {
        $out = @shell_exec($bin . ' --version 2>&1');
        if (is_string($out) && stripos($out, 'Python 3') !== false) { return $bin; }
    }
    return null;
}

function runChecker(string $py, array $args): array
{
    $script = realpath(__DIR__ . '/../../../tools/check_no_service_key.py');
    $cmd = $py . ' ' . escapeshellarg((string) $script) . ' ' . implode(' ', array_map('escapeshellarg', $args)) . ' 2>&1';
    $out = [];
    exec($cmd, $out, $code);
    return [$code, implode("\n", $out)];
}

function jwt(array $payload): string
{
    $b = static fn (array $d): string => rtrim(strtr(base64_encode(json_encode($d)), '+/', '-_'), '=');
    return $b(['alg' => 'HS256', 'typ' => 'JWT']) . '.' . $b($payload) . '.' . 'c2lnbmF0dXJlLXNpZ25hdHVyZQ';
}

t('check_no_service_key.py fails on leaks and passes clean releases', function () {
    $py = pythonBin();
    if ($py === null) { T::ok(true, 'python is not installed here: the checker test is skipped'); return; }
    $base = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'est-checker-' . bin2hex(random_bytes(4));
    mkdir($base . '/api/lib', 0777, true);
    mkdir($base . '/js', 0777, true);
    $w = static function (string $rel, string $body) use ($base): void { file_put_contents($base . '/' . $rel, $body); };
    try {
        $w('index.html', '<html><script src="js/app.js"></script></html>');
        $w('js/app.js', "fetch('/api/bootstrap');");
        $w('api/lib/Supabase.php', "<?php // service_role is named here in a comment; the key lives in SUPABASE_SERVICE_KEY\nif (str_starts_with(\$k, 'sb_secret_')) {}\n");
        [$code, $out] = runChecker($py, [$base . '/index.html', $base . '/js', $base . '/api']);
        T::eq($code, 0, 'a clean release passes: ' . $out);

        $cases = [
            'service_role in a browser file' => ['js/app.js', "var k = 'service_role';"],
            'SUPABASE_ name in a browser file' => ['js/app.js', "var n = 'SUPABASE_URL';"],
            'a Supabase address in a browser file' => ['js/app.js', "fetch('https://abcdefgh.supabase.co/rest/v1/x');"],
            'an anon JWT in a browser file' => ['js/app.js', "var k = '" . jwt(['role' => 'anon', 'iss' => 'supabase']) . "';"],
            'a service_role JWT in a browser file' => ['js/app.js', "var k = '" . jwt(['role' => 'service_role']) . "';"],
            'a service_role JWT in the API code' => ['api/lib/Supabase.php', "<?php \$k = '" . jwt(['role' => 'service_role']) . "';"],
            'a service_role JWT split in two strings' => ['api/lib/Supabase.php', "<?php \$k = '" . substr(jwt(['role' => 'service_role']), 0, 20) . "' . '" . substr(jwt(['role' => 'service_role']), 20) . "';"],
            'an sb_secret_ key in the API code' => ['api/lib/Supabase.php', "<?php \$k = 'sb_secret_AbCdEfGhIjKlMnOpQrSt';"],
            'a private key block' => ['api/lib/Files.php', "<?php // -----BEGIN RSA PRIVATE KEY-----\n"],
            'a config file with real values' => ['api/lib/Config.php', "<?php return ['SUPABASE_SERVICE_KEY' => 'Zm9vYmFyYmF6cXV4MTIzNDU2Nzg5MA'];"],
            'the config file itself' => ['api/estimator-config.php', "<?php return [];"],
            'the config file next to the site' => ['estimator-config.php', "<?php return [];"],
            'a .env file' => ['.env', 'X=1'],
            'a private key file' => ['server.pem', 'x'],
        ];
        foreach ($cases as $label => [$rel, $body]) {
            $files = [$rel => $body];
            foreach ($files as $r => $b) {
                @mkdir(dirname($base . '/' . $r), 0777, true);
                $original = is_file($base . '/' . $r) ? file_get_contents($base . '/' . $r) : null;
                $w($r, $b);
                [$code, $out] = runChecker($py, [$base]);
                T::eq($code, 1, "fails on $label");
                T::contains($out, 'error', "$label: reports it");
                if ($original === null) { @unlink($base . '/' . $r); } else { $w($r, $original); }
            }
        }
        [$code, $out] = runChecker($py, [$base]);
        T::eq($code, 0, 'and passes again once the bad files are gone: ' . $out);
        $placeholder = "<?php return ['SUPABASE_SERVICE_KEY' => 'your-service-key-here'];";
        $w('api/lib/Config.php', $placeholder);
        [$code] = runChecker($py, [$base . '/api']);
        T::eq($code, 0, 'a placeholder value is not a leak');
        [$code] = runChecker($py, [$base . '/nope']);
        T::eq($code, 2, 'a missing folder is a usage error, not a pass');
    } finally {
        $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($base, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
        foreach ($it as $f) { $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname()); }
        @rmdir($base);
    }
});

t('the real repository passes the checker', function () {
    $py = pythonBin();
    if ($py === null) { T::ok(true, 'python is not installed here: skipped'); return; }
    [$code, $out] = runChecker($py, []);
    T::eq($code, 0, 'the release inputs (index.html, css, js, icons, api) are clean: ' . $out);
});
