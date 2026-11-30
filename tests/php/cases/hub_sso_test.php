<?php
declare(strict_types=1);

// Admin Hub sign-in (SSO) end to end: the real API (php -S) against a fake Hub + Supabase (tests/php/fake_hub.php).
// Each case starts its own API server with its own HUB_* settings; "X-Forwarded-Proto: https" makes the app behave as on the
// real server where the __Host- cookie names matter. Cookies are kept by hand so names and attributes can be asserted.
//
// Covers: legacy default changes nothing (inert) and incomplete settings stay legacy, both / hub modes, the whole redirect + PKCE +
// code flow, every refusal (state, cookie, replay, role, inactive, no access, forged / expired / wrong-audience assertion, Hub down),
// cookie tossing, no open redirect, the 60 second session check with its 30 minute grace, the closed password form with its two
// documented ways back, the CSRF token and creation stamp of a Hub session, the logout address.

const HUB_APP_KEY = 'hub-app-key-for-tests-0123456789abcdef';

final class HubStack
{
    public static string $base = '';
    public static string $stateFile = '';
    public static string $dir = '';
    /** @var array<int,resource> */
    public static array $procs = [];
    private static int $n = 0;

    private static function port(): int
    {
        $s = stream_socket_server('tcp://127.0.0.1:0', $errno, $err);
        $name = stream_socket_get_name($s, false);
        fclose($s);
        return (int) substr((string) strrchr((string) $name, ':'), 1);
    }

    private static function wait(string $base): void
    {
        $u = parse_url($base);
        for ($i = 0; $i < 100; $i++) {
            $c = @fsockopen($u['host'], (int) $u['port'], $e, $m, 0.2);
            if ($c !== false) { fclose($c); return; }
            usleep(100000);
        }
        throw new RuntimeException('server did not start: ' . $base);
    }

    private static function spawn(array $args, array $env, string $label): void
    {
        $proc = proc_open(array_merge([PHP_BINARY], $args), [0 => ['pipe', 'r'], 1 => ['file', self::$dir . "/$label.out", 'a'], 2 => ['file', self::$dir . "/$label.err", 'a']], $pipes, null, $env + getenv());
        if (!is_resource($proc)) { throw new RuntimeException("could not start $label"); }
        self::$procs[] = $proc;
    }

    public static function start(): void
    {
        if (self::$base !== '') { return; }
        self::$dir = Env::$tmp . '/hub';
        mkdir(self::$dir, 0777, true);
        self::$stateFile = self::$dir . '/hub-state.json';
        $port = self::port();
        self::$base = "http://127.0.0.1:$port";
        self::spawn(['-S', "127.0.0.1:$port", __DIR__ . '/../fake_hub.php'], ['HUB_FAKE_STATE' => self::$stateFile], 'hub');
        self::wait(self::$base);
        register_shutdown_function(static function (): void {
            foreach (HubStack::$procs as $p) { @proc_terminate($p); }
        });
    }

    public static function ctl(string $what, array $body = []): array
    {
        $ch = curl_init(self::$base . '/__ctl/' . $what);
        curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_POSTFIELDS => json_encode($body), CURLOPT_HTTPHEADER => ['Content-Type: application/json']]);
        $raw = curl_exec($ch);
        curl_close($ch);
        $j = json_decode((string) $raw, true);
        return is_array($j) ? $j : [];
    }

    public static function reset(): void { self::start(); self::ctl('reset'); }
    public static function set(array $kv): void { self::ctl('set', $kv); }
    public static function person(string $email, array $o = []): array { return self::ctl('add_person', ['email' => $email] + $o); }
    public static function state(): array { return self::ctl('state'); }

    public static function count(string $path): int
    {
        return count(array_filter(self::state()['requests'], static fn (array $r): bool => $r['path'] === $path));
    }

    /** Starts an API server (own sessions folder, own state folder) with these extra HUB_* settings; none = no HUB_* at all. */
    public static function app(array $hub = []): HubApp
    {
        self::start();
        $id = ++self::$n;
        $port = self::port();
        $sessions = self::$dir . "/sessions$id";
        $state = self::$dir . "/state$id";
        mkdir($sessions, 0777, true);
        mkdir($state, 0777, true);
        $cfg = ['SUPABASE_URL' => self::$base, 'SUPABASE_ANON_KEY' => 'test-anon-key', 'SUPABASE_SERVICE_KEY' => 'test-service-key', 'APP_ENV' => 'development'];
        if ($hub !== []) {
            $cfg += ['HUB_URL' => self::$base, 'HUB_PUBLIC_KEY' => self::ctl('public_key')['public'], 'HUB_APP_KEY' => HUB_APP_KEY,
                     'HUB_TEST_INSECURE_HTTP' => '1', 'HUB_STATE_DIR' => $state];
            foreach ($hub as $k => $v) { $cfg[$k] = $v; }
        }
        $cfgFile = self::$dir . "/config$id.php";
        file_put_contents($cfgFile, "<?php\nreturn " . var_export($cfg, true) . ";\n");
        self::spawn(['-S', "127.0.0.1:$port", '-t', Env::$apiDir, '-d', 'display_errors=0', '-d', 'log_errors=1', '-d', 'error_log=' . self::$dir . "/api$id-error.log",
                     '-d', 'session.save_path=' . $sessions], ['ESTIMATOR_CONFIG' => $cfgFile], "api$id");
        $base = "http://127.0.0.1:$port";
        self::wait($base);
        self::set(['app_url' => $base]);          // the Hub redirects to <app>/sso/callback (the address nginx maps in production)
        return new HubApp($base, $sessions);
    }
}

