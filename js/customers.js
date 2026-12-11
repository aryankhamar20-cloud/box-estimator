'use strict';
/* ═══════════════════════════════════════════════════════════════════
   customers.js - customer list, ONE tabbed editor, documents, delete/archive.

   - The editor keeps a working copy; every tab switch writes the typed
     values back into it, and validation happens only on Save.
   - Quotes are linked to customers by customerId (persistDB links old
     quotes by name once); renaming a customer keeps its quotes.
   - Documents are attached by id (data attributes, no JSON in onclick).
   - Server mode (Phase 3, js/srv-customers.js): DB.customers is a read cache filled by the loader. Save / archive / delete go to the
     server first and the screen takes the server's answer (nothing says "saved" before it arrived); a failure is shown inside the
     form, a stale record (409) offers a reload. Documents are uploaded to the server and opened as blob: URLs from an authenticated
     request, "removed" = voided. Local mode (developer PC) keeps working exactly as before: every server branch starts with _srvCust().
═══════════════════════════════════════════════════════════════════ */
var custSearch = '', custTypeFilter = '', custSort = 'name', custSortDir = 1, custShowArchived = false;
/* 'no phone' is one of the type filter's values (set from the warning list) */
function _custNoPhone(c) { return !String(c.phone || '').trim() && !String(c.phone2 || '').trim(); }
var _cw = null, _cwTab = 0, _cwOrig = null;     // working copy, active tab, record being edited (or null)
var _cwRO = false;                              // server mode: the open customer is view-only for this person
var _cwErr = null;                              // server mode: { text, fields, stale } shown at the top of the open editor
var _cwDocs = null, _cwDocsMsg = '', _cwDocsBusy = false, _cwDocsBad = false;   // server mode: documents of the open customer (null = not loaded yet), status line, upload running

/* ── server mode helpers ────────────────────────────────────────── */
function _srvCust() { return typeof Store !== 'undefined' && Store.mode === 'server' && typeof Store.usesServer === 'function' && Store.usesServer('customers') && typeof SrvCustomers !== 'undefined'; }
function _meId() { return (typeof CURRENT_USER === 'object' && CURRENT_USER && CURRENT_USER.id != null) ? String(CURRENT_USER.id) : ''; }
/* may this person change this customer? server mode: admin / manager, or the person who added it (the server enforces the same). */
function _custCanEdit(c) { if (!c) return true; if (_userCan('edit_masters')) return true; return !!c.createdBy && String(c.createdBy) === _meId(); }
function _qN(c) { return typeof c.quoteCount === 'number' ? c.quoteCount : SU.customerQuotes(DB, c).length; }
function _docN(c) { return typeof c.docCount === 'number' ? c.docCount : (c.documents || []).length; }

