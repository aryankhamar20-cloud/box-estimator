'use strict';
/* dashboard plugin (API_CONTRACT 3.12): GET dashboard (the cards) and GET activity (the audit log of the company).
 * Figures come from js/sales-utils.js (dashStats, monthlyWon): the same numbers the prototype's dashboard showed.
 *   role user:    quote figures only (no average markup, no invoices); activity is empty
 *   admin/manager: + avg_markup_pct and the invoice cards; activity = every row of api.audit() of the active company
 * Owner of this file: the "S12 dashboard + activity" porting job (add cards here, keep the shapes of the contract).
 */
module.exports.register = function register(api) {
  var SU = api.lib.SalesUtils;

  api.route('GET', 'dashboard', function (c) {
    var u = api.needUser(c), today = api.today(), quotes = api.list(c, 'quotes');
    var st = SU.dashStats(quotes, function (q) { return q.payable; }, function (q) { return { cost: q._c.cost_total, sell: q.subtotal }; });
    var out = { today: today, quotes: { by_status: st.byStatus, total: st.total, open_count: st.openCount, pipeline_value: st.pipelineValue, won_count: st.wonCount, won_value: st.wonValue,
      lost_count: st.lostCount, win_rate: st.winRate, won_by_month: SU.monthlyWon(quotes, function (q) { return q.payable; }, today, 12, function (q) { return q.won_at; }) } };
    if (api.canCost(u)) {
      out.avg_markup_pct = st.avgMarkup === null ? null : api.round2(st.avgMarkup);
      var loc = api.get('invoiceLocal'), live = api.list(c, 'invoices').filter(function (i) { return !i.void_at; }).map(loc);
      var outstanding = 0, paid = 0, od = 0, odv = 0;
      live.forEach(function (i) { paid += SU.invoicePaid(i); outstanding += SU.invoiceBalance(i); if (SU.isOverdue(i, today)) { od++; odv += SU.invoiceBalance(i); } });
      out.invoices = { count: live.length, paid_value: api.round2(paid), outstanding: api.round2(outstanding), overdue_count: od, overdue_value: api.round2(odv) };
    }
    return out;
  });

  api.route('GET', 'activity', function (c) {
    var u = api.needUser(c);
    if (u.role === 'user') return { rows: [], total: 0 };
    var id = api.cid(c);
    var rows = api.state.audit.filter(function (a) { return a.company_id === id && (!c.q.entity || a.entity === c.q.entity) && (!c.q.entity_id || String(a.entity_id) === String(c.q.entity_id)); }).slice().reverse();
    var total = rows.length, lim = Math.min(200, Math.max(1, parseInt(c.q.limit, 10) || 50)), off = Math.max(0, parseInt(c.q.offset, 10) || 0);
    return { rows: rows.slice(off, off + lim), total: total };
  });
};
