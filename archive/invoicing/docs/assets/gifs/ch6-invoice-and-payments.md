# Invoice a won quote and record payments

What you will learn: how to make an invoice from a Won quote, record a full or part payment, see the balance, and reverse a payment that was entered by mistake.

## Steps

1. **Start from a Won quote.** In **Estimates** > **Quotations** find the quote whose status is **Won**. In its row press the **Create invoice** icon. A quote that is not Won cannot be invoiced: the app asks you to mark it Won first.
2. **Read the invoice number.** The app opens the **Invoices** page and shows a message such as **Invoice INV/2026-27/0001 created**. The number is made of the prefix, the financial year (April to March, here 2026-27) and a running number. Numbers are never reused, even if an invoice is voided.
3. **Look at the cards.** At the top, **Total Invoices**, **Pending** (money still to collect), **Received** and **Overdue** show the position. The tabs **All**, **Unpaid**, **Partial**, **Paid** and **Overdue** filter the list. Each row shows the amount, what was paid, the balance, the status and the due date. Every card has a small **(i)**: hover it (here **Pending**) to read what the card counts.
4. **Open the invoice.** Click the invoice row. A window opens with the invoice details.
5. **Read the top of the window.** It shows the customer, the quote, the invoice date, the **Due date** (you can change it), and three boxes: **Invoice amount**, **Received** and **Balance**. The invoice amount is the quote total, as it was saved, rounded to a whole rupee.
6. **Type the amount received.** In **Add payment**, **Amount ₹** already holds the whole balance. Type the real amount instead if the customer pays only a part, for example 3000. The **Date** is today unless you change it.
7. **Choose the mode and a reference.** In **Mode** choose Cash, UPI, Bank Transfer, Cheque, Card or Other. In **Note** write a reference such as a UPI reference or a cheque number.
8. **Press Add payment.** A green message confirms the payment.
9. **Check the status.** The invoice is now **Partial**: **Received** shows what was paid and **Balance** what is left. The payment appears in the **Payments** table.
10. **Try to pay too much.** A payment can never be more than the balance. The app refuses with the message **Payment is more than the balance** and shows the balance.
11. **Pay the rest.** Type the real balance and press **Add payment** again. The status changes to **Paid** and the balance is 0.
12. **Reverse a wrong payment.** A recorded payment is never deleted. Press **Reverse** on its line.
13. **Give the reason.** A note is required, for example "cheque bounced" or "entered twice". Press **Reverse payment**.
14. **See what happened.** The first line stays, marked **Reversed**, and a new red line marked **Reversal** with a minus amount cancels it. The balance goes up again and the status goes back to **Partial**.
15. **Close the invoice.** Press **Close**. The Invoices page shows the new figures. The small printer icon in a row, or **Print** in the window, prints the invoice.

## Tips

- Every label, card and column heading has a small **(i)** icon. Hover it to read what it means, for example **Balance** or **Received**.
- **Mark Paid** in the list row records the whole balance in one click. Use the window when the customer pays in parts.
- A quote can have only one live invoice. If it was made by mistake, press **Void invoice** (a reason is required) and the quote goes back to Won. An invoice that has money received cannot be voided: reverse the payments first.
- The payment date must be between the invoice date and today.
- A paid invoice shows **Paid**; an invoice whose due date has passed with a balance shows as **Overdue**.
- The amounts on an invoice do not change when prices change later: they are the amounts of the saved quote.

## Who can do this

- **Admin and Manager:** create invoices, record and reverse payments, change the due date, print and void invoices. An Admin can also restore a void invoice.
- **User:** cannot see the Invoices page, the **Create invoice** icon or any payment. A User sees only quotes and customers.

## If something looks different

- **There is no Create invoice icon.** The quote is not Won, it already has an invoice (the icon becomes View invoice), it is void, or you are signed in as a User.
- **The date box in Add payment shows month/day/year.** That small date picker follows the date format of your computer. The rest of the app shows day/month/year.
- **The app says an invoice with money received cannot be voided.** Reverse the payments first, then void it.
- **A payment is refused because of its date.** It must not be before the invoice date or in the future.
