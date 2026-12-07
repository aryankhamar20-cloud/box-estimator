-- ============================================================================
-- Box Estimator: Price Manager. Price history + the "frequent price" flag.
-- estimator.price_history (+ trigger on prices, + backfill from audit_log),
-- estimator.products.price_volatile.
-- ============================================================================
-- Needs 20261016100000 and 20261016110000. One transaction; safe to run twice.
-- Run it BEFORE the API / front end that use it. The old code keeps working
-- after it: nothing existing is changed except one new column with a default.
--
-- The current price stays in estimator.prices (the pricing functions do not
-- change). The history is written ONLY by the trigger on prices, so every way
-- of changing a price (save_price_cells, delete_master, a plain table write,
-- the SQL editor) is logged. It is cost data: same readers as prices.
-- Append only. No foreign key to brands / products, the names are copied, so an
-- unused brand or product can still be deleted. changed_by has no foreign key
-- either: removing a login never has to rewrite history.
-- ============================================================================

begin;

-- on a busy database: give up (and run the file again) rather than make everybody wait
set local lock_timeout = '10s';

-- ── "Frequent price" flag ───────────────────────────────────────────────────
-- Not cost data. Written by manager/admin through the existing products policies;
-- a change goes to the audit log through the existing products trigger.

alter table estimator.products add column if not exists price_volatile boolean not null default false;

-- ── The history ─────────────────────────────────────────────────────────────

create table if not exists estimator.price_history (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  brand_id bigint not null,
  product_id bigint not null,
  brand_name text not null default '',
  product_name text not null default '',
  unit text not null default '',
  old_cost numeric(14,2),                                   -- null = price added
  new_cost numeric(14,2),                                   -- null = price removed
  changed_at timestamptz not null default now(),
  changed_on date not null default ((now() at time zone 'Asia/Kolkata')::date),
  changed_by uuid,
  changed_by_name text,
  check (old_cost is not null or new_cost is not null)
);
create index if not exists est_price_history_day_idx on estimator.price_history (company_id, changed_on desc, changed_at desc, id desc);
create index if not exists est_price_history_product_idx on estimator.price_history (company_id, product_id, changed_on desc, changed_at desc, id desc);

-- Read: exactly who may read prices. No write policy and no write grant: only the definer trigger writes.
select estimator._std_rls('price_history', 'estimator.can_see_cost() and company_id in (select unnest(estimator.my_company_ids()))');
revoke all on estimator.price_history from public, anon, authenticated, service_role;
grant select on estimator.price_history to authenticated;

-- Append only for every role, the table owner included. Same maintenance switch as the audit log
-- (`set local estimator.audit_maintenance = 'on'`), used by the clean-up scripts.
create or replace function estimator.price_history_locked()
returns trigger language plpgsql set search_path = estimator, pg_temp
as $$
begin
  if coalesce(current_setting('estimator.audit_maintenance', true), '') = 'on' then
    if tg_op = 'TRUNCATE' then return null; end if;
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  raise exception 'The price history cannot be changed or deleted.';
end $$;
revoke all on function estimator.price_history_locked() from public, anon, authenticated;
drop trigger if exists price_history_no_update on estimator.price_history;
create trigger price_history_no_update before update or delete on estimator.price_history
  for each row execute function estimator.price_history_locked();
drop trigger if exists price_history_no_truncate on estimator.price_history;
create trigger price_history_no_truncate before truncate on estimator.price_history
  for each statement execute function estimator.price_history_locked();

-- ── The trigger on prices ───────────────────────────────────────────────────
-- changed_at is clock_timestamp(), so several changes in one transaction keep their order.

create or replace function estimator._price_history_add(p_company bigint, p_brand bigint, p_product bigint, p_old numeric, p_new numeric)
returns void language plpgsql security definer set search_path = estimator, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_at timestamptz := clock_timestamp();
begin
  insert into estimator.price_history (company_id, brand_id, product_id, brand_name, product_name, unit,
                                       old_cost, new_cost, changed_at, changed_on, changed_by, changed_by_name)
  select p_company, p_brand, p_product,
         coalesce((select b.name from estimator.brands b where b.id = p_brand and b.company_id = p_company), ''),
         coalesce(pr.name, ''), coalesce(u.name, ''), p_old, p_new, v_at, estimator.ist_date(v_at), v_uid,
         (select case when p.full_name <> '' then p.full_name else p.email end from estimator.profiles p where p.user_id = v_uid)
    from (select 1) one
    left join estimator.products pr on pr.id = p_product and pr.company_id = p_company
    left join estimator.units u on u.id = pr.unit_id and u.company_id = p_company;
end $$;
revoke all on function estimator._price_history_add(bigint, bigint, bigint, numeric, numeric) from public, anon, authenticated, service_role;

