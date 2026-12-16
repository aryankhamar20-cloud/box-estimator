-- ============================================================================
-- Box Estimator: one cover image per BOM template.
-- One nullable column estimator.bom_templates.image_path and two storage policies.
-- ============================================================================
-- Needs 20261016110000 (bom_templates) and 20261016150000 (bucket estimator-files, its select policy and
-- estimator.file_company()). One transaction; safe to run twice.
-- Purely additive: the old code keeps working after it (no existing column, policy or function changes), and the new
-- code works before it (it hides the "Cover image" field until the column is there).
--
-- The picture itself is a private object in the existing private bucket:
--     <company_id>/bom/<uuid>.webp|jpg          (admin and manager write)
-- The browser makes it small before the upload (about 800 px, about 150 KB); the API checks size and type again and
-- streams it to the browser itself. Every signed-in member of the company may read it (policy est_files_select).
-- Objects are never overwritten: a new picture is a new uuid and the old object is deleted.
-- ============================================================================

begin;

-- on a busy database: give up (and run the file again) rather than make everybody wait
set local lock_timeout = '10s';

alter table estimator.bom_templates add column if not exists image_path text;

-- the path is always inside the folder of the template's own company
alter table estimator.bom_templates drop constraint if exists bom_templates_image_path_check;
alter table estimator.bom_templates add constraint bom_templates_image_path_check
  check (image_path is null or (split_part(image_path, '/', 1) = company_id::text
         and image_path ~ '^[0-9]+/bom/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(webp|jpg)$'));

do $$
begin
  if to_regclass('storage.objects') is null then
    raise notice 'storage schema not found: skipping policies (expected on a local test database)';
    return;
  end if;

  drop policy if exists est_files_bom_insert on storage.objects;
  create policy est_files_bom_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'estimator-files' and estimator.is_active_user() and estimator.can_manage()
           and estimator.file_company(name) in (select unnest(estimator.my_writable_company_ids()))
           and name ~ '^[0-9]+/bom/[0-9a-f-]{36}\.(webp|jpg)$');

  drop policy if exists est_files_bom_delete on storage.objects;
  create policy est_files_bom_delete on storage.objects for delete to authenticated
    using (bucket_id = 'estimator-files' and estimator.is_active_user() and estimator.can_manage()
           and split_part(name, '/', 2) = 'bom'
           and estimator.file_company(name) in (select unnest(estimator.my_writable_company_ids())));
end $$;

notify pgrst, 'reload schema';

commit;
