/* BOM library: Products & Boxes > BOM Manager > "From past quotes". Admin and manager only.
 * Gathers every box BOM used to date (all saved quotes of the company that are not void + the box templates), groups identical
 * compositions (same product + brand + quantity) and can save one of them as a template through saveBomAsTemplate() (js/masters.js).
 * No money is shown on this screen. Server mode reads GET quotes/library/boms; local mode reads DB.quotes. */
var BomLib = (function () {
  'use strict';
  var PAGE_ROWS = 100;
  var st = { open: false, view: 'all', q: '', pid: '', pq: '', limit: PAGE_ROWS, open_: {}, shown: [], key: null, data: null, loading: false, error: '' };

  function allowed() { return typeof _userCan === 'function' && _userCan('edit_masters') && _userCan('view_cost'); }
  function server() { return typeof Store !== 'undefined' && !!Store && Store.mode === 'server'; }
  /* the data of one company and one sign-in only */
  function stamp() { return server() ? String(Store.epoch ? Store.epoch() : '') + ':' + String(Store.session ? Store.session.activeCompanyId : '') : 'local'; }

  /* ── plain functions (no page) ──────────────────────────────────── */
  function q3(v) { var n = Math.round((+v || 0) * 1000) / 1000; return isFinite(n) ? n : 0; }
  /* one line per product + brand: two rows of the same pair are one quantity; sorted, so the order of rows does not matter */
  function normLines(items) {
    var by = Object.create(null);
    (items || []).forEach(function (i) {
      if (!i || i.pid === undefined || i.pid === null || i.pid === '') return;
      var k = String(i.pid) + '|' + String(i.bid);
      if (!by[k]) by[k] = { pid: String(i.pid), bid: String(i.bid), qty: 0, pn: i.pn || '', bn: i.bn || '', unit: i.unit || '' };
      by[k].qty = q3(by[k].qty + q3(i.qty));
    });
    return Object.keys(by).sort().map(function (k) { return by[k]; }).filter(function (l) { return l.qty > 0; });
  }
  function compKey(lines) { return lines.map(function (l) { return l.pid + ':' + l.bid + ':' + l.qty; }).join(';'); }

  /* boms = [{qno, date, name, items}] from quotes; tmpls = DB.boms. Returns groups, most used first. */
  function group(boms, tmpls) {
    var by = Object.create(null), out = [];
    function at(lines) {
      var k = compKey(lines);
      if (!by[k]) { by[k] = { key: k, lines: lines, names: [], times: 0, last: '', uses: [], templates: [] }; out.push(by[k]); }
      return by[k];
    }
    function named(g, n) { n = String(n || '').trim(); if (n && !g.names.some(function (x) { return x.toLowerCase() === n.toLowerCase(); })) g.names.push(n); }
    (boms || []).forEach(function (b) {
      var lines = normLines(b.items); if (!lines.length) return;
      var g = at(lines), d = String(b.date || '').slice(0, 10);
      g.times++; g.uses.push({ qno: b.qno || '', date: d, name: b.name || '' });
      if (d >= g.last) { g.last = d; g.lines = lines; }
      named(g, b.name);
    });
    (tmpls || []).forEach(function (t) {
      var lines = normLines(t.items); if (!lines.length) return;
      var g = at(lines);
      g.templates.push(String(t.n || ''));
      if (!g.times) named(g, t.n);
    });
    return out.sort(function (a, b) { return b.times - a.times || (a.last < b.last ? 1 : a.last > b.last ? -1 : 0) || (a.key < b.key ? -1 : 1); });
  }

  /* exact: same product, brand and quantity on every line. near: at least 80% of the product+brand pairs are shared, or the same set
     of products (another brand or quantity). */
  function match(lines, tmpls) {
    var key = compKey(lines), pairs = {}, prods = {}, near = null, best = 0;
    lines.forEach(function (l) { pairs[l.pid + '|' + l.bid] = 1; prods[l.pid] = 1; });
    var nPairs = Object.keys(pairs).length, prodKey = Object.keys(prods).sort().join(',');
    for (var i = 0; i < (tmpls || []).length; i++) {
      var tl = normLines(tmpls[i].items); if (!tl.length) continue;
      if (compKey(tl) === key) return { type: 'exact', name: String(tmpls[i].n || '') };
      var shared = 0, tp = {};
      tl.forEach(function (l) { if (pairs[l.pid + '|' + l.bid]) shared++; tp[l.pid] = 1; });
      var score = shared / (nPairs + tl.length - shared);
      if (score < 0.8 && Object.keys(tp).sort().join(',') !== prodKey) continue;
      if (!near || score > best) { near = String(tmpls[i].n || ''); best = score; }
    }
    return near === null ? { type: 'none', name: '' } : { type: 'near', name: near };
  }

  /* where one product is used. Typical quantity = the one used most often (ties: the smaller). */
  function productUse(groups, pid) {
    var rows = [], count = Object.create(null), times = 0, min = null, max = null;
    groups.forEach(function (g) {
      var mine = g.lines.filter(function (l) { return l.pid === String(pid); });
      if (!mine.length) return;
      var total = q3(mine.reduce(function (s, l) { return s + l.qty; }, 0)), w = g.times || 1;
      count[total] = (count[total] || 0) + w; times += g.times;
      min = min === null || total < min ? total : min; max = max === null || total > max ? total : max;
      rows.push({ g: g, qty: total, brands: mine.map(function (l) { return { bid: l.bid, bn: l.bn, qty: l.qty }; }) });
    });
    var typical = null, top = 0;
    Object.keys(count).map(Number).sort(function (a, b) { return a - b; }).forEach(function (v) { if (count[v] > top) { top = count[v]; typical = v; } });
    return { rows: rows, times: times, typical: typical, min: min, max: max };
  }

  /* ── data ───────────────────────────────────────────────────────── */
  function fromServer(r) {
    return ((r && r.boms) || []).map(function (b) {
      return { qno: b.qno, date: b.date, name: b.name, items: (b.items || []).map(function (i) {
        return { pid: i.product_id, bid: i.brand_id, qty: i.qty, pn: i.product_name, bn: i.brand_name, unit: i.unit };
      }) };
    });
  }
  function fromLocal(quotes) {
    var out = [];
    (quotes || []).forEach(function (q) {
      if (!q || q.status === 'void') return;
      var boms = q.boms && q.boms.length ? q.boms : [{ name: q.title, items: q.items || [] }];
      boms.forEach(function (b) { out.push({ qno: q.qno, date: q.date || q.savedAt, name: b.name, items: b.items || [] }); });
    });
    return out;
  }
  function repaint() { if (st.open && typeof go === 'function' && (typeof PAGE === 'undefined' || PAGE === 'masters') && (typeof mTab === 'undefined' || mTab === 'boms')) go('masters'); }
  function load() {
    var key = stamp();
    st.loading = true; st.error = ''; st.key = key; st.data = null;
    return Store.action('quotes', 'library', 'boms', undefined, { method: 'GET', quiet: true }).then(function (r) {
      if (st.key !== key || stamp() !== key) return;
      st.data = fromServer(r); st.loading = false; repaint();
    }, function (e) {
      if (st.key !== key || stamp() !== key) return;
      st.loading = false; st.error = (Store.messageFor && Store.messageFor(e)) || 'The past quotes could not be read.'; repaint();
    });
  }
  /* the quote boxes, or null while the server has not answered */
  function quoteBoms() {
    if (!server()) return fromLocal(DB.quotes);
    if (st.key !== stamp()) load();
    return st.data;
  }

  /* ── page ───────────────────────────────────────────────────────── */
  function prod(l) { return typeof gPr === 'function' ? gPr(l.pid) : null; }
  function pName(l) { var p = prod(l); return p ? p.n : (l.pn || ('Removed product ' + l.pid)); }
  function bName(l) { var b = typeof gB === 'function' ? gB(l.bid) : null; return b ? b.n : (l.bn || 'Removed brand'); }
  function unitOf(l) { var p = prod(l); return (p && p.unit) || l.unit || 'Nos'; }
  function day(d) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || ''));
    return m ? m[3] + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1] + ' ' + m[1] : '—';
  }
  function namesShort(g) { return g.names.length ? g.names.slice(0, 3).join(', ') + (g.names.length > 3 ? ' +' + (g.names.length - 3) + ' more' : '') : 'Unnamed box'; }

  function badge(g, m) {
    if (g.templates.length) return '<span class="badge badge-success">exact</span> <span class="tx-xs">' + Safe.esc(g.templates.join(', ')) + '</span>';
    if (m.type === 'near') return '<span class="badge badge-secondary">near</span> <span class="tx-xs">' + Safe.esc(m.name) + '</span>';
    return '<span class="tx-xs tx-m">none</span>';
  }
  function linesHtml(g) {
    var rows = g.lines.map(function (l, i) {
      var p = prod(l);
      return '<tr><td class="bs-it"><span class="bs-n">' + (i + 1) + '.</span><span class="fw6">' + Safe.esc(pName(l)) + '</span>' +
        (p && (p.size || p.spec) ? '<span class="bs-sz">' + Safe.esc(p.size || p.spec) + '</span>' : '') + '</td>' +
        '<td class="bs-br">' + Safe.esc(bName(l)) + '</td><td class="bs-qt">' + Safe.esc(l.qty) + ' <span class="tx-xs tx-m">' + Safe.esc(unitOf(l)) + '</span></td></tr>';
    }).join('');
    var used = g.uses.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var from = used.slice(0, 10).map(function (u) { return Safe.esc(u.qno) + ' (' + Safe.esc(day(u.date)) + ')'; }).join(', ') + (used.length > 10 ? ' +' + (used.length - 10) + ' more' : '');
    return '<table class="bom-sub bl-sub"><thead class="sr-only"><tr><th scope="col">Component</th><th scope="col">Brand</th><th scope="col">Quantity</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="bl-from tx-xs tx-m">' + (used.length ? 'Quotes: ' + from : 'Not used in a saved quote') + (g.names.length > 3 ? '<br>Box names: ' + Safe.esc(g.names.join(', ')) : '') + '</div>';
  }
  function matchesSearch(g, q) {
    if (!q) return true;
    var hay = g.names.concat(g.templates, g.uses.map(function (u) { return u.qno; }), g.lines.map(function (l) { return pName(l) + ' ' + bName(l); }));
    return hay.join('\n').toLowerCase().indexOf(q) >= 0;
  }
  function listHtml(groups) {
    var q = st.q.trim().toLowerCase(), list = groups.filter(function (g) { return matchesSearch(g, q); });
    st.shown = list;
    if (!list.length) return '<div class="empty o_card"><div class="fw6">' + (groups.length ? 'No matching BOMs' : 'No BOMs yet') + '</div></div>';
    var rows = list.slice(0, st.limit).map(function (g, i) {
      var m = match(g.lines, DB.boms), open = !!st.open_[g.key];
      return '<tr class="bom-row" id="bl-row-' + Safe.num(i) + '" tabindex="0" role="button" aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="bl-sub-' + Safe.num(i) + '" onclick="' + Safe.call('blToggle', i) + '">' +
        '<td class="bl-ch"><span class="bom-chev" aria-hidden="true"></span></td>' +
        '<td class="bl-nm fw7 tx-sm">' + Safe.esc(namesShort(g)) + '</td>' +
        '<td class="bl-ln tx-c"><span class="only-phone-i">Lines&nbsp;</span>' + g.lines.length + '</td>' +
        '<td class="bl-tm tx-c"><span class="only-phone-i">Used&nbsp;</span>' + g.times + '</td>' +
        '<td class="bl-dt"><span class="only-phone-i">Last&nbsp;</span>' + Safe.esc(day(g.last)) + '</td>' +
        '<td class="bl-tp"><span class="only-phone-i">Saved BOM&nbsp;</span>' + badge(g, m) + '</td>' +
        '<td class="bl-ac" onclick="event.stopPropagation()">' + (g.templates.length ? '' : '<button type="button" class="btn btn-secondary btn-sm" onclick="' + Safe.call('blSave', i) + '">Save BOM</button>') + '</td></tr>' +
        '<tr class="bom-subrow' + (open ? ' open' : '') + '" id="bl-sub-' + Safe.num(i) + '"><td colspan="7">' + (open ? linesHtml(g) : '') + '</td></tr>';
    }).join('');
    return '<div class="tx-sm tx-m mb2">' + list.length + (list.length !== groups.length ? ' of ' + groups.length : '') + (list.length === 1 && groups.length === 1 ? ' BOM' : ' BOMs') + '</div>' +
      '<div class="o_card o_card_flush"><table class="o_list_table cards m-bomlib"><thead><tr><th scope="col" class="bl-ch"><span class="sr-only">Expand</span></th><th scope="col">BOM name</th><th scope="col" class="tx-c">Lines</th><th scope="col" class="tx-c">Times used</th><th scope="col">Last used</th><th scope="col">Saved BOM</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody class="hov">' + rows + '</tbody></table></div>' +
      (list.length > st.limit ? '<button type="button" class="btn btn-secondary mt3" onclick="blMore()">Show more (' + (list.length - st.limit) + ' left)</button>' : '');
  }

  /* products that appear in at least one BOM, by name */
  function usedProducts(groups) {
    var seen = Object.create(null);
    groups.forEach(function (g) { g.lines.forEach(function (l) { if (!seen[l.pid]) seen[l.pid] = l; }); });
    return Object.keys(seen).map(function (id) {
      var p = prod(seen[id]), n = pName(seen[id]), size = p ? (p.size || p.spec || '') : '';
      return { pid: id, label: n + (size ? ' - ' + size : '') };
    }).sort(function (a, b) { return a.label.toLowerCase() < b.label.toLowerCase() ? -1 : 1; });
  }
  function productHtml(groups) {
    var prods = usedProducts(groups), q = st.pq.trim().toLowerCase();
    if (!st.pid) {
      var found = prods.filter(function (p) { return p.label.toLowerCase().indexOf(q) >= 0; });
      if (!found.length) return '<div class="empty o_card"><div class="fw6">No matching product in any BOM</div></div>';
      return '<div class="tx-sm tx-m mb2">Select a product (' + found.length + ')</div><div class="bl-pick">' +
        found.slice(0, st.limit).map(function (p) { return '<button type="button" class="btn btn-secondary btn-sm" data-pid="' + Safe.attr(p.pid) + '" onclick="blProduct(this.dataset.pid)">' + Safe.esc(p.label) + '</button>'; }).join('') + '</div>' +
        (found.length > st.limit ? '<button type="button" class="btn btn-secondary mt3" onclick="blMore()">Show more (' + (found.length - st.limit) + ' left)</button>' : '');
    }
    var use = productUse(groups, st.pid), me = prods.filter(function (p) { return p.pid === st.pid; })[0];
    var first = use.rows.length ? use.rows[0].g.lines.filter(function (l) { return l.pid === st.pid; })[0] : null, unit = first ? unitOf(first) : '';
    var head = '<div class="flex ic g1 wrap mb2"><button type="button" class="btn btn-secondary btn-sm" data-pid="" onclick="blProduct(this.dataset.pid)">Other product</button>' +
      '<span class="fw7 bl-wrap">' + Safe.esc(me ? me.label : '') + '</span></div>';
    if (!use.rows.length) return head + '<div class="empty o_card"><div class="fw6">This product is in no BOM</div></div>';
    return head + '<div class="tx-sm mb2">In ' + use.rows.length + ' BOM' + (use.rows.length === 1 ? '' : 's') + ', used ' + use.times + ' time' + (use.times === 1 ? '' : 's') +
      ' in quotes. Typical quantity <b>' + Safe.esc(use.typical) + ' ' + Safe.esc(unit) + '</b>' + (use.min !== use.max ? ' (from ' + Safe.esc(use.min) + ' to ' + Safe.esc(use.max) + ')' : '') + '.</div>' +
      '<div class="o_card o_card_flush"><table class="o_list_table cards m-bomuse"><thead><tr><th scope="col">BOM name</th><th scope="col">Brand and quantity</th><th scope="col" class="tx-c">Times used</th><th scope="col">Last used</th><th scope="col">Saved BOM</th></tr></thead><tbody>' +
      use.rows.map(function (r) {
        return '<tr><td class="bu-nm fw7 tx-sm">' + Safe.esc(namesShort(r.g)) + '</td>' +
          '<td class="bu-br">' + r.brands.map(function (b) { return Safe.esc(bName(b)) + ' × ' + Safe.esc(b.qty); }).join('<br>') + '</td>' +
          '<td class="bu-tm tx-c"><span class="only-phone-i">Used&nbsp;</span>' + r.g.times + '</td>' +
          '<td class="bu-dt"><span class="only-phone-i">Last&nbsp;</span>' + Safe.esc(day(r.g.last)) + '</td>' +
          '<td class="bu-tp"><span class="only-phone-i">Saved BOM&nbsp;</span>' + badge(r.g, match(r.g.lines, DB.boms)) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function body() {
    var boms = quoteBoms();
    if (server() && st.error) return '<div class="alert alert-danger">' + Safe.esc(st.error) + '</div><button type="button" class="btn btn-secondary" onclick="blReload()">Try again</button>';
    if (!boms) return '<div class="empty o_card" role="status"><div class="fw6">Reading the saved quotes…</div></div>';
    var groups = group(boms, DB.boms);
    return st.view === 'product' ? productHtml(groups) : listHtml(groups);
  }
  function viewBtn(v, label) {
    var on = st.view === v;
    return '<button type="button" class="btn btn-secondary btn-sm' + (on ? ' on' : '') + '" aria-pressed="' + (on ? 'true' : 'false') + '" data-v="' + Safe.attr(v) + '" onclick="blView(this.dataset.v)">' + Safe.esc(label) + '</button>';
  }
  /* the search sits in the page header like every other list (inside the page where there is no header helper) */
  function findBox(product) {
    var box = '<input id="bl-search" class="lh-search" aria-label="' + (product ? 'Search products' : 'Search BOMs') + '" placeholder="' + (product ? 'Search products…' : 'Search BOMs…') + '" value="' + Safe.esc(product ? st.pq : st.q) + '" oninput="blSearch(this.value)" autocomplete="off">';
    return typeof lhTools === 'function' ? lhTools(box) : box;
  }
  function page() {
    var product = st.view === 'product';
    return '<div class="bl-page"><div class="bl-bar">' +
      '<button type="button" class="btn btn-secondary btn-sm" onclick="blClose()">Back to BOMs</button>' +
      viewBtn('all', 'All BOMs') + viewBtn('product', 'By product') +
      (product && st.pid ? '' : findBox(product)) + '</div><div id="bl-body">' + body() + '</div></div>';
  }
  function button() {
    return allowed() ? '<button type="button" class="btn btn-secondary btn-sm" onclick="blOpen()" title="All BOMs used in saved quotes and saved BOMs">From past quotes</button>' : '';
  }
  function redrawBody() { var el = document.getElementById('bl-body'); if (el) el.innerHTML = body(); }

  /* "Save as template": the same dialog and save as in the estimate. Rows carry today's matrix price only, never an old or typed rate,
     so the template follows the price matrix. A composition that a template already has is refused. */
  function save(i) {
    if (!allowed()) return;
    var g = st.shown[i]; if (!g) return;
    var m = match(g.lines, DB.boms);
    if (m.type === 'exact') { toast('The BOM ' + m.name + ' already has exactly these lines.', 'warning'); return; }
    var items = [];
    for (var k = 0; k < g.lines.length; k++) {
      var l = g.lines[k], p = gPr(l.pid), b = gB(l.bid);
      if (!p || !b) { toast('Cannot save: ' + (p ? bName(l) : pName(l)) + ' is no longer in the lists.', 'warning'); return; }
      items.push({ pid: p.id, bid: b.id, qty: l.qty, cr: null, rate: typeof gP === 'function' ? gP(b.id, p.id) : 0 });
    }
    saveBomAsTemplate({ name: g.names[0] || 'Box', specs: '', items: items }, repaint);
  }

  return {
    allowed: allowed, isOpen: function () { return st.open && allowed(); }, button: button, page: page, save: save,
    normLines: normLines, compKey: compKey, group: group, match: match, productUse: productUse, fromLocal: fromLocal, fromServer: fromServer,
    openView: function () {
      if (!allowed()) return;
      st.open = true; st.view = 'all'; st.q = ''; st.pq = ''; st.pid = ''; st.limit = PAGE_ROWS; st.open_ = {}; st.key = null; st.data = null; st.error = '';
      repaint();
    },
    close: function () { st.open = false; st.data = null; st.key = null; st.shown = []; if (typeof go === 'function') go('masters'); },
    reload: function () { st.key = null; st.error = ''; repaint(); },
    view: function (v) { st.view = v === 'product' ? 'product' : 'all'; st.pid = ''; st.limit = PAGE_ROWS; repaint(); },
    search: function (v) { if (st.view === 'product') st.pq = String(v); else st.q = String(v); st.limit = PAGE_ROWS; redrawBody(); },
    product: function (pid) { st.pid = String(pid || ''); repaint(); },
    more: function () { st.limit += PAGE_ROWS; redrawBody(); },
    toggle: function (i) {
      var g = st.shown[i]; if (!g) return;
      var on = !st.open_[g.key]; st.open_[g.key] = on;
      var row = document.getElementById('bl-row-' + i), sub = document.getElementById('bl-sub-' + i);
      if (row) row.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (sub) { sub.className = on ? 'bom-subrow open' : 'bom-subrow'; sub.innerHTML = '<td colspan="7">' + (on ? linesHtml(g) : '') + '</td>'; }
    }
  };
})();
function blOpen() { BomLib.openView(); }
function blClose() { BomLib.close(); }
function blReload() { BomLib.reload(); }
function blView(v) { BomLib.view(v); }
function blSearch(v) { BomLib.search(v); }
function blProduct(pid) { BomLib.product(pid); }
function blMore() { BomLib.more(); }
function blToggle(i) { BomLib.toggle(i); }
function blSave(i) { BomLib.save(i); }
if (typeof module !== 'undefined' && module.exports) module.exports = BomLib;
