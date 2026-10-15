<?php
declare(strict_types=1);

// GET export/{entity}, export/company, export/files over HTTP against the fake Supabase: every rule of the S13 job.
// These tests run on their own API servers (PAGE_SIZE 100, own rate-limit folder) so they never use up the default server's minute.

require_once Env::$apiDir . '/lib/Export.php';

const EXP_T0 = '2026-10-01T00:00:00.000000+00:00';

function expBase(): string
{
    return Env::apiWith('exp', ['PAGE_SIZE' => '100', 'EXPORT_RATE_PER_MIN' => '1000', 'EXPORT_RATE_DIR' => Env::$tmp . '/rl-exp']);
}

function expAs(string $who, ?string $base = null): Client
{
    $c = new Client($base ?? expBase());
    $r = $c->login(Env::email($who), Env::PASSWORDS[$who]);
    if ($r->status !== 200) { throw new RuntimeException("login of $who failed: HTTP {$r->status}"); }
    return $c;
}

/** CSV text -> rows (BOM removed). */
function expCsv(string $raw): array
{
    if (str_starts_with($raw, "\xEF\xBB\xBF")) { $raw = substr($raw, 3); }
    $h = fopen('php://memory', 'w+b');
    fwrite($h, $raw);
    rewind($h);
    $rows = [];
    while (($r = fgetcsv($h, 0, ',', '"', '')) !== false) { $rows[] = $r; }
    fclose($h);
    return $rows;
}

/** CSV text -> list of assoc rows. */
function expTable(Res $r): array
{
    $rows = expCsv($r->raw);
    $head = array_shift($rows);
    return array_map(static fn (array $row): array => array_combine($head, $row), $rows);
}

