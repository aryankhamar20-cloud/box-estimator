# Box Estimator — Acceptance Test (UAT)

**Who:** the owner and the MY SOLAR people who will use the system. **When:** after the automated checks are green and the system is on the live address, before real data is loaded and before go-live.
**Time:** about 90–120 minutes in one sitting (Parts 1–6 about 60 minutes; Parts 7–12 about 45 minutes).
**Where:** `https://estimator.mysolarhome.net` (or the test address the owner gives you) on a computer, and one run on a phone.

You type, click and judge. Tick each box. Anything that does not match the **Expected** column is written in **Notes** and becomes a finding that is fixed before sign-off. Do not argue with the screen: write down what you saw.

> **Every name you create in this test starts with `TEST`** (for example `TEST Brand A`, `TEST Customer 1`), so the clean-up can remove it afterwards. Do not use real customers or real prices here.
>
> **Amounts in this script** are in rupees. A figure written `4,998.48` must appear exactly like that (two decimals, Indian grouping is fine). If your screen shows a different rounding, write it in Notes — we will decide together whether the rule or the script is wrong.

---

## Part 0 — Before you start (the developer does this)

- [ ] The live address opens with a padlock, no certificate warning.
- [ ] The system is **empty**: no brands, products, customers, estimates (no sample data).
- [ ] Three test logins exist: **TEST admin**, **TEST manager**, **TEST user** (the developer gives you the e-mails; passwords are handed over in person or by phone, never by chat).
- [ ] A backup was taken just now (so the test data can be removed by restoring it).
- [ ] This sheet is open next to the browser.

---

## Part 1 — Logging in, one login per role (≈ 10 min)

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 1.1 | Open the address, sign in as **TEST admin** | You land on the Dashboard; your name shows top right; the menu has Dashboard, Estimates, Sales, Purchase, Products, Configuration | ☐ | |
| 1.2 | Open the **Configuration** menu | Company Profile, Companies, Users and Settings are all there | ☐ | |
| 1.3 | Click your name → **Sign out** | Back at the sign-in screen | ☐ | |
| 1.4 | Sign in with a **wrong password** | Plain message, no details about which part was wrong; you are not signed in | ☐ | |
| 1.5 | Sign in as **TEST manager** | Same menus as the admin, **except** user management (cannot create or change logins) | ☐ | |
| 1.6 | As manager open an estimate screen later (Part 5) and look for **cost price** and **margin** | Visible to the manager | ☐ | |
| 1.7 | Sign out, sign in as **TEST user** | The menu is shorter; **Users**, **Companies** and **Settings** are not offered | ☐ | |
| 1.8 | As user, type the address of a hidden screen by hand (for example add `#users` to the address) | You are **not** let in (message or Dashboard); nothing changes | ☐ | |
| 1.9 | As user, look for **cost price** and **margin** anywhere (new estimate, price matrix, print preview) | **Nowhere**: not on screen, not in print | ☐ | |
| 1.10 | Sign out. Open the address on a second computer/phone and sign in as the same user while the first is signed in | Both work; nothing is lost on either | ☐ | |
| 1.11 | Click your name → **Password**: change the TEST user's password, sign out, sign in with the new one | Works; old password no longer works | ☐ | |

## Part 2 — Company profile (≈ 8 min)

Sign in as **TEST admin**. Configuration → **Company Profile**.

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 2.1 | Enter company name `TEST MY SOLAR`, address, phone, e-mail, **GSTIN** (15 characters, any valid-looking test value), bank name / account / IFSC, quote terms | Saved message; reload the page → all still there | ☐ | |
| 2.2 | Upload a **logo** (a small PNG/JPG) | Logo shows in the profile; reload → still there | ☐ | |
| 2.3 | Upload a logo that is far too big (more than 10 MB) | Refused with a plain message, nothing broken | ☐ | |
| 2.4 | Configuration → **Settings**: GST **18 %** (default), quote prefix `Q-`, invoice prefix `INV/` | Saved | ☐ | |
| 2.5 | Enter a GSTIN with a wrong length | Refused or warned in plain words | ☐ | |
| 2.6 | Open an estimate print preview later (Part 5): company name, logo, GSTIN and bank details appear in the header/footer | Yes | ☐ | |

## Part 3 — Masters: brands, products, prices, BOM templates (≈ 20 min)

Products → **Brands, Products & BOMs**. Create exactly these (the numbers are used in Part 5):

