<?php
declare(strict_types=1);

// Defence in depth: .htaccess is not honoured by every server (nginx, or
// Apache with AllowOverride off). Reaching this file directly by URL yields
// a 404 rather than anything useful.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * The signed-in user (fork of MySolar 360's Session, see API_CONTRACT 1.1).
 *
 * The browser holds only a PHP session cookie (`estimator_session`: HttpOnly,
 * Secure, SameSite=Lax, host-only). Supabase tokens stay on the server, so a
 * stolen cookie cannot be replayed against the database directly, and the
 * browser never receives a database key of any kind. The cookie of this app is
 * not valid on MySolar 360's site and vice versa (decision E3).
 *
 * The session also carries the CSRF token (a header the browser must echo on
 * every state-changing call, checked in index.php).
 */
final class Session
{
    private const COOKIE      = 'estimator_session';
    private const KEY_USER    = 'estimator_user';
    private const KEY_ACCESS  = 'estimator_access_token';
    private const KEY_REFRESH = 'estimator_refresh_token';
    private const KEY_EXPIRES = 'estimator_expires_at';
    private const KEY_TOUCHED = 'estimator_touched_at';
    private const KEY_COMPANIES = 'estimator_companies';
    private const KEY_COMPANY   = 'estimator_company_id';
    private const KEY_IMPORT    = 'estimator_import';
    private const KEY_CSRF      = 'estimator_csrf';
    private const KEY_HUB       = 'estimator_hub';          // Admin Hub sign-in: ['sid' => Hub SSO session id, 'checked' => last Hub check, 'ok' => last good one]; only on a session the Hub opened
    private const KEY_PROFILE_AT = 'estimator_profile_at';  // when role / hub_perms / is_active were last read from estimator.profiles (see refreshIfStale)
    private const KEY_CREATED   = 'estimator_created_at';   // when this login began: the absolute lifetime counts from here and use never extends it

    /** The profile columns read at sign-in and on every refresh: `*`, so a database that does not have hub_perms yet still answers. */
    public const PROFILE_SELECT = '*';

    /** The one sentence for a session that ended by the clock (idle or absolute) or by Supabase refusing its token. */
    public const ENDED = 'Your session has ended. Please sign in again.';

    private static bool $started = false;
    /** True while the request is the page's background access poll (GET auth/access): it must not count as activity for the idle clock. */
    public static bool $passive = false;
    /** 'idle' or 'absolute' when THIS request found its session over; null otherwise. */
    private static ?string $endedBecause = null;

    /**
     * Reads the session and releases it at once.
     *
     * PHP's file sessions hold an exclusive lock from session_start() until the
     * script ends, so two requests from the same browser would run one after the
     * other. Almost no request changes the session, so it is read and closed
     * here; $_SESSION stays readable in memory, and the few places that change
     * it take the lock again for just that moment, through write().
     */
    public static function start(): void
    {
        if (self::$started) {
            return;
        }
        self::$started = true;
        // With Hub sign-in switched on, the cookie is the __Host- kind (Secure, Path=/, no Domain): a sibling
        // subdomain can neither overwrite nor plant it (review M2), and PHP refuses a session id it did not
        // issue (strict mode). Off (the default, "legacy"), the old name and settings are used exactly.
        $hub = self::hubOn();
        if ($hub) {
            ini_set('session.use_strict_mode', '1');
        }
        session_set_cookie_params([
            'lifetime' => 0,
            'path'     => '/',
            'httponly' => true,
            'secure'   => self::secureCookie(),
            'samesite' => 'Lax',
        ]);
        session_name(self::cookieName());
        session_cache_limiter('');         // index.php sets Cache-Control: no-store; PHP must not replace it
        // PHP's default garbage collection (24 minutes) would end a session long before the idle limit. Only ever raised.
        $keep = Config::idleMinutes() * 60 + 600;
        if ((int) ini_get('session.gc_maxlifetime') < $keep) {
            @ini_set('session.gc_maxlifetime', (string) $keep);
        }
        if (!isset($_COOKIE[self::cookieName()])) {
            return;      // a visitor with no session cookie: nothing to read, and no cookie or file is created for them
        }
        session_start(['read_and_close' => true, 'use_only_cookies' => '1']);
        $signedIn = isset($_SESSION[self::KEY_USER]) || isset($_SESSION[self::KEY_ACCESS]);
        if ($signedIn) {
            // Two clocks, checked on EVERY request that carries a session (index.php starts it before routing):
            //   absolute: SESSION_MAX_HOURS (12) after sign-in, however busy the person is;
            //   idle:     SESSION_IDLE_MINUTES (120) without any request.
            // A session without a creation stamp predates this rule and is not trusted.
            $created = $_SESSION[self::KEY_CREATED] ?? null;
            // A Hub sign-in is ended by the Hub at 05:00 India time, not by the two clocks below (owner 2026-12-03).
            $viaHub = $hub && is_array($_SESSION[self::KEY_HUB] ?? null);
            if (!is_int($created) || time() - $created > ($viaHub ? 93600 : Config::absoluteHours() * 3600)) {
                self::end('absolute');
                return;
            }
            $seen = $_SESSION[self::KEY_TOUCHED] ?? null;
            if (is_int($seen) && time() - $seen > ($viaHub ? 93600 : Config::idleMinutes() * 60)) {
                self::end('idle');
                return;
            }
        }
        self::keepAlive();
    }

