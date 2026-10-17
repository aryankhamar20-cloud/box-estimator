<?php
declare(strict_types=1);

/**
 * A FAKE Supabase for the Box Estimator API tests. Started by tests/php/run.php as
 *   php -S 127.0.0.1:<free port> tests/php/fake_supabase.php
 * on a port chosen at run time. It never contacts any network host.
 *
 * It stands in for the parts of Supabase the API calls:
 *   - GoTrue: password + refresh grants (refresh tokens rotate, a used one is refused),
 *     logout, PUT /user, the admin users API
 *   - PostgREST: GET/POST (insert, upsert)/PATCH/DELETE on /rest/v1/<table> with select, order,
 *     limit/offset, eq/in/is/gte/lte/ilike/or/and filters, Prefer: count=exact / return=minimal,
 *     the Accept-/Content-Profile schema header, the 1000-row cap, and /rest/v1/rpc/<function>
 *   - Storage: upload / authenticated download / delete in the private bucket
 * plus a little "row level security" (cost tables empty for role user, manage-only writes,
 * company membership, audit_log select rules) so a test can show that a request which skipped a
 * PHP check would still reach the database. The SQL business functions are small stand-ins that
 * raise the same SQLSTATEs (PT400/PT403/PT404/PT409) the real ones do.
 *
 * Every request is logged. State lives in a JSON file (FAKE_STATE_FILE) so it survives between
 * requests of this single-threaded server. Control endpoints /__ctl/* (header X-Ctl: test-ctl)
 * reset, seed, read the log and inject failures. Nothing in here is business data.
 */

const ANON = 'test-anon-key';
const SERVICE = 'test-service-key';
const COST_TABLES = ['prices', 'pricelist_prices', 'bom_template_item_costs', 'quote_costs', 'quote_bom_costs', 'quote_item_costs',
                     'company_cost_settings', 'purchase_orders', 'po_items', 'invoices', 'v_invoices', 'invoice_payments'];
const MANAGE_WRITE = ['units', 'product_categories', 'bom_groups', 'brands', 'products', 'prices', 'bom_templates', 'bom_template_items',
                      'bom_template_item_costs', 'pricelists', 'pricelist_prices', 'pricelist_assignments', 'company_cost_settings',
                      'purchase_orders', 'po_items', 'invoices', 'invoice_payments'];
const ADMIN_WRITE = ['company_settings', 'companies', 'profiles', 'user_companies'];
const UNIQUE = [
    'units' => [['company_id', 'name']], 'product_categories' => [['company_id', 'name']], 'bom_groups' => [['company_id', 'name']],
    'brands' => [['company_id', 'name']], 'products' => [['company_id', 'name', 'size']], 'pricelists' => [['company_id', 'name']],
    'customers' => [['company_id', 'gstin']], 'companies' => [['name']], 'profiles' => [['user_id']],
    'prices' => [['company_id', 'brand_id', 'product_id']], 'pricelist_prices' => [['pricelist_id', 'brand_id', 'product_id']],
    'pricelist_assignments' => [['company_id', 'customer_id']], 'quote_drafts' => [['company_id', 'user_id', 'draft_key']],
];

final class FakeError extends Exception
{
    public function __construct(public int $status, public string $sqlstate, string $message, public string $details = '')
    {
        parent::__construct($message);
    }
}

$stateFile = (string) getenv('FAKE_STATE_FILE');
$logFile = $stateFile . '.log';

function out(int $status, mixed $body = null, array $headers = []): never
{
    http_response_code($status);
    foreach ($headers as $k => $v) { header("$k: $v"); }
    if ($body !== null) {
        if (is_string($body)) { echo $body; }
        else { header('Content-Type: application/json'); echo json_encode($body); }
    }
    exit;
}

function fresh(): array
{
    return ['users' => [], 'tokens' => [], 'refresh' => [], 'tables' => [], 'seq' => [], 'storage' => [], 'throttle' => [], 'recover' => [],
            'cfg' => ['expires_in' => 3600, 'leak_cost' => false, 'max_rows' => 1000, 'fail' => []], 'clock' => 0];
}

function load_state(): array
{
    global $stateFile;
    $raw = is_file($stateFile) ? file_get_contents($stateFile) : '';
    $s = $raw !== '' && $raw !== false ? json_decode($raw, true) : null;
    return is_array($s) ? $s : fresh();
}

function save_state(array $s): void
{
    global $stateFile;
    file_put_contents($stateFile, json_encode($s), LOCK_EX);
}

function log_line(array $e): void
{
    global $logFile;
    file_put_contents($logFile, json_encode($e) . "\n", FILE_APPEND | LOCK_EX);
}

function uuid4(): string
{
    $b = random_bytes(16);
    $b[6] = chr((ord($b[6]) & 0x0F) | 0x40);
    $b[8] = chr((ord($b[8]) & 0x3F) | 0x80);
    $h = bin2hex($b);
    return substr($h, 0, 8) . '-' . substr($h, 8, 4) . '-' . substr($h, 12, 4) . '-' . substr($h, 16, 4) . '-' . substr($h, 20, 12);
}

function stamp(array &$s): string
{
    $s['clock']++;
    return gmdate('Y-m-d\TH:i:s', 1790000000 + intdiv($s['clock'], 1000)) . '.' . sprintf('%06d', ($s['clock'] % 1000) * 7 + 100000) . '+00:00';
}

function next_id(array &$s, string $table): int
{
    $s['seq'][$table] = ($s['seq'][$table] ?? 0) + 1;
    return $s['seq'][$table];
}

function norm(mixed $v): ?string
{
    if ($v === null) { return null; }
    if (is_bool($v)) { return $v ? 'true' : 'false'; }
    if (is_array($v)) { return json_encode($v); }
    return (string) $v;
}

function cmp_vals(?string $a, ?string $b, string $col): int
{
    if ($a === null || $b === null) { return ($a === null ? 0 : 1) <=> ($b === null ? 0 : 1); }
    if (str_ends_with($col, '_at')) {
        try { return (new DateTimeImmutable($a))->format('U.u') <=> (new DateTimeImmutable($b))->format('U.u'); } catch (Throwable) {}
    }
    if (is_numeric($a) && is_numeric($b)) { return (float) $a <=> (float) $b; }
    return strcmp($a, $b);
}

function split_top(string $s): array
{
    $parts = []; $depth = 0; $quote = false; $cur = '';
    for ($i = 0, $n = strlen($s); $i < $n; $i++) {
        $c = $s[$i];
        if ($c === '"') { $quote = !$quote; }
        if (!$quote) {
            if ($c === '(') { $depth++; }
            if ($c === ')') { $depth--; }
            if ($c === ',' && $depth === 0) { $parts[] = $cur; $cur = ''; continue; }
        }
        $cur .= $c;
    }
    if ($cur !== '') { $parts[] = $cur; }
    return $parts;
}

function test_op(array $row, string $col, string $expr): bool
{
    $v = norm($row[$col] ?? null);
    $neg = false;
    if (str_starts_with($expr, 'not.')) { $neg = true; $expr = substr($expr, 4); }
    [$op, $arg] = array_pad(explode('.', $expr, 2), 2, '');
    if (strlen($arg) >= 2 && $arg[0] === '"' && str_ends_with($arg, '"')) { $arg = substr($arg, 1, -1); }
    switch ($op) {
        case 'eq':  $r = $v !== null && cmp_vals($v, $arg, $col) === 0; break;
        case 'neq': $r = $v === null || cmp_vals($v, $arg, $col) !== 0; break;
        case 'gt':  $r = $v !== null && cmp_vals($v, $arg, $col) > 0; break;
        case 'gte': $r = $v !== null && cmp_vals($v, $arg, $col) >= 0; break;
        case 'lt':  $r = $v !== null && cmp_vals($v, $arg, $col) < 0; break;
        case 'lte': $r = $v !== null && cmp_vals($v, $arg, $col) <= 0; break;
        case 'like': case 'ilike':
            $re = '/^' . str_replace('\*', '.*', preg_quote($arg, '/')) . '\z/' . ($op === 'ilike' ? 'i' : '');
            $r = $v !== null && preg_match($re, $v) === 1; break;
        case 'in':
            $list = split_top(trim($arg, '()'));
            $r = false;
            foreach ($list as $x) { if ($v !== null && cmp_vals($v, trim($x, '"'), $col) === 0) { $r = true; } }
            break;
        case 'is':
            $r = match ($arg) { 'null' => $v === null, 'true' => $v === 'true', 'false' => $v === 'false', default => false }; break;
        default: throw new FakeError(400, 'PGRST100', 'unknown operator ' . $op);
    }
    return $neg ? !$r : $r;
}

