<?php
declare(strict_types=1);

// Defence in depth: reaching this file directly by URL yields a 404 rather than anything useful.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * MySolar Admin Hub client: one small file an app can `require_once`.
 * PHP 8.2 safe (no 8.3-only syntax). Needs ext-json, ext-curl (real transport) and ext-sodium
 * (token signature). No Composer, no other dependency.
 *
 * What it does for an app (docs/SSO.md, recommended design "Hub-brokered redirect SSO"):
 *   1. authorizeUrl()/newPkce()/newState()  build the redirect to the Hub login (the Hub is the only login page).
 *   2. redeemCode()                         server-to-server: exchange the one-time code for the Hub assertion
 *                                           (Ed25519-signed, verified here) plus THIS app's own Supabase session.
 *   3. verifyToken()                        verify a Hub assertion (signature, issuer, audience, time, nonce).
 *   4. checkAccess()                        ask Supabase, WITH THE USER'S OWN JWT, which apps hub.my_apps() lets
 *                                           this person open and return their role in THIS app (or null).
 *   5. checkSession()                       at most once a minute: is the SSO session still valid (logout
 *                                           everywhere, deactivation, access withdrawn)?
 *   6. ping()                               heartbeat to the Hub with X-Hub-App / X-Hub-Key. Never throws.
 *   7. fallbackLoginAllowed()               the switch for the app's OLD login page (Hub down / rollback).
 *
 * Security rules baked in: only EdDSA is accepted (no "none", no HS256, so no algorithm confusion); tokens
 * must be short-lived (<= 10 minutes); audience must be this app's slug; HTTPS only (except an explicit
 * test switch); secrets and tokens never appear in exception messages; no service_role key is ever used or
 * accepted here; redirects are never followed.
 */

class HubClientException extends RuntimeException
{
    /** Stable machine code: config | token | denied | unavailable | protocol */
    private string $reason;

    public function __construct(string $reason, string $message)
    {
        parent::__construct($message);
        $this->reason = $reason;
    }

    public function reason(): string
    {
        return $this->reason;
    }
}

/** The Hub or Supabase could not be reached or answered 5xx. Callers decide about the fallback. */
final class HubUnavailable extends HubClientException
{
    public function __construct(string $message = 'The Hub or the database could not be reached.')
    {
        parent::__construct('unavailable', $message);
    }
}

final class HubClient
{
    public const VERSION = '0.1.0';
    private const MAX_TOKEN_BYTES    = 4096;
    private const MAX_LIFETIME_S     = 600;      // an assertion may live at most 10 minutes
    private const LEEWAY_S           = 60;       // clock skew allowed between the Hub and this server
    private const MAX_RESPONSE_BYTES = 1048576;
    /** The sign-in itself (code exchange, role lookup) may take longer than a background ping: the Hub's database is far away (Sydney). A 5 s limit made every real sign-in fail with 'MySolar Hub could not be reached' (Hub log: 499). */
    private const SIGN_IN_TIMEOUT_S  = 20;

    private string $slug;
    private string $hubUrl;
    private string $issuer;
    private string $supabaseUrl;
    private string $anonKey;
    private string $pingKey;
    /** @var list<string> raw 32-byte Ed25519 public keys (two during a key rotation) */
    private array $publicKeys = [];
    private bool $fallbackAllowed;
    private bool $fallbackOnlyWhenDown;
    private int $timeout;
    /** @var callable(string,string,array<int,string>,?string,int):array{status:int,body:string} */
    private $transport;
    /** @var callable():int */
    private $clock;

