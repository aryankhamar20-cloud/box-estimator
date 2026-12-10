/* Product Manager > Price Manager: today's prices (editable), the change log and simple analytics.
 * The current price stays in DB.prices and is saved by setPrice (js/masters.js), the same save as the Price Matrix.
 * History is read from GET price-history (server mode only). It is optional: when it is missing the prices still work.
 * Admin and manager only (view_cost); nothing is asked from the server for another role. */
var PRM_PAGE = 100, PRM_MAX = 2000, PRM_FRESH_MS = 30000, PRM_BIG = 0.25, PRM_PRICE_MAX = 999999999.99;      /* the same cap as Product Manager boxes and the server: 99,99,99,999.99 */
var prmView = 'prices', prmSearch = '', prmCat = '', prmBrandF = '', prmFreqOnly = false, prmOldOnly = false, prmPageNo = 0;
var prmLogFrom = '', prmLogTo = '', prmLogLimit = 500, prmLogPage = 0;
var prmPeriod = 'day', prmAnAt = '', prmAnProd = '', prmAnBrand = '';
var _prm = { who: '', slots: {}, shown: [], asked: {} };

/* ── small helpers ──────────────────────────────────────────────── */
function _prmAllowed() { return typeof _userCan !== 'function' || _userCan('view_cost'); }
var _prmColl = typeof Intl !== 'undefined' && Intl.Collator ? new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }) : null;
function _prmAsc(a, b) { return _prmColl ? _prmColl.compare(String(a), String(b)) : String(a).localeCompare(String(b)); }
/* the history dates are Indian calendar days (changed_on), whatever the computer's own time zone is */
function _prmIST(ms) { return new Date(ms + 19800000); }
function prmToday() { return _prmIST(Date.now()).toISOString().slice(0, 10); }
var _PRM_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function _prmDay(s) {
  var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(String(s || ''));
  return m ? (m[3] ? m[3] + ' ' : '') + _PRM_MONTHS[+m[2] - 1] + ' ' + m[1] : '';
}
function _prmWhen(at) {
  var t = Date.parse(at);
  if (!isFinite(t)) return '';
  var d = _prmIST(t).toISOString();
  return (typeof fmtDate === 'function' ? fmtDate(d.slice(0, 10)) : _prmDay(d.slice(0, 10))) + ', ' + d.slice(11, 16);
}
function _prmNum(v) { return v === null || v === undefined ? null : (isFinite(Number(v)) ? Number(v) : null); }
function _prmMoney(v) { return _prmNum(v) === null ? '—' : '₹' + _numIN(v); }
function _prmSigned(d) { return (d > 0 ? '+' : d < 0 ? '−' : '') + _numIN(Math.abs(d)); }
/* a cost that went up is red, down is green */
function _prmPct(before, after) {
  var a = _prmNum(before), b = _prmNum(after);
  if (a === null && b === null) return '—';
  if (a === null) return '<span class="badge badge-secondary">added</span>';
  if (b === null) return '<span class="badge badge-secondary">removed</span>';
  if (!a) return '—';
  var p = (b - a) / a * 100, cls = p > 0 ? 'badge-danger' : p < 0 ? 'badge-success' : 'badge-secondary';
  return '<span class="badge ' + cls + '">' + (p > 0 ? '+' : p < 0 ? '−' : '') + Safe.esc(Math.abs(p).toFixed(1)) + '%</span>';
}
function _prmDiff(before, after) {
  var a = _prmNum(before), b = _prmNum(after);
  return a === null || b === null ? '—' : Safe.esc(_prmSigned(Math.round((b - a) * 100) / 100));
}
function _prmKey(h) { return SU.priceKey(String(h.brand_id), String(h.product_id)); }
function _prmNote(text, retry) {
  return '<div class="alert alert-info prm-note" role="status">' + Safe.esc(text) +
    (retry ? ' <button type="button" class="btn btn-secondary btn-sm" onclick="prmRetry()">Try again</button>' : '') + '</div>';
}
function _prmEmpty(title, sub) { return '<div class="empty o_card"><div class="empty-title">' + Safe.esc(title) + '</div>' + (sub ? '<div class="empty-sub">' + Safe.esc(sub) + '</div>' : '') + '</div>'; }

