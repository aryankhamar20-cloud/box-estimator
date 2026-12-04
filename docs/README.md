# Box Estimator: documentation (start here)

Live address: **https://estimator.mysolarhome.net**. Last updated 2026-12-04.

## Read these warnings first

| Warning | What it means today |
|---|---|
| **The nightly backup does not include Box Estimator** | Quotes, customers, prices and uploaded files are not in the nightly copy, and a restore has never been rehearsed. See [RUNBOOK.md](RUNBOOK.md#2-backup-status). |
| **The server still accepts passwords** (mode `both`) | `?legacy=1` opens the old e-mail and password form to every active Estimator person. Removing somebody's Hub access alone may not lock them out. See [RUNBOOK.md](RUNBOOK.md#7-people-add-change-remove-recover). |
| **Some text inside the app and the in-app manual is out of date** | In particular, the statement that the server backs up the database and files every night is not true for Box Estimator. The manual and demo pictures show the old sign-in and look. |
| **Certificate** | Expires 2027-01-14. Renewal is due after 2026-12-15; check that it happened. |

## Which document to open

| You are | Open |
|---|---|
| Staff making quotes | [STAFF_GUIDE.md](STAFF_GUIDE.md) |
| Owner or administrator (people, backup, problems) | [RUNBOOK.md](RUNBOOK.md) |
| Accepting the system | [UAT_SCRIPT.md](UAT_SCRIPT.md) |
| Taking over the project | [HANDOVER_2026-12-03.md](HANDOVER_2026-12-03.md), then [RUNBOOK.md](RUNBOOK.md) and `../TRACKER.md` (release history) |

## Developer reference

| Topic | File |
|---|---|
| API routes | [API_NOTES.md](API_NOTES.md) |
| Security headers | [CSP_AND_HEADERS.md](CSP_AND_HEADERS.md), [SECURITY_CHECKLIST.md](SECURITY_CHECKLIST.md) |
| Backup design (proposal, not applied) | [PHASE3_BACKUP_RESTORE.md](PHASE3_BACKUP_RESTORE.md), `../tools/restore-rehearsal.md` |
| First installation (historical) | [DEPLOY_PLAN.md](DEPLOY_PLAN.md), [GO_LIVE_CHECKLIST.md](GO_LIVE_CHECKLIST.md) |
| UI brief | [UI_REDESIGN_APPLE.md](UI_REDESIGN_APPLE.md) |

All other files in this folder (plans, reviews, QA reports, session notes, timesheets) are history. Where they disagree with the files above, the files above are right.

No passwords or keys are written in any document.
