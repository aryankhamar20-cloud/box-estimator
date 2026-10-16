#!/usr/bin/env node
/*
 * Static audit of the multi-company concept in db/migrations/*.sql (schema estimator).   DEV TOOL: reads files only, touches no database.
 *
 *   node tools/audit-company-scope.js            human report, exit 1 when a rule is broken
 *   node tools/audit-company-scope.js --md       the same as Markdown tables (pasted into docs/QA_MULTICOMPANY_*.md)
 *   node tools/audit-company-scope.js --json     machine readable
 *
 * What it checks (every statement is derived from the SQL text, nothing is hard coded about a table except the reviewed EXCEPTIONS below):
 *   T1  every table of the schema: has company_id? RLS enabled? which expression guards select / insert / update / delete? which API privileges (grants)?
 *       A business table (one that has company_id) must have a SELECT policy that names estimator.my_company_ids() and every write policy must name
 *       estimator.my_writable_company_ids() (archived company = read-only). A table with no write policy must have no INSERT/UPDATE/DELETE grant.
 *   T2  views are security_invoker (the caller's RLS applies).
 *   T3  every column x_id of a business table has a COMPOSITE foreign key (x_id, company_id), so a row can never point at another company's parent.
 *   T4  unique constraints / indexes of business tables start with company_id (or are keyed on a parent that is itself company-scoped).
 *   T5  every function the API role can execute and that takes ids from the client: the body must (a) gate on p_company with my_company_ids() /
 *       my_writable_company_ids() (or be an admin-only / own-row function) and (b) scope EVERY statement on a business table by company_id =
 *       p_company (or by a parent row that was itself read with that company). Statements that are not scoped are listed and must be in the
 *       reviewed table CHILD_OK below with the reason; a new unreviewed one fails the audit.
 *   T6  functions that are SECURITY DEFINER (they bypass RLS) are listed with their gate, so a reviewer sees the whole bypass surface.
 */
'use strict';
var fs = require('fs'), path = require('path');
var DIR = process.env.AUDIT_DIR || path.join(__dirname, '..', 'db', 'migrations');      // AUDIT_DIR: audit a mutated copy (see docs/QA_MULTICOMPANY_2026-10-16.md)
var args = process.argv.slice(2);
var MD = args.indexOf('--md') >= 0, JSON_OUT = args.indexOf('--json') >= 0;

/* ---------------------------------------------------------------- reviewed exceptions (each with its reason) */
var TABLE_EXCEPTIONS = {
  profiles: 'The login itself. A person has ONE role across companies, so the row has no company. Select: own row, or an admin. Write: admin only (insert/update, no delete). Which companies a person opens is user_companies.',
  companies: 'The tenant list itself (its id IS the company). Select: only companies in my_company_ids() (admin: all). Update: admin only (rename / archive). No insert policy (create_company() does it), no delete (archived, never deleted).',
  user_companies: 'The membership = the access grant. Select: own rows, or an admin. Write: admin only. company_id is a plain reference to companies.',
  audit_log: 'company_id is NULL for sign-in / session / profile events. Select: admin all, manager only the business events of own companies, user nothing. Insert: only into own companies or NULL, and never the events the database writes itself. Append-only (triggers).',
  login_attempts: 'Sign-in throttle, no company. RLS on, no policy and no grant: only the two service_role functions touch it.',
  number_counters: 'Counters per (company, series, period). RLS on, NO policy and NO grant: only next_number() / admin_set_counter() (definer, company checked) touch it.'
};
/* statements (function.table) that read or write a business table WITHOUT "company_id = p_company" in the same statement, reviewed by hand */
var CHILD_OK = {
  '_compute_quote_full.quote_costs': 'child row read by quote_id of a quote that was selected with id and company_id = p_company a few lines above',
  '_compute_quote_full.quote_bom_costs': 'child row read by quote_bom_id of a BOM row that was selected with quote_id = p_quote_id and company_id = p_company',
  '_compute_quote_full.quote_item_costs': 'child row read by quote_item_id of a line that was selected with quote_id, company_id = p_company',
  'master_usage.quote_items': 'SECURITY INVOKER: counts by the (globally unique) id of a master; RLS limits the rows to the caller\'s companies, so another company\'s rows are never counted',
  'master_usage.bom_template_items': 'SECURITY INVOKER: see quote_items',
  'master_usage.prices': 'SECURITY INVOKER: see quote_items',
  'master_usage.po_items': 'SECURITY INVOKER: see quote_items',
  'master_usage.pricelists': 'SECURITY INVOKER: see quote_items',
  'master_usage.products': 'SECURITY INVOKER: see quote_items',
  'master_usage.bom_templates': 'SECURITY INVOKER: see quote_items',
  'get_invoice.invoice_payments': 'SECURITY INVOKER; payments read by invoice_id of the invoice row v that is already filtered by v.company_id = p_company; join on company_id',
  'save_bom_template.bom_templates': 'the answer re-reads the template whose id v_id was created or locked with company_id = p_company in this same call',
  'po_items_progress.po_items': 'trigger, row of one PO: scoped by po_id and new.company_id (statement carries company_id = new.company_id)'
};
/* functions the API calls with NO company parameter, with the reason that is acceptable */
var NO_COMPANY_PARAM = {
  create_company: 'admin only (is_admin()); creates a NEW company',
  set_user_companies: 'admin only; the companies are ids that must exist; an admin opens all companies anyway',
  set_must_change_password: 'admin only; the target must belong to a company the admin opens',
  clear_must_change_password: 'own row only (auth.uid())',
  people: 'only colleagues who share a company with the caller (admin: all logins)',
  master_usage: 'SECURITY INVOKER, counts under the caller\'s RLS (ids are globally unique)',
  file_company: 'pure helper (parses a storage path)',
  file_customer: 'pure helper (parses a storage path)',
  ist_date: 'pure helper', today_ist: 'pure helper', fy_of: 'pure helper', format_doc_no: 'pure helper',
  auth_role: 'role of the caller', is_active_user: 'role of the caller', is_admin: 'role of the caller', can_manage: 'role of the caller', can_see_cost: 'role of the caller',
  my_company_ids: 'the caller\'s own companies', my_writable_company_ids: 'the caller\'s own active companies'
};

