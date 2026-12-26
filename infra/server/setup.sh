#!/bin/bash
# Prepares an Amazon Linux 2023 server. Safe to run again after any change.
# Usage: setup.sh <data bucket> <region>
set -euo pipefail

[ "$(id -u)" = 0 ] || { echo 'Run as root.'; exit 1; }
bucket=${1:?data bucket}
region=${2:?region}
here=$(cd "$(dirname "$0")" && pwd)
cd /

echo '== packages'
dnf install -y -q nodejs22 nodejs22-npm postgresql17 postgresql17-server \
  tar gzip findutils util-linux shadow-utils procps-ng dnf-utils

echo '== user and folders'
id satvik >/dev/null 2>&1 || useradd --system --user-group --home-dir /var/lib/satvik --shell /sbin/nologin satvik
install -d -m 755 /opt/satvik /opt/satvik/bin /opt/satvik/releases /etc/satvik /var/lib/satvik
install -d -m 750 -o satvik -g satvik /var/lib/satvik/media
install -d -m 700 /var/lib/satvik/work
printf 'DATA_BUCKET=%s\nAWS_REGION=%s\n' "$bucket" "$region" > /etc/satvik/server.conf

echo '== swap'
# 2 GB of memory is enough to run the shop, but tight while installing packages.
if [ ! -f /swapfile ]; then
  dd if=/dev/zero of=/swapfile bs=1M count=1024 status=none
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
fi
grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap defaults 0 0' >> /etc/fstab
grep -qx /swapfile <<< "$(swapon --show=NAME --noheadings)" || swapon /swapfile || echo 'WARNING: swap could not be switched on'

echo '== log size'
install -d /etc/systemd/journald.conf.d
printf '[Journal]\nSystemMaxUse=500M\n' > /etc/systemd/journald.conf.d/satvik.conf
systemctl restart systemd-journald

echo '== PostgreSQL'
data=/var/lib/pgsql/data
install -d -m 700 -o postgres -g postgres "$data"
# Only an empty folder is initialised: existing data is never touched.
if [ -z "$(ls -A "$data")" ]; then
  # Asked of the package: where it puts the program differs between versions.
  initdb=$(grep '/bin/initdb$' <<< "$(rpm -ql postgresql17-server)")
  runuser -u postgres -- "$initdb" -D "$data" --encoding=UTF8 --locale=C.UTF-8 --auth=peer
fi
[ -f "$data/PG_VERSION" ] || { echo "$data is not empty but holds no database. Nothing was changed."; exit 1; }

# Socket only, so nothing on the network can reach the database. Statements and
# error details can quote customers' data, so they are kept out of the log.
cat > /tmp/satvik-pg.conf <<'CONF'
listen_addresses = ''
unix_socket_directories = '/var/run/postgresql'
max_connections = 30
shared_buffers = 128MB
effective_cache_size = 512MB
work_mem = 4MB
maintenance_work_mem = 64MB
logging_collector = off
log_min_messages = fatal
log_min_error_statement = panic
log_error_verbosity = terse
CONF
changed=
if ! cmp -s /tmp/satvik-pg.conf "$data/satvik.conf"; then
  install -m 600 -o postgres -g postgres /tmp/satvik-pg.conf "$data/satvik.conf"
  changed=1
fi
grep -qx "include = 'satvik.conf'" "$data/postgresql.conf" || { echo "include = 'satvik.conf'" >> "$data/postgresql.conf"; changed=1; }
echo 'local all all peer' > "$data/pg_hba.conf"
rm /tmp/satvik-pg.conf
systemctl enable -q postgresql
if [ -n "$changed" ]; then systemctl restart postgresql; else systemctl start postgresql; fi

psql_() { runuser -u postgres -- psql -X -v ON_ERROR_STOP=1 -tAq -d postgres -c "$1"; }
[ "$(psql_ "SELECT 1 FROM pg_roles WHERE rolname = 'satvik'")" = 1 ] || psql_ 'CREATE ROLE satvik LOGIN'
[ "$(psql_ "SELECT 1 FROM pg_database WHERE datname = 'satvik_urja'")" = 1 ] || psql_ 'CREATE DATABASE satvik_urja OWNER satvik'

echo '== scripts and services'
install -m 755 "$here"/{release,backup,restore,metrics,load-env,updates}.sh /opt/satvik/bin/
install -m 644 "$here/common.sh" /opt/satvik/bin/
install -m 755 "$here/satvik-create-admin" /usr/bin/
install -m 644 "$here"/*.service "$here"/*.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable -q satvik-api satvik-backup.timer satvik-metrics.timer satvik-updates.timer
systemctl start satvik-backup.timer satvik-metrics.timer satvik-updates.timer
# Nothing to run before the first release.
if [ -e /opt/satvik/current ]; then systemctl restart satvik-api; fi
echo 'Setup finished.'
