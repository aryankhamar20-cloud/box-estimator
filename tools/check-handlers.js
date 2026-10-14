#!/usr/bin/env node
/*
 * Box Estimator - static checker (no dependencies, Node 14+).
 *
 *   node tools/check-handlers.js
 *
 * 1. Compiles every js/*.js with vm.Script (syntax errors).
 * 2. Extracts every inline on*="..." handler from index.html and from the
 *    string / template literals in js/*.js (plus CMD_ACTIONS style  fn:'x()'
 *    strings) and verifies that every function they call is defined at top
 *    level (function / var / let / const / window.x =) in js/*.js.
 * 3. Reports duplicate top-level function declarations.
 *
 * Exit code 0 = all good, 1 = at least one finding.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.resolve(__dirname, '..');
var JS_DIR = path.join(ROOT, 'js');
var HTML_FILES = ['index.html'];

/* Names a handler may call that are not ours (browser built-ins, keywords). */
var ALLOW = new Set((
  'event this window document confirm alert prompt JSON Math String Number Boolean Array Object Date RegExp Set Map ' +
  'parseInt parseFloat isNaN isFinite setTimeout clearTimeout setInterval clearInterval requestAnimationFrame ' +
  'encodeURIComponent decodeURIComponent encodeURI decodeURI console localStorage sessionStorage location history ' +
  'navigator Intl URL FileReader Blob Image Promise Error eval fetch atob btoa structuredClone ' +
  'if for while switch return function typeof new void delete in of else catch try do case throw var let const'
).split(/\s+/));

var fails = [];
function fail(kind, msg) { fails.push('[' + kind + '] ' + msg); }

/* ------------------------------------------------------------------ */
/* Tiny JS tokenizer: strings, templates (with nesting), comments, regex */
/* ------------------------------------------------------------------ */
var KW_BEFORE_REGEX = new Set('return typeof case in of delete void new throw else do instanceof'.split(' '));

/*
 * Tokenize src starting at index start. If inTemplate is true, stop at the
 * unmatched "}" that closes a ${ ... } expression and return its index.
 * Tokens carry: t (id|num|str|regex|p), v, depth (brace/paren depth, 0 =
 * top level), line, pos (absolute offset).
 */
function tokenizeFrom(src, start, baseDepth, inTemplate, ctx) {
  var toks = ctx.toks, i = start, n = src.length, depth = baseDepth, prev = null;
  function push(t, p) { t.pos = p; t.line = lineAt(ctx, p); toks.push(t); prev = t; }
  function regexAllowed() {
    if (!prev) return true;
    if (prev.t === 'num' || prev.t === 'str' || prev.t === 'regex') return false;
    if (prev.t === 'id') return KW_BEFORE_REGEX.has(prev.v);
    if (prev.t === 'p') return !(prev.v === ')' || prev.v === ']' || prev.v === '}');
    return true;
  }
  /* a template literal starting at src[i] === "`"; returns the index after it */
  function template() {
    var p0 = i, j = i + 1, q = '';
    while (j < n && src[j] !== '`') {
      if (src[j] === '\\') { q += src[j] + (src[j + 1] || ''); j += 2; continue; }
      if (src[j] === '$' && src[j + 1] === '{') {
        push({ t: 'str', v: q, depth: depth }, p0); q = '';
        var save = i;
        var sub = tokenizeFrom(src, j + 2, depth + 1, true, ctx);
        j = sub + 1; i = save; prev = toks[toks.length - 1]; p0 = j;
        continue;
      }
      q += src[j++];
    }
    push({ t: 'str', v: q, depth: depth }, p0);
    return j + 1;
  }
  while (i < n) {
    var c = src[i];
    if (c === '\n' || c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { var e = src.indexOf('*/', i + 2); i = (e < 0 ? n : e + 2); continue; }
    if (c === '"' || c === "'") {
      var j = i + 1, buf = '';
      while (j < n && src[j] !== c) {
        if (src[j] === '\\') { buf += src[j] + (src[j + 1] || ''); j += 2; continue; }
        if (src[j] === '\n') break;
        buf += src[j++];
      }
      push({ t: 'str', v: buf, depth: depth }, i);
      i = j + 1; continue;
    }
    if (c === '`') { i = template(); continue; }
    if (c === '/' && regexAllowed()) {
      var j3 = i + 1, inCls = false;
      while (j3 < n) {
        if (src[j3] === '\\') { j3 += 2; continue; }
        if (src[j3] === '[') inCls = true; else if (src[j3] === ']') inCls = false;
        else if (src[j3] === '/' && !inCls) break;
        else if (src[j3] === '\n') break;
        j3++;
      }
      j3++; while (j3 < n && /[a-z]/i.test(src[j3])) j3++;
      push({ t: 'regex', v: src.slice(i, j3), depth: depth }, i);
      i = j3; continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      var j4 = i + 1; while (j4 < n && /[\w$]/.test(src[j4])) j4++;
      push({ t: 'id', v: src.slice(i, j4), depth: depth }, i);
      i = j4; continue;
    }
    if (/[0-9]/.test(c)) {
      var j5 = i + 1; while (j5 < n && /[\w.]/.test(src[j5])) j5++;
      push({ t: 'num', v: src.slice(i, j5), depth: depth }, i);
      i = j5; continue;
    }
    if (c === '}' && inTemplate && depth === baseDepth) return i;
    if (c === '{' || c === '(' || c === '[') { push({ t: 'p', v: c, depth: depth }, i); depth++; i++; continue; }
    if (c === '}' || c === ')' || c === ']') { depth = Math.max(0, depth - 1); push({ t: 'p', v: c, depth: depth }, i); i++; continue; }
    push({ t: 'p', v: c, depth: depth }, i);
    i++;
  }
  return n;
}

function lineAt(ctx, pos) {
  /* binary search in the line-start table */
  var a = ctx.starts, lo = 0, hi = a.length - 1;
  while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (a[mid] <= pos) lo = mid; else hi = mid - 1; }
  return lo + 1;
}