function expSeed(): void
{
    $u = Env::UID;
    $row = static fn (int $company, array $x): array => $x + ['company_id' => $company, 'created_at' => EXP_T0, 'updated_at' => EXP_T0, 'created_by' => $u['manager']];
    Env::ctl('seed', ['tables' => [
        'customers' => [
            $row(1, ['id' => 3, 'name' => '=HYPERLINK("http://evil.test","click")', 'firm' => '@cmd', 'phone' => '+91 98765 43210', 'phone2' => '-1+1', 'email' => '+x@y.test', 'city' => "\t=1", 'state' => "\r=2",
                'notes' => "line one\nline two, with \"quotes\"", 'tags' => ['a', 'b;c'], 'credit_limit' => 1234.5, 'gstin' => '', 'is_active' => true, 'country' => 'India']),
            $row(2, ['id' => 4, 'name' => 'Other Company Customer', 'gstin' => '', 'is_active' => true]),
        ],
        'brands' => [$row(1, ['id' => 3, 'code' => 'x', 'name' => 'Seeded Two', 'category' => 'Primary', 'note' => '', 'is_active' => true, 'sort_order' => 2])],
        'products' => [$row(1, ['id' => 2, 'code' => 'p2', 'name' => 'Cable 4 sq mm', 'size' => '4', 'spec' => '', 'category_id' => 1, 'unit_id' => 1, 'is_active' => true, 'sort_order' => 2])],
        'product_categories' => [$row(1, ['id' => 1, 'name' => 'AC', 'sort_order' => 1])],
        'bom_groups' => [$row(1, ['id' => 1, 'name' => 'DCDB', 'sort_order' => 1])],
        'quotes' => [
            $row(1, ['id' => 1, 'qno' => 'Q-0001', 'qno_manual' => false, 'revision' => 2, 'status' => 'won', 'title' => 'Roof plant', 'customer_id' => 1, 'customer_name' => 'Seeded Customer', 'customer_snapshot' => [],
                'project' => '', 'site' => '', 'quote_date' => '2026-10-02', 'terms' => '', 'delivery' => '', 'validity' => '30 Days', 'note' => '', 'freight' => 100, 'other_charges' => 0,
                'discount_type' => 'percent', 'discount_value' => 0, 'discount_base' => 'subtotal', 'gst_enabled' => true, 'gst_rate' => 18, 'subtotal' => 1000, 'discount_amount' => 0, 'taxable' => 1100,
                'gst_amount' => 198, 'grand_total' => 1298, 'round_off' => 0, 'payable' => 1298]),
            $row(1, ['id' => 2, 'qno' => 'Q-0002', 'status' => 'draft', 'title' => '+SUM(1)', 'customer_name' => 'User Customer', 'quote_date' => '2026-10-03', 'subtotal' => 500, 'taxable' => 500, 'gst_amount' => 90,
                'grand_total' => 590, 'payable' => 590, 'customer_snapshot' => []]),
            $row(2, ['id' => 3, 'qno' => 'Q-0001', 'status' => 'sent', 'title' => 'Company two quote', 'customer_name' => 'Other', 'quote_date' => '2026-10-04', 'payable' => 77777, 'customer_snapshot' => []]),
        ],
        'quote_costs' => [$row(1, ['quote_id' => 1, 'cost_total' => 700, 'default_markup_pct' => 20]), $row(2, ['quote_id' => 3, 'cost_total' => 55555, 'default_markup_pct' => 20])],
        'quote_boms' => [
            $row(1, ['id' => 1, 'quote_id' => 1, 'line_no' => 1, 'name' => 'Box A', 'template_name' => '', 'qty' => 2, 'specs' => '', 'unit_sell' => 500, 'amount' => 1000]),
            $row(2, ['id' => 2, 'quote_id' => 3, 'line_no' => 1, 'name' => 'Box Z', 'qty' => 1, 'unit_sell' => 77777, 'amount' => 77777]),
        ],
        'quote_bom_costs' => [$row(1, ['quote_bom_id' => 1, 'markup_pct' => null, 'markup_applied' => 20, 'unit_cost' => 350, 'cost' => 700])],
        'quote_items' => [
            $row(1, ['id' => 1, 'quote_id' => 1, 'quote_bom_id' => 1, 'line_no' => 1, 'product_id' => 1, 'brand_id' => 1, 'product_name' => '=cmd|calc', 'brand_name' => 'Alpha Brand', 'spec' => '', 'size' => '', 'unit' => 'Nos', 'qty' => 2, 'unit_sell' => 100, 'amount' => 200, 'price_missing' => false, 'note' => '']),
            $row(1, ['id' => 2, 'quote_id' => 1, 'quote_bom_id' => 1, 'line_no' => 2, 'product_id' => 2, 'brand_id' => 3, 'product_name' => 'Cable 4 sq mm', 'brand_name' => 'Seeded Two', 'spec' => '', 'size' => '4', 'unit' => 'Mtr', 'qty' => 10.5, 'unit_sell' => 80, 'amount' => 840, 'price_missing' => false, 'note' => 'a,b']),
            $row(2, ['id' => 3, 'quote_id' => 3, 'quote_bom_id' => 2, 'line_no' => 1, 'product_id' => 9, 'brand_id' => 9, 'product_name' => 'Company Two Item', 'brand_name' => 'Beta Brand', 'qty' => 1, 'unit_sell' => 77777, 'amount' => 77777]),
        ],
        'quote_item_costs' => [
            $row(1, ['quote_item_id' => 1, 'unit_cost' => 80, 'markup_pct' => null, 'markup_applied' => 20, 'cost' => 160, 'rate_source' => 'matrix']),
            $row(1, ['quote_item_id' => 2, 'unit_cost' => 51.43, 'markup_pct' => null, 'markup_applied' => 20, 'cost' => 540, 'rate_source' => 'manual']),
        ],
        'quote_notes' => [$row(1, ['id' => 1, 'quote_id' => 1, 'note' => 'Called the customer', 'author_name' => 'Manager', 'void_at' => null])],
        'v_invoices' => [
            $row(1, ['id' => 1, 'quote_id' => 1, 'qno' => 'Q-0001', 'invoice_no' => 'INV/2026-27/0001', 'fy' => '2026-27', 'seq' => 1, 'invoice_date' => '2026-10-05', 'due_date' => '2026-10-20', 'customer_id' => 1,
                'customer_name' => 'Seeded Customer', 'customer_snapshot' => [], 'title' => 'Roof plant', 'amount' => 1298, 'grand_total' => 1298, 'paid_amount' => 500, 'balance' => 798, 'status' => 'partial', 'is_overdue' => false,
                'overdue_days' => 0, 'note' => '']),
            $row(2, ['id' => 2, 'quote_id' => 3, 'qno' => 'Q-0001', 'invoice_no' => 'INV/2026-27/0001', 'fy' => '2026-27', 'seq' => 1, 'amount' => 77777, 'customer_name' => 'Other', 'status' => 'unpaid']),
        ],
        'invoice_payments' => [
            $row(1, ['id' => 1, 'invoice_id' => 1, 'paid_on' => '2026-10-06', 'amount' => 600, 'mode' => 'UPI', 'reference' => '=REF1', 'note' => '', 'reversal_of' => null]),
            $row(1, ['id' => 2, 'invoice_id' => 1, 'paid_on' => '2026-10-07', 'amount' => -100, 'mode' => 'UPI', 'reference' => '', 'note' => 'wrong amount', 'reversal_of' => 1]),
        ],
        'purchase_orders' => [
            $row(1, ['id' => 1, 'quote_id' => 1, 'qno' => 'Q-0001', 'po_no' => 'PO/2026-27/0001', 'fy' => '2026-27', 'seq' => 3, 'po_date' => '2026-10-06', 'status' => 'pending', 'customer_name' => 'Seeded Customer', 'title' => '', 'note' => '', 'quote_changed' => false]),
            $row(2, ['id' => 2, 'quote_id' => 3, 'qno' => 'Q-0001', 'po_no' => 'PO/2026-27/0009', 'fy' => '2026-27', 'seq' => 9, 'po_date' => '2026-10-06', 'status' => 'pending']),
        ],
        'po_items' => [
            $row(1, ['id' => 1, 'po_id' => 1, 'line_no' => 1, 'product_id' => 1, 'brand_id' => 1, 'product_name' => 'MCB', 'brand_name' => 'Alpha Brand', 'unit' => 'Nos', 'qty' => 2, 'unit_cost' => 80, 'received_qty' => 0, 'vendor' => '+evil', 'po_note' => '', 'note' => '']),
            $row(1, ['id' => 2, 'po_id' => 1, 'line_no' => 2, 'product_id' => 2, 'brand_id' => 3, 'product_name' => 'Cable', 'brand_name' => 'Seeded Two', 'unit' => 'Mtr', 'qty' => 10.5, 'unit_cost' => 51.43, 'received_qty' => 5.25, 'vendor' => '', 'po_note' => '', 'note' => '']),
        ],
        'pricelists' => [$row(1, ['id' => 1, 'name' => 'Wholesale', 'kind' => 'Wholesale', 'category_id' => 1, 'brand_id' => 1, 'valid_from' => null, 'valid_to' => null, 'notes' => '', 'is_active' => true])],
        'pricelist_prices' => [$row(1, ['pricelist_id' => 1, 'brand_id' => 1, 'product_id' => 1, 'unit_cost' => 160])],
        'pricelist_assignments' => [$row(1, ['pricelist_id' => 1, 'customer_id' => 2])],
        'bom_templates' => [$row(1, ['id' => 1, 'code' => 'dcdb', 'name' => 'DCDB 2in2out', 'group_id' => 1, 'specs' => '', 'tags' => ['dc'], 'is_active' => true])],
        'bom_template_items' => [$row(1, ['id' => 1, 'template_id' => 1, 'line_no' => 1, 'product_id' => 1, 'brand_id' => 1, 'qty' => 2, 'note' => ''])],
        'bom_template_item_costs' => [$row(1, ['item_id' => 1, 'rate_override' => 900, 'fixed_rate' => false, 'markup_pct' => null])],
        'customer_documents' => [
            $row(1, ['id' => 1, 'customer_id' => 2, 'doc_type' => 'GST', 'title' => 'GST cert', 'storage_path' => '1/customers/2/11111111-1111-4111-8111-111111111111.pdf', 'mime_type' => 'application/pdf', 'size_bytes' => 1234,
                'sha256' => str_repeat('ab', 32), 'note' => '', 'void_at' => null, 'void_reason' => null]),
            $row(1, ['id' => 2, 'customer_id' => 2, 'doc_type' => 'PAN', 'title' => 'old', 'storage_path' => '1/customers/2/22222222-2222-4222-8222-222222222222.png', 'mime_type' => 'image/png', 'size_bytes' => 99,
                'sha256' => str_repeat('cd', 32), 'note' => '', 'void_at' => EXP_T0, 'void_reason' => 'wrong']),
            $row(2, ['id' => 3, 'customer_id' => 4, 'doc_type' => 'GST', 'title' => 'other', 'storage_path' => '2/customers/4/33333333-3333-4333-8333-333333333333.pdf', 'mime_type' => 'application/pdf', 'size_bytes' => 5, 'sha256' => str_repeat('ef', 32)]),
        ],
        'audit_log' => [
            ['id' => 1, 'company_id' => 1, 'at' => EXP_T0, 'actor' => $u['manager'], 'username' => 'Manager', 'source' => 'api', 'action' => 'create', 'entity' => 'brands', 'entity_id' => '3', 'detail' => ['name' => 'Seeded Two']],
            ['id' => 2, 'company_id' => 1, 'at' => EXP_T0, 'actor' => $u['manager'], 'username' => 'Manager', 'source' => 'db', 'action' => 'update', 'entity' => 'quotes', 'entity_id' => '1', 'detail' => []],
            ['id' => 3, 'company_id' => 2, 'at' => EXP_T0, 'actor' => $u['manager'], 'username' => 'Manager', 'source' => 'api', 'action' => 'create', 'entity' => 'brands', 'entity_id' => '9', 'detail' => ['name' => 'Company two secret']],
        ],
    ]]);
    Env::setRow('company_settings', ['company_id' => 1], ['logo_path' => '1/logo/44444444-4444-4444-8444-444444444444.png', 'gst_rate' => 18]);
    Env::setRow('companies', ['id' => 1], ['short_code' => 'ALP-1']);
    Env::setRow('prices', ['brand_id' => 1, 'product_id' => 1], ['id' => 1]);          // the base fixture's price row has no id; the real table always has one
}

