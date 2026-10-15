/* ===================================================================
 * validateMasters - pure consistency checks for the Box Estimator masters.
 *
 *   validateMasters({brands, products, boms, prices[, units]}, [options])
 *     -> { errors: [{path, msg}], warnings: [{path, msg}] }
 *
 * UMD: window.validateMasters in the browser, module.exports in Node.
 * No DOM, no globals, no side effects. Does not modify its input.
 *
 * Errors   = data that would break or mislead a quote.
 * Warnings = data that works but is probably a mistake.
 *
 * Price keys are "<brandId>_<productId>". Product ids contain underscores,
 * so keys are resolved by matching the known brand ids as a prefix, never
 * by splitting on the first underscore.
 * =================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.validateMasters = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Same list as the unit dropdown in Masters > Products (js/app.js) plus Pair.
  var DEFAULT_UNITS = ['Nos', 'Mtr', 'Lot', 'Set', 'Pkg', 'Kg', 'Sqm', 'L', 'Pair'];
  var RATE_EPS = 0.005;

  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function isStr(x) { return typeof x === 'string' && x.trim() !== ''; }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function toNum(x) {
    if (typeof x === 'string' && x.trim() !== '') return Number(x);
    return x;
  }
  /* quoted text for plain-text messages (never HTML; the UI escapes on display). */
  function qt(v) { var t = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' '); return '\u0022' + (t.length > 80 ? t.slice(0, 80) + '...' : t) + '\u0022'; }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function validateMasters(data, options) {
    var errors = [], warnings = [];
    function err(path, msg) { errors.push({ path: path, msg: msg }); }
    function warn(path, msg) { warnings.push({ path: path, msg: msg }); }

    if (!isObj(data)) {
      err('', 'masters must be an object {brands, products, boms, prices}');
      return { errors: errors, warnings: warnings };
    }
    options = options || {};
    var units = Array.isArray(options.units) ? options.units
      : (Array.isArray(data.units) ? data.units : DEFAULT_UNITS);

    var brands = data.brands, products = data.products, boms = data.boms, prices = data.prices;
    if (!Array.isArray(brands)) { err('brands', 'brands must be an array'); brands = []; }
    if (!Array.isArray(products)) { err('products', 'products must be an array'); products = []; }
    if (!Array.isArray(boms)) { err('boms', 'boms must be an array'); boms = []; }
    if (!isObj(prices)) { err('prices', 'prices must be an object {"<brandId>_<productId>": number}'); prices = {}; }

    /* ---- brands ---- */
    var brandById = Object.create(null);
    brands.forEach(function (b, i) {
      var p = 'brands[' + i + ']';
      if (!isObj(b)) { err(p, 'brand must be an object'); return; }
      if (!isStr(b.id)) err(p + '.id', 'missing id');
      if (!isStr(b.n)) err(p + '.n', 'missing name');
      if (isStr(b.id)) {
        if (has(brandById, b.id)) err(p + '.id', 'duplicate brand id ' + qt(b.id));
        else brandById[b.id] = b;
      }
    });

    /* ---- products ---- */
    var productById = Object.create(null);
    products.forEach(function (pr, i) {
      var p = 'products[' + i + ']';
      if (!isObj(pr)) { err(p, 'product must be an object'); return; }
      if (!isStr(pr.id)) err(p + '.id', 'missing id');
      if (!isStr(pr.n)) err(p + '.n', 'missing name');
      if (!isStr(pr.cat)) err(p + '.cat', 'missing category');
      if (!isStr(pr.unit)) err(p + '.unit', 'missing unit');
      else if (units.indexOf(pr.unit) < 0) err(p + '.unit', 'invalid unit ' + qt(pr.unit) + ' (allowed: ' + units.join(', ') + ')');
      if (has(pr, 'size') && pr.size !== null && pr.size !== undefined && typeof pr.size !== 'string') err(p + '.size', 'size must be text');
      if (isStr(pr.id)) {
        if (has(productById, pr.id)) err(p + '.id', 'duplicate product id ' + qt(pr.id));
        else productById[pr.id] = pr;
      }
    });

    /* ---- prices: resolve every key to (brand, product) ---- */
    var priced = Object.create(null);          // "brandId\u0000productId" -> true
    var productPriced = Object.create(null);   // productId -> true
    var brandIds = Object.keys(brandById);
    Object.keys(prices).forEach(function (key) {
      var p = 'prices.' + key;
      var matches = [];
      brandIds.forEach(function (bid) {
        if (key.length > bid.length + 1 && key.indexOf(bid + '_') === 0) {
          var pid = key.slice(bid.length + 1);
          if (has(productById, pid)) matches.push([bid, pid]);
        }
      });
      if (matches.length === 0) {
        err(p, 'key does not resolve to an existing "<brandId>_<productId>"');
      } else if (matches.length > 1) {
        err(p, 'ambiguous key, resolves to ' + matches.map(function (m) { return m[0] + ' + ' + m[1]; }).join(' and '));
      }
      var v = toNum(prices[key]);
      if (!isNum(v) || v <= 0) err(p, 'price must be a positive number (got ' + JSON.stringify(prices[key]) + ')');
      else if (matches.length === 1) {
        priced[matches[0][0] + '\u0000' + matches[0][1]] = v;
        productPriced[matches[0][1]] = true;
      }
    });

    /* ---- boms ---- */
    var bomById = Object.create(null);
    var usedPairs = Object.create(null);     // pair -> first path that uses it
    var usedProducts = Object.create(null);
    boms.forEach(function (b, i) {
      var p = 'boms[' + i + ']';
      if (!isObj(b)) { err(p, 'BOM must be an object'); return; }
      if (!isStr(b.id)) err(p + '.id', 'missing id');
      if (!isStr(b.n)) err(p + '.n', 'missing name');
      if (!isStr(b.cat)) err(p + '.cat', 'missing category');
      if (isStr(b.id)) {
        if (has(bomById, b.id)) err(p + '.id', 'duplicate BOM id ' + qt(b.id));
        else bomById[b.id] = b;
      }
      ['in', 'out'].forEach(function (k) {
        if (has(b, k) && b[k] !== null && b[k] !== undefined) {
          var n = Number(b[k]);
          if (!isFinite(n) || n < 1 || Math.floor(n) !== n) warn(p + '.' + k, qt(k) + ' should be a whole number >= 1 (got ' + JSON.stringify(b[k]) + ')');
        }
      });
      if (!Array.isArray(b.items)) { err(p + '.items', 'items must be an array'); return; }
      if (b.items.length === 0) { err(p + '.items', 'BOM has no items'); return; }

      var seen = Object.create(null);
      b.items.forEach(function (it, j) {
        var ip = p + '.items[' + j + ']';
        if (!isObj(it)) { err(ip, 'item must be an object'); return; }
        var okBrand = false, okProd = false;
        if (!isStr(it.bid)) err(ip + '.bid', 'missing brand id');
        else if (!has(brandById, it.bid)) err(ip + '.bid', 'unknown brand id ' + qt(it.bid));
        else okBrand = true;
        if (!isStr(it.pid)) err(ip + '.pid', 'missing product id');
        else if (!has(productById, it.pid)) err(ip + '.pid', 'unknown product id ' + qt(it.pid));
        else okProd = true;

        var q = toNum(it.qty);
        if (!isNum(q) || q <= 0) err(ip + '.qty', 'qty must be a number > 0 (got ' + JSON.stringify(it.qty) + ')');

        var rateOk = false, rate = null;
        if (it.rate !== undefined && it.rate !== null && it.rate !== '') {
          rate = toNum(it.rate);
          if (!isNum(rate)) err(ip + '.rate', 'rate must be a number (got ' + JSON.stringify(it.rate) + ')');
          else if (rate < 0) err(ip + '.rate', 'rate is negative (' + rate + ')');
          else if (rate === 0) warn(ip + '.rate', 'rate is 0 (the app then uses the price table)');
          else rateOk = true;
        }

        if (okProd) usedProducts[it.pid] = true;
        if (okBrand && okProd) {
          var pair = it.bid + '\u0000' + it.pid;
          if (!has(usedPairs, pair)) usedPairs[pair] = ip;
          var pv = priced[pair];
          if (pv === undefined) {
            warn(ip, 'no price for ' + it.bid + '_' + it.pid + (rateOk ? ' (item rate ' + rate + ' is the only price)' : ' (item prices to 0)'));
          } else if (rateOk && Math.abs(rate - pv) > RATE_EPS) {
            /* a template rate is an override only with fixedRate:true; otherwise the price table wins (js/app.js tmplRate) */
            if (it.fixedRate !== true) warn(ip + '.rate', 'rate ' + rate + ' differs from price table ' + it.bid + '_' + it.pid + ' = ' + pv + ' and is ignored: the table price is used (set fixedRate:true to keep the rate)');
          }
          var dupKey = it.pid + '\u0000' + String(it.n || '').trim().toLowerCase();
          if (has(seen, dupKey)) warn(ip, 'product ' + qt(it.pid) + ' listed again with the same name as ' + seen[dupKey] + ' (name different roles, e.g. I/P and O/P)');
          else seen[dupKey] = 'items[' + j + ']';
        }
        if (okBrand && brandById[it.bid].on === 0) warn(ip + '.bid', 'brand ' + qt(it.bid) + ' is inactive');
      });
    });

    /* ---- coverage: products ---- */
    products.forEach(function (pr, i) {
      if (!isObj(pr) || !isStr(pr.id) || productById[pr.id] !== pr) return;
      var p = 'products[' + i + ']';
      if (!productPriced[pr.id]) warn(p, 'product ' + qt(pr.id) + ' has no price from any brand');
      if (boms.length && !usedProducts[pr.id]) warn(p, 'product ' + qt(pr.id) + ' is not used in any BOM template');
    });

    return { errors: errors, warnings: warnings };
  }

  validateMasters.UNITS = DEFAULT_UNITS.slice();
  return validateMasters;
});
