<?php
declare(strict_types=1);

// Route file: api/routes/users.php
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Users of Box Estimator (admin only) -- DESIGN E2.
 *
 * A login = a Supabase Auth user (shared with MySolar 360) + a row in
 * estimator.profiles (role) + estimator.user_companies (which companies).
 * This file holds the ONLY service_role calls of the app besides sign-in events
 * and the throttle: the Auth admin API (create user, set password, find an
 * existing user by email). service_role never touches business data.
 *
 * Linking an existing MySolar 360 login: POST users with an email that already
 * exists in Auth answers 409 {code: "exists_in_auth"}; the admin confirms in the
 * UI and repeats the call with link_existing=true. The person keeps their
 * current password (shared with 360, open question Q3); nothing is set.
 */

return function (Router $r): void {

    $roles = ['admin', 'manager', 'user'];

    // service_role ignores RLS, so the caller is re-read with THEIR token first
    // (the session's role copy can be stale: a lowered role must not reach the Auth admin API).
    $stillAdmin = static function (): void {
        // Access is managed only in MySolar Hub unless ESTIMATOR_ACCESS_LOCAL=1 (break-glass). Checked first: nothing is read or written.
        if (!Config::accessLocal()) {
            throw new PermissionDenied('Access is managed in MySolar Hub');
        }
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
            'id'         => (string) $p['user_id'],
            'email'      => (string) ($p['email'] ?? ''),
            'full_name'  => (string) ($p['full_name'] ?? ''),
            'role'       => (string) $p['role'],
            'is_active'  => ($p['is_active'] ?? false) === true,
            'must_change_password' => ($p['must_change_password'] ?? false) === true,
            'companies'  => array_values(array_map('intval', $companyIds)),
            'created_at' => $p['created_at'] ?? null,
        ];
    };

    // ── GET users ─ admin ────────────────────────────────────────────────────
    $r->get('users', function (array $params) use ($userOut): void {
        Guard::requireAdmin();
        $rows = Supabase::selectManyAll([
            'profiles' => ['profiles', ['select' => 'user_id,email,full_name,role,is_active,must_change_password,created_at', 'order' => 'created_at.asc,user_id.asc']],
            'members'  => ['user_companies', ['select' => 'user_id,company_id', 'order' => 'user_id.asc,company_id.asc']],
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

        $address   = V::in('email', fn () => V::email($body['email'] ?? null));
        $name      = V::in('full_name', fn () => V::name($body['full_name'] ?? '', 'Name', 120, false));
        $role      = V::in('role', fn () => V::enum($body['role'] ?? 'user', $roles, 'Role'));
        $companies = V::in('companies', fn () => V::ids($body['companies'] ?? [], 'Companies', 50));
        if ($companies === [] && $role !== 'admin') {
            throw new FieldError('Choose at least one company.', ['companies' => 'Choose at least one company.']);      // an admin opens every company anyway
        }
        $link      = array_key_exists('link_existing', $body) ? V::bool($body['link_existing'], 'link_existing') : false;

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

        $created = false;
        if ($existingId !== null) {
            if (!$link) {
                // The UI asks: "<email> already has a MySolar login. Give them Box Estimator access with the same password?"
                throw new ConflictError('That email already has a login (for example in MySolar 360). Give it Box Estimator access with the existing password?', 'exists_in_auth');
            }
            $userId = V::uuid($existingId);
        } else {
            $password = V::in('password', fn () => V::password($body['password'] ?? null, 'The new login\'s password'));
            $res = Supabase::serviceRequest('POST', '/auth/v1/admin/users', [
                'email' => $address, 'password' => $password, 'email_confirm' => true,
            ]);
            if ($res['status'] >= 400 || !isset($res['body']['id'])) {
                throw new InvalidArgumentException('The login could not be created. Check the email and the password.');
            }
            $userId = V::uuid((string) $res['body']['id']);
            $created = true;
        }

        // 2. The profile and memberships, written with the ADMIN'S token (RLS: is_admin()).
        try {
            Supabase::insert('profiles', [[
                'user_id' => $userId, 'email' => $address, 'full_name' => $name, 'role' => $role,
                'created_by' => Session::requireUser()['user_id'],
            ]], Session::token(), 'user_id');
            Supabase::rpc('set_user_companies', ['p_user' => $userId, 'p_ids' => $companies], Session::token());
            if ($created) {
                // The admin typed a temporary password and will tell the person: it must be replaced at the first sign-in.
                // (A linked MySolar 360 login keeps its own password, so nothing is forced on it.)
                Supabase::rpc('set_must_change_password', ['p_user_id' => $userId, 'p_value' => true], Session::token());
            }
        } catch (Throwable $e) {
            if ($created) {
                // do not leave a login nobody can use behind
                Supabase::serviceRequest('DELETE', '/auth/v1/admin/users/' . $userId);
            }
            if ($e instanceof ConflictError) {
                throw new ConflictError('That person already has Box Estimator access.', 'exists');
            }
            throw $e;
        }

        Audit::record('create_user', 'profiles', $userId, ['email' => $address, 'role' => $role, 'linked' => !$created]);
        Http::json($userOut(['user_id' => $userId, 'email' => $address, 'full_name' => $name, 'role' => $role, 'is_active' => true, 'must_change_password' => $created], $companies), 201);
    });

    // ── PATCH users/{id} ─ admin. audit: db + api ────────────────────────────
    $r->patch('users/{id}', function (array $params) use ($stillAdmin, $roles): void {
        $stillAdmin();
        $id = V::uuid($params['id'] ?? null);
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
        $companies = array_key_exists('companies', $body) ? V::ids($body['companies'], 'Companies', 50) : null;
        if ($self && (($set['role'] ?? 'admin') !== 'admin' || ($set['is_active'] ?? true) !== true)) {
            throw new InvalidArgumentException('You cannot remove your own administrator access.');
        }
        if ($set !== []) {
            try {
                $saved = Supabase::update('profiles', ['user_id' => 'eq.' . $id], $set, Session::token(), 'user_id');
            } catch (DatabaseError $e) {
                if (str_contains($e->dbMessage, 'ESTIMATOR_LAST_ADMIN')) {
                    throw new ConflictError('At least one active administrator must remain.', 'last_admin');
                }
                throw $e;
            }
            if ($saved === []) {
                Http::fail(404, 'No such user');
            }
        }
        if ($companies !== null) {
            Supabase::rpc('set_user_companies', ['p_user' => $id, 'p_ids' => $companies], Session::token());
        }
        Audit::record('update_user', 'profiles', $id, array_intersect_key($body, array_flip(['role', 'is_active', 'companies'])));
        Http::json(['ok' => true]);
    });

    // ── POST users/{id}/reset-password ─ admin. audit: api. Resets the SHARED (360) password too. ──
    $r->post('users/{id}/reset-password', function (array $params) use ($stillAdmin): void {
        $stillAdmin();
        $id = V::uuid($params['id'] ?? null);
        $body = Http::body();
        V::only($body, ['password']);
        $password = V::password($body['password'] ?? null, 'The new password');
        $known = Supabase::select('profiles', ['user_id' => 'eq.' . $id, 'select' => 'user_id'], Session::token());
        if ($known === []) {
            Http::fail(404, 'No such user');
        }
        $res = Supabase::serviceRequest('PUT', '/auth/v1/admin/users/' . $id, ['password' => $password]);
        if ($res['status'] >= 400) {
            throw new InvalidArgumentException('The password was rejected.');
        }
        // The admin knows the new password, so the person must replace it at the next sign-in. Not for the admin's own reset.
        // An open session of that person keeps working until its idle/absolute limit or its next auth/me (documented: PHP cannot list their sessions).
        if ($id !== (string) Session::requireUser()['user_id']) {
            Supabase::rpc('set_must_change_password', ['p_user_id' => $id, 'p_value' => true], Session::token());
        }
        Audit::record('reset_password', 'profiles', $id);   // never the password itself
        Http::json(['ok' => true]);
    });
};
