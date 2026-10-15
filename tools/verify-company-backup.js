#!/usr/bin/env node
/*
 * Box Estimator - checks a company backup file (the JSON from Settings > Data > "Download full company backup", GET export/company).
 *
 *   node tools/verify-company-backup.js company-backup_ALPHA_2026-10-15.json [--summary]
 *
 * File layout: {"data":<DATA>,"meta":<META>}. meta.sha256 is the SHA-256 of the exact bytes of <DATA> (everything between the first
 * '"data":' and the last ',"meta":'), so any changed, lost or added character is seen. Also checked: meta.app / meta.kind, and that
 * meta.counts matches the number of rows of every list section. Same algorithm as Export::verifyBackup in api/lib/Export.php.
 * Exit 0 = the file is intact, 1 = a problem (listed), 2 = bad usage. Reads the one file you name; writes nothing; needs no network.
 */
'use strict';
var fs = require('fs');
var crypto = require('crypto');

function verify(text) {
  var bad = [];
  if (typeof text !== 'string' || text.indexOf('{"data":') !== 0) return { ok: false, problems: ['not a Box Estimator backup (does not start with {"data":)'] };
  var cut = text.lastIndexOf(',"meta":');
  if (cut < 0 || text.charAt(text.length - 1) !== '}') return { ok: false, problems: ['meta block missing'] };
  var dataText = text.slice(8, cut), metaText = text.slice(cut + 8, -1), data, meta;
  try { data = JSON.parse(dataText); meta = JSON.parse(metaText); } catch (e) { return { ok: false, problems: ['the file is not valid JSON'] }; }
  if (!data || typeof data !== 'object' || !meta || typeof meta !== 'object') return { ok: false, problems: ['the file is not valid JSON'] };
  if (meta.sha256 !== crypto.createHash('sha256').update(dataText, 'utf8').digest('hex')) bad.push('sha256 of the data does not match meta.sha256');
  if (meta.app !== 'box-estimator' || meta.kind !== 'company-backup') bad.push('meta.app / meta.kind are not a company backup');
  Object.keys(meta.counts || {}).forEach(function (name) {
    if (!Array.isArray(data[name])) bad.push('count of ' + name + ' differs');
    else if (data[name].length !== meta.counts[name]) bad.push('count of ' + name + ' differs');
  });
  return { ok: bad.length === 0, problems: bad, meta: meta };
}

module.exports = { verify: verify };

if (require.main === module) {
  var args = process.argv.slice(2).filter(function (a) { return a.indexOf('--') !== 0; });
  if (args.length !== 1) { console.error('usage: node tools/verify-company-backup.js <backup.json> [--summary]'); process.exit(2); }
  var text;
  try { text = fs.readFileSync(args[0], 'utf8'); } catch (e) { console.error('cannot read ' + args[0] + ': ' + e.message); process.exit(2); }
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  var r = verify(text);
  if (r.ok) {
    console.log('OK  ' + args[0]);
    if (process.argv.indexOf('--summary') >= 0) {
      console.log('company ' + r.meta.company.id + ' ' + r.meta.company.name + ', made ' + r.meta.created_at + ' by ' + r.meta.created_by + ', schema ' + r.meta.schema_version);
      Object.keys(r.meta.counts).forEach(function (k) { console.log('  ' + k + ': ' + r.meta.counts[k]); });
    }
    process.exit(0);
  }
  console.log('PROBLEM  ' + args[0]);
  r.problems.forEach(function (p) { console.log('  - ' + p); });
  process.exit(1);
}