/** The audit rows of the previous test's last request are written a moment after its answer. */
function expSettle(): void { usleep(500000); }

/** The data requests of the log that read a table (GET /rest/v1/<table>). */
function expReads(string $table): array
{
    return array_values(array_filter(Env::dataLog(), static fn ($e) => $e['m'] === 'GET' && $e['p'] === '/rest/v1/' . $table));
}

const EXP_LISTS = ['customers', 'quotes', 'invoices', 'purchase-orders', 'brands', 'products', 'prices', 'pricelists', 'bom-templates', 'activity'];

t('export: role user is refused everywhere before the database is touched; anonymous is 401', function () {
    expSeed();
    $u = expAs('user');
    Env::clearLog();
    foreach (array_merge(EXP_LISTS, ['users']) as $e) {
        T::status($u->get("export/$e"), 403, "user export/$e");
        T::status($u->get("export/$e?format=json"), 403, "user export/$e json");
    }
    T::status($u->get('export/quotes?part=lines'), 403, 'user lines');
    T::status($u->get('export/company'), 403, 'user company backup');
    T::status($u->get('export/files'), 403, 'user files manifest');
    T::eq(Env::dataLog(), [], 'not one data request reached the database');
    $anon = new Client(expBase());
    foreach (['export/customers', 'export/company', 'export/files'] as $p) { T::status($anon->get($p), 401, "anonymous $p"); }
    T::eq(Env::dataLog(), [], 'nor for a visitor');
});

t('export: a manager takes every list but users, the company backup and the files list; an admin takes all', function () {
    expSeed();
    $m = expAs('manager');
    foreach (EXP_LISTS as $e) {
        T::status($m->get("export/$e"), 200, "manager export/$e csv");
        T::status($m->get("export/$e?format=json"), 200, "manager export/$e json");
    }
    expSettle();
    Env::clearLog();
    T::status($m->get('export/users'), 403, 'manager users');
    T::status($m->get('export/company'), 403, 'manager company backup');
    T::status($m->get('export/files'), 403, 'manager files');
    T::eq(Env::dataLog(), [], 'refused before any data request');
    $a = expAs('admin');
    foreach (array_merge(EXP_LISTS, ['users']) as $e) { T::status($a->get("export/$e"), 200, "admin export/$e"); }
    T::status($a->get('export/company'), 200, 'admin company');
    T::status($a->get('export/files'), 200, 'admin files');
});

t('export csv: BOM, content type, attachment name, nosniff, length, row count header; defaults to csv', function () {
    expSeed();
    $m = expAs('manager');
    $r = $m->get('export/brands');
    T::status($r, 200, 'brands');
    T::ok(str_starts_with($r->raw, "\xEF\xBB\xBF"), 'UTF-8 BOM first');
    T::eq($r->headers['content-type'], 'text/csv; charset=utf-8', 'content type');
    T::eq($r->headers['x-content-type-options'], 'nosniff', 'nosniff');
    T::eq((int) $r->headers['content-length'], strlen($r->raw), 'content length is the real size');
    T::eq($r->headers['x-export-rows'], '2', 'row count header (2 brands of company 1)');
    T::ok(preg_match('/^attachment; filename="brands_ALP-1_\d{4}-\d{2}-\d{2}\.csv"\z/', $r->headers['content-disposition']) === 1, 'attachment + filename pattern: ' . $r->headers['content-disposition']);
    T::contains($r->headers['content-disposition'], 'brands_ALP-1_' . Export::today(), 'dated today (India)');
    T::eq($r->headers['cache-control'], 'no-store', 'not cached');
    $same = $m->get('export/brands?format=csv');
    T::eq($same->raw, $r->raw, '?format=csv is the default');
    $rows = expCsv($r->raw);
    T::eq($rows[0], ['id', 'code', 'name', 'category', 'note', 'is_active', 'sort_order', 'created_at', 'updated_at'], 'header row');
    T::eq(count($rows), 3, 'header + 2 brands of company 1');
    foreach (['export/brands?format=xml', 'export/nothing', 'export/brands?x=1', 'export/brands?company_id=2', 'export/brands?format=json&part=lines', 'export/brands?part=lines', 'export/quotes?part=banana'] as $bad) {
        T::status($m->get($bad), 400, $bad);
    }
});