final class HubApp
{
    public function __construct(public string $base, public string $sessions)
    {
    }

    public function browser(bool $https = false): HubBrowser { return new HubBrowser($this->base, $https); }

    /** Pretends the last Hub check of every Hub session was $seconds ago (the app has no test clock). */
    public function ageHubChecks(int $seconds, bool $okToo = true): void
    {
        $then = time() - $seconds;
        foreach (glob($this->sessions . '/sess_*') ?: [] as $f) {
            $text = (string) file_get_contents($f);
            if (!str_contains($text, 'estimator_hub')) { continue; }
            $text = preg_replace('/s:7:"checked";i:\d+;/', 's:7:"checked";i:' . $then . ';', $text);
            if ($okToo) { $text = preg_replace('/s:2:"ok";i:\d+;/', 's:2:"ok";i:' . $then . ';', $text); }
            file_put_contents($f, $text);
        }
    }
}

final class HubBrowser
{
    /** @var array<string,string> */
    public array $cookies = [];
    public ?string $csrf = null;

    public function __construct(public string $base, public bool $https = false)
    {
    }

    /** @return array{status:int,headers:array<string,string>,setcookies:array<int,string>,raw:string,json:mixed} */
    public function req(string $method, string $pathOrUrl, mixed $json = null, array $headers = []): array
    {
        $url = str_starts_with($pathOrUrl, 'http') ? $pathOrUrl : $this->base . $pathOrUrl;
        $h = ['Accept: application/json'];
        if ($this->https) { $h[] = 'X-Forwarded-Proto: https'; }
        if ($this->cookies !== []) { $h[] = 'Cookie: ' . implode('; ', array_map(static fn ($k, $v) => "$k=$v", array_keys($this->cookies), $this->cookies)); }
        if ($method !== 'GET') {
            $h[] = 'X-Requested-With: XMLHttpRequest';
            $h[] = 'Content-Type: application/json';
            if ($this->csrf !== null) { $h[] = 'X-CSRF-Token: ' . $this->csrf; }
        }
        foreach ($headers as $k => $v) { $h[] = "$k: $v"; }
        $resHeaders = [];
        $cookies = [];
        $ch = curl_init($url);
        curl_setopt_array($ch, [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 30, CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_HTTPHEADER => $h, CURLOPT_HEADERFUNCTION => static function ($c, string $line) use (&$resHeaders, &$cookies): int {
                if (str_contains($line, ':')) {
                    [$k, $v] = explode(':', $line, 2);
                    $k = strtolower(trim($k));
                    if ($k === 'set-cookie') { $cookies[] = trim($v); }
                    $resHeaders[$k] = trim($v);
                }
                return strlen($line);
            }]);
        if ($json !== null) { curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($json)); }
        $raw = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        if ($raw === false) { throw new RuntimeException('request failed: ' . curl_error($ch)); }
        curl_close($ch);
        foreach ($cookies as $line) {
            [$name, $rest] = explode('=', $line, 2);
            $value = explode(';', $rest)[0];
            if ($value === '' || $value === 'deleted' || str_contains($line, '1970') || stripos($line, 'max-age=0') !== false) { unset($this->cookies[$name]); }
            else { $this->cookies[$name] = $value; }
        }
        return ['status' => $status, 'headers' => $resHeaders, 'setcookies' => $cookies, 'raw' => (string) $raw, 'json' => json_decode((string) $raw, true)];
    }

    public function get(string $p, array $h = []): array { return $this->req('GET', $p, null, $h); }
    public function post(string $p, mixed $j = null, array $h = []): array { return $this->req('POST', $p, $j ?? [], $h); }

    public function me(): array
    {
        $r = $this->get('/api/auth/me');
        if (is_array($r['json']) && isset($r['json']['csrf_token'])) { $this->csrf = (string) $r['json']['csrf_token']; }
        return $r;
    }
}

