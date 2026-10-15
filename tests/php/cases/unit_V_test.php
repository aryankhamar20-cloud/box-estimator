<?php
declare(strict_types=1);

// V.php: every rule with good and bad input (TEST_PLAN T10-01, T10-02). In-process, no server.

t('V::int accepts whole numbers only', function () {
    accepts(fn () => V::int(4, 0, 10, 'n'), 4, 'int 4');
    accepts(fn () => V::int('4', 0, 10, 'n'), 4, 'string "4"');
    accepts(fn () => V::int('0', 0, 10, 'n'), 0, 'zero');
    accepts(fn () => V::int('-3', -5, 5, 'n'), -3, 'negative within range');
    foreach (['4.9', '4e0', ' 4', "4\n", '4 ', '00', '04', '-0', '+4', '0x4', '', 'four', '1e3', '٤'] as $bad) {
        T::ok(rejects(fn () => V::int($bad, -10, 100, 'n')), 'int refuses ' . json_encode($bad));
    }
    foreach ([4.5, 4.0, true, false, null, [], [4]] as $bad) {
        T::ok(rejects(fn () => V::int($bad, 0, 100, 'n')), 'int refuses ' . json_encode($bad));
    }
    T::ok(rejects(fn () => V::int(11, 0, 10, 'n')), 'above max');
    T::ok(rejects(fn () => V::int(-1, 0, 10, 'n')), 'below min');
    T::ok(rejects(fn () => V::int('1234567890', 0, PHP_INT_MAX, 'n')), '10 digits refused (9 max)');
});

t('V::id is 1..18 digits, no sign, no leading zero', function () {
    accepts(fn () => V::id(1, 'x'), 1, 'id 1');
    accepts(fn () => V::id('41', 'x'), 41, 'id "41"');
    accepts(fn () => V::id('999999999999999999', 'x'), 999999999999999999, '18 digits');
    foreach (['0', '00', '01', '-1', '+1', '1.0', '1e2', ' 1', "1\n", '', '1 2', '9999999999999999999', 'abc', "1\0"] as $bad) {
        T::ok(rejects(fn () => V::id($bad, 'x')), 'id refuses ' . json_encode($bad));
    }
    foreach ([0, -5, 1.5, true, null, [], 9223372036854775807] as $bad) {
        T::ok(rejects(fn () => V::id($bad, 'x')), 'id refuses ' . json_encode($bad));
    }
    T::eq(V::idOrNull(null, 'x'), null, 'idOrNull null');
    T::eq(V::idOrNull('', 'x'), null, 'idOrNull empty');
    T::eq(V::idOrNull('7', 'x'), 7, 'idOrNull 7');
    T::ok(rejects(fn () => V::idOrNull('x', 'x')), 'idOrNull junk');
    T::eq(V::pathId(['id' => '12'], 'id', 'x'), 12, 'pathId');
    T::ok(rejects(fn () => V::pathId([], 'id', 'x')), 'pathId missing');
});

t('V::ids is a list of distinct ids', function () {
    T::eq(V::ids([1, '2', 2, 3], 'x'), [1, 2, 3], 'dedupes');
    T::ok(rejects(fn () => V::ids('1,2', 'x')), 'string refused');
    T::ok(rejects(fn () => V::ids(['a' => 1], 'x')), 'object refused');
    T::ok(rejects(fn () => V::ids([1, 'x'], 'x')), 'bad member');
    T::ok(rejects(fn () => V::ids(range(1, 6), 'x', 5)), 'too many');
});

t('V::uuid', function () {
    accepts(fn () => V::uuid('33333333-3333-4333-8333-333333333333'), '33333333-3333-4333-8333-333333333333', 'good');
    foreach (['', 'x', '33333333-3333-4333-8333-33333333333', '33333333-3333-4333-8333-3333333333333', "33333333-3333-4333-8333-333333333333\n", '33333333-3333-4333-8333-33333333333G', '33333333-3333-4333-8333-333333333333 ', 'A3333333-3333-4333-8333-333333333333'] as $bad) {
        T::ok(rejects(fn () => V::uuid($bad)), 'uuid refuses ' . json_encode($bad));
    }
    T::ok(rejects(fn () => V::uuid(5)), 'non-string');
});

