<?php
declare(strict_types=1);

/**
 * Front door of the fake Supabase for the end-to-end self-test:
 *     php -S 127.0.0.1:<free port> tests/e2e-real/fake_front.php      (env FAKE_STATE_FILE=<tmp file>)
 *
 * It answers ONLY what the real Supabase project answers through the SQL support file tools/e2e-real/sql/e2e_support.sql and
 * through the service-key Storage endpoints (list / bulk delete), by working on the same JSON state file as the fake.
 * Every other request is handed to tests/php/fake_supabase.php unchanged. It is a stand-in for the SHAPE of those answers, not for
 * the SQL: the real functions are proven on a throw-away PostgreSQL by tools/e2e-real/db-local-check.py.
 *
 * Switches for the self-test (a JSON file next to the state file, <state>.e2e): {"no_flag":true} makes e2e_make_company return an
 * UNFLAGGED company (the harness must refuse to continue), {"missing":true} makes the e2e_* functions "not exist" (PGRST202).
 * Nothing here contacts any network host.
 */

const SERVICE_KEY = 'test-service-key';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$path = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH));
$stateFile = (string) getenv('FAKE_STATE_FILE');

$isRpc = preg_match('#^/rest/v1/rpc/(e2e_[a-z_]+)$#', $path, $m) === 1;
$isList = $method === 'POST' && $path === '/storage/v1/object/list/estimator-files';
$isBulkDelete = $method === 'DELETE' && $path === '/storage/v1/object/estimator-files';
if (!$isRpc && !$isList && !$isBulkDelete) {
    require __DIR__ . '/../php/fake_supabase.php';
    exit;
}

function reply(int $status, mixed $body): never
{
    http_response_code($status);
    header('Content-Type: application/json');
    echo json_encode($body);
    exit;
}

if (($_SERVER['HTTP_APIKEY'] ?? '') !== SERVICE_KEY || ($_SERVER['HTTP_AUTHORIZATION'] ?? '') !== 'Bearer ' . SERVICE_KEY) {
    reply(401, ['message' => 'service role only']);
}
$opts = is_file($stateFile . '.e2e') ? (array) json_decode((string) file_get_contents($stateFile . '.e2e'), true) : [];
$raw = file_get_contents('php://input');
$body = $raw !== '' ? (array) json_decode($raw, true) : [];

$s = is_file($stateFile) ? json_decode((string) file_get_contents($stateFile), true) : null;
if (!is_array($s)) {
    reply(500, ['message' => 'fake state missing']);
}
function save(array $s): void
{
    global $stateFile;
    file_put_contents($stateFile, json_encode($s), LOCK_EX);
}
function tm(): string
{
    return '2026-10-14T00:00:00.000000+00:00';
}

if ($isList) {
    $prefix = (string) ($body['prefix'] ?? '');
    $items = [];
    $seen = [];
    foreach (array_keys($s['storage'] ?? []) as $key) {
        if (!str_starts_with((string) $key, $prefix)) { continue; }
        $rest = substr((string) $key, strlen($prefix));
        if (str_contains($rest, '/')) {
            $folder = explode('/', $rest)[0];
            if (!isset($seen[$folder])) { $seen[$folder] = true; $items[] = ['name' => $folder, 'id' => null, 'metadata' => null]; }
        } else {
            $items[] = ['name' => $rest, 'id' => md5((string) $key), 'metadata' => ['size' => 1]];
        }
    }
    reply(200, array_slice($items, (int) ($body['offset'] ?? 0), (int) ($body['limit'] ?? 100)));
}
if ($isBulkDelete) {
    foreach ((array) ($body['prefixes'] ?? []) as $p) { unset($s['storage'][$p]); }
    save($s);
    reply(200, []);
}

// ── the e2e_* functions ──
$fn = $m[1];
if (!empty($opts['missing'])) {
    reply(404, ['code' => 'PGRST202', 'message' => 'Could not find the function estimator.' . $fn . ' in the schema cache']);
}
$s['seq'] = $s['seq'] ?? [];
$companies = $s['tables']['companies'] ?? [];
$profiles = $s['tables']['profiles'] ?? [];
$email_like = static fn (string $e, string $prefix): bool => str_starts_with(strtolower($e), $prefix) && str_ends_with(strtolower($e), '@e2e.invalid');
$prefix_ok = static fn (string $p): bool => preg_match('/^e2e-([0-9a-f]{6,12})?$/', $p) === 1;

