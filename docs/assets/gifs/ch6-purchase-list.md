# Make and check a purchase list

What you will learn: how to turn a quote into a purchase list for the store, enter the goods received, notice when the quote was changed afterwards, print the purchase order, and void a list.

## Steps

1. **Press the cart icon.** In **Estimates** > **Quotations** press the cart icon (**Purchase list**) in the quote's row. For a Won or Sent quote the list is made at once. For a Draft or Lost quote the app first asks you: the question says the quote is still a Draft (or is marked Lost) and that a purchase list is normally made from a Won quote. Press **Make purchase list** to go on, or **Cancel**.
2. **Open the list.** The app opens the **Purchase** page and shows a message such as **Purchase list PO/2026-27/0001 created**. The list has its own number and the status **Pending**, because nothing has been received yet.
3. **Check the quantities.** Every part of every box is added up. Here 2 boxes with 2 breakers each need **4** breakers, and 2 boxes with 10 metres of cable each need **20** metres. The same product and brand with the same rate are merged into one line. Each line shows the item, brand, spec, quantity, the buying rate and the total; the card shows the total cost of the list.
4. **Enter what has arrived.** When goods come in, type the received quantity of a line in **Update** (you can type up to the ordered quantity) and press Tab or click elsewhere.
5. **Follow the progress.** The line shows for example **4/4** and the card changes to **Partial** with a progress bar. When every line is fully received the list is **Complete**.
6. **Print the purchase order.** Press **Print PO**. The purchase order opens in a new window with the company letterhead, the title **PURCHASE ORDER** with its number, the quote it is against, and a table of the items with brand, quantity, buying rate and amount, then the total and the signature box. Use the **Print / Save as PDF** button at the top of that window.
7. **Notice a changed quote.** If someone saves the quote again with different items after the list was made, the card shows a yellow **Quote changed** tag.
8. **Review it.** Compare the list with the quote. If the list is still right, or you have corrected it, press **Mark as reviewed**; the tag goes away.
9. **Try to void a list with goods received.** Press the red **Void purchase list** icon. If any goods were received the app explains that the list stays on record.
10. **Set the received quantity back to 0.** If the quantities were entered by mistake, put them back to 0 in **Update**.
11. **Void the list.** Press the red icon again, type the reason (it is required) and press **Void purchase list**.
12. **Find it again.** A void list is hidden. Open **Filters** and press **Show void** to see it with its number; the number is never reused. A new list can then be made from the quote.
13. **Read a tip.** Every column heading has a small **(i)**. Hover it (here **Rcvd**, the quantity received) to read what the column means.

## Tips

- The list uses the cost rates frozen on the quote, not today's Price Matrix.
- If the quote changes a lot, void the list and make a new one instead of editing numbers by hand.
- A purchase list can be filtered by Pending, Partial, Complete and Show void, and searched by quote, customer or item.
- Voiding a quote also voids its purchase lists, unless goods were already received on one of them.

## Who can do this

- **Admin and Manager:** make, update, print, review and void purchase lists. They see the buying rates and totals.
- **User:** cannot see the **Purchase** menu or the cart icon at all. Purchase lists show cost prices, which are hidden from the role User.

## If something looks different

- **There is no cart icon.** You are signed in as a User, or the quote is void.
- **The app says the quote already has a purchase list.** Only one live list can exist per quote. Void the old one first if you need a new one.
- **The Filters menu closes as soon as I click it.** Move to the Filters button with the Tab key instead: the menu then stays open.
- **The print window does not open.** Allow pop-ups for this site in the browser address bar.
