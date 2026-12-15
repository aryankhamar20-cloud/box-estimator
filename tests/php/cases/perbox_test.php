<?php
declare(strict_types=1);

// Per-box access (docs/PER_BOX_ACCESS.md): estimator.profiles.hub_perms is a JSON list of permission codes the Hub ticked for a person.
//   null / key missing = no per-box setting = behaviour by role, exactly as before;
//   a list = role AND tick (the boxes only narrow what the role allows); quote.view and customer.view are always on.
// The server is the authority: every gated route answers 403 "Your access does not include this" for an unticked box, before the database is touched.

const PB_STAMP = '2026-10-01T00:00:00.000000+00:00';
const PB_MSG = 'Your access does not include this';

/** A client signed in as $who whose profile row carries $perms (null = no per-box setting), on $base (default: the main test server). */
function pbAs(string $who, ?array $perms): Client
{
    static $clients = [];
    Env::setRow('profiles', ['user_id' => Env::UID[$who]], ['hub_perms' => $perms, 'role' => $who]);
    // one login per person for the whole file: the live test server re-reads the profile on every request (PROFILE_REFRESH_SECONDS=0), so a changed list applies to the next call
    $base = pbLiveBase();
    if (!isset($clients[$who]) || ($clients[$who]->get('auth/me')->status ?? 0) !== 200) {
        $clients[$who] = pbLogin($who, $perms, $base);
    }
    return $clients[$who];
}

function pbLiveBase(): string { return Env::apiWith('perbox-live', ['PROFILE_REFRESH_SECONDS' => '0', 'ESTIMATOR_ACCESS_LOCAL' => '1']); }

/** The data requests of the log without the profile re-reads this server does on every call. */
function pbData(): array { return array_values(array_filter(Env::dataLog(), static fn ($e) => !($e['m'] === 'GET' && $e['p'] === '/rest/v1/profiles'))); }

/** A fresh sign-in as $who whose profile row carries $perms (null = no per-box setting), on $base (default: the main test server, 30 s profile window). */
function pbLogin(string $who, ?array $perms, ?string $base = null): Client
{
    Env::setRow('profiles', ['user_id' => Env::UID[$who]], ['hub_perms' => $perms]);
    $c = new Client($base ?? Env::$apiBase);
    $r = $c->login(Env::email($who), Env::PASSWORDS[$who]);
    if ($r->status !== 200) { throw new RuntimeException("login of $who failed: HTTP {$r->status} {$r->raw}"); }
    return $c;
}

function pbAllBut(string ...$codes): array { return array_values(array_diff(array_keys(Guard::BOXES), $codes)); }

