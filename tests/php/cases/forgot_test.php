<?php
declare(strict_types=1);

// "Forgot password?" by e-mailed link: auth/forgot (always the same answer) and auth/reset (the link's token + a new password).
// Over HTTP against the real API and the fake Supabase (which mints a recovery token for a known address and keeps it in state['recover']).

const FORGOT_NOTE = 'If that email has a login, a reset link is on its way. Open it and you will be asked for a new password.';

function recovered(): array { return (array) (Env::state()['recover'] ?? []); }

t('forgot: a known and an unknown address get the very same answer; only the known one is e-mailed', function () {
    $known = Env::anon()->post('auth/forgot', ['email' => Env::email('user')]);
    $unknown = Env::anon()->post('auth/forgot', ['email' => 'nobody-here@test.local']);
    T::status($known, 200, 'known');
    T::status($unknown, 200, 'unknown');
    T::eq($known->json(), $unknown->json(), 'identical body');
    T::eq($known->json(), ['ok' => true, 'message' => FORGOT_NOTE], 'the wording');
    $sent = recovered();
    T::eq(count($sent), 1, 'one recovery mail was asked for (the known address only)');
    T::eq($sent[0]['email'], Env::email('user'), 'for that address');
    T::eq($sent[0]['redirect_to'], 'https://estimator.mysolarhome.net/', 'the link lands on the Estimator site');
    T::lacks($known->raw . json_encode($known->headers), 'rec_', 'no token in the answer');
    T::lacks($known->raw . json_encode($known->headers), 'test-anon-key', 'no key');
});

t('forgot: an Auth-service error (mail provider down) is hidden behind the same answer', function () {
    Env::failNext('#POST /auth/v1/recover#', 500, ['msg' => 'smtp down']);
    $r = Env::anon()->post('auth/forgot', ['email' => Env::email('user')]);
    T::status($r, 200, 'still the generic answer');
    T::eq($r->json()['message'], FORGOT_NOTE, 'same wording');
});

t('forgot: a bad address is a plain 400, no mail asked for', function () {
    foreach (['', 'not-an-address', str_repeat('a', 260) . '@x.com'] as $bad) {
        T::status(Env::anon()->post('auth/forgot', ['email' => $bad]), 400, 'bad address ' . substr($bad, 0, 12));
    }
    T::status(Env::anon()->post('auth/forgot', []), 400, 'no address');
    T::status(Env::anon()->post('auth/forgot', ['email' => Env::email('user'), 'extra' => 1]), 400, 'unknown field refused');
    T::eq(count(recovered()), 0, 'nothing was sent');
});

t('forgot: 6th request for one address in 15 minutes is 429 with Retry-After, the same whether or not the address exists', function () {
    foreach ([Env::email('user'), 'ghost@test.local'] as $who) {
        Env::reset();
        $c = Env::anon();
        for ($i = 1; $i <= 5; $i++) { T::status($c->post('auth/forgot', ['email' => $who]), 200, "$who request $i"); }
        $r = $c->post('auth/forgot', ['email' => $who]);
        T::status($r, 429, "$who 6th");
        T::ok(ctype_digit($r->headers['retry-after'] ?? ''), 'Retry-After seconds');
    }
    Env::reset();
    for ($i = 1; $i <= 20; $i++) { T::status(Env::anon()->post('auth/forgot', ['email' => "p$i@test.local"]), 200, "ip attempt $i"); }
    T::status(Env::anon()->post('auth/forgot', ['email' => 'p21@test.local']), 429, '21st from one IP');
    $acts = Env::auditActions();
    T::ok(in_array('password_reset_requested', $acts, true) && in_array('password_reset_throttled', $acts, true), 'requests and the throttle are audited: ' . json_encode($acts));
});

t('forgot: audit rows and logs carry no token or secret; a CSRF-less anonymous call works but the site-origin and JSON rules still hold', function () {
    Env::anon()->post('auth/forgot', ['email' => Env::email('user')]);
    $rows = [];
    foreach (Env::log() as $e) { if (($e['p'] ?? '') === '/rest/v1/audit_log') { $rows[] = json_encode($e['body'] ?? []); } }
    T::ok(count($rows) >= 1, 'an audit row exists');
    foreach ($rows as $row) { T::lacks($row, 'rec_', 'no recovery token in the audit'); }
    T::status(Env::anon()->req('POST', 'auth/forgot', null, ['Content-Type' => 'text/plain'], null, 'email=x@y.com'), 415, 'not JSON');
});

