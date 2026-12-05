#!/usr/bin/env node
/* Tests for js/safe.js - plain Node, no dependencies.   node tests/safe.test.js */
'use strict';
var path = require('path');
var vm = require('vm');
var Safe = require(path.join(__dirname, '..', 'js', 'safe.js'));

var pass = 0, failed = [];
function t(name, fn) {
  try { fn(); pass++; }
  catch (e) { failed.push(name + ': ' + (e && e.message)); }
}
function eq(a, b, m) {
  if (a !== b) throw new Error((m || 'not equal') + '\n      got:      ' + JSON.stringify(a) + '\n      expected: ' + JSON.stringify(b));
}
function ok(c, m) { if (!c) throw new Error(m || 'assertion failed'); }

/* ---- a tiny browser model: HTML attribute decode, then run as JS ---- */
function htmlDecode(s) {
  var named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, function (m, e) {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return named[e.toLowerCase()] !== undefined ? named[e.toLowerCase()] : m;
  });
}
/* Run the attribute text of  onclick="<attr>"  like a browser: decode, execute.
   Returns { pwned: bool, calls: [args of go()] } */
function runHandler(attrText) {
  var state = { pwned: false, calls: [] };
  var sandbox = { alert: function () { state.pwned = true; }, go: function () { state.calls.push([].slice.call(arguments)); } };
  try { vm.runInNewContext(htmlDecode(attrText), sandbox); } catch (e) { state.error = e.message; }
  return state;
}

var XSS = [
  '<img src=x onerror=alert(1)>',
  "'); alert(1);('",
  '"><script>alert(1)</script>',
  "');alert(1);//",
  '\\\');alert(1);//',
  '</script><script>alert(1)</script>',
  '" onmouseover="alert(1)',
  "' onmouseover='alert(1)",
  '`${alert(1)}`',
  '&#39;);alert(1);(&#39;',
  '&quot;);alert(1);(&quot;',
  'javascript:alert(1)',
  '\u2028alert(1)\u2029',
  'x\nalert(1)',
  "\u02bc);alert(1);(\u02bc",     /* modifier letter apostrophe */
  "\uff07);alert(1);(\uff07",     /* fullwidth apostrophe */
  '\u201c);alert(1);(\u201d',     /* curly quotes */
  '\u0000<svg/onload=alert(1)>'
];

