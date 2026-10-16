<?php
declare(strict_types=1);

// Multi-company attacks from the OUTSIDE (QA-1, 2026-10-16): the header, a switch in another tab, ids of ANOTHER company in the URL and in the
// body, files, export / backup, the activity feed, an archived company, a membership taken away in the middle, a new company.
// The database has its own proofs (db/tests/05_company_isolation.sql); here we prove what the PHP layer promises: the company comes from the
// SESSION only, every query carries it, and a stale or foreign tab is stopped before anything is read or written.

/** Rows of a table in the fake (all companies). */
function ca_rows(string $table): array { return Env::state()['tables'][$table] ?? []; }

/** True when every data request of the log that names a company names $company (reads: company_id=eq.N, writes: body company_id, rpc: p_company). */
function ca_scoped_to(int $company, string $label): void
{
    foreach (Env::dataLog() as $e) {
        $p = (string) $e['p'];
        if (str_starts_with($p, '/storage/')) { continue; }
        $q = (array) ($e['q'] ?? []);
        if (str_starts_with($p, '/rest/v1/rpc/')) {
            if (array_key_exists('p_company', (array) ($e['body'] ?? [])) && !in_array($p, ['/rest/v1/rpc/set_user_companies'], true)) { T::eq((int) $e['body']['p_company'], $company, "$label: rpc " . basename($p) . ' carries the session company'); }
            elseif (array_key_exists('p_company', $q)) { T::eq((int) $q['p_company'], $company, "$label: rpc " . basename($p) . ' (GET) carries the session company'); }
            continue;
        }
        $table = substr($p, strlen('/rest/v1/'));
        if (in_array($table, ['companies', 'profiles', 'user_companies', 'audit_log'], true)) { continue; }
        if (($e['m'] ?? '') === 'POST' && is_array($e['body'] ?? null) && ($e['body'][0]['company_id'] ?? null) !== null) { T::eq((int) $e['body'][0]['company_id'], $company, "$label: insert into $table is for the session company"); continue; }
        T::eq($q['company_id'] ?? null, 'eq.' . $company, "$label: " . ($e['m'] ?? '?') . " $table is filtered by company_id");
    }
}

/**
 * As the manager (opens companies 1, 2 and 3) fills COMPANY 2 with one of everything, all carrying the word "Beta" so a leak is easy to see,
 * then returns to company 1. Returns the ids and the stamps a hostile caller would need.
 *
 * @return array<string,mixed>
 */
function ca_seed_company2(Client $m): array
{
    T::status($m->post('companies/switch', ['company_id' => 2]), 200, 'seed: switch to company 2');
    $o = [];
    $o['customer'] = $m->post('customers', ['name' => 'Beta Only Customer'])->json();
    $o['product'] = $m->post('products', ['name' => 'Beta Only Product'])->json();
    $o['pricelist'] = $m->post('pricelists', ['name' => 'Beta Only List'])->json();
    $o['template'] = $m->post('bom-templates', ['name' => 'Beta Only Template', 'group_id' => null, 'specs' => '', 'tags' => [], 'is_active' => true,
        'items' => [['product_id' => $o['product']['id'], 'brand_id' => 2, 'qty' => 1]]])->json();
    $body = static fn (string $title): array => ['quote' => Env::quoteBody(['title' => $title, 'customer_name' => 'Beta Only Customer', 'customer_id' => $o['customer']['id'],
        'boms' => [['name' => 'Box', 'qty' => 1, 'items' => [['product_id' => $o['product']['id'], 'brand_id' => 2, 'qty' => 1]]]]])];
    $q = $m->post('quotes', $body('Beta Only Quote'))->json()['quote'];
    $won = $m->post("quotes/{$q['id']}/status", ['expected_updated_at' => $q['updated_at'], 'status' => 'won'])->json();
    $o['quote'] = $won;
    $inv = $m->post("quotes/{$q['id']}/invoice", ['expected_updated_at' => $won['updated_at']])->json();
    $o['invoice'] = $inv;
    $withPay = $m->post("invoices/{$inv['id']}/payments", ['paid_on' => '2026-10-14', 'amount' => '10', 'mode' => 'Cash'])->json();
    $o['payment'] = $withPay['payments'][0] ?? ['id' => 1];
    $o['invoice'] = $withPay;
    $q2 = $m->post('quotes', $body('Beta Only Quote Two'))->json()['quote'];
    $q2 = $m->post("quotes/{$q2['id']}/status", ['expected_updated_at' => $q2['updated_at'], 'status' => 'won'])->json();
    $o['quote2'] = $q2;
    $o['po'] = $m->post("quotes/{$q2['id']}/purchase-order")->json();
    $o['doc'] = $m->upload("customers/{$o['customer']['id']}/documents", Samples::pdf(), 'beta.pdf', 'application/pdf', ['doc_type' => 'Other', 'title' => 'Beta Only Doc'])->json();
    $m->put('drafts/new', ['payload' => ['bld' => ['customer' => 'Beta Only draft']]]);
    foreach (['customer', 'product', 'pricelist', 'template', 'quote', 'invoice', 'po', 'doc'] as $k) { T::ok(isset($o[$k]['id']), "seed: company 2 has its $k (" . json_encode($o[$k] ?? null) . ')'); }
    T::status($m->post('companies/switch', ['company_id' => 1]), 200, 'seed: back to company 1');
    Env::clearLog();
    return $o;
}

