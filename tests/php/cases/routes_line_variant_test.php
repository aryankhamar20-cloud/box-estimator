<?php
declare(strict_types=1);

// The variant of a BOM line (migration 20261219100000): template lines, quote lines, the readers that reuse them.
// The SQL rules (keep / template default / spec replaced) are in db/tests/src/12_line_variant.sql; here the PHP layer.

const VAR_T0 = '2026-10-01T00:00:00.000000+00:00';

function varTemplate(array $line = []): array
{
    return ['name' => 'Variant box', 'items' => [$line + ['product_id' => 1, 'brand_id' => 1, 'qty' => 2]]];
}

function varQuote(array $line = []): array
{
    return Env::quoteBody(['boms' => [['name' => 'Box 1', 'qty' => 1, 'items' => [$line + ['product_id' => 1, 'brand_id' => 1, 'qty' => 4]]]]]);
}

t('line variant: a template save passes it on, absent is empty, bad values are refused', function () {
    $m = Env::as('manager');
    Env::clearLog();
    T::status($m->post('bom-templates', varTemplate(['variant' => ' 32A 4P 230-415Vac '])), 201, 'save with a variant');
    T::eq(lastRpc('save_bom_template')['p_items'][0]['variant'], '32A 4P 230-415Vac', 'trimmed and passed to the function');
    T::status($m->post('bom-templates', ['name' => 'Plain box'] + varTemplate()), 201, 'save without one');
    T::eq(lastRpc('save_bom_template')['p_items'][0]['variant'], '', 'default empty');
    T::status($m->post('bom-templates', ['name' => 'Long box'] + varTemplate(['variant' => str_repeat('v', 80)])), 201, '80 characters are taken');
    Env::clearLog();
    foreach (['too long' => str_repeat('v', 81), 'angle' => '<b>', 'quote mark' => '32"', 'tab' => "32A\t4P", 'number' => 5, 'list' => ['32A']] as $why => $bad) {
        T::status($m->post('bom-templates', varTemplate(['variant' => $bad])), 400, 'refused: ' . $why);
    }
    T::eq(rpcCalls('save_bom_template'), 0, 'refused before the database');
});

t('line variant: quote lines forward it only when it is sent, so the database can keep the stored one', function () {
    $m = Env::as('manager');
    Env::clearLog();
    T::status($m->post('quotes', ['quote' => varQuote(['variant' => '32A 4P'])]), 201, 'save with a variant');
    T::eq(lastRpc('save_quote')['p_input']['boms'][0]['items'][0]['variant'], '32A 4P', 'forwarded');
    T::status($m->post('quotes', ['quote' => varQuote(['variant' => ''])]), 201, 'empty');
    T::eq(lastRpc('save_quote')['p_input']['boms'][0]['items'][0]['variant'], '', 'an empty text is forwarded: it clears');
    foreach (['absent' => [], 'null' => ['variant' => null]] as $why => $line) {
        T::status($m->post('quotes', ['quote' => varQuote($line)]), 201, $why);
        T::ok(!array_key_exists('variant', lastRpc('save_quote')['p_input']['boms'][0]['items'][0]), $why . ': no key for the database');
    }
    T::status($m->post('quotes/preview', ['quote' => varQuote(['variant' => '16A 2P'])]), 200, 'preview');
    T::eq(lastRpc('compute_quote')['p_input']['boms'][0]['items'][0]['variant'], '16A 2P', 'preview forwards it too');
    Env::clearLog();
    foreach (['too long' => str_repeat('v', 81), 'angle' => 'a>b', 'number' => 5] as $why => $bad) {
        T::status($m->post('quotes', ['quote' => varQuote(['variant' => $bad])]), 400, 'refused: ' . $why);
    }
    T::eq(rpcCalls('save_quote'), 0, 'refused before the database');
});

t('line variant: bom-templates, bootstrap and the BOM library return it', function () {
    Env::ctl('seed', ['tables' => [
        'bom_templates' => [['id' => 1, 'company_id' => 1, 'code' => null, 'name' => 'DCDB', 'group_id' => null, 'specs' => '', 'tags' => [], 'is_active' => true, 'updated_at' => VAR_T0]],
        'bom_template_items' => [['id' => 1, 'company_id' => 1, 'template_id' => 1, 'line_no' => 1, 'product_id' => 1, 'brand_id' => 1, 'qty' => 2, 'note' => '', 'variant' => '63A 2P']],
        'quotes' => [['id' => 1, 'company_id' => 1, 'qno' => 'Q-0001', 'status' => 'draft', 'quote_date' => '2026-10-14']],
        'quote_boms' => [['id' => 1, 'company_id' => 1, 'quote_id' => 1, 'line_no' => 1, 'name' => 'Box', 'qty' => 1]],
        'quote_items' => [['id' => 1, 'company_id' => 1, 'quote_id' => 1, 'quote_bom_id' => 1, 'line_no' => 1, 'product_id' => 1, 'brand_id' => 1,
            'product_name' => 'MCB', 'brand_name' => 'Alpha', 'unit' => 'Nos', 'qty' => 2, 'variant' => '32A 4P']],
    ]]);
    $m = Env::as('manager');
    T::eq($m->get('bom-templates/1')->json()['items'][0]['variant'], '63A 2P', 'one template');
    T::eq($m->get('bootstrap')->json()['bom_templates'][0]['items'][0]['variant'], '63A 2P', 'bootstrap');
    $lib = $m->get('quotes/library/boms');
    T::status($lib, 200, 'library');
    T::eq($lib->json()['boms'][0]['items'][0]['variant'], '32A 4P', 'BOM library');
});
