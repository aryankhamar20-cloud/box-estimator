<?php
declare(strict_types=1);

/**
 * A stand-in for the Admin Hub AND the Supabase calls the Hub sign-in makes, for tests/php/cases/hub_sso_test.php.
 * Run as the router of PHP's built-in server:  HUB_FAKE_STATE=<file> php -S 127.0.0.1:PORT tests/php/fake_hub.php
 *
 * Hub       GET /sso/health, GET /sso/authorize (302 to <app_url>/sso/callback?code&state),
 *           POST /api/sso/token (X-Hub-App / X-Hub-Key, PKCE checked, code single use, EdDSA assertion), POST /api/sso/check
 * Supabase  GET /rest/v1/profiles, GET /rest/v1/companies, POST /rest/v1/rpc/my_apps (the person's own JWT),
 *           POST /rest/v1/rpc/login_throttle_*, POST /auth/v1/token (password), POST /auth/v1/logout, POST /rest/v1/audit_log
 * Control   POST /__ctl/<reset|add_person|set|state|public_key>   (JSON body)
 *
 * State lives in a JSON file (the built-in server forgets everything between requests). Every request is logged so a
 * test can prove what was (not) called. It holds only what a test puts in it: no business data.
 */

const APP_KEY = 'hub-app-key-for-tests-0123456789abcdef';

function b64u(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }

$stateFile = (string) getenv('HUB_FAKE_STATE');
function load_state(string $file): array
{
    $raw = @file_get_contents($file);
    $s = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($s)) {
        $kp = sodium_crypto_sign_keypair();
        $other = sodium_crypto_sign_keypair();
        $s = fresh_state() + ['public' => base64_encode(sodium_crypto_sign_publickey($kp)), 'secret' => base64_encode(sodium_crypto_sign_secretkey($kp)),
                              'other_secret' => base64_encode(sodium_crypto_sign_secretkey($other))];
    }
    return $s;
}
function fresh_state(): array
{
    return ['people' => [], 'codes' => [], 'requests' => [], 'audit' => [], 'hub_person' => null, 'session_status' => [],
            'default_status' => 'ok', 'check_status_code' => 200, 'token_status_code' => 200, 'health_status' => 204,
            'claim_overrides' => [], 'sign_alg' => 'EdDSA', 'sign_with' => 'good', 'fixed_jti' => null, 'drop_tokens' => false,
            'token_sub_override' => null, 'app_url' => ''];
}
function save_state(string $file, array $s): void { file_put_contents($file, json_encode($s), LOCK_EX); }

function send(int $status, mixed $body = null, array $headers = []): never
{
    http_response_code($status);
    foreach ($headers as $k => $v) { header("$k: $v"); }
    if ($body !== null) {
        header('Content-Type: application/json');
        echo json_encode($body);
    }
    exit;
}

function access_token(array $person, ?string $sub = null): string
{
    $h = b64u('{"alg":"HS256","typ":"JWT"}');
    $p = b64u(json_encode(['sub' => $sub ?? $person['id'], 'email' => $person['email'], 'role' => 'authenticated', 'exp' => time() + 3600]));
    return $h . '.' . $p . '.' . b64u(random_bytes(32));
}

function person_by_token(array $s, string $auth): ?array
{
    $parts = explode('.', preg_replace('/^Bearer /', '', $auth));
    $claims = count($parts) === 3 ? json_decode((string) base64_decode(strtr($parts[1], '-_', '+/')), true) : null;
    foreach ($s['people'] as $p) {
        if (is_array($claims) && ($claims['sub'] ?? null) === $p['id']) { return $p; }
    }
    return null;
}

function sign_jwt(array $s, array $claims): string
{
    $alg = $s['sign_alg'];
    $secret = (string) base64_decode($s['sign_with'] === 'good' ? $s['secret'] : $s['other_secret']);
    $h = b64u(json_encode(['alg' => $alg, 'typ' => 'JWT']));
    $p = b64u(json_encode($claims));
    if ($alg === 'none') { return "$h.$p."; }
    if ($alg === 'HS256') { return "$h.$p." . b64u(hash_hmac('sha256', "$h.$p", $secret, true)); }
    return "$h.$p." . b64u(sodium_crypto_sign_detached("$h.$p", $secret));
}

