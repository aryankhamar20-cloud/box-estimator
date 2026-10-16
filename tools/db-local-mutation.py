#!/usr/bin/env python3
"""
Mutation check for the SQL attack tests (360 rule 24: a permission test only counts once it has been SEEN TO FAIL
with its rule removed). For each mutation below, a rule is removed or weakened in a copy of the migration text, the
migrations are applied to a throw-away local PostgreSQL, and the named test file MUST then fail.

  UV_SYSTEM_CERTS=1 uv run --with pgserver --with tzdata --with "psycopg[binary]" python tools/db-local-mutation.py [name-filter]

Nothing touches Supabase. The mutated text exists only in memory.
"""
import glob, os, shutil, sys, tempfile, time

import pgserver
import psycopg

sys.path.insert(0, os.path.dirname(__file__))
import importlib.util
spec = importlib.util.spec_from_file_location("dbl", os.path.join(os.path.dirname(__file__), "db-local-test.py"))
dbl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dbl)

DB = dbl.DB

# (name, migration file part, old text, new text, test that must fail)
M = [
 ("cost tables readable by user", "masters", "r_cost   constant text := 'estimator.can_see_cost() and", "r_cost   constant text := 'estimator.is_active_user() and", "01"),
 ("user may edit any quote", "quotes", "if v_role = 'user' and v_q.created_by is distinct from v_uid then", "if false and v_q.created_by is distinct from v_uid then", "02"),
 ("stale updated_at accepted by save_quote", "quotes", "    if p_expected is distinct from v_q.updated_at then\n      raise exception 'Someone else changed this quote. Reload it and apply your edit again.'", "    if false then\n      raise exception 'Someone else changed this quote. Reload it and apply your edit again.'", "02"),
 ("next_number executable by authenticated", "core", "revoke all on function estimator.next_number(bigint, text, text) from public, anon, authenticated, service_role;", "revoke all on function estimator.next_number(bigint, text, text) from public, anon, authenticated, service_role;\ngrant execute on function estimator.next_number(bigint, text, text) to authenticated;", "01"),
 ("compute_quote ignores the company", "quotes", "  if not estimator.is_active_user() or not (p_company = any (estimator.my_company_ids())) then\n    raise exception 'You do not have access to this company.' using errcode = 'PT403';\n  end if;\n  if p_input is null", "  if p_input is null", "01"),
 ("audit log can be edited", "core", "  raise exception 'The audit log cannot be changed or deleted.';", "  return case when tg_op = 'DELETE' then old else new end;", "04"),
 ("overpayment accepted", "invoices_pos", "  if v_paid + p_amount > v.amount then", "  if false then", "03"),
 ("financial year starts in May", "core", "select case when extract(month from p_date) >= 4", "select case when extract(month from p_date) >= 5", "03"),
 ("authenticated may delete quotes", "quotes", "grant select on estimator.quotes, estimator.quote_boms,", "grant select, delete on estimator.quotes, estimator.quote_boms,", "01"),
 ("user edits any customer", "customers", "(estimator.can_manage() or (estimator.is_active_user() and created_by = auth.uid()))", "(estimator.is_active_user())", "01"),
 ("companies readable across companies", "core", "using (estimator.is_active_user() and id in (select unnest(estimator.my_company_ids())));", "using (estimator.is_active_user());", "01"),
 ("storage insert not fenced by company", "storage", "and estimator.file_company(name) in (select unnest(estimator.my_writable_company_ids()))\n           and name ~", "and name ~", "01"),
 ("invoice voided with money in", "invoices_pos", "  if v_paid > 0 then\n    raise exception 'This invoice has money received", "  if false then\n    raise exception 'This invoice has money received", "03"),
 ("user discount cap off", "quotes", "    if v_pct > v_cap then", "    if false then", "02"),
 ("quote cost tables readable by user", "quotes", "r_cost   constant text := 'estimator.can_see_cost() and", "r_cost   constant text := 'estimator.is_active_user() and", "01"),
 ("v_customers counts void quotes", "quotes", "and q.status <> 'void')::integer as quote_count", "and true)::integer as quote_count", "01"),
 ("v_customers runs with the owner's rights (no RLS)", "quotes", "create or replace view estimator.v_customers with (security_invoker = on) as", "create or replace view estimator.v_customers with (security_invoker = off) as", "01"),
 ("v_customers writable", "quotes", "grant select on estimator.v_customers to authenticated;", "grant select, insert, update, delete on estimator.v_customers to authenticated;", "01"),
 ("user edits a SENT quote", "quotes", "if v_role = 'user' and v_q.status <> 'draft' then", "if v_role = 'user' and v_q.status not in ('draft', 'sent') then", "02"),
 ("user voids a sent/won quote", "quotes", "if not (v_q.status = 'draft' and p_status in ('sent', 'void') and v_q.created_by = v_uid) then", "if not (p_status in ('sent', 'void') and v_q.created_by = v_uid) then", "02"),
 ("user voids someone else's draft", "quotes", "if not (v_q.status = 'draft' and p_status in ('sent', 'void') and v_q.created_by = v_uid) then", "if not (v_q.status = 'draft' and p_status in ('sent', 'void')) then", "02"),
 ("user may void to any status", "quotes", "p_status in ('sent', 'void') and v_q.created_by = v_uid) then", "p_status in ('sent', 'void', 'won', 'lost') and v_q.created_by = v_uid) then", "02"),
 ("invoice audit without the numbers", "invoices_pos", "jsonb_build_object('invoice_no', v.invoice_no, 'reason', v_reason, 'qno', v.qno, 'customer', v.customer_name)", "jsonb_build_object('invoice_no', v.invoice_no, 'reason', v_reason)", "03"),
 ("quote status audit without the number", "quotes", "'qno', v_q.qno, 'customer', v_q.customer_name));\n  return estimator.get_quote(p_company, p_quote_id);\nend $$;\nrevoke all on function estimator.set_quote_status", "'zz', 1));\n  return estimator.get_quote(p_company, p_quote_id);\nend $$;\nrevoke all on function estimator.set_quote_status", "02"),
 ("a manager may set must_change_password", "core", "if not estimator.is_admin() then\n    raise exception 'Only an administrator can require a password change.'", "if false then\n    raise exception 'Only an administrator can require a password change.'", "04"),
 ("clear_must_change_password clears everybody", "core", "update estimator.profiles set must_change_password = false where user_id = auth.uid();", "update estimator.profiles set must_change_password = false;", "04"),
 ("v_pricelists price_count visible to a user", "masters", "case when estimator.can_see_cost()\n            then (select count(*) from estimator.pricelist_prices pp", "case when true\n            then (select count(*) from estimator.pricelist_prices pp", "04"),
 ("rounding by truncation (parity)", "quotes", "v_unit_sell := round(v_unit_cost * (100 + v_applied) / 100, 2);", "v_unit_sell := trunc(v_unit_cost * (100 + v_applied) / 100, 2);", "parity"),
 ("GST rate 0 turned into 18 (parity)", "quotes", "v_gst_rate := coalesce(v_set.gst_rate, 18);\n  end if;", "v_gst_rate := coalesce(nullif(v_set.gst_rate, 0), 18);\n  end if;", "parity"),
 ("a voided quote number is reused", "core", "do update set last_value = estimator.number_counters.last_value + 1, updated_at = clock_timestamp()\n  returning last_value into v;\n  return v;", "do update set last_value = estimator.number_counters.last_value + 0, updated_at = clock_timestamp()\n  returning last_value into v;\n  return v;", "02"),
 ("anon may call functions (revoke and final sweep removed)", "core", "revoke all on function estimator.people() from public, anon;", "", "01", ("dashboard", "revoke execute on all functions in schema estimator from public, anon;", "")),
 ("one live invoice per quote not enforced", "invoices_pos", "create unique index if not exists est_invoices_live_quote_key on estimator.invoices (quote_id) where void_at is null;", "", "03"),
 ("audit forging allowed", "core", "and action <> all (array['insert', 'update', 'delete', 'create_quote'", "and action <> all (array['zzz', 'create_quote_zzz'", "04"),
 ("user can read other users drafts", "quotes", "r_member || ' and user_id = auth.uid()',", "r_member,", "01"),

 # --- company isolation (db/tests/05_company_isolation.sql): ids of the OTHER company, archived company, empty start ---
 ("company-isolation: save_price_cells trusts the pricelist id", "masters", "if p_pricelist is not null and not exists (select 1 from estimator.pricelists where id = p_pricelist and company_id = p_company) then", "if false then", "05"),
 ("company-isolation: save_price_cells trusts brand / product ids", "masters", "if not exists (select 1 from estimator.brands where id = v_b and company_id = p_company)\n       or not exists (select 1 from estimator.products where id = v_p and company_id = p_company) then", "if false then", "05"),
 ("company-isolation: set_pricelist_customers trusts customer ids", "masters", "where c.id = x and c.company_id = p_company))", "where c.id = x))", "05"),
 ("company-isolation: delete_master deletes a brand by id only", "masters", "delete from estimator.brands where company_id = p_company and id = p_id;", "delete from estimator.brands where id = p_id;", "05"),
 ("company-isolation: record_payment trusts the invoice id", "invoices_pos", "select * into v from estimator.invoices where id = p_invoice_id and company_id = p_company for update;", "select * into v from estimator.invoices where id = p_invoice_id for update;", "05"),
 ("company-isolation: create_po_from_quote trusts the quote id", "invoices_pos", "select * into v_q from estimator.quotes where id = p_quote_id and company_id = p_company for update;\n  if not found then raise exception 'That quote no longer exists.' using errcode = 'PT404'; end if;\n  if v_q.status = 'void' then", "select * into v_q from estimator.quotes where id = p_quote_id for update;\n  if not found then raise exception 'That quote no longer exists.' using errcode = 'PT404'; end if;\n  if v_q.status = 'void' then", "05"),
 ("company-isolation: a quote accepts the pricelist of another company", "quotes", "if v_pl is not null and not exists (select 1 from estimator.pricelists where id = v_pl and company_id = p_company) then", "if false then", "05"),
 ("company-isolation: a quote accepts the template of another company", "quotes", "select t.name into v_tmpl_name from estimator.bom_templates t where t.id = v_tmpl_id and t.company_id = p_company;", "select t.name into v_tmpl_name from estimator.bom_templates t where t.id = v_tmpl_id;", "05"),
 ("company-isolation: save_quote writes into an archived company", "quotes", "if not estimator.is_active_user() or not (p_company = any (estimator.my_writable_company_ids())) then\n    raise exception 'You cannot change quotes of this company.' using errcode = 'PT403';\n  end if;\n  if p_input is null or jsonb_typeof(p_input) <> 'object' then\n    raise exception 'The quote is missing.' using errcode = 'PT400';\n  end if;\n\n  select * into v_set", "if not estimator.is_active_user() or not (p_company = any (estimator.my_company_ids())) then\n    raise exception 'You cannot change quotes of this company.' using errcode = 'PT403';\n  end if;\n  if p_input is null or jsonb_typeof(p_input) <> 'object' then\n    raise exception 'The quote is missing.' using errcode = 'PT400';\n  end if;\n\n  select * into v_set", "05"),
 ("company-isolation: pricelist assignment customer FK not composite", "customers", "foreign key (customer_id, company_id) references estimator.customers (id, company_id);", "foreign key (customer_id) references estimator.customers (id);", "05"),
 ("company-isolation: a row can be moved to another company", "core", "if new.company_id is distinct from old.company_id then", "if false then", "05"),
 ("company-isolation: a new company is born with a unit", "core", "insert into estimator.company_cost_settings (company_id) values (v_id);\n  return query", "insert into estimator.company_cost_settings (company_id) values (v_id);\n  insert into estimator.units (company_id, name) values (v_id, 'Nos');\n  return query", "05"),
 ("company-isolation: dashboard total counts every company", "dashboard", "'total', (select count(*) from estimator.quotes where company_id = p_company and status <> 'void'),", "'total', (select count(*) from estimator.quotes where status <> 'void'),", "05"),
 ("company-isolation: a membership removed in the middle still opens the company", "core", "else\n      coalesce((select array_agg(uc.company_id order by uc.company_id)\n                  from estimator.user_companies uc where uc.user_id = auth.uid()), '{}'::bigint[])", "else\n      coalesce((select array_agg(c.id order by c.id) from estimator.companies c), '{}'::bigint[])", "05"),
]


