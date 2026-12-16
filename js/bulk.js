'use strict';
/* ═══════════════════════════════════════════════════════════════════
   bulk.js - ONE bulk bar for the lists, and the bulk actions of Product Manager, Quotes, Customers and the Master Table
   (brands, products). Owner request: "wherever a bulk action is needed there must be an option".

   How a list uses it
     - the list registers itself once (bulkRegister at the bottom of this file): its rows, its id, its name, its page and its actions;
     - the page writes bulkHost(key) above the table, bulkHead(key) as the first header cell and bulkRowCk(key, id, label) as the first cell
       of each row. When the role has no action for the list these three return '' (no tick boxes that lead nowhere);
     - the bar appears when at least one row is ticked: "N selected", the actions, "Clear selection".

   Rules (the same as Product Manager always had)
     - an action only ever touches ticked rows that the current search and filters still show; the bar says how many ticked rows the
       filters hide ("N hidden by the filters are not changed");
     - the selection is cleared after a successful action, when the page is left, when another page of the list opens and when the
       company changes;
     - every action is a small window "Change N <items>" with ONE field, a preview ("N will change, M already have this value,
       K skipped because ...") and Save; Save is off while nothing would change. Hide-type and Lost changes ask once more (askConfirm);
     - local mode: ONE commit() for the whole change, so one undo puts everything back when the browser refuses the save;
       server mode: one save after the other through the existing Store / MastersSrv / SrvSales / SrvCustomers calls. A failed row is
       listed with its reason and stays ticked, the rest is saved, then the page is drawn again: never half-silent;
     - nothing is ever deleted: the removal actions are Hide / Show (the active flag the single edit already uses).
═══════════════════════════════════════════════════════════════════ */
var _bulkCfg = Object.create(null), _bulkSets = Object.create(null), _bulkPageTok = Object.create(null), _bulkCur = null, _bulkBusy = false;

function bulkRegister(key, cfg) { _bulkCfg[key] = cfg; }
function _bulkGet(key) { var c = _bulkCfg[key]; if (c && c.getSel) return c.getSel(); return _bulkSets[key] || (_bulkSets[key] = new Set()); }
function _bulkPut(key, set) { var c = _bulkCfg[key]; if (c && c.setSel) c.setSel(set); else _bulkSets[key] = set; }
function _bulkRecs(key) { var c = _bulkCfg[key]; try { return c && c.recs ? c.recs() : []; } catch (e) { return []; } }
function _bulkRows(key) { var c = _bulkCfg[key]; try { return c && c.rows ? c.rows() : _bulkRecs(key); } catch (e) { return []; } }
function _bulkId(c, r) { return String(c.id ? c.id(r) : r.id); }
function _bulkNoun(c, n) { return c.noun[n === 1 ? 0 : 1]; }

/* the actions this person may use on this list (a role that cannot edit gets none, or only Export where it may export today) */
function bulkActions(key) {
  var c = _bulkCfg[key]; if (!c || typeof c.actions !== 'function') return [];
  var list = [];
  try { list = c.actions(); } catch (e) { list = []; }
  return list.filter(function (a) { return !a.can || a.can(); });
}
function bulkOn(key) { return bulkActions(key).length > 0; }
/* the ticked rows that the current filters still show: the only rows an action may touch */
function bulkSelected(key) { var c = _bulkCfg[key]; if (!c) return []; var s = _bulkGet(key); return _bulkRecs(key).filter(function (r) { return s.has(_bulkId(c, r)); }); }
function bulkCounts(key) { var sel = _bulkGet(key).size, shown = bulkSelected(key).length; return { sel: sel, shown: shown, hidden: sel - shown }; }

