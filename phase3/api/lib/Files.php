<?php
declare(strict_types=1);

// DRAFT (Phase 3). Not deployed, not executed. New lib file for the Estimator API.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Uploaded files: validation, and the private Supabase Storage bucket (decision E8).
 *
 * The bucket `estimator-files` is private. Every call here carries the signed-in
 * user's own JWT, so the storage policies of migration 150000 are the second
 * layer. Files are streamed to the browser BY THIS API (stream()): no Supabase
 * URL and no signed link ever reaches the browser.
 *
 * Validation (all on the server; the browser's checks are a courtesy):
 *   - size: logo 1 MB, documents 5 MB (bucket limit 5 MB as well)
 *   - type: decided from the file's own bytes (finfo), never from the name or the
 *     browser's Content-Type; only PNG, JPEG, WebP and (documents) PDF; no SVG
 *   - images must decode (getimagesize) and stay within 4000 x 4000 px
 *   - the stored name is a fresh uuid + the extension WE chose; the original file
 *     name is kept only as the `title` text (escaped on output)
 */
final class Files
{
    public static function uuid(): string
    {
        $b = random_bytes(16);
        $b[6] = chr((ord($b[6]) & 0x0F) | 0x40);
        $b[8] = chr((ord($b[8]) & 0x3F) | 0x80);
        $h = bin2hex($b);
        return substr($h, 0, 8) . '-' . substr($h, 8, 4) . '-' . substr($h, 12, 4) . '-' . substr($h, 16, 4) . '-' . substr($h, 20, 12);
    }

    /**
     * @param array<string,mixed>|null $upload an entry of $_FILES
     * @param array<string,string> $types mime => extension that are accepted
     * @return array{bytes:string, mime:string, ext:string, sha256:string, size:int, name:string}
     */
    public static function checkUpload(?array $upload, array $types, int $maxBytes, bool $imageOnly): array
    {
        if ($upload === null || ($upload['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file((string) ($upload['tmp_name'] ?? ''))) {
            throw new InvalidArgumentException('Choose a file to upload');
        }
        $size = (int) ($upload['size'] ?? 0);
        if ($size < 1 || $size > $maxBytes) {
            throw new InvalidArgumentException('The file must be between 1 byte and ' . intdiv($maxBytes, 1048576) . ' MB');
        }
        $bytes = file_get_contents((string) $upload['tmp_name']);
        if ($bytes === false || strlen($bytes) !== $size) {
            throw new InvalidArgumentException('The file could not be read');
        }
        $mime = (string) (new finfo(FILEINFO_MIME_TYPE))->buffer($bytes);
        if (!isset($types[$mime])) {
            throw new InvalidArgumentException('Only ' . implode(', ', array_values(array_unique($types))) . ' files are accepted');
        }
        if ($imageOnly || str_starts_with($mime, 'image/')) {
            $info = @getimagesizefromstring($bytes);
            if ($info === false || $info[0] > 4000 || $info[1] > 4000 || $info[0] < 1 || $info[1] < 1) {
                throw new InvalidArgumentException('The image could not be read, or is larger than 4000 x 4000 pixels');
            }
        }
        if ($mime === 'application/pdf' && !str_starts_with($bytes, '%PDF-')) {
            throw new InvalidArgumentException('That is not a valid PDF');
        }
        $name = (string) ($upload['name'] ?? 'file');
        $name = preg_replace('/[\x00-\x1F\x7F<>"\\\\\/]/', '', $name) ?? 'file';
        return ['bytes' => $bytes, 'mime' => $mime, 'ext' => $types[$mime], 'sha256' => hash('sha256', $bytes),
                'size' => $size, 'name' => mb_substr(trim($name) !== '' ? trim($name) : 'file', 0, 200)];
    }

    /** PUT the object with the user's token. Never overwrites (x-upsert: false). */
    public static function put(string $path, string $bytes, string $mime, ?string $token): void
    {
        self::checkPath($path);
        $res = Supabase::storageRequest('POST', 'object/estimator-files/' . $path, $bytes, $token, ['Content-Type: ' . $mime, 'x-upsert: false']);
        if ($res['status'] >= 400) {
            throw new RuntimeException('The file could not be stored (status ' . $res['status'] . ')');
        }
    }

    public static function remove(string $path, ?string $token): void
    {
        self::checkPath($path);
        $res = Supabase::storageRequest('DELETE', 'object/estimator-files/' . $path, null, $token, []);
        if ($res['status'] >= 400 && $res['status'] !== 404) {
            error_log('[estimator] storage delete failed for ' . $path . ': ' . $res['status']);   // an orphan object is harmless; a lost request is not worth failing for
        }
    }

    /** Ends the request with the object's bytes (inline for images, attachment for PDFs). */
    public static function stream(string $path, ?string $token, string $cacheControl = 'private, no-store', ?string $downloadName = null): never
    {
        self::checkPath($path);
        $res = Supabase::storageRequest('GET', 'object/authenticated/estimator-files/' . $path, null, $token, []);
        if ($res['status'] === 404 || $res['status'] === 400) {
            Http::fail(404, 'That file no longer exists');
        }
        if ($res['status'] >= 400) {
            throw new RuntimeException('The file could not be read (status ' . $res['status'] . ')');
        }
        $body = (string) $res['raw'];
        $mime = (string) (new finfo(FILEINFO_MIME_TYPE))->buffer($body);
        if (!in_array($mime, ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'], true)) {
            Http::fail(404, 'That file no longer exists');       // defence in depth: never serve anything else
        }
        http_response_code(200);
        header('Content-Type: ' . $mime);
        header('X-Content-Type-Options: nosniff');
        header("Content-Security-Policy: default-src 'none'; sandbox");
        header('Cache-Control: ' . $cacheControl);
        $safe = preg_replace('/[^A-Za-z0-9._-]/', '_', $downloadName ?? 'file') ?? 'file';
        header('Content-Disposition: ' . ($mime === 'application/pdf' ? 'attachment' : 'inline') . '; filename="' . $safe . '"');
        header('Content-Length: ' . strlen($body));
        echo $body;
        exit;
    }

    private static function checkPath(string $path): void
    {
        if (preg_match('#^\d{1,18}/(logo|customers/\d{1,18})/[0-9a-f-]{36}\.(pdf|png|jpg|webp)\z#', $path) !== 1) {
            throw new InvalidArgumentException('Not a valid file path');
        }
    }
}
