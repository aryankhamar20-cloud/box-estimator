#!/usr/bin/env bash
# Box Estimator -- release + deploy script for https://estimator.mysolarhome.net
#
#   *** DRAFT -- never run against the server without the owner's OK. ***
#
# Modelled on MySolar 360's scripts/deploy_live.sh (backup first, upload,
# live check, print the undo), but it builds a clean release folder first
# (tools/build-release.js) instead of "git archive", because the Estimator is
# plain files that need a whitelist, cache-busting stamps and a refusal if the
# dev seed is in the release.
#
#   bash tools/deploy_estimator.sh                       # = --dry-run (default)
#   bash tools/deploy_estimator.sh --dry-run             # same: build dist/, print what WOULD happen
#   bash tools/deploy_estimator.sh --yes-really-deploy   # the only way to contact the server
#   bash tools/deploy_estimator.sh --rollback --yes-really-deploy            # newest backup
#   bash tools/deploy_estimator.sh --rollback 20261020-101500 --yes-really-deploy
#   bash tools/deploy_estimator.sh --list-backups --yes-really-deploy        # read-only on the server
#
# Options:
#   --dry-run            default. Runs the checks and the build locally (writes dist/), contacts nothing.
#   --yes-really-deploy  allow ssh / curl to the server. Without it NO network call is made.
#   --rollback [STAMP]   restore the newest (or the named) backup instead of deploying.
#   --list-backups       list backups on the server.
#   --no-auto-rollback   if the live smoke check fails, leave the new version in place (default: restore the backup).
#   --allow-branch       deploy from a branch other than main (normally refused).
#   --allow-dirty        deploy with uncommitted changes in index.html css js api (normally refused).
#
# What it deploys: the static app (index.html, css/, js/, config.js with window.ESTIMATOR_API = '/api') AND the PHP API (api/).
# What it never does: touch the config file (/www/estimator/*, the keys), the site's
# .user.ini, .well-known/ (certificate renewal), the nginx vhost and snippets, or any other
# site (sales, catalog, wap, server). Database changes are NOT part of this script: the SQL files in db/migrations/
# are run by the owner in the Supabase SQL editor BEFORE the API that needs them goes live (docs/GO_LIVE_CHECKLIST.md).
# The repository's estimator-config.php.example is documentation and is never uploaded.
#
# Values marked CONFIRM must be checked against the live server before the first
# real run (docs/DEPLOY_PLAN.md section 1).
set -euo pipefail
cd "$(dirname "$0")/.."

# ---- settings (override with environment variables only for testing) -------
HOST=${ESTIMATOR_HOST:-root@161.97.144.95}                           # CONFIRM (same login as deploy_live.sh)
SITE=${ESTIMATOR_SITE:-/www/wwwroot/estimator.mysolarhome.net}       # CONFIRM (site root = nginx 'root')
URL=${ESTIMATOR_URL:-https://estimator.mysolarhome.net}              # CONFIRM (final sub-domain name)
BACKUP_DIR=${ESTIMATOR_BACKUP_DIR:-/root}                            # CONFIRM (same place as mysolar-site-backup-*)
FILE_OWNER=${ESTIMATOR_OWNER:-www:www}                               # CONFIRM (owner of /www/wwwroot/sales.mysolarhome.net)
MARKER=${ESTIMATOR_MARKER:-Box Estimator}                            # text that must be on the home page
KEEP=10                                                              # backups kept
DIST=dist

REALLY=0; DRY=1; ACTION=deploy; ROLLBACK_STAMP=""; AUTO_ROLLBACK=1; ALLOW_BRANCH=0; ALLOW_DIRTY=0
explicit_dry=0

say()  { echo "$*"; }
step() { echo; echo "== $*"; }
warn() { echo "WARNING: $*" >&2; }
die()  { echo "STOP: $*" >&2; exit 1; }

usage() { sed -n '2,/^set -euo/p' "$0" | sed 's/^# \{0,1\}//' | sed '$d'; }

while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run)            explicit_dry=1 ;;
    --yes-really-deploy)  REALLY=1 ;;
    --rollback)           ACTION=rollback
                          if [ $# -gt 1 ] && [[ "$2" =~ ^[0-9]{8}-[0-9]{6}$ ]]; then ROLLBACK_STAMP=$2; shift; fi ;;
    --list-backups)       ACTION=list ;;
    --no-auto-rollback)   AUTO_ROLLBACK=0 ;;
    --allow-branch)       ALLOW_BRANCH=1 ;;
    --allow-dirty)        ALLOW_DIRTY=1 ;;
    -h|--help)            usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage >&2; exit 2 ;;
  esac
  shift
