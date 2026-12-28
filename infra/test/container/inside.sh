#!/bin/bash
# The checks themselves, run as root inside the container.
# shellcheck disable=SC2012,SC2015,SC2016,SC2086,SC2336 # plain test code, no odd file names
set -euo pipefail
cd /repo
pass() { echo "PASS: $*"; }
fail() { echo "FAIL: $*"; journalctl -u satvik-api -n 40 --no-pager || true; exit 1; }
# expect_failure <text the output must contain> <command...>
expect_failure() {
  local want=$1 out; shift
  if out=$("$@" 2>&1); then echo "$out"; fail "'$*' succeeded"; fi
  grep -qF "$want" <<< "$out" || { echo "$out"; fail "'$*' did not say: $want"; }
}
bucket=test-bucket
s3=/fake/s3/$bucket

for _ in $(seq 60); do grep -qE 'running|degraded' <<< "$(systemctl is-system-running 2>/dev/null)" && break; sleep 1; done
mkdir -p "$s3/releases"
install -m 755 infra/test/container/fake-aws /usr/local/bin/aws
# Swap inside a container would be the host's: only pretend.
printf '#!/bin/sh\nexit 0\n' > /usr/local/bin/swapon && chmod 755 /usr/local/bin/swapon

echo "##### setup twice"
bash infra/server/setup.sh $bucket ap-south-1 > /tmp/setup1.log 2>&1 || { tail -30 /tmp/setup1.log; fail 'first setup'; }
bash infra/server/setup.sh $bucket ap-south-1 > /tmp/setup2.log 2>&1 || { tail -30 /tmp/setup2.log; fail 'second setup'; }
[ "$(grep -c satvik.conf /var/lib/pgsql/data/postgresql.conf)" = 1 ] || fail 'include added twice'
[ "$(runuser -u postgres -- psql -tAc 'SHOW server_encoding' -d satvik_urja)" = UTF8 ] || fail 'encoding'
! grep -q ':1538 00000000:0000 0A' /proc/net/tcp || fail 'PostgreSQL listens on TCP'
systemd-analyze verify /etc/systemd/system/satvik-* 2>&1 | grep -i satvik | grep -v 'current/backend' || true
pass "setup is repeatable ($(node-22 -v), $(postgres --version))"

# Values with everything a shell or systemd might change.
cat > /tmp/ssm.js <<'JS'
const values = {
  RAZORPAY_KEY_ID: "a$b$$c ${HOME} $(id)",
  RAZORPAY_KEY_SECRET: "sp ace \"dq\" 'sq' back\\slash \\\\two \\n `tick` # ; % & | < > * ?",
  RAZORPAY_WEBHOOK_SECRET: "  leading and trailing  ",
  RESEND_API_KEY: "ends-with-backslash\\",
  NOTIFY_EMAIL: "owner@example.com",
  NOTIFY_FROM: "Satvik Urja <hello@example.com> \u0938\u0924\u094d\u0935\u093f\u0915",
  SITE_URL: "https://shop.example.com",
  LD_PRELOAD: "/tmp/evil.so",
};
require("fs").writeFileSync("/fake/ssm.json", JSON.stringify({ Parameters:
  Object.entries(values).map(([name, Value]) => ({ Name: `/satvik-urja/${name}`, Value })) }));
JS
node-22 /tmp/ssm.js

# make_release <name> [command that changes the files]
make_release() {
  rm -rf /tmp/rel && mkdir /tmp/rel && cp -r backend vercel-site /tmp/rel/
  (cd /tmp/rel && eval "${2:-true}")
  tar -czf "$s3/releases/$1.tar.gz" -C /tmp/rel backend vercel-site
}
current() { basename "$(readlink /opt/satvik/current)"; }
health() { curl -fsS -m 5 http://127.0.0.1:4000/api/v1/health; }
r1=20260101T000000Z-aaaaaaa r2=20260102T000000Z-bbbbbbb r3=20260103T000000Z-ccccccc

echo "##### a first release that fails leaves nothing behind"
make_release 20251231T000000Z-0000000 'echo "process.exit(1);" > backend/src/server.js'
expect_failure 'There is no earlier release' /opt/satvik/bin/release.sh releases/20251231T000000Z-0000000.tar.gz
[ ! -e /opt/satvik/current ] || fail 'current points at a failed release'

echo "##### first release"
make_release $r1
/opt/satvik/bin/release.sh releases/$r1.tar.gz || fail 'first release'
[ "$(current)" = $r1 ] && health >/dev/null || fail 'first release not running'
grep -q 'window.CATALOG' <<< "$(curl -fsS http://127.0.0.1:4000/api/v1/catalog.js)" || fail 'catalogue'
products=$(runuser -u postgres -- psql -tAc 'SELECT count(*) FROM products' -d satvik_urja)
[ "$products" -gt 0 ] || fail 'no products'
pass "first release, $products products"

echo "##### settings in the process"
cat > /tmp/compare.js <<'JS'
const fs = require("fs");
const env = Object.fromEntries(fs.readFileSync(`/proc/${process.argv[2]}/environ`, "utf8").split("\0")
  .filter(Boolean).map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]));