// ── the header ──────────────────────────────────────────────────────────────

t('company header: no spelling other than the session\'s own id gets through, and nothing reaches the database', function () {
    $c = Env::as('manager');
    $spellings = ['01', '+1', '1.0', '0x1', '1e0', '1,1', '1;2', '1 1', 'all', '*', '-1', '0', '2', '3', '99', '9223372036854775807', '99999999999999999999', "1\t", '١', '1/*', "1' or '1'='1"];
    foreach ($spellings as $s) {
        Env::clearLog();
        $c->extra = ['X-Estimator-Company' => $s];
        foreach (['customers', 'quotes', 'brands', 'dashboard', 'activity'] as $path) {
            $r = $c->get($path);
            T::ok(in_array($r->status, [400, 409], true), 'GET ' . $path . ' with header ' . json_encode($s) . ' -> ' . $r->status);
        }
        foreach ([['POST', 'customers', ['name' => 'Header attack']], ['POST', 'brands', ['name' => 'Header attack']]] as [$m, $p, $b]) {
            $r = $c->req($m, $p, $b);
            T::ok(in_array($r->status, [400, 409], true), "$m $p with header " . json_encode($s) . ' -> ' . $r->status);
        }
        T::eq(Env::dataLog(), [], 'header ' . json_encode($s) . ': the database was not touched');
    }
    $c->extra = [];
    $c->company = 1;
    T::status($c->get('customers'), 200, 'the exact id still works');
    T::eq(array_values(array_filter(Env::state()['tables']['customers'], static fn ($r) => str_contains((string) ($r['name'] ?? ''), 'Header attack'))), [], 'no customer was created by any of them');
    T::eq(array_values(array_filter(Env::state()['tables']['brands'], static fn ($r) => str_contains((string) ($r['name'] ?? ''), 'Header attack'))), [], 'no brand either');
});

t('company header: two headers or a header repeated in the query string cannot choose the company', function () {
    $c = Env::as('manager');
    $c->company = 2;
    T::status($c->get('customers?company_id=1'), 409, 'header 2 is stale even with ?company_id=1 in the URL');
    $c->company = 1;
    $r = $c->get('customers?company_id=2&company=2&X-Estimator-Company=2');
    T::status($r, 200, 'header 1 works');
    foreach (Env::dataLog() as $e) { if (isset($e['q']['company_id'])) { T::eq($e['q']['company_id'], 'eq.1', 'the URL never changed the company'); } }
    $c->company = null;                                   // (the client would add the header a second time)
    $c->extra = ['X-Estimator-Company' => '1', 'X-Company-Id' => '2', 'X-Estimator-Company-Id' => '2'];
    Env::clearLog();
    T::status($c->get('customers'), 200, 'other made-up headers are ignored');
    ca_scoped_to(1, 'made-up headers');
});

// ── a switch in another tab ─────────────────────────────────────────────────

