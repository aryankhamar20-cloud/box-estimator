<?php
declare(strict_types=1);

// Defence in depth: .htaccess is not honoured by every server (nginx, or
// Apache with AllowOverride off). Reaching this file directly by URL yields
// a 404 rather than anything useful.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }


/** A Hub sign-in that must be refused; the message is plain English and safe to show. */
final class HubSsoRefused extends RuntimeException
{
    private int $httpStatus;

    public function __construct(string $message, int $httpStatus = 403)
    {
        parent::__construct($message);
        $this->httpStatus = $httpStatus;
    }

    public function httpStatus(): int
    {
        return $this->httpStatus;
    }
}

/**
 * Signing in through the Admin Hub (docs/SSO.md in the Hub repo), kept
 * INERT by default: with HUB_AUTH_MODE unset or "legacy" every method here
 * answers "off" and nothing else in the app changes.
 *
 *   legacy  the password form only (today's behaviour)
 *   both    the password form and a "Sign in with MySolar Hub" button
 *   hub     only the Hub button; the password form is refused by the server
 *           too, unless HUB_BREAK_GLASS=1, or HUB_FALLBACK_LOGIN_ALLOWED=1
 *           while the Hub does not answer its health probe
 *
 * The flow: /api/sso/login sets a short-lived __Host- cookie holding the state
 * and the PKCE verifier and sends the browser to the Hub; the Hub comes back to
 * /sso/callback?code&state; the code is redeemed server to server with this
 * app's X-Hub-Key (HubClient), the answer is verified, mapped and checked
 * against the person's own legacy profile, and only then a session is opened.
 * The Supabase tokens never reach the browser. The Hub is asked every
 * 60 seconds whether the session still stands (enforce()).
 */
final class HubSso
{
    private const COOKIE_NAME   = 'estimator_sso';    // __Host- prefix is added on HTTPS
    private const COOKIE_TTL    = 600;            // seconds the sign-in may take
    private const CHECK_EVERY   = 60;             // seconds between Hub session checks
    private const GRACE         = 1800;           // seconds an existing session survives a silent Hub
    private const HEALTH_TTL    = 15;             // seconds a Hub health probe is remembered
    private const DEFAULT_ROLES = ['user' => 'user', 'manager' => 'manager', 'admin' => 'admin'];

    private static ?string $mode = null;
    private static ?HubClient $client = null;

    // ── configuration ─────────────────────────────────────────────────────────────────────────────

    /**
     * 'legacy' | 'both' | 'hub'. Anything else, and a "hub"/"both" whose Hub settings are
     * incomplete, is 'legacy' (logged): a typo or a missing key leaves today's login working.
     */
    public static function mode(): string
    {
        if (self::$mode !== null) {
            return self::$mode;
        }
        $raw = strtolower(trim((string) Config::get('HUB_AUTH_MODE', 'legacy')));
        if ($raw === 'hub' || $raw === 'both') {
            try {
                self::client();
                self::$mode = $raw;
            } catch (Throwable $e) {
                error_log('[estimator][hub] HUB_AUTH_MODE=' . $raw . ' ignored, Hub settings incomplete: ' . $e->getMessage());
                self::$mode = 'legacy';
            }
        } else {
            if ($raw !== 'legacy') {
                error_log('[estimator][hub] HUB_AUTH_MODE "' . substr($raw, 0, 20) . '" is not legacy, both or hub; using legacy.');
            }
            self::$mode = 'legacy';
        }
        return self::$mode;
    }

    /** Forgets the remembered mode and client (tests that change the environment). */
    public static function reset(): void
    {
        self::$mode = null;
        self::$client = null;
    }

