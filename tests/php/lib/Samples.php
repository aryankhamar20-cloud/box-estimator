<?php
declare(strict_types=1);

/** Hand-built sample files (no GD needed): valid images and the attack files of TEST_PLAN T11. */
final class Samples
{
    private static function chunk(string $type, string $data): string
    {
        return pack('N', strlen($data)) . $type . $data . pack('N', crc32($type . $data));
    }

    /** A PNG with the given header size; $pad adds a tEXt chunk of that many bytes, $tail goes after IEND. */
    public static function png(int $w = 1, int $h = 1, int $pad = 0, string $tail = ''): string
    {
        $ihdr = pack('NNCCCCC', $w, $h, 8, 2, 0, 0, 0);
        $idat = gzcompress(str_repeat("\0", 4), 9);
        $out = "\x89PNG\r\n\x1a\n" . self::chunk('IHDR', $ihdr) . self::chunk('IDAT', (string) $idat);
        if ($pad > 0) { $out .= self::chunk('tEXt', 'k' . "\0" . str_repeat('x', max(0, $pad - 12 - 2))); }
        return $out . self::chunk('IEND', '') . $tail;
    }

    /** A PNG of exactly $size bytes (the extra chunk is exactly $pad bytes long). */
    public static function pngOfSize(int $size): string
    {
        return self::png(1, 1, $size - strlen(self::png()));
    }

    public static function jpeg(int $w = 1, int $h = 1, string $comment = '', string $tail = ''): string
    {
        $com = $comment === '' ? '' : "\xFF\xFE" . pack('n', strlen($comment) + 2) . $comment;
        return "\xFF\xD8\xFF\xE0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00" . $com
            . "\xFF\xC0\x00\x11\x08" . pack('nn', $h, $w) . "\x03\x01\x22\x00\x02\x11\x01\x03\x11\x01" . "\xFF\xD9" . $tail;
    }

    public static function webp(int $w = 1, int $h = 1, string $tail = ''): string
    {
        $vp8x = 'VP8X' . pack('V', 10) . "\x00\x00\x00\x00" . substr(pack('V', $w - 1), 0, 3) . substr(pack('V', $h - 1), 0, 3);
        $body = 'WEBP' . $vp8x;
        return 'RIFF' . pack('V', strlen($body)) . $body . $tail;
    }

    public static function pdf(string $extra = ''): string
    {
        return "%PDF-1.4\n1 0 obj\n<< /Type /Catalog $extra >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n";
    }

    public static function svg(): string
    {
        return '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script><rect width="10" height="10"/></svg>';
    }
}