/* ── the history reader ─────────────────────────────────────────── */
function _prmWho() {
  if (!_srv() || typeof Store === 'undefined' || !Store.session) return 'local';
  return String(Store.session.activeCompanyId) + ':' + (typeof Store.epoch === 'function' ? Store.epoch() : 0);
}
/* another company (or sign-in): nothing of the old one stays */
function _prmCheckWho() {
  var who = _prmWho();
  if (who === _prm.who) return;
  _prm = { who: who, slots: {}, shown: [], asked: {} };
  prmCat = ''; prmBrandF = ''; prmAnProd = ''; prmAnBrand = ''; prmAnAt = ''; prmPageNo = 0;
}
function _prmQS(q) {
  return Object.keys(q).filter(function (k) { return q[k] !== '' && q[k] !== undefined && q[k] !== null; })
    .map(function (k) { return k + '=' + encodeURIComponent(String(q[k])); }).join('&');
}
/* same headers as the app's other direct reads (js/srv-masters.js loadLogo) */
function _prmFetch(qs) {
  if (typeof fetch !== 'function') return Promise.reject({ status: 0 });
  var cid = String(Store.session.activeCompanyId);
  return fetch(Store.apiBase + '/price-history?' + qs, { credentials: 'same-origin', cache: 'no-store', headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-Estimator-Company': cid } })
    .then(function (res) {
      if (!res.ok) throw { status: res.status };
      return res.json();
    }).then(function (d) {
      if (!d || !Array.isArray(d.history)) throw { status: 0 };
      if (d.setup_needed) throw { status: 404 };          // the database update for the history is not applied yet
      return d;
    });
}
/* one cached answer per screen part: { st: 'loading' | 'ok' | 'err', rows, more } */
function _prmSlot(name, query) {
  _prmCheckWho();
  var qs = _prmQS(query), s = _prm.slots[name], same = !!s && s.qs === qs;
  if (same && (s.st === 'loading' || Date.now() - s.at < PRM_FRESH_MS)) return s;
  var next = _prm.slots[name] = { qs: qs, st: 'loading', rows: same ? s.rows : null, more: same ? s.more : false, at: Date.now(), status: 0 };
  var who = _prm.who;
  function mine() { return _prm.who === who && _prmWho() === who && _prm.slots[name] === next; }
  _prmFetch(qs).then(function (d) {
    if (!mine()) return;
    next.st = 'ok'; next.rows = d.history; next.more = !!d.has_more; next.at = Date.now();
    prmPaint();
  }).catch(function (e) {
    if (!mine()) return;
    next.st = 'err'; next.rows = null; next.status = (e && e.status) || 0; next.at = Date.now();
    prmPaint();
  });
  return next;
}
function _prmErrText(s) {
  if (s.status === 404) return 'The server does not keep price history yet.';
  if (s.status === 401) return 'Your session ended. Sign in again to see the price history.';
  if (s.status === 403) return 'Your role cannot see the price history.';
  return 'The price history could not be read.';
}
/* history of a view as a message, or '' when there are rows to show */
function _prmWait(s) {
  if (!_srv()) return _prmNote('Price history needs sign-in to the server. This browser keeps only the current prices.');
  if (s.st === 'err') return _prmNote(_prmErrText(s), true);
  if (!s.rows) return _prmNote('Loading price history…');
  return '';
}
/* forget how fresh the answers are: the next drawing asks again */
function prmForget() { Object.keys(_prm.slots).forEach(function (k) { _prm.slots[k].at = 0; if (_prm.slots[k].st === 'loading') delete _prm.slots[k]; }); }
function prmRetry() { prmForget(); prmPaint(); }

/* ── current prices: what we know about each ────────────────────── */
/* newest history record of each price, and which prices changed today */
function _prmLatest() {
  var s = _srv() ? _prmSlot('latest', { limit: PRM_MAX }) : { st: 'local', rows: null };
  var out = { slot: s, last: Object.create(null), today: Object.create(null), known: !!s.rows, partial: false };
  if (!s.rows) return out;
  var day = prmToday();
  s.rows.forEach(function (h) {
    var k = _prmKey(h);
    if (!out.last[k]) out.last[k] = h;
    if (String(h.changed_on) === day) out.today[k] = 1;
  });
  /* more records than one answer holds, and all of them from today: some of today's prices are not listed */
  out.partial = !!(s.more && s.rows.length && String(s.rows[s.rows.length - 1].changed_on) === day);
  return out;
}
/* customer price lists that are in force */
function _prmCustLists() {
  return (DB.pricelists || []).filter(function (pl) {
    return pl.status !== 'archived' && pl.status !== 'expired' && (pl.assignedTo != null || (pl.customer_ids || []).length > 0);
  });
}
/* server mode keeps a list's prices on the server until they are asked for */
function _prmLoadLists() {
  if (!_srv() || typeof MastersSrv.plEnsure !== 'function') return;
  _prmCustLists().forEach(function (pl) {
    if (pl._loaded || _prm.asked[pl.id]) return;
    _prm.asked[pl.id] = 1;
    MastersSrv.plEnsure(pl.id).then(function () { prmPaint(); }, function () { /* the mark is only missing */ });
  });
}
/* price key -> why the price matrix is not the price used there */
function _prmFixed() {
  var out = Object.create(null);
  function add(k, why) { var a = out[k] || (out[k] = []); if (a.indexOf(why) < 0) a.push(why); }
  (DB.boms || []).forEach(function (t) {
    (t.items || []).forEach(function (i) { if (i.fixedRate === true && +i.rate > 0) add(SU.priceKey(i.bid, i.pid), 'box template ' + t.n); });
  });
  _prmCustLists().forEach(function (pl) { Object.keys(pl.prices || {}).forEach(function (k) { add(k, 'customer price list ' + pl.name); }); });
  return out;
}
function _prmBrands() { return aB().slice().sort(function (a, b) { return _prmAsc(a.n, b.n); }); }
function _prmProducts() { return activeProducts().sort(function (a, b) { return _prmAsc(_catOf(a), _catOf(b)) || _prmAsc(a.n, b.n); }); }
/* one row per product + brand that has a price (or is used in a box template without one) */
// the two price tables: every price, or only the products marked as changing often
function _prmIsPrices() { return prmView === 'prices' || prmView === 'freq'; }
/* Frequent price per brand: a ticked product with a brand list is frequent only for those brands; no list = every brand */
function _prmFreqBrand(p, bid) { return !!p.price_volatile && (!p.vbrands || !p.vbrands.length || p.vbrands.some(function (x) { return _same(x, bid); })); }
function _prmFreqNote(p) {
  if (!p.price_volatile) return '';
  var n = (p.vbrands || []).length;
  return ' <button type="button" class="link-btn prm-fqb" data-p="' + Safe.esc(p.id) + '" onclick="prmFreqPick(this.dataset.p)" title="Choose the brands whose price changes often">' + (n ? n + (n === 1 ? ' brand' : ' brands') : 'All brands') + '</button>';
}
function _prmRows(info) {
  var used = _usedPairs(), brands = _prmBrands(), q = _q(prmSearch).trim(), out = [];
  if (prmBrandF) brands = brands.filter(function (b) { return _same(b.id, prmBrandF); });
  _prmProducts().forEach(function (p) {
    var cat = _catOf(p);
    if (prmCat && cat !== prmCat) return;
    if ((prmFreqOnly || prmView === 'freq') && !p.price_volatile) return;
    var text = _q(p.n + ' ' + cat + ' ' + (p.spec || '') + ' ' + (p.size || ''));
    var any = false;
    brands.forEach(function (b) {
      var k = SU.priceKey(b.id, p.id);
      if (DB.prices[k] === undefined && !used[k]) return;
      if ((prmFreqOnly || prmView === 'freq') && !_prmFreqBrand(p, b.id)) return;
      any = true;
      if (q && (text + ' ' + _q(b.n)).indexOf(q) < 0) return;
      if (prmOldOnly && info.known && info.today[k]) return;
      out.push({ p: p, b: b, k: k, cat: cat });
    });
    if (!any && !prmBrandF && !prmOldOnly && (!q || text.indexOf(q) >= 0)) out.push({ p: p, b: null, k: '', cat: cat });
  });
  return out;
}
/* frequent prices that did not change today */
function _prmAlertCount(info) {
  if (!info.known) return 0;
  var brands = aB(), n = 0;
  activeProducts().forEach(function (p) {
    if (!p.price_volatile) return;
    brands.forEach(function (b) { var k = SU.priceKey(b.id, p.id); if (_prmFreqBrand(p, b.id) && DB.prices[k] !== undefined && !info.today[k]) n++; });
  });
  return n;
}

/* ── view 1: prices ─────────────────────────────────────────────── */
function _prmWarnHtml(info) {
  return lhWarn([{ label: 'Frequent prices not updated today', n: _prmAlertCount(info), on: prmFreqOnly && prmOldOnly, code: 'prmAlertToggle()' }]);
}
function _prmFilterCount() { return (prmCat ? 1 : 0) + (prmBrandF ? 1 : 0) + (prmFreqOnly ? 1 : 0) + (prmOldOnly ? 1 : 0); }
function _prmHead(info) {
  var cats = _catsAll().slice().sort(_prmAsc);
  return lhTools('<input id="prm-search" class="lh-search" aria-label="Search products" placeholder="Search products…" value="' + Safe.esc(prmSearch) + '" oninput="prmSearchInput(this.value)" autocomplete="off">' +
    lhFilter(_prmFilterCount(),
      '<label class="lh-f">Category<select aria-label="Category" onchange="prmFilterSet(\'cat\',this.value)"><option value="">All categories</option>' +
        cats.map(function (c) { return '<option value="' + Safe.esc(c) + '"' + (prmCat === c ? ' selected' : '') + '>' + Safe.esc(c) + '</option>'; }).join('') + '</select></label>' +
      '<label class="lh-f">Brand<select aria-label="Brand" onchange="prmFilterSet(\'brand\',this.value)"><option value="">All brands</option>' +
        _prmBrands().map(function (b) { return '<option value="' + Safe.esc(b.id) + '"' + (_same(prmBrandF, b.id) ? ' selected' : '') + '>' + Safe.esc(b.n) + '</option>'; }).join('') + '</select></label>' +
      '<label class="lh-chk"><input type="checkbox"' + (prmFreqOnly ? ' checked' : '') + ' onchange="prmFilterSet(\'freq\',this.checked)"> Frequent only</label>' +
      '<label class="lh-chk"><input type="checkbox" id="prm-old"' + (prmOldOnly ? ' checked' : '') + (info.known ? '' : ' disabled') + ' onchange="prmFilterSet(\'old\',this.checked)"> Not updated today</label>',
      'prmClear()') +
    '<span id="prm-warn">' + _prmWarnHtml(info) + '</span>');
}
function _prmLastCell(h) { return h ? Safe.esc(_prmWhen(h.changed_at)) : '—'; }
function _prmPctCell(h) { return h ? _prmPct(h.old_cost, h.new_cost) : ''; }
function _prmByCell(h) { return h && h.changed_by_name ? Safe.esc(h.changed_by_name) : ''; }
function _prmRow(r, i, info, fixed, canEdit) {
  var p = r.p, b = r.b, v = DB.prices[r.k], h = info.last[r.k], unit = p.unit || 'Nos', why = fixed[r.k];
  var ids = ' data-b="' + Safe.esc(b ? b.id : '') + '" data-p="' + Safe.esc(p.id) + '"';
  var freqOff = !canEdit || !_srv() || p.price_volatile === undefined;
  /* owner's order: Product, Technical, Brand, Price: the bridge between the master lists and the boxes */
  return '<tr>' +
    '<td class="prm-name">' + (canEdit ? '<button type="button" class="link-btn prm-edit" data-p="' + Safe.esc(p.id) + '" title="Edit name, category, spec, unit and all brand prices" aria-label="' + Safe.esc('Edit ' + p.n) + '" onclick="prmEditProduct(this.dataset.p)">' + Safe.esc(p.n) + ' ' + svgIcon('edit', 13) + '</button>' : Safe.esc(p.n)) +
      '<div class="prm-sub">' + Safe.esc(r.cat) + '</div></td>' +
    '<td class="prm-spec" data-l="Technical">' + Safe.esc([p.spec, p.size].filter(Boolean).join(' · ') || '—') + '</td>' +
    '<td class="prm-brand" data-l="Brand">' + (b ? Safe.esc(b.n) : '—') + '</td>' +
    (!b ? '<td class="prm-pc" data-l="Price ₹">' + (canEdit ? '<button type="button" class="btn btn-secondary btn-sm" data-p="' + Safe.esc(p.id) + '" aria-label="' + Safe.esc('Add a price for ' + p.n) + '" onclick="prmEditProduct(this.dataset.p)">' + (typeof svgIcon === 'function' ? svgIcon('plus', 14) : '') + 'Add price</button>' : '—') + '</td>' :
    '<td class="prm-pc" data-l="Price ₹"><span class="prm-pw"><input type="text" inputmode="decimal" class="prm-price" value="' + (v === undefined ? '' : Safe.esc(_priceBox(v))) + '"' + ids + (canEdit ? '' : ' disabled') +
      ' aria-label="' + Safe.esc(b.n + ', ' + p.n + ', price per ' + unit) + '" onchange="prmPriceChange(this)"><span class="prm-unit">/ ' + Safe.esc(unit) + '</span>' +
      (why ? '<button type="button" class="badge badge-info prm-fixed"' + ids + ' title="' + Safe.esc('A fixed price overrides this one in: ' + why.join('; ')) + '" aria-label="' + Safe.esc('Where ' + b.n + ' ' + p.n + ' has a fixed price') + '" onclick="prmFixedOpen(this.dataset.b, this.dataset.p)">fixed</button>' : '') + '</span></td>') +
    '<td class="prm-last" data-l="Last change"><span id="prm-l-' + i + '">' + _prmLastCell(h) + '</span>' +
      '<div class="prm-sub"><span id="prm-c-' + i + '">' + _prmPctCell(h) + '</span> <span id="prm-u-' + i + '">' + _prmByCell(h) + '</span></div></td>' +
    '<td class="td-c prm-fq" data-l="Frequent"><input type="checkbox" class="prm-freq"' + (p.price_volatile ? ' checked' : '') + (freqOff ? ' disabled' : '') + ids +
      ' aria-label="' + Safe.esc('Frequent price: ' + p.n) + '" onchange="prmFreqSet(this)"></td></tr>';
}
function _prmPager(total, page) {
  var from = total ? page * PRM_PAGE + 1 : 0, to = Math.min(total, (page + 1) * PRM_PAGE);
  return '<div class="lh-count"><span>' + Safe.num(from) + '–' + Safe.num(to) + ' of ' + Safe.num(total) + '</span>' +
    (total > PRM_PAGE ? '<button type="button" class="btn btn-secondary btn-sm"' + (page > 0 ? '' : ' disabled') + ' onclick="prmTurn(-1)">Previous</button>' +
      '<button type="button" class="btn btn-secondary btn-sm"' + (to < total ? '' : ' disabled') + ' onclick="prmTurn(1)">Next</button>' : '') + '</div>';
}
function _prmTable(cls, heads, rows) {
  return '<div class="o_card o_card_flush prm-card"><div class="o_list_renderer"><table class="o_list_table iet cards ' + cls + '"><thead><tr>' +
    heads.map(function (h) { return '<th scope="col"' + (h[1] ? ' class="td-c"' : '') + '>' + Safe.esc(h[0]) + '</th>'; }).join('') +
    '</tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}
function _prmPricesHtml(info) {
  var rows = _prmRows(info), fixed = _prmFixed(), canEdit = typeof _userCan !== 'function' || _userCan('edit_masters');
  var pages = Math.max(1, Math.ceil(rows.length / PRM_PAGE));
  prmPageNo = Math.max(0, Math.min(prmPageNo, pages - 1));
  _prm.shown = rows.slice(prmPageNo * PRM_PAGE, (prmPageNo + 1) * PRM_PAGE);
  var note = !_srv() ? _prmNote('Last change, who and the frequent mark need sign-in to the server. Prices can be edited here.')
    : info.slot.st === 'err' ? _prmNote(_prmErrText(info.slot) + ' Prices can still be edited.', true)
    : info.partial ? _prmNote('More than ' + PRM_MAX + ' changes today: some prices shown as not updated today may have changed.') : '';
  if (!rows.length) return note + _prmEmpty(prmView === 'freq' && !activeProducts().some(function (p) { return p.price_volatile; })
    ? 'No frequent prices yet. Tick "Frequent" on a row in the Prices tab and it appears here.'
    : Object.keys(DB.prices).length ? 'No prices match' : 'No products yet. Use Add product.');
  return note + _prmTable('prm-t prm-prices', [['Product'], ['Technical'], ['Brand'], ['Price ₹'], ['Last change'], ['Frequent', 1]],
    _prm.shown.map(function (r, i) { return _prmRow(r, i, info, fixed, canEdit); }).join('')) + _prmPager(rows.length, prmPageNo);
}

/* ── view 2: log ────────────────────────────────────────────────── */
function _prmLogBar() {
  return '<label>From<input type="date" aria-label="Log from date" value="' + Safe.attr(prmLogFrom) + '" onchange="prmLogDate(\'from\',this.value)"></label>' +
    '<label>To<input type="date" aria-label="Log to date" value="' + Safe.attr(prmLogTo) + '" onchange="prmLogDate(\'to\',this.value)"></label>';
}
function _prmLogHtml() {
  if (prmLogFrom && prmLogTo && prmLogFrom > prmLogTo) return _prmNote('The "From" date is after the "To" date.');
  var s = _srv() ? _prmSlot('log', { from: prmLogFrom, to: prmLogTo, limit: prmLogLimit }) : { st: 'local' }, wait = _prmWait(s);
  if (wait) return wait;
  if (!s.rows.length) return _prmEmpty('No price changes in these dates');
  var pages = Math.max(1, Math.ceil(s.rows.length / PRM_PAGE));
  prmLogPage = Math.max(0, Math.min(prmLogPage, pages - 1));
  var body = s.rows.slice(prmLogPage * PRM_PAGE, (prmLogPage + 1) * PRM_PAGE).map(function (h) {
    return '<tr><td class="td-c prm-when" data-l="Date">' + Safe.esc(_prmWhen(h.changed_at)) + '</td>' +
      '<td class="prm-name">' + Safe.esc(h.product_name) + (h.unit ? ' <span class="tx-xs tx-m">/ ' + Safe.esc(h.unit) + '</span>' : '') + '</td>' +
      '<td data-l="Brand">' + Safe.esc(h.brand_name) + '</td>' +
      '<td class="td-c" data-l="From">' + Safe.esc(_prmMoney(h.old_cost)) + '</td>' +
      '<td class="td-c" data-l="To">' + Safe.esc(_prmMoney(h.new_cost)) + '</td>' +
      '<td class="td-c" data-l="Difference">' + _prmDiff(h.old_cost, h.new_cost) + '</td>' +
      '<td class="td-c" data-l="User">' + _prmByCell(h) + '</td></tr>';
  }).join('');
  var more = !s.more ? '' : prmLogLimit < PRM_MAX ? '<button type="button" class="btn btn-secondary" onclick="prmLogMore()">Load older changes</button>'
    : '<span class="tx-sm tx-m">Only the newest ' + PRM_MAX + ' changes are listed. Choose a shorter date range to see older ones.</span>';
  return _prmTable('prm-t prm-log', [['Date and time', 1], ['Product'], ['Brand'], ['From', 1], ['To', 1], ['Difference', 1], ['User', 1]], body) + _prmPager(s.rows.length, prmLogPage) + more;
}

/* ── view 3: analytics ──────────────────────────────────────────── */
/* daily: the last 60 days; monthly: the last 12 months */
function _prmSince() {
  var now = _prmIST(Date.now());
  if (prmPeriod === 'month') return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1)).toISOString().slice(0, 10);
  return new Date(now.getTime() - 59 * 86400000).toISOString().slice(0, 10);
}
function _prmBucket(day) { return prmPeriod === 'month' ? String(day).slice(0, 7) : String(day).slice(0, 10); }
/* history is newest first: per price and period, "after" is its last value and "before" the value it had going into the period */
function prmGroup(rows) {
  var seen = Object.create(null), out = [];
  rows.forEach(function (h) {
    var at = _prmBucket(h.changed_on), id = at + '|' + _prmKey(h), g = seen[id];
    if (!g) { g = seen[id] = { at: at, key: _prmKey(h), product: h.product_name, brand: h.brand_name, after: _prmNum(h.new_cost), before: null }; out.push(g); }
    g.before = _prmNum(h.old_cost);
  });
  return out;
}
function prmMovers(groups) {
  var list = groups.filter(function (g) { return g.before > 0 && g.after !== null && g.after !== g.before; })
    .map(function (g) { return { g: g, pct: (g.after - g.before) / g.before }; });
  return {
    up: list.filter(function (x) { return x.pct > 0; }).sort(function (a, b) { return b.pct - a.pct; }).slice(0, 10),
    down: list.filter(function (x) { return x.pct < 0; }).sort(function (a, b) { return a.pct - b.pct; }).slice(0, 10)
  };
}
function _prmLineBrands() { return _prmBrands().filter(function (b) { return prmAnProd && DB.prices[SU.priceKey(b.id, prmAnProd)] !== undefined; }); }
function _prmAnBar() {
  var prods = activeProducts().sort(function (a, b) { return _prmAsc(a.n, b.n); }), brands = _prmLineBrands();
  if (prmAnBrand && !brands.some(function (b) { return _same(b.id, prmAnBrand); })) prmAnBrand = '';
  if (!prmAnBrand && brands.length) prmAnBrand = String(brands[0].id);
  return '<div class="appl-seg" role="group" aria-label="Period">' + [['day', 'Daily'], ['month', 'Monthly']].map(function (o) {
    return '<button type="button" id="prm-per-' + o[0] + '" class="appl-seg-btn' + (prmPeriod === o[0] ? ' on' : '') + '" aria-pressed="' + (prmPeriod === o[0] ? 'true' : 'false') + '" data-v="' + o[0] + '" onclick="prmSetPeriod(this.dataset.v)">' + o[1] + '</button>';
  }).join('') + '</div>' +
    '<label>Product<select id="prm-an-prod" aria-label="Product for the price line" onchange="prmAnSet(\'prod\',this.value)"><option value="">Choose a product</option>' +
      prods.map(function (p) { return '<option value="' + Safe.esc(p.id) + '"' + (_same(prmAnProd, p.id) ? ' selected' : '') + '>' + Safe.esc(p.n) + '</option>'; }).join('') + '</select></label>' +
    (brands.length ? '<label>Brand<select id="prm-an-brand" aria-label="Brand for the price line" onchange="prmAnSet(\'brand\',this.value)">' +
      brands.map(function (b) { return '<option value="' + Safe.esc(b.id) + '"' + (_same(prmAnBrand, b.id) ? ' selected' : '') + '>' + Safe.esc(b.n) + '</option>'; }).join('') + '</select></label>' : '');
}
function _prmMoverTable(title, list) {
  var body = list.map(function (x) {
    var g = x.g;
    return '<tr><td class="prm-name">' + Safe.esc(g.product) + '</td><td data-l="Brand">' + Safe.esc(g.brand) + '</td>' +
      '<td class="td-c" data-l="Before">' + Safe.esc(_prmMoney(g.before)) + '</td><td class="td-c" data-l="After">' + Safe.esc(_prmMoney(g.after)) + '</td>' +
      '<td class="td-c" data-l="Change">' + _prmPct(g.before, g.after) + '</td></tr>';
  }).join('');
  return '<div class="prm-half"><h3 class="prm-h">' + Safe.esc(title) + '</h3>' +
    (list.length ? _prmTable('prm-t prm-mov', [['Product'], ['Brand'], ['Before', 1], ['After', 1], ['Change', 1]], body) : _prmEmpty('None', title === 'Biggest rises' ? 'No price went up in this period.' : 'No price went down in this period.')) + '</div>';
}
function _prmMoversHtml(s) {
  var groups = prmGroup(s.rows), ats = [];
  groups.forEach(function (g) { if (ats.indexOf(g.at) < 0) ats.push(g.at); });
  ats.sort();
  if (s.more && ats.length > 1) ats.shift();          // the oldest period is only partly loaded
  if (!ats.length) return _prmEmpty('No price changes in this period yet');
  if (ats.indexOf(prmAnAt) < 0) prmAnAt = ats[ats.length - 1];
  var m = prmMovers(groups.filter(function (g) { return g.at === prmAnAt; }));
  return '<div class="prm-bar"><label>' + (prmPeriod === 'month' ? 'Month' : 'Day') + '<select aria-label="Period shown" onchange="prmAnSet(\'at\',this.value)">' +
    ats.map(function (a) { return '<option value="' + Safe.attr(a) + '"' + (a === prmAnAt ? ' selected' : '') + '>' + Safe.esc(_prmDay(a)) + '</option>'; }).join('') + '</select></label></div>' +
    '<div class="prm-pair">' + _prmMoverTable('Biggest rises', m.up) + _prmMoverTable('Biggest falls', m.down) + '</div>';
}
/* [{at, before, after}] oldest first, for the chosen product and brand */
function _prmLinePoints(rows) { return prmGroup(rows).sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; }); }
function _prmLineSlot() { return _prmSlot('line', { product_id: prmAnProd, brand_id: prmAnBrand, from: _prmSince(), limit: PRM_MAX }); }
function _prmLineHtml() {
  if (!prmAnProd) return _prmNote('Choose a product above to see its price line.');
  if (!prmAnBrand) return _prmNote('This product has no price yet.');
  var s = _prmLineSlot(), wait = _prmWait(s);
  if (wait) return wait;
  var pts = _prmLinePoints(s.rows);
  if (!pts.length) return _prmEmpty('No changes of this price in this period');
  var body = pts.map(function (g) {
    return '<tr><td class="prm-name">' + Safe.esc(_prmDay(g.at)) + '</td><td class="td-c" data-l="Price">' + Safe.esc(_prmMoney(g.after)) + '</td>' +
      '<td class="td-c" data-l="Difference">' + _prmDiff(g.before, g.after) + '</td><td class="td-c" data-l="Change">' + _prmPct(g.before, g.after) + '</td></tr>';
  }).join('');
  return '<div class="o_card prm-chart"><canvas id="cv-prm" width="560" height="200" role="img" aria-label="Price line, the same numbers are in the table below"></canvas></div>' +
    _prmTable('prm-t prm-line', [[prmPeriod === 'month' ? 'Month' : 'Day'], ['Price', 1], ['Difference', 1], ['Change', 1]], body);
}
function prmDrawLine() {
  var cv = document.getElementById('cv-prm'), s = _prm.slots.line;
  if (!cv || !cv.getContext || !s || !s.rows || typeof _chartPrep !== 'function') return;
  _prmDrawPoints(cv, _prmLinePoints(s.rows).filter(function (g) { return g.after !== null; }), prmPeriod === 'month');
}
function _prmDrawPoints(cv, pts, monthly) {
  var c = _chartPrep(cv, 200), ctx = c.ctx, W = c.W, H = c.H, T = _chartTheme();
  if (!pts.length) { _chartEmpty(ctx, W, H, 'No price to draw'); return; }
  var vals = pts.map(function (g) { return g.after; }), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
  if (hi === lo) { hi += 1; lo -= 1; }
  var L = 14, R = 14, Tp = 20, B = 24;
  function x(i) { return pts.length === 1 ? W / 2 : L + 24 + i * (W - L - R - 48) / (pts.length - 1); }
  function y(v) { return Tp + (hi - v) * (H - Tp - B) / (hi - lo); }
  ctx.strokeStyle = T.border; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(L, H - B + 4); ctx.lineTo(W - R, H - B + 4); ctx.stroke();
  ctx.strokeStyle = T.bar; ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach(function (g, i) { if (i) ctx.lineTo(x(i), y(g.after)); else ctx.moveTo(x(i), y(g.after)); });
  ctx.stroke();
  /* a label under / over every few points, so they never run into each other */
  var every = Math.max(1, Math.ceil(pts.length / Math.max(1, Math.floor(W / 90))));
  ctx.font = '11px ' + T.font; ctx.textAlign = 'center';
  pts.forEach(function (g, i) {
    ctx.fillStyle = T.bar; ctx.beginPath(); ctx.arc(x(i), y(g.after), 3, 0, 6.2832); ctx.fill();
    if ((pts.length - 1 - i) % every) return;
    ctx.fillStyle = T.text; ctx.fillText('₹' + _numIN(g.after), x(i), y(g.after) - 7);
    ctx.fillStyle = T.text3; ctx.fillText(_prmDay(g.at).replace(/ \d{4}$/, monthly ? '$&' : ''), x(i), H - 8);
  });
}
function _prmAnHtml() {
  var s = _srv() ? _prmSlot('an', { from: _prmSince(), limit: PRM_MAX }) : { st: 'local' }, wait = _prmWait(s);
  if (wait) return wait;
  return _prmMoversHtml(s) + '<h3 class="prm-h">Price of one product</h3>' + _prmLineHtml();
}

