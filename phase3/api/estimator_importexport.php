<?php
declare(strict_types=1);

// DRAFT (Phase 3 design, SKELETON ONLY -- built in Phase 5). Not deployed, not executed.
// Route file: public/api/lib/routes/estimator_importexport.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Export (backup that is really complete) and master-data import (Phase 5: the
 * client's real brands, products, prices, BOM templates, customers).
 *
 * Import follows MySolar 360's two-step pattern (import.php, V2-15): PREVIEW
 * writes nothing and answers counts, row errors and a one-time token kept in the
 * session; COMMIT takes the token (single use, bound to login, company, file
 * hash and expiry) and writes in one database transaction (rpc import_masters,
 * to be written in migration 17xxxx during Phase 5). Admin only, ACTIVE company
 * only, at most 5,000 rows and 2 MB, CSV text parsed in the browser by the same
 * code the Masters screens use, then RE-VALIDATED here and in SQL.
 *
 * Export is read-only and respects the role: cost columns only for admin/manager.
 * Every export is audited (who took which data out).
 */

return function (Router $r): void {

    $entities = ['brands', 'products', 'prices', 'bom-templates', 'customers', 'quotes', 'invoices', 'purchase-orders'];

    // ── GET export/{entity}?format=csv|json ─ admin (all) or manager (not users/audit) ──
    $r->get('export/{entity}', function (array $params) use ($entities): void {
        Guard::requireManage();
        $entity = V::enum($params['entity'] ?? null, $entities, 'Entity');
        $format = V::enum(Http::query('format') ?? 'csv', ['csv', 'json'], 'Format');
        Audit::record('export', $entity, Guard::companyId(), ['format' => $format]);
        // TODO(Phase 5): page through the list route of $entity (<= 1000 rows per call), build CSV with a leading
        // apostrophe on any cell starting = + - @ tab or CR (formula injection, AUDIT S5), send with Http::download().
        Http::fail(501, 'Not built yet (Phase 5).');
    });

    // ── POST import/preview {entity, format, content} ─ admin. Writes nothing. ──
    $r->post('import/preview', function (array $params) use ($entities): void {
        Guard::requireAdmin();
        Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['entity', 'format', 'content']);
        V::enum($body['entity'] ?? null, ['brands', 'products', 'prices', 'bom-templates', 'customers'], 'Entity');
        V::enum($body['format'] ?? null, ['csv', 'json'], 'Format');
        if (!is_string($body['content'] ?? null) || strlen($body['content']) > 2097152) {
            throw new InvalidArgumentException('The file is missing or larger than 2 MB');
        }
        // TODO(Phase 5): validate every row (V:: rules), resolve brand/product codes, count create/update/unchanged/error,
        // Session::putImport([...token, login, company, sha256, plan hash, expiry]), answer {counts, errors[200], token, expires_in}.
        Http::fail(501, 'Not built yet (Phase 5).');
    });

    // ── POST import/commit {entity, format, content, token} ─ admin. One transaction. audit: api ──
    $r->post('import/commit', function (array $params): void {
        Guard::requireAdmin();
        Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['entity', 'format', 'content', 'token']);
        // TODO(Phase 5): Session::takeImport() (single use), 409 on any mismatch, rpc import_masters, Audit::record('import', ...).
        Http::fail(501, 'Not built yet (Phase 5).');
    });
};
