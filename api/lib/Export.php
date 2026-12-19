<?php
declare(strict_types=1);

// Defence in depth: .htaccess is not honoured by every server (nginx, or
// Apache with AllowOverride off). Reaching this file directly by URL yields
// a 404 rather than anything useful.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Exports (CSV, JSON) and the full logical backup of one company (docs/PHASE3_BACKUP_RESTORE.md).
 *
 * What this class guarantees, whatever the route does:
 *  - every query carries the company of the SESSION (never one the browser names) and the user's own token, so Row Level
 *    Security is the second lock;
 *  - rows are read in pages of Config::pageSize() (keyset on id where the table has one) and children are fetched for
 *    a few dozen parents at a time, so no list is ever loaded whole; the answer is written to a php://temp spool
 *    (RAM up to 2 MB, then a temporary file) and sent with a Content-Length once complete: a database error half way is
 *    a clean 500, never a silently truncated file;
 *  - cost columns exist only when the caller may see cost (selectList / columns drop them), and they live under the key
 *    `cost` of a row so they can be found and removed in one place;
 *  - every CSV cell is neutralised against spreadsheet formula injection with the same rule as js/safe.js (Safe.csvCell);
 *  - at most RATE_DEFAULT exports a minute per user (a small lock file, fails open and logs when it cannot be written).
 *
 * Nothing here touches Supabase with the service key.
 */
final class Export
{
    /** Version of the backup FILE layout (a restore tool reads this first). */
    public const FORMAT_VERSION = 1;
    /** The newest migration (db/migrations file name prefix) this layout was written against. */
    public const SCHEMA_VERSION = '20261016160000';
    public const MAX_CELL = 32000;          // Excel's own cell limit is 32767 characters
    public const MAX_ROWS = 200000;         // per list; a company bigger than this uses the database dump
    public const RATE_DEFAULT = 10;
    private const CHUNK = 50;               // parents whose children are fetched together
    private const IN_CHUNK = 150;           // ids per in.() filter, keeps the URL short

    /** Lists with a CSV/JSON route (the part after "export/"). `users` is admin only, `prices` cost roles only. */
    public const ENTITIES = ['customers', 'quotes', 'purchase-orders', 'brands', 'products', 'prices', 'pricelists', 'bom-templates', 'activity', 'users'];

    // ── CSV cells ─────────────────────────────────────────────────────────

    private const FORMULA = '/^(?:[\t\r]|[\s\p{Z}\x{0}-\x{1f}\x{7f}\x{a0}\x{200b}-\x{200f}\x{feff}]*[=+\-@\x{ff1d}\x{ff0b}\x{ff0d}\x{ff20}])/u';
    private const PURE_NUM = '/^[+\-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+\-]?\d+)?\z/';
    private const PHONE    = '/^\+\s?\d[\d\s.\-()]*\z/';

    /** A text made safe for a spreadsheet: a leading = + - @ (also after blanks), TAB or CR gets a leading apostrophe; plain numbers and phone numbers do not. */
    public static function neutralise(string $s): string
    {
        $s = mb_scrub($s, 'UTF-8');
        $s = str_replace("\0", '', $s);
        if (preg_match(self::FORMULA, $s) === 1 && preg_match(self::PURE_NUM, $s) !== 1 && preg_match(self::PHONE, $s) !== 1) {
            return "'" . $s;
        }
        return $s;
    }

