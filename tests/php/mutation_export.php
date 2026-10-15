<?php
declare(strict_types=1);

/**
 * Mutation proof for the export job (MySolar 360 rule 24), same method as tests/php/mutation_check.php:
 * one security rule of the export code is removed in a COPY of api/, the matching export tests must then FAIL.
 *
 *   php tests/php/mutation_export.php [--only=TEXT]
 *
 * The four rules the CEO named (role, cost scrub, injection neutralisation, company scope) have two mutants each where a
 * second test layer exists (unit and HTTP); the rest are the other rules of the job. Exit 0 only when every mutation was caught.
 */

$root = dirname(__DIR__, 2);
$api = $root . DIRECTORY_SEPARATOR . 'api';
$only = null;
foreach (array_slice($argv, 1) as $a) { if (str_starts_with($a, '--only=')) { $only = substr($a, 7); } }

/** [label, file under api/, search text (first occurrence is replaced), replacement, test filter for run.php --only=] */
$mutations = [
    ['ROLE: export/{entity} no longer needs admin or manager', 'routes/importexport.php',
        "Guard::requireManage();
        \$entity = V::enum(", "\$entity = V::enum(", 'role user is refused everywhere'],
    ['ROLE: the users list no longer needs admin', 'routes/importexport.php',
        "if (\$entity === 'users') { Guard::requireAdmin(); }", "", 'a manager takes every list'],
    ['ROLE: the company backup no longer needs admin', 'routes/importexport.php',
        "Guard::requireAdmin();
        \$company = Guard::companyId();
        \$noOptions([]);
        [\$uid, \$by]", "\$company = Guard::companyId();
        \$noOptions([]);
        [\$uid, \$by]", 'a manager takes every list'],
    ['COST: columns() keeps cost columns for a caller without cost', 'lib/Export.php',
        "if (!\$cost) {
            \$cols = array_values(array_filter(\$cols,", "if (false) {
            \$cols = array_values(array_filter(\$cols,", 'a caller without cost never gets'],
    ['COST: selectList() asks for cost columns for a caller without cost', 'lib/Export.php',
        "if (\$cost) {
            foreach (array_keys(\$spec['costSelect']", "if (true) {
            foreach (array_keys(\$spec['costSelect']", 'a caller without cost never gets'],
    ['INJECTION: a leading = + - @ is no longer neutralised (cell rule)', 'lib/Export.php',
        "if (preg_match(self::FORMULA, \$s) === 1 && ", "if (false && preg_match(self::FORMULA, \$s) === 1 && ", 'formula injection is neutralised'],
    ['INJECTION: the cell rule is not applied to the file (HTTP)', 'lib/Export.php',
        "\$s = self::neutralise(\$s);", "", 'hostile cell content'],
    ['INJECTION: a phone number loses the exemption check (every + cell is prefixed)', 'lib/Export.php',
        "&& preg_match(self::PHONE, \$s) !== 1", "", 'formula injection is neutralised'],
    ['SCOPE: the page query forgets the company of the session', 'lib/Export.php',
        "\$filters = ['select' => \$select, 'company_id' => 'eq.' . \$company, 'order' => 'id.asc'", "\$filters = ['select' => \$select, 'order' => 'id.asc'", 'export scope: only the company'],
    ['SCOPE: the company backup reads the settings of any company', 'lib/Export.php',
        "['select' => self::SETTINGS_COLS, 'company_id' => 'eq.' . \$company, 'limit' => '1']", "['select' => self::SETTINGS_COLS, 'limit' => '1']", 'company backup: one valid document'],
    ['SCOPE: the stale-tab company header is not checked', 'lib/Guard.php',
        "if (\$shown !== (string) \$id) {
            throw new ConflictError('You switched company", "if (false) {
            throw new ConflictError('You switched company", 'export scope: only the company'],
    ['RATE LIMIT: exports are no longer counted', 'routes/importexport.php',
        "[\$uid] = \$who();
        Export::throttle(\$uid);
        if (function_exists('set_time_limit')) { @set_time_limit(180); }

        \$token", "[\$uid] = \$who();
        if (function_exists('set_time_limit')) { @set_time_limit(180); }

        \$token", 'export rate limit'],
    ['AUDIT: a list export leaves no audit event', 'routes/importexport.php',
        "Audit::record('export', \$entity,", "if (false) Audit::record('export', \$entity,", 'every export is audited'],
    ['FILE: no UTF-8 BOM', 'routes/importexport.php', "fwrite(\$spool, \"\xEF\xBB\xBF\");", "", 'BOM, content type'],
    ['FILE: not sent as an attachment', 'lib/Export.php', "header('Content-Disposition: attachment; filename=", "header('Content-Disposition: inline; filename=", 'BOM, content type'],
    ['FILE: nosniff dropped', 'lib/Export.php', "header('X-Content-Type-Options: nosniff');
        header('Cache-Control: no-store');
        header('X-Export-Rows", "header('Cache-Control: no-store');
        header('X-Export-Rows", 'BOM, content type'],
    ['PAGING: the page size is ignored (one request asks for everything)', 'lib/Export.php', "'order' => 'id.asc', 'limit' => (string) \$size]", "'order' => 'id.asc']", 'export paging'],
    ['BACKUP: the hash covers something else than the data', 'lib/Export.php', "\$put = static function (string \$s) use (\$spool, \$ctx): void { hash_update(\$ctx, \$s); fwrite(\$spool, \$s); };", "\$put = static function (string \$s) use (\$spool, \$ctx): void { fwrite(\$spool, \$s); };", 'company backup: one valid document'],
    ['LEAK: a file entry carries the storage address under its database name', 'lib/Export.php', "'path' => \$d['storage_path'] ?? null,", "'storage_path' => \$d['storage_path'] ?? null,", 'no key, address or storage URL'],
];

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
