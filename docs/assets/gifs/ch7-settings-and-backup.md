# App Settings, GST, number prefixes and backups

What you will learn: what each App Settings option does, how to change the GST rate, where the number prefixes are set, and how to keep your own backup and export your data.

## Steps

1. **Open Settings.** Click **Configuration** and choose **Settings**. The page is called **App Settings** and only an Admin can open it. The item **Preferences** in the name menu (top right) opens the same page, and it is shown to an Admin only.
2. **Know that it saves by itself.** There is no Save button on this page. Each change is saved a moment after you make it.
3. **Confirm before delete.** The switch under **App behaviour** makes the app ask before master data (brands, products, customers and so on) is deleted. It is on by default; leave it on.
4. **Auto-save interval.** This is how often (in seconds) your unsaved estimate is kept as a draft, so that it can be brought back after a mistake.
5. **Change the GST rate.** Under **Quote defaults**, **GST rate %** is the percentage used when **Add GST** is ticked on a quote or invoice. Type the new percentage, for example 12. 0 is allowed.
6. **Default discount %.** This fills the discount box of every new estimate. Leave it at 0 unless your company always gives a standard discount.
7. **Display and formatting.** **Date format**, **Toast duration** (how long the small messages stay) and the **CSV separator** only change how your own browser shows and exports things. Every setting has a small **(i)**: hover it to read what the setting does.
8. **Check the result.** Open **Estimates** > **New Estimate**, add a template and open **Pricing & Terms**: the tick box now reads **Add GST @ 12%**, and the GST line follows the new rate.
9. **Remember the rule.** A quote that is already saved keeps the GST rate it was saved with. A new rate applies to new quotes only.
10. **Find the number prefixes.** The prefixes of the numbers are not in Settings but in **Configuration** > **Company Profile**: **Invoice Prefix** and **Purchase Order Prefix** under "Documents, limits and tax identity".
11. **See how a number is built.** The **Quote Prefix** (under Quotation Defaults) and a running number make **Q-0001**. The invoice prefix, the financial year and a running number make **INV/2026-27/0001**. Numbers never repeat.
12. **Go to Data and backup.** Back in Settings, scroll down to **Data and backup**.
13. **Know what the server does.** The server copies the database and the stored files every night. That is your safety net; nothing here replaces it.
14. **Download your own copy.** **Download full company backup (JSON)** saves everything of the company you are in (settings, masters, customers, quotes with their lines, invoices with payments, purchase orders, notes, activity and people) in one file. It holds cost prices and customer details: keep it private. **Files manifest (JSON)** lists the logo and the customer documents with their size and checksum, without their content.
15. **Export lists to Excel.** Under **Export lists (CSV)** each button saves one list: customers, quotes (and their lines), invoices (and payments), purchase orders (and lines), masters, the activity log and the people. The files include cost columns.
16. **Load masters from Excel.** Under **Masters CSV** each list (Brands, Products, Prices, BOM templates) has **Template** (an empty sample file), **Export** and **Import CSV**. A file is checked completely first and saved only if it is correct; errors name the row.

## Tips

- Every label on these pages has a small **(i)** icon. Hover it, press it, or Tab to it to read a short tip.
- Change the GST rate only when the law changes. Ask your accountant first.
- The page has no Restore button. A restore from the nightly server copy is done by the developer or the owner, on request.
- Keep downloaded backups and exports in a private place and delete old copies. They contain cost prices.
- Export files open in Excel. Text that looks like a formula starts with an apostrophe so that Excel does not calculate it.
- Backups and exports are of the company you are working in. Switch company and download again for the others.

## Who can do this

- **Admin:** can open App Settings, change the GST rate, download the backup and all exports and import masters.
- **Manager:** cannot open Settings or the Company Profile. A Manager can edit masters on the product pages.
- **User:** cannot open Settings and never sees cost prices; the exports and backups contain them, so they are not available to this role.

## If something looks different

- **Settings is missing in the Configuration menu.** You are not an Admin.
- **My Date format change is not in the other computer.** Date format, toast time and CSV separator belong to the browser you use. Set them on each computer.
- **A red mark appears around a number.** The value is not allowed (for example a GST rate above 100). Type another value.
- **Nothing seems to be downloaded.** Check the downloads of your browser, and allow downloads for this site if the browser asked.