function test_term(array $row, string $term): bool
{
    if (str_starts_with($term, 'and(') && str_ends_with($term, ')')) {
        foreach (split_top(substr($term, 4, -1)) as $t) { if (!test_term($row, $t)) { return false; } }
        return true;
    }
    if (str_starts_with($term, 'or(') && str_ends_with($term, ')')) {
        foreach (split_top(substr($term, 3, -1)) as $t) { if (test_term($row, $t)) { return true; } }
        return false;
    }
    [$col, $rest] = explode('.', $term, 2);
    return test_op($row, $col, $rest);
}

function row_matches(array $row, array $q): bool
{
    foreach ($q as $k => $v) {
        if (in_array($k, ['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'], true)) { continue; }
        if ($k === 'or')  { foreach (split_top(trim($v, '()')) as $t) { if (test_term($row, $t)) { continue 2; } } return false; }
        if ($k === 'and') { foreach (split_top(trim($v, '()')) as $t) { if (!test_term($row, $t)) { return false; } } continue; }
        if (!test_op($row, (string) $k, (string) $v)) { return false; }
    }
    return true;
}

function project(array $row, ?string $select): array
{
    if ($select === null || $select === '' || $select === '*') { return $row; }
    $out = [];
    foreach (explode(',', $select) as $c) { $c = trim($c); if (array_key_exists($c, $row)) { $out[$c] = $row[$c]; } }
    return $out;
}

function sort_rows(array $rows, ?string $order): array
{
    if ($order === null || $order === '') { return $rows; }
    $keys = array_map(static fn ($o) => explode('.', $o) + [1 => 'asc'], explode(',', $order));
    usort($rows, static function (array $a, array $b) use ($keys): int {
        foreach ($keys as [$c, $d]) {
            $r = cmp_vals(norm($a[$c] ?? null), norm($b[$c] ?? null), $c);
            if ($r !== 0) { return $d === 'desc' ? -$r : $r; }
        }
        return 0;
    });
    return $rows;
}

// ── Who is calling? ───────────────────────────────────────────────────────
function caller(array &$s): array
{
    $apikey = $_SERVER['HTTP_APIKEY'] ?? '';
    if ($apikey !== ANON && $apikey !== SERVICE) { throw new FakeError(401, 'PGRST301', 'Invalid API key'); }
    $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    $token = str_starts_with($auth, 'Bearer ') ? substr($auth, 7) : '';
    if ($apikey === SERVICE && ($token === '' || $token === SERVICE)) {
        return ['kind' => 'service', 'uid' => null, 'role' => 'service', 'companies' => [], 'writable' => [], 'token' => ''];
    }
    if ($token === '') { return ['kind' => 'anon', 'uid' => null, 'role' => null, 'companies' => [], 'writable' => [], 'token' => '']; }
    $t = $s['tokens'][$token] ?? null;
    if ($t === null) { throw new FakeError(401, 'PGRST301', 'JWT expired'); }
    $uid = $t['uid'];
    $profile = null;
    foreach ($s['tables']['profiles'] ?? [] as $p) { if ($p['user_id'] === $uid) { $profile = $p; } }
    $role = ($profile !== null && ($profile['is_active'] ?? false) === true) ? $profile['role'] : null;
    $companies = [];
    if ($role === 'admin') { foreach ($s['tables']['companies'] ?? [] as $c) { $companies[] = $c['id']; } }
    elseif ($role !== null) { foreach ($s['tables']['user_companies'] ?? [] as $m) { if ($m['user_id'] === $uid) { $companies[] = $m['company_id']; } } }
    $active = [];
    foreach ($s['tables']['companies'] ?? [] as $c) { if (($c['is_active'] ?? false) === true) { $active[] = $c['id']; } }
    // like estimator.my_writable_company_ids(): an ARCHIVED company is read-only for everybody, the admin included
    return ['kind' => 'user', 'uid' => $uid, 'role' => $role, 'companies' => $companies, 'writable' => array_values(array_intersect($companies, $active)), 'token' => $token];
}

function can_cost(array $who): bool { return in_array($who['role'], ['admin', 'manager'], true); }

function visible(array $row, string $table, array $who): bool
{
    if ($who['kind'] === 'service') { return true; }
    if ($who['role'] === null) { return false; }
    if (in_array($table, COST_TABLES, true) && !can_cost($who)) { return false; }
    if ($table === 'audit_log') {
        if ($who['role'] === 'admin') { return true; }
        return $who['role'] === 'manager' && ($row['source'] ?? '') !== 'auth' && in_array($row['company_id'] ?? null, $who['companies'], true);
    }
    if ($table === 'quote_drafts' && ($row['user_id'] ?? null) !== $who['uid']) { return false; }
    if ($table === 'companies') { return in_array($row['id'], $who['companies'], true); }
    if ($table === 'profiles') { return $who['role'] === 'admin' || $row['user_id'] === $who['uid']; }
    if ($table === 'user_companies') { return $who['role'] === 'admin' || $row['user_id'] === $who['uid']; }
    if (array_key_exists('company_id', $row)) { return in_array($row['company_id'], $who['companies'], true); }
    return true;
}

function writable(string $table, array $who, ?array $row, string $op): bool
{
    if ($who['kind'] === 'service') { return $table === 'audit_log'; }
    if ($who['role'] === null) { return false; }
    if (in_array($table, ADMIN_WRITE, true) && $who['role'] !== 'admin') { return false; }
    if (in_array($table, MANAGE_WRITE, true) && !can_cost($who)) { return false; }
    if ($table === 'customers' && $op === 'update' && $who['role'] === 'user' && ($row['created_by'] ?? null) !== $who['uid']) { return false; }
    if ($table === 'customer_documents' && $op === 'update' && $who['role'] === 'user') { return false; }
    if ($table === 'quote_notes' && $op === 'update' && $who['role'] === 'user' && ($row['created_by'] ?? null) !== $who['uid']) { return false; }
    if ($row !== null && array_key_exists('company_id', $row) && !in_array($row['company_id'], $who['companies'], true) && $table !== 'audit_log') { return false; }
    if ($row !== null && array_key_exists('company_id', $row) && !in_array($row['company_id'], $who['writable'], true) && !in_array($table, ['audit_log', 'user_companies'], true)) { return false; }      // archived company: read-only (RLS uses my_writable_company_ids())
    return true;
}

// ── Tables ────────────────────────────────────────────────────────────────
function insert_row(array &$s, string $table, array $row, array $who): array
{
    if (isset($row['company_id'])) { $row['company_id'] = (int) $row['company_id']; }
    foreach (UNIQUE[$table] ?? [] as $cols) {
        foreach ($s['tables'][$table] ?? [] as $existing) {
            $same = true;
            foreach ($cols as $c) {
                $a = strtolower((string) norm($existing[$c] ?? null)); $b = strtolower((string) norm($row[$c] ?? null));
                if ($a !== $b) { $same = false; }
            }
            if ($table === 'customers' && ($row['gstin'] ?? '') === '') { $same = false; }
            if ($same) { throw new FakeError(409, '23505', 'duplicate key value violates unique constraint "x_key"'); }
        }
    }
    if (!in_array($table, ['profiles', 'user_companies', 'pricelist_assignments', 'prices', 'pricelist_prices', 'bom_template_item_costs'], true)) {
        $row['id'] = $row['id'] ?? next_id($s, $table);
    }
    if (in_array($table, ['profiles', 'companies', 'brands', 'products', 'customers', 'pricelists'], true)) { $row += ['is_active' => true]; }
    if ($table === 'profiles') { $row += ['must_change_password' => false]; }
    $now = stamp($s);
    $row += ['created_at' => $now, 'created_by' => $who['uid'], 'updated_at' => $now, 'updated_by' => $who['uid']];
    if ($table === 'audit_log') {
        $row['at'] = $now; $row['actor'] = $who['uid'];
        $row['source'] = $who['kind'] === 'service' ? ($row['source'] ?? 'auth') : 'api';
    }
    $s['tables'][$table][] = $row;
    return $row;
}

