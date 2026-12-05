#!/usr/bin/env bash
# One-time server preparation for a fresh Ubuntu 24.04 Lightsail instance.
#
#   sudo bash setup-server.sh api.yourdomain.com
#
# Installs Node 22 LTS and Caddy (automatic HTTPS), creates the unprivileged service user,
# adds 1 GB of swap (the 1 GB plan needs it while building), and registers the systemd service.
# Safe to run twice. It does NOT start the API: that needs the env file and the code first (see deploy/README.md).
set -euo pipefail

API_DOMAIN="${1:-}"
if [[ -z "$API_DOMAIN" ]]; then echo "Usage: sudo bash setup-server.sh api.yourdomain.com" >&2; exit 1; fi
if [[ $EUID -ne 0 ]]; then echo "Run with sudo" >&2; exit 1; fi

HERE="$(cd "$(dirname "$0")" && pwd)"
DEPLOY_USER="${SUDO_USER:-ubuntu}"

echo "==> Updating packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y curl git ca-certificates gnupg debian-keyring debian-archive-keyring apt-transport-https unattended-upgrades

echo "==> Node.js 22 LTS"
if ! command -v node >/dev/null || [[ "$(node -v)" != v22.* ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
node -v

echo "==> Caddy"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y
  apt-get install -y caddy
fi

echo "==> Swap (1 GB)"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 1G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "==> Service user and folders"
id -u kaziranga >/dev/null 2>&1 || useradd --system --home /opt/kaziranga --shell /usr/sbin/nologin kaziranga
mkdir -p /opt/kaziranga /etc/kaziranga
chown "$DEPLOY_USER":"$DEPLOY_USER" /opt/kaziranga
chown root:kaziranga /etc/kaziranga
chmod 750 /etc/kaziranga

echo "==> systemd service"
install -m 644 "$HERE/kaziranga-api.service" /etc/systemd/system/kaziranga-api.service
systemctl daemon-reload
systemctl enable kaziranga-api

echo "==> Caddy config for $API_DOMAIN"
sed "s/__API_DOMAIN__/$API_DOMAIN/g" "$HERE/Caddyfile" > /etc/caddy/Caddyfile
systemctl enable caddy
systemctl restart caddy

echo "==> Let the deploy user restart the API without a password (only that one command)"
echo "$DEPLOY_USER ALL=(root) NOPASSWD: /usr/bin/systemctl restart kaziranga-api, /usr/bin/systemctl status kaziranga-api" > /etc/sudoers.d/kaziranga-deploy
chmod 440 /etc/sudoers.d/kaziranga-deploy
visudo -cf /etc/sudoers.d/kaziranga-deploy >/dev/null

echo "==> Keep the journal small"
mkdir -p /etc/systemd/journald.conf.d
printf '[Journal]\nSystemMaxUse=200M\n' > /etc/systemd/journald.conf.d/size.conf
systemctl restart systemd-journald

cat <<EOF

Server is ready. Next:
  1. Put your settings in /etc/kaziranga/api.env   (template: deploy/env.production.example)
       sudo cp deploy/env.production.example /etc/kaziranga/api.env
       sudo nano /etc/kaziranga/api.env
       sudo chown root:kaziranga /etc/kaziranga/api.env && sudo chmod 640 /etc/kaziranga/api.env
  2. Get the code into /opt/kaziranga/api and run:  bash deploy/deploy.sh
EOF