switch ($fn) {
    case 'e2e_make_company':
        $name = (string) ($body['p_name'] ?? '');
        if (preg_match('/^e2e-[0-9a-f]{6,12}-[A-Za-z0-9]{1,20}$/', $name) !== 1) {
            reply(400, ['code' => 'PT400', 'message' => 'e2e_make_company: the name must look like e2e-<6 to 12 hex digits>-<letters or digits>']);
        }
        foreach ($companies as $c) { if (strtolower($c['name']) === strtolower($name)) { reply(409, ['code' => '23505', 'message' => 'duplicate key value']); } }
        $id = ($s['seq']['companies'] = ($s['seq']['companies'] ?? 0) + 1);
        $flag = empty($opts['no_flag']);
        $s['tables']['companies'][] = ['id' => $id, 'name' => $name, 'is_active' => true, 'is_test' => $flag, 'created_at' => tm(), 'updated_at' => tm()];
        $s['tables']['company_settings'][] = ['company_id' => $id, 'id' => $id, 'legal_name' => $name, 'logo_path' => null, 'quote_prefix' => 'Q', 'invoice_prefix' => 'INV', 'po_prefix' => 'PO', 'gst_rate' => 18, 'updated_at' => tm()];
        $s['tables']['company_cost_settings'][] = ['company_id' => $id, 'default_markup_pct' => 20, 'updated_at' => tm()];
        save($s);
        reply(200, ['id' => $id, 'name' => $name, 'is_test' => $flag]);

    case 'e2e_make_admin':
        $uid = (string) ($body['p_user'] ?? ''); $mail = strtolower(trim((string) ($body['p_email'] ?? ''))); $cid = (int) ($body['p_company'] ?? 0);
        if (preg_match('/^e2e-[0-9a-f]{6,12}-[a-z0-9]{1,20}@e2e\.invalid$/', $mail) !== 1) { reply(400, ['code' => 'PT400', 'message' => 'e2e_make_admin: the email must look like e2e-<hex>-<name>@e2e.invalid']); }
        $u = $s['users'][$uid] ?? null;
        if ($u === null || strtolower($u['email']) !== $mail) { reply(404, ['code' => 'PT404', 'message' => 'e2e_make_admin: no Auth login with that id and email']); }
        $ok = false; foreach ($companies as $c) { if ($c['id'] === $cid && !empty($c['is_test'])) { $ok = true; } }
        if (!$ok) { reply(403, ['code' => 'PT403', 'message' => 'e2e_make_admin: the company is not a test company']); }
        $s['tables']['profiles'][] = ['user_id' => $uid, 'email' => $mail, 'full_name' => 'E2E admin', 'role' => 'admin', 'is_active' => true, 'created_at' => tm()];
        $s['tables']['user_companies'][] = ['user_id' => $uid, 'company_id' => $cid];
        save($s);
        reply(200, ['user_id' => $uid, 'email' => $mail, 'role' => 'admin']);

    case 'e2e_inventory':
    case 'e2e_cleanup':
        $prefix = (string) ($body['p_prefix'] ?? '');
        if (!$prefix_ok($prefix)) { reply(400, ['code' => 'PT400', 'message' => $fn . ': the prefix must be e2e- or e2e-<6 to 12 hex digits>']); }
        $mine = array_values(array_filter($companies, static fn ($c) => str_starts_with((string) $c['name'], $prefix)));
        $testIds = array_map(static fn ($c) => $c['id'], array_values(array_filter($mine, static fn ($c) => !empty($c['is_test']))));
        $authUsers = array_values(array_filter($s['users'] ?? [], static fn ($u) => $email_like((string) $u['email'], $prefix)));
        $profs = array_values(array_filter($profiles, static fn ($p) => $email_like((string) $p['email'], $prefix)));
        $uids = array_values(array_unique(array_merge(array_map(static fn ($u) => $u['id'], $authUsers), array_map(static fn ($p) => $p['user_id'], $profs))));
        $outside = array_filter($s['tables']['audit_log'] ?? [], static fn ($a) => in_array($a['actor'] ?? null, $uids, true) && ($a['company_id'] ?? null) !== null && !in_array($a['company_id'], $testIds, true));
        $foreign = count(array_filter($outside, static fn ($a) => !in_array($a['entity'] ?? '', ['session', 'auth'], true)));
        $sessions = count(array_filter($outside, static fn ($a) => in_array($a['entity'] ?? '', ['session', 'auth'], true)));
        if ($fn === 'e2e_inventory') {
            reply(200, [
                'companies' => array_map(static fn ($c) => ['id' => $c['id'], 'name' => $c['name'], 'is_test' => !empty($c['is_test']), 'is_active' => $c['is_active']], $mine),
                'profiles' => array_map(static fn ($p) => ['user_id' => $p['user_id'], 'email' => $p['email'], 'role' => $p['role'], 'is_active' => $p['is_active']], $profs),
                'auth_users' => array_map(static fn ($u) => ['id' => $u['id'], 'email' => $u['email']], $authUsers),
                'foreign_audit_rows' => $foreign, 'foreign_session_events' => $sessions,
            ]);
        }
        $unflagged = array_values(array_map(static fn ($c) => ['id' => $c['id'], 'name' => $c['name']], array_filter($mine, static fn ($c) => empty($c['is_test']))));
        foreach (array_keys($s['tables']) as $table) {
            if ($table === 'companies') { continue; }
            $s['tables'][$table] = array_values(array_filter($s['tables'][$table], static function ($r) use ($testIds, $uids, $table) {
                if (isset($r['company_id']) && in_array($r['company_id'], $testIds, true)) { return false; }
                if (in_array($table, ['profiles', 'user_companies'], true) && in_array($r['user_id'] ?? null, $uids, true)) { return false; }
                return true;
            }));
        }
        $s['tables']['companies'] = array_values(array_filter($companies, static fn ($c) => !in_array($c['id'], $testIds, true)));
        $s['throttle'] = array_values(array_filter($s['throttle'] ?? [], static fn ($t) => !$email_like((string) $t[0], $prefix)));
        save($s);
        reply(200, ['companies_removed' => count($testIds), 'profiles_removed' => count($profs), 'login_ids' => $uids, 'unflagged_lookalikes' => $unflagged, 'foreign_audit_rows' => $foreign]);
}
reply(404, ['code' => 'PGRST202', 'message' => 'Could not find the function estimator.' . $fn]);
