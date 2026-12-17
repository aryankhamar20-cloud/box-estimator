'use strict';
/* ═══════════════════════════════════════════════════════════════════
   price list.js - Standard Price List page, saved price lists, customer
   price list export, price list print.

   One function, visibleProducts(), decides which rows are on screen.
   Select-all, bulk actions, CSV export and print all use it, so nothing
   ever acts on rows the user cannot see.
═══════════════════════════════════════════════════════════════════ */
var PL_PAGE = 200, _plLimit = PL_PAGE;      // rows shown at once (list and pivot): 2,000 products must not mean 60,000 inputs
var _plFilter = '', _plCat = '', _plBrand = '', _plView = 'list', _plSel = new Set(), _plPriceMin = '', _plPriceMax = '', _plSortCol = 'n', _plSortDir = 1, _plShowArch = false, _plWarn = '', _plFed = false, _plStatus = '';          /* _plStatus: '' = All, 'on' = Active, 'off' = Hidden (nothing disappears unless it is chosen) */

/* A-B06: "Cheapest: Brand" under the average of a product (two or more brands with different prices). Text only, no cost. */
function _plCheapLine(pid) {
  var ch = SU.cheapestBrands(DB.prices, aB().map(function (b) { return b.id; }), pid);
  if (!ch) return '';
  var names = ch.order.map(function (id) { var b = gB(id); return b ? b.n : ''; }).filter(Boolean);
  return '<div class="tx-xs pl-cheap" title="' + Safe.attr('Cheapest: ' + names.join(', ') + ', ₹' + fmtm(ch.min) + ' (₹' + fmtm(ch.gap) + ' below the next)') + '">Low: <b>' + Safe.esc(names.join(', ')) + '</b></div>';   /* one short line; the rest on hover (the price is in Min) */
}
/* A-B06: the lowest price of a row in Pivot and Matrix gets the class pl-cheapest (green box); called again after a price in the row is saved */
function plMarkRow(tr) {
  if (!tr || !tr.querySelectorAll) return;
  var cells = tr.querySelectorAll('td.pl-pc, td.pm-cell'), ids = [], pid = '', i;
  for (i = 0; i < cells.length; i++) { var inp = cells[i].querySelector('input[data-b]'); if (inp) { ids.push(inp.dataset.b); pid = inp.dataset.p; } }
  if (!ids.length) return;
  var ch = SU.cheapestBrands(DB.prices, ids, pid), tag = ' - cheapest brand';
  for (i = 0; i < cells.length; i++) {
    var inp2 = cells[i].querySelector('input[data-b]'); if (!inp2) continue;
    var low = !!(ch && ch.bids[String(inp2.dataset.b)]);
    if (cells[i].classList) { if (low) cells[i].classList.add('pl-cheapest'); else cells[i].classList.remove('pl-cheapest'); }
    var t = String(inp2.title || '').split(tag).join('');
    inp2.title = low ? t + tag : t;
  }
}
function _plBrandOk() {
  if (_plBrand && !DB.brands.some(function (b) { return _same(b.id, _plBrand); })) _plBrand = '';
  return _plBrand;
}
function _plStats(pid, brandId) {
  var vals = [];
  if (brandId) { var v = DB.prices[SU.priceKey(brandId, pid)]; if (v !== undefined && v > 0) vals.push(v); }
  else aB().forEach(function (b) { var x = DB.prices[SU.priceKey(b.id, pid)]; if (x !== undefined && x > 0) vals.push(x); });
  if (!vals.length) return null;
  var sum = vals.reduce(function (a, b) { return a + b; }, 0);
  return { min: Math.min.apply(null, vals), max: Math.max.apply(null, vals), avg: Math.round(sum / vals.length * 100) / 100, cnt: vals.length };
}
function visibleProducts() {
  var q = _q(_plFilter), brand = _plBrandOk();
  var pmin = SU.parsePrice(_plPriceMin), pmax = SU.parsePrice(_plPriceMax);
  if (pmin !== null && isNaN(pmin)) pmin = null;
  if (pmax !== null && isNaN(pmax)) pmax = null;
  var list = DB.products.filter(function (p) {
    if (q && _q(p.n + ' ' + p.spec + ' ' + p.size + ' ' + p.cat + ' ' + productNo(p) + ' ' + _partCodes(p)).indexOf(q) < 0) return false;
    if (_plCat && !_fhas(_plCat, _catOf(p))) return false;
    if (_plStatus === 'on' && p.on === 0) return false;
    if (_plStatus === 'off' && p.on !== 0) return false;
    if (_plWarn === 'unpriced' && _plStats(p.id, brand)) return false;
    if (_plWarn === 'priced' && !_plStats(p.id, brand)) return false;
    if (_plWarn === 'stale' && !_plStale(p)) return false;
    if (pmin !== null || pmax !== null) {
      var st = _plStats(p.id, brand);
      if (!st) return false;
      if (pmin !== null && st.avg < pmin) return false;
      if (pmax !== null && st.avg > pmax) return false;
    }
    return true;
  });
  var col = _plSortCol, dir = _plSortDir, memo = Object.create(null);
  function key(p) {
    if (col === 'price' || col === 'min' || col === 'max') {
      var st = memo[p.id] || (memo[p.id] = _plStats(p.id, brand));
      return st ? (col === 'price' ? st.avg : st[col]) : -1;
    }
    return _q(p[col] != null ? p[col] : p.n);
  }
  list.sort(function (a, b) { var x = key(a), y = key(b); return dir * (x < y ? -1 : x > y ? 1 : _q(a.n) < _q(b.n) ? -1 : 1); });
  return list;
}
function _plSelectedVisible() { return visibleProducts().filter(function (p) { return _plSel.has(p.id); }); }