create or replace function estimator.price_history_log()
returns trigger language plpgsql security definer set search_path = estimator, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    perform estimator._price_history_add(new.company_id, new.brand_id, new.product_id, null, new.unit_cost);
  elsif tg_op = 'DELETE' then
    perform estimator._price_history_add(old.company_id, old.brand_id, old.product_id, old.unit_cost, null);
  elsif new.brand_id <> old.brand_id or new.product_id <> old.product_id then
    -- a price row moved to another cell: removed there, added here
    perform estimator._price_history_add(old.company_id, old.brand_id, old.product_id, old.unit_cost, null);
    perform estimator._price_history_add(new.company_id, new.brand_id, new.product_id, null, new.unit_cost);
  elsif new.unit_cost is distinct from old.unit_cost then
    perform estimator._price_history_add(new.company_id, new.brand_id, new.product_id, old.unit_cost, new.unit_cost);
  end if;
  return null;
end $$;
revoke all on function estimator.price_history_log() from public, anon, authenticated;

-- Creating the trigger locks prices against writes until commit, so the backfill below
-- cannot miss or double a change.
drop trigger if exists prices_history on estimator.prices;
create trigger prices_history after insert or update or delete on estimator.prices
  for each row execute function estimator.price_history_log();

-- ── Backfill from the audit log ─────────────────────────────────────────────
-- Only into an EMPTY history (so a second run adds nothing). The audit log has the whole row for
-- insert / delete but only the changed fields for update: brand and product of an update come from the
-- insert / delete event of the same price row, or from the row itself. A price row that was ever moved
-- to another brand / product is left out (its cell at a given time is not certain). Names and unit are
-- today's names; of a deleted brand / product, the name it had when it was deleted.
-- API requests cannot write insert / update / delete events (audit_log_insert policy).
do $$
declare v_n bigint;
begin
  if exists (select 1 from estimator.price_history) then
    raise notice 'price_history already has rows: no backfill.';
    return;
  end if;
  with ev as (
    select a.id, a.at, a.company_id, a.actor, a.username, a.action, a.entity_id, a.detail
      from estimator.audit_log a
     where a.entity = 'prices' and a.action in ('insert', 'update', 'delete')
  ),
  cell as (
    select distinct on (x.company_id, x.entity_id) x.company_id, x.entity_id, x.brand_id, x.product_id
      from (select e.company_id, e.entity_id, (e.detail->>'brand_id')::bigint as brand_id, (e.detail->>'product_id')::bigint as product_id
              from ev e where e.action in ('insert', 'delete')
            union all
            select p.company_id, p.id::text, p.brand_id, p.product_id from estimator.prices p) x
     where x.brand_id is not null and x.product_id is not null
     order by x.company_id, x.entity_id
  ),
  chg as (
    select e.id, e.at, e.company_id, e.actor, e.username, c.brand_id, c.product_id,
           case e.action when 'insert' then null when 'delete' then (e.detail->>'unit_cost')::numeric
                         else (e.detail->'unit_cost'->>0)::numeric end as old_cost,
           case e.action when 'delete' then null when 'insert' then (e.detail->>'unit_cost')::numeric
                         else (e.detail->'unit_cost'->>1)::numeric end as new_cost
      from ev e
      join cell c on c.company_id = e.company_id and c.entity_id = e.entity_id
     where (e.action <> 'update' or e.detail ? 'unit_cost')
       and not exists (select 1 from ev m where m.company_id = e.company_id and m.entity_id = e.entity_id
                          and m.action = 'update' and (m.detail ? 'brand_id' or m.detail ? 'product_id'))
  )
  insert into estimator.price_history (company_id, brand_id, product_id, brand_name, product_name, unit,
                                       old_cost, new_cost, changed_at, changed_on, changed_by, changed_by_name)
  select h.company_id, h.brand_id, h.product_id,
         coalesce(b.name, bd.name, ''), coalesce(pr.name, pd.name, ''), coalesce(u.name, ''),
         h.old_cost, h.new_cost, h.at, estimator.ist_date(h.at), h.actor, nullif(h.username, '')
    from chg h
    left join estimator.brands b on b.id = h.brand_id and b.company_id = h.company_id
    left join estimator.products pr on pr.id = h.product_id and pr.company_id = h.company_id
    left join lateral (select d.detail->>'name' as name from estimator.audit_log d
                        where d.entity = 'brands' and d.entity_id = h.brand_id::text and d.action = 'delete' and d.company_id = h.company_id
                        order by d.id desc limit 1) bd on true
    left join lateral (select d.detail->>'name' as name, (d.detail->>'unit_id')::bigint as unit_id from estimator.audit_log d
                        where d.entity = 'products' and d.entity_id = h.product_id::text and d.action = 'delete' and d.company_id = h.company_id
                        order by d.id desc limit 1) pd on true
    left join estimator.units u on u.id = coalesce(pr.unit_id, pd.unit_id) and u.company_id = h.company_id
   where h.old_cost is not null or h.new_cost is not null
   order by h.id;
  get diagnostics v_n = row_count;
  raise notice 'price_history: % row(s) taken from the audit log.', v_n;
end $$;

revoke all on all tables    in schema estimator from public, anon;
revoke all on all sequences in schema estimator from public, anon;

notify pgrst, 'reload schema';

commit;
