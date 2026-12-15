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
        // Admin Hub sign-in in "hub" mode: the password form is closed (always open in legacy and both).
        if (!HubSso::legacyLoginAllowed()) {
            Http::fail(403, 'Please sign in with MySolar Hub.');
        }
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
        $out = ['ok' => true];
        if (($hub = HubSso::publicInfo()) !== null) {
            $out['hub'] = $hub;   // Admin Hub sign-in: may carry the Hub's sign-out address
        }
        Http::json($out);
    });

    // ── GET auth/me ─ re-reads, so a role change or deactivation applies on the next page load ──
    $r->get('auth/me', function (array $params): void {
        $user = Guard::signedIn();
        $rows = Supabase::selectMany([
            'profile'   => ['profiles', ['user_id' => 'eq.' . (string) ($user['user_id'] ?? ''), 'select' => Session::PROFILE_SELECT]],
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

    // ── GET auth/access?v=<access_v> ─ the page's poll (every ~3 s while the tab is visible). index.php has just re-read the profile
    //    (Config::profileRefreshSeconds, default 2 s). Unchanged: {v, changed:false} (a few bytes). Changed: {v, changed:true, profile}.
    //    A deactivated person or a removed profile never gets here: index.php answers 401 first. Does not count as activity (idle clock). ──
    $r->get('auth/access', function (array $params): void {
        Guard::signedIn();
        $me = Guard::profileOut();
        $known = Http::query('v');
        Http::json($known === $me['access_v'] ? ['v' => $me['access_v'], 'changed' => false] : ['v' => $me['access_v'], 'changed' => true, 'profile' => $me]);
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

    // ── POST auth/forgot ─ "Forgot password?": e-mails a recovery link. No session. audit: security ──
    // ALWAYS the same 200 answer (known address, unknown address, a mail error): nobody learns who has a login. Rate limit = the sign-in
    // throttle (per address and per IP, 15 minutes); a limited caller gets the same 429 whatever the address is.
    $r->post('auth/forgot', function (array $params) use ($throttle, $clientIp): void {
        if (!HubSso::legacyLoginAllowed()) {
            Http::fail(403, 'Passwords are managed in MySolar Hub. Please sign in with MySolar Hub.');
        }
        if (!Http::isJson()) {
            Http::fail(415, 'Send the request as JSON.');
        }
        $body = Http::body();
        V::only($body, ['email']);
        $address = V::in('email', fn () => V::email($body['email'] ?? null));
        $ip = $clientIp();
        // its own counter: a stranger asking for recovery mails must not use up the sign-in attempts of that address
        $wait = $throttle('login_throttle_begin', ['p_email' => 'forgot+' . $address, 'p_ip' => $ip]);
        if (is_int($wait) && $wait > 0) {
            Audit::security('password_reset_throttled', $address, ['email' => $address, 'ip' => $ip]);
            header('Retry-After: ' . $wait);
            $minutes = (int) ceil($wait / 60);
            Http::fail(429, 'Too many attempts. Try again in ' . $minutes . ($minutes === 1 ? ' minute.' : ' minutes.'));
        }
        try {
            Supabase::recover($address, Config::resetUrl());
        } catch (Throwable $e) {
            error_log('[estimator][recover-failed] ' . get_class($e));   // never shown to the visitor
        }
        Audit::security('password_reset_requested', $address, ['email' => $address, 'ip' => $ip]);
        Http::json(['ok' => true, 'message' => 'If that email has a login, a reset link is on its way. Open it and you will be asked for a new password.']);
    });

    // ── POST auth/reset ─ the page behind the e-mailed link sends the link's access token and the new password. No session. audit: security ──
    // The token is the person's own short-lived Auth token: used once as the bearer of the user-scoped password call, never logged, stored or echoed.
    $r->post('auth/reset', function (array $params) use ($throttle, $clientIp): void {
        if (!Http::isJson()) {
            Http::fail(415, 'Send the request as JSON.');
        }
        $body = Http::body();
        V::only($body, ['access_token', 'password']);
        $token = $body['access_token'] ?? null;
        if (!is_string($token) || preg_match('/^[A-Za-z0-9._-]{20,4096}\z/', $token) !== 1) {
            Http::fail(400, 'This reset link is not valid. Ask for a new one.');
        }
        $password = V::in('password', fn () => V::password($body['password'] ?? null, 'The new password'));
        $ip = $clientIp();
        $wait = $throttle('login_throttle_begin', ['p_email' => 'reset-link@' . $ip, 'p_ip' => $ip]);
        if (is_int($wait) && $wait > 0) {
            header('Retry-After: ' . $wait);
            Http::fail(429, 'Too many attempts. Try again in ' . (int) ceil($wait / 60) . ' minute(s).');
        }
        $done = Supabase::updateOwnUser($token, ['password' => $password]);
        if (!$done['ok']) {
            Audit::security('password_reset_failed', 'reset-link', ['ip' => $ip]);
            Http::fail(400, 'This reset link has expired or was already used. Ask for a new one.');
        }
        // The person chose this password themselves: an administrator-set temporary password no longer needs replacing.
        try {
            Supabase::rpc('clear_must_change_password', [], $token);
        } catch (Throwable $e) {
            // no Box Estimator profile (a MySolar 360 only login) or nothing to clear: not an error here
        }
        Audit::security('password_reset', (string) ($done['email'] ?? 'reset-link'), ['ip' => $ip]);
        Http::json(['ok' => true]);
    });
};
