#!/usr/bin/env python3
"""
Proves tools/seed_demo.sql and tools/flush_demo.sql on a THROW-AWAY local PostgreSQL (pgserver, like tools/db-local-test.py).
Nothing here touches Supabase or any remote server.

  UV_SYSTEM_CERTS=1 uv run --with pgserver --with tzdata --with "psycopg[binary]" python tools/db-local-demo.py

What it shows
  1. the 7 migrations are applied; two "real" companies (MY SOLAR id 1, THELEX id 2 here) get data and their own document counters;
  2. seed_demo.sql creates "DEMO Company" with the expected rows; a second run refuses;
  3. numbers: Q-0001..Q-0007, INV/<FY>/0001..0002, PO/<FY>/0001 for the demo, and the counters of the other companies are UNCHANGED;
  4. money: every quote's totals re-computed independently from its lines; invoice amount = quote payable; one invoice paid (balance 0),
     one part-paid (balance = 60 %); purchase list lines = quote line qty x box qty, total = sum(qty x cost); costs = the price matrix;
  5. flush_demo.sql removes every row of the demo (audit_log included), refuses a wrong name, and leaves the other companies exactly as they were.
"""
import glob, importlib.util, os, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, ".."))
spec = importlib.util.spec_from_file_location("dbl", os.path.join(HERE, "db-local-test.py"))
dbl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dbl)
import pgserver  # noqa: E402

FAILS = []


def check(cond, label, extra=""):
    print(("  ok    " if cond else "  FAIL  ") + label + (("   " + str(extra)) if (extra and not cond) else ""))
    if not cond:
        FAILS.append(label)


def one(c, sql, args=None):
    r = c.execute(sql, args).fetchone()
    return r[0] if r else None


def rows(c, sql, args=None):
    return c.execute(sql, args).fetchall()


def snapshot(c, cid):
    """row counts of every table that points at estimator.companies, for one company"""
    out = {}
    for (t,) in rows(c, "select conrelid::regclass::text from pg_constraint where confrelid = 'estimator.companies'::regclass and contype = 'f' order by 1"):
        out[t] = one(c, f"select count(*) from {t} where company_id = %s", (cid,))
    return out


def run_sql(c, path):
    """The flush file ends with a check query that uses xpath/query_to_xml (fine on Supabase). The local server has no libxml, so the
    check query is cut off here (the harness counts the rows itself); the DO block, which is what removes the data, runs unchanged."""
    text = dbl.read(path)
    cut = text.find("-- Check (expected")
    if cut > 0 and path.endswith("flush_demo.sql"):
        text = text[:cut]
        path = os.path.join(tempfile.gettempdir(), "flush_demo_nocheck.sql")
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
    ok, last, dt, err = dbl.run_file(c, path)
    return ok, last, err


