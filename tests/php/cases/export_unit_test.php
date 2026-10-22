<?php
declare(strict_types=1);

// Export library, no server: the CSV cell rule (same cases as js/safe.js), cost columns, file names, the spool format, the backup check.

require_once Env::$apiDir . '/lib/Export.php';

function csvCases(): array
{
    $j = json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/fixtures/csv-injection-cases.json'), true);
    return $j['cases'];
}

t('export cell: formula injection is neutralised exactly as Safe.csvCell does (shared case list)', function () {
    $n = 0;
    foreach (csvCases() as [$in, $out]) {
        T::eq(Export::cell($in), $out, 'cell of ' . json_encode($in));
        $n++;
    }
    T::ok($n >= 30, 'the shared list has its cases: ' . $n);
});

t('export cell: real numbers are not prefixed, a leading plus of a phone number stays (+91)', function () {
    T::eq(Export::cell(-5), '-5', 'negative int');
    T::eq(Export::cell(-1250.5), '-1250.5', 'negative float');
    T::eq(Export::cell(0), '0', 'zero');
    T::eq(Export::cell(true), 'true', 'bool');
    T::eq(Export::cell(null), '', 'null');
    T::eq(Export::cell('+91'), '+91', 'the +91 case');
    T::eq(Export::cell(Export::typed(-500, 'money')), '-500.00', 'a negative money value keeps its minus');
    T::eq(Export::cell(Export::typed('+5', 'text')), '+5', 'a numeric string');
    T::eq(Export::cell("=1+1\n+2"), "\"'=1+1\n+2\"", 'only the START of the cell matters; the quotes keep the line break inside one cell');
});

t('export cell: broken UTF-8 and control characters cannot break the file; a huge text is capped', function () {
    $bad = Export::cell("name \xC3\x28 \xFF end");
    T::ok(mb_check_encoding($bad, 'UTF-8'), 'invalid bytes are replaced, the cell is valid UTF-8');
    T::lacks(Export::cell("a\0b"), "\0", 'NUL removed');
    $big = Export::cell(str_repeat('x', 100000));
    T::ok(mb_strlen($big, 'UTF-8') <= Export::MAX_CELL, 'capped at ' . Export::MAX_CELL . ' characters: ' . mb_strlen($big, 'UTF-8'));
    T::ok(str_ends_with($big, '[truncated]'), 'and says so');
    $bigMb = Export::cell(str_repeat("\u{20B9}", 60000));
    T::ok(mb_strlen($bigMb, 'UTF-8') <= Export::MAX_CELL && mb_check_encoding($bigMb, 'UTF-8'), 'a multi-byte text is cut on a character, not in the middle of one');
    $bigFormula = Export::cell('=' . str_repeat('x', 100000));
    T::ok(str_starts_with($bigFormula, "'="), 'a huge formula is still neutralised');
    T::eq(Export::line(['a', "b\"c", '=x']), "a,\"b\"\"c\",'=x\r\n", 'a line ends with CRLF');
});

t('export typed values: money 2 places, percent and quantity trimmed, bool, list', function () {
    T::eq(Export::typed(1250.5, 'money'), '1250.50', 'money');
    T::eq(Export::typed('18', 'pct'), '18', 'pct');
    T::eq(Export::typed(18.5, 'pct'), '18.5', 'pct 18.5');
    T::eq(Export::typed(2.0, 'qty'), '2', 'qty');
    T::eq(Export::typed(0.125, 'qty'), '0.125', 'qty fraction');
    T::eq(Export::typed(true, 'bool'), 'true', 'bool');
    T::eq(Export::typed(['a', 'b'], 'list'), 'a; b', 'list');
    T::eq(Export::typed(null, 'money'), '', 'null');
    T::eq(Export::typed(['x' => 1], 'json'), '{"x":1}', 'json');
});

t('export columns: a caller without cost never gets a cost column or a cost select; a cost caller does', function () {
    foreach (Export::ENTITIES as $e) {
        foreach (Export::hasLines($e) ? ['header', 'lines'] : ['header'] as $part) {
            foreach (Export::columns($e, $part, false) as $c) {
                T::ok(!str_starts_with($c[2], 'cost.'), "$e/$part without cost has no cost column: {$c[2]}");
            }
        }
    }
    $costCols = static fn (string $e, string $p): array => array_values(array_map(static fn (array $c) => $c[0], array_filter(Export::columns($e, $p, true), static fn (array $c) => str_starts_with($c[2], 'cost.'))));
    T::eq($costCols('quotes', 'header'), ['cost_total', 'default_markup_pct'], 'quotes header cost columns');
    T::eq($costCols('quotes', 'lines'), ['unit_cost', 'markup_applied', 'cost', 'rate_source'], 'quote lines cost columns');
    T::eq($costCols('purchase-orders', 'lines'), ['unit_cost'], 'PO lines');
    T::eq($costCols('prices', 'header'), ['unit_cost'], 'prices');
    T::eq($costCols('bom-templates', 'lines'), ['rate_override', 'fixed_rate', 'markup_pct'], 'template lines');
    T::eq($costCols('pricelists', 'lines'), ['unit_cost'], 'pricelist lines');
    T::eq($costCols('customers', 'header'), [], 'customers have no cost');
    // the SQL select list
    $po = Export::spec('purchase-orders')['children']['items'];
    T::lacks(Export::selectList($po, false), 'unit_cost', 'PO item select without cost');
    T::contains(Export::selectList($po, true), 'unit_cost', 'PO item select with cost');
    T::lacks(Export::selectList(Export::spec('prices'), false), 'unit_cost', 'prices select without cost');
    T::contains(Export::selectList(Export::spec('prices'), true), 'unit_cost', 'prices select with cost');
    T::ok(Export::costOnly('prices') && !Export::costOnly('customers'), 'prices are cost only');
    T::ok(Export::linesNeedCost('pricelists') && !Export::linesNeedCost('quotes'), 'pricelist lines need cost');
});

