<?php
declare(strict_types=1);

// BOM cover image (migration 20261216100000): GET bom-images, GET / POST / DELETE bom-templates/{id}/image. One private picture per
// template, small (webp / jpeg, 200 KB, 1000 px), written by admin / manager, read by every member of the company and by nobody else.
// The SQL rules themselves are in db/tests/src/09_bom_images.sql; here the PHP layer.

const IMG_T0 = '2026-10-01T00:00:00.000000+00:00';

function imgSeed(): void
{
    $t = static fn (int $id, int $company, string $name): array => ['id' => $id, 'company_id' => $company, 'code' => null, 'name' => $name, 'group_id' => null, 'specs' => '', 'tags' => [], 'is_active' => true, 'updated_at' => IMG_T0];
    Env::ctl('seed', ['tables' => ['bom_templates' => [$t(1, 1, 'DCDB 2IN2OUT'), $t(2, 1, 'ACDB'), $t(3, 2, 'Beta template')]]]);
}

function imgUpload(Client $c, int $id, string $bytes, string $mime = 'image/webp', ?string $stamp = null): Res
{
    return $c->upload("bom-templates/$id/image", $bytes, $mime === 'image/jpeg' ? 'cover.jpg' : 'cover.webp', $mime, ['expected_updated_at' => $stamp ?? imgRow($id)['updated_at']]);
}

function imgRow(int $id): array
{
    foreach (Env::state()['tables']['bom_templates'] ?? [] as $r) { if ($r['id'] === $id) { return $r; } }
    return [];
}

/** @return string[] the stored objects of BOM images */
function imgObjects(): array
{
    return array_values(array_filter(array_keys(Env::state()['storage'] ?? []), static fn (string $p): bool => str_contains($p, '/bom/')));
}

t('bom image: upload, list, serve, replace removes the old file, remove', function () {
    imgSeed();
    $m = Env::as('manager');
    T::eq($m->get('bom-images')->json(), [], 'no template has a picture yet');
    T::status($m->get('bom-templates/1/image'), 404, 'no picture to serve');

    $first = Samples::webp(800, 600);
    $r = imgUpload($m, 1, $first);
    T::status($r, 201, 'upload');
    T::eq(array_keys($r->json()), ['id', 'v', 'updated_at'], 'keys of the answer');
    T::ok(preg_match('#^1/bom/[0-9a-f-]{36}\.webp\z#', (string) imgRow(1)['image_path']) === 1, 'stored under the company, with our own name');
    T::eq(imgObjects(), [imgRow(1)['image_path']], 'one object');
    T::lacks($r->raw, '/bom/', 'the storage path is not told');
    $list = $m->get('bom-images');
    T::eq($list->json(), [['id' => 1, 'v' => $r->json()['v']]], 'the list names the template and the version');
    T::lacks($list->raw, '/bom/', 'and no path');

    $m->company = null;                                   // an <img> sends no X-Estimator-Company header
    $g = $m->get('bom-templates/1/image?v=' . $r->json()['v']);
    $m->company = 1;
    T::status($g, 200, 'served to an <img>');
    T::eq($g->raw, $first, 'the bytes that were sent');
    T::eq($g->headers['content-type'] ?? '', 'image/webp', 'type from the bytes');
    T::ok(str_contains($g->headers['cache-control'] ?? '', 'private'), 'private cache only');

    $old = imgRow(1)['image_path'];
    $r2 = imgUpload($m, 1, Samples::jpeg(640, 480), 'image/jpeg');
    T::status($r2, 201, 'replace with a JPEG');
    T::eq(imgObjects(), [imgRow(1)['image_path']], 'the old file is removed');
    T::ok(imgRow(1)['image_path'] !== $old && $r2->json()['v'] !== $r->json()['v'], 'a new name and version');

    $d = $m->delete('bom-templates/1/image', ['expected_updated_at' => imgRow(1)['updated_at']]);
    T::status($d, 200, 'remove');
    T::eq([imgRow(1)['image_path'] ?? null, imgObjects()], [null, []], 'link and file are gone');
    T::ok(in_array('upload_bom_image', Env::auditActions(), true), 'audit');
});

t('bom image: role user sees it, only admin and manager change it', function () {
    imgSeed();
    T::status(imgUpload(Env::as('admin'), 1, Samples::webp(100, 100)), 201, 'admin uploads');
    $u = Env::as('user');
    T::status($u->get('bom-templates/1/image'), 200, 'a user of the company sees it');
    T::eq(count($u->get('bom-images')->json()), 1, 'and the list');
    Env::clearLog();
    T::status(imgUpload($u, 1, Samples::webp(100, 100), 'image/webp', IMG_T0), 403, 'a user cannot upload');
    T::status($u->delete('bom-templates/1/image', ['expected_updated_at' => IMG_T0]), 403, 'a user cannot remove');
    T::eq(Env::writesReached(), [], 'nothing was written');
    T::status(Env::anon()->get('bom-templates/1/image'), 401, 'not without a sign-in');
});

