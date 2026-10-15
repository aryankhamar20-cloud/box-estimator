<?php
declare(strict_types=1);

// customers and their documents.

function customerBody(array $over = []): array
{
    return $over + ['name' => 'Sharma Solar', 'city' => 'Surat', 'phone' => '9876543210', 'email' => 'Accounts@Sharma.test', 'gstin' => '24aaaaa0000a1z5',
        'pan' => 'abcde1234f', 'credit_limit' => '50000.50', 'tags' => ['dealer'], 'notes' => "Line one\nLine two"];
}

t('customers: paged list with a real total, search, active filter', function () {
    $rows = [];
    for ($i = 1; $i <= 130; $i++) { $rows[] = ['id' => 100 + $i, 'company_id' => 1, 'name' => sprintf('Cust %03d', $i), 'city' => $i % 2 ? 'Surat' : 'Pune', 'gstin' => '', 'is_active' => $i % 10 !== 0, 'created_by' => Env::UID['manager'], 'updated_at' => '2026-10-01T00:00:00.000000+00:00']; }
    Env::ctl('seed', ['tables' => ['customers' => $rows]]);
    $c = Env::as('user');
    $p = $c->get('customers?limit=50&offset=100');
    T::status($p, 200, 'page 3');
    T::eq([count($p->json()['rows']), $p->json()['total']], [32, 132], '32 rows left, total 132 (2 seeded + 130)');
    T::eq($c->get('customers')->json()['total'], 132, 'default page size 50 still reports the total');
    T::eq(count($c->get('customers')->json()['rows']), 50, 'default page size is 50');
    T::eq($c->get('customers?limit=200')->json()['rows'][0]['name'], 'Cust 001', 'ordered by name');
    T::eq($c->get('customers?offset=1000')->json(), ['rows' => [], 'total' => 132], 'an offset past the end is an empty page, not an error');
    T::eq($c->get('customers?q=Pune')->json()['total'], 65, 'search on city');
    T::eq($c->get('customers?active=1')->json()['total'], 119, 'active only');
    foreach (['limit=0', 'limit=201', 'limit=x', 'offset=-1', 'limit=1.5'] as $bad) { T::status($c->get("customers?$bad"), 400, $bad); }
    $q = rawurlencode('x),status.eq.void,(a');
    Env::clearLog();
    T::status($c->get("customers?q=$q"), 200, 'a search that tries to add a filter');
    $sent = Env::dataLog()[0]['q']['or'];
    T::eq(substr_count($sent, '.ilike."'), 5, 'still exactly the five search terms: ' . $sent);
    T::lacks($sent, ',status.eq', 'no term of the callers own (the words stay inside the quoted search text)');
    T::eq(substr_count($sent, ','), 4, 'four commas separate the five terms, none came from the search text');
    T::ok(!isset(Env::dataLog()[0]['q']['status']), 'and none as a separate parameter');
});

