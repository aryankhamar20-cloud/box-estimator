-- ============================================================================
-- ROLLBACK of 20261016110000_estimator_masters.sql
-- ============================================================================
-- !!  WARNING  !!  DELETES ALL units, categories, BOM groups, brands, products, the price matrix, BOM templates
-- and pricelists of ALL companies. Run only when the owner has said so, after a backup, and in REVERSE order
-- of the migrations (160000 first ... 100000 last). Touches only schema `estimator`. The quotes, customers
-- and invoices rollbacks must have been run before this one (they reference these tables).
-- One transaction. Safe to run twice.
-- ============================================================================

begin;

drop view if exists estimator.v_pricelists;
drop table if exists estimator.pricelist_assignments, estimator.pricelist_prices, estimator.pricelists,
  estimator.bom_template_item_costs, estimator.bom_template_items, estimator.bom_templates,
  estimator.prices, estimator.products, estimator.brands, estimator.bom_groups, estimator.product_categories, estimator.units cascade;
drop function if exists estimator.save_bom_template(bigint, bigint, timestamptz, jsonb, jsonb);
drop function if exists estimator.delete_master(bigint, text, bigint);
drop function if exists estimator.master_usage(text, bigint);
drop function if exists estimator.set_pricelist_customers(bigint, bigint, bigint[]);
drop function if exists estimator.save_price_cells(bigint, bigint, jsonb);
drop function if exists estimator.sell_prices(bigint, bigint);

notify pgrst, 'reload schema';

commit;