| Brand | Product | Unit | Price (cost, ₹) |
|---|---|---|---|
| `TEST Brand A` | `TEST Enclosure box` | Nos | **1,000** |
| `TEST Brand A` | `TEST MCB 32A` | Nos | **400** |
| `TEST Brand A` | `TEST Cable 4 sq mm` | **metre** | **30** |

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 3.1 | Add the brand `TEST Brand A` | Saved, appears in the list once | ☐ | |
| 3.2 | Add the three products with their **units** (Nos, Nos, metre) | Saved; unit shown next to each product | ☐ | |
| 3.3 | Products → **Price Matrix**: enter the three prices for `TEST Brand A` | Saved; reload → prices still there | ☐ | |
| 3.4 | Try a **negative** price (−5) | Refused | ☐ | |
| 3.5 | Try a **blank** price on a product and use it later (Part 5) | The estimate warns that a price is zero/missing | ☐ | |
| 3.6 | Create BOM template **`TEST ACDB 5 kW`**: Enclosure ×1, MCB ×2, Cable ×10 (metre) | Saved; item rates are the matrix prices (1,000 / 400 / 30) | ☐ | |
| 3.7 | Create BOM template **`TEST DCDB 5 kW`**: Enclosure ×1, Cable ×6 (metre) | Saved | ☐ | |
| 3.8 | Open `TEST ACDB 5 kW` again | Cost of the BOM shows **2,100** (1,000 + 800 + 300) | ☐ | |
| 3.9 | Try to **delete** the brand `TEST Brand A` while products/BOMs use it | **Refused** with a message saying what uses it | ☐ | |
| 3.10 | Try to delete the product `TEST MCB 32A` while a BOM uses it | **Refused** | ☐ | |
| 3.11 | Add a second brand `TEST Brand B` with **no** price for any product; build a BOM line with it | The line shows price 0 / missing and a warning (never silently ₹0 in a quote) | ☐ | |
| 3.12 | Standard Price List screen | Lists products with their prices; opens without error | ☐ | |

## Part 4 — Customers (≈ 7 min)

Sales → **Customers**.

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 4.1 | Add `TEST Customer 1`: contact person, phone, e-mail, address, GSTIN | Saved, appears once | ☐ | |
| 4.2 | Add `TEST Customer 2` with only a name and phone | Saved (other fields optional) | ☐ | |
| 4.3 | Edit `TEST Customer 1`: change the phone | Updated, **still one** row | ☐ | |
| 4.4 | Attach a small document (PDF or image) to `TEST Customer 1` | Appears under the customer; opens; survives a reload | ☐ | |
| 4.5 | Add a customer named `=1+1` | Saved as plain text. When you export it later (Part 11) Excel shows `=1+1` as text and does **not** calculate | ☐ | |
| 4.6 | Add a customer named `<b>Bold</b>` | Shown exactly like that, not as bold text | ☐ | |
| 4.7 | Search for `Customer 2` in the customer list | Only that customer is shown | ☐ | |

## Part 5 — A full estimate with two BOMs (≈ 20 min)

Estimates → **New Estimate**. Customer `TEST Customer 1`. This part has a **hand calculation** — do it on paper first, then compare.

**Hand calculation (markup is on cost: selling price = cost × (1 + markup %)):**

