'use strict';
/*
 * Tiny assertion kit. One Suite object per suite: counts assertions, keeps the failures, never throws on a failed assertion
 * (a suite runs to its end and cleans up), throws only on a harness error.
 */
var out = require('./out');

function show(v) {
  var t;
  try { t = typeof v === 'string' ? '"' + v + '"' : JSON.stringify(v); } catch (e) { t = String(v); }
  t = t === undefined ? 'undefined' : t;
  return t.length > 140 ? t.slice(0, 140) + '...' : t;
}

function Suite(name, meta) {
  this.name = name;
  this.title = (meta && meta.title) || name;
  this.asserts = 0;
  this.failures = [];
  this.skipped = null;           // reason, when the whole suite was skipped
  this.notes = [];               // "skipped: ..." lines for parts of a suite
  this.ms = 0;
  this.step = '';
}

Suite.prototype._fail = function (msg) {
  this.failures.push((this.step ? '[' + this.step + '] ' : '') + out.redact(msg));
};
Suite.prototype.stepName = function (s) { this.step = s; };
Suite.prototype.ok = function (cond, msg) { this.asserts++; if (!cond) this._fail(msg); return !!cond; };
Suite.prototype.eq = function (got, want, msg) {
  this.asserts++;
  var same = got === want || (typeof got === 'object' && typeof want === 'object' && JSON.stringify(got) === JSON.stringify(want));
  if (!same) this._fail(msg + ' (got ' + show(got) + ', wanted ' + show(want) + ')');
  return same;
};
Suite.prototype.status = function (res, want, msg) {
  this.asserts++;
  var ok = Array.isArray(want) ? want.indexOf(res.status) >= 0 : res.status === want;
  if (!ok) this._fail(msg + ' (' + res.brief() + ', wanted ' + (Array.isArray(want) ? want.join(' or ') : want) + ')');
  return ok;
};
Suite.prototype.has = function (hay, needle, msg) { this.asserts++; var ok = String(hay).indexOf(needle) >= 0; if (!ok) this._fail(msg + ' (missing ' + show(needle) + ')'); return ok; };
Suite.prototype.lacks = function (hay, needle, msg) { this.asserts++; var ok = String(hay).indexOf(needle) < 0; if (!ok) this._fail(msg + ' (found ' + show(needle) + ')'); return ok; };
Suite.prototype.match = function (str, re, msg) { this.asserts++; var ok = re.test(String(str)); if (!ok) this._fail(msg + ' (got ' + show(str) + ', wanted ' + re + ')'); return ok; };
Suite.prototype.skip = function (why) { this.notes.push('skipped: ' + why); };
Suite.prototype.note = function (s) { this.notes.push(s); };

/** Runs fn(suite) and turns a thrown error into one failure; always runs the cleanups afterwards, newest first. */
async function runSuite(def, ctx) {
  var s = new Suite(def.name, def);
  var t0 = Date.now();
  var cleanups = [];
  s.defer = function (label, fn) { cleanups.push({ label: label, fn: fn }); };
  try {
    await def.run(ctx, s);
  } catch (e) {
    s._fail('suite stopped by an error: ' + (e && e.stack ? String(e.stack).split('\n').slice(0, 3).join(' | ') : e));
    s.asserts++;
  } finally {
    for (var i = cleanups.length - 1; i >= 0; i--) {
      try { await cleanups[i].fn(); } catch (e2) { s.failures.push('[cleanup ' + cleanups[i].label + '] ' + out.redact(String(e2 && e2.message || e2))); s.asserts++; }
    }
  }
  s.ms = Date.now() - t0;
  return s;
}

module.exports = { Suite: Suite, runSuite: runSuite, show: show };
