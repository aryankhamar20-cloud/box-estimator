'use strict';
/* ═══════════════════════════════════════════════════════════════════
   masters.js - Price Matrix, Masters (brands, categories, units,
   products, BOM templates), BOM template builder, BOM groups.

   Rules followed here
   - Prices are stored as DB.prices["<brandId>_<productId>"]; keys are built
     with SU.priceKey and read with SU.parsePriceKey (never split on "_").
   - Every inline edit works on the record id (data-id), never an array index.
   - Typing in a search box re-renders only the table body, so focus stays.
   - Deleting something that is in use is blocked with a count; brands and
     products can be deactivated (on:0) instead.
═══════════════════════════════════════════════════════════════════ */

/* ── shared dialog helper (restores the default footer on close) ─── */
var _moDefaultFooter = null;      // cloned child nodes of the stock footer (no HTML string is re-parsed)
function _moRememberFooter(mf) { if (_moDefaultFooter === null) _moDefaultFooter = Array.prototype.map.call(mf.childNodes, function (n) { return n.cloneNode(true); }); }
window._moReset = function () {
  var mf = document.getElementById('mo-f');
  if (!mf) return;
  _moRememberFooter(mf);
  if (mf.getAttribute('data-custom')) {
    while (mf.firstChild) mf.removeChild(mf.firstChild);
    _moDefaultFooter.forEach(function (n) { mf.appendChild(n.cloneNode(true)); });
    mf.removeAttribute('data-custom');
  }
  var bx = document.querySelector('.mo-bx'); if (bx) { bx.style.maxWidth = ''; bx.style.maxHeight = ''; }
};
function openDlg(title, body, okFn, o) {
  o = o || {};
  title = String(title == null ? '' : title).replace(/^\s+/, '');       // no leading blank in a dialog title
  openMo(title, body, okFn);
  var mf = document.getElementById('mo-f');
  if (mf) {
    _moRememberFooter(mf);
    mf.setAttribute('data-custom', '1');
    /* o.extra is trusted markup written in code (a Safe.html / Safe.raw value, or a literal built with escaped data); it is never user data */
    mf.innerHTML = Safe.html`<button class="btn btn-secondary" onclick="moDismiss()">${o.cancel || (okFn ? 'Cancel' : 'Close')}</button>${Safe.raw(o.extra || '')}<button class="btn btn-primary" id="mo-ok" onclick="moOk()"${Safe.raw(okFn ? '' : ' style="display:none"')}>${o.ok || 'Save'}</button>`;
  }
  var bx = document.querySelector('.mo-bx');
  if (bx) { if (o.width) bx.style.maxWidth = o.width; if (o.tall !== false) bx.style.maxHeight = '90vh'; }
}

/* Round 2b helpers shared by masters.js, pricelist.js and customers.js.
   - _ico(name): inline SVG from the icon helper of app.js (no glyph icons in these pages)
   - _askDel(): the Odoo-style confirm for a delete (danger button with a clear label). It honours the company setting
     "confirm before delete" (CO.confirmDelete === false: no question). Other confirmations always ask.
   - _rowActs(): icon buttons (wide) + actions menu (phone) through rowActions() of app.js; plain buttons when it is not there. */
function _ico(name, size) { return typeof svgIcon === 'function' ? svgIcon(name, size) : ''; }
function _askDel(message, okLabel, onYes, title) {
  if (typeof CO === 'object' && CO && CO.confirmDelete === false) { onYes(); return; }
  askConfirm(message, { title: title || 'Delete', okLabel: okLabel || 'Delete', danger: true }, onYes);
}
/* list = [{i: icon, l: label (text, escaped here), f: function NAME written in our code, c: css class, t: visible text next to the icon}] */
function _rowActs(id, list, label) {
  /* only the administrator deletes masters: no Delete button for a role that would only be refused */
  if (typeof _userCan === 'function' && !_userCan('delete_masters')) list = list.filter(function (a) { return !/^del(Brand|Prod|BomTmpl)$/.test(String(a.f)); });
  if (typeof rowActions === 'function') return rowActions(id, list, label);
  return '<div class="row-acts">' + list.filter(function (a) { return /^[A-Za-z_$][\w$]*$/.test(String(a.f)); }).map(function (a) {
    return '<button type="button" class="btn btn-secondary btn-sm' + (a.c ? ' ' + Safe.attr(a.c) : '') + '" data-id="' + Safe.attr(id) + '" onclick="event.stopPropagation();' + Safe.raw(a.f) + '(this.dataset.id)" title="' + Safe.attr(a.l) + '" aria-label="' + Safe.attr(a.l) + '">' + (a.t ? Safe.esc(a.t) : Safe.esc(a.l)) + '</button>';
  }).join('') + '</div>';
}
/* sortable header: a button inside the th, aria-sort on the th (same pattern as the Quotes list). which = 'brands' | 'products' */
var MSORT = { brands: { col: '', dir: 1, ok: ['n', 'cat', 'prices'] }, products: { col: '', dir: 1, ok: ['n', 'cat', 'unit', 'prices'] } };
function _mTh(which, col, label, cls, style) {
  var s = MSORT[which], on = s.col === col, st = on ? (s.dir > 0 ? 'ascending' : 'descending') : 'none';
  return '<th scope="col"' + (cls ? ' class="' + Safe.attr(cls) + '"' : '') + (style ? ' style="' + Safe.attr(style) + '"' : '') + ' aria-sort="' + st + '"><button type="button" class="th-sort' + (on ? ' on' : '') + '" data-w="' + Safe.attr(which) + '" data-c="' + Safe.attr(col) + '" onclick="mSort(this.dataset.w,this.dataset.c)">' + Safe.esc(label) + '<span class="th-arrow" aria-hidden="true"></span></button></th>';
}
function mSort(which, col) {
  var s = Object.prototype.hasOwnProperty.call(MSORT, which) ? MSORT[which] : null;
  if (!s || s.ok.indexOf(col) < 0) return;
  if (s.col === col) { if (s.dir > 0) s.dir = -1; else { s.col = ''; s.dir = 1; } } else { s.col = col; s.dir = 1; }   // asc, desc, then back to the natural order
  go('masters');
  setTimeout(function () { var b = document.querySelector('#cnt button.th-sort[data-w="' + which + '"][data-c="' + col + '"]'); if (b && b.focus) b.focus(); }, 0);
}
function _mSorted(list, which, keyFn) {
  var s = MSORT[which]; if (!s.col) return list;
  var memo = Object.create(null), out = list.slice();
  out.sort(function (a, b) { var x = keyFn(a, s.col), y = keyFn(b, s.col); return s.dir * (x < y ? -1 : x > y ? 1 : 0); });
  return out;
}
/* a number shown the Indian way (12,34,567.5); the stored value stays a plain number */
function _numIN(v) { var n = Number(v); return isFinite(n) ? n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) : String(v == null ? '' : v); }

/* a price box at rest shows two decimals (210.00, 1,250.50), the way the List shows money; the box being typed in shows the plain number */
function _priceBox(v) { var n = Number(v); return isFinite(n) ? n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(v == null ? '' : v); }
/* "1 product", "2 products": the number with the right word (many = the plural when it is not just + s) */
function _nn(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
/* under the title of an empty list: what to do next. total = how many records exist (the filters hide them all); clearCall = a function CALL written in code */
function _emptyMore(total, addLabel, clearCall) {
  if (total) return '<div class="empty-sub">Try a different search, or clear the filters.</div><button type="button" class="btn btn-secondary mt2" onclick="' + clearCall + '">Clear filters</button>';
  if (typeof _userCan === 'function' && !_userCan('edit_masters')) return '';
  var fn = { 'Add brand': 'addBrand()', 'Add category': 'addCat()', 'Add unit': 'addUnit()', 'Add product': 'addProduct()' }[addLabel];
  return '<div class="empty-sub">Add the first one.</div>' + (fn ? '<button type="button" class="btn btn-secondary mt2" onclick="' + fn + '">' + _ico('plus') + Safe.esc(addLabel) + '</button>' : '');
}
/* I-B01: changing a price is ONE action with ONE behaviour in every box and window (Product Manager, Pivot, Matrix, Price Manager, Dashboard card, Edit prices, Set price):
   a change of more than 25% asks first, removing a price asks first, and a removal says what the price was so it can be typed again. */
/* the 25% rule lives in ONE function: SU.isBigChange (js/store-utils.js) */
/* ONE wording for a refused price, and an inline message under the field (not only a toast): aria-invalid + is-invalid, aria-describedby, role=alert, the field gets the focus; typing in it clears the message.
   after = the element the message goes behind (default: the field). Without a DOM that can show it, a toast is the fallback. */
var _PRICE_RANGE = 'Enter a price from 0.01 to 99,99,99,999.99.';
function _fieldGood(el) {
  if (!el || !el.removeAttribute) return;
  if (el.classList) el.classList.remove('is-invalid');
  el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby');
  var d = el._feId && document.getElementById(el._feId); if (d && d.parentNode) d.parentNode.removeChild(d);
  el._feId = null;
}
function _fieldsReset(root) {
  try { Array.prototype.forEach.call((root || document).querySelectorAll('.field-err[data-fe]') || [], function (d) { if (d.parentNode) d.parentNode.removeChild(d); });
    Array.prototype.forEach.call((root || document).querySelectorAll('[aria-invalid="true"]') || [], function (e) { if (e.classList) e.classList.remove('is-invalid'); e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); e._feId = null; }); } catch (e) { /* nothing to reset */ }
}
function _fieldBad(el, msg, after) {
  var host = after || el;
  if (!el || !el.setAttribute || !host || !host.parentNode || typeof document.createElement !== 'function') { toast(msg, 'warning'); return; }
  _fieldGood(el);
  var id = 'fe-' + (_fieldBad.n = (_fieldBad.n || 0) + 1), d = document.createElement('div');
  d.className = 'field-err'; d.id = id; d.setAttribute('role', 'alert'); d.setAttribute('data-fe', '1'); d.textContent = msg;
  host.parentNode.insertBefore(d, host.nextSibling);
  if (el.classList) el.classList.add('is-invalid');
  el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', id); el._feId = id;
  if (el.focus) setTimeout(function () { try { el.focus(); } catch (e) { /* focus is a convenience */ } }, 0);
  if (el.addEventListener) el.addEventListener('input', function clr() { el.removeEventListener('input', clr); _fieldGood(el); });
}
/* the price questions open on Cancel: Enter can never repeat a save by accident (the ask dialog itself puts Save first) */
function _askCancelFirst() { setTimeout(function () { try { var c = document.querySelector('.ask-ov .modal-footer .btn-secondary'); if (c && c.focus) c.focus(); } catch (e) { /* focus is a convenience */ } }, 30); }
function _priceName(bid, pid) { var p = gPr(pid), b = gB(bid); return (p ? p.n : 'this product') + ' (' + (b ? b.n : 'brand') + ')'; }
/* old = the price now (undefined = none), nv = the new price (null = remove it); save() writes it, back() puts the box as it was */
function _priceGuard(bid, pid, old, nv, save, back) {
  if (SU.isBigChange(old, nv)) {
    askConfirm('The price of ' + _priceName(bid, pid) + ' changes from ₹' + _priceBox(old) + ' to ₹' + _priceBox(nv) + ', more than 25%. Save it?', { title: 'Large price change', okLabel: 'Save new price' }, save, back);
    _askCancelFirst();
    return;
  }
  if (nv === null && old !== undefined) {
    askConfirm('Remove the price of ' + _priceName(bid, pid) + ', now ₹' + _priceBox(old) + '? Empty or 0 means no price.', { title: 'Remove price', okLabel: 'Remove price', danger: true }, save, back);
    _askCancelFirst();
    return;
  }
  save();
}
/* a window that saves several prices at once (Edit prices, Set price): the changes of more than 25% and the removals are listed and asked about ONCE; ops = [{ bid, pid, v }] (v null or 0 = remove) */
function _priceGuardMany(ops, save) {
  var lines = [];
  ops.forEach(function (o) {
    var old = DB.prices[SU.priceKey(o.bid, o.pid)], nv = (o.v === null || o.v === 0 || o.v === undefined) ? null : o.v;
    if (nv === null ? old !== undefined : SU.isBigChange(old, nv)) lines.push(_priceName(o.bid, o.pid) + ': ₹' + _priceBox(old) + (nv === null ? ' removed' : ' to ₹' + _priceBox(nv)));
  });
  if (!lines.length) { save(); return; }
  askConfirm('Check before saving (a change of more than 25%, or a removed price): ' + lines.slice(0, 4).join('; ') + (lines.length > 4 ? '; and ' + (lines.length - 4) + ' more' : '') + '. Save the prices?', { title: 'Large price change', okLabel: 'Save prices' }, save);
  _askCancelFirst();
}
function _priceRemovedToast(old, bid, pid, zero) {
  var b = gB(bid), p = gPr(pid);
  toast('Price removed: ' + (b ? b.n : '') + ', ' + (p ? p.n : '') + ' (was ₹' + _priceBox(old) + '). Type it again to put it back.' + (zero ? ' 0 means "no price".' : ''), 8000, 'info');
}
function _q(s) { return String(s == null ? '' : s).toLowerCase(); }
function _same(a, b) { return String(a) === String(b); }
/* Server mode (js/srv-masters.js): the writing functions below hand over to MastersSrv, which saves on the SERVER first and updates the DB.* cache from the
   answer. In local mode (developer PC) _srv() is false and every function behaves exactly as before. */
function _srv() { return typeof MastersSrv !== 'undefined' && MastersSrv.on(); }
/* the answer of a server delete: done -> redraw; "in use" (409) -> the server's own sentence (with the counts) and, where it exists, "deactivate instead" */
function _srvDelDone(r, what, name, deactivateFn) {
  if (r && r.ok) { _prodRedraw(); return; }
  if (r && r.inUse) _blockedDialog(what, name, {}, deactivateFn, r.message);
}
function _saveState(text) { var s = document.getElementById('px-save'); if (s) s.textContent = text; }   // cells and fields that save by themselves (rule 5)
/* the answer of a server save started by an inline edit: show it (call this AFTER any redraw, the redraw empties the title line) */
function _saveAnswer(p) { if (p && typeof p.then === 'function') return p.then(function (ok) { _saveState(ok ? 'Saved' : 'Not saved'); return ok; }); return p; }
function _groupState(text) { var s = document.getElementById('bg-save'); if (s) s.textContent = text; }
function _timer(slot, fn, ms) { _timer.t = _timer.t || {}; clearTimeout(_timer.t[slot]); _timer.t[slot] = setTimeout(fn, ms || 250); }
function activeProducts() { return DB.products.filter(function (p) { return p.on !== 0; }); }
function unitOf(pid) { var p = gPr(pid); return (p && p.unit) || 'Nos'; }
function _catsAll() {
  var c = (DB.product_cats || []).slice();
  DB.products.forEach(function (p) { if (p.cat && c.indexOf(p.cat) < 0) c.push(p.cat); });
  /* a product with no category (older data, a bad import) is shown under "Uncategorised" instead of vanishing from the Price Matrix */
  if (DB.products.some(function (p) { return !p.cat; }) && c.indexOf(SU.UNCAT) < 0) c.push(SU.UNCAT);
  return c;
}
function _catOf(p) { return p && p.cat ? p.cat : SU.UNCAT; }
/* DB plus the unsaved estimates (the one open in the builder and the autosave draft): what they use is "in use" too */
function _usageDb() {
  var drafts = [];
  try { if (typeof BLD === 'object' && BLD && BLD.boms) drafts.push(BLD); } catch (e) { /* ignore */ }
  try {
    var raw = localStorage.getItem(_ckey('draft'));
    var d = raw ? Safe.parseJSON(raw, null) : null;
    if (d && d.bld && d.bld.boms && d.bld !== BLD) drafts.push(d.bld);
  } catch (e) { /* ignore */ }
  return Object.assign({}, DB, { drafts: drafts });
}
function _usageText(u) {
  var parts = [];
  function names(a) { return a.slice(0, 4).join(', ') + (a.length > 4 ? ' +' + (a.length - 4) + ' more' : ''); }
  if (u.boms && u.boms.length) parts.push(u.boms.length + ' BOM template' + (u.boms.length > 1 ? 's' : '') + ' (' + names(u.boms) + ')');
  if (u.quotes && u.quotes.length) parts.push(u.quotes.length + ' saved quote' + (u.quotes.length > 1 ? 's' : '') + ' (' + names(u.quotes) + ')');
  if (u.pricelists && u.pricelists.length) parts.push(u.pricelists.length + ' saved pricelist' + (u.pricelists.length > 1 ? 's' : '') + ' (' + names(u.pricelists) + ')');
  if (u.purchases && u.purchases.length) parts.push(u.purchases.length + ' product order' + (u.purchases.length > 1 ? 's' : '') + ' (' + names(u.purchases) + ')');
  if (u.products && u.products.length) parts.push(u.products.length + ' product' + (u.products.length > 1 ? 's' : '') + ' (' + names(u.products) + ')');
  return parts.join('; ');
}
function _blockedDialog(what, name, u, deactivateFn, serverText) {
  var body = '<div class="alert alert-info"><b>' + Safe.esc(what) + ' "' + Safe.esc(name) + '" is in use</b> and cannot be deleted:<br>' + Safe.esc(serverText != null ? serverText : _usageText(u) + '.') + '</div>' +
    (deactivateFn ? '<p style="margin-top:10px">You can <b>deactivate</b> it instead: it disappears from new dropdowns but stays in existing quotes and templates.</p>' : '');
  window._blockedDeactivate = deactivateFn || null;
  openDlg('Cannot delete', body, deactivateFn ? function () { var f = window._blockedDeactivate; window._blockedDeactivate = null; closeMo(); if (f) f(); } : null, { ok: 'Deactivate instead', cancel: 'Close', width: '520px', tall: false });
}

/* ═══════════════════════════════════════════════════════════════════
   PRICE MATRIX
═══════════════════════════════════════════════════════════════════ */
var pmOnlyMissing = false, pmCat = null, pmLimit = 150;
var PM_PAGE = 150;            // rows shown at once; "Show more" adds this many (Q3-13a)

function _priceSnap(keys) { var saved = keys.map(_savePrice); return function () { saved.forEach(_restorePrice); }; }

function setPrice(bid, pid, val) { if (!_need('edit_masters')) return false;
  if (!bid || !pid) return false;
  var key = SU.priceKey(bid, pid), v = SU.parsePrice(val);
  if (v !== null && (isNaN(v) || v < 0)) return false;
  if (_srv()) return MastersSrv.savePrices([{ bid: bid, pid: pid, v: (v === null || v === 0) ? null : Math.round(v * 100) / 100 }], 'the price');       // a promise: true when the server saved it
  var sv = _savePrice(key);
  return commit(function () { if (v === null || v === 0) delete DB.prices[key]; else DB.prices[key] = Math.round(v * 100) / 100; }, function () { _restorePrice(sv); }, 'the price');
}

function _usedPairs() {
  var used = Object.create(null);
  DB.boms.forEach(function (t) { (t.items || []).forEach(function (it) { used[SU.priceKey(it.bid, it.pid)] = 1; }); });
  return used;
}
function _pmCols() {
  var ab = aB();
  if (pmBrand && !ab.some(function (b) { return _same(b.id, pmBrand); })) pmBrand = '';
  return pmBrand ? ab.filter(function (b) { return _same(b.id, pmBrand); }) : ab;
}
/* a price in a drop-down: whole rupees as before, paise only when the price has them (0.75 must not read as 1) */
function _fmtPrice(v) { return (+v % 1 === 0) ? fmt(v) : fmtm(v); }
function _pmProducts() {
  var q = _q(pmFilter);
  return activeProducts().filter(function (p) { return !q || _q(p.n + ' ' + p.cat + ' ' + p.spec + ' ' + p.size + ' ' + productNo(p) + ' ' + _partCodes(p)).indexOf(q) >= 0; });
}
/* A group shows only the brands that have a price (owner 2026-12-07). Prices a box needs but does not have are counted on a
   button beside the group; the "used in a box but no price" filter shows those brands. A group with nothing shows them all. */
