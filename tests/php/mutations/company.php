<?php
declare(strict_types=1);

/** Mutations of the multi-company attack tests (tests/php/cases/company_attack_test.php). Same shape as tests/php/mutation_check.php: [label, file, search, replacement, test filter]. */
return [
    ['company-attack: reads no longer check the header (Guard::companyId)', 'lib/Guard.php',
        "\$id = self::sessionCompanyId();\n        self::checkShown(\$id, 'Reload this page.');\n        return \$id;", "\$id = self::sessionCompanyId();\n        return \$id;", 'a switch in tab A'],
    ['company-attack: header compared loosely (01 / 1.0 / 1e0 count as 1)', 'lib/Guard.php',
        "if (\$shown !== (string) \$id) {\n            throw new ConflictError('You switched company", "if ((int) \$shown !== \$id) {\n            throw new ConflictError('You switched company", 'no spelling other than the session'],
    ['company-attack: the URL may choose the company of the customer list', 'routes/customers.php',
        "\$f = ['company_id' => 'eq.' . \$company, 'select' => \$readCols,", "\$f = ['company_id' => 'eq.' . (Http::query('company_id') ?? \$company), 'select' => \$readCols,", 'cannot choose the company'],
    ['company-attack: a document file is looked up without the company', 'routes/customers.php',
        "'company_id' => 'eq.' . \$company, 'void_at' => 'is.null', 'select' => 'id,storage_path,title,mime_type',\n        ], \$token)[0] ?? null;\n        if (\$doc === null) { Http::fail(404, 'No such document'); }\n        Audit::record('download_document'",
        "'void_at' => 'is.null', 'select' => 'id,storage_path,title,mime_type',\n        ], \$token)[0] ?? null;\n        if (\$doc === null) { Http::fail(404, 'No such document'); }\n        Audit::record('download_document'", 'a document of company 2 cannot be downloaded'],
    ['company-attack: the logo is read without the company', 'routes/settings.php',
        "\$row = Supabase::select('company_settings', ['company_id' => 'eq.' . \$company, 'select' => 'logo_path'], Session::token())[0] ?? null;\n        if (\$row === null || empty(\$row['logo_path'])) {\n            Http::fail(404, 'No logo');",
        "\$row = Supabase::select('company_settings', ['select' => 'logo_path'], Session::token())[0] ?? null;\n        if (\$row === null || empty(\$row['logo_path'])) {\n            Http::fail(404, 'No logo');", 'a document of company 2 cannot be downloaded'],
    ['company-attack: the activity feed is read without the company', 'routes/dashboard.php',
        "\$f = ['company_id' => 'eq.' . \$company, 'select' => 'id,at,actor,username,source,action,entity,entity_id,detail',", "\$f = ['select' => 'id,at,actor,username,source,action,entity,entity_id,detail',", 'activity: each company'],
    ['company-attack: the backup pages are read without the company', 'lib/Export.php',
        "\$filters = ['select' => \$select, 'company_id' => 'eq.' . \$company, 'order' => 'id.asc', 'limit' => (string) \$size] + \$extra;", "\$filters = ['select' => \$select, 'order' => 'id.asc', 'limit' => (string) \$size] + \$extra;", 'export and backup: each company'],
    ['company-attack: a switch to a company outside the list is accepted', 'lib/Session.php',
        "if (is_int(\$candidate) && in_array(\$candidate, \$ids, true)) {", "if (is_int(\$candidate)) {", 'two logins of the same person'],
    ['company-attack: a quote is saved for the company named in the BODY', 'routes/quotes.php',
        "'p_company' => \$company, 'p_quote_id' => null, 'p_expected' => null, 'p_input' => \$shape(\$body['quote']), 'p_reprice' => false,", "'p_company' => (int) (\$body['quote']['customer_id'] ?? \$company), 'p_quote_id' => null, 'p_expected' => null, 'p_input' => \$shape(\$body['quote']), 'p_reprice' => false,", 'ids of company 2 in a request BODY'],
    ['company-attack: the company list of a new session starts from nowhere (sign-in keeps the old active company)', 'lib/Session.php',
        "unset(\$_SESSION[self::KEY_COMPANIES], \$_SESSION[self::KEY_COMPANY], \$_SESSION[self::KEY_IMPORT]);", "unset(\$_SESSION[self::KEY_IMPORT]);", 'a new sign-in on a browser that still holds a session'],
];