/* ── small helpers (Round 2) ── */
function _pluralN(n, one, many) { return (+n === 1) ? one : many; }
/* a customer name inside a toast: at most about 40 characters */
function _cn(v) { var t = String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); return t.length > 40 ? t.slice(0, 40).replace(/\s+$/, '') + '...' : t; }
function _cq(v) { return '"' + _cn(v) + '"'; }
function _kbText(bytes) { var n = +bytes || 0; return n < 1024 ? 'under 1 KB' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }
function _docKind(d) {
  var m = String((d && d.mime) || '').toLowerCase();
  if (!m && d && typeof d.data === 'string') { var mm = /^data:([^;,]+)/.exec(d.data); m = mm ? mm[1].toLowerCase() : ''; }
  return { 'application/pdf': 'PDF', 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP' }[m] || '';
}
function _pricedText(n) { n = +n || 0; return n + ' ' + _pluralN(n, 'product', 'products') + ' priced'; }
/* the Documents and Pricelist tabs: say when the change is kept */
function _custSaveNote(kind) {
  var t = kind === 'docs-srv' ? 'Documents and pricelists are saved as soon as you add them.'
    : kind === 'docs-local' ? 'Documents are kept when you press ' + (_cw && !_cw.id ? 'Add customer.' : 'Save changes.')
    : 'Pricelist changes are saved as soon as you press Assign or Unassign.';
  return '<div class="tx-sm tx-m cust-savenote" style="margin:0 0 8px">' + Safe.esc(t) + '</div>';
}
/* Name rules: at least 2 characters; with the server: none of < > " (the server refuses them; local data is stored as typed and always shown as text); the box is marked and the reason says which */
function _custNameErrs(name, firm) {
  var e = {}, n = String(name || '').trim(), f = String(firm || '').trim();
  if (n.length < 2) e.name = 'Enter a name of at least 2 characters.';
  else if (_srvCust() && /[<>"]/.test(n)) e.name = 'Name cannot contain < > or " characters. Remove them, then save again.';
  if (_srvCust() && /[<>"]/.test(f)) e.firm = 'Firm cannot contain < > or " characters. Remove them, then save again.';
  return e;
}
/* Same name / look-alike names: one question. A customer with the same name and the same details is a hard stop under the Name box. go() saves. */
function _custSimilarGo(name, rec, go) {
  var res = Similar.check('customer', name, { orig: _cwOrig, rec: rec });
  if (res.dup) {
    var m = 'A customer named ' + _cq(res.dup.name) + ' with the same details already exists. Change the name or a detail.';
    _custShowErr({ text: m, fields: { name: m }, plain: true });
    return;
  }
  if (!res.near.length) { go(); return; }
  var first = res.near[0].rec;
  askConfirm('A customer with a similar name already exists: ' + res.near.map(function (x) { return _cq(x.name); }).join(', ') + '.',
    { title: 'Similar customer found', okLabel: 'Save anyway', cancelLabel: 'Keep editing', extra: { label: 'Open existing', run: function () { if (first && first.id != null) { _cw = null; _cwOrig = null; closeMo(); openEditCustomer(first.id); } } } },
    function () { go(); });
}
/* Server mode: the quote count of a customer is kept by the server. When a quote is saved, voided, restored or given to another customer
   (js/srv-sales.js putQuote calls this), the customers it touches are read again; at once when the Customers page is open, else when it is opened. */
var _custStaleIds = {};
function custQuotesChanged(q, was) {
  if (!q || !_srvCust()) return;
  var ids = [], now = q.customerId != null && q.customerId !== '' ? String(q.customerId) : '', before = was && was.c != null && was.c !== '' ? String(was.c) : '';
  if (now) ids.push(now);
  if (before && before !== now) ids.push(before);
  var isVoid = q.status === 'void' || !!q.voidedAt;
  if (!ids.length || (was && before === now && was.v === isVoid)) return;
  ids.forEach(function (id) { _custStaleIds[id] = true; });
  if (typeof PAGE === 'string' && PAGE === 'customers') _custRefreshStale();
}
function _custRefreshStale() {
  var ids = Object.keys(_custStaleIds);
  if (!ids.length || !_srvCust()) return;
  _custStaleIds = {};
  Promise.all(ids.map(function (id) { return SrvCustomers.reloadOne(id).then(null, function () { return null; }); })).then(function () { _custListRefresh(); });
}
/* after a save the page is drawn again: the cursor goes to that customer's row (else the Add button), so a keyboard user is not dropped at the top */
function _custFocusRow(id) {
  setTimeout(function () {
    var rows = document.querySelectorAll('#cust-body tr.cust-row'), row = null, i;
    for (i = 0; i < rows.length; i++) if (rows[i].getAttribute('data-id') === String(id)) { row = rows[i]; break; }
    var t = row || document.querySelector('#tbar-acts .btn-primary');
    if (t && t.focus) { try { t.focus(); } catch (e) { /* focus is a convenience */ } }
  }, 80);
}
/* Esc in the search box empties it (the box keeps the cursor) */
function custSearchKey(e, el) { if (e && e.key === 'Escape' && el && el.value) { e.preventDefault(); e.stopPropagation(); el.value = ''; custFilterInput(''); } }
/* "Open pricelist" in the Pricelist tab: leave the customer window (ask first when something was typed) and open that list */
function custOpenPl(plId) {
  var go2 = function () { _cw = null; _cwOrig = null; closeMo(); if (typeof openPricelistTpl === 'function') openPricelistTpl(plId); };
  if (typeof _moDirty !== 'undefined' && _moDirty && typeof askConfirm === 'function') { askConfirm('You changed something in this window and have not saved it.', { title: 'Discard changes?', okLabel: 'Discard changes', cancelLabel: 'Keep editing', danger: true }, go2); return; }
  go2();
}

function _custTypes() {
  var t = ML.customerTypes.slice();
  DB.customers.forEach(function (c) { if (c.type && t.indexOf(c.type) < 0) t.push(c.type); });
  return t;
}
function _custList() {
  var q = _q(custSearch).trim();
  var list = DB.customers.filter(function (c) {
    if (c.archived && !custShowArchived) return false;
    if (q && _q([c.name, c.firm, c.phone, c.city, c.state, c.gstin, c.type].join(' ')).indexOf(q) < 0) return false;
    if (custTypeFilter && !_fl(custTypeFilter).some(function (t) {                       /* any of the ticked ones */
      if (t === '_docs') return _docN(c) > 0;
      if (t === '_nophone') return _custNoPhone(c);
      if (t === '_pl') return DB.pricelists.some(function (pl) { return pl.assignedTo != null && _same(pl.assignedTo, c.id); });
      return c.type === t;
    })) return false;
    return true;
  });
  var key = custSort;
  list.sort(function (a, b) {
    var x = key === 'id' ? (+a.id || 0) : _q(a[key]), y = key === 'id' ? (+b.id || 0) : _q(b[key]);
    if (key === 'rating') { x = SU.ratingStars(a.rating).n; y = SU.ratingStars(b.rating).n; }
    return custSortDir * (x < y ? -1 : x > y ? 1 : 0);
  });
  return list;
}
/* rating as five small SVG stars: filled = star-on (text-safe amber token), empty = star-off; the words are in aria-label */
function _starsHtml(rating) {
  var n = SU.ratingStars(rating).n, out = '', i;
  for (i = 0; i < 5; i++) out += '<svg class="' + (i < n ? 'star-on' : 'star-off') + '" width="12" height="12" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M10 2l2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.7-4.8 2.7 1-5.4-4-3.8 5.4-.7z"/></svg>';
  return '<span class="rt-stars" role="img" aria-label="' + Safe.attr(rating ? 'Rating ' + rating + ': ' + n + ' of 5 stars' : 'No rating') + '" title="' + Safe.attr(rating ? 'Rating ' + rating : 'No rating') + '">' + out + '</span>';
}
/* the row buttons. Local mode: Quote, Edit, Delete/Restore (as always). Server mode never deletes a customer (CEO): admin and manager archive / restore,
   a user only quotes and opens (the editor is read-only for a customer somebody else added). */
function _custActs(c) {
  var acts = c.archived ? [] : [{ i: 'plus', l: 'New quote for ' + c.name, f: 'useCustomer', t: 'New quote' }];      // an archived (hidden) customer gets no new quote: restore first
  if (!_srvCust()) {
    acts.push({ i: 'edit', l: 'Edit customer ' + c.name, f: 'openEditCustomer', t: 'Edit' });
    acts.push(c.archived ? { i: 'restore', l: 'Restore customer ' + c.name, f: 'deleteCustomer' } : { i: 'trash', l: 'Delete customer ' + c.name, f: 'deleteCustomer', c: 'text-danger' });
    return acts;
  }
  acts.push({ i: 'edit', l: (_custCanEdit(c) ? 'Edit customer ' : 'View customer ') + c.name, f: 'openEditCustomer', t: _custCanEdit(c) ? 'Edit' : 'View' });
  if (c.archived) { if (_userCan('edit_masters')) acts.push({ i: 'restore', l: 'Restore customer ' + c.name, f: 'restoreCustomer' }); }
  else {
    if (_userCan('edit_masters')) acts.push({ i: 'void', l: 'Archive customer ' + c.name, f: 'archiveCustomer' });
  }
  return acts;
}
/* columns of the list: the tick box column is there when the role has a bulk action (js/bulk.js) */
function _custCs() { return typeof bulkOn === 'function' && bulkOn('cust') ? 9 : 8; }
function _custRows() {
  var list = _custList();
  if (typeof lhGroupSort === 'function') list = lhGroupSort(list);
  var html = list.map(function (c, ci) {
    var qcnt = _qN(c), docCnt = _docN(c), id = Safe.esc(c.id);
    var typeTag = c.type && !(c.type === 'Business' && ML.customerTypes.indexOf('Business') < 0) ? '<span class="badge badge-info">' + Safe.esc(c.type) + '</span>' : '';
    return (typeof lhGroupHead === 'function' ? lhGroupHead(c, list[ci - 1], _custCs(), list) : '') + '<tr data-id="' + id + '" tabindex="0" role="link" aria-label="' + Safe.attr('Open customer ' + c.name) + '" onclick="openEditCustomer(this.dataset.id)" class="cust-row' + (c.archived ? ' cust-arch' : '') + '">' +
      (typeof bulkRowCk === 'function' ? bulkRowCk('cust', c.id, c.name, '', true) : '') +
      '<td class="cc-nm"><div class="cust-name">' + Safe.esc(c.name) + (c.archived ? ' <span class="badge badge-secondary tx-cap">archived</span>' : '') + '</div><div class="cust-firm">' + Safe.esc(c.firm || '') + '</div>' + (typeTag ? '<div style="margin-top:3px">' + typeTag + '</div>' : '') + '</td>' +
      '<td class="cust-phone cc-ph' + (c.phone ? '' : ' no-val') + '">' + (c.phone ? Safe.esc(c.phone) : '<span class="tx-m">—</span>') + '</td>' +
      '<td class="cust-meta cc-ct' + (c.city ? '' : ' no-val') + '">' + (c.city ? Safe.esc(c.city) + (c.state ? ', ' + Safe.esc(c.state) : '') : '<span class="tx-m">—</span>') + '</td>' +
      '<td class="cc-gs' + (c.gstin ? '' : ' no-val') + '">' + (c.gstin ? '<span class="mono tx-sm">' + Safe.esc(c.gstin) + '</span>' : '<span class="tx-m">—</span>') + '</td>' +
      '<td class="td-c cc-rt">' + Safe.raw(_starsHtml(c.rating)) + '</td>' +
      (qcnt > 0 ? '<td class="td-c cc-qt" onclick="event.stopPropagation()"><button type="button" class="badge badge-primary" style="border:0;cursor:pointer" title="Show quotes" aria-label="' + Safe.attr('Show ' + qcnt + ' ' + _pluralN(qcnt, 'quote', 'quotes') + ' of ' + c.name) + '" data-id="' + id + '" onclick="custQuotes(this.dataset.id)">' + qcnt + '<span class="only-phone-i">&nbsp;' + _pluralN(qcnt, 'quote', 'quotes') + '</span></button></td>'
        : '<td class="td-c cc-qt"><span class="badge badge-secondary" title="Quotes">' + qcnt + '<span class="only-phone-i">&nbsp;' + _pluralN(qcnt, 'quote', 'quotes') + '</span></span></td>') +
      '<td class="td-c cc-dc' + (docCnt > 0 ? '' : ' no-val') + '">' + (docCnt > 0 ? '<span class="badge badge-info" title="Documents">' + docCnt + '<span class="only-phone-i">&nbsp;' + _pluralN(docCnt, 'doc', 'docs') + '</span></span>' : '<span class="tx-m">—</span>') + '</td>' +
      '<td class="td-actions cc-ac" onclick="event.stopPropagation()">' + Safe.raw(_rowActs(c.id, _custActs(c), 'Actions for ' + c.name)) + '</td></tr>';
  }).join('');
  if (!html && _srvCust() && SrvCustomers.status() === 'loading') return { html: Safe.raw('<tr class="empty-row"><td colspan="' + _custCs() + '" style="padding:0"><div class="empty" role="status"><div class="empty-title">Loading customers...</div></div></td></tr>'), count: 0 };
  if (!html && _srvCust() && SrvCustomers.status() === 'error') return { html: Safe.raw('<tr class="empty-row"><td colspan="' + _custCs() + '" style="padding:0"><div class="empty" role="alert"><div class="empty-title">The customers could not be loaded</div><div class="tx-sm tx-m mt2">' + Safe.esc(Store.messageFor(SrvCustomers.error())) + '</div><button class="btn btn-secondary mt2" onclick="custReload()">Try again</button></div></td></tr>'), count: 0 };
  return { html: Safe.raw(html || '<tr class="empty-row"><td colspan="' + _custCs() + '" style="padding:0"><div class="empty"><div class="empty-title">' + (custSearch || custTypeFilter ? 'No matching customers' : 'No customers yet') + '</div>' +
    (custSearch || custTypeFilter ? '<button class="btn btn-secondary mt2" onclick="custSearch=\'\';custTypeFilter=\'\';go(\'customers\')">Clear filters</button>' : '<button type="button" class="btn btn-secondary mt2" onclick="openAddCustomer()">' + _ico('plus') + 'Add customer</button>') + '</div></td></tr>'), count: list.length };
}
/* sortable header (button in th + aria-sort); Rating starts with the best customers first */
function _custTh(col, label, cls) {
  var on = custSort === col, st = on ? (custSortDir > 0 ? 'ascending' : 'descending') : 'none';
  return '<th scope="col"' + (cls ? ' class="' + Safe.attr(cls) + '"' : '') + ' aria-sort="' + st + '"><button type="button" class="th-sort' + (on ? ' on' : '') + '" data-col="' + Safe.attr(col) + '" onclick="custSortCol(this.dataset.col)">' + Safe.esc(label) + '<span class="th-arrow" aria-hidden="true"></span></button></th>';
}
function custSortCol(col) {
  if (['name', 'city', 'rating'].indexOf(col) < 0) return;
  if (custSort === col) custSortDir *= -1; else { custSort = col; custSortDir = col === 'rating' ? -1 : 1; }
  go('customers');
  setTimeout(function () { var b = document.querySelector('#cnt button.th-sort[data-col="' + col + '"]'); if (b && b.focus) b.focus(); }, 0);
}
/* the four counters above the list: drawn again when a document or a pricelist action in the open customer changes them */
function _custKpiHtml() {
  var live = DB.customers.filter(function (c) { return !c.archived; });
  var installers = live.filter(function (c) { return c.type === 'Installer'; }).length;
  var withDocs = live.filter(function (c) { return _docN(c) > 0; }).length;
  var withPl = live.filter(function (c) { return DB.pricelists.some(function (pl) { return pl.assignedTo != null && _same(pl.assignedTo, c.id); }); }).length;
  return '<div class="o_kpi drillable" tabindex="0" role="link" onclick="drillCustomers(\'\',\'All customers\')"><div class="o_kpi_label" data-info="All Customers">All Customers</div><div class="o_kpi_value kpi-v">' + live.length + '</div></div>' +
    '<div class="o_kpi drillable" tabindex="0" role="link" onclick="drillCustomers(\'Installer\',\'Installers\')"><div class="o_kpi_label" data-info="Installers">Installers</div><div class="o_kpi_value kpi-v">' + installers + '</div></div>' +
    '<div class="o_kpi drillable" tabindex="0" role="link" onclick="drillCustomers(\'_docs\',\'With documents\')"><div class="o_kpi_label" data-info="With Documents">With Documents</div><div class="o_kpi_value kpi-v">' + withDocs + '</div></div>' +
    '<div class="o_kpi drillable" tabindex="0" role="link" onclick="drillCustomers(\'_pl\',\'With pricelist\')"><div class="o_kpi_label" data-info="With Pricelist">With Pricelist</div><div class="o_kpi_value kpi-v">' + withPl + '</div></div>';
}
function _custKpiRefresh() { if (typeof PAGE !== 'string' || PAGE !== 'customers') return; var k = document.getElementById('cust-kpi'); if (k) k.innerHTML = Safe.raw(_custKpiHtml()); }
function rCustomers() {
  if (_srvCust() && Object.keys(_custStaleIds).length) setTimeout(_custRefreshStale, 0);      // quote counts that changed while another page was open
  var r = _custRows();
  var kpi = '<div class="o_kpi_strip" id="cust-kpi">' + _custKpiHtml() + '</div>';
  /* the page header (app.js) carries the ONE purple "Add Customer" button and the CSV export; nothing is repeated here */
  var noPhone = DB.customers.filter(function (c) { return !c.archived && _custNoPhone(c); }).length;
  var typeSel = '<label class="lh-f" data-info="Customer Type">Type<select data-multi data-sel="' + Safe.attr(custTypeFilter) + '" aria-label="Type" onchange="custTypeFilter=this.value;go(\'customers\')"><option value="">All types</option>' +
    _custTypes().map(function (t) { return '<option' + (_fhas(custTypeFilter, t) ? ' selected' : '') + '>' + Safe.esc(t) + '</option>'; }).join('') +
    '<option value="_docs"' + (_fhas(custTypeFilter, '_docs') ? ' selected' : '') + '>With documents</option><option value="_pl"' + (_fhas(custTypeFilter, '_pl') ? ' selected' : '') + '>With pricelist</option>' +
    (_fhas(custTypeFilter, '_nophone') ? '<option value="_nophone" selected>No phone number</option>' : '') + '</select></label>';
  var sortBox = '<label class="lh-f only-phone">Sort by<select aria-label="Sort by" onchange="custSetSort(this.value)" title="Sort"><option value="name|1"' + (custSort === 'name' && custSortDir === 1 ? ' selected' : '') + '>Name A-Z</option><option value="name|-1"' + (custSort === 'name' && custSortDir === -1 ? ' selected' : '') + '>Name Z-A</option><option value="city|1"' + (custSort === 'city' ? ' selected' : '') + '>City</option><option value="rating|-1"' + (custSort === 'rating' ? ' selected' : '') + '>Rating</option><option value="id|-1"' + (custSort === 'id' ? ' selected' : '') + '>Recent first</option></select></label>';
  var archBox = '<label class="lh-chk"><input type="checkbox" class="form-check-input" ' + (custShowArchived ? 'checked' : '') + ' onchange="custShowArchived=this.checked;go(\'customers\')"> Include archived</label>';
  var toolbar = lhTools('<input id="cust-search" type="search" class="lh-search" aria-label="Search customers" placeholder="Search customers…" value="' + Safe.esc(custSearch) + '" oninput="custFilterInput(this.value)" onkeydown="custSearchKey(event,this)" style="width:100%" autocomplete="off" spellcheck="false">' +
    lhFilter((custTypeFilter ? 1 : 0) + (custShowArchived ? 1 : 0), typeSel + sortBox + archBox, "custClearFilters()") +
    lhWarn([{ label: 'No phone number', n: noPhone, on: _fhas(custTypeFilter, '_nophone'), code: "custToggleNoPhone()" }]));
  var counts = '<div class="lh-count"><span class="list-count" id="cust-count">' + Safe.esc(_custCountText(r.count)) + '</span>' + _custMoreBtn() + '</div>';
  return '<div class="mod-wrap">' + kpi + toolbar + (typeof bulkHost === 'function' ? bulkHost('cust') : '') + '<div class="o_card o_card_flush" style="overflow:hidden"><div class="o_list_renderer"><table class="o_list_table cards cust-table"><thead><tr>' + (typeof bulkHead === 'function' ? bulkHead('cust') : '') + _custTh('name', 'Name / Firm') + '<th scope="col">Phone</th>' + _custTh('city', 'City / State') + '<th scope="col">GSTIN</th>' + _custTh('rating', 'Rating', 'td-c') + '<th scope="col" class="td-c">Quotes</th><th scope="col" class="td-c">Docs</th><th scope="col" style="width:190px"><span class="sr-only">Actions</span></th></tr></thead><tbody id="cust-body">' + Safe.esc(r.html) + '</tbody></table></div></div>' + counts + '</div>';
}
/* "12 customers"; in server mode with more on the server than loaded: "12 of 2,431 loaded" + the Load more button */
function _custCountText(n) {
  if (_srvCust() && SrvCustomers.partial()) return n + ' shown, ' + SrvCustomers.loaded() + ' of ' + SrvCustomers.total() + ' loaded';
  return n + (n === 1 ? ' customer' : ' customers');
}
function _custMoreBtn() {
  return (_srvCust() && SrvCustomers.partial()) ? '<button type="button" class="btn btn-secondary" id="cust-more" onclick="custLoadMore(this)">Load more</button>' : '';
}
function custFilterInput(v) {
  custSearch = v;
  _timer('cust', function () {
    var r = _custRows(), b = document.getElementById('cust-body'), c = document.getElementById('cust-count');
    if (b) b.innerHTML = Safe.esc(r.html); if (c) c.textContent = _custCountText(r.count);
    if (typeof bulkSync === 'function') bulkSync('cust');
    /* server mode, only part of the customers loaded: the server searches the rest and what it finds joins the list */
    if (_srvCust() && SrvCustomers.partial() && custSearch.trim()) {
      var asked = custSearch;
      SrvCustomers.search(asked).then(function (added) {
        if (!added || asked !== custSearch || typeof PAGE !== 'string' || PAGE !== 'customers') return;
        var r2 = _custRows(), b2 = document.getElementById('cust-body'), c2 = document.getElementById('cust-count');
        if (b2) b2.innerHTML = Safe.esc(r2.html); if (c2) c2.textContent = _custCountText(r2.count);
        if (typeof bulkSync === 'function') bulkSync('cust');
      }, function () { /* the Store already told the person */ });
    }
  });
}
function custReload() { if (!_srvCust()) return; Store.guard('cust-reload', function () { return SrvCustomers.load(); }).then(function () { go('customers'); }, function () { go('customers'); }); }
function custLoadMore(btn) { if (!_srvCust()) return; Store.guard(btn || 'cust-more', function () { return SrvCustomers.loadMore(); }).then(function () { go('customers'); }, function () { go('customers'); }); }
function custClearFilters() { custTypeFilter = ''; custShowArchived = false; go('customers'); }
function custToggleNoPhone() { custTypeFilter = _ftog(custTypeFilter, '_nophone', ''); go('customers'); }
function custSetSort(v) { var p = v.split('|'); custSort = p[0]; custSortDir = +p[1]; go('customers'); }

/* ── editor ─────────────────────────────────────────────────────── */
var _CUST_FIELDS = [   // [workingKey, elementId, kind]
  ['name', 'c-name'], ['firm', 'c-firm'], ['phone', 'c-phone'], ['phone2', 'c-phone2'], ['email', 'c-email'], ['website', 'c-web'],
  ['address', 'c-addr'], ['city', 'c-city'], ['state', 'c-state'], ['pin', 'c-pin'], ['country', 'c-country'],
  ['type', 'c-type'], ['industry', 'c-industry'], ['gstin', 'c-gstin'], ['gstType', 'c-gsttype'], ['pan', 'c-pan'], ['payTerms', 'c-terms'], ['creditLimit', 'c-credit'],
  ['rating', 'c-rating'], ['priority', 'c-priority'], ['source', 'c-source'], ['tags', 'c-tags', 'tags'], ['salesperson', 'c-sales'], ['notes', 'c-notes'],
  ['bank', 'c-bank'], ['ifsc', 'c-ifsc'], ['bankName', 'c-bankname']
];
function _custCollect() {
  if (!_cw) return;
  _CUST_FIELDS.forEach(function (f) {
    var el = document.getElementById(f[1]); if (!el) return;
    _cw[f[0]] = f[2] === 'tags' ? el.value.split(',').map(function (t) { return t.trim(); }).filter(Boolean) : el.value;
  });
}
function _opts(list, cur, blank) {
  var l = list.slice(); if (cur && l.indexOf(cur) < 0) l.push(cur);
  return (blank !== undefined ? ['']: []).concat(l).map(function (s) { return '<option value="' + Safe.esc(s) + '"' + (cur === s ? ' selected' : '') + '>' + Safe.esc(s || blank) + '</option>'; }).join('');
}
/* label = plain text (escaped here). inner = markup built by inp()/_opts()/literals in this file, where every data value goes through Safe.esc (REVIEW triaged). */
function _fld(label, inner, req) { return '<div class="mo-field-row"><span class="mo-field-lbl' + (req ? ' req' : '') + '">' + Safe.esc(label) + '</span><div class="mo-field-val">' + Safe.raw(inner) + '</div></div>'; }
function _custBody(tab) {
  var c = _cw;
  /* REVIEW triage: the two optional attributes below are built from numbers / keywords passed by the call sites in this file (never from data) */
  /* maxlen: number or 0; mode: inputmode keyword or '' (both come from this file, escaped anyway) */
  function inp(id, key, ph, maxlen, mode) {
    return '<input id="' + Safe.attr(id) + '" value="' + Safe.attr(c[key] == null ? '' : c[key]) + '" placeholder="' + Safe.attr(ph || '') + '"' +
      (maxlen ? ' maxlength="' + Safe.num(maxlen) + '"' : '') + (mode ? ' inputmode="' + Safe.attr(mode) + '"' : '') + '>';
  }
  if (tab === 0) {
    return '<div class="mo-section"><div class="o_horizontal_separator">Contact Information</div><div class="mo-field-group">' +
      _fld('Contact name', inp('c-name', 'name', 'Name or firm'), true) + _fld('Firm / Company', inp('c-firm', 'firm', 'Company name')) +
      '<div class="mo-pair">' + _fld('Mobile', inp('c-phone', 'phone', '+91', 0, 'tel')) + _fld('Alternate Phone', inp('c-phone2', 'phone2', '+91', 0, 'tel')) + '</div>' +
      _fld('Email', inp('c-email', 'email', 'name@example.com', 0, 'email')) + _fld('Website', inp('c-web', 'website', 'www.example.com')) + '</div>' +
      '<div class="o_horizontal_separator">Address</div><div class="mo-field-group">' +
      _fld('Address', '<textarea id="c-addr" rows="2" maxlength="400" style="resize:vertical">' + Safe.esc(c.address || '') + '</textarea>') + _fld('City', inp('c-city', 'city', 'City')) +
      '<div class="mo-pair">' + _fld('State', '<select id="c-state">' + _opts(ML.indiaStates, c.state, 'Select state...') + '</select>') + _fld('PIN Code', inp('c-pin', 'pin', '6 digits', 6, 'numeric')) + '</div>' + _fld('Country',inp('c-country', 'country', 'Country')) + '</div></div>';
  }
  if (tab === 1) {
    return '<div class="mo-section"><div class="o_horizontal_separator">Business Details</div><div class="mo-field-group">' +
      _fld('Customer Type', '<select id="c-type">' + _opts(ML.customerTypes, c.type, 'Select type...') + '</select>') + _fld('Industry', '<select id="c-industry">' + _opts(ML.industries, c.industry, 'Select industry...') + '</select>') +
      '<div class="mo-pair">' + _fld('GSTIN', inp('c-gstin', 'gstin', '15 characters', 15)) + _fld('GST Type', '<select id="c-gsttype">' + _opts(ML.gstTypes, c.gstType, 'Select GST type...') + '</select>') + '</div>' +
      '<div class="mo-pair">' + _fld('PAN', inp('c-pan', 'pan', '10 characters', 10)) + _fld('Payment Terms', '<select id="c-terms">' + _opts(ML.paymentTerms, c.payTerms, 'Select terms...') + '</select>') + '</div>' +
      _fld('Credit Limit (₹)', inp('c-credit', 'creditLimit', '0', 0, 'decimal')) + '</div>' +
      '<div class="o_horizontal_separator">CRM</div><div class="mo-field-group">' +
      '<div class="mo-pair">' + _fld('Rating', '<select id="c-rating">' + _opts(ML.ratings, c.rating, 'No rating') + '</select>') + _fld('Priority', '<select id="c-priority">' + _opts(ML.priorities, c.priority, 'Select...') + '</select>') + '</div>' +
      _fld('Lead Source', '<select id="c-source">' + _opts(ML.leadSources, c.source, 'Select source...') + '</select>') +
      _fld('Tags', '<input id="c-tags" value="' + Safe.esc((c.tags || []).join(', ')) + '" placeholder="Comma separated">') + _fld('Salesperson', inp('c-sales', 'salesperson', '')) +
      _fld('Notes', '<textarea id="c-notes" rows="2" style="resize:vertical">' + Safe.esc(c.notes || '') + '</textarea>') + '</div>' +
      '<div class="o_horizontal_separator">Bank Details</div><div class="mo-field-group">' +
      '<div class="mo-pair">' + _fld('Account No.', inp('c-bank', 'bank', '')) + _fld('IFSC', inp('c-ifsc', 'ifsc', '11 characters')) + '</div>' + _fld('Bank Name', inp('c-bankname', 'bankName', '')) + '</div></div>';
  }
  if (tab === 2) {
    if (_srvCust()) return _custDocsServer();
    var docs = c.documents || [], total = docs.reduce(function (s, d) { return s + (d.data ? d.data.length : 0); }, 0);
    var rows = docs.length ? docs.map(function (d) {
      return '<div class="doc-item"><div class="doc-item-info"><div class="doc-item-name">' + Safe.esc(d.name) + '</div><div class="doc-item-meta">' + Safe.esc(d.type) + (_docKind(d) ? ' · ' + _docKind(d) : '') + ' · added ' + Safe.esc(fmtDate(d.added)) + (d.size ? ' · ' + _kbText(d.size) : '') + (d.data ? '' : ' · no file') + '</div></div>' +
        '<div style="display:flex;gap:6px">' + (d.data ? '<button class="btn btn-secondary btn-sm" data-did="' + Safe.esc(d.id) + '" onclick="custDocView(this.dataset.did)">View</button><button class="btn btn-secondary btn-sm" data-did="' + Safe.esc(d.id) + '" onclick="custDocDownload(this.dataset.did)">Download</button>' : '') +
        '<button class="btn btn-secondary btn-sm text-danger" data-did="' + Safe.esc(d.id) + '" onclick="custDocDel(this.dataset.did)">Remove</button></div></div>';
    }).join('') : '<div class="tx-m" style="text-align:center;padding:24px">No documents attached yet</div>';
    return '<div class="mo-section"><div class="o_horizontal_separator">Customer Documents</div>' + _custSaveNote('docs-local') + '<div class="mo-field-group">' + rows + '</div>' +
      (total ? '<div class="tx-xs tx-m" style="margin:6px 0">Files for this customer: ' + (total / 1024).toFixed(0) + ' KB (browser storage is limited to about 5 MB in total)</div>' : '') +
      (/No documents/i.test(rows) ? '<div class="doc-attach">' : '<button type="button" class="btn btn-secondary btn-sm" onclick="var n=this.nextElementSibling;if(n){n.className=\x27doc-attach\x27;this.disabled=true}">Add document</button><div class="doc-attach is-off">') + '<div class="doc-attach-t">Attach new document (PDF, JPG, PNG or WebP, max 512 KB)</div>' +
      _fld('Type', '<select id="doc-type">' + ML.docTypes.map(function (s) { return '<option>' + Safe.esc(s) + '</option>'; }).join('') + '</select>') +
      _fld('Name', '<input id="doc-name" placeholder="Document name">') + _fld('File', '<input type="file" id="doc-file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" class="doc-file">') +
      '<button type="button" class="btn btn-secondary" style="margin-top:8px" onclick="custDocAdd()">' + _ico('upload') + 'Attach</button></div></div>';
  }
  var pls = DB.pricelists.filter(function (pl) { return pl.assignedTo != null && _cw.id && _same(pl.assignedTo, _cw.id); });
  var free = DB.pricelists.filter(function (pl) { return pl.assignedTo == null && pl.status !== 'archived'; });
  if (!_cw.id) return '<div class="mo-section"><div class="alert alert-info">Save the customer first, then assign pricelists here.</div></div>';
  if (typeof _userCan === 'function' && !_userCan('edit_masters')) return '<div class="mo-section"><div class="alert alert-info">Pricelists are given to customers by a manager or an administrator.' + (pls.length ? ' Assigned: ' + Safe.esc(pls.map(function (pl) { return pl.name; }).join(', ')) + '.' : '') + '</div></div>';
  return '<div class="mo-section"><div class="o_horizontal_separator">Assigned pricelists</div>' + _custSaveNote('pl') +
    (pls.length ? pls.map(function (pl) {
      return '<div class="mo-field-group"><div class="mo-field-row"><span class="mo-field-lbl">Name</span><span class="fw6">' + Safe.esc(pl.name) + '</span></div><div class="mo-field-row"><span class="mo-field-lbl">Prices</span><span>' + _pricedText(_plOnServer() && !pl._loaded ? Safe.num(pl.priceCount || 0) : Object.keys(pl.prices || {}).length) + '</span></div>' +
        '<div class="mo-field-row" style="justify-content:flex-end"><button class="btn btn-secondary btn-sm" data-id="' + Safe.esc(pl.id) + '" onclick="custOpenPl(this.dataset.id)">Open pricelist</button> <button class="btn btn-secondary btn-sm text-danger" data-id="' + Safe.esc(pl.id) + '" onclick="custUnassignPl(this.dataset.id)">Unassign</button> <button class="btn btn-secondary btn-sm" data-id="' + Safe.esc(pl.id) + '" onclick="exportTplCSV(this.dataset.id)">Export CSV</button></div></div>';
    }).join('') : '<div class="m-empty">No pricelists assigned.</div>') +
    '<div class="o_horizontal_separator" style="margin-top:14px">Assign an existing pricelist</div>' +
    (free.length ? '<div class="mo-field-group">' + _fld('Pricelist', '<select id="c-pl-assign"><option value="">Select...</option>' + free.map(function (pl) { return '<option value="' + Safe.esc(pl.id) + '">' + Safe.esc(pl.name) + '</option>'; }).join('') + '</select>') + '<div class="mo-field-row" style="justify-content:flex-end"><button class="btn btn-secondary" onclick="custAssignPl()">Assign</button></div></div>'
      : '<div class="m-empty">No unassigned pricelists. Create one on Product Manager.</div>') + '</div>';
}
function _custTabs(active) {
  return '<div class="nav-tabs" role="tablist" aria-label="Customer sections">' + ['General', 'Business', 'Documents', 'Pricelist'].map(function (t, i) {
    var on = i === active;
    return '<button type="button" role="tab" id="ctab-' + i + '" class="nav-link' + (on ? ' active' : '') + '" aria-selected="' + (on ? 'true' : 'false') + '" aria-controls="cpanel" tabindex="' + (on ? '0' : '-1') + '" data-t="' + i + '" onclick="custTab(+this.dataset.t)">' + t + '</button>';
  }).join('') + '</div>';
}
function _custPage(tab) { return _custTabs(tab) + _custErrHtml() + '<div role="tabpanel" id="cpanel" aria-labelledby="ctab-' + Safe.num(tab) + '">' + _custBody(tab) + '</div>'; }
function _custRender() { var mb = document.getElementById('mo-b'); if (mb) mb.innerHTML = Safe.raw(_custPage(_cwTab)); _custAfterRender(); }

/* ── server mode: errors shown inside the form ───────────────────── */
var _CUST_SRV_KEY = { customer_type: 'type', gst_type: 'gstType', pay_terms: 'payTerms', credit_limit: 'creditLimit', bank_account: 'bank', bank_name: 'bankName' };
var _CUST_TAB0 = ['name', 'firm', 'phone', 'phone2', 'email', 'website', 'address', 'city', 'state', 'pin', 'country'];
function _custFieldEl(serverKey) {
  var k = Object.prototype.hasOwnProperty.call(_CUST_SRV_KEY, serverKey) ? _CUST_SRV_KEY[serverKey] : serverKey;
  var f = _CUST_FIELDS.find(function (x) { return x[0] === k; });
  return f ? { key: k, id: f[1] } : null;
}
function _custErrHtml() {
  if (!_cwErr) return '';
  var fk = Object.keys(_cwErr.fields || {});
  /* the message under the box says it; the banner repeats it only when more than one box is refused (and never twice when it is the banner text itself) */
  var same1 = fk.length === 1 && String(_cwErr.fields[fk[0]]).replace(/[.\s]+$/, '').toLowerCase() === String(_cwErr.text).replace(/[.\s]+$/, '').toLowerCase();
  var lines = same1 ? '' : fk.map(function (k) {
    return '<li>' + (_cwErr.plain ? '' : Safe.esc((typeof SrvCustomers !== 'undefined' && SrvCustomers.labels[k]) || k) + ': ') + Safe.esc(_cwErr.fields[k]) + '</li>';
  }).join('');
  return '<div class="alert alert-danger" id="c-err" role="alert" tabindex="-1" style="margin-bottom:10px"><div style="flex:1">' + Safe.esc(_cwErr.text) + (lines ? '<ul style="margin:6px 0 0 18px;padding:0">' + lines + '</ul>' : '') +
    (_cwErr.stale ? '<div style="margin-top:8px"><button type="button" class="btn btn-secondary" onclick="custReloadRecord()">Reload this customer</button> <span class="tx-xs">The values you typed will be replaced.</span></div>' : '') + '</div></div>';
}
/* after every redraw: mark the fields the server (or the checks) refused; a read-only editor disables its inputs */
function _custAfterRender() {
  if (typeof _moNameFields === 'function') _moNameFields();
  if (_cwErr && _cwErr.fields) {
    Object.keys(_cwErr.fields).forEach(function (k) {
      var f = _custFieldEl(k), el = f && document.getElementById(f.id);
      if (el) {
        el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'c-err c-fe-' + f.id); if (el.classList) el.classList.add('is-invalid');
        /* the reason sits right under the red box */
        if (el.parentNode && !document.getElementById('c-fe-' + f.id)) {
          var fe = document.createElement('div'); fe.className = 'field-err'; fe.id = 'c-fe-' + f.id; fe.textContent = String(_cwErr.fields[k]);
          el.parentNode.appendChild(fe);
        }
      }
    });
  }
  if (_cwRO) {
    var all = document.querySelectorAll('#cpanel input, #cpanel select, #cpanel textarea');
    for (var i = 0; i < all.length; i++) { var id = all[i].id || ''; if (id.indexOf('doc-') !== 0) all[i].disabled = true; }
  }
}
function _custShowErr(info) {
  _cwErr = { text: info.text || 'Not saved.', fields: info.fields || {}, stale: !!info.stale, plain: !!info.plain };
  var first = Object.keys(_cwErr.fields)[0], f = first ? _custFieldEl(first) : null;
  if (f) _cwTab = _CUST_TAB0.indexOf(f.key) >= 0 ? 0 : 1;
  _custRender();
  setTimeout(function () { var el = (f && document.getElementById(f.id)) || document.getElementById('c-err'); if (el && el.focus) el.focus(); }, 20);
}
/* 409 stale: read the customer again and open the editor on the fresh values */
function custReloadRecord() {
  if (!_srvCust() || !_cwOrig) return;
  var id = _cwOrig.id;
  Store.guard('cust-reload-one', function () { return SrvCustomers.reloadOne(id); }).then(function (rec) {
    _cwOrig = rec; _cw = JSON.parse(JSON.stringify(rec)); _cwErr = null; _cwDocs = null;
    _custRender(); toast('Reloaded: you now see the latest version.', 3500, 'info');
  }, function (e) {
    if (e && e.status === 404) { SrvCustomers.cacheRemove(id); _cw = null; _cwOrig = null; closeMo(); go('customers'); toast('This customer no longer exists.', 5000, 'warning'); return; }
    _cwErr = { text: Store.messageFor(e), fields: {}, stale: true }; _custRender();
  });
}
function custTab(i) {
  var chosen = _custChosenFile();
  if (chosen && i !== _cwTab) toast(SU.qt(chosen.name) + ' was chosen but not attached. Open Documents, choose it again and click Attach.', 6000, 'warning');
  _custCollect(); _cwTab = i;
  var ae = document.activeElement, fromTab = !!(ae && ae.getAttribute && ae.getAttribute('role') === 'tab');
  _custRender();
  if (i === 2 && _srvCust() && _cw && _cw.id && _cwDocs === null) _custLoadDocs();
  if (fromTab) { var b = document.getElementById('ctab-' + i); if (b && b.focus) b.focus(); }       // the strip is redrawn: keep the keyboard on the chosen tab
}

function openEditCustomer(id) {
  var c = DB.customers.find(function (x) { return _same(x.id, id); });
  if (!c) { toast('That customer is not in the list any more. Reload the page.', 'warning'); return; }
  openAddCustomer(c);
}
function openAddCustomer(existing) {
  /* server mode: a person who may not change this customer (a user, somebody else's customer) gets a read-only view with only a Close button */
  _cwRO = !!(_srvCust() && existing && !_custCanEdit(existing));
  _cwErr = null; _cwDocs = null; _cwDocsMsg = ''; _cwDocsBusy = false; _cwDocsBad = false;
  if (existing && !_userCan('edit_masters') && !_srvCust()) toast('Your role can read this customer and change the notes only.', 4500, 'info');
  _cwOrig = existing || null;
  _cw = existing ? JSON.parse(JSON.stringify(existing)) : { id: '', name: '', firm: '', phone: '', email: '', city: '', address: '', gstin: '', country: 'India', documents: [], tags: [] };
  if (!_cw.documents) _cw.documents = [];
  _cwTab = 0;
  openDlg(existing ? (_cwRO ? 'View customer - ' : 'Edit customer - ') + existing.name : 'Add customer', _custPage(0), _cwRO ? null : saveCustomerForm, { ok: existing ? 'Save changes' : 'Add customer' });
  if (typeof setMoSize === 'function') setMoSize('record');      // a record page: the whole screen
  _custAfterRender();
  if (!_cwRO) setTimeout(function () { var e = document.getElementById('c-name'); if (e && e.focus && !(document.activeElement && document.activeElement.id === 'c-name')) e.focus(); }, 180);      // the cursor starts in the Name box
  if (_cwRO) toast('You can view this customer. Only an admin, a manager or the person who added it can change it.', 5000, 'info');
}
/* the file chosen on the Documents tab but not attached yet (saving or redrawing would drop it) */
function _custChosenFile() { var f = document.getElementById('doc-file'); return (f && f.files && f.files[0]) || null; }
function saveCustomerForm(withoutFile) {
  var chosen = _custChosenFile();
  if (chosen && withoutFile !== true) {
    askConfirm(SU.qt(chosen.name) + ' is chosen but not attached. To keep it, click Cancel and then Attach.', { title: 'Document not attached', okLabel: 'Save without it' }, function () { saveCustomerForm(true); });
    return;
  }
  if (_srvCust()) { _srvSaveForm(); return; }
  if (_cwOrig && !_userCan('edit_masters')) {
    /* role "user": may add customers and write notes on an existing one; every other field of an existing customer stays as it is */
    _custCollect();
    var cur = DB.customers.find(function (x) { return _same(x.id, _cwOrig.id); });
    if (!cur) { toast('That customer is not in the list any more, so the notes were not saved. Reload the page.', 'warning'); return; }
    var svN = _saveFields(cur, ['notes']), newNotes = String((_cw && _cw.notes) || '').trim().slice(0, 2000);
    if (!commit(function () { cur.notes = newNotes; }, function () { _restoreFields(cur, svN); }, 'the notes')) return;
    _cw = null; _cwOrig = null; closeMo(); go('customers'); _custFocusRow(cur.id); toast('Notes saved', 3000, 'success');
    return;
  }
  _custCollect();
  var w = _cw, name = String(w.name || '').trim();
  if (!name) { _custShowErr({ text: 'Name is required.', fields: { name: 'Name is required.' }, plain: true }); return; }
  var nerr = _custNameErrs(name, w.firm);
  if (Object.keys(nerr).length) { _custShowErr({ text: 'Please correct the highlighted fields.', fields: nerr, plain: true }); return; }
  if (typeof Similar !== 'undefined') {                       // same name and details: refused under the Name box; look-alikes: one question
    _custSimilarGo(name, w, function () { _saveCustomerGo(name); });
    return;
  }
  var dup = DB.customers.some(function (x) { return (!_cwOrig || !_same(x.id, _cwOrig.id)) && _q(x.name).trim() === _q(name).trim() && !x.archived; });
  if (dup) {
    askConfirm('A customer named ' + SU.qt(name) + ' already exists. Quotes are linked by customer, so two customers with the same name can be confusing. Save anyway?',
      { title: 'Customer name already exists', okLabel: 'Save anyway' }, function () { _saveCustomerGo(name); });
    return;
  }
  _saveCustomerGo(name);
}
function _saveCustomerGo(name) {
  var w = _cw;
  if (!w) return;                                    // the dialog was closed while the question was open
  var notes = [];
  w.name = name;
  ['firm', 'phone', 'phone2', 'email', 'website', 'address', 'city', 'pin', 'country', 'bank', 'ifsc', 'bankName', 'salesperson', 'notes'].forEach(function (k) { if (typeof w[k] === 'string') w[k] = w[k].trim(); });
  w.gstin = String(w.gstin || '').trim().toUpperCase(); w.pan = String(w.pan || '').trim().toUpperCase();
  if (w.gstin && !SU.checkGSTIN(w.gstin)) notes.push('GSTIN does not look valid (15 characters, e.g. 24AAAAA0000A1Z5)');
  if (w.pan && !SU.checkPAN(w.pan)) notes.push('PAN does not look valid (e.g. AAAAA9999A)');
  if (w.email && !SU.checkEmail(w.email)) notes.push('Email address does not look valid');
  /* a wrong mobile number or PIN is refused with the reason next to the box, like a wrong GSTIN in server mode; nothing is saved */
  var perr = {};
  if (w.phone && !SU.checkPhone(w.phone)) perr.phone = 'Mobile number should have 10 digits.';
  if (w.pin && !/^\d{6}$/.test(w.pin)) perr.pin = 'PIN code should be 6 digits.';
  if (Object.keys(perr).length) { _custShowErr({ text: 'Please correct the highlighted fields.', fields: perr, plain: true }); return; }
  if (w.creditLimit !== '' && w.creditLimit != null) { var cl = SU.parsePrice(w.creditLimit); if (cl === null) w.creditLimit = ''; else if (isNaN(cl) || cl < 0) { toast('Credit limit must be a positive number.', 'warning'); _cwTab = 1; _custRender(); return; } else w.creditLimit = cl; }
  w.createdAt = w.createdAt || today();
  var idx = _cwOrig ? DB.customers.findIndex(function (x) { return _same(x.id, _cwOrig.id); }) : -1, prev = idx >= 0 ? DB.customers[idx] : null;
  var hadId = !!w.id;
  if (!w.id) w.id = uid();
  if (!commit(function () { if (idx >= 0) DB.customers[idx] = w; else DB.customers.unshift(w); },
              function () { if (idx >= 0) DB.customers[idx] = prev; else DB.customers = DB.customers.filter(function (x) { return x !== w; }); if (!hadId) w.id = ''; }, 'the customer')) return;   // storage refused: undone, dialog stays open
  var isNew = !_cwOrig, savedId = w.id;
  _cw = null; _cwOrig = null;
  closeMo(); go('customers'); _custFocusRow(savedId);
  toast((isNew ? 'Customer added: ' : 'Customer updated: ') + _cn(name), 3500, 'success');
  if (notes.length) setTimeout(function () { toast('Please check: ' + notes.join('; '), 9000, 'warning'); }, 400);
}

/* ── server mode: save ───────────────────────────────────────────── */
function _srvSaveForm() {
  if (!_cw || _cwRO) return;
  _custCollect();
  var name = String(_cw.name || '').trim();
  if (!name) { _custShowErr({ text: 'Name is required.', fields: { name: 'Name is required.' }, plain: true }); return; }
  var nerr = _custNameErrs(name, _cw.firm);
  if (Object.keys(nerr).length) { _custShowErr({ text: 'Please correct the highlighted fields.', fields: nerr, plain: true }); return; }
  if (typeof Similar !== 'undefined') {
    _custSimilarGo(name, _cw, function () { _srvSaveGo(name); });
    return;
  }
  var dup = DB.customers.some(function (x) { return (!_cwOrig || !_same(x.id, _cwOrig.id)) && _q(x.name).trim() === _q(name).trim() && !x.archived; });
  if (dup) {
    askConfirm('A customer named ' + SU.qt(name) + ' already exists. Quotes are linked by customer, so two customers with the same name can be confusing. Save anyway?',
      { title: 'Customer name already exists', okLabel: 'Save anyway' }, function () { _srvSaveGo(name); });
    return;
  }
  _srvSaveGo(name);
}
function _srvSaveGo(name) {
  var w = _cw;
  if (!w) return;                                    // the dialog was closed while the question was open
  var notes = [], errs = {};
  w.name = name;
  ['firm', 'phone', 'phone2', 'email', 'website', 'address', 'city', 'pin', 'country', 'bank', 'ifsc', 'bankName', 'salesperson', 'notes'].forEach(function (k) { if (typeof w[k] === 'string') w[k] = w[k].trim(); });
  w.gstin = String(w.gstin || '').trim().toUpperCase(); w.pan = String(w.pan || '').trim().toUpperCase();
  /* the same checks the server makes: a wrong GSTIN / PAN / email is refused here with a message next to the field, the server checks again */
  if (w.gstin && !SU.checkGSTIN(w.gstin)) errs.gstin = 'That GSTIN does not look right (15 characters, for example 24AAAAA0000A1Z5).';
  if (w.pan && !SU.checkPAN(w.pan)) errs.pan = 'That PAN does not look right (for example AAAAA9999A).';
  if (w.email && !SU.checkEmail(w.email)) errs.email = 'That email address does not look right.';
  if (w.phone && !SU.checkPhone(w.phone)) errs.phone = 'Mobile number should have 10 digits.';
  if (w.pin && !/^\d{6}$/.test(w.pin)) errs.pin = 'PIN code should be 6 digits.';
  if (w.creditLimit !== '' && w.creditLimit != null) {
    var cl = SU.parsePrice(w.creditLimit);
    if (cl === null) w.creditLimit = ''; else if (isNaN(cl) || cl < 0) errs.credit_limit = 'Credit limit must be a positive number.'; else w.creditLimit = cl;
  }
  if (Object.keys(errs).length) { _custShowErr({ text: 'Please correct the highlighted fields.', fields: errs }); return; }
  _cwErr = null;
  var isNew = !_cwOrig, btn = document.getElementById('mo-ok');
  Store.guard(btn || 'cust-save', function () { return SrvCustomers.save(w, _cwOrig); }).then(function (r) {
    if (_cw !== w) return;                           // closed or replaced while the server was working
    _cw = null; _cwOrig = null; _cwDocs = null;
    closeMo(); go('customers'); _custFocusRow(r && r.record ? r.record.id : w.id);
    toast(r.unchanged ? 'No changes to save.' : (isNew ? 'Customer added: ' : 'Customer updated: ') + _cn(name), 3500, r.unchanged ? 'info' : 'success');
    if (notes.length) setTimeout(function () { toast('Please check: ' + notes.join('; '), 9000, 'warning'); }, 400);
  }, function (e) {
    if (_cw !== w) return;
    _custShowErr(SrvCustomers.explain(e));           // the form stays open with everything typed; nothing said "saved"
  });
}

/* documents */
function _docById(did) { return (_cw && _cw.documents || []).find(function (d) { return _same(d.id, did); }); }
var _DOC_MIME = SU.DOC_MIMES;      // pdf, png, jpeg, webp - no svg, no html, no gif
function custDocAdd() { if (_srvCust()) { _srvDocAdd(); return; } if (!_need('edit_masters')) return;
  _custCollect();
  var type = (document.getElementById('doc-type') || {}).value || 'Other';
  var name = ((document.getElementById('doc-name') || {}).value || '').trim() || type;
  var fileEl = document.getElementById('doc-file'), file = fileEl && fileEl.files && fileEl.files[0];
  if (!file) { toast('Choose a file to attach.', 'warning'); return; }
  var fname = SU.qt(file.name);      // every refusal names the file
  if (!_DOC_MIME[file.type]) { toast(fname + ' was not attached. Only PDF, JPG, PNG or WebP files can be attached.', 5000, 'warning'); return; }
  if (file.size > SU.MAX_DOC_BYTES) { toast(fname + ' is ' + Math.round(file.size / 1024) + ' KB. Maximum 512 KB per document. Compress it and try again.', 6000, 'error'); return; }
  var existing = DB.customers.reduce(function (s, c) { return s + (c.documents || []).reduce(function (t, d) { return t + (d.data ? d.data.length : 0); }, 0); }, 0);
  var reader = new FileReader();
  reader.onload = function (e) {
    var data = String(e.target.result || '');
    /* the browser-declared type can be wrong or forged: the first bytes must really be that kind of file */
    var chk = SU.checkDataUrl(data, SU.DOC_MIMES, SU.MAX_DOC_DATA_CHARS);
    if (!chk.ok) { toast(fname + ' cannot be attached: ' + (chk.reason === 'too large' ? 'it is too large.' : 'its content does not match a PDF, JPG, PNG or WebP file.') + ' Choose a real PDF, JPG, PNG or WebP file up to 512 KB.', 7000, 'error'); return; }
    if ((storageUsage() + data.length * 2) > 4.8 * 1024 * 1024) { toast(fname + ' was not attached: browser storage would be full (about 5 MB). Remove other documents or export a backup first.', 8000, 'error'); return; }
    _cw.documents.push({ id: SU.genId('d'), type: type, name: name, added: today(), data: data, size: file.size, mime: chk.mime });
    _cwTab = 2; _custRender();
    toast('Attached: ' + name + ' (' + _kbText(file.size) + '). Press Save to keep it.', 4000, 'success');
  };
  reader.onerror = function () { toast('Could not read ' + fname + '. Choose it again, or save a new copy of it.', 5000, 'error'); };
  reader.readAsDataURL(file);
}
function custDocDel(did) { if (_srvCust()) { _srvDocDel(did); return; } if (!_need('edit_masters')) return; _custCollect(); _cw.documents = _cw.documents.filter(function (d) { return !_same(d.id, did); }); _custRender(); }
/* A stored document is re-checked every time it is opened: allowed MIME + magic bytes (data restored from storage or a backup is not trusted).
   The Blob gets the CHECKED type, never the one written in the stored string, so an html/svg payload can not run on this origin. */
function _docBlob(d) {
  var chk = SU.checkDataUrl(d.data, SU.DOC_MIMES);
  if (!chk.ok) return null;
  var bin = atob(d.data.slice(d.data.indexOf(',') + 1)), bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { blob: new Blob([bytes], { type: chk.mime }), mime: chk.mime };
}
function custDocView(did) {
  if (_srvCust()) { _srvDocOpen(did, false); return; }
  var d = _docById(did); if (!d || !d.data) return;
  var b = null;
  try { b = _docBlob(d); } catch (e) { b = null; }
  if (!b) { toast(SU.qt(d.name) + ' is not a valid PDF, JPG, PNG or WebP file and was not opened. Remove it and attach the file again.', 6000, 'error'); return; }
  var u = URL.createObjectURL(b.blob), a = document.createElement('a');
  a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(u); }, 120000);
}
function custDocDownload(did) {
  if (_srvCust()) { _srvDocOpen(did, true); return; }
  var d = _docById(did); if (!d || !d.data) return;
  var b = null;
  try { b = _docBlob(d); } catch (e) { b = null; }
  if (!b) { toast(SU.qt(d.name) + ' is not a valid PDF, JPG, PNG or WebP file and was not downloaded. Remove it and attach the file again.', 6000, 'error'); return; }
  var u = URL.createObjectURL(b.blob), a = document.createElement('a'), ext = b.mime === 'application/pdf' ? '.pdf' : b.mime === 'image/png' ? '.png' : b.mime === 'image/webp' ? '.webp' : '.jpg';
  a.href = u; a.download = safeFileName(d.name).replace(/\.(pdf|png|jpe?g|webp)$/i, '') + ext; document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(u); }, 10000);
}
/* ── server mode: documents (all calls go to the server; the list holds metadata only) ── */
function _custDocsServer() {
  var c = _cw;
  if (!c.id) return '<div class="mo-section"><div class="alert alert-info">Save the customer first, then attach documents here.</div></div>';
  var rows;
  if (_cwDocs === null) rows = '<div class="tx-m" style="text-align:center;padding:24px" role="status">Loading documents...</div>';
  else if (_cwDocs === false) rows = '<div class="tx-m" style="text-align:center;padding:24px" role="alert">' + Safe.esc(_cwDocsMsg || 'The documents could not be loaded.') + '<div class="mt2"><button type="button" class="btn btn-secondary" onclick="_custLoadDocs()">Try again</button></div></div>';
  else if (!_cwDocs.length) rows = '<div class="tx-m" style="text-align:center;padding:24px">No documents attached yet</div>';
  else rows = _cwDocs.map(function (d) {
    return '<div class="doc-item"><div class="doc-item-info"><div class="doc-item-name">' + Safe.esc(d.name) + '</div><div class="doc-item-meta">' + Safe.esc(d.type) + (_docKind(d) ? ' · ' + _docKind(d) : '') + ' · added ' + Safe.esc(fmtDate(d.added)) + (d.size ? ' · ' + _kbText(d.size) : '') + '</div></div>' +
      '<div style="display:flex;gap:6px"><button class="btn btn-secondary btn-sm" data-did="' + Safe.esc(d.id) + '" onclick="custDocView(this.dataset.did)">View</button><button class="btn btn-secondary btn-sm" data-did="' + Safe.esc(d.id) + '" onclick="custDocDownload(this.dataset.did)">Download</button>' +
      (_userCan('edit_masters') ? '<button class="btn btn-secondary btn-sm text-danger" data-did="' + Safe.esc(d.id) + '" onclick="custDocDel(this.dataset.did)">Remove</button>' : '') + '</div></div>';
  }).join('');
  return '<div class="mo-section"><div class="o_horizontal_separator">Customer Documents</div>' + _custSaveNote('docs-srv') + '<div class="mo-field-group">' + rows + '</div>' +
    '<div class="' + (_cwDocsBad ? 'tx-sm text-danger' : 'tx-xs tx-m') + '" id="doc-msg" role="status" style="margin:6px 0">' + Safe.esc(_cwDocsMsg) + '</div>' +
    (/No documents/i.test(rows) ? '<div class="doc-attach">' : '<button type="button" class="btn btn-secondary btn-sm" onclick="var n=this.nextElementSibling;if(n){n.className=\x27doc-attach\x27;this.disabled=true}">Add document</button><div class="doc-attach is-off">') + '<div class="doc-attach-t">Attach new document (PDF, JPG, PNG or WebP, max 5 MB)</div>' +
    _fld('Type', '<select id="doc-type">' + ML.docTypes.map(function (s) { return '<option>' + Safe.esc(s) + '</option>'; }).join('') + '</select>') +
    _fld('Name', '<input id="doc-name" maxlength="200" placeholder="Document name">') + _fld('File', '<input type="file" id="doc-file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" class="doc-file">') +
    '<button type="button" id="doc-attach" class="btn btn-secondary" style="margin-top:8px" onclick="custDocAdd()">' + _ico('upload') + 'Attach</button></div></div>';
}
function _custDocMsg(text, bad) {
  _cwDocsMsg = text || ''; _cwDocsBad = !!bad;
  var el = document.getElementById('doc-msg'); if (el) { el.textContent = _cwDocsMsg; el.className = _cwDocsBad ? 'tx-sm text-danger' : 'tx-xs tx-m'; }
}
function _custLoadDocs() {
  var w = _cw; if (!w || !w.id || !_srvCust()) return;
  _cwDocs = null; if (_cwTab === 2) _custRender();
  SrvCustomers.listDocs(w.id).then(function (list) {
    if (_cw !== w) return;
    _cwDocs = list; _custKeepDocs(); if (_cwTab === 2) _custRender();
  }, function (e) {
    if (_cw !== w) return;
    _cwDocs = false; _cwDocsMsg = 'The documents could not be loaded: ' + Store.messageFor(e); if (_cwTab === 2) _custRender();
  });
}
/* the list page behind the editor shows the document counts: redraw its rows after an upload / removal */
function _custKeepDocs() { var rec = _srvCust() && _cw && _cw.id && SrvCustomers.find(_cw.id); if (rec && Array.isArray(_cwDocs)) rec.documents = _cwDocs.slice(); }
function _custListRefresh() {
  _custKeepDocs();
  if (typeof PAGE !== 'string' || PAGE !== 'customers') return;
  var r = _custRows(), b = document.getElementById('cust-body'); if (b) b.innerHTML = Safe.esc(r.html);
  if (typeof bulkSync === 'function') bulkSync('cust');
  _custKpiRefresh();
}
function _srvDocAdd() {
  var w = _cw; if (!w || !w.id || _cwDocsBusy) return;
  _custCollect();
  var type = (document.getElementById('doc-type') || {}).value || 'Other';
  var name = ((document.getElementById('doc-name') || {}).value || '').trim() || type;
  var fileEl = document.getElementById('doc-file'), file = fileEl && fileEl.files && fileEl.files[0];
  if (!file) { _custDocMsg('Choose a file to attach.', true); return; }
  _cwDocsBusy = true; _custDocMsg('Uploading ' + file.name + '...');
  Store.guard(document.getElementById('doc-attach') || 'doc-attach', function () { return SrvCustomers.uploadDoc(w.id, file, { type: type, name: name }); }).then(function (d) {
    _cwDocsBusy = false;
    if (_cw !== w) return;
    _cwDocs = [d].concat(Array.isArray(_cwDocs) ? _cwDocs : []); _cwDocsBad = false; _cwDocsMsg = 'Attached: ' + d.name + ' (' + _kbText(d.size) + ').';
    _cwTab = 2; _custRender(); _custListRefresh(); toast('Attached: ' + d.name, 3500, 'success');
  }, function (e) {
    _cwDocsBusy = false;
    if (_cw !== w) return;
    var x = SrvCustomers.explain(e);
    _custDocMsg('Not attached: ' + SU.qt(file.name) + '. ' + x.text, true);      // said once, under the file box
  });
}
function _srvDocOpen(did, download) {
  var w = _cw, d = _cwDocs && _cwDocs.find(function (x) { return _same(x.id, did); });
  if (!w || !d) return;
  Store.guard('doc-open-' + did, function () { return SrvCustomers.docBlob(w.id, did); }).then(function (r) {
    var u = URL.createObjectURL(r.blob), a = document.createElement('a');
    a.href = u; a.rel = 'noopener noreferrer';
    if (download) a.download = safeFileName(d.name).replace(/\.(pdf|png|jpe?g|webp)$/i, '') + r.ext; else a.target = '_blank';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(u); }, download ? 10000 : 120000);
  }, function (e) { var x = SrvCustomers.explain(e); toast(SU.qt(d.name) + (download ? ' was not downloaded. ' : ' was not opened. ') + x.text, 6000, 'error'); });
}
function _srvDocDel(did) {
  if (!_need('edit_masters')) return;
  var w = _cw, d = _cwDocs && _cwDocs.find(function (x) { return _same(x.id, did); });
  if (!w || !d) return;
  askPrompt('Why is the document ' + SU.qt(d.name) + ' removed? It is hidden from the list; the file is kept for the record.', '', { title: 'Remove document', okLabel: 'Remove' }, function (reason) {
    reason = String(reason || '').trim();
    if (!reason) { toast('A reason is needed to remove a document.', 'warning'); return; }
    Store.guard('doc-del-' + did, function () { return SrvCustomers.voidDoc(w.id, did, reason.slice(0, 200)); }).then(function () {
      if (_cw !== w) return;
      _cwDocs = (_cwDocs || []).filter(function (x) { return !_same(x.id, did); }); _cwDocsBad = false; _cwDocsMsg = 'Removed: ' + d.name;
      _cwTab = 2; _custRender(); _custListRefresh(); toast('Document removed', 3000, 'success');
    }, function (e) { toast(SU.qt(d.name) + ' was not removed. ' + SrvCustomers.explain(e).text, 6000, 'error'); });
  });
}
/* server mode, pricelists on the server too: MastersSrv.assignPricelist(plId, [customer ids]) (js/srv-masters.js) does the one call
   PUT pricelists/{id}/assignments, a customer moves off any other list; it keeps pl.customer_ids and pl.assignedTo in the cache and shows its own errors. */
