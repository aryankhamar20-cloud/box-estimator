<?php
declare(strict_types=1);

// Must-change-password (PHASE3_BACKLOG 2): a temporary or reset password has to be replaced before anything else works.
// The gate is central (index.php): EVERY route except auth/change-password, auth/me, auth/logout (and the sign-in itself, forgot and reset: they need no session)
// answers 403 {code: must_change_password} while the flag is set.

const MUST_CODE = 'must_change_password';

function profileFlag(string $who): ?bool
{
    foreach (Env::state()['tables']['profiles'] ?? [] as $p) {
        if ($p['user_id'] === Env::UID[$who]) { return $p['must_change_password'] ?? false; }
    }
    return null;
}

function flagUser(string $who): void
{
    Env::setRow('profiles', ['user_id' => Env::UID[$who]], ['must_change_password' => true]);
}

function newUserBody(string $email = 'fresh@test.local'): array
{
    return ['email' => $email, 'full_name' => 'Fresh Person', 'role' => 'user', 'companies' => [1], 'password' => 'temporary-pass-1'];
}

t('creating a user with a temporary password sets the flag (and only then)', function () {
    $a = Env::as('admin');
    $r = $a->post('users', newUserBody());
    T::status($r, 201, 'create');
    $id = $r->json()['id'];
    T::eq(lastRpc('set_must_change_password'), ['p_user_id' => $id, 'p_value' => true], 'the function was called with exactly the new user');
    $flag = null;
    foreach (Env::state()['tables']['profiles'] as $p) { if ($p['user_id'] === $id) { $flag = $p['must_change_password'] ?? null; } }
    T::eq($flag, true, 'the profile row says must change');
    T::eq($r->json()['must_change_password'], true, 'the create answer says the person must change it');
    T::eq(array_values(array_filter(Env::as('admin')->get('users')->json(), static fn ($u) => $u['id'] === $id))[0]['must_change_password'], true, 'and the users list shows who has not chosen their own yet');
    T::lacks($r->raw, 'temporary-pass-1', 'nor the password');
});

t('linking an existing login (own password kept) sets no flag', function () {
    $a = Env::as('admin');
    T::status($a->post('users', ['email' => Env::email('outsider'), 'role' => 'user', 'companies' => [1], 'link_existing' => true]), 201, 'link');
    T::eq(rpcCalls('set_must_change_password'), 0, 'nothing forced on a login that keeps its password');
});

t('a failure of the flag step removes the new login again, like the other steps', function () {
    $a = Env::as('admin');
    $before = array_keys(Env::state()['users']);
    Env::failNext('#POST /rest/v1/rpc/set_must_change_password#', 500, ['code' => 'XX000', 'message' => 'down']);
    T::status($a->post('users', newUserBody('fresh2@test.local')), 500, 'reported');
    T::eq(array_keys(Env::state()['users']), $before, 'the login is not left behind');
});

t('resetting a password sets the flag; an admin resetting their own does not', function () {
    $a = Env::as('admin');
    T::status($a->post('users/' . Env::UID['user'] . '/reset-password', ['password' => 'reset-pass-12345']), 200, 'reset someone else');
    T::eq(lastRpc('set_must_change_password'), ['p_user_id' => Env::UID['user'], 'p_value' => true], 'flag set for the person');
    T::eq(profileFlag('user'), true, 'stored');
    Env::clearLog();
    T::status($a->post('users/' . Env::UID['admin'] . '/reset-password', ['password' => 'own-reset-pass-1']), 200, 'reset own');
    T::eq(rpcCalls('set_must_change_password'), 0, 'no flag for the admin who chose the password');
    T::status($a->post('users/' . Env::UID['user2'] . '/reset-password', ['password' => 'x']), 400, 'a bad password changes nothing');
    T::eq(profileFlag('user2'), false, 'and sets no flag');
});

t('sign-in carries the flag; the new person is locked until the password is replaced', function () {
    $a = Env::as('admin');
    T::status($a->post('users', newUserBody()), 201, 'create');
    $c = new Client(Env::$apiBase);
    $login = $c->login('fresh@test.local', 'temporary-pass-1');
    T::status($login, 200, 'the temporary password signs in');
    T::eq($login->json()['must_change_password'], true, 'the profile says so');
    T::eq($c->get('auth/me')->json()['must_change_password'], true, 'auth/me too');
    $r = $c->get('bootstrap');
    T::status($r, 403, 'bootstrap is refused');
    T::eq($r->json()['code'] ?? null, MUST_CODE, 'with the code');
    T::eq($r->error(), 'Choose a new password before you continue.', 'and a sentence');
    T::eq(Env::as('user')->get('auth/me')->json()['must_change_password'], false, 'everybody else is unlocked');
});

