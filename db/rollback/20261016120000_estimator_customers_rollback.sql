-- ============================================================================
-- ROLLBACK of 20261016120000_estimator_customers.sql
-- ============================================================================
-- !!  WARNING  !!  DELETES ALL customers and customer document records of ALL companies (the files stay in
-- Storage but nothing points at them any more) and the pricelist-to-customer assignments.
-- Run only when the owner has said so, after a backup, and in REVERSE order of the migrations
-- (160000 first ... 100000 last). Touches only schema `estimator`. Needs the quotes/invoices rollbacks first
-- (they point at customers); run them before this one.
-- One transaction. Safe to run twice.
-- ============================================================================

begin;

drop view if exists estimator.v_customers;       -- (made by the quotes migration; goes first because it reads customers)
alter table if exists estimator.pricelist_assignments drop constraint if exists est_pricelist_assign_customer_fk;
delete from estimator.pricelist_assignments;      -- they point at customers that no longer exist
drop table if exists estimator.customer_documents, estimator.customers cascade;

notify pgrst, 'reload schema';

commit;
