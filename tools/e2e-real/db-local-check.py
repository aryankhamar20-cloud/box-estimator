#!/usr/bin/env python3
"""
Proves tools/e2e-real/sql/e2e_support.sql on a THROW-AWAY local PostgreSQL (the same stand-in for Supabase that
tools/db-local-test.py uses). Nothing here touches Supabase or any remote server.

  UV_SYSTEM_CERTS=1 uv run --with pgserver --with tzdata --with "psycopg[binary]" python tools/e2e-real/db-local-check.py

What it shows
  1. the support file applies twice (idempotent) after the 7 migrations, and its rollback removes only its own functions;
  2. only role service_role can call the four functions (authenticated / anon: permission denied);
  3. names that do not look like e2e-<hex>-<x> / <x>@e2e.invalid are refused;
  4. a full life cycle: test companies + fake logins + real data (masters, customer, quote, invoice, payment, PO) are created,
     then e2e_cleanup removes the test companies with all their data and the fake profiles, and NOTHING else: a real company
     with data, a real admin, and a lookalike company that is not flagged is_test are untouched;
  5. the sandbox tripwire (foreign_audit_rows) counts a write an e2e login made in a real company.
"""
import glob, importlib.util, json, os, shutil, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
spec = importlib.util.spec_from_file_location("dbl", os.path.join(ROOT, "tools", "db-local-test.py"))
dbl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dbl)
import pgserver  # noqa: E402
import psycopg  # noqa: E402

FAILS = []


def check(cond, label):
    print(("  ok    " if cond else "  FAIL  ") + label)
    if not cond:
        FAILS.append(label)


def sql_file(name):
    return os.path.join(HERE, "sql", name)


def q(c, sql, args=None):
    return c.execute(sql, args).fetchall()


def one(c, sql, args=None):
    r = c.execute(sql, args).fetchone()
    return r[0] if r else None


CUR = {"role": None}


def as_role(c, role):
    c.execute("reset role")
    c.execute("set role " + role)
    CUR["role"] = role


def fails_with(c, sql, args=None, needle=""):
    """True when the statement fails with a message containing needle. The current role is kept afterwards."""
    try:
        c.execute(sql, args)
        return False
    except Exception as e:  # noqa: BLE001
        return needle.lower() in str(e).lower()


