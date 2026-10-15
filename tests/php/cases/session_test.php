<?php
declare(strict_types=1);

// Session lifetime (PHASE3_BACKLOG, S14): the absolute clock (12 h), the idle clock (120 min), the new session id at sign-in and
// at a password change, the cookie flags, no-store on every answer, logout that destroys the session on the server.
// The clocks are tested by writing an older time into the session file of the test server (no sleeping).

const ENDED_SENTENCE = 'Your session has ended. Please sign in again.';

function sessionId(Client $c): string
{
    return substr($c->cookie, strlen('estimator_session='));
}

function sessionFile(string $id): string
{
    return Env::$tmp . '/sessions/sess_' . $id;
}

/** Makes the stamp $key of this client's session $seconds older. Returns false when the stamp is not there. */
function ageSession(Client $c, string $key, int $seconds): bool
{
    $file = sessionFile(sessionId($c));
    $raw = (string) @file_get_contents($file);
    $n = 0;
    $new = preg_replace_callback('/' . preg_quote($key, '/') . '\|i:(\d+);/', static function (array $m) use ($key, $seconds): string {
        return $key . '|i:' . ((int) $m[1] - $seconds) . ';';
    }, $raw, -1, $n);
    if ($n !== 1) { return false; }
    file_put_contents($file, $new);
    return true;
}

function sessCookieLine(Res $r): string
{
    foreach ($r->cookies as $c) { if (str_starts_with($c, 'estimator_session=')) { return $c; } }
    return '';
}

function loggedIn(string $who, ?string $base = null): Client
{
    $c = new Client($base ?? Env::$apiBase);
    $r = $c->login(Env::email($who), Env::PASSWORDS[$who]);
    if ($r->status !== 200) { throw new RuntimeException("login of $who failed: " . $r->raw); }
    return $c;
}

t('absolute lifetime: a session ends 12 hours after sign-in, however busy the person is', function () {
    $c = loggedIn('manager');
    T::ok(ageSession($c, 'estimator_created_at', 11 * 3600 + 59 * 60), 'the session carries a creation stamp');
    T::status($c->get('auth/me'), 200, 'at 11 h 59 min the session still works');
    T::status($c->get('bootstrap'), 200, 'and keeps working (using it does not extend or shorten the clock)');
    T::ok(ageSession($c, 'estimator_created_at', 2 * 60), 'two minutes pass');
    $r = $c->get('auth/me');
    T::status($r, 401, 'at 12 h 01 min');
    T::eq($r->error(), ENDED_SENTENCE, 'the sentence for an ended session');
    T::status($c->get('bootstrap'), 401, 'and it stays ended');
});

t('absolute lifetime: activity (touching the idle stamp) does not renew it', function () {
    $c = loggedIn('user');
    ageSession($c, 'estimator_created_at', 13 * 3600);
    // a busy person: the idle stamp is fresh because they were active a second ago
    T::status($c->get('customers'), 401, 'old session, fresh activity: still over');
});

t('idle timeout: 120 minutes without a request ends the session (default, no config needed)', function () {
    $c = loggedIn('user');
    T::ok(ageSession($c, 'estimator_touched_at', 119 * 60), 'the session carries an idle stamp');
    T::status($c->get('auth/me'), 200, 'idle 119 min: still signed in');
    T::ok(ageSession($c, 'estimator_touched_at', 125 * 60), 'then nothing for 125 minutes');
    $r = $c->get('auth/me');
    T::status($r, 401, 'idle 125 min');
    T::eq($r->error(), ENDED_SENTENCE, 'same sentence');
});

t('idle and absolute limits can be set in the config file', function () {
    $short = Env::apiWith('lifetimes', ['SESSION_IDLE_MINUTES' => '10', 'SESSION_MAX_HOURS' => '2']);
    $c = loggedIn('manager', $short);
    ageSession($c, 'estimator_touched_at', 9 * 60);
    T::status($c->get('auth/me'), 200, 'idle 9 min of 10');
    ageSession($c, 'estimator_touched_at', 12 * 60);
    T::status($c->get('auth/me'), 401, 'idle 12 min of 10');
    $d = loggedIn('manager', $short);
    ageSession($d, 'estimator_created_at', 119 * 60);
    T::status($d->get('auth/me'), 200, 'age 119 min of 2 h');
    ageSession($d, 'estimator_created_at', 3 * 60);
    T::status($d->get('auth/me'), 401, 'age 122 min of 2 h');
    $nonsense = Env::apiWith('lifetimes-bad', ['SESSION_IDLE_MINUTES' => '0', 'SESSION_MAX_HOURS' => 'forever']);
    $e = loggedIn('manager', $nonsense);
    ageSession($e, 'estimator_touched_at', 119 * 60);
    ageSession($e, 'estimator_created_at', 11 * 3600);
    T::status($e->get('auth/me'), 200, 'a value that makes no sense falls back to the defaults (120 min, 12 h), it never switches the rule off');
});

