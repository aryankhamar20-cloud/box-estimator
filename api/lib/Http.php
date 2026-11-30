<?php
declare(strict_types=1);

// Defence in depth: .htaccess is not honoured by every server (nginx, or
// Apache with AllowOverride off). Reaching this file directly by URL yields
// a 404 rather than anything useful.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/** Request parsing and JSON responses. */
final class Http
{
    public const MAX_BODY = 1048576;   // 1 MB of JSON (files travel as multipart, see Files)

    public static function method(): string
    {
        return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    }

    /** Path after /api, e.g. "quotes/41" for /api/quotes/41. */
    public static function path(): string
    {
        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        $path = preg_replace('#^.*?/api/?#', '', $uri) ?? '';
        return trim($path, '/');
    }

    /**
     * Decoded JSON body. Rejects malformed input rather than silently using null.
     *
     * A body that is valid JSON but not an object or array is refused too (360
     * lesson: a stray string body once read as "the list is now empty").
     */
    public static function body(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === false || $raw === '') {
            return [];
        }
        if (strlen($raw) > self::MAX_BODY) {
            self::fail(413, 'The request is too large.');
        }
        try {
            $decoded = json_decode($raw, true, 32, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            self::fail(400, 'Request body is not valid JSON');
        }
        if (!is_array($decoded)) {
            self::fail(400, 'Request body must be a JSON object or array');
        }
        return $decoded;
    }

    /** A request header, e.g. header('X-Estimator-Company'); null when not sent. */
    public static function header(string $name): ?string
    {
        $value = $_SERVER['HTTP_' . strtoupper(str_replace('-', '_', $name))] ?? null;
        return is_string($value) ? $value : null;
    }

    public static function query(string $key, ?string $default = null): ?string
    {
        $value = $_GET[$key] ?? null;
        return is_string($value) && $value !== '' ? $value : $default;
    }

    /** The two content types a state-changing request may carry: JSON, or multipart for the two upload routes. */
    public static function contentKind(): string
    {
        $type = strtolower(trim(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? ''))[0]));
        return $type === 'application/json' ? 'json' : ($type === 'multipart/form-data' ? 'multipart' : ($type === '' ? 'none' : 'other'));
    }

    /** True when the request body was declared as JSON. */
    public static function isJson(): bool
    {
        $type = strtolower(trim(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? ''))[0]));
        return $type === 'application/json';
    }

    /**
     * Rejects state-changing requests that did not originate from this site.
     *
     * The session cookie is SameSite=Lax, which stops a cross-site form POST in
     * current browsers; the CSRF header token (index.php) is the second check and
     * this is the third. Requests with no Origin or Referer at all (curl, a
     * native client) are allowed through here: they cannot be a forged
     * cross-site request from a victim's browser, and they still need the token.
     */
    public static function requireSameOrigin(): void
    {
        if (in_array(self::method(), ['GET', 'HEAD', 'OPTIONS'], true)) {
            return;
        }
        $claimed = $_SERVER['HTTP_ORIGIN'] ?? $_SERVER['HTTP_REFERER'] ?? '';
        if ($claimed === '') {
            return;
        }
        $claimedHost = parse_url($claimed, PHP_URL_HOST);
        $ourHost     = $_SERVER['HTTP_HOST'] ?? '';
        $same = $claimedHost !== null && $claimedHost !== false && strcasecmp($claimedHost, (string) preg_replace('/:\d+$/', '', $ourHost)) === 0;
        if (!$same && !($claimedHost !== null && $claimedHost !== false && in_array(strtolower($claimedHost), Config::allowedOrigins(), true))) {
            self::fail(403, 'This request did not come from the application.');
        }
    }

    /**
     * Answers JSON. For a signed-in role that may not see cost, every cost key
     * is removed on the way out (Guard::scrub): the database already refuses to
     * return them, this is the defensive second layer (E7).
     */
    public static function json(mixed $data, int $status = 200): never
    {
        if (class_exists('Guard', false) && is_array($data)) {
            $data = Guard::scrub($data);
        }
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        exit;
    }

    public static function noContent(): never
    {
        http_response_code(204);
        exit;
    }

    /**
     * Ends the request with a file for the browser to save (GET export).
     * The name is built by the server from validated parts; anything outside a
     * plain ASCII file name is replaced, so it can never break the header.
     */
    public static function download(string $body, string $contentType, string $filename): never
    {
        $safe = preg_replace('/[^A-Za-z0-9._-]/', '_', $filename) ?? 'export';
        http_response_code(200);
        header('Content-Type: ' . $contentType);
        header('Content-Disposition: attachment; filename="' . $safe . '"');
        header('Content-Length: ' . strlen($body));
        echo $body;
        exit;
    }

    /** An error that also names the wrong fields: {error, fields:{name: sentence}}. */
    public static function failFields(int $status, string $message, array $fields): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => $message, 'fields' => $fields], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        exit;
    }

    /** An error with a machine-readable code next to the sentence: {error, code}. The browser branches on the code, shows the sentence. */
    public static function failCode(int $status, string $message, string $code): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => $message, 'code' => $code], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        exit;
    }

    /** Ends the request with an error the browser can display to the user. */
    public static function fail(int $status, string $message): never
    {
        // Error bodies carry no data, so they skip the scrub and cannot recurse.
        $body = ['error' => $message];
        // Admin Hub sign-in: tells the sign-in screen which buttons to show. Never present in "legacy" mode.
        if ($status === 401 && class_exists('HubSso', false) && ($hub = HubSso::publicInfo()) !== null) {
            $body['hub'] = $hub;
        }
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        exit;
    }
}
