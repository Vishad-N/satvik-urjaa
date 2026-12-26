#!/bin/bash
# Copies the database and the uploaded pictures to the data bucket.
. "$(dirname "$0")/common.sh"
umask 077

exec 9>/run/lock/satvik-db.lock
flock -w 900 9

tables=$(sql "SELECT to_regclass('public.schema_migrations') IS NOT NULL" "$DB")
if [ "$tables" != t ]; then
  echo 'No tables yet: nothing to back up.'
  exit 0
fi

tmp=$(mktemp -d "$WORK_DIR/backup.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
name="database/$(date -u +%Y%m%dT%H%M%SZ).dump"

as_satvik pg_dump --format=custom -d "$DB" > "$tmp/db.dump"
pg_restore --list "$tmp/db.dump" > /dev/null
aws s3 cp --only-show-errors "$tmp/db.dump" "s3://$DATA_BUCKET/$name"
# After the dump, so every picture the dump names is included. Names are content
# hashes, so nothing is ever overwritten or deleted.
aws s3 sync --only-show-errors --exclude '*.tmp' "$MEDIA_DIR" "s3://$DATA_BUCKET/media/"
# Only reached when everything above worked.
aws cloudwatch put-metric-data --namespace SatvikUrja --metric-data MetricName=BackupOk,Value=1
echo "Backed up: $name"
