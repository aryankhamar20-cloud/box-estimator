# The Standard Price List and pricelists for customers

What you will learn: how to read the Standard Price List, how to save today's prices as a named pricelist, and how to assign a pricelist to a customer.

## Steps

1. **Open the Standard Price List.** Click **Products** in the top bar, then **Standard Price List**. The page title says **Standard Pricelist**.
2. **Read the four tiles.** **Total products**, **Priced** (products with at least one brand price), **Unpriced** and **Active brands**.
3. **Read the table.** Every product has a row with its category, specification or size and unit. **Avg**, **Min** and **Max** are the average, lowest and highest price over all brands. **Coverage** says how many brands have a price. All prices are in rupees per unit, without GST, as the line under the table says. You can tick rows and use the buttons that appear to set or clear prices for several products at once.
4. **Pick one brand.** The **All brands** list switches the table to one brand. The price column then shows that brand's price in a box that you can edit, and a product without a price for that brand shows **No Price**. The **Unpriced** tile changes with the brand.
5. **Try Pivot.** The **List / Pivot** buttons switch the view. **Pivot** puts the brands side by side, one column per brand, grouped by category. Press **List** to go back. The search box, the category list and the **Min** and **Max** price boxes narrow the rows; **Clear filters** resets them.
6. **Press Save current prices.** It is next to **Saved pricelists** above the filters. It keeps a copy of all current prices under a name, so you can use it later for a customer. The window shows how many prices will be saved.
7. **Name it and choose its type.** **Name** starts with a suggestion; type your own, for example *Wholesale Oct 2026*. **Type** can be Standard, Wholesale, Retail, Distributor, Government / PSU, Special Project or Seasonal Offer. **Valid from**, **Valid to** and **Notes** are optional.
8. **Press Save.** A green note says "Saved" with the name and the number of prices. A button with the new name appears after **Saved pricelists**. Click it to see its details, to export it, to create a customer pricelist file or to delete it.
9. **Go to the customer.** Open **Sales**, **Customers**, and press **Edit** on the customer.
10. **Open the Pricelist tab.** The customer window has four tabs: **General**, **Business**, **Documents** and **Pricelist**. The Pricelist tab first says "No pricelists assigned."
11. **Choose the pricelist.** Under **Assign an existing pricelist**, open the **Pricelist** list and choose the saved one.
12. **Press Assign.** A green note says "Pricelist assigned". The pricelist now appears under **Assigned pricelists** with **Unassign** and **Export CSV** buttons. The assignment is saved at once; you do not have to press Save changes.
13. **Close the window with the x.** The customers list may still show the old count on the **With Pricelist** tile.
14. **Click the With Pricelist tile.** The list now shows only customers that have a pricelist, and the tile shows the new number.

## Tips

- A small round **(i)** next to a tile, a column heading or a box explains it (for example **Coverage** or **Unpriced**). Hover over it or press it; Esc closes the note.
- A customer can have one pricelist at a time. Assigning a second one moves the customer to it.
- **Customer Pricelist** (button above the table) makes a file for a customer with a discount percentage (0 to 80) taken off the average price. It downloads a CSV file; nothing is changed in the app.
- **CSV** at the top right saves the whole list as a file for Excel, and **Print** prints it.
- Saved pricelists are snapshots. Changing the Price Matrix later does not change a saved pricelist.
- Use clear names with a month or a year, so you can tell the lists apart.

## Who can do this

- **Admin and Manager:** can see the Standard Price List, save pricelists, and assign them to customers.
- **Admin only:** can delete a saved pricelist.
- **User:** cannot see the Standard Price List and cannot assign pricelists. A User also never sees cost prices.

## If something looks different

- **The tile With Pricelist still shows 0 after you assigned a pricelist.** The list is not redrawn when the window is closed. Click the tile, or open Customers again, and the number is right.
- **The assigned pricelist shows "Prices 0".** The prices of a saved list are loaded when you open it from the Price List page. The assignment itself is correct.
- **A price such as 38.5 shows as ₹39.** The list rounds the average to whole rupees; the Price Matrix shows the exact number.
- **"A pricelist named ... already exists."** Choose another name.
- **"There are no prices to save."** Add prices in the Price Matrix first.