t('the gate covers EVERY route, reads and writes, before any role or data check', function () {
    flagUser('admin');
    $c = Env::as('admin');
    $exempt = ['auth/login', 'auth/forgot', 'auth/reset', 'auth/logout', 'auth/me', 'auth/change-password'];
    $n = 0;
    foreach (Routes::all() as $row) {
        [$method, $pattern] = $row;
        if (in_array($pattern, $exempt, true)) { continue; }
        $path = Routes::fill($pattern);
        $r = in_array($method, ['GET', 'HEAD'], true) ? $c->req($method, $path) : $c->req($method, $path, $method === 'DELETE' ? null : []);
        T::status($r, 403, "$method $path while the password must change");
        T::eq($r->json()['code'] ?? null, MUST_CODE, "$method $path carries the code");
        $n++;
    }
    T::ok($n > 80, "the table was walked ($n routes)");
    T::eq(Env::writesReached(), [], 'nothing reached the database');
    foreach (['bootstrap', 'users', 'customers', 'quotes', 'settings', 'companies', 'export/brands', 'no-such-route'] as $p) {
        T::eq($c->get($p)->json()['code'] ?? null, MUST_CODE, "GET $p");
    }
    T::eq($c->post('companies/switch', ['company_id' => 2])->json()['code'] ?? null, MUST_CODE, 'cannot even switch company');
});

t('the exempt routes work while the flag is set; sign-out ends the session', function () {
    flagUser('manager');
    $c = Env::as('manager');
    $me = $c->get('auth/me');
    T::status($me, 200, 'auth/me');
    T::eq($me->json()['must_change_password'], true, 'still flagged');
    T::status($c->post('auth/change-password', ['current_password' => 'wrong-current-pw', 'new_password' => 'brand-new-pw-1']), 401, 'change-password is reachable (and checks the old password)');
    T::eq(Env::as('manager')->get('auth/me')->json()['must_change_password'], true, 'a failed change does not lift the lock');
    T::status($c->post('auth/logout'), 200, 'logout is reachable');
    T::status($c->get('auth/me'), 401, 'and ends the session');
});

t('replacing the password lifts the lock: the function runs, the session id and CSRF token are new', function () {
    flagUser('user');
    $c = Env::as('user');
    $oldCookie = $c->cookie;
    $oldCsrf = $c->csrf;
    T::status($c->get('customers'), 403, 'locked before');
    T::status($c->post('auth/change-password', ['current_password' => Env::PASSWORDS['user'], 'new_password' => Env::PASSWORDS['user']]), 400, 'the same password is refused');
    T::status($c->get('customers'), 403, 'still locked');
    $ok = $c->post('auth/change-password', ['current_password' => Env::PASSWORDS['user'], 'new_password' => 'my-own-password-1']);
    T::status($ok, 200, 'change');
    T::eq(array_keys($ok->json()), ['ok', 'csrf_token'], 'the usual answer');
    T::eq(rpcCalls('clear_must_change_password'), 1, 'clear_must_change_password was called once');
    T::eq(profileFlag('user'), false, 'the stored flag is off');
    T::ok($c->cookie !== $oldCookie && $ok->json()['csrf_token'] !== $oldCsrf, 'new session id and new CSRF token');
    $c->csrf = $ok->json()['csrf_token'];
    T::status($c->get('customers'), 200, 'now the app works');
    T::eq($c->get('auth/me')->json()['must_change_password'], false, 'and the profile says so');
    $old = new Client(Env::$apiBase);
    $old->cookie = $oldCookie;
    T::status($old->get('auth/me'), 401, 'the id from the locked time is dead');
});

t('a change by someone who is not locked does not call clear_must_change_password', function () {
    $c = Env::as('manager');
    T::status($c->post('auth/change-password', ['current_password' => Env::PASSWORDS['manager'], 'new_password' => 'brand-new-pw-9']), 200, 'change');
    T::eq(rpcCalls('clear_must_change_password'), 0, 'no needless call');
});

t('if lifting the lock fails the answer says so and the lock stays', function () {
    flagUser('user');
    $c = Env::as('user');
    Env::failNext('#POST /rest/v1/rpc/clear_must_change_password#', 500, ['code' => 'XX000', 'message' => 'down']);
    $ok = $c->post('auth/change-password', ['current_password' => Env::PASSWORDS['user'], 'new_password' => 'my-own-password-2']);
    T::status($ok, 200, 'the password itself was changed');
    T::eq($ok->json()['must_change_password'] ?? null, true, 'but the answer says the lock is still on');
    $c->csrf = $ok->json()['csrf_token'];
    T::status($c->get('bootstrap'), 403, 'and the gate holds');
    T::contains(Env::errorLog(), 'clear_must_change_password failed', 'logged');
});

t('an open session of someone whose password was just reset is locked as soon as it reloads the profile', function () {
    $user = Env::as('user');
    T::status($user->get('customers'), 200, 'working');
    $a = Env::as('admin');
    T::status($a->post('users/' . Env::UID['user'] . '/reset-password', ['password' => 'reset-pass-12345']), 200, 'admin resets');
    $me = $user->get('auth/me');
    T::eq($me->json()['must_change_password'], true, 'the next auth/me shows the lock');
    T::status($user->get('customers'), 403, 'and the gate now holds for the open session');
    T::status(Env::as('user2')->get('customers'), 200, 'nobody else is touched');
});

t('the lock is per person', function () {
    flagUser('user');
    $x = Env::as('user');
    $y = Env::as('manager');
    T::status($x->get('bootstrap'), 403, 'flagged');
    T::status($y->get('bootstrap'), 200, 'another person is fine');
});
