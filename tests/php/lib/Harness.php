<?php
declare(strict_types=1);

/**
 * The whole test toolkit in one file: a tiny assert harness, the two local servers (the API under
 * test and the fake Supabase), and an HTTP client with a cookie jar. No composer, no PHPUnit.
 * Only 127.0.0.1 is ever contacted.
 */

final class T
{
    public static int $asserts = 0;
    public static int $tests = 0;
    /** @var array<int,string> */
    public static array $failures = [];
    public static string $current = '';
    public static ?string $only = null;
    public static string $file = '';

    public static function run(string $name, callable $fn): void
    {
        if (self::$only !== null && stripos(self::$file . ' ' . $name, self::$only) === false) {
            return;
        }
        self::$tests++;
        self::$current = $name;
        $before = count(self::$failures);
        try {
            if (Env::$apiBase !== '' && !str_contains(self::$file, 'unit_')) { Env::reset(); }       // every test starts from the same fixtures and an empty log
            $fn();
        } catch (Throwable $e) {
            self::fail('threw ' . $e::class . ': ' . $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine());
        }
        echo count(self::$failures) === $before ? '.' : 'F';
    }

    public static function fail(string $why): void
    {
        self::$failures[] = '[' . basename(self::$file) . '] ' . self::$current . ': ' . $why;
    }

    public static function ok(bool $cond, string $msg): void
    {
        self::$asserts++;
        if (!$cond) { self::fail($msg); }
    }

    public static function eq(mixed $got, mixed $want, string $msg): void
    {
        self::$asserts++;
        if ($got !== $want) {
            self::fail($msg . ' (got ' . self::show($got) . ', wanted ' . self::show($want) . ')');
        }
    }

    public static function show(mixed $v): string
    {
        $t = is_string($v) ? '"' . $v . '"' : json_encode($v);
        return strlen((string) $t) > 160 ? substr((string) $t, 0, 160) . '...' : (string) $t;
    }

    public static function status(Res $r, int $want, string $msg): void
    {
        self::$asserts++;
        if ($r->status !== $want) {
            self::fail($msg . ' (HTTP ' . $r->status . ', wanted ' . $want . '; body ' . substr($r->raw, 0, 200) . ')');
        }
    }

    public static function contains(string $hay, string $needle, string $msg): void
    {
        self::ok(str_contains($hay, $needle), $msg . ' (missing "' . $needle . '")');
    }

    public static function lacks(string $hay, string $needle, string $msg): void
    {
        self::ok(!str_contains($hay, $needle), $msg . ' (found "' . $needle . '")');
    }
}

function t(string $name, callable $fn): void { T::run($name, $fn); }

const COST_WORDS = ['cost', 'costs', 'cost_total', 'unit_cost', 'unit_cost_override', 'rate_override', 'rate_source', 'markup_pct', 'markup_applied', 'default_markup_pct',
                    'avg_markup_pct', 'cost_updated_at', 'margin', 'margin_pct'];

/** Every object key in a decoded JSON answer, any depth. */
function allKeys(mixed $v, array &$out = []): array
{
    if (is_array($v)) {
        foreach ($v as $k => $x) { if (is_string($k)) { $out[$k] = true; } allKeys($x, $out); }
    }
    return array_keys($out);
}

function costKeysIn(string $raw): array
{
    return array_values(array_intersect(allKeys(json_decode($raw, true)), COST_WORDS));
}

/** The last rpc call the API made to the fake, by function name: its JSON body. */
function lastRpc(string $fn): ?array
{
    $found = null;
    foreach (Env::dataLog() as $e) { if ($e['p'] === '/rest/v1/rpc/' . $fn) { $found = $e['body']; } }
    return $found;
}

function rpcCalls(string $fn): int
{
    return count(array_filter(Env::dataLog(), static fn ($e) => $e['p'] === '/rest/v1/rpc/' . $fn));
}

/** True when $fn throws InvalidArgumentException. */
function rejects(callable $fn): bool
{
    try { $fn(); } catch (InvalidArgumentException) { return true; }
    return false;
}

function accepts(callable $fn, mixed $want, string $msg): void
{
    try { T::eq($fn(), $want, $msg); } catch (InvalidArgumentException $e) { T::fail($msg . ' was refused: ' . $e->getMessage()); }
}


/** One HTTP answer. */
final class Res
{
    /** @param array<string,string> $headers lower-cased names; @param array<int,string> $cookies raw Set-Cookie lines */
    public function __construct(public int $status, public array $headers, public string $raw, public array $cookies = [])
    {
    }