function _plOnServer() { return _srvCust() && typeof MastersSrv !== 'undefined' && typeof MastersSrv.assignPricelist === 'function' && Store.usesServer('pricelists'); }
function _srvPlAssign(assign, plId) {
  var cid = _cw && _cw.id; if (!cid) return;
  var sel = document.getElementById('c-pl-assign');
  var id = assign ? (sel && sel.value) : plId;
  if (!id) { toast('Select a pricelist.', 'warning'); return; }
  var pl = DB.pricelists.find(function (p) { return _same(p.id, id); }); if (!pl) return;
  var cur = (Array.isArray(pl.customer_ids) ? pl.customer_ids : (pl.assignedTo != null ? [pl.assignedTo] : [])).map(String);
  var next = assign ? cur.filter(function (x) { return x !== String(cid); }).concat([String(cid)]) : cur.filter(function (x) { return x !== String(cid); });
  function send() {
    MastersSrv.assignPricelist(id, next).then(function (ok) {
      if (!ok) return;                                  // MastersSrv already told the person why
      if (_cw && _same(_cw.id, cid)) _custRender();
      _custListRefresh();
      toast(assign ? 'Pricelist assigned' : 'Unassigned');
    });
  }
  /* the server keeps one list per customer: say which one this takes away */
  var had = assign && DB.pricelists.find(function (p) { return p !== pl && p.assignedTo != null && _same(p.assignedTo, cid); });
  if (had) { askConfirm('This replaces ' + SU.qt(had.name) + ' for this customer. A customer has one pricelist at a time.', { title: 'Replace pricelist', okLabel: 'Replace' }, send); return; }
  send();
}
function custAssignPl() { if (!_need('edit_masters')) return;
  _custCollect();
  if (_plOnServer()) { _srvPlAssign(true); return; }
  var sel = document.getElementById('c-pl-assign'); if (!sel || !sel.value) { toast('Select a pricelist.', 'warning'); return; }
  var pl = DB.pricelists.find(function (p) { return _same(p.id, sel.value); });
  if (pl && _cw.id) {
    var svA = _saveFields(pl, ['assignedTo']), cid = _cw.id;
    if (commit(function () { pl.assignedTo = cid; }, function () { _restoreFields(pl, svA); }, 'the assignment')) { _custRender(); _custListRefresh(); toast('Pricelist assigned'); }
  }
}
function custUnassignPl(plId) { if (!_need('edit_masters')) return;
  _custCollect();
  if (_plOnServer()) { _srvPlAssign(false, plId); return; }
  var pl = DB.pricelists.find(function (p) { return _same(p.id, plId); });
  if (pl) {
    var svU = _saveFields(pl, ['assignedTo']);
    if (commit(function () { delete pl.assignedTo; }, function () { _restoreFields(pl, svU); }, 'the change')) { _custRender(); _custListRefresh(); toast('Unassigned'); }
  }
}

