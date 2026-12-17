/* spec-master.js - Master Table > Specifications (docs/SPEC_MASTER_CONTRACT.md): the admin creates and manages the technical fields of a BOM.
   The list is DB.specFields (kept in this browser) or the server's (js/srv-masters.js); an empty list means BomAttrs.DEFAULTS.
   Nothing is deleted: a field that is not wanted is hidden (active false) and the values on the BOMs are kept. */
var SPEC_TYPES = [['number', 'Number'], ['choice', 'Choice'], ['multi', 'Multiple choice'], ['tick', 'Tick box'], ['text', 'Text']];
var SPEC_SECTIONS = ['General', 'Input', 'Output', 'Protection', 'SPD', 'Enclosure', 'Other'];
var SPEC_KINDS = [['all', 'All boxes'], ['dc', 'DC boxes'], ['ac', 'AC boxes']];
var SPEC_MAX = 100;
var specSearch = '';

/* the fields a company starts with. BomAttrs.DEFAULTS is the list; the older FIELDS table is read only while that is not there */
function _specDefaults() {
  if (typeof BomAttrs === 'undefined') return [];
  if (Array.isArray(BomAttrs.DEFAULTS)) return BomAttrs.DEFAULTS;
  return (BomAttrs.FIELDS || []).map(function (f) {
    return { key: f.key, label: f.label, type: f.values ? 'choice' : 'number', unit: String(f.unit || '').trim(), options: (f.values || []).slice(), applies: [f.g], section: 'Other', when: null, important: false, filter: false, print: true, active: true };
  });
}
function _specStored() { return Array.isArray(DB.specFields) && DB.specFields.length ? DB.specFields : null; }
function specList() { return _specStored() || _specDefaults(); }
/* every screen reads the fields through BomAttrs: called after each load, company switch and save */
function specApply() { if (typeof BomAttrs !== 'undefined' && typeof BomAttrs.setDefs === 'function') BomAttrs.setDefs(_specStored()); }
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
  return (r ? r.label : f.when.key) + ': ' + (f.when.in || []).map(function (v) { return r && r.type === 'tick' && v === 'yes' ? 'Yes' : v; }).join(', ');
}

/* ── the table ─────────────────────────────────────────────────── */
function _specRows() {
  var list = specList(), q = String(specSearch).trim().toLowerCase(), can = _specCanEdit(), shown = 0;
  function btn(f, act, label, off, say) {
    return '<button type="button" class="btn btn-secondary btn-sm" data-k="' + Safe.attr(f.key) + '" data-a="' + act + '" onclick="specAct(this.dataset.a,this.dataset.k)" aria-label="' + Safe.attr(say + ' ' + f.label) + '"' + (off ? ' disabled' : '') + '>' + label + '</button>';
  }
  var html = list.map(function (f, i) {
    var boxes = _specBoxes(f), when = _specWhenText(f, list), on = f.active !== false;
    if (q && [f.label, _specTypeName(f.type), boxes, f.section, when].join(' ').toLowerCase().indexOf(q) < 0) return '';
    shown++;
    return '<tr' + (on ? '' : ' class="m-off"') + '>' +
      '<td class="mc-nm fw7">' + Safe.esc(f.label) + (f.unit ? ' <span class="tx-m">(' + Safe.esc(f.unit) + ')</span>' : '') + '</td>' +
      '<td>' + Safe.esc(_specTypeName(f.type)) + '</td><td>' + Safe.esc(boxes) + '</td><td>' + Safe.esc(f.section) + '</td><td>' + Safe.esc(when) + '</td>' +
      '<td class="td-c">' + (f.important ? '<span class="badge badge-success">Yes</span>' : 'No') + '</td>' +
      '<td class="td-c">' + Safe.num(i + 1) + '</td>' +
      '<td class="td-c"><span class="badge ' + (on ? 'badge-success' : 'badge-secondary') + '">' + (on ? 'Yes' : 'No') + '</span></td>' +
      '<td class="td-actions" style="white-space:nowrap">' + (can ? btn(f, 'up', 'Up', !!q || i === 0, 'Move up') + ' ' + btn(f, 'down', 'Down', !!q || i === list.length - 1, 'Move down') + ' ' +
        btn(f, 'edit', 'Edit', false, 'Edit') + ' ' + btn(f, 'show', on ? 'Hide' : 'Show', false, on ? 'Hide' : 'Show') : '') + '</td></tr>';
  }).join('');
  return { html: html, count: shown, total: list.length, active: list.filter(function (f) { return f.active !== false; }).length };
}
function rMSpecs() {
  var r = _specRows(), lock = _specLocked();
  return lhTools('<input id="sf-search" class="lh-search" aria-label="Search specifications" placeholder="Search specifications…" value="' + Safe.esc(specSearch) + '" oninput="specFilter(this.value)" autocomplete="off">') +
    (lock ? '<div class="alert alert-info" role="status">' + Safe.esc(lock) + '</div>' : '') +
    '<div class="o_card o_card_flush" style="overflow:hidden"><div class="o_list_renderer"><table class="o_list_table iet m-specs"><thead><tr>' +
    '<th scope="col">Name</th><th scope="col">Type</th><th scope="col">Box type</th><th scope="col">Section</th><th scope="col">Shows when</th><th scope="col" class="td-c">Important</th><th scope="col" class="td-c">Order</th><th scope="col" class="td-c">Active</th><th scope="col"><span class="sr-only">Actions</span></th>' +
    '</tr></thead><tbody id="sf-body">' + r.html + '</tbody></table></div>' +
    '<div class="lh-count"><span><span id="sf-count">' + r.count + ' shown</span> of ' + r.total + ' · ' + r.active + ' active</span></div></div>';
}
function specFilter(val) {
  specSearch = val;
  var r = _specRows(), b = document.getElementById('sf-body'), c = document.getElementById('sf-count');
  if (b) b.innerHTML = Safe.raw(r.html);
  if (c) c.textContent = r.count + ' shown';
}

