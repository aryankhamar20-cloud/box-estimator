/* spec-master.js - BOM Manager > "BOM Master" popup (docs/SPEC_MASTER_CONTRACT.md): the admin creates and manages the technical fields of a BOM.
   The list is DB.specFields (kept in this browser) or the server's (js/srv-masters.js); an empty list means BomAttrs.DEFAULTS.
   Nothing is deleted: a field that is not wanted is hidden (active false) and the values on the BOMs are kept. */
var SPEC_TYPES = [['number', 'Number'], ['choice', 'Choice'], ['multi', 'Multiple choice'], ['tick', 'Tick box'], ['text', 'Text']];
var SPEC_SECTIONS = ['General', 'Input', 'Input protection', 'Output', 'Output protection', 'Earthing and wiring', 'Metering and monitoring', 'Enclosure', 'Quality and compliance'];
var SPEC_KINDS = [['all', 'All boxes'], ['dc', 'DC boxes'], ['ac', 'AC boxes']];
var SPEC_MAX = 100;
var specSearch = '', specBox = 'all';
var _specPop = null;      /* what the popup shows: null (not open) | 'list' | 'form' */

/* the fields a company starts with. BomAttrs.DEFAULTS is the list; the older FIELDS table is read only while that is not there */
function _specDefaults() {
  if (typeof BomAttrs === 'undefined') return [];
  if (Array.isArray(BomAttrs.DEFAULTS)) return BomAttrs.DEFAULTS;
  return (BomAttrs.FIELDS || []).map(function (f) {
    return { key: f.key, label: f.label, type: f.values ? 'choice' : 'number', unit: String(f.unit || '').trim(), options: (f.values || []).slice(), applies: [f.g], section: 'General', when: null, important: false, filter: false, print: true, active: true };
  });
}
function _specStored() { return Array.isArray(DB.specFields) && DB.specFields.length ? DB.specFields : null; }
function _specOwn() { var s = _specStored(); return s && typeof BomAttrs !== 'undefined' && BomAttrs.upgrade ? BomAttrs.upgrade(s) : s; }
function specList() { return _specOwn() || _specDefaults(); }
/* every screen reads the fields through BomAttrs: called after each load, company switch and save */
function specApply() {
  if (typeof BomAttrs !== 'undefined' && typeof BomAttrs.setDefs === 'function') BomAttrs.setDefs(_specOwn());
  if (_specPop === 'list' && typeof document !== 'undefined') _specPaint();      /* reloaded while the popup is open */
}
/* '' or the sentence that says why the server cannot keep changes */
function _specLocked() {
  if (!(typeof _srv === 'function' && _srv())) return '';
  var s = MastersSrv.specState();
  return s === 'ok' ? '' : s === 'setup' ? 'Specifications cannot be changed yet: the database update for them has not been applied.' : 'Specifications could not be loaded, so they cannot be changed. Reload the page.';
}
function _specCanEdit() { return (typeof _userCan !== 'function' || (_userCan('edit_masters') && _userCan('master.edit'))) && !_specLocked(); }
function _specFind(list, key) { for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i]; return null; }
function _specCopy(list) { return JSON.parse(JSON.stringify(list)); }
function _specTypeName(t) { for (var i = 0; i < SPEC_TYPES.length; i++) if (SPEC_TYPES[i][0] === t) return SPEC_TYPES[i][1]; return t; }
function _specKindName(t) { for (var i = 0; i < SPEC_KINDS.length; i++) if (SPEC_KINDS[i][0] === t) return SPEC_KINDS[i][1]; return t; }
function _specBoxes(f) { return (f.applies || []).map(_specKindName).join(', '); }
function _specWhenText(f, list) {
  if (!f.when) return '';
  var r = _specFind(list, f.when.key);
  return (r ? r.label : f.when.key) + ' = ' + (f.when.in || []).map(function (v) { return r && r.type === 'tick' && v === 'yes' ? 'Yes' : v; }).join(' or ');
}