| Line | Working | Amount ₹ |
|---|---|---|
| BOM 1 cost (`TEST ACDB 5 kW`) | 1,000 + 2 × 400 + 10 × 30 | 2,100.00 |
| BOM 2 cost (`TEST DCDB 5 kW`) | 1,000 + 6 × 30 | 1,180.00 |
| Markup **20 %** on cost → BOM 1 | 2,100 × 1.20 | 2,520.00 |
| Markup **20 %** on cost → BOM 2 | 1,180 × 1.20 | 1,416.00 |
| **Subtotal** | 2,520 + 1,416 | **3,936.00** |
| Freight | | 500.00 |
| Discount | | −200.00 |
| Taxable amount | 3,936 + 500 − 200 | 4,236.00 |
| GST 18 % (once, on the taxable amount) | 4,236 × 0.18 | 762.48 |
| **Grand total** | 4,236 + 762.48 | **4,998.48** |

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 5.1 | Start a new estimate, pick `TEST Customer 1` | Customer details fill in | ☐ | |
| 5.2 | Add BOM 1 from template `TEST ACDB 5 kW`, quantity 1 | Items and rates load (1,000 / 400 / 30) | ☐ | |
| 5.3 | Add BOM 2 from template `TEST DCDB 5 kW`, quantity 1 | Loaded | ☐ | |
| 5.4 | Set **Markup % = 20** | The word on screen is **Markup**, not "Margin". Selling prices 2,520.00 and 1,416.00 | ☐ | |
| 5.5 | Freight **500**, Discount **200** (and GST on, if the screen has a GST switch) | Subtotal 3,936.00 · taxable 4,236.00 · GST 762.48 · **Total 4,998.48** | ☐ | |
| 5.6 | Change a rate on one line, then use "reset to price list" | The rate returns to the matrix price | ☐ | |
| 5.7 | Type a **negative** quantity | Refused | ☐ | |
| 5.8 | Type quantity **2.5** metres on the cable line, then put it back to 10 | Accepted for metres; totals follow; back to the figures above | ☐ | |
| 5.9 | **Save** the estimate | Number `Q-0001` appears; message "Saved" | ☐ | |
| 5.10 | Go to Estimates → **Quotations**, find `Q-0001`, **reopen** it | Same BOMs, same markup, freight, discount; Total **4,998.48** | ☐ | |
| 5.11 | **Change a price** in the Price Matrix (Cable 30 → 40), then reopen `Q-0001` | `Q-0001` still shows **4,998.48** — the rates were frozen when it was saved. (Put the price back to 30 afterwards.) | ☐ | |
| 5.12 | **Print** `Q-0001` (customer copy) | Shows company header, customer, both BOMs, subtotal, freight, discount, GST, **Total 4,998.48**. The numbers add up on paper. **No cost price, no markup, no margin** anywhere | ☐ | |
| 5.13 | Print again with only BOM 1 selected | Only BOM 1 prints; its total is correct for that selection | ☐ | |
| 5.14 | Save as PDF (browser print dialog) and open it on the phone | Readable, nothing cut off | ☐ | |
| 5.15 | As **TEST user**: open `Q-0001`, look at prices and print | Selling prices and total visible; **cost and markup invisible** | ☐ | |
| 5.16 | As **admin**: in the Quotations list press **Clone** on `Q-0001`, set BOM 1 quantity **2**, save | New number `Q-0002`. Hand check: 2 × 2,520 + 1,416 = 6,456 + 500 − 200 = 6,756 × 1.18 = **7,972.08** | ☐ | |
| 5.17 | Start an estimate and close the browser before saving; reopen | A prompt offers to restore the unsaved draft | ☐ | |

## Part 6 — Invoice, payments, purchase order, voiding (≈ 20 min)

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 6.1 | Open `Q-0001` → create **Invoice** | Number in the form **`INV/2026-27/0001`** (financial year April–March, four digits). Amount equals the estimate: **4,998.48** | ☐ | |
| 6.2 | Invoice print | Same figures as `Q-0001`; numbers add up; GSTIN and bank details shown | ☐ | |
| 6.3 | Record a **partial payment of 2,000** (today, any mode) | Status **Partly paid**; paid 2,000.00; balance **2,998.48** | ☐ | |
| 6.4 | Try to record a payment of **3,000** (more than the balance) | Refused: it would be more than the balance | ☐ | |
| 6.5 | Record the remaining **2,998.48** | Status **Paid**; balance 0.00 | ☐ | |
| 6.6 | Open the Invoices list | One row, **Paid**, amount 4,998.48; filter by Paid / Unpaid works | ☐ | |
| 6.7 | Try to **remove/void `Q-0001`** (it has a paid invoice) | **Refused** with a plain message | ☐ | |
| 6.8 | Open `Q-0002` → **Purchase order** | Purchase list for 2 × BOM 1 + 1 × BOM 2: Enclosure **3 Nos**, MCB **4 Nos**, Cable **26 metre**; cost total **5,380.00** (3 × 1,000 + 4 × 400 + 26 × 30 = 3,000 + 1,600 + 780) | ☐ | |
| 6.9 | Print the purchase order | Quantities as above, brand names, no selling price or markup | ☐ | |
| 6.10 | **Void** `Q-0002` (no invoice on it) | Status **Void**; it stays in the list, greyed; it is **not** deleted | ☐ | |
| 6.11 | Create a new estimate and an invoice from it | Invoice number is **`INV/2026-27/0002`** (next number, never a repeated one) | ☐ | |
| 6.12 | **Void** invoice 0002 (unpaid) | Marked Void, still listed. Create another invoice: it is **0003**, not 0002 again | ☐ | |
| 6.13 | Look for a "Delete" button on quotes, invoices and purchase orders | There is only **Void**; nothing can be hard-deleted | ☐ | |
| 6.14 | Ask the developer to show the audit log | Each save/void/payment shows who did it and when | ☐ | |

## Part 7 — Dashboard figures (≈ 5 min)

After Part 6 your data is: `Q-0001` invoiced and fully paid (4,998.48), `Q-0002` void, one more estimate/invoice you created in 6.11–6.12.