/** @return array<int,array{0:string,1:string,2:string,3:string,4:mixed,5:array}> [code, role to log in as, method, path, body, extra ticks that the route also needs] */
function pbRoutes(): array
{
    $q = ['quote' => Env::quoteBody()];
    $st = static fn (string $s): array => ['expected_updated_at' => PB_STAMP, 'status' => $s, 'reason' => 'because'];
    return [
        ['quote.edit', 'user', 'POST', 'quotes', $q, []], ['quote.edit', 'user', 'PUT', 'quotes/1', ['expected_updated_at' => PB_STAMP] + $q, []],
        ['quote.edit', 'user', 'POST', 'quotes/preview', $q, []], ['quote.edit', 'user', 'PUT', 'drafts/new', ['payload' => ['a' => 1]], []],
        ['quote.note', 'user', 'POST', 'quotes/1/notes', ['note' => 'hello'], []], ['quote.note', 'user', 'DELETE', 'quotes/1/notes/1', null, []],
        ['quote.send', 'user', 'POST', 'quotes/1/status', $st('sent'), []],
        ['quote.decide', 'manager', 'POST', 'quotes/1/status', $st('won'), []], ['quote.decide', 'manager', 'POST', 'quotes/1/status', $st('lost'), []],
        ['quote.decide', 'manager', 'POST', 'quotes/1/status', $st('draft'), []],
        ['quote.void', 'user', 'POST', 'quotes/1/status', $st('void'), []],
        ['quote.restore', 'admin', 'POST', 'quotes/1/restore', ['expected_updated_at' => PB_STAMP], []],
        ['quote.reprice', 'manager', 'POST', 'quotes/preview', $q + ['reprice' => true], ['quote.edit']],
        ['quote.reprice', 'manager', 'PUT', 'quotes/1', ['expected_updated_at' => PB_STAMP, 'reprice' => true] + $q, ['quote.edit']],
        ['customer.edit', 'user', 'POST', 'customers', ['name' => 'New Customer'], []], ['customer.edit', 'user', 'PATCH', 'customers/2', ['name' => 'Renamed', 'expected_updated_at' => PB_STAMP], []],
        ['customer.remove', 'manager', 'DELETE', 'customers/1/documents/1', ['reason' => 'wrong file'], []],
        ['cost.view', 'manager', 'GET', 'prices', null, []], ['cost.view', 'manager', 'GET', 'price-history', null, []], ['cost.view', 'manager', 'GET', 'price-models', null, []],
        ['cost.view', 'manager', 'GET', 'quotes/library/boms', null, []],
        ['price.edit', 'manager', 'PUT', 'prices', ['cells' => []], ['cost.view']], ['price.edit', 'manager', 'PUT', 'products/1/price-rows', ['rows' => []], ['cost.view']],
        ['master.edit', 'manager', 'POST', 'brands', ['name' => 'Gamma Brand'], []], ['master.edit', 'manager', 'PATCH', 'brands/1', ['name' => 'Alpha Two', 'expected_updated_at' => PB_STAMP], []],
        ['master.edit', 'manager', 'POST', 'units', ['name' => 'Set'], []], ['master.edit', 'manager', 'POST', 'products', ['name' => 'ELCB'], []],
        ['master.delete', 'manager', 'DELETE', 'brands/1', null, []], ['master.delete', 'manager', 'DELETE', 'units/1', null, []], ['master.delete', 'manager', 'DELETE', 'products/1', null, []],
        ['bom.edit', 'manager', 'POST', 'bom-templates', ['name' => 'T'], []], ['bom.edit', 'manager', 'PUT', 'bom-templates/1', ['name' => 'T'], []], ['bom.edit', 'manager', 'DELETE', 'bom-templates/1', null, []],
        ['kit.edit', 'manager', 'POST', 'kits', ['name' => 'K'], []], ['kit.edit', 'manager', 'PUT', 'kits/1', ['name' => 'K'], []],
        ['pricelist.edit', 'manager', 'POST', 'pricelists', ['name' => 'PL'], []], ['pricelist.edit', 'manager', 'PATCH', 'pricelists/1', ['name' => 'PL'], []],
        ['pricelist.edit', 'manager', 'PUT', 'pricelists/1/prices', ['cells' => []], ['cost.view']], ['pricelist.edit', 'manager', 'PUT', 'pricelists/1/assignments', ['customer_ids' => []], []],
        ['pricelist.edit', 'manager', 'DELETE', 'pricelists/1', null, []],
        ['po.view', 'manager', 'GET', 'purchase-orders', null, []], ['po.view', 'manager', 'GET', 'purchase-orders/1', null, []],
        ['po.manage', 'manager', 'POST', 'quotes/1/purchase-order', null, []], ['po.manage', 'manager', 'PATCH', 'purchase-orders/1', ['expected_updated_at' => PB_STAMP], []],
        ['po.manage', 'manager', 'POST', 'purchase-orders/1/void', ['expected_updated_at' => PB_STAMP, 'reason' => 'x'], []], ['po.manage', 'manager', 'POST', 'purchase-orders/1/reviewed', ['expected_updated_at' => PB_STAMP], []],
        ['po.manage', 'manager', 'PATCH', 'purchase-orders/1/items/1', ['expected_updated_at' => PB_STAMP], []],
        ['dash.view', 'user', 'GET', 'dashboard', null, []],
        ['export.list', 'manager', 'GET', 'export/brands', null, []],
        ['data.transfer', 'admin', 'GET', 'export/company', null, []], ['data.transfer', 'admin', 'GET', 'export/files', null, []], ['data.transfer', 'admin', 'POST', 'import/preview', ['entity' => 'brands'], []],
        ['company.profile', 'admin', 'PATCH', 'settings', ['legal_name' => 'Alpha'], []], ['company.profile', 'admin', 'DELETE', 'settings/logo', [], []],
        ['company.manage', 'admin', 'POST', 'companies', ['name' => 'Delta Co'], []], ['company.manage', 'admin', 'PATCH', 'companies/1', ['name' => 'Alpha Renamed'], []],
    ];
}

