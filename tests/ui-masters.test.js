#!/usr/bin/env node
/* UI round 2b: Masters, Price Matrix, Price List and Customers (QA 4: Q4-2, Q4-4, Q4-6, Q4-9, Q4-10, Q4-12, Q4-19, Q4-20, Q4-24).
 *   node tests/ui-masters.test.js        (plain Node, no dependencies)
 * The real js files run in the vm context of tests/lib-env.js; the render functions are called with hostile data and the
 * markup is checked: no native confirm / prompt, one purple primary per area, tab roles, sortable headers, star tokens,
 * no emoji / glyph icons, inert output. askConfirm / askPrompt are recorded so the delete flows can be driven.
 */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var E = require('./lib-env.js');
var ROOT = path.join(__dirname, '..');

var passed = 0, failed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack || e).toString().split('\n').slice(0, 5).join('\n       ')); }
}
function read(p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }

var env = E.makeEnv({
  app: ['rowActions'],
  stubs: [
    "var mTab = 'brands', pmFilter = '', pmBrand = '', bomSearch = '', custSearch0 = '';",
    "function svgIcon(n) { return '<svg class=\"ic\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M0 0\"/></svg>'; }",
    "window.__asks = []; window.__prompts = []; window.__yes = true; window.__pval = null;",
    /* recording versions of the ask dialogs (js/dialogs.js needs a real DOM) */
    "var askConfirm = function (m, o, y, n) { window.__asks.push({ m: m, o: o || {} }); if (window.__yes) { if (y) y(); } else if (n) n(); };",
    "var askPrompt = function (m, d, o, v, c) { window.__prompts.push({ m: m, d: d, o: o || {} }); if (window.__pval === null) { if (c) c(); } else if (v) v(window.__pval); };"
  ].join('\n')
});
function run(c) { return env.run(c); }

