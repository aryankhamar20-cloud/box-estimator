#!/usr/bin/env python3
"""
Run the Box Estimator SQL (db/migrations, db/rollback, db/tests) on a THROW-AWAY local
PostgreSQL started by `pgserver` in a temporary folder. Nothing here touches Supabase or any
remote server: the database listens on 127.0.0.1 only and is deleted at the end.

  UV_SYSTEM_CERTS=1 uv run --with pgserver --with tzdata --with "psycopg[binary]" python tools/db-local-test.py [options]

Options
  --keep          do not stop at the first failing step (report all)
  --only STEP     run just: migrations | tests | rollback | concurrency
  --test NAME     with tests: run only db/tests/NAME*.sql
"""
import argparse, glob, os, shutil, sys, tempfile, time

import pgserver
import psycopg

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DB = os.path.join(ROOT, "db")


def ensure_timezone_files():
    """The Windows build inside pgserver ships no time zone database; copy the one of the `tzdata` package.
    (Real Supabase has it. Only needed for this local throw-away server.)"""
    share = os.path.join(os.path.dirname(pgserver.__file__), "pginstall", "share", "postgresql")
    dst = os.path.join(share, "timezone")
    if os.path.isdir(dst) and os.path.exists(os.path.join(dst, "Asia", "Kolkata")):
        return
    try:
        import tzdata
    except ImportError:
        print("note: package tzdata missing; time zone dependent checks will fail (uv run --with tzdata)")
        return
    src = os.path.join(os.path.dirname(tzdata.__file__), "zoneinfo")
    shutil.copytree(src, dst, dirs_exist_ok=True)


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def connect(uri, dbname):
    base = uri.rsplit("/", 1)[0]
    return psycopg.connect(f"{base}/{dbname}", autocommit=True)


def run_file(conn, path):
    """Run a whole file; returns (ok, rows of the last result set that had rows, seconds, error)."""
    t = time.time()
    sql = read(path)
    try:
        cur = conn.execute(sql)
        last = None
        while True:
            if cur.description:
                last = cur.fetchall()
            if not cur.nextset():
                break
        return True, last, time.time() - t, ""
    except Exception as e:  # noqa: BLE001
        try:
            conn.execute("rollback")
        except Exception:  # noqa: BLE001
            pass
        return False, None, time.time() - t, str(e).strip()


def fresh_db(srv, name):
    admin = psycopg.connect(srv.get_uri(), autocommit=True)
    admin.execute(f'drop database if exists "{name}" with (force)')
    admin.execute(f'create database "{name}"')
    admin.close()
    c = connect(srv.get_uri(), name)
    ok, _, _, err = run_file(c, os.path.join(DB, "local", "00_supabase_stub.sql"))
    if not ok:
        raise SystemExit("stub failed: " + err)
    return c


