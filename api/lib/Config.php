<?php
declare(strict_types=1);

// Defence in depth: .htaccess is not honoured by every server (nginx, or
// Apache with AllowOverride off). Reaching this file directly by URL yields
// a 404 rather than anything useful.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Configuration, read from ONE file kept OUTSIDE the web root.
 *
 * The first of these that exists wins:
 *   1. getenv('ESTIMATOR_CONFIG')   an explicit absolute path (production: set in the
 *                                   PHP-FPM pool; development: your shell). If it is set but
 *                                   cannot be read, the search STOPS and the server reports
 *                                   itself "not configured": a typo must never fall back
 *                                   to a different file.
 *   2. <parent of the site folder>/estimator-config.php
 *                                   i.e. one level above the folder that contains api/
 *                                   (api/lib -> api -> site -> parent).
 * A file that lives INSIDE the api/ folder (which is served) is never used.
 *
 * Then each of KEYS set in the environment overrides the file's value.
 * The file returns an array, see docs/API_NOTES.md (placeholders only).
 * This class never prints, logs or returns a value to a caller that would
 * send it to the browser; routes never read the keys at all.
 */
final class Config
{
    private static ?array $values = null;

    private const FILE_NAME = 'estimator-config.php';

    private const KEYS = [
        'SUPABASE_URL',
        'SUPABASE_ANON_KEY',
        'SUPABASE_SERVICE_KEY',  // Auth admin API, sign-in audit events, sign-in throttle. Never business data.
        'APP_ENV',               // 'production' (default) or 'development'
        'ALLOWED_ORIGINS',       // optional, comma list of extra host names accepted as Origin/Referer of a write (behind a proxy)
        'PAGE_SIZE',             // rows per request when a long list is fetched page by page (default 1000 = Supabase's usual cap)
        'USE_V_PRICELISTS',      // '1': pricelist headers come from estimator.v_pricelists (price_count NULL for a user); off = embedded count fallback
        'USE_V_CUSTOMERS',       // '1' once estimator.v_customers exists (customers + quote_count, doc_count): lists and gets read from it
        'SESSION_IDLE_MINUTES',  // optional: sign a person out after this many minutes without a request (1..1440, default 120)
        'SESSION_MAX_HOURS',     // optional: a session ends this many hours after sign-in, however busy (1..72, default 12)
        // Admin Hub sign-in (SSO). All optional: with HUB_AUTH_MODE unset or "legacy" nothing below is read.
        'HUB_AUTH_MODE',         // legacy (default) | both | hub
        'HUB_URL',               // https://app.mysolarhome.net
        'HUB_APP_SLUG',          // this app's slug in the Hub (default "estimator")
        'HUB_PUBLIC_KEY',        // Hub signing public key(s), base64, comma separated (1 to 3, rotation); not secret
        'HUB_APP_KEY',           // this app's X-Hub-Key (SECRET: keep it in the config file outside the web root)
        'HUB_ROLE_MAP',          // JSON {"<Hub app_role>":"<estimator role>"}; default is one to one
        'HUB_BREAK_GLASS',       // 1 = the password form works even in "hub" mode (documented emergency switch)
        'HUB_FALLBACK_LOGIN_ALLOWED', // 1 = in "hub" mode the password form works while the Hub is down
        'ESTIMATOR_ACCESS_LOCAL', // 1 = people/roles/companies/passwords can be changed in THIS app (break-glass); unset/0 = access is managed only in MySolar Hub (Users writes answer 403)
        'HUB_LOGOUT_URL',        // optional https URL on the Hub's host the browser visits after Sign out
        'HUB_STATE_DIR',         // writable folder for the one-time-token and health memory (default: system temp)
        'HUB_TEST_INSECURE_HTTP', // tests only: honoured only when APP_ENV is not production
    ];

    public static function load(): void
    {
        if (self::$values !== null) {
            return;
        }
        $values = [];

        $file = self::findFile();
        if ($file !== null) {
            $loaded = (static function (string $__file) {
                return require $__file;
            })($file);
            if (is_array($loaded)) {
                $values = $loaded;
            }
        }

        foreach (self::KEYS as $key) {
            $fromEnv = getenv($key);
            if ($fromEnv !== false && $fromEnv !== '') {
                $values[$key] = $fromEnv;
            }
        }

        self::$values = $values;
    }

    /** The config file to load, or null for none. */
    private static function findFile(): ?string
    {
        $explicit = getenv('ESTIMATOR_CONFIG');
        if (is_string($explicit) && $explicit !== '') {
            if (self::readable($explicit) && !self::insideApiFolder($explicit)) {
                return $explicit;
            }
            error_log('[estimator][config] ESTIMATOR_CONFIG is set but cannot be used (missing, unreadable or inside api/); no other config file will be used.');
            return null;
        }
        $file = dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . self::FILE_NAME;
        return self::readable($file) && !self::insideApiFolder($file) ? $file : null;
    }