/* ── the page ───────────────────────────────────────────────────── */
function _prmBarHtml() {
  var seg = '<div class="appl-seg" role="group" aria-label="Price changes view">' + [['log', 'Log'], ['an', 'Analytics']].map(function (o) {
    return '<button type="button" id="prm-view-' + o[0] + '" class="appl-seg-btn' + (prmView === o[0] ? ' on' : '') + '" aria-pressed="' + (prmView === o[0] ? 'true' : 'false') + '" data-v="' + o[0] + '" onclick="prmSetView(this.dataset.v)">' + o[1] + '</button>';
  }).join('') + '</div>';
  return seg + (prmView === 'log' ? _prmLogBar() : prmView === 'an' ? _prmAnBar() : '');
}
function _prmBodyHtml(info) { return prmView === 'log' ? _prmLogHtml() : prmView === 'an' ? _prmAnHtml() : _prmPricesHtml(info || _prmLatest()); }
function rPriceManager() {
  if (!_prmAllowed()) return _prmEmpty('Your role cannot see cost prices.');
  _prmCheckWho();
  var info = null, head = '';
  if (_prmIsPrices()) { _prmLoadLists(); info = _prmLatest(); head = _prmHead(info); }
  var html = head + '<div class="prm-bar" id="prm-bar">' + _prmBarHtml() + '</div><div id="prm-body">' + _prmBodyHtml(info) + '</div>';
  if (prmView === 'an') setTimeout(prmDrawLine, 60);
  return html;
}
function _prmOnScreen() { return typeof PAGE === 'string' && PAGE === 'pricelist' && typeof _plPrmOn === 'function' && _plPrmOn() && _prmAllowed(); }
/* the cells that history fills, without touching the boxes somebody may be typing in */
function _prmPatch(info) {
  _prm.shown.forEach(function (r, i) {
    var h = info.last[r.k], l = document.getElementById('prm-l-' + i), c = document.getElementById('prm-c-' + i), u = document.getElementById('prm-u-' + i);
    if (l) l.innerHTML = Safe.raw(_prmLastCell(h));
    if (c) c.innerHTML = Safe.raw(_prmPctCell(h));
    if (u) u.innerHTML = Safe.raw(_prmByCell(h));
  });
}
function _prmHeadRefresh(info) {
  if (typeof _lhFilterState === 'function') _lhFilterState(_prmFilterCount());
  var w = document.getElementById('prm-warn'); if (w) w.innerHTML = Safe.raw(_prmWarnHtml(info));
  var o = document.getElementById('prm-old'); if (o) o.disabled = !info.known;       // needs the history
  if (typeof _lhOpen === 'string' && _lhOpen && typeof _lhSync === 'function') _lhSync();
}
function prmPaint() {
  prmProductPaint();
  if (!_prmOnScreen()) {
    prmDashPaint();
    if (typeof PAGE === 'string' && PAGE === 'pricelist' && document.getElementById('pl-warn') && typeof _plHeadRefresh === 'function') _plHeadRefresh();
    return;
  }
  var body = document.getElementById('prm-body'); if (!body) return;
  var ae = document.activeElement, typing = !!(ae && String(ae.className || '').indexOf('prm-price') >= 0);
  var info = _prmIsPrices() ? _prmLatest() : null;
  if (info) _prmHeadRefresh(info);
  if (info && typing) { _prmPatch(info); return; }
  body.innerHTML = Safe.raw(_prmBodyHtml(info));
  if (prmView === 'an') setTimeout(prmDrawLine, 60);
}
/* redraw the whole tab (title line included) and keep the keyboard on the control that was used */
function _prmRedraw(focusId) {
  go('pricelist');
  if (focusId) { var el = document.getElementById(focusId); if (el && el.focus) el.focus(); }
}
function prmSetView(v) { if (['prices', 'freq', 'log', 'an'].indexOf(v) < 0) return; prmView = v; prmPageNo = 0; prmForget(); _prmRedraw('prm-view-' + v); }
function prmSearchInput(v) { prmSearch = v; prmPageNo = 0; _timer('prm', prmPaint, 250); }
function prmFilterSet(which, v) {
  if (which === 'cat') prmCat = v; else if (which === 'brand') prmBrandF = v; else if (which === 'freq') prmFreqOnly = !!v; else prmOldOnly = !!v;
  prmPageNo = 0; prmPaint();
}
function prmClear() { prmCat = ''; prmBrandF = ''; prmFreqOnly = false; prmOldOnly = false; prmPageNo = 0; _prmRedraw(); }
function prmAlertToggle() { var on = !(prmFreqOnly && prmOldOnly); prmFreqOnly = on; prmOldOnly = on; prmPageNo = 0; _prmRedraw(); }
function prmTurn(d) {
  if (prmView === 'log') prmLogPage += d; else prmPageNo += d;
  prmPaint();
}
function prmLogDate(which, v) {
  var d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
  if (which === 'from') prmLogFrom = d; else prmLogTo = d;
  prmLogPage = 0; prmLogLimit = 500; prmPaint();
}
function prmLogMore() { prmLogLimit = PRM_MAX; prmPaint(); }
function prmSetPeriod(v) { prmPeriod = v === 'month' ? 'month' : 'day'; prmAnAt = ''; _prmRedraw('prm-per-' + prmPeriod); }
function prmAnSet(which, v) {
  if (which === 'at') { prmAnAt = v; prmPaint(); return; }
  if (which === 'prod') { prmAnProd = v; prmAnBrand = ''; } else prmAnBrand = v;
  _prmRedraw(which === 'prod' ? 'prm-an-prod' : 'prm-an-brand');
}

