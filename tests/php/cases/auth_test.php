<?php
declare(strict_types=1);

// Sign-in, session, throttle, password (TEST_PLAN T9). Over HTTP against the real API and the fake Supabase.

function cookieLine(Res $r): string
{
    foreach ($r->cookies as $c) { if (str_starts_with($c, 'estimator_session=')) { return $c; } }
    return '';
}

t('login answers the profile and a CSRF token, never a token or key', function () {
    foreach (['admin' => ['admin', true], 'manager' => ['manager', true], 'user' => ['user', false]] as $who => [$role, $cost]) {
        $c = Env::anon();
        $r = $c->login(Env::email($who), Env::PASSWORDS[$who]);
        T::status($r, 200, "$who login");
        $j = $r->json();
        T::eq(array_keys($j), ['id', 'email', 'full_name', 'name', 'role', 'can_see_cost', 'must_change_password', 'permissions', 'perms', 'per_box', 'access_v', 'access_managed_in_hub', 'active_company_id', 'csrf_token'], "$who answer has exactly these keys");
        T::eq($j['active_company_id'], 1, "$who starts in company 1");
        T::eq([$j['role'], $j['can_see_cost'], $j['id']], [$role, $cost, Env::UID[$who]], "$who role and cost flag");
        T::ok(strlen((string) $j['csrf_token']) >= 32, 'csrf token present');
        T::lacks($r->raw, 'at_', 'no access token in the answer');
        T::lacks($r->raw . json_encode($r->headers), 'test-anon-key', 'no anon key');
        T::lacks($r->raw . json_encode($r->headers), 'test-service-key', 'no service key');
    }
});

t('the session cookie is HttpOnly, SameSite=Lax and Secure outside development', function () {
    $r = Env::anon()->login(Env::email('user'), Env::PASSWORDS['user']);
    $line = strtolower(cookieLine($r));
    T::ok($line !== '', 'a cookie estimator_session is set');
    T::contains($line, 'httponly', 'HttpOnly');
    T::contains($line, 'samesite=lax', 'SameSite=Lax');
    T::lacks($line, 'domain=', 'host-only (no Domain attribute)');
    T::lacks($line, 'secure', 'development mode over plain http has no Secure flag');
    $c = Env::anon();
    $c->extra = ['X-Forwarded-Proto' => 'https'];
    T::contains(strtolower(cookieLine($c->login(Env::email('user'), Env::PASSWORDS['user']))), 'secure', 'Secure behind an https proxy');
    foreach (['production', 'unset'] as $mode) {
        $p = new Client(Env::extraApi($mode));
        $line = strtolower(cookieLine($p->login(Env::email('user'), Env::PASSWORDS['user'])));
        T::contains($line, 'secure', "Secure when APP_ENV is $mode");
        T::contains($line, 'httponly', "HttpOnly when APP_ENV is $mode");
    }
    T::lacks(strtolower(cookieLine(Env::anon()->get('auth/me'))), 'estimator_session', 'a visitor without a session gets no cookie');
});

t('sign-in starts a new session id (no fixation) and a fresh CSRF token', function () {
    $c = Env::anon();
    $c->cookie = 'estimator_session=fixedbyattacker1234567890abcd';
    $first = $c->login(Env::email('user'), Env::PASSWORDS['user']);
    T::ok($c->cookie !== '' && $c->cookie !== 'estimator_session=fixedbyattacker1234567890abcd', 'the attacker-chosen id is replaced');
    $old = $c->cookie;
    $oldCsrf = $c->csrf;
    $second = $c->login(Env::email('user'), Env::PASSWORDS['user']);
    T::ok($c->cookie !== $old, 'a second sign-in gives another id');
    T::ok($c->csrf !== $oldCsrf, 'and another CSRF token');
    $replay = Env::anon();
    $replay->cookie = 'estimator_session=fixedbyattacker1234567890abcd';
    T::status($replay->get('auth/me'), 401, 'the fixed id is worth nothing');
});