const PB_ROLE_RANK = ['user' => 0, 'manager' => 1, 'admin' => 2];
const PB_LEGACY_TEXT = ['manager' => 'You do not have permission to change this.', 'admin' => 'Only an administrator can do that.'];

t('per box: the table lists all 26 codes, each with a gated route (quote.view and customer.view are the always-on pair)', function () {
    $seen = [];
    foreach (pbRoutes() as $row) { $seen[$row[0]] = true; }
    $seen['quote.view'] = true; $seen['customer.view'] = true; $seen['activity.view'] = true;      // tested by their own tests below
    T::eq(count(Guard::BOXES), 26, '26 permission codes');
    T::eq(array_values(array_diff(array_keys(Guard::BOXES), array_keys($seen))), [], 'every code is covered by this test file');
});

t('per box: an unticked box is 403 "Your access does not include this" on its route and nothing reaches the database', function () {
    foreach (pbRoutes() as [$code, $role, $method, $path, $body, $extra]) {
        $c = pbAs($role, pbAllBut($code));
        Env::clearLog();
        $r = $c->req($method, $path, $body);
        T::status($r, 403, "$role $method $path without $code");
        T::contains($r->error(), PB_MSG, "$method $path names the refusal");
        T::eq(pbData(), [], "$method $path without $code did not reach the database");
    }
});

t('per box: only the one box ticked (plus what the route also needs) passes the gate; the database and the role keep their say', function () {
    foreach (pbRoutes() as [$code, $role, $method, $path, $body, $extra]) {
        $c = pbAs($role, array_merge([$code], $extra));
        $r = $c->req($method, $path, $body);
        T::ok(!str_contains($r->raw, PB_MSG) && $r->status !== 401, "$role $method $path with only $code is not refused by the boxes (HTTP {$r->status} {$r->error()})");
    }
});

t('per box: hub_perms null = behaviour by role, unchanged: the role that is allowed passes, a lower role gets the old sentence', function () {
    foreach (pbRoutes() as [$code, $role, $method, $path, $body, $extra]) {
        $c = pbAs($role, null);
        $r = $c->req($method, $path, $body);
        T::ok(!str_contains($r->raw, PB_MSG), "null: $role $method $path is never refused by the boxes (HTTP {$r->status})");
        $min = Guard::BOXES[$code];
        if ($min === 'user' || in_array($code, ['quote.void', 'quote.decide'], true)) { continue; }      // status moves: who may is the database's call (below)
        $lower = $min === 'admin' ? 'manager' : 'user';
        $c = pbAs($lower, null);
        Env::clearLog();
        $r = $c->req($method, $path, $body);
        T::status($r, 403, "null: $lower $method $path");
        $needsCost = $code === 'cost.view' || in_array($code, ['price.edit'], true) || str_ends_with($path, '/prices');       // the cost check came first before, and still does
        T::eq($r->error(), $lower === 'user' && $needsCost ? 'You do not have access to cost prices.' : PB_LEGACY_TEXT[$min], "null: $lower $method $path keeps the old sentence");
        T::eq(pbData(), [], "null: $lower $method $path did not reach the database");
    }
});

