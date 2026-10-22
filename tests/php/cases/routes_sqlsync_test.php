<?php
declare(strict_types=1);

// Behaviour that follows the final SQL (db/README.md): a hand-typed quote number, restore routes, PO review,
// template line cost fields. SQL is authoritative; these tests prove the API passes the right arguments and maps the codes.

t('quote number typed by hand: manager/admin only, forwarded as `qno`', function () {
    $m = Env::as('manager');
    $u = Env::as('user');
    $r = $m->post('quotes', ['quote' => Env::quoteBody(['qno' => 'SM/2026/17'])]);
    T::status($r, 201, 'a manager types a number');
    T::eq(lastRpc('save_quote')['p_input']['qno'], 'SM/2026/17', 'forwarded to the function');
    Env::clearLog();
    $d = $u->post('quotes', ['quote' => Env::quoteBody(['qno' => 'USER-1'])]);
    T::status($d, 403, 'a user may not');
    T::eq(rpcCalls('save_quote'), 0, 'refused before the database');
    foreach (['<b>', str_repeat('q', 41), 5] as $bad) { T::status($m->post('quotes', ['quote' => Env::quoteBody(['qno' => $bad])]), 400, 'qno ' . json_encode(strlen((string) $bad) > 20 ? 'long' : $bad)); }
    T::status($u->post('quotes', ['quote' => Env::quoteBody(['qno' => ''])]), 201, 'an empty number means "give me the next one"');
    T::ok(!array_key_exists('qno', lastRpc('save_quote')['p_input']), 'and is not forwarded');
    T::status(Env::as('admin')->post('quotes/preview', ['quote' => Env::quoteBody(['qno' => 'A-1'])]), 200, 'admin preview with a number');
});

t('restore routes: admin only, with the stamp, arguments as the database expects', function () {
    $m = Env::as('manager');
    $a = Env::as('admin');
    $q = makeQuote($m);
    $v = $m->post("quotes/{$q['id']}/status", ['expected_updated_at' => $q['updated_at'], 'status' => 'void', 'reason' => 'Customer cancelled']);
    T::status($v, 200, 'void');
    Env::clearLog();
    T::status($m->post("quotes/{$q['id']}/restore", ['expected_updated_at' => $v->json()['updated_at']]), 403, 'a manager cannot restore (SQL: administrator)');
    T::eq(Env::dataLog(), [], 'refused before the database');
    $r = $a->post("quotes/{$q['id']}/restore", ['expected_updated_at' => $v->json()['updated_at']]);
    T::status($r, 200, 'admin restores');
    T::eq([lastRpc('restore_quote')['p_quote_id'], lastRpc('restore_quote')['p_company']], [$q['id'], 1], 'arguments');
    T::status($a->post("quotes/{$q['id']}/restore", ['expected_updated_at' => $v->json()['updated_at']]), 409, 'stale stamp / not void any more');
    T::status($a->post("quotes/{$q['id']}/restore", []), 400, 'stamp required');
    T::status($a->post('quotes/9999/restore', ['expected_updated_at' => $v->json()['updated_at']]), 404, 'unknown quote');
    T::status($a->post("quotes/{$q['id']}/restore", ['expected_updated_at' => $v->json()['updated_at'], 'status' => 'won']), 400, 'unknown key');

    // invoicing removed 2026-10-22: the URLs are gone, they answer 404 (not 405, not 403) for every role
    $won = wonQuote($m);
    $clients = ['admin' => $a, 'manager' => $m, 'user' => Env::as('user')];
    Env::clearLog();
    foreach ($clients as $who => $c) {
        T::status($c->get('invoices'), 404, "$who: GET invoices is gone");
        T::status($c->get('invoices/1'), 404, "$who: GET invoices/1 is gone");
        T::status($c->get('payments'), 404, "$who: GET payments is gone");
        T::status($c->post("quotes/{$won['id']}/invoice", ['expected_updated_at' => $won['updated_at']]), 404, "$who: POST quotes/{id}/invoice is gone");
        T::status($c->patch('invoices/1', ['expected_updated_at' => $won['updated_at'], 'note' => 'x']), 404, "$who: PATCH invoices/1 is gone");
        T::status($c->post('invoices/1/void', ['expected_updated_at' => $won['updated_at'], 'reason' => 'x']), 404, "$who: POST invoices/1/void is gone");
        T::status($c->post('invoices/1/restore', ['expected_updated_at' => $won['updated_at']]), 404, "$who: POST invoices/1/restore is gone");
        T::status($c->post('invoices/1/payments', ['paid_on' => '2026-10-14', 'amount' => '5', 'mode' => 'Cash']), 404, "$who: POST invoices/1/payments is gone");
        T::status($c->post('payments/1/void', ['reason' => 'x']), 404, "$who: POST payments/1/void is gone");
    }
    T::eq(Env::dataLog(), [], 'and none of them reached the database');
    // a quote can never be set to 'invoiced' through the status route
    T::status($a->post("quotes/{$won['id']}/status", ['expected_updated_at' => $won['updated_at'], 'status' => 'invoiced']), 400, "status 'invoiced' is refused");
});

t('purchase order review: the "quote changed" flag is cleared by the database function', function () {
    $m = Env::as('manager');
    $q = wonQuote($m);
    $po = $m->post("quotes/{$q['id']}/purchase-order")->json();
    $r = $m->post("purchase-orders/{$po['id']}/reviewed", ['expected_updated_at' => $po['updated_at']]);
    T::status($r, 200, 'reviewed');
    T::eq(lastRpc('po_mark_reviewed')['p_expected'], $po['updated_at'], 'stamp forwarded verbatim');
    T::status($m->post("purchase-orders/{$po['id']}/reviewed", ['expected_updated_at' => $po['updated_at']]), 409, 'stale stamp');
    T::status($m->post("purchase-orders/{$po['id']}/reviewed", []), 400, 'stamp required');
    T::status($m->post('purchase-orders/9999/reviewed', ['expected_updated_at' => $po['updated_at']]), 404, 'unknown');
    T::status(Env::as('user')->post("purchase-orders/{$po['id']}/reviewed", ['expected_updated_at' => $po['updated_at']]), 403, 'user');
});

t('template lines: fixed_rate and markup are cost-side (never shown to a user)', function () {
    $m = Env::as('manager');
    $c = $m->post('bom-templates', templateBody());
    T::status($c, 201, 'create with fixed rate and markup');
    $m1 = $m->get('bom-templates')->json()[0]['items'][0];
    T::eq([$m1['rate_override'], $m1['fixed_rate']], ['170', true], 'a manager reads them back');
    $u = Env::as('user')->get('bom-templates');
    T::lacks($u->raw, 'fixed_rate', 'a user never sees fixed_rate');
    T::lacks($u->raw, 'rate_override', 'nor rate_override');
    T::lacks($u->raw, 'markup_pct', 'nor markup_pct');
    T::contains($u->raw, '"note"', 'but the line note is plain data');
    Env::cfg(['leak_rows' => true]);
    T::eq(costKeysIn(Env::as('user')->get('bom-templates')->raw), [], 'even if the database over-delivers');
});
