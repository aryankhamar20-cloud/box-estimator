#!/usr/bin/env python3
"""Fail if anything the web server can hand out (or an API answer) contains a key or a hint of one.

Adapted from MySolar 360's scripts/check_no_service_key.py. Two kinds of file are judged differently:

* BROWSER files (index.html, css/, js/, icons/ ... and every captured API response) must contain
  no key of any kind, no Supabase address and no name of the server configuration:
    - ``service_role``, ``sb_secret_...``, any JWT (``eyJ...`` three segments), ``SUPABASE_`` key names
    - ``estimator-config``, ``*.supabase.co/.in``, ``/rest/v1/``, ``/storage/v1/``, ``/auth/v1/``
* SERVER files (everything below a folder called ``api``) may name ``service_role`` and the config keys in
  comments and code, but must hold no secret VALUE: no ``sb_secret_...`` key, no JWT whose decoded
  payload says a role other than ``anon`` (or ``service_role`` in any segment), no private key block,
  and no file that looks like the server configuration with real values in it.

Everywhere (any file, any folder) these file NAMES fail the check: ``estimator-config*.php``,
``mysolar-config*.php``, ``config.local.php``, ``.env*``, ``*.pem``, ``*.key``, ``id_rsa*``.

Usage:
    python tools/check_no_service_key.py                  # the release inputs of this repo
    python tools/check_no_service_key.py dist             # a built release folder
    python tools/check_no_service_key.py --browser DIR    # treat everything in DIR as browser-served
                                                          # (the PHP tests use this on the captured API answers)
Exit code 0 = clean, 1 = a problem was found, 2 = bad usage.
"""
from __future__ import annotations

import base64
import json
import pathlib
import re
import sys

JWT = re.compile(r"eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*")
SEGMENT = re.compile(r"eyJ[A-Za-z0-9_-]{10,}")
SECRET_KEY = re.compile(r"sb_secret_[A-Za-z0-9_-]{10,}")
PRIVATE_KEY = re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")
# a config file with values: both key names assigned a string of a plausible length that is not an obvious placeholder
CONFIG_VALUE = re.compile(r"""['"]SUPABASE_(?:ANON|SERVICE)_KEY['"]\s*=>\s*['"]([^'"]{12,})['"]""")
PLACEHOLDER = re.compile(r"(your|paste|placeholder|changeme|example|xxxx|<|\.\.\.|test-)", re.I)

BROWSER_WORDS = [
    (re.compile(r"service_role", re.I), 'the word "service_role"'),
    (re.compile(r"SUPABASE_[A-Z_]*", re.I), "a SUPABASE_ configuration name"),
    (re.compile(r"estimator-config", re.I), "the name of the server configuration file"),
    (re.compile(r"[a-z0-9-]+\.supabase\.(co|in|net)", re.I), "a Supabase address"),
    (re.compile(r"/(rest|storage|auth)/v1/"), "a Supabase API path"),
    (re.compile(r"\bcreateClient\s*\(", re.I), "a supabase-js client"),
]

FORBIDDEN_NAMES = re.compile(
    r"^(estimator-config(\..*)?\.php|mysolar-config(\..*)?\.php|config\.local\.php|\.env(\..*)?|.*\.pem|.*\.key|id_rsa.*)$", re.I)

SKIP_DIRS = {".git", "node_modules", "__pycache__"}
SKIP_SUFFIX = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".woff", ".woff2", ".ttf", ".pdf", ".zip", ".gz"}


def decode(segment: str) -> dict:
    segment += "=" * (-len(segment) % 4)
    try:
        value = json.loads(base64.urlsafe_b64decode(segment))
    except Exception:
        return {}
    return value if isinstance(value, dict) else {}


def secret_problems(text: str) -> list[str]:
    """Secret VALUES: wrong in any file."""
    found = []
    for key in SECRET_KEY.findall(text):
        found.append(f"secret key {key[:14]}...")
    for token in JWT.findall(text):
        role = decode(token.split(".")[1]).get("role", "")
        if role and role != "anon":
            found.append(f"JWT with role={role!r}")
    for segment in SEGMENT.findall(text):
        if decode(segment).get("role") == "service_role":
            found.append("service_role JWT payload")
    if PRIVATE_KEY.search(text):
        found.append("a private key block")
    for value in CONFIG_VALUE.findall(text):
        if not PLACEHOLDER.search(value):
            found.append("a configuration file with real-looking key values")
    return sorted(set(found))


def browser_problems(text: str) -> list[str]:
    found = secret_problems(text)
    for pattern, label in BROWSER_WORDS:
        if pattern.search(text):
            found.append(f"{label} in a file the browser can download")
    if JWT.search(text) or SEGMENT.search(text):
        found.append("a JWT-shaped token in a file the browser can download")
    return sorted(set(found))


def is_server_file(path: pathlib.Path, root: pathlib.Path) -> bool:
    try:
        parts = path.relative_to(root).parts
    except ValueError:
        parts = path.parts
    return "api" in parts[:-1] or (root.name == "api")


def scan(root: pathlib.Path, force_browser: bool) -> list[str]:
    problems: list[str] = []
    files = [root] if root.is_file() else sorted(p for p in root.rglob("*") if p.is_file())
    for path in files:
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        if FORBIDDEN_NAMES.match(path.name):
            problems.append(f"{path}: a file that must never be published ({path.name})")
            continue
        if path.suffix.lower() in SKIP_SUFFIX:
            continue
        try:
            text = path.read_text(errors="ignore")
        except OSError:
            continue
        base = root.parent if root.is_file() else root
        server = (not force_browser) and is_server_file(path, base)
        for p in (secret_problems(text) if server else browser_problems(text)):
            problems.append(f"{path}: {p}")
    return problems


def main(argv: list[str]) -> int:
    force_browser = False
    targets: list[str] = []
    for arg in argv:
        if arg == "--browser":
            force_browser = True
        elif arg.startswith("-"):
            print(__doc__)
            return 2
        else:
            targets.append(arg)
    if not targets:
        repo = pathlib.Path(__file__).resolve().parent.parent
        targets = [str(repo / name) for name in ("index.html", "css", "js", "icons", "api") if (repo / name).exists()]
    problems: list[str] = []
    for target in targets:
        path = pathlib.Path(target)
        if not path.exists():
            print(f"::error::{target} does not exist")
            return 2
        problems += scan(path, force_browser)
    if problems:
        print("::error::A key, a Supabase address or a configuration file would be downloadable, or is in the code.")
        for p in problems:
            print(f"  {p}")
        return 1
    print("OK: no keys, no Supabase address and no configuration file in " + ", ".join(targets))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