def apply_all(c, files, label, keep):
    bad = 0
    print("== " + label)
    for m in files:
        ok, _, dt, err = run_file(c, m)
        print(("  ok   " if ok else "  FAIL ") + os.path.basename(m) + f"  {dt:.2f}s")
        if not ok:
            print("       " + err.replace("\n", "\n       "))
            bad += 1
            if not keep:
                raise SystemExit(1)
    return bad


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--keep", action="store_true")
    ap.add_argument("--only")
    ap.add_argument("--test")
    a = ap.parse_args()
    ensure_timezone_files()
    tmp = tempfile.mkdtemp(prefix="est-pg-")
    srv = pgserver.get_server(os.path.join(tmp, "data"), cleanup_mode="delete")
    fails = 0
    try:
        migs = sorted(glob.glob(os.path.join(DB, "migrations", "2*.sql")))
        rbs = sorted(glob.glob(os.path.join(DB, "rollback", "2*.sql")), reverse=True)
        c = fresh_db(srv, "est_main")
        fails += apply_all(c, migs, "migrations, first run", a.keep)
        fails += apply_all(c, migs, "migrations, second run (idempotent)", a.keep)

        if a.only in (None, "tests"):
            print("== tests")
            pat = (a.test or "") + "*.sql"
            for t in sorted(glob.glob(os.path.join(DB, "tests", pat))):
                if os.path.basename(t) == "cleanup.sql":
                    continue
                ok, last, dt, err = run_file(c, t)
                res = (last[0][0] if last and last[0] else "")
                good = ok and str(res).startswith("PASS")
                print(("  PASS " if good else "  FAIL ") + os.path.basename(t) + f"  {dt:.2f}s  {res if ok else ''}")
                if not good:
                    fails += 1
                    print("       " + (err or "no PASS row returned").replace("\n", "\n       "))
                    if not a.keep:
                        raise SystemExit(1)
            left = c.execute("select (select count(*) from estimator.companies), (select count(*) from auth.users)").fetchone()
            print(f"  left behind: companies={left[0]} auth.users={left[1]} (both must be 0)")
            if tuple(left) != (0, 0):
                fails += 1

        if a.only in (None, "rollback"):
            print("== rollback scripts (reverse order) on a fresh database")
            c2 = fresh_db(srv, "est_rb")
            for m in migs:
                ok, _, _, err = run_file(c2, m)
                if not ok:
                    print("  migration failed: " + err)
                    fails += 1
            for r in rbs:
                ok, _, dt, err = run_file(c2, r)
                print(("  ok   " if ok else "  FAIL ") + os.path.basename(r) + f"  {dt:.2f}s")
                if not ok:
                    print("       " + err.replace("\n", "\n       "))
                    fails += 1
            n = c2.execute("select count(*) from pg_namespace where nspname='estimator'").fetchone()[0]
            print(f"  schema estimator after all rollbacks: {n} (must be 0)")
            fails += 1 if n else 0
            # migrations must apply again after a full rollback
            bad = apply_all(c2, migs, "migrations again after rollback", a.keep)
            fails += bad
            c3 = fresh_db(srv, "est_drop")
            for m in migs:
                run_file(c3, m)
            ok, _, _, err = run_file(c3, os.path.join(DB, "rollback", "drop_estimator_all.sql"))
            n = c3.execute("select count(*) from pg_namespace where nspname='estimator'").fetchone()[0]
            print(f"  drop_estimator_all: ok={ok} schema_left={n}")
            if not ok or n:
                fails += 1
                print(err)

        if a.only in (None, "cleanup"):
            print("== cleanup.sql after a test that was not rolled back")
            c5 = fresh_db(srv, "est_clean")
            for m in migs:
                run_file(c5, m)
            tmpt = os.path.join(tempfile.gettempdir(), "test_no_rollback.sql")
            with open(tmpt, "w", encoding="utf-8") as fh:
                fh.write(read(os.path.join(DB, "tests", "03_invoices_payments_po.sql")).replace(chr(10) + "rollback;" + chr(10), chr(10) + "commit;" + chr(10)))
            ok, last, _, err = run_file(c5, tmpt)
            n1 = c5.execute("select (select count(*) from estimator.companies), (select count(*) from auth.users)").fetchone()
            ok2, _, _, err2 = run_file(c5, os.path.join(DB, "tests", "cleanup.sql"))
            n2 = c5.execute("select (select count(*) from estimator.companies), (select count(*) from auth.users), (select count(*) from estimator.audit_log), (select count(*) from estimator.profiles)").fetchone()
            good = ok and ok2 and n1[0] >= 2 and tuple(n2) == (0, 0, 0, 0)
            print(f"  leftovers before {tuple(n1)}, after cleanup {tuple(n2)} (want 0,0,0,0): " + ("ok" if good else "FAIL " + err + err2))
            fails += 0 if good else 1

        if a.only in (None, "bootstrap"):
            print("== bootstrap/first_admin.sql")
            c4 = fresh_db(srv, "est_boot")
            for m in migs:
                run_file(c4, m)
            c4.execute("insert into auth.users (id, email) values (gen_random_uuid(), 'Owner@Boot.test')")
            tpl = read(os.path.join(DB, "bootstrap", "first_admin.sql"))

            def snap():
                return c4.execute("select (select count(*) from estimator.profiles), (select count(*) from estimator.companies), "
                                  "(select count(*) from estimator.company_settings), (select count(*) from estimator.number_counters)").fetchone()
            tmpf = os.path.join(tempfile.gettempdir(), "first_admin_test.sql")
            def run_sql(sql):
                with open(tmpf, "w", encoding="utf-8") as fh:
                    fh.write(sql)
                return run_file(c4, tmpf)
            ok, _, _, err = run_sql(tpl)
            print("  unreplaced placeholders refused: " + ("ok" if (not ok and "Replace __ADMIN_EMAIL__" in err and snap() == (0, 0, 0, 0)) else "FAIL " + err))
            fails += 0 if (not ok and snap() == (0, 0, 0, 0)) else 1
            ok, _, _, err = run_sql(tpl.replace("__ADMIN_EMAIL__", "nobody@boot.test").replace("__COMPANY_NAME__", "Boot Co"))
            good = (not ok) and "no Supabase login" in err and snap() == (0, 0, 0, 0)
            print("  unknown e-mail refused, nothing changed: " + ("ok" if good else "FAIL " + err))
            fails += 0 if good else 1
            sql = tpl.replace("__ADMIN_EMAIL__", "owner@boot.test").replace("__COMPANY_NAME__", "Boot Co")
            ok, rows, _, err = run_sql(sql)
            s1 = snap()
            good = ok and s1 == (1, 1, 1, 3)
            print(f"  first run: ok={ok} profiles/companies/settings/counters={s1} (want 1,1,1,3) " + ("ok" if good else "FAIL " + err))
            fails += 0 if good else 1
            ok, rows, _, err = run_sql(sql)
            good = ok and snap() == s1
            print("  second run changes nothing: " + ("ok" if good else "FAIL " + err))
            fails += 0 if good else 1
            role = c4.execute("select role, is_active from estimator.profiles").fetchone()
            print(f"  profile {role} (want admin, True)")
            fails += 0 if tuple(role) == ("admin", True) else 1
            ok, rows, _, err = run_sql(tpl.replace("__ADMIN_EMAIL__", "OWNER@boot.test").replace("__COMPANY_NAME__", "boot co"))
            good = ok and snap() == s1
            print("  other spelling of the same e-mail / company name changes nothing: " + ("ok" if good else "FAIL " + err))
            fails += 0 if good else 1

        if a.only in (None, "concurrency"):
            sys.path.insert(0, os.path.dirname(__file__))
            import importlib.util
            spec = importlib.util.spec_from_file_location("conc", os.path.join(os.path.dirname(__file__), "db-local-concurrency.py"))
            conc = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(conc)
            fails += conc.run(srv, migs, fresh_db, run_file)
    finally:
        try:
            srv.cleanup()
        except Exception:  # noqa: BLE001
            pass
        shutil.rmtree(tmp, ignore_errors=True)
    print("\nRESULT: " + ("ALL OK" if not fails else f"{fails} problem(s)"))
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
