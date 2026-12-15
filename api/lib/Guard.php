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

    /** May change shared masters, prices, pricelists and see POs (admin, manager). */
    public static function canManage(): bool
    {
        return in_array(self::role(), [self::ADMIN, self::MANAGER], true);
    }

    /** May see cost price, markup and margin (admin, manager): E7. */
    public static function canSeeCost(): bool
    {
        return in_array(self::role(), [self::ADMIN, self::MANAGER], true);
    }

    public static function requireAdmin(): void
    {
        if (!self::isAdmin()) {
            throw new PermissionDenied('Only an administrator can do that.');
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
        if (!self::canSeeCost()) {
            throw new PermissionDenied('You do not have access to cost prices.');
        }
    }

    /**
     * Removes every cost-side key from an answer when the signed-in role may not
     * see cost. A no-op for admin/manager and for answers sent to nobody.
     */
    public static function scrub(mixed $data): mixed
    {
        $user = Session::user();
        if ($user === null || in_array((string) ($user['role'] ?? ''), [self::ADMIN, self::MANAGER], true)) {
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
        $list = match ($role) {
            self::ADMIN   => ['view', 'quote', 'view_cost', 'edit_masters', 'delete_masters', 'manage_users', 'delete_company', 'edit_profile', 'sales_admin'],
            self::MANAGER => ['view', 'quote', 'view_cost', 'edit_masters', 'sales_admin'],
            default       => ['view', 'quote'],
        };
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
            'can_see_cost'      => $role !== self::USER,
            'must_change_password' => ($user['must_change_password'] ?? false) === true,      // set by an admin who gave a temporary password; the password routes (P3C) clear it
            'permissions'       => self::permissions(),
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
