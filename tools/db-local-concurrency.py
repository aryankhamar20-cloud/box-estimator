"""
Concurrency checks for Box Estimator numbering and locks, on the THROW-AWAY local PostgreSQL started by
tools/db-local-test.py (loaded by it; not run on its own). Real parallel connections, real commits.

 * 30 parallel save_quote calls          -> 30 distinct, consecutive quote numbers, none missing
 * 20 parallel create_invoice calls       -> invoice numbers 0001..0020, gapless
 * 2 parallel invoices for the SAME quote -> exactly one succeeds
 * 8 parallel payments on one invoice     -> the total never exceeds the invoice amount
 * 2 saves with the same updated_at       -> exactly one wins (409 for the other)
 * 2 admins demoting each other at once   -> one active admin remains
"""
import json
import threading
import uuid

import psycopg

N_QUOTES = 30
N_INVOICES = 20


def run(srv, migs, fresh_db, run_file):
    print("== concurrency (real parallel connections)")
    c = fresh_db(srv, "est_conc")
    for m in migs:
        ok, _, _, err = run_file(c, m)
        if not ok:
            print("  migration failed: " + err)
            return 1
    uri = srv.get_uri()
    base = uri.rsplit("/", 1)[0] + "/est_conc"
    fails = 0

    mgr, adm1, adm2 = str(uuid.uuid4()), str(uuid.uuid4()), str(uuid.uuid4())
    for u, e in ((mgr, "mgr"), (adm1, "adm1"), (adm2, "adm2")):
        c.execute("insert into auth.users (id, email) values (%s, %s)", (u, e + "@conc.test"))
    c.execute("insert into estimator.profiles (user_id, email, role) values (%s, 'mgr@conc.test', 'manager'), (%s, 'adm1@conc.test', 'admin'), (%s, 'adm2@conc.test', 'admin')", (mgr, adm1, adm2))
    cid = c.execute("insert into estimator.companies (name) values ('CONC CO') returning id").fetchone()[0]
    c.execute("insert into estimator.company_settings (company_id, legal_name) values (%s, 'CONC CO')", (cid,))
    c.execute("insert into estimator.company_cost_settings (company_id) values (%s)", (cid,))
    c.execute("insert into estimator.user_companies (user_id, company_id) values (%s, %s)", (mgr, cid))
    b = c.execute("insert into estimator.brands (company_id, name) values (%s, 'B') returning id", (cid,)).fetchone()[0]
    p = c.execute("insert into estimator.products (company_id, name) values (%s, 'P') returning id", (cid,)).fetchone()[0]
    c.execute("insert into estimator.prices (company_id, brand_id, product_id, unit_cost) values (%s, %s, %s, 100)", (cid, b, p))
    quote_in = json.dumps({"title": "t", "customer_name": "c",
                           "boms": [{"qty": 1, "items": [{"product_id": p, "brand_id": b, "qty": 1}]}]})

    def one(sql, params):
        """one statement as the manager, in its own transaction (the claims are transaction-local)"""
        with c.transaction():
            as_user(c, mgr)
            return c.execute(sql, params).fetchone()[0]

    def as_user(conn, uid):
        conn.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps({"sub": uid, "role": "authenticated"}),))

    def parallel(n, fn):
        out = [None] * n
        barrier = threading.Barrier(n)

        def w(i):
            conn = psycopg.connect(base, autocommit=False)
            try:
                barrier.wait()
                out[i] = fn(conn, i)
                conn.commit()
            except Exception as e:  # noqa: BLE001
                conn.rollback()
                out[i] = e
            finally:
                conn.close()
        ts = [threading.Thread(target=w, args=(i,)) for i in range(n)]
        for t in ts:
            t.start()
        for t in ts:
            t.join()
        return out

    def check(label, cond, detail=""):
        nonlocal fails
        print(("  ok   " if cond else "  FAIL ") + label + ((" " + detail) if detail and not cond else ""))
        if not cond:
            fails += 1

    # 30 parallel quotes
    def mk(conn, i):
        as_user(conn, mgr)
        return conn.execute("select estimator.save_quote(%s, null, null, %s::jsonb)->'quote'->>'qno'", (cid, quote_in)).fetchone()[0]
    res = parallel(N_QUOTES, mk)
    nums = sorted(int(r[2:]) for r in res if isinstance(r, str))
    check(f"{N_QUOTES} parallel save_quote: distinct and consecutive", nums == list(range(1, N_QUOTES + 1)), str(res))

    # 20 parallel invoices (each for its own won quote)
    ids = []
    for i in range(N_INVOICES):
        q = json.loads(one("select estimator.save_quote(%s, null, null, %s::jsonb)::text", (cid, quote_in)))["quote"]
        won = one("select estimator.set_quote_status(%s, %s, %s, 'won')->>'updated_at'", (cid, q["id"], q["updated_at"]))
        ids.append((q["id"], won))

    def inv(conn, i):
        as_user(conn, mgr)
        return conn.execute("select estimator.create_invoice_from_quote(%s, %s, %s)->>'invoice_no'", (cid, ids[i][0], ids[i][1])).fetchone()[0]
    res = parallel(N_INVOICES, inv)
    seqs = sorted(int(r.rsplit("/", 1)[1]) for r in res if isinstance(r, str))
    check(f"{N_INVOICES} parallel create_invoice: numbers 1..{N_INVOICES}, no gap, no repeat", seqs == list(range(1, N_INVOICES + 1)), str(res))

    # the same quote twice
    q = json.loads(one("select estimator.save_quote(%s, null, null, %s::jsonb)::text", (cid, quote_in)))["quote"]
    won = one("select estimator.set_quote_status(%s, %s, %s, 'won')->>'updated_at'", (cid, q["id"], q["updated_at"]))

    def same(conn, i):
        as_user(conn, mgr)
        return conn.execute("select estimator.create_invoice_from_quote(%s, %s, %s)->>'invoice_no'", (cid, q["id"], won)).fetchone()[0]
    res = parallel(2, same)
    check("two parallel invoices for the same quote: exactly one succeeds", sum(isinstance(r, str) for r in res) == 1, str(res))
    n_inv = c.execute("select count(*) from estimator.invoices where company_id = %s", (cid,)).fetchone()[0]
    check("and the number is not burned: 21 invoices, numbers 1..21", n_inv == N_INVOICES + 1 and
          c.execute("select max(seq) from estimator.invoices where company_id = %s", (cid,)).fetchone()[0] == N_INVOICES + 1)

    # payments racing on one invoice (amount of the quote: 118)
    inv_id, amount = c.execute("select id, amount from estimator.invoices where company_id = %s limit 1", (cid,)).fetchone()

    def pay(conn, i):
        as_user(conn, mgr)
        return conn.execute("select estimator.record_payment(%s, %s, current_date, 30, 'Cash')->>'paid_amount'", (cid, inv_id)).fetchone()[0]
    res = parallel(8, pay)
    paid = c.execute("select coalesce(sum(amount), 0) from estimator.invoice_payments where invoice_id = %s", (inv_id,)).fetchone()[0]
    check("8 parallel payments of 30 on an invoice of %s: never above the amount" % amount, paid <= amount, "paid=%s" % paid)
    check("... and the accepted ones are exactly the ones that fit", int(paid) == 30 * (int(amount) // 30), "paid=%s" % paid)

    # two editors with the same updated_at
    q2 = json.loads(one("select estimator.save_quote(%s, null, null, %s::jsonb)::text", (cid, quote_in)))["quote"]
    edit = json.loads(quote_in)
    edit["title"] = "edited"
    edit["boms"][0]["id"] = q2["boms"][0]["id"]

    def ed(conn, i):
        as_user(conn, mgr)
        return conn.execute("select estimator.save_quote(%s, %s, %s, %s::jsonb)->'quote'->>'revision'", (cid, q2["id"], q2["updated_at"], json.dumps(edit))).fetchone()[0]
    res = parallel(2, ed)
    wins = [r for r in res if isinstance(r, str)]
    losers = [r for r in res if isinstance(r, Exception)]
    check("two saves with the same updated_at: one wins, one gets 409", len(wins) == 1 and len(losers) == 1 and getattr(losers[0], "sqlstate", "") == "PT409", str(res))

    # two admins demote each other at the same moment
    def demote(conn, i):
        me, other = (adm1, adm2) if i == 0 else (adm2, adm1)
        as_user(conn, me)
        return conn.execute("update estimator.profiles set role = 'manager' where user_id = %s", (other,)).rowcount
    res = parallel(2, demote)
    left = c.execute("select count(*) from estimator.profiles where role = 'admin' and is_active and email like '%%@conc.test'").fetchone()[0]
    check("two admins demoting each other: one active admin remains", left >= 1, "left=%s results=%s" % (left, res))

    c.close()
    return fails