t('a switch in tab A: tab B (still showing the old company) is refused on every read and write until it reloads; the new header works at once', function () {
    $a = Env::as('manager');
    $b = new Client(Env::$apiBase);                 // the same browser: the same session cookie
    $b->cookie = $a->cookie; $b->csrf = $a->csrf; $b->company = 1;
    T::status($b->get('customers'), 200, 'before the switch tab B works');
    T::status($a->post('companies/switch', ['company_id' => 2]), 200, 'tab A switches to company 2');
    foreach ([['GET', 'customers', null], ['GET', 'quotes', null], ['GET', 'dashboard', null], ['GET', 'activity', null], ['GET', 'sell-prices', null],
              ['POST', 'customers', ['name' => 'Written by a stale tab']], ['POST', 'brands', ['name' => 'Written by a stale tab']],
              ['POST', 'quotes', ['quote' => Env::quoteBody()]], ['PUT', 'drafts/new', ['payload' => ['stale' => true]]], ['POST', 'quotes/preview', ['quote' => Env::quoteBody()]]] as [$m, $p, $body]) {
        Env::clearLog();
        $r = $b->req($m, $p, $body);
        T::eq([$r->status, $r->json()['code'] ?? null], [409, 'company_changed'], "tab B: $m $p");
        T::eq(Env::dataLog(), [], "tab B: $m $p did not touch the database");
    }
    T::eq(array_values(array_filter(ca_rows('customers'), static fn ($r) => ($r['name'] ?? '') === 'Written by a stale tab')), [], 'nothing was written by the stale tab');
    $b->company = 2;
    $r = $b->get('customers');
    T::status($r, 200, 'tab B with the new header works');
    T::eq(count($r->json()['rows']), 0, 'company 2 has no customers: tab B sees none of company 1');
    T::status($a->post('companies/switch', ['company_id' => 1]), 200, 'tab A switches back');
    T::status($b->get('customers'), 409, 'now tab B (showing 2) is the stale one');
});

t('many quick switches: after each one only the matching header is accepted and the lists are the company\'s own', function () {
    $m = Env::as('manager');
    $o = ca_seed_company2($m);
    $sees = static function (Client $c): array {
        $names = [];
        foreach ($c->get('customers')->json()['rows'] as $r) { $names[] = $r['name']; }
        return $names;
    };
    $prev = 1;
    $order = [2, 1, 3, 1, 2, 2, 1, 3, 2, 1, 1, 3, 3, 1, 2, 1];
    foreach ($order as $i => $cid) {
        T::status($m->post('companies/switch', ['company_id' => $cid]), 200, "switch #$i to $cid");
        $stale = clone $m; $stale->company = $prev === $cid ? ($cid % 3) + 1 : $prev;
        if ($stale->company !== $cid) { T::status($stale->get('customers'), 409, "switch #$i: the header of company {$stale->company} is stale"); }
        $names = $sees($m);
        if ($cid === 2) { T::eq($names, ['Beta Only Customer'], "switch #$i: company 2 shows its own customer only"); }
        elseif ($cid === 1) { T::ok(in_array('Seeded Customer', $names, true) && !in_array('Beta Only Customer', $names, true), "switch #$i: company 1 shows its own customers and not Beta's: " . json_encode($names)); }
        else { T::eq($names, [], "switch #$i: archived company 3 has no customers and shows none of the others"); }
        $prev = $cid;
    }
    T::status($m->post('companies/switch', ['company_id' => 1]), 200, 'back to 1');
});

t('two logins of the same person are two sessions: switching in one does not move the other', function () {
    $x = Env::as('manager');
    $y = Env::as('manager');
    T::status($x->post('companies/switch', ['company_id' => 2]), 200, 'session X to company 2');
    T::status($y->get('customers'), 200, 'session Y is still in company 1');
    T::eq($y->get('companies')->json()['active'], 1, 'and says so');
    T::eq($x->get('companies')->json()['active'], 2, 'while X is in 2');
    $x->post('companies/switch', ['company_id' => 1]);
    $z = Env::as('user');
    T::status($z->post('companies/switch', ['company_id' => 2]), 403, 'a person without company 2 cannot even try');
    T::eq($z->get('companies')->json()['active'], 1, 'and stays where they were');
});

t('a new sign-in on a browser that still holds a session starts from its own companies, never the previous person choice', function () {
    $c = Env::as('manager');                         // opens 1, 2, 3
    T::status($c->post('companies/switch', ['company_id' => 2]), 200, 'the manager works in company 2');
    $r = $c->login(Env::email('admin'), Env::PASSWORDS['admin']);       // same cookie, no sign-out in between
    T::status($r, 200, 'the admin signs in over it');
    T::eq($r->json()['active_company_id'], 1, 'the admin starts in the first active company, not in the manager company 2');
    T::eq($c->get('companies')->json()['active'], 1, 'the session agrees');
    T::status($c->get('customers'), 200, 'header 1 works');
    $c->company = 2;
    T::status($c->get('customers'), 409, 'header 2 is stale');
    $c->company = 1;
    $r = $c->login(Env::email('user'), Env::PASSWORDS['user']);          // a person with fewer companies, over the admin session
    T::eq(array_column($c->get('companies')->json()['companies'], 'id'), [1, 3], 'a plain user list holds only their own companies');
    $c->post('companies/switch', ['company_id' => 3]);
    $c->login(Env::email('manager'), Env::PASSWORDS['manager']);
    T::eq($c->get('companies')->json()['active'], 1, 'and the next person does not inherit company 3 either');
});

