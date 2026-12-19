/* Box Estimator - sales documents on the server (Phase 3, steps S9 quotes, S11 product orders, S12 dashboard + activity).
 *
 * Runs ONLY when Store.mode === 'server'. In local mode (developer PC) nothing here is called and js/app.js behaves as before.
 * The screens of js/app.js keep their in-memory shapes (DB.quotes / DB.purchases, BLD): this file maps what the server sends
 * into those shapes, and every change goes to the server first. A screen shows the SERVER's record after a save, never its own guess.
 *
 *   quotes      list rows (light, no BOMs) are read after login / company switch; a quote is fetched whole (Store.get) every time it is
 *               opened, edited, cloned or printed, so the numbers on the screen, and in the print are the saved ones.
 *   money       computed by the database. Admin / manager: js/totals.js is the live preview in the builder (they hold cost). Role user holds
 *               no cost: the builder shows a provisional figure from the sell rates and Store.preview() (debounced, newest wins) replaces it.
 *   numbers     Q-0001, PO/2026-27/0001 are allocated by the server at the first save; the builder shows "auto".
 *   drafts      the autosave goes to the server draft (per person and company); a local copy is the fallback when the server cannot be reached.
 * Every value that reaches the page goes through the escaping helpers of js/app.js (esc / Safe.*). No cost or markup is requested for a role without it.
 */
