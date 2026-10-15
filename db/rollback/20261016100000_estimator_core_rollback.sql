-- ============================================================================
-- ROLLBACK of 20261016100000_estimator_core.sql  (= the whole schema `estimator`)
-- ============================================================================
-- !!  WARNING  !!  DELETES THE WHOLE SCHEMA `estimator`: the roles of this app, companies, settings, number
-- counters, the AUDIT LOG, and anything the other migrations created. Same effect as drop_estimator_all.sql.
-- Run only when the owner has said so, after a backup, and last in the reverse order of the migrations.
-- Nothing outside schema `estimator` was created by the migrations, so nothing else needs cleaning
-- (auth.users and the MySolar 360 tables are untouched).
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

drop schema if exists estimator cascade;

notify pgrst, 'reload schema';

commit;
