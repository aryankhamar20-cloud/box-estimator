#!/usr/bin/env node
'use strict';
/* Box Estimator - render timings of the masters pages with a big catalogue (no browser, no dependencies).
 *
 *   node tools/bench-masters.js                       2,000 products x 30 brands, then 59 brands
 *   node tools/bench-masters.js --products 2000 --brands 59
 *   node tools/bench-masters.js --root <folder with js/>      time another copy of the code (for a before / after comparison)
 *   node tools/bench-masters.js --only "Price Matrix page|Products"   only the rows whose name contains one of these words
 *   node tools/bench-masters.js --json                machine-readable
 *
 * The REAL js files run in a vm context with a tiny fake DOM (tests/lib-env.js). Every number is the time the HTML builders need in
 * Node; a browser adds layout and paint on top, which is why the screens also page their rows (150 / 200 per screen).
 * tests/bench.test.js fails when a page or a search is slower than a generous limit.
 */
var path = require('path');
var E = require('../tests/lib-env.js');

function parseArgs(argv) {
  var o = { products: 2000, brands: [30, 59], root: path.join(__dirname, '..'), json: false, density: 0.5 };
  for (var i = 2; i < argv.length; i++) {
    var a = argv[i];
    if (a === '--products') o.products = +argv[++i];
    else if (a === '--brands') o.brands = [+argv[++i]];
    else if (a === '--root') o.root = path.resolve(argv[++i]);
    else if (a === '--json') o.json = true;
    else if (a === '--density') o.density = +argv[++i];
    else if (a === '--only') o.only = String(argv[++i]).split('|');      // only rows whose name contains one of these words
  }
  return o;
}

/* a catalogue the size of the QA report: nProducts products in 14 categories, nBrands brands, ~density of the pairs priced,
   40 BOM templates of 10 lines, 300 customers */
function buildData(nProducts, nBrands, density) {
  var cats = ['Enclosure', 'DC Protection', 'AC Protection', 'AC Control', 'Wiring', 'Cable', 'Glands & Lugs', 'Structural', 'Indicators', 'Others', 'Meters', 'Inverters', 'Batteries', 'Panels'];
  var brands = [], products = [], prices = {}, boms = [], customers = [], seed = 12345;
  function rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
  for (var b = 0; b < nBrands; b++) brands.push({ id: 'b' + b, n: 'Brand ' + b, cat: 'Primary', on: 1, note: 'note ' + b });
  for (var p = 0; p < nProducts; p++) products.push({ id: 'p' + p, n: 'Product ' + p + ' MCB ' + (p % 63) + 'A', cat: cats[p % cats.length], spec: 'spec ' + (p % 17) + ' 1000V', size: (p % 9) + 'x' + (p % 7), unit: p % 5 === 0 ? 'Mtr' : 'Nos', on: 1 });
  products.forEach(function (pr) { brands.forEach(function (br) { if (rnd() < density) prices[br.id + '_' + pr.id] = Math.round(50 + rnd() * 9000) / 10; }); });
  for (var t = 0; t < 40; t++) {
    var items = [];
    for (var i = 0; i < 10; i++) { var pi = (t * 37 + i * 101) % nProducts; items.push({ pid: 'p' + pi, bid: 'b' + ((t + i) % nBrands), qty: 1 + (i % 3) }); }
    boms.push({ id: 't' + t, n: 'Template ' + t, cat: 'DCDB', specs: 'specs ' + t, tags: ['a'], custom: true, items: items });
  }
  for (var c = 0; c < 300; c++) customers.push({ id: 'c' + c, name: 'Customer ' + c, firm: 'Firm ' + c, phone: '+91 98765 ' + (10000 + c), city: 'City ' + (c % 20), type: 'Installer', documents: [] });
  return { brands: brands, products: products, prices: prices, boms: boms, customers: customers, cats: cats };
}

function ms(fn) { var t = process.hrtime.bigint(); var r = fn(); return { ms: Number(process.hrtime.bigint() - t) / 1e6, out: r }; }

