# Phase 3 backlog: decisions and items for Wave C (hardening) and later

## CEO decisions on the P3B-Users report (2026-10-16)
1. `last_sign_in_at` / "Invited" state in the users list: NOT now (the SQL has no such column; it would need the service key on a read). The UI already handles its absence.
2. Temporary passwords: the admin generates or types one and tells the person; "force a password change at first sign-in" is a HARDENING item (needs a `must_change_password` flag in `estimator.profiles` + API check + UI): Wave C.
3. Archived companies: admins do NOT open them from the switcher (UI keeps hiding them). The server allows read-only; leave.
4. Reset password and deactivation: deactivation already blocks the next request through RLS. A reset does not end the target's open sessions (PHP cannot list another user's sessions): mitigation in Wave C = server-side session lifetime (12 h absolute, 2 h idle) stored in the PHP session; documented.
5. One role per person across companies (DESIGN section 2): accepted.
6. Company dialog renames only; profile fields live in Settings/My company (P3B-Masters): accepted.

## Backlog (not blocking the first real-database run)
- Server-side session lifetime (absolute + idle) and "sign out everywhere" for a user (admin).
- Must-change-password flag (see 2).
- `last_sign_in_at` via a SECURITY DEFINER function reading auth.users (only if the owner wants it).
- 360 backup extension (docs/PHASE3_BACKUP_NOTE.md) BEFORE real data: needs the owner's OK on the 360 repo/server.
- Settings > Data JSON backup/restore for server mode = S13 (export per entity from the server + restore rehearsal).
- Loader makes ~9 GETs after login: measure; add a single `bootstrap` payload for masters if slow (> 1.5 s on the real server).
- CGST/SGST/IGST + HSN: not in Phase 3 (owner Q8).