t('per box: an empty list still opens quotes and customers (always on) and nothing else', function () {
    foreach (['user', 'manager', 'admin'] as $who) {
        $c = pbAs($who, []);
        T::status($c->get('quotes'), 200, "$who with no boxes lists quotes");
        T::status($c->get('customers'), 200, "$who with no boxes lists customers");
        T::status($c->get('quotes/1/notes'), 200, "$who reads notes");
        $me = $c->get('auth/me')->json();
        T::eq($me['perms'], ['quote.view', 'customer.view'], "$who: the profile carries exactly the two always-on boxes");
        T::eq($me['permissions'], ['view'], "$who: the nine UI codes drop to view");
        T::eq($me['per_box'], true, "$who: the profile says boxes are set");
    }
    $c = pbAs('admin', []);
    foreach ([['POST', 'quotes', ['quote' => Env::quoteBody()]], ['POST', 'customers', ['name' => 'N']], ['GET', 'dashboard', null], ['POST', 'brands', ['name' => 'B']]] as [$m, $p, $b]) {
        T::status($c->req($m, $p, $b), 403, "admin with no boxes: $m $p");
    }
});

t('per box: the activity log answers an empty list (as for a user today) when the box is not ticked', function () {
    $c = pbAs('manager', pbAllBut('activity.view'));
    Env::clearLog();
    T::eq($c->get('activity')->json(), ['rows' => [], 'total' => 0], 'empty answer');
    T::eq(array_values(array_filter(Env::dataLog(), static fn ($e) => $e['p'] === '/rest/v1/audit_log')), [], 'the log table was not read');
    $c = pbAs('manager', ['activity.view']);
    Env::clearLog();
    $c->get('activity');
    T::ok(count(array_filter(Env::dataLog(), static fn ($e) => $e['p'] === '/rest/v1/audit_log')) > 0, 'with the box the log is read');
});

t('per box: deactivating a customer needs customer.remove (a manager with the other boxes is refused)', function () {
    $c = pbAs('manager', pbAllBut('customer.remove'));
    $r = $c->patch('customers/2', ['is_active' => false, 'expected_updated_at' => PB_STAMP]);
    T::status($r, 403, 'deactivate without the box');
    $r = $c->patch('customers/2', ['name' => 'Renamed', 'expected_updated_at' => PB_STAMP]);
    T::ok($r->status !== 403, 'a rename is still fine');
});

t('per box: cost is scrubbed for a manager without cost.view, kept with it', function () {
    Env::cfg(['leak_rows' => true]);                 // a database that returns cost columns to everybody
    $costKeys = static fn (string $raw): array => array_values(array_filter(['unit_cost', 'markup_pct', 'rate_override', 'default_markup_pct'], static fn ($k) => str_contains($raw, '"' . $k . '"')));
    $with = pbAs('manager', null)->get('brands');
    T::ok($costKeys($with->raw) !== [], 'null: a manager sees what the database returned (as before)');
    $with = pbAs('manager', ['cost.view'])->get('brands');
    T::ok($costKeys($with->raw) !== [], 'cost.view ticked: cost keys stay');
    $without = pbAs('manager', pbAllBut('cost.view'))->get('brands');
    T::status($without, 200, 'brands still readable');
    T::eq($costKeys($without->raw), [], 'cost.view not ticked: every cost key is removed from the answer');
    $me = pbAs('manager', pbAllBut('cost.view'))->get('auth/me')->json();
    T::eq($me['can_see_cost'], false, 'the profile says no cost');
    T::ok(!in_array('view_cost', $me['permissions'], true), 'and the UI code view_cost is gone');
    Env::cfg(['leak_rows' => false, 'leak_cost' => true]);
    $d = pbAs('manager', null)->get('dashboard')->json();
    T::ok(array_key_exists('avg_markup_pct', $d), 'null: a manager sees the dashboard markup');
    $d = pbAs('manager', pbAllBut('cost.view'))->get('dashboard')->json();
    T::ok(!array_key_exists('avg_markup_pct', $d), 'cost.view not ticked: no markup figure on the dashboard');
    Env::cfg(['leak_cost' => false]);
});

