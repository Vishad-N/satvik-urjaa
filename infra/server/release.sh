#!/bin/bash
# Installs a release from the data bucket and starts it. Usage: release.sh releases/<name>.tar.gz
. "$(dirname "$0")/common.sh"

key=${1:?release key}
[[ $key =~ ^releases/([0-9]{8}T[0-9]{6}Z-[0-9a-f]+(-dirty)?)\.tar\.gz$ ]] || { echo "Not a release: $key"; exit 1; }
name=${BASH_REMATCH[1]}

exec 8>/run/lock/satvik-release.lock
flock -n 8 || { echo 'Another release or restore is running.'; exit 1; }

# readlink -f answers even for a link that is not there, so look first.
previous=
if [ -e "$APP_ROOT/current" ]; then previous=$(readlink -f "$APP_ROOT/current"); fi
dir="$APP_ROOT/releases/$name"
[ "$dir" != "$previous" ] || { echo "$name is already running."; exit 0; }

tables=$(sql "SELECT to_regclass('public.schema_migrations') IS NOT NULL" "$DB")
if [ "$tables" = t ]; then
  echo '== backup before the release'
  "$APP_ROOT/bin/backup.sh"
fi

tmp=$(mktemp -d "$WORK_DIR/release.XXXXXX")
done_=
# A release that did not start is removed, so it is never taken for a good one.
trap 'rm -rf "$tmp"; [ -n "$done_" ] || rm -rf "$dir"' EXIT

echo "== unpack $name"
aws s3 cp --only-show-errors "s3://$DATA_BUCKET/$key" "$tmp/release.tar.gz"
rm -rf "$dir"
mkdir "$dir"
tar -xzf "$tmp/release.tar.gz" -C "$dir" --no-same-owner
chmod -R a+rX,go-w "$dir"
cd "$dir/backend"

echo '== packages'
# Owned by root, so the running shop cannot change its own code.
(umask 022; HOME=/root npm-22 ci --omit=dev --ignore-scripts --no-audit --no-fund --cache /var/cache/satvik-npm)

echo '== database (migrations only go forward: going back to the old code keeps the new tables)'
as_satvik node-22 src/migrate.js
if [ "$(sql 'SELECT count(*) FROM products' "$DB")" = 0 ]; then
  as_satvik node-22 src/import-catalog.js
fi
cd /

switch_to() {
  ln -sfn "$1" "$APP_ROOT/current.new"
  mv -T "$APP_ROOT/current.new" "$APP_ROOT/current"
}
restart() {
  systemctl reset-failed satvik-api 2>/dev/null || true
  systemctl restart satvik-api || true
  wait_healthy
}

echo '== start'
switch_to "$dir"
if ! restart; then
  journalctl -u satvik-api -n 30 --no-pager || true
  if [ -n "$previous" ]; then
    switch_to "$previous"
    if restart; then
      echo "FAILED: $name did not become healthy. $(basename "$previous") is running again."
    else
      echo "FAILED: $name did not become healthy, and neither does $(basename "$previous")."
    fi
    echo 'Database changes made by the failed release are still there.'
  else
    systemctl stop satvik-api
    rm -f "$APP_ROOT/current"
    echo "FAILED: $name did not become healthy. There is no earlier release."
  fi
  exit 1
fi
done_=1

# Keep the last five. Names start with the time, so they sort by age.
for old in $(find "$APP_ROOT/releases" -mindepth 1 -maxdepth 1 -type d | sort | head -n -5); do
  [ "$old" = "$dir" ] || [ "$old" = "$previous" ] || rm -rf "$old"
done
echo "Released $name."
