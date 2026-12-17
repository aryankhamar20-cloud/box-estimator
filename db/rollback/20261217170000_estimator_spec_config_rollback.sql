-- ============================================================================
-- ROLLBACK of 20261217170000_estimator_spec_config.sql
-- ============================================================================
-- !!  WARNING  !!  DESTROYS every company's own BOM specification fields (table spec_config). Applying the migration
-- again does not bring them back (only a backup has them). The values stored on BOM templates are not touched.
-- The API keeps working without the table (default fields, read only).
-- Run only when the owner has said so, after a backup, and in REVERSE order of the migrations (this one first).
-- One transaction. Safe to run twice.
-- ============================================================================

begin;

drop table if exists estimator.spec_config;

notify pgrst, 'reload schema';

commit;