t('an ended session is destroyed at once: file gone, Supabase token revoked, cookie cleared', function () {
    $c = loggedIn('manager');
    $id = sessionId($c);
    ageSession($c, 'estimator_touched_at', 3 * 3600);
    Env::clearLog();
    $r = $c->get('bootstrap');
    T::status($r, 401, 'ended');
    T::ok(!is_file(sessionFile($id)), 'the session file is deleted on the server');
    T::ok(count(array_filter(Env::log(), static fn ($e) => $e['p'] === '/auth/v1/logout')) === 1, 'the Supabase session is revoked');
    T::eq($c->cookie, '', 'the cookie is cleared in the browser');
    $replay = new Client(Env::$apiBase);
    $replay->cookie = 'estimator_session=' . $id;
    T::status($replay->get('auth/me'), 401, 'replaying the old id is worth nothing');
});

t('an ended session is a 401 on every kind of route, reads and writes', function () {
    foreach ([['GET', 'bootstrap'], ['GET', 'customers'], ['GET', 'quotes'], ['POST', 'brands'], ['PUT', 'drafts/new'], ['DELETE', 'brands/1'], ['GET', 'users'], ['POST', 'auth/logout']] as [$m, $p]) {
        $c = loggedIn('admin');
        ageSession($c, 'estimator_created_at', 13 * 3600);
        $r = $c->req($m, $p, $m === 'GET' || $m === 'DELETE' ? null : ['name' => 'x', 'payload' => []]);
        T::status($r, 401, "$m $p");
        T::eq($r->error(), ENDED_SENTENCE, "$m $p says the session has ended");
    }
});

t('someone who never signed in is told to sign in, not that a session ended; and can sign in again afterwards', function () {
    $r = Env::anon()->get('auth/me');
    T::status($r, 401, 'no cookie');
    T::eq($r->error(), 'Please sign in.', 'plain sentence');
    $c = loggedIn('user');
    ageSession($c, 'estimator_touched_at', 5 * 3600);
    $stale = $c->cookie;
    T::status($c->get('auth/me'), 401, 'ended');
    T::status($c->login(Env::email('user'), Env::PASSWORDS['user']), 200, 'the same browser signs in again');
    T::ok($c->cookie !== '' && $c->cookie !== $stale, 'with a new session id');
    T::status($c->get('auth/me'), 200, 'and works');
});

t('the session id is renewed at sign-in and at a password change, and the old id dies', function () {
    $c = loggedIn('user');
    $first = $c->cookie;
    $firstCsrf = $c->csrf;
    $ok = $c->post('auth/change-password', ['current_password' => Env::PASSWORDS['user'], 'new_password' => 'brand-new-pw-7']);
    T::status($ok, 200, 'change');
    T::ok($c->cookie !== '' && $c->cookie !== $first, 'a new session cookie after the password change');
    T::ok($ok->json()['csrf_token'] !== $firstCsrf, 'and a new CSRF token');
    $old = new Client(Env::$apiBase);
    $old->cookie = $first;
    T::status($old->get('auth/me'), 401, 'the id from before the change is dead');
    $oldFile = sessionFile(substr($first, strlen('estimator_session=')));
    T::ok(!is_file($oldFile) || !str_contains((string) file_get_contents($oldFile), 'estimator_user'), 'its data is gone (the file itself may linger on Windows)');
    $c->csrf = $ok->json()['csrf_token'];
    T::status($c->get('auth/me'), 200, 'the new one works');
    $other = loggedIn('manager');
    T::ok($other->cookie !== $c->cookie, 'every sign-in has its own id');
});