/* =============================== esc / attr ============================== */
t('esc basics', function () {
  eq(Safe.esc('a & b < c > d "e" \'f\''), 'a &amp; b &lt; c &gt; d &quot;e&quot; &#39;f&#39;');
  eq(Safe.esc(null), ''); eq(Safe.esc(undefined), '');
  eq(Safe.esc(0), '0'); eq(Safe.esc(false), 'false'); eq(Safe.esc(12.5), '12.5');
  eq(Safe.esc('plain text 123'), 'plain text 123');
  eq(Safe.esc('\u0000x'), 'x', 'NUL dropped');
  eq(Safe.esc('`x`'), '&#96;x&#96;');
});
t('esc is not double applied to SafeHtml', function () {
  eq(Safe.esc(Safe.raw('<b>x</b>')), '<b>x</b>');
});
t('esc output has no raw < > " \' & except entity starts', function () {
  XSS.forEach(function (p) {
    var o = Safe.esc(p);
    ok(!/[<>"'`]/.test(o), 'raw special char left for ' + JSON.stringify(p));
    ok(!/&(?!(amp|lt|gt|quot|#39|#96);)/.test(o), 'bare & left for ' + JSON.stringify(p));
  });
});
t('esc round trip: decoding gives the original', function () {
  XSS.forEach(function (p) { eq(htmlDecode(Safe.esc(p)), p.replace(/\u0000/g, '')); });
});
t('attr: quotes and control whitespace', function () {
  eq(Safe.attr('a"b\'c'), 'a&quot;b&#39;c');
  eq(Safe.attr('a\nb\tc\rd'), 'a&#10;b&#9;c&#13;d');
  eq(Safe.attr(null), '');
  XSS.forEach(function (p) {
    var o = Safe.attr(p);
    ok(!/["']/.test(o), 'quote survived: ' + JSON.stringify(p));
  });
});

/* ================================== js ================================== */
t('js: basic escaping', function () {
  eq(Safe.js("it's"), "it\\x27s");
  eq(Safe.js('say "hi"'), 'say \\x22hi\\x22');
  eq(Safe.js('a\\b'), 'a\\\\b');
  eq(Safe.js('line1\nline2'), 'line1\\nline2');
  eq(Safe.js('\r\t'), '\\r\\t');
  eq(Safe.js('<b>&'), '\\x3Cb\\x3E\\x26');
  eq(Safe.js('`${x}`'), '\\x60\\x24{x}\\x60');
  eq(Safe.js(null), ''); eq(Safe.js(undefined), '');
  eq(Safe.js(42), '42');
  eq(Safe.js('\u2028\u2029'), '\\u2028\\u2029');
  eq(Safe.js('</script>'), '\\x3C\\x2Fscript\\x3E');
  eq(Safe.js('Caf\u00e9 \u20b9 \u0928\u092e\u0938\u094d\u0924\u0947'), 'Caf\u00e9 \u20b9 \u0928\u092e\u0938\u094d\u0924\u0947', 'non-ASCII untouched');
});
t('js output never contains characters that matter to the HTML layer or string end', function () {
  var bad = /[<>&"'`\n\r\u2028\u2029]/;
  XSS.forEach(function (p) {
    var o = Safe.js(p);
    ok(!bad.test(o), 'unsafe char in output for ' + JSON.stringify(p) + ' -> ' + JSON.stringify(o));
    ok(!/\\(?![\\nrtx]|u[0-9A-F]{4})/.test(o), 'dangling backslash: ' + o);
  });
});
t('js: SIMULATION - esc() inside onclick is exploitable, Safe.js is not', function () {
  var evil = "'); alert(1);('";
  var withEsc = runHandler("go('" + Safe.esc(evil) + "')");
  ok(withEsc.pwned, 'expected the esc()-only handler to be exploitable (this documents WHY esc is unsafe)');
  XSS.forEach(function (p) {
    var res = runHandler("go('" + Safe.js(p) + "')");
    ok(!res.pwned, 'alert ran for ' + JSON.stringify(p));
    ok(!res.error, 'handler failed to parse for ' + JSON.stringify(p) + ': ' + res.error);
    eq(res.calls.length, 1);
    eq(res.calls[0][0], p.replace(/\u0000/g, '\u0000'), 'value must arrive in JS unchanged');
  });
});
t('js: SIMULATION - Safe.js is also correct after an extra esc layer (Safe.html template)', function () {
  XSS.forEach(function (p) {
    var attrText = Safe.esc("go('" + Safe.js(p) + "')");
    var res = runHandler(attrText);
    ok(!res.pwned && !res.error, 'failed for ' + JSON.stringify(p));
    eq(res.calls[0][0], p);
  });
});
t('js: SIMULATION - double-quoted JS string', function () {
  XSS.forEach(function (p) {
    var res = runHandler('go("' + Safe.js(p) + '")');
    ok(!res.pwned && !res.error);
    eq(res.calls[0][0], p);
  });
});

/* ================================= call ================================= */
t('call builds a safe handler', function () {
  eq(String(Safe.call('delQ', 42)), 'delQ(42)');
  eq(String(Safe.call('go', 'quotes', true, null)), "go('quotes',true,null)");
  eq(String(Safe.call('Q.open', 'a')), "Q.open('a')");
  eq(String(Safe.call('f', NaN)), 'f(null)');
  XSS.forEach(function (p) {
    var h = String(Safe.call('go', p, 1));
    ok(!/["<>&]/.test(h), 'special char in ' + h);
    var res = runHandler(h);
    ok(!res.pwned && !res.error);
    eq(res.calls[0][0], p); eq(res.calls[0][1], 1);
  });
  var bad = ['alert(1);x', 'a b', '1x', 'a.', 'a-b', '', null, 'a;b'];
  bad.forEach(function (n) {
    var threw = false;
    try { Safe.call(n); } catch (e) { threw = true; }
    ok(threw, 'accepted function name ' + JSON.stringify(n));
  });
});

/* ================================== url ================================== */
t('url allow-list', function () {
  eq(Safe.url('https://example.com/a?b=1&c=2'), 'https://example.com/a?b=1&c=2');
  eq(Safe.url('http://x.y'), 'http://x.y');
  eq(Safe.url('mailto:a@b.co'), 'mailto:a@b.co');
  eq(Safe.url('tel:+911234567890'), 'tel:+911234567890');
  eq(Safe.url('/relative/path'), '/relative/path');
  eq(Safe.url('page.html#x'), 'page.html#x');
  eq(Safe.url('  https://ok.example  '), 'https://ok.example');
  eq(Safe.url(null), ''); eq(Safe.url(''), '');
});
t('url blocks script and odd schemes', function () {
  [
    'javascript:alert(1)', 'JaVaScRiPt:alert(1)', ' javascript:alert(1)', '\tjavascript:alert(1)',
    'java\nscript:alert(1)', 'java\tscript:alert(1)', 'java\rscript:alert(1)', '\u0001javascript:alert(1)',
    'vbscript:msgbox(1)', 'data:text/html,<script>alert(1)</script>',
    'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==', 'file:///etc/passwd', 'ftp://x', 'blob:https://x/1',
    '\u200bjavascript:alert(1)', 'javascript\u0000:alert(1)'
  ].forEach(function (u) { eq(Safe.url(u), '', 'allowed ' + JSON.stringify(u)); });
});
t('url options: data images and blob', function () {
  var png = 'data:image/png;base64,iVBORw0KGgo=';
  eq(Safe.url(png), '');
  eq(Safe.url(png, { data: true }), png);
  eq(Safe.url('data:image/svg+xml;base64,PHN2Zz4=', { data: true }), '', 'svg refused');
  eq(Safe.url('data:image/png;base64,AAA"onerror="x', { data: true }), '');
  eq(Safe.url('blob:https://x/1', { blob: true }), 'blob:https://x/1');
  eq(Safe.url('javascript:1', { data: true, blob: true }), '');
});
t('href = attr(url)', function () {
  eq(Safe.href('https://a.b/?q="x"'), 'https://a.b/?q=&quot;x&quot;');
  eq(Safe.href('javascript:alert(1)'), '');
});

/* ================================== num ================================== */
t('num', function () {
  eq(Safe.num(5), 5); eq(Safe.num('5'), 5); eq(Safe.num(' 12.5 '), 12.5); eq(Safe.num('-3'), -3);
  eq(Safe.num('abc'), 0); eq(Safe.num('abc', 7), 7);
  eq(Safe.num(NaN, 9), 9); eq(Safe.num(Infinity, 9), 9); eq(Safe.num(-Infinity), 0);
  eq(Safe.num(null, 4), 4); eq(Safe.num(undefined, 4), 4); eq(Safe.num('', 4), 4); eq(Safe.num('  ', 4), 4);
  eq(Safe.num(true, 4), 4); eq(Safe.num([], 4), 4); eq(Safe.num([5], 4), 4); eq(Safe.num({}, 4), 4);
  eq(Safe.num('1e3'), 1000); eq(Safe.num('0x10'), 16); eq(Safe.num('<img>', 1), 1);
  eq(Safe.num(0, 5), 0, 'zero is a number, not missing');
  eq(Safe.num(null), 0, 'default fallback 0');
});

/* ================================== css ================================== */
t('css', function () {
  eq(Safe.css('#fff'), '#fff'); eq(Safe.css('rgb(1, 2, 3)'), 'rgb(1, 2, 3)'); eq(Safe.css('12px'), '12px');
  eq(Safe.css('red;background:url(x)'), ''); eq(Safe.css('red" onclick="x'), '');
  eq(Safe.css('url(javascript:alert(1))'), ''); eq(Safe.css('expression(alert(1))'), '');
  eq(Safe.css('}</style><script>'), ''); eq(Safe.css(null), ''); eq(Safe.css('a'.repeat(200)), '');
});

/* ================================== csv ================================== */
t('csvCell: formula injection', function () {
  eq(Safe.csvCell('=1+1'), "'=1+1");
  eq(Safe.csvCell('+cmd|calc'), "'+cmd|calc");
  eq(Safe.csvCell('-2+3'), "'-2+3");
  eq(Safe.csvCell('@SUM(A1)'), "'@SUM(A1)");
  eq(Safe.csvCell('\t=1'), "'\t=1", 'tab prefixed');
  eq(Safe.csvCell('\tabc'), "'\tabc", 'any leading tab prefixed');
  eq(Safe.csvCell('\r=1'), "\"'\r=1\"", 'CR prefixed and quoted');
  eq(Safe.csvCell('  =1+1'), "'  =1+1", 'leading spaces do not hide a formula');
  eq(Safe.csvCell('\u00a0=1'), "'\u00a0=1");
  eq(Safe.csvCell('\u200b=1'), "'\u200b=1");
  eq(Safe.csvCell('=HYPERLINK("http://evil","x")'), '"\'=HYPERLINK(""http://evil"",""x"")"');
  eq(Safe.csvCell('\uff1d1+1'), "'\uff1d1+1");
  eq(Safe.csvCell("=cmd|' /C calc'!A0"), "'=cmd|' /C calc'!A0");
});
t('csvCell: normal values untouched', function () {
  eq(Safe.csvCell('hello'), 'hello');
  eq(Safe.csvCell('a-b'), 'a-b'); eq(Safe.csvCell('a=b'), 'a=b'); eq(Safe.csvCell('x@y.com'), 'x@y.com');
  eq(Safe.csvCell(-5), '-5', 'real negative number is not prefixed');
  eq(Safe.csvCell(0), '0'); eq(Safe.csvCell(1234.5), '1234.5');
  eq(Safe.csvCell('-5'), '-5', 'numeric string stays numeric'); eq(Safe.csvCell('+91'), '+91'); eq(Safe.csvCell('-1.5e3'), '-1.5e3');
  eq(Safe.csvCell(null), ''); eq(Safe.csvCell(undefined), ''); eq(Safe.csvCell(NaN), ''); eq(Safe.csvCell(Infinity), '');
  eq(Safe.csvCell(true), 'true');
  eq(Safe.csvCell(new Date(Date.UTC(2026, 9, 14))), '2026-10-14T00:00:00.000Z');
  eq(Safe.csvCell(new Date('x')), '');
});
t('csvCell: phone numbers keep their leading + (Q3-13f), real formulas are still neutralised', function () {
  eq(Safe.csvCell('+91 98765 43210'), '+91 98765 43210');
  eq(Safe.csvCell('+91-22-1234 5678'), '+91-22-1234 5678');
  eq(Safe.csvCell('+1 (555) 010 999'), '+1 (555) 010 999');
  eq(Safe.csvCell('+91.98765.43210'), '+91.98765.43210');
  eq(Safe.csvCell('+ 91 98765'), '+ 91 98765');
  // not phone numbers: a letter, an operator, a bracket right after the sign, a function call, a second formula after the number
  ['+SUM(A1)', '+cmd|calc', '+(1+1)', '+91+1', '+91 x', '+1*2', '+91;=1', '+', '+a', '+91\n=1+1', '-91 98765', '-cmd', '-2+3', '=1+1', '@SUM(A1)', '\t+91 98'].forEach(function (v) {
    var out = Safe.csvCell(v);
    ok(out.charAt(0) === "'" || out.slice(0, 2) === '"\'', 'not neutralised: ' + JSON.stringify(v) + ' -> ' + JSON.stringify(out));
  });
  eq(Safe.csv([['phone'], ['+91 98765 43210'], ['=1+1']]), "phone\r\n+91 98765 43210\r\n'=1+1");
});
t('csvCell: quoting', function () {
  eq(Safe.csvCell('a,b'), '"a,b"');
  eq(Safe.csvCell('say "x"'), '"say ""x"""');
  eq(Safe.csvCell('l1\nl2'), '"l1\nl2"');
  eq(Safe.csvCell('a;b', ';'), '"a;b"'); eq(Safe.csvCell('a,b', ';'), 'a,b');
  eq(Safe.csvCell('a\tb', '\t'), '"a\tb"');
  eq(Safe.csvCell('a;b', 'bad sep'), 'a;b', 'unknown separator falls back to comma');
  eq(Safe.csvCell('=1,2'), '"\'=1,2"');
});
t('csv rows', function () {
  eq(Safe.csv([['a', 'b'], [1, '=x']]), "a,b\r\n1,'=x");
  eq(Safe.csv([['a', 'b'], [1, 2]], ';'), 'a;b\r\n1;2');
  eq(Safe.csv([['a,b', 'c']], ','), '"a,b",c');
  eq(Safe.csv([]), ''); eq(Safe.csv(null), '');
  eq(Safe.csv([['x']], ',', true), '\ufeffx');
  eq(Safe.csv([['x']], ',', { bom: true }), '\ufeffx');
  eq(Safe.csv([['x'], ['y']], ',', { eol: '\n' }), 'x\ny');
  eq(Safe.csv([null, ['x'], 'single']), 'x\r\nsingle');
  eq(Safe.csv([[null, undefined, '']]), ',,');
  var out = Safe.csv([['=1', '+2', '-3x', '@a', '\t4', 'ok']]);
  out.split(',').forEach(function (c) {
    var numeric = /^[+-]?\d+(\.\d+)?$/.test(c);
    ok(numeric || !/^[=+\-@\t\r]/.test(c), 'dangerous cell ' + JSON.stringify(c));
  });
});

/* ============================= id / eq ===================================== */
t('id and eq', function () {
  eq(Safe.id(5), '5'); eq(Safe.id('5'), '5'); eq(Safe.id(null), ''); eq(Safe.id(undefined), '');
  ok(Safe.eq(5, '5')); ok(Safe.eq('a', 'a')); ok(!Safe.eq(5, '6')); ok(!Safe.eq(1, '01'));
  ok(Safe.eq(null, undefined)); ok(!Safe.eq(null, '')); ok(!Safe.eq(null, 0)); ok(!Safe.eq(undefined, 'undefined'));
  ok(Safe.eq(0, '0'));
});

/* ============================== parseJSON ================================== */
t('parseJSON: normal and fallback', function () {
  eq(JSON.stringify(Safe.parseJSON('{"a":1,"b":[1,2,{"c":3}]}')), '{"a":1,"b":[1,2,{"c":3}]}');
  eq(Safe.parseJSON('{bad', 'fb'), 'fb'); eq(Safe.parseJSON('', 'fb'), 'fb');
  eq(Safe.parseJSON(null, 'fb'), 'fb'); eq(Safe.parseJSON(undefined, 'fb'), 'fb');
  eq(Safe.parseJSON(5, 'fb'), 'fb'); eq(Safe.parseJSON('null', 'fb'), 'fb');
  eq(Safe.parseJSON('0', 'fb'), 0); eq(Safe.parseJSON('false', 'fb'), false);
  eq(Safe.parseJSON('[]', 'fb').length, 0);
  eq(Safe.parseJSON('['.repeat(100000), 'deep'), 'deep', 'stack-bomb handled');
});
t('parseJSON: prototype pollution payloads', function () {
  var polluted = '{"__proto__":{"polluted":"yes"},"a":1}';
  var o = Safe.parseJSON(polluted, {});
  eq(o.a, 1);
  eq(Object.prototype.hasOwnProperty.call(o, '__proto__'), false, 'own __proto__ key removed');
  eq(Object.getPrototypeOf(o), Object.prototype);
  eq(({}).polluted, undefined);
  function naiveMerge(dst, src) {
    Object.keys(src).forEach(function (k) {
      if (src[k] && typeof src[k] === 'object') { if (!dst[k]) dst[k] = {}; naiveMerge(dst[k], src[k]); }
      else dst[k] = src[k];
    });
    return dst;
  }
  naiveMerge({}, JSON.parse(polluted));                 /* unsafe path, to prove the gadget is real */
  eq(({}).polluted, 'yes', 'sanity: raw JSON.parse + naive merge pollutes');
  delete Object.prototype.polluted;
  naiveMerge({}, Safe.parseJSON(polluted, {}));         /* safe path */
  eq(({}).polluted, undefined, 'Safe.parseJSON prevents pollution');
});
t('parseJSON: nested and array positions, constructor/prototype', function () {
  var o = Safe.parseJSON('{"x":{"__proto__":{"p":1},"y":[{"__proto__":{"q":1},"ok":2},{"constructor":{"prototype":{"r":1}}}]},"constructor":"c","prototype":"p","keep":"k"}', {});
  eq(o.keep, 'k');
  eq(Object.prototype.hasOwnProperty.call(o, 'constructor'), false);
  eq(Object.prototype.hasOwnProperty.call(o, 'prototype'), false);
  eq(Object.prototype.hasOwnProperty.call(o.x, '__proto__'), false);
  eq(o.x.y[0].ok, 2);
  eq(Object.prototype.hasOwnProperty.call(o.x.y[0], '__proto__'), false);
  eq(Object.keys(o.x.y[1]).length, 0);
  eq(({}).p, undefined); eq(({}).q, undefined); eq(({}).r, undefined);
  eq(typeof o.constructor, 'function', 'inherited constructor untouched');
});
t('parseJSON: legit data with similar key names survives', function () {
  var o = Safe.parseJSON('{"proto":1,"constructors":2,"prototypes":3,"__proto":4}', {});
  eq(o.proto + o.constructors + o.prototypes + o.__proto, 10);
});
t('clean: deep copy without dangerous keys', function () {
  var evil = JSON.parse('{"a":{"__proto__":{"z":1},"b":2},"c":[{"constructor":{"x":1},"d":3}],"prototype":5}');
  var c = Safe.clean(evil);
  eq(JSON.stringify(c), '{"a":{"b":2},"c":[{"d":3}]}');
  ok(c !== evil && c.a !== evil.a);
  eq(Safe.clean(5), 5); eq(Safe.clean(null), null); eq(Safe.clean('s'), 's');
  eq(Safe.clean(function () {}), undefined);
  eq(JSON.stringify(Safe.clean({ f: function () {}, u: undefined, n: 1 })), '{"n":1}');
  var deep = {}, cur = deep; for (var i = 0; i < 200; i++) { cur.n = {}; cur = cur.n; }
  ok(Safe.clean(deep, 10) !== undefined, 'depth capped, no stack overflow');
});

/* ============================== html template ============================== */
t('html: escapes interpolations, keeps literal margin', function () {
  eq(String(Safe.html`<b>${'<i>'}</b>`), '<b>&lt;i&gt;</b>');
  eq(String(Safe.html`<a title="${'" onclick="x'}">${"a'b"}</a>`), '<a title="&quot; onclick=&quot;x">a&#39;b</a>');
  eq(String(Safe.html`${1}-${0}-${null}-${undefined}-${false}-${true}`), '1-0----');
  eq(String(Safe.html`no interpolation`), 'no interpolation');
  eq(String(Safe.html``), '');
});
t('html: raw, nesting, arrays', function () {
  eq(String(Safe.html`<ul>${Safe.raw('<li>x</li>')}</ul>`), '<ul><li>x</li></ul>');
  var inner = Safe.html`<li>${'<b>'}</li>`;
  eq(String(Safe.html`<ul>${inner}</ul>`), '<ul><li>&lt;b&gt;</li></ul>', 'nested Safe.html not double escaped');
  eq(String(Safe.html`<ul>${['a', '<b>', Safe.html`<i>${'<'}</i>`]}</ul>`), '<ul>a&lt;b&gt;<i>&lt;</i></ul>');
  eq(String(Safe.html`${[1, 2, 3].map(function (n) { return Safe.html`<td>${n}</td>`; })}`), '<td>1</td><td>2</td><td>3</td>');
  eq(String(Safe.html`${Safe.raw(null)}|${Safe.raw(undefined)}`), '|');
  ok(Safe.isHtml(inner)); ok(!Safe.isHtml('<b>'));
  eq('x' + inner, 'x<li>&lt;b&gt;</li>', 'string concatenation works');
  eq(JSON.stringify({ h: inner }), '{"h":"<li>&lt;b&gt;</li>"}');
});
t('html: an object that merely looks like SafeHtml is still escaped', function () {
  eq(String(Safe.html`${{ s: '<b>', toString: function () { return '<b>'; } }}`), '&lt;b&gt;');
  eq(String(Safe.html`${'__proto__'}`), '__proto__');
});
t('html: XSS payloads in text and attribute positions', function () {
  XSS.forEach(function (p) {
    var h = String(Safe.html`<p title="${p}">${p}</p>`);
    var body = h.replace(/^<p title="/, '').replace(/<\/p>$/, '');
    var parts = body.split('">');
    eq(parts.length, 2, 'attribute closed early for ' + JSON.stringify(p));
    ok(!/[<>]/.test(parts[0]) && !/[<>]/.test(parts[1]), 'margin injected for ' + JSON.stringify(p));
  });
});
t('html: Safe.js / Safe.call inside a template, in a handler', function () {
  XSS.forEach(function (p) {
    var h = String(Safe.html`<button onclick="go('${Safe.js(p)}')">${p}</button>`);
    var m = /onclick="([^"]*)"/.exec(h);
    ok(m, 'attribute broken for ' + JSON.stringify(p));
    var res = runHandler(m[1]);
    ok(!res.pwned && !res.error, 'pwned/err for ' + JSON.stringify(p));
    eq(res.calls[0][0], p);
    var h2 = String(Safe.html`<button onclick="${Safe.call('go', p)}">x</button>`);
    var res2 = runHandler(/onclick="([^"]*)"/.exec(h2)[1]);
    ok(!res2.pwned && !res2.error); eq(res2.calls[0][0], p);
  });
});

/* ================================ perf ===================================== */
t('performance: 200k esc calls well under a second', function () {
  var s = 'Solar Box <ACDB> "Premium" 5kW & more', start = Date.now();
  for (var i = 0; i < 200000; i++) Safe.esc(s);
  ok(Date.now() - start < 1000, 'too slow: ' + (Date.now() - start) + ' ms');
});
t('safe.js is small', function () {
  var n = require('fs').statSync(path.join(__dirname, '..', 'js', 'safe.js')).size;
  ok(n < 20000, 'safe.js is ' + n + ' bytes');
});

/* =============================== report =================================== */
console.log('safe.test.js: ' + pass + ' passed, ' + failed.length + ' failed');
if (failed.length) {
  failed.forEach(function (f) { console.log('  FAIL ' + f); });
  process.exit(1);
}
