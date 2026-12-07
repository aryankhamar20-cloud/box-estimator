<?php
declare(strict_types=1);

// Defence in depth: .htaccess is not honoured by every server (nginx, or
// Apache with AllowOverride off). Reaching this file directly by URL yields
// a 404 rather than anything useful.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Supabase REST client (fork of MySolar 360's, see docs/phase3/API_CONTRACT.md 1.1).
 *
 * Calls are made with the SIGNED-IN USER'S access token wherever possible, so
 * Row Level Security stays in force per user and the database remains the final
 * authority on who may read what. The service_role key bypasses every policy and
 * is used only through serviceRequest(): the Auth admin API, sign-in audit events
 * and the sign-in throttle. Never business data.
 *
 * Every data call names the schema: `Accept-Profile: estimator` on GET/HEAD,
 * `Content-Profile: estimator` on everything else (PostgREST's schema switch).
 */
final class Supabase
{
    private const TIMEOUT = 20;
    private const SCHEMA = 'estimator';
    /** Supabase projects cap a response at 1000 rows by default; bigger lists are fetched page by page. */

    private static function pageSize(): int
    {
        return Config::pageSize();
    }

    private static function base(): string
    {
        return rtrim(Config::require('SUPABASE_URL'), '/');
    }

    /**
     * One curl handle for the whole request. libcurl keeps the connection it
     * opened alive inside the handle, so the second and later calls of a
     * request skip the TCP and TLS handshake.
     */
    private static ?CurlHandle $handle = null;

    /** Lets selectMany()'s handles share the DNS and TLS session caches. */
    private static ?CurlShareHandle $share = null;

    /**
     * The reused handle, wiped before EVERY request.
     *
     * curl_reset() clears every option -- URL, method, body and, above all, the
     * headers -- while keeping the open connection. Without it a header set for
     * one call (the service_role key, a user's token) could ride along on the
     * next. Nothing may be inherited from the previous request but the socket.
     */
    private static function handle(): CurlHandle
    {
        if (self::$handle === null) {
            self::$handle = curl_init();
        }
        curl_reset(self::$handle);
        return self::$handle;
    }

    private static function share(): ?CurlShareHandle
    {
        if (self::$share === null && function_exists('curl_share_init')) {
            self::$share = curl_share_init();
            curl_share_setopt(self::$share, CURLSHOPT_SHARE, CURL_LOCK_DATA_DNS);
            curl_share_setopt(self::$share, CURLSHOPT_SHARE, CURL_LOCK_DATA_SSL_SESSION);
        }
        return self::$share;
    }

    /**
     * Sets every option a request needs, on a handle that holds none.
     * $payload: an array is sent as JSON; a string is sent as it is (the caller
     * supplies its Content-Type); null sends no body.
     *
     * @param array<int,string> $extraHeaders
     */
    private static function prepare(CurlHandle $ch, string $method, string $url, array|string|null $payload, array $extraHeaders): void
    {
        $headers = $extraHeaders;
        if (!array_filter($headers, static fn (string $h): bool => stripos($h, 'accept:') === 0)) {
            $headers[] = 'Accept: application/json';
        }

        if (is_array($payload)) {
            $headers[] = 'Content-Type: application/json';
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE));
        } elseif (is_string($payload)) {
            // A ready-made body ('{}' for a function without arguments): without a content type curl sends
            // application/x-www-form-urlencoded and PostgREST does not read it as JSON ("could not find the function ...({})").
            if (!array_filter($headers, static fn (string $h): bool => stripos($h, 'content-type:') === 0)) {
                $headers[] = 'Content-Type: application/json';
            }
            curl_setopt($ch, CURLOPT_POSTFIELDS, $payload);
        }

        curl_setopt_array($ch, [
            CURLOPT_URL            => $url,
            CURLOPT_CUSTOMREQUEST  => $method,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HEADER         => true,
            CURLOPT_TIMEOUT        => self::TIMEOUT,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_HTTPHEADER     => $headers,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_TCP_KEEPALIVE  => 1,
            CURLOPT_FOLLOWLOCATION => false,
        ]);

        // HTTP/2 lets selectMany() carry all its reads on one connection. It is
        // a preference only.
        if (defined('CURL_HTTP_VERSION_2TLS')) {
            curl_setopt($ch, CURLOPT_HTTP_VERSION, CURL_HTTP_VERSION_2TLS);
        }
        $share = self::share();
        if ($share !== null) {
            curl_setopt($ch, CURLOPT_SHARE, $share);
        }
    }

    /** @return array{status:int, body:mixed, raw:string, headers:array<string,string>} */
    private static function parse(CurlHandle $ch, string $raw, bool $decode = true): array
    {
        $status     = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $headerSize = (int) curl_getinfo($ch, CURLINFO_HEADER_SIZE);

        $rawHeaders = substr($raw, 0, $headerSize);
        $rawBody    = substr($raw, $headerSize);

        $parsedHeaders = [];
        foreach (explode("\r\n", $rawHeaders) as $line) {
            if (str_contains($line, ':')) {
                [$name, $value] = explode(':', $line, 2);
                $parsedHeaders[strtolower(trim($name))] = trim($value);
            }
        }

        $body = ($decode && $rawBody !== '') ? json_decode($rawBody, true) : null;

        return ['status' => $status, 'body' => $body, 'raw' => $rawBody, 'headers' => $parsedHeaders];
    }

    /**
     * @param array<int,string> $extraHeaders
     * @return array{status:int, body:mixed, raw:string, headers:array<string,string>}
     */
    private static function send(string $method, string $url, array|string|null $payload, array $extraHeaders, bool $decode = true): array
    {
        $ch = self::handle();
        self::prepare($ch, $method, $url, $payload, $extraHeaders);

        $raw = curl_exec($ch);
        if ($raw === false) {
            throw new RuntimeException('Cannot reach the database service: ' . curl_error($ch));
        }
        return self::parse($ch, (string) $raw, $decode);
    }

    /**
     * Whether a key may be sent as a Bearer token.
     *
     * Legacy Supabase keys are JWTs, and the gateway accepts them in either
     * header. The newer sb_publishable_ / sb_secret_ keys are not JWTs: sent as
     * "Authorization: Bearer" they are refused outright, and the gateway wants
     * them in `apikey` alone.
     */
    private static function isJwt(string $key): bool
    {
        if (str_starts_with($key, 'sb_publishable_') || str_starts_with($key, 'sb_secret_')) {
            return false;
        }
        return str_starts_with($key, 'eyJ') && substr_count($key, '.') === 2;
    }

    /**
     * `apikey` always; Authorization only when it carries a JWT -- the user's
     * own token, or failing that a legacy key. Never "Bearer sb_...".
     *
     * @return array<int,string>
     */
    private static function keyHeaders(string $key, ?string $token): array
    {
        $headers = ['apikey: ' . $key];
        if ($token !== null && $token !== '') {
            $headers[] = 'Authorization: Bearer ' . $token;
        } elseif (self::isJwt($key)) {
            $headers[] = 'Authorization: Bearer ' . $key;
        }
        return $headers;
    }

    /** The schema header PostgREST needs for this verb. */
    private static function profileHeader(string $method): string
    {
        return in_array($method, ['GET', 'HEAD'], true)
            ? 'Accept-Profile: ' . self::SCHEMA
            : 'Content-Profile: ' . self::SCHEMA;
    }

    /**
     * Headers for a data call made on behalf of the signed-in user.
     *
     * @param array<int,string> $extra
     * @return array<int,string>
     */
    private static function dataHeaders(string $method, ?string $token, array $extra = []): array
    {
        return array_merge(
            self::keyHeaders(Config::require('SUPABASE_ANON_KEY'), $token),
            [self::profileHeader($method)],
            $extra
        );
    }

    /** @param array<string,string> $filters */
    private static function tableUrl(string $table, array $filters = []): string
    {
        $query = http_build_query($filters);
        return self::base() . '/rest/v1/' . rawurlencode($table) . ($query !== '' ? '?' . $query : '');
    }

    // ── Auth (GoTrue: no schema header) ────────────────────────────────────

    /** @return array{access_token:string, refresh_token:string, user:array}|null */
    public static function signIn(string $email, string $password): ?array
    {
        $response = self::send(
            'POST',
            self::base() . '/auth/v1/token?grant_type=password',
            ['email' => $email, 'password' => $password],
            ['apikey: ' . Config::require('SUPABASE_ANON_KEY')]
        );
        if ($response['status'] !== 200 || !is_array($response['body'])) {
            return null;
        }
        return $response['body'];
    }

    /** Exchanges a refresh token for a new access token. */
    public static function refresh(string $refreshToken): ?array
    {
        $response = self::send(
            'POST',
            self::base() . '/auth/v1/token?grant_type=refresh_token',
            ['refresh_token' => $refreshToken],
            ['apikey: ' . Config::require('SUPABASE_ANON_KEY')]
        );
        if ($response['status'] === 200 && is_array($response['body'])) {
            return $response['body'];
        }
        $status = (int) $response['status'];
        if ($status >= 400 && $status < 500 && $status !== 429) {
            return null;   // Supabase refuses this token: sign out
        }
        throw new RuntimeException('Cannot refresh the sign-in right now (status ' . $status . ').');
    }

    /**
     * Updates the signed-in user's own account (password).
     *
     * Deliberately user-scoped: the call carries that user's own token, so it
     * physically cannot affect another account.
     *
     * @return array{ok:bool, message:?string, email:?string}
     */
    public static function updateOwnUser(string $token, array $values): array
    {
        $response = self::send(
            'PUT',
            self::base() . '/auth/v1/user',
            $values,
            self::keyHeaders(Config::require('SUPABASE_ANON_KEY'), $token)
        );
        if ($response['status'] >= 400) {
            return ['ok' => false, 'message' => 'The password could not be changed.', 'email' => null];
        }
        $mail = is_array($response['body']) && is_string($response['body']['email'] ?? null) ? $response['body']['email'] : null;   // only for the audit line of a reset
        return ['ok' => true, 'message' => null, 'email' => $mail];
    }

    /**
     * Asks the Auth service to e-mail a password-recovery link (the "Forgot password?" flow). Anonymous call, anon key.
     * Returns the HTTP status only: the caller never lets the answer reveal whether the address has a login.
     */
    public static function recover(string $email, string $redirectTo): int
    {
        $response = self::send(
            'POST',
            self::base() . '/auth/v1/recover?redirect_to=' . rawurlencode($redirectTo),
            ['email' => $email],
            ['apikey: ' . Config::require('SUPABASE_ANON_KEY')]
        );
        return (int) $response['status'];
    }

    public static function signOut(string $token): void
    {
        self::send('POST', self::base() . '/auth/v1/logout', [], self::keyHeaders(Config::require('SUPABASE_ANON_KEY'), $token));
    }

    // ── Data (PostgREST), as the signed-in user ────────────────────────────

    /**
     * One page of rows (PostgREST caps a response at 1000 on Supabase). Use
     * selectAll() for a list that can be longer.
     *
     * @param array<string,string> $filters PostgREST filters, e.g. ['fy' => 'eq.2026-27']
     * @return array<int,array<string,mixed>>
     */
    public static function select(string $table, array $filters = [], ?string $token = null): array
    {
        $response = self::send('GET', self::tableUrl($table, $filters), null, self::dataHeaders('GET', $token));
        if ($response['status'] >= 400) {
            self::throwFrom($response);
        }
        return is_array($response['body']) ? $response['body'] : [];
    }

    /**
     * Every row, fetched in pages of 1000. $filters must carry a deterministic
     * `order` (add the id as the last key), or pages could overlap or skip.
     *
     * @param array<string,string> $filters
     * @return array<int,array<string,mixed>>
     */
    public static function selectAll(string $table, array $filters, ?string $token = null): array
    {
        unset($filters['limit'], $filters['offset']);
        $all = [];
        for ($page = 0; $page < 200; $page++) {
            $rows = self::select($table, $filters + ['limit' => (string) self::pageSize(), 'offset' => (string) ($page * self::pageSize())], $token);
            array_push($all, ...$rows);
            if (count($rows) < self::pageSize()) {
                return $all;
            }
        }
        throw new RuntimeException('A list is longer than 200,000 rows.');
    }

    /** One page of a table, or of a STABLE function when $table is "rpc/<name>". */
    private static function selectPageRows(string $table, array $filters, ?string $token): array
    {
        if (!str_starts_with($table, 'rpc/')) {
            return self::select($table, $filters, $token);
        }
        return self::selectMany(['x' => [$table, $filters]], $token)['x'];
    }

    /**
     * A page of rows plus the total count: {rows, total}, from `Prefer: count=exact`
     * and the Content-Range header. $filters carries limit/offset.
     *
     * @param array<string,string> $filters
     * @return array{rows:array<int,array<string,mixed>>, total:int}
     */
    public static function selectPage(string $table, array $filters, ?string $token = null): array
    {
        $response = self::send('GET', self::tableUrl($table, $filters), null, self::dataHeaders('GET', $token, ['Prefer: count=exact']));
        $range = $response['headers']['content-range'] ?? '';
        $total = preg_match('#/(\d+)\z#', $range, $m) === 1 ? (int) $m[1] : null;
        if ($response['status'] === 416) {          // offset beyond the last row
            return ['rows' => [], 'total' => $total ?? 0];
        }
        if ($response['status'] >= 400) {
            self::throwFrom($response);
        }
        $rows = is_array($response['body']) ? $response['body'] : [];
        return ['rows' => $rows, 'total' => $total ?? (count($rows) + (int) ($filters['offset'] ?? 0))];
    }

    /**
     * Several independent reads at once, each with the same token and each
     * mapped to errors exactly as select() maps it (curl_multi: about one
     * round trip instead of N). If any read fails the whole call fails.
     * A request may be "rpc/<function>" to read a STABLE function by GET.
     *
     * @param array<string,array{0:string,1:array<string,string>}> $requests key => [table, filters]
     * @return array<string,array<int,array<string,mixed>>> key => rows, in the order asked for
     */
    public static function selectMany(array $requests, ?string $token = null): array
    {
        $multi = curl_multi_init();
        if (defined('CURLPIPE_MULTIPLEX')) {
            curl_multi_setopt($multi, CURLMOPT_PIPELINING, CURLPIPE_MULTIPLEX);
        }
        curl_multi_setopt($multi, CURLMOPT_MAX_TOTAL_CONNECTIONS, max(1, count($requests)));

        $headers = self::dataHeaders('GET', $token);
        $handles = [];
        try {
            foreach ($requests as $key => [$table, $filters]) {
                if (str_starts_with($table, 'rpc/')) {
                    $function = substr($table, 4);
                    if (preg_match('/^[a-z_][a-z0-9_]*\z/', $function) !== 1) {
                        throw new InvalidArgumentException('Not a database function name');
                    }
                    $query = http_build_query($filters);
                    $url   = self::base() . '/rest/v1/rpc/' . $function . ($query !== '' ? '?' . $query : '');
                } else {
                    $url = self::tableUrl($table, $filters);
                }
                $ch = curl_init();
                self::prepare($ch, 'GET', $url, null, $headers);
                curl_multi_add_handle($multi, $ch);
                $handles[$key] = $ch;
            }

            do {
                $status = curl_multi_exec($multi, $running);
                if ($running > 0 && $status === CURLM_OK) {
                    curl_multi_select($multi, 1.0);
                }
            } while ($running > 0 && $status === CURLM_OK);

            $out = [];
            foreach ($handles as $key => $ch) {
                if ($status !== CURLM_OK || curl_errno($ch) !== 0) {
                    throw new RuntimeException('Cannot reach the database service: '
                        . (curl_error($ch) ?: (string) curl_multi_strerror($status)));
                }
                $response = self::parse($ch, (string) curl_multi_getcontent($ch));
                if ($response['status'] >= 400) {
                    self::throwFrom($response);
                }
                $out[$key] = is_array($response['body']) ? $response['body'] : [];
            }
            return $out;
        } finally {
            foreach ($handles as $ch) {
                curl_multi_remove_handle($multi, $ch);
                curl_close($ch);
            }
            curl_multi_close($multi);
        }
    }

    /**
     * selectMany() for lists that may exceed one page: the first page of every
     * read goes out in parallel, and only a list that came back full (1000 rows)
     * is continued page by page. Each read's filters need a deterministic `order`
     * (tables and "rpc/<function>" reads alike).
     *
     * @param array<string,array{0:string,1:array<string,string>}> $requests
     * @return array<string,array<int,array<string,mixed>>>
     */
    public static function selectManyAll(array $requests, ?string $token = null): array
    {
        $first = [];
        foreach ($requests as $key => [$table, $filters]) {
            $filters['limit'] = (string) self::pageSize();
            $filters['offset'] = '0';
            $first[$key] = [$table, $filters];
        }
        $out = self::selectMany($first, $token);
        foreach ($out as $key => $rows) {
            [$table, $filters] = $requests[$key];
            if (count($rows) === self::pageSize()) {
                unset($filters['limit'], $filters['offset']);
                for ($page = 1; $page < 200; $page++) {
                    $more = self::selectPageRows($table, $filters + ['limit' => (string) self::pageSize(), 'offset' => (string) ($page * self::pageSize())], $token);
                    array_push($out[$key], ...$more);
                    if (count($more) < self::pageSize()) {
                        break;
                    }
                }
            }
        }
        return $out;
    }

    /**
     * $select names the columns sent back (the RETURNING list). Name them: `*`
     * would also return columns the browser has no business with.
     *
     * @return array<int,array<string,mixed>> the inserted rows
     */
    public static function insert(string $table, array $rows, ?string $token = null, string $select = '*'): array
    {
        $response = self::send(
            'POST',
            self::base() . '/rest/v1/' . rawurlencode($table) . ($select === '*' ? '' : '?select=' . rawurlencode($select)),
            array_is_list($rows) ? $rows : [$rows],
            self::dataHeaders('POST', $token, ['Prefer: return=representation'])
        );
        if ($response['status'] >= 400) {
            self::throwFrom($response);
        }
        return is_array($response['body']) ? $response['body'] : [];
    }

    /**
     * Insert without reading the row back (`Prefer: return=minimal`). For append-only
     * tables the caller may not SELECT (audit_log for role user): "insert ... returning"
     * would be refused by the table's select policy.
     */
    public static function append(string $table, array $rows, ?string $token = null): void
    {
        $response = self::send(
            'POST',
            self::tableUrl($table),
            array_is_list($rows) ? $rows : [$rows],
            self::dataHeaders('POST', $token, ['Prefer: return=minimal'])
        );
        if ($response['status'] >= 400) {
            self::throwFrom($response);
        }
    }

    /** Insert-or-update on a unique key. This is what makes concurrent saves safe. */
    public static function upsert(string $table, array $rows, string $onConflict, ?string $token = null, string $select = '*'): array
    {
        $url = self::base() . '/rest/v1/' . rawurlencode($table) . '?on_conflict=' . rawurlencode($onConflict)
             . ($select === '*' ? '' : '&select=' . rawurlencode($select));
        $response = self::send(
            'POST',
            $url,
            array_is_list($rows) ? $rows : [$rows],
            self::dataHeaders('POST', $token, ['Prefer: resolution=merge-duplicates,return=representation'])
        );
        if ($response['status'] >= 400) {
            self::throwFrom($response);
        }
        return is_array($response['body']) ? $response['body'] : [];
    }

    /**
     * @param array<string,string> $filters
     * @return array<int,array<string,mixed>> the rows that were changed
     */
    public static function update(string $table, array $filters, array $values, ?string $token = null, string $select = '*'): array
    {
        if ($filters === []) {
            throw new InvalidArgumentException('Refusing to update without a filter');
        }
        if ($select !== '*') {
            $filters['select'] = $select;
        }
        $response = self::send('PATCH', self::tableUrl($table, $filters), $values, self::dataHeaders('PATCH', $token, ['Prefer: return=representation']));
        if ($response['status'] >= 400) {
            self::throwFrom($response);
        }
        return is_array($response['body']) ? $response['body'] : [];
    }

    /**
     * Optimistic lock (E4): changes the row only if its updated_at still equals
     * what the client last saw. Answers the saved row.
     *   0 rows changed + the row is gone                 -> NotFoundError (404)
     *   0 rows changed + updated_at differs              -> ConflictError (409, someone saved first)
     *   0 rows changed + updated_at equals what was sent -> PermissionDenied (403: row-level security refused)
     *
     * @param array<string,string> $filters
     * @return array<string,mixed> the saved row
     */
    public static function updateLocked(string $table, array $filters, string $expected, array $values, ?string $token = null, string $select = '*', string $deniedMessage = 'You do not have permission to change this.'): array
    {
        $rows = self::update($table, $filters + ['updated_at' => 'eq.' . $expected], $values, $token, $select);
        if ($rows !== []) {
            return $rows[0];
        }
        $now = self::select($table, $filters + ['select' => 'updated_at', 'limit' => '1'], $token)[0] ?? null;
        if ($now === null) {
            throw new NotFoundError('That record no longer exists. Reload the list and choose another.');
        }
        if (self::sameInstant((string) ($now['updated_at'] ?? ''), $expected)) {
            throw new PermissionDenied($deniedMessage);
        }
        throw new ConflictError('Someone else changed this while you were editing it. Reload it and try again.', 'stale');
    }

    public static function sameInstant(string $a, string $b): bool
    {
        if ($a === $b) {
            return true;
        }
        try {
            return (new DateTimeImmutable($a))->format('U.u') === (new DateTimeImmutable($b))->format('U.u');
        } catch (Throwable) {
            return false;
        }
    }

    /**
     * @param array<string,string> $filters at least one
     * @return array<int,array<string,mixed>> the deleted rows
     */
    public static function delete(string $table, array $filters, ?string $token = null): array
    {
        if ($filters === []) {
            throw new InvalidArgumentException('Refusing to delete without a filter');
        }
        $response = self::send('DELETE', self::tableUrl($table, $filters), null, self::dataHeaders('DELETE', $token, ['Prefer: return=representation']));
        if ($response['status'] >= 400) {
            self::throwFrom($response);
        }
        return is_array($response['body']) ? $response['body'] : [];
    }

    /**
     * Calls a database function (PostgREST /rpc/<name>) as the signed-in
     * user. $function is always a name written in the route file, never one
     * taken from a request.
     *
     * @param array<string,mixed> $args named arguments
     * @return array<int,array<string,mixed>> the rows a set-returning function returns
     */
    public static function rpc(string $function, array $args, ?string $token = null): array
    {
        $body = self::rpcRaw($function, $args, $token);
        return is_array($body) ? $body : [];
    }

    /**
     * An rpc that returns ONE jsonb object (save_quote ...): the
     * object itself, or [] when the function returned null (nothing found).
     *
     * @param array<string,mixed> $args
     * @return array<string,mixed>
     */
    public static function rpcJson(string $function, array $args, ?string $token = null): array
    {
        $body = self::rpcRaw($function, $args, $token);
        return is_array($body) ? $body : [];
    }

    private static function rpcRaw(string $function, array $args, ?string $token): mixed
    {
        if (preg_match('/^[a-z_][a-z0-9_]*\z/', $function) !== 1) {
            throw new InvalidArgumentException('Not a database function name');
        }
        // A function with no arguments takes an empty JSON OBJECT; json_encode([]) would send an array, which PostgREST refuses.
        $response = self::send('POST', self::base() . '/rest/v1/rpc/' . $function, $args === [] ? '{}' : $args, self::dataHeaders('POST', $token));
        if ($response['status'] >= 400) {
            self::throwFrom($response);
        }
        return $response['body'];
    }

    // ── Storage (private bucket estimator-files), as the signed-in user ────

    /**
     * @param array<int,string> $extraHeaders for example Content-Type of an upload
     * @return array{status:int, raw:string, headers:array<string,string>}
     */
    public static function storageRequest(string $method, string $path, ?string $rawBody, ?string $token, array $extraHeaders = []): array
    {
        $headers = array_merge(
            self::keyHeaders(Config::require('SUPABASE_ANON_KEY'), $token),
            ['Accept: */*'],
            $extraHeaders
        );
        $r = self::send($method, self::base() . '/storage/v1/' . ltrim($path, '/'), $rawBody, $headers, false);
        return ['status' => $r['status'], 'raw' => $r['raw'], 'headers' => $r['headers']];
    }

    // ── Administration (service_role) ──────────────────────────────────────

    /**
     * Calls the Auth admin API, or one of the three server-only database calls
     * (sign-in audit event, sign-in throttle). The key ignores every Row Level
     * Security policy, so this is NEVER used to read or write business data.
     * Calls to /rest/v1/ name the schema like every other data call.
     */
    public static function serviceRequest(string $method, string $path, ?array $payload = null): array
    {
        $key = Config::get('SUPABASE_SERVICE_KEY');
        if ($key === null) {
            throw new RuntimeException('User administration is not configured on this server (SUPABASE_SERVICE_KEY missing).');
        }
        $headers = self::keyHeaders($key, null);
        if (str_starts_with($path, '/rest/v1/')) {
            $headers[] = self::profileHeader(strtoupper($method));
        }
        return self::send($method, self::base() . $path, $payload, $headers);
    }

    /**
     * Turns a PostgREST error into the right exception, with a message safe to
     * show a user.
     *   PT400 / PT403 / PT404 / PT409  the SQL functions' own SQLSTATEs: 400 / 403 / 404 / 409
     *                                  with the function's plain-English sentence
     *   23503                          409 (still used / refers to something that is not there)
     *   23505                          409 (already exists)
     *   23514 and class 22 (bad value) 400 (a value is out of range)
     *   42501, row-level security, 403 403
     *   401 (token rejected)           AuthExpired -> 401, session ended
     *   anything else                  DatabaseError -> 500 with a generic text; detail to the log only
     */
    private static function throwFrom(array $response): never
    {
        $body    = is_array($response['body']) ? $response['body'] : [];
        $message = (string) ($body['message'] ?? $body['msg'] ?? '');
        $details = (string) ($body['details'] ?? '');
        $code    = (string) ($body['code'] ?? '');
        $status  = $response['status'];

        $own = self::publicText($message);        // the SQL function's sentence, if it is safe to show
        if ($own !== null) { $own = str_replace(['purchase order', 'Purchase order'], ['product order', 'Product order'], $own); }   // screen wording (owner 2026-12-07)

        if ($code === 'PT400') { throw new InvalidArgumentException($own ?? 'That request cannot be accepted.'); }
        if ($code === 'PT403') { throw new PermissionDenied($own ?? 'Your role does not allow this. Ask an administrator to do it or to give you access.'); }
        if ($code === 'PT404') { throw new NotFoundError($own ?? 'That record no longer exists. Reload the list and choose another.'); }
        if ($code === 'PT409') { throw new ConflictError($own ?? 'That conflicts with the current state. Reload and try again.', $own !== null && stripos($own, 'deactivate') !== false ? 'in_use' : ''); }

        if ($status === 401 && $code !== '42501') {
            throw new AuthExpired(Session::ENDED);
        }
        if ($status === 403 || $code === '42501' || str_contains($message, 'row-level security')) {
            throw new PermissionDenied('Your role does not allow this. Ask an administrator to do it or to give you access.');
        }
        if ($code === '23503') {
            throw str_contains($details, 'is still referenced')
                ? new ConflictError('This record is still used elsewhere. Deactivate it instead of deleting it.', 'in_use')
                : new ConflictError('Something chosen here no longer exists. Reload and choose it again.');
        }
        if ($code === '23505') {
            throw new ConflictError('A record with the same name or number already exists. Change it, or open the existing one.', 'exists');
        }
        if ($code === '23514' || str_starts_with($code, '22')) {
            throw new InvalidArgumentException('One of the numbers or texts is outside the allowed limit. Correct it, then save again.');
        }
        throw new DatabaseError('Database error ' . $status . ' ' . $code . ': ' . $message, $code, $message);
    }

    /** True when the database says the named column or table is not there (an SQL update that is still to be applied). */
    public static function isMissing(DatabaseError $e, string $name): bool
    {
        return in_array($e->sqlstate, ['42703', '42P01', 'PGRST204', 'PGRST205'], true) && str_contains($e->dbMessage, $name);
    }

    /** A SQL function's own message, if it looks like a sentence for people and not like an internal error. */
    private static function publicText(string $message): ?string
    {
        $m = trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', $message) ?? '');
        if ($m === '' || mb_strlen($m) > 300) {
            return null;
        }
        if (preg_match('/(\bestimator\.|\bpg_|sqlstate|\bselect\b.+\bfrom\b|\bsupabase\b|[\\\\\/]\w+\.php|\bat line\b|\bPGRST|\bsb_|eyJ[A-Za-z0-9_-]{10,}|\bERROR:|\brelation\b|\bconstraint\b|\bviolates\b)/i', $m) === 1) {
            return null;
        }
        return $m;
    }
}

final class PermissionDenied extends RuntimeException {}
/** HTTP 409. $slug is a machine-readable reason the browser acts on: stale | company_changed | exists | in_use | exists_in_auth (or ''). */
final class ConflictError extends RuntimeException
{
    public function __construct(string $message = '', public readonly string $slug = '')
    {
        parent::__construct($message);
    }
}

/** HTTP 400 that also says WHICH field is wrong, so the form can highlight it: body {error, fields:{name: sentence}}. */
final class FieldError extends InvalidArgumentException
{
    /** @param array<string,string> $fields */
    public function __construct(string $message, public readonly array $fields)
    {
        parent::__construct($message);
    }
}
final class NotFoundError extends RuntimeException {}

/** The user's Supabase token was refused (expired and not refreshable): HTTP 401, and the PHP session is ended. */
final class AuthExpired extends RuntimeException {}

/** An error from the database this code has no sentence for. The text goes to the log; the user gets a generic 500. */
final class DatabaseError extends RuntimeException
{
    public function __construct(string $logText, public readonly string $sqlstate = '', public readonly string $dbMessage = '')
    {
        parent::__construct($logText);
    }
}
