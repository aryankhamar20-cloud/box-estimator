/* Box Estimator runtime configuration. Loaded before js/store.js.
 *
 * Normally this file stays as it is: a released site talks to its own /api (same origin, session cookie).
 * The deploy may overwrite it to point the page somewhere else:
 *     window.ESTIMATOR_API = { base: '/api' };
 * A developer PC with the dev hooks (js/dev-hooks.js, never released) starts in LOCAL mode (PIN prototype, browser storage);
 * open the page with ?api=1 (or set localStorage ms_api_mode=server) to use the server mode against tools/mock-api.js.
 * No keys, passwords or user data belong in this file: it is public.
 */
