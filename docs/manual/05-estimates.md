# Estimates

An estimate (also called a quotation or quote) is the price you give a customer for one or more boxes. You build it in the Estimate Wizard, save it, print it for the customer and follow it until the customer says yes or no. This chapter shows how.

## Make a new estimate

Choose Estimates, then New Estimate. Pick the customer, add a ready BOM template (or start with an empty BOM), set the number of boxes, the brand of each part and the markup, then add freight, other charges, a discount and GST. The Summary on the right shows the total all the time. Nothing is saved until you press Save.

<!-- gif:ch5-new-estimate -->

## Save it, print it, change its status

Press Save and the quote gets its number, for example Q-0001, and starts as a Draft. Print it from the quote list: choose the BOMs and how much detail, and the quotation opens in a new window to print or save as a PDF. Cost and markup are never printed. Admin and Manager then move the quote to Sent, Won or Lost.

<!-- gif:ch5-save-print-and-status -->

## Change, copy or void a quote

Open a saved quote to change it and press Save: the number stays the same and the Activity log records every save. Clone copies a quote into a new one with the next free number. A quote made by mistake is voided with a reason, never deleted.

<!-- gif:ch5-revise-and-copy -->

## Rules to remember

- A quote number is never reused. A voided quote keeps its number.
- Money is rounded to two decimals on each line, GST is worked out once on the amount after freight, other charges and discount, and the amount to pay is rounded to a whole rupee. The Round off line shows the difference.
- The prices of a saved quote are frozen. A later change of the Price Matrix does not change an old quote.
- A person with the role User edits only their own quotes, and only while they are Draft. A sent quote can be changed by a Manager or an Admin only.
- The cost price and the markup are hidden from the role User on screen and in every printout.

## Common mistakes

- Saving a line with the warning "No price". Ask your manager to add the price first and press Refresh prices.
- Printing from an unsaved estimate. Save first and print from the list.
- Marking a quote Won before the customer has really accepted: the invoice button then appears too early.
