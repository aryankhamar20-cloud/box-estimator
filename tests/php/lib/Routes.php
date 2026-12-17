<?php
declare(strict_types=1);

/**
 * The route table the tests check the API against: every route of docs/phase3/API_CONTRACT.md with the
 * role it needs. Keep in step with the contract; access_test.php fails when the router and this table differ.
 *
 * role:  none = sign-in itself, any = any active member, mgr = admin or manager, adm = admin
 * scope: needs an active company in the session (so a login with no company gets 403)
 * body:  reads a JSON body through V::only (unknown keys must be refused)
 * write: changes data (a refused call must not reach the database)
 */
final class Routes
{
    /** @return array<int,array{0:string,1:string,2:string,3:bool,4:bool,5:bool}> [method, path, role, scope, body, write] */
    public static function all(): array
    {
        $r = [
            ['POST', 'auth/login', 'none', false, true, false], ['POST', 'auth/forgot', 'none', false, true, false], ['POST', 'auth/reset', 'none', false, true, false], ['POST', 'auth/logout', 'any', false, false, false], ['GET', 'auth/me', 'any', false, false, false],
            ['POST', 'auth/change-password', 'any', false, true, true],
            ['GET', 'users', 'adm', false, false, false], ['POST', 'users', 'adm', false, true, true], ['PATCH', 'users/{uuid}', 'adm', false, true, true],
            ['POST', 'users/{uuid}/reset-password', 'adm', false, true, true],
            ['GET', 'companies', 'any', false, false, false], ['POST', 'companies/switch', 'any', false, true, false], ['POST', 'companies', 'adm', false, true, true],
            ['PATCH', 'companies/{id}', 'adm', false, true, true],
            ['GET', 'bootstrap', 'any', false, false, false], ['GET', 'auth/access', 'any', false, false, false],
            ['GET', 'settings', 'any', true, false, false], ['PATCH', 'settings', 'adm', true, true, true], ['GET', 'settings/logo', 'any', true, false, false],
            ['POST', 'settings/logo', 'adm', true, false, true], ['DELETE', 'settings/logo', 'adm', true, true, true],
        ];
        foreach (['units', 'product-categories', 'bom-groups', 'brands', 'products'] as $list) {
            $r[] = ['GET', $list, 'any', true, false, false];
            $r[] = ['POST', $list, 'mgr', true, true, true];
            $r[] = ['PATCH', $list . '/{id}', 'mgr', true, true, true];
            $r[] = ['DELETE', $list . '/{id}', 'mgr', true, false, true];
        }
        array_push($r,
            ['GET', 'prices', 'mgr', true, false, false], ['GET', 'sell-prices', 'any', true, false, false], ['PUT', 'prices', 'mgr', true, true, true],
            ['GET', 'price-history', 'mgr', true, false, false],
            ['GET', 'price-models', 'mgr', true, false, false], ['PUT', 'products/{id}/price-rows', 'mgr', true, true, true],
            ['GET', 'quotes/library/boms', 'mgr', true, false, false],
            ['GET', 'bom-templates', 'any', true, false, false], ['GET', 'bom-templates/{id}', 'any', true, false, false], ['POST', 'bom-templates', 'mgr', true, true, true],
            ['PUT', 'bom-templates/{id}', 'mgr', true, true, true], ['DELETE', 'bom-templates/{id}', 'mgr', true, false, true],
            ['GET', 'spec-fields', 'any', true, false, false], ['PUT', 'spec-fields', 'mgr', true, true, true],
            ['GET', 'bom-images', 'any', true, false, false], ['GET', 'bom-templates/{id}/image', 'any', false, false, false],
            ['POST', 'bom-templates/{id}/image', 'mgr', true, false, true], ['DELETE', 'bom-templates/{id}/image', 'mgr', true, true, true],
            ['GET', 'kits', 'any', true, false, false], ['GET', 'kits/{id}', 'any', true, false, false], ['POST', 'kits', 'mgr', true, true, true], ['PUT', 'kits/{id}', 'mgr', true, true, true],
            ['GET', 'pricelists', 'any', true, false, false], ['GET', 'pricelists/{id}', 'any', true, false, false], ['POST', 'pricelists', 'mgr', true, true, true],
            ['PATCH', 'pricelists/{id}', 'mgr', true, true, true], ['PUT', 'pricelists/{id}/prices', 'mgr', true, true, true],
            ['PUT', 'pricelists/{id}/assignments', 'mgr', true, true, true], ['DELETE', 'pricelists/{id}', 'mgr', true, false, true],
            ['GET', 'customers', 'any', true, false, false], ['GET', 'customers/{id}', 'any', true, false, false], ['POST', 'customers', 'any', true, true, true],
            ['PATCH', 'customers/{id}', 'any', true, true, true], ['GET', 'customers/{id}/documents', 'any', true, false, false],
            ['POST', 'customers/{id}/documents', 'any', true, false, true], ['GET', 'customers/{id}/documents/{id}/file', 'any', true, false, false],
            ['DELETE', 'customers/{id}/documents/{id}', 'mgr', true, true, true],
            ['GET', 'quotes', 'any', true, false, false], ['GET', 'quotes/{id}', 'any', true, false, false], ['POST', 'quotes/preview', 'any', true, true, false],
            ['POST', 'quotes', 'any', true, true, true], ['PUT', 'quotes/{id}', 'any', true, true, true], ['POST', 'quotes/{id}/status', 'any', true, true, true], ['POST', 'quotes/{id}/restore', 'adm', true, true, true],
            ['GET', 'quotes/{id}/notes', 'any', true, false, false], ['POST', 'quotes/{id}/notes', 'any', true, true, true], ['DELETE', 'quotes/{id}/notes/{id}', 'any', true, false, true],
            ['GET', 'drafts/{key}', 'any', true, false, false], ['PUT', 'drafts/{key}', 'any', true, true, true], ['DELETE', 'drafts/{key}', 'any', true, false, true],
            ['GET', 'purchase-orders', 'mgr', true, false, false], ['GET', 'purchase-orders/{id}', 'mgr', true, false, false], ['POST', 'quotes/{id}/purchase-order', 'mgr', true, false, true],
            ['PATCH', 'purchase-orders/{id}', 'mgr', true, true, true], ['PATCH', 'purchase-orders/{id}/items/{id}', 'mgr', true, true, true],
            ['POST', 'purchase-orders/{id}/void', 'mgr', true, true, true], ['POST', 'purchase-orders/{id}/reviewed', 'mgr', true, true, true],
            ['GET', 'dashboard', 'any', true, false, false], ['GET', 'activity', 'any', true, false, false],
            ['GET', 'export/{entity}', 'mgr', true, false, false], ['GET', 'export/company', 'adm', true, false, false], ['GET', 'export/files', 'adm', true, false, false], ['POST', 'import/preview', 'adm', true, true, false], ['POST', 'import/commit', 'adm', true, true, true],
        );
        return $r;
    }