t('V::name', function () {
    accepts(fn () => V::name('  Hello  ', 'n'), 'Hello', 'trims');
    accepts(fn () => V::name(null, 'n', 10, false), '', 'null optional');
    accepts(fn () => V::name('   ', 'n', 10, false), '', 'blank optional');
    T::ok(rejects(fn () => V::name(null, 'n')), 'null required');
    T::ok(rejects(fn () => V::name('   ', 'n')), 'blank required');
    T::ok(rejects(fn () => V::name(5, 'n')), 'number');
    T::ok(rejects(fn () => V::name(['a'], 'n')), 'array');
    foreach (['<b>', 'a>b', 'say "hi"', "a\x00b", "a\nb", "a\tb", "a\x7Fb", "a\rb"] as $bad) {
        T::ok(rejects(fn () => V::name($bad, 'n')), 'name refuses ' . json_encode($bad));
    }
    T::ok(rejects(fn () => V::name(str_repeat('a', 301), 'n', 300)), '301 chars');
    accepts(fn () => V::name(str_repeat('a', 300), 'n', 300), str_repeat('a', 300), '300 chars ok');
    accepts(fn () => V::name(str_repeat('é', 120), 'n', 120), str_repeat('é', 120), 'counts characters not bytes');
    accepts(fn () => V::name('Sharma & Sons (Pvt.) Ltd.', 'n'), 'Sharma & Sons (Pvt.) Ltd.', 'ordinary punctuation is fine');
});

t('V::text allows newlines, not other control characters', function () {
    accepts(fn () => V::text("line1\r\nline2\ttab", 't'), "line1\nline2\ttab", 'newline + tab');
    accepts(fn () => V::text(null, 't'), '', 'null optional');
    T::ok(rejects(fn () => V::text(null, 't', 10, true)), 'null required');
    T::ok(rejects(fn () => V::text('  ', 't', 10, true)), 'blank required');
    T::ok(rejects(fn () => V::text("a\x00b", 't')), 'NUL');
    T::ok(rejects(fn () => V::text("a\x1Bb", 't')), 'ESC');
    T::ok(rejects(fn () => V::text(str_repeat('x', 601), 't')), 'too long');
    T::ok(rejects(fn () => V::text(12, 't')), 'number');
    accepts(fn () => V::text('<b>ok</b> stored as text, escaped on output', 't'), '<b>ok</b> stored as text, escaped on output', 'angle brackets allowed in free text');
});

t('V::email / password', function () {
    accepts(fn () => V::email('  Raj@Example.COM '), 'raj@example.com', 'lower-cased and trimmed');
    foreach (['', 'x', 'a@', '@b.c', 'a b@c.d', "a@b.c\n@d.e", str_repeat('a', 250) . '@b.cc'] as $bad) {
        T::ok(rejects(fn () => V::email($bad)), 'email refuses ' . json_encode(strlen($bad) > 40 ? 'long' : $bad));
    }
    T::ok(rejects(fn () => V::email(null)), 'null');
    accepts(fn () => V::password('12345678'), '12345678', '8 chars');
    T::ok(rejects(fn () => V::password('1234567')), '7 chars');
    T::ok(rejects(fn () => V::password(str_repeat('a', 73))), '73 chars');
    accepts(fn () => V::password(str_repeat('a', 72)), str_repeat('a', 72), '72 chars');
    T::ok(rejects(fn () => V::password(12345678)), 'number');
});