def main():
    flt = sys.argv[1] if len(sys.argv) > 1 else ""
    dbl.ensure_timezone_files()
    tmp = tempfile.mkdtemp(prefix="est-mut-")
    srv = pgserver.get_server(os.path.join(tmp, "data"), cleanup_mode="delete")
    migs = sorted(glob.glob(os.path.join(DB, "migrations", "2*.sql")))
    bad = 0
    try:
        for n, ent in enumerate(M):
            name, part, old, new, test = ent[:5]
            extra = ent[5] if len(ent) > 5 else None
            if flt and flt not in name:
                continue
            c = dbl.fresh_db(srv, f"mut{n}")
            applied_ok = True
            hit = False
            for m in migs:
                text = dbl.read(m)
                if extra and extra[0] in os.path.basename(m) and extra[1] in text:
                    text = text.replace(extra[1], extra[2])
                if part in os.path.basename(m) and old in text:
                    text = text.replace(old, new)
                    hit = True
                try:
                    c.execute(text)
                except Exception as e:  # noqa: BLE001
                    applied_ok = False
                    try:
                        c.execute("rollback")
                    except Exception:  # noqa: BLE001
                        pass
                    print(f"  ?? {name}: mutated migration did not apply: {str(e).splitlines()[0]}")
                    break
            if not hit:
                print(f"  ?? {name}: the text to mutate was not found - update tools/db-local-mutation.py")
                bad += 1
                continue
            if not applied_ok:
                bad += 1
                continue
            t = glob.glob(os.path.join(DB, "tests", test + "*.sql"))[0]
            ok, last, dt, err = dbl.run_file(c, t)
            failed = (not ok) or not (last and str(last[0][0]).startswith("PASS"))
            print(("  caught  " if failed else "  MISSED  ") + name + f"  (test {test}: " + ((err.splitlines()[0][:90] if err else "no PASS row")) + ")")
            if not failed:
                bad += 1
            c.close()
    finally:
        try:
            srv.cleanup()
        except Exception:  # noqa: BLE001
            pass
        shutil.rmtree(tmp, ignore_errors=True)
    print("\nMUTATION RESULT: " + ("every removed rule was caught by its test" if not bad else f"{bad} mutation(s) NOT caught"))
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