/* the quote count in the list: a popup with those quotes, each row opens the quote */
function custQuotes(id) {
  var c = DB.customers.find(function (x) { return _same(x.id, id); });
  if (!c || typeof drillList !== 'function') return;
  var list = SU.customerQuotes(DB, c);
  drillList('Quotes of ' + c.name, [['Quote'], ['Project'], ['Date'], ['Status'], ['Total ₹', 1]], list.map(function (q) {
    return { id: q.id, open: 'openQuote', cells: ['<span class="mono fw6 text-primary">' + Safe.esc(q.qno || q.id) + '</span>', Safe.esc(q.project || q.title || '—'), Safe.esc(q.date ? fmtDate(q.date) : '—'),
      (typeof stBadge === 'function' ? stBadge('quote', q.status) : Safe.esc(q.status || '')), '₹' + fmtm(SalesUtils.quotePayable(q))] };
  }), 'This customer has no quotes yet.');
}
/* "New quote for this customer" */
function useCustomer(id) {
  var c = DB.customers.find(function (x) { return _same(x.id, id); });
  if (!c) return;
  if (c.archived) { toast(SU.qt(c.name) + ' is archived. Restore it first, then start the quote.', 5000, 'warning'); return; }
  var assignedPl = DB.pricelists.find(function (pl) { return pl.assignedTo != null && _same(pl.assignedTo, id); });
  newQuote(false, function () {      // asks first when the current quote has unsaved changes; the rest runs after it agrees
    if (assignedPl) BLD._custPlId = assignedPl.id;
    BLD.customer = c.name;
    BLD.customerId = c.id;
    BLD.customerName0 = c.name;       // the name this link was made with (saveQuote keeps the link while the typed name is this or the customer's current name)
    BLD.site = c.city || '';
    BLD.project = c.firm || '';
    go('build');
    toast('New quote for ' + c.name);
  });
}