t('export json: object with entity, company, count and rows', function () {
    expSeed();
    $m = expAs('manager');
    $r = $m->get('export/brands?format=json');
    T::eq($r->headers['content-type'], 'application/json; charset=utf-8', 'json type');
    T::contains($r->headers['content-disposition'], '.json"', 'json name');
    $j = $r->json();
    T::eq(array_keys($j), ['entity', 'company', 'exported_at', 'rows', 'count'], 'keys');
    T::eq([$j['entity'], $j['company']['id'], $j['count'], count($j['rows'])], ['brands', 1, 2, 2], 'brands of company 1');
    T::eq(array_slice(array_keys($j['rows'][0]), 0, 4), ['id', 'code', 'name', 'category'], 'row keys follow the spec order');
    T::eq(array_diff(array_keys($j['rows'][0]), array_keys(Export::spec('brands')['cols'])), [], 'and nothing else');
    $q = $m->get('export/quotes?format=json')->json();
    T::eq($q['count'], 2, 'two quotes of company 1');
    T::eq(count($q['rows'][0]['boms']), 1, 'nested BOMs');
    T::eq(count($q['rows'][0]['boms'][0]['items']), 2, 'nested items');
    T::eq($q['rows'][0]['cost']['cost_total'], 700, 'quote cost for a cost role');
    T::eq($q['rows'][0]['boms'][0]['items'][0]['cost']['rate_source'], 'matrix', 'item cost');
    T::eq($q['rows'][1]['boms'], [], 'a quote with no BOMs has an empty list');
    $raw = $m->get('export/customers?format=json')->raw;
    T::lacks($raw, '<', 'no raw < in JSON (HEX_TAG)');
});

t('export scope: only the company of the session; the browser cannot name another; a switch changes it', function () {
    expSeed();
    $m = expAs('manager');
    foreach (EXP_LISTS as $e) {
        Env::clearLog();
        $raw = $m->get("export/$e?format=json")->raw;
        foreach (['Other Company Customer', 'Company two', 'Company Two Item', '77777', 'Company two secret', 'PO/2026-27/0009'] as $leak) { T::lacks($raw, $leak, "$e holds nothing of company 2 ($leak)"); }
        foreach (Env::dataLog() as $en) {
            if ($en['m'] === 'GET' && !in_array($en['p'], ['/rest/v1/companies'], true)) {
                T::eq($en['q']['company_id'] ?? null, 'eq.1', "$e: GET {$en['p']} is scoped to the session's company");
            }
        }
    }
    $stale = expAs('manager');
    $stale->company = 2;
    Env::clearLog();
    T::status($stale->get('export/customers'), 409, 'a tab that shows company 2 while the session is on 1');
    T::eq(Env::dataLog(), [], 'refused before any data request');
    $noHeader = expAs('manager');
    $noHeader->company = null;
    T::status($noHeader->get('export/customers'), 400, 'the company header is required');
    T::status($m->get('export/customers?company=2'), 400, 'a company in the query is refused');
    T::status($m->post('companies/switch', ['company_id' => 2]), 200, 'switch to company 2');
    $c2 = expTable($m->get('export/customers'));
    T::eq(array_column($c2, 'name'), ['Other Company Customer'], 'company 2 customers');
    T::contains($m->get('export/customers')->headers['content-disposition'], 'customers_', 'named after the company');
    T::eq(array_column(expTable($m->get('export/quotes')), 'qno'), ['Q-0001'], 'company 2 quotes');
    T::eq(array_column(expTable($m->get('export/quotes')), 'payable'), ['77777.00'], 'company 2 money');
    T::status($m->post('companies/switch', ['company_id' => 3]), 200, 'switch to the archived company');
    T::status($m->get('export/customers'), 200, 'an archived company can still be exported (read only)');
    T::eq(count(expCsv($m->get('export/customers')->raw)), 1, 'with no rows: the header only');
});

t('export cost: cost columns are in the cost roles\' files and nowhere else; money keeps two places', function () {
    expSeed();
    $m = expAs('manager');
    $h = expTable($m->get('export/quotes'));
    T::eq([$h[0]['cost_total'], $h[0]['default_markup_pct'], $h[0]['payable'], $h[0]['gst_rate']], ['700.00', '20', '1298.00', '18'], 'quote header with cost');
    T::eq($h[1]['cost_total'], '', 'a quote without a cost row: empty, not zero');
    $l = expTable($m->get('export/quotes?part=lines'));
    T::eq(count($l), 2, 'two line rows (the quote with no BOM has none)');
    T::eq([$l[0]['qno'], $l[0]['bom_name'], $l[0]['bom_qty'], $l[0]['line_no'], $l[0]['unit_cost'], $l[0]['rate_source']], ['Q-0001', 'Box A', '2', '1', '80.00', 'matrix'], 'line 1');
    T::eq([$l[1]['qty'], $l[1]['unit_sell'], $l[1]['amount'], $l[1]['unit_cost'], $l[1]['cost']], ['10.5', '80.00', '840.00', '51.43', '540.00'], 'line 2 numbers');
    $p = expTable($m->get('export/prices'));
    T::eq(array_column($p, 'unit_cost'), ['175.00'], 'price matrix cost');
    T::eq(array_column($p, 'brand'), ['Alpha Brand'], 'with names');
    $po = expTable($m->get('export/purchase-orders?part=lines'));
    T::eq(array_column($po, 'unit_cost'), ['80.00', '51.43'], 'PO lines carry the frozen cost');
    T::eq(array_column($po, 'received_qty'), ['0', '5.25'], 'received quantity');
    $t = expTable($m->get('export/bom-templates?part=lines'));
    T::eq([$t[0]['template'], $t[0]['product'], $t[0]['brand'], $t[0]['qty'], $t[0]['rate_override'], $t[0]['fixed_rate']], ['DCDB 2in2out', 'MCB', 'Alpha Brand', '2', '900.00', 'false'], 'template line with names and cost');
    $pl = expTable($m->get('export/pricelists?part=lines'));
    T::eq([$pl[0]['pricelist'], $pl[0]['brand'], $pl[0]['unit_cost']], ['Wholesale', 'Alpha Brand', '160.00'], 'pricelist lines');
    $plh = expTable($m->get('export/pricelists'));
    T::eq([$plh[0]['category'], $plh[0]['brand'], $plh[0]['customer_ids']], ['AC', 'Alpha Brand', '2'], 'pricelist header with names and assigned customers');
});

