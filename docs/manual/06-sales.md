# Sales: invoices, payments, purchase lists

When the customer accepts a quote, two things follow: you bill the customer (an invoice, and the payments that come in) and you order the parts from your suppliers (a purchase list). Both start from the quote, and both are for Admin and Manager only. A person with the role User does not see these pages.

## Invoice and payments

Mark the quote Won, then press Create invoice in its row. The invoice gets a number such as INV/2026-27/0001: the prefix, the financial year (April to March) and a running number. Open the invoice to record a payment. A part payment is fine: the status shows Partial until the balance is zero and then Paid. A payment can never be more than the balance. If a payment was wrong, you reverse it with a note; the old line stays and a minus line cancels it.

<!-- gif:ch6-invoice-and-payments -->

## Purchase list

Press the cart icon on a quote to make a purchase list. The app adds up every part of every box (two boxes with two breakers each need four breakers) and shows what to buy, with the buying rate. Enter the quantities as the goods arrive. If the quote is changed later, the list shows Quote changed so that you check the quantities, and then you press Mark as reviewed. A list with goods received cannot be voided.

<!-- gif:ch6-purchase-list -->

## Rules to remember

- Invoice, payment and purchase numbers are never reused. A voided document keeps its number.
- Nothing is deleted. An invoice is voided with a reason (only if no money is received), a payment is reversed, a purchase list is voided with a reason.
- One quote has one live invoice and one live purchase list at a time.
- The amount of an invoice is the amount of the saved quote, rounded to a whole rupee, and it does not change when prices change.
- Voiding a quote also voids its invoice and purchase list, unless the invoice has payments or goods were received.

## Common mistakes

- Typing the whole amount when the customer paid only a part. The amount box starts with the full balance, so change it.
- Voiding an invoice that has money received. Reverse the payments first.
- Forgetting to review a purchase list after the quote changed, and ordering the old quantities.