    /** Ends a session that ran out of time: destroyed here and at Supabase, and the answer says why (ended()). */
    private static function end(string $because): void
    {
        self::$endedBecause = $because;
        self::destroy();
    }

    /** True when the session of this request was found over by the clock (the caller answers 401 with ENDED). */
    public static function ended(): bool
    {
        return self::$endedBecause !== null;
    }

    /**
     * Keeps a signed-in session from being garbage-collected while it is used:
     * a session in use is written back -- briefly under the lock -- at most once
     * per gc_maxlifetime / 4 (and at most every 5 minutes).
     */
    private static function keepAlive(): void
    {
        if (self::$passive || (!isset($_SESSION[self::KEY_USER]) && !isset($_SESSION[self::KEY_ACCESS]))) {
            return;   // nothing worth keeping (or a background poll that must not keep the session alive), and no file to create for a visitor
        }
        $idle    = Config::idleMinutes();
        $every   = min(300, max(1, intdiv((int) ini_get('session.gc_maxlifetime'), 4)), $idle > 0 ? max(1, intdiv($idle * 60, 4)) : 300);      // the idle check reads this stamp
        $touched = $_SESSION[self::KEY_TOUCHED] ?? 0;
        if (is_int($touched) && time() - $touched < $every) {
            return;
        }
        try {
            self::write(static function (): void {
                // write() stamps KEY_TOUCHED; the write-back is what matters.
            });
        } catch (Throwable $e) {
            error_log('[estimator] session keep-alive failed: ' . $e->getMessage());
        }
    }

    /**
     * Re-opens the session under its lock, re-reads it, applies $change and
     * writes it back. Every change to $_SESSION goes through here: an
     * assignment made outside it would be lost, because the session was
     * closed for writing in start(). Re-reading matters: another request may
     * have refreshed the tokens since this one started.
     */
    private static function write(callable $change): mixed
    {
        self::start();
        if (!session_start(['use_only_cookies' => '1'])) {
            // Carrying on would change $_SESSION in memory only: a refreshed
            // token would be lost while its refresh token was already spent.
            throw new RuntimeException('The session could not be saved.');
        }
        try {
            if ($_SESSION !== [] && !self::$passive) {
                $_SESSION[self::KEY_TOUCHED] = time();       // a background poll is not use: the idle limit keeps counting
            }
            return $change();
        } finally {
            if (session_status() === PHP_SESSION_ACTIVE) {
                session_write_close();
            }
        }
    }

    private static function isHttps(): bool
    {
        if (($_SERVER['HTTPS'] ?? '') !== '' && $_SERVER['HTTPS'] !== 'off') {
            return true;
        }
        return str_starts_with(strtolower($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''), 'https');
    }

    /** Secure unless this server was told it is a development machine (APP_ENV=development, plain http). */
    /** True when HUB_AUTH_MODE is "hub" or "both" and the Hub settings are complete. */
    private static function hubOn(): bool
    {
        return class_exists('HubSso', false) && HubSso::mode() !== 'legacy';
    }