t('export: one CSV row per payment / per item for the lines part; the header part has the document totals once', function () {
    expSeed();
    $m = expAs('manager');
    $inv = expTable($m->get('export/invoices'));
    T::eq(count($inv), 1, 'one invoice of company 1');
    T::eq([$inv[0]['invoice_no'], $inv[0]['amount'], $inv[0]['paid_amount'], $inv[0]['balance'], $inv[0]['status']], ['INV/2026-27/0001', '1298.00', '500.00', '798.00', 'partial'], 'invoice header');
    $pay = expTable($m->get('export/invoices?part=lines'));
    T::eq(array_column($pay, 'amount'), ['600.00', '-100.00'], 'payments, the reversal keeps its minus (not a formula)');
    T::eq(array_column($pay, 'reference'), ["'=REF1", ''], 'a reference starting with = is neutralised');
    T::eq(array_column($pay, 'reversal_of'), ['', '1'], 'reversal link');
    $jinv = $m->get('export/invoices?format=json')->json();
    T::eq(count($jinv['rows'][0]['payments']), 2, 'json nests the payments');
    $act = expTable($m->get('export/activity'));
    $act = array_values(array_filter($act, static fn (array $x) => (int) $x['id'] <= 3));
    T::eq(array_column($act, 'action'), ['create', 'update'], 'activity of company 1 only');
    T::eq($act[1]['detail'], '{}', 'an empty detail is {} in the CSV');
    $aj = $m->get('export/activity?format=json')->json();
    T::eq($aj['rows'][1]['detail'], [], 'and an empty object in JSON');
    T::contains($m->get('export/activity?format=json')->raw, '"detail":{}', 'written as an object');
});

t('export csv: hostile cell content cannot become a formula, a second cell or a second line', function () {
    expSeed();
    $m = expAs('manager');
    $r = $m->get('export/customers');
    $rows = expTable($r);
    $evil = array_values(array_filter($rows, static fn (array $x) => $x['id'] === '3'))[0];
    T::eq($evil['name'], '\'=HYPERLINK("http://evil.test","click")', 'formula name gets the apostrophe');
    T::eq($evil['firm'], "'@cmd", '@');
    T::eq($evil['phone'], '+91 98765 43210', 'the phone keeps its plus');
    T::eq($evil['phone2'], "'-1+1", 'a minus formula');
    T::eq($evil['email'], "'+x@y.test", 'a plus that is not a phone');
    T::eq($evil['city'], "'\t=1", 'a leading tab');
    T::eq($evil['state'], "'\r=2", 'a leading CR');
    T::eq($evil['notes'], "line one\nline two, with \"quotes\"", 'line break, comma and quotes stay inside one cell');
    T::eq($evil['tags'], 'a; b;c', 'tags are one cell');
    T::eq($evil['credit_limit'], '1234.50', 'money');
    foreach ($rows as $row) {
        foreach ($row as $k => $v) {
            if ($v !== '' && preg_match('/^[\s\x{a0}\x{200b}]*[=+\-@]/u', $v) === 1 && preg_match('/^[+\-]?\d[\d.eE+\-]*\z/', $v) !== 1 && preg_match('/^\+\s?\d[\d\s.\-()]*\z/', $v) !== 1) {
                T::fail("cell $k of customer {$row['id']} starts like a formula: " . json_encode($v));
            }
            T::ok(true, 'cell checked');
        }
    }
    foreach (['quotes', 'purchase-orders', 'invoices', 'products'] as $e) {
        foreach (['header', 'lines'] as $part) {
            if ($part === 'lines' && !Export::hasLines($e)) { continue; }
            $x = $m->get("export/$e?part=$part");
            foreach (expCsv($x->raw) as $row) {
                foreach ($row as $v) {
                    if ($v !== '' && preg_match('/^[=@]/', $v) === 1) { T::fail("$e/$part has a cell starting with = or @: " . json_encode($v)); }
                    if ($v !== '' && preg_match('/^[+\-]/', $v) === 1 && preg_match('/^[+\-]?\d[\d.eE+\-]*\z/', $v) !== 1) { T::fail("$e/$part has a +/- formula cell: " . json_encode($v)); }
                }
            }
        }
    }
    $q = expTable($m->get('export/quotes'));
    T::eq($q[1]['title'], "'+SUM(1)", 'a quote title');
    $lines = expTable($m->get('export/quotes?part=lines'));
    T::eq($lines[0]['product_name'], "'=cmd|calc", 'a product name on a quote line');
    T::eq($lines[1]['note'], 'a,b', 'a comma is quoted, not a new cell');
    $json = $m->get('export/customers?format=json')->json();
    T::eq(array_values(array_filter($json['rows'], static fn ($x) => $x['id'] === 3))[0]['name'], '=HYPERLINK("http://evil.test","click")', 'JSON keeps the original text (it is data, not a spreadsheet)');
});