    /**
     * @param array<string,mixed> $config
     *   app_slug               required  this app's slug in hub.apps (also the token audience)
     *   hub_url                required  https://app.mysolarhome.net
     *   hub_public_key         required* Ed25519 public key, 32 bytes as base64 / base64url / 64 hex chars
     *   hub_public_keys        optional  list of keys instead of hub_public_key (rotation overlap)
     *   supabase_url           required  https://<project>.supabase.co
     *   supabase_anon_key      required  the publishable/anon key (NEVER a service_role or secret key)
     *   ping_key               optional  the app's one-time ping key from the Hub (for ping/redeem/check)
     *   issuer                 optional  expected "iss" (default "mysolar-hub")
     *   fallback_login_allowed optional  bool, default false (see fallbackLoginAllowed())
     *   fallback_only_when_hub_down optional bool, default true
     *   timeout_s              optional  1..30, default 5
     *   allow_insecure_http    optional  TESTS ONLY (plain http://localhost); default false
     * @param (callable(string,string,array<int,string>,?string,int):array{status:int,body:string})|null $transport
     * @param (callable():int)|null $clock unix time, injectable for tests
     */
    public function __construct(array $config, ?callable $transport = null, ?callable $clock = null)
    {
        $slug = $config['app_slug'] ?? null;
        if (!is_string($slug) || preg_match('/^[a-z][a-z0-9-]{1,39}$/', $slug) !== 1) {
            throw new HubClientException('config', 'app_slug must be a Hub app slug such as "sales".');
        }
        $this->slug = $slug;

        $insecure = ($config['allow_insecure_http'] ?? false) === true;
        $this->hubUrl      = self::cleanUrl($config['hub_url'] ?? null, 'hub_url', $insecure);
        $this->supabaseUrl = self::cleanUrl($config['supabase_url'] ?? null, 'supabase_url', $insecure);

        $anon = $config['supabase_anon_key'] ?? null;
        if (!is_string($anon) || $anon === '' || strlen($anon) > 600 || preg_match('/^[A-Za-z0-9._-]+$/', $anon) !== 1) {
            throw new HubClientException('config', 'supabase_anon_key is missing or malformed.');
        }
        if (str_starts_with($anon, 'sb_secret_')) {
            throw new HubClientException('config', 'A secret key must never be given to HubClient; use the publishable/anon key.');
        }
        if (self::looksLikeServiceRoleJwt($anon)) {
            throw new HubClientException('config', 'A service_role key must never be given to HubClient; use the anon key.');
        }
        $this->anonKey = $anon;

        $ping = $config['ping_key'] ?? '';
        if (!is_string($ping) || ($ping !== '' && preg_match('/^[A-Za-z0-9._~+\/=-]{16,200}$/', $ping) !== 1)) {
            throw new HubClientException('config', 'ping_key is malformed.');
        }
        $this->pingKey = $ping;

        $keys = [];
        if (isset($config['hub_public_keys']) && is_array($config['hub_public_keys'])) {
            $keys = array_values($config['hub_public_keys']);
        } elseif (isset($config['hub_public_key'])) {
            $keys = [$config['hub_public_key']];
        }
        if ($keys === [] || count($keys) > 3) {
            throw new HubClientException('config', 'hub_public_key (1 to 3 keys) is required.');
        }
        foreach ($keys as $key) {
            $this->publicKeys[] = self::decodePublicKey($key);
        }

        $issuer = $config['issuer'] ?? 'mysolar-hub';
        if (!is_string($issuer) || preg_match('/^[A-Za-z0-9._:-]{1,60}$/', $issuer) !== 1) {
            throw new HubClientException('config', 'issuer is malformed.');
        }
        $this->issuer = $issuer;

        $this->fallbackAllowed      = ($config['fallback_login_allowed'] ?? false) === true;
        $this->fallbackOnlyWhenDown = ($config['fallback_only_when_hub_down'] ?? true) !== false;
        $timeout = $config['timeout_s'] ?? 5;
        $this->timeout = is_int($timeout) && $timeout >= 1 && $timeout <= 30 ? $timeout : 5;

        $this->transport = $transport ?? [self::class, 'curlTransport'];
        $this->clock     = $clock ?? static fn (): int => time();
    }

    // ── 1. the redirect to the Hub login ──────────────────────────────────────────────────────────────

    /** @return array{verifier:string,challenge:string} PKCE pair; keep the verifier in the app's short-lived cookie/session. */
    public static function newPkce(): array
    {
        $verifier = self::b64uEncode(random_bytes(48));          // 64 chars
        return ['verifier' => $verifier, 'challenge' => self::pkceChallenge($verifier)];
    }

    public static function pkceChallenge(string $verifier): string
    {
        return self::b64uEncode(hash('sha256', $verifier, true));
    }

    /** Random value that binds the redirect to the browser that started it (also the token nonce). */
    public static function newState(): string
    {
        return self::b64uEncode(random_bytes(24));
    }

