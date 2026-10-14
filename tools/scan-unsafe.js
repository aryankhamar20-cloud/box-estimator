#!/usr/bin/env node
/*
 * Box Estimator - unsafe-output scanner (read-only, no dependencies, Node 14+).
 *
 *   node tools/scan-unsafe.js                  scan js/*.js, write docs/SECURITY_WORKLIST.md
 *   node tools/scan-unsafe.js --no-write       only print the summary
 *   node tools/scan-unsafe.js --max-unsafe 0   exit 1 when UNSAFE count is above N (gate)
 *   node tools/scan-unsafe.js --src a.js,b.js  scan these files instead of js/*.js
 *   node tools/scan-unsafe.js --out file.md    worklist path
 *   node tools/scan-unsafe.js --include-dev    also scan js/dev-seed.js, js/safe.js and js/templates-safe.js (the helper libraries)
 *   node tools/scan-unsafe.js --json           machine readable findings on stdout
 *
 * What it finds (a "finding" = one place where data can reach a dangerous sink):
 *   html    ${expr} / "+expr+" that lands in HTML text or an attribute of a string
 *           or template literal that builds markup
 *   handler same, but inside an inline on*="..." handler (bare argument or inside a JS string)
 *   url     inside href / src / action ... (needs a scheme allow-list)
 *   style   inside style="..." (needs Safe.css / numeric)
 *   sink    el.innerHTML = X / outerHTML / insertAdjacentHTML(pos, X) where X is not a markup literal
 *   write   document.write / writeln (print popups)
 *   eval    eval(), new Function(), setTimeout/setInterval with a string
 *   urlsink a.href = X, location = X, window.open(X) with a non-constant X
 *
 * Each finding is SAFE (escaped with the right helper for its context, numeric or constant),
 * UNSAFE (data in a context with no or the wrong protection) or REVIEW (cannot be decided
 * statically: pre-built HTML variables, unknown helper calls, numeric-looking fields).
 *
 * The scanner is deliberately tolerant: it never throws on odd code, it prefers REVIEW to
 * a wrong SAFE, and every decision carries a short reason so a human can overrule it.
 * Exit code is 0 unless --max-unsafe is given and exceeded.
 */
'use strict';
var fs = require('fs');
var path = require('path');

var ROOT = path.resolve(__dirname, '..');
var BS = String.fromCharCode(92);
var PH = String.fromCharCode(1);           /* placeholder fed to the HTML state machine */

/* ====================================================================== */
/* 1. Lexer: ids, numbers, strings (decoded), templates (with expression  */
/*    token arrays), regex, punctuation. Brackets get a match index `m`.   */
/* ====================================================================== */
var KW_BEFORE_REGEX = { 'return': 1, 'typeof': 1, 'case': 1, 'in': 1, 'of': 1, 'delete': 1, 'void': 1, 'new': 1, 'throw': 1, 'else': 1, 'do': 1, 'instanceof': 1 };

function decode(s) {
  if (s.indexOf(BS) < 0) return s;
  var o = '', i = 0, n = s.length;
  while (i < n) {
    var c = s[i];
    if (c !== BS) { o += c; i++; continue; }
    var d = s[i + 1]; i += 2;
    if (d === 'n') o += '\n';
    else if (d === 't') o += '\t';
    else if (d === 'r') o += '\r';
    else if (d === 'x') { o += String.fromCharCode(parseInt(s.substr(i, 2), 16) || 0); i += 2; }
    else if (d === 'u') {
      if (s[i] === '{') { var e = s.indexOf('}', i); o += String.fromCodePoint(parseInt(s.slice(i + 1, e), 16) || 0); i = e + 1; }
      else { o += String.fromCharCode(parseInt(s.substr(i, 4), 16) || 0); i += 4; }
    }
    else if (d === '\n') { /* line continuation */ }
    else if (d === '\r') { if (s[i] === '\n') i++; }
    else if (d === undefined) { /* trailing backslash */ }
    else o += d;
  }
  return o;
}

