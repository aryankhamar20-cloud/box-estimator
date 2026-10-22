# Archived: invoicing (removed 2026-10-22)

Owner decision: Box Estimator does NOT create invoices. The company's own system issues invoices. Everything that created, listed, paid or printed
invoices was taken out of the app and kept here so it can be put back if it is ever wanted again.

* Nothing in this folder is loaded, tested or deployed (tools/build-release.js ships a whitelist; `archive/` is not on it).
* The database keeps its invoice tables and functions untouched (db/migrations): the app simply no longer calls them.
* Quote status `invoiced` still exists in the database; the app cannot set it any more.
* Sub-folders: `js/` (front end), `api/` (PHP routes), `tests/`, `tools/` (mock API, demo recorder pieces), `docs/`.
* To restore: copy the files back to their original path (same relative path as inside this folder) and re-add the route / menu entries
  (see git history: the commit "Remove invoicing" lists every touched file).
