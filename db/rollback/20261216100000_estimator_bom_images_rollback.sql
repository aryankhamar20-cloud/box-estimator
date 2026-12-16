-- ============================================================================
-- ROLLBACK of 20261216100000_estimator_bom_images.sql
-- ============================================================================
-- !!  WARNING  !!  DESTROYS the link between every BOM template and its cover image (column image_path). Applying the
-- migration again does not bring the links back (only a backup has them). The image files stay in the bucket
-- `estimator-files` under <company>/bom/ (delete them in Dashboard > Storage if they are not wanted).
-- Templates, quotes and prices are not touched.
-- The API keeps working without it: GET bom-images answers an error, so the screens hide the feature.
-- Run only when the owner has said so, after a backup, and in REVERSE order of the migrations
-- (this one first). One transaction. Safe to run twice.
-- ============================================================================

begin;

do $$
begin
  if to_regclass('storage.objects') is not null then
    drop policy if exists est_files_bom_insert on storage.objects;
    drop policy if exists est_files_bom_delete on storage.objects;
  end if;
end $$;
alter table estimator.bom_templates drop constraint if exists bom_templates_image_path_check;
alter table estimator.bom_templates drop column if exists image_path;

notify pgrst, 'reload schema';

commit;