t('per box: null leaves the profile exactly as it was (nine UI codes by role, 26 / 22 / 8 boxes)', function () {
    $want = ['admin' => ['view', 'quote', 'view_cost', 'edit_masters', 'delete_masters', 'manage_users', 'delete_company', 'edit_profile', 'sales_admin'],
             'manager' => ['view', 'quote', 'view_cost', 'edit_masters', 'sales_admin'], 'user' => ['view', 'quote']];
    $count = ['admin' => 26, 'manager' => 22, 'user' => 8];
    foreach ($want as $who => $codes) {
        $me = pbAs($who, null)->get('auth/me')->json();
        T::eq($me['permissions'], $codes, "$who: UI codes as before");
        T::eq($me['per_box'], false, "$who: per_box false");
        T::eq(count($me['perms']), $count[$who], "$who: boxes by role");
    }
    $me = pbAs('manager', null)->get('auth/me')->json();
    T::ok(in_array('master.delete', $me['perms'], true) && !in_array('delete_masters', $me['permissions'], true), 'a manager null: the server allows master.delete, the screen still hides it (as today)');
});

t('per box: the UI codes follow the ticks, and a malformed value is closed, not open', function () {
    $me = pbAs('admin', ['quote.edit', 'cost.view', 'bom.edit', 'company.profile'])->get('auth/me')->json();
    T::eq($me['permissions'], ['view', 'quote', 'view_cost', 'edit_masters', 'edit_profile'], 'quote, view_cost, edit_masters (bom), edit_profile');
    T::eq($me['perms'], ['quote.view', 'quote.edit', 'customer.view', 'cost.view', 'bom.edit', 'company.profile'], 'perms in catalogue order');
    $me = pbAs('admin', ['no.such.code', 'master.edit'])->get('auth/me')->json();
    T::eq($me['perms'], ['quote.view', 'customer.view', 'master.edit'], 'an unknown code gives nothing');
    foreach (['everything', ['a' => 1], 7] as $bad) {
        Env::setRow('profiles', ['user_id' => Env::UID['manager']], ['hub_perms' => $bad]);
        $c = new Client(Env::$apiBase); $c->login(Env::email('manager'), Env::PASSWORDS['manager']);
        T::status($c->get('prices'), 403, 'a hub_perms that is not a list closes the boxes: ' . json_encode($bad));
        T::status($c->get('quotes'), 200, 'quotes stay open');
    }
});

t('per box: the Hub contract case (role admin because of one tick, mask down to the tick)', function () {
    $c = pbAs('admin', ['quote.restore']);
    T::ok(!str_contains($c->post('quotes/1/restore', ['expected_updated_at' => PB_STAMP])->raw, PB_MSG), 'the ticked admin action passes');
    T::status($c->post('companies', ['name' => 'Delta']), 403, 'another admin action is refused');
    T::status($c->get('export/company'), 403, 'the full export too');
    T::status($c->get('users'), 403, 'an admin made by one tick cannot read the people list (needs company.manage)');
    T::contains($c->get('users')->error(), PB_MSG, 'with the box sentence');
    T::status($c->get('export/users'), 403, 'nor export the users list');
    T::status(pbAs('admin', ['company.manage'])->get('users'), 200, 'with company.manage the list opens');
    T::status(pbAs('admin', null)->get('users'), 200, 'null: admin reads the list, as before');
});