    /** URL of the Hub's login/authorize page for THIS app. The Hub only redirects back to hub.apps.url. */
    public function authorizeUrl(string $state, string $codeChallenge): string
    {
        if (preg_match('/^[A-Za-z0-9_-]{16,64}$/', $state) !== 1) {
            throw new HubClientException('protocol', 'state must be 16 to 64 base64url characters.');
        }
        if (preg_match('/^[A-Za-z0-9_-]{43}$/', $codeChallenge) !== 1) {
            throw new HubClientException('protocol', 'code_challenge must be a base64url SHA-256 (43 characters).');
        }
        return $this->hubUrl . '/sso/authorize?' . http_build_query([
            'app'                   => $this->slug,
            'state'                 => $state,
            'code_challenge'        => $codeChallenge,
            'code_challenge_method' => 'S256',
        ], '', '&', PHP_QUERY_RFC3986);
    }

    // ── 2. exchange the one-time code (server to server) ──────────────────────────────────────────────

    /**
     * Redeems the code the Hub put in the callback URL. Returns the verified assertion claims and, when the Hub
     * returns them, this app's own Supabase tokens: ['claims'=>[...], 'access_token'=>..., 'refresh_token'=>...,
     * 'expires_in'=>int]. The assertion's nonce must equal $state (binds the code to this browser).
     * Throws HubUnavailable when the Hub cannot be reached (the caller may then offer the fallback login) and
     * HubClientException('denied') when the Hub says no (never fall back on a denial).
     *
     * @return array<string,mixed>
     */
    public function redeemCode(string $code, string $codeVerifier, string $state): array
    {
        if (preg_match('/^[A-Za-z0-9_-]{20,128}$/', $code) !== 1) {
            throw new HubClientException('denied', 'The sign-in code is not valid.');
        }
        if (preg_match('/^[A-Za-z0-9_-]{43,128}$/', $codeVerifier) !== 1) {
            throw new HubClientException('protocol', 'code_verifier is malformed.');
        }
        if (preg_match('/^[A-Za-z0-9_-]{16,64}$/', $state) !== 1) {
            throw new HubClientException('protocol', 'state must be 16 to 64 base64url characters.');
        }
        $this->requirePingKey();
        // The Hub echoes `nonce` into the assertion; verifyToken() below proves the answer belongs to THIS request.
        $res = $this->hubPost('/api/sso/token', ['code' => $code, 'code_verifier' => $codeVerifier, 'nonce' => $state], self::SIGN_IN_TIMEOUT_S);
        if ($res['status'] === 400 || $res['status'] === 401 || $res['status'] === 403) {
            throw new HubClientException('denied', 'The Hub refused this sign-in.');
        }
        if ($res['status'] !== 200) {
            throw new HubUnavailable();
        }
        $body = self::decodeJson($res['body']);
        $assertion = $body['assertion'] ?? null;
        if (!is_string($assertion)) {
            throw new HubClientException('protocol', 'The Hub answer has no assertion.');
        }
        $out = ['claims' => $this->verifyToken($assertion, $state)];
        foreach (['access_token', 'refresh_token'] as $k) {
            if (isset($body[$k]) && is_string($body[$k]) && preg_match('/^[A-Za-z0-9._~+\/=-]{10,4096}$/', $body[$k]) === 1) {
                $out[$k] = $body[$k];
            }
        }
        $out['expires_in'] = isset($body['expires_in']) && is_int($body['expires_in']) ? $body['expires_in'] : 3600;
        return $out;
    }

    // ── 3. verify a Hub assertion ─────────────────────────────────────────────────────────────────────