t('export csv: a huge text cell is capped, JSON keeps it whole', function () {
    expSeed();
    Env::setRow('customers', ['id' => 3], ['notes' => str_repeat('n', 120000)]);
    $m = expAs('manager');
    $rows = expTable($m->get('export/customers'));
    $evil = array_values(array_filter($rows, static fn (array $x) => $x['id'] === '3'))[0];
    T::ok(mb_strlen($evil['notes'], 'UTF-8') <= Export::MAX_CELL, 'capped: ' . mb_strlen($evil['notes'], 'UTF-8'));
    T::ok(str_ends_with($evil['notes'], '[truncated]'), 'marked');
    $j = $m->get('export/customers?format=json')->json();
    T::eq(strlen(array_values(array_filter($j['rows'], static fn ($x) => $x['id'] === 3))[0]['notes']), 120000, 'JSON is complete');
});

t('export paging: more rows than PAGE_SIZE come in pages of PAGE_SIZE, in order, none lost or doubled', function () {
    $rows = [];
    for ($i = 1; $i <= 250; $i++) { $rows[] = ['id' => 1000 + $i, 'company_id' => 1, 'name' => sprintf('Bulk %03d', $i), 'gstin' => '', 'is_active' => true, 'created_at' => EXP_T0, 'updated_at' => EXP_T0]; }
    Env::ctl('seed', ['tables' => ['customers' => $rows]]);
    $m = expAs('manager');
    Env::clearLog();
    $r = $m->get('export/customers');
    T::status($r, 200, 'export');
    $t = expTable($r);
    T::eq(count($t), 252, '250 + the 2 seeded customers');
    $ids = array_map('intval', array_column($t, 'id'));
    T::eq($ids, array_values(array_unique($ids)), 'no row twice');
    $sorted = $ids; sort($sorted);
    T::eq($ids, $sorted, 'ascending by id');
    T::eq($r->headers['x-export-rows'], '252', 'row count header');
    $reads = expReads('customers');
    T::eq(count($reads), 3, 'three requests: 100 + 100 + 52');
    foreach ($reads as $i => $e) {
        T::eq($e['q']['limit'], '100', "page " . ($i + 1) . ' asks for PAGE_SIZE rows');
        T::eq($e['q']['order'], 'id.asc', 'ordered by id');
    }
    T::ok(!isset($reads[0]['q']['id']) && str_starts_with($reads[1]['q']['id'], 'gt.') && str_starts_with($reads[2]['q']['id'], 'gt.'), 'later pages continue after the last id (keyset)');
    // children are read for a few parents at a time, not for the whole list
    $q = [];
    for ($i = 1; $i <= 120; $i++) { $q[] = ['id' => 500 + $i, 'company_id' => 1, 'qno' => 'Q-' . (500 + $i), 'status' => 'draft', 'title' => '', 'payable' => 1, 'created_at' => EXP_T0, 'updated_at' => EXP_T0]; }
    Env::ctl('seed', ['tables' => ['quotes' => $q]]);
    Env::clearLog();
    T::eq(count(expTable($m->get('export/quotes'))), 120, 'quotes: 120');
    foreach (expReads('quote_boms') as $e) {
        T::ok(substr_count($e['q']['quote_id'] ?? '', ',') < 150, 'the in() list of a children request is short: ' . strlen($e['q']['quote_id'] ?? ''));
    }
    T::ok(count(expReads('quote_boms')) >= 3, 'children are fetched in several small requests');
});

t('export: a database error half way is a clean 500, never a half file with a 200', function () {
    expSeed();
    $m = expAs('manager');
    Env::failNext('#GET /rest/v1/quote_items#', 500, ['message' => 'relation "estimator.quote_items" exploded at /var/www/api/lib/Supabase.php:99']);
    $r = $m->get('export/quotes?part=lines');
    T::status($r, 500, 'the failure');
    T::contains($r->error(), 'Something went wrong', 'a plain sentence');
    T::lacks($r->raw, 'quote_items', 'nothing about the table');
    T::lacks($r->raw, '/var/www', 'no path');
    T::ok(!isset($r->headers['content-disposition']), 'no attachment was started');
    T::status($m->get('export/quotes?part=lines'), 200, 'and the next try works');
});

t('export: every export is audited with the entity and the row count', function () {
    expSeed();
    $m = expAs('manager');
    Env::clearLog();
    $m->get('export/brands');
    $m->get('export/quotes?part=lines');
    $m->get('export/customers?format=json');
    T::ok(in_array('export', Env::auditActions(), true), 'an export event reached audit_log');
    $rows = [];
    for ($i = 0; $i < 30 && count($rows) < 3; $i++) {
        $rows = [];
        foreach (Env::log() as $e) {
            if (($e['p'] ?? '') === '/rest/v1/audit_log' && $e['m'] === 'POST') {
                foreach ((array) $e['body'] as $row) { if (($row['action'] ?? '') === 'export') { $rows[] = $row; } }
            }
        }
        usleep(100000);
    }
    T::eq(count($rows), 3, 'three events');
    $by = [];
    foreach ($rows as $row) { $by[$row['entity'] . '/' . $row['detail']['format'] . '/' . $row['detail']['part']] = $row; }
    T::eq($by['brands/csv/header']['detail']['rows'], 2, 'brands: 2 rows');
    T::eq($by['quotes/csv/lines']['detail']['rows'], 2, 'quote lines: 2 rows');
    T::eq($by['customers/json/header']['detail']['rows'], 3, 'customers: 3 rows');
    T::eq($by['brands/csv/header']['company_id'], 1, 'in the active company');
    foreach ($rows as $row) { T::lacks(json_encode($row), '=HYPERLINK', 'no cell content in the audit detail'); }
    $a = expAs('admin');
    Env::clearLog();
    $a->get('export/company');
    T::ok(in_array('export', Env::auditActions(), true), 'the company backup is audited too');
});

