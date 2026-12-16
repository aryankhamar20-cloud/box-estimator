-- ============================================================================
-- DROP EVERYTHING of Box Estimator:  schema `estimator`
-- ============================================================================
-- !!  WARNING  !!  This DELETES EVERY quote, invoice, payment, purchase order, customer, price, master, setting,
-- user role and the whole audit log of Box Estimator, for ALL companies. There is no undo except a backup.
-- Use it only (a) on a test project, or (b) when the owner has decided to remove Box Estimator, after a backup.
-- It does NOT touch schema public (MySolar 360), schema catalog (Sales & CRM Hub), auth.users, or any other bucket.
-- One transaction: it either completes or changes nothing. Safe to run twice.
-- ============================================================================

begin;

-- the storage policies of the bucket estimator-files live on storage.objects, outside the schema: drop them first
do $$
begin
  if to_regclass('storage.objects') is not null then
    drop policy if exists est_files_select on storage.objects;
    drop policy if exists est_files_insert on storage.objects;
    drop policy if exists est_files_delete on storage.objects;
    drop policy if exists est_files_bom_insert on storage.objects;
    drop policy if exists est_files_bom_delete on storage.objects;
  end if;
end $$;

drop schema if exists estimator cascade;

notify pgrst, 'reload schema';

commit;

-- ----------------------------------------------------------------------------
-- The Storage bucket `estimator-files` and its files are NOT removed by SQL: Supabase refuses direct DELETEs on
-- storage.buckets / storage.objects. To remove them as well (a separate, deliberate step):
--   Supabase Dashboard > Storage > estimator-files > select all files > Delete;
--   then the "..." menu of the bucket > Delete bucket.
-- Then remove `estimator` from Project Settings > API > "Exposed schemas" (optional, harmless to leave).
-- ----------------------------------------------------------------------------