/* ── saving ────────────────────────────────────────────────────── */
function _specRedraw() { if (typeof PAGE !== 'undefined' && PAGE === 'masters' && mTab === 'specs') go('masters'); }
function _specStore(next, message, after) {
  if (!_need('edit_masters')) return;
  if (!_specCanEdit()) { toast(_specLocked() || 'Your role cannot do this.', 'warning'); return; }
  function done() { _specRedraw(); if (message) toast(message); if (after) after(); }
  if (typeof _srv === 'function' && _srv()) { MastersSrv.saveSpecs(next, !!after).then(function (ok) { if (ok) done(); }); return; }
  var had = Object.prototype.hasOwnProperty.call(DB, 'specFields'), before = DB.specFields;
  if (!commit(function () { DB.specFields = next; }, function () { if (had) DB.specFields = before; else delete DB.specFields; }, 'the specification')) return;
  specApply();
  done();
}
function specAct(act, key) {
  if (act === 'edit') { specEdit(key); return; }
  var next = _specCopy(specList()), i = next.map(function (f) { return f.key; }).indexOf(key);
  if (i < 0) return;
  if (act === 'show') {
    next[i].active = next[i].active === false;
    _specStore(next, (next[i].active ? 'Field shown: ' : 'Field hidden: ') + next[i].label);
    return;
  }
  var j = act === 'up' ? i - 1 : i + 1;
  if (j < 0 || j >= next.length) return;
  var t = next[i]; next[i] = next[j]; next[j] = t;
  _specStore(next, '');
}

