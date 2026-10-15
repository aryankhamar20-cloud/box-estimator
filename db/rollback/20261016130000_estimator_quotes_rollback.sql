-- ============================================================================
-- ROLLBACK of 20261016130000_estimator_quotes.sql
-- ============================================================================
-- !!  WARNING  !!  DELETES ALL quotes, their BOMs and lines, the cost rows, the notes and the wizard drafts
-- of ALL companies. Run only when the owner has said so, after a backup, and in REVERSE order of the
-- migrations (160000 first ... 100000 last). Touches only schema `estimator`.
-- One transaction. Safe to run twice.
-- ============================================================================

begin;

drop view if exists estimator.v_customers;
drop table if exists estimator.quote_drafts, estimator.quote_notes, estimator.quote_item_costs, estimator.quote_bom_costs,
  estimator.quote_costs, estimator.quote_items, estimator.quote_boms, estimator.quotes cascade;
drop function if exists estimator.restore_quote(bigint, bigint, timestamptz);
drop function if exists estimator.set_quote_status(bigint, bigint, timestamptz, text, text);
drop function if exists estimator.save_quote(bigint, bigint, timestamptz, jsonb, boolean);
drop function if exists estimator.get_quote(bigint, bigint);
drop function if exists estimator.compute_quote(bigint, bigint, jsonb, boolean);
drop function if exists estimator._compute_quote_full(bigint, bigint, jsonb, boolean);
drop function if exists estimator._quote_sig(bigint);

notify pgrst, 'reload schema';

commit;
