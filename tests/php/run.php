<?php
declare(strict_types=1);

/**
 * Box Estimator API tests.   php tests/php/run.php [--api=DIR] [--only=TEXT]
 *
 * Starts two local servers on free ports (127.0.0.1 only): the API under test (php -S -t api) and
 * a FAKE Supabase (tests/php/fake_supabase.php), runs every tests/php/cases/*_test.php, stops both
 * servers and exits 0 only when every assertion held.
 *
 *   --api=DIR   test another copy of the api folder (tests/php/mutation_check.php uses this)
 *   --only=TEXT run only the test files / test names containing TEXT
 */

if (PHP_VERSION_ID < 80200) {
    fwrite(STDERR, "PHP 8.2 or newer is needed\n");
    exit(2);
}

require __DIR__ . '/lib/Harness.php';
require __DIR__ . '/lib/Routes.php';
require __DIR__ . '/lib/Samples.php';

$apiDir = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'api';
foreach (array_slice($argv, 1) as $arg) {
    if (str_starts_with($arg, '--api=')) { $apiDir = substr($arg, 6); }
    elseif (str_starts_with($arg, '--only=')) { T::$only = substr($arg, 7); }
    else { fwrite(STDERR, "unknown option $arg\n"); exit(2); }
}
$apiDir = realpath($apiDir) ?: $apiDir;
if (!is_file($apiDir . '/index.php')) {
    fwrite(STDERR, "no index.php in $apiDir\n");
    exit(2);
}

// the libraries themselves, for the tests that attack a validator directly (no server needed)
define('ESTIMATOR_APP', true);
foreach (['Config', 'Http', 'Supabase', 'Session', 'Guard', 'Audit', 'V', 'Files', 'Router'] as $lib) {
    require_once $apiDir . '/lib/' . $lib . '.php';
}

$started = microtime(true);
$code = 1;
try {
    Env::start($apiDir);
    echo 'api: ' . $apiDir . "\n";
    echo 'servers: fake pid ' . (Env::$pids['fake'] ?? '?') . ', api pid ' . (Env::$pids['api'] ?? '?') . "\n";
    $files = glob(__DIR__ . '/cases/*_test.php') ?: [];
    sort($files);
    foreach ($files as $file) {
        T::$file = $file;
        Env::reset();
        require $file;
    }
    echo "\n";
    $n = count(T::$failures);
    printf("%d tests, %d assertions, %d failed, %.1fs\n", T::$tests, T::$asserts, $n, microtime(true) - $started);
    foreach (T::$failures as $f) { echo "  FAIL $f\n"; }
    if (T::$tests === 0) { echo "no test matched\n"; }
    $code = ($n === 0 && T::$tests > 0) ? 0 : 1;
} catch (Throwable $e) {
    echo "\nrunner error: " . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine() . "\n";
} finally {
    Env::stop();
}
exit($code);
