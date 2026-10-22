/* Archived 2026-10-22 from js/srv-sales.js (invoice mappers, loaders, dashboard figures, create / open / payment / void / restore calls). Not loaded by the app. */
  function invoiceHead(r) {
    var amount = num(r.amount), paid = num(r.paid_amount);
    var inv = { id: r.id, qid: r.quote_id, qno: r.qno || '', no: r.invoice_no, fy: r.fy, date: r.invoice_date, dueDate: r.due_date, customer: r.customer_name || '', title: r.title || '',
      amount: amount, note: r.note || '', status: r.status || 'unpaid', createdAt: r.created_at, updatedAt: r.updated_at, _v: r.updated_at, updated_at: r.updated_at, _srv: true,
      quoteSavedAt: r.quote_saved_at || undefined };
    if (r.void_at) { inv.void = true; inv.status = 'void'; inv.voidReason = r.void_reason || ''; inv.voidedAt = r.void_at; if (r.voided_with_quote !== null && r.voided_with_quote !== undefined) inv.voidedWithQuote = r.voided_with_quote; }
    /* THE INVOICE JSON IS FLAT (db get_invoice / v_invoices): money columns copied from the quote at creation; gst_rate is 0 when the quote had no GST */
    inv.totals = { subtotal: num(r.subtotal), freight: num(r.freight), other: num(r.other_charges), discount: num(r.discount_amount), taxable: num(r.taxable), gstEnabled: num(r.gst_rate) > 0, gstRate: num(r.gst_rate),
      gst: num(r.gst_amount), grand: r.grand_total === undefined ? undefined : num(r.grand_total), roundOff: num(r.round_off), payable: amount };
    if (r.customer_id !== null && r.customer_id !== undefined) inv.customerId = r.customer_id;
    inv.seq = r.seq;
    return inv;
  }
  SS.mapInvoiceRow = function (r) {
    var inv = invoiceHead(r), paid = num(r.paid_amount);
    inv.payments = paid > 0 ? [{ id: 'sum', amount: paid, date: r.invoice_date, mode: 'Total', note: '' }] : [];       /* one synthetic line: the paid sum */
    inv._full = false;
    return inv;
  };
  SS.mapInvoice = function (r) {
    var inv = invoiceHead(r);
    inv.payments = (r.payments || []).map(function (p) {
      var rev = p.reversal_of !== null && p.reversal_of !== undefined;
      var note = rev ? (p.note || '') : [p.reference, p.note].filter(function (x) { return x; }).join(' · ');
      var o = { id: p.id, amount: num(p.amount), date: p.paid_on, mode: p.mode || 'Other', note: note, by: '' };
      if (rev) o.reversalOf = p.reversal_of;
      return o;
    });
    inv._full = true;
    return inv;
  };


/* ---- next section ---- */
  SS.loadInvoices = function () { if (!canSales()) { DB.invoices = []; return Promise.resolve(); } return listAll('invoices').then(function (rows) { DB.invoices = rows.map(SS.mapInvoiceRow); }); };

/* ---- next section ---- */
  SS.dashInv = function () {
    var i = (SS.dash && SS.dash.invoices) || {};
    var pend = num(i.pending_amount), rec = num(i.received_amount);
    return { count: num(i.count), total: r2(pend + rec), pending: pend, received: rec, overdueCount: num(i.overdue_count), overdueAmt: num(i.overdue_amount) };
  };

