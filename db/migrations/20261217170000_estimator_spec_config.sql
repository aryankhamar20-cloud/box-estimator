-- ============================================================================
-- Box Estimator: the BOM specification fields of a company (docs/SPEC_MASTER_CONTRACT.md).
-- One table estimator.spec_config, one row per company: the whole field list as a jsonb array.
-- ============================================================================
-- Needs 20261016100000 (companies, _std_rls, _stamp_and_audit). One transaction; safe to run twice.
-- Purely additive: the old release keeps working after it, and the new code works before it (the default fields are
-- used and the list is read only).
-- Read: every signed-in member of the company. Write: the same gate as the other masters (admin / manager of a writable
-- company). Nothing is deleted: a field that is not wanted is kept with active false. The database checks only the size and
-- the shape; the content of each field is checked by the API.
-- ============================================================================

begin;

-- on a busy database: give up (and run the file again) rather than make everybody wait
set local lock_timeout = '10s';

create table if not exists estimator.spec_config (
  company_id bigint primary key references estimator.companies(id),
  fields jsonb not null check (case when jsonb_typeof(fields) = 'array'
                                    then jsonb_array_length(fields) between 1 and 100 and octet_length(fields::text) <= 65536
                                    else false end),
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null
);

select estimator._std_rls('spec_config',
  'estimator.is_active_user() and company_id in (select unnest(estimator.my_company_ids()))',
  'estimator.can_manage() and company_id in (select unnest(estimator.my_writable_company_ids()))');
select estimator._stamp_and_audit('spec_config');
revoke all on estimator.spec_config from public, anon, authenticated, service_role;
grant select, insert, update on estimator.spec_config to authenticated;

notify pgrst, 'reload schema';

commit;