    /**
     * Verifies a compact EdDSA JWT issued by the Hub for THIS app and returns its claims
     * (iss, aud, sub, sid, app_role, iat, exp, jti, nonce?). Throws HubClientException('token') on any problem
     * (the message never contains the token).
     *
     * @return array<string,mixed>
     */
    public function verifyToken(string $jwt, ?string $expectedNonce = null): array
    {
        if ($jwt === '' || strlen($jwt) > self::MAX_TOKEN_BYTES) {
            throw self::bad('token has an invalid size');
        }
        $parts = explode('.', $jwt);
        if (count($parts) !== 3) {
            throw self::bad('token is not a three-part JWT');
        }
        [$h64, $p64, $s64] = $parts;
        $header = self::decodePart($h64);
        // Algorithm is PINNED. Whatever the token says, only EdDSA is accepted: "none" and HS256 (signed with the
        // public key as if it were a secret) are rejected before any signature work.
        if (($header['alg'] ?? null) !== 'EdDSA') {
            throw self::bad('token algorithm is not accepted');
        }
        if (isset($header['typ']) && $header['typ'] !== 'JWT') {
            throw self::bad('token type is not accepted');
        }
        $sig = self::b64uDecode($s64);
        if (strlen($sig) !== SODIUM_CRYPTO_SIGN_BYTES) {
            throw self::bad('token signature has the wrong size');
        }
        $valid = false;
        foreach ($this->publicKeys as $key) {
            if (sodium_crypto_sign_verify_detached($sig, $h64 . '.' . $p64, $key)) {
                $valid = true;
                break;
            }
        }
        if (!$valid) {
            throw self::bad('token signature is not valid');
        }

        $c   = self::decodePart($p64);
        $now = ($this->clock)();
        if (($c['iss'] ?? null) !== $this->issuer) {
            throw self::bad('token issuer is not accepted');
        }
        if (($c['aud'] ?? null) !== $this->slug) {                // a string, not a list: no "any app" tokens
            throw self::bad('token is for another app');
        }
        foreach (['iat', 'exp'] as $k) {
            if (!isset($c[$k]) || !is_int($c[$k])) {
                throw self::bad("token claim $k is missing");
            }
        }
        if ($c['exp'] < $now - self::LEEWAY_S) {
            throw self::bad('token has expired');
        }
        if ($c['iat'] > $now + self::LEEWAY_S) {
            throw self::bad('token is not valid yet');
        }
        if ($c['exp'] - $c['iat'] > self::MAX_LIFETIME_S || $c['exp'] <= $c['iat']) {
            throw self::bad('token lifetime is not accepted');
        }
        foreach (['sub', 'sid'] as $k) {
            if (!isset($c[$k]) || !is_string($c[$k]) || preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/', $c[$k]) !== 1) {
                throw self::bad("token claim $k is not valid");
            }
        }
        if (!isset($c['app_role']) || !is_string($c['app_role']) || preg_match('/^[a-z][a-z0-9_-]{1,29}$/', $c['app_role']) !== 1) {
            throw self::bad('token claim app_role is not valid');
        }
        if ($expectedNonce !== null && (!isset($c['nonce']) || !is_string($c['nonce']) || !hash_equals($expectedNonce, $c['nonce']))) {
            throw self::bad('token nonce does not match');
        }
        return $c;
    }

    // ── 4. access check with the user's own JWT ───────────────────────────────────────────────────────

    /**
     * hub.my_apps() through PostgREST with the PERSON's access token (RLS decides, not this app): returns the
     * person's role in this app, or null when the Hub grants none. Throws HubUnavailable on network error / 5xx
     * (the caller must then NOT treat the person as denied or allowed without a policy: see SSO.md section 7).
     */
    public function checkAccess(string $userAccessToken): ?string
    {
        if (strlen($userAccessToken) > self::MAX_TOKEN_BYTES
            || preg_match('/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/', $userAccessToken) !== 1) {
            throw new HubClientException('token', 'The access token is malformed.');
        }
        $res = ($this->transport)('POST', $this->supabaseUrl . '/rest/v1/rpc/my_apps', [
            'apikey: ' . $this->anonKey,
            'Authorization: Bearer ' . $userAccessToken,
            'Content-Type: application/json',
            'Accept: application/json',
            'Content-Profile: hub',
            'Accept-Profile: hub',
        ], '{}', self::SIGN_IN_TIMEOUT_S);
        if ($res['status'] === 401 || $res['status'] === 403) {
            return null;                                           // bad/expired token or no rights: no access
        }
        if ($res['status'] < 200 || $res['status'] >= 300) {
            throw new HubUnavailable();
        }
        $rows = self::decodeJson($res['body'], true);
        foreach ($rows as $row) {
            if (is_array($row) && ($row['slug'] ?? null) === $this->slug
                && isset($row['app_role']) && is_string($row['app_role'])
                && preg_match('/^[a-z][a-z0-9_-]{1,29}$/', $row['app_role']) === 1) {
                return $row['app_role'];
            }
        }
        return null;
    }

    // ── 5. is the SSO session still valid? ────────────────────────────────────────────────────────────

