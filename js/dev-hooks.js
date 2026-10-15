/* DEV ONLY: local development hooks (never deployed; tools/build-release.js leaves this file out and removes its <script> tag).
 *
 * The app calls these through the neutral extension point `window.__dev` (js/app.js `_devHook`) when it exists:
 *   adminAllowed()          true on localhost with the sample data loaded and ms_dev_seed_off unset: the app may create a PIN-less "Dev Admin"
 *   seed(DB, ctx)           fills EMPTY masters from window.DEV_SEED (js/dev-seed.js) on localhost; ctx = { companyId, clone, defaultUnits }
 *   customersFor(companyId) the sample customers, for the first company only
 * Without this file (production) none of it exists: no sample data, no dev admin.
 * Set localStorage.ms_dev_seed_off = '1' on localhost to test the empty first-run app. */
(function (root) {
  'use strict';
  var devCustomers = null, devCompany = null;

  function isLocal() {
    var h = root.location && root.location.hostname;
    return h === '127.0.0.1' || h === 'localhost';
  }
  function seedOff() {
    try { return !!root.localStorage.getItem('ms_dev_seed_off'); } catch (e) { return false; }
  }

  root.__dev = {
    adminAllowed: function () { return isLocal() && !!root.DEV_SEED && !seedOff(); },
    seed: function (DB, ctx) {
      var S = root.DEV_SEED;
      var empty = !DB.brands.length && !DB.products.length && !DB.boms.length && !Object.keys(DB.prices).length;
      if (!(isLocal() && empty && !seedOff() && S)) return;
      var clone = ctx.clone;
      DB.brands   = clone(S.brands   || []);
      DB.products = clone(S.products || []);
      DB.boms     = clone(S.boms     || []);
      DB.prices   = clone(S.prices   || {});
      DB.units    = clone(S.units    || ctx.defaultUnits);
      devCustomers = clone(S.customers || []);
      devCompany = ctx.companyId;
    },
    customersFor: function (companyId) { return devCustomers && companyId === devCompany ? devCustomers : null; }
  };
})(typeof window !== 'undefined' ? window : this);
