-- ============================================================================
-- ROLLBACK of 20261016150000_estimator_storage.sql
-- ============================================================================
-- !!  WARNING  !!  Removes the storage POLICIES of the bucket `estimator-files` and two helper functions.
-- The bucket and the files in it are NOT touched (see the note at the end). With the policies gone no API
-- user can read or write those files any more.
-- Run only when the owner has said so, after a backup, and in REVERSE order of the migrations.
-- One transaction. Safe to run twice.
-- ============================================================================

begin;

do $$
begin
  if to_regclass('storage.objects') is not null then
    drop policy if exists est_files_select on storage.objects;
    drop policy if exists est_files_insert on storage.objects;
    drop policy if exists est_files_delete on storage.objects;
  end if;
end $$;
drop function if exists estimator.file_customer(text);
drop function if exists estimator.file_company(text);

notify pgrst, 'reload schema';

commit;

-- ----------------------------------------------------------------------------
-- The bucket `estimator-files` and its files are NOT removed by this script, on purpose:
-- Supabase refuses direct DELETEs on storage.buckets / storage.objects. If the files must go as well:
--   Dashboard > Storage > estimator-files > select all files > Delete,
--   then the "..." menu of the bucket > Delete bucket.
-- Keep the files if you may need them again.
-- ----------------------------------------------------------------------------
