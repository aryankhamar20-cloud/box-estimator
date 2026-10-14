#!/usr/bin/env node
/* Tests for tools/scan-unsafe.js - plain Node.   node tests/scan-unsafe.test.js */
'use strict';
var path = require('path');
var fs = require('fs');
var os = require('os');
var cp = require('child_process');
var scan = require(path.join(__dirname, '..', 'tools', 'scan-unsafe.js'));

var pass = 0, failed = [];
function t(name, fn) { try { fn(); pass++; } catch (e) { failed.push(name + ': ' + (e && e.message)); } }
function run(src) { return scan.scanSource(src, 't.js'); }
/* status of the single finding whose snippet contains `needle` */
function st(src, needle) {
  var all = run(src).findings;
  var r = all.filter(function (f) { return f.snippet === needle; });
  if (!r.length) r = all.filter(function (f) { return f.snippet.indexOf(needle) >= 0; });
  if (r.length !== 1) throw new Error('expected 1 finding for "' + needle + '" got ' + r.length + ' in: ' + src);
  return r[0].status;
}
function eq(a, b, m) { if (a !== b) throw new Error((m || 'not equal') + ': got ' + JSON.stringify(a) + ' expected ' + JSON.stringify(b)); }

t('text context', function () {
  eq(st("function f(q){ return '<b>'+q.name+'</b>'; }", 'q.name'), 'UNSAFE');
  eq(st("function f(q){ return '<b>'+esc(q.name)+'</b>'; }", 'esc(q.name)'), 'SAFE');
  eq(st("function f(q){ return '<b>'+Safe.esc(q.name)+'</b>'; }", 'Safe.esc'), 'SAFE');
  eq(st("function f(q){ return '<b>'+fmt(q.total)+'</b>'; }", 'fmt('), 'SAFE');
  eq(st("function f(q){ return '<b>'+q.items.length+'</b>'; }", 'length'), 'SAFE');
  eq(st("function f(q){ return '<b>'+(q.n||'')+'</b>'; }", 'q.n'), 'UNSAFE');
  eq(st("function f(q){ return '<b>'+(q.ok?'yes':'no')+'</b>'; }", 'q.ok'), 'SAFE');
  eq(st("function f(q){ return '<b>'+(q.ok?esc(q.a):q.b)+'</b>'; }", 'q.ok'), 'UNSAFE');
  eq(st("function f(q){ return '<b>'+q.qty+'</b>'; }", 'q.qty'), 'REVIEW');
});
t('template literals', function () {
  eq(st('function f(q){ return `<td>${q.name}</td>`; }', 'q.name'), 'UNSAFE');
  eq(st('function f(q){ return `<td>${esc(q.name)}</td>`; }', 'esc(q.name)'), 'SAFE');
  eq(st('function f(q){ return `<td>${Safe.esc(q.name)}</td>`; }', 'Safe.esc'), 'SAFE');
  eq(st('function f(l){ return `<ul>${l.map(x => `<li>${x.n}</li>`).join("")}</ul>`; }', 'x.n'), 'UNSAFE');
  eq(run('function f(l){ return `<ul>${l.map(x => `<li>${esc(x.n)}</li>`).join("")}</ul>`; }').findings.filter(function (f) { return f.status !== 'SAFE'; }).length, 0, 'nested map/join is composed, not flagged');
  eq(run('function f(a){ return `Q-${a}`; }').findings.length, 0, 'not markup');
});
t('attribute context', function () {
  eq(st("function f(q){ return '<input value=\"'+q.name+'\">'; }", 'q.name'), 'UNSAFE');
  eq(st("function f(q){ return '<input value=\"'+esc(q.name)+'\">'; }", 'esc(q.name)'), 'SAFE');
  eq(st("function f(q){ return '<input value=\"'+Safe.attr(q.name)+'\">'; }", 'Safe.attr'), 'SAFE');
  eq(st("function f(q){ return '<i class=\"a '+(q.on?'on':'')+'\"></i>'; }", 'q.on'), 'SAFE');
  eq(st("function f(q){ return '<input '+q.attrs+'>'; }", 'q.attrs'), 'UNSAFE', 'data in a tag');
  eq(st("function f(q){ return '<input value='+esc(q.v)+'>'; }", 'esc(q.v)'), 'UNSAFE', 'unquoted attribute');
});
t('inline handlers', function () {
  /* esc() inside a JS string in a handler is the documented S2 hole */
  eq(st("function f(q){ return '<b onclick=\"del(\\''+esc(q.id)+'\\')\">x</b>'; }", 'esc(q.id)'), 'UNSAFE');
  eq(st("function f(q){ return '<b onclick=\"del(\\''+Safe.js(q.id)+'\\')\">x</b>'; }", 'Safe.js'), 'SAFE');
  eq(st("function f(q){ return '<b onclick=\"del('+q.id+')\">x</b>'; }", 'q.id'), 'UNSAFE', 'unquoted record id');
  eq(st("function f(q,i){ return '<b onclick=\"del('+i+')\">x</b>'; }", 'i'), 'SAFE', 'loop counter');
  eq(st("function f(q){ return '<b onclick=\"del('+Number(q.id)+')\">x</b>'; }", 'Number'), 'SAFE');
  eq(st("function f(q){ return '<b onclick=\"'+Safe.call('del',q.id)+'\">x</b>'; }", 'Safe.call'), 'SAFE');
  eq(st('function f(q){ return `<b onclick="del(\'${q.id}\')">x</b>`; }', 'q.id'), 'UNSAFE');
  eq(st('function f(q){ return `<b onclick="del(\'${Safe.js(q.id)}\')">x</b>`; }', 'Safe.js'), 'SAFE');
  var r = run("function f(){ return '<b onclick=\"go(1)\">x</b><i onclick=\"go('+x+')\">y</i>'; }");
  eq(r.stats.handlersConst, 1); eq(r.stats.handlersDynamic, 1);
});
t('urls and styles', function () {
  eq(st("function f(c){ return '<img src=\"'+c.logo+'\">'; }", 'c.logo'), 'UNSAFE');
  eq(st("function f(c){ return '<a href=\"'+Safe.href(c.u)+'\">x</a>'; }", 'Safe.href'), 'SAFE');
  eq(st("function f(c){ return '<a href=\"'+esc(c.u)+'\">x</a>'; }", 'esc(c.u)'), 'REVIEW', 'escaped but scheme unchecked');
  eq(st("function f(c){ return '<i style=\"width:'+Safe.num(c.w)+'px\"></i>'; }", 'Safe.num'), 'SAFE');
  eq(st("function f(c){ return '<i style=\"color:'+c.color+'\"></i>'; }", 'c.color'), 'REVIEW');
  eq(run("function f(){ return '<i style=\"a:b\"></i><i style=\"c:d\"></i>'; }").stats.styleAttrs, 2);
});
t('variables', function () {
  eq(st("function f(q){ var rows=''; rows+='<tr><td>'+esc(q.n)+'</td></tr>'; return '<table>'+rows+'</table>'; }", 'rows'), 'SAFE', 'markup built only from markup');
  eq(st("function f(rows){ return '<table>'+rows+'</table>'; }", 'rows'), 'REVIEW', 'parameter');
  eq(st("function f(q){ var n=q.name; return '<b>'+n+'</b>'; }", 'n'), 'UNSAFE', 'taint flows through the variable');
  eq(st("function f(q){ var n=esc(q.name); return '<b>'+n+'</b>'; }", 'n'), 'SAFE');
  eq(st("function f(q){ var c='#fff'; return '<i style=\"color:'+c+'\"></i>'; }", 'c'), 'SAFE');
  eq(st("function f(){ return ['a','b'].map(function(s){ return '<i>'+s+'</i>'; }).join(''); }", 's'), 'SAFE', 'callback over literal list');
  eq(st("function h(x){ return '<b>'+esc(x)+'</b>'; } function f(){ return '<p>'+h(1)+'</p>'; }", 'h(1)'), 'SAFE', 'call to a markup-returning function');
  eq(st("function f(q){ return '<p>'+mystery(q)+'</p>'; }", 'mystery'), 'REVIEW');
});
t('sinks', function () {
  eq(st("function f(el,q){ el.innerHTML = q.notes; }", 'q.notes'), 'UNSAFE');
  eq(st("function f(el,q){ el.innerHTML = esc(q.notes); }", 'esc(q.notes)'), 'SAFE');
  eq(run("function f(el,q){ el.innerHTML = '<b>'+esc(q.n)+'</b>'; }").stats.innerHTMLliteral, 1);
  eq(run("function f(el){ el.innerHTML = ''; }").findings.length, 0);
  eq(st("function f(el,q){ el.insertAdjacentHTML('beforeend', q.row); }", 'q.row'), 'UNSAFE');
  eq(st("function f(a,q){ a.href = q.url; }", 'q.url'), 'REVIEW');
  eq(run("function f(w){ w.document.write('<p>x</p>'); }").findings.filter(function (f) { return f.kind === 'write'; })[0].status, 'REVIEW');
});
t('eval and friends', function () {
  eq(st("function f(a){ eval(a.fn); }", 'a.fn'), 'UNSAFE');
  eq(st("function f(){ eval('go()'); }", "'go()'"), 'REVIEW');
  eq(st("function f(x){ new Function('return '+x); }", 'x'), 'UNSAFE');
  eq(st("function f(){ setTimeout('go()', 5); }", 'go()'), 'REVIEW');
  eq(st("function f(x){ setTimeout('go('+x+')', 5); }", 'go('), 'UNSAFE');
  eq(run("function f(){ setTimeout(function(){ go(); }, 5); }").findings.length, 0);
  eq(run("function f(a){ a.eval(1); }").findings.length, 0, 'method named eval is not eval');
});
t('csv sink', function () {
  eq(st("function d(rows){ var b=new Blob([rows.join('\\n')],{type:'text/csv'}); }", 'rows'), 'UNSAFE');
  eq(st("function d(rows){ var b=new Blob([Safe.csv(rows)],{type:'text/csv'}); }", 'Safe.csv'), 'SAFE');
});
t('tolerance: odd syntax does not throw', function () {
  run('function f( { return `<b>${ `);');
  run("var a = '<b>' +");
  run('/* unterminated');
  run("var r = /<b>/.test(x) ? '<i>'+y+'</i>' : 'z';");
  run('');
});
t('multi-line chains and ASI', function () {
  var src = "function f(q){\n  return '<tr>'+\n    '<td>'+q.a+'</td>'+\n    '<td>'+esc(q.b)+'</td>'\n}\nfunction g(){ var x = 1\n  var y = '<b>'+z+'</b>'\n}";
  var r = run(src).findings;
  eq(r.filter(function (f) { return f.status === 'UNSAFE'; }).length, 2);
  eq(r.filter(function (f) { return f.status === 'SAFE'; }).length, 1);
  eq(run(src).findings.filter(function (f) { return f.snippet === 'q.a'; })[0].line, 3, 'line numbers');
  eq(run(src).findings.filter(function (f) { return f.snippet === 'q.a'; })[0].fn, 'f', 'function name');
});
t('CLI: --max-unsafe gate and exit codes', function () {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scan-'));
  var file = path.join(dir, 'x.js');
  fs.writeFileSync(file, "function f(q){ return '<b>'+q.name+'</b>'; }\n");
  var tool = path.join(__dirname, '..', 'tools', 'scan-unsafe.js');
  var out = path.join(dir, 'w.md');
  var r1 = cp.spawnSync(process.execPath, [tool, '--src', file, '--out', out], { encoding: 'utf8' });
  eq(r1.status, 0, 'exit 0 by default');
  if (!fs.existsSync(out)) throw new Error('worklist not written');
  eq(/UNSAFE 1 /.test(r1.stdout), true, 'counts printed: ' + r1.stdout);
  var r2 = cp.spawnSync(process.execPath, [tool, '--src', file, '--no-write', '--max-unsafe', '0'], { encoding: 'utf8' });
  eq(r2.status, 1, 'gate fails when UNSAFE > N');
  var r3 = cp.spawnSync(process.execPath, [tool, '--src', file, '--no-write', '--max-unsafe', '1'], { encoding: 'utf8' });
  eq(r3.status, 0, 'gate passes at N');
  var md = fs.readFileSync(out, 'utf8');
  eq(/\| 1 \| html \| text \| `q\.name`/.test(md), true, 'worklist row present');
  fs.rmSync(dir, { recursive: true, force: true });
});

console.log('scan-unsafe.test.js: ' + pass + ' passed, ' + failed.length + ' failed');
if (failed.length) { failed.forEach(function (f) { console.log('  FAIL ' + f); }); process.exit(1); }
