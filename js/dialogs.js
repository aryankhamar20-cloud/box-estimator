/* Box Estimator: Odoo-style confirm / prompt dialogs (replace window.confirm / window.prompt).
 *
 *   askConfirm(message, { title, okLabel, cancelLabel, danger }, onYes, onNo)
 *   askPrompt(message, defaultValue, { title, okLabel, placeholder, type, inputmode }, onValue, onCancel)
 *
 * Callback style (no Promise): the code after a confirm() moves into onYes. The dialog sits on its own overlay,
 * so it also works on top of another open dialog (#mo). Text is shown with textContent (never HTML).
 * Esc or the Cancel button = no; Enter activates the focused button (or confirms a prompt field); Tab stays
 * inside; focus returns to the element that had it. Only one ask dialog is open at a time (a second call
 * closes the first one as "no"). */
(function (root) {
  'use strict';
  var cur = null;                                   // state of the open dialog

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
  }

  function close(result) {
    if (!cur) return;
    var c = cur; cur = null;
    document.removeEventListener('keydown', c.onKey, true);
    if (c.ov.parentNode) c.ov.parentNode.removeChild(c.ov);
    if (c.prev && typeof c.prev.focus === 'function') { try { c.prev.focus(); } catch (e) {} }
    if (c.done) c.done(result);
  }

  function build(kind, message, opts, input) {
    opts = opts || {};
    var stamp = String(Date.now()) + Math.floor(Math.random() * 1000);
    var ov = el('div', 'modal show ask-ov');
    var box = el('div', 'modal-dialog ask-box');
    var content = el('div', 'modal-content');
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-modal', 'true');
    var tid = 'ask-t-' + stamp, mid = 'ask-m-' + stamp;
    box.setAttribute('aria-labelledby', tid);
    box.setAttribute('aria-describedby', mid);
    var head = el('div', 'modal-header');
    var title = el('h2', 'modal-title', opts.title || (kind === 'prompt' ? 'Enter a value' : (opts.danger ? 'Please confirm' : 'Confirm')));
    title.id = tid;
    head.appendChild(title);
    var body = el('div', 'modal-body');
    var msg = el('div', 'ask-msg', message);        // newlines are kept by CSS (white-space: pre-line)
    msg.id = mid;
    body.appendChild(msg);
    if (input) body.appendChild(input);
    var foot = el('div', 'modal-footer');
    var cancel = el('button', 'btn btn-secondary', opts.cancelLabel || 'Cancel');
    cancel.type = 'button';
    var ok = el('button', opts.danger ? 'btn btn-secondary text-danger' : 'btn btn-primary', opts.okLabel || (kind === 'prompt' ? 'OK' : (opts.danger ? 'Yes, continue' : 'OK')));
    ok.type = 'button';
    foot.appendChild(cancel); foot.appendChild(ok);
    content.appendChild(head); content.appendChild(body); content.appendChild(foot); box.appendChild(content);
    ov.appendChild(box);
    return { ov: ov, box: box, ok: ok, cancel: cancel };
  }

  function open(kind, message, opts, input, done) {
    var none = kind === 'prompt' ? null : false;
    if (cur) close(none);                                        // only one at a time
    var b = build(kind, message, opts, input);
    var state = { ov: b.ov, prev: document.activeElement, done: done };
    state.onKey = function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(none); return; }
      if (e.key === 'Enter' && kind === 'prompt' && e.target === input) { e.preventDefault(); e.stopPropagation(); b.ok.click(); return; }
      if (e.key === 'Tab') {                                     // focus stays inside the dialog
        var f = [input, b.cancel, b.ok].filter(Boolean);
        var i = f.indexOf(document.activeElement);
        if (i < 0) { e.preventDefault(); f[0].focus(); return; }
        if (e.shiftKey && i === 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    };
    cur = state;
    document.addEventListener('keydown', state.onKey, true);
    b.cancel.addEventListener('click', function () { close(none); });
    b.ov.addEventListener('mousedown', function (e) { if (e.target === b.ov) close(none); });
    document.body.appendChild(b.ov);
    setTimeout(function () {                                      // default focus: the field, else the safe button
      if (cur !== state) return;
      (input || (opts && opts.danger ? b.cancel : b.ok)).focus();
      if (input && input.select) input.select();
    }, 0);
    return b;
  }

  function askConfirm(message, opts, onYes, onNo) {
    if (typeof opts === 'function') { onNo = onYes; onYes = opts; opts = {}; }
    var b = open('confirm', message, opts, null, function (r) {
      if (r === true) { if (onYes) onYes(); } else if (onNo) onNo();
    });
    b.ok.addEventListener('click', function () { close(true); });
  }

  function askPrompt(message, defaultValue, opts, onValue, onCancel) {
    if (typeof opts === 'function') { onCancel = onValue; onValue = opts; opts = {}; }
    opts = opts || {};
    var input = el('input', 'ask-in');
    input.type = opts.type || 'text';
    if (opts.inputmode) input.setAttribute('inputmode', opts.inputmode);
    if (opts.placeholder) input.placeholder = opts.placeholder;
    input.value = defaultValue === undefined || defaultValue === null ? '' : String(defaultValue);
    input.setAttribute('aria-label', opts.title || 'Value');
    var b = open('prompt', message, opts, input, function (r) {
      if (r === null || r === undefined) { if (onCancel) onCancel(); } else if (onValue) onValue(r);
    });
    b.ok.addEventListener('click', function () { close(input.value); });
  }

  function askOpen() { return !!cur; }

  root.askConfirm = askConfirm;
  root.askPrompt = askPrompt;
  root.askOpen = askOpen;
})(typeof window !== 'undefined' ? window : this);
