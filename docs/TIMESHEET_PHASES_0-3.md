# Box Estimator: work log, Phases 0 to 3

For: MY SOLAR POWER PVT LTD. Written in plain wording, hours by day. Draft for the owner to check before sending.

## How the hours are counted (please read)
- These are **hands-on working hours**: planning, deciding, reviewing results, checking the app, fixing, and the manual steps. They are **not** machine time.
- Much of the building and testing ran by itself in parallel (several automatic workers at once, tests running for minutes). That machine time was about 35 to 40 hours in total and is **not** counted here.
- The days are reconstructed from the project history. The hours per day are estimates. **The owner should replace them with his own real figures if they differ before this goes to the company.**
- Phase 3 is not finished. Its remaining work (about 6 to 10 hours) is **not** in this total.

## Hours by day

| Date | Phase | What was done | Hours |
|---|---|---|---|
| 8 Oct 2026 | 0 and 1 | Received the Box Estimator prototype and saved it untouched. Split it into separate files and checked that it runs the same. Checked the whole program for problems (about 140 found, written up in a report). Gave the first time estimate. | 3.0 |
| 14 Oct 2026 | 2 | Made the repair plan and the decisions with the owner. Removed old and duplicate code and the sample data. Repaired the money calculations so every screen, print and invoice shows one number. Rebuilt quotes, invoices, payments and the dashboard rules. Started the new look in the style of the company's other software. | 5.5 |
| 15 Oct 2026 | 2 | Finished the new look. Security work (user text can no longer cause harm; the program no longer runs hidden code). Four testers checked the whole program on desktop, tablet and phone and found about 80 points; all were fixed and re-checked. Made the large price tables fast (38 seconds down to a fraction of a second). Prepared the release package. Set up the company's address for the Estimator (DNS) and checked it. Closed Phase 2. | 6.5 |
| 16 Oct 2026 | 3 | Planned the shared database and login. Wrote and tested the database design (7 parts, company separation, role rules, numbering, invoices), the server programs (94 functions), the real login, and moved customers, prices, users, quotes, invoices, purchase orders and the dashboard onto the server. Checked each part and merged it. | 5.5 |
| | | **Total up to now** | **20.5** |

## What the company has received so far (summary)
1. **Phase 0 and 1:** the prototype kept safely, split into files, and a full problem report.
2. **Phase 2:** a repaired and restyled Box Estimator: correct totals (one number everywhere), invoices with proper financial-year numbers, payments, purchase orders, roles (admin, manager, user), hidden cost prices for staff who must not see them, a new look like the company's other software, phone-friendly screens, 26 automatic test groups, and a security clean-up.
3. **Phase 3 (in progress):** the shared database (not yet switched on), the server programs, the real email and password login, and all screens connected to the server. **Not live yet:** nothing has been installed on the company's server.

## Still to do (not counted above)
- Phase 3 finish: switch on the database (owner step), a full test on the real database, exports and backup, final checks by testers. About 6 to 10 hours.
- Phase 4: put it on the company's server (about 3 to 4 hours, with the owner's OK for each step).
- Phase 5: load the company's real price list, product lists and customers, create staff logins, company test, final fixes (about 6 to 10 hours plus the company's own time).
