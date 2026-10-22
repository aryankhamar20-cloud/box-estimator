/* Archived 2026-10-22 from js/app.js (INVOICES section: create, list, detail, payments, mark paid, void/restore, print). Not loaded by the app. */
/* ══════════════════════════════════════════════════════
   INVOICES
══════════════════════════════════════════════════════ */
function _invFor(q) { return _quoteInvoices(q).filter(function(i){ return !i.void; })[0]; }

function createInv(qid) {
  if (!_needSalesAdmin()) return;
  const q = _byId(DB.quotes, qid); if(!q) return;
  if (q.status === 'void') { toast('This quote is void', 'warning'); return; }
  // One live invoice per quote
  var existing = _invFor(q);
  if (existing) {
    toast('Invoice ' + existing.no + ' already exists for this quote');
    go('invoices');
    return;
  }
  if (q.status !== 'won') { toast('Mark the quote as Won before invoicing', 'warning'); return; }
  var amount = invoiceAmountFor(q);
  if (!(amount > 0)) { toast('The quote total is ₹0 — nothing to invoice', 'warning'); return; }
  if (_serverMode()) { SrvSales.createInvoice(q); return; }      // the server allocates INV/<FY>/<seq> and freezes the amount
  // Number: INV/<financial year>/<seq>. Counter lives with the company data, only grows, void keeps its number.
  _ensureCounters();
  var date = today();
  var fy = SalesUtils.financialYear(date);
  var n = SalesUtils.nextInvoiceNo(DB.counters.invoice, fy, DB.invoices);
  DB.counters.invoice[fy] = n.seq;
  var inv = { id:uid(), no:n.no, fy:fy, qid:q.id, qno:q.qno, customer:q.customer, title:q.title,
    date:date, dueDate:SalesUtils.defaultDueDate(date, 15), amount:amount, payments:[], status:'unpaid', note:'',
    quoteSavedAt:q.savedAt||'',            // the quote content this invoice was made from (a later save makes Restore refuse, QA 2, Q2-H5)
    createdAt:_nowIso(), updatedAt:_nowIso() };
  /* the invoice carries the quote's saved snapshot (sell prices, BOM qty, freight, discount, GST, round-off) for printing */
  var _snap = quoteView(q, {useStored:true});
  inv.totals = _snap.totals; inv.boms = _snap.boms;
  DB.invoices.unshift(inv);
  q.status = 'invoiced'; if (!q.wonAt) q.wonAt = date; q.updatedAt = _nowIso();
  _updateCounts();
  log('Invoice: ' + inv.no + ' — ' + q.customer + ' — ₹' + fmtm(amount));
  toast('Invoice ' + inv.no + ' created');
  persistDB();
  go('invoices');
}
function viewQuoteInvoice(qid) {
  if (!_needPage('invoices')) return;
  var q = _byId(DB.quotes, qid); if (!q) return;
  var inv = _invFor(q) || _quoteInvoices(q)[0];
  if (!inv) { toast('No invoice found for ' + q.qno, 'warning'); return; }
  go('invoices');
  openInvoice(inv.id);
}

function _syncInv(inv) { inv.status = SalesUtils.invoiceStatus(inv); inv.updatedAt = _nowIso(); }
// what to show for an invoice: derived status, plus overdue computed now
function _invView(inv) {
  var st = SalesUtils.invoiceStatus(inv), t = today();
  return { status: st, paid: SalesUtils.invoicePaid(inv), balance: SalesUtils.invoiceBalance(inv),
           overdue: SalesUtils.isOverdue(inv, t), overdueDays: SalesUtils.overdueDays(inv, t) };
}
function _invBadges(v) {
  return stBadge('invoice', v.status) + (v.overdue ? ' <span class="badge badge-danger" title="Past due date">Overdue '+Safe.num(v.overdueDays,0)+'d</span>' : '');
}

