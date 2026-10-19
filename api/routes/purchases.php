<?php
declare(strict_types=1);

// Route file: api/routes/purchases.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Purchase orders (the prototype's "purchase list"): what to buy for a won quote.
 *
 * Cost side as a whole: admin/manager only. Lines = the quote's lines x BOM
 * quantity (AUDIT: PO qty was wrong for BOM qty > 1), grouped by product +
 * brand + frozen cost, created by the database (create_po_from_quote) with the
 * number PO/2026-27/0001. Afterwards only status, note, vendor and the
 * received quantity change (column grants + optimistic lock); money does not.
 * Cancel = void (not allowed once goods were received).
 */

return function (Router $r): void {

    // ── GET purchase-orders?status=&q=&limit=&offset= ─ {rows,total} ─────────
    $r->get('purchase-orders', function (array $params): void {
        Guard::requireManage();
        [$limit, $offset] = V::page(50, 200);
        $f = ['company_id' => 'eq.' . Guard::companyId(), 'limit' => (string) $limit, 'offset' => (string) $offset,
              'select' => 'id,quote_id,qno,po_no,fy,po_date,status,customer_name,title,note,quote_changed,quote_changed_at,void_at,void_reason,voided_with_quote,updated_at', 'order' => 'po_date.desc,id.desc'];
        if (Http::query('status') !== null) {
            $st = V::enum(Http::query('status'), ['pending', 'ordered', 'partial', 'complete', 'void'], 'Status');
            $st === 'void' ? $f['void_at'] = 'not.is.null' : $f['status'] = 'eq.' . $st;      // pending / partial / complete follow the received quantities; 'ordered' is set by hand
        }
        if (Http::query('q') !== null) {
            $like = V::like((string) Http::query('q'));
            $f['or'] = "(po_no.ilike.\"$like\",customer_name.ilike.\"$like\",qno.ilike.\"$like\")";
        }
        $page = Supabase::selectPage('purchase_orders', $f, Session::token());
        // The list carries each order's lines too (the screen shows "N items", the received progress and the total of every card): one more read for the whole page.
        $ids = array_values(array_filter(array_map(static fn (array $row): int => (int) ($row['id'] ?? 0), $page['rows'] ?? []), static fn (int $id): bool => $id > 0));
        $byPo = [];
        if ($ids !== []) {
            $lines = Supabase::selectAll('po_items', [
                'company_id' => 'eq.' . Guard::companyId(), 'po_id' => 'in.(' . implode(',', $ids) . ')',
                'select' => 'id,po_id,line_no,product_id,brand_id,product_name,brand_name,spec,size,unit,qty,unit_cost,received_qty,vendor,po_note,note,updated_at',
                'order' => 'po_id.asc,line_no.asc,id.asc',
            ], Session::token());
            foreach ($lines as $line) {
                $byPo[(int) $line['po_id']][] = $line;
            }
        }
        foreach ($page['rows'] as $i => $row) {
            $page['rows'][$i]['items'] = $byPo[(int) ($row['id'] ?? 0)] ?? [];
        }
        Http::json($page);
    });

    $r->get('purchase-orders/{id}', function (array $params): void {
        Guard::requireManage();
        $po = Supabase::rpcJson('get_purchase_order', ['p_company' => Guard::companyId(), 'p_id' => V::pathId($params, 'id', 'Purchase order')], Session::token());
        $po === [] ? Http::fail(404, 'No such purchase order') : Http::json($po);
    });

    // ── POST quotes/{id}/purchase-order ─ from a won / invoiced quote. audit: fn ──
    $r->post('quotes/{id}/purchase-order', function (array $params): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        Http::json(Supabase::rpcJson('create_po_from_quote', ['p_company' => $company, 'p_quote_id' => V::pathId($params, 'id', 'Quote')], Session::token()), 201);
    });

    // ── PATCH purchase-orders/{id} {expected_updated_at, status?, note?} ─ audit: db ──
    $r->patch('purchase-orders/{id}', function (array $params): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Purchase order');
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        unset($body['expected_updated_at']);
        V::only($body, ['status', 'note']);
        $set = [];
        if (array_key_exists('status', $body)) { $set['status'] = V::enum($body['status'], ['pending', 'ordered'], 'Status'); }      // partial / complete are set by the database from the received quantities
        if (array_key_exists('note', $body))   { $set['note'] = V::text($body['note'], 'Note', 600); }
        if ($set === []) { throw new InvalidArgumentException('Nothing to update'); }
        $saved = Supabase::updateLocked('purchase_orders', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company, 'void_at' => 'is.null'], $expected, $set, Session::token(),
            'id,quote_id,qno,po_no,fy,po_date,status,customer_name,title,note,quote_changed,quote_changed_at,void_at,updated_at');
        Audit::record('update', 'purchase_orders', $id, $set);
        Http::json($saved);
    });

    // ── PATCH purchase-orders/{id}/items/{itemId} {expected_updated_at (of the LINE), received_qty?, vendor?, note?} ──
    $r->patch('purchase-orders/{id}/items/{itemId}', function (array $params): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $poId = V::pathId($params, 'id', 'Purchase order');
        $itemId = V::pathId($params, 'itemId', 'Line');
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        unset($body['expected_updated_at']);
        V::only($body, ['received_qty', 'vendor', 'po_note', 'note']);
        $set = [];
        if (array_key_exists('received_qty', $body)) { $set['received_qty'] = V::qty($body['received_qty'], 'Received quantity'); }
        if (array_key_exists('vendor', $body))       { $set['vendor'] = V::name($body['vendor'], 'Vendor', 160, false); }
        if (array_key_exists('po_note', $body))      { $set['po_note'] = V::name($body['po_note'], 'PO note', 300, false); }
        if (array_key_exists('note', $body))         { $set['note'] = V::name($body['note'], 'Note', 300, false); }
        if ($set === []) { throw new InvalidArgumentException('Nothing to update'); }
        // The optimistic lock is on the LINE (its own updated_at): two people receiving different lines do not collide.
        $saved = Supabase::updateLocked('po_items', ['id' => 'eq.' . $itemId, 'po_id' => 'eq.' . $poId, 'company_id' => 'eq.' . $company],
            $expected, $set, Session::token(), 'id,po_id,line_no,product_id,brand_id,product_name,brand_name,spec,size,unit,qty,unit_cost,received_qty,vendor,po_note,note,updated_at');
        Audit::record('update_item', 'purchase_orders', $poId, ['item' => $itemId] + $set);
        Http::json($saved);
    });

    // ── POST purchase-orders/{id}/reviewed {expected_updated_at} ─ the "quote changed" flag is cleared. audit: fn ──
    $r->post('purchase-orders/{id}/reviewed', function (array $params): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['expected_updated_at']);
        Http::json(Supabase::rpcJson('po_mark_reviewed', [
            'p_company' => $company, 'p_id' => V::pathId($params, 'id', 'Purchase order'), 'p_expected' => V::stamp($body['expected_updated_at'] ?? null),
        ], Session::token()));
    });

    // ── POST purchase-orders/{id}/void {expected_updated_at, reason} ─ audit: fn ──
    $r->post('purchase-orders/{id}/void', function (array $params): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['expected_updated_at', 'reason']);
        Http::json(Supabase::rpcJson('void_purchase_order', [
            'p_company' => $company, 'p_id' => V::pathId($params, 'id', 'Purchase order'), 'p_expected' => V::stamp($body['expected_updated_at'] ?? null),
            'p_reason' => V::text($body['reason'] ?? null, 'Reason', 300, true),
        ], Session::token()));
    });
};