/* Product Manager holds the Price Manager as its second section (admin and manager only: it shows cost) */
var _plPrm = false;
function _plCanPrm() { return typeof rPriceManager === 'function' && (typeof _userCan !== 'function' || _userCan('view_cost')); }
function _plPrmOn() { return _plPrm && _plCanPrm(); }
function _plTabsHtml() {
  if (!_plPrmOn()) return '';
  return '<button type="button" id="pl-tab-list" class="btn btn-secondary" data-t="list" onclick="plSetTab(this.dataset.t)">Back to Product Manager</button>';
}
function plSetTab(t) {
  _plPrm = t === 'manage';
  if (_plPrm && typeof prmView === 'string' && prmView !== 'an') prmView = 'log';
  if (_plPrm && typeof prmForget === 'function') prmForget();      // the price history is read again on each visit
  go('pricelist');
}
function rPricelist() {
  if (_plPrmOn()) return '<div class="fin pl-page">' + rPriceManager() + lhTools('<span id="px-save" role="status" class="tx-xs tx-m"></span>' + _plTabsHtml()) + '</div>';
  setTimeout(plRefresh, 0);
  var ab = aB(), brand = _plBrandOk(), cats = _catsAll();
  var brandList = ab.slice(); var cur = brand ? gB(brand) : null; if (cur && brandList.indexOf(cur) < 0) brandList.push(cur);
  return '<div class="fin pl-page"><a class="skip-link" href="#pl-body" onclick="plSkipToTable(event)">Skip to table</a>' +
    '<div id="pl-tpls"></div>' +
    lhTools('<input id="pl-search" class="lh-search" aria-label="Search products" placeholder="Search products…" value="' + Safe.esc(_plFilter) + '" oninput="plFilterInput(\'q\',this.value)" autocomplete="off">' +
      lhFilter(_plFilterCount(),
        '<label class="lh-f">Category<select data-multi data-sel="' + Safe.attr(_plCat) + '" aria-label="Category" onchange="plFilterSet(\'cat\',this.value)"><option value="">All categories</option>' + cats.map(function (c) { return '<option' + (_fhas(_plCat, c) ? ' selected' : '') + '>' + Safe.esc(c) + '</option>'; }).join('') + '</select></label>' +
        '<label class="lh-f">Status<select aria-label="Status" onchange="plFilterSet(\'status\',this.value)"><option value="">All</option><option value="on"' + (_plStatus === 'on' ? ' selected' : '') + '>Active</option><option value="off"' + (_plStatus === 'off' ? ' selected' : '') + '>Hidden</option></select></label>' +
        '<label class="lh-f">Brand<select aria-label="Brand" onchange="plFilterSet(\'brand\',this.value)" title="Pick a brand to edit its prices inline"><option value="">All brands</option>' + brandList.map(function (b) { return '<option value="' + Safe.esc(b.id) + '"' + (_same(brand, b.id) ? ' selected' : '') + '>' + Safe.esc(b.n) + '</option>'; }).join('') + '</select></label>' +
        '<div class="lh-f">₹ price range<div class="lh-range"><input id="pl-min" aria-label="Minimum price" placeholder="Min" value="' + Safe.esc(_plPriceMin) + '" inputmode="decimal" oninput="plFilterInput(\'min\',this.value)" autocomplete="off">' +
        '<input id="pl-max" aria-label="Maximum price" placeholder="Max" value="' + Safe.esc(_plPriceMax) + '" inputmode="decimal" oninput="plFilterInput(\'max\',this.value)" autocomplete="off"></div></div>' +
        '<label class="lh-f only-phone">Sort by<select aria-label="Sort by" onchange="plSortSel(this.value)">' + [['n|1', 'Product A-Z'], ['n|-1', 'Product Z-A'], ['cat|1', 'Category'], ['price|-1', 'Price high to low'], ['price|1', 'Price low to high']].map(function (o) {
          var p = o[0].split('|'); return '<option value="' + Safe.attr(o[0]) + '"' + (_plSortCol === p[0] && _plSortDir === +p[1] ? ' selected' : '') + '>' + Safe.esc(o[1]) + '</option>'; }).join('') + '</select></label>',
        'plClearFilters()') +
      '<span class="ml-quick" id="pl-kpis"></span>' +
      '<span id="pl-warn">' + _plWarnHtml() + '</span>' +
      _plViewSeg(_plView) +
      '<span id="px-save" role="status" class="tx-xs tx-m"></span>' + _plTabsHtml()) +
    '<div id="pl-body"></div></div>';
}
/* List | Pivot | Matrix: the Price Matrix is a view of Product Manager, it has no menu entry of its own */
function _plViewSeg(on) {
  var views = [['list', 'List'], ['pivot', 'Pivot']];
  if (typeof _pageAllowed !== 'function' || _pageAllowed('price')) views.push(['matrix', 'Matrix']);
  return '<div class="appl-seg pl-seg" role="group" aria-label="View">' + views.map(function (v) {
    return '<button type="button" class="appl-seg-btn' + (on === v[0] ? ' on' : '') + '" aria-pressed="' + (on === v[0] ? 'true' : 'false') + '" data-v="' + v[0] + '" onclick="plSetView(this.dataset.v)">' + v[1] + '</button>';
  }).join('') + '</div>';
}
function _plFilterCount() { return (_plCat ? 1 : 0) + (_plBrand ? 1 : 0) + (String(_plPriceMin).trim() || String(_plPriceMax).trim() ? 1 : 0) + (_plWarn ? 1 : 0) + (_plStatus ? 1 : 0); }
function _plWarnHtml() {
  var list = [];                        // products with no price are the "Unpriced" quick filter
  if (_plCanPrm() && _srv() && typeof _prmAlertCount === 'function') list.push({ label: 'Frequent prices not updated today', n: _prmAlertCount(_prmLatest()), on: _plWarn === 'stale', code: 'plToggleStale()' });
  return lhWarn(list);
}
function _plStale(p) {
  if (!p.price_volatile || !_srv()) return false;
  var info = _prmLatest(); if (!info.known) return false;
  return aB().some(function (b) { var k = SU.priceKey(b.id, p.id); return _prmFreqBrand(p, b.id) && DB.prices[k] !== undefined && !info.today[k]; });
}
function plToggleStale() { _plWarn = _plWarn === 'stale' ? '' : 'stale'; _plLimit = PL_PAGE; plRefresh(); }
function plToggleWarn() { _plWarn = _plWarn === 'unpriced' ? '' : 'unpriced'; _plLimit = PL_PAGE; plRefresh(); }
/* the counts in the search line: a quick filter each (pressing the active one again shows every product) */
function plQuick(v) { _plWarn = _plWarn === v ? '' : v; _plLimit = PL_PAGE; plRefresh(); }
/* [{label, n, code, on, bad, popup}] as one segmented control; code is a literal written in this app */
function lhQuick(label, items) {
  return '<span class="appl-seg" role="group" aria-label="' + Safe.attr(label) + '">' + items.map(function (i) {
    return '<button type="button" class="appl-seg-btn' + (i.on ? ' on' : '') + '" ' + (i.popup ? 'aria-haspopup="dialog"' : 'aria-pressed="' + (i.on ? 'true' : 'false') + '"') + ' onclick="' + i.code + '">' +
      Safe.esc(i.label) + ' <b class="ml-n' + (i.bad ? ' ml-bad' : '') + '">' + Safe.num(i.n, 0) + '</b></button>';
  }).join('') + '</span>';
}
/* the Filter count, the warning count and the Quick actions count follow the data */
function _plHeadRefresh() {
  if (typeof _lhFilterState === 'function') _lhFilterState(_plFilterCount());
  var w = document.getElementById('pl-warn'); if (w) w.innerHTML = Safe.raw(_plWarnHtml());
  if (typeof _lhOpen !== 'undefined' && _lhOpen && typeof _lhSync === 'function') _lhSync();
  if (typeof _qaRefresh === 'function') _qaRefresh();
}
/* fill the dynamic parts after the static page is in the DOM */
function plRefresh() {
  var body = document.getElementById('pl-body');
  if (!body) return;
  var brand = _plBrandOk(), list = visibleProducts(), ab = aB();
  var priced = DB.products.filter(function (p) { return _plStats(p.id, brand); }).length;
  _plKpisRefresh(priced);
  var tp = document.getElementById('pl-tpls');
  if (tp) tp.innerHTML = !DB.pricelists.length ? '' : '<div class="pl-saved"><span class="tx-xs fw7 tx-m">Saved price lists:</span>' +
    (DB.pricelists.length ? DB.pricelists.filter(function (pl) { return _plShowArch || pl.status !== 'archived'; }).map(function (pl) { return '<button class="btn btn-secondary" style="white-space:normal;text-align:left;height:auto" title="' + Safe.attr(pl.name) + '" data-id="' + Safe.esc(pl.id) + '" onclick="openPricelistTpl(this.dataset.id)">' + Safe.esc(pl.name) + '</button>'; }).join('') : '<span class="tx-xs tx-m">None saved yet</span>') +
    (DB.pricelists.some(function (pl) { return pl.status === 'archived'; }) ? '<button type="button" class="btn btn-secondary" onclick="plToggleArch()">' + (_plShowArch ? 'Hide archived' : 'Show archived (' + Safe.num(DB.pricelists.filter(function (pl) { return pl.status === 'archived'; }).length) + ')') + '</button>' : '') +
    '</div>';
  _plHeadRefresh();
  body.innerHTML = (_plView === 'list' && typeof bulkHost === 'function' ? bulkHost('pl') : '') + '<div class="o_card o_card_flush" style="overflow:hidden">' +
    (_plView === 'pivot' ? '<div class="pl-head"><label class="pl-fed"><input type="checkbox"' + (_plFed ? ' checked' : '') + ' onchange="plFed(this.checked)"> Only filled prices</label></div>' : '') +
    '<div class="rt-wrap">' + (_plView === 'list' ? _plListHtml(list, brand) : _plPivotHtml(list, brand)) +
    (list.length ? '' : '<div class="empty"><div class="empty-title">' + (DB.products.length ? 'No products match' : 'No products yet') + '</div>' + (DB.products.length ? '<div class="empty-sub">Try a different search, or clear the filters.</div><button type="button" class="btn btn-secondary mt2" onclick="plClearFilters()">Clear filters</button>' : (typeof _userCan !== 'function' || _userCan('edit_masters') ? '<div class="empty-sub">Add the first product with its prices.</div><button type="button" class="btn btn-secondary mt2" onclick="openPriceLines()">' + _ico('plus') + 'Add product</button>' : '')) + '</div>') + '</div></div>' +
    '<div class="tx-xs tx-m" style="padding:8px 0;text-align:right">' + (list.length < DB.products.length ? list.length + ' of ' + DB.products.length + ' products · ' : '') +
    '<span class="pl-title">' + Safe.esc(CO.name || 'Price list') + ' - Standard Price List' + (brand ? ' · ' + Safe.esc((gB(brand) || {}).n || '') : '') + (_plCat ? ' · ' + Safe.esc(_fl(_plCat).join(', ')) : '') + '</span> · ' +
    Safe.esc(fmtDate(today())) + ' · all prices ₹ per unit, ex-GST</div>';
  if (typeof bulkSync === 'function') bulkSync('pl');
}
function plToggleArch() { _plShowArch = !_plShowArch; plRefresh(); }
/* customer pricelist dialog: the chosen customer's own list becomes the base, otherwise the base the dialog opened with */
function cplCustChange(v) {
  var man = document.getElementById('cpl-manual'); if (man && man.style) man.style.display = v === '__new__' ? '' : 'none';
  var base = document.getElementById('cpl-pl'); if (!base) return;
  var own = DB.pricelists.find(function (pl) { return pl.status !== 'archived' && pl.assignedTo != null && _same(pl.assignedTo, v); });
  base.value = own ? String(own.id) : ((base.getAttribute && base.getAttribute('data-def')) || '');
}
function _plKpisRefresh(priced) {
  var kp = document.getElementById('pl-kpis'), all = DB.products.length;
  if (kp) kp.innerHTML = Safe.raw(lhQuick('Quick filters', [
    { label: 'All', n: all, on: !_plWarn, code: "plQuick('')" },
    { label: 'Priced', n: priced, on: _plWarn === 'priced', code: "plQuick('priced')" },
    { label: 'Unpriced', n: all - priced, on: _plWarn === 'unpriced', bad: all - priced > 0, code: "plQuick('unpriced')" },
    { label: 'Brands', n: aB().length, popup: true, code: 'drillBrands()' }]));
}
/* "3 brands" is clickable: it lists those brands and their prices */
function _plCoverHtml(st, brand, pid) {
  var open = (st && !brand && pid != null && typeof _opens === 'function') ? _opens('drillProductPrices', pid) + ' title="Show these brands and prices"' : '';
  return st ? '<span class="badge badge-primary"' + Safe.raw(open) + '>' + Safe.num(st.cnt) + (brand ? '' : st.cnt === 1 ? ' brand' : ' brands') + '</span>' : '<span class="badge badge-danger">No price</span>';
}
/* after one inline price save: the KPI tiles, the warning count and this row's figures follow, without redrawing the table (the focus stays) */
function _plAfterPrice(el) {
  var brand = _plBrandOk(), priced = DB.products.filter(function (p) { return _plStats(p.id, brand); }).length;
  _plKpisRefresh(priced);
  _plHeadRefresh();
  var tr = el.closest ? el.closest('tr') : null;
  if (!tr || !tr.querySelector) return;
  plMarkRow(tr);
  var st = _plStats(el.dataset.p, brand), cv = tr.querySelector('.pl-cv'), avg = tr.querySelector('.pl-avg');
  if (cv) cv.innerHTML = Safe.raw(_plCoverHtml(st, brand, el.dataset.p));
  if (avg) avg.textContent = st ? '₹' + fmtm(st.avg) : '';
}
function _plTh(col, label, cls) {
  var on = _plSortCol === col, st = on ? (_plSortDir > 0 ? 'ascending' : 'descending') : 'none';
  return '<th scope="col"' + (cls ? ' class="' + Safe.attr(cls) + '"' : '') + ' aria-sort="' + st + '"><button type="button" class="th-sort' + (on ? ' on' : '') + '" data-col="' + Safe.attr(col) + '" onclick="plSort(this.dataset.col)">' + Safe.esc(label) + '<span class="th-arrow" aria-hidden="true"></span></button></th>';
}
/* Avg, Min and Max share one column: three sort buttons in one heading */
function _plThPrice() {
  var cols = [['price', 'Avg ₹'], ['min', 'Min'], ['max', 'Max']], st = cols.some(function (c) { return _plSortCol === c[0]; }) ? (_plSortDir > 0 ? 'ascending' : 'descending') : 'none';
  return '<th scope="col" class="tx-r pl-th-pr" aria-sort="' + st + '">' + cols.map(function (c) {
    return '<button type="button" class="th-sort' + (_plSortCol === c[0] ? ' on' : '') + '" data-col="' + c[0] + '" onclick="plSort(this.dataset.col)">' + c[1] + '<span class="th-arrow" aria-hidden="true"></span></button>';
  }).join(' ') + '</th>';
}
function _plInput(b, p, v, label, low) {
  return '<input type="text" inputmode="decimal" class="pl-in" value="' + (v !== undefined ? Safe.esc(_priceBox(v)) : '') + '" placeholder="—" data-b="' + Safe.esc(b) + '" data-p="' + Safe.esc(p) + '" aria-label="' + Safe.esc(label || 'Price per unit') + '" onfocus="plFocus(this)" onblur="plBlur(this)" onchange="plCellChange(this)" title="Price per unit (₹). Clear to remove.' + (low ? ' - cheapest brand' : '') + '">';
}
/* a product name opens its price history and analytics (cost side: admin and manager); in the list the whole row does */
function _plName(p, tail) {
  tail = tail || '';                                    /* escaped markup written in code: it stays on the name line, the product number goes below */
  var no = '<span class="pl-no">' + Safe.esc(productNo(p)) + '</span>';
  if (!_plCanPrm() || typeof prmProductOpen !== 'function') return Safe.esc(p.n) + tail + no;
  return '<button type="button" class="link-btn pl-hist" data-hist="' + Safe.esc(p.id) + '" title="Price history and analytics" onclick="prmProductOpen(this.dataset.hist)">' + Safe.esc(p.n) + '</button>' + tail + no;
}
function plRowClick(e) {
  var t = e && e.target; if (!t || !t.closest) return;
  var tr = t.closest('table.pl-list tbody tr'); if (!tr || t.closest('button,input,select,a,label,.pl-ac,.pl-ck,.pl-fq')) return;
  var b = tr.querySelector('.pl-hist'); if (b) prmProductOpen(b.dataset.hist);
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', plRowClick);
/* "Used in": the BOMs that hold a product, and the kits that hold one of those BOMs */
function _plUsage() {
  var map = Object.create(null), kitsOf = Object.create(null);
  (DB.kits || []).forEach(function (k) { if (k.is_active === false) return; (k.items || []).forEach(function (i) { var t = String(i.template_id); (kitsOf[t] || (kitsOf[t] = [])).push(k); }); });
  (DB.boms || []).forEach(function (b) {
    var seen = Object.create(null);
    (b.items || []).forEach(function (it) {
      var pid = String(it.pid || ''); if (!pid) return;
      var u = map[pid] || (map[pid] = { boms: [], kits: [] });
      if (!seen[pid]) {
        seen[pid] = { t: b, qty: 0 }; u.boms.push(seen[pid]);
        (kitsOf[String(b.id)] || []).forEach(function (k) { if (u.kits.indexOf(k) < 0) u.kits.push(k); });
      }
      seen[pid].qty += +it.qty || 0;
    });
  });
  return map;
}
function _plCount(n, word) { return Safe.num(n, 0) + ' ' + word + (n === 1 ? '' : 's'); }
function _plUsedHtml(u, p) {
  if (!u) return '<span class="tx-xs tx-m">Not used</span>';
  var kits = typeof _kitsOn === 'function' && _kitsOn();
  return '<button type="button" class="link-btn pl-used" data-id="' + Safe.attr(p.id) + '" onclick="event.stopPropagation();plUsedIn(this.dataset.id)" title="' + Safe.attr('Show the BOMs and kits with ' + p.n) + '">' +
    '<span>' + _plCount(u.boms.length, 'BOM') + '</span>' + (kits && u.kits.length ? '<span>' + _plCount(u.kits.length, 'kit') + '</span>' : '') + '</button>';
}
function plUsedIn(pid) {
  var p = gPr(pid), u = _plUsage()[String(pid)]; if (!p || !u) return;
  var body = '<table class="o_list_table pl-used-t"><thead><tr><th scope="col">BOM</th><th scope="col" class="tx-r">Qty in one box</th></tr></thead><tbody>' +
    u.boms.map(function (x) { return '<tr><td class="fw6">' + Safe.esc(x.t.n) + '</td><td class="tx-r">' + Safe.num(x.qty) + ' ' + Safe.esc(p.unit || 'Nos') + '</td></tr>'; }).join('') + '</tbody></table>';
  if (typeof _kitsOn === 'function' && _kitsOn()) {
    var own = u.boms.map(function (x) { return String(x.t.id); });
    body += '<table class="o_list_table pl-used-t mt3"><thead><tr><th scope="col">Kit</th><th scope="col">BOMs in it with this product</th></tr></thead><tbody>' +
      (u.kits.length ? u.kits.map(function (k) {
        var names = (k.items || []).filter(function (i) { return own.indexOf(String(i.template_id)) >= 0; }).map(function (i) { var b = gBom(String(i.template_id)); return b ? b.n : ''; }).filter(Boolean);
        return '<tr><td class="fw6">' + Safe.esc(k.name) + '</td><td>' + Safe.esc(names.join(', ')) + '</td></tr>';
      }).join('') : '<tr><td colspan="2" class="tx-m">Not in any kit</td></tr>') + '</tbody></table>';
  }
  openMo('Used in: ' + p.n, body, null);
}
function _plListHtml(list, brand) {
  var brandName = brand ? (gB(brand) || {}).n : '';
  if (typeof lhGroupSort === 'function') list = lhGroupSort(list);
  var shownList = list.length > _plLimit ? list.slice(0, _plLimit) : list;
  var use = _plUsage();
  var fq = _plCanPrm(), mayMark = typeof _userCan !== 'function' || _userCan('edit_masters');
  var rows = shownList.map(function (p, pi) {
    var st = _plStats(p.id, brand), sel = _plSel.has(p.id), id = Safe.esc(p.id), u = Safe.esc(p.unit || 'Nos');
    var priceCell = brand ? '<span class="pl-pu">' + _plInput(brand, p.id, DB.prices[SU.priceKey(brand, p.id)], brandName + ', ' + p.n + ', price per ' + (p.unit || 'Nos')) + ' <span class="tx-xs tx-m">/ ' + u + '</span></span>'
      : (st ? '<span class="pl-pu">₹' + fmtm(st.avg) + ' <span class="tx-xs tx-m">/ ' + u + '</span></span>' + (st.cnt > 1 ? '<span class="tx-xs tx-m" style="margin-left:4px" role="img" aria-label="average of ' + Safe.num(st.cnt) + ' brands" title="Average of ' + Safe.num(st.cnt) + ' brands">(' + Safe.num(st.cnt) + ')</span>' : '') +
        (st.min !== st.max ? '<br><span class="pl-range tx-xs tx-m" title="Lowest and highest brand price"><span class="sr-only">Min </span>₹' + fmtm(st.min) + ' – <span class="sr-only">Max </span>₹' + fmtm(st.max) + '</span>' : '') + _plCheapLine(p.id) : '<span class="tx-m">—</span>');
    var spec = [p.spec, p.size].filter(Boolean).join(' · ');
    return (typeof lhGroupHead === 'function' ? lhGroupHead(p, shownList[pi - 1], 9 + (fq ? 1 : 0), list) : '') + '<tr class="hov' + (sel ? ' hl' : '') + '">' +
      (typeof bulkRowCk === 'function' ? bulkRowCk('pl', p.id, p.n, 'pl-ck') : '') +
      '<td class="pl-nm">' + _plName(p) + (p.on === 0 ? ' <span class="badge badge-secondary tx-cap">hidden</span>' : '') + '</td>' +
      '<td class="pl-ct">' + Safe.raw(catTag(p.cat || '')) + '</td>'   /* REVIEW triaged: catTag() returns escaped markup */ +
      '<td class="pl-sp tx-xs tx-m' + (spec ? '' : ' pl-sp-0') + '"' + (spec ? ' title="' + Safe.esc(spec) + '"' : '') + '>' + Safe.esc(spec || '—') + '</td>' +
      '<td class="pl-un tx-xs tx-m">' + u + '</td>' +
      '<td class="pl-pr">' + priceCell + '</td>' +
      '<td class="pl-cv">' + _plCoverHtml(st, brand, p.id) + '</td>' +
      '<td class="pl-use">' + _plUsedHtml(use[String(p.id)], p) + '</td>' +
      (fq ? '<td class="pl-fq td-c" data-l="Frequent"><input type="checkbox" class="form-check-input prm-freq"' + (p.price_volatile ? ' checked' : '') + (!mayMark || (_srv() && p.price_volatile === undefined) ? ' disabled' : '') + ' data-p="' + id + '" aria-label="' + Safe.esc('Frequent price: ' + p.n) + '" title="Price changes often: show it on the Dashboard" onchange="prmFreqSet(this)">' + (typeof _prmFreqNote === 'function' ? _prmFreqNote(p) : '') + '</td>' : '') +
      '<td class="pl-ac">' + Safe.raw(_rowActs(p.id, [{ i: 'edit', l: 'Edit prices of ' + p.n, f: 'openAddProductMo' }].concat(mayMark ? [{ i: 'eye', l: (p.on === 0 ? 'Show ' : 'Hide ') + p.n, f: 'plToggleProd' }, { i: 'trash', l: 'Delete product ' + p.n, f: 'delProd', c: 'text-danger' }] : []), 'Actions for ' + p.n)) +
        '<button type="button" class="btn btn-secondary btn-sm pl-edit-ph only-phone-i" data-id="' + id + '" onclick="event.stopPropagation();openAddProductMo(this.dataset.id)" aria-label="Edit prices of ' + Safe.attr(p.n) + '">Edit</button></td></tr>';          /* phone cards: one Edit button instead of a menu with one item (CSS hides .row-menu in .pl-ac on phone) */
  }).join('');
  return '<table class="o_list_table cards pl-list' + (brand ? ' pl-brand' : '') + '"><thead><tr>' + (typeof bulkHead === 'function' ? bulkHead('pl') : '') +
    _plTh('n', 'Product') + _plTh('cat', 'Category') + '<th scope="col">Technical Specification</th><th scope="col">Unit</th>' +
    (brand ? _plTh('price', 'Price (' + brandName + ')', 'tx-r') : _plThPrice()) + '<th scope="col">Coverage</th><th scope="col">Used in</th>' + (fq ? '<th scope="col" class="tx-c">Frequent</th>' : '') + '<th scope="col" style="width:70px"><span class="sr-only">Actions</span></th></tr></thead><tbody>' + rows + '</tbody></table>' + _plMoreHtml(shownList.length, list.length);
}
function _plPivotHtml(list, brand) {
  var cols = brand ? [gB(brand)].filter(Boolean) : aB(), origN = list.length;
  if (_plFed) {                                          // only what is filled in: no empty product row, no empty brand column
    var has = function (b, p) { return DB.prices[SU.priceKey(b.id, p.id)] !== undefined; };
    list = list.filter(function (p) { return cols.some(function (b) { return has(b, p); }); });
    cols = cols.filter(function (b) { return list.some(function (p) { return has(b, p); }); });
    if (!list.length && origN) return '<div class="empty"><div class="empty-title">No prices filled in yet</div><div class="empty-sub">Untick Only filled prices to see every product.</div></div>';
  }
  var cats = _catsAll(), rows = '', byCat = Object.create(null), shown = 0, total = list.length;
  list.forEach(function (p) { var c = _catOf(p); (byCat[c] || (byCat[c] = [])).push(p); });          // one pass, not one filter per category
  cats.forEach(function (cat) {
    var ps = byCat[cat];
    if (!ps || shown >= _plLimit) return;
    if (ps.length > _plLimit - shown) ps = ps.slice(0, _plLimit - shown);
    shown += ps.length;
    rows += '<tr class="pl-cat-row"><td colspan="' + (cols.length + 2) + '"><span class="pl-cat-in">' + Safe.raw(catTag(cat)) + ' <span class="tx-xs tx-m">(' + byCat[cat].length + (byCat[cat].length === 1 ? ' product' : ' products') + ')</span></span></td></tr>';
    ps.forEach(function (p) {
      var st = _plStats(p.id, brand), ch = SU.cheapestBrands(DB.prices, cols.map(function (b) { return b.id; }), p.id);
      rows += '<tr class="hov"><th scope="row" class="pl-pvn" title="' + Safe.esc(p.n) + '">' + _plName(p, ' <span class="tx-xs tx-m">/ ' + Safe.esc(p.unit || 'Nos') + '</span>') + '</th>' +
        cols.map(function (b) { var low = !!(ch && ch.bids[String(b.id)]); return '<td class="pl-pc' + (low ? ' pl-cheapest' : '') + '">' + _plInput(b.id, p.id, DB.prices[SU.priceKey(b.id, p.id)], b.n + ', ' + p.n + ', price per ' + (p.unit || 'Nos'), low) + '</td>'; }).join('') +
        '<td class="tx-xs tx-m pl-avg">' + (st ? '₹' + fmtm(st.avg) : '') + '</td></tr>';
    });
  });
  return '<div class="pm-wrap" style="overflow-x:auto"><table class="pl-pivot' + (_plFed ? ' pl-fed-on' : '') + '" style="min-width:600px"><thead><tr><th scope="col" class="pl-pvh">Product</th>' + cols.map(function (b) { return '<th scope="col" style="text-align:right;min-width:130px">' + Safe.esc(b.n) + '</th>'; }).join('') + '<th scope="col" style="text-align:right">Avg</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
    _plMoreHtml(shown, total) +
    '<div class="tx-xs tx-m" style="margin:8px 12px">' + cols.length + ' brand' + (cols.length === 1 ? '' : 's') + ' shown' + (_plFed ? ' · ' + total + ' product' + (total === 1 ? '' : 's') + ' with a price' : '') + ' · green box = cheapest brand of the product</div>';
}
function _plMoreHtml(shown, total) {
  if (shown >= total) return '';
  return '<div class="flex ic g2" style="padding:10px 14px"><span class="tx-sm tx-m">Showing ' + shown + ' of ' + total + ' products.</span><button class="btn btn-secondary" onclick="plMore()">Show ' + Math.min(PL_PAGE, total - shown) + ' more</button><button class="btn btn-secondary" onclick="plMore(true)">Show all</button></div>';
}
function plMore(all) { _plLimit = all ? 1e9 : _plLimit + PL_PAGE; plRefresh(); }

/* ── events ─────────────────────────────────────────────────────── */
function plFilterInput(which, val) {
  if (which === 'q') _plFilter = val; else if (which === 'min') _plPriceMin = val; else _plPriceMax = val;
  _plLimit = PL_PAGE;
  _timer('pl', plRefresh, 250);
}
/* Edit product price boxes: grouped with two decimals at rest (12,34,567.50), the plain number while it is typed in */
function _bprBox(el) { return !!(el && el.tagName === 'INPUT' && el.closest && el.closest('.bpr-row') && /price/i.test(el.getAttribute('aria-label') || '') && !el.classList.contains('bpr-code')); }
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('focusin', function (e) { var t = e.target; if (!_bprBox(t)) return; var v = SU.parsePrice(t.value); if (v !== null && isFinite(v)) { t.value = String(v); if (t.select) t.select(); } });
  document.addEventListener('focusout', function (e) { var t = e.target; if (!_bprBox(t)) return; var v = SU.parsePrice(t.value); if (v !== null && isFinite(v) && v >= 0) { t.value = _priceBox(Math.round(v * 100) / 100); } });
}
/* a price typed with more than 2 decimals is rounded when it is saved: say so while typing (Add products grid, Edit product, bulk Set price) */
function _roundHint(el) {
  if (!el || !el.parentNode || typeof document.createElement !== 'function') return;
  var v = SU.parsePrice(el.value), host = el.closest ? (el.closest('.bpr-row, .prm-pw') || el) : el;
  var next = host.nextSibling, old = next && next.getAttribute && next.getAttribute('data-rh') ? next : null;
  var over = v !== null && isFinite(v) && v >= 0 && Math.abs(v * 100 - Math.round(v * 100)) > 1e-6;
  if (!over) { if (old && old.parentNode) old.parentNode.removeChild(old); return; }
  var txt = 'Rounded to 2 decimals: ' + _priceBox(Math.round(v * 100) / 100);
  if (old) { old.textContent = txt; return; }
  var d = document.createElement('div'); d.className = 'field-hint tx-xs tx-m'; d.setAttribute('data-rh', '1'); d.setAttribute('role', 'status'); d.textContent = txt;
  host.parentNode.insertBefore(d, host.nextSibling);
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('input', function (e) {
  var t = e && e.target; if (!t || !t.classList || t.tagName !== 'INPUT') return;
  if (t.classList.contains('pln-price') || t.classList.contains('np-pr') || /^np-pr/.test(String(t.className)) || (t.closest && t.closest('.bpr-row') && /price/i.test(t.getAttribute('aria-label') || ''))) _roundHint(t);
});
/* keyboard: jump over the filters and tools to the first row of the table */
function plSkipToTable(e) {
  if (e && e.preventDefault) e.preventDefault();
  var t = document.querySelector('#pl-body table.pl-list tbody tr input, #pl-body table.pl-list tbody tr button, #pl-body table tbody tr input, #pl-body table tbody tr button');
  if (t && t.focus) { t.focus(); if (t.scrollIntoView) t.scrollIntoView({ block: 'center' }); }
  else { var b = document.getElementById('pl-body'); if (b) { b.setAttribute('tabindex', '-1'); b.focus(); } }
}
function plFilterSet(which, val) { if (which === 'cat') _plCat = val; else if (which === 'status') _plStatus = val; else _plBrand = val; _plLimit = PL_PAGE; plRefresh(); }
function plSetView(v) { if (v === 'matrix') { go('price'); return; } _plView = v; window._goTop = true; go('pricelist'); }
function plFed(on) { _plFed = !!on; _plLimit = PL_PAGE; plRefresh(); }
function plClearFilters() { _plFilter = ''; _plCat = ''; _plBrand = ''; _plPriceMin = ''; _plPriceMax = ''; _plWarn = ''; _plStatus = ''; _plLimit = PL_PAGE; go('pricelist'); }
function plSortSel(v) { var p = String(v).split('|'); if (['n', 'cat', 'price'].indexOf(p[0]) < 0) return; _plSortCol = p[0]; _plSortDir = +p[1] === -1 ? -1 : 1; plRefresh(); }
function plSort(col) {
  if (['n', 'cat', 'price', 'min', 'max'].indexOf(col) < 0) return;
  if (_plSortCol === col) _plSortDir *= -1; else { _plSortCol = col; _plSortDir = 1; }
  plRefresh();
  setTimeout(function () { var b = document.querySelector('#pl-body button.th-sort[data-col="' + col + '"]'); if (b && b.focus) b.focus(); }, 0);   // the header is redrawn: give the focus back
}
/* ticking rows, select-all, the bulk bar and its actions: js/bulk.js (key 'pl'); Set price, Clear prices and Export selection stay below */
/* the cell being typed in shows the plain number, a cell at rest shows it grouped the Indian way; the stored price is a plain number */
function plFocus(el) { var v = DB.prices[SU.priceKey(el.dataset.b, el.dataset.p)]; if (v !== undefined) el.value = v; if (el.select) el.select(); }
function plBlur(el) { var v = DB.prices[SU.priceKey(el.dataset.b, el.dataset.p)]; el.value = v !== undefined ? _priceBox(v) : ''; }
function plCellChange(el) { if (!_need('edit_masters')) return;
  var key = SU.priceKey(el.dataset.b, el.dataset.p), v = SU.parsePrice(el.value), old = DB.prices[key];
  if (v !== null && v !== 0 && (isNaN(v) || v < 0 || v > _PRICE_MAX)) { _saveState('Not saved: enter a valid price'); el.value = old !== undefined ? (document.activeElement === el ? old : _priceBox(old)) : ''; _fieldBad(el, _PRICE_RANGE); return; }
  var nv = (v === null || v === 0) ? null : Math.round(v * 100) / 100;
  var show = function () { el.value = DB.prices[key] !== undefined ? (document.activeElement === el ? DB.prices[key] : _priceBox(DB.prices[key])) : ''; };      // a refused save shows the old price again
  if (nv === (old === undefined ? null : old)) { show(); if (v === 0 && old === undefined) toast('0 means "no price".', 3000, 'info'); return; }          // nothing changes: nothing is saved
  _priceGuard(el.dataset.b, el.dataset.p, old, nv, function () {                 // over 25% and removals ask first: the same rule in every price box
    var after = function (ok) { show(); _saveState(ok ? 'Saved' : 'Not saved'); if (ok) { _plAfterPrice(el); if (nv === null) _priceRemovedToast(old, el.dataset.b, el.dataset.p, v === 0); } };
    if (_srv()) {                                     // the server first
      _saveState('Saving…');
      MastersSrv.savePrices([{ bid: el.dataset.b, pid: el.dataset.p, v: nv }], 'the price').then(after);
      return;
    }
    var sv = _savePrice(key);
    after(commit(function () { if (nv === null) delete DB.prices[key]; else DB.prices[key] = nv; }, function () { _restorePrice(sv); }, 'the price'));
  }, function () { show(); _saveState('Not saved'); if (el.focus) el.focus(); });
}
/* Set price / Clear prices: one Undo for the whole change (items = [{bid, pid, old}] with the price each cell had) */
function _plBulkUndo(items) {
  return function () {
    var ops = items.map(function (x) { return { bid: x.bid, pid: x.pid, v: x.old === undefined ? null : x.old }; });
    var say = function () { _plSel = new Set(); plRefresh(); toast('Undone: ' + _nn(items.length, 'price') + ' back as before.'); };
    if (_srv()) { MastersSrv.savePrices(ops, 'the undo').then(function (ok) { if (ok) say(); }); return; }
    var keys = items.map(function (x) { return SU.priceKey(x.bid, x.pid); });
    if (commit(function () { items.forEach(function (x, i) { if (x.old === undefined) delete DB.prices[keys[i]]; else DB.prices[keys[i]] = x.old; }); }, _priceSnap(keys), 'the undo')) say();
  };
}
function _plBulkDone(msg, items) {
  _plSel = new Set(); plRefresh();
  if (typeof toastEMS === 'function') toastEMS(msg, 'success', 8000, [{ label: 'Undo', fn: _plBulkUndo(items) }]); else toast(msg);
  if (typeof _bulkFocusBack === 'function') _bulkFocusBack('pl');
}
function plBulkSetPrice(again, err) { if (!_need('edit_masters')) return;
  var sel = _plSelectedVisible(); if (!sel.length) return;
  var brand = _plBrandOk(), targets = brand ? [gB(brand)] : aB();
  if (!targets.length) { toast('No active brands.', 'warning'); return; }
  askPrompt('Set price for ' + _nn(sel.length, 'product') + ', ' + (brand ? gB(brand).n : 'all ' + _nn(targets.length, 'active brand')) + ' (₹ per unit):' + (err ? ' ' + err : ''), again || '',
    { title: 'Set price', okLabel: 'Set price', placeholder: '0.00', inputmode: 'decimal' }, function (raw) {
    var v = SU.parsePrice(raw);
    if (v === null) { toast('No price entered - nothing changed.', 'info'); return; }
    if (isNaN(v) || v <= 0 || v > _PRICE_MAX) { var why = v > _PRICE_MAX ? _PRICE_RANGE : _PRICE_RANGE + ' (Use Clear prices to remove prices.)'; toast(why, 'warning'); setTimeout(function () { plBulkSetPrice(raw, why); }, 0); return; }
    function apply() {
      var items = []; sel.forEach(function (p) { targets.forEach(function (b) { items.push({ bid: b.id, pid: p.id, old: DB.prices[SU.priceKey(b.id, p.id)] }); }); });
      var msg = 'Price ₹' + fmtm(Math.round(v * 100) / 100) + ' set for ' + _nn(sel.length, 'product') + ' in ' + _nn(targets.length, 'brand') + ' (' + _nn(items.length, 'price') + ')';
      if (_srv()) {
        var ops = items.map(function (x) { return { bid: x.bid, pid: x.pid, v: Math.round(v * 100) / 100 }; });
        MastersSrv.savePrices(ops, 'the prices').then(function (ok2) { if (ok2) _plBulkDone(msg, items); });
        return;
      }
      var keys = items.map(function (x) { return SU.priceKey(x.bid, x.pid); });
      if (commit(function () { keys.forEach(function (k) { DB.prices[k] = Math.round(v * 100) / 100; }); }, _priceSnap(keys), 'the prices')) _plBulkDone(msg, items);
    }
    function applyChecked() { var ops = []; sel.forEach(function (p) { targets.forEach(function (b) { ops.push({ bid: b.id, pid: p.id, v: Math.round(v * 100) / 100 }); }); }); _priceGuardMany(ops, apply); }      // changes over 25% are listed first
    if (!brand) askConfirm('This sets ₹' + fmtm(v) + ' for ' + _nn(sel.length, 'product') + ' x ' + _nn(targets.length, 'brand') + ' = ' + _nn(sel.length * targets.length, 'price') + '. Continue?', { title: 'Set prices for all brands', okLabel: 'Set ' + _nn(sel.length * targets.length, 'price') }, applyChecked);
    else applyChecked();
  });
}
function plBulkClearPrices() { if (!_need('edit_masters')) return;
  var sel = _plSelectedVisible(); if (!sel.length) return;
  var brand = _plBrandOk(), targets = brand ? [gB(brand)] : aB();
  var n = 0; sel.forEach(function (p) { targets.forEach(function (b) { if (DB.prices[SU.priceKey(b.id, p.id)] !== undefined) n++; }); });
  if (!n) { toast('The selected products have no prices to clear.', 'info'); return; }
  _askDel('Clear ' + _nn(n, 'price') + ' of ' + _nn(sel.length, 'selected product') + (brand ? ' for ' + gB(brand).n : ' for all active brands') + '?', 'Clear ' + n + ' price' + (n > 1 ? 's' : ''), function () {
    var items = []; sel.forEach(function (p) { targets.forEach(function (b) { var o = DB.prices[SU.priceKey(b.id, p.id)]; if (o !== undefined) items.push({ bid: b.id, pid: p.id, old: o }); }); });
    if (_srv()) {
      var cops = items.map(function (x) { return { bid: x.bid, pid: x.pid, v: null }; });
      MastersSrv.savePrices(cops, 'the cleared prices').then(function (ok2) { if (ok2) _plBulkDone(_nn(n, 'price') + ' cleared', items); });
      return;
    }
    var keys = []; sel.forEach(function (p) { targets.forEach(function (b) { keys.push(SU.priceKey(b.id, p.id)); }); });
    if (commit(function () { keys.forEach(function (k) { delete DB.prices[k]; }); }, _priceSnap(keys), 'the prices')) _plBulkDone(_nn(n, 'price') + ' cleared', items);
  }, 'Clear prices');
}
function plBulkExport() { if (!_need('edit_masters')) return;
  var sel = _plSelectedVisible(), fb = _plBrandOk(), ab = fb ? [gB(fb)] : aB();
  var rows = [['Product', 'Category', 'Spec', 'Size', 'Unit'].concat(ab.map(function (b) { return b.n + ' (₹)'; }))];
  sel.forEach(function (p) { rows.push([p.n, p.cat, p.spec || '', p.size || '', p.unit || 'Nos'].concat(ab.map(function (b) { var v = DB.prices[SU.priceKey(b.id, p.id)]; return v === undefined ? '' : v; }))); });
  downloadCSV('PricelistSelection_' + (fb ? safeFileName(ab[0].n) + '_' : '') + today() + '.csv', rows);
  toast('Exported ' + _nn(sel.length, 'product'));
}

/* ── edit one product's prices / add product ────────────────────── */
/* ── product number, part codes ───────────────────────────────────── */
/* every product has its own number: the server's id (never reused); the demo copy has its own ids */
function productNo(p) {
  var id = String(p && p.id != null ? p.id : '');
  if (!id) return '';
  var m = /^p?(\d+)$/.exec(id), n = m ? m[1] : String(DB.products.indexOf(p) + 1);
  return 'P-' + ('00000' + n).slice(-Math.max(5, n.length));
}
function _partCodes(p) {
  var out = [];
  var priced = function (bid) { return DB.prices[SU.priceKey(bid, p.id)] !== undefined; };      // a code of a brand that has no price any more is not searched
  Object.keys(p.codes || {}).forEach(function (k) { if (priced(k)) out.push(p.codes[k]); });
  (p.models || []).forEach(function (m) { if (priced(m.bid)) out.push(m.code); });
  return out.join(' ');
}
/* part codes need their database change on the server; until then the screens keep one price per brand */
function _bprModels() { return !_srv() || (typeof MastersSrv !== 'undefined' && typeof MastersSrv.hasModels === 'function' && MastersSrv.hasModels()); }
/* the saved rows of one product as [{bid, code, v}]: per brand the main price first, then its models */
function _bprRowsOf(p) {
  var out = [];
  if (!p) return out;
  aB().forEach(function (b) {
    var v = DB.prices[SU.priceKey(b.id, p.id)];
    if (v === undefined) return;
    out.push({ bid: b.id, code: (p.codes || {})[b.id] || '', v: v });
    if (_bprModels()) (p.models || []).forEach(function (m) { if (_same(m.bid, b.id)) out.push({ bid: b.id, code: m.code, v: m.v }); });
  });
  return out;
}
/* rows of a saved dialog -> the product's part codes and models (a brand that is not on the screen is not touched) */
function applyRows(p, rows) {
  var seen = Object.create(null), codes = {}, models = [];
  rows.forEach(function (r) {
    var main = !seen[r.bid]; seen[r.bid] = 1;
    if (r.v === null || r.v === 0) return;
    if (main) { if (r.code) codes[r.bid] = r.code; } else models.push({ bid: r.bid, code: r.code, v: Math.round(r.v * 100) / 100 });
  });
  Object.keys(p.codes || {}).forEach(function (bid) { if (!seen[bid]) codes[bid] = p.codes[bid]; });
  (p.models || []).forEach(function (m) { if (!seen[m.bid]) models.push(m); });
  p.codes = codes; p.models = models;
}
/* brand price rows of a product dialog: only what has a price; "Add row" gives one blank row */
function _bprRow(cls, r) {
  var b = r && r.bid ? gB(r.bid) : null;
  var name = b ? '<span class="np-bl">' + Safe.esc(b.n) + '</span>'
    : '<select class="np-bl bpr-sel" aria-label="Brand" onchange="bprPick(this)"><option value="">Select brand</option>' + aB().map(function (x) { return '<option value="' + Safe.esc(x.id) + '">' + Safe.esc(x.n) + '</option>'; }).join('') + '</select>';
  var code = _bprModels() ? '<input type="text" class="bpr-code" maxlength="80" aria-label="' + Safe.esc((b ? b.n + ' ' : '') + 'part code, model number or catalogue number') + '" value="' + Safe.esc(r && r.code || '') + '" placeholder="Part code">' : '';
  return '<div class="bpr-row">' + name + code + '<input type="text" inputmode="decimal" class="' + cls + '" aria-label="' + Safe.esc((b ? b.n + ' ' : '') + 'price') + '" data-b="' + (b ? Safe.esc(b.id) : '') + '" value="' + (r && r.v !== undefined && r.v !== null ? Safe.esc(_priceBox(r.v)) : '') + '" placeholder="Price" style="text-align:right"></div>';
}
function _bprListId(cls) { return cls === 'cp-pr' ? 'cp-bpr-list' : 'bpr-list'; }
function _bprBlock(cls, list) {
  if (!aB().length) return '<div class="p4 tx-m">No active brands.</div>';
  var rows = (list || []).map(function (r) { return _bprRow(cls, r); }).join('');
  var head = _bprModels() ? '<div class="bpr-head" aria-hidden="true"><span class="h-b">Brand</span><span class="h-c">Part code / Model no / Cat no</span><span class="h-p">Price</span></div>' : '';
  return head + '<div id="' + _bprListId(cls) + '">' + (rows || _bprRow(cls, null)) + '</div><button type="button" class="btn btn-secondary btn-sm" data-c="' + cls + '" onclick="bprAdd(this.dataset.c)">' + _ico('plus') + 'Add row</button>';
}
function bprAdd(cls) {
  var c = cls === 'ep-in' ? 'ep-in' : cls === 'cp-pr' ? 'cp-pr' : 'np-pr';
  var list = document.getElementById(_bprListId(c)); if (!list) return;
  var box = document.createElement('div'); box.innerHTML = _bprRow(c, null);
  list.appendChild(box.firstChild);
}
function bprPick(sel) { var inp = sel.parentNode.querySelector('input[data-b]'); if (!inp) return; inp.dataset.b = sel.value; if (sel.value) inp.focus(); }
/* the main price of each brand as [brand id, value], with every row in .rows; null (with a message) when something is wrong */
var _PRICE_MAX = 999999999.99;                        /* the server refuses more: say so here, before anything is sent */
function _bprRead(cls) {
  var out = [], all = [], brands = Object.create(null), msg = '', models = _bprModels();
  var badEl = null;
  document.querySelectorAll((cls === 'cp-pr' ? '#pcopy .' : '#mo-b .') + cls).forEach(function (el) { var m0 = msg; (function () {
    var bid = el.dataset.b, v = SU.parsePrice(el.value), n = (gB(bid) || {}).n || 'a brand';
    var codeEl = models && el.parentNode && el.parentNode.querySelector ? el.parentNode.querySelector('.bpr-code') : null;
    var code = codeEl ? String(codeEl.value || '').trim() : '';
    if (!bid) { if (v !== null || code) msg = 'Choose the brand for the price you typed.'; return; }
    if (v !== null && (isNaN(v) || v < 0 || v > _PRICE_MAX)) { msg = n + ': ' + _PRICE_RANGE; return; }
    if (/[<>"]/.test(code) || code.length > 80) { msg = 'Part code of ' + n + ': at most 80 characters, without < > or quotes.'; return; }
    var b = brands[bid];
    if (!b) { brands[bid] = { main: v, codes: Object.create(null) }; if (code) brands[bid].codes[code.toLowerCase()] = 1; out.push([bid, v]); all.push({ bid: bid, code: code, v: v }); return; }
    if (!models) { msg = n + ' is on two rows. Keep one.'; return; }
    if (v === null || v === 0) return;                                   // an empty extra row (or a model whose price was cleared) goes away
    if (!code) { msg = n + ' is on two rows. Type the part code / model no / cat no on the second row.'; return; }
    if (b.codes[code.toLowerCase()]) { msg = n + ' has the code ' + code + ' twice.'; return; }
    if (b.main === null || b.main === 0) { msg = 'Type the price on the first ' + n + ' row.'; return; }
    b.codes[code.toLowerCase()] = 1; all.push({ bid: bid, code: code, v: v });
  })(); if (msg !== m0 && !badEl) badEl = el; });
  if (msg) { _fieldBad(badEl, msg, badEl && badEl.parentNode); return null; }
  out.rows = all;
  return out;
}
function openEditProductPrice(pid) { if (!_need('edit_masters')) return;
  var p = gPr(pid); if (!p) return;
  openDlg('Edit prices - ' + p.n,
    '<div class="mo-section"><div class="o_horizontal_separator">' + Safe.esc(p.n) + ' · ' + Safe.esc(p.cat || '') + ' · per ' + Safe.esc(p.unit || 'Nos') + '</div>' +
    (p.spec || p.size ? '<div class="pe-spec">' + Safe.esc([p.spec, p.size].filter(Boolean).join(' · ')) + '</div>' : '') +
    _bprBlock('ep-in', _bprRowsOf(p)) + '</div>',
    function () {
      var read = _bprRead('ep-in'); if (!read) return;
      var upd = Object.create(null);
      read.forEach(function (pr) { upd[pr[0]] = pr[1]; });
      _priceGuardMany(Object.keys(upd).map(function (bid) { return { bid: bid, pid: pid, v: upd[bid] }; }), function () {         // over 25% and removals ask first, once
      if (_srv() && MastersSrv.hasModels()) {
        MastersSrv.saveRows(pid, read.rows).then(function () { closeMo(); toast('Prices updated for ' + p.n); go(PAGE === 'price' ? 'price' : 'pricelist'); }, function (e) { toast(Store.messageFor(e), 6000, 'error'); });
        return;
      }
      if (_srv()) {
        MastersSrv.savePrices(Object.keys(upd).map(function (bid) { return { bid: bid, pid: pid, v: (upd[bid] === null || upd[bid] === 0) ? null : Math.round(upd[bid] * 100) / 100 }; }), 'the prices').then(function (ok2) {
          if (ok2) { closeMo(); toast('Prices updated for ' + p.n); go(PAGE === 'price' ? 'price' : 'pricelist'); }
        });
        return;
      }
      var ekeys = Object.keys(upd).map(function (bid) { return SU.priceKey(bid, pid); });
      var undoRows = _priceSnap(ekeys), mv = _saveFields(p, ['codes', 'models']);
      if (!commit(function () { Object.keys(upd).forEach(function (bid) { var k = SU.priceKey(bid, pid); if (upd[bid] === null || upd[bid] === 0) delete DB.prices[k]; else DB.prices[k] = Math.round(upd[bid] * 100) / 100; }); applyRows(p, read.rows); }, function () { undoRows(); _restoreFields(p, mv); }, 'the prices')) return;
      closeMo(); toast('Prices updated for ' + p.n); go(PAGE === 'price' ? 'price' : 'pricelist');
      });
    }, { width: '480px' });
}
/* the fields of one product: used by the dialog ("np") and by the floating copy window ("cp") */
function _prodFormHtml(pre, d, no, rows) {
  var cats = _catsAll(), nc = pre + '-newcat';
  return '<div class="mo-field-group pf-grid">' +
    '<div class="mo-field-row"><span class="mo-field-lbl">Product No.</span><div class="mo-field-val"><span class="pno">' + Safe.esc(no || 'New number on Save') + '</span></div></div>' +
    '<div class="mo-field-row"><span class="mo-field-lbl req">Name</span><div class="mo-field-val"><input id="' + pre + '-name" maxlength="120" aria-label="Name" value="' + Safe.esc(d.n || '') + '" placeholder="Product name"></div></div>' +
    '<div class="mo-field-row"><span class="mo-field-lbl req">Category</span><div class="mo-field-val"><select id="' + pre + '-cat" aria-label="Category" data-new="' + nc + '" onchange="prodCatPick(this)"><option value="">Select…</option>' + cats.map(function (c) { return '<option' + (d.cat && _same(d.cat, c) ? ' selected' : '') + '>' + Safe.esc(c) + '</option>'; }).join('') + '<option value="__new__">New category…</option></select> <input id="' + nc + '" maxlength="120" aria-label="New category" placeholder="New category name" style="margin-top:4px;display:none"></div></div>' +
    '<div class="mo-field-row"><span class="mo-field-lbl">Technical Specification</span><div class="mo-field-val"><input id="' + pre + '-spec" maxlength="300" aria-label="Technical Specification" value="' + Safe.esc(d.spec || '') + '" placeholder="Technical specification"></div></div>' +
    '<div class="mo-field-row"><span class="mo-field-lbl">Unit</span><div class="mo-field-val"><select id="' + pre + '-unit" aria-label="Unit">' + DB.units.map(function (u) { return '<option' + ((d.unit || 'Nos') === u ? ' selected' : '') + '>' + Safe.esc(u) + '</option>'; }).join('') + '</select></div></div>' +
  '</div><div class="o_horizontal_separator" style="margin-top:14px">Brand prices (₹ per unit) - optional</div>' + _bprBlock(pre + '-pr', rows);
}
function prodCatPick(sel) { var n = document.getElementById(sel.dataset.new); if (n && n.style) n.style.display = sel.value === '__new__' ? '' : 'none'; }
function _prodField(pre, key) { var el = document.getElementById(pre + '-' + key); return el ? String(el.value || '') : ''; }
/* check and save what a product form holds; p = the product being changed, null = a new one. done() runs after a successful save */
function _prodSubmit(p, pre, size, retry, done) {
  _fieldsReset(document.getElementById('mo-b') || document.getElementById('pcopy'));
  var byId = function (k) { return document.getElementById(pre + '-' + k); };
  var name = _prodField(pre, 'name').trim();
  var picked = _prodField(pre, 'cat');
  var cat = picked && picked !== '__new__' ? picked : _prodField(pre, 'newcat').trim();
  if (!name) { _fieldBad(byId('name'), 'Type the product name.'); return; }
  if (!cat) { _fieldBad(picked === '__new__' ? byId('newcat') : byId('cat'), 'Choose a category, or type the new category name.'); return; }
  if (SU.nameExists(DB.products, name, p ? p.id : null)) { _fieldBad(byId('name'), 'A product named ' + SU.qt(name) + ' already exists. Give this one its own name.'); return; }
  if ((!p || name !== p.n) && (name.length > 120 || /[<>"]/.test(name))) { _fieldBad(byId('name'), 'Product name: at most 120 characters, without < > or quotes.'); return; }
  var specIn = _prodField(pre, 'spec').trim();
  if ((!p || specIn !== String(p.spec || '')) && (specIn.length > 300 || /[<>]/.test(specIn))) { _fieldBad(byId('spec'), 'Technical specification: at most 300 characters, without < or >.'); return; }
  var prices = _bprRead(pre + '-pr'); if (!prices) return;
  var catKnown = _catsAll().filter(function (c) { return String(c).toLowerCase() === cat.toLowerCase(); })[0];     // "ac protection" is the existing "AC Protection"
  var newCat = !catKnown; if (catKnown) cat = catKnown;
  var spec = _prodField(pre, 'spec').trim(), unit = _prodField(pre, 'unit');
  if (typeof Similar !== 'undefined') {
    if (newCat && Similar.blocks('cat', cat, {})) return;
    if (!Similar.allow('product', name, { orig: p, rec: { size: size, spec: spec } }, retry)) return;
  }
  var saveIt = function () {
  if (_srv()) {                                   // product first, then its prices (two calls: the message says which one failed)
    MastersSrv.saveProduct(p, { n: name, cat: cat, spec: spec, size: size, unit: unit }, prices).then(function (r) {
      if (r.ok || r.savedProduct) {
        toast(r.ok ? (p ? 'Updated: ' : 'Added: ') + name : (p ? 'Updated' : 'Added') + ' ' + name + ', but its prices were NOT saved.', r.ok ? 'success' : 'warning');
        done();
      }
    });
    return;
  }
  var taken = {}; DB.products.forEach(function (x) { taken[x.id] = 1; });
  var prod = p || { id: SU.genId('p', taken), n: name, cat: cat, spec: spec, size: size, unit: unit, on: 1 };
  var sv = p ? _saveFields(p, ['n', 'cat', 'spec', 'size', 'unit', 'codes', 'models']) : null, pcBefore = DB.product_cats.slice();
  var pkeys = prices.map(function (pr) { return SU.priceKey(pr[0], prod.id); });
  var undoPrices = _priceSnap(pkeys);
  if (!commit(function () {
    if (newCat) DB.product_cats.push(cat);
    if (p) { prod.n = name; prod.cat = cat; prod.spec = spec; prod.size = size; prod.unit = unit; } else DB.products.push(prod);
    prices.forEach(function (pr) { var k = SU.priceKey(pr[0], prod.id); if (pr[1] === null || pr[1] === 0) { if (p) delete DB.prices[k]; } else DB.prices[k] = Math.round(pr[1] * 100) / 100; });
    applyRows(prod, prices.rows || []);
  }, function () {
    DB.product_cats = pcBefore; undoPrices();
    if (p) _restoreFields(p, sv); else DB.products = DB.products.filter(function (x) { return x !== prod; });
  }, 'the product')) return;
  toast((p ? 'Updated: ' : 'Added: ') + name); done();
  };
  if (p) _priceGuardMany(prices.map(function (pr) { return { bid: pr[0], pid: p.id, v: pr[1] }; }), saveIt); else saveIt();
}
function openAddProductMo(existingId) { if (!_need('edit_masters')) return;
  var p = existingId ? gPr(existingId) : null;
  prodCopyClose();
  openDlg(p ? 'Edit product: ' + p.n : 'Add product',
    '<div class="mo-section">' + _prodFormHtml('np', p || {}, p ? productNo(p) : '', _bprRowsOf(p)) +
    '</div>',
    function okProduct() {
      _prodSubmit(p, 'np', p ? (p.size || '') : '', okProduct, function () { closeMo(); go(PAGE); });
    }, { width: '1100px', extra: '<button type="button" class="btn btn-secondary pcopy-left" style="order:-2;margin-left:auto" data-id="' + Safe.esc(p ? p.id : '') + '" onclick="prodCopyOpen(this.dataset.id)">Copy as new product</button>' });          /* footer: set apart from Save (the footer packs its buttons in reverse order) */
}
/* ── copy as a new product: a small window over the one that is open; everything is copied, change what differs ── */
var _pcopySize = '';
function prodCopyOpen(srcId) { if (!_need('edit_masters')) return;
  var ov = document.getElementById('mo'); if (!ov) return;
  var src = srcId ? gPr(srcId) : null;
  var picked = _prodField('np', 'cat');
  var d = { n: _prodField('np', 'name').trim(), cat: picked && picked !== '__new__' ? picked : '', spec: _prodField('np', 'spec'), unit: _prodField('np', 'unit') };
  var read = _bprRead('np-pr'); if (!read) return;
  var rows = (read.rows || read.map(function (pr) { return { bid: pr[0], code: '', v: pr[1] }; })).filter(function (r) { return r.v !== null; });
  if (d.n) d.n += ' (copy)';
  _pcopySize = src ? (src.size || '') : '';
  prodCopyClose();
  var box = document.createElement('div');
  box.id = 'pcopy'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Copy as new product');
  box.innerHTML = Safe.raw('<div class="pcopy-h" id="pcopy-h"><h3 class="pcopy-t">Copy: new product</h3><button type="button" class="mo-close" aria-label="Close the copy" onclick="prodCopyClose()"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg></button></div>' +
    '<div class="pcopy-b">' + _prodFormHtml('cp', d, '', rows) + '</div>' +
    '<div class="pcopy-f"><button type="button" class="btn btn-secondary" onclick="prodCopyClose()">Cancel</button><button type="button" class="btn btn-secondary" id="cp-save" onclick="prodCopySave()">Save copy</button></div>');
  ov.appendChild(box);
  box.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); prodCopyClose(); } });
  _prodCopyDrag(box);
  var f = document.getElementById('cp-name'); if (f && f.focus) f.focus();
}
function prodCopySave() {
  _prodSubmit(null, 'cp', _pcopySize, prodCopySave, function () { prodCopyClose(); if (PAGE === 'pricelist') plRefresh(); else go(PAGE); });
}
function prodCopyClose() {
  var box = document.getElementById('pcopy');
  if (box && box.parentNode) box.parentNode.removeChild(box);
}
/* the title bar moves the window */
function _prodCopyDrag(box) {
  var bar = box.querySelector && box.querySelector('.pcopy-h'); if (!bar || !bar.addEventListener) return;
  bar.addEventListener('pointerdown', function (e) {
    if (e.target.closest && e.target.closest('button')) return;
    var r = box.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    function move(ev) {
      box.style.left = Math.max(0, Math.min(window.innerWidth - box.offsetWidth, ev.clientX - dx)) + 'px';
      box.style.top = Math.max(0, Math.min(window.innerHeight - 40, ev.clientY - dy)) + 'px';
      box.style.right = 'auto'; box.style.bottom = 'auto';
    }
    function up() { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); }
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
  });
}

/* ── saved pricelists ───────────────────────────────────────────── */
/* "valid from" later than "valid to" is a mistake (either date may be empty) */
function _plShowDate(d) { return typeof fmtDate === 'function' ? fmtDate(d) : d; }
function _plDateError(from, to) {
  var re = /^\d{4}-\d{2}-\d{2}$/;
  if (from && !re.test(from)) return 'Valid from is not a date.';
  if (to && !re.test(to)) return 'Valid to is not a date.';
  if (from && to && from > to) return 'Valid from (' + _plShowDate(from) + ') is later than valid to (' + _plShowDate(to) + ').';
  return '';
}
function savePricelistTpl() { if (!_need('edit_masters')) return;
  openDlg('Save price list',
    '<div class="mo-field-group"><div class="mo-field-row"><span class="mo-field-lbl req">Name</span><div class="mo-field-val"><input id="spl-name" maxlength="160" value="' + Safe.esc((CO.name || 'Price') + ' Price list ' + today()) + '"></div></div>' +
    '<div class="mo-field-row"><span class="mo-field-lbl">Type</span><div class="mo-field-val"><select id="spl-type">' + ML.pricelistTypes.map(function (t) { return '<option>' + Safe.esc(t) + '</option>'; }).join('') + '</select></div></div>' +
    '<div class="mo-pair"><div class="mo-field-row"><span class="mo-field-lbl">Valid from</span><div class="mo-field-val"><input type="date" id="spl-from"></div></div>' +
    '<div class="mo-field-row"><span class="mo-field-lbl">Valid to</span><div class="mo-field-val"><input type="date" id="spl-to"></div></div></div>' +
    '<div class="mo-field-row"><span class="mo-field-lbl">Notes</span><div class="mo-field-val"><input id="spl-notes" maxlength="600" aria-label="Notes" placeholder="Optional"></div></div></div>' +
    '<div class="tx-xs tx-m" style="margin-top:8px">' + Object.keys(DB.prices).length + ' current prices</div>',
    function () {
      var name = document.getElementById('spl-name').value.trim();
      if (!name) { toast('Type a name for the price list, then press Save.', 'warning'); return; }
      if (SU.nameExists(DB.pricelists, name, null, 'name')) { toast('A price list named ' + SU.qt(name) + ' already exists.', 'warning'); return; }
      if (!Object.keys(DB.prices).length) { toast('There are no prices to save. Add prices on Product Manager first.', 5000, 'warning'); return; }
      var dateErr = _plDateError(document.getElementById('spl-from').value, document.getElementById('spl-to').value);
      if (dateErr) { toast(dateErr, 5000, 'warning'); return; }
      if (_srv()) {                                   // the SERVER copies its own price matrix into the new list
        MastersSrv.savePricelist({ name: name, type: document.getElementById('spl-type').value, validFrom: document.getElementById('spl-from').value, validTo: document.getElementById('spl-to').value, notes: document.getElementById('spl-notes').value.trim() }).then(function (npl) {
          if (npl) { closeMo(); toast('Saved: ' + npl.name + ' (' + npl.priceCount + ' prices)'); go('pricelist'); }
        });
        return;
      }
      var taken = {}; DB.pricelists.forEach(function (x) { taken[x.id] = 1; });
      var pl = { id: SU.genId('pl', taken), name: name, type: document.getElementById('spl-type').value, cat: '', brand: '', validFrom: document.getElementById('spl-from').value, validTo: document.getElementById('spl-to').value, notes: document.getElementById('spl-notes').value.trim(), created: today(), prices: JSON.parse(JSON.stringify(DB.prices)), status: 'active' };
      pl.priceCount = Object.keys(pl.prices).length;
      if (!commit(function () { DB.pricelists.push(pl); }, function () { DB.pricelists = DB.pricelists.filter(function (x) { return x !== pl; }); }, 'the price list')) return;
      closeMo(); toast('Saved: ' + pl.name + ' (' + pl.priceCount + ' prices)'); go('pricelist');
    }, { width: '500px', tall: false });
}
function openPricelistTpl(plId) { if (!_need('edit_masters')) return;
  var pl = DB.pricelists.find(function (p) { return _same(p.id, plId); }); if (!pl) return;
  if (_srv() && !MastersSrv.plReady(plId)) { MastersSrv.plWith(plId, function () { openPricelistTpl(plId); }); return; }     // the prices of one list are read when it is opened
  var id = Safe.esc(pl.id), sc = pl.status === 'active' ? 'badge-success' : pl.status === 'expired' ? 'badge-danger' : 'badge-primary';
  openDlg('Price list: ' + pl.name,
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px"><div class="o_card" style="text-align:center"><div class="pl-stat-v">' + Object.keys(pl.prices || {}).length + '</div><div class="tx-xs tx-m">Prices</div></div>' +
    '<div class="o_card" style="text-align:center"><span class="badge ' + sc + ' tx-cap">' + Safe.esc(pl.status || 'active') + '</span><div class="tx-xs tx-m mt1">Status</div></div></div>' +
    '<div class="mo-field-group"><div class="mo-field-row"><span class="mo-field-lbl">Type</span><span class="badge badge-primary">' + Safe.esc(pl.type || 'Standard') + '</span></div>' +
    '<div class="mo-field-row"><span class="mo-field-lbl">Created</span><span>' + Safe.esc(fmtDate(pl.created)) + '</span></div>' +
    (pl.assignedTo != null ? '<div class="mo-field-row"><span class="mo-field-lbl">Assigned to</span><span>' + Safe.esc(((DB.customers || []).filter(function (c) { return String(c.id) === String(pl.assignedTo); })[0] || {}).name || 'A removed customer') + '</span></div>' : '') +
    (pl.validFrom ? '<div class="mo-field-row"><span class="mo-field-lbl">Valid from</span><span>' + Safe.esc(fmtDate(pl.validFrom)) + '</span></div>' : '') +
    (pl.validTo ? '<div class="mo-field-row"><span class="mo-field-lbl">Valid to</span><span>' + Safe.esc(fmtDate(pl.validTo)) + '</span></div>' : '') +
    (pl.notes ? '<div class="mo-field-row"><span class="mo-field-lbl">Notes</span><span>' + Safe.esc(pl.notes) + '</span></div>' : '') + '</div>' +
    '<div style="display:flex;flex-direction:column;gap:7px;margin-top:10px">' +
      '<button class="btn btn-primary" data-id="' + id + '" onclick="loadPricelistTpl(this.dataset.id)">Apply to Product Manager…</button>' +
      '<button class="btn btn-secondary" data-id="' + id + '" onclick="closeMo();openCustomerPricelist(this.dataset.id)">Customer price list</button>' +
      '<button class="btn btn-secondary" data-id="' + id + '" onclick="exportTplCSV(this.dataset.id);closeMo()">Export CSV</button>' +
      '<button class="btn btn-secondary" data-id="' + id + '" onclick="editPricelistTpl(this.dataset.id)">Edit details</button>' +
      (typeof _userCan !== 'function' || _userCan('delete_masters') ? '<button class="btn btn-secondary text-danger" data-id="' + id + '" onclick="deletePricelistTpl(this.dataset.id)">Delete</button>' : '') + '</div>',
    null, { cancel: 'Close', width: '460px' });
}
function deletePricelistTpl(plId) { if (!_need('delete_masters')) return;
  var pl = DB.pricelists.find(function (p) { return _same(p.id, plId); }); if (!pl) return;
  var holder = pl.assignedTo != null && (DB.customers || []).find(function (c) { return _same(c.id, pl.assignedTo); });
  _askDel('Delete price list ' + SU.qt(pl.name) + '?' + (holder ? ' It is assigned to ' + holder.name + '.' : ''),'Delete price list', function () {
    if (_srv()) {
      MastersSrv.deletePricelist(pl).then(function (r) {
        if (r.ok) { closeMo(); go('pricelist'); return; }
        if (r.inUse) askConfirm(r.message + ' Deactivate it now?', { title: 'Price list is in use', okLabel: 'Deactivate' }, function () {
          MastersSrv.editPricelist(pl, { name: pl.name, type: pl.type, validFrom: pl.validFrom, validTo: pl.validTo, notes: pl.notes, archived: true }).then(function (ok) { if (ok) { closeMo(); go('pricelist'); toast('Deactivated: ' + pl.name); } });
        });
      });
      return;
    }
    var before = DB.pricelists;
    if (!commit(function () { DB.pricelists = DB.pricelists.filter(function (p) { return !_same(p.id, plId); }); }, function () { DB.pricelists = before; }, 'the deletion')) return;
    closeMo(); go('pricelist');
  }, 'Delete price list');
}
function editPricelistTpl(plId) { if (!_need('edit_masters')) return;
  var pl = DB.pricelists.find(function (p) { return _same(p.id, plId); }); if (!pl) return;
  openDlg('Edit: ' + pl.name,
    '<div class="mo-field-group"><div class="mo-field-row"><span class="mo-field-lbl req">Name</span><div class="mo-field-val"><input id="epl-name" maxlength="160" value="' + Safe.esc(pl.name) + '"></div></div>' +
    '<div class="mo-pair"><div class="mo-field-row"><span class="mo-field-lbl">Type</span><div class="mo-field-val"><select id="epl-type">' + ML.pricelistTypes.map(function (t) { return '<option' + (pl.type === t ? ' selected' : '') + '>' + Safe.esc(t) + '</option>'; }).join('') + '</select></div></div>' +
    '<div class="mo-field-row"><span class="mo-field-lbl">Status</span><div class="mo-field-val"><select id="epl-status">' + (_srv() ? ['active', 'archived'] : ['active', 'draft', 'expired', 'archived']).map(function (s) { return '<option' + (pl.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div></div></div>' +
    (_srv() ? '<div class="tx-xs tx-m">A list shows as expired once its Valid to date has passed.</div>' : '') +
    '<div class="mo-pair"><div class="mo-field-row"><span class="mo-field-lbl">Valid from</span><div class="mo-field-val"><input type="date" id="epl-from" value="' + Safe.esc(pl.validFrom || '') + '"></div></div>' +
    '<div class="mo-field-row"><span class="mo-field-lbl">Valid to</span><div class="mo-field-val"><input type="date" id="epl-to" value="' + Safe.esc(pl.validTo || '') + '"></div></div></div>' +
    '<div class="mo-field-row"><span class="mo-field-lbl">Notes</span><div class="mo-field-val"><input id="epl-notes" maxlength="600" value="' + Safe.esc(pl.notes || '') + '"></div></div></div>',
    function () {
      var n = document.getElementById('epl-name').value.trim();
      if (!n) { toast('Type a name for the price list, then press Save.', 'warning'); return; }
      if (SU.nameExists(DB.pricelists, n, pl.id, 'name')) { toast('Another price list already uses that name.', 'warning'); return; }
      var dateErr = _plDateError(document.getElementById('epl-from').value, document.getElementById('epl-to').value);
      if (dateErr) { toast(dateErr, 5000, 'warning'); return; }
      if (_srv()) {                                   // "archived" is the server's is_active=false; "expired" follows the dates
        MastersSrv.editPricelist(pl, { name: n, type: document.getElementById('epl-type').value, validFrom: document.getElementById('epl-from').value, validTo: document.getElementById('epl-to').value, notes: document.getElementById('epl-notes').value.trim(), archived: document.getElementById('epl-status').value === 'archived' }).then(function (ok) {
          if (ok) { closeMo(); toast('Updated: ' + pl.name); go('pricelist'); }
        });
        return;
      }
      var sv = _saveFields(pl, ['name', 'type', 'status', 'validFrom', 'validTo', 'notes']);
      if (!commit(function () {
        pl.name = n; pl.type = document.getElementById('epl-type').value; pl.status = document.getElementById('epl-status').value;
        pl.validFrom = document.getElementById('epl-from').value; pl.validTo = document.getElementById('epl-to').value; pl.notes = document.getElementById('epl-notes').value.trim();
      }, function () { _restoreFields(pl, sv); }, 'the price list')) return;
      closeMo(); toast('Updated: ' + pl.name); go('pricelist');
    }, { width: '500px', tall: false });
}
function loadPricelistTpl(plId) { if (!_need('edit_masters')) return;
  var pl = DB.pricelists.find(function (p) { return _same(p.id, plId); }); if (!pl) return;
  if (_srv() && !MastersSrv.plReady(plId)) { MastersSrv.plWith(plId, function () { loadPricelistTpl(plId); }); return; }
  var bids = DB.brands.map(function (b) { return b.id; }), pids = DB.products.map(function (p) { return p.id; });
  var over = 0, add = 0, skipped = 0, apply = {};
  Object.keys(pl.prices || {}).forEach(function (k) {
    var pk = SU.parsePriceKey(k, bids, pids);
    if (!pk || pk.orphan) { skipped++; return; }
    apply[k] = pl.prices[k];
    if (DB.prices[k] === undefined) add++; else if (DB.prices[k] !== pl.prices[k]) over++;
  });
  window._plApply = { id: pl.id, apply: apply };
  openDlg('Apply ' + SU.qt(pl.name) + ' to Product Manager',
    '<div class="alert alert-info"><b>' + over + '</b> existing price' + (over === 1 ? ' will' : 's will') + ' be overwritten, <b>' + add + '</b> new price' + (add === 1 ? '' : 's') + ' added' + (skipped ? ', ' + skipped + ' skipped (brand or product no longer exists)' : '') + '. Prices that are not in this price list stay as they are.</div>' +
    '<p style="margin-top:10px">A safety copy of the CURRENT prices is saved first as an archived price list, so you can apply it back.</p>',
    function () {
      var w = window._plApply; if (!w) return;
      var snapName = 'Backup before applying ' + SU.quote(pl.name) + ' ' + today() + ' ' + new Date().toTimeString().slice(0, 5);
      if (_srv()) {                                   // the server saves an archived copy of the CURRENT matrix first, then the prices are written (<= 1000 cells per request)
        window._plApply = null;
        MastersSrv.applyPricelist(pl, w.apply, snapName).then(function (x) {
          if (!x) return;
          closeMo();
          if (x.r.ok) toast('Price list applied (' + (over + add) + ' prices). Backup saved as ' + SU.qt(snapName) + '.', 6000, 'success');
          else { MastersSrv.fail(x.r.error); toast('Only ' + x.r.applied + ' of ' + x.r.total + ' prices were applied before the error. The backup ' + SU.qt(snapName) + ' holds the previous prices.', 9000, 'warning'); }
          go('pricelist');
        });
        return;
      }
      var taken = {}; DB.pricelists.forEach(function (x) { taken[x.id] = 1; });
      var backupRec = { id: SU.genId('pl', taken), name: snapName, type: 'Standard', cat: '', brand: '', validFrom: '', validTo: '', notes: 'Automatic backup', created: today(), prices: JSON.parse(JSON.stringify(DB.prices)), status: 'archived', priceCount: Object.keys(DB.prices).length };
      var akeys = Object.keys(w.apply), plBefore = DB.pricelists.slice(), undoP = _priceSnap(akeys);
      if (!commit(function () { DB.pricelists.push(backupRec); akeys.forEach(function (k) { DB.prices[k] = w.apply[k]; }); },
                  function () { undoP(); DB.pricelists = plBefore; }, 'the price list')) return;
      window._plApply = null;
      closeMo(); toast('Price list applied (' + (over + add) + ' prices). Backup saved as ' + SU.qt(snapName) + '.', 6000, 'success'); go('pricelist');
    }, { ok: 'Apply', width: '520px', tall: false });
}
function exportTplCSV(plId) { if (!_need('edit_masters')) return;
  var pl = DB.pricelists.find(function (p) { return _same(p.id, plId); }); if (!pl) return;
  if (_srv() && !MastersSrv.plReady(plId)) { MastersSrv.plWith(plId, function () { exportTplCSV(plId); }); return; }
  var bids = DB.brands.map(function (b) { return b.id; }), pids = DB.products.map(function (p) { return p.id; });
  var rows = [['Brand', 'Product', 'Category', 'Unit', 'Price (₹)']];
  Object.keys(pl.prices || {}).forEach(function (k) {
    var pk = SU.parsePriceKey(k, bids, pids);
    var b = pk ? gB(pk.bid) : null, p = pk && !pk.orphan ? gPr(pk.pid) : null;
    rows.push([b ? b.n : (pk ? pk.bid : k), p ? p.n : (pk ? pk.pid + ' (deleted)' : '(deleted)'), p ? p.cat : '', p ? (p.unit || 'Nos') : '', pl.prices[k]]);
  });
  downloadCSV('PL_' + safeFileName(pl.name) + '_' + today() + '.csv', rows);
  toast('Exported ' + _nn(rows.length - 1, 'price') + ' of ' + pl.name);
}

/* ── customer pricelist (CSV) ───────────────────────────────────── */
function openCustomerPricelist(sourcePlId) { if (!_need('edit_masters')) return;
  var sourcePl = sourcePlId ? DB.pricelists.find(function (p) { return _same(p.id, sourcePlId); }) : null;
  var ab = aB();
  openDlg('Create customer price list',
    '<div class="mo-field-group" style="margin-bottom:10px"><div class="mo-field-row"><span class="mo-field-lbl req">Customer</span><div class="mo-field-val"><select id="cpl-cust" onchange="cplCustChange(this.value)"><option value="">Select customer…</option>' +
      DB.customers.filter(function (c) { return !c.archived; }).map(function (c) { return '<option value="' + Safe.esc(c.id) + '">' + Safe.esc(c.name || '') + '</option>'; }).join('') + '<option value="__new__">Enter manually</option></select></div></div>' +
    '<div id="cpl-manual" style="display:none" class="mo-field-row"><span class="mo-field-lbl">Name</span><div class="mo-field-val"><input id="cpl-name" placeholder="Customer name"></div></div></div>' +
    '<div class="mo-field-group" style="margin-bottom:10px"><div class="mo-field-row"><span class="mo-field-lbl">Base price list</span><div class="mo-field-val"><select id="cpl-pl" data-def="' + Safe.attr(sourcePl ? sourcePl.id : '') + '"><option value="">Current price matrix</option>' +
      DB.pricelists.filter(function (pl) { return pl.status !== 'archived' || (sourcePl && _same(sourcePl.id, pl.id)); }).map(function (pl) { return '<option value="' + Safe.esc(pl.id) + '"' + (sourcePl && _same(sourcePl.id, pl.id) ? ' selected' : '') + '>' + Safe.esc(pl.name) + '</option>'; }).join('') + '</select></div></div>' +
    '<div class="mo-pair"><div class="mo-field-row"><span class="mo-field-lbl req">Margin % on cost</span><div class="mo-field-val"><input type="text" inputmode="decimal" id="cpl-mk" value="' + Safe.esc(typeof coMarkupDefault === 'function' ? coMarkupDefault() : 20) + '"></div></div>' +
    '<div class="mo-field-row"><span class="mo-field-lbl">Discount %</span><div class="mo-field-val"><input type="text" inputmode="decimal" id="cpl-disc" value="0"></div></div></div>' +
    '<div class="mo-field-row"><span class="mo-field-lbl">Category</span><div class="mo-field-val"><select id="cpl-cat"><option value="">All categories</option>' + _catsAll().map(function (c) { return '<option>' + Safe.esc(c) + '</option>'; }).join('') + '</select></div></div></div>',
    function cplGo() {
      if (_srv()) {                                   // a base pricelist's prices are read from the server first
        var bsel = document.getElementById('cpl-pl').value;
        if (bsel && !MastersSrv.plReady(bsel)) { MastersSrv.plWith(bsel, cplGo); return; }
      }
      var custSel = document.getElementById('cpl-cust').value, custName = '';
      if (custSel === '__new__') custName = document.getElementById('cpl-name').value.trim();
      else { var c = DB.customers.find(function (cu) { return _same(cu.id, custSel); }); custName = c ? c.name : ''; }
      if (!custName) { toast('Select a customer or enter a name.', 'warning'); return; }
      var d = SU.parsePrice(document.getElementById('cpl-disc').value);
      if (d === null) d = 0;
      if (isNaN(d)) { toast('Discount must be a number.', 'warning'); return; }
      if (d < 0 || d > 80) { toast('Discount must be between 0 and 80%.', 5000, 'warning'); return; }
      var disc = d;
      var mk = SU.parsePrice(document.getElementById('cpl-mk').value);
      if (mk === null || isNaN(mk) || mk < 0 || mk > 500) { toast('Enter the margin % on cost (0 to 500). The customer must not get your buying prices.', 5000, 'warning'); return; }
      var sell = function (v) { return Math.round(v * (1 + mk / 100) * 100) / 100; };
      var selId = document.getElementById('cpl-pl').value, cat = document.getElementById('cpl-cat').value;
      var base = selId ? DB.pricelists.find(function (pl) { return _same(pl.id, selId); }) : null;
      if (selId && !base) { toast('The chosen base price list no longer exists.', 'warning'); return; }
      var ref = base ? base.prices : DB.prices;
      var prods = activeProducts().filter(function (p) { return !cat || _same(p.cat, cat); });
      var rows = [['#', 'Product', 'Category', 'Specification', 'Size', 'Unit'].concat(ab.map(function (b) { return b.n + ' List (₹)'; })).concat(['Avg list (₹)', 'Disc %', 'Net (₹)'])], sr = 1;
      prods.forEach(function (p) {
        var vals = ab.map(function (b) { var v = ref[SU.priceKey(b.id, p.id)]; return v > 0 ? sell(Number(v)) : ''; }), nums = vals.filter(function (v) { return v !== ''; });
        var avg = nums.length ? Math.round(nums.reduce(function (a, b) { return a + b; }, 0) / nums.length * 100) / 100 : '';
        rows.push([sr++, p.n, p.cat, p.spec || '', p.size || '', p.unit || 'Nos'].concat(vals).concat([avg, disc, avg === '' ? '' : Math.round(avg * (1 - disc / 100) * 100) / 100]));
      });
      downloadCSV('CustomerPricelist_' + safeFileName(custName) + '_' + today() + '.csv', rows);
      closeMo(); toast('Customer price list exported for ' + custName + ' (' + disc + '% discount' + (base ? ', base: ' + base.name : '') + ')');
    }, { ok: 'Export CSV', width: '540px', tall: false });
}

/* ── exports / print (visible rows) ─────────────────────────────── */
function exportPricelistCSV() { if (!_need('edit_masters')) return;
  var brand = _plBrandOk(), list = visibleProducts();
  var rows = [['Sr.', 'Product', 'Category', 'Specification', 'Size', 'Unit', 'Min Price (₹)', 'Max Price (₹)', 'Avg Price (₹)', 'Brands available']], sr = 1;
  list.forEach(function (p) { var st = _plStats(p.id, brand); rows.push([sr++, p.n, p.cat, p.spec || '', p.size || '', p.unit || 'Nos', st ? st.min : '', st ? st.max : '', st ? st.avg : '', st ? st.cnt : 0]); });
  downloadCSV('StandardPricelist_' + (brand ? safeFileName((gB(brand) || {}).n || 'brand') + '_' : '') + today() + '.csv', rows);
  toast('Price list exported - ' + list.length + ' products');
}
/* Print window. The page is built with Safe.esc on EVERY field (company, product, spec, brand ...), carries its own
   Content-Security-Policy (no script of any kind can run in it) and has no inline handler: the Print button is wired from here. */
function printPricelist() { if (!_need('edit_masters')) return;
  var brand = _plBrandOk(), list = visibleProducts(), ab = aB();
  var tr = list.map(function (p, i) {
    var st = _plStats(p.id, brand);
    var cover = st ? Safe.esc(st.cnt + ' brand' + (st.cnt > 1 ? 's' : '')) : '<span class="unp">Unpriced</span>';   // literal markup, no data
    return '<tr><td class="c">' + Safe.num(i + 1) + '</td><td><b>' + Safe.esc(p.n) + '</b></td><td>' + Safe.esc(p.cat || '') + '</td><td>' + Safe.esc([p.spec, p.size].filter(Boolean).join(' · ')) + '</td><td class="c">' + Safe.esc(p.unit || 'Nos') + '</td>' +
      '<td class="r"><b>' + (st ? '₹' + Safe.esc(fmtm(st.avg)) : '—') + '</b></td><td class="r">' + (st ? '₹' + Safe.esc(fmtm(st.min)) : '—') + '</td><td class="r">' + (st ? '₹' + Safe.esc(fmtm(st.max)) : '—') + '</td><td class="c">' + cover + '</td></tr>';
  }).join('');
  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; img-src data:">' +
    '<title>' + Safe.esc((CO.name || '') + ' - Standard Price List') + '</title><style>' +
    'body{font-family:Arial,sans-serif;font-size:12px;margin:0;padding:24px;color:#1d1d1f}h1{font-size:20px;margin:0 0 2px}.sub{font-size:12px;color:#666;margin-bottom:16px}' +
    'table{width:100%;border-collapse:collapse}th{background:#f2f2f2;padding:7px 8px;text-align:left;font-size:10px;text-transform:uppercase;border-bottom:2px solid #ddd}td{padding:6px 8px;border-bottom:1px solid #e5e5e5}.r{text-align:right}.c{text-align:center}#pl-print-btn{background:#714b67;color:#fff;border:0;border-radius:4px;padding:8px 18px;font-size:13px;font-weight:600;cursor:pointer}#pl-print-btn:hover{background:#5d3d55}#pl-print-btn:focus-visible{outline:2px solid #1d1d1f;outline-offset:2px}' +
    'tr{break-inside:avoid;page-break-inside:avoid}td:nth-child(2),td:nth-child(3),td:nth-child(4){overflow-wrap:anywhere}.unp{color:#c42424}.foot{margin-top:14px;font-size:10px;color:#777;border-top:1px solid #ddd;padding-top:8px}@media print{@page{margin:15mm;size:A4 landscape}.no-print{display:none}}</style></head><body>' +
    '<div style="display:flex;justify-content:space-between"><div><h1>Standard Price List' + (brand ? ' - ' + Safe.esc((gB(brand) || {}).n || '') : '') + (_plCat ? ' - ' + Safe.esc(_fl(_plCat).join(', ')) : '') + '</h1><div class="sub">' + Safe.esc([CO.name, CO.address, CO.phone, CO.email, fmtDate(today())].filter(function (x) { return x && String(x).trim(); }).join(' · ')) + (String(_plFilter || '').trim() ? ' · filtered: ' + Safe.esc(String(_plFilter).trim()) : '') + '</div></div>' +
    '<button class="no-print" id="pl-print-btn">Print / Save PDF</button></div>' +
    '<table><thead><tr><th>#</th><th>Product</th><th>Category</th><th>Technical Specification</th><th>Unit</th><th class="r">Avg price</th><th class="r">Min</th><th class="r">Max</th><th class="c">Brands</th></tr></thead><tbody>' + tr + '</tbody></table>' +
    '<div class="foot">' + Safe.num(list.length) + ' products · ' + Safe.num(ab.length) + ' active brands · all prices in ₹ (INR) per unit, ex-GST · internal use only' + (CO.phone || CO.email ? '<br>' + Safe.esc([CO.name, CO.phone, CO.email].filter(Boolean).join(' · ')) : '') + '</div></body></html>';
  var w = window.open('', '_blank', 'width=1200,height=800');
  if (!w) { toast('Allow pop-ups to print.', 'warning'); return; }
  w.document.write(html); w.document.close();
  var pb = w.document.getElementById('pl-print-btn');
  if (pb) pb.addEventListener('click', function () { w.print(); });
  try { w.opener = null; } catch (e) { /* ignore */ }
}

/* ══ Add products and prices by lines (owner 2026-12-09) ══════════════════════════════════════════════════════════════════════
   One line = one product + brand + part code + price. Category and brand come from the masters (dropdowns, nothing is typed twice).
   The same product (same name and category) on several lines is ONE product: its first line per brand is the main price, further
   lines of that brand are models with a part code. A name that already exists gets its new prices added (nothing is overwritten).
   "Duplicate" copies a line. One Save checks every line first; a line with a problem is marked and nothing is half-saved. */
var _PLN_START = 3;
function _plnBlank() { return { cat: '', name: '', spec: '', unit: 'Nos', bid: '', code: '', price: '' }; }
function _plnEmpty(r) { return !r.name && !r.spec && !r.code && !r.price && !r.cat && !r.bid; }
function _plnCatKnown(c) { return _catsAll().filter(function (x) { return String(x).toLowerCase() === String(c || '').toLowerCase(); })[0] || ''; }
function _plnProductByName(n) { var k = String(n || '').trim().toLowerCase(); return DB.products.filter(function (p) { return String(p.n || '').trim().toLowerCase() === k; })[0] || null; }
/* Check the lines. Answers { errs: { lineIndex: 'message' }, groups: [ { name, cat, spec, unit, existing, rows: [{bid, code, v}], lines: [index] } ] } */
function _plnCheck(rows) {
  var errs = {}, groups = [], byKey = Object.create(null), seenCode = Object.create(null), models = _bprModels();
  var bad = function (i, m) { if (!errs[i]) errs[i] = m; };
  rows.forEach(function (r, i) {
    if (_plnEmpty(r)) return;
    var name = String(r.name || '').trim().replace(/\s+/g, ' '), cat = _plnCatKnown(r.cat), br = gB(r.bid), code = String(r.code || '').trim(), v = SU.parsePrice(r.price);
    if (!name) return bad(i, 'Type the product name.');
    if (name.length > 120 || /[<>"]/.test(name)) return bad(i, 'Product name: at most 120 characters, without < > or quotes.');
    if (!cat) return bad(i, 'Choose the category (the list comes from the masters).');
    if (!br || !br.on) return bad(i, 'Choose the brand (the list comes from the masters).');
    if (v === null || isNaN(v) || v <= 0) return bad(i, 'Type the price (more than 0).');
    if (v > _PRICE_MAX) return bad(i, _PRICE_RANGE);
    if (/[<>"]/.test(code) || code.length > 80) return bad(i, 'Part code: at most 80 characters, without < > or quotes.');
    if (String(r.spec || '').length > 300 || /[<>]/.test(r.spec || '')) return bad(i, 'Technical specification: at most 300 characters, without < or >.');
    var ex = _plnProductByName(name);
    if (ex && _plnCatKnown(ex.cat) !== cat && String(ex.cat || '').toLowerCase() !== cat.toLowerCase()) return bad(i, SU.qt(name) + ' already exists in the category ' + (ex.cat || 'none') + '. Use that category, or another name.');
    var key = name.toLowerCase(), g = byKey[key];
    if (g && g.cat !== cat) return bad(i, SU.qt(name) + ' is on another line with a different category.');
    if (!g) { g = byKey[key] = { name: ex ? ex.n : name, cat: ex ? (ex.cat || cat) : cat, spec: String(r.spec || '').trim(), unit: r.unit || 'Nos', existing: ex, rows: [], lines: [], first: i }; groups.push(g); }
    else if (!ex) {
      if (String(r.spec || '').trim() && g.spec && String(r.spec).trim() !== g.spec) return bad(i, 'Technical specification differs from line ' + (g.first + 1) + '. One product has one specification.');
      if (r.unit && g.unit && r.unit !== g.unit) return bad(i, 'Unit differs from line ' + (g.first + 1) + '. One product has one unit.');
      if (!g.spec) g.spec = String(r.spec || '').trim();
    }
    var have = ex ? _bprRowsOf(ex) : [], brandRows = have.filter(function (h) { return _same(h.bid, r.bid); }).concat(g.rows.filter(function (h) { return _same(h.bid, r.bid); }));
    if (brandRows.length) {
      if (!models) return bad(i, br.n + ' already has a price for ' + g.name + '. One price per brand until the database update is applied.');
      if (!code) return bad(i, br.n + ' already has a price for ' + g.name + '. Type a part code / model no for this second price, or change the first one in Edit prices.');
      if (brandRows.some(function (h) { return String(h.code || '').toLowerCase() === code.toLowerCase(); })) return bad(i, br.n + ' already has ' + g.name + ' with the code ' + code + '. Use Edit prices to change it.');
    }
    g.rows.push({ bid: r.bid, code: code, v: Math.round(v * 100) / 100 }); g.lines.push(i);
  });
  return { errs: errs, groups: groups };
}
function _plnRowHtml(r, i, msg) {
  var cats = _catsAll().filter(function (c) { return c !== SU.UNCAT; }), brands = aB();
  var sel = function (cls, label, opts, cur, blank) { return '<select class="' + cls + '" aria-label="' + label + ' of line ' + (i + 1) + '"><option value="">' + blank + '</option>' + opts + '</select>'; };
  var catOpts = cats.map(function (c) { return '<option' + (String(c).toLowerCase() === String(r.cat || '').toLowerCase() ? ' selected' : '') + '>' + Safe.esc(c) + '</option>'; }).join('');
  var brOpts = brands.map(function (b) { return '<option value="' + Safe.esc(b.id) + '"' + (String(b.id) === String(r.bid) ? ' selected' : '') + '>' + Safe.esc(b.n) + '</option>'; }).join('');
  var unitOpts = DB.units.map(function (u) { return '<option' + ((r.unit || 'Nos') === u ? ' selected' : '') + '>' + Safe.esc(u) + '</option>'; }).join('');
  var ico = function (n) { return typeof svgIcon === 'function' ? svgIcon(n, 14) : ''; };
  return '<tr class="pln-row' + (msg ? ' pln-bad' : '') + '" data-i="' + i + '">' +
    '<td class="pln-n tx-m tx-xs" data-l="Line">' + (i + 1) + '</td>' +
    '<td class="pln-c pln-c-cat" data-l="Category *">' + sel('pln-cat', 'Category', catOpts, r.cat, 'Category') + '</td>' +
    '<td class="pln-c pln-c-name" data-l="Product name *"><input class="pln-name" maxlength="120" autocomplete="off" aria-label="Product name of line ' + (i + 1) + '" placeholder="Product name" value="' + Safe.esc(r.name) + '"></td>' +
    '<td class="pln-c pln-c-spec" data-l="Technical specification"><input class="pln-spec" maxlength="300" aria-label="Technical specification of line ' + (i + 1) + '" placeholder="Technical specification" value="' + Safe.esc(r.spec) + '"></td>' +
    '<td class="pln-c pln-c-unit" data-l="Unit">' + sel('pln-unit', 'Unit', unitOpts, r.unit, 'Unit').replace('<option value="">Unit</option>', '') + '</td>' +
    '<td class="pln-c pln-c-brand" data-l="Brand *">' + sel('pln-brand', 'Brand', brOpts, r.bid, 'Brand') + '</td>' +
    '<td class="pln-c pln-c-code" data-l="Part code / Model no"><input class="pln-code" maxlength="80" aria-label="Part code of line ' + (i + 1) + '" placeholder="Part code / Model no" value="' + Safe.esc(r.code) + '"></td>' +
    '<td class="pln-c pln-c-price" data-l="Price ₹ *"><input class="pln-price" type="text" inputmode="decimal" aria-label="Price of line ' + (i + 1) + '" placeholder="0.00" value="' + Safe.esc(r.price) + '" onkeydown="plnKey(event,' + i + ')"></td>' +
    '<td class="pln-act"><button type="button" class="btn btn-secondary btn-sm" onclick="plnDup(' + i + ')" aria-label="Duplicate line ' + (i + 1) + '" title="Duplicate this line (change the brand, part code and price)">' + ico('clone') + '</button>' +
    '<button type="button" class="btn btn-secondary btn-sm" onclick="plnDel(' + i + ')" aria-label="Remove line ' + (i + 1) + '" title="Remove this line">' + ico('trash') + '</button></td></tr>' +
    (msg ? '<tr class="pln-msg"><td></td><td colspan="8" class="pln-err" role="alert">' + Safe.esc(msg) + '</td></tr>' : '');
}
function _plnPaint(rows, errs) {
  var body = document.getElementById('pln-body'); if (!body) return;
  body.innerHTML = Safe.raw(rows.map(function (r, i) { return _plnRowHtml(r, i, errs && errs[i]); }).join(''));
  plnCount(rows);
}
/* "N lines filled" follows every keystroke and every list change, not only the add / remove buttons */
function plnCount(rows) {
  var c = document.getElementById('pln-count'); if (!c) return;
  var n = (rows && rows.length !== undefined ? rows : _plnRead()).filter(function (r) { return !_plnEmpty(r); }).length;
  c.textContent = n + ' line' + (n === 1 ? '' : 's') + ' filled';
}
function _plnRead() {
  var out = [];
  document.querySelectorAll('#pln-body tr.pln-row').forEach(function (tr) {
    var g = function (c) { var el = tr.querySelector(c); return el ? String(el.value || '') : ''; };
    out.push({ cat: g('.pln-cat'), name: g('.pln-name'), spec: g('.pln-spec'), unit: g('.pln-unit') || 'Nos', bid: g('.pln-brand'), code: g('.pln-code'), price: g('.pln-price') });
  });
  return out;
}
function plnAdd(n) { var rows = _plnRead(); for (var k = 0; k < (n || 1); k++) rows.push(_plnBlank()); _plnPaint(rows); var i = rows.length - (n || 1), tr = document.querySelector('#pln-body tr[data-i="' + i + '"] .pln-cat'); if (tr && tr.focus) tr.focus(); }
function plnDup(i) {
  var rows = _plnRead(), r = rows[i]; if (!r) return;
  var c = Object.assign({}, r, { code: '', price: '' });                    /* same product, another brand or model: the part code and the price are new */
  rows.splice(i + 1, 0, c); _plnPaint(rows);
  var el = document.querySelector('#pln-body tr[data-i="' + (i + 1) + '"] .pln-brand'); if (el && el.focus) el.focus();
}
function plnDel(i) { var rows = _plnRead(); rows.splice(i, 1); if (!rows.length) rows.push(_plnBlank()); _plnPaint(rows); }
function plnKey(e, i) { if (e && e.key === 'Enter') { e.preventDefault(); if (i === _plnRead().length - 1) plnAdd(1); else { var n = document.querySelector('#pln-body tr[data-i="' + (i + 1) + '"] .pln-cat'); if (n && n.focus) n.focus(); } } }
function openPriceLines() { if (!_need('edit_masters')) return;
  var noB = !aB().length, noC = !_catsAll().filter(function (c) { return c !== SU.UNCAT; }).length;
  if (noB || noC) {                                          /* say what is missing and open the place that fixes it */
    var tab = noB ? 'brands' : 'cats', what = noB && noC ? 'an active brand and a category' : noB ? 'an active brand' : 'a category';
    var m = 'Add ' + what + ' in the Master Table first.';
    if (typeof toastEMS === 'function') toastEMS(m, 'warning', 8000, [{ label: noB ? 'Open Brands' : 'Open Categories', fn: function () { switchMTab(tab); } }]); else toast(m, 5000, 'warning');
    return;
  }
  var rows = []; for (var k = 0; k < _PLN_START; k++) rows.push(_plnBlank());
  openDlg('Add products and prices',
    '<div class="mo-section"><div class="flex ic g2 mb2 wrap"><span class="tx-xs tx-m" id="pln-count" style="margin-left:auto"></span></div>' +
    '<div class="tbl-scroll"><table class="pln-tbl o_list_table"><thead><tr><th scope="col">#</th><th scope="col">Category *</th><th scope="col">Product name *</th><th scope="col">Technical specification</th><th scope="col">Unit</th><th scope="col">Brand *</th><th scope="col">Part code / Model no</th><th scope="col" title="Required">Price ₹ *</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody id="pln-body" oninput="plnCount()" onchange="plnCount()"></tbody></table></div>' +
    '<div class="mt2 flex g2"><button type="button" class="btn btn-secondary btn-sm" onclick="plnAdd(1)">' + _ico('plus') + 'Add line</button><button type="button" class="btn btn-secondary btn-sm" onclick="plnAdd(5)">' + _ico('plus') + 'Add 5 lines</button></div></div>',
    function okLines() { plnSave(); }, { width: '1180px' });
  _plnPaint(rows);
  _plnEscGuard();
}
/* Esc on the grid with typed lines asks first; the dialog's own Esc handler sits on the document, so this one (on the dialog) runs before it */
function _plnEscGuard() {
  var mo = document.getElementById('mo'); if (!mo || mo._plnEsc || typeof mo.addEventListener !== 'function') return;
  mo._plnEsc = 1;
  mo.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && document.getElementById('pln-body') && !(typeof askOpen === 'function' && askOpen())) { e.preventDefault(); plnSave(); return; }          // Ctrl+Enter saves the lines
    if (e.key !== 'Escape' || !document.getElementById('pln-body') || (typeof askOpen === 'function' && askOpen())) return;
    var n = _plnRead().filter(function (r) { return !_plnEmpty(r); }).length; if (!n) return;
    e.preventDefault(); e.stopPropagation();
    askConfirm(n + (n === 1 ? ' line is' : ' lines are') + ' filled and not saved. Close the window and drop ' + (n === 1 ? 'it' : 'them') + '?', { title: 'Close without saving', okLabel: 'Close and drop', danger: true }, function () { closeMo(); });
  });
}
/* the first line with a problem: the focus goes to the box the message is about */
function _plnFocusBad(errs) {
  var first = Object.keys(errs).map(Number).sort(function (a, b) { return a - b; })[0]; if (first === undefined) return;
  var m = String(errs[first]), tr = document.querySelector('#pln-body tr[data-i="' + first + '"]'); if (!tr) return;
  var cls = /^Choose the category|in the category|different category/.test(m) ? '.pln-cat' : /^Choose the brand/.test(m) ? '.pln-brand' : /^(Type the price|Price must)/.test(m) ? '.pln-price' : /^Unit differs/.test(m) ? '.pln-unit' : /^Technical specification/.test(m) ? '.pln-spec' : /code/i.test(m) ? '.pln-code' : '.pln-name';
  var f = tr.querySelector(cls) || tr.querySelector('.pln-name'); if (f && f.focus) f.focus();
}
function plnSave(given) {
  if (!_need('edit_masters')) return;
  var rows = given || _plnRead(), res = _plnCheck(rows), bad = Object.keys(res.errs);
  if (bad.length) { _plnPaint(rows, res.errs); _plnFocusBad(res.errs); toast(bad.length + (bad.length === 1 ? ' line needs' : ' lines need') + ' a fix (marked in red). Nothing was saved.', 'warning'); return; }
  if (!res.groups.length) { toast('Fill at least one line.', 'warning'); return; }
  var nNew = res.groups.filter(function (g) { return !g.existing; }).length, nPr = res.groups.reduce(function (a, g) { return a + g.rows.length; }, 0);
  var msg = 'Added ' + nNew + (nNew === 1 ? ' product' : ' products') + ' and ' + nPr + (nPr === 1 ? ' price' : ' prices');
  var finish = function () { closeMo(); toast(msg); if (typeof log === 'function') log('Price list lines: ' + msg); go(PAGE); };
  if (_srv()) {                                                                 /* one product after the other; the first problem stops it and says how far it got */
    var saved = 0, run = function (k) {
      if (k >= res.groups.length) { finish(); return; }
      var g = res.groups[k], p = g.existing, prices = [], seen = Object.create(null);
      var next = function (ok) { if (!ok) { var left = rows.filter(function (r, i) { return res.groups.slice(k).some(function (x) { return x.lines.indexOf(i) >= 0; }) || _plnEmpty(r); }); _plnPaint(left.length ? left : [_plnBlank()]); toast(saved + ' of ' + res.groups.length + ' products were saved. The others are still on the screen: fix and save again.', 8000, 'warning'); return; } saved++; run(k + 1); };
      if (!p) {
        g.rows.forEach(function (r) { if (!seen[r.bid]) { seen[r.bid] = 1; prices.push([r.bid, r.v]); } }); prices.rows = g.rows;
        MastersSrv.saveProduct(null, { n: g.name, cat: g.cat, spec: g.spec, size: '', unit: g.unit }, prices).then(function (r) { next(!!r.ok); });
      } else if (MastersSrv.hasModels()) {
        MastersSrv.saveRows(p.id, _bprRowsOf(p).concat(g.rows)).then(function () { next(true); }, function (e) { toast(Store.messageFor(e), 6000, 'error'); next(false); });
      } else {
        MastersSrv.savePrices(g.rows.map(function (r) { return { bid: r.bid, pid: p.id, v: r.v }; }), 'the prices').then(function (ok) { next(!!ok); });
      }
    };
    run(0); return;
  }
  var taken = {}; DB.products.forEach(function (x) { taken[x.id] = 1; });
  var plan = res.groups.map(function (g) { var prod = g.existing || { id: SU.genId('p', taken), n: g.name, cat: g.cat, spec: g.spec, size: '', unit: g.unit, on: 1 }; taken[prod.id] = 1; return { g: g, prod: prod, was: g.existing ? _bprRowsOf(g.existing) : [] }; });
  var keys = []; plan.forEach(function (x) { x.g.rows.forEach(function (r) { keys.push(SU.priceKey(r.bid, x.prod.id)); }); });
  var undoPrices = _priceSnap(keys), saves = plan.filter(function (x) { return x.g.existing; }).map(function (x) { return [x.prod, _saveFields(x.prod, ['codes', 'models'])]; }), before = DB.products.slice();
  if (!commit(function () {
    plan.forEach(function (x) {
      if (!x.g.existing) DB.products.push(x.prod);
      x.g.rows.forEach(function (r) { var k = SU.priceKey(r.bid, x.prod.id); if (DB.prices[k] === undefined) DB.prices[k] = r.v; });
      applyRows(x.prod, x.was.concat(x.g.rows));
    });
  }, function () { DB.products = before; undoPrices(); saves.forEach(function (s) { _restoreFields(s[0], s[1]); }); }, 'the products')) return;
  finish();
}

/* ── product name suggestions in "Add products": the names that already exist (names only), so one product is not made twice ──
   Our own small list: the browser's datalist does not open everywhere. Click or Enter puts the name in the box. */
var _plnSg = { box: null, input: null, at: -1 };
function plnNameMatches(typed) {
  var q = String(typed || '').trim().toLowerCase(); if (!q) return [];
  var seen = Object.create(null), head = [], rest = [];
  DB.products.forEach(function (p) {
    var n = String(p.n || '').trim(), k = n.toLowerCase(), at = k.indexOf(q);
    if (!n || at < 0 || seen[k]) return;
    seen[k] = 1; (at === 0 ? head : rest).push(n);
  });
  var out = head.sort().concat(rest.sort()).slice(0, 8);
  return out.length === 1 && out[0].toLowerCase() === q ? [] : out;
}
function _plnSgClose() { if (_plnSg.box && _plnSg.box.parentNode) _plnSg.box.parentNode.removeChild(_plnSg.box); _plnSg.box = _plnSg.input = null; _plnSg.at = -1; }
function _plnSgPick(name) {
  var el = _plnSg.input; _plnSgClose(); if (!el) return;
  el.value = name; el.dispatchEvent(new Event('input', { bubbles: true })); _plnSgClose(); el.focus();
}
function _plnSgShow(el) {
  var names = plnNameMatches(el.value); _plnSgClose(); if (!names.length) return;
  var box = document.createElement('div'); box.className = 'pln-sg'; box.setAttribute('role', 'listbox'); box.setAttribute('aria-label', 'Existing products');
  names.forEach(function (n) {
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'option'); b.textContent = n;
    b.onmousedown = function (e) { e.preventDefault(); e.stopPropagation(); _plnSgPick(n); };
    box.appendChild(b);
  });
  var r = el.getBoundingClientRect(), h = Math.min(240, names.length * 32 + 8), below = r.bottom + h < innerHeight;
  box.style.left = r.left + 'px'; box.style.width = Math.max(r.width, 220) + 'px';
  box.style.top = (below ? r.bottom + 2 : Math.max(4, r.top - h - 2)) + 'px';
  document.body.appendChild(box); _plnSg.box = box; _plnSg.input = el; _plnSg.at = -1;
}
if (typeof window !== 'undefined' && window.addEventListener && typeof document !== 'undefined' && document.addEventListener) {
  var _plnIsName = function (e) { return !!(e.target && e.target.classList && e.target.classList.contains('pln-name')); };
  document.addEventListener('input', function (e) { if (_plnIsName(e)) _plnSgShow(e.target); });
  document.addEventListener('focusout', function (e) { if (_plnIsName(e)) setTimeout(function () { if (_plnSg.input && document.activeElement !== _plnSg.input) _plnSgClose(); }, 150); });
  /* on window, before the dialog's own Esc guard: Esc closes the list first */
  window.addEventListener('keydown', function (e) {
    if (!_plnSg.box) return;
    var items = _plnSg.box.children;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      _plnSg.at = (_plnSg.at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      for (var k = 0; k < items.length; k++) items[k].classList.toggle('on', k === _plnSg.at);
    } else if (e.key === 'Enter' && _plnSg.at >= 0 && !e.ctrlKey) _plnSgPick(items[_plnSg.at].textContent);
    else if (e.key === 'Escape') _plnSgClose();
    else { if (e.key === 'Tab' || e.key === 'Enter') _plnSgClose(); return; }
    e.preventDefault(); e.stopPropagation();
  }, true);
  window.addEventListener('resize', _plnSgClose);
  window.addEventListener('scroll', function (e) { if (_plnSg.box && e.target !== _plnSg.box) _plnSgClose(); }, true);
  document.addEventListener('click', function (e) { if (_plnSg.box && !_plnIsName(e)) _plnSgClose(); }, true);
}