function hubWalk(HubApp $app, HubBrowser $b, string $email, ?callable $tamper = null, bool $dropCookie = false): array
{
    HubStack::set(['hub_person' => $email]);
    $login = $b->get('/api/sso/login');
    if ($login['status'] !== 302) { throw new RuntimeException('sso/login: ' . $login['status'] . ' ' . $login['raw']); }
    if ($dropCookie) { $b->cookies = []; }
    $anon = new HubBrowser(HubStack::$base);
    $auth = $anon->get($login['headers']['location']);
    if ($auth['status'] !== 302) { throw new RuntimeException('authorize: ' . $auth['status'] . ' ' . $auth['raw']); }
    $target = $auth['headers']['location'];
    if ($tamper !== null) { $target = $tamper($target); }
    return $b->get($target);
}

function hubCookie(array $r, string $prefix): string
{
    foreach ($r['setcookies'] as $c) { if (str_starts_with($c, $prefix)) { return $c; } }
    return '';
}

function hubSession(HubApp $app, string $email = 'asha@t.in', string $role = 'manager', array $hub = ['HUB_AUTH_MODE' => 'both']): HubBrowser
{
    HubStack::person($email, ['role' => $role]);
    $b = $app->browser();
    $done = hubWalk($app, $b, $email);
    if ($done['status'] !== 302) { throw new RuntimeException('hub sign-in failed: ' . $done['status'] . ' ' . $done['raw']); }
    return $b;
}

// ── 1. inert by default ───────────────────────────────────────────────────────

t('hub: legacy default changes nothing (no sso routes, no "hub" key, old cookie name and password login)', function () {
    HubStack::start();
    HubStack::reset();
    $app = HubStack::app();                       // no HUB_* settings at all
    $b = $app->browser(true);
    T::eq($b->get('/api/sso/login')['status'], 404, 'sso/login is unknown');
    T::eq($b->get('/api/sso/callback?code=x&state=y')['status'], 404, 'sso/callback is unknown');
    $un = $b->get('/api/auth/me');
    T::eq($un['status'], 401, 'signed out');
    T::ok(!array_key_exists('hub', (array) $un['json']), 'a 401 carries no hub key');
    HubStack::person('asha@t.in', ['role' => 'manager', 'password' => 'right-password-1']);
    $ok = $b->post('/api/auth/login', ['email' => 'asha@t.in', 'password' => 'right-password-1']);
    T::eq($ok['status'], 200, 'password login works');
    $line = hubCookie($ok, 'estimator_session=');
    T::ok($line !== '' && stripos($line, 'httponly') !== false && stripos($line, 'samesite=lax') !== false && stripos($line, 'secure') !== false, 'old cookie name and flags: ' . $line);
    T::ok(hubCookie($ok, '__Host-') === '', 'no __Host- cookie in legacy mode');
    $b->csrf = (string) $ok['json']['csrf_token'];
    $out = $b->post('/api/auth/logout');
    T::eq($out['json'], ['ok' => true], 'logout answer unchanged');
    T::eq(HubStack::count('/api/sso/token'), 0, 'the Hub was never called');
});

foreach ([
    'app key missing'  => ['HUB_AUTH_MODE' => 'hub', 'HUB_APP_KEY' => ''],
    'public key missing' => ['HUB_AUTH_MODE' => 'both', 'HUB_PUBLIC_KEY' => ''],
    'unusable key'     => ['HUB_AUTH_MODE' => 'both', 'HUB_PUBLIC_KEY' => 'not-a-key'],
    'typo in the mode' => ['HUB_AUTH_MODE' => 'banana'],
] as $label => $env) {
    t("hub: incomplete or mistyped settings stay legacy ($label)", function () use ($env) {
        HubStack::reset();
        $app = HubStack::app($env);
        $b = $app->browser();
        T::eq($b->get('/api/sso/login')['status'], 404, 'sso/login stays closed');
        HubStack::person('asha@t.in', ['role' => 'manager', 'password' => 'right-password-1']);
        T::eq($b->post('/api/auth/login', ['email' => 'asha@t.in', 'password' => 'right-password-1'])['status'], 200, 'the password login still works');
        T::ok(!array_key_exists('hub', (array) $app->browser()->get('/api/auth/me')['json']), 'no hub key');
    });
}

