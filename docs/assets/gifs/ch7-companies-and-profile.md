# Companies and the Company Profile: letterhead, logo, bank details and numbering

What you will learn: how an Admin adds a company, switches between companies, and fills in the Company Profile (name, address, GSTIN, logo, bank details and number prefixes) that prints on every quote and invoice of that company.

## Steps

1. **Open the Companies page.** Click **Configuration** and choose **Companies**. Only an Admin sees this page.
2. **Read the company cards.** Every company is a card with its name and the number of users who can open it. The company you work in now is marked **Current**; the others have a **Switch** button. Each card also has **Rename** and **Archive**.
3. **Press Add Company.** The button is at the top right.
4. **Type the name.** Only the company name is asked. It cannot contain the signs < > or ".
5. **Press Save.** A message says the company was created. A new company starts completely empty: no customers, prices, quotes or profile. Its card appears in the list.
6. **Switch to it.** Press **Switch** on the new card. A message says you switched, and the company name in the top bar changes.
7. **See that the data is kept apart.** Open **Estimates** > **Quotations**: it is empty, although the first company has quotes. Every company has its own quotes, customers, invoices, purchase lists, price matrix, BOM templates and profile.
8. **Open the Company Profile.** Click **Configuration** and choose **Company Profile**. The page shows how much of the profile is complete.
9. **Fill in the identity and contact details.** Type the **Tagline**, the **GSTIN** (15 characters; the app checks the format), the **Full Address**, **Phone** and **Email**. The company name, address and phone are marked with a star: they are needed.
10. **Choose a logo.** Under **Company Logo** click the upload box and choose a PNG, JPG or WebP picture. The logo is saved at once (a message says **Logo saved**) and shows in the preview. Use a small picture (under 1 MB). **Remove Logo** takes it away again.
11. **Choose the logo position.** **Left**, **Center** or **Right** decides where the logo sits in the print header. The **Quotation Header Preview** shows the result.
12. **Type the bank details.** Under **Bank & Payment** fill in the bank name, account number, IFSC code, city and UPI ID. They print at the bottom of quotations and invoices.
13. **Set the numbering.** Under **Quotation Defaults** the **Quote Prefix** (for example Q or MG) starts every quote number, and under **Documents, limits and tax identity** the **Invoice Prefix** and **Purchase Order Prefix** start the invoice and purchase list numbers. A prefix has 1 to 8 letters or digits, and a hyphen only inside. Hover the small **(i)** next to **Quote Prefix** to read the rule: every label on this page has one.
14. **Press Save Profile.** A message says **Company Profile saved**, and the status line under the title says **Saved on the server**. Changes apply to every document you print from then on.
15. **Check the preview.** The **Quotation Header Preview** shows the name, tagline, contact line and logo as the customer will see them.
16. **Switch back.** Click the company name in the top bar. The list shows the companies you may open; choose another one. A message says **Switched to ...** and the data of that company appears.
17. **Check the first company.** Its quotes are still there: nothing is ever mixed between companies.

## Tips

- Every label on this page has a small **(i)** icon. Hover it to read what the field is used for (for example **Quote Prefix** or **Discount limit for users %**).
- An Admin must create a company here first, and then give people access to it on the **Users** page.
- **Archive** hides a company: nobody can open it, but its data and its users' access are kept. **Restore** brings it back. A company is never deleted, and the last active company cannot be archived.
- The quote number never restarts and is never reused. Invoice and purchase numbers include the financial year (April to March), for example INV/2026-27/0001.
- A prefix change affects new numbers only. Documents that already have a number keep it.
- Other defaults in the profile (markup %, payment terms, delivery, validity days, invoice due days, the discount limit for users, and whether GST is ticked by default on new quotes) are used for every new estimate of the company.
- Do not use real bank or tax numbers while you are only practising.

## Who can do this

- **Admin:** the only role that can add, rename, archive and restore companies and change the Company Profile.
- **Manager:** can switch between the companies they were given, but cannot open the Companies page or the Company Profile.
- **User:** can switch only if more than one company was given to them. A User cannot open the Companies page or the Company Profile, and never sees cost prices or markup.

## If something looks different

- **There is no Archive button.** It is the only active company. At least one company must stay active.
- **The company I need is not in the top bar list.** The Admin has not given you access to it. Ask an Admin to tick it on the Users page.
- **The app refuses the GSTIN, the e-mail or a prefix.** A red mark shows the field. Correct it and press Save Profile again.
- **The logo is refused.** Use a PNG, JPG or WebP picture. An SVG or another kind of file, or a very large picture, is not accepted.
- **A message says you switched company in another tab or window.** The page you are looking at belongs to the previous company. Reload the page before you save anything.
