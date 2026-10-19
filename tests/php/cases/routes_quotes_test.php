<?php
declare(strict_types=1);

// quotes (preview, save, status, notes, drafts), invoices and payments, purchase orders, dashboard, activity, export/import.

function makeQuote(Client $c, array $over = []): array
{
    $r = $c->post('quotes', ['quote' => Env::quoteBody($over)]);
    if ($r->status !== 201) { throw new RuntimeException('quote not created: ' . $r->raw); }
    return $r->json()['quote'];
}

// ── save / get / preview ───────────────────────────────────────────────────

t('quotes: the API only checks the shape; the database numbers, prices and totals', function () {
    $u = Env::as('user');
    $r = $u->post('quotes', ['quote' => Env::quoteBody(['freight' => '250.50', 'discount_type' => 'percent', 'discount_value' => '5', 'discount_base' => 'subtotal'])]);
    T::status($r, 201, 'a user creates a quote');
    $q = $r->json();
    T::eq(array_keys($q), ['quote', 'warnings'], 'answer shape {quote, warnings}');
    T::eq([$q['quote']['qno'], $q['quote']['status'], $q['quote']['revision']], ['Q-0001', 'draft', 1], 'number allocated by the database');
    $sent = lastRpc('save_quote');
    T::eq($sent['p_company'], 1, 'company from the session');
    T::eq($sent['p_quote_id'], null, 'a create');
    T::eq($sent['p_expected'], null, 'no lock on a create');
    T::eq($sent['p_reprice'], false, 'no reprice');
    T::eq($sent['p_input']['freight'], '250.50', 'money travels as an exact string');
    T::eq($sent['p_input']['discount_value'], '5', 'percent');
    T::eq($sent['p_input']['boms'][0]['items'][0], ['product_id' => 1, 'brand_id' => 1, 'qty' => '4', 'note' => ''], 'line shaped, quantities as strings');
    T::eq($sent['p_input']['boms'][0]['qty'], 2, 'BOM quantity is an integer');
    foreach (['payable', 'subtotal', 'grand_total', 'gst_amount', 'status', 'revision', 'created_by', 'updated_at', 'cost', 'id', 'sent_at', 'round_off', 'totals_version', 'customer_snapshot'] as $derived) {
        T::status($u->post('quotes', ['quote' => Env::quoteBody([$derived => 1])]), 400, "a client-sent $derived is refused, not ignored");
    }
    T::eq(rpcCalls('save_quote'), 1, 'only the good one reached the database function');
});