function lex(src) {
  var n = src.length;
  var starts = [0];
  for (var k = 0; k < n; k++) if (src.charCodeAt(k) === 10) starts.push(k + 1);
  function lineAt(pos) {
    var lo = 0, hi = starts.length - 1;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (starts[mid] <= pos) lo = mid; else hi = mid - 1; }
    return lo + 1;
  }

  function matchBrackets(toks) {
    var st = [];
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      if (t.t !== 'p') continue;
      if (t.v === '(' || t.v === '[' || t.v === '{') st.push(i);
      else if (t.v === ')' || t.v === ']' || t.v === '}') {
        if (st.length) { var o = st.pop(); toks[o].m = i; t.m = o; }
      }
    }
    /* unmatched openers: close at the end so ranges stay valid */
    st.forEach(function (o) { toks[o].m = toks.length; });
  }

  function run(i, inTpl) {
    var toks = [], depth = 0, prev = null;
    function push(t) { t.line = lineAt(t.pos); toks.push(t); prev = t; }
    function regexAllowed() {
      if (!prev) return true;
      if (prev.t === 'num' || prev.t === 'str' || prev.t === 'tpl' || prev.t === 're') return false;
      if (prev.t === 'id') return KW_BEFORE_REGEX[prev.v] === 1;
      if (prev.t === 'p') return !(prev.v === ')' || prev.v === ']' || prev.v === '}');
      return true;
    }
    while (i < n) {
      var c = src[i];
      if (c === ' ' || c === '\n' || c === '\t' || c === '\r') { i++; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { var e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
      if (c === '}' && inTpl && depth === 0) { matchBrackets(toks); return { toks: toks, i: i }; }
      if (c === '"' || c === "'") {
        var j = i + 1;
        while (j < n && src[j] !== c && src[j] !== '\n') { if (src[j] === BS) j++; j++; }
        push({ t: 'str', v: decode(src.slice(i + 1, j)), pos: i, end: j + 1 });
        i = j + 1; continue;
      }
      if (c === '`') {
        var parts = [], q = '', p0 = i, jj = i + 1;
        while (jj < n && src[jj] !== '`') {
          if (src[jj] === BS) { q += src.slice(jj, jj + 2); jj += 2; continue; }
          if (src[jj] === '$' && src[jj + 1] === '{') {
            parts.push({ q: decode(q) }); q = '';
            var r = run(jj + 2, true);
            parts.push({ e: r.toks, start: jj + 2, end: r.i });
            jj = r.i + 1; continue;
          }
          q += src[jj++];
        }
        parts.push({ q: decode(q) });
        push({ t: 'tpl', parts: parts, pos: p0, end: jj + 1 });
        i = jj + 1; continue;
      }
      if (c === '/' && regexAllowed()) {
        var j3 = i + 1, cls = false;
        while (j3 < n) {
          if (src[j3] === BS) { j3 += 2; continue; }
          if (src[j3] === '[') cls = true; else if (src[j3] === ']') cls = false;
          else if (src[j3] === '/' && !cls) break; else if (src[j3] === '\n') break;
          j3++;
        }
        j3++; while (j3 < n && /[a-z]/i.test(src[j3])) j3++;
        push({ t: 're', v: src.slice(i, j3), pos: i, end: j3 });
        i = j3; continue;
      }
      if (/[A-Za-z_$]/.test(c)) {
        var j4 = i + 1; while (j4 < n && /[\w$]/.test(src[j4])) j4++;
        push({ t: 'id', v: src.slice(i, j4), pos: i, end: j4 });
        i = j4; continue;
      }
      if (/[0-9]/.test(c)) {
        var j5 = i + 1; while (j5 < n && /[\w.]/.test(src[j5])) j5++;
        push({ t: 'num', v: src.slice(i, j5), pos: i, end: j5 });
        i = j5; continue;
      }
      if (c === '{' || c === '(' || c === '[') depth++;
      else if (c === '}' || c === ')' || c === ']') depth = Math.max(0, depth - 1);
      push({ t: 'p', v: c, pos: i, end: i + 1 });
      i++;
    }
    matchBrackets(toks);
    return { toks: toks, i: n };
  }
  return { toks: run(0, false).toks, lineAt: lineAt };
}

/* ====================================================================== */
/* 2. Small helpers on token arrays                                        */
/* ====================================================================== */
function isP(t, v) { return t && t.t === 'p' && t.v === v; }
function isId(t, v) { return t && t.t === 'id' && (v === undefined || t.v === v); }
function isOpen(t) { return t.t === 'p' && (t.v === '(' || t.v === '[' || t.v === '{'); }

/* Copy of arr[a..b) with bracket match indexes re-based (tokens are cloned, never shared). */
function sl(arr, a, b) {
  var n = arr.length;
  if (b === undefined) b = n;
  if (b < 0) b = n + b;
  if (a < 0) a = n + a;
  if (b > n) b = n;
  if (a < 0) a = 0;
  var out = [];
  for (var i = a; i < b; i++) {
    var t = arr[i];
    if (t.m == null) { out.push(t); continue; }
    var c = {}; for (var k in t) c[k] = t[k];
    if (isOpen(t)) c.m = (t.m < b) ? t.m - a : b - a;
    else c.m = (t.m >= a) ? t.m - a : null;
    out.push(c);
  }
  return out;
}

/* indices of top-level tokens (skipping bracket groups) matching pred */
function topIdx(toks, pred) {
  var out = [];
  for (var i = 0; i < toks.length; i++) {
    if (pred(toks[i], i)) out.push(i);
    if (isOpen(toks[i]) && toks[i].m != null) i = toks[i].m;
  }
  return out;
}

function stripParens(toks) {
  while (toks.length >= 2 && isP(toks[0], '(') && toks[0].m === toks.length - 1) toks = sl(toks, 1, -1);
  return toks;
}

function htmlishStr(s) {
  return /<\/?[A-Za-z!]/.test(s) ||
    /\s[a-zA-Z][\w:-]*=[\\]?["']/.test(s) ||
    /^["']\s*\/?>/.test(s) ||
    /^["']\s+[a-zA-Z-]+(=|\s|>)/.test(s);
}
function tokHtmlish(t) {
  if (t.t === 'str') return htmlishStr(t.v);
  if (t.t === 'tpl') return t.parts.some(function (p) { return p.q != null && htmlishStr(p.q); });
  return false;
}
/* does any string/template anywhere inside toks (recursively) look like markup? */
function hasHtml(toks) {
  for (var i = 0; i < toks.length; i++) {
    var t = toks[i];
    if (t.t === 'str' && htmlishStr(t.v)) return true;
    if (t.t === 'tpl') {
      for (var k = 0; k < t.parts.length; k++) {
        var p = t.parts[k];
        if (p.q != null && htmlishStr(p.q)) return true;
        if (p.e && hasHtml(p.e)) return true;
      }
    }
  }
  return false;
}

/* ====================================================================== */
/* 3. HTML state machine fed with the literal text of a chain              */
/* ====================================================================== */
var URL_ATTRS = { href: 1, src: 1, action: 1, formaction: 1, 'xlink:href': 1, poster: 1, background: 1, cite: 1, data: 1, srcset: 1, ping: 1 };
var RAW_TAGS = { script: 1, style: 1 };

function newState() { return { m: 'T', tag: '', an: '', q: '', js: null, jsEsc: false, dyn: false, buf: '', raw: '' }; }

function feed(st, text, stats) {
  for (var i = 0; i < text.length; i++) {
    var c = text[i];
    var ws = c === ' ' || c === '\n' || c === '\t' || c === '\r' || c === '\f';
    switch (st.m) {
      case 'T':
        if (c === '<') { st.m = 'LT'; }
        break;
      case 'LT':
        if (c === '/') st.m = 'CT';
        else if (c === '!') { st.m = 'BANG'; st.buf = ''; }
        else if (/[A-Za-z]/.test(c) || c === PH) { st.m = 'TN'; st.tag = c === PH ? '?' : c.toLowerCase(); }
        else st.m = (c === '<') ? 'LT' : 'T';
        break;
      case 'CT': if (c === '>') st.m = 'T'; break;
      case 'BANG':
        st.buf += c;
        if (st.buf === '--') st.m = 'CM';
        else if (c === '>') st.m = 'T';
        else if (st.buf.length >= 2) st.m = 'CT';
        break;
      case 'CM':
        st.buf = (st.buf + c).slice(-3);
        if (st.buf === '-->') { st.m = 'T'; st.buf = ''; }
        break;
      case 'TN':
        if (ws || c === '/') st.m = 'TG';
        else if (c === '>') endTag(st);
        else st.tag += c === PH ? '?' : c.toLowerCase();
        break;
      case 'TG':
        if (c === '>') endTag(st);
        else if (ws || c === '/') { /* stay */ }
        else { st.m = 'AN'; st.an = c === PH ? '?' : c.toLowerCase(); }
        break;
      case 'AN':
        if (c === '=') st.m = 'AV';
        else if (ws) st.m = 'AE';
        else if (c === '>') endTag(st);
        else if (c === '/') st.m = 'TG';
        else st.an += c === PH ? '?' : c.toLowerCase();
        break;
      case 'AE':
        if (ws) break;
        if (c === '=') st.m = 'AV';
        else if (c === '>') endTag(st);
        else { st.m = 'AN'; st.an = c.toLowerCase(); }
        break;
      case 'AV':
        if (ws) break;
        if (c === '"' || c === "'") { st.m = 'AQ'; st.q = c; st.js = null; st.jsEsc = false; st.dyn = false; enterAttr(st, stats); }
        else if (c === '>') endTag(st);
        else { st.m = 'AU'; st.dyn = (c === PH); enterAttr(st, stats); }
        break;
      case 'AQ':
        if (c === PH) st.dyn = true;
        if (/^on/.test(st.an)) {
          if (st.js) {
            if (st.jsEsc) st.jsEsc = false;
            else if (c === BS) st.jsEsc = true;
            else if (c === st.js) st.js = null;
            else if (c === st.q) { exitAttr(st, stats); st.m = 'TG'; }
          } else if (c === st.q) { exitAttr(st, stats); st.m = 'TG'; }
          else if (c === "'" || c === '"' || c === '`') st.js = c;
        } else if (c === st.q) { exitAttr(st, stats); st.m = 'TG'; }
        break;
      case 'AU':
        if (c === PH) st.dyn = true;
        if (ws) { exitAttr(st, stats); st.m = 'TG'; }
        else if (c === '>') { exitAttr(st, stats); endTag(st); }
        break;
      case 'RAW':
        st.buf = (st.buf + c.toLowerCase()).slice(-9);
        if (st.buf.slice(-('</' + st.raw).length) === '</' + st.raw) { st.m = 'CT'; st.buf = ''; }
        break;
    }
  }
}
function endTag(st) {
  if (RAW_TAGS[st.tag] === 1) { st.m = 'RAW'; st.raw = st.tag; st.buf = ''; }
  else st.m = 'T';
}
function enterAttr(st, stats) {
  if (!stats) return;
  if (st.an === 'style') stats.styleAttrs++;
}
function exitAttr(st, stats) {
  if (!stats) return;
  if (/^on[a-z]+$/.test(st.an)) { if (st.dyn) stats.handlersDynamic++; else stats.handlersConst++; }
}

/* context of a placeholder at the current state */
function ctxOf(st) {
  switch (st.m) {
    case 'T': case 'CT': case 'BANG': return { k: 'text' };
    case 'LT': case 'TN': return { k: 'tagname' };
    case 'TG': case 'AN': case 'AE': return { k: 'tag' };
    case 'AV': case 'AU': return { k: 'unquoted', an: st.an };
    case 'RAW': return { k: 'raw' };
    case 'CM': return { k: 'comment' };
    case 'AQ':
      if (/^on/.test(st.an)) return st.js ? { k: 'handler-str', an: st.an } : { k: 'handler-bare', an: st.an };
      if (URL_ATTRS[st.an] === 1) return { k: 'url', an: st.an };
      if (st.an === 'style') return { k: 'style', an: st.an };
      if (st.an === 'srcdoc') return { k: 'raw', an: st.an };
      return { k: 'attr', an: st.an };
  }
  return { k: 'text' };
}

/* ====================================================================== */
/* 4. Operand classification                                               */
/* ====================================================================== */
var ESC_FUNCS = { esc: 1, escH: 1, escA: 1, escHtml: 1, escapeHtml: 1, escAttr: 1, _esc: 1, htmlEsc: 1, 'Safe.esc': 1 };
var ATTR_FUNCS = { 'Safe.attr': 1 };
var JS_FUNCS = { 'Safe.js': 1 };
var URL_FUNCS = { 'Safe.url': 1, 'Safe.href': 1 };
var CSS_FUNCS = { 'Safe.css': 1 };
var HTML_FUNCS = { 'Safe.html': 1, 'Safe.raw': 1 };
var CALL_FUNCS = { 'Safe.call': 1 };
var NUM_FUNCS = {
  fmt: 1, fmtm: 1, fmt2: 1, fd: 1, round2: 1, fmtK: 1, fmtINR: 1, fmtMoney: 1, fmtNum: 1, inr: 1, Number: 1, parseInt: 1, parseFloat: 1, isNaN: 1, Boolean: 1,
  'Safe.num': 1, 'Math.round': 1, 'Math.floor': 1, 'Math.ceil': 1, 'Math.max': 1, 'Math.min': 1, 'Math.abs': 1,
  'Math.pow': 1, 'URL.createObjectURL': 1, 'Math.sqrt': 1, 'Math.random': 1, 'Date.now': 1, uid: 1, today: 1, now: 1, nowStr: 1, Date: 1
};
var NUM_METHODS = {
  toFixed: 1, toPrecision: 1, toLocaleString: 1, toLocaleDateString: 1, toLocaleTimeString: 1, toISOString: 1, toDateString: 1,
  toTimeString: 1, toUTCString: 1, indexOf: 1, lastIndexOf: 1, charCodeAt: 1, getTime: 1, getFullYear: 1, getMonth: 1, getDate: 1,
  getDay: 1, getHours: 1, getMinutes: 1, getSeconds: 1, localeCompare: 1, some: 1, every: 1, includes: 1, test: 1, reduce: 0
};
var TRANSPARENT_METHODS = {
  toString: 1, toUpperCase: 1, toLowerCase: 1, trim: 1, trimStart: 1, trimEnd: 1, slice: 1, substring: 1, substr: 1, padStart: 1,
  padEnd: 1, repeat: 1, replace: 1, replaceAll: 1, normalize: 1, charAt: 1, at: 1, concat: 1
};
var NUM_PROPS = { length: 1, size: 1, count: 1 };
/* identifier names that are loop counters / computed numbers by convention */
var NUM_IDENTS = { i: 1, j: 1, k: 1, n: 1, idx: 1, ix: 1, index: 1, ri: 1, bi: 1, qi: 1, pi: 1, ci: 1, ii: 1, len: 1, pct: 1, cnt: 1, count: 1, total: 1, sum: 1, pages: 1, page: 1, totalPages: 1, num: 1 };
/* field names that hold numbers when the data is well formed, strings when it is not */
var NUM_FIELDS = {
  qty: 1, rate: 1, price: 1, total: 1, final: 1, gst: 1, gstAmt: 1, sell: 1, cost: 1, margin: 1, amount: 1, amt: 1, paidAmt: 1,
  sub: 1, subtotal: 1, discount: 1, freight: 1, other: 1, kw: 1, pct: 1, percent: 1, voltage: 1, stock: 1, bomQty: 1, markup: 1,
  gstRate: 1, defaultDisc: 1, autoSaveInt: 1, creditLimit: 1, rcvd: 1, disc: 1, validity: 1, mrp: 1, net: 1, grand: 1, balance: 1, paid: 1, due: 1, count: 1, sno: 1, order: 1, seq: 1, num: 1, weight: 1, w: 1, h: 1
};
var HTMLVAR = /^(html|h|out|rows|body|tbody|thead|content|inner|cards|trs|tr|tds|cells|opts|options|items|list|buf|s|str|markup|frag|btns|buttons|tabs|footer|header|head|hdr|tbl|table|sections|blocks|chips|pills|badges|badge|lines|res|result)$|(Html|HTML|Rows|Opts|Options|Cells|Markup|Btns|Cards|Body)$/;

function pathText(toks) {            /* "a.b.c" when toks is exactly id(.id)* , else null */
  var s = '';
  for (var i = 0; i < toks.length; i++) {
    if (i % 2 === 0) { if (!isId(toks[i])) return null; s += toks[i].v; }
    else { if (!isP(toks[i], '.')) return null; s += '.'; }
  }
  return toks.length % 2 === 1 ? s : null;
}

function leaf(kind, text, extra) { var o = { kind: kind, text: text || '' }; if (extra) for (var k in extra) o[k] = extra[k]; return o; }

function leavesOf(toks, env) {
  toks = stripParens(toks);
  if (!toks.length) return [leaf('const')];

  /* ternary */
  var q = topIdx(toks, function (t, i) {
    return isP(t, '?') && !isP(toks[i + 1], '?') && !isP(toks[i + 1], '.') && !isP(toks[i - 1], '?');
  });
  if (q.length) {
    var qi = q[0], depth = 0, ci = -1;
    var cols = topIdx(toks, function (t, i) { return i > qi && isP(t, ':'); });
    var qs = q.filter(function (x) { return x > qi; });
    /* pair the first ':' that is not consumed by a nested '?' */
    ci = cols.length > qs.length ? cols[qs.length] : (cols.length ? cols[cols.length - 1] : -1);
    if (ci > 0) return leavesOf(sl(toks, qi + 1, ci), env).concat(leavesOf(sl(toks, ci + 1), env));
    return leavesOf(sl(toks, qi + 1), env);
  }
  /* || ?? */
  var orIdx = topIdx(toks, function (t, i) { return (isP(t, '|') && isP(toks[i + 1], '|')) || (isP(t, '?') && isP(toks[i + 1], '?')); });
  if (orIdx.length) {
    var res = [], prevI = 0;
    orIdx.concat([toks.length]).forEach(function (ix) { res = res.concat(leavesOf(sl(toks, prevI, ix), env)); prevI = ix + 2; });
    return res;
  }
  /* && : value is the right side (left side only gates) */
  var andIdx = topIdx(toks, function (t, i) { return isP(t, '&') && isP(toks[i + 1], '&'); });
  if (andIdx.length) return leavesOf(sl(toks, andIdx[andIdx.length - 1] + 2), env);
  /* comparison / negation => boolean */
  if (topIdx(toks, function (t, i) {
    return (isP(t, '=') && isP(toks[i + 1], '=')) || (isP(t, '!') && isP(toks[i + 1], '=')) ||
      isP(t, '<') || isP(t, '>') || (i === 0 && isP(t, '!'));
  }).length) return [leaf('num', '', { why: 'boolean' })];
  if (isId(toks[0], 'typeof')) return [leaf('const')];
  /* + */
  var plus = topIdx(toks, function (t, i) { return isP(t, '+') && i > 0 && !isP(toks[i - 1], '+') && !isP(toks[i + 1], '+'); });
  if (plus.length) {
    var parts2 = [], pp = 0;
    plus.concat([toks.length]).forEach(function (ix) { parts2.push(sl(toks, pp, ix)); pp = ix + 1; });
    if (parts2.some(function (o) { return o.length === 1 && tokHtmlish(o[0]); })) {
      return [leaf('composed', '', { why: 'string chain that builds markup (its parts are classified on their own)' })];
    }
    var r2 = [], p2 = 0;
    plus.concat([toks.length]).forEach(function (ix) { r2 = r2.concat(leavesOf(sl(toks, p2, ix), env)); p2 = ix + 1; });
    return r2;
  }
  if (isP(toks[0], '+') || (isP(toks[0], '-') && toks.length > 1)) return [leaf('num', '', { why: 'unary +/-' })];
  /* arithmetic */
  if (topIdx(toks, function (t, i) {
    return i > 0 && t.t === 'p' && (t.v === '*' || t.v === '/' || t.v === '%' ||
      (t.v === '-' && (toks[i - 1].t === 'id' || toks[i - 1].t === 'num' || isP(toks[i - 1], ')') || isP(toks[i - 1], ']'))));
  }).length) return [leaf('num', '', { why: 'arithmetic' })];

  if (toks.length === 1) {
    var t = toks[0];
    if (t.t === 'str' || t.t === 're') return [leaf('const')];
    if (t.t === 'num') return [leaf('num')];
    if (t.t === 'tpl') {
      if (tokHtmlish(t)) return [leaf('composed', '', { why: 'template literal that builds markup (its parts are classified on their own)' })];
      var lv = [];
      t.parts.forEach(function (p) { if (p.e) lv = lv.concat(leavesOf(p.e, env)); });
      return lv.length ? lv : [leaf('const')];
    }
    if (t.t === 'id') {
      var nm = t.v;
      if (nm === 'true' || nm === 'false' || nm === 'null' || nm === 'undefined') return [leaf('const')];
      var rs = env.resolve ? env.resolve(t) : null;
      if (rs && rs.k === 'derive') {
        env.seen = env.seen || {};
        if (!env.seen[rs.key] && (env.depth || 0) < 5) {
          env.seen[rs.key] = 1; env.depth = (env.depth || 0) + 1;
          var dl = [];
          rs.rhs.forEach(function (r) { dl = dl.concat(leavesOf(r, env)); });
          if (rs.htmlToo) dl.push(leaf('composed', nm, { why: 'also assigned markup' }));
          env.depth--; delete env.seen[rs.key];
          if (dl.length) return dl.map(function (l) { return l.text ? l : leaf(l.kind, nm, l); });
        }
        rs = null;
      }
      if (rs && rs.k === 'const') return [leaf('const', nm)];
      if (rs && rs.k === 'param' && NUM_IDENTS[nm] !== 1) return [leaf('param', nm)];
      if (rs && rs.k === 'composed') return [leaf('composed', nm, { why: 'variable built only from markup chains (their parts are classified where built)' })];
      if (NUM_IDENTS[nm] === 1) return [leaf('num', nm, { why: 'counter-like name' })];
      if (NUM_FIELDS[nm] === 1) return [leaf('numfield', nm)];
      if (HTMLVAR.test(nm)) return [leaf('htmlvar', nm)];
      return [leaf('data', nm)];
    }
    return [leaf('data', '')];
  }

  /* new X(...) */
  if (isId(toks[0], 'new')) {
    return [leaf(toks[1] && (toks[1].v === 'Date' || toks[1].v === 'Intl') ? 'num' : 'data', toks[1] ? toks[1].v : '')];
  }
  if (isId(toks[0], 'await')) return [leaf('data', 'await')];

  /* tagged template  Safe.html`...` */
  var last = toks[toks.length - 1];
  if (last.t === 'tpl' && toks.length >= 2) {
    var tag = pathText(sl(toks, 0, -1));
    if (tag === 'Safe.html') return [leaf('html', tag)];
    return [leaf('unknownCall', tag || 'tagged template')];
  }

  /* call */
  if (isP(last, ')')) {
    var open = last.m, callee = sl(toks, 0, open), inner = sl(toks, open + 1, toks.length - 1);
    var full = pathText(callee);
    if (full) {
      if (ESC_FUNCS[full] === 1) return [leaf('esc', full)];
      if (ATTR_FUNCS[full] === 1) return [leaf('attr', full)];
      if (JS_FUNCS[full] === 1) return [leaf('js', full)];
      if (URL_FUNCS[full] === 1) return [leaf('url', full)];
      if (CSS_FUNCS[full] === 1) return [leaf('css', full)];
      if (HTML_FUNCS[full] === 1) return [leaf('html', full)];
      if (CALL_FUNCS[full] === 1) return [leaf('jscall', full)];
      if (NUM_FUNCS[full] === 1) return [leaf('num', full)];
      if (full === 'String') return leavesOf(inner, env);
      if (full === 'Safe.id') return [leaf('data', full, { idWrap: true })];
      if (full.indexOf('.') < 0 && env.htmlFns[full]) return [leaf('composed', full, { why: 'returns markup; its own interpolations are classified in ' + full })];
    }
    /* method call: receiver.method(...) */
    var m = callee.length >= 3 && isId(callee[callee.length - 1]) && isP(callee[callee.length - 2], '.') ? callee[callee.length - 1].v : null;
    if (m) {
      var recv = sl(callee, 0, callee.length - 2);
      if (m === 'join') {
        if (hasHtml(toks)) return [leaf('composed', 'join', { why: '.join() of markup built in a callback (classified there)' })];
        return [leaf('data', recv.length ? srcOf(recv, env) : 'join', { why: '.join() of data' })];
      }
      if (NUM_METHODS[m] === 1) return [leaf('num', m)];
      if (TRANSPARENT_METHODS[m] === 1) return recv.length ? leavesOf(recv, env) : [leaf('data', m)];
      if (m === 'map' || m === 'filter' || m === 'sort' || m === 'reverse') return [leaf('data', m)];
      return [leaf('unknownCall', srcOf(callee, env))];
    }
    if (callee.length === 1 && isId(callee[0])) return [leaf('unknownCall', callee[0].v)];
    return [leaf('unknownCall', srcOf(callee, env))];
  }
  /* index access  a[b] */
  if (isP(last, ']')) return [leaf('data', srcOf(toks, env))];
  /* property access  a.b.c */
  if (isId(last) && isP(toks[toks.length - 2], '.')) {
    var prop = last.v;
    if (NUM_PROPS[prop] === 1) return [leaf('num', prop)];
    if (NUM_FIELDS[prop] === 1) return [leaf('numfield', srcOf(toks, env))];
    var isId_ = prop === 'id' || /Id$/.test(prop);
    return [leaf('data', srcOf(toks, env), { isIdField: isId_ })];
  }
  return [leaf('data', srcOf(toks, env))];
}

function srcOf(toks, env) {
  if (!toks.length) return '';
  var s = env.src.slice(toks[0].pos, toks[toks.length - 1].end).replace(/\s+/g, ' ');
  return s.length > 90 ? s.slice(0, 87) + '...' : s;
}

/* Judge one leaf in one context. Returns {s: 'SAFE'|'UNSAFE'|'REVIEW', why, fix} */
function judge(lf, ctx, env) {
  var k = lf.kind, c = ctx.k, x = (env && env.opText && env.opText.length <= 40) ? env.opText : (lf.text || 'expr');
  var FIX = {
    text: 'Safe.esc(' + x + ')', attr: 'Safe.attr(' + x + ')', 'handler-str': 'Safe.js(' + x + ')',
    'handler-bare': "Safe.call('fn', " + x + ')  (or quote it: \'${Safe.js(' + x + ')}\')',
    url: 'Safe.href(' + x + ')  (logo/doc data URLs: Safe.href(' + x + ', {data:true}))', style: 'Safe.css(' + x + ') or Safe.num(' + x + ")+'px'",
    unquoted: 'quote the attribute and use Safe.attr(' + x + ')', tag: 'whitelist the value (never data in a tag)',
    tagname: 'whitelist the value', raw: 'move data out of <script>/<style>/srcdoc', comment: 'drop it'
  };
  var fix = FIX[c] || FIX.text;
  var SAFE = { s: 'SAFE' };
  function bad(why, f) { return { s: 'UNSAFE', why: why, fix: f || fix }; }
  function rev(why, f) { return { s: 'REVIEW', why: why, fix: f || fix }; }

  if (k === 'const') return SAFE;
  if (k === 'num') {
    return SAFE;
  }
  if (c === 'raw' || c === 'tag' || c === 'tagname' || c === 'comment') {
    if (k === 'composed' || k === 'html') return rev('markup placed in ' + c + ' context');
    return bad('data in ' + c + ' context (no escaping can make this safe)');
  }
  switch (k) {
    case 'composed': case 'html':
      if (c === 'text') return SAFE;
      return rev('markup fragment placed inside ' + c + ' context');
    case 'esc':
      if (c === 'text' || c === 'attr') return SAFE;
      if (c === 'handler-str') return bad('esc() output is HTML-decoded before JS parses the handler: ' + "');alert(1);('" + ' breaks out (S2)', fix);
      if (c === 'handler-bare') return bad('esc() does not make a value a safe JS argument', fix);
      if (c === 'url') return rev('escaped but the scheme is not checked (javascript:)', fix);
      if (c === 'style') return rev('escaped for the attribute, but CSS values can still be abused', fix);
      if (c === 'unquoted') return bad('unquoted attribute: esc() does not escape spaces', fix);
      return rev('esc() in ' + c + ' context');
    case 'attr':
      if (c === 'text' || c === 'attr' || c === 'style') return SAFE;
      if (c === 'handler-str' || c === 'handler-bare') return bad('attribute escaping is undone by HTML decoding before JS runs', fix);
      if (c === 'url') return rev('scheme not checked', fix);
      return rev('Safe.attr in ' + c + ' context');
    case 'js':
      if (c === 'handler-str') return SAFE;
      if (c === 'text' || c === 'attr') return SAFE;
      if (c === 'handler-bare') return rev('Safe.js output needs surrounding quotes in a handler argument', "Safe.call('fn', value)");
      return rev('Safe.js in ' + c + ' context');
    case 'url':
      if (c === 'url' || c === 'text' || c === 'attr') return SAFE;
      return rev('Safe.url in ' + c + ' context');
    case 'css':
      if (c === 'style' || c === 'text' || c === 'attr') return SAFE;
      return rev('Safe.css in ' + c + ' context');
    case 'jscall':
      if (c === 'handler-bare' || c === 'attr' || c === 'text') return SAFE;
      return bad('Safe.call builds a complete call, not a string argument');
    case 'param':
      return rev('function parameter "' + x + '": the caller decides whether it is data or markup; escape here unless every caller passes markup', fix);
    case 'numfield':
      return rev('numeric field; a string value (import / API) is not escaped here', 'Safe.num(' + x + ') or fmt(' + x + ')');
    case 'htmlvar':
      if (c === 'text') return rev('pre-built markup variable "' + x + '": verify every place that builds it escapes', 'make sure its builder uses Safe.html / Safe.esc');
      return bad('markup variable "' + x + '" in ' + c + ' context');
    case 'unknownCall':
      if (c === 'text') return rev('helper "' + x + '" return value not known to be escaped or numeric');
      return rev('helper "' + x + '" return value in ' + c + ' context');
    case 'data':
      if (lf.idWrap) return bad('Safe.id is a String() cast, not an escape');
      if (c === 'handler-bare' && lf.isIdField) return bad('record id passed unquoted to a handler: an imported id like  1);alert(1)  executes (S3/D15)', "Safe.call('fn', " + x + ')');
      if (c === 'style') return rev('data in style attribute', fix);
      return bad(c === 'handler-str' ? 'unescaped data inside a JS string in an inline handler' : 'unescaped data in ' + (c === 'text' ? 'HTML text' : c === 'url' ? 'URL attribute' : c + ' context'));
  }
  return rev('unclassified');
}

var ORDER = { SAFE: 0, REVIEW: 1, UNSAFE: 2 };
function judgeOperand(toks, ctx, env) {
  env.opText = srcOf(toks, env);
  var lvs = leavesOf(toks, env), worst = { s: 'SAFE', why: lvs.every(function (l) { return l.kind === 'const'; }) ? 'constant' : 'ok' };
  var kinds = {};
  lvs.forEach(function (lf) {
    kinds[lf.kind] = 1;
    var j = judge(lf, ctx, env);
    if (ORDER[j.s] > ORDER[worst.s]) worst = j;
  });
  worst.kinds = Object.keys(kinds);
  return worst;
}

/* ====================================================================== */
/* 5. Walk a token array: find units (+ chains), sinks, eval, write        */
/* ====================================================================== */
var STMT_KW = { 'return': 1, 'var': 1, 'let': 1, 'const': 1, 'case': 1, 'throw': 1, 'else': 1, 'do': 1, 'async': 1, 'await': 0, 'default': 1 };
var CTRL_KW = { 'if': 1, 'for': 1, 'while': 1, 'switch': 1, 'catch': 1, 'with': 1 };
var NOT_START = { 'in': 1, 'instanceof': 1, 'of': 1 };

function Scanner(file, src) {
  this.file = file;
  this.src = src;
  var lx = lex(src);
  this.toks = lx.toks;
  this.lineAt = lx.lineAt;
  this.findings = [];
  this.stats = { handlersConst: 0, handlersDynamic: 0, styleAttrs: 0, innerHTMLliteral: 0, innerHTMLother: 0, documentWrite: 0, evalLike: 0, tpl: 0 };
  this.fnRanges = [];
  this.env = { src: src, htmlFns: {}, vars: {}, cbConst: [] };
  var self = this;
  this.env.resolve = function (tok) { return self.resolveIdent(tok); };
}

/* ---- variable table: how is each name assigned inside its function? ---- */
Scanner.prototype.collectAssignments = function () {
  var self = this, vars = this.env.vars, cb = this.env.cbConst;
  function rec(key, cls, rhs) {
    var o = vars[key] || (vars[key] = { html: 0, cst: 0, other: 0, param: 0, rhs: [] });
    o[cls]++;
    if (rhs && cls === 'other') o.rhs.push(rhs);
  }
  function plainConst(rhs) {
    if (!rhs.length) return false;
    for (var i = 0; i < rhs.length; i++) {
      var t = rhs[i];
      if (t.t === 'str' || t.t === 'num') continue;
      if (t.t === 'tpl' && t.parts.every(function (p) { return p.q != null; })) continue;
      if (t.t === 'id' && (t.v === 'true' || t.v === 'false' || t.v === 'null' || t.v === 'undefined')) continue;
      if (t.t === 'p' && (t.v === '+' || t.v === '-')) continue;
      return false;
    }
    return true;
  }
  function params(group, toks, fnPos) {
    /* names declared by a ( ... ) parameter list */
    var key = self.fnAt(fnPos);
    for (var k = 1; k < group.length; k++) {
      var x = group[k];
      if (x.t === 'id' && (isP(group[k - 1], '(') || isP(group[k - 1], ',') || isP(group[k - 1], '.'))) rec(key + '::' + x.v, 'param');
    }
  }
  function visit(toks) {
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      if (t.t === 'tpl') { t.parts.forEach(function (p) { if (p.e) visit(p.e); }); continue; }
      /* parameters:  function [name](a,b)   (a,b) =>   a =>   catch (e) */
      if (isId(t, 'function')) {
        var po = isId(toks[i + 1]) ? i + 2 : i + 1;
        if (isP(toks[po], '(') && toks[po].m != null) params(sl(toks, po, toks[po].m + 1), toks, toks[po].pos);
      } else if (isP(t, ')') && isP(toks[i + 1], '=') && isP(toks[i + 2], '>') && t.m != null) {
        params(sl(toks, t.m, i + 1), toks, t.pos);
      } else if (isId(t) && isP(toks[i + 1], '=') && isP(toks[i + 2], '>')) {
        rec(self.fnAt(t.pos) + '::' + t.v, 'param');
      }
      /* [ 'a','b' ].map(function(s){...})  : s is one of the constants */
      if (isP(t, '[') && t.m != null && isP(toks[t.m + 1], '.') && isId(toks[t.m + 2]) && /^(map|forEach|filter|some|every)$/.test(toks[t.m + 2].v) && isP(toks[t.m + 3], '(')) {
        var inner = sl(toks, i + 1, t.m);
        var allStr = inner.length > 0 && inner.every(function (x) { return x.t === 'str' || x.t === 'num' || isP(x, ','); });
        if (allStr) {
          var cbOpen = t.m + 3, cbClose = toks[cbOpen].m, nm = null;
          if (isId(toks[cbOpen + 1], 'function') && isP(toks[cbOpen + 2], '(') && isId(toks[cbOpen + 3])) nm = toks[cbOpen + 3].v;
          else if (isId(toks[cbOpen + 1]) && isP(toks[cbOpen + 2], '=') && isP(toks[cbOpen + 3], '>')) nm = toks[cbOpen + 1].v;
          else if (isP(toks[cbOpen + 1], '(') && isId(toks[cbOpen + 2])) nm = toks[cbOpen + 2].v;
          if (nm && cbClose != null && toks[cbClose]) cb.push({ name: nm, start: toks[cbOpen].pos, end: toks[cbClose].pos });
        }
      }
      if (t.t !== 'id' || isP(toks[i - 1], '.')) continue;
      var j = i + 1;
      if (isP(toks[j], '+') && isP(toks[j + 1], '=') && !isP(toks[j + 2], '=')) j += 2;
      else if (isP(toks[j], '=') && !isP(toks[j + 1], '=') && !isP(toks[j + 1], '>')) j += 1;
      else continue;
      var rhs = sl(toks, j, rhsEnd(toks, j));
      var callsHtmlFn = rhs.length >= 3 && isId(rhs[0]) && self.env.htmlFns[rhs[0].v] && isP(rhs[1], '(') && rhs[1].m === rhs.length - 1;
      var cls = (hasHtml(rhs) || callsHtmlFn) ? 'html' : plainConst(rhs) ? 'cst' : 'other';
      rec(self.fnAt(t.pos) + '::' + t.v, cls, rhs);
    }
  }
  visit(this.toks);
};

/* {k:'const'|'composed'|'param'|'derive', rhs:[token arrays]} or null for an identifier token */
Scanner.prototype.resolveIdent = function (tok) {
  var cb = this.env.cbConst;
  for (var i = 0; i < cb.length; i++) if (cb[i].name === tok.v && tok.pos >= cb[i].start && tok.pos <= cb[i].end) return { k: 'const' };
  var vars = this.env.vars;
  var key = this.fnAt(tok.pos) + '::' + tok.v;
  var o = vars[key];
  if (!o) {
    /* not assigned in this function: a global / outer variable. Merge every assignment of that name in the file,
       so a global that another function overwrites with data is not mistaken for a constant. */
    var merged = null;
    for (var k in vars) {
      if (k.slice(k.lastIndexOf('::') + 2) !== tok.v) continue;
      var v = vars[k];
      if (!merged) merged = { html: 0, cst: 0, other: 0, param: 0, rhs: [] };
      merged.html += v.html; merged.cst += v.cst; merged.other += v.other; merged.rhs = merged.rhs.concat(v.rhs);
    }
    key = '*::' + tok.v; o = merged;
  }
  if (!o) return null;
  if (o.param > 0) return { k: 'param' };
  if (o.other > 0) return { k: 'derive', key: key, rhs: o.rhs, htmlToo: o.html > 0 };
  if (o.html > 0) return { k: 'composed' };
  if (o.cst > 0) return { k: 'const' };
  return null;
};

Scanner.prototype.collectFunctions = function () {
  var toks = this.toks, ranges = this.fnRanges, self = this;
  function bodyAfter(i) {            /* i = index of '(' of params ; returns [openBrace, closeBrace] or null */
    var close = toks[i].m;
    if (close == null) return null;
    var j = close + 1;
    if (isP(toks[j], '=') && isP(toks[j + 1], '>')) j += 2;
    if (isP(toks[j], '{') && toks[j].m != null) return [j, toks[j].m];
    return null;
  }
  for (var i = 0; i < toks.length; i++) {
    var t = toks[i];
    var name = null, paren = -1;
    if (isId(t, 'function')) {
      if (isId(toks[i + 1]) && isP(toks[i + 2], '(')) { name = toks[i + 1].v; paren = i + 2; }
      else if (isP(toks[i + 1], '(')) {
        /* anonymous: name from  X = function(  /  X: function(  /  window.X = function( */
        var p = toks[i - 1];
        if ((isP(p, '=') && !isP(toks[i - 2], '=') ) || isP(p, ':')) { if (isId(toks[i - 2])) name = toks[i - 2].v; }
        paren = i + 1;
      }
    } else if (isId(t) && isP(toks[i + 1], '=') && !isP(toks[i + 2], '=') && !isP(toks[i + 2], '>')) {
      /* X = (a,b) => {  /  X = a => {  /  X = async (..) => { */
      var j = i + 2;
      if (isId(toks[j], 'async')) j++;
      if (isP(toks[j], '(') && toks[j].m != null && isP(toks[toks[j].m + 1], '=') && isP(toks[toks[j].m + 2], '>')) { name = t.v; paren = j; }
      else if (isId(toks[j]) && isP(toks[j + 1], '=') && isP(toks[j + 2], '>') && isP(toks[j + 3], '{')) {
        var b2 = toks[j + 3];
        ranges.push({ name: t.v, start: b2.pos, end: toks[b2.m] ? toks[b2.m].pos : self.src.length, a: j + 3, b: b2.m });
      }
    }
    if (paren >= 0) {
      var body = bodyAfter(paren);
      if (body && name) ranges.push({ name: name, start: toks[body[0]].pos, end: toks[body[1]] ? toks[body[1]].pos : self.src.length, a: body[0], b: body[1] });
    }
  }
  /* functions that return markup: body (nested included) has a markup string and a `return` */
  ranges.forEach(function (r) {
    var seg = toks.slice(r.a, r.b + 1);
    var hasRet = seg.some(function (t) { return isId(t, 'return'); });
    if (hasRet && hasHtml(seg)) self.env.htmlFns[r.name] = true;
  });
};

Scanner.prototype.fnAt = function (pos) {
  var best = null;
  for (var i = 0; i < this.fnRanges.length; i++) {
    var r = this.fnRanges[i];
    if (pos >= r.start && pos <= r.end && (!best || (r.end - r.start) < (best.end - best.start))) best = r;
  }
  return best ? best.name : '(top level)';
};

/* source text of the innermost named function around pos ('' at top level) */
Scanner.prototype.fnText = function (pos) {
  var best = null;
  for (var i = 0; i < this.fnRanges.length; i++) {
    var r = this.fnRanges[i];
    if (pos >= r.start && pos <= r.end && (!best || (r.end - r.start) < (best.end - best.start))) best = r;
  }
  return best ? this.src.slice(best.start, best.end) : '';
};

Scanner.prototype.add = function (kind, ctx, j, toks, extra) {
  var first = toks[0], lastT = toks[toks.length - 1];
  var pos = first ? first.pos : 0;
  var snip = first ? this.src.slice(first.pos, lastT.end).replace(/\s+/g, ' ') : '';
  if (snip.length > 110) snip = snip.slice(0, 107) + '...';
  var f = {
    file: this.file, line: first ? first.line : 0, fn: this.fnAt(pos), kind: kind, ctx: ctx ? ctx.k + (ctx.an ? ':' + ctx.an : '') : '',
    status: j.s, why: j.why || '', fix: j.fix || '', snippet: snip
  };
  if (extra) for (var k in extra) f[k] = extra[k];
  this.findings.push(f);
};

function valueEnd(t) { return t.t === 'id' || t.t === 'num' || t.t === 'str' || t.t === 'tpl' || isP(t, ')') || isP(t, ']'); }

/* index just after the expression that starts at `from` (stops at ; } , or an ASI newline) */
function rhsEnd(toks, from) {
  var k = from;
  while (k < toks.length) {
    var x = toks[k];
    if (isP(x, ';') || isP(x, '}') || isP(x, ',')) break;
    if (k > from) {
      var pv = toks[k - 1];
      if (x.line > pv.line && (x.t === 'id' || x.t === 'str' || x.t === 'tpl' || x.t === 'num') && !NOT_START[x.v] && valueEnd(pv)) break;
    }
    if (isOpen(x) && x.m != null) { k = x.m + 1; continue; }
    k++;
  }
  return k;
}

Scanner.prototype.walk = function (toks) {
  var self = this, n = toks.length;
  var ops = [], cs = -1, ce = -1;

  function pushTok(i) { if (cs < 0) cs = i; ce = i + 1; }
  function endOperand() { ops.push(cs < 0 ? null : [cs, ce]); cs = -1; ce = -1; }
  function endUnit() {
    endOperand();
    if (ops.some(function (r) { return r; })) self.unit(toks, ops);
    ops = [];
  }

  for (var i = 0; i < n; i++) {
    var t = toks[i];

    if (t.t === 'id') self.detect(toks, i);

    if (t.t === 'tpl') {
      self.stats.tpl++;
      t.parts.forEach(function (p) { if (p.e) self.walk(p.e); });
    }

    if (isOpen(t) && t.m != null) {
      var close = Math.min(t.m, n - 1);
      if (t.v === '{') {                       /* block or object literal ends the expression */
        endUnit();
        self.walk(sl(toks, i + 1, close));
        i = close;
        continue;
      }
      self.walk(sl(toks, i + 1, close));
      if (t.v === '(' && cs >= 0 && ce === i && ce - cs === 1 && isId(toks[cs]) && CTRL_KW[toks[cs].v] === 1) {
        cs = -1; ce = -1; i = close; continue;   /* if (...) / for (...) / while (...) */
      }
      pushTok(i); pushTok(close);
      i = close;
      continue;
    }

    if (t.t === 'p') {
      var v = t.v;
      if (v === '?' && (isP(toks[i + 1], '.') || isP(toks[i + 1], '?') || isP(toks[i - 1], '?'))) { pushTok(i); continue; }
      if ((v === '&' && (isP(toks[i + 1], '&') || isP(toks[i - 1], '&'))) || (v === '|' && (isP(toks[i + 1], '|') || isP(toks[i - 1], '|')))) { pushTok(i); continue; }
      if (v === ';' || v === ',' || v === '=' || v === '?' || v === ':' || v === '<' || v === '>' || v === '!' || v === '&' || v === '|') { endUnit(); continue; }
      if (v === '+') {
        if (isP(toks[i + 1], '+') || isP(toks[i - 1], '+')) { pushTok(i); continue; }
        if (isP(toks[i + 1], '=')) { endUnit(); i++; continue; }
        if (cs < 0 && ops.length === 0) { pushTok(i); continue; }      /* unary plus */
        endOperand();
        continue;
      }
      pushTok(i);
      continue;
    }

    if (t.t === 'id') {
      if (STMT_KW[t.v] === 1) { endUnit(); continue; }
      if (CTRL_KW[t.v] === 1 && isP(toks[i + 1], '(')) { endUnit(); pushTok(i); continue; }
      if (t.v === 'function') { endUnit(); if (isId(toks[i + 1])) i++; continue; }
    }
    /* ASI: a new value starting on a later line right after a complete value */
    if (cs >= 0 && (t.t === 'id' || t.t === 'str' || t.t === 'tpl' || t.t === 'num') && !(t.t === 'id' && NOT_START[t.v])) {
      var pv = toks[ce - 1];
      if (valueEnd(pv) && t.line > pv.line && !(isId(pv) && (pv.v === 'typeof' || pv.v === 'new' || pv.v === 'void' || pv.v === 'delete'))) endUnit();
    }
    pushTok(i);
  }
  endUnit();
};

/* a unit = operands joined by '+' ; classify if it builds markup */
Scanner.prototype.unit = function (toks, ranges) {
  var self = this;
  var ops = [];
  ranges.forEach(function (r) { if (r) ops.push(sl(toks, r[0], r[1])); });
  if (!ops.length) return;
  var html = ops.some(function (o) { return o.length === 1 && tokHtmlish(o[0]); });
  if (!html) return;
  var st = newState();
  ops.forEach(function (o) {
    if (o.length === 1 && o[0].t === 'str') { feed(st, o[0].v, self.stats); return; }
    if (o.length === 1 && o[0].t === 'tpl') {
      o[0].parts.forEach(function (p) {
        if (p.q != null) feed(st, p.q, self.stats);
        else { self.interp(p.e, st); feed(st, PH, self.stats); }
      });
      return;
    }
    self.interp(o, st);
    feed(st, PH, self.stats);
  });
};

Scanner.prototype.interp = function (toks, st) {
  if (!toks.length) return;
  var ctx = ctxOf(st);
  var j = judgeOperand(toks, ctx, this.env);
  var kind = ctx.k === 'handler-str' || ctx.k === 'handler-bare' ? 'handler' : ctx.k === 'url' ? 'url' : ctx.k === 'style' ? 'style' : 'html';
  this.add(kind, ctx, j, toks);
};

function isConstStr(arr) { return arr.length === 1 && arr[0].t === 'str'; }

/* sinks: innerHTML, insertAdjacentHTML, document.write, eval, Function, setTimeout(string), url sinks */
Scanner.prototype.detect = function (toks, i) {
  var t = toks[i], self = this, v = t.v, prev = toks[i - 1], open = toks[i + 1];
  var callArgs = function () { return (open && isP(open, '(') && open.m != null) ? sl(toks, i + 2, open.m) : null; };

  if ((v === 'innerHTML' || v === 'outerHTML') && isP(prev, '.')) {
    var a = i + 1;
    if (isP(toks[a], '+') && isP(toks[a + 1], '=')) a += 2;
    else if (isP(toks[a], '=') && !isP(toks[a + 1], '=')) a += 1;
    else return;
    var rhs = sl(toks, a, rhsEnd(toks, a));
    if (!rhs.length) return;
    if (rhs.some(tokHtmlish) || isConstStr(rhs) || (rhs.length === 1 && rhs[0].t === 'tpl')) { self.stats.innerHTMLliteral++; return; }
    self.stats.innerHTMLother++;
    self.add('sink', { k: 'text', an: v }, judgeOperand(rhs, { k: 'text' }, self.env), rhs);
    return;
  }
  if (v === 'insertAdjacentHTML' && isP(prev, '.')) {
    var args = callArgs();
    if (!args) return;
    var comma = topIdx(args, function (x) { return isP(x, ','); });
    var arg2 = comma.length ? sl(args, comma[0] + 1) : [];
    if (arg2.length && !isConstStr(arg2) && !arg2.some(tokHtmlish) && !(arg2.length === 1 && arg2[0].t === 'tpl')) {
      self.stats.innerHTMLother++;
      self.add('sink', { k: 'text', an: v }, judgeOperand(arg2, { k: 'text' }, self.env), arg2);
    } else self.stats.innerHTMLliteral++;
    return;
  }
  if ((v === 'write' || v === 'writeln') && isP(prev, '.') && isId(toks[i - 2], 'document')) {
    var wa = callArgs();
    if (!wa) return;
    self.stats.documentWrite++;
    self.add('write', { k: 'raw' }, { s: 'REVIEW', why: 'document.write into a same-origin popup (S6) and a CSP problem; interpolations inside are classified separately', fix: 'render the popup from print.html + postMessage, or a blob: URL' }, wa.length ? wa : [t]);
    return;
  }
  if (v === 'eval' && !isP(prev, '.')) {
    var ea = callArgs();
    if (!ea) return;
    self.stats.evalLike++;
    self.add('eval', null, isConstStr(ea)
      ? { s: 'REVIEW', why: 'eval of a constant string (still needs unsafe-eval in CSP)', fix: 'call the function directly' }
      : { s: 'UNSAFE', why: 'eval of a computed string: ids from data reach it (S3)', fix: 'dispatch through a lookup table of functions, never eval' }, ea.length ? ea : [t]);
    return;
  }
  if (v === 'Function' && !isP(prev, '.')) {
    var fa = callArgs();
    if (!fa) return;
    self.stats.evalLike++;
    self.add('eval', null, { s: 'UNSAFE', why: 'Function constructor compiles a string (needs unsafe-eval)', fix: 'remove' }, fa.length ? fa : [t]);
    return;
  }
  if ((v === 'setTimeout' || v === 'setInterval') && !isP(prev, '.')) {
    var sa = callArgs();
    if (!sa || !sa.length) return;
    var first = sa[0];
    if (first.t === 'str' || first.t === 'tpl') {
      self.stats.evalLike++;
      var cut = topIdx(sa, function (x) { return isP(x, ','); });
      var firstArg = cut.length ? sl(sa, 0, cut[0]) : sa;
      var constant = isConstStr(firstArg);
      self.add('eval', null, constant
        ? { s: 'REVIEW', why: v + ' with a constant string is eval', fix: 'pass a function' }
        : { s: 'UNSAFE', why: v + ' with a computed string is eval', fix: 'pass a function' }, firstArg);
    }
    return;
  }
  if (v === 'Blob' && isId(prev, 'new')) {
    var ba = callArgs();
    if (ba && ba.some(function (x) { return x.t === 'str' && /csv/i.test(x.v); })) {
      var ft = self.fnText(t.pos);
      var good = /Safe\.csv(Cell)?\s*\(/.test(ft);
      self.add('csv', null, good
        ? { s: 'SAFE', why: 'CSV built with Safe.csv' }
        : { s: 'UNSAFE', why: 'CSV cells are not neutralised: a value starting with = + - @ runs as a spreadsheet formula (S5)', fix: 'Safe.csv(rows, sep, {bom:true})' }, ba);
    }
    return;
  }
  if ((v === 'href' || v === 'src' || v === 'action') && isP(prev, '.') && isP(toks[i + 1], '=') && !isP(toks[i + 2], '=')) {
    var rr = sl(toks, i + 2, rhsEnd(toks, i + 2));
    if (rr.length && !isConstStr(rr)) {
      var jj = judgeOperand(rr, { k: 'url', an: v }, self.env);
      if (jj.s !== 'SAFE') jj = { s: 'REVIEW', why: 'URL assigned from a value: ' + jj.why, fix: 'Safe.url(value)' };
      self.add('urlsink', { k: 'url', an: v }, jj, rr);
    }
    return;
  }
  if (v === 'open' && isP(prev, '.') && isId(toks[i - 2], 'window')) {
    var oa = callArgs();
    if (!oa) return;
    var c1 = topIdx(oa, function (x) { return isP(x, ','); });
    var first2 = c1.length ? sl(oa, 0, c1[0]) : oa;
    if (first2.length && !isConstStr(first2)) {
      var jo = judgeOperand(first2, { k: 'url', an: 'open' }, self.env);
      if (jo.s !== 'SAFE') jo = { s: 'REVIEW', why: 'window.open(' + jo.why + ')', fix: 'Safe.url(value)' };
      self.add('urlsink', { k: 'url', an: 'open' }, jo, first2);
    }
  }
};

Scanner.prototype.run = function () {
  this.collectFunctions();
  this.collectAssignments();
  this.walk(this.toks);
  /* stable order, de-duplicate identical (line, snippet) */
  var seen = {};
  this.findings = this.findings.filter(function (f) {
    var key = f.file + ':' + f.line + ':' + f.kind + ':' + f.snippet + ':' + f.ctx;
    if (seen[key]) return false; seen[key] = 1; return true;
  });
  this.findings.sort(function (a, b) { return a.line - b.line; });
  return this;
};

function scanSource(src, file) { return new Scanner(file || 'input.js', src).run(); }

/* ====================================================================== */
/* 6. Reporting                                                            */
/* ====================================================================== */
function tally(findings) {
  var by = { SAFE: 0, REVIEW: 0, UNSAFE: 0 }, kinds = {}, fns = {};
  findings.forEach(function (f) {
    by[f.status]++;
    var k = kinds[f.kind] = kinds[f.kind] || { SAFE: 0, REVIEW: 0, UNSAFE: 0 };
    k[f.status]++;
    var fk = f.file + '::' + f.fn;
    var o = fns[fk] = fns[fk] || { file: f.file, fn: f.fn, SAFE: 0, REVIEW: 0, UNSAFE: 0, line: f.line };
    o[f.status]++;
    if (f.line < o.line) o.line = f.line;
  });
  return { by: by, kinds: kinds, fns: Object.keys(fns).map(function (k) { return fns[k]; }) };
}

function md(s) { return String(s).replace(/\|/g, '\\|').replace(/`/g, "'").replace(/\r?\n/g, ' '); }

function buildWorklist(results, tl, statsAll, srcLabel) {
  var o = [];
  o.push('# Security worklist (generated)');
  o.push('');
  o.push('Generated by `node tools/scan-unsafe.js` from ' + srcLabel + '. Do not edit by hand: re-run the tool.');
  o.push('A finding is one place where data can reach HTML, an inline handler, a URL, a style, `eval` or `document.write`.');
  o.push('The scanner is static and tolerant: **UNSAFE** means "no or wrong protection for this context", **REVIEW** means "cannot be decided without a human" (usually a pre-built HTML variable, an unknown helper, or a numeric-looking field), **SAFE** means escaped with the right helper for its context, numeric, or constant.');
  o.push('');
  o.push('## Summary');
  o.push('');
  o.push('| Status | Findings |');
  o.push('|---|---:|');
  o.push('| UNSAFE | ' + tl.by.UNSAFE + ' |');
  o.push('| REVIEW | ' + tl.by.REVIEW + ' |');
  o.push('| SAFE | ' + tl.by.SAFE + ' |');
  o.push('');
  o.push('| Kind | UNSAFE | REVIEW | SAFE |');
  o.push('|---|---:|---:|---:|');
  Object.keys(tl.kinds).sort().forEach(function (k) { o.push('| ' + k + ' | ' + tl.kinds[k].UNSAFE + ' | ' + tl.kinds[k].REVIEW + ' | ' + tl.kinds[k].SAFE + ' |'); });
  o.push('');
  o.push('### Strict-CSP debt (not XSS by itself, but blocks removing `unsafe-inline` / `unsafe-eval`)');
  o.push('');
  o.push('| Item | Count |');
  o.push('|---|---:|');
  o.push('| Inline `on*=` handlers with a constant body (seen in JS strings) | ' + statsAll.handlersConst + ' |');
  o.push('| Inline `on*=` handlers that interpolate data | ' + statsAll.handlersDynamic + ' |');
  o.push('| `style="..."` attributes written from JS | ' + statsAll.styleAttrs + ' |');
  o.push('| `eval` / `new Function` / string `setTimeout` | ' + statsAll.evalLike + ' |');
  o.push('| `document.write` | ' + statsAll.documentWrite + ' |');
  o.push('| `innerHTML`/`insertAdjacentHTML` fed by a markup literal (interpolations are in the lists below) | ' + statsAll.innerHTMLliteral + ' |');
  o.push('| `innerHTML`/`insertAdjacentHTML` fed by a variable or call (listed as kind `sink`) | ' + statsAll.innerHTMLother + ' |');
  o.push('');
  var top = tl.fns.filter(function (f) { return f.UNSAFE + f.REVIEW > 0; }).sort(function (a, b) { return (b.UNSAFE - a.UNSAFE) || (b.REVIEW - a.REVIEW); });
  o.push('## Functions by UNSAFE count');
  o.push('');
  o.push('| Function | File:line | UNSAFE | REVIEW | SAFE |');
  o.push('|---|---|---:|---:|---:|');
  top.forEach(function (f) { o.push('| `' + f.fn + '` | ' + f.file + ':' + f.line + ' | ' + f.UNSAFE + ' | ' + f.REVIEW + ' | ' + f.SAFE + ' |'); });
  o.push('');
  o.push('## Helper cheat-sheet (js/safe.js)');
  o.push('');
  o.push('| Context | Use |');
  o.push('|---|---|');
  o.push('| HTML text | `Safe.esc(x)` |');
  o.push('| Quoted attribute value | `Safe.attr(x)` |');
  o.push("| Inside `'...'` in `onclick=\"...\"` | `Safe.js(x)` (never `esc`) |");
  o.push("| Whole handler call | `${Safe.call('delQ', q.id)}` |");
  o.push('| `href` / `src` | `Safe.href(x)` (scheme allow-list) |');
  o.push('| `style` value | `Safe.css(x)` or `Safe.num(x)` |');
  o.push('| Number | `Safe.num(x)` or `fmt(x)` |');
  o.push('| Many parts | `Safe.html`...`` (auto-escapes, `Safe.raw` to opt out) |');
  o.push('| CSV | `Safe.csv(rows, sep, {bom:true})` |');
  o.push('');
  ['UNSAFE', 'REVIEW'].forEach(function (status) {
    var items = results.filter(function (f) { return f.status === status; });
    o.push('## ' + status + ' (' + items.length + ')');
    o.push('');
    var byFn = {}, order = [];
    items.forEach(function (f) { var k = f.file + '::' + f.fn; if (!byFn[k]) { byFn[k] = []; order.push(k); } byFn[k].push(f); });
    order.sort(function (a, b) { return (byFn[b].length - byFn[a].length) || byFn[a][0].line - byFn[b][0].line; });
    order.forEach(function (k) {
      var arr = byFn[k];
      o.push('### `' + arr[0].fn + '` (' + arr[0].file + ', ' + arr.length + ')');
      o.push('');
      o.push('| Line | Kind | Context | Snippet | Why | Suggested |');
      o.push('|---:|---|---|---|---|---|');
      arr.forEach(function (f) {
        o.push('| ' + f.line + ' | ' + f.kind + ' | ' + md(f.ctx) + ' | `' + md(f.snippet) + '` | ' + md(f.why) + ' | ' + md(f.fix) + ' |');
      });
      o.push('');
    });
  });
  o.push('## SAFE');
  o.push('');
  o.push(tl.by.SAFE + ' findings were classified SAFE and are not listed.');
  o.push('');
  return o.join('\n');
}

/* ====================================================================== */
/* 7. CLI                                                                  */
/* ====================================================================== */
function main(argv) {
  var opt = { maxUnsafe: null, write: true, out: path.join(ROOT, 'docs', 'SECURITY_WORKLIST.md'), src: null, dev: false, json: false };
  for (var i = 0; i < argv.length; i++) {
    var a = argv[i];
    if (a === '--max-unsafe') opt.maxUnsafe = parseInt(argv[++i], 10);
    else if (/^--max-unsafe=/.test(a)) opt.maxUnsafe = parseInt(a.split('=')[1], 10);
    else if (a === '--no-write') opt.write = false;
    else if (a === '--out') opt.out = path.resolve(argv[++i]);
    else if (a === '--src') opt.src = argv[++i].split(',');
    else if (a === '--include-dev') opt.dev = true;
    else if (a === '--json') opt.json = true;
    else if (a === '-h' || a === '--help') { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^\/\*\s?|^ \* ?/gm, '')); return 0; }
    else { console.error('unknown option ' + a); return 2; }
  }
  var files;
  if (opt.src) files = opt.src.map(function (f) { return path.resolve(f); });
  else {
    var dir = path.join(ROOT, 'js');
    files = fs.readdirSync(dir).filter(function (f) { return /\.js$/.test(f) && (opt.dev || (f !== 'dev-seed.js' && f !== 'safe.js' && f !== 'templates-safe.js')); }).sort().map(function (f) { return path.join(dir, f); });
  }
  var all = [], stats = { handlersConst: 0, handlersDynamic: 0, styleAttrs: 0, innerHTMLliteral: 0, innerHTMLother: 0, documentWrite: 0, evalLike: 0 };
  var labels = [];
  files.forEach(function (f) {
    var src = fs.readFileSync(f, 'utf8');
    var rel = path.relative(ROOT, f).replace(/\\/g, '/');
    if (rel.indexOf('..') === 0) rel = path.basename(f);
    var sc = scanSource(src, rel);
    all = all.concat(sc.findings);
    Object.keys(stats).forEach(function (k) { stats[k] += sc.stats[k]; });
    labels.push(rel + ' (' + src.split('\n').length + ' lines)');
  });
  var tl = tally(all);
  if (opt.json) { console.log(JSON.stringify({ counts: tl.by, kinds: tl.kinds, stats: stats, findings: all }, null, 1)); }
  else {
    console.log('Box Estimator unsafe-output scan: ' + labels.join(', '));
    console.log('  UNSAFE ' + tl.by.UNSAFE + '   REVIEW ' + tl.by.REVIEW + '   SAFE ' + tl.by.SAFE + '   (total ' + all.length + ')');
    console.log('  by kind:');
    Object.keys(tl.kinds).sort().forEach(function (k) { console.log('    ' + (k + '          ').slice(0, 10) + ' UNSAFE ' + tl.kinds[k].UNSAFE + '  REVIEW ' + tl.kinds[k].REVIEW + '  SAFE ' + tl.kinds[k].SAFE); });
    console.log('  CSP debt: inline handlers ' + stats.handlersConst + ' const + ' + stats.handlersDynamic + ' dynamic, style attrs ' + stats.styleAttrs + ', eval-like ' + stats.evalLike + ', document.write ' + stats.documentWrite + ', innerHTML(variable) ' + stats.innerHTMLother);
    console.log('  top functions by UNSAFE:');
    tl.fns.filter(function (f) { return f.UNSAFE > 0; }).sort(function (a, b) { return b.UNSAFE - a.UNSAFE; }).slice(0, 10)
      .forEach(function (f) { console.log('    ' + ('    ' + f.UNSAFE).slice(-4) + '  ' + f.fn + '  (' + f.file + ':' + f.line + ')'); });
  }
  if (opt.write) {
    fs.mkdirSync(path.dirname(opt.out), { recursive: true });
    fs.writeFileSync(opt.out, buildWorklist(all, tl, stats, labels.join(', ')));
    if (!opt.json) console.log('  worklist written: ' + path.relative(ROOT, opt.out).replace(/\\/g, '/'));
  }
  if (opt.maxUnsafe != null && !isNaN(opt.maxUnsafe) && tl.by.UNSAFE > opt.maxUnsafe) {
    console.log('FAIL: ' + tl.by.UNSAFE + ' UNSAFE findings > allowed ' + opt.maxUnsafe);
    return 1;
  }
  return 0;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));
module.exports = { scanSource: scanSource, lex: lex };
