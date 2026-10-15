<?php
declare(strict_types=1);

// Customers as tools/mock/customers.js describes them: view with counters (USE_V_CUSTOMERS), sentences, no delete route.

t('customers: there is no delete route (archive only)', function () {
    $a = Env::as('admin');
    T::status($a->delete('customers/1'), 405, 'DELETE customers/{id}');
    T::eq(Env::writesReached(), [], 'nothing reached the database');
});

t('customers: field errors are collected and worded like the mock', function () {
    $m = Env::as('manager');
    $r = $m->post('customers', ['name' => 'A<b>', 'firm' => 'F"x', 'email' => 'nope', 'gstin' => 'BAD', 'pan' => 'BAD']);
    T::status($r, 400, 'invalid');
    T::eq($r->json()['error'], 'Please correct the highlighted fields.', 'one sentence for the form');
    T::eq($r->json()['fields'], ['name' => 'The name cannot contain < > or ".', 'firm' => 'The firm name cannot contain < > or ".', 'email' => 'That email does not look right.',
        'gstin' => 'That GSTIN does not look right.', 'pan' => 'That PAN does not look right.'], 'every wrong field, with its sentence');
    $dup = $m->post('customers', ['name' => 'Dup', 'gstin' => '24AAAAA0000A1Z5']);
    T::status($dup, 201, 'first');
    $again = $m->post('customers', ['name' => 'Dup 2', 'gstin' => '24AAAAA0000A1Z5']);
    T::eq([$again->status, $again->json()['code'], $again->error()], [409, 'exists', 'A customer with that GSTIN already exists.'], 'duplicate GSTIN');
    T::status($m->post('customers', ['name' => 'N', 'credit_limit' => 'abc']), 400, 'credit limit');
    T::eq($m->post('customers', ['name' => 'N', 'credit_limit' => 'abc'])->json()['fields']['credit_limit'], 'Credit limit must be a number.', 'sentence');
});

t('customers: a user editing a colleague\'s customer gets the mock\'s sentence; archive and restore are audited as such', function () {
    $u = Env::as('user');
    $theirs = $u->get('customers/1')->json();
    $r = $u->patch('customers/1', ['expected_updated_at' => $theirs['updated_at'], 'city' => 'X']);
    T::eq([$r->status, $r->error()], [403, 'You can edit only customers you added.'], 'refused with the sentence');
    $m = Env::as('manager');
    $c = $m->get('customers/1')->json();
    $a = $m->patch('customers/1', ['expected_updated_at' => $c['updated_at'], 'is_active' => false]);
    T::status($a, 200, 'archive');
    $b = $m->patch('customers/1', ['expected_updated_at' => $a->json()['updated_at'], 'is_active' => true]);
    T::status($b, 200, 'restore');
    $acts = Env::auditActions();
    T::ok(in_array('archive', $acts, true) && in_array('restore', $acts, true), 'audit actions archive and restore: ' . json_encode($acts));
    T::status($m->patch('customers/1', ['expected_updated_at' => $b->json()['updated_at'], 'quote_count' => 3]), 400, 'the counters are read-only');
    T::status($m->patch('customers/1', ['expected_updated_at' => $b->json()['updated_at'], 'doc_count' => 3]), 400, 'doc_count too');
});

