#!/bin/bash
# Runs the server scripts in an Amazon Linux 2023 container with systemd, with a
# fake "aws" command. Needs Docker. Nothing reaches AWS, Razorpay or Resend.
set -euo pipefail
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/../.."
name=satvik-al2023-test

cleanup() { docker rm -f "$name" >/dev/null 2>&1 || true; docker rmi -f "$name" >/dev/null 2>&1 || true; }
trap cleanup EXIT
cleanup

docker build -q -t "$name" - <<'DOCKERFILE'
FROM public.ecr.aws/amazonlinux/amazonlinux:2023
RUN dnf install -y -q systemd tar gzip
CMD ["/usr/sbin/init"]
DOCKERFILE
docker run -d --name "$name" --privileged \
  --add-host api.razorpay.com:127.0.0.1 --add-host api.resend.com:127.0.0.1 "$name" >/dev/null

tar -cf - infra/server infra/test/container backend/package.json backend/package-lock.json backend/src \
  backend/migrations backend/scripts/create-admin.js vercel-site/products-data.js vercel-site/site-content.js |
  docker exec -i "$name" sh -c 'mkdir -p /repo && tar -xf - -C /repo'
docker exec "$name" bash /repo/infra/test/container/inside.sh
