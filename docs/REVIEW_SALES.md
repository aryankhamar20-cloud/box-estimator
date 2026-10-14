# Independent review of the Sales work (2026-10-14) + CEO decisions

Reviewer reproduced findings 1-4, 7, 8, 10. Tests/checker were green. XSS check of the new templates: clean.

## Findings (most severe first)
1. HIGH. Payment ids repeat after a reload (`'p'+uid()`, `_seedUid` ignores nested ids), so "remove payment" deletes the wrong one. Fix: ids unique inside the invoice (max+1 or random suffix); `_seedUid` scans nested ids (payments, BOM items, BOM entries).
2. HIGH. `switchCompany` does not reset `BLD`/autosave/uid; `saveQuote` matches by `_origId` in the NEW company's quotes, so a quote of company B can be overwritten with company A's estimate. Fix: on switchCompany and logout `newQuote(true)`, clear autosave, `_seedUid()`; `saveQuote` refuses an `_origId` opened in another company (store company id in BLD). NOTE: the `saveQuote` part waits for the Money merge (Money restructures saveQuote).
3. MED. `setPurRcvd` has no role guard (role user can change received qty); `printPO` unguarded. Fix: `_needSalesAdmin()` + read-only badge.
4. MED. F14 incomplete: template search (`bomSearch`), Price Matrix filter, Price List filters, build-page template search still call `go()` per keystroke (focus lost). Fix: shared `_osbDefer` + input ids. (Masters files: only the call sites; the helper lives in app.js.)
5. MED. Backup import/export (storage.js, owned by Wave 3 sec-A): import must run `_normaliseSalesData`, import invoices + purchases + `counters`, remap colliding ids; export must include counters.
6. MED. A quote with a live invoice can be edited; invoice amount/print diverge. Decision below.
7. LOW. `editQ`/`restoreDraft` confirm-discard must call `autoSaveClear()`.
8. LOW. Single-letter shortcuts fire while global search/palette is open or before login.
9. LOW. `_osbDefer` can navigate away after a menu click; cancel the timer in `go()`; clear `_osbKeep`.
10. LOW. Invoice and payment screens must show 2 decimals (paise), not whole rupees.
11. LOW. `genPur` stores `qid` as string; store `q.id` as is.
12. LOW. Quote counters per prefix; a mistyped manual number must not raise the counter permanently; Q012 vs Q-0012 clash; renaming a quote number updates `qno` on its invoice/purchase list.
13. LOW. Voiding a won quote also voids its purchase list even if goods were received.
14. LOW. `gSearch` quote result subtitle uses `q.final||q.sell`; use `invoiceAmountFor`.
Test gaps: saveQuote clashes, counters on save/hard delete, voidQuote/voidInvoice rules, role matrix, id uniqueness, normalise after import, 2-decimal display, invoiceStatus with amount 0.

## CEO decisions (owner asked me to decide)
- Un-void: YES. Admin can "Restore" a voided quote (back to its previous status) and its voided invoice if no other live invoice exists; the number is kept. Add an activity-log entry.
- Credit note / refund flow for paid invoices: OUT of Phase 2 (list for later).
- A quote with a LIVE (non-void) invoice is LOCKED for editing: show "Invoice INV/... exists: void it first" (only possible if unpaid). Clone remains available.
- Legacy invoices without a due date get NO due date (never shown overdue because of migration).
- Voiding a purchase list with received items: BLOCKED (message with the received count).
- Role "user": sees Quotes (own drafts editable), Dashboard (no cost), Customers, Price List without costs; Purchase and Invoices menus/pages are HIDDEN and blocked in `go()`.
- Removing a recorded payment: replaced by a REVERSAL (a negative payment with a required note, admin/manager only); no deletion.