function rInvoices() {
  var canAdmin = _canSalesAdmin();
  var _invF = invFilter || 'all', _invS = invSearch || '';
  var voidCount = DB.invoices.filter(function(i){return i.void;}).length;
  var live = _liveInvoices();
  var views = {}; DB.invoices.forEach(function(i){ views[i.id] = _invView(i); });

  if (!DB.invoices.length) return '<div class="o_view_nocontent o_view_nocontent_card">'+
    '<div class="o_view_nocontent_title">No invoices yet</div>'+
    '<div class="o_nocontent_help">Mark a quote as Won, then generate an invoice from Quotes.</div>'+
    '<button class="btn btn-secondary mt3" onclick="go(\'quotes\')">View Quotes</button></div>';

  // Pending = sum of balances, Received = sum of payments (void invoices are left out)
  var pending  = live.reduce(function(s,i){return s+views[i.id].balance;},0);
  var received = live.reduce(function(s,i){return s+views[i.id].paid;},0);
  var overdueL = live.filter(function(i){return views[i.id].overdue;});
  var overdueAmt = overdueL.reduce(function(s,i){return s+views[i.id].balance;},0);
  var paidCount = live.filter(function(i){return views[i.id].status==='paid';}).length;

  var kpiRow = '<div class="o_scorecard_grid mb4">'+
    '<div class="o_scorecard"><div class="o_scorecard_label" data-info="Total Invoices">Total Invoices</div><div class="o_scorecard_value">'+live.length+'</div><div class="o_scorecard_sub"><span class="badge badge-success">'+paidCount+' paid</span></div></div>'+
    '<div class="o_scorecard"><div class="o_scorecard_label" data-info="Pending">Pending</div><div class="o_scorecard_value">₹'+fmt2(pending)+'</div><div class="o_scorecard_sub"><span class="badge badge-warning">balance due</span></div></div>'+
    '<div class="o_scorecard"><div class="o_scorecard_label" data-info="Received">Received</div><div class="o_scorecard_value is-pos">₹'+fmt2(received)+'</div><div class="o_scorecard_sub"><span class="badge badge-success">collected</span></div></div>'+
    '<div class="o_scorecard"><div class="o_scorecard_label" data-info="Overdue">Overdue</div><div class="o_scorecard_value'+(overdueL.length?' is-neg':'')+'">'+overdueL.length+'</div>'+(overdueL.length?'<div class="o_scorecard_sub"><span class="badge badge-danger">₹'+fmt2(overdueAmt)+'</span></div>':'')+'</div>'+
  '</div>';

  var afs = [];
  if (_invF!=='all') afs.push({label:'Status: '+_invF, remove:"invFilter='all';go('invoices')"});
  if (_invS)         afs.push({label:'Search: '+_invS, remove:"invSearch='';go('invoices')"});
  if (invShowVoid)   afs.push({label:'Showing void', remove:"invShowVoid=false;go('invoices')"});

  var searchBar = _osbHtml({
    id:'inv-osb', val:_invS, placeholder:'Search invoice no, customer, quote…',
    onInput:"invSearch=this.value;go('invoices')",
    onClear:"invSearch='';go('invoices')",
    activeFilters:afs,
    filters:[
      {label:'Unpaid',  action:"invFilter='unpaid';go('invoices')",  active:_invF==='unpaid'},
      {label:'Partial', action:"invFilter='partial';go('invoices')", active:_invF==='partial'},
      {label:'Paid',    action:"invFilter='paid';go('invoices')",    active:_invF==='paid'},
      {label:'Overdue', action:"invFilter='overdue';go('invoices')", active:_invF==='overdue'},
      {label:'Show void ('+voidCount+')', action:"invShowVoid=!invShowVoid;go('invoices')", active:invShowVoid},
    ],
    groupBys:[],
    sortBys:[
      {label:'Date (Newest)', action:"invSort='date';invSortDir=-1;go('invoices')",   active:invSort==='date'&&invSortDir===-1, dir:'desc'},
      {label:'Date (Oldest)', action:"invSort='date';invSortDir=1;go('invoices')",    active:invSort==='date'&&invSortDir===1,  dir:'asc'},
      {label:'Amount (high to low)', action:"invSort='amount';invSortDir=-1;go('invoices')", active:invSort==='amount', dir:'desc'},
      {label:'Due date',      action:"invSort='dueDate';invSortDir=1;go('invoices')", active:invSort==='dueDate', dir:'asc'},
      {label:'Customer A to Z', action:"invSort='customer';invSortDir=1;go('invoices')",active:invSort==='customer'},
    ]
  });

  var inScope = DB.invoices.filter(function(i){ return invShowVoid || !i.void; });
  var tabs = '<div class="inv-tabs mb2" role="group" aria-label="Filter invoices by status">'+
    ['all','unpaid','partial','paid','overdue'].map(function(s){
      var cnt = s==='all' ? inScope.length : s==='overdue' ? inScope.filter(function(i){return views[i.id].overdue;}).length : inScope.filter(function(i){return views[i.id].status===s;}).length;
      return '<button type="button" class="inv-tab'+(_invF===s?' on':'')+'" aria-pressed="'+(_invF===s?'true':'false')+'" onclick="invFilter=\''+Safe.js(s)+'\';go(\'invoices\')">'+esc(stLabel(s))+' ('+cnt+')</button>';
    }).join('')+'</div>';

  var invList = inScope.filter(function(i){
    var v = views[i.id];
    if (_invF==='overdue') { if (!v.overdue) return false; }
    else if (_invF!=='all' && v.status!==_invF) return false;
    if (_invS && ![(i.no||''),(i.customer||''),(i.qno||''),(i.title||'')].join(' ').toLowerCase().includes(_invS.toLowerCase())) return false;
    return true;
  }).sort(function(a,b){
    var av, bv;
    if (invSort==='amount') { av=+a.amount||0; bv=+b.amount||0; }
    else if (invSort==='customer') { av=String(a.customer||'').toLowerCase(); bv=String(b.customer||'').toLowerCase(); }
    else if (invSort==='dueDate') { av=String(a.dueDate||''); bv=String(b.dueDate||''); }
    else { av=String(a.date||'')+'|'+String(a.createdAt||''); bv=String(b.date||'')+'|'+String(b.createdAt||''); }
    return invSortDir*(av<bv?-1:av>bv?1:0);
  });

  var tableRows = invList.length ? invList.map(function(inv){
    var v = views[inv.id], id = esc(inv.id);
    var icu = String(inv.customer||'—'), isub = (inv.qno||'')+(inv.title?' · '+inv.title:'');
    var ial = [];
    if (canAdmin && (v.status==='unpaid'||v.status==='partial')) ial.push({i:'check',l:'Mark paid (full balance)',f:'markInvoicePaid',c:'',t:'Mark Paid'});
    ial.push({i:'print',l:'Print invoice',f:'printInv'});
    return '<tr class="cr'+(inv.void?' row-void':'')+'" tabindex="0" role="link" onclick="openInvoice(this.dataset.id)" data-id="'+id+'">'+
      '<td class="cr-no"><span class="mono fw6 text-primary'+(inv.void?' tx-strike':'')+'">'+esc(inv.no||inv.id)+'</span><div class="tx-xs tx-m">'+esc(fmtDate(inv.date)||'')+'</div></td>'+
      '<td class="ell cr-cu"><div class="fw6 ell" title="'+esc(icu)+'">'+esc(icu)+'</div><div class="tx-xs tx-m ell" title="'+esc(isub)+'">'+esc(isub)+'</div></td>'+
      '<td class="td-num fw6 cr-am">₹'+fmt2(inv.amount||0)+'</td>'+
      '<td class="td-num cr-pd">₹'+fmt2(v.paid)+'</td>'+
      '<td class="td-num fw6 cr-bl" data-l="Balance">₹'+fmt2(v.balance)+'</td>'+
      '<td class="td-c cr-st">'+_invBadges(v)+'</td>'+
      '<td class="tx-sm tx-m cr-du" data-l="Due">'+esc(fmtDate(inv.dueDate)||'—')+'</td>'+
      '<td class="td-c no-wrap cr-ac">'+rowActions(inv.id, ial, 'Actions for invoice '+(inv.no||''))+'</td>'+
    '</tr>';
  }).join('') :
  '<tr class="empty-row"><td colspan="8"><div class="o_view_nocontent o_view_nocontent_inline">'+
    '<div class="o_view_nocontent_title">No matching invoices</div>'+
    ((afs.length||_invF!=='all')?'<button class="btn btn-secondary mt2" onclick="invFilter=\'all\';invSearch=\'\';invShowVoid=false;go(\'invoices\')">Clear filters</button>':'')+
  '</div></td></tr>';

  var toolbar = '<div class="list-toolbar">'+searchBar+
    '<span class="list-count">'+invList.length+(invList.length!==DB.invoices.length?' of '+DB.invoices.length:'')+' invoices</span>'+
    '<button class="btn btn-secondary" onclick="exportInvoicesCSV()" title="Export" aria-label="Export invoices to CSV">'+svgIcon('doc')+'</button>'+
  '</div>';

  return '<div class="mod-wrap">'+kpiRow+tabs+toolbar+
    '<div class="o_card o_card_flush"><div class="tbl-scroll">'+
      '<table class="mod-table cards inv-table o_list_table">'+
        '<thead><tr>'+
          '<th scope="col">Invoice #</th><th scope="col">Customer / Quote</th>'+
          '<th scope="col" class="td-num">Amount</th><th scope="col" class="td-num">Paid</th><th scope="col" class="td-num">Balance</th><th scope="col" class="td-c">Status</th>'+
          '<th scope="col">Due</th><th scope="col" class="td-c">Actions</th>'+
        '</tr></thead>'+
        '<tbody>'+tableRows+'</tbody>'+
      '</table></div></div></div>';
}