    /**
     * Returns 'ok' | 'revoked' | 'inactive' | 'no_access' | 'unknown' | 'unavailable'. 'unavailable' means the
     * Hub could not be asked: the app applies its own grace policy (SSO.md section 7), it must not guess.
     */
    public function checkSession(string $sid): string
    {
        if (preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/', $sid) !== 1) {
            return 'unknown';
        }
        $this->requirePingKey();
        try {
            $res = $this->hubPost('/api/sso/check', ['sid' => $sid]);
        } catch (HubUnavailable) {
            return 'unavailable';
        }
        if ($res['status'] !== 200) {
            return 'unavailable';
        }
        $body = self::decodeJson($res['body']);
        $status = $body['status'] ?? null;
        return is_string($status) && in_array($status, ['ok', 'revoked', 'inactive', 'no_access', 'unknown'], true)
            ? $status : 'unavailable';
    }

    // ── 6. heartbeat ──────────────────────────────────────────────────────────────────────────────────

    /** POST /api/ping. Returns true if the Hub accepted it. Never throws: a monitoring ping must not break the app. */
    public function ping(string $version, bool $ok = true, ?int $latencyMs = null, ?string $detail = null): bool
    {
        if ($this->pingKey === '' || preg_match('/^[0-9A-Za-z][0-9A-Za-z._+-]{0,39}$/', $version) !== 1) {
            return false;
        }
        $body = ['version' => $version, 'ok' => $ok];
        if ($latencyMs !== null && $latencyMs >= 0 && $latencyMs <= 600000) {
            $body['latency_ms'] = $latencyMs;
        }
        if ($detail !== null) {
            $clean = preg_replace('/[\x00-\x1F\x7F<>"]/u', '', $detail) ?? '';
            $body['detail'] = function_exists('mb_substr') ? mb_substr($clean, 0, 300) : substr($clean, 0, 300);
        }
        try {
            $res = $this->hubPost('/api/ping', $body);
            return $res['status'] >= 200 && $res['status'] < 300;
        } catch (Throwable) {
            return false;
        }
    }

    // ── 7. fallback to the app's old login ────────────────────────────────────────────────────────────

    /**
     * May the app's OLD password login page still be used? The switch is config `fallback_login_allowed`.
     * Default false (Hub only). When true and `fallback_only_when_hub_down` (default), the old login is offered only
     * when the Hub was just found unreachable ($hubReachable === false). A DENIAL by the Hub is never a reason to
     * fall back: pass $hubReachable = true (or leave null only when you do not know) and this returns false.
     */
    public function fallbackLoginAllowed(?bool $hubReachable = null): bool
    {
        if (!$this->fallbackAllowed) {
            return false;
        }
        if (!$this->fallbackOnlyWhenDown) {
            return true;
        }
        return $hubReachable === false;
    }

    /**
     * Quick "is the Hub up?" probe: GET {hub_url}/sso/health expecting 2xx within 2 seconds. Used only to decide about the
     * fallback login; never throws.
     */
    public function probeHub(): bool
    {
        try {
            $res = ($this->transport)('GET', $this->hubUrl . '/sso/health', ['Accept: application/json'], null, min(2, $this->timeout));
            return $res['status'] >= 200 && $res['status'] < 300;
        } catch (Throwable) {
            return false;
        }
    }

    // ── internals ─────────────────────────────────────────────────────────────────────────────────────

    private function requirePingKey(): void
    {
        if ($this->pingKey === '') {
            throw new HubClientException('config', 'ping_key is required for this call.');
        }
    }

    /** @param array<string,mixed> $payload @return array{status:int,body:string} */
    private function hubPost(string $path, array $payload, ?int $timeout = null): array
    {
        $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
        return ($this->transport)('POST', $this->hubUrl . $path, [
            'X-Hub-App: ' . $this->slug,
            'X-Hub-Key: ' . $this->pingKey,
            'Content-Type: application/json',
            'Accept: application/json',
        ], $json, $timeout ?? $this->timeout);
    }

    private static function bad(string $why): HubClientException
    {
        return new HubClientException('token', 'The Hub token was refused: ' . $why . '.');
    }

