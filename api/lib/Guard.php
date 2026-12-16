<?php
declare(strict_types=1);

// Defence in depth: .htaccess is not honoured by every server (nginx, or
// Apache with AllowOverride off). Reaching this file directly by URL yields
// a 404 rather than anything useful.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Role checks -- the first line of defence (fork of MySolar 360's Guard).
 *
 * The database's Row Level Security policies are the second and are the real
 * authority. These checks exist so the application fails early with a clear
 * message, and so a missed policy is not the only thing standing in the way.
 *
 * Every handler must call one of these before touching data (rule B5).
 * Roles: admin / manager / user. A role this code does not know is treated as
 * `user` (least privilege).
 */
final class Guard
{
    public const ADMIN   = 'admin';
    public const MANAGER = 'manager';
    public const USER    = 'user';

    /**
     * Keys that carry cost-side numbers. A role without cost never receives
     * them: the database does not return them, and Http::json() removes any
     * that still turn up (scrub()). `prices` is the cost matrix; a user gets
     * `sell_prices` instead.
     */
    private const COST_KEYS = [
        'cost', 'costs', 'cost_total', 'unit_cost', 'unit_cost_override', 'rate_override', 'rate_source',
        'markup_pct', 'markup_applied', 'default_markup_pct', 'avg_markup_pct', 'cost_updated_at',
        'cost_expected_updated_at', 'margin', 'margin_pct', 'prices', 'fixed_rate', 'old_cost', 'new_cost',
    ];

    /**
     * The 26 permission boxes the Hub can tick per person (docs/PER_BOX_ACCESS.md) and the lowest role whose
     * SERVER-SIDE gate lets that role do it TODAY. This is the "role default": with no per-box setting
     * (hub_perms is null) a code is allowed exactly when the role is at least this one, which is what the
     * route gates did before boxes existed. Two entries are looser than the Hub's catalogue on purpose, so that
     * nothing changes for a person without boxes: dash.view (the route answers every member, a user just gets
     * no markup figure) and master.delete (the server allows a manager; only the screen is admin-only).
     * quote.void is `user` because the database lets a user void an own draft; the database still decides who.
     */
    public const BOXES = [
        'quote.view' => self::USER, 'quote.edit' => self::USER, 'quote.send' => self::USER, 'quote.decide' => self::MANAGER,
        'quote.void' => self::USER, 'quote.restore' => self::ADMIN, 'quote.reprice' => self::MANAGER, 'quote.note' => self::USER,
        'customer.view' => self::USER, 'customer.edit' => self::USER, 'customer.remove' => self::MANAGER,
        'cost.view' => self::MANAGER,
        'price.edit' => self::MANAGER, 'master.edit' => self::MANAGER, 'master.delete' => self::MANAGER, 'bom.edit' => self::MANAGER,
        'kit.edit' => self::MANAGER, 'pricelist.edit' => self::MANAGER,
        'po.view' => self::MANAGER, 'po.manage' => self::MANAGER,
        'dash.view' => self::USER, 'activity.view' => self::MANAGER, 'export.list' => self::MANAGER,
        'company.profile' => self::ADMIN, 'company.manage' => self::ADMIN, 'data.transfer' => self::ADMIN,
    ];

    /** Never taken away by a per-box setting, so a person can always open the app and see quotes and customers. */
    private const ALWAYS_ON = ['quote.view', 'customer.view'];

    private const RANK = [self::USER => 0, self::MANAGER => 1, self::ADMIN => 2];

    public static function role(): string
    {
        $user = Session::requireUser();
        $role = (string) ($user['role'] ?? self::USER);
        return in_array($role, [self::ADMIN, self::MANAGER], true) ? $role : self::USER;
    }

    public static function signedIn(): array
    {
        return Session::requireUser();
    }

    public static function isAdmin(): bool
    {
        return self::role() === self::ADMIN;
    }