def main():
    dbl.ensure_timezone_files()
    tmp = tempfile.mkdtemp(prefix="est-demo-")
    srv = pgserver.get_server(os.path.join(tmp, "data"), cleanup_mode="delete")
    try:
        c = dbl.fresh_db(srv, "est_demo")
        migs = sorted(glob.glob(os.path.join(dbl.DB, "migrations", "2*.sql")))
        dbl.apply_all(c, migs, "migrations", False)

        # ---- a real-looking setup: one admin login, two real companies with their own counters and some data ----
        admin = "11111111-1111-4111-8111-111111111111"
        c.execute("insert into auth.users (id, email) values (%s, 'owner@example.test')", (admin,))
        c.execute("insert into estimator.profiles (user_id, email, full_name, role, is_active) values (%s, 'owner@example.test', 'Owner', 'admin', true)", (admin,))
        c.execute("insert into estimator.companies (name) values ('MY SOLAR POWER PVT LTD'), ('THELEX')")
        ms, th = [r[0] for r in rows(c, "select id from estimator.companies order by id")]
        for cid in (ms, th):
            c.execute("insert into estimator.company_settings (company_id, legal_name) select id, name from estimator.companies where id = %s", (cid,))
            c.execute("insert into estimator.company_cost_settings (company_id) values (%s)", (cid,))
            c.execute("insert into estimator.customers (company_id, name) values (%s, 'Real customer')", (cid,))
        c.execute("insert into estimator.number_counters (company_id, series, period, last_value) values (%s,'quote','Q',41),(%s,'invoice','2026-27',7),(%s,'po','2026-27',3),(%s,'quote','Q',5)", (ms, ms, ms, th))
        before = {cid: snapshot(c, cid) for cid in (ms, th)}
        counters_before = rows(c, "select company_id, series, period, last_value from estimator.number_counters where company_id in (%s,%s) order by 1,2,3", (ms, th))
        companies_before = rows(c, "select id, name, is_active from estimator.companies order by id")

        seed = os.path.join(HERE, "seed_demo.sql")
        flush = os.path.join(HERE, "flush_demo.sql")

        print("== seed_demo.sql")
        ok, last, err = run_sql(c, seed)
        check(ok, "the seed runs without an error", err)
        if not ok:
            return
        demo = one(c, "select id from estimator.companies where name = 'DEMO Company'")
        check(demo is not None and demo not in (ms, th), "a company named DEMO Company exists with its own id")
        cnt = lambda t: one(c, f"select count(*) from estimator.{t} where company_id = %s", (demo,))
        check(last and tuple(last[0][1:]) == (5, 8, 18, 3, 7, 2, 3, 1), "the check query of the file answers 5 customers, 8 products, 18 prices, 3 templates, 7 quotes, 2 invoices, 3 payments, 1 purchase list", last)
        check(cnt("quote_items") > 10 and cnt("quote_boms") >= 8 and cnt("po_items") >= 5, "quote lines, BOM boxes and purchase list lines exist")
        check(one(c, "select count(*) from estimator.audit_log where company_id = %s", (demo,)) > 20, "the log carries the demo's own rows")

        ok2, _, err2 = run_sql(c, seed)
        check(not ok2 and "already exists" in err2, "a second run refuses (the company already exists)", err2[:120])

        print("== numbers")
        qn = [r[0] for r in rows(c, "select qno from estimator.quotes where company_id = %s order by id", (demo,))]
        check(qn == ["Q-000%d" % i for i in range(1, 8)], "quotes are Q-0001 .. Q-0007", qn)
        st = [r[0] for r in rows(c, "select status from estimator.quotes where company_id = %s order by id", (demo,))]
        check(st == ["draft", "sent", "lost", "won", "invoiced", "invoiced", "sent"], "statuses: Draft, Sent, Lost, Won, Invoiced, Invoiced, Sent", st)
        inv = rows(c, "select invoice_no, amount from estimator.invoices where company_id = %s order by id", (demo,))
        fy = one(c, "select estimator.fy_of(estimator.today_ist())")
        check([r[0] for r in inv] == [f"INV/{fy}/0001", f"INV/{fy}/0002"], "invoices are INV/<FY>/0001 and 0002", inv)
        po = rows(c, "select po_no from estimator.purchase_orders where company_id = %s", (demo,))
        check([r[0] for r in po] == [f"PO/{fy}/0001"], "the purchase list is PO/<FY>/0001", po)
        check(rows(c, "select company_id, series, period, last_value from estimator.number_counters where company_id in (%s,%s) order by 1,2,3", (ms, th)) == counters_before, "the counters of MY SOLAR and THELEX are unchanged")
        check(rows(c, "select series, period, last_value from estimator.number_counters where company_id = %s order by 1,2", (demo,)) == [("invoice", fy, 2), ("po", fy, 1), ("quote", "Q", 7)], "the demo has its own counters", rows(c, "select series, period, last_value from estimator.number_counters where company_id = %s order by 1,2", (demo,)))

        print("== money")
        bad = rows(c, """
            select q.qno from estimator.quotes q
             where q.company_id = %s and (
                   q.taxable <> round(q.subtotal + q.freight + q.other_charges - q.discount_amount, 2)
                or q.gst_amount <> round(q.taxable * q.gst_rate / 100, 2)
                or q.grand_total <> q.taxable + q.gst_amount
                or q.payable <> q.grand_total + q.round_off
                or q.subtotal <> (select coalesce(sum(b.amount), 0) from estimator.quote_boms b where b.quote_id = q.id and b.company_id = q.company_id)
                or q.payable <= 0)""", (demo,))
        check(not bad, "every quote: taxable, GST, grand total, payable and BOM amounts add up", bad)
        bad = rows(c, """
            select b.id from estimator.quote_boms b where b.company_id = %s
             and b.amount <> round(b.qty * (select coalesce(sum(i.amount), 0) from estimator.quote_items i where i.quote_bom_id = b.id), 2)""", (demo,))
        check(not bad, "every BOM box: amount = box qty x the sum of its lines", bad)
        bad = rows(c, """
            select i.id from estimator.quote_items i join estimator.quote_item_costs c on c.quote_item_id = i.id
             where i.company_id = %s and c.unit_cost is distinct from (select p.unit_cost from estimator.prices p where p.company_id = i.company_id and p.product_id = i.product_id and p.brand_id = i.brand_id)""", (demo,))
        check(not bad, "every line's cost is the price matrix cost of its brand and product", bad)
        bad = rows(c, "select i.invoice_no from estimator.invoices i join estimator.quotes q on q.id = i.quote_id where i.company_id = %s and (i.amount <> q.payable or q.status <> 'invoiced')", (demo,))
        check(not bad, "each invoice amount = its quote's payable and the quote is Invoiced", bad)
        bal = rows(c, """
            select i.invoice_no, i.amount, coalesce((select sum(p.amount) from estimator.invoice_payments p where p.invoice_id = i.id), 0)
              from estimator.invoices i where i.company_id = %s order by i.id""", (demo,))
        check(bal[0][1] - bal[0][2] == 0, "invoice 1 is paid in full (balance 0)", bal[0])
        check(0 < bal[1][2] < bal[1][1] and abs(float(bal[1][1] - bal[1][2]) - float(bal[1][1]) * 0.6) < 0.02, "invoice 2 is part-paid (40 % paid, balance 60 %)", bal[1])
        pol = rows(c, """
            select o.po_no, (select count(*) from estimator.po_items i where i.po_id = o.id), (select coalesce(sum(i.qty * i.unit_cost), 0) from estimator.po_items i where i.po_id = o.id)
              from estimator.purchase_orders o where o.company_id = %s""", (demo,))
        expect = one(c, """
            select coalesce(sum(i.qty * b.qty * k.unit_cost), 0) from estimator.quote_items i
              join estimator.quote_boms b on b.id = i.quote_bom_id join estimator.quote_item_costs k on k.quote_item_id = i.id
             where i.company_id = %s and i.quote_id = (select id from estimator.quotes where company_id = %s and qno = 'Q-0004')""", (demo, demo))
        check(pol[0][1] == 5 and abs(float(pol[0][2]) - float(expect)) < 0.01, "the purchase list has the 5 grouped lines and its total = quote qty x box qty x cost", (pol, expect))
        mine = one(c, "select count(*) from estimator.quote_items where company_id = %s", (ms,))
        check(mine == 0, "nothing was written into MY SOLAR (no quote lines)")
        check(rows(c, "select id, name, is_active from estimator.companies where id in (%s,%s) order by id", (ms, th)) == [r for r in companies_before], "MY SOLAR and THELEX rows are unchanged")
        check({cid: snapshot(c, cid) for cid in (ms, th)} == before, "every table: the row counts of MY SOLAR and THELEX are unchanged after the seed")

        print("== flush_demo.sql")
        c.execute("update estimator.companies set name = 'Not the demo' where id = %s", (demo,))
        ok3, _, err3 = run_sql(c, flush)
        check(not ok3 and "found 0" in err3, "with no company named DEMO Company the flush aborts", err3[:120])
        c.execute("update estimator.companies set name = 'DEMO Company' where id = %s", (demo,))
        ok4, last4, err4 = run_sql(c, flush)
        check(ok4, "the flush runs without an error", err4)
        check(one(c, "select count(*) from estimator.companies where name = 'DEMO Company'") == 0, "the demo company row is gone")
        left = {t: n for t, n in snapshot(c, demo).items() if n}
        check(not left, "no row with the demo's company_id is left in any table (audit_log included)", left)
        check({cid: snapshot(c, cid) for cid in (ms, th)} == before, "MY SOLAR and THELEX: every table keeps exactly its row count")
        check(rows(c, "select company_id, series, period, last_value from estimator.number_counters where company_id in (%s,%s) order by 1,2,3", (ms, th)) == counters_before, "their counters are unchanged")
        ok5, _, err5 = run_sql(c, flush)
        check(not ok5 and "found 0" in err5, "a second flush aborts cleanly (nothing to remove)", err5[:100])
        ok6, last6, err6 = run_sql(c, seed)
        check(ok6 and one(c, "select count(*) from estimator.quotes where company_id = (select id from estimator.companies where name = 'DEMO Company')") == 7, "the seed can run again after a flush", err6)
        qn2 = [r[0] for r in rows(c, "select qno from estimator.quotes where company_id = (select id from estimator.companies where name = 'DEMO Company') order by id")]
        check(qn2 == ["Q-000%d" % i for i in range(1, 8)], "and the numbers start again at Q-0001 (the counters went with the demo)", qn2)
    finally:
        try:
            srv.cleanup()
        except Exception:  # noqa: BLE001
            pass
    print("\nRESULT: " + ("PASS" if not FAILS else "FAIL (%d)" % len(FAILS)))
    sys.exit(1 if FAILS else 0)


if __name__ == "__main__":
    main()
