<?php
declare(strict_types=1);

// Route file: api/routes/quotes.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Quotes (DESIGN E4, E5, E6, E7, E11).
 *
 * THE RULE of this file: PHP never computes money and never writes a quote
 * table. It checks the SHAPE of the request, then hands the whole quote to the
 * database functions compute_quote / save_quote / set_quote_status, which
 *   - resolve the cost prices (matrix or pricelist) with rights PHP's user may
 *     lack (role `user` cannot read cost),
 *   - apply the rounding rules once (same rules as js/totals.js),
 *   - allocate the number inside the same transaction (gapless, never reused),
 *   - check the optimistic lock (expected updated_at) and the status rules,
 *   - write the business audit event,
 *   - answer with the saved quote (cost parts only for admin/manager).
 * A body key the server derives (qno, status, totals, payable, cost, created_by,
 * updated_at ...) is REFUSED with 400, not ignored: a caller who thinks it set
 * the total must be told it did not.
 *
 * Money in answers is a JSON number with at most 2 decimals; in requests it is a
 * number or a string, validated by V::money (never float arithmetic here).
 */

return function (Router $r): void {

    // 'invoiced' stays only so old rows can still be filtered; no route sets it any more (invoicing removed 2026-10-22).
    $statuses = ['draft', 'sent', 'won', 'lost', 'invoiced', 'void'];

    // A cost-side key (markup, cost override): only admin/manager may send a value; a user sending one is refused (403).
    // A null (= "no override") is allowed for cost roles and simply left out for a user.
    $costKey = static function (array $src, string $key, callable $check, array &$dst): void {
        if (!array_key_exists($key, $src)) {
            return;
        }
        if ($src[$key] !== null) {
            Guard::requireCost();
            $dst[$key] = $check($src[$key]);
        } elseif (Guard::canSeeCost()) {
            $dst[$key] = null;
        }
    };

    // Body of a quote -> the jsonb the database function takes. Shape only.
    $shape = static function (array $q) use ($costKey): array {
        V::only($q, ['title', 'customer_id', 'customer_name', 'project', 'site', 'quote_date', 'terms', 'delivery', 'validity', 'note',
                     'pricelist_id', 'freight', 'other_charges', 'discount_type', 'discount_value', 'discount_base', 'gst_enabled',
                     'default_markup_pct', 'qno', 'boms']);
        $out = [];
        if (array_key_exists('qno', $q) && $q['qno'] !== null && $q['qno'] !== '') {
            Guard::need('quote.reprice');      // a number typed by hand is for managers and admins; the database allows it on create only
            $out['qno'] = V::in('qno', fn () => V::name($q['qno'], 'Quote number', 40));
        }
        foreach (['title' => 200, 'customer_name' => 200, 'project' => 200, 'site' => 200] as $k => $max) {
            if (array_key_exists($k, $q)) { $out[$k] = V::name($q[$k], ucfirst(str_replace('_', ' ', $k)), $max, false); }
        }
        foreach (['terms' => 600, 'delivery' => 200, 'validity' => 60, 'note' => 600] as $k => $max) {
            if (array_key_exists($k, $q)) { $out[$k] = V::text($q[$k], ucfirst($k), $max); }
        }
        if (array_key_exists('customer_id', $q))  { $out['customer_id'] = V::idOrNull($q['customer_id'], 'Customer'); }
        if (array_key_exists('pricelist_id', $q)) { $out['pricelist_id'] = V::idOrNull($q['pricelist_id'], 'Pricelist'); }
        if (array_key_exists('quote_date', $q))   { $out['quote_date'] = V::date($q['quote_date'], 'Quote date'); }
        if (array_key_exists('freight', $q))       { $out['freight'] = V::money($q['freight'], 'Freight'); }
        if (array_key_exists('other_charges', $q)) { $out['other_charges'] = V::money($q['other_charges'], 'Other charges'); }
        if (array_key_exists('discount_type', $q)) { $out['discount_type'] = V::enum($q['discount_type'], ['percent', 'amount'], 'Discount type'); }
        if (array_key_exists('discount_base', $q)) { $out['discount_base'] = V::enum($q['discount_base'], ['subtotal', 'gross'], 'Discount base'); }
        if (array_key_exists('discount_value', $q)) {
            $out['discount_value'] = ($out['discount_type'] ?? ($q['discount_type'] ?? 'percent')) === 'amount'
                ? V::money($q['discount_value'], 'Discount') : V::percent($q['discount_value'], 'Discount');
        }
        if (array_key_exists('gst_enabled', $q)) { $out['gst_enabled'] = V::bool($q['gst_enabled'], 'GST'); }
        $costKey($q, 'default_markup_pct', static fn ($v) => V::percent($v, 'Default markup', 1000.0), $out);

        $boms = $q['boms'] ?? null;
        if (!is_array($boms) || !array_is_list($boms) || $boms === [] || count($boms) > 100) {
            throw new InvalidArgumentException('A quote needs between 1 and 100 BOMs');
        }
        $out['boms'] = [];
        foreach ($boms as $b) {
            if (!is_array($b)) { throw new InvalidArgumentException('Each BOM must be an object'); }
            V::only($b, ['id', 'name', 'template_id', 'qty', 'specs', 'markup_pct', 'items']);
            $bom = ['name' => V::name($b['name'] ?? 'BOM', 'BOM name', 160, false), 'qty' => V::int($b['qty'] ?? 1, 1, 10000, 'BOM quantity'),
                    'specs' => V::name($b['specs'] ?? '', 'Specs', 300, false)];
            if (array_key_exists('id', $b) && $b['id'] !== null) { $bom['id'] = V::id($b['id'], 'BOM'); }
            if (array_key_exists('template_id', $b))             { $bom['template_id'] = V::idOrNull($b['template_id'], 'Template'); }
            $costKey($b, 'markup_pct', static fn ($v) => V::percent($v, 'BOM markup', 1000.0), $bom);
            $items = $b['items'] ?? null;
            if (!is_array($items) || !array_is_list($items) || count($items) > 500) { throw new InvalidArgumentException('A BOM needs a list of at most 500 lines'); }
            $bom['items'] = [];
            foreach ($items as $i) {
                if (!is_array($i)) { throw new InvalidArgumentException('Each line must be an object'); }
                V::only($i, ['id', 'product_id', 'brand_id', 'qty', 'note', 'variant', 'markup_pct', 'unit_cost_override']);
                $line = ['product_id' => V::id($i['product_id'] ?? null, 'Product'), 'brand_id' => V::id($i['brand_id'] ?? null, 'Brand'),
                         'qty' => V::qty($i['qty'] ?? null, 'Quantity'), 'note' => V::name($i['note'] ?? '', 'Note', 300, false)];
                if (array_key_exists('id', $i) && $i['id'] !== null) { $line['id'] = V::id($i['id'], 'Line'); }
                // absent (or null): the database keeps the stored line's variant, a new line takes its template line's; '' clears it
                if (($i['variant'] ?? null) !== null) { $line['variant'] = V::name($i['variant'], 'Line variant', 80, false); }
                $costKey($i, 'markup_pct', static fn ($v) => V::percent($v, 'Line markup', 1000.0), $line);
                $costKey($i, 'unit_cost_override', static fn ($v) => V::money($v, 'Cost price'), $line);
                $bom['items'][] = $line;
            }
            $out['boms'][] = $bom;
        }
        return $out;
    };

    // ── GET quotes?status=&q=&customer_id=&from=&to=&sort=&dir=&limit=&offset= ─ any member. {rows,total}. ──
    $r->get('quotes', function (array $params) use ($statuses): void {
        Guard::signedIn();
        Guard::need('quote.view');
        $company = Guard::companyId();
        [$limit, $offset] = V::page(50, 200);
        $f = ['company_id' => 'eq.' . $company, 'limit' => (string) $limit, 'offset' => (string) $offset,
              'select' => 'id,qno,revision,status,title,customer_id,customer_name,project,site,quote_date,freight,discount_amount,gst_amount,payable,won_at,sent_at,void_at,created_by,created_at,updated_at'];
        if (Http::query('status') !== null) {
            $f['status'] = 'in.(' . implode(',', array_map(static fn (string $s): string => V::enum($s, $statuses, 'Status'), explode(',', (string) Http::query('status')))) . ')';
        }
        if (Http::query('customer_id') !== null) { $f['customer_id'] = 'eq.' . V::id(Http::query('customer_id'), 'Customer'); }
        if (Http::query('from') !== null) { $f['quote_date'] = 'gte.' . V::date(Http::query('from'), 'From'); }
        if (Http::query('to') !== null)   { $f['and'] = '(quote_date.lte.' . V::date(Http::query('to'), 'To') . ')'; }
        if (Http::query('q') !== null) {
            $like = V::like((string) Http::query('q'));
            $f['or'] = "(qno.ilike.\"$like\",customer_name.ilike.\"$like\",title.ilike.\"$like\",project.ilike.\"$like\")";
        }
        $sort = V::enum(Http::query('sort') ?? 'quote_date', ['quote_date', 'qno', 'payable', 'customer_name', 'status', 'updated_at', 'created_at'], 'Sort');
        $dir  = V::enum(Http::query('dir') ?? 'desc', ['asc', 'desc'], 'Direction');
        $f['order'] = $sort . '.' . $dir . ',id.' . $dir;
        Http::json(Supabase::selectPage('quotes', $f, Session::token()));
    });

    // ── GET quotes/{id} ─ the saved quote with BOMs and lines. Cost parts only for admin/manager (database). ──
    $r->get('quotes/{id}', function (array $params): void {
        Guard::signedIn();
        Guard::need('quote.view');
        $q = Supabase::rpcJson('get_quote', ['p_company' => Guard::companyId(), 'p_id' => V::pathId($params, 'id', 'Quote')], Session::token());
        $q === [] ? Http::fail(404, 'No such quote') : Http::json($q);
    });

    // ── POST quotes/preview ─ price a quote WITHOUT saving (live totals for a role that cannot compute them) ──
    // Body: {quote:{...}, quote_id?: n, reprice?: bool}. Same numbers save_quote will store. audit: none (read-only).
    $r->post('quotes/preview', function (array $params) use ($shape): void {
        Guard::signedIn();
        Guard::need('quote.edit');
        $company = Guard::companyId();
        $body = Http::body();
        V::only($body, ['quote', 'quote_id', 'reprice']);
        if (!is_array($body['quote'] ?? null)) { throw new InvalidArgumentException('The quote is missing'); }
        $reprice = array_key_exists('reprice', $body) ? V::bool($body['reprice'], 'reprice') : false;
        if ($reprice) { Guard::need('quote.reprice'); }
        $calc = Supabase::rpcJson('compute_quote', [
            'p_company' => $company, 'p_quote_id' => V::idOrNull($body['quote_id'] ?? null, 'Quote'),
            'p_input' => $shape($body['quote']), 'p_reprice' => $reprice,
        ], Session::token());
        Http::json($calc);
    });

    // ── POST quotes ─ create (first save allocates the number). audit: fn (create_quote) + db ──
    $r->post('quotes', function (array $params) use ($shape): void {
        Guard::signedIn();
        Guard::need('quote.edit');
        $company = Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['quote']);
        if (!is_array($body['quote'] ?? null)) { throw new InvalidArgumentException('The quote is missing'); }
        $saved = Supabase::rpcJson('save_quote', [
            'p_company' => $company, 'p_quote_id' => null, 'p_expected' => null, 'p_input' => $shape($body['quote']), 'p_reprice' => false,
        ], Session::token());
        Http::json($saved, 201);        // {quote:{...}, warnings:[...]}
    });

    // ── PUT quotes/{id} ─ replace the content of a draft/sent quote. Body: {expected_updated_at, quote:{...}, reprice?} ──
    // 409 if someone saved first, or the quote is won/lost/void. A user edits only their own quotes (database). audit: fn
    $r->put('quotes/{id}', function (array $params) use ($shape): void {
        Guard::signedIn();
        Guard::need('quote.edit');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Quote');
        $body = Http::body();
        V::only($body, ['expected_updated_at', 'quote', 'reprice']);
        $reprice = array_key_exists('reprice', $body) ? V::bool($body['reprice'], 'reprice') : false;
        if ($reprice) { Guard::need('quote.reprice'); }
        if (!is_array($body['quote'] ?? null)) { throw new InvalidArgumentException('The quote is missing'); }
        Http::json(Supabase::rpcJson('save_quote', [
            'p_company' => $company, 'p_quote_id' => $id, 'p_expected' => V::stamp($body['expected_updated_at'] ?? null),
            'p_input' => $shape($body['quote']), 'p_reprice' => $reprice,
        ], Session::token()));
    });

    // ── POST quotes/{id}/status {expected_updated_at, status, reason?} ─ audit: fn (quote_status) ──
    $r->post('quotes/{id}/status', function (array $params): void {
        Guard::signedIn();
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Quote');
        $body = Http::body();
        V::only($body, ['expected_updated_at', 'status', 'reason']);
        $status = V::enum($body['status'] ?? null, ['draft', 'sent', 'won', 'lost', 'void'], 'Status');
        // Per-box access: the BOX for this move must be ticked (draft->sent = send, void = void, won / lost / back to draft = decide).
        // Only the tick is checked here; WHO may make the move (a user: own draft only) stays with the database function.
        $box = match ($status) { 'sent' => 'quote.send', 'void' => 'quote.void', default => 'quote.decide' };
        if (!Guard::ticked($box)) {
            throw new PermissionDenied('Your access does not include this. Ask an administrator.');
        }
        $reason = array_key_exists('reason', $body) ? V::text($body['reason'], 'Reason', 300) : null;
        $reason = $reason === '' ? null : $reason;          // a missing reason for a void is refused by the function with its own sentence
        Http::json(Supabase::rpcJson('set_quote_status', [
            'p_company' => $company, 'p_quote_id' => $id, 'p_expected' => V::stamp($body['expected_updated_at'] ?? null),
            'p_status' => $status, 'p_reason' => $reason,
        ], Session::token()));
    });

    // ── POST quotes/{id}/restore {expected_updated_at} ─ admin: a void quote (with the POs that went void with it) comes back. audit: fn ──
    $r->post('quotes/{id}/restore', function (array $params): void {
        Guard::need('quote.restore');
        $company = Guard::requireWritableCompany();
        $id = V::pathId($params, 'id', 'Quote');
        $body = Http::body();
        V::only($body, ['expected_updated_at']);
        Http::json(Supabase::rpcJson('restore_quote', ['p_company' => $company, 'p_quote_id' => $id, 'p_expected' => V::stamp($body['expected_updated_at'] ?? null)], Session::token()));
    });

    // ── Notes: internal comments on a quote (append-only; delete = void) ───────
    $noteCols = 'id,note,author_name,created_at,created_by';
    $r->get('quotes/{id}/notes', function (array $params) use ($noteCols): void {
        Guard::signedIn();
        Guard::need('quote.view');
        Http::json(Supabase::select('quote_notes', [
            'company_id' => 'eq.' . Guard::companyId(), 'quote_id' => 'eq.' . V::pathId($params, 'id', 'Quote'), 'void_at' => 'is.null',
            'select' => $noteCols, 'order' => 'created_at.desc,id.desc', 'limit' => '200',
        ], Session::token()));
    });
    $r->post('quotes/{id}/notes', function (array $params) use ($noteCols): void {
        Guard::signedIn();
        Guard::need('quote.note');
        $company = Guard::requireWritableCompany();
        $quoteId = V::pathId($params, 'id', 'Quote');
        $body = Http::body();
        V::only($body, ['note']);
        $user = Session::requireUser();
        $row = ['company_id' => $company, 'quote_id' => $quoteId, 'note' => V::text($body['note'] ?? null, 'Note', 2000, true),
                'author_name' => mb_substr((string) (($user['full_name'] ?? '') !== '' ? $user['full_name'] : ($user['email'] ?? '')), 0, 120)];
        $saved = Supabase::insert('quote_notes', [$row], Session::token(), $noteCols)[0] ?? [];
        Audit::record('add_note', 'quotes', $quoteId, ['note' => (int) ($saved['id'] ?? 0)]);
        Http::json($saved, 201);
    });
    $r->delete('quotes/{id}/notes/{noteId}', function (array $params): void {              // void; manager or the writer (RLS)
        Guard::signedIn();
        Guard::need('quote.note');
        $company = Guard::requireWritableCompany();
        $quoteId = V::pathId($params, 'id', 'Quote');
        $noteId = V::pathId($params, 'noteId', 'Note');
        $saved = Supabase::update('quote_notes', [
            'id' => 'eq.' . $noteId, 'quote_id' => 'eq.' . $quoteId, 'company_id' => 'eq.' . $company, 'void_at' => 'is.null',
        ], ['void_at' => gmdate('c')], Session::token(), 'id');
        if ($saved === []) { Http::fail(404, 'No such note'); }
        Audit::record('void_note', 'quotes', $quoteId, ['note' => $noteId]);
        Http::noContent();
    });

    // ── Wizard auto-save (replaces localStorage ms_c<id>_draft). key: "new" or "q<quoteId>". Private to the user. ──
    $draftKey = static function (array $params): string {
        $k = $params['key'] ?? '';
        if (!is_string($k) || preg_match('/^(new|q[1-9][0-9]{0,17})\z/', $k) !== 1) { throw new InvalidArgumentException('Draft key must be new or q<quote id>'); }
        return $k;
    };
    $r->get('drafts/{key}', function (array $params) use ($draftKey): void {
        Guard::signedIn();
        $row = Supabase::select('quote_drafts', [
            'company_id' => 'eq.' . Guard::companyId(), 'user_id' => 'eq.' . (string) Session::requireUser()['user_id'], 'draft_key' => 'eq.' . $draftKey($params),
            'select' => 'payload,updated_at',
        ], Session::token())[0] ?? null;
        $row === null ? Http::fail(404, 'No draft') : Http::json($row);
    });
    $r->put('drafts/{key}', function (array $params) use ($draftKey): void {                   // audit: none (auto-save every few seconds)
        Guard::signedIn();
        Guard::need('quote.edit');
        $company = Guard::requireWritableCompany();
        $key = $draftKey($params);
        $body = Http::body();
        V::only($body, ['payload', 'expected_updated_at']);
        if (array_key_exists('expected_updated_at', $body)) { V::stamp($body['expected_updated_at']); }      // accepted from the Store; a draft is last-write-wins (no lock)
        if (!is_array($body['payload'] ?? null) || strlen((string) json_encode($body['payload'])) > Http::MAX_BODY) {
            throw new InvalidArgumentException('The draft is missing or too large');
        }
        Supabase::upsert('quote_drafts', [['company_id' => $company, 'user_id' => Session::requireUser()['user_id'], 'draft_key' => $key, 'payload' => $body['payload']]],
            'company_id,user_id,draft_key', Session::token(), 'draft_key');
        Http::json(['ok' => true]);
    });
    $r->delete('drafts/{key}', function (array $params) use ($draftKey): void {
        Guard::signedIn();
        $company = Guard::requireWritableCompany();
        Supabase::delete('quote_drafts', [
            'company_id' => 'eq.' . $company, 'user_id' => 'eq.' . (string) Session::requireUser()['user_id'], 'draft_key' => 'eq.' . $draftKey($params),
        ], Session::token());
        Http::noContent();
    });
};