    public function json(): mixed
    {
        return json_decode($this->raw, true);
    }

    public function error(): string
    {
        $j = $this->json();
        return is_array($j) ? (string) ($j['error'] ?? '') : '';
    }
}

/** A browser stand-in: keeps the session cookie and the CSRF token like the real front end will. */
final class Client
{
    public string $cookie = '';
    public ?string $csrf = null;
    public ?int $company = null;       // sent as X-Estimator-Company when set
    public bool $sendCsrf = true;
    public bool $sendXrw = true;        // X-Requested-With: XMLHttpRequest, as the front end's Store always sends
    /** @var array<string,string> */
    public array $extra = [];

    public function __construct(public string $base)
    {
    }

    /** @param array<string,string> $headers */
    public function req(string $method, string $path, mixed $json = null, array $headers = [], ?array $multipart = null, ?string $rawBody = null): Res
    {
        $ch = curl_init();
        $h = ['Accept: application/json'];
        $resHeaders = [];
        $cookies = [];
        if ($this->cookie !== '') { $h[] = 'Cookie: ' . $this->cookie; }
        if ($this->sendXrw && !in_array($method, ['GET', 'HEAD'], true)) { $h[] = 'X-Requested-With: XMLHttpRequest'; }
        if ($this->csrf !== null && $this->sendCsrf && !in_array($method, ['GET', 'HEAD'], true)) { $h[] = 'X-CSRF-Token: ' . $this->csrf; }
        if ($this->company !== null) { $h[] = 'X-Estimator-Company: ' . $this->company; }
        foreach ($this->extra + $headers as $k => $v) { $h[] = $k . ': ' . $v; }
        $opt = [CURLOPT_URL => $this->base . '/api/' . ltrim($path, '/'), CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 30, CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_HEADERFUNCTION => static function ($c, string $line) use (&$resHeaders, &$cookies): int {
                    if (str_contains($line, ':')) {
                        [$k, $v] = explode(':', $line, 2);
                        $k = strtolower(trim($k));
                        if ($k === 'set-cookie') { $cookies[] = trim($v); }
                        $resHeaders[$k] = trim($v);
                    }
                    return strlen($line);
                }];
        if ($multipart !== null) {
            $opt[CURLOPT_POSTFIELDS] = $multipart;
        } elseif ($rawBody !== null) {
            $opt[CURLOPT_POSTFIELDS] = $rawBody;
        } elseif ($json !== null) {
            $h[] = 'Content-Type: application/json';
            $opt[CURLOPT_POSTFIELDS] = json_encode($json);
        }
        $opt[CURLOPT_HTTPHEADER] = $h;
        curl_setopt_array($ch, $opt);
        $raw = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        if ($raw === false) { throw new RuntimeException('request failed: ' . curl_error($ch)); }
        curl_close($ch);
        foreach ($cookies as $c) {
            if (str_starts_with($c, 'estimator_session=')) {
                $val = explode(';', $c)[0];
                $this->cookie = $val === 'estimator_session=deleted' || str_contains($c, 'Max-Age=0') || str_contains($c, '1970') ? '' : $val;
            }
        }
        $res = new Res($status, $resHeaders, (string) $raw, $cookies);
        if ($path === 'companies/switch' && $status === 200) { $j = $res->json(); $this->company = is_array($j) && is_int($j['active'] ?? null) ? $j['active'] : $this->company; }      // like the Store: it names the company it now shows
        Env::capture($method, $path, $res);
        return $res;
    }

    public function get(string $p, array $h = []): Res { return $this->req('GET', $p, null, $h); }
    public function post(string $p, mixed $j = null, array $h = []): Res { return $this->req('POST', $p, $j ?? [], $h); }
    public function put(string $p, mixed $j = null, array $h = []): Res { return $this->req('PUT', $p, $j ?? [], $h); }
    public function patch(string $p, mixed $j = null, array $h = []): Res { return $this->req('PATCH', $p, $j ?? [], $h); }
    public function delete(string $p, mixed $j = null, array $h = []): Res { return $this->req('DELETE', $p, $j, $h); }

    /** Signs in; keeps the cookie and the CSRF token. */
    public function login(string $email, string $password): Res
    {
        $r = $this->post('auth/login', ['email' => $email, 'password' => $password]);
        $j = $r->json();
        $this->csrf = is_array($j) ? ($j['csrf_token'] ?? null) : null;
        $this->company = is_array($j) && is_int($j['active_company_id'] ?? null) ? $j['active_company_id'] : null;      // the Store sends X-Estimator-Company on every call
        return $r;
    }

