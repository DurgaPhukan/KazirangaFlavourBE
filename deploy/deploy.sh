#!/usr/bin/env bash
# Update the API on the server: pull, build, restart, check it answers. Run as the normal login user (not root):
#
#   cd /opt/kaziranga/api && bash deploy/deploy.sh
#
# If the new version fails its health check the script says so and prints how to go back.
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/kaziranga/api}"
cd "$APP_DIR"

PREVIOUS="$(git rev-parse --short HEAD)"
echo "==> Pulling latest code (currently at $PREVIOUS)"
git pull --ff-only

echo "==> Installing dependencies and building"
if [[ -f package-lock.json ]]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi
npm run build
npm prune --omit=dev --no-audit --no-fund

echo "==> Restarting the service"
sudo systemctl restart kaziranga-api

echo "==> Waiting for the health check"
for i in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:3001/api/health >/dev/null 2>&1; then
    echo "OK: API is up on $(git rev-parse --short HEAD)"
    exit 0
  fi
  sleep 1
done

echo "FAILED: the API did not come up. Logs: sudo journalctl -u kaziranga-api -n 80 --no-pager" >&2
echo "To go back:  git checkout $PREVIOUS && bash deploy/deploy.sh   (then fix forward on main)" >&2
exit 1