function handle_rest(array &$s, string $table, string $method, array $q, mixed $body, array $who): never
{
    $prefer = $_SERVER['HTTP_PREFER'] ?? '';
    $select = $q['select'] ?? null;
    if ($table === 'v_pricelists') {          // pricelists + price_count (NULL for role user), as the SQL view
        if ($method !== 'GET') { throw new FakeError(405, '42809', 'read-only view'); }
        $virtual = [];
        foreach ($s['tables']['pricelists'] ?? [] as $pl) {
            $pl['price_count'] = can_cost($who) ? count(array_filter($s['tables']['pricelist_prices'] ?? [], static fn ($x) => $x['pricelist_id'] === $pl['id'])) : null;
            $virtual[] = $pl;
        }
        $rows = $virtual;
        $table = 'pricelists';
    } elseif ($table === 'v_invoices') {      // the invoices with their derived columns (the seeded rows carry them)
        if ($method !== 'GET') { throw new FakeError(405, '42809', 'read-only view'); }
        $rows = $s['tables']['invoices'] ?? [];
        $table = 'invoices';
    } elseif ($table === 'v_customers') {          // customers + read-only counters, as the SQL view will be
        if ($method !== 'GET') { throw new FakeError(405, '42809', 'read-only view'); }
        $virtual = [];
        foreach ($s['tables']['customers'] ?? [] as $cu) {
            $cu['quote_count'] = count(array_filter($s['tables']['quotes'] ?? [], static fn ($qq) => ($qq['customer_id'] ?? null) === $cu['id']));
            $cu['doc_count'] = count(array_filter($s['tables']['customer_documents'] ?? [], static fn ($d) => $d['customer_id'] === $cu['id'] && !isset($d['void_at'])));
            $virtual[] = $cu;
        }
        $rows = $virtual;
        $table = 'customers';
    } else {
        $rows = &$s['tables'][$table];
        $rows = $rows ?? [];
    }

    if ($who['kind'] === 'anon') { throw new FakeError(401, '42501', 'permission denied for table ' . $table); }

    if ($method === 'GET') {
        $hit = array_values(array_filter($rows, static fn ($r) => visible($r, $table, $who) && row_matches($r, $q)));
        $hit = sort_rows($hit, $q['order'] ?? null);
        $total = count($hit);
        $offset = (int) ($q['offset'] ?? 0);
        $limit = min((int) ($q['limit'] ?? $s['cfg']['max_rows']), (int) $s['cfg']['max_rows']);
        $headers = [];
        $count = str_contains($prefer, 'count=exact');
        if ($count && $offset > 0 && $offset >= $total) { out(416, ['code' => 'PGRST103', 'message' => 'Requested range not satisfiable'], ['Content-Range' => "*/$total"]); }
        $page = array_slice($hit, $offset, $limit);
        if ($count) { $headers['Content-Range'] = ($page === [] ? '*' : $offset . '-' . ($offset + count($page) - 1)) . '/' . $total; }
        $embed = $select !== null && str_contains($select, 'pricelist_prices(count)');          // PostgREST embedded count
        $page = array_map(function ($r) use ($embed, $s) {
            if ($embed) { $r['pricelist_prices'] = [['count' => count(array_filter($s['tables']['pricelist_prices'] ?? [], static fn ($x) => $x['pricelist_id'] === $r['id']))]]; }
            return $r;
        }, $page);
        $leak = !empty($s['cfg']['leak_rows']);          // a database that wrongly returns cost columns to everybody
        out(200, array_map(static fn ($r) => (project($r, $select) + (isset($r['pricelist_prices']) && $embed ? ['pricelist_prices' => $r['pricelist_prices']] : [])) + ($leak ? ['unit_cost' => 1.5, 'markup_pct' => 20, 'cost' => ['x' => 1], 'rate_override' => 2, 'default_markup_pct' => 20] : []), $page), $headers);
    }

    if (in_array($table, ['v_invoices'], true)) { throw new FakeError(405, '42809', 'read-only view'); }

    if ($method === 'POST') {
        if (!is_array($body)) { throw new FakeError(400, 'PGRST102', 'Empty or invalid json'); }
        $list = array_is_list($body) ? $body : [$body];
        $representation = str_contains($prefer, 'return=representation');
        $upsert = isset($q['on_conflict']) && str_contains($prefer, 'resolution=merge-duplicates');
        if ($representation && $who['kind'] !== 'service') {
            $probe = $table === 'audit_log' ? ($list[0] ?? []) : [];
            if ($table === 'audit_log' && !visible($probe + ['source' => 'api'], $table, $who)) {
                throw new FakeError(403, '42501', 'new row violates row-level security policy for table "audit_log"');
            }
        }
        $done = [];
        foreach ($list as $new) {
            if (!is_array($new)) { throw new FakeError(400, 'PGRST102', 'bad row'); }
            if (!writable($table, $who, $new, 'insert')) {
                throw new FakeError(403, '42501', 'new row violates row-level security policy for table "' . $table . '"');
            }
            if ($table === 'quote_notes') {          // foreign key (quote_id, company_id) -> quotes (id, company_id)
                $q = find_row($s, 'quotes', (int) ($new['quote_id'] ?? 0));
                if ($q === null || $q['company_id'] !== (int) ($new['company_id'] ?? 0)) { throw new FakeError(409, '23503', 'insert or update on table "quote_notes" violates foreign key constraint "quote_notes_quote_id_company_id_fkey"'); }
            }
            if ($table === 'audit_log' && $who['kind'] !== 'service' && isset($new['company_id']) && !in_array($new['company_id'], $who['companies'], true)) {
                throw new FakeError(403, '42501', 'new row violates row-level security policy for table "audit_log"');
            }
            if ($upsert) {
                $cols = explode(',', $q['on_conflict']);
                foreach ($rows as $i => $existing) {
                    $same = true;
                    foreach ($cols as $c) { if (norm($existing[$c] ?? null) !== norm($new[$c] ?? null)) { $same = false; } }
                    if ($same) {
                        $rows[$i] = array_merge($existing, $new, ['updated_at' => stamp($s), 'updated_by' => $who['uid']]);
                        $done[] = $rows[$i];
                        continue 2;
                    }
                }
            }
            $done[] = insert_row($s, $table, $new, $who);
        }
        if ($representation) { out(201, array_map(static fn ($r) => project($r, $select), $done)); }
        out(201);
    }

    // PATCH / DELETE: only rows the caller can see; the write policy then decides per row
    $targets = [];
    foreach ($rows as $i => $r) { if (visible($r, $table, $who) && row_matches($r, $q)) { $targets[] = $i; } }
    $op = $method === 'PATCH' ? 'update' : 'delete';
    $changed = [];
    foreach ($targets as $i) {
        if (!writable($table, $who, $rows[$i], $op)) {
            if (in_array($table, MANAGE_WRITE, true) || in_array($table, ADMIN_WRITE, true)) {
                throw new FakeError(403, '42501', 'new row violates row-level security policy for table "' . $table . '"');
            }
            continue;       // RLS "using" clause: the row is simply not touched
        }
        if ($method === 'PATCH') {
            if (!is_array($body)) { throw new FakeError(400, 'PGRST102', 'bad body'); }
            if ($table === 'profiles' && ($body['role'] ?? 'admin') !== 'admin' || ($table === 'profiles' && ($body['is_active'] ?? true) === false)) {
                $admins = array_filter($rows, static fn ($p) => $p['role'] === 'admin' && $p['is_active'] && $p['user_id'] !== $rows[$i]['user_id']);
                if ($rows[$i]['role'] === 'admin' && $admins === []) { throw new FakeError(400, 'P0001', 'ESTIMATOR_LAST_ADMIN: at least one active administrator must remain'); }
            }
            if ($table === 'companies' && ($body['is_active'] ?? true) === false) {
                $others = array_filter($rows, static fn ($c) => $c['is_active'] && $c['id'] !== $rows[$i]['id']);
                if ($others === []) { throw new FakeError(400, 'P0001', 'This is the last active company. Create or restore another one before archiving it.'); }
            }
            $rows[$i] = array_merge($rows[$i], $body, ['updated_at' => stamp($s), 'updated_by' => $who['uid']]);
            $changed[] = $rows[$i];
        } else {
            $changed[] = $rows[$i];
        }
    }
    if ($method === 'DELETE') {
        $ids = array_map(static fn ($r) => json_encode($r), $changed);
        $rows = array_values(array_filter($rows, static fn ($r) => !in_array(json_encode($r), $ids, true)));
    }
    if (str_contains($prefer, 'return=representation')) { out(200, array_map(static fn ($r) => project($r, $select), $changed)); }
    out(204);
}

