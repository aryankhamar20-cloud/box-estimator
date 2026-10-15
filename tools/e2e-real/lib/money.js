'use strict';
/*
 * Exact decimal helpers (integer arithmetic) for the expected numbers of the tests. They mirror the rounding of the database
 * (numeric, half away from zero) and of js/totals.js; they never use floating point for a money step.
 */
function toInt(x, scale) { return BigInt(Math.round(Number(x) * scale)); }
function divHalfUp(a, d) { return a >= 0n ? (a * 2n + d) / (2n * d) : -((-a * 2n + d) / (2n * d)); }
function fromCents(c) { return Number(c) / 100; }

/** cost x (100 + pct) / 100 rounded to 2 decimals (what sell_prices and a quote line do). */
function withMarkup(cost, pct) { return fromCents(divHalfUp(toInt(cost, 100) * (10000n + toInt(pct, 100)), 10000n)); }
/** a x b rounded to 2 decimals, where b has at most 3 decimals (a quantity). */
function times(a, qty) { return fromCents(divHalfUp(toInt(a, 100) * toInt(qty, 1000), 1000n)); }
function add() { var s = 0n; for (var i = 0; i < arguments.length; i++) s += toInt(arguments[i], 100); return fromCents(s); }
function sub(a, b) { return fromCents(toInt(a, 100) - toInt(b, 100)); }
/** pct percent of a, rounded to 2 decimals. */
function pctOf(a, pct) { return fromCents(divHalfUp(toInt(a, 100) * toInt(pct, 100), 10000n)); }
/** whole rupee, half up. */
function wholeRupee(a) { return fromCents(divHalfUp(toInt(a, 100), 100n) * 100n); }

module.exports = { withMarkup: withMarkup, times: times, add: add, sub: sub, pctOf: pctOf, wholeRupee: wholeRupee };