// ── ids of another company in URLs and bodies ───────────────────────────────

t('ids of company 2 used while the session is in company 1: every route answers 4xx or an empty answer, never Beta\'s data, never a write', function () {
    $m = Env::as('manager');
    $o = ca_seed_company2($m);
    $before = [];
    foreach (['customers', 'quotes', 'invoices', 'invoice_payments', 'purchase_orders', 'pricelists', 'bom_templates', 'brands', 'products', 'customer_documents', 'quote_drafts'] as $tb) { $before[$tb] = json_encode(ca_rows($tb)); }
    $cid = $o['customer']['id']; $qid = $o['quote']['id']; $q2 = $o['quote2']['id']; $inv = $o['invoice']['id']; $po = $o['po']['id']; $pl = $o['pricelist']['id']; $tp = $o['template']['id'];
    $item = $o['po']['items'][0]['id'] ?? 1;
    $probes = [
        ['GET', "customers/$cid"], ['PATCH', "customers/$cid", ['expected_updated_at' => $o['customer']['updated_at'], 'city' => 'Hijacked']],
        ['GET', "customers/$cid/documents"], ['POST', "customers/$cid/documents", null], ['GET', "customers/$cid/documents/{$o['doc']['id']}/file"],
        ['DELETE', "customers/$cid/documents/{$o['doc']['id']}", ['reason' => 'hijack']],
        ['GET', "quotes/$qid"], ['GET', "quotes/$qid/notes"], ['POST', "quotes/$qid/notes", ['note' => 'Hijack note']],
        ['PUT', "quotes/$q2", ['expected_updated_at' => $o['quote2']['updated_at'], 'quote' => Env::quoteBody(['title' => 'Hijacked'])]],
        ['POST', "quotes/$q2/status", ['expected_updated_at' => $o['quote2']['updated_at'], 'status' => 'sent']],
        ['POST', "quotes/$qid/restore", ['expected_updated_at' => $o['quote']['updated_at']]],
        ['POST', "quotes/$qid/invoice", ['expected_updated_at' => $o['quote']['updated_at']]], ['POST', "quotes/$q2/purchase-order", null],
        ['GET', "invoices/$inv"], ['PATCH', "invoices/$inv", ['expected_updated_at' => $o['invoice']['updated_at'], 'due_date' => '2026-12-31', 'note' => 'Hijack']],
        ['POST', "invoices/$inv/payments", ['paid_on' => '2026-10-14', 'amount' => '5', 'mode' => 'Cash']], ['POST', "invoices/$inv/void", ['expected_updated_at' => $o['invoice']['updated_at'], 'reason' => 'hijack']],
        ['POST', "invoices/$inv/restore", ['expected_updated_at' => $o['invoice']['updated_at']]], ['POST', "payments/{$o['payment']['id']}/void", ['reason' => 'hijack']],
        ['GET', "purchase-orders/$po"], ['PATCH', "purchase-orders/$po", ['expected_updated_at' => $o['po']['updated_at'], 'note' => 'Hijack']],
        ['PATCH', "purchase-orders/$po/items/$item", ['expected_updated_at' => '2026-10-01T00:00:00.000000+00:00', 'received_qty' => 1]],
        ['POST', "purchase-orders/$po/void", ['expected_updated_at' => $o['po']['updated_at'], 'reason' => 'hijack']], ['POST', "purchase-orders/$po/reviewed", ['expected_updated_at' => $o['po']['updated_at']]],
        ['GET', "pricelists/$pl"], ['PATCH', "pricelists/$pl", ['expected_updated_at' => $o['pricelist']['updated_at'], 'notes' => 'Hijack']],
        ['PUT', "pricelists/$pl/prices", ['cells' => [['brand_id' => 1, 'product_id' => 1, 'unit_cost' => '1']]]], ['PUT', "pricelists/$pl/assignments", ['customer_ids' => [1]]],
        ['DELETE', "pricelists/$pl"],
        ['GET', "bom-templates/$tp"], ['PUT', "bom-templates/$tp", ['expected_updated_at' => $o['template']['updated_at'], 'name' => 'Hijacked', 'group_id' => null, 'specs' => '', 'tags' => [], 'is_active' => true, 'items' => []]],
        ['DELETE', "bom-templates/$tp"],
        ['PATCH', "brands/2", ['expected_updated_at' => '2026-10-01T00:00:00.000000+00:00', 'note' => 'Hijack']], ['DELETE', 'brands/2'],
        ['PATCH', "products/{$o['product']['id']}", ['expected_updated_at' => $o['product']['updated_at'], 'name' => 'Hijacked']], ['DELETE', "products/{$o['product']['id']}"],
        ['GET', 'drafts/q' . $q2],
    ];
    foreach ($probes as $pr) {
        [$method, $path] = $pr;
        $body = $pr[2] ?? null;
        Env::clearLog();
        $r = $path === "customers/$cid/documents" && $method === 'POST' ? $m->upload($path, Samples::pdf(), 'x.pdf', 'application/pdf', []) : $m->req($method, $path, $body);
        T::ok($r->status >= 400 || ($r->status === 200 && in_array(json_decode($r->raw, true), [[], null], true)), "$method $path -> HTTP {$r->status} {$r->raw}");
        T::lacks($r->raw, 'Beta Only', "$method $path: nothing of company 2 in the answer");
        T::lacks($r->raw, 'Hijack', "$method $path: the answer does not echo a hijack");
        ca_scoped_to(1, "$method $path");
    }
    foreach ($before as $tb => $json) { T::eq(json_encode(ca_rows($tb)), $json, "table $tb is exactly as before (nothing was written, nothing deleted)"); }
    T::eq(Env::writesReached(), [], 'not one write reached the database');
});

