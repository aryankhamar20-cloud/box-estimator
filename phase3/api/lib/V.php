<?php
declare(strict_types=1);

// DRAFT (Phase 3). Not deployed, not executed. See docs/phase3/API_CONTRACT.md.
//
// Defence in depth: .htaccess is not honoured by every server (nginx, or
// Apache with AllowOverride off). Reaching this file directly by URL yields
// a 404 rather than anything useful.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Input validation, shared by every Estimator route file (decision E12).
 *
 * MySolar 360 copies these helpers into each route file as closures ("change
 * together") so independently written files merge without conflict. The
 * Estimator has 11 route files that take the same kinds of input, so the
 * helpers live once, here. They are the SAME rules as 360's API_CONTRACT.md
 * "Validation helpers": reject, never coerce; money as a fixed-point STRING;
 * `\z`, not `$`; whole numbers only; ids at most 18 digits.
 *
 * Every method throws InvalidArgumentException (-> HTTP 400, plain English).
 * tests/php/V_test.php (see phase3/tests/TEST_PLAN.md) attacks each rule.
 */
final class V
{
    /** A JSON integer or a string of digits. "4.9", "4e0", " 4", 4.5, true are refused. */
    public static function int(mixed $v, int $min, int $max, string $label): int
    {
        $whole = is_int($v) || (is_string($v) && preg_match('/^-?\d{1,9}\z/', $v) === 1);
        if (!$whole || (int) $v < $min || (int) $v > $max) {
            throw new InvalidArgumentException("{$label} must be a whole number between {$min} and {$max}");
        }
        return (int) $v;
    }

    /** A record id (path or body): 1..18 digits, no sign, no leading zero. */
    public static function id(mixed $v, string $label): int
    {
        $ok = (is_int($v) && $v >= 1) || (is_string($v) && preg_match('/^[1-9]\d{0,17}\z/', $v) === 1);
        if (!$ok) {
            throw new InvalidArgumentException("{$label} id must be a whole number");
        }
        return (int) $v;
    }

    /** @param array<string,mixed> $params route params */
    public static function pathId(array $params, string $key, string $label): int
    {
        return self::id($params[$key] ?? null, $label);
    }

    public static function idOrNull(mixed $v, string $label): ?int
    {
        return ($v === null || $v === '') ? null : self::id($v, $label);
    }

    /** @return array<int,int> distinct ids, at most $max of them */
    public static function ids(mixed $v, string $label, int $max = 500): array
    {
        if (!is_array($v) || !array_is_list($v) || count($v) > $max) {
            throw new InvalidArgumentException("{$label} must be a list of at most {$max} ids");
        }
        return array_values(array_unique(array_map(fn ($x) => self::id($x, $label), $v)));
    }

    /** A one-line name: trimmed, length-limited, no control characters, none of < > " (stored-XSS rule). */
    public static function name(mixed $v, string $label, int $max = 120, bool $required = true): string
    {
        if ($v === null && !$required) {
            return '';
        }
        if (!is_string($v)) {
            throw new InvalidArgumentException("{$label} must be text");
        }
        $t = trim($v);
        if ($t === '') {
            if ($required) {
                throw new InvalidArgumentException("{$label} cannot be empty");
            }
            return '';
        }
        if (mb_strlen($t) > $max) {
            throw new InvalidArgumentException("{$label} is too long ({$max} characters maximum)");
        }
        if (preg_match('/[\x00-\x1F\x7F]/', $t) === 1) {
            throw new InvalidArgumentException("{$label} contains a character that is not allowed");
        }
        if (preg_match('/[<>"]/', $t) === 1) {
            throw new InvalidArgumentException("{$label} cannot contain < > or \" characters");
        }
        return $t;
    }

    /** Free text (notes, terms): newlines and tabs allowed, other control characters not. Escaped on output. */
    public static function text(mixed $v, string $label, int $max = 600, bool $required = false): string
    {
        if ($v === null) {
            if ($required) {
                throw new InvalidArgumentException("{$label} is required");
            }
            return '';
        }
        if (!is_string($v)) {
            throw new InvalidArgumentException("{$label} must be text");
        }
        $t = trim(str_replace("\r\n", "\n", $v));
        if ($required && $t === '') {
            throw new InvalidArgumentException("{$label} cannot be empty");
        }
        if (mb_strlen($t) > $max) {
            throw new InvalidArgumentException("{$label} is too long ({$max} characters maximum)");
        }
        if (preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $t) === 1) {
            throw new InvalidArgumentException("{$label} contains a character that is not allowed");
        }
        return $t;
    }

    /**
     * A plain decimal number as a STRING, never a float: a JSON number, or digits
     * with at most one point and an optional minus. `is_numeric()` is not used
     * (it accepts " 5", "1e3", ".5"). A JSON float is read at 15 significant digits.
     */
    public static function plainNumber(mixed $v): ?string
    {
        if (is_int($v)) {
            return (string) $v;
        }
        if (is_float($v)) {
            $v = is_finite($v) ? sprintf('%.15g', $v) : null;
        }
        if (!is_string($v) || preg_match('/^-?\d+(\.\d+)?\z/', $v) !== 1) {
            return null;
        }
        return $v;
    }

    /** Digits after the point, trailing zeros not counted ("5.50" has 1). */
    public static function places(string $text): int
    {
        return strlen(rtrim(explode('.', $text . '.')[1], '0'));
    }

    /** Money: 0 .. 9,999,999,999.99, at most 2 decimals (refused, never rounded). */
    public static function money(mixed $v, string $label, bool $allowZero = true): string
    {
        $t = self::plainNumber($v) ?? '';
        if (preg_match('/^\d{1,10}(\.\d{1,2})?\z/', $t) !== 1 || (!$allowZero && (float) $t <= 0)) {
            throw new InvalidArgumentException("{$label} must be an amount such as 1250.00" . ($allowZero ? '' : ' above zero'));
        }
        return $t;
    }

    /** Quantity: 0 .. 999,999.999, at most 3 decimals. */
    public static function qty(mixed $v, string $label): string
    {
        $t = self::plainNumber($v) ?? '';
        if (preg_match('/^\d{1,6}(\.\d{1,3})?\z/', $t) !== 1) {
            throw new InvalidArgumentException("{$label} must be a quantity with at most 3 decimals");
        }
        return $t;
    }

    /** Percent / markup: 0 .. $max with at most 2 decimals. */
    public static function percent(mixed $v, string $label, float $max = 100.0): string
    {
        $t = self::plainNumber($v) ?? '';
        if (preg_match('/^\d{1,4}(\.\d{1,2})?\z/', $t) !== 1 || (float) $t > $max) {
            throw new InvalidArgumentException("{$label} must be between 0 and " . rtrim(rtrim(number_format($max, 2, '.', ''), '0'), '.'));
        }
        return $t;
    }

    /** YYYY-MM-DD that exists on the calendar. */
    public static function date(mixed $v, string $label): string
    {
        if (!is_string($v) || preg_match('/^(\d{4})-(\d{2})-(\d{2})\z/', $v, $m) !== 1 || !checkdate((int) $m[2], (int) $m[3], (int) $m[1])) {
            throw new InvalidArgumentException("{$label} must be a date like 2026-10-14");
        }
        return $v;
    }

    /**
     * The updated_at a client last saw, sent back verbatim (optimistic lock, E4).
     * Microseconds and a time-zone offset are expected: "2026-10-14T10:20:30.123456+00:00".
     */
    public static function stamp(mixed $v, string $label = 'expected_updated_at'): string
    {
        if (!is_string($v) || preg_match('/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}(:?\d{2})?)\z/', $v) !== 1) {
            throw new InvalidArgumentException("{$label} is required: reload the record and try again");
        }
        return $v;
    }

    /** @param array<int,string> $allowed */
    public static function enum(mixed $v, array $allowed, string $label): string
    {
        if (!is_string($v) || !in_array($v, $allowed, true)) {
            throw new InvalidArgumentException("{$label} must be one of: " . implode(', ', $allowed));
        }
        return $v;
    }

    public static function bool(mixed $v, string $label): bool
    {
        if (!is_bool($v)) {
            throw new InvalidArgumentException("{$label} must be true or false");
        }
        return $v;
    }

    /**
     * Unknown keys are refused, not ignored: a caller who thinks it set `cogs`
     * or `payable` must be told it did not (360 invoices.php $rejectDerived).
     *
     * @param array<string,mixed> $body
     * @param array<int,string> $allowed
     */
    public static function only(array $body, array $allowed): void
    {
        $extra = array_diff(array_keys($body), $allowed);
        if ($extra !== []) {
            throw new InvalidArgumentException('Not allowed here: ' . implode(', ', array_map('strval', $extra)));
        }
    }

    /** Page size and offset from ?limit= ?offset=. */
    public static function page(int $defaultLimit = 50, int $maxLimit = 200): array
    {
        $limit  = Http::query('limit') === null ? $defaultLimit : self::int(Http::query('limit'), 1, $maxLimit, 'limit');
        $offset = Http::query('offset') === null ? 0 : self::int(Http::query('offset'), 0, 1000000, 'offset');
        return [$limit, $offset];
    }

    /**
     * A search word as a PostgREST ilike VALUE inside or=(...). Reserved characters
     * of the filter grammar (comma, parentheses, asterisk, percent, backslash, quote)
     * are dropped so the user's text can never add a filter of its own.
     */
    public static function like(string $text): string
    {
        $clean = trim(preg_replace('/[,()*%\\\\"\x00-\x1F]/', ' ', $text) ?? '');
        return '*' . mb_substr($clean, 0, 60) . '*';
    }

    /** PostgREST error body for an rpc that returns jsonb: the object itself, not a list of rows. */
    public static function out(mixed $row): array
    {
        return is_array($row) ? $row : [];
    }
}