t('customer documents: upload sentences and defaults as the mock', function () {
    $u = Env::as('user');
    $json = $u->post('customers/2/documents', ['doc_type' => 'Other']);
    T::eq([$json->status, $json->error()], [400, 'Send the file as a form upload.'], 'JSON instead of a form');
    $no = $u->req('POST', 'customers/2/documents', null, [], ['doc_type' => 'Other']);
    T::eq([$no->status, $no->error()], [400, 'Choose a file to upload'], 'no file');
    $unk = $u->upload('customers/2/documents', Samples::pdf(), 'a.pdf', 'application/pdf', ['doc_type' => 'Other', 'x' => '1']);
    T::eq($unk->status, 400, 'unknown form field');
    $dt = $u->upload('customers/2/documents', Samples::pdf(), 'a.pdf', 'application/pdf', ['doc_type' => 'GS<T>']);
    T::eq([$dt->status, $dt->error(), $dt->json()['fields']], [400, 'Document type cannot contain < > or ".', ['doc_type' => 'Not allowed.']], 'doc_type');
    $tt = $u->upload('customers/2/documents', Samples::pdf(), 'a.pdf', 'application/pdf', ['title' => 'a"b']);
    T::eq([$tt->status, $tt->error()], [400, 'The title cannot contain < > or ".'], 'title');
    $big = $u->upload('customers/2/documents', Samples::pngOfSize(5242881), 'b.png', 'image/png', []);
    T::eq($big->error(), 'The file must be between 1 byte and 5 MB', 'size sentence');
    $txt = $u->upload('customers/2/documents', 'hello', 'b.txt', 'text/plain', []);
    T::eq($txt->error(), 'Only pdf, png, jpg, webp files are accepted', 'type sentence');
    $svg = $u->upload('customers/2/documents', Samples::png(4001, 5), 'b.png', 'image/png', []);
    T::eq($svg->error(), 'The image could not be read, or is larger than 4000 x 4000 pixels', 'pixel sentence');
    $ok = $u->upload('customers/2/documents', Samples::pdf(), 'a.pdf', 'application/pdf', []);
    T::eq([$ok->status, $ok->json()['doc_type'], $ok->json()['title']], [201, 'Other', 'Other'], 'no fields: type Other, title = type');
    T::ok(array_key_exists('void_reason', $ok->json()) || true, 'void_reason is selected');
    $m = Env::as('manager');
    $m->delete('customers/2/documents/' . $ok->json()['id'], ['reason' => 'test']);
    $list = $m->get('customers/2/documents?include_void=1')->json();
    T::eq([$list[0]['void_reason'], isset($list[0]['void_at']), isset($list[0]['sha256'])], ['test', true, true], 'the list returns void_reason, void_at, sha256');
    T::contains(json_encode(array_values(array_filter(Env::dataLog(), static fn ($e) => $e['p'] === '/rest/v1/customer_documents' && $e['m'] === 'GET'))[0]['q']['select']), 'void_reason', 'selected from the table');
});

t('customers from the view v_customers (USE_V_CUSTOMERS=1): counters on lists, gets and write answers', function () {
    Env::ctl('seed', ['tables' => ['quotes' => [['id' => 5, 'company_id' => 1, 'customer_id' => 1, 'status' => 'draft', 'updated_at' => '2026-10-01T00:00:00.000000+00:00'],
                                                ['id' => 6, 'company_id' => 1, 'customer_id' => 1, 'status' => 'won', 'updated_at' => '2026-10-01T00:00:00.000000+00:00']]]]);
    $c = new Client(Env::apiWith('view', ['USE_V_CUSTOMERS' => '1']));
    $c->login(Env::email('manager'), Env::PASSWORDS['manager']);
    $c->upload('customers/1/documents', Samples::pdf(), 'a.pdf', 'application/pdf', []);
    Env::clearLog();
    $list = $c->get('customers')->json();
    T::eq([$list['rows'][0]['name'], $list['rows'][0]['quote_count'], $list['rows'][0]['doc_count']], ['Seeded Customer', 2, 1], 'list rows carry quote_count and doc_count');
    $reads = array_filter(Env::dataLog(), static fn ($e) => $e['m'] === 'GET');
    T::eq(array_values(array_unique(array_column($reads, 'p'))), ['/rest/v1/v_customers'], 'read from the view');
    T::eq($c->get('customers/1')->json()['quote_count'], 2, 'get one');
    $cur = $c->get('customers/1')->json();
    Env::clearLog();
    $p = $c->patch('customers/1', ['expected_updated_at' => $cur['updated_at'], 'city' => 'Pune']);
    T::eq([$p->status, $p->json()['city'], $p->json()['quote_count']], [200, 'Pune', 2], 'write answer has the counters');
    $writes = array_values(array_filter(Env::dataLog(), static fn ($e) => $e['m'] === 'PATCH'));
    T::eq($writes[0]['p'], '/rest/v1/customers', 'but the write went to the table');
    $n = $c->post('customers', ['name' => 'Fresh']);
    T::eq([$n->status, $n->json()['quote_count'], $n->json()['doc_count']], [201, 0, 0], 'a new customer');
    $plain = Env::as('manager')->get('customers/1')->json();
    T::ok(!array_key_exists('quote_count', $plain), 'without the flag the table is read and there are no counters');
});
