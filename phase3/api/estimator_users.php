<?php
declare(strict_types=1);

// DRAFT (Phase 3). Not deployed, not executed. Route file: public/api/lib/routes/estimator_users.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Users of Box Estimator (admin only) -- docs/phase3/DESIGN.md E2.
 *
 * A login = a Supabase Auth user (shared with MySolar 360) + a row in
 * estimator.profiles (role) + estimator.user_companies (which companies).
 * This file holds the ONLY service_role calls of the app besides sign-in
 * events and the throttle: the Auth admin API (create user, set password, find
 * an existing user by email). service_role never touches business data.
 *
 * Linking an existing MySolar 360 login: POST users with an email that already
 * exists in Auth answers 409 {code: "exists_in_auth"}; the admin confirms in
 * the UI and repeats the call with link_existing=true. The person keeps their
 * current password (shared with 360, open question Q3); nothing is set.
 */

return function (Router $r): void {

    $roles = ['admin', 'manager', 'user'];

    // service_role ignores RLS, so the caller is re-read with THEIR token first
    // (the session's role copy can be stale).
    $stillAdmin = static function (): void {
        Guard::requireAdmin();
        $me = Supabase::select('profiles', [
            'user_id' => 'eq.' . (string) (Session::requireUser()['user_id'] ?? ''),
            'select'  => 'role,is_active',
        ], Session::token())[0] ?? null;
        if ($me === null || ($me['is_active'] ?? false) !== true || ($me['role'] ?? '') !== 'admin') {
            throw new PermissionDenied('Only an administrator can do that.');
        }
    };

    $userOut = static function (array $p, array $companyIds): array {
        return [
            'id'        => (string) $p['user_id'],
            'email'     => (string) ($p['email'] ?? ''),
            'full_name' => (string) ($p['full_name'] ?? ''),
            'role'      => (string) $p['role'],
            'is_active' => ($p['is_active'] ?? false) === true,
            'companies' => array_values(array_map('intval', $companyIds)),
            'created_at' => $p['created_at'] ?? null,
        ];
    };

    $uuid = static function (mixed $v): string {
        if (!is_string($v) || preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\z/', $v) !== 1) {
            throw new InvalidArgumentException('User id is not valid');
        }
        return $v;
    };

    // ── GET users ─ admin ────────────────────────────────────────────────────
    $r->get('users', function (array $params) use ($userOut): void {
        Guard::requireAdmin();
        $rows = Supabase::selectMany([
            'profiles' => ['profiles', ['select' => 'user_id,email,full_name,role,is_active,created_at', 'order' => 'created_at.asc']],
            'members'  => ['user_companies', ['select' => 'user_id,company_id']],
        ], Session::token());
        $byUser = [];
        foreach ($rows['members'] as $m) {
            $byUser[(string) $m['user_id']][] = (int) $m['company_id'];
        }
        Http::json(array_map(fn (array $p) => $userOut($p, $byUser[(string) $p['user_id']] ?? []), $rows['profiles']));
    });

    // ── POST users ─ admin. audit: db (profiles, user_companies triggers) + api 'create_user' ──
    $r->post('users', function (array $params) use ($stillAdmin, $userOut, $roles): void {
        $stillAdmin();
        $body = Http::body();
        V::only($body, ['email', 'full_name', 'role', 'password', 'companies', 'link_existing']);

        $address = strtolower(trim((string) ($body['email'] ?? '')));
        if (filter_var($address, FILTER_VALIDATE_EMAIL) === false) {
            throw new InvalidArgumentException('Enter a valid email address');
        }
        $name = V::name($body['full_name'] ?? '', 'Name', 120, false);
        $role = V::enum($body['role'] ?? 'user', $roles, 'Role');
        $companies = V::ids($body['companies'] ?? [], 'Companies', 50);
        $link = ($body['link_existing'] ?? false) === true;

        // 1. Is there already an Auth user with this email (a MySolar 360 login)?
        $existingId = null;
        for ($page = 1; $page <= 20 && $existingId === null; $page++) {
            $res = Supabase::serviceRequest('GET', '/auth/v1/admin/users?page=' . $page . '&per_page=100');
            $list = is_array($res['body']['users'] ?? null) ? $res['body']['users'] : [];
            foreach ($list as $u) {
                if (strtolower((string) ($u['email'] ?? '')) === $address) {
                    $existingId = (string) $u['id'];
                    break;
                }
            }
            if (count($list) < 100) {
                break;
            }
        }

        if ($existingId !== null) {
            if (!$link) {
                // The UI shows: "<email> already has a MySolar login. Give them Box Estimator access with the same password?"
                Http::json(['error' => 'That email already has a login (for example in MySolar 360).', 'code' => 'exists_in_auth'], 409);
            }
            $userId = $existingId;
        } else {
            $password = $body['password'] ?? null;
            if (!is_string($password) || mb_strlen($password) < 8) {
                throw new InvalidArgumentException('Give the new login a password of at least 8 characters');
            }
            $res = Supabase::serviceRequest('POST', '/auth/v1/admin/users', [
                'email' => $address, 'password' => $password, 'email_confirm' => true,
            ]);
            if ($res['status'] >= 400 || !isset($res['body']['id'])) {
                throw new InvalidArgumentException('The login could not be created. Check the email and the password.');
            }
            $userId = (string) $res['body']['id'];
        }

        // 2. The profile and memberships, written with the ADMIN'S token (RLS: is_admin()).
        try {
            Supabase::insert('profiles', [[
                'user_id' => $userId, 'email' => $address, 'full_name' => $name, 'role' => $role,
                'created_by' => Session::requireUser()['user_id'],
            ]], Session::token(), 'user_id');
        } catch (ConflictError) {
            throw new ConflictError('That person already has Box Estimator access.');
        }
        Supabase::rpc('set_user_companies', ['p_user' => $userId, 'p_ids' => $companies], Session::token());

        Audit::record('create_user', 'profiles', $userId, ['email' => $address, 'role' => $role, 'linked' => $existingId !== null]);
        Http::json($userOut(['user_id' => $userId, 'email' => $address, 'full_name' => $name, 'role' => $role, 'is_active' => true], $companies), 201);
    });

    // ── PATCH users/{id} ─ admin. audit: db ──────────────────────────────────
    $r->patch('users/{id}', function (array $params) use ($stillAdmin, $uuid, $roles): void {
        $stillAdmin();
        $id = $uuid($params['id'] ?? null);
        $body = Http::body();
        V::only($body, ['full_name', 'role', 'is_active', 'companies']);
        if ($body === []) {
            throw new InvalidArgumentException('Nothing to update');
        }
        $self = $id === (string) Session::requireUser()['user_id'];

        $set = [];
        if (array_key_exists('full_name', $body)) { $set['full_name'] = V::name($body['full_name'], 'Name', 120, false); }
        if (array_key_exists('role', $body))      { $set['role'] = V::enum($body['role'], $roles, 'Role'); }
        if (array_key_exists('is_active', $body)) { $set['is_active'] = V::bool($body['is_active'], 'Active'); }
        if ($self && (($set['role'] ?? 'admin') !== 'admin' || ($set['is_active'] ?? true) !== true)) {
            throw new InvalidArgumentException('You cannot remove your own administrator access.');
        }
        if ($set !== []) {
            try {
                $saved = Supabase::update('profiles', ['user_id' => 'eq.' . $id], $set, Session::token());
            } catch (RuntimeException $e) {
                if (str_contains($e->getMessage(), 'ESTIMATOR_LAST_ADMIN')) {
                    throw new ConflictError('At least one active administrator must remain.');
                }
                throw $e;
            }
            if ($saved === []) {
                Http::fail(404, 'No such user');
            }
        }
        if (array_key_exists('companies', $body)) {
            Supabase::rpc('set_user_companies', ['p_user' => $id, 'p_ids' => V::ids($body['companies'], 'Companies', 50)], Session::token());
        }
        Audit::record('update_user', 'profiles', $id, array_intersect_key($body, array_flip(['role', 'is_active', 'companies'])));
        Http::json(['ok' => true]);
    });

    // ── POST users/{id}/reset-password ─ admin. audit: api. Resets the SHARED (360) password too. ──
    $r->post('users/{id}/reset-password', function (array $params) use ($stillAdmin, $uuid): void {
        $stillAdmin();
        $id = $uuid($params['id'] ?? null);
        $body = Http::body();
        V::only($body, ['password']);
        $password = $body['password'] ?? null;
        if (!is_string($password) || mb_strlen($password) < 8) {
            throw new InvalidArgumentException('The new password must be at least 8 characters');
        }
        $known = Supabase::select('profiles', ['user_id' => 'eq.' . $id, 'select' => 'user_id'], Session::token());
        if ($known === []) {
            Http::fail(404, 'No such user');
        }
        $res = Supabase::serviceRequest('PUT', '/auth/v1/admin/users/' . $id, ['password' => $password]);
        if ($res['status'] >= 400) {
            throw new InvalidArgumentException('The password was rejected.');
        }
        Audit::record('reset_password', 'profiles', $id);   // never the password itself
        Http::json(['ok' => true]);
    });
};
