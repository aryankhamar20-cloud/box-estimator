-- ============================================================================
-- ROLLBACK of 20261209100000_estimator_kits.sql
-- ============================================================================
-- !!  WARNING  !!  DESTROYS every kit (estimator.kits) and its audit trigger. Applying the migration again does
-- not bring the kits back (only a backup has them). Templates, quotes and prices are not touched; the guard that
-- stopped the delete of a template used by a kit is removed too.
-- The API keeps working without it: GET kits answers an error, so the screens hide the feature.
-- Run only when the owner has said so, after a backup, and in REVERSE order of the migrations
-- (this one before 20261208100000 ... 100000). Touches only objects of schema `estimator`.
-- One transaction. Safe to run twice.
-- ============================================================================

begin;

drop trigger if exists bom_templates_kit_guard on estimator.bom_templates;
drop function if exists estimator.bom_template_kit_guard();
drop function if exists estimator.save_kit(bigint, bigint, timestamptz, text, jsonb, boolean);
drop table if exists estimator.kits;

notify pgrst, 'reload schema';

commit;
