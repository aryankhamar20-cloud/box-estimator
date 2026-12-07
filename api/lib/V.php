<?php
declare(strict_types=1);

// Defence in depth: .htaccess is not honoured by every server (nginx, or
// Apache with AllowOverride off). Reaching this file directly by URL yields
// a 404 rather than anything useful.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Input validation, shared by every Estimator route file (decision E12).
 *
 * MySolar 360 copies these helpers into each route file as closures; the
 * Estimator has 13 route files that take the same kinds of input, so they live
 * once, here. The SAME rules as 360's API_CONTRACT.md "Validation helpers":
 * reject, never coerce; money as a fixed-point STRING; `\z`, not `$`; whole
 * numbers only; ids at most 18 digits. tests/php/cases/V_test.php attacks each rule.
 *
 * Every method throws InvalidArgumentException (-> HTTP 400, plain English).
 */
final class V
{
    /**
     * Runs one check for a named field; a failure carries the field name, so the form can highlight it
     * (answer {error, fields:{<field>: sentence}}).
     */
    public static function in(string $field, callable $check): mixed
    {
        try {
            return $check();
        } catch (FieldError $e) {
            throw $e;
        } catch (InvalidArgumentException $e) {
            throw new FieldError($e->getMessage(), [$field => $e->getMessage()]);
        }
    }

    /** A JSON integer or a string of digits. "4.9", "4e0", " 4", "00", "-0", 4.5, true are refused. */
    public static function int(mixed $v, int $min, int $max, string $label): int
    {
        $whole = is_int($v) || (is_string($v) && preg_match('/^(0|-?[1-9]\d{0,8})\z/', $v) === 1);
        if (!$whole || (int) $v < $min || (int) $v > $max) {
            throw new InvalidArgumentException("{$label} must be a whole number between {$min} and {$max}");
        }
        return (int) $v;
    }

    /** A record id (path or body): 1..18 digits, no sign, no leading zero. */
    public static function id(mixed $v, string $label): int
    {
        $ok = (is_int($v) && $v >= 1 && $v <= 999999999999999999)
            || (is_string($v) && preg_match('/^[1-9]\d{0,17}\z/', $v) === 1);
        if (!$ok) {
            throw new InvalidArgumentException("The {$label} chosen is not valid, so nothing was saved. Reload the page and choose it again.");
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

    /** A Supabase Auth user id. */
    public static function uuid(mixed $v, string $label = 'User'): string
    {
        if (!is_string($v) || preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\z/', $v) !== 1) {
            throw new InvalidArgumentException("{$label} id is not valid");
        }
        return $v;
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
            throw new InvalidArgumentException("{$label} is too long. Shorten it to {$max} characters or fewer.");
        }
        if (preg_match('/[\x00-\x1F\x7F]/', $t) === 1) {
            throw new InvalidArgumentException("{$label} has a hidden character. Delete the text and type it again.");
        }
        if (preg_match('/[<>"]/', $t) === 1) {
            throw new InvalidArgumentException("{$label} cannot contain < > or \" characters. Remove them, then save again.");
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
            throw new InvalidArgumentException("{$label} is too long. Shorten it to {$max} characters or fewer.");
        }
        if (preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $t) === 1) {
            throw new InvalidArgumentException("{$label} has a hidden character. Delete the text and type it again.");
        }
        return $t;
    }

    /** An email address, lower-cased. */
    public static function email(mixed $v, string $label = 'Email'): string
    {
        if (!is_string($v) || strlen(trim($v)) > 254 || filter_var(trim($v), FILTER_VALIDATE_EMAIL) === false) {
            throw new InvalidArgumentException('Enter a valid email address');
        }
        return strtolower(trim($v));
    }

    /** A new password: 8..72 characters (the Auth service ignores anything past 72). */
    public static function password(mixed $v, string $label = 'Password'): string
    {
        if (!is_string($v)) {
            throw new InvalidArgumentException("{$label} is required");
        }
        $n = mb_strlen($v);
        if ($n < 8 || $n > 72) {
            throw new InvalidArgumentException("{$label} must be 8 to 72 characters");
        }
        return $v;
    }

    /** GSTIN or '' (upper-cased). */
    public static function gstin(mixed $v, string $label = 'GSTIN'): string
    {
        $g = strtoupper(trim(is_string($v) ? $v : ''));
        if (!is_string($v) && $v !== null) {
            throw new InvalidArgumentException("{$label} must be text");
        }
        if ($g !== '' && preg_match('/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]\z/', $g) !== 1) {
            throw new InvalidArgumentException("{$label} does not look right (15 characters, like 24AAAAA0000A1Z5)");
        }
        return $g;
    }

    /** PAN or '' (upper-cased). */
    public static function pan(mixed $v, string $label = 'PAN'): string
    {
        $p = strtoupper(trim(is_string($v) ? $v : ''));
        if (!is_string($v) && $v !== null) {
            throw new InvalidArgumentException("{$label} must be text");
        }
        if ($p !== '' && preg_match('/^[A-Z]{5}[0-9]{4}[A-Z]\z/', $p) !== 1) {
            throw new InvalidArgumentException("{$label} does not look right (10 characters, like AAAAA0000A)");
        }
        return $p;
    }