var pmAllBrands = false;
function _pmShownCols(cols, ps, used) {
  if (pmAllBrands || cols.length <= 1) return cols;
  var some = cols.filter(function (b) { return ps.some(function (p) { var k = SU.priceKey(b.id, p.id); return pmOnlyMissing ? used[k] && DB.prices[k] === undefined : DB.prices[k] !== undefined; }); });
  return some.length ? some : cols;
}
/* prices a box needs in this group whose brand column is not on screen */
function _pmHiddenNeed(cols, shown, ps, used) {
  var n = 0;
  cols.forEach(function (b) { if (shown.indexOf(b) >= 0) return; ps.forEach(function (p) { var k = SU.priceKey(b.id, p.id); if (used[k] && DB.prices[k] === undefined) n++; }); });
  return n;
}
function pmToggleBrands() { pmAllBrands = !pmAllBrands; pmRefresh(); }
/* One pass over the prices (O(n)), the key split by the prefix index of SU.makePriceParser. */
function _pmStatsHtml() {
  var used = _usedPairs(), missing = 0;
  Object.keys(used).forEach(function (k) { if (DB.prices[k] === undefined) missing++; });
  return missing ? '' : '<span class="badge badge-success">All BOM items priced</span>';
}
/* the groups [{cat, ps}] that have at least one product after the search / brand / "used but unpriced" filters */
function _pmGroups(cols, used) {
  var prods = _pmProducts(), byCat = Object.create(null), groups = [];
  prods.forEach(function (p) { var c = _catOf(p); (byCat[c] || (byCat[c] = [])).push(p); });
  _catsAll().forEach(function (cat) {
    var ps = byCat[cat]; if (!ps) return;
    if (pmOnlyMissing) ps = ps.filter(function (p) { return cols.some(function (b) { var k = SU.priceKey(b.id, p.id); return used[k] && DB.prices[k] === undefined; }); });
    if (ps.length) groups.push({ cat: cat, ps: ps });
  });
  return groups;
}
/* which category is on screen: a chosen one, or "*" = all (paged) when nothing was chosen */
function _pmEffectiveCat() {
  return pmCat !== null ? pmCat : '*';
}
function _pmCell(b, p, used, cheap) {
  var k = SU.priceKey(b.id, p.id), v = DB.prices[k], has = v !== undefined, isUsed = used[k], miss = !has && isUsed, low = !!(cheap && cheap.bids[String(b.id)]);
  /* data-used marks EVERY pair a template uses, so the red outline can come back when its price is cleared later */
  return '<td class="pm-cell ' + (has ? 'has' : 'miss') + (low ? ' pl-cheapest' : '') + '"' + (isUsed ? ' data-used="1"' : '') + '>' +
    '<input type="text" inputmode="decimal" class="pm-i" value="' + (has ? Safe.esc(_priceBox(v)) : '') + '" placeholder="&mdash;" data-b="' + Safe.esc(b.id) + '" data-p="' + Safe.esc(p.id) + '" ' +
    'aria-label="' + Safe.esc(b.n + ', ' + p.n + ', price per ' + (p.unit || 'Nos')) + '" ' +
    'title="' + Safe.esc(b.n + ' x ' + p.n + ' (₹ per ' + (p.unit || 'Nos') + ')' + (miss ? ' - used in a BOM, no price' : '') + (low ? ' - cheapest brand' : '')) + '" ' +
    'onfocus="pmFocus(this)" onblur="pmBlur(this)" onchange="pmCellChange(this)" onpaste="pmPaste(event,this)"></td>';
}
/* with many brands a row is wide: show fewer rows at a time so the page stays quick (about 3000 boxes) */
function _pmStep(ncols) { return Math.max(25, Math.min(PM_PAGE, Math.floor(3000 / Math.max(1, ncols)))); }
function _pmBodyHtml() {
  var cols = _pmCols(), used = _usedPairs();
  if (!DB.products.length || !aB().length) {
    return '<div class="empty o_card"><div class="empty-title">' + (!DB.products.length ? 'No products yet' : 'No active brands') + '</div><div class="empty-sub">Add brands and products in the Master Table first, or import them from CSV (Master Table &gt; Quick actions).</div><button class="btn btn-secondary mt2" onclick="go(\'masters\')">Open Masters</button></div>';
  }
  var groups = _pmGroups(cols, used), eff = _pmEffectiveCat();
  var chips = '';   // the category is chosen in Filter, in the title line (rule 23)
  var shown = eff === '*' ? groups : groups.filter(function (g) { return _same(g.cat, eff); });
  if (!shown.length) {
    return chips + '<div class="empty o_card"><div class="empty-title">No products match' + (eff !== '*' ? ' in ' + Safe.esc(eff) : '') + '</div>' +
      (pmFilter || pmBrand || pmOnlyMissing ? '<div class="empty-sub">Try a different search, or clear the filters.</div>' : '') +
      (eff !== '*' && groups.length ? '<button class="btn btn-secondary mt2" data-c="*" onclick="pmCatSet(this.dataset.c)">Search all categories</button>' : '') +
      (pmFilter || pmBrand || pmOnlyMissing ? ' <button type="button" class="btn btn-secondary mt2" onclick="pmClearSearch()">Clear filters</button>' : '') + '</div>';
  }
  var step = _pmStep(cols.length), budget = Math.ceil(pmLimit * step / PM_PAGE), total = shown.reduce(function (s, g) { return s + g.ps.length; }, 0), out = '', rows = 0;
  shown.forEach(function (g) {
    if (budget <= 0) return;
    var ps = g.ps.length > budget ? g.ps.slice(0, budget) : g.ps;
    budget -= ps.length; rows += ps.length;
    var gc = _pmShownCols(cols, g.ps, used);
    out += '<div class="mb4"><div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><span class="pm-cat-ttl">' + Safe.esc(g.cat) + '</span><span class="tx-xs tx-m">' + g.ps.length + ' product' + (g.ps.length > 1 ? 's' : '') + ' · ' + (gc.length < cols.length ? gc.length + ' of ' + cols.length : cols.length) + ' brand' + (cols.length > 1 ? 's' : '') + '</span>' +
      (gc.length < cols.length || (pmAllBrands && cols.length > 1) ? '<button type="button" class="btn btn-secondary btn-sm" onclick="pmToggleBrands()">' + (pmAllBrands ? 'Only brands with a price' : 'Show all brands') + '</button>' : '') +
      (_pmHiddenNeed(cols, gc, g.ps, used) ? '<button type="button" class="btn btn-secondary btn-sm text-danger" onclick="pmFlipMissing()" title="A box template uses these, but they have no price">' + Safe.num(_pmHiddenNeed(cols, gc, g.ps, used), 0) + ' needed price missing</button>' : '') + '</div>' +
      '<div class="pm pm-wrap"><table class="pm-table"><thead><tr><th scope="col" class="pm-prodh">Product / Spec <span class="tx-xs tx-m">(price per unit)</span></th>' +
      gc.map(function (b) { return '<th scope="col" class="pm-hd">' + Safe.esc(b.n) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      ps.map(function (p) {
        return '<tr><th scope="row" class="pm-prodc"><div class="fw6 tx-sm">' + Safe.esc(p.n) + ' <span class="badge badge-secondary tx-cap pm-unit">/ ' + Safe.esc(p.unit || 'Nos') + '</span></div><div class="tx-xs tx-m">' + Safe.esc([p.spec, p.size].filter(Boolean).join(' · ')) + '</div></th>' +
          Safe.raw((function (ch) { return gc.map(function (b) { return _pmCell(b, p, used, ch); }).join(''); })(SU.cheapestBrands(DB.prices, gc.map(function (b) { return b.id; }), p.id))) + '</tr>';      /* REVIEW triaged: _pmCell escapes every value */
      }).join('') + '</tbody></table></div></div>';
  });
  if (rows < total) {
    out += '<div class="flex ic g2 mb3"><span class="tx-sm tx-m">Showing ' + rows + ' of ' + total + ' products.</span>' +
      '<button class="btn btn-secondary" onclick="pmMore()">Show ' + Math.min(step, total - rows) + ' more</button><button class="btn btn-secondary" onclick="pmMore(true)">Show all</button></div>';
  }
  return chips + out;
}
function rPrice() {
  var ab = aB();
  return lhTools('<input id="pmx-filter" class="lh-search" aria-label="Filter products" placeholder="Search products…" value="' + Safe.esc(pmFilter) + '" oninput="pmFilterInput(this.value)" autocomplete="off">' +
    lhFilter(_pmFilterCount(),
      '<label class="lh-f">Category<select id="pmx-cat" aria-label="Category" onchange="pmCatSet(this.value)">' + _pmCatOptions() + '</select></label>' +
      '<label class="lh-f">Brand<select id="pmx-brand" aria-label="Brand" onchange="pmBrandChange(this.value)"><option value="">All brands</option>' +
        ab.map(function (b) { return '<option value="' + Safe.esc(b.id) + '"' + (_same(pmBrand, b.id) ? ' selected' : '') + '>' + Safe.esc(b.n) + '</option>'; }).join('') + '</select></label>',
      'pmClearFilters()') +
    '<span id="pmx-warn">' + _pmWarnHtml() + '</span>' +
    '<span id="px-save" role="status" class="tx-xs tx-m"></span>' + (typeof _plViewSeg === 'function' ? _plViewSeg('matrix') : '')) +
    '<div id="pmx-body">' + _pmBodyHtml() + '</div>' +
    '<div class="lh-count" id="pmx-stats">' + _pmStatsHtml() + '</div>';
}
/* the table body only (focus stays in the search box); the stats line is refreshed by the price edits themselves */
function pmRefresh() {
  var b = document.getElementById('pmx-body');
  if (!b) { if (PAGE === 'price') go('price'); return; }
  b.innerHTML = _pmBodyHtml();
  _pmHeadRefresh();
}
function _pmStatsRefresh() { var s = document.getElementById('pmx-stats'); if (s) s.innerHTML = _pmStatsHtml(); _pmHeadRefresh(); }
function _pmMissing() { var used = _usedPairs(); return Object.keys(used).filter(function (k) { return DB.prices[k] === undefined; }).length; }
function _pmWarnHtml() { return lhWarn([{ label: 'Used in a box but no price', n: _pmMissing(), on: pmOnlyMissing, code: 'pmFlipMissing()' }]); }
function _pmCatOptions() {
  var cols = _pmCols(), used = _usedPairs(), groups = DB.products.length && aB().length ? _pmGroups(cols, used) : [], eff = groups.length ? _pmEffectiveCat() : '*';
  var none = eff !== '*' && !groups.some(function (g) { return g.cat === eff; }) ? '<option value="' + Safe.esc(eff) + '" selected>' + Safe.esc(eff) + ' (0)</option>' : '';
  return '<option value="*"' + (eff === '*' ? ' selected' : '') + '>All (' + Safe.num(groups.reduce(function (s, g) { return s + g.ps.length; }, 0)) + ')</option>' + none +
    groups.map(function (g) { return '<option value="' + Safe.esc(g.cat) + '"' + (eff === g.cat ? ' selected' : '') + '>' + Safe.esc(g.cat) + ' (' + Safe.num(g.ps.length) + ')</option>'; }).join('');
}
function _pmFilterCount() { var one = pmCat !== null && pmCat !== '*'; return (pmBrand ? 1 : 0) + (pmOnlyMissing ? 1 : 0) + (one ? 1 : 0); }
function _pmHeadRefresh() {
  if (typeof _lhFilterState === 'function' && typeof PAGE === 'string' && PAGE === 'price') _lhFilterState(_pmFilterCount());
  var c = document.getElementById('pmx-cat'); if (c) c.innerHTML = Safe.raw(_pmCatOptions());
  var w = document.getElementById('pmx-warn'); if (w) w.innerHTML = Safe.raw(_pmWarnHtml());
}
function pmFlipMissing() { pmToggleMissing(!pmOnlyMissing); }
function pmClearFilters() { pmBrand = ''; pmCat = '*'; pmOnlyMissing = false; pmLimit = PM_PAGE; go('price'); }
function pmClearSearch() { pmFilter = ''; pmClearFilters(); }
function pmFilterInput(val) { pmFilter = val; pmLimit = PM_PAGE; _timer('pm', pmRefresh, 250); }
function pmBrandChange(v) { pmBrand = v; pmLimit = PM_PAGE; pmRefresh(); }
function pmToggleMissing(on) { pmOnlyMissing = !!on; pmLimit = PM_PAGE; pmRefresh(); }
function pmCatSet(c) { pmCat = c; pmLimit = PM_PAGE; pmRefresh(); }
function pmMore(all) { pmLimit = all ? 1e9 : pmLimit + PM_PAGE; pmRefresh(); }

/* a typed / pasted cell -> what to do:  clear (blank or 0), set, or bad */
function _pmParse(raw) {
  var v = SU.parsePrice(raw);
  if (v === null) return { kind: 'clear' };
  if (isNaN(v) || v < 0 || v > 999999999.99) return { kind: 'bad' };           // the server refuses more
  if (v === 0) return { kind: 'clear', zero: true };
  return { kind: 'set', v: Math.round(v * 100) / 100 };
}
/* a cleared cell is saved at once: say what was removed, so it can be typed again */
function _pmSayCleared(el, res, was) {
  if (res.kind !== 'clear') return;
  if (was === undefined) { if (res.zero) toast('0 means "no price".', 3000, 'info'); return; }
  _priceRemovedToast(was, el.dataset.b, el.dataset.p, res.zero);
}
function _pmDo(key, res) { if (res.kind === 'set') DB.prices[key] = res.v; else delete DB.prices[key]; }
/* put the cell on screen in line with the data; the red outline follows "used by a template but no price" */
function _pmSync(el) {
  var nv = DB.prices[SU.priceKey(el.dataset.b, el.dataset.p)];
  /* the cell being typed in shows the plain number; every other cell shows it grouped the Indian way (12,34,567.5) */
  el.value = nv !== undefined ? (document.activeElement === el ? nv : _priceBox(nv)) : '';
  var td = el.closest ? el.closest('td.pm-cell') : null;
  if (td) {
    td.className = 'pm-cell ' + (nv !== undefined ? 'has' : 'miss');
    if (typeof plMarkRow === 'function' && td.parentNode) plMarkRow(td.parentNode);      /* the cheapest brand of this product may have changed */
  }
}
/* typing: the plain number (no commas) is shown and selected; leaving the cell groups it again. Only the display changes, the stored price is a plain number. */
function pmFocus(el) {
  var nv = DB.prices[SU.priceKey(el.dataset.b, el.dataset.p)];
  if (nv !== undefined) el.value = nv;
  if (el.select) el.select();
}
function pmBlur(el) {
  var nv = DB.prices[SU.priceKey(el.dataset.b, el.dataset.p)];
  el.value = nv !== undefined ? _priceBox(nv) : '';
}
function pmCellChange(el) { if (!_need('edit_masters')) return;
  var key = SU.priceKey(el.dataset.b, el.dataset.p), res = _pmParse(el.value), was = DB.prices[key];
  if (res.kind === 'bad') { _pmSync(el); _fieldBad(el, _PRICE_RANGE); _saveState('Not saved: enter a valid price'); return; }
  var nv = res.kind === 'set' ? res.v : null;
  if (nv === (was === undefined ? null : was)) { _pmSync(el); if (res.zero && was === undefined) toast('0 means "no price".', 3000, 'info'); return; }          // nothing changes: nothing is saved
  _priceGuard(el.dataset.b, el.dataset.p, was, nv, function () { _pmCellSave(el, key, res, was); }, function () { _pmSync(el); _saveState('Not saved'); if (el.focus) el.focus(); });      // over 25% and removals ask first
}
function _pmCellSave(el, key, res, was) {
  var sv = _savePrice(key), ok = true;
  if (_srv()) {                                       // the server first; the cell shows the old price again when it refuses
    _saveState('Saving…');
    MastersSrv.savePrices([{ bid: el.dataset.b, pid: el.dataset.p, v: res.kind === 'set' ? res.v : null }], 'the price').then(function (ok2) {
      _saveState(ok2 ? 'Saved' : 'Not saved');
      _pmSync(el); _pmStatsRefresh();
      if (ok2) _pmSayCleared(el, res, was);
    });
    return;
  }
  ok = commit(function () { _pmDo(key, res); }, function () { _restorePrice(sv); }, 'the price');
  _pmSync(el);                                   // after a refused save the cell shows the old price again
  _saveState(ok ? 'Saved' : 'Not saved');
  if (ok) _pmSayCleared(el, res, was);
  _pmStatsRefresh();
}
function pmPaste(ev, el) { if (!_need('edit_masters')) return;
  var txt = '';
  try { txt = (ev.clipboardData || window.clipboardData).getData('text'); } catch (e) { return; }
  if (!/[\t\n\r]/.test(txt.replace(/[\r\n]+$/, ''))) return;     // single value: let the field take it, onchange parses it
  ev.preventDefault();
  var tbl = el.closest('table'), tr = el.closest('tr'), td = el.closest('td');
  if (!tbl || !tr || !td) return;
  var r0 = tr.rowIndex, c0 = td.cellIndex, bad = 0, empty = 0, outside = 0, ops = [], seen = Object.create(null);
  txt.replace(/[\r\n]+$/, '').split(/\r?\n/).forEach(function (line, ri) {
    var row = tbl.rows[r0 + ri];
    line.split('\t').forEach(function (cell, ci) {
      var cellEl = row ? row.cells[c0 + ci] : null, inp = cellEl ? cellEl.querySelector('input.pm-i') : null;
      if (!inp) { if (String(cell).trim() !== '') outside++; return; }       // past the last row / brand column: counted, never silent
      if (String(cell).trim() === '') { empty++; return; }                   // an empty pasted cell leaves the price alone (clear a price by typing 0 or emptying the cell itself)
      var res = _pmParse(cell);
      if (res.kind === 'bad') { bad++; return; }
      var key = SU.priceKey(inp.dataset.b, inp.dataset.p);
      if (seen[key]) return;
      seen[key] = 1; ops.push({ key: key, res: res, inp: inp });
    });
  });
  var set = ops.length, ok = true;
  if (_srv()) {                                       // one batch call (<= 1000 cells per request); a refusal changes nothing in that batch
    if (ops.length) _saveState('Saving…');
    MastersSrv.savePrices(ops.map(function (o) { return { bid: o.inp.dataset.b, pid: o.inp.dataset.p, v: o.res.kind === 'set' ? o.res.v : null }; }), 'the pasted prices').then(function (ok2) {
      ops.forEach(function (o) { _pmSync(o.inp); });
      _pmStatsRefresh();
      if (ops.length) _saveState(ok2 ? 'Saved' : 'Not saved');
      if (ok2) _pmPasteNote(set, bad, empty, outside);
    });
    return;
  }
  if (ops.length) {
    var undo = _priceSnap(ops.map(function (o) { return o.key; }));
    ok = commit(function () { ops.forEach(function (o) { _pmDo(o.key, o.res); }); }, undo, 'the pasted prices');
  }
  ops.forEach(function (o) { _pmSync(o.inp); });
  _pmStatsRefresh();
  if (ops.length) _saveState(ok ? 'Saved' : 'Not saved');
  if (!ok) return;
  _pmPasteNote(set, bad, empty, outside);
}
function _pmPasteNote(set, bad, empty, outside) {
  var notes = [];
  if (bad) notes.push(bad + ' skipped (not a valid price)');
  if (empty) notes.push(empty + ' empty cell' + (empty === 1 ? '' : 's') + ' left unchanged');
  if (outside) notes.push(outside + ' value' + (outside === 1 ? '' : 's') + ' did not fit in the table and ' + (outside === 1 ? 'was' : 'were') + ' NOT pasted');
  toast('Pasted ' + set + ' cell' + (set === 1 ? '' : 's') + (notes.length ? ', ' + notes.join(', ') : '') + '.', notes.length ? 6000 : 3500, (bad || outside) ? 'warning' : 'success');
}

function addPriceMo() { if (!_need('edit_masters')) return;
  var ab = aB(), prods = activeProducts();
  if (!ab.length || !prods.length) { toast('Add at least one brand and one product first.', 'warning'); return; }
  openDlg('Add price',
    '<div style="display:flex;flex-direction:column;gap:10px">' +
      '<div><label class="form-label" for="ap-p">Product</label><select id="ap-p" onchange="apHint()"><option value="">Select product…</option>' + _catsAll().map(function (c) {
        var ps = prods.filter(function (p) { return _same(_catOf(p), c); });
        return ps.length ? '<optgroup label="' + Safe.esc(c) + '">' + ps.map(function (p) { return '<option value="' + Safe.esc(p.id) + '">' + Safe.esc(p.n) + (p.size ? ' - ' + Safe.esc(p.size) : '') + '</option>'; }).join('') + '</optgroup>' : '';
      }).join('') + '</select></div>' +
      '<div><label class="form-label" for="ap-b">Brand</label><select id="ap-b" onchange="apHint()"><option value="">Select brand…</option>' + ab.map(function (b) { return '<option value="' + Safe.esc(b.id) + '"' + (_same(pmBrand, b.id) ? ' selected' : '') + '>' + Safe.esc(b.n) + '</option>'; }).join('') + '</select></div>' +
      '<div><label class="form-label" for="ap-v">Unit price ₹ <span id="ap-unit" class="tx-m"></span></label><input type="text" inputmode="decimal" id="ap-v" placeholder="0.00"></div>' +
      '<div id="ap-cur" class="tx-sm tx-m"></div></div>',
    function () {
      var bid = document.getElementById('ap-b').value, pid = document.getElementById('ap-p').value;
      _fieldsReset(document.getElementById('mo-b'));
      if (!pid || !bid) { _fieldBad(document.getElementById(pid ? 'ap-b' : 'ap-p'), pid ? 'Choose the brand.' : 'Choose the product.'); return; }
      var v = SU.parsePrice(document.getElementById('ap-v').value);
      if (v === null || isNaN(v) || v <= 0 || v > 999999999.99) { _fieldBad(document.getElementById('ap-v'), _PRICE_RANGE); return; }
      _priceGuard(bid, pid, DB.prices[SU.priceKey(bid, pid)], Math.round(v * 100) / 100, function () {         // over 25% asks first, like every price box
        _saveState('Saving…');
        var sp = setPrice(bid, pid, v);
        if (sp && typeof sp.then === 'function') { sp.then(function (ok2) { if (ok2) { closeMo(); go(PAGE); toast('Price saved'); } _saveState(ok2 ? 'Saved' : 'Not saved'); }); return; }     // server: after the answer
        if (!sp) { _saveState('Not saved'); return; }
        closeMo(); go(PAGE); _saveState('Saved'); toast('Price saved');
      });
    }, { width: '420px', tall: false });
  setTimeout(apHint, 30);
}
function apHint() {
  var p = gPr((document.getElementById('ap-p') || {}).value), b = document.getElementById('ap-b');
  var u = document.getElementById('ap-unit'), c = document.getElementById('ap-cur');
  if (u) u.textContent = p ? '(per ' + (p.unit || 'Nos') + ')' : '';
  if (c && !(p && b && b.value)) c.textContent = '';
  if (c && p && b && b.value) { var v = DB.prices[SU.priceKey(b.value, p.id)]; c.textContent = v !== undefined ? 'Current price: ₹' + fmt(v) : 'No price yet for this brand.'; }
}
function exportPriceCSV() { exportMastersCSV('prices'); }

/* ═══════════════════════════════════════════════════════════════════
   MASTERS PAGE
═══════════════════════════════════════════════════════════════════ */
var brandSearch = '', brandCatFilter = '', prodSearch = '', prodCatFilter = '', _bomTagFilter = '', brandNoPrice = false, prodNoPrice = false;
var PROD_PAGE = 200, prodLimit = PROD_PAGE;      // product rows shown at once (Q3-13a)

/* the ONE purple button of the Masters page is the control-panel "Add ..." button (page header, app.js); this sets its label and action
   for the tab on screen. The plus icon stays; there is no second add button inside the cards. */
function refreshMAdd() {
  var btn = document.getElementById('m-addbtn'); if (!btn) return;
  var key = mTab || 'brands';
  var lbl = { brands: 'Add brand', cats: 'Add category', units: 'Add unit', products: 'Add product', boms: 'New BOM' }[key] || 'Add';
  var fn = { brands: 'addBrand()', cats: 'addCat()', units: 'addUnit()', products: 'addProduct()', boms: 'openBomBuilder(null)' }[key] || '';
  var ico = btn.querySelector ? btn.querySelector('svg') : null;
  btn.textContent = '';
  if (ico) btn.appendChild(ico);
  btn.appendChild(document.createTextNode(lbl));
  if (fn) btn.setAttribute('onclick', fn);
  btn.style.display = fn ? '' : 'none';
}

function rMasters() {
  var k = mTab || 'brands';
  if (k === 'price' || k === 'specs') mTab = k = 'brands';  // moved: Price Manager to Product Manager, Specifications to BOM Manager > BOM Master
  var content = k === 'cats' ? rMCats() : k === 'units' ? rMUnits() : k === 'products' ? rMProds() : k === 'boms' ? rMBoms() : rMBrands();
  /* BOM Manager have their own menu entry: that view carries no Master Table tabs */
  if (k === 'boms') return '<div id="mpanel">' + content + '</div>' + lhTools('<span id="px-save" role="status" class="tx-xs tx-m"></span>');
  if (k === 'kits') return '<div id="mpanel">' + (_kitsOn() ? '<div id="kit-list">' + _kitsListHtml() + '</div>' : '<div class="tx-m p3">Kits are not available.</div>') + '</div>' + lhTools('<input id="kit-search" class="lh-search" aria-label="Search kits" placeholder="Search kits…" value="' + Safe.esc(kitSearch) + '" oninput="kitFilter(this.value)" autocomplete="off">');
  var tabs = [['brands', 'Brands'], ['cats', 'Categories'], ['units', 'Units']];
  var th = tabs.map(function (t) {
    var on = k === t[0];
    var btn = '<button type="button" role="tab" id="mtab-' + Safe.attr(t[0]) + '" class="nav-link' + (on ? ' active' : '') + '" aria-selected="' + (on ? 'true' : 'false') + '" aria-controls="mpanel" tabindex="' + (on ? '0' : '-1') + '" data-k="' + Safe.attr(t[0]) + '" onclick="switchMTab(this.dataset.k)">' + Safe.esc(t[1]) + '</button>';
    return btn;
  }).join('');
  /* role=tablist / tab / tabpanel; arrow keys, Home and End are handled by shell.js (tabsKeyNav), only the selected tab is in the Tab order */
  return '<div role="tabpanel" id="mpanel" aria-labelledby="mtab-' + Safe.attr(k) + '">' + content + '</div>' +
    lhTools('<span id="px-save" role="status" class="tx-xs tx-m"></span><div class="nav-tabs lh-tabs" role="tablist" aria-label="Masters sections">' + th + '</div>');   // the sections are the view buttons, last in the title line
}
function switchMTab(t) { if (typeof bulkLeave === 'function') bulkLeave('masters'); mTab = t; go('masters'); }          // ticked brands / products belong to the tab they were ticked on
function openBomTemplates() { if (typeof BomLib !== 'undefined' && BomLib.isOpen && BomLib.isOpen() && BomLib.close) BomLib.close(); if (typeof bulkLeave === 'function') bulkLeave('masters'); if (mTab !== 'boms') bomSearch = ''; mTab = 'boms'; go('masters'); }
function openMasterTable() { if (typeof BomLib !== 'undefined' && BomLib.isOpen && BomLib.isOpen() && BomLib.close) BomLib.close(); if (typeof bulkLeave === 'function') bulkLeave('masters'); if (mTab === 'boms' || mTab === 'kits' || mTab === 'products') mTab = 'brands'; go('masters'); }

function _revertInput(el, field, rec) {
  if (!el || !rec) return;
  if (field === 'on') el.checked = !el.checked;            // the box was toggled by the user: put it back
  else el.value = rec[field] == null ? '' : rec[field];
}
/* Dashboard "Price coverage": prices of active brands per product category, computed ONCE per data change (not once per category
   x price x product). The cache is thrown away by every save (storage.js _persistSeq) and when the lists change size. */
var _covCache = null;
function priceCoverage() {
  var c = _covCache;
  if (c && c.prices === DB.prices && c.seq === _persistSeq && c.np === DB.products.length && c.nb === DB.brands.length) return c.v;
  var act = Object.create(null), catOf = Object.create(null), out = Object.create(null);
  aB().forEach(function (b) { act[b.id] = 1; });
  DB.products.forEach(function (p) { catOf[p.id] = p.cat; });
  var parse = SU.makePriceParser(DB.brands.map(function (b) { return b.id; }), DB.products.map(function (p) { return p.id; }));
  Object.keys(DB.prices).forEach(function (k) {
    var p = parse(k);
    if (p && !p.orphan && act[p.bid]) { var cat = catOf[p.pid]; out[cat] = (out[cat] || 0) + 1; }
  });
  _covCache = { prices: DB.prices, seq: _persistSeq, np: DB.products.length, nb: DB.brands.length, v: out };
  return out;
}
function prodMore(all) {
  prodLimit = all ? 1e9 : prodLimit + PROD_PAGE;
  var r = _prodRows(), b = document.getElementById('mp-body'), c = document.getElementById('pr-count');
  if (b) b.innerHTML = Safe.esc(r.html); _mEmptyPaint('mp', r); if (c) c.textContent = r.count + ' shown';
  if (typeof bulkSync === 'function') bulkSync('mprods');
}

/* price counts per brand / product in ONE pass */
function _priceCounts() {
  var parse = SU.makePriceParser(DB.brands.map(function (b) { return b.id; }), DB.products.map(function (p) { return p.id; })), cb = Object.create(null), cp = Object.create(null);
  Object.keys(DB.prices).forEach(function (k) {
    var p = parse(k);
    if (!p) return;
    cb[p.bid] = (cb[p.bid] || 0) + 1;
    if (!p.orphan) cp[p.pid] = (cp[p.pid] || 0) + 1;
  });
  return { b: cb, p: cp };
}

/* the active kits that hold at least one of these box templates */
function _kitsWith(boms) {
  var ids = boms.map(function (t) { return String(t.id); });
  return _kitList().filter(function (k) { return (k.items || []).some(function (i) { return ids.indexOf(String(i.template_id)) >= 0; }); });
}
/* where it is used: the box templates that have this product / brand, and the kits that hold one of them */
function _usedIn(key, id) {
  var boms = (DB.boms || []).filter(function (t) { return (t.items || []).some(function (i) { return String(i[key]) === String(id); }); });
  if (!boms.length) return '';
  var kits = _kitsOn() ? _kitsWith(boms) : null, n = boms.length;
  var tip = boms.map(function (t) { return t.n; }).join(', ') + (kits && kits.length ? ' | Kits: ' + kits.map(function (k) { return k.name; }).join(', ') : '');
  return '<span class="tx-xs tx-m mc-used" title="' + Safe.esc(tip) + '"' + _opens('drillUsedIn', id, key) + '>in ' + n + ' BOM' + (n === 1 ? '' : 's') +
    (kits && kits.length ? ', ' + kits.length + ' kit' + (kits.length === 1 ? '' : 's') : '') + '</span>';
}
/* a count that opens the records behind it (rule 17). fn is a function NAME written here; the values travel as escaped data- attributes.
   The element keeps its look; shell.js turns Enter / Space on it into a click. */
function _opens(fn, id, key) {
  return ' role="button" tabindex="0" style="cursor:pointer" data-id="' + Safe.attr(id) + '"' + (key ? ' data-key="' + Safe.attr(key) + '"' : '') +
    ' onclick="' + fn + '(this.dataset.id' + (key ? ',this.dataset.key' : '') + ')"';
}
function _drillProdRows(list, lastCell) {
  var can = typeof _userCan !== 'function' || _userCan('edit_masters');
  return list.map(function (p) { return { id: p.id, open: can ? 'openAddProductMo' : '', cells: [Safe.esc(p.n), Safe.esc(p.cat || '—'), lastCell(p)] }; });
}
function drillBrandPrices(id) {
  var b = gB(id); if (!b) return;
  var price = function (p) { return DB.prices[SU.priceKey(b.id, p.id)]; };
  drillList('Prices of ' + b.n, [['Product'], ['Category'], ['Price ₹', 1]],
    _drillProdRows(DB.products.filter(function (p) { return price(p) !== undefined; }), function (p) { return Safe.esc(_numIN(price(p))); }), 'No prices for this brand yet.');
}
function drillProductPrices(id) {
  var p = gPr(id); if (!p) return;
  var price = function (b) { return DB.prices[SU.priceKey(b.id, p.id)]; };
  drillList('Brands with a price for ' + p.n, [['Brand'], ['Price ₹', 1]],
    aB().filter(function (b) { return price(b) !== undefined; }).map(function (b) { return { id: b.id, cells: [Safe.esc(b.n), Safe.esc(_numIN(price(b)))] }; }), 'No prices for this product yet.');
}
function drillCatProducts(name) { drillProducts(name, ''); }
function drillUnitProducts(name) {
  drillList('Products in ' + name, [['Product'], ['Category'], ['Technical Specification']],
    _drillProdRows(DB.products.filter(function (p) { return _same(p.unit, name); }), function (p) { return Safe.esc(p.spec || '—'); }), 'No products use this unit.');
}
function _drillTmpls(title, list, withKits) {
  var can = typeof _userCan !== 'function' || _userCan('edit_masters'), kit = !!withKits && _kitsOn();
  drillList(title, [['Template'], ['Group'], ['Items', 1]].concat(kit ? [['Kit']] : []),
    list.map(function (t) {
      var cells = [Safe.esc(t.n), Safe.esc(t.cat || '—'), String((t.items || []).length)];
      if (kit) cells.push(Safe.esc(_kitsWith([t]).map(function (k) { return k.name; }).join(', ') || '—'));
      return { id: t.id, open: can ? 'openBomBuilder' : '', cells: cells };
    }), 'No templates here.');
}
/* key: 'bid' (brand) or 'pid' (product), as in the template items */
function drillUsedIn(id, key) {
  var rec = key === 'bid' ? gB(id) : gPr(id);
  _drillTmpls('Templates using ' + (rec ? rec.n : id), (DB.boms || []).filter(function (t) { return (t.items || []).some(function (i) { return _same(i[key], id); }); }), true);
}
function drillGroupTmpls(name) { _drillTmpls('Templates in ' + name, (DB.boms || []).filter(function (t) { return _same(t.cat, name); })); }

/* ── Brands ─────────────────────────────────────────────────────── */
/* the brands the current search and filters show (the bulk bar of js/bulk.js uses the same list); pc = _priceCounts() when the caller has it */
function _brandFiltered(pc) {
  var q = _q(brandSearch); if (brandNoPrice) pc = pc || _priceCounts();
  return DB.brands.filter(function (b) {
    if (q && _q(b.n).indexOf(q) < 0 && _q(b.note).indexOf(q) < 0) return false;
    if (brandCatFilter && !_fhas(brandCatFilter, b.cat)) return false;
    if (brandNoPrice && pc.b[b.id]) return false;
    return true;
  });
}
/* the empty / no-match message sits outside the table (a table cell is as narrow as its column); the table hides while there is nothing to list */
function _mEmptyPaint(p, r) {
  var e = document.getElementById(p + '-empty'), w = document.getElementById(p + '-wrap');
  if (e) e.innerHTML = Safe.esc(r.empty || '');
  if (w) w.style.display = r.count ? '' : 'none';
}
function _brandRows() {
  var pc = _priceCounts();
  var list = _brandFiltered(pc);
  list = _mSorted(list, 'brands', function (b, c) { return c === 'prices' ? (pc.b[b.id] || 0) : _q(b[c]); });
  var cats = SU.BRAND_CATS;
  var html = list.map(function (b) {
    var n = pc.b[b.id] || 0, id = Safe.esc(b.id);
    return '<tr' + (b.on ? '' : ' class="m-off"') + '>' +
      (typeof bulkRowCk === 'function' ? bulkRowCk('mbrands', b.id, b.n) : '') +
      '<td class="mc-nm"><input class="fw7" maxlength="120" value="' + Safe.esc(b.n) + '" title="' + Safe.esc(b.n) + '" placeholder="Brand name" aria-label="Brand name" data-id="' + id + '" onchange="brandEdit(this.dataset.id,\'n\',this.value,this)">' + _usedIn('bid', b.id) + '</td>' +
      '<td class="mc-ct"><select aria-label="Brand type" data-id="' + id + '" onchange="brandEdit(this.dataset.id,\'cat\',this.value,this)">' + cats.concat(cats.indexOf(b.cat) < 0 && b.cat ? [b.cat] : []).map(function (c) { return '<option' + (b.cat === c ? ' selected' : '') + '>' + Safe.esc(c) + '</option>'; }).join('') + '</select></td>' +
      '<td class="mc-nt"><input maxlength="120" value="' + Safe.esc(b.note || '') + '" placeholder="Note" aria-label="Brand note" data-id="' + id + '" onchange="brandEdit(this.dataset.id,\'note\',this.value,this)"></td>' +
      '<td class="td-c mc-on"><label class="mc-chk" data-info=""><input type="checkbox" class="form-check-input" ' + (b.on ? 'checked' : '') + ' aria-label="Active" data-id="' + id + '" onchange="brandEdit(this.dataset.id,\'on\',this.checked?1:0,this)" title="Active brands appear in dropdowns"><span class="only-phone-i">Active</span></label></td>' +
      '<td class="td-c mc-pc"><span class="badge ' + (n > 0 ? 'badge-success' : 'badge-secondary') + '" title="Prices entered for this brand"' + (n > 0 ? _opens('drillBrandPrices', b.id) : '') + '>' + Safe.num(n) + '<span class="only-phone-i">&nbsp;' + (n === 1 ? 'price' : 'prices') + '</span></span></td>' +
      '<td class="td-actions mc-ac">' + Safe.raw(_rowActs(b.id, [{ i: 'trash', l: 'Delete brand ' + b.n, f: 'delBrand', c: 'text-danger' }], 'Actions for ' + b.n)) + '</td></tr>';
  }).join('');
  return { html: Safe.raw(html), empty: html ? '' : Safe.raw('<div class="empty" style="padding:28px"><div class="empty-title">' + (DB.brands.length ? 'No matching brands' : 'No brands yet') + '</div>' + _emptyMore(DB.brands.length, 'Add brand', "mClearAll('brand')") + '</div>'), count: list.length };
}
function rMBrands() {
  var r = _brandRows();
  var pc = _priceCounts(), none = DB.brands.filter(function (x) { return !pc.b[x.id]; }).length;
  return lhTools('<input id="br-search" class="lh-search" aria-label="Search brands" placeholder="Search brands…" value="' + Safe.esc(brandSearch) + '" oninput="mFilterInput(\'brand\',this.value)" autocomplete="off">' +
      lhFilter((brandCatFilter ? 1 : 0) + (brandNoPrice ? 1 : 0), '<label class="lh-f">Brand type<select data-multi data-sel="' + Safe.attr(brandCatFilter) + '" aria-label="Brand type" onchange="mFilterSet(\'brandCat\',this.value)"><option value="">All types</option>' + SU.BRAND_CATS.map(function (c) { return '<option' + (_fhas(brandCatFilter, c) ? ' selected' : '') + '>' + Safe.esc(c) + '</option>'; }).join('') + '</select></label>', "mClearFilters('brand')") +
      lhWarn([{ label: 'Brands with no price', n: none, on: brandNoPrice, code: "mToggleNoPrice('brand')" }])) +
    (typeof bulkHost === 'function' ? bulkHost('mbrands') : '') +
    '<div class="o_card o_card_flush" style="overflow:hidden">' +
    '<div class="o_list_renderer" id="mb-wrap"' + (r.count ? '' : ' style="display:none"') + '><table class="o_list_table iet cards m-brands"><thead><tr>' + (typeof bulkHead === 'function' ? bulkHead('mbrands') : '') + _mTh('brands', 'n', 'Brand Name', '', 'min-width:130px') + _mTh('brands', 'cat', 'Brand type', '', 'width:110px') + '<th scope="col" style="min-width:160px">Note / Description</th><th scope="col" style="width:60px" class="td-c">Active</th>' + _mTh('brands', 'prices', 'Prices', 'td-c', 'width:70px') + '<th scope="col" style="width:42px"><span class="sr-only">Actions</span></th></tr></thead>' +
    '<tbody id="mb-body">' + Safe.esc(r.html) + '</tbody></table></div><div id="mb-empty">' + Safe.esc(r.empty) + '</div>' +
    '<div class="lh-count"><span><span id="br-count">' + r.count + ' shown</span> of ' + DB.brands.length + ' · ' + DB.brands.filter(function (b) { return b.on; }).length + ' active</span></div>' +
    '</div>';
}
/* Esc in the Master Table search boxes clears the search (the first Esc empties it; with nothing typed Esc keeps its usual meaning) */
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('keydown', function (e) {
  var t = e && e.target; if (!t || e.key !== 'Escape' || e.defaultPrevented || !t.id || !String(t.value || '')) return;
  if (t.id === 'card-search') { e.preventDefault(); mCardClear(); return; }
  var which = { 'br-search': 'brand', 'pr-search': 'prod', 'bom-search': 'bom', 'kit-search': 'kit' }[t.id]; if (!which) return;
  e.preventDefault(); t.value = ''; mFilterInput(which, '');
});
function mFilterInput(which, val) {
  if (which === 'kit') { kitFilter(val); return; }
  if (which === 'brand') { brandSearch = val; _timer('mb', function () { var r = _brandRows(), b = document.getElementById('mb-body'), c = document.getElementById('br-count'); if (b) b.innerHTML = Safe.esc(r.html); _mEmptyPaint('mb', r); if (c) c.textContent = r.count + ' shown'; if (typeof bulkSync === 'function') bulkSync('mbrands'); }); }
  else if (which === 'prod') { prodSearch = val; prodLimit = PROD_PAGE; _timer('mp', function () { var r = _prodRows(), b = document.getElementById('mp-body'), c = document.getElementById('pr-count'); if (b) b.innerHTML = Safe.esc(r.html); _mEmptyPaint('mp', r); if (c) c.textContent = r.count + ' shown'; if (typeof bulkSync === 'function') bulkSync('mprods'); }); }
  else if (which === 'bom') { bomSearch = val; _timer('mbm', function () { var l = document.getElementById('bom-list'); if (l) l.innerHTML = _bomListHtml(); var c = document.getElementById('bom-count'); if (c) c.textContent = _bomCountText(_bomFiltered().length); if (typeof bulkSync === 'function') bulkSync('boms'); }); }
}
function mClearFilters(which) { if (which === 'brand') { brandCatFilter = ''; brandNoPrice = false; } else { prodCatFilter = ''; prodNoPrice = false; prodLimit = PROD_PAGE; } go('masters'); }
function mClearAll(which) { if (which === 'brand') brandSearch = ''; else prodSearch = ''; mClearFilters(which); }          // search and filters
function mToggleNoPrice(which) { if (which === 'brand') brandNoPrice = !brandNoPrice; else if (which === 'bom') bomNoPrice = !bomNoPrice; else { prodNoPrice = !prodNoPrice; prodLimit = PROD_PAGE; } go('masters'); }
function mFilterSet(which, val) {
  if (which === 'brandCat') brandCatFilter = val; else if (which === 'prodCat') { prodCatFilter = val; prodLimit = PROD_PAGE; }
  go('masters');
}
function brandEdit(id, field, val, el, quiet) { if (!_need('edit_masters')) return false;
  var b = DB.brands.find(function (x) { return _same(x.id, id); }); if (!b) return false;
  if (field === 'n') {
    val = String(val).trim();
    if (!val) { toast('Brand name cannot be empty.', 'warning'); if (el) el.value = b.n; _saveState('Not saved: type the brand name'); return false; }
    if (SU.nameExists(DB.brands, val, b.id)) { toast('A brand named ' + SU.qt(val) + ' already exists.', 'warning'); if (el) el.value = b.n; _saveState('Not saved'); return false; }
    if (typeof Similar !== 'undefined' && Similar.blocks('brand', val, { orig: b })) { if (el) el.value = b.n; _saveState('Not saved'); return false; }
  }
  if (['n', 'cat', 'note', 'on'].indexOf(field) < 0) return false;                // only these fields exist
  var nv = field === 'on' ? (val ? 1 : 0) : val, sv = _saveFields(b, [field]);
  _saveState('Saving…');
  if (_srv()) return _saveAnswer(MastersSrv.brandEdit(id, field, nv, el).then(function (ok) { if (ok && field === 'on') { go('masters'); if (!quiet) toast((nv ? 'Brand shown: ' : 'Brand hidden: ') + b.n); } return ok; }));
  if (!commit(function () { b[field] = nv; }, function () { _restoreFields(b, sv); }, 'the brand change')) { _revertInput(el, field, b); _saveState('Not saved'); return false; }
  if (field === 'on') { go('masters'); if (!quiet) toast((nv ? 'Brand shown: ' : 'Brand hidden: ') + b.n); }
  _saveState('Saved');
  return true;
}
function addBrand() { if (!_need('edit_masters')) return;
  openDlg('Add brand',
    '<div style="display:flex;flex-direction:column;gap:10px"><div><label class="form-label" for="nb-name">Brand name *</label><input id="nb-name" maxlength="120" placeholder="Brand name"></div>' +
    '<div><label class="form-label" for="nb-cat">Brand type</label><select id="nb-cat">' + SU.BRAND_CATS.map(function (c) { return '<option>' + Safe.esc(c) + '</option>'; }).join('') + '</select></div>' +
    '<div><label class="form-label" for="nb-note">Note (optional)</label><input id="nb-note" maxlength="120" placeholder="Note"></div></div>',
    function okBrand() {
      var n = document.getElementById('nb-name').value.trim();
      var nbf = document.getElementById('nb-name');
      if (!n) { _fieldBad(nbf, 'Type the brand name.'); return; }
      if (SU.nameExists(DB.brands, n)) { _fieldBad(nbf, 'A brand named ' + SU.qt(n) + ' already exists.'); return; }
      if (typeof Similar !== 'undefined' && !Similar.allow('brand', n, {}, okBrand)) return;
      var taken = {}; DB.brands.forEach(function (b) { taken[b.id] = 1; });
      var rec = { id: SU.genId('b', taken), n: n, cat: document.getElementById('nb-cat').value, on: 1, note: document.getElementById('nb-note').value.trim() };
      if (_srv()) { MastersSrv.addBrand(rec).then(function (ok) { if (ok) { closeMo(); go(PAGE); toast('Brand ' + n + ' added'); } }); return; }
      if (!commit(function () { DB.brands.push(rec); }, function () { DB.brands = DB.brands.filter(function (x) { return x !== rec; }); }, 'the brand')) return;    // dialog stays open
      closeMo(); go(PAGE); toast('Brand ' + n + ' added');
    }, { width: '420px', tall: false });
}
function delBrand(id) { if (!_need('delete_masters')) return;
  var b = DB.brands.find(function (x) { return _same(x.id, id); }); if (!b) return;
  var u = SU.brandUsage(_usageDb(), id);
  var deact = b.on ? function () {
    var r = brandEdit(id, 'on', 0, { value: b.n }, true);
    if (r && typeof r.then === 'function') r.then(function (ok) { if (ok) toast('Brand deactivated'); });          // server: brandEdit redraws itself
    else if (r) { go('masters'); toast('Brand deactivated'); }
  } : null;
  if (u.blocking) {
    _blockedDialog('Brand', b.n, u, deact);
    return;
  }
  _askDel('Delete brand ' + SU.qt(b.n) + (u.prices ? ' and its ' + u.prices + ' price' + (u.prices > 1 ? 's' : '') : '') + '?', 'Delete brand', function () {
    if (_srv()) { MastersSrv.delBrand(id).then(function (r) { _srvDelDone(r, 'Brand', b.n, deact); }); return; }     // the server decides: 409 "used ... deactivate it instead"
    var savedPrices = Object.assign({}, DB.prices), savedBrands = DB.brands;
    if (!commit(function () {
      SU.removePricesForBrand(DB.prices, id, DB.brands.map(function (x) { return x.id; }), DB.products.map(function (x) { return x.id; }));
      DB.brands = DB.brands.filter(function (x) { return !_same(x.id, id); });
    }, function () { DB.prices = savedPrices; DB.brands = savedBrands; }, 'the deletion')) return;
    go('masters');
  }, 'Delete brand');
}

/* Categories and Units: the header search hides the cards whose name does not match */
function _cardSearch(label) {
  return lhTools('<input id="card-search" class="lh-search" aria-label="' + label + '" placeholder="' + label + '…" oninput="mCardFilter(this.value)" autocomplete="off">') +
    '<div id="card-none" class="empty" style="display:none;padding:28px"><div class="empty-title">No matches</div><div class="empty-sub">Try a different search.</div><button type="button" class="btn btn-secondary mt2" onclick="mCardClear()">Clear search</button></div>';
}
function mCardFilter(val) {
  var q = String(val || '').trim().toLowerCase(), shown = 0;
  document.querySelectorAll('#cnt .cat-row').forEach(function (c) {
    var inp = c.querySelector('.cat-name'), ok = !q || String(inp ? inp.value : '').toLowerCase().indexOf(q) >= 0;
    c.style.display = ok ? '' : 'none'; if (ok) shown++;
  });
  var none = document.getElementById('card-none'); if (none) none.style.display = q && !shown ? '' : 'none';
  var tbl = document.querySelector && document.querySelector('#cnt .m-names'), card = tbl && tbl.closest('.o_card'); if (card) card.style.display = q && !shown ? 'none' : '';   // no empty table under "No matches"
}
function mCardClear() { var s = document.getElementById('card-search'); if (s) { s.value = ''; s.focus(); } mCardFilter(''); }
/* ── Categories ─────────────────────────────────────────────────── */
/* Categories and Units: the same rows-and-columns table as Brands */
function _mNameTable(head, kind, list, countOf, boxAttrs, drill, del, total) {
  if (!list.length) return '';
  var canDel = !(typeof _userCan === 'function' && !_userCan('delete_masters'));
  return '<div class="o_card o_card_flush" style="overflow:hidden"><div class="o_list_renderer"><table class="o_list_table iet m-names"><thead><tr><th scope="col">' + head + '</th><th scope="col" class="td-c">Products</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
    list.map(function (x) {
      var n = countOf(x);
      return '<tr class="cat-row">' +
        '<td class="mc-nm"><input class="cat-name" aria-label="' + kind + ' name: ' + Safe.attr(x) + '" value="' + Safe.esc(x) + '" data-old="' + Safe.esc(x) + '" ' + boxAttrs(x) + '></td>' +
        '<td class="td-c mc-pc"><span class="badge badge-secondary cat-cnt" title="Products with this ' + kind.toLowerCase() + '"' + (n ? _opens(drill, x) : '') + '>' + _nn(n, 'product') + '</span></td>' +
        '<td class="td-actions mc-ac">' + (canDel ? Safe.raw(_rowActs(x, [{ i: 'trash', l: 'Delete ' + kind.toLowerCase() + ' ' + x, f: del, c: 'text-danger' }], 'Actions for ' + x)) : '') + '</td></tr>';
    }).join('') +
    '</tbody></table></div><div class="lh-count"><span>' + total + '</span></div></div>';
}
function rMCats() {
  var cats = _catsAll();
  return (cats.length ? '' : '<div class="empty" style="padding:28px"><div class="empty-title">No categories yet</div>' + _emptyMore(0, 'Add category') + '</div>') +
    _cardSearch('Search categories') +
    _mNameTable('Category Name', 'Category', cats, function (c) { return DB.products.filter(function (p) { return _same(p.cat, c); }).length; },
      function () { return 'maxlength="120" onchange="catRename(this)"'; }, 'drillCatProducts', 'delCat', _nn(cats.length, 'category', 'categories'));
}
function addCat() { if (!_need('edit_masters')) return;
  openDlg('Add category', '<div><label class="form-label" for="nc-name">Category name *</label><input id="nc-name" maxlength="120" placeholder="Category name"></div>', function okCat() {
    var n = document.getElementById('nc-name').value.trim();
    var ncf = document.getElementById('nc-name');
    if (!n) { _fieldBad(ncf, 'Type the category name.'); return; }
    if (SU.hasNameCI(_catsAll(), n)) { _fieldBad(ncf, 'Category ' + SU.qt(n) + ' already exists.'); return; }
    if (typeof Similar !== 'undefined' && !Similar.allow('cat', n, {}, okCat)) return;
    if (_srv()) { MastersSrv.addListItem('cat', n).then(function (ok) { if (ok) { closeMo(); go('masters'); toast('Category added'); } }); return; }
    var before = DB.product_cats.slice();
    if (!commit(function () { DB.product_cats.push(n); }, function () { DB.product_cats = before; }, 'the category')) return;
    closeMo(); go('masters'); toast('Category added');
  }, { width: '380px', tall: false });
}
function catRename(el) { if (!_need('edit_masters')) return;
  var old = el.dataset.old, nn = el.value.trim();
  if (!nn) { toast('Category name cannot be empty.', 'warning'); el.value = old; _saveState('Not saved: type the category name'); return; }
  if (nn === old) return;
  if (_catsAll().some(function (c) { return c !== old && c.toLowerCase() === nn.toLowerCase(); })) { toast('Category ' + SU.qt(nn) + ' already exists.', 'warning'); el.value = old; _saveState('Not saved'); return; }
  if (typeof Similar !== 'undefined' && Similar.blocks('cat', nn, { orig: old })) { el.value = old; _saveState('Not saved'); return; }
  _saveState('Saving…');
  if (_srv()) {
    _saveAnswer(MastersSrv.renameListItem('cat', old, nn, el).then(function (ok) { if (ok) { go('masters'); toast('Category renamed on ' + _nn(DB.products.filter(function (p) { return p.cat === nn; }).length, 'product')); } return ok; }));
    return;
  }
  var before = DB.product_cats.slice(), moved = DB.products.filter(function (p) { return p.cat === old; });
  if (!commit(function () {
    var i = DB.product_cats.indexOf(old); if (i >= 0) DB.product_cats[i] = nn; else DB.product_cats.push(nn);
    moved.forEach(function (p) { p.cat = nn; });
  }, function () { DB.product_cats = before; moved.forEach(function (p) { p.cat = old; }); }, 'the rename')) { el.value = old; _saveState('Not saved'); return; }
  go('masters'); _saveState('Saved'); toast('Category renamed on ' + _nn(DB.products.filter(function (p) { return p.cat === nn; }).length, 'product'));
}
/* a "Move to ..." window: Save stays off until a target is chosen (nothing is preselected) */
function moNeedValue(sel) { var ok = document.getElementById('mo-ok'); if (ok && sel) ok.disabled = !sel.value; }
function delCat(name) { if (!_need('delete_masters')) return;
  var u = SU.catUsage(DB, name);
  if (!u.blocking) {
    _askDel('Delete category ' + SU.qt(name) + '?', 'Delete category', function () {
      if (_srv()) { MastersSrv.delListItem('cat', name).then(function (r) { if (r.ok) toast('Category deleted'); _srvDelDone(r, 'Category', name, null); }); return; }
      var before = DB.product_cats.slice();
      if (!commit(function () { DB.product_cats = DB.product_cats.filter(function (c) { return c !== name; }); }, function () { DB.product_cats = before; }, 'the deletion')) return;
      go('masters'); toast('Category deleted');
    }, 'Delete category');
    return;
  }
  var others = _catsAll().filter(function (c) { return c !== name; });
  if (!others.length) { toast('Cannot delete the only category while it has products.', 'warning'); return; }
  window._delCatName = name;
  openDlg('Delete category ' + SU.qt(name),
    '<div class="alert alert-info">' + Safe.num(u.blocking) + ' product' + (u.blocking > 1 ? 's use' : ' uses') + ' this category. Choose where to move them.</div>' +
    '<div style="margin-top:10px"><label class="form-label" for="dc-target">Move products to</label><select id="dc-target" onchange="moNeedValue(this)"><option value="">Choose a category…</option>' + others.map(function (c) { return '<option>' + Safe.esc(c) + '</option>'; }).join('') + '</select></div>',
    function () {
      var to = document.getElementById('dc-target').value, nm = window._delCatName;
      if (!to) { toast('Choose the category to move the products to.', 'warning'); return; }
      if (_srv()) {                                   // move the products one by one (each with its lock), then delete the category; the result says what was done
        MastersSrv.moveAndDeleteCat(nm, to).then(function (r) { if (r.ok) { closeMo(); go('masters'); toast('Moved ' + _nn(r.moved, 'product') + ' to ' + to + ' and deleted ' + SU.qt(nm)); } });
        return;
      }
      var before = DB.product_cats.slice(), moved = DB.products.filter(function (p) { return p.cat === nm; });
      if (!commit(function () {
        moved.forEach(function (p) { p.cat = to; });
        DB.product_cats = DB.product_cats.filter(function (c) { return c !== nm; });
      }, function () { DB.product_cats = before; moved.forEach(function (p) { p.cat = nm; }); }, 'the move')) return;
      closeMo(); go('masters'); toast('Moved ' + _nn(u.blocking, 'product') + ' to ' + to + ' and deleted ' + SU.qt(nm));
    }, { ok: 'Move and delete', width: '440px', tall: false });
}

/* ── Units ──────────────────────────────────────────────────────── */
function rMUnits() {
  return (DB.units.length ? '' : '<div class="empty" style="padding:28px"><div class="empty-title">No units yet</div>' + _emptyMore(0, 'Add unit') + '</div>') +
    _cardSearch('Search units') +
    _mNameTable('Unit Name', 'Unit', DB.units, function (u) { return SU.unitUsage(DB, u).products.length; },
      function (u) { return 'maxlength="12" onchange="unitRename(this)"'; }, 'drillUnitProducts', 'delUnit', _nn(DB.units.length, 'unit'));
}
function addUnit() { if (!_need('edit_masters')) return;
  openDlg('Add unit', '<div><label class="form-label" for="nu-name">Unit name *</label><input id="nu-name" maxlength="12" placeholder="Unit"></div>', function okUnit() {
    var n = document.getElementById('nu-name').value.trim();
    var nuf = document.getElementById('nu-name');
    if (!n) { _fieldBad(nuf, 'Type the unit name.'); return; }
    if (DB.units.some(function (u) { return u.toLowerCase() === n.toLowerCase(); })) { _fieldBad(nuf, 'Unit ' + SU.qt(n) + ' already exists.'); return; }
    if (typeof Similar !== 'undefined' && !Similar.allow('unit', n, {}, okUnit)) return;
    if (_srv()) { MastersSrv.addListItem('unit', n).then(function (ok) { if (ok) { closeMo(); go('masters'); toast('Unit added'); } }); return; }
    var before = DB.units.slice();
    if (!commit(function () { DB.units.push(n); }, function () { DB.units = before; }, 'the unit')) return;
    closeMo(); go('masters'); toast('Unit added');
  }, { width: '360px', tall: false });
}
function unitRename(el) { if (!_need('edit_masters')) return;
  var old = el.dataset.old, nn = el.value.trim();
  if (!nn) { toast('Unit cannot be empty.', 'warning'); el.value = old; _saveState('Not saved: type the unit'); return; }
  if (nn === old) return;
  if (DB.units.some(function (u) { return u !== old && u.toLowerCase() === nn.toLowerCase(); })) { toast('Unit ' + SU.qt(nn) + ' already exists.', 'warning'); el.value = old; _saveState('Not saved'); return; }
  if (typeof Similar !== 'undefined' && Similar.blocks('unit', nn, { orig: old })) { el.value = old; _saveState('Not saved'); return; }
  _saveState('Saving…');
  if (_srv()) { _saveAnswer(MastersSrv.renameListItem('unit', old, nn, el).then(function (ok) { if (ok) go('masters'); return ok; })); return; }
  var before = DB.units.slice(), moved = DB.products.filter(function (p) { return p.unit === old; });
  if (!commit(function () {
    DB.units[DB.units.indexOf(old)] = nn;
    moved.forEach(function (p) { p.unit = nn; });
  }, function () { DB.units = before; moved.forEach(function (p) { p.unit = old; }); }, 'the rename')) { el.value = old; _saveState('Not saved'); return; }
  go('masters'); _saveState('Saved');
}
function delUnit(name) { if (!_need('delete_masters')) return;
  var u = SU.unitUsage(DB, name);
  if (u.blocking) { _blockedDialog('Unit', name, u, null); return; }
  if (DB.units.length <= 1) { toast('Keep at least one unit.', 'warning'); return; }
  _askDel('Delete unit ' + SU.qt(name) + '?', 'Delete unit', function () {
    if (_srv()) { MastersSrv.delListItem('unit', name).then(function (r) { _srvDelDone(r, 'Unit', name, null); }); return; }
    var before = DB.units;
    if (!commit(function () { DB.units = DB.units.filter(function (x) { return x !== name; }); }, function () { DB.units = before; }, 'the deletion')) return;
    go('masters');
  }, 'Delete unit');
}

/* ── Products ───────────────────────────────────────────────────── */
/* the products the current search and filters show (every page of "Show more"); the bulk bar of js/bulk.js uses the same list */
function _prodFiltered(pc) {
  var q = _q(prodSearch); if (prodNoPrice) pc = pc || _priceCounts();
  return DB.products.filter(function (p) {
    if (q && _q(p.n + ' ' + p.spec + ' ' + p.size + ' ' + p.cat + ' ' + productNo(p) + ' ' + _partCodes(p)).indexOf(q) < 0) return false;
    if (prodCatFilter && p.cat !== prodCatFilter) return false;
    if (prodNoPrice && pc.p[p.id]) return false;
    return true;
  });
}
function _prodRows() {
  var pc = _priceCounts(), cats = _catsAll();
  var list = _prodFiltered(pc);
  list = _mSorted(list, 'products', function (p, c) { return c === 'prices' ? (pc.p[p.id] || 0) : _q(p[c]); });
  if (typeof lhGroupSort === 'function') list = lhGroupSort(list);
  var unitOpts = DB.units;
  var shown = list.length > prodLimit ? list.slice(0, prodLimit) : list;
  var html = shown.map(function (p, pi) {
    var id = Safe.esc(p.id), np = pc.p[p.id] || 0;
    return (typeof lhGroupHead === 'function' ? lhGroupHead(p, shown[pi - 1], 7 + (typeof bulkOn === 'function' && bulkOn('mprods') ? 1 : 0), list) : '') + '<tr' + (p.on === 0 ? ' class="m-off"' : '') + '>' +
      (typeof bulkRowCk === 'function' ? bulkRowCk('mprods', p.id, p.n) : '') +
      '<td class="mc-nm"><input class="fw6" maxlength="120" value="' + Safe.esc(p.n) + '" title="' + Safe.esc(p.n) + '" placeholder="Product name" aria-label="Product name" data-id="' + id + '" onchange="prodEdit(this.dataset.id,\'n\',this.value,this)">' + _usedIn('pid', p.id) + '</td>' +
      '<td class="mc-ct"><select aria-label="Product category" data-id="' + id + '" onchange="prodEdit(this.dataset.id,\'cat\',this.value,this)">' + cats.concat(cats.indexOf(p.cat) < 0 && p.cat ? [p.cat] : []).map(function (c) { return '<option' + (p.cat === c ? ' selected' : '') + '>' + Safe.esc(c) + '</option>'; }).join('') + '</select></td>' +
      '<td class="mc-sp"><input maxlength="300" value="' + Safe.esc(p.spec || '') + '" placeholder="Technical specification" aria-label="Technical specification" data-id="' + id + '" onchange="prodEdit(this.dataset.id,\'spec\',this.value,this)"></td>' +
      '<td class="mc-un"><select aria-label="Unit" data-id="' + id + '" onchange="prodEdit(this.dataset.id,\'unit\',this.value,this)">' + unitOpts.concat(unitOpts.indexOf(p.unit) < 0 && p.unit ? [p.unit] : []).map(function (u) { return '<option' + (p.unit === u ? ' selected' : '') + '>' + Safe.esc(u) + '</option>'; }).join('') + '</select></td>' +
      '<td class="td-c mc-on"><label class="mc-chk" data-info=""><input type="checkbox" class="form-check-input" ' + (p.on === 0 ? '' : 'checked') + ' aria-label="Active" data-id="' + id + '" onchange="prodEdit(this.dataset.id,\'on\',this.checked?1:0,this)" title="Active products appear in dropdowns"><span class="only-phone-i">Active</span></label></td>' +
      '<td class="td-c mc-pc"><span class="badge ' + (np > 0 ? 'badge-success' : 'badge-secondary') + '" title="Brands with a price for this product"' + (np > 0 ? _opens('drillProductPrices', p.id) : '') + '>' + Safe.num(np) + '<span class="only-phone-i">&nbsp;' + (np === 1 ? 'brand' : 'brands') + '</span></span></td>' +
      '<td class="td-actions mc-ac">' + Safe.raw(_rowActs(p.id, [{ i: 'edit', l: 'Edit prices and details of ' + p.n, f: 'openAddProductMo' }, { i: 'trash', l: 'Delete product ' + p.n, f: 'delProd', c: 'text-danger' }], 'Actions for ' + p.n)) + '</td></tr>';
  }).join('');
  if (list.length > shown.length) {
    html += '<tr class="empty-row"><td colspan="8" style="padding:12px;text-align:center"><span class="tx-sm tx-m">Showing ' + shown.length + ' of ' + list.length + ' products. </span>' +
      '<button class="btn btn-secondary" onclick="prodMore()">Show ' + Math.min(PROD_PAGE, list.length - shown.length) + ' more</button> <button class="btn btn-secondary" onclick="prodMore(true)">Show all</button></td></tr>';
  }
  return { html: Safe.raw(html), empty: html ? '' : Safe.raw('<div class="empty" style="padding:28px"><div class="empty-title">' + (DB.products.length ? 'No matching products' : 'No products yet') + '</div>' + _emptyMore(DB.products.length, 'Add product', "mClearAll('prod')") + '</div>'), count: list.length };
}
function rMProds() {
  var r = _prodRows();
  var pc = _priceCounts(), none = DB.products.filter(function (x) { return !pc.p[x.id]; }).length;
  return lhTools('<input id="pr-search" class="lh-search" aria-label="Search products" placeholder="Search products…" value="' + Safe.esc(prodSearch) + '" oninput="mFilterInput(\'prod\',this.value)" autocomplete="off">' +
      lhFilter((prodCatFilter ? 1 : 0) + (prodNoPrice ? 1 : 0), '<label class="lh-f">Category<select aria-label="Filter by category" onchange="mFilterSet(\'prodCat\',this.value)"><option value="">All categories</option>' + _catsAll().map(function (c) { return '<option' + (prodCatFilter === c ? ' selected' : '') + '>' + Safe.esc(c) + '</option>'; }).join('') + '</select></label>', "mClearFilters('prod')") +
      lhWarn([{ label: 'Products with no price', n: none, on: prodNoPrice, code: "mToggleNoPrice('prod')" }])) +
    (typeof bulkHost === 'function' ? bulkHost('mprods') : '') +
    '<div class="o_card o_card_flush" style="overflow:hidden">' +
    '<div class="o_list_renderer" id="mp-wrap"' + (r.count ? '' : ' style="display:none"') + '><table class="o_list_table iet cards m-prods"><thead><tr>' + (typeof bulkHead === 'function' ? bulkHead('mprods') : '') + _mTh('products', 'n', 'Product Name', '', 'min-width:155px') + _mTh('products', 'cat', 'Category', '', 'width:130px') + '<th scope="col" style="min-width:160px">Technical Specification</th>' + _mTh('products', 'unit', 'Unit', '', 'width:70px') + '<th scope="col" style="width:56px" class="td-c">Active</th>' + _mTh('products', 'prices', 'Brands', 'td-c', 'width:64px') + '<th scope="col" style="width:84px"><span class="sr-only">Actions</span></th></tr></thead>' +
    '<tbody id="mp-body">' + Safe.esc(r.html) + '</tbody></table></div><div id="mp-empty">' + Safe.esc(r.empty) + '</div>' +
    '<div class="lh-count"><span id="pr-count">' + r.count + ' shown</span> of ' + DB.products.length + '</div>' +
    '<div class="alert alert-info m-foot">Edit inline. Brands = number of brands with a price for the product. A product used in BOM templates or saved quotes cannot be deleted - deactivate it.</div></div>';
}
function prodEdit(id, field, val, el, quiet) { if (!_need('edit_masters')) return false;
  var p = DB.products.find(function (x) { return _same(x.id, id); }); if (!p) return false;
  var newCat = false;
  if (field === 'n') {
    val = String(val).trim();
    if (!val) { toast('Product name cannot be empty.', 'warning'); if (el) el.value = p.n; _saveState('Not saved: type the product name'); return false; }
    if (SU.nameExists(DB.products, val, p.id)) { toast('A product named ' + SU.qt(val) + ' already exists.', 'warning'); if (el) el.value = p.n; _saveState('Not saved'); return false; }
    if (typeof Similar !== 'undefined' && Similar.blocks('product', val, { orig: p, rec: p })) { if (el) el.value = p.n; _saveState('Not saved'); return false; }
  }
  if (field === 'cat' && p.cat !== val) {
    var same_ci = _catsAll().filter(function (c) { return String(c).toLowerCase() === String(val).trim().toLowerCase(); })[0];
    if (same_ci) val = same_ci;                      // "ac protection" is the existing "AC Protection", not a second category
    else { val = String(val).trim(); if (!val) { toast('Category cannot be empty.', 'warning'); if (el) el.value = p.cat || ''; _saveState('Not saved: choose a category'); return false; } newCat = true; }
  }
  if (['n', 'cat', 'spec', 'size', 'unit', 'on'].indexOf(field) < 0) return false;      // only these fields exist
  var nv = field === 'on' ? (val ? 1 : 0) : val, sv = _saveFields(p, [field]), pcBefore = DB.product_cats.slice();
  _saveState('Saving…');
  if (_srv()) return _saveAnswer(MastersSrv.prodEdit(id, field, nv, el, newCat).then(function (ok) { if (ok && field === 'on' && !quiet) toast((nv ? 'Product shown: ' : 'Product hidden: ') + p.n); return ok; }));
  if (!commit(function () { if (newCat) DB.product_cats.push(val); p[field] = nv; }, function () { DB.product_cats = pcBefore; _restoreFields(p, sv); }, 'the product change')) { _revertInput(el, field, p); _saveState('Not saved'); return false; }
  _saveState('Saved');
  if (field === 'on' && !quiet) toast((nv ? 'Product shown: ' : 'Product hidden: ') + p.n);
  return true;
}
/* one Add Product dialog for the whole app (rule 2): the one of the price list, which also takes a new category and the brand prices */
function addProduct() { openPriceLines(); }           /* new products are made by lines (js/pricelist.js); the form window is only for changing one product */
/* products are managed in Product Manager: after a change, redraw the page the person is on */
function _prodRedraw() { go(typeof PAGE !== 'undefined' && PAGE === 'pricelist' ? 'pricelist' : 'masters'); }
function plToggleProd(id) {
  var p = DB.products.find(function (x) { return _same(x.id, id); }); if (!p) return;
  var r = prodEdit(id, 'on', p.on === 0 ? 1 : 0, { value: p.n });
  if (r && typeof r.then === 'function') r.then(function () { _prodRedraw(); }); else if (r) _prodRedraw();
}
function delProd(id) { if (!_need('delete_masters')) return;
  var p = DB.products.find(function (x) { return _same(x.id, id); }); if (!p) return;
  var u = SU.productUsage(_usageDb(), id);
  var deact = p.on !== 0 ? function () {
    var r = prodEdit(id, 'on', 0, { value: p.n }, true);
    if (r && typeof r.then === 'function') r.then(function (ok) { if (ok) { _prodRedraw(); toast('Product deactivated'); } });
    else if (r) { _prodRedraw(); toast('Product deactivated'); }
  } : null;
  if (u.blocking) {
    _blockedDialog('Product', p.n, u, deact);
    return;
  }
  _askDel('Delete product ' + SU.qt(p.n) + (u.prices ? ' and its ' + u.prices + ' price' + (u.prices > 1 ? 's' : '') : '') + '?', 'Delete product', function () {
    if (_srv()) { MastersSrv.delProduct(id).then(function (r) { _srvDelDone(r, 'Product', p.n, deact); }); return; }
    var savedPrices = Object.assign({}, DB.prices), savedProducts = DB.products;
    if (!commit(function () {
      SU.removePricesForProduct(DB.prices, id, DB.brands.map(function (x) { return x.id; }), DB.products.map(function (x) { return x.id; }));
      DB.products = DB.products.filter(function (x) { return !_same(x.id, id); });
    }, function () { DB.prices = savedPrices; DB.products = savedProducts; }, 'the deletion')) return;
    _prodRedraw();
  }, 'Delete product');
}

/* ── BOM templates list ─────────────────────────────────────────── */
var bomNoPrice = false;
/* the field filters of the list, one string 'field=value|field=value' (chips and favorites keep it as they do the tags) */
var _bomAttrFilter = '';
var _BOM_FLT_ORDER = ['ph', 'vdc', 'in', 'out', 'prot', 'ip', 'kw'];
function _bomFltDefs() {
  if (typeof BomAttrs === 'undefined') return [];
  var at = function (f) { var i = _BOM_FLT_ORDER.indexOf(f.key); return i < 0 ? _BOM_FLT_ORDER.length : i; };
  return BomAttrs.defs().filter(function (f) { return f.active && f.filter; }).sort(function (a, b) { return at(a) - at(b); });
}
/* what one BOM says: its group, hidden or not, and each field of its box kind: filled, else what its lines and text state */
function _bomVals(t) {
  var out = { cat: t.cat ? [String(t.cat)] : [], hidden: t._active === false ? ['yes'] : [] };
  if (typeof BomAttrs === 'undefined') return out;
  var a = Object.assign({}, BomAttrs.initial({ n: t.n, cat: t.cat, specs: t.specs, tags: t.tags, items: t.items }), t.attrs || {});
  var own = BomAttrs.kind(t.cat) === 'other' ? null : BomAttrs.fields(t.cat).map(function (f) { return f.key; });
  _bomFltDefs().forEach(function (f) {
    var v = own && own.indexOf(f.key) < 0 ? '' : String(a[f.key] || '').trim();
    out[f.key] = !v ? [] : f.type === 'multi' ? v.split(',').map(function (x) { return x.trim(); }).filter(Boolean) : [v];
  });
  /* '|' separates the ticked filters in one string (_fl): a value that holds one travels as a private character */
  Object.keys(out).forEach(function (k) { out[k] = out[k].map(function (x) { return x.replace(/\|/g, '\uE000'); }); });
  return out;
}
function _bomFltSel() {
  var sel = {};
  if (DB.boms.length) {                             /* a field that was hidden or left the filters takes its ticks with it */
    var live = _bomFltDefs().map(function (f) { return f.key; }).concat('cat', 'hidden');
    _bomAttrFilter = _fl(_bomAttrFilter).filter(function (x) { return live.indexOf(x.slice(0, x.indexOf('='))) >= 0; }).join('|');
  }
  _fl(_bomAttrFilter).forEach(function (x) { var i = x.indexOf('='); if (i > 0) (sel[x.slice(0, i)] || (sel[x.slice(0, i)] = [])).push(x.slice(i + 1)); });
  return sel;
}
function _bomFltText(key, v, f) {
  v = String(v).replace(/\uE000/g, '|');
  if (key === 'hidden') return 'Hidden';
  if (!f) return v;
  if (f.type === 'tick') return f.label;
  if (key === 'ph') return v + ' Phase';
  if (key === 'in' || key === 'out') return v + (key === 'in' ? ' In' : ' Out');
  return v + (f.unit && v !== 'None' ? ' ' + f.unit : '');
}
function _bomFltLabel(code) {
  var i = String(code).indexOf('='), key = String(code).slice(0, i);
  return _bomFltText(key, String(code).slice(i + 1), _bomFltDefs().filter(function (f) { return f.key === key; })[0]);
}
/* lines of a template that have no price (never counted for a role that does not see rates) */
function _tmplUnpriced(t) {
  if (typeof _ratesHidden === 'function' && _ratesHidden()) return 0;
  return (t.items || []).filter(function (i) { return !tmplRate(i); }).length;
}
/* the BOMs of the list: { exact: what the search and filters match (the bulk bar works on these), related: shown under "Related" } */
function _bomSearched() {
  var tg = _q(_bomTagFilter), sel = _bomFltSel(), keys = Object.keys(sel);
  var pool = DB.boms.filter(function (t) {
    if (bomNoPrice && !_tmplUnpriced(t)) return false;
    if (tg && !(t.tags && t.tags.some(function (x) { return _fl(_bomTagFilter).some(function (g) { return _q(x).indexOf(_q(g)) >= 0; }); }))) return false;
    if (keys.length) {                              /* any of the ticked values inside a group, every ticked group */
      var v = _bomVals(t);
      return keys.every(function (k) { return sel[k].some(function (x) { return (v[k] || []).indexOf(x) >= 0; }); });
    }
    return true;
  });
  return bomSearch.trim() ? SearchMatch.boms(bomSearch, pool, DB) : { exact: pool, related: [] };
}
function _bomFiltered() { return _bomSearched().exact; }
/* the tags as single words (imported tags are often one long string), without the words a group of the panel already offers */
function _bomTagWords(vals, groups) {
  var carriers = new Map(), skip = {};
  DB.boms.forEach(function (t, i) {
    String(t.cat || '').toLowerCase().split(/\s+/).forEach(function (w) { skip[w] = 1; });
    (t.tags || []).forEach(function (tg) {
      String(tg).toLowerCase().split(/[\s,;|]+/).forEach(function (w) { if (w) (carriers.get(w) || carriers.set(w, []).get(w)).push(i); });
    });
  });
  groups.forEach(function (g) { g.options.forEach(function (o) { skip[String(o.v).toLowerCase()] = 1; skip[o.label.toLowerCase()] = 1; }); });
  delete skip.yes;
  var words = [];
  carriers.forEach(function (at, w) {
    if (skip[w] || (vals.length > 1 && new Set(at).size === vals.length)) return;      /* a word every BOM carries ("solar") narrows nothing */
    var said = typeof BomAttrs === 'undefined' ? {} : BomAttrs.parse({ n: w });      /* "600v", "fst", "1ph": offered by a group for every BOM that has the word */
    if (Object.keys(said).some(function (k) { return at.every(function (i) { return (vals[i][k] || []).indexOf(said[k]) >= 0; }); })) return;
    words.push(w);
  });
  return words.sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); });
}
/* the Filters column: one labelled row per group (box type, then the fields marked as a filter), the tags last */
function _bomFltHtml() {
  var vals = DB.boms.map(_bomVals), sel = _bomFltSel();
  var groups = [{ key: 'cat', title: 'Box type' }].concat(_bomFltDefs().map(function (f) { return { key: f.key, title: f.label, f: f }; }), [{ key: 'hidden', title: 'Status' }]).map(function (g) {
    var found = (sel[g.key] || []).slice();
    vals.forEach(function (v) { (v[g.key] || []).forEach(function (x) { if (found.indexOf(x) < 0) found.push(x); }); });
    var opts = g.f && g.f.type !== 'number' ? g.f.options : [];
    found.sort(function (a, b) { return opts.indexOf(a) - opts.indexOf(b) || a.localeCompare(b, undefined, { numeric: true }); });
    g.options = found.map(function (v) { return { v: v, label: _bomFltText(g.key, v, g.f) }; });
    return g;
  }).filter(function (g) { return g.options.length; });
  var chip = function (on, data, code, label) {
    return '<button type="button" class="btn btn-secondary btn-sm bm-tagbtn' + (on ? ' on' : '') + '" aria-pressed="' + (on ? 'true' : 'false') + '" ' + data + ' title="' + Safe.attr(label) + '" onclick="' + code + '">' + Safe.esc(label) + '</button>';
  };
  var row = function (title, chips) { return '<div class="bm-fg" role="group" aria-label="' + Safe.attr(title) + '"><div class="bm-fl">' + Safe.esc(title) + '</div><div class="bm-fo">' + chips + '</div></div>'; };
  var html = groups.map(function (g) {
    return row(g.title, g.options.map(function (o) {
      return chip((sel[g.key] || []).indexOf(o.v) >= 0, 'data-f="' + Safe.attr(g.key + '=' + o.v) + '"', 'bomFltSet(this.dataset.f)', o.label);
    }).join(''));
  }).join('');
  var words = _bomTagWords(vals, groups);
  _fl(_bomTagFilter).forEach(function (w) { if (words.indexOf(w.toLowerCase()) < 0) words.push(w); });
  if (words.length) html += row('Tags', words.map(function (w) { return chip(_fhas(_bomTagFilter, w), 'data-tag="' + Safe.attr(w) + '"', 'bomTagSet(this.dataset.tag)', w); }).join(''));
  return html ? '<div id="bom-flt">' + html + '</div>' : '';
}
function bomClearAll() { bomSearch = ''; _bomTagFilter = ''; _bomAttrFilter = ''; bomNoPrice = false; go('masters'); }
function bomFltSet(code) { _bomAttrFilter = _ftog(_bomAttrFilter, code, ''); go('masters'); }
function bomTagSet(tg) {
  _bomTagFilter = tg ? _ftog(_bomTagFilter, tg, '') : '';
  go('masters');                    // the list, the tags and the Filter count in the title line
}
/* the count and "BOM Master" sit in the title line; "From past quotes" is in the gear list, kits have their own page */
function _bomCountText(n) { return n + (n !== DB.boms.length ? ' of ' + DB.boms.length : '') + (n === 1 ? ' BOM' : ' BOMs'); }
function _bomHeadHtml() {
  return '<div class="bm-head"><span class="tx-sm tx-m" id="bom-count" role="status">' + _bomCountText(_bomFiltered().length) + '</span>' +
    (typeof specButtonHtml === 'function' ? specButtonHtml() : '') + '</div>';
}
function _bomListHtml() {
  var found = _bomSearched(), list = found.exact, rows = list.concat(found.related);
  var cols = typeof bulkOn === 'function' && bulkOn('boms') ? 7 : 6;
  if (!rows.length) return '<div class="empty o_card"><div class="fw6">' + (DB.boms.length ? 'No matching BOMs' : 'No BOMs yet') + '</div>' + (DB.boms.length ? '<div class="empty-sub">Try a different search, or clear the filters.</div><button class="btn btn-secondary mt3" onclick="bomClearAll()">Clear filters</button>' : (typeof _userCan !== 'function' || _userCan('edit_masters') ? '<div class="empty-sub">Add the first BOM.</div><button type="button" class="btn btn-secondary mt3" onclick="openBomBuilder(null)">' + _ico('plus') + 'New BOM</button>' : '')) + '</div>';
  return '<div class="o_card o_card_flush" style="overflow:hidden"><table class="o_list_table cards m-boms"><thead><tr>' + (typeof bulkHead === 'function' ? bulkHead('boms') : '') + '<th scope="col" style="min-width:180px">BOM name</th><th scope="col" style="width:100px">Group</th><th scope="col" style="min-width:150px">Specs</th><th scope="col" style="width:52px;text-align:center">Items</th><th scope="col" style="width:100px;text-align:right">Cost ₹</th><th scope="col" style="width:230px"><span class="sr-only">Actions</span></th></tr></thead><tbody class="hov" id="bom-tmpl-tbody">' +
    (list.length ? '' : '<tr class="bm-rel-row"><td colspan="' + cols + '">No matching BOMs</td></tr>') +
    rows.map(function (t, ti) {
      var rel = ti >= list.length;                  /* a related row has no tick box: a bulk action never reaches beyond the matches */
      var items = t.items || [], cost = 0, unpriced = _tmplUnpriced(t);
      items.forEach(function (i) { cost += round2((+i.qty || 0) * (tmplRate(i) || 0)); });
      cost = round2(cost);
      var n = Safe.num(ti);          /* no "Custom" badge: the server does not keep it, so it showed on a clone and not on a template made by hand */
      var hidden = t._active === false;
      var head = ti === list.length ? '<tr class="bm-rel-row"><td colspan="' + cols + '"><h4 class="srch-rel-h">Related</h4></td></tr>' : '';
      var main = head + '<tr class="bom-row' + (hidden ? ' m-off' : '') + '" id="btr-main-' + n + '" data-id="' + Safe.esc(t.id) + '" onclick="openBomDetails(this.dataset.id)">' + (rel ? (cols === 7 ? '<td class="bulk-ck-td"></td>' : '') : (typeof bulkRowCk === 'function' ? bulkRowCk('boms', t.id, t.n, '', true) : '')) + '<td class="bm-nm fw7 tx-sm"><div class="bm-cell">' + (_bomImagesOn() ? '<span class="bm-thumb">' + (t.img ? '<img src="' + Safe.attr(t.img) + '" alt="" loading="lazy" onerror="this.remove()">' : '') + '</span>' : '') + '<div class="bm-txt"><button type="button" class="bm-open" aria-haspopup="dialog" aria-label="' + Safe.attr('Details of ' + t.n) + '"><span class="bm-n">' + Safe.esc(t.n) + '</span></button>' + (hidden ? '<span class="bm-pill" title="Hidden: not offered when you start a quote from a BOM">Hidden</span>' : '') + '</div></div></td>' +
        '<td class="bm-ct">' + Safe.raw(catTag(t.cat || '')) + '</td><td class="bm-sp tx-xs tx-m">' + Safe.esc(t.specs || '') + '</td><td class="bm-it"><span class="only-phone-i fw4">Items&nbsp;</span>' + items.length + '</td>' +
        '<td class="bm-co mono tx-r">' + (unpriced ? '<span class="badge badge-danger" title="items without a price">' + unpriced + ' unpriced</span> ' : '') + '₹' + _fmtPrice(cost) + '</td>' +
        '<td class="bm-ac" onclick="event.stopPropagation()">' + (hidden ? '' : '<button type="button" class="btn btn-secondary btn-sm bm-nq" data-id="' + Safe.esc(t.id) + '" onclick="quoteFromTemplate(this.dataset.id)" title="New quote with ' + Safe.attr(t.n) + '" aria-label="New quote with ' + Safe.attr(t.n) + '">' + _ico('docplus') + '</button>') +
          (typeof _userCan === 'function' && !_userCan('edit_masters') ? '' : '<button type="button" class="btn btn-secondary btn-sm bm-ed" data-id="' + Safe.esc(t.id) + '" onclick="openBomBuilder(this.dataset.id)" title="Edit BOM ' + Safe.attr(t.n) + '" aria-label="Edit BOM ' + Safe.attr(t.n) + '">' + _ico('edit') + '</button>') + Safe.raw(_rowActs(t.id, [
          { i: 'template', l: 'Use ' + t.n + ' in a new quote', f: 'loadAndBuild', t: 'Use' },
          { i: 'clone', l: 'Clone BOM ' + t.n, f: 'cloneBom', t: 'Clone' },
          { i: hidden ? 'restore' : 'void', l: (hidden ? 'Show BOM ' : 'Hide BOM ') + t.n, f: 'bomToggleActive', t: hidden ? 'Show' : 'Hide' },
          { i: 'trash', l: 'Delete BOM ' + t.n, f: 'delBomTmpl', c: 'text-danger' }], 'Actions for ' + t.n)) + '</td></tr>';
      return main;
    }).join('') + '</tbody></table></div>';
}
/* what the total of a template is made of: the price matrix, plus fixed template prices / older template prices where there are any */
function _bomTotalLabel(items) {
  var fx = 0, tp = 0;
  items.forEach(function (it) { var s = tmplSource(it); if (s === 'fixed') fx++; else if (s === 'template') tp++; });
  var extra = []; if (fx) extra.push(fx + ' fixed price' + (fx > 1 ? 's' : '')); if (tp) extra.push(tp + ' template price' + (tp > 1 ? 's' : ''));
  return 'Total at Product Manager rates' + (extra.length ? ' (with ' + extra.join(' and ') + ')' : '');
}
function rMBoms() {
  if (typeof BomLib !== 'undefined' && BomLib.isOpen()) return BomLib.page();           /* "From past quotes" (js/bom-library.js) */
  var flt = _bomFltHtml();
  return lhTools('<input id="bom-search" class="lh-search" aria-label="Search BOMs" placeholder="Search BOMs…" value="' + Safe.esc(bomSearch) + '" oninput="mFilterInput(\'bom\',this.value)" autocomplete="off">' +
      (flt ? lhFilter(_fl(_bomAttrFilter).length + _fl(_bomTagFilter).length, flt, 'bomClearAll()') : '') +
      lhWarn([{ label: 'BOMs with a line without a price', n: DB.boms.filter(_tmplUnpriced).length, on: bomNoPrice, code: "mToggleNoPrice('bom')" }]) + _bomHeadHtml()) +
    (typeof bulkHost === 'function' ? bulkHost('boms') : '') +
    '<div id="bom-list">' + _bomListHtml() + '</div>';
}
/* The details of one BOM, in a popup over the list (owner rule 2026-12-17: details open in a popup, never as rows that drop down) */
function _bomDetailsHtml(t) {
  var items = t.items || [], cost = 0;
  var rows = items.map(function (it, ii) {
    var p = gPr(it.pid), b = gB(it.bid), rate = tmplRate(it) || 0, src = tmplSource(it);
    cost += round2((+it.qty || 0) * rate);
    return '<tr><td class="bs-it"><span class="bs-n">' + (ii + 1) + '.</span><span class="fw6">' + (p ? Safe.esc(p.n) : '<span class="tx-R">missing product ' + Safe.esc(it.pid) + '</span>') + '</span>' +
      (SU.lineSpec(p, it.variant, '', true) ? '<span class="bs-sz">' + Safe.esc(SU.lineSpec(p, it.variant, '', true)) + '</span>' : '') + '</td>' +
      '<td class="bs-br">' + (b ? Safe.esc(b.n) : '<span class="tx-R">missing brand</span>') + '</td>' +
      '<td class="bs-qt">' + Safe.esc(it.qty) + '</td>' +
      '<td class="bs-um">' + Safe.esc(p ? (p.unit || 'Nos') : '') + '</td>' +
      '<td class="bs-rt mono">' + (rate ? '₹' + _fmtPrice(rate) + (src === 'fixed' ? ' <span class="badge badge-primary" title="Fixed template price: it ignores Product Manager">fixed</span>' : src === 'template' ? ' <span class="badge badge-secondary tx-cap" title="Product Manager has no price for this brand yet, so the older template price is used">template price</span>' : '') : '<span class="tx-R">No price</span>') + '</td>' +
      '<td class="bs-tt mono">' + (rate ? '₹' + _fmtPrice(rate * (+it.qty || 0)) : '—') + '</td></tr>';
  }).join('');
  var tags = (t.tags || []).map(function (tg) { return '<span class="bm-pill">' + Safe.esc(tg) + '</span>'; }).join('');
  var pic = _bomImagesOn() && t.img ? '<div class="bm-pop-img"><img src="' + Safe.attr(t.img) + '" alt="' + Safe.attr(t.n) + '" onerror="this.parentNode.remove()"></div>' : '';
  return '<div class="bm-pop">' + pic + '<div class="bm-pop-info"><div class="bm-pop-facts">' + Safe.raw(catTag(t.cat || '')).toString() + (t.specs ? '<span>' + Safe.esc(t.specs) + '</span>' : '') + tags + '</div>' +
    (typeof BomAttrs !== 'undefined' ? BomAttrs.summaryHtml(BomAttrs.initial(t), t.cat, true) : '') + '</div></div>' +
    '<div class="bm-pop-lines"><table class="bom-sub"><thead class="bs-head"><tr><th scope="col" class="bs-h-it">Component</th><th scope="col" class="bs-h-br">Brand</th><th scope="col" class="bs-h-qt">Qty</th><th scope="col" class="bs-h-um">UOM</th><th scope="col" class="bs-h-rt">Rate</th><th scope="col" class="bs-h-tt">Amount</th></tr></thead><tbody>' + rows +
    '<tr class="bs-total"><td colspan="5">' + Safe.esc(_bomTotalLabel(items)) + '</td><td class="mono">₹' + _fmtPrice(round2(cost)) + '</td></tr></tbody></table></div>';
}
function openBomDetails(id) {
  var t = gBom(id); if (!t) return;
  var canEdit = typeof _userCan !== 'function' || _userCan('edit_masters'), canQuote = canEdit && t._active !== false;
  openDlg(t.n, _bomDetailsHtml(t), canQuote ? function () { closeMo(); quoteFromTemplate(id); } : null,
    { ok: 'New quote', cancel: 'Close', width: '1080px', extra: canEdit ? Safe.raw('<button type="button" class="btn btn-secondary" data-id="' + Safe.esc(t.id) + '" onclick="closeMo();openBomBuilder(this.dataset.id)">Edit BOM</button>') : '' });
}
function loadAndBuild(id) { if (!_need('edit_masters')) return; newQuote(false, function () { if (!BLD.boms) BLD.boms = []; if (!BLD.boms.length) BLD.boms = [newBomEntry('BOM 1')]; BLD.activeBom = 0; loadTmpl(id); BLD.step = 2; go('build'); }); }   /* newQuote asks first when the estimate has unsaved changes; the rest runs after it agrees */
function cloneBom(id) { if (!_need('edit_masters')) return;
  var t = gBom(id); if (!t) return;
  var tc = JSON.parse(JSON.stringify(t)), taken = {}, base = 'Copy of ' + t.n, n = base, i = 2;
  DB.boms.forEach(function (b) { taken[b.id] = 1; });
  while (SU.nameExists(DB.boms, n)) n = base + ' (' + (i++) + ')';
  tc.id = SU.genId('t', taken); tc.n = n; tc.custom = true; delete tc.updatedAt;
  if (_srv()) { MastersSrv.saveTemplate(null, { n: tc.n, cat: tc.cat, specs: tc.specs, tags: tc.tags, items: tc.items, attrs: tc.attrs, custom: true }).then(function (ok) { if (ok) { go('masters'); toast('Cloned: ' + tc.n); } }); return; }
  if (commit(function () { DB.boms.push(tc); }, function () { DB.boms = DB.boms.filter(function (x) { return x !== tc; }); }, 'the copy')) { go('masters'); toast('Cloned: ' + tc.n); }
}
/* Hide / Show of ONE template: the same change as the bulk bar (the template's active flag); the toast names it */
function bomToggleActive(id) { if (!_need('edit_masters')) return;
  var t = gBom(id); if (!t) return;
  var want = t._active === false, sv = _saveFields(t, ['_active']);
  var done = function () { go('masters'); toast((want ? 'BOM shown: ' : 'BOM hidden: ') + t.n); };
  if (_srv()) { MastersSrv.templateEditQuiet(t.id, { _active: want }).then(done, function (e) { toast(Store.messageFor(e), 6000, 'error'); }); return; }
  if (commit(function () { t._active = want; }, function () { _restoreFields(t, sv); }, 'the Hide / Show change')) done();
}
function delBomTmpl(id) { if (!_need('delete_masters')) return;
  var t = gBom(id); if (!t) return;
  var u = SU.bomUsage(DB, id), inWiz = BLD && BLD.boms && BLD.boms.some(function (b) { return _same(b.tmplId, id); });
  var msg = 'Delete BOM ' + SU.qt(t.n) + '?' + (u.blocking ? '\n\nIt was used for ' + _nn(u.blocking, 'saved quote') + ' (' + u.quotes.slice(0, 4).join(', ') + '). Those quotes keep their own copy of the items and are not changed.' : '') + (inWiz ? '\n\nIt is loaded in your current estimate.' : '');
  function doDelete() {
    if (_srv()) { MastersSrv.delTemplate(id).then(function (ok) { if (ok) go('masters'); }); return; }
    var before = DB.boms;
    if (!commit(function () { DB.boms = DB.boms.filter(function (b) { return !_same(b.id, id); }); }, function () { DB.boms = before; }, 'the deletion')) return;
    go('masters');
  }
  /* a template that was used or is open in the estimate is always asked about; the "confirm before delete" setting only skips the plain case */
  if (u.blocking || inWiz) askConfirm(msg, { title: 'Delete BOM', okLabel: 'Delete BOM', danger: true }, doDelete);
  else _askDel(msg, 'Delete BOM', doDelete, 'Delete BOM');
}

