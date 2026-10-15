-- ============================================================================
-- Box Estimator, Phase 3, migration 3 of 7: customers and their documents.
-- ============================================================================
-- Fixes AUDIT D14 (customers were linked to quotes by name string): quotes and
-- invoices carry customer_id AND a frozen snapshot, so renaming a customer never
-- orphans or rewrites a printed document.
-- Fixes AUDIT D2/D12 (documents lost / stored base64 in localStorage): the file
-- goes to a private storage bucket (20261016150000), this table keeps the
-- metadata. Deleting a document = voiding it (void_at), the file is kept.
--
-- Roles: every active member reads customers. Any member may ADD a customer
-- (a `user` must be able to quote for a new customer); only manager/admin, or
-- the user who created it, may edit it. Nobody deletes: is_active = false.
-- One transaction; safe to run twice.
-- ============================================================================

begin;

create table if not exists estimator.customers (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  name   text not null check (length(btrim(name)) between 1 and 200 and name !~ '[<>"]'),
  firm   text not null default '' check (length(firm) <= 200 and firm !~ '[<>"]'),
  customer_type text not null default '' check (length(customer_type) <= 60),
  industry text not null default '' check (length(industry) <= 60),
  phone  text not null default '' check (length(phone) <= 40),
  phone2 text not null default '' check (length(phone2) <= 40),
  email  text not null default '' check (length(email) <= 254),
  website text not null default '' check (length(website) <= 200),
  address text not null default '' check (length(address) <= 400),       -- needed on a GST invoice; absent from the prototype form
  city   text not null default '' check (length(city) <= 80),
  state  text not null default '' check (length(state) <= 60),
  pin    text not null default '' check (length(pin) <= 12),
  country text not null default 'India' check (length(country) <= 60),
  gstin  text not null default '' check (gstin = '' or gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  gst_type text not null default '' check (length(gst_type) <= 40),
  pan    text not null default '' check (pan = '' or pan ~ '^[A-Z]{5}[0-9]{4}[A-Z]$'),
  pay_terms text not null default '' check (length(pay_terms) <= 120),
  credit_limit numeric(14,2) check (credit_limit is null or credit_limit >= 0),
  rating   text not null default '' check (length(rating) <= 4),
  priority text not null default '' check (length(priority) <= 12),
  source   text not null default '' check (length(source) <= 60),
  salesperson text not null default '' check (length(salesperson) <= 120),
  tags text[] not null default '{}' check (cardinality(tags) <= 30),
  bank_name text not null default '' check (length(bank_name) <= 120),
  bank_account text not null default '' check (length(bank_account) <= 40),
  ifsc text not null default '' check (length(ifsc) <= 20),
  notes text not null default '' check (length(notes) <= 2000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  unique (id, company_id)
);
create unique index if not exists est_customers_gstin_key on estimator.customers (company_id, gstin) where gstin <> '';
create index if not exists est_customers_name_idx on estimator.customers (company_id, lower(name));

alter table estimator.pricelist_assignments drop constraint if exists est_pricelist_assign_customer_fk;
alter table estimator.pricelist_assignments add constraint est_pricelist_assign_customer_fk
  foreign key (customer_id, company_id) references estimator.customers (id, company_id);

create table if not exists estimator.customer_documents (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  customer_id bigint not null,
  doc_type text not null default 'Other' check (length(doc_type) <= 60),   -- GST Certificate, PAN Card, Agreement ... (list kept in the app)
  title text not null check (length(btrim(title)) between 1 and 200 and title !~ '[<>"]'),
  storage_path text not null unique check (storage_path ~ '^\d+/customers/\d+/[0-9a-f-]{36}\.(pdf|png|jpg|webp)$'
                                           and split_part(storage_path, '/', 1) = company_id::text
                                           and split_part(storage_path, '/', 3) = customer_id::text),
  mime_type text not null check (mime_type in ('application/pdf', 'image/png', 'image/jpeg', 'image/webp')),
  size_bytes integer not null check (size_bytes between 1 and 5242880),     -- 5 MB (prototype: 512 KB in localStorage)
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  note text not null default '' check (length(note) <= 300),
  void_at timestamptz, void_reason text check (void_reason is null or length(void_reason) <= 200),
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null,
  check ((void_at is null) = (void_reason is null)),
  foreign key (customer_id, company_id) references estimator.customers (id, company_id)
);
create index if not exists est_customer_docs_customer_idx on estimator.customer_documents (company_id, customer_id) where void_at is null;

-- RLS ------------------------------------------------------------------------
-- Select policy via the helper (no write policies yet), then the custom write
-- policies: insert = any member; update = manager/admin, or the creator.
select estimator._std_rls('customers',
  'estimator.is_active_user() and company_id in (select unnest(estimator.my_company_ids()))', null);
drop policy if exists customers_insert on estimator.customers;
drop policy if exists customers_update on estimator.customers;
create policy customers_insert on estimator.customers for insert to authenticated
  with check (estimator.is_active_user() and company_id in (select unnest(estimator.my_writable_company_ids())));
create policy customers_update on estimator.customers for update to authenticated
  using  (company_id in (select unnest(estimator.my_writable_company_ids()))
          and (estimator.can_manage() or (estimator.is_active_user() and created_by = auth.uid())))
  with check (company_id in (select unnest(estimator.my_writable_company_ids()))
          and (estimator.can_manage() or (estimator.is_active_user() and created_by = auth.uid())));
-- (no delete policy)

select estimator._std_rls('customer_documents',
  'estimator.is_active_user() and company_id in (select unnest(estimator.my_company_ids()))', null);
drop policy if exists customer_documents_insert on estimator.customer_documents;
create policy customer_documents_insert on estimator.customer_documents for insert to authenticated
  with check (estimator.is_active_user() and company_id in (select unnest(estimator.my_writable_company_ids())) and void_at is null);
drop policy if exists customer_documents_update on estimator.customer_documents;
create policy customer_documents_update on estimator.customer_documents for update to authenticated   -- voiding
  using (estimator.can_manage() and company_id in (select unnest(estimator.my_writable_company_ids())))
  with check (estimator.can_manage() and company_id in (select unnest(estimator.my_writable_company_ids())));

select estimator._stamp_and_audit('customers', true);
select estimator._stamp_and_audit('customer_documents', true);

-- The void time is the database's, and a voided document stays void.
drop trigger if exists customer_documents_void on estimator.customer_documents;
create trigger customer_documents_void before update on estimator.customer_documents
  for each row execute function estimator.void_stamp();

grant select, insert, update on estimator.customers to authenticated;
-- A document row cannot be re-pointed at another file or customer after upload:
grant select, insert on estimator.customer_documents to authenticated;
grant update (void_at, void_reason, note, title, doc_type) on estimator.customer_documents to authenticated;

revoke all on all tables    in schema estimator from public, anon;
revoke all on all sequences in schema estimator from public, anon;

notify pgrst, 'reload schema';

commit;