t('export columns: header columns keep a fixed order and name no secret', function () {
    $names = array_map(static fn (array $c) => $c[0], Export::columns('customers', 'header', true));
    T::eq(array_slice($names, 0, 3), ['id', 'name', 'firm'], 'order');
    foreach (Export::ENTITIES as $e) {
        foreach (Export::columns($e, 'header', true) as $c) {
            T::ok(preg_match('/password|token|secret|storage_path|logo_path/i', $c[0] . ' ' . $c[2]) === 0, "$e column {$c[0]} is not a secret");
        }
    }
});

t('export file names: <entity>_<company-code>_<date>.<ext>, letters digits dot hyphen underscore only', function () {
    T::eq(Export::filename('customers', 'alpha-co', '2026-10-15', 'csv'), 'customers_alpha-co_2026-10-15.csv', 'plain');
    T::eq(Export::filename('x/../y', 'a b"c', '2026-10-15', "c\r\nsv"), 'x_.._y_a_b_c_2026-10-15.c__sv', 'hostile parts are replaced');
    T::eq(Export::companyCode(['id' => 1, 'name' => 'Alpha Co', 'short_code' => 'ALP-1']), 'ALP-1', 'short code wins');
    T::eq(Export::companyCode(['id' => 1, 'name' => 'Alpha Co', 'short_code' => '']), 'alpha-co', 'name slug');
    T::eq(Export::companyCode(['id' => 1, 'name' => 'Alpha Co', 'short_code' => '../../etc']), 'alpha-co', 'a bad short code is ignored');
    T::eq(Export::companyCode(['id' => 7, 'name' => "\u{0928}\u{092E}\u{0938}\u{094D}\u{0924}\u{0947}", 'short_code' => '']), 'company-7', 'a name with no latin letter: company-<id>');
    T::ok(preg_match('/^[a-z0-9-]{1,20}\z/', Export::companyCode(['id' => 1, 'name' => "Evil\r\nCo <script>/../" . str_repeat('x', 50)])) === 1, 'a hostile name becomes a plain code');
    T::ok(preg_match('/^\d{4}-\d{2}-\d{2}\z/', Export::today()) === 1, 'today');
});

t('export schema version names a real migration and is not newer than the newest', function () {
    $files = glob(dirname(__DIR__, 3) . '/db/migrations/*.sql') ?: [];
    $stamps = array_map(static fn (string $f) => substr(basename($f), 0, 14), $files);
    T::ok($stamps !== [], 'migrations found');
    T::ok(in_array(Export::SCHEMA_VERSION, $stamps, true), 'Export::SCHEMA_VERSION is a migration: ' . Export::SCHEMA_VERSION);
    T::ok(Export::SCHEMA_VERSION <= max($stamps), 'not newer than the newest migration');
});

t('export backup check: a good file passes, every kind of damage is seen', function () {
    $data = '{"company":{"id":1},"customers":[{"id":1},{"id":2}],"files":[]}';
    $meta = ['app' => 'box-estimator', 'kind' => 'company-backup', 'counts' => ['customers' => 2, 'files' => 0], 'sha256' => hash('sha256', $data)];
    $good = '{"data":' . $data . ',"meta":' . json_encode($meta) . '}';
    T::eq(Export::verifyBackup($good), ['ok' => true, 'problems' => []], 'good');
    $tampered = str_replace('"id":2', '"id":3', $good);
    T::eq(Export::verifyBackup($tampered)['ok'], false, 'a changed value');
    $short = str_replace('{"id":1},{"id":2}', '{"id":1}', $good);
    T::eq(Export::verifyBackup($short)['ok'], false, 'a lost row');
    T::eq(Export::verifyBackup('{"hello":1}')['ok'], false, 'not a backup');
    T::eq(Export::verifyBackup('{"data":{}')['ok'], false, 'truncated');
    $other = '{"data":' . $data . ',"meta":' . json_encode(['app' => 'other'] + $meta) . '}';
    T::eq(Export::verifyBackup($other)['ok'], false, 'another app');
});