/* ── BOM groups ─────────────────────────────────────────────────── */
function openBomGroupManager() { if (!_need('edit_masters')) return;
  var g = DB.bomGroups;
  var rows = g.map(function (grp, i) {
    var cnt = SU.groupUsage(DB, grp).blocking;
    return '<div class="bg-row">' +
      '<input aria-label="Group name" maxlength="80" value="' + Safe.esc(grp) + '" data-i="' + i + '" style="flex:1;padding:5px 9px" onchange="bomGroupRename(this)">' +
      '<span class="tx-xs tx-m"' + (cnt ? _opens('drillGroupTmpls', grp).replace('style="cursor:pointer"', 'style="width:70px;cursor:pointer"') : ' style="width:70px"') + '>' + Safe.num(cnt) + ' BOM' + (cnt === 1 ? '' : 's') + '</span>' +
      (typeof _userCan === 'function' && !_userCan('delete_masters') ? '' : '<button type="button" class="btn btn-secondary btn-sm text-danger" data-i="' + i + '" onclick="bomGroupDelete(+this.dataset.i)" title="Delete group ' + Safe.attr(grp) + '" aria-label="Delete group ' + Safe.attr(grp) + '">' + _ico('trash') + '</button>') + '</div>';
  }).join('');
  openDlg('Manage BOM groups',
    '<div class="bg-list">' + (rows || '<div class="p4 tx-m">No groups</div>') + '</div><div id="bg-save" role="status" class="tx-xs tx-m"></div>' +
    '<div style="display:flex;gap:8px"><input id="gg-new" aria-label="New group name" maxlength="80" oninput="bomGroupCount(this)" placeholder="New group name…" style="flex:1" onkeydown="if(event.key===\'Enter\')bomGroupAdd()"><button class="btn btn-secondary" onclick="bomGroupAdd()">' + _ico('plus') + 'Add group</button></div><div class="tx-xs tx-m" id="gg-count" style="margin-top:4px">0 / 80 characters</div>',
    null, { cancel: 'Close', width: '520px', tall: false });
}
function _groupName(v) { return String(v == null ? '' : v).trim().replace(/\s+/g, ' ').slice(0, 80); }          /* 80 = the server's limit; the boxes stop typing at 80, nothing is cut silently */
function bomGroupCount(el) { var c = document.getElementById('gg-count'); if (c && el) c.textContent = String(el.value || '').length + ' / 80 characters'; }
function bomGroupAdd() { if (!_need('edit_masters')) return;
  var n = _groupName((document.getElementById('gg-new') || {}).value);
  if (!n) { toast('Enter a group name.', 'warning'); return; }
  if (DB.bomGroups.some(function (x) { return x.toLowerCase() === n.toLowerCase(); })) { toast('Group ' + SU.qt(n) + ' already exists.', 'warning'); return; }
  if (typeof Similar !== 'undefined' && !Similar.allow('group', n, {}, bomGroupAdd)) return;
  if (_srv()) { MastersSrv.addListItem('group', n).then(function (ok) { if (ok) openBomGroupManager(); }); return; }
  var before = DB.bomGroups.slice();
  if (commit(function () { DB.bomGroups.push(n); }, function () { DB.bomGroups = before; }, 'the group')) openBomGroupManager();
}
function bomGroupRename(el) { if (!_need('edit_masters')) return;
  var i = +el.dataset.i, old = DB.bomGroups[i], n = _groupName(el.value);
  if (!n) { toast('Group name cannot be empty.', 'warning'); el.value = old; _groupState('Not saved: type the group name'); return; }
  if (n === old) return;
  if (DB.bomGroups.some(function (x, j) { return j !== i && x.toLowerCase() === n.toLowerCase(); })) { toast('Group ' + SU.qt(n) + ' already exists.', 'warning'); el.value = old; _groupState('Not saved'); return; }
  if (typeof Similar !== 'undefined' && Similar.blocks('group', n, { orig: old })) { el.value = old; _groupState('Not saved'); return; }
  _groupState('Saving…');
  /* specification fields that are only for this group follow its new name (js/spec-master.js keeps the list) */
  var specs = Array.isArray(DB.specFields) && DB.specFields.some(function (f) { return (f.applies || []).indexOf(old) >= 0; }) ? DB.specFields : null;
  var renamed = specs && specs.map(function (f) { return Object.assign({}, f, { applies: (f.applies || []).map(function (a) { return a === old ? n : a; }) }); });
  if (_srv()) { MastersSrv.renameListItem('group', old, n, el).then(function (ok) { if (ok && renamed) MastersSrv.saveSpecs(renamed); if (ok) { openBomGroupManager(); if (PAGE === 'masters') go('masters'); } _groupState(ok ? 'Saved' : 'Not saved'); }); return; }
  var before = DB.bomGroups.slice(), moved = DB.boms.filter(function (b) { return b.cat === old; });
  if (!commit(function () { DB.bomGroups[i] = n; moved.forEach(function (b) { b.cat = n; }); if (renamed) DB.specFields = renamed; }, function () { DB.bomGroups = before; moved.forEach(function (b) { b.cat = old; }); if (specs) DB.specFields = specs; }, 'the rename')) { el.value = old; _groupState('Not saved'); return; }
  if (renamed && typeof specApply === 'function') specApply();
  openBomGroupManager(); if (PAGE === 'masters') go('masters');
  _groupState('Saved');
}
function bomGroupDelete(i) { if (!_need('delete_masters')) return;
  var grp = DB.bomGroups[i]; if (grp === undefined) return;
  var cnt = SU.groupUsage(DB, grp).blocking;
  if (DB.bomGroups.length <= 1 && cnt) { toast('Cannot delete the only group while it has BOMs.', 'warning'); return; }
  var target = null, moved = [];
  if (cnt) {
    target = DB.bomGroups.filter(function (x, j) { return j !== i && x === 'Custom'; })[0] || DB.bomGroups.filter(function (x, j) { return j !== i; })[0];
  }
  var others = DB.bomGroups.filter(function (x, j) { return j !== i; });
  function doDelete() {
    if (_srv()) {
      (cnt ? MastersSrv.moveGroupAndDelete(grp, target) : MastersSrv.delListItem('group', grp)).then(function (r) {
        if (r.ok) { openBomGroupManager(); if (PAGE === 'masters') go('masters'); } else if (r.inUse) _blockedDialog('Group', grp, {}, null, r.message);
      });
      return;
    }
    if (cnt) moved = DB.boms.filter(function (b) { return b.cat === grp; });
    var before = DB.bomGroups.slice();
    if (!commit(function () { moved.forEach(function (b) { b.cat = target; }); DB.bomGroups.splice(i, 1); }, function () { DB.bomGroups = before; moved.forEach(function (b) { b.cat = grp; }); }, 'the deletion')) return;
    openBomGroupManager(); if (PAGE === 'masters') go('masters');
  }
  if (cnt) openDlg('Delete group ' + SU.qt(grp),                                  /* the templates of the group go where the person says, not silently to the first other group */
    '<div class="alert alert-info">' + _nn(cnt, 'BOM') + (cnt === 1 ? ' is' : ' are') + ' in this group. Choose where to move ' + (cnt === 1 ? 'it' : 'them') + '.</div>' +
    '<div style="margin-top:10px"><label class="form-label" for="dg-target">Move BOMs to</label><select id="dg-target" onchange="moNeedValue(this)"><option value="">Choose a group…</option>' + others.map(function (x) { return '<option>' + Safe.esc(x) + '</option>'; }).join('') + '</select></div>',
    function () { target = document.getElementById('dg-target').value; if (!target) { toast('Choose the group to move the BOMs to.', 'warning'); return; } closeMo(); doDelete(); }, { width: '440px', tall: false, ok: 'Move BOMs and delete group' });
  if (cnt) moNeedValue(document.getElementById('dg-target'));
  else _askDel('Delete group ' + SU.qt(grp) + '?', 'Delete group', doDelete, 'Delete group');
}