    /** The session cookie's name: with Hub sign-in on and a Secure cookie, the __Host- kind. */
    private static function cookieName(): string
    {
        return self::hubOn() && self::secureCookie() ? '__Host-' . self::COOKIE : self::COOKIE;
    }

    public static function secureCookie(): bool
    {
        return self::isHttps() || Config::isProduction();
    }

    /**
     * The profile, or null if signed out: {user_id, email, full_name, role, is_active}.
     * `companies` (the companies this login may open: [{id, name, is_active}]) and
     * `company_id` (the active one, or null) come from the session: Guard reads
     * them, and they are never part of the profile sent to the browser.
     *
     * @return array<string,mixed>|null
     */
    public static function user(): ?array
    {
        self::start();
        $user = $_SESSION[self::KEY_USER] ?? null;
        if (!is_array($user)) {
            return null;
        }
        $user['companies']  = $_SESSION[self::KEY_COMPANIES] ?? [];
        $user['company_id'] = $_SESSION[self::KEY_COMPANY] ?? null;
        return $user;
    }

    /** True while the signed-in person must choose a new password before anything else (temporary or reset password). */
    public static function mustChangePassword(): bool
    {
        self::start();
        $user = $_SESSION[self::KEY_USER] ?? null;
        return is_array($user) && ($user['must_change_password'] ?? false) === true;
    }

    public static function requireUser(): array
    {
        $user = self::user();
        if ($user === null) {
            throw new PermissionDenied('Please sign in.');
        }
        return $user;
    }

    /**
     * The CSRF token of this session. Created with the session at sign-in; a
     * session that has none (it predates this code) gets one here.
     */
    public static function csrfToken(): string
    {
        self::start();
        $token = $_SESSION[self::KEY_CSRF] ?? null;
        if (is_string($token) && strlen($token) >= 32) {
            return $token;
        }
        return (string) self::write(static function (): string {
            $t = $_SESSION[self::KEY_CSRF] ?? null;
            if (!is_string($t) || strlen($t) < 32) {
                $t = bin2hex(random_bytes(24));
                $_SESSION[self::KEY_CSRF] = $t;
            }
            return $t;
        });
    }

    /**
     * Keeps the role and name in the session in step with what the database
     * says now (called by GET auth/me and GET bootstrap).
     *
     * @param array<string,mixed> $profile
     */
    public static function refreshProfile(array $profile): void
    {
        self::start();
        $current = $_SESSION[self::KEY_USER] ?? null;
        $next = self::userFrom($profile);
        $changed = $current !== $next;
        self::write(static function () use ($next, $changed): void {
            if ($changed) {
                $_SESSION[self::KEY_USER] = $next;
            }
            $_SESSION[self::KEY_PROFILE_AT] = time();
        });
        if ($changed && is_array($current) && (($current['role'] ?? null) !== $next['role'] || ($current['hub_perms'] ?? null) !== $next['hub_perms'])
            && !headers_sent()) {
            header('X-Access-Changed: 1');       // the page re-reads its permissions (js/store.js 'accesschanged')
        }
    }

    /**
     * What the session keeps of a profile row. `hub_perms` is the Hub's per-box list (null = none set, behave by
     * role); a database without that column simply does not send the key, which is the same as null.
     *
     * @param array<string,mixed> $profile
     * @return array<string,mixed>
     */
    private static function userFrom(array $profile): array
    {
        $perms = $profile['hub_perms'] ?? null;
        if ($perms !== null && (!is_array($perms) || !array_is_list($perms))) {
            $perms = [];                                  // set but not a list: closed, never "unset"
        }
        return [
            'user_id'   => (string) ($profile['user_id'] ?? ''),
            'email'     => (string) ($profile['email'] ?? ''),
            'full_name' => (string) ($profile['full_name'] ?? ''),
            'role'      => (string) ($profile['role'] ?? 'user'),
            'is_active' => ($profile['is_active'] ?? false) === true,
            'must_change_password' => ($profile['must_change_password'] ?? false) === true,
            'hub_perms' => $perms === null ? null : array_values(array_unique(array_filter($perms, 'is_string'))),
        ];
    }