/* ── Add / Edit dialog ─────────────────────────────────────────── */
var _specDlg = null;      /* {key: null (new) | key} of the open dialog */
function _specTicks(name, items, picked) {
  return '<div style="display:flex;flex-wrap:wrap;gap:8px 16px">' + items.map(function (it) {
    return '<label class="mc-chk" style="display:inline-flex;align-items:center;gap:6px"><input type="checkbox" class="form-check-input" name="' + name + '" value="' + Safe.attr(it[0]) + '"' + (picked.indexOf(it[0]) >= 0 ? ' checked' : '') + '><span>' + Safe.esc(it[1]) + '</span></label>';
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
function specTypeChanged() {
  var t = document.getElementById('sf-type').value, o = document.getElementById('sf-options-wrap'), u = document.getElementById('sf-unit-wrap');
  if (o) o.style.display = t === 'choice' || t === 'multi' ? '' : 'none';
  if (u) u.style.display = t === 'tick' ? 'none' : '';
}
function specAdd() {
  if (specList().length >= SPEC_MAX) { toast('There are already ' + SPEC_MAX + ' specifications. Change or show one of them instead.', 'warning'); return; }
  _specDialog(null);
}
function specEdit(key) { if (_specFind(specList(), key)) _specDialog(key); }
function _specDialog(key) {
  if (!_need('edit_masters')) return;
  if (!_specCanEdit()) { toast(_specLocked() || 'Your role cannot do this.', 'warning'); return; }
  var list = specList(), f = key ? _specFind(list, key) : { label: '', type: 'choice', unit: '', options: [], applies: ['all'], section: 'General', when: null, important: false, filter: false, print: true };
  var boxes = SPEC_KINDS.slice(), seen = { all: 1, dc: 1, ac: 1 };
  (DB.bomGroups || []).concat(f.applies || []).forEach(function (g) { if (!Object.prototype.hasOwnProperty.call(seen, g)) { seen[g] = 1; boxes.push([g, g]); } });
  var refs = list.filter(function (x) { return (f.when && f.when.key === x.key) || (x.key !== key && (x.type === 'choice' || x.type === 'multi' || x.type === 'tick') && !(key && _specDependsOn(list, x, key))); });
  function opt(value, label, on) { return '<option value="' + Safe.attr(value) + '"' + (on ? ' selected' : '') + '>' + Safe.esc(label) + '</option>'; }
  _specDlg = { key: key };
  openDlg(key ? 'Edit specification' : 'Add specification',
    '<div style="display:flex;flex-direction:column;gap:12px">' +
      '<div><label class="form-label" for="sf-name">Name *</label><input id="sf-name" style="width:100%" maxlength="60" value="' + Safe.esc(f.label) + '" autocomplete="off"></div>' +
      '<div class="gr2 g2"><div><label class="form-label" for="sf-type">Type</label><select id="sf-type" onchange="specTypeChanged()">' + SPEC_TYPES.map(function (t) { return opt(t[0], t[1], f.type === t[0]); }).join('') + '</select></div>' +
      '<div id="sf-unit-wrap"' + (f.type === 'tick' ? ' style="display:none"' : '') + '><label class="form-label" for="sf-unit">Unit</label><input id="sf-unit" maxlength="12" value="' + Safe.esc(f.unit || '') + '" autocomplete="off"></div></div>' +
      '<div id="sf-options-wrap"' + (f.type === 'choice' || f.type === 'multi' ? '' : ' style="display:none"') + '><label class="form-label" for="sf-options">Options (one per line) *</label><textarea id="sf-options" rows="5">' + Safe.esc((f.options || []).join('\n')) + '</textarea></div>' +
      '<div id="sf-boxes" role="group" aria-label="Box types"><span class="form-label">Box types *</span>' + _specTicks('sf-box', boxes, f.applies || []) + '</div>' +
      '<div class="gr2 g2"><div><label class="form-label" for="sf-section">Section</label><select id="sf-section">' + SPEC_SECTIONS.map(function (s) { return opt(s, s, f.section === s); }).join('') + '</select></div>' +
      '<div><label class="form-label" for="sf-when">Show when</label><select id="sf-when" onchange="specWhenChanged()">' + opt('', 'Always', !f.when) + refs.map(function (x) { return opt(x.key, x.label + ' (' + _specBoxes(x) + ')', !!f.when && f.when.key === x.key); }).join('') + '</select></div></div>' +
      '<div id="sf-values-wrap">' + _specWhenValues(f.when ? _specFind(list, f.when.key) : null, f.when ? (f.when.in || []) : []) + '</div>' +
      _specTicks('sf-flag', [['important', 'Important'], ['filter', 'Show in filters'], ['print', 'Show on print']], ['important', 'filter', 'print'].filter(function (k) { return f[k]; })) +
    '</div>', okSpec, { width: '640px' });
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
  if (type === 'choice' || type === 'multi') {
    options = el('sf-options').value.split('\n').map(function (s) { return s.trim(); }).filter(function (s, i, a) { return s && a.indexOf(s) === i; });
    var why = !options.length ? 'Type at least one option.' : options.length > 60 ? 'Use 60 options at most.'
      : options.some(function (s) { return s.length > 80; }) ? 'An option can have 80 characters at most.'
      : options.some(function (s) { return BAD.test(s); }) ? 'Options cannot contain < > or " characters.'
      : type === 'multi' && options.some(function (s) { return s.indexOf(',') >= 0; }) ? 'Options of a multiple choice cannot contain a comma.'
      : type === 'multi' && options.join(', ').length > 80 ? 'All options of a multiple choice together can have 80 characters at most.' : '';
    if (why) { _fieldBad(el('sf-options'), why); return; }
  }
  var applies = _specTicked('sf-box');
  if (applies.indexOf('all') >= 0) applies = ['all'];
  if (!applies.length) { _fieldBad(el('sf-boxes'), 'Tick at least one box type.'); return; }
  var whenKey = el('sf-when').value, when = null;
  if (whenKey) {
    var values = _specTicked('sf-val');
    if (!values.length) { _fieldBad(el('sf-values'), 'Tick at least one value.'); return; }
    when = { key: whenKey, in: values };
  }
  if (key && (type === 'number' || type === 'text') && list.some(function (x) { return x.when && x.when.key === key; })) { _fieldBad(el('sf-type'), 'Other fields are shown by this one: keep it a choice or a tick box.'); return; }
  var flags = _specTicked('sf-flag');
  var old = key ? _specFind(list, key) : null;
  var rec = { key: key || _specKey(label, list), label: label, type: type, unit: unit, options: options, applies: applies, section: el('sf-section').value, when: when,
    important: flags.indexOf('important') >= 0, filter: flags.indexOf('filter') >= 0, print: flags.indexOf('print') >= 0, active: old ? old.active !== false : true };
  if (old) list[list.indexOf(old)] = rec; else list.push(rec);
  _specStore(list, (old ? 'Specification saved: ' : 'Specification added: ') + label, function () { _specDlg = null; closeMo(); });
}
specApply();