/* ── Invoice detail (formatted view, payments, void) ───────────────── */
var _openInvId = null;
var PAY_MODES = ['Cash','UPI','Bank Transfer','Cheque','Card','Other'];

function _invDetailHtml(inv) {
  var v = _invView(inv), canAdmin = _canSalesAdmin(), id = esc(inv.id);
  var q = _byId(DB.quotes, inv.qid);
  var kv = function(label, val) { return '<div><div class="kv-l">'+esc(label)+'</div><div class="kv-v">'+Safe.raw(val)+'</div></div>'; };   // val is markup built at the call sites (esc() on every value)
  // a payment is never deleted: a REVERSAL (negative line with a note) cancels it. Both stay visible.
  var pays = (inv.payments||[]).map(function(p){
    var rev = SalesUtils.isReversal(p), reversed = !rev && !!SalesUtils.reversalOf(inv, p);
    var tag = rev ? ' <span class="badge badge-danger">Reversal</span>' : reversed ? ' <span class="badge badge-secondary">Reversed</span>' : '';
    var amtCls = rev ? ' text-danger' : reversed ? ' tx-strike op60' : '';
    return '<tr'+(rev?' class="row-rev"':'')+'>'+
      '<td>'+esc(fmtDate(p.date)||'')+'</td><td>'+esc(p.mode||'')+tag+'</td><td class="tx-sm">'+esc(p.note||'')+'</td>'+
      '<td class="td-num fw6'+amtCls+'">'+(rev?'−':'')+'₹'+fmt2(Math.abs(+p.amount||0))+'</td>'+
      '<td class="td-c">'+((canAdmin&&!inv.void&&!rev&&!reversed)?'<button class="btn btn-secondary btn-sm text-danger" data-id="'+esc(id)+'" data-pid="'+esc(p.id)+'" onclick="reversePayment(this.dataset.id,this.dataset.pid)" title="Reverse this payment (a note is required)" aria-label="Reverse payment">'+svgIcon('restore')+'Reverse</button>':'')+'</td>'+
    '</tr>';
  }).join('');
  var payForm = (canAdmin && !inv.void && v.balance > 0) ?
    '<div class="pay-form">'+
      '<div class="fw6 mb2">Add payment</div>'+
      '<div class="auto-grid auto-grid-120">'+
        '<div><label class="form-label" for="pay-date">Date</label><input id="pay-date" type="date" value="'+esc(today())+'"></div>'+
        '<div><label class="form-label" for="pay-amt">Amount ₹</label><input id="pay-amt" type="number" min="0" step="0.01" value="'+v.balance.toFixed(2)+'"></div>'+
        '<div><label class="form-label" for="pay-mode">Mode</label><select id="pay-mode">'+PAY_MODES.map(function(m){return '<option>'+esc(m)+'</option>';}).join('')+'</select></div>'+
        '<div><label class="form-label" for="pay-note">Note</label><input id="pay-note" maxlength="120" placeholder="Reference / cheque no."></div>'+
      '</div>'+
      '<div class="mt3"><button class="btn btn-primary" data-id="'+esc(id)+'" onclick="addInvPayment(this.dataset.id)">Add payment</button></div>'+
    '</div>' : '';
  return '<div class="flex ic g3 wrap mb3">'+
      '<span class="mono inv-no">'+esc(inv.no)+'</span>'+_invBadges(v)+
    '</div>'+
    '<div class="auto-grid auto-grid-160 mb4">'+
      kv('Customer', esc(inv.customer||'—'))+
      kv('Quote', esc(inv.qno||'—'))+
      kv('Project / Title', esc(inv.title||'—'))+
      kv('Invoice date', esc(fmtDate(inv.date)||'—'))+
      kv('Due date', (canAdmin&&!inv.void) ? '<input type="date" value="'+esc(inv.dueDate||'')+'" data-id="'+esc(id)+'" onchange="setInvDue(this.dataset.id,this.value)" aria-label="Due date (shown as '+esc(fmtDate(inv.dueDate)||'dd/mm/yyyy')+')">' : esc(fmtDate(inv.dueDate)||'—'))+
    '</div>'+
    '<div class="gr3 g2 mb4">'+
      '<div class="o_card p3 tx-c"><div class="tx-xs tx-m">Invoice amount</div><div class="mono amt-lg">₹'+fmt2(inv.amount)+'</div></div>'+
      '<div class="o_card p3 tx-c"><div class="tx-xs tx-m">Received</div><div class="mono amt-lg text-success">₹'+fmt2(v.paid)+'</div></div>'+
      '<div class="o_card p3 tx-c"><div class="tx-xs tx-m">Balance</div><div class="mono amt-lg '+(v.balance>0?'or':'text-success')+'">₹'+fmt2(v.balance)+'</div></div>'+
    '</div>'+
    '<div class="fw6 mb2">Payments ('+(inv.payments||[]).length+')</div>'+
    ((inv.payments||[]).length ?
      '<div class="tbl-scroll"><table class="mod-table o_list_table"><thead><tr><th scope="col">Date</th><th scope="col">Mode</th><th scope="col">Note</th><th scope="col" class="td-num">Amount</th><th scope="col"></th></tr></thead><tbody>'+pays+'</tbody></table></div>' :
      '<div class="tx-sm tx-m p2">No payments recorded yet.</div>')+
    payForm+
    (inv.void ? '<div class="alert alert-info mt3"><b>Void</b>'+(inv.voidReason?': '+esc(inv.voidReason):'')+(inv.voidedAt?' ('+esc(fmtDate(String(inv.voidedAt).slice(0,10)))+(inv.voidedBy?', '+esc(inv.voidedBy):'')+')':'')+'. The number '+esc(inv.no)+' is kept and will not be reused.</div>' : '');
}
function openInvoice(id) {
  if (!_needPage('invoices')) return;
  if (_serverMode()) { SrvSales.openInvoice(id, _openInvoiceDlg); return; }       // the whole invoice with its payments, fresh from the server
  var inv = _byId(DB.invoices, id); if (!inv) return;
  _openInvoiceDlg(inv);
}
function _openInvoiceDlg(inv) {
  _openInvId = inv.id;
  var canAdmin = _canSalesAdmin();
  openMo('Invoice ' + inv.no, _invDetailHtml(inv), null);
  _moFooter('<button class="btn btn-secondary" onclick="closeMo()">Close</button>'+
    '<button class="btn btn-secondary" data-id="'+esc(inv.id)+'" onclick="printInv(this.dataset.id)">'+svgIcon('print',13)+' Print</button>'+
    ((canAdmin && !inv.void) ? '<button class="btn btn-secondary btn-text-danger" data-id="'+esc(inv.id)+'" onclick="voidInvoice(this.dataset.id)">'+svgIcon('void',13)+' Void invoice</button>' : '')+
    ((inv.void && _isAdmin()) ? '<button class="btn btn-secondary" data-id="'+esc(inv.id)+'" onclick="restoreInvoice(this.dataset.id)">'+svgIcon('restore',13)+' Restore invoice</button>' : ''));
  setTimeout(function(){ setMoSize('md'); }, 30);
}
function _refreshInvoiceViews(inv) {
  if (!_serverMode()) persistDB();
  _updateCounts();
  if (_openInvId !== null && _eqId(_openInvId, inv.id) && document.getElementById('mo').classList.contains('on')) {
    var b = document.getElementById('mo-b'); if (b) b.innerHTML = _invDetailHtml(inv);
  }
  if (PAGE === 'invoices') go('invoices');
  if (PAGE === 'dash') go('dash');
}
function addInvPayment(id) {
  if (!_needSalesAdmin()) return;
  var inv = _byId(DB.invoices, id); if (!inv || inv.void) return;
  var date = (document.getElementById('pay-date')||{}).value || today();
  var amt  = SalesUtils.round2((document.getElementById('pay-amt')||{}).value);
  var mode = (document.getElementById('pay-mode')||{}).value || 'Other';
  var note = String((document.getElementById('pay-note')||{}).value || '').trim();
  var chk  = SalesUtils.checkPayment(inv, amt);
  if (!chk.ok) { toast(chk.error + (chk.balance !== undefined ? ' (₹' + fmt2(chk.balance) + ')' : ''), 'warning'); return; }
  if (_serverMode()) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today() || date < String(inv.date || '')) { toast('The payment date must be between the invoice date and today', 'warning'); return; }
    SrvSales.addPayment(inv, {paid_on: date, amount: amt, mode: mode, note: note.slice(0, 300)}); return;
  }
  inv.payments = inv.payments || [];
  inv.payments.push({ id:SalesUtils.nextPaymentId(inv), date:date, amount:amt, mode:mode, note:note, by:_userName() });   // id unique inside the invoice
  _syncInv(inv);
  log('Payment ₹' + fmt2(amt) + ' on ' + inv.no + ' (' + inv.status + ')');
  toast('Payment of ₹' + fmt2(amt) + ' recorded' + (inv.status === 'paid' ? ' — invoice paid' : ''));
  _refreshInvoiceViews(inv);
}
// Reverse a recorded payment: adds a negative line (note required, admin / manager). Nothing is deleted.
function reversePayment(id, pid) {
  if (!_needSalesAdmin()) return;
  var inv = _byId(DB.invoices, id); if (!inv || inv.void) return;
  var pre = SalesUtils.buildReversal(inv, pid, 'check', today(), _userName());
  if (!pre.ok) { toast(pre.error, 'warning'); return; }
  var p = SalesUtils.findPayment(inv, pid);
  _reasonDialog({
    title: 'Reverse payment',
    intro: 'Reverse the payment of <b>₹' + fmt2(p.amount) + '</b> (' + esc(fmtDate(p.date) || '') + ', ' + esc(p.mode || '') + ') on invoice <b>' + esc(inv.no) + '</b>?<br>' +
      'The payment stays on record; a negative line cancels it and the balance goes back up.',
    label: 'Note (required)', ph: 'Why is it reversed? e.g. cheque bounced, entered twice', okLabel: 'Reverse payment',
    cancelAction: 'closeMo();openInvoice(_openInvId)',
    onOk: function(note) {
      var r = SalesUtils.buildReversal(inv, pid, note, today(), _userName());
      if (!r.ok) { toast(r.error, 'warning'); openInvoice(inv.id); return; }
      if (_serverMode()) { SrvSales.reversePayment(inv, pid, note); return; }
      inv.payments.push(r.entry);
      _syncInv(inv);
      log('Payment reversed on ' + inv.no + ': ₹' + fmt2(p.amount) + ' — ' + r.entry.note);
      toast('Payment of ₹' + fmt2(p.amount) + ' reversed');
      _refreshInvoiceViews(inv);
      openInvoice(inv.id);
    }
  });
}
function markInvoicePaid(id) {
  if (!_needSalesAdmin()) return;
  var inv = _byId(DB.invoices, id); if (!inv || inv.void) return;
  var bal = SalesUtils.invoiceBalance(inv);
  if (!(bal > 0)) { toast('Invoice is already paid'); return; }
  /* one click must not book money: name the invoice, the person and the amount first */
  askConfirm('Record the full balance of ₹' + fmtm(bal) + ' as paid on invoice ' + inv.no + (inv.customer ? ' (' + inv.customer + ')' : '') + '?\nThe payment is booked as "Other" with the note "Marked paid". It can be reversed from the invoice afterwards.',
    {title:'Mark invoice paid', okLabel:'Mark paid'}, function(){ _markInvoicePaidGo(inv.id); });
}
function _markInvoicePaidGo(id) {
  var inv = _byId(DB.invoices, id); if (!inv || inv.void) return;
  var bal = SalesUtils.invoiceBalance(inv);
  if (!(bal > 0)) { toast('Invoice is already paid'); return; }
  if (_serverMode()) { SrvSales.addPayment(inv, {paid_on: today(), amount: bal, mode: 'Other', note: 'Marked paid'}); return; }
  inv.payments = inv.payments || [];
  inv.payments.push({ id:SalesUtils.nextPaymentId(inv), date:today(), amount:bal, mode:'Other', note:'Marked paid', by:_userName() });
  _syncInv(inv);
  log('Invoice ' + inv.no + ' marked paid (₹' + fmt(bal) + ')');
  toast('Invoice ' + inv.no + ' marked paid');
  _refreshInvoiceViews(inv);
}
function setInvDue(id, val) {
  if (!_needSalesAdmin()) return;
  var inv = _byId(DB.invoices, id); if (!inv || inv.void) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) { toast('Pick a valid due date', 'warning'); return; }
  if (val < String(inv.date || '')) { toast('The due date cannot be before the invoice date', 'warning'); _refreshInvoiceViews(inv); return; }
  if (_serverMode()) { SrvSales.setDue(inv, val); return; }
  inv.dueDate = val; inv.updatedAt = _nowIso();
  _refreshInvoiceViews(inv);
}
function voidInvoice(id) {
  if (!_needSalesAdmin()) return;
  var inv = _byId(DB.invoices, id); if (!inv || inv.void) return;
  if (SalesUtils.invoicePaid(inv) > 0) {
    _infoDialog('Cannot void ' + inv.no,'This invoice has <b>₹' + fmt2(SalesUtils.invoicePaid(inv)) + '</b> received. An invoice with money received cannot be voided; reverse the payments first if they were entered by mistake.');
    return;
  }
  _reasonDialog({
    title: 'Void invoice',
    intro: 'Void invoice <b>' + esc(inv.no) + '</b> (' + esc(inv.customer||'—') + ', ₹' + fmt(inv.amount) + ')? The number stays on record and is never reused. The quote goes back to Won.',
    okLabel: 'Void invoice',
    onOk: function(reason) {
      if (_serverMode()) { SrvSales.voidInvoice(inv, reason); return; }
      _voidInvoiceRec(inv, reason);
      var q = _byId(DB.quotes, inv.qid);
      if (q && q.status === 'invoiced' && !_invFor(q)) { q.status = 'won'; q.updatedAt = _nowIso(); }
      log('Voided invoice ' + inv.no + ' — ' + reason);
      _refreshInvoiceViews(inv);
      toast(inv.no + ' voided', 2500);
    }
  });
}


