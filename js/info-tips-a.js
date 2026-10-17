(function (root) {
  'use strict';
  /* Info tips, part A: Dashboard, Quotes list, New Estimate / quote builder, totals, quote view / print options, quote status. See js/info.js for the format.
   * Keys are the visible texts. "dash|", "quotes|", "build|" are the app's PAGE values: the same word means different things on different pages.
   * Money rules told here are the ones of js/totals.js: whole-rupee round-off, GST once on the taxable amount, rates frozen when a quote is saved.
   * Roles: only administrators and managers see cost, markup and margin; a user sees selling prices only. */
  if (!root.Info) return;
  var I = root.Info;
  var addSel = typeof I.addSelectors === 'function' ? I.addSelectors : function () {};   // the lint test's stand-in for Info has no selectors

  /* label-like elements of these screens that the default selector list does not know */
  addSel('.card-hdr-title, .pipe-l, .dash-chart-title, .dlg-step');
  addSel('.sum-line > span:first-child:not(#sg2-l), .sum-row > span:first-child:not(.flex), .sum-total > span:first-child, .net-pay > span:first-child');
  addSel('.chg-row > td:first-child:not(#s3r-disc-l), .s3-foot > td:first-child, .mini-tot > td:first-child, .s4-totals td:first-child');
  addSel('.box-p3 span.tx-m, .mod-table.dlg-tbl td:first-child, #mo-b > .fw6.mb2, #mo-b > .o_card > .fw6');
  addSel('.auto-grid .kv-l, .s4-header .flex.g4 > div:nth-child(1) > .kv-l, .s4-header .flex.g4 > div:nth-child(2) > .kv-l, .s4-header .flex.g4 > div:nth-child(4) > .kv-l');

  /* the same tips for several PAGE values (a dialog keeps the PAGE it was opened from) */
  function forPages(list, map) {
    var out = {};
    list.forEach(function (p) { Object.keys(map).forEach(function (k) { out[p + '|' + k] = map[k]; }); });
    I.add(out);
  }

  /* the same, for ONE page: keys that already carry a "page|" prefix are kept as they are */
  function pre(page, map) {
    var out = {};
    Object.keys(map).forEach(function (k) { out[k.indexOf('|') > 0 ? k : page + '|' + k] = map[k]; });
    I.add(out);
  }

  var ST = {
    draft: 'Saved but not sent to the customer yet. It can still be changed.',
    sent: 'Given to the customer and waiting for an answer.',
    won: 'The customer accepted the quote. A manager or administrator can now create the invoice.',
    lost: 'The customer refused the quote. It stays on record.',
    invoiced: 'An invoice was made from this quote. The quote is locked: void the invoice first, or clone the quote for a changed copy.'
  };
  var CUSTOMER = 'The customer the quote is for. The smaller line under the name is the title or the project of the quote.';
  var TITLE = 'A short name for the job, for example Rooftop 5 kW. It helps you find the quote and is not printed on the quotation.';
  var DATE = 'The quote date. The validity period counts from this day.';
  var MARKUP_COL = 'The markup % on cost. In the list it is the quote default; in a box table it is the markup used for that box. Only managers and administrators see this.';
  var MARKUP_ROLE = ' Only managers and administrators see this.';
  var COST_ROLE = ' Only managers and administrators see cost.';

  /* ======================= DASHBOARD ======================= */
  pre('dash', {
    'total quotes': 'How many quotes this company has, not counting void ones. The chips show how many are Sent and how many are Won. Press the tile to open the Quotes list.',
    'pipeline value (draft + sent)': 'The NET PAYABLE total (GST included) of quotes that are still Draft or Sent, so not yet decided by the customer. Void quotes are left out.',
    'won revenue (incl. invoiced, incl. GST)': 'The NET PAYABLE total of quotes the customer accepted: status Won plus Invoiced, GST included. Win % is Won divided by Won plus Lost.',
    'avg. markup': 'Average markup on cost over Sent, Won and Invoiced quotes: (selling amount after discount minus cost) divided by cost. Freight, other charges and GST are left out.' + MARKUP_ROLE,
    'waiting for answer': 'How many quotes have been sent to customers and have no answer yet (status Sent). Press the tile to see them.',
    'invoiced (live invoices)': 'The total value of invoices that are not void, and how many there are. Managers and administrators see the invoice tiles.',
    'payments pending': 'Money still to collect: live invoice amounts minus payments received. The chip counts overdue invoices (past the due date) and their balance.' + ' Managers and administrators only.',
    'payments received': 'The total of payments recorded on live invoices, after taking off any reversed payment. The chip shows it as a percent of the invoiced total. Managers and administrators only.',
    'quote pipeline': 'Quotes grouped by status, each with its number of quotes and its value. Press a box to open the Quotes list filtered to that status.',
    'dash|draft': ST.draft,
    'dash|sent': ST.sent,
    'dash|won (not yet invoiced)': ST.won,
    'dash|lost': ST.lost,
    'dash|invoiced': 'Quotes that were billed. The box counts live invoices and shows their total. The quote is then locked: void the invoice first, or clone the quote.',
    'quick start': 'Start an estimate in one step: choose a box template, a brand and a markup, and the builder opens with the parts and their prices already filled in.',
    'box template': 'A ready-made list of parts (a BOM) for one type of box, for example ACDB 5 kW. All its parts and rates are loaded into the new estimate.',
    'dash|brand': 'The make used for every part. Leave it on Default to keep the brands set in the template, or pick one brand to price all parts with it.',
    'dash|markup %': 'The profit added on top of cost for this estimate: selling price = cost + markup % of cost. You can change it later in the builder.' + MARKUP_ROLE,
    'recent quotes': 'The six quotes saved or changed most recently, void ones left out. Press a row to open the quote.',
    'dash|quote': 'The quote number, for example Q-0001. Numbers are given in order when a quote is first saved and are never reused.',
    'dash|customer': CUSTOMER,
    'dash|total ₹': 'The NET PAYABLE of the quote in rupees: boxes plus freight and other charges, less discount, plus GST if added, rounded to a whole rupee.',
    'dash|status': 'Where the quote stands: Draft, Sent, Won, Lost or Invoiced. Void quotes are not listed here.',
    'price coverage': 'For each product category: how many prices are filled in the Price Matrix, out of all products times active brands. Green is good, red means many are missing. Only managers and administrators see the detail.',
    'recent activity': 'The latest things done in this company: quotes saved, status changes, invoices and payments, newest first. Only managers and administrators see the list.',
    'activity log': 'The latest actions in this company: quotes saved or changed, status changes, invoices and payments, newest first. Only managers and administrators see entries.',
    'analytics': 'Charts of your quote business. Under each chart, Show data gives the same numbers as a table.',
    'value by status': 'Bar chart of the NET PAYABLE total of the quotes in each status. Void quotes are left out. Press it to open the Quotes list.',
    'win rate': 'Share of decided quotes that were won: Won (including Invoiced) divided by Won plus Lost. Draft and Sent quotes are not counted yet.',
    'won, last 6 months': 'Value of quotes marked Won, by the month they were won (not the month they were made). GST included.',
    'dash|quotes': 'How many quotes are in this status.',
    'dash|value ₹': 'The NET PAYABLE total of the quotes in this status, in rupees.',
    'dash|result': 'Won counts Won and Invoiced quotes; Lost counts quotes the customer refused.',
    'dash|month': 'The calendar month in which the quotes were marked Won.',
    'dash|won ₹': 'The NET PAYABLE total of the quotes marked Won in that month, in rupees.'
  });

  /* ======================= QUOTES LIST ======================= */
  pre('quotes', {
    'quotes|quote #': 'The quote number, for example Q-0007. It is given when the quote is first saved, in order, and never reused, even if the quote is voided. Press the heading to sort.',
    'quotes|customer': CUSTOMER,
    'quotes|title': TITLE,
    'quotes|date': DATE,
    'quotes|amount ₹': 'The amount in rupees. In the list it is the quote\'s NET PAYABLE (GST included, whole rupee); in a quote\'s box table it is unit price times quantity.',
    'quotes|markup': MARKUP_COL,
    'quotes|disc': 'The discount given, as entered on the quote (a percent of the BOM subtotal, or a rupee amount). A dash means no discount.',
    'quotes|status': 'Draft: not sent. Sent: waiting for the customer. Won: accepted. Lost: refused. Invoiced: billed. Void: cancelled. Managers and administrators change it here; users only see it.',
    'quotes|actions': 'Buttons for this quote: edit, print, share, clone, notes, purchase list, create invoice, void. Which ones you see depends on your role and the quote status.'
  });

  /* dialogs that can be opened from several pages */
  var QDLG = ['quotes', 'dash', 'customers', 'build'];
  forPages(['quotes', 'dash', 'customers'], {
    'select template — new quote': 'Choose a box template to start a new quote with that box already added. Cost is shown to managers and administrators only.',
    'void quote': 'Voiding cancels the quote but keeps it in the list with its number, which is never reused. Its unpaid invoice and purchase list are voided too. An administrator can restore it.',
    'void my draft': 'Cancels your own draft. It stays in the list marked void and its number is never reused.',
    'reason (required)': 'Why this is being voided. The reason is kept with the record and cannot be left empty.'
  });

  /* ======================= BUILDER: wizard, step 1 ======================= */
  pre('build', {
    'estimate wizard — select template': 'Step 1 of 4. Say who the estimate is for and add one or more ready box templates, or start with an empty box.',
    'estimate wizard — configure bom': 'Step 2 of 4. Check the parts of each box: product, brand, quantity and rate. Change anything, add rows, and watch the totals on the right.',
    'estimate wizard — pricing & terms': 'Step 3 of 4. Set markup, freight, other charges, discount, GST and the customer terms. The summary shows the total as you type.',
    'estimate wizard — review': 'Step 4 of 4. The quotation as the customer will read it. Nothing is saved until you press Save.',
    'select templates': 'Choose the ready-made box lists (BOMs) to put in this quote. You can add several box types, and the same template more than once.',
    'added to quote': 'The boxes in this quote so far. You can rename a box, set how many boxes you quote and, for managers, give it its own markup %.',
    'build|customer': 'Who the estimate is for. Type a name or choose an existing customer: an exact match links the quote to that customer record.',
    'build|project / site': 'The project name, or the firm it is for. It is printed on the quotation as Project Name.',
    'build|project': 'The project name, or the firm it is for. It is printed on the quotation as Project Name.',
    'build|validity': 'How long the offer stays valid, counted from the quote date, for example 30 Days, 2 Weeks or a date. The app warns when a quote is about to expire.'
  });

  /* ======================= BUILDER: step 2 (parts of the box) ======================= */
  pre('build', {
    'quotation details': 'The header of this quote: number, date, title, customer and project.',
    'quote no.': 'The quote number, for example Q-0001. The next free number is given when you first save, and a saved number never changes. A manager can type a number for a new quote.',
    'build|date': 'The quote date. The validity period counts from this day.',
    'build|title': 'A short name for the job, for example Rooftop 5 kW. It appears in the Quotes list and is not printed on the quotation.',
    'build|qty': 'Quantity. Next to the box name: how many boxes of this BOM you quote. In a parts table: how many of that part go into ONE box.',
    '• bom markup%': 'Markup % for this box only, added on top of its cost. Leave it empty to use the quote\'s default markup.' + MARKUP_ROLE,
    'build|product': 'The part used in this row, for example a cable, breaker or enclosure. Choose it from the list; its specification shows below.',
    'build|brand': 'The make of the part. Brands that have a price in the Price Matrix are listed first.',
    'cost rate ₹': 'What we pay for one unit of the part, from the Price Matrix for the chosen brand. Type a value to override it for this quote only.' + COST_ROLE,
    'build|sell ₹': 'The selling amount of this row: quantity times the sell rate, which is the cost rate plus markup.',
    'build|note': 'A remark for this row. It is kept with the quote and is not printed on the quotation.',
    'default markup % (on cost)': 'The markup added to the cost of every box that has no markup of its own: selling price = cost + markup % of cost.' + MARKUP_ROLE,
    'all boms combined': 'One line for each box type in this quote, with its quantity and amounts. Press a line to make that box the active one.',
    'build|bom': 'The box (a BOM is its list of parts). The name is yours to change.',
    'build|items': 'How many part lines the box has.',
    'build|markup': 'The markup % used for this box.' + MARKUP_ROLE,
    'build|cost': 'The cost of this box line: the cost of one box times the number of boxes.' + COST_ROLE,
    'build|sell': 'The selling amount of this box line: the price of one box times the number of boxes.',
    'combined total': 'The cost and selling amounts of all boxes together, before freight, other charges, discount and GST.',
    'total landing (cost)': 'What all the boxes cost us at the cost rates (rate times quantity), before markup. Freight, charges and GST are not in it.' + COST_ROLE,
    'total selling (boms)': 'The selling amount of all boxes together (cost plus markup), before freight, other charges, discount and GST.',
    'net payable': 'What the customer pays: boxes plus freight and other charges, less discount, plus GST if added, rounded to a whole rupee.'
  });

  /* ======================= BUILDER: step 3 (pricing and terms) ======================= */
  pre('build', {
    'build|bom qty': 'How many boxes of this BOM the customer buys. A whole number, at least 1.',
    'build|markup %': 'The markup on cost for this box. Leave the quote\'s default or give this box its own.' + MARKUP_ROLE,
    'unit cost': 'The cost of ONE box of this BOM: its part costs added up.' + COST_ROLE,
    'unit sell': 'The selling price of ONE box: its part costs plus markup, added up.',
    'total sell': 'Unit sell times the number of boxes.',
    'freight charges': 'Transport charged to the customer. It is added to the quote and GST is worked out on it too.',
    'other charges': 'Any other extra charge added to the quote. GST is worked out on it too.',
    'bom subtotal (before freight, other, discount, gst)': 'The selling amount of all boxes together, before freight, other charges, discount and GST.',
    'charges & tax': 'Freight, other charges, discount and GST: everything added to or taken off the total of the boxes.',
    'freight ₹': 'Transport charged to the customer, in rupees. It is added to the total, and GST is worked out on it too.',
    'other charges ₹': 'Any other extra charge, such as packing or installation, in rupees. It is added to the total, and GST is worked out on it too.',
    'discount': 'Discount for the customer: a percent of the BOM subtotal or a rupee amount (pick in the list). It never exceeds the subtotal. A user can give only up to the limit the company has set.',
    'customer & terms': 'Who the quote is for and the terms printed on the quotation.',
    'site address': 'Where the system will be installed. It is printed on the quotation as Site / Location.',
    'payment terms': 'How and when the customer pays, for example 70% advance and 30% before dispatch. Printed on the quotation.',
    'delivery': 'How long delivery takes, for example 7-8 working days. Printed on the quotation.',
    'quote summary': 'The live total of this quote: cost, markup earned, subtotal, charges, GST, round-off and NET PAYABLE.',
    'default markup % (quote-level, on cost)': 'The markup added to the cost of every box that has no markup of its own: selling price = cost + markup % of cost.' + MARKUP_ROLE,
    'markup earned': 'The BOM subtotal minus cost, in rupees, with the percent of cost in brackets. Discount is not taken off here.' + MARKUP_ROLE,
    'bom subtotal': 'The selling amount of all boxes together, before freight, other charges, discount and GST.',
    '+ freight': 'Transport charged to the customer.',
    '+ other charges': 'Any other extra charge added to the quote.',
    '− discount': 'The discount given, taken off before GST is worked out.',
    'selling (ex-gst)': 'The taxable amount: BOM subtotal plus freight and other charges, less discount. GST is worked out once, on this amount.',
    'round off': 'Brings the total to a whole rupee: the small difference between the exact amount and the rounded NET PAYABLE. It can be plus or minus.'
  });
  [0, 5, 12, 18, 28].forEach(function (r) {
    var o = {};
    o['+ gst @ ' + r + '%'] = 'GST at ' + r + '%, worked out once on the taxable amount (boxes + freight + other charges - discount) and shown separately from the price.';
    o['build|gst'] = 'Goods and Services Tax. "Not added" means this quote is priced without GST.';
    pre('build', o);
  });

  /* ======================= BUILDER: step 4 (review) and the template dialogs ======================= */
  pre('build', {
    'build|component': 'A part of the box, such as a cable, breaker or enclosure, with its specification.',
    'build|sell rate ₹': 'The selling price of one unit of the part: its cost rate plus markup.',
    'build|amount ₹': 'The sell rate times the quantity, for one box.',
    'build|cost ₹': 'The cost of this row for one box: cost rate times quantity.' + COST_ROLE,
    'build|markup%': 'The markup on this row: the profit added on top of its cost, as a percent of cost.' + MARKUP_ROLE,
    'build|cost rate': 'What we pay for one unit of the part, from the Price Matrix.' + COST_ROLE,
    'build|total': 'The cost of this row for one box: cost rate times quantity.' + COST_ROLE,
    'build|spec': 'The specification of the part, such as size or rating.',
    'build|template name': 'The name the new template will have. It must be different from the names of existing templates.',
    'build|category': 'The group the template is listed under. Choose one that exists, or Custom.',
    'build|specs': 'A short description of the box, such as its rating or size, shown on the template card.',
    'save bom as template': 'Saves this box\'s parts as a reusable template so you can add it in one click next time. A rate you typed by hand is saved as a fixed rate. Managers and administrators only.',
    'refresh prices': 'Re-reads every rate from the current Price Matrix. A saved quote keeps its old rates until you do this. Hand-typed rates stay unless you tick the box.',
    'markup optimizer': 'Try other markup percentages and see the selling price and profit change before you apply one. Managers and administrators only.',
    'target markup % (on cost)': 'The markup you want, as a percent of cost. Only boxes and rows without a markup of their own move with the slider.',
    'sell price (sub-total)': 'The selling amount of all boxes at the chosen markup, before freight, other charges, discount and GST.',
    'gross profit': 'Selling subtotal minus cost, in rupees. Freight, discount and GST are not part of it.',
    'net payable (charges, discount, gst)': 'The final amount for the customer at this markup, with freight, other charges, discount, GST and round-off.'
  });

  forPages(QDLG, {
    'print quotation options': 'Choose which boxes and how much detail go on the customer\'s printout. Cost and markup are never printed.',
    'step 1 — select boms to include': 'Tick the boxes to print. If you leave some out, the printout is marked as a partial quotation and adds up only the chosen boxes.',
    'step 2 — print content': 'Summary Only prints box names, quantities and amounts. The detail version also lists every part with its brand, quantity and selling rate.'
  });

  /* ======================= QUOTE VIEW (read-only dialog; keeps the PAGE it was opened from) ======================= */
  var VIEW_ANY = ['dash', 'quotes', 'customers', 'invoices', 'purchase'];
  var VIEW_FEW = ['dash', 'quotes', 'customers'];
  forPages(VIEW_ANY, {
    'project': 'The project name, or the firm the quote is for.',
    'site': 'Where the system will be installed.',
    'validity': 'How long the offer stays valid, counted from the quote date.',
    'bill of materials': 'The boxes quoted, with their quantity and price. The numbers are those saved with the quote, not today\'s prices.',
    'unit price ₹': 'The selling price of ONE box of this BOM.',
    'subtotal': 'The selling amount of all boxes together, before freight, other charges, discount and GST.',
    'taxable amount': 'Subtotal plus freight and other charges, less discount. GST is worked out once, on this amount.',
    'total (excl. gst)': 'The total without GST: this quote is priced ex-GST.',
    'payable': 'The NET PAYABLE: what the customer pays, rounded to a whole rupee.',
    'reason for voiding': 'Why this quote was voided, and who did it.',
    'purchase lists': 'Lists of the parts to buy for this quote, with how much has arrived.'
  });
  forPages(VIEW_ANY, { 'invoices': 'Invoices made from this quote. A quote has at most one live invoice, and it is locked while that invoice exists.' });
  forPages(VIEW_FEW, {
    'customer': CUSTOMER,
    'title': TITLE,
    'date': DATE,
    'bom': 'The box (a BOM is its list of parts).',
    'qty': 'How many boxes of this BOM are quoted.',
    'amount ₹': 'The amount in rupees. In the list it is the quote\'s NET PAYABLE (GST included, whole rupee); in a quote\'s box table it is unit price times quantity.',
    'markup': MARKUP_COL,
    'freight': 'Transport charged to the customer.',
    'other charges': 'Any other extra charge added to the quote.',
    'discount': 'The discount given, taken off before GST is worked out.',
    'round off': 'Brings the total to a whole rupee: the small difference between the exact amount and the rounded NET PAYABLE.'
  });
  [0, 5, 12, 18, 28].forEach(function (r) {
    var o = {};
    o['gst @ ' + r + '%'] = 'GST at ' + r + '%, worked out once on the taxable amount and shown separately from the price.';
    forPages(VIEW_ANY, o);
  });
  /* Roles without cost (a user): the same labels, worded without cost or markup. js/info.js reads "nocost|<key>" first for such a role (QA-2: the full tips told a user
     that the sell rate is "the cost rate plus markup"). */
  I.add({
    'nocost|quick start': 'Start an estimate in one step: choose a box template and a brand, and the builder opens with the parts and their prices already filled in.',
    'nocost|estimate wizard — pricing & terms': 'Step 3 of 4. Set freight, other charges, discount, GST and the customer terms. The summary shows the total as you type.',
    'nocost|added to quote': 'The boxes in this quote so far. You can rename a box and set how many boxes you quote.',
    'nocost|sell ₹': 'The selling amount of this row: quantity times the sell rate.',
    'nocost|total selling (boms)': 'The selling amount of all boxes together, before freight, other charges, discount and GST.',
    'nocost|unit sell': 'The selling price of ONE box: its part prices added up.',
    'nocost|quote summary': 'The live total of this quote: subtotal, charges, GST, round-off and NET PAYABLE.',
    'nocost|sell rate ₹': 'The selling price of one unit of the part.',
    'nocost|unit price ₹': 'The price in rupees for ONE unit of the product from this brand, before GST.'
  });
})(typeof window !== 'undefined' ? window : this);
