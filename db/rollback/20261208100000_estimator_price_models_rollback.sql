-- ============================================================================
-- ROLLBACK of 20261208100000_estimator_price_models.sql
-- ============================================================================
-- !!  WARNING  !!  DELETES every extra model price (estimator.price_models) and every part code of the main
-- prices (estimator.prices.part_code). The main prices and the price history are not touched. Applying the
-- migration again does not bring the models or part codes back (only a backup has them).
-- The API keeps working without them: GET prices has no part code and GET price-models answers an error,
-- so the screens hide the feature.
-- Run only when the owner has said so, after a backup, and in REVERSE order of the migrations
-- (this one before 20261207100000 ... 100000). Touches only objects of schema `estimator`.
-- One transaction. Safe to run twice.
-- ============================================================================

begin;

drop function if exists estimator.save_product_rows(bigint, bigint, jsonb);
drop table if exists estimator.price_models;
alter table if exists estimator.prices drop column if exists part_code;

notify pgrst, 'reload schema';

commit;
