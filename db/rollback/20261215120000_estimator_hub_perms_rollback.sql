-- ROLLBACK of 20261215120000_estimator_hub_perms.sql: removes the per-box column. The people keep their role; the API falls back to
-- role-only behaviour on its own (a missing column reads as "no per-box setting"). Safe to run twice.
-- Run it only AFTER the Hub stopped writing the column (or the Hub's sync function will fail on it).
alter table estimator.profiles drop column if exists hub_perms;