    /** A document-number prefix as the SQL check has it: 1 to 8 letters or digits, a hyphen only inside; case is kept. */
    public static function prefix(mixed $v, string $label = 'Number prefix'): string
    {
        $p = is_string($v) ? trim($v) : '';
        if (preg_match('/^[A-Za-z0-9]([A-Za-z0-9-]{0,6}[A-Za-z0-9])?\z/', $p) !== 1) {
            throw new InvalidArgumentException("{$label} must be 1 to 8 letters or digits (a hyphen is allowed inside)");
        }
        return $p;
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
        if (preg_match('/^(0|[1-9]\d{0,9})(\.\d{1,2})?\z/', $t) !== 1 || (!$allowZero && (float) $t <= 0)) {
            throw new InvalidArgumentException("{$label} must be an amount such as 1250.00" . ($allowZero ? '' : ' above zero'));
        }
        return $t;
    }

    /** Quantity: 0 .. 999,999.999, at most 3 decimals. */
    public static function qty(mixed $v, string $label): string
    {
        $t = self::plainNumber($v) ?? '';
        if (preg_match('/^(0|[1-9]\d{0,5})(\.\d{1,3})?\z/', $t) !== 1) {
            throw new InvalidArgumentException("{$label} must be a quantity with at most 3 decimals");
        }
        return $t;
    }

    /** Percent / markup: 0 .. $max with at most 2 decimals. */
    public static function percent(mixed $v, string $label, float $max = 100.0): string
    {
        $t = self::plainNumber($v) ?? '';
        if (preg_match('/^(0|[1-9]\d{0,3})(\.\d{1,2})?\z/', $t) !== 1 || (float) $t > $max) {
            throw new InvalidArgumentException("{$label} must be between 0 and " . rtrim(rtrim(number_format($max, 2, '.', ''), '0'), '.'));
        }
        return $t;
    }

    /** YYYY-MM-DD that exists on the calendar. */
    public static function date(mixed $v, string $label): string
    {
        if (!is_string($v) || preg_match('/^(\d{4})-(\d{2})-(\d{2})\z/', $v, $m) !== 1 || !checkdate((int) $m[2], (int) $m[3], (int) $m[1]) || (int) $m[1] < 1900) {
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
     * Unknown keys are refused, not ignored: a caller who thinks it set `company_id`,
     * `role`, `payable` or `cost` must be told it did not.
     *
     * @param array<string,mixed> $body
     * @param array<int,string> $allowed
     */
    public static function only(array $body, array $allowed): void
    {
        $extra = array_diff(array_map('strval', array_keys($body)), $allowed);
        if ($extra !== []) {
            throw new InvalidArgumentException('Not allowed here: ' . implode(', ', array_map(static fn ($k) => mb_substr((string) $k, 0, 40), $extra)));
        }
    }

    /**
     * Price cells [{brand_id, product_id, unit_cost|null}], 1..1000 of them, each brand x
     * product once. A null cost clears the price.
     *
     * @return array{0:array<int,array{brand_id:int,product_id:int,unit_cost:string}>, 1:array<int,array{0:int,1:int}>} [cells to set, [brand, product] pairs to clear]
     */
    public static function priceCells(mixed $cells): array
    {
        if (!is_array($cells) || !array_is_list($cells) || $cells === [] || count($cells) > 1000) {
            throw new InvalidArgumentException('Send between 1 and 1000 price cells');
        }
        $set = [];
        $clear = [];
        $seen = [];
        foreach ($cells as $c) {
            if (!is_array($c)) {
                throw new InvalidArgumentException('Each price cell must be an object');
            }
            self::only($c, ['brand_id', 'product_id', 'unit_cost']);
            $b = self::id($c['brand_id'] ?? null, 'Brand');
            $p = self::id($c['product_id'] ?? null, 'Product');
            if (isset($seen["$b:$p"])) {
                throw new InvalidArgumentException('A brand and product can appear only once');
            }
            $seen["$b:$p"] = true;
            if (($c['unit_cost'] ?? null) === null) {
                $clear[] = [$b, $p];
            } else {
                $set[] = ['brand_id' => $b, 'product_id' => $p, 'unit_cost' => self::money($c['unit_cost'], 'Price')];
            }
        }
        return [$set, $clear];
    }

    /**
     * Price rows of one product [{brand_id, part_code, unit_cost|null}], at most 200, in screen order.
     * Only the shape of each field is checked here; the rules between rows are in rpc save_product_rows.
     *
     * @return array<int,array{brand_id:int,part_code:string,unit_cost:?string}>
     */
    public static function priceRows(mixed $rows): array
    {
        if (!is_array($rows) || !array_is_list($rows) || count($rows) > 200) {
            throw new InvalidArgumentException('Send a list of at most 200 price rows');
        }
        $out = [];
        foreach ($rows as $r) {
            if (!is_array($r)) {
                throw new InvalidArgumentException('Each price row must be an object');
            }
            self::only($r, ['brand_id', 'part_code', 'unit_cost']);
            $out[] = [
                'brand_id' => self::id($r['brand_id'] ?? null, 'Brand'),
                'part_code' => self::name($r['part_code'] ?? null, 'Part code', 80, false),
                'unit_cost' => ($r['unit_cost'] ?? null) === null ? null : self::money($r['unit_cost'], 'Price'),
            ];
        }
        return $out;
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
}
