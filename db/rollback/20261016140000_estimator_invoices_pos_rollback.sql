-- ============================================================================
-- ROLLBACK of 20261016140000_estimator_invoices_pos.sql
-- ============================================================================
-- !!  WARNING  !!  DELETES ALL invoices, payments, purchase orders and purchase order lines of ALL companies.
-- GST invoice numbers are gone with them. Run only when the owner has said so, after a backup, and in
-- REVERSE order of the migrations (160000 first ... 100000 last). Touches only schema `estimator`.
-- One transaction. Safe to run twice.
-- ============================================================================

begin;

drop view if exists estimator.v_invoices;
drop table if exists estimator.po_items, estimator.purchase_orders, estimator.invoice_payments, estimator.invoices cascade;
drop function if exists estimator.po_items_progress() cascade;
drop function if exists estimator._flag_po_quote_changed(bigint, bigint);
drop function if exists estimator.po_mark_reviewed(bigint, bigint, timestamptz);
drop function if exists estimator.void_purchase_order(bigint, bigint, timestamptz, text);
drop function if exists estimator.create_po_from_quote(bigint, bigint);
drop function if exists estimator.get_purchase_order(bigint, bigint);
drop function if exists estimator.restore_invoice(bigint, bigint, timestamptz);
drop function if exists estimator.void_invoice(bigint, bigint, timestamptz, text);
drop function if exists estimator.void_payment(bigint, bigint, text);
drop function if exists estimator.record_payment(bigint, bigint, date, numeric, text, text, text);
drop function if exists estimator.update_invoice(bigint, bigint, timestamptz, date, text);
drop function if exists estimator.create_invoice_from_quote(bigint, bigint, timestamptz, date, date, text);
drop function if exists estimator.get_invoice(bigint, bigint);
-- the number counters of the series invoice / po stay in estimator.number_counters (they go with migration 100000)

notify pgrst, 'reload schema';

commit;
