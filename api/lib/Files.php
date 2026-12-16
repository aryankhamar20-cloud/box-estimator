<?php
declare(strict_types=1);

// Defence in depth: .htaccess is not honoured by every server (nginx, or
// Apache with AllowOverride off). Reaching this file directly by URL yields
// a 404 rather than anything useful.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Uploaded files: validation, and the private Supabase Storage bucket (decision E8).
 *
 * The bucket `estimator-files` is private. Every call here carries the signed-in
 * user's own JWT, so the storage policies are the second layer. Files are
 * streamed to the browser BY THIS API (stream()): no Supabase URL and no signed
 * link ever reaches the browser.
 *
 * Validation (all on the server; the browser's checks are a courtesy):
 *   - size: logo 1 MB, documents 5 MB (the bucket limit is 5 MB as well), a BOM cover image 200 KB and 1000 px
 *   - type: decided from the file's own bytes (finfo), never from the name or the
 *     browser's Content-Type; only PNG, JPEG, WebP and (documents) PDF; no SVG
 *   - images: the header must be readable, at most 4000 x 4000 px, no bytes after
 *     the end of the image (a "PNG with a script appended"), no script markers
 *   - PDFs: must start with %PDF-, no scripts, launch actions or embedded files
 *   - the stored name is a fresh uuid + the extension WE chose; the original file
 *     name is kept only as the `title` text (escaped on output)
 */
final class Files
{
    public const MAX_PIXELS = 4000;
    public const COVER_MAX_BYTES = 204800;     // BOM cover image: the browser aims at 150 KB (js/bom-image.js)
    public const COVER_MAX_SIDE = 1000;        // ... and at 800 px on the long side

    public static function uuid(): string
    {
        $b = random_bytes(16);
        $b[6] = chr((ord($b[6]) & 0x0F) | 0x40);
        $b[8] = chr((ord($b[8]) & 0x3F) | 0x80);
        $h = bin2hex($b);
        return substr($h, 0, 8) . '-' . substr($h, 8, 4) . '-' . substr($h, 12, 4) . '-' . substr($h, 16, 4) . '-' . substr($h, 20, 12);
    }

    /**
     * The upload from $_FILES, read and inspected.
     *
     * @param array<string,mixed>|null $upload an entry of $_FILES
     * @param array<string,string> $types mime => extension that are accepted
     * @return array{bytes:string, mime:string, ext:string, sha256:string, size:int, name:string}
     */
    public static function checkUpload(?array $upload, array $types, int $maxBytes, bool $imageOnly): array
    {
        if (is_array($upload) && (!is_string($upload['tmp_name'] ?? null) || !is_int($upload['error'] ?? null) || !is_string($upload['name'] ?? null))) {
            throw new InvalidArgumentException('Send exactly one file');      // file[]=a&file[]=b arrives as arrays
        }
        $error = is_array($upload) ? ($upload['error'] ?? UPLOAD_ERR_NO_FILE) : UPLOAD_ERR_NO_FILE;
        if ($error === UPLOAD_ERR_INI_SIZE || $error === UPLOAD_ERR_FORM_SIZE) {
            throw new InvalidArgumentException('The file must be between 1 byte and ' . self::sizeText($maxBytes));
        }
        if ($upload === null || $error !== UPLOAD_ERR_OK || !is_uploaded_file((string) ($upload['tmp_name'] ?? ''))) {
            throw new InvalidArgumentException('Choose a file to upload');
        }
        $size = (int) ($upload['size'] ?? 0);
        if ($size < 1 || $size > $maxBytes) {
            throw new InvalidArgumentException('The file must be between 1 byte and ' . self::sizeText($maxBytes));
        }
        $bytes = file_get_contents((string) $upload['tmp_name']);
        if ($bytes === false) {
            throw new InvalidArgumentException('The file could not be read');
        }
        return self::inspect($bytes, (string) ($upload['name'] ?? 'file'), $types, $maxBytes, $imageOnly);
    }

    /**
     * Decides whether these bytes are an acceptable file. Pure: no upload needed,
     * so the tests attack it directly.
     *
     * @param array<string,string> $types mime => extension that are accepted
     * @return array{bytes:string, mime:string, ext:string, sha256:string, size:int, name:string}
     */
    public static function inspect(string $bytes, string $originalName, array $types, int $maxBytes, bool $imageOnly): array
    {
        $size = strlen($bytes);
        if ($size < 1 || $size > $maxBytes) {
            throw new InvalidArgumentException('The file must be between 1 byte and ' . self::sizeText($maxBytes));
        }
        $mime = (string) (new finfo(FILEINFO_MIME_TYPE))->buffer($bytes);
        if (!isset($types[$mime]) || $mime === 'image/svg+xml') {
            throw new InvalidArgumentException('Only ' . implode(', ', array_values(array_unique($types))) . ' files are accepted');
        }
        if ($imageOnly && !str_starts_with($mime, 'image/')) {
            throw new InvalidArgumentException('Only an image is accepted here');
        }
        if (str_starts_with($mime, 'image/')) {
            self::checkImage($bytes, $mime);
        } elseif ($mime === 'application/pdf') {
            if (!str_starts_with($bytes, '%PDF-')) {
                throw new InvalidArgumentException('That is not a valid PDF');
            }
            if (preg_match('#/(JavaScript|JS|Launch|EmbeddedFile|OpenAction|AA)\b#', $bytes) === 1) {
                throw new InvalidArgumentException('PDFs with scripts or attachments are not accepted. Save it as a plain PDF.');
            }
        }
        $name = preg_replace('/[\x00-\x1F\x7F<>"\\\\\/]/', '', basename(str_replace('\\', '/', $originalName))) ?? 'file';
        return ['bytes' => $bytes, 'mime' => $mime, 'ext' => $types[$mime], 'sha256' => hash('sha256', $bytes),
                'size' => $size, 'name' => mb_substr(trim($name) !== '' ? trim($name) : 'file', 0, 200)];
    }

    private static function sizeText(int $bytes): string
    {
        return $bytes >= 1048576 ? intdiv($bytes, 1048576) . ' MB' : intdiv($bytes, 1024) . ' KB';
    }

    /** A BOM cover image must already be small in pixels too (it is checked by inspect() before this). */
    public static function checkCoverSide(string $bytes): void
    {
        $info = @getimagesizefromstring($bytes);
        if ($info === false || max($info[0], $info[1]) > self::COVER_MAX_SIDE) {
            throw new InvalidArgumentException('A cover image can be at most ' . self::COVER_MAX_SIDE . ' pixels wide or high');
        }
    }

    private static function checkImage(string $bytes, string $mime): void
    {
        $info = @getimagesizefromstring($bytes);
        $expected = ['image/png' => IMAGETYPE_PNG, 'image/jpeg' => IMAGETYPE_JPEG, 'image/webp' => IMAGETYPE_WEBP][$mime] ?? null;
        if ($info === false || $expected === null || $info[2] !== $expected
            || $info[0] < 1 || $info[1] < 1 || $info[0] > self::MAX_PIXELS || $info[1] > self::MAX_PIXELS) {
            throw new InvalidArgumentException('The image could not be read, or is larger than ' . self::MAX_PIXELS . ' x ' . self::MAX_PIXELS . ' pixels');
        }
        if (!self::endsCleanly($bytes, $mime)) {
            throw new InvalidArgumentException('The image file is damaged or has extra data after the picture');
        }
        if (preg_match('/<\s*(script|html|iframe)|<\?php/i', $bytes) === 1) {
            throw new InvalidArgumentException('The image file contains script text and is not accepted');
        }
    }

    /** No bytes after the picture's own end marker (a polyglot would hide its payload there). */
    private static function endsCleanly(string $b, string $mime): bool
    {
        $n = strlen($b);
        if ($mime === 'image/png') {
            $pos = 8;
            for ($i = 0; $i < 100000 && $pos + 12 <= $n; $i++) {
                $len = unpack('N', substr($b, $pos, 4))[1];
                $type = substr($b, $pos + 4, 4);
                $pos += 12 + $len;
                if ($type === 'IEND') {
                    return $pos === $n;
                }
                if ($pos > $n) {
                    return false;
                }
            }
            return false;
        }
        if ($mime === 'image/jpeg') {
            $end = strrpos($b, "\xFF\xD9");
            return $end !== false && $n - ($end + 2) <= 16 && trim(substr($b, $end + 2), "\0 \r\n") === '';
        }
        if ($mime === 'image/webp') {
            $riff = unpack('V', substr($b, 4, 4))[1] + 8;
            return $riff === $n || $riff + 1 === $n;
        }
        return false;
    }

    /** PUT the object with the user's token. Never overwrites (x-upsert: false). */
    public static function put(string $path, string $bytes, string $mime, ?string $token, ?int $company = null): void
    {
        self::checkPath($path, $company);
        $res = Supabase::storageRequest('POST', 'object/estimator-files/' . $path, $bytes, $token, ['Content-Type: ' . $mime, 'x-upsert: false']);
        if ($res['status'] >= 400) {
            throw new RuntimeException('The file could not be stored (status ' . $res['status'] . ')');
        }
    }

    public static function remove(string $path, ?string $token, ?int $company = null): void
    {
        self::checkPath($path, $company);
        try {
            $res = Supabase::storageRequest('DELETE', 'object/estimator-files/' . $path, null, $token, []);
            if ($res['status'] >= 400 && $res['status'] !== 404) {
                error_log('[estimator] storage delete failed for ' . $path . ': ' . $res['status']);
            }
        } catch (Throwable $e) {
            error_log('[estimator] storage delete failed for ' . $path . ': ' . $e->getMessage());   // an orphan object is harmless; a lost request is not worth failing for
        }
    }

    /** Ends the request with the object's bytes (inline for images, attachment for PDFs). */
    public static function stream(string $path, ?string $token, string $cacheControl = 'private, no-store', ?string $downloadName = null, ?int $company = null): never
    {
        self::checkPath($path, $company);
        $res = Supabase::storageRequest('GET', 'object/authenticated/estimator-files/' . $path, null, $token, []);
        if ($res['status'] === 404 || $res['status'] === 400) {
            Http::fail(404, 'That file no longer exists');
        }
        if ($res['status'] >= 400) {
            throw new RuntimeException('The file could not be read (status ' . $res['status'] . ')');
        }
        $body = $res['raw'];
        $mime = (string) (new finfo(FILEINFO_MIME_TYPE))->buffer($body);
        if (!in_array($mime, ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'], true)) {
            Http::fail(404, 'That file no longer exists');       // defence in depth: never serve anything else
        }
        http_response_code(200);
        header('Content-Type: ' . $mime);
        header('X-Content-Type-Options: nosniff');
        header("Content-Security-Policy: default-src 'none'; sandbox");
        header('Cross-Origin-Resource-Policy: same-origin');
        header('Cache-Control: ' . $cacheControl);
        $safe = preg_replace('/[^A-Za-z0-9._-]/', '_', $downloadName ?? 'file') ?? 'file';
        header('Content-Disposition: ' . ($mime === 'application/pdf' ? 'attachment' : 'inline') . '; filename="' . $safe . '"');
        header('Content-Length: ' . strlen($body));
        echo $body;
        exit;
    }

    /**
     * Only `<company>/logo/<uuid>.<ext>`, `<company>/bom/<uuid>.<ext>` and `<company>/customers/<id>/<uuid>.<ext>`;
     * with $company given, the first segment must be that company (a stored path
     * can never lead into another company's folder).
     */
    public static function checkPath(string $path, ?int $company = null): void
    {
        if (preg_match('#^([1-9]\d{0,17})/(logo|bom|customers/[1-9]\d{0,17})/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(pdf|png|jpg|webp)\z#', $path, $m) !== 1) {
            throw new InvalidArgumentException('Not a valid file path');
        }
        if ($company !== null && (int) $m[1] !== $company) {
            throw new InvalidArgumentException('Not a valid file path');
        }
    }
}
