# deploy/ — running the API on a Lightsail server

Full guide (accounts, costs, every step): `DEPLOYMENT.md` in the project root (outside this repo).
This folder is what the server needs.

| File | Purpose |
|---|---|
| `aws-s3-setup.sh` | Run once in AWS CloudShell: private S3 bucket + CloudFront + upload-only IAM user. Prints the `S3_*`/`AWS_*` settings. |
| `setup-server.sh` | Run once on a fresh Ubuntu 24.04 server: Node 22, Caddy (HTTPS), swap, service user, systemd unit. |
| `env.production.example` | Template for `/etc/kaziranga/api.env` (never commit the real one). |
| `kaziranga-api.service` | systemd unit: starts on boot, restarts on crash, runs as an unprivileged user. |
| `Caddyfile` | HTTPS reverse proxy (`__API_DOMAIN__` is filled in by `setup-server.sh`). |
| `deploy.sh` | Every update: pull, build, restart, health check. |

Quick reference on the server:
```bash
cd /opt/kaziranga/api && bash deploy/deploy.sh      # update
sudo systemctl restart kaziranga-api                 # restart
sudo journalctl -u kaziranga-api -f                  # logs
curl http://127.0.0.1:3001/api/health                # is it up?
```
