#!/usr/bin/env node
/* Builds the "Demo & instructions" page of Box Estimator: manual.html (see docs/GIF_GUIDE.md).
     docs/manual/*.md                chapters, read in file-name order; every "# Title" line starts a chapter
     docs/assets/gifs/<id>.gif       a demo (animated GIF); <id>.md = its written steps; <id>.jpg = its poster picture (made here)
   A line   <!-- gif:<id> -->   in a chapter becomes the figure of that demo: the poster picture with a big Play button (the GIF is loaded
   only when Play is pressed), then the "Watch and follow" box made from <id>.md. A demo whose GIF is missing is skipped with a warning
   (the build never fails for it). The first chapter, "Watch the demos", is a gallery of all demos, grouped by chapter, made here.
   The page is static and public: no API call, no company data. Its script and style are FILES (js/mysolar-manual.js, css/mysolar-manual.css: shared with the other apps, synced from mysolar-ui): the live
   server's Content-Security-Policy has no inline script, so an inline <script> or on...= attribute would be blocked (and the build refuses
   to write one).

   Usage:  node tools/build-manual.js [--root <folder>] [--out <file>]
     --root  folder that holds docs/manual and docs/assets/gifs (default: this repository); used by tests/demo-page.test.js with a temporary set
     --out   where to write the page (default: <root>/manual.html)
   Needs: the dev module "marked" (taken from the Sales & CRM Hub copy when it is not installed here) and python with Pillow (the posters). */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { spawnSync } = require('child_process');
let marked;
try { marked = require('marked').marked; } catch (e) { marked = require('C:/My solar/Sales CRM Hub/node_modules/marked').marked; }   /* dev tool: no package.json here, the Hub's copy is reused */

const TOOL_ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const opt = n => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const ROOT = path.resolve(opt('--root') || TOOL_ROOT);
const OUT = path.resolve(opt('--out') || path.join(ROOT, 'manual.html'));
const MD_DIR = 'docs/manual', GIF_DIR = 'docs/assets/gifs';

/* the fixed demo ids (the recording agents use exactly these); a GIF that is not on this list is still shown (after the others) with a warning */
const GIF_IDS = ['ch2-sign-in-and-home', 'ch2-menus-and-company-switch', 'ch2-name-menu-and-password', 'ch2-info-icons', 'ch3-brands-products-bom-templates', 'ch3-price-matrix', 'ch3-price-list',
  'ch4-customers-and-documents', 'ch5-new-estimate', 'ch5-save-print-and-status', 'ch5-revise-and-copy', 'ch6-purchase-list',
  'ch7-users-and-roles', 'ch7-companies-and-profile', 'ch7-settings-and-backup'];
const ROLES = ['Admin', 'Manager', 'User'];

