<?php
declare(strict_types=1);

// Route file: api/routes/bom-library.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * BOM library: every box BOM of the company's saved quotes in one read (the quote list carries no lines).
 * GET quotes/library/boms - admin / manager only, read only, void quotes left out.
 *   -> { "quote_count": n, "boms": [ {quote_id, qno, date, status, name, boxes,
 *        items: [ {product_id, brand_id, qty, product_name, brand_name, unit, variant} ]} ] }
 * No money at all: no rate, amount or cost column is selected and no *_costs table is read.
 * Company isolation: the signed-in user's token (RLS) AND an explicit company_id filter on every table.
 */
return function (Router $r): void {

    $r->get('quotes/library/boms', function (array $params): void {
        Guard::signedIn();
        Guard::requireCost();
        $own = 'eq.' . Guard::companyId();
        $read = static fn (string $table, string $cols, array $more = []): array => Supabase::selectAll(
            $table, ['company_id' => $own, 'select' => $cols, 'order' => 'id.asc'] + $more, Session::token()
        );

        $quotes = [];
        foreach ($read('quotes', 'id,qno,status,quote_date', ['status' => 'neq.void']) as $q) {
            $quotes[(int) $q['id']] = $q;
        }
        $lines = [];
        $boms = [];
        if ($quotes !== []) {
            foreach ($read('quote_items', 'id,quote_bom_id,line_no,product_id,brand_id,product_name,brand_name,unit,qty,variant') as $i) {
                $lines[(int) $i['quote_bom_id']][] = $i;
            }
            foreach ($read('quote_boms', 'id,quote_id,line_no,name,qty') as $b) {
                $q = $quotes[(int) $b['quote_id']] ?? null;
                $own_lines = $lines[(int) $b['id']] ?? [];
                if ($q === null || $own_lines === []) {
                    continue;
                }
                usort($own_lines, static fn (array $x, array $y): int => (int) $x['line_no'] <=> (int) $y['line_no']);
                $boms[] = [
                    'quote_id' => (int) $q['id'], 'qno' => (string) $q['qno'], 'date' => (string) $q['quote_date'], 'status' => (string) $q['status'],
                    'name' => (string) ($b['name'] ?? ''), 'boxes' => (int) ($b['qty'] ?? 1),
                    // each key is picked by name: whatever else a row carries never leaves the server
                    'items' => array_map(static fn (array $i): array => [
                        'product_id' => (int) $i['product_id'], 'brand_id' => (int) $i['brand_id'], 'qty' => (float) $i['qty'],
                        'product_name' => (string) ($i['product_name'] ?? ''), 'brand_name' => (string) ($i['brand_name'] ?? ''), 'unit' => (string) ($i['unit'] ?? ''),
                        'variant' => (string) ($i['variant'] ?? ''),
                    ], $own_lines),
                ];
            }
        }
        Http::json(['quote_count' => count($quotes), 'boms' => $boms]);
    });
};