    /**
     * The codes ticked for this person in the Hub, or null when nothing is set per box (behave by role). A value
     * that is set but is not a list of strings counts as an EMPTY list (closed), never as "no setting".
     *
     * @return array<int,string>|null
     */
    public static function hubPerms(): ?array
    {
        $user = Session::requireUser();
        if (!array_key_exists('hub_perms', $user) || $user['hub_perms'] === null) {
            return null;
        }
        $list = $user['hub_perms'];
        if (!is_array($list) || !array_is_list($list)) {
            return [];
        }
        return array_values(array_unique(array_filter($list, 'is_string')));
    }

    /** True when this person has boxes set in the Hub (per-box mode). */
    public static function perBox(): bool
    {
        return self::hubPerms() !== null;
    }

    /** The role part: is the role high enough for this box? (An unknown code is refused.) */
    public static function roleAllows(string $code): bool
    {
        $min = self::BOXES[$code] ?? null;
        return $min !== null && self::RANK[self::role()] >= self::RANK[$min];
    }

    /** The tick part: not set per box = ticked; else the code must be in the list (quote.view and customer.view always are). */
    public static function ticked(string $code): bool
    {
        if (!isset(self::BOXES[$code])) {
            return false;
        }
        $list = self::hubPerms();
        return $list === null || in_array($code, self::ALWAYS_ON, true) || in_array($code, $list, true);
    }

    /** May this person do $code? Role AND tick: the boxes can only narrow what the role (and the database) allow. */
    public static function can(string $code): bool
    {
        return self::roleAllows($code) && self::ticked($code);
    }

    /** Refuses with the usual 403 when the person may not do $code. */
    public static function need(string $code): void
    {
        if (self::can($code)) {
            return;
        }
        if (self::roleAllows($code)) {
            throw new PermissionDenied('Your access does not include this. Ask an administrator.');
        }
        $min = self::BOXES[$code] ?? self::ADMIN;
        throw new PermissionDenied(match (true) {
            $code === 'cost.view'  => 'You do not have access to cost prices.',
            $min === self::ADMIN   => 'Only an administrator can do that.',
            $min === self::MANAGER => 'You do not have permission to change this.',
            default                => 'You do not have permission to do that.',
        });
    }

    /**
     * A short fingerprint of everything the page shows by role and boxes. The page sends it back with every poll (GET auth/access?v=);
     * an equal value answers a few bytes, a different one carries the new profile. Same inputs = same value in every request.
     */
    public static function accessVersion(): string
    {
        return substr(sha1((string) json_encode([self::role(), self::canSeeCost(), self::hubPerms(), self::boxes(), self::permissions()])), 0, 16);
    }

    /** Every box this person has, in catalogue order: what the browser receives as `perms`. @return array<int,string> */
    public static function boxes(): array
    {
        return array_values(array_filter(array_keys(self::BOXES), static fn (string $c): bool => self::can($c)));
    }

    /** May manage = may do the manager-level things (kept for the callers that mean the role itself). */
    public static function canManage(): bool
    {
        return in_array(self::role(), [self::ADMIN, self::MANAGER], true);
    }

    /** May see cost price, markup and margin: the cost.view box (E7). */
    public static function canSeeCost(): bool
    {
        return self::can('cost.view');
    }

    /**
     * Admin-only routes that are not one of the 26 boxes (the people list, the Hub-closed Users writes, the users export).
     * With boxes set (hub_perms not null) the company.manage box is needed on top of the admin role, so an admin made by
     * ONE tick elsewhere cannot read the people list. With no boxes nothing changes.
     */
    public static function requireAdmin(): void
    {
        if (!self::isAdmin()) {
            throw new PermissionDenied('Only an administrator can do that.');
        }
        if (self::perBox() && !self::ticked('company.manage')) {
            throw new PermissionDenied('Your access does not include this. Ask an administrator.');
        }
    }

    public static function requireManage(): void
    {
        if (!self::canManage()) {
            throw new PermissionDenied('You do not have permission to change this.');
        }
    }

    public static function requireCost(): void
    {
        self::need('cost.view');
    }

