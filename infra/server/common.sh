# Shared by the server scripts: sourced, not run.
# shellcheck disable=SC2034 # the variables are used by the scripts that source this
set -euo pipefail

# DATA_BUCKET and AWS_REGION, written by setup.sh.
# shellcheck source=/dev/null
. /etc/satvik/server.conf
export AWS_DEFAULT_REGION="$AWS_REGION"

APP_ROOT=/opt/satvik
MEDIA_DIR=/var/lib/satvik/media
WORK_DIR=/var/lib/satvik/work
DB=satvik_urja
# The local socket: PostgreSQL trusts the Linux user name, so there is no password.
export DATABASE_URL="postgres://satvik@localhost/$DB?host=/var/run/postgresql"

# The users below may not read the caller's folder.
cd /

as_satvik() { runuser -u satvik -- "$@"; }
as_postgres() { runuser -u postgres -- "$@"; }

# sql "<statement>" [database]
sql() { as_postgres psql -X -v ON_ERROR_STOP=1 -tAq -d "${2:-postgres}" -c "$1"; }

healthy() { curl -fsS -m 3 -o /dev/null http://127.0.0.1:4000/api/v1/health 2>/dev/null; }

# Healthy, and still the same process a few seconds later (not a crash loop).
wait_healthy() {
  local pid
  for _ in $(seq 1 45); do
    if healthy; then
      pid=$(systemctl show -p MainPID --value satvik-api)
      sleep 5
      if healthy && [ "$pid" = "$(systemctl show -p MainPID --value satvik-api)" ]; then return 0; fi
    fi
    sleep 1
  done
  return 1
}