const slugBase = s => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section';
const usedIds = new Set();
const uid = s => { let b = slugBase(s), id = b, n = 2; while (usedIds.has(id)) id = b + '-' + n++; usedIds.add(id); return id; };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escA = s => esc(s).replace(/"/g, '&quot;');
const plain = s => String(s).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const inline = s => marked.parseInline(String(s));
const sha8 = f => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex').slice(0, 8);   /* same stamp as tools/stamp-assets.js */

/* ---------- 1. the chapters: docs/manual/*.md, split at every "# Title" ---------- */
const mdDir = path.join(ROOT, MD_DIR);
const mdFiles = fs.existsSync(mdDir) ? fs.readdirSync(mdDir).filter(f => /\.md$/i.test(f)).sort() : [];
if (!mdFiles.length) console.warn('WARNING: no chapter files in ' + MD_DIR + ' (the page will only have the gallery)');
const chaptersSrc = [];            /* { title, md } */
mdFiles.forEach(f => {
  const lines = fs.readFileSync(path.join(mdDir, f), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n');
  let cur = null, fence = false;
  lines.forEach(l => {
    if (/^\s*(```|~~~)/.test(l)) fence = !fence;
    const m = !fence && /^#\s+(.+?)\s*#*\s*$/.exec(l);
    if (m) { cur = { title: m[1].trim(), file: f, lines: [] }; chaptersSrc.push(cur); return; }
    if (cur) cur.lines.push(l);
    else if (l.trim()) console.warn('WARNING: ' + f + ': text before the first "# Title" line is ignored');
  });
});
chaptersSrc.forEach(c => { c.md = c.lines.join('\n').replace(/^[ \t]*<!--\s*gif:([\w-]+)\s*-->[ \t]*$/gm, '\n\n<!--gif:$1-->\n\n'); });

/* ---------- 2. the demos: which GIFs exist, their text (<id>.md), their poster pictures ---------- */
const gifDir = path.join(ROOT, GIF_DIR);
const gifFiles = fs.existsSync(gifDir) ? fs.readdirSync(gifDir).filter(f => /\.gif$/i.test(f)).map(f => f.replace(/\.gif$/i, '')).sort() : [];
const have = new Set(gifFiles);
const missing = GIF_IDS.filter(id => !have.has(id)), extra = gifFiles.filter(id => !GIF_IDS.includes(id));
if (missing.length) console.warn('WARNING: ' + missing.length + ' demo GIF(s) not found in ' + GIF_DIR + ' (skipped): ' + missing.join(', '));
if (extra.length) console.warn('WARNING: GIF(s) not on the list of demo ids (shown at the end): ' + extra.join(', '));

function parseDemo(id) {
  const d = { id, title: id, learn: '', steps: [], tips: [], who: '', diff: [], hasText: false };
  const f = path.join(gifDir, id + '.md');
  if (!fs.existsSync(f)) { console.warn('WARNING: ' + id + '.md is missing: the demo is shown without its written steps'); return d; }
  d.hasText = true;
  const lines = fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n');
  let cur = 'pre', lastStep = false, para = [];
  const sec = { tips: [], who: [], diff: [], learn: [] };
  const flush = () => { if (para.length && sec[cur]) sec[cur].push(para.join(' ')); para = []; };
  const clean = s => s.replace(/^\s*\*{1,2}|\*{1,2}\s*$/g, '').replace(/^\s*[:\-]\s*/, '').trim();
  for (const l of lines) {
    let m = /^#\s+(.+)/.exec(l);
    if (m && d.title === id) { d.title = m[1].trim(); continue; }
    m = /^#{2,6}\s+(.+?)\s*:?\s*$/.exec(l);
    if (m) {
      flush(); lastStep = false;
      const h = m[1].toLowerCase();
      cur = /tip/.test(h) ? 'tips' : /who can/.test(h) ? 'who' : /look different|different/.test(h) ? 'diff' : /what you will learn/.test(h) ? 'learn' : /step/.test(h) ? 'steps' : 'x';
      continue;
    }
    m = /^\s*\**\s*what you will learn\s*\**\s*:?\s*\**\s*(.*)$/i.exec(l);
    if (m && (cur === 'pre' || cur === 'steps')) { const t = clean(m[1]); if (t) d.learn = t; else cur = 'learn'; lastStep = false; continue; }
    if (/^\s*\**steps?\**\s*:?\s*$/i.test(l)) { flush(); cur = 'steps'; lastStep = false; continue; }
    const n = /^\s*\d+[.)]\s+(.*)$/.exec(l);
    if (n && (cur === 'pre' || cur === 'steps')) { d.steps.push(n[1].trim()); lastStep = true; continue; }
    if (lastStep && /^\s+\S/.test(l) && !/^\s*[-*]\s/.test(l)) { d.steps[d.steps.length - 1] += ' ' + l.trim(); continue; }
    if (!l.trim()) { flush(); lastStep = false; continue; }
    if (sec[cur]) {
      const b = /^\s*[-*+]\s+(.*)$/.exec(l);
      if (b) { flush(); sec[cur].push(b[1].trim()); } else para.push(l.trim());
    }
  }
  flush();
  d.tips = sec.tips; d.diff = sec.diff; d.who = sec.who.join(' ');
  if (!d.learn && sec.learn.length) d.learn = sec.learn.join(' ');
  return d;
}

/* poster pictures: one small JPEG per GIF (middle frame), made by tools/gifs/poster.py (Pillow); an older poster is made again */
const info = {};
if (gifFiles.length) {
  const args = [path.join(__dirname, 'gifs/poster.py')].concat(gifFiles.map(id => path.join(gifDir, id + '.gif')));
  let r = spawnSync('python', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (r.error || r.status !== 0) r = spawnSync('python3', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (r.error || r.status !== 0) console.warn('WARNING: the poster pictures could not be made (python with Pillow is needed): ' + ((r.stderr || '') + (r.error ? r.error.message : '')).trim().slice(0, 200));
  else { try { Object.assign(info, JSON.parse(r.stdout)); } catch (e) { console.warn('WARNING: poster.py gave no readable answer'); } if (r.stderr && r.stderr.trim()) console.warn(r.stderr.trim()); }
}
const demos = {};
gifFiles.forEach(id => { demos[id] = parseDemo(id); });
const hasPoster = id => fs.existsSync(path.join(gifDir, id + '.jpg'));

/* ---------- 3. where each demo sits (chapter of its marker), in manual order ---------- */
const where = {}, order = [];
chaptersSrc.forEach((c, ci) => {
  const re = /<!--gif:([\w-]+)-->/g; let m;
  while ((m = re.exec(c.md))) {
    if (where[m[1]]) { console.warn('WARNING: the marker for ' + m[1] + ' is used twice (the second one is ignored)'); c.md = c.md.replace(m[0], ''); continue; }
    where[m[1]] = { chapter: c.title, n: ci }; order.push(m[1]);
  }
});
const shown = order.filter(id => have.has(id));                    /* ids that get a figure in a chapter */
order.filter(id => !have.has(id)).forEach(id => console.warn('WARNING: the chapters name the demo "' + id + '" but there is no ' + id + '.gif (the marker is skipped)'));
const unplaced = gifFiles.filter(id => !shown.includes(id));
unplaced.forEach(id => console.warn('WARNING: ' + id + '.gif has no <!-- gif:' + id + ' --> line in ' + MD_DIR + ' (it is listed in "Watch the demos" only)'));

/* ---------- 4. the first chapter "Watch the demos": a gallery grouped by chapter ---------- */
let galleryGroups = null;
if (shown.length || unplaced.length) {
  const groups = [];
  shown.forEach(id => { const key = where[id].chapter; let g = groups.find(x => x.key === key); if (!g) groups.push(g = { key, ids: [] }); g.ids.push(id); });
  if (unplaced.length) groups.push({ key: 'More demos', ids: unplaced, unplaced: true });
  galleryGroups = groups;
  chaptersSrc.unshift({ title: 'Watch the demos', file: '(built)', md: '<!--demo-intro-->\n\n' + groups.map((g, i) => '## ' + g.key + '\n\n<!--gallery:' + i + '-->\n').join('\n') });
}

/* ---------- 5. markdown -> html (a chapter is an h2 of the page, "## " is an h3, "### " an h4) ---------- */
const chapters = [];
marked.setOptions({ gfm: true, breaks: false });
function render(c) {
  const chId = uid(c.title);
  let html = marked.parse(c.md);
  /* "Tip: ...", "Note: ...", "Careful: ..." paragraphs become boxes */
  html = html.replace(/<p>(Careful|Warning|Tip|Note):\s*([\s\S]*?)<\/p>/g, (m, k, t) => {
    const cls = /Tip/.test(k) ? 'tip' : /Note/.test(k) ? 'note' : 'warn';
    return '<div class="adm ' + cls + '"><p><strong>' + (k === 'Careful' ? 'Warning' : k) + ':</strong> ' + t + '</p></div>';
  });
  /* headings get ids; h2 -> h3, h3 -> h4 ... (the chapter title is the page's h2) */
  const subs = [];
  html = html.replace(/<h([1-5])(?:\s[^>]*)?>([\s\S]*?)<\/h\1>/g, (m, lv, t) => {
    const L = +lv + 1, id = uid(plain(t));
    if (L === 3) subs.push({ id, title: plain(t) });
    return '<h' + L + ' id="' + id + '">' + t + '</h' + L + '>';
  });
  /* links that leave the site open in a new tab without handing over the opener */
  html = html.replace(/<a href="(https?:[^"]*)"/g, '<a href="$1" target="_blank" rel="noopener noreferrer"');
  chapters.push({ id: chId, title: c.title, subs, html });
}
chaptersSrc.forEach(render);

/* ---------- 6. demo pieces ---------- */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const PLAY_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="currentColor"/></svg>';
const secs = id => { if (!info[id]) return ''; const s = info[id].sec < 10 ? Math.max(1, Math.round(info[id].sec)) : Math.round(info[id].sec / 5) * 5; return 'about ' + s + (s === 1 ? ' second' : ' seconds'); };
function stage(id) {
  const d = demos[id], i = info[id] || {}, jpg = hasPoster(id) ? GIF_DIR + '/' + id + '.jpg' : BLANK;
  return '<div class="demo-stage"' + (i.w ? ' style="aspect-ratio:' + i.w + '/' + i.h + '"' : '') + '>' +
    '<img class="demo-img" src="' + jpg + '" data-poster="' + jpg + '" data-gif="' + GIF_DIR + '/' + id + '.gif"' + (i.w ? ' width="' + i.w + '" height="' + i.h + '"' : '') + ' loading="lazy" decoding="async" alt="Demo: ' + escA(d.title) + '. Press Play to watch it.">' +
    '<button type="button" class="demo-play" aria-label="Play the demo: ' + escA(d.title) + '"><span class="pb">' + PLAY_SVG + 'Play</span></button>' +
    '<div class="demo-bar"><button type="button" class="demo-restart" aria-label="Restart the demo: ' + escA(d.title) + '">Restart</button><button type="button" class="demo-stop" aria-label="Stop the demo: ' + escA(d.title) + '">Stop</button></div>' +
    '<div class="demo-msg demo-load" role="status">Loading the demo&hellip;</div>' +
    '<div class="demo-msg demo-fail" role="alert">The demo could not be loaded. Check your connection and press Play again.</div></div>';
}
function roleChips(d) {
  const t = d.who || '';
  const found = ROLES.filter(r => new RegExp('\\b' + r + '\\b', 'i').test(t));
  const rest = t.replace(new RegExp('\\b(' + ROLES.join('|') + ')\\b', 'ig'), '').replace(/\b(and|or|only|can|everyone|all|roles?|a|the|with|access|to|do|this)\b/ig, '').replace(/[\s,.;&\/\-()]+/g, '');
  return (found.length ? '<span class="chips">' + found.map(r => '<span class="chip">' + esc(r) + '</span>').join('') + '</span>' : '') +
    (t && (!found.length || rest) ? '<span class="who-t">' + inline(t) + '</span>' : '');
}
function follow(id) {
  const d = demos[id];
  if (!d.hasText) return '';
  return '<div class="follow"><div class="follow-h">Watch and follow</div>' +
    (d.learn ? '<p class="learn"><strong>What you will learn:</strong> ' + inline(d.learn) + '</p>' : '') +
    (d.steps.length ? '<ol class="steps">' + d.steps.map(s => '<li>' + inline(s) + '</li>').join('') + '</ol>' : '') +
    (d.tips.length ? '<div class="adm tip"><p><strong>Tips</strong></p><ul>' + d.tips.map(s => '<li>' + inline(s) + '</li>').join('') + '</ul></div>' : '') +
    (d.who ? '<div class="who"><strong>Who can do this</strong> ' + roleChips(d) + '</div>' : '') +
    (d.diff.length ? '<div class="adm note"><p><strong>If something looks different</strong></p><ul>' + d.diff.map(s => '<li>' + inline(s) + '</li>').join('') + '</ul></div>' : '') + '</div>';
}
const figure = id => '<figure class="demo" id="demo-' + id + '" data-id="' + id + '">' + stage(id) +
  '<figcaption><strong>' + esc(demos[id].title) + '</strong>' + (secs(id) ? ' <span class="demo-len">' + secs(id) + '</span>' : '') + '</figcaption>' + follow(id) + '</figure>';
function gallery(g) {
  return '<div class="gal">' + g.ids.map(id => { const d = demos[id];
    return '<article class="gcard" data-id="' + id + '">' + stage(id) + '<div class="gc-b"><p class="gc-t">' + esc(d.title) + (secs(id) ? ' <span class="demo-len">' + secs(id) + '</span>' : '') + '</p>' +
      (d.learn ? '<p class="gc-l">' + inline(d.learn.charAt(0).toUpperCase() + d.learn.slice(1)) + '</p>' : '') +
      (g.unplaced ? '' : '<a class="gc-go" href="#demo-' + id + '" aria-label="Read the steps: ' + escA(d.title) + '">Read the steps &rarr;</a>') + '</div>' + (g.unplaced ? follow(id) : '') + '</article>'; }).join('') + '</div>';
}
const intro = '<p>Short animated demos of the main tasks, recorded in the real program with made-up data. <strong>Press Play</strong> on a picture to watch it: nothing plays until you do, so the page stays light. Under each demo you find the same steps in writing, tips, who may do it, and what to check if your screen looks different. The same demos also sit inside the chapters, next to the text they belong to.</p>';

const filled = chapters.map(c => ({ id: c.id, title: c.title, subs: c.subs, html: c.html
  .replace(/<!--demo-intro-->/g, intro)
  .replace(/<!--gallery:(\d+)-->/g, (m, i) => galleryGroups ? gallery(galleryGroups[+i]) : '')
  .replace(/<!--gif:([\w-]+)-->/g, (m, id) => have.has(id) ? figure(id) : '') }));
const sections = filled.map(c => '<section class="chap" id="ch-' + c.id + '" aria-labelledby="' + c.id + '"><h2 id="' + c.id + '" tabindex="-1">' + esc(c.title) + '</h2>\n' + c.html + '</section>').join('\n');
const nav = filled.map(c => '<li class="nv-ch" data-ch="' + c.id + '"><a href="#' + c.id + '">' + esc(c.title) + '</a>' +
  (c.subs.length ? '<ul>' + c.subs.map(s => '<li><a href="#' + s.id + '">' + esc(s.title) + '</a></li>').join('') + '</ul>' : '') + '</li>').join('\n');

/* ---------- 7. the page ---------- */
const cssFile = path.join(TOOL_ROOT, 'css/mysolar-manual.css'), jsFile = path.join(TOOL_ROOT, 'js/mysolar-manual.js'), tokFile = path.join(TOOL_ROOT, 'css/mysolar-ui.css');
const stamp = (rel, f) => rel + (fs.existsSync(f) ? '?v=' + sha8(f) : '');
const html = '<!DOCTYPE html>\n<html lang="en" data-app="Box Estimator"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<meta name="color-scheme" content="light"><meta name="robots" content="noindex">' +
  '<title>Demo &amp; instructions - Box Estimator</title>' +
  '<link rel="icon" href="icons/favicon.svg" type="image/svg+xml">' +
  '<link rel="stylesheet" href="' + stamp('css/mysolar-ui.css', tokFile) + '"><link rel="stylesheet" href="' + stamp('css/mysolar-manual.css', cssFile) + '"><link rel="stylesheet" href="css/hub-skin-tokens.css"><link rel="stylesheet" href="css/hub-skin.css">' +
  '<script src="' + stamp('js/mysolar-manual.js', jsFile) + '"></script></head><body>' +
  '<a class="skip" href="#main">Skip to the text</a>' +
  '<header class="top"><button id="menubtn" class="btn o" type="button" aria-label="Show the chapters" aria-expanded="false" aria-controls="side">&#9776;</button>' +
  '<a class="btn o" id="backApp" href="./">&larr; Back to Box Estimator</a><span class="logo">MY SOLAR<small>Demo &amp; instructions</small></span><span class="sp"></span>' +
  '<div class="srch"><input id="q" type="search" placeholder="Search (press /)" title="Search the demos and instructions, for example: purchase, backup, margin" aria-label="Search the demos and instructions" autocomplete="off"><div id="res"></div></div>' +
  '<button id="pr" class="btn o" type="button">Print / PDF</button></header>' +
  '<div class="wrap"><nav id="side" aria-label="Chapters"><div class="t">Chapters</div><ul>' + nav + '</ul></nav>' +
  '<main id="main"><div class="crumb" id="crumb"></div>' + sections + '<div class="pager" id="pager"></div></main>' +
  '<aside id="onpage" aria-label="On this page"><div class="t">On this page</div><div id="onpage-list"></div></aside></div></body></html>\n';

/* the page must work under the live Content-Security-Policy: the one script is a file; nothing inline, no handler attributes */
const bad = [];
if ((html.match(/<script\b/g) || []).length !== 1 || /<script(?![^>]*\ssrc=)/i.test(html)) bad.push('an inline <script> (only <script src=...> is allowed)');
if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(html)) bad.push('an inline on...= event attribute');
if (/javascript:/i.test(html)) bad.push('a javascript: link');
if (/<(iframe|object|embed|form)\b/i.test(html)) bad.push('an iframe / object / embed / form');
if (bad.length) { console.error('BUILD REFUSED: the page would contain ' + bad.join(', ') + '. Remove it from the chapter text.'); process.exit(1); }

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
const gk = shown.concat(unplaced).reduce((a, id) => a + (info[id] ? info[id].kb : 0), 0);
console.log('MANUAL OK: ' + path.relative(process.cwd(), OUT).split(path.sep).join('/') + ' (' + Math.round(html.length / 1024) + ' KB, ' + chapters.length + ' chapters, ' + shown.length + ' of ' + GIF_IDS.length + ' demos in place' +
  (gk ? ', ' + (gk / 1024).toFixed(1) + ' MB of GIFs + ' + Object.keys(info).length + ' posters in ' + GIF_DIR : '') + ')');