// ── 2. both ───────────────────────────────────────────────────────────────────

t('hub: both mode announces itself and keeps the password form', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'both']);
    $b = $app->browser();
    $un = $b->get('/api/auth/me');
    T::eq($un['status'], 401, 'signed out');
    T::eq($un['json']['hub'] ?? null, ['mode' => 'both', 'legacy_form' => true], 'hub info on the 401');
    HubStack::person('asha@t.in', ['role' => 'manager', 'password' => 'right-password-1']);
    $ok = $b->post('/api/auth/login', ['email' => 'asha@t.in', 'password' => 'right-password-1']);
    T::eq($ok['status'], 200, 'password login');
    T::eq($b->me()['status'], 200, 'signed in');
    $app->ageHubChecks(3600);
    T::eq($b->me()['status'], 200, 'a password session is not a Hub session');
    T::eq(HubStack::count('/api/sso/check'), 0, 'the Hub is never asked about it');
});

t('hub: login redirects to the Hub with state and PKCE, in a __Host- cookie behind HTTPS', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'both']);
    $b = $app->browser(true);
    $r = $b->get('/api/sso/login');
    T::eq($r['status'], 302, 'redirect');
    $loc = parse_url($r['headers']['location']);
    parse_str((string) $loc['query'], $q);
    T::eq($loc['scheme'] . '://' . $loc['host'] . ':' . $loc['port'] . $loc['path'], HubStack::$base . '/sso/authorize', 'the Hub authorize page');
    T::eq($q['app'] ?? null, 'estimator', 'app slug');
    T::eq($q['code_challenge_method'] ?? null, 'S256', 'S256');
    T::ok(strlen((string) ($q['state'] ?? '')) >= 16 && strlen((string) ($q['code_challenge'] ?? '')) === 43, 'state and challenge');
    T::eq(array_keys($q), ['app', 'state', 'code_challenge', 'code_challenge_method'], 'no redirect parameter exists');
    T::eq($r['headers']['referrer-policy'] ?? '', 'no-referrer', 'no referrer');
    $line = hubCookie($r, '__Host-estimator_sso=');
    T::ok($line !== '', 'the sign-in cookie is __Host- prefixed: ' . implode(' | ', $r['setcookies']));
    $l = strtolower($line);
    T::ok(str_contains($l, 'httponly') && str_contains($l, 'secure') && str_contains($l, 'samesite=lax') && str_contains($l, 'path=/') && !str_contains($l, 'domain'), 'cookie flags: ' . $line);
    T::eq(HubStack::count('/api/sso/token'), 0, 'nothing redeemed yet');
});

// ── 3. the whole flow ─────────────────────────────────────────────────────────

