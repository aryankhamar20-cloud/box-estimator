(function (root) {
  'use strict';
  /* Info tips, part B: Masters (brands, products, BOM templates, categories, units), Price Matrix, Price List, Customers, Invoices, Payments, Purchase lists. See js/info.js.
   * Keys are the visible text; "<page>|text" is used where the same word means something else on another page (page = the app's PAGE: masters, price, pricelist, customers, invoices, purchase).
   * Facts come from js/masters.js, pricelist.js, customers.js, srv-customers.js, sales-utils.js and the invoice / purchase code of js/app.js. */
  if (!root.Info) return;
  /* label-like elements of these screens that the default selector list does not match (dialog section titles, key/value labels, small cards, one warning tag) */
  if (root.Info.addSelectors) root.Info.addSelectors('.mo-section-title, .kv-l, .card.p4 > .tx-xs, .card.p3 > .tx-xs, .pay-form > .fw6, .pl-saved > .fw7, .pl-rl, .badge-warn, #mo-b .mod-table .badge-neu, .row-rev .badge');
  /* page-scoped keys ("customers|name") need the app's PAGE: it is a top-level let, so window.PAGE does not exist. Until js/info.js reads it directly, expose it read-only. */
  try { if (!('PAGE' in root)) Object.defineProperty(root, 'PAGE', { configurable: true, get: function () { try { return PAGE; } catch (e) { return ''; } } }); } catch (e) { /* the plain keys still work */ }

  var T = {};
  var NAME = 'The name shown in lists and dropdowns. Keep it short and clear; two entries of the same kind cannot have the same name.';
  var ACTIVE = 'Ticked = shows in dropdowns for new work. Unticked = hidden from new dropdowns but still used by old quotes and templates.';
  var NOTE_REF = 'Free text for your own reference.';
  var REASON = 'A reason is required so the record shows why. The document stays on record, marked void; nothing is deleted.';

  /* ───────────── MASTERS: Brands ───────────── */
  T['brand name'] = 'The make or supplier of a product, for example Havells. Each brand is a column in the Price Matrix. Names must be unique.';
  T['masters|category'] = 'Groups similar things. For a brand: the kind of goods (Primary, Import, Indian, Own ...). For a product: its product category. For a template: its BOM group.';
  T['note / description'] = 'A free note about the brand for your own reference, for example the supplier or a contact. It is searchable.';
  T['note (optional)'] = 'A free note about the brand for your own reference. You can leave it empty.';
  /* T['masters|active'] = ACTIVE;  left out on purpose: every table row has a label.mc-chk with the hidden words Active, so info.js would put an icon in EVERY row (it reads textContent, not the visible text). Add it back once labelOf() uses the visible text (innerText). */
  T['masters|prices'] = 'How many prices are entered for this brand in the Price Matrix. Zero means no product has a price from this brand yet.';
  T['add brand'] = 'A brand is a make such as Havells or Polycab. After adding it, enter its prices in the Price Matrix.';
  T['cannot delete'] = 'Something that old quotes, templates, pricelists or purchase lists still use cannot be deleted. Deactivate it instead: it leaves the new dropdowns and stays in old documents.';

  /* ───────────── MASTERS: Categories and units ───────────── */
  T['categories'] = 'Product groups such as Enclosure or AC Protection. They are the section headings of the Price Matrix. Renaming one renames it on all its products.';
  T['category name'] = 'The name of a new product group. Capital letters do not matter: "ac protection" is the same as "AC Protection".';
  T['add category'] = 'A category groups products in the Products list, the Price Matrix and the BOM builder.';
  T['units of measure'] = 'The units products are counted in: Nos (pieces), Mtr (metres), Set, Kg and so on. Prices are per unit. A unit that products use cannot be deleted.';
  T['unit'] = 'How the product is counted and priced, for example Nos (pieces), Mtr (metres), Set or Kg. Every price is for ONE of this unit.';
  T['add unit'] = 'A unit is how a product is counted, for example Nos or Mtr. Up to 12 characters.';

  /* ───────────── MASTERS: Products ───────────── */
  T['product name'] = 'The item you buy, for example MCB 2P 32A. The name must be unique. Put the technical details in Specification and Size.';
  T['product'] = 'The item you buy, such as an MCB or a cable. Each product has one unit and one category, and a price per brand.';
  T['default spec'] = 'The technical description shown next to the product, for example 2 pole, 10 kA. It also appears on purchase lists.';
  T['specification'] = 'The technical description shown next to the product, for example 2 pole, 10 kA. It also appears on purchase lists.';
  T['size'] = 'The size or rating that the price is for, for example 32A or 200x150x100 mm.';
  T['masters|brands'] = 'How many brands have a price for this product. Zero means the product has no price yet.';
  T['add product'] = 'A product is an item you buy and use in boxes. After adding it, enter a price for each brand in the Price Matrix.';
  T['product name *'] = T['product name'];

  /* ───────────── MASTERS: BOM templates ───────────── */
  T['template name'] = 'The name staff pick when making an estimate, for example ACDB 5 kW. It must be unique.';
  T['specs'] = 'A short description of the box, for example 5 kW 3 phase. It helps staff choose the right template and is searchable.';
  T['masters|items'] = 'How many component lines (product, brand and quantity) one box of this template has.';
  T['est. cost ₹'] = 'The cost of ONE box: each line quantity times its rate, added up. Rates come from the Price Matrix or are fixed in the template. Cost, not selling price.';
  T['masters|tags'] = 'Optional keywords separated by commas, for example 3 phase. They become filter buttons above the template list.';
  T['component'] = 'The product used on this template line.';
  T['brand'] = 'The make of the product. The price comes from the Price Matrix for this brand and product.';
  T['masters|quantity'] = 'How many units of this product ONE box needs. Estimates multiply it by the number of boxes.';
  T['masters|qty'] = 'How many units of this product ONE box needs, in the product unit. Estimates multiply it by the number of boxes.';
  T['masters|rate'] = 'The cost price per unit used on this line: from the Price Matrix, or the fixed rate typed in this template (marked fixed).';
  T['rate ₹'] = 'Leave empty to use the Price Matrix price. A rate typed here is FIXED: it ignores later price changes in the matrix.';
  T['masters|amount'] = 'Quantity times rate for this line.';
  T['masters|total'] = 'Quantity times rate for this line.';
  T['new bom template'] = 'A template is a ready-made list of parts for one type of box. Staff load it into an estimate and then change the quantity.';
  T['manage bom groups'] = 'BOM groups are the headings templates are filed under, for example DCDB or ACDB. Deleting a group moves its templates to another group.';

  /* ───────────── PRICE MATRIX ───────────── */
  T['product / spec (price per unit)'] = 'Each row is a product with its spec. A brand column shows the COST price of ONE unit from that brand, before GST. Only managers and administrators see this page.';
  T['used but unpriced only'] = 'Shows only product and brand pairs that a BOM template uses but that have no price yet. Those cells have a red outline.';
  T['add / update price'] = 'Sets the cost price of one product for one brand. If a price already exists it is replaced.';
  T['unit price ₹'] = 'The cost price in rupees for ONE unit of the product from this brand, before GST. It must be above 0.';
  ['Nos', 'Mtr', 'Set', 'Lot', 'Kg', 'Pkg', 'Sqm', 'L', 'Pair'].forEach(function (u) { T['unit price ₹ (per ' + u + ')'] = T['unit price ₹']; });

  /* ───────────── STANDARD PRICE LIST AND PRICELISTS ───────────── */
  T['total products'] = 'All products in the Masters list, including inactive ones.';
  T['priced'] = 'Products that have a price from at least one active brand (or from the brand you picked above).';
  T['unpriced'] = 'Products with no price yet. Red means some are missing; add prices in the Price Matrix.';
  T['active brands'] = 'Brands that are ticked Active. Only active brands count in the averages and appear in the pivot.';
  T['saved pricelists'] = 'Dated copies of the whole price matrix. Open one to apply it back, export it or give it to a customer. Save one before a big price change.';
  T['₹ range'] = 'Shows only products whose average price is between Min and Max. Leave both empty to see all.';
  T['spec / size'] = 'The technical description and size of the product.';
  T['pricelist|unit'] = T['unit'];
  T['pricelist|category'] = 'The product group, for example Enclosure or Cable. Use it to filter lists; in a customer pricelist it limits which products are exported.';
  T['avg ₹'] = 'The average of the product prices over all active brands, per unit, before GST.';
  T['avg'] = 'The average of the product prices over all active brands, per unit, before GST.';
  T['min ₹'] = 'The lowest price among the brands that have a price for this product.';
  T['max ₹'] = 'The highest price among the brands that have a price for this product.';
  T['coverage'] = 'How many active brands have a price for this product. "No price" means none yet.';
  T['pricelist|name'] = NAME;
  T['brand prices (₹ per unit) - optional'] = 'The cost price for each brand, per unit. Fill in the ones you know now and leave the rest empty; you can add them later.';
  T['save pricelist'] = 'Saves a dated copy of ALL current prices under a name. Nothing changes in the Price Matrix.';
  T['pricelist|type'] = 'A label that sorts pricelists, for example Standard or Wholesale. It does not change any price.';
  T['valid from'] = 'The first day this pricelist is meant to be used. Leave empty if there is no start date.';
  T['valid to'] = 'The last day this pricelist is meant to be used. After this date its status becomes expired.';
  T['pricelist|notes'] = NOTE_REF;
  T['pricelist|status'] = 'Active = in use. Draft = not ready. Expired = past its Valid to date. Archived = put away and no longer offered for assigning.';
  T['pricelist|created'] = 'The day this pricelist was saved.';
  T['pricelist|prices'] = 'How many prices this saved pricelist holds.';
  T['create customer pricelist'] = 'Makes a CSV file of prices for one customer: list price per brand, the average and your discount. It is only a download; nothing is saved.';
  T['pricelist|customer'] = 'The customer this is for. For a pricelist file the name goes into the file name and the sheet. Pick Enter manually for someone not in the list.';
  T['base pricelist'] = 'Which prices to start from: the current Price Matrix, or one of your saved pricelists.';
  T['discount %'] = 'Taken off the average list price in the file, from 0 to 80. Net price = average list price less this discount.';

  /* ───────────── CUSTOMERS: list ───────────── */
  T['all customers'] = 'Customers that are not archived. Press to show the full list.';
  T['installers'] = 'Customers whose Customer Type is Installer. Press to list only them.';
  T['with documents'] = 'Customers that have at least one document attached, such as a GST certificate or PAN card. Press to list only them.';
  T['with pricelist'] = 'Customers that have a saved pricelist assigned to them. Press to list only them.';
  T['archived'] = 'Tick to show archived customers too. Archived customers are hidden from the list and pick-lists but their quotes stay linked. Admin and manager can restore them.';
  T['name / firm'] = 'The contact person and the company. Press to sort A to Z; open a row to see and change the details.';
  T['customers|phone'] = 'The main mobile number of the customer.';
  T['city / state'] = 'Where the customer is. It comes from the City and State fields of the customer.';
  T['gstin'] = 'The 15-character GST registration number, for example 24AAAAA0000A1Z5. It is checked for the right format when you save.';
  T['customers|rating'] = 'Your own grading of the customer: A+ is the best, then A, B+, B and C. Press the heading to list the best first.';
  T['customers|quotes'] = 'How many quotes have been made for this customer.';
  T['customers|docs'] = 'How many documents are attached to this customer, for example PDF or photo of a certificate.';

  /* ───────────── CUSTOMERS: dialog ───────────── */
  T['new customer'] = 'Only the name is required. You can add the rest later; the customer is then available in estimates.';
  T['contact information'] = 'Who to speak to and how to reach them.';
  T['contact name'] = 'The name of the person you deal with. Required.';
  T['firm / company'] = 'The name of the customer company or shop, if there is one.';
  T['mobile'] = 'The main mobile number. The app warns if it does not have 10 digits. It is also searched in the customer list.';
  T['alternate phone'] = 'A second number to try if the main one does not answer.';
  T['email'] = 'The e-mail address. The app warns if it does not look like one.';
  T['website'] = 'The website address, if there is one. Optional.';
  T['address'] = 'The street address, with area and landmark if that helps.';
  T['city'] = 'The town or city.';
  T['state'] = 'The state the address is in. Pick it from the list.';
  T['pin code'] = 'The 6-digit postal code.';
  T['country'] = 'The country. India by default.';
  T['business details'] = 'How the customer is classified: type, industry and tax registration.';
  T['customer type'] = 'What kind of customer this is, for example Installer or Distributor. The list can be filtered by it.';
  T['industry'] = 'The line of business of the customer. For your information and reports only.';
  T['gst type'] = 'How the customer is registered for GST: Regular, Composition, Unregistered and so on.';
  T['pan'] = 'The 10-character PAN, for example AAAAA9999A. It is checked for the right format when you save.';
  T['payment terms'] = 'The payment arrangement agreed with the customer, for example 30 Days Credit. It is a record; it does not change an invoice due date.';
  T['credit limit (₹)'] = 'The most credit you are willing to give this customer, in rupees. It is a record for staff; the app does not block quotes or invoices.';
  T['crm'] = 'Notes that help you manage the relationship: rating, priority, where the lead came from and who looks after it.';
  T['priority'] = 'How important it is to follow this customer up: High, Medium or Low. For your own planning.';
  T['lead source'] = 'How this customer first came to you, for example Reference or Exhibition. It helps to see which source brings business.';
  T['customers|tags'] = 'Optional keywords for the customer, separated by commas, for example priority, Surat.';
  T['salesperson'] = 'The staff member who looks after this customer. Free text.';
  T['customers|notes'] = 'Private notes about the customer, such as preferences or visit details. Only people who can open the customer see them.';
  T['bank details'] = 'The bank account details, kept for the record.';
  T['account no.'] = 'The bank account number.';
  T['ifsc'] = 'The 11-character code of the bank branch, used together with the account number.';
  T['bank name'] = 'The name of the bank.';
  T['customer documents'] = 'Scans or photos of papers such as a GST certificate. Removing one needs a reason and only hides it; the file is kept for the record.';
  T['customers|type'] = 'What kind of paper this is, for example GST Certificate, PAN Card or Agreement. It helps to find it later.';
  T['customers|name'] = 'A label for this document. If you leave it empty, the document type is used.';
  T['customers|file'] = 'The scan or photo to attach. PDF, JPG, PNG or WebP only, up to 5 MB. The app checks that the file really is that kind.';
  T['assigned pricelists'] = 'Saved pricelists given to this customer. Use Unassign to take one back. Create pricelists on the Standard Pricelist page.';
  T['assign an existing pricelist'] = 'Gives one of your saved pricelists to this customer so you can find it and export it for them.';
  T['customers|pricelist'] = 'A saved pricelist that is not assigned to anybody yet.';

  /* ───────────── INVOICES: list and dialog ───────────── */
  T['total invoices'] = 'How many live invoices there are; void ones are not counted. The green chip shows how many of them are fully paid.';
  T['invoices|pending'] = 'The total of all balances still to be collected on live invoices.';
  T['invoices|received'] = 'The total of payments received on live invoices, after reversals.';
  T['invoices|overdue'] = 'Invoices past their due date that still have a balance. The amount underneath is what is still owed on them.';
  T['invoice #'] = 'Looks like INV/2026-27/0001: INV, the financial year (1 April to 31 March) and a running number. A number is never reused, even if the invoice is voided.';
  T['customer / quote'] = 'The customer, with the quote number and project underneath. Press the row to open the invoice.';
  T['invoices|amount'] = 'The invoice total including GST, fixed when it was made. In a payments table it is the money received; a reversal shows with a minus.';
  T['invoices|paid'] = 'The money received so far on this invoice, after any reversals.';
  T['invoices|balance'] = 'The amount still to be paid: invoice amount minus money received.';
  T['invoices|status'] = 'Unpaid: nothing received. Partial: some received. Paid: balance is zero. Void: cancelled. Overdue is a separate red tag.';
  T['invoices|due'] = 'The date payment is expected. Past it, with a balance left, the invoice is Overdue.';
  T['due date'] = 'The date payment is expected: invoice date plus the Invoice due in (days) of the Company Profile. Admin and manager can change it here.';
  T['invoice date'] = 'The day the invoice was made. The invoice number follows the financial year of this date.';
  T['invoices|customer'] = 'The customer the invoice was made for.';
  T['invoices|quote'] = 'The quote this invoice was made from. An invoice amount is copied from it when the invoice is made.';
  T['project / title'] = 'The project title written on the quote.';
  T['invoice amount'] = 'The total to pay including GST, fixed when the invoice was made. Later changes to the quote do not change it.';
  T['invoices|actions'] = 'Quick buttons for this row: Mark Paid takes the full balance (admin and manager), Print opens the invoice for printing.';
  T['add payment'] = 'Records money received. A payment can never be more than the balance. A wrong payment is cancelled by a reversal, never deleted.';
  T['invoices|date'] = 'The day the money was received. It cannot be before the invoice date or in the future.';
  T['amount ₹'] = 'The money received now. It cannot be more than the balance; the box starts with the full balance.';
  T['invoices|mode'] = 'How the customer paid: Cash, UPI, Bank Transfer, Cheque, Card or Other.';
  T['invoices|note'] = 'A reference to find the payment later, for example the UPI reference or cheque number. On a reversal it is the reason.';
  T['reversal'] = 'A minus line that cancels an earlier payment. The first payment stays on record and the balance goes back up.';
  T['reversed'] = 'This payment was cancelled by a reversal line, so it no longer counts towards the money received.';
  T['reverse payment'] = 'Cancels a payment by adding a minus line with your note. The payment is never deleted and stays visible.';
  T['note (required)'] = 'Why the payment is reversed, for example cheque bounced or entered twice. It stays with the record.';
  T['void invoice'] = 'Cancels an invoice that has no money received. The number is kept and never reused; the quote goes back to Won. A reason is required.';
  T['reason (required)'] = REASON;

  /* ───────────── PURCHASE LISTS ───────────── */
  T['purchase|item'] = 'The product to buy.';
  T['make / brand'] = 'The brand to buy the product from.';
  T['purchase|spec'] = 'The technical description of the product.';
  T['purchase|qty'] = 'How many to buy: quantity per box times number of boxes. Identical lines are added together.';
  T['purchase|rate'] = 'The buying (cost) rate per unit, frozen from the quote when this list was made. Only managers and administrators see rates.';
  T['purchase|total'] = 'Quantity times rate for this line. Only managers and administrators see totals.';
  T['purchase|rcvd'] = 'Received so far out of the quantity ordered. The list becomes Partial and then Complete as goods arrive.';
  T['purchase|update'] = 'Type the quantity received, never more than ordered. Only admin and manager can change it.';
  T['quote changed'] = 'The quote was changed after this list was made. Check the quantities; void this list and make a new one if needed, then press Mark as reviewed.';
  T['void purchase list'] = 'Cancels a purchase list when nothing has been received yet. A reason is required; the list stays on record, marked void.';

  root.Info.add(T);
})(typeof window !== 'undefined' ? window : this);
