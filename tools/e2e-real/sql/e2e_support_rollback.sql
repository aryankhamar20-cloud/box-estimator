-- Rollback of tools/e2e-real/sql/e2e_support.sql: drops its helper functions (four callable + two internal), nothing else.
-- It does NOT remove test companies or fake logins that a failed run may have left: run
--   node tools/e2e-real/run.js --cleanup-only all
-- first (it needs these functions).
begin;
drop function if exists estimator.e2e_cleanup(text);
drop function if exists estimator.e2e_inventory(text);
drop function if exists estimator.e2e_make_admin(uuid, text, bigint);
drop function if exists estimator.e2e_make_company(text);
drop function if exists estimator._e2e_email_like(text);
drop function if exists estimator._e2e_prefix_ok(text);
notify pgrst, 'reload schema';
commit;