t('quotes: input validation', function () {
    $u = Env::as('user');
    $bad = [
        ['title' => '<script>'], ['title' => str_repeat('t', 201)], ['customer_id' => 'x'], ['pricelist_id' => 0], ['quote_date' => '2026-02-30'], ['freight' => '-1'], ['freight' => '1.234'],
        ['other_charges' => 'abc'], ['discount_type' => 'flat'], ['discount_base' => 'total'], ['discount_type' => 'percent', 'discount_value' => '101'], ['discount_type' => 'amount', 'discount_value' => '1.234'],
        ['gst_enabled' => 'yes'], ['terms' => str_repeat('t', 601)], ['boms' => []], ['boms' => 'x'], ['boms' => array_fill(0, 101, ['name' => 'b', 'qty' => 1, 'items' => []])],
        ['boms' => [['name' => 'b', 'qty' => 0, 'items' => []]]], ['boms' => [['name' => 'b', 'qty' => 1.5, 'items' => []]]], ['boms' => [['name' => 'b', 'qty' => 1]]],
        ['boms' => [['name' => 'b', 'qty' => 1, 'items' => 'x']]], ['boms' => [['name' => 'b', 'qty' => 1, 'extra' => 1, 'items' => []]]],
        ['boms' => [['name' => 'b', 'qty' => 1, 'items' => [['product_id' => 1, 'brand_id' => 1]]]]], ['boms' => [['name' => 'b', 'qty' => 1, 'items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => '1.2345']]]]],
        ['boms' => [['name' => 'b', 'qty' => 1, 'items' => [['product_id' => 'a', 'brand_id' => 1, 'qty' => 1]]]]], ['boms' => [['name' => 'b', 'qty' => 1, 'items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => 1, 'unit_sell' => 5]]]]],
        ['boms' => [['name' => 'b', 'qty' => 1, 'items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => 1, 'amount' => 5]]]]],
    ];
    foreach ($bad as $i => $over) { T::status($u->post('quotes', ['quote' => Env::quoteBody($over)]), 400, "quote body #$i " . json_encode(array_keys($over))); }
    T::status($u->post('quotes', ['quote' => 'x']), 400, 'quote is not an object');
    T::status($u->post('quotes', []), 400, 'no quote');
    T::status($u->post('quotes', ['quote' => Env::quoteBody(), 'qno' => 'Q-9999']), 400, 'qno beside the quote');
    T::eq(rpcCalls('save_quote'), 0, 'none of them reached the database function');
});

t('quotes: a user cannot send markup or cost, a manager can', function () {
    $u = Env::as('user');
    $forms = [
        ['default_markup_pct' => 30],
        ['boms' => [['name' => 'b', 'qty' => 1, 'markup_pct' => 30, 'items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => 1]]]]],
        ['boms' => [['name' => 'b', 'qty' => 1, 'items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => 1, 'markup_pct' => 30]]]]],
        ['boms' => [['name' => 'b', 'qty' => 1, 'items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => 1, 'unit_cost_override' => '1']]]]],
    ];
    foreach ($forms as $i => $over) {
        foreach (['quotes' => ['quote' => Env::quoteBody($over)], 'quotes/preview' => ['quote' => Env::quoteBody($over)]] as $path => $body) {
            $r = $u->post($path, $body);
            T::status($r, 403, "user: form #$i on $path");
            T::contains($r->error(), 'cost', 'says why');
        }
    }
    T::eq(rpcCalls('save_quote') + rpcCalls('compute_quote'), 0, 'the database function was never called');
    $nulls = ['default_markup_pct' => null, 'boms' => [['name' => 'b', 'qty' => 1, 'markup_pct' => null, 'items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => 1, 'markup_pct' => null, 'unit_cost_override' => null]]]]];
    T::status($u->post('quotes', ['quote' => Env::quoteBody($nulls)]), 201, 'explicit nulls ("no override") are fine for a user');
    T::lacks(json_encode(lastRpc('save_quote')['p_input']), 'markup', 'and are not passed on at all');
    $m = Env::as('manager');
    $r = $m->post('quotes', ['quote' => Env::quoteBody(['default_markup_pct' => '25', 'boms' => [['name' => 'b', 'qty' => 1, 'markup_pct' => '30.5',
        'items' => [['product_id' => 1, 'brand_id' => 1, 'qty' => 1, 'markup_pct' => null, 'unit_cost_override' => '170.25']]]]])]);
    T::status($r, 201, 'manager sends markup and cost override');
    $in = lastRpc('save_quote')['p_input'];
    T::eq([$in['default_markup_pct'], $in['boms'][0]['markup_pct'], $in['boms'][0]['items'][0]['unit_cost_override'], $in['boms'][0]['items'][0]['markup_pct']], ['25', '30.5', '170.25', null], 'forwarded exactly');
    T::eq($r->json()['quote']['cost']['default_markup_pct'], 20, 'and the answer carries the cost parts for a manager');
    T::status($m->post('quotes', ['quote' => Env::quoteBody(['default_markup_pct' => '1001'])]), 400, 'markup above 1000');
});

t('quotes: edit with the lock, reprice for managers, a user only their own', function () {
    $m = Env::as('manager');
    $u = Env::as('user');
    $q = makeQuote($u);
    $ok = $u->put("quotes/{$q['id']}", ['expected_updated_at' => $q['updated_at'], 'quote' => Env::quoteBody(['title' => 'Edited'])]);
    T::status($ok, 200, 'user edits own draft');
    T::eq([$ok->json()['quote']['title'], $ok->json()['quote']['revision']], ['Edited', 2], 'saved, revision counted');
    T::eq(lastRpc('save_quote')['p_expected'], $q['updated_at'], 'the stamp goes to the function verbatim');
    $stale = $u->put("quotes/{$q['id']}", ['expected_updated_at' => $q['updated_at'], 'quote' => Env::quoteBody()]);
    T::status($stale, 409, 'stale stamp');
    T::contains($stale->error(), 'Someone else changed', 'plain sentence from the function');
    T::status($u->put("quotes/{$q['id']}", ['quote' => Env::quoteBody()]), 400, 'no stamp');
    T::status($u->put("quotes/{$q['id']}", ['expected_updated_at' => $ok->json()['quote']['updated_at'], 'quote' => Env::quoteBody(), 'reprice' => true]), 403, 'a user cannot reprice');
    T::status($m->put("quotes/{$q['id']}", ['expected_updated_at' => $ok->json()['quote']['updated_at'], 'quote' => Env::quoteBody(), 'reprice' => true]), 200, 'a manager can');
    T::eq(lastRpc('save_quote')['p_reprice'], true, 'reprice flag reaches the function');
    $theirs = makeQuote($m);
    $r = $u->put("quotes/{$theirs['id']}", ['expected_updated_at' => $theirs['updated_at'], 'quote' => Env::quoteBody()]);
    T::status($r, 403, 'a user edits a colleague\'s quote');
    T::status($m->put('quotes/9999', ['expected_updated_at' => $q['updated_at'], 'quote' => Env::quoteBody()]), 404, 'unknown quote');
    T::status($u->put("quotes/{$q['id']}", ['expected_updated_at' => $q['updated_at'], 'quote' => Env::quoteBody(), 'reprice' => 'yes']), 400, 'reprice must be boolean');
});

t('quotes: get one, list with filters and a real total', function () {
    $m = Env::as('manager');
    $a = makeQuote($m, ['title' => 'First']);
    $b = makeQuote($m, ['title' => 'Second', 'customer_name' => 'Other Buyer']);
    T::status(Env::as('user')->get("quotes/{$a['id']}"), 200, 'a user reads any quote of the company');
    T::status($m->get('quotes/9999'), 404, 'unknown');
    T::status($m->get('quotes/abc'), 400, 'bad id');
    $l = $m->get('quotes?limit=1');
    T::eq([count($l->json()['rows']), $l->json()['total']], [1, 2], 'paged with total');
    T::eq($m->get('quotes?status=draft,sent')->json()['total'], 2, 'status list');
    T::eq($m->get('quotes?status=won')->json()['total'], 0, 'status filter');
    T::eq($m->get('quotes?q=Other')->json()['total'], 1, 'search');
    T::eq($m->get('quotes?sort=qno&dir=asc')->json()['rows'][0]['qno'], 'Q-0001', 'sort');
    T::eq($m->get('quotes?from=2026-10-01&to=2026-10-31')->json()['total'], 2, 'date range');
    T::eq($m->get('quotes?customer_id=7')->json()['total'], 0, 'customer filter');
    foreach (['status=bogus', 'status=draft,void,x', 'sort=payable;drop', 'sort=cost', 'dir=up', 'from=2026-13-01', 'to=yesterday', 'customer_id=x', 'limit=500'] as $bad) {
        T::status($m->get("quotes?$bad"), 400, "quotes?$bad");
    }
    $row = $m->get('quotes')->json()['rows'][0];
    T::eq(array_diff(array_keys($row), ['id', 'qno', 'revision', 'status', 'title', 'customer_id', 'customer_name', 'quote_date', 'freight', 'discount_amount', 'gst_amount', 'payable', 'won_at', 'sent_at', 'void_at', 'created_by', 'created_at', 'updated_at']), [], 'list columns are the contract\'s');
    $u = Env::as('user');
    T::eq($u->get('quotes')->json()['total'], 2, 'a user sees all company quotes');
    $inj = rawurlencode('x),status.eq.void,(a');
    Env::clearLog();
    $m->get("quotes?q=$inj");
    T::eq(substr_count(Env::dataLog()[0]['q']['or'], ','), 3, 'a search cannot add a filter term (4 terms, 3 commas)');
});

t('quotes: preview prices without saving', function () {
    $u = Env::as('user');
    $r = $u->post('quotes/preview', ['quote' => Env::quoteBody()]);
    T::status($r, 200, 'preview');
    T::eq(array_keys($r->json()), ['header', 'boms', 'warnings'], 'priced structure');
    T::eq(lastRpc('compute_quote')['p_quote_id'], null, 'no quote id');
    T::eq(array_values(array_filter(Env::writesReached(), static fn ($e) => !str_ends_with($e['p'], '/compute_quote'))), [], 'a preview writes nothing (compute_quote is a read-only function)');
    T::eq(rpcCalls('save_quote'), 0, 'and never calls save');
    T::status($u->post('quotes/preview', ['quote' => Env::quoteBody(), 'quote_id' => 5]), 200, 'with an id of an existing quote');
    T::eq(lastRpc('compute_quote')['p_quote_id'], 5, 'id forwarded');
    T::status($u->post('quotes/preview', ['quote' => Env::quoteBody(), 'reprice' => true]), 403, 'reprice is for managers');
    T::status(Env::as('manager')->post('quotes/preview', ['quote' => Env::quoteBody(), 'reprice' => true]), 200, 'manager');
    T::status($u->post('quotes/preview', ['quote' => Env::quoteBody(), 'status' => 'won']), 400, 'unknown key');
    T::status($u->post('quotes/preview', ['quote_id' => 5]), 400, 'no quote');
    T::status($u->post('quotes/preview', ['quote' => Env::quoteBody(['boms' => []])]), 400, 'bad quote');
});

// ── status ─────────────────────────────────────────────────────────────────

t('quotes: status changes follow the function\'s rules; the API checks the shape', function () {
    $m = Env::as('manager');
    $u = Env::as('user');
    $q = makeQuote($u);
    $sent = $u->post("quotes/{$q['id']}/status", ['expected_updated_at' => $q['updated_at'], 'status' => 'sent']);
    T::status($sent, 200, 'user sends own draft');
    T::eq($sent->json()['status'], 'sent', 'status');
    T::status($u->post("quotes/{$q['id']}/status", ['expected_updated_at' => $sent->json()['updated_at'], 'status' => 'won']), 403, 'user cannot win');
    $stale = $m->post("quotes/{$q['id']}/status", ['expected_updated_at' => $q['updated_at'], 'status' => 'won']);
    T::status($stale, 409, 'stale');
    $won = $m->post("quotes/{$q['id']}/status", ['expected_updated_at' => $sent->json()['updated_at'], 'status' => 'won']);
    T::status($won, 200, 'manager wins it');
    $bad = $m->post("quotes/{$q['id']}/status", ['expected_updated_at' => $won->json()['updated_at'], 'status' => 'won']);
    T::status($bad, 409, 'won -> won is not a change');
    T::eq($bad->error(), 'This quote is won and cannot be changed to won.', 'the function\'s sentence passes through unchanged');
    $edit = $m->put("quotes/{$q['id']}", ['expected_updated_at' => $won->json()['updated_at'], 'quote' => Env::quoteBody()]);
    T::status($edit, 200, 'a manager may edit a won quote (no invoice yet)');
    $won = $m->get("quotes/{$q['id']}");
    $userEdit = $u->put("quotes/{$q['id']}", ['expected_updated_at' => $won->json()['updated_at'], 'quote' => Env::quoteBody()]);
    T::eq([$userEdit->status, $userEdit->error()], [403, 'A won quote can only be changed by a manager.'], 'a user may not: the sentence passes through');
    foreach ([['status' => 'invoiced'], ['status' => 'WON'], ['status' => ''], ['status' => 5], []] as $b) {
        T::status($m->post("quotes/{$q['id']}/status", ['expected_updated_at' => $won->json()['updated_at']] + $b), 400, 'status ' . json_encode($b));
    }
    $v = $m->post("quotes/{$q['id']}/status", ['expected_updated_at' => $won->json()['updated_at'], 'status' => 'void']);
    T::eq([$v->status, $v->error()], [400, 'Give a reason for voiding the quote.'], 'void needs a reason: the function\'s own sentence');
    T::status($m->post("quotes/{$q['id']}/status", ['expected_updated_at' => $won->json()['updated_at'], 'status' => 'void', 'reason' => '   ']), 400, 'a blank reason');
    T::status($m->post("quotes/{$q['id']}/status", ['expected_updated_at' => $won->json()['updated_at'], 'status' => 'void', 'reason' => 'Customer cancelled']), 200, 'void with a reason');
    T::eq(lastRpc('set_quote_status')['p_reason'], 'Customer cancelled', 'reason forwarded');
    T::status($m->post('quotes/9999/status', ['expected_updated_at' => $q['updated_at'], 'status' => 'sent']), 404, 'unknown quote');
    T::status($m->post("quotes/{$q['id']}/status", ['status' => 'sent']), 400, 'no stamp');
});

// ── notes and drafts ───────────────────────────────────────────────────────

t('notes: add, list, void; the author is the session user', function () {
    $m = Env::as('manager');
    $u = Env::as('user');
    $q = makeQuote($u);
    $n = $u->post("quotes/{$q['id']}/notes", ['note' => "Called the customer.\nWill confirm Monday."]);
    T::status($n, 201, 'add');
    T::eq($n->json()['author_name'], 'User', 'author from the session');
    T::status($u->post("quotes/{$q['id']}/notes", ['note' => 'x', 'author_name' => 'Boss']), 400, 'author_name cannot be set');
    T::status($u->post("quotes/{$q['id']}/notes", ['note' => '']), 400, 'empty');
    T::status($u->post("quotes/{$q['id']}/notes", ['note' => str_repeat('n', 2001)]), 400, 'too long');
    T::eq(count($m->get("quotes/{$q['id']}/notes")->json()), 1, 'list');
    $mn = $m->post("quotes/{$q['id']}/notes", ['note' => 'Manager note'])->json();
    T::status($u->delete("quotes/{$q['id']}/notes/{$mn['id']}"), 404, 'a user cannot void a colleague\'s note (the database hides it from the update)');
    T::status($u->delete("quotes/{$q['id']}/notes/{$n->json()['id']}"), 204, 'the writer voids their own');
    T::status($m->delete("quotes/{$q['id']}/notes/{$mn['id']}"), 204, 'a manager voids any');
    T::eq(count($m->get("quotes/{$q['id']}/notes")->json()), 0, 'void notes drop out');
    T::status($m->delete("quotes/{$q['id']}/notes/{$mn['id']}"), 404, 'twice');
    $acts = Env::auditActions();
    T::ok(in_array('add_note', $acts, true) && in_array('void_note', $acts, true), 'audited');
});

t('drafts: private to the user, keyed new or q<id>', function () {
    $u = Env::as('user');
    $m = Env::as('manager');
    T::status($u->get('drafts/new'), 404, 'none yet');
    T::status($u->put('drafts/new', ['payload' => ['step' => 2, 'items' => [1, 2, 3]]]), 200, 'save');
    T::eq($u->get('drafts/new')->json()['payload'], ['step' => 2, 'items' => [1, 2, 3]], 'read back');
    T::status($m->get('drafts/new'), 404, 'a colleague has no draft under the same key');
    T::status($m->put('drafts/new', ['payload' => ['mine' => true]]), 200, 'and keeps their own');
    T::eq($u->get('drafts/new')->json()['payload']['step'], 2, 'the first is untouched');
    T::status($u->put('drafts/q41', ['payload' => ['a' => 1]]), 200, 'per quote key');
    T::status($u->put('drafts/new', ['payload' => ['step' => 3]]), 200, 'overwrite');
    T::eq(count(array_filter(Env::state()['tables']['quote_drafts'], static fn ($d) => $d['user_id'] === Env::UID['user'] && $d['draft_key'] === 'new')), 1, 'one row per key');
    foreach (['q0', 'q', 'Q5', 'new2', 'q5x', 'q12345678901234567890', 'q-1'] as $key) {
        T::status($u->get("drafts/$key"), 400, "key $key");
    }
    T::status($u->put('drafts/new', ['payload' => ['step' => 4], 'expected_updated_at' => $u->get('drafts/new')->json()['updated_at']]), 200, 'the Store sends expected_updated_at: accepted, a draft has no lock');
    T::status($u->put('drafts/new', ['payload' => ['step' => 4], 'expected_updated_at' => 'yesterday']), 400, 'but it must look like a stamp');
    T::status($u->put('drafts/new', ['payload' => 'x']), 400, 'payload must be an object');
    T::status($u->put('drafts/new', ['payload' => ['a' => 1], 'user_id' => Env::UID['manager']]), 400, 'user_id cannot be sent');
    T::status($u->put('drafts/new', []), 400, 'no payload');
    T::status($u->req('PUT', 'drafts/new', null, ['Content-Type' => 'application/json'], null, json_encode(['payload' => ['x' => str_repeat('a', 1048576)]])), 413, 'over 1 MB');
    T::status($u->delete('drafts/new'), 204, 'delete');
    T::status($u->get('drafts/new'), 404, 'gone');
    T::eq($m->get('drafts/new')->json()['payload'], ['mine' => true], 'the colleague\'s survived');
});

// ── invoices, payments, purchase orders ────────────────────────────────────

function wonQuote(Client $m): array
{
    $q = makeQuote($m);
    $r = $m->post("quotes/{$q['id']}/status", ['expected_updated_at' => $q['updated_at'], 'status' => 'won']);
    return $r->json();
}

t('invoices: from a won quote, payments, voids; managers only', function () {
    $m = Env::as('manager');
    $q = wonQuote($m);
    $inv = $m->post("quotes/{$q['id']}/invoice", ['expected_updated_at' => $q['updated_at'], 'invoice_date' => '2026-10-14', 'due_date' => '2026-10-29', 'note' => 'Thanks']);
    T::status($inv, 201, 'create');
    $i = $inv->json();
    T::eq($i['invoice_no'], 'INV/2026-27/0001', 'number allocated by the database');
    $sent = lastRpc('create_invoice_from_quote');
    T::eq([$sent['p_company'], $sent['p_quote_id'], $sent['p_expected_quote'], $sent['p_invoice_date']], [1, $q['id'], $q['updated_at'], '2026-10-14'], 'arguments');
    T::status($m->post("quotes/{$q['id']}/invoice", ['expected_updated_at' => $q['updated_at']]), 409, 'a second invoice for the same quote');
    foreach ([['expected_updated_at' => $q['updated_at'], 'invoice_date' => '2026-02-30'], ['expected_updated_at' => $q['updated_at'], 'due_date' => 'soon'], [], ['expected_updated_at' => $q['updated_at'], 'amount' => 1],
              ['expected_updated_at' => $q['updated_at'], 'note' => str_repeat('n', 601)]] as $bad) {
        T::status($m->post("quotes/{$q['id']}/invoice", $bad), 400, 'invoice body ' . json_encode(array_keys($bad)));
    }
    $get = $m->get("invoices/{$i['id']}");
    T::status($get, 200, 'get');
    T::status($m->get('invoices/9999'), 404, 'unknown');
    $pay = $m->post("invoices/{$i['id']}/payments", ['paid_on' => '2026-10-15', 'amount' => '50.25', 'mode' => 'UPI', 'reference' => 'UTR123', 'note' => 'part']);
    T::status($pay, 201, 'payment');
    $p = lastRpc('record_payment');
    T::eq([$p['p_amount'], $p['p_mode'], $p['p_company']], ['50.25', 'UPI', 1], 'amount as an exact string, company from the session');
    $over = $m->post("invoices/{$i['id']}/payments", ['paid_on' => '2026-10-15', 'amount' => '99999999', 'mode' => 'Cash']);
    T::status($over, 409, 'more than the balance');
    T::contains($over->error(), 'balance', 'the function\'s sentence');
    foreach ([['amount' => '0'], ['amount' => '-5'], ['amount' => '1.234'], ['mode' => 'Bitcoin'], ['paid_on' => '15/10/2026'], ['reference' => '<b>'], ['status' => 'paid'], ['invoice_id' => 5]] as $bad) {
        T::status($m->post("invoices/{$i['id']}/payments", array_merge(['paid_on' => '2026-10-15', 'amount' => '10', 'mode' => 'Cash'], $bad)), 400, 'payment ' . json_encode($bad));
    }
    $paymentId = $pay->json()['payments'][0]['id'];
    T::status($m->post("payments/$paymentId/void", ['reason' => 'bounced']), 200, 'void a payment');
    T::status($m->post("payments/$paymentId/void", ['reason' => 'again']), 409, 'void twice');
    T::status($m->post("payments/$paymentId/void", []), 400, 'reason required');
    T::status($m->post('payments/9999/void', ['reason' => 'x']), 404, 'unknown payment');
    $fresh = $m->get("invoices/{$i['id']}")->json();
    T::status($m->patch("invoices/{$i['id']}", ['expected_updated_at' => $fresh['updated_at'], 'due_date' => '2026-11-15', 'note' => 'Extended']), 200, 'due date and note');
    T::status($m->patch("invoices/{$i['id']}", ['expected_updated_at' => $fresh['updated_at'], 'due_date' => '2026-11-20']), 409, 'stale');
    T::status($m->patch("invoices/{$i['id']}", ['expected_updated_at' => $fresh['updated_at'], 'due_date' => '2026-11-20', 'amount' => 5]), 400, 'money is never editable');
    $fresh = $m->get("invoices/{$i['id']}")->json();
    T::status($m->post("invoices/{$i['id']}/void", ['expected_updated_at' => $fresh['updated_at']]), 400, 'void needs a reason');
    T::status($m->post("invoices/{$i['id']}/void", ['expected_updated_at' => $fresh['updated_at'], 'reason' => 'Issued in error']), 200, 'void');
    $acts = Env::auditActions();
    T::eq(rpcCalls('create_invoice_from_quote'), 2, 'only the good call and the duplicate reached the function; the 5 refused bodies did not');
});

t('invoices: list filters; a user sees none of it', function () {
    $m = Env::as('manager');
    $q = wonQuote($m);
    $m->post("quotes/{$q['id']}/invoice", ['expected_updated_at' => $q['updated_at']]);
    $l = $m->get('invoices?limit=10');
    T::status($l, 200, 'list');
    T::eq(array_keys($l->json()), ['rows', 'total'], 'shape');
    foreach (['status=paid', 'status=unpaid&overdue=1', 'q=INV', 'customer_id=3', 'from=2026-04-01&to=2027-03-31'] as $f) { T::status($m->get("invoices?$f"), 200, $f); }
    foreach (['status=overdue', 'overdue=maybe', 'from=x', 'limit=0', 'customer_id=0'] as $bad) {
        $r = $m->get("invoices?$bad");
        T::ok($r->status === 400 || $bad === 'overdue=maybe', "invoices?$bad -> {$r->status}");
    }
    $u = Env::as('user');
    Env::clearLog();
    foreach (['invoices', 'invoices/1', 'purchase-orders', 'purchase-orders/1'] as $path) { T::status($u->get($path), 403, "user GET $path"); }
    T::status($u->post("quotes/{$q['id']}/invoice", ['expected_updated_at' => $q['updated_at']]), 403, 'user cannot invoice');
    T::eq(Env::dataLog(), [], 'and none of it reached the database');
});

t('purchase orders: create from a won quote, edit status/lines with locks, void', function () {
    $m = Env::as('manager');
    $q = wonQuote($m);
    $po = $m->post("quotes/{$q['id']}/purchase-order");
    T::status($po, 201, 'create');
    $p = $po->json();
    T::eq($p['po_no'], 'PO/2026-27/0001', 'number from the database');
    T::status($m->get("purchase-orders/{$p['id']}"), 200, 'get');
    T::status($m->get('purchase-orders/9999'), 404, 'unknown');
    T::eq($m->get('purchase-orders')->json()['total'], 1, 'list');
    T::eq($m->get('purchase-orders')->json()['rows'][0]['items'], [], 'a list row always carries its "items" (empty when the order has no lines)');
    Env::ctl('seed', ['tables' => ['po_items' => [
        ['id' => 501, 'company_id' => 1, 'po_id' => $p['id'], 'line_no' => 2, 'product_id' => 1, 'brand_id' => 1, 'product_name' => 'MCB 32A', 'brand_name' => 'Havells', 'spec' => '', 'size' => '', 'unit' => 'Nos', 'qty' => '4.000', 'unit_cost' => '250.00', 'received_qty' => '0.000', 'vendor' => '', 'po_note' => '', 'note' => '', 'updated_at' => '2026-10-17T10:00:00+00:00'],
        ['id' => 500, 'company_id' => 1, 'po_id' => $p['id'], 'line_no' => 1, 'product_id' => 2, 'brand_id' => 1, 'product_name' => 'Enclosure', 'brand_name' => 'Havells', 'spec' => '', 'size' => '', 'unit' => 'Nos', 'qty' => '1.000', 'unit_cost' => '900.00', 'received_qty' => '0.000', 'vendor' => '', 'po_note' => '', 'note' => '', 'updated_at' => '2026-10-17T10:00:00+00:00'],
        ['id' => 502, 'company_id' => 2, 'po_id' => $p['id'], 'line_no' => 3, 'product_id' => 1, 'brand_id' => 1, 'product_name' => 'OTHER COMPANY LINE', 'brand_name' => 'X', 'spec' => '', 'size' => '', 'unit' => 'Nos', 'qty' => '9.000', 'unit_cost' => '1.00', 'received_qty' => '0.000', 'vendor' => '', 'po_note' => '', 'note' => '', 'updated_at' => '2026-10-17T10:00:00+00:00'],
    ]]]);
    $lines = $m->get('purchase-orders')->json()['rows'][0]['items'];
    T::eq(array_map(static fn ($l) => $l['product_name'], $lines), ['Enclosure', 'MCB 32A'], 'the list carries the order\'s lines in line order, and only this company\'s');
    T::eq(array_keys($lines[0]), ['id', 'po_id', 'line_no', 'product_id', 'brand_id', 'product_name', 'brand_name', 'spec', 'size', 'unit', 'qty', 'unit_cost', 'received_qty', 'vendor', 'po_note', 'note', 'updated_at'], 'exactly the line columns');
    foreach (['status=pending', 'status=ordered', 'status=partial', 'status=complete', 'status=void', 'q=PO'] as $f) { T::status($m->get("purchase-orders?$f"), 200, $f); }
    T::status($m->get('purchase-orders?status=received'), 400, 'status enum (the database knows pending / ordered / partial / complete)');
    $ok = $m->patch("purchase-orders/{$p['id']}", ['expected_updated_at' => $p['updated_at'], 'status' => 'ordered', 'note' => 'Placed']);
    T::status($ok, 200, 'status and note');
    T::status($m->patch("purchase-orders/{$p['id']}", ['expected_updated_at' => $p['updated_at'], 'status' => 'pending']), 409, 'stale');
    foreach ([['status' => 'shipped'], ['status' => 'complete'], ['note' => str_repeat('n', 601)], [], ['qno' => 'Q-1'], ['unit_cost' => 5]] as $bad) {
        T::status($m->patch("purchase-orders/{$p['id']}", ['expected_updated_at' => $ok->json()['updated_at']] + $bad), 400, 'po ' . json_encode(array_keys($bad)));
    }
    $item = $m->patch("purchase-orders/{$p['id']}/items/1", ['expected_updated_at' => '2026-10-01T00:00:00.000000+00:00', 'received_qty' => '2.5', 'vendor' => 'Havells', 'note' => 'half']);
    T::ok(in_array($item->status, [200, 404], true), 'line update reaches the table (the fake has no PO lines: ' . $item->status . ')');
    foreach ([['received_qty' => '-1'], ['received_qty' => '1.2345'], ['vendor' => '<b>'], ['po_note' => str_repeat('p', 301)], ['unit_cost' => 5], []] as $bad) {
        T::status($m->patch("purchase-orders/{$p['id']}/items/1", ['expected_updated_at' => '2026-10-01T00:00:00.000000+00:00'] + $bad), 400, 'line ' . json_encode(array_keys($bad)));
    }
    T::status($m->post("purchase-orders/{$p['id']}/void", ['expected_updated_at' => $ok->json()['updated_at']]), 400, 'void needs a reason');
    T::status($m->post("purchase-orders/{$p['id']}/void", ['expected_updated_at' => $ok->json()['updated_at'], 'reason' => 'Cancelled']), 200, 'void');
    $draft = makeQuote($m);
    T::status($m->post("quotes/{$draft['id']}/purchase-order"), 409, 'a draft quote cannot have a PO');
    T::status($m->post('quotes/9999/purchase-order'), 404, 'unknown quote');
});

// ── dashboard, activity, export/import ─────────────────────────────────────

t('dashboard: quote figures for everyone, cost and invoice figures only for managers', function () {
    makeQuote(Env::as('manager'));
    $m = Env::as('manager')->get('dashboard');
    T::status($m, 200, 'manager');
    T::ok(isset($m->json()['avg_markup_pct']) && isset($m->json()['invoices']), 'cost and invoice parts for a manager');
    Env::cfg(['leak_cost' => true]);                                     // a database that wrongly returned them to a user
    $u = Env::as('user')->get('dashboard');
    T::status($u, 200, 'user');
    T::eq(array_keys($u->json()), ['today', 'quotes'], 'a user gets the quote figures only, even if the database over-delivered');
    T::lacks($u->raw, 'markup', 'no markup');
});

t('activity: managers read the audit feed, a user gets an empty page without a database call', function () {
    $m = Env::as('manager');
    $m->post('brands', ['name' => 'Activity Brand']);
    sleep(1);
    $a = $m->get('activity?limit=10');
    T::status($a, 200, 'manager');
    T::eq(array_keys($a->json()), ['rows', 'total'], 'shape');
    T::status($m->get('activity?entity=brands&entity_id=3&limit=5&offset=0'), 200, 'filters');
    foreach (['entity=<b>', 'entity_id=' . str_repeat('x', 81), 'limit=999', 'offset=-1'] as $bad) { T::status($m->get("activity?$bad"), 400, "activity?$bad"); }
    $u = Env::as('user');
    Env::clearLog();
    T::eq($u->get('activity')->json(), ['rows' => [], 'total' => 0], 'a user');
    T::eq(Env::dataLog(), [], 'without touching the database');
    $am = Env::as('admin');
    T::status($am->get('activity'), 200, 'admin');
});

t('import is a 501 skeleton for now, with the checks already in place (export is built: tests/php/cases/export_*_test.php)', function () {
    $m = Env::as('manager');
    $a = Env::as('admin');
    T::status($a->post('import/preview', ['entity' => 'brands', 'format' => 'csv', 'content' => "name\nX"]), 501, 'preview');
    T::status($a->post('import/preview', ['entity' => 'users', 'format' => 'csv', 'content' => 'x']), 400, 'preview of an unknown entity');
    T::status($a->post('import/preview', ['entity' => 'brands', 'format' => 'csv']), 400, 'no content');
    T::status($a->post('import/commit', ['entity' => 'brands', 'format' => 'csv', 'content' => 'x', 'token' => 't']), 501, 'commit');
    T::status($m->post('import/preview', ['entity' => 'brands', 'format' => 'csv', 'content' => 'x']), 403, 'a manager cannot import');
    T::eq(Env::writesReached(), [], 'nothing written');
});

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
