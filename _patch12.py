B = "C:/My solar/Box Estimator-wt/p3-api/"

def rw(p, fn):
    s = open(B + p, encoding='utf-8').read()
    s = fn(s)
    open(B + p, 'w', encoding='utf-8', newline='\n').write(s)

def quotes(s):
    def sub(a, b):
        nonlocal s
        assert a in s, a[:80]
        s = s.replace(a, b, 1)
    sub("""    $bad = $m->post("quotes/{$q['id']}/status", ['expected_updated_at' => $won->json()['updated_at'], 'status' => 'draft']);
    T::status($bad, 409, 'won -> draft is not allowed');
    T::contains($bad->error(), 'cannot become', 'the function\\'s sentence');
    $edit = $m->put("quotes/{$q['id']}", ['expected_updated_at' => $won->json()['updated_at'], 'quote' => Env::quoteBody()]);
    T::status($edit, 409, 'a won quote cannot be edited');""", """    $bad = $m->post("quotes/{$q['id']}/status", ['expected_updated_at' => $won->json()['updated_at'], 'status' => 'won']);
    T::status($bad, 409, 'won -> won is not a change');
    T::eq($bad->error(), 'This quote is won and cannot be changed to won.', 'the function\\'s sentence passes through unchanged');
    $edit = $m->put("quotes/{$q['id']}", ['expected_updated_at' => $won->json()['updated_at'], 'quote' => Env::quoteBody()]);
    T::status($edit, 200, 'a manager may edit a won quote (no invoice yet)');
    $won = $m->get("quotes/{$q['id']}");
    $userEdit = $u->put("quotes/{$q['id']}", ['expected_updated_at' => $won->json()['updated_at'], 'quote' => Env::quoteBody()]);
    T::eq([$userEdit->status, $userEdit->error()], [403, 'A won quote can only be changed by a manager.'], 'a user may not: the sentence passes through');""")
    sub("""    T::status($v, 400, 'void needs a reason');
    T::contains($v->error(), 'Reason', 'says so');""", """    T::eq([$v->status, $v->error()], [400, 'Give a reason for voiding the quote.'], 'void needs a reason: the function\\'s own sentence');""")
    s += r"""
t('SQL rule changes pass through: a user edits only an own DRAFT and may void an own draft; sentences unchanged', function () {
    $m = Env::as('manager');
    $u = Env::as('user');
    $own = makeQuote($u);
    $other = makeQuote($m);
    $r = $u->put("quotes/{$other['id']}", ['expected_updated_at' => $other['updated_at'], 'quote' => Env::quoteBody()]);
    T::eq([$r->status, $r->error()], [403, 'You can only change quotes you created.'], 'a colleague quote');
    $sent = $u->post("quotes/{$own['id']}/status", ['expected_updated_at' => $own['updated_at'], 'status' => 'sent'])->json();
    $r = $u->put("quotes/{$own['id']}", ['expected_updated_at' => $sent['updated_at'], 'quote' => Env::quoteBody()]);
    T::eq([$r->status, $r->error()], [403, 'A sent quote can only be changed by a manager.'], 'own quote once sent');
    $draft = makeQuote($u);
    $r = $u->post("quotes/{$draft['id']}/status", ['expected_updated_at' => $draft['updated_at'], 'status' => 'void']);
    T::eq([$r->status, $r->error()], [400, 'Give a reason for voiding the quote.'], 'void needs a reason');
    $r = $u->post("quotes/{$draft['id']}/status", ['expected_updated_at' => $draft['updated_at'], 'status' => 'void', 'reason' => 'Typed by mistake']);
    T::eq([$r->status, $r->json()['status'] ?? null], [200, 'void'], 'a user voids an own draft');
    $r = $u->post("quotes/{$other['id']}/status", ['expected_updated_at' => $other['updated_at'], 'status' => 'void', 'reason' => 'x']);
    T::eq([$r->status, $r->error()], [403, 'Only a manager can change the status of this quote.'], 'not a colleague quote');
    $r = $u->post("quotes/{$sent['id']}/status", ['expected_updated_at' => $sent['updated_at'], 'status' => 'void', 'reason' => 'x']);
    T::eq([$r->status, $r->error()], [403, 'Only a manager can change the status of this quote.'], 'not an own quote that is already sent');
    $fresh = $u->get("quotes/{$draft['id']}")->json();
    $r = $u->put("quotes/{$draft['id']}", ['expected_updated_at' => $fresh['updated_at'], 'quote' => Env::quoteBody()]);
    T::eq([$r->status, $r->error()], [409, 'A void quote cannot be edited. An administrator can restore it first.'], 'a void quote');
});

t('invoices come back FLAT, exactly as the database builds them (no re-nesting)', function () {
    $m = Env::as('manager');
    $q = wonQuote($m);
    $flat = ['subtotal' => 100, 'freight' => 0, 'other_charges' => 0, 'discount_amount' => 0, 'taxable' => 100, 'gst_rate' => 18, 'gst_amount' => 18, 'grand_total' => 118, 'round_off' => 0,
             'customer_id' => 1, 'seq' => 1, 'quote_saved_at' => '2026-10-14T10:00:00.000001+00:00', 'voided_with_quote' => null, 'overdue_days' => 0];
    Env::ctl('seed', ['tables' => ['invoices' => [['id' => 90, 'company_id' => 1, 'quote_id' => $q['id'], 'qno' => 'Q-0001', 'invoice_no' => 'INV/2026-27/0090', 'fy' => '2026-27',
        'invoice_date' => '2026-10-14', 'due_date' => '2026-11-14', 'customer_name' => 'C', 'title' => 'T', 'amount' => 118, 'note' => '', 'payments' => [], 'paid_amount' => 0, 'balance' => 118,
        'status' => 'unpaid', 'is_overdue' => false, 'updated_at' => '2026-10-14T10:00:00.000002+00:00'] + $flat]]]);
    Env::clearLog();
    $one = $m->get('invoices/90')->json();
    foreach ($flat as $k => $v) { T::ok(array_key_exists($k, $one) && $one[$k] === $v, "get_invoice answers $k flat: " . json_encode($one[$k] ?? 'missing')); }
    T::ok(!array_key_exists('totals', $one) && !array_key_exists('customer', $one), 'nothing was nested under totals / customer');
    $list = $m->get('invoices')->json()['rows'][0];
    $keys = ['subtotal', 'freight', 'gst_rate', 'grand_total', 'round_off', 'customer_id', 'seq', 'quote_saved_at', 'voided_with_quote', 'overdue_days'];
    foreach ($keys as $k) { T::ok(array_key_exists($k, $list), "the list row carries $k"); }
    $calls = array_values(array_filter(Env::dataLog(), static fn ($e) => $e['p'] === '/rest/v1/v_invoices'));
    foreach ($keys as $k) { T::contains((string) $calls[0]['q']['select'], $k, "the list asks for $k"); }
});

t('activity returns the audit detail untouched (qno, customer, invoice_no, po_no)', function () {
    $detail = ['qno' => 'Q-0042', 'customer' => 'Sun Fields', 'invoice_no' => 'INV/2026-27/0007', 'po_no' => 'PO/2026-27/0003', 'nested' => ['a' => [1, 2, ['b' => null]]], 'from' => 'sent', 'to' => 'won'];
    Env::ctl('seed', ['tables' => ['audit_log' => [['id' => 1, 'company_id' => 1, 'at' => '2026-10-14T10:00:00+00:00', 'actor' => Env::UID['manager'], 'username' => 'Manager', 'source' => 'api',
        'action' => 'quote_status', 'entity' => 'quote', 'entity_id' => '42', 'detail' => $detail]]]]);
    $r = Env::as('manager')->get('activity');
    T::status($r, 200, 'activity');
    T::eq($r->json()['rows'][0]['detail'], $detail, 'detail is exactly what the database stored');
    T::eq(array_keys($r->json()['rows'][0]), ['id', 'at', 'actor', 'username', 'source', 'action', 'entity', 'entity_id', 'detail'], 'row columns');
});
"""
    return s