/* ═══════════════════════════════════════════════════════════════════
   BOM TEMPLATE BUILDER
═══════════════════════════════════════════════════════════════════ */
var _tmplItems = [];

/* a new row is blank: nothing is chosen for the user */
function _blankTmplRow() { return { pid: '', bid: '', qty: '', customRate: null }; }
function _tmplRowEmpty(it) { return !it.pid && !it.bid && !(+it.qty > 0) && !(+it.customRate > 0) && !it.note; }
/* builder row: customRate = a FIXED rate typed on purpose (saved as rate + fixedRate:true); legacyRate = the older stored rate of a
   template item, used only while the matrix has no price. 0 or blank in the Rate box = no override (matrix). */
function _tmplRate(it) { return (it.customRate !== undefined && it.customRate !== null) ? it.customRate : (gP(it.bid, it.pid) || (+it.legacyRate > 0 ? +it.legacyRate : 0)); }
function tmplChangeProd(idx, pid) {
  var it = _tmplItems[idx]; if (!it) return;
  it.pid = pid; it.variant = ''; it.customRate = null; it.legacyRate = null;
  if (pid && !(+it.qty > 0)) it.qty = 1;
  var bf = aB().filter(function (b) { return DB.prices[SU.priceKey(b.id, pid)] !== undefined; });
  if (bf.length) it.bid = bf[0].id;
  renderBomBuilder();
}
function tmplChangeBrand(idx, bid) { var it = _tmplItems[idx]; if (!it) return; it.bid = bid; it.customRate = null; it.legacyRate = null; renderBomBuilder(); }
function _tmplRowName(idx, it) { var p = gPr(it.pid); return 'Row ' + (idx + 1) + (p ? ', ' + p.n : ''); }
function tmplSetQty(idx, val, el) {
  var it = _tmplItems[idx]; if (!it) return;
  var v = SU.parsePrice(val);
  if (v === null || isNaN(v) || v <= 0) { toast(_tmplRowName(idx, it) + ': type a quantity greater than 0.', 'warning'); el.value = it.qty; return; }
  if (v > 99999) { toast(_tmplRowName(idx, it) + ': the quantity can be at most 99,999.', 'warning'); el.value = it.qty; return; }
  it.qty = v; _tmplTotals();
}
function tmplSetRate(idx, val, el) {
  var it = _tmplItems[idx]; if (!it) return;
  var v = SU.parsePrice(val);
  if (v === null || v === 0) { tmplResetRate(idx); return; }              // blank or 0 = no override: the price matrix decides
  if (isNaN(v) || v < 0) { toast(_tmplRowName(idx, it) + ': type a valid rate (a number, no negatives).', 'warning'); el.value = _tmplRate(it) || ''; return; }
  it.customRate = v;
  el.className = 'bb-rate bb-rate-fixed';
  _tmplTotals();
}
function tmplResetRate(idx) { var it = _tmplItems[idx]; if (!it) return; it.customRate = null; renderBomBuilder(); }
function tmplRemoveRow(idx) { _tmplItems.splice(idx, 1); renderBomBuilder(); }
function tmplAddRow() {
  if (!activeProducts().length || !aB().length) { toast('Add at least one active brand and one product first.', 'warning'); return; }
  _tmplItems.push(_blankTmplRow());
  renderBomBuilder();
  setTimeout(function () { var mb = document.getElementById('mo-b'); if (mb) mb.scrollTop = mb.scrollHeight; }, 30);
}
function _tmplTotals() {
  var tc = 0;
  _tmplItems.forEach(function (it, i) {
    var r = _tmplRate(it), tot = r * (+it.qty || 0), el = document.getElementById('bbt-tot-' + i);
    if (el) { el.textContent = r > 0 ? '₹' + _fmtPrice(tot) : '—'; el.className = r > 0 ? 'bb-tot' : 'bb-tot tx-R'; }
    tc += tot;
  });
  var t = document.getElementById('bb-total'); if (t) t.innerHTML = '₹' + _fmtPrice(tc);
}
function renderBomBuilder() {
  var tbody = document.getElementById('bb-tbody'); if (!tbody) return;
  if (!_tmplItems.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="bb-empty">No items yet.</td></tr>';
    _tmplTotals(); return;
  }
  var ab = aB(), prods = activeProducts();
  tbody.innerHTML = _tmplItems.map(function (it, i) {
    var prod = gPr(it.pid), brand = gB(it.bid);
    var plist = prods.slice(); if (prod && plist.indexOf(prod) < 0) plist.push(prod);
    var blist = ab.slice(); if (brand && blist.indexOf(brand) < 0) blist.push(brand);
    var priced = blist.filter(function (b) { return DB.prices[SU.priceKey(b.id, it.pid)] !== undefined; });
    var other = blist.filter(function (b) { return DB.prices[SU.priceKey(b.id, it.pid)] === undefined; });
    var auto = gP(it.bid, it.pid) || 0, isCustom = it.customRate !== undefined && it.customRate !== null, legacy = !isCustom && !auto && +it.legacyRate > 0, disp = isCustom ? it.customRate : (auto || (legacy ? +it.legacyRate : 0));
    var prodSel = _catsAll().map(function (c) {
      var ps = plist.filter(function (p) { return _same(_catOf(p), c); });
      return ps.length ? '<optgroup label="' + Safe.esc(c) + '">' + ps.map(function (p) { return '<option value="' + Safe.esc(p.id) + '"' + (_same(it.pid, p.id) ? ' selected' : '') + '>' + Safe.esc(p.n) + (p.size ? ' - ' + Safe.esc(p.size) : '') + (p.on === 0 ? ' (inactive)' : '') + '</option>'; }).join('') + '</optgroup>' : '';
    }).join('') + (prod ? '' : '<option value="' + Safe.esc(it.pid) + '" selected>' + (it.pid ? '(missing) ' + Safe.esc(it.pid) : 'Select product') + '</option>');
    var brandSel = (priced.length ? '<optgroup label="Has price">' + priced.map(function (b) { return '<option value="' + Safe.esc(b.id) + '"' + (_same(it.bid, b.id) ? ' selected' : '') + '>' + Safe.esc(b.n) + ' ₹' + _fmtPrice(DB.prices[SU.priceKey(b.id, it.pid)]) + (b.on ? '' : ' (inactive)') + '</option>'; }).join('') + '</optgroup>' : '') +
      (other.length ? '<optgroup label="No price">' + other.map(function (b) { return '<option value="' + Safe.esc(b.id) + '"' + (_same(it.bid, b.id) ? ' selected' : '') + '>' + Safe.esc(b.n) + (b.on ? '' : ' (inactive)') + '</option>'; }).join('') + '</optgroup>' : '') +
      (brand ? '' : '<option value="' + Safe.esc(it.bid) + '" selected>' + (it.bid ? '(missing) ' + Safe.esc(it.bid) : 'Select brand') + '</option>');
    return '<tr>' +
      '<td class="bb-n">' + (i + 1) + '</td>' +
      '<td><select aria-label="Product" class="bb-sel-p" onchange="tmplChangeProd(' + i + ',this.value)">' + prodSel + '</select>' +
        (SU.variantPicker(prod, it.variant, 't', i, i + 1, Safe.esc) || (prod && prod.spec && !SU.hasVariant(prod.spec) ? '<div class="bb-note bb-spec">' + Safe.esc(prod.spec) + '</div>' : '')) +
        (!it.pid || !it.bid || auto > 0 || isCustom || legacy ? '' : '<span class="bb-note bb-miss">No price for this brand</span>') + '</td>' +
      '<td><select aria-label="Brand" class="bb-sel-b" onchange="tmplChangeBrand(' + i + ',this.value)">' + brandSel + '</select></td>' +
      '<td class="bb-qc"><input type="text" inputmode="decimal" aria-label="Quantity" class="bb-qty" value="' + Safe.esc(it.qty) + '" onchange="tmplSetQty(' + i + ',this.value,this)"> <span class="tx-xs tx-m">' + Safe.esc(prod ? (prod.unit || 'Nos') : '') + '</span></td>' +
      '<td><div class="bb-rate-box"><input type="text" inputmode="decimal" aria-label="Rate in rupees" class="bb-rate' + (isCustom ? ' bb-rate-fixed' : '') + '" value="' + Safe.esc(disp || '') + '" title="' + (isCustom ? 'Fixed rate: it ignores Product Manager. Clear the field (or type 0) to use Product Manager price.' : legacy ? 'Older template price: used only because Product Manager has no price for this brand yet. Type a rate to fix it, or add the price to Product Manager.' : 'From Product Manager. Type a rate only to fix a price that must not follow Product Manager.') + '" onchange="tmplSetRate(' + i + ',this.value,this)">' +
        (isCustom ? '<button type="button" class="btn btn-secondary btn-sm" title="Use Product Manager price" aria-label="Use Product Manager price" onclick="tmplResetRate(' + i + ')">' + _ico('refresh') + '</button><span class="bb-note bb-fixed">fixed</span>' : '<span class="bb-note">' + (legacy ? 'template price' : 'Product Manager') + '</span>') + '</div></td>' +
      '<td id="bbt-tot-' + i + '" class="bb-tot"></td>' +
      '<td class="bb-x"><button type="button" class="btn btn-secondary btn-sm text-danger" title="Remove row ' + (i + 1) + '" aria-label="Remove row ' + (i + 1) + '" onclick="tmplRemoveRow(' + i + ')">' + _ico('trash') + '</button></td></tr>';
  }).join('');
  _tmplTotals();
}
/* ── Cover image (owner 2026-12-16): exactly one per BOM, made small by js/bom-image.js before it is kept or sent. Kept in DB.boms[].img
   (a same-origin URL from the server, a data URL in demo mode, '' or missing when none). Hidden while the server has no place for it. ── */