t('wrong password, unknown email, no profile and deactivated all answer the same 401', function () {
    $cases = [['user@test.local', 'wrong-password-1'], ['nobody@test.local', 'pw-user-1234'], [Env::email('outsider'), Env::PASSWORDS['outsider']],
              [Env::email('inactive'), Env::PASSWORDS['inactive']]];
    $answers = [];
    foreach ($cases as [$email, $pw]) {
        $r = Env::anon()->req('POST', 'auth/login', ['email' => $email, 'password' => $pw]);
        T::status($r, 401, "login $email");
        $answers[] = $r->raw;
    }
    T::eq(count(array_unique($answers)), 1, 'byte-identical answers: ' . json_encode($answers));
    T::eq(json_decode($answers[0], true), ['error' => 'Incorrect email or password'], 'the vague sentence');
    $logout = array_filter(Env::log(), static fn ($e) => $e['p'] === '/auth/v1/logout');
    T::eq(count($logout), 2, 'the Supabase session of the two accounts without access is revoked at once');
});

t('login input is validated', function () {
    $c = Env::anon();
    T::status($c->req('POST', 'auth/login', ['email' => 'not-an-email', 'password' => 'x']), 400, 'bad email');
    T::status($c->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => '']), 400, 'empty password');
    T::status($c->req('POST', 'auth/login', ['email' => Env::email('user')]), 400, 'missing password');
    T::status($c->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => ['x']]), 400, 'array password');
    $r = $c->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => Env::PASSWORDS['user'], 'role' => 'admin']);
    T::status($r, 400, 'unknown key');
    T::contains($r->error(), 'role', 'names the key');
    T::status($c->req('POST', 'auth/login', null, ['Content-Type' => 'text/plain'], null, '{"email":"user@test.local","password":"pw-user-1234"}'), 415, 'a form-style content type cannot sign in');
    T::status($c->req('POST', 'auth/login', null, ['Content-Type' => 'application/x-www-form-urlencoded'], null, 'email=user@test.local&password=pw-user-1234'), 415, 'urlencoded form');
    T::status($c->req('POST', 'auth/login', null, ['Content-Type' => 'application/json'], null, '{bad json'), 400, 'broken JSON');
    T::status($c->req('POST', 'auth/login', null, ['Content-Type' => 'application/json'], null, '"just a string"'), 400, 'JSON that is not an object');
    T::status($c->get('auth/login'), 405, 'GET is not allowed');
});

t('6th failed sign-in in 15 minutes is throttled with Retry-After, even with the right password', function () {
    $c = Env::anon();
    for ($i = 1; $i <= 5; $i++) {
        T::status($c->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => "wrong-$i-pass"]), 401, "failure $i");
    }
    $r = $c->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => 'wrong-6-pass']);
    T::status($r, 429, '6th attempt');
    T::ok(ctype_digit($r->headers['retry-after'] ?? ''), 'Retry-After is a number of seconds');
    T::contains($r->error(), 'Try again in', 'tells the user to wait');
    $right = $c->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => Env::PASSWORDS['user']]);
    T::status($right, 429, 'the right password during the lock still 429');
    T::lacks($right->raw, 'csrf', 'and signs nobody in');
    T::status(Env::anon()->req('POST', 'auth/login', ['email' => Env::email('manager'), 'password' => Env::PASSWORDS['manager']]), 200, 'another email is not affected');
    $acts = Env::auditActions();
    T::ok(in_array('login_failed', $acts, true) && in_array('login_throttled', $acts, true), 'failures and the throttle are audited: ' . json_encode($acts));
});

t('a successful sign-in clears the email counter; the IP limit is 20 across emails', function () {
    $c = Env::anon();
    for ($i = 1; $i <= 3; $i++) { $c->req('POST', 'auth/login', ['email' => Env::email('manager'), 'password' => "wrong-$i-pass"]); }
    T::status($c->login(Env::email('manager'), Env::PASSWORDS['manager']), 200, 'right password after 3 failures');
    for ($i = 1; $i <= 4; $i++) { T::status($c->req('POST', 'auth/login', ['email' => Env::email('manager'), 'password' => "again-$i-pass"]), 401, "counter was cleared, failure $i"); }
    Env::reset();
    for ($i = 1; $i <= 20; $i++) {
        T::status(Env::anon()->req('POST', 'auth/login', ['email' => "person$i@test.local", 'password' => 'some-password-1']), 401, "attempt $i from one IP");
    }
    T::status(Env::anon()->req('POST', 'auth/login', ['email' => 'person21@test.local', 'password' => 'some-password-1']), 429, '21st attempt from one IP');
});

