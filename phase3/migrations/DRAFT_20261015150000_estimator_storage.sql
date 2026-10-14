-- ============================================================================
-- DRAFT -- Box Estimator, Phase 3, migration 6 of 7: file storage (logo and
-- customer documents).   NOT APPLIED ANYWHERE.
-- ============================================================================
-- Decision E8: files live in a PRIVATE Supabase Storage bucket `estimator-files`
-- (no public URL ever). The PHP API uploads and downloads with the signed-in
-- user's own JWT, so these storage policies are the second layer, and it
-- streams the file to the browser itself (GET .../file): the browser never
-- sees a Supabase URL or a signed link (rule: nothing database-related in the
-- browser). Metadata sits in customer_documents (120000) and
-- company_settings.logo_path (100000).
--
-- Object path (first segment is the company, as in the house storage convention):
--     <company_id>/logo/<uuid>.png|jpg|webp                       (admin writes)
--     <company_id>/customers/<customer_id>/<uuid>.pdf|png|jpg|webp
-- No SVG anywhere (script injection). 5 MB per file, set on the bucket too.
-- Objects are never overwritten (no UPDATE policy): a new upload = a new uuid;
-- the old customer document is voided, an old logo is deleted by an admin.
--
-- Needs Supabase's `storage` schema. On a plain PostgreSQL test database this
-- file only prints a notice and does nothing (tests stub storage.objects, see
-- phase3/tests/TEST_PLAN.md). Policies live on storage.objects but are
-- fenced by bucket_id, so the Hub bucket `catalog-images` is untouched.
-- ============================================================================

-- The company in the first path segment. The CASE keeps the cast from ever
-- running on another bucket's object names.
create or replace function estimator.file_company(p_name text)
returns bigint
language sql immutable set search_path = estimator, pg_temp
as $$ select case when split_part(p_name, '/', 1) ~ '^[0-9]{1,18}$' then split_part(p_name, '/', 1)::bigint end $$;
grant execute on function estimator.file_company(text) to authenticated;

do $$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise notice 'storage schema not found: skipping bucket and policies (expected on a local test database)';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('estimator-files', 'estimator-files', false, 5242880,
          array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
  on conflict (id) do update
     set public = false, file_size_limit = 5242880,
         allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];

  drop policy if exists est_files_select on storage.objects;
  create policy est_files_select on storage.objects for select to authenticated
    using (bucket_id = 'estimator-files' and estimator.is_active_user()
           and estimator.file_company(name) = any (estimator.my_company_ids()));

  drop policy if exists est_files_insert on storage.objects;
  create policy est_files_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'estimator-files' and estimator.is_active_user()
           and estimator.file_company(name) = any (estimator.my_writable_company_ids())
           and name ~ '^[0-9]+/(logo|customers/[0-9]+)/[0-9a-f-]{36}\.(pdf|png|jpg|webp)$'
           and (split_part(name, '/', 2) <> 'logo' or estimator.is_admin()));

  -- no update policy: objects are immutable

  drop policy if exists est_files_delete on storage.objects;
  create policy est_files_delete on storage.objects for delete to authenticated
    using (bucket_id = 'estimator-files' and estimator.is_admin()
           and split_part(name, '/', 2) = 'logo'
           and estimator.file_company(name) = any (estimator.my_writable_company_ids()));
end $$;
