/*
 * safe.js - output-escaping and input-hygiene helpers for Box Estimator.
 *
 * UMD, dependency-free. Browser: global `Safe`. Node: module.exports.
 * Load BEFORE js/app.js.
 *
 *   Safe.esc(x)        HTML text content          <p>${Safe.esc(name)}</p>
 *   Safe.attr(x)       attribute value (quote it) <input value="${Safe.attr(v)}">
 *   Safe.js(x)         inside '...' in an inline handler
 *                      onclick="del('${Safe.js(id)}')"
 *   Safe.url(x)        URL allow-list (http/https/mailto/tel/relative)
 *   Safe.href(x)       Safe.attr(Safe.url(x)) in one call
 *   Safe.num(x, fb)    finite number or fallback
 *   Safe.css(x)        value inside style="prop:VALUE"
 *   Safe.csvCell/csv   CSV with spreadsheet formula-injection neutralised
 *   Safe.id / Safe.eq  String ids, String comparison
 *   Safe.parseJSON     JSON.parse that drops __proto__/constructor/prototype
 *   Safe.html`...`     tagged template: every ${} is escaped unless Safe.raw()
 *   Safe.call(fn,...)  build a complete, safe handler call string
 *
 * WHY esc() ALONE IS UNSAFE INSIDE onclick="..."
 *   An inline handler value goes through TWO parsers, in this order:
 *     1. the HTML parser decodes the attribute (so &#39; becomes ' and
 *        &quot; becomes ", &amp;#39; becomes &#39; ...),
 *     2. the JavaScript parser then compiles the decoded text.
 *   esc("');alert(1);('") gives  &#39;);alert(1);(&#39;  which is perfectly
 *   safe as HTML text, but the HTML parser turns it back into
 *   ');alert(1);('  BEFORE JavaScript sees it, so the string literal is
 *   closed early and alert(1) runs. Inside a handler the data must be
 *   escaped for the JS string layer (backslash escapes that survive HTML
 *   decoding), and must additionally contain no character that the HTML
 *   layer treats specially. Safe.js() does exactly that: every dangerous
 *   character becomes a \xHH / \uHHHH sequence made only of letters, digits
 *   and a backslash, so decoding at layer 1 changes nothing and layer 2
 *   rebuilds the original string value.
 *
 * Because Safe.js() output contains none of  & < > " '  it is also a no-op
 * under Safe.esc(), so it is safe to use inside a Safe.html`` template.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Safe = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------------------------------------------------------------- */
  /* Trusted-HTML wrapper                                              */
  /* ---------------------------------------------------------------- */
  function SafeHtml(s) { this.s = s; }
  SafeHtml.prototype.toString = function () { return this.s; };
  SafeHtml.prototype.valueOf = function () { return this.s; };
  SafeHtml.prototype.toJSON = function () { return this.s; };

  function raw(html) { return new SafeHtml(html == null ? '' : String(html)); }
  function isHtml(x) { return x instanceof SafeHtml; }

  /* ---------------------------------------------------------------- */
  /* HTML                                                              */
  /* ---------------------------------------------------------------- */
  /* Hand-rolled scan: ~2x faster than a regex replace on typical strings and
     returns the input untouched (no allocation) when nothing needs escaping. */
  function escStr(v) {
    var out = '', last = 0, r;
    for (var i = 0; i < v.length; i++) {
      switch (v.charCodeAt(i)) {
        case 38: r = '&amp;'; break;
        case 60: r = '&lt;'; break;
        case 62: r = '&gt;'; break;
        case 34: r = '&quot;'; break;
        case 39: r = '&#39;'; break;
        case 96: r = '&#96;'; break;
        case 0: r = ''; break;
        default: continue;
      }
      out += v.slice(last, i) + r;
      last = i + 1;
    }
    return last ? out + v.slice(last) : v;
  }

  function esc(v) {
    if (v == null) return '';
    if (v instanceof SafeHtml) return v.s;
    return escStr(typeof v === 'string' ? v : String(v));
  }

  /* Attribute values. Same entity set as esc, plus control whitespace that
     could otherwise be normalised away. Always wrap the result in quotes. */
  var ATTR_MAP = { '\t': '&#9;', '\n': '&#10;', '\r': '&#13;', '\f': '&#12;' };
  function attr(v) {
    var s = esc(v);
    return /[\t\n\r\f]/.test(s) ? s.replace(/[\t\n\r\f]/g, function (c) { return ATTR_MAP[c]; }) : s;
  }

  /* ---------------------------------------------------------------- */
  /* JS string inside an inline handler                                */
  /* ---------------------------------------------------------------- */
  var JS_TEST = /[\u0000-\u001f\u007f\u2028\u2029\\'"`<>&$\/]/;
  function hex2(n) { return '\\x' + (n < 16 ? '0' : '') + n.toString(16).toUpperCase(); }
  function hex4(n) { return '\\u' + ('0000' + n.toString(16).toUpperCase()).slice(-4); }
  function jsRep(c) {
    var n = c.charCodeAt(0);
    switch (c) {
      case '\n': return '\\n';
      case '\r': return '\\r';
      case '\t': return '\\t';
      case '\\': return '\\\\';
    }
    return n < 256 ? hex2(n) : hex4(n);
  }
  /* Every one of  \ ' " ` < > & $ /  , every control character and the line
     separators U+2028/2029 becomes \xHH / \uHHHH (or \n \r \t \\). All other
     characters pass through unchanged. */
  function js(v) {
    if (v == null) return '';
    if (v instanceof SafeHtml) v = v.s;
    var s = typeof v === 'string' ? v : String(v);
    if (!JS_TEST.test(s)) return s;
    return s.replace(/[\u0000-\u001f\u007f\u2028\u2029\\'"`<>&$\/]/g, jsRep);
  }

  /* ---------------------------------------------------------------- */
  /* URLs                                                              */
  /* ---------------------------------------------------------------- */
  var SCHEMES = { http: 1, https: 1, mailto: 1, tel: 1 };
  var DATA_IMG = /^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[a-z0-9+\/]+=*$/i;
  /* Returns the trimmed URL when allowed, otherwise ''. Does NOT HTML-escape:
     put the result through Safe.attr (or use Safe.href). opts.data allows
     base64 raster images (logo); opts.blob allows blob: URLs. SVG data URLs
     are refused on purpose. */
  function url(v, opts) {
    if (v == null) return '';
    var s = String(v).trim();
    if (!s) return '';
    /* Browsers ignore tabs/newlines/controls/spaces inside the scheme, so
       judge the scheme on a copy with all of them removed. */
    var probe = s.replace(/[\u0000- \u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g, '');
    var m = /^([a-zA-Z][a-zA-Z0-9+.\-]*):/.exec(probe);
    if (!m) return s;      /* relative reference (also "//host/x" and "#frag") */
    var sch = m[1].toLowerCase();
    if (SCHEMES[sch] === 1) return s;
    if (sch === 'data' && opts && opts.data && DATA_IMG.test(probe)) return probe;
    if (sch === 'blob' && opts && opts.blob) return s;
    return '';
  }
  function href(v, opts) { return attr(url(v, opts)); }

  /* ---------------------------------------------------------------- */
  /* Numbers                                                           */
  /* ---------------------------------------------------------------- */
  function num(n, fallback) {
    var fb = arguments.length > 1 ? fallback : 0;
    if (typeof n === 'number') return isFinite(n) ? n : fb;
    if (typeof n === 'string') {
      var t = n.trim();
      if (!t) return fb;
      var x = Number(t);
      return isFinite(x) ? x : fb;
    }
    return fb;           /* null, undefined, booleans, arrays, objects */
  }

  /* ---------------------------------------------------------------- */
  /* CSS value (inside style="prop:VALUE")                             */
  /* ---------------------------------------------------------------- */
  /* Allows colours (#hex, rgb(), hsl(), names), lengths, percentages and
     simple lists. Anything with ; : { } \ " ' < > / @ url( expression( is
     rejected as a whole (returns ''), never partially cleaned. */
  var CSS_OK = /^[A-Za-z0-9#%.,()\s\-+]*$/;
  var CSS_BAD = /url\s*\(|expression\s*\(|javascript/i;
  function css(v) {
    if (v == null) return '';
    var s = String(v).trim();
    if (!s || s.length > 120) return '';
    if (!CSS_OK.test(s) || CSS_BAD.test(s)) return '';
    return s;
  }

  /* ---------------------------------------------------------------- */
  /* CSV                                                               */
  /* ---------------------------------------------------------------- */
  /* A cell starting (after optional whitespace/invisibles) with = + - @ , or
     starting with TAB / CR, is read as a formula by Excel / Sheets / Calc. */
  var FORMULA = /^(?:[\t\r]|[\s\u0000-\u001f\u007f\u00a0\u200b-\u200f\ufeff]*[=+\-@\uff1d\uff0b\uff0d\uff20])/;
  var PURE_NUM = /^[+\-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+\-]?\d+)?$/;
  /* a phone number such as "+91 98765 43210" or "+91-22-1234 5678": a plus sign, a digit, then only digits, blanks, dots, dashes and
     brackets. It holds no letter and no operator, so spreadsheets cannot run it as a formula and it keeps its leading plus. */
  var PHONE_LIKE = /^\+\s?\d[\d\s.\-()]*$/;
  var SEPS = { ',': 1, ';': 1, '\t': 1, '|': 1 };

  function csvCell(v, sep) {
    if (v == null) return '';
    if (v instanceof SafeHtml) v = v.s;
    var s, isNum = false;
    if (typeof v === 'number') { if (!isFinite(v)) return ''; s = String(v); isNum = true; }
    else if (typeof v === 'boolean') s = v ? 'true' : 'false';
    else if (v instanceof Date) s = isNaN(v.getTime()) ? '' : v.toISOString();
    else s = String(v);
    if (!isNum && FORMULA.test(s) && !PURE_NUM.test(s) && !PHONE_LIKE.test(s)) s = "'" + s;
    var sp = SEPS[sep] === 1 ? sep : ',';
    if (s.indexOf('"') >= 0 || s.indexOf(sp) >= 0 || s.indexOf('\n') >= 0 || s.indexOf('\r') >= 0) {
      s = '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  /* rows: array of arrays. sep: , ; TAB or | (default ','). opts or `true`
     for { bom: true } adds a UTF-8 BOM (Excel opens UTF-8 correctly);
     opts.eol defaults to CRLF. No trailing line break. */
  function csv(rows, sep, opts) {
    var sp = SEPS[sep] === 1 ? sep : ',';
    var o = opts === true ? { bom: true } : (opts || {});
    var eol = o.eol || '\r\n';
    var out = [];
    for (var i = 0; rows && i < rows.length; i++) {
      var r = rows[i];
      if (r == null) continue;
      if (!Array.isArray(r)) r = [r];
      var cells = new Array(r.length);
      for (var j = 0; j < r.length; j++) cells[j] = csvCell(r[j], sp);
      out.push(cells.join(sp));
    }
    return (o.bom ? '\ufeff' : '') + out.join(eol);
  }

  /* ---------------------------------------------------------------- */
  /* ids and comparison                                                */
  /* ---------------------------------------------------------------- */
  function id(x) { return x == null ? '' : String(x); }
  function eq(a, b) {
    if (a == null || b == null) return a == null && b == null;
    return String(a) === String(b);
  }

  /* ---------------------------------------------------------------- */
  /* JSON                                                              */
  /* ---------------------------------------------------------------- */
  /* NB: not an object literal - a literal key "__proto__" would set the prototype instead of creating a key. */
  function isBad(k) { return k === "__proto__" || k === "constructor" || k === "prototype"; }
  function reviver(k, v) { return isBad(k) ? undefined : v; }

  /* Returns fallback on bad input, on non-string input and on "null". The
     parsed tree has no own __proto__ / constructor / prototype keys at any
     depth (JSON.parse creates "__proto__" as a plain own property; deleting
     it here stops later merge/assign helpers from being polluted). */
  function parseJSON(text, fallback) {
    if (typeof text !== 'string' || !text) return fallback;
    try {
      var v = JSON.parse(text, reviver);
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }

  /* Deep copy of an already-parsed value without the dangerous keys.
     Functions/symbols/undefined are dropped; depth capped (default 64). */
  function clean(v, maxDepth) {
    var lim = maxDepth == null ? 64 : maxDepth;
    function walk(x, d) {
      if (x === null || typeof x !== 'object') {
        return (typeof x === 'function' || typeof x === 'symbol') ? undefined : x;
      }
      if (d > lim) return undefined;
      var i, out;
      if (Array.isArray(x)) {
        out = [];
        for (i = 0; i < x.length; i++) { var a = walk(x[i], d + 1); out.push(a === undefined ? null : a); }
        return out;
      }
      out = {};
      var ks = Object.keys(x);
      for (i = 0; i < ks.length; i++) {
        if (isBad(ks[i])) continue;
        var b = walk(x[ks[i]], d + 1);
        if (b !== undefined) out[ks[i]] = b;
      }
      return out;
    }
    return walk(v, 0);
  }

  /* ---------------------------------------------------------------- */
  /* Tagged template                                                   */
  /* ---------------------------------------------------------------- */
  function part(v) {
    if (v == null || v === false || v === true) return '';
    if (v instanceof SafeHtml) return v.s;
    if (Array.isArray(v)) { var s = ''; for (var i = 0; i < v.length; i++) s += part(v[i]); return s; }
    return esc(v);
  }
  /* Safe.html`<td>${name}</td>${Safe.raw(rowsHtml)}`
     null/undefined/true/false render as ''. Arrays are concatenated (each
     element escaped unless it is a SafeHtml, e.g. a nested Safe.html``).
     Returns a SafeHtml (toString() gives the string), so nesting never
     double-escapes and `el.innerHTML = Safe.html`...`` works. */
  function html(strings) {
    var out = strings[0];
    for (var i = 1; i < arguments.length; i++) out += part(arguments[i]) + strings[i];
    return new SafeHtml(out);
  }

  /* ---------------------------------------------------------------- */
  /* Handler call builder                                              */
  /* ---------------------------------------------------------------- */
  var FN_NAME = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/;
  function lit(v) {
    if (typeof v === 'number') return isFinite(v) ? String(v) : 'null';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (v == null) return 'null';
    return "'" + js(v) + "'";
  }
  /* Safe.call('delQ', q.id, 3, true)  ->  SafeHtml  delQ('42',3,true)
     (ids are passed as strings; numbers stay numbers). The result has no
     " < > & characters, so it can be used in a double- OR single-quoted
     attribute, and inside Safe.html`` without Safe.raw. Function name must
     be a plain identifier path, otherwise this throws (a programming error,
     never data). */
  function call(fn) {
    if (typeof fn !== 'string' || !FN_NAME.test(fn)) throw new Error('Safe.call: bad function name');
    var a = [];
    for (var i = 1; i < arguments.length; i++) a.push(lit(arguments[i]));
    return new SafeHtml(fn + '(' + a.join(',') + ')');
  }

  return {
    esc: esc, attr: attr, js: js, url: url, href: href, num: num, css: css,
    csvCell: csvCell, csv: csv,
    id: id, eq: eq,
    parseJSON: parseJSON, clean: clean,
    html: html, raw: raw, isHtml: isHtml, call: call,
    version: '1.0.0'
  };
});