t('ids of company 2 in a request BODY: the company still comes from the session; the database gets the ids together with p_company = 1', function () {
    $m = Env::as('manager');
    $o = ca_seed_company2($m);
    $evil = ['customer_id' => $o['customer']['id'], 'pricelist_id' => $o['pricelist']['id'],
             'boms' => [['name' => 'Evil', 'qty' => 1, 'template_id' => $o['template']['id'], 'items' => [['product_id' => $o['product']['id'], 'brand_id' => 2, 'qty' => 1]]]]];
    foreach ([['POST', 'quotes', ['quote' => Env::quoteBody($evil)]], ['POST', 'quotes/preview', ['quote' => Env::quoteBody($evil)]],
              ['PUT', 'quotes/' . $o['quote2']['id'], ['expected_updated_at' => $o['quote2']['updated_at'], 'quote' => Env::quoteBody($evil)]]] as [$method, $path, $body]) {
        Env::clearLog();
        $r = $m->req($method, $path, $body);
        $calls = array_values(array_filter(Env::dataLog(), static fn ($e) => str_starts_with((string) $e['p'], '/rest/v1/rpc/')));
        T::ok($calls !== [] || $r->status >= 400, "$method $path reached the function or was refused");
        foreach ($calls as $e) { T::eq((int) $e['body']['p_company'], 1, "$method $path: p_company is the session's (1), whatever the ids inside say"); }
        T::lacks($r->raw, 'Beta Only', "$method $path: nothing of company 2 comes back");
    }
    // a company id hidden inside a quote, a template, a price cell or an assignment is refused as an unknown key, not ignored
    foreach ([['POST', 'quotes', ['quote' => Env::quoteBody(['company_id' => 2])]], ['POST', 'quotes', ['quote' => Env::quoteBody(['boms' => [['name' => 'x', 'qty' => 1, 'company_id' => 2, 'items' => []]]])]],
              ['PUT', 'prices', ['cells' => [['brand_id' => 1, 'product_id' => 1, 'unit_cost' => '1', 'company_id' => 2]]]],
              ['POST', 'pricelists', ['name' => 'Evil list', 'company_id' => 2]], ['POST', 'customers', ['name' => 'Evil', 'company_id' => 2]],
              ['POST', 'bom-templates', ['name' => 'Evil', 'group_id' => null, 'specs' => '', 'tags' => [], 'is_active' => true, 'company_id' => 2, 'items' => []]],
              ['PATCH', 'settings', ['expected_updated_at' => '2026-10-01T00:00:00.000000+00:00', 'company_id' => 2, 'tagline' => 'x']]] as [$method, $path, $body]) {
        Env::clearLog();
        $a = Env::as('admin');
        $r = $a->req($method, $path, $body);
        T::eq($r->status, 400, "$method $path with company_id inside the body is refused");
        T::eq(Env::writesReached(), [], "$method $path: nothing written");
    }
    // pricelist assignments / price cells with ids of company 2: the function gets company 1 and decides
    Env::clearLog();
    $r = $m->put('pricelists/' . 1 . '/assignments', ['customer_ids' => [$o['customer']['id']]]);
    T::ok($r->status >= 400, 'assignment of a foreign customer to a pricelist: HTTP ' . $r->status);
    $r = $m->put('prices', ['cells' => [['brand_id' => 2, 'product_id' => $o['product']['id'], 'unit_cost' => '1']]]);
    T::ok($r->status >= 400, 'a price cell with a foreign brand and product: HTTP ' . $r->status);
    foreach (Env::dataLog() as $e) {
        if (str_starts_with((string) $e['p'], '/rest/v1/rpc/') && isset($e['body']['p_company'])) { T::eq((int) $e['body']['p_company'], 1, basename($e['p']) . ' got company 1'); }
    }
    T::eq(count(array_filter(ca_rows('prices'), static fn ($r) => $r['company_id'] === 1 && $r['brand_id'] === 2)), 0, 'no price row links company 1 with the brand of company 2');
});