    /**
     * Removes every cost-side key from an answer when the signed-in role may not
     * see cost. A no-op for admin/manager and for answers sent to nobody.
     */
    public static function scrub(mixed $data): mixed
    {
        if (Session::user() === null || self::canSeeCost()) {
            return $data;
        }
        return self::stripCost($data, 0);
    }

    private static function stripCost(mixed $value, int $depth): mixed
    {
        if (!is_array($value) || $depth > 24) {
            return $value;
        }
        $out = [];
        foreach ($value as $k => $v) {
            if (is_string($k) && in_array($k, self::COST_KEYS, true)) {
                continue;
            }
            $out[$k] = self::stripCost($v, $depth + 1);
        }
        return $out;
    }

    /**
     * The action names the browser's _userCan() asks about, decided here from the role and the state of the
     * active company; the browser takes this list as it is (it fails closed). An archived company is read-only,
     * so the write actions drop out of the list.
     *
     * @return array<int,string>
     */
    public static function permissions(): array
    {
        $role = self::role();
        if (!self::perBox()) {
            $list = match ($role) {      // exactly what it was before boxes existed
                self::ADMIN   => ['view', 'quote', 'view_cost', 'edit_masters', 'delete_masters', 'manage_users', 'delete_company', 'edit_profile', 'sales_admin'],
                self::MANAGER => ['view', 'quote', 'view_cost', 'edit_masters', 'sales_admin'],
                default       => ['view', 'quote'],
            };
        } else {
            $isAdmin = $role === self::ADMIN;
            $list = ['view'];
            foreach ([
                'quote'          => self::can('quote.edit'),
                'view_cost'      => self::can('cost.view'),
                'edit_masters'   => self::can('master.edit') || self::can('bom.edit') || self::can('kit.edit') || self::can('price.edit') || self::can('pricelist.edit'),
                'delete_masters' => $isAdmin && self::can('master.delete'),
                'manage_users'   => $isAdmin && self::can('company.manage'),
                'delete_company' => self::can('company.manage'),
                'edit_profile'   => self::can('company.profile'),
                'sales_admin'    => self::can('quote.decide') || self::can('po.view'),
            ] as $name => $on) {
                if ($on) { $list[] = $name; }
            }
        }
        $user = Session::requireUser();
        $active = is_int($user['company_id'] ?? null) ? self::membership((int) $user['company_id']) : null;
        if ($active !== null && ($active['is_active'] ?? false) !== true) {
            $list = array_values(array_diff($list, ['quote', 'edit_masters', 'delete_masters', 'edit_profile', 'sales_admin']));
        }
        return $list;
    }

    /**
     * What the browser may know about its login (sign-in, auth/me, bootstrap): never a token, never anybody
     * else's role. `permissions` and `active_company_id` come from the session as it is NOW.
     *
     * @return array<string,mixed>
     */
    public static function profileOut(): array
    {
        $user = Session::requireUser();
        $role = self::role();
        return [
            'id'                => (string) ($user['user_id'] ?? ''),
            'email'             => (string) ($user['email'] ?? ''),
            'full_name'         => (string) ($user['full_name'] ?? ''),
            'name'              => (string) (($user['full_name'] ?? '') !== '' ? $user['full_name'] : ($user['email'] ?? '')),
            'role'              => $role,
            'can_see_cost'      => self::canSeeCost(),
            'must_change_password' => ($user['must_change_password'] ?? false) === true,      // set by an admin who gave a temporary password; the password routes (P3C) clear it
            'permissions'       => self::permissions(),
            'perms'             => self::boxes(),               // the per-box codes this person has (docs/PER_BOX_ACCESS.md); the server is the authority, the browser only hides
            'per_box'           => self::perBox(),
            'access_v'          => self::accessVersion(),         // the page's poll (GET auth/access) compares against it
            'access_managed_in_hub' => !Config::accessLocal(),      // true (default): the Users screen is read-only, people are managed in MySolar Hub
            'active_company_id' => is_int($user['company_id'] ?? null) ? $user['company_id'] : null,
            'csrf_token'        => Session::csrfToken(),
        ];
    }

