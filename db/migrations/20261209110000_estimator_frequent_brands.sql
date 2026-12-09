-- ============================================================================
-- Box Estimator: "Frequent price" per brand. A product that is ticked Frequent can say WHICH brands change price often
-- (estimator.products.volatile_brand_ids). An empty list = every brand, as before. Purely additive; the old code keeps working.
-- Needs 20261207100000 (price_volatile). One transaction; safe to run twice. Written by manager/admin through the existing
-- products policies; a change goes to the audit log through the existing products trigger.
-- ============================================================================
begin;
set local lock_timeout = '10s';

alter table estimator.products add column if not exists volatile_brand_ids bigint[] not null default '{}';

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'est_products_volatile_brands_len') then
    alter table estimator.products add constraint est_products_volatile_brands_len check (cardinality(volatile_brand_ids) <= 200);
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
