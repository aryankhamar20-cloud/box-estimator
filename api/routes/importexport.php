<?php
declare(strict_types=1);

// Route file: api/routes/importexport.php  (export is built; import answers 501 until Phase 5)
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

require_once __DIR__ . '/../lib/Export.php';

/**
 * Export (CSV / JSON lists, the full company backup, the files list) and, in Phase 5, master-data import.
 *
 *   GET export/{entity}?format=csv|json&part=header|lines   admin / manager (entity users: admin only; prices: cost roles only)
 *   GET export/company                                      admin: ONE JSON document with every table of the active company (a logical backup)
 *   GET export/files                                        admin: the list of stored files (logo, customer documents) with path and sha256, no bytes
 *
 * Every export: company from the SESSION only (never from the browser), the user's own token (Row Level Security as the second lock), cost columns
 * only for cost roles, CSV cells neutralised against formula injection, UTF-8 BOM, rows read page by page, attachment + nosniff, at most
 * Export::rateLimit() a minute per user (429 + Retry-After), and an audit event `export` with the entity and the row count.
 *
 * Import follows MySolar 360's two-step pattern (import.php, V2-15): PREVIEW writes nothing and answers counts, row errors and a one-time token
 * kept in the session; COMMIT takes the token (single use, bound to login, company, file hash and expiry) and writes in one database transaction
 * (rpc import_masters, to be written in migration 17xxxx during Phase 5). Admin only, ACTIVE company only, at most 5,000 rows and 2 MB.
 */

