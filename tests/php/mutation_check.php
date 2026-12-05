<?php
declare(strict_types=1);

/**
 * Mutation proof (MySolar 360 rule 24): a security test only counts once it has been SEEN TO FAIL with its rule removed.
 *
 *   php tests/php/mutation_check.php [--only=TEXT]
 *
 * For each mutation below the script copies api/ to a temp folder, removes or relaxes ONE security check there
 * (the original files are never touched), checks the mutated file still parses, and runs the matching part of the test
 * suite against that copy (run.php --api=COPY --only=...). The mutation is "caught" when that run FAILS with at least
 * one failed assertion (not a crash). Exit 0 only when every mutation was caught.
 */

$root = dirname(__DIR__, 2);
$api = $root . DIRECTORY_SEPARATOR . 'api';
$only = null;
foreach (array_slice($argv, 1) as $a) { if (str_starts_with($a, '--only=')) { $only = substr($a, 7); } }

/** [label, file under api/, search text (first occurrence is replaced), replacement, test filter for run.php --only=] */
$mutations = [
    ['role check removed (brands POST needs a manager)', 'routes/masters.php',
        "\$r->post('brands', function (array \$params) use (\$brandCols, \$brandBody, \$brandAllowed): void {\n        Guard::requireManage();",
        "\$r->post('brands', function (array \$params) use (\$brandCols, \$brandBody, \$brandAllowed): void {", 'every route enforces its role'],
    ['admin check removed (GET users)', 'routes/users.php',
        "Guard::requireAdmin();\n        \$rows = Supabase::selectManyAll([", "\$rows = Supabase::selectManyAll([", 'every route enforces its role'],
    ['session role re-check removed before the service key is used', 'routes/users.php',
        "if (\$me === null || (\$me['is_active'] ?? false) !== true || (\$me['role'] ?? '') !== 'admin') {", "if (false) {", 'refused before any service-key call'],
    ['CSRF token no longer compared', 'index.php', "!hash_equals(Session::csrfToken(), \$sent)", "false", 'state-changing calls need the session CSRF token'],
    ['X-Requested-With no longer required', 'index.php', "if (Http::header('X-Requested-With') !== 'XMLHttpRequest') {", "if (false) {", 'every state-changing call needs X-Requested-With'],
    ['same-origin check removed', 'lib/Http.php', "if (!\$same && !(", "if (false && !(", 'a request from another site is refused'],
    ['sign-in throttle ignored', 'routes/auth.php', "if (is_int(\$wait) && \$wait > 0) {\n            Audit::security('login_throttled'", "if (false) {\n            Audit::security('login_throttled'", '6th failed sign-in'],
    ['session id not regenerated at sign-in (fixation)', 'lib/Session.php', "session_regenerate_id(true);", "", 'new session id'],
    ['cost keys no longer removed from a user\'s answers', 'lib/Http.php', "\$data = Guard::scrub(\$data);", "\$data = \$data;", 'no cost key in ANY answer'],
    ['stale-tab company header ignored', 'lib/Guard.php', "if (\$shown !== (string) \$id) {
            throw new ConflictError('You switched company", "if (false) {
            throw new ConflictError('You switched company", 'stale tab'],
    ['archived company writable', 'lib/Guard.php', "if ((self::membership(\$id)['is_active'] ?? false) !== true) {\n            throw new PermissionDenied('This company is archived.", "if (false) {\n            throw new PermissionDenied('This company is archived.", 'archived company is read-only'],
    ['unknown body keys ignored (customers POST)', 'routes/customers.php', "V::only(\$body, \$allowed);", "", 'refuses keys it does not know'],
    ['optimistic lock filter dropped', 'lib/Supabase.php', "\$filters + ['updated_at' => 'eq.' . \$expected]", "\$filters", 'admin edits with an optimistic lock'],
    ['polyglot check removed from uploads', 'lib/Files.php', "if (!self::endsCleanly(\$bytes, \$mime)) {", "if (false) {", 'polyglots'],
    ['upload path may point into another company', 'lib/Files.php', "if (\$company !== null && (int) \$m[1] !== \$company) {", "if (false) {", 'checkPath allows only'],
    ['audit event removed from a document upload', 'routes/customers.php', "Audit::record('upload_document',", "if (false) Audit::record('upload_document',", 'every write route leaves an audit trail'],
    ['internal error text shown to the user', 'index.php', "'The server could not finish this. Reload and check the record before trying again. If it happens again, give your administrator reference ' . \$ref . '.'", "\$e->getMessage()", 'unknown database errors are a generic 500'],
];
$mutations[] = ['data calls sent without the user\'s token (anonymous)', 'lib/Supabase.php',
    "self::keyHeaders(Config::require('SUPABASE_ANON_KEY'), \$token),\n            [self::profileHeader(\$method)],", "self::keyHeaders(Config::require('SUPABASE_ANON_KEY'), null),\n            [self::profileHeader(\$method)],", 'carries the user'];
$mutations[] = ['cost-cell count requested for a user (pricelists)', 'routes/pricelists.php', "(Guard::canSeeCost() ? \$columns . ',pricelist_prices(count)' : \$columns)", "(\$columns . ',pricelist_prices(count)')", 'price_count only for cost roles'];
$mutations[] = ['NULL price_count of the view sent to a user', 'routes/pricelists.php', "if (\$row['price_count'] === null) { unset(\$row['price_count']); }", "", 'v_pricelists'];
$mutations[] = ['company header made optional again', 'lib/Guard.php', "if (\$shown === null || \$shown === '') {", "if (false) {", 'REQUIRED on every company route'];
$mutations[] = ['Accept-Profile / Content-Profile header dropped', 'lib/Supabase.php', "? 'Accept-Profile: ' . self::SCHEMA", "? 'X-Accept-Profile: ' . self::SCHEMA", 'names the schema'];

foreach (glob(__DIR__ . '/mutations/*.php') ?: [] as $extra) {      // one file per track, so tracks do not edit the same lines
    $mutations = array_merge($mutations, require $extra);
}

function copyTree(string $from, string $to): void
{
    mkdir($to, 0777, true);
    foreach (new DirectoryIterator($from) as $f) {
        if ($f->isDot()) { continue; }
        $target = $to . DIRECTORY_SEPARATOR . $f->getFilename();
        $f->isDir() ? copyTree($f->getPathname(), $target) : copy($f->getPathname(), $target);
    }
}

function rmTree(string $dir): void
{
    if (!is_dir($dir)) { return; }
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST) as $f) {
        $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname());
    }
    @rmdir($dir);
}