let bad = 0;
for (const { Name, Value } of JSON.parse(fs.readFileSync("/fake/ssm.json")).Parameters) {
  const name = Name.split("/").pop();
  const ok = name === "LD_PRELOAD" ? env[name] === undefined : env[name] === Value;
  if (!ok) { bad++; console.log("differs:", name, JSON.stringify(env[name]), JSON.stringify(Value)); }
}
process.exit(bad);
JS
pid=$(systemctl show -p MainPID --value satvik-api)
node-22 /tmp/compare.js "$pid" || fail 'settings changed on the way'
[ "$(stat -c '%U %a' /run/satvik-api/api.env)" = 'root 600' ] || fail 'env file permissions'
[ "$(ps -o user= -p "$pid" | tr -d ' ')" = satvik ] || fail 'not running as satvik'
! grep -qE 'leading and trailing|ends-with-backslash' <<< "$(journalctl -u satvik-api --no-pager)" || fail 'a secret is in the log'
! runuser -u satvik -- test -w /opt/satvik/current/backend/src || fail 'the app can change its code'
pass 'settings arrive unchanged, only the allowed names, nothing logged'

key_file=/etc/satvik/settings.key
[ "$(stat -c '%U %a' $key_file)" = 'root 600' ] || fail 'settings key permissions'
grep -qx "SETTINGS_KEY=\"$(cat $key_file)\"" /run/satvik-api/api.env || fail 'SETTINGS_KEY not in the env file'
grep -qz '^SETTINGS_KEY=.' "/proc/$pid/environ" || fail 'SETTINGS_KEY not in the process'
before=$(sha256sum $key_file)
systemctl restart satvik-api
wait_for_health() { for _ in $(seq 30); do health >/dev/null 2>&1 && return; sleep 1; done; return 1; }
wait_for_health || fail 'not healthy after a restart'
[ "$(sha256sum $key_file)" = "$before" ] || fail 'the settings key changed'
! grep -qF "$(cat $key_file)" <<< "$(journalctl -u satvik-api --no-pager)" || fail 'the settings key is in the log'
pass 'settings key made once, root only, not logged'

echo "##### second release"
make_release $r2
out=$(/opt/satvik/bin/release.sh releases/$r2.tar.gz 2>&1) || { echo "$out"; fail 'second release'; }
grep -q 'Backed up: database/' <<< "$out" || fail 'no backup before the release'
[ "$(current)" = $r2 ] && health >/dev/null || fail 'second release not running'
grep -q 'BackupOk' /fake/metrics.log || fail 'no BackupOk'
pass 'second release, backed up first'

echo "##### a release that never becomes healthy"
make_release $r3 'echo "process.exit(1);" > backend/src/server.js'
expect_failure "$r2 is running again" /opt/satvik/bin/release.sh releases/$r3.tar.gz
[ "$(current)" = $r2 ] && health >/dev/null || fail 'did not go back'
[ ! -e /opt/satvik/releases/$r3 ] || fail 'the failed release was kept'
pass 'failed release goes back'

echo "##### admin"
grep -q '^Created owner' <<< "$(satvik-create-admin owner@example.com 'Test Owner')" || fail 'create admin'
pass 'satvik-create-admin'