$method = $_SERVER['REQUEST_METHOD'];
$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';
parse_str((string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_QUERY), $q);
$raw = file_get_contents('php://input');
$body = $raw !== '' && $raw !== false ? json_decode($raw, true) : null;
$s = load_state($stateFile);

// ── control ────────────────────────────────────────────────────────────────────
if (str_starts_with($uri, '/__ctl/')) {
    $what = substr($uri, 7);
    if ($what === 'reset') {
        $keep = ['public' => $s['public'], 'secret' => $s['secret'], 'other_secret' => $s['other_secret']];
        $s = fresh_state() + $keep;
    } elseif ($what === 'add_person') {
        $email = (string) $body['email'];
        $id = sprintf('%08x-%04x-4%03x-8%03x-%012x', random_int(0, 0xffffffff), random_int(0, 0xffff), random_int(0, 0xfff), random_int(0, 0xfff), random_int(0, 0xffffffffffff));
        $role = (string) ($body['role'] ?? 'manager');
        $hubRole = (string) ($body['hub_role'] ?? $role);
        $s['people'][$email] = [
            'id' => $id, 'email' => $email, 'password' => (string) ($body['password'] ?? 'pw-for-tests-123'),
            'profile' => ['user_id' => $id, 'email' => $email, 'full_name' => 'T', 'role' => $role, 'is_active' => ($body['active'] ?? true) === true,
                          'must_change_password' => ($body['must_change'] ?? false) === true],
            'hub_role' => $hubRole,
            'my_apps' => array_key_exists('my_apps', $body) ? $body['my_apps'] : $hubRole,
            'no_profile' => ($body['no_profile'] ?? false) === true,
        ];
        save_state($stateFile, $s);
        send(200, $s['people'][$email]);
    } elseif ($what === 'set') {
        foreach ((array) $body as $k => $v) { $s[$k] = $v; }
    } elseif ($what === 'public_key') {
        save_state($stateFile, $s);       // the key pair made by the first load must survive the next request
        send(200, ['public' => $s['public']]);
    } elseif ($what === 'state') {
        send(200, $s);
    }
    save_state($stateFile, $s);
    send(200, ['ok' => true]);
}

// ── record every other request ───────────────────────────────────────────────────
$hdr = static fn (string $n): ?string => $_SERVER['HTTP_' . strtoupper(str_replace('-', '_', $n))] ?? null;
$s['requests'][] = ['method' => $method, 'path' => $uri, 'auth' => $hdr('Authorization'), 'apikey' => $hdr('apikey'), 'hub_app' => $hdr('X-Hub-App'),
                    'hub_key' => $hdr('X-Hub-Key'), 'profile' => $hdr('Content-Profile'), 'body' => $body];
save_state($stateFile, $s);

// ── Hub ────────────────────────────────────────────────────────────────────────
if ($uri === '/sso/health') { send((int) $s['health_status']); }

if ($uri === '/sso/authorize' && $method === 'GET') {
    $person = $s['people'][$s['hub_person'] ?? ''] ?? null;
    if (($q['app'] ?? '') !== 'estimator' || ($q['code_challenge_method'] ?? '') !== 'S256' || $person === null || empty($q['state']) || empty($q['code_challenge'])) {
        send(400, ['error' => 'refused']);
    }
    $code = b64u(random_bytes(32));
    $s['codes'][$code] = ['challenge' => $q['code_challenge'], 'person' => $person['email'], 'used' => false];
    save_state($stateFile, $s);
    send(302, null, ['Location' => $s['app_url'] . '/sso/callback?' . http_build_query(['code' => $code, 'state' => $q['state']])]);
}