t('the absolute clock restarts when the person proves the password again (change-password)', function () {
    $c = loggedIn('manager');
    ageSession($c, 'estimator_created_at', 11 * 3600);
    $ok = $c->post('auth/change-password', ['current_password' => Env::PASSWORDS['manager'], 'new_password' => 'brand-new-pw-8']);
    T::status($ok, 200, 'change');
    $c->csrf = $ok->json()['csrf_token'];
    ageSession($c, 'estimator_created_at', 2 * 3600);
    T::status($c->get('auth/me'), 200, '13 h after the first sign-in but 2 h after the re-authentication');
});

t('logout destroys the session on the server; the saved cookie cannot be replayed', function () {
    $c = loggedIn('manager');
    $cookie = $c->cookie;
    $id = sessionId($c);
    T::status($c->post('auth/logout'), 200, 'logout');
    T::ok(!is_file(sessionFile($id)), 'the session file is deleted');
    $thief = new Client(Env::$apiBase);
    $thief->cookie = $cookie;
    T::status($thief->get('auth/me'), 401, 'replay of the saved cookie');
    T::status($thief->get('bootstrap'), 401, 'and of bootstrap');
});

t('every API answer is no-store, including errors, 404 and the answer to a stranger', function () {
    $c = loggedIn('manager');
    $answers = [$c->get('bootstrap'), $c->get('customers'), $c->get('auth/me'), $c->get('no-such-route'), $c->post('brands', ['name' => '']), $c->get('users'),
                Env::anon()->get('auth/me'), Env::anon()->req('POST', 'auth/login', ['email' => 'x', 'password' => 'y']), $c->get('export/brands')];
    foreach ($answers as $i => $r) {
        $cc = strtolower($r->headers['cache-control'] ?? '');
        T::contains($cc, 'no-store', 'answer ' . $i . ' (HTTP ' . $r->status . ') is no-store');
        T::eq($r->headers['x-content-type-options'] ?? '', 'nosniff', 'answer ' . $i . ' nosniff');
    }
    $login = Env::anon()->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => Env::PASSWORDS['user']]);
    T::contains(strtolower($login->headers['cache-control'] ?? ''), 'no-store', 'the sign-in answer');
});

t('the session cookie: session-only (no Expires / Max-Age), whole site, no Domain, HttpOnly, SameSite=Lax; Secure in production', function () {
    foreach ([['plain', Env::$apiBase, false], ['production', Env::extraApi('production'), true]] as [$label, $base, $secure]) {
        $r = (new Client($base))->login(Env::email('user'), Env::PASSWORDS['user']);
        $line = strtolower(sessCookieLine($r));
        T::ok($line !== '', "$label: a session cookie is set");
        T::contains($line, 'httponly', "$label: HttpOnly");
        T::contains($line, 'samesite=lax', "$label: SameSite=Lax");
        T::contains($line, 'path=/', "$label: path");
        T::lacks($line, 'domain=', "$label: host-only");
        T::lacks($line, 'expires=', "$label: a browser-session cookie, no Expires");
        T::lacks($line, 'max-age', "$label: no Max-Age");
        T::eq(str_contains($line, 'secure'), $secure, "$label: Secure flag");
    }
});

t('the browser never receives a Supabase token (access or refresh), only the session cookie', function () {
    $c = new Client(Env::$apiBase);
    $r = $c->login(Env::email('manager'), Env::PASSWORDS['manager']);
    $seen = $r->raw . json_encode($r->headers) . implode("
", $r->cookies);
    foreach ([$c->get('auth/me'), $c->get('bootstrap'), $c->get('companies')] as $more) { $seen .= $more->raw . json_encode($more->headers); }
    $state = Env::state();
    $secrets = array_merge(array_keys($state['tokens'] ?? []), array_keys($state['refresh'] ?? []));
    T::ok(count($secrets) >= 2, 'the fake holds tokens to look for: ' . count($secrets));
    foreach ($secrets as $token) { T::lacks($seen, (string) $token, 'a Supabase token is in an answer'); }
    T::ok(preg_match('/(at|rt)_[0-9a-f]{24}/', $seen) !== 1, 'no token-shaped string in any answer');
    foreach ($r->cookies as $line) { T::ok(str_starts_with($line, 'estimator_session='), 'the only cookie is the session cookie: ' . substr($line, 0, 30)); }
});
