#!/usr/bin/env node
/*
 * Static lint for db/migrations, db/rollback, db/bootstrap, db/tests (plain Node, no database needed).
 *   node tools/sql-lint.js            exit 1 when a rule is broken
 *
 * It is a SECOND opinion next to the real parser (tools/sql-parse.py with pglast) and the real run on a local PostgreSQL
 * (tools/db-local-test.py). What it checks:
 *   - every file: balanced quotes, parentheses and dollar-quotes; statements end with ';'; begin; ... commit; around the file
 *     (migrations, rollbacks, bootstrap, tests); migrations end with notify pgrst, 'reload schema'; before commit;
 *   - every create/drop is idempotent (if not exists / or replace / if exists / drop-before-create) in migrations;
 *   - nothing outside schema estimator is created or changed (no public., no create extension; storage policies excepted);
 *   - SECURITY DEFINER functions pin  set search_path = estimator, pg_temp ;
 *   - every function has an explicit revoke from public; an API grant only for functions that are meant to be callable;
 *   - every table: row level security enabled AND (policies | declared "closed to everybody");
 *   - every table with company_id has a stamp trigger or is declared stamp-free; money columns are numeric, never float;
 *   - object names are not created twice in different files; tables/views used by plain SQL statements exist at that point
 *     (function bodies are plpgsql and resolve at run time: they are listed as forward references, informational);
 *   - one rollback file per migration, in reverse; no secrets (keys, passwords, service_role JWT) in any file.
 */
'use strict';
var fs = require('fs'), path = require('path');
var root = path.join(__dirname, '..', 'db');
var problems = [], notes = [];
function bad(file, msg) { problems.push(path.basename(file) + ': ' + msg); }

function list(dir, re) {
  var d = path.join(root, dir);
  return fs.existsSync(d) ? fs.readdirSync(d).filter(function (f) { return re.test(f); }).sort().map(function (f) { return path.join(d, f); }) : [];
}
function rd(f) { return fs.readFileSync(f, 'utf8'); }