t('customers: one customer, only from the session company', function () {
    $c = Env::as('user');
    T::status($c->get('customers/1'), 200, 'own company');
    T::eq(array_diff(array_keys($c->get('customers/1')->json()), ['id', 'name', 'firm', 'customer_type', 'industry', 'phone', 'phone2', 'email', 'website', 'address', 'city', 'state', 'pin', 'country', 'gstin', 'gst_type', 'pan', 'pay_terms', 'credit_limit', 'rating', 'priority', 'source', 'salesperson', 'tags', 'bank_name', 'bank_account', 'ifsc', 'notes', 'is_active', 'created_at', 'created_by', 'updated_at']), [], 'contract columns');
    Env::ctl('seed', ['tables' => ['customers' => [['id' => 77, 'company_id' => 2, 'name' => 'Company Two', 'gstin' => '', 'is_active' => true, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']]]]);
    T::status($c->get('customers/77'), 404, 'company 2 customer');
    T::status($c->get('customers/abc'), 400, 'bad id');
    T::status($c->get('customers/9999'), 404, 'unknown');
});

t('customers: any member can add; fields are normalised and validated', function () {
    foreach (['user', 'manager'] as $who) {
        $r = Env::as($who)->post('customers', customerBody(['gstin' => $who === 'user' ? '24AAAAA0000A1Z5' : '27AAAAA0000A1Z5']));
        T::status($r, 201, "$who adds a customer");
    }
    $r = Env::as('user')->post('customers', customerBody(['gstin' => '29AAAAA0000A1Z5']));
    $j = $r->json();
    T::eq([$j['gstin'], $j['pan'], $j['email'], $j['created_by']], ['29AAAAA0000A1Z5', 'ABCDE1234F', 'accounts@sharma.test', Env::UID['user']], 'upper-cased GSTIN/PAN, lower-cased email, creator from the token');
    $dup = Env::as('user')->post('customers', customerBody(['gstin' => '29AAAAA0000A1Z5']));
    T::status($dup, 409, 'same GSTIN');
    T::contains($dup->error(), 'GSTIN already exists', 'plain sentence');
    T::status(Env::as('user')->post('customers', customerBody(['gstin' => '', 'name' => 'No GSTIN 1'])), 201, 'blank GSTINs may repeat');
    T::status(Env::as('user')->post('customers', customerBody(['gstin' => '', 'name' => 'No GSTIN 2'])), 201, 'blank GSTINs may repeat');
    $c = Env::as('manager');
    foreach ([['name' => ''], ['name' => '<script>alert(1)</script>'], ['gstin' => 'BAD'], ['pan' => 'BAD'], ['email' => 'nope'], ['credit_limit' => '1.234'], ['credit_limit' => '-5'],
              ['tags' => 'dealer'], ['tags' => array_fill(0, 31, 't')], ['tags' => [str_repeat('t', 41)]], ['phone' => str_repeat('9', 41)], ['notes' => str_repeat('n', 2001)], ['notes' => "bad\x00char"],
              ['is_active' => 'yes'], ['company_id' => 2], ['created_by' => Env::UID['admin']], ['id' => 5], ['updated_at' => 'x']] as $bad) {
        T::status($c->post('customers', array_merge(customerBody(['gstin' => '30AAAAA0000A1Z5']), $bad)), 400, 'create with ' . json_encode(array_keys($bad)) . ' ' . json_encode(array_map(fn ($v) => is_string($v) && strlen($v) > 30 ? 'long' : $v, $bad)));
    }
    T::ok(in_array('create', Env::auditActions(), true), 'audited');
});

t('customers: a manager edits anyone\'s, a user only their own; the lock; deactivation is a manager\'s', function () {
    $m = Env::as('manager');
    $u = Env::as('user');
    $mine = $u->get('customers/2')->json();
    $theirs = $u->get('customers/1')->json();
    $ok = $u->patch('customers/2', ['expected_updated_at' => $mine['updated_at'], 'city' => 'Rajkot']);
    T::status($ok, 200, 'user edits own');
    T::eq($ok->json()['city'], 'Rajkot', 'saved');
    $denied = $u->patch('customers/1', ['expected_updated_at' => $theirs['updated_at'], 'city' => 'Hijack']);
    T::status($denied, 403, 'user edits a colleague\'s customer');
    T::eq($m->get('customers/1')->json()['city'] ?? null, null, 'unchanged');
    T::status($m->patch('customers/1', ['expected_updated_at' => $theirs['updated_at'], 'city' => 'Pune']), 200, 'manager edits anyone\'s');
    $stale = $u->patch('customers/2', ['expected_updated_at' => $mine['updated_at'], 'city' => 'Late']);
    T::status($stale, 409, 'stale stamp');
    T::contains($stale->error(), 'Someone else changed', 'plain sentence');
    $fresh = $u->get('customers/2')->json();
    Env::clearLog();
    T::status($u->patch('customers/2', ['expected_updated_at' => $fresh['updated_at'], 'is_active' => false]), 403, 'a user cannot deactivate even their own');
    T::eq(Env::writesReached(), [], 'refused before the database');
    T::status($m->patch('customers/2', ['expected_updated_at' => $fresh['updated_at'], 'is_active' => false]), 200, 'manager deactivates');
    T::status($m->patch('customers/9999', ['expected_updated_at' => $fresh['updated_at'], 'city' => 'X']), 404, 'unknown');
    T::status($m->patch('customers/1', ['city' => 'No stamp']), 400, 'no stamp');
    T::status($m->patch('customers/1', ['expected_updated_at' => $fresh['updated_at']]), 400, 'nothing to update');
    T::status($m->patch('customers/1', ['expected_updated_at' => $fresh['updated_at'], 'created_by' => Env::UID['manager']]), 400, 'created_by is not editable');
});

// ── documents ──────────────────────────────────────────────────────────────

function docs(): array { return Env::state()['tables']['customer_documents'] ?? []; }

t('documents: upload, list, download (never a Supabase URL), void', function () {
    $u = Env::as('user');
    $pdf = Samples::pdf();
    $r = $u->upload('customers/2/documents', $pdf, 'GST certificate.pdf', 'application/pdf', ['doc_type' => 'GST', 'title' => 'GST cert', 'note' => 'scan']);
    T::status($r, 201, 'upload');
    $d = $r->json();
    T::eq(array_diff(array_keys($d), ['id', 'customer_id', 'doc_type', 'title', 'mime_type', 'size_bytes', 'sha256', 'note', 'void_at', 'created_at', 'created_by', 'updated_at']), [], 'no storage path in the answer');
    T::eq([$d['mime_type'], $d['size_bytes'], $d['sha256'], $d['title']], ['application/pdf', strlen($pdf), hash('sha256', $pdf), 'GST cert'], 'facts come from the bytes');
    $keys = array_keys(Env::state()['storage']);
    T::ok(preg_match('#^1/customers/2/[0-9a-f-]{36}\.pdf\z#', $keys[0]) === 1, 'stored as company/customers/id/uuid.pdf: ' . $keys[0]);
    $row = docs()[0];
    T::eq($row['storage_path'], $keys[0], 'the row points at the object');
    T::eq($row['company_id'], 1, 'in the session company');
    $list = $u->get('customers/2/documents');
    T::eq(count($list->json()), 1, 'listed');
    T::lacks($list->raw, 'storage_path', 'no storage_path');
    foreach (['user', 'manager'] as $who) {
        $g = Env::as($who)->get("customers/2/documents/{$d['id']}/file");
        T::status($g, 200, "$who downloads");
        T::eq($g->raw, $pdf, "$who gets the exact bytes");
        T::eq($g->headers['content-type'], 'application/pdf', 'type from the bytes');
        T::contains($g->headers['content-disposition'], 'attachment', 'PDFs download, they do not open in our origin');
        T::eq($g->headers['x-content-type-options'], 'nosniff', 'nosniff');
        T::contains($g->headers['content-security-policy'], 'sandbox', 'CSP sandbox');
        T::contains($g->headers['cache-control'], 'no-store', 'not cached');
    }
    T::ok(in_array('upload_document', Env::auditActions(), true) && in_array('download_document', Env::auditActions(), true), 'upload and download audited');
    foreach (Env::dataLog() as $e) { T::ok(!str_contains(json_encode($e['q'] ?? []), 'token='), 'no signed-URL token was ever requested'); }
    $img = $u->upload('customers/2/documents', Samples::png(20, 20), 'photo.PNG', 'image/png', ['doc_type' => 'Photo']);
    T::status($img, 201, 'png upload');
    $g = $u->get("customers/2/documents/{$img->json()['id']}/file");
    T::contains($g->headers['content-disposition'], 'inline', 'images show inline');
    T::eq($img->json()['title'], 'Photo', 'the title defaults to the document type (as the mock)');
    $void = Env::as('manager');
    T::status($void->delete("customers/2/documents/{$d['id']}", ['reason' => 'wrong customer']), 204, 'manager voids');
    T::status($u->get("customers/2/documents/{$d['id']}/file"), 404, 'a void document is not downloadable');
    T::eq(count($u->get('customers/2/documents')->json()), 1, 'and drops out of the list');
    T::eq(count($u->get('customers/2/documents?include_void=1')->json()), 1, 'a user cannot ask for void ones');
    T::eq(count($void->get('customers/2/documents?include_void=1')->json()), 2, 'a manager can');
    T::eq(count(array_keys(Env::state()['storage'])), 2, 'the file itself is kept');
    T::status($void->delete("customers/2/documents/{$d['id']}", ['reason' => 'again']), 404, 'void twice');
    T::status($void->delete("customers/2/documents/{$img->json()['id']}", []), 400, 'reason is required');
    T::status($u->delete("customers/2/documents/{$img->json()['id']}", ['reason' => 'x']), 403, 'a user cannot void');
});

t('documents: attack uploads are refused and nothing is stored', function () {
    $u = Env::as('user');
    foreach ([
        'svg' => [Samples::svg(), 'x.svg', 'image/svg+xml'], 'svg as pdf' => [Samples::svg(), 'x.pdf', 'application/pdf'], 'html as pdf' => ['<html><script>alert(1)</script></html>', 'x.pdf', 'application/pdf'],
        'text as pdf' => ["hello\nworld", 'letter.pdf', 'application/pdf'], 'zip' => ["PK\x03\x04" . str_repeat("\0", 80), 'x.zip', 'application/zip'], 'docx' => ["PK\x03\x04" . str_repeat("\0", 80), 'x.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
        'exe' => ["MZ\x90\x00" . str_repeat("\0", 80), 'x.pdf.exe', 'application/octet-stream'], 'php' => ['<?php echo 1;', 'x.php.pdf', 'application/pdf'], 'empty' => ['', 'x.pdf', 'application/pdf'],
        'big' => [Samples::pngOfSize(5242881), 'big.png', 'image/png'], 'pdf js' => [Samples::pdf('/OpenAction << /S /JavaScript /JS (x) >>'), 'x.pdf', 'application/pdf'],
        'png+script' => [Samples::png(1, 1, 0, '<script>x</script>'), 'x.png', 'image/png'], 'bomb header' => [Samples::png(60000, 60000), 'x.png', 'image/png'], 'gif' => ['GIF89a' . str_repeat("\0", 30), 'x.gif', 'image/gif'],
    ] as $label => [$bytes, $name, $mime]) {
        T::status($u->upload('customers/2/documents', $bytes, $name, $mime, ['doc_type' => 'Other']), 400, "document $label");
    }
    T::eq(array_keys(Env::state()['storage']), [], 'nothing stored');
    T::eq(docs(), [], 'no rows');
    $five = $u->upload('customers/2/documents', Samples::pngOfSize(5242880), 'exact.png', 'image/png', ['doc_type' => 'Other']);
    T::status($five, 201, 'exactly 5 MB is accepted');
});

t('documents: names, titles and types of the form fields', function () {
    $u = Env::as('user');
    $r = $u->upload('customers/2/documents', Samples::pdf(), '../../etc/passwd.pdf', 'application/pdf', ['doc_type' => 'Other']);
    T::status($r, 201, 'a path in the file name');
    T::eq($r->json()['title'], 'Other', 'never reaches the title (it defaults to the document type)');
    $keys = array_keys(Env::state()['storage']);
    T::lacks($keys[0], 'passwd', 'and never reaches the storage path');
    $r2 = $u->upload('customers/2/documents', Samples::pdf(), 'a.pdf.exe', 'application/pdf', ['doc_type' => 'Other']);
    T::status($r2, 201, 'double extension with real PDF bytes');
    T::ok(str_ends_with(array_keys(Env::state()['storage'])[1], '.pdf'), 'stored with the extension WE chose');
    foreach ([['doc_type' => '<b>'], ['doc_type' => str_repeat('d', 61)], ['doc_type' => 'Other', 'title' => '<script>'], ['doc_type' => 'Other', 'title' => str_repeat('t', 201)], ['doc_type' => 'Other', 'note' => str_repeat('n', 301)]] as $bad) {
        T::status($u->upload('customers/2/documents', Samples::pdf(), 'a.pdf', 'application/pdf', $bad), 400, 'fields ' . json_encode($bad));
    }
    T::status($u->req('POST', 'customers/2/documents', null, [], ['doc_type' => 'Other']), 400, 'no file');
    T::status($u->upload('customers/99/documents', Samples::pdf(), 'a.pdf', 'application/pdf', ['doc_type' => 'Other']), 404, 'unknown customer');
    Env::ctl('seed', ['tables' => ['customers' => [['id' => 77, 'company_id' => 2, 'name' => 'Company Two', 'gstin' => '', 'is_active' => true, 'updated_at' => '2026-10-01T00:00:00.000000+00:00']]]]);
    T::status($u->upload('customers/77/documents', Samples::pdf(), 'a.pdf', 'application/pdf', ['doc_type' => 'Other']), 404, 'another company\'s customer');
    T::eq(count(array_keys(Env::state()['storage'])), 2, 'only the two good uploads were stored');
});

t('documents: a refused row removes the object again', function () {
    $u = Env::as('user');
    Env::failNext('#POST /rest/v1/customer_documents#', 403, ['code' => '42501', 'message' => 'new row violates row-level security policy']);
    T::status($u->upload('customers/2/documents', Samples::pdf(), 'a.pdf', 'application/pdf', ['doc_type' => 'Other']), 403, 'refused by the database');
    T::eq(array_keys(Env::state()['storage']), [], 'no orphan object');
});

t('documents: a stored path into another company or outside our folders is never read', function () {
    $u = Env::as('user');
    $r = $u->upload('customers/2/documents', Samples::pdf(), 'a.pdf', 'application/pdf', ['doc_type' => 'Other']);
    $id = $r->json()['id'];
    Env::setRow('customer_documents', ['id' => $id], ['storage_path' => '2/customers/2/3f2504e0-4f89-4d3a-9a0c-0305e82c3301.pdf']);
    T::status($u->get("customers/2/documents/$id/file"), 400, 'other company folder');
    Env::setRow('customer_documents', ['id' => $id], ['storage_path' => '1/customers/2/../../2/logo/3f2504e0-4f89-4d3a-9a0c-0305e82c3301.png']);
    T::status($u->get("customers/2/documents/$id/file"), 400, 'path traversal');
    Env::ctl('put_object', ['path' => '1/customers/2/3f2504e0-4f89-4d3a-9a0c-0305e82c3301.pdf', 'mime' => 'application/pdf', 'b64' => base64_encode('<html><script>alert(1)</script></html>')]);
    Env::setRow('customer_documents', ['id' => $id], ['storage_path' => '1/customers/2/3f2504e0-4f89-4d3a-9a0c-0305e82c3301.pdf']);
    T::status($u->get("customers/2/documents/$id/file"), 404, 'an object that is not a PDF/image is not served, whatever its stored type says');
    T::status($u->get("customers/3/documents/$id/file"), 404, 'a document is addressed through its own customer');
});
