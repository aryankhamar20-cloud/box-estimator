-- ============================================================================
-- Box Estimator: Kits. A kit is a named list of BOM templates with a quantity each
-- ("5kW kit": DCDB 2IN2OUT x1, ACDB x1), so a quote can get several BOMs in one click.
-- estimator.kits, estimator.save_kit(), a guard on estimator.bom_templates.
-- ============================================================================
-- Needs 20261016100000 and 20261016110000. One transaction; safe to run twice.
-- Purely additive: the old code keeps working after it. The only change to something existing is the
-- guard trigger on bom_templates (see the end): a template that is part of an ACTIVE kit cannot be deleted.
--
-- A kit is only a list of ids and quantities. A quote keeps its own copy of the BOMs, so a kit holds
-- no price or cost: every signed-in member of the company may read it. Only the definer function
-- save_kit() writes (same gate as save_bom_template(): admin / manager of a writable company).
-- Nothing is deleted: a kit that is not wanted any more is saved with is_active = false.
-- ============================================================================

begin;

-- on a busy database: give up (and run the file again) rather than make everybody wait
set local lock_timeout = '10s';

-- ── The table ───────────────────────────────────────────────────────────────

create table if not exists estimator.kits (
  id bigint generated always as identity primary key,
  company_id bigint not null references estimator.companies(id),
  name text not null check (length(name) between 1 and 80 and name = btrim(name) and name !~ '[<>"[:cntrl:]]'),
  -- [{"template_id": 12, "qty": 2}, ...] in the order of the screen; 1..30 lines. The ids are checked by save_kit() (a json
  -- value cannot carry a foreign key); delete of a template that an active kit uses is refused by the guard at the end.
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 30),
  is_active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users(id) on delete set null
);
-- one ACTIVE kit per name and company (any letter case); an inactive kit may keep a name that is in use again
create unique index if not exists est_kits_name_key on estimator.kits (company_id, lower(name)) where is_active;

-- Read: every signed-in member of the company. No write policy and no write grant: only save_kit() writes.
select estimator._std_rls('kits', 'estimator.is_active_user() and company_id in (select unnest(estimator.my_company_ids()))');
select estimator._stamp_and_audit('kits');
revoke all on estimator.kits from public, anon, authenticated, service_role;
grant select on estimator.kits to authenticated;

-- ── Create or change one kit ────────────────────────────────────────────────
-- p_id null = create (p_expected is not used), else change that kit and p_expected must equal its updated_at
-- (optimistic lock, like save_bom_template). p_items: [{"template_id":1,"qty":2}, ...], 1..30 lines, a template may
-- repeat. Every template must exist in p_company (PT409 otherwise). Answers the whole kit {id,name,items,is_active,updated_at}.
create or replace function estimator.save_kit(p_company bigint, p_id bigint, p_expected timestamptz, p_name text, p_items jsonb, p_active boolean default true)
returns jsonb
language plpgsql volatile security definer set search_path = estimator, pg_temp
as $$
declare
  v_id bigint := p_id; v_row estimator.kits%rowtype; v_name text; v_active boolean := coalesce(p_active, true);
  i jsonb; k text; v_tpl bigint; v_qty int; v_clean jsonb := '[]'::jsonb;
begin
  if not estimator.can_manage() or not (p_company = any (estimator.my_writable_company_ids())) then
    raise exception 'You do not have permission to change kits.' using errcode = 'PT403';
  end if;
  v_name := estimator._req_text(to_jsonb(p_name), 'Kit name', 80, true, '');
  if v_name = '' then raise exception 'A kit needs a name.' using errcode = 'PT400'; end if;
  if v_name ~ '[[:cntrl:]]' then raise exception 'Kit name contains characters that are not allowed.' using errcode = 'PT400'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'A kit needs a list of 1 to 30 templates.' using errcode = 'PT400';
  end if;
  for i in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(i) <> 'object' then
      raise exception 'Each kit line needs a template and a quantity.' using errcode = 'PT400';
    end if;
    for k in select jsonb_object_keys(i) loop
      if k not in ('template_id', 'qty') then
        raise exception 'Not allowed in a kit line: %', left(k, 40) using errcode = 'PT400';
      end if;
    end loop;
    v_tpl := estimator._req_num(i->'template_id', 'Template', 1, 9223372036854775807, 0)::bigint;
    v_qty := estimator._req_num(i->'qty', 'Quantity', 1, 1000, 0)::int;
    if not exists (select 1 from estimator.bom_templates t where t.id = v_tpl and t.company_id = p_company) then
      raise exception 'A template in the kit does not exist. Reload the templates and choose again.' using errcode = 'PT409';
    end if;
    v_clean := v_clean || jsonb_build_array(jsonb_build_object('template_id', v_tpl, 'qty', v_qty));
  end loop;

  if v_id is null then
    if v_active and exists (select 1 from estimator.kits where company_id = p_company and is_active and lower(name) = lower(v_name)) then
      raise exception 'A kit with that name already exists.' using errcode = 'PT409';
    end if;
    insert into estimator.kits (company_id, name, items, is_active) values (p_company, v_name, v_clean, v_active)
    returning * into v_row;
  else
    select * into v_row from estimator.kits where id = v_id and company_id = p_company for update;
    if not found then raise exception 'That kit no longer exists.' using errcode = 'PT404'; end if;
    if p_expected is distinct from v_row.updated_at then
      raise exception 'Someone else changed this kit. Reload it and apply your edit again.' using errcode = 'PT409';
    end if;
    if v_active and exists (select 1 from estimator.kits where company_id = p_company and is_active and lower(name) = lower(v_name) and id <> v_id) then
      raise exception 'A kit with that name already exists.' using errcode = 'PT409';
    end if;
    update estimator.kits set name = v_name, items = v_clean, is_active = v_active
     where id = v_id and company_id = p_company
    returning * into v_row;
  end if;
  return jsonb_build_object('id', v_row.id, 'name', v_row.name, 'items', v_row.items, 'is_active', v_row.is_active, 'updated_at', v_row.updated_at);
end $$;
revoke all on function estimator.save_kit(bigint, bigint, timestamptz, text, jsonb, boolean) from public, anon;
grant execute on function estimator.save_kit(bigint, bigint, timestamptz, text, jsonb, boolean) to authenticated;

-- ── A template that an active kit uses cannot be deleted ────────────────────
-- (a kit holds only the id; a deleted template would leave a line that points at nothing). Deactivating the template
-- is always possible. Takes the kit out of the way first: save it without the template, or with is_active = false.
create or replace function estimator.bom_template_kit_guard()
returns trigger
language plpgsql security definer set search_path = estimator, pg_temp
as $$
begin
  if exists (select 1 from estimator.kits k
              where k.company_id = old.company_id and k.is_active
                and exists (select 1 from jsonb_array_elements(k.items) e where (e->>'template_id')::bigint = old.id)) then
    raise exception 'This template is part of a kit. Take it out of the kit first, or deactivate the template instead.' using errcode = 'PT409';
  end if;
  return old;
end $$;
revoke all on function estimator.bom_template_kit_guard() from public, anon, authenticated;
drop trigger if exists bom_templates_kit_guard on estimator.bom_templates;
create trigger bom_templates_kit_guard before delete on estimator.bom_templates
  for each row execute function estimator.bom_template_kit_guard();

revoke all on all tables    in schema estimator from public, anon;
revoke all on all sequences in schema estimator from public, anon;

notify pgrst, 'reload schema';

commit;