var _tmplImg = null;      // the open dialog's picture: {url, orig, blob, changed, busy, job}
function _bomImagesOn() { return typeof BomImage !== 'undefined' && (!_srv() || (typeof MastersSrv !== 'undefined' && typeof MastersSrv.hasImages === 'function' && MastersSrv.hasImages())); }
function _bomImgField() {
  if (!_bomImagesOn()) return '';
  return '<div class="mo-field-row bb-img-row"><span class="mo-field-lbl">Cover image</span><div class="mo-field-val"><div class="bb-img">' +
    '<div class="bb-img-box"><img id="bb-img-prev" alt="Cover image preview" hidden></div>' +
    '<button type="button" class="btn btn-secondary" id="bb-img-pick" onclick="bomImgPick()">Choose image</button>' +
    '<button type="button" class="btn btn-secondary" id="bb-img-del" onclick="bomImgRemove()" hidden>Remove</button>' +
    '<input type="file" id="bb-img-file" data-nodirty accept="image/png,image/jpeg,image/webp" hidden onchange="bomImgChosen(this)">' +
    '</div></div></div>';
}
function _bomImgShow() {
  var st = _tmplImg, img = document.getElementById('bb-img-prev'); if (!st || !img) return;
  if (st.url) { img.src = st.url; img.hidden = false; } else { img.removeAttribute('src'); img.hidden = true; }
  var pick = document.getElementById('bb-img-pick'), del = document.getElementById('bb-img-del');
  if (pick) { pick.textContent = st.busy ? 'Preparing image' : st.url ? 'Replace image' : 'Choose image'; pick.disabled = !!st.busy; }
  if (del) del.hidden = !st.url;
}
function bomImgPick() { var f = document.getElementById('bb-img-file'); if (f) f.click(); }
function bomImgChosen(input) {
  var st = _tmplImg, file = input.files && input.files[0]; input.value = '';
  if (!st || !file) return;
  var job = ++st.job;
  st.busy = true; _bomImgShow();
  BomImage.compress(file).then(function (out) {
    return BomImage.toDataUrl(out.blob).then(function (url) {
      if (_tmplImg !== st || st.job !== job) return;      // another picture was chosen, or the dialog was opened again
      st.blob = out.blob; st.url = url; st.changed = true; st.busy = false; _moDirty = true; _bomImgShow();
    });
  }).catch(function (e) {
    if (_tmplImg !== st || st.job !== job) return;
    st.busy = false; _bomImgShow(); toast((e && e.message) || 'That picture could not be used.', 6000, 'warning');
  });
}
function bomImgRemove() {
  var st = _tmplImg; if (!st) return;
  st.job++; st.busy = false; st.blob = null; st.url = ''; st.changed = true; _moDirty = true; _bomImgShow();
}
/* ── One picture for many BOMs at once (owner 2026-12-16): tick them in BOM Manager, "Cover image". The picture is uploaded once and
   shared by all of them; "Remove images" takes it off the ticked ones. ── */