t('V::gstin / pan / prefix', function () {
    accepts(fn () => V::gstin('24aaaaa0000a1z5'), '24AAAAA0000A1Z5', 'gstin upper-cased');
    accepts(fn () => V::gstin(''), '', 'gstin empty');
    accepts(fn () => V::gstin(null), '', 'gstin null');
    foreach (['24AAAAA0000A1Z', '24AAAAA0000A1Z55', '24AAAAA0000A0Z5', 'XXAAAAA0000A1Z5', '24AAAAA0000A1Z5 x'] as $bad) {
        T::ok(rejects(fn () => V::gstin($bad)), 'gstin refuses ' . json_encode($bad));
    }
    T::ok(rejects(fn () => V::gstin(12)), 'gstin number');
    accepts(fn () => V::pan('abcde1234f'), 'ABCDE1234F', 'pan');
    foreach (['ABCDE1234', 'ABCDE12345', '1BCDE1234F', 'ABCDE1234F x'] as $bad) { T::ok(rejects(fn () => V::pan($bad)), 'pan refuses ' . json_encode($bad)); }
    accepts(fn () => V::prefix('inv'), 'inv', 'prefix keeps its case');
    accepts(fn () => V::prefix(' Sm-Q '), 'Sm-Q', 'trimmed, hyphen inside');
    accepts(fn () => V::prefix('ABCDEFGH'), 'ABCDEFGH', '8 characters');
    accepts(fn () => V::prefix('A--B'), 'A--B', 'hyphens inside');
    foreach (['', 'ABCDEFGHI', '-AB', 'AB-', 'A B', "A
B", 'ab/c', 'A_B', 'Ä', '-', 'A.B'] as $bad) { T::ok(rejects(fn () => V::prefix($bad)), 'prefix refuses ' . json_encode($bad)); }
});

t('V::money is a fixed-point string, never rounded', function () {
    accepts(fn () => V::money(1250, 'm'), '1250', 'int');
    accepts(fn () => V::money('1250.50', 'm'), '1250.50', 'string 2 places');
    accepts(fn () => V::money(1250.5, 'm'), '1250.5', 'float read at 15 digits');
    accepts(fn () => V::money(0.1 + 0.2, 'm'), '0.3', 'float noise is cleaned');
    accepts(fn () => V::money('0', 'm'), '0', 'zero allowed');
    accepts(fn () => V::money('9999999999.99', 'm'), '9999999999.99', 'maximum');
    foreach (['1250.505', '-5', ' 5', '5 ', '1e3', '.5', '5.', '1,250', '₹5', 'abc', '', '007', '00.5', '10000000000', "5\n", '5.5.5', '0x10'] as $bad) {
        T::ok(rejects(fn () => V::money($bad, 'm')), 'money refuses ' . json_encode($bad));
    }
    foreach ([true, null, [], [5], -1, 1e20, NAN, INF] as $bad) {
        T::ok(rejects(fn () => V::money($bad, 'm')), 'money refuses ' . json_encode(is_float($bad) && !is_finite($bad) ? 'non-finite' : $bad));
    }
    T::ok(rejects(fn () => V::money('0', 'm', false)), 'zero refused when it must be above zero');
    T::ok(rejects(fn () => V::money('0.00', 'm', false)), '0.00 refused when it must be above zero');
    accepts(fn () => V::money('0.01', 'm', false), '0.01', 'one paisa above zero');
});

t('V::qty has at most 3 decimals', function () {
    accepts(fn () => V::qty('12.345', 'q'), '12.345', '3 places');
    accepts(fn () => V::qty(4, 'q'), '4', 'int');
    accepts(fn () => V::qty('999999.999', 'q'), '999999.999', 'max');
    foreach (['12.3456', '-1', '1000000', '1e2', ' 1', '.5', "1\n", ''] as $bad) {
        T::ok(rejects(fn () => V::qty($bad, 'q')), 'qty refuses ' . json_encode($bad));
    }
    T::ok(rejects(fn () => V::qty(null, 'q')), 'null');
});

t('V::percent', function () {
    accepts(fn () => V::percent('18', 'p'), '18', '18');
    accepts(fn () => V::percent(12.5, 'p'), '12.5', '12.5');
    accepts(fn () => V::percent('100', 'p'), '100', 'max');
    accepts(fn () => V::percent('250', 'p', 1000.0), '250', 'larger max for markup');
    foreach (['100.01', '-1', '12.345', '1e1', ' 5', '', 'abc'] as $bad) {
        T::ok(rejects(fn () => V::percent($bad, 'p')), 'percent refuses ' . json_encode($bad));
    }
    T::ok(rejects(fn () => V::percent('1001', 'p', 1000.0)), 'over the larger max');
});

t('V::date', function () {
    accepts(fn () => V::date('2026-10-14', 'd'), '2026-10-14', 'ordinary');
    accepts(fn () => V::date('2028-02-29', 'd'), '2028-02-29', 'leap day');
    foreach (['2026-02-30', '2026-13-01', '2026-00-10', '2026-10-32', '26-10-14', '2026-1-4', '2026/10/14', "2026-10-14\n", ' 2026-10-14', '2026-10-14T00:00:00', '', '1800-01-01', '2027-02-29'] as $bad) {
        T::ok(rejects(fn () => V::date($bad, 'd')), 'date refuses ' . json_encode($bad));
    }
    T::ok(rejects(fn () => V::date(20261014, 'd')), 'int');
    T::ok(rejects(fn () => V::date(null, 'd')), 'null');
});

t('V::stamp keeps microseconds and offset', function () {
    foreach (['2026-10-14T10:20:30.123456+00:00', '2026-10-14 10:20:30.123456+00', '2026-10-14T10:20:30Z', '2026-10-14T10:20:30.1+05:30', '2026-10-14T10:20:30.123456-0700'] as $good) {
        accepts(fn () => V::stamp($good), $good, 'stamp ' . $good);
    }
    foreach (['', 'yesterday', '2026-10-14', '2026-10-14T10:20:30', '2026-10-14T10:20:30.1234567+00:00', "2026-10-14T10:20:30+00:00\n", '1.1.2026', '2026-10-14T10:20:30+0'] as $bad) {
        T::ok(rejects(fn () => V::stamp($bad)), 'stamp refuses ' . json_encode($bad));
    }
    T::ok(rejects(fn () => V::stamp(null)), 'null');
    T::ok(rejects(fn () => V::stamp(1760437230)), 'unix time');
});

t('V::enum and V::bool are strict', function () {
    accepts(fn () => V::enum('draft', ['draft', 'sent'], 's'), 'draft', 'member');
    foreach (['Draft', 'draft ', 'void', '', "draft\n"] as $bad) { T::ok(rejects(fn () => V::enum($bad, ['draft', 'sent'], 's')), 'enum refuses ' . json_encode($bad)); }
    T::ok(rejects(fn () => V::enum(0, ['0'], 's')), 'enum is strict about types');
    T::ok(rejects(fn () => V::enum(null, ['a'], 's')), 'null');
    accepts(fn () => V::bool(true, 'b'), true, 'true');
    accepts(fn () => V::bool(false, 'b'), false, 'false');
    foreach ([1, 0, 'true', 'false', null, [], 'yes'] as $bad) { T::ok(rejects(fn () => V::bool($bad, 'b')), 'bool refuses ' . json_encode($bad)); }
});

t('V::only refuses unknown keys', function () {
    V::only(['a' => 1], ['a', 'b']);
    V::only([], ['a']);
    T::ok(true, 'known keys pass');
    foreach (['company_id', 'role', 'user_id', 'payable', 'cost', 'qno', 'status', 'created_by', 'updated_at'] as $key) {
        try { V::only(['a' => 1, $key => 5], ['a']); T::fail("V::only let $key through"); } catch (InvalidArgumentException $e) { T::contains($e->getMessage(), $key, 'message names the key'); }
    }
    T::ok(rejects(fn () => V::only([0 => 'x'], ['a'])), 'a list body is refused where an object is expected');
    $long = str_repeat('k', 200);
    try { V::only([$long => 1], []); } catch (InvalidArgumentException $e) { T::ok(strlen($e->getMessage()) < 120, 'a huge key name is cut in the message'); }
});

t('V::like cannot add a PostgREST filter', function () {
    T::eq(V::like('abc'), '*abc*', 'plain');
    foreach (['x),status.eq.void,(a', 'a,b', 'a(b)c', 'a*b', 'a%b', 'a\\b', 'a"b', "a\nb", 'x" ,or(a.eq.1'] as $evil) {
        $v = V::like($evil);
        T::ok(preg_match('/[,()"%\\\\\n]/', substr($v, 1, -1)) !== 1, 'like strips reserved characters from ' . json_encode($evil) . ' -> ' . $v);
        T::ok(substr_count($v, '*') === 2, 'only our own wildcards remain in ' . $v);
    }
    T::eq(strlen(V::like(str_repeat('a', 500))), 62, 'cut at 60 characters');
});

t('V::priceCells', function () {
    [$set, $clear] = V::priceCells([['brand_id' => 1, 'product_id' => 2, 'unit_cost' => '12.50'], ['brand_id' => 1, 'product_id' => 3, 'unit_cost' => null]]);
    T::eq($set, [['brand_id' => 1, 'product_id' => 2, 'unit_cost' => '12.50']], 'set');
    T::eq($clear, [[1, 3]], 'clear');
    foreach ([[], 'x', [['brand_id' => 1, 'product_id' => 2, 'unit_cost' => '1'], ['brand_id' => 1, 'product_id' => 2, 'unit_cost' => '2']],
              [['brand_id' => 1, 'product_id' => 2, 'unit_cost' => '1', 'x' => 1]], [['brand_id' => 0, 'product_id' => 2, 'unit_cost' => 1]],
              [['brand_id' => 1, 'product_id' => 2, 'unit_cost' => '-1']], [5], ['a' => ['brand_id' => 1, 'product_id' => 1, 'unit_cost' => 1]]] as $bad) {
        T::ok(rejects(fn () => V::priceCells($bad)), 'priceCells refuses ' . json_encode($bad));
    }
    $many = array_map(fn ($i) => ['brand_id' => 1, 'product_id' => $i + 1, 'unit_cost' => 1], range(1, 1001));
    T::ok(rejects(fn () => V::priceCells($many)), '1001 cells');
});

t('V::page', function () {
    $_GET = [];
    T::eq(V::page(), [50, 0], 'defaults');
    $_GET = ['limit' => '200', 'offset' => '10'];
    T::eq(V::page(), [200, 10], 'explicit');
    foreach ([['limit' => '201'], ['limit' => '0'], ['limit' => 'x'], ['offset' => '-1'], ['limit' => '1e2'], ['offset' => '1.5']] as $bad) {
        $_GET = $bad;
        T::ok(rejects(fn () => V::page()), 'page refuses ' . json_encode($bad));
    }
    $_GET = [];
});
