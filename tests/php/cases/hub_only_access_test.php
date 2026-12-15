<?php
declare(strict_types=1);

// Access is managed only in MySolar Hub (ESTIMATOR_ACCESS_LOCAL, default OFF).
// OFF (unset, "0", anything else): POST users, PATCH users/{id}, POST users/{id}/reset-password answer 403 "Access is managed in MySolar Hub",
// before anything is read or written; GET users still lists; the sign-in profile says access_managed_in_hub = true.
// ON ("1"): behaviour exactly as before (the main test server runs with it ON, so every other users test covers that);
// here only the switch itself is shown, with a write that works.

const HUB_ONLY_MSG = 'Access is managed in MySolar Hub';

function hubOnlyWrites(Client $a, string $label): void
{
    $id = Env::UID['user'];
    $before = json_encode(Env::state()['tables']['profiles'] ?? []) . json_encode(Env::state()['tables']['user_companies'] ?? []) . count(Env::state()['users']);
    Env::clearLog();
    foreach ([['POST', 'users', ['email' => 'hubonly@test.local', 'full_name' => 'Nobody', 'role' => 'user', 'companies' => [1], 'password' => 'a-good-password-1']],
              ['PATCH', "users/$id", ['role' => 'manager']],
              ['PATCH', "users/$id", ['is_active' => false]],
              ['PATCH', "users/$id", ['companies' => [2]]],
              ['POST', "users/$id/reset-password", ['password' => 'a-good-password-1']]] as [$m, $p, $b]) {
        $r = $a->req($m, $p, $b);
        T::status($r, 403, "$label: $m $p");
        T::eq($r->json()['error'] ?? null, HUB_ONLY_MSG, "$label: $m $p says why");
    }
    $service = array_filter(Env::log(), static fn ($e) => $e['apikey'] === 'service');
    T::eq($service, [], "$label: the service key was never used");
    $after = json_encode(Env::state()['tables']['profiles'] ?? []) . json_encode(Env::state()['tables']['user_companies'] ?? []) . count(Env::state()['users']);
    T::eq($after, $before, "$label: nothing was written");
}

t('hub-only (flag unset = default): the three Users writes answer 403 and change nothing; the list still works', function () {
    $a = new Client(Env::apiWith('hubonly-default', []));
    $a->login(Env::email('admin'), Env::PASSWORDS['admin']);
    hubOnlyWrites($a, 'unset');
    $list = $a->get('users');
    T::status($list, 200, 'GET users still lists');
    T::ok(count($list->json()) >= 3, 'with the people in it');
});

t('hub-only: "0" and unknown values are OFF too (fail closed)', function () {
    foreach (['0', 'off', 'no', 'maybe'] as $v) {
        $a = new Client(Env::apiWith('hubonly-' . bin2hex($v), ['ESTIMATOR_ACCESS_LOCAL' => $v]));
        $a->login(Env::email('admin'), Env::PASSWORDS['admin']);
        hubOnlyWrites($a, "flag=$v");
    }
});

t('hub-only: a signed-out caller still gets 401 and a non-admin still gets 403 (nothing leaks)', function () {
    $base = Env::apiWith('hubonly-default', []);
    T::status((new Client($base))->post('users', ['email' => 'x@test.local']), 401, 'signed out');
    $u = new Client($base);
    $u->login(Env::email('user'), Env::PASSWORDS['user']);
    T::status($u->post('users', ['email' => 'x@test.local']), 403, 'plain user');
});

t('hub-only: the profile tells the screen (access_managed_in_hub) on sign-in, auth/me and bootstrap', function () {
    $off = new Client(Env::apiWith('hubonly-default', []));
    $r = $off->login(Env::email('admin'), Env::PASSWORDS['admin']);
    T::eq($r->json()['access_managed_in_hub'] ?? null, true, 'OFF: sign-in says true');
    T::eq($off->get('auth/me')->json()['access_managed_in_hub'] ?? null, true, 'OFF: auth/me says true');
    T::eq($off->get('bootstrap')->json()['profile']['access_managed_in_hub'] ?? null, true, 'OFF: bootstrap says true');
    $on = Env::as('admin');                       // main test server: flag ON
    T::eq($on->get('auth/me')->json()['access_managed_in_hub'] ?? null, false, 'ON: auth/me says false');
});

t('hub-only: flag ON (break-glass) = the writes work as before', function () {
    $a = Env::as('admin');
    $r = $a->post('users', ['email' => 'breakglass@test.local', 'full_name' => 'Break Glass', 'role' => 'user', 'companies' => [1], 'password' => 'a-good-password-1']);
    T::status($r, 201, 'create');
    $id = $r->json()['id'];
    T::status($a->patch("users/$id", ['role' => 'manager']), 200, 'edit');
    T::status($a->post("users/$id/reset-password", ['password' => 'another-good-pass-1']), 200, 'reset password');
});