var _bulkImg = null;      // {recs, url, blob, job, busy}
function bomBulkImage(recs) {
  if (!_need('edit_masters') || !_bomImagesOn() || !recs.length) return;
  _bulkImg = { recs: recs.slice(), url: '', blob: null, job: 0, busy: false };
  var has = recs.filter(function (t) { return t.img; }).length, many = recs.length + (recs.length === 1 ? ' BOM' : ' BOMs');
  openDlg('Cover image for ' + many,
    '<div class="bb-img"><div class="bb-img-box"><img id="bbm-prev" alt="Cover image preview" hidden></div>' +
    '<button type="button" class="btn btn-secondary" id="bbm-pick" onclick="bomBulkPick()">Choose image</button>' +
    '<input type="file" id="bbm-file" data-nodirty accept="image/png,image/jpeg,image/webp" hidden onchange="bomBulkChosen(this)"></div>' +
    '<ul class="bbm-list">' + recs.map(function (t) { return '<li>' + Safe.esc(t.n) + '</li>'; }).join('') + '</ul>',
    function () { bomBulkSave(false); },
    { ok: 'Set image', width: '520px', extra: has ? Safe.raw('<button type="button" class="btn btn-secondary" onclick="bomBulkSave(true)">Remove images</button>') : '' });
}
function bomBulkPick() { var f = document.getElementById('bbm-file'); if (f) f.click(); }
function bomBulkChosen(input) {
  var st = _bulkImg, file = input.files && input.files[0]; input.value = '';
  if (!st || !file) return;
  var job = ++st.job, pick = document.getElementById('bbm-pick');
  st.busy = true; if (pick) { pick.disabled = true; pick.textContent = 'Preparing image'; }
  var done = function () { st.busy = false; if (pick) { pick.disabled = false; pick.textContent = st.url ? 'Replace image' : 'Choose image'; } };
  BomImage.compress(file).then(function (out) {
    return BomImage.toDataUrl(out.blob).then(function (url) {
      if (_bulkImg !== st || st.job !== job) return;
      st.blob = out.blob; st.url = url; done();
      var img = document.getElementById('bbm-prev'); if (img) { img.src = url; img.hidden = false; }
    });
  }).catch(function (e) {
    if (_bulkImg !== st || st.job !== job) return;
    done(); toast((e && e.message) || 'That picture could not be used.', 6000, 'warning');
  });
}
function bomBulkSave(remove) {
  var st = _bulkImg; if (!st || st.busy) return;
  if (!remove && !st.blob) { toast('Choose an image first.', 'warning'); return; }
  var recs = remove ? st.recs.filter(function (t) { return t.img; }) : st.recs;
  var finish = function (done, failed) {
    closeMo(); _bulkImg = null; go(PAGE);
    var msg = (remove ? 'Image removed from ' : 'Image set on ') + done + (done === 1 ? ' BOM' : ' BOMs');
    if (!failed.length) { toast(msg, 'success'); log(msg); return; }
    toast(msg + '. Not done: ' + failed.map(function (x) { return x[0].n + ' (' + x[1] + ')'; }).join(', '), 9000, 'warning');
  };
  if (_srv()) {
    var ok = document.getElementById('mo-ok'); if (ok) ok.disabled = true;
    st.busy = true;
    var src = null;      // the first BOM that took the picture: the others share it
    _bulkSeq(recs, function (t) {
      if (remove) return MastersSrv.saveImage(t, { remove: true });
      if (src !== null) return MastersSrv.saveImage(t, { from: src });
      return MastersSrv.saveImage(t, { blob: st.blob }).then(function () { src = t.id; });
    }).then(function (r) { finish(r.done, r.failed); });
    return;
  }
  var r = _bulkCommit(recs, ['img'], function (t) { t.img = remove ? '' : st.url; }, 'the cover image');
  if (r.ok !== false) finish(r.done, []);
}