t('reset: the link token + a new password changes the password; the old one stops working, the new one signs in', function () {
    Env::anon()->post('auth/forgot', ['email' => Env::email('user')]);
    $token = recovered()[0]['token'];
    $r = Env::anon()->post('auth/reset', ['access_token' => $token, 'password' => 'chosen-by-me-1']);
    T::status($r, 200, 'reset');
    T::eq($r->json(), ['ok' => true], 'answers ok only');
    T::lacks($r->raw, $token, 'the token is not echoed');
    T::lacks($r->raw, 'csrf', 'no session is started by a reset');
    T::status(Env::anon()->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => Env::PASSWORDS['user']]), 401, 'the old password is dead');
    T::status(Env::anon()->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => 'chosen-by-me-1']), 200, 'the new password signs in');
    T::ok(in_array('password_reset', Env::auditActions(), true), 'audited');
    foreach (Env::log() as $e) {
        $body = json_encode($e['body'] ?? []);
        if (str_contains((string) ($e['p'] ?? ''), '/rest/v1/audit_log')) { T::lacks($body, $token, 'the token is not in the audit'); T::lacks($body, 'chosen-by-me-1', 'nor the password'); }
        if (($e['p'] ?? '') === '/auth/v1/user') { T::lacks($body, 'chosen-by-me-1', 'the recorded request hides the password'); }
    }
});

t('reset: a short or long password, a bad or unknown token and a bad shape are refused and change nothing', function () {
    Env::anon()->post('auth/forgot', ['email' => Env::email('user')]);
    $token = recovered()[0]['token'];
    T::status(Env::anon()->post('auth/reset', ['access_token' => $token, 'password' => 'short']), 400, 'under 8');
    T::status(Env::anon()->post('auth/reset', ['access_token' => $token, 'password' => str_repeat('x', 73)]), 400, 'over 72');
    T::status(Env::anon()->post('auth/reset', ['access_token' => $token]), 400, 'no password');
    T::status(Env::anon()->post('auth/reset', ['password' => 'long-enough-pw-1']), 400, 'no token');
    T::status(Env::anon()->post('auth/reset', ['access_token' => 'x y', 'password' => 'long-enough-pw-1']), 400, 'a token with a space');
    T::status(Env::anon()->post('auth/reset', ['access_token' => 'rec_notarealtoken0000000000', 'password' => 'long-enough-pw-1']), 400, 'a token the Auth service does not know');
    T::status(Env::anon()->post('auth/reset', ['access_token' => $token, 'password' => 'long-enough-pw-1', 'x' => 1]), 400, 'extra field');
    T::status(Env::anon()->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => Env::PASSWORDS['user']]), 200, 'the password is unchanged');
    $r = Env::anon()->post('auth/reset', ['access_token' => 'rec_notarealtoken0000000000', 'password' => 'long-enough-pw-1']);
    T::contains($r->error(), 'expired or was already used', 'the wording for a dead link');
});

t('reset: after 5 attempts from one address the sixth is 429', function () {
    for ($i = 1; $i <= 5; $i++) { T::status(Env::anon()->post('auth/reset', ['access_token' => 'rec_notarealtoken0000000000', 'password' => 'long-enough-pw-1']), 400, "try $i"); }
    T::status(Env::anon()->post('auth/reset', ['access_token' => 'rec_notarealtoken0000000000', 'password' => 'long-enough-pw-1']), 429, 'sixth');
});

t('reset: choosing your own password lifts an administrator-set temporary lock', function () {
    Env::setRow('profiles', ['user_id' => Env::UID['user']], ['must_change_password' => true]);
    Env::anon()->post('auth/forgot', ['email' => Env::email('user')]);
    $token = recovered()[0]['token'];
    T::status(Env::anon()->post('auth/reset', ['access_token' => $token, 'password' => 'chosen-by-me-2']), 200, 'reset');
    $flag = null;
    foreach (Env::state()['tables']['profiles'] ?? [] as $p) { if ($p['user_id'] === Env::UID['user']) { $flag = $p['must_change_password'] ?? false; } }
    T::eq($flag, false, 'the flag is cleared');
    $login = Env::anon()->req('POST', 'auth/login', ['email' => Env::email('user'), 'password' => 'chosen-by-me-2']);
    T::eq($login->json()['must_change_password'], false, 'and sign-in no longer asks again');
});

t('forgot and reset need no session and no CSRF token, but a signed-in browser can still use them', function () {
    $c = Env::as('manager');
    T::status($c->post('auth/forgot', ['email' => Env::email('user')]), 200, 'signed in: fine');
    T::status(Env::anon()->req('POST', 'auth/forgot', ['email' => Env::email('user')], ['X-Requested-With' => 'none']), 403, 'without the custom header: refused like every POST');
});