function tokenize(src) {
  var starts = [0];
  for (var k = 0; k < src.length; k++) if (src.charCodeAt(k) === 10) starts.push(k + 1);
  var ctx = { toks: [], starts: starts };
  tokenizeFrom(src, 0, 0, false, ctx);
  return ctx.toks;
}


/* Top-level declarations: depth 0 function/var/let/const + window.x = */
function topLevel(toks) {
  var fns = [], vars = [];
  for (var i = 0; i < toks.length; i++) {
    var t = toks[i];
    if (t.t === 'id' && t.depth === 0 && t.v === 'function' && toks[i + 1] && toks[i + 1].t === 'id' &&
        !(toks[i - 1] && toks[i - 1].t === 'p' && (toks[i - 1].v === '=' || toks[i - 1].v === ':' || toks[i - 1].v === '('))) {
      fns.push({ name: toks[i + 1].v, line: t.line });
    }
    if (t.t === 'id' && t.depth === 0 && (t.v === 'var' || t.v === 'let' || t.v === 'const')) {
      var k = i + 1;
      while (k < toks.length) {
        if (toks[k].t === 'id') vars.push({ name: toks[k].v, line: toks[k].line });
        /* skip to the next top-level comma or the end of the statement */
        var rel = 0; k++;
        while (k < toks.length) {
          var x = toks[k];
          if (x.t === 'p' && '{(['.indexOf(x.v) >= 0 && x.depth === 0) rel++;
          else if (x.t === 'p' && '})]'.indexOf(x.v) >= 0 && x.depth === 0) rel--;
          if (rel === 0 && x.t === 'p' && x.depth === 0 && (x.v === ',' || x.v === ';')) break;
          if (rel === 0 && x.t === 'id' && x.depth === 0 && x.line > toks[i].line && /^(function|var|let|const|if|for|while|return)$/.test(x.v) && toks[k - 1].v !== '=' && toks[k - 1].v !== ',') { k = toks.length; break; }
          k++;
        }
        if (k < toks.length && toks[k].v === ',') { k++; continue; }
        break;
      }
    }
    /* window.name = ...  /  window['name'] = ... (any depth: IIFE exports) */
    if (t.t === 'id' && t.v === 'window' && toks[i + 1] && toks[i + 1].v === '.' && toks[i + 2] && toks[i + 2].t === 'id' &&
        toks[i + 3] && toks[i + 3].v === '=' && toks[i + 4] && toks[i + 4].v !== '=') {
      vars.push({ name: toks[i + 2].v, line: t.line, win: true });
    }
  }
  return { fns: fns, vars: vars };
}