/* ── markup the pages write ─────────────────────────────────────────── */
function bulkHost(key) {
  if (!bulkOn(key)) return '';
  return '<div class="bulk-host" id="bulk-host-' + Safe.attr(key) + '" data-bulk-host="' + Safe.attr(key) + '"><div class="sr-only bulk-live" role="status" aria-live="polite"></div>' +
    /* a phone shows the rows as cards without a header row: the select-all box is here instead (hidden on a wide screen) */
    '<label class="bulk-ph"><input type="checkbox" class="form-check-input bulk-ck bulk-all" data-k="' + Safe.attr(key) + '" onchange="bulkAll(this.dataset.k,this.checked)"> Select all shown rows</label><div class="bulk-slot"></div></div>';
}
function bulkHead(key) {
  if (!bulkOn(key)) return '';
  return '<th scope="col" class="bulk-th"><input type="checkbox" class="form-check-input bulk-ck bulk-all" data-k="' + Safe.attr(key) + '" aria-label="Select all shown rows" title="Select all shown rows" onchange="bulkAll(this.dataset.k,this.checked)"></th>';
}
/* tdCls: an extra class of the cell; stop: the row itself is clickable, keep the click of the tick box away from it */
/* the whole tick cell is the target (40px on a phone), not only the small box; the click never opens the row behind it */
function bulkCellTap(e, td) {
  if (e && e.stopPropagation) e.stopPropagation();
  var b = td && td.querySelector ? td.querySelector('input.bulk-ck') : null;
  if (b && e && e.target === td) { _bulkCellShift = !!e.shiftKey; try { b.click(); } finally { _bulkCellShift = false; } }          /* the click on the cell padding is a click on the box: it keeps the Shift key */
}
var _bulkCellShift = false;
function bulkRowCk(key, id, label, tdCls, stop) {
  if (!bulkOn(key)) return '';
  return '<td class="' + (tdCls ? Safe.attr(tdCls) + ' ' : '') + 'bulk-ck-td" onclick="bulkCellTap(event,this)"><input type="checkbox" class="form-check-input bulk-ck" data-k="' + Safe.attr(key) + '" data-id="' + Safe.attr(id) +
    '" aria-label="' + Safe.attr('Select ' + label) + '"' + (_bulkGet(key).has(String(id)) ? ' checked' : '') + ' onchange="bulkToggle(this.dataset.k,this.dataset.id,this.checked)"></td>';
}
/* a phone: one row "N selected | Actions | Clear", the actions open from the Actions button (details.bulk-menu > summary.bulk-menu-sum + span.bulk-acts) */
function _bulkPhone() { try { return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767.98px)').matches; } catch (e) { return false; } }
function bulkActMenu(btn) { var d = btn && btn.closest ? btn.closest('details.bulk-menu') : null; if (d) d.open = false; bulkAct(btn.dataset.k, btn.dataset.a); }
function bulkBarHtml(key) {
  var c = _bulkCfg[key]; if (!c) return '';
  var n = bulkCounts(key);
  /* nothing ticked: one quiet line tells that the rows can be ticked (the bar itself only shows after a tick) */
  if (!n.sel) {
    if (!(_bulkRows(key).length && bulkOn(key))) return '';
    var only = bulkActions(key).every(function (a) { return a.direct; });          /* a role that can only export: say so */
    return '<div class="bulk-hint">' + (only ? 'Tick rows to export them' : 'Tick rows to change many at once') + '. Shift-click ticks a range.</div>';
  }
  var acts = n.shown ? bulkActions(key) : [];
  var hid = n.hidden ? '<span class="bulk-hid">' + Safe.esc(n.hidden + ' hidden by the filters ' + (n.hidden === 1 ? 'is' : 'are') + ' not changed') + '</span>' : '';
  /* every shown row is ticked and more rows match the search and filters on the other pages: offer them, one click (like a mail list) */
  var more = '', rowsNow = _bulkRows(key), recsAll = _bulkRecs(key);
  if (rowsNow.length && recsAll.length > rowsNow.length && n.shown < recsAll.length) {
    var tickedNow = 0, setNow = _bulkGet(key); rowsNow.forEach(function (r) { if (setNow.has(_bulkId(c, r))) tickedNow++; });
    if (tickedNow === rowsNow.length) more = '<button type="button" class="link-btn bulk-more" data-k="' + Safe.attr(key) + '" onclick="bulkAllRecs(this.dataset.k)">Select all ' + Safe.num(recsAll.length, 0) + ' ' + Safe.esc(c.noun[1]) + '</button>';
  }
  return '<div class="bulk-bar" role="region" aria-label="' + Safe.attr('Bulk actions for the selected ' + c.noun[1]) + '"><span class="bulk-n"><b>' + Safe.num(n.shown, 0) + '</b> selected</span>' + more + hid +
    (_bulkPhone() && acts.length ? '<details class="bulk-menu"><summary class="btn btn-secondary bulk-menu-sum">Actions</summary>' : '') +
    '<span class="bulk-acts">' + acts.map(function (a) {
      return '<button type="button" class="btn btn-secondary" data-k="' + Safe.attr(key) + '" data-a="' + Safe.attr(a.id) + '" onclick="bulkActMenu(this)">' + Safe.esc(a.label) + '</button>';
    }).join('') + '</span>' + (_bulkPhone() && acts.length ? '</details>' : '') + '<button type="button" class="btn btn-secondary bulk-clear" data-k="' + Safe.attr(key) + '" onclick="bulkClear(this.dataset.k)">Clear selection</button></div>';
}

/* ── selection ──────────────────────────────────────────────────────── */
/* draw the bar and the tick boxes of one list again, without drawing the table (the focus stays where it is) */
function bulkSync(key) {
  var c = _bulkCfg[key]; if (!c || typeof document === 'undefined' || !document.querySelectorAll) return;
  var set = _bulkGet(key), cls = c.rowCls || 'bulk-sel';
  Array.prototype.forEach.call(document.querySelectorAll('input.bulk-ck[data-k="' + key + '"]'), function (b) {
    if (b.classList && b.classList.contains('bulk-all')) return;
    var on = set.has(String(b.dataset.id)); b.checked = on;
    var tr = b.closest ? b.closest('tr') : null; if (tr && tr.classList) { if (on) tr.classList.add(cls); else tr.classList.remove(cls); }
  });
  var rows = _bulkRows(key), k = 0; rows.forEach(function (r) { if (set.has(_bulkId(c, r))) k++; });
  Array.prototype.forEach.call(document.querySelectorAll('input.bulk-all[data-k="' + key + '"]'), function (all) {
    all.checked = rows.length > 0 && k === rows.length; all.indeterminate = k > 0 && k < rows.length;
  });
  var host = document.getElementById('bulk-host-' + key);
  if (host && host.querySelector) {
    var slot = host.querySelector('.bulk-slot'), live = host.querySelector('.bulk-live'), n = bulkCounts(key);
    if (slot) slot.innerHTML = Safe.raw(bulkBarHtml(key));
    if (live) live.textContent = n.sel ? n.shown + ' selected' + (n.hidden ? ', ' + n.hidden + ' hidden by the filters are not changed' : '') : 'Selection cleared';
  }
}
function bulkAfterRender() {
  if (typeof document === 'undefined' || !document.querySelectorAll) return;
  Array.prototype.forEach.call(document.querySelectorAll('[data-bulk-host]'), function (h) { bulkSync(h.getAttribute('data-bulk-host')); });
}
function bulkToggle(key, id, on) { var s = _bulkGet(key); if (on) s.add(String(id)); else s.delete(String(id)); bulkSync(key); }
function bulkAll(key, on) {
  var c = _bulkCfg[key]; if (!c) return; var s = _bulkGet(key);
  _bulkRows(key).forEach(function (r) { if (on) s.add(_bulkId(c, r)); else s.delete(_bulkId(c, r)); });
  if (!on) _bulkRecs(key).forEach(function (r) { s.delete(_bulkId(c, r)); });          // unticking the box also lets go of the rows "Select all N" took from the other pages
  bulkSync(key);
}
/* every row of the search and filters, also the ones on the pages that are not shown (the bar offers it when all shown rows are ticked) */
function bulkAllRecs(key) {
  var c = _bulkCfg[key]; if (!c) return; var s = _bulkGet(key);
  _bulkRecs(key).forEach(function (r) { s.add(_bulkId(c, r)); });
  bulkSync(key);
  var host = typeof document !== 'undefined' && document.getElementById ? document.getElementById('bulk-host-' + key) : null, b = host && host.querySelector ? host.querySelector('.bulk-clear') : null;
  if (b && b.focus) b.focus();                                          // the Select all button is gone: the focus stays in the bar
}
function bulkClear(key) {
  _bulkPut(key, new Set()); bulkSync(key);
  var boxes = typeof document !== 'undefined' && document.querySelectorAll ? document.querySelectorAll('input.bulk-all[data-k="' + key + '"]') : [], box = null;
  Array.prototype.forEach.call(boxes, function (b) { if (!box && b.getClientRects && b.getClientRects().length) box = b; });
  if (box && box.focus) box.focus();                                    // the Clear button is gone: the focus goes to the select-all box
}
/* I-B15: Shift-click on a tick box ticks (or unticks) every row between it and the last box clicked; Esc with the focus in the list clears the ticks */
var _bulkLast = Object.create(null);
function _bulkRange(e) {
  var t = e && e.target; if (!t || !t.classList || !t.classList.contains('bulk-ck') || t.classList.contains('bulk-all') || !t.dataset) return;
  var key = t.dataset.k, id = String(t.dataset.id), last = _bulkLast[key]; _bulkLast[key] = id;
  if (!(e.shiftKey || _bulkCellShift) || last === undefined || last === id || !_bulkCfg[key]) return;
  var boxes = Array.prototype.filter.call(document.querySelectorAll('input.bulk-ck[data-k="' + key + '"]'), function (b) { return !b.classList.contains('bulk-all') && b.getClientRects().length; });
  var i = -1, j = -1; boxes.forEach(function (b, n) { if (String(b.dataset.id) === id) i = n; if (String(b.dataset.id) === last) j = n; });
  if (i < 0 || j < 0) return;
  var s = _bulkGet(key), lo = Math.min(i, j), hi = Math.max(i, j);
  for (var n = lo; n <= hi; n++) { if (t.checked) s.add(String(boxes[n].dataset.id)); else s.delete(String(boxes[n].dataset.id)); }
  bulkSync(key);
}
function _bulkEsc(e) {
  if (!e || e.key !== 'Escape' || e.defaultPrevented) return;
  var mo = document.getElementById('mo'); if (mo && mo.classList && mo.classList.contains('on')) return;
  if (typeof askOpen === 'function' && askOpen()) return;
  var t = e.target, host = document.querySelector('[data-bulk-host]'); if (!t || !host || !t.closest) return;
  if (t.closest('input:not([type="checkbox"]), select, textarea')) return;                    // Esc in the search box or a field keeps its own meaning
  var key = host.getAttribute('data-bulk-host');
  if (!bulkCounts(key).sel || !(t.closest('.bulk-host') || t.closest('table') || t.closest('.bulk-bar'))) return;
  e.preventDefault(); bulkClear(key);
}
if (typeof document !== 'undefined' && document.addEventListener) { document.addEventListener('click', _bulkRange, true); document.addEventListener('keydown', _bulkEsc);          /* capture: the tick cell (bulkCellTap) stops the click before it bubbles up to the document */ }
/* leaving a page, switching the company, opening another page of a list: nothing stays ticked */
function bulkLeave(page) { Object.keys(_bulkCfg).forEach(function (k) { if (_bulkCfg[k].page === page) _bulkPut(k, new Set()); }); }
function bulkClearAll() { Object.keys(_bulkCfg).forEach(function (k) { _bulkPut(k, new Set()); }); }
function bulkPageGuard(key, token) { if (_bulkPageTok[key] !== undefined && _bulkPageTok[key] !== token) _bulkPut(key, new Set()); _bulkPageTok[key] = token; }

/* ── helpers of the actions ─────────────────────────────────────────── */
/* fn(rec) answers 'change', 'same' (already has the value) or a sentence (why this row is skipped) */
function _bulkPlan(recs, fn) {
  var p = { change: [], same: [], skip: [] };
  recs.forEach(function (r) { var x = fn(r); if (x === 'change') p.change.push(r); else if (x === 'same') p.same.push(r); else p.skip.push([r, String(x)]); });
  return p;
}
/* local mode: ONE commit for every row; when the browser refuses the save the fields of every row are put back */
function _bulkCommit(recs, fields, setFn, what, extra) {
  var snap = recs.map(function (r) { return [r, _saveFields(r, fields)]; });
  var ok = commit(function () { recs.forEach(setFn); if (extra && extra.mutate) extra.mutate(); }, function () { snap.forEach(function (x) { _restoreFields(x[0], x[1]); }); if (extra && extra.undo) extra.undo(); }, what);
  return ok ? { done: recs.length, failed: [] } : { ok: false };
}
/* server mode: one save after the other; fn(rec) returns a promise. A row that is refused is listed with the reason and the next one goes on;
   a lost connection or a ended session stops the run (the rest is "not tried") */
function _bulkSeq(recs, fn, whyFn) {
  var done = 0, failed = [], stop = false;
  return recs.reduce(function (chain, rec) {
    return chain.then(function () {
      if (stop) { failed.push([rec, 'not tried after the connection problem', 'skipped']); return null; }
      return Promise.resolve().then(function () { return fn(rec); }).then(function () { done++; }, function (e) {
        var kind = e && e.kind;
        if (kind === 'network' || kind === 'timeout' || kind === 'unauth' || kind === 'company' || kind === 'mustchange') stop = true;
        var why = whyFn ? whyFn(e) : (typeof Store !== 'undefined' && Store.messageFor ? Store.messageFor(e) : String(e && e.message || e));
        failed.push([rec, why, kind || '']);
      });
    });
  }, Promise.resolve()).then(function () { return { done: done, failed: failed }; });
}
/* a row the server refuses with 422 says one plain sentence (the server's "correct the highlighted fields" points at fields that are not on this screen) */
function _bulkWhy(e) {
  if (e && (e.status === 422 || e.kind === 'validation')) return 'The server did not accept this change (check the record).';
  return typeof Store !== 'undefined' && Store.messageFor ? Store.messageFor(e) : String(e && e.message || e);
}
function _bulkCanEdit() { return typeof _userCan !== 'function' || _userCan('edit_masters'); }
function _bulkNames(c, recs, max) {
  var m = max || 4, names = recs.slice(0, m).map(function (r) { return Safe.esc(c.name(r)); }).join(', ');
  return names + (recs.length > m ? ' and ' + (recs.length - m) + ' more' : '');
}
/* the preview under the field: what will happen, before anything is saved */
function _bulkPlanHtml(c, plan) {
  var h = '<p class="bulk-line"><b>' + Safe.num(plan.change.length, 0) + (plan.words ? ' ' + _bulkNoun(c, plan.change.length) + ' ' + plan.words.will : ' will change') + '</b>' + (plan.same.length ? ', ' + Safe.num(plan.same.length, 0) + ' already ' + (plan.same.length === 1 ? 'has' : 'have') + ' this value' : '') + '.</p>';
  var by = Object.create(null), order = [];
  plan.skip.forEach(function (s) { if (!by[s[1]]) { by[s[1]] = []; order.push(s[1]); } by[s[1]].push(s[0]); });
  order.forEach(function (why) { h += '<p class="bulk-line bulk-skip">' + Safe.num(by[why].length, 0) + ' skipped because ' + Safe.esc(why) + ': ' + _bulkNames(c, by[why], 4) + '.</p>'; });
  return h;
}

/* ── the window of an action ────────────────────────────────────────── */
function _bulkVal() { var el = typeof document !== 'undefined' ? document.getElementById('bk-val') : null; return el ? (_bulkCur && _bulkCur.act && _bulkCur.act.field && _bulkCur.act.field.type === 'text' ? String(el.value || '').trim() : String(el.value || '')) : ''; }
/* what each action is called in its window, and what its result says ("2 templates hidden"); an action may bring its own words */
var _BULK_VERB = { active: 'Hide or show', cat: 'Change category of', unit: 'Change unit of', note: 'Change note of', group: 'Change group of', status: 'Change status of', freq: 'Change Frequent price of' };
var _BULK_WORDS = {
  active: function (v) { return v === '0' ? { will: 'will be hidden', done: 'hidden' } : { will: 'will be shown', done: 'shown' }; },
  cat: function (v) { return { will: 'will move to ' + v, done: 'moved to ' + v }; },
  unit: function (v) { return { will: 'will change to ' + v, done: 'changed to ' + v }; },
  note: function () { return { will: 'will get the new note', done: 'got the new note' }; },
  group: function (v) { return { will: 'will move to group ' + v, done: 'moved to group ' + v }; },
  freq: function (v) { return v === '1' ? { will: 'will be marked as Frequent price', done: 'marked as Frequent price' } : { will: 'will stop being a Frequent price', done: 'no longer a Frequent price' }; }
};
function _bulkWords(a, v) { return a.words ? a.words(v) : (_BULK_WORDS[a.id] ? _BULK_WORDS[a.id](v) : null); }
function bulkKey(e) { if (e && e.key === 'Enter') { e.preventDefault(); var ok = document.getElementById('mo-ok'); if (ok && !ok.disabled) bulkOk(); } }          /* Enter in the field saves, like the Save button */
function bulkAct(key, id) {
  var c = _bulkCfg[key]; if (!c) return;
  if (_bulkBusy) { toast('A bulk change is still saving. Wait until it has finished.', 'info'); return; }
  var a = bulkActions(key).filter(function (x) { return x.id === id; })[0]; if (!a) return;        // the role is checked again here
  var recs = bulkSelected(key);
  if (!recs.length) { toast('Tick at least one row that the filters show.', 'warning'); return; }
  if (a.direct) { a.direct(recs); return; }
  var n = bulkCounts(key), noun = _bulkNoun(c, recs.length);
  _bulkCur = { key: key, cfg: c, act: a, recs: recs };
  openDlg((_BULK_VERB[a.id] || 'Change') + ' ' + recs.length + ' ' + noun,
    '<div class="bulk-dlg"><p class="bulk-line">' + Safe.esc(recs.length + ' ' + noun + ' selected' + (n.hidden ? '. ' + n.hidden + ' hidden by the filters ' + (n.hidden === 1 ? 'is' : 'are') + ' not changed' : '')) + '.</p>' +
    '<label class="form-label" for="bk-val">' + Safe.esc(a.field.label) + '</label>' +
    (a.field.type === 'text'
      ? '<input id="bk-val" type="text" class="bulk-sel-fld" maxlength="' + Safe.num(a.field.max || 300, 0) + '" placeholder="' + Safe.attr(a.field.placeholder || '') + '" autocomplete="off" oninput="bulkPreview()" onkeydown="bulkKey(event)">'
      : '<select id="bk-val" class="bulk-sel-fld" onchange="bulkPreview()" onkeydown="bulkKey(event)"><option value="">' + Safe.esc(a.field.placeholder || 'Choose...') + '</option>' +
        a.field.options().map(function (o) { return '<option value="' + Safe.attr(o[0]) + '">' + Safe.esc(o[1]) + '</option>'; }).join('') + '</select>') +
    '<div id="bk-prev" class="bulk-prev" role="status" aria-live="polite"></div></div>', bulkOk, { width: '520px', tall: false, ok: 'Save' });
  bulkPreview();
}
function bulkPreview() {
  var s = _bulkCur, prev = document.getElementById('bk-prev'), ok = document.getElementById('mo-ok'); if (!s || !prev) return;
  var v = _bulkVal();
  if (!v) { prev.textContent = _bulkCur.act.field.type === 'text' ? 'Type the text to see what will change.' : 'Choose a value to see what will change.'; if (ok) ok.disabled = true; return; }
  var plan = s.act.plan(s.recs, v); plan.words = _bulkWords(s.act, v);
  var note = '';
  if (s.act.id === 'unit' && plan.change.length) {                      /* prices are per unit: a priced product that changes unit keeps its numbers */
    var pids = Object.create(null); Object.keys(DB.prices || {}).forEach(function (k) { pids[k.slice(k.indexOf('_') + 1)] = 1; });
    if (plan.change.some(function (p) { return pids[p.id]; })) note = '<p class="bulk-line bulk-note">Prices are per unit; check them after the change.</p>';
  }
  prev.innerHTML = Safe.raw(_bulkPlanHtml(s.cfg, plan) + note);
  if (ok) ok.disabled = !plan.change.length;
}
function bulkOk() {
  var s = _bulkCur; if (!s || _bulkBusy) return;
  var v = _bulkVal();
  if (!v) { toast(s.act.field && s.act.field.type === 'text' ? 'Type the text first.' : 'Choose a value first.', 'warning'); return; }
  var plan = s.act.plan(bulkSelected(s.key), v); plan.words = _bulkWords(s.act, v);
  if (!plan.change.length) { toast('Nothing to change.', 'info'); return; }
  var ask = s.act.confirm ? s.act.confirm(v, plan) : null;
  closeMo();
  if (ask) askConfirm(ask.msg, { title: ask.title, okLabel: ask.ok, danger: !!ask.danger }, function () { _bulkRun(s, v, plan); });
  else _bulkRun(s, v, plan);
}
var _bulkSavingMsg = '';
/* "void" / "it is void" -> void; several reasons are joined */
function _bulkSkipWhy(skip) { var w = []; skip.forEach(function (s) { var t = String(s[1]).replace(/^it is /, ''); if (w.indexOf(t) < 0) w.push(t); }); return w.join(', '); }
/* after a bulk change the page is drawn again: keyboard focus goes to the bar (rows still ticked) or the list, not to the top of the page */
function _bulkFocusBack(key) {
  setTimeout(function () {
    try {
      var el = document.querySelector('.bulk-bar .bulk-acts button') || document.querySelector('input.bulk-ck[data-k="' + key + '"]:not(.bulk-all)');
      if (el && el.focus) el.focus({ preventScroll: true });
    } catch (e) { /* no DOM */ }
  }, 60);
}
function _bulkUnsave() {                                                /* the "Saving N ..." toast is replaced by the result, not left beside it */
  var m = _bulkSavingMsg; _bulkSavingMsg = '';
  try {
    var box = document.getElementById('toast-container'); if (!m || !box) return;
    Array.prototype.slice.call(box.children).forEach(function (o) { var c = o.querySelector && o.querySelector('.o_notification_content'); if (c && c.textContent === m && o.parentNode) o.parentNode.removeChild(o); });
  } catch (e) { /* the toast is a convenience */ }
}
function _bulkRun(s, v, plan) {
  var r;
  try { r = s.act.apply(plan, v); }
  catch (e) { console.error('bulk change failed:', e); toast('Not changed: the change could not be applied. Reload the page and try again.', 7000, 'error'); return; }
  if (r && typeof r.then === 'function') {
    _bulkBusy = true; _bulkSavingMsg = 'Saving ' + plan.change.length + ' ' + _bulkNoun(s.cfg, plan.change.length) + '...'; toast(_bulkSavingMsg, 'info');
    r.then(function (x) { _bulkBusy = false; _bulkUnsave(); _bulkDone(s, plan, x); }, function (e) {
      _bulkBusy = false; _bulkUnsave(); toast('Not finished: ' + (typeof Store !== 'undefined' && Store.messageFor ? Store.messageFor(e) : 'the server did not answer') + ' Check the list, then try again.', 8000, 'error');
      if (s.cfg.repaint) s.cfg.repaint();
    });
  } else _bulkDone(s, plan, r);
}
function _bulkDone(s, plan, r) {
  r = r || {}; var c = s.cfg;
  if (r.ok === false) return;                                            // local mode: the browser refused the save, commit() put everything back and said so; the rows stay ticked
  var failed = r.failed || [], done = r.done != null ? r.done : plan.change.length - failed.length;
  var keep = new Set(); failed.forEach(function (f) { keep.add(_bulkId(c, f[0])); }); _bulkPut(s.key, keep);          // a failed row stays ticked: fix the cause, then run the action again
  if (failed.length) {
    var why = []; failed.forEach(function (f) { if (why.indexOf(f[1]) < 0) why.push(f[1]); });
    toast(done + ' changed, ' + failed.length + ' failed: ' + why.slice(0, 2).join(' / '), 9000, 'warning');
  } else {
    var msg = done + ' ' + _bulkNoun(c, done) + ' ' + (plan.words ? plan.words.done : 'changed') + (s.key === 'pl' && s.act.id === 'active' && plan.words && plan.words.done === 'hidden' ? ' (still listed here, tagged Inactive)' : '') + (plan.skip.length ? ', ' + plan.skip.length + ' skipped (' + _bulkSkipWhy(plan.skip) + ')' : '') + (plan.same.length ? '. ' + plan.same.length + ' already had it' : '') + (s.key === 'cust' && s.act.id === 'active' && plan.words && plan.words.done === 'archived' ? '. Tick Include archived in the filter to see ' + (done === 1 ? 'it' : 'them') + '.' : '');
    var back = s.act.undo ? s.act.undo(plan, failed) : null;                /* one step back for the whole change (quote status) */
    if (back && typeof toastEMS === 'function') toastEMS(msg, 'success', 8000, [{ label: 'Undo', fn: back }]); else toast(msg, 'success');
  }
  var stale = failed.some(function (f) { return f[2] === 'stale' || f[2] === 'conflict'; });
  if (stale && c.reload) c.reload(); else if (c.repaint) c.repaint();
  _bulkFocusBack(s.key);
  if (failed.length && typeof _infoDialog === 'function') {
    _infoDialog(failed.length + ' of ' + plan.change.length + ' ' + _bulkNoun(c, plan.change.length) + ' not changed',
      '<p>' + Safe.esc(done + ' changed. These stay ticked, so you can run the action again once the cause is fixed.') + '</p><ul class="bulk-fails">' +
      failed.slice(0, 12).map(function (f) { return '<li>' + Safe.esc(c.name(f[0])) + ': ' + Safe.esc(f[1]) + '</li>'; }).join('') + (failed.length > 12 ? '<li>and ' + (failed.length - 12) + ' more</li>' : '') + '</ul>');
  }
}

/* ── the fields ─────────────────────────────────────────────────────── */
function _bulkShowHide() { return { label: 'Visibility', placeholder: 'Choose Show or Hide...', options: function () { return [['1', 'Show (active)'], ['0', 'Hide (inactive)']]; } }; }
function _bulkHideAsk(noun, n, text) {
  return { title: 'Hide ' + noun, ok: 'Hide ' + n + ' ' + (n === 1 ? noun.replace(/s$/, '') : noun), danger: true, msg: 'Hide ' + n + ' ' + (n === 1 ? noun.replace(/s$/, '') : noun) + '? ' + text + ' Nothing is deleted: you can show ' + (n === 1 ? 'it' : 'them') + ' again at any time.' };
}
function _bulkCatField() {
  return { label: 'Category', placeholder: 'Choose a category...', options: function () { return _catsAll().filter(function (x) { return x !== SU.UNCAT; }).map(function (x) { return [x, x]; }); } };
}

/* products: Product Manager and Master Table share these three */
function _bulkProdFreq() {
  return { id: 'freq', label: 'Frequent price', can: function () { return _bulkCanEdit() && typeof _plCanPrm === 'function' && _plCanPrm(); },
    field: { label: 'Frequent price', placeholder: 'Choose...', options: function () { return [['1', 'Mark as Frequent price'], ['0', 'Not a Frequent price']]; } },
    plan: function (recs, v) {
      return _bulkPlan(recs, function (p) {
        if (_srv() && p.price_volatile === undefined) return 'your role cannot see Frequent prices';
        return !!p.price_volatile === (v === '1') ? 'same' : 'change';
      });
    },
    apply: function (plan, v) {                                          // the per-brand list (p.vbrands) is not touched; marking opens no brand window
      var want = v === '1';
      if (_srv()) return _bulkSeq(plan.change, function (p) {
        return Store.guard('price-volatile-' + p.id, function () { return Store.save('products', { id: p.id, _v: p._v, price_volatile: want }, { quiet: true }).then(function (row) { MastersSrv.map.productFrom(row, p); }); });
      });
      return _bulkCommit(plan.change, ['price_volatile'], function (p) { p.price_volatile = want; }, 'the Frequent price change');
    } };
}
function _bulkProdCat() {
  return { id: 'cat', label: 'Change category', can: _bulkCanEdit, field: _bulkCatField(),
    plan: function (recs, v) { return _bulkPlan(recs, function (p) { return String(p.cat || '') === v ? 'same' : 'change'; }); },
    apply: function (plan, v) {
      if (_srv()) return _bulkSeq(plan.change, function (p) { return MastersSrv.prodEditQuiet(p.id, 'cat', v); });
      return _bulkCommit(plan.change, ['cat'], function (p) { p.cat = v; }, 'the category change');
    } };
}
function _bulkProdActive() {
  return { id: 'active', label: 'Hide / Show', can: _bulkCanEdit, field: _bulkShowHide(),
    plan: function (recs, v) { return _bulkPlan(recs, function (p) { return (p.on !== 0) === (v === '1') ? 'same' : 'change'; }); },
    confirm: function (v, plan) { return v === '0' ? _bulkHideAsk('products', plan.change.length, 'They no longer appear in the dropdowns; their prices and the saved quotes stay.') : null; },
    apply: function (plan, v) {
      var want = v === '1' ? 1 : 0;
      if (_srv()) return _bulkSeq(plan.change, function (p) { return MastersSrv.prodEditQuiet(p.id, 'on', want); });
      return _bulkCommit(plan.change, ['on'], function (p) { p.on = want; }, 'the Hide / Show change');
    } };
}

function _bulkProdUnit() {
  return { id: 'unit', label: 'Change unit', can: _bulkCanEdit,
    field: { label: 'Unit', placeholder: 'Choose a unit...', options: function () { return (DB.units || []).map(function (x) { return [x, x]; }); } },
    plan: function (recs, v) { return _bulkPlan(recs, function (p) { return String(p.unit || '') === v ? 'same' : 'change'; }); },
    apply: function (plan, v) {
      if (_srv()) return _bulkSeq(plan.change, function (p) { return MastersSrv.prodEditQuiet(p.id, 'unit', v); });
      return _bulkCommit(plan.change, ['unit'], function (p) { p.unit = v; }, 'the unit change');
    } };
}

/* ── the lists ──────────────────────────────────────────────────────── */
/* Product Manager: the selection set is _plSel (js/pricelist.js); Set price, Clear prices and Export selection are the functions that were always there */
bulkRegister('pl', {
  page: 'pricelist', noun: ['product', 'products'], rowCls: 'hl',
  getSel: function () { return _plSel; }, setSel: function (s) { _plSel = s; },
  id: function (p) { return p.id; }, name: function (p) { return p.n; },
  recs: function () { return visibleProducts(); },
  rows: function () { var l = visibleProducts(); return l.length > _plLimit ? l.slice(0, _plLimit) : l; },
  repaint: function () { if (typeof plRefresh === 'function') plRefresh(); },
  actions: function () {
    return [
      { id: 'price', label: 'Set price', can: _bulkCanEdit, direct: function () { plBulkSetPrice(); } },
      { id: 'clear', label: 'Clear prices', can: _bulkCanEdit, direct: function () { plBulkClearPrices(); } },
      _bulkProdFreq(), _bulkProdCat(), _bulkProdUnit(), _bulkProdActive(),
      { id: 'export', label: 'Export selection', can: _bulkCanEdit, direct: function () { plBulkExport(); } }
    ];
  }
});

/* Quotes: the status change uses the same refusal rule and the same local change as the status list of one row (app.js _qStRefuse / _qStApply) */
bulkRegister('quotes', {
  page: 'quotes', noun: ['quote', 'quotes'],
  id: function (q) { return q.id; }, name: function (q) { return q.qno; },
  recs: function () { return _qList(); },
  rows: function () { return _qList().slice(qPage * _Q_PSZ, (qPage + 1) * _Q_PSZ); },
  repaint: function () { go('quotes'); },
  reload: function () { if (typeof SrvSales !== 'undefined' && SrvSales.loadQuotes) SrvSales.loadQuotes().then(function () { go('quotes'); }, function () { go('quotes'); }); else go('quotes'); },
  actions: function () {
    return [
      { id: 'status', label: 'Change status', can: _canSalesAdmin,
        field: { label: 'Status', placeholder: 'Choose a status...', options: function () { return EDITABLE_STATUSES.map(function (s) { return [s, stLabel(s)]; }); } },
        words: function (v) { var l = stLabel(SalesUtils.normStatus(v)); return { will: 'will be marked ' + l, done: 'marked ' + l }; },
        plan: function (recs, v) {
          var st = SalesUtils.normStatus(v);
          return _bulkPlan(recs, function (q) { var why = _qStRefuse(q, st); return why ? why : (q.status === st ? 'same' : 'change'); });
        },
        undo: function (plan, failed) {                                   /* every quote goes back to the status it had, in one step */
          var u = plan.undoInfo, bad = Object.create(null); failed.forEach(function (f) { bad[f[0].id] = 1; });
          var recs = plan.change.filter(function (q) { return !bad[q.id]; });
          if (!u || !recs.length) return null;
          return function () {
            var say = function () { toast('Status change undone for ' + _nn(recs.length, 'quote') + '.'); };
            if (_serverMode()) { _bulkSeq(recs, function (q) { return SrvSales.statusCall(q.id, u.old[q.id]); }).then(function () { _updateCounts(); if (SrvSales.touch) SrvSales.touch(); say(); go('quotes'); }); return; }
            var now = (DB.activity || []).slice();
            var r = _bulkCommit(recs, _Q_ST_FIELDS, function (q) { _restoreFields(q, u.snap[q.id]); }, 'the undo', { mutate: function () { DB.activity = u.act; }, undo: function () { DB.activity = now; } });
            if (r.ok !== false) { _updateCounts(); say(); go('quotes'); }
          };
        },
        confirm: function (v, plan) {
          return SalesUtils.normStatus(v) === 'lost' ? { title: 'Mark as lost', ok: 'Mark ' + plan.change.length + ' as lost', danger: true, msg: 'Mark ' + plan.change.length + ' quote' + (plan.change.length === 1 ? '' : 's') + ' as lost? A lost quote is closed. You can change the status back later. No reason is saved with a bulk change: add one on a single quote if you need it.' } : null;
        },
        apply: function (plan, v) {
          var st = SalesUtils.normStatus(v);
          var oldSt = Object.create(null), snap = Object.create(null); plan.change.forEach(function (q) { oldSt[q.id] = q.status; snap[q.id] = _saveFields(q, _Q_ST_FIELDS); });
          if (_serverMode()) { plan.undoInfo = { old: oldSt }; return _bulkSeq(plan.change, function (q) { return SrvSales.statusCall(q.id, st); }, _bulkWhy).then(function (r) { _updateCounts(); if (SrvSales.touch) SrvSales.touch(); return r; }); }
          var act = (DB.activity || []).slice(); plan.undoInfo = { snap: snap, act: act };
          var r = _bulkCommit(plan.change, _Q_ST_FIELDS, function (q) { _qStApply(q, st); }, 'the status change', { undo: function () { DB.activity = act; } });
          if (r.ok !== false) _updateCounts();
          return r;
        } },
      { id: 'export', label: 'Export selection', direct: function (recs) { exportQuotesCSV(recs); } }
    ];
  }
});

/* Customers: Archive / Restore is the archive flag of the single archive / restore */
bulkRegister('cust', {
  page: 'customers', noun: ['customer', 'customers'],
  id: function (c) { return c.id; }, name: function (c) { return c.name; },
  recs: function () { return _custList(); },
  repaint: function () { go('customers'); },
  reload: function () { if (typeof custReload === 'function') custReload(); else go('customers'); },
  actions: function () {
    return [
      { id: 'active', label: 'Archive / Restore', can: _bulkCanEdit,
        field: { label: 'Archive status', placeholder: 'Choose Archive or Restore...', options: function () { return [['0', 'Archive'], ['1', 'Restore']]; } },
        words: function (v) { return v === '0' ? { will: 'will be archived', done: 'archived' } : { will: 'will be restored', done: 'restored' }; },
        plan: function (recs, v) { return _bulkPlan(recs, function (c) { return !c.archived === (v === '1') ? 'same' : 'change'; }); },
        confirm: function (v, plan) { var n = plan.change.length, w = n === 1 ? 'customer' : 'customers'; return v === '0' ? { title: 'Archive customers', ok: 'Archive ' + n + ' ' + w, danger: true, msg: 'Archive ' + n + ' ' + w + '? They leave the list and the customer pickers; their quotes stay linked. Nothing is deleted: you can restore ' + (n === 1 ? 'it' : 'them') + ' at any time (tick Include archived in the filter).' } : null; },
        apply: function (plan, v) {
          var show = v === '1';
          if (typeof _srvCust === 'function' && _srvCust()) return _bulkSeq(plan.change, function (c) { return Store.guard('cust-arch-' + c.id, function () { return SrvCustomers.setActive(c.id, show); }); }, function (e) { return SrvCustomers.explain(e).text; });
          return _bulkCommit(plan.change, ['archived'], function (c) { c.archived = !show; }, 'the Archive / Restore change');
        } },
      { id: 'export', label: 'Export selection', can: _bulkCanEdit, direct: function (recs) { _custExportRun(recs); } }
    ];
  }
});

/* Master Table: brands and products (the tabs of the Masters page) */
bulkRegister('mbrands', {
  page: 'masters', noun: ['brand', 'brands'],
  id: function (b) { return b.id; }, name: function (b) { return b.n; },
  recs: function () { return _brandFiltered(); },
  repaint: function () { go('masters'); },
  reload: function () { if (typeof MastersSrv !== 'undefined' && MastersSrv.reload) MastersSrv.reload(); else go('masters'); },
  actions: function () {
    return [
      { id: 'active', label: 'Hide / Show', can: _bulkCanEdit, field: _bulkShowHide(),
        plan: function (recs, v) { return _bulkPlan(recs, function (b) { return !!b.on === (v === '1') ? 'same' : 'change'; }); },
        confirm: function (v, plan) { return v === '0' ? _bulkHideAsk('brands', plan.change.length, 'They no longer appear in the dropdowns; their prices and the saved quotes stay.') : null; },
        apply: function (plan, v) {
          var want = v === '1' ? 1 : 0;
          if (_srv()) return _bulkSeq(plan.change, function (b) { return MastersSrv.brandEditQuiet(b.id, 'on', want); });
          return _bulkCommit(plan.change, ['on'], function (b) { b.on = want; }, 'the Hide / Show change');
        } },
      { id: 'cat', label: 'Change category', can: _bulkCanEdit,
        field: { label: 'Category', placeholder: 'Choose a category...', options: function () { return SU.BRAND_CATS.map(function (x) { return [x, x]; }); } },
        plan: function (recs, v) { return _bulkPlan(recs, function (b) { return String(b.cat || '') === v ? 'same' : 'change'; }); },
        apply: function (plan, v) {
          if (_srv()) return _bulkSeq(plan.change, function (b) { return MastersSrv.brandEditQuiet(b.id, 'cat', v); });
          return _bulkCommit(plan.change, ['cat'], function (b) { b.cat = v; }, 'the category change');
        } },
      { id: 'note', label: 'Change note', can: _bulkCanEdit,
        field: { label: 'Note / Description (one text for every selected brand)', type: 'text', max: 300, placeholder: 'Type the note...' },
        plan: function (recs, v) { return _bulkPlan(recs, function (b) { return String(b.note || '') === v ? 'same' : 'change'; }); },
        apply: function (plan, v) {
          if (_srv()) return _bulkSeq(plan.change, function (b) { return MastersSrv.brandEditQuiet(b.id, 'note', v); });
          return _bulkCommit(plan.change, ['note'], function (b) { b.note = v; }, 'the note change');
        } },
      { id: 'export', label: 'Export selection', can: _bulkCanEdit, direct: function (recs) { exportMastersCSV('brands', recs); } }
    ];
  }
});
bulkRegister('mprods', {
  page: 'masters', noun: ['product', 'products'],
  id: function (p) { return p.id; }, name: function (p) { return p.n; },
  recs: function () { return _prodFiltered(); },
  rows: function () { var l = _prodFiltered(); return l.length > prodLimit ? l.slice(0, prodLimit) : l; },
  repaint: function () { go('masters'); },
  reload: function () { if (typeof MastersSrv !== 'undefined' && MastersSrv.reload) MastersSrv.reload(); else go('masters'); },
  actions: function () { return [_bulkProdActive(), _bulkProdCat(), _bulkProdUnit(), { id: 'export', label: 'Export selection', can: _bulkCanEdit, direct: function (recs) { exportMastersCSV('products', recs); } }]; }
});

/* BOM Manager (the Master Table menu entry of the same name): Hide / Show is the template's active flag (_active, the server's is_active),
   Change group is the group of the single edit. A template has no margin of its own (the margin lives on the quote's BOM and on each line),
   no export and no company-wide delete here: those are not bulk actions. */
bulkRegister('boms', {
  page: 'masters', noun: ['BOM', 'BOMs'],
  id: function (t) { return t.id; }, name: function (t) { return t.n; },
  recs: function () { return _bomFiltered(); },
  repaint: function () { go('masters'); },
  reload: function () { if (typeof MastersSrv !== 'undefined' && MastersSrv.reload) MastersSrv.reload(); else go('masters'); },
  actions: function () {
    return [
      { id: 'active', label: 'Hide / Show', can: _bulkCanEdit, field: _bulkShowHide(),
        plan: function (recs, v) { return _bulkPlan(recs, function (t) { return (t._active !== false) === (v === '1') ? 'same' : 'change'; }); },
        confirm: function (v, plan) { return v === '0' ? _bulkHideAsk('BOMs', plan.change.length, 'They no longer appear when you start a quote from a BOM; they stay in this list and in the saved quotes.') : null; },
        apply: function (plan, v) {
          var want = v === '1';
          if (_srv()) return _bulkSeq(plan.change, function (t) { return MastersSrv.templateEditQuiet(t.id, { _active: want }); });
          return _bulkCommit(plan.change, ['_active'], function (t) { t._active = want; }, 'the Hide / Show change');
        } },
      { id: 'image', label: 'Cover image', can: function () { return _bulkCanEdit() && typeof _bomImagesOn === 'function' && _bomImagesOn(); },
        direct: function (recs) { bomBulkImage(recs); } },
      { id: 'group', label: 'Change group', can: _bulkCanEdit,
        field: { label: 'Group', placeholder: 'Choose a group...', options: function () { return (DB.bomGroups || []).map(function (x) { return [x, x]; }); } },
        plan: function (recs, v) { return _bulkPlan(recs, function (t) { return String(t.cat || '') === v ? 'same' : 'change'; }); },
        apply: function (plan, v) {
          if (_srv()) return _bulkSeq(plan.change, function (t) { return MastersSrv.templateEditQuiet(t.id, { cat: v }); });
          return _bulkCommit(plan.change, ['cat'], function (t) { t.cat = v; }, 'the group change');
        } }
    ];
  }
});
