# Revise, copy and void a quote

What you will learn: how to change a saved quote (a new revision of the same number), how to copy it to start a new quote, and how to void a quote that was made by mistake.

## Steps

1. **Open the quote list.** Choose **Estimates** > **Quotations**. Every saved quote is a row with its number, customer, amount and status. The example quote here was already marked **Sent**.
2. **Open the quote.** Click the row (the customer name is a good place). A quote that may be changed opens in the wizard, on the **Configure BOM** step, with its number shown at the top.
3. **Change the quote.** For example press **+** next to **QTY** to quote 3 boxes instead of 2. Any part of the quote can be changed in the same way.
4. **Open Pricing & Terms.** Press **Pricing & Terms** and, for example, type a **Discount** of 3 %.
5. **Press Save.** Press **Save** at the top right. The app saves a new revision of the same quote.
6. **Check the result.** The list shows the same number (Q-0001) with the new amount. A quote number is never changed and never reused. The **Disc** column now shows the discount of 3%; a discount given in rupees is shown as ₹500.
7. **Look at the Activity log.** Click the clock icon in the top bar (**Activity log**). It lists who created, changed and saved the quote, with the date and time. Press **Close** to leave it.
8. **Copy the quote.** In the row click the **Clone** icon (two overlapping squares). A message says the copy is not saved yet and has no number. The wizard opens with all the lines of the old quote.
9. **Change the copy.** Type the new customer name in the **Customer** box (and change anything else you need).
10. **Save the copy.** Press **Save**. The copy gets the next free number (here Q-0002) and starts as a **Draft**. The old quote is not touched.
11. **Void a quote made by mistake.** Click the red **Void quote** icon (a circle with a line) in its row. A window asks for the reason.
12. **Type the reason and confirm.** The reason is required. Type it and press **Void quote**. A message confirms **Q-0002 voided**.
13. **Show void quotes.** The voided quote disappears from the normal list. Press **Show void** (with the number of void quotes) to see it again.
14. **See it in the list.** The void quote stays in the list, struck through, with its number. An Admin can bring it back with the **Restore** icon.
15. **Read a tip.** Every column heading has a small **(i)**. Hover it (here **Status**) to read what the column means.

## Tips

- The small **(i)** icons next to labels and headings explain them. If a word on a screen is not clear, hover its **(i)** first.
- Nothing is ever deleted: a wrong quote is voided with a reason so that the numbering has no gaps and the history stays.
- Every save is a new revision of the same quote. The Activity log shows each save with its amount, so you can see how the figure changed.
- A clone keeps the prices of the old quote. Use **Refresh prices** in the copy if you want the current Price Matrix prices.
- A quote with a live invoice is locked. Void the invoice first, or clone the quote.
- Voiding a quote also voids its invoice and purchase lists, unless the invoice already has payments or goods were received: then the app refuses and tells you what to reverse first.

## Who can do this

- **Admin and Manager:** can change a Draft, Sent, Won or Lost quote, clone any quote, and void any quote with a reason. Only an **Admin** can restore a void quote.
- **User:** can change only the quotes they made themselves and only while they are **Draft**. Other quotes open as a read-only view. A User can clone a quote and can void their own draft (the red icon is called **Void my draft**), but cannot void other quotes or restore anything. A User never sees cost or markup in the quote.

## If something looks different

- **The quote opens in a read-only window, not in the wizard.** It is void, locked by an invoice, or you are not allowed to change it (see the line at the top of the window).
- **A message says someone else changed the quote.** Another person saved it a moment before you. Reload the latest version; your edits stay in your draft.
- **The Void window says the quote cannot be voided.** It has a paid invoice, or goods were received on its purchase list. Reverse the payment and void the invoice first.
- **There is no revision number on the screen.** The app keeps one internally; what you see is the same quote number, the new amount and the entries in the Activity log.