// ── files ───────────────────────────────────────────────────────────────────

t('files: a document of company 2 cannot be downloaded or voided from company 1, and the logo is always the active company\'s', function () {
    $m = Env::as('manager');
    $o = ca_seed_company2($m);
    $docId = $o['doc']['id']; $cust = $o['customer']['id'];
    foreach (['manager', 'user', 'admin'] as $who) {
        $c = Env::as($who);                         // all start in company 1
        Env::clearLog();
        $r = $c->get("customers/$cust/documents/$docId/file");
        T::status($r, 404, "$who: the file of company 2 from company 1");
        T::eq(count(array_filter(Env::dataLog(), static fn ($e) => str_starts_with((string) $e['p'], '/storage/'))), 0, "$who: storage was not even asked");
        $r = $c->get("customers/$cust/documents");
        T::eq(json_decode($r->raw, true), [], "$who: the document list of a foreign customer is empty");
        $r = $c->get("customers/1/documents/$docId/file");
        T::status($r, 404, "$who: the right file id under the WRONG customer of company 1");
    }
    // the same file from company 2 works (control), and only for someone who belongs there
    $m->post('companies/switch', ['company_id' => 2]);
    T::status($m->get("customers/$cust/documents/$docId/file"), 200, 'control: from company 2 the file downloads');
    $u2 = Env::as('user2');
    T::status($u2->get("customers/$cust/documents/$docId/file"), 200, 'control: a member of company 2 downloads it');
    $m->post('companies/switch', ['company_id' => 1]);
    // logo
    Env::ctl('put_object', ['path' => '2/logo/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png', 'mime' => 'image/png', 'b64' => base64_encode(Samples::png(8, 8))]);
    Env::setRow('company_settings', ['company_id' => 2], ['logo_path' => '2/logo/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png']);
    Env::clearLog();
    T::status($m->get('settings/logo'), 404, 'company 1 has no logo: it does not get the logo of company 2');
    T::eq(count(array_filter(Env::dataLog(), static fn ($e) => str_starts_with((string) $e['p'], '/storage/'))), 0, 'and storage was not asked for the other company\'s path');
    $m->post('companies/switch', ['company_id' => 2]);
    T::status($m->get('settings/logo'), 200, 'company 2 gets its own logo');
    $bs = $m->get('bootstrap')->json();
    T::eq($bs['settings']['has_logo'], true, 'bootstrap of company 2 says it has a logo');
    T::lacks(json_encode($bs), 'aaaaaaaa-aaaa', 'and never shows the storage path');
    $m->post('companies/switch', ['company_id' => 1]);
    T::eq($m->get('bootstrap')->json()['settings']['has_logo'], false, 'bootstrap of company 1 says it has none');
});

// ── export / backup / activity per company ──────────────────────────────────

t('export and backup: each company\'s file holds that company only, whatever the order of the switches', function () {
    $m = Env::as('manager');
    $o = ca_seed_company2($m);
    $a = Env::as('admin');
    $a->post('companies/switch', ['company_id' => 2]);
    Env::clearLog();
    $r = $a->get('export/company');
    T::status($r, 200, 'backup of company 2');
    T::contains($r->raw, 'Beta Only Customer', 'it holds the Beta customer');
    T::lacks($r->raw, 'Seeded Customer', 'and none of company 1\'s customers');
    T::lacks($r->raw, 'Alpha Brand', 'nor its brands');
    T::eq(json_decode($r->raw, true)['meta']['company']['id'], 2, 'meta names company 2');
    ca_scoped_to(2, 'backup of 2');
    foreach (['customers', 'quotes', 'brands', 'invoices', 'users', 'activity'] as $entity) {
        Env::clearLog();
        $e = $a->get("export/$entity?format=json");
        T::status($e, 200, "export $entity (company 2)");
        T::lacks($e->raw, 'Seeded Customer', "export $entity of company 2: no company 1 customer");
        T::lacks($e->raw, 'Alpha Brand', "export $entity of company 2: no company 1 brand");
        if ($entity !== 'users') { ca_scoped_to(2, "export $entity"); }
    }
    $a->post('companies/switch', ['company_id' => 1]);
    Env::clearLog();
    $r = $a->get('export/company');
    T::status($r, 200, 'backup of company 1');
    T::contains($r->raw, 'Seeded Customer', 'it holds the Alpha customer');
    T::lacks($r->raw, 'Beta Only', 'and nothing of Beta: no customer, quote, invoice, document or draft');
    T::lacks($r->raw, 'Beta Brand', 'nor the Beta brand');
    T::eq(json_decode($r->raw, true)['meta']['company']['id'], 1, 'meta names company 1');
    ca_scoped_to(1, 'backup of 1');
    // the stale tab cannot pull the other company's backup either
    $stale = new Client(Env::$apiBase); $stale->cookie = $a->cookie; $stale->csrf = $a->csrf; $stale->company = 2;
    foreach (['export/company', 'export/files', 'export/customers?format=csv'] as $path) {
        Env::clearLog();
        T::status($stale->get($path), 409, "a tab showing company 2 cannot export from the session company: $path");
        T::eq(Env::dataLog(), [], "$path: the database was not touched");
    }
    // files manifest
    $files = $a->get('export/files')->json();
    T::eq(array_column($files['files'], 'document_id'), [], 'company 1 has no stored file: the manifest does not list company 2\'s document');
    $a->post('companies/switch', ['company_id' => 2]);
    T::eq(count($a->get('export/files')->json()['files']), 1, 'company 2\'s manifest lists its own document');
});

