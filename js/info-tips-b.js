(function (root) {
  'use strict';
  /* Info tips, part B: Masters (brands, products, BOM templates, categories, units), Price Matrix, Product Manager, Customers, Product orders. See js/info.js.
   * Keys are the visible text; "<page>|text" is used where the same word means something else on another page (page = the app's PAGE: masters, price, pricelist, customers, purchase).
   * Facts come from js/masters.js, pricelist.js, customers.js, srv-customers.js, sales-utils.js and the purchase code of js/app.js. */
  if (!root.Info) return;
  /* label-like elements of these screens that the default selector list does not match (dialog section titles, key/value labels, small cards, one warning tag) */
  if (root.Info.addSelectors) root.Info.addSelectors('.mo-section-title, .kv-l, .o_card:not(.o_card_flush) > .tx-xs, .pay-form > .fw6, .pl-saved > .fw7, .pl-rl, .badge-warn, #mo-b .mod-table .badge-neu, .row-rev .badge');

  var T = {};
  var NAME = 'The name shown in lists and dropdowns. Keep it short and clear; two entries of the same kind cannot have the same name.';
  var ACTIVE = 'Ticked = shows in dropdowns for new work. Unticked = hidden from new dropdowns but still used by old quotes and templates.';
  var NOTE_REF = 'Free text for your own reference.';
  var REASON = 'A reason is required so the record shows why. The document stays on record, marked void; nothing is deleted.';

  /* ───────────── MASTERS: Brands ───────────── */
  T['brand name'] = 'The make or supplier of a product, for example Havells. Each brand is a column in Product Manager. Names must be unique.';
  T['masters|brand type'] = 'The kind of goods the brand sells: Primary, Import, Indian, Own, Generic or Other. It is not the product category.';
  T['masters|category'] = 'Groups similar things. For a brand: the kind of goods (Primary, Import, Indian, Own ...). For a product: its product category. For a template: its BOM group.';
  T['note / description'] = 'A free note about the brand for your own reference, for example the supplier or a contact. It is searchable.';
  T['note (optional)'] = 'A free note about the brand for your own reference. You can leave it empty.';
  T['masters|active'] = ACTIVE;
  T['masters|prices'] = 'How many prices are entered for this brand in Product Manager. Zero means no product has a price from this brand yet.';
  T['add brand'] = 'A brand is a make such as Havells or Polycab. After adding it, enter its prices in Product Manager.';
  T['cannot delete'] = 'Something that old quotes, templates, pricelists or product orders still use cannot be deleted. Deactivate it instead: it leaves the new dropdowns and stays in old documents.';

  /* ───────────── MASTERS: Categories and units ───────────── */
  T['categories'] = 'Product groups such as Enclosure or AC Protection. They are the section headings of Product Manager. Renaming one renames it on all its products.';
  T['category name'] = 'The name of a new product group. Capital letters do not matter: "ac protection" is the same as "AC Protection".';
  T['add category'] = 'A category groups products in the Products list, Product Manager and the BOM builder.';
  T['units of measure'] = 'The units products are counted in: Nos (pieces), Mtr (metres), Set, Kg and so on. Prices are per unit. A unit that products use cannot be deleted.';
  T['unit'] = 'How the product is counted and priced, for example Nos (pieces), Mtr (metres), Set or Kg. Every price is for ONE of this unit.';
  T['add unit'] = 'A unit is how a product is counted, for example Nos or Mtr. Up to 12 characters.';

  /* ───────────── MASTERS: Products ───────────── */
  T['product name'] = 'The item you buy, for example MCB 2P 32A. The name must be unique. Put the technical details in Technical Specification.';
  T['product'] = 'The item you buy, such as an MCB or a cable. Each product has one unit and one category, and a price per brand.';
  T['default spec'] = 'The technical description shown next to the product, for example 2 pole, 10 kA. It also appears on product orders.';
  T['technical specification'] = 'The technical description shown next to the product, for example 2 pole, 10 kA. It also appears on product orders.';
  T['specification'] = 'The technical description shown next to the product, for example 2 pole, 10 kA. It also appears on product orders.';
  T['size'] = 'The size or rating that the price is for, for example 32A or 200x150x100 mm.';
  T['masters|brands'] = 'How many brands have a price for this product. Zero means the product has no price yet.';
  T['add product'] = 'A product is an item you buy and use in boxes. After adding it, enter a price for each brand in Product Manager.';
  T['product name *'] = T['product name'];

  /* ───────────── MASTERS: BOM templates ───────────── */
  T['template name'] = 'The name staff pick when making an estimate, for example ACDB 5 kW. It must be unique.';
  T['bom name'] = T['template name'];
  T['masters|group'] = 'The heading the BOM is filed under, for example DCDB or ACDB.';
  T['specs'] = 'A short description of the box, for example 5 kW 3 phase. It helps staff choose the right template and is searchable.';
  T['masters|items'] = 'How many component lines (product, brand and quantity) one box of this template has.';
  T['est. cost ₹'] = 'The cost of ONE box: each line quantity times its rate, added up. Rates come from Product Manager or are fixed in the template. Cost, not selling price.';
  T['masters|tags'] = 'Optional keywords separated by commas, for example 3 phase. They become filter buttons above the template list.';
  T['component'] = 'The product used on this template line.';
  T['brand'] = 'The make of the product. The price comes from Product Manager for this brand and product.';
  T['masters|quantity'] = 'How many units of this product ONE box needs. Estimates multiply it by the number of boxes.';
  T['masters|qty'] = 'How many units of this product ONE box needs, in the product unit. Estimates multiply it by the number of boxes.';
  T['masters|rate'] = 'The cost price per unit used on this line: from Product Manager, or the fixed rate typed in this template (marked fixed).';
  T['rate ₹'] = 'Leave empty to use Product Manager price. A rate typed here is FIXED: it ignores later price changes in the matrix.';
  T['masters|amount'] = 'Quantity times rate for this line.';
  T['masters|total'] = 'Quantity times rate for this line.';
  T['new bom template'] = 'A template is a ready-made list of parts for one type of box. Staff load it into an estimate and then change the quantity.';
  T['new bom'] = 'A BOM is a ready-made list of parts for one type of box. Staff add it to a quote and then change the quantity.';
  T['manage bom groups'] = 'BOM groups are the headings templates are filed under, for example DCDB or ACDB. Deleting a group moves its templates to another group.';

  /* ───────────── PRICE MATRIX ───────────── */
  T['product / spec (price per unit)'] = 'Each row is a product with its spec. A brand column shows the COST price of ONE unit from that brand, before GST. Only managers and administrators see this page.';
  T['used but unpriced only'] = 'Shows only product and brand pairs that a BOM template uses but that have no price yet. Those cells are yellow.';
  T['add / update price'] = 'Sets the cost price of one product for one brand. If a price already exists it is replaced.';
  T['unit price ₹'] = 'The cost price in rupees for ONE unit of the product from this brand, before GST. It must be above 0.';
  ['Nos', 'Mtr', 'Set', 'Lot', 'Kg', 'Pkg', 'Sqm', 'L', 'Pair'].forEach(function (u) { T['unit price ₹ (per ' + u + ')'] = T['unit price ₹']; });

  /* ───────────── STANDARD PRICE LIST AND PRICELISTS ───────────── */
  T['total products'] = 'All products in the Masters list, including inactive ones.';
  T['priced'] = 'Products that have a price from at least one active brand (or from the brand you picked above).';
  T['unpriced'] = 'Products with no price yet. Red means some are missing; add prices in Product Manager.';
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
  T['frequent'] = 'Tick a product whose price changes often (for example copper cable). It then shows on the Dashboard in Frequent prices and is flagged when its price was not updated today. With several brands you choose which brands.';
  T['pricelist|name'] = NAME;
  T['brand prices (₹ per unit) - optional'] = 'The cost price for each brand, per unit. Fill in the ones you know now and leave the rest empty; you can add them later.';
  T['save pricelist'] = 'Saves a dated copy of ALL current prices under a name. Nothing changes in Product Manager.';
  T['pricelist|type'] = 'A label that sorts pricelists, for example Standard or Wholesale. It does not change any price.';
  T['valid from'] = 'The first day this pricelist is meant to be used. Leave empty if there is no start date.';
  T['valid to'] = 'The last day this pricelist is meant to be used. After this date its status becomes expired.';
  T['pricelist|notes'] = NOTE_REF;
  T['pricelist|status'] = 'Active = in use. Draft = not ready. Expired = past its Valid to date. Archived = put away and no longer offered for assigning.';
  T['pricelist|created'] = 'The day this pricelist was saved.';
  T['pricelist|prices'] = 'How many prices this saved pricelist holds.';
  T['create customer pricelist'] = 'Makes a CSV file of prices for one customer: list price per brand, the average and your discount. It is only a download; nothing is saved.';
  T['pricelist|customer'] = 'The customer this is for. For a pricelist file the name goes into the file name and the sheet. Pick Enter manually for someone not in the list.';
  T['base pricelist'] = 'Which prices to start from: the current prices, or one of your saved pricelists.';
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
  T['payment terms'] = 'The payment arrangement agreed with the customer, for example 30 Days Credit. It is a record; it does not change anything on a quote.';
  T['credit limit (₹)'] = 'The most credit you are willing to give this customer, in rupees. It is a record for staff; the app does not block quotes.';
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
  T['customers|customer type'] = 'The kind of customer, for example Installer or Distributor. Pick one to list only those.';
  T['customers|name'] = 'A label for this document. If you leave it empty, the document type is used.';
  T['customers|file'] = 'The scan or photo to attach. PDF, JPG, PNG or WebP only, up to 5 MB. The app checks that the file really is that kind.';
  T['assigned pricelists'] = 'Saved pricelists given to this customer. Use Unassign to take one back. Create pricelists on the Standard Pricelist page.';
  T['assign an existing pricelist'] = 'Gives one of your saved pricelists to this customer so you can find it and export it for them.';
  T['customers|pricelist'] = 'A saved pricelist that is not assigned to anybody yet.';

  T['project / title'] = 'The project title written on the quote.';
  T['amount ₹'] = 'The money received now. It cannot be more than the balance; the box starts with the full balance.';
  T['reason (required)'] = REASON;

  /* ───────────── PRODUCT ORDERS ───────────── */
  T['purchase|item'] = 'The product to buy.';
  T['make / brand'] = 'The brand to buy the product from.';
  T['purchase|spec'] = 'The technical description of the product.';
  T['purchase|qty'] = 'How many to buy: quantity per box times number of boxes. Identical lines are added together.';
  T['purchase|rate'] = 'The buying (cost) rate per unit, frozen from the quote when this list was made. Only managers and administrators see rates.';
  T['purchase|total'] = 'Quantity times rate for this line. Only managers and administrators see totals.';
  T['purchase|rcvd'] = 'Received so far out of the quantity ordered. The list becomes Partial and then Complete as goods arrive.';
  T['purchase|received'] = 'How many of this item have arrived, out of the quantity ordered. Type the number in the box; it saves when you leave the box. Only admin and manager can change it.';
  T['purchase|update'] = 'Type the quantity received, never more than ordered. Only admin and manager can change it.';
  T['quote changed'] = 'The quote was changed after this list was made. Check the quantities; void this list and make a new one if needed, then press Mark as reviewed.';
  T['void product order'] = 'Cancels a product order when nothing has been received yet. A reason is required; the list stays on record, marked void.';

  root.Info.add(T);
})(typeof window !== 'undefined' ? window : this);
