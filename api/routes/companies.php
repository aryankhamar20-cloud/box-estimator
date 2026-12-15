<?php
declare(strict_types=1);

// Route file: api/routes/companies.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Companies (DESIGN E2; house rules: multi-company).
 *
 * Same behaviour as MySolar 360 companies.php: the session carries the ACTIVE
 * company; every other route reads/writes that company only and the browser
 * never sends a company id with a read or write. Header X-Estimator-Company
 * names the company a tab is showing; a stale tab gets 409 (Guard).
 * Companies are archived, never deleted. These are the Estimator's own
 * companies (a copy of the group list, not a live link to 360's).
 *
 * Answer shape of every route here: {active, companies:[{id,name,is_active,archived,role}], can_manage}
 */

return function (Router $r): void {

    $refresh = static function (?int $active = null): array {
        $rows = Supabase::select('companies', ['select' => 'id,name,is_active', 'order' => 'id.asc'], Session::token());
        Session::setCompanies($rows, $active);
        return Guard::companiesOut();
    };

    // ── GET companies ─ any member (no company header: this is how a tab learns its company) ──
    $r->get('companies', function (array $params) use ($refresh): void {
        Guard::signedIn();
        Http::json($refresh());
    });

    // ── POST companies/switch {company_id} ─ audit: api. Archived ones may be opened (read-only). ──
    $r->post('companies/switch', function (array $params) use ($refresh): void {
        Guard::signedIn();
        $body = Http::body();
        V::only($body, ['company_id']);
        $wanted = V::id($body['company_id'] ?? null, 'Company');
        $out = $refresh($wanted);
        if ($out['active'] !== $wanted) {
            throw new PermissionDenied('You do not have access to that company.');
        }
        Audit::record('switch', 'companies', $wanted);
        Http::json($out);
    });

    // ── POST companies {name} ─ admin. A new, EMPTY company (settings row + cost settings, nothing else). audit: db + api ──
    $r->post('companies', function (array $params) use ($refresh): void {
        Guard::need('company.manage');
        $body = Http::body();
        V::only($body, ['name']);
        $name = V::in('name', fn () => V::name($body['name'] ?? null, 'Company name', 120));
        try {
            $created = Supabase::rpc('create_company', ['p_name' => $name], Session::token())[0] ?? null;
        } catch (ConflictError) {
            throw new ConflictError('A company with that name already exists.', 'exists');
        }
        $out = $refresh();
        $out['created'] = (int) ($created['id'] ?? 0);
        Audit::record('create_company', 'companies', $out['created'], ['name' => $name]);
        Http::json($out, 201);
    });

    // ── PATCH companies/{id} ─ admin. rename / archive / restore. audit: db + api ──
    $r->patch('companies/{id}', function (array $params) use ($refresh): void {
        Guard::need('company.manage');
        $id = V::pathId($params, 'id', 'Company');
        $body = Http::body();
        V::only($body, ['name', 'is_active']);
        $set = [];
        if (array_key_exists('name', $body))      { $set['name'] = V::name($body['name'], 'Company name', 120); }
        if (array_key_exists('is_active', $body)) { $set['is_active'] = V::bool($body['is_active'], 'Active'); }
        if ($set === []) {
            throw new InvalidArgumentException('Nothing to update');
        }
        try {
            $saved = Supabase::update('companies', ['id' => 'eq.' . $id], $set, Session::token(), 'id');
        } catch (DatabaseError $e) {
            if (str_contains($e->dbMessage, 'last active company')) {
                throw new ConflictError('This is the last active company. Create or restore another one before archiving it.', 'last_company');
            }
            throw $e;
        } catch (ConflictError) {
            throw new ConflictError('A company with that name already exists.', 'exists');
        }
        if ($saved === []) {
            Http::fail(404, 'No such company');
        }
        Audit::record('update_company', 'companies', $id, $set);
        Http::json($refresh());
    });
};