t('activity: each company\'s feed holds that company\'s events only', function () {
    $m = Env::as('manager');
    $o = ca_seed_company2($m);
    $m->post('companies/switch', ['company_id' => 1]);
    $m->post('customers', ['name' => 'Alpha Event Customer']);
    $rows1 = $m->get('activity')->json();
    T::ok(is_array($rows1) && isset($rows1['rows']), 'activity answers rows');
    T::lacks(json_encode($rows1), 'Beta Only', 'company 1 feed: no Beta text');
    foreach ($rows1['rows'] as $row) { T::eq($row['company_id'] ?? 1, 1, 'company 1 feed: every row belongs to company 1'); }
    $m->post('companies/switch', ['company_id' => 2]);
    $rows2 = $m->get('activity')->json();
    T::lacks(json_encode($rows2), 'Alpha Event Customer', 'company 2 feed: no Alpha text');
    T::ok(count($rows2['rows']) > 0, 'company 2 has events of its own');
    Env::clearLog();
    $m->get('activity?entity=customers&entity_id=1');
    ca_scoped_to(2, 'activity with filters');
    $m->post('companies/switch', ['company_id' => 1]);
    $user = Env::as('user');
    T::eq($user->get('activity')->json()['rows'], [], 'a plain user gets no feed in any company');
});

// ── a company changes under a running session ───────────────────────────────

t('the company archived while a session is working in it: writes are refused with a sentence (not a 500), reads still work, the page learns it on the next refresh', function () {
    $m = Env::as('manager');                          // session in company 1
    $a = Env::as('admin');
    T::status($a->patch('companies/1', ['is_active' => false]), 200, 'the admin archives company 1 (company 2 stays active)');
    Env::clearLog();
    $r = $m->post('customers', ['name' => 'Written after the archive']);
    T::ok(in_array($r->status, [403, 409], true), 'a write after the archive is refused: HTTP ' . $r->status . ' ' . $r->raw);
    T::ok($r->error() !== '' && !str_contains($r->raw, 'rest/v1'), 'with a plain sentence: ' . $r->error());
    T::eq(array_values(array_filter(ca_rows('customers'), static fn ($x) => ($x['name'] ?? '') === 'Written after the archive')), [], 'nothing was written');
    T::status($m->get('customers'), 200, 'reading still works');
    $bs = $m->get('bootstrap')->json();
    T::eq($bs['companies']['companies'][0]['archived'], true, 'bootstrap now says company 1 is archived');
    T::ok(!in_array('quote', $bs['permissions'], true) && !in_array('edit_masters', $bs['permissions'], true), 'and the write permissions are gone from the list');
    T::status($m->post('customers', ['name' => 'Written after the refresh']), 403, 'the API refuses before asking the database');
    T::contains($m->post('customers', ['name' => 'x'])->error(), 'archived', 'and says the company is archived');
});

