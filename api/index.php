<?php
declare(strict_types=1);

/**
 * Front controller. Every /api/* request arrives here (nginx rewrites to it).
 *
 * See docs/API_NOTES.md. The rule that matters: PHP calls Supabase with the
 * signed-in user's own token, so Row Level Security stays in force per user.
 */

define('ESTIMATOR_APP', true);

require_once __DIR__ . '/lib/Config.php';
require_once __DIR__ . '/lib/Http.php';
require_once __DIR__ . '/lib/Supabase.php';
require_once __DIR__ . '/lib/HubClient.php';
require_once __DIR__ . '/lib/HubSso.php';
require_once __DIR__ . '/lib/Session.php';
require_once __DIR__ . '/lib/Guard.php';
require_once __DIR__ . '/lib/Audit.php';
require_once __DIR__ . '/lib/V.php';
require_once __DIR__ . '/lib/Files.php';
require_once __DIR__ . '/lib/Router.php';

// Never leak stack traces, file paths or credentials to a browser.
ini_set('display_errors', '0');
ini_set('html_errors', '0');
error_reporting(E_ALL);

header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');       // every API answer: prices, costs and customer data are never cached by a browser or a proxy
header('Pragma: no-cache');
header('Referrer-Policy: no-referrer');

if (Http::method() === 'OPTIONS') {
    Http::noContent();
}

// Applied once, centrally, so no handler can forget it.
Http::requireSameOrigin();

if (!Config::isConfigured()) {
    Http::fail(503, 'This server is not connected to its database yet. An administrator must complete setup.');
}

// The page's background access poll (GET auth/access, every few seconds) must not keep an idle session alive.
Session::$passive = Http::method() === 'GET' && Http::path() === 'auth/access';

// The session is read, and its two clocks (idle, absolute) are checked, on EVERY request that carries a cookie,
// before any route runs: a route cannot forget it. A session found over is destroyed here and the caller gets
// Session::ENDED as a 401 (see PermissionDenied below).
Session::start();

// Admin Hub sign-in: ends a session the Hub no longer stands behind (checked at most once a minute). A no-op in "legacy" mode.
HubSso::enforce();

// Role, per-box permissions and the active flag are re-read from estimator.profiles at most every 30 seconds (Config::profileRefreshSeconds),
// so a change made in the Hub reaches an open session on its next API call. A person whose access was removed is signed out here (401).
// auth/me and bootstrap re-read the profile themselves.
if (!in_array(Http::path(), ['auth/me', 'bootstrap', 'auth/login', 'auth/logout', 'auth/forgot', 'auth/reset'], true)) {
    Session::refreshIfStale(Session::$passive);      // the page's own poll (GET auth/access) always reads: a Hub change shows within one poll (about 3 s)
}

$router = new Router();

// Route files are listed by name (not globbed): a stray file dropped into routes/ is never executed.
foreach (['auth', 'sso', 'users', 'companies', 'bootstrap', 'settings', 'masters', 'pricelists', 'customers',
          'quotes', 'purchases', 'dashboard', 'importexport', 'bom-library'] as $routeName) {
    (require __DIR__ . '/routes/' . $routeName . '.php')($router);
}

try {
    // State-changing calls (everything but GET) must prove they come from our own page, three ways:
    //   1. Http::requireSameOrigin() above: an Origin/Referer of another site is refused;
    //   2. the custom header X-Requested-With: XMLHttpRequest and a JSON body (multipart only on the three upload routes):
    //      a plain <form> or a cross-site fetch cannot send either without a CORS preflight, which this API never grants;
    //   3. a signed-in browser must also echo the session's CSRF token (X-CSRF-Token) from sign-in / auth/me / bootstrap.
    if (!in_array(Http::method(), ['GET', 'HEAD'], true)) {
        if (Http::header('X-Requested-With') !== 'XMLHttpRequest') {
            Http::fail(403, 'Request refused.');
        }
        $kind = Http::contentKind();
        $upload = preg_match('#^(settings/logo|customers/[0-9]+/documents|bom-templates/[0-9]+/image)\z#', Http::path()) === 1 && Http::method() === 'POST';
        if (($kind === 'multipart' && !$upload) || $kind === 'other') {
            Http::fail(415, 'Send JSON.');
        }
        if (!in_array(Http::path(), ['auth/login', 'auth/forgot', 'auth/reset'], true) && Session::user() !== null) {   // these three need no session (a stale cookie must not block them)
            $sent = Http::header('X-CSRF-Token');
            if ($sent === null || !hash_equals(Session::csrfToken(), $sent)) {
                Http::fail(403, 'Your session needs a refresh. Reload the page and try again.');
            }
        }
    }
    // A temporary or reset password must be replaced before anything else works: every route but these answers 403
    // {code: must_change_password}. Central, like the CSRF check, so no route can forget it. auth/login is listed because
    // it needs no session (a fresh sign-in starts its own, and is gated again if that login is flagged too).
    if (Session::user() !== null && Session::mustChangePassword()
        && !in_array(Http::path(), ['auth/change-password', 'auth/me', 'auth/logout', 'auth/login', 'auth/forgot', 'auth/reset'], true)) {
        Http::failCode(403, 'Choose a new password before you continue.', 'must_change_password');
    }
    $router->dispatch(Http::method(), Http::path());
} catch (AuthExpired $e) {
    Session::destroy();
    Http::fail(401, $e->getMessage());
} catch (PermissionDenied $e) {
    $signedOut = Session::user() === null;
    Http::fail($signedOut ? 401 : 403, $signedOut && Session::ended() ? Session::ENDED : $e->getMessage());
} catch (NotFoundError $e) {
    Http::fail(404, $e->getMessage());
} catch (ConflictError $e) {
    $e->slug === '' ? Http::fail(409, $e->getMessage()) : Http::json(['error' => $e->getMessage(), 'code' => $e->slug], 409);
} catch (FieldError $e) {
    Http::failFields(400, $e->getMessage(), $e->fields);
} catch (InvalidArgumentException $e) {
    Http::fail(400, $e->getMessage());
} catch (Throwable $e) {
    // The detail goes to the server log with a short reference; the user gets a plain sentence.
    $ref = bin2hex(random_bytes(3));
    error_log('[estimator] ' . $ref . ' ' . $e::class . ': ' . $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine());
    Http::fail(500, 'The server could not finish this. Reload and check the record before trying again. If it happens again, give your administrator reference ' . $ref . '.');
}
