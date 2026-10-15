<?php
declare(strict_types=1);

/**
 * Box Estimator end-to-end harness: reads the local, gitignored estimator-config.php and hands the Node process
 * ONLY the values it needs, as ONE JSON object on STDOUT (a pipe that run.js reads into memory).
 *
 *   php tools/e2e-real/config-probe.php <absolute path of the config file>
 *
 * It never writes a key to a file, never to STDERR, never to a log; run.js never prints what it receives. Nothing else
 * is printed, so a caller that is not run.js sees only a JSON blob it would have to read on purpose. Do not run this
 * file by hand in a terminal that is shared or recorded.
 *
 * Values (the environment overrides the file, exactly as api/lib/Config.php does for the keys the API knows):
 *   url          SUPABASE_URL
 *   service_key  SUPABASE_SERVICE_KEY   (Auth admin API, Storage list/delete, the e2e_* support functions; the harness
 *                                        never uses it for business data)
 *   app_env      APP_ENV                ('development' lets the session cookie travel over plain http)
 *   allow        E2E_ALLOW              (the owner's deliberate "yes, tests may run against this project": must be "1")
 *   schema       E2E_SCHEMA             (optional; if present it must be "estimator")
 * Exit codes: 0 ok, 4 file missing / not readable / does not return an array.
 */

$path = $argv[1] ?? '';
if ($path === '' || !is_file($path) || !is_readable($path)) {
    fwrite(STDOUT, json_encode(['ok' => false, 'error' => 'config file not found']));
    exit(4);
}
// never take a file that lives inside the served api/ folder (the API refuses it too)
$real = realpath($path);
$api  = realpath(dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'api');
if ($real !== false && $api !== false && strncasecmp($real, rtrim($api, '/\\') . DIRECTORY_SEPARATOR, strlen($api) + 1) === 0) {
    fwrite(STDOUT, json_encode(['ok' => false, 'error' => 'config file is inside api/']));
    exit(4);
}

error_reporting(0);                    // a broken file must not print a fragment of itself
$vals = (static function (string $__file) {
    try {
        return require $__file;
    } catch (Throwable) {
        return null;
    }
})($path);
if (!is_array($vals)) {
    fwrite(STDOUT, json_encode(['ok' => false, 'error' => 'config file does not return an array']));
    exit(4);
}

$pick = static function (string $key, bool $env) use ($vals): string {
    if ($env) {
        $e = getenv($key);
        if (is_string($e) && $e !== '') {
            return $e;
        }
    }
    $v = $vals[$key] ?? '';
    return is_string($v) || is_int($v) ? (string) $v : '';
};

fwrite(STDOUT, json_encode([
    'ok'          => true,
    'url'         => $pick('SUPABASE_URL', true),
    'service_key' => $pick('SUPABASE_SERVICE_KEY', true),
    'app_env'     => $pick('APP_ENV', true),
    'allow'       => $pick('E2E_ALLOW', false),
    'schema'      => $pick('E2E_SCHEMA', false),
]));
exit(0);