// ── SQL functions (stand-ins) ─────────────────────────────────────────────
function pt(int $http, string $code, string $msg): FakeError { return new FakeError($http, $code, $msg); }

function find_row(array $s, string $table, int $id): ?array
{
    foreach ($s['tables'][$table] ?? [] as $r) { if (($r['id'] ?? null) === $id) { return $r; } }
    return null;
}

function quote_json(array $s, array $q, array $who): array
{
    $out = $q;
    unset($out['_input'], $out['_cost']);
    $out['boms'] = $q['_input']['boms'] ?? [];
    foreach ($out['boms'] as $bi => $b) {
        $out['boms'][$bi]['unit_sell'] = 100; $out['boms'][$bi]['amount'] = 100 * (int) ($b['qty'] ?? 1);
        foreach ($b['items'] ?? [] as $ii => $it) { $out['boms'][$bi]['items'][$ii] += ['unit_sell' => 10, 'amount' => 10]; }
    }
    if (can_cost($who) || ($s['cfg']['leak_cost'] ?? false)) {
        $out['cost'] = ['cost_total' => 70, 'default_markup_pct' => 20];
        foreach ($out['boms'] as $bi => $b) {
            $out['boms'][$bi]['cost'] = ['markup_pct' => null, 'markup_applied' => 20, 'unit_cost' => 80, 'cost' => 80];
            foreach ($b['items'] ?? [] as $ii => $it) { $out['boms'][$bi]['items'][$ii]['cost'] = ['unit_cost' => 8, 'markup_applied' => 20, 'rate_source' => 'matrix']; }
        }
    }
    return $out;
}

function need_member(array $who, int $company): void
{
    if (!in_array($company, $who['companies'], true)) { throw pt(403, 'PT403', 'You do not have access to that company.'); }
}

function need_writable(array $who, int $company): void
{
    need_member($who, $company);
    if (!in_array($company, $who['writable'], true)) { throw pt(403, 'PT403', 'You do not have access to that company.'); }
}

function stale(string $a, string $b): bool { return cmp_vals($a, $b, 'updated_at') !== 0; }

