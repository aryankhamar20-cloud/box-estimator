-- Undo of 20261209110000_estimator_frequent_brands: the brand choice of "Frequent price" goes (the tick itself stays, for every brand).
-- Destroys the brand lists only: back them up first and run this only with the owner's say-so.
begin;
alter table if exists estimator.products drop constraint if exists est_products_volatile_brands_len;
alter table if exists estimator.products drop column if exists volatile_brand_ids;
notify pgrst, 'reload schema';
commit;