    public static function client(): HubClient
    {
        if (self::$client !== null) {
            return self::$client;
        }
        $keys = array_values(array_filter(array_map('trim', explode(',', (string) Config::get('HUB_PUBLIC_KEY', ''))), 'strlen'));
        $appKey = Config::get('HUB_APP_KEY', '') ?? '';
        if ($appKey === '') {
            throw new RuntimeException('HUB_APP_KEY is not set');
        }
        self::$client = new HubClient([
            'app_slug'                    => Config::get('HUB_APP_SLUG', 'estimator'),
            'hub_url'                     => Config::require('HUB_URL'),
            'hub_public_keys'             => $keys,
            'supabase_url'                => Config::require('SUPABASE_URL'),
            'supabase_anon_key'           => Config::require('SUPABASE_ANON_KEY'),   // never the service key
            'ping_key'                    => $appKey,
            'fallback_login_allowed'      => self::flag('HUB_FALLBACK_LOGIN_ALLOWED'),
            'fallback_only_when_hub_down' => true,
            'allow_insecure_http'         => !Config::isProduction() && self::flag('HUB_TEST_INSECURE_HTTP'),
        ]);
        return self::$client;
    }

    private static function flag(string $key): bool
    {
        return in_array(strtolower((string) Config::get($key, '')), ['1', 'true', 'yes', 'on'], true);
    }

    /**
     * Hub role (the assertion's app_role) -> this app's role. Default: one to one,
     * as docs/COMPAT.md decided. HUB_ROLE_MAP replaces it; a value that is not one of
     * the app's three roles empties the table, so every Hub sign-in is refused (fail closed).
     *
     * @return array<string,string>
     */
    public static function roleMap(): array
    {
        $raw = Config::get('HUB_ROLE_MAP');
        if ($raw === null) {
            return self::DEFAULT_ROLES;
        }
        $map = json_decode($raw, true);
        if (!is_array($map) || $map === []) {
            error_log('[estimator][hub] HUB_ROLE_MAP is not a JSON object; every Hub sign-in is refused.');
            return [];
        }
        $allowed = [Guard::ADMIN, Guard::MANAGER, Guard::USER];
        foreach ($map as $hubRole => $appRole) {
            if (!is_string($hubRole) || !is_string($appRole) || !in_array($appRole, $allowed, true)) {
                error_log('[estimator][hub] HUB_ROLE_MAP has a role this app does not have; every Hub sign-in is refused.');
                return [];
            }
        }
        return $map;
    }

    // ── what the browser is told ──────────────────────────────────────────────────────────────────

    /**
     * Added to 401 answers and to the sign-out answer so the sign-in screen knows which
     * buttons to show. Null in legacy mode, so the wire is exactly as before.
     *
     * @return array{mode:string,legacy_form:bool,logout_url?:string}|null
     */
    public static function publicInfo(): ?array
    {
        $mode = self::mode();
        if ($mode === 'legacy') {
            return null;
        }
        $info = ['mode' => $mode, 'legacy_form' => self::legacyLoginAllowed()];
        $logout = self::logoutUrl();
        if ($logout !== null) {
            $info['logout_url'] = $logout;
        }
        return $info;
    }

    /** HUB_LOGOUT_URL, only if it is https (or a test http URL) on the Hub's own host. */
    private static function logoutUrl(): ?string
    {
        $url = Config::get('HUB_LOGOUT_URL');
        $hub = Config::get('HUB_URL');
        if ($url === null || $hub === null) {
            return null;
        }
        $a = parse_url($url);
        $b = parse_url($hub);
        if (!is_array($a) || !is_array($b) || !isset($a['host'], $b['host'], $a['scheme'], $b['scheme'])
            || strcasecmp($a['host'], $b['host']) !== 0 || $a['scheme'] !== $b['scheme']
            || ($a['port'] ?? null) !== ($b['port'] ?? null) || isset($a['user']) || isset($a['pass'])) {
            error_log('[estimator][hub] HUB_LOGOUT_URL must be on the Hub host; ignored.');
            return null;
        }
        return $url;
    }

    /** May the password form (POST auth/login, auth/forgot) work right now? */
    public static function legacyLoginAllowed(): bool
    {
        $mode = self::mode();
        if ($mode !== 'hub') {
            return true;                                    // legacy and both: the form stays
        }
        if (self::flag('HUB_BREAK_GLASS')) {
            return true;
        }
        if (!self::flag('HUB_FALLBACK_LOGIN_ALLOWED')) {
            return false;
        }
        // HubClient decides: the old form only when the Hub was just found unreachable.
        return self::client()->fallbackLoginAllowed(self::hubReachable());
    }