    /**
     * Keeps role, hub_perms and is_active of a signed-in person current WITHOUT a new sign-in: at most every
     * Config::profileRefreshSeconds() (30 s) it re-reads the person's estimator.profiles row, with their own token
     * (index.php calls this before routing, for every request that carries a session). A person who was
     * deactivated or lost their profile is signed out at once (the caller then answers 401). A database that
     * cannot be reached keeps the last known values: the very next data call would fail anyway, and nobody gets
     * MORE access from an outage (the values only ever came from the database).
     */
    public static function refreshIfStale(bool $force = false): void
    {
        self::start();
        $user = $_SESSION[self::KEY_USER] ?? null;
        if (!is_array($user) || !isset($_SESSION[self::KEY_ACCESS])) {
            return;
        }
        $at = $_SESSION[self::KEY_PROFILE_AT] ?? 0;
        if (!$force && is_int($at) && time() - $at < Config::profileRefreshSeconds()) {
            return;
        }
        $token = self::token();
        if ($token === null) {
            return;                                     // the token refresh failed: token() already ended the session
        }
        try {
            $rows = Supabase::select('profiles', ['user_id' => 'eq.' . (string) ($user['user_id'] ?? ''), 'select' => self::PROFILE_SELECT], $token);
        } catch (Throwable $e) {
            error_log('[estimator] profile refresh failed: ' . $e::class);
            return;
        }
        $profile = $rows[0] ?? null;
        if ($profile === null || ($profile['is_active'] ?? false) !== true) {
            self::end('access');                        // no profile / deactivated / access set to None in the Hub
            return;
        }
        self::refreshProfile($profile);
    }

    /**
     * Stores the companies this login may open, as Row Level Security just
     * returned them (an admin sees every company, anyone else their memberships),
     * and decides the active one: $active when given and in the list, else the
     * current one if it still is, else the first active company, else the first
     * one, else none. Writes the session only when something changed.
     *
     * @param array<int,array<string,mixed>> $rows
     * @return array{companies:array<int,array{id:int,name:string,is_active:bool}>, company_id:?int}
     */
    public static function setCompanies(array $rows, ?int $active = null): array
    {
        self::start();
        $list = [];
        foreach ($rows as $row) {
            if (is_array($row) && is_numeric($row['id'] ?? null)) {
                $list[] = [
                    'id'        => (int) $row['id'],
                    'name'      => (string) ($row['name'] ?? ''),
                    'is_active' => ($row['is_active'] ?? false) === true,
                ];
            }
        }
        usort($list, static fn (array $a, array $b): int => $a['id'] <=> $b['id']);
        $ids = array_column($list, 'id');

        $current = $_SESSION[self::KEY_COMPANY] ?? null;
        $chosen  = null;
        foreach ([$active, $current] as $candidate) {
            if (is_int($candidate) && in_array($candidate, $ids, true)) {
                $chosen = $candidate;
                break;
            }
        }
        if ($chosen === null) {
            foreach ($list as $company) {
                if ($company['is_active']) {
                    $chosen = $company['id'];
                    break;
                }
            }
            $chosen ??= $ids[0] ?? null;
        }

        if (($_SESSION[self::KEY_COMPANIES] ?? null) !== $list || $current !== $chosen) {
            self::write(static function () use ($list, $chosen): void {
                $_SESSION[self::KEY_COMPANIES] = $list;
                $_SESSION[self::KEY_COMPANY]   = $chosen;
            });
        }
        return ['companies' => $list, 'company_id' => $chosen];
    }

    /**
     * Keeps the import a preview prepared (its token and what it is bound to)
     * until the commit. One per session; a new preview replaces it.
     *
     * @param array<string,mixed> $pending
     */
    public static function putImport(array $pending): void
    {
        self::write(static function () use ($pending): void {
            $_SESSION[self::KEY_IMPORT] = $pending;
        });
    }

    /**
     * Reads AND removes the pending import, under the session lock, so a token
     * is used once: of two commits sent together, only one finds it.
     *
     * @return array<string,mixed>|null
     */
    public static function takeImport(): ?array
    {
        return self::write(static function (): ?array {
            $pending = $_SESSION[self::KEY_IMPORT] ?? null;
            unset($_SESSION[self::KEY_IMPORT]);
            return is_array($pending) ? $pending : null;
        });
    }