foreach (['both', 'hub'] as $mode) {
    t("hub: full sign-in opens a session with the person's own tokens ($mode)", function () use ($mode) {
        HubStack::reset();
        $app = HubStack::app(['HUB_AUTH_MODE' => $mode]);
        $person = HubStack::person('asha@t.in', ['role' => 'manager']);
        $b = $app->browser(true);
        $done = hubWalk($app, $b, 'asha@t.in');
        T::eq($done['status'], 302, 'callback redirects: ' . $done['raw']);
        T::eq($done['headers']['location'] ?? '', '/', 'to a fixed place');
        T::eq($done['headers']['referrer-policy'] ?? '', 'no-referrer', 'no referrer');
        $names = array_map(static fn (string $c): string => explode('=', $c, 2)[0], $done['setcookies']);
        T::ok(in_array('__Host-estimator_session', $names, true) && !in_array('estimator_session', $names, true), 'session cookie is __Host-: ' . implode(',', $names));
        $l = strtolower(hubCookie($done, '__Host-estimator_session='));
        T::ok(str_contains($l, 'secure') && str_contains($l, 'httponly') && !str_contains($l, 'domain') && str_contains($l, 'path=/'), 'session cookie flags: ' . $l);
        T::ok(!str_contains($done['raw'] . implode(' ', $done['setcookies']), 'refresh-') && !str_contains($done['raw'] . implode(' ', $done['setcookies']), 'eyJ'), 'no token reaches the browser');
        T::ok(!isset($b->cookies['__Host-estimator_sso']), 'the one-time cookie is gone');
        $me = $b->me();
        T::eq($me['status'], 200, 'signed in');
        T::eq($me['json']['role'] ?? null, 'manager', 'role');
        T::ok(is_string($me['json']['csrf_token'] ?? null) && strlen($me['json']['csrf_token']) >= 32, 'a CSRF token was issued');
        // the CSRF gate holds on a Hub session: a write without the token is refused, with it passes
        $noToken = $b->csrf; $b->csrf = null;
        T::eq($b->post('/api/auth/logout')['status'], 403, 'a write without the CSRF token is refused');
        $b->csrf = $noToken;
        $redeem = null;
        foreach (HubStack::state()['requests'] as $r) { if ($r['path'] === '/api/sso/token') { $redeem = $r; } }
        T::ok($redeem !== null && $redeem['hub_app'] === 'estimator' && $redeem['hub_key'] === HUB_APP_KEY, 'redeemed server to server with this app\'s key');
        T::eq(array_keys($redeem['body']), ['code', 'code_verifier', 'nonce'], 'redeem body');
        $apps = null;
        foreach (HubStack::state()['requests'] as $r) { if ($r['path'] === '/rest/v1/rpc/my_apps') { $apps = $r; } }
        T::ok($apps !== null && str_starts_with((string) $apps['auth'], 'Bearer eyJ') && $apps['profile'] === 'hub' && $apps['apikey'] === 'test-anon-key', 'access decided with the person\'s own JWT');
        $rows = array_values(array_filter(HubStack::state()['audit'], static fn ($r) => ($r['action'] ?? '') === 'login'));
        T::ok($rows !== [] && ($rows[0]['detail']['via'] ?? null) === 'hub', 'sign-in is in the audit trail, marked as a Hub sign-in');
        $out = $b->post('/api/auth/logout');
        T::eq($out['status'], 200, 'logout');
        T::eq($b->me()['status'], 401, 'signed out afterwards');
    });
}

t('hub: the same callback cannot be used twice', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'both']);
    HubStack::person('asha@t.in', ['role' => 'manager']);
    $b = $app->browser();
    HubStack::set(['hub_person' => 'asha@t.in']);
    $login = $b->get('/api/sso/login');
    $cookiesBefore = $b->cookies;
    $callback = (new HubBrowser(HubStack::$base))->get($login['headers']['location'])['headers']['location'];
    T::eq($b->get($callback)['status'], 302, 'first use');
    $replay = $app->browser();
    $replay->cookies = $cookiesBefore;
    $r = $replay->get($callback);
    T::eq($r['status'], 403, 'a replay with a copied cookie is refused by the Hub');
    T::eq($replay->me()['status'], 401, 'no session');
});

// ── 4. refusals ───────────────────────────────────────────────────────────────

t('hub: the state must match the cookie, and a missing cookie is refused', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'both']);
    HubStack::person('asha@t.in', ['role' => 'manager']);
    $b = $app->browser();
    $r = hubWalk($app, $b, 'asha@t.in', static fn (string $u): string => (string) preg_replace('/state=[^&]+/', 'state=AAAAAAAAAAAAAAAAAAAAAAAA', $u));
    T::eq($r['status'], 400, 'wrong state');
    T::eq($b->me()['status'], 401, 'no session');
    $r2 = hubWalk($app, $app->browser(), 'asha@t.in', null, true);
    T::eq($r2['status'], 400, 'no cookie');
    T::eq(HubStack::count('/api/sso/token'), 0, 'refused before the Hub was asked');
});

t('hub: a cookie planted by a sibling subdomain (plain name) is not used (cookie tossing)', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'both']);
    HubStack::person('asha@t.in', ['role' => 'manager']);
    $b = $app->browser(true);
    HubStack::set(['hub_person' => 'asha@t.in']);
    $login = $b->get('/api/sso/login');
    $real = $b->cookies['__Host-estimator_sso'];
    unset($b->cookies['__Host-estimator_sso']);
    $b->cookies['estimator_sso'] = $real;
    $callback = (new HubBrowser(HubStack::$base))->get($login['headers']['location'])['headers']['location'];
    T::eq($b->get($callback)['status'], 400, 'refused');
    T::eq(HubStack::count('/api/sso/token'), 0, 'the Hub was not asked');
});

t('hub: no open redirect whatever the query says', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'both']);
    HubStack::person('asha@t.in', ['role' => 'manager']);
    $r = hubWalk($app, $app->browser(), 'asha@t.in', static fn (string $u): string => $u . '&next=https://evil.example/&redirect_uri=https://evil.example/');
    T::eq([$r['status'], $r['headers']['location'] ?? ''], [302, '/'], 'always back to the app');
});