/* ---- next section ---- */
  /* ====================================================================== */
  /* invoices and payments                                                      */
  /* ====================================================================== */
  SS.putInvoice = function (raw, full) { var inv = full ? SS.mapInvoice(raw) : SS.mapInvoiceRow(raw); upsert(DB.invoices, inv); return inv; };
  SS.createInvoice = function (q) {
    return Store.guard('inv:' + q.id, function () {
      return Store.action('quotes', q.id, 'invoice', { expected_updated_at: q._v }).then(function (raw) {
        var inv = SS.putInvoice(raw, true);
        return Store.get('quotes', q.id).then(function (sq) { SS.putQuote(sq); }, function () {}).then(function () {
          _updateCounts(); toast('Invoice ' + inv.no + ' created'); SS.touch(); go('invoices');
        });
      });
    }).catch(function (e) { SS.fail(e, { what: q.qno, reload: function () { SS.loadQuotes().then(function () { go('quotes'); }); } }); });
  };
  SS.openInvoice = function (id, fn) {
    return Store.get('invoices', id).then(function (raw) { var inv = SS.putInvoice(raw, true); return fn(inv); }, function (e) {
      if (e && e.kind === 'notfound') { toast('That invoice no longer exists. The list was refreshed.', 'warning'); SS.loadInvoices().then(function () { if (PAGE === 'invoices') go('invoices'); }); return; }
      SS.fail(e);
    });
  };
  function afterInvoiceChange(inv, quote) {
    _updateCounts();
    var p = quote ? Store.get('quotes', inv.qid).then(function (sq) { SS.putQuote(sq); }, function () {}) : Promise.resolve();
    return p.then(function () { _refreshInvoiceViews(inv); SS.touch(); });
  }
  SS.addPayment = function (inv, p) {
    return Store.guard('pay:' + inv.id, function () {
      return Store.action('invoices', inv.id, 'payments', p).then(function (raw) {
        var n = SS.putInvoice(raw, true);
        toast('Payment of ₹' + fmt2(p.amount) + ' recorded' + (n.status === 'paid' ? ' — invoice paid' : ''));
        return afterInvoiceChange(n, false);
      });
    }).catch(function (e) { SS.fail(e, { what: inv.no, reload: function () { SS.reloadInvoice(inv.id); } }); });
  };
  SS.reloadInvoice = function (id) { return Store.get('invoices', id).then(function (raw) { var n = SS.putInvoice(raw, true); _refreshInvoiceViews(n); }, function (e) { SS.fail(e); }); };
  SS.reversePayment = function (inv, payId, note) {
    return Store.guard('rev:' + payId, function () {
      return Store.action('payments', payId, 'void', { reason: note }).then(function (raw) {
        var n = SS.putInvoice(raw, true);
        toast('Payment reversed');
        return afterInvoiceChange(n, false).then(function () { openInvoice(n.id); });
      });
    }).catch(function (e) { SS.fail(e, { what: inv.no, reload: function () { SS.reloadInvoice(inv.id); } }); });
  };
  SS.setDue = function (inv, date) {
    return Store.guard('due:' + inv.id, function () {
      return Store.save('invoices', { id: inv.id, due_date: date, note: inv.note || '' }, { expectedUpdatedAt: inv._v })       /* db update_invoice(p_due_date, p_note): a missing note would clear the note */.then(function (raw) { var n = SS.putInvoice(raw, true); return afterInvoiceChange(n, false); });
    }).catch(function (e) { SS.fail(e, { what: inv.no, reload: function () { SS.reloadInvoice(inv.id); } }); SS.reloadInvoice(inv.id); });
  };
  SS.voidInvoice = function (inv, reason) {
    return Store.guard('iv:' + inv.id, function () {
      return Store.action('invoices', inv.id, 'void', { expected_updated_at: inv._v, reason: reason }).then(function (raw) {
        var n = SS.putInvoice(raw, true);
        toast(n.no + ' voided', 2500);
        return afterInvoiceChange(n, true);
      });
    }).catch(function (e) { SS.fail(e, { what: inv.no, reload: function () { SS.reloadInvoice(inv.id); } }); });
  };
  SS.restoreInvoice = function (inv) {
    return Store.guard('ir:' + inv.id, function () {
      return Store.action('invoices', inv.id, 'restore', { expected_updated_at: inv._v }).then(function (raw) {
        var n = SS.putInvoice(raw, true);
        toast(n.no + ' restored', 2500); closeMo();
        return afterInvoiceChange(n, true);
      });
    }).catch(function (e) { SS.fail(e, { what: inv.no, reload: function () { SS.reloadInvoice(inv.id); } }); });
  };


