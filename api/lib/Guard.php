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
        'cost_expected_updated_at', 'margin', 'margin_pct', 'prices',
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

    /** May change shared masters, prices, pricelists and see invoices / POs (admin, manager). */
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
     * would otherwise load that company's data under its own name. GET
     * bootstrap and GET companies are sent without the header (they are how a
     * page learns its company); without it nothing changes.
     */
    public static function companyId(): int
    {
        $id = self::sessionCompanyId();
        $shown = Http::header('X-Estimator-Company');
        if ($shown !== null && $shown !== (string) $id) {
            throw new ConflictError('You switched company in another tab or window. Reload this page.');
        }
        return $id;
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
        $shown = Http::header('X-Estimator-Company');
        if ($shown !== null && $shown !== (string) $id) {
            throw new ConflictError('You switched company in another tab or window. Reload this page before saving.');
        }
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