    /** The access token for Supabase calls, refreshed under the session lock if it has < 60 s left. */
    public static function token(): ?string
    {
        self::start();

        if (self::expiring()) {
            // Under the lock, and checked again: several requests can find the
            // token expiring at once. The first refreshes it; the rest wait on
            // the lock, then see the new expiry and use its token. Spending the
            // refresh token twice would fail (Supabase rotates it).
            $ok = self::write(static function (): bool {
                if (!self::expiring()) {
                    return true;   // another request refreshed it meanwhile
                }
                $refreshToken = $_SESSION[self::KEY_REFRESH] ?? null;
                if (!is_string($refreshToken)) {
                    return true;
                }
                $refreshed = Supabase::refresh($refreshToken);
                if ($refreshed === null) {
                    return false;
                }
                self::storeTokens($refreshed);
                return true;
            });
            if (!$ok) {
                self::destroy();
                return null;
            }
        }
        return $_SESSION[self::KEY_ACCESS] ?? null;
    }

    private static function expiring(): bool
    {
        $expiresAt = $_SESSION[self::KEY_EXPIRES] ?? 0;
        return $expiresAt > 0 && $expiresAt - 60 < time();
    }

    /** Call only inside write(). */
    private static function storeTokens(array $tokens): void
    {
        $_SESSION[self::KEY_ACCESS]  = $tokens['access_token'] ?? null;
        $_SESSION[self::KEY_REFRESH] = $tokens['refresh_token'] ?? null;
        $_SESSION[self::KEY_EXPIRES] = time() + (int) ($tokens['expires_in'] ?? 3600);
    }

    /**
     * Signs in and loads the profile. Returns null on bad credentials, on a
     * login that has no Box Estimator profile (for example a MySolar 360 login
     * nobody has granted access), or on a deactivated account: one answer for all.
     *
     * @return array<string,mixed>|null
     */
    public static function signIn(string $email, string $password): ?array
    {
        $tokens = Supabase::signIn($email, $password);
        if ($tokens === null || !isset($tokens['access_token'], $tokens['user']['id'])) {
            return null;
        }

        self::write(static function () use ($tokens): void {
            session_regenerate_id(true);   // defeats session fixation; the old id is deleted
            $_SESSION[self::KEY_CSRF] = bin2hex(random_bytes(24));
            $_SESSION[self::KEY_CREATED] = time();
            self::storeTokens($tokens);
        });

        // The profile and the companies this login may open, in one parallel
        // batch. Row Level Security decides which companies come back.
        $read = Supabase::selectMany([
            'profile'   => ['profiles', [
                'user_id' => 'eq.' . $tokens['user']['id'],
                'select'  => self::PROFILE_SELECT,
            ]],
            'companies' => ['companies', ['select' => 'id,name,is_active', 'order' => 'id.asc']],
        ], $tokens['access_token']);

        $profile = $read['profile'][0] ?? null;
        if ($profile === null || ($profile['is_active'] ?? false) !== true) {
            self::destroy();
            return null;
        }

        $profile['email'] = (string) ($profile['email'] ?? '') !== '' ? $profile['email'] : ($tokens['user']['email'] ?? $email);
        self::write(static function () use ($profile): void {
            $_SESSION[self::KEY_USER] = self::userFrom($profile);
            $_SESSION[self::KEY_PROFILE_AT] = time();
            // A new sign-in starts from its own companies, never a previous login's.
            unset($_SESSION[self::KEY_COMPANIES], $_SESSION[self::KEY_COMPANY], $_SESSION[self::KEY_IMPORT], $_SESSION[self::KEY_HUB]);
        });
        self::setCompanies($read['companies']);
        return $profile;
    }