function rpc_call(array &$s, string $fn, array $a, array $who): mixed
{
    if ($who['kind'] === 'anon') { throw new FakeError(401, '42501', 'permission denied for function ' . $fn); }
    switch ($fn) {
        case 'login_throttle_begin':
            if ($who['kind'] !== 'service') { throw new FakeError(403, '42501', 'permission denied for function'); }
            $now = time(); $email = strtolower((string) $a['p_email']); $ip = (string) $a['p_ip'];
            $s['throttle'] = array_values(array_filter($s['throttle'], static fn ($t) => $t[2] > $now - 900));
            $ne = count(array_filter($s['throttle'], static fn ($t) => $t[0] === $email));
            $ni = count(array_filter($s['throttle'], static fn ($t) => $t[1] === $ip));
            if ($ne >= 5 || $ni >= 20) { return 600; }
            $s['throttle'][] = [$email, $ip, $now];
            return 0;
        case 'login_throttle_clear':
            if ($who['kind'] !== 'service') { throw new FakeError(403, '42501', 'permission denied for function'); }
            $s['throttle'] = array_values(array_filter($s['throttle'], static fn ($t) => $t[0] !== strtolower((string) $a['p_email'])));
            return null;
        case 'set_user_companies':
            if ($who['role'] !== 'admin') { throw pt(403, 'PT403', 'Only an administrator can change who opens which company.'); }
            $exists = false; foreach ($s['tables']['profiles'] ?? [] as $p) { if ($p['user_id'] === $a['p_user']) { $exists = true; } }
            if (!$exists) { throw pt(404, 'PT404', 'That login has no Box Estimator access yet.'); }
            foreach ($a['p_ids'] as $cid) { if (find_row($s, 'companies', (int) $cid) === null) { throw pt(400, 'PT400', 'One of those companies does not exist.'); } }
            $s['tables']['user_companies'] = array_values(array_filter($s['tables']['user_companies'] ?? [], static fn ($m) => $m['user_id'] !== $a['p_user']));
            foreach (array_unique($a['p_ids']) as $cid) { $s['tables']['user_companies'][] = ['user_id' => $a['p_user'], 'company_id' => (int) $cid]; }
            return null;
        case 'set_must_change_password':      // admin: force (or lift) the "choose a new password" lock of one person
            if ($who['role'] !== 'admin') { throw pt(403, 'PT403', 'Only an administrator can do that.'); }
            $hit = false;
            foreach ($s['tables']['profiles'] as &$p) { if ($p['user_id'] === $a['p_user_id']) { $p['must_change_password'] = (bool) $a['p_value']; $hit = true; } }
            unset($p);
            if (!$hit) { throw pt(404, 'PT404', 'That login has no Box Estimator access yet.'); }
            return null;
        case 'clear_must_change_password':    // self: lifts the caller's own lock (the API calls it right after a successful change)
            if ($who['role'] === null) { throw pt(403, 'PT403', 'You do not have permission for that.'); }
            foreach ($s['tables']['profiles'] as &$p) { if ($p['user_id'] === $who['uid']) { $p['must_change_password'] = false; } }
            unset($p);
            return null;
        case 'create_company':
            if ($who['role'] !== 'admin') { throw new FakeError(403, '42501', 'Only an administrator can create a company.'); }
            $row = insert_row($s, 'companies', ['name' => $a['p_name'], 'is_active' => true], $who);
            insert_row($s, 'company_settings', ['company_id' => $row['id'], 'legal_name' => $a['p_name']], $who);
            insert_row($s, 'company_cost_settings', ['company_id' => $row['id'], 'default_markup_pct' => 20], $who);
            return [['id' => $row['id'], 'name' => $row['name'], 'is_active' => true, 'created_at' => $row['created_at']]];
        case 'sell_prices':
            need_member($who, (int) $a['p_company']);
            $rows = [];
            foreach ($s['tables']['prices'] ?? [] as $p) {
                if ($p['company_id'] === (int) $a['p_company']) { $rows[] = ['brand_id' => $p['brand_id'], 'product_id' => $p['product_id'], 'sell_rate' => round($p['unit_cost'] * 1.2, 2)]; }
            }
            return $rows;
        case 'save_price_cells': case 'set_pricelist_customers':
            need_writable($who, (int) $a['p_company']);
            if (!can_cost($who)) { throw pt(403, 'PT403', 'You do not have permission to change prices.'); }
            $company = (int) $a['p_company'];
            if ($fn === 'set_pricelist_customers') {
                $pl = find_row($s, 'pricelists', (int) $a['p_pricelist']);
                if ($pl === null || $pl['company_id'] !== $company) { throw pt(404, 'PT404', 'That pricelist does not exist.'); }
                $ids = array_map('intval', $a['p_customer_ids']);
                foreach ($ids as $cid) { $c = find_row($s, 'customers', $cid); if ($c === null || $c['company_id'] !== $company) { throw pt(400, 'PT400', 'One of those customers does not exist.'); } }
                $rows = array_values(array_filter($s['tables']['pricelist_assignments'] ?? [], static fn ($r) => !($r['company_id'] === $company && ($r['pricelist_id'] === (int) $a['p_pricelist'] ? !in_array($r['customer_id'], $ids, true) : in_array($r['customer_id'], $ids, true)))));
                foreach ($ids as $cid) { $rows[] = ['company_id' => $company, 'pricelist_id' => (int) $a['p_pricelist'], 'customer_id' => $cid]; }
                $s['tables']['pricelist_assignments'] = $rows;
                return ['customer_ids' => array_values(array_map(static fn ($r) => $r['customer_id'], array_filter($rows, static fn ($r) => $r['pricelist_id'] === (int) $a['p_pricelist'])))];
            }
            $tbl = $a['p_pricelist'] === null ? 'prices' : 'pricelist_prices';
            if ($a['p_pricelist'] !== null) { $pl = find_row($s, 'pricelists', (int) $a['p_pricelist']); if ($pl === null || $pl['company_id'] !== $company) { throw pt(404, 'PT404', 'That pricelist does not exist.'); } }
            if (count($a['p_cells']) > 1000) { throw pt(400, 'PT400', 'Send a list of at most 1000 price cells.'); }
            $seen = []; $saved = 0; $cleared = 0;
            foreach ($a['p_cells'] as $cell) {
                $b = find_row($s, 'brands', (int) $cell['brand_id']); $p = find_row($s, 'products', (int) $cell['product_id']);
                if ($b === null || $p === null || $b['company_id'] !== $company || $p['company_id'] !== $company) { throw pt(409, 'PT409', 'A brand or product in the list does not exist.'); }
                $key = $cell['brand_id'] . ':' . $cell['product_id'];
                if (isset($seen[$key])) { throw pt(400, 'PT400', 'The same brand and product appear twice in the list.'); }
                $seen[$key] = true;
            }
            foreach ($a['p_cells'] as $cell) {
                $match = static fn ($r) => $r['company_id'] === $company && $r['brand_id'] === (int) $cell['brand_id'] && $r['product_id'] === (int) $cell['product_id'] && ($tbl === 'prices' || $r['pricelist_id'] === (int) $a['p_pricelist']);
                $before = count($s['tables'][$tbl] ?? []);
                $s['tables'][$tbl] = array_values(array_filter($s['tables'][$tbl] ?? [], static fn ($r) => !$match($r)));
                if ($cell['unit_cost'] === null) { if (count($s['tables'][$tbl]) < $before) { $cleared++; } continue; }
                $row = ['company_id' => $company, 'brand_id' => (int) $cell['brand_id'], 'product_id' => (int) $cell['product_id'], 'unit_cost' => $cell['unit_cost'], 'updated_at' => stamp($s)];
                if ($tbl === 'pricelist_prices') { $row['pricelist_id'] = (int) $a['p_pricelist']; }
                $s['tables'][$tbl][] = $row; $saved++;
            }
            return ['saved' => $saved, 'cleared' => $cleared];
        case 'delete_master':
            need_writable($who, (int) $a['p_company']);
            if (!can_cost($who)) { throw pt(403, 'PT403', 'You do not have permission to change this.'); }
            $table = ['unit' => 'units', 'category' => 'product_categories', 'bom_group' => 'bom_groups', 'brand' => 'brands', 'product' => 'products'][$a['p_kind']] ?? null;
            $target = $table === null ? null : find_row($s, $table, (int) $a['p_id']);
            if ($target === null || ($target['company_id'] ?? null) !== (int) $a['p_company']) { throw pt(404, 'PT404', 'That record no longer exists.'); }
            $field = ['brand' => 'brand_id', 'product' => 'product_id'][$a['p_kind']] ?? null;
            if ($field !== null) {
                $used = array_filter($s['tables']['quote_items'] ?? [], static fn ($i) => ($i[$field] ?? null) === (int) $a['p_id']);
                if ($used !== []) { throw pt(409, 'PT409', 'It is used in ' . count($used) . ' quote(s). Deactivate it instead.'); }
            }
            $s['tables'][$table] = array_values(array_filter($s['tables'][$table], static fn ($r) => $r['id'] !== (int) $a['p_id']));
            if ($field !== null) { $s['tables']['prices'] = array_values(array_filter($s['tables']['prices'] ?? [], static fn ($r) => $r[$field] !== (int) $a['p_id'])); }
            return null;
        case 'save_bom_template':
            need_writable($who, (int) $a['p_company']);
            if (!can_cost($who)) { throw pt(403, 'PT403', 'You do not have permission to change this.'); }
            $h = $a['p_header'];
            foreach ($s['tables']['bom_templates'] ?? [] as $t) {
                if (strtolower($t['name']) === strtolower($h['name']) && $t['id'] !== ($a['p_id'] ?? 0) && $t['company_id'] === (int) $a['p_company']) { throw pt(409, 'PT409', 'A template with that name already exists.'); }
            }
            if ($a['p_id'] === null) {
                $row = insert_row($s, 'bom_templates', ['company_id' => (int) $a['p_company']] + $h, $who);
            } else {
                $found = false;
                foreach ($s['tables']['bom_templates'] ?? [] as $i => $t) {
                    if ($t['id'] === (int) $a['p_id'] && $t['company_id'] === (int) $a['p_company']) {
                        if (stale((string) $t['updated_at'], (string) $a['p_expected'])) { throw pt(409, 'PT409', 'Someone else changed this template. Reload it and try again.'); }
                        $s['tables']['bom_templates'][$i] = array_merge($t, $h, ['updated_at' => stamp($s)]);
                        $row = $s['tables']['bom_templates'][$i]; $found = true;
                    }
                }
                if (!$found) { throw pt(404, 'PT404', 'No such template.'); }
            }
            $s['tables']['bom_template_items'] = array_values(array_filter($s['tables']['bom_template_items'] ?? [], static fn ($i) => $i['template_id'] !== $row['id']));
            foreach ($a['p_items'] as $n => $it) {
                $item = insert_row($s, 'bom_template_items', ['company_id' => (int) $a['p_company'], 'template_id' => $row['id'], 'line_no' => $n + 1, 'product_id' => $it['product_id'], 'brand_id' => $it['brand_id'], 'qty' => $it['qty'], 'note' => $it['note'] ?? ''], $who);
                if ($it['rate_override'] !== null || ($it['markup_pct'] ?? null) !== null) { insert_row($s, 'bom_template_item_costs', ['company_id' => (int) $a['p_company'], 'item_id' => $item['id'], 'rate_override' => $it['rate_override'], 'fixed_rate' => $it['fixed_rate'] ?? false, 'markup_pct' => $it['markup_pct'] ?? null], $who); }
            }
            return ['id' => $row['id'], 'updated_at' => $row['updated_at']];
        case 'compute_quote': case 'save_quote':
            need_member($who, (int) $a['p_company']); if ($fn === 'save_quote') { need_writable($who, (int) $a['p_company']); }
            $in = $a['p_input'];
            $costy = isset($in['default_markup_pct']);
            foreach ($in['boms'] ?? [] as $b) { $costy = $costy || array_key_exists('markup_pct', $b); foreach ($b['items'] ?? [] as $it) { $costy = $costy || array_key_exists('markup_pct', $it) || array_key_exists('unit_cost_override', $it); } }
            if ($costy && !can_cost($who)) { throw pt(403, 'PT403', 'You cannot set markup or cost prices.'); }
            if ($fn === 'compute_quote') {
                $q = ['status' => 'draft', 'subtotal' => 100, 'payable' => 118, '_input' => $in];
                return ['header' => ['subtotal' => 100, 'grand_total' => 118, 'payable' => 118], 'boms' => quote_json($s, $q, $who)['boms'], 'warnings' => []];
            }
            if ($a['p_quote_id'] === null) {
                $n = next_id($s, 'quote_numbers');
                $q = insert_row($s, 'quotes', ['company_id' => (int) $a['p_company'], 'qno' => sprintf('Q-%04d', $n), 'revision' => 1, 'status' => 'draft',
                    'title' => $in['title'] ?? '', 'customer_name' => $in['customer_name'] ?? '', 'customer_id' => $in['customer_id'] ?? null,
                    'quote_date' => $in['quote_date'] ?? '2026-10-14', 'freight' => $in['freight'] ?? 0, 'discount_amount' => 0, 'gst_amount' => 18, 'payable' => 118,
                    'pricelist_id' => $in['pricelist_id'] ?? null, '_input' => $in], $who);
            } else {
                $q = null;
                foreach ($s['tables']['quotes'] ?? [] as $i => $row) {
                    if ($row['id'] === (int) $a['p_quote_id'] && $row['company_id'] === (int) $a['p_company']) {
                        if ($who['role'] === 'user' && $row['created_by'] !== $who['uid']) { throw pt(403, 'PT403', 'You can only change quotes you created.'); }
                        if (stale((string) $row['updated_at'], (string) $a['p_expected'])) { throw pt(409, 'PT409', 'Someone else changed this quote. Reload it and apply your edit again.'); }
                        if ($row['status'] === 'void') { throw pt(409, 'PT409', 'A void quote cannot be edited. An administrator can restore it first.'); }
                        if ($row['status'] === 'invoiced') { throw pt(409, 'PT409', 'This quote has an invoice. Void the invoice first, then edit the quote.'); }
                        if ($who['role'] === 'user' && $row['status'] !== 'draft') { throw pt(403, 'PT403', 'A ' . $row['status'] . ' quote can only be changed by a manager.'); }
                        $s['tables']['quotes'][$i] = array_merge($row, ['_input' => $in, 'title' => $in['title'] ?? $row['title'], 'revision' => $row['revision'] + 1, 'updated_at' => stamp($s)]);
                        $q = $s['tables']['quotes'][$i];
                    }
                }
                if ($q === null) { throw pt(404, 'PT404', 'No such quote.'); }
            }
            return ['quote' => quote_json($s, $q, $who), 'warnings' => []];
        case 'get_quote':
            need_member($who, (int) $a['p_company']);
            foreach ($s['tables']['quotes'] ?? [] as $q) { if ($q['id'] === (int) $a['p_id'] && $q['company_id'] === (int) $a['p_company']) { return quote_json($s, $q, $who); } }
            return null;
        case 'set_quote_status':
            need_writable($who, (int) $a['p_company']);

            foreach ($s['tables']['quotes'] ?? [] as $i => $q) {
                if ($q['id'] !== (int) $a['p_quote_id'] || $q['company_id'] !== (int) $a['p_company']) { continue; }
                if (stale((string) $q['updated_at'], (string) $a['p_expected'])) { throw pt(409, 'PT409', 'Someone else changed this quote. Reload it and try again.'); }
                $valid = in_array($q['status'], ['draft', 'sent', 'won', 'lost'], true) ? $a['p_status'] !== $q['status'] : ($q['status'] === 'invoiced' && $a['p_status'] === 'void');
                if (!$valid) { throw pt(409, 'PT409', 'This quote is ' . $q['status'] . ' and cannot be changed to ' . $a['p_status'] . '.'); }
                if ($who['role'] === 'user' && !($q['status'] === 'draft' && in_array($a['p_status'], ['sent', 'void'], true) && $q['created_by'] === $who['uid'])) { throw pt(403, 'PT403', 'Only a manager can change the status of this quote.'); }
                if ($a['p_status'] === 'void' && ($a['p_reason'] ?? null) === null) { throw pt(400, 'PT400', 'Give a reason for voiding the quote.'); }
                $s['tables']['quotes'][$i]['status'] = $a['p_status']; $s['tables']['quotes'][$i]['updated_at'] = stamp($s);
                return quote_json($s, $s['tables']['quotes'][$i], $who);
            }
            throw pt(404, 'PT404', 'No such quote.');
        case 'create_invoice_from_quote':
            need_writable($who, (int) $a['p_company']);
            if (!can_cost($who)) { throw pt(403, 'PT403', 'You do not have permission to change this.'); }
            foreach ($s['tables']['quotes'] ?? [] as $i => $q) {
                if ($q['id'] !== (int) $a['p_quote_id'] || $q['company_id'] !== (int) $a['p_company']) { continue; }
                if (stale((string) $q['updated_at'], (string) $a['p_expected_quote'])) { throw pt(409, 'PT409', 'Someone else changed this quote. Reload it and try again.'); }
                if ($q['status'] !== 'won') { throw pt(409, 'PT409', 'Only a won quote can be invoiced.'); }
                $n = next_id($s, 'invoice_numbers');
                $inv = insert_row($s, 'invoices', ['company_id' => (int) $a['p_company'], 'quote_id' => $q['id'], 'qno' => $q['qno'], 'invoice_no' => sprintf('INV/2026-27/%04d', $n),
                    'invoice_date' => $a['p_invoice_date'] ?? '2026-10-14', 'due_date' => $a['p_due_date'] ?? '2026-10-29', 'amount' => $q['payable'], 'note' => $a['p_note'], 'payments' => []], $who);
                $s['tables']['quotes'][$i]['status'] = 'invoiced'; $s['tables']['quotes'][$i]['updated_at'] = stamp($s);
                return $inv;
            }
            throw pt(404, 'PT404', 'No such quote.');
        case 'restore_quote':
            need_writable($who, (int) $a['p_company']);
            if ($who['role'] !== 'admin') { throw pt(403, 'PT403', 'Only an administrator can restore a voided quote.'); }
            foreach ($s['tables']['quotes'] ?? [] as $i => $q) {
                if ($q['id'] !== (int) $a['p_quote_id'] || $q['company_id'] !== (int) $a['p_company']) { continue; }
                if (stale((string) $q['updated_at'], (string) $a['p_expected'])) { throw pt(409, 'PT409', 'Someone else changed this quote. Reload it and try again.'); }
                if ($q['status'] !== 'void') { throw pt(409, 'PT409', 'This quote is not void.'); }
                $s['tables']['quotes'][$i]['status'] = $q['prev_status'] ?? 'draft'; $s['tables']['quotes'][$i]['updated_at'] = stamp($s);
                return quote_json($s, $s['tables']['quotes'][$i], $who);
            }
            throw pt(404, 'PT404', 'That quote no longer exists.');
        case 'restore_invoice': case 'po_mark_reviewed':
            need_writable($who, (int) $a['p_company']);
            $isInv = $fn === 'restore_invoice';
            if ($isInv ? $who['role'] !== 'admin' : !can_cost($who)) { throw pt(403, 'PT403', 'You do not have permission to do that.'); }
            $tbl = $isInv ? 'invoices' : 'purchase_orders';
            foreach ($s['tables'][$tbl] ?? [] as $i => $r) {
                if ($r['id'] !== (int) $a['p_id'] || $r['company_id'] !== (int) $a['p_company']) { continue; }
                if (stale((string) $r['updated_at'], (string) $a['p_expected'])) { throw pt(409, 'PT409', 'Someone else changed this record. Reload it and try again.'); }
                if ($isInv) { if (!isset($r['void_at'])) { throw pt(409, 'PT409', 'This invoice is not void.'); } unset($s['tables'][$tbl][$i]['void_at']); }
                else { $s['tables'][$tbl][$i]['quote_changed'] = false; }
                $s['tables'][$tbl][$i]['updated_at'] = stamp($s);
                return $s['tables'][$tbl][$i];
            }
            throw pt(404, 'PT404', 'That record no longer exists.');
        case 'get_invoice': case 'update_invoice': case 'record_payment': case 'void_invoice':
            need_member($who, (int) $a['p_company']); if ($fn !== 'get_invoice') { need_writable($who, (int) $a['p_company']); }
            if (!can_cost($who)) { throw pt(403, 'PT403', 'You do not have permission to see invoices.'); }
            $id = (int) ($a['p_id'] ?? $a['p_invoice_id'] ?? 0);
            foreach ($s['tables']['invoices'] ?? [] as $i => $inv) {
                if ($inv['id'] !== $id || $inv['company_id'] !== (int) $a['p_company']) { continue; }
                if ($fn === 'record_payment') {
                    $paid = array_sum(array_map(static fn ($p) => $p['amount'], $inv['payments']));
                    if ((float) $a['p_amount'] > $inv['amount'] - $paid) { throw pt(409, 'PT409', 'That is more than the balance of this invoice.'); }
                    $s['tables']['invoices'][$i]['payments'][] = ['id' => next_id($s, 'payments'), 'amount' => (float) $a['p_amount'], 'paid_on' => $a['p_paid_on'], 'mode' => $a['p_mode']];
                } elseif ($fn === 'update_invoice') {
                    if (stale((string) $inv['updated_at'], (string) $a['p_expected'])) { throw pt(409, 'PT409', 'Someone else changed this invoice. Reload it and try again.'); }
                    $s['tables']['invoices'][$i]['due_date'] = $a['p_due_date']; $s['tables']['invoices'][$i]['updated_at'] = stamp($s);
                } elseif ($fn === 'void_invoice') {
                    if (stale((string) $inv['updated_at'], (string) $a['p_expected'])) { throw pt(409, 'PT409', 'Someone else changed this invoice. Reload it and try again.'); }
                    $s['tables']['invoices'][$i]['void_at'] = stamp($s); $s['tables']['invoices'][$i]['updated_at'] = stamp($s);
                }
                return $s['tables']['invoices'][$i];
            }
            throw pt(404, 'PT404', 'No such invoice.');
        case 'void_payment':
            need_writable($who, (int) $a['p_company']);
            if (!can_cost($who)) { throw pt(403, 'PT403', 'You do not have permission to change this.'); }
            foreach ($s['tables']['invoices'] ?? [] as $i => $inv) {
                foreach ($inv['payments'] as $pi => $p) {
                    if ($p['id'] === (int) $a['p_payment_id'] && $inv['company_id'] === (int) $a['p_company']) {
                        if (isset($p['void_at'])) { throw pt(409, 'PT409', 'That payment is already void.'); }
                        $s['tables']['invoices'][$i]['payments'][$pi]['void_at'] = stamp($s);
                        return $s['tables']['invoices'][$i];
                    }
                }
            }
            throw pt(404, 'PT404', 'No such payment.');
        case 'create_po_from_quote':
            need_writable($who, (int) $a['p_company']);
            if (!can_cost($who)) { throw pt(403, 'PT403', 'You do not have permission to change this.'); }
            foreach ($s['tables']['quotes'] ?? [] as $q) {
                if ($q['id'] === (int) $a['p_quote_id'] && $q['company_id'] === (int) $a['p_company']) {
                    if (!in_array($q['status'], ['won', 'invoiced'], true)) { throw pt(409, 'PT409', 'Only a won quote can have a purchase order.'); }
                    $n = next_id($s, 'po_numbers');
                    return insert_row($s, 'purchase_orders', ['company_id' => (int) $a['p_company'], 'quote_id' => $q['id'], 'qno' => $q['qno'], 'po_no' => sprintf('PO/2026-27/%04d', $n), 'status' => 'pending', 'items' => []], $who);
                }
            }
            throw pt(404, 'PT404', 'No such quote.');
        case 'get_purchase_order': case 'void_purchase_order':
            need_member($who, (int) $a['p_company']); if ($fn === 'void_purchase_order') { need_writable($who, (int) $a['p_company']); }
            if (!can_cost($who)) { throw pt(403, 'PT403', 'You do not have permission to see purchase orders.'); }
            foreach ($s['tables']['purchase_orders'] ?? [] as $i => $po) {
                if ($po['id'] === (int) $a['p_id'] && $po['company_id'] === (int) $a['p_company']) {
                    if ($fn === 'void_purchase_order') {
                        if (stale((string) $po['updated_at'], (string) $a['p_expected'])) { throw pt(409, 'PT409', 'Someone else changed this purchase order. Reload it and try again.'); }
                        $s['tables']['purchase_orders'][$i]['void_at'] = stamp($s);
                    }
                    return $s['tables']['purchase_orders'][$i];
                }
            }
            return $fn === 'get_purchase_order' ? null : throw pt(404, 'PT404', 'No such purchase order.');
        case 'dashboard':
            need_member($who, (int) $a['p_company']);
            $d = ['today' => '2026-10-14', 'quotes' => ['total' => count(array_filter($s['tables']['quotes'] ?? [], static fn ($q) => $q['company_id'] === (int) $a['p_company'] && ($q['status'] ?? '') !== 'void')), 'open_count' => 0, 'pipeline_value' => 0, 'won_count' => 0, 'won_value' => 0]];
            if (can_cost($who) || ($s['cfg']['leak_cost'] ?? false)) { $d['avg_markup_pct'] = 20; $d['invoices'] = ['count' => 0]; }
            return $d;
    }
    throw new FakeError(404, 'PGRST202', 'Could not find the function estimator.' . $fn);
}