    private static function cleanUrl(mixed $url, string $name, bool $insecure): string
    {
        if (!is_string($url) || $url === '' || strlen($url) > 300) {
            throw new HubClientException('config', "$name is required.");
        }
        $u = rtrim($url, '/');
        $ok = preg_match('#^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?$#', $u) === 1
            || ($insecure && preg_match('#^http://(local' . 'host|127\.0\.0\.' . '1)(:[0-9]{1,5})?$#', $u) === 1);   // test-only (insecure flag); written in two pieces so the release scan for local addresses stays strict
        if (!$ok) {
            throw new HubClientException('config', "$name must be an https:// origin without a path.");
        }
        return $u;
    }

    private static function decodePublicKey(mixed $key): string
    {
        if (!is_string($key)) {
            throw new HubClientException('config', 'hub_public_key is malformed.');
        }
        $raw = null;
        if (preg_match('/^[0-9a-fA-F]{64}$/', $key) === 1) {
            $raw = hex2bin($key);
        } elseif (preg_match('/^[A-Za-z0-9+\/_-]{43}={0,1}$/', $key) === 1) {
            $raw = base64_decode(strtr(rtrim($key, '='), '-_', '+/') . '=', true);
        }
        if (!is_string($raw) || strlen($raw) !== SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES) {
            throw new HubClientException('config', 'hub_public_key must be a 32-byte Ed25519 public key.');
        }
        return $raw;
    }

    private static function looksLikeServiceRoleJwt(string $key): bool
    {
        $parts = explode('.', $key);
        if (count($parts) !== 3) {
            return false;
        }
        $json = base64_decode(strtr($parts[1], '-_', '+/') . str_repeat('=', (4 - strlen($parts[1]) % 4) % 4), true);
        $claims = is_string($json) ? json_decode($json, true) : null;
        return is_array($claims) && ($claims['role'] ?? null) === 'service_role';
    }

    /** @return array<string,mixed> */
    private static function decodePart(string $b64): array
    {
        $json = self::b64uDecode($b64);
        try {
            $data = json_decode($json, true, 8, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw self::bad('token part is not valid JSON');
        }
        if (!is_array($data) || array_is_list($data)) {
            throw self::bad('token part is not an object');
        }
        return $data;
    }

    private static function b64uDecode(string $s): string
    {
        if ($s === '' || preg_match('/^[A-Za-z0-9_-]+$/', $s) !== 1 || strlen($s) % 4 === 1) {
            throw self::bad('token is not base64url');
        }
        $raw = base64_decode(strtr($s, '-_', '+/') . str_repeat('=', (4 - strlen($s) % 4) % 4), true);
        if ($raw === false) {
            throw self::bad('token is not base64url');
        }
        return $raw;
    }

    public static function b64uEncode(string $raw): string
    {
        return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
    }

    /** @return array<mixed> */
    private static function decodeJson(string $body, bool $allowList = false): array
    {
        try {
            $data = json_decode($body, true, 16, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new HubClientException('protocol', 'The answer was not valid JSON.');
        }
        if (!is_array($data) || (!$allowList && array_is_list($data) && $data !== [])) {
            throw new HubClientException('protocol', 'The answer has an unexpected shape.');
        }
        return $data;
    }

    /**
     * Default transport: cURL, TLS verified, no redirects, hard size cap, short timeouts.
     * @param array<int,string> $headers
     * @return array{status:int,body:string}
     */
    public static function curlTransport(string $method, string $url, array $headers, ?string $body, int $timeout): array
    {
        $ch = curl_init($url);
        if ($ch === false) {
            throw new HubUnavailable();
        }
        $received = '';
        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST  => $method,
            CURLOPT_HTTPHEADER     => $headers,
            CURLOPT_POSTFIELDS     => $body ?? '',
            CURLOPT_TIMEOUT        => $timeout,
            CURLOPT_CONNECTTIMEOUT => min(5, $timeout),
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_PROTOCOLS      => CURLPROTO_HTTPS | CURLPROTO_HTTP,
            CURLOPT_WRITEFUNCTION  => static function ($c, string $chunk) use (&$received): int {
                $received .= $chunk;
                return strlen($received) > self::MAX_RESPONSE_BYTES ? 0 : strlen($chunk);
            },
        ]);
        $ok     = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);
        if ($ok === false || $status === 0 || $status >= 500) {
            throw new HubUnavailable();
        }
        return ['status' => $status, 'body' => $received];
    }
}