if ($uri === '/api/sso/token' && $method === 'POST') {
    if ($hdr('X-Hub-App') !== 'estimator' || $hdr('X-Hub-Key') !== APP_KEY) { send(401, ['error' => 'refused']); }
    if ((int) $s['token_status_code'] !== 200) { send((int) $s['token_status_code'], ['error' => 'down']); }
    $code = (string) ($body['code'] ?? '');
    $entry = $s['codes'][$code] ?? null;
    $verifier = (string) ($body['code_verifier'] ?? '');
    if ($entry === null || $entry['used'] || b64u(hash('sha256', $verifier, true)) !== $entry['challenge']) { send(400, ['error' => 'refused']); }
    $s['codes'][$code]['used'] = true;
    $person = $s['people'][$entry['person']];
    $now = time();
    $claims = ['iss' => 'mysolar-hub', 'aud' => 'estimator', 'sub' => $person['id'], 'sid' => sprintf('%08x-%04x-4%03x-8%03x-%012x', random_int(0, 0xffffffff), random_int(0, 0xffff), random_int(0, 0xfff), random_int(0, 0xfff), random_int(0, 0xffffffffffff)),
               'app_role' => $person['hub_role'], 'hub_role' => 'user', 'iat' => $now, 'exp' => $now + 300,
               'jti' => $s['fixed_jti'] ?? bin2hex(random_bytes(16)), 'nonce' => $body['nonce'] ?? null];
    $claims = array_merge($claims, $s['claim_overrides']);
    $out = ['assertion' => sign_jwt($s, $claims)];
    if ($s['drop_tokens'] !== true) {
        $out['access_token'] = access_token($person, $s['token_sub_override']);
        $out['refresh_token'] = 'refresh-' . b64u(random_bytes(9));
        $out['expires_in'] = 3600;
    }
    save_state($stateFile, $s);
    send(200, $out);
}

if ($uri === '/api/sso/check' && $method === 'POST') {
    if ($hdr('X-Hub-Key') !== APP_KEY) { send(401, ['error' => 'refused']); }
    if ((int) $s['check_status_code'] !== 200) { send((int) $s['check_status_code'], []); }
    send(200, ['status' => $s['session_status'][$body['sid'] ?? ''] ?? $s['default_status']]);
}

// ── Supabase ───────────────────────────────────────────────────────────────────
$user = person_by_token($s, (string) $hdr('Authorization'));
if ($uri === '/rest/v1/profiles' && $method === 'GET') {
    $wanted = preg_replace('/^eq\./', '', (string) ($q['user_id'] ?? ''));
    $rows = [];
    foreach ($s['people'] as $p) {
        if ($p['id'] === $wanted && $user !== null && $user['id'] === $wanted && !$p['no_profile']) { $rows[] = $p['profile']; }
    }
    send(200, $rows);
}
if ($uri === '/rest/v1/companies' && $method === 'GET') { send(200, [['id' => 1, 'name' => 'MY SOLAR POWER PVT LTD', 'is_active' => true]]); }
if ($uri === '/rest/v1/rpc/my_apps' && $method === 'POST') {
    if ($user === null) { send(401, ['message' => 'JWT invalid']); }
    send(200, $user['my_apps'] === null ? [] : [['slug' => 'estimator', 'app_role' => $user['my_apps']]]);
}
if (str_starts_with($uri, '/rest/v1/rpc/login_throttle_')) { send(200, str_ends_with($uri, 'begin') ? 0 : null); }
if ($uri === '/auth/v1/token' && ($q['grant_type'] ?? '') === 'password' && $method === 'POST') {
    $p = $s['people'][strtolower((string) ($body['email'] ?? ''))] ?? null;
    if ($p === null || $p['password'] !== ($body['password'] ?? null)) { send(400, ['error' => 'invalid_grant', 'error_description' => 'Invalid login credentials']); }
    send(200, ['access_token' => access_token($p), 'refresh_token' => 'legacy-refresh-token', 'expires_in' => 3600, 'user' => ['id' => $p['id'], 'email' => $p['email']]]);
}
if ($uri === '/auth/v1/logout' && $method === 'POST') { send(204); }
if ($uri === '/rest/v1/audit_log' && $method === 'POST') {
    $s = load_state($stateFile);
    foreach (array_is_list((array) $body) ? $body : [$body] as $row) { $s['audit'][] = $row; }
    save_state($stateFile, $s);
    send(201, $body);
}
send(404, ['message' => 'not faked']);
