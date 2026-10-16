# The Price Matrix: cost price per product and brand

What you will learn: how to read the Price Matrix, find a product, and add or change a cost price.

## Steps

1. **Open the Price Matrix.** Click **Products** in the top bar, then **Price Matrix**.
2. **Read the table.** Each **row** is a product (with its unit, such as **/ Nos** or **/ Mtr**, and its specification) and each **column** is a brand. The number in a cell is the **cost price per unit in rupees**: what you pay for one piece or one metre. A dash means no price has been entered yet. Under the page title you will find a counter such as **3 Prices**, a percentage of products and brands that have a price, and a green or red label that says whether every item used in a BOM template has a price.
3. **Choose a category.** The buttons **AC**, **DC** and **All** (each with the number of products) decide which products you see. One category is shown at a time; press **All** to see everything.
4. **Filter the rows.** Type a few letters in **Filter products** (a name, a specification or a size) and the table narrows down by itself. Clear the box to see all rows again.
5. **Show one brand.** The **All brands** list can be set to one brand. Only that brand's column is shown, which is handy when there are many brands.
6. **Click an empty cell.** Choose the cell where the product row meets the brand column, for example **Polycab** and **MCB 2P 32A**.
7. **Type the price and press Tab.** Rupee signs and commas are fine, for example 205 or 1,250.50. Leaving the cell saves the price; there is no Save button. The counter at the top goes up by one (here from 3 to 4 prices). To change an old price, click the number, type the new one and press Tab. To remove a price, clear the cell.
8. **Try Add Price.** The purple **Add Price** button at the top left opens a small window **Add / Update Price**. Choose the product and the brand, and it shows the **Current price**. Type the **Unit price** and press **Save**. Press **Cancel** to close it without saving (this demo does that).
9. **Use Used but unpriced only.** Tick the box next to the filter to see only the products that a BOM template needs but that have no price yet. They carry a red outline in the normal view. When nothing is missing the list is empty.

## Tips

- A small round **(i)** next to a heading, a button label or a box explains it (for example the counter and **Used but unpriced only**). Hover over it or press it; Esc closes the note.
- You can copy a block of cells from Excel and paste it into the table to fill many prices at once. An empty pasted cell leaves the old price as it is.
- A price of 0 means "no price": the cell is cleared and the app tells you so.
- Prices are per unit and without GST. Check the unit tag before you type: a cable is priced per metre, a breaker per piece.
- **Export CSV** (top right) saves the table as a file you can open in Excel.
- Changing a price here changes new estimates. An estimate that was already saved keeps the prices it was saved with.

## Who can do this

- **Admin and Manager:** can see and change cost prices in the Price Matrix.
- **User:** cannot open the Price Matrix. The **Products** menu is hidden, and a User never sees cost prices or markup on screen or in print.

## If something looks different

- **A number is refused.** Prices must be numbers and cannot be negative. The cell goes back to its old value with a short note.
- **Only some rows are shown.** A category button or the filter is active. Press **All** and clear the filter box.
- **The counter did not change.** The cell was not saved: click out of it with Tab or by clicking elsewhere, and check for a red note.
- **Products or brands are missing.** The page says "No products yet" or "No active brands". Add them first under Brands, Products & BOMs.