t('hub: an unknown Hub role, an inactive person and a missing profile are refused in plain words', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'both']);
    HubStack::person('x@t.in', ['role' => 'manager', 'hub_role' => 'superadmin']);
    $b = $app->browser();
    $r = hubWalk($app, $b, 'x@t.in');
    T::ok($r['status'] === 403 && str_contains($r['raw'], 'not one this app knows') && $b->me()['status'] === 401, 'unknown role: ' . $r['status']);
    HubStack::person('off@t.in', ['role' => 'user', 'active' => false]);
    $b2 = $app->browser();
    $r2 = hubWalk($app, $b2, 'off@t.in');
    T::ok($r2['status'] === 403 && str_contains($r2['raw'], 'no longer active') && $b2->me()['status'] === 401, 'inactive');
    HubStack::person('ghost@t.in', ['role' => 'user', 'no_profile' => true]);
    $b3 = $app->browser();
    $r3 = hubWalk($app, $b3, 'ghost@t.in');
    T::ok($r3['status'] === 403 && str_contains($r3['raw'], 'profile') && $b3->me()['status'] === 401, 'no profile');
});

t('hub: a Hub role that differs from the profile role, or no access in the Hub list, is refused', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'both']);
    HubStack::person('a@t.in', ['role' => 'user', 'hub_role' => 'manager']);       // Hub says manager, the estimator row says user
    $b = $app->browser();
    $r = hubWalk($app, $b, 'a@t.in');
    T::ok($r['status'] === 403 && str_contains($r['raw'], 'still being applied') && $b->me()['status'] === 401, 'role drift');
    HubStack::person('n@t.in', ['role' => 'manager', 'my_apps' => null]);
    $b2 = $app->browser();
    $r2 = hubWalk($app, $b2, 'n@t.in');
    T::ok($r2['status'] === 403 && str_contains($r2['raw'], 'do not have access') && $b2->me()['status'] === 401, 'no access');
    HubStack::person('d@t.in', ['role' => 'manager', 'my_apps' => 'user']);       // the person's own JWT sees another role
    T::eq(hubWalk($app, $app->browser(), 'd@t.in')['status'], 403, 'access list disagrees with the assertion');
});

$badAssertions = [
    'wrong audience'            => ['claim_overrides' => ['aud' => 'sales']],
    'wrong issuer'              => ['claim_overrides' => ['iss' => 'evil']],
    'expired'                   => ['claim_overrides' => ['iat' => 1000000000, 'exp' => 1000000300]],
    'lifetime too long'         => ['claim_overrides' => ['exp' => time() + 3600]],
    'wrong nonce'               => ['claim_overrides' => ['nonce' => str_repeat('B', 32)]],
    'no nonce'                  => ['claim_overrides' => ['nonce' => null]],
    'no jti'                    => ['claim_overrides' => ['jti' => null]],
    'signed by an attacker key' => ['sign_with' => 'other'],
    'alg none'                  => ['sign_alg' => 'none'],
    'alg HS256'                 => ['sign_alg' => 'HS256'],
    'no tokens handed over'     => ['drop_tokens' => true],
    'token of another person'   => ['token_sub_override' => '99999999-9999-4999-8999-999999999999'],
];
foreach ($badAssertions as $label => $set) {
    t("hub: a bad assertion never opens a session ($label)", function () use ($set, $label) {
        HubStack::reset();
        $app = HubStack::app(['HUB_AUTH_MODE' => 'both']);
        HubStack::person('asha@t.in', ['role' => 'manager']);
        HubStack::set($set);
        $b = $app->browser();
        $r = hubWalk($app, $b, 'asha@t.in');
        T::ok(in_array($r['status'], [400, 403, 502], true), "$label: refused ({$r['status']})");
        T::ok(str_contains((string) ($r['headers']['content-type'] ?? ''), 'text/html'), 'a plain page, not JSON');
        T::eq($b->me()['status'], 401, "$label: no session");
    });
}

t('hub: the same assertion id cannot be used twice', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'both']);
    HubStack::person('asha@t.in', ['role' => 'manager']);
    HubStack::set(['fixed_jti' => 'fixed-jti-0123456789']);
    T::eq(hubWalk($app, $app->browser(), 'asha@t.in')['status'], 302, 'first');
    $b = $app->browser();
    T::eq(hubWalk($app, $b, 'asha@t.in')['status'], 403, 'second is refused');
    T::eq($b->me()['status'], 401, 'no session');
});

