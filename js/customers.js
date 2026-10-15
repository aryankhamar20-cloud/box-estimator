'use strict';
/* ═══════════════════════════════════════════════════════════════════
   customers.js - customer list, ONE tabbed editor, documents, delete/archive.

   - The editor keeps a working copy; every tab switch writes the typed
     values back into it, and validation happens only on Save.
   - Quotes are linked to customers by customerId (persistDB links old
     quotes by name once); renaming a customer keeps its quotes.
   - Documents are attached by id (data attributes, no JSON in onclick).
═══════════════════════════════════════════════════════════════════ */
var custSearch = '', custTypeFilter = '', custSort = 'name', custSortDir = 1, custShowArchived = false;
var _cw = null, _cwTab = 0, _cwOrig = null;     // working copy, active tab, record being edited (or null)

function _custTypes() {
  var t = ML.customerTypes.slice();
  DB.customers.forEach(function (c) { if (c.type && t.indexOf(c.type) < 0) t.push(c.type); });
  return t;
}
function _custList() {
  var q = _q(custSearch);
  var list = DB.customers.filter(function (c) {
    if (c.archived && !custShowArchived) return false;
    if (q && _q([c.name, c.firm, c.phone, c.city, c.gstin, c.type].join(' ')).indexOf(q) < 0) return false;
    if (custTypeFilter === '_docs') return (c.documents || []).length > 0;
    if (custTypeFilter === '_pl') return DB.pricelists.some(function (pl) { return pl.assignedTo != null && _same(pl.assignedTo, c.id); });
    if (custTypeFilter) return c.type === custTypeFilter;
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
  return '<span class="rt-stars" role="img" aria-label="' + Safe.attr(rating ? 'Rating ' + rating + ': ' + n + ' of 5 stars' : 'No rating') + '" title="' + Safe.attr(rating || 'no rating') + '">' + out + '</span>';
}
function _custRows() {
  var list = _custList();
  var html = list.map(function (c) {
    var qcnt = SU.customerQuotes(DB, c).length, docCnt = (c.documents || []).length, id = Safe.esc(c.id);
    var typeTag = c.type ? '<span class="badge badge-info">' + Safe.esc(c.type) + '</span>' : '';
    return '<tr data-id="' + id + '" tabindex="0" role="link" aria-label="' + Safe.attr('Open customer ' + c.name) + '" onclick="openEditCustomer(this.dataset.id)" class="cust-row' + (c.archived ? ' cust-arch' : '') + '">' +
      '<td class="cc-nm"><div class="cust-name">' + Safe.esc(c.name) + (c.archived ? ' <span class="tag">archived</span>' : '') + '</div><div class="cust-firm">' + Safe.esc(c.firm || '') + '</div>' + (typeTag ? '<div style="margin-top:3px">' + typeTag + '</div>' : '') + '</td>' +
      '<td class="cust-phone cc-ph">' + (c.phone ? Safe.esc(c.phone) : '<span class="tx-m">—</span>') + '</td>' +
      '<td class="cust-meta cc-ct">' + (c.city ? Safe.esc(c.city) + (c.state ? ', ' + Safe.esc(c.state) : '') : '<span class="tx-m">—</span>') + '</td>' +
      '<td class="td-num cc-gs">' + (c.gstin ? '<span class="mono tx-sm">' + Safe.esc(c.gstin) + '</span>' : '<span class="tx-m">—</span>') + '</td>' +
      '<td class="td-c cc-rt">' + Safe.raw(_starsHtml(c.rating)) + '</td>' +
      '<td class="td-c cc-qt"><span class="badge ' + (qcnt > 0 ? 'badge-A' : 'badge-neu') + '" title="Quotes">' + qcnt + '<span class="only-phone-i">&nbsp;quotes</span></span></td>' +
      '<td class="td-c cc-dc">' + (docCnt > 0 ? '<span class="badge badge-info" title="Documents">' + docCnt + '<span class="only-phone-i">&nbsp;docs</span></span>' : '<span class="tx-m">—</span>') + '</td>' +
      '<td class="td-actions cc-ac" onclick="event.stopPropagation()">' + Safe.raw(_rowActs(c.id, [
        { i: 'plus', l: 'New quote for ' + c.name, f: 'useCustomer', t: 'Quote' },
        { i: 'edit', l: 'Edit customer ' + c.name, f: 'openEditCustomer', t: 'Edit' },
        c.archived ? { i: 'restore', l: 'Restore customer ' + c.name, f: 'deleteCustomer' } : { i: 'trash', l: 'Delete customer ' + c.name, f: 'deleteCustomer', c: 'bR' }], 'Actions for ' + c.name)) + '</td></tr>';
  }).join('');
  return { html: Safe.raw(html || '<tr class="empty-row"><td colspan="8" class="empty" style="padding:32px"><div class="empty-title">' + (custSearch || custTypeFilter ? 'No matching customers' : 'No customers yet') + '</div>' +
    (custSearch || custTypeFilter ? '<button class="sm bG mt2" onclick="custSearch=\'\';custTypeFilter=\'\';go(\'customers\')">Clear filters</button>' : '<div class="tx-sm tx-m mt2">Use Add Customer (top right) to create the first one.</div>') + '</td></tr>'), count: list.length };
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
function rCustomers() {
  var live = DB.customers.filter(function (c) { return !c.archived; });
  var installers = live.filter(function (c) { return c.type === 'Installer'; }).length;
  var withDocs = live.filter(function (c) { return (c.documents || []).length > 0; }).length;
  var withPl = live.filter(function (c) { return DB.pricelists.some(function (pl) { return pl.assignedTo != null && _same(pl.assignedTo, c.id); }); }).length;
  var r = _custRows();
  var kpi = '<div class="kpi-row-4">' +
    '<div class="kpi" tabindex="0" role="link" onclick="custTypeFilter=\'\';go(\'customers\')"><div class="kpi-l">All Customers</div><div class="kpi-v">' + live.length + '</div></div>' +
    '<div class="kpi" tabindex="0" role="link" onclick="custTypeFilter=\'Installer\';go(\'customers\')"><div class="kpi-l">Installers</div><div class="kpi-v tT">' + installers + '</div></div>' +
    '<div class="kpi" tabindex="0" role="link" onclick="custTypeFilter=\'_docs\';go(\'customers\')"><div class="kpi-l">With Documents</div><div class="kpi-v tB">' + withDocs + '</div></div>' +
    '<div class="kpi hl" tabindex="0" role="link" onclick="custTypeFilter=\'_pl\';go(\'customers\')"><div class="kpi-l">With Pricelist</div><div class="kpi-v">' + withPl + '</div></div></div>';
  /* the page header (app.js) carries the ONE purple "Add Customer" button and the CSV export; nothing is repeated here */
  var toolbar = '<div class="list-toolbar"><div class="act-filter-wrap" style="flex:1;min-width:200px"><input id="cust-search" aria-label="Search customers" placeholder="Search name, firm, phone, city, GSTIN…" value="' + Safe.esc(custSearch) + '" oninput="custFilterInput(this.value)" style="width:100%" autocomplete="off"></div>' +
    '<div class="filter-col"><select class="finp" aria-label="Filter by type" style="width:auto" onchange="custTypeFilter=this.value;go(\'customers\')" title="Filter"><option value="">All types</option>' +
      _custTypes().map(function (t) { return '<option' + (custTypeFilter === t ? ' selected' : '') + '>' + Safe.esc(t) + '</option>'; }).join('') +
      '<option value="_docs"' + (custTypeFilter === '_docs' ? ' selected' : '') + '>With documents</option><option value="_pl"' + (custTypeFilter === '_pl' ? ' selected' : '') + '>With pricelist</option></select>' +
    '<select class="finp only-phone" aria-label="Sort by" style="width:auto" onchange="custSetSort(this.value)" title="Sort"><option value="name|1"' + (custSort === 'name' && custSortDir === 1 ? ' selected' : '') + '>Name A-Z</option><option value="name|-1"' + (custSort === 'name' && custSortDir === -1 ? ' selected' : '') + '>Name Z-A</option><option value="city|1"' + (custSort === 'city' ? ' selected' : '') + '>City</option><option value="rating|-1"' + (custSort === 'rating' ? ' selected' : '') + '>Rating</option><option value="id|-1"' + (custSort === 'id' ? ' selected' : '') + '>Recent first</option></select>' +
    '<label class="flex ic g1 tx-sm" style="cursor:pointer"><input type="checkbox" ' + (custShowArchived ? 'checked' : '') + ' onchange="custShowArchived=this.checked;go(\'customers\')"> Archived</label></div>' +
    '<span class="list-count" id="cust-count">' + r.count + ' customers</span></div>';
  return '<div class="mod-wrap">' + kpi + toolbar + '<div class="card" style="overflow:hidden"><div class="tbl-scroll"><table class="mod-table cards cust-table"><thead><tr>' + _custTh('name', 'Name / Firm') + '<th scope="col">Phone</th>' + _custTh('city', 'City / State') + '<th scope="col">GSTIN</th>' + _custTh('rating', 'Rating', 'td-c') + '<th scope="col" class="td-c">Quotes</th><th scope="col" class="td-c">Docs</th><th scope="col" style="width:190px"><span class="sr-only">Actions</span></th></tr></thead><tbody id="cust-body">' + Safe.esc(r.html) + '</tbody></table></div></div></div>';
}
function custFilterInput(v) {
  custSearch = v;
  _timer('cust', function () { var r = _custRows(), b = document.getElementById('cust-body'), c = document.getElementById('cust-count'); if (b) b.innerHTML = Safe.esc(r.html); if (c) c.textContent = r.count + ' customers'; });
}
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
    return '<div class="mo-section"><div class="mo-section-hdr"><span class="mo-section-title">Contact Information</span></div><div class="mo-field-group">' +
      _fld('Contact Name', inp('c-name', 'name', 'Customer name'), true) + _fld('Firm / Company', inp('c-firm', 'firm', 'Company name')) +
      _fld('Mobile', inp('c-phone', 'phone', '+91')) + _fld('Alternate Phone', inp('c-phone2', 'phone2', '+91')) +
      _fld('Email', inp('c-email', 'email', 'name@example.com')) + _fld('Website', inp('c-web', 'website', 'www.example.com')) + '</div>' +
      '<div class="mo-section-hdr"><span class="mo-section-title">Address</span></div><div class="mo-field-group">' +
      _fld('Address', '<textarea id="c-addr" rows="2" style="resize:vertical">' + Safe.esc(c.address || '') + '</textarea>') + _fld('City', inp('c-city', 'city', 'City')) +
      _fld('State', '<select id="c-state">' + _opts(ML.indiaStates, c.state, 'Select state...') + '</select>') + _fld('PIN Code', inp('c-pin', 'pin', '6 digits', 6, 'numeric')) + _fld('Country', inp('c-country', 'country', 'Country')) + '</div></div>';
  }
  if (tab === 1) {
    return '<div class="mo-section"><div class="mo-section-hdr"><span class="mo-section-title">Business Details</span></div><div class="mo-field-group">' +
      _fld('Customer Type', '<select id="c-type">' + _opts(ML.customerTypes, c.type, 'Select type...') + '</select>') + _fld('Industry', '<select id="c-industry">' + _opts(ML.industries, c.industry, 'Select industry...') + '</select>') +
      _fld('GSTIN', inp('c-gstin', 'gstin', '15 characters', 15)) + _fld('GST Type', '<select id="c-gsttype">' + _opts(ML.gstTypes, c.gstType, 'Select GST type...') + '</select>') +
      _fld('PAN', inp('c-pan', 'pan', '10 characters', 10)) + _fld('Payment Terms', '<select id="c-terms">' + _opts(ML.paymentTerms, c.payTerms, 'Select terms...') + '</select>') +
      _fld('Credit Limit (₹)', inp('c-credit', 'creditLimit', '0', 0, 'decimal')) + '</div>' +
      '<div class="mo-section-hdr"><span class="mo-section-title">CRM</span></div><div class="mo-field-group">' +
      _fld('Rating', '<select id="c-rating">' + _opts(ML.ratings, c.rating, 'No rating') + '</select>') + _fld('Priority', '<select id="c-priority">' + _opts(ML.priorities, c.priority, 'Select...') + '</select>') +
      _fld('Lead Source', '<select id="c-source">' + _opts(ML.leadSources, c.source, 'Select source...') + '</select>') +
      _fld('Tags', '<input id="c-tags" value="' + Safe.esc((c.tags || []).join(', ')) + '" placeholder="Comma separated">') + _fld('Salesperson', inp('c-sales', 'salesperson', '')) +
      _fld('Notes', '<textarea id="c-notes" rows="2" style="resize:vertical">' + Safe.esc(c.notes || '') + '</textarea>') + '</div>' +
      '<div class="mo-section-hdr"><span class="mo-section-title">Bank Details</span></div><div class="mo-field-group">' +
      _fld('Account No.', inp('c-bank', 'bank', '')) + _fld('IFSC', inp('c-ifsc', 'ifsc', '11 characters')) + _fld('Bank Name', inp('c-bankname', 'bankName', '')) + '</div></div>';
  }
  if (tab === 2) {
    var docs = c.documents || [], total = docs.reduce(function (s, d) { return s + (d.data ? d.data.length : 0); }, 0);
    var rows = docs.length ? docs.map(function (d) {
      return '<div class="doc-item"><div class="doc-item-info"><div class="doc-item-name">' + Safe.esc(d.name) + '</div><div class="doc-item-meta">' + Safe.esc(d.type) + ' · added ' + Safe.esc(fmtDate(d.added)) + (d.size ? ' · ' + Math.round(d.size / 1024) + ' KB' : '') + (d.data ? '' : ' · no file') + '</div></div>' +
        '<div style="display:flex;gap:6px">' + (d.data ? '<button class="xs bT" data-did="' + Safe.esc(d.id) + '" onclick="custDocView(this.dataset.did)">View</button><button class="xs" data-did="' + Safe.esc(d.id) + '" onclick="custDocDownload(this.dataset.did)">Download</button>' : '') +
        '<button class="xs bR" data-did="' + Safe.esc(d.id) + '" onclick="custDocDel(this.dataset.did)">Remove</button></div></div>';
    }).join('') : '<div class="tx-m" style="text-align:center;padding:24px">No documents attached yet</div>';
    return '<div class="mo-section"><div class="mo-section-hdr"><span class="mo-section-title">Customer Documents</span></div><div class="mo-field-group">' + rows + '</div>' +
      (total ? '<div class="tx-xs tx-m" style="margin:6px 0">Files for this customer: ' + (total / 1024).toFixed(0) + ' KB (browser storage is limited to about 5 MB in total)</div>' : '') +
      '<div style="background:var(--s1);border:1px solid var(--bd2);border-radius:12px;padding:14px"><div style="font-size:11px;font-weight:700;color:var(--t2);text-transform:uppercase;letter-spacing:.06em;margin-bottom:10px">Attach new document (PDF, JPG, PNG or WebP, max 512 KB)</div>' +
      _fld('Type', '<select id="doc-type">' + ML.docTypes.map(function (s) { return '<option>' + Safe.esc(s) + '</option>'; }).join('') + '</select>') +
      _fld('Name', '<input id="doc-name" placeholder="Document name">') + _fld('File', '<input type="file" id="doc-file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" style="font-size:12px">') +
      '<button type="button" class="sm" style="width:100%;margin-top:8px" onclick="custDocAdd()">' + _ico('upload') + 'Attach</button></div></div>';
  }
  var pls = DB.pricelists.filter(function (pl) { return pl.assignedTo != null && _cw.id && _same(pl.assignedTo, _cw.id); });
  var free = DB.pricelists.filter(function (pl) { return pl.assignedTo == null && pl.status !== 'archived'; });
  if (!_cw.id) return '<div class="mo-section"><div class="notice">Save the customer first, then assign pricelists here.</div></div>';
  return '<div class="mo-section"><div class="mo-section-hdr"><span class="mo-section-title">Assigned pricelists</span></div>' +
    (pls.length ? pls.map(function (pl) {
      return '<div class="mo-field-group"><div class="mo-field-row"><span class="mo-field-lbl">Name</span><span class="fw6">' + Safe.esc(pl.name) + '</span></div><div class="mo-field-row"><span class="mo-field-lbl">Prices</span><span>' + Object.keys(pl.prices || {}).length + '</span></div>' +
        '<div class="mo-field-row" style="justify-content:flex-end"><button class="xs bR" data-id="' + Safe.esc(pl.id) + '" onclick="custUnassignPl(this.dataset.id)">Unassign</button> <button class="xs bT" data-id="' + Safe.esc(pl.id) + '" onclick="exportTplCSV(this.dataset.id)">Export CSV</button></div></div>';
    }).join('') : '<div style="color:var(--t3);font-size:12px;padding:10px 0">No pricelists assigned.</div>') +
    '<div class="mo-section-hdr" style="margin-top:14px"><span class="mo-section-title">Assign an existing pricelist</span></div>' +
    (free.length ? '<div class="mo-field-group">' + _fld('Pricelist', '<select id="c-pl-assign"><option value="">Select...</option>' + free.map(function (pl) { return '<option value="' + Safe.esc(pl.id) + '">' + Safe.esc(pl.name) + '</option>'; }).join('') + '</select>') + '<div class="mo-field-row" style="justify-content:flex-end"><button class="sm" onclick="custAssignPl()">Assign</button></div></div>'
      : '<div style="color:var(--t3);font-size:12px;padding:10px 0">No unassigned pricelists. Create one on the Price List page.</div>') + '</div>';
}
function _custTabs(active) {
  return '<div class="mo-tabs" role="tablist" aria-label="Customer sections">' + ['General', 'Business', 'Documents', 'Pricelist'].map(function (t, i) {
    var on = i === active;
    return '<button type="button" role="tab" id="ctab-' + i + '" class="mo-tab' + (on ? ' on' : '') + '" aria-selected="' + (on ? 'true' : 'false') + '" aria-controls="cpanel" tabindex="' + (on ? '0' : '-1') + '" data-t="' + i + '" onclick="custTab(+this.dataset.t)">' + t + '</button>';
  }).join('') + '</div>';
}
function _custPage(tab) { return _custTabs(tab) + '<div role="tabpanel" id="cpanel" aria-labelledby="ctab-' + Safe.num(tab) + '">' + _custBody(tab) + '</div>'; }
function _custRender() { var mb = document.getElementById('mo-b'); if (mb) mb.innerHTML = Safe.raw(_custPage(_cwTab)); }
function custTab(i) {
  _custCollect(); _cwTab = i;
  var ae = document.activeElement, fromTab = !!(ae && ae.getAttribute && ae.getAttribute('role') === 'tab');
  _custRender();
  if (fromTab) { var b = document.getElementById('ctab-' + i); if (b && b.focus) b.focus(); }       // the strip is redrawn: keep the keyboard on the chosen tab
}

function openEditCustomer(id) {
  var c = DB.customers.find(function (x) { return _same(x.id, id); });
  if (!c) { toast('Customer not found.', 'warning'); return; }
  openAddCustomer(c);
}
function openAddCustomer(existing) {
  if (existing && !_userCan('edit_masters')) toast('Your role can read this customer and change the notes only.', 4500, 'info');
  _cwOrig = existing || null;
  _cw = existing ? JSON.parse(JSON.stringify(existing)) : { id: '', name: '', firm: '', phone: '', email: '', city: '', address: '', gstin: '', country: 'India', documents: [], tags: [] };
  if (!_cw.documents) _cw.documents = [];
  _cwTab = 0;
  openDlg(existing ? 'Edit customer - ' + existing.name : 'New customer', _custPage(0), saveCustomerForm, { ok: existing ? 'Save changes' : 'Add customer', width: '640px' });
}
function saveCustomerForm() {
  if (_cwOrig && !_userCan('edit_masters')) {
    /* role "user": may add customers and write notes on an existing one; every other field of an existing customer stays as it is */
    _custCollect();
    var cur = DB.customers.find(function (x) { return _same(x.id, _cwOrig.id); });
    if (!cur) { toast('Customer not found.', 'warning'); return; }
    var svN = _saveFields(cur, ['notes']), newNotes = String((_cw && _cw.notes) || '').trim().slice(0, 2000);
    if (!commit(function () { cur.notes = newNotes; }, function () { _restoreFields(cur, svN); }, 'the notes')) return;
    _cw = null; _cwOrig = null; closeMo(); go('customers'); toast('Notes saved', 3000, 'success');
    return;
  }
  _custCollect();
  var w = _cw, name = String(w.name || '').trim();
  if (!name) { toast('Name is required.', 'warning'); _cwTab = 0; _custRender(); setTimeout(function () { var e = document.getElementById('c-name'); if (e) e.focus(); }, 30); return; }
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
  if (w.phone && !SU.checkPhone(w.phone)) notes.push('Mobile number should have 10 digits');
  if (w.email && !SU.checkEmail(w.email)) notes.push('Email address does not look valid');
  if (w.pin && !/^\d{6}$/.test(w.pin)) notes.push('PIN code should be 6 digits');
  if (w.creditLimit !== '' && w.creditLimit != null) { var cl = SU.parsePrice(w.creditLimit); if (cl === null) w.creditLimit = ''; else if (isNaN(cl) || cl < 0) { toast('Credit limit must be a positive number.', 'warning'); _cwTab = 1; _custRender(); return; } else w.creditLimit = cl; }
  w.createdAt = w.createdAt || today();
  var idx = _cwOrig ? DB.customers.findIndex(function (x) { return _same(x.id, _cwOrig.id); }) : -1, prev = idx >= 0 ? DB.customers[idx] : null;
  var hadId = !!w.id;
  if (!w.id) w.id = uid();
  if (!commit(function () { if (idx >= 0) DB.customers[idx] = w; else DB.customers.unshift(w); },
              function () { if (idx >= 0) DB.customers[idx] = prev; else DB.customers = DB.customers.filter(function (x) { return x !== w; }); if (!hadId) w.id = ''; }, 'the customer')) return;   // storage refused: undone, dialog stays open
  var isNew = !_cwOrig;
  _cw = null; _cwOrig = null;
  closeMo(); go('customers');
  toast((isNew ? 'Customer added: ' : 'Customer updated: ') + name, 3500, 'success');
  if (notes.length) setTimeout(function () { toast('Please check: ' + notes.join('; '), 9000, 'warning'); }, 400);
}

/* documents */
function _docById(did) { return (_cw && _cw.documents || []).find(function (d) { return _same(d.id, did); }); }
var _DOC_MIME = SU.DOC_MIMES;      // pdf, png, jpeg, webp - no svg, no html, no gif
function custDocAdd() { if (!_need('edit_masters')) return;
  _custCollect();
  var type = (document.getElementById('doc-type') || {}).value || 'Other';
  var name = ((document.getElementById('doc-name') || {}).value || '').trim() || type;
  var fileEl = document.getElementById('doc-file'), file = fileEl && fileEl.files && fileEl.files[0];
  if (!file) { toast('Choose a file to attach.', 'warning'); return; }
  if (!_DOC_MIME[file.type]) { toast('Only PDF, JPG, PNG or WebP files can be attached.', 5000, 'warning'); return; }
  if (file.size > SU.MAX_DOC_BYTES) { toast('Maximum 512 KB per document (this file is ' + Math.round(file.size / 1024) + ' KB). Compress it and try again.', 6000, 'error'); return; }
  var existing = DB.customers.reduce(function (s, c) { return s + (c.documents || []).reduce(function (t, d) { return t + (d.data ? d.data.length : 0); }, 0); }, 0);
  var reader = new FileReader();
  reader.onload = function (e) {
    var data = String(e.target.result || '');
    /* the browser-declared type can be wrong or forged: the first bytes must really be that kind of file */
    var chk = SU.checkDataUrl(data, SU.DOC_MIMES, SU.MAX_DOC_DATA_CHARS);
    if (!chk.ok) { toast('This file cannot be attached (' + chk.reason + '). Only real PDF, JPG, PNG or WebP files up to 512 KB are accepted.', 7000, 'error'); return; }
    if ((storageUsage() + data.length * 2) > 4.8 * 1024 * 1024) { toast('Browser storage would be full (about 5 MB). Remove other documents or export a backup first.', 8000, 'error'); return; }
    _cw.documents.push({ id: SU.genId('d'), type: type, name: name, added: today(), data: data, size: file.size, mime: chk.mime });
    _cwTab = 2; _custRender();
    toast('Attached: ' + name + ' (' + Math.round(file.size / 1024) + ' KB). Press Save to keep it.', 4000, 'success');
  };
  reader.onerror = function () { toast('Could not read the file.', 5000, 'error'); };
  reader.readAsDataURL(file);
}
function custDocDel(did) { if (!_need('edit_masters')) return; _custCollect(); _cw.documents = _cw.documents.filter(function (d) { return !_same(d.id, did); }); _custRender(); }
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
  var d = _docById(did); if (!d || !d.data) return;
  var b = null;
  try { b = _docBlob(d); } catch (e) { b = null; }
  if (!b) { toast('This document is not a valid PDF, JPG, PNG or WebP file and was not opened.', 6000, 'error'); return; }
  var u = URL.createObjectURL(b.blob), a = document.createElement('a');
  a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(u); }, 120000);
}
function custDocDownload(did) {
  var d = _docById(did); if (!d || !d.data) return;
  var b = null;
  try { b = _docBlob(d); } catch (e) { b = null; }
  if (!b) { toast('This document is not a valid PDF, JPG, PNG or WebP file and was not downloaded.', 6000, 'error'); return; }
  var u = URL.createObjectURL(b.blob), a = document.createElement('a'), ext = b.mime === 'application/pdf' ? '.pdf' : b.mime === 'image/png' ? '.png' : b.mime === 'image/webp' ? '.webp' : '.jpg';
  a.href = u; a.download = safeFileName(d.name).replace(/\.(pdf|png|jpe?g|webp)$/i, '') + ext; document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(u); }, 10000);
}
function custAssignPl() { if (!_need('edit_masters')) return;
  _custCollect();
  var sel = document.getElementById('c-pl-assign'); if (!sel || !sel.value) { toast('Select a pricelist.', 'warning'); return; }
  var pl = DB.pricelists.find(function (p) { return _same(p.id, sel.value); });
  if (pl && _cw.id) {
    var svA = _saveFields(pl, ['assignedTo']), cid = _cw.id;
    if (commit(function () { pl.assignedTo = cid; }, function () { _restoreFields(pl, svA); }, 'the assignment')) { _custRender(); toast('Pricelist assigned'); }
  }
}
function custUnassignPl(plId) { if (!_need('edit_masters')) return;
  _custCollect();
  var pl = DB.pricelists.find(function (p) { return _same(p.id, plId); });
  if (pl) {
    var svU = _saveFields(pl, ['assignedTo']);
    if (commit(function () { delete pl.assignedTo; }, function () { _restoreFields(pl, svU); }, 'the change')) { _custRender(); toast('Unassigned'); }
  }
}

