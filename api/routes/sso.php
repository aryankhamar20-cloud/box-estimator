<?php
declare(strict_types=1);

// Route file: api/routes/sso.php
// Defence in depth: .htaccess is not honoured by every server (nginx, or
// Apache with AllowOverride off). Reaching this file directly by URL yields
// a 404 rather than anything useful.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }


/**
 * Sign-in through the Admin Hub. Both routes are browser navigations (GET, a
 * redirect or a plain page, never JSON), carry no session yet and so have no
 * Guard:: check: what they can reach is the Hub redirect and the one-time-code
 * redemption in HubSso, which opens a session only after the Hub, the person's
 * own Supabase token and the legacy profile all agree.
 *
 * Inert unless HUB_AUTH_MODE is "hub" or "both": in "legacy" (the default)
 * both answer 404, exactly like any other unknown path.
 *
 * Reachable as /api/sso/... always, and as /sso/... where the web server maps it
 * (the Hub redirects to {hub.apps.url}/sso/callback).
 */

return function (Router $r): void {

    // ── GET sso/login ────────────────────────────────────────────────────────

    $r->get('sso/login', function (array $params): void {
        if (HubSso::mode() === 'legacy') {
            Http::fail(404, 'No such endpoint');
        }
        if (Session::user() !== null) {
            HubSso::redirect(HubSso::appBase());   // already signed in
        }
        HubSso::begin();
    });

    // ── GET sso/callback ─────────────────────────────────────────────────────

    $r->get('sso/callback', function (array $params): void {
        if (HubSso::mode() === 'legacy') {
            Http::fail(404, 'No such endpoint');
        }
        // The URL carries a one-time code: never leak it in a Referer.
        header('Referrer-Policy: no-referrer');
        try {
            HubSso::complete(Http::query('code'), Http::query('state'));
        } catch (HubSsoRefused $e) {
            HubSso::errorPage($e->getMessage(), $e->httpStatus());
        }
        HubSso::redirect(HubSso::appBase());       // a fixed place: no redirect parameter exists
    });
};