t('hub: a Hub that is down gives a plain message; a wrong app key opens nothing', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'both']);
    HubStack::person('asha@t.in', ['role' => 'manager']);
    HubStack::set(['token_status_code' => 503]);
    $b = $app->browser();
    $r = hubWalk($app, $b, 'asha@t.in');
    T::ok($r['status'] === 503 && str_contains($r['raw'], 'could not be reached') && $b->me()['status'] === 401, 'Hub down');
    HubStack::set(['token_status_code' => 200]);
    $app2 = HubStack::app(['HUB_AUTH_MODE' => 'both', 'HUB_APP_KEY' => 'some-other-key-0123456789abcdef']);
    $b2 = $app2->browser();
    T::ok(hubWalk($app2, $b2, 'asha@t.in')['status'] === 403 && $b2->me()['status'] === 401, 'wrong app key');
});

// ── 5. role map ───────────────────────────────────────────────────────────────

t('hub: the role map in config is used; a broken one refuses everyone', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'both', 'HUB_ROLE_MAP' => '{"editor":"user","admin":"admin"}']);
    HubStack::person('asha@t.in', ['role' => 'user', 'hub_role' => 'editor']);
    $b = $app->browser();
    T::eq(hubWalk($app, $b, 'asha@t.in')['status'], 302, 'mapped role signs in');
    T::eq($b->me()['json']['role'] ?? null, 'user', 'with the mapped role');
    HubStack::person('bina@t.in', ['role' => 'manager']);
    T::eq(hubWalk($app, $app->browser(), 'bina@t.in')['status'], 403, 'a Hub role the table does not list is refused');
    foreach (['not json', '{"manager":"owner"}', '[]'] as $bad) {
        $a = HubStack::app(['HUB_AUTH_MODE' => 'both', 'HUB_ROLE_MAP' => $bad]);
        $bb = $a->browser();
        T::ok(hubWalk($a, $bb, 'bina@t.in')['status'] === 403 && $bb->me()['status'] === 401, "broken map $bad refuses everyone");
    }
});

// ── 6. hub mode: the password form is closed, with two documented ways back ──

t('hub: hub mode closes the password form on the server too', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'hub']);
    HubStack::person('asha@t.in', ['role' => 'manager', 'password' => 'right-password-1']);
    $b = $app->browser();
    T::eq($b->get('/api/auth/me')['json']['hub'] ?? null, ['mode' => 'hub', 'legacy_form' => false], 'form closed');
    T::eq($b->post('/api/auth/login', ['email' => 'asha@t.in', 'password' => 'right-password-1'])['status'], 403, 'login refused');
    T::eq($b->post('/api/auth/forgot', ['email' => 'asha@t.in'])['status'], 403, 'forgot refused');
    T::eq(HubStack::count('/auth/v1/token'), 0, 'Supabase was never asked for a password sign-in');
});

t('hub: break-glass reopens the password form', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'hub', 'HUB_BREAK_GLASS' => '1']);
    HubStack::person('asha@t.in', ['role' => 'manager', 'password' => 'right-password-1']);
    $b = $app->browser();
    T::eq($b->get('/api/auth/me')['json']['hub']['legacy_form'] ?? null, true, 'announced');
    T::eq($b->post('/api/auth/login', ['email' => 'asha@t.in', 'password' => 'right-password-1'])['status'], 200, 'works');
});

t('hub: the fallback form opens only while the Hub is down, and only when configured', function () {
    HubStack::reset();
    HubStack::person('asha@t.in', ['role' => 'manager', 'password' => 'right-password-1']);
    $up = HubStack::app(['HUB_AUTH_MODE' => 'hub', 'HUB_FALLBACK_LOGIN_ALLOWED' => '1']);
    T::eq($up->browser()->get('/api/auth/me')['json']['hub']['legacy_form'] ?? null, false, 'Hub up: closed');
    T::eq($up->browser()->post('/api/auth/login', ['email' => 'asha@t.in', 'password' => 'right-password-1'])['status'], 403, 'login refused while the Hub is up');
    HubStack::set(['health_status' => 503]);
    $down = HubStack::app(['HUB_AUTH_MODE' => 'hub', 'HUB_FALLBACK_LOGIN_ALLOWED' => '1']);      // fresh state folder: no remembered probe
    T::eq($down->browser()->get('/api/auth/me')['json']['hub']['legacy_form'] ?? null, true, 'Hub down: open');
    T::eq($down->browser()->post('/api/auth/login', ['email' => 'asha@t.in', 'password' => 'right-password-1'])['status'], 200, 'login works while the Hub is down');
    $notSet = HubStack::app(['HUB_AUTH_MODE' => 'hub']);
    T::eq($notSet->browser()->get('/api/auth/me')['json']['hub']['legacy_form'] ?? null, false, 'fallback not configured: closed even though the Hub is down');
});

