<?php
declare(strict_types=1);

// Files.php: inspect() and checkPath() attacked directly (TEST_PLAN T11-01, T11-02, T11-03, T11-06). In-process.

const LOGO_TYPES = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'];
const DOC_TYPES = ['application/pdf' => 'pdf', 'image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'];

function inspectRefused(string $bytes, string $name, array $types, int $max, bool $imageOnly, string $why): void
{
    try {
        Files::inspect($bytes, $name, $types, $max, $imageOnly);
        T::fail("accepted but must be refused: $why");
    } catch (InvalidArgumentException) {
        T::ok(true, $why);
    }
}

t('Files: good images and PDFs are accepted with the extension WE choose', function () {
    $png = Files::inspect(Samples::png(300, 200), 'logo.png', LOGO_TYPES, 1048576, true);
    T::eq([$png['mime'], $png['ext'], $png['size']], ['image/png', 'png', strlen(Samples::png(300, 200))], 'png');
    T::eq($png['sha256'], hash('sha256', Samples::png(300, 200)), 'sha256 of the bytes');
    $jpg = Files::inspect(Samples::jpeg(300, 200), 'photo.JPEG', LOGO_TYPES, 1048576, true);
    T::eq([$jpg['mime'], $jpg['ext']], ['image/jpeg', 'jpg'], 'jpeg is stored as .jpg');
    $web = Files::inspect(Samples::webp(300, 200), 'x.webp', LOGO_TYPES, 1048576, true);
    T::eq($web['ext'], 'webp', 'webp');
    $pdf = Files::inspect(Samples::pdf(), 'gst.pdf', DOC_TYPES, 5242880, false);
    T::eq([$pdf['mime'], $pdf['ext']], ['application/pdf', 'pdf'], 'pdf');
    $edge = Files::inspect(Samples::png(4000, 4000), 'big.png', LOGO_TYPES, 1048576, true);
    T::eq($edge['mime'], 'image/png', '4000 x 4000 is the largest accepted');
});

t('Files: the type comes from the bytes, never from the name', function () {
    inspectRefused(Samples::svg(), 'logo.png', LOGO_TYPES, 1048576, true, 'SVG renamed .png');
    inspectRefused(Samples::svg(), 'logo.svg', DOC_TYPES, 5242880, false, 'SVG as a document');
    inspectRefused('<html><body><script>alert(1)</script></body></html>', 'logo.png', LOGO_TYPES, 1048576, true, 'HTML named .png');
    inspectRefused('<?php system($_GET["c"]); ?>', 'shell.php.png', LOGO_TYPES, 1048576, true, 'PHP named shell.php.png');
    inspectRefused('<?php system($_GET["c"]); ?>', 'shell.png.php', LOGO_TYPES, 1048576, true, 'PHP named shell.png.php');
    inspectRefused("GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;", 'logo.png', LOGO_TYPES, 1048576, true, 'GIF named .png');
    inspectRefused(Samples::pdf(), 'logo.png', LOGO_TYPES, 1048576, true, 'PDF where only images are allowed');
    inspectRefused("PK\x03\x04\x14\x00\x00\x00\x08\x00" . str_repeat("\x00", 64), 'doc.pdf', DOC_TYPES, 5242880, false, 'ZIP named .pdf');
    inspectRefused("PK\x03\x04\x14\x00\x00\x00\x08\x00" . str_repeat("\x00", 64), 'doc.docx', DOC_TYPES, 5242880, false, 'Office/ZIP file');
    inspectRefused("This is a text file.\nHello", 'letter.pdf', DOC_TYPES, 5242880, false, 'a text file named x.pdf');
    inspectRefused("MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00" . str_repeat("\x00", 64), 'a.png', LOGO_TYPES, 1048576, true, 'Windows executable named .png');
    inspectRefused('#!/bin/sh' . "\n" . 'rm -rf /', 'a.png', LOGO_TYPES, 1048576, true, 'shell script named .png');
    inspectRefused(str_repeat("\x00", 100), 'a.png', LOGO_TYPES, 1048576, true, 'null bytes');
});