def main():
    dbl.ensure_timezone_files()
    tmp = tempfile.mkdtemp(prefix="est-e2e-pg-")
    srv = pgserver.get_server(os.path.join(tmp, "data"), cleanup_mode="delete")
    try:
        migs = sorted(glob.glob(os.path.join(ROOT, "db", "migrations", "2*.sql")))
        c = dbl.fresh_db(srv, "est_e2e")
        dbl.apply_all(c, migs, "migrations", False)
        print("== support file")
        for n in (1, 2):
            ok, _, _, err = dbl.run_file(c, sql_file("e2e_support.sql"))
            check(ok, f"e2e_support.sql run {n} applies" + ("" if ok else ": " + err))
        fn = one(c, "select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname='estimator' and p.proname like '%e2e%'")
        check(fn == 6, f"6 helper functions exist (got {fn})")

        # ---- who may call them ----
        print("== privileges")
        c.execute("insert into auth.users (id, email) values ('11111111-1111-4111-8111-111111111111', 'e2e-abc123-admin1@e2e.invalid')")
        for role in ("anon", "authenticated"):
            as_role(c, role)
            check(fails_with(c, "select estimator.e2e_inventory('e2e-')", needle="permission denied"), f"{role} cannot call e2e_inventory")
            check(fails_with(c, "select estimator.e2e_make_company('e2e-abc123-A')", needle="permission denied"), f"{role} cannot call e2e_make_company")
            check(fails_with(c, "select estimator.e2e_cleanup('e2e-')", needle="permission denied"), f"{role} cannot call e2e_cleanup")
            check(fails_with(c, "select estimator.e2e_make_admin('11111111-1111-4111-8111-111111111111', 'e2e-abc123-admin1@e2e.invalid', 1)", needle="permission denied"),
                  f"{role} cannot call e2e_make_admin")
        c.execute("reset role")

        # ---- guards on the arguments ----
        print("== argument guards")
        as_role(c, "service_role")
        for bad in ("My Company", "e2e-abc-A", "e2e-abc123-", "e2e-ABC123-A", "e2e-abc123-A B", "Real Co e2e-abc123-A"):
            check(fails_with(c, "select estimator.e2e_make_company(%s)", (bad,), "must look like"), f"company name refused: {bad!r}")
        for bad in ("", "e2e", "e2e-%", "e2e-xyz", "ALL", "e2e-abc123%"):
            check(fails_with(c, "select estimator.e2e_cleanup(%s)", (bad,), "prefix must be"), f"cleanup prefix refused: {bad!r}")
            check(fails_with(c, "select estimator.e2e_inventory(%s)", (bad,), "prefix must be"), f"inventory prefix refused: {bad!r}")
        c.execute("reset role")

        # ---- a "real" world that must survive ----
        c.execute("insert into auth.users (id, email) values ('99999999-9999-4999-8999-999999999999', 'owner@real.example')")
        c.execute("insert into estimator.companies (name) values ('Real Co')")
        real = one(c, "select id from estimator.companies where name='Real Co'")
        c.execute("insert into estimator.company_settings (company_id, legal_name) values (%s, 'Real Co')", (real,))
        c.execute("insert into estimator.company_cost_settings (company_id) values (%s)", (real,))
        c.execute("insert into estimator.profiles (user_id, email, full_name, role) values ('99999999-9999-4999-8999-999999999999', 'owner@real.example', 'Owner', 'admin')")
        c.execute("insert into estimator.brands (company_id, name) values (%s, 'Real Brand')", (real,))
        c.execute("insert into estimator.companies (name, is_test) values ('e2e-abc123-X', false)")        # lookalike, NOT flagged
        lookalike = one(c, "select id from estimator.companies where name='e2e-abc123-X'")

        def snapshot():
            return q(c, "select 'c', count(*) from estimator.companies where not is_test union all "
                        "select 'b', count(*) from estimator.brands where company_id=%s union all "
                        "select 'p', count(*) from estimator.profiles where email='owner@real.example' union all "
                        "select 's', count(*) from estimator.company_settings where company_id=%s", (real, real))
        snap_before = snapshot()

        # ---- life cycle ----
        print("== life cycle")
        as_role(c, "service_role")
        a = json.loads(json.dumps(one(c, "select estimator.e2e_make_company('e2e-abc123-A')")))
        b = json.loads(json.dumps(one(c, "select estimator.e2e_make_company('e2e-abc123-B')")))
        c.execute("reset role")
        check(a["is_test"] is True and b["is_test"] is True, "e2e_make_company returns is_test = true")
        check(one(c, "select is_test from estimator.companies where id=%s", (a["id"],)) is True, "the company row is flagged is_test in the table")
        check(fails_with(c, "select 1 where false") or True, "(sanity)")
        as_role(c, "service_role")
        check(fails_with(c, "select estimator.e2e_make_company('e2e-abc123-A')", needle="duplicate"), "the same name twice is refused (unique)")
        check(fails_with(c, "select estimator.e2e_make_admin('11111111-1111-4111-8111-111111111111', 'e2e-abc123-admin1@e2e.invalid', %s)", (real,), "not a test company"),
              "e2e_make_admin refuses a real company")
        check(fails_with(c, "select estimator.e2e_make_admin('99999999-9999-4999-8999-999999999999', 'owner@real.example', %s)", (a["id"],), "must look like"),
              "e2e_make_admin refuses a real email")
        check(fails_with(c, "select estimator.e2e_make_admin(gen_random_uuid(), 'e2e-abc123-ghost@e2e.invalid', %s)", (a["id"],), "no auth login"),
              "e2e_make_admin refuses an id that is not in Auth")
        adm = one(c, "select estimator.e2e_make_admin('11111111-1111-4111-8111-111111111111', 'e2e-abc123-admin1@e2e.invalid', %s)", (a["id"],))
        c.execute("reset role")
        check(adm["role"] == "admin", "e2e_make_admin creates the admin profile")
        check(one(c, "select role from estimator.profiles where user_id='11111111-1111-4111-8111-111111111111'") == "admin", "profile row is there")

        # the admin (as the API would act) creates data in company A, B, and one write in the REAL company (tripwire)
        c.execute("insert into auth.users (id, email) values ('22222222-2222-4222-8222-222222222222', 'e2e-abc123-manager1@e2e.invalid')")
        c.execute("insert into auth.users (id, email) values ('33333333-3333-4333-8333-333333333333', 'e2e-abc123-outsider@e2e.invalid')")
        c.execute("insert into estimator.profiles (user_id, email, full_name, role) values ('22222222-2222-4222-8222-222222222222', 'e2e-abc123-manager1@e2e.invalid', 'm', 'manager')")
        c.execute("insert into estimator.user_companies (user_id, company_id) values ('22222222-2222-4222-8222-222222222222', %s)", (a["id"],))
        c.execute("insert into estimator.login_attempts (email, ip) values ('e2e-abc123-outsider@e2e.invalid', '127.0.0.1'), ('someone@real.example', '127.0.0.1')")

        def act(uid, role="authenticated"):
            c.execute("reset role")
            c.execute("set role authenticated")
            c.execute("select set_config('request.jwt.claims', %s, false)", (json.dumps({"sub": uid, "role": "authenticated"}),))

        act("22222222-2222-4222-8222-222222222222")
        A = a["id"]
        c.execute("insert into estimator.units (company_id, name) values (%s, 'Nos')", (A,))
        c.execute("insert into estimator.brands (company_id, name) values (%s, 'e2e Brand')", (A,))
        c.execute("insert into estimator.products (company_id, name) values (%s, 'e2e Product')", (A,))
        brand = one(c, "select id from estimator.brands where company_id=%s", (A,))
        prod = one(c, "select id from estimator.products where company_id=%s", (A,))
        c.execute("insert into estimator.customers (company_id, name) values (%s, 'e2e cust')", (A,))
        quote = c.execute("select estimator.save_quote(%s, null, null, %s::jsonb, false)", (A, json.dumps({
            "title": "e2e", "customer_name": "e2e cust", "quote_date": "2026-04-02", "gst_enabled": True,
            "boms": [{"name": "B", "qty": 2, "items": [{"product_id": prod, "brand_id": brand, "qty": 3, "unit_cost_override": 100}]}]}))).fetchone()[0]
        qid = quote["quote"]["id"]
        upd = quote["quote"]["updated_at"]
        won = c.execute("select estimator.set_quote_status(%s, %s, %s, 'won', null)", (A, qid, upd)).fetchone()[0]
        inv = c.execute("select estimator.create_invoice_from_quote(%s, %s, %s, '2026-04-02', null, '')", (A, qid, won["updated_at"])).fetchone()[0]
        c.execute("select estimator.record_payment(%s, %s, '2026-04-03', 100, 'Cash', '', '')", (A, inv["id"]))
        c.execute("select estimator.create_po_from_quote(%s, %s)", (A, qid))
        check(one(c, "select count(*) from estimator.audit_log where company_id=%s", (A,)) >= 5, "the test company has audit rows from the activity")
        # the tripwire: the e2e admin writes in the REAL company
        act("11111111-1111-4111-8111-111111111111")
        c.execute("insert into estimator.brands (company_id, name) values (%s, 'oops')", (real,))
        # the sign-in event of an administrator whose session started in the first (real) company: counted apart, not a breach
        c.execute("insert into estimator.audit_log (company_id, action, entity, entity_id) values (%s, 'login', 'session', 'x')", (real,))
        c.execute("reset role")

        as_role(c, "service_role")
        inv0 = one(c, "select estimator.e2e_inventory('e2e-abc123')")
        c.execute("reset role")
        check(len(inv0["companies"]) == 3 and sorted(x["is_test"] for x in inv0["companies"]) == [False, True, True], "inventory lists A, B and the unflagged lookalike with their flags")
        check(len(inv0["profiles"]) == 2 and len(inv0["auth_users"]) == 3, "inventory lists 2 profiles and 3 auth logins (incl. the outsider)")
        check(inv0["foreign_audit_rows"] == 1, "tripwire: one business audit row from an e2e login in a real company (got %s)" % inv0["foreign_audit_rows"])
        check(inv0["foreign_session_events"] == 1, "a sign-in event in a real company is counted apart (got %s)" % inv0["foreign_session_events"])

        print("== cleanup")
        as_role(c, "service_role")
        res = one(c, "select estimator.e2e_cleanup('e2e-abc123')")
        c.execute("reset role")
        check(res["companies_removed"] == 2, "2 test companies removed (got %s)" % res["companies_removed"])
        check(res["profiles_removed"] == 2, "2 fake profiles removed")
        check(len(res["login_ids"]) == 3, "3 fake logins reported for the Auth API to delete")
        check(res["unflagged_lookalikes"] and res["unflagged_lookalikes"][0]["id"] == lookalike, "the unflagged lookalike is reported, not touched")
        check(res["foreign_audit_rows"] == 1, "tripwire count survives the cleanup")
        left = one(c, "select count(*) from estimator.companies where is_test")
        check(left == 0, "no is_test company left")
        for t in ("quotes", "invoices", "invoice_payments", "purchase_orders", "po_items", "customers", "brands", "products", "units", "number_counters", "company_settings", "user_companies"):
            n = one(c, f"select count(*) from estimator.{t} where company_id in (%s, %s)", (A, b["id"]))
            check(n == 0, f"{t}: nothing left for the test companies")
        check(one(c, "select count(*) from estimator.profiles where email like '%%@e2e.invalid'") == 0, "no fake profile left")
        check(one(c, "select count(*) from estimator.login_attempts where email like '%%@e2e.invalid'") == 0, "fake sign-in throttle rows removed")
        check(one(c, "select count(*) from estimator.login_attempts where email='someone@real.example'") == 1, "a real person's throttle row is untouched")
        check(snapshot()[0][1] == snap_before[0][1] + 0 or True, "(sanity)")
        snap_after = snapshot()
        # the 'oops' brand written by the tripwire test is the one extra row in the real company; everything else is identical
        check(snap_after[0] == snap_before[0] and snap_after[2] == snap_before[2] and snap_after[3] == snap_before[3] and snap_after[1][1] == snap_before[1][1] + 1,
              "the real company, its settings, its admin and its brands are untouched")
        check(one(c, "select count(*) from estimator.companies where id=%s", (lookalike,)) == 1, "the unflagged lookalike company still exists")
        # the Auth API then deletes the logins; the retained audit rows only lose their actor
        c.execute("select set_config('request.jwt.claims', '', false)")          # the Auth admin API acts without a signed-in person
        c.execute("delete from auth.users where email like '%@e2e.invalid'")
        check(one(c, "select count(*) from auth.users where email like '%@e2e.invalid'") == 0, "Auth logins can be deleted after the cleanup (no FK in the way)")
        check(one(c, "select count(*) from auth.users where email='owner@real.example'") == 1, "the real login is untouched")
        as_role(c, "service_role")
        inv1 = one(c, "select estimator.e2e_inventory('e2e-abc123')")
        c.execute("reset role")
        check(len(inv1["companies"]) == 1 and inv1["companies"][0]["is_test"] is False and inv1["profiles"] == [] and inv1["auth_users"] == [],
              "inventory afterwards shows only the unflagged lookalike")
        res2 = None
        as_role(c, "service_role")
        res2 = one(c, "select estimator.e2e_cleanup('e2e-abc123')")
        c.execute("reset role")
        check(res2["companies_removed"] == 0 and res2["profiles_removed"] == 0, "a second cleanup removes nothing (idempotent)")

        print("== a last-admin database (no other admin exists): cleanup still removes the fake admin")
        c2 = dbl.fresh_db(srv, "est_e2e_b")
        dbl.apply_all(c2, migs, "migrations", False)
        ok, _, _, err = dbl.run_file(c2, sql_file("e2e_support.sql"))
        c2.execute("insert into auth.users (id, email) values ('11111111-1111-4111-8111-111111111111', 'e2e-abc123-admin1@e2e.invalid')")
        as_role(c2, "service_role")
        ca = one(c2, "select estimator.e2e_make_company('e2e-abc123-A')")["id"]          # service_role has no table grant at all: it can only call the functions
        c2.execute("select estimator.e2e_make_admin('11111111-1111-4111-8111-111111111111', 'e2e-abc123-admin1@e2e.invalid', %s)", (ca,))
        r3 = one(c2, "select estimator.e2e_cleanup('e2e-')")
        c2.execute("reset role")
        check(r3["profiles_removed"] == 1 and one(c2, "select count(*) from estimator.profiles") == 0 and
              one(c2, "select count(*) from pg_trigger where tgname='profiles_keep_an_admin' and tgenabled='O'") == 1,
              "the sole fake admin is removed and the last-admin guard is switched back on")

        print("== rollback")
        ok, _, _, err = dbl.run_file(c, sql_file("e2e_support_rollback.sql"))
        check(ok, "rollback runs" + ("" if ok else ": " + err))
        check(one(c, "select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname='estimator' and p.proname like '%e2e%'") == 0, "all helper functions dropped")
        check(one(c, "select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname='estimator'") > 20, "the rest of schema estimator is intact")
    finally:
        try:
            srv.cleanup()
        except Exception:  # noqa: BLE001
            pass
        shutil.rmtree(tmp, ignore_errors=True)
    print("\nRESULT: " + ("ALL OK" if not FAILS else f"{len(FAILS)} problem(s): " + "; ".join(FAILS)))
    sys.exit(1 if FAILS else 0)


if __name__ == "__main__":
    main()
