#!/bin/bash
# Run by systemd as root before the API starts: copies the shop's settings from
# Parameter Store into a file only root can read. Values are never printed.
. "$(dirname "$0")/common.sh"
umask 077

# Root's own folder: if the shop's user could write here, it could slip
# settings into commands that systemd runs as root.
dir=/run/satvik-api
install -d -m 700 -o root -g root "$dir"

# Encrypts the keys saved in the admin panel. Made once, and kept out of the
# backups, so a copy of the database alone gives nothing away.
key_file=/etc/satvik/settings.key
if [ ! -s "$key_file" ]; then
  rm -f "$key_file.new"
  head -c 32 /dev/urandom | base64 > "$key_file.new"
  mv "$key_file.new" "$key_file"
fi

if ! json=$(aws ssm get-parameters-by-path --path /satvik-urja --with-decryption \
    --output json --cli-connect-timeout 10 --cli-read-timeout 20); then
  # A file from this boot is better than a shop that stays down.
  if [ -f "$dir/api.env" ]; then
    echo 'Parameter Store cannot be reached: keeping the settings loaded earlier.'
    exit 0
  fi
  echo 'Parameter Store cannot be reached: trying again shortly.'
  exit 1
fi

# The script below is JavaScript: nothing in it is for the shell to expand.
# shellcheck disable=SC2016
printf '%s' "$json" | node-22 -e '
const allowed = ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET",
  "RESEND_API_KEY", "NOTIFY_EMAIL", "NOTIFY_FROM", "SITE_URL"];
const { Parameters } = JSON.parse(require("fs").readFileSync(0, "utf8"));
for (const { Name, Value } of Parameters) {
  const name = Name.replace("/satvik-urja/", "");
  if (!allowed.includes(name)) continue;
  const value = Value.replace(/[\r\n]+$/, "");
  if (/[\x00-\x08\x0a-\x1f\x7f]/.test(value)) {
    console.error(`${name} has a line break or control character in it and was left out.`);
    continue;
  }
  // Inside double quotes systemd reads a backslash before these as the character itself.
  console.log(`${name}="${value.replace(/[\\"$`]/g, "\\$&")}"`);
}
' > "$dir/api.env.new"
key=$(cat "$key_file")
printf 'SETTINGS_KEY="%s"\n' "$key" >> "$dir/api.env.new"
mv "$dir/api.env.new" "$dir/api.env"