function runOne(opts, nBrands) {
  var env = E.makeEnv({ root: opts.root });
  var d = buildData(opts.products, nBrands, opts.density);
  env.sb.__d = JSON.stringify(d);
  env.run("(function(){ var d = JSON.parse(__d); DB.brands = d.brands; DB.products = d.products; DB.prices = d.prices; DB.boms = d.boms; DB.customers = d.customers; DB.product_cats = d.cats.slice(); DB.units = ['Nos','Mtr','Set']; DB.bomGroups = ['DCDB']; })();");
  var rows = [];
  function add(name, kind, fn) {
    if (opts.only && !opts.only.some(function (w) { return name.indexOf(w) >= 0; })) return;
    var r = ms(fn); rows.push({ name: name, kind: kind, ms: Math.round(r.ms * 10) / 10, chars: typeof r.out === 'string' ? r.out.length : null }); }
  function call(code) { return function () { return env.run(code); }; }

  add('Price Matrix page', 'page', call('rPrice()'));
  env.run("pmFilter = 'mcb 12';");
  add('Price Matrix search (body only)', 'search', call('_pmBodyHtml()'));
  env.run("pmFilter = '';");
  add('Masters > Brands', 'page', call('rMBrands()'));
  env.run("brandSearch = 'brand 1';");
  add('Brands search', 'search', call('_brandRows().count'));
  env.run("brandSearch = '';");
  add('Masters > Products', 'page', call('rMProds()'));
  env.run("prodSearch = 'mcb 12';");
  add('Products search', 'search', call('_prodRows().count'));
  env.run("prodSearch = '';");
  add('Masters > Categories', 'page', call('rMCats()'));
  add('Masters > BOM templates', 'page', call('rMBoms()'));
  add('Customers page', 'page', call('rCustomers()'));
  env.run("_plView = 'list';");
  add('Price list (list view)', 'page', call("plRefresh(); document.getElementById('pl-body').innerHTML"));
  env.run("_plView = 'pivot'; _plLimit = 1e9;");
  add('Price list (pivot, ALL rows: info only)', 'info', call("plRefresh(); document.getElementById('pl-body').innerHTML"));
  env.run("_plView = 'pivot'; _plLimit = typeof PL_PAGE === 'undefined' ? 1e9 : PL_PAGE;");
  add('Price list (pivot, first page; old code has no paging)', 'page', call("plRefresh(); document.getElementById('pl-body').innerHTML"));
  env.run("_plFilter = 'mcb 12';");
  add('Price list search', 'search', call("plRefresh(); document.getElementById('pl-body').innerHTML"));
  env.run("_plFilter = '';");
  /* Dashboard: the "Price coverage" card was the slow part. priceCoverage() exists after the fix; before it the same numbers came from a
     filter over all prices for every category x product. */
  add('Dashboard price coverage', 'page', call(
    "typeof priceCoverage === 'function' ? JSON.stringify(priceCoverage()) : JSON.stringify([...new Set(DB.products.map(function(pp){return pp.cat;}))].map(function(cat){ var pr=DB.products.filter(function(pp){return pp.cat===cat;}); return Object.keys(DB.prices).filter(function(k){return pr.some(function(pp){return k.endsWith('_'+pp.id);});}).length; }))"));
  add('Brand / product usage counts (delete check)', 'search', call("SU.brandUsage(DB, 'b1').prices + SU.productUsage(DB, 'p1').prices"));
  return { products: opts.products, brands: nBrands, prices: Object.keys(d.prices).length, rows: rows };
}

function run(opts) {
  opts = Object.assign(parseArgs(['', '']), opts || {});
  return opts.brands.map(function (n) { return runOne(opts, n); });
}
module.exports = { run: run, buildData: buildData };

if (require.main === module) {
  var o = parseArgs(process.argv);
  var res = run(o);
  if (o.json) console.log(JSON.stringify(res, null, 1));
  else res.forEach(function (r) {
    console.log('\n' + r.products + ' products x ' + r.brands + ' brands, ' + r.prices + ' prices  (' + path.relative(process.cwd(), o.root) + ')');
    r.rows.forEach(function (x) { console.log('  ' + (x.name + '                                        ').slice(0, 44) + String(x.ms).padStart(9) + ' ms   ' + (x.chars != null ? Math.round(x.chars / 1024) + ' KB' : '')); });
  });
}