/* ── changes ────────────────────────────────────────────────────── */
function prmPriceChange(el) { if (!_need('edit_masters')) return;
  var bid = el.dataset.b, pid = el.dataset.p, key = SU.priceKey(bid, pid), old = DB.prices[key], res = _pmParse(el.value);
  function show() { el.value = DB.prices[key] === undefined ? '' : _priceBox(DB.prices[key]); }
  var wrap = el.closest ? (el.closest('.prm-pw, .dfq-pw') || el) : el;
  if (res.kind === 'bad' || (res.kind === 'set' && res.v > PRM_PRICE_MAX)) {
    /* the typed text stays (red box + one message under it) until a valid price is typed or Esc brings the old price back */
    _fieldBad(el, _PRICE_RANGE, wrap);
    if (el.addEventListener) el.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { el.removeEventListener('keydown', esc); show(); _fieldGood(el); } });
 _saveState('Not saved: ' + (res.kind === 'bad' ? 'enter a valid price' : 'price too large')); return; }
  var nv = res.kind === 'set' ? res.v : null;
  if (nv === (old === undefined ? null : old)) { show(); return; }
  function done(ok) {
    show();
    _saveState(ok ? 'Saved' : 'Not saved');
    if (!ok) return;
    if (nv === null) _priceRemovedToast(old, bid, pid, res.zero);
    if (_prm.slots.latest) _prm.slots.latest.at = 0;
    var info = _prmLatest();
    if (_prmOnDash()) { if (nv !== null) toast('Price saved', 2200, 'success'); prmDashPaint(); return; }
    _prmHeadRefresh(info);
  }
  function save() {
    _saveState('Saving…');
    var r = setPrice(bid, pid, nv === null ? '' : String(nv));
    if (r && typeof r.then === 'function') r.then(done); else done(r);
  }
  _priceGuard(bid, pid, old, nv, save, function () { show(); _saveState('Not saved'); if (el.focus) el.focus(); });          // over 25% and removals ask first: js/masters.js, the same rule in every price box
}
/* ── Dashboard card: the frequent prices, closed until clicked, then changed right there (same save as above) ── */
var PRM_DASH = 8, prmDashAll = false, prmDashShown = false, prmDashQ = '', prmDashOpenP = {};
function _prmOnDash() { return typeof PAGE === 'string' && PAGE === 'dash' && _prmAllowed(); }
function _prmDashRows(all) {
  var brands = _prmBrands(), out = [], q = all ? '' : prmDashQ;
  _prmProducts().forEach(function (p) {
    if (!p.price_volatile) return;
    var any = false;
    brands.forEach(function (b) { var k = SU.priceKey(b.id, p.id); if (_prmFreqBrand(p, b.id) && DB.prices[k] !== undefined) { out.push({ p: p, b: b, k: k }); any = true; } });
    if (!any) out.push({ p: p, b: null, k: null });            /* a ticked product with no price yet still shows, with a way to add one */
  });
  if (q) out = out.filter(function (r) { return (r.p.n + ' ' + (r.b ? r.b.n : '') + ' ' + (r.p.cat || '')).toLowerCase().indexOf(q) >= 0; });      /* the search box of the card */
  return out;
}
/* the rows come product by product: one box per product */
function _prmDashGroups(rows) {
  var out = [];
  rows.forEach(function (r) { var g = out[out.length - 1]; if (!g || g.p !== r.p) out.push(g = { p: r.p, rows: [] }); g.rows.push(r); });
  return (prmDashAll || prmDashQ) ? out : out.slice(0, PRM_DASH);
}
/* a chevron (not the long arrow of the 'down' icon) for the folds of the Dashboard card */
function _prmChev() { return '<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 8l5 5 5-5"/></svg>'; }
function _prmDashState(info, k) {
  if (!info.known) return '';
  if (info.today[k]) return '<span class="badge badge-success">Today</span>';
  var h = info.last[k];
  return '<span class="badge badge-warning" title="' + Safe.esc(h ? 'Last change ' + _prmWhen(h.changed_at) : 'Not changed today') + '">Not updated today</span>';
}
function _prmDashCount(info, rows) {
  var names = Object.create(null); rows.forEach(function (r) { names[r.p.id] = 1; });
  var p = Object.keys(names).length, text = p + (p === 1 ? ' product' : ' products');
  if (!info.known) return text;
  var n = rows.filter(function (r) { return r.k && !info.today[r.k]; }).length;
  return text + (n ? ' · ' + n + ' not updated today' : ' · all updated today');
}
function _prmDashBody() {
  var rows = _prmDashRows(), info = _prmLatest(), canEdit = typeof _userCan !== 'function' || _userCan('edit_masters');
  if (!rows.length) return '<div class="tx-m dfq-none">No product or brand matches "' + Safe.esc(prmDashQ) + '".</div>';
  var total = 0, seen = null; rows.forEach(function (r) { if (r.p !== seen) { total++; seen = r.p; } });
  var i = 0;
  return '<div class="tbl-scroll"><table class="o_list_table dfq-tbl"><thead><tr><th scope="col">Product</th><th scope="col">Brand</th><th scope="col" class="td-num">Price ₹</th><th scope="col">Status</th></tr></thead><tbody>' + _prmDashGroups(rows).map(function (g) {
    var unit = g.p.unit || 'Nos', pid = Safe.esc(g.p.id), n = g.rows.filter(function (r) { return r.b; }).length;
    var open = !!prmDashQ || !!prmDashOpenP[g.p.id];
    var head = '<tr class="dfq-prod"><td colspan="4"><button type="button" class="dfq-ptg" data-p="' + pid + '" aria-expanded="' + (open ? 'true' : 'false') + '" onclick="prmDashProd(this.dataset.p)">' +
      _prmChev() + '<b>' + Safe.esc(g.p.n) + '</b> <span class="tx-xs tx-m">/ ' + Safe.esc(unit) + '</span><span class="tx-xs tx-m dfq-nb">' + (n ? n + (n === 1 ? ' brand' : ' brands') : 'No price yet') + '</span></button></td></tr>';
    return head + g.rows.map(function (r) {
      var hid = open ? '' : ' hidden';
      if (!r.b) return '<tr class="dfq-r" data-pg="' + pid + '"' + hid + '><td></td><td class="tx-m">No price yet</td><td class="td-num">' + (canEdit ? '<button type="button" class="link-btn" data-p="' + Safe.esc(r.p.id) + '" onclick="prmProductOpen(this.dataset.p)">Add price</button>' : '') + '</td><td></td></tr>';
      return '<tr class="dfq-r" data-pg="' + pid + '"' + hid + '><td></td><td class="dfq-brand" title="' + Safe.esc(r.b.n) + '">' + Safe.esc(r.b.n) + '</td>' +
        '<td class="td-num"><input type="text" inputmode="decimal" class="prm-price dfq-price" value="' + Safe.esc(_priceBox(DB.prices[r.k])) + '" data-b="' + Safe.esc(r.b.id) + '" data-p="' + Safe.esc(r.p.id) + '"' + (canEdit ? '' : ' disabled') +
        ' aria-label="' + Safe.esc(r.b.n + ', ' + r.p.n + ', price per ' + unit) + '" onchange="prmPriceChange(this)"></td>' +
        '<td><span class="dfq-state" id="dfq-s-' + (i++) + '">' + _prmDashState(info, r.k) + '</span></td></tr>';
    }).join('');
  }).join('') + '</tbody></table></div>' +
    (total > PRM_DASH ? '<button type="button" class="link-btn dfq-more" onclick="prmDashToggle()">' + (prmDashAll ? 'Show fewer' : 'Show all ' + total + ' products') + '</button>' : '') +
    '<div class="dfq-foot"><button type="button" class="link-btn" onclick="prmDashOpen()">Open Product Manager</button></div>';
}
function prmDashHtml() {
  if (!_prmAllowed() || !(DB.products || []).length) return '';
  _prmCheckWho();
  var canEdit = typeof _userCan !== 'function' || _userCan('edit_masters'), rows = _prmDashRows(true);
  var open = '<button type="button" class="btn btn-secondary mh-auto" onclick="prmDashOpen()">Product Manager</button>';
  if (!rows.length) {
    if (!canEdit || !_srv()) return '';
    return '<div class="o_card o_card_flush mb4" id="dash-freq"><div class="card-hdr"><h2 class="card-hdr-title">Frequent prices</h2><span class="tx-xs tx-m">Tick "Frequent" on a product in Product Manager to see it here.</span>' + open + '</div></div>';
  }
  return '<div class="o_card o_card_flush mb4" id="dash-freq"><div class="card-hdr">' +
    '<h2 class="card-hdr-title"><button type="button" class="dfq-fold" id="dfq-fold" aria-expanded="' + (prmDashShown ? 'true' : 'false') + '" aria-controls="dfq-body" onclick="prmDashFold()">' + _prmChev() + 'Frequent prices</button></h2>' +
    '<span class="tx-xs tx-m" id="dfq-count">' + _prmDashCount(_prmLatest(), _prmDashRows()) + '</span><input type="search" id="dfq-q" class="dfq-q" style="position:relative;z-index:1" placeholder="Find product or brand" aria-label="Find a product or brand in the frequent prices" value="' + Safe.esc(prmDashQ) + '" autocomplete="off" oninput="prmDashSearch(this.value)"><button type="button" class="btn btn-secondary mh-auto" id="dfq-show" aria-controls="dfq-body" aria-expanded="' + (prmDashShown ? 'true' : 'false') + '" onclick="prmDashFold()">' + (prmDashShown ? 'Hide prices' : 'Show prices') + '</button></div>' +
    '<div id="dfq-body">' + (prmDashShown ? _prmDashBody() : '') + '</div></div>';
}
/* only the card is redrawn: the page stays where the user scrolled it */
function _prmDashDraw() {
  var body = document.getElementById('dfq-body'), b = document.getElementById('dfq-fold'), sb = document.getElementById('dfq-show');
  if (b) b.setAttribute('aria-expanded', prmDashShown ? 'true' : 'false');
  if (sb) { sb.setAttribute('aria-expanded', prmDashShown ? 'true' : 'false'); sb.textContent = prmDashShown ? 'Hide prices' : 'Show prices'; }
  if (body) body.innerHTML = Safe.raw(prmDashShown ? _prmDashBody() : '');
}
function prmDashSearch(v) {
  prmDashQ = String(v || '').trim().toLowerCase();
  if (prmDashQ) prmDashShown = true;
  var c = document.getElementById('dfq-count'); if (c) c.textContent = _prmDashCount(_prmLatest(), _prmDashRows(true));          /* the count is of all frequent products, not of what the search shows */
  _prmDashDraw();
}
/* a product row opens or closes its own brand rows; nothing is redrawn, so a typed price is never lost */
function prmDashProd(id) {
  var open = !prmDashOpenP[id]; prmDashOpenP[id] = open;
  var rows = document.querySelectorAll('#dfq-body tr[data-pg]');
  for (var i = 0; i < rows.length; i++) if (rows[i].getAttribute('data-pg') === String(id)) rows[i].hidden = !open;
  var bs = document.querySelectorAll('#dfq-body .dfq-ptg');
  for (var j = 0; j < bs.length; j++) if (bs[j].getAttribute('data-p') === String(id)) bs[j].setAttribute('aria-expanded', open ? 'true' : 'false');
}
function prmDashFold() { prmDashShown = !prmDashShown; _prmDashDraw(); }
function prmDashToggle() { prmDashAll = !prmDashAll; _prmDashDraw(); }
/* only the marks and the count change: a box that is being typed in is never redrawn */
function prmDashPaint() {
  if (!_prmOnDash() || !document.getElementById('dash-freq')) return;
  var rows = _prmDashRows(); if (!rows.length) return;
  var info = _prmLatest(), c = document.getElementById('dfq-count');
  if (c) c.textContent = _prmDashCount(info, rows);
  var i = 0;
  _prmDashGroups(rows).forEach(function (g) {
    g.rows.forEach(function (r) { if (!r.b) return; var el = document.getElementById('dfq-s-' + (i++)); if (el) el.innerHTML = Safe.raw(_prmDashState(info, r.k)); });
  });
}
function prmDashOpen() { if (typeof plSetTab === 'function') plSetTab('list'); }
/* ── one product: prices of every brand, price line and log (opened from Product Manager) ── */
var prmProdId = '', prmProdBrand = '';
function prmProductOpen(pid) {
  var p = gPr(pid); if (!p || !_prmAllowed()) return;
  _prmCheckWho(); delete _prm.slots.prod;
  _prmLoadLists();
  prmProdId = p.id; prmProdBrand = '';
  var canEdit = typeof _userCan !== 'function' || _userCan('edit_masters');
  openDlg(p.n, '<div id="prm-prod">' + _prmProdHtml() + '</div>', null,
    canEdit ? { extra: '<button type="button" class="btn btn-secondary" data-p="' + Safe.esc(p.id) + '" onclick="prmEditProduct(this.dataset.p)">Edit product</button>' } : {});
  setMoSize('lg');
  setTimeout(prmProductDraw, 80);
}
function _prmTile(label, value) { return '<div class="pd-tile"><div class="tx-xs tx-m">' + label + '</div><div class="pd-val">' + value + '</div></div>'; }
function _prmProdHtml() {
  var p = gPr(prmProdId); if (!p) return '';
  var priced = _prmBrands().filter(function (b) { return DB.prices[SU.priceKey(b.id, p.id)] !== undefined; })
    .map(function (b) { return { b: b, v: +DB.prices[SU.priceKey(b.id, p.id)] }; }).sort(function (a, b) { return a.v - b.v; });
  var s = _srv() ? _prmSlot('prod', { product_id: p.id, limit: PRM_MAX }) : { st: 'local' }, wait = _prmWait(s), hist = wait ? [] : s.rows;
  var vals = priced.map(function (r) { return r.v; }), lo = vals.length ? vals[0] : null, hi = vals.length ? vals[vals.length - 1] : null;
  var avg = vals.length ? Math.round(vals.reduce(function (n, v) { return n + v; }, 0) / vals.length * 100) / 100 : null;
  var boxes = (DB.boms || []).filter(function (t) { return (t.items || []).some(function (i) { return _same(i.pid, p.id); }); }).length;
  var fixed = _prmFixed();
  function ofBrand(bid) { return hist.filter(function (h) { return _same(h.brand_id, bid); }); }
  var out = '<div class="tx-sm tx-m mb3">' + Safe.esc([_catOf(p), p.spec, p.size, 'per ' + (p.unit || 'Nos')].filter(Boolean).join(' · ')) + '</div>' +
    '<div class="pd-tiles">' + _prmTile('Lowest', Safe.esc(_prmMoney(lo))) + _prmTile('Average', Safe.esc(_prmMoney(avg))) + _prmTile('Highest', Safe.esc(_prmMoney(hi))) +
      _prmTile('Brands priced', Safe.num(priced.length, 0)) + _prmTile('Price changes', wait ? '—' : Safe.num(hist.length, 0) + (s.more ? '+' : '')) + _prmTile('In box templates', Safe.num(boxes, 0)) + '</div>';
  out += '<h3 class="prm-h">Brand prices</h3>' + (!priced.length ? _prmEmpty('No price yet') :
    _prmTable('prm-t prm-pdb', [['Brand'], ['Price', 1], ['Above lowest', 1], ['Since first record', 1], ['Last change', 1]], priced.map(function (r) {
      var h = ofBrand(r.b.id), first = h.length ? h[h.length - 1] : null, start = first ? (_prmNum(first.old_cost) === null ? first.new_cost : first.old_cost) : null;
      var why = fixed[SU.priceKey(r.b.id, p.id)];
      var mark = why ? ' <button type="button" class="badge badge-info prm-fixed" data-b="' + Safe.esc(r.b.id) + '" data-p="' + Safe.esc(p.id) + '" title="' + Safe.esc('A fixed price overrides this one in: ' + why.join('; ')) + '" aria-label="' + Safe.esc('Where ' + r.b.n + ' ' + p.n + ' has a fixed price') + '" onclick="prmFixedOpen(this.dataset.b, this.dataset.p)">fixed</button>' : '';
      return '<tr><td class="prm-name">' + Safe.esc(r.b.n) + mark + '</td><td class="td-c" data-l="Price">' + Safe.esc(_prmMoney(r.v)) + '</td>' +
        '<td class="td-c" data-l="Above lowest">' + (r.v === lo ? '<span class="badge badge-success">Lowest</span>' : lo ? '+' + Safe.esc(((r.v - lo) / lo * 100).toFixed(1)) + '%' : '—') + '</td>' +
        '<td class="td-c" data-l="Since first record">' + (first ? _prmPct(start, r.v) : '—') + '</td>' +
        '<td class="td-c" data-l="Last change">' + _prmLastCell(h[0]) + '</td></tr>';
    }).join('')));
  if (wait) return out + '<h3 class="prm-h">Price history</h3>' + wait;
  if (!hist.length) return out + '<h3 class="prm-h">Price history</h3>' + _prmEmpty('No price changes recorded yet');
  var withHist = _prmBrands().filter(function (b) { return ofBrand(b.id).length; });
  if (!withHist.some(function (b) { return _same(b.id, prmProdBrand); })) { var newest = withHist.filter(function (b) { return _same(b.id, hist[0].brand_id); })[0] || withHist[0]; prmProdBrand = newest ? newest.id : ''; }
  if (prmProdBrand) out += '<div class="pd-line"><h3 class="prm-h">Price line</h3><select aria-label="Brand of the price line" onchange="prmProductBrand(this.value)">' +
    withHist.map(function (b) { return '<option value="' + Safe.esc(b.id) + '"' + (_same(b.id, prmProdBrand) ? ' selected' : '') + '>' + Safe.esc(b.n) + '</option>'; }).join('') + '</select></div>' +
    '<div class="o_card prm-chart"><canvas id="cv-pd" width="560" height="200" role="img" aria-label="Price line, the same numbers are in the log below"></canvas></div>';
  return out + '<h3 class="prm-h">Log</h3>' + _prmTable('prm-t prm-pdl', [['Date and time', 1], ['Brand'], ['From', 1], ['To', 1], ['Change', 1], ['User', 1]], hist.slice(0, PRM_PAGE).map(function (h) {
    return '<tr><td class="td-c prm-when" data-l="Date">' + Safe.esc(_prmWhen(h.changed_at)) + '</td><td data-l="Brand">' + Safe.esc(h.brand_name) + '</td>' +
      '<td class="td-c" data-l="From">' + Safe.esc(_prmMoney(h.old_cost)) + '</td><td class="td-c" data-l="To">' + Safe.esc(_prmMoney(h.new_cost)) + '</td>' +
      '<td class="td-c" data-l="Change">' + _prmPct(h.old_cost, h.new_cost) + '</td><td class="td-c" data-l="User">' + _prmByCell(h) + '</td></tr>';
  }).join('')) + (hist.length > PRM_PAGE ? '<div class="tx-xs tx-m">The newest ' + PRM_PAGE + ' changes are listed. Product Manager &gt; Price changes has the older ones.</div>' : '');
}
function prmProductDraw() {
  var cv = document.getElementById('cv-pd'), s = _prm.slots.prod;
  if (!cv || !cv.getContext || !s || !s.rows || typeof _chartPrep !== 'function') return;
  _prmDrawPoints(cv, s.rows.filter(function (h) { return _same(h.brand_id, prmProdBrand) && _prmNum(h.new_cost) !== null; }).reverse()
    .map(function (h) { return { at: String(h.changed_on).slice(0, 10), after: _prmNum(h.new_cost) }; }), false);
}
function prmProductPaint() {
  var el = document.getElementById('prm-prod'), mo = document.getElementById('mo');
  if (!el || !mo || !mo.classList || !mo.classList.contains('on')) return;
  el.innerHTML = Safe.raw(_prmProdHtml());
  prmProductDraw();
}
function prmProductBrand(v) { prmProdBrand = v; prmProductPaint(); }
/* the frequent mark is a field of the product, saved on the server */
/* everything about the product (name, category, spec, unit, price per brand) in one window over this page */
function prmEditProduct(pid) { openAddProductMo(pid); }
/* "fixed": the places that use their own price instead of the one on this screen, with a way to change that */
function _prmFixedPlaces(bid, pid) {
  var out = { boxes: [], lists: [] }, k = SU.priceKey(bid, pid);
  (DB.boms || []).forEach(function (t) {
    var it = (t.items || []).filter(function (i) { return _same(i.bid, bid) && _same(i.pid, pid) && i.fixedRate === true && +i.rate > 0; })[0];
    if (it) out.boxes.push({ id: t.id, name: t.n, rate: +it.rate });
  });
  _prmCustLists().forEach(function (pl) { if (pl.prices && pl.prices[k] !== undefined) out.lists.push({ id: pl.id, name: pl.name, rate: +pl.prices[k] }); });
  return out;
}
function prmFixedOpen(bid, pid) {
  var p = gPr(pid), b = gB(bid); if (!p || !b) return;
  var at = _prmFixedPlaces(bid, pid), here = DB.prices[SU.priceKey(bid, pid)], canEdit = typeof _userCan !== 'function' || _userCan('edit_masters');
  function row(name, kind, rate, btn) { return '<tr><td>' + Safe.esc(name) + '<div class="prm-sub">' + Safe.esc(kind) + '</div></td><td class="td-r">₹' + Safe.esc(_numIN(rate)) + '</td><td class="td-r">' + btn + '</td></tr>'; }
  var rows = at.boxes.map(function (x) {
    return row(x.name, 'Box template', x.rate, canEdit ? '<button type="button" class="btn btn-secondary btn-sm" data-t="' + Safe.esc(x.id) + '" data-b="' + Safe.esc(bid) + '" data-p="' + Safe.esc(pid) + '" onclick="prmUnfix(this.dataset.t, this.dataset.b, this.dataset.p)">Use price from here</button>' : '');
  }).join('') + at.lists.map(function (x) {
    return row(x.name, 'Customer price list', x.rate, '<button type="button" class="btn btn-secondary btn-sm" data-l="' + Safe.esc(x.id) + '" onclick="prmOpenList(this.dataset.l)">Open list</button>');
  }).join('');
  openDlg('Fixed price: ' + p.n + ' (' + b.n + ')',
    '<p class="tx-sm mb2">Price on this screen: <b>' + (here === undefined ? 'not entered' : '₹' + Safe.esc(_numIN(here))) + '</b>. The places below use their own price instead.</p>' +
    (rows ? '<table class="o_list_table prm-fix-t"><thead><tr><th scope="col">Where</th><th scope="col" class="td-r">Its price</th><th scope="col"><span class="visually-hidden">Action</span></th></tr></thead><tbody>' + rows + '</tbody></table>'
          : '<p class="tx-sm tx-m">Nothing uses a fixed price now.</p>'),
    null, { width: '560px' });
}
/* the box template goes back to the price of this screen (its old figure stays only as a fallback when there is no price) */
function prmUnfix(tid, bid, pid) { if (!_need('edit_masters')) return;
  var t = (DB.boms || []).filter(function (x) { return _same(x.id, tid); })[0]; if (!t) return;
  var items = (t.items || []).map(function (i) { return _same(i.bid, bid) && _same(i.pid, pid) && i.fixedRate === true ? Object.assign({}, i, { fixedRate: false }) : i; });
  function done() { closeMo(); toast(t.n + ' now uses the price from Product Manager'); go('pricelist'); }
  if (_srv()) return MastersSrv.saveTemplate(t, { n: t.n, cat: t.cat, specs: t.specs, tags: t.tags, items: items }).then(function (ok) { if (ok) done(); return ok; });
  var old = t.items;
  if (commit(function () { t.items = items; }, function () { t.items = old; }, 'the template')) done();
}
function prmOpenList(id) { closeMo(); openPricelistTpl(id); }
function prmFreqSet(el) { if (!_need('edit_masters')) { el.checked = !el.checked; return false; }
  var p = gPr(el.dataset.p), want = !!el.checked;
  if (!p) { el.checked = !want; return false; }
  if (want && _prmPricedBrands(p).length > 1) { el.checked = false; if (el.focus) el.focus(); prmFreqPick(p.id); return false; }          /* which brands change price often? (nothing is saved until the window is saved) */
  return _prmFreqWrite(p, el, want, []);
}
/* the brands that have a price for this product */
function _prmPricedBrands(p) { return aB().filter(function (b) { return DB.prices[SU.priceKey(b.id, p.id)] !== undefined; }); }
function prmFreqPick(pid) { if (!_need('edit_masters')) return;
  var p = gPr(pid); if (!p) return;
  var cur = p.vbrands || [];
  openDlg('Frequent price: ' + p.n,
    '<div class="mo-section"><div class="tx-xs tx-m mb2">Tick the brands whose price changes often. Only these show on the Dashboard. Nothing ticked = every brand.</div><div class="flex col g2" id="fqb-list">' +
    _prmPricedBrands(p).map(function (b) { return '<label class="lh-chk"><input type="checkbox" class="form-check-input fqb" data-b="' + Safe.esc(b.id) + '"' + (cur.some(function (x) { return _same(x, b.id); }) ? ' checked' : '') + '> ' + Safe.esc(b.n) + '</label>'; }).join('') + '</div></div>',
    function okFreq() { prmFreqPickSave(pid); }, { width: '420px', tall: false });
}
function prmFreqPickSave(pid) {
  var p = gPr(pid); if (!p) return;
  var ids = [], all = _prmPricedBrands(p).length;
  document.querySelectorAll('#fqb-list .fqb').forEach(function (c) { if (c.checked) ids.push(c.getAttribute('data-b')); });
  if (ids.length === all) ids = [];                                       /* every brand ticked = every brand */
  _prmFreqWrite(p, null, true, ids, function () { closeMo(); });
}
function _prmFreqWrite(p, el, want, ids, done) {
  if (!_srv()) { var was = p.price_volatile, wasB = p.vbrands; if (!commit(function () { p.price_volatile = want; p.vbrands = want ? ids.slice() : []; }, function () { p.price_volatile = was; p.vbrands = wasB; }, 'the product')) { if (el) el.checked = !want; return false; } if (done) done(); _prmFreqRepaint(p.id); toast(want ? 'Frequent price on for ' + p.n : 'Frequent price off for ' + p.n); return true; }
  _saveState('Saving…');
  return Store.guard('price-volatile-' + p.id, function () {
    return Store.save('products', { id: p.id, _v: p._v, price_volatile: want, volatile_brand_ids: want ? ids.map(Number) : [] }, { quiet: true }).then(function (row) { MastersSrv.map.productFrom(row, p); return true; });
  }).then(function () { _saveState('Saved'); if (done) done(); _prmFreqRepaint(p.id); toast(want ? 'Frequent price on for ' + p.n : 'Frequent price off for ' + p.n); return true; }, function (e) {
    if (el) el.checked = !want; _saveState('Not saved'); MastersSrv.fail(e); return false;
  });
}
function _prmFreqRepaint(pid) {
  if (typeof prmPaint === 'function') prmPaint(); if (typeof prmDashPaint === 'function') prmDashPaint(); if (typeof PAGE === 'string' && PAGE === 'pricelist' && typeof plRefresh === 'function') plRefresh();   /* only the list is drawn again: no full page redraw, the page does not jump */
  /* the page was drawn again and the tick box that was used is gone: the keyboard goes back to the new one of the same product */
  if (pid != null) setTimeout(function () {
    try {
      var a = document.activeElement; if (a && a !== document.body && a.id !== 'cnt' && document.body.contains(a)) return;
      var l = document.querySelectorAll('input.prm-freq');
      for (var i = 0; i < l.length; i++) if (l[i].getAttribute('data-p') === String(pid)) { if (l[i].getClientRects().length && l[i].focus) l[i].focus(); return; }
    } catch (e) { /* focus is a convenience */ }
  }, 0);
}