$results = [];
$bad = 0;
foreach ($mutations as $i => [$label, $file, $search, $replace, $filter]) {
    if ($only !== null && stripos($label, $only) === false) { continue; }
    $copy = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'est-mutant-' . getmypid() . '-' . $i;
    rmTree($copy);
    copyTree($api, $copy);
    $path = $copy . '/' . $file;
    $src = (string) file_get_contents($path);
    $pos = strpos($src, $search);
    if ($pos === false) {
        $results[] = [$label, 'NOT APPLIED: the text to mutate was not found in ' . $file . ' (update the mutation)'];
        $bad++;
        rmTree($copy);
        continue;
    }
    file_put_contents($path, substr($src, 0, $pos) . $replace . substr($src, $pos + strlen($search)));
    exec(escapeshellarg(PHP_BINARY) . ' -l ' . escapeshellarg($path) . ' 2>&1', $lint, $lintCode);
    if ($lintCode !== 0) {
        $results[] = [$label, 'BROKEN MUTANT: it does not parse (' . implode(' ', $lint) . ')'];
        $bad++;
        rmTree($copy);
        continue;
    }
    $out = [];
    exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__DIR__ . '/run.php') . ' --api=' . escapeshellarg($copy) . ' --only=' . escapeshellarg($filter) . ' 2>&1', $out, $code);
    $text = implode("\n", $out);
    preg_match('/(\d+) tests, (\d+) assertions, (\d+) failed/', $text, $m);
    if ($code !== 0 && isset($m[3]) && (int) $m[3] > 0) {
        $results[] = [$label, "caught: {$m[3]} assertion(s) failed [tests: --only=\"$filter\"]"];
    } elseif ($code === 0) {
        $results[] = [$label, 'SURVIVED: the tests still pass with this check removed [--only="' . $filter . '"]'];
        $bad++;
    } else {
        $results[] = [$label, 'INCONCLUSIVE: the run crashed instead of failing (' . substr(trim($text), -160) . ')'];
        $bad++;
    }
    echo end($results)[1] === '' ? '' : (str_starts_with(end($results)[1], 'caught') ? '.' : 'X');
    rmTree($copy);
}
echo "\n";
foreach ($results as [$label, $res]) { printf("  %-62s %s\n", $label, $res); }
printf("%d mutation(s): %d caught, %d NOT caught\n", count($results), count($results) - $bad, $bad);
exit($bad === 0 && $results !== [] ? 0 : 1);
