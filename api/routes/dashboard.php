<?php
declare(strict_types=1);

// Route file: api/routes/dashboard.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Dashboard figures and the activity feed (docs/phase3/DESIGN.md E5, E9).
 *
 * Every figure comes from the database (rpc dashboard, migration 160000), so
 * the Dashboard cannot disagree with the lists; JS only draws it. The answer
 * has exactly the parts the caller's role may see: a `user` gets quote figures
 * only (no cost, no markup); admin/manager also get average markup.
 *
 * Activity replaces DB.activity (the last-100 list kept in the browser): it is
 * the audit log, read through RLS -- an admin sees everything, a manager the
 * business events of the active company, a user gets an empty list.
 */

return function (Router $r): void {

    // ── GET dashboard ─ any member ───────────────────────────────────────────
    $r->get('dashboard', function (array $params): void {
        Guard::signedIn();
        Guard::need('dash.view');
        $d = Supabase::rpcJson('dashboard', ['p_company' => Guard::companyId()], Session::token());
        unset($d['invoices']);                                 // invoicing removed 2026-10-22: the database may still compute it, the app never shows it
        if (!Guard::canSeeCost()) {
            unset($d['avg_markup_pct']);       // quote figures only for a user, whatever the database returned
        }
        Http::json($d);
    });

    // ── GET activity?entity=&entity_id=&limit=&offset= ─ admin: all; manager: business events; user: [] ──
    $r->get('activity', function (array $params): void {
        Guard::signedIn();
        $company = Guard::companyId();
        [$limit, $offset] = V::page(50, 200);
        if (!Guard::can('activity.view')) {
            Http::json(['rows' => [], 'total' => 0]);
        }
        $f = ['company_id' => 'eq.' . $company, 'select' => 'id,at,actor,username,source,action,entity,entity_id,detail',
              'order' => 'at.desc,id.desc', 'limit' => (string) $limit, 'offset' => (string) $offset];
        if (Http::query('entity') !== null)    { $f['entity'] = 'eq.' . V::name(Http::query('entity'), 'Entity', 60); }
        if (Http::query('entity_id') !== null) { $f['entity_id'] = 'eq.' . V::name(Http::query('entity_id'), 'Entity id', 80); }
        $page = Supabase::selectPage('audit_log', $f, Session::token());   // RLS: admin all; manager business events of the company
        Http::json($page);
    });
};