return function (Router $r): void {

    $importEntities = ['brands', 'products', 'prices', 'bom-templates', 'customers'];

    /** The active company's row (name and short code for file names). */
    $companyRow = static function (int $company, ?string $token): array {
        $rows = Supabase::select('companies', ['select' => 'id,name,short_code,is_active', 'id' => 'eq.' . $company, 'limit' => '1'], $token);
        return $rows[0] ?? ['id' => $company, 'name' => '', 'short_code' => ''];
    };
    $who = static function (): array {
        $u = Session::requireUser();
        return [(string) ($u['user_id'] ?? ''), (string) (($u['full_name'] ?? '') !== '' ? $u['full_name'] : ($u['email'] ?? ''))];
    };
    $stamp = static fn (): string => gmdate('Y-m-d\TH:i:s\Z');
    $encode = static function (mixed $v): string {
        $j = json_encode($v, Export::jsonFlags());
        if ($j === false) { throw new RuntimeException('A value could not be written as JSON.'); }
        return $j;
    };
    $noOptions = static function (array $allowed): void {
        foreach (array_keys($_GET) as $k) {
            if (!in_array($k, $allowed, true)) { throw new InvalidArgumentException('That option is not accepted here.'); }
        }
    };

    // ── GET export/company ─ admin. One JSON document: the whole company. ──────
    $r->get('export/company', function (array $params) use ($companyRow, $who, $noOptions): void {
        Guard::need('data.transfer');
        $company = Guard::companyId();
        $noOptions([]);
        [$uid, $by] = $who();
        Export::throttle($uid);
        if (function_exists('set_time_limit')) { @set_time_limit(180); }
        $token = Session::token();
        $co = $companyRow($company, $token);
        $spool = Export::spool();
        $counts = Export::writeBackup($spool, $company, $co, $token, $by);
        $rows = array_sum($counts);
        Audit::record('export', 'company', '', ['format' => 'json', 'rows' => $rows, 'counts' => $counts]);
        Export::deliver($spool, 'application/json; charset=utf-8', Export::filename('company-backup', Export::companyCode($co), Export::today(), 'json'), $rows);
    });

    // ── GET export/files ─ admin. The stored files, listed (no bytes). ─────────
    $r->get('export/files', function (array $params) use ($companyRow, $who, $noOptions, $stamp, $encode): void {
        Guard::need('data.transfer');
        $company = Guard::companyId();
        $noOptions([]);
        [$uid] = $who();
        Export::throttle($uid);
        $token = Session::token();
        $co = $companyRow($company, $token);
        $spool = Export::spool();
        fwrite($spool, '{"kind":"files-manifest","company":' . $encode(['id' => $company, 'name' => (string) ($co['name'] ?? '')]) . ',"exported_at":' . $encode($stamp()) . ',"files":[');
        $first = true;
        $n = Export::eachFile($company, $token, static function (array $f) use ($spool, &$first, $encode): void {
            fwrite($spool, ($first ? '' : ',') . $encode($f));
            $first = false;
        });
        fwrite($spool, '],"count":' . $n . '}');
        Audit::record('export', 'files', '', ['format' => 'json', 'rows' => $n]);
        Export::deliver($spool, 'application/json; charset=utf-8', Export::filename('files', Export::companyCode($co), Export::today(), 'json'), $n);
    });

    // ── GET export/{entity}?format=csv|json&part=header|lines ─ admin / manager ─
    $r->get('export/{entity}', function (array $params) use ($companyRow, $who, $noOptions, $stamp, $encode): void {
        Guard::need('export.list');
        $entity = V::enum($params['entity'] ?? null, Export::ENTITIES, 'List');
        if ($entity === 'users') { Guard::requireAdmin(); }
        $company = Guard::companyId();
        $noOptions(['format', 'part']);
        $format = V::enum(Http::query('format') ?? 'csv', ['csv', 'json'], 'Format');
        $partAsked = Http::query('part');
        $part = $partAsked === null ? 'header' : V::enum($partAsked, ['header', 'lines'], 'Part');
        if ($part === 'lines' && (!Export::hasLines($entity) || $format !== 'csv')) {
            throw new InvalidArgumentException('Only a CSV of a list with lines has a lines part.');
        }
        $cost = Guard::canSeeCost();
        if ((Export::costOnly($entity) || ($part === 'lines' && Export::linesNeedCost($entity))) && !$cost) {
            throw new PermissionDenied('You do not have access to cost prices.');
        }
        [$uid] = $who();
        Export::throttle($uid);
        if (function_exists('set_time_limit')) { @set_time_limit(180); }

        $token = Session::token();
        $co = $companyRow($company, $token);
        $spool = Export::spool();
        $rows = 0;
        $each = static function (callable $onRow) use ($entity, $company, $cost, $token): int {
            return $entity === 'users'
                ? Export::eachUser($company, $token, $onRow)
                : Export::eachRow($entity, $company, $cost, true, $token, $onRow);
        };

        if ($format === 'csv') {
            fwrite($spool, "\xEF\xBB\xBF");
            $cols = Export::columns($entity, $part, $cost);
            fwrite($spool, Export::line(array_map(static fn (array $c): string => $c[0], $cols)));
            $path = $part === 'lines' ? Export::spec($entity)['lines']['path'] : [];
            $each(static function (array $row) use ($spool, $cols, $part, $path, &$rows): void {
                if ($part === 'lines') {
                    foreach (Export::leafPaths($row, $path) as $chain) {
                        fwrite($spool, Export::line(array_map(static fn (array $c) => Export::typed(Export::dig($chain[$c[1]] ?? [], $c[2]), $c[3]), $cols)));
                        $rows++;
                    }
                } else {
                    fwrite($spool, Export::line(array_map(static fn (array $c) => Export::typed(Export::dig($row, $c[2]), $c[3]), $cols)));
                    $rows++;
                }
            });
            $type = 'text/csv; charset=utf-8';
            $ext = 'csv';
        } else {
            fwrite($spool, '{"entity":' . $encode($entity) . ',"company":' . $encode(['id' => $company, 'name' => (string) ($co['name'] ?? '')]) . ',"exported_at":' . $encode($stamp()) . ',"rows":[');
            $first = true;
            $each(static function (array $row) use ($spool, &$first, &$rows, $encode): void {
                fwrite($spool, ($first ? '' : ',') . $encode($row));
                $first = false;
                $rows++;
            });
            fwrite($spool, '],"count":' . $rows . '}');
            $type = 'application/json; charset=utf-8';
            $ext = 'json';
        }

        Audit::record('export', $entity, '', ['format' => $format, 'part' => $part, 'rows' => $rows]);
        Export::deliver($spool, $type, Export::filename($part === 'lines' ? $entity . '-lines' : $entity, Export::companyCode($co), Export::today(), $ext), $rows);
    });

    // ── POST import/preview {entity, format, content} ─ admin. Writes nothing. ──
    $r->post('import/preview', function (array $params) use ($importEntities): void {
        Guard::need('data.transfer');
        Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['entity', 'format', 'content']);
        V::enum($body['entity'] ?? null, $importEntities, 'Entity');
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
        Guard::need('data.transfer');
        Guard::requireWritableCompany();
        $body = Http::body();
        V::only($body, ['entity', 'format', 'content', 'token']);
        // TODO(Phase 5): Session::takeImport() (single use), 409 on any mismatch, rpc import_masters, Audit::record('import', ...).
        Http::fail(501, 'Not built yet (Phase 5).');
    });
};