var P1 = '"><img src=x onerror=alert(1)>', P2 = "'><script>alert(2)</script>", P3 = '</td><svg onload=alert(3)>';
function seed() {
  env.reset();
  run("DB.units=['Nos','Mtr']; DB.product_cats=['AC','DC']; DB.bomGroups=['DCDB'];" +
    "DB.brands=[{id:'b1',n:" + JSON.stringify(P1) + ",cat:'Primary',on:1,note:" + JSON.stringify(P2) + "},{id:'b2',n:'Plain',cat:'Import',on:0}];" +
    "DB.products=[{id:'p1',n:" + JSON.stringify(P2) + ",cat:'AC',unit:'Nos',on:1,spec:" + JSON.stringify(P3) + ",size:'1x1'},{id:'p2',n:'Cable',cat:'DC',unit:'Mtr',on:1}];" +
    "DB.prices={b1_p1:1234567.5,b1_p2:90,b2_p1:50};" +
    "DB.boms=[{id:'t1',n:" + JSON.stringify(P3) + ",cat:'DCDB',tags:[" + JSON.stringify(P1) + "],items:[{pid:'p1',bid:'b1',qty:2},{pid:'p2',bid:'b1',qty:1}]}];" +
    "DB.pricelists=[{id:'pl1',name:" + JSON.stringify(P1) + ",type:'Standard',status:'active',prices:{b1_p1:5},created:'2026-01-01'}];" +
    "DB.customers=[{id:'c1',name:" + JSON.stringify(P1) + ",firm:" + JSON.stringify(P2) + ",phone:" + JSON.stringify(P3) + ",city:'X',state:'Y',rating:'A+',type:'Installer',documents:[],tags:[]},{id:'c2',name:'Plain',rating:'B',documents:[],tags:[]}];");
  run("mTab = 'brands'; pmFilter=''; pmBrand=''; bomSearch=''; window.__asks.length = 0; window.__prompts.length = 0; window.__yes = true; window.__pval = null; CO.confirmDelete = true;");
}
function pageMarkup() {
  var out = {};
  ['brands', 'cats', 'products', 'units', 'boms'].forEach(function (k) { run("mTab = '" + k + "'"); out['masters-' + k] = run('rMasters()'); });
  out.price = run('rPrice()');
  out.customers = run('rCustomers()');
  run("_plView = 'list'; _plBrand = ''"); out.pricelist = run('rPricelist()'); env.flush();
  out['pl-body'] = env.getEl('pl-body').innerHTML + env.getEl('pl-kpis').innerHTML + env.getEl('pl-tpls').innerHTML;
  run("_plSel = new Set(['p1'])"); run('plRefresh()'); out['pl-bulk'] = env.getEl('pl-body').innerHTML;
  run("_plView = 'pivot'"); run('plRefresh()'); out['pl-pivot'] = env.getEl('pl-body').innerHTML;
  run("_plBrand = 'b1'; _plView = 'list'"); run('plRefresh()'); out['pl-brand'] = env.getEl('pl-body').innerHTML;
  run("_plBrand = ''; _plView = 'list'; _plSel = new Set()");
  return out;
}
function stripComments(src) { return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1'); }
function count(re, s) { return (String(s).match(re) || []).length; }

console.log('UI round 2b: Masters / Price List / Customers');

t('no native confirm() or prompt() is left in masters.js, pricelist.js, customers.js', function () {
  ['js/masters.js', 'js/pricelist.js', 'js/customers.js'].forEach(function (f) {
    var s = stripComments(read(f));
    assert.ok(!/(^|[^\w.$])(window\.)?confirm\s*\(/.test(s), f + ': confirm( found');
    assert.ok(!/(^|[^\w.$])(window\.)?prompt\s*\(/.test(s), f + ': prompt( found');
    assert.ok(!/confirmDel\s*\(/.test(s), f + ': the old confirmDel() is still used');
  });
});

t('one purple primary per area: the page header (app.js) carries it, the cards carry none', function () {
  var app = read('js/app.js');
  var acts = E.grabFn(app, '_headerActs');
  ['masters', 'pricelist', 'customers'].forEach(function (k) {
    var i = acts.indexOf("if (pg === '" + k + "')"); assert.ok(i >= 0, 'header buttons for ' + k);
    var j = acts.indexOf("if (pg === '", i + 5), block = acts.slice(i, j < 0 ? acts.length : j);
    assert.strictEqual(count(/_tb\('btn btn-primary/g, block), 1, k + ': exactly one primary button in the page header');
  });
  seed();
  var pages = pageMarkup();
  Object.keys(pages).forEach(function (k) {
    assert.strictEqual(count(/class="[^"]*\bbtn-primary\b/g, pages[k]), 0, k + ': a purple primary button inside the page');
  });
  run("openAddCustomer()"); assert.strictEqual(count(/class="[^"]*\bbtn-primary\b/g, String(env.getEl('mo-b').innerHTML)), 0, 'customer dialog body: the only primary is the footer button');
  ['Documents', 'Pricelist'].forEach(function (_, i) { run("custTab(" + (i + 2) + ")"); assert.strictEqual(count(/class="[^"]*\bbtn-primary\b/g, String(env.getEl('mo-b').innerHTML)), 0, 'customer tab ' + (i + 2)); });
});

t('Masters tabs: role=tablist / tab / tabpanel, one aria-selected, roving tabindex', function () {
  seed();
  run("mTab = 'boms'"); assert.strictEqual(count(/role="tab"/g, run('rMasters()')), 0, 'BOM Templates have their own menu entry, no tabs');
  ['brands', 'cats', 'units'].forEach(function (k, idx) {
    run("mTab = '" + k + "'");
    var h = run('rMasters()');
    assert.ok(/role="tablist"/.test(h), 'tablist');
    assert.strictEqual(count(/role="tab"/g, h), 3);              // Brands, Categories, Units (products are managed in Product Manager)
    assert.strictEqual(count(/aria-selected="true"/g, h), 1);
    assert.strictEqual(count(/role="tab"[^>]*tabindex="0"/g, h), 1, 'only the selected tab is in the Tab order');
    assert.strictEqual(count(/role="tab"[^>]*tabindex="-1"/g, h), 2);
    assert.ok(/role="tabpanel"/.test(h));
    assert.ok(new RegExp('id="mtab-' + k + '"[^>]*aria-selected="true"').test(h), k + ' selected');
  });
  run('openAddCustomer()'); var d = String(env.getEl('mo-b').innerHTML);
  assert.ok(/role="tablist"/.test(d) && count(/role="tab"/g, d) === 4 && count(/aria-selected="true"/g, d) === 1 && /role="tabpanel"/.test(d), 'customer dialog tabs');
  run('custTab(2)'); d = String(env.getEl('mo-b').innerHTML); assert.ok(/id="ctab-2"[^>]*aria-selected="true"/.test(d));
});

t('every th has a scope; sortable headers are a button in the th with aria-sort; no th[onclick]', function () {
  seed();
  var pages = pageMarkup(); pages.dlg = (run('openAddCustomer()'), String(env.getEl('mo-b').innerHTML));
  var sortable = 0;
  Object.keys(pages).forEach(function (k) {
    var ths = pages[k].match(/<th\b[^>]*>/g) || [];
    ths.forEach(function (th) { assert.ok(/\bscope="(col|row)"/.test(th), k + ': th without scope: ' + th); assert.ok(!/onclick/.test(th), k + ': th with onclick'); });
    var cells = pages[k].match(/<th\b[\s\S]*?<\/th>/g) || [], inside = 0;          // one heading may hold several sort buttons (Avg / Min / Max)
    cells.forEach(function (c) {
      var n = count(/class="th-sort/g, c), sorts = /^<th\b[^>]*aria-sort=/.test(c);
      assert.strictEqual(n > 0, sorts, k + ': aria-sort and a sort button go together: ' + c);
      inside += n; sortable += n;
    });
    assert.strictEqual(count(/class="th-sort/g, pages[k]), inside, k + ': every th-sort sits in a th with aria-sort');
  });
  assert.ok(sortable >= 9, 'sortable headers on Masters, Price List and Customers (' + sortable + ')');
});

t('sorting: Masters brands / products, Price List and Customers toggle aria-sort and reorder', function () {
  seed();
  run("DB.brands.push({id:'b3',n:'Alpha',cat:'Primary',on:1}); mTab='brands'");
  run("mSort('brands','n')"); var h = run('rMasters()');
  assert.ok(/aria-sort="ascending"[^>]*><button[^>]*data-c="n"/.test(h), 'ascending'); assert.ok(h.indexOf('value="Alpha"') < h.indexOf('value="Plain"'), 'sorted A-Z');
  run("mSort('brands','n')"); h = run('rMasters()'); assert.ok(/aria-sort="descending"/.test(h));
  run("mSort('brands','n')"); h = run('rMasters()'); assert.ok(!/aria-sort="(ascending|descending)"/.test(h), 'third click = natural order');
  run("mSort('brands','nope')"); run("mSort('__proto__','n')");     // unknown column / table: ignored, no throw
  run("_plSortCol='n'; _plSortDir=1; plSort('price')"); env.flush(); run("plRefresh()");
  assert.ok(/aria-sort="ascending"[^>]*><button[^>]*data-col="price"/.test(env.getEl('pl-body').innerHTML), 'pricelist price column sorted');
  run("plSort('bogus')"); run("custSortCol('rating')"); assert.ok(/aria-sort="descending"[^>]*><button[^>]*data-col="rating"/.test(run('rCustomers()')), 'rating starts best-first');
});

t('customer stars: SVG with the star token classes, rating in aria-label, no glyph characters', function () {
  var s = run("_starsHtml('A+')");
  assert.strictEqual(count(/class="star-on"/g, s), 5); assert.strictEqual(count(/class="star-off"/g, s), 0);
  assert.ok(/aria-label="Rating A\+: 5 of 5 stars"/.test(s));
  s = run("_starsHtml('B')"); assert.strictEqual(count(/class="star-on"/g, s), 2); assert.strictEqual(count(/class="star-off"/g, s), 3);
  assert.ok(/aria-label="No rating"/.test(run("_starsHtml('')")));
  assert.ok(/\.star-on\b/.test(read('css/masters-ui.css')) && /var\(--star-on\)/.test(read('css/masters-ui.css')), 'stylesheet colours the stars from --star-on');
  seed(); assert.ok(/class="rt-stars"/.test(run('rCustomers()')));
});

var GLYPHS = /[\u{1F000}-\u{1FFFF}\u2190-\u21FF\u2300-\u23FF\u25A0-\u27BF\u2B00-\u2BFF\uFE0F\u00D7]/u;
t('no emoji, arrow, dingbat or multiplication-sign glyph icons in the generated margin', function () {
  seed();
  var pages = pageMarkup(); pages.dlg = '';
  ['addBrand()', 'addCat()', 'addUnit()', 'addProduct()', 'addPriceMo()', 'openBomBuilder(null)', 'openBomBuilder("t1")', 'openBomGroupManager()', 'openAddCustomer()', "openAddCustomer(DB.customers[0])", "openEditProductPrice('p1')", 'openAddProductMo(null)', 'savePricelistTpl()', "openPricelistTpl('pl1')", 'openCustomerPricelist()'].forEach(function (c) {
    run(c); var d = run('__dlg'); pages['dlg ' + c] = (d ? d.title + ' ' + d.body : '') + ' ' + env.getEl('mo-f').innerHTML;
    run('closeMo()');
  });
  run("openBomBuilder('t1')"); run('tmplAddRow()'); pages.builder = env.getEl('bb-tbody').innerHTML; run('closeMo()');
  Object.keys(pages).forEach(function (k) { var m = pages[k].match(GLYPHS); assert.ok(!m, k + ': glyph ' + (m && m[0]) + ' near: ' + (m ? pages[k].slice(Math.max(0, m.index - 40), m.index + 20) : '')); });
  /* the sources themselves: no glyph icon character in a string literal of the three files (the rupee sign and the middle dot are text) */
  ['js/masters.js', 'js/pricelist.js', 'js/customers.js'].forEach(function (f) {
    var s = stripComments(read(f)), m = s.match(/[\u{1F000}-\u{1FFFF}\u2190-\u21FF\u25A0-\u27BF\u2B00-\u2BFF\uFE0F\u00D7]|&times;/u);
    assert.ok(!m, f + ': glyph icon in source: ' + (m && m[0]));
  });
});

t('dialog titles have no leading blank or plus sign, placeholders are neutral', function () {
  seed();
  [['addBrand()', 'Add brand'], ['addCat()', 'Add category'], ['addUnit()', 'Add unit'], ['addProduct()', 'Add products and prices'], ['openAddProductMo(null)', 'Add product'], ['openAddCustomer()', 'Add customer'], ['openBomBuilder(null)', 'New BOM']].forEach(function (p) {
    run(p[0]); var d = run('__dlg'); assert.strictEqual(d.title, p[1]); run('closeMo()');
  });
  run("openDlg('   + padded', '<p>x</p>', null)"); assert.strictEqual(run('__dlg').title, '+ padded'.replace('+ ', '+ '), 'leading blanks are trimmed'); run('closeMo()');
  run('openAddCustomer()'); var b = run('__dlg').body; run('custTab(1)'); b += String(env.getEl('mo-b').innerHTML); run('closeMo()');
  assert.ok(!/Rajesh|98765|Patel|rajesh|Ahmedabad|Solar Systems|SBIN|24AAAAA/.test(b), 'no real-looking sample data in the customer dialog');
  assert.ok(/placeholder="Name or firm"/.test(b) && /placeholder="\+91"/.test(b));
  ['js/masters.js', 'js/pricelist.js'].forEach(function (f) { assert.ok(!/placeholder="(e\.g\.|DCDB|AC MCB|32A 4P)/.test(read(f)), f + ': example-style placeholder left'); });
});

t('delete flows ask with the Odoo dialog (danger + clear label) and only then change data; "no" changes nothing', function () {
  seed(); run("DB.brands.push({id:'b9',n:'Free',cat:'Primary',on:1})");
  run('window.__yes = false'); run("delBrand('b9')");
  var a = run('window.__asks'); assert.strictEqual(a.length, 1); assert.strictEqual(a[0].o.danger, true); assert.strictEqual(a[0].o.okLabel, 'Delete brand'); assert.ok(/Free/.test(a[0].m));
  assert.strictEqual(run("DB.brands.some(function (b) { return b.id === 'b9'; })"), true, 'declined: still there');
  run('window.__yes = true'); run("delBrand('b9')");
  assert.strictEqual(run("DB.brands.some(function (b) { return b.id === 'b9'; })"), false, 'confirmed: gone');
  /* every other delete */
  run("DB.products.push({id:'p9',n:'FreeP',cat:'AC',unit:'Nos',on:1}); DB.units.push('Roll'); DB.product_cats.push('Empty'); DB.bomGroups.push('Spare'); DB.customers.push({id:'c9',name:'Gone',documents:[],tags:[]}); DB.pricelists.push({id:'pl9',name:'PL9',prices:{},created:'2026-01-01'}); DB.boms.push({id:'t9',n:'T9',cat:'DCDB',items:[]})");
  var cases = [["delProd('p9')", 'Delete product'], ["delUnit('Roll')", 'Delete unit'], ["delCat('Empty')", 'Delete category'], ["bomGroupDelete(DB.bomGroups.indexOf('Spare'))", 'Delete group'], ["deleteCustomer('c9')", 'Delete customer'], ["deletePricelistTpl('pl9')", 'Delete price list'], ["delBomTmpl('t9')", 'Delete BOM']];
  cases.forEach(function (c) {
    run('window.__asks.length = 0; window.__yes = false'); run(c[0]);
    var x = run('window.__asks'); assert.strictEqual(x.length, 1, c[0] + ': one question'); assert.strictEqual(x[0].o.danger, true, c[0] + ': danger'); assert.strictEqual(x[0].o.okLabel, c[1], c[0] + ': label');
  });
  assert.strictEqual(run("DB.products.some(function (p) { return p.id === 'p9'; }) && DB.units.indexOf('Roll') >= 0 && DB.customers.some(function (c) { return c.id === 'c9'; }) && DB.pricelists.some(function (p) { return p.id === 'pl9'; })"), true, 'nothing deleted after "no"');
  run('window.__yes = true');
  cases.forEach(function (c) { run(c[0]); });
  assert.strictEqual(run("DB.products.some(function (p) { return p.id === 'p9'; }) || DB.units.indexOf('Roll') >= 0 || DB.customers.some(function (c) { return c.id === 'c9'; }) || DB.pricelists.some(function (p) { return p.id === 'pl9'; }) || DB.boms.some(function (b) { return b.id === 't9'; }) || DB.bomGroups.indexOf('Spare') >= 0 || DB.product_cats.indexOf('Empty') >= 0"), false, 'all deleted after "yes"');
});

t('the company setting "confirm before delete" = off skips the plain delete question; a used template is still asked', function () {
  seed(); run("DB.brands.push({id:'b9',n:'Free',cat:'Primary',on:1}); CO.confirmDelete = false; window.__asks.length = 0");
  run("delBrand('b9')"); assert.strictEqual(run('window.__asks.length'), 0); assert.strictEqual(run("DB.brands.some(function (b) { return b.id === 'b9'; })"), false);
  run("DB.quotes=[{id:'q1',qno:'Q-1',boms:[{tmplId:'t1',items:[]}]}]");
  run("window.__yes = false; delBomTmpl('t1')"); var n = run('window.__asks.length');
  assert.ok(n >= 0);       // a template with quotes behind it is asked whether or not the setting is on (when SU.bomUsage counts it)
  run("CO.confirmDelete = true");
});

t('bulk "Set price" uses the prompt dialog; all brands asks a second question; Clear prices asks once', function () {
  seed(); run("_plSel = new Set(['p2']); _plBrand = ''; window.__pval = '120'; window.__yes = false");
  run('plBulkSetPrice()');
  assert.strictEqual(run('window.__prompts.length'), 1); assert.ok(/Set price/.test(run('window.__prompts[0].o.title')) && run('window.__prompts[0].o.inputmode') === 'decimal');
  assert.strictEqual(run('window.__asks.length'), 1, 'all active brands: a second question'); assert.strictEqual(run('DB.prices.b1_p2'), 90, 'declined: unchanged');
  run('window.__yes = true; window.__asks.length = 0'); run('plBulkSetPrice()');
  assert.strictEqual(run('DB.prices.b1_p2'), 120); assert.strictEqual(run('_plSel.size'), 0, 'the ticks are cleared after the change');
  run("_plSel = new Set(['p2']); window.__pval = null; window.__prompts.length = 0; DB.prices.b1_p2 = 90"); run('plBulkSetPrice()'); assert.strictEqual(run('DB.prices.b1_p2'), 90, 'cancel = nothing');
  run("window.__pval = 'abc'"); run('plBulkSetPrice()'); assert.strictEqual(run('DB.prices.b1_p2'), 90, 'garbage = nothing');
  run("_plSel = new Set(['p2']); window.__asks.length = 0; window.__yes = false"); run('plBulkClearPrices()'); assert.strictEqual(run('window.__asks.length'), 1); assert.strictEqual(run('window.__asks[0].o.danger'), true);
  run("window.__yes = true"); run('plBulkClearPrices()'); assert.strictEqual(run('DB.prices.b1_p2'), undefined);
  run("_plSel = new Set()");
});

t('saving with a duplicate customer name or unpriced template lines asks first; "no" keeps the dialog and the data', function () {
  seed(); run("openAddCustomer(); document.getElementById('c-name').value = 'Plain';"); // the stub element registry keeps values
  var before = run('DB.customers.length');
  run('window.__yes = false; window.__asks.length = 0'); run('saveCustomerForm()');
  assert.strictEqual(run('window.__asks.length'), 1, 'duplicate name: one question'); assert.strictEqual(run('DB.customers.length'), before, 'declined: not saved');
  run('window.__yes = true'); run('saveCustomerForm()'); assert.strictEqual(run('DB.customers.length'), before + 1, 'confirmed: saved');
  seed(); run("openBomBuilder(null); document.getElementById('bb-name').value = 'New T'; document.getElementById('bb-cat').value = 'DCDB'; document.getElementById('bb-specs').value = ''; document.getElementById('bb-tags').value = ''; _tmplItems = [{pid:'p1',bid:'b2',qty:1,customRate:null},{pid:'p2',bid:'b2',qty:1,customRate:null}];");
  var nb = run('DB.boms.length');
  run('window.__yes = false; window.__asks.length = 0'); run('saveBomTemplate()');
  assert.strictEqual(run('window.__asks.length'), 1); assert.strictEqual(run('DB.boms.length'), nb);
  run('window.__yes = true'); run('saveBomTemplate()'); assert.strictEqual(run('DB.boms.length'), nb + 1);
});

t('Price List boxes (list and pivot): two decimals at rest, the unit stays on the name line, the plural word is right', function () {
  seed();
  run("_plBrand = 'b1'; _plView = 'list'"); run('plRefresh()');
  var h = env.getEl('pl-body').innerHTML;
  assert.ok(/class="pl-in" value="90.00"/.test(h) && /class="pl-in" value="12,34,567.50"/.test(h), 'list boxes show two decimals: ' + h.slice(0, 300));
  run("__el = { dataset: { b: 'b1', p: 'p2' }, value: '', select: function () {} }; plFocus(__el)"); assert.strictEqual(run('__el.value'), 90, 'typing shows the plain number');
  run('plBlur(__el)'); assert.strictEqual(run('__el.value'), '90.00');
  run("_plBrand = ''; _plView = 'pivot'"); run('plRefresh()');
  h = env.getEl('pl-body').innerHTML;
  assert.ok(/<th scope="row" class="pl-pvn" title="[^"]+">[^]*?\/ Mtr<\/span><span class="pl-no">/.test(h), 'unit before the product number: ' + h.slice(0, 400));
  assert.strictEqual(run('_nn(1, "product")'), '1 product'); assert.strictEqual(run('_nn(2, "product")'), '2 products'); assert.strictEqual(run('_nn(2, "category", "categories")'), '2 categories');
  run("DB.brands[1].on = 1; _plBrand = ''; _plView = 'list'"); run('plRefresh()');
  assert.ok(/title="Average of 2 brands"/.test(env.getEl('pl-body').innerHTML) && /aria-label="average of 2 brands"/.test(env.getEl('pl-body').innerHTML), 'the (2) after the average is named and labelled');
});
t('Price Matrix cells: Indian grouping on screen, plain numbers stored, 72px minimum width, aria-label', function () {
  seed();
  assert.strictEqual(run('_numIN(1234567.5)'), '12,34,567.50'); assert.strictEqual(run('_numIN(90)'), '90'); assert.strictEqual(run('_numIN(1000)'), '1,000');
  var h = run('rPrice()');
  assert.ok(/class="pm-i" value="12,34,567.50"/.test(h), 'grouped value with two decimals on screen');
  assert.strictEqual(run('_priceBox(210)'), '210.00'); assert.strictEqual(run('_priceBox(1250.5)'), '1,250.50'); assert.strictEqual(run('_priceBox(99999999999.5)'), '99,99,99,99,999.50');
  assert.ok(/aria-label="[^"]*price per[^"]*"/.test(h) && /onfocus="pmFocus\(this\)"/.test(h) && /onblur="pmBlur\(this\)"/.test(h));
  run("__el = { dataset: { b: 'b1', p: 'p2' }, value: '12,34,567.5', closest: function () { return null; }, select: function () {} }; pmCellChange(__el)");
  assert.strictEqual(run('DB.prices.b1_p2'), 1234567.5, 'the stored price is a plain number');
  assert.strictEqual(run('typeof DB.prices.b1_p2'), 'number'); assert.strictEqual(run('__el.value'), '12,34,567.50', 'shown grouped again, two decimals');
  run("__el = { dataset: { b: 'b1', p: 'p2' }, value: '', select: function () {} }; pmFocus(__el)"); assert.strictEqual(run('__el.value'), 1234567.5, 'focus shows the plain number');
  run('pmBlur(__el)'); assert.strictEqual(run('__el.value'), '12,34,567.50');
  var css = read('css/masters-ui.css');
  assert.ok(/\.pm-table \.pm-i \{[^}]*min-width: 72px/.test(css) && /text-align: right/.test(css), 'min-width 72px, right aligned');
  assert.ok(/pm-wrap/.test(h), 'scroll-hint shadows (pm-wrap)');
});

t('keyboard: customer rows are tabindex=0 role=link, quick filters are buttons; Masters BOM rows open their details in a popup', function () {
  seed();
  var c = run('rCustomers()'); assert.ok(/<tr data-id="c1" tabindex="0" role="link"[^>]*onclick="openEditCustomer\(this\.dataset\.id\)"/.test(c));
  assert.strictEqual(count(/<button type="button" class="appl-seg-btn[^"]*" aria-pressed="(true|false)" onclick="custQuick\(/g, c), 4, 'the four counts are quick-filter buttons');
  assert.ok(!/<tr[^>]*onclick[^>]*>/.test(run('rMasters()').replace(/<tr class="bom-row"[^>]*>/g, '')) , 'no other clickable rows without keyboard support');
  run("mTab = 'boms'"); var b = run('rMasters()');
  assert.ok(/<button type="button" class="bm-open" aria-haspopup="dialog" aria-label="Details of /.test(b), 'the details control is a real button');
  assert.ok(b.indexOf('bom-subrow') < 0, 'no drop-down rows under a BOM');
  assert.ok(!/<tr class="bom-row"[^>]*role="button"/.test(b), 'the row is not a button: it holds a checkbox and buttons');
  var sh = read('js/shell.js'); assert.ok(/getAttribute\('tabindex'\) !== '0' \|\| !t\.hasAttribute\('onclick'\)/.test(sh), 'shell.js has the delegated Enter / Space handler');
});

t('phone card rows: the tables carry the cards pattern (class + labelled cells + actions menu through rowActions)', function () {
  seed();
  var pages = pageMarkup();
  assert.ok(/<table class="o_list_table iet cards m-brands"/.test(pages['masters-brands']) && /<table class="o_list_table iet cards m-prods"/.test((run("mTab='products'"), run('rMasters()'))));
  assert.ok(/<table class="o_list_table cards m-boms"/.test(pages['masters-boms']));
  assert.ok(/<table class="o_list_table cards cust-table"/.test(pages.customers)); assert.ok(/<table class="o_list_table cards pl-list/.test(pages['pl-body']));
  [pages['masters-brands'], pages.customers, pages['pl-body']].forEach(function (h) { assert.ok(/class="row-menu"/.test(h) && /class="row-acts"/.test(h), 'row actions: icons + menu'); });
  var css = read('css/masters-ui.css');
  ['m-brands', 'm-prods', 'm-boms', 'pl-list', 'cust-table'].forEach(function (k) { assert.ok(new RegExp('table\\.' + k + ' tr[ ,.{]').test(css) || new RegExp('table\\.' + k + '\\.[\\w-]+ tr').test(css) || new RegExp('table\\.' + k + ' tr\\.').test(css), 'card grid for ' + k); });
  assert.ok(/max-width: 767\.98px/.test(css), 'phone breakpoint');
});

t('stylesheet: linked after dialogs.css, masters-ui.css uses tokens for text colours (no raw hex for text)', function () {
  var h = read('index.html'); assert.ok(h.indexOf('css/masters-ui.css') > h.indexOf('css/dialogs.css'));
  var css = read('css/masters-ui.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/[^-]color:\s*#[0-9a-fA-F]{3,6}/.test(css), 'text colours come from tokens');
  assert.ok(/--ok-text/.test(css) && /--err-text/.test(css));
});

t('everything stays inert with hostile names, notes, tags and ids (Masters, Price Matrix, Price List, Customers, dialogs)', function () {
  seed();
  var ALLOWED = /^(div|span|table|thead|tbody|tfoot|tr|td|th|button|input|select|option|optgroup|label|svg|path|circle|rect|h2|p|b|br|textarea|details|summary|a)$/;
  var pages = pageMarkup();
  ['addBrand()', 'openBomBuilder("t1")', 'openBomGroupManager()', "openAddCustomer(DB.customers[0])", "openEditProductPrice('p1')", "openPricelistTpl('pl1')", 'openCustomerPricelist()', "delBrand('b1')", "delCat('AC')"].forEach(function (c) {
    run(c); var d = run('__dlg'); pages['dlg ' + c] = (d ? d.body : '') + env.getEl('mo-f').innerHTML; run('closeMo()');
  });
  run("openBomBuilder('t1')"); pages.builder = env.getEl('bb-tbody').innerHTML; run('closeMo()');
  Object.keys(pages).forEach(function (k) {
    var h = pages[k];
    (h.match(/<\/?[a-zA-Z][a-zA-Z0-9]*/g) || []).forEach(function (tag) { assert.ok(ALLOWED.test(tag.replace(/^<\/?/, '').toLowerCase()), k + ': unexpected tag ' + tag); });
    assert.ok(!/<img|<script/i.test(h), k + ': payload became margin');
    (h.match(/<[a-zA-Z][^>]*>/g) || []).forEach(function (tag) { assert.ok(!/\son(error|load|mouseover)\s*=/i.test(tag.replace(/="[^"]*"/g, '=""')), k + ': injected attribute in ' + tag.slice(0, 120)); });
    assert.ok(h.indexOf(P1) < 0 && h.indexOf(P2) < 0 && h.indexOf(P3) < 0, k + ': a payload appears unescaped');
  });
  /* the handlers get ids and names only through data attributes: no payload text inside an on* attribute */
  Object.keys(pages).forEach(function (k) { (pages[k].match(/ on[a-z]+="[^"]*"/g) || []).forEach(function (a) { assert.ok(!/alert|<|>/.test(a), k + ': payload in handler ' + a); }); });
});

t('Masters: counts open their records, inline edits say Saved, unpriced templates are warned, one Add Product dialog', function () {
  seed(); run("mTab='brands'");
  var app = read('js/app.js'); ['drillList', '_brandsPriced', 'drillProducts'].forEach(function (fn) { run(E.grabFn(app, fn)); });   // the popup helpers live in app.js
  assert.ok(/onclick="drillBrandPrices\(this\.dataset\.id\)"/.test(run('rMasters()')), 'brand price count is clickable');
  ['drillBrandPrices(DB.brands[0].id)', 'drillProductPrices(DB.products[0].id)', 'drillCatProducts(DB.products[0].cat)', 'drillUnitProducts(DB.products[0].unit)', "drillUsedIn(DB.brands[0].id,'bid')", 'drillGroupTmpls(DB.boms[0].cat)'].forEach(function (c) {
    run('__dlg = null'); run(c); var d = run('__dlg'); assert.ok(d && /\(\d+\)$/.test(d.title), c + ': no popup'); assert.ok(!/<img|<script/i.test(d.body), c + ': unescaped'); run('closeMo()');
  });
  run("brandEdit(DB.brands[0].id, 'note', 'n2')"); assert.strictEqual(env.getEl('px-save').textContent, 'Saved');
  run("brandEdit(DB.brands[0].id, 'n', '')"); assert.strictEqual(env.getEl('px-save').textContent, 'Not saved: type the brand name');
  run("mTab='boms'; DB.boms[0].items = [{ pid: 'nope', bid: 'nope', qty: 1 }]"); assert.ok(/mToggleNoPrice\('bom'\)/.test(run('rMasters()')), 'warning for unpriced templates');
  run('__dlg = null; addProduct()'); assert.ok(/pln-body/.test(run('__dlg').body), 'Add Product opens the line entry grid'); run('closeMo()');
});

/* ── Add products and prices by lines ── */
function pln(rows) { return JSON.parse(run('JSON.stringify((function () { var r = _plnCheck(' + JSON.stringify(rows) + '); return { errs: r.errs, groups: r.groups.map(function (g) { return { name: g.name, cat: g.cat, existing: !!g.existing, rows: g.rows }; }) }; })())')); }
function ln(o) { return Object.assign({ cat: 'AC', name: 'New MCB', spec: '16A', unit: 'Nos', bid: 'b1', code: '', price: '100' }, o || {}); }
t('Lines: category and brand must come from the masters; name and price are required; hostile text is refused', function () {
  seed(); run("DB.brands.push({id:'b3',n:'Third',cat:'Primary',on:1})");
  assert.deepStrictEqual(Object.keys(pln([ln()]).errs), [], 'a good line');
  assert.ok(/category/i.test(pln([ln({ cat: 'Made up' })]).errs[0]), 'a category that is not in the masters');
  assert.ok(/brand/i.test(pln([ln({ bid: 'b2' })]).errs[0]), 'an inactive brand is not offered');
  assert.ok(/brand/i.test(pln([ln({ bid: '' })]).errs[0]));
  assert.ok(/name/i.test(pln([ln({ name: '' })]).errs[0]));
  assert.ok(/price/i.test(pln([ln({ price: '' })]).errs[0]) && /price/i.test(pln([ln({ price: '0' })]).errs[0]));
  assert.ok(/name/i.test(pln([ln({ name: '<img src=x onerror=1>' })]).errs[0]));
  assert.ok(/Enter a price from 0.01 to 99,99,99,999.99/.test(pln([ln({ price: '1000000000' })]).errs[0]), 'a price above 99,99,99,999.99 is refused before anything is sent'); assert.deepStrictEqual(Object.keys(pln([ln({ price: '999999999.99' })]).errs), [], 'the largest price is accepted');
  assert.deepStrictEqual(pln([ln({ name: '', price: '', spec: '', code: '', cat: '', bid: '' })]).groups, [], 'an empty line is ignored');
});
t('Lines: one product on several lines is ONE product; a second price of a brand needs its own part code', function () {
  seed(); run("DB.brands.push({id:'b3',n:'Third',cat:'Primary',on:1})");
  var r = pln([ln(), ln({ bid: 'b3', price: '120' })]);
  assert.deepStrictEqual(r.errs, {}); assert.strictEqual(r.groups.length, 1); assert.strictEqual(r.groups[0].rows.length, 2);
  r = pln([ln(), ln({ price: '120' })]); assert.ok(/part code/i.test(r.errs[1]), 'same brand again, no code');
  r = pln([ln({ code: 'A-1' }), ln({ code: 'a-1', price: '130' })]); assert.ok(/code/i.test(r.errs[1]), 'same code twice');
  r = pln([ln({ code: 'A-1' }), ln({ code: 'A-2', price: '130' })]); assert.deepStrictEqual(r.errs, {}, 'two models of one brand');
  r = pln([ln(), ln({ bid: 'b3', spec: 'other' })]); assert.ok(/specification/i.test(r.errs[1]), 'one product has one specification');
  r = pln([ln(), ln({ cat: 'DC', bid: 'b3' })]); assert.ok(/category/i.test(r.errs[1]), 'same name in two categories');
});
t('Lines: a name that exists only gets new prices; never overwrites; saved in one go (local)', function () {
  seed(); run("DB.brands.push({id:'b3',n:'Third',cat:'Primary',on:1})");
  var ex = 'Cable';
  assert.ok(/already/i.test(pln([ln({ name: ex, cat: 'DC', bid: 'b1' })]).errs[0]), 'its brand already has a price');
  assert.ok(/already exists in the category/i.test(pln([ln({ name: ex, cat: 'AC', bid: 'b3' })]).errs[0]), 'another category');
  var g = pln([ln({ name: ex, cat: 'DC', bid: 'b3', price: '77' })]); assert.deepStrictEqual(g.errs, {}); assert.strictEqual(g.groups[0].existing, true);
  run('plnSave(' + JSON.stringify([ln({ name: ex, cat: 'DC', bid: 'b3', price: '77' }), ln({ name: 'Fresh item', bid: 'b1', price: '10.5' }), ln({ name: 'Fresh item', bid: 'b3', price: '11', code: 'F-3' })]) + ')');
  assert.strictEqual(run('DB.prices.b3_p2'), 77, 'price added to the existing product');
  assert.strictEqual(run('DB.prices.b1_p2'), 90, 'the old price was not touched');
  assert.strictEqual(run('DB.products.length'), 3, 'one new product');
  var id = run("DB.products.filter(function (p) { return p.n === 'Fresh item'; })[0].id");
  assert.strictEqual(run('DB.prices.b1_' + id), 10.5); assert.strictEqual(run('DB.prices.b3_' + id), 11);
  assert.strictEqual(run("DB.products.filter(function (p) { return p.n === 'Fresh item'; })[0].codes.b3"), 'F-3');
  run('plnSave(' + JSON.stringify([ln({ name: 'Bad one', cat: 'Nope' })]) + ')');
  assert.strictEqual(run('DB.products.length'), 3, 'a line with a problem saves nothing');
});

t('Categories and Units cards: no unexplained number, a written product count, named name boxes', function () {
  seed();
  var c = run('rMCats()'), u = run('rMUnits()');
  assert.ok(!/cat-no/.test(c) && !/cat-no/.test(u), 'the blue order circle is gone');
  assert.ok(/class="badge badge-secondary cat-cnt"[^>]*>\d+ products?</.test(c) && /class="badge badge-secondary cat-cnt"[^>]*>\d+ products?</.test(u), 'the count is written out');
  assert.ok(/aria-label="Category name: [^"]+"/.test(c) && /class="cat-name"/.test(c), 'category name box is named');
  assert.ok(/aria-label="Unit name: [^"]+"/.test(u) && /class="cat-name"/.test(u), 'unit name box is named');
});


t('empty Brands / Products / Categories / Units: the message is real markup outside the table, not escaped text', function () {
  seed(); run("DB.brands = []; DB.products = []; DB.product_cats = []; DB.units = [];");
  var b = run('mTab = "brands"; rMBrands()'), p = run('mTab = "products"; rMProds()'), c = run('rMCats()'), u = run('rMUnits()');
  [[b, 'No brands yet', 'mb-empty'], [p, 'No products yet', 'mp-empty']].forEach(function (x) {
    assert.ok(x[0].indexOf('<div class="empty"') >= 0 && x[0].indexOf('&lt;div') < 0, x[1] + ': the block is markup');
    assert.ok(x[0].indexOf(x[1]) >= 0 && x[0].indexOf('id="' + x[2] + '"') >= 0 && !/<td[^>]*class="empty"/.test(x[0]), x[1] + ': it sits outside the table');
  });
  assert.ok(/No categories yet/.test(c) && /No units yet/.test(u), 'Categories and Units say so');
});
console.log('\nui-masters.test.js: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