    /** One CSV cell (any scalar): neutralised, capped, quoted when it holds a comma, quote or line break. */
    public static function cell(mixed $v): string
    {
        if ($v === null) { return ''; }
        if (is_bool($v)) { return $v ? 'true' : 'false'; }
        if (is_int($v)) { return (string) $v; }
        if (is_float($v)) { return is_finite($v) ? self::plain($v) : ''; }
        if (is_array($v)) { $v = json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE); }
        $s = (string) $v;
        if (mb_strlen($s, 'UTF-8') > self::MAX_CELL) {
            $s = mb_substr($s, 0, self::MAX_CELL - 12, 'UTF-8') . ' [truncated]';
        }
        $s = self::neutralise($s);
        if (strpbrk($s, "\",\r\n") !== false) {
            $s = '"' . str_replace('"', '""', $s) . '"';
        }
        return $s;
    }

    public static function line(array $cells): string
    {
        return implode(',', array_map([self::class, 'cell'], $cells)) . "\r\n";
    }

    private static function plain(float $f): string
    {
        $s = rtrim(rtrim(number_format($f, 6, '.', ''), '0'), '.');
        return $s === '' || $s === '-0' ? '0' : $s;
    }

    /** A database value as the text of a CSV cell, by column type. Numbers come out as plain numeric text, which cell() never prefixes. */
    public static function typed(mixed $v, string $type): mixed
    {
        if ($v === null) { return ''; }
        switch ($type) {
            case 'money': return is_numeric($v) ? number_format((float) $v, 2, '.', '') : (string) $v;
            case 'pct':   return is_numeric($v) ? self::plain((float) $v) : (string) $v;
            case 'qty':   return is_numeric($v) ? self::plain((float) $v) : (string) $v;
            case 'int':   return is_numeric($v) ? (string) (int) $v : (string) $v;
            case 'bool':  return $v === true || $v === 'true' ? 'true' : ($v === false || $v === 'false' ? 'false' : (string) $v);
            case 'list':  return is_array($v) ? implode('; ', array_map(static fn ($x): string => is_scalar($x) ? (string) $x : '', $v)) : (string) $v;
            case 'json':  return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
            default:      return is_scalar($v) ? (string) $v : (string) json_encode($v);
        }
    }

    // ── file names ────────────────────────────────────────────────────────

    /** Today in India as 2026-10-15 (the app's own time zone, DESIGN Q16). */
    public static function today(): string
    {
        return (new DateTimeImmutable('now', new DateTimeZone('Asia/Kolkata')))->format('Y-m-d');
    }

    /** Short code of a company for file names: its short_code, else its name made lower-case letters, digits and hyphens. Never empty. */
    public static function companyCode(array $company): string
    {
        $code = (string) ($company['short_code'] ?? '');
        if (preg_match('/^[A-Za-z0-9-]{1,12}\z/', $code) !== 1) {
            $code = trim((string) preg_replace('/[^a-z0-9]+/', '-', strtolower(self::ascii((string) ($company['name'] ?? '')))), '-');
            $code = substr($code, 0, 20);
        }
        return $code !== '' ? $code : 'company-' . (int) ($company['id'] ?? 0);
    }

    private static function ascii(string $s): string
    {
        $t = function_exists('iconv') ? @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s) : false;
        return is_string($t) ? $t : (string) preg_replace('/[^\x20-\x7e]/', '', $s);
    }

    /** `<entity>_<company-code>_<YYYY-MM-DD>.<ext>` made of letters, digits, dot, hyphen and underscore only. */
    public static function filename(string $entity, string $companyCode, string $date, string $ext): string
    {
        $name = $entity . '_' . $companyCode . '_' . $date . '.' . $ext;
        return (string) preg_replace('/[^A-Za-z0-9._-]/', '_', $name);
    }

    // ── what each list holds ──────────────────────────────────────────────
    //
    // spec keys:  table  cols (name => type; names listed in `virtual` are filled by lookups, not selected)  order  fk (for a child)
    //             costSelect (columns of the SAME table that are cost: moved under `cost`)  costTable {table, fk, cols} (1:1 cost rows under `cost`)
    //             names [[fkColumn, table, field, outKey]...]  children {key => spec}  costOnly  header (csv column order, default all but json)
    //             lines {path:[child keys], cols:[[name, level, key, type]...], cost?: true when the part needs cost}
    // A key under `cost.` in a lines column is dropped for a caller without cost.

    /** @return array<string,mixed> */
    public static function spec(string $entity): array
    {
        $stamps = ['created_at' => 'ts', 'updated_at' => 'ts'];
        switch ($entity) {
            case 'customers':
                return ['table' => 'customers', 'order' => 'id.asc', 'cols' => [
                    'id' => 'int', 'name' => 'text', 'firm' => 'text', 'customer_type' => 'text', 'industry' => 'text', 'phone' => 'text', 'phone2' => 'text', 'email' => 'text',
                    'website' => 'text', 'address' => 'text', 'city' => 'text', 'state' => 'text', 'pin' => 'text', 'country' => 'text', 'gstin' => 'text', 'gst_type' => 'text',
                    'pan' => 'text', 'pay_terms' => 'text', 'credit_limit' => 'money', 'rating' => 'text', 'priority' => 'text', 'source' => 'text', 'salesperson' => 'text',
                    'tags' => 'list', 'bank_name' => 'text', 'bank_account' => 'text', 'ifsc' => 'text', 'notes' => 'text', 'is_active' => 'bool'] + $stamps];
            case 'quotes':
                return ['table' => 'quotes', 'order' => 'id.asc', 'cols' => [
                    'id' => 'int', 'qno' => 'text', 'qno_manual' => 'bool', 'revision' => 'int', 'status' => 'text', 'prev_status' => 'text', 'title' => 'text', 'customer_id' => 'int',
                    'customer_name' => 'text', 'customer_snapshot' => 'jsononly', 'project' => 'text', 'site' => 'text', 'quote_date' => 'date', 'terms' => 'text', 'delivery' => 'text',
                    'validity' => 'text', 'note' => 'text', 'pricelist_id' => 'int', 'freight' => 'money', 'other_charges' => 'money', 'discount_type' => 'text', 'discount_value' => 'money',
                    'discount_base' => 'text', 'gst_enabled' => 'bool', 'gst_rate' => 'pct', 'subtotal' => 'money', 'discount_amount' => 'money', 'taxable' => 'money', 'gst_amount' => 'money',
                    'grand_total' => 'money', 'round_off' => 'money', 'payable' => 'money', 'saved_at' => 'ts', 'priced_at' => 'ts', 'sent_at' => 'ts', 'won_at' => 'ts', 'lost_at' => 'ts',
                    'lost_reason' => 'text', 'void_at' => 'ts', 'void_reason' => 'text'] + $stamps,
                    'costTable' => ['table' => 'quote_costs', 'fk' => 'quote_id', 'cols' => ['cost_total' => 'money', 'default_markup_pct' => 'pct']],
                    'costHeader' => [['cost_total', 'cost.cost_total', 'money'], ['default_markup_pct', 'cost.default_markup_pct', 'pct']],
                    'children' => ['boms' => [
                        'table' => 'quote_boms', 'fk' => 'quote_id', 'order' => 'line_no.asc,id.asc',
                        'cols' => ['id' => 'int', 'line_no' => 'int', 'name' => 'text', 'template_id' => 'int', 'template_name' => 'text', 'qty' => 'int', 'specs' => 'text', 'unit_sell' => 'money', 'amount' => 'money'],
                        'costTable' => ['table' => 'quote_bom_costs', 'fk' => 'quote_bom_id', 'cols' => ['markup_pct' => 'pct', 'markup_applied' => 'pct', 'unit_cost' => 'money', 'cost' => 'money']],
                        'children' => ['items' => [
                            'table' => 'quote_items', 'fk' => 'quote_bom_id', 'order' => 'line_no.asc,id.asc',
                            'cols' => ['id' => 'int', 'line_no' => 'int', 'product_id' => 'int', 'brand_id' => 'int', 'product_name' => 'text', 'brand_name' => 'text', 'spec' => 'text', 'size' => 'text', 'variant' => 'text',
                                'unit' => 'text', 'qty' => 'qty', 'unit_sell' => 'money', 'amount' => 'money', 'price_missing' => 'bool', 'note' => 'text'],
                            'costTable' => ['table' => 'quote_item_costs', 'fk' => 'quote_item_id', 'cols' => ['unit_cost' => 'money', 'markup_pct' => 'pct', 'markup_applied' => 'pct', 'cost' => 'money', 'rate_source' => 'text']],
                        ]],
                    ]],
                    'lines' => ['path' => ['boms', 'items'], 'cols' => [
                        ['qno', 0, 'qno', 'text'], ['quote_date', 0, 'quote_date', 'date'], ['status', 0, 'status', 'text'],
                        ['bom_line', 1, 'line_no', 'int'], ['bom_name', 1, 'name', 'text'], ['bom_qty', 1, 'qty', 'int'], ['bom_unit_sell', 1, 'unit_sell', 'money'], ['bom_amount', 1, 'amount', 'money'],
                        ['line_no', 2, 'line_no', 'int'], ['product_name', 2, 'product_name', 'text'], ['brand_name', 2, 'brand_name', 'text'], ['spec', 2, 'spec', 'text'], ['size', 2, 'size', 'text'], ['variant', 2, 'variant', 'text'],
                        ['unit', 2, 'unit', 'text'], ['qty', 2, 'qty', 'qty'], ['unit_sell', 2, 'unit_sell', 'money'], ['amount', 2, 'amount', 'money'], ['price_missing', 2, 'price_missing', 'bool'], ['note', 2, 'note', 'text'],
                        ['unit_cost', 2, 'cost.unit_cost', 'money'], ['markup_applied', 2, 'cost.markup_applied', 'pct'], ['cost', 2, 'cost.cost', 'money'], ['rate_source', 2, 'cost.rate_source', 'text']]]];
            case 'purchase-orders':
                return ['table' => 'purchase_orders', 'order' => 'id.asc', 'cols' => [
                    'id' => 'int', 'quote_id' => 'int', 'qno' => 'text', 'po_no' => 'text', 'fy' => 'text', 'seq' => 'int', 'po_date' => 'date', 'status' => 'text', 'customer_name' => 'text',
                    'title' => 'text', 'note' => 'text', 'quote_changed' => 'bool', 'quote_changed_at' => 'ts', 'void_at' => 'ts', 'void_reason' => 'text', 'voided_with_quote' => 'int'] + $stamps,
                    'children' => ['items' => [
                        'table' => 'po_items', 'fk' => 'po_id', 'order' => 'line_no.asc,id.asc',
                        'cols' => ['id' => 'int', 'line_no' => 'int', 'product_id' => 'int', 'brand_id' => 'int', 'product_name' => 'text', 'brand_name' => 'text', 'spec' => 'text', 'size' => 'text',
                            'unit' => 'text', 'qty' => 'qty', 'received_qty' => 'qty', 'vendor' => 'text', 'po_note' => 'text', 'note' => 'text'],
                        'costSelect' => ['unit_cost' => 'money']]],
                    'lines' => ['path' => ['items'], 'cols' => [
                        ['po_no', 0, 'po_no', 'text'], ['qno', 0, 'qno', 'text'], ['line_no', 1, 'line_no', 'int'], ['product_name', 1, 'product_name', 'text'], ['brand_name', 1, 'brand_name', 'text'],
                        ['spec', 1, 'spec', 'text'], ['size', 1, 'size', 'text'], ['unit', 1, 'unit', 'text'], ['qty', 1, 'qty', 'qty'], ['received_qty', 1, 'received_qty', 'qty'],
                        ['vendor', 1, 'vendor', 'text'], ['po_note', 1, 'po_note', 'text'], ['note', 1, 'note', 'text'], ['unit_cost', 1, 'cost.unit_cost', 'money']]]];
            case 'brands':
                return ['table' => 'brands', 'order' => 'id.asc', 'cols' => ['id' => 'int', 'code' => 'text', 'name' => 'text', 'category' => 'text', 'note' => 'text', 'is_active' => 'bool', 'sort_order' => 'int'] + $stamps];
            case 'products':
                return ['table' => 'products', 'order' => 'id.asc', 'cols' => ['id' => 'int', 'code' => 'text', 'name' => 'text', 'category_id' => 'int', 'category' => 'text', 'spec' => 'text', 'size' => 'text',
                    'unit_id' => 'int', 'unit' => 'text', 'is_active' => 'bool', 'sort_order' => 'int'] + $stamps, 'virtual' => ['category', 'unit'],
                    'names' => [['category_id', 'product_categories', 'name', 'category'], ['unit_id', 'units', 'name', 'unit']]];
            case 'prices':
                return ['table' => 'prices', 'order' => 'id.asc', 'costOnly' => true, 'cols' => ['id' => 'int', 'brand_id' => 'int', 'brand' => 'text', 'product_id' => 'int', 'product' => 'text', 'size' => 'text', 'updated_at' => 'ts'],
                    'costSelect' => ['unit_cost' => 'money'], 'costHeader' => [['unit_cost', 'cost.unit_cost', 'money']], 'virtual' => ['brand', 'product', 'size'],
                    'names' => [['brand_id', 'brands', 'name', 'brand'], ['product_id', 'products', 'name', 'product'], ['product_id', 'products', 'size', 'size']]];
            case 'pricelists':
                return ['table' => 'pricelists', 'order' => 'id.asc', 'cols' => ['id' => 'int', 'name' => 'text', 'kind' => 'text', 'category_id' => 'int', 'category' => 'text', 'brand_id' => 'int', 'brand' => 'text',
                    'valid_from' => 'date', 'valid_to' => 'date', 'notes' => 'text', 'is_active' => 'bool'] + $stamps, 'virtual' => ['category', 'brand'],
                    'names' => [['category_id', 'product_categories', 'name', 'category'], ['brand_id', 'brands', 'name', 'brand']],
                    'children' => [
                        'prices' => ['table' => 'pricelist_prices', 'fk' => 'pricelist_id', 'order' => 'pricelist_id.asc,brand_id.asc,product_id.asc',
                            'cols' => ['brand_id' => 'int', 'brand' => 'text', 'product_id' => 'int', 'product' => 'text', 'size' => 'text', 'updated_at' => 'ts'], 'costSelect' => ['unit_cost' => 'money'], 'virtual' => ['brand', 'product', 'size'],
                            'names' => [['brand_id', 'brands', 'name', 'brand'], ['product_id', 'products', 'name', 'product'], ['product_id', 'products', 'size', 'size']]],
                        'customers' => ['table' => 'pricelist_assignments', 'fk' => 'pricelist_id', 'order' => 'pricelist_id.asc,customer_id.asc', 'cols' => ['customer_id' => 'int']],
                    ],
                    'lines' => ['path' => ['prices'], 'needsCost' => true, 'cols' => [
                        ['pricelist', 0, 'name', 'text'], ['brand', 1, 'brand', 'text'], ['product', 1, 'product', 'text'], ['size', 1, 'size', 'text'], ['unit_cost', 1, 'cost.unit_cost', 'money']]]];
            case 'bom-templates':
                return ['table' => 'bom_templates', 'order' => 'id.asc', 'cols' => ['id' => 'int', 'code' => 'text', 'name' => 'text', 'group_id' => 'int', 'group' => 'text', 'specs' => 'text', 'tags' => 'list', 'is_active' => 'bool', 'attrs' => 'json'] + $stamps,
                    'virtual' => ['group'], 'optional' => ['attrs'],      // attrs: absent until its SQL (20261217100000) is applied
                    'names' => [['group_id', 'bom_groups', 'name', 'group']],
                    'children' => ['items' => [
                        'table' => 'bom_template_items', 'fk' => 'template_id', 'order' => 'line_no.asc,id.asc',
                        'cols' => ['id' => 'int', 'line_no' => 'int', 'product_id' => 'int', 'product' => 'text', 'size' => 'text', 'brand_id' => 'int', 'brand' => 'text', 'qty' => 'qty', 'note' => 'text', 'variant' => 'text'], 'virtual' => ['product', 'size', 'brand'],
                        'names' => [['product_id', 'products', 'name', 'product'], ['product_id', 'products', 'size', 'size'], ['brand_id', 'brands', 'name', 'brand']],
                        'costTable' => ['table' => 'bom_template_item_costs', 'fk' => 'item_id', 'cols' => ['rate_override' => 'money', 'fixed_rate' => 'bool', 'markup_pct' => 'pct']]]],
                    'lines' => ['path' => ['items'], 'cols' => [
                        ['template', 0, 'name', 'text'], ['line_no', 1, 'line_no', 'int'], ['product', 1, 'product', 'text'], ['size', 1, 'size', 'text'], ['brand', 1, 'brand', 'text'], ['qty', 1, 'qty', 'qty'], ['note', 1, 'note', 'text'], ['variant', 1, 'variant', 'text'],
                        ['rate_override', 1, 'cost.rate_override', 'money'], ['fixed_rate', 1, 'cost.fixed_rate', 'bool'], ['markup_pct', 1, 'cost.markup_pct', 'pct']]]];
            case 'activity':
                return ['table' => 'audit_log', 'order' => 'id.asc', 'cols' => ['id' => 'int', 'at' => 'ts', 'actor' => 'text', 'username' => 'text', 'source' => 'text', 'action' => 'text', 'entity' => 'text', 'entity_id' => 'text', 'detail' => 'json']];
            case 'users':
                return ['table' => 'profiles', 'order' => 'created_at.asc,user_id.asc', 'cols' => ['user_id' => 'text', 'email' => 'text', 'full_name' => 'text', 'role' => 'text', 'is_active' => 'bool', 'created_at' => 'ts', 'companies' => 'list']];
            // backup-only tables
            case 'customer_documents':
                return ['table' => 'customer_documents', 'order' => 'id.asc', 'cols' => ['id' => 'int', 'customer_id' => 'int', 'doc_type' => 'text', 'title' => 'text', 'storage_path' => 'text', 'mime_type' => 'text', 'size_bytes' => 'int',
                    'sha256' => 'text', 'note' => 'text', 'void_at' => 'ts', 'void_reason' => 'text', 'created_at' => 'ts']];
            case 'units': case 'product_categories': case 'bom_groups':
                return ['table' => $entity, 'order' => 'id.asc', 'cols' => ['id' => 'int', 'name' => 'text', 'sort_order' => 'int'] + $stamps];
            case 'quote_notes':
                return ['table' => 'quote_notes', 'order' => 'id.asc', 'cols' => ['id' => 'int', 'quote_id' => 'int', 'note' => 'text', 'author_name' => 'text', 'void_at' => 'ts', 'created_at' => 'ts']];
        }
        throw new InvalidArgumentException('Unknown list');
    }

    /** True when the whole list is cost (only a cost role may take it). */
    public static function costOnly(string $entity): bool
    {
        return (self::spec($entity)['costOnly'] ?? false) === true;
    }

    /** Does this list have a "lines" part, and may the caller take it? */
    public static function hasLines(string $entity): bool
    {
        return isset(self::spec($entity)['lines']);
    }

    public static function linesNeedCost(string $entity): bool
    {
        return (self::spec($entity)['lines']['needsCost'] ?? false) === true;
    }

    /**
     * The PostgREST select list of a spec for this caller. A caller without cost never asks for a cost column.
     * $withFk adds the child's foreign key (needed to group children under their parent).
     */
    public static function selectList(array $spec, bool $cost, bool $withFk = false): string
    {
        $virtual = $spec['virtual'] ?? [];
        $cols = [];
        foreach (array_keys($spec['cols']) as $c) {
            if (!in_array($c, $virtual, true)) { $cols[] = $c; }
        }
        foreach ($spec['names'] ?? [] as [$fk]) {
            if (!in_array($fk, $cols, true)) { $cols[] = $fk; }
        }
        if ($cost) {
            foreach (array_keys($spec['costSelect'] ?? []) as $c) { $cols[] = $c; }
        }
        if ($withFk && isset($spec['fk']) && !in_array($spec['fk'], $cols, true)) { $cols[] = $spec['fk']; }
        if ((isset($spec['children']) || isset($spec['costTable'])) && !in_array('id', $cols, true)) { $cols[] = 'id'; }
        return implode(',', array_values(array_unique($cols)));
    }

    /**
     * The CSV columns of a list and part for this caller: [[name, level, key, type]...]. Cost columns are removed unless $cost.
     *
     * @return array<int,array{0:string,1:int,2:string,3:string}>
     */
    public static function columns(string $entity, string $part, bool $cost): array
    {
        $spec = self::spec($entity);
        if ($part === 'lines') {
            $cols = $spec['lines']['cols'] ?? [];
        } else {
            $cols = [];
            foreach ($spec['cols'] as $name => $type) {
                if ($type !== 'jsononly') { $cols[] = [$name, 0, $name, $type]; }
            }
            foreach ($spec['costHeader'] ?? [] as [$name, $key, $type]) { $cols[] = [$name, 0, $key, $type]; }
            if ($entity === 'pricelists') { $cols[] = ['customer_ids', 0, 'customer_ids', 'list']; }
        }
        if (!$cost) {
            $cols = array_values(array_filter($cols, static fn (array $c): bool => !str_starts_with($c[2], 'cost.')));
        }
        return $cols;
    }

    // ── reading ───────────────────────────────────────────────────────────

    private static function inList(array $ids): string
    {
        return 'in.(' . implode(',', array_map(static fn ($i): string => (string) $i, $ids)) . ')';
    }

    /** @return array<int,array<string,mixed>> */
    private static function lookup(string $table, string $keyCol, array $ids, string $select, int $company, ?string $token): array
    {
        $out = [];
        $ids = array_values(array_unique(array_filter($ids, static fn ($i): bool => $i !== null && $i !== '')));
        foreach (array_chunk($ids, self::IN_CHUNK) as $part) {
            $rows = Supabase::selectAll($table, ['select' => $select . ',' . $keyCol, 'company_id' => 'eq.' . $company, $keyCol => self::inList($part), 'order' => $keyCol . '.asc'], $token);
            foreach ($rows as $r) { $out[(string) $r[$keyCol]] = $r; }
        }
        return $out;
    }

    /**
     * Pages of a list, newest page last: keyset on id (a row inserted meanwhile cannot shift a later page), every request scoped to the company.
     *
     * @return Generator<int,array<int,array<string,mixed>>>
     */
    public static function pages(array $spec, int $company, bool $cost, ?string $token, array $extra = []): Generator
    {
        $size = Config::pageSize();
        $last = null;
        $seen = 0;
        $select = self::selectList($spec, $cost, false);
        if (!str_contains(',' . $select . ',', ',id,')) { $select .= ',id'; }
        for ($n = 0; $n < 100000; $n++) {
            $filters = ['select' => $select, 'company_id' => 'eq.' . $company, 'order' => 'id.asc', 'limit' => (string) $size] + $extra;
            if ($last !== null) { $filters['id'] = 'gt.' . $last; }
            try {
                $rows = Supabase::select($spec['table'], $filters, $token);
            } catch (DatabaseError $e) {
                // a column of a database update that is not applied yet: read once more without it
                $gone = array_values(array_filter($spec['optional'] ?? [], static fn (string $c): bool => str_contains(',' . $select . ',', ',' . $c . ',') && Supabase::isMissing($e, $c)));
                if ($gone === []) { throw $e; }
                $select = implode(',', array_diff(explode(',', $select), $gone));
                $filters['select'] = $select;
                $rows = Supabase::select($spec['table'], $filters, $token);
            }
            if ($rows === []) { return; }
            $seen += count($rows);
            if ($seen > self::MAX_ROWS) {
                Http::fail(413, 'This list is too long to export in one file. Ask your administrator for the database backup.');
            }
            $last = $rows[count($rows) - 1]['id'];
            yield $rows;
            if (count($rows) < $size) { return; }
        }
    }

    /** Adds children, cost parts and looked-up names to a small group of parent rows (in place). */
    private static function attach(array $spec, array &$rows, int $company, bool $cost, bool $names, ?string $token): void
    {
        if ($rows === []) { return; }
        $ids = array_map(static fn (array $r) => $r['id'] ?? null, $rows);
        if ($cost && isset($spec['costTable'])) {
            $ct = $spec['costTable'];
            $map = $ids[0] === null ? [] : self::lookup($ct['table'], $ct['fk'], $ids, implode(',', array_keys($ct['cols'])), $company, $token);
            foreach ($rows as $i => $r) {
                $c = $map[(string) ($r['id'] ?? '')] ?? null;
                if ($c !== null) { unset($c[$ct['fk']]); }
                $rows[$i]['cost'] = $c;
            }
        }
        if ($cost && isset($spec['costSelect'])) {
            foreach ($rows as $i => $r) {
                $c = [];
                foreach (array_keys($spec['costSelect']) as $col) { $c[$col] = $r[$col] ?? null; unset($rows[$i][$col]); }
                $rows[$i]['cost'] = $c;
            }
        }
        if ($names && isset($spec['names'])) {
            $need = [];
            foreach ($spec['names'] as [$fk, $table, $field]) { $need[$table . '|' . $fk][$field] = true; }
            $maps = [];
            foreach ($need as $k => $fields) {
                [$table, $fk] = explode('|', $k);
                $maps[$k] = self::lookup($table, 'id', array_map(static fn (array $r) => $r[$fk] ?? null, $rows), implode(',', array_keys($fields)), $company, $token);
            }
            foreach ($spec['names'] as [$fk, $table, $field, $out]) {
                foreach ($rows as $i => $r) {
                    $rows[$i][$out] = ($maps[$table . '|' . $fk][(string) ($r[$fk] ?? '')] ?? [])[$field] ?? null;
                }
            }
        }
        foreach ($spec['children'] ?? [] as $key => $child) {
            $parentIds = array_values(array_filter($ids, static fn ($i): bool => $i !== null));
            $kids = [];
            foreach (array_chunk($parentIds, self::IN_CHUNK) as $part) {
                $found = Supabase::selectAll($child['table'], [
                    'select' => self::selectList($child, $cost, true), 'company_id' => 'eq.' . $company,
                    $child['fk'] => self::inList($part), 'order' => $child['order'],
                ], $token);
                array_push($kids, ...$found);
            }
            self::attach($child, $kids, $company, $cost, $names, $token);
            $by = [];
            foreach ($kids as $k) {
                $f = (string) $k[$child['fk']];
                if (!array_key_exists($child['fk'], $child['cols'])) { unset($k[$child['fk']]); }
                $by[$f][] = $k;
            }
            foreach ($rows as $i => $r) {
                $list = $by[(string) ($r['id'] ?? '')] ?? [];
                $rows[$i][$key] = $key === 'customers' ? array_map(static fn (array $x) => $x['customer_id'], $list) : $list;
            }
        }
    }

    /**
     * Calls $onRow(row) for every row of a list, parents in pages, children for a few parents at a time. Returns the row count.
     * Rows of a spec are cleaned to the columns of the spec (a column the database sent that the spec does not name is dropped).
     */
    public static function eachRow(string $entity, int $company, bool $cost, bool $names, ?string $token, callable $onRow, array $extra = []): int
    {
        $spec = self::spec($entity);
        if (!$cost && ($spec['costOnly'] ?? false) === true) {
            throw new PermissionDenied('You do not have access to cost prices.');
        }
        $count = 0;
        foreach (self::pages($spec, $company, $cost, $token, $extra) as $page) {
            foreach (array_chunk($page, self::CHUNK) as $group) {
                self::attach($spec, $group, $company, $cost, $names, $token);
                foreach ($group as $row) {
                    $onRow(self::clean($spec, $row, $cost));
                    $count++;
                }
            }
        }
        return $count;
    }

    /** Keeps what the spec names (plus `cost` for a cost caller and the children), in the spec's column order. */
    private static function clean(array $spec, array $row, bool $cost): array
    {
        $out = [];
        foreach ($spec['cols'] as $c => $type) {
            if (array_key_exists($c, $row)) { $out[$c] = ($row[$c] === [] && ($type === 'json' || $type === 'jsononly')) ? new stdClass() : $row[$c]; }
        }
        if ($cost && array_key_exists('cost', $row)) { $out['cost'] = $row['cost']; }
        foreach ($spec['children'] ?? [] as $key => $child) {
            $list = $row[$key] ?? [];
            if ($key === 'customers') { $out['customer_ids'] = $list; continue; }
            $out[$key] = array_map(static fn (array $k): array => self::clean($child, $k, $cost), $list);
        }
        return $out;
    }

    /** The leaf rows of a nested row for the "lines" CSV part: each carries its ancestors by level. @return Generator<int,array<int,array<string,mixed>>> */
    public static function leafPaths(array $row, array $path): Generator
    {
        if ($path === []) { yield [$row]; return; }
        $key = array_shift($path);
        foreach ($row[$key] ?? [] as $child) {
            foreach (self::leafPaths($child, $path) as $tail) { yield array_merge([$row], $tail); }
        }
    }

    public static function dig(array $row, string $key): mixed
    {
        $cur = $row;
        foreach (explode('.', $key) as $part) {
            if (!is_array($cur) || !array_key_exists($part, $cur)) { return null; }
            $cur = $cur[$part];
        }
        return $cur;
    }

    /**
     * The people of a company for the `users` list: every administrator (an administrator opens every company) and everyone
     * with a membership of this company. Profiles are read in pages; the memberships of a page in one more request.
     */
    public static function eachUser(int $company, ?string $token, callable $onRow): int
    {
        $size = Config::pageSize();
        $offset = 0;
        $count = 0;
        for ($n = 0; $n < 1000; $n++) {
            $rows = Supabase::select('profiles', ['select' => 'user_id,email,full_name,role,is_active,created_at', 'order' => 'created_at.asc,user_id.asc',
                'limit' => (string) $size, 'offset' => (string) $offset], $token);
            if ($rows === []) { break; }
            $member = [];
            foreach (array_chunk(array_column($rows, 'user_id'), self::IN_CHUNK) as $part) {
                foreach (Supabase::selectAll('user_companies', ['select' => 'user_id,company_id', 'user_id' => self::inList($part), 'order' => 'user_id.asc,company_id.asc'], $token) as $m) {
                    $member[(string) $m['user_id']][] = (int) $m['company_id'];
                }
            }
            foreach ($rows as $r) {
                $cos = $member[(string) $r['user_id']] ?? [];
                if (($r['role'] ?? '') === 'admin' || in_array($company, $cos, true)) {
                    $r['companies'] = $cos;
                    $onRow($r);
                    $count++;
                }
            }
            if (count($rows) < $size) { break; }
            $offset += $size;
        }
        return $count;
    }

    private const LOGO_MIME = ['png' => 'image/png', 'jpg' => 'image/jpeg', 'webp' => 'image/webp'];

    /**
     * Every stored file of the company as a list entry (path, size, sha256), NEVER the bytes: the logo, the customer documents and the
     * BOM cover pictures (one entry per BOM, title = its name; BOMs that share a picture repeat its path).
     * Void documents are listed too (the file is kept). The key is `path`: the browser is never given a storage address.
     */
    public static function eachFile(int $company, ?string $token, callable $onFile): int
    {
        $count = 0;
        $set = Supabase::select('company_settings', ['select' => 'logo_path,updated_at', 'company_id' => 'eq.' . $company, 'limit' => '1'], $token);
        $logo = $set[0]['logo_path'] ?? null;
        if (is_string($logo) && $logo !== '') {
            $ext = strtolower(pathinfo($logo, PATHINFO_EXTENSION));
            $onFile(['kind' => 'logo', 'path' => $logo, 'mime_type' => self::LOGO_MIME[$ext] ?? null, 'size_bytes' => null, 'sha256' => null, 'document_id' => null, 'customer_id' => null,
                'doc_type' => null, 'title' => null, 'void_at' => null, 'void_reason' => null, 'created_at' => null]);
            $count++;
        }
        $spec = self::spec('customer_documents');
        foreach (self::pages($spec, $company, false, $token) as $page) {
            foreach ($page as $d) {
                $onFile(['kind' => 'customer_document', 'path' => $d['storage_path'] ?? null, 'mime_type' => $d['mime_type'] ?? null, 'size_bytes' => $d['size_bytes'] ?? null,
                    'sha256' => $d['sha256'] ?? null, 'document_id' => $d['id'] ?? null, 'customer_id' => $d['customer_id'] ?? null, 'doc_type' => $d['doc_type'] ?? null,
                    'title' => $d['title'] ?? null, 'void_at' => $d['void_at'] ?? null, 'void_reason' => $d['void_reason'] ?? null, 'created_at' => $d['created_at'] ?? null]);
                $count++;
            }
        }
        try {
            $covers = Supabase::selectAll('bom_templates', ['company_id' => 'eq.' . $company, 'image_path' => 'not.is.null', 'select' => 'id,name,image_path', 'order' => 'id.asc'], $token);
        } catch (DatabaseError $e) {
            if (!Supabase::isMissing($e, 'image_path')) { throw $e; }
            $covers = [];      // the database update for cover images is not applied: there are none
        }
        foreach ($covers as $b) {
            $path = $b['image_path'] ?? null;
            if (!is_string($path) || $path === '') { continue; }
            $onFile(['kind' => 'bom_image', 'path' => $path, 'mime_type' => self::LOGO_MIME[strtolower(pathinfo($path, PATHINFO_EXTENSION))] ?? null, 'size_bytes' => null, 'sha256' => null,
                'document_id' => null, 'customer_id' => null, 'doc_type' => null, 'title' => $b['name'] ?? null, 'void_at' => null, 'void_reason' => null, 'created_at' => null]);
            $count++;
        }
        return $count;
    }

    private const SETTINGS_COLS = 'id,legal_name,tagline,address,city,state,pin,phone,email,website,gstin,pan,bank_name,bank_account,ifsc,upi,logo_pos,quote_prefix,po_prefix,terms_default,delivery_default,validity_default,validity_days,note_default,default_discount_pct,gst_rate,gst_default_on,max_discount_pct_user,created_at,updated_at';

    /** Sections of a company backup, in file order. All are read with cost columns (only an administrator makes the backup). */
    private const BACKUP_SECTIONS = ['units', 'product_categories', 'bom_groups', 'brands', 'products', 'prices', 'bom_templates', 'pricelists', 'customers', 'quotes', 'quote_notes', 'purchase_orders', 'activity', 'users'];

    /**
     * Writes ONE company's whole logical backup to $spool (docs/PHASE3_BACKUP_RESTORE.md): {"data":{...},"meta":{...}}.
     * The data is every table of the company as the database holds it (no looked-up names), nested where a document owns lines;
     * files are listed, not embedded. meta.sha256 is the SHA-256 of the exact bytes of the data object. Returns the counts.
     *
     * @param resource $spool
     * @param array<string,mixed> $companyRow
     * @return array<string,int>
     */
    public static function writeBackup($spool, int $company, array $companyRow, ?string $token, string $by): array
    {
        $ctx = hash_init('sha256');
        $put = static function (string $s) use ($spool, $ctx): void { hash_update($ctx, $s); fwrite($spool, $s); };
        $enc = static function (mixed $v): string {
            $j = json_encode($v, self::jsonFlags());
            if ($j === false) { throw new RuntimeException('A value could not be written as JSON.'); }
            return $j;
        };
        fwrite($spool, '{"data":');
        $put('{');
        $counts = [];
        $quoteCounter = [];
        $fyCounter = ['po' => []];

        $put('"company":' . $enc(['id' => $company, 'name' => (string) ($companyRow['name'] ?? ''), 'short_code' => (string) ($companyRow['short_code'] ?? ''), 'is_active' => ($companyRow['is_active'] ?? true) !== false]));
        $settings = Supabase::select('company_settings', ['select' => self::SETTINGS_COLS, 'company_id' => 'eq.' . $company, 'limit' => '1'], $token);
        $put(',"settings":' . $enc($settings[0] ?? null));
        $cost = Supabase::select('company_cost_settings', ['select' => 'default_markup_pct,updated_at', 'company_id' => 'eq.' . $company, 'limit' => '1'], $token);
        $put(',"cost_settings":' . $enc($cost[0] ?? null));
        try {      // the BOM specification fields (null: the company uses the defaults); left out while their SQL (20261217170000) is not applied
            $spec = Supabase::select('spec_config', ['select' => 'fields,updated_at', 'company_id' => 'eq.' . $company, 'limit' => '1'], $token);
            $put(',"spec_config":' . $enc($spec[0] ?? null));
        } catch (DatabaseError $e) {
            if (!Supabase::isMissing($e, 'spec_config')) { throw $e; }
        }

        foreach (self::BACKUP_SECTIONS as $section) {
            $entity = match ($section) { 'bom_templates' => 'bom-templates', 'purchase_orders' => 'purchase-orders', default => $section };
            $first = true;
            $emit = static function (array $row) use ($put, $enc, &$first): void {
                $put(($first ? '' : ',') . $enc($row));
                $first = false;
            };
            $put(',' . $enc($section) . ':[');
            if ($section === 'users') {
                $n = self::eachUser($company, $token, $emit);
            } else {
                $n = self::eachRow($entity, $company, true, false, $token, static function (array $row) use ($emit, $section, &$quoteCounter, &$fyCounter): void {
                    if ($section === 'quotes' && ($row['qno_manual'] ?? false) !== true && preg_match('/^(.+)-(\d+)\z/', (string) ($row['qno'] ?? ''), $m) === 1) {
                        $k = strtoupper($m[1]);
                        $quoteCounter[$k] = max($quoteCounter[$k] ?? 0, (int) $m[2]);
                    }
                    if ($section === 'purchase_orders' && isset($row['fy'], $row['seq'])) { $fyCounter['po'][$row['fy']] = max($fyCounter['po'][$row['fy']] ?? 0, (int) $row['seq']); }
                    $emit($row);
                });
            }
            $put(']');
            $counts[$section] = $n;
        }

        $first = true;
        $put(',"files":[');
        $counts['files'] = self::eachFile($company, $token, static function (array $f) use ($put, $enc, &$first): void {
            $put(($first ? '' : ',') . $enc($f));
            $first = false;
        });
        $put(']');
        $put('}');

        $meta = [
            'app' => 'box-estimator', 'kind' => 'company-backup', 'format_version' => self::FORMAT_VERSION, 'schema_version' => self::SCHEMA_VERSION,
            'company' => ['id' => $company, 'name' => (string) ($companyRow['name'] ?? ''), 'short_code' => (string) ($companyRow['short_code'] ?? '')],
            'created_at' => gmdate('Y-m-d\TH:i:s\Z'), 'created_by' => $by, 'counts' => $counts,
            'derived_counters' => ['quote' => (object) $quoteCounter, 'po' => (object) $fyCounter['po']],
            'files' => 'listed under data.files with path and sha256; the file bytes are NOT in this document',
            'sha256' => hash_final($ctx), 'sha256_of' => 'data',
        ];
        fwrite($spool, ',"meta":' . $enc($meta) . '}');
        return $counts;
    }

    // ── the answer ────────────────────────────────────────────────────────

    /** @return resource */
    public static function spool()
    {
        $h = fopen('php://temp/maxmemory:2097152', 'w+b');
        if ($h === false) { throw new RuntimeException('Cannot open the export spool.'); }
        return $h;
    }

    public static function jsonFlags(): int
    {
        return JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE | JSON_HEX_TAG | JSON_HEX_AMP;
    }

    /** Sends the spooled file and ends the request. */
    public static function deliver($spool, string $contentType, string $filename, int $rows): never
    {
        $size = (int) ftell($spool);
        rewind($spool);
        http_response_code(200);
        header('Content-Type: ' . $contentType);
        header('Content-Disposition: attachment; filename="' . preg_replace('/[^A-Za-z0-9._-]/', '_', $filename) . '"');
        header('Content-Length: ' . $size);
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: no-store');
        header('X-Export-Rows: ' . $rows);
        fpassthru($spool);
        fclose($spool);
        exit;
    }

    // ── rate limit ────────────────────────────────────────────────────────

    public static function rateLimit(): int
    {
        $v = Config::get('EXPORT_RATE_PER_MIN');
        return $v !== null && preg_match('/^[1-9]\d{0,3}\z/', $v) === 1 ? (int) $v : self::RATE_DEFAULT;
    }

    private static function rateDir(): string
    {
        $dir = Config::get('EXPORT_RATE_DIR');
        if ($dir === null) {
            $p = (string) ini_get('session.save_path');
            if (str_contains($p, ';')) { $p = substr($p, (int) strrpos($p, ';') + 1); }
            $dir = ($p !== '' && is_dir($p) ? $p : sys_get_temp_dir()) . DIRECTORY_SEPARATOR . 'estimator-export-rl';
        }
        return $dir;
    }

    /**
     * Counts this export against the user's minute. Over the limit: 429 with Retry-After. A file that cannot be written lets the
     * export through (and logs), like the sign-in throttle: a broken limiter must not stop the owner from taking a backup.
     */
    public static function throttle(string $userId, ?int $limit = null): void
    {
        $limit = $limit ?? self::rateLimit();
        $dir = self::rateDir();
        $file = $dir . DIRECTORY_SEPARATOR . 'u-' . hash('sha256', $userId) . '.json';
        $wait = 0;
        try {
            if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) { throw new RuntimeException('no folder'); }
            $h = fopen($file, 'c+');
            if ($h === false || !flock($h, LOCK_EX)) { throw new RuntimeException('no lock'); }
            $now = time();
            $raw = stream_get_contents($h);
            $hits = array_values(array_filter(is_array($d = json_decode((string) $raw, true)) ? $d : [], static fn ($t): bool => is_int($t) && $t > $now - 60));
            if (count($hits) >= $limit) {
                $wait = max(1, $hits[0] + 60 - $now);
            } else {
                $hits[] = $now;
                ftruncate($h, 0);
                rewind($h);
                fwrite($h, json_encode($hits));
            }
            flock($h, LOCK_UN);
            fclose($h);
        } catch (Throwable $e) {
            error_log('[estimator][export-throttle-unavailable] ' . $e->getMessage());
            return;
        }
        if ($wait > 0) {
            header('Retry-After: ' . $wait);
            Http::fail(429, 'Too many exports. Try again in ' . $wait . ' second' . ($wait === 1 ? '' : 's') . '.');
        }
    }

    // ── checking a backup file (used by the tests and by tools/verify-company-backup.js, same algorithm) ──

    /**
     * Layout: {"data":<DATA>,"meta":<META>}. The hash in meta.sha256 is the SHA-256 of the exact bytes of <DATA>.
     *
     * @return array{ok:bool,problems:array<int,string>}
     */
    public static function verifyBackup(string $file): array
    {
        $bad = [];
        if (!str_starts_with($file, '{"data":')) { return ['ok' => false, 'problems' => ['not a Box Estimator backup (does not start with {"data":)']]; }
        $cut = strrpos($file, ',"meta":');
        if ($cut === false || !str_ends_with($file, '}')) { return ['ok' => false, 'problems' => ['meta block missing']]; }
        $dataText = substr($file, 8, $cut - 8);
        $metaText = substr($file, $cut + 8, -1);
        $meta = json_decode($metaText, true);
        $data = json_decode($dataText, true);
        if (!is_array($meta) || !is_array($data)) { return ['ok' => false, 'problems' => ['the file is not valid JSON']]; }
        if (($meta['sha256'] ?? '') !== hash('sha256', $dataText)) { $bad[] = 'sha256 of the data does not match meta.sha256'; }
        if (($meta['app'] ?? '') !== 'box-estimator' || ($meta['kind'] ?? '') !== 'company-backup') { $bad[] = 'meta.app / meta.kind are not a company backup'; }
        foreach ((array) ($meta['counts'] ?? []) as $name => $n) {
            if (!array_key_exists($name, $data) || !is_array($data[$name]) || (array_is_list($data[$name]) && count($data[$name]) !== $n)) { $bad[] = "count of $name differs"; }
        }
        return ['ok' => $bad === [], 'problems' => $bad];
    }
}