t('bom image: another company can neither read nor change it', function () {
    imgSeed();
    $path = '2/bom/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.webp';
    Env::ctl('put_object', ['path' => $path, 'mime' => 'image/webp', 'b64' => base64_encode(Samples::webp(10, 10))]);
    Env::setRow('bom_templates', ['id' => 3], ['image_path' => $path]);
    $m = Env::as('manager');                              // in company 1
    Env::clearLog();
    T::status($m->get('bom-templates/3/image'), 404, 'the picture of company 2 from company 1');
    T::eq($m->get('bom-images')->json(), [], 'not listed');
    T::status(imgUpload($m, 3, Samples::webp(10, 10), 'image/webp', IMG_T0), 404, 'cannot be replaced');
    T::status($m->delete('bom-templates/3/image', ['expected_updated_at' => IMG_T0]), 404, 'cannot be removed');
    T::eq(count(array_filter(Env::dataLog(), static fn ($e) => str_starts_with((string) $e['p'], '/storage/'))), 0, 'storage was never asked');
    T::eq(imgObjects(), [$path], 'the file is untouched');
    $m->company = 2;
    T::status($m->get('bom-templates/3/image'), 409, 'a header that names another company than the session is refused');
    T::status($m->post('companies/switch', ['company_id' => 2]), 200, 'switch');
    $m->company = 2;
    T::status($m->get('bom-templates/3/image'), 200, 'control: from company 2 it is served');
    $m->company = null;
    T::status($m->get('bom-templates/3/image'), 200, 'an <img> tag sends no header: the company of the session counts');
});

t('bom image: the server checks type and size, and a stale page leaves no file behind', function () {
    imgSeed();
    $m = Env::as('manager');
    foreach ([
        'a PNG' => [Samples::png(10, 10), 'image/webp'],
        'an SVG' => [Samples::svg(), 'image/webp'],
        'a PDF' => [Samples::pdf(), 'image/jpeg'],
        'more than 200 KB' => [Samples::jpeg(10, 10) . str_repeat("\0", 205000), 'image/jpeg'],
        'more than 1000 px' => [Samples::webp(1001, 10), 'image/webp'],
        'script text' => [Samples::jpeg(10, 10, '<script>x</script>'), 'image/jpeg'],
    ] as $what => [$bytes, $mime]) {
        T::status(imgUpload($m, 1, $bytes, $mime), 400, "$what is refused");
    }
    T::eq([imgObjects(), imgRow(1)['image_path'] ?? null], [[], null], 'nothing was stored');
    T::status(imgUpload($m, 1, Samples::webp(1000, 1000)), 201, '1000 px is fine');
    $kept = imgObjects();
    $r = imgUpload($m, 1, Samples::webp(20, 20), 'image/webp', IMG_T0);
    T::status($r, 409, 'an old stamp');
    T::eq(imgObjects(), $kept, 'the new file was taken away again, the old one stays');
    T::status(imgUpload($m, 99, Samples::webp(20, 20), 'image/webp', IMG_T0), 404, 'no such template');
});

t('bom image: deleting the template deletes its picture', function () {
    imgSeed();
    $m = Env::as('manager');
    T::status(imgUpload($m, 2, Samples::webp(30, 30)), 201, 'upload');
    T::status($m->delete('bom-templates/2'), 204, 'delete the template');
    T::eq(imgObjects(), [], 'its file went with it');
});

t('bom image: before the SQL is applied the routes answer an error and nothing is stored', function () {
    imgSeed();
    $m = Env::as('manager');
    $missing = ['code' => '42703', 'message' => 'column bom_templates.image_path does not exist'];
    Env::failNext('#^GET /rest/v1/bom_templates\z#', 400, $missing);
    $r = $m->get('bom-images');
    T::status($r, 400, 'the list is an error, never an empty list');
    T::ok(str_contains($r->error(), 'not available yet'), 'and says why');
    Env::failNext('#^GET /rest/v1/bom_templates\z#', 400, $missing);
    T::status(imgUpload($m, 1, Samples::webp(10, 10), 'image/webp', IMG_T0), 400, 'upload is refused');
    T::eq(imgObjects(), [], 'no file was stored');
    T::status($m->get('bom-templates'), 200, 'templates load as before');
});

t('bom image: one picture shared by several templates is stored once and lives until the last one lets go', function () {
    imgSeed();
    $m = Env::as('manager');
    T::status(imgUpload($m, 1, Samples::webp(30, 30)), 201, 'upload to the first');
    $path = imgRow(1)['image_path'];
    $share = static fn (int $id, int $from): Res => $m->upload("bom-templates/$id/image", 'x', 'cover.webp', 'image/webp', ['expected_updated_at' => imgRow($id)['updated_at'], 'from' => (string) $from]);
    T::status($share(2, 1), 201, 'the second shares it');
    T::eq([imgRow(2)['image_path'], imgObjects()], [$path, [$path]], 'same object, no second copy');
    T::status($share(2, 3), 404, 'a template of another company is not a source');
    T::status($m->delete('bom-templates/1/image', ['expected_updated_at' => imgRow(1)['updated_at']]), 200, 'take it off the first');
    T::eq(imgObjects(), [$path], 'the second still has it');
    T::status($m->delete('bom-templates/2'), 204, 'delete the last holder');
    T::eq(imgObjects(), [], 'now the file is gone');
});