| Figure | Your hand calculation | Dashboard shows | ✓ |
|---|---|---|---|
| Invoiced value (non-void invoices) | add the invoices' totals | | ☐ |
| Received (payments) | 4,998.48 (+ anything you paid on the others) | | ☐ |
| Outstanding | invoiced − received | | ☐ |
| Open estimates (not invoiced, not void) | count and total | | ☐ |
| Void documents | not counted in any total | | ☐ |

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 7.1 | Compare each figure above | The Dashboard equals your hand calculation. If a card uses a different definition, write it in Notes so we can name it clearly on the screen | ☐ | |
| 7.2 | Click a Dashboard figure/list item | Opens the right estimate or invoice | ☐ | |
| 7.3 | Change the date range (if offered) | Figures change sensibly; no "NaN" or "undefined" anywhere | ☐ | |

## Part 8 — Search (≈ 3 min)

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 8.1 | Press **Ctrl+K** (or the magnifier icon), type `Customer 1` | Lists the customer and their estimates | ☐ | |
| 8.2 | Type `Q-0001`, press Enter | Opens that estimate | ☐ | |
| 8.3 | Type `INV/2026` | Lists the invoices | ☐ | |
| 8.4 | Type `<script>alert(1)</script>` | Nothing runs; no pop-up; text shown as typed or "no results" | ☐ | |
| 8.5 | In the Quotations list use the search box and the paging | Finds the right rows; next/previous page work | ☐ | |

## Part 9 — Price list export (≈ 5 min)

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 9.1 | Products → **Standard Price List** → export / print | A file or print with product, brand, unit, price | ☐ | |
| 9.2 | Open the CSV in Excel | Opens correctly; ₹ and text not garbled; the customer named `=1+1` (if exported) shows as text | ☐ | |
| 9.3 | As **TEST user** open the price list | Only **selling** prices; no cost | ☐ | |

## Part 10 — Several people at once (≈ 5 min)

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 10.1 | Two computers, two different logins: each creates a new estimate and saves at the same moment | Two different numbers (`Q-0003`, `Q-0004`); nothing lost, no duplicate number | ☐ | |
| 10.2 | Both open the **same** estimate; one saves a change; the other then tries to save | The second person is told **"someone else changed this"** and can reload; nothing is silently overwritten | ☐ | |
| 10.3 | Turn Wi-Fi off, press Save | A clear "not saved" message (not a silent failure); Wi-Fi on → retry works | ☐ | |

## Part 11 — Backup and restore (≈ 8 min)

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 11.1 | Dashboard → **Backup** button (download) | A file downloads; its name has the date | ☐ | |
| 11.2 | Create `TEST Customer 99`, then press **Restore** and choose the backup you just downloaded | After restore `TEST Customer 99` is **gone** (restore = back to the state of the backup; if the screen says it only *merges*, write that in Notes — the rule is settled before sign-off); all other test data is back as at the backup (brands, products, prices, BOMs, customers, estimates, invoices, payments, purchase orders) | ☐ | |
| 11.3 | Restore a file that is **not** a backup (for example a photo) | Refused with a plain message; nothing changed | ☐ | |
| 11.4 | Only an admin sees Backup / Restore | Manager and user do not | ☐ | |

## Part 12 — Phone width and dark mode (≈ 10 min)

Use a real phone (or make the browser window about 375 px wide).

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 12.1 | Sign in on the phone, open the menu (☰) | All menus reachable | ☐ | |
| 12.2 | Open the estimate list and a saved estimate | No sideways scrolling of the whole page; wide tables scroll inside themselves; nothing cut off | ☐ | |
| 12.3 | Tap into a number box (for example freight) | The page does **not** zoom in by itself | ☐ | |
| 12.4 | Create a small estimate on the phone and save it | Works as on the computer | ☐ | |
| 12.5 | Print preview/PDF on the phone | Readable | ☐ | |
| 12.6 | Switch to **dark mode** (moon icon) and visit Dashboard, Estimates, Customers, Price Matrix, Invoices | All text readable, no white boxes with white text, status badges readable | ☐ | |
| 12.7 | Reload in dark mode | Stays dark (your choice is remembered) | ☐ | |
| 12.8 | Switch back to light | Normal | ☐ | |

---

## Sign-off

| | |
|---|---|
| All boxes ticked, or each exception written in Notes and accepted | ☐ |
| The hand-calculated figures (Parts 3, 5, 6, 7) match the screens | ☐ |
| Cost price and margin are invisible to the `user` login in every screen and print | ☐ |
| Nothing could be deleted for good (Void only) | ☐ |
| I accept Box Estimator as built, subject to the exceptions in Notes | ☐ |
| Name / role / date | |

After sign-off: the developer removes the TEST data (restore of the empty backup, or the clean-up script, dry run first), the owner loads the real brands, products, prices, BOM templates and customers (Phase 5), creates the real logins, and the go-live checklist (`GO_LIVE_CHECKLIST.md`) is followed.