/* ---------------------------------------------------------------- reading */
var files = fs.readdirSync(DIR).filter(function (f) { return /^\d+.*\.sql$/.test(f); }).sort();
function stripComments(s) {            // removes -- comments outside single-quoted strings (keeps line structure)
  var out = '', i = 0, inStr = false;
  while (i < s.length) {
    var ch = s[i], two = s.substr(i, 2);
    if (inStr) { out += ch; if (ch === "'") { if (s[i + 1] === "'") { out += "'"; i += 2; continue; } inStr = false; } i++; continue; }
    if (ch === "'") { inStr = true; out += ch; i++; continue; }
    if (two === '--') { while (i < s.length && s[i] !== '\n') i++; continue; }
    out += ch; i++;
  }
  return out;
}
var SRC = files.map(function (f) { return { file: f, text: stripComments(fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r\n/g, '\n')) }; });
var ALL = SRC.map(function (s) { return s.text; }).join('\n');

function matchParen(s, open) {          // index of the ')' that closes the '(' at s[open]; quote aware
  var d = 0, inStr = false;
  for (var i = open; i < s.length; i++) {
    var c = s[i];
    if (inStr) { if (c === "'") inStr = false; continue; }
    if (c === "'") { inStr = true; continue; }
    if (c === '(') d++; else if (c === ')') { d--; if (d === 0) return i; }
  }
  return -1;
}
function splitTop(s, sep) {            // split on a separator at paren depth 0, outside quotes
  var out = [], d = 0, inStr = false, cur = '';
  for (var i = 0; i < s.length; i++) {
    var c = s[i];
    if (inStr) { cur += c; if (c === "'") inStr = false; continue; }
    if (c === "'") { inStr = true; cur += c; continue; }
    if (c === '(') d++; if (c === ')') d--;
    if (d === 0 && s.substr(i, sep.length) === sep) { out.push(cur); cur = ''; i += sep.length - 1; continue; }
    cur += c;
  }
  out.push(cur); return out;
}