/* "New quote for this customer" */
function useCustomer(id) {
  var c = DB.customers.find(function (x) { return _same(x.id, id); });
  if (!c) return;
  var assignedPl = DB.pricelists.find(function (pl) { return pl.assignedTo != null && _same(pl.assignedTo, id); });
  newQuote(false, function () {      // asks first when the current estimate has unsaved changes; the rest runs after it agrees
    if (assignedPl) BLD._custPlId = assignedPl.id;
    BLD.customer = c.name;
    BLD.customerId = c.id;
    BLD.customerName0 = c.name;       // the name this link was made with (saveQuote keeps the link while the typed name is this or the customer's current name)
    BLD.site = c.city || '';
    BLD.project = c.firm || '';
    go('build');
    toast('New estimate for ' + c.name);
  });
}

/* delete: blocked when the customer has quotes */
function deleteCustomer(id) { if (!_need('delete_masters')) return;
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
      '<div class="notice"><b>' + Safe.esc(c.name) + '</b> has ' + qs.length + ' quote' + (qs.length > 1 ? 's' : '') + ' (' + Safe.esc(names) + '), so the customer cannot be deleted.</div><p style="margin-top:10px">You can <b>archive</b> the customer instead: it is hidden from the list and pickers, and the quotes stay linked.</p>',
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

function exportCustomersCSV() { if (!_need('edit_masters')) return;
  var rows = [['Name', 'Firm', 'Type', 'Phone', 'Phone2', 'Email', 'Website', 'Address', 'City', 'State', 'PIN', 'Country', 'GSTIN', 'GST Type', 'PAN', 'Payment Terms', 'Credit Limit', 'Rating', 'Priority', 'Lead Source', 'Salesperson', 'Tags', 'Bank', 'IFSC', 'Bank Name', 'Notes', 'Documents', 'Archived', 'Quotes', 'Created']];
  DB.customers.forEach(function (c) {
    rows.push([c.name, c.firm || '', c.type || '', c.phone || '', c.phone2 || '', c.email || '', c.website || '', c.address || '', c.city || '', c.state || '', c.pin || '', c.country || 'India', c.gstin || '', c.gstType || '', c.pan || '', c.payTerms || '', c.creditLimit || '', c.rating || '', c.priority || '', c.source || '', c.salesperson || '', (c.tags || []).join(';'), c.bank || '', c.ifsc || '', c.bankName || '', c.notes || '', (c.documents || []).length, c.archived ? 'Yes' : '', SU.customerQuotes(DB, c).length, c.createdAt || '']);
  });
  downloadCSV('Customers_' + today() + '.csv', rows);
  toast('Customers exported');
}
