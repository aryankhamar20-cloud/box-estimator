# Make a new estimate: customer, BOM, markup, charges, discount and GST

What you will learn: how to build a quotation from a ready BOM template (or an empty BOM), set the brand and markup, add freight, other charges, a discount and GST, and read the totals before you save.

## Steps
1. **Open New Estimate.** Click **Estimates** in the top menu and choose **New Estimate** (the keyboard shortcut is Ctrl+N). The Estimate Wizard opens on its first step, **Select Template**. The four steps are shown at the top right: Select Template, Configure BOM, Pricing & Terms and Review.
2. **Type the customer.** In the **Customer** box type the name or choose an existing customer from the list. When the name matches a saved customer, the line under the box says **Linked to the customer record**. If it says **Not linked to a customer record (name only)** the quote is saved with the name you typed. A new customer can be added with the **+ New customer** button.
3. **Choose a BOM template.** Each ready template is a card with its name and its landing (cost) price. Press **+ Add to Quote** on the card. The card turns green and says **Added**, and the box on the right, **Added to quote**, now lists it with the number of boxes and the markup %.
4. **Know the other way.** If no template fits, press **Start with Empty BOM** (or **+ Empty** on the right). You then add every line yourself in the next step.
5. **Open the parts list.** Press **Configure BOMs**. The page lists every part of the BOM with its brand, quantity, cost rate and sell rate. The quote number says **Auto (set when saved)**: it is given when you save.
6. **Set the number of boxes.** Under **QTY** use the **+** and **-** buttons (or type the number) to say how many boxes of this BOM the customer needs.
7. **Set the markup.** In **BOM MARKUP%** type the percentage that is added on top of cost. Markup is a percentage of the cost price, not of the selling price.
8. **Add a part.** Press **+ Row**. A new row appears at the bottom of the list.
9. **Choose its product.** Pick the product in the first box of the row.
10. **Choose its brand.** Pick the brand in the second box. The price of that brand is shown next to its name. A brand without a price is shown without a figure and the row is quoted at zero, so pick another brand or ask your manager to enter the price.
11. **Type the quantity.** Type the quantity in the row (metres for a cable, pieces for a breaker). The sell value of the row appears at once.
12. **Read the Summary.** The box on the right shows **Total Landing (cost)**, **Total Selling (BOMs)**, the **Add GST** tick box and **NET PAYABLE**.
13. **Read a tip.** Every label, heading and tile in the app has a small round **(i)** icon. Hover it, press it, or Tab to it and the app shows a short note about that field. Here it explains **Default Markup % (on cost)**. Move the pointer away to close the note (when you opened it with the keyboard, press **Esc**).
14. **Open Pricing & Terms.** Press **Pricing & Terms** to add the charges around the BOMs.
15. **Type the freight.** **Freight** is the transport cost in rupees.
16. **Type other charges.** **Other Charges** is any other amount you add, in rupees.
17. **Give a discount.** In **Discount** type a number. By default it is a percentage of the BOM subtotal; the list next to it lets you give a fixed rupee amount instead. The discount can never be more than the amount it is taken from.
18. **Tick Add GST.** The GST percentage comes from the company settings (18 % here). GST is worked out once, on the amount after freight, other charges and discount. If the box is not ticked the quote is shown without GST.
19. **Read NET PAYABLE.** The Quote Summary shows every step: BOM subtotal, freight, discount, GST and a **Round off** line. The amount to pay is always a whole rupee.
20. **Check the Review page.** Press **Review** to see the quotation as it will be read, with the BOMs, the totals and the payment terms.
21. **Scroll down.** Scroll to the bottom to see the totals and the buttons **Print Quotation** and **Save**. Nothing is saved until you press Save (see "Save a quote, print it and change its status").

## Tips

- The small **(i)** icons are on almost every label. When you are not sure what a box means (for example **Markup %** or the totals box), hover its **(i)** before you ask.
- The estimate is kept as an unsaved draft while you work. If you close the window by mistake, the app offers to bring it back next time.
- A line with the warning **No price** or a **Missing** badge has no price in the Price Matrix. Do not guess a price: ask your manager to add it, then press **Refresh prices**.
- Several BOMs can go into one quote. Add each template with **+ Add to Quote**, or use **+ Add BOM** on the Configure BOM page; each BOM has its own quantity and markup.
- Money is rounded to two decimals on each line, GST is added once, and the final amount is rounded to a whole rupee (the Round off line shows the difference).

## Who can do this

- **Admin and Manager:** can do every step. They see the cost price, the markup and the cost summary.
- **User:** can make estimates too, but the cost rate, markup and landing cost are hidden everywhere: the user sees only sell rates and the selling total. A User cannot type a markup (the company default is used) and can give a discount only up to the limit set in the Company Profile.

## If something looks different

- **The customer is not in the list.** Add the customer first with **+ New customer**, or type the name only. A name-only quote is not linked to a customer record.
- **GST is already ticked, or the rate is not 18 %.** The default and the rate come from the company settings. Admin or Manager can change them.
- **A message says "Items without a price" when you save.** One or more lines have a rate of zero. Cancel and fix the price, or save anyway if the line really is free.
- **The date box shows month/day/year.** The little date picker follows the date format of your computer. The app itself shows dates as day/month/year.