done
if [ "$explicit_dry" = 1 ] && [ "$REALLY" = 1 ]; then die "--dry-run and --yes-really-deploy contradict each other"; fi
if [ "$REALLY" = 1 ]; then DRY=0; fi

# ---- the guard rails ------------------------------------------------------
# The target must be the Estimator's own folder, nothing else on the server.
[[ "$SITE" =~ ^/www/wwwroot/estimator\.[A-Za-z0-9.-]+$ ]] || die "SITE '$SITE' is not /www/wwwroot/estimator.<domain>; refusing"
case "$SITE" in *sales*|*catalog*|*wap*|*server*) die "SITE '$SITE' looks like another app's folder; refusing" ;; esac
[[ "$URL" =~ ^https://estimator\.[A-Za-z0-9.-]+$ ]] || die "URL '$URL' is not https://estimator.<domain>; refusing"
[[ "$BACKUP_DIR" =~ ^/[A-Za-z0-9/_.-]+$ ]] || die "BACKUP_DIR '$BACKUP_DIR' has odd characters; refusing"
[[ "$HOST" =~ ^[A-Za-z0-9_.-]+@[A-Za-z0-9.-]+$ ]] || die "HOST '$HOST' is not user@host; refusing"

# Every network call goes through these two functions. Without
# --yes-really-deploy they stop the script, so a mistake cannot reach a server.
net_ssh()  { [ "$REALLY" = 1 ] || die "internal: ssh attempted in dry-run"; ssh -o BatchMode=yes -o ConnectTimeout=15 "$HOST" "$@"; }
net_curl() { [ "$REALLY" = 1 ] || die "internal: curl attempted in dry-run"; curl --silent --show-error --max-time 30 "$@"; }

# Run a script on the server (or, in dry-run, only print it).
# $1 = what it does (one line), $2 = the script text.
remote() {
  local desc=$1 script=$2
  if [ "$REALLY" != 1 ]; then
    say "  [dry-run] would run on $HOST: $desc"
    printf '%s\n' "$script" | sed 's/^/        | /'
    return 0
  fi
  say "  server: $desc"
  { printf 'set -euo pipefail\nSITE=%q\nBACKUP_DIR=%q\nSTAMP=%q\nKEEP=%q\nOWNER=%q\nRBSTAMP=%q\n' \
      "$SITE" "$BACKUP_DIR" "${STAMP:-}" "$KEEP" "$FILE_OWNER" "$ROLLBACK_STAMP"
    printf '%s\n' "$script"; } | net_ssh "bash -s"
}

STAMP=$(date +%Y%m%d-%H%M%S)

# ---- remote scripts (single-quoted: variables are the ones set in remote()) -
REMOTE_BACKUP='
[ -d "$SITE" ] || { echo "site folder $SITE does not exist (vhost/folder not created yet?)" >&2; exit 1; }
(umask 077; tar -C "$SITE" -czf "$BACKUP_DIR/estimator-site-backup-$STAMP.tar.gz" --exclude=./.user.ini --exclude=./.well-known .)
tar -tzf "$BACKUP_DIR/estimator-site-backup-$STAMP.tar.gz" >/dev/null
ls -1t "$BACKUP_DIR"/estimator-site-backup-*.tar.gz | tail -n +$((KEEP+1)) | xargs -r rm -f
echo "backup: $BACKUP_DIR/estimator-site-backup-$STAMP.tar.gz ($(du -h "$BACKUP_DIR/estimator-site-backup-$STAMP.tar.gz" | cut -f1))"
mkdir -p "$SITE/.release"
[ -f "$SITE/.release/MANIFEST.txt" ] && cp -f "$SITE/.release/MANIFEST.txt" "$SITE/.release/MANIFEST.prev" || : >"$SITE/.release/MANIFEST.prev"
'

REMOTE_FINISH='
# remove files the previous release had and this one does not (never anything else)
if [ -s "$SITE/.release/MANIFEST.prev" ]; then
  awk '"'"'!/^#/ && NF>=3 {print $3}'"'"' "$SITE/.release/MANIFEST.prev" | sort >/tmp/estimator-old.$$
  awk '"'"'!/^#/ && NF>=3 {print $3}'"'"' "$SITE/.release/MANIFEST.txt"  | sort >/tmp/estimator-new.$$
  comm -23 /tmp/estimator-old.$$ /tmp/estimator-new.$$ | while read -r f; do
    case "$f" in ""|/*|*..*) continue ;; esac
    rm -f -- "$SITE/$f" && echo "removed stale file: $f"
  done
  rm -f /tmp/estimator-old.$$ /tmp/estimator-new.$$
fi
# empty folders left behind inside the managed folders only
for d in css js api img images fonts assets demos; do [ -d "$SITE/$d" ] && find "$SITE/$d" -mindepth 1 -type d -empty -delete; done
# never the site'"'"'s own .user.ini
find "$SITE" -path "$SITE/.user.ini" -prune -o -exec chown "$OWNER" {} +
chmod 755 "$SITE/.release"; chmod 640 "$SITE/.release/"* 2>/dev/null || true
'

REMOTE_ROLLBACK='
if [ -n "$RBSTAMP" ]; then B="$BACKUP_DIR/estimator-site-backup-$RBSTAMP.tar.gz"; else B=$(ls -1t "$BACKUP_DIR"/estimator-site-backup-*.tar.gz | head -n 1); fi
[ -n "$B" ] && [ -f "$B" ] || { echo "no backup found" >&2; exit 1; }
tar -tzf "$B" >/dev/null || { echo "backup $B is not readable; nothing changed" >&2; exit 1; }
echo "restoring $B"
(umask 077; tar -C "$SITE" -czf "$BACKUP_DIR/estimator-site-prerollback-$STAMP.tar.gz" --exclude=./.user.ini --exclude=./.well-known .)
echo "state before rollback saved: $BACKUP_DIR/estimator-site-prerollback-$STAMP.tar.gz"
find "$SITE" -mindepth 1 -maxdepth 1 ! -name .user.ini ! -name .well-known -exec rm -rf {} +
tar -C "$SITE" -xzf "$B"
find "$SITE" -path "$SITE/.user.ini" -prune -o -exec chown "$OWNER" {} +
echo "restored."
'

REMOTE_LIST='ls -1t "$BACKUP_DIR"/estimator-site-backup-*.tar.gz 2>/dev/null | head -n 20 || true'

# ---- live smoke check ------------------------------------------------------
# Returns 0 when the live site is what we just uploaded AND the server is configured as designed.
#   $FILE_FAILS : the files on the server are not the release (the backup is restored on failure)
#   $CFG_FAILS  : nginx / PHP-FPM / headers are not as designed (restoring the files would not help: fix the server, with the owner's OK)
FILE_FAILS=0; CFG_FAILS=0
ok()   { say "  OK   $*"; }
bad()  { say "  FAIL $*"; }
smoke() {
  local rel=$1 code body tmp hdr
  FILE_FAILS=0; CFG_FAILS=0
  tmp=$(mktemp)
  step "Live smoke check: $URL"
  code=$(net_curl -o "$tmp" -w '%{http_code}' "$URL/" || echo 000)
  if [ "$code" = 200 ] && grep -q "$MARKER" "$tmp" && grep -q "name=\"release\" content=\"$rel\"" "$tmp"; then ok "/  -> 200, contains '$MARKER' and release $rel"
  else bad "/  -> $code (expected 200 with '$MARKER' and release $rel)"; FILE_FAILS=$((FILE_FAILS+1)); fi

  code=$(net_curl -o "$tmp" -w '%{http_code}' "$URL/version.json" || echo 000)
  if [ "$code" = 200 ] && grep -q "\"release\":\"$rel\"" "$tmp"; then ok "/version.json -> 200, release $rel"
  else bad "/version.json -> $code"; FILE_FAILS=$((FILE_FAILS+1)); fi

  # the app files the page loads, with the stamped ?v=, and byte-identical to the release (config.js included)
  local f want got
  while read -r f; do
    [ -n "$f" ] || continue
    code=$(net_curl -o "$tmp" -w '%{http_code}' "$URL/$f" || echo 000)
    want=$(sha256sum "$DIST/${f%%\?*}" | cut -d' ' -f1)
    got=$(sha256sum "$tmp" | cut -d' ' -f1)
    if [ "$code" = 200 ] && [ "$want" = "$got" ]; then ok "/$f -> 200, same sha256 as the release"
    else bad "/$f -> $code (sha256 differs or file missing)"; FILE_FAILS=$((FILE_FAILS+1)); fi
  done < <(grep -oE '(src|href)="(css/|js/|config\.js)[^"]*"' "$DIST/index.html" | sed -E 's/^(src|href)="//; s/"$//')
  # the Demo & instructions page (manual.html, its css/js and the demo pictures in demos/): public static files, same bytes as the release
  if [ -f "$DIST/manual.html" ]; then
    code=$(net_curl -o "$tmp" -w '%{http_code}' "$URL/manual.html" || echo 000)
    if [ "$code" = 200 ] && grep -q "Demo &amp; instructions" "$tmp" && [ "$(sha256sum "$DIST/manual.html" | cut -d' ' -f1)" = "$(sha256sum "$tmp" | cut -d' ' -f1)" ]; then ok "/manual.html -> 200, same sha256 as the release"
    else bad "/manual.html -> $code (the Demo & instructions page is missing or differs from the release)"; FILE_FAILS=$((FILE_FAILS+1)); fi
    while read -r f; do
      [ -n "$f" ] || continue
      code=$(net_curl -o "$tmp" -w '%{http_code}' "$URL/$f" || echo 000)
      want=$(sha256sum "$DIST/${f%%\?*}" | cut -d' ' -f1); got=$(sha256sum "$tmp" | cut -d' ' -f1)
      if [ "$code" = 200 ] && [ "$want" = "$got" ]; then ok "/$f -> 200, same sha256 as the release"
      else bad "/$f -> $code (manual page file missing or different)"; FILE_FAILS=$((FILE_FAILS+1)); fi
    done < <(grep -oE '(src|href)="(css/mysolar-manual|js/mysolar-manual)[^"]*"' "$DIST/manual.html" | sed -E 's/^(src|href)="//; s/"$//')
    # one demo poster (small: byte-compared) and one GIF (large: status and type only, never downloaded in full)
    f=$(grep -oE 'src="demos/[^"]+\.jpg[^"]*"' "$DIST/manual.html" | head -n 1 | sed -E 's/^src="//; s/"$//')
    if [ -n "$f" ]; then
      code=$(net_curl -o "$tmp" -w '%{http_code}' "$URL/$f" || echo 000)
      if [ "$code" = 200 ] && [ "$(sha256sum "$DIST/${f%%\?*}" | cut -d' ' -f1)" = "$(sha256sum "$tmp" | cut -d' ' -f1)" ]; then ok "/$f -> 200, same sha256 as the release"
      else bad "/$f -> $code (demo poster missing or different)"; FILE_FAILS=$((FILE_FAILS+1)); fi
      hdr=$(net_curl -sI "$URL/${f%.jpg*}.gif" | tr -d '\r' || true)
      echo "$hdr" | head -n 1 | grep -q " 200" && echo "$hdr" | grep -qi "^content-type: image/gif" && ok "/${f%.jpg*}.gif -> 200 image/gif" || { bad "the demo GIF next to $f is not served as image/gif"; FILE_FAILS=$((FILE_FAILS+1)); }
      echo "$hdr" | grep -qi "^cache-control: .*max-age=" && ok "demo pictures are cached by name (max-age)" || { bad "demo pictures have no Cache-Control max-age"; CFG_FAILS=$((CFG_FAILS+1)); }
    fi
  fi
  grep -q "window.ESTIMATOR_API = '/api'" "$DIST/config.js" && ok "config.js says window.ESTIMATOR_API = '/api'" || { bad "config.js of the release does not point at /api"; FILE_FAILS=$((FILE_FAILS+1)); }

  # things that must NOT be public: development files, the repository, SQL, the keys, the PHP source (404; 403 is also fine)
  local u
  for u in js/dev-seed.js js/dev-hooks.js .release/MANIFEST.txt .git/config db/ db/README.md tools/ tools/deploy_estimator.sh tests/ docs/ deploy/ \
           estimator-config.php estimator-config.php.example api/estimator-config.php api/lib/Session.php api/routes/auth.php .user.ini; do
    code=$(net_curl -o /dev/null -w '%{http_code}' "$URL/$u" || echo 000)
    if [ "$code" = 404 ] || [ "$code" = 403 ]; then ok "/$u -> $code (not public)"
    else bad "/$u -> $code (must be 404/403)"; FILE_FAILS=$((FILE_FAILS+1)); fi
  done

  # headers of the page (nginx owns them: a problem here is a server problem, not a file problem)
  hdr=$(net_curl -sI "$URL/" | tr -d '\r' || true)
  local h
  for h in x-content-type-options x-frame-options referrer-policy permissions-policy content-security-policy strict-transport-security cross-origin-opener-policy; do
    if echo "$hdr" | grep -qi "^$h:"; then ok "header $h present"; else bad "header $h missing (nginx snippet estimator-security-headers.conf not installed?)"; CFG_FAILS=$((CFG_FAILS+1)); fi
  done
  echo "$hdr" | grep -i "^content-security-policy:" | grep -qi "unsafe-eval" && { bad "the CSP allows 'unsafe-eval'"; CFG_FAILS=$((CFG_FAILS+1)); }
  echo "$hdr" | grep -i "^strict-transport-security:" | grep -qi "includeSubDomains" && { bad "HSTS has includeSubDomains (the client's other sub-domains!)"; CFG_FAILS=$((CFG_FAILS+1)); }
  echo "$hdr" | grep -qi "^server: nginx/" && { bad "the nginx version is advertised (server_tokens off missing)"; CFG_FAILS=$((CFG_FAILS+1)); }
  echo "$hdr" | grep -qi "^cache-control: .*no-cache" && ok "html is no-cache" || { bad "html Cache-Control is not no-cache"; CFG_FAILS=$((CFG_FAILS+1)); }
  # a stamped asset is cached for a year
  f=$(grep -oE 'src="js/app\.js\?v=[0-9a-f]+"' "$DIST/index.html" | head -n 1 | sed -E 's/^src="//; s/"$//')
  if [ -n "$f" ]; then
    net_curl -sI "$URL/$f" | tr -d '\r' | grep -qi "^cache-control: .*immutable" && ok "/$f is cached for a year (immutable)" || { bad "/$f is not immutable"; CFG_FAILS=$((CFG_FAILS+1)); }
  fi

  # http -> https
  code=$(net_curl -o /dev/null -w '%{http_code}' "http://${URL#https://}/" || echo 000)
  if [ "$code" = 301 ]; then ok "http -> 301 to https"; else bad "http:// answered $code (expected 301)"; CFG_FAILS=$((CFG_FAILS+1)); fi

  # the API: a stranger gets 401 as JSON, never cached, with the same security headers
  if [ -d "$DIST/api" ]; then
    code=$(net_curl -D "$tmp.h" -o "$tmp" -w '%{http_code}' "$URL/api/auth/me" || echo 000)
    if [ "$code" = 401 ] && grep -qi "^content-type: application/json" "$tmp.h" && grep -q '"error"' "$tmp"; then ok "/api/auth/me -> 401 JSON (not signed in)"
    else bad "/api/auth/me -> $code (expected 401 with a JSON {error}; 503 = config file or Supabase keys missing, 5xx = PHP or nginx problem)"; CFG_FAILS=$((CFG_FAILS+1)); fi
    grep -qi "^cache-control: .*no-store" "$tmp.h" && ok "/api/ answers are no-store" || { bad "/api/auth/me is not Cache-Control: no-store"; CFG_FAILS=$((CFG_FAILS+1)); }
    grep -qi "^x-content-type-options: nosniff" "$tmp.h" && ok "/api/ answers carry nosniff" || { bad "/api/ answer without nosniff"; CFG_FAILS=$((CFG_FAILS+1)); }
    [ "$(grep -ci '^x-content-type-options:' "$tmp.h")" = 1 ] && ok "no duplicated security header from PHP" || { bad "a security header is sent twice (fastcgi_hide_header missing?)"; CFG_FAILS=$((CFG_FAILS+1)); }
    code=$(net_curl -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' "$URL/api/auth/login" || echo 000)
    if [ "$code" = 403 ] || [ "$code" = 400 ] || [ "$code" = 415 ]; then ok "POST /api/auth/login without X-Requested-With -> $code (refused)"
    else bad "POST /api/auth/login without X-Requested-With -> $code (expected 403)"; CFG_FAILS=$((CFG_FAILS+1)); fi
    code=$(net_curl -o /dev/null -w '%{http_code}' "$URL/api/no-such-route" || echo 000)
    if [ "$code" = 401 ] || [ "$code" = 404 ]; then ok "/api/no-such-route -> $code (JSON from PHP, not an nginx page)"
    else bad "/api/no-such-route -> $code"; CFG_FAILS=$((CFG_FAILS+1)); fi
    rm -f "$tmp.h"
  fi

  rm -f "$tmp"
  [ "$FILE_FAILS" = 0 ] && [ "$CFG_FAILS" = 0 ]
}

# ============================== ACTIONS =====================================
if [ "$ACTION" = list ]; then
  step "Backups on the server ($HOST:$BACKUP_DIR)"
  remote "list backups (read only)" "$REMOTE_LIST"
  [ "$DRY" = 1 ] && say && say "DRY RUN: nothing was sent."
  exit 0
fi

if [ "$ACTION" = rollback ]; then
  step "Rollback ${ROLLBACK_STAMP:-to the newest backup}"
  remote "restore backup ${ROLLBACK_STAMP:-(newest)}; the state before is saved as estimator-site-prerollback-$STAMP" "$REMOTE_ROLLBACK"
  if [ "$DRY" = 1 ]; then say; say "DRY RUN: nothing was sent. Add --yes-really-deploy to roll back for real."; exit 0; fi
  net_curl -o /dev/null -w "site: %{http_code}\n" "$URL/" || true
  exit 0
fi

# ---- deploy ---------------------------------------------------------------
if [ "$DRY" = 1 ]; then say "Box Estimator deploy -- DRY RUN (nothing is sent to any server)"; else say "Box Estimator deploy -- REAL RUN to $HOST $SITE"; fi

step "1. Pre-flight (local)"
command -v node >/dev/null || die "node is not installed"
BRANCH=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "?")
COMMIT=$(git rev-parse --short HEAD 2>/dev/null || echo "?")
say "  branch $BRANCH, commit $COMMIT"
DIRTY=$(git status --porcelain -- index.html css js api 2>/dev/null || true)
if [ -n "$DIRTY" ]; then
  if [ "$DRY" = 1 ] || [ "$ALLOW_DIRTY" = 1 ]; then warn "uncommitted changes in production files (a real deploy refuses this):"; echo "$DIRTY" | sed 's/^/    /' >&2
  else die "uncommitted changes in index.html / css / js / api -- commit (after the tests pass) first, or --allow-dirty"; fi
fi
if [ "$BRANCH" != main ]; then
  if [ "$DRY" = 1 ] || [ "$ALLOW_BRANCH" = 1 ]; then warn "not on main (a real deploy refuses this unless --allow-branch)"
  else die "a real deploy only goes from the main branch (use --allow-branch to override)"; fi
fi

step "2. Checks (must all pass)"
say "  node tools/check-handlers.js"
node tools/check-handlers.js | sed 's/^/    /'
T=0
for t in tests/*.test.js; do
  [ -e "$t" ] || continue
  say "  node $t"
  # a failing test is run once more, alone, after a short pause (timing tests can miss their limit when the PC is busy);
  # a test that fails TWICE stops the deploy, so a real bug is still caught
  _out=$(node "$t" 2>&1) && _rc=0 || _rc=$?
  if [ "$_rc" != 0 ]; then say "    failed once (exit $_rc): running $t again, alone"; sleep 8; _out=$(node "$t" 2>&1) && _rc=0 || _rc=$?; fi
  echo "$_out" | tail -n 3 | sed 's/^/    /'
  [ "$_rc" = 0 ] || die "test failed twice: $t"
  T=$((T+1))
done
[ "$T" = 0 ] && say "  (no tests/*.test.js in this checkout)"
say "  node tools/build-release.selftest.js"
node tools/build-release.selftest.js | tail -n 1 | sed 's/^/    /'
if [ -f tools/nginx-lint.js ]; then
  say "  node tools/nginx-lint.js   (deploy/nginx/*: braces, required and forbidden directives, CSP hash)"
  node tools/nginx-lint.js | sed 's/^/    /'
fi
if [ -f tools/check_no_service_key.py ] && command -v python >/dev/null; then
  say "  python tools/check_no_service_key.py   (no key in anything the browser can fetch)"
  python tools/check_no_service_key.py | tail -n 2 | sed 's/^/    /'
fi
if [ -d api ]; then
  if command -v php >/dev/null; then
    say "  php -l on api/**/*.php"
    find api -name '*.php' -print0 | xargs -0 -n1 php -l >/dev/null
    say "    ok"
  else warn "api/ exists but php is not installed here: PHP files were NOT linted"; fi
fi

step "3. Build the release folder ($DIST/)"
BUILD_FLAGS=()
[ "$DRY" = 1 ] && BUILD_FLAGS+=(--allow-dev-hook)
BUILD_TMP=$(mktemp)
set +e
node tools/build-release.js --out "$DIST" ${BUILD_FLAGS[@]+"${BUILD_FLAGS[@]}"} 2>&1 | tee "$BUILD_TMP"
BUILD_RC=${PIPESTATUS[0]}
set -e
BUILD_LOG=$(cat "$BUILD_TMP"); rm -f "$BUILD_TMP"
[ "$BUILD_RC" = 0 ] || die "the release builder refused (see above). Nothing was sent."
RELEASE=$(sed -n 's/.*"release":"\([^"]*\)".*/\1/p' "$DIST/version.json")
[ -n "$RELEASE" ] || die "could not read the release id from $DIST/version.json"
WOULD_BLOCK=0
if echo "$BUILD_LOG" | grep -q "allowed only because of --allow-dev-hook"; then WOULD_BLOCK=1; fi

step "4. Plan"
say "  release   : $RELEASE ($(grep -c -v '^#' "$DIST/MANIFEST.txt" | tr -d ' ') lines in MANIFEST.txt)"
say "  server    : $HOST"
say "  site root : $SITE"
say "  backup    : $BACKUP_DIR/estimator-site-backup-$STAMP.tar.gz  (keeps $KEEP)"
say "  live URL  : $URL"
say "  untouched : $SITE/.user.ini, $SITE/.well-known, /www/estimator/ (config), nginx, every other site"

step "5. Server steps"
remote "back up the live folder first (and remember the old manifest)" "$REMOTE_BACKUP"
if [ "$DRY" = 1 ]; then
  say "  [dry-run] would upload (tar over ssh, index.html and version.json LAST):"
  say "        | tar -C $DIST --exclude=./.gitignore --exclude=./MANIFEST.txt --exclude=./index.html --exclude=./version.json -cf - .   ->  ssh $HOST \"tar -C $SITE --no-same-owner --no-overwrite-dir -xf -\""
  say "        | tar -C $DIST -cf - index.html version.json                                                                      ->  ssh $HOST \"tar -C $SITE --no-same-owner --no-overwrite-dir -xf -\""
  say "        | cat $DIST/MANIFEST.txt  ->  ssh $HOST \"cat > $SITE/.release/MANIFEST.txt\""
else
  say "  server: upload the files"
  tar -C "$DIST" --exclude=./.gitignore --exclude=./MANIFEST.txt --exclude=./index.html --exclude=./version.json -cf - . | net_ssh "tar -C '$SITE' --no-same-owner --no-overwrite-dir -xf -"
  tar -C "$DIST" -cf - index.html version.json | net_ssh "tar -C '$SITE' --no-same-owner --no-overwrite-dir -xf -"
  net_ssh "cat > '$SITE/.release/MANIFEST.txt'" < "$DIST/MANIFEST.txt"
fi
remote "remove stale files of the previous release, set owner $FILE_OWNER (not .user.ini)" "$REMOTE_FINISH"

if [ "$DRY" = 1 ]; then
  step "6. Live smoke check (would run after the upload)"
  say "  [dry-run] would check $URL/ -> 200 + '$MARKER' + release $RELEASE; /version.json; css/js files with their ?v= and same sha256;"
  say "            /manual.html (the Demo & instructions page) + its css/js + one demo poster with the same sha256, the demo GIF served as image/gif with max-age;"
  say "            config.js = window.ESTIMATOR_API '/api'; 404/403 for /js/dev-seed.js /.release/ /.git/ /db/ /tools/ /tests/ /docs/ /deploy/ /estimator-config.php (+ .example) /api/lib/ /api/routes/;"
  say "            the 7 security headers, CSP without unsafe-eval, HSTS without includeSubDomains, html no-cache, ?v= assets immutable, http -> 301;"
  say "            /api/auth/me -> 401 JSON + no-store + nosniff (once), POST /api/auth/login without X-Requested-With -> refused, /api/no-such-route -> JSON 404"
  say "  [dry-run] on a FILE failure: automatic rollback to the backup just made (unless --no-auto-rollback); on a SERVER-CONFIG failure the files are kept and the owner is told what to fix"
  echo
  say "DRY RUN finished. Nothing was sent to any server."
  say "  Release folder: $DIST/   (release $RELEASE)"
  if [ "$WOULD_BLOCK" = 1 ]; then
    say "  A REAL deploy would be REFUSED today: the dev-seed hook is still in the code (see the WARNING in step 3)."
  fi
  say "  Real deploy (owner OK first, see docs/DEPLOY_PLAN.md):  bash tools/deploy_estimator.sh --yes-really-deploy"
  say "  Undo (after a real deploy):                             bash tools/deploy_estimator.sh --rollback --yes-really-deploy"
  exit 0
fi

if smoke "$RELEASE"; then
  echo
  say "Done. Release $RELEASE is live at $URL"
  say "Undo: bash tools/deploy_estimator.sh --rollback $STAMP --yes-really-deploy   (backup $BACKUP_DIR/estimator-site-backup-$STAMP.tar.gz)"
  say "Record release $RELEASE (commit $COMMIT) in docs/STATUS.md / TRACKER.md."
else
  echo >&2
  warn "the live smoke check FAILED for release $RELEASE (file failures: $FILE_FAILS, server-config failures: $CFG_FAILS)"
  if [ "$FILE_FAILS" = 0 ]; then
    warn "the uploaded FILES are right; what fails is the server set-up (nginx snippets, PHP-FPM, config file, certificate). Restoring the files would not help."
    warn "Read the FAIL lines above, fix the server with the owner's OK (docs/GO_LIVE_CHECKLIST.md), then run this script again with the same release (identical files are simply copied again)."
  elif [ "$AUTO_ROLLBACK" = 1 ]; then
    warn "restoring the backup made a moment ago ($STAMP)"
    ROLLBACK_STAMP=$STAMP
    remote "restore backup $STAMP" "$REMOTE_ROLLBACK"
    net_curl -o /dev/null -w "site after rollback: %{http_code}\n" "$URL/" || true
  else
    warn "left in place (--no-auto-rollback). Undo: bash tools/deploy_estimator.sh --rollback $STAMP --yes-really-deploy"
  fi
  exit 1
fi