// ── Request dispatch ──────────────────────────────────────────────────────
$method = $_SERVER['REQUEST_METHOD'];
$path = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
$q = $_GET;
$raw = file_get_contents('php://input');
$body = ($raw !== '' && str_contains($_SERVER['CONTENT_TYPE'] ?? '', 'json')) ? json_decode($raw, true) : null;

$s = load_state();
register_shutdown_function(static function () use (&$s): void { save_state($s); });      // whatever a handler changed is kept, however it ends

try {
    // control endpoints (tests only)
    if (str_starts_with($path, '/__ctl/')) {
        if (($_SERVER['HTTP_X_CTL'] ?? '') !== 'test-ctl') { out(403, ['error' => 'no']); }
        switch (substr($path, 7)) {
            case 'reset': @unlink($logFile); $s = fresh(); save_state($s); out(200, ['ok' => true]);
            case 'seed':
                foreach ($body['users'] ?? [] as $u) { $s['users'][$u['id']] = $u; }
                foreach ($body['tables'] ?? [] as $t => $rows) {
                    foreach ($rows as $r) { $s['tables'][$t][] = $r; if (isset($r['id']) && is_int($r['id'])) { $s['seq'][$t] = max($s['seq'][$t] ?? 0, $r['id']); } }
                }
                save_state($s); out(200, ['ok' => true]);
            case 'cfg': $s['cfg'] = array_merge($s['cfg'], $body ?? []); save_state($s); out(200, ['ok' => true]);
            case 'state': out(200, $s);
            case 'log': out(200, is_file($logFile) ? array_map(static fn ($l) => json_decode($l, true), array_filter(explode("\n", (string) file_get_contents($logFile)))) : []);
            case 'log_clear': @unlink($logFile); out(200, ['ok' => true]);
            case 'put_object': $s['storage'][$body['path']] = ['mime' => $body['mime'], 'b64' => $body['b64']]; save_state($s); out(200, ['ok' => true]);
            case 'set_row':
                foreach ($s['tables'][$body['table']] ?? [] as $i => $r) {
                    $hit = true; foreach ($body['where'] as $k => $v) { if (norm($r[$k] ?? null) !== norm($v)) { $hit = false; } }
                    if ($hit) { $s['tables'][$body['table']][$i] = array_merge($r, $body['set']); }
                }
                save_state($s); out(200, ['ok' => true]);
            case 'expire_tokens': foreach ($s['tokens'] as $k => $t) { unset($s['tokens'][$k]); } save_state($s); out(200, ['ok' => true]);
        }
        out(404, ['error' => 'unknown control']);
    }

    // injected failure for the next matching request
    $sig = $method . ' ' . $path;
    foreach ($s['cfg']['fail'] as $n => $f) {
        if (preg_match($f['match'], $sig) === 1) {
            unset($s['cfg']['fail'][$n]); save_state($s);
            log_line(['m' => $method, 'p' => $path, 'injected' => true]);
            out($f['status'], $f['body']);
        }
    }

    $entry = ['m' => $method, 'p' => $path, 'q' => $q, 'body' => $body, 'accept_profile' => $_SERVER['HTTP_ACCEPT_PROFILE'] ?? null,
              'content_profile' => $_SERVER['HTTP_CONTENT_PROFILE'] ?? null, 'prefer' => $_SERVER['HTTP_PREFER'] ?? null,
              'apikey' => ($_SERVER['HTTP_APIKEY'] ?? '') === SERVICE ? 'service' : (($_SERVER['HTTP_APIKEY'] ?? '') === ANON ? 'anon' : 'bad'),
              'bearer' => null, 'uid' => null];
    $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (str_starts_with($authHeader, 'Bearer ')) {
        $tk = substr($authHeader, 7);
        $entry['bearer'] = $tk === SERVICE ? 'service' : ($tk === ANON ? 'anon' : (isset($s['tokens'][$tk]) ? 'user' : 'unknown'));
        $entry['uid'] = $s['tokens'][$tk]['uid'] ?? null;
    }
    if (is_array($entry['body'] ?? null)) { foreach (['password', 'current_password', 'new_password'] as $secret) { if (isset($entry['body'][$secret])) { $entry['body'][$secret] = '[hidden]'; } } }
    $entry['ct'] = $_SERVER['CONTENT_TYPE'] ?? null;
    $entry['raw_len'] = strlen($raw);

    // ── GoTrue ──
    if (str_starts_with($path, '/auth/v1/')) {
        $apikey = $_SERVER['HTTP_APIKEY'] ?? '';
        if ($apikey !== ANON && $apikey !== SERVICE) { log_line($entry); out(401, ['message' => 'Invalid API key']); }
        $sub = substr($path, 9);
        if ($sub === 'token' && $method === 'POST') {
            $grant = $q['grant_type'] ?? '';
            if ($grant === 'password') {
                foreach ($s['users'] as $u) {
                    if (strtolower($u['email']) === strtolower((string) ($body['email'] ?? '')) && hash_equals($u['password'], (string) ($body['password'] ?? ''))) {
                        $at = 'at_' . bin2hex(random_bytes(12)); $rt = 'rt_' . bin2hex(random_bytes(12));
                        $s['tokens'][$at] = ['uid' => $u['id']]; $s['refresh'][$rt] = $u['id'];
                        save_state($s); log_line($entry);
                        out(200, ['access_token' => $at, 'refresh_token' => $rt, 'expires_in' => $s['cfg']['expires_in'], 'user' => ['id' => $u['id'], 'email' => $u['email']]]);
                    }
                }
                log_line($entry); out(400, ['error' => 'invalid_grant', 'error_description' => 'Invalid login credentials']);
            }
            if ($grant === 'refresh_token') {
                $rt = (string) ($body['refresh_token'] ?? '');
                if (!isset($s['refresh'][$rt])) { log_line($entry + ['refused' => true]); out(400, ['error' => 'invalid_grant', 'error_description' => 'Invalid Refresh Token: Already Used']); }
                $uid = $s['refresh'][$rt]; unset($s['refresh'][$rt]);
                $at = 'at_' . bin2hex(random_bytes(12)); $nrt = 'rt_' . bin2hex(random_bytes(12));
                $s['tokens'][$at] = ['uid' => $uid]; $s['refresh'][$nrt] = $uid;
                save_state($s); log_line($entry + ['refreshed' => true]);
                out(200, ['access_token' => $at, 'refresh_token' => $nrt, 'expires_in' => 3600, 'user' => ['id' => $uid, 'email' => $s['users'][$uid]['email']]]);
            }
        }
        if ($sub === 'recover' && $method === 'POST') {          // "Forgot password?": ALWAYS 200 (no user enumeration); a known address gets a recovery token, kept in state for the tests to read
            $to = strtolower((string) ($body['email'] ?? ''));
            foreach ($s['users'] as $u) {
                if (strtolower($u['email']) === $to) {
                    $tk = 'rec_' . bin2hex(random_bytes(12)); $s['tokens'][$tk] = ['uid' => $u['id']];
                    $s['recover'][] = ['email' => $u['email'], 'redirect_to' => $q['redirect_to'] ?? null, 'token' => $tk];
                }
            }
            save_state($s); log_line($entry); out(200, new stdClass());
        }
        if ($sub === 'logout' && $method === 'POST') {
            $tk = str_starts_with($authHeader, 'Bearer ') ? substr($authHeader, 7) : '';
            unset($s['tokens'][$tk]); save_state($s); log_line($entry); out(204);
        }
        if ($sub === 'user' && $method === 'PUT') {
            $tk = str_starts_with($authHeader, 'Bearer ') ? substr($authHeader, 7) : '';
            if (!isset($s['tokens'][$tk])) { log_line($entry); out(401, ['msg' => 'bad jwt']); }
            if (strlen((string) ($body['password'] ?? '')) < 6) { log_line($entry); out(422, ['msg' => 'Password should be at least 6 characters']); }
            $s['users'][$s['tokens'][$tk]['uid']]['password'] = $body['password'];
            save_state($s); $entry['body'] = ['password' => '[hidden]']; log_line($entry); out(200, ['id' => $s['tokens'][$tk]['uid'], 'email' => $s['users'][$s['tokens'][$tk]['uid']]['email'] ?? null]);
        }
        if (str_starts_with($sub, 'admin/users')) {
            if ($apikey !== SERVICE) { log_line($entry); out(403, ['msg' => 'not admin']); }
            $entry['body'] = isset($body['password']) ? ['password' => '[hidden]'] + $body : $body;
            if ($method === 'GET') {
                $page = max(1, (int) ($q['page'] ?? 1)); $per = (int) ($q['per_page'] ?? 100);
                $all = array_values($s['users']);
                log_line($entry); out(200, ['users' => array_map(static fn ($u) => ['id' => $u['id'], 'email' => $u['email']], array_slice($all, ($page - 1) * $per, $per))]);
            }
            if ($method === 'POST') {
                foreach ($s['users'] as $u) { if (strtolower($u['email']) === strtolower($body['email'])) { log_line($entry); out(422, ['msg' => 'A user with this email address has already been registered']); } }
                if (strlen((string) ($body['password'] ?? '')) < 6) { log_line($entry); out(422, ['msg' => 'Password should be at least 6 characters']); }
                $id = uuid4(); $s['users'][$id] = ['id' => $id, 'email' => $body['email'], 'password' => $body['password']];
                save_state($s); log_line($entry); out(200, ['id' => $id, 'email' => $body['email']]);
            }
            $uid = substr($sub, strlen('admin/users/'));
            if ($method === 'PUT' && isset($s['users'][$uid])) { $s['users'][$uid]['password'] = $body['password']; save_state($s); log_line($entry); out(200, ['id' => $uid]); }
            if ($method === 'DELETE' && isset($s['users'][$uid])) { unset($s['users'][$uid]); save_state($s); log_line($entry); out(200, []); }
            log_line($entry); out(404, ['msg' => 'User not found']);
        }
        log_line($entry); out(404, ['msg' => 'unknown auth route']);
    }

    // ── PostgREST ──
    if (str_starts_with($path, '/rest/v1/')) {
        $name = substr($path, 9);
        $profile = in_array($method, ['GET', 'HEAD'], true) ? ($_SERVER['HTTP_ACCEPT_PROFILE'] ?? null) : ($_SERVER['HTTP_CONTENT_PROFILE'] ?? null);
        if ($profile !== 'estimator') {
            log_line($entry);
            out(406, ['code' => 'PGRST106', 'message' => 'The schema must be one of the following: public']);
        }
        $who = caller($s);
        $entry['role'] = $who['role']; $entry['kind'] = $who['kind'];
        log_line($entry);
        if (str_starts_with($name, 'rpc/')) {
            // Like PostgREST: a body without a JSON content type is not read as arguments, so the call finds no function
            // (found on the real project: a function without arguments was sent as '{}' with curl's form content type).
            if ($method === 'POST' && stripos((string) ($_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? ''), 'application/json') !== 0) {
                out(404, ['code' => 'PGRST202', 'message' => 'Could not find the function estimator.' . substr($name, 4) . '({}) in the schema cache']);
            }
            $args = $method === 'GET' ? $q : (is_array($body) ? $body : []);
            if ($method === 'GET') {
                foreach (['limit', 'offset', 'order', 'select'] as $k) { unset($args[$k]); }
                foreach ($args as $k => $v) { if (ctype_digit((string) $v) && str_starts_with($k, 'p_')) { $args[$k] = (int) $v; } }
            }
            $res = rpc_call($s, substr($name, 4), $args, $who);
            save_state($s);
            if ($method === 'GET' && is_array($res) && array_is_list($res)) {
                $res = sort_rows($res, $q['order'] ?? null);
                $res = array_slice($res, (int) ($q['offset'] ?? 0), min((int) ($q['limit'] ?? 1000), (int) $s['cfg']['max_rows']));
            }
            out(200, $res === null ? 'null' : $res, $res === null ? ['Content-Type' => 'application/json'] : []);
        }
        handle_rest($s, $name, $method, $q, $body, $who);
    }

    // ── Storage ──
    if (str_starts_with($path, '/storage/v1/')) {
        $who = caller($s);
        $entry['kind'] = $who['kind']; log_line($entry);
        if ($who['kind'] !== 'user' || $who['role'] === null) { out(403, ['message' => 'new row violates row-level security policy']); }
        $sub = substr($path, 12);
        if (preg_match('#^object/(authenticated/)?estimator-files/(.+)$#', $sub, $m) === 1) {
            $objPath = $m[2];
            $company = (int) explode('/', $objPath)[0];
            if (!in_array($company, $who['companies'], true)) { out(404, ['message' => 'Object not found']); }
            if ($method === 'POST') {
                if (isset($s['storage'][$objPath])) { out(409, ['message' => 'The resource already exists']); }
                $s['storage'][$objPath] = ['mime' => $_SERVER['CONTENT_TYPE'] ?? '', 'b64' => base64_encode($raw)];
                save_state($s); out(200, ['Key' => 'estimator-files/' . $objPath]);
            }
            if ($method === 'GET') {
                if (!isset($s['storage'][$objPath])) { out(404, ['message' => 'Object not found']); }
                out(200, base64_decode($s['storage'][$objPath]['b64']), ['Content-Type' => $s['storage'][$objPath]['mime']]);
            }
            if ($method === 'DELETE') { unset($s['storage'][$objPath]); save_state($s); out(200, []); }
        }
        out(404, ['message' => 'unknown storage route']);
    }

    out(404, ['message' => 'unknown']);
} catch (FakeError $e) {
    save_state($s);
    out($e->status, ['code' => $e->sqlstate, 'message' => $e->getMessage(), 'details' => $e->details ?: null, 'hint' => null]);
}
