#!/bin/bash
# restore.sh --test                          checks that the newest backup can be restored
# restore.sh --live database/<time>.dump --yes   replaces the live database with that backup
. "$(dirname "$0")/common.sh"
umask 077

usage() { echo 'Usage: restore.sh --test | restore.sh --live database/<time>.dump --yes'; exit 2; }
list() { aws s3 ls "s3://$DATA_BUCKET/$1" | awk '{print $4}' | sort || true; }
tables() { sql "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1" "$1"; }
rows() { sql "SELECT count(*) FROM public.\"$2\"" "$1"; }

# fetch <key>; load <new database>
fetch() {
  aws s3 cp --only-show-errors "s3://$DATA_BUCKET/$1" "$tmp/db.dump"
  pg_restore --list "$tmp/db.dump" > /dev/null
}
load() {
  sql "CREATE DATABASE $1 OWNER satvik"
  # Read through stdin: only root may open the file.
  as_satvik pg_restore --exit-on-error --no-owner -d "$1" < "$tmp/db.dump"
}

test_restore() {
  local key failed='' dumped restored live t named stored missing
  key=$(list database/ | grep '\.dump$' | tail -n 1 || true)
  [ -n "$key" ] || { echo 'FAIL: there is no backup in the bucket.'; exit 1; }
  # Not local: the trap below also runs after this function has returned.
  db="satvik_restore_test_$$"
  trap 'sql "DROP DATABASE IF EXISTS $db WITH (FORCE)"; rm -rf "$tmp"' EXIT

  echo "Restoring database/$key into a temporary database"
  fetch "database/$key"
  load "$db" || { echo 'FAIL: the backup could not be restored.'; exit 1; }

  # Rows the dump holds, counted from the dump itself.
  dumped=$(pg_restore --data-only -f - "$tmp/db.dump" | awk '
    /^COPY public\./ { t = $2; sub(/^public\./, "", t); gsub(/"/, "", t); n[t] = 0; on = 1; next }
    on && $0 == "\\." { on = 0; next }
    on { n[t]++ }
    END { for (t in n) print t, n[t] }')
  restored=$(tables "$db")
  [ -n "$restored" ] || { echo 'FAIL: the backup holds no tables.'; exit 1; }

  # The shop keeps running, so the live numbers may be higher than the backup's.
  echo 'table: live / restored'
  for t in $(tables "$DB"); do
    live=$(rows "$DB" "$t")
    if ! grep -qx "$t" <<< "$restored"; then
      echo "  $t: $live / MISSING"
      failed=1
      continue
    fi
    echo "  $t: $live / $(rows "$db" "$t")"
    if [ "$(rows "$db" "$t")" = 0 ] && grep -qE "^$t [1-9]" <<< "$dumped"; then
      echo "  $t is empty although the backup holds rows"
      failed=1
    fi
  done

  # Every picture the restored database names must be in the bucket.
  as_satvik pg_dump --data-only -d "$db" > "$tmp/data.sql"
  named=$(grep -oE '[0-9a-f]{64}\.(jpg|png|webp)' "$tmp/data.sql" | sort -u || true)
  stored=$(list media/)
  missing=$(comm -23 <(printf '%s\n' "$named") <(printf '%s\n' "$stored") | grep . || true)
  if [ -n "$missing" ]; then
    echo 'Pictures named in the database but not in the bucket:'
    echo "$missing"
    failed=1
  fi

  if [ -n "$failed" ]; then echo "FAIL: database/$key"; exit 1; fi
  echo "PASS: database/$key"
}

live_restore() {
  local key=$1 old
  [[ $key =~ ^database/[0-9]{8}T[0-9]{6}Z\.dump$ ]] || usage
  exec 8>/run/lock/satvik-release.lock
  flock -n 8 || { echo 'A release is running.'; exit 1; }
  exec 9>/run/lock/satvik-db.lock
  flock -w 900 9
  trap 'rm -rf "$tmp"' EXIT

  echo "== restore $key into a new database"
  fetch "$key"
  sql 'DROP DATABASE IF EXISTS satvik_urja_new WITH (FORCE)'
  load satvik_urja_new
  echo '== pictures'
  aws s3 sync --only-show-errors "s3://$DATA_BUCKET/media/" "$MEDIA_DIR"
  chown -R satvik:satvik "$MEDIA_DIR"
  if [ -e "$APP_ROOT/current" ]; then
    echo '== tables the running code needs'
    (cd "$APP_ROOT/current/backend" && DATABASE_URL=${DATABASE_URL/\/$DB\?/\/satvik_urja_new?} as_satvik node-22 src/migrate.js)
  fi

  echo '== swap'
  systemctl stop satvik-api
  old="${DB}_old_$(date -u +%Y%m%d%H%M%S)"
  sql "SELECT pg_terminate_backend(pid) FROM pg_stat_activity
        WHERE datname IN ('$DB', 'satvik_urja_new') AND pid <> pg_backend_pid()" > /dev/null
  if [ "$(sql "SELECT 1 FROM pg_database WHERE datname = '$DB'")" = 1 ]; then
    sql "ALTER DATABASE $DB RENAME TO $old"
    echo "The database as it was is kept as $old."
  fi
  sql "ALTER DATABASE satvik_urja_new RENAME TO $DB"

  if [ -e "$APP_ROOT/current" ]; then
    systemctl reset-failed satvik-api 2>/dev/null || true
    systemctl start satvik-api
    wait_healthy || { echo 'FAIL: restored, but the API is not healthy. See: journalctl -u satvik-api'; exit 1; }
  fi
  echo "Restored from $key."
}

tmp=$(mktemp -d "$WORK_DIR/restore.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
case "${1:-}" in
  --test) test_restore ;;
  --live)
    [ "${3:-}" = --yes ] || usage
    live_restore "$2" ;;
  *) usage ;;
esac
