<?php
declare(strict_types=1);

// DRAFT (Phase 3). Not deployed, not executed. Route file: public/api/lib/routes/estimator_auth.php
// Defence in depth: reaching this file directly by URL yields a 404.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Sign-in, sign-out, the current profile, own password change (docs/phase3/DESIGN.md E2, E3).
 *
 * Same shape as MySolar 360's auth.php. What differs:
 *  - The Supabase Auth user is shared with MySolar 360 (same people, same
 *    password), but THIS app keeps its own PHP session (cookie
 *    `estimator_session`, host-only on estimator.mysolarhome.net). There is no
 *    single sign-on between the two sites, by design.
 *  - Signing in succeeds at Supabase for any valid account; the app then reads
 *    estimator.profiles. No row, or is_active=false, means "Incorrect email or
 *    password" (same vague answer; nobody learns who has a 360 login).
 *  - The sign-in throttle is the app's own (estimator.login_throttle_*).
 */

return function (Router $r): void {

    $email = static function (mixed $v): string {
        if (!is_string($v) || filter_var(trim($v), FILTER_VALIDATE_EMAIL) === false) {
            throw new InvalidArgumentException('Enter a valid email address');
        }
        return strtolower(trim($v));
    };

    // What the browser may know about its login: never the role of anyone else, never a token.
    $profileOut = static function (array $p): array {
        return [
            'id'        => (string) ($p['user_id'] ?? ''),
            'email'     => (string) ($p['email'] ?? ''),
            'full_name' => (string) ($p['full_name'] ?? ''),
            'role'      => (string) ($p['role'] ?? 'user'),
            'can_see_cost' => in_array($p['role'] ?? '', ['admin', 'manager'], true),
        ];
    };

    $newPassword = static function (mixed $v, string $name = 'Password'): string {
        if (!is_string($v)) {
            throw new InvalidArgumentException("{$name} is required");
        }
        if (mb_strlen($v) < 8) {
            throw new InvalidArgumentException("{$name} must be at least 8 characters");
        }
        return $v;
    };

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

    // ── POST auth/login ─ audit: api (Audit::security / Audit::record) ───────
    $r->post('auth/login', function (array $params) use ($email, $throttle, $profileOut): void {
        $body = Http::body();
        V::only($body, ['email', 'password']);
        $address  = $email($body['email'] ?? null);
        $password = $body['password'] ?? null;
        if (!is_string($password) || $password === '') {
            throw new InvalidArgumentException('Enter your password');
        }
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');   // never X-Forwarded-For: the client writes that

        $wait = $throttle('login_throttle_begin', ['p_email' => $address, 'p_ip' => $ip]);
        if (is_int($wait) && $wait > 0) {
            Audit::security('login_throttled', $address, ['email' => $address, 'ip' => $ip]);
            header('Retry-After: ' . $wait);
            $minutes = (int) ceil($wait / 60);
            Http::fail(429, 'Too many sign-in attempts. Try again in ' . $minutes . ($minutes === 1 ? ' minute.' : ' minutes.'));
        }

        // Session::signIn (Estimator fork): Supabase Auth, then estimator.profiles + companies.
        // null = wrong password, no such account, OR no Box Estimator profile / deactivated. One answer for all.
        $profile = Session::signIn($address, $password);
        if ($profile === null) {
            Audit::security('login_failed', $address, ['email' => $address, 'ip' => $ip]);
            Http::fail(401, 'Incorrect email or password');
        }
        $throttle('login_throttle_clear', ['p_email' => $address]);

        Audit::record('login', 'session', (string) ($profile['user_id'] ?? ''), ['email' => $address]);
        Http::json($profileOut($profile));
    });

    // ── POST auth/logout ─ audit: api ───────────────────────────────────────
    $r->post('auth/logout', function (array $params): void {
        $user = Guard::signedIn();
        Audit::record('logout', 'session', (string) ($user['user_id'] ?? ''));   // before the token is revoked
        Session::destroy();
        Http::json(['ok' => true]);
    });

    // ── GET auth/me ─ re-reads, so a role change or deactivation applies on the next page load ──
    $r->get('auth/me', function (array $params) use ($profileOut): void {
        $user = Guard::signedIn();
        $rows = Supabase::selectMany([
            'profile'   => ['profiles', ['user_id' => 'eq.' . (string) ($user['user_id'] ?? ''), 'select' => 'user_id,email,full_name,role,is_active']],
            'companies' => ['companies', ['select' => 'id,name,is_active', 'order' => 'id.asc']],
        ], Session::token());
        $profile = $rows['profile'][0] ?? null;
        if ($profile === null || ($profile['is_active'] ?? false) !== true) {
            Session::destroy();
            Http::fail(401, 'This account is no longer active. Ask an administrator.');
        }
        Session::refreshProfile($profile);          // fork: keeps the session's role copy in step
        Session::setCompanies($rows['companies']);
        Http::json($profileOut($profile));
    });

    // ── POST auth/change-password ─ audit: api. The password is SHARED with MySolar 360 (open question Q3). ──
    $r->post('auth/change-password', function (array $params) use ($newPassword): void {
        $user = Guard::signedIn();
        $body = Http::body();
        V::only($body, ['current_password', 'new_password']);
        $address = $user['email'] ?? null;
        if (!is_string($address) || $address === '') {
            throw new RuntimeException('This session predates password changes. Sign out and in again.');
        }
        $current = $body['current_password'] ?? null;
        $next    = $newPassword($body['new_password'] ?? null, 'The new password');
        if (!is_string($current) || $current === '') {
            throw new InvalidArgumentException('Enter your current password');
        }
        if ($current === $next) {
            throw new InvalidArgumentException('The new password must be different from the current one');
        }
        // Proves the current password (stops a borrowed, unlocked browser locking the owner out).
        $tokens = Supabase::signIn($address, $current);
        if ($tokens === null || !isset($tokens['access_token'])) {
            Audit::record('change_password_failed', 'auth', (string) ($user['user_id'] ?? ''));
            Http::fail(401, 'Your current password is not correct');
        }
        Supabase::updateOwnUser((string) $tokens['access_token'], ['password' => $next]);   // user-scoped GoTrue call, never the admin API
        Session::signIn($address, $next);                                                   // the refresh token may have rotated
        Audit::record('change_password', 'auth', (string) ($user['user_id'] ?? ''));
        Http::json(['ok' => true]);
    });
};
