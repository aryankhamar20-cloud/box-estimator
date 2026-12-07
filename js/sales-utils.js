/* ===================================================================
 * Box Estimator - sales helpers (pure functions, no DOM, no storage)
 *
 * UMD: loaded in the browser before app.js (window.SalesUtils) and
 * required by tests/sales.test.js in Node. Everything here takes plain
 * data in and returns plain data out, so it can be tested without a
 * browser and re-used unchanged by the server in Phase 3.
 *
 * Dates are 'YYYY-MM-DD' strings (local calendar date). Date arithmetic
 * is done in UTC on those strings so the result never depends on the
 * time zone of the machine.
 * ================================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SalesUtils = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var QUOTE_STATUSES = ['draft', 'sent', 'won', 'lost', 'void'];

  function pad(n, w) {
    var s = String(Math.floor(Math.abs(+n) || 0));
    while (s.length < w) s = '0' + s;
    return s;
  }
  function round2(n) {
    var v = +n;
    if (!isFinite(v)) return 0;
    return Math.round((v + (v >= 0 ? 1e-9 : -1e-9)) * 100) / 100;
  }
  function num(n) { var v = +n; return isFinite(v) ? v : 0; }

  /* ---------- dates ---------- */
  function ymd(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2);
  }
  /* Today as a LOCAL calendar date (not UTC: IST 00:00-05:30 must not give yesterday). */
  function todayLocal(now) { return ymd(now || new Date()); }

  function parseYmd(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    if (!m) return null;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    return isNaN(t) ? null : t;
  }
  function addDays(dateStr, days) {
    var t = parseYmd(dateStr);
    if (t === null) return '';
    var d = new Date(t + Math.round(+days || 0) * 86400000);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1, 2) + '-' + pad(d.getUTCDate(), 2);
  }
  /* whole days from a to b (b - a); null if either is not a date */
  function daysBetween(a, b) {
    var ta = parseYmd(a), tb = parseYmd(b);
    if (ta === null || tb === null) return null;
    return Math.round((tb - ta) / 86400000);
  }

  /* ---------- statuses ---------- */
  var STATUS_ALIASES = {
    cancelled: 'void', canceled: 'void', deleted: 'void', voided: 'void', void: 'void',
    accepted: 'won', approved: 'won', confirmed: 'won', order: 'won',
    rejected: 'lost', declined: 'lost',
    invoiced: 'won', paid: 'won', billed: 'won',            // invoices are issued by the company's own system: an old 'invoiced' quote reads as Won
    open: 'draft', new: 'draft', pending: 'draft', saved: 'draft'
  };
  /* One lowercase status set: draft, sent, won, lost, void. Unknown -> draft. */
  function normStatus(s) {
    var k = String(s === null || s === undefined ? '' : s).trim().toLowerCase();
    if (QUOTE_STATUSES.indexOf(k) >= 0) return k;
    if (STATUS_ALIASES.hasOwnProperty(k)) return STATUS_ALIASES[k];
    return 'draft';
  }

  /* ---------- quote numbers: Q-0001 ---------- */
  function cleanPrefix(prefix) {
    var p = String(prefix === null || prefix === undefined ? 'Q' : prefix).trim().replace(/[-\s]+$/, '');
    return p || 'Q';
  }
  function formatQuoteNo(prefix, n) { return cleanPrefix(prefix) + '-' + pad(n, 4); }

  /* The number part of a quote no: 'Q-0012' -> 12, 'Q012' -> 12, 'ABC' -> NaN */
  function quoteNoNum(qno) {
    var m = /(\d+)\s*$/.exec(String(qno || ''));
    return m ? parseInt(m[1], 10) : NaN;
  }
  /* number part when qno uses exactly this prefix (Q-0012 / Q012 / q12), else NaN */
  function seqForPrefix(qno, prefix) {
    var p = cleanPrefix(prefix).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var m = new RegExp('^' + p + '-?(\\d+)$', 'i').exec(String(qno || '').trim());
    return m ? parseInt(m[1], 10) : NaN;
  }
  /* Highest sequence already used with this prefix: max(stored counter, numbers on existing quotes).
     'Never reused after delete': the counter only grows. A quote whose number was TYPED by hand (qnoManual) never
     raises it: a mistyped Q-9999 must not push every later number up (QA 2, Q2-M3). Older quotes carry no flag and count. */
  function lastQuoteSeq(counter, quotes, prefix) {
    var max = Math.max(0, parseInt(counter, 10) || 0);
    (quotes || []).forEach(function (q) {
      if (!q || q.qnoManual) return;
      var n = seqForPrefix(q.qno, prefix);
      if (isFinite(n) && n > max) max = n;
    });
    return max;
  }
  /* next number = one above the highest AUTO number, skipping any number a quote (hand-typed ones included) already uses */
  function nextQuoteNo(counter, quotes, prefix) {
    var seq = lastQuoteSeq(counter, quotes, prefix) + 1;
    var used = {};
    (quotes || []).forEach(function (q) { var n = seqForPrefix(q && q.qno, prefix); if (isFinite(n)) used[n] = 1; });
    while (used[seq]) seq++;
    return { seq: seq, no: formatQuoteNo(prefix, seq) };
  }
  /* sort comparator: numeric on the number part, then text */
  function compareQuoteNo(a, b) {
    var na = quoteNoNum(a), nb = quoteNoNum(b);
    if (isFinite(na) && isFinite(nb) && na !== nb) return na - nb;
    var sa = String(a || '').toLowerCase(), sb = String(b || '').toLowerCase();
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  }
  /* Comparison key of a quote number: 'Q012', 'q-0012' and 'Q-12' are the same number. Free text compares as lowercase text. */
  function qnoKey(qno) {
    var s = String(qno === null || qno === undefined ? '' : qno).trim();
    var m = /^(.*?)[-\s]*0*(\d+)$/.exec(s);
    if (m) return m[1].replace(/[-\s]+$/, '').toUpperCase() + '#' + parseInt(m[2], 10);
    return s.toLowerCase();
  }
  /* is another quote (different id) already using this number? ids compared as strings */
  function findQuoteNoClash(quotes, qno, ownId) {
    var want = qnoKey(qno);
    if (!String(qno || '').trim()) return null;
    for (var i = 0; i < (quotes || []).length; i++) {
      var q = quotes[i];
      if (!q) continue;
      if (ownId !== undefined && ownId !== null && String(q.id) === String(ownId)) continue;
      if (qnoKey(q.qno) === want) return q;
    }
    return null;
  }

  /* ---------- quote counters, one per prefix ----------
     counters.quoteBy = { 'Q': 12, 'MS': 3 }  (key = upper-case prefix). counters.quote is the old single number
     (kept in step with the current prefix so older readers still work). */
  function prefixKey(prefix) { return cleanPrefix(prefix).toUpperCase(); }
  function getQuoteCounter(counters, prefix) {
    var by = counters && counters.quoteBy;
    return Math.max(0, parseInt(by && by[prefixKey(prefix)], 10) || 0);
  }
  /* Bring the counters object to the per-prefix shape (mutates and returns it). The old single number
     belongs to the prefix in use when the data was last saved: the current one. */
  function migrateQuoteCounters(counters, prefix) {
    if (!counters || typeof counters !== 'object') counters = {};
    if (!counters.quoteBy || typeof counters.quoteBy !== 'object' || Array.isArray(counters.quoteBy)) {
      counters.quoteBy = {};
      var old = parseInt(counters.quote, 10) || 0;
      if (old > 0) counters.quoteBy[prefixKey(prefix)] = old;
    }
    counters.quote = getQuoteCounter(counters, prefix);
    return counters;
  }
  /* A saved number uses up the counter only when it is the next number or inside the range already used.
     A number typed far ahead (Q-9999) never raises the counter: it only moves the suggestion while that quote exists. */
  function counterAfterSave(counter, quotes, prefix, qno, ownId) {
    var cur = Math.max(0, parseInt(counter, 10) || 0);
    var seq = seqForPrefix(qno, prefix);
    if (!isFinite(seq)) return cur;
    var others = (quotes || []).filter(function (q) { return !(ownId !== undefined && ownId !== null && q && String(q.id) === String(ownId)); });
    var last = lastQuoteSeq(cur, others, prefix);
    return seq <= last + 1 ? Math.max(cur, seq) : cur;
  }
  /* Record that a quote was saved under this number (mutates counters). manual = the number was typed by hand: the
     counter does not move (only numbers the auto generator allocated count). */
  function noteQuoteSaved(counters, quotes, prefix, qno, ownId, manual) {
    migrateQuoteCounters(counters, prefix);
    if (manual) return getQuoteCounter(counters, prefix);
    var key = prefixKey(prefix);
    var next = counterAfterSave(counters.quoteBy[key], quotes, prefix, qno, ownId);
    counters.quoteBy[key] = next;
    counters.quote = next;
    return next;
  }

  /* ---------- financial year (product order numbers: PO/2026-27/0001) ---------- */
  /* Indian financial year (1 April - 31 March): 2026-04-01 -> '2026-27', 2027-03-31 -> '2026-27' */
  function financialYear(d) {
    var s = (d instanceof Date) ? ymd(d) : String(d || '');
    var m = /^(\d{4})-(\d{2})/.exec(s);
    if (!m) return '';
    var y = +m[1], mo = +m[2];
    var start = mo >= 4 ? y : y - 1;
    return start + '-' + pad((start + 1) % 100, 2);
  }

  /* ---------- ids and money format ---------- */
  function idTail(id) { var m = /(\d+)$/.exec(String(id === null || id === undefined ? '' : id)); return m ? parseInt(m[1], 10) : 0; }

  /* ---------- amount in words, Indian system: 1234567.5 -> 'Rupees Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven and Fifty Paise Only' ---------- */
  var W_ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  var W_TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function wordsBelow1000(n) {
    var out = [];
    if (n >= 100) { out.push(W_ONES[Math.floor(n / 100)] + ' Hundred'); n = n % 100; }
    if (n >= 20) { out.push(W_TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + W_ONES[n % 10] : '')); }
    else if (n > 0) out.push(W_ONES[n]);
    return out.join(' ');
  }
  function rupeesInWords(amount) {
    var v = round2(Math.abs(num(amount)));
    var rupees = Math.floor(v + 1e-9), paise = Math.round((v - rupees) * 100);
    if (paise >= 100) { rupees += 1; paise -= 100; }
    if (rupees >= 1e11) return '';
    var parts = [], n = rupees;
    var crore = Math.floor(n / 10000000); n %= 10000000;
    var lakh = Math.floor(n / 100000); n %= 100000;
    var thousand = Math.floor(n / 1000); n %= 1000;
    if (crore) parts.push(wordsBelow1000(crore) + ' Crore');
    if (lakh) parts.push(wordsBelow1000(lakh) + ' Lakh');
    if (thousand) parts.push(wordsBelow1000(thousand) + ' Thousand');
    if (n) parts.push(wordsBelow1000(n));
    var main = parts.length ? parts.join(' ') : 'Zero';
    var out = 'Rupees ' + main + (paise ? ' and ' + wordsBelow1000(paise) + ' Paise' : '') + ' Only';
    return (num(amount) < 0 ? 'Minus ' : '') + out;
  }
  /* Indian digit grouping with 2 decimals (paise): 1234567.5 -> '12,34,567.50' */
  function fmtMoney2(n) {
    var v = round2(n), neg = v < 0;
    var fixed = Math.abs(v).toFixed(2), parts = fixed.split('.'), ip = parts[0], out;
    if (ip.length > 3) {
      var last3 = ip.slice(-3), rest = ip.slice(0, -3);
      out = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
    } else out = ip;
    return (neg ? '-' : '') + out + '.' + parts[1];
  }

  /* ---------- quote / purchase lifecycle rules ---------- */
  function sameId(a, b) { return a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b); }
  function purchaseReceived(pur) {
    var n = 0;
    ((pur && pur.items) || []).forEach(function (it) { n += Math.max(0, num(it && it.rcvd)); });
    return n;
  }
  /* A product order with received goods cannot be voided */
  function canVoidPurchase(pur) {
    if (!pur) return { ok: false, error: 'Not found' };
    if (pur.void) return { ok: false, error: 'Already void' };
    var r = purchaseReceived(pur);
    if (r > 0) return { ok: false, received: r, error: 'Goods already received (' + r + ' unit' + (r === 1 ? '' : 's') + ' in total)' };
    return { ok: true, received: 0 };
  }
  /* Voiding a quote: blocked by a live product order with received goods; otherwise it takes its product orders with it. */
  function quoteVoidCheck(q, purchases) {
    if (!q) return { ok: false, reason: 'missing' };
    if (normStatus(q.status) === 'void') return { ok: false, reason: 'already' };
    var purs = (purchases || []).filter(function (p) { return p && sameId(p.qid, q.id) && !p.void; });
    for (var j = 0; j < purs.length; j++) {
      var r = purchaseReceived(purs[j]);
      if (r > 0) return { ok: false, reason: 'received', purchase: purs[j], received: r };
    }
    return { ok: true, purchases: purs };
  }
  /* records voided together with their quote are marked, so Restore brings back exactly those */
  function isCascadeVoid(rec, q) {
    if (!rec || !rec.void) return false;
    if (rec.voidedWithQuote !== undefined) return sameId(rec.voidedWithQuote, q && q.id);
    return !!q && String(rec.voidReason || '').indexOf('Quote ' + (q.qno || '') + ' voided') === 0;   // older records
  }
  /* Restore a voided quote to the status it had (prevStatus), with the product orders voided with it.
     Returns { ok, status, purchases } or { ok:false, error }. */
  function restoreQuotePlan(q, purchases) {
    if (!q || normStatus(q.status) !== 'void') return { ok: false, error: 'This quote is not void' };
    var st = normStatus(q.prevStatus);
    if (q.prevStatus === undefined || q.prevStatus === null || st === 'void') st = 'draft';
    var purs = (purchases || []).filter(function (p) { return p && sameId(p.qid, q.id) && isCascadeVoid(p, q); });
    return { ok: true, status: st, purchases: purs };
  }
  /* Take the void marks off a product order (mutates and returns it). */
  function clearVoid(rec) {
    if (!rec) return rec;
    delete rec.void; delete rec.voidReason; delete rec.voidedAt; delete rec.voidedBy; delete rec.voidedWithQuote;
    return rec;
  }
  /* The payable total of a quote (saved totals snapshot, else final / sell): the one rule every screen uses. */
  function quotePayable(q) {
    if (!q) return 0;
    var t = q.totals;
    if (t && t.payable !== undefined && t.payable !== null && t.payable !== '' && isFinite(+t.payable)) return round2(+t.payable);
    var v = +q.final;
    if (!isFinite(v) || q.final === null || q.final === undefined || q.final === '') v = +q.sell;
    return isFinite(v) ? round2(v) : 0;
  }
  var TOTALS_KEYS = ['subtotal', 'freight', 'other', 'discount', 'taxable', 'gstRate', 'gst', 'roundOff', 'payable', 'cost'];

  /* ---------- roles: which pages / menu entries a role may use ---------- */
  var ADMIN_PAGES = { users: 1, companies: 1, settings: 1 };      // admin only
  var STAFF_PAGES = { purchase: 1 };                                 // admin + manager (role "user" does not see them)
  function normRole(role) { var r = String(role === null || role === undefined ? '' : role).trim().toLowerCase(); return (r === 'admin' || r === 'manager') ? r : 'user'; }
  function roleCanOpenPage(role, pg) {
    var r = normRole(role);
    if (r === 'admin') return true;
    if (ADMIN_PAGES.hasOwnProperty(pg)) return false;
    if (r === 'manager') return true;
    return !STAFF_PAGES.hasOwnProperty(pg);
  }
  function hiddenPagesForRole(role, pages) {
    return (pages || []).filter(function (pg) { return !roleCanOpenPage(role, pg); });
  }

  /* ---------- ids ---------- */
  /* number inside an id: 3012, '3012', 'p3012' -> 3012; anything else (uuid, long text, huge) -> NaN */
  function idNumber(v) {
    if (typeof v === 'number') return (isFinite(v) && v >= 0 && v < 1e9 && Math.floor(v) === v) ? v : NaN;
    var m = /^[A-Za-z]{0,3}(\d{1,9})$/.exec(String(v === null || v === undefined ? '' : v));
    return m ? parseInt(m[1], 10) : NaN;
  }
  /* highest numeric id anywhere in the given records, including NESTED ids (BOM entries, BOM items,
     purchase items), so the id generator never hands out a number that is already inside a record. */
  function maxNumericId(lists) {
    var max = 0;
    function walk(o, depth) {
      if (!o || typeof o !== 'object' || depth > 8) return;
      if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) walk(o[i], depth + 1); return; }
      if (o.id !== undefined) { var n = idNumber(o.id); if (isFinite(n) && n > max) max = n; }
      for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k) && o[k] && typeof o[k] === 'object') walk(o[k], depth + 1);
    }
    (lists || []).forEach(function (l) { walk(l, 0); });
    return max;
  }

  /* ---------- quote validity / expiry ---------- */
  var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function realDate(y, mo, d) {
    var t = Date.UTC(y, mo - 1, d), x = new Date(t);
    if (isNaN(t) || x.getUTCFullYear() !== y || x.getUTCMonth() !== mo - 1 || x.getUTCDate() !== d) return '';
    return y + '-' + pad(mo, 2) + '-' + pad(d, 2);
  }
  /* An explicit end date inside the validity text: '2026-12-31', '31/12/2026', '31 Dec', '31 December 2026', 'Dec 31'.
     Without a year the first such date on or after the quote date is used. Returns 'YYYY-MM-DD' or ''. */
  function explicitValidityDate(text, quoteDate) {
    var s = String(text === null || text === undefined ? '' : text).trim(), m;
    var qd = parseYmd(quoteDate) === null ? '' : String(quoteDate).slice(0, 10);
    if ((m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) return realDate(+m[1], +m[2], +m[3]);
    if ((m = /(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/.exec(s))) return realDate(+m[3], +m[2], +m[1]);
    var day = null, mon = null, year = null;
    if ((m = /(\d{1,2})(?:st|nd|rd|th)?\s*(?:of\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b[\s,]*(\d{4})?/i.exec(s))) { day = +m[1]; mon = MONTHS[m[2].slice(0, 3).toLowerCase()]; year = m[3] ? +m[3] : null; }
    else if ((m = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\b[\s,]*(\d{4})?/i.exec(s))) { mon = MONTHS[m[1].slice(0, 3).toLowerCase()]; day = +m[2]; year = m[3] ? +m[3] : null; }
    if (day === null) return '';
    if (year !== null) return realDate(year, mon, day);
    if (!qd) return '';
    var y0 = +qd.slice(0, 4), d1 = realDate(y0, mon, day);
    if (d1 && d1 >= qd) return d1;
    return realDate(y0 + 1, mon, day);
  }
  /* '30 Days' -> 30, '2 Weeks' -> 14, '1 Month' -> 30, 45 -> 45, '45' -> 45. Anything else ('ASAP', '31 Dec', '') -> null
     (an explicit date is read by validityEnd, an unknown text means no expiry). */
  function parseValidityDays(v) {
    if (typeof v === 'number') return isFinite(v) && v >= 0 ? Math.round(v) : null;
    var s = String(v === null || v === undefined ? '' : v).trim();
    if (explicitValidityDate(s, '2000-01-01')) return null;
    var m = /(\d+(?:\.\d+)?)\s*([a-z]*)/i.exec(s);
    if (!m) return null;
    var n = parseFloat(m[1]), unit = (m[2] || '').toLowerCase();
    if (unit === '' || /^d(ay|ays)?$/.test(unit)) { /* days */ }
    else if (/^w(k|ks|eek|eeks)?$/.test(unit)) n *= 7;
    else if (/^m(o|on|ons|th|ths|onth|onths)?$/.test(unit)) n *= 30;
    else if (/^y(r|rs|ear|ears)?$/.test(unit)) n *= 365;
    else return null;
    return Math.round(n);
  }
  /* The last valid day of a quote: quote date + relative validity, or the explicit date written in the text. '' = no expiry. */
  function validityEnd(dateStr, validity) {
    if (parseYmd(dateStr) === null) return typeof validity === 'string' ? explicitValidityDate(validity, '') : '';
    var days = parseValidityDays(validity);
    if (days !== null) return addDays(dateStr, days);
    return explicitValidityDate(validity, dateStr);
  }
  /* Days left until the offer expires (0 = last valid day, negative = expired); null if unknown. */
  function daysLeft(dateStr, validity, today) {
    var end = validityEnd(dateStr, validity);
    if (!end || parseYmd(dateStr) === null) return null;
    return daysBetween(today, end);
  }
  /* expiring soon = still valid and within `within` days; already expired quotes are excluded */
  function isExpiringSoon(left, within) {
    return left !== null && left >= 0 && left <= (within === undefined ? 7 : within);
  }

  /* ---------- dashboard maths ---------- */
  /* Weighted markup on cost: (sum sell - sum cost) / sum cost. Rows with no usable cost are skipped. */
  function weightedMarkup(list) {
    var cost = 0, sell = 0, n = 0;
    (list || []).forEach(function (b) {
      if (!b) return;
      var c = +b.cost, s = +b.sell;
      if (!isFinite(c) || !isFinite(s) || c <= 0 || s < 0) return;
      cost += c; sell += s; n++;
    });
    if (!n || cost <= 0) return null;
    return (sell - cost) / cost * 100;
  }
  /* amountOf(q) -> payable total; basisOf(q) -> {cost, sell} */
  function dashStats(quotes, amountOf, basisOf) {
    var live = (quotes || []).filter(function (q) { return normStatus(q.status) !== 'void'; });
    var by = {};
    QUOTE_STATUSES.forEach(function (s) { by[s] = { count: 0, value: 0 }; });
    live.forEach(function (q) {
      var s = normStatus(q.status), a = num(amountOf(q));
      by[s].count++; by[s].value += a;
    });
    var wonCount = by.won.count;
    var wonValue = by.won.value;
    var decided = wonCount + by.lost.count;
    return {
      total: live.length,
      byStatus: by,
      openCount: by.draft.count + by.sent.count,
      pipelineValue: by.draft.value + by.sent.value,          // draft + sent only
      wonCount: wonCount,
      wonValue: wonValue,
      lostCount: by.lost.count,
      winRate: decided ? Math.round(wonCount / decided * 100) : 0,
      avgMarkup: weightedMarkup(live.filter(function (q) {
        var s = normStatus(q.status);
        return s === 'won' || s === 'sent';
      }).map(basisOf))
    };
  }
  /* Won value per month for the last `months` months ending at today's month.
     Uses the date the quote was won (wonAt), never the save date. */
  function monthlyWon(quotes, amountOf, today, months, wonDateOf) {
    var m = /^(\d{4})-(\d{2})/.exec(today || '');
    if (!m) return [];
    var y = +m[1], mo = +m[2] - 1, out = [], idx = {};
    for (var i = months - 1; i >= 0; i--) {
      var d = new Date(Date.UTC(y, mo - i, 1));
      var key = d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1, 2);
      idx[key] = out.length;
      out.push({ key: key, month: d.getUTCMonth(), year: d.getUTCFullYear(), value: 0 });
    }
    (quotes || []).forEach(function (q) {
      var s = normStatus(q.status);
      if (s !== 'won') return;
      var wd = wonDateOf ? wonDateOf(q) : q.wonAt;
      var k = String(wd || '').slice(0, 7);
      if (idx.hasOwnProperty(k)) out[idx[k]].value += num(amountOf(q));
    });
    return out;
  }

  /* ---------- product orders: progress from QUANTITIES (a half-received line counts as partly received) ---------- */
  function purchaseProgress(pur) {
    var ordered = 0, got = 0, lines = 0, done = 0;
    ((pur && pur.items) || []).forEach(function (it) {
      if (!it) return;
      var q = Math.max(0, num(it.qty)), r = Math.min(Math.max(0, num(it.rcvd)), q);
      ordered += q; got += r; lines++;
      if (q > 0 ? r >= q : true) done++;
    });
    ordered = round2(ordered); got = round2(got);
    var pct = ordered > 0 ? Math.floor(got / ordered * 100) : (lines ? 100 : 0);
    var status = ordered > 0 ? (got >= ordered ? 'complete' : got > 0 ? 'partial' : 'pending') : (lines ? 'complete' : 'pending');
    return { ordered: ordered, received: got, pct: pct, status: status, lines: lines, linesDone: done };
  }
  /* A PO is "stale" when the items it was made from changed: same products, brands and quantities (cr/rate included). */
  function quoteItemsSig(q) {
    if (!q) return '';
    var boms = (q.boms && q.boms.length) ? q.boms : [{ qty: 1, items: q.items || [] }];
    return JSON.stringify(boms.map(function (b) {
      return [num(b && b.qty) || 1, ((b && b.items) || []).map(function (i) { return [i.pid, i.bid, num(i.qty), i.cr === undefined || i.cr === null ? null : num(i.cr), i.rate === undefined || i.rate === null ? null : num(i.rate)]; })];
    }));
  }
  function quoteChangedForPO(oldQ, newQ) { return quoteItemsSig(oldQ) !== quoteItemsSig(newQ); }

  /* ---------- who may edit / delete a quote (QA 2, Q2-L9) ---------- */
  /* admin / manager: every quote that is not void. Role user: only its OWN draft (createdBy = user id); old quotes without
     an owner are editable by admin / manager only. */
  function canEditQuote(role, userId, q) {
    if (!q) return false;
    if (normStatus(q.status) === 'void') return false;
    var r = normRole(role);
    if (r === 'admin' || r === 'manager') return true;
    if (normStatus(q.status) !== 'draft') return false;
    return q.createdBy !== undefined && q.createdBy !== null && q.createdBy !== '' && userId !== undefined && userId !== null && String(q.createdBy) === String(userId);
  }
  /* a draft that never had a product order may be deleted completely: admin / manager any, role user its own */
  function canDeleteDraft(role, userId, q, hasPurchases) {
    if (!q || normStatus(q.status) !== 'draft' || hasPurchases) return false;
    return canEditQuote(role, userId, q);
  }

  /* ---------- quote CSV: every money column on its own ---------- */
  var QUOTE_CSV_MONEY = ['Subtotal', 'Freight', 'Other', 'Discount %', 'Discount', 'Taxable', 'GST %', 'GST', 'Round-off', 'Payable'];
  /* [subtotal, freight, other, discount %, discount, taxable, GST %, GST, round-off, payable] from the saved totals; older quotes
     without a snapshot are derived from sell / discAmt / gstAmt / final. */
  function quoteCsvMoney(q, payable) {
    var t = (q && q.totals) || null;
    if (t && isFinite(+t.subtotal)) {
      return [round2(t.subtotal), round2(t.freight), round2(t.other), num(t.discountPct), round2(t.discount), round2(t.taxable),
        t.gstEnabled ? num(t.gstRate) : 0, t.gstEnabled ? round2(t.gst) : 0, round2(t.roundOff), round2(payable)];
    }
    var fr = round2(q && q.freight), ot = round2(q && q.other), sell = round2(q && q.sell);
    var disc = round2(q && q.discAmt), gst = round2(q && q.gstAmt);
    var sub = round2(sell - fr - ot);
    var taxable = round2(sub + fr + ot - disc);
    return [sub, fr, ot, num(q && q.discount), disc, taxable, (q && q.gst) ? num(q.gstRate === undefined ? 18 : q.gstRate) : 0, gst, round2(payable - taxable - gst), round2(payable)];
  }

  /* ---------- partial print label: "Partial quotation: BOM 1 and 3 of 3" ---------- */
  function partialLabel(selected, total) {
    var sel = (selected || []).map(function (i) { return (+i) + 1; }).filter(function (n) { return isFinite(n) && n >= 1; }).sort(function (a, b) { return a - b; });
    var seen = {}; sel = sel.filter(function (n) { if (seen[n]) return false; seen[n] = 1; return true; });
    if (!sel.length || sel.length >= total) return '';
    var list = sel.length === 1 ? String(sel[0]) : sel.slice(0, -1).join(', ') + ' and ' + sel[sel.length - 1];
    return 'Partial quotation: BOM ' + list + ' of ' + total;
  }

  /* ---------- activity log ---------- */
  var LOG_MAX = 1000;
  var MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /* '15 Oct 2026, 14:05' in local time; '' for anything that is not a date */
  function fmtLogTime(iso) {
    var d = new Date(iso);
    if (!iso || isNaN(d.getTime())) return '';
    return pad(d.getDate(), 2) + ' ' + MON3[d.getMonth()] + ' ' + d.getFullYear() + ', ' + pad(d.getHours(), 2) + ':' + pad(d.getMinutes(), 2);
  }
  /* an entry: ISO time + user name (+ the readable text in ts for readers that still show it) */
  function logEntry(msg, userName, now) {
    var d = now instanceof Date ? now : new Date();
    return { msg: String(msg === null || msg === undefined ? '' : msg), at: d.toISOString(), by: String(userName || ''), ts: fmtLogTime(d.toISOString()) };
  }
  /* text under an entry: new entries (at/by) with the year and the user; older ones keep their stored text */
  function logLine(a) {
    if (!a) return '';
    var t = a.at ? fmtLogTime(a.at) : '';
    if (!t) t = String(a.ts === undefined || a.ts === null ? '' : a.ts);
    return t + (a.by ? ' · ' + a.by : '');
  }
  /* put an entry at the top; keep the newest LOG_MAX */
  function pushLog(list, entry) {
    list.unshift(entry);
    if (list.length > LOG_MAX) list.splice(LOG_MAX);
    return list;
  }

  /* ---------- toasts: how long a notification stays (QA 4, Q4-17) ---------- */
  /* errors stay at least 8 s, everything else 3.2 s unless the caller or the setting asks for longer (never shorter than 1.8 s) */
  function toastMs(type, requested, setting) {
    var r = +requested, set = +setting;
    if (type === 'error') return Math.max(8000, isFinite(r) && r > 0 ? r : 0);
    var base = isFinite(r) && r > 0 ? r : (isFinite(set) && set > 0 ? set : 3200);
    return Math.max(1800, base);
  }

  return {
    QUOTE_STATUSES: QUOTE_STATUSES,
    pad: pad, round2: round2,
    ymd: ymd, todayLocal: todayLocal, addDays: addDays, daysBetween: daysBetween,
    normStatus: normStatus,
    formatQuoteNo: formatQuoteNo, quoteNoNum: quoteNoNum, seqForPrefix: seqForPrefix,
    lastQuoteSeq: lastQuoteSeq, nextQuoteNo: nextQuoteNo, compareQuoteNo: compareQuoteNo,
    findQuoteNoClash: findQuoteNoClash, qnoKey: qnoKey, prefixKey: prefixKey,
    getQuoteCounter: getQuoteCounter, migrateQuoteCounters: migrateQuoteCounters, counterAfterSave: counterAfterSave, noteQuoteSaved: noteQuoteSaved,
    financialYear: financialYear, fmtMoney2: fmtMoney2, rupeesInWords: rupeesInWords,
    purchaseReceived: purchaseReceived, canVoidPurchase: canVoidPurchase,
    quoteVoidCheck: quoteVoidCheck, isCascadeVoid: isCascadeVoid, restoreQuotePlan: restoreQuotePlan, quotePayable: quotePayable, clearVoid: clearVoid,
    normRole: normRole, roleCanOpenPage: roleCanOpenPage, hiddenPagesForRole: hiddenPagesForRole, ADMIN_PAGES: ADMIN_PAGES, STAFF_PAGES: STAFF_PAGES,
    idNumber: idNumber, maxNumericId: maxNumericId,
    purchaseProgress: purchaseProgress, quoteItemsSig: quoteItemsSig, quoteChangedForPO: quoteChangedForPO,
    canEditQuote: canEditQuote, canDeleteDraft: canDeleteDraft, QUOTE_CSV_MONEY: QUOTE_CSV_MONEY, quoteCsvMoney: quoteCsvMoney, partialLabel: partialLabel,
    LOG_MAX: LOG_MAX, logEntry: logEntry, fmtLogTime: fmtLogTime, logLine: logLine, pushLog: pushLog, toastMs: toastMs,
    parseValidityDays: parseValidityDays, validityEnd: validityEnd, daysLeft: daysLeft, isExpiringSoon: isExpiringSoon,
    weightedMarkup: weightedMarkup, dashStats: dashStats, monthlyWon: monthlyWon
  };
});