    /** A file upload as the browser sends it (multipart/form-data). */
    public function upload(string $path, string $bytes, string $name, string $mime, array $fields = []): Res
    {
        $tmp = Env::$tmp . '/up-' . bin2hex(random_bytes(4));
        file_put_contents($tmp, $bytes);
        try {
            return $this->req('POST', $path, null, [], $fields + ['file' => new CURLFile($tmp, $mime, $name)]);
        } finally {
            @unlink($tmp);
        }
    }
}

/** The two servers, the fixtures, and a record of every answer for the "no key anywhere" scan. */
final class Env
{
    public static string $tmp = '';
    public static string $apiDir = '';
    public static string $fakeBase = '';
    public static string $apiBase = '';
    /** @var array<string,resource> */
    private static array $procs = [];
    /** @var array<string,string> */
    private static array $apiExtra = [];
    /** @var array<string,int> */
    public static array $pids = [];
    /** @var array<int,string> every response (status, headers, body) of the run, for the secret scan */
    public static array $captured = [];

    public const PASSWORDS = ['admin' => 'pw-admin-1234', 'manager' => 'pw-manager-1234', 'user' => 'pw-user-1234', 'user2' => 'pw-user2-1234',
                              'outsider' => 'pw-outsider-1234', 'inactive' => 'pw-inactive-1234', 'nocompany' => 'pw-nocompany-1234'];
    public const UID = ['admin' => '11111111-1111-4111-8111-111111111111', 'manager' => '22222222-2222-4222-8222-222222222222',
                        'user' => '33333333-3333-4333-8333-333333333333', 'user2' => '44444444-4444-4444-8444-444444444444',
                        'outsider' => '55555555-5555-4555-8555-555555555555', 'inactive' => '66666666-6666-4666-8666-666666666666',
                        'nocompany' => '77777777-7777-4777-8777-777777777777'];

    public static function email(string $who): string { return $who . '@test.local'; }

    private static function freePort(): int
    {
        $s = stream_socket_server('tcp://127.0.0.1:0', $errno, $err);
        if ($s === false) { throw new RuntimeException('no free port'); }
        $name = stream_socket_get_name($s, false);
        fclose($s);
        return (int) substr((string) strrchr((string) $name, ':'), 1);
    }

    /** @param array<string,string> $env */
    private static function spawn(string $label, array $args, array $env): void
    {
        $cmd = array_merge([PHP_BINARY], $args);
        $proc = proc_open($cmd, [0 => ['pipe', 'r'], 1 => ['file', self::$tmp . "/$label.out", 'a'], 2 => ['file', self::$tmp . "/$label.err", 'a']], $pipes, null, $env + getenv());
        if (!is_resource($proc)) { throw new RuntimeException("could not start $label"); }
        self::$procs[$label] = $proc;
        self::$pids[$label] = (int) (proc_get_status($proc)['pid'] ?? 0);
    }

    private static function waitFor(string $base): void
    {
        $u = parse_url($base);
        for ($i = 0; $i < 100; $i++) {
            $c = @fsockopen($u['host'], (int) $u['port'], $e, $m, 0.2);
            if ($c !== false) { fclose($c); return; }
            usleep(100000);
        }
        throw new RuntimeException('server did not start: ' . $base);
    }

    public static function start(string $apiDir, string $mode = 'development'): void
    {
        self::$tmp = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'est-api-test-' . getmypid() . '-' . bin2hex(random_bytes(3));
        mkdir(self::$tmp . '/sessions', 0777, true);
        self::$apiDir = $apiDir;
        $fakePort = self::freePort();
        $apiPort = self::freePort();
        self::$fakeBase = "http://127.0.0.1:$fakePort";
        self::$apiBase = "http://127.0.0.1:$apiPort";
        self::writeConfig($mode);
        self::spawn('fake', ['-S', "127.0.0.1:$fakePort", __DIR__ . '/../fake_supabase.php'], ['FAKE_STATE_FILE' => self::$tmp . '/fake-state.json']);
        self::spawn('api', ['-S', "127.0.0.1:$apiPort", '-t', $apiDir,
            '-d', 'display_errors=0', '-d', 'log_errors=1', '-d', 'error_log=' . self::$tmp . '/api-error.log',
            '-d', 'session.save_path=' . self::$tmp . '/sessions', '-d', 'upload_max_filesize=6M', '-d', 'post_max_size=7M',
            '-d', 'memory_limit=256M'], ['ESTIMATOR_CONFIG' => self::$tmp . '/estimator-config.php']);
        self::waitFor(self::$fakeBase);
        self::waitFor(self::$apiBase);
    }