/* ── Technical fields (docs/BOM_ATTRS_CONTRACT.md, js/bom-attrs.js): the same in New BOM, Edit BOM and Save BOM. Hidden while the server has no place for them. ── */
function _bomAttrsOn() { return typeof BomAttrs !== 'undefined' && (!_srv() || (typeof MastersSrv !== 'undefined' && typeof MastersSrv.hasAttrs === 'function' && MastersSrv.hasAttrs())); }
function _bomAttrsField(rec, group) { return _bomAttrsOn() ? BomAttrs.html(rec, group) : ''; }
function bomAttrsGroup(group) { if (_bomAttrsOn()) BomAttrs.setGroup(group); }
/* {attrs: the filled fields, or null to leave the BOM's values as they are}; false when a typed value is not allowed (the field is marked) */
function _bomAttrsRead() {
  var r = _bomAttrsOn() ? BomAttrs.read() : null;
  if (r && r.bad) { _fieldBad(document.getElementById(r.bad.id), r.bad.message); return false; }
  return { attrs: r ? r.attrs : null };
}

function openBomBuilder(tmplId) { if (!_need('edit_masters')) return;
  var t = tmplId ? gBom(tmplId) : null;
  if (tmplId && !t) { toast('That BOM is not in the list any more. Reload the page.', 'warning'); return; }
  if (!t && (!activeProducts().length || !aB().length)) { toast('Add at least one active brand and one product before building a BOM.', 4000, 'warning'); return; }
  var groups = DB.bomGroups.slice(); if (t && t.cat && groups.indexOf(t.cat) < 0) groups.push(t.cat);
  _tmplItems = t ? (t.items || []).map(function (it) {
    var tr = (it.rate !== undefined && it.rate !== null && +it.rate > 0) ? +it.rate : 0, fixed = !!(tr && it.fixedRate === true);
    return { pid: it.pid, bid: it.bid, qty: it.qty, customRate: fixed ? tr : null, legacyRate: (!fixed && tr) ? tr : null, mr: it.mr, note: it.note, variant: it.variant || '' };
  }) : [_blankTmplRow()];
  window._tmplEditId = t ? t.id : null;
  _tmplImg = { url: (t && t.img) || '', orig: (t && t.img) || '', blob: null, changed: false, busy: false, job: 0 };
  openDlg(t ? 'Edit BOM: ' + t.n : 'New BOM',
    '<div style="display:flex;flex-direction:column;gap:12px"><div class="mo-field-group bb-head">' +
      '<div class="mo-field-row"><span class="mo-field-lbl req">BOM name</span><div class="mo-field-val"><input id="bb-name" maxlength="120" value="' + (t ? Safe.esc(t.n) : '') + '" placeholder="BOM name"></div></div>' +
      '<div class="mo-field-row"><span class="mo-field-lbl req">Group</span><div class="mo-field-val"><select id="bb-cat" onchange="bomAttrsGroup(this.value)">' + groups.map(function (c) { return '<option' + (t && t.cat === c ? ' selected' : '') + '>' + Safe.esc(c) + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="mo-field-row"><span class="mo-field-lbl">Specs</span><div class="mo-field-val"><input id="bb-specs" maxlength="300" value="' + (t ? Safe.esc(t.specs || '') : '') + '" placeholder="Specs"></div></div>' +
      '<div class="mo-field-row"><span class="mo-field-lbl">Tags</span><div class="mo-field-val"><input id="bb-tags" value="' + (t && t.tags ? Safe.esc(t.tags.join(',')) : '') + '" placeholder="Comma separated"></div></div>' + _bomImgField() + '</div>' +
      _bomAttrsField(t, t && t.cat ? t.cat : groups[0]) +
      '<div id="bb-table-wrap" class="bb-wrap"><table class="bb-table">' +
        '<thead><tr><th scope="col" style="width:22px">#</th><th scope="col">Product</th><th scope="col" style="width:210px">Brand</th><th scope="col" class="tx-c" style="width:112px">Qty</th><th scope="col" class="tx-r" style="width:136px" title="Blank = Product Manager. A rate typed here is FIXED: it ignores later Product Manager changes.">Rate ₹</th><th scope="col" class="tx-r" style="width:90px">Total</th><th scope="col" style="width:30px"><span class="sr-only">Remove</span></th></tr></thead>' +
        '<tbody id="bb-tbody"></tbody><tfoot><tr><td colspan="5" class="bb-foot-l">Total</td><td class="bb-foot-v" id="bb-total">₹0</td><td></td></tr></tfoot></table></div></div>',
    saveBomTemplate, { ok: 'Save BOM', extra: '<button type="button" class="btn btn-secondary" onclick="tmplAddRow()">' + _ico('plus') + 'Add row</button>', width: '1180px' });
  renderBomBuilder();
  _bomImgShow();
}
function _parseTags(s) { return (s || '').split(/[,;]/).map(function (x) { return x.trim().toLowerCase(); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); }
function saveBomTemplate() { if (!_need('edit_masters')) return;
  var t = window._tmplEditId ? gBom(window._tmplEditId) : null;
  var name = document.getElementById('bb-name').value.trim();
  var bbf = document.getElementById('bb-name');
  if (!name) { _fieldBad(bbf, 'Type the BOM name.'); return; }
  if (SU.nameExists(DB.boms, name, t ? t.id : null)) { _fieldBad(bbf, 'A BOM named ' + SU.qt(name) + ' already exists.'); return; }
  if (typeof Similar !== 'undefined' && !Similar.allow('bom', name, { orig: t }, saveBomTemplate)) return;
  if (_tmplImg && _tmplImg.busy) { toast('The image is still being prepared. Save again in a moment.', 'warning'); return; }
  if (!_bomAttrsRead()) return;
  if (_tmplItems.some(_tmplRowEmpty)) { _tmplItems = _tmplItems.filter(function (it) { return !_tmplRowEmpty(it); }); renderBomBuilder(); }
  if (!_tmplItems.length) { toast('Add at least one component.', 'warning'); return; }
  var bad = [], unpriced = 0;
  _tmplItems.forEach(function (it, i) {
    if (!gPr(it.pid) || !gB(it.bid)) bad.push(i + 1);
    else if (!(+it.qty > 0)) bad.push(i + 1);
    else if (!(_tmplRate(it) > 0)) unpriced++;
  });
  if (bad.length) { toast('Row ' + bad.join(', ') + ': product/brand missing or quantity invalid.', 5000, 'warning'); return; }
  var open = [];
  _tmplItems.forEach(function (it, i) { if (!it.variant && SU.hasVariant(SU.variantText(gPr(it.pid)))) open.push(i + 1); });
  if (open.length) { toast('Row ' + open.join(', ') + ': select the variant.', 5000, 'warning'); return; }
  if (unpriced) { askConfirm(_nn(unpriced, 'line') + (unpriced === 1 ? ' has' : ' have') + ' no price (rate 0). Save anyway?', { title: 'Lines without a price', okLabel: 'Save anyway' }, function () { _saveBomTemplateGo(t, name); }); return; }
  _saveBomTemplateGo(t, name);
}
function _saveBomTemplateGo(t, name) {
  var read = _bomAttrsRead(); if (!read) return;
  var attrs = read.attrs;
  var items = _tmplItems.map(function (it) {
    var o = { pid: it.pid, bid: it.bid, qty: +it.qty };
    if (it.customRate !== null && it.customRate !== undefined && it.customRate > 0) { o.rate = it.customRate; o.fixedRate = true; }   // only a typed rate is stored as an override
    else if (+it.legacyRate > 0) o.rate = +it.legacyRate;                                                                              // older fallback price, never an override
    if (it.mr !== null && it.mr !== undefined) o.mr = it.mr; if (it.note) o.note = it.note; if (it.variant) o.variant = it.variant; return o;
  });
  var cat = document.getElementById('bb-cat').value, specs = document.getElementById('bb-specs').value.trim(), tags = _parseTags(document.getElementById('bb-tags').value);
  var img = _bomImagesOn() && _tmplImg && _tmplImg.changed && (_tmplImg.url || _tmplImg.orig) ? _tmplImg : null;      // null: the picture stays as it is
  if (_srv()) {
    MastersSrv.saveTemplate(t, { n: name, cat: cat, specs: specs, tags: tags, items: items, attrs: attrs || undefined, image: img ? (img.url ? { blob: img.blob } : { remove: true }) : null }).then(function (ok) {
      if (ok) { log((t ? 'Updated' : 'Created') + ' BOM: ' + name); closeMo(); if (typeof _s1Open !== 'undefined') _s1Open.boms = true; go(typeof PAGE !== 'undefined' && PAGE === 'build' ? 'build' : 'masters'); toast((t ? 'Updated: ' : 'Created: ') + name); }
    });
    return;
  }
  var sv = t ? _saveFields(t, ['n', 'cat', 'specs', 'items', 'tags', 'img', 'attrs']) : null, fresh = null;
  if (!t) { var taken = {}; DB.boms.forEach(function (b) { taken[b.id] = 1; }); fresh = { id: SU.genId('t', taken), n: name, cat: cat, specs: specs, items: items, tags: tags, custom: true }; }
  if (!commit(function () { if (t) { t.n = name; t.cat = cat; t.specs = specs; t.items = items; t.tags = tags; } else DB.boms.push(fresh); if (img) (t || fresh).img = img.url; if (attrs) (t || fresh).attrs = attrs; },
              function () { if (t) _restoreFields(t, sv); else DB.boms = DB.boms.filter(function (x) { return x !== fresh; }); }, 'the template')) return;   // dialog stays open
  log((t ? 'Updated' : 'Created') + ' BOM: ' + name);
  closeMo(); if (typeof _s1Open !== 'undefined') _s1Open.boms = true; go(typeof PAGE !== 'undefined' && PAGE === 'build' ? 'build' : 'masters'); toast((t ? 'Updated: ' : 'Created: ') + name);
}

/* "Save this estimate's BOM as a template" (wizard) */
function saveBomAsTemplate(src, done) { if (!_need('edit_masters')) return;      /* src / done: js/bom-library.js; without them the open estimate box */
  var bom = src || activeBOM();
  if (!(bom.items || []).length) { toast('Add components first', 'warning'); return; }
  var cost = bomCostOf(bom);
  var cats = DB.bomGroups.slice(); if (cats.indexOf('Custom') < 0) cats.push('Custom');
  var from = bom.tmplId === null || bom.tmplId === undefined ? null : gBom(String(bom.tmplId));      /* a box that came from a BOM starts with that BOM's group and values */
  var own = bom.cat || (from && from.cat);
  var group = cats.indexOf(own) >= 0 ? own : 'Custom';
  var start = { n: bom.name, specs: bom.specs, tags: bom.tags, cat: group, items: bom.items, attrs: bom.attrs || (from && from.attrs) };      /* without values: read from its lines, as the BOM's own popup */
  _tmplImg = { url: '', orig: '', blob: null, changed: false, busy: false, job: 0 };
  openDlg('Save BOM',
    '<div style="display:flex;flex-direction:column;gap:12px"><div class="mo-field-group bb-head">' +      /* the same head as New / Edit BOM */
      '<div class="mo-field-row"><label class="mo-field-lbl req" for="st-n">BOM name</label><div class="mo-field-val"><input id="st-n" maxlength="120" value="' + Safe.esc(bom.name) + '" placeholder="BOM name"></div></div>' +
      '<div class="mo-field-row"><label class="mo-field-lbl req" for="st-cat">Group</label><div class="mo-field-val"><select id="st-cat" onchange="bomAttrsGroup(this.value)">' + cats.map(function (c) { return '<option' + (c === group ? ' selected' : '') + '>' + Safe.esc(c) + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="mo-field-row"><label class="mo-field-lbl" for="st-sp">Technical specification</label><div class="mo-field-val"><input id="st-sp" maxlength="300" value="' + Safe.esc(bom.specs || '') + '" placeholder="Technical specification"></div></div>' +
      '<div class="mo-field-row"><label class="mo-field-lbl" for="st-tags">Tags</label><div class="mo-field-val"><input id="st-tags" maxlength="300" value="' + Safe.esc((bom.tags || []).join(', ')) + '" placeholder="Comma separated"></div></div>' + _bomImgField() + '</div>' +
    _bomAttrsField(start, group) +
    '<div class="m-sum">' + bom.items.length + ' components' + (_userCan('view_cost') ? ' · Cost: ₹' + Safe.esc(fmtm(cost)) : '') + '</div></div>',
    function okTmpl() {
      var name = document.getElementById('st-n').value.trim();
      var stf = document.getElementById('st-n');
      if (!name) { _fieldBad(stf, 'Type the BOM name.'); return; }
      if (SU.nameExists(DB.boms, name)) { _fieldBad(stf, 'A BOM named ' + SU.qt(name) + ' already exists. Choose another name.'); return; }
      if (typeof Similar !== 'undefined' && !Similar.allow('bom', name, {}, okTmpl)) return;
      if (_tmplImg && _tmplImg.busy) { toast('The image is still being prepared. Save again in a moment.', 'warning'); return; }
      var read = _bomAttrsRead(); if (!read) return;
      var img = _bomImagesOn() && _tmplImg && _tmplImg.url ? _tmplImg : null;
      var cat = document.getElementById('st-cat').value;
      var groupsBefore = DB.bomGroups.slice(), taken = {}; DB.boms.forEach(function (b) { taken[b.id] = 1; });
      var rec = {
        id: SU.genId('t', taken), n: name, cat: cat, specs: document.getElementById('st-sp').value.trim(), custom: true, tags: _parseTags((document.getElementById('st-tags') || {}).value),
        items: bom.items.filter(function (i) { return i.pid && i.bid; }).map(tmplItemFromQuoteItem)   /* a hand-typed rate becomes a FIXED template rate; item markup (mr) and note are kept */
      };
      if (read.attrs) rec.attrs = read.attrs;
      if (_srv()) { MastersSrv.saveTemplate(null, { n: name, cat: cat, specs: rec.specs, tags: rec.tags, items: rec.items, custom: true, attrs: rec.attrs, image: img ? { blob: img.blob } : null }).then(function (ok) { if (ok) { closeMo(); toast('BOM saved: ' + name); log('BOM saved: ' + name); if (done) done(DB.boms.filter(function (x) { return x.n === name; })[0]); } }); return; }
      if (img) rec.img = img.url;
      if (!commit(function () { if (DB.bomGroups.indexOf(cat) < 0) DB.bomGroups.push(cat); DB.boms.push(rec); },
                  function () { DB.bomGroups = groupsBefore; DB.boms = DB.boms.filter(function (x) { return x !== rec; }); }, 'the template')) return;
      closeMo(); toast('BOM saved: ' + name); log('BOM saved: ' + name); if (done) done(rec);
    }, { width: '880px' });
  _bomImgShow();
}

/* ── Changed BOM (owner 2026-12-16): a box that came from a BOM template and now differs in rows, product, brand or row quantity.
   Rate, margin, note and box quantity never count. Asked only of people who may edit BOMs; saved quotes never change.
   BLD._bomSeen holds the compositions that need no question: as loaded (template or saved quote) and already answered. ── */
function _bomRows(items) {
  return (items || []).filter(function (i) { return i.pid && i.bid; }).map(function (i) { return i.pid + '|' + i.bid + '|' + (+i.qty || 0); }).sort().join(';');
}
function _bomKey(b) { return b.tmplId + '#' + _bomRows(b.items); }
function bomMarkSeen(b) {
  if (!BLD || !b || b.tmplId === null || b.tmplId === undefined) return;
  if (!BLD._bomSeen) BLD._bomSeen = {};
  BLD._bomSeen[_bomKey(b)] = 1;
}
/* [{ t: template, bom: first box, boms: every box with this same change }] */
function bomChanges() {
  var out = [], got = {};
  ((BLD && BLD.boms) || []).forEach(function (b) {
    if (b.tmplId === null || b.tmplId === undefined) return;
    var t = gBom(String(b.tmplId)); if (!t) return;
    if ((b.items || []).some(function (i) { return !rowEmpty(i) && (!i.pid || !i.bid); })) return;     // a row is still being filled in
    var rows = _bomRows(b.items), key = _bomKey(b);
    if (!rows || rows === _bomRows(t.items) || (BLD._bomSeen || {})[key]) return;
    if (got[key]) { got[key].boms.push(b); return; }
    out.push(got[key] = { t: t, bom: b, boms: [b] });
  });
  return out;
}
/* what differs, one short line per row */
function _bomDiff(t, bom) {
  var was = (t.items || []).filter(function (i) { return i.pid && i.bid; }), now = bom.items.filter(function (i) { return i.pid && i.bid; }), out = [];
  var pName = function (i) { var p = gPr(i.pid); return p ? p.n : 'removed product'; };
  var bName = function (i) { var b = gB(i.bid); return b ? b.n : 'removed brand'; };
  var pair = function (same, line) {
    now = now.filter(function (n) {
      for (var i = 0; i < was.length; i++) if (same(was[i], n)) { var w = was.splice(i, 1)[0]; if (line) out.push(line(w, n)); return false; }
      return true;
    });
  };
  var sameItem = function (w, n) { return _same(w.pid, n.pid) && _same(w.bid, n.bid); };
  pair(function (w, n) { return sameItem(w, n) && +w.qty === +n.qty; });
  pair(sameItem, function (w, n) { return 'Qty: ' + pName(n) + ' (' + bName(n) + '), ' + (+w.qty || 0) + ' to ' + (+n.qty || 0); });
  pair(function (w, n) { return _same(w.pid, n.pid); }, function (w, n) { return 'Brand: ' + pName(n) + ', ' + bName(w) + ' to ' + bName(n) + (+w.qty === +n.qty ? '' : ', Qty ' + (+w.qty || 0) + ' to ' + (+n.qty || 0)); });
  now.forEach(function (n) { out.push('Added: ' + pName(n) + ' (' + bName(n) + '), Qty ' + (+n.qty || 0)); });
  was.forEach(function (w) { out.push('Removed: ' + pName(w) + ' (' + bName(w) + '), Qty ' + (+w.qty || 0)); });
  return out;
}
/* next() runs at once when there is nothing to ask, else after the choices are carried out. Closing the dialog leaves everything as it is. */
function bomChangeGate(next) {
  var list = _userCan('edit_masters') && _userCan('bom.edit') ? bomChanges() : [];
  if (!list.length) { next(); return; }
  var html = list.map(function (c, n) {
    var opt = function (v, label) { return '<label><input type="radio" name="bc-' + n + '" value="' + v + '"' + (v === 'skip' ? ' checked' : '') + '><span>' + label + '</span></label>'; };
    return '<fieldset class="bc-bom"><legend>' + Safe.esc(c.bom.name) + '</legend>' +
      (c.t.n !== c.bom.name ? '<div class="bc-from">BOM: ' + Safe.esc(c.t.n) + '</div>' : '') +
      '<ul class="bc-lines">' + _bomDiff(c.t, c.bom).map(function (l) { return '<li>' + Safe.esc(l) + '</li>'; }).join('') + '</ul>' +
      '<div class="bc-opts">' + (c.t._active === false ? '' : opt('modify', 'Modify current BOM')) + opt('create', 'Create new BOM') + opt('skip', 'Skip') + '</div></fieldset>';
  }).join('');
  openDlg('BOM changed', '<div class="bc-list" data-nodirty>' + html + '</div>', function () {
    _bomChangeApply(list, list.map(function (c, n) { var el = document.querySelector('input[name="bc-' + n + '"]:checked'); return el ? el.value : 'skip'; }), next);
  }, { ok: 'Continue', width: '640px', tall: false });
}
/* picks[n] = 'modify' | 'create' | 'skip' for list[n]. New BOMs first: cancelling a Save BOM window then leaves the masters unchanged. */
function _bomChangeApply(list, picks, next) {
  var seenT = {}, clash = null;
  list.forEach(function (c, n) { if (picks[n] !== 'modify') return; if (seenT[c.t.id]) clash = c.t; seenT[c.t.id] = 1; });
  if (clash) { toast('Only one of these can modify ' + SU.qt(clash.n) + '. Choose Create new BOM or Skip for the other.', 6000, 'warning'); return; }
  closeMo();
  var todo = [];
  list.forEach(function (c, n) { if (picks[n] === 'create') todo.push([_bomCreateFrom, c]); });
  list.forEach(function (c, n) { if (picks[n] === 'modify') todo.push([_bomModify, c]); });
  (function run(i) {
    if (i < todo.length) { todo[i][0](todo[i][1], function () { run(i + 1); }); return; }
    list.forEach(function (c, n) { if (picks[n] === 'skip') c.boms.forEach(bomMarkSeen); });
    next();
  })(0);
}
/* Create new BOM: the Save BOM window; the box in this quote then belongs to the new BOM */
function _bomCreateFrom(c, done) {
  var name = c.bom.name, k = 2;
  while (SU.nameExists(DB.boms, name)) name = c.bom.name + ' ' + (k++);
  saveBomAsTemplate({ name: name, cat: c.t.cat, specs: c.bom.specs || c.t.specs || '', tags: c.t.tags, attrs: c.t.attrs, items: c.bom.items }, function (rec) {
    if (rec) c.boms.forEach(function (b) { b.tmplId = rec.id; if (b === c.bom || b.name === c.t.n) b.name = rec.n; b.specs = rec.specs || ''; bomMarkSeen(b); });
    done();
  });
}
/* A row that is new to the BOM: a rate or margin typed for this quote stays with the quote, the BOM keeps following Product Manager (owner 2026-12-16). */
function _bomNewRow(it) { var o = tmplItemFromQuoteItem(it); delete o.rate; delete o.fixedRate; delete o.mr; return o; }
/* Modify current BOM: the rows of the box become the rows of the BOM. A row the BOM already had keeps its own rate, margin and note. */
function _bomModify(c, done) {
  var t = c.t, left = (t.items || []).slice();
  var rows = c.bom.items.filter(function (i) { return i.pid && i.bid; }), kept = [];
  var take = function (it, sameQty) {
    for (var i = 0; i < left.length; i++) if (_same(left[i].pid, it.pid) && _same(left[i].bid, it.bid) && (!sameQty || +left[i].qty === +it.qty)) return left.splice(i, 1)[0];
    return null;
  };
  rows.forEach(function (it, n) { kept[n] = take(it, true); });
  rows.forEach(function (it, n) { if (!kept[n]) kept[n] = take(it, false); });
  var items = rows.map(function (it, n) { return kept[n] ? Object.assign({}, kept[n], { qty: +it.qty }) : _bomNewRow(it); });
  var ok = function () {
    ((BLD && BLD.boms) || []).forEach(function (b) { if (b.tmplId !== null && b.tmplId !== undefined && _same(b.tmplId, t.id)) bomMarkSeen(b); });     // other boxes of this BOM in the quote are not asked about
    log('Updated BOM: ' + t.n); toast('Updated: ' + t.n); done();
  };
  if (_srv()) { MastersSrv.saveTemplate(t, { n: t.n, cat: t.cat, specs: t.specs, tags: t.tags, items: items }).then(function (saved) { if (saved) ok(); }); return; }
  var sv = _saveFields(t, ['items']);
  if (!commit(function () { t.items = items; }, function () { _restoreFields(t, sv); }, 'the template')) return;
  ok();
}

/* ── Kits (owner 2026-12-09): a named set of BOM templates with a quantity each. One click on New Quote adds all its BOMs to the estimate.
   A kit is only a list of references: a BOM that was added keeps what the template had at that moment. Nothing is deleted: "Hide" turns a kit off. ── */
var _kitEditId = '';
function _kitsOn() { return !_srv() || (typeof MastersSrv !== 'undefined' && typeof MastersSrv.hasKits === 'function' && MastersSrv.hasKits()); }
function _kitList(all) { return (DB.kits || []).filter(function (k) { return all || k.is_active !== false; }); }
function _kitFind(id) { return (DB.kits || []).filter(function (k) { return String(k.id) === String(id); })[0] || null; }
function _kitTid(id) { return _srv() ? Number(id) : String(id); }
function _kitNames(k) {
  return (k.items || []).map(function (it) { var t = gBom(String(it.template_id)); return (t ? t.n : 'removed BOM') + (+it.qty > 1 ? ' x' + Safe.num(it.qty, 0) : ''); }).join(', ');
}
var kitSearch = '';
/* BOM Manager / Kit Manager: start a new quote with this box or kit already in it */
function quoteFromTemplate(tid) { var t = gBom(String(tid)); if (!t) return; newQuote(false, function () { _s1AddBomDo(t, t.id); }); }
function quoteFromKit(id) { if (!_kitFind(id)) return; closeMo(); newQuote(false, function () { go('build'); kitAdd(id); }); }
function kitFilter(v) { kitSearch = String(v || ''); var box = document.getElementById('kit-list'); if (box) box.innerHTML = Safe.raw(_kitsListHtml()); }
function _kitsListHtml() {
  var list = _kitList(true), q = (typeof PAGE !== 'undefined' && PAGE === 'masters' && mTab === 'kits') ? kitSearch.trim() : '';
  var total = list.length;
  if (q) { list = SearchMatch.kits(q, list, DB).exact; if (!list.length) return '<div class="empty o_card"><div class="fw6">No matching kits</div><div class="empty-sub">Try a different search.</div><button type="button" class="btn btn-secondary mt3" onclick="kitSearchClear()">Clear search</button></div>'; }
  if (!list.length) return '<div class="empty o_card"><div class="fw6">No kits yet</div><div class="empty-sub">Add the first kit.</div><button type="button" class="btn btn-secondary mt3" onclick="kitEdit(\'\')">' + _ico('plus') + 'New kit</button></div>';
  var btn = function (k, cls, fn, ico, label) {
    return '<button type="button" class="btn btn-secondary btn-sm ' + cls + '" data-id="' + Safe.esc(k.id) + '" onclick="' + fn + '(this.dataset.id)" title="' + Safe.attr(label) + '" aria-label="' + Safe.attr(label) + '">' + _ico(ico) + '</button>';
  };
  return '<div class="tx-sm tx-m mb2">' + list.length + (list.length !== total ? ' of ' + total : '') + (total === 1 ? ' kit' : ' kits') + '</div>' +
    '<div class="o_card o_card_flush o_list_renderer"><table class="o_list_table m-kits"><thead><tr><th scope="col">Kit name</th><th scope="col">BOMs and quantity</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody class="hov">' + list.map(function (k) {
      var off = k.is_active === false;
      return '<tr' + (off ? ' class="m-off"' : '') + '><td class="km-nm fw7 tx-sm">' + Safe.esc(k.name) + (off ? '<span class="bm-pill">Hidden</span>' : '') + '</td>' +
        '<td class="km-of tx-sm">' + Safe.esc(_kitNames(k)) + '</td>' +
        '<td class="km-ac">' + (off ? '' : '<button type="button" class="btn btn-secondary btn-sm km-nq" data-id="' + Safe.esc(k.id) + '" onclick="quoteFromKit(this.dataset.id)" title="New quote with ' + Safe.attr(k.name) + '" aria-label="New quote with ' + Safe.attr(k.name) + '">' + _ico('docplus') + '</button>') +
        btn(k, 'km-ico', 'kitEdit', 'edit', 'Edit kit ' + k.name) + btn(k, 'km-ico', 'kitToggle', off ? 'restore' : 'void', (off ? 'Show kit ' : 'Hide kit ') + k.name) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
}
function kitSearchClear() { var i = document.getElementById('kit-search'); if (i) { i.value = ''; i.focus(); } kitFilter(''); }
function openKitManager() { if (typeof bulkLeave === 'function') bulkLeave('masters'); mTab = 'kits'; go('masters'); }
/* after a kit is saved, hidden or shown: draw the Kit Manager page again, or the dialog it was opened from */
function _kitsAfter() { var pg = typeof PAGE !== 'undefined' ? PAGE : ''; if (pg === 'build') { if (typeof _s1Open !== 'undefined') _s1Open.kits = true; go('build'); } else if (pg === 'masters' && mTab === 'kits') go('masters'); else kitsOpen(); }
function kitsOpen() {
  if (!_need('edit_masters') || !_kitsOn()) return;
  openDlg('Kits', '<div class="mo-section">' + (_kitList(true).length ? '<div class="flex mb3" style="justify-content:flex-end"><button type="button" class="btn btn-secondary" onclick="kitEdit(\'\')">' + _ico('plus') + 'New kit</button></div>' : '') + _kitsListHtml() + '</div>', null, { width: '820px' });
}
function _kitRowHtml(tid, qty) {
  var opts = '<option value="">Choose a BOM</option>' + DB.boms.filter(function (t) { return t._active !== false || String(t.id) === String(tid); }).map(function (t) {
    return '<option value="' + Safe.esc(t.id) + '"' + (String(t.id) === String(tid) ? ' selected' : '') + '>' + Safe.esc(t.n) + '</option>';
  }).join('');
  return '<div class="kit-row"><select aria-label="BOM">' + opts + '</select>' +
    '<input type="number" min="1" max="1000" step="1" value="' + Safe.num(qty || 1, 1) + '" aria-label="Quantity of this BOM">' +
    '<button type="button" class="btn btn-secondary btn-sm bom-ico text-danger" onclick="kitRowDel(this)" title="Remove this BOM from the kit" aria-label="Remove this BOM from the kit">' + svgIcon('trash', 14) + '</button></div>';
}
function kitRowAdd() { var box = document.getElementById('kit-rows'); if (!box) return; var d = document.createElement('div'); d.innerHTML = Safe.raw(_kitRowHtml('', 1)); if (d.firstChild) box.appendChild(d.firstChild); }
function kitRowDel(btn) { var row = btn && btn.closest ? btn.closest('.kit-row') : null; if (row && row.parentNode) row.parentNode.removeChild(row); }
function kitEdit(id) {
  if (!_need('edit_masters')) return;
  var k = id ? _kitFind(id) : null; _kitEditId = k ? String(k.id) : '';
  var rows = k ? (k.items || []).map(function (it) { return _kitRowHtml(it.template_id, it.qty); }).join('') : _kitRowHtml('', 1);
  openDlg(k ? 'Edit kit: ' + k.name : 'New kit',
    '<div class="mo-section"><label class="form-label req" for="kit-name">Kit name</label><input id="kit-name" maxlength="80" placeholder="Kit name" required aria-required="true" value="' + Safe.esc(k ? k.name : '') + '" autocomplete="off">' +
    '<div class="form-label mt3">BOMs and quantity</div><div id="kit-rows" class="flex col g2">' + rows + '</div>' +
    '<div class="mt2"><button type="button" class="btn btn-secondary btn-sm" onclick="kitRowAdd()">' + _ico('plus') + 'Add BOM</button></div></div>',
    function okKit() { kitSave(); }, { width: '640px', ok: 'Save kit' });
}
function _kitRead() {
  var nm = document.getElementById('kit-name'), name = nm ? String(nm.value).trim().replace(/\s+/g, ' ') : '';
  if (!name || name.length > 80 || /[<>"]/.test(name)) { toast('Give the kit a name (up to 80 characters, no < > or " characters).', 'warning'); if (nm && nm.focus) nm.focus(); return null; }
  var rows = document.querySelectorAll('#kit-rows .kit-row'), items = [], bad = '';
  for (var i = 0; i < rows.length; i++) {
    var sel = rows[i].querySelector('select'), q = rows[i].querySelector('input'), tid = sel ? sel.value : '', qty = q ? Math.round(+q.value) : NaN;
    if (!tid) { bad = 'Choose a BOM on every row.'; break; }
    if (!isFinite(qty) || qty < 1 || qty > 1000) { bad = 'The BOM quantity must be a whole number from 1 to 1000.'; break; }
    items.push({ template_id: tid, qty: qty });
  }
  if (!bad && !items.length) bad = 'Add at least one BOM.';
  if (!bad && items.length > 30) bad = 'A kit can have up to 30 BOMs.';
  if (!bad && _kitList(true).some(function (k) { return String(k.id) !== String(_kitEditId) && k.is_active !== false && String(k.name).toLowerCase() === name.toLowerCase(); })) bad = 'A kit with this name already exists.';
  if (bad) { toast(bad, 'warning'); return null; }
  return { name: name, items: items };
}
function _kitPut(cur, name, items, active, done) {
  var body = { name: name, items: items.map(function (i) { return { template_id: _kitTid(i.template_id), qty: i.qty }; }), is_active: active };
  if (cur) { body.id = cur.id; body._v = cur._v || cur.updated_at; }
  return Store.save('kits', body, { quiet: true }).then(function (r) {
    var row = Object.assign({}, body, r || {}); row._v = row.updated_at || row._v;
    if (!Array.isArray(DB.kits)) DB.kits = [];
    var at = -1; DB.kits.forEach(function (k, n) { if (String(k.id) === String(row.id)) at = n; });
    if (at < 0) DB.kits.push(row); else if (DB.kits[at] !== r) DB.kits[at] = Object.assign(DB.kits[at], row);
    if (typeof _persistSeq === 'number') _persistSeq++;
    done();
  }, function (e) { toast((e && e.message) || 'The kit was not saved.', 'warning'); });
}
function kitSave() {
  if (!_need('edit_masters')) return;
  var v = _kitRead(); if (!v) return;
  var cur = _kitEditId ? _kitFind(_kitEditId) : null;
  _kitPut(cur, v.name, v.items, cur ? cur.is_active !== false : true, function () { closeMo(); toast('Kit saved: ' + v.name); _kitsAfter(); });
}
function kitToggle(id) {
  if (!_need('edit_masters')) return;
  var k = _kitFind(id); if (!k) return;
  var show = k.is_active === false, nm = k.name;
  _kitPut(k, k.name, k.items || [], show, function () { _kitsAfter(); toast((show ? 'Kit shown: ' : 'Kit hidden: ') + nm); });
}
/* New Quote, step 1: the kits as cards; one click adds every BOM of the kit */
/* step 1: a click on a kit shows the BOMs inside it (kept open across redraws) */
var _s1KitOpen = Object.create(null);
function s1KitToggle(id) {
  var rows = document.querySelectorAll('.s1-kit'), i;
  for (i = 0; i < rows.length; i++) {
    if (rows[i].getAttribute('data-kit') !== String(id)) continue;
    var sub = rows[i].querySelector('.s1-kit-boms'), b = rows[i].querySelector('.s1-kit-tog'); if (!sub || !b) return;
    var open = sub.hidden; _s1KitOpen[id] = open; sub.hidden = !open; b.setAttribute('aria-expanded', String(open));
  }
}
function _s1KitBomsHtml(k) {
  var cost = _userCan('view_cost');
  return (k.items || []).map(function (it) {
    var t = gBom(String(it.template_id)), qty = Math.max(1, Math.round(+it.qty) || 1);
    if (!t) return '<div class="s1-kit-bom"><span class="tx-m">removed BOM</span></div>';
    return '<div class="s1-kit-bom"><span class="s1-kb-n"><span class="fw6">' + Safe.esc(t.n) + '</span><span class="tx-xs tx-m">' + Safe.esc([t.cat, t.specs].filter(Boolean).join(' · ')) + '</span></span>' +
      '<span class="tx-sm tx-m">Qty ' + Safe.num(qty, 0) + '</span><span class="tx-sm tx-m">' + Safe.num((t.items || []).length, 0) + ' items</span>' +
      (cost ? '<span class="tx-sm fw6 s1-kb-c">₹' + fmtm(tmplCost(t) * qty) + '</span>' : '') +
      '<button type="button" class="btn btn-secondary btn-sm" data-id="' + Safe.esc(t.id) + '" onclick="s1Preview(this.dataset.id)">Preview</button></div>';
  }).join('');
}
function kitsStep1Html() {
  var on = _kitsOn(), can = _userCan('edit_masters'), list = on ? _kitList(false) : [];
  var q = (typeof tmplSearch !== 'undefined' && tmplSearch) ? String(tmplSearch).trim() : '', related = [];
  if (q) { var found = SearchMatch.kits(q, list, DB); list = found.exact; related = found.related; }
  if (!on || (!list.length && !related.length)) return '';      // no kits: no box (New kit is in Kit Manager)
  var few = typeof s1View === 'function' ? S1_FEW[s1View()] : 6, shown = (!q && typeof _s1More !== 'undefined' && !_s1More.kits) ? list.slice(0, few) : list;
  var open = !!(q || (typeof _s1Open !== 'undefined' && _s1Open.kits));
  return '<div class="o_card s1-box mb3"><div class="flex ic g2 mb2 wrap s1-kit-head">' + (typeof _s1TogHtml === 'function' ? _s1TogHtml('kits', 'Kits', open) : '<h3 class="sh-title">Kits</h3>') +
    '<span class="tx-xs tx-m">' + list.length + ' kit' + (list.length === 1 ? '' : 's') + '</span>' +
    (can ? '<button type="button" class="btn btn-secondary btn-sm" onclick="kitEdit(\'\')">' + svgIcon('plus', 15) + '<span>New kit</span></button>' : '') + '</div>' + '<div class="s1-sec" data-sec="kits"' + (typeof _s1TogHtml === 'function' && !open ? ' hidden' : '') + '><div class="s1-kits">' +
    shown.map(card).join('') + (related.length ? '<h4 class="srch-rel-h">Related</h4>' + related.map(card).join('') : '') + '</div>' + (!q && typeof _s1MoreBtn === 'function' ? _s1MoreBtn('kits', list.length) : '') + '</div></div>';
  function card(k) {
      var kopen = !!_s1KitOpen[k.id];
      return '<div class="o_card s1-kit" data-kit="' + Safe.esc(k.id) + '"><button type="button" class="s1-tog s1-kit-tog fw6" data-id="' + Safe.esc(k.id) + '" aria-expanded="' + kopen + '" onclick="s1KitToggle(this.dataset.id)">' + svgIcon('chevron', 14) + '<span>' + Safe.esc(k.name) + '</span></button><div class="tx-xs tx-m s1-kit-of" title="' + Safe.attr(_kitNames(k)) + '">' + Safe.num((k.items || []).length, 0) + ' BOM' + ((k.items || []).length === 1 ? '' : 's') + ': ' + Safe.esc(_kitNames(k)) + '</div>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-id="' + Safe.esc(k.id) + '" onclick="kitAdd(this.dataset.id)"><span>Add to quote</span></button>' +
        '<div class="s1-kit-boms"' + (kopen ? '' : ' hidden') + '>' + _s1KitBomsHtml(k) +
        '<div class="s1-kit-add"><button type="button" class="btn btn-secondary btn-sm" data-id="' + Safe.esc(k.id) + '" onclick="kitAdd(this.dataset.id)"><span>Add to quote</span></button></div></div></div>';
  }
}
function kitAdd(id) {
  var k = _kitFind(id); if (!k || !BLD) return;
  var made = [], missing = 0;
  (k.items || []).forEach(function (it) {
    var t = gBom(String(it.template_id));
    if (!t || t._active === false) { missing++; return; }
    var e = newBomEntry(t.n); e.tmplId = t.id; e.specs = t.specs || ''; e.items = t.items.map(itemFromTmpl); e.qty = Math.max(1, Math.round(+it.qty) || 1); if (typeof bomMarkSeen === 'function') bomMarkSeen(e);
    made.push(e);
  });
  if (!made.length) { toast('This kit has no usable BOM left (they were removed or turned off).', 'warning'); return; }
  bldSnap('Add kit');
  made.forEach(function (e) { BLD.boms.push(e); });
  BLD.activeBom = BLD.boms.length - made.length; BLD.step = 1;
  go('build');
  toast(k.name + ' added: ' + made.length + ' BOM' + (made.length === 1 ? '' : 's') + (missing ? ' (' + missing + ' BOM' + (missing === 1 ? '' : 's') + ' not found)' : ''), missing ? 'warning' : undefined);
}