/* delete: blocked when the customer has quotes */
function deleteCustomer(id) { if (_srvCust()) { archiveCustomer(id); return; } if (!_need('delete_masters')) return;      // server mode: no delete exists, only archive
  var c = DB.customers.find(function (x) { return _same(x.id, id); }); if (!c) return;
  if (c.archived) {
    if (commit(function () { c.archived = false; }, function () { c.archived = true; }, 'the restore')) { go('customers'); toast('Customer restored'); }
    return;
  }
  var qs = SU.customerQuotes(DB, c);
  if (qs.length) {
    var names = qs.slice(0, 5).map(function (q) { return q.qno || q.id; }).join(', ') + (qs.length > 5 ? ' +' + (qs.length - 5) + ' more' : '');
    window._archCust = id;
    openDlg('Cannot delete customer',
      '<div class="alert alert-info"><div><b>' + Safe.esc(c.name) + '</b> has ' + qs.length + ' quote' + (qs.length > 1 ? 's' : '') + ' (' + Safe.esc(names) + '), so the customer cannot be deleted.</div></div><p style="margin-top:10px">You can <b>archive</b> the customer instead: it is hidden from the list and pickers, and the quotes stay linked.</p>',
      function () {
        var x = DB.customers.find(function (y) { return _same(y.id, window._archCust); });
        if (x && commit(function () { x.archived = true; }, function () { delete x.archived; }, 'the archive')) { closeMo(); go('customers'); toast('Customer archived'); }
      },
      { ok: 'Archive customer', cancel: 'Close', width: '480px', tall: false });
    return;
  }
  _askDel('Delete customer ' + SU.qt(c.name) + '? This cannot be undone.', 'Delete customer', function () {
    var custBefore = DB.customers, assigned = DB.pricelists.filter(function (pl) { return pl.assignedTo != null && _same(pl.assignedTo, id); });
    if (!commit(function () {
      DB.customers = DB.customers.filter(function (x) { return !_same(x.id, id); });
      assigned.forEach(function (pl) { delete pl.assignedTo; });
    }, function () { DB.customers = custBefore; assigned.forEach(function (pl) { pl.assignedTo = id; }); }, 'the deletion')) return;
    /* an estimate that is open in the wizard must not keep pointing at a customer that no longer exists (Q3-13d) */
    try { if (typeof BLD === 'object' && BLD && BLD.customerId != null && _same(BLD.customerId, id)) { delete BLD.customerId; delete BLD.customerName0; } } catch (e) { /* ignore */ }
    go('customers'); toast('Customer deleted');
  }, 'Delete customer');
}