t('a membership taken away while the person is working: no data flows from that company any more', function () {
    $u = Env::as('user');                              // member of 1 and 3
    T::status($u->get('customers'), 200, 'before');
    Env::ctl('seed', ['tables' => []]);
    $state = Env::state();
    $kept = array_values(array_filter($state['tables']['user_companies'], static fn ($r) => !($r['user_id'] === Env::UID['user'] && $r['company_id'] === 1)));
    Env::setRow('user_companies', ['user_id' => Env::UID['user'], 'company_id' => 1], ['company_id' => 99]);          // the membership of company 1 is gone (the fake has no delete control)
    Env::clearLog();
    $r = $u->get('customers');
    T::ok($r->status === 403 || ($r->status === 200 && $r->json()['rows'] === []), 'reading company 1 now: HTTP ' . $r->status . ' ' . substr($r->raw, 0, 120));
    T::lacks($r->raw, 'Seeded Customer', 'no company 1 data is read');
    $w = $u->post('customers', ['name' => 'After the membership went']);
    T::ok(in_array($w->status, [403, 409], true), 'writing: HTTP ' . $w->status);
    T::eq(array_values(array_filter(ca_rows('customers'), static fn ($x) => ($x['name'] ?? '') === 'After the membership went')), [], 'nothing was written');
    $q = $u->post('quotes', ['quote' => Env::quoteBody()]);
    T::ok($q->status >= 400, 'a quote: HTTP ' . $q->status);
    // the next refresh moves the person to a company they still have (3 is archived: read-only; 1 is gone)
    $c = $u->get('companies')->json();
    T::eq(array_column($c['companies'], 'id'), [3], 'the list now holds only company 3');
    T::eq($c['active'], 3, 'the active company moved to it');
    T::status($u->get('customers'), 409, 'and the old header (1) is stale');
    $u->company = 3;
    T::status($u->get('customers'), 200, 'the new header works (read-only company)');
});

// ── a new company ───────────────────────────────────────────────────────────

t('a new company starts empty for everybody, sees nothing of the others, and numbers on its own', function () {
    $m = Env::as('manager');
    $o = ca_seed_company2($m);                        // company 2 now holds a lot, company 1 holds the seeds
    $a = Env::as('admin');
    $cr = $a->post('companies', ['name' => 'Delta New Co']);
    T::status($cr, 201, 'created');
    $new = $cr->json()['created'];
    T::status($a->post('companies/switch', ['company_id' => $new]), 200, 'the admin opens it');
    foreach (['customers', 'quotes', 'invoices', 'purchase-orders', 'brands', 'products', 'units', 'product-categories', 'bom-groups', 'bom-templates', 'pricelists'] as $path) {
        $r = $a->get($path);
        $j = $r->json();
        T::status($r, 200, "GET $path in the new company");
        T::eq($j['rows'] ?? $j, [], "$path is empty in the new company");
    }
    $bs = $a->get('bootstrap')->json();
    foreach (['brands', 'products', 'bom_templates', 'pricelists', 'units', 'categories', 'bom_groups', 'prices'] as $k) { T::eq($bs[$k] ?? [], [], "bootstrap.$k is empty"); }
    $data = $bs; unset($data['companies'], $data['profile'], $data['me']);       // (the company LIST names every company of an admin, on purpose)
    T::lacks(json_encode($data), 'Alpha Brand', 'bootstrap: no Alpha data');
    T::lacks(json_encode($data), 'Beta', 'bootstrap: no Beta data');
    $d = $a->get('dashboard')->json();
    T::eq($d['quotes']['total'] ?? 0, 0, 'dashboard: zero quotes');
    T::eq($a->get('activity')->json()['rows'] === [] || count($a->get('activity')->json()['rows']) <= 2, true, 'activity: at most the company\'s own creation');
    // the manager (companies 1, 2, 3 only) does not see it, cannot switch to it, and a stale tab showing it is refused
    $companies = $m->get('companies')->json();
    T::ok(!in_array($new, array_column($companies['companies'], 'id'), true), 'the manager\'s company list does not include the new company');
    T::status($m->post('companies/switch', ['company_id' => $new]), 403, 'the manager cannot switch to it');
    $m->company = $new;
    T::status($m->get('customers'), 409, 'a header naming it is refused for the manager');
    // the admin ticks it for the manager: now it opens, still empty
    T::status($a->patch('users/' . Env::UID['manager'], ['companies' => [1, 2, 3, $new]]), 200, 'the admin gives it to the manager');
    $m->company = 1;
    T::status($m->post('companies/switch', ['company_id' => $new]), 200, 'now the manager opens it');
    T::eq($m->get('customers')->json()['rows'], [], 'and finds it empty');
    Env::clearLog();
    $q = $m->post('quotes', ['quote' => Env::quoteBody(['customer_name' => 'First Delta customer'])]);
    ca_scoped_to($new, 'first quote of the new company');
    T::eq(lastRpc('save_quote')['p_company'] ?? null, $new, 'its first quote is saved in the new company');
});