t('export rate limit: the 4th export in a minute is 429 with Retry-After; another person is not affected', function () {
    expSeed();
    $base = Env::apiWith('exp-rl', ['PAGE_SIZE' => '100', 'EXPORT_RATE_PER_MIN' => '3', 'EXPORT_RATE_DIR' => Env::$tmp . '/rl-exp-limit']);
    $m = expAs('manager', $base);
    foreach ([1, 2, 3] as $n) { T::status($m->get('export/brands'), 200, "export $n"); }
    Env::clearLog();
    $r = $m->get('export/brands');
    T::status($r, 429, 'export 4');
    T::ok((int) ($r->headers['retry-after'] ?? 0) >= 1 && (int) $r->headers['retry-after'] <= 60, 'Retry-After: ' . ($r->headers['retry-after'] ?? 'none'));
    T::contains($r->error(), 'Too many exports', 'plain sentence');
    T::eq(expReads('brands'), [], 'the refused call read nothing');
    T::status($m->get('export/customers?format=json'), 429, 'the limit is per person, not per list');
    T::status(expAs('admin', $base)->get('export/brands'), 200, 'an administrator has an own minute');
    T::status(expAs('manager', $base)->get('export/brands'), 429, 'a second sign-in of the same manager shares the minute');
    T::status($m->get('export/nothing'), 400, 'a bad request does not use the minute');
});

t('export: no key, address or storage URL in any export; the files list names paths, never URLs', function () {
    expSeed();
    $a = expAs('admin');
    $fakeHost = parse_url(Env::$fakeBase, PHP_URL_HOST) . ':' . parse_url(Env::$fakeBase, PHP_URL_PORT);
    foreach (array_merge(EXP_LISTS, ['users', 'company', 'files']) as $e) {
        foreach ($e === 'company' || $e === 'files' ? [''] : ['', '?format=json'] as $q) {
            $r = $a->get("export/$e$q");
            T::status($r, 200, "export/$e$q");
            foreach (['test-anon-key', 'test-service-key', 'service_role', 'SUPABASE_', $fakeHost, '/rest/v1', '/storage/v1', 'supabase.co', 'storage_path', 'logo_path', 'password', 'refresh_token', 'access_token', 'eyJ'] as $needle) {
                T::lacks($r->raw, $needle, "export/$e$q has no '$needle'");
            }
        }
    }
    $f = $a->get('export/files')->json();
    T::eq($f['kind'], 'files-manifest', 'kind');
    T::eq($f['count'], 3, 'logo + 2 documents (one void) of company 1, none of company 2');
    T::eq(array_column($f['files'], 'kind'), ['logo', 'customer_document', 'customer_document'], 'kinds');
    T::eq($f['files'][0]['path'], '1/logo/44444444-4444-4444-8444-444444444444.png', 'logo path');
    T::eq($f['files'][0]['mime_type'], 'image/png', 'logo type from the extension');
    T::eq([$f['files'][1]['size_bytes'], $f['files'][1]['sha256'], $f['files'][1]['mime_type']], [1234, str_repeat('ab', 32), 'application/pdf'], 'document facts');
    T::eq($f['files'][2]['void_reason'], 'wrong', 'a void document is listed (the file is kept)');
    T::lacks($a->get('export/files')->raw, 'http', 'no URL anywhere');
    T::lacks($a->get('export/files')->raw, '2/customers/4/', 'nothing of company 2');
    foreach (Env::dataLog() as $e) { T::ok(!str_starts_with($e['p'], '/storage/v1/'), 'the manifest never touches Storage: ' . $e['p']); }
});

t('export users (admin): the people of the active company, administrators included, nothing secret', function () {
    expSeed();
    $a = expAs('admin');
    $t = expTable($a->get('export/users'));
    $emails = array_column($t, 'email');
    sort($emails);
    T::eq($emails, ['admin@test.local', 'inactive@test.local', 'manager@test.local', 'user@test.local'], 'admin + members of company 1 (user2 is in company 2 only; nocompany in none)');
    T::eq(array_keys($t[0]), ['user_id', 'email', 'full_name', 'role', 'is_active', 'created_at', 'companies'], 'columns');
    $mgr = array_values(array_filter($t, static fn ($x) => $x['role'] === 'manager'))[0];
    T::eq($mgr['companies'], '1; 2; 3', 'company ids of a manager');
    $j = $a->get('export/users?format=json')->json();
    T::eq($j['count'], 4, 'json count');
});

