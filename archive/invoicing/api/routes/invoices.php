<?php
declare(strict_types=1);

// Route file: api/routes/invoices.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Invoices and payments (DESIGN E6, E11, owner decisions D-NUM, D-DEL).
 *
 * Admin/manager only (a `user` has no invoices: least privilege, open question Q6).
 * Money is never accepted from the browser except a payment's amount: an
 * invoice is created FROM a won quote and copies its totals; the number
 * INV/2026-27/0001 is allocated by the database in the same transaction.
 * Nothing is deleted: an invoice is voided (number kept, quote goes back to
 * "won"), a payment is voided. Status unpaid/partial/paid/void and "overdue"
 * come from the database view v_invoices, not from stored flags.
 */

return function (Router $r): void {

    $statuses = ['unpaid', 'partial', 'paid', 'void'];

    // ── GET invoices?status=&overdue=1&q=&customer_id=&from=&to=&limit=&offset= ─ {rows,total} ──
    $r->get('invoices', function (array $params) use ($statuses): void {
        Guard::requireManage();
        $company = Guard::companyId();
        [$limit, $offset] = V::page(50, 200);
        $f = ['company_id' => 'eq.' . $company, 'limit' => (string) $limit, 'offset' => (string) $offset,
              'select' => 'id,quote_id,qno,invoice_no,fy,seq,invoice_date,due_date,customer_id,customer_name,title,subtotal,freight,other_charges,discount_amount,taxable,gst_rate,gst_amount,grand_total,round_off,amount,quote_saved_at,note,paid_amount,balance,status,is_overdue,overdue_days,void_at,void_reason,voided_with_quote,created_at,updated_at',
              'order' => 'invoice_date.desc,id.desc'];
        if (Http::query('status') !== null) { $f['status'] = 'eq.' . V::enum(Http::query('status'), $statuses, 'Status'); }
        if (Http::query('overdue') === '1') { $f['is_overdue'] = 'is.true'; }
        if (Http::query('customer_id') !== null) { $f['customer_id'] = 'eq.' . V::id(Http::query('customer_id'), 'Customer'); }
        if (Http::query('from') !== null) { $f['invoice_date'] = 'gte.' . V::date(Http::query('from'), 'From'); }
        if (Http::query('to') !== null)   { $f['and'] = '(invoice_date.lte.' . V::date(Http::query('to'), 'To') . ')'; }
        if (Http::query('q') !== null) {
            $like = V::like((string) Http::query('q'));
            $f['or'] = "(invoice_no.ilike.\"$like\",customer_name.ilike.\"$like\",qno.ilike.\"$like\")";
        }
        Http::json(Supabase::selectPage('v_invoices', $f, Session::token()));
    });

    // ── GET invoices/{id} ─ the invoice, its derived status, all payments ────
    $r->get('invoices/{id}', function (array $params): void {
        Guard::requireManage();
        $inv = Supabase::rpcJson('get_invoice', ['p_company' => Guard::companyId(), 'p_id' => V::pathId($params, 'id', 'Invoice')], Session::token());
        $inv === [] ? Http::fail(404, 'No such invoice') : Http::json($inv);
    });

    // ── POST quotes/{id}/invoice {expected_updated_at (of the QUOTE), invoice_date?, due_date?, note?} ─ audit: fn + db ──
    $r->post('quotes/{id}/invoice', function (array $params): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $quoteId = V::pathId($params, 'id', 'Quote');
        $body = Http::body();
        V::only($body, ['expected_updated_at', 'invoice_date', 'due_date', 'note']);
        Http::json(Supabase::rpcJson('create_invoice_from_quote', [
            'p_company' => $company, 'p_quote_id' => $quoteId, 'p_expected_quote' => V::stamp($body['expected_updated_at'] ?? null),
            'p_invoice_date' => ($body['invoice_date'] ?? null) !== null ? V::date($body['invoice_date'], 'Invoice date') : null,
            'p_due_date' => ($body['due_date'] ?? null) !== null ? V::date($body['due_date'], 'Due date') : null,
            'p_note' => V::text($body['note'] ?? '', 'Note', 600),
        ], Session::token()), 201);
    });

    // ── PATCH invoices/{id} {expected_updated_at, due_date, note} ─ never money ──
    $r->patch('invoices/{id}', function (array $params): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Invoice');
        $body = Http::body();
        V::only($body, ['expected_updated_at', 'due_date', 'note']);
        Http::json(Supabase::rpcJson('update_invoice', [
            'p_company' => $company, 'p_id' => $id, 'p_expected' => V::stamp($body['expected_updated_at'] ?? null),
            'p_due_date' => V::date($body['due_date'] ?? null, 'Due date'), 'p_note' => V::text($body['note'] ?? '', 'Note', 600),
        ], Session::token()));
    });

    // ── POST invoices/{id}/payments {paid_on, amount, mode, reference?, note?} ─ audit: fn + db ──
    $r->post('invoices/{id}/payments', function (array $params): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Invoice');
        $body = Http::body();
        V::only($body, ['paid_on', 'amount', 'mode', 'reference', 'note']);
        Http::json(Supabase::rpcJson('record_payment', [
            'p_company' => $company, 'p_invoice_id' => $id, 'p_paid_on' => V::date($body['paid_on'] ?? null, 'Payment date'),
            'p_amount' => V::money($body['amount'] ?? null, 'Payment', false),
            'p_mode' => V::enum($body['mode'] ?? 'Other', ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card', 'Other'], 'Mode'),
            'p_reference' => V::name($body['reference'] ?? '', 'Reference', 80, false), 'p_note' => V::text($body['note'] ?? '', 'Note', 300),
        ], Session::token()), 201);
    });

    // ── POST invoices/{id}/restore {expected_updated_at} ─ admin: a void invoice comes back (the quote must be won). audit: fn ──
    $r->post('invoices/{id}/restore', function (array $params): void {
        Guard::requireAdmin();
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['expected_updated_at']);
        Http::json(Supabase::rpcJson('restore_invoice', [
            'p_company' => $company, 'p_id' => V::pathId($params, 'id', 'Invoice'), 'p_expected' => V::stamp($body['expected_updated_at'] ?? null),
        ], Session::token()));
    });

    // ── POST payments/{id}/void {reason} ─ the invoice comes back with the payment marked void ──
    $r->post('payments/{id}/void', function (array $params): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['reason']);
        Http::json(Supabase::rpcJson('void_payment', [
            'p_company' => $company, 'p_payment_id' => V::pathId($params, 'id', 'Payment'), 'p_reason' => V::text($body['reason'] ?? null, 'Reason', 300, true),
        ], Session::token()));
    });

    // ── POST invoices/{id}/void {expected_updated_at, reason} ─ number kept; quote returns to "won" ──
    $r->post('invoices/{id}/void', function (array $params): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['expected_updated_at', 'reason']);
        Http::json(Supabase::rpcJson('void_invoice', [
            'p_company' => $company, 'p_id' => V::pathId($params, 'id', 'Invoice'), 'p_expected' => V::stamp($body['expected_updated_at'] ?? null),
            'p_reason' => V::text($body['reason'] ?? null, 'Reason', 300, true),
        ], Session::token()));
    });
};