/* ── the popup: the list ───────────────────────────────────────── */
function specButtonHtml() { return '<button type="button" id="bom-master-btn" class="btn btn-secondary btn-sm" onclick="openBomMaster()" aria-haspopup="dialog">BOM Master</button>'; }
function _specKindOf(group) { return typeof BomAttrs !== 'undefined' && BomAttrs.kind ? BomAttrs.kind(group) : ''; }
/* does the field appear on boxes of this choice: 'all' lists every field */
function _specInBox(f, box) {
  var a = f.applies || [];
  if (box === 'all' || a.indexOf('all') >= 0 || a.indexOf(box) >= 0) return true;
  if (box === 'dc' || box === 'ac') return a.some(function (g) { return g !== 'dc' && g !== 'ac' && _specKindOf(g) === box; });
  return a.indexOf(_specKindOf(box)) >= 0;
}
function _specSection(f) { return SPEC_SECTIONS.indexOf(f.section) >= 0 ? f.section : 'General'; }
function _specTypeText(f) {
  var parts = [_specTypeName(f.type)];
  if (f.unit) parts.push(f.unit);
  if (f.type !== 'tick' && (f.options || []).length) parts.push(f.options.join(', '));
  return parts.join(' · ');
}
/* what the Type column shows: a long run of numbers as "1 to 48" (the search still reads every option) */
function _specTypeShort(f) {
  var o = f.options || [];
  if (o.length < 6 || !o.every(function (v, i) { return /^\d+$/.test(v) && Number(v) === Number(o[0]) + i; })) return _specTypeText(f);
  return _specTypeText({ type: f.type, unit: f.unit, options: [o[0] + ' to ' + o[o.length - 1]] });
}
/* hidden fields are out of the list; the "Hidden" button lists them alone, so one can be shown again */
var specHidden = false;
function _specOn(f) { return (f.active !== false) !== specHidden; }
function specToggleHidden() { specHidden = !specHidden; _specPaint(); }
/* the fields the popup shows now: box type and search, in the order they are kept */
function _specVisible(list) {
  var q = String(specSearch).trim().toLowerCase();
  return list.filter(function (f) {
    return _specOn(f) && _specInBox(f, specBox) && (!q || [f.label, _specTypeText(f), _specBoxes(f), _specSection(f), _specWhenText(f, list)].join(' ').toLowerCase().indexOf(q) >= 0);
  });
}
function _specChipsHtml() {
  var list = specList(), boxes = SPEC_KINDS.slice(), seen = { all: 1, dc: 1, ac: 1 };
  var gone = list.filter(function (f) { return f.active === false; }).length;
  if (!gone) specHidden = false;
  list.forEach(function (f) { (f.applies || []).forEach(function (g) { if (!Object.prototype.hasOwnProperty.call(seen, g)) { seen[g] = 1; boxes.push([g, g]); } }); });
  return boxes.map(function (b) {
    return '<button type="button" class="btn btn-secondary sm-chip" data-b="' + Safe.attr(b[0]) + '" aria-pressed="' + (specBox === b[0]) + '" onclick="specPick(this.dataset.b)">' + Safe.esc(b[1]) +
      ' <span class="sm-n">' + Safe.num(list.filter(function (f) { return _specOn(f) && _specInBox(f, b[0]); }).length) + '</span></button>';
  }).join('') + (gone ? '<button type="button" class="btn btn-secondary sm-chip" data-b="hidden-fields" aria-pressed="' + specHidden + '" onclick="specToggleHidden()">Hidden <span class="sm-n">' + Safe.num(gone) + '</span></button>' : '');
}
function _specRowsHtml() {
  var list = specList(), shown = _specVisible(list), can = _specCanEdit(), q = String(specSearch).trim();
  function btn(f, act, label, off, say) {
    return '<button type="button" class="btn btn-secondary btn-sm" data-k="' + Safe.attr(f.key) + '" data-a="' + act + '" onclick="specAct(this.dataset.a,this.dataset.k)" aria-label="' + Safe.attr(say + ' ' + f.label) + '"' + (off ? ' disabled' : '') + '>' + label + '</button>';
  }
  function tick(f, flag, name) {
    return '<td class="sm-tk"><label><input type="checkbox" class="form-check-input" data-k="' + Safe.attr(f.key) + '" data-a="' + flag + '" onchange="specAct(this.dataset.a,this.dataset.k)" aria-label="' + Safe.attr(name + ': ' + f.label) + '"' + (f[flag] ? ' checked' : '') + (can ? '' : ' disabled') + '></label></td>';
  }
  var html = SPEC_SECTIONS.map(function (sec) {
    var rows = shown.filter(function (f) { return _specSection(f) === sec; });
    if (!rows.length) return '';
    return '<tr class="sm-sec"><th colspan="7" scope="colgroup">' + Safe.esc(sec) + '</th></tr>' + rows.map(function (f, i) {
      var when = _specWhenText(f, list), type = _specTypeShort(f), on = f.active !== false;
      var tag = specBox === 'all' && (f.applies || []).indexOf('all') < 0 ? '<span class="sm-tag">' + Safe.esc((f.applies || []).map(function (a) { return a === 'dc' ? 'DC' : a === 'ac' ? 'AC' : a; }).join(', ')) + '</span>' : '';
      return '<tr class="sm-row' + (on ? '' : ' sm-off') + '" data-key="' + Safe.attr(f.key) + '">' +
        '<td class="sm-nm"><span class="fw6">' + Safe.esc(f.label) + '</span>' + tag + (on ? '' : '<span class="badge badge-secondary">Hidden</span>') + '</td>' +
        '<td class="sm-wr">' + Safe.esc(type) + '</td>' +
        '<td class="sm-wr">' + Safe.esc(when) + '</td>' +
        tick(f, 'important', 'Important') + tick(f, 'filter', 'Filter') + tick(f, 'print', 'Print') +
        '<td class="sm-ac">' + (can ? btn(f, 'up', '↑', !!q || i === 0, 'Move up') + btn(f, 'down', '↓', !!q || i === rows.length - 1, 'Move down') +
          btn(f, 'edit', 'Edit', false, 'Edit') + btn(f, 'show', on ? 'Hide' : 'Show', false, on ? 'Hide' : 'Show') : '') + '</td></tr>';
    }).join('');
  }).join('');
  return html || '<tr><td colspan="7" class="sm-none">No matching fields</td></tr>';
}
function _specCountText() { var list = specList(); return _specVisible(list).length + ' of ' + list.filter(_specOn).length + ' fields'; }
function _specListHtml() {
  var lock = _specLocked();
  return '<div class="sm-bar" data-nodirty><div class="sm-chips" id="sm-chips" role="group" aria-label="Box type">' + _specChipsHtml() + '</div>' +
    '<span class="sm-count" id="sm-count" role="status">' + Safe.esc(_specCountText()) + '</span>' +
    '<input id="sf-search" type="search" class="sm-search" aria-label="Search fields" placeholder="Search fields…" value="' + Safe.esc(specSearch) + '" oninput="specFilter(this.value)" autocomplete="off"></div>' +
    (lock ? '<div class="alert alert-info" role="status">' + Safe.esc(lock) + '</div>' : '') +
    '<div class="sm-scroll"><table class="sm-table"><colgroup><col class="sm-c1"><col><col class="sm-c3"><col class="sm-ct"><col class="sm-ct"><col class="sm-ct"><col class="sm-ca"></colgroup><thead><tr>' +
    '<th scope="col">Name</th><th scope="col">Type</th><th scope="col">Shows when</th><th scope="col" class="sm-tk">Important</th><th scope="col" class="sm-tk">Filter</th><th scope="col" class="sm-tk">Print</th><th scope="col"><span class="sr-only">Actions</span></th>' +
    '</tr></thead><tbody id="sf-body">' + _specRowsHtml() + '</tbody></table></div>';
}
/* redraw the list in place: the scroll position stays and the keyboard goes back to the control it was on */
function _specPaint() {
  if (_specPop !== 'list') return;
  var chips = document.getElementById('sm-chips'), body = document.getElementById('sf-body'), count = document.getElementById('sm-count');
  if (!chips || !body) return;
  var at = document.activeElement, d = at && at.dataset ? { k: at.dataset.k, a: at.dataset.a, b: at.dataset.b } : {};
  chips.innerHTML = Safe.raw(_specChipsHtml());
  body.innerHTML = Safe.raw(_specRowsHtml());
  if (count) count.textContent = _specCountText();
  var sel = d.k ? '#sf-body [data-k="' + d.k + '"][data-a="' + d.a + '"]' : d.b ? '#sm-chips [data-b="' + String(d.b).replace(/["\\]/g, '\\$&') + '"]' : '';
  var el = sel && document.querySelector ? document.querySelector(sel) : null;
  if (el && el.disabled) el = document.querySelector('#sf-body [data-k="' + d.k + '"][data-a="edit"]');
  if (el && el.focus) el.focus({ preventScroll: true });
}
function specFilter(val) { specSearch = val; _specPaint(); }
function specPick(box) { specBox = box; _specPaint(); }

/* the popup itself: #mo, wider, with "Add field" in its header. openMo and closeMo (js/app.js) end it for any other window. */
function specPopEnd() {
  _specPop = null; _specDlg = null;
  if (typeof document === 'undefined' || !document.querySelector) return;
  var bx = document.querySelector('.mo-bx'), add = document.getElementById('sm-add');
  if (bx && bx.classList) bx.classList.remove('sm-pop', 'sm-editing');
  if (add && add.parentNode) add.parentNode.removeChild(add);
}
function _specHeadAdd(on) {
  var add = document.getElementById('sm-add'), x = document.querySelector('.mo-h .mo-close');
  if (add && add.parentNode) add.parentNode.removeChild(add);
  if (!on || !x || !_specCanEdit()) return;
  add = document.createElement('button');
  add.type = 'button'; add.id = 'sm-add'; add.className = 'btn btn-primary'; add.textContent = 'Add field'; add.onclick = specAdd;
  x.parentNode.insertBefore(add, x);
}
/* view = 'list' | 'form': title, body, footer and Save of the same window */
function _specView(view, title, body) {
  _specPop = view;
  document.getElementById('mo-h').textContent = title;
  document.getElementById('mo-b').innerHTML = Safe.raw(body);
  document.getElementById('mo-f').innerHTML = view === 'form'
    ? '<button type="button" class="btn btn-secondary" onclick="specBack()">Cancel</button><button type="button" class="btn btn-primary" id="mo-ok" onclick="moOk()">Save</button>'
    : '<button type="button" class="btn btn-secondary" onclick="moDismiss()">Close</button><button type="button" class="btn btn-primary" id="mo-ok" style="display:none">Save</button>';
  _moOk = view === 'form' ? okSpec : null; _moDirty = false;
  var bx = document.querySelector('.mo-bx'); if (bx && bx.classList) bx.classList.toggle('sm-editing', view === 'form');
  _specHeadAdd(view === 'list');
}
function openBomMaster() {
  specSearch = ''; specBox = 'all'; specHidden = false;
  openDlg('BOM Master', _specListHtml(), null, { width: '1280px' });
  _specPop = 'list';
  var bx = document.querySelector('.mo-bx'); if (bx && bx.classList) bx.classList.add('sm-pop');
  _specHeadAdd(true);
}
function _specShowList(key) {
  _specDlg = null;
  _specView('list', 'BOM Master', _specListHtml());
  var el = key ? document.querySelector('#sf-body [data-k="' + key + '"][data-a="edit"]') : null;
  if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
  el = el || document.getElementById('sm-add') || document.getElementById('sf-search');
  if (el && el.focus) el.focus({ preventScroll: true });
}
/* Cancel or Esc in the form: back to the list, asking first when something was changed. false = the form is not open */
function specBack() {
  if (_specPop !== 'form') return false;
  var key = _specDlg && _specDlg.key;
  if (_moDirty && typeof askConfirm === 'function') askConfirm('You changed something in this window and have not saved it.', { title: 'Discard changes?', okLabel: 'Discard changes', cancelLabel: 'Keep editing', danger: true }, function () { _specShowList(key); });
  else _specShowList(key);
  return true;
}

/* ── saving ────────────────────────────────────────────────────── */
function _specRedraw() {
  if (typeof PAGE !== 'undefined' && PAGE === 'masters' && mTab === 'boms') go('masters');      /* the BOM filters behind the popup follow the fields */
  _specPaint();
}
function _specStore(next, message, after) {
  if (!_need('edit_masters')) return;
  if (!_specCanEdit()) { toast(_specLocked() || 'Your role cannot do this.', 'warning'); return; }
  function done() { _specRedraw(); if (message) toast(message); if (after) after(); }
  if (typeof _srv === 'function' && _srv()) { MastersSrv.saveSpecs(next, !!after).then(function (ok) { if (ok) done(); else _specPaint(); }); return; }
  var had = Object.prototype.hasOwnProperty.call(DB, 'specFields'), before = DB.specFields;
  if (!commit(function () { DB.specFields = next; }, function () { if (had) DB.specFields = before; else delete DB.specFields; }, 'the field')) { _specPaint(); return; }
  specApply();
  done();
}
function specAct(act, key) {
  if (act === 'edit') { specEdit(key); return; }
  var next = _specCopy(specList()), f = _specFind(next, key);
  if (!f) return;
  if (act === 'show') {
    f.active = f.active === false;
    _specStore(next, (f.active ? 'Field shown: ' : 'Field hidden: ') + f.label);
    return;
  }
  if (act === 'important' || act === 'filter' || act === 'print') { f[act] = !f[act]; _specStore(next, ''); return; }
  /* up / down: past the neighbour that is on screen in the same section */
  var rows = _specVisible(next).filter(function (x) { return _specSection(x) === _specSection(f); });
  var at = rows.indexOf(f), other = at < 0 ? null : rows[at + (act === 'up' ? -1 : 1)];
  if (!other) return;
  next.splice(next.indexOf(f), 1);
  next.splice(next.indexOf(other) + (act === 'up' ? 0 : 1), 0, f);
  _specStore(next, '');
}

/* ── Add / Edit, inside the same popup ─────────────────────────────────────────── */
var _specDlg = null;      /* {key: null (new) | key} of the open form */
function _specTicks(name, items, picked) {
  return '<div class="sm-boxed">' + items.map(function (it) {
    return '<label class="sm-lbl"><input type="checkbox" class="form-check-input" name="' + name + '" value="' + Safe.attr(it[0]) + '"' + (picked.indexOf(it[0]) >= 0 ? ' checked' : '') + '><span>' + Safe.esc(it[1]) + '</span></label>';
  }).join('') + '</div>';
}
function _specTicked(name) { return Array.prototype.slice.call(document.querySelectorAll('input[name="' + name + '"]:checked')).map(function (el) { return el.value; }); }
/* does `from` show only because of `key`, directly or through other fields */
function _specDependsOn(list, from, key) {
  for (var f = from, n = 0; f && f.when && n <= list.length; n++) { if (f.when.key === key) return true; f = _specFind(list, f.when.key); }
  return false;
}
function _specWhenValues(ref, picked) {
  if (!ref) return '';
  var values = ref.type === 'tick' ? [['yes', 'Yes']] : (ref.options || []).map(function (o) { return [o, o]; });
  picked.forEach(function (v) { if (!values.some(function (x) { return x[0] === v; })) values.push([v, v]); });
  return '<span class="form-label">Values *</span><div id="sf-values">' + _specTicks('sf-val', values, picked) + '</div>';
}
function specWhenChanged() {
  var el = document.getElementById('sf-values-wrap'); if (!el) return;
  el.innerHTML = Safe.raw(_specWhenValues(_specFind(specList(), document.getElementById('sf-when').value), []));
}
/* "All boxes" and a single box type cannot both be ticked: the one just ticked wins */
function specBoxTick(el) {
  if (!el || !el.checked) return;
  Array.prototype.forEach.call(document.querySelectorAll('input[name="sf-box"]'), function (x) {
    if (x !== el && (el.value === 'all' || x.value === 'all')) x.checked = false;
  });
}
function _specOptsLabel(t) { return t === 'choice' || t === 'multi' ? 'Options (one per line) *' : 'Dropdown values (one per line)'; }
function specTypeChanged() {
  var t = document.getElementById('sf-type').value, o = document.getElementById('sf-options-wrap'), u = document.getElementById('sf-unit-wrap');
  if (o) { o.style.display = t === 'tick' ? 'none' : ''; o.querySelector('label').textContent = _specOptsLabel(t); }
  if (u) u.style.display = t === 'tick' ? 'none' : '';
}
function specAdd() { specHidden = false;
  if (specList().length >= SPEC_MAX) { toast('There are already ' + SPEC_MAX + ' fields. Change or show one of them instead.', 'warning'); return; }
  _specDialog(null);
}
function specEdit(key) { if (_specFind(specList(), key)) _specDialog(key); }
function _specDialog(key) {
  if (!_need('edit_masters')) return;
  if (!_specCanEdit()) { toast(_specLocked() || 'Your role cannot do this.', 'warning'); return; }
  var list = specList(), f = key ? _specFind(list, key) : { label: '', type: 'choice', unit: '', options: [], applies: [specBox], section: 'General', when: null, important: false, filter: false, print: true };
  var boxes = SPEC_KINDS.slice(), seen = { all: 1, dc: 1, ac: 1 };
  (DB.bomGroups || []).concat(f.applies || []).forEach(function (g) { if (!Object.prototype.hasOwnProperty.call(seen, g)) { seen[g] = 1; boxes.push([g, g]); } });
  var refs = list.filter(function (x) { return (f.when && f.when.key === x.key) || (x.key !== key && (x.type === 'choice' || x.type === 'multi' || x.type === 'tick') && !(key && _specDependsOn(list, x, key))); });
  function opt(value, label, on) { return '<option value="' + Safe.attr(value) + '"' + (on ? ' selected' : '') + '>' + Safe.esc(label) + '</option>'; }
  _specDlg = { key: key };
  _specView('form', key ? 'Edit field' : 'Add field',
    '<div class="sm-form">' +
      '<div><label class="form-label" for="sf-name">Name *</label><input type="text" id="sf-name" maxlength="60" value="' + Safe.esc(f.label) + '" autocomplete="off"></div>' +
      '<div><label class="form-label" for="sf-section">Section</label><select id="sf-section">' + SPEC_SECTIONS.map(function (s) { return opt(s, s, f.section === s); }).join('') + '</select></div>' +
      '<div><label class="form-label" for="sf-type">Type</label><select id="sf-type" onchange="specTypeChanged()">' + SPEC_TYPES.map(function (t) { return opt(t[0], t[1], f.type === t[0]); }).join('') + '</select></div>' +
      '<div id="sf-unit-wrap"' + (f.type === 'tick' ? ' style="display:none"' : '') + '><label class="form-label" for="sf-unit">Unit</label><input type="text" id="sf-unit" maxlength="12" value="' + Safe.esc(f.unit || '') + '" autocomplete="off"></div>' +
      '<div id="sf-boxes" class="sm-full" role="group" aria-label="Box types" onchange="specBoxTick(event.target)"><span class="form-label">Box types *</span>' + _specTicks('sf-box', boxes, f.applies || []) + '</div>' +
      '<div id="sf-options-wrap" class="sm-opts"' + (f.type !== 'tick' ? '' : ' style="display:none"') + '><label class="form-label" for="sf-options">' + _specOptsLabel(f.type) + '</label><textarea id="sf-options" rows="4">' + Safe.esc((f.options || []).join('\n')) + '</textarea></div>' +
      '<div><label class="form-label" for="sf-when">Show when</label><select id="sf-when" onchange="specWhenChanged()">' + opt('', 'Always', !f.when) + refs.map(function (x) { return opt(x.key, x.label + ' (' + _specBoxes(x) + ')', !!f.when && f.when.key === x.key); }).join('') + '</select></div>' +
      '<div id="sf-values-wrap" class="sm-vals">' + _specWhenValues(f.when ? _specFind(list, f.when.key) : null, f.when ? (f.when.in || []) : []) + '</div>' +
      '<div class="sm-full" role="group" aria-label="Use"><span class="form-label">Use</span>' + _specTicks('sf-flag', [['important', 'Important'], ['filter', 'Show in filters'], ['print', 'Show on print']], ['important', 'filter', 'print'].filter(function (k) { return f[k]; })) + '</div>' +
    '</div>');
  var name = document.getElementById('sf-name'); if (name && name.focus) name.focus();
}
/* another field with this name on a box both would be on. The same name for DC and for AC boxes is allowed (the defaults have it). */
function _specTwin(list, key, label, applies) {
  function plain(s) { return String(s).replace(/\s+/g, ' ').trim().toLowerCase(); }
  for (var i = 0; i < list.length; i++) {
    var x = list[i];
    if (x.key !== key && plain(x.label) === plain(label) && applies.some(function (a) { return _specInBox(x, a); })) return x;
  }
  return null;
}
/* the options of `rec` changed: the "show when" of the fields that follow it keep up. An option changed on its own line is a rename;
   a value that is gone is taken out, and a field left without values shows always. Returns the names of those fields. */
function _specFollow(list, old, rec) {
  var now = rec.type === 'tick' ? ['yes'] : rec.options, was = old.type === 'tick' ? ['yes'] : old.options || [], freed = [];
  list.forEach(function (x) {
    if (!x.when || x.when.key !== rec.key) return;
    var values = (x.when.in || []).map(function (v) {
      var i = was.indexOf(v);
      return now.indexOf(v) < 0 && was.length === now.length && i >= 0 && was.indexOf(now[i]) < 0 ? now[i] : v;
    }).filter(function (v, i, a) { return now.indexOf(v) >= 0 && a.indexOf(v) === i; });
    if (values.length) x.when = { key: rec.key, in: values };
    else { x.when = null; freed.push(x.label); }
  });
  return freed;
}
/* "f_" + the name; a number is added while the key is taken. It never changes afterwards. */
function _specKey(label, list) {
  var slug = String(label).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'field';
  var base = ('f_' + slug).slice(0, 30).replace(/_+$/, ''), key = base, n = 2;
  while (_specFind(list, key)) { var end = '_' + (n++); key = base.slice(0, 30 - end.length) + end; }
  return key;
}
function okSpec() {
  if (!_specDlg) return;
  function el(id) { return document.getElementById(id); }
  var list = _specCopy(specList()), key = _specDlg.key;
  var label = el('sf-name').value.trim(), type = el('sf-type').value, unit = type === 'tick' ? '' : el('sf-unit').value.trim();
  var BAD = /[<>"]/;
  if (!label) { _fieldBad(el('sf-name'), 'Type the name.'); return; }
  if (BAD.test(label)) { _fieldBad(el('sf-name'), 'The name cannot contain < > or " characters.'); return; }
  if (BAD.test(unit)) { _fieldBad(el('sf-unit'), 'The unit cannot contain < > or " characters.'); return; }
  var options = [];
  if (type !== 'tick') {
    options = el('sf-options').value.split('\n').map(function (s) { return s.trim(); }).filter(function (s, i, a) { return s && a.indexOf(s) === i; });
    var why = !options.length && (type === 'choice' || type === 'multi') ? 'Type at least one option.' : type === 'number' && options.some(function (s) { return !/^\d+(\.\d{1,2})?$/.test(s); }) ? 'Dropdown values of a number are numbers.' : options.length > 60 ? 'Use 60 options at most.'
      : options.some(function (s) { return s.length > 80; }) ? 'An option can have 80 characters at most.'
      : options.some(function (s) { return BAD.test(s); }) ? 'Options cannot contain < > or " characters.'
      : type === 'multi' && options.some(function (s) { return s.indexOf(',') >= 0; }) ? 'Options of a multiple choice cannot contain a comma.'
      : type === 'multi' && options.join(', ').length > 80 ? 'All options of a multiple choice together can have 80 characters at most.' : '';
    if (why) { _fieldBad(el('sf-options'), why); return; }
  }
  var applies = _specTicked('sf-box');
  if (applies.indexOf('all') >= 0) applies = ['all'];
  if (!applies.length) { _fieldBad(el('sf-boxes'), 'Tick at least one box type.'); return; }
  var old = key ? _specFind(list, key) : null;
  /* asked only when the name or the box types are new, so that an older pair of equal names does not block another change */
  var twin = !old || old.label !== label || String(old.applies) !== String(applies) ? _specTwin(list, key, label, applies) : null;
  if (twin) { _fieldBad(el('sf-name'), 'A field named "' + twin.label + '" already exists for these boxes' + (twin.active === false ? ' (it is hidden).' : '.')); return; }
  var whenKey = el('sf-when').value, when = null;
  if (whenKey) {
    var values = _specTicked('sf-val');
    if (!values.length) { _fieldBad(el('sf-values'), 'Tick at least one value.'); return; }
    when = { key: whenKey, in: values };
  }
  if (key && (type === 'number' || type === 'text') && list.some(function (x) { return x.when && x.when.key === key; })) { _fieldBad(el('sf-type'), 'Other fields are shown by this one: keep it a choice or a tick box.'); return; }
  var flags = _specTicked('sf-flag');
  var rec = { key: key || _specKey(label, list), label: label, type: type, unit: unit, options: options, applies: applies, section: el('sf-section').value, when: when,
    important: flags.indexOf('important') >= 0, filter: flags.indexOf('filter') >= 0, print: flags.indexOf('print') >= 0, active: old ? old.active !== false : true };
  var freed = [];
  if (old) { list[list.indexOf(old)] = rec; freed = _specFollow(list, old, rec); } else list.push(rec);
  if (!old && !_specInBox(rec, specBox)) specBox = 'all';
  if (!old) specSearch = '';
  _specStore(list, (old ? 'Field saved: ' : 'Field added: ') + label + (freed.length ? '. Now shown always: ' + freed.join(', ') : ''), function () { _specShowList(rec.key); });
}
specApply();