/* ── server mode: archive / restore (a customer is never deleted: customers with quotes cannot be removed) ───────────────────────── */
function _srvActErr(e, id) {
  var x = SrvCustomers.explain(e);
  if (x.stale) { SrvCustomers.reloadOne(id).then(function () { go('customers'); }, function () { go('customers'); }); toast('Someone else changed this customer. The list now shows the latest version: try again.', 6000, 'warning'); return; }
  toast(x.text, 6000, 'error');
}
function archiveCustomer(id) {
  if (!_need('edit_masters')) return;
  var c = SrvCustomers.find(id); if (!c) return;
  askConfirm('Archive customer ' + SU.qt(c.name) + '? ' + (_qN(c) > 0 ? 'A customer with quotes cannot be removed, so it is archived: hidden from the list and the customer pickers, its quotes stay linked, and you can restore it later.' : 'It is hidden from the list and the customer pickers, and you can restore it later.'),{ title: 'Archive customer', okLabel: 'Archive customer' }, function () {
    Store.guard('cust-arch-' + id, function () { return SrvCustomers.setActive(id, false); }).then(function () { go('customers'); toast(_cq(c.name) + ' archived. Tick Include archived in the filter to see it.'); }, function (e) { _srvActErr(e, id); });
  });
}
function restoreCustomer(id) {
  if (!_need('edit_masters')) return;
  var rc = SrvCustomers.find(id), rn = rc && rc.name ? _cq(rc.name) + ' ' : 'Customer ';
  Store.guard('cust-arch-' + id, function () { return SrvCustomers.setActive(id, true); }).then(function () { go('customers'); toast(rn + 'restored'); }, function (e) { _srvActErr(e, id); });
}
/* server mode: the CSV is built from the loaded cache (every cell through Safe.csv, formula-safe); a partly loaded list is completed first */
function _srvExport() {
  if (!_need('edit_masters')) return;
  Store.guard('cust-export', function () { return SrvCustomers.loadEverything(); }).then(function (all) {
    _custExportRun();
    if (!all) toast('Only ' + SrvCustomers.loaded() + ' of ' + SrvCustomers.total() + ' customers are in this file.', 8000, 'warning');
  }, function () { /* the Store showed the error */ });
}
function exportCustomersCSV() { if (_srvCust()) { _srvExport(); return; } if (!_need('edit_masters')) return; _custExportRun(); }
function _custExportRun(only) {          // only = the rows ticked in the bulk bar; nothing = every customer
  var rows = [['Name', 'Firm', 'Type', 'Phone', 'Phone2', 'Email', 'Website', 'Address', 'City', 'State', 'PIN', 'Country', 'GSTIN', 'GST Type', 'PAN', 'Payment Terms', 'Credit Limit', 'Rating', 'Priority', 'Lead Source', 'Salesperson', 'Tags', 'Bank', 'IFSC', 'Bank Name', 'Notes', 'Documents', 'Archived', 'Quotes', 'Created']];
  (Array.isArray(only) ? only : DB.customers).forEach(function (c) {
    rows.push([c.name, c.firm || '', c.type || '', c.phone || '', c.phone2 || '', c.email || '', c.website || '', c.address || '', c.city || '', c.state || '', c.pin || '', c.country || 'India', c.gstin || '', c.gstType || '', c.pan || '', c.payTerms || '', c.creditLimit || '', c.rating || '', c.priority || '', c.source || '', c.salesperson || '', (c.tags || []).join(';'), c.bank || '', c.ifsc || '', c.bankName || '', c.notes || '', _docN(c), c.archived ? 'Yes' : '', _qN(c), c.createdAt || '']);
  });
  downloadCSV('Customers_' + (Array.isArray(only) ? 'selection_' : '') + today() + '.csv', rows);
  toast(Array.isArray(only) ? only.length + ' customer' + (only.length === 1 ? '' : 's') + ' exported' : 'Customers exported');
}