(function (root) {
  'use strict';

  var SS = {};
  var SL = root.SalesUtils;

  function on() { return typeof Store !== 'undefined' && Store && Store.mode === 'server'; }
  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function num(v, d) { var n = +v; return (v === null || v === undefined || v === '' || !isFinite(n)) ? (d === undefined ? 0 : d) : n; }
  function r2(v) { return SL.round2(v); }
  function str(v, max) { var s = v === null || v === undefined ? '' : String(v); s = s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''); return max ? s.slice(0, max) : s; }
  function canCost() { return typeof _canViewCost === 'function' && _canViewCost(); }
  function canSales() { return typeof _canSalesAdmin === 'function' && _canSalesAdmin(); }
  /* IST calendar day of a timestamp (the database groups by Asia/Kolkata) */
  function istDay(ts) {
    if (!ts) return '';
    var d = new Date(ts); if (isNaN(d.getTime())) return String(ts).slice(0, 10);
    return new Date(d.getTime() + 19800000).toISOString().slice(0, 10);
  }
  /* master ids: the DB.products / DB.brands record's own id (whatever type the masters job uses) when it is there, else the raw server id */
  function masterId(list, id) {
    var l = list || [];
    for (var i = 0; i < l.length; i++) if (l[i] && String(l[i].id) === String(id)) return l[i].id;
    return id;
  }
  function idOut(v) { return (typeof v === 'string' && /^[1-9]\d{0,17}$/.test(v)) ? Number(v) : v; }
  function sameDay(a, b) { return String(a || '').slice(0, 10) === String(b || '').slice(0, 10); }

  /* ====================================================================== */
  /* mappers: server record -> the shapes of js/app.js                         */
  /* ====================================================================== */
  function headerTotals(r, cost) {
    var sub = num(r.subtotal), fr = num(r.freight), ot = num(r.other_charges), disc = num(r.discount_amount);
    var base = r.discount_base === 'gross' ? r2(sub + fr + ot) : sub;
    var pct = r.discount_type === 'percent' ? num(r.discount_value) : (base > 0 ? r2(Math.min(disc, base) / base * 100) : 0);
    var T = { lines: [], subtotal: sub, freight: fr, other: ot, discount: disc, discountType: r.discount_type === 'amount' ? 'amount' : 'percent', discountPct: pct,
      taxable: num(r.taxable), gstEnabled: !!r.gst_enabled, gstRate: num(r.gst_rate, 18), gst: num(r.gst_amount),
      grand: r.grand_total === undefined ? r2(num(r.payable) - num(r.round_off)) : num(r.grand_total), roundOff: num(r.round_off), payable: num(r.payable) };
    if (cost) T.cost = num(cost.cost_total);
    return T;
  }
  function quoteHead(r) {
    var cost = isObj(r.cost) ? r.cost : null;
    var q = {
      id: r.id, qno: r.qno, status: SL.normStatus(r.status || 'draft'), title: r.title || '', customer: r.customer_name || '', customerSnap: isObj(r.customer_snapshot) ? r.customer_snapshot : null, project: r.project || '', site: r.site || '',
      date: r.quote_date || '', terms: r.terms || '', delivery: r.delivery || '', validity: r.validity || '', note: r.note || '',
      freight: num(r.freight), other: num(r.other_charges), gst: !!r.gst_enabled, gstRate: num(r.gst_rate, 18),
      discount: num(r.discount_value), discType: r.discount_type === 'amount' ? 'amount' : 'percent',
      createdBy: r.created_by, createdAt: r.created_at, updatedAt: r.updated_at, savedAt: r.saved_at || r.updated_at, revision: r.revision,
      sentAt: r.sent_at || undefined, wonAt: r.won_at ? istDay(r.won_at) : undefined, lostAt: r.lost_at ? istDay(r.lost_at) : undefined, lostReason: r.lost_reason || undefined,
      qnoManual: !!r.qno_manual, _v: r.updated_at, updated_at: r.updated_at, _srv: true
    };
    if (r.customer_id !== null && r.customer_id !== undefined) q.customerId = (typeof DB !== 'undefined' && DB.customers) ? masterId(DB.customers, r.customer_id) : r.customer_id;
    if (r.prev_status) q.prevStatus = r.prev_status;
    if (r.void_at) { q.voidedAt = r.void_at; q.voidReason = r.void_reason || ''; }
    if (cost) q.margin = num(cost.default_markup_pct);
    else if (!canCost()) q.margin = 0;
    q.totals = headerTotals(r, cost);
    if (r.bom_count !== undefined) q.nBoms = num(r.bom_count);
    q.final = q.totals.payable; q.sell = r2(q.totals.subtotal + q.totals.freight + q.totals.other); q.discAmt = q.totals.discount; q.gstAmt = q.totals.gst;
    if (cost) q.cost = num(cost.cost_total);
    return q;
  }
  SS.mapQuoteRow = function (r) { var q = quoteHead(r); q._full = false; return q; };
  SS.mapQuote = function (r) {
    var cost = isObj(r.cost) ? r.cost : null, costRole = canCost(), q = quoteHead(r);
    q._full = true;
    q.boms = (r.boms || []).map(function (b) {
      var bc = isObj(b.cost) ? b.cost : null;
      var ob = { id: b.id, sid: b.id, name: b.name || '', tmplId: b.template_id === null || b.template_id === undefined ? null : masterId(DB.boms, b.template_id), qty: num(b.qty, 1), specs: b.specs || '',
        margin: (costRole && bc && bc.markup_pct !== null && bc.markup_pct !== undefined) ? num(bc.markup_pct) : null, items: [] };
      ob.items = (b.items || []).map(function (it) {
        var ic = isObj(it.cost) ? it.cost : null;
        var pid = masterId(DB.products, it.product_id), bid = masterId(DB.brands, it.brand_id);
        var manual = !!(ic && ic.rate_source === 'manual');
        var oi = { id: it.id, sid: it.id, pid: pid, bid: bid, qty: num(it.qty), note: it.note || '', variant: it.variant || '',
          cr: manual ? num(ic.unit_cost) : null,
          rate: costRole && ic ? num(ic.unit_cost) : num(it.unit_sell),            /* a role without cost keeps the SELL rate here, with markup 0 */
          mr: (costRole && ic && ic.markup_pct !== null && ic.markup_pct !== undefined) ? num(ic.markup_pct) : null,
          _pn: it.product_name || '', _bn: it.brand_name || '', _sp: it.spec || '', _missing: !!it.price_missing };
        oi._o = [String(pid), String(bid), oi.cr !== null ? oi.cr : oi.rate];
        return oi;
      });
      return ob;
    });
    var T = q.totals;
    T.lines = (r.boms || []).map(function (b, i) {
      var bc = isObj(b.cost) ? b.cost : null;
      return { index: i, name: b.name || '', qty: num(b.qty, 1), unitSell: num(b.unit_sell), amount: num(b.amount), unitCost: bc ? num(bc.unit_cost) : 0, cost: bc ? num(bc.cost) : 0,
        markup: bc ? num(bc.markup_applied) : 0,
        items: (b.items || []).map(function (it) {
          var ic = isObj(it.cost) ? it.cost : null;
          return { qty: num(it.qty), unitCost: ic ? num(ic.unit_cost) : num(it.unit_sell), markup: ic ? num(ic.markup_applied) : 0, unitSell: num(it.unit_sell), amount: num(it.amount), cost: ic ? num(ic.cost) : 0 };
        }) };
    });
    q.items = q.boms[0] ? JSON.parse(JSON.stringify(q.boms[0].items)) : [];
    void cost;
    return q;
  };
  /* Store.preview answer {header, boms, warnings} -> a computeTotals-shaped object for the builder */
  SS.mapPreview = function (res, bld) {
    var h = res.header || {};
    var T = headerTotals({ subtotal: h.subtotal, freight: h.freight, other_charges: h.other_charges, discount_amount: h.discount_amount, discount_type: bld.discType === 'amount' ? 'amount' : 'percent',
      discount_value: bld.discount, discount_base: 'subtotal', taxable: h.taxable, gst_enabled: bld.gst, gst_rate: h.gst_rate, gst_amount: h.gst_amount, grand_total: h.grand_total,
      round_off: h.round_off, payable: h.payable }, isObj(h.cost) ? h.cost : null);
    T.lines = (res.boms || []).map(function (b, i) {
      var bc = isObj(b.cost) ? b.cost : null;
      return { index: i, name: b.name || '', qty: num(b.qty, 1), unitSell: num(b.unit_sell), amount: num(b.amount), unitCost: bc ? num(bc.unit_cost) : 0, cost: bc ? num(bc.cost) : 0, markup: bc ? num(bc.markup_applied) : 0,
        items: (b.items || []).map(function (it) {
          var ic = isObj(it.cost) ? it.cost : null;
          return { qty: num(it.qty), unitCost: ic ? num(ic.unit_cost) : num(it.unit_sell), markup: ic ? num(ic.markup_applied) : 0, unitSell: num(it.unit_sell), amount: num(it.amount), cost: ic ? num(ic.cost) : 0 };
        }) };
    });
    return T;
  };

  function poHead(r) {
    var po = { id: r.id, qid: r.quote_id, qno: r.qno || '', no: r.po_no, fy: r.fy, customer: r.customer_name || '', title: r.title || '', date: r.po_date, status: r.status, note: r.note || '',
      createdAt: r.created_at, updatedAt: r.updated_at, _v: r.updated_at, updated_at: r.updated_at, _srv: true };
    if (r.quote_changed) { po.quoteChanged = true; po.quoteChangedAt = r.quote_changed_at || ''; }
    if (r.reviewed_at) po.reviewedAt = r.reviewed_at;
    if (r.void_at) { po.void = true; po.voidReason = r.void_reason || ''; po.voidedAt = r.void_at; }
    po.items = (r.items || []).map(function (i) {
      return { id: i.id, pid: masterId(DB.products, i.product_id), bid: masterId(DB.brands, i.brand_id), qty: num(i.qty), pRate: num(i.unit_cost), rcvd: num(i.received_qty), vendor: i.vendor || '',
        poNote: i.po_note || '', note: i.note || '', n: i.product_name || '', tech: i.spec || '', make: i.brand_name || '', _v: i.updated_at };
    });
    return po;
  }
  SS.mapPO = poHead;

  var ACTIONS = { create_quote: 'Quote created', save_quote: 'Quote saved', quote_status: 'Quote status changed', restore_quote: 'Quote restored', create_po: 'Product order created',
    void_po: 'Product order voided', po_reviewed: 'Product order reviewed',
    login: 'Signed in', logout: 'Signed out', login_failed: 'Wrong password at sign-in', login_throttled: 'Sign-in paused after too many tries', hub_login_refused: 'Hub sign-in refused',
    change_password: 'Password changed', change_password_failed: 'Password change failed', reset_password: 'Password reset by an administrator', password_reset: 'Password reset',
    password_reset_requested: 'Password reset asked for', password_reset_failed: 'Password reset failed', password_reset_throttled: 'Password reset paused after too many tries',
    add_note: 'Note added to a quote', void_note: 'Quote note removed', assign_pricelist: 'Pricelist given to a customer', update_prices: 'Prices changed', update_item: 'Product order row changed',
    create_company: 'Company added', update_company: 'Company details changed', update_settings: 'Settings changed', create_user: 'User added', update_user: 'User changed',
    upload_logo: 'Logo uploaded', remove_logo: 'Logo removed', upload_document: 'Document uploaded', download_document: 'Document downloaded', void_document: 'Document removed', switch: 'Company switched' };
  var THINGS = { brands: 'Brand', products: 'Product', customers: 'Customer', pricelists: 'Pricelist', bom_templates: 'Box template', bom_groups: 'Template group', product_categories: 'Category',
    categories: 'Category', units: 'Unit', prices: 'Price', quotes: 'Quote', purchase_orders: 'Product order' };
  var VERBS = { create: 'added', update: 'changed', 'delete': 'deleted' };
  function actionText(r) {
    var a = String(r.action || ''), e = String(r.entity || '');
    if (ACTIONS[a]) return ACTIONS[a];
    var thing = THINGS[e] || THINGS[e + 's'] || '';
    if (VERBS[a] && thing) return thing + ' ' + VERBS[a];
    var what = e.replace(/[-_]/g, ' ');
    if (a === 'export') return e === 'company' ? 'Company backup downloaded' : e === 'files' ? 'Backup files downloaded' : 'Exported ' + (what.replace('bom templates', 'box templates') || 'data');
    if (a === 'import') return what ? 'Imported ' + what : 'Imported';
    return (a + (thing ? ' ' + thing.toLowerCase() : '')).replace(/_/g, ' ');
  }
  /* the row trigger also logs 'insert' on quotes / product orders: the same event as "Quote created" / "Product order created", so it is not shown */
  function rowEcho(r) { return r.action === 'insert' && (r.entity === 'quotes' || r.entity === 'purchase_orders'); }
  SS.mapActivity = function (r) {
    var d = isObj(r.detail) ? r.detail : {};
    var msg = actionText(r);
    var tail = [];
    if (d.qno) tail.push(d.qno); if (d.po_no) tail.push(d.po_no); if (d.customer) tail.push(String(d.customer));
    if (r.action === 'quote_status' && d.from && d.to) tail.push(d.from + ' → ' + d.to);
    if (d.amount !== undefined && d.amount !== null && isFinite(+d.amount)) tail.push('₹' + SL.fmtMoney2(+d.amount));
    if (d.payable_after !== undefined && d.payable_after !== null && r.action !== 'quote_status') tail.push('₹' + SL.fmtMoney2(+d.payable_after));
    if (d.reason) tail.push(String(d.reason));
    if (d.name && !d.customer) tail.push(String(d.name));
    /* "Product changed" alone says nothing: name the record when it is loaded in the page (brand, product, customer, pricelist) */
    if (!d.name && !d.customer && r.entity_id !== undefined && r.entity_id !== null && r.entity_id !== '' && typeof DB !== 'undefined') {
      var pool = { products: DB.products, brands: DB.brands, customers: DB.customers, pricelists: DB.pricelists }[r.entity];
      var rec = (pool || []).filter(function (x) { return x && String(x.id) === String(r.entity_id); })[0];
      var nm = rec && (rec.n || rec.name);
      if (nm) tail.push(String(nm));
    }
    if (r.action === 'update_prices' && d.set !== undefined && isFinite(+d.set)) tail.push(+d.set + (+d.set === 1 ? ' price set' : ' prices set') + (+d.cleared > 0 ? ', ' + (+d.cleared) + ' cleared' : ''));
    if (!d.qno && r.entity === 'quote' && r.entity_id) tail.unshift('#' + r.entity_id);
    return { msg: msg + (tail.length ? ': ' + tail.join(' · ') : ''), at: r.at, by: r.username || '', ts: SL.fmtLogTime(r.at) };
  };

  /* ====================================================================== */
  /* loading                                                                  */
  /* ====================================================================== */
  function listAll(entity, query) {
    var out = [], off = 0, guard = 0;
    function next() {
      return Store.list(entity, Object.assign({ limit: 200, offset: off }, query || {})).then(function (r) {
        out = out.concat(r.rows); off += r.rows.length;
        if (r.rows.length && off < r.total && ++guard < 100) return next();
        return out;
      });
    }
    return next();
  }
  function setQuotes(rows) { DB.quotes = rows.map(SS.mapQuoteRow); }
  SS.loadQuotes = function () { return listAll('quotes').then(setQuotes); };
  SS.loadPurchases = function () { if (!canSales()) { DB.purchases = []; return Promise.resolve(); } return listAll('purchaseOrders').then(function (rows) { DB.purchases = rows.map(SS.mapPO); }); };
  SS.loadDash = function () { return Store.get('dashboard').then(function (d) { SS.dash = d; }); };
  SS.loadActivity = function (more) {                       /* more: the next page is added to what is shown */
    if (!canSales()) { DB.activity = []; SS.activityTotal = 0; return Promise.resolve(); }
    var have = more ? DB.activity : [], hidden = more ? SS.activityHidden || 0 : 0;      /* hidden: rows read but not shown, still counted in the offset */
    return Store.list('activity', { limit: 100, offset: have.length + hidden }).then(function (r) {
      var shown = r.rows.filter(function (x) { return !rowEcho(x); });
      SS.activityHidden = hidden + r.rows.length - shown.length;
      DB.activity = have.concat(shown.map(SS.mapActivity)); SS.activityTotal = r.total - SS.activityHidden;
    });
  };
  SS.loadAll = function () {
    SS.dash = null; SS.pv = null; SS.lastFresh = {}; SS.ready = false;
    return Promise.all([SS.loadQuotes(), SS.loadPurchases(), SS.loadDash(), SS.loadActivity()]).then(function () {
      SS.ready = true; SS.loadError = false;
      try { if (typeof _seedUid === 'function') _seedUid(); if (typeof _updateCounts === 'function') _updateCounts(); } catch (e) { /* cosmetic */ }
    }, function (e) { if (!(e && e.kind === 'superseded')) SS.loadError = true; throw e; });
  };
  SS.retryLoad = function () {
    var again = function () { try { if (typeof _updateCounts === 'function') _updateCounts(); go(PAGE); } catch (e) { /* ignore */ } };
    SS.loadAll().then(again, again);
  };
  /* what a page needs when the user opens it (from another page): the lists are read again so another person's work shows up */
  var PAGE_LOADS = { dash: ['quotes', 'dash', 'activity'], quotes: ['quotes', 'purchases'], purchase: ['purchases', 'quotes'] };
  SS.enter = function (pg) {
    if (!on() || !PAGE_LOADS[pg] || !CURRENT_USER) return;
    var now = Date.now(); SS.lastFresh = SS.lastFresh || {};
    if (SS.lastFresh[pg] && now - SS.lastFresh[pg] < 4000) return;
    SS.lastFresh[pg] = now;
    var jobs = PAGE_LOADS[pg].map(function (k) {
      return k === 'quotes' ? SS.loadQuotes() : k === 'purchases' ? SS.loadPurchases() : k === 'dash' ? SS.loadDash() : SS.loadActivity();
    });
    Promise.all(jobs).then(function () { SS.loadError = false; if (typeof PAGE !== 'undefined' && PAGE === pg && CURRENT_USER) { _updateCounts(); go(pg); } }, function (e) {
      if (e && e.kind === 'superseded') return;
      SS.loadError = true; if (typeof PAGE !== 'undefined' && PAGE === pg && CURRENT_USER) go(pg);      /* an empty list must not read as "no quotes" */
    });
  };
  /* after a change: the dashboard and the activity feed follow (background) */
  SS.touch = function () { if (!on()) return; SS.loadDash().then(function () { return SS.loadActivity(); }).then(function () { if (typeof PAGE !== 'undefined' && PAGE === 'dash') go('dash'); }, function () {}); };

  /* dashboard figures in the shapes rDash / the charts already use */
  SS.dashD = function () {
    var q = (SS.dash && SS.dash.quotes) || {}, by = q.by_status || {}, s = {};
    ['draft', 'sent', 'won', 'lost'].forEach(function (k) { s[k] = { count: num(by[k] && by[k].count), value: num(by[k] && by[k].value) }; });
    /* an old 'invoiced' quote (made before invoicing was removed) counts as won */
    s.won.count += num(by.invoiced && by.invoiced.count); s.won.value += num(by.invoiced && by.invoiced.value);
    return { total: num(q.total), byStatus: s, openCount: num(q.open_count), pipelineValue: num(q.pipeline_value), wonCount: num(q.won_count), wonValue: num(q.won_value), lostCount: num(q.lost_count),
      winRate: num(q.win_rate), avgMarkup: (SS.dash && SS.dash.avg_markup_pct !== undefined && SS.dash.avg_markup_pct !== null) ? num(SS.dash.avg_markup_pct) : null };
  };
  SS.monthsWon = function (n) {
    var m = (SS.dash && SS.dash.quotes && SS.dash.quotes.won_by_month) || [];
    return m.slice(-n).map(function (x) { var p = String(x.month || '').split('-'); return { year: +p[0], month: (+p[1] || 1) - 1, value: num(x.value), key: x.month }; });
  };

  /* ====================================================================== */
  /* errors                                                                    */
  /* ====================================================================== */
  /* The store already showed the server's sentence as a toast (installUI). Here: the field messages, and a reload offer for a stale record. */
  SS.fail = function (e, o) {
    o = o || {};
    if (!e || e.kind === 'superseded') return;
    if (e.fields && typeof e.fields === 'object') {
      var f = Object.keys(e.fields).map(function (k) { return String(e.fields[k]); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(' ');
      if (f && String(f) !== String(e.message)) toast(f, 'error');
    }
    if (e.kind === 'stale' && typeof o.reload === 'function') {
      askConfirm('Someone else changed ' + (o.what || 'this record') + '.\n\n' + (o.kept ? o.kept + '\n\n' : '') + 'Load the latest version?', { title: 'Changed by someone else', okLabel: 'Load latest' }, o.reload);
    }
    if (e.kind === 'unauth' || e.kind === 'network' || e.kind === 'timeout') return;
    if (!e.toasted && e.message) toast(Store.messageFor(e), 'error');
  };

  /* ====================================================================== */
  /* quotes                                                                    */
  /* ====================================================================== */
  function upsert(list, rec) {
    for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(rec.id)) { list[i] = rec; return rec; }
    list.unshift(rec); return rec;
  }
  SS.putQuote = function (raw) {
    var q = SS.mapQuote(raw), old = (DB.quotes || []).filter(function (x) { return String(x.id) === String(q.id); })[0];
    var was = old ? { c: old.customerId, v: old.status === 'void' || !!old.voidedAt } : null;
    upsert(DB.quotes, q);
    if (typeof custQuotesChanged === 'function') custQuotesChanged(q, was);      // the Customers list shows a quote count the server keeps: read it again
    return q;
  };
  /* fetch the saved quote (fresh, whole) and its notes, then run fn(quote) */
  SS.openFresh = function (id, fn, opts) {
    opts = opts || {};
    return Store.get('quotes', id).then(function (raw) {
      var q = SS.putQuote(raw);
      var notes = opts.notes ? Store.action('quotes', id, 'notes', undefined, { method: 'GET', quiet: true }).then(function (rows) { q.notes = (rows || []).map(SS.mapNote); }, function () { q.notes = []; }) : Promise.resolve();
      return notes.then(function () { return fn(q); });
    }, function (e) {
      if (e && e.kind === 'notfound') { toast('That quote no longer exists. The list was refreshed.', 'warning'); SS.loadQuotes().then(function () { if (PAGE === 'quotes') go('quotes'); }); return; }
      SS.fail(e);
    });
  };
  SS.mapNote = function (n) { return { id: n.id, text: n.note || '', ts: n.created_at, author: n.author_name || '', by: n.created_by }; };

  /* ---- the body the server wants, from the builder ---- */
  function customerIdOf(b) {
    var CU = root.StoreUtils;
    if (CU && typeof CU.resolveQuoteCustomer === 'function') {
      var c = CU.resolveQuoteCustomer(DB.customers, b.customer, b.customerId, b.customerName0);
      return c === undefined ? null : c;
    }
    return null;
  }
  /* the line of the BOM's template (by product + brand) as the masters job caches it: {rate, fixedRate} */
  function templateLine(bom, it) {
    if (bom.tmplId === null || bom.tmplId === undefined || typeof DB === 'undefined' || !DB.boms) return null;
    var t = null; for (var i = 0; i < DB.boms.length; i++) if (String(DB.boms[i].id) === String(bom.tmplId)) { t = DB.boms[i]; break; }
    if (!t) return null;
    var l = (t.items || []).filter(function (x) { return String(x.pid) === String(it.pid) && String(x.bid) === String(it.bid); })[0];
    return l ? { rate: l.rate, fixedRate: l.fixedRate === true } : null;
  }
  function itemClean(it) {
    if (!it.sid || !it._o) return false;
    var cr = (it.cr === null || it.cr === undefined || it.cr === '' || isNaN(+it.cr)) ? null : +it.cr;
    var eff = cr !== null ? cr : num(typeof effRate === 'function' ? effRate(it) : it.rate);
    var o = it._o;
    if (String(it.pid) !== o[0] || String(it.bid) !== o[1]) return false;
    return canCost() ? Math.abs(eff - o[2]) < 0.0049 : true;
  }
  /* a row with no product or brand yet is not part of the quote: it is never sent */
  function filled(it) { return !!(it.pid && it.bid); }
  SS.quoteBody = function (b, pricingOnly) {
    var cost = canCost();
    var out = { freight: r2(Math.max(0, num(b.freight))), other_charges: r2(Math.max(0, num(b.other))), discount_type: b.discType === 'amount' ? 'amount' : 'percent',
      discount_value: r2(Math.max(0, num(b.discount))), discount_base: 'subtotal', gst_enabled: !!b.gst, boms: [] };
    if (!pricingOnly) {
      out.title = str(b.title, 200); out.customer_name = str(b.customer, 200); out.project = str(b.project, 200); out.site = str(b.site || '', 200);
      out.terms = str(b.terms, 600); out.delivery = str(b.delivery, 200); out.validity = str(b.validity, 60);
      if (b.date) out.quote_date = b.date;
      var cid = customerIdOf(b); out.customer_id = cid === null || cid === undefined ? null : idOut(cid);
    }
    if (cost && b.margin !== null && b.margin !== undefined && b.margin !== '' && isFinite(+b.margin)) out.default_markup_pct = r2(Math.max(0, +b.margin));
    (b.boms || []).forEach(function (bom) {
      var ob = { name: str(bom.name, 160) || 'BOM', qty: Math.min(10000, Math.max(1, Math.round(num(bom.qty, 1)))), specs: str(bom.specs, 300), items: [] };
      if (bom.sid && (b._origId !== undefined && b._origId !== null)) ob.id = bom.sid;
      if (bom.tmplId !== null && bom.tmplId !== undefined && /^[1-9]\d{0,17}$/.test(String(bom.tmplId))) ob.template_id = idOut(bom.tmplId);
      if (cost && bom.margin !== null && bom.margin !== undefined && bom.margin !== '' && isFinite(+bom.margin)) ob.markup_pct = r2(Math.max(0, +bom.margin));
      (bom.items || []).filter(filled).forEach(function (it) {
        var oi = { product_id: idOut(it.pid), brand_id: idOut(it.bid), qty: Math.round(Math.max(0, num(it.qty)) * 1000) / 1000, note: str(it.note, 300), variant: str(it.variant, 80) };
        var clean = itemClean(it) && b._origId !== undefined && b._origId !== null;
        if (clean) oi.id = it.sid;
        if (cost) {
          if (it.mr !== null && it.mr !== undefined && it.mr !== '' && isFinite(+it.mr)) oi.markup_pct = r2(Math.max(0, +it.mr));
          else if (it.mrClear) oi.markup_pct = null;      // the row went back to the quote margin
          var cr = (it.cr === null || it.cr === undefined || it.cr === '' || isNaN(+it.cr)) ? null : +it.cr;
          var tl = templateLine(bom, it), tRate = tl && tl.rate !== null && tl.rate !== undefined && tl.rate !== '' ? +tl.rate : null;
          var er = num(typeof effRate === 'function' ? effRate(it) : it.rate), mat = num(typeof gP === 'function' ? gP(it.bid, it.pid) : 0);
          if (cr !== null) {
            /* the BOM's template line with a FIXED rate: the server applies it itself (rate_source 'template'); only a rate typed over it is a manual override */
            if (!(clean === false && tl && tl.fixedRate === true && tRate !== null && Math.abs(tRate - cr) < 0.0049)) oi.unit_cost_override = r2(Math.max(0, cr));
          } else if (!clean) {
            if (er > 0 && Math.abs(er - mat) > 0.004 && !(tl && tRate !== null && mat === 0 && Math.abs(tRate - er) < 0.0049)) oi.unit_cost_override = r2(er);       /* a rate the matrix and the template do not give (copied rate) */
          }
        }
        ob.items.push(oi);
      });
      out.boms.push(ob);
    });
    return out;
  };
  /* what the user must fix BEFORE a request: the server refuses these (it never trims or clamps) */
  SS.validate = function (b) {
    /* the database refuses < > " in these (never trims, never encodes): say so before the request */
    var angle = [['title', 'Title'], ['customer', 'Customer'], ['project', 'Project'], ['site', 'Site address']];
    for (var a = 0; a < angle.length; a++) if (/[<>"]/.test(String(b[angle[a][0]] || ''))) return angle[a][1] + ' cannot contain < > or ".';
    if ((b.boms || []).length > 100) return 'A quote can have at most 100 BOMs.';
    var lines = 0;
    for (var z = 0; z < (b.boms || []).length; z++) {
      var zb = b.boms[z]; lines += (zb.items || []).length;
      if ((zb.items || []).length > 500) return 'A BOM can have at most 500 rows.';
      if (/[<>"]/.test(String(zb.name || ''))) return 'The BOM name "' + str(zb.name, 30) + '" cannot contain < > or ".';
      for (var y = 0; y < (zb.items || []).length; y++) if (/[<>"]/.test(String(zb.items[y].note || ''))) return 'BOM "' + str(zb.name, 30) + '", row ' + (y + 1) + ': remove < > or " from the note, then Save.';
    }
    if (lines > 2000) return 'A quote can have at most 2000 rows.';
    if (b.date && (b.date < '2020-01-01' || b.date > new Date(Date.now() + 366 * 86400000).toISOString().slice(0, 10))) return 'Quote date ' + b.date + ' is not allowed. Choose a date from 2020 up to one year from today.';
    var lim = [['title', 'Title', 200], ['customer', 'Customer', 200], ['project', 'Project', 200], ['site', 'Site address', 200], ['terms', 'Payment terms', 600], ['delivery', 'Delivery', 200], ['validity', 'Validity', 60]];
    for (var i = 0; i < lim.length; i++) if (String(b[lim[i][0]] || '').length > lim[i][2]) return lim[i][1] + ' is too long (at most ' + lim[i][2] + ' characters).';
    if (b.date && !/^\d{4}-\d{2}-\d{2}$/.test(String(b.date))) return 'Enter a valid quote date.';
    var money = [['freight', 'Freight'], ['other', 'Other charges'], ['discount', 'Discount']];
    for (var m = 0; m < money.length; m++) { var v = num(b[money[m][0]]); if (v < 0 || v > 9999999999.99) return money[m][1] + ' must be 0 or more (at most 9999999999.99). Correct it, then Save.'; }
    if (b.discType !== 'amount' && num(b.discount) > 100) return 'A percent discount cannot be more than 100.';
    for (var k = 0; k < (b.boms || []).length; k++) {
      var bom = b.boms[k];
      if (String(bom.name || '').length > 160) return 'BOM name "' + str(bom.name, 20) + '..." is too long (at most 160 characters).';
      if (String(bom.specs || '').length > 300) return 'The specification of "' + str(bom.name, 30) + '" is too long (at most 300 characters).';
      for (var j = 0; j < (bom.items || []).length; j++) {
        var it = bom.items[j];
        if (String(it.note || '').length > 300) return 'BOM "' + str(bom.name, 30) + '", row ' + (j + 1) + ': the note is too long (at most 300 characters). Shorten it, then Save.';
        if (!(num(it.qty) >= 0) || num(it.qty) > 999999.999) return 'BOM "' + str(bom.name, 30) + '", row ' + (j + 1) + ': the quantity must be from 0 to 999999.999. Correct it, then Save.';
        var cr = it.cr; if (cr !== null && cr !== undefined && cr !== '' && (isNaN(+cr) || +cr < 0 || +cr > 999999999.99)) return 'BOM "' + str(bom.name, 30) + '", row ' + (j + 1) + ': the rate must be from 0 to 999999999.99. Correct it, then Save.';
      }
    }
    if (b.qno && b._origId === undefined) {
      var t = String(b.qno).trim();
      if (t && (!/^[A-Za-z0-9][A-Za-z0-9 \/_.#-]{0,39}$/.test(t))) return 'A quote number can use letters, digits and - / _ . # only (at most 40).';
    }
    return null;
  };

  /* ---- save from the builder ---- */
  SS.typedNo = function () {
    if (BLD._origId !== undefined && BLD._origId !== null) return '';
    if (!(_userCan('sales_admin'))) return '';
    return String(BLD.qno || '').trim();
  };
  function applySaved(q, wasNew) {
    /* the builder takes the saved ids and rates, so a second save of the same estimate is a clean update */
    BLD._origId = q.id; BLD._v = q._v; BLD.qno = q.qno;
    BLD.gstRate = q.gstRate;
    if (canCost() && q.margin !== undefined && q.margin !== null) BLD.margin = q.margin;
    (BLD.boms || []).forEach(function (b, i) {
      var sb = q.boms[i]; if (!sb) return;
      b.sid = sb.sid; b.margin = sb.margin;
      (b.items || []).filter(filled).forEach(function (it, j) {
        var si = sb.items[j]; if (!si) return;
        it.sid = si.sid; it.rate = si.rate; it.cr = si.cr; it.mr = si.mr; it._o = si._o; it._missing = si._missing;
      });
    });
    void wasNew;
  }
  SS.saveQuote = function (opts) {
    opts = opts || {};
    if (BLD._cid && BLD._cid !== CURRENT_COMPANY_ID) { toast('This quote belongs to another company. Switch back to save it, or start a new quote.', 5000, 'error'); return Promise.resolve(null); }
    var old = (BLD._origId !== undefined && BLD._origId !== null) ? _byId(DB.quotes, BLD._origId) : null;
    if (BLD._origId !== undefined && BLD._origId !== null && !old && !BLD._v) { delete BLD._origId; }
    if (old && old.status === 'void') { toast(old.qno + ' is void and cannot be changed', 'warning'); return Promise.resolve(null); }
    if (typeof dropEmptyRows === 'function') { dropEmptyRows(BLD.boms); var half = unfinishedRow(BLD.boms); if (half) { toast(half, 'warning'); return Promise.resolve(null); } }
    var bad = SS.validate(BLD);
    if (bad) { toast(bad, 'warning'); return Promise.resolve(null); }
    var body = SS.quoteBody(BLD);
    var typed = SS.typedNo(); if (typed) body.qno = typed;
    var rec = Object.assign({}, body); if (BLD._origId !== undefined && BLD._origId !== null) rec.id = BLD._origId;
    var expected = BLD._origId !== undefined && BLD._origId !== null ? (BLD._v || (old && old._v)) : undefined;
    var shown = (SS.pvT && SS.pvT.payable) || null;
    var wasNew = !(BLD._origId !== undefined && BLD._origId !== null);
    var reprice = !!(BLD._reprice && canCost() && !wasNew);
    return Store.guard('save-quote', function () {
      var so = { expectedUpdatedAt: expected }; if (reprice) so.reprice = true;
      var rev = wasNew ? BLD._revOf : null;                       // New version: remembered before the saved record replaces the wizard
      return Store.save('quotes', rec, so).then(function (raw) {
        var warnings = raw._warnings || [];
        var q = SS.putQuote(raw);
        applySaved(q, wasNew);
        BLD._reprice = false;
        SS.pv = null;
        if (typeof _bldMarkClean === 'function') _bldMarkClean();
        autoSaveClear();
        _updateCounts();
        if (rev && typeof _revLink === 'function') _revLink(q, rev);
        var saved = q.qno + ' saved — ₹' + fmtm(q.totals.payable);
        if (typeof _savedToast === 'function') _savedToast(q, saved); else toast(saved, 'success');
        if (shown !== null && Math.abs(shown - q.totals.payable) > 0.004 && !canCost()) toast('Total recalculated by the server: ₹' + fmtm(q.totals.payable), 5000, 'info');
        var wl = warnings.filter(function (w) { return w && (w.code === 'no_price' || w.code === 'zero_price') && w.text; });
        if (wl.length) toast(wl[0].text + (wl.length > 1 ? ' (' + (wl.length - 1) + ' more row' + (wl.length === 2 ? '' : 's') + ')' : ''), 6000, 'warning');        /* the database's own wording */
        SS.touch();
        if (typeof opts.after === 'function') opts.after(q); else go('quotes');
        return q;
      });
    }).catch(function (e) {
      /* a hand-typed number that another quote already has: the Quote No. box says so and takes the cursor (the local save does the same) */
      if (typed && e && e.kind === 'conflict' && e.status === 409 && /quote n|already|exists|duplicate|in use/i.test(e.message || '') && typeof _bldFieldErr === 'function' && document.getElementById('b-qno')) {
        _bldFieldErr('b-qno', 'Quote number ' + typed + ' is already used by another quote. Change the number and save again.');
        return null;
      }
      SS.fail(e, { what: old ? old.qno : 'this quote', kept: 'Your edits are kept as a draft.', reload: function () {
        SS.saveDraftNow(true);
        var id = BLD._origId, mine = JSON.parse(JSON.stringify(BLD));
        SS.openFresh(id, function (q) { closeMo(); _openQuoteInBuilder(q); SS.offerEditsBack(mine, q); });
      } });
      return null;
    });
  };

  /* ---- live totals for a role without cost ---- */
  var pvTimer = null, pvSeq = 0, pvWarned = '';
  function pvSig(body) { return JSON.stringify(body) + '|' + (BLD._origId === undefined ? '' : BLD._origId); }
  /* the server's figure for the builder as it is now, or null while it is on its way */
  SS.previewTotals = function () {
    if (!on() || canCost() || !BLD || !BLD.boms || !BLD.boms.length) return null;
    var body = SS.quoteBody(BLD, true);
    return SS.pv && SS.pv.sig === pvSig(body) ? withBlankRows(SS.pv.T) : null;
  };
  /* the server priced only the filled rows: put an empty figure where the screen has a blank row, so row numbers still match */
  function withBlankRows(T) {
    if (!T.lines || !BLD.boms.some(function (b) { return (b.items || []).some(function (it) { return !filled(it); }); })) return T;
    var out = {}; Object.keys(T).forEach(function (k) { out[k] = T[k]; });
    out.lines = T.lines.map(function (L, i) {
      var copy = {}; Object.keys(L).forEach(function (k) { copy[k] = L[k]; });
      var n = 0;
      copy.items = ((BLD.boms[i] || {}).items || []).map(function (it) {
        return filled(it) ? L.items[n++] : { qty: 0, unitCost: 0, markup: 0, unitSell: 0, amount: 0, cost: 0 };
      });
      return copy;
    });
    return out;
  }
  SS.schedulePreview = function () {
    if (!on() || canCost() || !BLD || !BLD.boms || !BLD.boms.length || !BLD.boms.some(function (b) { return (b.items || []).length; })) return;
    var body = SS.quoteBody(BLD, true), sig = pvSig(body);
    if (SS.pv && SS.pv.sig === sig) return;
    clearTimeout(pvTimer);
    var snap = { discType: BLD.discType, discount: BLD.discount, gst: BLD.gst }, mine = ++pvSeq;
    pvTimer = setTimeout(function () {
      if (mine !== pvSeq) return;                         /* a newer keystroke owns the request */
      var qid = BLD._origId;
      Store.preview(body, { quoteId: qid === undefined || qid === null ? undefined : qid, quiet: true }).then(function (res) {
        if (!BLD || !BLD.boms) return;
        var T = SS.mapPreview(res, snap);
        SS.pv = { sig: sig, T: T }; SS.pvT = T; pvWarned = '';
        if (PAGE === 'build') updSum();
      }, function (e) {
        if (!e || e.kind === 'superseded') return;
        var m = Store.messageFor(e);
        if (e.kind === 'validation' || e.kind === 'forbidden' || e.kind === 'conflict') { if (m !== pvWarned) { pvWarned = m; toast(m, 'warning'); } }
      });
    }, 250);
  };
  SS.wipe = function () { SS.dash = null; SS.pv = null; SS.lastFresh = {}; SS.ready = false; SS.resetPreview(); };      /* sign-out: no figure of the company stays in the page */
  SS.resetPreview = function () { clearTimeout(pvTimer); pvSeq++; SS.pv = null; SS.pvT = null; pvWarned = ''; };
  /* the sell rate a role without cost sees for a brand x product: DB.sellPrices, filled from the server's sell-prices by the masters job (js/srv-masters.js) */
  SS.sellRate = function (bid, pid) { var m = (typeof DB !== 'undefined' && DB.sellPrices) || null; return m && Object.prototype.hasOwnProperty.call(m, bid + '_' + pid) ? m[bid + '_' + pid] : undefined; };

  /* ---- status, void, restore ---- */
  /* the status call alone (no toast, no redraw): resolves the updated quote, rejects with the Store error. The bulk change (js/bulk.js) calls it for each quote. */
  SS.statusCall = function (id, st) {
    var q = _byId(DB.quotes, id); if (!q) return Promise.reject(new Error('This quote is no longer in the list.'));
    return Store.guard('qs:' + id, function () {
      return Store.action('quotes', id, 'status', { expected_updated_at: q._v, status: st }, { quiet: true }).then(function (raw) { return SS.putQuote(raw); });      /* quiet: every caller (bulk dialog, Share, its Undo) says the refusal itself, so no second toast */
    });
  };
  SS.setStatus = function (id, st, reason, opt) {         /* opt.undo: this IS an Undo (no Undo button on its toast); opt.withdrew: the Lost reason of the change that is undone */
    var q = _byId(DB.quotes, id); if (!q) return Promise.resolve();
    var old = q.status;
    return Store.guard('qs:' + id, function () {
      var body = { expected_updated_at: q._v, status: st };
      if (st === 'lost' && reason) body.reason = String(reason).slice(0, 120);                           // the API takes the reason with the status (set_quote_status)
      return Store.action('quotes', id, 'status', body).then(function (raw) {
        var nq = SS.putQuote(raw);
        if (st === 'lost' && reason) { if (!nq.lostReason) nq.lostReason = String(reason).slice(0, 120); SS.addNote(nq, 'Lost: ' + String(reason).slice(0, 120)); }   // also kept as a note of the quote
        var undo = old && old !== st && old !== 'void' && !(opt && opt.undo) && (typeof _canSalesAdmin !== 'function' || _canSalesAdmin()) ? function () { SS.setStatus(id, old, undefined, { undo: true, withdrew: st === 'lost' && !!reason }); } : null;
        if (opt && opt.undo) {
          toast(nq.qno + ' is back to ' + (typeof stLabel === 'function' ? stLabel(st) : st) + '.', 4000);                  // an Undo has no Undo of its own
          if (opt.withdrew) SS.addNote(nq, 'Lost reason withdrawn (status restored)');                                     // the Lost note stays on the server: say it is withdrawn
        } else if (typeof _qStToast === 'function') _qStToast(nq, st, undo);
        else toast(nq.qno + ' is now ' + st + '.', 3000);
        _updateCounts(); SS.touch();
        go(PAGE === 'dash' ? 'dash' : 'quotes');
      });
    }).catch(function (e) {
      SS.fail(e, { what: q.qno, reload: function () { SS.loadQuotes().then(function () { go(PAGE === 'dash' ? 'dash' : 'quotes'); }); } });
      void old; go(PAGE === 'dash' ? 'dash' : 'quotes');
    });
  };
  SS.voidPlan = function (q) {
    var purs = (DB.purchases || []).filter(function (p) { return _eqId(p.qid, q.id) && !p.void; }), got = 0, hit = null;
    purs.forEach(function (p) { var r = (p.items || []).reduce(function (s, i) { return s + (+i.rcvd || 0); }, 0); if (r > 0) { got += r; if (!hit) hit = p; } });
    return hit ? { ok: false, reason: 'received', received: got, purchase: hit, purchases: purs } : { ok: true, purchases: purs };         // the dialog must not promise a void the server will refuse
  };
  SS.voidQuote = function (q, reason) {
    return Store.guard('qv:' + q.id, function () {
      return Store.action('quotes', q.id, 'status', { expected_updated_at: q._v, status: 'void', reason: reason }).then(function () {
        return Promise.all([SS.loadQuotes(), SS.loadPurchases()]);
      }).then(function () { _updateCounts(); _qVoidToast(q); SS.touch(); go('quotes'); });
    }).catch(function (e) {
      if (e && (e.kind === 'conflict') && e.status === 409 && /received/i.test(e.message || '')) {          // one dialog (with the way to the order), no second toast
        var hit = (DB.purchases || []).filter(function (p) { return _eqId(p.qid, q.id) && !p.void; })[0];
        _voidBlockedDialog(q, 0, hit, e.message);
        return;
      }
      SS.fail(e, { what: q.qno, reload: function () { SS.loadQuotes().then(function () { go('quotes'); }); } });
    });
  };
  SS.restoreQuote = function (q) {
    return Store.guard('qr:' + q.id, function () {
      return Store.action('quotes', q.id, 'restore', { expected_updated_at: q._v }).then(function () {
        return Promise.all([SS.loadQuotes(), SS.loadPurchases()]);
      }).then(function () { _updateCounts(); toast(q.qno + ' restored', 3000); SS.touch(); closeMo(); go('quotes'); });
    }).catch(function (e) { SS.fail(e, { what: q.qno, reload: function () { SS.loadQuotes().then(function () { go('quotes'); }); } }); });
  };

  /* ---- notes ---- */
  SS.openNotes = function (qid) {
    var q = _byId(DB.quotes, qid); if (!q) return;
    _notesQid = q.id;
    var pan = document.getElementById('qnotes-pan'); if (!pan) return;
    pan.classList.add('open');
    q.notes = q.notes || [];
    renderNotes(q);
    Store.action('quotes', q.id, 'notes', undefined, { method: 'GET' }).then(function (rows) { q.notes = (rows || []).map(SS.mapNote); if (_eqId(_notesQid, q.id)) renderNotes(q); }, function () {
      if (_eqId(_notesQid, q.id)) toast('Could not load the notes of ' + q.qno + '. Close Notes and open it again.', 5000, 'warning');
    });
  };
  SS.addNote = function (q, text) {
    return Store.guard('qn:' + q.id, function () {
      return Store.action('quotes', q.id, 'notes', { note: text }).then(function () {
        return Store.action('quotes', q.id, 'notes', undefined, { method: 'GET' });
      }).then(function (rows) { q.notes = (rows || []).map(SS.mapNote); if (_eqId(_notesQid, q.id)) renderNotes(q); SS.touch(); });
    }).catch(function (e) {
      var ta = document.getElementById('note-text');
      if (ta && !ta.value && _eqId(_notesQid, q.id)) { ta.value = text; if (typeof _noteCount === 'function') _noteCount(); }      // a failed save keeps what was typed
      SS.fail(e);
    });
  };
  SS.deleteNote = function (q, idx) {
    var n = (q.notes || [])[idx]; if (!n) return Promise.resolve();
    return Store.guard('qnd:' + n.id, function () {
      return Store.action('quotes', q.id, 'notes/' + n.id, undefined, { method: 'DELETE' }).then(function () { q.notes.splice(idx, 1); if (_eqId(_notesQid, q.id)) renderNotes(q); });
    }).catch(function (e) { SS.fail(e); });
  };

  /* ---- drafts: per person and company, on the server; a local copy is the fallback ---- */
  /* The working slot is the draft key "new" (one estimate at a time, as the local autosave was). force = also keep it under q<id> (a save that
     ran into someone else's change: the edit must survive a reload of that quote). The local copy stays until the server holds the same one. */
  var lastDraftSave = Promise.resolve();
  SS.draftSettled = function () { return lastDraftSave; };            /* resolves when the newest draft save has ended (ok or not): the company switch waits for it */
  SS.saveDraftNow = function (force, ts) {
    if (!on() || !BLD) return Promise.resolve(false);
    /* The server slot is per company: an estimate is written ONLY into the company it was typed in. The store follows the server's active
       company, so right after a switch it already shows the new one: never write the old company's estimate there (QA-1 2026-10-16). The
       local copy (app.js autoSaveNow) stays in the old company's own slot. The header pins the company for a save that is still queued. */
    var home = BLD._cid !== undefined && BLD._cid !== null && BLD._cid !== '' ? String(BLD._cid) : (Store.session ? String(Store.session.activeCompanyId) : '');
    if (!Store.session || home !== String(Store.session.activeCompanyId)) return Promise.resolve(false);
    var payload = { bld: JSON.parse(JSON.stringify(BLD)), ts: ts || new Date().toISOString() };
    var localKey = _ckey('draft');          /* the local copy of THIS estimate: its key is fixed now (the company and the person may be gone when the server answers) */
    var keys = ['new']; if (force && BLD._origId !== undefined && BLD._origId !== null) keys.push('q' + BLD._origId);
    var pending = Promise.all(keys.map(function (k) { return Store.save('drafts', { payload: payload }, { key: k, quiet: true, headers: { 'X-Estimator-Company': home } }); }));
    lastDraftSave = pending.then(function () {}, function () {});         /* a company switch waits for it (draftSettled) */
    return pending.then(function () {
      try {
        var raw = localStorage.getItem(localKey), cur = raw ? JSON.parse(raw) : null;
        if (cur && cur.ts === payload.ts) localStorage.removeItem(localKey);     /* only the copy the server now has */
      } catch (e) { /* ignore */ }
      return true;
    }, function () { return false; });
  };
  /* The latest version is on screen; the person decides whether their typed edits go back on top of it (saving then replaces that version). */
  var heldEdits = null;
  SS.offerEditsBack = function (mine, q) {
    heldEdits = { bld: mine, v: q._v };
    openMo('This quote changed', '<div class="dlg-text">Someone saved <b>' + esc(q.qno) + '</b> while you were editing. The latest version is now loaded.<br><span class="tx-m">Put your typed edits back on top of it? Saving then replaces the latest version with yours.</span></div>', null);
    _moFooter('<button class="btn btn-secondary" onclick="SrvSales.keepLatest()">Keep the latest</button><button class="btn btn-primary" onclick="SrvSales.putEditsBack()">Put my edits back</button>');
  };
  SS.keepLatest = function () { heldEdits = null; closeMo(); };
  SS.putEditsBack = function () {
    var h = heldEdits; heldEdits = null; closeMo();
    if (!h) return;
    BLD = Safe.clean(h.bld); BLD._v = h.v;                 /* based on the latest revision, so Save works and does not hit the same conflict again */
    _bldBase = null; autoSaveNow(); go('build');
    toast('Your edits are back. Check them, then Save.', 5000, 'info');
  };
  SS.dropDrafts = function () {
    if (!on() || !CURRENT_USER) return;
    ['new', (BLD && BLD._origId !== undefined && BLD._origId !== null) ? 'q' + BLD._origId : null].forEach(function (k) {
      if (k) Store.remove('drafts', k, { quiet: true }).then(function () {}, function () {});
    });
  };
  /* newest of the server draft ('new', and the one of the open quote) and the local fallback; cb(draft or null) */
  SS.readDraft = function (local, cb) {
    var keys = ['new'];
    Promise.all(keys.map(function (k) {
      return Store.action('drafts', k, '', undefined, { method: 'GET', quiet: true }).then(function (d) { return d && d.payload && d.payload.bld ? d.payload : null; }, function () { return null; });
    })).then(function (list) {
      var best = local && local.bld ? local : null;
      list.forEach(function (d) { if (d && (!best || String(d.ts || '') > String(best.ts || ''))) best = d; });
      cb(best);
    });
  };

  /* ---- print: from the SAVED record ---- */
  SS.printFromBuilder = function () {
    if (!BLD || !BLD.boms || !BLD.boms.some(function (b) { return (b.items || []).length; })) { toast('Nothing to print. Add at least one item to a BOM first.', 'warning'); return; }
    var saved = (BLD._origId !== undefined && BLD._origId !== null) && !_bldDirty();
    if (saved) { printQ(BLD._origId); return; }
    askConfirm('The printout is made from the SAVED quote, so the quote is saved first.\n\nSave it now and print?', { title: 'Save before printing', okLabel: 'Save and print' }, function () {
      var go = function () { SS.saveQuote({ after: function (q) { printQ(q.id); } }); };
      if (typeof bomChangeGate === 'function') bomChangeGate(go); else go();
    });
  };

  /* ====================================================================== */
  /* product orders                                                            */
  /* ====================================================================== */
  SS.putPO = function (raw) { var p = SS.mapPO(raw); upsert(DB.purchases, p); return p; };
  SS.createPO = function (q) {
    return Store.guard('po:' + q.id, function () {
      return Store.action('quotes', q.id, 'purchase-order', {}).then(function (raw) {
        var po = SS.putPO(raw);
        _updateCounts(); toast('Product order ' + po.no + ' created'); SS.touch();
        purSearch = ''; purFilter = 'all'; purShowVoid = false;      // an old search must not hide the order that was just made
        go('purchase');
      });
    }).catch(function (e) { SS.fail(e, { what: q.qno }); });
  };
  SS.reloadPO = function (id) { return Store.get('purchaseOrders', id).then(function (raw) { SS.putPO(raw); _updateCounts(); if (PAGE !== 'purchase') return;
    var box = typeof document !== 'undefined' ? document.activeElement : null;
    if (box && box.dataset && box.dataset.f && box.addEventListener) {      /* a Vendor / Note is being typed: draw again after the box is left and its save is done */
      box.addEventListener('blur', function () { setTimeout(function () { Promise.all(Object.keys(itemQ).map(function (k) { return itemQ[k]; })).then(function () { SS.reloadPO(id); }); }, 0); }, { once: true });
      return;
    }
    go('purchase'); }, function (e) { SS.fail(e); }); };
  var itemQ = {};                                 /* one queue per line: a save starts after the earlier one of that line, with the new lock */
  function lineQ(k, run) { var p = (itemQ[k] || Promise.resolve()).then(run, run); itemQ[k] = p.catch(function () {}); return p; }
  SS.setReceived = function (po, ii, n) {
    var it = po.items[ii]; if (!it) return Promise.resolve();
    return Store.guard('rc:' + po.id + ':' + it.id, function () {
      return lineQ(po.id + ':' + it.id, function () { return Store.action('purchaseOrders', po.id, 'items/' + it.id, { expected_updated_at: it._v, received_qty: n }, { method: 'PATCH' }).then(function (raw) { if (raw && raw.updated_at) it._v = raw.updated_at; return raw; }); }).then(function () { toast('Saved: ' + (typeof _purItemName === 'function' ? _purItemName(it) + ', ' : '') + n + ' of ' + (+it.qty || 0) + ' received', 2200); return SS.reloadPO(po.id); });
    }).catch(function (e) { SS.fail(e, { what: 'this product order', reload: function () { SS.reloadPO(po.id); } }); SS.reloadPO(po.id); });
  };
  /* Vendor / Note of one line (A-B03): PATCH with the LINE's own lock; no redraw (the cursor stays), edits of one line are sent one after the other so the second uses the new lock */
  SS.setItemText = function (po, ii, f, v) {
    var it = po.items[ii]; if (!it) return Promise.resolve();
    var k = po.id + ':' + it.id;
    var run = function () {
      var body = { expected_updated_at: it._v };
      if (f === 'vendor') body.vendor = v; else { body.po_note = v; if (it.note) body.note = ''; }
      return Store.action('purchaseOrders', po.id, 'items/' + it.id, body, { method: 'PATCH' }).then(function (raw) {
        if (raw && raw.updated_at) it._v = raw.updated_at;
        it[f] = v; if (f === 'poNote') it.note = '';
        toast('Saved: ' + (f === 'vendor' ? 'Vendor' : 'Note') + ' of ' + (typeof _purItemName === 'function' ? _purItemName(it) : 'the line'), 2200);
      });
    };
    return lineQ(k, run).catch(function (e) { SS.fail(e, { what: 'this product order', reload: function () { SS.reloadPO(po.id); } }); SS.reloadPO(po.id); });
  };
  /* A-B04: every open line of one order set to its ordered quantity, line by line (each line has its own lock), then the order is read again */
  SS.receiveAll = function (po, idxs) {
    return Store.guard('rca:' + po.id, function () {
      var chain = Promise.resolve(), n = 0;
      idxs.forEach(function (ii) {
        var it = po.items[ii]; if (!it) return;
        chain = chain.then(function () {
          return lineQ(po.id + ':' + it.id, function () { return Store.action('purchaseOrders', po.id, 'items/' + it.id, { expected_updated_at: it._v, received_qty: +it.qty || 0 }, { method: 'PATCH' }).then(function (raw) { n++; if (raw && raw.updated_at) it._v = raw.updated_at; }); });
        });
      });
      return chain.then(function () { toast('Saved: ' + po.qno + ', ' + n + (n === 1 ? ' line' : ' lines') + ' fully received', 2500); return SS.reloadPO(po.id); });
    }).catch(function (e) { SS.fail(e, { what: 'this product order', reload: function () { SS.reloadPO(po.id); } }); SS.reloadPO(po.id); });
  };
  SS.voidPO = function (po, reason) {
    return Store.guard('pv:' + po.id, function () {
      return Store.action('purchaseOrders', po.id, 'void', { expected_updated_at: po._v, reason: reason }).then(function (raw) { SS.putPO(raw); _updateCounts(); toast('Product order voided', 2500); SS.touch(); go('purchase'); });
    }).catch(function (e) {
      if (e && e.kind === 'conflict' && /received/i.test(e.message || '')) _infoDialog('Cannot void this product order', esc(e.message));
      SS.fail(e, { what: 'this product order', reload: function () { SS.reloadPO(po.id); } });
    });
  };
  SS.reviewed = function (po) {
    return Store.guard('pr:' + po.id, function () {
      return Store.action('purchaseOrders', po.id, 'reviewed', { expected_updated_at: po._v }).then(function (raw) { SS.putPO(raw); toast('Marked as reviewed', 2000); SS.touch(); go('purchase'); });
    }).catch(function (e) { SS.fail(e, { what: 'this product order', reload: function () { SS.reloadPO(po.id); } }); });
  };

  /* ====================================================================== */
  SS.on = on;
  SS.init = function () {
    if (typeof Store === 'undefined') return;
    Store.useServer(['quotes', 'purchaseOrders', 'drafts']);
    Store.registerLoader('sales', function () { return SS.loadAll(); });
  };
  SS.init();
  root.SrvSales = SS;
})(typeof window !== 'undefined' ? window : this);
