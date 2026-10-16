#!/usr/bin/env node
/* CSS-A alias check: renders each LEGACY markup of the Box Estimator next to the PACKAGE markup it is meant to equal, inside the live page,
 * and prints every computed-style difference (box, type, colours). A pair with no line printed is identical.
 *   node tools/mock-api.js 8881      then      node tools/css-alias-check.js --port 8881 [--width 1280] [--only btn,badge]
 * DEV TOOL, never shipped. */
'use strict';
var puppeteer; try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = require('C:/My solar/Sales CRM Hub/node_modules/puppeteer-core'); }
var args = process.argv.slice(2), o = {};
for (var i = 0; i < args.length; i++) if (args[i].slice(0, 2) === '--') o[args[i].slice(2)] = args[++i];
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
/* [group, name, legacy html, package html] ; "$" is replaced by the text content */
var PAIRS = [
  ['btn', 'bA primary', '<button class="bA">Save</button>', '<button class="btn btn-primary">Save</button>'],
  ['btn', 'bA sm primary', '<button class="bA sm">Save</button>', '<button class="btn btn-primary">Save</button>'],
  ['btn', 'sm secondary', '<button class="sm">Save</button>', '<button class="btn btn-secondary">Save</button>'],
  ['btn', 'sm bG secondary', '<button class="sm bG">Save</button>', '<button class="btn btn-secondary">Save</button>'],
  ['btn', 'xs small', '<button class="xs">Edit</button>', '<button class="btn btn-secondary btn-sm">Edit</button>'],
  ['badge', 'tag plain', '<span class="tag">Draft</span>', '<span class="badge badge-secondary">Draft</span>'],
  ['badge', 'tag tT', '<span class="tag tT">Won</span>', '<span class="badge badge-success">Won</span>'],
  ['badge', 'tag tR', '<span class="tag tR">Lost</span>', '<span class="badge badge-danger">Lost</span>'],
  ['badge', 'tag tB', '<span class="tag tB">Sent</span>', '<span class="badge badge-info">Sent</span>'],
  ['badge', 'tag tA', '<span class="tag tA">Inv</span>', '<span class="badge badge-primary">Inv</span>'],
  ['badge', 'stat-chip', '<span class="stat-chip">0 sent</span>', '<span class="badge badge-secondary">0 sent</span>'],
  ['badge', 'stat-chip up', '<span class="stat-chip up">0 won</span>', '<span class="badge badge-success">0 won</span>'],
  ['badge', 'stat-chip down', '<span class="stat-chip down">0 win</span>', '<span class="badge badge-danger">0 win</span>'],
  ['badge', 'badge badge-ok', '<span class="badge badge-ok">PIN</span>', '<span class="badge badge-success">PIN</span>'],
  ['badge', 'badge badge-neu', '<span class="badge badge-neu">PIN</span>', '<span class="badge badge-secondary">PIN</span>'],
  ['badge', 'badge badge-warn', '<span class="badge badge-warn">PIN</span>', '<span class="badge badge-warning">PIN</span>'],
  ['badge', 'badge badge-err', '<span class="badge badge-err">PIN</span>', '<span class="badge badge-danger">PIN</span>'],
  ['alert', 'notice', '<div class="notice">Hello</div>', '<div class="alert alert-info">Hello</div>'],
  ['alert', 'notice warn', '<div class="notice warn">Hello</div>', '<div class="alert alert-warning">Hello</div>'],
  ['alert', 'notice ok', '<div class="notice ok">Hello</div>', '<div class="alert alert-success">Hello</div>'],
  ['alert', 'notice err', '<div class="notice err">Hello</div>', '<div class="alert alert-danger">Hello</div>'],
  ['field', 'finp text', '<input class="finp" value="abc">', '<input class="o_input" value="abc">'],
  ['field', 'finp select', '<select class="finp"><option>abc</option></select>', '<select class="form-select"><option>abc</option></select>'],
  ['progress', 'prog', '<div class="prog"><div class="prog-fill" style="width:50%"></div></div>', '<div class="progress"><div class="progress-bar" style="width:50%"></div></div>'],
  ['card', 'card', '<div class="card">x</div>', '<div class="o_card">x</div>'],
  ['list', 'table', '<div class="rt-wrap"><table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>a</td><td>b</td></tr></tbody></table></div>',
    '<div class="o_list_renderer"><table class="o_list_table"><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>a</td><td>b</td></tr></tbody></table></div>'],
  ['kpi', 'kpi label', '<div class="kpi"><div class="kpi-l">Total</div><div class="kpi-v">12</div></div>', '<div class="o_scorecard"><div class="o_scorecard_label">Total</div><div class="o_scorecard_value">12</div></div>'],
  ['empty', 'empty', '<div class="empty"><div class="empty-title">No quotes yet</div><div class="empty-sub">Help</div></div>', '<div class="o_view_nocontent"><div class="o_nocontent_help"><p class="o_view_nocontent_smiling_face">No quotes yet</p><p>Help</p></div></div>']
];
var PROPS = ['display', 'height', 'minHeight', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'marginTop', 'marginBottom', 'borderTopWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderTopColor', 'borderBottomColor', 'borderTopLeftRadius',
  'fontSize', 'fontWeight', 'lineHeight', 'color', 'backgroundColor', 'textTransform', 'textAlign', 'gap', 'boxShadow', 'whiteSpace'];
(async function () {
  var b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  var p = await b.newPage(); await p.setCacheEnabled(false);
  await p.setViewport({ width: +(o.width || 1280), height: 900 });
  await p.goto('http://127.0.0.1:' + (o.port || 8881) + '/?api=1', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#sl-email');
  await p.type('#sl-email', 'admin@mock.test'); await p.type('#sl-pass', 'mock-admin-pass-1'); await p.keyboard.press('Enter');
  await p.waitForSelector('#sl-email', { hidden: true }); await sleep(2500);
  await p.evaluate("go('quotes')"); await sleep(800);
  var only = o.only ? o.only.split(',') : null, total = 0, same = 0;
  for (var pr of PAIRS) {
    if (only && only.indexOf(pr[0]) < 0) continue;
    var diffs = await p.evaluate(function (pair, props) {
      var host = document.querySelector('#cnt .fin') || document.querySelector('#cnt');
      var a = document.createElement('div'), c = document.createElement('div');
      a.innerHTML = pair[2]; c.innerHTML = pair[3]; host.appendChild(a); host.appendChild(c);
      var ea = a.firstElementChild, ec = c.firstElementChild, out = [];
      function cmp(x, y, path) {
        var sx = getComputedStyle(x), sy = getComputedStyle(y);
        props.forEach(function (k) { if (sx[k] !== sy[k]) out.push(path + '.' + k + ': ' + sx[k] + '  vs  ' + sy[k]); });
        var cx = x.children, cy = y.children;
        for (var i = 0; i < Math.min(cx.length, cy.length); i++) cmp(cx[i], cy[i], path + '>' + (cx[i].className || cx[i].tagName).toString().split(' ')[0]);
      }
      cmp(ea, ec, (ea.className || ea.tagName).toString().split(' ').join('.'));
      a.remove(); c.remove(); return out;
    }, pr, PROPS);
    total++; if (!diffs.length) same++;
    console.log((diffs.length ? 'DIFF ' : 'same ') + pr[0] + ' / ' + pr[1]);
    diffs.slice(0, o.all ? 99 : 8).forEach(function (d) { console.log('      ' + d); });
  }
  console.log(same + ' of ' + total + ' pairs identical');
  await b.close();
})().catch(function (e) { console.error(e); process.exit(1); });
