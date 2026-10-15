<?php
declare(strict_types=1);

// Route file: api/routes/auth.php
// Defence in depth: reaching this file directly by URL yields a 404.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Sign-in, sign-out, the current profile, own password change (DESIGN E2, E3).
 *
 * Same shape as MySolar 360's auth.php. What differs:
 *  - The Supabase Auth user is shared with MySolar 360 (same people, same
 *    password), but THIS app keeps its own PHP session (cookie
 *    `estimator_session`, host-only on the Estimator site). No single sign-on.
 *  - Signing in succeeds at Supabase for any valid account; the app then reads
 *    estimator.profiles. No row, or is_active=false, means "Incorrect email or
 *    password" (the same vague answer; nobody learns who has a 360 login).
 *  - The sign-in throttle is the app's own (estimator.login_throttle_*).
 *  - Answers carry `csrf_token`, `permissions` (the action names the browser's _userCan asks about) and
 *    `active_company_id`: the browser sends the token back in X-CSRF-Token on every POST/PUT/PATCH/DELETE (index.php).
 */

return function (Router $r): void {

    // Fails OPEN (a database hiccup must not lock every user out) but is logged each time.
    $throttle = static function (string $function, array $args): mixed {
        try {
            $response = Supabase::serviceRequest('POST', '/rest/v1/rpc/' . $function, $args);
            if ($response['status'] >= 400) {
                throw new RuntimeException('status ' . $response['status']);
            }
            return $response['body'];
        } catch (Throwable $e) {
            error_log(sprintf('[estimator][throttle-unavailable] %s: %s', $function, $e->getMessage()));
            return null;
        }
    };

    $clientIp = static fn (): string => (string) ($_SERVER['REMOTE_ADDR'] ?? '');   // never X-Forwarded-For: the client writes that

    // ── POST auth/login ─ audit: api (Audit::security for failures / throttle, Audit::record for success) ──
    $r->post('auth/login', function (array $params) use ($throttle, $clientIp): void {
        if (!Http::isJson()) {
            // A cross-site <form> cannot send application/json without a CORS preflight, which this API never grants.
            Http::fail(415, 'Send the sign-in as JSON.');
        }
        $body = Http::body();
        V::only($body, ['email', 'password']);
        $address  = V::in('email', fn () => V::email($body['email'] ?? null));
        $password = $body['password'] ?? null;
        if (!is_string($password) || $password === '' || strlen($password) > 1024) {
            throw new InvalidArgumentException('Enter your password');
        }
        $ip = $clientIp();

        $wait = $throttle('login_throttle_begin', ['p_email' => $address, 'p_ip' => $ip]);
        if (is_int($wait) && $wait > 0) {
            Audit::security('login_throttled', $address, ['email' => $address, 'ip' => $ip]);
            header('Retry-After: ' . $wait);
            $minutes = (int) ceil($wait / 60);
            Http::fail(429, 'Too many sign-in attempts. Try again in ' . $minutes . ($minutes === 1 ? ' minute.' : ' minutes.'));
        }

        // Session::signIn: Supabase Auth, then estimator.profiles + companies.
        // null = wrong password, no such account, OR no Box Estimator profile / deactivated. One answer for all.
        $profile = Session::signIn($address, $password);
        if ($profile === null) {
            Audit::security('login_failed', $address, ['email' => $address, 'ip' => $ip]);
            Http::fail(401, 'Incorrect email or password');
        }
        $throttle('login_throttle_clear', ['p_email' => $address]);

        Audit::record('login', 'session', (string) ($profile['user_id'] ?? ''), ['email' => $address]);
        Http::json(Guard::profileOut());
    });

    // ── POST auth/logout ─ audit: api ───────────────────────────────────────
    $r->post('auth/logout', function (array $params): void {
        $user = Guard::signedIn();
        Audit::record('logout', 'session', (string) ($user['user_id'] ?? ''));   // flushed before the token is revoked
        Session::destroy();
        Http::json(['ok' => true]);
    });

    // ── GET auth/me ─ re-reads, so a role change or deactivation applies on the next page load ──
    $r->get('auth/me', function (array $params): void {
        $user = Guard::signedIn();
        $rows = Supabase::selectMany([
            'profile'   => ['profiles', ['user_id' => 'eq.' . (string) ($user['user_id'] ?? ''), 'select' => 'user_id,email,full_name,role,is_active,must_change_password']],
            'companies' => ['companies', ['select' => 'id,name,is_active', 'order' => 'id.asc']],
        ], Session::token());
        $profile = $rows['profile'][0] ?? null;
        if ($profile === null || ($profile['is_active'] ?? false) !== true) {
            Session::destroy();
            Http::fail(401, 'This account is no longer active. Ask an administrator.');
        }
        Session::refreshProfile($profile);          // keeps the session's role copy in step
        Session::setCompanies($rows['companies']);
        Http::json(Guard::profileOut());
    });

    // ── POST auth/change-password ─ audit: api. The password is SHARED with MySolar 360 (open question Q3). ──
    $r->post('auth/change-password', function (array $params) use ($throttle, $clientIp): void {
        $user = Guard::signedIn();
        $body = Http::body();
        V::only($body, ['current_password', 'new_password']);
        $address = $user['email'] ?? null;
        if (!is_string($address) || $address === '') {
            throw new RuntimeException('This session predates password changes. Sign out and in again.');
        }
        $current = $body['current_password'] ?? null;
        $next    = V::password($body['new_password'] ?? null, 'The new password');
        if (!is_string($current) || $current === '') {
            throw new InvalidArgumentException('Enter your current password');
        }
        if ($current === $next) {
            throw new InvalidArgumentException('The new password must be different from the current one');
        }
        // The current password is guessable by whoever holds an unlocked browser: same throttle as sign-in.
        $wait = $throttle('login_throttle_begin', ['p_email' => $address, 'p_ip' => $clientIp()]);
        if (is_int($wait) && $wait > 0) {
            header('Retry-After: ' . $wait);
            Http::fail(429, 'Too many attempts. Try again in ' . (int) ceil($wait / 60) . ' minute(s).');
        }
        // Proves the current password (stops a borrowed, unlocked browser locking the owner out).
        $tokens = Supabase::signIn($address, $current);
        if ($tokens === null || !isset($tokens['access_token'])) {
            Audit::record('change_password_failed', 'auth', (string) ($user['user_id'] ?? ''));
            Http::fail(401, 'Your current password is not correct');
        }
        $done = Supabase::updateOwnUser((string) $tokens['access_token'], ['password' => $next]);   // user-scoped GoTrue call, never the admin API
        if (!$done['ok']) {
            throw new InvalidArgumentException('The new password was not accepted. Choose a different one.');
        }
        $throttle('login_throttle_clear', ['p_email' => $address]);
        Audit::record('change_password', 'auth', (string) ($user['user_id'] ?? ''));
        Audit::flushNow();                                                       // while the old token is still valid
        $before = $user['company_id'] ?? null;
        $profile = Session::signIn($address, $next);                             // the refresh token rotated; also a fresh session id (the old one is deleted), a fresh CSRF token and a fresh absolute-lifetime clock
        if ($profile === null) {
            Session::destroy();
            Http::fail(401, 'Your password was changed. Please sign in again.');
        }
        if (is_int($before)) {
            Session::setCompanies(Guard::companies(), $before);                  // stay in the company that was open
        }
        // A temporary or reset password has now been replaced: lift the lock (the person's own call, with the new session's token).
        $out = ['ok' => true];
        if (($profile['must_change_password'] ?? false) === true) {
            try {
                Supabase::rpc('clear_must_change_password', [], Session::token());
                $profile['must_change_password'] = false;
                Session::refreshProfile($profile);
            } catch (Throwable $e) {
                error_log('[estimator] clear_must_change_password failed: ' . $e->getMessage());
                $out['must_change_password'] = true;                            // the browser keeps the dialog open and says so
            }
        }
        $out['csrf_token'] = Session::csrfToken();
        Http::json($out);
    });
};