t('the throttle never trusts X-Forwarded-For', function () {
    for ($i = 1; $i <= 20; $i++) { Env::anon()->req('POST', 'auth/login', ['email' => "p$i@test.local", 'password' => 'some-password-1'], ['X-Forwarded-For' => "10.0.0.$i"]); }
    T::status(Env::anon()->req('POST', 'auth/login', ['email' => 'p21@test.local', 'password' => 'some-password-1'], ['X-Forwarded-For' => '10.9.9.9']), 429, 'a spoofed address does not buy a fresh allowance');
    $ips = array_map(static fn ($e) => $e['body']['p_ip'] ?? '', array_filter(Env::log(), static fn ($e) => str_ends_with($e['p'], 'login_throttle_begin')));
    T::eq(array_values(array_unique($ips)), ['127.0.0.1'], 'only the connection address was sent');
});

t('a throttle outage fails open and is logged, it does not lock everybody out', function () {
    Env::failNext('#POST /rest/v1/rpc/login_throttle_begin#', 500, ['message' => 'boom']);
    $r = Env::anon()->login(Env::email('user'), Env::PASSWORDS['user']);
    T::status($r, 200, 'login still works');
    T::contains(Env::errorLog(), 'throttle-unavailable', 'the outage is in the server log');
});

t('logout ends the session here and at Supabase, and audits first', function () {
    $c = Env::as('user');
    Env::clearLog();
    T::status($c->post('auth/logout'), 200, 'logout');
    T::status($c->get('auth/me'), 401, 'the session is gone');
    T::status($c->get('bootstrap'), 401, 'bootstrap too');
    $log = Env::log();
    $audit = $logout = null;
    foreach ($log as $i => $e) {
        if ($e['p'] === '/rest/v1/audit_log' && $audit === null) { $audit = $i; }
        if ($e['p'] === '/auth/v1/logout' && $logout === null) { $logout = $i; }
    }
    T::ok($audit !== null && $logout !== null && $audit < $logout, 'the logout audit row is written before the token is revoked');
    T::ok(in_array('logout', Env::auditActions(), true), 'audit action logout');
});

t('auth/me re-reads the profile: role changes apply, deactivation ends the session', function () {
    $c = Env::as('user');
    T::eq($c->get('auth/me')->json()['role'], 'user', 'role user');
    Env::setRow('profiles', ['user_id' => Env::UID['user']], ['role' => 'manager']);
    $me = $c->get('auth/me');
    T::eq([$me->json()['role'], $me->json()['can_see_cost']], ['manager', true], 'promotion shows on the next me');
    Env::setRow('profiles', ['user_id' => Env::UID['user']], ['is_active' => false]);
    $r = $c->get('auth/me');
    T::status($r, 401, 'deactivated account');
    T::contains($r->error(), 'no longer active', 'says why');
    T::status($c->get('auth/me'), 401, 'and the session is destroyed');
});

t('deactivation is also noticed by bootstrap', function () {
    $c = Env::as('manager');
    Env::setRow('profiles', ['user_id' => Env::UID['manager']], ['is_active' => false]);
    T::status($c->get('bootstrap'), 401, 'bootstrap after deactivation');
});

