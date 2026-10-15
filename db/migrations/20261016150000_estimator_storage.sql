-- ============================================================================
-- Box Estimator, Phase 3, migration 6 of 7: file storage (logo and customer
-- documents).
-- ============================================================================
-- This file CREATES the private bucket `estimator-files` itself (no manual
-- bucket step is needed) and the storage policies. It touches nothing else in
-- Storage: the bucket `catalog-images` of the Sales & CRM Hub is not changed
-- (every policy below is fenced by bucket_id = 'estimator-files').
--
-- Decision E8: files live in a PRIVATE bucket (no public URL ever). The PHP API
-- uploads and downloads with the signed-in user's own JWT, so these storage
-- policies are the second layer, and it streams the file to the browser itself
-- (GET .../file): the browser never sees a Supabase URL or a signed link.
-- Metadata sits in customer_documents (20261016120000) and
-- company_settings.logo_path (20261016100000).
--
-- Object path (first segment is the company):
--     <company_id>/logo/<uuid>.png|jpg|webp                       (admin writes)
--     <company_id>/customers/<customer_id>/<uuid>.pdf|png|jpg|webp
-- No SVG anywhere (script injection). 5 MB per file, set on the bucket too.
-- Objects are never overwritten (no UPDATE policy): a new upload = a new uuid;
-- the old customer document is voided, an old logo is deleted by an admin.
--
-- One transaction; safe to run twice. On a plain PostgreSQL test database
-- without a `storage` schema the bucket part prints a notice and does nothing.
-- ============================================================================

begin;

-- The company / customer in the path. The CASE keeps the cast from ever running
-- on another bucket's object names.
create or replace function estimator.file_company(p_name text)
returns bigint
language sql immutable set search_path = estimator, pg_temp
as $$ select case when split_part(p_name, '/', 1) ~ '^[0-9]{1,18}$' then split_part(p_name, '/', 1)::bigint end $$;

create or replace function estimator.file_customer(p_name text)
returns bigint
language sql immutable set search_path = estimator, pg_temp
as $$ select case when split_part(p_name, '/', 2) = 'customers' and split_part(p_name, '/', 3) ~ '^[0-9]{1,18}$'
                  then split_part(p_name, '/', 3)::bigint end $$;

revoke all on function estimator.file_company(text), estimator.file_customer(text) from public, anon;
grant execute on function estimator.file_company(text), estimator.file_customer(text) to authenticated, service_role;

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
           and estimator.file_company(name) in (select unnest(estimator.my_company_ids())));

  drop policy if exists est_files_insert on storage.objects;
  create policy est_files_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'estimator-files' and estimator.is_active_user()
           and estimator.file_company(name) in (select unnest(estimator.my_writable_company_ids()))
           and name ~ '^[0-9]+/(logo|customers/[0-9]+)/[0-9a-f-]{36}\.(pdf|png|jpg|webp)$'
           and (split_part(name, '/', 2) <> 'logo' or (estimator.is_admin() and name ~ '\.(png|jpg|webp)$'))
           and (split_part(name, '/', 2) <> 'customers'
                or exists (select 1 from estimator.customers c
                            where c.id = estimator.file_customer(objects.name)   -- objects.name: inside the subquery a bare `name` would be customers.name
                              and c.company_id = estimator.file_company(objects.name))));

  -- no update policy: objects are immutable

  drop policy if exists est_files_delete on storage.objects;
  create policy est_files_delete on storage.objects for delete to authenticated
    using (bucket_id = 'estimator-files' and estimator.is_admin()
           and split_part(name, '/', 2) = 'logo'
           and estimator.file_company(name) in (select unnest(estimator.my_writable_company_ids())));
end $$;

notify pgrst, 'reload schema';

commit;