    private static function hubReachable(): bool
    {
        $file = self::stateDir() . DIRECTORY_SEPARATOR . 'estimator-hub-health';
        $seen = @file_get_contents($file);
        if (is_string($seen) && preg_match('/^(\d+) ([01])$/', $seen, $m) === 1 && time() - (int) $m[1] < self::HEALTH_TTL) {
            return $m[2] === '1';
        }
        $up = self::client()->probeHub();
        @file_put_contents($file, time() . ' ' . ($up ? '1' : '0'), LOCK_EX);
        return $up;
    }

    // ── 1. start: send the browser to the Hub ─────────────────────────────────────────────────────

    public static function begin(): never
    {
        $pkce  = HubClient::newPkce();
        $state = HubClient::newState();
        $url   = self::client()->authorizeUrl($state, $pkce['challenge']);   // validates before anything is stored
        self::setCookie(self::encode(['s' => $state, 'v' => $pkce['verifier'], 't' => time()]), time() + self::COOKIE_TTL);
        header('Cache-Control: no-store');
        header('Referrer-Policy: no-referrer');
        header('Location: ' . $url, true, 302);
        exit;
    }

    // ── 2. callback: redeem, verify, map, open the session ────────────────────────────────────────

    /**
     * @return array<string,mixed> the signed-in profile
     * @throws HubSsoRefused
     */
    public static function complete(?string $code, ?string $state): array
    {
        $again = 'Your sign-in could not be finished. Please press "Sign in with MySolar Hub" and try again.';
        // The cookie is single use: gone from the browser whatever happens next.
        $cookie = self::takeCookie();
        if ($code === null || $state === null || $cookie === null || !hash_equals($cookie['s'], $state)) {
            throw new HubSsoRefused($again, 400);
        }

        $hub = self::client();
        try {
            $got = $hub->redeemCode($code, $cookie['v'], $state);   // verifies signature, audience, expiry and the nonce
        } catch (HubUnavailable) {
            throw new HubSsoRefused('MySolar Hub could not be reached. Please try again in a minute.', 503);
        } catch (HubClientException $e) {
            error_log('[estimator][hub] redeem refused (' . $e->reason() . ')');
            throw new HubSsoRefused($e->reason() === 'denied'
                ? 'MySolar Hub did not accept this sign-in. Please start again; if it keeps happening, ask an administrator.'
                : 'Sign-in with MySolar Hub is not set up correctly. Please tell an administrator.',
                $e->reason() === 'denied' ? 403 : 502);
        }

        $claims = $got['claims'];
        $jti = $claims['jti'] ?? null;
        if (!is_string($jti) || preg_match('/^[A-Za-z0-9._:-]{8,128}$/', $jti) !== 1) {
            throw new HubSsoRefused('MySolar Hub did not accept this sign-in. Please start again.', 403);
        }
        if (!self::rememberJti($jti)) {
            error_log('[estimator][hub] assertion replay or unusable state folder');
            throw new HubSsoRefused($again, 403);
        }

        $role = self::roleMap()[$claims['app_role']] ?? null;
        if ($role === null) {
            error_log('[estimator][hub] unknown Hub role "' . substr((string) $claims['app_role'], 0, 30) . '"');
            throw new HubSsoRefused('Your MySolar Hub role is not one this app knows. Ask an administrator.', 403);
        }

        $access = $got['access_token'] ?? null;
        if (!is_string($access) || !isset($got['refresh_token'])) {
            throw new HubSsoRefused($again, 502);
        }
        $token = self::jwtClaims($access);
        if (strtolower((string) ($token['sub'] ?? '')) !== strtolower((string) $claims['sub'])) {
            error_log('[estimator][hub] access token does not belong to the asserted person');
            throw new HubSsoRefused($again, 403);
        }

        // The person's own JWT, the Hub's access list, row level security: not this app, decides.
        try {
            $granted = $hub->checkAccess($access);
        } catch (HubUnavailable) {
            throw new HubSsoRefused('MySolar Hub could not be reached. Please try again in a minute.', 503);
        } catch (HubClientException) {
            throw new HubSsoRefused($again, 403);
        }
        if ($granted === null || $granted !== $claims['app_role']) {
            throw new HubSsoRefused('You do not have access to Box Estimator. Ask an administrator.', 403);
        }

        $refusal = null;
        $profile = Session::signInHub($got, (string) $claims['sub'], (string) ($token['email'] ?? ''), (string) $claims['sid'], $role, $refusal);
        if ($profile === null) {
            Audit::security('hub_login_refused', (string) $claims['sub'], ['reason' => (string) $refusal, 'sid' => (string) $claims['sid']]);
            throw new HubSsoRefused(match ($refusal) {
                'inactive' => 'This account is no longer active. Ask an administrator.',
                'role'     => 'Your access has just changed and is still being applied to this app. Try again in a few minutes, or ask an administrator.',
                default    => 'You do not have a profile in Box Estimator yet. Ask an administrator.',
            }, 403);
        }
        Audit::record('login', 'session', (string) ($profile['user_id'] ?? ''), [
            'email' => (string) ($token['email'] ?? ''), 'via' => 'hub',
            'hub_role' => is_string($claims['hub_role'] ?? null) ? substr($claims['hub_role'], 0, 30) : null,
            'app_role' => $claims['app_role'], 'sid' => (string) $claims['sid'],
        ]);
        return $profile;
    }

