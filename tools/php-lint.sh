#!/usr/bin/env bash
# php -l on every PHP file of the API and its tests (and the Phase 3 drafts if they are still there).
# Usage: bash tools/php-lint.sh        Exit 0 only when every file parses.
set -u
cd "$(dirname "$0")/.." || exit 2

php_bin="$(command -v php 2>/dev/null || true)"
if [ -z "$php_bin" ] && [ -n "${LOCALAPPDATA:-}" ]; then
  for candidate in "$LOCALAPPDATA"/Microsoft/WinGet/Packages/PHP.PHP.8.*/php.exe; do
    [ -x "$candidate" ] && php_bin="$candidate" && break
  done
fi
if [ -z "$php_bin" ]; then
  echo "php not found (put it on PATH or install it with winget)" >&2
  exit 2
fi

bad=0
count=0
while IFS= read -r -d '' file; do
  count=$((count + 1))
  if ! out="$("$php_bin" -l "$file" 2>&1)"; then
    echo "FAIL $file"
    echo "$out"
    bad=$((bad + 1))
  fi
done < <(find api tests/php phase3/api -name '*.php' -print0 2>/dev/null)

echo "php -l: $count files checked with $("$php_bin" -r 'echo PHP_VERSION;'), $bad with errors"
[ "$bad" -eq 0 ]