    /** open_basedir turns a look outside the permitted folders into a warning; a warning must never reach a response. */
    private static function readable(string $file): bool
    {
        return @is_file($file) && @is_readable($file);
    }

    /** The api/ folder is served by the web server: a key file there could be downloaded. */
    private static function insideApiFolder(string $file): bool
    {
        $real = @realpath($file);
        $api  = @realpath(dirname(__DIR__));
        if ($real === false || $api === false) {
            return false;
        }
        $api = rtrim($api, '/\\') . DIRECTORY_SEPARATOR;
        return strncasecmp($real, $api, strlen($api)) === 0;
    }

    public static function get(string $key, ?string $default = null): ?string
    {
        self::load();
        $value = self::$values[$key] ?? $default;
        return is_string($value) && $value !== '' ? $value : $default;
    }

    public static function require(string $key): string
    {
        $value = self::get($key);
        if ($value === null) {
            throw new RuntimeException("Missing configuration: {$key}");
        }
        return $value;
    }

    public static function isConfigured(): bool
    {
        return self::get('SUPABASE_URL') !== null && self::get('SUPABASE_ANON_KEY') !== null;
    }

    /** Page size for long lists: the project's max-rows setting at most. 100..10000, default 1000. */
    public static function pageSize(): int
    {
        $v = self::get('PAGE_SIZE');
        return $v !== null && preg_match('/^[1-9]\d{2,4}\z/', $v) === 1 && (int) $v <= 10000 ? (int) $v : 1000;
    }

    /** Idle sign-out in minutes: 1..1440, default 120 (PHASE3_BACKLOG: session lifetime). There is no "off". */
    public static function idleMinutes(): int
    {
        $v = self::get('SESSION_IDLE_MINUTES');
        return $v !== null && preg_match('/^[1-9]\d{0,3}\z/', $v) === 1 && (int) $v <= 1440 ? (int) $v : 120;
    }

    /**
     * How stale the session's copy of role / per-box permissions / active flag may get, in seconds: 0..300, default 2.
     * Within this time a change made in the Hub reaches an already open session on its next API call (Session::refreshIfStale);
     * the open page asks every 3 s (GET auth/access), so a Hub change shows in about 1-5 seconds. One small read of one row.
     */
    public static function profileRefreshSeconds(): int
    {
        $v = self::get('PROFILE_REFRESH_SECONDS');
        return $v !== null && preg_match('/^\d{1,3}\z/', $v) === 1 && (int) $v <= 300 ? (int) $v : 2;
    }

    /** Absolute session lifetime in hours: 1..72, default 12. Counted from sign-in (or the last password change), never extended by use. */
    public static function absoluteHours(): int
    {
        $v = self::get('SESSION_MAX_HOURS');
        return $v !== null && preg_match('/^[1-9]\d?\z/', $v) === 1 && (int) $v <= 72 ? (int) $v : 12;
    }

    /** @return array<int,string> lower-case host names */
    public static function allowedOrigins(): array
    {
        $v = self::get('ALLOWED_ORIGINS');
        if ($v === null) {
            return [];
        }
        return array_values(array_filter(array_map(static fn (string $h): string => strtolower(trim($h)), explode(',', $v)), static fn (string $h): bool => preg_match('/^[a-z0-9.-]{1,253}\z/', $h) === 1));
    }

    /** Where the e-mailed recovery link lands (must be listed under Authentication > URL Configuration at Supabase). */
    public static function resetUrl(): string
    {
        $v = self::get('PASSWORD_RESET_URL');
        if ($v !== null && preg_match('#^https?://[A-Za-z0-9.:-]+/\z#', $v) === 1) {
            return $v;
        }
        return 'https://' . (self::allowedOrigins()[0] ?? 'estimator.mysolarhome.net') . '/';
    }

    /**
     * Is access (who exists, role, companies, password) managed in THIS app? Default OFF: it is managed only in MySolar Hub.
     * ESTIMATOR_ACCESS_LOCAL=1 (or true/yes/on) is the break-glass that gives the Users writes back. Separate from HUB_BREAK_GLASS (sign-in).
     */
    public static function accessLocal(): bool
    {
        return in_array(strtolower((string) self::get('ESTIMATOR_ACCESS_LOCAL', '')), ['1', 'true', 'yes', 'on'], true);
    }

    public static function isProduction(): bool
    {
        return self::get('APP_ENV', 'production') !== 'development';
    }
}