t('per box: status moves need their own box (send / decide / void) before the database is asked', function () {
    $st = static fn (string $s): array => ['expected_updated_at' => PB_STAMP, 'status' => $s, 'reason' => 'x'];
    $map = ['sent' => 'quote.send', 'won' => 'quote.decide', 'lost' => 'quote.decide', 'draft' => 'quote.decide', 'void' => 'quote.void'];
    foreach ($map as $status => $box) {
        foreach (['manager', 'admin'] as $who) {
            $c = pbAs($who, ['quote.edit']);
            Env::clearLog();
            $r = $c->post('quotes/1/status', $st($status));
            T::status($r, 403, "$who without $box cannot move to $status");
            T::eq(Env::writesReached(), [], "$who $status: nothing written");
            $c = pbAs($who, [$box]);
            $r = $c->post('quotes/1/status', $st($status));
            T::ok(!str_contains($r->raw, PB_MSG), "$who with $box reaches the database for $status (HTTP {$r->status})");
        }
        $other = array_values(array_diff(array_unique(array_values($map)), [$box]));
        $r = pbAs('manager', $other)->post('quotes/1/status', $st($status));
        T::contains($r->error(), PB_MSG, "the other two status boxes do not open $status");
    }
    $r = pbAs('user', null)->post('quotes/1/status', $st('won'));
    T::ok(!str_contains($r->raw, PB_MSG), 'null: a user moving to won is not stopped by the boxes: the database decides, as before (HTTP ' . $r->status . ')');
});

// ── a change made in the Hub reaches an OPEN session ────────────────────────────────────────────────────────────────────────

t('propagation: permission removed -> the next API call is denied, permission added -> the next call is allowed (no new sign-in)', function () {
    $base = Env::apiWith('perbox-live', ['PROFILE_REFRESH_SECONDS' => '0', 'ESTIMATOR_ACCESS_LOCAL' => '1']);
    $c = pbLogin('manager', ['cost.view', 'customer.view'], $base);
    T::status($c->get('prices'), 200, 'with cost.view: allowed');
    Env::setRow('profiles', ['user_id' => Env::UID['manager']], ['hub_perms' => ['customer.view']]);          // the Hub removes the box
    $r = $c->get('prices');
    T::status($r, 403, 'removed: the very next call is denied');
    T::contains($r->error(), PB_MSG, 'with the box sentence');
    T::eq($r->headers['x-access-changed'] ?? null, '1', 'the answer carries the access-changed signal');
    Env::setRow('profiles', ['user_id' => Env::UID['manager']], ['hub_perms' => ['customer.view', 'cost.view']]);   // the Hub gives it back
    $r = $c->get('prices');
    T::status($r, 200, 'added: the very next call is allowed');
    T::eq($r->headers['x-access-changed'] ?? null, '1', 'and the answer says the access changed (the page re-reads its permissions)');
    Env::setRow('profiles', ['user_id' => Env::UID['manager']], ['hub_perms' => null]);                    // the Hub removes the per-box setting: back to the role
    T::status($c->get('prices'), 200, 'null: by role again');
    Env::setRow('profiles', ['user_id' => Env::UID['manager']], ['hub_perms' => null, 'role' => 'user']);      // the Hub lowers the role
    T::status($c->get('prices'), 403, 'role lowered: the next call is denied');
    T::eq(($c->get('auth/me')->json())['role'], 'user', 'and the profile shows the new role');
});

t('propagation: access set to None (deactivated or no profile) -> the next call is 401, also on a route that needs no box', function () {
    $base = Env::apiWith('perbox-live', ['PROFILE_REFRESH_SECONDS' => '0', 'ESTIMATOR_ACCESS_LOCAL' => '1']);
    $c = pbLogin('manager', ['customer.view'], $base);
    T::status($c->get('customers'), 200, 'signed in');
    Env::setRow('profiles', ['user_id' => Env::UID['manager']], ['is_active' => false]);
    $r = $c->get('customers');
    T::status($r, 401, 'deactivated: 401 on the next call');
    T::status($c->get('customers'), 401, 'and the session is gone');
    Env::setRow('profiles', ['user_id' => Env::UID['manager']], ['is_active' => true, 'hub_perms' => null]);
    $c = pbLogin('manager', null, $base);
    T::status($c->get('customers'), 200, 'a fresh sign-in works again');
});