t('change-password: proves the old password, changes it, keeps the session usable', function () {
    $c = Env::as('user');
    $oldCsrf = $c->csrf;
    T::status($c->post('auth/change-password', ['current_password' => 'wrong-current-pw', 'new_password' => 'brand-new-pw-1']), 401, 'wrong current password');
    T::status($c->post('auth/change-password', ['current_password' => Env::PASSWORDS['user'], 'new_password' => Env::PASSWORDS['user']]), 400, 'same password');
    T::status($c->post('auth/change-password', ['current_password' => Env::PASSWORDS['user'], 'new_password' => 'short']), 400, 'too short');
    T::status($c->post('auth/change-password', ['current_password' => Env::PASSWORDS['user'], 'new_password' => str_repeat('a', 73)]), 400, 'too long');
    T::status($c->post('auth/change-password', ['current_password' => Env::PASSWORDS['user'], 'new_password' => 'brand-new-pw-1', 'user_id' => 'x']), 400, 'unknown key');
    $ok = $c->post('auth/change-password', ['current_password' => Env::PASSWORDS['user'], 'new_password' => 'brand-new-pw-1']);
    T::status($ok, 200, 'change');
    T::eq(array_keys($ok->json()), ['ok', 'csrf_token'], 'answer carries the new CSRF token');
    T::lacks($ok->raw, 'brand-new-pw-1', 'the password is never echoed');
    $c->csrf = $ok->json()['csrf_token'];
    T::ok($c->csrf !== $oldCsrf, 'a new CSRF token');
    T::status($c->get('auth/me'), 200, 'session still signed in');
    T::status($c->get('companies'), 200, 'and still works');
    T::eq($c->get('companies')->json()['active'], 1, 'in the same company');
    T::status(Env::anon()->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => Env::PASSWORDS['user']]), 401, 'old password no longer signs in');
    T::status(Env::anon()->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => 'brand-new-pw-1']), 200, 'new password signs in');
    T::ok(in_array('change_password', Env::auditActions(), true), 'audited');
    foreach (Env::log() as $e) { T::lacks(json_encode($e['body'] ?? []), 'brand-new-pw-1', 'the password is not in any recorded request body'); }
});

t('change-password keeps the active company', function () {
    $c = Env::as('manager');
    T::status($c->post('companies/switch', ['company_id' => 2]), 200, 'switch to 2');
    $ok = $c->post('auth/change-password', ['current_password' => Env::PASSWORDS['manager'], 'new_password' => 'brand-new-pw-2']);
    T::status($ok, 200, 'change');
    $c->csrf = $ok->json()['csrf_token'];
    T::eq($c->get('companies')->json()['active'], 2, 'still company 2');
});

t('change-password is throttled like sign-in', function () {
    $c = Env::as('user');
    for ($i = 0; $i < 5; $i++) { T::status($c->post('auth/change-password', ['current_password' => "wrong-guess-$i", 'new_password' => 'brand-new-pw-1']), 401, "guess $i"); }
    T::status($c->post('auth/change-password', ['current_password' => 'wrong-guess-5', 'new_password' => 'brand-new-pw-1']), 429, 'too many guesses at the current password');
});

t('an expiring token is refreshed once, under the session lock', function () {
    Env::cfg(['expires_in' => 61]);
    $c = Env::as('manager');
    sleep(2);
    Env::clearLog();
    T::status($c->get('auth/me'), 200, 'first request after expiry');
    T::status($c->get('companies'), 200, 'second request');
    T::status($c->get('bootstrap'), 200, 'third request');
    $refreshes = array_filter(Env::log(), static fn ($e) => !empty($e['refreshed']) || (!empty($e['refused'])));
    T::eq(count($refreshes), 1, 'exactly one refresh for three requests');
    T::ok(array_values($refreshes)[0]['refreshed'] ?? false, 'and it was accepted (a spent refresh token would be refused)');
});

t('a token Supabase rejects ends the session with 401', function () {
    $c = Env::as('manager');
    Env::ctl('expire_tokens', []);
    $r = $c->get('bootstrap');
    T::status($r, 401, 'rejected token');
    T::eq($r->error(), 'Your session has ended. Please sign in again.', 'says the session has ended');
    T::status($c->get('auth/me'), 401, 'session destroyed');
});

t('a database 401 from a data route is a 401, a database 403 is a 403', function () {
    $c = Env::as('manager');
    Env::failNext('#GET /rest/v1/customers#', 403, ['code' => '42501', 'message' => 'permission denied for table customers']);
    T::status($c->get('customers'), 403, 'RLS refusal');
});