    // ── 3. while signed in: is the Hub session still valid? ───────────────────────────────────────

    /**
     * Called once per request before routing. Only a session the Hub opened is checked,
     * and then at most once a minute. revoked, inactive, no_access and unknown end the
     * session at once. An unreachable Hub is tolerated for GRACE seconds since the last good
     * answer, then the session ends (fail closed). The Hub being down never opens anything.
     */
    public static function enforce(): void
    {
        if (self::mode() === 'legacy') {
            return;
        }
        $hub = Session::hubSession();
        if ($hub === null) {
            return;
        }
        $now = time();
        if ($now - $hub['checked'] < self::CHECK_EVERY) {
            return;
        }
        try {
            $status = self::client()->checkSession($hub['sid']);
        } catch (Throwable $e) {
            error_log('[estimator][hub] session check failed: ' . $e::class);
            $status = 'unavailable';
        }
        if ($status === 'ok') {
            Session::hubStamp($now, $now);
            return;
        }
        if ($status === 'unavailable') {
            if ($now - $hub['ok'] > self::GRACE) {
                Session::endForHub();
                return;
            }
            Session::hubStamp($now);          // ask again in a minute, not on every request
            return;
        }
        Session::endForHub();
    }

    // ── helpers ───────────────────────────────────────────────────────────────────────────────────

    /** Where the app lives: the part of the request path before /sso/callback or /api/sso/..., ending in "/". */
    public static function appBase(): string
    {
        $uri  = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        $base = preg_replace('#/(?:api/)?sso/[a-z]+/?$#', '/', $uri);
        return is_string($base) && str_starts_with($base, '/') && !str_starts_with($base, '//') ? $base : '/';
    }

    public static function redirect(string $to): never
    {
        header('Cache-Control: no-store');
        header('Referrer-Policy: no-referrer');
        header('Location: ' . $to, true, 302);
        exit;
    }