t('propagation: the default window is 2 seconds; auth/me re-reads at once', function () {
    T::eq(Config::profileRefreshSeconds(), 2, 'the default is 2 seconds (PROFILE_REFRESH_SECONDS)');
    $base = Env::apiWith('perbox-default', []);                       // no PROFILE_REFRESH_SECONDS: the production default
    $c = pbLogin('manager', null, $base);
    T::status($c->get('prices'), 200, 'allowed');
    Env::setRow('profiles', ['user_id' => Env::UID['manager']], ['hub_perms' => ['customer.view']]);
    $t0 = microtime(true);
    $r = null;
    while (microtime(true) - $t0 < 6) {                               // the person's next calls: denied as soon as the 2 s window has passed
        usleep(250000);
        $r = $c->get('prices');
        if ($r->status === 403) { break; }
    }
    $took = microtime(true) - $t0;
    T::status($r, 403, 'denied by the default server without a new sign-in');
    T::ok($took < 4.5, sprintf('after %.1f s (window 2 s)', $took));
    Env::setRow('profiles', ['user_id' => Env::UID['manager']], ['hub_perms' => null]);
    T::eq($c->get('auth/me')->json()['per_box'], false, 'auth/me re-reads at once');
});

t('auth/access: the page poll answers a few bytes when nothing changed, the new profile when something did, 401 when access is gone', function () {
    $base = Env::apiWith('perbox-live', ['PROFILE_REFRESH_SECONDS' => '0', 'ESTIMATOR_ACCESS_LOCAL' => '1']);
    $c = pbLogin('manager', ['cost.view'], $base);
    $me = $c->get('auth/me')->json();
    T::ok(is_string($me['access_v']) && strlen($me['access_v']) === 16, 'the profile carries access_v');
    $r = $c->get('auth/access?v=' . $me['access_v']);
    T::status($r, 200, 'poll');
    T::eq($r->json(), ['v' => $me['access_v'], 'changed' => false], 'unchanged: v and changed:false only');
    T::ok(strlen($r->raw) < 80, 'a few bytes: ' . strlen($r->raw));
    Env::setRow('profiles', ['user_id' => Env::UID['manager']], ['hub_perms' => ['customer.view']]);
    $r = $c->get('auth/access?v=' . $me['access_v']);
    $j = $r->json();
    T::eq($j['changed'], true, 'a Hub change: changed:true');
    T::ok($j['v'] !== $me['access_v'] && $j['profile']['perms'] === ['quote.view', 'customer.view'] && $j['profile']['access_v'] === $j['v'], 'with the new profile and a new version');
    T::eq($c->get('auth/access?v=' . $j['v'])->json()['changed'], false, 'the new version is quiet again');
    T::eq($c->get('auth/access')->json()['changed'], true, 'no v = full answer');
    T::status(Env::anon()->get('auth/access'), 401, 'signed out: 401');
    Env::setRow('profiles', ['user_id' => Env::UID['manager']], ['is_active' => false]);
    T::status($c->get('auth/access?v=' . $j['v']), 401, 'access removed: 401 on the poll');
    Env::setRow('profiles', ['user_id' => Env::UID['manager']], ['is_active' => true, 'hub_perms' => null]);
});

t('auth/access: the poll does not keep an idle session alive (passive), a normal call does', function () {
    $src = (string) file_get_contents(Env::$apiDir . '/index.php');
    T::contains($src, "Session::\$passive = Http::method() === 'GET' && Http::path() === 'auth/access'", 'index.php marks the poll passive before the session is read');
    $sess = (string) file_get_contents(Env::$apiDir . '/lib/Session.php');
    T::contains($sess, '!self::$passive', 'write() does not stamp the activity clock for it');
    T::contains($sess, 'self::$passive ||', 'and keepAlive() skips it');
});
