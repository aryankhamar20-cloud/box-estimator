-- ============================================================================
-- ROLLBACK of 20261207100000_estimator_price_history.sql
-- ============================================================================
-- !!  WARNING  !!  DELETES the price history (estimator.price_history) and every "frequent price" tick
-- (estimator.products.price_volatile). Current prices are not touched. Applying the migration again rebuilds
-- the history from the audit log; the ticks do not come back (only a backup has them).
-- FIRST roll back the API / front end that use these: they fail without them.
-- Run only when the owner has said so, after a backup, and in REVERSE order of the migrations
-- (this one before 160000 ... 100000). Touches only objects of schema `estimator`.
-- One transaction. Safe to run twice.
-- ============================================================================

begin;

drop trigger if exists prices_history on estimator.prices;
drop table if exists estimator.price_history;
drop function if exists estimator.price_history_log();
drop function if exists estimator._price_history_add(bigint, bigint, bigint, numeric, numeric);
drop function if exists estimator.price_history_locked();
alter table if exists estimator.products drop column if exists price_volatile;

notify pgrst, 'reload schema';

commit;