    /** A plain page for the person who landed on the callback; the message is ours, never the Hub's. */
    public static function errorPage(string $message, int $status): never
    {
        http_response_code($status);
        header('Content-Type: text/html; charset=utf-8');
        header('Cache-Control: no-store');
        header('Referrer-Policy: no-referrer');
        $text = htmlspecialchars($message, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $back = htmlspecialchars(self::appBase(), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        echo '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            . '<title>Box Estimator sign-in</title><style>body{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,"Segoe UI",system-ui,sans-serif;background:#fff;color:#1c1c1e;margin:0;padding:24px 16px;box-sizing:border-box;display:flex;min-height:100vh;align-items:center;justify-content:center;font-size:15px;line-height:22px}main{background:#fff;border:1px solid rgba(60,60,67,.18);border-radius:14px;padding:24px;width:100%;max-width:400px;box-sizing:border-box}h1{font-size:20px;line-height:26px;margin:0 0 8px;font-weight:700}p{margin:0 0 16px}a{display:block;text-align:center;background:#0071e3;color:#fff;font-weight:600;padding:12px 16px;min-height:48px;box-sizing:border-box;border-radius:8px;text-decoration:none}a.alt{background:#fff;color:#1c1c1e;border:1px solid #85878d;font-weight:500;margin-top:12px}a:focus-visible{outline:3px solid #007aff;outline-offset:2px}</style></head><body><main><h1>'
            . 'Sign-in not finished</h1><p>' . $text . '</p><a href="' . $back . '">Back to sign in</a><a class="alt" href="' . $back . 'api/sso/login">Sign in with MySolar Hub</a></main></body></html>';
        exit;
    }

    private static function cookieName(): string
    {
        return (Session::secureCookie() ? '__Host-' : '') . self::COOKIE_NAME;
    }

    private static function setCookie(string $value, int $expires): void
    {
        setcookie(self::cookieName(), $value, [
            'expires' => $expires, 'path' => '/', 'secure' => Session::secureCookie(), 'httponly' => true, 'samesite' => 'Lax',
        ]);
    }

    /** Reads and removes the sign-in cookie. Null when missing, malformed or older than COOKIE_TTL. */
    private static function takeCookie(): ?array
    {
        $raw = $_COOKIE[self::cookieName()] ?? null;
        if (!is_string($raw)) {
            return null;
        }
        self::setCookie('', time() - 42000);
        $json = base64_decode(strtr($raw, '-_', '+/'), true);
        $data = is_string($json) ? json_decode($json, true) : null;
        if (!is_array($data) || !is_string($data['s'] ?? null) || !is_string($data['v'] ?? null) || !is_int($data['t'] ?? null)) {
            return null;
        }
        $age = time() - $data['t'];
        return $age >= 0 && $age <= self::COOKIE_TTL ? ['s' => $data['s'], 'v' => $data['v']] : null;
    }

    /** @param array<string,mixed> $data */
    private static function encode(array $data): string
    {
        return HubClient::b64uEncode((string) json_encode($data));
    }

    /**
     * The claims of a JWT whose signature somebody else checks (Supabase does, on every
     * request made with it). Used only to compare who the token says it is.
     *
     * @return array<string,mixed>
     */
    private static function jwtClaims(string $jwt): array
    {
        $parts = explode('.', $jwt);
        if (count($parts) !== 3) {
            return [];
        }
        $json = base64_decode(strtr($parts[1], '-_', '+/'), true);
        $data = is_string($json) ? json_decode($json, true) : null;
        return is_array($data) ? $data : [];
    }

    /**
     * Remembers an assertion id until it expires and refuses one seen before. Atomic (fopen "x"),
     * so two requests carrying the same assertion cannot both pass. Fails closed.
     */
    private static function rememberJti(string $jti): bool
    {
        $dir = self::stateDir() . DIRECTORY_SEPARATOR . 'estimator-hub-jti';
        if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) {
            return false;
        }
        if (random_int(1, 50) === 1) {
            foreach (glob($dir . DIRECTORY_SEPARATOR . '*') ?: [] as $old) {
                if (is_file($old) && time() - (int) @filemtime($old) > 1800) {
                    @unlink($old);
                }
            }
        }
        $handle = @fopen($dir . DIRECTORY_SEPARATOR . hash('sha256', $jti), 'x');
        if ($handle === false) {
            return false;
        }
        fclose($handle);
        return true;
    }

    private static function stateDir(): string
    {
        $dir = Config::get('HUB_STATE_DIR') ?? sys_get_temp_dir();
        if (!is_dir($dir)) {
            @mkdir($dir, 0700, true);
        }
        return rtrim($dir, "/\\");
    }
}