t('Files: empty and oversize', function () {
    inspectRefused('', 'a.png', LOGO_TYPES, 1048576, true, 'empty file');
    inspectRefused(str_repeat('A', 1048577), 'a.png', LOGO_TYPES, 1048576, true, 'logo 1 MB + 1 byte of anything');
    $limit = Samples::pngOfSize(1048576);
    T::eq(strlen($limit), 1048576, 'sample is exactly 1 MB');
    $ok = Files::inspect($limit, 'a.png', LOGO_TYPES, 1048576, true);
    T::eq($ok['size'], 1048576, 'exactly 1 MB passes');
    inspectRefused(Samples::pngOfSize(1048577), 'a.png', LOGO_TYPES, 1048576, true, 'a real PNG of 1 MB + 1 byte');
    inspectRefused(Samples::pngOfSize(5242881), 'a.png', DOC_TYPES, 5242880, false, 'a document of 5 MB + 1 byte');
    $five = Files::inspect(Samples::pngOfSize(5242880), 'a.png', DOC_TYPES, 5242880, false);
    T::eq($five['size'], 5242880, 'exactly 5 MB passes for a document');
});

t('Files: pixel limits and bomb headers', function () {
    inspectRefused(Samples::png(4001, 10), 'a.png', LOGO_TYPES, 1048576, true, 'png 4001 px wide');
    inspectRefused(Samples::png(10, 4001), 'a.png', LOGO_TYPES, 1048576, true, 'png 4001 px high');
    inspectRefused(Samples::png(65535, 65535), 'a.png', LOGO_TYPES, 1048576, true, 'decompression-bomb header 65535 x 65535');
    inspectRefused(Samples::png(0, 10), 'a.png', LOGO_TYPES, 1048576, true, 'png 0 wide');
    inspectRefused(Samples::jpeg(4001, 10), 'a.jpg', LOGO_TYPES, 1048576, true, 'jpeg 4001 px wide');
    inspectRefused(Samples::jpeg(60000, 60000), 'a.jpg', DOC_TYPES, 5242880, false, 'jpeg bomb header as a document');
    inspectRefused(Samples::webp(4001, 10), 'a.webp', LOGO_TYPES, 1048576, true, 'webp 4001 px wide');
    inspectRefused("\x89PNG\r\n\x1a\n", 'a.png', LOGO_TYPES, 1048576, true, 'a PNG signature and nothing else');
    inspectRefused(substr(Samples::png(), 0, 40), 'a.png', LOGO_TYPES, 1048576, true, 'a truncated PNG');
});

t('Files: polyglots (a picture with something hidden after or inside it)', function () {
    inspectRefused(Samples::png(1, 1, 0, '<script>alert(1)</script>'), 'a.png', LOGO_TYPES, 1048576, true, 'PNG with a script appended after IEND');
    inspectRefused(Samples::png(1, 1, 0, '<?php system($_GET[0]);'), 'a.png', LOGO_TYPES, 1048576, true, 'PNG with PHP appended');
    inspectRefused(Samples::png(1, 1, 0, "\0"), 'a.png', LOGO_TYPES, 1048576, true, 'PNG with a single extra byte');
    inspectRefused(Samples::jpeg(1, 1, '', '<?php echo 1; ?>'), 'a.jpg', LOGO_TYPES, 1048576, true, 'JPEG with PHP after EOI');
    inspectRefused(Samples::jpeg(1, 1, '<?php echo 1; ?>'), 'a.jpg', LOGO_TYPES, 1048576, true, 'JPEG with PHP in a comment');
    inspectRefused(Samples::jpeg(1, 1, '<script>alert(1)</script>'), 'a.jpg', LOGO_TYPES, 1048576, true, 'JPEG with a script in a comment');
    inspectRefused(Samples::webp(1, 1, '<script>alert(1)</script>'), 'a.webp', LOGO_TYPES, 1048576, true, 'WebP with a script appended');
    inspectRefused(Samples::pdf('/OpenAction << /S /JavaScript /JS (app.alert(1)) >>'), 'a.pdf', DOC_TYPES, 5242880, false, 'PDF with JavaScript');
    inspectRefused(Samples::pdf('/AA << /O << /S /Launch /F (cmd.exe) >> >>'), 'a.pdf', DOC_TYPES, 5242880, false, 'PDF with a launch action');
    inspectRefused(Samples::pdf('/Names << /EmbeddedFiles 5 0 R /EmbeddedFile >>'), 'a.pdf', DOC_TYPES, 5242880, false, 'PDF with an embedded file');
    inspectRefused("   %PDF-1.4\n1 0 obj<<>>endobj\n", 'a.pdf', DOC_TYPES, 5242880, false, 'PDF that does not start with %PDF-');
});

