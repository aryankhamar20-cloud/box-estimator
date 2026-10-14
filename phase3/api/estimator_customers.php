<?php
declare(strict_types=1);

// DRAFT (Phase 3). Not deployed, not executed. Route file: public/api/lib/routes/estimator_customers.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Customers and their documents (docs/phase3/DESIGN.md E8, E10).
 *
 * Quotes and invoices point at customer_id AND keep a frozen snapshot, so
 * renaming or deactivating a customer never changes a printed document (AUDIT D14).
 * Any member reads and may ADD a customer (a user quotes for new customers);
 * manager/admin (or the creator) edits; nobody deletes (is_active=false).
 * Documents: uploaded through this API into the private bucket, listed from
 * customer_documents, streamed back by GET .../file after the metadata row is
 * read with the user's token (so RLS decides who may see which file).
 * "Delete" of a document = void (the file stays, E10).
 */

return function (Router $r): void {

    $cols = 'id,name,firm,customer_type,industry,phone,phone2,email,website,address,city,state,pin,country,gstin,gst_type,pan,pay_terms,credit_limit,rating,priority,source,salesperson,tags,bank_name,bank_account,ifsc,notes,is_active,created_at,created_by,updated_at';
    $docCols = 'id,customer_id,doc_type,title,mime_type,size_bytes,sha256,note,void_at,created_at,created_by,updated_at';

    $shape = static function (array $body, bool $full): array {
        $set = [];
        if ($full || array_key_exists('name', $body)) { $set['name'] = V::name($body['name'] ?? null, 'Customer name', 200); }
        foreach (['firm' => 200, 'customer_type' => 60, 'industry' => 60, 'phone' => 40, 'phone2' => 40, 'website' => 200, 'address' => 400,
                  'city' => 80, 'state' => 60, 'pin' => 12, 'country' => 60, 'gst_type' => 40, 'pay_terms' => 120, 'rating' => 4, 'priority' => 12,
                  'source' => 60, 'salesperson' => 120, 'bank_name' => 120, 'bank_account' => 40, 'ifsc' => 20] as $k => $max) {
            if (array_key_exists($k, $body)) { $set[$k] = V::name($body[$k], $k, $max, false); }
        }
        if (array_key_exists('email', $body)) {
            $e = trim((string) $body['email']);
            if ($e !== '' && filter_var($e, FILTER_VALIDATE_EMAIL) === false) { throw new InvalidArgumentException('Enter a valid email address'); }
            $set['email'] = $e;
        }
        if (array_key_exists('gstin', $body)) {
            $g = strtoupper(trim((string) $body['gstin']));
            if ($g !== '' && preg_match('/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]\z/', $g) !== 1) { throw new InvalidArgumentException('GSTIN does not look right'); }
            $set['gstin'] = $g;
        }
        if (array_key_exists('pan', $body)) {
            $p = strtoupper(trim((string) $body['pan']));
            if ($p !== '' && preg_match('/^[A-Z]{5}[0-9]{4}[A-Z]\z/', $p) !== 1) { throw new InvalidArgumentException('PAN does not look right'); }
            $set['pan'] = $p;
        }
        if (array_key_exists('credit_limit', $body)) { $set['credit_limit'] = $body['credit_limit'] === null || $body['credit_limit'] === '' ? null : V::money($body['credit_limit'], 'Credit limit'); }
        if (array_key_exists('notes', $body))        { $set['notes'] = V::text($body['notes'], 'Notes', 2000); }
        if (array_key_exists('tags', $body)) {
            if (!is_array($body['tags']) || !array_is_list($body['tags']) || count($body['tags']) > 30) { throw new InvalidArgumentException('Tags must be a list of at most 30'); }
            $set['tags'] = array_map(fn ($t) => V::name($t, 'Tag', 40), $body['tags']);
        }
        if (array_key_exists('is_active', $body)) { $set['is_active'] = V::bool($body['is_active'], 'Active'); }
        return $set;
    };
    $allowed = ['name', 'firm', 'customer_type', 'industry', 'phone', 'phone2', 'email', 'website', 'address', 'city', 'state', 'pin', 'country',
                'gstin', 'gst_type', 'pan', 'pay_terms', 'credit_limit', 'rating', 'priority', 'source', 'salesperson', 'tags', 'bank_name',
                'bank_account', 'ifsc', 'notes', 'is_active'];

    // ── GET customers?q=&active=&limit=&offset= ─ any member. Paged: {rows,total} ──
    $r->get('customers', function (array $params) use ($cols): void {
        Guard::signedIn();
        $company = Guard::companyId();
        [$limit, $offset] = V::page(50, 200);
        $f = ['company_id' => 'eq.' . $company, 'select' => $cols, 'order' => 'name.asc,id.asc', 'limit' => (string) $limit, 'offset' => (string) $offset];
        $q = Http::query('q');
        if ($q !== null) {
            $like = V::like($q);
            $f['or'] = "(name.ilike.\"$like\",firm.ilike.\"$like\",phone.ilike.\"$like\",city.ilike.\"$like\",gstin.ilike.\"$like\")";
        }
        if (Http::query('active') === '1') { $f['is_active'] = 'is.true'; }
        Http::json(Supabase::selectPage('customers', $f, Session::token()));
    });

    // ── GET customers/{id} ───────────────────────────────────────────────────
    $r->get('customers/{id}', function (array $params) use ($cols): void {
        Guard::signedIn();
        $row = Supabase::select('customers', ['id' => 'eq.' . V::pathId($params, 'id', 'Customer'), 'company_id' => 'eq.' . Guard::companyId(), 'select' => $cols], Session::token())[0] ?? null;
        $row === null ? Http::fail(404, 'No such customer') : Http::json($row);
    });

    // ── POST customers ─ any member of a writable company. audit: db ─────────
    $r->post('customers', function (array $params) use ($cols, $shape, $allowed): void {
        Guard::signedIn();
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, $allowed);
        $row = ['company_id' => $company] + $shape($body, true);
        try {
            $saved = Supabase::insert('customers', [$row], Session::token(), $cols)[0] ?? [];
        } catch (ConflictError) {
            throw new ConflictError('A customer with that GSTIN already exists.');
        }
        Http::json($saved, 201);
    });

    // ── PATCH customers/{id} ─ manager/admin, or the creator. Optimistic lock. audit: db ──
    $r->patch('customers/{id}', function (array $params) use ($shape, $allowed): void {
        Guard::signedIn();
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Customer');
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        unset($body['expected_updated_at']);
        V::only($body, $allowed);
        $set = $shape($body, false);
        if ($set === []) { throw new InvalidArgumentException('Nothing to update'); }
        if (!Guard::canManage() && array_key_exists('is_active', $set)) {
            throw new PermissionDenied('Only a manager can deactivate a customer.');
        }
        // RLS (customers_update) refuses a user who did not create the row: 0 rows come back -> 403/404 below.
        Http::json(Supabase::updateLocked('customers', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], $expected, $set, Session::token()));
    });

    // ── GET customers/{id}/documents ─ any member (void ones only for managers: ?include_void=1) ──
    $r->get('customers/{id}/documents', function (array $params) use ($docCols): void {
        Guard::signedIn();
        $f = ['company_id' => 'eq.' . Guard::companyId(), 'customer_id' => 'eq.' . V::pathId($params, 'id', 'Customer'),
              'select' => $docCols, 'order' => 'created_at.desc,id.desc'];
        if (!(Guard::canManage() && Http::query('include_void') === '1')) { $f['void_at'] = 'is.null'; }
        Http::json(Supabase::select('customer_documents', $f, Session::token()));
    });

    // ── POST customers/{id}/documents ─ multipart: file, doc_type, title?, note?. audit: api ──
    $r->post('customers/{id}/documents', function (array $params) use ($docCols): void {
        Guard::signedIn();
        $company = Guard::requireWritableCompany();
        $customerId = V::pathId($params, 'id', 'Customer');
        $token = Session::token();
        if (Supabase::select('customers', ['id' => 'eq.' . $customerId, 'company_id' => 'eq.' . $company, 'select' => 'id'], $token) === []) {
            Http::fail(404, 'No such customer');
        }
        $file = Files::checkUpload($_FILES['file'] ?? null,
            ['application/pdf' => 'pdf', 'image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'], 5242880, false);
        $type  = V::name($_POST['doc_type'] ?? 'Other', 'Document type', 60);
        $title = V::name($_POST['title'] ?? $file['name'], 'Title', 200);
        $note  = V::text($_POST['note'] ?? '', 'Note', 300);

        $path = $company . '/customers/' . $customerId . '/' . Files::uuid() . '.' . $file['ext'];
        Files::put($path, $file['bytes'], $file['mime'], $token);
        try {
            $saved = Supabase::insert('customer_documents', [[
                'company_id' => $company, 'customer_id' => $customerId, 'doc_type' => $type, 'title' => $title, 'storage_path' => $path,
                'mime_type' => $file['mime'], 'size_bytes' => $file['size'], 'sha256' => $file['sha256'], 'note' => $note,
            ]], $token, $docCols)[0] ?? [];
        } catch (Throwable $e) {
            Files::remove($path, $token);           // no orphan object when the row was refused
            throw $e;
        }
        Audit::record('upload_document', 'customers', $customerId, ['document' => $saved['id'] ?? null, 'type' => $type, 'bytes' => $file['size']]);
        Http::json($saved, 201);
    });

    // ── GET customers/{id}/documents/{docId}/file ─ streams. audit: api (who downloaded a customer's identity paper) ──
    $r->get('customers/{id}/documents/{docId}/file', function (array $params): void {
        Guard::signedIn();
        $token = Session::token();
        $doc = Supabase::select('customer_documents', [
            'id' => 'eq.' . V::pathId($params, 'docId', 'Document'), 'customer_id' => 'eq.' . V::pathId($params, 'id', 'Customer'),
            'company_id' => 'eq.' . Guard::companyId(), 'void_at' => 'is.null', 'select' => 'id,storage_path,title,mime_type',
        ], $token)[0] ?? null;
        if ($doc === null) { Http::fail(404, 'No such document'); }
        Audit::record('download_document', 'customer_documents', (int) $doc['id']);
        Files::stream((string) $doc['storage_path'], $token, 'private, no-store', (string) $doc['title']);
    });

    // ── DELETE customers/{id}/documents/{docId} ─ manager. VOIDS (reason in the body); the file stays. audit: db ──
    $r->delete('customers/{id}/documents/{docId}', function (array $params): void {
        Guard::requireManage();
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['reason']);
        $reason = V::text($body['reason'] ?? null, 'Reason', 200, true);
        $saved = Supabase::update('customer_documents', [
            'id' => 'eq.' . V::pathId($params, 'docId', 'Document'), 'customer_id' => 'eq.' . V::pathId($params, 'id', 'Customer'),
            'company_id' => 'eq.' . $company, 'void_at' => 'is.null',
        ], ['void_at' => gmdate('c'), 'void_reason' => $reason], Session::token());
        $saved === [] ? Http::fail(404, 'No such document') : Http::noContent();
    });
};
