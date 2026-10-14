# Box Estimator — handover (outline)

**DRAFT outline.** Filled in with the final facts at Phase 5. Written for the client's owner and for whoever supports the system after the developer. Plain words; no secrets in this file (secrets are never written in documents).

## 1. What the client receives

| Item | Detail |
|---|---|
| The system | Box Estimator at **https://estimator.mysolarhome.net** on the company's own server |
| Logins | One per person: `admin` (everything), `manager` (all estimates, cost and margin visible, no user management), `user` (makes estimates; cost and margin hidden). Created by the administrator in Configuration → Users. |
| How passwords are given | Temporary password handed over in person or by phone, never by chat/e-mail. Each person changes it at first sign-in (name → Password). The administrator can set a new temporary one if somebody forgets. |
| Documents | `STAFF_GUIDE.md` (2 pages for staff), `UAT_SCRIPT.md` (the signed acceptance sheet), `GO_LIVE_CHECKLIST.md`, `DEPLOY_PLAN.md`, this file. PDFs on request. |
| Source code | Private repository; ownership transferred to a company-owned account at go-live if agreed. |
| Data | Brands, products, prices, BOM templates, customers, estimates, invoices, payments, purchase orders — all in the company's Supabase project, with an audit trail. Nothing is deleted for good: documents are voided. |

## 2. Where things live (no secrets)

| What | Where |
|---|---|
| Website files | server 161.97.144.95, `/www/wwwroot/estimator.mysolarhome.net` |
| nginx site | `/www/server/panel/vhost/nginx/estimator.mysolarhome.net.conf` |
| Certificate | Let's Encrypt, renewed automatically by acme.sh |
| Config file with the database keys | `/www/estimator/estimator-config.php` — outside the website folder; only the owner and the developer touch it |
| Database | Supabase project (the same project as MySolar 360, separate tables, access limited by company and role) |
| Logs | `/www/wwwlogs/estimator.mysolarhome.net.error.log` |
| Release backups | `/root/estimator-site-backup-*.tar.gz` (newest 10) |

The company's other apps on the same server — `wap.mysolarhome.net`, `server.mysolarhome.net`, `sales.mysolarhome.net` — are separate and are never touched by Estimator updates.

## 3. Day-to-day (administrator)

* New staff: Configuration → Users → new login → role → give the temporary password in person.
* Someone leaves: **Deactivate** the login (never delete: history stays); their old estimates stay.
* New brand/product/price/BOM: Products menu. Price changes affect **new** estimates only; saved estimates keep the prices of the day they were saved.
* Company details, logo, GST rate: Configuration.
* A wrongly made estimate: **Void** it (only a manager or administrator); a quote with a paid invoice cannot be voided.

## 4. Backups and restore

* **Database:** nightly backup of the Supabase database (method decided in Phase 3: GitHub Actions dump as for MySolar 360, or Supabase's own backups), kept 90 days. **Once a month** someone looks at the backup list and confirms recent runs are green — a silent failure is how companies lose data.
* **In-app:** Backup / Restore (administrator only) downloads or loads a complete copy of the company's data. Use it before big changes and after the first week of real use.
* **Restore for real:** a backup goes into a **new, empty** project, never over the live one; the developer rehearses a restore once before go-live and every few months after. Steps are written in the Phase 3 operations notes.
* **Website files:** every update first saves the old files on the server; the developer can undo an update in under a minute (`deploy_estimator.sh --rollback`).

## 5. How updates are shipped

1. Change is made on the developer's PC in a separate branch; checks and tests run.
2. The owner approves.
3. Database changes (if any) are run **first** in the Supabase SQL editor, after a backup.
4. `tools/deploy_estimator.sh` builds a clean release (no test data, no test code), backs up the live files, uploads, checks the live site and undoes itself if the check fails.
5. The release id (shown in `/version.json`) and the date are written in `TRACKER.md`.
6. Staff see the new version the next time they open or reload the page; nobody has to install anything.

## 6. Who to call

| Problem | Who |
|---|---|
| Forgot password / new login / role change | The company's administrator |
| Wrong price or product data | Manager |
| Screen error, not saving, wrong figure, site down | The owner / developer (send the exact message and a screenshot, no passwords) |
| Server down for all apps | The owner; Contabo support if the server itself is unreachable |

Contacts (names and numbers) — *to be filled in at handover.*

## 7. Open items to settle before sign-off (fill in)

* Final sub-domain name.
* Whether GST needs CGST/SGST/IGST and HSN codes on invoices (today: one GST rate, applied once).
* Who is the administrator, who are managers, who are users.
* Backup method and who checks it monthly.
* Whether this PC's SSH key stays on the server after go-live.
* Repository ownership transfer.

## 8. Sign-off

| | |
|---|---|
| Documents received | ☐ |
| Logins created and first sign-in done by each person | ☐ |
| Backup restore shown | ☐ |
| Acceptance sheet signed | ☐ |
| Name / role / date | |