    /** A second API server over the same fake, with another APP_ENV (the Secure-cookie rule differs). Returns its base URL. */
    public static function extraApi(string $mode): string
    {
        $label = 'api-' . $mode;
        if (isset(self::$procs[$label])) { return self::$apiExtra[$mode]; }
        $port = self::freePort();
        $cfg = self::$tmp . "/estimator-config-$mode.php";
        file_put_contents($cfg, "<?php
return [
 'SUPABASE_URL' => '" . self::$fakeBase . "',
 'SUPABASE_ANON_KEY' => 'test-anon-key',
 'SUPABASE_SERVICE_KEY' => 'test-service-key',
"
            . ($mode === 'unset' ? '' : " 'APP_ENV' => '$mode',
") . "];
");
        self::spawn($label, ['-S', "127.0.0.1:$port", '-t', self::$apiDir, '-d', 'display_errors=0', '-d', 'log_errors=1',
            '-d', 'error_log=' . self::$tmp . '/api-error.log', '-d', 'session.save_path=' . self::$tmp . '/sessions'], ['ESTIMATOR_CONFIG' => $cfg]);
        self::$apiExtra[$mode] = "http://127.0.0.1:$port";
        self::waitFor(self::$apiExtra[$mode]);
        return self::$apiExtra[$mode];
    }

    /** An extra API server with more config keys (PAGE_SIZE, ALLOWED_ORIGINS, SESSION_IDLE_MINUTES ...). Returns its base URL. */
    public static function apiWith(string $label, array $extra): string
    {
        if (isset(self::$apiExtra[$label])) { return self::$apiExtra[$label]; }
        $port = self::freePort();
        $cfg = self::$tmp . "/estimator-config-$label.php";
        file_put_contents($cfg, "<?php
return " . var_export(['SUPABASE_URL' => self::$fakeBase, 'SUPABASE_ANON_KEY' => 'test-anon-key', 'SUPABASE_SERVICE_KEY' => 'test-service-key', 'APP_ENV' => 'development'] + $extra, true) . ";
");
        self::spawn("api-$label", ['-S', "127.0.0.1:$port", '-t', self::$apiDir, '-d', 'display_errors=0', '-d', 'log_errors=1',
            '-d', 'error_log=' . self::$tmp . '/api-error.log', '-d', 'session.save_path=' . self::$tmp . '/sessions'], ['ESTIMATOR_CONFIG' => $cfg]);
        self::$apiExtra[$label] = "http://127.0.0.1:$port";
        self::waitFor(self::$apiExtra[$label]);
        return self::$apiExtra[$label];
    }

    /** A third API whose Supabase is unreachable (a closed port) or whose config has no keys. Returns its base URL. */
    public static function brokenApi(string $kind): string
    {
        $port = self::freePort();
        $cfg = self::$tmp . "/estimator-config-$kind.php";
        $url = $kind === 'dead' ? 'http://127.0.0.1:' . self::freePort() : self::$fakeBase;
        file_put_contents($cfg, $kind === 'empty' ? "<?php
return [];
"
            : "<?php
return [
 'SUPABASE_URL' => '$url',
 'SUPABASE_ANON_KEY' => 'test-anon-key',
 'SUPABASE_SERVICE_KEY' => 'test-service-key',
 'APP_ENV' => 'production',
];
");
        self::spawn("api-$kind", ['-S', "127.0.0.1:$port", '-t', self::$apiDir, '-d', 'display_errors=0', '-d', 'log_errors=1',
            '-d', 'error_log=' . self::$tmp . '/api-error.log', '-d', 'session.save_path=' . self::$tmp . '/sessions'], ['ESTIMATOR_CONFIG' => $cfg]);
        self::waitFor("http://127.0.0.1:$port");
        return "http://127.0.0.1:$port";
    }

    public static function writeConfig(string $mode): void
    {
        file_put_contents(self::$tmp . '/estimator-config.php', "<?php\nreturn [\n 'SUPABASE_URL' => '" . self::$fakeBase . "',\n 'SUPABASE_ANON_KEY' => 'test-anon-key',\n"
            . " 'SUPABASE_SERVICE_KEY' => 'test-service-key',\n 'APP_ENV' => '$mode',\n"
            . " 'ESTIMATOR_ACCESS_LOCAL' => '1',\n"
            . " 'PROFILE_REFRESH_SECONDS' => '300',\n];\n");     // production re-reads a profile every 30 s; the long loops of this suite must not see those extra reads (tests/php/cases/perbox_test.php uses servers with 0 and with the default)     // the main test server = break-glass ON = Users writes as before; tests/php/cases/hub_only_access_test.php starts servers with the flag OFF
    }

    public static function stop(): void
    {
        foreach (self::$procs as $label => $proc) {
            if (is_resource($proc)) { @proc_terminate($proc); @proc_close($proc); }
        }
        // remove the temp folder (our own)
        if (self::$tmp !== '' && is_dir(self::$tmp) && str_contains(self::$tmp, 'est-api-test-')) {
            $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(self::$tmp, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
            foreach ($it as $f) { $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname()); }
            @rmdir(self::$tmp);
        }
    }

    public static function errorLog(): string
    {
        return is_file(self::$tmp . '/api-error.log') ? (string) file_get_contents(self::$tmp . '/api-error.log') : '';
    }

    public static function capture(string $method, string $path, Res $r): void
    {
        self::$captured[] = "$method $path\n" . $r->status . "\n" . json_encode($r->headers) . "\n" . implode("\n", $r->cookies) . "\n" . (strlen($r->raw) > 200000 ? substr($r->raw, 0, 200000) : $r->raw);
    }

    // ── fake control ──
    public static function ctl(string $what, mixed $body = null): mixed
    {
        $ch = curl_init(self::$fakeBase . '/__ctl/' . $what);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => ['X-Ctl: test-ctl', 'Content-Type: application/json'], CURLOPT_TIMEOUT => 20,
            CURLOPT_CUSTOMREQUEST => $body === null ? 'GET' : 'POST', CURLOPT_POSTFIELDS => $body === null ? null : json_encode($body)]);
        $raw = (string) curl_exec($ch);
        curl_close($ch);
        return json_decode($raw, true);
    }

    /** @return array<int,array<string,mixed>> */
    public static function log(): array { return (array) self::ctl('log'); }
    /** Changes rows of the fake (for example a role or is_active) behind the API's back. */
    public static function setRow(string $table, array $where, array $set): void { self::ctl('set_row', ['table' => $table, 'where' => $where, 'set' => $set]); }
    public static function clearLog(): void { self::ctl('log_clear', []); }
    public static function state(): array { return (array) self::ctl('state'); }
    public static function cfg(array $c): void { self::ctl('cfg', $c); }
    public static function failNext(string $regex, int $status, array $body): void
    {
        $st = self::state();
        $fail = $st['cfg']['fail'] ?? [];
        $fail[] = ['match' => $regex, 'status' => $status, 'body' => $body];
        self::cfg(['fail' => $fail]);
    }

    /** Data requests (rest/storage) of the log: everything that is not GoTrue. */
    public static function dataLog(): array
    {
        return array_values(array_filter(self::log(), static fn ($e) => str_starts_with((string) ($e['p'] ?? ''), '/rest/v1/') || str_starts_with((string) ($e['p'] ?? ''), '/storage/v1/')));
    }

    /** Writes that reached the fake (not GET, not auth), audit_log inserts excluded. */
    public static function writesReached(): array
    {
        return array_values(array_filter(self::dataLog(), static fn ($e) => $e['m'] !== 'GET' && $e['p'] !== '/rest/v1/audit_log' && !str_starts_with((string) $e['p'], '/rest/v1/rpc/login_throttle')));
    }

    public static function auditActions(): array
    {
        $out = [];
        for ($i = 0; $i < 20; $i++) {          // the API writes audit rows after the response; give it a moment
            $out = [];
            foreach (self::log() as $e) {
                if (($e['p'] ?? '') === '/rest/v1/audit_log' && $e['m'] === 'POST') {
                    foreach ((array) ($e['body'] ?? []) as $row) { $out[] = (string) ($row['action'] ?? ''); }
                }
            }
            if ($out !== []) { return $out; }
            usleep(100000);
        }
        return $out;
    }

    /** Fresh fixtures: 3 companies (one archived), 7 logins, a few masters. */
    public static function reset(): void
    {
        self::ctl('reset', []);
        $users = [];
        foreach (self::UID as $who => $id) { $users[] = ['id' => $id, 'email' => self::email($who), 'password' => self::PASSWORDS[$who]]; }
        $u = self::UID;
        $profile = static fn (string $who, string $role, bool $active = true) => ['user_id' => $u[$who], 'email' => self::email($who), 'full_name' => ucfirst($who), 'role' => $role, 'is_active' => $active, 'created_at' => '2026-10-01T00:00:00.000000+00:00'];
        self::ctl('seed', [
            'users' => $users,
            'tables' => [
                'companies' => [['id' => 1, 'name' => 'Alpha Co', 'is_active' => true], ['id' => 2, 'name' => 'Beta Co', 'is_active' => true], ['id' => 3, 'name' => 'Gamma Archived', 'is_active' => false]],
                'profiles' => [$profile('admin', 'admin'), $profile('manager', 'manager'), $profile('user', 'user'), $profile('user2', 'user'),
                               $profile('inactive', 'user', false), $profile('nocompany', 'user')],
                'user_companies' => [['user_id' => $u['manager'], 'company_id' => 1], ['user_id' => $u['manager'], 'company_id' => 2], ['user_id' => $u['manager'], 'company_id' => 3],
                                     ['user_id' => $u['user'], 'company_id' => 1], ['user_id' => $u['user'], 'company_id' => 3], ['user_id' => $u['user2'], 'company_id' => 2],
                                     ['user_id' => $u['inactive'], 'company_id' => 1]],
                'company_settings' => [['company_id' => 1, 'id' => 1, 'legal_name' => 'Alpha Co', 'logo_path' => null, 'quote_prefix' => 'Q', 'updated_at' => '2026-10-01T00:00:00.000000+00:00'],
                                       ['company_id' => 2, 'id' => 2, 'legal_name' => 'Beta Co', 'logo_path' => null, 'updated_at' => '2026-10-01T00:00:00.000000+00:00'],
                                       ['company_id' => 3, 'id' => 3, 'legal_name' => 'Gamma', 'logo_path' => null, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']],
                'company_cost_settings' => [['company_id' => 1, 'default_markup_pct' => 20, 'updated_at' => '2026-10-01T00:00:00.000000+00:00'],
                                            ['company_id' => 2, 'default_markup_pct' => 25, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']],
                'units' => [['id' => 1, 'company_id' => 1, 'name' => 'Nos', 'sort_order' => 0, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']],
                'brands' => [['id' => 1, 'company_id' => 1, 'name' => 'Alpha Brand', 'code' => 'ab', 'category' => '', 'note' => '', 'is_active' => true, 'sort_order' => 0, 'updated_at' => '2026-10-01T00:00:00.000000+00:00'],
                             ['id' => 2, 'company_id' => 2, 'name' => 'Beta Brand', 'code' => 'bb', 'category' => '', 'note' => '', 'is_active' => true, 'sort_order' => 0, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']],
                'products' => [['id' => 1, 'company_id' => 1, 'name' => 'MCB', 'size' => '', 'spec' => '', 'is_active' => true, 'sort_order' => 0, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']],
                'prices' => [['company_id' => 1, 'brand_id' => 1, 'product_id' => 1, 'unit_cost' => 175, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']],
                'customers' => [['id' => 1, 'company_id' => 1, 'name' => 'Seeded Customer', 'gstin' => '', 'is_active' => true, 'created_by' => $u['manager'], 'updated_at' => '2026-10-01T00:00:00.000000+00:00'],
                                ['id' => 2, 'company_id' => 1, 'name' => 'User Customer', 'gstin' => '', 'is_active' => true, 'created_by' => $u['user'], 'updated_at' => '2026-10-01T00:00:00.000000+00:00']],
            ],
        ]);
    }

    /** A client already signed in as one of the fixture logins. */
    public static function as(string $who): Client
    {
        $c = new Client(self::$apiBase);
        $r = $c->login(self::email($who), self::PASSWORDS[$who]);
        if ($r->status !== 200) { throw new RuntimeException("fixture login of $who failed: HTTP {$r->status} {$r->raw}"); }
        return $c;
    }

    public static function anon(): Client { return new Client(self::$apiBase); }

    /** A quote body that passes the shape check. */
    public static function quoteBody(array $over = []): array
    {
        return $over + ['title' => 'Test quote', 'customer_name' => 'Seeded Customer', 'quote_date' => '2026-10-14', 'freight' => 0, 'gst_enabled' => true,
                'boms' => [['name' => 'Box 1', 'qty' => 2, 'items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => 4]]]]];
    }
}
