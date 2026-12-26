#!/bin/bash
# Nightly security updates. Amazon Linux 2023 stays on the release it was built
# from unless a newer one is named, so a plain "dnf upgrade" would find nothing.
set -euo pipefail

dnf upgrade -y --security --releasever=latest

if ! needs-restarting -r; then
  echo 'Restarting the server to finish the updates.'
  systemctl reboot
  exit 0
fi
# Services still running replaced files, such as a new Node.js.
for service in $(needs-restarting -s | grep -E '^(satvik-api|postgresql)\.service$' || true); do
  systemctl try-restart "$service"
done