/* ---------------------------------------------------------------- T1 tables, columns, FKs, uniques */
var tables = {};
(function () {
  var re = /create table if not exists estimator\.(\w+)\s*\(/g, m;
  while ((m = re.exec(ALL))) {
    var open = ALL.indexOf('(', m.index + m[0].length - 1), close = matchParen(ALL, open);
    var body = ALL.slice(open + 1, close);
    var t = tables[m[1]] = { name: m[1], cols: {}, fks: [], uniques: [], hasCompany: false, rls: false, policies: {}, grants: { insert: false, update: false, delete: false, select: false, updateCols: null } };
    splitTop(body, ',').forEach(function (part) {
      var p = part.trim().replace(/\s+/g, ' ');
      var fk = /^foreign key \(([^)]*)\) references estimator\.(\w+) \(([^)]*)\)/i.exec(p);
      if (fk) { t.fks.push({ cols: fk[1].split(',').map(function (x) { return x.trim(); }), ref: fk[2], refCols: fk[3].split(',').map(function (x) { return x.trim(); }) }); return; }
      var un = /^unique \(([^)]*)\)/i.exec(p);
      if (un) { t.uniques.push(un[1].split(',').map(function (x) { return x.trim(); })); return; }
      if (/^(check|constraint|primary key)/i.test(p)) { var pk = /^primary key \(([^)]*)\)/i.exec(p); if (pk) t.uniques.push(pk[1].split(',').map(function (x) { return x.trim(); })); return; }
      var col = /^(\w+) /.exec(p); if (!col) return;
      t.cols[col[1]] = p;
      if (col[1] === 'company_id') t.hasCompany = true;
      var ref = /references estimator\.(\w+)\((\w+)\)/i.exec(p);          // single column reference declared on the column
      if (ref) t.fks.push({ cols: [col[1]], ref: ref[1], refCols: [ref[2]], inline: true });
      if (/primary key/i.test(p)) t.uniques.push([col[1]]);
      if (/\bunique\b/i.test(p) && !/^\w+ \w+.*generated/.test(p)) t.uniques.push([col[1]]);
    });
  }
  // later ALTER TABLE ... add constraint ... foreign key
  var re2 = /alter table estimator\.(\w+) add constraint \w+\s+foreign key \(([^)]*)\) references estimator\.(\w+) \(([^)]*)\)/g;
  while ((m = re2.exec(ALL))) if (tables[m[1]]) tables[m[1]].fks.push({ cols: m[2].split(',').map(function (x) { return x.trim(); }), ref: m[3], refCols: m[4].split(',').map(function (x) { return x.trim(); }) });
  // unique indexes
  var re3 = /create unique index if not exists \w+ on estimator\.(\w+) \(([^;]*?)\)(?:\s+where [^;]*)?;/g;
  while ((m = re3.exec(ALL))) if (tables[m[1]]) tables[m[1]].uniques.push(splitTop(m[2], ',').map(function (x) { return x.trim(); }));
})();