    /**
     * The company list in the shape every route answers: {active, companies:[{id,name,is_active,archived,role}], can_manage}.
     *
     * @return array<string,mixed>
     */
    public static function companiesOut(): array
    {
        $user = Session::requireUser();
        $role = self::role();
        return [
            'active'     => is_int($user['company_id'] ?? null) ? $user['company_id'] : null,
            'companies'  => array_map(static fn (array $c): array => $c + ['archived' => ($c['is_active'] ?? false) !== true, 'role' => $role], self::companies()),
            'can_manage' => $role === self::ADMIN,
        ];
    }

    // ── Companies ──────────────────────────────────────────────────────────
    //
    // The session carries the companies this login may open (read at sign-in
    // and refreshed by GET bootstrap, GET auth/me and GET companies) and the
    // ACTIVE one, which every read and write is scoped to. The browser NEVER
    // sends a company id: these are the first layer; the second is Row Level
    // Security, which checks the live membership on every query.

    /** @return array<int,array{id:int,name:string,is_active:bool}> */
    public static function companies(): array
    {
        $user = Session::requireUser();
        $list = $user['companies'] ?? [];
        return is_array($list) ? array_values($list) : [];
    }

    /** @return array{id:int,name:string,is_active:bool}|null */
    private static function membership(int $companyId): ?array
    {
        foreach (self::companies() as $company) {
            if ((int) ($company['id'] ?? 0) === $companyId) {
                return $company;
            }
        }
        return null;
    }

    /**
     * The active company, which must be one this login belongs to.
     *
     * A read is checked against X-Estimator-Company as a write is
     * (requireWritableCompany): a tab showing another company than the session's
     * would otherwise load that company's data under its own name. The header is
     * REQUIRED here; GET bootstrap and GET companies do not use this method (they
     * are how a page learns its company).
     */
    public static function companyId(): int
    {
        $id = self::sessionCompanyId();
        self::checkShown($id, 'Reload this page.');
        return $id;
    }

    /**
     * The active company for a picture the page shows with <img>: a browser sends no X-Estimator-Company there.
     * A header that IS sent must still name the session's company.
     */
    public static function imageCompanyId(): int
    {
        $id = self::sessionCompanyId();
        if ((string) Http::header('X-Estimator-Company') !== '') {
            self::checkShown($id, 'Reload this page.');
        }
        return $id;
    }

    /**
     * Every call that works inside a company must name the company the page is showing. Missing = 400 (a client
     * bug), different from the session's = 409 (another tab switched). It never chooses the company.
     */
    private static function checkShown(int $id, string $advice): void
    {
        $shown = Http::header('X-Estimator-Company');
        if ($shown === null || $shown === '') {
            throw new InvalidArgumentException('The page did not say which company it is showing (header X-Estimator-Company). Reload the page.');
        }
        if ($shown !== (string) $id) {
            throw new ConflictError('You switched company in another tab or window. ' . $advice, 'company_changed');
        }
    }

    private static function sessionCompanyId(): int
    {
        $user = Session::requireUser();
        $id   = $user['company_id'] ?? null;
        if (!is_int($id) || self::membership($id) === null) {
            throw new PermissionDenied('You have not been given access to any company yet. Ask an administrator.');
        }
        return $id;
    }

    /**
     * The active company, for a write: it must not be archived (archived =
     * read-only), and the tab must be showing it (the header can only STOP a
     * write, never choose the company).
     */
    public static function requireWritableCompany(): int
    {
        $id = self::sessionCompanyId();
        self::checkShown($id, 'Reload this page before saving.');
        if ((self::membership($id)['is_active'] ?? false) !== true) {
            throw new PermissionDenied('This company is archived. It can be viewed but not changed.');
        }
        return $id;
    }

    /** Create, rename and archive companies, and decide who opens which. */
    public static function requireCompanyAdmin(): void
    {
        self::requireAdmin();
    }
}