echo "##### backup and restore test"
picture=$(echo x | sha256sum | cut -d' ' -f1).jpg
echo x > /var/lib/satvik/media/$picture
runuser -u postgres -- psql -qd satvik_urja -c "UPDATE products SET details = details || '{\"image\":\"/api/v1/media/$picture\"}' WHERE position = 0"
sleep 1
/opt/satvik/bin/backup.sh
good=$(ls "$s3/database" | tail -n 1)
[ -f "$s3/media/$picture" ] || fail 'picture not copied'
/opt/satvik/bin/restore.sh --test || fail 'restore test'
pass 'restore --test passes'

rm "$s3/media/$picture"
expect_failure "$picture" /opt/satvik/bin/restore.sh --test
cp /var/lib/satvik/media/$picture "$s3/media/"
pass 'restore --test fails for a missing picture'

runuser -u satvik -- pg_dump -Fc -T public.reviews -d satvik_urja > "$s3/database/29990101T000000Z.dump"
expect_failure 'MISSING' /opt/satvik/bin/restore.sh --test
pass 'restore --test fails for a missing table'

head -c 100 "$s3/database/$good" > "$s3/database/29990101T000000Z.dump"
! /opt/satvik/bin/restore.sh --test > /dev/null 2>&1 || fail 'a cut-off backup passed'
rm "$s3/database/29990101T000000Z.dump"
[ "$(runuser -u postgres -- psql -tAc "SELECT count(*) FROM pg_database WHERE datname LIKE 'satvik_restore%'")" = 0 ] || fail 'temporary database left'

pass 'restore --test fails for a cut-off backup, leaves no temporary database'

echo "##### restore --live"
runuser -u postgres -- psql -qd satvik_urja -c 'DELETE FROM media_items'
rm /var/lib/satvik/media/$picture
expect_failure 'Usage' /opt/satvik/bin/restore.sh --live "database/$good"
/opt/satvik/bin/restore.sh --live "database/$good" --yes || fail 'live restore'
[ "$(runuser -u postgres -- psql -tAc 'SELECT count(*) > 0 FROM media_items' -d satvik_urja)" = t ] || fail 'rows not back'
[ -f /var/lib/satvik/media/$picture ] || fail 'picture not back'
[ "$(stat -c %U /var/lib/satvik/media/$picture)" = satvik ] || fail 'picture owner'
[ "$(runuser -u postgres -- psql -tAc "SELECT count(*) FROM pg_database WHERE datname LIKE 'satvik_urja_old_%'")" = 1 ] || fail 'old database not kept'
health >/dev/null || fail 'not healthy after restore'
pass 'restore --live'

echo "##### Parameter Store away"
touch /fake/ssm-down
systemctl restart satvik-api
sleep 4; health >/dev/null || fail 'did not start with the earlier settings'
pass 'keeps the settings it has'
systemctl stop satvik-api; rm -rf /run/satvik-api
systemctl start satvik-api || true
sleep 8; ! health >/dev/null 2>&1 || fail 'started without settings'
rm /fake/ssm-down
for _ in $(seq 30); do health >/dev/null 2>&1 && break; sleep 1; done
health >/dev/null || fail 'did not recover'
pass 'without any settings it waits and retries'

echo "##### timers, figures, setup again, updates"
: > /fake/metrics.log
systemctl start satvik-metrics.service satvik-backup.service
grep -q 'MetricName=Healthy,Value=1' /fake/metrics.log || fail 'metrics'
grep -q 'BackupOk' /fake/metrics.log || fail 'backup unit'
tail -n 2 /fake/metrics.log
systemctl list-timers 'satvik-*' --no-pager
bash infra/server/setup.sh $bucket ap-south-1 > /tmp/setup3.log 2>&1 || { tail -30 /tmp/setup3.log; fail 'setup on a running shop'; }
sleep 3; health >/dev/null || fail 'not healthy after setup'
# A real restart would stop the container: only report that one was asked for.
printf '#!/bin/sh\n[ "$1" = reboot ] && { echo "(reboot asked)"; exit 0; }\nexec /usr/bin/systemctl "$@"\n' > /usr/local/bin/systemctl
chmod 755 /usr/local/bin/systemctl
bash /opt/satvik/bin/updates.sh > /tmp/updates.log 2>&1 || { tail -20 /tmp/updates.log; fail 'updates'; }
tail -n 4 /tmp/updates.log
pass 'timers, figures, third setup, updates'
echo 'ALL CHECKS PASSED'
