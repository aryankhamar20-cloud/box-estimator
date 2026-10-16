'use strict';
/* node tools/qa-shot.js <width> <role> <theme> <page> [out.png]  : one screenshot of a page (debug helper) */
var L = require('./qa-ux-lib');
(async function () {
  var a = process.argv.slice(2);
  var b = await L.launch();
  var s = await L.open(b, { width: +(a[0] || 1280), height: +(process.env.H || 800), as: a[1] || 'admin', theme: a[2] === 'dark' ? 'dark' : 'light' });
  var p = s.page;
  await p.evaluate(function (x) { go(x); }, a[3] || 'dash'); await L.sleep(1200);
  if (process.env.JS) { var r = await p.evaluate(process.env.JS); console.log(JSON.stringify(r)); await L.sleep(600); }
  await p.screenshot({ path: a[4] || (process.env.TEMP + '/qa-shot.png'), fullPage: !!process.env.FULL });
  await b.close();
})().catch(function (e) { console.error(e); process.exit(1); });