t('export company backup: one valid document, every table of the company, nothing of another company, files listed not embedded', function () {
    expSettle();
    expSeed();
    $a = expAs('admin');
    $r = $a->get('export/company');
    T::status($r, 200, 'backup');
    T::eq($r->headers['content-type'], 'application/json; charset=utf-8', 'json');
    T::ok(preg_match('/^attachment; filename="company-backup_ALP-1_\d{4}-\d{2}-\d{2}\.json"\z/', $r->headers['content-disposition']) === 1, 'file name: ' . $r->headers['content-disposition']);
    T::eq((int) $r->headers['content-length'], strlen($r->raw), 'length');
    T::ok(str_starts_with($r->raw, '{"data":{"company":'), 'layout: data first');
    $check = Export::verifyBackup($r->raw);
    T::eq($check, ['ok' => true, 'problems' => []], 'the file validates (sha256 of the data, counts)');
    $j = $r->json();
    $d = $j['data'];
    $meta = $j['meta'];
    T::eq([$meta['app'], $meta['kind'], $meta['format_version'], $meta['schema_version']], ['box-estimator', 'company-backup', 1, Export::SCHEMA_VERSION], 'meta identity');
    T::eq([$meta['company']['id'], $meta['company']['name'], $meta['company']['short_code']], [1, 'Alpha Co', 'ALP-1'], 'meta company');
    T::ok(preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z\z/', $meta['created_at']) === 1, 'created_at UTC');
    T::eq($meta['created_by'], 'Admin', 'who');
    T::eq($meta['sha256'], hash('sha256', substr($r->raw, 8, strrpos($r->raw, ',"meta":') - 8)), 'sha256 of the exact data bytes');
    T::eq($meta['sha256_of'], 'data', 'says what it covers');
    foreach (['company', 'settings', 'cost_settings', 'units', 'product_categories', 'bom_groups', 'brands', 'products', 'prices', 'bom_templates', 'pricelists', 'customers', 'quotes', 'quote_notes', 'invoices', 'purchase_orders', 'activity', 'users', 'files'] as $k) {
        T::ok(array_key_exists($k, $d), "section $k present");
    }
    $want = ['units' => 1, 'product_categories' => 1, 'bom_groups' => 1, 'brands' => 2, 'products' => 2, 'prices' => 1, 'bom_templates' => 1, 'pricelists' => 1, 'customers' => 3, 'quotes' => 2,
        'quote_notes' => 1, 'invoices' => 1, 'purchase_orders' => 1, 'activity' => 2, 'users' => 4, 'files' => 3];
    foreach ($want as $k => $n) { $k === 'activity' ? T::ok(($meta['counts'][$k] ?? 0) >= $n, 'activity has the two seeded rows and the sign-in event') : T::eq($meta['counts'][$k] ?? null, $n, "count of $k"); }
    T::eq(count($d['customers']), 3, 'customers 1, 2, 3 of company 1');
    T::eq($d['settings']['quote_prefix'], 'Q', 'settings');
    T::eq($d['cost_settings']['default_markup_pct'], 20, 'cost settings (admin)');
    T::ok(!array_key_exists('logo_path', $d['settings']), 'the settings row carries no storage path');
    T::eq($d['quotes'][0]['boms'][0]['items'][1]['cost']['unit_cost'], 51.43, 'quote -> BOM -> item -> frozen cost');
    T::eq($d['quotes'][0]['payable'], 1298, 'frozen total');
    T::eq(count($d['invoices'][0]['payments']), 2, 'invoice -> payments');
    T::eq($d['invoices'][0]['payments'][1]['amount'], -100, 'the reversal');
    T::eq(count($d['purchase_orders'][0]['items']), 2, 'PO -> items');
    T::eq($d['pricelists'][0]['customer_ids'], [2], 'pricelist assignments');
    T::eq($d['bom_templates'][0]['items'][0]['cost']['rate_override'], 900, 'template line cost');
    T::eq(array_diff(array_keys($d['brands'][0]), array_keys(Export::spec('brands')['cols'])), [], 'plain table columns only');
    $p2 = array_values(array_filter($d['products'], static fn ($x) => $x['id'] === 2))[0];
    T::eq([$p2['category_id'], $p2['unit_id']], [1, 1], 'ids, not names');
    T::ok(!array_key_exists('category', $p2) && !array_key_exists('unit', $p2), 'no looked-up name inside a backup');
    T::eq($d['files'][1]['sha256'], str_repeat('ab', 32), 'files carry sha256');
    T::eq(array_keys($d['files'][0]), ['kind', 'path', 'mime_type', 'size_bytes', 'sha256', 'document_id', 'customer_id', 'doc_type', 'title', 'void_at', 'void_reason', 'created_at'], 'file entry keys');
    T::eq($meta['derived_counters'], ['quote' => ['Q' => 2], 'invoice' => ['2026-27' => 1], 'po' => ['2026-27' => 3]], 'counters worked out from the data (the API cannot read number_counters)');
    foreach (['Other Company Customer', 'Company two', 'Company Two Item', '77777', 'PO/2026-27/0009', '2/customers/4/'] as $leak) { T::lacks($r->raw, $leak, "nothing of company 2: $leak"); }
    foreach (['test-anon-key', 'service_role', '/rest/v1', 'storage_path', 'logo_path', 'eyJ'] as $needle) { T::lacks($r->raw, $needle, "no '$needle'"); }
    // damage is seen
    T::eq(Export::verifyBackup(str_replace('Roof plant', 'Roof plan7', $r->raw))['ok'], false, 'a changed value is caught by the hash');
    T::eq(Export::verifyBackup(substr($r->raw, 0, -40))['ok'], false, 'a cut file is caught');
    // the same rows the CSV gives
    T::eq(count($d['customers']), count(expTable($a->get('export/customers'))), 'backup customers = CSV customers');
    T::ok(abs(array_sum(array_column($d['quotes'], 'payable')) - array_sum(array_map('floatval', array_column(expTable($a->get('export/quotes')), 'payable')))) < 0.005, 'sum of payable equals');
});

t('export company backup: an empty company and a big one both validate; the backup is read in pages', function () {
    $a = expAs('admin');
    T::status($a->post('companies/switch', ['company_id' => 2]), 200, 'company 2');
    $two = $a->get('export/company')->json();
    T::eq([$two['data']['company']['id'], $two['data']['settings']['legal_name']], [2, 'Beta Co'], 'the backup of company 2 holds the settings of company 2, not those of company 1');
    T::status($a->post('companies/switch', ['company_id' => 3]), 200, 'archived, empty company');
    $r = $a->get('export/company');
    T::status($r, 200, 'backup of an empty company');
    T::eq(Export::verifyBackup($r->raw), ['ok' => true, 'problems' => []], 'validates');
    T::eq($r->json()['meta']['counts']['quotes'], 0, 'no quotes');
    $a->post('companies/switch', ['company_id' => 1]);
    $rows = [];
    for ($i = 1; $i <= 250; $i++) { $rows[] = ['id' => 2000 + $i, 'company_id' => 1, 'name' => sprintf('Bulk %03d', $i), 'gstin' => '', 'is_active' => true, 'created_at' => EXP_T0, 'updated_at' => EXP_T0]; }
    Env::ctl('seed', ['tables' => ['customers' => $rows]]);
    Env::clearLog();
    $r = $a->get('export/company');
    T::eq(Export::verifyBackup($r->raw), ['ok' => true, 'problems' => []], 'big backup validates');
    T::eq($r->json()['meta']['counts']['customers'], 252, 'all 252 customers');
    foreach (expReads('customers') as $e) { T::eq($e['q']['limit'], '100', 'customers read in pages of PAGE_SIZE'); }
});

t('export: the export routes need GET only (a POST is refused) and the session\'s CSRF rules still hold for state changes', function () {
    $m = expAs('manager');
    T::status($m->post('export/customers', []), 405, 'POST export/customers');
    T::status($m->put('export/company', []), 405, 'PUT export/company');
    T::status($m->delete('export/files'), 405, 'DELETE export/files');
});
