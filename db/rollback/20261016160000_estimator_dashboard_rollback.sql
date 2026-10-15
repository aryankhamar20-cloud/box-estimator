-- ============================================================================
-- ROLLBACK of 20261016160000_estimator_dashboard.sql
-- ============================================================================
-- !!  WARNING  !!  Removes the function estimator.dashboard (nothing is stored in it, no data is lost).
-- Run only when the owner has said so, after a backup, and in REVERSE order of the migrations
-- (160000 first ... 100000 last). Touches only objects of schema `estimator`.
-- One transaction. Safe to run twice.
-- ============================================================================

begin;

drop function if exists estimator.dashboard(bigint);

notify pgrst, 'reload schema';

commit;
