# Box Estimator: acceptance test (UAT)

**Who:** the owner and the people who will use the system. **Time:** about 90 minutes. **Where:** `https://estimator.mysolarhome.net` on a computer, and one run on a phone.

Tick each box. Anything that does not match **Expected** goes in **Notes**. Write down what you saw.

> **Use the DEMO company, never a real one.** Records cannot be deleted and there is no restore button, so test data stays. Start every name with `TEST` and use no real customers or prices.
>
> Amounts are in rupees.

## Part 0. Before you start (developer and administrator)

- [ ] The address opens with a padlock and no certificate warning.
- [ ] The release id in `/version.json` is written here: __________ (parts marked **(next release)** need a release newer than commit `3c600fb`).
- [ ] Three test people exist, set up as in [RUNBOOK.md](RUNBOOK.md) section 7: **TEST admin**, **TEST manager**, **TEST user**, with Hub access and Estimator profiles for the DEMO company.
- [ ] Understood: the nightly backup does not include Box Estimator.

## Part 1. Sign-in and roles

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 1.1 | Open the address signed out | App name and one button, **Sign in with MySolar Hub**; no e-mail or password fields | ☐ | |
| 1.2 | Sign in as TEST admin through the Hub | Home screen with cards, including Users, Companies, Company Profile, Settings, Activity Log | ☐ | |
| 1.3 | Click your name | Only: Demo & instructions, Shortcuts, Show info icons, Command palette, Change password, Sign out | ☐ | |
| 1.4 | **Sign out** | Signed out; back at the sign-in screen (or the Hub's sign-out page) | ☐ | |
| 1.5 | Sign in as TEST manager | No Users, Companies, Company Profile or Settings. Cost and markup visible | ☐ | |
| 1.6 | Sign in as TEST user | Also no Purchase, Price Matrix, Products & BOMs or Price List. No cost or markup anywhere | ☐ | |
| 1.7 | A Hub person with no Estimator profile tries to sign in | Refused with a plain message | ☐ | |
| 1.8 | Deactivate TEST user in Estimator, try to sign in as them, then reactivate | Refused while deactivated | ☐ | |

## Part 2. Company profile and settings (TEST admin, DEMO company)

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 2.1 | Company Profile: name `TEST MY SOLAR`, address, phone, e-mail, test GSTIN and bank details, terms; save and reload | All still there | ☐ | |
| 2.2 | Upload a small logo; then a file over 5 MB | Small one kept; large one refused plainly | ☐ | |
| 2.3 | Settings: **GST rate** 18 | Saved | ☐ | |
| 2.4 | Company Profile: tick **GST is ticked by default on new quotes**; set **Discount limit for users %** to 5; save | Saved | ☐ | |
| 2.5 | **(next release)** Start a new estimate | GST is already ticked. Untick the setting and start another: not ticked. Tick the setting again | ☐ | |

## Part 3. Brands, products, prices, templates

| Brand | Product | Unit | Cost ₹ |
|---|---|---|---|
| `TEST Brand A` | `TEST Enclosure box` | Nos | 1,000 |
| `TEST Brand A` | `TEST MCB 32A` | Nos | 400 |
| `TEST Brand A` | `TEST Cable 4 sq mm` | metre | 30 |

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 3.1 | Products & BOMs: add the brand and three products; Price Matrix: enter the three prices; reload | Saved, once each, with units | ☐ | |
| 3.2 | Try a price of −5 | Refused | ☐ | |
| 3.3 | Template `TEST ACDB 5 kW`: Enclosure ×1, MCB ×2, Cable ×10 | Cost **2,100** | ☐ | |
| 3.4 | Template `TEST DCDB 5 kW`: Enclosure ×1, Cable ×6 | Saved; cost 1,180 | ☐ | |
| 3.5 | Try to delete `TEST Brand A` and `TEST MCB 32A` | Refused, saying what uses them | ☐ | |
| 3.6 | Use a brand with no price on a line | Price 0 with a warning | ☐ | |

## Part 4. Customers

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 4.1 | Add `TEST Customer 1` with all details; `TEST Customer 2` with name and phone | Saved once each | ☐ | |
| 4.2 | Change Customer 1's phone | Still one row | ☐ | |
| 4.3 | Attach a small PDF or image to Customer 1; reload; open it | Still there and opens | ☐ | |
| 4.4 | Add a customer named `<b>Bold</b>` | Refused plainly, or shown exactly as typed; never bold | ☐ | |

## Part 5. A quotation with two boxes (TEST admin)

Work it out on paper first. Selling price = cost × (1 + markup %).

| Line | Working | ₹ |
|---|---|---|
| Box 1 | 2,100 × 1.20 | 2,520.00 |
| Box 2 | 1,180 × 1.20 | 1,416.00 |
| Subtotal | | 3,936.00 |
| Freight | | +500.00 |
| Discount (**₹ amount**) | | −200.00 |
| Taxable | | 4,236.00 |
| GST 18% | 4,236 × 0.18 | 762.48 |
| Round off | | −0.48 |
| **NET PAYABLE** | | **4,998.00** |

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 5.1 | New Estimate, `TEST Customer 1`, both templates, quantity 1 each, markup 20% | Rates 1,000 / 400 / 30; selling 2,520 and 1,416 | ☐ | |
| 5.2 | GST ticked, freight 500, discount switched to **₹ amount** 200 | Figures as the table | ☐ | |
| 5.3 | Switch discount to percent and type 200 **(next release)** | Message; never a 100% discount. Set it back to ₹ 200 | ☐ | |
| 5.4 | Type a negative quantity | Not accepted | ☐ | |
| 5.5 | Fill Project / Site; **Save Quote**. Number: ______ (call it quote A) | Saved with the next number | ☐ | |
| 5.6 | Reopen quote A from **Quotes** | Same boxes and totals | ☐ | |
| 5.7 | Change the cable price to 40, reopen quote A, then set the price back to 30 | Quote A still 4,998.00 | ☐ | |
| 5.8 | Print, **Summary Only**, Save as PDF; open on the phone | Company details, customer, both boxes, totals add up, **no cost or markup** | ☐ | |
| 5.9 | **Clone** quote A, box 1 quantity 2, save (quote B) | New number. 6,456 + 500 − 200 = 6,756; GST 1,216.08; 7,972.08; **NET PAYABLE 7,972** | ☐ | |
| 5.10 | Start an estimate, close the browser, reopen | Unsaved draft offered; **Restore draft** works | ☐ | |
| 5.11 | As TEST user: new estimate, discount 10% (limit is 5) **(next release)** | Brought to 5% with a message | ☐ | |
| 5.12 | As TEST user: open and print quote A | Selling prices only; cannot edit another person's quote | ☐ | |

## Part 6. Status, purchase list, void

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 6.1 | As admin set quote A to **Sent**, then **Won** | Status changes and stays after reload | ☐ | |
| 6.2 | Quote B: **Purchase list** (confirm, as it is a draft) | Enclosure 3 Nos, MCB 4 Nos, Cable 26 metre; cost 5,380 | ☐ | |
| 6.3 | **Void quote** B with a reason | Marked void and hidden unless **Show void** is on; not deleted | ☐ | |
| 6.4 | **(next release)** Print quote B; look for Share | Large **VOID** mark on the print; cannot be shared | ☐ | |
| 6.5 | Save a new quote | A new number; B's number is not reused | ☐ | |
| 6.6 | Home screen, **Activity Log** | Saves and voids show who and when | ☐ | |

## Part 7. Dashboard and search

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 7.1 | Compare Dashboard counts and values by status with the Quotes list | They agree; void quotes are not counted in totals | ☐ | |
| 7.2 | **Ctrl+K**, type a customer name, then a quote number | Finds and opens them | ☐ | |
| 7.3 | Search for `<script>alert(1)</script>` | Nothing runs | ☐ | |

## Part 8. Exports and company backup (TEST admin)

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 8.1 | Settings: **Export CSV** for Quotes; open in Excel | Opens; text readable | ☐ | |
| 8.2 | **Download full company backup (JSON)** | A file with the company and date in its name, not empty. (There is no restore button) | ☐ | |
| 8.3 | **(next release)** Create a customer price list with **Markup % on cost** 20 | Prices are cost plus 20%, never bare cost | ☐ | |

## Part 9. Several people at once

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 9.1 | Two computers save new quotes at the same moment | Two different numbers | ☐ | |
| 9.2 | Both open the same quote; one saves, then the other | The second is told someone else changed it | ☐ | |
| 9.3 | Wi-Fi off, press Save; Wi-Fi on, retry | Clear "not saved" message, then it works | ☐ | |

## Part 10. Phone (about 390 px wide)

| # | Do this | Expected | ✓ | Notes |
|---|---|---|---|---|
| 10.1 | Sign in with the Hub; open the home screen | Everything reachable | ☐ | |
| 10.2 | Open Quotes and a row's actions | All actions visible | ☐ | |
| 10.3 | Tap into a number box | Page does not zoom by itself | ☐ | |
| 10.4 | Create, save and print a small quote | Works; amounts readable (note any cut off) | ☐ | |

## Sign-off

| | |
|---|---|
| All boxes ticked, or each exception written in Notes and accepted | ☐ |
| Figures in Parts 3, 5 and 6 match | ☐ |
| Cost and markup invisible to the user role | ☐ |
| Backup warning in [RUNBOOK.md](RUNBOOK.md) section 2 read and accepted | ☐ |
| I accept Box Estimator, subject to the exceptions in Notes | ☐ |
| Name / role / date | |

Afterwards: deactivate the three test people (Estimator and Hub). Test records stay in the DEMO company.
