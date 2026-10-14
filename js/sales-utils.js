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

  var QUOTE_STATUSES = ['draft', 'sent', 'won', 'lost', 'invoiced', 'void'];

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
    paid: 'invoiced', billed: 'invoiced',
    open: 'draft', new: 'draft', pending: 'draft', saved: 'draft'
  };
  /* One lowercase status set: draft, sent, won, lost, invoiced, void. Unknown -> draft. */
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
     'Never reused after delete': the counter only grows. */
  function lastQuoteSeq(counter, quotes, prefix) {
    var max = Math.max(0, parseInt(counter, 10) || 0);
    (quotes || []).forEach(function (q) {
      var n = seqForPrefix(q && q.qno, prefix);
      if (isFinite(n) && n > max) max = n;
    });
    return max;
  }
  function nextQuoteNo(counter, quotes, prefix) {
    var seq = lastQuoteSeq(counter, quotes, prefix) + 1;
    return { seq: seq, no: formatQuoteNo(prefix, seq) };
  }
  /* sort comparator: numeric on the number part, then text */
  function compareQuoteNo(a, b) {
    var na = quoteNoNum(a), nb = quoteNoNum(b);
    if (isFinite(na) && isFinite(nb) && na !== nb) return na - nb;
    var sa = String(a || '').toLowerCase(), sb = String(b || '').toLowerCase();
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  }
  /* is another quote (different id) already using this number? ids compared as strings */
  function findQuoteNoClash(quotes, qno, ownId) {
    var want = String(qno || '').trim().toLowerCase();
    if (!want) return null;
    for (var i = 0; i < (quotes || []).length; i++) {
      var q = quotes[i];
      if (ownId !== undefined && ownId !== null && String(q.id) === String(ownId)) continue;
      if (String(q.qno || '').trim().toLowerCase() === want) return q;
    }
    return null;
  }

  /* ---------- invoice numbers: INV/2026-27/0001 ---------- */
  /* Indian financial year (1 April - 31 March): 2026-04-01 -> '2026-27', 2027-03-31 -> '2026-27' */
  function financialYear(d) {
    var s = (d instanceof Date) ? ymd(d) : String(d || '');
    var m = /^(\d{4})-(\d{2})/.exec(s);
    if (!m) return '';
    var y = +m[1], mo = +m[2];
    var start = mo >= 4 ? y : y - 1;
    return start + '-' + pad((start + 1) % 100, 2);
  }
  function formatInvoiceNo(fy, n) { return 'INV/' + fy + '/' + pad(n, 4); }
  function parseInvoiceNo(no) {
    var m = /^INV\/(\d{4}-\d{2})\/(\d+)$/.exec(String(no || '').trim());
    return m ? { fy: m[1], seq: parseInt(m[2], 10) } : null;
  }
  /* counters = { '2026-27': 12, ... }  (per company). Highest used in this FY, counting void invoices. */
  function lastInvoiceSeq(counters, fy, invoices) {
    var max = Math.max(0, parseInt(counters && counters[fy], 10) || 0);
    (invoices || []).forEach(function (inv) {
      var p = parseInvoiceNo(inv && (inv.no || inv.invno));
      if (p && p.fy === fy && p.seq > max) max = p.seq;
    });
    return max;
  }
  function nextInvoiceNo(counters, fy, invoices) {
    var seq = lastInvoiceSeq(counters, fy, invoices) + 1;
    return { fy: fy, seq: seq, no: formatInvoiceNo(fy, seq) };
  }

  /* ---------- invoice money / status ---------- */
  function invoicePaid(inv) {
    var s = 0;
    ((inv && inv.payments) || []).forEach(function (p) { var a = num(p && p.amount); if (a > 0) s += a; });
    return round2(s);
  }
  function invoiceBalance(inv) {
    return round2(Math.max(0, num(inv && inv.amount) - invoicePaid(inv)));
  }
  /* unpaid | partial | paid | void  (overdue is NOT a status: see isOverdue) */
  function invoiceStatus(inv) {
    if (!inv) return 'unpaid';
    if (inv.void || inv.voided || inv.status === 'void') return 'void';
    var amount = round2(num(inv.amount)), paid = invoicePaid(inv);
    if (amount > 0 && paid >= amount - 0.005) return 'paid';
    if (paid > 0) return 'partial';
    return 'unpaid';
  }
  function defaultDueDate(invDate, days) { return addDays(invDate, days === undefined ? 15 : days); }
  /* Overdue is computed when drawing the page, from the due date and today's date. */
  function isOverdue(inv, today) {
    var st = invoiceStatus(inv);
    if (st === 'paid' || st === 'void') return false;
    if (!inv || !inv.dueDate) return false;
    var d = daysBetween(inv.dueDate, today);
    return d !== null && d > 0 && invoiceBalance(inv) > 0;
  }
  function overdueDays(inv, today) {
    if (!isOverdue(inv, today)) return 0;
    return daysBetween(inv.dueDate, today) || 0;
  }
  /* Bring an invoice from older shapes to the current one (mutates and returns it). */
  function migrateInvoice(inv, today) {
    if (!inv) return inv;
    if (!inv.no && inv.invno) inv.no = inv.invno;
    delete inv.invno;
    inv.amount = round2(num(inv.amount));
    if (!Array.isArray(inv.payments)) {
      inv.payments = [];
      var legacyPaid = num(inv.paidAmt);
      if (!(legacyPaid > 0) && String(inv.status).toLowerCase() === 'paid') legacyPaid = inv.amount;
      if (legacyPaid > 0) inv.payments.push({ id: 'p0', date: inv.paidDate || inv.date || today || '', amount: round2(Math.min(legacyPaid, inv.amount || legacyPaid)), mode: 'Other', note: 'Imported' });
    }
    delete inv.paidAmt;
    if (String(inv.status).toLowerCase() === 'void') inv.void = true;
    if (!inv.dueDate && inv.date) inv.dueDate = defaultDueDate(inv.date, 15);
    inv.status = invoiceStatus(inv);
    return inv;
  }

  /* ---------- quote validity / expiry ---------- */
  /* '30 Days' -> 30, '2 Weeks' -> 14, '1 Month' -> 30, 45 -> 45, 'ASAP' -> null */
  function parseValidityDays(v) {
    if (typeof v === 'number') return isFinite(v) && v >= 0 ? Math.round(v) : null;
    var m = /(\d+(?:\.\d+)?)\s*([a-z]*)/i.exec(String(v === null || v === undefined ? '' : v).trim());
    if (!m) return null;
    var n = parseFloat(m[1]), unit = (m[2] || '').toLowerCase();
    if (/^w/.test(unit)) n *= 7;
    else if (/^m(o|on|onth|onths)?$/.test(unit)) n *= 30;
    else if (/^y/.test(unit)) n *= 365;
    return Math.round(n);
  }
  /* Days left until the offer expires (0 = last valid day, negative = expired); null if unknown. */
  function daysLeft(dateStr, validity, today) {
    var days = parseValidityDays(validity);
    if (days === null || parseYmd(dateStr) === null) return null;
    return daysBetween(today, addDays(dateStr, days));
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
    var wonCount = by.won.count + by.invoiced.count;
    var wonValue = by.won.value + by.invoiced.value;
    var decided = wonCount + by.lost.count;
    return {
      total: live.length,
      byStatus: by,
      openCount: by.draft.count + by.sent.count,
      pipelineValue: by.draft.value + by.sent.value,          // draft + sent only
      wonCount: wonCount,
      wonValue: wonValue,                                      // won + invoiced
      lostCount: by.lost.count,
      winRate: decided ? Math.round(wonCount / decided * 100) : 0,
      avgMarkup: weightedMarkup(live.filter(function (q) {
        var s = normStatus(q.status);
        return s === 'won' || s === 'invoiced' || s === 'sent';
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
      if (s !== 'won' && s !== 'invoiced') return;
      var wd = wonDateOf ? wonDateOf(q) : q.wonAt;
      var k = String(wd || '').slice(0, 7);
      if (idx.hasOwnProperty(k)) out[idx[k]].value += num(amountOf(q));
    });
    return out;
  }

  return {
    QUOTE_STATUSES: QUOTE_STATUSES,
    pad: pad, round2: round2,
    ymd: ymd, todayLocal: todayLocal, addDays: addDays, daysBetween: daysBetween,
    normStatus: normStatus,
    formatQuoteNo: formatQuoteNo, quoteNoNum: quoteNoNum, seqForPrefix: seqForPrefix,
    lastQuoteSeq: lastQuoteSeq, nextQuoteNo: nextQuoteNo, compareQuoteNo: compareQuoteNo,
    findQuoteNoClash: findQuoteNoClash,
    financialYear: financialYear, formatInvoiceNo: formatInvoiceNo, parseInvoiceNo: parseInvoiceNo,
    lastInvoiceSeq: lastInvoiceSeq, nextInvoiceNo: nextInvoiceNo,
    invoicePaid: invoicePaid, invoiceBalance: invoiceBalance, invoiceStatus: invoiceStatus,
    defaultDueDate: defaultDueDate, isOverdue: isOverdue, overdueDays: overdueDays,
    migrateInvoice: migrateInvoice,
    parseValidityDays: parseValidityDays, daysLeft: daysLeft, isExpiringSoon: isExpiringSoon,
    weightedMarkup: weightedMarkup, dashStats: dashStats, monthlyWon: monthlyWon
  };
});