rw('tests/php/cases/routes_quotes_test.php', quotes)

def masters2(s):
    return s + r"""
t('pricelists from the view v_pricelists (USE_V_PRICELISTS=1): price_count for cost roles, never for a user', function () {
    $m0 = Env::as('manager');
    $a = $m0->post('pricelists', ['name' => 'Dealer', 'copy_from_matrix' => true])->json();
    $base = Env::apiWith('vpl', ['USE_V_PRICELISTS' => '1']);
    $m = new Client($base);
    $m->login(Env::email('manager'), Env::PASSWORDS['manager']);
    $u = new Client($base);
    $u->login(Env::email('user'), Env::PASSWORDS['user']);
    Env::clearLog();
    $list = $m->get('pricelists')->json();
    T::eq([$list[0]['name'], $list[0]['price_count'], isset($list[0]['created_at'])], ['Dealer', 1, true], 'the manager list');
    $reads = array_unique(array_column(array_filter(Env::dataLog(), static fn ($e) => $e['m'] === 'GET' && str_contains($e['p'], 'pricelist')), 'p'));
    T::ok(in_array('/rest/v1/v_pricelists', $reads, true) && !in_array('/rest/v1/pricelists', $reads, true), 'read from the view: ' . json_encode(array_values($reads)));
    foreach (Env::dataLog() as $e) { T::lacks(json_encode($e['q']['select'] ?? ''), 'pricelist_prices(count)', 'no embedded count when the view is on'); }
    $ul = $u->get('pricelists');
    T::lacks($ul->raw, 'price_count', 'a user: the NULL count is not sent');
    T::ok(isset($ul->json()[0]['created_at']), 'a user still gets created_at');
    $one = $m->get('pricelists/' . $a['id'])->json();
    T::eq([$one['price_count'], count($one['prices'])], [1, 1], 'get one');
    $uo = $u->get('pricelists/' . $a['id'])->json();
    T::ok(!array_key_exists('price_count', $uo) && !array_key_exists('prices', $uo), 'get one as a user');
    Env::clearLog();
    $p = $m->patch('pricelists/' . $a['id'], ['expected_updated_at' => $a['updated_at'], 'notes' => 'n']);
    T::eq([$p->status, $p->json()['price_count']], [200, 1], 'write answers come from the view too');
    $writes = array_filter(Env::dataLog(), static fn ($e) => $e['m'] === 'PATCH');
    T::eq(array_values(array_unique(array_column($writes, 'p'))), ['/rest/v1/pricelists'], 'the write itself went to the table');
});

t('the profile reads carry must_change_password (the password routes of P3C use it)', function () {
    Env::setRow('profiles', ['user_id' => Env::UID['user']], ['must_change_password' => true]);
    $c = new Client(Env::$apiBase);
    $login = $c->login(Env::email('user'), Env::PASSWORDS['user']);
    T::eq($login->json()['must_change_password'], true, 'sign-in answer');
    T::eq($c->get('auth/me')->json()['must_change_password'], true, 'auth/me');
    T::eq($c->get('bootstrap')->json()['profile']['must_change_password'], true, 'bootstrap profile');
    $reads = array_filter(Env::dataLog(), static fn ($e) => $e['p'] === '/rest/v1/profiles' && $e['m'] === 'GET');
    foreach ($reads as $e) { T::contains((string) ($e['q']['select'] ?? ''), 'must_change_password', 'the profiles read asks for the column'); }
    T::ok(count($reads) >= 3, 'three reads checked');
    T::eq(Env::as('manager')->get('auth/me')->json()['must_change_password'], false, 'false for everybody else');
    Env::setRow('profiles', ['user_id' => Env::UID['user']], ['must_change_password' => false]);
    T::eq($c->get('auth/me')->json()['must_change_password'], false, 'and follows the database on the next read');
});
"""
rw('tests/php/cases/routes_masters2_test.php', masters2)

def authk(s):
    a = "['id', 'email', 'full_name', 'name', 'role', 'can_see_cost', 'permissions', 'active_company_id', 'csrf_token']"
    assert a in s
    return s.replace(a, "['id', 'email', 'full_name', 'name', 'role', 'can_see_cost', 'must_change_password', 'permissions', 'active_company_id', 'csrf_token']")
rw('tests/php/cases/auth_test.php', authk)

def example(s):
    a = "    'USE_V_CUSTOMERS'      => '',"
    assert a in s
    i = s.index(a)
    j = s.index("\n", i)
    new = ("    'USE_V_CUSTOMERS'      => '1',                             // '1': customers are read from the SQL view estimator.v_customers (customers + quote_count, doc_count). Part of the final SQL.\n"
           "    'USE_V_PRICELISTS'     => '1',                             // '1': pricelists are read from estimator.v_pricelists (pricelists + price_count, NULL for role user). '' = embedded-count fallback.")
    return s[:i] + new + s[j:]
rw('estimator-config.php.example', example)
print('ok')