/* ------------------------------------------------------------------ */
/* Handler extraction                                                  */
/* ------------------------------------------------------------------ */
function unescapeJs(s) { return s.replace(/\\(['"\\\/`])/g, '$1').replace(/\\n/g, ' ').replace(/\\t/g, ' '); }

function calledNames(body) {
  /* drop quoted strings inside the handler, then collect  ident(  not preceded by . */
  var b = body.replace(/'(?:[^'\\]|\\.)*'/g, "''").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  var out = [], re = /(^|[^\w$.])([A-Za-z_$][\w$]*)\s*\(/g, m;
  while ((m = re.exec(b))) out.push(m[2]);
  return out;
}

/* handlers inside one chunk of text (HTML or an unescaped JS string) */
function handlersIn(text) {
  var res = [], re = /\bon[a-z]+\s*=\s*(["'])/gi, m;
  while ((m = re.exec(text))) {
    var q = m[1], start = re.lastIndex, end = text.indexOf(q, start);
    var body = end < 0 ? text.slice(start) : text.slice(start, end);
    res.push(body);
  }
  return res;
}

/* ------------------------------------------------------------------ */
/* Run                                                                 */
/* ------------------------------------------------------------------ */
var jsFiles = fs.readdirSync(JS_DIR).filter(function (f) { return /\.js$/.test(f); }).sort();
var defined = new Set();
var fnDecl = {};      /* name -> [file:line] */
var fileInfo = [];

jsFiles.forEach(function (f) {
  var full = path.join(JS_DIR, f), src = fs.readFileSync(full, 'utf8');
  try { new vm.Script(src, { filename: 'js/' + f }); }
  catch (e) { fail('syntax', 'js/' + f + ': ' + e.message); }
  var toks = tokenize(src, 0);
  var top = topLevel(toks);
  top.fns.forEach(function (d) { defined.add(d.name); (fnDecl[d.name] = fnDecl[d.name] || []).push('js/' + f + ':' + d.line); });
  top.vars.forEach(function (d) { defined.add(d.name); });
  fileInfo.push({ f: f, src: src, toks: toks });
});

/* duplicates */
Object.keys(fnDecl).sort().forEach(function (n) {
  if (fnDecl[n].length > 1) fail('duplicate', 'function ' + n + ' declared ' + fnDecl[n].length + 'x: ' + fnDecl[n].join(', '));
});

/* handlers */
var checked = 0;
function checkBody(body, where) {
  calledNames(unescapeJs(body)).forEach(function (nm) {
    checked++;
    if (!ALLOW.has(nm) && !defined.has(nm)) fail('undefined', where + ': handler calls ' + nm + '() which is not defined in js/*.js');
  });
}
HTML_FILES.forEach(function (h) {
  var p = path.join(ROOT, h); if (!fs.existsSync(p)) return;
  var html = fs.readFileSync(p, 'utf8');
  handlersIn(html).forEach(function (b) { checkBody(b, h); });
});
fileInfo.forEach(function (fi) {
  fi.toks.forEach(function (t) {
    if (t.t !== 'str') return;
    var s = unescapeJs(t.v);
    handlersIn(s).forEach(function (b) { checkBody(b, 'js/' + fi.f + ':' + t.line); });
  });
  /* command-palette style  fn:'x()'  strings (run through eval) */
  var re = /\bfn\s*:\s*(["'])((?:[^"'\\]|\\.)*)\1/g, m;
  while ((m = re.exec(fi.src))) {
    var line = fi.src.slice(0, m.index).split('\n').length;
    checkBody(m[2], 'js/' + fi.f + ':' + line + ' (fn:)');
  }
});

/* ------------------------------------------------------------------ */
var uniq = Array.from(new Set(fails));
console.log('Box Estimator checker: ' + jsFiles.length + ' js files, ' + defined.size + ' top-level names, ' + checked + ' handler calls checked.');
if (uniq.length) {
  console.log('\nFAILED (' + uniq.length + '):');
  uniq.forEach(function (l) { console.log('  ' + l); });
  process.exit(1);
}
console.log('OK - syntax, handler references and duplicate names all clean.');
