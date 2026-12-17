#!/usr/bin/env node
/* Data-entry fields are boxes (css/entry-boxes.css).   node tests/entry-boxes.test.js
   Starts its own mock API, then runs tools/entry-audit.js at 1280 and 390 px over every screen and dialog where people type (quote editor, Configure BOM,
   customers, masters, price matrix, price list, product orders, company profile, settings, users, companies, change password, reason / notes dialogs):
   every visible, editable control must be drawn as a box (1px border on all four sides and a background). Read-only values and the control-panel search
   boxes are left out on purpose. Plus static checks of the stylesheet: tokens only, no !important, linked last. Skipped with a NOTE without Chrome. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { spawn, spawnSync } = require('child_process');
const REPO = path.resolve(__dirname, '..');
let PORT = +(process.env.ENTRY_BOXES_PORT || 0);   /* 0 = ask the system for a free port (a fixed port may be taken by another tool) */
const freePort = () => new Promise((res, rej) => { const srv = require('net').createServer(); srv.listen(0, '127.0.0.1', () => { const p = srv.address().port; srv.close(() => res(p)); }); srv.on('error', rej); });
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let passes = 0, fails = 0;
const check = (n, ok, extra) => { console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (extra ? '  ' + extra : '')); if (ok) passes++; else fails++; };
setTimeout(() => { console.log('entry-boxes.test.js: TIMED OUT after 240 s'); process.exit(1); }, 240000).unref();

const css = fs.readFileSync(path.join(REPO, 'css/entry-boxes.css'), 'utf8');
const html = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8');
const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
check('entry-boxes.css uses no raw colour (tokens only)', !/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(code));
check('entry-boxes.css has no !important', !/!important/.test(code));
check('entry-boxes.css is the last app stylesheet in index.html (the Hub skin layer may follow it)', (() => { const l = (html.match(/<link rel="stylesheet" href="css\/[^"]+"/g) || []).filter((x) => !/hub-skin|css\/min-/.test(x)); return /entry-boxes\.css/.test(l[l.length - 1] || ''); })());
check('the old flat-line table rules are gone from components.css', !/\.iet td input:not\(\[type=checkbox\]\)[^{]*\{[^}]*border: 0;/.test(fs.readFileSync(path.join(REPO, 'css/components.css'), 'utf8')));

(async () => {
  if (!fs.existsSync(CHROME)) { console.log('NOTE  Chrome not found: the browser audit is skipped'); return finish(); }
  if (!PORT) PORT = await freePort();
  const mock = spawn('node', [path.join(REPO, 'tools/mock-api.js'), String(PORT)], { cwd: REPO, stdio: 'ignore' });
  try {
    let up = false; for (let k = 0; k < 40 && !up; k++) { await sleep(250); up = await new Promise(r => http.get('http://127.0.0.1:' + PORT + '/', res => { res.resume(); r(res.statusCode === 200); }).on('error', () => r(false))); }
    check('the mock API started on port ' + PORT, up);
    if (!up) return;
    const r = spawnSync('node', [path.join(REPO, 'tools/entry-audit.js'), '--port', String(PORT), '--widths', '1280,390'], { cwd: REPO, encoding: 'utf8', timeout: 200000 });
    const out = (r.stdout || '') + (r.stderr || '');
    const bad = out.split('\n').filter(l => /^FAIL /.test(l));
    const m = /(\d+) fields seen, (\d+) not boxed/.exec(out);
    check('every editable field of ' + (m ? m[1] : '?') + ' on every screen and dialog (1280 and 390 px) is a box', r.status === 0 && m && +m[2] === 0 && +m[1] > 150, (r.status === 0 && m && +m[2] === 0) ? '' : (bad.slice(0, 3).join(' | ') || out.slice(-200)));
  } finally { mock.kill(); }
  finish();
})().catch(e => { console.error(e); fails++; finish(); });

function finish() { console.log(fails ? fails + ' FAILED (' + passes + ' passed)' : 'ALL PASSED (' + passes + ')'); process.exit(fails ? 1 : 0); }
