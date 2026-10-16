# Save a quote, print it and change its status

What you will learn: how to save an estimate, print or save it as a PDF for the customer, and move it from Draft to Sent to Won (or Lost), and who is allowed to do what.

## Steps

1. **Save the estimate.** On the **Review** page press **Save** (the same **Save** button is at the top right of every step). The app saves the quote and opens the **Quotations** list with a green message such as **Q-0001 saved**.
2. **Look at the new quote.** It has its own number (for example Q-0001), the customer, the date, the amount and the status **Draft**. A quote number is given once and is never used again, even if the quote is later voided.
3. **Press the Print icon.** In the row of the quote click the small printer icon (its name is **Print**). The window **Print Quotation Options** opens.
4. **Choose what to print.** Step 1 lists the BOMs: tick the ones to include (**Select all** and **None** help). Step 2 offers **Summary Only (Recommended)** or **Summary + BOM Component Detail**, which also lists every component with its brand, quantity and selling rate.
5. **Press Print / Save PDF.** The quotation opens in a new window. Use the **Print / Save as PDF** button at the bottom of that window, then choose your printer or "Save as PDF" in the browser print window. If nothing opens, your browser has blocked the pop-up: allow pop-ups for this site and try again.
6. **Check the printout.** It shows the company header, the customer, the BOM prices, freight, discount, GST, round off and **NET PAYABLE**, and the payment terms. Cost price and markup are never printed.
7. **Mark it Sent.** When you give the quote to the customer, open the status list in the row and choose **Sent**.
8. **Mark it Won.** When the customer accepts, choose **Won**. A message tells you the quote can now be invoiced.
9. **See the invoice button.** A Won quote gets a **Create invoice** icon in its row. Invoices are explained in "Invoice a won quote and record payments".
10. **Use Lost when the customer says no.** The same list also offers **Lost**. The status can be changed again later if the customer changes their mind (for example Lost back to Sent).
11. **Sign in as a User and look.** A person with the role User sees the quotes of the company, but the status of a quote made by someone else is only a label: there is no list to change it, and there is no Create invoice icon.
12. **Send your own draft.** On a quote the User made, while it is still **Draft**, a green tick icon **Send quote (mark as sent)** appears. Press it and confirm **Send quote**: the quote becomes **Sent**.
13. **After sending, it belongs to the manager.** The tick is gone and the User cannot change that quote again (not even to Won or Lost). Only a Manager or an Admin can go on from there.
14. **Read the Disc column and its (i).** The **Disc** column shows the discount of the quote: a rupee discount as **₹500**, a percentage as **5%**, and a dash when there is none. Every column heading has a small **(i)**; hover it to read what the column means.

What each status means: **Draft** is being worked on and has not been given to the customer; **Sent** has been given to the customer; **Won** is accepted by the customer; **Lost** was refused; **Invoiced** has an invoice (set automatically when you create the invoice); **Void** was cancelled with a reason (see "Revise, copy and void a quote").

## Tips

- The small **(i)** icons next to labels and column headings explain them: hover one when a word is not clear.
- Print the quote from the list (not from the wizard) so that the printout always comes from the saved quote.
- The prices on a saved quote are frozen: a later change in the Price Matrix does not change an old quote. Use **Refresh prices** inside the quote to read the new prices on purpose.
- If you pick only some BOMs in the print window, the printout says it is a partial quotation and the totals are those of the chosen BOMs.

## Who can do this

- **Admin and Manager:** save, print, and change the status between Draft, Sent, Won and Lost.
- **User:** can save and print quotes, and can **send their own Draft quote** (Draft to Sent, nothing else). A User cannot mark a quote Won or Lost, cannot create an invoice or a purchase list, and can edit only their own quotes while they are still Draft. Once a quote is Sent it can be changed only by a Manager or Admin.

## If something looks different

- **The Save button asks about items without a price.** A line has a rate of zero. Cancel and fix the price, or press **Save anyway** if that is intended.
- **The Print window does not open.** Allow pop-ups for this site in the browser address bar.
- **There is no status list in my row.** You are signed in as a User (a User has only the Send quote tick, and only on their own Draft), or the quote is Void or Invoiced. Ask a Manager.
- **Create invoice is missing.** The quote is not Won yet, or you are not an Admin or Manager.