    /** A real path from a pattern: ids become 1, {uuid} a user id, {key} "new", {entity} "brands". */
    public static function fill(string $pattern, string $uuid = '33333333-3333-4333-8333-333333333333'): string
    {
        return str_replace(['{uuid}', '{key}', '{entity}'], [$uuid, 'new', 'brands'], preg_replace('/\{id\}/', '1', $pattern) ?? $pattern);
    }

    /** What the router of the api under test actually registers: ["GET users", ...]. */
    public static function registered(string $apiDir): array
    {
        $router = new Router();
        foreach (['auth', 'users', 'companies', 'bootstrap', 'settings', 'masters', 'pricelists', 'customers', 'quotes', 'purchases', 'dashboard', 'importexport', 'bom-library'] as $name) {
            (require $apiDir . '/routes/' . $name . '.php')($router);
        }
        $out = [];
        foreach ($router->routes() as $r) {
            $out[] = $r['method'] . ' ' . preg_replace('/\{[a-zA-Z]+\}/', '{id}', $r['path']);
        }
        sort($out);
        return $out;
    }

    /** The same shape from the table above. */
    public static function expected(): array
    {
        $out = [];
        foreach (self::all() as [$m, $p]) {
            $out[] = $m . ' ' . preg_replace('/\{(uuid|key|entity)\}/', '{id}', $p);
        }
        sort($out);
        return $out;
    }
}