// ── 7. the Hub is asked every 60 seconds ──────────────────────────────────────

t('hub: no check within a minute, then one per minute', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'both']);
    $b = hubSession($app);
    for ($i = 0; $i < 3; $i++) { T::eq($b->me()['status'], 200, 'signed in'); }
    T::eq(HubStack::count('/api/sso/check'), 0, 'no check yet');
    $app->ageHubChecks(61);
    T::eq($b->me()['status'], 200, 'still ok');
    T::eq($b->me()['status'], 200, 'and again');
    T::eq(HubStack::count('/api/sso/check'), 1, 'one check');
    $check = null;
    foreach (HubStack::state()['requests'] as $r) { if ($r['path'] === '/api/sso/check') { $check = $r; } }
    T::ok($check['hub_key'] === HUB_APP_KEY && array_keys($check['body']) === ['sid'], 'sent with the app key and only the sid');
});

foreach (['revoked', 'inactive', 'no_access', 'unknown'] as $status) {
    t("hub: a session the Hub no longer stands behind ends ($status)", function () use ($status) {
        HubStack::reset();
        $app = HubStack::app(['HUB_AUTH_MODE' => 'both']);
        $b = hubSession($app);
        HubStack::set(['default_status' => $status]);
        $app->ageHubChecks(61);
        $r = $b->me();
        T::eq($r['status'], 401, 'ended');
        T::eq($r['json']['error'] ?? '', 'Your session has ended. Please sign in again.', 'with the usual sentence');
        T::eq($b->me()['status'], 401, 'and it stays ended');
        T::ok(HubStack::count('/auth/v1/logout') >= 1, 'the Supabase session is revoked too');
    });
}

t('hub: a silent Hub is tolerated for thirty minutes, then the session ends', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'both']);
    $b = hubSession($app);
    HubStack::set(['check_status_code' => 503]);
    $app->ageHubChecks(120);
    T::eq($b->me()['status'], 200, 'inside the grace');
    T::eq($b->me()['status'], 200, 'still');
    T::eq(HubStack::count('/api/sso/check'), 1, 'not asked on every request');
    $app->ageHubChecks(31 * 60);
    T::eq($b->me()['status'], 401, 'past the grace');
});

t('hub: a wrong app key at check time is not a free pass forever', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'both']);
    $b = hubSession($app);
    HubStack::set(['check_status_code' => 401]);
    $app->ageHubChecks(31 * 60);
    T::eq($b->me()['status'], 401, 'ended');
});

// ── 8. sign out ───────────────────────────────────────────────────────────────

t('hub: sign out names the Hub logout page only on the Hub host', function () {
    HubStack::reset();
    $app = HubStack::app(['HUB_AUTH_MODE' => 'both', 'HUB_LOGOUT_URL' => HubStack::$base . '/sso/logout']);
    $b = hubSession($app);
    $b->me();
    $out = $b->post('/api/auth/logout');
    T::eq($out['json']['hub']['logout_url'] ?? null, HubStack::$base . '/sso/logout', 'named');
    $evil = HubStack::app(['HUB_AUTH_MODE' => 'both', 'HUB_LOGOUT_URL' => 'https://evil.example/sso/logout']);
    T::ok(!array_key_exists('logout_url', (array) ($evil->browser()->get('/api/auth/me')['json']['hub'] ?? [])), 'a URL on another host is ignored');
});

// ── 9. the front end ──────────────────────────────────────────────────────────

t('hub: the sign-in screen carries the hidden Hub button and the store remembers the server\'s hub info', function () {
    $session = (string) file_get_contents(dirname(__DIR__, 3) . '/js/session.js');
    $store = (string) file_get_contents(dirname(__DIR__, 3) . '/js/store.js');
    T::contains($session, 'id="sl-hub" class="o_auth_hub" hidden', 'hidden until the server asks');
    T::contains($session, 'href="api/sso/login"', 'the link starts the flow');
    T::contains($store, 'noteHub(e.body)', 'a 401 body is read');
});
