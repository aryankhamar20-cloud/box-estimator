<?php
declare(strict_types=1);

// Route file: api/routes/customers.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Customers and their documents (DESIGN E8, E10).
 *
 * Quotes point at customer_id AND keep a frozen snapshot, so
 * renaming or deactivating a customer never changes a printed document.
 * Any member reads and may ADD a customer (a user quotes for new customers);
 * manager/admin (or the creator) edits; nobody deletes (is_active=false).
 * Documents: uploaded through this API into the private bucket, listed from
 * customer_documents, streamed back by GET .../file after the metadata row is
 * read with the user's token (so RLS decides who may see which file).
 * "Delete" of a document = void (the file stays, E10).
 */

return function (Router $r): void {

    $cols = 'id,name,firm,customer_type,industry,phone,phone2,email,website,address,city,state,pin,country,gstin,gst_type,pan,pay_terms,credit_limit,rating,priority,source,salesperson,tags,bank_name,bank_account,ifsc,notes,is_active,created_at,created_by,updated_at';
    $docCols = 'id,customer_id,doc_type,title,mime_type,size_bytes,sha256,note,void_at,void_reason,created_at,created_by,updated_at';

    // Optional until the SQL track has applied `estimator.v_customers` (the customers columns + quote_count, doc_count):
    // set USE_V_CUSTOMERS to 1 in the config file once it exists. Reads then come from the view, writes still go to the table.
    $useView = Config::get('USE_V_CUSTOMERS') === '1';
    $readFrom = $useView ? 'v_customers' : 'customers';
    $readCols = $useView ? $cols . ',quote_count,doc_count' : $cols;

    // All field problems are collected and answered together: {error: "Please correct the highlighted fields.", fields: {field: sentence}}.
    $shape = static function (array $body, bool $full): array {
        foreach (['rating', 'priority'] as $k) {
            if (isset($body[$k]) && is_int($body[$k])) { $body[$k] = (string) $body[$k]; }      // the front end may send a star count as a number
        }
        $set = [];
        $errs = [];
        $try = static function (string $field, callable $fn, ?string $sentence = null) use (&$errs): mixed {
            try {
                return $fn();
            } catch (InvalidArgumentException $e) {
                $errs[$field] = $sentence ?? $e->getMessage();
                return null;
            }
        };
        if ($full || array_key_exists('name', $body)) { $set['name'] = $try('name', fn () => V::name($body['name'] ?? null, 'Customer name', 200), is_string($body['name'] ?? null) && preg_match('/[<>"]/', $body['name']) === 1 ? 'The name cannot contain < > or ".' : null); }
        if (array_key_exists('firm', $body)) { $set['firm'] = $try('firm', fn () => V::name($body['firm'], 'Firm', 200, false), is_string($body['firm']) && preg_match('/[<>"]/', $body['firm']) === 1 ? 'The firm name cannot contain < > or ".' : null); }
        foreach (['customer_type' => 60, 'industry' => 60, 'phone' => 40, 'phone2' => 40, 'website' => 200,
                  'city' => 80, 'state' => 60, 'pin' => 12, 'country' => 60, 'gst_type' => 40, 'pay_terms' => 120, 'rating' => 4, 'priority' => 12,
                  'source' => 60, 'salesperson' => 120, 'bank_name' => 120, 'bank_account' => 40, 'ifsc' => 20] as $k => $max) {
            $label = ['pin' => 'PIN code', 'phone2' => 'Second phone', 'gst_type' => 'GST type', 'pay_terms' => 'Payment terms', 'ifsc' => 'IFSC'][$k] ?? ucfirst(str_replace('_', ' ', $k));
            if (array_key_exists($k, $body)) { $set[$k] = $try($k, fn () => V::name($body[$k], $label, $max, false)); }
        }
        if (array_key_exists('address', $body))      { $set['address'] = $try('address', fn () => V::text($body['address'], 'Address', 400, false)); }
        if (array_key_exists('email', $body))        { $set['email'] = $try('email', fn () => ($body['email'] === null || $body['email'] === '') ? '' : V::email($body['email']), 'That email does not look right.'); }
        if (array_key_exists('gstin', $body))        { $set['gstin'] = $try('gstin', fn () => V::gstin($body['gstin']), 'That GSTIN does not look right.'); }
        if (array_key_exists('pan', $body))          { $set['pan'] = $try('pan', fn () => V::pan($body['pan']), 'That PAN does not look right.'); }
        if (array_key_exists('credit_limit', $body)) { $set['credit_limit'] = $try('credit_limit', fn () => ($body['credit_limit'] === null || $body['credit_limit'] === '') ? null : V::money($body['credit_limit'], 'Credit limit'), 'Credit limit must be a number.'); }
        if (array_key_exists('notes', $body))        { $set['notes'] = $try('notes', fn () => V::text($body['notes'], 'Notes', 2000)); }
        if (array_key_exists('tags', $body)) {
            $set['tags'] = $try('tags', function () use ($body): array {
                if (!is_array($body['tags']) || !array_is_list($body['tags']) || count($body['tags']) > 30) { throw new InvalidArgumentException('Tags must be a list of text.'); }
                return array_map(static fn ($t) => V::name($t, 'Tag', 40), $body['tags']);
            });
        }
        if (array_key_exists('is_active', $body))   { $set['is_active'] = $try('is_active', fn () => V::bool($body['is_active'], 'Active')); }
        if ($errs !== []) {
            throw new FieldError('Please correct the highlighted fields.', $errs);
        }
        return $set;
    };
    $allowed = ['name', 'firm', 'customer_type', 'industry', 'phone', 'phone2', 'email', 'website', 'address', 'city', 'state', 'pin', 'country',
                'gstin', 'gst_type', 'pan', 'pay_terms', 'credit_limit', 'rating', 'priority', 'source', 'salesperson', 'tags', 'bank_name',
                'bank_account', 'ifsc', 'notes', 'is_active'];

    // ── GET customers?q=&active=&limit=&offset= ─ any member. Paged: {rows,total} ──
    $r->get('customers', function (array $params) use ($readFrom, $readCols): void {
        Guard::signedIn();
        Guard::need('customer.view');
        $company = Guard::companyId();
        [$limit, $offset] = V::page(50, 200);
        $f = ['company_id' => 'eq.' . $company, 'select' => $readCols, 'order' => 'name.asc,id.asc', 'limit' => (string) $limit, 'offset' => (string) $offset];
        $q = Http::query('q');
        if ($q !== null) {
            $like = V::like($q);
            $f['or'] = "(name.ilike.\"$like\",firm.ilike.\"$like\",phone.ilike.\"$like\",city.ilike.\"$like\",gstin.ilike.\"$like\")";
        }
        if (Http::query('active') === '1') { $f['is_active'] = 'is.true'; }
        Http::json(Supabase::selectPage($readFrom, $f, Session::token()));
    });

    // ── GET customers/{id} ───────────────────────────────────────────────────
    $r->get('customers/{id}', function (array $params) use ($readFrom, $readCols): void {
        Guard::signedIn();
        Guard::need('customer.view');
        $row = Supabase::select($readFrom, ['id' => 'eq.' . V::pathId($params, 'id', 'Customer'), 'company_id' => 'eq.' . Guard::companyId(), 'select' => $readCols], Session::token())[0] ?? null;
        $row === null ? Http::fail(404, 'No such customer') : Http::json($row);
    });

    // ── POST customers ─ any member of a writable company. audit: db + api ───
    $r->post('customers', function (array $params) use ($cols, $shape, $allowed, $useView, $readFrom, $readCols): void {
        Guard::signedIn();
        Guard::need('customer.edit');
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, $allowed);
        $row = ['company_id' => $company] + $shape($body, true);
        try {
            $saved = Supabase::insert('customers', [$row], Session::token(), $cols)[0] ?? [];
        } catch (ConflictError) {
            throw new ConflictError('A customer with that GSTIN already exists.', 'exists');
        }
        Audit::record('create', 'customers', (int) ($saved['id'] ?? 0), ['name' => $row['name']]);
        if ($useView && isset($saved['id'])) {          // the answer carries the read-only counters like a list row
            $saved = Supabase::select($readFrom, ['id' => 'eq.' . (int) $saved['id'], 'select' => $readCols], Session::token())[0] ?? $saved;
        }
        Http::json($saved, 201);
    });

    // ── PATCH customers/{id} ─ manager/admin, or the creator. Optimistic lock. audit: db + api ──
    $r->patch('customers/{id}', function (array $params) use ($shape, $allowed, $cols, $useView, $readFrom, $readCols): void {
        Guard::signedIn();
        Guard::need('customer.edit');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Customer');
        $body = Http::body();
        $expected = V::stamp($body['expected_updated_at'] ?? null);
        unset($body['expected_updated_at']);
        V::only($body, $allowed);
        $set = $shape($body, false);
        if ($set === []) { throw new InvalidArgumentException('Nothing to update'); }
        if (!Guard::can('customer.remove') && array_key_exists('is_active', $set)) {
            throw new PermissionDenied('Only a manager can deactivate a customer.');
        }
        // RLS (customers_update) refuses a user who did not create the row: updateLocked turns that into 403.
        $saved = Supabase::updateLocked('customers', ['id' => 'eq.' . $id, 'company_id' => 'eq.' . $company], $expected, $set, Session::token(), $cols,
            'You can edit only customers you added.');
        Audit::record(($set['is_active'] ?? null) === false ? 'archive' : (($set['is_active'] ?? null) === true ? 'restore' : 'update'), 'customers', $id, array_keys($set));
        if ($useView) {
            $saved = Supabase::select($readFrom, ['id' => 'eq.' . $id, 'select' => $readCols], Session::token())[0] ?? $saved;
        }
        Http::json($saved);
    });

    // ── GET customers/{id}/documents ─ any member (void ones only for managers: ?include_void=1) ──
    $r->get('customers/{id}/documents', function (array $params) use ($docCols): void {
        Guard::signedIn();
        Guard::need('customer.view');
        $f = ['company_id' => 'eq.' . Guard::companyId(), 'customer_id' => 'eq.' . V::pathId($params, 'id', 'Customer'),
              'select' => $docCols, 'order' => 'created_at.desc,id.desc', 'limit' => '500'];
        if (!(Guard::can('customer.remove') && Http::query('include_void') === '1')) { $f['void_at'] = 'is.null'; }
        Http::json(Supabase::select('customer_documents', $f, Session::token()));
    });

    // ── POST customers/{id}/documents ─ multipart: file, doc_type, title?, note?. audit: api ──
    $r->post('customers/{id}/documents', function (array $params) use ($docCols): void {
        Guard::signedIn();
        Guard::need('customer.edit');
        $company = Guard::requireWritableCompany();
        $customerId = V::pathId($params, 'id', 'Customer');
        $token = Session::token();
        if (Supabase::select('customers', ['id' => 'eq.' . $customerId, 'company_id' => 'eq.' . $company, 'select' => 'id'], $token) === []) {
            Http::fail(404, 'No such customer');
        }
        if (Http::contentKind() !== 'multipart') {
            throw new InvalidArgumentException('Send the file as a form upload.');
        }
        V::only($_POST, ['doc_type', 'title', 'note']);
        $file = Files::checkUpload($_FILES['file'] ?? null,
            ['application/pdf' => 'pdf', 'image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'], 5242880, false);
        if (preg_match('/[<>"]/', (string) ($_POST['doc_type'] ?? '')) === 1) { throw new FieldError('Document type cannot contain < > or ".', ['doc_type' => 'Not allowed.']); }
        $type = V::name($_POST['doc_type'] ?? '', 'Document type', 60, false);
        $type = $type === '' ? 'Other' : $type;
        $title = trim((string) ($_POST['title'] ?? ''));
        if (preg_match('/[<>"]/', $title) === 1) { throw new FieldError('The title cannot contain < > or ".', ['title' => 'Not allowed.']); }
        $title = $title === '' ? $type : V::name($title, 'Title', 200);       // the title defaults to the document type
        $note  = V::text($_POST['note'] ?? '', 'Note', 300);

        $path = $company . '/customers/' . $customerId . '/' . Files::uuid() . '.' . $file['ext'];
        Files::put($path, $file['bytes'], $file['mime'], $token, $company);
        try {
            $saved = Supabase::insert('customer_documents', [[
                'company_id' => $company, 'customer_id' => $customerId, 'doc_type' => $type, 'title' => $title, 'storage_path' => $path,
                'mime_type' => $file['mime'], 'size_bytes' => $file['size'], 'sha256' => $file['sha256'], 'note' => $note,
            ]], $token, $docCols)[0] ?? [];
        } catch (Throwable $e) {
            Files::remove($path, $token, $company);           // no orphan object when the row was refused
            throw $e;
        }
        Audit::record('upload_document', 'customers', $customerId, ['document' => $saved['id'] ?? null, 'type' => $type, 'bytes' => $file['size']]);
        Http::json($saved, 201);
    });

    // ── GET customers/{id}/documents/{docId}/file ─ streams. audit: api (who downloaded a customer's paper) ──
    $r->get('customers/{id}/documents/{docId}/file', function (array $params): void {
        Guard::signedIn();
        Guard::need('customer.view');
        $company = Guard::companyId();
        $token = Session::token();
        $doc = Supabase::select('customer_documents', [
            'id' => 'eq.' . V::pathId($params, 'docId', 'Document'), 'customer_id' => 'eq.' . V::pathId($params, 'id', 'Customer'),
            'company_id' => 'eq.' . $company, 'void_at' => 'is.null', 'select' => 'id,storage_path,title,mime_type',
        ], $token)[0] ?? null;
        if ($doc === null) { Http::fail(404, 'No such document'); }
        Audit::record('download_document', 'customer_documents', (int) $doc['id']);
        Files::stream((string) $doc['storage_path'], $token, 'private, no-store', (string) $doc['title'], $company);
    });

    // ── DELETE customers/{id}/documents/{docId} ─ manager. VOIDS (reason in the body); the file stays. audit: db + api ──
    $r->delete('customers/{id}/documents/{docId}', function (array $params): void {
        Guard::need('customer.remove');
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['reason']);
        $reason = V::text($body['reason'] ?? null, 'Reason', 200, true);
        $docId = V::pathId($params, 'docId', 'Document');
        $saved = Supabase::update('customer_documents', [
            'id' => 'eq.' . $docId, 'customer_id' => 'eq.' . V::pathId($params, 'id', 'Customer'),
            'company_id' => 'eq.' . $company, 'void_at' => 'is.null',
        ], ['void_at' => gmdate('c'), 'void_reason' => $reason], Session::token(), 'id');
        if ($saved === []) { Http::fail(404, 'No such document'); }
        Audit::record('void_document', 'customer_documents', $docId, ['reason' => $reason]);
        Http::noContent();
    });
};