/* Invoice print: built from the invoice's saved snapshot (sell prices, BOM qty, freight, discount, GST, round off).
   Falls back to the linked quote's snapshot; never reads live cost rates or today's price matrix. */
function printInv(id) {
  if (!_needPage('invoices')) return;
  if (_serverMode()) {                      // printed from the SAVED invoice and its saved quote
    Store.get('invoices', id).then(function(raw){
      var inv = SrvSales.mapInvoice(raw);
      return Store.get('quotes', inv.qid).then(function(sq){ var q = SrvSales.putQuote(sq); if (Math.abs(invoiceAmountFor(q) - inv.amount) > 0.004) q = null; _printInvDoc(inv, q); }, function(){ _printInvDoc(inv, null); });
    }, function(e){ SrvSales.fail(e); });
    return;
  }
  var inv = DB.invoices.find(function(i){return i.id==id;}); if(!inv) return;
  _printInvDoc(inv, _byId(DB.quotes, inv.qid));
}
function _printInvDoc(inv, q) {

  var boms = null, T = null;
  if (inv.boms && inv.boms.length && inv.totals) { boms = inv.boms; T = inv.totals; }
  else if (q) { var qv = quoteView(q, {useStored:true}); boms = qv.boms; T = qv.totals; }

  var tableHtml;
  if (boms && T) {
    tableHtml = '<div class="sec-hdr" style="margin-top:0">Invoice</div>' + priceTableHtml(boms, T) +
      '<div style="height:18px"></div>' + detailHtml(boms, T, 'Annexure — Component Detail');
  } else {
    /* old invoice without a snapshot: only the amount is known */
    tableHtml = '<div class="sec-hdr" style="margin-top:0">Invoice Summary</div><div class="sec-body"><table><tbody>' +
      '<tr style="background:var(--d-brand)"><td style="padding:14px 18px;color:var(--d-white);font-weight:800;font-size:15px">INVOICE TOTAL</td>' +
      '<td style="padding:14px 18px;text-align:right;font-family:monospace;font-size:22px;font-weight:900;color:var(--d-white)">₹' + fmtm(inv.amount) + '</td></tr></tbody></table></div>';
  }

  var body =
    '<div class="pg">' +
    printCoHeader() +
    '<div style="display:flex;justify-content:flex-end;align-items:flex-start;margin-bottom:20px">' +
      '<div class="doc-block">' +
        '<div class="doc-ttl">INVOICE</div>' +
        '<div class="doc-no">' + esc(inv.no) + '</div>' +
        '<div class="doc-meta">Date: ' + esc(fmtDate(inv.date)||'') + '</div>' +
        '<div class="doc-meta">Against: ' + esc(inv.qno) + '</div>' +
      '</div>' +
    '</div>' +
    '<div class="meta">' +
      '<div class="mc"><div class="mc-lbl">Customer / Firm</div><div class="mc-val">' + esc(inv.customer||'—') + '</div></div>' +
      '<div class="mc"><div class="mc-lbl">Product / Project</div><div class="mc-val">' + esc(inv.title||'—') + '</div></div>' +
      '<div class="mc"><div class="mc-lbl">Invoice No.</div><div class="mc-val">' + esc(inv.no) + '</div></div>' +
      '<div class="mc"><div class="mc-lbl">Status</div><div class="mc-val">' + esc(inv.status||'unpaid') + '</div></div>' +
    '</div>' +
    tableHtml +
    (q
      ? '<div class="terms">' +
          '<b>Payment Terms:</b> ' + esc(q.terms||'As agreed') + '<br>' +
          '<b>Delivery:</b> '      + esc(q.delivery||'As agreed') + '<br>' +
          '<b>Note:</b> '          + esc(CO.noteDefault||'Thank you for your business.') +
        '</div>'
      : '') +
    printFooter() +
    '</div>';
  _openPrintWindow('Invoice ' + (inv.no == null ? '' : inv.no), printCss(), body, '⚠ Popup blocked — allow popups and retry');
}


/* ══════════════════════════════════════════════════════
   COLUMN RESIZING
══════════════════════════════════════════════════════ */
