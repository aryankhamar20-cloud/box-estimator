/*
 * Box Estimator - the ONE place where quote money is calculated.
 *
 * Used by: Step 2/3/4 screens, saved quote (snapshot), quote print, invoice,
 * invoice print and purchase. Pure function, no DOM, no globals read:
 * works in the browser (window.computeTotals) and in Node (module.exports).
 *
 * RULES (do not change without an owner decision)
 *  1. Every money value is rounded to 2 decimals (round2, half away from zero)
 *     at the line where it is created. Nothing is rounded twice.
 *  2. Item:   unitCost = rate (cost price per unit)
 *             unitSell = exact round2(unitCost x (100 + markup) / 100)   -> "sell rate"  (mulR2: integer maths, no float error)
 *             amount   = round2(unitSell x qty)                -> item line
 *             cost     = round2(unitCost x qty)
 *     Markup is the cost-plus percentage (sell = cost x (1 + m/100)); it is
 *     NOT the margin on sell. Markup 0 is valid. Item markup overrides the
 *     BOM markup, which overrides opts.defaultMarkup (default 0).
 *  3. BOM line (one per BOM, quantity = number of boxes, whole >= 1):
 *             unitSell = sum of its item amounts (price of ONE box)
 *             amount   = round2(unitSell x bomQty)
 *  4. subtotal = sum of the BOM line amounts.
 *  5. freight and other charges: clamped to >= 0, rounded to 2 decimals.
 *  6. discount: opts.discountType 'percent' (default, 0..100) or 'amount'.
 *     The percent is taken on the BOM subtotal (opts.discountBase 'subtotal',
 *     default) or on subtotal + freight + other (discountBase 'gross').
 *     The discount amount is rounded to 2 decimals and never exceeds its base.
 *  7. taxable = subtotal + freight + other - discount   (never negative)
 *  8. GST = round2(taxable x gstRate/100), computed ONCE on taxable. Only when
 *     opts.gst is true. gstRate comes from the caller (company setting
 *     CO.gstRate, default 18). 0 is a valid rate: only a missing / non-numeric
 *     value falls back to 18 (never "||18").
 *  9. grand   = round2(taxable + gst)
 *     payable = Math.round(grand)        (a whole rupee)
 *     roundOff = round2(payable - grand) (shown as its own line, may be +/-)
 * 10. Cost is internal: lines[].unitCost/cost and totals.cost must never be
 *     printed on customer documents.
 * 11. Future CGST/SGST/IGST: opts.taxHook(ctx) may return any object; it is
 *     returned unchanged as totals.taxBreakup. Not implemented (D-GST).
 *
 * Input
 *   bomSummaries: [{ name?, qty?, markup?, items: [{ qty, rate, markup?, ... }] }]
 *   opts: { defaultMarkup, freight, other, discount, discountType, discountBase,
 *           gst (bool), gstRate, taxHook }
 *
 * Output (all numbers are plain JS numbers with at most 2 decimals):
 *   { lines:[{index,name,qty,unitSell,amount,unitCost,cost,items:[{qty,unitCost,
 *     markup,unitSell,amount,cost}]}], subtotal, freight, other, discount,
 *     discountType, discountPct, taxable, gstEnabled, gstRate, gst, grand,
 *     roundOff, payable, cost, taxBreakup? }
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  if (root) {
    root.computeTotals = api.computeTotals;
    root.round2 = api.round2;
    root.Totals = api;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
  'use strict';

  /* Round to 2 decimals, half away from zero, immune to 1.005 -> 1.00. */
  function round2(n) {
    n = +n;
    if (!isFinite(n)) return 0;
    var s = n < 0 ? -1 : 1;
    n = Math.abs(n);
    var r = Math.round(parseFloat(n + 'e2'));
    if (isNaN(r)) r = Math.round(n * 100);
    var out = s * (r / 100);
    return out === 0 ? 0 : out;
  }

  /* Exact a x b / d rounded to 2 decimals, half away from zero. Both factors are scaled to integers (6 decimals)
     and multiplied with BigInt, so there is no binary-float error (50 x 133.33% = 66.665 -> 66.67, not 66.66).
     Falls back to round2 when BigInt is missing or a factor is not finite. */
  function mulR2(a, b, d) {
    d = d || 1;
    a = +a; b = +b;
    if (typeof BigInt !== 'function' || !isFinite(a) || !isFinite(b)) return round2(a * b / d);
    var neg = (a < 0) !== (b < 0);
    var A = BigInt(Math.round(Math.abs(a) * 1e6)), B = BigInt(Math.round(Math.abs(b) * 1e6));
    var num = A * B * 100n, den = 1000000000000n * BigInt(d);
    var q = (num * 2n + den) / (2n * den);              /* round half up on the absolute value */
    var out = Number(q) / 100;
    return out === 0 ? 0 : (neg ? -out : out);
  }

  /* number or fallback (NaN, null, '' and non-finite use the fallback). */
  function num(v, fallback) {
    if (v === null || v === undefined || v === '') return fallback;
    var n = +v;
    return isFinite(n) ? n : fallback;
  }
  function nonNeg(v) { return Math.max(0, num(v, 0)); }

  function computeTotals(bomSummaries, opts) {
    opts = opts || {};
    var defMk = Math.max(0, num(opts.defaultMarkup, 0));
    var lines = [];
    var subtotal = 0, totalCost = 0;

    (bomSummaries || []).forEach(function (bom, bi) {
      bom = bom || {};
      var bomMk = Math.max(0, num(bom.markup, defMk));
      var bomQty = num(bom.qty, 1);
      if (bomQty < 1) bomQty = 1;
      bomQty = Math.round(bomQty);
      var items = [];
      var unitSell = 0, unitCost = 0;
      (bom.items || []).forEach(function (it) {
        it = it || {};
        var qty = nonNeg(it.qty);
        var rate = nonNeg(it.rate);
        var mk = Math.max(0, num(it.markup, bomMk));
        var uSell = mulR2(rate, 100 + mk, 100);
        var amount = mulR2(uSell, qty);
        var cost = mulR2(rate, qty);
        items.push({ qty: qty, unitCost: rate, markup: mk, unitSell: uSell, amount: amount, cost: cost });
        unitSell = round2(unitSell + amount);
        unitCost = round2(unitCost + cost);
      });
      var amountBom = mulR2(unitSell, bomQty);
      var costBom = mulR2(unitCost, bomQty);
      lines.push({
        index: bi, name: bom.name === undefined ? '' : bom.name, qty: bomQty,
        unitSell: unitSell, amount: amountBom, unitCost: unitCost, cost: costBom,
        markup: bomMk, items: items
      });
      subtotal = round2(subtotal + amountBom);
      totalCost = round2(totalCost + costBom);
    });

    var freight = round2(nonNeg(opts.freight));
    var other = round2(nonNeg(opts.other));

    var dType = opts.discountType === 'amount' ? 'amount' : 'percent';
    var dBase = opts.discountBase === 'gross' ? round2(subtotal + freight + other) : subtotal;
    var dRaw = nonNeg(opts.discount);
    var discountPct = 0, discount = 0;
    if (dType === 'percent') {
      discountPct = Math.min(dRaw, 100);
      discount = mulR2(dBase, discountPct, 100);
    } else {
      discount = round2(dRaw);
      discountPct = dBase > 0 ? round2(Math.min(discount, dBase) / dBase * 100) : 0;
    }
    if (discount > dBase) discount = dBase;

    var taxable = round2(subtotal + freight + other - discount);
    if (taxable < 0) taxable = 0;

    var gstEnabled = !!opts.gst;
    var gstRate = num(opts.gstRate, 18);          /* 0 is valid */
    if (gstRate <= 0) gstRate = 0;                  /* also turns -0 into +0 */
    var gst = gstEnabled ? mulR2(taxable, gstRate, 100) : 0;

    var grand = round2(taxable + gst);
    var payable = Math.round(grand);
    var roundOff = round2(payable - grand);

    var out = {
      lines: lines,
      subtotal: subtotal,
      freight: freight,
      other: other,
      discount: discount,
      discountType: dType,
      discountPct: discountPct,
      taxable: taxable,
      gstEnabled: gstEnabled,
      gstRate: gstRate,
      gst: gst,
      grand: grand,
      roundOff: roundOff,
      payable: payable,
      cost: totalCost
    };
    if (typeof opts.taxHook === 'function') out.taxBreakup = opts.taxHook({ taxable: taxable, gst: gst, gstRate: gstRate });
    return out;
  }

  return { computeTotals: computeTotals, round2: round2, mulR2: mulR2 };
});