/* ---------------------------------------------------------------- policies, in file order */
var events = [];    // {pos, kind:'std'|'create'|'drop'|'rls', ...}
(function () {
  var m;
  // constants of do-blocks
  var constList = [];                     // the same constant name is defined in several do-blocks: the nearest definition BEFORE the call counts
  var reC = /(\w+)\s+constant\s+text\s*:=\s*('(?:[^']|'')*')\s*;/g;
  while ((m = reC.exec(ALL))) constList.push({ pos: m.index, name: m[1], value: m[2].slice(1, -1).replace(/''/g, "'") });
  function constAt(name, pos) { var best = null; constList.forEach(function (c) { if (c.name === name && c.pos < pos && (!best || c.pos > best.pos)) best = c; }); return best ? best.value : undefined; }
  function evalExpr(e, pos) {
    if (e === null || e === undefined) return null;
    e = e.trim();
    if (/^null$/i.test(e)) return null;
    return splitTop(e, '||').map(function (p) {
      p = p.trim();
      if (p[0] === "'") return p.slice(1, -1).replace(/''/g, "'");
      var cv = constAt(p, pos); return cv !== undefined ? cv : '<?' + p + '>';
    }).join('');
  }
  // direct perform / select estimator._std_rls('t', sel, wr [, del])
  var reS = /estimator\._std_rls\(\s*('(\w+)'|t)\s*,/g;
  while ((m = reS.exec(ALL))) {
    var open = ALL.indexOf('(', m.index), close = matchParen(ALL, open);
    var argv = splitTop(ALL.slice(open + 1, close), ',');
    // re-join arguments broken by commas inside quoted strings handled by splitTop
    var names;
    if (m[2]) names = [m[2]];
    else {                                   // loop variable: find the enclosing foreach array
      var before = ALL.slice(0, m.index), fe = before.lastIndexOf('foreach t in array array[');
      var arrEnd = before.indexOf(']', fe);
      names = (before.slice(fe, arrEnd).match(/'(\w+)'/g) || []).map(function (x) { return x.replace(/'/g, ''); });
    }
    var sel = evalExpr(argv[1], m.index), wr = argv.length > 2 ? evalExpr(argv[2], m.index) : null, del = argv.length > 3 ? /true/i.test(argv[3]) : false;
    names.forEach(function (n) { events.push({ pos: m.index, kind: 'std', table: n, sel: sel, wr: wr, del: del }); });
  }
  var reE = /alter table estimator\.(\w+)\s+enable row level security/g;
  while ((m = reE.exec(ALL))) events.push({ pos: m.index, kind: 'rls', table: m[1] });
  var reP = /create policy (\w+) on estimator\.(\w+) for (select|insert|update|delete|all)\b[\s\S]*?;/g;
  while ((m = reP.exec(ALL))) {
    var txt = m[0], u = /\busing\s*\(/i.exec(txt), w = /with check\s*\(/i.exec(txt), using = null, chk = null;
    if (u) { var o1 = txt.indexOf('(', u.index), c1 = matchParen(txt, o1); using = txt.slice(o1 + 1, c1); }
    if (w) { var o2 = txt.indexOf('(', w.index), c2 = matchParen(txt, o2); chk = txt.slice(o2 + 1, c2); }
    events.push({ pos: m.index, kind: 'create', table: m[2], cmd: m[3], using: using, check: chk });
  }
  var reD = /drop policy if exists (\w+) on estimator\.(\w+)/g;
  while ((m = reD.exec(ALL))) events.push({ pos: m.index, kind: 'drop', table: m[2], name: m[1] });
  events.sort(function (a, b) { return a.pos - b.pos; });
  events.forEach(function (e) {
    var t = tables[e.table]; if (!t) return;
    if (e.kind === 'rls') t.rls = true;
    else if (e.kind === 'std') {
      t.rls = true; t.policies = {};
      t.policies.select = e.sel;
      if (e.wr) { t.policies.insert = e.wr; t.policies.update = e.wr; if (e.del) t.policies.delete = e.wr; }
    } else if (e.kind === 'drop') {
      var c = e.name.replace(e.table + '_', ''); delete t.policies[c];
    } else if (e.kind === 'create') {
      var cmds = e.cmd === 'all' ? ['select', 'insert', 'update', 'delete'] : [e.cmd];
      cmds.forEach(function (c) { var ex = (e.using || e.check || '').replace(/\s+/g, ' ').trim(); t.policies[c] = (e.cmd === 'all' && t.policies[c]) ? '(' + t.policies[c] + ') OR (' + ex + ')' : ex; });      // policies of one command are OR-ed
      if (e.cmd === 'update' && e.check) t.policies.update = (e.using || '').replace(/\s+/g, ' ') + '  WITH CHECK ' + e.check.replace(/\s+/g, ' ');
    }
  });
  // grants to authenticated
  var reG = /grant ([a-z, ]+?)\s+on\s+([^;]*?)\s+to\s+(authenticated[^;]*);/gi;
  while ((m = reG.exec(ALL))) {
    if (/\bfunction\b/i.test(m[2])) continue;
    var privs = m[1].toLowerCase(), list = m[2].replace(/\s+/g, ' ');
    list.split(',').map(function (x) { return x.trim(); }).forEach(function (x) {
      var n = /^estimator\.(\w+)$/.exec(x); if (!n || !tables[n[1]]) return;
      var g = tables[n[1]].grants;
      ['select', 'insert', 'update', 'delete'].forEach(function (p) { if (new RegExp('\\b' + p + '\\b').test(privs)) g[p] = true; });
    });
  }
  var reGC = /grant update \(([^)]*)\)\s+on\s+estimator\.(\w+)\s+to\s+authenticated/gi;
  while ((m = reGC.exec(ALL))) if (tables[m[2]]) tables[m[2]].grants.updateCols = m[1].replace(/\s+/g, ' ');
})();

/* views */
var views = [];
(function () {
  var re = /create or replace view estimator\.(\w+)\s*(with \(([^)]*)\))?\s*as/g, m;
  while ((m = re.exec(ALL))) views.push({ name: m[1], invoker: /security_invoker\s*=\s*on/i.test(m[3] || '') });
})();

/* ---------------------------------------------------------------- functions */
var funcs = [];
(function () {
  var re = /create or replace function estimator\.(\w+)\s*\(/g, m;
  while ((m = re.exec(ALL))) {
    var open = ALL.indexOf('(', m.index + m[0].length - 1), close = matchParen(ALL, open);
    var params = ALL.slice(open + 1, close);
    var rest = ALL.slice(close + 1, close + 1 + 1200);
    var tag = /\bas\s+(\$\w*\$)/.exec(rest);
    if (!tag) continue;
    var bodyStart = close + 1 + tag.index + tag[0].length, bodyEnd = ALL.indexOf(tag[1], bodyStart);
    var head = rest.slice(0, tag.index);
    funcs.push({
      name: m[1], argText: params,
      args: splitTop(params, ',').map(function (a) { var x = a.trim().split(/\s+/); return { name: x[0], type: x[1] || '' }; }).filter(function (a) { return a.name; }),
      definer: /security definer/i.test(head), invoker: /security invoker/i.test(head) || !/security definer/i.test(head), lang: (/language (\w+)/i.exec(head) || [])[1],
      trigger: /returns trigger/i.test(head),
      body: ALL.slice(bodyStart, bodyEnd), exposed: false
    });
  }
  var reG = /grant execute on function ([^;]*?) to ([a-z_, ]+);/gi;
  while ((m = reG.exec(ALL))) {
    if (!/authenticated/.test(m[2])) continue;
    var rg = /estimator\.(\w+)\(/g, n;
    while ((n = rg.exec(m[1]))) funcs.forEach(function (f) { if (f.name === n[1]) f.exposed = true; });
  }
})();

function statements(body) {            // statements of a function body, split at ';' outside quotes
  return splitTop(body, ';').map(function (s) { return s.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
}
var businessTables = Object.keys(tables).filter(function (n) { return tables[n].hasCompany; });
var problems = [], notes = [];
function problem(msg) { problems.push(msg); }

/* ---------------------------------------------------------------- evaluate T1 */
var tableRows = Object.keys(tables).sort().map(function (n) {
  var t = tables[n], p = t.policies, row = {
    table: n, company_id: t.hasCompany ? (/not null|primary key/i.test(t.cols.company_id || '') ? 'yes' : 'nullable') : 'no', rls: t.rls, select: p.select || '-', insert: p.insert || '-', update: p.update || '-', delete: p.delete || '-',
    grants: ['select', 'insert', 'update', 'delete'].filter(function (g) { return t.grants[g]; }).join(',') + (t.grants.updateCols ? (t.grants.update ? '' : ' update(' + t.grants.updateCols + ')') : ''),
    verdict: 'OK', why: ''
  };
  if (!t.rls) { row.verdict = 'FAIL'; problem(n + ': row level security is not enabled'); }
  if (TABLE_EXCEPTIONS[n]) { row.verdict = 'EXCEPTION'; row.why = TABLE_EXCEPTIONS[n]; return row; }
  if (!t.hasCompany) { row.verdict = 'FAIL'; problem(n + ': no company_id and no reviewed exception'); return row; }
  if (!/my_company_ids\(\)/.test(p.select || '')) { row.verdict = 'FAIL'; problem(n + ': SELECT policy does not name my_company_ids()'); }
  ['insert', 'update', 'delete'].forEach(function (c) {
    if (p[c] && !/my_writable_company_ids\(\)/.test(p[c])) { row.verdict = 'FAIL'; problem(n + ': ' + c.toUpperCase() + ' policy does not name my_writable_company_ids() (an archived company must be read-only)'); }
  });
  var anyWrite = t.grants.insert || t.grants.update || t.grants.delete || t.grants.updateCols;
  if (anyWrite && !p.insert && !p.update && !p.delete) { row.verdict = 'FAIL'; problem(n + ': has a write grant but no write policy'); }
  if (t.grants.insert && !p.insert) { row.verdict = 'FAIL'; problem(n + ': INSERT granted without an insert policy'); }
  if (t.grants.delete && !p.delete) { row.verdict = 'FAIL'; problem(n + ': DELETE granted without a delete policy'); }
  if (t.grants.update && !p.update) { row.verdict = 'FAIL'; problem(n + ': UPDATE granted without an update policy'); }
  if (!anyWrite && !p.insert && !p.update && !p.delete) row.why = 'read only for the API; written by SQL functions';
  return row;
});

/* T3 composite FKs */
var fkRows = [];
businessTables.forEach(function (n) {
  var t = tables[n];
  Object.keys(t.cols).forEach(function (c) {
    if (c === 'company_id' || !/(_id$|^reversal_of$|^voided_with_quote$)/.test(c)) return;
    if (/^(created_by|updated_by|restored_by|actor|user_id|entity_id)$/.test(c)) return;   // entity_id of audit_log is free text, not a reference
    var composite = t.fks.some(function (f) { return f.cols.length === 2 && f.cols[0] === c && f.cols[1] === 'company_id' && f.refCols[1] === 'company_id'; });
    var row = { table: n, column: c, composite: composite };
    if (!composite) {
      if (c === 'voided_with_quote') row.why = 'plain bigint, no foreign key: written only by set_quote_status() with the id of a quote that was locked with company_id = p_company; checked "is not null" by CHECK';
      else if (c === 'draft_key') row.why = '';
      else { problem(n + '.' + c + ': no composite foreign key (' + c + ', company_id)'); row.why = 'FAIL'; }
    }
    fkRows.push(row);
  });
});
/* quote_costs etc. keyed by the child id: PK column x_id with composite FK is covered by the loop above (columns named *_id). */

/* T4 uniques */
var uniqRows = [];
businessTables.forEach(function (n) {
  tables[n].uniques.forEach(function (u) {
    var ok = u[0] === 'company_id' || (u.length === 1 && (u[0] === 'id' || /_id$/.test(u[0]) || u[0] === 'storage_path' || u[0] === 'reversal_of' || u[0] === 'item_id'))
      || (u.length === 2 && u[1] === 'company_id' && u[0] === 'id') || /^(template_id|quote_id|quote_bom_id|po_id|pricelist_id)$/.test(u[0])
      || (n === 'user_companies' && u.join() === 'user_id,company_id');   // the membership key itself
    uniqRows.push({ table: n, key: u.join(', '), ok: ok });
    if (!ok) problem(n + ': unique key (' + u.join(', ') + ') does not start with company_id');
  });
});

/* T5 / T6 functions */
var funcRows = [];
funcs.filter(function (f) { return f.exposed; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }).forEach(function (f) {
  var hasP = f.args.some(function (a) { return a.name === 'p_company'; });
  var idArgs = f.args.filter(function (a) { return /^p_(id|\w+_id|\w+_ids|cells|header|items|input)$/.test(a.name) && a.name !== 'p_company'; }).map(function (a) { return a.name; });
  var gate = [];
  if (/my_writable_company_ids\(\)/.test(f.body)) gate.push('my_writable_company_ids');
  if (/my_company_ids\(\)/.test(f.body)) gate.push('my_company_ids');
  if (/is_admin\(\)/.test(f.body)) gate.push('is_admin');
  if (/can_manage\(\)/.test(f.body)) gate.push('can_manage');
  var row = { fn: f.name, security: f.definer ? 'DEFINER' : 'invoker', company_param: hasP, client_ids: idArgs, gate: gate, unscoped: [], verdict: 'OK', why: '' };
  if (!hasP) {
    if (NO_COMPANY_PARAM[f.name]) row.why = NO_COMPANY_PARAM[f.name];
    else { row.verdict = 'FAIL'; problem(f.name + '(): callable by the API, no p_company and no reviewed reason'); }
    funcRows.push(row); return;
  }
  var viaFull = /_compute_quote_full\(\s*p_company/.test(f.body);        // compute_quote() hands the gate to _compute_quote_full(), which checks p_company first
  if (viaFull) gate.push('via _compute_quote_full (my_company_ids)');
  var gated = viaFull || ((f.body.indexOf('p_company') >= 0) && gate.some(function (g) { return /company_ids/.test(g); }));
  if (f.invoker) {
    // security invoker: RLS decides; the company filter is still expected so the answer is of ONE company
    row.why = 'SECURITY INVOKER: the caller\'s RLS applies on every table read or written';
    if (f.lang === 'sql' || /company_id\s*=\s*p_company/.test(f.body) || /p_company\s*=\s*any/.test(f.body)) { /* fine */ } else { row.verdict = 'FAIL'; problem(f.name + '(): invoker function without a company filter'); }
  } else if (!gated) { row.verdict = 'FAIL'; problem(f.name + '(): SECURITY DEFINER with p_company but no my_company_ids()/my_writable_company_ids() gate'); }
  // statement-level scoping of every business table
  statements(f.body).forEach(function (s) {
    s = s.replace(/^(?:(?:if .*? then|elsif .*? then|else|begin|loop|for .*? loop|foreach .*? loop|exception when \w+ then)\s+)+/i, '');     // plpgsql control words in front of a statement
    var re = /\b(from|join|update|into|delete from)\s+estimator\.(\w+)/g, m, seen = {};
    while ((m = re.exec(s))) {
      var tn = m[2];
      if (!tables[tn] || !tables[tn].hasCompany || seen[tn]) continue;
      seen[tn] = true;
      if (tn === 'companies') continue;
      var scoped = new RegExp('company_id\\s*=\\s*(p_company|v_\\w+\\.company_id|new\\.company_id|c1\\.company_id)').test(s)
                || new RegExp('company_id\\s*=\\s*any').test(s)
                || (/^insert into/i.test(s) && /\(\s*company_id|\b\(?(company_id|p_company)\b/.test(s) && /p_company/.test(s))
                || (/v_\w+ estimator\.\w+%rowtype/.test(s));
      if (/^(select|insert|update|delete)/i.test(s) && scoped) continue;
      if (/^(select|insert|update|delete|with|return|perform|if|for|raise|get|v_|case|else|elsif|end)/i.test(s) || true) {
        if (scoped) continue;
        var key = f.name + '.' + tn;
        if (f.invoker && CHILD_OK[key]) { row.unscoped.push(tn + ' (reviewed: ' + CHILD_OK[key] + ')'); continue; }
        if (CHILD_OK[key]) { row.unscoped.push(tn + ' (reviewed: ' + CHILD_OK[key] + ')'); continue; }
        row.unscoped.push(tn + ' (NOT REVIEWED): ' + s.slice(0, 140));
        row.verdict = 'FAIL'; problem(f.name + '(): statement on ' + tn + ' is not scoped by company_id = p_company and is not in the reviewed list: ' + s.slice(0, 140));
      }
    }
  });
  // every client id must be checked: look for the "does not exist" style refusal near an id lookup is hard to prove textually;
  // the structural guarantee is (a) statement scoping above and (b) composite FKs (T3). Nothing more is claimed here.
  funcRows.push(row);
});

/* T5b every JOIN on a business table must join on company_id as well (a join by id alone could pair rows of two companies) */
var joinRows = [];
(function () {
  var re = /\bjoin\s+estimator\.(\w+)\s+(\w+)\s+on\s+([\s\S]*?)(?=\bwhere\b|\bjoin\b|\bleft\b|\border\b|\bgroup\b|\blimit\b|\bunion\b|\)|;|$)/gi, m;
  while ((m = re.exec(ALL))) {
    if (!tables[m[1]] || !tables[m[1]].hasCompany) continue;
    var ok = /company_id\s*=/.test(m[3]);
    joinRows.push({ table: m[1], alias: m[2], on: m[3].replace(/\s+/g, ' ').trim(), ok: ok });
    if (!ok) problem('join on ' + m[1] + ' ' + m[2] + ' does not include company_id: ' + m[3].replace(/\s+/g, ' ').trim());
  }
})();

/* ---------------------------------------------------------------- output */
var result = { files: files, tables: tableRows, views: views, foreign_keys: fkRows, uniques: uniqRows, functions: funcRows, joins: joinRows, definer_internal: funcs.filter(function (f) { return f.definer && !f.exposed && !f.trigger; }).map(function (f) { return f.name; }), problems: problems };
if (JSON_OUT) { console.log(JSON.stringify(result, null, 1)); process.exit(problems.length ? 1 : 0); }
function short(s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1) + '...' : s; }
function cell(s) { return String(s).replace(/\|/g, '\\|'); }
var out = [];
if (MD) {
  out.push('### T1 Tables (' + tableRows.length + ' in schema estimator)\n');
  out.push('| table | company_id | RLS | select guard | write guard (insert / update / delete) | API grants | verdict |', '|---|---|---|---|---|---|---|');
  tableRows.forEach(function (r) {
    var wr = ['insert', 'update', 'delete'].map(function (c) { return r[c] === '-' ? '-' : (/my_writable_company_ids/.test(r[c]) ? 'writable' : 'OTHER'); }).join(' / ');
    var sel = r.select === '-' ? 'none (closed)' : (/my_company_ids/.test(r.select) ? 'my_company_ids' + (/can_see_cost/.test(r.select) ? ' + can_see_cost' : '') + (/can_manage/.test(r.select) ? ' + can_manage' : '') + (/user_id = auth.uid/.test(r.select) ? ' + own rows' : '') : short(r.select, 60));
    out.push('| ' + [r.table, r.company_id, r.rls ? 'on' : 'OFF', cell(sel), wr, r.grants || 'none', r.verdict + (r.why ? ': ' + cell(short(r.why, 160)) : '')].join(' | ') + ' |');
  });
  out.push('\n### T2 Views\n', '| view | security_invoker |', '|---|---|');
  views.forEach(function (v) { out.push('| ' + v.name + ' | ' + (v.invoker ? 'yes' : '**NO**') + ' |'); });
  out.push('\n### T3 Parent references of business tables (' + fkRows.length + ' columns)\n');
  out.push('Composite (x_id, company_id) foreign key: ' + fkRows.filter(function (r) { return r.composite; }).length + ' of ' + fkRows.length + '. Without: ' + (fkRows.filter(function (r) { return !r.composite; }).map(function (r) { return r.table + '.' + r.column + ' (' + r.why + ')'; }).join('; ') || 'none') + '.');
  out.push('\n### T4 Unique keys: ' + uniqRows.length + ' keys, ' + uniqRows.filter(function (u) { return !u.ok; }).length + ' not starting with company_id or a company-scoped parent.');
  out.push('\n### T5 Functions callable by the API role (' + funcRows.length + ')\n');
  out.push('| function | security | p_company | client ids | gate | unscoped statements | verdict |', '|---|---|---|---|---|---|---|');
  funcRows.forEach(function (r) { out.push('| ' + [r.fn, r.security, r.company_param ? 'yes' : 'no', r.client_ids.join(', ') || '-', r.gate.join(' + ') || '-', cell(r.unscoped.map(function (u) { return short(u, 110); }).join('; ') || (r.why ? r.why : 'none')), r.verdict].join(' | ') + ' |'); });
  out.push('\n### T6 SECURITY DEFINER functions the API role cannot call (internal): ' + result.definer_internal.join(', '));
  out.push('\n**Problems: ' + problems.length + '**' + (problems.length ? '\n- ' + problems.join('\n- ') : ''));
} else {
  out.push('files: ' + files.join(', '));
  out.push('\nT1 TABLES (' + tableRows.length + ')');
  tableRows.forEach(function (r) { out.push(('  ' + r.table + '                              ').slice(0, 30) + ' company_id=' + r.company_id + ' rls=' + (r.rls ? 'on ' : 'OFF') + ' ' + r.verdict + (r.why ? '  - ' + short(r.why, 90) : '')); });
  out.push('\nT2 VIEWS'); views.forEach(function (v) { out.push('  ' + v.name + ' security_invoker=' + v.invoker); });
  out.push('\nT3 composite parent FKs: ' + fkRows.filter(function (r) { return r.composite; }).length + '/' + fkRows.length + ' columns');
  fkRows.filter(function (r) { return !r.composite; }).forEach(function (r) { out.push('  without: ' + r.table + '.' + r.column + ' ' + r.why); });
  out.push('\nT4 unique keys: ' + uniqRows.length + ', not company-scoped: ' + uniqRows.filter(function (u) { return !u.ok; }).length);
  out.push('\nT5 FUNCTIONS callable by the API role (' + funcRows.length + ')');
  funcRows.forEach(function (r) { out.push('  ' + (r.fn + '                                   ').slice(0, 30) + r.security + ' ' + (r.company_param ? 'p_company' : 'no-company') + ' ids[' + r.client_ids.join(',') + '] gate[' + r.gate.join('+') + '] ' + r.verdict + (r.unscoped.length ? '\n      reviewed unscoped: ' + r.unscoped.map(function (u) { return short(u, 100); }).join('\n                         ') : '') + (r.why ? '  - ' + short(r.why, 80) : '')); });
  out.push('\nT6 internal definer functions: ' + result.definer_internal.join(', '));
  out.push('\nPROBLEMS: ' + problems.length); problems.forEach(function (p) { out.push('  - ' + p); });
}
console.log(out.join('\n'));
process.exit(problems.length ? 1 : 0);
