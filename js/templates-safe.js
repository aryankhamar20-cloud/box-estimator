/*
 * templates-safe.js - small, pure helpers the UI templates in js/app.js use to keep stored data inert.
 *
 * UMD, depends only on js/safe.js (global `Safe` in the browser, ./safe.js in Node).
 * Load AFTER js/safe.js and BEFORE js/app.js. Global name: SafeUI.
 *
 *   SafeUI.role(r)            'admin' | 'manager' | 'user' (anything else becomes 'user')
 *   SafeUI.initials(name)     up to two upper-case letters, raw text: put it through esc()
 *   SafeUI.color(c, fb)       a CSS colour value that passes Safe.css, else the fallback
 *   SafeUI.logoSrc(d)         logo data URL (png / jpeg / webp base64 only, never svg), else ''
 *   SafeUI.printDoc(o)        the HTML text of a print popup: {title, css, body}
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./safe.js'));
  else root.SafeUI = factory(root.Safe);
})(typeof self !== 'undefined' ? self : this, function (Safe) {
  'use strict';

  var ROLES = { admin: 1, manager: 1, user: 1 };
  function role(r) { return typeof r === 'string' && ROLES[r] === 1 ? r : 'user'; }

  function initials(name) {
    var s = String(name == null ? '' : name).trim();
    if (!s) return '?';
    var out = s.split(/\s+/).map(function (w) { return Array.from(w)[0] || ''; }).join('').toUpperCase().slice(0, 2);
    return out || '?';
  }

  function color(c, fb) {
    var v = Safe.css(c);
    return v || (fb === undefined ? 'var(--A)' : fb);
  }

  /* The company logo is an uploaded raster image kept as a data URL. SVG is refused on purpose (script-capable
     when opened on its own), and so is any other scheme. Returns the data URL or ''. */
  var LOGO_OK = /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+\/]+=*$/i;
  function logoSrc(d) {
    if (typeof d !== 'string' || d.length < 20) return '';
    var s = Safe.url(d, { data: true });
    return LOGO_OK.test(s) ? s : '';
  }

  /* Print popup text. title is escaped here; css is the app's own constant stylesheet; body is markup the caller
     built with esc()/Safe.* only. The only script is the constant window.print()/window.close() in the buttons. */
  function printDoc(o) {
    o = o || {};
    var ST = '<' + 'style>', SE = '<' + '/style>';
    return '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<title>' + Safe.esc(o.title) + '</title>' +
      ST + String(o.css == null ? '' : o.css).replace(/<\/style/gi, '<\\/style') + SE +
      '</head><body>' + String(o.body == null ? '' : o.body) + '</body></html>';
  }

  return { role: role, initials: initials, color: color, logoSrc: logoSrc, printDoc: printDoc, version: '1.0.0' };
});
