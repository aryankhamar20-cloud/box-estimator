#!/usr/bin/env python3
"""
Syntax check of every SQL file of db/ with the real PostgreSQL parser (pglast = libpg_query). Nothing is executed and no
database is needed.

  UV_SYSTEM_CERTS=1 uv run --with pglast python tools/sql-parse.py

Checks the SQL grammar of every statement and, separately, the PL/pgSQL grammar of every function body.
(The stronger check is tools/db-local-test.py, which really runs the files on a throw-away local PostgreSQL.)
"""
import glob
import os
import sys

import pglast

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
files = sorted(glob.glob(os.path.join(ROOT, "db", "**", "*.sql"), recursive=True))
bad = 0
n_stmt = n_fn = 0
for f in files:
    rel = os.path.relpath(f, ROOT).replace("\\", "/")
    if rel.startswith("db/tests/src/") and os.path.basename(f).startswith(("_", "parity.body")):
        continue          # fragments, not complete files
    text = open(f, encoding="utf-8").read()
    if "@@" in text and "tests/src" in rel:
        continue
    try:
        tree = pglast.parse_sql(text)
        n_stmt += len(tree)
    except pglast.parser.ParseError as e:
        bad += 1
        print(f"SQL SYNTAX ERROR  {rel}: {e}")
        continue
    # PL/pgSQL bodies
    try:
        fns = pglast.parse_plpgsql(text)
        n_fn += len(fns)
    except Exception as e:  # noqa: BLE001
        bad += 1
        print(f"PL/pgSQL SYNTAX ERROR  {rel}: {e}")
        continue
    print(f"  ok  {rel}: {len(tree)} statements, {len(fns)} plpgsql blocks")
print(f"\n{len(files)} files, {n_stmt} statements, {n_fn} plpgsql function/do blocks parsed; {'ALL OK' if not bad else str(bad) + ' file(s) with errors'}")
sys.exit(1 if bad else 0)