t('Files: the original name is only a harmless title', function () {
    foreach ([
        ['../../etc/passwd.png', 'passwd.png'], ['..\\..\\windows\\win.ini.png', 'win.ini.png'], ['/abs/path/logo.png', 'logo.png'],
        ["na\x00me.png", 'name.png'], ['<img src=x onerror=alert(1)>.png', 'img src=x onerror=alert(1).png'], ['say "hi".png', 'say hi.png'],
        ['', 'file'], ['   ', 'file'], ['/', 'file'],
    ] as [$given, $want]) {
        $r = Files::inspect(Samples::png(), $given, LOGO_TYPES, 1048576, true);
        T::eq($r['name'], $want, 'name ' . json_encode($given));
        T::ok(preg_match('/[<>"\\\\\/\x00-\x1F]/', $r['name']) !== 1, 'no path, tag or control character survives');
    }
    $long = Files::inspect(Samples::png(), str_repeat('é', 400) . '.png', LOGO_TYPES, 1048576, true);
    T::ok(mb_strlen($long['name']) <= 200, 'name cut at 200 characters');
});

t('Files::checkPath allows only this company\'s uuid-named objects', function () {
    $u = '3f2504e0-4f89-4d3a-9a0c-0305e82c3301';
    foreach (["1/logo/$u.png", "1/logo/$u.jpg", "1/logo/$u.webp", "12/customers/5/$u.pdf", "999999999999999999/customers/7/$u.png"] as $good) {
        Files::checkPath($good);
        T::ok(true, "path ok $good");
    }
    Files::checkPath("1/logo/$u.png", 1);
    foreach (["1/logo/../2/logo/$u.png", "../1/logo/$u.png", "/1/logo/$u.png", "1//logo/$u.png", "1/logo/$u.svg", "1/logo/$u.php", "1/logo/$u.png.php", "1/logo/$u.png\n",
              "1/logo/$u.PNG", '1/logo/evil.png', "01/logo/$u.png", "0/logo/$u.png", "1/other/$u.png", "1/customers/$u.png", "1/customers/0/$u.png", "1/logo/" . strtoupper($u) . '.png',
              "1/logo/{$u}x.png", "1/logo/3f2504e0-4f89-1d3a-9a0c-0305e82c3301.png", "1/logo/$u.png/../..", "1/logo/\0$u.png", 'C:\\1\\logo\\x.png', "1/logo/%2e%2e/$u.png", ''] as $bad) {
        T::ok(rejects(fn () => Files::checkPath($bad)), 'checkPath refuses ' . json_encode($bad));
    }
    T::ok(rejects(fn () => Files::checkPath("2/logo/$u.png", 1)), 'another company\'s folder is refused when a company is given');
    T::ok(rejects(fn () => Files::checkPath("12/logo/$u.png", 1)), 'company 12 is not company 1');
    $a = Files::uuid(); $b = Files::uuid();
    T::ok(preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\z/', $a) === 1, 'uuid v4 shape');
    T::ok($a !== $b, 'uuids differ');
    Files::checkPath("1/logo/$a.png");
    T::ok(true, 'a fresh uuid passes checkPath');
});