/* Tokenise: returns { code: text with comments and string contents blanked, dollar: [{tag, body, start}], ok, error } */
function scan(text, file) {
  var out = '', keep = '', i = 0, n = text.length, dollars = [];
  while (i < n) {
    var ch = text[i], nx = text[i + 1];
    if (ch === '-' && nx === '-') { while (i < n && text[i] !== '\n') i++; continue; }
    if (ch === '/' && nx === '*') { var e = text.indexOf('*/', i + 2); if (e < 0) { bad(file, 'unterminated /* comment'); return null; } out += ' '; keep += ' '; i = e + 2; continue; }
    if (ch === '\'') {
      var j = i + 1;
      while (j < n) { if (text[j] === '\'') { if (text[j + 1] === '\'') { j += 2; continue; } break; } j++; }
      if (j >= n) { bad(file, 'unterminated string literal at char ' + i); return null; }
      out += '\'\''; keep += text.slice(i, j + 1).replace(/;/g, '\u0001');
      i = j + 1; continue;
    }
    if (ch === '"') {
      var k = text.indexOf('"', i + 1);
      if (k < 0) { bad(file, 'unterminated quoted identifier'); return null; }
      out += text.slice(i, k + 1); keep += text.slice(i, k + 1); i = k + 1; continue;
    }
    if (ch === '$') {
      var m = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(text.slice(i, i + 40));
      if (m) {
        var tag = m[0], end = text.indexOf(tag, i + tag.length);
        if (end < 0) { bad(file, 'unterminated dollar quote ' + tag); return null; }
        dollars.push({ tag: tag, body: text.slice(i + tag.length, end), start: out.length });
        out += tag + 'BODY' + tag; keep += tag + 'BODY' + tag; i = end + tag.length; continue;
      }
    }
    out += ch; keep += ch; i++;
  }
  var depth = 0;
  for (var p = 0; p < out.length; p++) { if (out[p] === '(') depth++; else if (out[p] === ')') { depth--; if (depth < 0) { bad(file, 'unbalanced ) near: ' + out.slice(Math.max(0, p - 40), p + 1).replace(/\s+/g, ' ')); return null; } } }
  if (depth !== 0) { bad(file, 'unbalanced parentheses (' + depth + ' open)'); return null; }
  return { code: out, keep: keep, dollars: dollars };
}
function statements(code) {
  return code.split(';').map(function (s) { return s.replace(/\s+/g, ' ').replace(//g, ';').trim(); }).filter(Boolean);
}

var known = { tables: {}, views: {}, functions: {} };       /* created so far (across files, in order) */
var createdIn = {};
function note(kind, name, file) {
  var key = kind + ' ' + name;
  if (createdIn[key] && createdIn[key] !== path.basename(file)) bad(file, key + ' is also created in ' + createdIn[key]);
  createdIn[key] = createdIn[key] || path.basename(file);
}

/* ---------- migrations ---------- */
var migs = list('migrations', /^2\d{13}_estimator_.*\.sql$/);
if (!migs.length) bad('db/migrations', 'no migration files');
var apiFunctions = {}, allFunctions = {};
var tablesAll = {}, tablesRls = {}, tablesPolicy = {}, tablesStamp = {};
var closedTables = { number_counters: 1, login_attempts: 1 };
var noStamp = { profiles: 1, user_companies: 1, companies: 1, audit_log: 1, number_counters: 1, login_attempts: 1, quote_costs: 1, quote_bom_costs: 1, quote_item_costs: 1,
  quote_boms: 1, quote_items: 1 };    /* children written only by definer functions / parents carry the stamp / not editable */
var prevName = '';
migs.forEach(function (f) {
  var base = path.basename(f), text = rd(f);
  if (base <= prevName) bad(f, 'file names are not in ascending order');
  prevName = base;
  if (/^﻿/.test(text)) bad(f, 'has a BOM');
  if (/\r/.test(text)) bad(f, 'has CR characters (must be LF)');
  var sc = scan(text, f); if (!sc) return;
  var st = statements(sc.keep);
  if (st[0] !== 'begin') bad(f, 'must start with begin;');
  if (st[st.length - 1] !== 'commit') bad(f, 'must end with commit;');
  if (!/notify pgrst, 'reload schema';\s*commit;\s*$/.test(text.replace(/--[^\n]*/g, '').trim()) ) bad(f, "last statements must be: notify pgrst, 'reload schema'; commit;");
  st.forEach(function (s) {
    var low = s.toLowerCase();
    if (/^create extension/.test(low)) bad(f, 'creates an extension: ' + s.slice(0, 60));
    if (/\bpublic\./.test(low) && !/\bto public\b|\bfrom public\b/.test(low)) bad(f, 'touches schema public: ' + s.slice(0, 80));
    if (/^create (table|view|index|unique index|trigger|function|or replace function|or replace view)/.test(low)) {
      if (/^create table (?!if not exists)/.test(low)) bad(f, 'create table without if not exists: ' + s.slice(0, 70));
      if (/^create (unique )?index (?!if not exists)/.test(low)) bad(f, 'create index without if not exists: ' + s.slice(0, 70));
      if (/^create trigger/.test(low)) {
        var tn = /^create trigger (\w+) .* on (estimator\.\w+)/.exec(low);
        if (tn && !new RegExp('drop trigger if exists ' + tn[1] + ' on ' + tn[2].replace('.', '\\.')).test(sc.keep.toLowerCase().replace(/\s+/g, ' '))) bad(f, 'trigger ' + tn[1] + ' is not dropped before it is created');
      }
      if (/^create function/.test(low)) bad(f, 'create function without or replace: ' + s.slice(0, 70));
      if (/^create view/.test(low)) bad(f, 'create view without or replace');
    }
    if (/^drop (table|function|view|trigger|policy|schema|index)/.test(low) && !/^drop \w+ if exists/.test(low)) bad(f, 'drop without if exists: ' + s.slice(0, 70));
    if (/^alter table .* add constraint/.test(low)) {
      var cn = /add constraint (\w+)/.exec(low);
      if (cn && sc.code.toLowerCase().indexOf('drop constraint if exists ' + cn[1]) < 0) bad(f, 'add constraint ' + cn[1] + ' without drop constraint if exists');
    }
    var mt = /^create table if not exists estimator\.(\w+)/.exec(low);
    if (mt) { note('table', mt[1], f); known.tables[mt[1]] = 1; tablesAll[mt[1]] = f; if (/\b(real|double precision|float)\b/.test(low)) bad(f, 'float column in ' + mt[1]); }
    var mv = /^create or replace view estimator\.(\w+)/.exec(low);
    if (mv) { known.views[mv[1]] = 1; note('view', mv[1], f); }
    var re = /^alter table estimator\.(\w+) enable row level security/.exec(low);
    if (re) tablesRls[re[1]] = 1;
    /* plain statements may only use tables created earlier */
    if (!/^create (or replace )?function/.test(low) && !/^do /.test(low)) {
      var refRe = /\b(?:references|from|join|update|into|on) estimator\.(\w+)/g, rm;
      while ((rm = refRe.exec(low))) {
        var nm = rm[1];
        if (!known.tables[nm] && !known.views[nm] && !/^create (unique )?index/.test(low) && !/^create trigger/.test(low) && !/^drop /.test(low) && !/^alter table if exists/.test(low)) {
          if (!/_(select|insert|update|delete)\b/.test(nm) && !allFunctions[nm]) bad(f, 'uses estimator.' + nm + ' before it is created: ' + s.slice(0, 80));
        }
        if (/^create (unique )?index/.test(low) && !known.tables[nm]) bad(f, 'index on a table that does not exist yet: ' + nm);
      }
    }
    var ms = /^select estimator\._std_rls\('(\w+)'(, *('[^']*'|\w+))?/.exec(s);
    if (ms) { tablesRls[ms[1]] = 1; tablesPolicy[ms[1]] = 1; }
    var mst = /^select estimator\._stamp_and_audit\('(\w+)'(?:, *(true|false))?(?:, *(true|false))?/.exec(s);
    if (mst && mst[3] !== 'false') tablesStamp[mst[1]] = 1;
    if (/^create policy/.test(low)) { var mp = /on estimator\.(\w+)/.exec(low); if (mp) tablesPolicy[mp[1]] = 1; }
  });
  /* do-blocks that loop over table names call _std_rls: read the arrays of table names */
  sc.dollars.forEach(function (d) {
    var pr = /_std_rls\('(\w+)'/g, pm;
    while ((pm = pr.exec(d.body))) { tablesRls[pm[1]] = 1; tablesPolicy[pm[1]] = 1; }
    if (/_std_rls/.test(d.body)) {
      var arr = /foreach t in array array\[([^\]]*)\]/g, am;
      while ((am = arr.exec(d.body))) am[1].split(',').forEach(function (t) { t = t.replace(/['\s]/g, ''); if (t) { tablesRls[t] = 1; tablesPolicy[t] = 1; } });
    }
    if (/_stamp_and_audit/.test(d.body)) {
      var arr2 = /foreach t in array array\[([^\]]*)\]/g, am2;
      while ((am2 = arr2.exec(d.body))) am2[1].split(',').forEach(function (t) { t = t.replace(/['\s]/g, ''); if (t) tablesStamp[t] = 1; });
    }
  });
  /* functions */
  var fnRe = /create or replace function estimator\.(\w+)\s*\(([^)]*(?:\([^)]*\)[^)]*)*)\)([\s\S]*?)\$(\w*)\$/gi, fm;
  var codeLow = text.replace(/--[^\n]*/g, '');
  while ((fm = fnRe.exec(codeLow))) {
    var name = fm[1], head = fm[3].toLowerCase().replace(/\s+/g, ' '), argsSig = fm[2].replace(/\s+/g, ' ').trim();
    allFunctions[name] = f;
    if (/security definer/.test(head) && !/set search_path = estimator, pg_temp/.test(head)) bad(f, 'SECURITY DEFINER function ' + name + ' without set search_path = estimator, pg_temp');
    if (!/language (sql|plpgsql)/.test(head)) bad(f, 'function ' + name + ' without a language');
    var rev = new RegExp('revoke (all|execute) on function estimator\\.' + name + '\\b[^;]*from [^;]*\\bpublic\\b', 'i');
    var revMulti = new RegExp('revoke all on function [^;]*estimator\\.' + name + '\\b[^;]*from [^;]*\\bpublic\\b', 'i');
    if (!rev.test(codeLow) && !revMulti.test(codeLow)) bad(f, 'function ' + name + ' has no explicit revoke from public');
    var gr = new RegExp('grant execute on function [^;]*estimator\\.' + name + '\\b[^;]*to ([^;]*)', 'i').exec(codeLow);
    if (gr) apiFunctions[name] = gr[1].replace(/\s+/g, ' ');
  }
});
Object.keys(tablesAll).forEach(function (t) {
  var f = tablesAll[t];
  if (!tablesRls[t]) bad(f, 'table ' + t + ' has no row level security');
  if (!tablesPolicy[t] && !closedTables[t]) bad(f, 'table ' + t + ' has RLS but no policy (and is not declared closed)');
  if (!tablesStamp[t] && !noStamp[t]) bad(f, 'table ' + t + ' has no stamp trigger (created_at/by, updated_at/by)');
});
/* grants: anything granted to authenticated must not be an internal (underscore) function */
Object.keys(apiFunctions).forEach(function (n) {
  if (/^_/.test(n)) bad('migrations', 'internal function ' + n + ' is granted to ' + apiFunctions[n]);
  if (/\banon\b/.test(apiFunctions[n])) bad('migrations', 'function ' + n + ' is granted to anon');
});
['next_number', 'stamp_row', 'audit_row'].forEach(function (n) { if (apiFunctions[n] && /authenticated|service_role/.test(apiFunctions[n])) bad('migrations', n + ' must not be callable by API roles'); });
/* forward references inside function bodies (informational) */
migs.forEach(function (f) {
  var text = rd(f), created = {};
  migs.forEach(function (g) { if (g <= f) (rd(g).match(/create table if not exists estimator\.(\w+)/g) || []).forEach(function (m) { created[m.split('.')[1]] = 1; }); });
  var sc = scan(text, f); if (!sc) return;
  var seen = {};
  sc.dollars.forEach(function (d) {
    var re = /\b(?:from|join|into|update|delete from) estimator\.(\w+)/g, m;
    while ((m = re.exec(d.body))) if (tablesAll[m[1]] && !created[m[1]] && !seen[m[1]]) { seen[m[1]] = 1; notes.push(path.basename(f) + ': function body uses estimator.' + m[1] + ' created in a later file (resolved at run time)'); }
  });
});

/* ---------- rollbacks, bootstrap, tests ---------- */
var rbs = list('rollback', /\.sql$/);
migs.forEach(function (f) {
  var b = path.basename(f).replace(/\.sql$/, '_rollback.sql');
  if (!fs.existsSync(path.join(root, 'rollback', b))) bad(f, 'no rollback file ' + b);
});
if (!fs.existsSync(path.join(root, 'rollback', 'drop_estimator_all.sql'))) bad('rollback', 'drop_estimator_all.sql missing');
rbs.forEach(function (f) {
  var text = rd(f), sc = scan(text, f); if (!sc) return;
  var st = statements(sc.keep);
  if (st[0] !== 'begin' || st.indexOf('commit') < 0) bad(f, 'rollback must be one transaction (begin; ... commit;)');
  if (!/WARNING/.test(text)) bad(f, 'rollback without a big WARNING comment');
  st.forEach(function (s) { if (/\bpublic\./i.test(s) || /drop schema (?!if exists estimator)/i.test(s)) bad(f, 'rollback touches something outside estimator: ' + s.slice(0, 80)); });
});
list('bootstrap', /\.sql$/).concat(list('tests', /\.sql$/)).forEach(function (f) {
  var text = rd(f); scan(text, f);
  if (/\r/.test(text)) bad(f, 'has CR characters (must be LF)');
});
list('tests', /^(0\d_.*|parity)\.sql$/).forEach(function (f) {
  var text = rd(f), st = statements((scan(text, f) || { keep: '' }).keep);
  if (st[0] !== 'begin') bad(f, 'a test must start with begin;');
  if (st.indexOf('rollback') < 0) bad(f, 'a test must end with rollback;');
  if (/\bcommit\b/.test(st.join(';'))) bad(f, 'a test must never commit');
  if (!/select 'PASS' as result/.test(text)) bad(f, 'a test must end with the PASS row');
});

/* ---------- secrets ---------- */
list('', /\.sql$/).concat(['migrations', 'rollback', 'bootstrap', 'tests', 'local'].reduce(function (a, d) { return a.concat(list(d, /\.sql$/)); }, [])).forEach(function (f) {
  var t = rd(f);
  if (/eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/.test(t)) bad(f, 'looks like a JWT / API key');
  if (/(service_role|anon)[ _-]?key\s*[:=]\s*['"][^'"]{20,}/i.test(t)) bad(f, 'looks like a key');
  if (/password\s*=\s*'[^']{4,}'/i.test(t)) bad(f, 'looks like a password');
});

console.log('sql-lint: ' + migs.length + ' migrations, ' + rbs.length + ' rollbacks, ' + Object.keys(tablesAll).length + ' tables, ' + Object.keys(allFunctions).length + ' functions, ' + Object.keys(apiFunctions).length + ' granted functions');
notes.forEach(function (n) { console.log('  note  ' + n); });
if (problems.length) { problems.forEach(function (p) { console.log('  PROBLEM  ' + p); }); console.log(problems.length + ' problem(s)'); process.exit(1); }
console.log('sql-lint: no problems');