    /**
     * Opens a session from what the Admin Hub handed over after a code was redeemed: this app's own Supabase
     * tokens for $userId. Same steps as signIn() (fresh session id, new CSRF token, creation stamp for the
     * absolute clock, profile and companies read with the user's own token), plus two refusals the password path
     * does not need: the estimator profile must be active, and its role must equal $role, the role the Hub
     * assertion mapped to. A mismatch means the Hub change has not reached this app's profile yet: the person is
     * refused rather than given either role.
     *
     * @param array<string,mixed> $tokens access_token, refresh_token, expires_in
     * @param string|null $refusal set to 'profile' | 'inactive' | 'role' when null is returned
     * @return array<string,mixed>|null the profile, or null (the session is destroyed)
     */
    public static function signInHub(array $tokens, string $userId, string $email, string $sid, string $role, ?string &$refusal = null): ?array
    {
        $refusal = null;
        self::write(static function () use ($tokens): void {
            session_regenerate_id(true);   // defeats session fixation; the old id is deleted
            $_SESSION = [];                // nothing of an earlier login may carry over
            $_SESSION[self::KEY_CSRF] = bin2hex(random_bytes(24));
            $_SESSION[self::KEY_CREATED] = time();
            self::storeTokens($tokens);
        });

        try {
            $read = Supabase::selectMany([
                'profile'   => ['profiles', [
                    'user_id' => 'eq.' . $userId,
                    'select'  => self::PROFILE_SELECT,
                ]],
                'companies' => ['companies', ['select' => 'id,name,is_active', 'order' => 'id.asc']],
            ], (string) $tokens['access_token']);
        } catch (Throwable $e) {
            self::destroy();
            throw $e;
        }

        $profile = $read['profile'][0] ?? null;
        if ($profile === null) {
            $refusal = 'profile';
        } elseif (($profile['is_active'] ?? false) !== true) {
            $refusal = 'inactive';
        } elseif (($profile['role'] ?? null) !== $role) {
            $refusal = 'role';
        }
        if ($refusal !== null) {
            self::destroy();
            return null;
        }

        $profile['email'] = (string) ($profile['email'] ?? '') !== '' ? $profile['email'] : $email;
        $now = time();
        self::write(static function () use ($profile, $sid, $now): void {
            $_SESSION[self::KEY_USER] = self::userFrom($profile);
            $_SESSION[self::KEY_PROFILE_AT] = time();
            $_SESSION[self::KEY_HUB] = ['sid' => $sid, 'checked' => $now, 'ok' => $now];
        });
        self::setCompanies($read['companies']);
        return $profile;
    }

    /**
     * The Hub side of the session, or null for a session the password form opened.
     *
     * @return array{sid:string,checked:int,ok:int}|null
     */
    public static function hubSession(): ?array
    {
        self::start();
        $hub = $_SESSION[self::KEY_HUB] ?? null;
        if (!is_array($hub) || !is_string($hub['sid'] ?? null)) {
            return null;
        }
        return ['sid' => $hub['sid'], 'checked' => (int) ($hub['checked'] ?? 0), 'ok' => (int) ($hub['ok'] ?? 0)];
    }

    /** Records that the Hub was asked at $checked, and (when $ok is given) answered "ok" at $ok. */
    public static function hubStamp(int $checked, ?int $ok = null): void
    {
        self::write(static function () use ($checked, $ok): void {
            if (isset($_SESSION[self::KEY_HUB]) && is_array($_SESSION[self::KEY_HUB])) {
                $_SESSION[self::KEY_HUB]['checked'] = $checked;
                if ($ok !== null) {
                    $_SESSION[self::KEY_HUB]['ok'] = $ok;
                }
            }
        });
    }

    /** Ends the session because the Hub no longer stands behind it; the caller then sees the usual "session has ended". */
    public static function endForHub(): void
    {
        self::end('hub');
    }

    public static function destroy(): void
    {
        self::start();
        // Audit rows are written at the end of the request with the token they
        // were recorded under, and signOut() below revokes that token: write
        // any already queued first, or they would be refused.
        if (class_exists('Audit', false)) {
            Audit::flushNow();
        }
        $token = $_SESSION[self::KEY_ACCESS] ?? null;
        if (is_string($token)) {
            try {
                Supabase::signOut($token);
            } catch (Throwable) {
                // Signing out locally matters more than telling Supabase.
            }
        }
        // session_destroy() needs an open session, so it runs under the lock.
        self::write(static function (): void {
            $_SESSION = [];
            session_destroy();
        });
        $_SESSION = [];
        if (ini_get('session.use_cookies') && !headers_sent()) {
            setcookie(self::cookieName(), '', ['expires' => time() - 42000, 'path' => '/', 'httponly' => true, 'secure' => self::secureCookie(), 'samesite' => 'Lax']);
        }
    }
}
